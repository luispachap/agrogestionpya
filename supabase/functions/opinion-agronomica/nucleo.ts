// ============================================================
//  AgroGestión — El núcleo de «la opinión de la IA sobre el expediente de una parcela»
//
//  Todo lo que cuesta dinero está aquí: no pagar dos veces el mismo expediente, apartar contra el tope DEL MES antes de
//  llamar (`reservar_ia_mes`, hoja 50), la llamada y la anotación de lo que costó de verdad. Va aparte de `index.ts`
//  (que sólo comprueba quién llama) para poder probarlo sin red.
//
//  QUÉ HACE: lee el expediente de UNA parcela (lo que la app ya tenía registrado, en texto, y hasta tres fotos del
//  recorrido) y devuelve recomendaciones para que las revise el agrónomo del rancho. NO decide, NO registra.
// ============================================================
const FUNCION = "opinion-agronomica", OPERACION = "opinion_agronomica";
// Dólares por millón de unidades. Los mismos de `leer-papel` y de `src/expediente.js` (PRECIOS): si cambian, en los tres.
const MODELOS: Record<string, { modelo: string; entrada: number; salida: number; maxSalida: number }> = {
  economico: { modelo: "claude-haiku-5-5", entrada: 0.10, salida: 0.50, maxSalida: 6000 },
  superior: { modelo: "claude-sonnet-5-6", entrada: 2, salida: 10, maxSalida: 6000 },
};
const MAX_TEXTO = 7000, MAX_FOTOS = 3, MAX_FOTO_B64 = 1_400_000, UNIDADES_FIJAS = 1800, UNIDADES_POR_FOTO = 1700;

const BASE = Deno.env.get("SUPABASE_URL") ?? "";
const SERVICIO = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const cabServicio = { apikey: SERVICIO, Authorization: `Bearer ${SERVICIO}`, "Content-Type": "application/json" };
const rpc = async (nombre: string, cuerpo: unknown) => {
  const r = await fetch(`${BASE}/rest/v1/rpc/${nombre}`, { method: "POST", headers: cabServicio, body: JSON.stringify(cuerpo) });
  if (!r.ok) throw new Error(`${nombre}: ${r.status}`);
  const t = await r.text(); return t ? JSON.parse(t) : null;
};

const INSTRUCCIONES = `Eres el auxiliar de un ingeniero agrónomo en un rancho de Zacatecas, México (ajo, chile, cebolla, maíz, frijol, tomate). Cada semana te llega el EXPEDIENTE de una parcela: lo que la app del rancho tiene registrado (cultivo, suelo, lo que se vio en los recorridos, aplicaciones, riegos, análisis, lecturas del satélite, lo que el agrónomo ha diagnosticado y lo que decidió sobre recomendaciones anteriores) y, a veces, fotos del recorrido.

Tu trabajo: proponerle al agrónomo qué conviene revisar o hacer en esa parcela la semana que entra. Él lee tu propuesta y tu fundamento y, con su criterio, la toma, la cambia o la ignora. Tú no decides.

Reglas que no se rompen:
- TRABAJA SÓLO CON LO QUE VIENE EN EL EXPEDIENTE Y EN LAS FOTOS. No inventes un dato, una fecha, una dosis aplicada ni un resultado de análisis. Lo que el expediente dice que FALTA, falta: no lo supongas, y si te impide concluir, dilo en "falta".
- Cada recomendación lleva su FUNDAMENTO (el razonamiento agronómico, corto) y en "basado_en" los datos concretos del expediente o de las fotos en que te apoyas («aplicación de urea del 2026-12-02», «foto 2: puntas amarillas»). Sin dato que la sostenga, no la hagas.
- La "confianza" es baja, media o alta, y es honesta: sin fotos, sin análisis o con pocos registros, es baja.
- Lo que se ve en una foto es una hipótesis, no un diagnóstico. No afirmes una plaga o enfermedad por una foto: di qué podría ser y qué revisar para confirmarlo.
- NO recetes dosis ni mezclas de plaguicidas. Puedes proponer «valorar un fungicida preventivo» o «revisar el intervalo desde la última aplicación de tal ingrediente»; el producto y la dosis los decide el agrónomo con la etiqueta. De nutrición puedes señalar qué elemento parece corto o sobrado según lo registrado, sin dar kilos si no hay análisis.
- Que no haya riegos o aplicaciones REGISTRADOS no quiere decir que no se hicieron: puede faltar la captura. Dilo así.
- Si el agrónomo ya ignoró o cambió una recomendación parecida, tómalo en cuenta: no la repitas igual.
- Pocas y útiles: de una a cuatro recomendaciones, en orden de importancia. Si no hay nada que recomendar, dilo en "resumen" y deja la lista vacía.
- En "revisar": qué fotos, muestras o datos pedirías en el próximo recorrido para afinar.
- Español claro, como se habla en el rancho. Sin saludos.

Responde solamente con el JSON pedido.`;

const ESQUEMA = {
  type: "object", additionalProperties: false, required: ["resumen", "recomendaciones", "revisar", "avisos"],
  properties: {
    resumen: { type: "string" },
    recomendaciones: { type: "array", items: { type: "object", additionalProperties: false, required: ["que", "fundamento", "basado_en", "confianza", "falta"],
      properties: { que: { type: "string" }, fundamento: { type: "string" }, basado_en: { type: "array", items: { type: "string" } }, confianza: { type: "string", enum: ["baja", "media", "alta"] }, falta: { type: "array", items: { type: "string" } } } } },
    revisar: { type: "array", items: { type: "string" } }, avisos: { type: "array", items: { type: "string" } },
  },
};

// Cuánto piensa el modelo antes de contestar. Lo que piensa gasta de `maxSalida`: por eso lleva lugar de sobra.
const ESFUERZO = "medium";
// Si lo que rechazó fue el ajuste mismo (y no el esquema), el segundo intento va sin él.
const sinAjustes = /effort|output_config: /i;
async function preguntar(llave: string, cuerpo: Record<string, unknown>) {
  const espacio = (Deno.env.get("ANTHROPIC_WORKSPACE_ID") ?? "").trim();
  const cab: Record<string, string> = { "x-api-key": llave, "anthropic-version": "2023-06-01", "content-type": "application/json", ...(espacio ? { "anthropic-workspace-id": espacio } : {}) };
  let r = await fetch("https://api.anthropic.com/v1/messages", { method: "POST", headers: cab, body: JSON.stringify({ ...cuerpo, output_config: { effort: ESFUERZO, format: { type: "json_schema", schema: ESQUEMA } } }) });
  if (r.status === 400) {
    const t = await r.text();
    if (!/output_config|json_schema|format|schema/i.test(t)) return { ok: false as const, estado: 400, dice: t.slice(0, 300) };
    const sistema = `${cuerpo.system}\n\nEl JSON debe cumplir exactamente este esquema (JSON Schema), sin texto antes ni después:\n${JSON.stringify(ESQUEMA)}`;
    r = await fetch("https://api.anthropic.com/v1/messages", { method: "POST", headers: cab, body: JSON.stringify({ ...cuerpo, system: sistema, ...(sinAjustes.test(t) ? {} : { output_config: { effort: ESFUERZO } }) }) });
  }
  if (!r.ok) return { ok: false as const, estado: r.status, dice: (await r.text()).slice(0, 300) };
  return { ok: true as const, datos: await r.json() };
}
const sacarJson = (texto: string) => { const a = texto.indexOf("{"), b = texto.lastIndexOf("}"); if (a < 0 || b <= a) throw new Error("sin JSON"); return JSON.parse(texto.slice(a, b + 1)); };
const huellaDe = async (texto: string) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(texto)))].map((b) => b.toString(16).padStart(2, "0")).join("");
// Lo que no debe viajar: números largos (cuentas, teléfonos, claves) se tapan antes de mandar.
const sinNumerosLargos = (t: string) => t.replace(/\d[\d\s]{9,}\d/g, "[número]").replace(/\b[A-Z]{4}\d{6}[A-Z0-9]{6,8}\b/gi, "[clave]");
const TIPOS = ["image/jpeg", "image/png", "image/webp"];

export type Pedido = { expediente?: string; fotos?: { b64?: string; tipoMedio?: string }[]; nivel?: string; origen?: string };
type Salida = { estado: number; cuerpo: Record<string, unknown> };
const responder = (cuerpo: Record<string, unknown>, estado = 200): Salida => ({ estado, cuerpo });
const NO = "No se guardó ninguna recomendación; el expediente sigue igual.";

export async function opinar(c: Pedido, cuenta: string | null): Promise<Salida> {
  const llave = Deno.env.get("ANTHROPIC_API_KEY");
  if (!llave) return responder({ error: "sin_llave", dice: `La IA todavía no está configurada en el servidor. ${NO}` }, 503);
  if (!BASE || !SERVICIO) return responder({ error: "sin_libreta", dice: "No se pudo comprobar el presupuesto de IA: no se llama a la IA sin poder llevar la cuenta." }, 503);
  const texto = sinNumerosLargos(String(c.expediente ?? "").trim()).slice(0, MAX_TEXTO);
  if (texto.length < 40) return responder({ error: "sin_contenido", dice: "No llegó ningún expediente." }, 400);
  const nivel = c.nivel === "superior" ? "superior" : "economico", M = MODELOS[nivel];
  const fotos = (Array.isArray(c.fotos) ? c.fotos : []).filter((f) => f && typeof f.b64 === "string" && f.b64.length > 100 && TIPOS.includes(String(f.tipoMedio))).slice(0, MAX_FOTOS);
  if (fotos.some((f) => (f.b64 as string).length > MAX_FOTO_B64)) return responder({ error: "foto_grande", dice: "Una foto llegó demasiado grande; la app debe achicarla antes de mandarla." }, 400);
  const huella = await huellaDe(`${nivel}\n${texto}\n${fotos.map((f) => `${(f.b64 as string).length}:${(f.b64 as string).slice(0, 64)}`).join("|")}`);
  const origen = c.origen ? String(c.origen).slice(0, 120) : null;

  // El mismo expediente con las mismas fotos ya se pagó: se devuelve lo de entonces.
  try {
    const r = await fetch(`${BASE}/rest/v1/uso_ia?select=resultado,microusd&funcion=eq.${FUNCION}&huella=eq.${huella}&estado=eq.hecha&resultado=not.is.null&order=cuando.desc&limit=1`, { headers: cabServicio });
    const filas = r.ok ? await r.json() : [];
    if (filas[0]?.resultado) return responder({ ok: true, deMemoria: true, ...filas[0].resultado, uso: { modelo: M.modelo, microusd: 0 } });
  } catch { /* sin memoria se sigue: el tope protege igual */ }

  const maxMicro = Math.ceil((UNIDADES_FIJAS + Math.ceil(texto.length / 2) + UNIDADES_POR_FOTO * fotos.length) * M.entrada + M.maxSalida * M.salida);
  let reserva: { id?: string | null; motivo?: string; aviso?: boolean; pct?: number } | null = null;
  try { reserva = await rpc("reservar_ia_mes", { p_funcion: FUNCION, p_huella: huella, p_cuenta: cuenta ?? null, p_modelo: M.modelo, p_nivel: nivel, p_microusd_max: maxMicro, p_operacion: OPERACION, p_origen: origen }); }
  catch { return responder({ error: "sin_libreta", dice: "No se pudo comprobar el presupuesto de IA: no se llama a la IA sin poder llevar la cuenta." }, 503); }
  if (!reserva?.id) return responder({ error: "sin_presupuesto", motivo: reserva?.motivo ?? null, dice: `Se llegó al tope de IA de este mes. No se gasta más hasta el mes que entra o hasta que un superadministrador lo suba. ${NO}` }, 402);
  const cerrar = (entrada: number | null, salida: number | null, micro: number | null, resultado: unknown, fallo: boolean) =>
    rpc("cerrar_ia", { p_id: reserva!.id, p_entrada: entrada, p_salida: salida, p_microusd: micro, p_resultado: resultado, p_fallo: fallo }).catch(() => {});

  try {
    const contenido: unknown[] = [];
    fotos.forEach((f, i) => { contenido.push({ type: "text", text: `Foto ${i + 1} del recorrido:` }); contenido.push({ type: "image", source: { type: "base64", media_type: f.tipoMedio, data: f.b64 } }); });
    contenido.push({ type: "text", text: `EXPEDIENTE\n${texto}` });
    const r = await preguntar(llave, { model: M.modelo, max_tokens: M.maxSalida, system: INSTRUCCIONES, messages: [{ role: "user", content: contenido }] });
    if (!r.ok) {
      await cerrar(null, null, null, null, true);
      const sinSaldo = r.estado === 400 && /credit balance/i.test(r.dice), malaLlave = r.estado === 401 || r.estado === 403;
      return responder({ error: sinSaldo ? "sin_saldo" : malaLlave ? "llave_invalida" : "fallo", dice: `${sinSaldo ? "La cuenta de la IA se quedó sin saldo." : malaLlave ? "La llave de la IA que está en el servidor no es válida." : `La IA no contestó (${r.estado}).`} ${NO}` }, 502);
    }
    const d = r.datos, entrada = Number(d.usage?.input_tokens ?? 0) + Number(d.usage?.cache_creation_input_tokens ?? 0) + Number(d.usage?.cache_read_input_tokens ?? 0), salida = Number(d.usage?.output_tokens ?? 0);
    const micro = Math.ceil(entrada * M.entrada + salida * M.salida);
    const bloque = (d.content || []).find((b: { type: string }) => b.type === "text");
    let leido: { resumen?: unknown; recomendaciones?: unknown; revisar?: unknown; avisos?: unknown } | null = null;
    try { leido = sacarJson(bloque?.text ?? ""); } catch { /* la API contestó y cobró, pero no sirvió */ }
    if (!leido || d.stop_reason === "refusal") {
      await cerrar(entrada, salida, micro, null, false);
      return responder({ error: "respuesta_ilegible", dice: `${d.stop_reason === "max_tokens" ? "La respuesta de la IA salió cortada." : "La IA contestó algo que no se pudo usar."} ${NO}`, uso: { modelo: M.modelo, microusd: micro } }, 502);
    }
    const limpias = (v: unknown, n: number, largo = 300) => (Array.isArray(v) ? v : []).map((x) => String(x ?? "").trim().slice(0, largo)).filter(Boolean).slice(0, n);
    const recomendaciones = (Array.isArray(leido.recomendaciones) ? leido.recomendaciones : []).slice(0, 5).map((x: Record<string, unknown>) => ({
      que: String(x?.que ?? "").trim().slice(0, 400), fundamento: String(x?.fundamento ?? "").trim().slice(0, 700), basadoEn: limpias(x?.basado_en, 6, 200),
      confianza: ["baja", "media", "alta"].includes(String(x?.confianza)) ? String(x.confianza) : "baja", falta: limpias(x?.falta, 5, 200) })).filter((x) => x.que);
    const resultado = { resumen: String(leido.resumen ?? "").trim().slice(0, 700), recomendaciones, revisar: limpias(leido.revisar, 6), avisos: limpias(leido.avisos, 4) };
    await cerrar(entrada, salida, micro, resultado, false);
    return responder({ ok: true, ...resultado, uso: { modelo: M.modelo, entrada, salida, microusd: micro }, aviso: reserva.aviso === true, pct: reserva.pct ?? null });
  } catch (e) {
    await cerrar(null, null, null, null, true);
    return responder({ error: "fallo", dice: `La IA no contestó (${e instanceof Error ? e.message : String(e)}). ${NO}` }, 502);
  }
}

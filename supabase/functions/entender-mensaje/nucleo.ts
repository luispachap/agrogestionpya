// ============================================================
//  AgroGestión — El núcleo de «pedirle a la IA que entienda un mensaje»
//
//  Todo lo que cuesta dinero está aquí: no pagar dos veces la misma frase, apartar contra el tope DEL MES antes de
//  llamar (`reservar_ia_mes`, hoja 50), la llamada y la anotación de lo que costó de verdad. Va aparte de `index.ts`
//  (que sólo comprueba quién llama) para poder probarlo sin red.
//
//  QUÉ HACE: vuelve a decir, con palabras claras, lo que una persona le escribió al asistente y las reglas de la app no
//  entendieron. NO registra nada y NO devuelve datos sueltos: devuelve frases, que regresan a la caja de texto de la
//  persona como borrador. Ella las revisa y las manda; entonces las leen las reglas de siempre.
// ============================================================
const FUNCION = "entender-mensaje", OPERACION = "entender_mensaje";
// Dólares por millón de unidades de texto. Los mismos de `leer-papel`: si cambian, se cambian en los dos.
const M = { modelo: "claude-haiku-5-5", entrada: 0.10, salida: 0.50, maxSalida: 2000 };
const MAX_FRASE = 1200, MAX_NOMBRES = 60, UNIDADES_FIJAS = 1400;

const BASE = Deno.env.get("SUPABASE_URL") ?? "";
const SERVICIO = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const cabServicio = { apikey: SERVICIO, Authorization: `Bearer ${SERVICIO}`, "Content-Type": "application/json" };
const rpc = async (nombre: string, cuerpo: unknown) => {
  const r = await fetch(`${BASE}/rest/v1/rpc/${nombre}`, { method: "POST", headers: cabServicio, body: JSON.stringify(cuerpo) });
  if (!r.ok) throw new Error(`${nombre}: ${r.status}`);
  const t = await r.text(); return t ? JSON.parse(t) : null;
};

const INSTRUCCIONES = `Ayudas a una app de un rancho de ajo en Zacatecas, México. Una persona del rancho le escribió (o le dictó) un mensaje a la app para dejar registrado algo que pasó, y las reglas de la app no lo entendieron porque venía revuelto, con apodos, abreviado o mal dictado.

Tu trabajo es UNO: volver a decir ESO MISMO en frases cortas y claras, una por cada cosa que pasó, como las diría alguien del rancho hablando despacio. La app leerá tus frases con sus reglas; la persona las revisa antes de mandarlas.

Reglas que no se rompen:
- NO AGREGUES NADA. Ni una cantidad, ni un precio, ni una fecha, ni una parcela, ni una persona que el mensaje no traiga. Lo que falta, falta.
- NO CAMBIES LOS NÚMEROS. Cópialos como vienen (puedes escribir con cifras un número dicho con palabras: «mil» = 1000).
- Si el mensaje nombra una parcela, una actividad o un producto que claramente es uno de la lista que se te da, escríbelo EXACTAMENTE como está en la lista. Si puede ser más de uno, o no está en la lista, déjalo como lo escribió la persona y dilo en "dudas".
- Los nombres de personas se quedan como vienen.
- Si no es algo para registrar (un saludo, una pregunta, una plática), "es_registro" es false y "frases" va vacío.
- Si no se entiende qué pasó, no adivines: "frases" vacío y dilo en "dudas".

Formas que la app entiende bien (úsalas cuando apliquen, sin inventar lo que no venga):
- Compra: «Compramos 10 bultos de urea a 580 cada uno.» · «Compramos 200 litros de diésel en 3800 pesos.»
- Gasto: «Gastamos 1500 pesos en refacciones.»
- Trabajo: «Terminamos dos reguladores de deshierbe en San Felipe 4.» · «Juan y Pedro regaron Rancho 2, 6 horas.»
- Cosecha: «Cosechamos 100 cajas de El 53.»
- Algo que hace falta: «Hace falta comprar urea para la semana que entra.»
- Algo que se descompuso o se vio: «Se descompuso la bomba del pozo.» · «Hay plaga en El 51.»
- Aplicación: «Aplicamos fungicida en El 53.»
- Préstamo: «Le presté 500 pesos a Juan Pérez.»

Responde solamente con el JSON pedido.`;

const ESQUEMA = {
  type: "object", additionalProperties: false, required: ["es_registro", "frases", "dudas"],
  properties: { es_registro: { type: "boolean" }, frases: { type: "array", items: { type: "string" } }, dudas: { type: "array", items: { type: "string" } } },
};

// Cuánto piensa el modelo antes de contestar. Lo que piensa gasta de `maxSalida`: por eso lleva lugar de sobra.
const ESFUERZO = "low";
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
// Lo que no debe viajar: números largos (cuentas, tarjetas, teléfonos, CURP con cifras) se tapan antes de mandar.
const sinNumerosLargos = (t: string) => t.replace(/\d[\d\s-]{8,}\d/g, "[número]").replace(/\b[A-Z]{4}\d{6}[A-Z0-9]{6,8}\b/gi, "[clave]");
const nombres = (v: unknown) => (Array.isArray(v) ? v : []).map((x) => String(x ?? "").trim().slice(0, 60)).filter(Boolean).slice(0, MAX_NOMBRES);

export type Pedido = { frase?: string; parcelas?: string[]; actividades?: string[]; productos?: string[]; origen?: string };
type Salida = { estado: number; cuerpo: Record<string, unknown> };
const responder = (cuerpo: Record<string, unknown>, estado = 200): Salida => ({ estado, cuerpo });

export async function entender(c: Pedido, cuenta: string | null): Promise<Salida> {
  const llave = Deno.env.get("ANTHROPIC_API_KEY");
  if (!llave) return responder({ error: "sin_llave", dice: "La ayuda de la IA todavía no está configurada en el servidor. Tu mensaje queda guardado tal cual." }, 503);
  if (!BASE || !SERVICIO) return responder({ error: "sin_libreta", dice: "No se pudo comprobar el presupuesto de IA: no se llama a la IA sin poder llevar la cuenta." }, 503);
  const frase = sinNumerosLargos(String(c.frase ?? "").trim()).slice(0, MAX_FRASE);
  if (frase.length < 4) return responder({ error: "sin_contenido", dice: "No llegó ningún mensaje que entender." }, 400);
  const parcelas = nombres(c.parcelas), actividades = nombres(c.actividades), productos = nombres(c.productos);
  const usuario = `Parcelas del rancho: ${parcelas.join(", ") || "(sin lista)"}\nActividades: ${actividades.join(", ") || "(sin lista)"}\nProductos: ${productos.join(", ") || "(sin lista)"}\n\nMensaje de la persona:\n${frase}`;
  const huella = await huellaDe(usuario);
  const origen = c.origen ? String(c.origen).slice(0, 120) : null;

  // La misma frase con las mismas listas ya se pagó: se devuelve lo de entonces.
  try {
    const r = await fetch(`${BASE}/rest/v1/uso_ia?select=resultado,microusd&funcion=eq.${FUNCION}&huella=eq.${huella}&estado=eq.hecha&resultado=not.is.null&order=cuando.desc&limit=1`, { headers: cabServicio });
    const filas = r.ok ? await r.json() : [];
    if (filas[0]?.resultado) return responder({ ok: true, deMemoria: true, ...filas[0].resultado, uso: { modelo: M.modelo, microusd: 0 } });
  } catch { /* sin memoria se sigue: el tope protege igual */ }

  const maxMicro = Math.ceil((UNIDADES_FIJAS + Math.ceil(usuario.length / 2)) * M.entrada + M.maxSalida * M.salida);
  let reserva: { id?: string | null; motivo?: string; aviso?: boolean; pct?: number } | null = null;
  try { reserva = await rpc("reservar_ia_mes", { p_funcion: FUNCION, p_huella: huella, p_cuenta: cuenta ?? null, p_modelo: M.modelo, p_nivel: "economico", p_microusd_max: maxMicro, p_operacion: OPERACION, p_origen: origen }); }
  catch { return responder({ error: "sin_libreta", dice: "No se pudo comprobar el presupuesto de IA: no se llama a la IA sin poder llevar la cuenta." }, 503); }
  if (!reserva?.id) return responder({ error: "sin_presupuesto", motivo: reserva?.motivo ?? null, dice: "Se llegó al tope de IA de este mes. No se gasta más hasta el mes que entra o hasta que un superadministrador lo suba. Tu mensaje queda guardado tal cual." }, 429);
  const cerrar = (entrada: number | null, salida: number | null, micro: number | null, resultado: unknown, fallo: boolean) =>
    rpc("cerrar_ia", { p_id: reserva!.id, p_entrada: entrada, p_salida: salida, p_microusd: micro, p_resultado: resultado, p_fallo: fallo }).catch(() => {});

  try {
    const r = await preguntar(llave, { model: M.modelo, max_tokens: M.maxSalida, system: INSTRUCCIONES, messages: [{ role: "user", content: usuario }] });
    if (!r.ok) {
      await cerrar(null, null, null, null, true);
      const sinSaldo = r.estado === 400 && /credit balance/i.test(r.dice), malaLlave = r.estado === 401 || r.estado === 403;
      return responder({ error: sinSaldo ? "sin_saldo" : malaLlave ? "llave_invalida" : "fallo", dice: sinSaldo ? "La cuenta de la IA se quedó sin saldo. Tu mensaje queda guardado tal cual." : malaLlave ? "La llave de la IA que está en el servidor no es válida." : `La IA no contestó (${r.estado}). No se cobró; tu mensaje queda guardado tal cual.` }, 502);
    }
    const d = r.datos, entrada = Number(d.usage?.input_tokens ?? 0) + Number(d.usage?.cache_creation_input_tokens ?? 0) + Number(d.usage?.cache_read_input_tokens ?? 0), salida = Number(d.usage?.output_tokens ?? 0);
    const micro = Math.ceil(entrada * M.entrada + salida * M.salida);
    const bloque = (d.content || []).find((b: { type: string }) => b.type === "text");
    let leido: { es_registro?: boolean; frases?: unknown; dudas?: unknown } | null = null;
    try { leido = sacarJson(bloque?.text ?? ""); } catch { /* la API contestó y cobró, pero no sirvió */ }
    if (!leido || d.stop_reason === "refusal") {
      await cerrar(entrada, salida, micro, null, false);
      return responder({ error: "respuesta_ilegible", dice: d.stop_reason === "max_tokens" ? "El mensaje es muy largo y la respuesta de la IA salió cortada. Mándalo en partes: tu mensaje queda guardado tal cual." : "La IA contestó algo que no se pudo usar. Tu mensaje queda guardado tal cual.", uso: { modelo: M.modelo, microusd: micro } }, 502);
    }
    const limpias = (v: unknown, n: number) => (Array.isArray(v) ? v : []).map((x) => String(x ?? "").trim().slice(0, 300)).filter(Boolean).slice(0, n);
    const resultado = { esRegistro: leido.es_registro !== false, frases: limpias(leido.frases, 6), dudas: limpias(leido.dudas, 6) };
    await cerrar(entrada, salida, micro, resultado, false);
    return responder({ ok: true, ...resultado, uso: { modelo: M.modelo, entrada, salida, microusd: micro }, aviso: reserva.aviso === true, pct: reserva.pct ?? null });
  } catch (e) {
    await cerrar(null, null, null, null, true);
    return responder({ error: "fallo", dice: `La IA no contestó (${e instanceof Error ? e.message : String(e)}). Tu mensaje queda guardado tal cual.` }, 502);
  }
}

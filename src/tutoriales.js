// LOS TUTORIALES DE CADA PANTALLA (Luis, 8 dic: «minitutoriales al usar la aplicación… desactivable pero que fuera para
// cada pantalla al menos una vez, así todo tiene explicación sin yo tener que estar atrás de todos explicándoles»; «que
// cuando haya un cambio se haga como una novedad»; «que den feedback, si en vez de mejorar el proceso lo estoy
// entorpeciendo, podríamos hacer una regresión»).
//
// · Cada pantalla trae su «Cómo se hace» (3 o 4 pasos). Sale la primera vez; «No volver a enseñar» lo apaga para esa
//   persona en todas las pantallas; el botón ? lo vuelve a enseñar cuando quiera. Lo visto se guarda por persona
//   (`prefs.vistos`, en su renglón de `preferencias`), no por teléfono.
// · Cada tutorial tiene VERSIÓN. Si el proceso cambió y la persona ya había visto la versión de antes, sale sólo la
//   NOVEDAD («Hay cambios en este proceso»), no todo otra vez.
// · Después de usar un proceso que cambió se pregunta UNA vez si ayudó o estorbó (`opinion_proceso`, un evento: queda
//   quién, cuándo y por qué). Las opiniones se juntan por proceso y versión (`opinionesDe`).
// · Regresar a la versión anterior: cada cambio grande trae su interruptor (`INTERRUPTORES`, una regla de AJUSTES que
//   cambia quien tiene `cambiar_reglas`). Regresar es mover el interruptor, no volver a publicar.
// Las imágenes de cada paso salen de los recorridos automáticos (`herramientas/tutoriales.mjs`), no se dibujan a mano:
// si la pantalla cambia, se vuelven a sacar. Un paso sin imagen se enseña con su texto.
import { nuevoEvento, vigentes } from "./eventos.js";

export const T_OPINION = "opinion_proceso";

// perfiles: quién lo ve (si no se dice, todos los que abren la pantalla). `cambios[v]` = lo nuevo de la versión v.
export const TUTORIALES = {
  salidas: {
    version: 1, titulo: "Salida por báscula",
    pasos: [
      { titulo: "De dónde salió", texto: "Escoge la parcela. El cultivo sale solo, con sus categorías." },
      { titulo: "La báscula", texto: "Pon lo que marcó con el camión cargado y vacío; el neto sale solo. Toma la foto del ticket, aunque sea el papel a mano, y di quién verificó la pesada." },
      { titulo: "Cada categoría", texto: "Cuántos kilos de cada una y, si ya se sabe, a cuánto el kilo. Si el precio se sabe después, se pone en «Salidas» → «Poner precio»." },
      { titulo: "Los números", texto: "En «Por categoría» sale cuánto ha salido de cada una y su precio promedio." },
    ],
  },
  aplicaciones: {
    version: 2, titulo: "Aplicaciones",
    pasos: [
      { titulo: "Parcela, tipo y fecha", texto: "Escoge la parcela y qué se aplicó (fertirriego, foliar, herbicida…)." },
      { titulo: "Los productos", texto: "Liga cada producto al almacén: la dosis recomendada se llena sola y, al guardar, se descuenta lo que se usó." },
      { titulo: "Antes de aplicar", texto: "Revisa el cuadro «Antes de aplicar»: el clima de hoy para ese tipo, si el mismo ingrediente se aplicó hace poco en esa parcela y si la dosis pasa de la recomendada. Sólo avisa." },
      { titulo: "Quién aplicó", texto: "Marca a quienes aplicaron. Quien registra no cuenta como quien aplicó." },
    ],
    cambios: { 2: "Ahora sale «Antes de aplicar»: el clima de hoy para ese tipo de aplicación, si el mismo ingrediente activo ya se aplicó hace poco en esa parcela y si la dosis pasa de la recomendada. Sólo avisa: se guarda igual." },
  },
  entregas: {
    version: 1, titulo: "Entregas del almacén",
    pasos: [
      { titulo: "Entregar", texto: "Escoge el artículo (o escanea su QR), cuánto, quién lo recibe y para qué es. Todavía no es gasto: queda a cargo de esa persona." },
      { titulo: "Cerrar la entrega", texto: "En «Por cerrar», cuando regresa: cuánto se usó y cuánto regresó al almacén. Ahí nace el costo de la parcela." },
      { titulo: "Usar directo", texto: "Si se usó en el momento, sin quedar a cargo de nadie, va en «Usar directo»." },
      { titulo: "Lo que no cuadra", texto: "Si salió más de lo que había, no se bloquea: queda en «Por revisar» para que alguien lo explique." },
    ],
  },
  estibas: {
    version: 1, titulo: "Estibas y trazabilidad",
    pasos: [
      { titulo: "Cada estiba con su código", texto: "Barbecho, limpio y re-limpia. Al crear una estiba nueva se dice de cuáles toma sus cajas: así conserva su origen." },
      { titulo: "La etiqueta", texto: "Cada etiqueta lleva su código y un QR. Imprímela y pégala en la tarima." },
      { titulo: "¿De dónde viene?", texto: "Escanea la etiqueta o escribe el código: sale la parcela, el ciclo y lo que se le aplicó en ese ciclo." },
    ],
  },
  riego: {
    version: 1, titulo: "Riego",
    pasos: [
      { titulo: "Los pozos", texto: "Cada pozo con las parcelas que riega, cuánta agua da (de un aforo) y la potencia de su bomba. Lo que no se sabe se deja en blanco." },
      { titulo: "Anotar un riego", texto: "Parcela y horas de bomba. El pozo sale solo. Los litros, los milímetros, los kWh y la luz se calculan." },
      { titulo: "Por parcela", texto: "Primero la que lleva más días sin riego." },
      { titulo: "El recibo de CFE", texto: "Con los kWh del recibo, la app dice si se acercan a lo calculado con las horas anotadas." },
    ],
  },
  visitas: {
    version: 1, titulo: "Visitas",
    pasos: [
      { titulo: "De dónde salen", texto: "El satélite señala una zona que se ve más baja y un punto sano para comparar. Es un indicio: lo que tiene la planta lo dice quien la ve." },
      { titulo: "Ir al punto", texto: "La pantalla dice a cuántos metros y hacia dónde está." },
      { titulo: "Las fotos", texto: "Primero marca lo que ves. Luego las fotos que pide, en orden. Si sale borrosa u oscura, el teléfono te pide repetirla." },
      { titulo: "El diagnóstico", texto: "Fito ve las fotos, dónde se tomaron y lo que se vio, y escribe su diagnóstico." },
    ],
  },
  vales: {
    version: 1, titulo: "Conteo y mermas",
    pasos: [
      { titulo: "Contar a ciegas", texto: "Escribe cuánto hay de verdad. La pantalla no enseña lo que dice el sistema hasta después: así el conteo no es una copia." },
      { titulo: "La diferencia", texto: "Si no coincide, la diferencia no se arregla sola: se vuelve un ajuste y el ajuste lleva su causa." },
      { titulo: "Una merma", texto: "Toda merma lleva causa. «No se sabe» también es una causa, y se cuenta aparte." },
    ],
  },
  caja: {
    version: 1, titulo: "Caja chica",
    pasos: [
      { titulo: "Entrada o salida", texto: "Toca «+ Movimiento», di si entró o salió dinero, cuánto y el concepto." },
      { titulo: "Qué fue la salida", texto: "Di qué fue: gasto de una parcela, gasto general, algo para el almacén, un préstamo o un pago. De eso depende a dónde se carga." },
      { titulo: "No todo es gasto", texto: "Un préstamo o un pago que salió de la caja no es gasto: se liga al préstamo o al pago que ya está registrado en su pantalla." },
    ],
  },
  nomina: {
    version: 2, titulo: "Pagos al personal", perfiles: ["admin", "finanzas"],
    pasos: [
      { titulo: "Lo que corresponde", texto: "Cada tarjeta dice lo que le corresponde a cada quien en la semana, de lo ya registrado. Nadie lo escribe." },
      { titulo: "Pagar", texto: "Registra lo que se le entregó y con qué (transferencia o efectivo). Puede ir en partes." },
      { titulo: "La hoja para firmar", texto: "Sale lista para imprimir, con lo que le queda debiendo de préstamos y lo que falta por entregar." },
    ],
    cambios: { 2: "En la hoja para firmar ahora salen «Los sobres del efectivo»: cuántos billetes y monedas pedir al banco para armar cada sobre exacto." },
  },
};

// Lo que se le enseña a esta persona en esta pantalla: el tutorial completo, sólo la novedad, o nada.
export function queEnsenar(prefs, pantalla, rol) {
  const t = TUTORIALES[pantalla];
  if (!t || (t.perfiles && !t.perfiles.includes(rol))) return null;
  if (prefs?.sinTutoriales) return null;
  const visto = Number(prefs?.vistos?.[pantalla]) || 0;
  if (visto >= t.version) return null;
  if (visto === 0) return { tipo: "completo", pantalla, ...t };
  const cambios = Object.entries(t.cambios || {}).filter(([v]) => Number(v) > visto).map(([v, dice]) => ({ version: Number(v), dice }));
  return cambios.length ? { tipo: "novedad", pantalla, ...t, novedades: cambios } : { tipo: "completo", pantalla, ...t };
}
// El tutorial de la pantalla, aunque ya se haya visto (para el botón ?).
export const tutorialDe = (pantalla, rol) => { const t = TUTORIALES[pantalla]; return t && (!t.perfiles || t.perfiles.includes(rol)) ? { tipo: "completo", pantalla, ...t } : null; };

export const marcarVisto = (prefs, pantalla) => { const t = TUTORIALES[pantalla]; return t ? { ...prefs, vistos: { ...(prefs?.vistos || {}), [pantalla]: t.version } } : prefs; };
export const apagarTutoriales = (prefs, apagar = true) => ({ ...prefs, sinTutoriales: !!apagar });

// Entre dos aparatos, lo visto se junta: de cada pantalla, la versión más alta.
export function juntarVistos(a = {}, b = {}) {
  const o = { ...(a || {}) };
  for (const [k, v] of Object.entries(b || {})) o[k] = Math.max(Number(o[k]) || 0, Number(v) || 0);
  return o;
}

// ¿Ayudó o estorbó? Una opinión por persona, proceso y versión.
export const OPINIONES = { ayudo: "Ayudó", igual: "Igual que antes", estorbo: "Estorbó" };
export function opinar({ pantalla, dice, porque = "", quien, cuando, fecha, azar }) {
  const t = TUTORIALES[pantalla];
  if (!t) return { ok: false, dice: "Ese proceso no tiene tutorial." };
  if (!OPINIONES[dice]) return { ok: false, dice: "Falta decir si ayudó, igual o estorbó." };
  return { ok: true, evento: nuevoEvento({ tipo: T_OPINION, cuando, fecha, quien, azar, datos: { pantalla, version: t.version, dice, porque: String(porque || "").trim() } }) };
}
export const yaOpino = (eventos, pantalla, quienId) => { const t = TUTORIALES[pantalla]; return !!t && vigentes(eventos).some(e => e.tipo === T_OPINION && e.datos?.pantalla === pantalla && e.datos?.version === t.version && e.quien?.id === quienId); };
// Las opiniones juntas, por proceso y versión, con los porqués (la última de cada persona cuenta).
export function opinionesDe(eventos = []) {
  const m = new Map();
  for (const e of vigentes(eventos).filter(x => x.tipo === T_OPINION).sort((a, b) => String(a.cuando).localeCompare(String(b.cuando)))) {
    const k = `${e.datos.pantalla}@${e.datos.version}`;
    if (!m.has(k)) m.set(k, { pantalla: e.datos.pantalla, version: e.datos.version, titulo: TUTORIALES[e.datos.pantalla]?.titulo || e.datos.pantalla, porPersona: new Map() });
    m.get(k).porPersona.set(e.quien?.id, { dice: e.datos.dice, porque: e.datos.porque || "", quien: e.quien?.nombre || "", fecha: e.fecha });
  }
  return [...m.values()].map(x => { const l = [...x.porPersona.values()]; return { pantalla: x.pantalla, version: x.version, titulo: x.titulo, ayudo: l.filter(o => o.dice === "ayudo").length, igual: l.filter(o => o.dice === "igual").length, estorbo: l.filter(o => o.dice === "estorbo").length, porques: l.filter(o => o.porque) }; });
}

// Los interruptores para regresar a como estaba un proceso. Cada uno es una regla de AJUSTES (cuadrillas.js).
export const INTERRUPTORES = {
  aplicaciones: { regla: "proc_antes_de_aplicar", dice: "El cuadro «Antes de aplicar» en Aplicaciones" },
};

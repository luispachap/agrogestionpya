// PEDIRLE A LA IA QUE ENTIENDA UN MENSAJE (Luis, 9 dic; `docs/IA-COSTOS.md`).
//
// Cuando las reglas no reconocen lo que alguien le escribió al asistente, la persona puede pedirle a la IA que lo vuelva
// a decir claro. Lo que regresa NO se registra ni se manda: queda como BORRADOR en la caja de texto, la persona lo lee,
// lo corrige y lo manda, y entonces lo leen las reglas de siempre (mismo permiso, mismo rastro). Aquí sólo va lo puro:
// qué se le manda y qué se hace con lo que contesta. La llamada vive en `entenderRed.js`.
// Reglas: nunca se pide sola (la toca una persona); no viajan nombres de trabajadores ni cuentas; un número que la IA
// puso y no venía en el mensaje se AVISA; si no hay nada que registrar, se dice y no se propone nada.
const cifras = (t) => (String(t || "").match(/\d+(?:[.,]\d+)?/g) || []).map(x => x.replace(/,/g, ""));
const PALABRAS_NUMERO = /\b(un|uno|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce|quince|veinte|treinta|cuarenta|cincuenta|cien|ciento|doscientos|trescientos|quinientos|mil|medio|media|docena)\b/i;

// Lo que se manda: la frase y los NOMBRES de parcelas, actividades y productos (para que escriba bien los del rancho).
export function pedidoParaEntender({ frase, parcelas = [], actividades = [], productos = [], origen = "" } = {}) {
  const t = String(frase || "").trim();
  if (t.length < 4) return { ok: false, dice: "No hay mensaje que entender." };
  const nombres = (l) => [...new Set((l || []).map(x => String(x?.nombre ?? x ?? "").trim()).filter(Boolean))].slice(0, 60);
  return { ok: true, pedido: { frase: t.slice(0, 1200), parcelas: nombres(parcelas), actividades: nombres(actividades), productos: nombres(productos), origen: String(origen || "").slice(0, 120) } };
}

// Los números que trae lo que contestó la IA y que NO estaban en el mensaje (escritos con cifras).
export function numerosNuevos(original, frases = []) {
  const antes = new Set(cifras(original));
  return [...new Set(frases.flatMap(cifras).filter(n => !antes.has(n)))];
}

// Qué hacer con la respuesta: el borrador para la caja de texto y lo que hay que decirle a la persona.
export function borradorDeLaIA(original, respuesta) {
  if (!respuesta || respuesta.error) return { ok: false, texto: "", dice: respuesta?.dice || "La IA no contestó. Tu mensaje queda guardado tal cual." };
  const frases = (respuesta.frases || []).map(x => String(x || "").trim()).filter(Boolean), dudas = (respuesta.dudas || []).map(x => String(x || "").trim()).filter(Boolean);
  if (respuesta.esRegistro === false || !frases.length) return { ok: false, texto: "", dice: dudas.length ? `La IA tampoco supo qué registrar: ${dudas.join("; ")}` : "La IA tampoco encontró algo que registrar en ese mensaje. Queda guardado tal cual." };
  const nuevos = numerosNuevos(original, frases), avisos = [];
  // Un número con cifras que no venía con cifras: o lo convirtió de palabras («mil» → 1000) o lo puso de más. Se avisa siempre.
  if (nuevos.length) avisos.push(PALABRAS_NUMERO.test(original) ? `Revisa los números (${nuevos.join(", ")}): tu mensaje los traía con palabras.` : `Ojo: ${nuevos.length === 1 ? "el número" : "los números"} ${nuevos.join(", ")} no ${nuevos.length === 1 ? "venía" : "venían"} en tu mensaje. Quítalo${nuevos.length === 1 ? "" : "s"} si no es cierto.`);
  if (dudas.length) avisos.push(`La IA dudó de: ${dudas.join("; ")}.`);
  return { ok: true, texto: frases.join(" "), dice: ["Es un borrador de la IA: léelo, corrígelo y mándalo si dice lo que pasó.", ...avisos].join(" "), avisos, deMemoria: !!respuesta.deMemoria };
}

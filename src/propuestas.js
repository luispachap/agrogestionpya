// LO QUE SE PROPONE PARA MAÑANA (Luis, 8 dic: «las actividades propuestas… algo que deje a todos boquiabiertos»; y el
// rumbo de siempre: «un motor que sepa qué se tiene que hacer y cuándo y por qué… y la persona decide»).
//
// Sin esperar dos ciclos: sale de lo que ya se sabe HOY —
//   · el riego: días desde el último riego anotado (src/riego.js) contra cada cuántos días se riega ese cultivo
//     (`cultivo.riegoCadaDias`, lo dice Fito) y la lluvia que viene (`riegoNecesario` de clima.js);
//   · las etapas del cultivo (`cultivo.fenologia`, en días desde la siembra): «entra a tal etapa en N días»;
//   · el plan del cultivo que escribe Fito una vez (`cultivo.plan`: [{ dia, actividad, nota }]): a los tantos días de
//     sembrado, tal cosa — si no se ha registrado ya;
//   · el clima de mañana (helada, lluvia que para el trabajo).
// Cada propuesta dice su PORQUÉ con los datos en que se basa. No manda a nadie, no crea tareas ni costos: el encargado
// decide y reparte. Lo que no se sabe (sin fecha de siembra, sin frecuencia de riego) se dice, no se supone.
import { riegoNecesario, alertasDelClima } from "./clima.js";
import { sumarDias, enPlural, fechaCorta } from "./calculos.js";
import { sembradoEl } from "./siembras.js";

const dias = (a, b) => Math.round((new Date(b + "T12:00:00Z") - new Date(a + "T12:00:00Z")) / 86400000);
const sinAcentos = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
export const VENTANA_PLAN_DIAS = 3;   // una actividad del plan se propone desde su día y hasta tres días después

export function propuestasParaManana({ parcelas = [], siembras = [], cultivos = [], riegos = [], actividades = [], pronostico = null, hoy } = {}) {
  const manana = sumarDias(hoy, 1);
  const sale = [], noSeSabe = [];
  for (const p of parcelas) {
    const s = siembras.filter(x => x.parcelaId === p.id && x.estado === "activa").sort((a, b) => String(b.fechaSiembra).localeCompare(String(a.fechaSiembra)))[0];
    if (!s) continue;
    const c = cultivos.find(x => x.id === s.cultivoId || x.nombre === s.cultivoNombre) || {};
    const nombreCultivo = s.cultivoNombre || c.nombre || "";
    const sembrado = sembradoEl(s);
    if (!s.fechaSiembra) { noSeSabe.push({ parcela: p.nombre, dice: "no tiene fecha de siembra: no se sabe en qué etapa va" }); continue; }
    // De lo que salió de la raya sin su siembra registrada sólo se sabe desde cuándo se trabaja la tierra: las etapas y el plan no se cuentan desde ahí.
    if (!sembrado) noSeSabe.push({ parcela: p.nombre, dice: `no se sabe cuándo se sembró (se trabaja desde el ${fechaCorta(s.fechaSiembra)}): no se sabe en qué etapa va` });
    const d = sembrado ? dias(sembrado, manana) : null;
    // Riego
    const ult = riegos.filter(r => r.parcelaId === p.id).sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)))[0]?.fecha || null;
    const cada = Number(c.riegoCadaDias) > 0 ? Number(c.riegoCadaDias) : null;
    if (cada) {
      const r = riegoNecesario({ pronostico, ultimoRiego: ult, hoy: manana, cadaDias: cada });
      if (r.necesario === true) sale.push({ id: `riego:${p.id}`, tipo: "riego", parcelaId: p.id, parcela: p.nombre, que: "Riego", porque: ult ? `${ult ? `Lleva ${dias(ult, manana)} días sin riego` : ""} y ${nombreCultivo} se riega cada ${cada}. ${r.porque}` : `No hay riego anotado y ${nombreCultivo} se riega cada ${cada}. ${r.porque}` });
    } else noSeSabe.push({ parcela: p.nombre, dice: `falta decir cada cuántos días se riega ${nombreCultivo || "su cultivo"} (lo dice Fito en Variedades)` });
    // Etapas
    for (const e of sembrado ? c.fenologia || [] : []) {
      const ini = Number(e.diaInicio);
      if (Number.isFinite(ini) && ini >= d && ini - d <= 3) sale.push({ id: `etapa:${p.id}:${e.etapa}`, tipo: "etapa", parcelaId: p.id, parcela: p.nombre, que: `Entra a ${e.etapa}`, porque: ini === d ? `Mañana cumple ${d} días de sembrado: empieza ${e.etapa}.` : enPlural(`En ${ini - d} día(s) cumple ${ini} días de sembrado: empieza ${e.etapa}.`), informativa: true });
    }
    // Plan del cultivo (lo escribe Fito una vez)
    for (const x of sembrado ? c.plan || [] : []) {
      const dia = Number(x.dia);
      if (!Number.isFinite(dia) || d < dia || d > dia + VENTANA_PLAN_DIAS) continue;
      const hecha = actividades.some(a => a && a.parcelaId === p.id && sinAcentos(a.tipo) === sinAcentos(x.actividad) && a.fecha >= sumarDias(sembrado, dia - VENTANA_PLAN_DIAS));
      if (!hecha) sale.push({ id: `plan:${p.id}:${dia}:${x.actividad}`, tipo: "plan", parcelaId: p.id, parcela: p.nombre, que: x.actividad, porque: `El plan de ${nombreCultivo} dice: a los ${dia} días, ${x.actividad}${x.nota ? ` (${x.nota})` : ""}. Mañana cumple ${d} días y no está registrada.` });
    }
  }
  // Clima de mañana: una sola propuesta para todo el rancho.
  const a = pronostico ? alertasDelClima(pronostico, { hoy }) : null;
  for (const x of (a?.pendientes || []).filter(x => x.dia === manana && (x.que === "helada" || x.que === "lluvia fuerte"))) {
    sale.unshift({ id: `clima:${x.que}`, tipo: "clima", parcelaId: null, parcela: "todo el rancho", que: x.que === "helada" ? "Helada" : "Lluvia fuerte", porque: x.dice });
  }
  return { manana, propuestas: sale, noSeSabe };
}

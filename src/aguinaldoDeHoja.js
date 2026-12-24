// ════════════════════════════════════════════════════════════════════════
//  EL AGUINALDO COMO LO TRAE LA HOJA DE LA SEMANA (23 dic 2026)
//
//  La app proponía los quince días de ley para cada quien, y en la bitácora de nómina ya estaba escrito lo que de verdad se
//  dio: el importe de cada persona, lo que se le descontó de lo que debía, cuánto por transferencia y cuánto en efectivo, y a
//  quién le falta. La importación ya lo guarda en el histórico (`raya_aguinaldo`); aquí se junta con las personas de la app y se
//  registra de un toque, con la fecha de esa hoja: a cada quien su `prestacion_determinada` y sus `pago_prestacion`, los de
//  siempre (la base los valida uno por uno).
//
//    · Lo descontado de lo que debía cubre su aguinaldo, pero NO es dinero que salió (`MEDIO_DESCUENTO`).
//    · Los préstamos de la app no se tocan: ese descuento ya lo hizo la hoja con su propia lista.
//    · A quien la hoja pone «pendiente de pago» se le deja dicho cuánto es y queda por pagar.
//    · Si a alguien se le debía (adeudo en negativo), eso se le pagó junto pero no es aguinaldo: sale en el flujo por su lado
//      (costoRaya.js), no aquí.
//    · Quien no está en la app con ese nombre no se adivina: se dice quién es.
// ════════════════════════════════════════════════════════════════════════
import { renglonesDelHistorico } from "./historicoLotes.js";
import { llaveDeNombre, personasDeRayaLigadas } from "./costoRaya.js";
import { determinar, pagarPrestacion, MEDIO_DESCUENTO } from "./prestaciones.js";
import { sumarDinero } from "./calculos.js";

const anioDe = (f) => { const a = Number(String(f).slice(0, 4)), m = Number(String(f).slice(5, 7)); return m <= 2 ? a - 1 : a; };   // en enero se paga el del año que pasó
const N = (x) => Number(x) || 0;

// Lo que dice la hoja del aguinaldo de ese año. Si viene en más de una semana, vale la última. `personas`: las de la app, para
// reconocer a quien nadie ha ligado pero se llama exactamente así (y nadie más).
export function aguinaldoEnLaHoja(eventos = [], anio, { personas = [] } = {}) {
  const filas = renglonesDelHistorico(eventos, new Set(["raya_aguinaldo"])).filter(r => (r.semana?.hasta || r.fecha) && anioDe(r.semana?.hasta || r.fecha) === Number(anio));
  if (!filas.length) return null;
  const fecha = filas.map(r => r.semana?.hasta || r.fecha).sort().at(-1), son = filas.filter(r => (r.semana?.hasta || r.fecha) === fecha), ligadas = personasDeRayaLigadas(eventos);
  const porNombre = new Map(); for (const p of personas) { const k = llaveDeNombre(p.nombre); porNombre.set(k, porNombre.has(k) ? null : p.id); }
  const de = son.map(r => {
    const adeudos = N(r.adeudos), monto = N(r.aguinaldo), descontado = Math.min(monto, Math.max(0, adeudos)), neto = sumarDinero(monto, -descontado), transferencia = Math.min(N(r.transferencia), neto);
    return { nombre: r.contraparte, nombreCompleto: r.nombreCompleto || "", personaId: ligadas.get(llaveDeNombre(r.contraparte))?.trabajadorId || porNombre.get(llaveDeNombre(r.contraparte)) || porNombre.get(llaveDeNombre(r.nombreCompleto || "-")) || "",
      monto, descontado, seLeDebia: Math.max(0, -adeudos), neto, transferencia, efectivo: sumarDinero(neto, -transferencia), pendiente: !!r.pendiente, renglon: r.renglon };
  });
  const S = (k, f = () => true) => sumarDinero(de.filter(f).map(x => x[k]));
  return { anio: Number(anio), fecha, hoja: son[0].hoja || "", documento: son[0].documento || "", filas: de, total: S("monto"), descontado: S("descontado"), pendientes: de.filter(x => x.pendiente), falta: S("neto", x => x.pendiente) };
}

// De lo que dice la hoja, lo que en la app todavía no está registrado. `h`: la hoja de la app (`hojaDeAguinaldo`).
export function faltaDeLaHoja(h, dicho) {
  if (!h || !dicho) return { filas: [], sinReconocer: [], total: 0 };
  const aqui = new Map(h.filas.map(f => [f.id, f])), filas = [], sinReconocer = [];
  for (const d of dicho.filas) { const f = d.personaId ? aqui.get(d.personaId) : null; if (!f) sinReconocer.push(d.nombre); else if (!f.det && !f.pagos.length) filas.push({ f, d }); }
  return { filas, sinReconocer, total: sumarDinero(filas.map(x => x.d.monto)) };
}

// Registrarlo como viene en la hoja. Devuelve los eventos; no guarda nada.
export function registrarDeLaHoja({ h, dicho, permitidoDeterminar, permitidoPagar, eventos = [], autorizo, quien, cuando, hoy, azar }) {
  const { filas, sinReconocer } = faltaDeLaHoja(h, dicho);
  if (!filas.length) return { ok: false, dice: sinReconocer.length ? `No se encontró en la app a ${sinReconocer.join(", ")}: di quién es cada quien en «De la raya al costo».` : "Lo de esa hoja ya está registrado." };
  if (dicho.fecha > hoy) return { ok: false, dice: "Esa semana todavía no acaba: se registra cuando ya se pagó." };
  const nuevos = []; let k = 0; const az = () => (azar != null ? azar + (k++) / 1e7 : undefined);
  // De qué renglón de qué hoja salió: así lo de la raya no se cuenta otra vez (entregasDeLaRaya, dineroMovido.js).
  const con = (e, d) => { e.datos.deHoja = { hoja: dicho.hoja, documento: dicho.documento, renglon: d.renglon }; nuevos.push(e); };
  const dia = dicho.fecha, sello = { quien, cuando: dia === hoy ? cuando : `${dia}T12:00:00-06:00`, capturado: cuando, fecha: dia }, dequien = `«${dicho.hoja}»`;
  for (const { f, d } of filas) {
    const det = determinar({ permitido: permitidoDeterminar, eventos, persona: f.persona, concepto: "aguinaldo", periodo: String(h.anio), corte: h.corte, monto: d.monto, dias: f.dias, base: f.base,
      calculo: `Lo que se le dio, según la hoja ${dequien} de la bitácora de nómina.${f.propuesto != null ? ` Por ley le tocaban ${f.propuesto} = ${f.explica}` : ""}`, autorizo, ...sello, azar: az() });
    if (!det.ok) return { ok: false, dice: `${f.nombre}: ${det.dice}` };
    con(det.evento, d);
    const partes = [[d.descontado, MEDIO_DESCUENTO, `Se le descontó de lo que debía, según ${dequien}`], ...(d.pendiente ? [] : [[d.transferencia, "transferencia", `Aguinaldo de ${h.anio}, según ${dequien}`], [d.efectivo, "efectivo", `Aguinaldo de ${h.anio}, según ${dequien}`]])];
    for (const [monto, medio, nota] of partes) if (monto > 0) {
      const p = pagarPrestacion({ permitido: permitidoPagar, eventos, determinada: det.evento, persona: f.persona, concepto: "aguinaldo", periodo: String(h.anio), monto, medio, nota, ...sello, azar: az() });
      if (!p.ok) return { ok: false, dice: `${f.nombre}: ${p.dice}` };
      con(p.evento, d);
    }
  }
  return { ok: true, eventos: nuevos, personas: filas.length, total: sumarDinero(filas.map(x => x.d.monto)), porPagar: filas.filter(x => x.d.pendiente).map(x => x.f.nombre), sinReconocer };
}

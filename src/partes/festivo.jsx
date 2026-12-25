// EL DÍA FESTIVO, EN UNA TARJETA (src/diaFestivo.js). Se dice una vez y queda puesto a quien no tiene nada ese día. Es la
// misma en el inicio de la administración (desde tres días antes), en la tabla de ese día y en Pagos al personal. No pone ni
// paga nada sola: propone, dice cuánto es, y lo toca una persona.
import { useMemo } from "react";
import { fmt, sumarDinero, sumarDias, diaConNombre, diaDeLaSemana } from "../calculos.js";
import { comoEstaElDia, festivosPorDecir, faltaDecir, juntos, ponerDiaSinTrabajo, quitarDiaSinTrabajo, vacacionesPorFestivo, decidirFestivoTrabajado } from "../diaFestivo.js";
import { cambioPermitido } from "../eventos.js";
import { estadoDeSemana } from "../cierres.js";
import { diasDeLaRaya } from "../hoy.js";
import { avisar, pedirTexto, preguntar } from "../avisar.js";
import { today, quienDe, seOfrece, puedeOp } from "../piezas.jsx";

const quienes = (l) => (l.length <= 4 ? juntos(l) : `${l.length} personas`);
// De quien no hay nada en toda la semana se pregunta aparte: a quiénes NO se les pone. (Contestar que no, o cerrar el cuadro, los deja fuera.)
const aQuienesNo = async (dia) => {
  const s = dia.sinSemana || []; if (!s.length) return [];
  return (await preguntar(`De ${juntos(s.map(p => p.nombre))} no hay nada registrado en toda la semana. ¿También se ${s.length === 1 ? "le" : "les"} paga ese día? Con “No” se les pone sólo a los demás.`)) ? [] : s.map(p => p.id);
};
const lunesDe = (f) => sumarDias(f, 1 - diaDeLaSemana(f));
export const semanaCerradaDe = (data, fecha) => estadoDeSemana(data.eventos || [], lunesDe(fecha), sumarDias(lunesDe(fecha), 6)).estado === "cerrada";
const PUEDEN = ["admin", "encargado"];
export const comoEstaEn = (data, fecha) => comoEstaElDia({ fecha, personas: data.trabajadores || [], eventos: data.eventos || [], actividades: data.actividades || [], asistencia: data.asistencia || [] });

// `siempre`: también cuando ya está todo dicho (en la tabla de ese día y en Asistencia, para poder quitarlo).
export function DiaFestivo({ dia, data, add, upd, session, siempre = false }) {
  const quien = quienDe(session), hoy = today(), cerrada = semanaCerradaDe(data, dia.fecha);
  if (!dia.festivo || !PUEDEN.includes(quien.rol)) return null;
  const { fecha, festivo, faltan, sinSemana = [], puestos, vacaciones, trabajaron } = dia, antes = fecha > hoy;
  const porDecidir = trabajaron.filter(t => t.porDia && !t.decidido), sinCuenta = trabajaron.filter(t => !t.porDia), decididos = trabajaron.filter(t => t.decidido);
  if (!siempre && (cerrada || !faltaDecir(dia))) return null;
  const sello = () => ({ quien, cuando: new Date().toISOString(), semanaCerrada: cerrada });
  const nombre = (id) => (data.trabajadores || []).find(t => t.id === id)?.nombre || "Alguien";
  const poner = async () => { const menos = faltan.length > sinSemana.length ? await aQuienesNo(dia) : [], r = ponerDiaSinTrabajo({ dia, menos, ...sello() }); if (!r.ok) { avisar(r.dice); return; } r.eventos.forEach(e => add("eventos", e)); avisar(r.dice); };
  const quitar = async () => {
    const motivo = await pedirTexto(`¿Por qué se le quita el festivo a ${puestos.length === 1 ? nombre(puestos[0].datos.trabajadorId) : `las ${puestos.length} personas`}? Queda escrito con tu nombre.`, "Sí se va a trabajar ese día");
    if (motivo == null || !motivo.trim()) return;
    const r = quitarDiaSinTrabajo({ dia, motivo: motivo.trim(), ...sello() }); if (!r.ok) { avisar(r.dice); return; }
    r.cambios.forEach(e => upd("eventos", e)); avisar("Quitado. Ese día se registra como cualquier otro.");
  };
  const cambiarVacaciones = () => {
    const r = vacacionesPorFestivo({ dia, ...sello() }); if (!r.ok) { avisar(r.dice); return; }
    for (const p of r.pares) { const v = vacaciones.find(e => e.id === p.anterior.id); if (v && cambioPermitido(v, p.anterior)) upd("eventos", p.anterior); add("eventos", p.nuevo); }
    avisar(`Listo: ese día ya no se les cuenta como vacaciones${r.pares.length === 1 ? "" : ` a los ${r.pares.length}`}. Se les paga igual.`);
  };
  const decidir = async (pago) => {
    let motivo = "";
    if (pago === "completo") { motivo = await pedirTexto(`¿Por qué se paga como un día normal a ${quienes(porDecidir.map(t => t.persona.nombre))}? Queda escrito con tu nombre.`, ""); if (motivo == null || !motivo.trim()) return; }
    const r = decidirFestivoTrabajado({ dia, pago, motivo, permitido: puedeOp("decidir_asistencia"), ...sello() }); if (!r.ok) { avisar(r.dice); return; }
    r.eventos.forEach(e => add("eventos", e));
    avisar(pago === "festivo" ? `Listo: además de su día, ${fmt(r.deMas)} más ${r.eventos.length === 1 ? `para ${porDecidir[0].persona.nombre}` : `entre los ${r.eventos.length}`}. Ya cuenta en el pago de la semana.` : "Listo: se paga como un día normal.");
  };
  const deMas = sumarDinero(porDecidir.map(t => t.doble));
  return (
    <div className="card" role="region" aria-label={`Día festivo: ${festivo.nombre}`} style={{ borderColor: "var(--gold)" }}>
      <div className="card-title" style={{ marginBottom: 4 }}>{fecha === hoy ? "Hoy es festivo" : antes ? `El ${diaConNombre(fecha)} es festivo` : `El ${diaConNombre(fecha)} fue festivo`}: {festivo.nombre}</div>
      {cerrada && <div className="text-xs text-muted">Esa semana ya está cerrada: para cambiar algo de ese día hay que reabrirla (con motivo).</div>}
      {faltan.length > 0 && !cerrada && <>
        <div className="text-sm" style={{ marginBottom: 8 }}>{antes ? "Es descanso de ley: si no se trabaja, cada quien cobra su día igual. Se puede dejar puesto desde hoy; si alguien sí viene, se le quita sólo a él." : `${faltan.length <= 4 ? quienes(faltan.map(p => p.nombre)) : `${faltan.length} personas`} no ${faltan.length === 1 ? "tiene" : "tienen"} nada registrado ese día. Es descanso de ley: se ${faltan.length === 1 ? "le" : "les"} paga su día igual.`}</div>
        {sinSemana.length > 0 && faltan.length > sinSemana.length && <div className="text-xs" style={{ marginBottom: 8, color: "var(--gold)" }}>De {juntos(sinSemana.map(p => p.nombre))} no hay nada registrado en toda la semana: al tocarlo se pregunta si también a {sinSemana.length === 1 ? "esa persona" : "ellos"}.</div>}
        <button className="btn btn-accent" style={{ width: "100%" }} onClick={poner}>{antes ? "Dejarlo puesto" : "Se descansó: ponerlo"} {faltan.length === 1 ? `para ${faltan[0].nombre}` : `para las ${faltan.length} personas`}</button>
      </>}
      {vacaciones.length > 0 && !cerrada && <div style={{ marginTop: 10 }}>
        <div className="text-sm">{quienes(vacaciones.map(e => nombre(e.datos.trabajadorId)))} {vacaciones.length === 1 ? "tiene" : "tienen"} puestas vacaciones ese día. Un festivo no gasta un día de vacaciones.</div>
        <button className="btn btn-outline btn-sm" style={{ marginTop: 6, width: "auto" }} onClick={cambiarVacaciones}>Cambiárselo a festivo</button>
      </div>}
      {porDecidir.length > 0 && !cerrada && <div style={{ marginTop: 10 }}>
        <div className="text-sm">{porDecidir.length === 1 ? "Trabajó" : "Trabajaron"} ese día: {quienes(porDecidir.map(t => t.persona.nombre))}. La ley pide pagar{porDecidir.length === 1 ? "le" : "les"}, además de su día, el doble: <b>{fmt(deMas)}</b> más{porDecidir.length === 1 ? "" : " entre todos"}. Mientras nadie decida, se {porDecidir.length === 1 ? "le" : "les"} paga su día.</div>
        {seOfrece(session, "decidir_asistencia")
          ? <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 6 }}><button className="btn btn-accent btn-sm" style={{ width: "auto" }} onClick={() => decidir("festivo")}>Pagar{porDecidir.length === 1 ? "le" : "les"} el doble</button><button className="btn btn-outline btn-sm" style={{ width: "auto" }} onClick={() => decidir("completo")}>Dejarlo como un día normal</button></div>
          : <div className="text-xs text-muted" style={{ marginTop: 4 }}>Lo decide un administrador.</div>}
      </div>}
      {sinCuenta.length > 0 && <div className="text-xs text-muted" style={{ marginTop: 8 }}>{quienes(sinCuenta.map(t => t.persona.nombre))} {sinCuenta.length === 1 ? "cobra" : "cobran"} por hora o a destajo, o su día no se registró en la tabla: lo que se {sinCuenta.length === 1 ? "le" : "les"} dé de más por el festivo se registra como bono.</div>}
      {siempre && decididos.length > 0 && <div className="text-xs text-muted" style={{ marginTop: 8 }}>{quienes(decididos.map(t => t.persona.nombre))}: {decididos.every(t => t.decidido === "festivo") ? "su día y además el doble" : "ya está decidido cómo se paga"}.</div>}
      {siempre && puestos.length > 0 && <div className="flex-b" style={{ gap: 8, marginTop: 8 }}><span className="text-xs text-muted">Puesto para {quienes(puestos.map(e => nombre(e.datos.trabajadorId)))}: {antes ? "se les pagará" : "se les paga"} su día.</span>{!cerrada && <button className="acc-link text-xs" style={{ flex: "0 0 auto", padding: 0 }} onClick={quitar}>Sí se trabaja: quitarlo</button>}</div>}
    </div>
  );
}
// En el inicio: sólo mientras falte algo por decir.
export function FestivosDelInicio({ data, add, upd, session }) {
  const hoy = today();
  const dias = useMemo(() => festivosPorDecir({ hoy, personas: data.trabajadores || [], eventos: data.eventos || [], actividades: data.actividades || [], asistencia: data.asistencia || [] }).filter(d => !diasDeLaRaya(data.costoRaya).has(d.fecha)), [hoy, data.trabajadores, data.eventos, data.actividades, data.asistencia, data.costoRaya]);   // el que ya viene en la raya de Excel se pagó ahí
  return dias.map(d => <DiaFestivo key={d.fecha} dia={d} data={data} add={add} upd={upd} session={session} />);
}
// UN DÍA QUE NO SE TRABAJÓ y no es festivo de ley (llovió, la fiesta del pueblo): se dice una vez por qué, y se les paga a los que no tienen nada.
export function NoSeTrabajo({ fecha, data, add, session, texto = "No se trabajó: pagarles su día", ...resto }) {
  const quien = quienDe(session);
  if (!PUEDEN.includes(quien.rol) || fecha > today()) return null;
  const decir = async () => {
    const dia = comoEstaEn(data, fecha), cerrada = semanaCerradaDe(data, fecha);
    const causa = dia.festivo ? dia.festivo.nombre : await pedirTexto(`¿Por qué no se trabajó el ${diaConNombre(fecha)}? A las ${dia.faltan.length} personas que no tienen nada registrado se les paga su día, y no se le carga a ninguna parcela.`, "");
    if (causa == null || !causa.trim()) return;
    const menos = dia.faltan.length > dia.sinSemana.length ? await aQuienesNo(dia) : [], r = ponerDiaSinTrabajo({ dia, causa: causa.trim(), menos, quien, cuando: new Date().toISOString(), semanaCerrada: cerrada });
    if (r.ok) r.eventos.forEach(e => add("eventos", e));
    avisar(r.dice);
  };
  return <button {...resto} aria-label={`El ${diaConNombre(fecha)} no se trabajó: pagarles su día`} onClick={decir}>{texto}</button>;
}

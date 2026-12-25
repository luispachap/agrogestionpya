// ¿SIGUEN DE VACACIONES? EN UNA TARJETA (src/vacacionesQueSiguen.js). La misma en la tabla de ese día y en Asistencia. Se quita a quien ya regresó y
// con un toque quedan los demás. No pone nada sola.
import { useMemo, useState } from "react";
import { diaConNombre } from "../calculos.js";
import { quienesSiguen, ponerlesVacaciones } from "../vacacionesQueSiguen.js";
import { semanaCerradaDe } from "./festivo.jsx";
import { avisar } from "../avisar.js";
import { quienDe } from "../piezas.jsx";

export function SiguenDeVacaciones({ fecha, data, add, session }) {
  const quien = quienDe(session), [regresaron, setRegresaron] = useState([]);
  const gente = useMemo(() => quienesSiguen({ fecha, personas: data.trabajadores || [], eventos: data.eventos || [], actividades: data.actividades || [], asistencia: data.asistencia || [] }), [fecha, data.trabajadores, data.eventos, data.actividades, data.asistencia]);
  if (!gente.length || !["admin", "encargado"].includes(quien.rol) || semanaCerradaDe(data, fecha)) return null;
  const uno = gente.length === 1, el = gente.every(p => p.el === gente[0].el) ? `El ${diaConNombre(gente[0].el)}` : "La última vez que se registró algo de ellos", van = gente.filter(p => !regresaron.includes(p.id));
  const poner = () => { const r = ponerlesVacaciones({ fecha, gente, menos: regresaron, quien, cuando: new Date().toISOString() }); if (r.ok) r.eventos.forEach(e => add("eventos", e)); avisar(r.dice); };
  const alterna = (id) => setRegresaron(l => (l.includes(id) ? l.filter(x => x !== id) : [...l, id]));
  return (
    <div className="card" role="region" aria-label={`¿Siguen de vacaciones el ${diaConNombre(fecha)}?`} style={{ borderColor: "var(--gold)" }}>
      <div className="card-title" style={{ marginBottom: 4 }}>¿{uno ? "Sigue" : "Siguen"} de vacaciones?</div>
      <div className="text-sm" style={{ marginBottom: 8 }}>{el} {uno ? `${gente[0].nombre} estaba` : "estaban"} de vacaciones y el {diaConNombre(fecha)} no {uno ? "tiene" : "tienen"} nada registrado: si no se dice, ese día no se {uno ? "le" : "les"} paga.{uno ? "" : " Toca a quien ya regresó para quitarlo."}</div>
      {!uno && <div role="group" aria-label="Quiénes siguen de vacaciones" style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 10 }}>{gente.map(p => { const va = !regresaron.includes(p.id); return <button key={p.id} className="btn btn-outline btn-sm" style={va ? { width: "auto", borderColor: "var(--gold)" } : { width: "auto", opacity: .6, textDecoration: "line-through" }} aria-pressed={va} onClick={() => alterna(p.id)}>{p.nombre}</button>; })}</div>}
      <button className="btn btn-accent" style={{ width: "100%" }} disabled={!van.length} onClick={poner}>{uno ? `Sí: ponerle vacaciones el ${diaConNombre(fecha)}` : `Sí: ponerles vacaciones el ${diaConNombre(fecha)} (${van.length})`}</button>
    </div>
  );
}

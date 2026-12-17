// LA LISTA DE NÓMINA FIRMADA, para revisarla y meterla (Luis, 17 dic; src/listaNomina.js). Se enseña la tabla tal como
// la leyó la IA: lo que no cuadra o trae algo escrito a mano va marcado y se puede corregir ahí mismo. Un toque la mete:
// queda la semana con lo dispersado (el costo de la raya lo usa exacto), los préstamos y abonos (se enseñan en
// Préstamos), faltas y horas, y la foto como la lista firmada de esa semana. No crea pagos, abonos ni deudas.
import { useMemo, useState } from "react";
import { fmt } from "../calculos";
import { CAMPOS, revisarRenglon, quienEsDeLaLista, meterLista, listasDeNomina } from "../listaNomina.js";
import { personasDeRayaLigadas } from "../costoRaya.js";

const TITULOS = { sueldo: "Sueldo", disperso: "Disperso", faltas: "Faltas", horas: "Horas", prestamo: "Préstamo (abono)", efectivo: "Efectivo", nuevoPrestamo: "Préstamo nuevo" };
const ENTEROS = ["faltas", "horas"];

export default function ListaDeNomina({ lista: inicial, doc, data, onMeter }) {
  const trabajadores = useMemo(() => (data.trabajadores || []).slice().sort((a, b) => String(a.nombre).localeCompare(String(b.nombre))), [data.trabajadores]);
  const [lista, setLista] = useState(() => {
    const ligas = personasDeRayaLigadas(data.eventos || []), anteriores = new Map();
    for (const l of listasDeNomina(data.eventos || [])) for (const r of l.renglones || []) if (r.trabajadorId) anteriores.set(r.llave, r.trabajadorId);
    return { ...inicial, renglones: (inicial.renglones || []).map(r => r.trabajadorId !== undefined ? r : { ...r, ...quienEsDeLaLista(r.nombre, { ligas, trabajadores, anteriores }) }) };
  });
  const [periodo, setPeriodo] = useState({ desde: inicial.periodo?.desde || "", hasta: inicial.periodo?.hasta || "" });
  const [dice, setDice] = useState("");
  const cambiar = (i, campo, valor) => setLista(l => ({ ...l, renglones: l.renglones.map((r, k) => {
    if (k !== i) return r;
    const n = campo === "trabajadorId" || campo === "nombre" ? valor : valor === "" ? null : Number(valor);
    return revisarRenglon({ ...r, [campo]: n, editado: true });
  }) }));
  const ojo = lista.renglones.filter(r => r.mirar.length).length;
  const sinQuien = lista.renglones.filter(r => r.nombre && !r.trabajadorId).length;
  const tot = (c) => lista.renglones.reduce((s, r) => s + (Number(r[c]) || 0), 0);
  const meter = () => {
    const p = periodo.desde && periodo.hasta && periodo.desde <= periodo.hasta ? { ok: true, desde: periodo.desde, hasta: periodo.hasta, escrito: lista.periodo?.escrito || "" } : { ok: false };
    const r = onMeter((s) => meterLista({ lista: { ...lista, periodo: p }, doc, foto: doc?.original || "", ...s }));
    if (r && !r.ok) setDice(r.dice);
  };
  return (
    <div className="card" style={{ borderColor: "var(--accent)" }}>
      <div className="text-sm"><b>Es una lista de nómina firmada.</b> Revísala contra la foto: lo marcado no cuadra (sueldo − disperso − préstamo ≠ efectivo) o trae algo escrito a mano. Corrige lo que haga falta y métela. No registra pagos, abonos ni deudas.</div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginTop: 8 }}>
        <span className="text-sm">Semana{lista.periodo?.escrito ? ` («${lista.periodo.escrito}»)` : ""}:</span>
        <input className="inp" type="date" aria-label="Primer día de la lista" value={periodo.desde} onChange={e => setPeriodo(p => ({ ...p, desde: e.target.value }))} style={{ width: "auto" }} />
        <span className="text-sm">al</span>
        <input className="inp" type="date" aria-label="Último día de la lista" value={periodo.hasta} onChange={e => setPeriodo(p => ({ ...p, hasta: e.target.value }))} style={{ width: "auto" }} />
      </div>
      {lista.periodo?.sinAnio && <div className="text-xs" style={{ color: "var(--gold)", marginTop: 4 }}>La lista no dice el año: se tomó el más cercano. Revísalo.</div>}
      <div className="text-xs text-muted" style={{ marginTop: 6 }}>{lista.renglones.length} personas · {ojo ? `${ojo} para revisar` : "todo cuadra"}{sinQuien ? ` · ${sinQuien} sin decir quién es` : ""} · disperso {fmt(tot("disperso"))} · efectivo {fmt(tot("efectivo"))}</div>
      <div style={{ overflowX: "auto", marginTop: 8 }}>
        <table className="text-xs" style={{ borderCollapse: "collapse", minWidth: 860, width: "100%" }}>
          <thead><tr>{["Nombre", "Quién es", ...CAMPOS.map(c => TITULOS[c]), "Escrito a mano"].map(h => <th key={h} style={{ textAlign: "left", padding: "4px 6px", borderBottom: "1px solid var(--border)" }}>{h}</th>)}</tr></thead>
          <tbody>{lista.renglones.map((r, i) => [
            <tr key={`r${i}`} style={{ background: r.mirar.length ? "color-mix(in srgb, var(--gold) 12%, transparent)" : "transparent" }}>
              <td style={{ padding: "3px 6px" }}><input className="inp" aria-label={`Nombre del renglón ${i + 1}`} value={r.nombre} onChange={e => cambiar(i, "nombre", e.target.value)} style={{ minWidth: 110, padding: "4px 6px" }} /></td>
              <td style={{ padding: "3px 6px" }}><select className="inp" aria-label={`Quién es ${r.nombre}`} value={r.trabajadorId || ""} onChange={e => cambiar(i, "trabajadorId", e.target.value)} style={{ minWidth: 130, padding: "4px 6px" }}>
                <option value="">{r.por === "varios" ? "¿Cuál? (hay varios)" : "Sin decir"}</option>
                {trabajadores.map(t => <option key={t.id} value={t.id}>{t.nombre}{t.activo === false ? " (ya no trabaja)" : ""}</option>)}
              </select></td>
              {CAMPOS.map(c => <td key={c} style={{ padding: "3px 6px" }}><input className="inp" type="number" step={ENTEROS.includes(c) ? 1 : 0.01} aria-label={`${TITULOS[c]} de ${r.nombre || `renglón ${i + 1}`}`} value={r[c] ?? ""} onChange={e => cambiar(i, c, e.target.value)} style={{ width: ENTEROS.includes(c) ? 54 : 92, padding: "4px 6px" }} /></td>)}
              <td style={{ padding: "3px 6px", minWidth: 140 }}>{r.aMano || ""}</td>
            </tr>,
            r.mirar.length ? <tr key={`m${i}`}><td colSpan={CAMPOS.length + 3} className="text-xs" style={{ color: "var(--gold)", padding: "0 6px 6px" }}>{r.mirar.join(" · ")}</td></tr> : null,
          ])}</tbody>
        </table>
      </div>
      {lista.notas?.length > 0 && <div className="text-xs" style={{ marginTop: 8 }}><b>Escrito abajo de la tabla:</b> {lista.notas.join(" · ")} <span className="text-muted">(no entra a ninguna cuenta; si es un gasto o un pago, va en su pantalla)</span></div>}
      {dice && <div className="text-sm" role="alert" style={{ color: "var(--red)", marginTop: 8 }}>{dice}</div>}
      <button className="btn-accent" style={{ marginTop: 10 }} onClick={meter}>Meter esta semana</button>
    </div>
  );
}

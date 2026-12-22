// La pantalla «Reparto» y lo que sólo ella usa. Salió de App.jsx TAL CUAL (etapa 3 de docs/PARTIR-APP.md): se baja hasta
// que se abre (src/perezosa.jsx). Lo que comparte con otras pantallas lo trae de ../piezas.jsx.
import { useState, useEffect } from "react";
import { asignar, terminar, anotarTareas, repartoActual } from "../cuadrillas.js";
import { catalogoEn as catalogoDeActividades } from "../actividades.js";
import { fmt, fmtN } from "../calculos";
import { today, AvisoReentrada, horaCorta, quienDe } from "../piezas.jsx";
import { enUso } from "../facilidad.js";

// A dónde va cada quien hoy. Se escoge a la gente que ya checó, se dice parcela
// y labor, y con UNA captura queda toda la cuadrilla. Cambiar de parcela o de
// labor es volver a mandar: lo anterior termina solo.
function Reparto({ data, add, session, onNav, onClose }) {
  const hoy = today();
  const [, setTic] = useState(0);
  useEffect(() => { const r = setInterval(() => setTic(n => n + 1), 60000); return () => clearInterval(r); }, []);
  const ahora = new Date().toISOString();
  const r = repartoActual(data.eventos, { fecha: hoy, hoy, ahora });
  const [sel, setSel] = useState({});
  const F0 = { parcelaId: "", actividad: "", otra: "", cuadrilla: "", hora: "" };
  const [form, setForm] = useState(F0);
  const [destajo, setDestajo] = useState(null);       // { grupo, porPersona: {id: cantidad}, soloTotal, cantidad, parejo, unidad, tarifa }
  const [dice, setDice] = useState("");
  const nombre = (id) => (data.trabajadores || []).find(t => t.id === id)?.nombre || "Sin ficha en este aparato";
  const parcela = (id) => (data.parcelas || []).find(p => p.id === id);
  const adentro = new Set([...r.sinAsignar.map(x => x.trabajadorId), ...r.grupos.flatMap(g => g.miembros.map(m => m.trabajadorId))]);
  const elegidos = Object.keys(sel).filter(id => sel[id] && adentro.has(id));
  const tocar = (id) => setSel(x => ({ ...x, [id]: !x[id] }));
  const marcarVarios = (ids, si) => setSel(x => ({ ...x, ...Object.fromEntries(ids.map(id => [id, si])) }));
  // Las actividades salen del catálogo único (lo de fábrica es lo que esta pantalla ya ofrecía, más lo que se haya agregado).
  const actividades = [...new Set([...catalogoDeActividades(data.eventos, hoy).nombres(["campo", "vehiculo"]), ...(data.eventos || []).filter(e => e.tipo === "asignacion").map(e => e.datos.actividad)])].sort((a, b) => a.localeCompare(b));
  const aIso = (hhmm) => new Date(`${hoy}T${hhmm}:00`).toISOString();
  const quien = quienDe(session);

  const mandar = () => {
    const veh = form.parcelaId.startsWith("v:") ? (data.maquinaria || []).find(m => m.id === form.parcelaId.slice(2)) : null;
    const res = asignar({ trabajadorIds: elegidos, parcelaId: veh ? null : form.parcelaId, vehiculoId: veh?.id || null, vehiculo: veh?.nombre || "", beneficiaId: veh && (form.actividad === "__otra__" ? form.otra : form.actividad) !== "Traslado de personal" ? form.beneficiaId || null : null, actividad: form.actividad === "__otra__" ? form.otra : form.actividad, cuadrilla: form.cuadrilla,
      desde: form.hora ? aIso(form.hora) : ahora, fecha: hoy, quien, capturado: ahora });
    if (!res.ok) { setDice(res.dice); return; }
    add("eventos", res.evento); setSel({}); setForm(f => ({ ...F0, parcelaId: f.parcelaId, actividad: f.actividad })); setDice("");
  };
  const acabaron = (ids) => {
    const res = terminar({ trabajadorIds: ids, desde: ahora, fecha: hoy, quien, capturado: ahora });
    if (!res.ok) { setDice(res.dice); return; }
    add("eventos", res.evento); setSel({}); setDice("");
  };
  const guardarDestajo = () => {
    const g = destajo.grupo;
    const comun = { parcelaId: g.parcelaId, actividad: g.actividad, unidad: destajo.unidad, tarifa: destajo.tarifa, cuando: ahora, fecha: hoy, quien, capturado: ahora };
    const res = destajo.soloTotal
      ? anotarTareas({ ...comun, trabajadorIds: g.miembros.map(m => m.trabajadorId), cantidad: destajo.cantidad, repartirParejo: destajo.parejo })
      : anotarTareas({ ...comun, produccion: g.miembros.map(m => ({ trabajadorId: m.trabajadorId, cantidad: destajo.porPersona[m.trabajadorId] })) });
    if (!res.ok) { setDice(destajo.soloTotal ? res.dice : res.dice === "Falta decir quiénes lo hicieron." ? "Falta cuánto hizo cada quien." : res.dice); return; }
    add("eventos", res.evento); setDestajo(null); setDice("");
  };
  const ficha = (id, desde) => (
    <button key={id} className={`rep-ficha${sel[id] ? " on" : ""}`} onClick={() => tocar(id)} aria-pressed={!!sel[id]}>
      <span className="rep-nom">{nombre(id)}</span><span className="rep-hr">desde {horaCorta(desde)}</span>
    </button>
  );

  return (
    <div>
      <div className="top-bar">
        <button className="btn-ghost" onClick={onClose}>‹</button><h2 style={{ flex: 1 }}>Equipos de trabajo</h2>
        <button className="btn btn-outline btn-sm" onClick={() => onNav("checador")}>Checador</button>
      </div>
      <div className="section-pad" style={{ paddingBottom: elegidos.length ? 330 : undefined }}>
        {adentro.size === 0 && (
          <div className="card"><div className="text-sm">Todavía nadie ha checado entrada hoy.</div>
            <div className="text-xs text-muted" style={{ marginTop: 6 }}>Aquí se asigna a quien ya está en el rancho. Quien llegó directo a campo se registra en el Checador, escogiendo su rancho.</div></div>
        )}
        {r.sinAsignar.length > 0 && (
          <div className="card">
            <div className="flex-b" style={{ marginBottom: 10 }}>
              <span className="card-title" style={{ marginBottom: 0, color: "var(--gold)" }}>Sin asignar ({r.sinAsignar.length})</span>
              <button className="acc-link" onClick={() => { const ids = r.sinAsignar.map(x => x.trabajadorId); marcarVarios(ids, !ids.every(id => sel[id])); }}>{r.sinAsignar.every(x => sel[x.trabajadorId]) ? "Quitar todos" : "Marcar todos"}</button>
            </div>
            <div className="rep-fichas">{r.sinAsignar.map(x => ficha(x.trabajadorId, x.desde))}</div>
            {r.sinAsignar.filter(x => x.anterior).map(x => (
              <button key={"c" + x.trabajadorId} className="acc-todo" style={{ marginTop: 8 }} onClick={() => {
                const res = asignar({ trabajadorIds: [x.trabajadorId], ...x.anterior, desde: ahora, fecha: hoy, quien, capturado: ahora });
                if (res.ok) add("eventos", res.evento); else setDice(res.dice);
              }}>{nombre(x.trabajadorId)}: continuar en {x.anterior.bodega ? "la bodega" : x.anterior.vehiculoId ? (x.anterior.vehiculo || "su vehículo") : parcela(x.anterior.parcelaId)?.nombre || "su parcela"} · {x.anterior.actividad}</button>
            ))}
            <div className="text-xs text-muted" style={{ marginTop: 8 }}>Están en el rancho pero su tiempo no se le carga a ninguna parcela.</div>
          </div>
        )}
        {r.grupos.map(g => (
          <div key={g.clave} className="card">
            <div className="flex-b" style={{ marginBottom: 2 }}>
              <span className="card-title" style={{ marginBottom: 0 }}>{g.bodega ? (g.bodega === "__general__" ? "Bodega (general)" : `Bodega · ${g.bodega}`) : g.vehiculoId ? (g.vehiculo || "Vehículo") : parcela(g.parcelaId)?.nombre || "Parcela que no está en este aparato"}</span>
              <span className="text-sm text-muted">{g.vehiculoId ? "en vehículo · " : ""}{g.miembros.length}</span>
            </div>
            <div className="text-sm" style={{ marginBottom: 10 }}>{g.actividad}{g.cuadrilla ? ` · ${g.cuadrilla}` : ""}</div>
            <div className="rep-fichas">{g.miembros.map(m => ficha(m.trabajadorId, m.desde))}</div>
            <div className="jor-acc">
              <button onClick={() => { const ids = g.miembros.map(m => m.trabajadorId); marcarVarios(ids, !ids.every(id => sel[id])); }}>Marcar a todos para moverlos</button>
              <button onClick={() => acabaron(g.miembros.map(m => m.trabajadorId))}>Ya acabaron</button>
              {!g.vehiculoId && <button onClick={() => { setDestajo({ grupo: g, porPersona: {}, soloTotal: false, cantidad: "", parejo: false, unidad: "caja", tarifa: "" }); setDice(""); }}>Anotar destajo</button>}
            </div>
          </div>
        ))}
        {r.sinChecar.length > 0 && (
          <div className="card">
            <div className="card-title" style={{ color: "var(--gold)" }}>Asignados sin haber checado ({r.sinChecar.length})</div>
            <div className="text-sm">{r.sinChecar.map(x => nombre(x.trabajadorId)).join(", ")}</div>
            <div className="text-xs text-muted" style={{ marginTop: 6 }}>No cuentan horas hasta que chequen su entrada (o un encargado la ponga en Jornadas, con su motivo).</div>
          </div>
        )}
        {dice && !elegidos.length && !destajo && <div className="text-sm" style={{ color: "var(--red)" }}>{dice}</div>}
      </div>

      {destajo && (
        <div className="modal-overlay" onClick={e => { if (e.target === e.currentTarget) setDestajo(null); }}>
          <div className="modal-sheet">
            <div className="card-title">Destajo · {parcela(destajo.grupo.parcelaId)?.nombre} · {destajo.grupo.actividad}</div>
            <div style={{ display: "flex", gap: 8 }}>
              <div className="form-group" style={{ flex: 1 }}><label className="form-label" htmlFor="dj-u">Se paga por</label><input id="dj-u" className="inp" value={destajo.unidad} onChange={e => setDestajo(d => ({ ...d, unidad: e.target.value }))} /></div>
              <div className="form-group" style={{ flex: 1 }}><label className="form-label" htmlFor="dj-t">A cómo cada una ($)</label><input id="dj-t" className="inp" type="number" inputMode="decimal" value={destajo.tarifa} onChange={e => setDestajo(d => ({ ...d, tarifa: e.target.value }))} /></div>
            </div>
            {!destajo.soloTotal && <>
              <div className="form-label" style={{ marginBottom: 6 }}>Cuánto hizo cada quien</div>
              {destajo.grupo.miembros.map(m => (
                <div key={m.trabajadorId} className="dj-fila">
                  <label htmlFor={`dj-${m.trabajadorId}`}>{nombre(m.trabajadorId)}</label>
                  <input id={`dj-${m.trabajadorId}`} className="inp" type="number" inputMode="decimal" placeholder="0" value={destajo.porPersona[m.trabajadorId] ?? ""} onChange={e => setDestajo(d => ({ ...d, porPersona: { ...d.porPersona, [m.trabajadorId]: e.target.value } }))} />
                  <span className="text-sm text-muted">{Number(destajo.porPersona[m.trabajadorId]) > 0 && Number(destajo.tarifa) > 0 ? fmt(Number(destajo.porPersona[m.trabajadorId]) * Number(destajo.tarifa)) : ""}</span>
                </div>
              ))}
            </>}
            {destajo.soloTotal && <>
              <div className="form-group"><label className="form-label" htmlFor="dj-c">Total entre los {destajo.grupo.miembros.length}</label><input id="dj-c" className="inp" type="number" inputMode="decimal" value={destajo.cantidad} onChange={e => setDestajo(d => ({ ...d, cantidad: e.target.value }))} /></div>
              <label className="dj-parejo"><input type="checkbox" checked={destajo.parejo} onChange={e => setDestajo(d => ({ ...d, parejo: e.target.checked }))} /> No se sabe cuánto hizo cada quien: repartirlo parejo</label>
            </>}
            <button className="acc-link" style={{ padding: "8px 0" }} onClick={() => { setDestajo(d => ({ ...d, soloTotal: !d.soloTotal })); setDice(""); }}>{destajo.soloTotal ? "Tengo cuánto hizo cada quien" : "Sólo tengo el total del grupo"}</button>
            {(() => { const u = destajo.soloTotal ? Number(destajo.cantidad) : Object.values(destajo.porPersona).reduce((t, v) => t + (Number(v) || 0), 0); return u > 0 && Number(destajo.tarifa) > 0 ? <div className="text-sm" style={{ marginBottom: 10 }}>Son {fmtN(u)} {destajo.unidad}: <b>{fmt(u * Number(destajo.tarifa))}</b> en total.</div> : null; })()}
            {dice && <div className="text-sm" style={{ color: "var(--red)", marginBottom: 8 }}>{dice}</div>}
            <div style={{ display: "flex", gap: 8 }}>
              <button className="btn btn-outline" style={{ flex: 1 }} onClick={() => setDestajo(null)}>No</button>
              <button className="btn btn-accent" style={{ flex: 1 }} onClick={guardarDestajo}>Guardar</button>
            </div>
          </div>
        </div>
      )}

      {elegidos.length > 0 && (
        <div className="rep-barra">
          <div className="flex-b" style={{ marginBottom: 8 }}>
            <b>Asignar a {elegidos.length}</b>
            <button className="acc-link" onClick={() => setSel({})}>Soltar</button>
          </div>
          <select className="inp" aria-label="Parcela o vehículo" value={form.parcelaId} onChange={e => setForm(f => ({ ...f, parcelaId: e.target.value, actividad: e.target.value.startsWith("v:") && !f.actividad ? "Traslado de personal" : f.actividad }))} style={{ marginBottom: 8 }}>
            <option value="">¿A qué parcela o vehículo?</option>
            <optgroup label="Parcelas">{enUso(data.parcelas).map(p => <option key={p.id} value={p.id}>{p.nombre}</option>)}</optgroup>
            {(data.maquinaria || []).length > 0 && <optgroup label="Vehículos y maquinaria (operador)">{(data.maquinaria || []).map(m => <option key={m.id} value={`v:${m.id}`}>{m.nombre}</option>)}</optgroup>}
          </select>
          {form.parcelaId && !form.parcelaId.startsWith("v:") && <AvisoReentrada data={data} parcelaId={form.parcelaId} />}
          {form.parcelaId.startsWith("v:") && form.actividad && form.actividad !== "Traslado de personal" && (
            <select className="inp" aria-label="Para qué parcela es" value={form.beneficiaId || ""} onChange={e => setForm(f => ({ ...f, beneficiaId: e.target.value }))} style={{ marginBottom: 8 }}>
              <option value="">¿Para qué parcela es? (si no es para ninguna, déjalo así)</option>
              {enUso(data.parcelas).map(p => <option key={p.id} value={p.id}>{p.nombre}</option>)}
            </select>
          )}
          {form.parcelaId.startsWith("v:") && <div className="text-xs text-muted" style={{ margin: "-2px 0 8px" }}>Su tiempo se le carga al vehículo con lo que ya gana, sólo mientras esté asignado. Al terminar el traslado se le asigna a lo que siga.</div>}
          <select className="inp" aria-label="Qué van a hacer" value={form.actividad} onChange={e => setForm(f => ({ ...f, actividad: e.target.value }))} style={{ marginBottom: 8 }}>
            <option value="">¿A hacer qué?</option>
            {actividades.map(a => <option key={a} value={a}>{a}</option>)}
            <option value="__otra__">Otra cosa…</option>
          </select>
          {form.actividad === "__otra__" && <input className="inp" placeholder="¿Qué van a hacer?" aria-label="Otra actividad" value={form.otra} onChange={e => setForm(f => ({ ...f, otra: e.target.value }))} style={{ marginBottom: 8 }} />}
          <div style={{ display: "flex", gap: 8, marginBottom: 8 }}>
            <input className="inp" placeholder="Nombre del equipo (opcional)" aria-label="Nombre del equipo" value={form.cuadrilla} onChange={e => setForm(f => ({ ...f, cuadrilla: e.target.value }))} style={{ flex: 2 }} />
            <input className="inp" type="time" aria-label="Desde qué hora (vacío = ahora)" value={form.hora} onChange={e => setForm(f => ({ ...f, hora: e.target.value }))} style={{ flex: 1 }} />
          </div>
          {dice && <div className="text-sm" style={{ color: "var(--red)", marginBottom: 6 }}>{dice}</div>}
          <button className="btn btn-accent" style={{ width: "100%" }} onClick={mandar}>Asignar{form.hora ? ` desde las ${form.hora}` : " desde ahorita"}</button>
          {(data.parcelas || []).length === 0 && <div className="text-xs text-muted" style={{ marginTop: 6 }}>No hay parcelas dadas de alta todavía.</div>}
        </div>
      )}
    </div>
  );
}

export default Reparto;

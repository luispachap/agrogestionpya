// La pantalla «GestionCiclos» y lo que sólo ella usa. Salió de App.jsx TAL CUAL (etapa 3 de docs/PARTIR-APP.md): se baja hasta
// que se abre (src/perezosa.jsx). Lo que comparte con otras pantallas lo trae de ../piezas.jsx.
import { avisar, preguntar, pedirTexto } from "../avisar.js";
import { unico, diaCorto, periodoCorto, fechaDicha } from "../calculos.js";
import { cosechadoEntre } from "../porCiclo.js";
import { esSoloConsumo } from "../movimientos.js";
import { useState } from "react";
import { Ic } from "../icons.jsx";
import { fmt, sumarDinero, delRancho, revisarTemporada, cerrarTemporada, reabrirTemporada } from "../calculos";
import { costoDe, ingresosDe, vendidoDe, today, EditorRegistro } from "../piezas.jsx";

// Resumen de un ciclo agrícola: agrupa costos, cosecha y ventas por rango de fechas
function resumenCiclo(data, ciclo) {
  const ini = ciclo.fechaInicio || "2000-01-01";
  const fin = ciclo.fechaFin || "2999-12-31";
  const enRango = f => f && f >= ini && f <= fin;
  const acts = (data.actividadesContables || data.actividades || []).filter(a => enRango(a.fecha) && !esSoloConsumo(a));
  const ing = delRancho(vendidoDe(data)).filter(g => enRango(g.fecha));
  // La temporada se cuenta con las reglas del cierre de mes (`costoDe`). Antes sumaba las entradas al almacén y las compras
  // de insumos como costo, y otra vez cuando esos insumos se usaban en una actividad: la misma urea dos veces.
  const k = costoDe(data, { desde: ini, hasta: fin });
  const costoTotal = k.rancho;
  const ingresoTotal = ingresosDe(data, ini, fin);
  return {
    ciclo, k, costoTotal, ingresoTotal,
    utilidad: sumarDinero(ingresoTotal, -costoTotal), cosecha: cosechadoEntre(data, ini, fin),
    nActs: acts.length, nIngresos: ing.length,
  };
}

/* ════════════ CICLOS AGRÍCOLAS — ADMIN ════════════ */
function GestionCiclos({ data, add, upd, del, session, onClose }) {
  const [showForm, setShowForm] = useState(false);
  const [detalle, setDetalle] = useState(null);
  const [editCiclo, setEditCiclo] = useState(null);
  const F0 = { nombre: "", fechaInicio: today(), fechaFin: "", notas: "" };
  const [form, setForm] = useState(F0);

  const guardar = () => {
    const r = revisarTemporada(form); if (!r.ok) { avisar(r.dice); return; }
    add("ciclos", { ...form, id: `ci${unico()}`, estado: "activo" });
    setForm(F0); setShowForm(false);
  };

  if (detalle) {
    const ciclo = (data.ciclos || []).find(c => c.id === detalle);
    if (!ciclo) { setDetalle(null); return null; }
    const r = resumenCiclo(data, ciclo);
    return (
      <div>
        <div className="top-bar">
          <button className="btn-ghost" onClick={() => setDetalle(null)}>‹</button>
          <h2>{ciclo.nombre}</h2>
        </div>
        <div className="section-pad">
          <div className="stat-row">
            <div className="stat-card wide">
              <div className="stat-label">Resultado de la temporada</div>
              <div className="stat-val" style={{ fontSize: 26, color: r.utilidad >= 0 ? "var(--safe)" : "var(--red)" }}>{fmt(r.utilidad)}</div>
              <div className="stat-sub">{ciclo.fechaFin ? periodoCorto(ciclo.fechaInicio, ciclo.fechaFin) : `desde el ${fechaDicha(ciclo.fechaInicio)}, en curso`}</div>
            </div>
          </div>
          <div className="stat-row">
            <div className="stat-card"><div className="stat-label">Ingresos</div><div className="stat-val" style={{ fontSize: 16, color: "var(--safe)" }}>{fmt(r.ingresoTotal)}</div></div>
            <div className="stat-card"><div className="stat-label">Costos y gastos</div><div className="stat-val" style={{ fontSize: 16, color: "var(--red)" }}>{fmt(r.costoTotal)}</div></div>
          </div>
          <div className="card">
            <div className="card-title">Desglose de costos de la temporada</div>
            {[["Producción en parcelas (directo y lo indirecto que les toca)", r.k.completo], ["Trabajo de bodega de un cultivo", r.k.bodega.total], ["Sin parcela (a la vista, sin repartir)", r.k.sinParcela.total],
              ["Indirectos pendientes de repartir", r.k.pendiente], ["Lo que no fue de producción", r.k.noProduccion], ["Gastos generales de operación y administración", r.k.generales.total]].filter(([, v]) => v).map(([l, v]) => (
              <div key={l} className="flex-b" style={{ padding: "4px 0" }}><span className="text-sm text-muted">{l}</span><span className="text-sm">{fmt(v)}</span></div>))}
            <div className="flex-b" style={{ padding: "8px 0 2px", borderTop: "2px solid var(--accent)", marginTop: 6 }}><span className="font-bold">Total de costos y gastos</span><span className="font-bold" style={{ color: "var(--red)" }}>{fmt(r.costoTotal)}</span></div>
            {r.k.paraAlmacen > 0 && <div className="text-xs text-muted mt-2">Comprado para el almacén en la temporada: {fmt(r.k.paraAlmacen)}. No está en el total: cuenta cuando se usa.</div>}
            {(r.k.porClasificar.monto > 0 || r.k.porValuar > 0) && <div className="text-xs mt-2" style={{ color: "var(--gold)" }}>Fuera del total hasta que se aclare: {r.k.porClasificar.monto > 0 ? `${fmt(r.k.porClasificar.monto)} en insumos por clasificar` : ""}{r.k.porClasificar.monto > 0 && r.k.porValuar > 0 ? " · " : ""}{r.k.porValuar > 0 ? `${fmt(r.k.porValuar)} de compras por recibir o valuar` : ""}.</div>}
          </div>
          <div className="card">
            <div className="card-title">Producción y actividad</div>
            <div className="flex-b" style={{ padding: "4px 0" }}><span className="text-sm text-muted">Cosechado{r.cosecha.de && <span className="text-xs"> ({r.cosecha.de.toLowerCase()})</span>}</span><span className="text-sm font-bold">{r.cosecha.dice}</span></div>
            <div className="flex-b" style={{ padding: "4px 0" }}><span className="text-sm text-muted">Actividades de campo</span><span className="text-sm">{r.nActs}</span></div>
            <div className="flex-b" style={{ padding: "4px 0" }}><span className="text-sm text-muted">Ventas/ingresos</span><span className="text-sm">{r.nIngresos}</span></div>
          </div>
          {ciclo.notas && <div className="card"><div className="card-title">Notas</div><div className="text-sm text-muted">{ciclo.notas}</div></div>}
          <button className="btn btn-outline mb-2" onClick={() => setEditCiclo(ciclo)}><Ic e="✏️" /> Editar datos de la temporada</button>
          {ciclo.estado === "activo" ? (
            <button className="btn btn-accent" onClick={async () => { if ((await preguntar(ciclo.fechaFin ? "¿Cerrar esta temporada?" : "¿Cerrar esta temporada? Termina hoy."))) { const r = cerrarTemporada(ciclo, { hoy: today(), quien: session?.nombre || "—", cuando: new Date().toISOString() }); if (!r.ok) { avisar(r.dice); return; } upd("ciclos", r.ciclo); setDetalle(null); } }}><Ic e="🔒" /> Cerrar temporada</button>
          ) : (
            <button className="btn btn-outline" onClick={async () => { const motivo = (await pedirTexto("¿Por qué se reabre esta temporada?")); if (motivo == null) return; const r = reabrirTemporada(ciclo, { motivo, quien: session?.nombre || "—", cuando: new Date().toISOString() }); if (!r.ok) { avisar(r.dice); return; } upd("ciclos", r.ciclo); }}>Reabrir temporada</button>
          )}
          {(ciclo.historial || []).length > 0 && <div className="text-xs text-muted mt-2" aria-label="Historial de la temporada">{ciclo.historial.map((h, i) => <div key={i}>{h.que === "cerrada" ? "Cerrada" : "Reabierta"} por {h.quien} el {diaCorto(h.cuando)}{h.motivo ? ` — ${h.motivo}` : ""}</div>)}</div>}
          <button className="btn btn-danger mt-2" onClick={async () => { if ((await preguntar("¿Eliminar esta temporada? No borra los movimientos, solo la temporada."))) { del("ciclos", ciclo.id); setDetalle(null); } }}><Ic e="🗑" /> Eliminar temporada</button>
        </div>
        {editCiclo && (
          <EditorRegistro
            seccion="ciclos" registro={editCiclo} titulo={editCiclo.nombre} upd={upd}
            campos={[["nombre", "Nombre de la temporada", "text"], ["fechaInicio", "Fecha de inicio", "date"], ["fechaFin", "Fecha de fin", "date"], ["notas", "Notas", "textarea"]]}
            onClose={() => setEditCiclo(null)}
          />
        )}
      </div>
    );
  }

  const ciclos = [...(data.ciclos || [])].sort((a, b) => (b.fechaInicio || "").localeCompare(a.fechaInicio || ""));
  return (
    <div>
      <div className="top-bar">
        <button className="btn-ghost" onClick={onClose}>‹</button>
        <h2>Temporadas</h2>
        <button className="btn btn-accent btn-sm" onClick={() => setShowForm(v => !v)}>{showForm ? "✕" : "+"}</button>
      </div>
      <div className="section-pad">
        {showForm && (
          <div className="card ab">
            <div className="card-title">Nueva temporada</div>
            <div className="form-group"><label className="form-label">Nombre de la temporada</label><input className="inp" placeholder="Ej: Primavera-Verano 2025" value={form.nombre} onChange={e => setForm(f => ({ ...f, nombre: e.target.value }))} /></div>
            <div className="form-group"><label className="form-label">Fecha de inicio</label><input type="date" className="inp" value={form.fechaInicio} onChange={e => setForm(f => ({ ...f, fechaInicio: e.target.value }))} /></div>
            <div className="form-group"><label className="form-label">Fecha de fin (opcional)</label><input type="date" className="inp" value={form.fechaFin} onChange={e => setForm(f => ({ ...f, fechaFin: e.target.value }))} /></div>
            <div className="form-group"><label className="form-label">Notas</label><textarea className="inp" value={form.notas} onChange={e => setForm(f => ({ ...f, notas: e.target.value }))} /></div>
            <button className="btn btn-accent" onClick={guardar}>Crear temporada</button>
          </div>
        )}
        <div className="text-xs text-muted mb-3" style={{ paddingLeft: 4 }}>Una temporada junta TODO el rancho entre dos fechas que tú pongas. Lo de cada cultivo (Ajo 2026-2027, Chile 2026…) ya sale solo, sin dar de alta nada, en Finanzas y en Reportes.</div>
        {ciclos.length === 0 && <div className="text-muted text-sm" style={{ textAlign: "center", padding: "32px 0" }}>Sin temporadas. Usa "+" para crear una.</div>}
        {ciclos.map(c => {
          const r = resumenCiclo(data, c);
          return (
            <div key={c.id} className="card" style={{ cursor: "pointer" }} onClick={() => setDetalle(c.id)}>
              <div className="flex-b mb-2">
                <div>
                  <div className="font-bold font-syne" style={{ fontSize: 15 }}>{c.nombre}</div>
                  <div className="text-xs text-muted">{c.fechaFin ? periodoCorto(c.fechaInicio, c.fechaFin) : `desde el ${fechaDicha(c.fechaInicio)}, en curso`}</div>
                </div>
                <span className={`badge badge-${c.estado === "activo" ? "green" : "gray"}`}>{c.estado === "activo" ? "Activo" : "Cerrado"}</span>
              </div>
              <div className="flex-b">
                <span className="text-xs text-muted">Ingresos {fmt(r.ingresoTotal)} · Costos {fmt(r.costoTotal)}</span>
                <span className="font-bold" style={{ color: r.utilidad >= 0 ? "var(--safe)" : "var(--red)" }}>{fmt(r.utilidad)}</span>
              </div>
              <div className="text-xs text-accent" style={{ marginTop: 6, fontWeight: 700 }}>Ver resultado de la temporada ›</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default GestionCiclos;

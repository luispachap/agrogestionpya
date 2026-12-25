// La pantalla «EncargadoTareas» y lo que sólo ella usa. Salió de App.jsx TAL CUAL (etapa 3 de docs/PARTIR-APP.md): se baja hasta
// que se abre (src/perezosa.jsx). Lo que comparte con otras pantallas lo trae de ../piezas.jsx.
import { avisar, preguntar } from "../avisar.js";
import { unico, fechaDicha } from "../calculos.js";
import { useState } from "react";
import { Ic } from "../icons.jsx";
import { today, AvisoReentrada, nombreDeCategoria, EditorRegistro } from "../piezas.jsx";
import { enUso } from "../facilidad.js";

/* ════════════ ENCARGADO — TAREAS E INCIDENCIAS ════════════ */
function EncargadoTareas({ data, add, upd, del, session }) {
  const [tab, setTab] = useState("tareas");
  const [showForm, setShowForm] = useState(false);
  const [editTarea, setEditTarea] = useState(null);
  const FORM0 = { asignadoA: "", parcelaId: "", titulo: "", detalle: "", prioridad: "media" };
  const [form, setForm] = useState(FORM0);
  // Reporte de incidencia/necesidad
  const [showInc, setShowInc] = useState(false);
  const FINC0 = { tipo: "equipo", clase: "incidencia", desc: "", prioridad: "media" };
  const [incForm, setIncForm] = useState(FINC0);

  const guardarTarea = () => {
    if (!form.asignadoA || !form.titulo) { avisar("Falta asignar a quién y el título"); return; }
    add("tareas", { ...form, id: `ta${unico()}`, fecha: today(), asignadoPor: session.id, estado: "pendiente" });
    setForm(FORM0); setShowForm(false);
  };
  const guardarInc = () => {
    if (!incForm.desc.trim()) { avisar("Describe la incidencia o necesidad"); return; }
    add("incidencias", {
      id: `inc${unico()}`, fecha: today(), trabajadorId: session.id, tipoTrab: "encargado",
      tipo: incForm.tipo, clase: incForm.clase, desc: incForm.desc, estado: "pendiente", prioridad: incForm.prioridad,
    });
    setIncForm(FINC0); setShowInc(false);
  };

  const tareas = [...(data.tareas || [])].sort((a, b) => b.fecha.localeCompare(a.fecha));
  const misIncidencias = (data.incidencias || []).filter(i => i.trabajadorId === session.id);

  return (
    <div>
      <div className="top-bar">
        <h2>Tareas</h2>
        <button className="btn btn-accent btn-sm" onClick={() => { tab === "tareas" ? setShowForm(v => !v) : setShowInc(v => !v); }}>
          {(tab === "tareas" ? showForm : showInc) ? "✕" : "+"}
        </button>
      </div>
      <div className="tabs-pill">
        {[["tareas", "Indicaciones"], ["incidencias", "Incidencias y necesidades"]].map(([v, lb]) => (
          <button key={v} className={`tab-pill${tab === v ? " active" : ""}`} onClick={() => { setTab(v); setShowForm(false); setShowInc(false); }}>{lb}</button>
        ))}
      </div>

      {tab === "tareas" && showForm && (
        <div className="section-pad">
          <div className="card ab">
            <div className="card-title">Nueva indicación</div>
            <div className="form-group"><label className="form-label">Asignar a</label>
              <select className="inp" value={form.asignadoA} onChange={e => setForm(f => ({ ...f, asignadoA: e.target.value }))}>
                <option value="">Seleccionar...</option>
                <optgroup label="Trabajadores de planta">
                  {enUso(data.trabajadores).map(t => <option key={t.id} value={t.id}>{t.nombre} ({nombreDeCategoria(t.categoria)})</option>)}
                </optgroup>
                <optgroup label="Cuadrillas">
                  {data.cuadrillas.map(c => <option key={c.id} value={c.id}>{c.nombre}</option>)}
                </optgroup>
              </select>
            </div>
            <div className="form-group"><label className="form-label">Parcela (opcional)</label>
              <select className="inp" value={form.parcelaId} onChange={e => setForm(f => ({ ...f, parcelaId: e.target.value }))}>
                <option value="">Sin parcela específica</option>
                {enUso(data.parcelas).map(p => <option key={p.id} value={p.id}>{p.emoji} {p.nombre}</option>)}
              </select>
              {form.parcelaId && <AvisoReentrada data={data} parcelaId={form.parcelaId} />}
            </div>
            <div className="form-group"><label className="form-label">¿Qué debe hacer?</label><input className="inp" placeholder="Ej: Regar el lote norte" value={form.titulo} onChange={e => setForm(f => ({ ...f, titulo: e.target.value }))} /></div>
            <div className="form-group"><label className="form-label">Detalle (opcional)</label><textarea className="inp" placeholder="Instrucciones adicionales..." value={form.detalle} onChange={e => setForm(f => ({ ...f, detalle: e.target.value }))} /></div>
            <div className="form-group"><label className="form-label">Prioridad</label>
              <div className="pill-group">
                {[["alta", "Alta"], ["media", "Media"], ["baja", "Baja"]].map(([v, lb]) => (
                  <button key={v} className={`pill${form.prioridad === v ? " active" : ""}`} onClick={() => setForm(f => ({ ...f, prioridad: v }))}>{lb}</button>
                ))}
              </div>
            </div>
            <button className="btn btn-accent" onClick={guardarTarea}>Enviar indicación</button>
          </div>
        </div>
      )}

      {tab === "incidencias" && showInc && (
        <div className="section-pad">
          <div className="card ab">
            <div className="card-title">Reportar al administrador</div>
            <div className="form-group"><label className="form-label">¿Qué quieres reportar?</label>
              <div className="option-grid" style={{ marginBottom: 0 }}>
                {[["incidencia", "⚠️", "Incidencia", "Algo falló o se dañó"], ["necesidad", "📋", "Necesidad", "Falta algo o se requiere"]].map(([v, ic, lb, sb]) => (
                  <div key={v} className={`option-card${incForm.clase === v ? " active" : ""}`} onClick={() => setIncForm(f => ({ ...f, clase: v }))}>
                    <span className="oc-icon"><Ic e={ic} /></span><span className="oc-label">{lb}</span><span className="oc-sub">{sb}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="form-group"><label className="form-label">Categoría</label>
              <select className="inp" value={incForm.tipo} onChange={e => setIncForm(f => ({ ...f, tipo: e.target.value }))}>
                <option value="equipo">Equipo / maquinaria</option>
                <option value="seguridad">Seguridad</option>
                <option value="cultivo">Cultivo</option>
                <option value="insumo">Insumos / materiales</option>
                <option value="personal">Personal</option>
                <option value="otro">Otro</option>
              </select>
            </div>
            <div className="form-group"><label className="form-label">Descripción</label><textarea className="inp" style={{ minHeight: 110 }} placeholder={incForm.clase === "necesidad" ? "Ej: Se necesitan más mangueras de riego..." : "Ej: La bomba de riego dejó de funcionar..."} value={incForm.desc} onChange={e => setIncForm(f => ({ ...f, desc: e.target.value }))} /></div>
            <div className="form-group"><label className="form-label">Prioridad</label>
              <div className="pill-group">
                {[["alta", "Alta"], ["media", "Media"], ["baja", "Baja"]].map(([v, lb]) => (
                  <button key={v} className={`pill${incForm.prioridad === v ? " active" : ""}`} onClick={() => setIncForm(f => ({ ...f, prioridad: v }))}>{lb}</button>
                ))}
              </div>
            </div>
            <button className="btn btn-accent" onClick={guardarInc}>Enviar reporte</button>
          </div>
        </div>
      )}

      <div className="section-pad">
        {tab === "tareas" && (
          <>
            {tareas.length === 0 && <div className="text-muted text-sm" style={{ textAlign: "center", padding: "32px 0" }}>Sin indicaciones. Usa "+" para crear una.</div>}
            {tareas.map(t => {
              const trab = data.trabajadores.find(w => w.id === t.asignadoA) || data.cuadrillas.find(c => c.id === t.asignadoA);
              const p = data.parcelas.find(x => x.id === t.parcelaId);
              return (
                <div key={t.id} className="card" style={{ padding: 14 }}>
                  <div className="flex-b mb-2">
                    <span className={`badge badge-${t.prioridad === "alta" ? "red" : t.prioridad === "media" ? "gold" : "green"}`}>{t.prioridad}</span>
                    <span className={`badge badge-${t.estado === "completada" ? "green" : "gray"}`}>{t.estado === "completada" ? "✓ Completada" : "Pendiente"}</span>
                  </div>
                  <div className="font-bold text-sm">{t.titulo}</div>
                  {t.detalle && <div className="text-xs text-muted" style={{ marginTop: 3 }}>{t.detalle}</div>}
                  <div className="text-xs text-muted" style={{ marginTop: 6 }}><Ic e="👷" /> {trab?.nombre || "—"}{p ? `· ${p.nombre}` : ""} · {fechaDicha(t.fecha)}</div>
                  <div className="gap-row mt-2">
                    {t.estado !== "completada" && <button className="btn btn-outline btn-sm" style={{ flex: 1 }} onClick={() => upd("tareas", { ...t, estado: "completada", completadaPor: { id: session.id, nombre: session.nombre, rol: session.role }, completadaEn: new Date().toISOString() })}>Marcar completada</button>}
                    <button className="btn btn-outline btn-sm" style={{ flex: "0 0 auto" }} onClick={() => setEditTarea(t)}><Ic e="✏️" /></button>
                    <button className="btn btn-danger btn-sm" style={{ flex: "0 0 auto" }} aria-label="Borrar la indicación" onClick={async () => { if ((await preguntar(`¿Borrar la indicación «${t.titulo}»? ${trab?.nombre || "La persona"} deja de verla.`))) del("tareas", t.id); }}><Ic e="🗑" /></button>
                  </div>
                </div>
              );
            })}
          </>
        )}
        {tab === "incidencias" && (
          <>
            {misIncidencias.length === 0 && <div className="text-muted text-sm" style={{ textAlign: "center", padding: "32px 0" }}>Sin reportes enviados. Usa "+" para reportar.</div>}
            {misIncidencias.map(inc => (
              <div key={inc.id} className="card" style={{ padding: 14 }}>
                <div className="flex-b mb-2">
                  <span className={`badge badge-${inc.clase === "necesidad" ? "blue" : "gold"}`}>{inc.clase === "necesidad" ? "Necesidad" : "Incidencia"}</span>
                  <span className={`badge badge-${inc.estado === "resuelta" ? "green" : "gold"}`}>{inc.estado === "resuelta" ? "✓ Resuelta" : "Pendiente"}</span>
                </div>
                <div className="font-bold text-sm">{inc.desc || inc.descripcion}</div>
                <div className="text-xs text-muted" style={{ marginTop: 4 }}>{inc.tipo} · {inc.prioridad} · {fechaDicha(inc.fecha)}</div>
              </div>
            ))}
          </>
        )}
      </div>
      {editTarea && (
        <EditorRegistro
          seccion="tareas" registro={editTarea} titulo={editTarea.titulo} upd={upd} del={del}
          campos={[
            ["titulo", "Título de la tarea", "text"],
            ["detalle", "Detalle", "textarea"],
            ["prioridad", "Prioridad", "select", [{ v: "alta", l: "Alta" }, { v: "media", l: "Media" }, { v: "baja", l: "Baja" }]],
            ["estado", "Estado", "select", [{ v: "pendiente", l: "Pendiente" }, { v: "completada", l: "Completada" }]],
            ["fecha", "Fecha", "date"],
          ]}
          onClose={() => setEditTarea(null)}
        />
      )}
    </div>
  );
}

export default EncargadoTareas;

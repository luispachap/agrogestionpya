// La pantalla «AgronomoIndicaciones» y lo que sólo ella usa. Salió de App.jsx TAL CUAL (etapa 3 de docs/PARTIR-APP.md): se baja hasta
// que se abre (src/perezosa.jsx). Lo que comparte con otras pantallas lo trae de ../piezas.jsx.
import { porQue } from "../porQue.js";
import { avisar, preguntar } from "../avisar.js";
import { unico, fechaDicha } from "../calculos.js";
import { useState } from "react";
import { Ic } from "../icons.jsx";
import { fmt, fmtN, formatearTelefonoMX } from "../calculos";
import { rotuloDeParcela, enUso } from "../facilidad.js";
import { today, AvisoReentrada, EditorRegistro, nombreDeCategoria } from "../piezas.jsx";
import { cultivoDeParcela } from "../ciclos.js";

/* ──── Helpers de WhatsApp e indicaciones ──── */
// Arma el mensaje de WhatsApp para una indicación y devuelve un URL de wa.me
function urlWhatsAppIndicacion(data, tarea) {
  const parcela = data.parcelas.find(p => p.id === tarea.parcelaId);
  const partes = [];
  partes.push(`*INDICACIÓN — Agroselectos P&A*`);
  partes.push(``);
  partes.push(`*${tarea.titulo || "Indicación"}*`);
  if (parcela) partes.push(`Parcela: ${[parcela.nombre, cultivoDeParcela(parcela, data.siembras)].filter(Boolean).join(" · ")}`);
  if (tarea.prioridad) partes.push(`Prioridad: ${tarea.prioridad}`);
  if (tarea.detalle) { partes.push(``); partes.push(tarea.detalle); }
  partes.push(``);
  partes.push(`Fecha: ${tarea.fecha || ""}`);
  const mensaje = encodeURIComponent(partes.join("\n"));
  // Buscar teléfono del destinatario en cualquiera de las colecciones
  const buscarTel = (id) => {
    const tipos = ["trabajadores", "encargados", "agronomos", "cuadrillas"];
    for (const tipo of tipos) {
      const persona = (data[tipo] || []).find(x => x.id === id);
      if (persona && persona.telefono) return formatearTelefonoMX(persona.telefono);
    }
    return "";
  };
  const tel = buscarTel(tarea.asignadoA);
  return tel ? `https://wa.me/${tel}?text=${mensaje}` : `https://wa.me/?text=${mensaje}`;
}

// Marca una indicación como completada y crea una actividad real ligada a ella.
// Si la indicación menciona un insumo, descuenta inventario y carga costo a la parcela.
function completarIndicacion({ tarea, datosActividad, data, add, upd, setInv, session }) {
  const actividadId = `act${unico()}`;
  const horasNum = parseFloat(datosActividad.horas) || 0;
  const cantidadInsumoNum = parseFloat(datosActividad.cantidadInsumo) || 0;

  // Crear la actividad real
  // Quien hizo el trabajo es el asignado a la indicación (no necesariamente quien la marca como hecha).
  const trabajadorId = tarea.asignadoA || (session && session.id);
  const trabajador = (data.trabajadores || []).find(t => t.id === trabajadorId);
  const actividad = {
    id: actividadId,
    fecha: datosActividad.fecha || today(),
    parcelaId: tarea.parcelaId || datosActividad.parcelaId || "",
    tipo: tarea.titulo || datosActividad.tipo || "Indicación",
    horas: horasNum,
    horas_trab: horasNum, // alias para compatibilidad con campos viejos
    notas: datosActividad.notas || "",
    indicacionId: tarea.id,
    trabajadorId,
    // registradoPor: quien hizo el trabajo, para que el cálculo de mano de obra le impute a esa persona
    registradoPor: trabajador
      ? { rol: "trabajador", id: trabajadorId, nombre: trabajador.nombre }
      : { rol: session.role, id: session.id, nombre: session.nombre },
    // marcadoPor: quien apretó el botón "marcar como hecha", para trazabilidad
    marcadoPor: { rol: session.role, id: session.id, nombre: session.nombre },
  };

  // Si la indicación tenía insumo asociado y se aplicó cantidad, descontar y cargar costo
  let costoInsumo = 0;
  if (tarea.insumoId && cantidadInsumoNum > 0) {
    const inv = (data.inventario || []).find(i => i.id === tarea.insumoId);
    if (inv) {
      const parcela = data.parcelas.find(p => p.id === tarea.parcelaId);
      setInv(tarea.insumoId, -cantidadInsumoNum, {
        fecha: actividad.fecha,
        concepto: `Aplicación ${tarea.titulo || ""}${parcela ? " — " + parcela.nombre : ""}`.trim(),
        parcelaId: tarea.parcelaId || "",
        actividadId,
        indicacionId: tarea.id,
        registradoPor: { rol: session.role, id: session.id, nombre: session.nombre },
      });
      costoInsumo = (inv.costo_unit || 0) * cantidadInsumoNum;
      actividad.insumoId = tarea.insumoId;
      actividad.cantidadInsumo = cantidadInsumoNum;
      actividad.costoInsumo = costoInsumo;
    }
  }
  add("actividades", actividad);

  // Si hubo costo de insumo, generar egreso ligado a la parcela
  const parcela = data.parcelas.find(p => p.id === tarea.parcelaId);
  if (costoInsumo > 0 && tarea.parcelaId) {
    add("egresos", {
      fecha: actividad.fecha,
      concepto: `Aplicación ${tarea.titulo || ""} — ${parcela ? parcela.nombre : "parcela"}`.trim(),
      categoria: "insumos", monto: costoInsumo, parcelaId: tarea.parcelaId,
      actividadId, indicacionId: tarea.id, deInventario: true,
      registradoPor: { rol: session.role, id: session.id, nombre: session.nombre },
    });
  }

  // Marcar la indicación como completada y guardar el id de la actividad
  upd("tareas", { ...tarea, estado: "completada", actividadId, fechaCompletada: actividad.fecha });
  return { actividadId, costoInsumo };
}

/* ──── Agrónomo: indicaciones a regadores y droneros ──── */
function AgronomoIndicaciones({ data, add, upd, del, setInv, session, onClose }) {
  const [showForm, setShowForm] = useState(false);
  const [editItem, setEditItem] = useState(null);
  const [tareaACompletar, setTareaACompletar] = useState(null);
  const F0 = { asignadoA: "", parcelaId: "", titulo: "", detalle: "", prioridad: "media", insumoId: "", cantidadInsumo: "" };
  const [form, setForm] = useState(F0);

  // Solo regadores y droneros (por categoría)
  const operadores = data.trabajadores.filter(t => {
    const c = (t.categoria || "").toLowerCase();
    return c.includes("riego") || c.includes("regad") || c.includes("dron");
  });
  const destinatarios = operadores.length > 0 ? operadores : data.trabajadores;

  const guardar = () => {
    if (!form.asignadoA || !form.titulo) { avisar("Falta destinatario o indicación"); return; }
    add("tareas", {
      ...form, id: `ta${unico()}`, fecha: today(),
      asignadoPor: session.id, estado: "pendiente", origen: "agronomo",
    });
    setForm(F0); setShowForm(false);
  };

  const misIndicaciones = (data.tareas || []).filter(t => t.asignadoPor === session.id)
    .sort((a, b) => b.fecha.localeCompare(a.fecha));

  return (
    <div>
      <div className="top-bar">
        <button className="btn-ghost" onClick={onClose}>‹</button>
        <h2 style={{ flex: 1 }}>Indicaciones</h2>
        <button className="btn btn-accent btn-sm" onClick={() => setShowForm(v => !v)}>{showForm ? "✕" : "+ Nueva"}</button>
      </div>
      <div className="section-pad">
        <div className="text-xs text-muted mb-3" style={{ paddingLeft: 4 }}>Manda indicaciones de fertilización y manejo a los regadores y droneros.</div>
        {showForm && (
          <div className="card ab">
            <div className="card-title">Nueva indicación</div>
            <div className="form-group"><label className="form-label">¿A quién?</label>
              <select className="inp" value={form.asignadoA} onChange={e => setForm(f => ({ ...f, asignadoA: e.target.value }))}>
                <option value="">Seleccionar...</option>
                {destinatarios.map(t => { const c = nombreDeCategoria(t.categoria); return <option key={t.id} value={t.id}>{t.nombre}{c && c !== "general" ? ` — ${c}` : ""}</option>; })}
              </select>
            </div>
            <div className="form-group"><label className="form-label">Parcela</label>
              <select className="inp" value={form.parcelaId} onChange={e => setForm(f => ({ ...f, parcelaId: e.target.value }))}>
                <option value="">Sin parcela específica</option>
                {enUso(data.parcelas).map(p => <option key={p.id} value={p.id}>{rotuloDeParcela(p, data.ranchos)}</option>)}
              </select>
              {form.parcelaId && <AvisoReentrada data={data} parcelaId={form.parcelaId} />}
            </div>
            <div className="form-group"><label className="form-label">Indicación</label><input className="inp" placeholder="Ej: Aplicar fertirriego en bloque norte" value={form.titulo} onChange={e => setForm(f => ({ ...f, titulo: e.target.value }))} /></div>
            <div className="form-group"><label className="form-label">Detalle</label><textarea className="inp" placeholder="Dosis, productos, horario, indicaciones técnicas..." value={form.detalle} onChange={e => setForm(f => ({ ...f, detalle: e.target.value }))} /></div>
            <div className="form-group">
              <label className="form-label">Insumo a aplicar (opcional)</label>
              <select className="inp" value={form.insumoId} onChange={e => setForm(f => ({ ...f, insumoId: e.target.value }))}>
                <option value="">Sin insumo específico</option>
                {(data.inventario || []).map(i => <option key={i.id} value={i.id}>{i.emoji || ""} {i.nombre} ({fmtN(i.existencia || 0)} {i.unidad || ""})</option>)}
              </select>
              <div className="text-xs text-muted mt-1">Si eliges un insumo, al marcarse como hecha se descontará del inventario y el costo se cargará a la parcela.</div>
            </div>
            {form.insumoId && (
              <div className="form-group"><label className="form-label">Cantidad sugerida</label><input type="number" step="0.01" className="inp" placeholder="Ej: 50" value={form.cantidadInsumo} onChange={e => setForm(f => ({ ...f, cantidadInsumo: e.target.value }))} /></div>
            )}
            <div className="form-group"><label className="form-label">Prioridad</label>
              <select className="inp" value={form.prioridad} onChange={e => setForm(f => ({ ...f, prioridad: e.target.value }))}>
                <option value="alta">Alta</option><option value="media">Media</option><option value="baja">Baja</option>
              </select>
            </div>
            <button className="btn btn-accent" onClick={guardar}>Enviar indicación</button>
          </div>
        )}
        {misIndicaciones.length === 0 && <div className="text-muted text-sm" style={{ textAlign: "center", padding: "32px 0" }}>Sin indicaciones enviadas</div>}
        {misIndicaciones.map(t => {
          const quien = data.trabajadores.find(x => x.id === t.asignadoA);
          const p = data.parcelas.find(x => x.id === t.parcelaId);
          const tieneWA = !!(quien && quien.telefono);
          return (
            <div key={t.id} className="card">
              <div className="flex-b mb-1">
                <div className="font-bold">{t.titulo}</div>
                <span className={`badge badge-${t.estado === "completada" ? "green" : t.prioridad === "alta" ? "red" : "gold"}`}>{t.estado === "completada" ? "Hecha" : t.prioridad}</span>
              </div>
              <div className="text-sm text-muted">{quien?.nombre || "—"}{p ? ` · ${p.nombre}` : ""} · {fechaDicha(t.fecha)}</div>
              {t.detalle && <div className="text-sm" style={{ marginTop: 6 }}>{t.detalle}</div>}
              {t.insumoId && (() => {
                const ins = (data.inventario || []).find(i => i.id === t.insumoId);
                return ins ? <div className="text-xs mt-1" style={{ color: "var(--accent)" }}><Ic e="🧪" /> {ins.nombre}{t.cantidadInsumo ? ` — ${t.cantidadInsumo} ${ins.unidad || ""}` : ""}</div> : null;
              })()}
              <div className="gap-row mt-2">
                {t.estado !== "completada" && (
                  <button className="btn btn-accent btn-sm" style={{ flex: 1 }} onClick={() => setTareaACompletar(t)}>✓ Marcar hecha</button>
                )}
                {t.estado !== "completada" && (
                  <a className="btn btn-outline btn-sm" style={{ flex: "0 0 auto", textDecoration: "none" }} href={urlWhatsAppIndicacion(data, t)} target="_blank" rel="noopener noreferrer">📲{tieneWA ? "" : " elegir"}</a>
                )}
                <button className="btn btn-outline btn-sm" style={{ flex: "0 0 auto" }} onClick={() => setEditItem(t)}><Ic e="✏️" /></button>
                <button className="btn btn-danger btn-sm" style={{ flex: "0 0 auto" }} onClick={() => del("tareas", t.id)}><Ic e="🗑" /></button>
              </div>
            </div>
          );
        })}
      </div>
      {editItem && (
        <EditorRegistro
          seccion="tareas" registro={editItem} titulo={editItem.titulo} upd={upd} del={del}
          campos={[["titulo", "Indicación", "text"], ["detalle", "Detalle", "textarea"], ["prioridad", "Prioridad", "select", [{ v: "alta", l: "Alta" }, { v: "media", l: "Media" }, { v: "baja", l: "Baja" }]], ["estado", "Estado", "select", [{ v: "pendiente", l: "Pendiente" }, { v: "completada", l: "Completada" }]], ["fecha", "Fecha", "date"]]}
          onClose={() => setEditItem(null)}
        />
      )}
      {tareaACompletar && (
        <CompletarIndicacionModal
          tarea={tareaACompletar} data={data} add={add} upd={upd} setInv={setInv} session={session}
          onClose={() => setTareaACompletar(null)}
        />
      )}
    </div>
  );
}

/* ════════════ MODAL: COMPLETAR INDICACIÓN ════════════ */
/* Se abre cuando alguien marca una indicación como hecha.
   Pide horas, cantidad real aplicada (si era insumo), notas.
   Al guardar: crea la actividad, descuenta inventario, carga costo a parcela. */
function CompletarIndicacionModal({ tarea, data, add, upd, setInv, session, onClose, onCompletado }) {
  const tieneInsumo = !!tarea.insumoId;
  const insumo = tieneInsumo ? (data.inventario || []).find(i => i.id === tarea.insumoId) : null;
  const [fecha, setFecha] = useState(today());
  const [horas, setHoras] = useState("");
  const [cantidadInsumo, setCantidadInsumo] = useState(tarea.cantidadInsumo || "");
  const [notas, setNotas] = useState("");
  const [guardando, setGuardando] = useState(false);

  const parcela = data.parcelas.find(p => p.id === tarea.parcelaId);
  const cantidadNum = parseFloat(cantidadInsumo) || 0;
  const costoEstimado = tieneInsumo && insumo ? (insumo.costo_unit || 0) * cantidadNum : 0;

  const guardar = async () => {
    if (tieneInsumo && cantidadNum <= 0) {
      avisar("Indica cuánto insumo se aplicó realmente.");
      return;
    }
    if (tieneInsumo && insumo && cantidadNum > (insumo.existencia || 0)) {
      if (!(await preguntar(`Solo hay ${insumo.existencia} ${insumo.unidad || ""} en inventario y vas a descontar ${cantidadNum}. ¿Continuar de todas formas?`))) return;
    }
    setGuardando(true);
    try {
      const r = completarIndicacion({
        tarea, data, add, upd, setInv, session,
        datosActividad: { fecha, horas, notas, cantidadInsumo: cantidadNum },
      });
      if (onCompletado) onCompletado(r);
      onClose();
    } catch (e) {
      avisar("No se pudo registrar: " + porQue(e));
      setGuardando(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-sheet" onClick={e => e.stopPropagation()}>
        <div className="flex-b mb-3">
          <h3 style={{ margin: 0, fontSize: 18 }}>Completar indicación</h3>
          <button className="btn-ghost" onClick={onClose} style={{ fontSize: 20 }}>✕</button>
        </div>
        <div className="card" style={{ background: "rgba(228,178,63,.06)", border: "1px solid rgba(228,178,63,.2)" }}>
          <div className="font-bold">{tarea.titulo}</div>
          {parcela && <div className="text-sm text-muted mt-1"><Ic e="📍" /> {[parcela.nombre, cultivoDeParcela(parcela, data.siembras)].filter(Boolean).join(" · ")}</div>}
          {tarea.detalle && <div className="text-sm mt-2">{tarea.detalle}</div>}
        </div>
        <div className="text-xs text-muted mb-3" style={{ marginTop: 12 }}>
          Esto va a crear el registro de la actividad real con sus horas y, si aplica, descontar el insumo del inventario y cargar el costo a la parcela.
        </div>
        <div className="form-group">
          <label className="form-label">¿Cuándo se hizo?</label>
          <input type="date" className="inp" value={fecha} onChange={e => setFecha(e.target.value)} max={today()} />
        </div>
        <div className="form-group">
          <label className="form-label">Horas trabajadas (opcional): sin ellas, este trabajo no le cuenta el día</label>
          <input type="number" step="0.25" className="inp" placeholder="Ej: 3" value={horas} onChange={e => setHoras(e.target.value)} />
        </div>
        {tieneInsumo && insumo && (
          <>
            <div className="form-group">
              <label className="form-label">Cantidad de {insumo.nombre} aplicada ({insumo.unidad || "unid"})</label>
              <input type="number" step="0.01" className="inp" placeholder="Ej: 50" value={cantidadInsumo} onChange={e => setCantidadInsumo(e.target.value)} />
              <div className="text-xs text-muted mt-1">Inventario actual: {fmtN(insumo.existencia || 0)} {insumo.unidad || ""}</div>
            </div>
            {cantidadNum > 0 && (
              <div className="alert alert-blue mb-3">
                <span className="alert-icon"><Ic e="💰" /></span>
                <div className="alert-body">
                  <div className="alert-desc">Esto descontará {fmtN(cantidadNum)} {insumo.unidad || ""} del inventario y cargará {fmt(costoEstimado)} a la parcela.</div>
                </div>
              </div>
            )}
          </>
        )}
        <div className="form-group">
          <label className="form-label">Observaciones (opcional)</label>
          <textarea className="inp" placeholder="Notas del trabajo realizado..." value={notas} onChange={e => setNotas(e.target.value)} />
        </div>
        <div className="gap-row" style={{ marginTop: 16 }}>
          <button className="btn btn-outline" style={{ flex: 1 }} onClick={onClose} disabled={guardando}>Cancelar</button>
          <button className="btn btn-accent" style={{ flex: 1.5 }} onClick={guardar} disabled={guardando}>
            {guardando ? "Guardando..." : "✓ Marcar como hecha"}
          </button>
        </div>
      </div>
    </div>
  );
}

export default AgronomoIndicaciones;

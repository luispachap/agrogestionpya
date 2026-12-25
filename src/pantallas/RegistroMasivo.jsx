// La pantalla «RegistroMasivo» y lo que sólo ella usa. Salió de App.jsx TAL CUAL (etapa 3 de docs/PARTIR-APP.md): se baja hasta
// que se abre (src/perezosa.jsx). Lo que comparte con otras pantallas lo trae de ../piezas.jsx.
import { avisar } from "../avisar.js";
import { unico, fechaDicha, enPlural } from "../calculos.js";
import { useState } from "react";
import { Ic } from "../icons.jsx";
import { fmt } from "../calculos";
import { coincide, rotuloDeParcela, enUso } from "../facilidad.js";
import { today, siembraEnFecha, BuscarEnLista, nombreDeCategoria, CUADRILLAS_SOLO_EN_SU_PANTALLA, AVISO_CUADRILLAS } from "../piezas.jsx";

/* ════════════ REGISTRO MASIVO — ENCARGADO / ADMIN ════════════ */
/* Registra la misma actividad (parcela, tipo, fecha) para varios
   trabajadores de una sola vez — como una lista de nómina. */
function RegistroMasivo({ data, add, upd, setInv, session, onClose }) {
  const [paso, setPaso] = useState(1);
  const [parcelaId, setParcelaId] = useState("");
  const [tipo, setTipo] = useState("");
  const [fecha, setFecha] = useState(today());
  const [maquinariaId, setMaquinariaId] = useState("");
  const [obs, setObs] = useState("");
  // Selección de personas: { [id]: { tipo, horas, ha, incluir } }
  const [sel, setSel] = useState({});
  // Selección de cuadrillas: { [id]: { incluir, modalidad, tarifa, unidades, personas, flete } }
  const [selCuad, setSelCuad] = useState({});
  // Selección de externos: { [id]: { incluir, tarifa, unidades } } (destajo, sin flete)
  const [selExt, setSelExt] = useState({});
  const [enviado, setEnviado] = useState(false);
  const [horasComun, setHorasComun] = useState(8);
  const [buscaP, setBuscaP] = useState("");

  const parcelaSel = data.parcelas.find(p => p.id === parcelaId);
  const tipos = [
    { label: "Preparación de suelo", icon: "🚜" }, { label: "Siembra", icon: "🌱" }, { label: "Fertilización", icon: "🧪" },
    { label: "Riego", icon: "💧" }, { label: "Control de plagas", icon: "🧴" }, { label: "Deshierbe", icon: "🌿" },
    { label: "Cosecha", icon: "🌾" }, { label: "Empaque", icon: "📦" }, { label: "Limpieza", icon: "✨" },
    { label: "Transporte", icon: "🚛" }, { label: "Otro", icon: "📝" },
  ];

  // Lista de personas disponibles: trabajadores de planta + encargados
  const personas = [
    ...enUso(data.trabajadores).map(t => ({ id: t.id, tipo: "planta", nombre: t.nombre, sub: `${nombreDeCategoria(t.categoria)} · ${fmt(t.sueldo_dia)}/día`, sueldo: t.sueldo_dia })),
    ...(data.encargados || []).map(e => ({ id: e.id, tipo: "encargado", nombre: e.nombre, sub: `Encargado · ${fmt(e.sueldo_dia || 0)}/día`, sueldo: e.sueldo_dia || 0 })),
  ];

  const toggle = p => setSel(s => {
    const cur = s[p.id];
    if (cur && cur.incluir) return { ...s, [p.id]: { ...cur, incluir: false } };
    return { ...s, [p.id]: { tipo: p.tipo, horas: horasComun, ha: "", incluir: true } };
  });
  const setCampo = (id, campo, val) => setSel(s => ({ ...s, [id]: { ...s[id], [campo]: val } }));
  const seleccionados = personas.filter(p => sel[p.id] && sel[p.id].incluir);

  // --- Cuadrillas ---
  const toggleCuad = c => setSelCuad(s => {
    const cur = s[c.id];
    if (cur && cur.incluir) return { ...s, [c.id]: { ...cur, incluir: false } };
    return { ...s, [c.id]: { incluir: true, modalidad: "jornal", tarifa: "", unidades: "", personas: c.miembros || 1, flete: c.flete_dia || 0, ha: "" } };
  });
  const setCampoCuad = (id, campo, val) => setSelCuad(s => ({ ...s, [id]: { ...s[id], [campo]: val } }));
  const cuadrillasSel = (data.cuadrillas || []).filter(c => selCuad[c.id] && selCuad[c.id].incluir);
  // Costo de una cuadrilla según su modalidad
  const calcCostoCuad = (cfg) => {
    const tarifa = parseFloat(cfg.tarifa) || 0, unidades = parseFloat(cfg.unidades) || 0;
    const personas = parseFloat(cfg.personas) || 0, flete = parseFloat(cfg.flete) || 0;
    if (cfg.modalidad === "jornal") return personas * tarifa + flete;
    if (cfg.modalidad === "tarea") return tarifa + flete;
    return tarifa * unidades + flete; // destajo
  };

  // --- Externos (destajo: tarifa x unidades, sin flete) ---
  const toggleExt = e => setSelExt(s => {
    const cur = s[e.id];
    if (cur && cur.incluir) return { ...s, [e.id]: { ...cur, incluir: false } };
    return { ...s, [e.id]: { incluir: true, tarifa: "", unidades: "", ha: "" } };
  });
  const setCampoExt = (id, campo, val) => setSelExt(s => ({ ...s, [id]: { ...s[id], [campo]: val } }));
  const externosSel = (data.externos || []).filter(e => selExt[e.id] && selExt[e.id].incluir);
  const calcCostoExt = (cfg) => (parseFloat(cfg.tarifa) || 0) * (parseFloat(cfg.unidades) || 0);

  const totalRegistros = seleccionados.length + cuadrillasSel.length + externosSel.length;

  // Aplicar las horas comunes a todos los seleccionados
  const aplicarHorasATodos = () => setSel(s => {
    const ns = { ...s };
    seleccionados.forEach(p => { ns[p.id] = { ...ns[p.id], horas: horasComun }; });
    return ns;
  });

  const enviar = () => {
    if (!parcelaId || !tipo) { avisar("Falta parcela o actividad"); return; }
    if (seleccionados.length === 0 && cuadrillasSel.length === 0 && externosSel.length === 0) { avisar("Selecciona al menos un trabajador, cuadrilla o externo"); return; }
    const _sb = siembraEnFecha(data, parcelaId, fecha);
    const maq = data.maquinaria.find(m => m.id === maquinariaId);
    let idxGlobal = 0;
    // La máquina va UNA vez, en el primer renglón que se guarde, sea de quien sea (antes, sin trabajadores de planta en la
    // captura, sus horas no quedaban en ningún lado).
    const conMaquina = (horas) => (maq && idxGlobal === 0) ? { maquinariaId, horas_maq: horas, costoHoraMaq: maq.costo_hora || 0, costoMaq: maq.costo_hora * horas } : { maquinariaId: null, horas_maq: 0, costoMaq: 0 };
    // Trabajadores y encargados (por horas)
    seleccionados.forEach((p) => {
      const cfg = sel[p.id];
      const horas = parseFloat(cfg.horas) || 8;
      const costoMO = (p.sueldo || 0) * (horas / 8);
      const costoMaq = (maq && idxGlobal === 0) ? maq.costo_hora * horas : 0;
      add("actividades", {
        id: `a${unico()}${idxGlobal}`, fecha, parcelaId, tipo,
        siembraId: _sb?.id || null,
        registradoPor: { tipo: cfg.tipo, id: p.id },
        maquinariaId: (maquinariaId && idxGlobal === 0) ? maquinariaId : null,
        horas_maq: (maquinariaId && idxGlobal === 0) ? horas : 0,
        costoHoraMaq: (maq && idxGlobal === 0) ? (maq.costo_hora || 0) : null,
        horas_trab: horas,
        insumos: [], costoMO, costoMaq, costoInsumos: 0, costoTotal: costoMO + costoMaq,
        observaciones: obs, flete: 0, extras: {},
        hectareas_trab: parseFloat(cfg.ha) || 0,
        registradoEnNombrePor: { rol: session.role, id: session.id, nombre: session.nombre },
        registroMasivo: true,
        cosecha: null,
      });
      idxGlobal++;
    });
    // Cuadrillas (por modalidad de pago)
    (CUADRILLAS_SOLO_EN_SU_PANTALLA ? [] : cuadrillasSel).forEach((c) => {
      const cfg = selCuad[c.id];
      const costoMO = calcCostoCuad(cfg);
      add("actividades", {
        id: `a${unico()}${idxGlobal}`, fecha, parcelaId, tipo,
        siembraId: _sb?.id || null,
        registradoPor: { tipo: "cuadrilla", id: c.id },
        horas_trab: 0, ...conMaquina(horasComun),
        insumos: [], costoMO, costoInsumos: 0, costoTotal: costoMO + conMaquina(horasComun).costoMaq,
        observaciones: obs, flete: parseFloat(cfg.flete) || 0,
        modalidadPago: cfg.modalidad, cuadrilla_tarifa: parseFloat(cfg.tarifa) || 0,
        cuadrilla_unidades: parseFloat(cfg.unidades) || 0, cuadrilla_personas: parseFloat(cfg.personas) || 0,
        hectareas_trab: parseFloat(cfg.ha) || 0,
        registradoEnNombrePor: { rol: session.role, id: session.id, nombre: session.nombre },
        registroMasivo: true,
        cosecha: null,
      });
      idxGlobal++;
    });
    // Externos (destajo: tarifa x unidades, sin flete)
    externosSel.forEach((e) => {
      const cfg = selExt[e.id];
      const costoMO = calcCostoExt(cfg);
      add("actividades", {
        id: `a${unico()}${idxGlobal}`, fecha, parcelaId, tipo,
        siembraId: _sb?.id || null,
        registradoPor: { tipo: "externo", id: e.id },
        horas_trab: 0, ...conMaquina(horasComun),
        insumos: [], costoMO, costoInsumos: 0, costoTotal: costoMO + conMaquina(horasComun).costoMaq,
        observaciones: obs, flete: 0,
        modalidadPago: "destajo", externo_tarifa: parseFloat(cfg.tarifa) || 0,
        externo_unidades: parseFloat(cfg.unidades) || 0,
        hectareas_trab: parseFloat(cfg.ha) || 0,
        registradoEnNombrePor: { rol: session.role, id: session.id, nombre: session.nombre },
        registroMasivo: true,
        cosecha: null,
      });
      idxGlobal++;
    });
    setEnviado(true);
    setTimeout(() => { setEnviado(false); onClose(); }, 2400);
  };

  if (enviado) return (
    <div className="success-screen">
      <div className="success-circle">✓</div>
      <div className="success-title">{totalRegistros} registros guardados</div>
      <div className="success-sub">{tipo} en {parcelaSel?.nombre}</div>
    </div>
  );

  return (
    <div>
      <div className="top-bar">
        <button className="btn-ghost" onClick={onClose}>‹</button>
        <h2>Registro de varios</h2>
      </div>
      <div className="reg-step">
        <div className="step-indicator">{[1, 2, 3].map(i => <div key={i} className={`step-dot${i <= paso ? " done" : ""}`} />)}</div>

        {paso === 1 && (
          <>
            <div className="big-question">¿Qué se hizo y dónde?</div>
            <div className="big-sub">Estos datos aplican para todos los trabajadores de la lista</div>
            {(() => {
              const ultima = [...(data.actividades || [])].filter(a => a.registroMasivo).sort((a, b) => (b.fecha + b.id).localeCompare(a.fecha + a.id))[0];
              if (!ultima) return null;
              const p = data.parcelas.find(x => x.id === ultima.parcelaId);
              return (
                <div className="card" style={{ background: "rgba(228,178,63,.06)", border: "1px solid rgba(228,178,63,.2)", cursor: "pointer" }}
                  onClick={() => { setParcelaId(ultima.parcelaId); setTipo(ultima.tipo); }}>
                  <div className="flex-b">
                    <div>
                      <div className="text-sm font-bold"><Ic e="🔁" /> Repetir último registro</div>
                      <div className="text-xs text-muted mt-1">{ultima.tipo} en {p?.nombre || "—"}</div>
                    </div>
                    <span className="btn btn-outline btn-sm" style={{ width: "auto", padding: "8px 14px" }}>Usar</span>
                  </div>
                </div>
              );
            })()}
            <div className="form-group"><label className="form-label">Parcela</label>
              <select className="inp" value={parcelaId} onChange={e => setParcelaId(e.target.value)}>
                <option value="">Seleccionar...</option>
                {enUso(data.parcelas).map(p => <option key={p.id} value={p.id}>{rotuloDeParcela(p, data.ranchos)}</option>)}
              </select>
            </div>
            <label className="form-label">Actividad</label>
            <div className="act-grid">
              {tipos.map(t => (
                <div key={t.label} className={`act-card${tipo === t.label ? " active" : ""}`} onClick={() => setTipo(t.label)}>
                  <span className="ac-icon"><Ic e={t.icon} /></span><span className="ac-name">{t.label}</span>
                </div>
              ))}
            </div>
            <div className="form-group" style={{ marginTop: 12 }}><label className="form-label">Fecha</label>
              <input type="date" className="inp" value={fecha} onChange={e => setFecha(e.target.value)} max={today()} />
            </div>
            <div className="form-group"><label className="form-label">Maquinaria (opcional)</label>
              <select className="inp" value={maquinariaId} onChange={e => setMaquinariaId(e.target.value)}>
                <option value="">No se usó maquinaria</option>
                {enUso(data.maquinaria).map(m => <option key={m.id} value={m.id}>{m.emoji} {m.nombre} ({fmt(m.costo_hora)}/h)</option>)}
              </select>
            </div>
            <div className="gap-row mt-2"><button className="btn btn-accent" onClick={() => { if (!parcelaId || !tipo) { avisar("Falta parcela o actividad"); return; } setPaso(2); }}>Continuar →</button></div>
          </>
        )}

        {paso === 2 && (
          <>
            <div className="big-question">¿Quiénes trabajaron?</div>
            <div className="big-sub">Marca a todos los que hicieron esta actividad</div>
            <div className="card" style={{ background: "rgba(228,178,63,.06)", border: "1px solid rgba(228,178,63,.2)" }}>
              <div className="flex-b">
                <div style={{ flex: 1 }}>
                  <label className="form-label">Horas para todos</label>
                  <input type="number" className="inp" value={horasComun} onChange={e => setHorasComun(parseFloat(e.target.value) || 0)} />
                </div>
                <button className="btn btn-outline btn-sm" style={{ flex: "0 0 auto", marginLeft: 8, marginTop: 18 }} onClick={aplicarHorasATodos}>Aplicar a todos</button>
              </div>
              <div className="text-xs text-muted mt-2">Pon las horas una vez y aplícalas a todos. Luego puedes ajustar individualmente abajo.</div>
            </div>
            <div className="flex-b mb-2" style={{ paddingLeft: 4 }}>
              <span className="text-sm font-bold">{seleccionados.length}{enPlural(" seleccionado(s)", seleccionados.length)}</span>
              <button className="btn-ghost btn-sm" onClick={() => {
                if (seleccionados.length === personas.length) setSel({});
                else { const ns = {}; personas.forEach(p => { ns[p.id] = { tipo: p.tipo, horas: horasComun, ha: "", incluir: true }; }); setSel(ns); }
              }}>{seleccionados.length === personas.length ? "Quitar todos" : "Marcar todos"}</button>
            </div>
            <BuscarEnLista lista={personas} valor={buscaP} onCambio={setBuscaP} que="a la persona" />
            {personas.filter(p => coincide(buscaP, p.nombre)).map(p => {
              const cfg = sel[p.id];
              const activo = cfg && cfg.incluir;
              return (
                <div key={p.id} className={`parcela-card${activo ? " active" : ""}`} style={{ flexDirection: "column", alignItems: "stretch", gap: 8 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 10, cursor: "pointer" }} onClick={() => toggle(p)}>
                    <div className="parcela-thumb-ph">{activo ? <Ic e="✅" /> : (p.tipo === "encargado" ? <Ic e="🧰" /> : <Ic e="👷" />)}</div>
                    <div className="parcela-body"><div className="pc-name">{p.nombre}</div><div className="pc-sub">{p.sub}</div></div>
                  </div>
                  {activo && (
                    <div className="inp-row" style={{ paddingLeft: 4 }}>
                      <div style={{ flex: 1 }}>
                        <label className="form-label" style={{ fontSize: 10 }}>Horas</label>
                        <input type="number" className="inp" value={cfg.horas} onChange={e => setCampo(p.id, "horas", e.target.value)} />
                      </div>
                      <div style={{ flex: 1 }}>
                        <label className="form-label" style={{ fontSize: 10 }}>Hectáreas (opcional)</label>
                        <input type="number" className="inp" placeholder="0" value={cfg.ha} onChange={e => setCampo(p.id, "ha", e.target.value)} />
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
            {CUADRILLAS_SOLO_EN_SU_PANTALLA && <div className="text-xs text-muted" style={{ marginTop: 18, paddingLeft: 4 }}>{AVISO_CUADRILLAS}</div>}
            {!CUADRILLAS_SOLO_EN_SU_PANTALLA && (data.cuadrillas || []).length > 0 && (
              <div style={{ marginTop: 18 }}>
                <div className="text-sm font-bold mb-2" style={{ paddingLeft: 4 }}>Cuadrillas</div>
                <div className="text-xs text-muted mb-2" style={{ paddingLeft: 4 }}>Las cuadrillas se pagan por día, por monto fijo o por destajo (no por horas).</div>
                {(data.cuadrillas || []).map(c => {
                  const cfg = selCuad[c.id];
                  const activo = cfg && cfg.incluir;
                  return (
                    <div key={c.id} className={`parcela-card${activo ? " active" : ""}`} style={{ flexDirection: "column", alignItems: "stretch", gap: 8 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 10, cursor: "pointer" }} onClick={() => toggleCuad(c)}>
                        <div className="parcela-thumb-ph">{activo ? <Ic e="✅" /> : <Ic e="👥" />}</div>
                        <div className="parcela-body"><div className="pc-name">{c.nombre}</div><div className="pc-sub">{c.responsable} · {c.miembros} personas</div></div>
                      </div>
                      {activo && (
                        <div style={{ paddingLeft: 4 }}>
                          <label className="form-label" style={{ fontSize: 10 }}>Modalidad de pago</label>
                          <div className="gap-row mb-2">
                            {[["jornal", "Por día"], ["tarea", "Monto fijo"], ["destajo", "Destajo"]].map(([v, l]) => (
                              <button key={v} className={`btn btn-sm ${cfg.modalidad === v ? "btn-accent" : "btn-outline"}`} style={{ flex: 1 }} onClick={() => setCampoCuad(c.id, "modalidad", v)}>{l}</button>
                            ))}
                          </div>
                          <div className="inp-row">
                            {cfg.modalidad === "jornal" && <>
                              <div style={{ flex: 1 }}><label className="form-label" style={{ fontSize: 10 }}>Personas</label><input type="number" className="inp" value={cfg.personas} onChange={e => setCampoCuad(c.id, "personas", e.target.value)} /></div>
                              <div style={{ flex: 1 }}><label className="form-label" style={{ fontSize: 10 }}>$ por persona</label><input type="number" className="inp" value={cfg.tarifa} onChange={e => setCampoCuad(c.id, "tarifa", e.target.value)} /></div>
                            </>}
                            {cfg.modalidad === "tarea" && (
                              <div style={{ flex: 1 }}><label className="form-label" style={{ fontSize: 10 }}>$ por la tarea</label><input type="number" className="inp" value={cfg.tarifa} onChange={e => setCampoCuad(c.id, "tarifa", e.target.value)} /></div>
                            )}
                            {cfg.modalidad === "destajo" && <>
                              <div style={{ flex: 1 }}><label className="form-label" style={{ fontSize: 10 }}>$ por unidad</label><input type="number" className="inp" value={cfg.tarifa} onChange={e => setCampoCuad(c.id, "tarifa", e.target.value)} /></div>
                              <div style={{ flex: 1 }}><label className="form-label" style={{ fontSize: 10 }}>Unidades</label><input type="number" className="inp" value={cfg.unidades} onChange={e => setCampoCuad(c.id, "unidades", e.target.value)} /></div>
                            </>}
                          </div>
                          <div className="inp-row">
                            <div style={{ flex: 1 }}><label className="form-label" style={{ fontSize: 10 }}>Flete ($)</label><input type="number" className="inp" value={cfg.flete} onChange={e => setCampoCuad(c.id, "flete", e.target.value)} /></div>
                            <div style={{ flex: 1 }}><label className="form-label" style={{ fontSize: 10 }}>Hectáreas (opcional)</label><input type="number" className="inp" placeholder="0" value={cfg.ha} onChange={e => setCampoCuad(c.id, "ha", e.target.value)} /></div>
                          </div>
                          <div className="text-xs text-muted mt-1" style={{ textAlign: "right" }}>Costo: {fmt(calcCostoCuad(cfg))}</div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
            {(data.externos || []).length > 0 && (
              <div style={{ marginTop: 18 }}>
                <div className="text-sm font-bold mb-2" style={{ paddingLeft: 4 }}>Externos</div>
                <div className="text-xs text-muted mb-2" style={{ paddingLeft: 4 }}>Prestadores independientes. Cobran por destajo (tarifa × unidades), su pago incluye todo.</div>
                {(data.externos || []).map(e => {
                  const cfg = selExt[e.id];
                  const activo = cfg && cfg.incluir;
                  return (
                    <div key={e.id} className={`parcela-card${activo ? " active" : ""}`} style={{ flexDirection: "column", alignItems: "stretch", gap: 8 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 10, cursor: "pointer" }} onClick={() => toggleExt(e)}>
                        <div className="parcela-thumb-ph">{activo ? <Ic e="✅" /> : <Ic e="🧑‍🌾" />}</div>
                        <div className="parcela-body"><div className="pc-name">{e.nombre}</div><div className="pc-sub">Externo · destajo</div></div>
                      </div>
                      {activo && (
                        <div style={{ paddingLeft: 4 }}>
                          <div className="inp-row">
                            <div style={{ flex: 1 }}><label className="form-label" style={{ fontSize: 10 }}>$ por unidad</label><input type="number" className="inp" value={cfg.tarifa} onChange={e2 => setCampoExt(e.id, "tarifa", e2.target.value)} /></div>
                            <div style={{ flex: 1 }}><label className="form-label" style={{ fontSize: 10 }}>Unidades (surcos, ton...)</label><input type="number" className="inp" value={cfg.unidades} onChange={e2 => setCampoExt(e.id, "unidades", e2.target.value)} /></div>
                          </div>
                          <div className="inp-row">
                            <div style={{ flex: 1 }}><label className="form-label" style={{ fontSize: 10 }}>Hectáreas (opcional)</label><input type="number" className="inp" placeholder="0" value={cfg.ha} onChange={e2 => setCampoExt(e.id, "ha", e2.target.value)} /></div>
                          </div>
                          <div className="text-xs text-muted mt-1" style={{ textAlign: "right" }}>Costo: {fmt(calcCostoExt(cfg))}</div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
            <div className="gap-row mt-2">
              <button className="btn btn-outline" style={{ flex: "0 0 auto", width: "auto", padding: "14px 20px" }} onClick={() => setPaso(1)}>‹</button>
              <button className="btn btn-accent" onClick={() => { if (seleccionados.length === 0 && cuadrillasSel.length === 0 && externosSel.length === 0) { avisar("Selecciona al menos uno"); return; } setPaso(3); }}>Continuar →</button>
            </div>
          </>
        )}

        {paso === 3 && (
          <>
            <div className="big-question">Confirmar registro</div>
            <div className="big-sub">Se crearán {totalRegistros} registros de actividad</div>
            <div className="confirm-card">
              <div className="confirm-row"><span className="cr-label"><Ic e="📍" /> Parcela</span><span className="cr-val">{parcelaSel?.nombre}</span></div>
              <div className="confirm-row"><span className="cr-label"><Ic e="⚡" /> Actividad</span><span className="cr-val">{tipo}</span></div>
              <div className="confirm-row"><span className="cr-label"><Ic e="📅" /> Fecha</span><span className="cr-val">{fechaDicha(fecha)}</span></div>
              {maquinariaId && <div className="confirm-row"><span className="cr-label"><Ic e="🚜" /> Maquinaria</span><span className="cr-val">{data.maquinaria.find(m => m.id === maquinariaId)?.nombre}</span></div>}
            </div>
            {seleccionados.length > 0 && (
              <div className="card">
                <div className="card-title">Trabajadores ({seleccionados.length})</div>
                <div className="text-xs text-muted" style={{ marginBottom: 6 }}>Se paga por día: las horas sólo sirven para repartir el día de cada quien entre las parcelas donde trabajó. Si alguien ya tiene otra actividad ese día, no se le paga dos veces.</div>
                {seleccionados.map(p => {
                  const cfg = sel[p.id];
                  const horas = parseFloat(cfg.horas) || 8;
                  // Lo que la pantalla promete tiene que ser lo que se cuenta: quien cobra por día cobra SU DÍA aunque
                  // se anoten menos horas (antes aquí salía sueldo × horas ÷ 8, y en Pagos salía el día completo).
                  const costoMO = p.sueldo || 0;
                  return (
                    <div key={p.id} className="list-item">
                      <div className="li-icon"><Ic e={p.tipo === "encargado" ? "🧰" : "👷"} /></div>
                      <div className="li-body"><div className="li-title">{p.nombre}</div><div className="li-sub">{horas} h{cfg.ha ? ` · ${cfg.ha} ha` : ""} · su día</div></div>
                      <div className="li-right"><div className="li-val">{fmt(costoMO)}</div></div>
                    </div>
                  );
                })}
              </div>
            )}
            {cuadrillasSel.length > 0 && (
              <div className="card">
                <div className="card-title">Cuadrillas ({cuadrillasSel.length})</div>
                {cuadrillasSel.map(c => {
                  const cfg = selCuad[c.id];
                  return (
                    <div key={c.id} className="list-item">
                      <div className="li-icon"><Ic e="👥" /></div>
                      <div className="li-body"><div className="li-title">{c.nombre}</div><div className="li-sub">{cfg.modalidad}{cfg.ha ? ` · ${cfg.ha} ha` : ""}</div></div>
                      <div className="li-right"><div className="li-val">{fmt(calcCostoCuad(cfg))}</div></div>
                    </div>
                  );
                })}
              </div>
            )}
            {externosSel.length > 0 && (
              <div className="card">
                <div className="card-title">Externos ({externosSel.length})</div>
                {externosSel.map(e => {
                  const cfg = selExt[e.id];
                  return (
                    <div key={e.id} className="list-item">
                      <div className="li-icon"><Ic e="🧑‍🌾" /></div>
                      <div className="li-body"><div className="li-title">{e.nombre}</div><div className="li-sub">destajo{cfg.ha ? ` · ${cfg.ha} ha` : ""}</div></div>
                      <div className="li-right"><div className="li-val">{fmt(calcCostoExt(cfg))}</div></div>
                    </div>
                  );
                })}
              </div>
            )}
            <div className="card">
              <div className="flex-b">
                <span className="font-bold">Costo total de mano de obra</span>
                <span className="font-bold text-accent">{fmt(
                  seleccionados.reduce((s, p) => s + (p.sueldo || 0), 0)
                  + cuadrillasSel.reduce((s, c) => s + calcCostoCuad(selCuad[c.id]), 0)
                  + externosSel.reduce((s, e) => s + calcCostoExt(selExt[e.id]), 0)
                )}</span>
              </div>
            </div>
            <div className="form-group"><label className="form-label">Notas (opcional)</label>
              <textarea className="inp" placeholder="Observaciones para todos los registros..." value={obs} onChange={e => setObs(e.target.value)} />
            </div>
            <div className="gap-row">
              <button className="btn btn-outline" style={{ flex: "0 0 auto", width: "auto", padding: "14px 20px" }} onClick={() => setPaso(2)}>‹</button>
              <button className="btn btn-accent" onClick={enviar}>✓ Registrar {totalRegistros} actividades</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default RegistroMasivo;

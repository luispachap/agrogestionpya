// La pantalla «RegistroActividadAdmin» y lo que sólo ella usa. Salió de App.jsx TAL CUAL (etapa 3 de docs/PARTIR-APP.md): se baja hasta
// que se abre (src/perezosa.jsx). Lo que comparte con otras pantallas lo trae de ../piezas.jsx.
import { avisar } from "../avisar.js";
import { unico, fechaDicha } from "../calculos.js";
import { useState, useEffect } from "react";
import { Ic } from "../icons.jsx";
import { fmt, fmtN } from "../calculos";
import { coincide, subDeParcela, ultimaDe, enUso } from "../facilidad.js";
import { today, mesActual, getSugerencia, UNIDADES_COSECHA, registrarCosecha, rangoSiembra, siembraEnFecha, IgualQueLaUltima, HorasRapidas, BuscarEnLista, AvisoReentrada, Foto, nombreDeCategoria, CUADRILLAS_SOLO_EN_SU_PANTALLA, AVISO_CUADRILLAS } from "../piezas.jsx";
import { sembradoEl } from "../siembras.js";

// TODAS las siembras de una parcela cuyo rango cubre una fecha (pueden ser varias
// si hay variedades o cultivos traslapados). Base de la Capa 3.
function siembrasActivasEnFecha(data, parcelaId, fecha) {
  const f = fecha || today();
  return (data.siembras || []).filter(s => {
    if (s.parcelaId !== parcelaId) return false;
    if (s.estado === "cancelada") return false;   // un ciclo ya cosechado sigue contando en sus fechas (src/ciclos.js)
    const { ini, fin } = rangoSiembra(s);
    return f >= ini && f <= fin;
  });
}

// La etapa fenológica de una siembra en una FECHA dada (no en "hoy").
// Sirve para deducir a qué cultivo pertenece una actividad por su fecha.
function etapaEnFecha(data, si, fecha) {
  if (!si || !fecha) return null;
  const cultivo = (data.cultivos || []).find(c => c.id === si.cultivoId);
  if (!cultivo || !Array.isArray(cultivo.fenologia) || cultivo.fenologia.length === 0) return null;
  const inicio = new Date((sembradoEl(si) || si.fechaSiembra) + "T00:00:00");
  const dias = Math.floor((new Date(fecha + "T00:00:00") - inicio) / 86400000);
  if (dias < 0) return null;
  const etapa = cultivo.fenologia.find(e => dias >= e.diaInicio && dias < e.diaFin);
  return etapa ? etapa.etapa : null;
}

// ¿Qué tan compatible es un tipo de actividad con una etapa fenológica?
// Devuelve true si la actividad encaja con la etapa. Se usa para discernir,
// cuando hay cultivos distintos en una parcela, a cuál va una actividad.
function actividadEncajaEnEtapa(tipoActividad, etapa) {
  if (!tipoActividad || !etapa) return false;
  const t = tipoActividad.toLowerCase();
  const e = etapa.toLowerCase();
  // Mapa de palabras clave: actividad -> etapas donde tiene sentido
  const reglas = [
    { act: ["siembra", "plantaci", "trasplant"], eta: ["siembra", "establec", "plant", "germin", "emergencia"] },
    { act: ["cosecha", "corte", "recolec"], eta: ["cosecha", "madur", "llenado"] },
    { act: ["fertiliz", "abono", "nutri"], eta: ["crecim", "desarrollo", "vegetat", "bulbif", "llenado", "floraci"] },
    { act: ["riego"], eta: ["crecim", "desarrollo", "vegetat", "floraci", "bulbif", "llenado", "establec", "emergencia"] },
    { act: ["fumig", "aplicaci", "plaga", "control", "herbicid", "fungicid"], eta: ["crecim", "desarrollo", "vegetat", "floraci", "bulbif", "llenado"] },
    { act: ["deshierb", "limpia", "deshoj", "poda"], eta: ["crecim", "desarrollo", "vegetat", "floraci"] },
  ];
  for (const r of reglas) {
    if (r.act.some(k => t.includes(k)) && r.eta.some(k => e.includes(k))) return true;
  }
  return false;
}

// Sugiere a qué siembra atribuir una actividad, usando fenología cuando hay
// cultivos DISTINTOS en la parcela. Devuelve { siembra, razon } o null si no
// puede discernir (entonces conviene repartir o preguntar).
function sugerirSiembra(data, parcelaId, fecha, tipoActividad) {
  const activas = siembrasActivasEnFecha(data, parcelaId, fecha);
  if (activas.length === 0) return null;
  if (activas.length === 1) return { siembra: activas[0], razon: "única siembra activa" };
  const cultivosDistintos = new Set(activas.map(s => s.cultivoId)).size > 1;
  if (!cultivosDistintos) {
    // Mismo cultivo, varias variedades: la fenología no las distingue.
    return null;
  }
  const compatibles = activas.filter(s => {
    const et = etapaEnFecha(data, s, fecha);
    return actividadEncajaEnEtapa(tipoActividad, et);
  });
  if (compatibles.length === 1) {
    const s = compatibles[0];
    return { siembra: s, razon: `${s.cultivoNombre} está en etapa compatible con "${tipoActividad}"` };
  }
  return null;
}

/* ════════════ REGISTRO DE ACTIVIDAD — ENCARGADO / ADMIN ════════════ */
/* Permite a un encargado o administrador registrar actividades a nombre
   de cualquier trabajador o cuadrilla, incluyendo insumos y cosecha. */
function RegistroActividadAdmin({ data, add, upd, setInv, session, onClose, parcelaInicial = "" }) {
  const [paso, setPaso] = useState(1);
  const [busca, setBusca] = useState("");
  useEffect(() => { setBusca(""); }, [paso]);
  const FORM0 = {
    ejecutorTipo: "", ejecutorId: "", parcelaId: "", cultivoBodega: "", siembraId: "", tipo: "", fecha: today(),
    horas_trab: 8, maquinariaId: "", insumos: [], observaciones: "",
    cosechaCant: "", cosechaUnidad: "kg", hectareas_trab: "", ordenoId: "",
    // cuadrilla
    modalidad: "jornal", tarifa: 0, unidades: 0, personas: 1, flete: 0,
  };
  const [form, setForm] = useState(parcelaInicial ? { ...FORM0, parcelaId: parcelaInicial } : FORM0);   // desde la página de una parcela, ya puesta
  const [insTmp, setInsTmp] = useState({ id: "", cantidad: "" });
  const [enviado, setEnviado] = useState(false);

  const esCuadrilla = form.ejecutorTipo === "cuadrilla";
  const parcelaSel = data.parcelas.find(p => p.id === form.parcelaId);
  // Quién pudo haberlo ordenado: la gente con mando que la app conoce, y quien está capturando. Es opcional: si no se sabe, se deja así.
  const quienesMandan = [{ id: session.id, nombre: session.nombre }, ...(data.encargados || []), ...(data.agronomos || [])].filter((x, i, l) => x?.id && x.nombre && l.findIndex(y => y.id === x.id) === i).map(x => ({ id: x.id, nombre: x.nombre }));
  const tipos = [
    { label: "Preparación de suelo", icon: "🚜" }, { label: "Siembra", icon: "🌱" }, { label: "Fertilización", icon: "🧪" },
    { label: "Riego", icon: "💧" }, { label: "Control de plagas", icon: "🧴" }, { label: "Deshierbe", icon: "🌿" },
    { label: "Cosecha", icon: "🌾" }, { label: "Empaque", icon: "📦" }, { label: "Limpieza", icon: "✨" },
    { label: "Transporte", icon: "🚛" }, { label: "Otro", icon: "📝" },
  ];

  const calcMOCuadrilla = () => form.modalidad === "jornal" ? form.personas * form.tarifa + form.flete
    : form.modalidad === "tarea" ? form.tarifa + form.flete : form.tarifa * form.unidades + form.flete;

  const enviar = () => {
    if (!form.parcelaId || !form.tipo || !form.ejecutorId) { avisar("Faltan datos por completar"); return; }
    if (esCuadrilla && CUADRILLAS_SOLO_EN_SU_PANTALLA) { avisar(AVISO_CUADRILLAS); return; }
    const esBodega = form.parcelaId === "__bodega__";
    if (esBodega && !form.cultivoBodega) { avisar("Elige a qué cultivo aplica el trabajo de bodega"); return; }
    const actId = `a${unico()}`;
    let costoMO = 0, costoMaq = 0;
    if (esCuadrilla) {
      costoMO = calcMOCuadrilla();
    } else {
      // planta o encargado: ambos cobran por día
      const t = data.trabajadores.find(w => w.id === form.ejecutorId)
        || (data.encargados || []).find(w => w.id === form.ejecutorId);
      costoMO = t ? (t.sueldo_dia || 0) * (form.horas_trab / 8) : 0;
      const maq = data.maquinaria.find(m => m.id === form.maquinariaId);
      costoMaq = maq ? maq.costo_hora * form.horas_trab : 0;
    }
    const costoIns = form.insumos.reduce((s, i) => s + i.costo, 0);
    // Capa 3: si el usuario eligió una siembra específica, se respeta.
    // Si no, se liga automáticamente por fecha. Bodega no liga a parcela.
    let _sb = null;
    let _siembraIdGuardar = null;
    if (!esBodega) {
      if (form.siembraId === "__repartir__") {
        _siembraIdGuardar = "__repartir__"; // se reparte luego en el reporte
      } else {
        _sb = form.siembraId
          ? (data.siembras || []).find(s => s.id === form.siembraId)
          : siembraEnFecha(data, form.parcelaId, form.fecha || today());
        _siembraIdGuardar = _sb?.id || null;
      }
    }
    const _regTipo = esCuadrilla ? "cuadrilla" : form.ejecutorTipo === "encargado" ? "encargado" : "planta";
    add("actividades", {
      id: actId, fecha: form.fecha || today(),
      parcelaId: esBodega ? "" : form.parcelaId,
      esBodega: esBodega || false,
      cultivoBodega: esBodega ? form.cultivoBodega : "",
      tipo: form.tipo,
      siembraId: _siembraIdGuardar,
      variedadId: _sb?.variedadId || "",
      variedadNombre: _sb?.variedadNombre || "",
      registradoPor: { tipo: _regTipo, id: form.ejecutorId },
      maquinariaId: esCuadrilla ? null : (form.maquinariaId || null),
      horas_maq: (!esCuadrilla && form.maquinariaId) ? form.horas_trab : 0,
      costoHoraMaq: (!esCuadrilla && form.maquinariaId) ? (data.maquinaria.find(m => m.id === form.maquinariaId)?.costo_hora || 0) : null,
      horas_trab: esCuadrilla ? 8 : form.horas_trab,
      insumos: form.insumos, costoMO, costoMaq, costoInsumos: costoIns, costoTotal: costoMO + costoMaq + costoIns,
      observaciones: form.observaciones, flete: esCuadrilla ? form.flete : 0,
      ...(esCuadrilla ? { modalidadPago: form.modalidad, cuadrilla_tarifa: form.tarifa, cuadrilla_unidades: form.unidades, cuadrilla_personas: form.personas } : {}),
      extras: {}, registradoEnNombrePor: { rol: session.role, id: session.id, nombre: session.nombre },
      ordenadoPor: quienesMandan.find(x => x.id === form.ordenoId) || null,
      hectareas_trab: esBodega ? 0 : (parseFloat(form.hectareas_trab) || 0),
      cosecha: (!esBodega && form.tipo === "Cosecha") ? { cantidad: parseFloat(form.cosechaCant) || 0, unidad: form.cosechaUnidad } : null,
    });
    if (!esBodega && form.tipo === "Cosecha" && parseFloat(form.cosechaCant) > 0) {
      registrarCosecha(data, add, upd, {
        parcelaId: form.parcelaId, cantidad: form.cosechaCant, unidad: form.cosechaUnidad,
        registradoPor: { tipo: _regTipo, id: form.ejecutorId },
        fecha: form.fecha || today(), nota: form.observaciones, actividadId: actId,
        siembraId: _sb?.id || "", variedadNombre: _sb?.variedadNombre || "",
      });
    }
    form.insumos.forEach(i => setInv(i.id, -i.cantidad, null, { parcelaId: form.parcelaId, fecha: form.fecha || today(), usadoPor: { tipo: _regTipo, id: form.ejecutorId, nombre: "" } }));
    setEnviado(true);
    setTimeout(() => { setEnviado(false); onClose(); }, 2200);
  };

  if (enviado) return (
    <div className="success-screen">
      <div className="success-circle">✓</div>
      <div className="success-title">Actividad registrada</div>
      <div className="success-sub">El registro se guardó correctamente</div>
    </div>
  );

  return (
    <div>
      <div className="top-bar">
        <button className="btn-ghost" onClick={onClose}>‹</button>
        <h2>Registrar actividad</h2>
      </div>
      <div className="reg-step">
        <div className="step-indicator">{[1, 2, 3, 4].map(i => <div key={i} className={`step-dot${i <= paso ? " done" : ""}`} />)}</div>

        {paso === 1 && (
          <>
            <div className="big-question">¿Quién realizó el trabajo?</div>
            <div className="big-sub">Registra la actividad a nombre de un trabajador, encargado o cuadrilla</div>
            <BuscarEnLista lista={enUso(data.trabajadores)} valor={busca} onCambio={setBusca} que="a la persona" />
            {session.role === "encargado" && (data.encargados || []).find(e => e.id === session.id) && coincide(busca, session.nombre) && (
              <>
                <div className="card-title mb-2">Yo mismo</div>
                <div className={`parcela-card${form.ejecutorTipo === "encargado" && form.ejecutorId === session.id ? " active" : ""}`}
                  onClick={() => { setForm(f => ({ ...f, ejecutorTipo: "encargado", ejecutorId: session.id })); setPaso(2); }}>
                  <div className="parcela-thumb-ph"><Ic e="🧰" /></div>
                  <div className="parcela-body"><div className="pc-name">{session.nombre} (yo)</div><div className="pc-sub">Encargado · registrar mi propia actividad</div></div>
                </div>
              </>
            )}
            <div className="card-title mb-2 mt-3">Trabajadores de planta</div>
            {/* A quien ya no trabaja (los de las rayas de antes) no se le ofrece; al buscarlo por su nombre sí sale, dicho. */}
            {data.trabajadores.filter(t => coincide(busca, t.nombre) && (t.activo !== false || busca.trim())).map(t => (
              <div key={t.id} className={`parcela-card${form.ejecutorTipo === "planta" && form.ejecutorId === t.id ? " active" : ""}`}
                onClick={() => { setForm(f => ({ ...f, ejecutorTipo: "planta", ejecutorId: t.id })); setPaso(2); }}>
                <div className="parcela-thumb-ph"><Ic e="👷" /></div>
                <div className="parcela-body"><div className="pc-name">{t.nombre}</div><div className="pc-sub">{nombreDeCategoria(t.categoria)}{t.activo === false ? " · ya no trabaja" : ` · ${fmt(t.sueldo_dia)}/día`}</div></div>
              </div>
            ))}
            {(data.encargados || []).length > 0 && (
              <>
                <div className="card-title mb-2 mt-3">Encargados</div>
                {data.encargados.filter(e => !(session.role === "encargado" && e.id === session.id) && coincide(busca, e.nombre)).map(e => (
                  <div key={e.id} className={`parcela-card${form.ejecutorTipo === "encargado" && form.ejecutorId === e.id ? " active" : ""}`}
                    onClick={() => { setForm(f => ({ ...f, ejecutorTipo: "encargado", ejecutorId: e.id })); setPaso(2); }}>
                    <div className="parcela-thumb-ph"><Ic e="🧰" /></div>
                    <div className="parcela-body"><div className="pc-name">{e.nombre}</div><div className="pc-sub">Encargado · {fmt(e.sueldo_dia || 0)}/día</div></div>
                  </div>
                ))}
              </>
            )}
            <div className="card-title mb-2 mt-3">Cuadrillas</div>
            {CUADRILLAS_SOLO_EN_SU_PANTALLA && <div className="text-muted text-sm">{AVISO_CUADRILLAS}</div>}
            {!CUADRILLAS_SOLO_EN_SU_PANTALLA && data.cuadrillas.map(c => (
              <div key={c.id} className={`parcela-card${form.ejecutorTipo === "cuadrilla" && form.ejecutorId === c.id ? " active" : ""}`}
                onClick={() => { setForm(f => ({ ...f, ejecutorTipo: "cuadrilla", ejecutorId: c.id, personas: c.miembros || 1, flete: c.flete_dia || 0 })); setPaso(2); }}>
                <div className="parcela-thumb-ph"><Ic e="👥" /></div>
                <div className="parcela-body"><div className="pc-name">{c.nombre}</div><div className="pc-sub">{c.miembros} personas · {c.responsable || "—"}</div></div>
              </div>
            ))}
            {!CUADRILLAS_SOLO_EN_SU_PANTALLA && data.cuadrillas.length === 0 && <div className="text-muted text-sm">Sin cuadrillas registradas</div>}
          </>
        )}

        {paso === 2 && (
          <>
            <div className="big-question">¿En qué parcela?</div>
            <div className="big-sub">Selecciona dónde se trabajó</div>
            {(() => { const u = ultimaDe(data.actividades, data.parcelas, form.ejecutorId); return <IgualQueLaUltima ultima={u} onUsar={() => { setForm(f => ({ ...f, parcelaId: u.parcelaId, cultivoBodega: "", tipo: u.tipo })); setPaso(3); }} />; })()}
            <BuscarEnLista lista={data.parcelas} valor={busca} onCambio={setBusca} que="la parcela" />
            {enUso(data.parcelas).filter(p => (p.clave || "") !== "BOD" && !(p.nombre || "").toUpperCase().includes("BODEGA") && coincide(busca, p.nombre, subDeParcela(p, data.ranchos))).map(p => {
              const sug = getSugerencia(p, mesActual());
              return (
                <div key={p.id} className={`parcela-card${form.parcelaId === p.id ? " active" : ""}`} onClick={() => { setForm(f => ({ ...f, parcelaId: p.id, cultivoBodega: "" })); setPaso(3); }}>
                  {p.foto ? <Foto src={p.foto} className="parcela-thumb" alt="" /> : <div className="parcela-thumb-ph"><Ic e={p.emoji || "🗺️"} /></div>}
                  <div className="parcela-body">
                    <div className="pc-name">{p.nombre}</div>
                    <div className="pc-sub">{subDeParcela(p, data.ranchos)}</div>
                    <AvisoReentrada data={data} parcelaId={p.id} />
                    {sug && <div className="pc-tag"><Ic e="💡" /> {sug.actividad} este mes</div>}
                  </div>
                </div>
              );
            })}
            {/* Actividades de bodega / centro de operaciones, ligadas a un cultivo */}
            <div className="text-sm font-bold mb-2 mt-3" style={{ paddingLeft: 4 }}><Ic e="🏚️" /> Bodega / Centro de operaciones</div>
            <div className="text-xs text-muted mb-2" style={{ paddingLeft: 4 }}>Para trabajos que se hacen en bodega y pertenecen a un cultivo (corrida del ajo, limpieza, etc.), no a una parcela.</div>
            {[...new Set((data.cultivos || []).map(c => c.nombre))].filter(Boolean).map(cul => {
              const sel = form.parcelaId === "__bodega__" && form.cultivoBodega === cul;
              const emoji = (data.cultivos || []).find(c => c.nombre === cul)?.emoji || "🌱";
              return (
                <div key={cul} className={`parcela-card${sel ? " active" : ""}`} onClick={() => { setForm(f => ({ ...f, parcelaId: "__bodega__", cultivoBodega: cul })); setPaso(3); }}>
                  <div className="parcela-thumb-ph"><Ic e="🏚️" /></div>
                  <div className="parcela-body">
                    <div className="pc-name">Bodega · {emoji} {cul}</div>
                    <div className="pc-sub">Trabajo de bodega para {cul}</div>
                  </div>
                </div>
              );
            })}
            <div className={`parcela-card${form.parcelaId === "__bodega__" && form.cultivoBodega === "__general__" ? " active" : ""}`}
                 style={{ borderColor: "rgba(96,165,250,.4)" }}
                 onClick={() => { setForm(f => ({ ...f, parcelaId: "__bodega__", cultivoBodega: "__general__" })); setPaso(3); }}>
              <div className="parcela-thumb-ph"><Ic e="🏗️" /></div>
              <div className="parcela-body">
                <div className="pc-name">General de la operación</div>
                <div className="pc-sub">Reparar, construir, tareas que no son de un cultivo. No se le carga a ninguna parcela: sale en los gastos generales.</div>
              </div>
            </div>
            <button className="btn btn-outline mt-2" onClick={() => setPaso(1)}>‹ Atrás</button>
          </>
        )}

        {paso === 3 && (
          <>
            <div className="big-question">¿Qué actividad?</div>
            <div className="big-sub">En {parcelaSel?.nombre}</div>
            <div className="act-grid">
              {tipos.map(t => (
                <div key={t.label} className={`act-card${form.tipo === t.label ? " active" : ""}`} onClick={() => setForm(f => ({ ...f, tipo: t.label }))}>
                  <span className="ac-icon"><Ic e={t.icon} /></span><span className="ac-name">{t.label}</span>
                </div>
              ))}
            </div>
            {/* Capa 3: si la parcela tiene varias siembras activas, elegir a cuál va */}
            {(() => {
              if (form.parcelaId === "__bodega__") return null;
              const activas = siembrasActivasEnFecha(data, form.parcelaId, form.fecha || today());
              if (activas.length < 2) return null;
              const sugerencia = sugerirSiembra(data, form.parcelaId, form.fecha || today(), form.tipo);
              return (
                <div className="card" style={{ background: "rgba(96,165,250,.06)", border: "1px solid rgba(96,165,250,.25)", marginTop: 12 }}>
                  <div className="text-sm font-bold mb-2"><Ic e="🧬" /> Esta parcela tiene varias siembras activas</div>
                  {sugerencia && form.tipo && !form.siembraId && (
                    <div className="text-xs mb-2" style={{ color: "var(--accent)", background: "rgba(228,178,63,.08)", padding: "6px 8px", borderRadius: 6 }}><Ic e="💡" /> Sugerencia: <b>{sugerencia.siembra.cultivoNombre}{sugerencia.siembra.variedadNombre ? ` · ${sugerencia.siembra.variedadNombre}` : ""}</b> ({sugerencia.razon}).
                      <button className="btn-ghost text-xs" style={{ padding: "0 0 0 6px", color: "var(--accent)", fontWeight: 700 }} onClick={() => setForm(f => ({ ...f, siembraId: sugerencia.siembra.id }))}>usar</button>
                    </div>
                  )}
                  <div className="text-xs text-muted mb-2">¿A cuál se carga esta actividad?</div>
                  <select className="inp" value={form.siembraId} onChange={e => setForm(f => ({ ...f, siembraId: e.target.value }))}>
                    <option value="">Automático (según la fecha)</option>
                    {activas.map(s => (
                      <option key={s.id} value={s.id}>{s.cultivoNombre}{s.variedadNombre ? ` · ${s.variedadNombre}` : ""} (desde {fechaDicha(s.fechaSiembra)})</option>
                    ))}
                    <option value="__repartir__">Repartir entre todas (proporcional)</option>
                  </select>
                  <div className="text-xs text-muted mt-1">"Repartir" divide el costo entre las siembras según su superficie. Útil para trabajos generales que tocan a todas.</div>
                </div>
              );
            })()}
            <div className="divider" />
            {!esCuadrilla ? (
              <>
                <div className="form-group">
                  <label className="form-label">Horas trabajadas</label>
                  <div className="horas-display"><div className="horas-big">{form.horas_trab}</div><div className="horas-unit">horas</div></div>
                  <HorasRapidas valor={form.horas_trab} onCambio={h => setForm(f => ({ ...f, horas_trab: h }))} />
                  <input type="range" className="horas-slider" min="1" max="12" step="0.5" value={form.horas_trab} onChange={e => setForm(f => ({ ...f, horas_trab: parseFloat(e.target.value) }))} />
                </div>
                <div className="form-group">
                  <label className="form-label">Maquinaria (opcional)</label>
                  <select className="inp" value={form.maquinariaId} onChange={e => setForm(f => ({ ...f, maquinariaId: e.target.value }))}>
                    <option value="">No se usó maquinaria</option>
                    {enUso(data.maquinaria).map(m => <option key={m.id} value={m.id}>{m.emoji} {m.nombre} ({fmt(m.costo_hora)}/h)</option>)}
                  </select>
                </div>
              </>
            ) : (
              <>
                <div className="form-group"><label className="form-label">Modalidad de pago</label>
                  <select className="inp" value={form.modalidad} onChange={e => setForm(f => ({ ...f, modalidad: e.target.value }))}>
                    <option value="jornal">Por día (por persona)</option>
                    <option value="tarea">Por tarea (monto fijo)</option>
                    <option value="caja">Por caja/unidad</option>
                  </select>
                </div>
                <div className="form-group"><label className="form-label">{form.modalidad === "jornal" ? "Tarifa por persona" : form.modalidad === "tarea" ? "Monto total de la tarea" : "Precio por caja/unidad"}</label>
                  <input type="number" className="inp" value={form.tarifa || ""} onChange={e => setForm(f => ({ ...f, tarifa: parseFloat(e.target.value) || 0 }))} />
                </div>
                {form.modalidad === "jornal" && <div className="form-group"><label className="form-label">Número de personas</label><input type="number" className="inp" value={form.personas} onChange={e => setForm(f => ({ ...f, personas: parseInt(e.target.value) || 1 }))} /></div>}
                {form.modalidad === "caja" && <div className="form-group"><label className="form-label">Cajas/unidades producidas</label><input type="number" className="inp" value={form.unidades || ""} onChange={e => setForm(f => ({ ...f, unidades: parseFloat(e.target.value) || 0 }))} /></div>}
                <div className="form-group"><label className="form-label">Flete</label><input type="number" className="inp" value={form.flete || ""} onChange={e => setForm(f => ({ ...f, flete: parseFloat(e.target.value) || 0 }))} /></div>
              </>
            )}
            {form.tipo === "Cosecha" && (
              <div className="card" style={{ background: "rgba(245,166,35,.06)", border: "1px solid rgba(245,166,35,.2)" }}>
                <div className="text-sm font-bold mb-3"><Ic e="🌾" /> Cantidad cosechada</div>
                {(() => {
                  // ¿A qué siembra/variedad se ligará esta cosecha?
                  if (form.parcelaId === "__bodega__") return null;
                  const sb = form.siembraId && form.siembraId !== "__repartir__"
                    ? (data.siembras || []).find(s => s.id === form.siembraId)
                    : siembraEnFecha(data, form.parcelaId, form.fecha || today());
                  if (sb && sb.variedadNombre) {
                    return <div className="text-xs mb-2" style={{ color: "var(--accent)", background: "rgba(228,178,63,.08)", padding: "6px 8px", borderRadius: 6 }}><Ic e="🧬" /> Este rendimiento se registrará para la variedad <b>{sb.variedadNombre}</b>.</div>;
                  }
                  if (sb) {
                    return <div className="text-xs text-muted mb-2">Se registrará para la siembra de {sb.cultivoNombre}.</div>;
                  }
                  return null;
                })()}
                <div className="inp-row">
                  <div className="form-group" style={{ flex: 1 }}><label className="form-label">Cantidad</label><input type="number" className="inp" placeholder="0" value={form.cosechaCant} onChange={e => setForm(f => ({ ...f, cosechaCant: e.target.value }))} /></div>
                  <div className="form-group" style={{ flex: "0 0 130px" }}><label className="form-label">Unidad</label>
                    <select className="inp" value={form.cosechaUnidad} onChange={e => setForm(f => ({ ...f, cosechaUnidad: e.target.value }))}>
                      {UNIDADES_COSECHA.map(u => <option key={u} value={u}>{u}</option>)}
                    </select>
                  </div>
                </div>
              </div>
            )}
            <div className="form-group">
              <label className="form-label">Hectáreas trabajadas (opcional)</label>
              <input type="number" className="inp" placeholder="Superficie cubierta en esta actividad" value={form.hectareas_trab} onChange={e => setForm(f => ({ ...f, hectareas_trab: e.target.value }))} />
            </div>
            <div className="divider" />
            <div className="card-title mb-2">Insumos utilizados</div>
            <div className="inp-row mb-2">
              <select className="inp" value={insTmp.id} onChange={e => setInsTmp(x => ({ ...x, id: e.target.value }))}>
                <option value="">Seleccionar insumo...</option>
                {data.inventario.map(i => <option key={i.id} value={i.id}>{i.emoji} {i.nombre} ({fmtN(i.existencia)} {i.unidad})</option>)}
              </select>
              <input type="number" className="inp" style={{ width: 80, flex: "0 0 80px" }} placeholder="Cant." value={insTmp.cantidad} onChange={e => setInsTmp(x => ({ ...x, cantidad: e.target.value }))} />
              <button className="btn btn-accent btn-sm" style={{ flex: "0 0 auto" }} onClick={() => {
                const inv = data.inventario.find(i => i.id === insTmp.id);
                if (!inv || !insTmp.cantidad) return;
                const qty = parseFloat(insTmp.cantidad);
                setForm(f => ({ ...f, insumos: [...f.insumos, { id: inv.id, nombre: inv.nombre, emoji: inv.emoji, cantidad: qty, unidad: inv.unidad, costo: inv.costo_unit * qty }] }));
                setInsTmp({ id: "", cantidad: "" });
              }}>+</button>
            </div>
            {form.insumos.map((i, idx) => (
              <div key={idx} className="ins-chip">
                <span><Ic e={i.emoji} /></span>
                <div className="ic-body"><div className="ic-name">{i.nombre}</div><div className="ic-qty">{i.cantidad} {i.unidad} · {fmt(i.costo)}</div></div>
                <button className="ic-del" onClick={() => setForm(f => ({ ...f, insumos: f.insumos.filter((_, j) => j !== idx) }))}>✕</button>
              </div>
            ))}
            <div className="divider" />
            <div className="form-group"><label className="form-label">Fecha</label><input type="date" className="inp" value={form.fecha} onChange={e => setForm(f => ({ ...f, fecha: e.target.value }))} max={today()} /></div>
            <label className="form-label">Notas (opcional)</label>
            <div className="form-group"><label className="form-label">¿Quién lo ordenó? (si se sabe)</label>
              <select className="inp" aria-label="Quién lo ordenó" value={form.ordenoId} onChange={e => setForm(f => ({ ...f, ordenoId: e.target.value }))}>
                <option value="">No se sabe o no se dijo</option>
                {quienesMandan.map(x => <option key={x.id} value={x.id}>{x.nombre}</option>)}
              </select>
              <div className="text-xs text-muted" style={{ marginTop: 4 }}>Queda aparte de quién lo hizo y de quién lo está capturando (tú). No cambia el pago.</div>
            </div>
            <textarea className="inp mb-3" placeholder="Observaciones..." value={form.observaciones} onChange={e => setForm(f => ({ ...f, observaciones: e.target.value }))} />
            <div className="gap-row">
              <button className="btn btn-outline" style={{ flex: "0 0 auto", width: "auto", padding: "14px 20px" }} onClick={() => setPaso(2)}>‹</button>
              <button className="btn btn-accent" onClick={() => { if (!form.tipo) { avisar("Selecciona la actividad"); return; } setPaso(4); }}>Continuar →</button>
            </div>
          </>
        )}

        {paso === 4 && (
          <>
            <div className="big-question">Confirmar registro</div>
            <div className="big-sub">Revisa que todo esté correcto</div>
            <div className="confirm-card">
              {[
                ["Ejecutor", esCuadrilla ? data.cuadrillas.find(c => c.id === form.ejecutorId)?.nombre : (data.trabajadores.find(t => t.id === form.ejecutorId) || (data.encargados || []).find(e => e.id === form.ejecutorId))?.nombre],
                ["Parcela", parcelaSel?.nombre || "—"],
                ["Cultivo", parcelaSel?.cultivo || "—"],
                ["Actividad", form.tipo],
                !esCuadrilla && ["Horas", `${form.horas_trab} horas`],
                !esCuadrilla && form.maquinariaId && ["Maquinaria", data.maquinaria.find(m => m.id === form.maquinariaId)?.nombre],
                esCuadrilla && ["Pago", form.modalidad === "jornal" ? `${form.personas} pers. × ${fmt(form.tarifa)}` : form.modalidad === "tarea" ? `Tarea ${fmt(form.tarifa)}` : `${form.unidades} × ${fmt(form.tarifa)}`],
                form.tipo === "Cosecha" && form.cosechaCant && ["Cosechado", `${fmtN(parseFloat(form.cosechaCant))} ${form.cosechaUnidad}`],
                form.insumos.length > 0 && ["Insumos", form.insumos.map(i => `${i.nombre} (${i.cantidad})`).join(", ")],
                ["Fecha", fechaDicha(form.fecha)],
                form.observaciones && ["Notas", form.observaciones],
              ].filter(Boolean).map(([l, v]) => (
                <div key={l} className="confirm-row"><span className="cr-label">{l}</span><span className="cr-val">{v}</span></div>
              ))}
            </div>
            <div className="alert alert-blue mb-3"><span className="alert-icon"><Ic e="ℹ️" /></span><div className="alert-body"><div className="alert-desc">Quedará registrado que tú ({session.nombre}) hiciste este registro a nombre del ejecutor.</div></div></div>
            <div className="gap-row">
              <button className="btn btn-outline" style={{ flex: "0 0 auto", width: "auto", padding: "14px 20px" }} onClick={() => setPaso(3)}>‹</button>
              <button className="btn btn-accent" onClick={enviar}>✓ Registrar actividad</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default RegistroActividadAdmin;

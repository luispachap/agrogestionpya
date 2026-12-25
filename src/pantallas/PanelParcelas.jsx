// La pantalla «PanelParcelas» y lo que sólo ella usa. Salió de App.jsx TAL CUAL (etapa 3 de docs/PARTIR-APP.md): se baja hasta
// que se abre (src/perezosa.jsx). Lo que comparte con otras pantallas lo trae de ../piezas.jsx.
import { avisar, preguntar } from "../avisar.js";
import { useState } from "react";
import { Ic } from "../icons.jsx";
import { fmtN, estaCritico, periodoCorto, fechaCorta, fechaDicha, EN_DESCANSO } from "../calculos";
import { ultimoCicloPorParcela } from "../porCiclo.js";
import { cultivoDelCatalogo } from "../acomodoRaya.js";
import { siembraDeRaya, naceDeLaRaya } from "../siembras.js";
import { PANTALLAS_DE } from "../menu.js";
import PanelOperacion from "./PanelOperacion.jsx";
import { loQuePaso, loUltimoAqui, cabezaDeParcela, cuantosPorClase, textoDeNota, CLASES } from "../laParcela.js";
import { pintadoSinHoras } from "../porPersona.js";
import { AvisoReentrada } from "../piezas.jsx";
import { fmt } from "../calculos";
import { today, nombreSiembra, nombreDeSiembra, siembraActiva, etapaActual, reporteSiembra, progresoSiembra, Foto, ReportarAvanceModal, LoQueFaltaDeLasParcelas, CiclosDelRancho } from "../piezas.jsx";

/* ════════════ PANEL DE ESTADO DE PARCELAS — ADMIN ════════════ */
// «Día 133» se cuenta desde que se sembró. De una siembra que salió de la raya sólo se sabe desde cuándo se trabaja (23 dic).
const diaDelCiclo = (si, pr) => (naceDeLaRaya(si) ? `se trabaja desde el ${fechaCorta(si.fechaSiembra)}` : `día ${pr.diasTranscurridos}`);

/* Vista visual del avance de cada parcela: etapa fenológica, progreso
   de cada actividad (real vs esperado) y señal de atraso. */
function PanelParcelas({ data, add, upd, del, session, onClose, onNav, onIrCon, abrir }) {
  const puedeCalendario = (PANTALLAS_DE[session?.role] || []).includes("calendario");
  // Las hectáreas y el cultivo de una parcela los dice quien lleva el campo: el administrador o el agrónomo (hoja 60).
  const puedeDecirlo = !!upd && ["admin", "agronomo"].includes(session?.role);
  // Lo que se abre es la PARCELA (Luis, 17 dic): su página junta lo que vivía en unas diez pantallas.
  const [detalle, setDetalle] = useState(abrir || null); // parcelaId
  const [verBitacora, setVerBitacora] = useState(false);
  const [reportarAvance, setReportarAvance] = useState(null); // { siembra, etapa, actual }
  const [filtroLinea, setFiltroLinea] = useState(""), [verTodo, setVerTodo] = useState(false);

  const colorSemaforo = s => s === "rojo" ? "var(--red)" : s === "amarillo" ? "var(--gold)" : "var(--safe)";
  const textoSemaforo = s => s === "rojo" ? "Atrasada" : s === "amarillo" ? "Algo atrasada" : "A tiempo";

  // ── LA PÁGINA DE LA PARCELA ──
  if (detalle) {
    const parcela = (data.parcelas || []).find(p => p.id === detalle);
    if (!parcela) { setDetalle(null); return null; }
    return pintarParcela({ parcela });   // como función, no como componente: si no, al llegar datos se perdería lo que se escribe
  }

  function pintarParcela({ parcela }) {
    const hoy = today();
    const cab = cabezaDeParcela({ parcela, ranchos: data.ranchos || [], siembras: data.siembras || [], hoy });
    const siActiva = siembraActiva(data, parcela.id);
    const pr = siActiva ? progresoSiembra(data, siActiva.id) : null;
    const r = siActiva ? reporteSiembra(data, siActiva.id) : null;
    const puede = (pg) => (PANTALLAS_DE[session?.role] || []).includes(pg);
    const veDinero = puede("reportes") || puede("panel-financiero");
    const linea = loQuePaso({ parcelaId: parcela.id, actividades: data.actividadesContables || data.actividades || [], aplicaciones: data.aplicaciones || [], eventos: data.eventos || [], parcelas: data.parcelas || [], bitacora: data.bitacora || [] });
    const cuantos = cuantosPorClase(linea);
    const vista = filtroLinea ? linea.filter(x => x.clase === filtroLinea) : linea;
    const ir = (pg, extra = {}) => (onIrCon ? onIrCon(pg, { parcelaId: parcela.id, ...extra }) : onNav?.(pg));
    const acciones = [
      ["registrar-actividad", "✏️", "Trabajo"], ["aplicaciones", "🧪", "Aplicación"], ["riego", "💧", "Riego"], ["visitas", "🔍", "Revisión"],
    ].filter(([pg]) => puede(pg) && (onIrCon || onNav));
    const pr_ = pr;
    return (
      <div>
        <div className="top-bar">
          <button className="btn-ghost" onClick={() => setDetalle(null)}>‹</button>
          <h2>{parcela.nombre}</h2>
        </div>
        <div className="section-pad">
          <div className="card" aria-label="La parcela">
            <div className="font-syne font-bold" style={{ fontSize: 17 }}>{pr?.si && nombreDeSiembra(data, pr.si).includes(cab.cultivo || "\u0000") ? nombreDeSiembra(data, pr.si) : `${cab.cultivo || "Sin cultivo dicho"}${pr?.si ? ` · ${nombreDeSiembra(data, pr.si)}` : ""}`}</div>
            <div className="text-xs text-muted" style={{ marginTop: 4 }}>
              {[cab.rancho, pr ? (naceDeLaRaya(pr.si) ? diaDelCiclo(pr.si, pr) : `Día ${pr.diasTranscurridos} del ciclo`) : "", cab.hectareas != null ? `${fmtN(cab.hectareas)} ha` : "sin hectáreas", cab.siembra?.fechaSiembra ? `Sembrado ${fechaDicha(cab.siembra.fechaSiembra)}` : ""].filter(Boolean).join(" · ")}
            </div>
            {cab.deDonde === "anotado" && <div className="text-xs text-muted" style={{ marginTop: 4 }}>El cultivo es el anotado en la parcela: no hay un ciclo en el Calendario.</div>}
            {cab.deDonde === "descanso" && <div className="text-xs text-muted" style={{ marginTop: 4 }}>Se dijo que aquí no hay nada sembrado por ahora. Cuando se siembre, se dice en el Calendario.</div>}
            {cab.deDonde === "nadie" && <div className="text-xs" style={{ marginTop: 6, color: "var(--gold)" }}>Falta decir qué hay sembrado aquí.{puedeCalendario && onNav ? <> <button className="acc-link" style={{ padding: 0 }} onClick={() => onNav("calendario")}>Decirlo en el Calendario</button></> : null}</div>}
            {pr && pr.totalEtapas > 0 && <>
              <div className="flex-b mt-3 mb-2"><span className="text-sm font-bold">Avance general</span><span className="text-sm font-bold text-accent">{Math.round(pr.avanceGeneral)}%</span></div>
              <div className="progress"><div className="progress-fill green" style={{ width: `${pr.avanceGeneral}%` }} /></div>
              <div className="text-xs text-muted mt-2">{pr.completadas} de {pr.totalEtapas} etapas completadas{pr.atrasadas > 0 ? ` · ${pr.atrasadas} con atraso` : ""}</div>
            </>}
          </div>

          <AvisoReentrada data={data} parcelaId={parcela.id} nombre={parcela.nombre} />

          <div className="card" aria-label="Registrar en esta parcela">
            <div className="card-title" style={{ marginBottom: 8 }}>Registrar en esta parcela</div>
            <div className="parcela-acciones">
              {acciones.map(([pg, ic, txt]) => <button key={pg} className="btn btn-outline" onClick={() => ir(pg)}><Ic e={ic} /> {txt}</button>)}
              <button className="btn btn-outline" onClick={() => setVerBitacora(true)}><Ic e="📒" /> Nota</button>
              {puede("mapa") && (onIrCon || onNav) && <button className="btn btn-outline" onClick={() => ir("mapa")}><Ic e="🗺️" /> Mapa</button>}
            </div>
          </div>

          {veDinero && r && (
            <div className="card" aria-label="Costo del ciclo">
              <div className="card-title" style={{ marginBottom: 6 }}>Costo del ciclo</div>
              <div style={{ fontSize: 24, fontWeight: 800 }}>{fmt(r.total)}</div>
              <div className="text-xs text-muted">{cab.hectareas ? `${fmt(r.total / cab.hectareas)} por hectárea · ` : ""}mano de obra {fmt(r.mo)} · insumos {fmt(r.ins)} · maquinaria {fmt(r.maq)}</div>
              <div className="text-xs text-muted" style={{ marginTop: 4 }}>Lo directo de este ciclo, con la misma cuenta que Reportes.</div>
            </div>
          )}

          {veDinero && <CiclosDelRancho data={data} parcelaId={parcela.id} />}

          <div className="card" aria-label="Lo que se ha hecho">
            <div className="card-title" style={{ marginBottom: 8 }}>Lo que se ha hecho</div>
            {linea.length === 0 ? <div className="text-sm text-muted">Todavía no hay nada registrado en esta parcela.</div> : <>
              <div className="parcela-filtros" role="group" aria-label="Qué enseñar">
                <button className={!filtroLinea ? "on" : ""} onClick={() => setFiltroLinea("")}>Todo ({linea.length})</button>
                {CLASES.filter(c => cuantos[c.id] > 0).map(c => <button key={c.id} className={filtroLinea === c.id ? "on" : ""} onClick={() => setFiltroLinea(c.id)}>{c.nombre} ({cuantos[c.id]})</button>)}
              </div>
              {vista.slice(0, verTodo ? vista.length : 12).map(x => (
                <div key={x.id} className="parcela-renglon">
                  <div className="flex-b"><span className="text-sm font-bold">{x.que}</span><span className="text-xs text-muted">{fechaDicha(x.fecha)}</span></div>
                  {(x.detalle || (veDinero && x.costo)) ? <div className="text-xs text-muted">{[x.detalle, veDinero && x.costo ? fmt(x.costo) : ""].filter(Boolean).join(" · ")}</div> : null}
                </div>
              ))}
              {vista.length > 12 && !verTodo && <button className="acc-link" onClick={() => setVerTodo(true)}>Ver los {vista.length}</button>}
            </>}
          </div>

          {pr_ && pr_.totalEtapas > 0 && (<>
          <div className="card">
              <div className="card-title">Avance por fase</div>
              <div className="text-xs text-muted mb-3">Barra: lo realizado. Línea: lo esperado a esta fecha. Puedes reportar a mano lo que se ve en campo.</div>
              {pr.etapas.map((e, i) => (
                <div key={i} style={{ borderBottom: i < pr.etapas.length - 1 ? "1px solid var(--border)" : "none", paddingBottom: 14, marginBottom: 14 }}>
                  <div className="flex-b mb-2">
                    <span className="font-bold text-sm">{e.etapa}</span>
                    <span className="badge" style={{ background: `${colorSemaforo(e.semaforo)}22`, color: colorSemaforo(e.semaforo) }}>
                      {e.estado === "completada" ? "✓ Completada" : textoSemaforo(e.semaforo)}
                    </span>
                  </div>
                  <div style={{ position: "relative", marginBottom: 6 }}>
                    <div className="progress" style={{ height: 14 }}>
                      <div className="progress-fill" style={{ width: `${e.avanceReal}%`, background: colorSemaforo(e.semaforo) }} />
                    </div>
                    {/* Marcador de lo esperado */}
                    {e.avanceEsperado > 0 && e.avanceEsperado < 100 && (
                      <div style={{ position: "absolute", top: -3, left: `${e.avanceEsperado}%`, width: 2, height: 20, background: "var(--text)", opacity: 0.6 }} />
                    )}
                  </div>
                  <div className="flex-b text-xs">
                    <span className="text-muted">Realizado: {Math.round(e.avanceReal)}%{e.tieneSuperficie ? ` (${fmtN(e.supCubierta)} ha)` : ""}</span>
                    <span className="text-muted">Esperado: {Math.round(e.avanceEsperado)}%</span>
                  </div>
                  {e.semaforo !== "ok" && e.estado !== "completada" && (
                    <div className="text-xs" style={{ color: colorSemaforo(e.semaforo), marginTop: 4 }}>
                      ⚠ Lleva {Math.round(e.atraso)}% de atraso respecto a lo esperado
                    </div>
                  )}
                  {!e.tieneSuperficie && e.nActs > 0 && (
                    <div className="text-xs text-muted" style={{ marginTop: 4 }}>Avance estimado por fechas (no se capturó superficie)</div>
                  )}
                  {e.fuenteAvance === "manual" && (
                    <div className="text-xs" style={{ color: "var(--accent)", marginTop: 4 }}>✓ Reportado en campo{e.avManual?.fecha ? ` · ${fechaDicha(e.avManual.fecha)}` : ""}</div>
                  )}
                  {pr.si.estado === "activa" && session && ["admin", "encargado", "agronomo", "dueno", "finanzas"].includes(session.role) && (
                    <button className="btn-ghost text-xs" style={{ color: "var(--accent)", fontWeight: 700, marginTop: 6, padding: 0 }}
                            onClick={() => setReportarAvance({ siembra: pr.si, etapa: e.etapa, actual: e.avManual })}>
                      + Reportar avance de esta fase
                    </button>
                  )}
                </div>
              ))}
            </div>
  
            {/* Posibles causas de atraso */}
            {pr.atrasadas > 0 && (
              <div className="card" style={{ background: "rgba(245,166,35,.05)", border: "1px solid rgba(245,166,35,.2)" }}>
                <div className="card-title">Posibles causas del atraso</div>
                {(() => {
                  const causas = [];
                  const incPend = (data.incidencias || []).filter(i => i.estado === "pendiente");
                  if (incPend.length) causas.push(`Hay ${incPend.length} incidencia(s) sin resolver que pueden estar frenando el trabajo`);
                  const stockBajo = (data.inventario || []).filter(estaCritico);
                  if (stockBajo.length) causas.push(`${stockBajo.length} insumo(s) con stock crítico — puede faltar material`);
                  const ultimaAct = pr.etapas.reduce((acc, e) => Math.max(acc, e.nActs), 0);
                  if (ultimaAct === 0) causas.push("No hay actividades registradas en este ciclo — quizá no se están capturando");
                  if (r && r.avancePresupuesto > 100) causas.push("El presupuesto ya se excedió — puede haber faltado recurso");
                  if (causas.length === 0) causas.push("Revisa si hubo clima adverso, falta de personal o problemas de maquinaria. Considera registrar una incidencia.");
                  return causas.map((c, i) => (
                    <div key={i} className="flex-b" style={{ padding: "5px 0", alignItems: "flex-start", gap: 8 }}>
                      <span style={{ color: "var(--gold)" }}>•</span>
                      <span className="text-xs" style={{ flex: 1 }}>{c}</span>
                    </div>
                  ));
                })()}
              </div>
            )}
  
            </>)}
        </div>
          {verBitacora && (
            <div className="modal-overlay" onClick={() => setVerBitacora(false)}>
              <div className="modal-sheet" onClick={e => e.stopPropagation()}>
                <div className="flex-b mb-3">
                  <h3 style={{ margin: 0, fontSize: 18 }}>📒 Bitácora · {parcela.nombre}</h3>
                  <button className="btn-ghost" onClick={() => setVerBitacora(false)} style={{ fontSize: 20 }}>✕</button>
                </div>
                <BitacoraParcela data={data} add={add} del={del} parcelaId={parcela.id} session={session} embedded />
              </div>
            </div>
          )}
          {reportarAvance && (
            <ReportarAvanceModal
              siembra={reportarAvance.siembra} etapa={reportarAvance.etapa} actual={reportarAvance.actual}
              data={data} add={add} session={session} onClose={() => setReportarAvance(null)}
            />
          )}
        </div>
    );
  }

  // Lo que la raya trae sembrado y nadie ha dado de alta (`data.siembrasPorDar`, src/siembras.js): se ofrece; lo confirma una persona.
  const deLaRaya = (id) => (data.siembrasPorDar || []).find(c => c.parcelaId === id && cultivoDelCatalogo(c.cultivo, data.cultivos || []));
  const darDeAlta = (p, c) => { const s = siembraDeRaya(c, cultivoDelCatalogo(c.cultivo, data.cultivos || []), { hoy: today(), quien: { id: session.id, nombre: session.nombre || "", rol: session.role } }); add("siembras", s); avisar(`${nombreSiembra(s)} en ${p.nombre}: dada de alta. Si las fechas no son ésas, se corrigen en el Calendario.`); };

  // Vista general: todas las parcelas con su estado
  const ciclos = ultimoCicloPorParcela(data), enLaTabla = pintadoSinHoras({ actividades: data.actividadesContables || data.actividades || [], eventos: data.eventos || [] });
  const ultimos = new Map((data.parcelas || []).map(p => [p.id, loUltimoAqui(ciclos.get(p.id), enLaTabla.filter(x => x.parcelaId === p.id))]));
  // Las que ya no se trabajan siguen aquí (su historia no se pierde), al final y dicho.
  const parcelasConSiembra = [...data.parcelas].sort((a, b) => (a.activo === false) - (b.activo === false)).map(p0 => {
    const p = p0.activo === false ? { ...p0, nombre: `${p0.nombre} (ya no se trabaja)` } : p0;
    const si = siembraActiva(data, p.id);
    const pr = si ? progresoSiembra(data, si.id) : null;
    return { p, si, pr };
  });

  return (
    <div>
      <div className="top-bar">
        <button className="btn-ghost" onClick={onClose}>‹</button>
        <h2>Parcelas</h2>
      </div>
      <div className="section-pad">
        {/* Lo que era «Operación» vive aquí (Luis, 17 dic: muchas pantallas hacían lo mismo): las dos salen del mismo avance. */}
        <section aria-label="Ahora en el campo">
          <h3 className="parte-titulo">Ahora en el campo</h3>
          <PanelOperacion incrustado data={data} onVerParcela={(sid) => { const si = (data.siembras || []).find(x => x.id === sid); if (si) setDetalle(si.parcelaId); }} />
        </section>
        <h3 className="parte-titulo">Cada parcela</h3>
        <div className="text-xs text-muted mb-3" style={{ paddingLeft: 4 }}>Lo que tiene cada una. Toca una para ver todo lo suyo.</div>
        {puedeDecirlo && <LoQueFaltaDeLasParcelas data={data} upd={upd} titulo="Falta decir de estas parcelas" />}
        {parcelasConSiembra.map(({ p, si, pr }) => {
          const u = ultimos.get(p.id);
          if (!si || !pr) return (
            <div key={p.id} className="card" style={{ cursor: "pointer" }} onClick={(e) => { if (!e.target.closest("button")) setDetalle(p.id); }}>
              <div className="flex-b">
                <div className="font-bold">{p.emoji} {p.nombre}</div>
                {p.activo !== false && <span className="badge badge-gray">{p.cultivo === EN_DESCANSO ? EN_DESCANSO : "Sin siembra activa"}</span>}
              </div>
              {u && <div className="text-xs text-muted mt-2">Lo último que se trabajó aquí fue {u.que ? <><b>{u.que}</b>, el {fechaCorta(u.fecha)}: falta su entrada y su salida.{u.ciclo ? <> Antes, de <b>{u.ciclo.nombre}</b>, el {fechaCorta(u.ciclo.hasta)}.</> : null}</> : <>de <b>{u.ciclo.nombre}</b>, el {fechaCorta(u.fecha)}.</>}</div>}
              {/* A quien no tiene el Calendario (el agrónomo, Dirección) no se le manda a una pantalla que no puede abrir. */}
              {puedeDecirlo && add && deLaRaya(p.id) ? <div className="text-xs mt-2" aria-label={`Lo que dice la raya de ${p.nombre}`} style={{ color: "var(--gold)" }}>
                La raya dice que aquí hay {deLaRaya(p.id).cultivo}: {deLaRaya(p.id).siembra ? "se sembró y " : ""}se trabajó {periodoCorto(deLaRaya(p.id).desde, deLaRaya(p.id).hasta)}.
                <button className="btn btn-outline btn-sm" style={{ display: "block", marginTop: 6 }} onClick={() => darDeAlta(p, deLaRaya(p.id))}>Sí, dar de alta la siembra</button>
              </div> : null}
              {p.activo !== false && <div className="text-xs text-muted mt-2">{u ? "Si ya hay otra cosa sembrada, falta decirla" : "Falta decir qué hay sembrado aquí"}{puedeCalendario && onNav ? <>. <button className="acc-link" style={{ padding: 0 }} onClick={() => onNav("calendario")}>Decirlo en el Calendario</button></> : ": lo registra un administrador en el Calendario."}</div>}
            </div>
          );
          const ea = etapaActual(data, si);
          return (
            <div key={p.id} className="card" style={{ cursor: "pointer" }} onClick={() => setDetalle(p.id)}>
              <div className="flex-b mb-2">
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  {p.foto ? <Foto src={p.foto} alt="" style={{ width: 40, height: 40, borderRadius: 10, objectFit: "cover" }} /> : <span style={{ fontSize: 26 }}>{pr.cultivo?.emoji || p.emoji}</span>}
                  <div>
                    <div className="font-bold">{p.nombre}</div>
                    <div className="text-xs text-muted">{[nombreDeSiembra(data, si), ea?.etapa === "—" ? "" : ea?.etapa, diaDelCiclo(si, pr)].filter(Boolean).join(" · ")}</div>
                  </div>
                </div>
                {/* Sin las fases del cultivo no hay avance que medir: decía «0% · A tiempo» de todas (23 dic). */}
                {pr.totalEtapas > 0 && <div style={{ textAlign: "right" }}>
                  <div className="font-syne font-bold text-accent" style={{ fontSize: 16 }}>{Math.round(pr.avanceGeneral)}%</div>
                  {pr.atrasadas > 0
                    ? <div className="text-xs" style={{ color: "var(--gold)" }}>{pr.atrasadas} atraso(s)</div>
                    : <div className="text-xs" style={{ color: "var(--safe)" }}>A tiempo</div>}
                </div>}
              </div>
              {pr.totalEtapas > 0 && <div className="progress mb-2"><div className="progress-fill green" style={{ width: `${pr.avanceGeneral}%` }} /></div>}
              {/* Mini-semáforo de etapas */}
              <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                {pr.etapas.map((e, i) => (
                  <div key={i} title={e.etapa} style={{
                    flex: 1, minWidth: 18, height: 6, borderRadius: 3,
                    background: e.estado === "completada" ? "var(--safe)" : e.semaforo === "rojo" ? "var(--red)" : e.semaforo === "amarillo" ? "var(--gold)" : "var(--surface2)",
                  }} />
                ))}
              </div>
              <div className="text-xs text-accent" style={{ marginTop: 8, fontWeight: 700 }}>Ver todo de esta parcela ›</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}


/* ════════════ BITÁCORA DE PARCELA ════════════ */
/* Historial de notas de manejo por parcela. Tipos: observación, problema,
   aplicación, decisión, clima, otro. Todas las cuentas reales pueden escribir. */
const TIPOS_BITACORA = [
  { v: "observacion", label: "Observación", emoji: "👁️", color: "blue" },
  { v: "problema", label: "Problema", emoji: "⚠️", color: "red" },
  { v: "aplicacion", label: "Aplicación", emoji: "🧪", color: "green" },
  { v: "decision", label: "Decisión", emoji: "🧭", color: "gold" },
  { v: "clima", label: "Clima", emoji: "🌦️", color: "blue" },
  { v: "otro", label: "Otro", emoji: "📝", color: "gray" },
];

function BitacoraParcela({ data, add, del, parcelaId, session, onClose, embedded }) {
  const [showForm, setShowForm] = useState(false);
  const [filtro, setFiltro] = useState("todas");
  const [form, setForm] = useState({ tipo: "observacion", texto: "", fecha: today() });

  const parcela = (data.parcelas || []).find(p => p.id === parcelaId);
  const puedeEscribir = ["admin", "encargado", "agronomo", "dueno", "finanzas"].includes(session.role);

  const notas = (data.bitacora || [])
    .filter(n => n.parcelaId === parcelaId)
    .filter(n => filtro === "todas" || n.tipo === filtro)
    .sort((a, b) => (b.fecha || "").localeCompare(a.fecha || "") || (b.creadaEn || 0) - (a.creadaEn || 0));

  const tipoInfo = (t) => TIPOS_BITACORA.find(x => x.v === t) || TIPOS_BITACORA[5];

  const guardar = () => {
    if (!form.texto.trim()) { avisar("Escribe la nota."); return; }
    const siembra = siembraActiva(data, parcelaId);   // la que sigue en la tierra o la que cubre hoy (antes tomaba cualquiera que no fuera «cosechada»)
    add("bitacora", {
      parcelaId,
      tipo: form.tipo,
      texto: form.texto.trim(),
      fecha: form.fecha || today(),
      creadaEn: Date.now(),
      cultivoNombre: siembra?.cultivoNombre || parcela?.cultivo || "",
      creadaPor: { id: session.id, nombre: session.nombre || "", rol: session.role },
    });
    setForm({ tipo: "observacion", texto: "", fecha: today() });
    setShowForm(false);
  };

  const contenido = (
    <>
      {puedeEscribir && !showForm && (
        <button className="btn btn-accent mb-3" style={{ width: "100%" }} onClick={() => setShowForm(true)}>
          + Nueva nota
        </button>
      )}

      {showForm && (
        <div className="card">
          <div className="card-title">Nueva nota de bitácora</div>
          <div className="form-group">
            <label className="form-label">Tipo</label>
            <div className="gap-row" style={{ flexWrap: "wrap" }}>
              {TIPOS_BITACORA.map(t => (
                <button key={t.v} className={`btn btn-sm ${form.tipo === t.v ? "btn-accent" : "btn-outline"}`}
                        style={{ flex: "1 1 30%" }} onClick={() => setForm(f => ({ ...f, tipo: t.v }))}>
                  {t.emoji} {t.label}
                </button>
              ))}
            </div>
          </div>
          <div className="form-group">
            <label className="form-label">Fecha</label>
            <input type="date" className="inp" value={form.fecha} onChange={e => setForm(f => ({ ...f, fecha: e.target.value }))} max={today()} />
          </div>
          <div className="form-group">
            <label className="form-label">Nota</label>
            <textarea className="inp" style={{ minHeight: 90 }} placeholder="Ej: Se aplicó fungicida en el sector norte porque apareció mancha foliar tras las lluvias..." value={form.texto} onChange={e => setForm(f => ({ ...f, texto: e.target.value }))} />
          </div>
          <div className="gap-row mt-2">
            <button className="btn btn-outline" style={{ flex: 1 }} onClick={() => { setForm({ tipo: "observacion", texto: "", fecha: today() }); setShowForm(false); }}>Cancelar</button>
            <button className="btn btn-accent" style={{ flex: 1.5 }} onClick={guardar}>Guardar nota</button>
          </div>
        </div>
      )}

      {!showForm && (
        <div className="tabs-pill mb-3" style={{ flexWrap: "wrap" }}>
          <button className={`tab-pill${filtro === "todas" ? " active" : ""}`} onClick={() => setFiltro("todas")}>Todas</button>
          {TIPOS_BITACORA.map(t => (
            <button key={t.v} className={`tab-pill${filtro === t.v ? " active" : ""}`} onClick={() => setFiltro(t.v)}><Ic e={t.emoji} /></button>
          ))}
        </div>
      )}

      {notas.length === 0 && <div className="text-muted text-sm" style={{ textAlign: "center", padding: "28px 0" }}>Sin notas {filtro !== "todas" ? `de tipo "${tipoInfo(filtro).label}"` : "todavía"}</div>}

      {notas.map(n => {
        const ti = tipoInfo(n.tipo);
        return (
          <div key={n.id} className="card" style={{ borderLeft: `3px solid var(--${ti.color === "gray" ? "muted" : ti.color === "red" ? "red" : ti.color === "green" ? "safe" : ti.color === "gold" ? "gold" : "accent"})` }}>
            <div className="flex-b mb-1">
              <span className="text-sm font-bold">{ti.emoji} {ti.label}</span>
              <span className="text-xs text-muted">{fechaDicha(n.fecha)}</span>
            </div>
            <div className="text-sm" style={{ lineHeight: 1.5, whiteSpace: "pre-wrap" }}>{textoDeNota(n)}</div>
            <div className="flex-b" style={{ marginTop: 8 }}>
              <span className="text-xs text-muted">{n.creadaPor?.nombre || n.registradoPor?.nombre || "—"}{n.cultivoNombre ? ` · ${n.cultivoNombre}` : ""}</span>
              {puedeEscribir && (n.creadaPor?.id === session.id || session.role === "admin") && (
                <button className="btn-ghost text-xs" style={{ color: "var(--red)" }} onClick={async () => { if ((await preguntar("¿Borrar esta nota?"))) del("bitacora", n.id); }}>borrar</button>
              )}
            </div>
          </div>
        );
      })}
    </>
  );

  // Modo embebido (dentro de otra pantalla): solo el contenido, sin top-bar.
  if (embedded) return <div>{contenido}</div>;

  // Modo pantalla completa
  return (
    <div>
      <div className="top-bar">
        {onClose && <button className="btn-ghost" onClick={onClose}>‹</button>}
        <h2>Bitácora{parcela ? ` · ${parcela.nombre}` : ""} 📒</h2>
      </div>
      <div className="section-pad">{contenido}</div>
    </div>
  );
}

export default PanelParcelas;

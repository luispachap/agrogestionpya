// La pantalla «Organizacion» y lo que sólo ella usa. Salió de App.jsx TAL CUAL (etapa 3 de docs/PARTIR-APP.md): se baja hasta
// que se abre (src/perezosa.jsx). Lo que comparte con otras pantallas lo trae de ../piezas.jsx.
import { pedirTexto } from "../avisar.js";
import { useState, useMemo } from "react";
import { OPERACION_DE, OPERACIONES } from "../eventos.js";
import { catalogoEn as catalogoDeActividades, porLigar as actividadesPorLigar, guardarActividad, ligarTexto as ligarTextoDeActividad, ponerRequisito, AMBITOS as AMBITOS_DE_ACTIVIDAD, CLASES_DE_REQUISITO } from "../actividades.js";
import { organizacionEn, superiorDe, crearUnidad, cambiarUnidad, cerrarUnidad, nombrarResponsable, quitarResponsable, adscribir, quitarAdscripcion, apoyar, cancelarHecho, historialDe as historialDeOrg, estructuraProvisional, CLASES as CLASES_DE_UNIDAD, OPERACION as OPERACION_ORG, LO_QUE_NO_ES as LO_QUE_NO_ES_EL_MAPA, T_UNIDAD as T_UNIDAD_ORG } from "../organizacion.js";
import { fechaLarga } from "../icons.jsx";
import { fechaDicha, enPlural } from "../calculos";
import { today, puedeOp, seOfrece, PorValidar, YMas } from "../piezas.jsx";

/* ════════════ ARRANQUE LIMPIO ════════════ */
// Con qué se abre la operación: cuentas nuevas, inventario por conteo físico,
// saldos con su evidencia y la fecha oficial de inicio. Nada se copia de antes
// y nada se inventa. Las reglas viven en arranque.js, con sus pruebas.
/* ══ ORGANIZACIÓN: áreas, equipos, responsables y de quién depende cada quien (etapa 1; `src/organizacion.js`) ══
   Es sólo el mapa: no da permisos, no asigna trabajo y no mueve a nadie solo. Todo queda con fecha e historial. */
function Organizacion({ data, add, upd, session, onClose }) {
  const hoy = today();
  const [fecha, setFecha] = useState(hoy);
  const [tab, setTab] = useState("mapa");
  const [abierta, setAbierta] = useState(null);
  const [f, setF] = useState(null);          // el formulario abierto: { modo, unidadId, ... }
  const [dice, setDice] = useState(null);    // { ok, txt }
  const eventos = data.eventos || [];
  const quien = { id: session.id, nombre: session.nombre, rol: session.role };
  // ¿Se le ofrece capturar? Lo decide la base al recibir cada hecho; esto sólo evita ofrecer lo que va a rechazar.
  const permitido = puedeOp(OPERACION_ORG), puede = seOfrece(session, OPERACION_ORG);
  // La gente que la app conoce: el catálogo de personal, encargados y agrónomos, y quien está viendo la pantalla.
  const gente = useMemo(() => { const m = new Map(); for (const p of [...(data.trabajadores || []), ...(data.encargados || []), ...(data.agronomos || []), { id: session.id, nombre: session.nombre }]) if (p?.id && p.nombre && p.activo !== false && !m.has(p.id)) m.set(p.id, { id: p.id, nombre: p.nombre }); return [...m.values()].sort((a, b) => a.nombre.localeCompare(b.nombre, "es")); }, [data.trabajadores, data.encargados, data.agronomos, session.id, session.nombre]);
  const org = useMemo(() => organizacionEn(eventos, fecha, { personas: gente }), [eventos, fecha, gente]);
  const hayAlgo = eventos.some(e => e.tipo === T_UNIDAD_ORG);
  const ctx = () => ({ eventos, quien, cuando: new Date().toISOString(), hoy, permitido });
  const guarda = (r) => { if (!r.ok) { setDice({ ok: false, txt: r.dice }); return false; } for (const e of r.eventos || [r.evento]) add("eventos", e); setDice({ ok: true, txt: r.dice }); setF(null); return true; };
  const abre = (modo, extra = {}) => { setDice(null); setF({ modo, desde: hoy, hasta: hoy, motivo: "", nombre: "", clase: "equipo", dependeDe: "", personaId: "", provisional: true, ...extra }); };
  const P = (id) => gente.find(g => g.id === id);
  const aplica = () => {
    const c = ctx();
    if (f.modo === "unidad") return guarda(crearUnidad({ ...c, nombre: f.nombre, clase: f.clase, dependeDe: f.dependeDe || null, desde: f.desde, provisional: f.provisional }));
    if (f.modo === "cambiar") return guarda(cambiarUnidad({ ...c, unidadId: f.unidadId, nombre: f.nombre, dependeDe: f.dependeDe || null, desde: f.desde, motivo: f.motivo }));
    if (f.modo === "validar") return guarda(cambiarUnidad({ ...c, unidadId: f.unidadId, provisional: false, desde: f.desde, motivo: f.motivo }));
    if (f.modo === "cerrar") return guarda(cerrarUnidad({ ...c, unidadId: f.unidadId, hasta: f.hasta, motivo: f.motivo }));
    if (f.modo === "responsable") return guarda(nombrarResponsable({ ...c, unidadId: f.unidadId, persona: P(f.personaId), desde: f.desde, provisional: f.provisional, motivo: f.motivo }));
    if (f.modo === "sin-responsable") return guarda(quitarResponsable({ ...c, unidadId: f.unidadId, hasta: f.hasta, motivo: f.motivo }));
    if (f.modo === "persona") return guarda(adscribir({ ...c, persona: P(f.personaId), unidadId: f.unidadId, desde: f.desde, motivo: f.motivo }));
    if (f.modo === "sale") return guarda(quitarAdscripcion({ ...c, personaId: f.personaId, hasta: f.hasta, motivo: f.motivo }));
    if (f.modo === "apoyo") return guarda(apoyar({ ...c, persona: P(f.personaId), unidadId: f.unidadId, desde: f.desde, hasta: f.hasta, motivo: f.motivo }));
  };
  const error = async (h) => {
    const motivo = (await pedirTexto("¿Por qué fue un error? El registro queda tachado en el historial.")); if (motivo === null) return;
    const ev = eventos.find(e => e.id === h.evento), r = ev ? cancelarHecho(ev, { motivo, quien, cuando: new Date().toISOString(), permitido }) : { ok: false, dice: "No se encontró ese registro." };
    if (!r.ok) { setDice({ ok: false, txt: r.dice }); return; } upd("eventos", r.evento); setDice({ ok: true, txt: "Quedó tachado. Ya no cuenta." });
  };
  const TITULO = { unidad: "Nueva área o equipo", cambiar: "Cambiar nombre o de quién depende", validar: "Dar por validada esta unidad", cerrar: "Cerrar esta unidad", responsable: "Nombrar responsable", "sin-responsable": "Dejar sin responsable", persona: "Agregar a alguien a este equipo", sale: "Sacar del equipo", apoyo: "Apoyo temporal de otro equipo" };
  const usaHasta = f && ["cerrar", "sin-responsable", "sale", "apoyo"].includes(f.modo), usaDesde = f && !["cerrar", "sin-responsable", "sale"].includes(f.modo);
  const formulario = f && (
    <div className="card org-form" style={{ padding: 12, borderColor: "var(--accent)" }}>
      <div className="card-title">{TITULO[f.modo]}{f.unidadId && org.porId.get(f.unidadId) ? ` · ${org.porId.get(f.unidadId).nombre}` : ""}</div>
      {(f.modo === "unidad" || f.modo === "cambiar") && <>
        <input className="inp" aria-label="Nombre de la unidad" placeholder="Nombre" value={f.nombre} onChange={e => setF(x => ({ ...x, nombre: e.target.value }))} style={{ marginBottom: 6 }} />
        {f.modo === "unidad" && <select className="inp" aria-label="Clase de unidad" value={f.clase} onChange={e => setF(x => ({ ...x, clase: e.target.value }))} style={{ marginBottom: 6 }}>{Object.entries(CLASES_DE_UNIDAD).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select>}
        <select className="inp" aria-label="Depende de" value={f.dependeDe} onChange={e => setF(x => ({ ...x, dependeDe: e.target.value }))} style={{ marginBottom: 6 }}>
          <option value="">No depende de ninguna (es la de arriba)</option>
          {org.unidades.filter(u => u.id !== f.unidadId).map(u => <option key={u.id} value={u.id}>Depende de {u.nombre}</option>)}
        </select>
      </>}
      {["responsable", "persona", "apoyo"].includes(f.modo) && (
        <select className="inp" aria-label="Persona" value={f.personaId} onChange={e => setF(x => ({ ...x, personaId: e.target.value }))} style={{ marginBottom: 6 }}>
          <option value="">¿Quién?</option>
          {gente.map(g => <option key={g.id} value={g.id}>{g.nombre}</option>)}
        </select>
      )}
      {usaDesde && <label className="text-xs text-muted">{f.modo === "apoyo" ? "Desde" : "Vale desde"}<input className="inp" type="date" aria-label="Desde" value={f.desde} onChange={e => setF(x => ({ ...x, desde: e.target.value }))} style={{ marginBottom: 6 }} /></label>}
      {usaHasta && <label className="text-xs text-muted">{f.modo === "apoyo" ? "Hasta" : "Último día"}<input className="inp" type="date" aria-label="Hasta" value={f.hasta} onChange={e => setF(x => ({ ...x, hasta: e.target.value }))} style={{ marginBottom: 6 }} /></label>}
      {(f.modo === "unidad" || f.modo === "responsable") && <label className="text-xs" style={{ display: "flex", gap: 6, marginBottom: 6 }}><input type="checkbox" aria-label="Por confirmar" checked={!!f.provisional} onChange={e => setF(x => ({ ...x, provisional: e.target.checked }))} />Queda por confirmar (provisional)</label>}
      {f.modo !== "unidad" && <input className="inp" aria-label="Motivo" placeholder={["responsable", "persona"].includes(f.modo) ? "Motivo (obligatorio si reemplaza a alguien o cambia de equipo)" : "Motivo"} value={f.motivo} onChange={e => setF(x => ({ ...x, motivo: e.target.value }))} style={{ marginBottom: 6 }} />}
      {f.modo === "responsable" && <div className="text-xs text-muted" style={{ marginBottom: 6 }}>Nombrar responsable no le da permisos en el sistema.</div>}
      <div style={{ display: "flex", gap: 6 }}>
        <button className="btn btn-outline btn-sm" style={{ flex: 1 }} onClick={() => { setF(null); setDice(null); }}>Dejarlo como estaba</button>
        <button className="btn btn-accent btn-sm" style={{ flex: 1 }} onClick={aplica}>Guardar</button>
      </div>
    </div>
  );
  /* ── El catálogo de actividades y lo que pide cada una (`src/actividades.js`) ── */
  const [fa, setFa] = useState(null);        // { modo: "actividad" | "ligar" | "requisito", ... }
  const [actAbierta, setActAbierta] = useState(null);
  const catalogo = useMemo(() => catalogoDeActividades(eventos, hoy), [eventos, hoy]);
  const sinLigar = useMemo(() => actividadesPorLigar({ eventos, actividades: data.actividades || [], catalogo }), [eventos, data.actividades, catalogo]);
  const guardaAct = (r) => { if (!r.ok) { setDice({ ok: false, txt: r.dice }); return; } add("eventos", r.evento); setDice({ ok: true, txt: r.dice }); setFa(null); };
  const aplicaAct = () => {
    const c = ctx();
    if (fa.modo === "actividad") return guardaAct(guardarActividad({ ...c, actividadId: fa.actividadId, nombre: fa.nombre, ambito: fa.ambito, activa: fa.activa, ...(fa.actividadId ? { umbral: { dias: fa.uDias, horas: fa.uHoras, confirmadas: fa.uConf, meses: fa.uMeses } } : {}), motivo: fa.motivo }));
    if (fa.modo === "ligar") return guardaAct(ligarTextoDeActividad({ ...c, escrito: fa.escrito, actividadId: fa.actividadId || null, motivo: fa.motivo }));
    if (fa.modo === "requisito") return guardaAct(ponerRequisito({ ...c, requisitoId: fa.requisitoId, actividadId: fa.actividadId, clase: fa.clase, descripcion: fa.descripcion, norma: fa.clase === "legal" ? fa.norma : "", aplicabilidad: fa.validada ? "validada" : "por_validar", validadoPor: fa.validadoPor, vigenteDesde: fa.vigenteDesde || "", vigenteHasta: fa.vigenteHasta || "", obliga: fa.obliga, motivo: fa.motivo }));
    if (fa.modo === "quitar-requisito") return guardaAct(ponerRequisito({ ...c, requisitoId: fa.requisitoId, actividadId: fa.actividadId, activo: false, motivo: fa.motivo }));
  };
  const formAct = fa && (
    <div className="card org-form" style={{ padding: 12, borderColor: "var(--accent)" }}>
      <div className="card-title">{{ actividad: fa.actividadId ? "Cambiar la actividad" : "Nueva actividad", ligar: `¿Qué actividad es «${fa.escrito}»?`, requisito: fa.requisitoId ? "Cambiar el requisito" : "Nuevo requisito", "quitar-requisito": "Quitar el requisito" }[fa.modo]}</div>
      {fa.modo === "actividad" && <>
        <input className="inp" aria-label="Nombre de la actividad" placeholder="Nombre de la actividad" value={fa.nombre} onChange={e => setFa(x => ({ ...x, nombre: e.target.value }))} style={{ marginBottom: 6 }} />
        <select className="inp" aria-label="De qué es" value={fa.ambito} onChange={e => setFa(x => ({ ...x, ambito: e.target.value }))} style={{ marginBottom: 6 }}>{Object.entries(AMBITOS_DE_ACTIVIDAD).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select>
        {fa.actividadId && <label className="text-xs" style={{ display: "flex", gap: 6, marginBottom: 6 }}><input type="checkbox" aria-label="Se sigue ofreciendo" checked={!!fa.activa} onChange={e => setFa(x => ({ ...x, activa: e.target.checked }))} />Se sigue ofreciendo en las pantallas</label>}
        {fa.actividadId && <>
          <div className="text-xs text-muted" style={{ marginBottom: 4 }}>Mínimo para que el sistema SUGIERA esta especialidad (no acredita ni autoriza nada):</div>
          <div style={{ display: "flex", gap: 6, marginBottom: 6 }}>
            {[["uDias", "Días distintos"], ["uHoras", "Horas"], ["uConf", "Jornadas confirmadas"], ["uMeses", "En cuántos meses"]].map(([k, l]) => <label key={k} className="text-xs text-muted" style={{ flex: 1 }}>{l}<input className="inp" type="number" min="1" aria-label={l} value={fa[k]} onChange={e => setFa(x => ({ ...x, [k]: e.target.value }))} /></label>)}
          </div>
        </>}
      </>}
      {fa.modo === "ligar" && (
        <select className="inp" aria-label="Actividad del catálogo" value={fa.actividadId} onChange={e => setFa(x => ({ ...x, actividadId: e.target.value }))} style={{ marginBottom: 6 }}>
          <option value="">Escoge la actividad del catálogo</option>
          {catalogo.actividades.map(a => <option key={a.id} value={a.id}>{a.nombre}</option>)}
        </select>
      )}
      {fa.modo === "requisito" && <>
        <select className="inp" aria-label="Clase de requisito" value={fa.clase} disabled={!!fa.requisitoId} onChange={e => setFa(x => ({ ...x, clase: e.target.value }))} style={{ marginBottom: 4 }}>{Object.entries(CLASES_DE_REQUISITO).map(([k, c]) => <option key={k} value={k}>{c.nombre}</option>)}</select>
        <div className="text-xs text-muted" style={{ marginBottom: 6 }}>{CLASES_DE_REQUISITO[fa.clase].dice}</div>
        <input className="inp" aria-label="Qué se pide" placeholder="Qué se pide" value={fa.descripcion} onChange={e => setFa(x => ({ ...x, descripcion: e.target.value }))} style={{ marginBottom: 6 }} />
        {fa.clase === "legal" && <>
          <input className="inp" aria-label="Norma" placeholder="Qué norma lo pide (nombre y artículo o numeral)" value={fa.norma} onChange={e => setFa(x => ({ ...x, norma: e.target.value }))} style={{ marginBottom: 6 }} />
          <label className="text-xs" style={{ display: "flex", gap: 6, marginBottom: 6 }}><input type="checkbox" aria-label="Aplicabilidad validada" checked={!!fa.validada} onChange={e => setFa(x => ({ ...x, validada: e.target.checked }))} />Ya se validó que esa norma aplica a esta actividad</label>
          {fa.validada && <input className="inp" aria-label="Quién lo validó" placeholder="Quién lo validó: persona competente en la materia (nombre y cargo)" value={fa.validadoPor} onChange={e => setFa(x => ({ ...x, validadoPor: e.target.value }))} style={{ marginBottom: 6 }} />}
        </>}
        <div style={{ display: "flex", gap: 6, marginBottom: 6 }}>
          <label className="text-xs text-muted" style={{ flex: 1 }}>Vigente desde (opcional)<input className="inp" type="date" aria-label="Vigente desde" value={fa.vigenteDesde || ""} onChange={e => setFa(x => ({ ...x, vigenteDesde: e.target.value }))} /></label>
          <label className="text-xs text-muted" style={{ flex: 1 }}>Vigente hasta (opcional)<input className="inp" type="date" aria-label="Vigente hasta" value={fa.vigenteHasta || ""} onChange={e => setFa(x => ({ ...x, vigenteHasta: e.target.value }))} /></label>
        </div>
        {fa.clase === "interno" && <label className="text-xs" style={{ display: "flex", gap: 6, marginBottom: 6 }}><input type="checkbox" aria-label="El rancho lo pide como obligatorio" checked={!!fa.obliga} onChange={e => setFa(x => ({ ...x, obliga: e.target.checked }))} />El rancho lo pide como obligatorio (no sólo recomendado)</label>}
      </>}
      {(fa.modo !== "actividad" || fa.actividadId) && (fa.modo !== "requisito" || fa.requisitoId) && <input className="inp" aria-label="Motivo" placeholder="Motivo" value={fa.motivo} onChange={e => setFa(x => ({ ...x, motivo: e.target.value }))} style={{ marginBottom: 6 }} />}
      <div style={{ display: "flex", gap: 6 }}>
        <button className="btn btn-outline btn-sm" style={{ flex: 1 }} onClick={() => { setFa(null); setDice(null); }}>Dejarlo como estaba</button>
        <button className="btn btn-accent btn-sm" style={{ flex: 1 }} onClick={aplicaAct}>Guardar</button>
      </div>
    </div>
  );
  const fechaBonita = (x) => fechaLarga(new Date(`${x}T12:00:00`));
  return (
    <div className="organizacion">
      <div className="top-bar">
        <button className="btn-ghost" onClick={onClose}>‹</button>
        <h2>Organización</h2>
      </div>
      <div className="section-pad">
        <div className="alert alert-blue org-aviso" style={{ marginBottom: 10 }}>{LO_QUE_NO_ES_EL_MAPA}</div>
        <div className="tabs-pill" style={{ padding: "0 0 12px" }}>
          {[["mapa", "El mapa"], ["gente", "La gente"], ["actividades", "Actividades"], ["historial", "Historial"]].map(([k, l]) => <button key={k} className={`tab-pill${tab === k ? " active" : ""}`} onClick={() => { setTab(k); setDice(null); setF(null); }}>{l}</button>)}
        </div>
        {(tab === "mapa" || tab === "gente") && (
          <div className="card" style={{ padding: 12 }}>
            <label className="text-xs text-muted">Ver cómo estaba el día<input className="inp" type="date" aria-label="Fecha de la organización" value={fecha} onChange={e => setFecha(e.target.value || hoy)} /></label>
            {fecha !== hoy && <div className="text-xs" style={{ marginTop: 6, color: "var(--gold)" }}>Estás viendo la organización del {fechaBonita(fecha)}, no la de hoy. <button className="btn-ghost" style={{ textDecoration: "underline" }} onClick={() => setFecha(hoy)}>Volver a hoy</button></div>}
          </div>
        )}
        {dice && <div className={`alert alert-${dice.ok ? "green" : "red"} org-dice`}>{dice.txt}</div>}
        <PorValidar data={data} tipos={Object.keys(OPERACION_DE).filter(t => OPERACION_DE[t] === OPERACION_ORG)} nota="Capturado en este aparato y todavía no llega a la base. Mientras la base no compruebe el permiso de la cuenta, no aparece en el mapa. Sube solo en cuanto haya señal." />

        {tab === "mapa" && <>
          {!hayAlgo && (
            <div className="card" style={{ padding: 12 }}>
              <div className="card-title">Todavía no hay organización capturada</div>
              <div className="text-sm text-muted">Se puede empezar con una estructura provisional —Dirección, Operaciones agrícolas generales, Operaciones agronómicas y el equipo de Riegos—, sin personas ni responsables, para después validarla; o dar de alta las unidades una por una.</div>
              {puede && <button className="btn btn-accent" style={{ marginTop: 10 }} onClick={() => guarda(estructuraProvisional({ ...ctx(), desde: hoy }))}>Crear la estructura provisional</button>}
            </div>
          )}
          {hayAlgo && org.unidades.length === 0 && <div className="card text-sm text-muted" style={{ padding: 12 }}>Ese día todavía no había ninguna unidad.</div>}
          {org.unidades.map(u => (
            <div key={u.id} className="card org-unidad" style={{ padding: 12, marginLeft: Math.min(u.nivel, 4) * 14 }}>
              <div className="flex-b" style={{ gap: 8, cursor: "pointer" }} onClick={() => { setAbierta(abierta === u.id ? null : u.id); setF(null); setDice(null); }}>
                <div className="text-sm"><b>{u.nombre}</b></div>
                <div style={{ display: "flex", gap: 4, flexWrap: "wrap", justifyContent: "flex-end" }}><span className="badge">{CLASES_DE_UNIDAD[u.clase]}</span>{u.provisional && <span className="badge badge-gold">Por validar</span>}</div>
              </div>
              <div className="text-xs" style={{ marginTop: 3, color: u.responsable ? undefined : "var(--gold)" }}>{u.responsable ? `Responde: ${u.responsable.nombre}${u.responsable.provisional ? " (por confirmar)" : ""}` : "Sin responsable"}{u.huerfana ? " · falta decir de quién depende" : ""}</div>
              <div className="text-xs text-muted">{u.miembros.length}{enPlural(" persona(s)", u.miembros.length)}{u.apoyos.length ? ` · ${u.apoyos.length} de apoyo` : ""}</div>
              {abierta === u.id && (
                <div style={{ marginTop: 8, borderTop: "1px solid var(--border-soft)", paddingTop: 8 }}>
                  {u.miembros.map(m => <div key={m.personaId} className="flex-b text-sm" style={{ padding: "3px 0", gap: 8 }}><span>{m.nombre} <span className="text-xs text-muted">· desde {fechaDicha(m.desde)}</span></span>{puede && fecha === hoy && <button className="btn-ghost text-xs" onClick={() => abre("sale", { personaId: m.personaId, unidadId: u.id })}>Sacar</button>}</div>)}
                  {u.apoyos.map(a => <div key={a.evento} className="text-sm" style={{ padding: "3px 0" }}>{a.nombre} <span className="text-xs text-muted">· de apoyo hasta el {fechaDicha(a.hasta)}: {a.motivo}</span></div>)}
                  {u.miembros.length === 0 && u.apoyos.length === 0 && <div className="text-xs text-muted">Nadie adscrito a esta unidad.</div>}
                  {puede && fecha === hoy && (
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 8 }}>
                      <button className="btn btn-outline btn-sm" onClick={() => abre("responsable", { unidadId: u.id, personaId: u.responsable?.personaId || "", provisional: !u.responsable })}>{u.responsable ? (u.responsable.provisional ? "Confirmar o cambiar responsable" : "Cambiar responsable") : "Nombrar responsable"}</button>
                      {u.responsable && <button className="btn btn-outline btn-sm" onClick={() => abre("sin-responsable", { unidadId: u.id })}>Dejar sin responsable</button>}
                      <button className="btn btn-outline btn-sm" onClick={() => abre("persona", { unidadId: u.id })}>Agregar persona</button>
                      <button className="btn btn-outline btn-sm" onClick={() => abre("apoyo", { unidadId: u.id })}>Apoyo temporal</button>
                      <button className="btn btn-outline btn-sm" onClick={() => abre("unidad", { dependeDe: u.id })}>Equipo dentro</button>
                      <button className="btn btn-outline btn-sm" onClick={() => abre("cambiar", { unidadId: u.id, nombre: u.nombre, dependeDe: u.dependeDe || "" })}>Cambiar</button>
                      {u.provisional && <button className="btn btn-outline btn-sm" onClick={() => abre("validar", { unidadId: u.id })}>Dar por validada</button>}
                      <button className="btn btn-outline btn-sm" onClick={() => abre("cerrar", { unidadId: u.id })}>Cerrar</button>
                    </div>
                  )}
                  {puede && fecha !== hoy && <div className="text-xs text-muted" style={{ marginTop: 6 }}>Los cambios se capturan viendo el día de hoy (cada cambio lleva su propia fecha «desde»).</div>}
                  {f && (f.unidadId === u.id || (f.modo === "unidad" && f.dependeDe === u.id)) && formulario}
                  <div className="text-xs text-muted" style={{ marginTop: 8, fontWeight: 700 }}>Lo que ha pasado con esta unidad</div>
                  {historialDeOrg(eventos, { unidadId: u.id }).slice(0, 6).map(h => <div key={h.evento} className="text-xs" style={{ padding: "2px 0", textDecoration: h.cancelado ? "line-through" : undefined }}>{h.vale} · {h.dice}{h.motivo ? ` — «${h.motivo}»` : ""}</div>)}<YMas n={historialDeOrg(eventos, { unidadId: u.id }).length} de={6} />
                </div>
              )}
            </div>
          ))}
          {puede && fecha === hoy && hayAlgo && <button className="btn btn-outline" style={{ marginTop: 6 }} onClick={() => { setAbierta(null); abre("unidad"); }}>Nueva área o equipo</button>}
          {f && f.modo === "unidad" && !abierta && formulario}
          {!puede && <div className="text-xs text-muted org-sin-permiso" style={{ marginTop: 8 }}>Tu cuenta puede ver la organización, pero no capturarla. Ese permiso («{OPERACIONES[OPERACION_ORG]}») se otorga cuenta por cuenta en Arranque → Cuentas, y no viene con ningún perfil.</div>}
          {org.avisos.length > 0 && (
            <div className="card" style={{ padding: 12, marginTop: 10 }}>
              <div className="card-title" style={{ color: "var(--gold)" }}>Lo que falta decir ({org.avisos.length})</div>
              {org.avisos.map((a, i) => <div key={i} className="text-sm" style={{ padding: "3px 0" }}>{a.dice}</div>)}
              <div className="text-xs text-muted" style={{ marginTop: 4 }}>No se le supone responsable a ninguna: se queda así hasta que alguien lo diga.</div>
            </div>
          )}
        </>}

        {tab === "gente" && <>
          <div className="card" style={{ padding: 12 }}>
            <div className="text-sm">{gente.length}{enPlural(" persona(s) en el catálogo · ", gente.length)}<b>{org.sinEquipo.length}</b> sin equipo.</div>
            <div className="text-xs text-muted" style={{ marginTop: 4 }}>A nadie se le pone equipo ni superior solo: se captura en el mapa, persona por persona.</div>
          </div>
          {gente.map(g => { const d = org.dePersona(g.id), s = superiorDe(org, g.id); return (
            <div key={g.id} className="card org-persona" style={{ padding: 12 }}>
              <div className="text-sm"><b>{g.nombre}</b></div>
              <div className="text-xs" style={{ marginTop: 2, color: d.equipo ? undefined : "var(--gold)" }}>{d.equipo ? `Equipo: ${d.equipo.nombre} (desde ${fechaDicha(d.equipo.desde)})` : "Sin equipo"}</div>
              {d.respondePor.length > 0 && <div className="text-xs">Responde por: {d.respondePor.map(u => `${u.nombre}${u.provisional ? " (por confirmar)" : ""}`).join(", ")}</div>}
              {d.apoya.length > 0 && <div className="text-xs">Apoya a: {d.apoya.map(a => `${a.nombre} hasta el ${fechaDicha(a.hasta)}`).join(", ")}</div>}
              <div className="text-xs text-muted">Depende de: {s.dice}</div>
            </div>
          ); })}
        </>}

        {tab === "actividades" && <>
          <div className="card org-cat-aviso" style={{ padding: 12 }}>
            <div className="text-sm">Una sola lista de actividades para todas las pantallas. De arranque sólo trae las que ya se ofrecían; lo demás lo agrega una persona.</div>
            <div className="text-xs text-muted" style={{ marginTop: 4 }}>Los requisitos son informativos por ahora: <b>todavía no impiden ninguna asignación</b>. Un requisito legal no cuenta hasta que alguien documente qué norma lo pide y valide que aplica; la app no decide qué es de ley.</div>
          </div>
          {sinLigar.length > 0 && (
            <div className="card org-por-ligar" style={{ padding: 12 }}>
              <div className="card-title" style={{ color: "var(--gold)" }}>Por ligar ({sinLigar.length})</div>
              <div className="text-xs text-muted" style={{ marginBottom: 4 }}>Así se escribió en los registros y no está en el catálogo. No se adivina: di a qué actividad corresponde, o dala de alta.</div>
              {sinLigar.map(x => (
                <div key={x.clave} className="flex-b" style={{ gap: 8, padding: "4px 0" }}>
                  <div className="text-sm">«{x.escrito}» <span className="text-xs text-muted">· {x.veces} vez(ces) · {x.donde.join(", ")}</span></div>
                  {puede && <div style={{ display: "flex", gap: 4 }}><button className="btn-ghost text-xs" style={{ textDecoration: "underline" }} onClick={() => { setDice(null); setFa({ modo: "ligar", escrito: x.escrito, actividadId: "", motivo: "" }); }}>Es una que ya está</button><button className="btn-ghost text-xs" style={{ textDecoration: "underline" }} onClick={() => { setDice(null); setFa({ modo: "actividad", nombre: x.escrito, ambito: "campo", activa: true, motivo: "" }); }}>Es nueva</button></div>}
                </div>
              ))}
            </div>
          )}
          {fa && (fa.modo === "ligar" || (fa.modo === "actividad" && !fa.actividadId)) && formAct}
          {Object.entries(AMBITOS_DE_ACTIVIDAD).map(([amb, nombreAmb]) => { const suyas = catalogo.actividades.filter(a => a.ambito === amb); return suyas.length === 0 ? null : (
            <div key={amb} className="card" style={{ padding: 12 }}>
              <div className="card-title">{nombreAmb}</div>
              {suyas.map(a => (
                <div key={a.id} className="org-actividad" style={{ borderTop: "1px solid var(--border-soft)", padding: "8px 0" }}>
                  <div className="flex-b" style={{ gap: 8, cursor: "pointer" }} onClick={() => { setActAbierta(actAbierta === a.id ? null : a.id); setFa(null); setDice(null); }}>
                    <div className="text-sm" style={{ textDecoration: a.activa ? undefined : "line-through" }}><b>{a.nombre}</b></div>
                    <div style={{ display: "flex", gap: 4, flexWrap: "wrap", justifyContent: "flex-end" }}>{!a.activa && <span className="badge">Ya no se ofrece</span>}{a.requisitos.length === 0 ? <span className="text-xs text-muted">Sin requisitos</span> : a.requisitos.map(r => <span key={r.id} className={`badge${r.clase === "legal" && r.aplicabilidad !== "validada" ? " badge-gold" : ""}`}>{CLASES_DE_REQUISITO[r.clase].nombre}</span>)}</div>
                  </div>
                  {actAbierta === a.id && (
                    <div style={{ marginTop: 6 }}>
                      <div className="text-xs text-muted">Para sugerir la especialidad: {a.umbral.dias} días distintos y {a.umbral.horas} horas en {a.umbral.meses} meses, con {a.umbral.confirmadas}{enPlural(" jornada(s) confirmada(s)", a.umbral.confirmadas)}{a.umbralPropio ? "" : " (provisional)"}. Sugerir no es acreditar ni autorizar.</div>
                      {catalogo.equivalencias.filter(q => q.actividadId === a.id).length > 0 && <div className="text-xs text-muted">También se escribe: {catalogo.equivalencias.filter(q => q.actividadId === a.id).map(q => `«${q.escrito}»`).join(", ")}</div>}
                      {a.requisitos.map(r => (
                        <div key={r.id} className="org-requisito" style={{ padding: "4px 0" }}>
                          <div className="text-sm">{r.descripcion}</div>
                          <div className="text-xs text-muted">{CLASES_DE_REQUISITO[r.clase].nombre} · {r.estado}{r.norma ? ` · ${r.norma}` : ""}{r.validadoPor ? ` · validó: ${r.validadoPor}${r.validadoEl ? ` el ${fechaDicha(r.validadoEl)}` : ""}` : ""}{r.vigenteDesde || r.vigenteHasta ? ` · vigencia: ${fechaDicha(r.vigenteDesde) || "…"} a ${fechaDicha(r.vigenteHasta) || "sin fecha de término"}` : ""}</div>
                          {puede && <div style={{ display: "flex", gap: 8 }}><button className="btn-ghost text-xs" style={{ textDecoration: "underline" }} onClick={() => { setDice(null); setFa({ modo: "requisito", requisitoId: r.id, actividadId: a.id, clase: r.clase, descripcion: r.descripcion, norma: r.norma, validada: r.aplicabilidad === "validada", validadoPor: r.validadoPor, vigenteDesde: r.vigenteDesde, vigenteHasta: r.vigenteHasta, obliga: r.obliga, motivo: "" }); }}>Cambiar</button><button className="btn-ghost text-xs" style={{ textDecoration: "underline" }} onClick={() => { setDice(null); setFa({ modo: "quitar-requisito", requisitoId: r.id, actividadId: a.id, motivo: "" }); }}>Quitar</button></div>}
                        </div>
                      ))}
                      {puede && (
                        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 6 }}>
                          <button className="btn btn-outline btn-sm" onClick={() => { setDice(null); setFa({ modo: "requisito", actividadId: a.id, clase: "experiencia", descripcion: "", norma: "", validada: false, validadoPor: "", obliga: false, motivo: "" }); }}>Agregar requisito</button>
                          <button className="btn btn-outline btn-sm" onClick={() => { setDice(null); setFa({ modo: "actividad", actividadId: a.id, nombre: a.nombre, ambito: a.ambito, activa: a.activa, uDias: a.umbral.dias, uHoras: a.umbral.horas, uConf: a.umbral.confirmadas, uMeses: a.umbral.meses, motivo: "" }); }}>Cambiar</button>
                        </div>
                      )}
                      {fa && fa.actividadId === a.id && fa.modo !== "ligar" && formAct}
                    </div>
                  )}
                </div>
              ))}
            </div>
          ); })}
          {puede && <button className="btn btn-outline" style={{ marginTop: 6 }} onClick={() => { setActAbierta(null); setDice(null); setFa({ modo: "actividad", nombre: "", ambito: "campo", activa: true, motivo: "" }); }}>Nueva actividad</button>}
          {!puede && <div className="text-xs text-muted" style={{ marginTop: 8 }}>Tu cuenta puede ver el catálogo, pero no cambiarlo.</div>}
        </>}

        {tab === "historial" && (
          <div className="card" style={{ padding: 12 }}>
            <div className="card-title">Todo lo que se ha registrado</div>
            {historialDeOrg(eventos).length === 0 && <div className="text-sm text-muted">Todavía nada.</div>}
            {historialDeOrg(eventos).map(h => (
              <div key={h.evento} className="org-hecho" style={{ borderTop: "1px solid var(--border-soft)", padding: "8px 0" }}>
                <div className="text-sm" style={{ textDecoration: h.cancelado ? "line-through" : undefined }}>{h.dice}</div>
                <div className="text-xs text-muted">Vale desde el {fechaDicha(h.vale)} · lo registró {h.quien || "alguien"} el {fechaDicha(h.registrado)}{h.retroactivo ? " · se capturó después de la fecha en que vale" : ""}{h.motivo ? ` — «${h.motivo}»` : ""}</div>
                {h.validacion === "pendiente" && <div className="text-xs" style={{ color: "var(--gold)" }}>Por validar: todavía no llega a la base, así que aún no cuenta.</div>}
                {h.validacion === "rechazado" && <div className="text-xs" style={{ color: "var(--red)" }}>Rechazado por la base: la cuenta que lo subió no tenía el permiso. No cuenta.</div>}
                {h.cancelado ? <div className="text-xs" style={{ color: "var(--gold)" }}>Tachado por {h.cancelado.por}: «{h.cancelado.motivo}»</div> : puede && <button className="btn-ghost text-xs" style={{ textDecoration: "underline" }} onClick={() => error(h)}>Fue un error</button>}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default Organizacion;

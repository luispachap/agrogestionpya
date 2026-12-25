// CHECAR: el checador, las credenciales y la aprobación de lo que capturan los externos (docs/reglas/trabajo.md).
import { pedirTexto, preguntar } from "../avisar.js";
import { useState, useEffect, useRef } from "react";
import { ajusteVigente } from "../cuadrillas.js";
import { fmt, fechaLocal, fechaDicha, enPlural } from "../calculos";
import { ranchosEnUso, esLaNave } from "../facilidad.js";
import { nombreDeModalidad, today, quienesChecan, horaCorta, quienDe, tocaAlChecar, LectorQR, TocaHoy, LOGO_AGRO, nombreDeCategoria, DibujoQR } from "../piezas.jsx";
import { Ic } from "../icons.jsx";
import { NAVE, quienEsPorQR, quienEsPorPin, marcar, resumenDelDia as resumenDeAsistencia, emitirCredencial, textoDeCredencial } from "../checador.js";

export function AprobacionExternos({ data, upd, onBack, session }) {
  const pendientes = (data.actividades || [])
    .filter(a => a.estado === "pendiente_aprobacion")
    .sort((a, b) => b.fecha.localeCompare(a.fecha));
  const [tab, setTab] = useState("pendientes");
  const revisados = (data.actividades || [])
    .filter(a => a.estado === "aprobado" || a.estado === "rechazado")
    .filter(a => a.registradoPor?.tipo === "externo")
    .sort((a, b) => b.fecha.localeCompare(a.fecha))
    .slice(0, 30);

  // Aprobar es decir «esto se paga»: queda con quién lo decidió y cuándo. Rechazar pide el porqué (el externo lo ve).
  const revisa = () => ({ revisadoPor: session?.nombre || "", revisadoPorId: session?.id || "", revisadoEn: new Date().toISOString() });
  const aprobar = a => upd("actividades", { ...a, estado: "aprobado", ...revisa() });
  const rechazar = async a => { const motivo = ((await pedirTexto("¿Por qué se rechaza? Queda escrito con tu nombre.")) || "").trim(); if (!motivo) return; upd("actividades", { ...a, estado: "rechazado", motivoRechazo: motivo, ...revisa() }); };

  const renderAct = (a, showActions) => {
    const p = data.parcelas.find(x => x.id === a.parcelaId);
    const ext = (data.externos || []).find(e => e.id === a.registradoPor?.id);
    return (
      <div key={a.id} className="card" style={{ marginBottom: 10, padding: "12px 14px" }}>
        <div className="flex-b mb-1">
          <span style={{ fontWeight: 600, fontSize: 15 }}>{a.tipo}</span>
          {!showActions && (
            a.estado === "aprobado"
              ? <span style={{ fontSize: 12, background: "rgba(100,200,80,.15)", color: "var(--safe)", borderRadius: 6, padding: "2px 8px" }}><Ic e="✅" /> Aprobado</span>
              : <span style={{ fontSize: 12, background: "rgba(220,50,50,.12)", color: "var(--red)", borderRadius: 6, padding: "2px 8px" }}><Ic e="❌" /> Rechazado</span>
          )}
        </div>
        <div className="text-sm text-muted">{ext?.nombre || a.registradoPor?.nombre || "Externo"} · {p?.nombre || "Parcela"} · {fechaDicha(a.fecha)}</div>
        <div className="text-sm" style={{ marginTop: 4 }}>
          Pago: <b>{nombreDeModalidad(a.modalidadPago)}</b> · MO: <b>${(a.costoMO || 0).toLocaleString("es-MX")}</b> · Total: <b>${(a.costoTotal || 0).toLocaleString("es-MX")}</b>
        </div>
        {showActions && a.modalidadPago === "jornal" && (() => { const base = Number(ext?.sueldo_dia) || Number(ajusteVigente(data.eventos || [], "tarifa_externo_dia").valor) || 0; const pide = Number(a.externo_tarifa ?? a.costoMO) || 0;
          return !base ? <div className="text-xs text-muted" style={{ marginTop: 4 }}>El rancho no tiene un pago base para externos: no hay con qué compararlo.</div>
            : pide !== base ? <div className="text-xs" style={{ marginTop: 4, color: "var(--gold)" }}>Lo de siempre es {fmt(base)} por día; aquí se pide {fmt(pide)} ({pide > base ? "+" : "−"}{fmt(Math.abs(pide - base))}). Revisa que sea un caso acordado.</div> : null; })()}
        {!showActions && a.revisadoPor && <div className="text-xs text-muted" style={{ marginTop: 4 }}>{a.estado === "aprobado" ? "Lo aprobó" : "Lo rechazó"} {a.revisadoPor}{a.motivoRechazo ? `: «${a.motivoRechazo}»` : ""}</div>}
        {a.observaciones ? <div className="text-sm text-muted" style={{ fontStyle: "italic", marginTop: 2 }}>{a.observaciones}</div> : null}
        {showActions && (
          <div className="flex-b mt-2" style={{ gap: 8 }}>
            <button className="btn btn-accent" style={{ flex: 1, fontSize: 13 }} onClick={() => aprobar(a)}><Ic e="✅" /> Aprobar</button>
            <button className="btn btn-outline" style={{ flex: 1, fontSize: 13, color: "var(--red)", borderColor: "var(--red)" }} onClick={() => rechazar(a)}><Ic e="❌" /> Rechazar</button>
          </div>
        )}
      </div>
    );
  };

  return (
    <div>
      <div className="top-bar">
        <button className="btn-ghost" onClick={onBack}>← Volver</button>
        <h2 style={{ flex: 1 }}>Aprobación de Externos</h2>
      </div>
      <div className="section-pad">
        <div className="tabs-pill" style={{ padding: "0 0 12px" }}>
          <button className={`tab-pill${tab === "pendientes" ? " active" : ""}`} onClick={() => setTab("pendientes")}>
            Pendientes {pendientes.length > 0 && <span className="badge badge-gold" style={{ marginLeft: 4 }}>{pendientes.length}</span>}
          </button>
          <button className={`tab-pill${tab === "revisados" ? " active" : ""}`} onClick={() => setTab("revisados")}>Revisados</button>
        </div>
        {tab === "pendientes" && (
          pendientes.length === 0
            ? <div className="text-center text-muted" style={{ padding: 40 }}>No hay registros pendientes.</div>
            : pendientes.map(a => renderAct(a, true))
        )}
        {tab === "revisados" && (
          revisados.length === 0
            ? <div className="text-center text-muted" style={{ padding: 40 }}>Ningún registro revisado aún.</div>
            : revisados.map(a => renderAct(a, false))
        )}
      </div>
    </div>
  );
}

export function Checador({ data, add, session, onNav, onIr, onClose, listo = true, cerrado = null, onCerrar, onAbrir }) {
  // En la lista del día salen los trabajadores, y los encargados sólo si ya checaron hoy: para ellos el checador no es obligatorio.
  const trabajadores = (data.trabajadores || []).concat((data.encargados || []).filter(e => (data.eventos || []).some(x => x.tipo === "marca" && x.fecha === today() && x.datos?.trabajadorId === e.id)));
  const [lugarId, setLugarId] = useState("nave");
  const [pin, setPin] = useState("");
  const [aviso, setAviso] = useState(null);     // { tono, titulo, linea }
  const limpiar = useRef(null);
  const eventosRef = useRef(data.eventos || []); eventosRef.current = data.eventos || [];
  const lugar = lugarId === "nave" ? NAVE : (() => { const r = (data.ranchos || []).find(x => x.id === lugarId); return { tipo: "rancho", id: lugarId, nombre: r?.nombre || "Rancho" }; })();
  const decir = (a) => { setAviso(a); clearTimeout(limpiar.current); limpiar.current = setTimeout(() => setAviso(null), a.toca ? 12000 : 4500); };
  useEffect(() => () => clearTimeout(limpiar.current), []);

  const registrar = (quienEs) => {
    if (!quienEs.ok) { decir({ tono: "mal", titulo: "No se registró", linea: quienEs.dice }); return; }
    const ahora = new Date();
    if (!listo) { decir({ tono: "aviso", titulo: "Un momento", linea: "Todavía se están cargando las marcas de este aparato." }); return; }
    const r = marcar({ eventos: eventosRef.current, trabajador: quienEs.trabajador, via: quienEs.via, ahora: ahora.toISOString(), fecha: fechaLocal(ahora), quien: quienDe(session), lugar, ventanaMin: ajusteVigente(eventosRef.current, "ventana_repetida_min").valor });
    if (!r.ok) { decir({ tono: r.repetida ? "aviso" : "mal", titulo: quienEs.trabajador.nombre, linea: r.dice }); return; }
    const guardado = add("eventos", r.evento);
    eventosRef.current = [...eventosRef.current, guardado];   // la siguiente lectura ya la ve, aunque React no haya pintado
    // Al entrar se le dice a qué va según el plan. Sólo informa: checar no da por hecho lo planeado.
    const toca = r.sentido === "entrada" ? tocaAlChecar(data, quienEs.trabajador.id, fechaLocal(ahora)) : null;
    decir({ tono: r.sentido, titulo: quienEs.trabajador.nombre, linea: `${r.sentido === "entrada" ? "ENTRADA" : "SALIDA"} · ${horaCorta(r.evento.cuando)}${lugar.tipo !== "nave" ? ` · ${lugar.nombre}` : ""}`, toca });
  };
  const conPin = () => { if (pin) { registrar(quienEsPorPin(pin, quienesChecan(data))); setPin(""); } };
  const hoy = today();
  const r = resumenDeAsistencia(data.eventos, trabajadores, { fecha: hoy, hoy, ahora: new Date().toISOString() });
  // Sin PIN y sin credencial NO se puede checar: decir «checan con PIN» a quien no lo tiene mandaba a un callejón (4 dic).
  const sinNada = trabajadores.filter(t => t.activo !== false && !t._porBaja && !t.credencial?.codigo && String(t.pin ?? "").trim() === "").length;
  const sinCredencial = trabajadores.filter(t => t.activo !== false && !t._porBaja && !t.credencial?.codigo).length - sinNada;
  const [candado, setCandado] = useState(null);     // null · "cerrar" · "abrir"
  const [clave, setClave] = useState("");
  const [diceCandado, setDiceCandado] = useState("");
  const conCandado = () => {
    if (candado === "cerrar") { const d = onCerrar(clave); if (d) { setDiceCandado(d); return; } }
    else if (!onAbrir(clave)) { setDiceCandado("Esa no es la clave."); setClave(""); return; }
    setCandado(null); setClave(""); setDiceCandado("");
  };

  return (
    <div>
      <div className="top-bar">
        {!cerrado && <button className="btn-ghost" onClick={onClose}>‹</button>}
        <h2 style={{ flex: 1 }}>Checador</h2>
        {cerrado
          ? <button className="btn btn-outline btn-sm" onClick={() => { setCandado("abrir"); setClave(""); setDiceCandado(""); }}><Ic e="🔒" /> Abrir</button>
          : <>
            <button className="btn btn-outline btn-sm" onClick={() => { setCandado("cerrar"); setClave(""); setDiceCandado(""); }}><Ic e="🔒" /> Dejar cerrada</button>
            <button className="btn btn-outline btn-sm" onClick={() => onNav("jornadas")}>Ver el día</button>
          </>}
      </div>
      {candado && (
        <div className="modal-overlay" onClick={e => { if (e.target === e.currentTarget) setCandado(null); }}>
          <div className="modal-sheet">
            <div className="card-title">{candado === "cerrar" ? "Dejar la tableta cerrada en el checador" : "Abrir la tableta"}</div>
            <div className="text-sm text-muted" style={{ marginBottom: 12 }}>
              {candado === "cerrar"
                ? "Desde aquí sólo se podrá checar: sin menú, sin regresar, y sigue así aunque se apague. Para abrirla hará falta la clave que pongas ahora. Apúntala: si se olvida, hay que cerrar la sesión de este aparato y volver a entrar."
                : `La cerró ${cerrado?.por || "alguien"}. Escribe la clave que puso.`}
            </div>
            <input className="inp" type="password" inputMode="numeric" autoComplete="off" placeholder="Clave de 4 a 8 números" aria-label="Clave del checador" value={clave} onChange={e => setClave(e.target.value.replace(/\D/g, "").slice(0, 8))} style={{ marginBottom: 10 }} />
            {diceCandado && <div className="text-sm" style={{ color: "var(--red)", marginBottom: 10 }}>{diceCandado}</div>}
            <div style={{ display: "flex", gap: 8 }}>
              <button className="btn btn-outline" style={{ flex: 1 }} onClick={() => setCandado(null)}>No</button>
              <button className="btn btn-accent" style={{ flex: 1 }} disabled={clave.length < 4} onClick={conCandado}>{candado === "cerrar" ? "Cerrar" : "Abrir"}</button>
            </div>
          </div>
        </div>
      )}
      <div className="section-pad">
        <div className="chk-lugar">
          <span className="text-sm text-muted">Estás registrando en</span>
          <select className="inp" value={lugarId} disabled={!!cerrado} onChange={e => setLugarId(e.target.value)} aria-label="Dónde se registra">
            <option value="nave">La nave</option>
            {ranchosEnUso(data.ranchos, data.parcelas).filter(x => !esLaNave(x, data.parcelas)).map(x => <option key={x.id} value={x.id}>Llegó directo a: {x.nombre}</option>)}
          </select>
        </div>
        {lugar.tipo !== "nave" && <div className="text-xs" style={{ color: "var(--gold)", margin: "-4px 2px 10px" }}>Llegada directa a campo: queda registrado que la autorizó {session.nombre}.</div>}

        <LectorQR onLeer={(texto) => registrar(quienEsPorQR(texto, quienesChecan(data)))} pausado={false} />

        <div className={`chk-aviso ${aviso ? aviso.tono : "espera"}`} role="status" aria-live="polite">
          {aviso ? <><div className="chk-aviso-t">{aviso.titulo}</div><div className="chk-aviso-l">{aviso.linea}</div><TocaHoy toca={aviso.toca} data={data} /></>
            : <><div className="chk-aviso-t">Acerca tu credencial</div><div className="chk-aviso-l">o escribe tu PIN</div></>}
        </div>

        <div className="chk-pin">
          <div className="chk-pin-caja" aria-label="PIN">{pin ? "•".repeat(pin.length) : <span className="text-muted">PIN</span>}</div>
          <div className="chk-teclas">
            {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map(n => <button key={n} onClick={() => setPin(p => (p + n).slice(0, 8))}>{n}</button>)}
            <button className="sec" onClick={() => setPin(p => p.slice(0, -1))}>Borrar</button>
            <button onClick={() => setPin(p => (p + "0").slice(0, 8))}>0</button>
            <button className="ok" onClick={conPin} disabled={pin.length < 4}>Checar</button>
          </div>
        </div>

        <div className="stat-row chk-tres" style={{ marginTop: 14 }}>
          <div className="stat-card"><div className="stat-label">Adentro</div><div className="stat-val">{r.adentro.length}</div></div>
          <div className="stat-card"><div className="stat-label">Ya salieron</div><div className="stat-val">{r.salieron.length}</div></div>
          <div className="stat-card"><div className="stat-label">Sin llegar</div><div className="stat-val">{r.sinLlegar.length}</div></div>
        </div>
        {sinNada > 0 && <div className="text-xs" role="note" aria-label="Quiénes no pueden checar todavía" style={{ marginTop: 8, color: "var(--gold)" }}>{sinNada === 1 ? "1 persona no tiene" : `${sinNada} personas no tienen`} PIN ni credencial: todavía no {sinNada === 1 ? "puede" : "pueden"} checar. Mientras, su día se registra en El día → «Por cortes».
          {!cerrado && session.role === "admin" && onIr ? <button className="acc-link" style={{ marginLeft: 4 }} onClick={() => onIr("arranque", { tab: "falta" })}>Ponerles PIN</button> : " El PIN se los pone un administrador (Arranque → «Qué falta»)."}</div>}
        {sinCredencial > 0 && <div className="text-xs text-muted" style={{ marginTop: 8 }}>{sinCredencial}{enPlural(" trabajador(es) todavía no tiene(n) credencial: checa(n) con PIN.", sinCredencial)}</div>}
      </div>
    </div>
  );
}

// Una credencial por trabajador, con su QR, para imprimir y enmicar.
export function Credenciales({ data, upd, session, onClose }) {
  const activos = (data.trabajadores || []).map(t => ({ ...t, _sec: "trabajadores" })).concat((data.encargados || []).map(t => ({ ...t, _sec: "encargados" }))).filter(t => t.activo !== false).sort((a, b) => (a.nombre || "").localeCompare(b.nombre || ""));
  const con = activos.filter(t => t.credencial?.codigo), sin = activos.filter(t => !t.credencial?.codigo && t._sec === "trabajadores");   // a un encargado se le emite una por una: para él es opcional
  const [sel, setSel] = useState({});       // a quién imprimir; vacío = a todos los que tienen
  // Emitir cambia la ficha de la persona, y eso es de la administración (Luis, 24 nov). El encargado las ve y las imprime.
  const puedeEmitir = session?.role === "admin";
  const emitir = ({ _sec, ...t }) => upd(_sec, emitirCredencial(t, { cuando: new Date().toISOString(), quien: quienDe(session) }));
  const emitirFaltantes = () => sin.forEach(emitir);
  const otra = async (t) => { if ((await preguntar(`Se va a emitir OTRA credencial para ${t.nombre}. La que trae ahora deja de servir en cuanto este aparato y el checador sincronicen. ¿Seguro?`))) emitir(t); };
  const elegidos = con.filter(t => sel[t.id]);
  const aImprimir = elegidos.length ? elegidos : con;
  return (
    <div>
      <div className="top-bar"><button className="btn-ghost" onClick={onClose}>‹</button><h2>Credenciales</h2></div>
      <div className="section-pad">
        <div className="card">
          <div className="text-sm text-muted" style={{ marginBottom: 10 }}>Cada credencial trae un código propio. No lleva el PIN, el sueldo ni ningún dato de la persona: si se pierde, se emite otra y la vieja deja de servir.</div>
          {activos.length === 0 && <div className="text-sm">Todavía no hay trabajadores dados de alta. Se dan de alta en Equipo.</div>}
          {sin.length > 0 && puedeEmitir && <button className="btn btn-accent" style={{ width: "100%", marginBottom: 10 }} onClick={emitirFaltantes}>Emitir credencial a los {sin.length} que no tienen</button>}
          {sin.length > 0 && !puedeEmitir && <div className="text-sm cred-quien-emite" style={{ marginBottom: 10 }}>{sin.length} {sin.length === 1 ? "persona no tiene" : "personas no tienen"} credencial todavía. Las emite un administrador; aquí se ven y se imprimen.</div>}
          {con.length > 0 && <button className="btn btn-outline" style={{ width: "100%" }} onClick={() => window.print()}><Ic e="🖨️" /> Imprimir {elegidos.length ? `las ${elegidos.length} marcadas` : `las ${con.length}`}</button>}
        </div>
        {activos.length > 0 && (
          <div className="card">
            {activos.map(t => (
              <div key={t.id} className="mn-fila" style={{ borderTop: "1px solid var(--border-soft)", padding: "8px 0" }}>
                <label style={{ flex: 1, display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
                  <input type="checkbox" disabled={!t.credencial?.codigo} checked={!!sel[t.id]} onChange={e => setSel(x => ({ ...x, [t.id]: e.target.checked }))} />
                  <span className="mn-tx"><span className="mn-n">{t.nombre}</span>
                    <span className="mn-s">{t.credencial?.codigo ? `Emitida el ${fechaDicha(t.credencial.emitida)}${(t.credencialesAnteriores || []).length ? ` · van ${(t.credencialesAnteriores || []).length + 1}` : ""}` : String(t.pin ?? "").trim() ? "Sin credencial: checa con PIN" : "Sin credencial ni PIN: todavía no puede checar"}</span></span>
                </label>
                {puedeEmitir && <button className="btn btn-outline btn-sm" onClick={() => (t.credencial?.codigo ? otra(t) : emitir(t))}>{t.credencial?.codigo ? "Emitir otra" : "Emitir"}</button>}
              </div>
            ))}
          </div>
        )}
        <div className="printable cred-hoja">
          {aImprimir.map(t => (
            <div key={t.id} className="cred">
              <img src={LOGO_AGRO} alt="" />
              <div className="cred-emp">AGROSELECTOS P&A</div>
              <DibujoQR texto={textoDeCredencial(t)} />
              <div className="cred-nom">{t.nombre}</div>
              {t.categoria && <div className="cred-cat">{nombreDeCategoria(t.categoria)}</div>}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

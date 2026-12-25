// La pantalla «EncargadoPersonal» y lo que sólo ella usa. Salió de App.jsx TAL CUAL (etapa 3 de docs/PARTIR-APP.md): se baja hasta
// que se abre (src/perezosa.jsx). Lo que comparte con otras pantallas lo trae de ../piezas.jsx.
import { avisar } from "../avisar.js";
import { unico, fechaDicha, periodoCorto, fechaCompleta, cuantos } from "../calculos.js";
import { useState, useEffect, useMemo } from "react";
import { createPortal } from "react-dom";
import { pagareDe, inicioDelPagare } from "../pagare.js";
import { LLAVES } from "../supabase.js";
import { revisarAlta } from "../acceso.js";
import { MEDIOS_DE_PAGO, abonar } from "../pagos.js";
import { solicitarPrestamo, autorizarPrestamo, rechazarPrestamo, entregarPrestamo, saldoInicialDePrestamo, corregirSaldoInicial } from "../prestamos.js";
import { Ic } from "../icons.jsx";
import { prestamosDeListas } from "../listaNomina.js";
import { fmt, estaCancelado } from "../calculos";
import { LOGO_AGROSELECTOS, today, estiloCancelado, SelloCancelado, BotonCancelar, nombreEjecutorAct, Foto, quienDe, puedeOp, seOfrece, revisaFicha, EditorRegistro, YMas } from "../piezas.jsx";
import { lugarDeActividad } from "../acomodoRaya.js";
import { quienLoHizo, loHecho } from "../porPersona.js";
import { catalogoDeClaves } from "../claves.js";

// EL PAGARÉ DE UN PRÉSTAMO (Migue, 22 dic). Sólo arma el papel para firmar con lo ya registrado (src/pagare.js): no
// guarda nada del préstamo ni mueve dinero. A la orden de quién y el lugar ya vienen puestos (inicioDelPagare).
function Pagare({ prestamo, persona, titulares, onCerrar }) {
  const recordado = (() => { try { return JSON.parse(localStorage.getItem(LLAVES.pagare) || "{}") || {}; } catch { return {}; } })();
  const inicio = inicioDelPagare({ titulares, recordado });
  const [f, setF] = useState({ beneficiario: inicio.beneficiario, lugar: inicio.lugar, vence: "", domicilio: "", importe: "entregado" });
  const [papel, setPapel] = useState(null), [dice, setDice] = useState("");
  useEffect(() => { if (!papel) return undefined; document.body.classList.add("con-hoja"); return () => document.body.classList.remove("con-hoja"); }, [papel]);
  const hacer = () => {
    const r = pagareDe({ prestamo, persona, ...f, hoy: today() });
    if (!r.ok) { setDice(r.dice); return; }
    try { localStorage.setItem(LLAVES.pagare, JSON.stringify({ beneficiario: f.beneficiario.trim(), escritos: inicio.escritos })); } catch { /* sin dónde recordarlo: se vuelve a escribir */ }
    setDice(""); setPapel(r);
  };
  const imprimir = () => { const antes = document.title; document.title = `Pagaré ${papel.pagare.suscriptor}`.replace(/[^\p{L}\p{N} .,_-]/gu, ""); window.print(); setTimeout(() => { document.title = antes; }, 1000); };
  const raya = { borderTop: "1px solid #1d221c", marginTop: 46, paddingTop: 4, textAlign: "center" };
  if (papel) { const p = papel.pagare; return createPortal(
    <div className="hoja-capa" role="dialog" aria-label="Pagaré para firmar">
      <div className="hoja-barra">
        <button className="btn btn-outline btn-sm" onClick={() => setPapel(null)}>‹ Regresar</button>
        <button className="btn btn-accent btn-sm" onClick={imprimir}><Ic e="🖨️" /> Guardar PDF o imprimir</button>
      </div>
      {papel.avisos.map((a, i) => <div key={i} className="hoja-ayuda" role="status">{a}</div>)}
      <div className="hoja-ayuda">Revísalo antes de que firme. En la ventana que se abre, escoge «Guardar como PDF» o la impresora.</div>
      <article className="hoja-pdf" style={{ fontSize: 13, lineHeight: 1.6 }}>
        <div style={{ border: "2px solid #1f3a1e", padding: "18px 20px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}><img src={LOGO_AGROSELECTOS} alt="" style={{ height: 44 }} /><div style={{ fontSize: 22, fontWeight: 800, letterSpacing: 2, color: "#1f3a1e" }}>PAGARÉ</div></div>
            <div style={{ textAlign: "right" }}><div>No. {p.numero || "—"}</div><div style={{ fontSize: 16, fontWeight: 700 }}>Bueno por {p.bueno}</div></div>
          </div>
          <p style={{ textAlign: "right", margin: "14px 0 10px" }}>En {p.lugar}, a {fechaCompleta(p.fecha)}.</p>
          <p style={{ textAlign: "justify", margin: "0 0 10px" }} aria-label="Texto del pagaré">{p.texto}</p>
          <p style={{ margin: "0 0 4px" }}><b>Vencimiento:</b> {fechaCompleta(p.vence)}.</p>
          <div style={{ display: "flex", gap: 24, flexWrap: "wrap", marginTop: 8 }}>
            <div style={{ flex: "1 1 240px" }}>
              <div><b>Nombre de quien suscribe:</b> {p.suscriptor}</div>
              <div><b>Domicilio:</b> {p.domicilio || "______________________________________"}</div>
            </div>
            <div style={{ flex: "1 1 200px" }}><div style={raya}>Firma de quien suscribe<br />{p.suscriptor}</div></div>
          </div>
        </div>
        <div style={{ borderTop: "1px dashed #8a9186", margin: "22px 0 10px" }} />
        <div style={{ fontSize: 11, color: "#4a5246" }}>
          <b>Control interno (no es parte del pagaré).</b> Préstamo {p.control.prestamo}{p.control.motivo ? ` · ${p.control.motivo}` : ""} · entregado {fmt(p.control.entregado)}{p.control.abonado > 0 ? ` · abonado a hoy ${fmt(p.control.abonado)}` : ""}{p.control.abonoSemanal ? ` · abono acordado ${fmt(p.control.abonoSemanal)} por semana` : ""}. Los abonos se anotan en AgroGestión y bajan lo que se debe; al terminar de pagar, este pagaré se le regresa a quien lo firmó.
        </div>
      </article>
    </div>, document.body); }
  return (
    <div className="card" aria-label="Datos del pagaré" style={{ marginTop: 8, borderColor: "var(--accent)" }}>
      <div className="card-title">Pagaré de {persona?.nombreCompleto || persona?.nombre || "esta persona"}</div>
      <div className="text-xs text-muted" style={{ marginBottom: 8 }}>Es un papel para que lo firme: no cambia el préstamo ni lo que debe. No lleva intereses.</div>
      <div className="form-group"><label className="form-label">A la orden de (quien prestó: persona o razón social)</label><input className="inp" aria-label="A la orden de" value={f.beneficiario} onChange={e => setF(x => ({ ...x, beneficiario: e.target.value }))} />
        {inicio.opciones.length > 1 && <div role="group" aria-label="Nombres de siempre" style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 6 }}>{inicio.opciones.map(n => <button key={n} type="button" className={`btn btn-sm ${f.beneficiario === n ? "btn-accent" : "btn-outline"}`} style={{ width: "auto" }} aria-pressed={f.beneficiario === n} onClick={() => setF(x => ({ ...x, beneficiario: n }))}>{n}</button>)}</div>}
        <div className="text-xs text-muted" style={{ marginTop: 4 }}>Si es a nombre de la sociedad, escribe su razón social completa: queda aquí como opción para la siguiente.</div></div>
      <div className="form-group"><label className="form-label">Lugar donde se firma y se paga</label><input className="inp" aria-label="Lugar del pagaré" placeholder="Municipio, Estado" value={f.lugar} onChange={e => setF(x => ({ ...x, lugar: e.target.value }))} /></div>
      <div className="form-group"><label className="form-label">Por cuánto</label><select className="inp" aria-label="Por cuánto es el pagaré" value={f.importe} onChange={e => setF(x => ({ ...x, importe: e.target.value }))}><option value="entregado">Lo que se le entregó: {fmt(prestamo.monto)}</option><option value="saldo">Lo que falta por pagar hoy: {fmt(Math.max(0, (prestamo.monto || 0) - (prestamo.abonado || 0)))}</option></select></div>
      <div className="form-group"><label className="form-label">Fecha de vencimiento (si se deja vacía, es «a la vista»)</label><input type="date" className="inp" aria-label="Vencimiento del pagaré" value={f.vence} onChange={e => setF(x => ({ ...x, vence: e.target.value }))} /></div>
      <div className="form-group"><label className="form-label">Domicilio de quien firma (opcional: si no, queda la raya para escribirlo)</label><input className="inp" aria-label="Domicilio de quien firma" value={f.domicilio} onChange={e => setF(x => ({ ...x, domicilio: e.target.value }))} /></div>
      {dice && <div className="text-sm" role="alert" style={{ color: "var(--red)", marginBottom: 8 }}>{dice}</div>}
      <div className="gap-row"><button className="btn btn-outline btn-sm" style={{ flex: 1 }} onClick={onCerrar}>Cerrar</button><button className="btn btn-accent btn-sm" style={{ flex: 1 }} onClick={hacer}>Ver el pagaré</button></div>
    </div>
  );
}

/* ════════════ ENCARGADO — PERSONAL (actividades, préstamos, cuadrillas) ════════════ */
function EncargadoPersonal({ data, add, upd, del, cancelar, reactivar, session }) {
  const [tab, setTab] = useState("actividades");
  const [showPrest, setShowPrest] = useState(false);
  const [showCuad, setShowCuad] = useState(false);
  const [abono, setAbono] = useState({ id: null, monto: "" });
  const [pagareDeId, setPagareDeId] = useState(null);
  const [editItem, setEditItem] = useState(null);
  const FP0 = { trabajadorId: "", tipoTrab: "planta", monto: 0, motivo: "" };
  const [prestForm, setPrestForm] = useState(FP0);
  // Lo que un trabajador ya debía cuando arrancó la app: a una fecha de corte, quién responde y con qué evidencia.
  const FA0 = { trabajadorId: "", monto: "", fechaCorte: today(), abonoSemanal: "", responsable: session?.nombre || "", evidencia: null, nota: "" };
  const [antes, setAntes] = useState(null);
  const [antesDice, setAntesDice] = useState("");
  const guardarAntes = () => {
    const r = saldoInicialDePrestamo({ permitido: puedeOp("autorizar_prestamos"), eventos: data.eventos || [], trabajador: (data.trabajadores || []).find(t => t.id === antes.trabajadorId), monto: antes.monto, fechaCorte: antes.fechaCorte, responsable: antes.responsable, evidencia: antes.evidencia, abonoSemanal: antes.abonoSemanal, nota: antes.nota, quien: quienDe(session), cuando: new Date().toISOString(), fecha: today() });
    if (!r.ok) { setAntesDice(r.dice); return; }
    add("eventos", r.evento); setAntes(null); setAntesDice(r.avisos.join(" "));
  };
  const [corrige, setCorrige] = useState(null);   // { pr, monto, motivo }
  const guardarCorreccion = () => {
    const r = corregirSaldoInicial({ permitido: puedeOp("autorizar_prestamos"), evento: (data.eventos || []).find(e => e.id === corrige.pr.ev), monto: corrige.monto, motivo: corrige.motivo, quien: quienDe(session), cuando: new Date().toISOString() });
    if (!r.ok) { setCorrige(c => ({ ...c, dice: r.dice })); return; }
    upd("eventos", r.anterior); add("eventos", r.nuevo); setCorrige(null);
  };
  const hoy = today();
  // Lo que se ha hecho, de donde esté registrado. (25 dic: aquí sólo salía lo tecleado a mano, y decía «sin actividades» con toda la raya y la tabla del día adentro.)
  const hecho = useMemo(() => {
    const suNombre = quienLoHizo(data), quien = (a) => suNombre(a) || (a.registradoPor ? nombreEjecutorAct(data, a.registradoPor) : ""), fichas = new Map([...(data.trabajadores || []), ...(data.encargados || [])].map(t => [t.id, t.nombre]));
    const porAprobar = (data.actividades || []).filter(a => a.estado === "pendiente_aprobacion").map(a => ({ ...a, porAprobar: true, personas: 1, quienes: [quien(a)].filter(Boolean) }));
    return [...porAprobar, ...loHecho({ actividades: data.actividadesContables || [], eventos: data.eventos || [], hasta: hoy, catalogo: catalogoDeClaves(data.eventos || []), cuantas: Infinity, quien, nombre: (id) => fichas.get(id) || "" })].sort((a, b) => b.fecha.localeCompare(a.fecha));
  }, [data, hoy]);
  const FC0 = { nombre: "", responsable: "", miembros: 1, flete_dia: 0, pin: "" };
  const [cuadForm, setCuadForm] = useState(FC0);

  const guardarPrest = () => {
    if (!prestForm.trabajadorId || !prestForm.monto) { avisar("Falta trabajador o monto"); return; }
    // Aquí sólo se SOLICITA. No es deuda ni dinero entregado: eso viene después, con su permiso.
    const r = solicitarPrestamo({ trabajador: (data.trabajadores || []).find(t => t.id === prestForm.trabajadorId), monto: prestForm.monto, motivo: prestForm.motivo, quien: quienDe(session), cuando: new Date().toISOString(), fecha: today() });
    if (!r.ok) { avisar(r.dice); return; }
    add("eventos", r.evento); setPrestForm(FP0); setShowPrest(false);
  };
  const [paso, setPaso] = useState(null);     // { tipo: "autorizar" | "rechazar" | "entregar", pr, monto, texto, autorizo, medio, foto }
  const [pasoDice, setPasoDice] = useState("");
  const hacerPaso = () => {
    const comun = { eventos: data.eventos, solicitudId: paso.pr.id, quien: quienDe(session), cuando: new Date().toISOString(), fecha: today() };
    const r = paso.tipo === "autorizar" ? autorizarPrestamo({ ...comun, permitido: puedeOp("autorizar_prestamos"), monto: paso.monto, condiciones: paso.texto, autorizo: paso.autorizo })
      : paso.tipo === "rechazar" ? rechazarPrestamo({ ...comun, permitido: puedeOp("autorizar_prestamos"), motivo: paso.texto })
      : entregarPrestamo({ ...comun, permitido: puedeOp("autorizar_pagos"), monto: paso.monto, medio: paso.medio, recibe: paso.texto, comprobante: paso.foto || null });
    if (!r.ok) { setPasoDice(r.dice); return; }
    add("eventos", r.evento); setPaso(null); setPasoDice("");
  };
  const guardarCuad = () => {
    const r = revisarAlta(cuadForm, data, { pideSueldo: false }); if (!r.ok) { avisar(r.dice); return; }
    add("cuadrillas", { ...cuadForm, id: `cq${unico()}`, miembros: parseInt(cuadForm.miembros) || 1, flete_dia: parseFloat(cuadForm.flete_dia) || 0 });
    setCuadForm(FC0); setShowCuad(false);
  };
  const aplicarAbono = pr => {
    const m = parseFloat(abono.monto) || 0;
    if (m <= 0) return;
    // Cada abono es un movimiento propio: el saldo se calcula de ellos, nadie lo escribe.
    const r = abonar({ permitido: puedeOp("autorizar_pagos"), prestamos: [pr], monto: m, quien: quienDe(session), cuando: new Date().toISOString(), fecha: today() });
    if (!r.ok) { avisar(r.dice); return; }
    r.eventos.forEach(e => add("eventos", e));
    if (r.avisos.length) avisar(r.avisos.join("\n"));
    setAbono({ id: null, monto: "" });
  };

  return (
    <div>
      <div className="top-bar">
        <h2>Préstamos y actividades</h2>
        {tab === "prestamos" && seOfrece(session, "autorizar_prestamos") && <button className="btn btn-outline btn-sm" onClick={() => { setAntes(a => a ? null : FA0); setAntesDice(""); setShowPrest(false); }}>{antes ? "✕" : "Lo que ya debían"}</button>}
        {tab === "prestamos" && <button className="btn btn-accent btn-sm" onClick={() => { setShowPrest(v => !v); setAntes(null); }}>{showPrest ? "✕" : "+ Solicitar"}</button>}
        {tab === "cuadrillas" && <button className="btn btn-accent btn-sm" onClick={() => setShowCuad(v => !v)}>{showCuad ? "✕" : "+ Cuadrilla"}</button>}
      </div>
      <div className="tabs-pill">
        {[["actividades", "Actividades"], ["prestamos", "Préstamos"], ["cuadrillas", "Cuadrillas"]].map(([v, lb]) => (
          <button key={v} className={`tab-pill${tab === v ? " active" : ""}`} onClick={() => { setTab(v); setShowPrest(false); setShowCuad(false); }}>{lb}</button>
        ))}
      </div>

      {tab === "prestamos" && showPrest && (
        <div className="section-pad">
          <div className="card ab">
            <div className="card-title">Solicitar un préstamo</div>
            <div className="text-xs text-muted" style={{ marginBottom: 8 }}>Esto es una solicitud: todavía no es deuda ni dinero entregado. La autoriza quien tiene ese permiso, y la deuda nace cuando se registra la entrega.</div>
            <div className="form-group"><label className="form-label">Trabajador</label>
              <select className="inp" value={prestForm.trabajadorId} onChange={e => setPrestForm(f => ({ ...f, trabajadorId: e.target.value }))}>
                <option value="">Seleccionar...</option>
                {data.trabajadores.filter(t => t.activo !== false).map(t => <option key={t.id} value={t.id}>{t.nombre}</option>)}
              </select>
            </div>
            <div className="form-group"><label className="form-label">Monto del préstamo</label><input type="number" className="inp" value={prestForm.monto || ""} onChange={e => setPrestForm(f => ({ ...f, monto: e.target.value }))} /></div>
            <div className="form-group"><label className="form-label">Motivo</label><input className="inp" placeholder="Ej: Adelanto de quincena" value={prestForm.motivo} onChange={e => setPrestForm(f => ({ ...f, motivo: e.target.value }))} /></div>
            <button className="btn btn-accent" onClick={guardarPrest}>Mandar la solicitud</button>
          </div>
        </div>
      )}

      {tab === "prestamos" && antes && (
        <div className="section-pad">
          <div className="card ab">
            <div className="card-title">Lo que ya debía al arrancar la app</div>
            <div className="text-xs text-muted" style={{ marginBottom: 8 }}>Un préstamo que se dio antes de la app y que se le sigue descontando. Se anota lo que debía a una fecha de corte, quién responde por esa cifra y la foto de la hoja firmada. No cuenta como dinero que sale: salió antes.</div>
            <div className="form-group"><label className="form-label" htmlFor="ant-t">Trabajador</label>
              <select id="ant-t" className="inp" value={antes.trabajadorId} onChange={e => setAntes(f => ({ ...f, trabajadorId: e.target.value }))}>
                <option value="">Seleccionar...</option>
                {(data.trabajadores || []).filter(t => t.activo !== false).map(t => <option key={t.id} value={t.id}>{t.nombre}</option>)}
              </select>
            </div>
            {(() => { const x = prestamosDeListas(data.eventos || [], data.trabajadores || []).find(p => p.trabajadorId && p.trabajadorId === antes.trabajadorId); if (!x) return null;
              return <div className="text-xs" style={{ border: "1px solid var(--border-soft)", borderRadius: 8, padding: 8, marginBottom: 8 }}>
                <b>Según las listas de nómina firmadas:</b>
                {x.semanas.map((w, i) => <div key={i}>{periodoCorto(w.desde, w.hasta)}: {w.abono ? `abonó ${fmt(w.abono)}` : "sin abono"}{w.nuevo ? ` · préstamo nuevo ${fmt(w.nuevo)}` : ""}{w.aMano ? ` · a mano: «${w.aMano}»` : ""}</div>)}
                <div className="text-muted" style={{ marginTop: 4 }}>La app no saca de aquí lo que debe: lo dices tú. La foto de la última lista sirve de evidencia.</div>
                {x.ultima?.foto && <button className="btn btn-outline btn-sm" style={{ marginTop: 6 }} onClick={() => setAntes(f => ({ ...f, evidencia: x.ultima.foto, fechaCorte: x.ultima.hasta, nota: f.nota || `Lista de nómina ${periodoCorto(x.ultima.desde, x.ultima.hasta)}` }))}>Usar la foto de esa lista y su fecha</button>}
              </div>; })()}
            <div className="form-group"><label className="form-label" htmlFor="ant-m">Cuánto debía al corte ($)</label><input id="ant-m" type="number" inputMode="decimal" className="inp" value={antes.monto} onChange={e => setAntes(f => ({ ...f, monto: e.target.value }))} /></div>
            <div className="form-group"><label className="form-label" htmlFor="ant-f">Fecha de corte</label><input id="ant-f" type="date" className="inp" value={antes.fechaCorte} onChange={e => setAntes(f => ({ ...f, fechaCorte: e.target.value }))} /></div>
            <div className="form-group"><label className="form-label" htmlFor="ant-a">Abono acordado por semana ($, si lo hay)</label><input id="ant-a" type="number" inputMode="decimal" className="inp" value={antes.abonoSemanal} onChange={e => setAntes(f => ({ ...f, abonoSemanal: e.target.value }))} /></div>
            <div className="form-group"><label className="form-label" htmlFor="ant-r">Quién responde por esa cifra</label><input id="ant-r" className="inp" value={antes.responsable} onChange={e => setAntes(f => ({ ...f, responsable: e.target.value }))} /></div>
            <div className="form-group"><label className="form-label" htmlFor="ant-e">Evidencia (foto de la hoja firmada)</label><input id="ant-e" type="file" accept="image/*" capture="environment" onChange={e => { const x = e.target.files?.[0]; if (!x) return; const fr = new FileReader(); fr.onload = () => setAntes(v => ({ ...v, evidencia: fr.result })); fr.readAsDataURL(x); }} />{antes.evidencia && <div className="text-xs" style={{ color: "var(--safe)" }}>Foto lista</div>}</div>
            <div className="form-group"><label className="form-label" htmlFor="ant-n">Nota (opcional)</label><input id="ant-n" className="inp" value={antes.nota} onChange={e => setAntes(f => ({ ...f, nota: e.target.value }))} /></div>
            {antesDice && <div className="text-sm" style={{ color: "var(--red)", marginBottom: 8 }}>{antesDice}</div>}
            <button className="btn btn-accent" onClick={guardarAntes}>Guardar lo que debía</button>
          </div>
        </div>
      )}
      {tab === "prestamos" && !antes && !showPrest && seOfrece(session, "autorizar_prestamos") && (() => { const l = prestamosDeListas(data.eventos || [], data.trabajadores || []); if (!l.length) return null;
        return <div className="section-pad"><div className="card">
          <div className="card-title">Según las listas de nómina firmadas</div>
          <div className="text-xs text-muted" style={{ marginBottom: 6 }}>Lo que las listas dicen de préstamos: lo descontado cada semana, los préstamos nuevos y lo escrito a mano. No es deuda en la app hasta que se anota en «Lo que ya debían» o se entrega un préstamo.</div>
          {l.map((x, i) => <div key={i} className="text-sm" style={{ borderTop: "1px solid var(--border-soft)", padding: "6px 0" }}>
            <b>{x.nombre}</b>{!x.trabajadorId ? <span className="text-xs" style={{ color: "var(--gold)" }}> · sin decir quién es</span> : null}
            <div className="text-xs">{x.semanas.map(w => `${fechaDicha(w.desde)}: ${w.abono ? `abonó ${fmt(w.abono)}` : "—"}${w.nuevo ? `, nuevo ${fmt(w.nuevo)}` : ""}${w.aMano ? `, «${w.aMano}»` : ""}`).join(" · ")}</div>
          </div>)}
        </div></div>; })()}
      {tab === "prestamos" && !antes && antesDice && <div className="section-pad"><div className="card" style={{ borderColor: "var(--gold)" }}><div className="text-sm">{antesDice}</div></div></div>}

      {tab === "cuadrillas" && showCuad && (
        <div className="section-pad">
          <div className="card ab">
            <div className="card-title">Registrar cuadrilla</div>
            {[["Nombre", "text", "nombre"], ["Responsable", "text", "responsable"], ["Miembros", "number", "miembros"], ["Flete por día", "number", "flete_dia"], ["PIN de acceso", "text", "pin"]].map(([l, t, k]) => (
              <div key={k} className="form-group"><label className="form-label">{l}</label><input type={t} className="inp" value={cuadForm[k]} onChange={e => setCuadForm(f => ({ ...f, [k]: e.target.value }))} /></div>
            ))}
            <button className="btn btn-accent" onClick={guardarCuad}>Registrar cuadrilla</button>
          </div>
        </div>
      )}

      <div className="section-pad">
        {tab === "actividades" && (
          <>
            <div className="text-xs text-muted mb-3" style={{ paddingLeft: 4 }}>Lo que se ha hecho y quiénes, de donde esté registrado: la tabla del día, las cuadrillas, la raya de Excel y lo capturado a mano.</div>
            {hecho.slice(0, 60).map(a => {
              const p = data.parcelas.find(x => x.id === a.parcelaId), l = a.quienes || [];
              return (
                <div key={a.id} className="list-item">
                  <div className="li-icon"><Ic e={p?.foto ? <Foto src={p.foto} alt="" /> : p?.emoji || "🌿"} /></div>
                  <div className="li-body">
                    <div className="li-title">{a.tipo}</div>
                    <div className="li-sub">{lugarDeActividad(a, () => p?.nombre)} · {fechaDicha(a.fecha)}{a.deRaya ? " · de la raya" : a.sinHoras ? " · todavía sin sus horas" : ""}</div>
                    <div className="li-sub">{l.length ? `${l.slice(0, 3).join(", ")}${l.length > 3 ? ` y ${l.length - 3} más` : ""}${a.personas > l.length ? ` · ${cuantos(a.personas, "persona", "personas")}` : ""}` : "sin decir quién"}</div>
                  </div>
                  {a.porAprobar && <div className="li-right"><span className="badge badge-gold">por aprobar</span></div>}
                </div>
              );
            })}
            <YMas n={hecho.length} de={60} />
            {hecho.length === 0 && <div className="text-muted text-sm" style={{ textAlign: "center", padding: "32px 0" }}>Todavía no hay actividades registradas</div>}
          </>
        )}

        {tab === "prestamos" && (
          <>
            {(data.prestamos || []).length === 0 && <div className="text-muted text-sm" style={{ textAlign: "center", padding: "32px 0" }}>Sin préstamos. Usa "+ Solicitar".</div>}
            {[...(data.prestamos || [])].sort((a, b) => b.fecha.localeCompare(a.fecha)).map(pr => {
              const trab = data.trabajadores.find(t => t.id === pr.trabajadorId);
              const saldo = pr.monto - (pr.abonado || 0);
              return (
                <div key={pr.id} className="card" style={{ padding: 14 }}>
                  <div className="flex-b mb-2">
                    <div>
                      <div className="font-bold text-sm">{trab?.nombre || "—"}</div>
                      <div className="text-xs text-muted">{pr.motivo} · {fechaDicha(pr.fecha)}</div>
                    </div>
                    <span className={`badge badge-${estaCancelado(pr) || pr.estado === "rechazado" ? "red" : pr.estado === "pagado" ? "green" : "gold"}`}>{estaCancelado(pr) ? "Cancelado" : pr.estado === "pagado" ? "✓ Pagado" : pr.estado === "solicitado" ? "Solicitado" : pr.estado === "autorizado" ? "Autorizado" : pr.estado === "rechazado" ? "No autorizado" : "Debe"}</span>
                  </div>
                  {pr.saldoInicial && <div className="text-xs text-muted" style={{ marginBottom: 6 }}>
                    <div>Debía {fmt(pr.solicitado)} al {fechaDicha(pr.saldoInicial.fechaCorte)}, antes de la app · responde {pr.saldoInicial.responsable} · lo anotó {pr.saldoInicial.anoto}</div>
                    {pr.autorizacion?.abonoSemanal ? <div>Abono acordado: {fmt(pr.autorizacion.abonoSemanal)} por semana</div> : null}
                    {pr.autorizacion?.condiciones ? <div>{pr.autorizacion.condiciones}</div> : null}
                    {pr.saldoInicial.evidencia ? <div style={{ marginTop: 4 }}><Foto src={pr.saldoInicial.evidencia} alt="Evidencia de lo que debía" style={{ height: 64, borderRadius: 6 }} /></div> : <div style={{ color: "var(--gold)" }}>Sin evidencia</div>}
                    {seOfrece(session, "autorizar_prestamos") && corrige?.pr.id !== pr.id && <button className="btn-ghost text-xs" style={{ padding: 0, marginTop: 4 }} onClick={() => setCorrige({ pr, monto: String(pr.solicitado), motivo: "" })}>Corregir la cifra</button>}
                    {corrige?.pr.id === pr.id && <div style={{ marginTop: 6 }}>
                      <input className="inp" type="number" inputMode="decimal" aria-label="Cifra correcta de lo que debía" value={corrige.monto} onChange={e => setCorrige(c => ({ ...c, monto: e.target.value }))} style={{ marginBottom: 6 }} />
                      <input className="inp" aria-label="Por qué se corrige" placeholder="Por qué se corrige" value={corrige.motivo} onChange={e => setCorrige(c => ({ ...c, motivo: e.target.value }))} style={{ marginBottom: 6 }} />
                      {corrige.dice && <div className="text-sm" style={{ color: "var(--red)", marginBottom: 6 }}>{corrige.dice}</div>}
                      <div className="gap-row"><button className="btn btn-outline btn-sm" style={{ flex: 1 }} onClick={() => setCorrige(null)}>No</button><button className="btn btn-accent btn-sm" style={{ flex: 1 }} onClick={guardarCorreccion}>Guardar la corrección</button></div>
                    </div>}
                  </div>}
                  {pr._deEventos && !pr.saldoInicial && <div className="text-xs text-muted" style={{ marginBottom: 6 }}>
                    <div>Solicitó {pr.solicito}: {fmt(pr.solicitado)}</div>
                    {pr.autorizacion && <div>Autorizó {pr.autorizacion.por} el {fechaDicha(pr.autorizacion.fecha)}: {fmt(pr.autorizado)}{pr.autorizacion.condiciones ? ` · ${pr.autorizacion.condiciones}` : ""}</div>}
                    {pr.rechazo && <div>No se autorizó ({pr.rechazo.por}, {fechaDicha(pr.rechazo.fecha)}): {pr.rechazo.motivo}</div>}
                    {pr.entregas.map(e => <div key={e.ev}>Entregado el {fechaDicha(e.fecha)}: {fmt(e.monto)} en {(MEDIOS_DE_PAGO[e.medio] || e.medio).toLowerCase()}{e.recibe ? ` · recibió ${e.recibe}` : ""}{e.comprobante ? "" : " · sin comprobante"}</div>)}
                    {pr.estado === "solicitado" && <div style={{ color: "var(--gold)" }}>Falta que lo autoricen. Todavía no es deuda.</div>}
                    {pr.porEntregar > 0 && <div style={{ color: "var(--gold)" }}>Autorizado y sin entregar: {fmt(pr.porEntregar)}. Eso todavía no se debe.</div>}
                  </div>}
                  {pr._deMas > 0 && <div className="text-xs" style={{ color: "var(--red)", marginBottom: 6 }}>Se abonaron {fmt(pr._deMas)} de más.</div>}
                  {pr._deEventos && (pr.estado === "solicitado" || pr.porEntregar > 0) && paso?.pr.id !== pr.id && <div className="gap-row" style={{ marginBottom: 8 }}>
                    {pr.estado === "solicitado" && seOfrece(session, "autorizar_prestamos") && <><button className="btn btn-accent btn-sm" style={{ flex: 1 }} onClick={() => { setPaso({ tipo: "autorizar", pr, monto: String(pr.solicitado), texto: "", autorizo: "" }); setPasoDice(""); }}>Autorizar</button>
                      <button className="btn btn-outline btn-sm" style={{ flex: 1 }} onClick={() => { setPaso({ tipo: "rechazar", pr, texto: "" }); setPasoDice(""); }}>No autorizar</button></>}
                    {pr.porEntregar > 0 && seOfrece(session, "autorizar_pagos") && <button className="btn btn-accent btn-sm" style={{ flex: 1 }} onClick={() => { setPaso({ tipo: "entregar", pr, monto: String(pr.porEntregar), medio: "efectivo", texto: trab?.nombre || "" }); setPasoDice(""); }}>Registrar entrega del dinero</button>}
                  </div>}
                  {paso?.pr.id === pr.id && <div style={{ marginBottom: 8 }}>
                    {paso.tipo !== "rechazar" && <div className="form-group"><label className="form-label" htmlFor={`pp-m-${pr.id}`}>{paso.tipo === "autorizar" ? "Cuánto se autoriza ($)" : "Cuánto se entregó ($)"}</label><input id={`pp-m-${pr.id}`} type="number" inputMode="decimal" className="inp" value={paso.monto} onChange={e => setPaso(x => ({ ...x, monto: e.target.value }))} /></div>}
                    {paso.tipo === "autorizar" && <input className="inp" aria-label="Quién autoriza el préstamo" placeholder="Quién lo autoriza" value={paso.autorizo} onChange={e => setPaso(x => ({ ...x, autorizo: e.target.value }))} style={{ marginBottom: 8 }} />}
                    {paso.tipo === "entregar" && <select className="inp" aria-label="Medio de la entrega" value={paso.medio} onChange={e => setPaso(x => ({ ...x, medio: e.target.value }))} style={{ marginBottom: 8 }}>{Object.entries(MEDIOS_DE_PAGO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>}
                    <input className="inp" aria-label={paso.tipo === "autorizar" ? "Condiciones del préstamo" : paso.tipo === "rechazar" ? "Por qué no se autoriza" : "Quién recibió el dinero"} placeholder={paso.tipo === "autorizar" ? "Condiciones (cómo lo va a pagar)" : paso.tipo === "rechazar" ? "Por qué no se autoriza" : "Quién recibió el dinero"} value={paso.texto} onChange={e => setPaso(x => ({ ...x, texto: e.target.value }))} style={{ marginBottom: 8 }} />
                    {paso.tipo === "entregar" && <label className="text-xs text-muted" style={{ display: "block", marginBottom: 8 }}>Comprobante <input type="file" accept="image/*" capture="environment" aria-label="Comprobante de la entrega" onChange={e => { const x = e.target.files?.[0]; if (!x) return; const fr = new FileReader(); fr.onload = () => setPaso(v => ({ ...v, foto: fr.result })); fr.readAsDataURL(x); }} /></label>}
                    {pasoDice && <div className="text-sm" style={{ color: "var(--red)", marginBottom: 8 }}>{pasoDice}</div>}
                    <div className="gap-row"><button className="btn btn-outline btn-sm" style={{ flex: 1 }} onClick={() => setPaso(null)}>No</button><button className="btn btn-accent btn-sm" style={{ flex: 1 }} onClick={hacerPaso}>{paso.tipo === "autorizar" ? "Autorizar el préstamo" : paso.tipo === "rechazar" ? "Dejarlo sin autorizar" : "Guardar la entrega"}</button></div>
                  </div>}
                  <SelloCancelado registro={pr} seccion="prestamos" reactivar={reactivar} />
                  <div className="flex-b text-sm" style={{ marginBottom: 4, ...estiloCancelado(pr) }}><span className="text-muted">{pr.saldoInicial ? "Debía al corte" : "Entregado"}</span><span>{fmt(pr.monto)}</span></div>
                  <div className="flex-b text-sm" style={{ marginBottom: 4 }}><span className="text-muted">Abonado</span><span style={{ color: "var(--safe)" }}>{fmt(pr.abonado || 0)}</span></div>
                  <div className="flex-b text-sm" style={{ marginBottom: 8 }}><span className="font-bold">Saldo pendiente</span><span className="font-bold" style={{ color: saldo > 0 ? "var(--red)" : "var(--safe)" }}>{fmt(saldo)}</span></div>
                  <div className="progress mb-2"><div className="progress-fill green" style={{ width: `${pr.monto ? ((pr.abonado || 0) / pr.monto) * 100 : 0}%` }} /></div>
                  {Number(pr.monto) > 0 && !estaCancelado(pr) && (pagareDeId === pr.id
                    ? <Pagare titulares={data.titulares} prestamo={pr} persona={trab || (data.encargados || []).find(t => t.id === pr.trabajadorId) || { nombre: pr.nombre || "" }} onCerrar={() => setPagareDeId(null)} />
                    : <button className="btn btn-outline btn-sm" style={{ width: "100%", marginBottom: 8 }} aria-label={`Pagaré del préstamo de ${trab?.nombre || "esta persona"}`} onClick={() => setPagareDeId(pr.id)}><Ic e="📄" /> Pagaré para firmar</button>)}
                  {pr.estado === "activo" && (
                    abono.id === pr.id ? (
                      <div className="inp-row">
                        <input type="number" className="inp" placeholder="Monto del abono" value={abono.monto} onChange={e => setAbono(a => ({ ...a, monto: e.target.value }))} />
                        <button className="btn btn-accent btn-sm" style={{ flex: "0 0 auto" }} onClick={() => aplicarAbono(pr)}>✓</button>
                        <button className="btn btn-outline btn-sm" style={{ flex: "0 0 auto" }} onClick={() => setAbono({ id: null, monto: "" })}>✕</button>
                      </div>
                    ) : (
                      <div className="gap-row">
                        <button className="btn btn-outline btn-sm" style={{ flex: 1 }} onClick={() => setAbono({ id: pr.id, monto: "" })}>Registrar abono</button>
                        {!pr._deEventos && <button className="btn btn-outline btn-sm" style={{ flex: "0 0 auto" }} onClick={() => setEditItem({ seccion: "prestamos", registro: pr, titulo: trab?.nombre || "Préstamo", campos: [["motivo", "Motivo", "text"], ["monto", "Monto prestado", "number"], ["abonado", "Total abonado", "number"], ["fecha", "Fecha", "date"], ["estado", "Estado", "select", [{ v: "activo", l: "Activo" }, { v: "pagado", l: "Pagado" }]]] })}><Ic e="✏️" /></button>}
                        {!pr._deEventos && <BotonCancelar seccion="prestamos" registro={pr} etiqueta={`el préstamo de ${fmt(pr.monto)} a ${trab?.nombre || "este trabajador"}`}
                          cancelar={cancelar} className="btn btn-danger btn-sm" estilo={{ flex: "0 0 auto" }} />}
                      </div>
                    )
                  )}
                  {pr.estado === "pagado" && !pr._deEventos && (
                    <button className="btn btn-outline btn-sm" onClick={() => setEditItem({ seccion: "prestamos", registro: pr, titulo: trab?.nombre || "Préstamo", campos: [["motivo", "Motivo", "text"], ["monto", "Monto prestado", "number"], ["abonado", "Total abonado", "number"], ["fecha", "Fecha", "date"], ["estado", "Estado", "select", [{ v: "activo", l: "Activo" }, { v: "pagado", l: "Pagado" }]]] })}><Ic e="✏️" /> Editar</button>
                  )}
                </div>
              );
            })}
          </>
        )}

        {tab === "cuadrillas" && (
          <>
            {(data.cuadrillas || []).length === 0 && <div className="text-muted text-sm" style={{ textAlign: "center", padding: "32px 0" }}>Sin cuadrillas. Usa "+ Cuadrilla".</div>}
            {(data.cuadrillas || []).map(c => (
              <div key={c.id} className="list-item">
                <div className="li-icon"><Ic e="👥" /></div>
                <div className="li-body">
                  <div className="li-title">{c.nombre}</div>
                  <div className="li-sub">{c.responsable || "—"} · {c.miembros} personas</div>
                  <div className="li-sub">Flete {fmt(c.flete_dia)}/día · PIN {c.pin}</div>
                </div>
                <div style={{ display: "flex", gap: 6 }}>
                  <button className="btn-ghost" style={{ padding: 4, fontSize: 14 }} onClick={() => setEditItem({ seccion: "cuadrillas", registro: c, titulo: c.nombre, campos: [["nombre", "Nombre", "text"], ["responsable", "Responsable", "text"], ["miembros", "Miembros", "number"], ["flete_dia", "Flete por día", "number"], ["pin", "PIN", "text"]] })}><Ic e="✏️" /></button>
                  <button className="btn-ghost" style={{ padding: 4, fontSize: 14, color: "var(--red)" }} onClick={() => del("cuadrillas", c.id)}><Ic e="🗑" /></button>
                </div>
              </div>
            ))}
          </>
        )}
      </div>
      {editItem && (
        <EditorRegistro
          seccion={editItem.seccion} registro={editItem.registro} titulo={editItem.titulo}
          campos={editItem.campos} upd={upd} del={del} onClose={() => setEditItem(null)} revisar={revisaFicha(data, editItem.seccion)}
        />
      )}
    </div>
  );
}

export default EncargadoPersonal;

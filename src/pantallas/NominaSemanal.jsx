// La pantalla «NominaSemanal» y lo que sólo ella usa. Salió de App.jsx TAL CUAL (etapa 3 de docs/PARTIR-APP.md): se baja hasta
// que se abre (src/perezosa.jsx). Lo que comparte con otras pantallas lo trae de ../piezas.jsx.
import { enteros } from "../indirectos.js";
import { avisar, pedirTexto, preguntar } from "../avisar.js";
import { juntar } from "../deQueSePregunta.js";
import { festivoEn, festivosEntre } from "../festivos.js";
import { ANTES as FESTIVO_ANTES } from "../diaFestivo.js";
import { DiaFestivo, NoSeTrabajo, comoEstaEn } from "../partes/festivo.jsx";
import { SiguenDeVacaciones } from "../partes/vacaciones.jsx";
import { AguinaldoDeTodos } from "../partes/aguinaldo.jsx";
import { unico, fechaCorta, fechaDicha, periodoCorto, Alza, mesEnPalabras, enPlural } from "../calculos.js";
import { paraElBanco } from "../sobres.js";
import { useState, useEffect, useMemo } from "react";
import { cambioPermitido, cancelarEvento } from "../eventos.js";
import { manoDeObra, decisionesEncontradas, historialDeDecisiones, SEMANA_CERRADA, decidirJornada, PAGO_DE_JORNADA, ajusteVigente, horasDe } from "../cuadrillas.js";
import { costoDeCuadrillas } from "../eventuales.js";
import { registrarAusencia, justificarFalta, ausenciasDe, leToca, DIAS_DE_SIEMPRE, cuentasDeCuadrillas, pagosA, saldoDe, emitirRecibo, recibosDe, reciboAlDia, reconocerHoras, cuentaDeHoras, CLASES_AUSENCIA, SITUACIONES_SALIDA, MEDIOS_DE_PAGO, CLASES_DE_PERSONAL, LEYENDA_RECIBO, LEYENDA_CUADRILLA, abonar, abonoPorPoner, conLoEscrito, enTramos, ausenciasJuntas, registrarPagoEnPartes, entregadoPorMedio, deudaAlCierre, prestadoEnLaSemana, propuestaDePagos, registrarPagosDeTodos, guardarListaFirmada, listasFirmadasDe } from "../pagos.js";
import { pagadoConLaRaya, comoSePago } from "../dineroMovido.js";
import { llaveDeNombre } from "../costoRaya.js";
import { semanaDePago, personalDeLaSemana, loQueNoVa } from "../semanaDePago.js";
import { diasQueLeTocan, CONCEPTOS_PRESTACION, proponer as proponerPrestacion, determinar as determinarPrestacion, pagarPrestacion, nombreDePeriodo, periodosDe as periodosDePrestacion, capturarSaldoInicial, CONCEPTOS_DE_SALDO, RELACIONES } from "../prestaciones.js";
import { estadoDeSemana, cerrarSemana, reabrirSemana, diferenciasDelCierre, confirmarPagos } from "../cierres.js";
import { pdfComoDataUrl } from "../pdfSimple.js";
import { prestarDeUnaVez, abonoAcordado, acuerdoDe } from "../prestamos.js";
import { PERIODOS as PERIODOS_PERCEPCION, CLASES_PERCEPCION, validarPercepcion, percepcionesDe } from "../salarioIntegrado.js";
import { T_BONO, CLASES_DE_BONO, TRATAMIENTOS_DE_BONO, NOMBRE_DE_ESTADO as ESTADO_DE_BONO, INTEGRA, decidirIntegracion, otorgarBono, pagarBono } from "../bonos.js";
import { ZONAS as ZONAS_SM, catalogoDe as catalogoSM, salarioMinimoEn, capturarSalarioMinimo, alertaDeSalarioMinimo } from "../salariosMinimos.js";
import { CAUSAS_DE_BAJA, NOMBRE_DE as NOMBRE_DE_BAJA, proponerBaja, registrarBaja, pagarBaja } from "../bajas.js";
import { Ic } from "../icons.jsx";
import { fmt, fmtN, sumarDinero, sumarDias, vivos, diaConNombre, diasConNombre, periodoEnPalabras } from "../calculos";
import { esReferencia } from "../archivos.js";
import { enlaceDeArchivo } from "../almacenArchivos.js";
import { LOGO_AGRO, today, quienesChecan, horaCorta, quienDe, puedeOp, seOfrece, PorValidar, ReglasDelRancho, PestanasConMas, rangoSemanaNomina, Foto, YMas } from "../piezas.jsx";

/* ════════════ PAGOS AL PERSONAL: piezas ════════════ */
// Registrar una entrega de dinero. No genera costo: el costo nació al trabajar.
function ModalPago({ a, desde, hasta, pendiente, descuento = 0, ademas = false, esCuadrilla, responsable, data, add, session, onClose }) {
  const [f, setF] = useState({ monto: pendiente > 0 ? String(pendiente) : "", medio: "efectivo", otraMonto: "", otraMedio: "transferencia", tocado: false, recibe: responsable || "", nota: "", foto: null });
  const [dice, setDice] = useState("");
  const foto = (e) => { const x = e.target.files?.[0]; if (!x) return; const fr = new FileReader(); fr.onload = () => setF(v => ({ ...v, foto: fr.result })); fr.readAsDataURL(x); };
  // Una parte por transferencia (lo dispersado) y otra en efectivo: al escribir la otra parte, la primera se ajusta a lo
  // que falta —mientras nadie la haya tocado a mano—. Cada parte se guarda como su propio pago, con su medio.
  const otraParte = (v) => setF(x => ({ ...x, otraMonto: v, ...(x.tocado || !(pendiente > 0) ? {} : { monto: String(Math.max(0, Math.round((pendiente - (Number(v) || 0)) * 100) / 100)) }) }));
  const guardar = () => {
    const ahora = new Date().toISOString();
    const r = registrarPagoEnPartes({ permitido: puedeOp("autorizar_pagos"), a, desde, hasta, partes: [{ medio: f.medio, monto: f.monto }, { medio: f.otraMedio, monto: f.otraMonto }], recibe: f.recibe, comprobante: f.foto, nota: f.nota, corresponde: pendiente, ademas, quien: quienDe(session), cuando: ahora, fecha: today() });
    if (!r.ok) { setDice(r.dice); return; }
    r.eventos.forEach((ev, i) => add("eventos", descuento > 0 && i === 0 ? { ...ev, datos: { ...ev.datos, descuento } } : ev)); onClose(r.avisos);
  };
  return (
    <div className="modal-overlay" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal-sheet">
        <div className="card-title">Pago a {a.nombre}</div>
        <div className="text-sm text-muted" style={{ marginBottom: 10 }}>Semana {periodoEnPalabras(desde, hasta)}. Pendiente: {fmt(pendiente)}.{ademas ? " Esa semana ya se le pagó con la raya de Excel: esto se cuenta además de aquello." : ""}{esCuadrilla ? " Se le entrega al responsable; eso no marca pagado a cada integrante." : ""}</div>
        <div className="form-group"><label className="form-label" htmlFor="pg-monto">Cuánto se entregó ($)</label><input id="pg-monto" className="inp" type="number" inputMode="decimal" value={f.monto} onChange={e => setF(v => ({ ...v, monto: e.target.value, tocado: true }))} /></div>
        <div className="form-group"><label className="form-label" htmlFor="pg-medio">Medio de pago</label><select id="pg-medio" className="inp" value={f.medio} onChange={e => setF(v => ({ ...v, medio: e.target.value }))}>{Object.entries(MEDIOS_DE_PAGO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
        <div className="text-xs text-muted" style={{ marginBottom: 6 }}>Si una parte se dispersó por transferencia y otra se entrega en efectivo, escribe aquí la otra parte: cada una queda con su medio.</div>
        <div style={{ display: "flex", gap: 8 }}>
          <div className="form-group" style={{ flex: 1 }}><label className="form-label" htmlFor="pg-otra">Otra parte ($)</label><input id="pg-otra" className="inp" type="number" inputMode="decimal" value={f.otraMonto} onChange={e => otraParte(e.target.value)} /></div>
          <div className="form-group" style={{ flex: 1 }}><label className="form-label" htmlFor="pg-otra-medio">Medio de la otra parte</label><select id="pg-otra-medio" className="inp" value={f.otraMedio} onChange={e => setF(v => ({ ...v, otraMedio: e.target.value }))}>{Object.entries(MEDIOS_DE_PAGO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
        </div>
        <div className="form-group"><label className="form-label" htmlFor="pg-recibe">{esCuadrilla ? "Responsable que recibió" : "Quién recibió (si no fue la misma persona)"}</label><input id="pg-recibe" className="inp" value={f.recibe} onChange={e => setF(v => ({ ...v, recibe: e.target.value }))} /></div>
        <label className="text-xs text-muted" style={{ display: "block", marginBottom: 8 }}>Comprobante (foto de la firma o de la transferencia) <input type="file" accept="image/*" capture="environment" aria-label="Comprobante del pago" onChange={foto} /></label>
        <input className="inp" aria-label="Nota del pago" placeholder="Nota (opcional)" value={f.nota} onChange={e => setF(v => ({ ...v, nota: e.target.value }))} style={{ marginBottom: 10 }} />
        {dice && <div className="text-sm" style={{ color: "var(--red)", marginBottom: 8 }}>{dice}</div>}
        <div style={{ display: "flex", gap: 8 }}><button className="btn btn-outline" style={{ flex: 1 }} onClick={() => onClose()}>No</button><button className="btn btn-accent" style={{ flex: 1 }} onClick={guardar}>Registrar pago</button></div>
      </div>
    </div>
  );
}

// Los renglones del PDF de un recibo: lo mismo que se ve en pantalla, en texto.
const renglonesDeRecibo = (d, entrego, emitido) => [
  { t: "AGROSELECTOS P&A", tam: 14, negrita: true },
  { t: d.clase === "cuadrilla" ? "CONSTANCIA DE ENTREGA AL RESPONSABLE DE CUADRILLA" : "RECIBO INTERNO DE PAGO", tam: 11, negrita: true },
  `${CLASES_DE_PERSONAL[d.clase]} · semana ${periodoCorto(d.desde, d.hasta)} · versión ${d.version}${d.sustituye ? ` (sustituye a la ${d.sustituye}: ${d.motivo})` : ""}`,
  { t: `${d.clase === "cuadrilla" ? "Cuadrilla" : "Nombre"}: ${d.a.nombre}${d.responsable ? ` · Responsable: ${d.responsable}` : ""}`, negrita: true, espacio: 8 },
  { t: "Día · Concepto y cómo se calculó · Importe", negrita: true, espacio: 8 },
  ...d.conceptos.map(c => `${fechaDicha(c.fecha)} · ${c.que}${c.como ? ` (${c.como})` : ""} · ${fmt(c.monto)}`),
  { t: `Lo que corresponde: ${fmt(d.saldo.corresponde)}`, negrita: true, espacio: 8 },
  ...(d.saldo.descuentos > 0 ? [`Retención y abonos a préstamo: - ${fmt(d.saldo.descuentos)}`] : []),
  `Entregado: ${fmt(d.saldo.entregado)}`,
  { t: `Pendiente: ${fmt(d.saldo.pendiente)}`, negrita: true },
  ...((d.pagos || []).length ? [{ t: `Entregas: ${d.pagos.map(p => `${fechaDicha(p.fecha)}: ${fmt(p.monto)} en ${(MEDIOS_DE_PAGO[p.medio] || p.medio).toLowerCase()}${p.recibe ? `, recibió ${p.recibe}` : ""}${p.comprobante ? " (con comprobante)" : " (sin comprobante)"}`).join(" · ")}`, espacio: 8 }] : []),
  ...((d.autorizaciones || []).length ? [`Autorizaciones: ${d.autorizaciones.join(" · ")}`] : []),
  { t: `Recibí: ______________________________        Entregó: ${entrego}`, espacio: 34 },
  { t: `${d.leyenda} Emitido el ${emitido} por ${entrego}.`, tam: 8, espacio: 14 },
];
// El archivo PDF guardado de un recibo (puede vivir dentro del registro o en el almacén de comprobantes).
function ArchivoPDF({ src, nombre }) {
  const [enlace, setEnlace] = useState(esReferencia(src) ? null : src);
  useEffect(() => { let vivo = true; if (!esReferencia(src)) { setEnlace(src); return undefined; } enlaceDeArchivo(src).then(u => { if (vivo) setEnlace(u || ""); }); return () => { vivo = false; }; }, [src]);
  if (!src) return null;
  if (enlace === "") return <div className="text-xs text-muted" style={{ marginBottom: 8 }}>El PDF de esta versión está guardado, pero no se puede abrir sin señal desde este teléfono.</div>;
  if (!enlace) return null;
  return <a className="btn btn-outline" style={{ width: "100%", marginBottom: 8, display: "block", textAlign: "center", textDecoration: "none" }} href={enlace} download={nombre}>Descargar el PDF de esta versión</a>;
}

// LOS DÍAS SIN REGISTRAR, dichos una vez por día (no una por persona) y con el camino a su tabla. Sale igual en Planta y
// en Asistencia. Quien no tiene El día (Finanzas) lee quién lo registra; no se le ofrece un botón que no puede abrir.
function DiasSinRegistrar({ hoy, hoySinNada, atrasados: todos, sinMarcas, abrirTabla, sinTrabajo = null, conLaHoja = false }) {
  const atrasados = todos.filter(f => !festivoEn(f));   // un festivo de ley tiene su propia tarjeta
  const conMarcasPendientes = [...sinMarcas.keys()].sort();
  if (!hoySinNada && !atrasados.length && !conMarcasPendientes.length) return null;
  const boton = (f, texto) => abrirTabla && <button key={f} className="btn btn-outline btn-sm" aria-label={texto} onClick={() => abrirTabla(f)}>{texto}</button>;
  return (
    <div className="card" role="region" aria-label="Días sin registrar" style={{ borderColor: atrasados.length || conMarcasPendientes.length ? "var(--gold)" : "var(--border)" }}>
      {atrasados.length > 0 && <>
        <div className="text-sm">El {diasConNombre(atrasados)}: no hay nada registrado de nadie. {conLaHoja ? "La semana ya se pagó con la raya de Excel: registrarlo no cambia el pago, sirve para que su costo llegue a la parcela donde se trabajó." : <>{atrasados.length === 1 ? "Ese día" : "Esos días"} todavía no {atrasados.length === 1 ? "cuenta" : "cuentan"} para el pago de la semana. Si se trabajó, se registra en la tabla de ese día, igual que hoy.</>}</div>
        {abrirTabla ? <div style={{ display: "flex", flexWrap: "wrap", gap: 6, margin: "8px 0 4px" }}>{atrasados.map(f => boton(f, `Registrar el ${diaConNombre(f)}`))}
          {sinTrabajo && atrasados.map(f => <NoSeTrabajo key={`no-${f}`} fecha={f} {...sinTrabajo} className="acc-link text-xs" style={{ padding: "0 6px" }} texto={`El ${diaConNombre(f)} no se trabajó`} />)}</div>
          : <div className="text-xs text-muted" style={{ marginTop: 4 }}>Lo registra quien lleva el rancho, en El día, en la tabla por cortes.</div>}
      </>}
      {conMarcasPendientes.map(f => { const k = sinMarcas.get(f).size; return <div key={f} className="flex-b" style={{ gap: 8, flexWrap: "wrap", marginTop: atrasados.length ? 8 : 0 }}>
        <span className="text-sm" style={{ flex: "1 1 220px" }}>El {diaConNombre(f)}: {k === 1 ? "1 persona está pintada" : `${k} personas están pintadas`} en la tabla y no {k === 1 ? "tiene" : "tienen"} entrada ni salida. {conLaHoja ? "Ya se pagó con la raya de Excel; sin sus marcas, su costo no llega a la parcela." : `Ese día todavía no ${k === 1 ? "le" : "les"} cuenta.`}</span>
        {abrirTabla && <span style={{ flex: "0 0 auto" }}>{boton(f, `Abrir la tabla del ${diaConNombre(f)}`)}</span>}</div>; })}
      {hoySinNada && <div className="flex-b" style={{ gap: 8, flexWrap: "wrap", marginTop: atrasados.length || conMarcasPendientes.length ? 8 : 0 }}>
        <span className="text-sm text-muted" style={{ flex: "1 1 220px" }}>Hoy ({diaConNombre(hoy)}) todavía no hay nada registrado.</span>
        {abrirTabla && <span style={{ flex: "0 0 auto" }}>{boton(hoy, "Registrar el trabajo de hoy")}</span>}</div>}
    </div>
  );
}

// El cierre de la semana, y aparte la confirmación de los pagos. Cerrar guarda
// una foto del cálculo; lo que cambie después se enseña como diferencia.
function CierreSemana({ data, add, session, ini, fin, renglones, sinPoner = "" }) {
  const quien = quienDe(session);
  // Cerrar pide SU permiso («cerrar la semana»), asignado a una cuenta por un administrador y comprobado por la base.
  const s = estadoDeSemana(data.eventos, ini, fin), puede = seOfrece(session, "cerrar_semana");
  const [motivo, setMotivo] = useState(""); const [nota, setNota] = useState(""); const [dice, setDice] = useState(""); const [hist, setHist] = useState(false);
  const dif = diferenciasDelCierre(s.estado === "cerrada" ? s.cierre : null, renglones);
  const base = () => ({ eventos: data.eventos, desde: ini, hasta: fin, quien, permitido: puedeOp("cerrar_semana"), cuando: new Date().toISOString(), fecha: today() });
  const hacer = (r) => { if (!r.ok) { setDice(r.dice); return; } add("eventos", r.evento); setMotivo(""); setNota(""); setDice(""); };
  const total = sumarDinero(renglones.map(r => r.corresponde));
  if (s.estado === "abierta" && renglones.length === 0) return null;
  const ultimaReap = s.reaperturas[s.reaperturas.length - 1];
  return (
    <div className="card" style={s.estado === "cerrada" ? { borderColor: "var(--accent)" } : undefined}>
      <div className="flex-b"><div className="card-title" style={{ marginBottom: 0 }}>{s.estado === "cerrada" ? `Cálculo cerrado · versión ${s.cierre.version}` : s.estado === "reabierta" ? "Semana reabierta" : "Semana abierta"}</div><span className="font-bold">{fmt(s.estado === "cerrada" ? s.cierre.datos.total : total)}</span></div>
      {s.estado === "abierta" && <div className="text-xs text-muted" style={{ margin: "6px 0 10px" }}>Cerrar guarda cómo quedó el cálculo de la semana. No registra ningún pago: los pagos se confirman después, aparte.</div>}
      {s.estado === "reabierta" && <div className="text-xs text-muted" style={{ margin: "6px 0 10px" }}>La reabrió {ultimaReap.quien?.nombre} el {fechaDicha(ultimaReap.fecha)}: {ultimaReap.datos.motivo}. La versión {s.cierre.version} se conserva.</div>}
      {s.estado === "cerrada" && <div className="text-xs text-muted" style={{ margin: "6px 0 10px" }}>Lo cerró {s.cierre.quien?.nombre} el {fechaDicha(s.cierre.fecha)}{s.cierre.datos.motivo ? ` · ${s.cierre.datos.motivo}` : ""}.</div>}
      {dif.hay && <div style={{ borderLeft: "3px solid var(--gold)", paddingLeft: 10, marginBottom: 10 }}>
        <div className="text-sm font-bold">Después del cierre cambió {fmt(dif.total)}</div>
        {dif.lista.map(x => <div key={`${x.a.tipo}${x.a.id}`} className="text-xs text-muted">{x.a.nombre}: al cerrar eran {fmt(x.era)}, hoy son {fmt(x.es)}</div>)}
        {historialDeDecisiones(data.eventos || [], { desde: ini, hasta: fin }).filter(d => (d.capturado > s.cierre.capturado && d.estado !== "por_validar" && d.estado !== "rechazada") || (d.cancelada && d.cancelada.cuando > s.cierre.capturado)).map(d => <div key={d.ev} className="text-xs" style={{ marginTop: 2 }}>Después del cierre, {d.cancelada && d.cancelada.cuando > s.cierre.capturado ? `${d.cancelada.por} canceló una decisión («${d.cancelada.motivo}»)` : `${d.quien} decidió «${PAGO_DE_JORNADA[d.pago] || d.pago}» («${d.motivo}»)`} sobre el día {fechaDicha(d.fecha)}.</div>)}
        <div className="text-xs text-muted">El cierre no se cambia solo. O se reabre y se cierra otra vez, o esta diferencia queda a la vista como ajuste.</div>
      </div>}
      {s.estado === "cerrada" && (s.confirmacion
        ? <div className="text-sm" style={{ marginBottom: 10 }}>Pagos confirmados por {s.confirmacion.quien?.nombre} el {fechaDicha(s.confirmacion.fecha)}: entregado {fmt(s.confirmacion.datos.entregado)}{s.confirmacion.datos.pendiente > 0 ? ` · quedó pendiente ${fmt(s.confirmacion.datos.pendiente)}` : ""}{s.confirmacion.datos.nota ? ` · ${s.confirmacion.datos.nota}` : ""}</div>
        : <div className="text-sm" style={{ marginBottom: 10, color: "var(--gold)" }}>Los pagos de esta semana todavía no se han confirmado.</div>)}
      {puede && s.estado !== "cerrada" && <>
        {s.estado === "reabierta" && <input className="inp" aria-label="Qué cambió en este cierre" placeholder="Qué cambió respecto al cierre anterior" value={motivo} onChange={e => setMotivo(e.target.value)} style={{ marginBottom: 8 }} />}
        <button className="btn btn-accent" style={{ width: "100%" }} onClick={() => (sinPoner ? setDice(sinPoner) : hacer(cerrarSemana({ ...base(), renglones, motivo })))}>{s.estado === "reabierta" ? `Cerrar otra vez (versión ${s.cierres.length + 1})` : "Cerrar el cálculo de la semana"}</button>
      </>}
      {puede && s.estado === "cerrada" && <>
        {!s.confirmacion && <><input className="inp" aria-label="Nota de la confirmación" placeholder="Nota (obligatoria si queda algo pendiente)" value={nota} onChange={e => setNota(e.target.value)} style={{ marginBottom: 8 }} />
          <button className="btn btn-accent" style={{ width: "100%", marginBottom: 8 }} onClick={() => hacer(confirmarPagos({ ...base(), renglones, nota }))}>Confirmar los pagos de la semana</button></>}
        <input className="inp" aria-label="Por qué se reabre" placeholder="Para reabrir: por qué" value={motivo} onChange={e => setMotivo(e.target.value)} style={{ marginBottom: 8 }} />
        <button className="btn btn-outline" style={{ width: "100%" }} onClick={() => hacer(reabrirSemana({ ...base(), motivo }))}>Reabrir la semana</button>
      </>}
      {!puede && <div className="text-xs text-muted">La semana la cierra quien tiene ese permiso. Lo asigna un administrador a una cuenta, en Arranque, en Cuentas.</div>}
      {dice && <div className="text-sm" style={{ color: "var(--red)", marginTop: 8 }}>{dice}</div>}
      {(s.cierres.length > 0) && <button className="acc-link" style={{ marginTop: 8 }} onClick={() => setHist(h => !h)}>{hist ? "Ocultar historial" : "Ver historial del cierre"}</button>}
      {hist && [...s.cierres.map(c => ({ cuando: c.cuando, dice: `Cierre versión ${c.version}: ${fmt(c.datos.total)} · ${c.quien?.nombre} · ${fechaDicha(c.fecha)}${c.datos.motivo ? ` · ${c.datos.motivo}` : ""}` })),
        ...s.reaperturas.map(c => ({ cuando: c.cuando, dice: `Reapertura: ${c.datos.motivo} · ${c.quien?.nombre} · ${fechaDicha(c.fecha)}` })),
        ...s.confirmaciones.map(c => ({ cuando: c.cuando, dice: `Confirmación de pagos: entregado ${fmt(c.datos.entregado)}, pendiente ${fmt(c.datos.pendiente)} · ${c.quien?.nombre} · ${fechaDicha(c.fecha)}` }))]
        .sort((a, b) => a.cuando.localeCompare(b.cuando)).map((h, k) => <div key={k} className="text-xs text-muted">{h.dice}</div>)}
    </div>
  );
}

// El catálogo oficial de salarios mínimos: se ve año por año, con la publicación de donde sale, y se le agrega el del año nuevo.
function SalariosMinimos({ data, add, session }) {
  const hoy = today(), cat = catalogoSM(data.eventos), zona = ajusteVigente(data.eventos, "zona_salario_minimo").valor, hoyVale = salarioMinimoEn(hoy, zona, data.eventos), alerta = alertaDeSalarioMinimo(hoy, zona, data.eventos);
  const leerEvidencia = (e) => { const a = e.target.files?.[0]; if (!a) return; const r = new FileReader(); r.onload = () => setF(x => (x ? { ...x, evidencia: r.result } : x)); r.readAsDataURL(a); };
  const [f, setF] = useState(null); const [dice, setDice] = useState(""); const [avisos, setAvisos] = useState([]); const [todo, setTodo] = useState(false);
  const puede = add && seOfrece(session, "cambiar_reglas");
  const guardar = () => {
    const r = capturarSalarioMinimo({ permitido: puedeOp("cambiar_reglas"), eventos: data.eventos, ...f, quien: quienDe(session), cuando: new Date().toISOString(), fecha: hoy });
    if (!r.ok) { setDice(r.dice); return; }
    add("eventos", r.evento); setF(null); setDice(""); setAvisos(r.avisos || []);
  };
  const filas = todo ? [...cat].reverse() : [...cat].reverse().slice(0, 3);
  return (
    <div className="card" style={alerta ? { borderColor: alerta.nivel === "urgente" ? "var(--red)" : "var(--gold)" } : undefined}>
      <div className="card-title">Salarios mínimos oficiales</div>
      {alerta?.nivel === "aviso" && <div className="text-sm" style={{ color: "var(--gold)", marginBottom: 8 }}>{alerta.dice}</div>}
      <div className="text-xs text-muted" style={{ marginBottom: 8 }}>Los fija cada año la Comisión Nacional de los Salarios Mínimos y se publican en el Diario Oficial. Cada cálculo usa el vigente en su fecha, no el de hoy. Al rancho le toca: <b>{ZONAS_SM[zona]}</b>.</div>
      {hoyVale.monto == null
        ? <div className="text-sm" style={{ color: "var(--gold)", marginBottom: 8 }}>{hoyVale.dice} Mientras tanto, lo que dependa de él (la prima de antigüedad) queda por revisar.</div>
        : <div className="mo-act"><span><b>Vigente hoy</b><div className="text-xs text-muted">desde el {fechaDicha(hoyVale.desde)} · {hoyVale.fuente}</div></span><span /><b>{fmt(hoyVale.monto)}</b></div>}
      {filas.map(c => (
        <div key={c.desde} className="mo-act">
          <span>Desde el {fechaDicha(c.desde)}<div className="text-xs text-muted">frontera norte {fmt(c.frontera)} · {c.fuente}{c.porConfirmar ? " · anunciado, falta el DOF" : ""}{c.origen === "capturado" ? ` · lo capturó ${c.por} el ${fechaDicha(c.capturado)}${c.liga ? ` · ${c.liga}` : ""}${c.evidencia ? " · con la publicación guardada" : ""}` : c.verificado === "tabla" ? " · cotejado con la tabla de la Comisión" : ""}{c.anteriores.length ? ` · antes decía ${c.anteriores.map(a => fmt(a.general)).join(", ")}` : ""}</div></span><span /><b>{fmt(c.general)}</b>
        </div>))}
      {cat.length > 3 && <button className="acc-link" onClick={() => setTodo(!todo)}>{todo ? "Ver sólo los últimos" : `Ver los ${cat.length} años`}</button>}
      {avisos.map((a, k) => <div key={k} className="text-xs" style={{ color: "var(--gold)", marginTop: 4 }}>{a}</div>)}
      {puede && !f && <div className="acc-row" style={{ marginTop: 8 }}><button onClick={() => { setF({ desde: `${Number(cat[cat.length - 1].desde.slice(0, 4)) + 1}-01-01`, general: "", frontera: "", fuente: "", liga: "", evidencia: null }); setDice(""); setAvisos([]); }}>Agregar o corregir un año</button></div>}
      {f && <div style={{ marginTop: 8 }}>
        <div className="form-group"><label className="form-label" htmlFor="sm-desde">Rige desde</label><input id="sm-desde" type="date" className="inp" value={f.desde} onChange={e => setF(x => ({ ...x, desde: e.target.value }))} /></div>
        <div className="form-group"><label className="form-label" htmlFor="sm-gral">Salario mínimo general por día ($)</label><input id="sm-gral" type="number" inputMode="decimal" className="inp" value={f.general} onChange={e => setF(x => ({ ...x, general: e.target.value }))} /></div>
        <div className="form-group"><label className="form-label" htmlFor="sm-front">Zona Libre de la Frontera Norte por día ($)</label><input id="sm-front" type="number" inputMode="decimal" className="inp" value={f.frontera} onChange={e => setF(x => ({ ...x, frontera: e.target.value }))} /></div>
        <div className="form-group"><label className="form-label" htmlFor="sm-fuente">Publicación oficial de donde sale (o el anuncio, si aún no sale en el DOF)</label><input id="sm-fuente" className="inp" placeholder="Ej: Resolución de la CONASAMI, DOF 09/12/2026" value={f.fuente} onChange={e => setF(x => ({ ...x, fuente: e.target.value }))} /></div>
        <div className="form-group"><label className="form-label" htmlFor="sm-liga">Liga a la publicación en el Diario Oficial</label><input id="sm-liga" className="inp" inputMode="url" placeholder="https://www.dof.gob.mx/…" value={f.liga} onChange={e => setF(x => ({ ...x, liga: e.target.value }))} /></div>
        <label className="text-xs text-muted" style={{ display: "block", marginBottom: 8 }}>O una foto o el PDF de la publicación <input type="file" accept="image/*,application/pdf" aria-label="Evidencia de la publicación oficial" onChange={leerEvidencia} />{f.evidencia ? " · lista" : ""}</label>
        <div className="text-xs text-muted" style={{ marginBottom: 6 }}>Si ya salió en el Diario Oficial, copia los importes de ahí. Si todavía no sale, escribe el anuncio de donde sale (por ejemplo: Anuncio de la CONASAMI, 7 dic 2026) con su liga: queda como «anunciado, falta el DOF» y vale para las cuentas; cuando salga, lo vuelves a capturar con esa publicación. Hace falta la liga oficial o la foto: es la evidencia. Lo que había para esa fecha no se borra: queda como historial.</div>
        {dice && <div className="text-sm" style={{ color: "var(--red)", marginBottom: 6 }}>{dice}</div>}
        <div className="acc-row"><button onClick={guardar}>Guardar en el catálogo</button><button onClick={() => { setF(null); setDice(""); }}>Cancelar</button></div>
      </div>}
    </div>);
}

function PanelPrestaciones({ data, add, upd, session, abrir = null, onIr }) {
  const quien = quienDe(session), hoy = today();
  const puedeDet = seOfrece(session, "determinar_prestaciones"), puedePagar = seOfrece(session, "autorizar_pagos"), admin = session.role === "admin";
  const pr = data.prestaciones || { cuentas: [], reglas: {}, inicio: hoy, repetidas: [], remuneraciones: new Map() };
  const remDe = (id) => (pr.remuneraciones && pr.remuneraciones.get ? pr.remuneraciones.get(id) : null) || [];
  const [cond, setCond] = useState(null);     // { persona, sec, f }
  const [det, setDet] = useState(null);       // { persona, concepto, periodo, corte, monto, autorizo }
  const [ini, setIni] = useState(null);       // { persona, concepto, periodo, monto, dias, corte, fundamento, responsable, foto }
  const [pago, setPago] = useState(null);     // { persona, d, monto, medio, nota }
  const [abre, setAbre] = useState(null); const [dice, setDice] = useState(""); const [avisos, setAvisos] = useState([]);
  const [bj, setBj] = useState(null);         // { c, persona, causa, ultimoDia, detalle, autorizo, filas, fotos }
  const [pb, setPb] = useState(null);         // { c, monto, medio, recibe, foto }
  const propuestaDe = (b) => (b.causa && b.ultimoDia ? proponerBaja({ persona: b.persona, causa: b.causa, fecha: b.ultimoDia, cuenta: b.c, reglas: pr.reglas, remuneraciones: remDe(b.persona.id), minimo: salarioMinimoEn(b.ultimoDia, pr.reglas.zonaSM, data.eventos), bonificaciones: (data.bonificaciones || []).filter(x => x.trabajadorId === b.persona.id), bonos: (data.bonos || []).filter(x => x.personaId === b.persona.id) }) : null);
  const ponBaja = (cambio) => setBj(b => { const n = { ...b, ...cambio }; const p = propuestaDe(n); return { ...n, filas: p?.ok ? p.conceptos.map(k => ({ clave: k.clave, incluir: k.sugerido ?? k.aplica !== "no", monto: k.monto == null ? "" : String(k.monto), nota: "" })) : [] }; });
  const propB = bj ? propuestaDe(bj) : null;
  const renglonesDeBaja = (d) => [{ t: "AGROSELECTOS P&A", tam: 14, negrita: true }, { t: `${NOMBRE_DE_BAJA[d.da].split(" (")[0].toUpperCase()} — CÁLCULO INTERNO`, tam: 11, negrita: true },
    { t: `${d.nombre} · ${CAUSAS_DE_BAJA[d.causa].nombre}${d.detalle ? ` (${d.detalle})` : ""} · último día de trabajo: ${fechaDicha(d.fecha)}`, espacio: 8 },
    ...(d.bases ? [`Bases del cálculo: salario por día ${d.bases.salarioDia == null ? "sin dato" : fmt(d.bases.salarioDia)} · salario integrado ${d.bases.salarioIntegrado == null ? "sin dato" : fmt(d.bases.salarioIntegrado)}${d.bases.salarioIntegrado != null && d.bases.integradoCompleto === false ? " (piso: faltaba información)" : ""} · salario mínimo vigente ese día ${d.bases.salarioMinimo == null ? "sin dato" : fmt(d.bases.salarioMinimo)} · ${d.bases.anios} años de servicio`] : []),
    ...((d.bases?.partes || []).length ? [`Salario integrado, por partes: ${d.bases.partes.map(x => `${x.nombre} ${fmt(x.porDia)} (${x.base})`).join(" + ")}`] : []),
    ...((d.bases?.falta || []).length ? [`Información que faltaba al calcular: ${d.bases.falta.join("; ")}`] : []),
    { t: "Concepto · importe confirmado · lo que propuso la app y en qué se apoya", negrita: true, espacio: 8 },
    ...d.conceptos.map(k => `${k.nombre}${k.nota ? ` (${k.nota})` : ""}: ${fmt(k.monto)} · propuesto ${k.propuesto == null ? "sin cifra" : fmt(k.propuesto)}${k.fundamento ? ` · ${k.fundamento}` : ""}${k.aplica === "revisar" ? " · marcado por revisar" : ""}${k.explica ? ` · ${k.explica}` : ""}`),
    { t: `Total: ${fmt(d.total)}`, negrita: true, espacio: 8 }, `Autorizó: ${d.autorizo}`,
    { t: "Recibí de conformidad: ______________________________", espacio: 34 },
    { t: `Documento interno de AgroGestión. Es el cálculo con que se determinó esta terminación; no sustituye el recibo, el convenio ni los comprobantes que la ley pida. Emitido el ${fechaDicha(hoy)} por ${session.nombre || ""}.`, tam: 8, espacio: 14 }];
  const guardarBaja = () => {
    const r = registrarBaja({ permitido: puedeOp("determinar_prestaciones"), eventos: data.eventos, persona: bj.persona, causa: bj.causa, ultimoDia: bj.ultimoDia, detalle: bj.detalle, conceptos: bj.filas.filter(f => f.incluir).map(f => ({ clave: f.clave, monto: f.monto, nota: f.nota })),
      propuesta: propB?.ok ? propB : null, autorizo: bj.autorizo, evidencias: bj.fotos, pdf: (d) => pdfComoDataUrl(renglonesDeBaja(d)), quien, cuando: new Date().toISOString(), fecha: hoy });
    if (!r.ok) { setDice(r.dice); return; }
    add("eventos", r.evento); setBj(null); setDice(""); setAvisos(r.avisos);
  };
  const guardarPagoBaja = () => {
    const r = pagarBaja({ permitido: puedeOp("autorizar_pagos"), eventos: data.eventos, baja: pb.c.liquidacion.evento, monto: pb.monto, medio: pb.medio, recibe: pb.recibe, comprobante: pb.foto || null, quien, cuando: new Date().toISOString(), fecha: hoy });
    if (!r.ok) { setDice(r.dice); return; }
    add("eventos", r.evento); setPb(null); setDice(""); setAvisos(r.avisos);
  };
  const fichaDe = (c) => { const sec = c.tipo === "encargado" ? "encargados" : "trabajadores"; return { sec, persona: (data[sec] || []).find(x => x.id === c.personaId) }; };
  const abrirCond = (c) => { const { sec, persona } = fichaDe(c); if (!persona) return; const p = persona.prestaciones || {};
    setCond({ persona, sec, f: { fechaIngreso: persona.fechaIngreso || "", relacionLaboral: persona.relacionLaboral || "", aguinaldoDias: p.aguinaldoDias ?? "", primaPct: p.primaPct ?? "", vacacionesDias: p.vacacionesDias ?? "", baseAguinaldo: p.baseAguinaldo ?? "", baseVacaciones: p.baseVacaciones ?? "", sin: !!p.sin, sinPorque: p.sinPorque || "" }, per: percepcionesDe(persona).lista.map(x => ({ ...x, monto: x.monto ?? "" })), perRevisado: !!percepcionesDe(persona).revisado, perCambio: false }); setDice(""); };
  const guardarCond = () => {
    const f = cond.f, num = (v) => (v === "" || v == null ? undefined : Number(v));
    if (f.fechaIngreso && f.fechaIngreso > hoy) { setDice("La fecha de ingreso no puede ser después de hoy."); return; }
    if (f.sin && !f.sinPorque.trim()) { setDice("Falta decir por qué no genera prestaciones aquí. Cobrar por destajo no es una razón: quien cobra así también puede tener derechos."); return; }
    const lista = [];
    for (const x of cond.per) { const v = validarPercepcion(x, hoy); if (!v.ok) { setDice(`${x.nombre || CLASES_PERCEPCION[x.clase] || "Una percepción"}: ${v.dice}`); return; } lista.push(v.percepcion); }
    const antes = percepcionesDe(cond.persona);
    // «Revisado» lleva fecha y nombre: es alguien diciendo "esto es todo lo que recibe". Si no se tocó, se queda como estaba.
    const percepciones = cond.perCambio || lista.length || antes.revisado ? { lista, ...(cond.perRevisado ? (cond.perCambio || !antes.revisado ? { revisado: hoy, por: session.nombre || "" } : { revisado: antes.revisado, por: antes.por }) : {}) } : undefined;
    const { _tipo, ...persona } = cond.persona;
    upd(cond.sec, { ...persona, percepciones, fechaIngreso: f.fechaIngreso || undefined, relacionLaboral: f.relacionLaboral || undefined,
      prestaciones: { ...(persona.prestaciones || {}), aguinaldoDias: num(f.aguinaldoDias), primaPct: num(f.primaPct), vacacionesDias: num(f.vacacionesDias), baseAguinaldo: num(f.baseAguinaldo), baseVacaciones: num(f.baseVacaciones), sin: f.sin || undefined, sinPorque: f.sin ? f.sinPorque.trim() : undefined } });
    setCond(null);
  };
  const periodos = (d) => (d?.persona?.fechaIngreso && d.concepto && CONCEPTOS_PRESTACION[d.concepto] ? periodosDePrestacion(d.persona.fechaIngreso, d.concepto, [d.concepto === "aguinaldo" ? pr.inicioAguinaldo || pr.inicio : pr.inicio, d.persona.fechaIngreso].sort().pop(), hoy) : []);
  const propuesta = det && det.concepto && det.periodo && det.corte ? proponerPrestacion(det.persona, det.concepto, det.periodo, det.corte, pr.reglas, remDe(det.persona.id)) : null;
  const guardarDet = () => {
    const r = determinarPrestacion({ permitido: puedeOp("determinar_prestaciones"), eventos: data.eventos, persona: det.persona, concepto: det.concepto, periodo: det.periodo, corte: det.corte, monto: det.monto, dias: propuesta?.ok ? propuesta.dias : null, base: propuesta?.ok ? propuesta.base : null,
      calculo: propuesta?.ok ? `Propuesta de la app: ${fmt(propuesta.monto)} = ${propuesta.explica}` : "", autorizo: det.autorizo, quien, cuando: new Date().toISOString(), fecha: hoy });
    if (!r.ok) { setDice(r.dice); return; }
    add("eventos", r.evento); setDet(null); setDice("");
  };
  const guardarIni = () => {
    const r = capturarSaldoInicial({ permitido: puedeOp("determinar_prestaciones"), eventos: data.eventos, persona: ini.persona, concepto: ini.concepto, periodo: ini.periodo, monto: ini.monto, dias: ini.dias, corte: ini.corte, fundamento: ini.fundamento, responsable: ini.responsable, evidencia: ini.foto || null, quien, cuando: new Date().toISOString(), fecha: hoy });
    if (!r.ok) { setDice(r.dice); return; }
    add("eventos", r.evento); setIni(null); setDice(""); setAvisos(r.avisos);
  };
  const guardarPago = () => {
    const r = pagarPrestacion({ permitido: puedeOp("autorizar_pagos"), eventos: data.eventos, persona: pago.persona, concepto: pago.d.datos.concepto, periodo: pago.d.datos.periodo, monto: pago.monto, medio: pago.medio, nota: pago.nota, comprobante: pago.foto || null, quien, cuando: new Date().toISOString(), fecha: hoy });
    if (!r.ok) { setDice(r.dice); return; }
    add("eventos", r.evento); setPago(null); setDice(""); setAvisos(r.avisos);
  };
  const leerFoto = (pon) => (e) => { const x = e.target.files?.[0]; if (!x) return; const fr = new FileReader(); fr.onload = () => pon(v => ({ ...v, foto: fr.result })); fr.readAsDataURL(x); };
  const N = CONCEPTOS_DE_SALDO;
  return (<>
    <div className="text-xs text-muted mb-2" style={{ paddingLeft: 4 }}>Aguinaldo, vacaciones y prima vacacional se van generando día con día; nadie los captura. Lo que cada quien ya traía antes de la fecha de corte se captura como saldo inicial (con su fundamento y su evidencia) y no se carga a las parcelas de hoy. Determinar o pagar después no vuelve a cargar nada al costo. La ley es el mínimo; cada persona puede tener mejores condiciones. Es control interno: no sustituye la revisión de quien lleve las obligaciones con el personal.</div>
    <div className="card" style={pr.corteDeclarado ? undefined : { borderColor: "var(--gold)" }}><div className="text-sm">{pr.corteDeclarado ? `Fecha de corte: ${fechaDicha(pr.inicio)}. De ese día en adelante el costo de las prestaciones es de AgroGestión; lo anterior es saldo inicial.` : `Todavía no se ha declarado la fecha de corte. Mientras tanto, las vacaciones y su prima se llevan desde el primer día con registros (${fechaCorta(pr.inicio)})${pr.inicioAguinaldo !== pr.inicio ? `, y el aguinaldo desde que la app tiene la nómina (${fechaCorta(pr.inicioAguinaldo)}), porque se paga completo al final del año` : " y el aguinaldo también"}. Se declara abajo, en las reglas.`}</div></div>
    {avisos.map((a, k) => <div key={k} className="card" style={{ borderColor: "var(--gold)" }}><div className="text-sm">{a}</div></div>)}
    {pr.repetidas.length > 0 && <div className="card" style={{ borderColor: "var(--red)" }}><div className="text-sm">Hay {pr.repetidas.length}{enPlural(" registro(s) repetido(s) para el mismo periodo (se capturaron en dos aparatos). Cuenta el más reciente; hay que cancelar el otro.", pr.repetidas.length)}</div></div>}
    <AguinaldoDeTodos data={data} add={add} session={session} abierto={abrir === "aguinaldo"} onNav={onIr} />
    {pr.cuentas.length === 0 && <div className="card"><div className="text-sm text-muted">Todavía no hay personal dado de alta.</div></div>}
    {pr.cuentas.map(c => { const lista = Object.keys(N).map(k => [k, c.conceptos[k]]).filter(([k, x]) => k !== "otra" || x.saldoInicial !== 0 || x.pagado !== 0); const porRev = c.porRevisar.filter(r => !r.previo); return (
      <div key={c.personaId} className="card" style={{ padding: 14 }}>
        <div className="flex-b"><div><div className="font-bold">{c.nombre}{c.tipo === "encargado" ? " · encargado" : ""}</div>
          <div className="text-xs text-muted">{c.cond.ingreso ? `Ingresó el ${fechaDicha(c.cond.ingreso)} · ${c.antiguedad} año${c.antiguedad === 1 ? "" : "s"} cumplido${c.antiguedad === 1 ? "" : "s"}` : "Sin fecha de ingreso"} · {RELACIONES[c.cond.relacion]}{!c.cond.fijo ? " · cobra por lo que hace: su base es el promedio de lo que gana" : ""}</div></div>
          <div style={{ textAlign: "right" }}><div className="li-val">{fmt(sumarDinero(lista.map(([, x]) => x.pendiente)))}</div><div className="text-xs text-muted">pendiente</div></div></div>
        {c.porque && <div className="text-sm" style={{ color: "var(--gold)", marginTop: 6 }}>{c.porque}</div>}
        {c.liquidacion && <div style={{ marginTop: 8, padding: 10, border: "1px solid var(--accent)", borderRadius: 10 }}>
          <div className="mo-act"><span><b>{NOMBRE_DE_BAJA[c.liquidacion.evento.datos.da].split(" (")[0]}</b> · {CAUSAS_DE_BAJA[c.liquidacion.evento.datos.causa].nombre.toLowerCase()}</span><span /><b>{fmt(c.liquidacion.total)}</b></div>
          <div className="text-xs text-muted">Último día de trabajo: {fechaDicha(c.liquidacion.evento.datos.fecha)} · autorizó {c.liquidacion.evento.datos.autorizo} · pagado {fmt(c.liquidacion.pagado)} · pendiente {fmt(c.liquidacion.pendiente)}{(c.liquidacion.evento.datos.evidencias || []).length ? enPlural(` · ${c.liquidacion.evento.datos.evidencias.length} documento(s)`) : " · sin documentos"}</div>
          {c.liquidacion.filas.map(f => <div key={f.clave} className="text-xs">{f.nombre}{f.nota ? ` (${f.nota})` : ""}: {fmt(f.monto)}{f.propio ? ` · ya generado ${fmt(f.yaGenerado)} · al costo sólo ${fmt(f.ajuste)}` : " · costo nuevo de ese día"}{f.aplica === "revisar" ? " · estaba por revisar" : ""}</div>)}
          {c.liquidacion.pagos.map(p => <div key={p.id} className="text-xs text-muted">Pago del {fechaDicha(p.fecha)}: {fmt(p.datos.monto)} en {(MEDIOS_DE_PAGO[p.datos.medio] || p.datos.medio).toLowerCase()}{p.datos.recibe ? ` · recibió ${p.datos.recibe}` : ""}{p.datos.comprobante ? "" : " · sin comprobante"}</div>)}
          <ArchivoPDF src={c.liquidacion.evento.datos.pdf} nombre={`baja-${c.nombre}-${c.liquidacion.evento.datos.fecha}.pdf`.replace(/\s+/g, "-")} />
          {puedePagar && c.liquidacion.pendiente > 0 && <button className="btn btn-outline btn-sm" style={{ width: "100%" }} onClick={() => { setPb({ c, monto: String(c.liquidacion.pendiente), medio: "efectivo", recibe: c.nombre }); setDice(""); }}>Registrar pago de la baja</button>}
        </div>}
        {porRev.length > 0 && <div className="text-sm" style={{ color: "var(--gold)", marginTop: 6 }}>Pendiente de revisión: {[...new Set(porRev.map(r => r.mes))].length}{enPlural(" mes(es) sin calcular porque ", [...new Set(porRev.map(r => r.mes))].length)}{porRev[0].porque}. No vale cero: falta el dato.</div>}
        {lista.map(([k, x]) => (
          <div key={k} style={{ marginTop: 8, paddingTop: 8, borderTop: "1px solid var(--border-soft)" }}>
            <div className="mo-act"><span>{N[k]}{x.estimado ? " · por revisar" : ""}</span><span /><b>{fmt(x.pendiente)}</b></div>
            <div className="text-xs text-muted">saldo inicial {fmt(x.saldoInicial)}{k !== "otra" ? ` · generado después ${fmt(x.generado)}` : ""}{x.ajustes !== 0 ? ` · ajustes ${fmt(x.ajustes)}` : ""}{x.determinado > 0 ? ` · determinado ${fmt(x.determinado)}` : ""}{x.disfrutado > 0 ? ` · disfrutado ${fmt(x.disfrutado)}` : ""} · pagado {fmt(x.pagado)}</div>
            {x.saldoInicial === 0 && x.referenciaAntes > 0 && <div className="text-xs text-muted">Antes del corte, con sus condiciones de hoy, se habrían generado {fmt(x.referenciaAntes)}. Es sólo una referencia: no es saldo mientras nadie lo capture.</div>}
            {x.iniciales.map(d => <div key={d.id} className="mo-act"><span className="text-xs">Saldo inicial · {nombreDePeriodo(d.datos.periodo)}: {d.datos.monto != null ? fmt(d.datos.monto) : ""}{d.datos.dias != null ? enPlural(` ${d.datos.dias} día(s)`) : ""} al {fechaDicha(d.datos.corte)} · responde {d.datos.responsable}{d.datos.evidencia ? "" : " · sin evidencia"}<div className="text-muted">{d.datos.fundamento}</div></span><span />{puedePagar && d.datos.monto > 0 && !x.determinadas.some(z => z.datos.periodo === d.datos.periodo) && <button className="acc-link" onClick={() => { setPago({ persona: fichaDe(c).persona, d, monto: "", medio: "efectivo", nota: "" }); setDice(""); }}>Pagar</button>}</div>)}
            {x.determinadas.map(d => <div key={d.id} className="mo-act"><span className="text-xs">{nombreDePeriodo(d.datos.periodo)}: {fmt(d.datos.monto)} al {fechaDicha(d.datos.corte)} · autorizó {d.datos.autorizo}</span><span />{puedePagar && <button className="acc-link" onClick={() => { setPago({ persona: fichaDe(c).persona, d, monto: "", medio: "efectivo", nota: "" }); setDice(""); }}>Pagar</button>}</div>)}
          </div>))}
        {c.dias && <div className="text-xs text-muted" style={{ marginTop: 8 }}>Vacaciones: {diasQueLeTocan(c.dias).replace(/^C/, "c")} Ha tomado {c.dias.tomados}{c.dias.deLaRaya > 0 ? ` (${c.dias.deLaRaya === c.dias.tomados ? "lo dice" : `${c.dias.deLaRaya} lo${c.dias.deLaRaya === 1 ? "" : "s"} dice`} la raya)` : ""}. {c.dias.pendientes == null ? "No se sabe cuántos días traía pendientes de antes: se capturan como saldo inicial de vacaciones." : enPlural(`Le queda(n) ${c.dias.pendientes} día(s) por disfrutar.`)}</div>}
        {abre === c.personaId && c.renglones.filter(r => !r.previo).map((r, k) => <div key={k} className="text-xs text-muted">{Alza(mesEnPalabras(r.mes))} · {N[r.concepto]}{r.ajuste ? " (ajuste)" : ""}: {fmt(r.monto)} — {r.explica}{r.revisar ? ` · por revisar: ${r.revisar}` : ""}</div>)}
        <div className="jor-acc">
          {!c.porque && <button onClick={() => setAbre(abre === c.personaId ? null : c.personaId)}>{abre === c.personaId ? "Ocultar la cuenta" : "Ver mes por mes"}</button>}
          {admin && <button onClick={() => abrirCond(c)}>{c.cond.ingreso ? "Condiciones" : "Poner fecha de ingreso"}</button>}
          {puedeDet && <button onClick={() => { setIni({ persona: fichaDe(c).persona, concepto: "", periodo: "", monto: "", dias: "", corte: sumarDias(pr.inicio, -1), fundamento: "", responsable: "", foto: null }); setDice(""); }}>Saldo inicial</button>}
          {puedeDet && !c.porque && !c.liquidacion && <button onClick={() => { setDet({ persona: fichaDe(c).persona, concepto: "", periodo: "", corte: hoy, monto: "", autorizo: "" }); setDice(""); }}>Determinar</button>}
          {puedeDet && !c.liquidacion && <button onClick={() => { setBj({ c, persona: fichaDe(c).persona, causa: "", ultimoDia: hoy, detalle: "", autorizo: "", filas: [], fotos: [] }); setDice(""); }}>Dar de baja</button>}
        </div>
      </div>); })}
    <ReglasDelRancho data={data} add={add} session={session} claves={["prest_corte", "prest_aguinaldo_dias", "prest_prima_pct", "prest_vac_extra", "prest_dias_promedio", "ind_prestaciones", "ind_bajas", "zona_salario_minimo"]} />
    <SalariosMinimos data={data} add={add} session={session} />

    {bj && <div className="modal-overlay" onClick={e => { if (e.target === e.currentTarget) setBj(null); }}><div className="modal-sheet">
      <div className="card-title">Dar de baja a {bj.persona.nombre}</div>
      <div className="text-xs text-muted" style={{ marginBottom: 10 }}>No todas las terminaciones dan lo mismo. La app propone cada concepto con su cuenta y marca lo que hay que revisar; qué procede en este caso y por cuánto lo decides tú, con quien lleve las obligaciones con el personal. Lo que se le deba de sus semanas se paga en Pagos al personal: aquí no se repite.</div>
      <select className="inp" aria-label="Causa de la terminación" value={bj.causa} onChange={e => ponBaja({ causa: e.target.value })} style={{ marginBottom: 8 }}><option value="">¿Por qué termina la relación de trabajo?</option>{Object.entries(CAUSAS_DE_BAJA).map(([k, v]) => <option key={k} value={k}>{v.nombre}</option>)}</select>
      <div className="form-group"><label className="form-label" htmlFor="bj-dia">Último día de trabajo</label><input id="bj-dia" type="date" className="inp" max={hoy} value={bj.ultimoDia} onChange={e => ponBaja({ ultimoDia: e.target.value })} /></div>
      <input className="inp" aria-label="Detalle de la causa" placeholder="Detalle (obligatorio si es «otra causa»)" value={bj.detalle} onChange={e => setBj(b => ({ ...b, detalle: e.target.value }))} style={{ marginBottom: 8 }} />
      {propB && !propB.ok && <div className="text-sm" style={{ color: "var(--gold)", marginBottom: 8 }}>{propB.dice}</div>}
      {propB?.ok && <>
        <div className="text-sm font-bold" style={{ marginBottom: 2 }}>Corresponde: {NOMBRE_DE_BAJA[propB.tipo].toLowerCase()} · {propB.anios} años de servicio</div>
        <div className="text-xs text-muted" style={{ marginBottom: 6 }}>Salario por día: {propB.base == null ? "sin dato" : fmt(propB.base)} · salario integrado (para indemnizaciones): {propB.integrado == null ? "sin dato" : fmt(propB.integrado)}{propB.integrado != null && !propB.integradoCompleto ? " (piso: falta información)" : ""} · salario mínimo de ese día: {propB.minimo == null ? "sin dato" : fmt(propB.minimo)}</div>
        {propB.conceptos.map(k => { const f = bj.filas.find(x => x.clave === k.clave) || { incluir: false, monto: "" }; const fijo = !!CONCEPTOS_PRESTACION[k.clave]; return (
          <div key={k.clave} style={{ padding: "8px 0", borderTop: "1px solid var(--border-soft)" }}>
            <label className="text-sm" style={{ display: "flex", gap: 8, alignItems: "center" }}><input type="checkbox" aria-label={`Incluir ${k.nombre}`} checked={f.incluir} disabled={fijo} onChange={e => setBj(b => ({ ...b, filas: b.filas.map(x => (x.clave === k.clave ? { ...x, incluir: e.target.checked } : x)) }))} /> <b>{k.nombre}</b> <span className="text-xs" style={{ color: k.aplica === "si" ? "var(--safe)" : k.aplica === "revisar" ? "var(--gold)" : "var(--text-muted)" }}>{k.aplica === "si" ? "procede" : k.aplica === "revisar" ? "hay que revisarlo" : "no procede en esta causa"}</span></label>
            <div className="text-xs text-muted" style={{ margin: "2px 0 4px" }}>{k.explica} ({k.fundamento})</div>
            {f.incluir && <input className="inp" type="number" inputMode="decimal" aria-label={`Importe de ${k.nombre}`} placeholder={k.monto == null ? "La app no propone cifra: captúrala" : ""} value={f.monto} onChange={e => setBj(b => ({ ...b, filas: b.filas.map(x => (x.clave === k.clave ? { ...x, monto: e.target.value } : x)) }))} />}
          </div>); })}
        {propB.avisos.map((a, k) => <div key={k} className="text-xs text-muted" style={{ marginTop: 4 }}>{a}</div>)}
        <div className="mo-act" style={{ marginTop: 8 }}><span><b>Total</b></span><span /><b>{fmt(sumarDinero(bj.filas.filter(f => f.incluir).map(f => Number(f.monto) || 0)))}</b></div>
      </>}
      <input className="inp" aria-label="Quién autoriza la baja" placeholder="Quién lo autoriza" value={bj.autorizo} onChange={e => setBj(b => ({ ...b, autorizo: e.target.value }))} style={{ margin: "8px 0" }} />
      <label className="text-xs text-muted" style={{ display: "block", marginBottom: 8 }}>Documentos (renuncia, aviso, convenio, recibo firmado) <input type="file" accept="image/*,application/pdf" multiple aria-label="Documentos de la baja" onChange={e => { [...(e.target.files || [])].forEach(x => { const fr = new FileReader(); fr.onload = () => setBj(b => ({ ...b, fotos: [...b.fotos, fr.result] })); fr.readAsDataURL(x); }); }} />{bj.fotos.length ? enPlural(` · ${bj.fotos.length} listo(s)`) : ""}</label>
      {dice && <div className="text-sm" style={{ color: "var(--red)", marginBottom: 8 }}>{dice}</div>}
      <div style={{ display: "flex", gap: 8 }}><button className="btn btn-outline" style={{ flex: 1 }} onClick={() => setBj(null)}>No</button><button className="btn btn-accent" style={{ flex: 1 }} onClick={guardarBaja}>Registrar la baja</button></div>
    </div></div>}
    {pb && <div className="modal-overlay" onClick={e => { if (e.target === e.currentTarget) setPb(null); }}><div className="modal-sheet">
      <div className="card-title">Pago de la baja de {pb.c.nombre}</div>
      <div className="text-sm text-muted" style={{ marginBottom: 10 }}>Total {fmt(pb.c.liquidacion.total)} · pagado {fmt(pb.c.liquidacion.pagado)} · pendiente {fmt(pb.c.liquidacion.pendiente)}. Un pago no es costo.</div>
      <div className="form-group"><label className="form-label" htmlFor="pb-monto">Cuánto se entregó ($)</label><input id="pb-monto" className="inp" type="number" inputMode="decimal" value={pb.monto} onChange={e => setPb(v => ({ ...v, monto: e.target.value }))} /></div>
      <select className="inp" aria-label="Medio de pago de la baja" value={pb.medio} onChange={e => setPb(v => ({ ...v, medio: e.target.value }))} style={{ marginBottom: 8 }}>{Object.entries(MEDIOS_DE_PAGO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
      <input className="inp" aria-label="Quién recibió el pago de la baja" placeholder="Quién lo recibió" value={pb.recibe} onChange={e => setPb(v => ({ ...v, recibe: e.target.value }))} style={{ marginBottom: 8 }} />
      <label className="text-xs text-muted" style={{ display: "block", marginBottom: 8 }}>Comprobante <input type="file" accept="image/*" capture="environment" aria-label="Comprobante del pago de la baja" onChange={leerFoto(setPb)} /></label>
      {dice && <div className="text-sm" style={{ color: "var(--red)", marginBottom: 8 }}>{dice}</div>}
      <div style={{ display: "flex", gap: 8 }}><button className="btn btn-outline" style={{ flex: 1 }} onClick={() => setPb(null)}>No</button><button className="btn btn-accent" style={{ flex: 1 }} onClick={guardarPagoBaja}>Registrar pago</button></div>
    </div></div>}

    {cond && <div className="modal-overlay" onClick={e => { if (e.target === e.currentTarget) setCond(null); }}><div className="modal-sheet">
      <div className="card-title">Condiciones de {cond.persona.nombre}</div>
      <div className="text-xs text-muted" style={{ marginBottom: 10 }}>Sólo se llena lo que sea distinto de la regla general. Lo que quede abajo del mínimo de ley no se toma en cuenta. Cómo se le paga (por día, por hora o por destajo) no decide si tiene prestaciones.</div>
      <div className="form-group"><label className="form-label" htmlFor="pc-rel">Relación de trabajo</label><select id="pc-rel" className="inp" value={cond.f.relacionLaboral} onChange={e => setCond(v => ({ ...v, f: { ...v.f, relacionLaboral: e.target.value } }))}><option value="">Por definir</option>{Object.entries(RELACIONES).filter(([k]) => k !== "por_definir").map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></div>
      {[["fechaIngreso", "Fecha de ingreso", "date"], ["aguinaldoDias", "Días de aguinaldo por año", "number"], ["vacacionesDias", "Días de vacaciones por año (si son fijos)", "number"], ["primaPct", "Prima vacacional (%)", "number"], ["baseAguinaldo", "Salario por día para el aguinaldo ($), si es distinto del que resulta", "number"], ["baseVacaciones", "Salario por día para vacaciones y prima ($), si es distinto del que resulta", "number"]].map(([k, t, tipo]) =>
        <div className="form-group" key={k}><label className="form-label" htmlFor={`pc-${k}`}>{t}</label><input id={`pc-${k}`} className="inp" type={tipo} inputMode={tipo === "number" ? "decimal" : undefined} value={cond.f[k]} onChange={e => setCond(v => ({ ...v, f: { ...v.f, [k]: e.target.value } }))} /></div>)}
      <div style={{ borderTop: "1px solid var(--border-soft)", margin: "10px 0", paddingTop: 10 }}>
        <div className="text-sm font-bold">Otras percepciones que recibe</div>
        <div className="text-xs text-muted" style={{ marginBottom: 6 }}>Bonos, despensa, habitación, ayuda de transporte, comisiones, premios. Cuentan para su salario integrado, que es con lo que se calcularía una indemnización. Si deja de recibir una, no se quita: se le pone la fecha en que terminó.</div>
        {cond.per.map((x, i) => { const pon = (cambio) => setCond(v => ({ ...v, perCambio: true, per: v.per.map((y, k) => (k === i ? { ...y, ...cambio } : y)) })); return (
          <div key={x.id} style={{ padding: "8px 0", borderTop: "1px solid var(--border-soft)" }}>
            <div style={{ display: "flex", gap: 6, marginBottom: 6 }}>
              <select className="inp" aria-label={`Clase de la percepción ${i + 1}`} value={x.clase} onChange={e => pon({ clase: e.target.value })}>{Object.entries(CLASES_PERCEPCION).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select>
              <select className="inp" aria-label={`Tipo de la percepción ${i + 1}`} value={x.tipo} onChange={e => pon({ tipo: e.target.value })} style={{ width: 120 }}><option value="fija">Fija</option><option value="variable">Variable</option></select>
            </div>
            <input className="inp" aria-label={`Nombre de la percepción ${i + 1}`} placeholder="Cómo le dicen (opcional)" value={x.nombre || ""} onChange={e => pon({ nombre: e.target.value })} style={{ marginBottom: 6 }} />
            {x.tipo === "fija" ? <>
              <div style={{ display: "flex", gap: 6, marginBottom: 6 }}>
                <input className="inp" type="number" inputMode="decimal" aria-label={`Importe de la percepción ${i + 1}`} placeholder="Importe ($); vacío si no se sabe" value={x.monto} onChange={e => pon({ monto: e.target.value })} />
                <select className="inp" aria-label={`Cada cuánto la percepción ${i + 1}`} value={x.periodo || ""} onChange={e => pon({ periodo: e.target.value })} style={{ width: 130 }}><option value="">¿Cada cuánto?</option>{Object.entries(PERIODOS_PERCEPCION).map(([k, t]) => <option key={k} value={k}>{t.nombre}</option>)}</select>
              </div>
              <div style={{ display: "flex", gap: 6 }}>
                <label className="text-xs text-muted" style={{ flex: 1 }}>La recibe desde<input type="date" className="inp" aria-label={`Desde cuándo la percepción ${i + 1}`} value={x.desde || ""} onChange={e => pon({ desde: e.target.value })} /></label>
                <label className="text-xs text-muted" style={{ flex: 1 }}>Dejó de recibirla el<input type="date" className="inp" aria-label={`Hasta cuándo la percepción ${i + 1}`} value={x.hasta || ""} onChange={e => pon({ hasta: e.target.value })} /></label>
              </div></> : <>
              <div style={{ display: "flex", gap: 6 }}>
                <label className="text-xs text-muted" style={{ flex: 1 }}>Total en sus últimos 30 días trabajados ($)<input className="inp" type="number" inputMode="decimal" aria-label={`Total de la percepción ${i + 1}`} value={x.monto} onChange={e => pon({ monto: e.target.value })} /></label>
                <label className="text-xs text-muted" style={{ flex: 1 }}>Sumado hasta el día<input type="date" className="inp" max={hoy} aria-label={`Al día la percepción ${i + 1}`} value={x.al || ""} onChange={e => pon({ al: e.target.value })} /></label>
              </div>
              <div className="text-xs text-muted" style={{ marginTop: 4 }}>Lo que cambia cada vez (comisiones, premios). Lo que ganó de más por destajo y ya está registrado en la app se toma solo: no lo repitas aquí.</div></>}
          </div>); })}
        <div className="acc-row" style={{ marginTop: 6 }}><button onClick={() => setCond(v => ({ ...v, perCambio: true, per: [...v.per, { id: `pc${unico()}`, clase: "bono", tipo: "fija", nombre: "", monto: "", periodo: "", desde: v.f.fechaIngreso || hoy }] }))}>Agregar una percepción</button></div>
        <label className="text-sm" style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 8 }}><input type="checkbox" aria-label="Ya revisé sus percepciones" checked={cond.perRevisado} onChange={e => setCond(v => ({ ...v, perRevisado: e.target.checked, perCambio: true }))} /> Ya revisé: esto es todo lo que recibe{cond.per.length === 0 ? " (nada más que su sueldo)" : ""}</label>
        <div className="text-xs text-muted">Mientras no se marque, su salario integrado sale como un piso «por revisar».</div>
      </div>
      <label className="text-sm" style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 8 }}><input type="checkbox" checked={cond.f.sin} onChange={e => setCond(v => ({ ...v, f: { ...v.f, sin: e.target.checked } }))} /> Esta persona no genera prestaciones aquí</label>
      {cond.f.sin && <input className="inp" aria-label="Por qué no genera prestaciones" placeholder="Por qué (queda escrito)" value={cond.f.sinPorque} onChange={e => setCond(v => ({ ...v, f: { ...v.f, sinPorque: e.target.value } }))} style={{ marginBottom: 10 }} />}
      {dice && <div className="text-sm" style={{ color: "var(--red)", marginBottom: 8 }}>{dice}</div>}
      <div style={{ display: "flex", gap: 8 }}><button className="btn btn-outline" style={{ flex: 1 }} onClick={() => setCond(null)}>No</button><button className="btn btn-accent" style={{ flex: 1 }} onClick={guardarCond}>Guardar</button></div>
    </div></div>}
    {ini && <div className="modal-overlay" onClick={e => { if (e.target === e.currentTarget) setIni(null); }}><div className="modal-sheet">
      <div className="card-title">Saldo inicial de {ini.persona.nombre}</div>
      <div className="text-xs text-muted" style={{ marginBottom: 10 }}>Lo que ya se le debía antes de la fecha de corte. No se carga a ninguna parcela ni vuelve a contar como costo: sólo se reconoce que se debe.</div>
      <select className="inp" aria-label="De qué es el saldo" value={ini.concepto} onChange={e => setIni(d => ({ ...d, concepto: e.target.value, periodo: "" }))} style={{ marginBottom: 8 }}><option value="">¿De qué es?</option>{Object.entries(N).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
      {periodos(ini).length > 0 && <select className="inp" aria-label="Periodo del saldo" value={periodos(ini).some(p => p.periodo === ini.periodo) ? ini.periodo : ""} onChange={e => setIni(d => ({ ...d, periodo: e.target.value }))} style={{ marginBottom: 8 }}><option value="">Un periodo que sigue corriendo…</option>{periodos(ini).map(p => <option key={p.periodo} value={p.periodo}>{nombreDePeriodo(p.periodo)} ({periodoCorto(p.ini, p.fin)})</option>)}</select>}
      <div className="form-group"><label className="form-label" htmlFor="si-per">Periodo (si ya cerró, escríbelo: «año 2025», «año de servicio 2»)</label><input id="si-per" className="inp" value={ini.periodo} onChange={e => setIni(d => ({ ...d, periodo: e.target.value }))} /></div>
      <div className="form-group"><label className="form-label" htmlFor="si-monto">Importe ($)</label><input id="si-monto" className="inp" type="number" inputMode="decimal" value={ini.monto} onChange={e => setIni(d => ({ ...d, monto: e.target.value }))} /></div>
      {ini.concepto === "vacaciones" && <div className="form-group"><label className="form-label" htmlFor="si-dias">Días de vacaciones pendientes</label><input id="si-dias" className="inp" type="number" inputMode="decimal" value={ini.dias} onChange={e => setIni(d => ({ ...d, dias: e.target.value }))} /></div>}
      <div className="form-group"><label className="form-label" htmlFor="si-corte">Saldo al día</label><input id="si-corte" type="date" className="inp" value={ini.corte} onChange={e => setIni(d => ({ ...d, corte: e.target.value }))} /></div>
      <div className="form-group"><label className="form-label" htmlFor="si-fund">En qué se funda el cálculo</label><input id="si-fund" className="inp" value={ini.fundamento} onChange={e => setIni(d => ({ ...d, fundamento: e.target.value }))} /></div>
      <div className="form-group"><label className="form-label" htmlFor="si-resp">Quién responde por este saldo</label><input id="si-resp" className="inp" value={ini.responsable} onChange={e => setIni(d => ({ ...d, responsable: e.target.value }))} /></div>
      <label className="text-xs text-muted" style={{ display: "block", marginBottom: 8 }}>Evidencia (foto o PDF del cálculo, del recibo anterior…) <input type="file" accept="image/*,application/pdf" aria-label="Evidencia del saldo inicial" onChange={leerFoto(setIni)} /></label>
      {dice && <div className="text-sm" style={{ color: "var(--red)", marginBottom: 8 }}>{dice}</div>}
      <div style={{ display: "flex", gap: 8 }}><button className="btn btn-outline" style={{ flex: 1 }} onClick={() => setIni(null)}>No</button><button className="btn btn-accent" style={{ flex: 1 }} onClick={guardarIni}>Guardar saldo inicial</button></div>
    </div></div>}
    {det && <div className="modal-overlay" onClick={e => { if (e.target === e.currentTarget) setDet(null); }}><div className="modal-sheet">
      <div className="card-title">Determinar una prestación de {det.persona.nombre}</div>
      <div className="text-xs text-muted" style={{ marginBottom: 10 }}>Aquí se dice cuánto es en definitiva. Al costo sólo se agrega la diferencia contra el saldo inicial y lo que ya se había generado.</div>
      <select className="inp" aria-label="Qué prestación" value={det.concepto} onChange={e => setDet(d => ({ ...d, concepto: e.target.value, periodo: "" }))} style={{ marginBottom: 8 }}><option value="">¿Qué prestación?</option>{Object.entries(CONCEPTOS_PRESTACION).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
      <select className="inp" aria-label="De qué periodo" value={det.periodo} onChange={e => setDet(d => ({ ...d, periodo: e.target.value }))} style={{ marginBottom: 8 }}><option value="">¿De qué periodo?</option>{periodos(det).map(p => <option key={p.periodo} value={p.periodo}>{nombreDePeriodo(p.periodo)} ({periodoCorto(p.ini, p.fin)})</option>)}</select>
      <div className="form-group"><label className="form-label" htmlFor="pd-corte">Calculado hasta el día</label><input id="pd-corte" type="date" className="inp" value={det.corte} onChange={e => setDet(d => ({ ...d, corte: e.target.value }))} /></div>
      {propuesta && (propuesta.ok ? <div className="text-xs text-muted" style={{ marginBottom: 8 }}>Con sus condiciones saldrían {fmt(propuesta.monto)}: {propuesta.explica}.{propuesta.revisar ? ` Por revisar: ${propuesta.revisar}.` : propuesta.estimado ? " Se usó su sueldo de hoy porque no hay historial de esa fecha." : ""} <button className="acc-link" onClick={() => setDet(d => ({ ...d, monto: String(propuesta.monto) }))}>Usar esa cifra</button></div> : <div className="text-xs" style={{ color: "var(--gold)", marginBottom: 8 }}>{propuesta.dice}</div>)}
      <div className="form-group"><label className="form-label" htmlFor="pd-monto">Importe determinado ($)</label><input id="pd-monto" className="inp" type="number" inputMode="decimal" value={det.monto} onChange={e => setDet(d => ({ ...d, monto: e.target.value }))} /></div>
      <input className="inp" aria-label="Quién lo autoriza" placeholder="Quién lo autoriza" value={det.autorizo} onChange={e => setDet(d => ({ ...d, autorizo: e.target.value }))} style={{ marginBottom: 10 }} />
      {dice && <div className="text-sm" style={{ color: "var(--red)", marginBottom: 8 }}>{dice}</div>}
      <div style={{ display: "flex", gap: 8 }}><button className="btn btn-outline" style={{ flex: 1 }} onClick={() => setDet(null)}>No</button><button className="btn btn-accent" style={{ flex: 1 }} onClick={guardarDet}>Guardar</button></div>
    </div></div>}
    {pago && <div className="modal-overlay" onClick={e => { if (e.target === e.currentTarget) setPago(null); }}><div className="modal-sheet">
      <div className="card-title">Pago de {N[pago.d.datos.concepto].toLowerCase()} a {pago.persona.nombre}</div>
      <div className="text-sm text-muted" style={{ marginBottom: 10 }}>{nombreDePeriodo(pago.d.datos.periodo)} · se deben {fmt(pago.d.datos.monto)}. Un pago no es costo.</div>
      <div className="form-group"><label className="form-label" htmlFor="pp-monto">Cuánto se entregó ($)</label><input id="pp-monto" className="inp" type="number" inputMode="decimal" value={pago.monto} onChange={e => setPago(v => ({ ...v, monto: e.target.value }))} /></div>
      <select className="inp" aria-label="Medio de pago de la prestación" value={pago.medio} onChange={e => setPago(v => ({ ...v, medio: e.target.value }))} style={{ marginBottom: 8 }}>{Object.entries(MEDIOS_DE_PAGO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
      <label className="text-xs text-muted" style={{ display: "block", marginBottom: 8 }}>Comprobante <input type="file" accept="image/*" capture="environment" aria-label="Comprobante de la prestación" onChange={leerFoto(setPago)} /></label>
      {dice && <div className="text-sm" style={{ color: "var(--red)", marginBottom: 8 }}>{dice}</div>}
      <div style={{ display: "flex", gap: 8 }}><button className="btn btn-outline" style={{ flex: 1 }} onClick={() => setPago(null)}>No</button><button className="btn btn-accent" style={{ flex: 1 }} onClick={guardarPago}>Registrar pago</button></div>
    </div></div>}
  </>);
}

// Lo que se paga y no es una actividad en una parcela: a dónde fue cada peso y por qué.
// Bonos e incentivos: se otorgan (ahí nace el costo) y se pagan (eso no es costo). No son aguinaldo ni prestaciones.
function PanelBonos({ data, add, session }) {
  const hoy = today(), bonos = data.bonos || [], personas = (data.trabajadores || []).concat(data.encargados || []).filter(p => p.activo !== false);
  const puede = add && seOfrece(session, "autorizar_pagos");
  const NUEVO = { personaId: "", clase: "productividad", motivo: "", monto: "", desde: hoy, hasta: hoy, autorizo: "", tratamiento: "actividades", integra: "revisar" };
  const [f, setF] = useState(null); const [pago, setPago] = useState(null); const [dice, setDice] = useState(""); const [avisos, setAvisos] = useState([]);
  const base = () => ({ permitido: puedeOp("autorizar_pagos"), eventos: data.eventos, quien: quienDe(session), cuando: new Date().toISOString(), fecha: hoy });
  const guardar = () => {
    const r = otorgarBono({ ...base(), ...f, persona: personas.find(p => p.id === f.personaId) });
    if (!r.ok) { setDice(r.dice); return; }
    add("eventos", r.evento); setF(null); setDice(""); setAvisos(r.avisos || []);
  };
  const [rev, setRev] = useState(null);
  const decidir = () => {
    const r = decidirIntegracion({ ...base(), bono: { id: rev.id }, integra: rev.integra, fundamento: rev.fundamento });
    if (!r.ok) { setDice(r.dice); return; }
    add("eventos", r.evento); setRev(null); setDice("");
  };
  const pagar = () => {
    const r = pagarBono({ ...base(), bono: pago.bono, monto: pago.monto, medio: pago.medio });
    if (!r.ok) { setDice(r.dice); return; }
    add("eventos", r.evento); setPago(null); setDice("");
  };
  const viejas = data.bonificaciones || [], nombreDe = (id) => personas.find(p => p.id === id)?.nombre || (data.trabajadores || []).concat(data.encargados || []).find(p => p.id === id)?.nombre || "Alguien";
  const porPagar = sumarDinero(bonos.map(b => b.pendiente));
  return (<>
    <PorValidar data={data} tipos={[T_BONO, "pago_bono", "bono_revision"]} />
    <div className="card">
      <div className="card-title">Bonos e incentivos</div>
      <div className="text-xs text-muted" style={{ marginBottom: 8 }}>Lo que el rancho decide darle a alguien además de lo que ganó por su trabajo. El costo cuenta cuando se otorga; pagarlo después no es otro costo. El aguinaldo, las vacaciones y la prima no van aquí: están en Prestaciones.</div>
      {bonos.length > 0 && <div className="mo-act"><span>Otorgados y todavía por pagar</span><span /><b>{fmt(porPagar)}</b></div>}
      {bonos.some(b => b.integra === "revisar") && <div className="text-xs" style={{ color: "var(--gold)", marginTop: 4 }}>{bonos.filter(b => b.integra === "revisar").length}{enPlural(" bono(s) está(n) por revisar: nadie ha dicho si cuenta(n) para el salario integrado. Mientras tanto no se integra(n), y el cálculo de una baja de esas personas avisa que está incompleto.", bonos.filter(b => b.integra === "revisar").length)}</div>}
      {avisos.map((a, k) => <div key={k} className="text-xs" style={{ color: "var(--gold)", marginTop: 4 }}>{a}</div>)}
      {puede && !f && <div className="acc-row" style={{ marginTop: 8 }}><button onClick={() => { setF(NUEVO); setDice(""); setAvisos([]); }}>Otorgar un bono</button></div>}
      {f && <div style={{ marginTop: 8 }}>
        <div className="form-group"><label className="form-label" htmlFor="bn-quien">A quién</label><select id="bn-quien" className="inp" value={f.personaId} onChange={e => setF(x => ({ ...x, personaId: e.target.value }))}><option value="">Seleccionar…</option>{personas.map(p => <option key={p.id} value={p.id}>{p.nombre}</option>)}</select></div>
        <div className="form-group"><label className="form-label" htmlFor="bn-clase">Clase de bono</label><select id="bn-clase" className="inp" value={f.clase} onChange={e => setF(x => ({ ...x, clase: e.target.value }))}>{Object.entries(CLASES_DE_BONO).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></div>
        <div className="form-group"><label className="form-label" htmlFor="bn-monto">Importe ($)</label><input id="bn-monto" className="inp" type="number" inputMode="decimal" value={f.monto} onChange={e => setF(x => ({ ...x, monto: e.target.value }))} /></div>
        <div className="form-group"><label className="form-label" htmlFor="bn-motivo">Motivo</label><input id="bn-motivo" className="inp" placeholder="Ej: meta de cajas de la semana" value={f.motivo} onChange={e => setF(x => ({ ...x, motivo: e.target.value }))} /></div>
        <div style={{ display: "flex", gap: 8 }}>
          <div className="form-group" style={{ flex: 1 }}><label className="form-label" htmlFor="bn-desde">Periodo que premia: desde</label><input id="bn-desde" type="date" className="inp" max={hoy} value={f.desde} onChange={e => setF(x => ({ ...x, desde: e.target.value }))} /></div>
          <div className="form-group" style={{ flex: 1 }}><label className="form-label" htmlFor="bn-hasta">hasta</label><input id="bn-hasta" type="date" className="inp" max={hoy} value={f.hasta} onChange={e => setF(x => ({ ...x, hasta: e.target.value }))} /></div>
        </div>
        <div className="form-group"><label className="form-label" htmlFor="bn-autorizo">Quién lo autoriza</label><input id="bn-autorizo" className="inp" value={f.autorizo} onChange={e => setF(x => ({ ...x, autorizo: e.target.value }))} /></div>
        <div className="form-group"><label className="form-label" htmlFor="bn-trat">Cómo se trata su costo</label><select id="bn-trat" className="inp" value={f.tratamiento} onChange={e => setF(x => ({ ...x, tratamiento: e.target.value }))}>{Object.entries(TRATAMIENTOS_DE_BONO).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></div>
        <div className="form-group"><label className="form-label" htmlFor="bn-integra">¿Cuenta para su salario integrado?</label><select id="bn-integra" className="inp" value={f.integra} onChange={e => setF(x => ({ ...x, integra: e.target.value }))}>{Object.entries(INTEGRA).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></div>
        <div className="text-xs text-muted" style={{ marginBottom: 8 }}>La app no lo decide por cómo se llame el bono. Depende de si se da de forma habitual, de si se pactó y de por qué se paga. Si no estás seguro, déjalo por revisar: el bono se otorga igual, y mientras tanto el salario integrado de esa persona avisa que está incompleto.</div>
        {dice && <div className="text-sm" style={{ color: "var(--red)", marginBottom: 6 }}>{dice}</div>}
        <div className="acc-row"><button onClick={guardar}>Otorgar el bono</button><button onClick={() => { setF(null); setDice(""); }}>Cancelar</button></div>
      </div>}
    </div>
    {bonos.map(b => <div key={b.id} className="card" style={b.estado === "pagado" ? undefined : { borderColor: "var(--gold)" }}>
      <div className="flex-b"><b>{b.nombre}</b><b>{fmt(b.monto)}</b></div>
      <div className="text-xs text-muted">{CLASES_DE_BONO[b.clase]} · {b.motivo} · {periodoCorto(b.desde, b.hasta)} · autorizó {b.autorizo} · otorgó {b.otorgo} el {fechaDicha(b.fecha)}</div>
      <div className="text-xs text-muted">Costo: {TRATAMIENTOS_DE_BONO[b.tratamiento].toLowerCase()}</div>
      <div className="text-xs" style={{ color: b.integra === "revisar" ? "var(--gold)" : "var(--muted)" }}>Salario integrado: {INTEGRA[b.integra].toLowerCase()}{b.integraPor ? ` · lo decidió ${b.integraPor.quien} el ${fechaDicha(b.integraPor.fecha)}: ${b.integraPor.fundamento}` : ""}</div>
      {puede && (rev?.id === b.id
        ? <div style={{ marginTop: 6 }}>
            <select className="inp" aria-label="Decisión sobre el salario integrado" value={rev.integra} onChange={e => setRev(x => ({ ...x, integra: e.target.value }))}><option value="">¿Cuenta o no cuenta?</option><option value="si">{INTEGRA.si}</option><option value="no">{INTEGRA.no}</option></select>
            <input className="inp" style={{ marginTop: 6 }} aria-label="Fundamento de la decisión" placeholder="Por qué: si es habitual, si se pactó, quién lo revisó" value={rev.fundamento} onChange={e => setRev(x => ({ ...x, fundamento: e.target.value }))} />
            {dice && <div className="text-sm" style={{ color: "var(--red)", margin: "6px 0" }}>{dice}</div>}
            <div className="acc-row" style={{ marginTop: 6 }}><button onClick={decidir}>Guardar la decisión</button><button onClick={() => { setRev(null); setDice(""); }}>Cancelar</button></div>
          </div>
        : <div className="acc-row" style={{ marginTop: 4 }}><button onClick={() => { setRev({ id: b.id, integra: "", fundamento: "" }); setPago(null); setDice(""); }}>{b.integra === "revisar" ? "Decidir si cuenta para el salario integrado" : "Cambiar esa decisión"}</button></div>)}
      <div className="mo-act" style={{ marginTop: 4 }}><span>{ESTADO_DE_BONO[b.estado]}{b.pagos.length ? <div className="text-xs text-muted">{b.pagos.map(p => `${fmt(p.monto)} el ${fechaDicha(p.fecha)} (${p.medio})`).join(" · ")}</div> : null}</span><span /><b>{b.estado === "pagado" ? "" : `faltan ${fmt(b.pendiente)}`}</b></div>
      {puede && b.estado !== "pagado" && (pago?.bono.id === b.id
        ? <div style={{ marginTop: 6 }}>
            <div style={{ display: "flex", gap: 6 }}><input className="inp" type="number" inputMode="decimal" aria-label="Cuánto se le entregó del bono" value={pago.monto} onChange={e => setPago(x => ({ ...x, monto: e.target.value }))} /><select className="inp" aria-label="Medio de pago del bono" value={pago.medio} onChange={e => setPago(x => ({ ...x, medio: e.target.value }))} style={{ width: 140 }}><option value="efectivo">Efectivo</option><option value="transferencia">Transferencia</option><option value="cheque">Cheque</option></select></div>
            {dice && <div className="text-sm" style={{ color: "var(--red)", margin: "6px 0" }}>{dice}</div>}
            <div className="acc-row" style={{ marginTop: 6 }}><button onClick={pagar}>Guardar el pago</button><button onClick={() => { setPago(null); setDice(""); }}>Cancelar</button></div>
          </div>
        : <div className="acc-row" style={{ marginTop: 6 }}><button aria-label={`Registrar pago del bono de ${b.nombre}`} onClick={() => { setPago({ bono: b, monto: b.pendiente, medio: "efectivo" }); setDice(""); }}>Registrar pago</button></div>)}
    </div>)}
    {viejas.length > 0 && <div className="card">
      <div className="card-title">Anotaciones anteriores</div>
      <div className="text-xs text-muted" style={{ marginBottom: 6 }}>Se anotaron en la pantalla de antes. Se conservan tal cual, pero no entran a los costos, a los pagos ni al flujo, y ya no se captura ahí. Si alguna es un bono que sí se dio, hay que otorgarlo aquí arriba para que cuente (una sola vez).</div>
      {viejas.map(b => <div key={b.id} className="mo-act"><span>{nombreDe(b.trabajadorId)}<div className="text-xs text-muted">{b.concepto || "sin concepto"} · {b.anio}</div></span><span /><b>{fmt(b.monto)}</b></div>)}
    </div>}
  </>);
}

function PanelCostoPersonal({ data, add, session }) {
  const ind = data.indirectos || { partes: [], pendientes: [], noProduccion: [] };
  const [abre, setAbre] = useState(null);
  const parcela = (id) => (data.parcelas || []).find(p => p.id === id)?.nombre || "una parcela";
  const fuentes = [["personal", "Días y ratos pagados sin actividad en parcela", "Permisos, descansos, esperas, traslados y los días de un encargado sin actividad registrada."], ["prestaciones", "Prestaciones", "Aguinaldo, vacaciones y prima que se van generando, y sus ajustes."], ["bonos", "Bonos e incentivos", "Lo otorgado en Pagos al personal → Bonos, cada uno con el tratamiento de costo que se le dio."], ["bajas", "Terminaciones de la relación de trabajo", "Prima de antigüedad e indemnizaciones: son gasto laboral general, no costo de una parcela. Lo ya generado de aguinaldo, vacaciones y prima no está aquí: va arriba, sólo por su diferencia."]];
  const sinSueldo = data.personalIndirecto?.sinSueldo || [];
  return (<>
    <div className="text-xs text-muted mb-2" style={{ paddingLeft: 4 }}>Esto se paga, así que es costo, pero no es trabajo hecho en una parcela. Aparece en los reportes como parte del costo completo, nunca dentro del costo directo. Lo que no se puede repartir con datos se queda pendiente, con su causa.</div>
    {sinSueldo.length > 0 && <div className="card" style={{ borderColor: "var(--gold)" }}><div className="text-sm">{sinSueldo.length}{enPlural(" día(s) pagado(s) de personas sin sueldo capturado (", sinSueldo.length)}{[...new Set(sinSueldo.map(x => x.nombre))].join(", ")}): no se les pudo poner importe. Un dato que falta no es un cero.</div></div>}
    {fuentes.map(([f, titulo, sub]) => {
      const partes = enteros(ind.partes.filter(p => p.fuente === f)), pend = enteros(ind.pendientes.filter(p => p.fuente === f)), fuera = ind.noProduccion.filter(p => p.fuente === f), detalle = enteros(fuera.flatMap(x => x.detalle));
      const gral = detalle.filter(p => p.general), noProd = detalle.filter(p => !p.general);
      const rep = sumarDinero(partes.map(p => p.monto)), pen = sumarDinero(pend.map(p => p.monto)), ge = sumarDinero(gral.map(p => p.monto)), fu = sumarDinero(sumarDinero(fuera.map(p => p.monto)), -ge);
      const porParcela = {}; partes.forEach(p => { porParcela[p.parcelaId] = sumarDinero(porParcela[p.parcelaId] || 0, p.monto); });
      return (
        <div key={f} className="card">
          <div className="card-title">{titulo}</div>
          <div className="text-xs text-muted" style={{ marginBottom: 8 }}>{sub}</div>
          {rep === 0 && pen === 0 && fu === 0 && ge === 0 && <div className="text-sm text-muted">Todavía no hay nada.</div>}
          {rep !== 0 && <div className="mo-act"><span>Repartido a parcelas</span><span /><b>{fmt(rep)}</b></div>}
          {pen !== 0 && <div className="mo-act"><span>Pendiente de distribuir</span><span /><b style={{ color: "var(--gold)" }}>{fmt(pen)}</b></div>}
          {fu !== 0 && <div className="mo-act"><span>No es de producción</span><span /><b>{fmt(fu)}</b></div>}
          {ge !== 0 && <div className="mo-act"><span>Gasto laboral general<div className="text-xs text-muted">no se reparte a las parcelas; sale en el cierre de mes como gasto general</div></span><span /><b>{fmt(ge)}</b></div>}
          {(rep !== 0 || pen !== 0 || fu !== 0 || ge !== 0) && <button className="acc-link" onClick={() => setAbre(abre === f ? null : f)}>{abre === f ? "Ocultar el detalle" : "Ver de dónde sale cada importe"}</button>}
          {abre === f && <>
            {Object.entries(porParcela).map(([id, m]) => <div key={id} className="text-xs" style={{ marginTop: 6 }}><b>{parcela(id)}: {fmt(m)}</b>{partes.filter(p => p.parcelaId === id).slice(0, 40).map((p, k) => <div key={k} className="text-muted">{fmt(p.monto)} · {p.explica} · {p.base}</div>)}<YMas n={partes.filter(p => p.parcelaId === id).length} de={40} /></div>)}
            {pend.length > 0 && <div className="text-xs" style={{ marginTop: 6 }}><b>Pendiente</b>{pend.slice(0, 60).map((p, k) => <div key={k} className="text-muted">{fmt(p.monto)} · {p.que} — {p.porque}</div>)}<YMas n={pend.length} de={60} /></div>}
            {noProd.length > 0 && <div className="text-xs" style={{ marginTop: 6 }}><b>No es de producción</b>{noProd.slice(0, 60).map((p, k) => <div key={k} className="text-muted">{fmt(p.monto)} · {p.que}</div>)}<YMas n={noProd.length} de={60} /></div>}
            {gral.length > 0 && <div className="text-xs" style={{ marginTop: 6 }}><b>Gasto laboral general</b>{gral.slice(0, 60).map((p, k) => <div key={k} className="text-muted">{fmt(p.monto)} · {fechaDicha(p.fecha)} · {p.que}</div>)}<YMas n={gral.length} de={60} /></div>}
          </>}
        </div>);
    })}
    <ReglasDelRancho data={data} add={add} session={session} claves={["ind_permiso", "ind_descanso", "ind_festivo", "ind_justificada", "ind_espera", "ind_traslado", "ind_mantenimiento", "ind_inactividad", "ind_otra", "ind_encargado", "ind_bajas"]} />
  </>);
}

// El recibo interno. Lo emitido es una foto de ese momento y no se cambia: si
// algo cambió, se emite otro (con qué cambió) y el anterior se queda en el historial.
function ReciboInterno({ a, clase, desde, hasta, conceptos, saldo, pagos, autorizaciones, responsable, data, add, session, onClose }) {
  const emitidos = recibosDe(data.eventos, a, { desde, hasta });
  const [ver, setVer] = useState(emitidos.length ? emitidos[emitidos.length - 1].id : null);
  const [motivo, setMotivo] = useState(""); const [dice, setDice] = useState("");
  const rec = emitidos.find(e => e.id === ver) || null;
  const d = rec ? rec.datos : { a, clase, desde, hasta, conceptos, saldo, pagos: pagos.map(p => ({ ev: p.id, fecha: p.fecha, monto: p.datos.monto, medio: p.datos.medio, recibe: p.datos.recibe })), autorizaciones, responsable, leyenda: clase === "cuadrilla" ? LEYENDA_CUADRILLA : LEYENDA_RECIBO, version: null };
  const alDia = reciboAlDia(emitidos[emitidos.length - 1], saldo);
  const emitir = () => {
    const r = emitirRecibo({ permitido: puedeOp("autorizar_pagos"), eventos: data.eventos, a, clase, desde, hasta, conceptos, saldo, pagos, autorizaciones, responsable, motivo, quien: quienDe(session), cuando: new Date().toISOString(), fecha: today(),
      // El archivo de ESTA versión: se guarda junto con sus datos y ya no cambia.
      pdf: (x) => pdfComoDataUrl(renglonesDeRecibo({ ...d, ...x }, session.nombre || "", today())) });
    if (!r.ok) { setDice(r.dice); return; }
    add("eventos", r.evento); setVer(r.evento.id); setMotivo(""); setDice("");
  };
  const celda = { padding: "5px 6px", border: "1px solid #ddd" };
  return (
    <div>
      <div className="top-bar"><button className="btn-ghost" onClick={onClose}>‹</button><h2>Recibo interno</h2></div>
      <div className="section-pad">
        {!rec && <div className="card" style={{ borderColor: "var(--gold)" }}><div className="text-sm">Esto es una vista previa: todavía no se ha emitido. Al emitirlo queda guardado tal como está y ya no se modifica.</div></div>}
        {alDia.hay && !alDia.alDia && <div className="card" style={{ borderColor: "var(--gold)" }}><div className="text-sm">{alDia.dice}</div></div>}
        <div className="card printable" style={{ background: "#fff", color: "#1a1a1a" }}>
          <div style={{ textAlign: "center", borderBottom: "2px solid #1f3a1e", paddingBottom: 8, marginBottom: 10 }}>
            <img src={LOGO_AGRO} alt="Agroselectos" style={{ width: 44, height: 44, objectFit: "contain", margin: "0 auto 4px" }} />
            <div style={{ fontWeight: 800, fontSize: 16, color: "#1f3a1e" }}>AGROSELECTOS P&A</div>
            <div style={{ fontSize: 13, fontWeight: 700 }}>{d.clase === "cuadrilla" ? "CONSTANCIA DE ENTREGA AL RESPONSABLE DE CUADRILLA" : "RECIBO INTERNO DE PAGO"}</div>
            <div style={{ fontSize: 12, color: "#555" }}>{CLASES_DE_PERSONAL[d.clase]} · semana {periodoCorto(d.desde, d.hasta)}{d.version ? ` · versión ${d.version}${d.sustituye ? ` (sustituye a la ${d.sustituye}: ${d.motivo})` : ""}` : " · SIN EMITIR"}</div>
          </div>
          <div style={{ fontSize: 13, marginBottom: 8 }}><b>{d.clase === "cuadrilla" ? "Cuadrilla" : "Nombre"}:</b> {d.a.nombre}{d.responsable ? <> · <b>Responsable:</b> {d.responsable}</> : null}</div>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
            <thead><tr style={{ background: "#f0f0e8" }}><th style={{ ...celda, textAlign: "left" }}>Día</th><th style={{ ...celda, textAlign: "left" }}>Concepto y cómo se calculó</th><th style={{ ...celda, textAlign: "right" }}>Importe</th></tr></thead>
            <tbody>{d.conceptos.map((c, k) => <tr key={k}><td style={celda}>{fechaDicha(c.fecha)}</td><td style={celda}>{c.que}{c.como ? <div style={{ color: "#666", fontSize: 11 }}>{c.como}</div> : null}</td><td style={{ ...celda, textAlign: "right" }}>{fmt(c.monto)}</td></tr>)}</tbody>
            <tfoot>
              <tr style={{ fontWeight: 700 }}><td colSpan="2" style={celda}>Lo que corresponde</td><td style={{ ...celda, textAlign: "right" }}>{fmt(d.saldo.corresponde)}</td></tr>
              {d.saldo.descuentos > 0 && <tr><td colSpan="2" style={celda}>Retención y abonos a préstamo</td><td style={{ ...celda, textAlign: "right" }}>− {fmt(d.saldo.descuentos)}</td></tr>}
              <tr><td colSpan="2" style={celda}>Entregado</td><td style={{ ...celda, textAlign: "right" }}>{fmt(d.saldo.entregado)}</td></tr>
              <tr style={{ fontWeight: 700, background: "#f0f0e8" }}><td colSpan="2" style={celda}>Pendiente</td><td style={{ ...celda, textAlign: "right" }}>{fmt(d.saldo.pendiente)}</td></tr>
            </tfoot>
          </table>
          {d.pagos.length > 0 && <div style={{ fontSize: 12, marginTop: 8 }}><b>Entregas:</b> {d.pagos.map(p => `${fechaDicha(p.fecha)}: ${fmt(p.monto)} en ${(MEDIOS_DE_PAGO[p.medio] || p.medio).toLowerCase()}${p.recibe ? `, recibió ${p.recibe}` : ""}${p.comprobante ? " (con comprobante)" : " (sin comprobante)"}`).join(" · ")}</div>}
          {(d.autorizaciones || []).length > 0 && <div style={{ fontSize: 12, marginTop: 6 }}><b>Autorizaciones:</b> {d.autorizaciones.join(" · ")}</div>}
          <div style={{ display: "flex", gap: 20, marginTop: 34, fontSize: 12 }}>
            <div style={{ flex: 1, borderTop: "1px solid #333", paddingTop: 4, textAlign: "center" }}>Recibí: {d.clase === "cuadrilla" ? (d.responsable || "responsable") : d.a.nombre}</div>
            <div style={{ flex: 1, borderTop: "1px solid #333", paddingTop: 4, textAlign: "center" }}>Entregó: {rec?.quien?.nombre || session.nombre || ""}</div>
          </div>
          <div style={{ fontSize: 10.5, color: "#555", marginTop: 14, borderTop: "1px solid #ddd", paddingTop: 6 }}>{d.leyenda}{rec ? ` Emitido el ${fechaDicha(rec.fecha)} por ${rec.quien?.nombre || ""}.` : ""}</div>
        </div>
        {emitidos.length > 0 && <div className="jor-acc" style={{ marginBottom: 10 }}>{emitidos.map(e => <button key={e.id} onClick={() => setVer(e.id)} style={ver === e.id ? { borderColor: "var(--accent)" } : undefined}>Versión {e.datos.version}</button>)}<button onClick={() => setVer(null)} style={!ver ? { borderColor: "var(--accent)" } : undefined}>Como está hoy</button></div>}
        {!rec && <>
          {emitidos.length > 0 && <input className="inp" aria-label="Qué cambió" placeholder="Qué cambió respecto al recibo anterior (queda escrito)" value={motivo} onChange={e => setMotivo(e.target.value)} style={{ marginBottom: 8 }} />}
          {dice && <div className="text-sm" style={{ color: "var(--red)", marginBottom: 8 }}>{dice}</div>}
          <button className="btn btn-accent" style={{ width: "100%", marginBottom: 8 }} onClick={emitir}>{emitidos.length ? "Emitir una versión nueva" : "Emitir el recibo"}</button>
        </>}
        {rec && <ArchivoPDF src={rec.datos.pdf} nombre={`recibo-${d.a.nombre}-${d.desde}-v${d.version}.pdf`.replace(/\s+/g, "-")} />}
        {rec && !rec.datos.pdf && <div className="text-xs text-muted" style={{ marginBottom: 8 }}>Esta versión se emitió antes de que se guardara el archivo: quedó su contenido, y se puede imprimir.</div>}
        {rec && <button className="btn btn-outline" style={{ width: "100%" }} onClick={() => window.print()}><Ic e="🖨️" /> Imprimir</button>}
      </div>
    </div>
  );
}

// Cuadrillas (cuenta del responsable) y temporales independientes (cada quien la suya).
function PagosCuadrillas({ data, add, session, ini, fin, abrirRecibo }) {
  const [pago, setPago] = useState(null); const [avisos, setAvisos] = useState([]);
  const cq = useMemo(() => costoDeCuadrillas(data.eventos, { desde: ini, hasta: fin, criterioFlete: ajusteVigente(data.eventos, "criterio_flete").valor }), [data.eventos, ini, fin]);
  const cuentas = cuentasDeCuadrillas(cq.partes, { desde: ini, hasta: fin }), enRaya = pagadoConLaRaya(data, { desde: ini, hasta: fin }).cuadrillas;
  const parcela = (id) => (data.parcelas || []).find(p => p.id === id)?.nombre || "";
  return (<>
    {avisos.map((a, k) => <div key={k} className="card" style={{ borderColor: "var(--gold)" }}><div className="text-sm">{a}</div></div>)}
    {enRaya > 0 && <div className="card" style={{ borderColor: "var(--gold)" }}><div className="text-sm">Con la raya de Excel ya se pagaron <b>{fmt(enRaya)}</b> a cuadrillas esta semana.{cuentas.length ? " Si una de éstas es la misma, ya está pagada: no se registra otra vez." : ""}</div></div>}
    {cuentas.length === 0 && <div className="card"><div className="text-sm text-muted">Esta semana no hay cuadrillas ni trabajadores temporales registrados. Se registran en Cuadrillas.</div></div>}
    {cuentas.map(c => {
      const pagos = pagosA(data.eventos, c.a, { desde: ini, hasta: fin }); const s = saldoDe({ corresponde: c.corresponde, pagos });
      const conceptos = c.renglones.map(r => ({ fecha: r.fecha, que: `${r.persona} · ${r.actividad} en ${parcela(r.parcelaId)}`, monto: r.monto, como: r.modalidad === "dia" ? "pago por día" : r.modalidad === "precio" ? "precio acordado por el trabajo" : `${fmtN(r.unidades)} ${r.unidad || "unidades"} a destajo${r.parejo ? " (repartido parejo, autorizado)" : ""}` }));
      return (
        <div key={c.a.id} className="card">
          <div className="flex-b"><span className="card-title" style={{ marginBottom: 0 }}>{c.a.nombre}</span><b>{fmt(c.corresponde)}</b></div>
          <div className="text-xs text-muted" style={{ marginBottom: 6 }}>{c.a.tipo === "independiente" ? "Trabajador temporal independiente: se le paga directo" : `Cuadrilla · se le entrega a ${c.responsable || "su responsable"}${c.integrantes.length ? ` · vinieron ${c.integrantes.join(", ")}` : ""}`}</div>
          <div className="mo-act"><span>Entregado</span><span /><b>{fmt(s.entregado)}</b></div>
          <div className="mo-act"><span>Pendiente</span><span /><b style={{ color: s.pendiente > 0 ? "var(--gold)" : undefined }}>{fmt(s.pendiente)}</b></div>
          {pagos.map(p => <div key={p.id} className="text-xs text-muted">{fechaDicha(p.fecha)}: {fmt(p.datos.monto)} en {MEDIOS_DE_PAGO[p.datos.medio].toLowerCase()}{p.datos.recibe ? `, recibió ${p.datos.recibe}` : ""}{p.datos.comprobante ? "" : " · sin comprobante"}</div>)}
          {c.a.tipo === "cuadrilla" && s.entregado > 0 && <div className="text-xs text-muted" style={{ marginTop: 4 }}>Lo entregado al responsable no dice que cada integrante ya cobró: eso lo reparte él.</div>}
          <div className="jor-acc">
            {seOfrece(session, "autorizar_pagos") && <button onClick={() => setPago({ c, s })}>Registrar entrega</button>}
            <button onClick={() => abrirRecibo({ a: c.a, clase: c.a.tipo, conceptos, saldo: s, pagos, autorizaciones: c.renglones.filter(r => r.parejo).length ? ["Reparto parejo autorizado"] : [], responsable: c.responsable })}>{c.a.tipo === "cuadrilla" ? "Constancia de entrega" : "Recibo"}</button>
          </div>
        </div>
      );
    })}
    {pago && <ModalPago a={pago.c.a} desde={ini} hasta={fin} pendiente={pago.s.pendiente} esCuadrilla={pago.c.a.tipo === "cuadrilla"} responsable={pago.c.responsable} data={data} add={add} session={session} onClose={(av) => { setPago(null); setAvisos(av || []); }} />}
  </>);
}

// Asistencia de la semana: lo que alguien tiene que decir. Nada se decide solo.
function PanelAsistencia({ data, add, upd, session, ini, fin, semanas, mo, cerrada, nadie = new Set(), sinMarcas = new Map(), abrirTabla = null, festivos = [], conLaHoja = false }) {
  const hoy = today(); const quien = quienDe(session);
  const [aus, setAus] = useState(null);       // { trabajadorId, desde, hasta, clase, paga, causa, autorizo }
  const [dec, setDec] = useState(null);       // { caso, situacion, pago, motivo }
  const [jus, setJus] = useState(null);       // { evento, causa, paga, autorizo }
  const [dice, setDice] = useState("");
  const nombre = (id) => quienesChecan(data).find(t => t.id === id)?.nombre || "Alguien";
  const ausencias = ausenciasDe(data.eventos, { desde: ini, hasta: fin });
  // Quien fue marcado presente en el pase de lista va aparte: sí vino, lo que falta es decir en qué trabajó.
  const presentes = semanas.flatMap(s => (s.sem.presentesSinDetalle || []).map(f => ({ t: s.p, fecha: f })));
  // De un día que nadie registró (o en que la persona está pintada y sin marcas) no se pregunta persona por persona.
  const [verDeNadie, setVerDeNadie] = useState(false);
  const delDia = (s, f) => nadie.has(f) || sinMarcas.get(f)?.has(s.p.id);
  const sinRegistro = semanas.flatMap(s => s.sem.sinRegistro.filter(f => !(s.sem.presentesSinDetalle || []).includes(f) && (verDeNadie || !delDia(s, f))).map(f => ({ t: s.p, fecha: f })));
  const atrasados = [...nadie].filter(f => f < hoy).sort();
  const guardarAus = () => {
    const r = registrarAusencia({ ...aus, paga: aus.clase === "justificada" ? aus.paga === "si" ? true : aus.paga === "no" ? false : undefined : undefined, quien, cuando: new Date().toISOString() });
    if (!r.ok) { setDice(r.dice); return; }
    r.eventos.forEach(e => add("eventos", e)); setAus(null); setDice("");
  };
  const guardarDec = () => {
    const r = decidirJornada({ permitido: puedeOp("decidir_asistencia"), trabajadorId: dec.caso.trabajadorId, fecha: dec.caso.fecha, situacion: dec.situacion, pago: dec.pago, motivo: dec.motivo, quien, cuando: new Date().toISOString(), semanaCerrada: cerrada });
    if (!r.ok) { setDice(r.dice); return; }
    add("eventos", r.evento); setDec(null); setDice("");
  };
  const guardarJus = () => {
    const r = justificarFalta(jus.evento, { causa: jus.causa, paga: jus.paga === "si" ? true : jus.paga === "no" ? false : undefined, autorizo: jus.autorizo, quien, cuando: new Date().toISOString() });
    if (!r.ok) { setDice(r.dice); return; }
    if (cambioPermitido(jus.evento, r.anterior)) upd("eventos", r.anterior); add("eventos", r.nuevo); setJus(null); setDice("");
  };
  const cuandoDe = (iso) => `${fechaDicha(iso)}, ${horaCorta(iso)}`;
  const cancelarDec = async (id) => {
    if (cerrada) { avisar(SEMANA_CERRADA); return; }
    const motivo = (await pedirTexto("¿Por qué se cancela esta decisión? Queda escrito con tu nombre.")); if (!motivo || !motivo.trim()) return;
    const ev = (data.eventos || []).find(x => x.id === id); const r = ev && cancelarEvento(ev, { motivo: motivo.trim(), quien: quienDe(session), cuando: new Date().toISOString() });
    if (r?.ok) upd("eventos", r.evento); else if (r?.dice) avisar(r.dice);
  };
  const historial = historialDeDecisiones(data.eventos || [], { desde: ini, hasta: fin });
  const nombreDeQuien = (id) => (data.trabajadores || []).find(t => t.id === id)?.nombre || (data.encargados || []).find(t => t.id === id)?.nombre || "—";
  const alternaSabado = (t) => { const d = Array.isArray(t.diasAsistencia) && t.diasAsistencia.length ? t.diasAsistencia : DIAS_DE_SIEMPRE; upd("trabajadores", { ...t, diasAsistencia: d.includes(6) ? d.filter(x => x !== 6) : [...d, 6].sort() }); };
  return (<>
    {cerrada && <div className="card" style={{ borderColor: "var(--gold)" }}><div className="text-sm">Esta semana ya está cerrada. Lo que registres aquí no cambia el cierre: saldrá como diferencia contra él, hasta que alguien la reabra y la cierre otra vez.</div></div>}
    <button className="btn btn-accent" style={{ width: "100%", marginBottom: 12 }} onClick={() => { setAus({ trabajadorId: "", desde: hoy, hasta: hoy, clase: "", paga: "", causa: "", autorizo: "" }); setDice(""); }}>Registrar permiso, descanso, vacaciones o falta</button>
    {(() => { const enc = decisionesEncontradas(data.eventos || [], { desde: ini, hasta: fin }); const nombreDe = (id) => (data.trabajadores || []).find(t => t.id === id)?.nombre || (data.encargados || []).find(t => t.id === id)?.nombre || "—";
      return enc.length > 0 && <div className="card" style={{ borderColor: "var(--red)" }}>
        <div className="card-title">Dos decisiones distintas para el mismo día</div>
        <div className="text-xs text-muted" style={{ marginBottom: 8 }}>Dos personas decidieron cómo se paga la misma salida, cada una en su teléfono. Las dos están guardadas y se está aplicando la última. Pónganse de acuerdo y cancelen la que no vale.</div>
        {enc.map(c => <div key={`${c.trabajadorId}-${c.fecha}`} style={{ padding: "6px 0", borderTop: "1px solid var(--border)" }}>
          <div className="text-sm"><b>{nombreDe(c.trabajadorId)}</b> · {fechaDicha(c.fecha)}</div>
          {c.decisiones.map(d => <div key={d.ev} className="flex-b" style={{ gap: 8, marginTop: 4 }}>
            <span className="text-xs">{PAGO_DE_JORNADA[d.pago] || d.pago}{d.ev === c.vale ? " (es la que se está aplicando)" : ""} — {d.quien}, {cuandoDe(d.capturado)}: «{d.motivo}»</span>
            {seOfrece(session, "decidir_asistencia") && <button className="btn btn-outline btn-sm" style={{ flex: "0 0 auto" }} aria-label={`Cancelar la decisión de ${d.quien}`} onClick={() => cancelarDec(d.ev)}>Cancelar ésta</button>}
          </div>)}
        </div>)}
      </div>; })()}
    {historial.length > 0 && <div className="card">
      <div className="card-title">Decisiones sobre cómo se paga un día</div>
      <div className="text-xs text-muted" style={{ marginBottom: 8 }}>Todas las que se han tomado esta semana, también las canceladas. Ninguna se borra.</div>
      {historial.map(d => <div key={d.ev} style={{ padding: "6px 0", borderTop: "1px solid var(--border)" }}>
        <div className="flex-b" style={{ gap: 8 }}>
          <span className="text-sm" style={d.estado === "cancelada" ? { textDecoration: "line-through", opacity: .7 } : null}><b>{nombreDeQuien(d.trabajadorId)}</b> · {fechaDicha(d.fecha)} · {PAGO_DE_JORNADA[d.pago] || d.pago}</span>
          {d.estado === "vigente" && seOfrece(session, "decidir_asistencia") && <button className="acc-link" style={{ flex: "0 0 auto" }} aria-label={`Cancelar la decisión del ${d.fecha} de ${nombreDeQuien(d.trabajadorId)} tomada por ${d.quien}`} onClick={() => cancelarDec(d.ev)}>Cancelar</button>}
        </div>
        <div className="text-xs text-muted">La tomó {d.quien || "—"} el {cuandoDe(d.capturado)}: «{d.motivo}»</div>
        <div className="text-xs" style={{ color: d.estado === "vigente" && d.vale ? "var(--green)" : "var(--muted)" }}>{d.estado === "cancelada" ? `Cancelada por ${d.cancelada?.por || "—"} el ${d.cancelada?.cuando ? cuandoDe(d.cancelada.cuando) : "—"}: «${d.cancelada?.motivo || ""}»` : d.estado === "rechazada" ? "La base no la autorizó: no cuenta." : d.estado === "por_validar" ? "Por validar: todavía no llega a la base y no cuenta." : d.vale ? "Es la que se está aplicando." : "Vigente, pero no se aplica: hay otra más reciente para ese día."}</div>
      </div>)}
    </div>}
    {mo.salidasPorRevisar.length > 0 && <div className="card" style={{ borderColor: "var(--gold)" }}>
      <div className="card-title">Salieron antes: por revisar</div>
      <div className="text-xs text-muted" style={{ marginBottom: 8 }}>Mientras nadie decida, su día se paga completo. No hay descuento automático.</div>
      {mo.salidasPorRevisar.map(c => <div key={`${c.trabajadorId}-${c.fecha}`} className="mo-act"><span>{c.nombre}<div className="text-xs text-muted">{fechaDicha(c.fecha)} · estuvo {horasDe(c.minutos)}</div></span><span />{seOfrece(session, "decidir_asistencia") ? <button className="acc-link" onClick={() => { setDec({ caso: c, situacion: "", pago: "", motivo: "" }); setDice(""); }}>Decidir</button> : <span className="text-xs text-muted">lo decide quien tiene ese permiso</span>}</div>)}
    </div>}
    {presentes.length > 0 && <div className="card" style={{ borderColor: "var(--gold)" }}>
      <div className="card-title">Vinieron, pero falta decir en qué trabajaron</div>
      <div className="text-xs text-muted" style={{ marginBottom: 8 }}>Alguien los marcó presentes en el pase de lista, pero no checaron ni tienen actividad ese día. El pase de lista no dice en qué parcela trabajaron, así que todavía no tienen pago ni costo. Se resuelve registrando su actividad de ese día (o, si no trabajaron, diciendo qué pasó).</div>
      {presentes.map(x => <div key={`${x.t.id}-${x.fecha}`} className="mo-act"><span>{x.t.nombre}<div className="text-xs text-muted">{fechaDicha(x.fecha)} · presente en el pase de lista</div></span><span /><button className="acc-link" onClick={() => { setAus({ trabajadorId: x.t.id, desde: x.fecha, hasta: x.fecha, clase: "", paga: "", causa: "", autorizo: "" }); setDice(""); }}>No trabajó: decir qué pasó</button></div>)}
    </div>}
    {festivos.map(f => <DiaFestivo key={f} dia={comoEstaEn(data, f)} data={data} add={add} upd={upd} session={session} siempre />)}
    <DiasSinRegistrar conLaHoja={conLaHoja} hoy={hoy} hoySinNada={nadie.has(hoy)} atrasados={atrasados} sinMarcas={sinMarcas} abrirTabla={abrirTabla} sinTrabajo={cerrada ? null : { data, add, session }} />
    {(atrasados.length > 0 || sinMarcas.size > 0) && <button className="acc-link" style={{ margin: "0 4px 10px", padding: 0 }} aria-expanded={verDeNadie} onClick={() => setVerDeNadie(v => !v)}>{verDeNadie ? "Ocultar la lista persona por persona de esos días" : "No se trabajó alguno de esos días: decir qué pasó con cada quien"}</button>}
    {[...new Set(sinRegistro.map(x => x.fecha))].sort().map(f => <SiguenDeVacaciones key={`vac-${f}`} fecha={f} data={data} add={add} session={session} />)}
    {sinRegistro.length > 0 && <div className="card">
      <div className="card-title">No vinieron y nadie ha dicho por qué</div>
      <div className="text-xs text-muted" style={{ marginBottom: 8 }}>No es una falta todavía: es una pregunta. Esos días no tienen pago hasta que se diga qué pasó.</div>
      {enTramos(sinRegistro).map(x => { const varios = x.dias > 1; return <div key={`${x.t.id}-${x.desde}`} className="mo-act"><span>{x.t.nombre}<div className="text-xs text-muted">{varios ? `${x.dias} días seguidos: del ${diaConNombre(x.desde)} al ${diaConNombre(x.hasta)}` : fechaDicha(x.desde)}</div>
        {abrirTabla && <button className="acc-link text-xs" style={{ padding: 0 }} aria-label={varios ? `${x.t.nombre} sí vino: registrar sus días en la tabla, desde el ${diaConNombre(x.desde)}` : `${x.t.nombre} sí vino el ${diaConNombre(x.desde)}: registrar su día en la tabla`} onClick={() => abrirTabla(x.desde)}>Sí vino: registrar {varios ? "sus días" : "su día"}</button>}</span><span /><button className="acc-link" onClick={() => { setAus({ trabajadorId: x.t.id, desde: x.desde, hasta: x.hasta, clase: "", paga: "", causa: "", autorizo: "" }); setDice(""); }}>Decir qué pasó</button></div>; })}
    </div>}
    {ausencias.length > 0 && <div className="card">
      <div className="card-title">Ausencias de la semana</div>
      {ausenciasJuntas(ausencias).map(({ e, dias }) => <div key={e.id} className="mo-act"><span>{nombre(e.datos.trabajadorId)} · {CLASES_AUSENCIA[e.datos.clase].nombre}<div className="text-xs text-muted">{dias.length > 1 ? `${dias.length} días: ${diasConNombre(dias)}` : fechaDicha(e.fecha)} · {e.datos.paga ? "se paga" : "no se paga"}{e.datos.causa ? ` · ${e.datos.causa}` : ""}{e.datos.autorizo ? ` · autorizó ${e.datos.autorizo}` : ""}{e.origen ? " · corregida: antes era falta" : ""}</div></span><span />{e.datos.clase === "falta" ? <button className="acc-link" onClick={() => { setJus({ evento: e, causa: "", paga: "", autorizo: "" }); setDice(""); }}>Justificar</button> : <span />}</div>)}
    </div>}
    <div className="card">
      <div className="card-title">Quién viene los sábados</div>
      <div className="text-xs text-muted" style={{ marginBottom: 8 }}>El calendario de cada quien. A quien no le toca el sábado no se le pregunta por qué no vino. El pago sigue siendo semanal para todos.</div>
      {(data.trabajadores || []).filter(t => t.activo !== false).map(t => <div key={t.id} className="mo-act"><span>{t.nombre}</span><span className="text-muted">{leToca(t, "2026-11-21") ? "lunes a sábado" : "lunes a viernes"}</span>{quien.rol === "admin" ? <button className="acc-link" onClick={() => alternaSabado(t)}>Cambiar</button> : <span />}</div>)}
    </div>
    <ReglasDelRancho data={data} add={add} session={session} claves={["tolerancia_salida_min"]} />

    {aus && <div className="modal-overlay" onClick={e => { if (e.target === e.currentTarget) setAus(null); }}><div className="modal-sheet">
      <div className="card-title">Permiso, descanso, vacaciones o falta</div>
      <select className="inp" aria-label="De quién" value={aus.trabajadorId} onChange={e => setAus(a => ({ ...a, trabajadorId: e.target.value }))} style={{ marginBottom: 8 }}><option value="">¿De quién?</option>{(data.trabajadores || []).filter(t => t.activo !== false).map(t => <option key={t.id} value={t.id}>{t.nombre}</option>)}{(data.encargados || []).filter(t => t.activo !== false).map(t => <option key={t.id} value={t.id}>{t.nombre} (encargado)</option>)}</select>
      <div style={{ display: "flex", gap: 8, marginBottom: 8 }}><input type="date" className="inp" aria-label="Desde" value={aus.desde} onChange={e => setAus(a => ({ ...a, desde: e.target.value, hasta: a.hasta < e.target.value ? e.target.value : a.hasta }))} /><input type="date" className="inp" aria-label="Hasta" value={aus.hasta} min={aus.desde} onChange={e => setAus(a => ({ ...a, hasta: e.target.value }))} /></div>
      <select className="inp" aria-label="Qué fue" value={aus.clase} onChange={e => setAus(a => ({ ...a, clase: e.target.value }))} style={{ marginBottom: 8 }}><option value="">¿Qué fue?</option>{Object.entries(CLASES_AUSENCIA).map(([k, v]) => <option key={k} value={k}>{v.nombre}</option>)}</select>
      {aus.clase && <div className="text-xs text-muted" style={{ marginBottom: 8 }}>{aus.clase === "falta" ? "No se paga ese día. Si después trae justificación, se corrige aquí mismo y queda el historial." : aus.clase === "justificada" ? "Tú decides si se paga, y queda con tu nombre." : aus.clase === "vacaciones" ? "Se pagan en su semana y se descuentan de sus días. Su costo ya se fue generando como prestación: no se carga otra vez." : "Se paga el día completo."}</div>}
      {aus.clase === "justificada" && <select className="inp" aria-label="Se paga" value={aus.paga} onChange={e => setAus(a => ({ ...a, paga: e.target.value }))} style={{ marginBottom: 8 }}><option value="">¿Se pagan esos días?</option><option value="si">Sí se pagan</option><option value="no">No se pagan</option></select>}
      {aus.clase && aus.clase !== "falta" && <><input className="inp" aria-label="Causa" placeholder="Causa" value={aus.causa} onChange={e => setAus(a => ({ ...a, causa: e.target.value }))} style={{ marginBottom: 8 }} /><input className="inp" aria-label="Quién autorizó" placeholder="Quién lo autorizó" value={aus.autorizo} onChange={e => setAus(a => ({ ...a, autorizo: e.target.value }))} style={{ marginBottom: 8 }} /></>}
      {dice && <div className="text-sm" style={{ color: "var(--red)", marginBottom: 8 }}>{dice}</div>}
      <div style={{ display: "flex", gap: 8 }}><button className="btn btn-outline" style={{ flex: 1 }} onClick={() => setAus(null)}>No</button><button className="btn btn-accent" style={{ flex: 1 }} onClick={guardarAus}>Guardar</button></div>
    </div></div>}
    {dec && <div className="modal-overlay" onClick={e => { if (e.target === e.currentTarget) setDec(null); }}><div className="modal-sheet">
      <div className="card-title">{dec.caso.nombre} · {fechaDicha(dec.caso.fecha)}</div>
      <div className="text-sm text-muted" style={{ marginBottom: 10 }}>Estuvo {horasDe(dec.caso.minutos)}. Su día es de {fmt(dec.caso.sueldo)}.</div>
      <select className="inp" aria-label="Qué pasó" value={dec.situacion} onChange={e => setDec(d => ({ ...d, situacion: e.target.value, pago: d.pago || (["terminada", "autorizada"].includes(e.target.value) ? "completo" : "") }))} style={{ marginBottom: 8 }}><option value="">¿Qué pasó?</option>{Object.entries(SITUACIONES_SALIDA).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
      <select className="inp" aria-label="Cómo se paga" value={dec.pago} onChange={e => setDec(d => ({ ...d, pago: e.target.value }))} style={{ marginBottom: 8 }}><option value="">¿Cómo se paga ese día?</option>{Object.entries(PAGO_DE_JORNADA).filter(([k]) => k !== "festivo" || festivoEn(dec.caso.fecha)).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
      <input className="inp" aria-label="Por qué se decide así" placeholder="Por qué (queda escrito con tu nombre)" value={dec.motivo} onChange={e => setDec(d => ({ ...d, motivo: e.target.value }))} style={{ marginBottom: 10 }} />
      {dice && <div className="text-sm" style={{ color: "var(--red)", marginBottom: 8 }}>{dice}</div>}
      <div style={{ display: "flex", gap: 8 }}><button className="btn btn-outline" style={{ flex: 1 }} onClick={() => setDec(null)}>No</button><button className="btn btn-accent" style={{ flex: 1 }} onClick={guardarDec}>Guardar decisión</button></div>
    </div></div>}
    {jus && <div className="modal-overlay" onClick={e => { if (e.target === e.currentTarget) setJus(null); }}><div className="modal-sheet">
      <div className="card-title">Justificar la falta de {nombre(jus.evento.datos.trabajadorId)} del {fechaDicha(jus.evento.fecha)}</div>
      <div className="text-sm text-muted" style={{ marginBottom: 10 }}>La falta no se borra: queda corregida, y se ve qué era antes.</div>
      <input className="inp" aria-label="Justificación" placeholder="Justificación" value={jus.causa} onChange={e => setJus(j => ({ ...j, causa: e.target.value }))} style={{ marginBottom: 8 }} />
      <input className="inp" aria-label="Quién la aceptó" placeholder="Quién la aceptó" value={jus.autorizo} onChange={e => setJus(j => ({ ...j, autorizo: e.target.value }))} style={{ marginBottom: 8 }} />
      <select className="inp" aria-label="Se paga el día" value={jus.paga} onChange={e => setJus(j => ({ ...j, paga: e.target.value }))} style={{ marginBottom: 10 }}><option value="">¿Se paga ese día?</option><option value="si">Sí se paga</option><option value="no">No se paga</option></select>
      {dice && <div className="text-sm" style={{ color: "var(--red)", marginBottom: 8 }}>{dice}</div>}
      <div style={{ display: "flex", gap: 8 }}><button className="btn btn-outline" style={{ flex: 1 }} onClick={() => setJus(null)}>No</button><button className="btn btn-accent" style={{ flex: 1 }} onClick={guardarJus}>Guardar</button></div>
    </div></div>}
  </>);
}

// Horas adicionales: registradas (salen solas), reconocidas (lo decide alguien) y sin tratar.
function PanelHoras({ data, add, session, ini, fin }) {
  const [alcance, setAlcance] = useState("semana"); const [rec, setRec] = useState(null); const [dice, setDice] = useState(""); const [abre, setAbre] = useState(null);
  const hoy = today();
  const r = alcance === "semana" ? { desde: ini, hasta: fin } : alcance === "mes" ? { desde: `${ini.slice(0, 7)}-01`, hasta: `${ini.slice(0, 7)}-31` } : { desde: `${ini.slice(0, 4)}-01-01`, hasta: `${ini.slice(0, 4)}-12-31` };
  const todas = useMemo(() => manoDeObra(data.eventos, quienesChecan(data), { desde: r.desde, hasta: r.hasta, hoy, ahora: new Date().toISOString() }).horasAdicionales, [data.eventos, data.trabajadores, data.encargados, r.desde, r.hasta]);
  const gente = quienesChecan(data).map(t => ({ t, c: cuentaDeHoras(todas, data.eventos, { trabajadorId: t.id, desde: r.desde, hasta: r.hasta }) })).filter(x => x.c.registradas > 0 || x.c.reconocimientos.length > 0);
  const guardar = () => { const x = reconocerHoras({ permitido: puedeOp("decidir_asistencia"), ...rec, quien: quienDe(session), cuando: new Date().toISOString(), fecha: hoy }); if (!x.ok) { setDice(x.dice); return; } add("eventos", x.evento); setRec(null); setDice(""); };
  return (<>
    <div className="tabs-pill">{[["semana", "Esta semana"], ["mes", "El mes"], ["anio", "El año"]].map(([v, t]) => <button key={v} className={`tab-pill${alcance === v ? " active" : ""}`} onClick={() => setAlcance(v)}>{t}</button>)}</div>
    <div className="card"><div className="text-xs text-muted">Las horas adicionales salen solas del checador (lo que cada quien estuvo por encima de su horario). Registrarlas no cambia el pago ni las da por saldadas: reconocerlas, y qué se hace con ellas, es una decisión con nombre.</div></div>
    {gente.length === 0 && <div className="card"><div className="text-sm text-muted">Nadie tiene horas adicionales en estas fechas.</div></div>}
    {gente.map(({ t, c }) => (
      <div key={t.id} className="card">
        <div className="flex-b"><span className="card-title" style={{ marginBottom: 0 }}>{t.nombre}</span><b>{horasDe(c.registradas)}</b></div>
        <div className="mo-act"><span>Registradas</span><span className="text-muted">{c.dias.length} {c.dias.length === 1 ? "día" : "días"}</span><b>{horasDe(c.registradas)}</b></div>
        <div className="mo-act"><span>Reconocidas</span><span /><b>{horasDe(c.reconocidas)}</b></div>
        <div className="mo-act"><span>Sin tratar</span><span /><b style={{ color: c.sinTratar > 0 ? "var(--gold)" : undefined }}>{horasDe(c.sinTratar)}</b></div>
        {c.reconocimientos.map(x => <div key={x.ev} className="text-xs text-muted">{periodoCorto(x.desde, x.hasta)}: {x.horas} h · {x.tratamiento} · autorizó {x.autorizo}</div>)}
        <div className="jor-acc"><button onClick={() => setAbre(abre === t.id ? null : t.id)}>{abre === t.id ? "Ocultar fechas" : "Ver fechas"}</button>{seOfrece(session, "decidir_asistencia") && <button onClick={() => { setRec({ trabajadorId: t.id, desde: r.desde, hasta: r.hasta > hoy ? hoy : r.hasta, horas: "", tratamiento: "", autorizo: "" }); setDice(""); }}>Reconocer horas</button>}</div>
        {abre === t.id && c.dias.map(d => <div key={d.fecha} className="text-xs text-muted">{fechaDicha(d.fecha)}: {horasDe(d.minutos)}{d.provisional ? " (sigue adentro)" : ""}</div>)}
      </div>
    ))}
    {rec && <div className="modal-overlay" onClick={e => { if (e.target === e.currentTarget) setRec(null); }}><div className="modal-sheet">
      <div className="card-title">Reconocer horas</div>
      <div className="text-sm text-muted" style={{ marginBottom: 10 }}>Queda escrito cuántas se reconocen y qué se va a hacer con ellas. La app no las paga sola.</div>
      <input className="inp" type="number" inputMode="decimal" aria-label="Horas que se reconocen" placeholder="¿Cuántas horas?" value={rec.horas} onChange={e => setRec(x => ({ ...x, horas: e.target.value }))} style={{ marginBottom: 8 }} />
      <input className="inp" aria-label="Qué se hace con ellas" placeholder="Qué se va a hacer (se pagan, se compensan…)" value={rec.tratamiento} onChange={e => setRec(x => ({ ...x, tratamiento: e.target.value }))} style={{ marginBottom: 8 }} />
      <input className="inp" aria-label="Quién autoriza las horas" placeholder="Quién lo autoriza" value={rec.autorizo} onChange={e => setRec(x => ({ ...x, autorizo: e.target.value }))} style={{ marginBottom: 10 }} />
      {dice && <div className="text-sm" style={{ color: "var(--red)", marginBottom: 8 }}>{dice}</div>}
      <div style={{ display: "flex", gap: 8 }}><button className="btn btn-outline" style={{ flex: 1 }} onClick={() => setRec(null)}>No</button><button className="btn btn-accent" style={{ flex: 1 }} onClick={guardar}>Guardar</button></div>
    </div></div>}
  </>);
}

// PAGAR A TODOS DE UN JALÓN: por persona, la transferencia (de entrada, lo dispersado la semana pasada) y el efectivo (lo
// que falta). Se revisa y se registra con un toque; cada persona queda con sus pagos. Los abonos a préstamo no se tocan aquí.
// Los renglones se arman cada vez de lo que hay (`conLoEscrito`): con la lista abierta, lo que se cambie abajo le llega. `noVa`: lo que falta en esta cuenta.
function PagarATodos({ propuestas, sinDecir = [], noVa, sinPoner = "", desde, hasta, add, session, onClose, onAbonar, abrirTabla = null, onExplicar }) {
  const [escrito, setEscrito] = useState({}), [dice, setDice] = useState(""), filas = conLoEscrito(propuestas, escrito), deQuien = sinDecir.filter(x => !propuestas.some(f => f.quiza?.nombre === x.nombre));   // a quien se llama igual que uno de la lista se le pregunta en su renglón
  const cambia = (id, campo, v) => setEscrito(x => ({ ...x, [id]: { ...x[id], [campo]: v } }));
  const T = (k) => sumarDinero(filas.map(f => Number(f[k]) || 0)), total = sumarDinero(T("transferencia"), T("efectivo")), falta = sumarDinero(filas.map(f => f.pendiente));
  const registrar = () => {
    if (sinPoner) { setDice(`${sinPoner} Ponlo con “Abonar a préstamo” en su renglón, o borra la cantidad.`); return; }
    const r = registrarPagosDeTodos({ filas, desde, hasta, permitido: puedeOp("autorizar_pagos"), quien: quienDe(session), cuando: new Date().toISOString(), fecha: today() });
    if (!r.ok) { setDice(r.dice); return; }
    r.eventos.forEach(e => add("eventos", e));
    onClose([`Quedaron registrados los pagos de ${r.personas} persona${r.personas === 1 ? "" : "s"}: ${fmt(r.porMedio.transferencia)} por transferencia y ${fmt(r.porMedio.efectivo)} en efectivo. Cuando firmen la lista, sube su foto: es el comprobante de la semana.`, ...r.avisos]);
  };
  return (
    <div className="card captura" role="region" aria-label="Pagar a todos">
      <div className="card-title">Pagar a todos</div>
      <div className="text-xs text-muted" style={{ marginBottom: 8 }}>De entrada, a cada quien la transferencia que se le dispersó la semana pasada y el resto en efectivo. Cambia lo que no sea igual. Los abonos a préstamo se ponen antes, en el renglón de cada quien: aquí no se descuenta nada.</div>
      {(noVa.deTodos.length > 0 || noVa.dePersonas.length > 0) && <div role="note" aria-label="Lo que no va en esta cuenta" className="text-sm" style={{ margin: "0 0 10px", padding: 10, border: "1px solid var(--gold)", borderRadius: 10 }}>
        <b>Antes de pagar: esto no va en la cuenta</b>
        {[...noVa.deTodos, ...noVa.dePersonas].map((x, i) => <div key={i} style={{ marginTop: 4 }}>{x}</div>)}
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 8 }}>
          {abrirTabla && noVa.dias.map(f => <button key={f} className="btn btn-outline btn-sm" onClick={() => abrirTabla(f)}>Abrir la tabla del {diaConNombre(f)}</button>)}
          {noVa.dePersonas.length > 0 && <button className="btn btn-outline btn-sm" onClick={onExplicar}>Decir qué pasó</button>}
        </div>
      </div>}
      {deQuien.length > 0 && <div className="text-sm" style={{ marginBottom: 8, color: "var(--gold)" }}>En la raya de la semana pasada también se le dispersó a {deQuien.map(x => `${x.nombre} (${fmt(x.transferencia)})`).join(", ")}, y falta decir quién es: si está en esta lista, escribe su transferencia.</div>}
      {filas.map(f => <div key={f.a.id} style={{ borderTop: "1px solid var(--border-soft)", padding: "8px 0" }}>
        <div className="flex-b text-sm"><b>{f.a.nombre}</b><span className="text-muted">falta {fmt(f.pendiente)}</span></div>
        {noVa.de(f.a.id) && <div className="text-xs" style={{ color: "var(--gold)" }}>{noVa.de(f.a.id)}</div>}
        {f.debe > 0.004 && <div className="text-xs" style={{ color: "var(--gold)" }}>Debe {fmt(f.debe)} de préstamo{f.acuerdo ? ` · ${f.acuerdo}` : ""}. <button className="acc-link text-xs" style={{ padding: 0 }} onClick={() => onAbonar(f.a)}>Ponerle un abono</button></div>}
        {f.quiza && !(Number(f.transferencia) > 0) && <div className="text-xs" style={{ color: "var(--gold)" }}>En la raya de la semana pasada se le dispersaron {fmt(f.quiza.disperso)} a “{f.quiza.nombre}”. <button className="acc-link text-xs" style={{ padding: 0 }} onClick={() => cambia(f.a.id, "transferencia", String(f.quiza.transferencia))}>Es la misma persona: {f.quiza.disperso > f.quiza.transferencia ? `ponerle ${fmt(f.quiza.transferencia)}` : "ponérselos"}</button></div>}
        <div style={{ display: "flex", gap: 8, marginTop: 4 }}>
          <div style={{ flex: 1 }}><label className="text-xs text-muted" htmlFor={`tj-t-${f.a.id}`}>Transferencia</label><input id={`tj-t-${f.a.id}`} className="inp" type="number" inputMode="decimal" aria-label={`Transferencia de ${f.a.nombre}`} value={f.transferencia} onChange={e => cambia(f.a.id, "transferencia", e.target.value)} style={{ marginBottom: 0 }} /></div>
          <div style={{ flex: 1 }}><label className="text-xs text-muted" htmlFor={`tj-e-${f.a.id}`}>Efectivo</label><input id={`tj-e-${f.a.id}`} className="inp" type="number" inputMode="decimal" aria-label={`Efectivo de ${f.a.nombre}`} value={f.efectivo} onChange={e => cambia(f.a.id, "efectivo", e.target.value)} style={{ marginBottom: 0 }} /></div>
        </div>
        {f.recortada && <div className="text-xs" style={{ color: "var(--gold)" }}>La semana pasada se le dispersó más de lo que hoy se le debe: se propone sólo lo que falta.</div>}
        {Math.abs(sumarDinero(Number(f.transferencia) || 0, Number(f.efectivo) || 0, -f.pendiente)) > 0.004 && <div className="text-xs" style={{ color: "var(--gold)" }}>Suma {fmt(sumarDinero(Number(f.transferencia) || 0, Number(f.efectivo) || 0))}: {sumarDinero(Number(f.transferencia) || 0, Number(f.efectivo) || 0) > f.pendiente ? "más" : "menos"} de lo que falta.</div>}
      </div>)}
      <div className="captura-pie">
        <div className="text-sm" style={{ marginBottom: 6 }}>Transferencia {fmt(T("transferencia"))} · efectivo {fmt(T("efectivo"))} · total <b>{fmt(total)}</b>{Math.abs(total - falta) > 0.004 ? ` de ${fmt(falta)} que falta` : ""}</div>
        {dice && <div role="alert" className="text-sm" style={{ color: "var(--red)", marginBottom: 6 }}>{dice}</div>}
        <div style={{ display: "flex", gap: 8 }}><button className="btn btn-outline" style={{ flex: 1 }} onClick={() => onClose()}>No</button><button className="btn btn-accent" style={{ flex: 2 }} onClick={registrar}>Registrar los pagos de {filas.filter(f => (Number(f.transferencia) || 0) + (Number(f.efectivo) || 0) > 0).length}</button></div>
      </div>
    </div>
  );
}
// La foto de la lista de raya firmada: el comprobante de los pagos de la semana. Se guarda como un hecho; otra foto es otra
// versión y la anterior se queda.
function ListaFirmada({ data, add, session, desde, hasta }) {
  const listas = listasFirmadasDe(data.eventos, desde, hasta), [ver, setVer] = useState(false), [dice, setDice] = useState(null);
  const puede = seOfrece(session, "autorizar_pagos") || session.role === "admin";
  const subir = (e) => { const x = e.target.files?.[0]; if (!x) return; const fr = new FileReader();
    fr.onload = () => { const r = guardarListaFirmada({ desde, hasta, foto: fr.result, quien: quienDe(session), cuando: new Date().toISOString(), fecha: today() });
      if (!r.ok) { setDice({ ok: false, t: r.dice }); return; } add("eventos", r.evento); setDice({ ok: true, t: "Quedó guardada la foto de la lista firmada de esta semana." }); };
    fr.readAsDataURL(x); e.target.value = ""; };
  const ultima = listas[listas.length - 1];
  return (
    <div style={{ marginTop: 10, paddingTop: 10, borderTop: "1px solid var(--border-soft)" }} role="group" aria-label="Lista de raya firmada">
      <div className="text-sm">{ultima ? <>Lista firmada: guardada el {diaConNombre(ultima.fecha) || ultima.fecha} por {ultima.quien?.nombre || "alguien"}{listas.length > 1 ? ` (${listas.length} fotos)` : ""}.</> : "Lista firmada: todavía no está la foto. Es el comprobante de los pagos de esta semana."}</div>
      {ultima && <button className="acc-link" style={{ padding: 0, marginTop: 4 }} onClick={() => setVer(v => !v)}>{ver ? "Ocultar la foto" : "Ver la foto"}</button>}
      {ver && listas.map(l => <div key={l.id} style={{ marginTop: 6 }}><Foto src={l.datos.foto} alt="Lista de raya firmada" style={{ width: "100%", borderRadius: 8 }} /></div>)}
      {puede && <label className="btn btn-outline" style={{ display: "block", textAlign: "center", marginTop: 8, cursor: "pointer" }}>{ultima ? "Subir otra foto" : "Subir la foto de la lista firmada"}<input type="file" accept="image/*,application/pdf" capture="environment" aria-label="Foto de la lista de raya firmada" onChange={subir} style={{ display: "none" }} /></label>}
      {dice && <div role={dice.ok ? "status" : "alert"} className="text-xs" style={{ marginTop: 6, color: dice.ok ? "var(--safe)" : "var(--red)" }}>{dice.t}</div>}
    </div>
  );
}

// `irA`: con qué pestaña abrir ({ tab, abrir }) y en qué semana (`semana`: su lunes), cuando se llega desde un aviso del inicio.
function NominaSemanal({ data, add, upd, session, onClose, onIr = null, irA = null }) {
  const [offset, setOffset] = useState(() => (irA?.semana ? Math.min(0, Math.round((Date.parse(irA.semana) - Date.parse(rangoSemanaNomina(0).ini)) / 604800000)) : 0));
  const [tab, setTab] = useState(irA?.tab || "planta");
  const [pagoA, setPagoA] = useState(null);       // renglón al que se le registra un pago
  const [recibo, setRecibo] = useState(null);     // lo que se le pasa a <ReciboInterno>
  const [avisosPago, setAvisosPago] = useState([]);
  const [verDias, setVerDias] = useState(null);
  const [desc, setDesc] = useState({}); // el abono a su préstamo que se está escribiendo, por persona {id: monto}: no cuenta hasta que se pone
  const [verImprimir, setVerImprimir] = useState(false);
  const [conMil, setConMil] = useState(false);
  const [prestar, setPrestar] = useState(null);   // { id, nombre, monto, motivo, semanas, medio, dice }
  const [deUnJalon, setDeUnJalon] = useState(false); // si está abierto «Pagar a todos»
  useEffect(() => { setDeUnJalon(false); setDesc({}); }, [offset]);   // otra semana, otras cuentas
  const { ini, fin } = rangoSemanaNomina(offset);
  const prestaEnUnPaso = seOfrece(session, "autorizar_prestamos") && seOfrece(session, "autorizar_pagos");
  const guardarPrestamo = () => {
    const r = prestarDeUnaVez({ permitidoAutorizar: puedeOp("autorizar_prestamos"), permitidoEntregar: puedeOp("autorizar_pagos"), trabajador: { id: prestar.id, nombre: prestar.nombre }, monto: prestar.monto, motivo: prestar.motivo, semanas: prestar.semanas, medio: prestar.medio, recibe: prestar.nombre, quien: quienDe(session), cuando: new Date().toISOString(), fecha: today() });
    if (!r.ok) { setPrestar(x => ({ ...x, dice: r.dice })); return; }
    r.eventos.forEach(e => add("eventos", e)); setPrestar(null);
  };

  // La cuenta de la semana de cada quien (src/semanaDePago.js): la misma que leen ¿Alcanza?, el inicio de Finanzas, ¿Cómo vamos? y el asistente.
  // UN DÍA QUE NADIE REGISTRÓ no son veintitrés personas que «no vinieron»: se dice una vez por día y lleva a su tabla.
  // Lo mismo quien está PINTADO y no tiene entrada ni salida: no es que no vino, le faltan sus marcas.
  const hoyN = today(), semana = useMemo(() => semanaDePago(data, { desde: ini, hasta: fin, hoy: hoyN, ahora: new Date().toISOString() }), [data, ini, fin, hoyN]);
  const { mo: moSemana, raya: conLaRaya, nadie, sinMarcas } = semana, pagadaConLaHoja = conLaRaya.personas > 0 || conLaRaya.pagadosEnLaApp.size > 0;
  const atrasados = [...nadie].filter(f => f < hoyN).sort(), hoySinNada = nadie.has(hoyN);
  // Los festivos de ley de esa semana (desde tres días antes): se descansó, o a quién se le paga el doble.
  const festivos = festivosEntre(ini, fin).map(f => f.fecha).filter(f => f <= sumarDias(hoyN, FESTIVO_ANTES));
  const abrirTabla = onIr ? (fecha) => onIr("eldia", { tab: "cortes", fecha }) : null;
  const ETQ_DIA = { calendario: "día de su calendario", trabajo: "trabajó", ausencia_pagada: "ausencia pagada", ausencia_sin_pago: "ausencia sin pago", sin_registro: "no vino: falta decir por qué", no_le_toca: "no le toca", futuro: "" };
  // Renglón de nómina de una persona en la semana
  const renglon = (p) => {
    const c = semana.de(p);
    const prestamos = vivos(data.prestamos).filter(x => x.trabajadorId === p.id && x.estado === "activo");
    const saldoPrestamo = prestamos.reduce((s, x) => s + Math.max(0, (x.monto || 0) - (x.abonado || 0)), 0);
    // Para la hoja que se firma: lo que se le prestó esta semana, lo que debía al cerrarla y el abono que se acordó.
    const prestado = prestadoEnLaSemana(vivos(data.prestamos), p.id, ini, fin), debeAlCierre = deudaAlCierre(vivos(data.prestamos), p.id, fin), acordado = abonoAcordado(prestamos);
    // El abono que se está escribiendo aquí y todavía no se pone: se enseña cómo quedaría, y no cuenta en ningún lado (`abonoPorPoner`).
    const escrito = abonoPorPoner(desc[p.id], { mo: c.mo, retencion: c.retencion, yaDescontado: c.yaDescontado, saldoPrestamo });
    return { ...c, saldoPrestamo, prestado, debeAlCierre, acordado, prestamos, porMedio: entregadoPorMedio(c.pagos), escrito, neto: c.mo - c.retencion - c.yaDescontado };
  };

  const todos = personalDeLaSemana(data).map(renglon);
  // Lo que entra al cierre de la semana: planta, encargados, y las cuentas de cuadrillas y temporales.
  const cqSemana = useMemo(() => cuentasDeCuadrillas(costoDeCuadrillas(data.eventos, { desde: ini, hasta: fin, criterioFlete: ajusteVigente(data.eventos, "criterio_flete").valor }).partes, { desde: ini, hasta: fin }), [data.eventos, ini, fin]);
  const paraCierre = todos.filter(r => r.mo > 0 || r.pagos.length > 0).map(r => ({ a: r.a, corresponde: r.mo, descuentos: r.saldo.descuentos, neto: r.saldo.neto, entregado: r.saldo.entregado, pendiente: r.saldo.pendiente }))
    .concat(cqSemana.map(c => { const sd = saldoDe({ corresponde: c.corresponde, pagos: pagosA(data.eventos, c.a, { desde: ini, hasta: fin }) }); return { a: c.a, corresponde: c.corresponde, descuentos: 0, neto: sd.neto, entregado: sd.entregado, pendiente: sd.pendiente }; }));
  const renglones = todos.filter(r => r.mo > 0 || r.saldoPrestamo > 0 || r.yaDescontado > 0 || r.prestado.length > 0 || r.debeAlCierre > 0 || r.sinExplicar.length > 0 || r.faltanMarcas.length > 0 || r.sem.sinPago > 0);
  // Lo que hay por resolver en Asistencia: cada salida por revisar y cada día sin explicar de una persona; un día que
  // nadie registró (o que se quedó sin marcas) cuenta UNA vez. Que hoy todavía no se registre no es un pendiente.
  const porResolver = moSemana.salidasPorRevisar.length + todos.reduce((k, r) => k + r.sinExplicar.length, 0) + atrasados.length + [...sinMarcas.keys()].filter(f => f < hoyN).length;
  const conceptosDe = (r) => r.sem.dias.filter(d => d.monto > 0 || d.estado === "ausencia_sin_pago").map(d => ({ fecha: d.fecha, monto: d.monto,
    que: d.estado === "trabajo" ? (d.festivo ? "Día festivo trabajado: su día y además el doble" : "Día trabajado") : d.estado === "calendario" ? "Día de su calendario" : `${CLASES_AUSENCIA[d.clase]?.nombre || "Ausencia"}${d.causa ? `: ${d.causa}` : ""}`,
    como: d.estado === "calendario" ? "asistencia por calendario, sin registro de horario" : d.estado === "trabajo" ? (d.origen === "checador" ? `del checador${d.minutos ? `, ${horasDe(d.minutos)}` : ""}` : "de la actividad registrada") : d.estado === "ausencia_pagada" ? `se paga el día · autorizó ${d.autorizo}` : "no se paga" }))
    .concat((r.deLaHoja?.trabajos || []).map(x => ({ fecha: x.fecha, monto: x.monto, que: x.que, como: "de la raya de Excel" }))).sort((a, b) => a.fecha.localeCompare(b.fecha));
  // Los días pagados sin trabajar, dichos por su nombre: «6 de vacaciones», «1 festivo». En la hoja que se firma, junto a los
  // trabajados: si no, quien estuvo de vacaciones firmaba «0 días» con su semana completa.
  const porClase = (r) => { const m = new Map(); for (const d of r.sem.dias) if (d.estado === "ausencia_pagada") m.set(d.clase, (m.get(d.clase) || 0) + 1); return [...m]; };
  const CORTO = { vacaciones: "vacaciones", festivo: "festivo", permiso: "permiso", descanso: "descanso", justificada: "justificado" };
  const sinTrabajarDe = (r) => juntar(porClase(r).map(([c, k]) => (c === "festivo" ? `${k} ${k === 1 ? "festivo" : "festivos"}` : c === "justificada" ? `${k} ${k === 1 ? "justificado" : "justificados"}` : `${k} de ${CORTO[c] || c}`)));   // «3 de vacaciones, 1 de descanso y 1 festivo»
  const diasDeLaHoja = (r) => [...(r.dias || !porClase(r).length ? [String(r.dias)] : []), ...porClase(r).map(([c, k]) => `${k} ${CORTO[c] || c}`)].join(" + ");
  const abrirReciboDe = (r) => setRecibo({ a: r.a, clase: "planta", conceptos: conceptosDe(r), saldo: r.saldo, pagos: r.pagos, autorizaciones: r.sem.dias.filter(d => d.autorizo).map(d => `${fechaDicha(d.fecha)}: ${d.autorizo}`), responsable: "" });
  if (recibo) return <ReciboInterno {...recibo} desde={ini} hasta={fin} data={data} add={add} session={session} onClose={() => setRecibo(null)} />;
  const totalMO = renglones.reduce((s, r) => s + r.mo, 0);
  const totalRet = renglones.reduce((s, r) => s + r.retencion, 0);
  const totalDesc = renglones.reduce((s, r) => s + r.yaDescontado, 0);
  const totalNeto = renglones.reduce((s, r) => s + r.neto, 0);
  const yaEntregado = sumarDinero(renglones.map(r => r.saldo.entregado)), porEntregar = sumarDinero(renglones.map(r => Math.max(0, r.saldo.pendiente)));
  // Para «Pagar a todos»: a quién le falta, qué debe y en qué quedó.
  // (Quien ya viene pagado en la raya no se propone: si le falta algo, se le registra a él solo.)
  const conPendiente = renglones.filter(r => !r.enRaya && !r.quizaEnLaHoja).map(r => ({ r, a: r.a, pendiente: r.saldo.pendiente, debe: r.saldoPrestamo, acuerdo: acuerdoDe(r.prestamos) })).filter(x => x.pendiente > 0.004);
  // UN ABONO ESCRITO Y SIN PONER (25 dic): antes de pagar o de sacar la hoja se pregunta; con «No» no sigue (o se pone, o se borra lo escrito).
  const escritos = renglones.filter(r => r.escrito > 0), quienesEscritos = (l) => l.map(r => `${r.p.nombre} (${fmt(r.escrito)})`).join(", ");
  const antesDe = async (l, sigue) => {
    if (l.length && !(await preguntar(`Escribiste un abono a su préstamo y todavía no está puesto: ${quienesEscritos(l)}. ¿Se pone ahora? Si no se le va a descontar, di que no y borra la cantidad.`))) return;
    if (l.every(ponerAbono)) sigue();
  };
  const conSuAbono = (r) => ({ ...r, saldo: { ...r.saldo, pendiente: sumarDinero(r.saldo.pendiente, -r.escrito) } });   // como queda ya puesto, sin esperar a que se vuelva a pintar
  const pagarATodos = () => { setAvisosPago([]); setDeUnJalon(true); };
  // Se arma cada vez de lo que hay: guardada al abrirla, un abono puesto abajo no le llegaba y a esa persona se le pagaba completo (25 dic).
  const deTodos = deUnJalon && conPendiente.length > 0 ? (antes => ({ sinDecir: antes.sinDecir, propuestas: propuestaDePagos(conPendiente, { anteriores: antes.pagos, sinDecir: antes.sinDecir, llave: llaveDeNombre }) }))(comoSePago(data, { desde: sumarDias(ini, -7), hasta: sumarDias(fin, -7) })) : null;
  const irASuAbono = (a) => { setDeUnJalon(false); setTimeout(() => { const x = document.getElementById(`abono-${a.id}`); if (x) { x.scrollIntoView({ block: "center" }); x.focus(); } }, 80); };
  const conLista = listasFirmadasDe(data.eventos, ini, fin).length > 0;
  const noVa = loQueNoVa(semana, renglones.filter(r => r.p.activo !== false && !r.p._porBaja), { hoy: hoyN });   // los días que no van en la cuenta, y de quién
  const explicar = () => { setDeUnJalon(false); setTab("asistencia"); };
  const abonoSinPoner = escritos.length ? `Escribiste un abono a su préstamo y todavía no está puesto: ${quienesEscritos(escritos)}.` : "";

  // Pone lo escrito como abono a los préstamos del trabajador (el más viejo primero). true = quedó.
  // Cada préstamo es un registro distinto: una actualización por cada uno (sin pisarse).
  function ponerAbono(r) {
    if (!(r.escrito > 0)) { avisar("Captura un abono mayor a cero"); return false; }
    // Cada abono es un movimiento propio, con la semana a la que pertenece: de ahí lo toma el cálculo de la semana.
    const ab = abonar({ permitido: puedeOp("autorizar_pagos"), prestamos: r.prestamos, monto: r.escrito, semana: { desde: ini, hasta: fin }, nota: `Pago de la semana ${periodoCorto(ini, fin)}`, quien: quienDe(session), cuando: new Date().toISOString(), fecha: today() });
    if (!ab.ok) { avisar(ab.dice); return false; }
    ab.eventos.forEach(e => add("eventos", e));
    setDesc(d => ({ ...d, [r.p.id]: "" })); return true;
  }

  // LA HOJA QUE SE FIRMA. Lo mismo que la lista en papel del rancho, pero sin que nadie tenga que escribir lo que se
  // puede calcular: lo que le corresponde, el abono a su préstamo, lo dispersado y el efectivo (de los pagos ya
  // registrados), el préstamo nuevo con en cuántas semanas lo paga, lo que le queda debiendo al cierre y, si se le
  // entregó de menos o de más, cuánto. Es control interno: no sustituye el recibo de nómina timbrado.
  if (verImprimir) {
    const th = (t, izq) => <th style={{ textAlign: izq ? "left" : "right", padding: "5px 5px", border: "1px solid #ccc", fontSize: 10.5, lineHeight: 1.2 }}>{t}</th>;
    const td = (v, extra = {}) => <td style={{ textAlign: "right", padding: "7px 5px", border: "1px solid #ccc", whiteSpace: "nowrap", ...extra }}>{v}</td>;
    const dinero = (n) => (n ? fmt(n) : "—");
    // Quien ya no trabaja aquí sólo sale si esta semana hay algo que entregarle o descontarle (Migue, 23 dic).
    const deLaHoja = renglones.filter(r => (r.p.activo !== false && !r.p._porBaja) || r.mo > 0 || r.pagos.length > 0 || r.yaDescontado > 0 || r.prestado.length > 0);
    const conRet = renglones.some(r => r.retencion > 0), conFalta = renglones.some(r => Math.abs(r.saldo.pendiente) > 0.004);
    const T = (f) => sumarDinero(deLaHoja.map(f));
    const nuevoDe = (r) => r.prestado.length ? r.prestado.map(x => `${fmt(x.monto)}${x.medio !== "efectivo" ? ` (${(MEDIOS_DE_PAGO[x.medio] || x.medio).toLowerCase()})` : ""}${x.abonoSemanal ? ` · ${fmt(x.abonoSemanal)}/sem` : ""}`).join(" + ") : "—";
    const sinPagar = renglones.filter(r => r.saldo.entregado === 0 && r.saldo.neto > 0).length;
    return (
      <div>
        <div className="top-bar"><button className="btn-ghost" onClick={() => setVerImprimir(false)}>‹</button><h2>Hoja para firmar</h2></div>
        <div className="section-pad">
          {(atrasados.length > 0 || sinMarcas.size > 0 || hoySinNada || noVa.dePersonas.length > 0) && <div className="card no-print" style={{ borderColor: "var(--red)" }} role="alert"><div className="text-sm">{hoySinNada ? `Hoy (${diaConNombre(hoyN)}) todavía no está registrado: la hoja sale sin el día de hoy para todos. ` : ""}{atrasados.length > 0 ? `El ${diasConNombre(atrasados)} no ${atrasados.length === 1 ? "está registrado" : "están registrados"}: la hoja sale sin ${atrasados.length === 1 ? "ese día" : "esos días"} para todos. ` : ""}{sinMarcas.size > 0 ? `El ${diasConNombre([...sinMarcas.keys()].sort())} hay gente pintada sin entrada ni salida: ${sinMarcas.size === 1 ? "ese día" : "esos días"} todavía no les cuenta${sinMarcas.size === 1 ? "" : "n"}. ` : ""}{noVa.dePersonas.length > 0 ? `${noVa.dePersonas.join(" ")} ` : ""}{atrasados.length > 0 || sinMarcas.size > 0 || hoySinNada ? "Se arregla en la tabla de cada día, antes de imprimir." : "Se dice en Asistencia, antes de imprimir."}</div></div>}
          {sinPagar > 0 && <div className="card no-print" style={{ borderColor: "var(--gold)" }}><div className="text-sm">A {sinPagar} persona{sinPagar === 1 ? "" : "s"} todavía no se le registra el pago: su transferencia y su efectivo salen en blanco y su renglón dice cuánto falta. Registra los pagos antes de imprimir si quieres que la hoja los traiga.</div></div>}
          <div className="card printable" style={{ background: "#fff", color: "#1a1a1a", overflowX: "auto" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", borderBottom: "2px solid #1f3a1e", paddingBottom: 8, marginBottom: 10 }}>
              <div><div style={{ fontWeight: 800, fontSize: 17, color: "#1f3a1e" }}>Lista de pagos</div><div style={{ fontSize: 12, color: "#555" }}>Semana {periodoEnPalabras(ini, fin)}</div></div>
              <img src={LOGO_AGRO} alt="Agroselectos" style={{ width: 46, height: 46, objectFit: "contain" }} />
            </div>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 11.5 }}>
              <thead>
                <tr style={{ background: "#f0f0e8" }}>
                  {th("Trabajador", true)}{th("Días")}{th("Le corresponde")}{conRet && th("Retención")}{th("Abono a préstamo")}{th("Transferencia")}{th("Efectivo")}{th("Préstamo nuevo")}{th("Le queda debiendo")}{conFalta && th("Falta por entregar")}
                  <th style={{ textAlign: "left", padding: "5px 5px", border: "1px solid #ccc", width: "20%", fontSize: 10.5 }}>Firma</th>
                </tr>
              </thead>
              <tbody>
                {deLaHoja.map(r => (
                  <tr key={r.p.id}>
                    <td style={{ padding: "7px 5px", border: "1px solid #ccc" }}>{r.p.nombre}{r.p._tipo === "encargado" ? " (enc.)" : ""}</td>
                    {td(diasDeLaHoja(r), { whiteSpace: "normal", maxWidth: 110 })}{td(dinero(r.mo))}{conRet && td(r.retencion > 0 ? `− ${fmt(r.retencion)}` : "—")}
                    {td(r.yaDescontado > 0 ? `− ${fmt(r.yaDescontado)}` : "—")}
                    {td(dinero(r.porMedio.transferencia))}{td(`${dinero(r.porMedio.efectivo)}${r.porMedio.otro ? ` + ${fmt(r.porMedio.otro)} otro` : ""}`)}
                    {td(nuevoDe(r), { whiteSpace: "normal" })}{td(dinero(r.debeAlCierre))}
                    {conFalta && td(Math.abs(r.saldo.pendiente) > 0.004 ? (r.saldo.pendiente > 0 ? fmt(r.saldo.pendiente) : `de más ${fmt(-r.saldo.pendiente)}`) : "—", { fontWeight: 700 })}
                    <td style={{ border: "1px solid #ccc" }}></td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr style={{ background: "#f0f0e8", fontWeight: 700 }}>
                  <td colSpan="2" style={{ padding: "6px 5px", border: "1px solid #ccc" }}>TOTAL</td>
                  {td(fmt(totalMO))}{conRet && td(`− ${fmt(totalRet)}`)}{td(totalDesc > 0 ? `− ${fmt(totalDesc)}` : "—")}
                  {td(fmt(T(r => r.porMedio.transferencia)))}{td(fmt(sumarDinero(T(r => r.porMedio.efectivo), T(r => r.porMedio.otro))))}
                  {td(fmt(T(r => sumarDinero(r.prestado.map(x => x.monto)))))}{td(fmt(T(r => r.debeAlCierre)))}
                  {conFalta && td(fmt(T(r => r.saldo.pendiente)))}
                  <td style={{ border: "1px solid #ccc" }}></td>
                </tr>
              </tfoot>
            </table>
            <div style={{ fontSize: 10, color: "#666", marginTop: 8 }}>Le corresponde − retención − abono = lo que se le entrega (transferencia + efectivo). El préstamo nuevo se entrega aparte y ya está sumado en «Le queda debiendo». Con su firma, cada persona dice que recibió lo de su renglón. Control interno de Agroselectos P&A: no sustituye el recibo de nómina timbrado (CFDI).</div>
          </div>
          {(() => {
            // LOS SOBRES (src/sobres.js): el efectivo ya registrado de cada quien; si todavía no se le paga, lo que le
            // falta, por si se le paga todo en efectivo. Cuántos billetes y monedas pedir al banco para armarlos exactos.
            const sobres = renglones.map(r => ({ nombre: r.p.nombre, monto: r.porMedio.efectivo > 0 ? r.porMedio.efectivo : (r.saldo.entregado === 0 && r.saldo.pendiente > 0 ? r.saldo.pendiente : 0), falta: !(r.porMedio.efectivo > 0) }));
            const b = paraElBanco(sobres, { sin: conMil ? [] : [1000] });
            if (!b.porSobre.length) return null;
            return <div className="card no-print" aria-label="Los sobres del efectivo">
              <div className="card-title">Los sobres del efectivo</div>
              <div className="text-xs text-muted" style={{ marginBottom: 6 }}>Lo que se pide al banco para armar cada sobre exacto. Lleva el efectivo ya registrado de cada quien; a quien todavía no se le paga, lo que le falta, por si se le paga todo en efectivo (va marcado). No registra ningún pago.</div>
              {b.piezas.map(x => <div key={x.valor} className="flex-b text-sm" style={{ padding: "3px 0" }}><span>{x.valor >= 20 ? "Billetes" : "Monedas"} de {fmt(x.valor)}</span><span><b>{x.cuantas}</b> · {fmt(x.importe)}</span></div>)}
              <div className="flex-b text-sm" style={{ padding: "6px 0", borderTop: "1px solid var(--border)" }}><b>Total a pedir</b><b>{fmt(b.total)}</b></div>
              {b.sobra > 0 && <div className="text-xs" style={{ color: "var(--gold)" }}>{fmt(b.sobra)} en centavos sueltos no se pueden armar con monedas.</div>}
              <label className="text-sm" style={{ display: "flex", gap: 6, alignItems: "center", marginTop: 6 }}><input type="checkbox" checked={conMil} onChange={e => setConMil(e.target.checked)} /> Usar billetes de $1,000</label>
              <details style={{ marginTop: 6 }}><summary className="text-sm">Cada sobre</summary>
                {b.porSobre.map(x => <div key={x.nombre} className="text-xs" style={{ padding: "3px 0" }}><b>{x.nombre}</b> {fmt(x.monto)}{x.falta ? " (lo que le falta)" : ""}: {x.piezas.map(q => `${q.cuantas} de ${fmt(q.valor)}`).join(", ")}</div>)}
              </details>
            </div>;
          })()}
          <div className="gap-row mt-2 no-print">
            <button className="btn btn-outline" onClick={() => window.print()}><Ic e="🖨️" /> Imprimir</button>
            <button className="btn btn-accent" onClick={() => setVerImprimir(false)}>Volver</button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="top-bar">
        <button className="btn-ghost" onClick={onClose}>‹</button>
        <h2>Pagos al personal</h2>
      </div>
      {/* Arriba lo de cada semana; lo demás en «Más» (Luis, 17 dic). */}
      <PestanasConMas nombre="Pagos al personal" tab={tab} onTab={setTab} arriba={["planta", "cuadrillas", "asistencia"]}
        todas={[["planta", "Planta"], ["cuadrillas", "Cuadrillas y temporales"], ["asistencia", `Asistencia${porResolver ? ` (${porResolver})` : ""}`], ["horas", "Horas adicionales"], ["bonos", "Bonos"], ["prestaciones", "Prestaciones"], ["costo", "Costo sin parcela"]]}
        queEs={{ horas: "Las que se registraron y si se reconocen", bonos: "Otorgar y pagar bonos", prestaciones: "Aguinaldo, vacaciones, prima y salarios mínimos", costo: "Lo pagado que no fue a una parcela" }} />
      <div className="section-pad">
        {/* Navegación de semana */}
        <div className="card" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "10px 14px" }}>
          <button className="btn-num" onClick={() => setOffset(o => o - 1)}>‹</button>
          <div style={{ textAlign: "center" }}>
            <div className="font-bold text-sm">{offset === 0 ? "Esta semana" : offset === -1 ? "Semana pasada" : `Hace ${-offset} semanas`}</div>
            <div className="text-xs text-muted">{periodoCorto(ini, fin)}</div>
          </div>
          <button className="btn-num" onClick={() => setOffset(o => Math.min(0, o + 1))} disabled={offset >= 0}>›</button>
        </div>

        <PorValidar data={data} />
        {tab === "cuadrillas" && <PagosCuadrillas data={data} add={add} session={session} ini={ini} fin={fin} abrirRecibo={setRecibo} />}
        {tab === "asistencia" && <PanelAsistencia data={data} add={add} upd={upd} session={session} ini={ini} fin={fin} semanas={todos.filter(r => r.p.activo !== false)} mo={moSemana} cerrada={estadoDeSemana(data.eventos, ini, fin).estado === "cerrada"} nadie={nadie} sinMarcas={sinMarcas} abrirTabla={abrirTabla} festivos={festivos} conLaHoja={pagadaConLaHoja} />}
        {tab === "bonos" && <PanelBonos data={data} add={add} session={session} />}
        {tab === "prestaciones" && <PanelPrestaciones data={data} add={add} upd={upd} session={session} abrir={irA?.abrir} onIr={onIr} />}
        {tab === "costo" && <PanelCostoPersonal data={data} add={add} session={session} />}
        {tab === "horas" && <PanelHoras data={data} add={add} session={session} ini={ini} fin={fin} />}
        {tab === "planta" && <>
        {festivos.map(f => <DiaFestivo key={f} dia={comoEstaEn(data, f)} data={data} add={add} upd={upd} session={session} />)}
        <DiasSinRegistrar conLaHoja={pagadaConLaHoja} hoy={hoyN} hoySinNada={hoySinNada} atrasados={atrasados} sinMarcas={sinMarcas} abrirTabla={abrirTabla} sinTrabajo={estadoDeSemana(data.eventos, ini, fin).estado === "cerrada" ? null : { data, add, session }} />
        {renglones.length > 0 && (
          <div className="card" role="region" aria-label="Total de la semana" style={{ background: "rgba(228,178,63,.08)", border: "1px solid rgba(228,178,63,.25)" }}>
            <div className="flex-b"><span className="text-muted text-sm">Total ganado</span><span>{fmt(totalMO)}</span></div>
            {totalRet > 0 && <div className="flex-b"><span className="text-muted text-sm">Total retenciones (se queda en la empresa)</span><span>− {fmt(totalRet)}</span></div>}
            {totalDesc > 0 && <div className="flex-b"><span className="text-muted text-sm">Total descuentos a préstamos</span><span>− {fmt(totalDesc)}</span></div>}
            <div className="flex-b" style={{ marginTop: 6 }}><span className="font-bold">TOTAL A PAGAR</span><span className="font-bold text-accent" style={{ fontSize: 20 }}>{fmt(totalNeto)}</span></div>
            {yaEntregado > 0 && !(conLaRaya.total > 0) && <div className="flex-b text-sm" style={{ marginTop: 2 }}><span>Ya se entregaron {fmt(yaEntregado)}</span><b>{porEntregar > 0.004 ? `faltan ${fmt(porEntregar)}` : "nada pendiente de lo registrado"}</b></div>}
            <div className="text-xs text-muted">{renglones.length === 1 ? "1 persona" : `${renglones.length} personas`} en la lista de esta semana.</div>
            {conLaRaya.total > 0 && <div className="text-sm" style={{ marginTop: 6 }}>Ya se pagaron <b>{fmt(conLaRaya.total)}</b> con la raya de Excel ({conLaRaya.documentos.join(", ")}): {[conLaRaya.por.size > 0 && `${conLaRaya.por.size} de esta lista`, conLaRaya.sinDecir > 0 && `${fmt(conLaRaya.sinDecir)} de quien falta decir quién es`, conLaRaya.cuadrillas > 0 && `${fmt(conLaRaya.cuadrillas)} de cuadrillas`].filter(Boolean).join(", ")}.
              {conLaRaya.sinDecir > 0 && onIr && session?.role === "admin" && <button className="acc-link" style={{ display: "block", padding: "6px 0", minHeight: 36 }} onClick={() => onIr("importar", { tab: "personas" })}>Decir quién es cada quien ›</button>}</div>}
            {noVa.cuantas > 0 && <div className="text-sm" style={{ marginTop: 6, color: "var(--gold)" }}>Falta decir qué pasó algún día con {noVa.cuantas === 1 ? "1 persona" : `${noVa.cuantas} personas`}: no va en este total. <button className="acc-link" style={{ padding: 0 }} onClick={explicar}>Decirlo</button></div>}
            {abonoSinPoner && <div role="status" className="text-sm" style={{ marginTop: 6, color: "var(--gold)" }}>{abonoSinPoner} <button className="acc-link" style={{ padding: 0 }} onClick={() => escritos.every(ponerAbono)}>Ponerlo</button></div>}
            <button className="btn btn-accent mt-2" style={{ width: "100%" }} onClick={() => antesDe(escritos, () => setVerImprimir(true))}><Ic e="🖨️" /> Hoja para firmar</button>
            {seOfrece(session, "autorizar_pagos") && !deTodos && conPendiente.length > 1 && <button className="btn btn-outline mt-2" style={{ width: "100%" }} onClick={() => antesDe(escritos, pagarATodos)}>Pagar a todos ({conPendiente.length})</button>}
            <ListaFirmada data={data} add={add} session={session} desde={ini} hasta={fin} />
          </div>
        )}
        {deTodos && <PagarATodos {...deTodos} noVa={noVa} sinPoner={abonoSinPoner} desde={ini} hasta={fin} add={add} session={session} abrirTabla={abrirTabla} onExplicar={explicar} onAbonar={irASuAbono} onClose={(av) => { setDeUnJalon(false); setAvisosPago(av || []); }} />}
        <CierreSemana data={data} add={add} session={session} ini={ini} fin={fin} renglones={paraCierre} sinPoner={abonoSinPoner ? `${abonoSinPoner} Ponlo con “Abonar a préstamo” en su renglón, o borra la cantidad, y cierra.` : ""} />
        {avisosPago.map((a, k) => <div key={k} className="card" style={{ borderColor: "var(--gold)" }}><div className="text-sm">{a}</div></div>)}
        <div className="text-xs text-muted mb-2" style={{ paddingLeft: 4 }}>
          Lo que corresponde sale de lo ya registrado (checador, actividades y ausencias que se pagan): aquí no se captura otra vez y un pago no genera costo. El descuento abona al préstamo del trabajador al aplicarlo.
        </div>

        {renglones.length === 0 && (
          <div className="text-muted text-sm" style={{ textAlign: "center", padding: "28px 0" }}>
            {hoySinNada || atrasados.length ? "Todavía no hay nada que pagar esta semana: falta registrar los días de arriba." : "Nadie registró actividades esta semana ni tiene préstamos activos."}
          </div>
        )}

        {renglones.map(r => (
          <div key={r.p.id} className="card" style={{ padding: 14 }}>
            <div className="flex-b">
              <div>
                <div className="font-bold">{r.p.nombre}{r.p._tipo === "encargado" ? " · encargado" : ""}</div>
                <div className="text-xs text-muted">{r.dias} día{r.dias === 1 ? "" : "s"} trabajado{r.dias === 1 ? "" : "s"}{r.sem.porCalendario ? ` · ${r.sem.porCalendario} por calendario` : ""}{r.sem.pagadosSinTrabajar ? ` · ${sinTrabajarDe(r)}` : ""}{r.sem.sinPago ? ` · ${r.sem.sinPago} sin pago` : ""}{r.sinExplicar.length ? ` · ${r.sinExplicar.length} sin explicar` : ""}{r.faltanMarcas.length ? ` · ${r.faltanMarcas.length} sin entrada ni salida` : ""}{r.sem.provisional ? " · hoy sigue adentro" : ""}{r.restoDeLaHoja > 0 ? ` · ${fmt(r.restoDeLaHoja)} de la raya de Excel, que no dice de qué días` : ""}</div>
                {r.quizaEnLaHoja && <div className="text-xs" style={{ color: "var(--gold)", marginTop: 2 }}>En la raya de Excel viene un pago de {fmt(r.quizaEnLaHoja.ganado)} a “{r.quizaEnLaHoja.nombre}”. Si es la misma persona, ya está pagada: falta decir quién es.</div>}
              </div>
              <div style={{ textAlign: "right" }}>
                <div className="li-val">{fmt(r.mo)}</div>
                <div className="text-xs text-muted">le corresponde</div>
              </div>
            </div>
            {r.retencion > 0 && (
              <div className="flex-b" style={{ marginTop: 6 }}>
                <span className="text-xs text-muted">Retención ({r.retPct}%)</span>
                <span className="text-sm" style={{ color: "var(--gold)" }}>− {fmt(r.retencion)}</span>
              </div>
            )}
            {r.prestado.map((x, k) => <div key={k} className="text-xs" style={{ marginTop: 6, color: "var(--gold)" }}>Préstamo nuevo esta semana: {fmt(x.monto)} en {(MEDIOS_DE_PAGO[x.medio] || x.medio).toLowerCase()}{x.condiciones ? ` · ${x.condiciones.toLowerCase()}` : ""}</div>)}
            {r.saldoPrestamo > 0 && (
              <div style={{ marginTop: 10, paddingTop: 10, borderTop: "1px solid var(--border)" }}>
                <div className="text-xs mb-1" style={{ color: "var(--gold)" }}>💸 Debe {fmt(r.saldoPrestamo)} de préstamo{r.yaDescontado ? ` · abonado esta semana ${fmt(r.yaDescontado)}` : ""}{(x => (x ? ` · ${x}` : ""))(acuerdoDe(r.prestamos.filter(x => !(x.entregas || []).some(e => e.fecha >= ini && e.fecha <= fin))))}</div>
                {r.acordado > 0 && !r.yaDescontado && <div className="text-xs text-muted mb-1">Abono acordado: {fmt(r.acordado)} por semana. <button className="btn-ghost text-xs" style={{ padding: 0, textDecoration: "underline" }} onClick={() => setDesc(d => ({ ...d, [r.p.id]: String(r.acordado) }))}>Usarlo</button> (no se descuenta solo)</div>}
                <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                  <input type="number" inputMode="decimal" id={`abono-${r.p.id}`} aria-label={`Abono al préstamo de ${r.p.nombre}`} className="inp" placeholder="Descuento" value={desc[r.p.id] || ""} onChange={e => setDesc(d => ({ ...d, [r.p.id]: e.target.value }))} style={{ flex: 1, padding: "8px 10px" }} />
                  <button className={`btn ${r.escrito > 0 ? "btn-accent" : "btn-outline"} btn-sm`} onClick={() => ponerAbono(r)} disabled={!(r.escrito > 0)}>Abonar a préstamo</button>
                </div>
                {r.escrito > 0 && <div role="status" className="text-xs mt-1" style={{ color: "var(--gold)" }}>Todavía no está puesto: toca “Abonar a préstamo”. Con ese abono {r.saldo.pendiente - r.escrito > -0.004 ? `le faltan por recibir ${fmt(sumarDinero(r.saldo.pendiente, -r.escrito))}` : `ya se le habrían entregado ${fmt(sumarDinero(r.escrito, -r.saldo.pendiente))} de más`} y queda debiendo {fmt(sumarDinero(r.saldoPrestamo, -r.escrito))}.</div>}
                <div className="text-xs text-muted mt-1">Se limita a lo ganado y al saldo del préstamo.</div>
              </div>
            )}
            <div className="flex-b" style={{ marginTop: 10 }}>
              <span className="font-bold text-sm">Neto a pagar</span>
              <span className="font-bold text-accent" style={{ fontSize: 17 }}>{fmt(r.saldo.neto)}</span>
            </div>
            <div className="mo-act"><span>Entregado</span><span /><b>{fmt(r.saldo.entregado)}</b></div>
            <div className="mo-act"><span>Pendiente</span><span /><b style={{ color: r.saldo.pendiente > 0 ? "var(--gold)" : r.saldo.pendiente < 0 ? "var(--red)" : undefined }}>{fmt(r.saldo.pendiente)}</b></div>
            {r.pagos.map(x => <div key={x.id} className="text-xs text-muted">{fechaDicha(x.fecha)}: {fmt(x.datos.monto)} en {MEDIOS_DE_PAGO[x.datos.medio].toLowerCase()}{x.deRaya ? " · en la raya de Excel" : x.datos.comprobante ? "" : conLista ? " · con la lista firmada" : " · sin comprobante"}</div>)}
            {prestar?.id === r.p.id && <div style={{ marginTop: 10, paddingTop: 10, borderTop: "1px solid var(--border)" }}>
              <div className="text-sm font-bold" style={{ marginBottom: 4 }}>Prestarle a {r.p.nombre}</div>
              <div className="text-xs text-muted" style={{ marginBottom: 6 }}>En un paso: queda pedido, autorizado y entregado a tu nombre. La deuda nace aquí; el abono acordado sólo se sugiere al pagar, nunca se descuenta solo.</div>
              <div style={{ display: "flex", gap: 8 }}>
                <div className="form-group" style={{ flex: 1 }}><label className="form-label" htmlFor={`pr-m-${r.p.id}`}>Cuánto ($)</label><input id={`pr-m-${r.p.id}`} className="inp" type="number" inputMode="decimal" value={prestar.monto} onChange={e => setPrestar(x => ({ ...x, monto: e.target.value }))} /></div>
                <div className="form-group" style={{ flex: 1 }}><label className="form-label" htmlFor={`pr-s-${r.p.id}`}>En cuántas semanas</label><input id={`pr-s-${r.p.id}`} className="inp" type="number" inputMode="numeric" placeholder="opcional" value={prestar.semanas} onChange={e => setPrestar(x => ({ ...x, semanas: e.target.value.replace(/\D/g, "") }))} /></div>
              </div>
              <div className="form-group"><label className="form-label" htmlFor={`pr-mo-${r.p.id}`}>Para qué</label><input id={`pr-mo-${r.p.id}`} className="inp" value={prestar.motivo} onChange={e => setPrestar(x => ({ ...x, motivo: e.target.value }))} /></div>
              <div className="form-group"><label className="form-label" htmlFor={`pr-me-${r.p.id}`}>Cómo se le entrega</label><select id={`pr-me-${r.p.id}`} className="inp" value={prestar.medio} onChange={e => setPrestar(x => ({ ...x, medio: e.target.value }))}>{Object.entries(MEDIOS_DE_PAGO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
              {Number(prestar.monto) > 0 && Number(prestar.semanas) > 0 && <div className="text-xs text-muted" style={{ marginBottom: 6 }}>Abono acordado: {fmt(Math.ceil(Number(prestar.monto) / Number(prestar.semanas) * 100) / 100)} por semana.</div>}
              {prestar.dice && <div className="text-sm" style={{ color: "var(--red)", marginBottom: 6 }}>{prestar.dice}</div>}
              <div className="gap-row"><button className="btn btn-outline btn-sm" style={{ flex: 1 }} onClick={() => setPrestar(null)}>No</button><button className="btn btn-accent btn-sm" style={{ flex: 1 }} onClick={guardarPrestamo}>Guardar el préstamo</button></div>
            </div>}
            {verDias === r.p.id && r.sem.dias.filter(d => d.estado !== "futuro").map(d => <div key={d.fecha} className="text-xs text-muted">{fechaDicha(d.fecha)}: {ETQ_DIA[d.estado]}{d.clase ? ` (${CLASES_AUSENCIA[d.clase].nombre.toLowerCase()})` : ""}{d.monto ? ` · ${fmt(d.monto)}` : ""}</div>)}
            {verDias === r.p.id && (r.deLaHoja?.trabajos || []).map((x, k) => <div key={`raya-${k}`} className="text-xs text-muted">{fechaDicha(x.fecha)}: {x.que} · {fmt(x.monto)} · de la raya de Excel</div>)}
            <div className="jor-acc">
              <button onClick={() => setVerDias(verDias === r.p.id ? null : r.p.id)}>{verDias === r.p.id ? "Ocultar días" : "Ver día por día"}</button>
              {seOfrece(session, "autorizar_pagos") && r.saldo.neto > 0 && <button onClick={() => antesDe(r.escrito > 0 ? [r] : [], () => { setPagoA(conSuAbono(r)); setAvisosPago([]); })}>Registrar pago</button>}
              {prestaEnUnPaso && r.p._tipo !== "encargado" && prestar?.id !== r.p.id && <button onClick={() => setPrestar({ id: r.p.id, nombre: r.p.nombre, monto: "", motivo: "", semanas: "", medio: "efectivo", dice: "" })}>Prestarle</button>}
              {r.mo > 0 && <button onClick={() => abrirReciboDe(r)}>Recibo</button>}
            </div>
          </div>
        ))}

        </>}
      </div>
      {pagoA && <ModalPago a={pagoA.a} desde={ini} hasta={fin} pendiente={pagoA.saldo.pendiente} ademas={!!pagoA.enRaya} data={data} add={add} session={session} onClose={(av) => { setPagoA(null); setAvisosPago(av || []); }} />}
    </div>
  );
}

export default NominaSemanal;

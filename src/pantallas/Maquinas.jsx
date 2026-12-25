// MAQUINARIA Y VEHÍCULOS: cada máquina, su centro de costo (src/equipos.js; Luis y Migue, 23 dic). Qué cuesta tenerla, cuánto
// se le va en reparaciones, cuántos días estuvo parada y las señales para decidir. No crea costos: junta lo registrado.
import { avisar, pedirTexto, preguntar } from "../avisar.js";
import { useMemo, useState } from "react";
import { Ic } from "../icons.jsx";
import { fmt, fmtN, unico, revisarMaquina, sumarDias, diaConNombre, fechaDicha, periodoCorto } from "../calculos.js";
import { today, quienDe, BotonPdf, ReglasDelRancho, YMas } from "../piezas.jsx";
import { aplicarOps, opsDelGasto, OpcionFiado, SiEsFiado } from "../partes/deudas.jsx";
import { cancelarEvento } from "../eventos.js";
import { ultimaLecturaDe } from "../maquinaria.js";
import { ajusteVigente } from "../cuadrillas.js";
import { enUso, dejarDeUsar, volverAUsar } from "../facilidad.js";
import { TIPOS_DE_MAQUINA, EMOJI_DE_MAQUINA, NOMBRE_DE_CLASE, cuentasDeMaquinas, totalesDeMaquinas, reparacionesDeRaya, ligarDeRaya, tipoDeNombre, descomponer, repararMaquina, hojaDeMaquinas } from "../equipos.js";

const PERIODOS = [["12m", "Últimos 12 meses"], ["ano", "Este año"], ["todo", "Todo"]];
const n = (x, uno, varios) => `${x} ${x === 1 ? uno : varios}`;
const Campo = ({ id, l, children, nota }) => <div className="form-group"><label className="form-label" htmlFor={id}>{l}</label>{children}{nota && <div className="text-xs text-muted" style={{ marginTop: 4 }}>{nota}</div>}</div>;
const COLOR = { parada: "var(--red)", con_falla: "var(--gold)" };

function Maquinas({ data, add, upd, del, session, onNav, abrirEn = null }) {
  const veDinero = ["admin", "dueno"].includes(session?.role), captura = ["admin", "encargado"].includes(session?.role), admin = session?.role === "admin";
  const hoy = today(), maquinaria = data.maquinaria || [];
  const [tab, setTab] = useState("lista"), [periodo, setPeriodo] = useState("12m"), [abierta, setAbierta] = useState(null), [dice, setDice] = useState("");
  const desde = periodo === "12m" ? sumarDias(hoy, -364) : periodo === "ano" ? `${hoy.slice(0, 4)}-01-01` : "2000-01-01";
  const pct = Number(ajusteVigente(data.eventos, "maq_pct_revisar").valor), vecesR = Number(ajusteVigente(data.eventos, "maq_veces_revisar").valor);
  const raya = useMemo(() => data.costoRaya?.actividades || [], [data.costoRaya]);
  const cuentas = useMemo(() => cuentasDeMaquinas({ maquinaria, ...(data.paraMaquinas || {}), egresos: data.gastosDeMaquinas || data.egresos || [], actividades: (data.actividades || []).filter(a => a.maquinariaId), eventos: data.eventos || [], raya: veDinero ? raya : [], desde, hasta: hoy, pctRevisar: pct, vecesRevisar: vecesR }), [data, desde, hoy, pct, vecesR]); // eslint-disable-line react-hooks/exhaustive-deps
  const deRaya = useMemo(() => reparacionesDeRaya({ actividades: raya, eventos: data.eventos || [], maquinaria }), [raya, data.eventos, maquinaria]);
  const porLigar = deRaya.nombres.filter(x => !x.maquinaId && !x.descartado);
  const tot = totalesDeMaquinas(cuentas), marca = () => ({ quien: quienDe(session), cuando: new Date().toISOString() });
  const [forma, setForma] = useState(abrirEn === "descompuso" ? { que: "descompuso", maquinaId: "", falla: "", parada: true, fecha: hoy } : null);
  const nombreDe = (id) => maquinaria.find(m => m.id === id)?.nombre || "";
  const listo = (t) => { setDice(t); setForma(null); };

  const guardarAlta = () => {
    const r = revisarMaquina({ nombre: forma.nombre, costo_hora: forma.costo_hora || 0 }, maquinaria, { propioId: forma.id || null }); if (!r.ok) { avisar(r.dice); return; }
    const num = (v) => { const x = Number(v); return x > 0 ? x : null; };
    const datos = { nombre: r.nombre, tipo: forma.tipo, emoji: EMOJI_DE_MAQUINA[forma.tipo] || "🔧", valor_reposicion: num(forma.valor_reposicion), valor_compra: num(forma.valor_compra), ano_compra: num(forma.ano_compra), depreciacion_mes: num(forma.depreciacion_mes) || 0, costo_hora: num(forma.costo_hora) || 0, datosFisicos: String(forma.datosFisicos || "").trim() };
    if (forma.id) upd("maquinaria", { ...maquinaria.find(m => m.id === forma.id), ...datos });
    else add("maquinaria", { cap_tanque: 0, ...datos, id: `m${unico()}` });
    listo(`${r.nombre}: guardada.`);
  };
  // La que se dio de alta por error se quita; la que ya tiene algo registrado no se borra (sus cuentas se quedarían sin nombre): se dice
  // que ya no la tienen y deja de salir para escoger.
  const sinNada = (id) => { const c = cuentasDeMaquinas({ maquinaria: maquinaria.filter(m => m.id === id), ...(data.paraMaquinas || {}), egresos: data.gastosDeMaquinas || data.egresos || [], actividades: (data.actividades || []).filter(a => a.maquinariaId), eventos: data.eventos || [], raya, desde: "2000-01-01", hasta: "2999-12-31" })[0]; return !!c && !c.renglones.length && !c.descomposturas.length && !c.diasTrabajo; };
  const quitarla = async () => { const nombre = nombreDe(forma.id); if (!(await preguntar(`¿Quitar ${nombre}? No tiene nada registrado.`))) return; del("maquinaria", forma.id); listo(`${nombre}: quitada.`); };
  const yaNoEsta = async () => {
    const m = maquinaria.find(x => x.id === forma.id), motivo = await pedirTexto(`¿Qué pasó con ${m.nombre}?`, "Se vendió"); if (!motivo) return;
    const r = dejarDeUsar(m, { motivo, quien: quienDe(session), hoy }); if (!r.ok) { avisar(r.dice); return; } upd("maquinaria", r.registro); listo(`${m.nombre} ya no sale para escoger. Lo que costó se queda en sus cuentas.`);
  };
  const regresarla = (m) => { const r = volverAUsar(m, { quien: quienDe(session), hoy }); if (!r.ok) { avisar(r.dice); return; } upd("maquinaria", r.registro); listo(`${m.nombre} está otra vez en la lista.`); };
  const guardarFalla = () => {
    const r = descomponer({ eventos: data.eventos || [], maquina: maquinaria.find(m => m.id === forma.maquinaId), falla: forma.falla, parada: forma.parada, fecha: forma.fecha, hoy, ...marca() });
    if (!r.ok) { avisar(r.dice); return; } add("eventos", r.evento); listo(`Anotado: ${nombreDe(forma.maquinaId)} ${forma.parada ? "está descompuesta" : "tiene una falla"} desde el ${diaConNombre(forma.fecha)}.`);
  };
  const guardarArreglo = () => {
    const r = repararMaquina({ descompostura: forma.d, fecha: forma.fecha, queSeHizo: forma.queSeHizo, hoy, ...marca() });
    if (!r.ok) { avisar(r.dice); return; } add("eventos", r.evento); listo(`${nombreDe(forma.d.maquinaId)} ya quedó.`);
  };
  const guardarGasto = () => {
    const monto = parseFloat(forma.monto) || 0; if (!forma.concepto.trim() || !(monto > 0)) { avisar("Falta qué se compró o cuánto costó."); return; }
    const r = opsDelGasto({ id: `eg${unico()}`, fecha: forma.fecha, concepto: forma.concepto.trim(), categoria: "refacciones", monto, proveedor: forma.proveedor.trim(), metodo: forma.metodo, parcelaId: null, vehiculoId: forma.maquinaId, ticket: null }, { vencimiento: forma.vencimiento, yaEstaba: forma.yaEstaba, data, session });
    if (!r.ok) { avisar(r.dice); return; } aplicarOps({ add, upd }, r.ops);
    listo(`Gasto anotado a ${nombreDe(forma.maquinaId)}: ${fmt(monto)}${r.dice}.`);
  };
  const quitarFalla = async (d) => {
    const motivo = await pedirTexto("¿Por qué se quita esta descompostura?", "Se anotó por error"); if (!motivo) return;
    for (const e of [d.fin, d.evento].filter(Boolean)) { const r = cancelarEvento(e, { motivo, ...marca() }); if (!r.ok) { avisar(r.dice); return; } upd("eventos", r.evento); }
    setDice("Quitada. Queda en el historial con su motivo.");
  };

  /* ── De la raya: dar de alta de un jalón lo que ya está escrito ── */
  const [elige, setElige] = useState({});
  const eleccion = (x) => elige[x.nombre] ?? "nueva";
  const guardarRaya = () => {
    let altas = 0, ligadas = 0; const creadas = [...maquinaria];
    for (const x of porLigar) {
      const e = eleccion(x); if (e === "despues") continue;
      let id = null;
      if (e === "nueva") { const r = revisarMaquina({ nombre: x.nombre }, creadas); if (!r.ok) { avisar(r.dice); continue; } id = `m${unico()}`; const tipo = tipoDeNombre(x.nombre), m = { id, nombre: r.nombre, tipo, emoji: EMOJI_DE_MAQUINA[tipo], costo_hora: 0, cap_tanque: 0, depreciacion_mes: 0 }; add("maquinaria", m); creadas.push(m); altas++; }
      else if (e !== "no") { id = e; ligadas++; }
      add("eventos", ligarDeRaya({ nombre: x.nombre, maquinaId: id, fecha: hoy, ...marca() }));
    }
    setElige({}); setTab("lista"); setPeriodo("todo"); setDice(`${n(altas, "máquina dada de alta", "máquinas dadas de alta")}${ligadas ? ` y ${n(ligadas, "ligada", "ligadas")} a una que ya estaba` : ""}.`);
  };

  const formaPintada = forma && <div className="card ab captura" aria-label="Captura de maquinaria">
    <div className="flex-b"><div className="card-title" style={{ marginBottom: 0 }}>{{ alta: forma.id ? `Datos de ${nombreDe(forma.id)}` : "Nueva máquina o vehículo", descompuso: "Se descompuso", quedo: `Ya quedó: ${nombreDe(forma.d?.maquinaId)}`, gasto: `Refacción o taller: ${nombreDe(forma.maquinaId)}` }[forma.que]}</div><button className="btn-ghost" aria-label="Cerrar la captura" onClick={() => setForma(null)}>✕</button></div>
    <div style={{ height: 8 }} />
    {forma.que === "alta" && <>
      <Campo id="mq-nombre" l="Nombre, como le dicen"><input id="mq-nombre" className="inp" value={forma.nombre} placeholder="Ej: Tractor alto con cabina" onChange={e => setForma(f => ({ ...f, nombre: e.target.value }))} /></Campo>
      <Campo id="mq-tipo" l="Qué es"><select id="mq-tipo" className="inp" value={forma.tipo} onChange={e => setForma(f => ({ ...f, tipo: e.target.value }))}>{Object.entries(TIPOS_DE_MAQUINA).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Campo>
      <Campo id="mq-rep" l="¿Cuánto costaría reponerla hoy?" nota="Una igual o parecida, nueva o usada, la que de verdad comprarían. Contra eso se compara lo que se gasta en arreglarla. Si no lo sabes, déjalo vacío."><input id="mq-rep" type="number" inputMode="decimal" className="inp" value={forma.valor_reposicion || ""} onChange={e => setForma(f => ({ ...f, valor_reposicion: e.target.value }))} /></Campo>
      <details><summary className="text-sm" style={{ cursor: "pointer", marginBottom: 8 }}>Más datos (opcional)</summary>
        <Campo id="mq-dat" l="Marca, modelo, serie o placas"><input id="mq-dat" className="inp" value={forma.datosFisicos || ""} onChange={e => setForma(f => ({ ...f, datosFisicos: e.target.value }))} /></Campo>
        <Campo id="mq-com" l="Cuánto costó"><input id="mq-com" type="number" inputMode="decimal" className="inp" value={forma.valor_compra || ""} onChange={e => setForma(f => ({ ...f, valor_compra: e.target.value }))} /></Campo>
        <Campo id="mq-ano" l="En qué año se compró"><input id="mq-ano" type="number" inputMode="numeric" className="inp" value={forma.ano_compra || ""} onChange={e => setForma(f => ({ ...f, ano_compra: e.target.value }))} /></Campo>
        <Campo id="mq-hora" l="Cuánto se le carga a la parcela por hora de trabajo" nota="Es para cuando la actividad dice cuántas horas trabajó. Al cerrar el mes se compara contra lo que de verdad costó. Si no lo llevan así, déjalo vacío."><input id="mq-hora" type="number" inputMode="decimal" min="0" className="inp" value={forma.costo_hora || ""} onChange={e => setForma(f => ({ ...f, costo_hora: e.target.value }))} /></Campo>
        <Campo id="mq-dep" l="Depreciación al mes" nota="Entra al costo completo de las parcelas que atendió. Si no la llevan, déjala vacía."><input id="mq-dep" type="number" inputMode="decimal" className="inp" value={forma.depreciacion_mes || ""} onChange={e => setForma(f => ({ ...f, depreciacion_mes: e.target.value }))} /></Campo>
      </details>
      <button className="btn btn-accent" onClick={guardarAlta}>Guardar</button>
      {forma.id && admin && <button className="acc-link" style={{ padding: 0, marginTop: 14 }} onClick={sinNada(forma.id) ? quitarla : yaNoEsta}>{sinNada(forma.id) ? "Quitarla: se dio de alta por error" : "Ya no la tenemos"}</button>}</>}
    {forma.que === "descompuso" && <>
      <Campo id="mq-cual" l="¿Cuál?"><select id="mq-cual" className="inp" value={forma.maquinaId} onChange={e => setForma(f => ({ ...f, maquinaId: e.target.value }))}><option value="">Escoge la máquina…</option>{enUso(maquinaria).map(m => <option key={m.id} value={m.id}>{m.nombre}</option>)}</select></Campo>
      <Campo id="mq-falla" l="¿Qué le pasó?"><input id="mq-falla" className="inp" placeholder="Ej: tira aceite la bomba" value={forma.falla} onChange={e => setForma(f => ({ ...f, falla: e.target.value }))} /></Campo>
      <div className="form-group"><div className="form-label">¿Puede trabajar así?</div><div className="pill-group">{[[true, "No, está parada"], [false, "Sí, pero falla"]].map(([v, l]) => <button key={l} className={`pill${forma.parada === v ? " active" : ""}`} aria-pressed={forma.parada === v} onClick={() => setForma(f => ({ ...f, parada: v }))}>{l}</button>)}</div></div>
      <Campo id="mq-dia" l="¿Desde qué día?"><input id="mq-dia" type="date" className="inp" max={hoy} value={forma.fecha} onChange={e => setForma(f => ({ ...f, fecha: e.target.value }))} /></Campo>
      <button className="btn btn-accent" onClick={guardarFalla}>Guardar</button></>}
    {forma.que === "quedo" && <>
      <div className="text-sm text-muted" style={{ marginBottom: 8 }}>{forma.d.falla}, desde el {diaConNombre(forma.d.desde)}.</div>
      <Campo id="mq-dia" l="¿Qué día quedó?"><input id="mq-dia" type="date" className="inp" min={forma.d.desde} max={hoy} value={forma.fecha} onChange={e => setForma(f => ({ ...f, fecha: e.target.value }))} /></Campo>
      <Campo id="mq-hizo" l="¿Qué se le hizo? (opcional)"><input id="mq-hizo" className="inp" value={forma.queSeHizo} onChange={e => setForma(f => ({ ...f, queSeHizo: e.target.value }))} /></Campo>
      <button className="btn btn-accent" onClick={guardarArreglo}>Ya quedó</button></>}
    {forma.que === "gasto" && <>
      <Campo id="mq-conc" l="¿Qué se compró o se pagó?"><input id="mq-conc" className="inp" placeholder="Ej: balero, mecánico de fuera, llanta" value={forma.concepto} onChange={e => setForma(f => ({ ...f, concepto: e.target.value }))} /></Campo>
      <div className="inp-row"><div style={{ flex: 1, minWidth: 0 }}><Campo id="mq-monto" l="Cuánto"><input id="mq-monto" type="number" inputMode="decimal" className="inp" value={forma.monto} onChange={e => setForma(f => ({ ...f, monto: e.target.value }))} /></Campo></div><div style={{ flex: 1, minWidth: 0 }}><Campo id="mq-dia" l="Fecha"><input id="mq-dia" type="date" className="inp" max={hoy} value={forma.fecha} onChange={e => setForma(f => ({ ...f, fecha: e.target.value }))} /></Campo></div></div>
      <div className="inp-row"><div style={{ flex: 1, minWidth: 0 }}><Campo id="mq-prov" l="A quién (opcional)"><input id="mq-prov" className="inp" value={forma.proveedor} onChange={e => setForma(f => ({ ...f, proveedor: e.target.value }))} /></Campo></div><div style={{ flex: 1, minWidth: 0 }}><Campo id="mq-met" l="Cómo se pagó"><select id="mq-met" className="inp" value={forma.metodo} onChange={e => setForma(f => ({ ...f, metodo: e.target.value }))}><option value="efectivo">Efectivo</option><option value="transferencia">Transferencia</option><option value="tarjeta">Tarjeta</option><option value="cheque">Cheque</option>{OpcionFiado({ session })}</select></Campo></div></div>
      <SiEsFiado metodo={forma.metodo} vencimiento={forma.vencimiento} desde={forma.fecha} falta={!forma.proveedor.trim()} onVencimiento={v => setForma(f => ({ ...f, vencimiento: v }))} data={data} gastos={[forma]} yaEstaba={forma.yaEstaba} onYaEstaba={v => setForma(f => ({ ...f, yaEstaba: v }))} />
      <div className="text-xs text-muted" style={{ marginBottom: 8 }}>Queda como gasto del rancho, cargado a esta máquina. Si salió de la caja chica o del almacén, no lo anotes aquí: anótalo allá y escoge la máquina, para que no se cuente dos veces.</div>
      <button className="btn btn-accent" onClick={guardarGasto}>Guardar el gasto</button></>}
  </div>;

  const estado = (c) => c.abierta ? <div className="text-sm" style={{ color: COLOR[c.estado], fontWeight: 700 }}>{c.estado === "parada" ? "Descompuesta" : "Con falla"} desde el {diaConNombre(c.abierta.desde)}: {c.abierta.falla}</div> : null;
  const botones = (c) => captura && <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 10 }}>
    {c.abierta ? <button className="btn btn-accent btn-sm" style={{ width: "auto" }} aria-label={`Ya quedó ${c.nombre}`} onClick={() => { setForma({ que: "quedo", d: c.abierta, fecha: hoy, queSeHizo: "" }); window.scrollTo(0, 0); }}>Ya quedó</button>
      : <button className="btn btn-outline btn-sm" style={{ width: "auto" }} aria-label={`Se descompuso ${c.nombre}`} onClick={() => { setForma({ que: "descompuso", maquinaId: c.id, falla: "", parada: true, fecha: hoy }); window.scrollTo(0, 0); }}>Se descompuso</button>}
    {admin && <button className="btn btn-outline btn-sm" style={{ width: "auto" }} aria-label={`Anotar refacción o taller de ${c.nombre}`} onClick={() => { setForma({ que: "gasto", maquinaId: c.id, concepto: "", monto: "", fecha: hoy, proveedor: "", metodo: "efectivo" }); window.scrollTo(0, 0); }}>Refacción o taller</button>}
    <button className="btn btn-outline btn-sm" style={{ width: "auto" }} aria-expanded={abierta === c.id} aria-label={`Ver todo de ${c.nombre}`} onClick={() => setAbierta(abierta === c.id ? null : c.id)}>{abierta === c.id ? "Cerrar" : "Ver todo"}</button>
  </div>;

  return (
    <div>
      <div className="top-bar"><h2>Maquinaria y vehículos</h2>{captura && <button className="btn btn-accent btn-sm" onClick={() => setForma(forma ? null : { que: "alta", nombre: "", tipo: "tractor" })}>{forma ? "✕" : "+ Nueva"}</button>}</div>
      {veDinero && <div className="tabs-pill">{[["lista", "Las máquinas"], ["raya", `De la raya${porLigar.length ? ` (${porLigar.length})` : ""}`]].map(([v, l]) => <button key={v} className={`tab-pill${tab === v ? " active" : ""}`} onClick={() => setTab(v)}>{l}</button>)}</div>}
      <div className="section-pad">
        {formaPintada}
        {dice && <div className="card" role="status" style={{ borderColor: "var(--green)" }}><div className="text-sm">{dice}</div></div>}
        {tab === "lista" && <>
          {captura && enUso(maquinaria).length > 0 && !forma && <button className="btn btn-outline" style={{ width: "100%", marginBottom: 10 }} onClick={() => setForma({ que: "descompuso", maquinaId: "", falla: "", parada: true, fecha: hoy })}>Se descompuso una máquina</button>}
          {admin && porLigar.length > 0 && <div className="card" style={{ borderColor: "var(--gold)" }}><div className="text-sm">En las rayas que ya subiste hay reparaciones de {n(porLigar.length, "máquina que no está", "máquinas que no están")} aquí: {fmt(porLigar.reduce((s, x) => s + Math.round(x.monto * 100), 0) / 100)} de mano de obra.</div><button className="acc-link" style={{ padding: 0, marginTop: 6 }} onClick={() => setTab("raya")}>Verlas y darlas de alta ›</button></div>}
          {maquinaria.length === 0 ? <div className="card"><div className="text-sm text-muted">Todavía no hay ninguna máquina. Da de alta los tractores, camionetas, trilladoras, sembradoras y lo demás que se descompone o que quieras saber cuánto cuesta.</div></div> : <>
            <div className="pill-group" role="group" aria-label="Periodo" style={{ marginBottom: 10 }}>{PERIODOS.map(([v, l]) => <button key={v} className={`pill${periodo === v ? " active" : ""}`} aria-pressed={periodo === v} onClick={() => setPeriodo(v)}>{l}</button>)}</div>
            {veDinero && <div className="card" aria-label="Resumen de maquinaria"><div className="flex-b"><div><div className="text-xs text-muted">Se fue en reparaciones</div><div style={{ fontSize: 24, fontWeight: 800 }}>{fmt(tot.reparacion)}</div></div><BotonPdf quien={session?.nombre || ""} armar={() => hojaDeMaquinas(cuentas, { periodo: PERIODOS.find(p => p[0] === periodo)[1], sinDecir: periodo === "todo" ? deRaya.sinDecir : null })} /></div>
              <div className="text-sm text-muted" style={{ marginTop: 4 }}>Combustible y operador: {fmt(tot.uso)}{tot.paradas ? ` · ${n(tot.paradas, "descompuesta", "descompuestas")} ahora` : ""}{tot.revisar ? ` · ${n(tot.revisar, "conviene revisarla", "conviene revisarlas")}` : ""}</div></div>}
            {cuentas.filter(c => c.maquina.activo !== false).map(c => <div key={c.id} className="card" aria-label={`Máquina ${c.nombre}`} style={c.estado === "parada" ? { borderColor: "var(--red)" } : undefined}>
              <div className="flex-b" style={{ alignItems: "flex-start" }}><div style={{ minWidth: 0 }}><div className="font-bold"><Ic e={c.maquina.emoji || "🔧"} /> {c.nombre}</div><div className="text-xs text-muted">{TIPOS_DE_MAQUINA[c.tipo] || c.tipo || ""}</div></div>
                {veDinero && <div style={{ textAlign: "right" }}><div className="font-bold">{fmt(c.reparacion)}</div><div className="text-xs text-muted">en reparación</div></div>}</div>
              {estado(c)}
              <div className="text-sm" style={{ marginTop: 6 }}>{c.veces ? `Reparada ${n(c.veces, "vez", "veces")}` : "Sin reparaciones"} · {c.diasParada ? `${n(c.diasParada, "día", "días")} parada` : c.descomposturas.length ? "no ha estado parada" : "sin descomposturas anotadas"} · {c.diasTrabajo ? `${n(c.diasTrabajo, "día", "días")} de trabajo` : "sin días de trabajo registrados"}</div>
              {(() => { const u = ultimaLecturaDe(c.maquina, data.actividades); return u && <div className="text-xs text-muted">Horómetro: {fmtN(u.lectura)} h{u.fecha ? `, el ${fechaDicha(u.fecha)}` : ""}{c.maquina.horometroMarcado && u.lectura === Number(c.maquina.horometro) ? ` · por revisar: ${c.maquina.horometroNota}` : ""}</div>; })()}
              {veDinero && c.senales.length > 0 && <div role="note" style={{ marginTop: 8, padding: "8px 10px", borderRadius: 8, border: "1px solid var(--gold)" }}><div className="text-sm font-bold" style={{ color: "var(--gold)" }}>Conviene revisar si se cambia</div>{c.senales.map((t, i) => <div key={i} className="text-sm">{t}</div>)}</div>}
              {botones(c)}
              {abierta === c.id && <div style={{ marginTop: 12, borderTop: "1px solid var(--border)", paddingTop: 10 }}>
                {veDinero && <>{Object.entries(c.por).filter(([, v]) => v).map(([k, v]) => <div key={k} className="flex-b text-sm" style={{ padding: "3px 0" }}><span>{NOMBRE_DE_CLASE[k]}</span><b>{fmt(v)}</b></div>)}
                  <div className="flex-b text-sm" style={{ padding: "3px 0", borderTop: "1px solid var(--border)" }}><span>Todo</span><b>{fmt(c.total)}</b></div>
                  {c.vale > 0 && <div className="text-sm text-muted" style={{ marginTop: 6 }}>Reponerla costaría {fmt(c.vale)}; en reparaciones lleva el {c.pct}%.</div>}
                  {c.falta.length > 0 && <div className="text-xs text-muted" style={{ marginTop: 6 }}>Para comparar bien falta: {c.falta.join("; ")}.</div>}</>}
                {c.descomposturas.length > 0 && <div style={{ marginTop: 10 }}><div className="text-sm font-bold">Descomposturas</div>{c.descomposturas.slice(0, 12).map(d => <div key={d.id} className="flex-b text-sm" style={{ padding: "4px 0", alignItems: "flex-start" }}><span>{diaConNombre(d.desde)}{d.hasta ? (d.hasta === d.desde ? " (el mismo día)" : ` al ${diaConNombre(d.hasta)}`) : ", sigue"}: {d.falla}{d.parada ? "" : " (trabajaba así)"}{d.queSeHizo ? `. ${d.queSeHizo}` : ""}</span>{captura && <button className="acc-link text-xs" style={{ padding: 0 }} aria-label={`Quitar la descompostura del ${d.desde}`} onClick={() => quitarFalla(d)}>quitar</button>}</div>)}<YMas n={c.descomposturas.length} de={12} /></div>}
                {veDinero && c.renglones.length > 0 && <div style={{ marginTop: 10 }}><div className="text-sm font-bold">En qué se fue</div>{c.renglones.slice(0, 40).map((r, i) => <div key={i} className="flex-b text-sm" style={{ padding: "4px 0", alignItems: "flex-start" }}><span>{fechaDicha(r.fecha)} · {r.que}{r.clase === "raya" && r.quien ? ` · ${r.quien}` : r.clase === "operador" ? ` · ${(data.trabajadores || []).find(t => t.id === r.quien)?.nombre || ""}` : ""}</span><b>{r.monto == null ? "sin precio" : fmt(r.monto)}</b></div>)}{c.renglones.length > 40 && <div className="text-xs text-muted">Y {c.renglones.length - 40} más.</div>}</div>}
                {captura && <button className="btn btn-outline btn-sm" style={{ width: "auto", marginTop: 10 }} aria-label={`Cambiar los datos de ${c.nombre}`} onClick={() => { setForma({ que: "alta", ...c.maquina, tipo: TIPOS_DE_MAQUINA[c.tipo] ? c.tipo : "otro" }); window.scrollTo(0, 0); }}>Sus datos y cuánto vale</button>}
              </div>}
            </div>)}
            {cuentas.some(c => c.maquina.activo === false) && <div className="card" aria-label="Las que ya no están"><div className="card-title">Ya no están</div>
              {cuentas.filter(c => c.maquina.activo === false).map(c => <div key={c.id} style={{ borderTop: "1px solid var(--border-soft)", padding: "8px 0" }}><div className="flex-b" style={{ gap: 10, alignItems: "flex-start" }}><div style={{ minWidth: 0 }}><b>{c.nombre}</b><div className="text-xs text-muted">{c.maquina.fuera?.motivo || "Ya no la tienen"}{c.maquina.fuera?.desde ? `, desde el ${diaConNombre(c.maquina.fuera.desde)}` : ""}</div></div>{veDinero && <div className="text-sm" style={{ textAlign: "right", flex: "0 0 auto" }}>{fmt(c.total)}<div className="text-xs text-muted">lo que costó</div></div>}</div>
                {admin && <button className="acc-link" style={{ padding: 0, marginTop: 4 }} aria-label={`Regresar ${c.nombre} a la lista`} onClick={() => regresarla(c.maquina)}>Regresarla a la lista</button>}</div>)}</div>}
            {admin && <ReglasDelRancho data={data} add={add} session={session} claves={["maq_pct_revisar", "maq_veces_revisar"]} />}
          </>}
        </>}
        {tab === "raya" && veDinero && <>
          <div className="card"><div className="text-sm">Lo que en las rayas decía "GO1" o "arregla" con el nombre de una máquina, juntando las que venían escritas de varias maneras. Ese dinero ya está en el costo del rancho; aquí sólo se dice de qué máquina fue.</div>
            {deRaya.sinDecir.dias > 0 && <div className="text-sm text-muted" style={{ marginTop: 6 }}>Aparte, {n(deRaya.sinDecir.dias, "día sólo dice", "días sólo dicen")} "mecánico" o "GO1" ({fmt(deRaya.sinDecir.monto)}), sin decir cuál: no se le cargan a ninguna.</div>}</div>
          {porLigar.length === 0 && <div className="card"><div className="text-sm text-muted">{deRaya.nombres.length ? "Todas las máquinas de la raya ya están ligadas." : "En las rayas subidas no hay reparaciones con nombre de máquina."}</div></div>}
          {porLigar.map(x => <div key={x.nombre} className="card" aria-label={`De la raya: ${x.nombre}`}><div className="flex-b"><b>{x.nombre}</b><b>{fmt(x.monto)}</b></div><div className="text-xs text-muted" style={{ marginBottom: 6 }}>{n(x.dias, "día", "días")} de reparación, {x.primero === x.ultimo ? periodoCorto(x.primero) : periodoCorto(x.primero, x.ultimo)}</div>
            {admin && <select className="inp" aria-label={`Qué es ${x.nombre}`} value={eleccion(x)} onChange={e => setElige(v => ({ ...v, [x.nombre]: e.target.value }))}><option value="nueva">Darla de alta con ese nombre</option>{maquinaria.map(m => <option key={m.id} value={m.id}>Es: {m.nombre}</option>)}<option value="despues">Todavía no sé</option><option value="no">No es una máquina</option></select>}</div>)}
          {admin && porLigar.length > 0 && <button className="btn btn-accent" onClick={guardarRaya}>Guardar</button>}
        </>}
        {admin && <button className="acc-link" style={{ padding: 0, marginTop: 8 }} onClick={() => onNav?.("eldia")}>La mano de obra se pinta en El día, con la máquina y "Reparar la máquina" ›</button>}
      </div>
    </div>
  );
}
export default Maquinas;

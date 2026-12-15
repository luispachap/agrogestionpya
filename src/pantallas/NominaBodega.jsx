// Punto de venta → pestaña «Nómina» (15 dic): la gente de la bodega, sus adelantos y el pago de cada semana, con su
// recibo. Todo lo decide src/nominaBodega.js; aquí se pinta. Lo pagado sale solo en Gastos y en la Caja.
import { useMemo, useState } from "react";
import { fmt, diaConNombre, sumarDias } from "../calculos.js";
import { avisar } from "../avisar.js";
import PapelDeBodega from "./PapelDeBodega.jsx";
import { periodoEnPalabras } from "../calculos.js";
import { ORIGENES_DE_NOMINA, semanaDe, guardarEmpleado, empleadosDeBodega, darAdelanto, adelantosDe, pagarNomina, cuentaDeNomina, nominasDe, nominaDeLaSemana, reciboDeNomina } from "../nominaBodega.js";

const PAGO = { extras: "", motivoExtras: "", descuento: "", motivoDescuento: "", bono: "", motivoBono: "", adelanto: "", origen: "caja" };
const Dinero = ({ rotulo, valor, onCambio, nombre }) => <label className="text-sm" style={{ flex: 1 }}>{rotulo}<input className="inp" type="number" inputMode="decimal" step="any" min="0" aria-label={nombre} value={valor} onChange={e => onCambio(e.target.value)} /></label>;

export default function NominaBodega({ eventos, negocio, hoy, add, sello, puede, setHecho, dice, setDice, cancelarHecho }) {
  const [semana, setSemana] = useState(semanaDe(hoy).semana);
  const [p, setP] = useState(null), [a, setA] = useState(null), [f, setF] = useState(null), [recibo, setRecibo] = useState(null), [verGente, setVerGente] = useState(false);
  const s = useMemo(() => nominaDeLaSemana(eventos, semana), [eventos, semana]);
  const gente = useMemo(() => empleadosDeBodega(eventos), [eventos]);
  const cancelados = useMemo(() => nominasDe(eventos, { desde: semana, hasta: semana }).filter(n => n.cancelado), [eventos, semana]);
  const adelantos = useMemo(() => adelantosDe(eventos, { desde: semana, hasta: s.hasta }), [eventos, semana, s.hasta]);
  const esEsta = semana === semanaDe(hoy).semana, limpia = () => { setDice(""); setHecho(""); };
  const textoDe = (n) => reciboDeNomina(n, { negocio: negocio?.negocio || "", dinero: fmt, dia: diaConNombre }).join("\n");

  const guardarPersona = () => {
    const r = guardarEmpleado({ ...sello(), empleadoId: f.id || "", nombre: f.nombre, sueldoSemana: f.sueldoSemana, activo: f.activo !== false });
    if (!r.ok) { setDice(r.dice); return; }
    add("eventos", r.evento); setF(null); setDice(""); setHecho(`${r.evento.datos.nombre}: ${r.evento.datos.activo ? `${fmt(r.evento.datos.sueldoSemana)} por semana` : "ya no sale en la nómina; lo que cobró se queda"}.`);
  };
  const adelantar = () => {
    const r = darAdelanto({ ...sello(), empleadoId: a.id, monto: a.monto, origen: a.origen, comentario: a.comentario });
    if (!r.ok) { setDice(r.dice); return; }
    add("eventos", r.evento); setA(null); setDice(""); setHecho(`Adelanto de ${fmt(r.evento.datos.monto)} a ${r.evento.datos.nombre}. Queda anotado; al pagarle se decide cuánto se le descuenta.`);
  };
  const pagar = () => {
    const r = pagarNomina({ ...sello(), empleadoId: p.id, semana, ...p.v });
    if (!r.ok) { setDice(r.dice); return; }
    add("eventos", r.evento); setP(null); setDice(""); setHecho(`Pagado a ${r.evento.datos.nombre}: ${fmt(r.evento.datos.neto)}. Ya salió en Gastos.`);
    setRecibo({ ...r.evento.datos, id: r.evento.id, fecha: r.evento.fecha, quien: r.evento.quien?.nombre || "" });
  };
  const cuenta = p ? cuentaDeNomina({ sueldo: p.sueldoSemana, ...p.v }) : null;
  const pon = (k) => (v) => setP({ ...p, v: { ...p.v, [k]: v } });

  return (<>
    <div className="card no-print" aria-label="Semana de la nómina">
      <div className="flex-b" style={{ gap: 6 }}>
        <button className="btn btn-sm" style={{ width: "auto" }} aria-label="Semana anterior" onClick={() => { setSemana(sumarDias(semana, -7)); setP(null); setRecibo(null); limpia(); }}>‹</button>
        <div style={{ textAlign: "center", flex: 1 }}><b>{esEsta ? "Esta semana" : "Semana"}</b><div className="text-xs text-muted">{periodoEnPalabras(semana, s.hasta)}</div></div>
        <button className="btn btn-sm" style={{ width: "auto" }} aria-label="Semana siguiente" disabled={esEsta} onClick={() => { setSemana(sumarDias(semana, 7)); setP(null); setRecibo(null); limpia(); }}>›</button>
      </div>
      <div className="flex-b text-sm" style={{ marginTop: 8 }}><span>Pagado</span><b>{fmt(s.pagado)}</b></div>
      {s.faltan > 0 && <div className="flex-b text-sm"><span>Falta pagarle a {s.faltan}</span><span>{fmt(s.sueldosPorPagar)} de sueldos</span></div>}
      {!s.renglones.length && <div className="text-sm text-muted" style={{ marginTop: 6 }}>Todavía no hay nadie dado de alta. {puede ? "Empieza con «Nueva persona»." : ""}</div>}
    </div>

    {recibo && <div className="card" aria-label="Recibo de pago">
      <PapelDeBodega texto={textoDe(recibo)} nombre="El recibo" />
      <div className="flex no-print" style={{ gap: 6, marginTop: 8 }}>
        <button className="btn" onClick={() => window.print()}>Imprimir</button>
        <button className="btn" onClick={async () => { try { await navigator.clipboard.writeText(textoDe(recibo)); avisar("El recibo quedó copiado."); } catch { avisar("Este aparato no dejó copiarlo."); } }}>Copiar</button>
        <button className="btn" onClick={() => setRecibo(null)}>Cerrar</button>
      </div>
    </div>}

    {s.renglones.map(r => <div key={r.id} className={`card no-print${p?.id === r.id ? " captura" : ""}`} aria-label={`Nómina de ${r.nombre}`}>
      <div className="flex-b"><b>{r.nombre}</b><span className="text-sm">{fmt(r.pago ? r.pago.sueldo : r.sueldoSemana)} por semana</span></div>
      {r.pago ? <div className="text-sm" style={{ color: "var(--safe)", fontWeight: 700 }}>Pagado: {fmt(r.pago.neto)} <span className="text-xs text-muted" style={{ fontWeight: 400 }}>· {ORIGENES_DE_NOMINA[r.pago.origen]?.toLowerCase()} · {diaConNombre(r.pago.fecha)}</span></div>
        : <div className="text-sm text-muted">Sin pagar esta semana</div>}
      {r.pago && (r.pago.extras > 0 || r.pago.bono > 0 || r.pago.descuento > 0 || r.pago.adelanto > 0) && <div className="text-xs text-muted">{[r.pago.extras > 0 && `extras ${fmt(r.pago.extras)}`, r.pago.bono > 0 && `bono ${fmt(r.pago.bono)} (${r.pago.motivoBono})`, r.pago.descuento > 0 && `descuento ${fmt(r.pago.descuento)} (${r.pago.motivoDescuento})`, r.pago.adelanto > 0 && `adelantos ${fmt(r.pago.adelanto)}`].filter(Boolean).join(" · ")}</div>}
      {r.debe > 0 && <div className="text-xs" style={{ color: "var(--accent)" }}>Debe {fmt(r.debe)} de adelantos</div>}
      {p?.id !== r.id && a?.id !== r.id && <div className="pos-chips">
        {puede && !r.pago && r.activo && <button className="btn btn-sm btn-accent" onClick={() => { setP({ id: r.id, nombre: r.nombre, sueldoSemana: r.sueldoSemana, debe: r.debe, v: { ...PAGO } }); setA(null); setRecibo(null); limpia(); }}>Pagarle</button>}
        {puede && r.activo && esEsta && <button className="btn btn-sm" onClick={() => { setA({ id: r.id, nombre: r.nombre, monto: "", origen: "caja", comentario: "" }); setP(null); limpia(); }}>Adelanto</button>}
        {r.pago && <button className="btn btn-sm" onClick={() => setRecibo(r.pago)}>Recibo</button>}
        {puede && r.pago && <button className="btn btn-sm" style={{ color: "var(--red)" }} onClick={() => cancelarHecho(r.pago._evento, `el pago de ${r.nombre}`)}>Cancelar el pago</button>}
      </div>}
      {a?.id === r.id && <div aria-label="Dar un adelanto" style={{ marginTop: 8 }}>
        <div className="flex" style={{ gap: 6 }}><Dinero rotulo="Cuánto se le da" nombre="Importe del adelanto" valor={a.monto} onCambio={v => setA({ ...a, monto: v })} />
          <label className="text-sm" style={{ flex: 1 }}>De dónde sale<select className="inp" aria-label="De dónde sale el adelanto" value={a.origen} onChange={e => setA({ ...a, origen: e.target.value })}>{Object.entries(ORIGENES_DE_NOMINA).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label></div>
        <label className="text-sm">Para qué (opcional)<input className="inp" aria-label="Nota del adelanto" value={a.comentario} onChange={e => setA({ ...a, comentario: e.target.value })} /></label>
        {dice && <div className="text-sm" role="alert" style={{ color: "var(--red)" }}>{dice}</div>}
        <div className="flex" style={{ gap: 6, marginTop: 6 }}><button className="btn btn-sm" onClick={() => { setA(null); setDice(""); }}>No</button><button className="btn btn-accent" onClick={adelantar}>Dar el adelanto</button></div>
      </div>}
      {p?.id === r.id && <div aria-label="Pagar la semana" style={{ marginTop: 8 }}>
        <div className="flex" style={{ gap: 6 }}><Dinero rotulo="Extras" nombre="Extras" valor={p.v.extras} onCambio={pon("extras")} /><Dinero rotulo="Bono" nombre="Bono" valor={p.v.bono} onCambio={pon("bono")} /></div>
        {Number(p.v.extras) > 0 && <label className="text-sm">De qué son los extras (opcional)<input className="inp" aria-label="Motivo de los extras" value={p.v.motivoExtras} onChange={e => pon("motivoExtras")(e.target.value)} /></label>}
        {Number(p.v.bono) > 0 && <label className="text-sm">Por qué el bono<input className="inp" aria-label="Motivo del bono" value={p.v.motivoBono} onChange={e => pon("motivoBono")(e.target.value)} /></label>}
        <Dinero rotulo="Faltas o descuento" nombre="Descuento" valor={p.v.descuento} onCambio={pon("descuento")} />
        {Number(p.v.descuento) > 0 && <label className="text-sm">Por qué el descuento<input className="inp" aria-label="Motivo del descuento" value={p.v.motivoDescuento} onChange={e => pon("motivoDescuento")(e.target.value)} /></label>}
        {p.debe > 0 && <div className="flex" style={{ gap: 6, alignItems: "flex-end" }}><Dinero rotulo={`Descontarle de adelantos (debe ${fmt(p.debe)})`} nombre="Adelanto a descontar" valor={p.v.adelanto} onCambio={pon("adelanto")} />
          <button className="btn btn-sm" style={{ width: "auto", marginBottom: 2 }} onClick={() => pon("adelanto")(String(Math.min(p.debe, Math.max(0, cuentaDeNomina({ sueldo: p.sueldoSemana, ...p.v, adelanto: 0 }).neto))))}>Todo</button></div>}
        <label className="text-sm">Cómo se le paga<select className="inp" aria-label="Cómo se paga la nómina" value={p.v.origen} onChange={e => pon("origen")(e.target.value)}>{Object.entries(ORIGENES_DE_NOMINA).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        <div className="captura-pie">{dice && <div className="text-sm" role="alert" style={{ color: "var(--red)" }}>{dice}</div>}
          <div className="flex" style={{ gap: 6 }}><button className="btn btn-sm" onClick={() => { setP(null); setDice(""); }}>No</button><button className="btn btn-accent" onClick={pagar}>Pagarle {fmt(Number.isFinite(cuenta.neto) ? cuenta.neto : 0)}</button></div></div>
      </div>}
    </div>)}

    {(cancelados.length > 0 || adelantos.length > 0) && <div className="card no-print" aria-label="Movimientos de la semana">
      <div className="card-title">Adelantos y pagos cancelados de esta semana</div>
      {adelantos.map(x => <div key={x.id} className="text-sm" style={x.cancelado ? { textDecoration: "line-through", opacity: .6 } : null}>
        <div className="flex-b"><span>Adelanto a {x.nombre} · {diaConNombre(x.fecha)}</span><b>{fmt(x.monto)}</b></div>
        {x.cancelado ? <div className="text-xs">Cancelado: {x.motivo}</div> : puede && <button className="acc-link" style={{ fontSize: 12 }} onClick={() => cancelarHecho(x._evento, `el adelanto a ${x.nombre}`)}>Cancelar este adelanto</button>}
      </div>)}
      {cancelados.map(x => <div key={x.id} className="text-sm" style={{ opacity: .7 }}><div className="flex-b"><span style={{ textDecoration: "line-through" }}>Pago a {x.nombre}</span><span style={{ textDecoration: "line-through" }}>{fmt(x.neto)}</span></div><div className="text-xs">Cancelado: {x.motivo}</div></div>)}
    </div>}

    {puede && <div className="card no-print" aria-label="La gente de la bodega">
      <div className="flex-b"><div className="card-title" style={{ margin: 0 }}>La gente de la bodega</div><button className="btn btn-sm" style={{ width: "auto" }} onClick={() => { setF({ nombre: "", sueldoSemana: "" }); setVerGente(true); limpia(); }}>Nueva persona</button></div>
      {f && <div aria-label="Datos de la persona" style={{ marginTop: 8 }}>
        <label className="text-sm">Nombre<input className="inp" aria-label="Nombre de la persona" value={f.nombre} onChange={e => setF({ ...f, nombre: e.target.value })} /></label>
        <Dinero rotulo="Cuánto gana por semana" nombre="Sueldo por semana" valor={f.sueldoSemana} onCambio={v => setF({ ...f, sueldoSemana: v })} />
        {f.id && <label className="pos-lleva text-sm"><input type="checkbox" checked={f.activo === false} onChange={e => setF({ ...f, activo: !e.target.checked })} /> Ya no trabaja aquí</label>}
        {dice && <div className="text-sm" role="alert" style={{ color: "var(--red)" }}>{dice}</div>}
        <div className="flex" style={{ gap: 6, marginTop: 6 }}><button className="btn btn-sm" onClick={() => { setF(null); setDice(""); }}>No</button><button className="btn btn-accent" onClick={guardarPersona}>Guardar</button></div>
      </div>}
      {!f && gente.length > 0 && <button className="acc-link" style={{ fontSize: 13 }} onClick={() => setVerGente(v => !v)}>{verGente ? "Esconder" : `Ver o cambiar a las ${gente.length} personas`}</button>}
      {!f && verGente && gente.map(g => <div key={g.id} className="flex-b text-sm" style={{ padding: "6px 0", opacity: g.activo ? 1 : .6 }}><span>{g.nombre}{g.activo ? "" : " (ya no está)"} · {fmt(g.sueldoSemana)}</span><button className="btn btn-sm" style={{ width: "auto" }} aria-label={`Cambiar a ${g.nombre}`} onClick={() => { setF({ id: g.id, nombre: g.nombre, sueldoSemana: String(g.sueldoSemana), activo: g.activo }); limpia(); }}>Cambiar</button></div>)}
    </div>}
  </>);
}

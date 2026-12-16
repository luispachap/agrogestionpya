// QUIÉN COBRA EN LA CAJA DE LA BODEGA (src/cajeros.js). Dos piezas del punto de venta:
//   <QuienCobra>      en la computadora ligada como caja: se escoge el nombre y se pone el PIN (la primera vez, se pone
//                     uno). Sin esto, en esa computadora no se vende.
//   <PersonalDeCaja>  fuera de la caja (el teléfono o la computadora de quien administra la bodega): dar de alta, de
//                     baja, quitar un PIN olvidado y ligar ESTA computadora como la caja.
import { useState } from "react";
import { pedirTexto, preguntar } from "../avisar.js";
import { cajerosDe, altaCajero, cambiarCajero, ponerPin, borrarPin, entrarComo, ligarCaja } from "../cajeros.js";

const leer = (llave, defecto) => { try { const v = localStorage.getItem(llave); return v == null ? defecto : JSON.parse(v); } catch { return defecto; } };
const guardar = (llave, v) => { try { if (v == null) localStorage.removeItem(llave); else localStorage.setItem(llave, JSON.stringify(v)); } catch { /* sin almacenamiento */ } };

export function QuienCobra({ eventos, sello, add, llaveFallas, onEntra, onDesligar }) {
  const cajeros = cajerosDe(eventos).filter(c => c.activo);
  const [quien, setQuien] = useState(null), [pin, setPin] = useState(""), [otraVez, setOtraVez] = useState(""), [dice, setDice] = useState(""), [ocupado, setOcupado] = useState(false);
  const escoger = (c) => { setQuien(c); setPin(""); setOtraVez(""); setDice(""); };
  const entrar = async (e) => {
    e?.preventDefault(); if (!quien || ocupado) return; setOcupado(true);
    try {
      const todas = leer(llaveFallas, {}), fallas = todas[quien.id] || [];
      if (!quien.tienePin) {
        const r = await ponerPin({ ...sello(), cajeroId: quien.id, pin, otraVez });
        if (!r.ok) { setDice(r.dice); return; }
        add("eventos", r.evento); onEntra({ id: quien.id, nombre: quien.nombre }); return;
      }
      const r = await entrarComo({ eventos, cajeroId: quien.id, pin, fallas });
      if (!r.ok) {
        if (r.motivo === "incorrecto") guardar(llaveFallas, { ...todas, [quien.id]: [...fallas, Date.now()].slice(-10) });
        setDice(r.dice); setPin(""); return;
      }
      guardar(llaveFallas, { ...todas, [quien.id]: [] }); onEntra(r.cajero);
    } finally { setOcupado(false); }
  };
  const desligar = async () => { if (await preguntar("Esta computadora deja de ser la caja de la bodega y se cierra la sesión. Para volver a usarla hace falta la contraseña de la cuenta. ¿Sigo?")) onDesligar(); };
  return (<div className="card" aria-label="Quién cobra">
    <div className="card-title">¿Quién cobra?</div>
    {cajeros.length === 0 && <div className="text-sm text-muted">Todavía no hay nadie dado de alta para cobrar. Quien administra la bodega los da de alta desde su teléfono: Punto de venta → «Personal de caja».</div>}
    <div className="pos-chips" role="group" aria-label="Personas de la caja" style={{ flexWrap: "wrap" }}>
      {cajeros.map(c => <button key={c.id} className={`btn btn-sm${quien?.id === c.id ? " btn-accent" : ""}`} style={{ width: "auto", minHeight: 44 }} aria-pressed={quien?.id === c.id} onClick={() => escoger(c)}>{c.nombre}</button>)}
    </div>
    {quien && <form onSubmit={entrar} style={{ display: "grid", gap: 8, marginTop: 10 }}>
      {quien.tienePin
        ? <label className="text-sm">PIN de {quien.nombre}<input className="inp" type="password" inputMode="numeric" autoComplete="off" autoFocus aria-label="Tu PIN" value={pin} onChange={e => { setPin(e.target.value.replace(/\D/g, "")); setDice(""); }} /></label>
        : <>
          <div className="text-sm">{quien.nombre}, todavía no tienes PIN: ponte uno de 4 a 8 números. Nadie más lo va a saber.</div>
          <input className="inp" type="password" inputMode="numeric" autoComplete="new-password" autoFocus aria-label="Tu PIN nuevo" placeholder="Tu PIN" value={pin} onChange={e => { setPin(e.target.value.replace(/\D/g, "")); setDice(""); }} />
          <input className="inp" type="password" inputMode="numeric" autoComplete="new-password" aria-label="Otra vez tu PIN" placeholder="Otra vez" value={otraVez} onChange={e => { setOtraVez(e.target.value.replace(/\D/g, "")); setDice(""); }} />
        </>}
      {dice && <div className="text-sm" role="alert" style={{ color: "var(--danger)" }}>{dice}</div>}
      <button className="btn btn-accent" type="submit" disabled={ocupado || !pin}>{quien.tienePin ? "Entrar a cobrar" : "Guardar mi PIN y entrar"}</button>
    </form>}
    <div className="text-xs text-muted" style={{ marginTop: 12 }}>Cada ticket queda a nombre de quien entra. Después de 15 minutos sin usar la caja se vuelve a preguntar.</div>
    <button className="btn-ghost text-xs" style={{ marginTop: 6, minHeight: 40 }} onClick={desligar}>Esta computadora ya no es la caja</button>
  </div>);
}

export function PersonalDeCaja({ eventos, sello, add, puedeLigar, ligada, llaveCaja, cuenta, setHecho, setDice, dice }) {
  const todos = cajerosDe(eventos);
  const [nombre, setNombre] = useState("");
  const alta = () => { const r = altaCajero({ ...sello(), nombre }); if (!r.ok) { setDice(r.dice); return; } add("eventos", r.evento); setNombre(""); setDice(""); setHecho(`${r.evento.datos.nombre} ya puede cobrar: la primera vez que entre en la caja pone su PIN.`); };
  const baja = async (c) => { const motivo = await pedirTexto(`¿Por qué ${c.nombre} ya no cobra? Queda escrito; no se borra.`); if (motivo == null) return; const r = cambiarCajero({ ...sello(), cajeroId: c.id, activo: false, motivo }); if (!r.ok) { setDice(r.dice); return; } add("eventos", r.evento); setHecho(`${c.nombre} ya no puede cobrar.`); };
  const alta2 = (c) => { const r = cambiarCajero({ ...sello(), cajeroId: c.id, activo: true }); if (!r.ok) { setDice(r.dice); return; } add("eventos", r.evento); setHecho(`${c.nombre} puede volver a cobrar.`); };
  const quitarPin = async (c) => { const motivo = await pedirTexto(`¿Por qué se le quita el PIN a ${c.nombre}? La próxima vez pone uno nuevo.`, "Lo olvidó"); if (motivo == null) return; const r = borrarPin({ ...sello(), cajeroId: c.id, motivo }); if (!r.ok) { setDice(r.dice); return; } add("eventos", r.evento); setHecho(`${c.nombre} pone un PIN nuevo la próxima vez que entre.`); };
  const ligar = async () => {
    if (!(await preguntar("Esta computadora queda como la caja de la bodega: aquí sólo se vende escogiendo quién cobra y con su PIN. Para quitarla se cierra la sesión. ¿Sigo?"))) return;
    try { localStorage.setItem(llaveCaja, JSON.stringify(ligarCaja(cuenta, new Date().toISOString()))); } catch { setDice("Este navegador no deja guardar que es la caja."); return; }
    location.reload();
  };
  return (<>
    <div className="card" aria-label="Personal de caja">
      <div className="card-title">Quién cobra en la caja</div>
      <div className="text-xs text-muted">Cada persona entra a cobrar con su PIN en la computadora de la caja, y cada ticket queda a su nombre. El PIN lo pone cada quien: nadie sabe el de nadie.</div>
      {todos.length === 0 && <div className="text-sm text-muted" style={{ marginTop: 8 }}>Todavía no hay nadie.</div>}
      {todos.map(c => <div key={c.id} className="flex-b text-sm" style={{ padding: "6px 0", borderTop: "1px solid var(--border)", gap: 8, flexWrap: "wrap", opacity: c.activo ? 1 : .6 }}>
        <span><b>{c.nombre}</b> <span className="text-xs text-muted">{!c.activo ? `· ya no cobra (${c.baja?.motivo || ""})` : c.tienePin ? "· con PIN" : "· pone su PIN al entrar"}</span></span>
        <span style={{ display: "flex", gap: 6 }}>
          {c.activo && c.tienePin && <button className="btn btn-sm" style={{ width: "auto" }} onClick={() => quitarPin(c)}>Quitar PIN</button>}
          {c.activo ? <button className="btn btn-sm" style={{ width: "auto" }} onClick={() => baja(c)}>Ya no cobra</button> : <button className="btn btn-sm" style={{ width: "auto" }} onClick={() => alta2(c)}>Que vuelva a cobrar</button>}
        </span>
      </div>)}
      <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
        <input className="inp" aria-label="Nombre de quien cobra" placeholder="Nombre" value={nombre} onChange={e => { setNombre(e.target.value); setDice(""); }} onKeyDown={e => { if (e.key === "Enter") alta(); }} />
        <button className="btn btn-accent" style={{ width: "auto" }} onClick={alta}>Dar de alta</button>
      </div>
      {dice && <div className="text-sm" role="alert" style={{ color: "var(--danger)", marginTop: 6 }}>{dice}</div>}
    </div>
    {puedeLigar && !ligada && <div className="card" aria-label="Ligar la caja">
      <div className="card-title">La computadora de la caja</div>
      <div className="text-xs text-muted">Hazlo UNA vez, en la computadora de la caja, con la cuenta de la bodega. Ahí el PIN de cada quien sirve para cambiar de persona sin salir; en cualquier otro aparato el PIN no abre nada.</div>
      <button className="btn" style={{ marginTop: 8 }} onClick={ligar}>Esta computadora es la caja</button>
    </div>}
  </>);
}

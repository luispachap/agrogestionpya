// LA CUENTA DE CADA SOCIO CON EL RANCHO (Luis, 10 dic). Lo que cada quien generó de sueldo, lo que se le pagó, lo que
// se le descontó y lo que se le debe. La cuenta la hace `cuentaSocios.js`; aquí sólo se pinta y se registra.
// Quién la ve lo decide la base (hoja 64): a un teléfono sin permiso no le llega ninguno de estos hechos.
import { useState } from "react";
import { pedirTexto, avisar } from "../avisar.js";
import { cancelarEvento } from "../eventos.js";
import { fmt, sumarDinero, sumarDias, diaConNombre, periodoEnPalabras } from "../calculos.js";
import { supabaseListo } from "../supabase.js";
import { today, quienDe, puedeOp, seOfrece, permisosVivos, PorValidar } from "../piezas.jsx";
import { cuentasDeSocios, ponerSueldo, pagarASocio, descontarASocio, lunesDe, MEDIOS_DE_PAGO_SOCIO, TIPOS_DE_SOCIO } from "../cuentaSocios.js";

// ¿Esta cuenta ve la cuenta de los socios? Lo mismo que pregunta la base: superadministración, administración del rancho (hoja 66), Dirección u otorgado.
export const veCuentaSocios = (session) => {
  if (!supabaseListo) return session?.role === "admin" || session?.role === "dueno";
  const p = permisosVivos();
  return !!p && (p.rol === "superadmin" || p.rol === "admin" || p.rol === "dueno" || (p.operaciones || []).includes("ver_cuenta_socios"));
};

export default function CuentaSocios({ data, add, upd, session, onClose }) {
  const hoy = today();
  const [alta, setAlta] = useState(null), [pago, setPago] = useState(null), [desc, setDesc] = useState(null), [abierto, setAbierto] = useState(null);
  const [dice, setDice] = useState(""), [hecho, setHecho] = useState("");
  const ve = veCuentaSocios(session);
  const puedePagar = seOfrece(session, "autorizar_pagos"), puedeSueldo = seOfrece(session, "cambiar_reglas");
  const cuentas = cuentasDeSocios(data.eventos || [], hoy, { tambienEnCurso: true });
  const base = (op) => ({ permitido: puedeOp(op), eventos: data.eventos || [], quien: quienDe(session), cuando: new Date().toISOString(), fecha: hoy, hoy });
  const lunesHoy = lunesDe(hoy), lunesProx = sumarDias(lunesHoy, 7);
  const listo = (txt) => { setDice(""); setHecho(txt); };

  const guardarAlta = () => {
    const r = ponerSueldo({ ...base("cambiar_reglas"), nombre: alta.nombre, monto: alta.monto, desde: alta.desde });
    if (!r.ok) { setDice(r.dice); return; }
    add("eventos", r.evento); setAlta(null); listo(`Anotado: ${r.evento.datos.nombre} gana ${fmt(r.evento.datos.monto)} por semana desde el ${diaConNombre(r.evento.datos.desde)}.`);
  };
  const guardarPago = () => {
    const r = pagarASocio({ ...base("autorizar_pagos"), socioId: pago.socioId, monto: pago.monto, medio: pago.medio, nota: pago.nota });
    if (!r.ok) { setDice(r.dice); return; }
    add("eventos", r.evento); setPago(null); listo(`Anotado: se le entregaron ${fmt(r.evento.datos.monto)} a ${r.evento.datos.nombre}.${r.avisos?.length ? " " + r.avisos.join(" ") : ""}`);
  };
  const guardarDesc = () => {
    const r = descontarASocio({ ...base("autorizar_pagos"), socioId: desc.socioId, semana: desc.semana, monto: desc.monto, motivo: desc.motivo });
    if (!r.ok) { setDice(r.dice); return; }
    add("eventos", r.evento); setDesc(null); listo(`Anotado: a ${r.evento.datos.nombre} se le descuentan ${fmt(r.evento.datos.monto)} de la semana del ${diaConNombre(r.evento.datos.semana)}.`);
  };
  const cancelar = async (id, que) => {
    const motivo = await pedirTexto(`¿Por qué se cancela ${que}? Queda escrito con tu nombre.`); if (!motivo || !motivo.trim()) return;
    const ev = (data.eventos || []).find(x => x.id === id); const r = ev && cancelarEvento(ev, { motivo: motivo.trim(), quien: quienDe(session), cuando: new Date().toISOString() });
    if (r?.ok) { upd("eventos", r.evento); listo("Cancelado. Queda a la vista en la bitácora con su porqué."); } else if (r?.dice) avisar(r.dice);
  };

  const totalDebe = sumarDinero(cuentas.map(c => c.debe > 0 ? c.debe : 0));
  const anio = hoy.slice(0, 4), costoAnio = sumarDinero(cuentas.flatMap(c => c.semanas.filter(s => !s.enCurso && s.sabado.startsWith(anio)).map(s => s.generado)));

  return (<div>
    <div className="top-bar"><button className="btn-ghost" onClick={onClose} aria-label="Regresar">‹</button><h2>Cuenta de los socios</h2></div>
    <div className="section-pad">
      {!ve ? <div className="card"><div className="text-sm">La cuenta de los socios la ven la administración y Dirección. A alguien más se la da un superadministrador en Arranque → Cuentas («Ver la cuenta de los socios»).</div></div> : <>
      <PorValidar data={data} tipos={TIPOS_DE_SOCIO} />
      <div className="card">
        <div className="text-sm">Lo que cada quien gana por semana se va generando solo cada sábado, se trabaje lo que se trabaje. Aquí se anota lo que se le pagó y, si alguien lo decide, un descuento con su motivo. Lo que se le debe se calcula. Es gasto general del rancho: no se carga a ninguna parcela.</div>
        {cuentas.length > 0 && <div className="flex-b" style={{ marginTop: 8 }}><span className="text-sm">Se les debe en total</span><b aria-label="Total que se les debe">{fmt(totalDebe)}</b></div>}
        {cuentas.length > 0 && <div className="flex-b"><span className="text-xs text-muted">Sueldos generados en {anio} (gasto)</span><span className="text-xs">{fmt(costoAnio)}</span></div>}
        <div className="text-xs text-muted" style={{ marginTop: 6 }}>La ven la administración (superadministración y administración del rancho), Dirección y quien tenga el permiso otorgado; a ningún otro teléfono le llega.</div>
      </div>
      {hecho && <div className="card" role="status" style={{ borderColor: "var(--safe)" }}><div className="text-sm">{hecho}</div></div>}

      {cuentas.map(c => {
        const abiertoAqui = abierto === c.socioId, pendientes = c.pendientes, enCurso = c.semanas.find(s => s.enCurso);
        const estado = c.debe > 0 ? `Se le debe ${fmt(c.debe)}` : c.debe < 0 ? `Se le adelantó ${fmt(-c.debe)}` : "Al corriente";
        return <div key={c.socioId} className="card" aria-label={`Cuenta de ${c.nombre}`} style={{ borderColor: c.debe > 0 ? "var(--gold)" : undefined }}>
          <div className="flex-b"><b>{c.nombre}</b><b>{estado}</b></div>
          <div className="text-xs text-muted">{fmt(c.semanalHoy)} por semana · desde el {diaConNombre(c.desde)}{c.desde.slice(0, 4) !== anio ? ` de ${c.desde.slice(0, 4)}` : ""}</div>
          {pendientes.length > 0 && <div className="text-sm" style={{ marginTop: 6 }}>Sin pagar: {pendientes.map(s => `${periodoEnPalabras(s.lunes, sumarDias(s.lunes, 6)).replace(/ de \d{4}$/, "")}${s.falta !== s.generado ? ` (faltan ${fmt(s.falta)})` : ""}`).join(" · ")}</div>}
          {enCurso && <div className="text-xs text-muted">Esta semana genera {fmt(enCurso.generado)} el {diaConNombre(enCurso.sabado)}{enCurso.descontado ? ` (ya con ${fmt(enCurso.descontado)} de descuento)` : ""}.</div>}
          <div className="flex" style={{ gap: 6, flexWrap: "wrap", marginTop: 8 }}>
            {puedePagar && <button className="btn btn-accent btn-sm" onClick={() => { setPago({ socioId: c.socioId, nombre: c.nombre, monto: String(pendientes[0]?.falta || c.semanalHoy || ""), medio: "efectivo", nota: "" }); setDesc(null); setDice(""); setHecho(""); }}>Registrar un pago</button>}
            {puedePagar && <button className="btn btn-sm" onClick={() => { setDesc({ socioId: c.socioId, nombre: c.nombre, semana: (enCurso || pendientes[pendientes.length - 1] || c.semanas[c.semanas.length - 1])?.lunes || "", monto: "", motivo: "" }); setPago(null); setDice(""); setHecho(""); }}>Descontar</button>}
            {puedeSueldo && <button className="btn btn-sm" onClick={() => { setAlta({ nombre: c.nombre, monto: String(c.semanalHoy), desde: lunesProx, cambio: true }); setDice(""); setHecho(""); }}>Cambiar sueldo</button>}
            <button className="btn btn-sm" aria-expanded={abiertoAqui} onClick={() => setAbierto(abiertoAqui ? null : c.socioId)}>{abiertoAqui ? "Ocultar detalle" : "Ver detalle"}</button>
          </div>

          {pago?.socioId === c.socioId && <div className="captura" style={{ marginTop: 10 }}>
            <label className="text-sm">¿Cuánto se le entregó a {c.nombre}?<input className="input" type="number" inputMode="decimal" aria-label="Importe del pago" value={pago.monto} onChange={e => setPago({ ...pago, monto: e.target.value })} /></label>
            <label className="text-sm">¿Cómo?<select className="input" aria-label="Cómo se le pagó" value={pago.medio} onChange={e => setPago({ ...pago, medio: e.target.value })}>{Object.entries(MEDIOS_DE_PAGO_SOCIO).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
            <label className="text-sm">Nota (opcional)<input className="input" aria-label="Nota del pago" value={pago.nota} onChange={e => setPago({ ...pago, nota: e.target.value })} /></label>
            <div className="captura-pie">{dice && <div className="text-sm" role="alert" style={{ color: "var(--red)" }}>{dice}</div>}
              <div className="flex" style={{ gap: 6 }}><button className="btn btn-sm" onClick={() => setPago(null)}>No</button><button className="btn btn-accent" onClick={guardarPago}>Guardar el pago</button></div></div>
          </div>}

          {desc?.socioId === c.socioId && <div className="captura" style={{ marginTop: 10 }}>
            <label className="text-sm">¿De qué semana?<select className="input" aria-label="Semana del descuento" value={desc.semana} onChange={e => setDesc({ ...desc, semana: e.target.value })}>
              {[...c.semanas].reverse().slice(0, 8).map(s => <option key={s.lunes} value={s.lunes}>{periodoEnPalabras(s.lunes, sumarDias(s.lunes, 6))} · le quedan {fmt(s.generado)}</option>)}</select></label>
            <label className="text-sm">¿Cuánto se le descuenta?<input className="input" type="number" inputMode="decimal" aria-label="Importe del descuento" value={desc.monto} onChange={e => setDesc({ ...desc, monto: e.target.value })} /></label>
            <label className="text-sm">¿Por qué?<input className="input" aria-label="Motivo del descuento" value={desc.motivo} onChange={e => setDesc({ ...desc, motivo: e.target.value })} /></label>
            <div className="text-xs text-muted">Un descuento no nace solo: queda con tu nombre y su motivo, y baja lo que generó esa semana.</div>
            <div className="captura-pie">{dice && <div className="text-sm" role="alert" style={{ color: "var(--red)" }}>{dice}</div>}
              <div className="flex" style={{ gap: 6 }}><button className="btn btn-sm" onClick={() => setDesc(null)}>No</button><button className="btn btn-accent" onClick={guardarDesc}>Guardar el descuento</button></div></div>
          </div>}

          {abiertoAqui && <div style={{ marginTop: 10 }}>
            <div className="text-xs text-muted">Generado {fmt(c.generado)} · descontado {fmt(c.descontado)} · pagado {fmt(c.pagado)}</div>
            <div className="card-title" style={{ marginTop: 8 }}>Pagos</div>
            {!c.pagos.length && <div className="text-xs text-muted">Todavía no hay pagos anotados.</div>}
            {[...c.pagos].reverse().map(p => <div key={p.id} className="flex-b text-sm" style={{ padding: "3px 0" }}><span>{diaConNombre(p.fecha)} · {MEDIOS_DE_PAGO_SOCIO[p.medio] || p.medio}{p.nota ? ` · ${p.nota}` : ""} <span className="text-xs text-muted">({p.quien})</span></span>
              <span>{fmt(p.monto)} {puedePagar && <button className="btn-ghost text-xs" aria-label={`Cancelar el pago del ${p.fecha}`} onClick={() => cancelar(p.id, "este pago")}>Cancelar</button>}</span></div>)}
            <div className="card-title" style={{ marginTop: 8 }}>Descuentos</div>
            {!c.semanas.some(s => s.descuentos.length) && <div className="text-xs text-muted">Ninguno.</div>}
            {c.semanas.flatMap(s => s.descuentos.map(d => <div key={d.id} className="flex-b text-sm" style={{ padding: "3px 0" }}><span>Semana del {diaConNombre(s.lunes)} · {d.motivo} <span className="text-xs text-muted">({d.quien})</span></span>
              <span>{fmt(d.monto)} {puedePagar && <button className="btn-ghost text-xs" aria-label={`Cancelar el descuento de la semana del ${s.lunes}`} onClick={() => cancelar(d.id, "este descuento")}>Cancelar</button>}</span></div>))}
            <div className="card-title" style={{ marginTop: 8 }}>Sueldo</div>
            {c.historialDeSueldo.map(h => <div key={h.id} className="text-xs">{fmt(h.monto)} por semana desde el {diaConNombre(h.desde)}{h.antes != null ? ` (antes ${fmt(h.antes)})` : ""} · lo puso {h.quien}</div>)}
          </div>}
        </div>;
      })}

      {puedeSueldo && !alta && <button className="btn btn-accent" style={{ width: "100%", marginTop: 4 }} onClick={() => { setAlta({ nombre: "", monto: "", desde: lunesProx }); setDice(""); setHecho(""); }}>{cuentas.length ? "Agregar a alguien más" : "Dar de alta el sueldo de un socio"}</button>}
      {alta && <div className="card captura" aria-label="Sueldo de un socio">
        <div className="card-title">{alta.cambio ? `Cambiar el sueldo de ${alta.nombre}` : "El sueldo de un socio"}</div>
        {!alta.cambio && <label className="text-sm">¿Quién?<input className="input" aria-label="Nombre del socio" value={alta.nombre} onChange={e => setAlta({ ...alta, nombre: e.target.value })} /></label>}
        <label className="text-sm">¿Cuánto le paga el rancho por semana?{alta.cambio ? " (cero si deja de cobrar)" : ""}<input className="input" type="number" inputMode="decimal" aria-label="Sueldo por semana" value={alta.monto} onChange={e => setAlta({ ...alta, monto: e.target.value })} /></label>
        <label className="text-sm">¿Desde qué semana?<select className="input" aria-label="Desde qué semana" value={alta.desde} onChange={e => setAlta({ ...alta, desde: e.target.value })}>
          <option value={lunesHoy}>Esta semana (desde el {diaConNombre(lunesHoy)})</option><option value={lunesProx}>La que entra (desde el {diaConNombre(lunesProx)})</option></select></label>
        <div className="text-xs text-muted">Sólo lo que paga el rancho: lo que se le paga por otro lado no entra aquí. Lo de antes de esa semana no se cuenta.</div>
        <div className="captura-pie">{dice && <div className="text-sm" role="alert" style={{ color: "var(--red)" }}>{dice}</div>}
          <div className="flex" style={{ gap: 6 }}><button className="btn btn-sm" onClick={() => setAlta(null)}>No</button><button className="btn btn-accent" onClick={guardarAlta}>Guardar el sueldo</button></div></div>
      </div>}
      {!cuentas.length && !puedeSueldo && <div className="text-sm text-muted" style={{ textAlign: "center", padding: "24px 0" }}>Todavía no se ha dado de alta el sueldo de ningún socio.</div>}
      </>}
    </div>
  </div>);
}

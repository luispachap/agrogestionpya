// LO QUE FALTA COBRAR (23 dic). La báscula sabe qué salió y a cuánto; aquí se registra el cobro (un ingreso ligado: dinero que
// entra, no otra venta). Lo usan Salida por báscula y Por cobrar. Lo que se le entregó a quien ya había adelantado está en
// partes/deudas.jsx.
import { useMemo, useState } from "react";
import { fmt, fmtN, unico, fechaCorta } from "../calculos";
import { ventasPorBascula, loQueFaltaCobrar } from "../dineroMovido.js";
import { salidasDe } from "../salidas.js";
import { today } from "../piezas.jsx";

export const useVentasPorBascula = (data) => useMemo(() => ventasPorBascula(salidasDe(data.eventos || []), data.ingresos || []), [data.eventos, data.ingresos]);

// El cobro de UNA salida. `x`: su renglón de `ventasPorBascula` (la venta, lo cobrado y lo que falta).
export function CobroDeSalida({ x, add, onHecho, onCancelar }) {
  const s = x.salida, [c, setC] = useState({ monto: String(x.falta || ""), fecha: today(), metodo: "transferencia", liquida: false }), [dice, setDice] = useState("");
  const pon = (k) => (e) => setC(y => ({ ...y, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));
  const guardar = () => {
    const m = Math.round((Number(String(c.monto).replace(/,/g, "")) || 0) * 100) / 100;
    if (!(m > 0)) return setDice("Falta cuánto pagaron.");
    if (m > x.falta + 0.004 && !c.liquida) return setDice(`Falta cobrar ${fmt(x.falta)}. Si de verdad pagaron más, marca que con esto queda liquidada: la venta queda por lo que pagaron.`);
    add("ingresos", { id: `ing${unico()}`, fecha: c.fecha, concepto: `Cobro de ${s.cultivo}, salida del ${fechaCorta(s.fecha)}`, categoria: "venta_cosecha", parcelaId: s.parcelaId || "", cultivo: s.cultivo || "", monto: m, cantidad: 0, unidad: "kg", cliente: s.cliente || "", metodo: c.metodo, cosechaCantidad: 0, salidaId: s.id, ...(c.liquida ? { liquidaSalida: true } : {}) });
    onHecho(`Cobro guardado: ${fmt(m)}. Entra al flujo de efectivo; la venta ya contaba desde el día que salió.`);
  };
  return (
    <div className="card" style={{ background: "var(--card2)", padding: 10, marginTop: 6 }} aria-label="Cobro de la salida">
      <div className="inp-row">
        <div className="form-group" style={{ flex: 1 }}><label className="form-label">¿Cuánto pagaron?</label><input type="number" className="inp" aria-label="Cuánto pagaron" value={c.monto} onChange={pon("monto")} /></div>
        <div className="form-group" style={{ flex: 1 }}><label className="form-label">Fecha</label><input type="date" className="inp" aria-label="Fecha del cobro" max={today()} value={c.fecha} onChange={pon("fecha")} /></div>
      </div>
      <div className="form-group"><label className="form-label">¿Cómo pagaron?</label><select className="inp" aria-label="Cómo pagaron" value={c.metodo} onChange={pon("metodo")}><option value="transferencia">Transferencia</option><option value="efectivo">Efectivo</option><option value="cheque">Cheque</option></select></div>
      <label className="text-sm" style={{ display: "flex", gap: 6, alignItems: "center", minHeight: 40 }}><input type="checkbox" checked={c.liquida} onChange={pon("liquida")} /> Con esto queda liquidada (aunque no sea el importe exacto)</label>
      {dice && <div className="text-sm" role="alert" style={{ color: "var(--red)", marginBottom: 6 }}>{dice}</div>}
      <div className="gap-row"><button className="btn btn-accent btn-sm" onClick={guardar}>Guardar el cobro</button><button className="btn btn-outline btn-sm" onClick={onCancelar}>Cancelar</button></div>
    </div>
  );
}

// Por cobrar → lo que salió por báscula con precio y no se ha pagado.
export function PorCobrarDeBascula({ data, add }) {
  const ventas = useVentasPorBascula(data), l = ventas.filter(x => x.falta > 0), [abierto, setAbierto] = useState(""), [hecho, setHecho] = useState("");
  const { deMas } = useMemo(() => loQueFaltaCobrar(data), [data]);
  if (!l.length && !hecho && !deMas.length) return null;
  return (<>
    {deMas.length > 0 && <section aria-label="Lo que se entregó de más"><h3 className="parte-titulo">Se les entregó de más</h3>
      {deMas.map((x, i) => <div key={i} className="card"><div className="flex-b"><div className="font-bold" style={{ minWidth: 0 }}>{x.quien}</div><div className="font-bold" style={{ color: "var(--gold)" }}>{fmt(x.monto)}</div></div>
        <div className="text-xs text-muted" style={{ marginTop: 3 }}>Ya se le pagó con cosecha todo lo que había dado y esto quedó de más: falta cobrárselo. Está en Deudas y créditos.</div></div>)}</section>}
    {(l.length > 0 || hecho) && <section aria-label="Por cobrar de la báscula">
      <h3 className="parte-titulo">Lo que salió por báscula</h3>
      {hecho && <div className="text-sm mb-2" role="status" style={{ color: "var(--safe)" }}>{hecho}</div>}
      {l.map(x => <div key={x.salida.id} className="card">
        <div className="flex-b"><div style={{ minWidth: 0 }}><div className="font-bold">{x.salida.cliente || "Sin cliente"}</div><div className="text-xs text-muted">{x.salida.cultivo} · {fechaCorta(x.salida.fecha)}{x.salida.neto ? ` · ${fmtN(x.salida.neto)} kg` : ""}</div></div>
          <div style={{ textAlign: "right" }}><div className="font-bold" style={{ color: "var(--gold)" }}>{fmt(x.falta)}</div>{x.cobrado > 0 && <div className="text-xs text-muted">ya pagó {fmt(x.cobrado)}</div>}</div></div>
        {abierto === x.salida.id ? <CobroDeSalida x={x} add={add} onHecho={(t) => { setHecho(t); setAbierto(""); }} onCancelar={() => setAbierto("")} />
          : <button className="btn btn-outline btn-sm" style={{ marginTop: 8 }} onClick={() => { setHecho(""); setAbierto(x.salida.id); }}>Registrar el cobro</button>}
      </div>)}
    </section>}
  </>);
}

// LO DE LA BODEGA, JUNTO TAMBIÉN EN LA PANTALLA (23 dic). El reporte en PDF ya traía «La bodega mes por mes» con una sola serie (la app,
// el programa anterior y los libros de Excel; Luis, 22 dic: «lo separa… quiero que quede homogéneo»), pero el Resumen no: arriba el
// calendario enseñaba lo vendido cada día de diciembre y abajo decía «no hay nada registrado en ese periodo». Es la misma cuenta del
// reporte (`historiaDeLaBodega`); aquí sólo se enseña.
import { useMemo, useState } from "react";
import { fmt, sumarDinero, periodoCorto } from "../calculos.js";
import { historiaDeLaBodega, soloDeLaApp, FUENTES, noSuma, noDiceDeQuien } from "../historiaBodega.js";
import { mesEnPalabras } from "../reportesPdf.js";

const lista = (l) => (l.length > 1 ? `${l.slice(0, -1).join(", ")} y ${l[l.length - 1]}` : l[0] || "");
const deDonde = (h) => h.tramos.map(r => `${r.desde === r.hasta ? mesEnPalabras(r.desde) : `de ${mesEnPalabras(r.desde)} a ${mesEnPalabras(r.hasta)}`}, ${lista(r.fuentes.map(f => FUENTES[f]))}`).join("; ");
const Fila = ({ t, v, sub, fuerte }) => <div className="flex-b text-sm" style={{ padding: "4px 0", gap: 10, fontWeight: fuerte ? 700 : 400 }}><span>{t}{sub && <span className="text-xs text-muted" style={{ fontWeight: 400 }}> · {sub}</span>}</span><span style={{ whiteSpace: "nowrap" }}>{v}</span></div>;

// El periodo escogido, con todo lo que se sabe de él. No sale si todo está en la app: ahí el resultado de abajo ya lo dice completo.
export function TodoLoDelPeriodo({ historia: h }) {
  if (!h.meses.length || soloDeLaApp(h)) return null;
  const t = h.total, gastos = [["gastos", t.gastos], ["sueldos", t.sueldos], ["lonches", t.lonches]].filter(([, v]) => v), q = h.deQuien, k = noSuma(h), sinDecir = noDiceDeQuien(h);
  return (<div aria-label="Todo lo del periodo">
    <div className="text-xs text-muted" style={{ marginTop: 10, fontWeight: 700 }}>TODO LO DEL PERIODO</div>
    {t.ventas != null && <Fila t="Vendido" v={fmt(t.ventas)} sub={t.tickets != null ? `${t.tickets} tickets${t.sinTickets ? " (el libro no dice cuántos)" : ""}` : ""} fuerte />}
    {q.rancho != null && <Fila t="Producto del rancho" v={fmt(q.rancho)} />}
    {q.terceros != null && <Fila t="Producto comprado a otros" v={fmt(q.terceros)} />}
    {sinDecir > 1 && <Fila t="No dice de quién era" sub={sinDecir > (q.sinDecir || 0) + 1 ? "los libros de Excel no lo dicen" : ""} v={fmt(sinDecir)} />}
    {t.contado != null && <Fila t="Vendido de contado" v={fmt(t.contado)} />}
    {t.creditos > 0 && <Fila t="Vendido a crédito" v={fmt(t.creditos)} />}
    {t.sinCobro && <Fila t="No se sabe cómo se cobró" sub={periodoCorto(t.sinCobro.desde, t.sinCobro.hasta)} v={fmt(t.sinCobro.monto)} />}
    {Math.abs(k.dif) > 1 && <Fila t="No cuadran el programa y el libro" sub={`${h.difiere.dias} ${h.difiere.dias === 1 ? "día" : "días"}`} v={fmt(k.dif)} />}
    {k.otro !== 0 && <Fila t={k.otro < 0 ? "Anotado de más en el libro" : "Anotado de menos en el libro"} v={fmt(k.otro)} />}
    {t.abonos > 0 && <Fila t="Los clientes abonaron de lo que debían" v={fmt(t.abonos)} />}
    {t.efectivo != null && <Fila t="Se recibió en efectivo" sub="de contado y abonos" v={fmt(t.efectivo)} />}
    {t.transferencia != null && <Fila t="Se recibió por transferencia" sub="de contado y abonos" v={fmt(t.transferencia)} />}
    {t.compras != null && <Fila t="Compras a proveedores" v={fmt(t.compras)} sub="es mercancía, no gasto" />}
    {gastos.length > 0 && <Fila t="Gastos" v={fmt(sumarDinero(...gastos.map(([, v]) => v)))} sub={gastos.length > 1 ? gastos.map(([k, v]) => `${k} ${fmt(v)}`).join(", ") : ""} />}
    <div className="text-xs text-muted" style={{ marginTop: 4 }}>Sale: {deDonde(h)}. Ahí no viene lo que costó cada cosa vendida: de esos días no se sabe cuánto dejó.{t.sinCobro ? ` El libro de Excel no trae completos ${t.sinCobro.dias === 1 ? "el día" : `${t.sinCobro.dias} días`} (${periodoCorto(t.sinCobro.desde, t.sinCobro.hasta)}): ahí falta también lo comprado y lo gastado.` : ""}</div>
  </div>);
}

export function BodegaMesPorMes({ eventos, hoy }) {
  const h = useMemo(() => historiaDeLaBodega(eventos, { hoy }), [eventos, hoy]), [todos, setTodos] = useState(false);
  if (!h.meses.length) return null;
  const meses = [...h.meses].reverse(), ve = todos ? meses : meses.slice(0, 12), anios = [...new Set(ve.map(y => y.mes.slice(0, 4)))];
  return (<div className="card ancha" aria-label="La bodega mes por mes">
    <div className="card-title">La bodega mes por mes</div>
    <div className="text-xs text-muted">Una sola serie con todo: cada día se cuenta una vez, de la app si ahí se vendió; si no, del programa anterior; si no, del libro de Excel de ese mes.</div>
    {anios.map(a => { const suyos = h.meses.filter(y => y.mes.startsWith(a)); return <div key={a} style={{ marginTop: 10 }}>
      <Fila t={a} v={fmt(sumarDinero(...suyos.map(y => y.ventas || 0)))} fuerte />
      {ve.filter(y => y.mes.startsWith(a)).map(y => { const g = sumarDinero(y.gastos || 0, y.sueldos || 0, y.lonches || 0);
        return <div key={y.mes} style={{ borderTop: "1px solid var(--border)", padding: "5px 0" }}>
          <div className="flex-b text-sm"><span>{mesEnPalabras(y.mes).split(" de ")[0]}{y.completo ? "" : " (parte)"}</span><span>{y.ventas == null ? "—" : fmt(y.ventas)}</span></div>
          <div className="text-xs text-muted">{[y.deQuien?.rancho ? `de lo vendido, del rancho ${fmt(y.deQuien.rancho)}` : "", y.compras ? `compras ${fmt(y.compras)}` : "", g ? `gastos y sueldos ${fmt(g)}` : "", lista(y.fuentes.map(f => FUENTES[f]))].filter(Boolean).join(" · ")}</div>
        </div>; })}
    </div>; })}
    {meses.length > ve.length && <button className="btn btn-sm" style={{ width: "auto", marginTop: 8 }} onClick={() => setTodos(true)}>Ver los {meses.length} meses</button>}
    <div className="text-xs text-muted" style={{ marginTop: 8 }}>Lo que viene del programa anterior y de los libros no entra a la caja ni a lo que la bodega y el rancho se deben. El detalle por producto, proveedor y forma de cobro está en «Reporte de la bodega».</div>
  </div>);
}

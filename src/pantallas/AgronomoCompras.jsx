import { useState } from "react";
import { revisarArticulo } from "../almacen.js";
import { fmt, fmtN, unico, fechaDicha } from "../calculos";
import { posibleDuplicado } from "../compras.js";
import { today } from "../piezas.jsx";
import { aplicarOps, opsDelGasto, OpcionFiado, SiEsFiado, puedeFiado } from "../partes/deudas.jsx";

/* ──── Agrónomo: compras de insumos y órdenes de compra ──── */
export default function AgronomoCompras({ data, add, upd, del, setInv, session, onClose }) {
  const VACIA = { insumoId: "", nuevoNombre: "", cat: "nutricion", unidad: "kg", cantidad: "", costoTotal: "", proveedor: "", metodo: "", vencimiento: "", yaEstaba: {}, fecha: today() };
  const [compraForm, setCompraForm] = useState(VACIA);
  // Lo que falta y lo que quedó guardado se dicen en la pantalla (antes eran ventanas del navegador).
  const [falta, setFalta] = useState("");
  const [listo, setListo] = useState("");

  // Registrar una compra: entra al inventario y genera un egreso
  const registrarCompra = () => {
    const cant = parseFloat(compraForm.cantidad) || 0;
    const costo = parseFloat(compraForm.costoTotal) || 0;
    setListo("");
    if (!compraForm.insumoId) { setFalta("Elige el insumo, o «Insumo nuevo» si no está en la lista."); return; }
    if (cant <= 0 || costo <= 0) { setFalta("Falta la cantidad o el costo total de la compra."); return; }
    // Si se quedó a deber, primero se sabe a quién: una compra fiada sin a quién no se puede cobrar ni pagar.
    if (compraForm.metodo === "credito" && !compraForm.proveedor.trim()) { setFalta("Falta el proveedor: es a quién se le debe."); return; }
    const nuevo = compraForm.insumoId === "__nuevo__", inv = nuevo ? null : data.inventario.find(i => i.id === compraForm.insumoId);
    if (nuevo) {
      if (!compraForm.nuevoNombre.trim()) { setFalta("Escribe el nombre del insumo nuevo."); return; }
      const rv = revisarArticulo({ nombre: compraForm.nuevoNombre, unidad: compraForm.unidad }, data.inventario); if (!rv.ok) { setFalta(rv.dice); return; }
    } else if (!inv) { setFalta("Elige el insumo, o «Insumo nuevo» si no está en la lista."); return; }
    const nombreInsumo = nuevo ? compraForm.nuevoNombre : inv.nombre, unidad = nuevo ? compraForm.unidad : inv.unidad || "";
    // Primero se arma el gasto (y su deuda) y se revisa. Hasta que está bien se mueve el almacén: antes la existencia subía y, si a la
    // compra fiada le faltaba algo, no quedaba ni el gasto ni la deuda (24 dic).
    const egresoId = `eg${unico()}`, gasto = opsDelGasto({
      id: egresoId, fecha: compraForm.fecha, concepto: `Compra de insumo: ${nombreInsumo}`,
      categoria: "insumos", destinoInsumo: "inventario", monto: costo, proveedor: compraForm.proveedor, ...(compraForm.metodo ? { metodo: compraForm.metodo } : {}),
      registradoPor: { rol: session.role, id: session.id, nombre: session.nombre },   // quien de verdad la registró (decía siempre «agrónomo»)
    }, { vencimiento: compraForm.vencimiento, yaEstaba: compraForm.yaEstaba, data, session });
    if (!gasto.ok) { setFalta(gasto.dice); return; }
    let insumoId = compraForm.insumoId, _evento = null;
    if (nuevo) insumoId = add("inventario", { nombre: compraForm.nuevoNombre, cat: compraForm.cat, unidad: compraForm.unidad, existencia: cant, costo_unit: costo / cant, minimo: 0, emoji: "🧪" }).id;
    // La compra entra como movimiento, con su cantidad y su precio. El promedio se calcula de ahí.
    else _evento = setInv(inv.id, cant, null, { fecha: compraForm.fecha || today(), concepto: "Compra", costoUnit: cant > 0 ? costo / cant : null });
    aplicarOps({ add, upd }, gasto.ops);
    // Registro de entrada de inventario.
    // `yaEsEgreso` es lo que evita que la compra cuente DOS veces: aqui arriba
    // ya se escribio el egreso con este mismo importe, y los totales sumaban
    // los dos renglones. Cada saco costaba el doble en el reporte.
    add("entradas_inv", {
      fecha: compraForm.fecha, insumoId, cantidad: cant, costo_total: costo,
      proveedor: compraForm.proveedor, factura: "", yaEsEgreso: true, egresoId, nombre: nombreInsumo, unidad, ...(_evento ? { _evento } : {}),
    });
    setCompraForm(VACIA);
    setFalta(""); setListo(`Compra registrada: ${fmtN(cant)} ${unidad} de ${nombreInsumo} por ${fmt(costo)}. Entró al inventario${gasto.dice}; su costo contará cuando se use.`);
  };
  // El mismo importe ya capturado en esos días por otro lado (un gasto, una compra del personal, una entrada): se avisa.
  const repetida = posibleDuplicado({ fecha: compraForm.fecha, monto: compraForm.costoTotal }, { compras: data.compras || [], egresos: data.egresos || [], entradas_inv: data.entradas_inv || [], cajachica: data.cajachica || [] });

  return (
    <div>
      <div className="top-bar">
        <button className="btn-ghost" onClick={onClose}>‹</button>
        <h2>Registrar compra de insumo</h2>
      </div>
      <div className="section-pad">
        {listo && <div className="card" role="status" style={{ borderColor: "var(--green)" }}><div className="text-sm">{listo}</div></div>}
        <div className="card ab captura">
          <div className="card-title">Compra ya realizada</div>
          <div className="text-xs text-muted mb-3">Registra aquí un insumo que YA compraste. Entra al inventario; el dinero sale ese día en el flujo (o cuando se abone, si fue fiado), y su costo llega a los resultados cuando se usa. Si lo que quieres es <b>pedir</b> una compra para que la cotice finanzas, usa "Solicitar compra".</div>
          <div className="form-group"><label className="form-label">Insumo</label>
            <select className="inp" value={compraForm.insumoId} onChange={e => setCompraForm(f => ({ ...f, insumoId: e.target.value }))}>
              <option value="">Seleccionar...</option>
              {data.inventario.map(i => <option key={i.id} value={i.id}>{i.emoji} {i.nombre} ({fmtN(i.existencia)} {i.unidad})</option>)}
              <option value="__nuevo__">Insumo nuevo (no está en la lista)</option>
            </select>
          </div>
          {compraForm.insumoId === "__nuevo__" && (
            <>
              <div className="form-group"><label className="form-label">Nombre del nuevo insumo</label><input className="inp" value={compraForm.nuevoNombre} onChange={e => setCompraForm(f => ({ ...f, nuevoNombre: e.target.value }))} /></div>
              <div className="inp-row">
                <div className="form-group" style={{ flex: 1 }}><label className="form-label">Categoría</label>
                  <select className="inp" value={compraForm.cat} onChange={e => setCompraForm(f => ({ ...f, cat: e.target.value }))}>
                    {["nutricion", "semilla", "agroquimico", "combustible", "herramienta", "otro"].map(c => <option key={c} value={c}>{({nutricion:"Nutrición / Bioestimulación",semilla:"Semilla",agroquimico:"Agroquímico",combustible:"Combustible",herramienta:"Herramienta",otro:"Otro"})[c]}</option>)}
                  </select>
                </div>
                <div className="form-group" style={{ flex: 1 }}><label className="form-label">Unidad</label>
                  <select className="inp" value={compraForm.unidad} onChange={e => setCompraForm(f => ({ ...f, unidad: e.target.value }))}>
                    {["kg", "L", "ton", "saco", "pieza", "caja"].map(u => <option key={u}>{u}</option>)}
                  </select>
                </div>
              </div>
            </>
          )}
          <div className="inp-row">
            <div className="form-group" style={{ flex: 1 }}><label className="form-label">Cantidad</label><input type="number" className="inp" value={compraForm.cantidad} onChange={e => setCompraForm(f => ({ ...f, cantidad: e.target.value }))} /></div>
            <div className="form-group" style={{ flex: 1 }}><label className="form-label">Costo total ($)</label><input type="number" className="inp" value={compraForm.costoTotal} onChange={e => setCompraForm(f => ({ ...f, costoTotal: e.target.value }))} /></div>
          </div>
          <div className="form-group"><label className="form-label">Proveedor</label><input className="inp" value={compraForm.proveedor} onChange={e => setCompraForm(f => ({ ...f, proveedor: e.target.value }))} /></div>
          <div className="form-group"><label className="form-label">Fecha</label><input type="date" className="inp" value={compraForm.fecha} onChange={e => setCompraForm(f => ({ ...f, fecha: e.target.value }))} max={today()} /></div>
          {puedeFiado(session) && <div className="form-group"><label className="form-label" htmlFor="ci-met">¿Cómo se pagó?</label><select id="ci-met" className="inp" value={compraForm.metodo} onChange={e => setCompraForm(f => ({ ...f, metodo: e.target.value }))}><option value="">Ya se pagó</option>{OpcionFiado({ session })}</select></div>}
          <SiEsFiado metodo={compraForm.metodo} vencimiento={compraForm.vencimiento} desde={compraForm.fecha} falta={!compraForm.proveedor.trim()} onVencimiento={v => setCompraForm(f => ({ ...f, vencimiento: v }))} data={data} gastos={[{ ...compraForm, monto: compraForm.costoTotal }]} yaEstaba={compraForm.yaEstaba} onYaEstaba={v => setCompraForm(f => ({ ...f, yaEstaba: v }))} />
          {repetida.length > 0 && <div className="text-xs" style={{ color: "var(--gold)", marginBottom: 8 }}>Ojo: ya hay algo capturado por ese mismo importe en esos días ({repetida.slice(0, 3).map(x => `${x.donde} del ${fechaDicha(x.fecha)}${x.que ? `: ${x.que}` : ""}`).join("; ")}). Si es lo mismo, no lo registres otra vez: se contaría dos veces.</div>}
          <div className="captura-pie">{falta && <div className="text-sm" role="alert" style={{ color: "var(--red)", marginBottom: 8 }}>{falta}</div>}
            <button className="btn btn-accent" onClick={registrarCompra}>Registrar compra</button></div>
        </div>
      </div>
    </div>
  );
}

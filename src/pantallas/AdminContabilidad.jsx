// La pantalla «AdminContabilidad» y lo que sólo ella usa. Salió de App.jsx TAL CUAL (etapa 3 de docs/PARTIR-APP.md): se baja hasta
// que se abre (src/perezosa.jsx). Lo que comparte con otras pantallas lo trae de ../piezas.jsx.
import { avisar } from "../avisar.js";
import { unico } from "../calculos.js";
import { quizaRepetidos, marcarDistintos } from "../repetidos.js";
import { useState, useRef, useEffect } from "react";
import { estadoDeCompra, posibleDuplicado, esParaAlmacen } from "../compras.js";
import { resultadoPorCultivo } from "../ciclos.js";
import { costoDelAjoPorCiclo, MOMENTOS as MOMENTOS_AJO } from "../cicloAgricola.js";
import { NOMBRE_DE_FLUJO, DESTINOS_DE_INSUMO, insumosPorClasificar, comprasQuizaDobles } from "../resultado.js";
import { pendientesDeCaja } from "../caja.js";
import { Ic } from "../icons.jsx";
import { fmt, fmtN, sumarDinero, saldoCredito, vivos, delRancho } from "../calculos";
import { rotuloDeParcela } from "../facilidad.js";
import { resultadoDe, flujoDe, MESES, today, estiloCancelado, SelloCancelado, BotonCancelar, reporteCosechaParcela, Foto, RecepcionDeCompras } from "../piezas.jsx";

// Saldo pendiente de un crédito (monto menos todos los abonos)
const NOMBRE_MES = k => {
  const [y, m] = k.split("-");
  return `${MESES[parseInt(m) - 1]} ${y}`;
};

/* ════════════ ADMIN — CONTABILIDAD ════════════ */
function AdminContabilidad({ data, add, upd, del, cancelar, reactivar, setInv, onNav, session = {} }) {
  const [tab, setTab] = useState("flujo");
  const [showForm, setShowForm] = useState(null); // "ingreso" | "egreso" | null
  // Lo que se abre con «+ Movimiento» nace debajo de las pestañas (y de la ayuda, la primera vez): se trae a la vista,
  // para no tener que deslizar a buscarlo (14 dic; lo midió el recorrido de facilidad).
  const anclaDelForm = useRef(null);
  useEffect(() => { if (showForm) anclaDelForm.current?.scrollIntoView?.({ block: "start" }); }, [showForm]);
  const FORM_ING = { fecha: today(), concepto: "", categoria: "venta_cosecha", parcelaId: "", cultivo: "", monto: 0, cantidad: 0, unidad: "ton", cliente: "", metodo: "transferencia", costoVenta: 0, conceptoCostoVenta: "" };
  const FORM_EG = { fecha: today(), concepto: "", categoria: "servicios", parcelaId: "", monto: 0, proveedor: "", metodo: "transferencia", ticket: null };
  const [ingForm, setIngForm] = useState(FORM_ING);
  const [egForm, setEgForm] = useState(FORM_EG);
  const egFileRef = useRef(null);
  // Lo que falta y lo que quedó guardado se dicen en la pantalla (antes: una ventana del navegador, o nada).
  const [falta, setFalta] = useState("");
  const [guardado, setGuardado] = useState("");
  // «Guardado» es un aviso de paso: se quita solo a los pocos segundos (el registro ya está en su pestaña).
  useEffect(() => { if (!guardado) return; const t = setTimeout(() => setGuardado(""), 8000); return () => clearTimeout(t); }, [guardado]);

  const catIngreso = [["venta_cosecha", "Venta de cosecha"], ["venta_subproducto", "Subproducto"], ["apoyo", "Apoyo/subsidio"], ["otro", "Otro ingreso"]];
  const catEgreso = [["servicios", "Servicios (luz, agua)"], ["maquinaria", "Renta de maquinaria"], ["mano_obra", "Mano de obra externa"], ["transporte", "Transporte/flete"], ["insumos", "Insumos (fertilizante, agroquímico, combustible…)"], ["administrativo", "Administrativo"], ["financiero", "Financiero/intereses"], ["otro", "Otro gasto"]];

  // Totales globales
  const resultado = resultadoDe(data);
  const totalIngresos = resultado.ingresos, totalEgresos = resultado.egresos, utilidadNeta = resultado.utilidad;
  const efectivo = flujoDe(data), flujo = efectivo.meses;
  // Deuda con proveedores y acreedores
  const deudaTotal = vivos(data.creditos).reduce((s, cr) => s + saldoCredito(cr).saldo, 0);

  const handleTicket = e => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => setEgForm(f => ({ ...f, ticket: ev.target.result }));
    reader.readAsDataURL(file);
  };

  const guardarIngreso = () => {
    if (!ingForm.concepto || !ingForm.monto) { setFalta("Falta el concepto o el monto."); return; }
    const p = data.parcelas.find(x => x.id === ingForm.parcelaId);
    const cant = parseFloat(ingForm.cantidad) || 0;
    const costoVenta = parseFloat(ingForm.costoVenta) || 0;
    const montoBruto = parseFloat(ingForm.monto) || 0;
    add("ingresos", {
      ...ingForm, id: `ing${unico()}`,
      monto: montoBruto - costoVenta, // monto neto: lo que de verdad entra
      montoBruto, costoVenta, conceptoCostoVenta: ingForm.conceptoCostoVenta || "",
      cantidad: cant, cultivo: p?.cultivo || ingForm.cultivo,
      // Si la venta es de cosecha y tiene parcela, vincular la cantidad al inventario de cosecha
      cosechaCantidad: (ingForm.categoria === "venta_cosecha" && ingForm.parcelaId) ? cant : 0,
    });
    setFalta(""); setGuardado(`Ingreso guardado: ${ingForm.concepto}, ${fmt(montoBruto - costoVenta)}.`);
    setIngForm(FORM_ING); setShowForm(null);
  };
  const guardarEgreso = () => {
    if (!egForm.concepto || !egForm.monto) { setFalta("Falta el concepto o el monto."); return; }
    add("egresos", { ...egForm, id: `eg${unico()}`, monto: parseFloat(egForm.monto) || 0, parcelaId: egForm.parcelaId || null, vehiculoId: egForm.parcelaId ? null : egForm.vehiculoId || null });
    setFalta(""); setGuardado(`Gasto guardado: ${egForm.concepto}, ${fmt(parseFloat(egForm.monto) || 0)}${egForm.ticket ? ", con su comprobante" : ""}.`);
    setEgForm(FORM_EG); setShowForm(null);
  };
  // Disponible de cosecha de la parcela elegida en el form de ingreso
  const dispVenta = ingForm.parcelaId ? reporteCosechaParcela(data, ingForm.parcelaId) : null;

  return (
    <div>
      <div className="top-bar">
        <h2>Ingresos y gastos</h2>
        <button className="btn btn-accent btn-sm" onClick={() => { setShowForm(showForm ? null : "menu"); setFalta(""); setGuardado(""); }}>{showForm ? "✕" : "+ Movimiento"}</button>
      </div>
      <div className="tabs-pill">
        {[["flujo", "Flujo de efectivo"], ["resultados", "Resultados"], ["ingresos", "Ingresos"], ["egresos", "Egresos"], ["compras", "Compras"]].map(([v, lb]) => (
          <button key={v} className={`tab-pill${tab === v ? " active" : ""}`} onClick={() => setTab(v)}>{lb}</button>
        ))}
      </div>

      {guardado && !showForm && <div className="section-pad" style={{ paddingBottom: 0 }}><div className="card" role="status" style={{ borderColor: "var(--green)", marginBottom: 0 }}><div className="text-sm">{guardado}</div></div></div>}
      <div ref={anclaDelForm} className="ancla-de-forma" />
      {showForm === "menu" && (
        <div className="section-pad">
          <div className="option-grid">
            <div className="option-card" onClick={() => setShowForm("ingreso")}>
              <span className="oc-icon"><Ic e="📈" /></span><span className="oc-label">Registrar Ingreso</span><span className="oc-sub">Ventas, apoyos</span>
            </div>
            <div className="option-card" onClick={() => setShowForm("egreso")}>
              <span className="oc-icon"><Ic e="📉" /></span><span className="oc-label">Registrar Egreso</span><span className="oc-sub">Gastos, servicios</span>
            </div>
          </div>
        </div>
      )}

      {showForm === "ingreso" && (
        <div className="section-pad">
          <div className="card ab">
            <div className="card-title">Nuevo Ingreso</div>
            <div className="form-group"><label className="form-label">Concepto</label><input className="inp" placeholder="Ej: Venta de maíz grano" value={ingForm.concepto} onChange={e => setIngForm(f => ({ ...f, concepto: e.target.value }))} /></div>
            <div className="form-group"><label className="form-label">Categoría</label>
              <select className="inp" value={ingForm.categoria} onChange={e => setIngForm(f => ({ ...f, categoria: e.target.value }))}>
                {catIngreso.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </div>
            <div className="form-group"><label className="form-label">Parcela de origen (opcional)</label>
              <select className="inp" value={ingForm.parcelaId} onChange={e => setIngForm(f => ({ ...f, parcelaId: e.target.value }))}>
                <option value="">Sin asignar a parcela</option>
                {data.parcelas.map(p => <option key={p.id} value={p.id}>{rotuloDeParcela(p, data.ranchos)}</option>)}
              </select>
            </div>
            {ingForm.categoria === "venta_cosecha" && dispVenta && dispVenta.total > 0 && (
              <div className="alert alert-blue mb-3">
                <span className="alert-icon"><Ic e="🌾" /></span>
                <div className="alert-body">
                  <div className="alert-title">Cosecha de {dispVenta.p?.nombre}</div>
                  <div className="alert-desc">Cosechado: {fmtN(dispVenta.total)} {dispVenta.unidad} · Vendido: {fmtN(dispVenta.vendido)} · Disponible: {fmtN(dispVenta.disponible)} {dispVenta.unidad}</div>
                </div>
              </div>
            )}
            <div className="inp-row">
              <div className="form-group" style={{ flex: 1 }}><label className="form-label">Cantidad{ingForm.categoria === "venta_cosecha" && ingForm.parcelaId ? " vendida" : ""}</label><input type="number" className="inp" value={ingForm.cantidad || ""} onChange={e => setIngForm(f => ({ ...f, cantidad: e.target.value }))} /></div>
              <div className="form-group" style={{ flex: "0 0 100px" }}><label className="form-label">Unidad</label><input className="inp" value={dispVenta && dispVenta.total > 0 ? dispVenta.unidad : ingForm.unidad} onChange={e => setIngForm(f => ({ ...f, unidad: e.target.value }))} /></div>
            </div>
            <div className="form-group"><label className="form-label">Monto total de la venta ($)</label><input type="number" className="inp" value={ingForm.monto || ""} onChange={e => setIngForm(f => ({ ...f, monto: e.target.value }))} /></div>
            <div className="card" style={{ background: "rgba(74,159,212,.05)", border: "1px solid rgba(74,159,212,.2)", padding: 14, marginBottom: 14 }}>
              <div className="text-sm font-bold mb-2"><Ic e="🚚" /> Costos de venta (opcional)</div>
              <div className="text-xs text-muted mb-3">Flete, seguro de transporte, comisiones, maniobras. Se restan del ingreso para reflejar lo que de verdad entra.</div>
              <div className="form-group"><label className="form-label">Concepto del costo</label><input className="inp" placeholder="Ej: Flete a central de abastos" value={ingForm.conceptoCostoVenta} onChange={e => setIngForm(f => ({ ...f, conceptoCostoVenta: e.target.value }))} /></div>
              <div className="form-group" style={{ marginBottom: 0 }}><label className="form-label">Monto del costo de venta ($)</label><input type="number" className="inp" placeholder="0" value={ingForm.costoVenta || ""} onChange={e => setIngForm(f => ({ ...f, costoVenta: e.target.value }))} /></div>
              {parseFloat(ingForm.costoVenta) > 0 && parseFloat(ingForm.monto) > 0 && (
                <div className="text-xs mt-2" style={{ color: "var(--accent)", fontWeight: 700 }}>
                  Ingreso neto: {fmt((parseFloat(ingForm.monto) || 0) - (parseFloat(ingForm.costoVenta) || 0))}
                </div>
              )}
            </div>
            <div className="form-group"><label className="form-label">Cliente</label><input className="inp" value={ingForm.cliente} onChange={e => setIngForm(f => ({ ...f, cliente: e.target.value }))} /></div>
            <div className="form-group"><label className="form-label">Fecha</label><input type="date" className="inp" value={ingForm.fecha} onChange={e => setIngForm(f => ({ ...f, fecha: e.target.value }))} /></div>
            <div className="form-group"><label className="form-label">Método de pago</label>
              <select className="inp" value={ingForm.metodo} onChange={e => setIngForm(f => ({ ...f, metodo: e.target.value }))}>
                <option value="transferencia">Transferencia</option><option value="efectivo">Efectivo</option><option value="cheque">Cheque</option>
              </select>
            </div>
            {falta && <div className="text-sm" role="alert" style={{ color: "var(--red)", marginBottom: 8 }}>{falta}</div>}
            <button className="btn btn-accent" onClick={guardarIngreso}>Guardar Ingreso</button>
          </div>
        </div>
      )}

      {showForm === "egreso" && (
        <div className="section-pad">
          <div className="card ab captura">
            {/* El comprobante va ARRIBA: abajo quedaba tapado por el botón de guardar, que va fijo, y nada decía que estaba ahí. */}
            <div className="flex-b" style={{ gap: 8, marginBottom: 10 }}><div className="card-title" style={{ margin: 0 }}>Nuevo Egreso</div>
              <button className="btn btn-outline btn-sm" style={{ flex: "0 0 auto" }} aria-label={egForm.ticket ? "Cambiar el comprobante" : "Adjuntar el comprobante"} onClick={() => egFileRef.current?.click()}><Ic e="📷" /> {egForm.ticket ? "Cambiar comprobante" : "Comprobante"}</button></div>
            <div className="form-group"><label className="form-label">Concepto</label><input className="inp" placeholder="Ej: Pago de electricidad" value={egForm.concepto} onChange={e => setEgForm(f => ({ ...f, concepto: e.target.value }))} /></div>
            <div className="inp-row"><div className="form-group" style={{ flex: 1, minWidth: 0 }}><label className="form-label">Monto ($)</label><input type="number" className="inp" value={egForm.monto || ""} onChange={e => setEgForm(f => ({ ...f, monto: e.target.value }))} /></div><div className="form-group" style={{ flex: 1, minWidth: 0 }}><label className="form-label">Fecha</label><input type="date" className="inp" value={egForm.fecha} onChange={e => setEgForm(f => ({ ...f, fecha: e.target.value }))} /></div></div>
            {(() => { const d = posibleDuplicado({ fecha: egForm.fecha, monto: egForm.monto }, { compras: data.compras || [], egresos: data.egresos || [], entradas_inv: data.entradas_inv || [] }); return d.length ? <div className="text-xs" style={{ color: "var(--gold)", marginBottom: 8 }}>Ojo: ya hay algo capturado por ese mismo importe en esos días ({d.slice(0, 3).map(x => `${x.donde} del ${x.fecha}${x.que ? `: ${x.que}` : ""}`).join("; ")}). Si es lo mismo, no lo captures otra vez: se contaría dos veces.</div> : null; })()}
            <div className="form-group"><label className="form-label">Categoría</label>
              <select className="inp" value={egForm.categoria} onChange={e => setEgForm(f => ({ ...f, categoria: e.target.value }))}>
                {catEgreso.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
              {egForm.categoria === "mano_obra" && <div className="text-xs" style={{ color: "var(--gold)", marginTop: 4 }}>Ojo: el pago a un trabajador o a una cuadrilla que ya está registrada en la app NO se captura aquí. Su costo ya cuenta por el trabajo registrado, y el dinero se anota en Pagos al personal; capturarlo también como gasto lo cuenta dos veces. Aquí va sólo la mano de obra de alguien de fuera que no está en la app (un contratista, un maquilador).</div>}
            </div>
            {egForm.categoria === "insumos" && !egForm.parcelaId && !egForm.vehiculoId && <div className="form-group"><label className="form-label">¿Qué pasó con ese insumo?</label>
              <select className="inp" aria-label="Qué pasó con ese insumo" value={egForm.destinoInsumo || ""} onChange={e => setEgForm(f => ({ ...f, destinoInsumo: e.target.value }))}>
                <option value="">Todavía no sé (queda por clasificar)</option>{Object.entries(DESTINOS_DE_INSUMO).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
              <div className="text-xs text-muted" style={{ marginTop: 4 }}>Comprar un insumo no siempre es meterlo al almacén. Si entró al almacén se cuenta cuando se use (y hay que darle entrada ahí); si se usó directo, es costo ya. Si fue para una parcela o una máquina, escógela abajo.</div>
            </div>}
            <div className="form-group"><label className="form-label">Parcela / cultivo afectado (opcional)</label>
              <select className="inp" value={egForm.parcelaId} onChange={e => setEgForm(f => ({ ...f, parcelaId: e.target.value }))}>
                <option value="">Gasto general del rancho</option>
                {data.parcelas.map(p => <option key={p.id} value={p.id}>{rotuloDeParcela(p, data.ranchos)}</option>)}
              </select>
            </div>
            {(data.maquinaria || []).length > 0 && !egForm.parcelaId && (
              <div className="form-group"><label className="form-label" htmlFor="eg-veh">¿Fue para un vehículo o una máquina? (opcional)</label>
                <select id="eg-veh" className="inp" value={egForm.vehiculoId || ""} onChange={e => setEgForm(f => ({ ...f, vehiculoId: e.target.value }))}>
                  <option value="">No</option>
                  {(data.maquinaria || []).map(m => <option key={m.id} value={m.id}>{m.nombre}</option>)}
                </select>
                <div className="text-xs text-muted mt-1">Sólo lo que se pagó directo para él: taller, refacción, diésel en la gasolinera. Lo que entra al almacén se le carga cuando se usa, no aquí.</div>
              </div>
            )}
            <div className="inp-row"><div className="form-group" style={{ flex: 1, minWidth: 0 }}><label className="form-label">Proveedor</label><input className="inp" value={egForm.proveedor} onChange={e => setEgForm(f => ({ ...f, proveedor: e.target.value }))} /></div><div className="form-group" style={{ flex: 1, minWidth: 0 }}><label className="form-label">Método de pago</label>
              <select className="inp" value={egForm.metodo} onChange={e => setEgForm(f => ({ ...f, metodo: e.target.value }))}>
                <option value="transferencia">Transferencia</option><option value="efectivo">Efectivo</option><option value="cheque">Cheque</option>
              </select>
            </div></div>
            <input ref={egFileRef} type="file" accept="image/*" style={{ display: "none" }} onChange={handleTicket} />
            {egForm.ticket && <div style={{ marginBottom: 12 }}><Foto src={egForm.ticket} alt="comprobante" className="parcela-foto" /></div>}
            {/* El aviso va pegado arriba del botón, en el pie fijo: suelto en la forma podía quedar fuera de la pantalla. */}
            <div className="captura-pie">{falta && <div className="text-sm" role="alert" style={{ color: "var(--red)", marginBottom: 8 }}>{falta}</div>}
              <button className="btn btn-accent" onClick={guardarEgreso}>Guardar Egreso</button></div>
          </div>
        </div>
      )}

      <div className="section-pad">
        {tab === "flujo" && (
          <>
            <div className="stat-row">
              <div className="stat-card"><div className="stat-label">Dinero que entró</div><div className="stat-val" style={{ fontSize: 17, color: "var(--safe)" }}>{fmt(efectivo.ingresos)}</div></div>
              <div className="stat-card"><div className="stat-label">Dinero que salió</div><div className="stat-val" style={{ fontSize: 17, color: "var(--red)" }}>{fmt(efectivo.egresos)}</div></div>
            </div>
            <div className="stat-row">
              <div className="stat-card wide">
                <div className="stat-label">Flujo neto acumulado</div>
                <div className="stat-val" style={{ fontSize: 26, color: efectivo.neto >= 0 ? "var(--safe)" : "var(--red)" }}>{fmt(efectivo.neto)}</div>
                <div className="stat-sub">Es dinero que se movió, no utilidad: la utilidad está en «Resultados» ({fmt(utilidadNeta)}).</div>
              </div>
            </div>
            <div className="card">
              <div className="card-title">Estado de flujo de efectivo por mes</div>
              {flujo.length === 0 && <div className="text-muted text-sm">Sin movimientos registrados</div>}
              {flujo.map(m => (
                <div key={m.mes} style={{ borderBottom: "1px solid var(--border)", paddingBottom: 12, marginBottom: 12 }}>
                  <div className="flex-b mb-2">
                    <span className="font-bold text-sm">{NOMBRE_MES(m.mes)}</span>
                    <span className="font-bold" style={{ color: m.neto >= 0 ? "var(--safe)" : "var(--red)", fontFamily: "'Plus Jakarta Sans',sans-serif" }}>{fmt(m.neto)}</span>
                  </div>
                  <div className="flex-b text-xs" style={{ marginBottom: 4 }}>
                    <span className="text-muted">↑ Ingresos</span><span style={{ color: "var(--safe)" }}>{fmt(m.ingresos)}</span>
                  </div>
                  <div className="flex-b text-xs" style={{ marginBottom: 6 }}>
                    <span className="text-muted">↓ Egresos</span><span style={{ color: "var(--red)" }}>{fmt(m.egresos)}</span>
                  </div>
                  <div className="text-xs text-muted" style={{ marginBottom: 4 }}>{Object.entries(m.detalle).map(([k, v]) => `${NOMBRE_DE_FLUJO[k] || k} ${fmt(v)}`).join(" · ")}</div>
                  <div className="text-xs text-muted">Saldo acumulado: <span className="font-bold" style={{ color: m.acumulado >= 0 ? "var(--safe)" : "var(--red)" }}>{fmt(m.acumulado)}</span></div>
                </div>
              ))}
            </div>
            <div className="card" style={{ cursor: "pointer", borderColor: deudaTotal > 0 ? "var(--gold)" : "var(--border)" }} onClick={() => onNav && onNav("proveedores")}>
              <div className="flex-b">
                <div>
                  <div className="font-syne font-bold" style={{ fontSize: 15 }}><Ic e="🏦" /> Proveedores y acreedores</div>
                  <div className="text-xs text-muted" style={{ marginTop: 3 }}>Créditos, abonos y pagos en especie</div>
                </div>
                <div style={{ textAlign: "right" }}>
                  <div className="text-xs text-muted">Deuda total</div>
                  <div className="font-syne font-bold" style={{ fontSize: 16, color: deudaTotal > 0 ? "var(--gold)" : "var(--safe)" }}>{fmt(deudaTotal)}</div>
                </div>
              </div>
              <div className="text-xs text-accent" style={{ marginTop: 8, fontWeight: 700 }}>Administrar proveedores ›</div>
            </div>
            <div className="card" style={{ background: "rgba(74,159,212,.04)", border: "1px solid rgba(74,159,212,.15)" }}>
              <div className="text-xs text-muted">El flujo cuenta el dinero el día que se mueve: ingresos y gastos capturados, compras, créditos y sus abonos, y lo del personal el día que se le paga (Pagos al personal), no el día que trabajó. Un préstamo entregado es dinero que salió aunque no sea gasto. El trabajo que todavía no se paga no aparece aquí: está en Pagos al personal como pendiente.{efectivo.ventasSinDinero > 0 ? ` Hay ${fmt(efectivo.ventasSinDinero)} de ventas cobradas en especie o a cuenta de una deuda: son venta, pero no son dinero que entró, y no están en este flujo.` : ""}</div>
            </div>
          </>
        )}

        {tab === "resultados" && (
          <>
            <div className="card">
              <div className="card-title">Estado de resultados — General</div>
              <div className="flex-b" style={{ padding: "6px 0" }}><span className="text-sm">Ingresos totales</span><span className="text-sm font-bold" style={{ color: "var(--safe)" }}>{fmt(totalIngresos)}</span></div>
              <div className="divider" style={{ margin: "8px 0" }} />
              <div className="text-xs font-bold" style={{ marginTop: 6 }}>Costos de producción</div>
              {resultado.produccion.filter(l => l.monto !== 0).map(l => <div key={l.clave} className="flex-b" style={{ padding: "4px 0" }}><span className="text-sm text-muted">{l.nombre}{l.nota ? <div className="text-xs">{l.nota}</div> : null}</span><span className="text-sm">{fmt(l.monto)}</span></div>)}
              <div className="flex-b" style={{ padding: "4px 0" }}><span className="text-sm">Suma de costos de producción</span><span className="text-sm font-bold">{fmt(resultado.costos)}</span></div>
              <div className="text-xs font-bold" style={{ marginTop: 6 }}>Gastos generales</div>
              {resultado.generales.filter(l => l.monto !== 0).map(l => <div key={l.clave} className="flex-b" style={{ padding: "4px 0" }}><span className="text-sm text-muted">{l.nombre}{l.nota ? <div className="text-xs">{l.nota}</div> : null}</span><span className="text-sm">{fmt(l.monto)}</span></div>)}
              <div className="flex-b" style={{ padding: "4px 0" }}><span className="text-sm">Suma de gastos generales</span><span className="text-sm font-bold">{fmt(resultado.gastos)}</span></div>
              <div className="divider" style={{ margin: "8px 0" }} />
              <div className="flex-b" style={{ padding: "4px 0" }}><span className="text-sm font-bold">Costos y gastos totales</span><span className="text-sm font-bold" style={{ color: "var(--red)" }}>{fmt(totalEgresos)}</span></div>
              <div className="flex-b" style={{ padding: "10px 0 2px", borderTop: "2px solid var(--accent)", marginTop: 6 }}>
                <span className="font-bold font-syne">Utilidad neta</span>
                <span className="font-bold font-syne" style={{ fontSize: 18, color: utilidadNeta >= 0 ? "var(--safe)" : "var(--red)" }}>{fmt(utilidadNeta)}</span>
              </div>
            </div>
            <div className="card">
              <div className="card-title">Inventario del almacén</div>
              <div className="text-xs text-muted" style={{ marginBottom: 8 }}>Comprar no es gastar: lo comprado está aquí hasta que se usa, y entonces pasa a los costos de arriba. Utilidad, inventario y flujo de efectivo son tres cifras distintas.</div>
              <div className="flex-b" style={{ padding: "4px 0" }}><span className="text-sm text-muted">Lo que hay hoy, a su costo promedio</span><span className="text-sm font-bold">{fmt(resultado.inventario.valor)}</span></div>
              <div className="flex-b" style={{ padding: "4px 0" }}><span className="text-sm text-muted">Comprado para el almacén (ya salió del flujo, no es gasto)</span><span className="text-sm">{fmt(resultado.inventario.comprado)}</span></div>
              {(() => { const q = comprasQuizaDobles({ egresos: data.egresos || [], entradas_inv: data.entradas_inv || [] }); return q.length > 0 && <div className="text-xs" style={{ color: "var(--gold)", padding: "4px 0" }}>{q.length} entrada(s) del almacén coinciden en importe y fecha con un gasto ya capturado: puede ser la misma compra contada dos veces. Se revisa en Inventario → Entradas.{onNav && <> <button className="btn btn-outline btn-sm" onClick={() => onNav("inventario")}>Ir a Inventario</button></>}</div>; })()}
              {resultado.inventario.porValuar > 0 && <div className="flex-b" style={{ padding: "4px 0" }}><span className="text-sm" style={{ color: "var(--gold)" }}>Compras del personal pendientes de recibir o de valuar<div className="text-xs">todavía no son gasto ni inventario: falta confirmar que llegaron o su precio</div></span><span className="text-sm">{fmt(resultado.inventario.porValuar)}</span></div>}
              {resultado.inventario.sinValor.length > 0 && <div className="text-xs" style={{ color: "var(--gold)", marginTop: 4 }}>Hay {resultado.inventario.sinValor.length} artículo(s) con existencia y sin precio ({resultado.inventario.sinValor.slice(0, 4).map(x => `${fmtN(x.cantidad)} ${x.unidad || ""} de ${x.articulo}`).join(", ")}). No valen cero: no se sabe cuánto valen, y no están en la cifra de arriba.</div>}
            </div>
            {insumosPorClasificar(data.egresos).length > 0 && <div className="card" style={{ borderColor: "var(--gold)" }}>
              <div className="flex-b"><span className="card-title" style={{ marginBottom: 0 }}>Insumos por clasificar</span><b>{fmt(resultado.porClasificar.monto)}</b></div>
              <div className="text-xs text-muted" style={{ margin: "4px 0 8px" }}>Estos gastos dicen «insumos» y nadie ha dicho qué pasó con ellos. No se supone que entraron al almacén: mientras tanto no cuentan como gasto ni como inventario (en el flujo sí, porque el dinero ya salió). Di qué fue cada uno.</div>
              {insumosPorClasificar(data.egresos).slice(0, 30).map(e => <div key={e.id} style={{ borderTop: "1px solid var(--border-soft)", padding: "6px 0" }}>
                <div className="text-sm">{e.concepto || "Gasto de insumos"} · <b>{fmt(e.monto)}</b><div className="text-xs text-muted">{e.fecha}{e.proveedor ? ` · ${e.proveedor}` : ""}{e.registradoPor?.nombre ? ` · lo capturó ${e.registradoPor.nombre}` : ""}</div></div>
                <select className="inp" aria-label={`Qué fue ${e.concepto || "este gasto"}`} value="" onChange={ev => ev.target.value && upd("egresos", { ...e, destinoInsumo: ev.target.value, clasificadoPor: { id: session.id, nombre: session.nombre || "", fecha: today() } })}>
                  <option value="">¿Qué pasó con esto?</option>{Object.entries(DESTINOS_DE_INSUMO).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
              </div>)}
              <div className="text-xs text-muted" style={{ marginTop: 6 }}>Si entró al almacén, además hay que darle entrada ahí (con su cantidad) para que la existencia y el costo promedio lo sepan. Si fue para una parcela o un vehículo en particular, corrígelo en el gasto.</div>
            </div>}
            {(() => { const p = pendientesDeCaja(data.cajachica || [], { egresos: data.egresos || [], eventos: data.eventos || [] }); return (p.porClasificar.length + p.porLigar.length) > 0 && <div className="card" style={{ borderColor: "var(--gold)" }}>
              <div className="card-title">Caja chica por resolver</div>
              {p.porClasificar.length > 0 && <div className="flex-b" style={{ padding: "4px 0" }}><span className="text-sm">Salidas que nadie ha dicho qué fueron ({p.porClasificar.length})<div className="text-xs text-muted">ya están en el flujo de efectivo (el dinero salió); no están en estos resultados hasta que se clasifiquen</div></span><b>{fmt(p.montoPorClasificar)}</b></div>}
              {p.porLigar.length > 0 && <div className="flex-b" style={{ padding: "4px 0" }}><span className="text-sm">Préstamos o pagos que salieron de la caja, sin ligar a su registro ({p.porLigar.length})<div className="text-xs text-muted">no son gasto; si el préstamo o el pago ya está registrado y no se ligan, el flujo los cuenta dos veces</div></span><b>{fmt(p.montoPorLigar)}</b></div>}
              <div className="text-xs text-muted" style={{ marginTop: 6 }}>Se resuelven en la pantalla Caja chica.</div>
            </div>; })()}
            {(() => { const rep = quizaRepetidos(data); return rep.length > 0 && <div className="card" style={{ borderColor: "var(--gold)" }}>
              <div className="card-title">Capturas que parecen repetidas ({rep.length})</div>
              <div className="text-xs text-muted" style={{ marginBottom: 6 }}>Coinciden en fecha, importe o cantidad y concepto. Puede ser el mismo hecho capturado en dos teléfonos, o dos hechos iguales: la app no lo sabe y no quita nada sola. Si sobra uno, se cancela en su pantalla; si son dos de verdad, dilo y el aviso se va.</div>
              {rep.map(g => <div key={g.llave} style={{ padding: "6px 0", borderTop: "1px solid var(--border)" }}>
                <div className="flex-b" style={{ gap: 8 }}><span className="text-sm"><b>{g.nombre}</b> · {g.dice} · {g.fecha}{g.importe > 0 ? ` · ${fmt(g.importe)}` : ""}</span><span className="text-sm" style={{ flex: "0 0 auto" }}>{g.registros.length} veces</span></div>
                <div className="text-xs text-muted">Capturó: {g.registros.map(r => r.quien || "sin nombre").join(" · ")}. Se revisa en {g.donde}.</div>
                {(session.role === "admin" || session.role === "finanzas") && <button className="btn btn-outline btn-sm" style={{ marginTop: 4 }} aria-label={`Son distintos: ${g.dice}`} onClick={() => marcarDistintos(g, data[g.coleccion] || [], { id: session.id, nombre: session.nombre || "" }, today()).forEach(r => upd(g.coleccion, r))}>Son distintos</button>}
              </div>)}
            </div>; })()}
            {(data.calculosQueNoCuadran || []).length > 0 && <div className="card" style={{ borderColor: "var(--gold)" }}>
              <div className="card-title">Importes que se volvieron a calcular ({data.calculosQueNoCuadran.length})</div>
              <div className="text-xs text-muted" style={{ marginBottom: 6 }}>Lo que la pantalla guardó no coincide con lo que se capturó (tarifa, personas, unidades, horas, el costo de cada insumo). Las cuentas usan lo capturado; lo que guardó la pantalla se conserva y se enseña aquí. Casi siempre es un error de la app que ya se corrigió.</div>
              {data.calculosQueNoCuadran.slice(0, 30).map(r => <div key={r.id} style={{ padding: "6px 0", borderTop: "1px solid var(--border)" }}>
                <div className="text-sm"><b>{r.tipo || "Actividad"}</b> · {r.fecha}{r.parcelaId ? ` · ${(data.parcelas || []).find(x => x.id === r.parcelaId)?.nombre || "parcela"}` : ""}</div>
                {r.difiere.map(d => <div key={d.campo} className="text-xs text-muted">{({ costoMO: "Mano de obra", costoMaq: "Máquina", costoInsumos: "Insumos", costoTotal: "Total" })[d.campo]}: la pantalla guardó {fmt(d.guardado)}; con lo capturado da <b>{fmt(d.calculado)}</b> ({d.con})</div>)}
              </div>)}
            </div>}
            <div className="card">
              <div className="card-title">Resultado por cultivo</div>
              {(() => { const g = sumarDinero((data.actividadesContables || data.actividades || []).filter(a => a.esBodega && a.cultivoBodega === "__general__").map(a => (a.costoMO || 0) + (a.costoMaq || 0) + (a.costoInsumos || 0))); return g > 0 ? <div className="text-xs text-muted" style={{ marginBottom: 8 }}>Los trabajos generales de bodega ({fmt(g)}) no se reparten entre los cultivos: son gasto general y salen aparte en el cierre de mes.</div> : null; })()}
              {(() => {
                // El cultivo de cada trabajo, gasto e ingreso sale del ciclo que tenía la parcela ESE DÍA (src/ciclos.js),
                // no de la etiqueta de la parcela. Una parcela sin ningún ciclo registrado usa su cultivo anotado, y se dice.
                const conCiclo = new Set((data.siembras || []).map(x => x.parcelaId));
                const fijas = (data.parcelas || []).filter(p => !conCiclo.has(p.id) && p.cultivo);
                const ciclos = [...(data.siembras || []), ...fijas.map(p => ({ id: `_fijo_${p.id}`, parcelaId: p.id, cultivoNombre: p.cultivo, fechaSiembra: "0000-01-01" }))];
                const acts = data.actividadesContables || data.actividades || [];
                const R = resultadoPorCultivo([
                  ...acts.map(a => ({ tipo: "costo", monto: (a.costoMO || 0) + (a.costoMaq || 0) + (a.costoInsumos || 0), fecha: a.fecha, parcelaId: a.esBodega ? null : a.parcelaId, siembraId: a.siembraId, bodegaDe: a.esBodega && a.cultivoBodega && a.cultivoBodega !== "__general__" ? a.cultivoBodega : null, general: !!a.esBodega && a.cultivoBodega === "__general__" })).filter(x => x.parcelaId || x.bodegaDe),
                  ...delRancho(data.egresos).filter(e => e.parcelaId).map(e => ({ tipo: "costo", monto: e.monto, fecha: e.fecha, parcelaId: e.parcelaId })),
                  ...(data.compras || []).filter(c => c.estado === "aprobada" && c.parcelaId).map(c => ({ tipo: "costo", monto: c.monto, fecha: c.fecha, parcelaId: c.parcelaId })),
                  ...delRancho(data.ingresos).filter(g => g.parcelaId).map(g => ({ tipo: "ingreso", monto: g.monto, fecha: g.fecha, parcelaId: g.parcelaId })),
                ], ciclos);
                const nombreP = (id) => (data.parcelas || []).find(p => p.id === id)?.nombre || "una parcela";
                return (<>
                  {R.cultivos.length === 0 && <div className="text-sm text-muted">Todavía no hay costos ni ingresos de parcelas con cultivo.</div>}
                  {R.cultivos.map(r => (
                    <div key={r.cultivo} className="list-item">
                      <div className="li-body">
                        <div className="li-title">{r.cultivo}</div>
                        <div className="li-sub">Ingresos {fmt(r.ingresos)} · Costos {fmt(r.costo)}{r.enBodega ? ` (en bodega ${fmt(r.enBodega)})` : ""}</div>
                      </div>
                      <div className="li-right">
                        <div className="li-val" style={{ color: r.utilidad >= 0 ? "var(--safe)" : "var(--red)" }}>{fmt(r.utilidad)}</div>
                        <div className="li-val-sub">utilidad</div>
                      </div>
                    </div>))}
                  {(R.sinCiclo.costo !== 0 || R.sinCiclo.ingresos !== 0) && <div className="text-xs" style={{ color: "var(--gold)", marginTop: 8 }}><b>Sin ciclo: {fmt(R.sinCiclo.costo)} de costos{R.sinCiclo.ingresos ? ` y ${fmt(R.sinCiclo.ingresos)} de ingresos` : ""}</b> que no se le cargaron a ningún cultivo, porque en esas fechas la parcela no tenía ciclo registrado: {R.sinCiclo.parcelas.map(x => `${nombreP(x.parcelaId)} (${x.desde}${x.hasta !== x.desde ? ` a ${x.hasta}` : ""}, ${fmt(x.monto)})`).join("; ")}. Se arregla registrando el ciclo en Temporadas; no se reparte solo.</div>}
                  {fijas.length > 0 && <div className="text-xs text-muted" style={{ marginTop: 6 }}>{fijas.length === 1 ? "Una parcela no tiene" : `${fijas.length} parcelas no tienen`} ningún ciclo registrado ({fijas.slice(0, 6).map(p => p.nombre).join(", ")}): se usa el cultivo anotado en la parcela para todas sus fechas. Si cambió de cultivo, hay que registrar sus ciclos.</div>}
                  <div className="text-xs text-muted" style={{ marginTop: 6 }}>El cultivo de cada trabajo sale del ciclo que tenía la parcela ese día. Lo que cae en dos ciclos a la vez se reparte entre ellos; nunca se cuenta dos veces.</div>
                </>);
              })()}
            </div>
            {/* El ajo por su ciclo de agosto a julio (Luis, 17 dic): cosecha y postcosecha van al ciclo que se cosechó;
                la preparación de semilla, al que empieza. Sólo agrupa lo que ya se cuenta (src/cicloAgricola.js). */}
            {(() => {
              const ciclosAjo = costoDelAjoPorCiclo(data.actividadesContables || data.actividades || [], { siembras: data.siembras || [], parcelas: data.parcelas || [] });
              if (!ciclosAjo.length) return null;
              return (
                <div className="card" aria-label="El ajo por ciclo">
                  <div className="card-title">El ajo por ciclo (agosto a julio)</div>
                  {ciclosAjo.map(c => (
                    <div key={c.fin} className="parcela-renglon">
                      <div className="flex-b"><span className="font-bold">{c.nombre}</span><span className="font-bold">{fmt(c.total)}</span></div>
                      <div className="text-xs text-muted">{Object.entries(MOMENTOS_AJO).filter(([k]) => c.momentos[k]).map(([k, n]) => `${n} ${fmt(c.momentos[k])}`).join(" · ")}</div>
                      <div className="text-xs text-muted">Mano de obra {fmt(c.manoDeObra)} · insumos {fmt(c.insumos)} · maquinaria {fmt(c.maquinaria)}{c.enBodega ? ` · en bodega ${fmt(c.enBodega)}` : ""}{c.deRaya ? ` · de la raya ${fmt(c.deRaya)}` : ""}</div>
                      {c.porDecir.length > 0 && <div className="text-xs" style={{ color: "var(--gold)", marginTop: 2 }}>Por decir si son cosecha, postcosecha o preparación (por ahora van por su fecha): {c.porDecir.slice(0, 6).map(p => `${p.actividad} ${fmt(p.total)}`).join(" · ")}{c.porDecir.length > 6 ? ` y ${c.porDecir.length - 6} más` : ""}</div>}
                    </div>
                  ))}
                  <div className="text-xs text-muted" style={{ marginTop: 8 }}>Cada ciclo va de agosto a julio. La cosecha y la postcosecha (limpiar, por ejemplo) van al ciclo que se cosechó aunque se hagan en agosto; desgranar es preparación de semilla y va al ciclo que empieza. Es otra forma de agrupar lo mismo: no cambia ningún importe.</div>
                </div>
              );
            })()}
          </>
        )}

        {tab === "ingresos" && (
          <>
            {(data.ingresos || []).length === 0 && <div className="text-muted text-sm" style={{ textAlign: "center", padding: "32px 0" }}>Sin ingresos registrados. Usa "+ Movimiento".</div>}
            {[...(data.ingresos || [])].sort((a, b) => b.fecha.localeCompare(a.fecha)).map(g => {
              const p = data.parcelas.find(x => x.id === g.parcelaId);
              return (
                <div key={g.id} className="list-item">
                  <div className="li-icon" style={{ background: "rgba(132,192,1,.12)" }}><Ic e="📈" /></div>
                  <div className="li-body">
                    <div className="li-title" style={estiloCancelado(g)}>{g.concepto}</div>
                    <div className="li-sub" style={estiloCancelado(g)}>{g.fecha} · {g.cliente || "—"}{p ? ` · ${p.nombre}` : ""}</div>
                    {g.cantidad > 0 && <div className="li-sub" style={estiloCancelado(g)}>{fmtN(g.cantidad)} {g.unidad}</div>}
                    <SelloCancelado registro={g} seccion="ingresos" reactivar={reactivar} />
                  </div>
                  <div className="li-right">
                    <div className="li-val" style={{ color: "var(--safe)", ...estiloCancelado(g) }}>{fmt(g.monto)}</div>
                    <BotonCancelar seccion="ingresos" registro={g} etiqueta={`el ingreso "${g.concepto}" de ${fmt(g.monto)}`} cancelar={cancelar} />
                  </div>
                </div>
              );
            })}
          </>
        )}

        {tab === "egresos" && (
          <>
            {(data.egresos || []).length === 0 && <div className="text-muted text-sm" style={{ textAlign: "center", padding: "32px 0" }}>Sin egresos registrados. Usa "+ Movimiento".</div>}
            {[...(data.egresos || [])].sort((a, b) => b.fecha.localeCompare(a.fecha)).map(e => {
              const p = data.parcelas.find(x => x.id === e.parcelaId);
              return (
                <div key={e.id} className="card" style={{ padding: 14 }}>
                  <div className="flex-b">
                    <div style={{ flex: 1 }}>
                      <div className="font-bold text-sm" style={estiloCancelado(e)}>{e.concepto}</div>
                      <div className="text-xs text-muted" style={{ marginTop: 2, ...estiloCancelado(e) }}>{e.fecha} · {e.proveedor || "—"} · {p ? p.nombre : "General"}</div>
                      <SelloCancelado registro={e} seccion="egresos" reactivar={reactivar} />
                    </div>
                    <div style={{ textAlign: "right" }}>
                      <div className="li-val text-red" style={estiloCancelado(e)}>{fmt(e.monto)}</div>
                      <BotonCancelar seccion="egresos" registro={e} etiqueta={`el egreso "${e.concepto}" de ${fmt(e.monto)}`} cancelar={cancelar} />
                    </div>
                  </div>
                  {e.ticket && <Foto src={e.ticket} alt="comprobante" style={{ width: "100%", borderRadius: 10, marginTop: 10, maxHeight: 200, objectFit: "cover" }} />}
                </div>
              );
            })}
          </>
        )}

        {tab === "compras" && (
          <>
            <div className="text-xs text-muted mb-3" style={{ paddingLeft: 4 }}>Compras registradas por los trabajadores a nombre del rancho</div>
            <RecepcionDeCompras data={data} add={add} session={session} />
            {(data.compras || []).length === 0 && <div className="text-muted text-sm" style={{ textAlign: "center", padding: "32px 0" }}>Sin compras registradas</div>}
            {[...(data.compras || [])].sort((a, b) => b.fecha.localeCompare(a.fecha)).map(c => {
              const trab = data.trabajadores.find(t => t.id === c.trabajadorId)?.nombre || data.cuadrillas.find(q => q.id === c.trabajadorId)?.nombre || "—";
              return (
                <div key={c.id} className="card" style={{ padding: 14 }}>
                  <div className="flex-b mb-2">
                    <div style={{ flex: 1 }}>
                      <div className="font-bold text-sm">{c.descripcion}</div>
                      <div className="text-xs text-muted" style={{ marginTop: 2 }}>{c.fecha} · {trab} · {c.proveedor || "—"}</div>
                    </div>
                    <div className="li-val text-red">{fmt(c.monto)}</div>
                  </div>
                  {c.items && c.items.length > 0 && (
                    <div className="text-xs text-muted" style={{ marginBottom: 8 }}>
                      {c.items.map((it, i) => `${it.nombre} (${it.cantidad})`).join(" · ")}
                    </div>
                  )}
                  {c.ticket && <Foto src={c.ticket} alt="ticket" style={{ width: "100%", borderRadius: 10, marginBottom: 8, maxHeight: 200, objectFit: "cover" }} />}
                  {c.estado === "aprobada" && esParaAlmacen(c) && (() => { const e = estadoDeCompra(c, data.almacen?.recibidas || []); return <div className="text-xs" style={{ marginBottom: 8, color: e.estado === "completa" ? "var(--safe)" : "var(--gold)" }}>{e.estado === "por_recibir" ? "Falta confirmar que la mercancía llegó al almacén." : e.estado === "por_valuar" ? `Recibida. Pendiente de valoración: falta el precio de ${e.sinValuar} artículo(s).` : `Recibida y valuada: ${fmt(e.inventario)} al inventario${e.gasto ? ` y ${fmt(e.gasto)} de gasto (lo que no era mercancía)` : ""}.`}</div>; })()}
                  {c.estado === "pendiente" && (() => { const d = posibleDuplicado({ id: c.id, fecha: c.fecha, monto: c.monto }, { compras: data.compras || [], egresos: data.egresos || [], entradas_inv: data.entradas_inv || [] }); return d.length ? <div className="text-xs" style={{ color: "var(--gold)", marginBottom: 8 }}>Ojo antes de aprobar: ya hay algo por ese mismo importe en esos días ({d.slice(0, 3).map(x => `${x.donde} del ${x.fecha}${x.que ? `: ${x.que}` : ""}`).join("; ")}). Si es la misma compra, recházala: se contaría dos veces.</div> : null; })()}
                  {c.estado === "pendiente" ? (
                    <div className="gap-row">
                      <button className="btn btn-accent btn-sm" style={{ flex: 1 }} onClick={() => {
                        // Aprobar es sólo decir que el gasto es bueno. Lo que es para el almacén entra cuando alguien confirma que llegó
                        // (abajo, «Recibir en el almacén»): así no entra dos veces ni entra con un costo inventado.
                        upd("compras", { ...c, estado: "aprobada", revisadoPor: { id: session.id, nombre: session.nombre, rol: session.role }, revisadoEn: new Date().toISOString() });
                      }}>✓ Aprobar</button>
                      <button className="btn btn-danger btn-sm" style={{ flex: 1 }} onClick={() => {
                        // Rechazar el gasto de alguien que ya pagó de su bolsa: se dice por qué (y queda quién y cuándo).
                        const motivo = window.prompt(`¿Por qué se rechaza la compra «${c.descripcion}» de ${trab}?`);
                        if (motivo == null) return;
                        if (!motivo.trim()) { avisar("Para rechazar una compra hay que decir por qué."); return; }
                        upd("compras", { ...c, estado: "rechazada", motivoRechazo: motivo.trim(), revisadoPor: { id: session.id, nombre: session.nombre, rol: session.role }, revisadoEn: new Date().toISOString() });
                      }}>✕ Rechazar</button>
                    </div>
                  ) : (
                    <span className={`badge badge-${c.estado === "aprobada" ? "green" : "red"}`}>{c.estado === "aprobada" ? "✓ Aprobada" : "✕ Rechazada"}{c.revisadoPor?.nombre ? ` · ${c.revisadoPor.nombre}` : ""}{c.motivoRechazo ? ` — ${c.motivoRechazo}` : ""}</span>
                  )}
                </div>
              );
            })}
          </>
        )}
      </div>
    </div>
  );
}

export default AdminContabilidad;

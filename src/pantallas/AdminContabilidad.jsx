// La pantalla «AdminContabilidad» y lo que sólo ella usa. Salió de App.jsx TAL CUAL (etapa 3 de docs/PARTIR-APP.md): se baja hasta
// que se abre (src/perezosa.jsx). Lo que comparte con otras pantallas lo trae de ../piezas.jsx.
import { avisar, pedirTexto } from "../avisar.js";
import { unico, fechaDicha, enPlural } from "../calculos.js";
import { cultivoDeLaCosecha } from "../ciclos.js";
import { quizaRepetidos, marcarDistintos } from "../repetidos.js";
import { useState, useRef, useEffect, useMemo } from "react";
import { estadoDeCompra, posibleDuplicado, esParaAlmacen } from "../compras.js";
import { DESTINOS_DE_INSUMO, insumosPorClasificar, comprasQuizaDobles } from "../resultado.js";
import { pendientesDeCaja } from "../caja.js";
import { gastoDeMaquina } from "../equipos.js";
import { CATEGORIAS_DE_INGRESO, CATEGORIAS_DE_EGRESO } from "../categoriasDeDinero.js";
import { Ic } from "../icons.jsx";
import { fmt, fmtN } from "../calculos";
import { loQueSeDebe, conQueSePaga } from "../deudas.js";
import { dichoDeSusNotas } from "../ivaDeFacturas.js";
import { rotuloDeParcela, enUso } from "../facilidad.js";
import { resultadoDe, flujoDe, today, estiloCancelado, SelloCancelado, BotonCancelar, reporteCosechaParcela, Foto, RecepcionDeCompras, CiclosDelRancho, useRenglonesConCiclo, YMas } from "../piezas.jsx";
import { quizaYaContado, ingresosQuizaDobles } from "../dineroMovido.js";
import { salidasDe } from "../salidas.js";
import { aplicarOps, opsDelGasto, OpcionFiado, SiEsFiado } from "../partes/deudas.jsx";
import { usePeriodoDeDinero, PeriodoDeDinero, FlujoDelRancho, EstadoDeResultados, LoQueEntroALaRaya, LoQueCuentaSinCapturar } from "../partes/dinero.jsx";

/* ════════════ ADMIN — CONTABILIDAD ════════════ */
function AdminContabilidad({ data, add, upd, del, cancelar, reactivar, setInv, onNav, onIr, session = {} }) {
  const [tab, setTab] = useState("flujo");
  // De qué ciclo es cada venta: lo mismo que dice la tarjeta de ciclos.
  const conCiclo = useRenglonesConCiclo(data), cicloDeVenta = useMemo(() => new Map(conCiclo.filter(r => r.tipo === "ingreso" && r.ciclo).map(r => [r.id, r.ciclo.nombre])), [conCiclo]);
  const [showForm, setShowForm] = useState(null); // "ingreso" | "egreso" | null
  // Lo que se abre con «+ Movimiento» nace debajo de las pestañas (y de la ayuda, la primera vez): se trae a la vista,
  // para no tener que deslizar a buscarlo (14 dic; lo midió el recorrido de facilidad).
  const anclaDelForm = useRef(null);
  useEffect(() => { if (showForm) anclaDelForm.current?.scrollIntoView?.({ block: "start" }); }, [showForm]);
  const FORM_ING = { fecha: today(), concepto: "", categoria: "venta_cosecha", parcelaId: "", cultivo: "", monto: 0, cantidad: 0, unidad: "ton", cliente: "", metodo: "transferencia", costoVenta: 0, conceptoCostoVenta: "" };
  const FORM_EG = { fecha: today(), concepto: "", categoria: "servicios", parcelaId: "", monto: 0, proveedor: "", metodo: "transferencia", vencimiento: "", ticket: null };
  const [ingForm, setIngForm] = useState(FORM_ING);
  const [egForm, setEgForm] = useState(FORM_EG);
  const egFileRef = useRef(null);
  // Lo que falta y lo que quedó guardado se dicen en la pantalla (antes: una ventana del navegador, o nada).
  const [falta, setFalta] = useState("");
  const [guardado, setGuardado] = useState("");
  // «Guardado» es un aviso de paso: se quita solo a los pocos segundos (el registro ya está en su pestaña).
  useEffect(() => { if (!guardado) return; const t = setTimeout(() => setGuardado(""), 8000); return () => clearTimeout(t); }, [guardado]);


  // Totales globales
  // De cuándo: el mismo periodo que se escogió en la utilidad del inicio (23 dic: antes siempre era «todo», y no cuadraba con
  // la cifra que se tocó). La cuenta sale de la lista única del dinero (src/dineroMovido.js).
  const [periodo, escogerPeriodo] = usePeriodoDeDinero();
  const resultado = useMemo(() => resultadoDe(data, periodo), [data, periodo.desde, periodo.hasta]);   // eslint-disable-line react-hooks/exhaustive-deps
  const efectivo = useMemo(() => flujoDe(data, periodo), [data, periodo.desde, periodo.hasta]);   // eslint-disable-line react-hooks/exhaustive-deps
  const enElPeriodo = (x) => (!periodo.desde || (x.fecha || "") >= periodo.desde) && (!periodo.hasta || (x.fecha || "") <= periodo.hasta);
  // Deuda con proveedores y acreedores
  const deuda = loQueSeDebe(data.creditos), deudaTotal = deuda.total;

  const handleTicket = e => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => setEgForm(f => ({ ...f, ticket: ev.target.result }));
    reader.readAsDataURL(file);
  };

  const guardarIngreso = () => {
    if (!ingForm.concepto || !ingForm.monto) { setFalta("Falta el concepto o el monto."); return; }
    if (!ingForm.fecha) { setFalta("Falta la fecha: sin ella no sale en ningún mes."); return; }
    const cant = parseFloat(ingForm.cantidad) || 0;
    const costoVenta = parseFloat(ingForm.costoVenta) || 0;
    const montoBruto = parseFloat(ingForm.monto) || 0;
    add("ingresos", {
      ...ingForm, id: `ing${unico()}`,
      monto: montoBruto - costoVenta, // monto neto: lo que de verdad entra
      montoBruto, costoVenta, conceptoCostoVenta: ingForm.conceptoCostoVenta || "",
      cantidad: cant, unidad: dispVenta?.total > 0 ? dispVenta.unidad : ingForm.unidad,   // la que se enseña: decía «kg» y se guardaba «ton» (24 dic)
      cultivo: ingForm.cultivo || cultivoDeLaCosecha(data, ingForm.parcelaId, ingForm.fecha),
      // Si la venta es de cosecha y tiene parcela, vincular la cantidad al inventario de cosecha
      cosechaCantidad: (ingForm.categoria === "venta_cosecha" && ingForm.parcelaId) ? cant : 0,
    });
    setFalta(""); setGuardado(`Ingreso guardado: ${ingForm.concepto}, ${fmt(montoBruto - costoVenta)}.`);
    setIngForm(FORM_ING); setShowForm(null);
  };
  const guardarEgreso = () => {
    if (!egForm.concepto || !egForm.monto) { setFalta("Falta el concepto o el monto."); return; }
    if (!egForm.fecha) { setFalta("Falta la fecha: sin ella no sale en ningún mes."); return; }
    const { vencimiento, yaEstaba, ...suyo } = egForm, r = opsDelGasto({ ...suyo, id: `eg${unico()}`, monto: parseFloat(egForm.monto) || 0, parcelaId: egForm.parcelaId || null, vehiculoId: egForm.parcelaId ? null : egForm.vehiculoId || null }, { vencimiento, yaEstaba, data, session });
    if (!r.ok) { setFalta(r.dice); return; }
    aplicarOps({ add, upd }, r.ops);
    setFalta(""); setGuardado(`Gasto guardado: ${egForm.concepto}, ${fmt(parseFloat(egForm.monto) || 0)}${egForm.ticket ? ", con su comprobante" : ""}${r.dice}.`);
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
                {CATEGORIAS_DE_INGRESO.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </div>
            <div className="form-group"><label className="form-label">Parcela de origen (opcional)</label>
              <select className="inp" value={ingForm.parcelaId} onChange={e => setIngForm(f => ({ ...f, parcelaId: e.target.value }))}>
                <option value="">Sin asignar a parcela</option>
                {enUso(data.parcelas).map(p => <option key={p.id} value={p.id}>{rotuloDeParcela(p, data.ranchos)}</option>)}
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
            {(() => { const d = quizaYaContado({ fecha: ingForm.fecha, monto: parseFloat(ingForm.monto) || 0 }, { salidas: salidasDe(data.eventos || []), bodega: data.conLaBodega, ingresos: data.ingresos || [] }); return d.length > 0 && <div className="text-xs" role="status" style={{ color: "var(--gold)", marginBottom: 8 }}>Ojo: ese importe ya está contado en {d.map(x => x.dice).join(" y en ")}. Si es el mismo dinero, no lo captures aquí: se contaría dos veces{d.some(x => x.de === "bascula") ? ". El cobro de una salida se registra en Salida por báscula" : ""}.</div>; })()}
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
            {(() => { const d = posibleDuplicado({ fecha: egForm.fecha, monto: egForm.monto }, { compras: data.compras || [], egresos: data.egresos || [], entradas_inv: data.entradas_inv || [], cajachica: data.cajachica || [] }); return d.length ? <div className="text-xs" style={{ color: "var(--gold)", marginBottom: 8 }}>Ojo: ya hay algo capturado por ese mismo importe en esos días ({d.slice(0, 3).map(x => `${x.donde} del ${fechaDicha(x.fecha)}${x.que ? `: ${x.que}` : ""}`).join("; ")}). Si es lo mismo, no lo captures otra vez: se contaría dos veces.</div> : null; })()}
            <div className="form-group"><label className="form-label">Categoría</label>
              <select className="inp" value={egForm.categoria} onChange={e => setEgForm(f => ({ ...f, categoria: e.target.value }))}>
                {CATEGORIAS_DE_EGRESO.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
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
                {enUso(data.parcelas).map(p => <option key={p.id} value={p.id}>{rotuloDeParcela(p, data.ranchos)}</option>)}
              </select>
            </div>
            {(data.maquinaria || []).length > 0 && !egForm.parcelaId && (
              <div className="form-group"><label className="form-label" htmlFor="eg-veh">¿Fue para un vehículo o una máquina? (opcional)</label>
                <select id="eg-veh" className="inp" value={egForm.vehiculoId || ""} onChange={e => setEgForm(f => ({ ...f, vehiculoId: e.target.value }))}>
                  <option value="">No</option>
                  {enUso(data.maquinaria).map(m => <option key={m.id} value={m.id}>{m.nombre}</option>)}
                </select>
                <div className="text-xs text-muted mt-1">Sólo lo que se pagó directo para él: taller, refacción, diésel en la gasolinera. Lo que entra al almacén se le carga cuando se usa, no aquí.</div>
              </div>
            )}
            <div className="inp-row"><div className="form-group" style={{ flex: 1, minWidth: 0 }}><label className="form-label">Proveedor</label><input className="inp" value={egForm.proveedor} onChange={e => setEgForm(f => ({ ...f, proveedor: e.target.value }))} /></div><div className="form-group" style={{ flex: 1, minWidth: 0 }}><label className="form-label">Método de pago</label>
              <select className="inp" value={egForm.metodo} onChange={e => setEgForm(f => ({ ...f, metodo: e.target.value }))}>
                <option value="transferencia">Transferencia</option><option value="efectivo">Efectivo</option><option value="cheque">Cheque</option>{OpcionFiado({ session })}
              </select>
            </div></div>
            <SiEsFiado metodo={egForm.metodo} vencimiento={egForm.vencimiento} desde={egForm.fecha} falta={!egForm.proveedor.trim()} onVencimiento={v => setEgForm(f => ({ ...f, vencimiento: v }))} data={data} gastos={[egForm]} yaEstaba={egForm.yaEstaba} onYaEstaba={v => setEgForm(f => ({ ...f, yaEstaba: v }))} />
            <input ref={egFileRef} type="file" accept="image/*" style={{ display: "none" }} onChange={handleTicket} />
            {egForm.ticket && <div style={{ marginBottom: 12 }}><Foto src={egForm.ticket} alt="comprobante" className="parcela-foto" /></div>}
            {/* El aviso va pegado arriba del botón, en el pie fijo: suelto en la forma podía quedar fuera de la pantalla. */}
            <div className="captura-pie">{falta && <div className="text-sm" role="alert" style={{ color: "var(--red)", marginBottom: 8 }}>{falta}</div>}
              <button className="btn btn-accent" onClick={guardarEgreso}>Guardar Egreso</button></div>
          </div>
        </div>
      )}

      <div className="section-pad">
        {["flujo", "resultados", "ingresos", "egresos"].includes(tab) && <PeriodoDeDinero periodo={periodo} escoger={escogerPeriodo} />}
        {tab === "flujo" && (
          <>
            <FlujoDelRancho data={data} flujo={efectivo} periodo={periodo} utilidad={resultado.utilidad} session={session} />
            <div className="card" style={{ cursor: "pointer", borderColor: deudaTotal > 0 ? "var(--gold)" : "var(--border)" }} onClick={() => onNav && onNav("proveedores")}>
              <div className="flex-b">
                <div>
                  <div className="font-syne font-bold" style={{ fontSize: 15 }}><Ic e="🏦" /> Proveedores y acreedores</div>
                  <div className="text-xs text-muted" style={{ marginTop: 3 }}>{conQueSePaga(deuda) || "Créditos, abonos y pagos en especie"}</div>
                </div>
                <div style={{ textAlign: "right" }}>
                  <div className="text-xs text-muted">Deuda total</div>
                  <div className="font-syne font-bold" style={{ fontSize: 16, color: deudaTotal > 0 ? "var(--gold)" : "var(--safe)" }}>{fmt(deudaTotal)}</div>
                </div>
              </div>
              <div className="text-xs text-accent" style={{ marginTop: 8, fontWeight: 700 }}>Administrar proveedores ›</div>
            </div>
            <div className="card" style={{ background: "rgba(74,159,212,.04)", border: "1px solid rgba(74,159,212,.15)" }}>
              <div className="text-xs text-muted">El flujo cuenta el dinero el día que se mueve: ventas y gastos, compras, créditos y sus abonos, lo que entregó la bodega, y la nómina el día que se paga —la raya en papel o Excel y lo de Pagos al personal—, no el día que se trabajó. Un préstamo entregado es dinero que salió aunque no sea gasto. El trabajo que todavía no se paga no aparece aquí: está en Pagos al personal como pendiente.</div>
            </div>
          </>
        )}

        {tab === "resultados" && (
          <>
            <EstadoDeResultados data={data} r={resultado} periodo={periodo} session={session} onIr={onIr} />
            <LoQueEntroALaRaya data={data} add={add} session={session} />
            <div className="card">
              <div className="card-title">Inventario del almacén</div>
              <div className="text-xs text-muted" style={{ marginBottom: 8 }}>Comprar no es gastar: lo comprado está aquí hasta que se usa, y entonces pasa a los costos de arriba. Utilidad, inventario y flujo de efectivo son tres cifras distintas.</div>
              <div className="flex-b" style={{ padding: "4px 0" }}><span className="text-sm text-muted">Lo que hay hoy, a su costo promedio</span><span className="text-sm font-bold">{fmt(resultado.inventario.valor)}</span></div>
              <div className="flex-b" style={{ padding: "4px 0" }}><span className="text-sm text-muted">Comprado para el almacén (ya salió del flujo, no es gasto)</span><span className="text-sm">{fmt(resultado.inventario.comprado)}</span></div>
              {(() => { const q = comprasQuizaDobles({ egresos: data.egresos || [], entradas_inv: data.entradas_inv || [] }); return q.length > 0 && <div className="text-xs" style={{ color: "var(--gold)", padding: "4px 0" }}>{q.length}{enPlural(" entrada(s) del almacén coincide(n) en importe y fecha con un gasto ya capturado: puede ser la misma compra contada dos veces. Se revisa en Inventario → Entradas.", q.length)}{onNav && <> <button className="btn btn-outline btn-sm" onClick={() => onNav("inventario")}>Ir a Inventario</button></>}</div>; })()}
              {resultado.inventario.porValuar > 0 && <div className="flex-b" style={{ padding: "4px 0" }}><span className="text-sm" style={{ color: "var(--gold)" }}>Compras del personal pendientes de recibir o de valuar<div className="text-xs">todavía no son gasto ni inventario: falta confirmar que llegaron o su precio</div></span><span className="text-sm">{fmt(resultado.inventario.porValuar)}</span></div>}
              {resultado.inventario.sinValor.length > 0 && <div className="text-xs" style={{ color: "var(--gold)", marginTop: 4 }}>Hay {resultado.inventario.sinValor.length}{enPlural(" artículo(s) con existencia y sin precio (", resultado.inventario.sinValor.length)}{resultado.inventario.sinValor.slice(0, 4).map(x => `${fmtN(x.cantidad)} ${x.unidad || ""} de ${x.articulo}`).join(", ")}). No valen cero: no se sabe cuánto valen, y no están en la cifra de arriba.</div>}
            </div>
            {insumosPorClasificar(data.egresos).length > 0 && <div className="card" style={{ borderColor: "var(--gold)" }}>
              <div className="flex-b"><span className="card-title" style={{ marginBottom: 0 }}>Insumos por clasificar</span><b>{fmt(resultado.porClasificar.monto)}</b></div>
              <div className="text-xs text-muted" style={{ margin: "4px 0 8px" }}>Estos gastos dicen «insumos» y nadie ha dicho qué pasó con ellos. No se supone que entraron al almacén: mientras tanto no cuentan como gasto ni como inventario (en el flujo sí, si el dinero ya salió). Di qué fue cada uno.</div>
              {insumosPorClasificar(data.egresos).slice(0, 30).map(e => <div key={e.id} style={{ borderTop: "1px solid var(--border-soft)", padding: "6px 0" }}>
                <div className="text-sm">{e.concepto || "Gasto de insumos"} · <b>{fmt(e.monto)}</b><div className="text-xs text-muted">{fechaDicha(e.fecha)}{e.proveedor ? ` · ${e.proveedor}` : ""}{e.registradoPor?.nombre ? ` · lo capturó ${e.registradoPor.nombre}` : ""}</div></div>
                <select className="inp" aria-label={`Qué fue ${e.concepto || "este gasto"}`} value="" onChange={ev => { const v = ev.target.value; if (!v) return; const clasificadoPor = { id: session.id, nombre: session.nombre || "", fecha: today() };
                  if (v.startsWith("m:")) { const g = gastoDeMaquina(e, (data.maquinaria || []).find(m => m.id === v.slice(2))); avisar(g.dice); if (g.ok) upd("egresos", { ...g.egreso, clasificadoPor }); return; }
                  upd("egresos", { ...e, destinoInsumo: v, clasificadoPor }); }}>
                  <option value="">¿Qué pasó con esto?</option>{Object.entries(DESTINOS_DE_INSUMO).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  {enUso(data.maquinaria).length > 0 && <optgroup label="Fue para una máquina o vehículo">{enUso(data.maquinaria).map(m => <option key={m.id} value={`m:${m.id}`}>{m.nombre}</option>)}</optgroup>}
                </select>
              </div>)}<YMas n={insumosPorClasificar(data.egresos).length} de={30} />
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
                <div className="flex-b" style={{ gap: 8 }}><span className="text-sm"><b>{g.nombre}</b> · {g.dice} · {fechaDicha(g.fecha)}{g.importe > 0 ? ` · ${fmt(g.importe)}` : ""}</span><span className="text-sm" style={{ flex: "0 0 auto" }}>{g.registros.length} veces</span></div>
                <div className="text-xs text-muted">Capturó: {g.registros.map(r => r.quien || "sin nombre").join(" · ")}. Se revisa en {g.donde}.</div>
                {(session.role === "admin" || session.role === "finanzas") && <button className="btn btn-outline btn-sm" style={{ marginTop: 4 }} aria-label={`Son distintos: ${g.dice}`} onClick={() => marcarDistintos(g, data[g.coleccion] || [], { id: session.id, nombre: session.nombre || "" }, today()).forEach(r => upd(g.coleccion, r))}>Son distintos</button>}
              </div>)}
            </div>; })()}
            {(data.calculosQueNoCuadran || []).length > 0 && <div className="card" style={{ borderColor: "var(--gold)" }}>
              <div className="card-title">Importes que se volvieron a calcular ({data.calculosQueNoCuadran.length})</div>
              <div className="text-xs text-muted" style={{ marginBottom: 6 }}>Lo que la pantalla guardó no coincide con lo que se capturó (tarifa, personas, unidades, horas, el costo de cada insumo). Las cuentas usan lo capturado; lo que guardó la pantalla se conserva y se enseña aquí. Casi siempre es un error de la app que ya se corrigió.</div>
              {data.calculosQueNoCuadran.slice(0, 30).map(r => <div key={r.id} style={{ padding: "6px 0", borderTop: "1px solid var(--border)" }}>
                <div className="text-sm"><b>{r.tipo || "Actividad"}</b> · {fechaDicha(r.fecha)}{r.parcelaId ? ` · ${(data.parcelas || []).find(x => x.id === r.parcelaId)?.nombre || "parcela"}` : ""}</div>
                {r.difiere.map(d => <div key={d.campo} className="text-xs text-muted">{({ costoMO: "Mano de obra", costoMaq: "Máquina", costoInsumos: "Insumos", costoTotal: "Total" })[d.campo]}: la pantalla guardó {fmt(d.guardado)}; con lo capturado da <b>{fmt(d.calculado)}</b> ({d.con})</div>)}
              </div>)}<YMas n={data.calculosQueNoCuadran.length} de={30} />
            </div>}
            {/* Los ciclos (Luis, 18 dic): cada costo e ingreso en su ciclo, de src/ciclosDelRancho.js. */}
            <CiclosDelRancho data={data} />
          </>
        )}

        {tab === "ingresos" && (
          <>
            <LoQueCuentaSinCapturar data={data} lado="ingresos" resultado={resultado} periodo={periodo} irA={onNav} />
            {(() => { const d = ingresosQuizaDobles({ ingresos: data.ingresos || [], salidas: salidasDe(data.eventos || []), bodega: data.conLaBodega }); return d.length > 0 && <div className="card" style={{ borderColor: "var(--gold)" }} aria-label="Ingresos que quizá se cuentan dos veces">
              <div className="card-title">Quizá se cuentan dos veces ({d.length})</div>
              <div className="text-xs text-muted" style={{ marginBottom: 6 }}>El importe y la fecha coinciden con algo que ya cuenta. Si es el mismo dinero, cancela el de aquí; si son dos ventas de verdad, déjalo.</div>
              {d.map(x => <div key={x.ingreso.id} className="text-sm" style={{ borderTop: "1px solid var(--border-soft)", padding: "4px 0" }}>{x.ingreso.concepto} · {fmt(x.ingreso.monto)} · {fechaDicha(x.ingreso.fecha)}<div className="text-xs text-muted">coincide con {x.con.map(c => c.dice).join(" y con ")}</div></div>)}
            </div>; })()}
            {(data.ingresos || []).filter(enElPeriodo).length === 0 && <div className="text-muted text-sm" style={{ textAlign: "center", padding: "32px 0" }}>Sin ingresos capturados a mano{periodo.desde ? " en ese periodo" : ""}. Usa "+ Movimiento".</div>}
            {[...(data.ingresos || [])].filter(enElPeriodo).sort((a, b) => b.fecha.localeCompare(a.fecha)).map(g => {
              const p = data.parcelas.find(x => x.id === g.parcelaId);
              return (
                <div key={g.id} className="list-item">
                  <div className="li-icon" style={{ background: "rgba(132,192,1,.12)" }}><Ic e="📈" /></div>
                  <div className="li-body">
                    <div className="li-title" style={estiloCancelado(g)}>{g.concepto}</div>
                    <div className="li-sub" style={estiloCancelado(g)}>{fechaDicha(g.fecha)} · {g.cliente || "—"}{p ? ` · ${p.nombre}` : ""}</div>
                    {cicloDeVenta.get(g.id) ? <div className="li-sub" style={estiloCancelado(g)}>Ciclo: {cicloDeVenta.get(g.id)}</div> : null}
                    {g.cantidad > 0 && <div className="li-sub" style={estiloCancelado(g)}>{fmtN(g.cantidad)} {g.unidad}</div>}
                    {(data.ivaRegresado || []).some(x => x.id === g.id) && <div className="li-sub">Es IVA que regresó: ese dinero entró y no es ingreso, porque no fue costo.</div>}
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
            <LoQueCuentaSinCapturar data={data} lado="egresos" resultado={resultado} periodo={periodo} irA={onNav} />
            {(data.egresos || []).filter(enElPeriodo).length === 0 && <div className="text-muted text-sm" style={{ textAlign: "center", padding: "32px 0" }}>Sin gastos capturados a mano{periodo.desde ? " en ese periodo" : ""}. Usa "+ Movimiento".</div>}
            {[...(data.egresos || [])].filter(enElPeriodo).sort((a, b) => b.fecha.localeCompare(a.fecha)).map(e => {
              const p = data.parcelas.find(x => x.id === e.parcelaId);
              return (
                <div key={e.id} className="card" style={{ padding: 14 }}>
                  <div className="flex-b">
                    <div style={{ flex: 1 }}>
                      <div className="font-bold text-sm" style={estiloCancelado(e)}>{e.concepto}</div>
                      <div className="text-xs text-muted" style={{ marginTop: 2, ...estiloCancelado(e) }}>{fechaDicha(e.fecha)} · {e.proveedor || "—"} · {p ? p.nombre : (data.maquinaria || []).find(m => m.id === e.vehiculoId)?.nombre || e.cultivo || "General"}</div>
                      {e.notas?.length > 0 && <div className="text-xs text-muted" style={estiloCancelado(e)}>La factura {dichoDeSusNotas(e.notas, e.totalFactura)}</div>}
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
                      <div className="text-xs text-muted" style={{ marginTop: 2 }}>{fechaDicha(c.fecha)} · {trab} · {c.proveedor || "—"}</div>
                    </div>
                    <div className="li-val text-red">{fmt(c.monto)}</div>
                  </div>
                  {c.items && c.items.length > 0 && (
                    <div className="text-xs text-muted" style={{ marginBottom: 8 }}>
                      {c.items.map((it, i) => `${it.nombre} (${it.cantidad})`).join(" · ")}
                    </div>
                  )}
                  {c.ticket && <Foto src={c.ticket} alt="ticket" style={{ width: "100%", borderRadius: 10, marginBottom: 8, maxHeight: 200, objectFit: "cover" }} />}
                  {c.estado === "aprobada" && esParaAlmacen(c) && (() => { const e = estadoDeCompra(c, data.almacen?.recibidas || []); return <div className="text-xs" style={{ marginBottom: 8, color: e.estado === "completa" ? "var(--safe)" : "var(--gold)" }}>{e.estado === "por_recibir" ? "Falta confirmar que la mercancía llegó al almacén." : e.estado === "por_valuar" ? enPlural(`Recibida. Pendiente de valoración: falta el precio de ${e.sinValuar} artículo(s).`) : `Recibida y valuada: ${fmt(e.inventario)} al inventario${e.gasto ? ` y ${fmt(e.gasto)} de gasto (lo que no era mercancía)` : ""}.`}</div>; })()}
                  {c.estado === "pendiente" && (() => { const d = posibleDuplicado({ id: c.id, fecha: c.fecha, monto: c.monto }, { compras: data.compras || [], egresos: data.egresos || [], entradas_inv: data.entradas_inv || [], cajachica: data.cajachica || [] }); return d.length ? <div className="text-xs" style={{ color: "var(--gold)", marginBottom: 8 }}>Ojo antes de aprobar: ya hay algo por ese mismo importe en esos días ({d.slice(0, 3).map(x => `${x.donde} del ${fechaDicha(x.fecha)}${x.que ? `: ${x.que}` : ""}`).join("; ")}). Si es la misma compra, recházala: se contaría dos veces.</div> : null; })()}
                  {c.estado === "pendiente" ? (
                    <div className="gap-row">
                      <button className="btn btn-accent btn-sm" style={{ flex: 1 }} onClick={() => {
                        // Aprobar es sólo decir que el gasto es bueno. Lo que es para el almacén entra cuando alguien confirma que llegó
                        // (abajo, «Recibir en el almacén»): así no entra dos veces ni entra con un costo inventado.
                        upd("compras", { ...c, estado: "aprobada", revisadoPor: { id: session.id, nombre: session.nombre, rol: session.role }, revisadoEn: new Date().toISOString() });
                      }}>✓ Aprobar</button>
                      <button className="btn btn-danger btn-sm" style={{ flex: 1 }} onClick={async () => {
                        // Rechazar el gasto de alguien que ya pagó de su bolsa: se dice por qué (y queda quién y cuándo).
                        const motivo = (await pedirTexto(`¿Por qué se rechaza la compra «${c.descripcion}» de ${trab}?`));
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

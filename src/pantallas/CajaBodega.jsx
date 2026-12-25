// LOS REPORTES DE CAJA DE LA BODEGA (src/reporteCaja.js). Se sube el PDF que manda el punto de venta; se lee en el
// teléfono (gratis, sin IA), se comprueba con su propia aritmética y queda el día con lo que decía. Sólo los totales: los
// nombres de clientes y proveedores del reporte NO se guardan.
import { porQue } from "../porQue.js";
import { useMemo, useState } from "react";
import { fmt, fechaDicha } from "../calculos.js";
import { today, quienDe } from "../piezas.jsx";
import { leerReporteDeCaja, nuevoCorte, cortesDe } from "../reporteCaja.js";
import { esDeBodega, catalogoDeBodega } from "../bodega.js";
import { Resumen } from "./PuntoDeVenta.jsx";

const nada = () => {};

function CajaBodega({ data, add, session, onClose }) {
  const cortes = useMemo(() => cortesDe(data.eventos || []), [data.eventos]);
  const [dice, setDice] = useState(""), [leyendo, setLeyendo] = useState(false);
  const veBodega = useMemo(() => (data.eventos || []).some(e => esDeBodega(e.tipo)), [data.eventos]);
  const puedeSubir = session?.role === "admin";   // Finanzas no crea eventos en la base (hoja 58): lo sube un administrador.
  const subir = async (file) => {
    if (!file) return; setLeyendo(true); setDice("");
    try {
      const { leerPdf } = await import("../pdf.js");
      const p = await leerPdf(file);
      if (!p.ok) { setDice(p.dice); setLeyendo(false); return; }
      const r = leerReporteDeCaja(p.renglones || []);
      if (!r.ok) { setDice(r.dice); setLeyendo(false); return; }
      const c = nuevoCorte({ reporte: r.reporte, quien: quienDe(session), cuando: new Date().toISOString(), fecha: today() });
      if (cortes.some(x => x.id === c.evento.id)) { setDice(`El reporte del ${fechaDicha(r.reporte.desde)} ya estaba.`); setLeyendo(false); return; }
      add("eventos", c.evento); setDice(`Listo: el reporte del ${fechaDicha(r.reporte.desde)}.`);
    } catch (e) { setDice(`No se pudo leer el PDF (${porQue(e)}).`); }
    setLeyendo(false);
  };
  return (<div>
    <div className="top-bar"><button className="btn-ghost" onClick={onClose} aria-label="Regresar">‹</button><h2>Caja de la bodega</h2></div>
    <div className="section-pad">
      {puedeSubir && <div className="card captura">
        <div className="text-sm" style={{ marginBottom: 6 }}>Sube el «Reporte de caja» que manda el punto de venta de la bodega (PDF). Se leen los totales y se revisa que cuadren entre sí; los nombres de clientes no se guardan.</div>
        <label className="btn btn-accent btn-sm"><input type="file" accept="application/pdf" aria-label="PDF del reporte de caja" style={{ display: "none" }} onChange={e => { const f = e.target.files?.[0]; e.target.value = ""; subir(f); }} />{leyendo ? "Leyendo…" : "Subir reporte"}</label>
        {dice && <div className="text-sm" role="status" style={{ marginTop: 6 }}>{dice}</div>}
      </div>}
      {/* CÓMO LE VA A LA BODEGA (23 dic). Dirección sí recibe lo de la bodega, pero esta pantalla sólo leía los PDF del programa
          anterior: con un año de ventas en la app decía «todavía no hay reportes de la bodega». Es el mismo Resumen del punto de venta, sin nada que capturar. */}
      {veBodega && <div className="pos"><Resumen eventos={data.eventos || []} catalogo={catalogoDeBodega(data.eventos || [])} hoy={today()} add={nada} sello={nada} session={session} ingresos={data.ingresosContables || data.ingresos} setHecho={nada} dice="" setDice={nada} cancelarHecho={nada} /></div>}
      {!veBodega && !cortes.length && <div className="text-sm text-muted" style={{ textAlign: "center", padding: "24px 0" }}>{["dueno", "admin"].includes(session?.role) ? "Todavía no hay nada registrado de la bodega." : "Lo que se vende en la bodega sólo lo ven la administración y Dirección: a tu perfil no le llega. Aquí salen los reportes de caja que suba la administración, y todavía no hay."}</div>}
      {veBodega && cortes.length > 0 && <h3 className="parte-titulo">Reportes de caja del programa anterior</h3>}
      {cortes.map(c => { const mal = c.cuentas.filter(x => !x.cuadra); return <div key={c.id} className="card" aria-label={`Corte del ${c.desde}`} style={{ borderColor: mal.length || c.cxc?.cuadra === false ? "var(--gold)" : undefined }}>
        <div className="flex-b"><b>{fechaDicha(c.desde)}{c.hasta !== c.desde ? ` a ${fechaDicha(c.hasta)}` : ""}</b><span className="text-sm">Ventas {fmt(c.ventasBrutas)}</span></div>
        <div className="text-xs text-muted">Efectivo {fmt(c.ventasEfectivo || 0)} · transferencia {fmt(c.ventasTransferencia || 0)} · crédito {fmt(c.creditoDetalle || 0)} · abonos {fmt((c.abonosEfectivo || 0) + (c.abonosTransferencia || 0))}{c.tickets ? ` · ${c.tickets} tickets` : ""}</div>
        <div className="text-xs text-muted">Por cobrar {fmt(c.cuentasPorCobrar || 0)} · se debe a proveedores {fmt(c.saldoProveedores || 0)} · caja contada {fmt(c.efectivoContado || 0)} (esperado {fmt(c.efectivoEsperado || 0)})</div>
        {mal.map((x, i) => <div key={i} className="text-sm" style={{ color: "var(--gold)", marginTop: 4 }}>No cuadra: {x.que}. El reporte dice {fmt(x.dice)} y con sus propias cifras da {fmt(x.esperado)} ({x.diferencia > 0 ? "+" : ""}{fmt(x.diferencia)}). {x.explica}</div>)}
        {c.cxc && !c.cxc.cuadra && <div className="text-sm" style={{ color: "var(--gold)", marginTop: 4 }}>Lo por cobrar no sigue del día anterior: con el crédito y los abonos de hoy daría {fmt(c.cxc.esperado)} y el reporte dice {fmt(c.cxc.dice)} ({c.cxc.diferencia > 0 ? "+" : ""}{fmt(c.cxc.diferencia)}).</div>}
        {!mal.length && (!c.cxc || c.cxc.cuadra) && <div className="text-xs" style={{ marginTop: 4 }}>Cuadra consigo mismo.</div>}
      </div>; })}
      {cortes.length > 0 && <div className="text-xs text-muted">Es lo que decía el reporte del sistema de la bodega. No crea ventas, cobros ni cuentas por cobrar en AgroGestión. Que algo no cuadre quiere decir que el sistema de la bodega no coincide consigo mismo, no que falte dinero.</div>}
    </div>
  </div>);
}
export default CajaBodega;

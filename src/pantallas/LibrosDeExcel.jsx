// Punto de venta → pestaña «Ticket» → «Los libros de Excel de cada mes» (Luis, 21 dic). Se escogen de un jalón los
// reportes mensuales que la bodega llevaba en Excel; se leen EN EL APARATO, se enseña qué trae cada mes y se guardan
// cuando la persona lo dice. Qué se lee y qué se guarda lo decide src/reporteMensualBodega.js. Sólo la administración.
import { useMemo, useState } from "react";
import { fmt } from "../calculos.js";
import { abrirArchivo } from "../importador.js";
import { leerReporteMensual, eventosDeLosMeses, mesesDeExcel } from "../reporteMensualBodega.js";
import { mesEnPalabras } from "../reportesPdf.js";

export default function LibrosDeExcel({ eventos, add, sello, setHecho }) {
  const [lecturas, setLecturas] = useState([]), [dice, setDice] = useState(""), [leyendo, setLeyendo] = useState(""), [verTodos, setVerTodos] = useState(false);
  const guardados = useMemo(() => mesesDeExcel(eventos), [eventos]);
  const plan = useMemo(() => (lecturas.length ? eventosDeLosMeses(lecturas, { ...sello(), eventos }) : null), [lecturas, eventos]); // eslint-disable-line react-hooks/exhaustive-deps
  const abrir = async (archivos) => {
    setDice(""); const l = [], noSon = [];
    for (const [i, f] of archivos.entries()) {
      setLeyendo(`Leyendo ${i + 1} de ${archivos.length}…`);
      try { const doc = await abrirArchivo(f), r = doc?.hojas ? leerReporteMensual(doc.hojas, { nombre: f.name }) : null; if (r) l.push(r); else noSon.push(f.name); }
      catch { noSon.push(f.name); }
      await new Promise(r => setTimeout(r, 0));
    }
    setLeyendo(""); setLecturas(l);
    if (noSon.length) setDice(`${noSon.length === 1 ? "Este archivo no es" : "Estos archivos no son"} un libro mensual de la bodega (con sus hojas por día, CONCENTRADO e INFORME DE VENTAS): ${noSon.join(", ")}.`);
  };
  const guardar = () => {
    if (!plan || !plan.eventos.length) return;
    for (const e of plan.eventos) add("eventos", e);
    setHecho(`Guardados ${plan.eventos.length} ${plan.eventos.length === 1 ? "mes" : "meses"} de los libros de Excel. Se ven en el calendario del Resumen y en el Reporte de la bodega; lo que la bodega le tomó al rancho y lo que le entregó también cuenta en Finanzas.`);
    setLecturas([]);
  };
  const mejor = new Map(); for (const l of lecturas) if (l.ok && (!mejor.has(l.mes) || l.hasta > mejor.get(l.mes).hasta)) mejor.set(l.mes, l);
  const unicas = [...mejor.values()].sort((a, b) => a.mes.localeCompare(b.mes));
  const porAnio = (lista) => { const m = new Map(); for (const x of lista) { const a = x.mes.slice(0, 4), y = m.get(a) || { anio: a, meses: 0, ventas: 0 }; y.meses++; y.ventas += x.total?.ventas || 0; m.set(a, y); } return [...m.values()]; };
  return (<div className="card" aria-label="Los libros de Excel de cada mes">
    <div className="card-title">Los libros de Excel de cada mes</div>
    <div className="text-sm text-muted">Los reportes mensuales que la bodega llevaba en Excel (uno por mes, con una hoja por día). Se pueden escoger todos de una vez. Se leen en este aparato; nada se guarda hasta que lo digas.</div>
    <label className="btn btn-sm" style={{ width: "auto", marginTop: 8 }}>{lecturas.length ? "Escoger otros" : "Escoger los libros"}
      <input type="file" multiple accept=".xlsx,.xls" aria-label="Libros de Excel de la bodega" style={{ display: "none" }} onChange={e => { const fs = [...(e.target.files || [])]; if (fs.length) abrir(fs); e.target.value = ""; }} /></label>
    {leyendo && <div className="text-sm" role="status" style={{ marginTop: 6 }}>{leyendo}</div>}
    {plan && <div aria-label="Lo que traen los libros" style={{ marginTop: 8 }}>
      {unicas.map(l => <div key={l.mes} style={{ padding: "5px 0", borderBottom: "1px solid var(--border)" }}>
        <div className="flex-b text-sm"><span><b>{mesEnPalabras(l.mes)}</b>{l.completo ? "" : ` · hasta el día ${Number(l.hasta.slice(8))}`}{plan.yaEstan.includes(l.mes) ? " · ya está" : plan.corregidos.includes(l.mes) ? " · ya estaba y aquí dice otra cosa: vale éste" : ""}</span><span>{fmt(l.total.ventas || 0)}</span></div>
        <div className="text-xs text-muted">{l.dias.filter(d => d.ventas > 0).length} días con venta · compras a proveedores {fmt(l.total.provCompra || 0)} · gastos {fmt(l.total.gastos || 0)} · sueldos {fmt(l.total.sueldos || 0)}</div>
        {l.avisos.map((a, i) => <div key={i} className="text-xs" role="note" style={{ color: "var(--gold)" }}>{a}</div>)}
      </div>)}
      {plan.malos.map((m, i) => <div key={i} className="text-xs" role="note" style={{ color: "var(--gold)", marginTop: 4 }}>{m.nombre}: {m.dice}</div>)}
      {plan.repetidos.length > 0 && <div className="text-xs text-muted" style={{ marginTop: 4 }}>{plan.repetidos.length === 1 ? "Un mes venía" : `${plan.repetidos.length} meses venían`} más de una vez: se toma una sola (la que llega más lejos).</div>}
      {porAnio(unicas).map(a => <div key={a.anio} className="flex-b text-sm" style={{ paddingTop: 6 }}><span>{a.anio}: {a.meses} {a.meses === 1 ? "mes" : "meses"}</span><b>{fmt(a.ventas)}</b></div>)}
      <div className="text-xs text-muted" style={{ marginTop: 6 }}>De cada mes se guarda lo de cada día (ventas, compras y abonos a proveedores, gastos, sueldos, lonches, lo del rancho y cómo se cobró), lo vendido por producto, los proveedores, el inventario final y su informe. Es historia: no crea ventas, compras, gastos ni deudas.</div>
      <button className="btn btn-accent" style={{ marginTop: 8 }} disabled={!plan.eventos.length} onClick={guardar}>{plan.eventos.length ? `Guardar ${plan.eventos.length} ${plan.eventos.length === 1 ? "mes" : "meses"}` : "Ya está todo guardado"}</button>
    </div>}
    {dice && <div className="text-sm" role="alert" style={{ color: "var(--red)", marginTop: 6 }}>{dice}</div>}
    {guardados.length > 0 && <div aria-label="Libros ya guardados" style={{ marginTop: 10 }}>
      <div className="text-sm" style={{ fontWeight: 700 }}>Ya guardados: {guardados.length} {guardados.length === 1 ? "mes" : "meses"}</div>
      {porAnio(guardados).map(a => <div key={a.anio} className="flex-b text-sm" style={{ padding: "3px 0" }}><span>{a.anio}: {a.meses} {a.meses === 1 ? "mes" : "meses"}</span><span>{fmt(a.ventas)}</span></div>)}
      <button className="btn btn-sm" style={{ width: "auto", marginTop: 4, minHeight: 40 }} onClick={() => setVerTodos(!verTodos)}>{verTodos ? "Esconder" : "Ver"} mes por mes</button>
      {verTodos && guardados.map(m => <div key={m.mes} className="flex-b text-sm" style={{ padding: "3px 0" }}><span>{mesEnPalabras(m.mes)}{m.completo === false ? ` (hasta el día ${Number((m.hasta || "").slice(8))})` : ""}</span><span>{fmt(m.total?.ventas || 0)}</span></div>)}
    </div>}
  </div>);
}

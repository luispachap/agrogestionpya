// EL REPORTE COMPLETO DE LA BODEGA (Luis, 19 dic), en la pestaña Resumen del Punto de venta. Se escoge el periodo, qué
// partes lleva y cómo se agrupa lo vendido; sale la hoja con el formato de Agroselectos, que se guarda como PDF. Las
// cuentas son de `src/reporteBodega.js`; aquí sólo se escoge. Lo escogido se recuerda en el aparato.
import { useMemo, useState } from "react";
import { periodosDelInicio } from "../periodos.js";
import { BotonPdf } from "../piezas.jsx";
import { LLAVES } from "../supabase.js";
import { reporteDeLaBodega, hojaDeLaBodega, SECCIONES, AGRUPAR_VENTAS, DISENO_DE_FABRICA, seccionesVigentes } from "../reporteBodega.js";
import { periodoEnPalabras } from "../calculos.js";

const LLAVE = () => LLAVES.reporteBodega;
const leer = () => { try { const v = JSON.parse(localStorage.getItem(LLAVE()) || "null"); return v && typeof v === "object" ? v : null; } catch { return null; } };
const guardar = (v) => { try { localStorage.setItem(LLAVE(), JSON.stringify(v)); } catch { /* sin almacenamiento: sólo esta vez */ } };

export default function ReporteDeLaBodega({ eventos, hoy, conCosto, negocio = "", quien = "" }) {
  const periodos = useMemo(() => [{ id: "hoy", nombre: "Hoy", desde: hoy, hasta: hoy }, ...periodosDelInicio(hoy), { id: "otro", nombre: "Otras fechas", desde: "", hasta: "" }], [hoy]);
  const [d, setD0] = useState(() => ({ pid: "mes", desde: "", hasta: "", ...DISENO_DE_FABRICA, ...(leer() || {}) }));
  const setD = (x) => { const n = { ...d, ...x }; setD0(n); guardar(n); };
  const p = periodos.find(x => x.id === d.pid) || periodos[0];
  const desde = d.pid === "otro" ? d.desde || "" : p.desde, hasta = d.pid === "otro" ? d.hasta || "" : p.hasta;
  // El periodo en palabras completas, con mes y año («del jueves 1 al sábado 19» no decía de qué mes ni año).
  const enPalabras = periodoEnPalabras(desde || "", hasta || hoy);
  const nombre = d.pid === "todo" || (d.pid === "otro" && !desde && !hasta) ? "Todo lo registrado"
    : d.pid === "otro" ? (desde ? enPalabras.replace(/^\w/, c => c.toUpperCase()) : `Hasta el ${periodoEnPalabras(hasta, hasta).replace(/^el /, "")}`)
    : `${p.nombre}: ${enPalabras}`;
  const secciones = Object.entries(SECCIONES).filter(([k]) => k !== "rancho" || conCosto);
  const marcadas = seccionesVigentes(d.secciones);
  const agrupar = [...(d.agrupar || [])].slice(0, 3);
  const nivel = (i, v) => { const a = [...agrupar]; if (v) a[i] = v; else a.splice(i); setD({ agrupar: a.filter(Boolean) }); };
  const armar = () => hojaDeLaBodega(reporteDeLaBodega(eventos, { desde, hasta, hoy, nombrePeriodo: nombre, conCostoDelRancho: conCosto, negocio, secciones: marcadas, agrupar, detalle: !!d.detalle }));
  const chico = { width: "auto", minHeight: 40 };
  return (
    <div className="card" aria-label="Reporte de la bodega">
      <div className="flex-b" style={{ gap: 8 }}>
        <div className="card-title" style={{ margin: 0 }}>Reporte de la bodega</div>
        {marcadas.length > 0 && <BotonPdf quien={quien} texto="Ver el reporte" armar={armar} />}
      </div>
      <div className="text-xs text-muted">Todo en una hoja con el formato de Agroselectos, para guardarla en PDF o imprimirla. Las cifras son las mismas de las pestañas.</div>
      <label className="text-xs text-muted" style={{ display: "block", marginTop: 8 }}>De cuándo</label>
      <select className="inp" aria-label="Periodo del reporte" value={d.pid} onChange={e => setD({ pid: e.target.value })}>{periodos.map(x => <option key={x.id} value={x.id}>{x.nombre}</option>)}</select>
      {d.pid === "otro" && <div style={{ display: "flex", gap: 8, marginTop: 6 }}>
        <input className="inp" type="date" aria-label="Desde" value={d.desde} max={hoy} onChange={e => setD({ desde: e.target.value })} />
        <input className="inp" type="date" aria-label="Hasta" value={d.hasta} max={hoy} onChange={e => setD({ hasta: e.target.value })} />
      </div>}
      <div className="text-xs text-muted" style={{ marginTop: 4 }}>{nombre}</div>

      <div className="text-xs text-muted" style={{ marginTop: 10, fontWeight: 700 }}>QUÉ LLEVA</div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 4 }}>
        {secciones.map(([k, lb]) => { const si = marcadas.includes(k);
          return <button key={k} className={`dis-chip${si ? " on" : ""}`} aria-pressed={si} style={{ minHeight: 40 }} onClick={() => setD({ secciones: si ? marcadas.filter(x => x !== k) : [...marcadas, k] })}>{si ? "✓ " : ""}{lb}</button>; })}
      </div>
      <div style={{ display: "flex", gap: 8, marginTop: 6 }}>
        <button className="btn btn-sm" style={chico} onClick={() => setD({ secciones: secciones.map(([k]) => k) })}>Todo</button>
        <button className="btn btn-sm" style={chico} onClick={() => setD({ secciones: [] })}>Nada</button>
      </div>
      {marcadas.length === 0 && <div className="text-xs" role="note" style={{ color: "var(--gold)", marginTop: 4 }}>Escoge al menos una parte.</div>}

      {marcadas.includes("ventas") && <>
        <div className="text-xs text-muted" style={{ marginTop: 10, fontWeight: 700 }}>LO VENDIDO, AGRUPADO POR</div>
        {[0, 1, 2].filter(i => i <= agrupar.length).map(i => <select key={i} className="inp" style={{ marginTop: 4 }} aria-label={`Agrupar lo vendido, nivel ${i + 1}`} value={agrupar[i] || ""} onChange={e => nivel(i, e.target.value)}>
          <option value="">{i === 0 ? "Sin agrupar (cada venta)" : "Nada más"}</option>
          {Object.entries(AGRUPAR_VENTAS).filter(([k]) => k === agrupar[i] || !agrupar.includes(k)).map(([k, lb]) => <option key={k} value={k}>{i === 0 ? lb : `luego por ${lb.toLowerCase()}`}</option>)}
        </select>)}
      </>}
      {(marcadas.includes("ventas") || marcadas.includes("gastos")) && <label className="flex text-sm" style={{ gap: 8, marginTop: 8, minHeight: 40, alignItems: "center" }}>
        <input type="checkbox" aria-label="Con cada venta y cada gasto" checked={!!d.detalle} onChange={e => setD({ detalle: e.target.checked })} /> Con cada venta y cada gasto, uno por uno
      </label>}
    </div>
  );
}

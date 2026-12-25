// La parte de arriba del Resumen de la bodega: hoy, los avisos, el calendario con su pronóstico, las gráficas y el
// conteo rápido de todo. Lo que hacía el programa anterior en su «Resumen» (video del 14 dic), y mejor: el conteo es a
// ciegas (no enseña lo que dice el sistema hasta aplicar) y el pronóstico dice en qué se basa.
import { useMemo, useState } from "react";
import { fechaDicha, fmt, sumarDias, diaConNombre } from "../calculos.js";
import { GraficaBarras, YMas } from "../piezas.jsx";
import { elDiaDeHoy, avisosDeBodega, calendarioDelMes, rankingsDelPeriodo, pronosticoDe, ventasPorDia, UMBRALES } from "../resumenBodega.js";
import { resultadoDeLaBodega } from "../cuentaBodega.js";
import { contarExistencia, existenciasDeBodega, clientesDeBodega } from "../bodega.js";
import { valuacionDelInventario, METODOS } from "../valuacionBodega.js";
import { periodosDelInicio } from "../periodos.js";

const SEMANA = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const corto = (n) => n >= 1000 ? `$${(n / 1000).toLocaleString("es-MX", { maximumFractionDigits: n >= 100000 ? 0 : 1 })} mil` : fmt(n);
const diasDe = (f) => { const d = diaConNombre(f).split(" ")[0]; return /s$/.test(d) ? d : d + "s"; };
const kg = (n) => `${Number(n).toLocaleString("es-MX", { maximumFractionDigits: 3 })} kg`;

export default function ResumenRapido({ eventos, catalogo, hoy, add, sello, puede, conCosto, setHecho, setDice }) {
  const dia = useMemo(() => elDiaDeHoy(eventos, hoy), [eventos, hoy]);
  const utilHoy = useMemo(() => { const r = resultadoDeLaBodega(eventos, { desde: hoy, hasta: hoy, conCostoDelRancho: conCosto });
    return { terceros: r.terceros.bruta, rancho: r.rancho.bruta, completo: r.terceros.completo && (!conCosto || r.rancho.completo) }; }, [eventos, hoy, conCosto]);
  const avisos = useMemo(() => avisosDeBodega(eventos, hoy), [eventos, hoy]);
  const [abierto, setAbierto] = useState(""), [mes, setMes] = useState(hoy.slice(0, 7)), [diaSel, setDiaSel] = useState(hoy);
  const abre = (x) => setAbierto(abierto === x ? "" : x);
  const tile = (lb, v, sub, aria) => <div className="pos-tile" aria-label={aria || lb}><div className="text-xs text-muted">{lb}</div><div className="pos-tile-v">{v}</div>{sub && <div className="text-xs text-muted">{sub}</div>}</div>;
  return (<>
    <div className="card" aria-label="Hoy en la bodega">
      <div className="card-title">Hoy, {diaConNombre(hoy)}</div>
      <div className="pos-tiles">
        {tile("Vendido", fmt(dia.ventas), `${dia.tickets} ${dia.tickets === 1 ? "ticket" : "tickets"}`, "Vendido hoy")}
        {tile("Utilidad de lo de terceros", fmt(utilHoy.terceros), null, "Utilidad de hoy")}
        {conCosto && utilHoy.rancho != null && tile("Dejó lo del rancho", fmt(utilHoy.rancho))}
        {tile("Quedó por cobrar", fmt(dia.porCobrar), null, "Por cobrar de hoy")}
      </div>
      {!utilHoy.completo && dia.tickets > 0 && <div className="text-xs" role="note" style={{ color: "var(--gold)", marginTop: 6 }}>Hay productos vendidos sin costo conocido: la utilidad sólo cuenta lo que tiene costo.</div>}
      {dia.tickets === 0 ? <div className="text-sm text-muted" style={{ marginTop: 8 }}>Hoy todavía no hay ventas.</div> : <>
        <button className="btn btn-sm" style={{ marginTop: 8, width: "auto" }} aria-expanded={abierto === "hoy"} onClick={() => abre("hoy")}>{abierto === "hoy" ? "Cerrar" : "Qué se vendió y a quién"}</button>
        {abierto === "hoy" && <div style={{ marginTop: 8 }}>
          <div className="text-xs text-muted" style={{ fontWeight: 700 }}>PRODUCTOS</div>
          {dia.productos.map(x => <div key={x.nombre} className="flex-b text-sm" style={{ padding: "3px 0" }}><span>{x.nombre} · {kg(x.kilos)}</span><span>{fmt(x.importe)}</span></div>)}
          <div className="text-xs text-muted" style={{ fontWeight: 700, marginTop: 8 }}>CLIENTES</div>
          {dia.clientes.map(x => <div key={x.cliente} className="flex-b text-sm" style={{ padding: "3px 0" }}><span>{x.cliente} · {x.tickets} {x.tickets === 1 ? "ticket" : "tickets"}</span><span>{fmt(x.total)}</span></div>)}
        </div>}
      </>}
    </div>

    <Avisos avisos={avisos} abierto={abierto} abre={abre} />
    <Calendario {...{ eventos, hoy, mes, setMes, diaSel, setDiaSel }} />
    <Graficas {...{ eventos, hoy, conCosto, abierto, abre }} />
    <Valuacion {...{ eventos, hoy, abierto, abre }} />
    {puede && <ConteoRapido {...{ eventos, catalogo, hoy, add, sello, setHecho, setDice, abierto, abre }} />}
  </>);
}

function Avisos({ avisos: a, abierto, abre }) {
  const grupo = (id, titulo, n, cuerpo) => n > 0 && <div style={{ borderTop: "1px solid var(--border)", paddingTop: 8, marginTop: 8 }}>
    <button className="btn btn-sm" style={{ width: "100%", justifyContent: "space-between", display: "flex" }} aria-expanded={abierto === id} onClick={() => abre(id)}><span>{titulo}</span><span className="pos-cuenta">{n}</span></button>
    {abierto === id && <div style={{ marginTop: 6 }}>{cuerpo}</div>}
  </div>;
  return (<div className="card" aria-label="Avisos de la bodega">
    <div className="card-title">Avisos</div>
    {a.total === 0 && <div className="text-sm text-muted">Nada que avisar por ahora.</div>}
    {grupo("cobranza", `Lo que deben los clientes · ${fmt(a.cobranza.reduce((t, c) => t + c.debe, 0))}`, a.cobranza.length, <>
      <div className="text-xs text-muted" style={{ marginBottom: 4 }}>De la deuda más vieja a la más nueva.</div>
      {a.cobranza.map(c => <div key={c.clienteId} className="flex-b text-sm" style={{ padding: "3px 0" }}><span>{c.cliente} · {c.dias === 0 ? "de hoy" : `${c.dias} ${c.dias === 1 ? "día" : "días"}`} · {c.notas} {c.notas === 1 ? "nota" : "notas"}</span><b>{fmt(c.debe)}</b></div>)}</>)}
    {grupo("margen", "Se vende abajo de su costo", a.margen.length, a.margen.map(m =>
      <div key={m.productoId} className="flex-b text-sm" style={{ padding: "3px 0" }}><span>{m.nombre} · a {fmt(m.precio)}, costó {fmt(m.costo)} en promedio</span><b style={{ color: "var(--red)" }}>{fmt(m.porKilo)} por kilo</b></div>))}
    {grupo("seacaban", "Se acaba en menos de una semana", a.seAcaban.length, a.seAcaban.map(x =>
      <div key={x.productoId} className="flex-b text-sm" style={{ padding: "3px 0" }}><span>{x.nombre}</span><b>{x.negativo ? "en negativo: falta contar o anotar algo" : kg(x.kilos)}</b></div>))}
    {grupo("ausentes", "Clientes frecuentes que dejaron de venir", a.ausentes.length, a.ausentes.map(c =>
      <div key={c.clienteId} className="text-sm" style={{ padding: "3px 0" }}><div className="flex-b"><span>{c.cliente}</span><b>{c.sinVenir} días</b></div>
        <div className="text-xs text-muted">Venía cada {c.cadaCuanto} {c.cadaCuanto === 1 ? "día" : "días"} ({c.compras} compras); la última, el {diaConNombre(c.ultima)}{c.telefono ? ` · ${c.telefono}` : ""}</div></div>))}
    {a.total > 0 && <div className="text-xs text-muted" style={{ marginTop: 8 }}>Los avisos dicen lo que pasa, no qué hacer.</div>}
  </div>);
}

function Calendario({ eventos, hoy, mes, setMes, diaSel, setDiaSel }) {
  const cal = useMemo(() => calendarioDelMes(eventos, mes, hoy), [eventos, mes, hoy]);
  const nombres = useMemo(() => new Map(clientesDeBodega(eventos).map(c => [c.id, c.nombre])), [eventos]);
  const vinieronHoy = useMemo(() => new Set((ventasPorDia(eventos, { desde: hoy, hasta: hoy })[0]?.clientes) || []), [eventos, hoy]);
  const [a, m] = mes.split("-").map(Number), sig = sumarDias(`${mes}-28`, 7).slice(0, 7), ant = sumarDias(`${mes}-01`, -1).slice(0, 7);
  const sel = cal.find(d => d.fecha === diaSel);
  const detalle = sel && sel.fecha >= hoy ? pronosticoDe(ventasPorDia(eventos, { hasta: sumarDias(hoy, -1) }), sel.fecha) : null;
  return (<div className="card" aria-label="Calendario de ventas">
    <div className="flex-b" style={{ gap: 6 }}>
      <div className="card-title" style={{ margin: 0 }}>{MESES[m - 1][0].toUpperCase() + MESES[m - 1].slice(1)} {a}</div>
      <div style={{ display: "flex", gap: 6 }}>
        <button className="btn btn-sm" style={{ width: "auto" }} aria-label="Mes anterior" onClick={() => setMes(ant)}>‹</button>
        {mes !== hoy.slice(0, 7) && <button className="btn btn-sm" style={{ width: "auto" }} onClick={() => { setMes(hoy.slice(0, 7)); setDiaSel(hoy); }}>Hoy</button>}
        <button className="btn btn-sm" style={{ width: "auto" }} aria-label="Mes siguiente" onClick={() => setMes(sig)}>›</button>
      </div>
    </div>
    <div className="pos-cal" role="grid" aria-label="Días del mes">
      {SEMANA.map(s => <div key={s} className="pos-cal-s">{s}</div>)}
      {Array.from({ length: (cal[0]?.diaSemana || 1) - 1 }, (_, i) => <div key={"v" + i} />)}
      {cal.map(d => <button key={d.fecha} role="gridcell" className={`pos-cal-d${d.fecha === hoy ? " hoy" : ""}${d.fecha === diaSel ? " sel" : ""}${d.real ? " real" : d.pronostico ? " pron" : ""}`}
        aria-label={`${diaConNombre(d.fecha)}: ${d.real ? `vendido ${fmt(d.real.ventas)}` : d.pronostico ? `pronóstico ${fmt(d.pronostico.ventas)}` : "sin datos"}`} onClick={() => setDiaSel(d.fecha)}>
        <span className="pos-cal-n">{Number(d.fecha.slice(8))}</span>
        {d.real ? <span className="pos-cal-v">{corto(d.real.ventas)}</span> : d.pronostico ? <span className="pos-cal-v">~{corto(d.pronostico.ventas)}</span> : null}
      </button>)}
    </div>
    <div className="text-xs text-muted" style={{ marginTop: 6 }}>Verde: lo vendido. Con «~»: pronóstico, el promedio de los mismos días de la semana de las últimas {UMBRALES.semanasPronostico} semanas.</div>
    {sel && <div style={{ marginTop: 10, borderTop: "1px solid var(--border)", paddingTop: 8 }} aria-label="El día escogido">
      <b className="text-sm">{diaConNombre(sel.fecha)}</b>
      {sel.real && (sel.real.deExcel ? <div className="text-sm">Vendido {fmt(sel.real.ventas)} (del libro de Excel de ese mes).</div>
        : <div className="text-sm">Vendido {fmt(sel.real.ventas)}{sel.real.tickets != null ? ` en ${sel.real.tickets} ${sel.real.tickets === 1 ? "ticket" : "tickets"}` : ""}{sel.real.deAntes ? ` (del programa anterior${sel.real.parcial ? ", hasta la hora en que se sacó el respaldo" : ""})` : ""}.</div>)}
      {detalle && (detalle.hay ? <>
        <div className="text-sm">Pronóstico {fmt(detalle.ventas)}: entre {fmt(detalle.minimo)} y {fmt(detalle.maximo)}{detalle.tickets != null ? `, unos ${detalle.tickets} tickets` : ""}.</div>
        <div className="text-xs text-muted">Sale de {detalle.base} {diasDe(sel.fecha)} anteriores. Es un promedio, no una meta.</div>
        {detalle.suelen.length > 0 && <div style={{ marginTop: 6 }}><div className="text-xs text-muted" style={{ fontWeight: 700 }}>SUELEN VENIR ESE DÍA</div>
          {detalle.suelen.slice(0, 12).map(c => <div key={c.clienteId} className="flex-b text-sm" style={{ padding: "2px 0" }}><span>{nombres.get(c.clienteId) || "Cliente que ya no está"}</span>
            <span className="text-xs text-muted">{sel.fecha === hoy && vinieronHoy.has(c.clienteId) ? "ya vino hoy" : `${c.veces} de ${detalle.base}`}</span></div>)}<YMas n={detalle.suelen.length} de={12} /></div>}
      </> : detalle.cerro ? <div className="text-sm text-muted">Sin pronóstico: el {fechaDicha(detalle.cerro)} no se abrió.</div> : <div className="text-sm text-muted">Sin pronóstico: hacen falta al menos {UMBRALES.minimoParaPronostico} {diasDe(sel.fecha)} con ventas y hay {detalle.base}.</div>)}
      {!sel.real && !detalle && <div className="text-sm text-muted">No hay ventas registradas ese día.</div>}
    </div>}
  </div>);
}

function Graficas({ eventos, hoy, conCosto, abierto, abre }) {
  const [rango, setRango] = useState("mes");
  const desde = rango === "mes" ? `${hoy.slice(0, 7)}-01` : rango === "30" ? sumarDias(hoy, -29) : sumarDias(hoy, -6);
  const r = useMemo(() => abierto === "graficas" ? rankingsDelPeriodo(eventos, desde, hoy) : null, [eventos, desde, hoy, abierto]);
  const util = useMemo(() => {
    if (abierto !== "graficas" || !r) return [];
    return r.porDia.filter(x => !x.deAntes).map(x => { const b = resultadoDeLaBodega(eventos, { desde: x.fecha, hasta: x.fecha, conCostoDelRancho: conCosto });
      return { label: x.label, valor: Math.max(0, Number(b.terceros.bruta) + (conCosto && b.rancho.bruta != null ? Number(b.rancho.bruta) : 0)) }; });
  }, [abierto, r, eventos, conCosto]);
  return (<div className="card" aria-label="Gráficas de la bodega">
    <div className="flex-b" style={{ gap: 8 }}>
      <div className="card-title" style={{ margin: 0 }}>Gráficas</div>
      <button className="btn btn-sm" style={{ width: "auto" }} aria-expanded={abierto === "graficas"} onClick={() => abre("graficas")}>{abierto === "graficas" ? "Cerrar" : "Ver"}</button>
    </div>
    {abierto === "graficas" && r && <>
      <div className="tabs-pill" style={{ marginTop: 8 }}>{[["7", "7 días"], ["30", "30 días"], ["mes", "Este mes"]].map(([k, lb]) => <button key={k} className={`tab-pill${rango === k ? " active" : ""}`} onClick={() => setRango(k)}>{lb}</button>)}</div>
      {!r.porDia.length ? <div className="text-sm text-muted" style={{ marginTop: 8 }}>No hay ventas en esos días.</div> : <>
        <div className="text-xs text-muted" style={{ fontWeight: 700, margin: "10px 0 4px" }}>VENTA POR DÍA</div><GraficaBarras datos={r.porDia} formato={fmt} maxBarras={31} />
        {util.some(x => x.valor > 0) && <><div className="text-xs text-muted" style={{ fontWeight: 700, margin: "12px 0 4px" }}>UTILIDAD POR DÍA{conCosto ? "" : " (LO DE TERCEROS)"}</div><GraficaBarras datos={util} formato={fmt} maxBarras={31} color="var(--gold)" /></>}
        <div className="text-xs text-muted" style={{ fontWeight: 700, margin: "12px 0 4px" }}>VENTA POR PRODUCTO</div><GraficaBarras datos={r.porProducto} formato={fmt} maxBarras={10} suma />
        {r.clientes.length > 0 && <><div className="text-xs text-muted" style={{ fontWeight: 700, margin: "12px 0 4px" }}>MEJORES CLIENTES</div><GraficaBarras datos={r.clientes} formato={fmt} maxBarras={10} color="var(--gold)" suma /></>}
        {r.general > 0 && <div className="text-xs text-muted" style={{ marginTop: 6 }}>Al cliente general (mostrador): {fmt(r.general)}.</div>}
      </>}
    </>}
  </div>);
}

// CONTEO RÁPIDO: todos los productos en una lista; se escribe lo que hay y se aplica de una vez. A ciegas: lo que dice
// el sistema se enseña DESPUÉS de aplicar, con su diferencia. Cada renglón es un conteo de los de siempre.
function ConteoRapido({ eventos, catalogo, hoy, add, sello, setHecho, setDice, abierto, abre }) {
  const [vals, setVals] = useState({}), [hecho, setHechoAqui] = useState(null);
  const lista = useMemo(() => catalogo.filter(p => p.activo !== false).sort((a, b) => (a.categoria || "").localeCompare(b.categoria || "") || a.nombre.localeCompare(b.nombre)), [catalogo]);
  const aplicar = () => {
    const antes = new Map(existenciasDeBodega(eventos, hoy).map(x => [x.productoId, x])), hechos = [];
    let ev = eventos;
    for (const p of lista) {
      const v = vals[p.id]; if (v == null || String(v).trim() === "") continue;
      const x = contarExistencia({ ...sello(), eventos: ev, productoId: p.id, kilos: v, nota: "Conteo rápido" });
      if (!x.ok) { setDice(`${p.nombre}: ${x.dice}`); return; }
      hechos.push({ x, p, a: antes.get(p.id) }); ev = [...ev, x.evento];
    }
    if (!hechos.length) { setDice("No se escribió ningún conteo."); return; }
    for (const h of hechos) add("eventos", h.x.evento);
    setDice(""); setVals({});
    setHechoAqui(hechos.map(h => ({ nombre: h.p.nombre, contado: h.x.evento.datos.kilos, sistema: h.a && h.a.seSabe ? h.a.kilos : null })));
    setHecho(`Conteo aplicado a ${hechos.length} ${hechos.length === 1 ? "producto" : "productos"}. La existencia ahora es lo contado.`);
  };
  return (<div className="card captura" aria-label="Conteo rápido">
    <div className="flex-b" style={{ gap: 8 }}>
      <div className="card-title" style={{ margin: 0 }}>Conteo rápido de todo</div>
      <button className="btn btn-sm" style={{ width: "auto" }} aria-expanded={abierto === "conteo"} onClick={() => { abre("conteo"); setHechoAqui(null); }}>{abierto === "conteo" ? "Cerrar" : "Contar"}</button>
    </div>
    {hecho && <div style={{ marginTop: 8 }} aria-label="Lo que se contó">
      <div className="text-xs text-muted" style={{ fontWeight: 700 }}>LO CONTADO CONTRA LO QUE DECÍA EL SISTEMA</div>
      {hecho.map(h => { const dif = h.sistema == null ? null : Math.round((h.contado - h.sistema) * 1000) / 1000;
        return <div key={h.nombre} className="flex-b text-sm" style={{ padding: "3px 0" }}><span>{h.nombre}: {kg(h.contado)}</span>
          <span className="text-xs" style={{ color: dif ? "var(--gold)" : "var(--text-muted)" }}>{h.sistema == null ? "no se había contado" : dif === 0 ? "cuadra" : `decía ${kg(h.sistema)} (${dif > 0 ? "+" : ""}${kg(dif)})`}</span></div>; })}
      <div className="text-xs text-muted" style={{ marginTop: 4 }}>Una diferencia no se corrige sola: si fue merma, se anota en Existencias con su causa.</div>
    </div>}
    {abierto === "conteo" && <>
      <div className="text-xs text-muted" style={{ margin: "6px 0" }}>Escribe los kilos que hay de cada cosa (si no hay nada, 0). Los que dejes vacíos no se cuentan. Lo que dice el sistema se ve después de aplicar.</div>
      {lista.map(p => <label key={p.id} className="flex-b" style={{ gap: 8, padding: "4px 0", borderBottom: "1px solid var(--border)" }}>
        <span className="text-sm" style={{ minWidth: 0 }}>{p.nombre}</span>
        <input className="inp" type="number" step="0.001" min="0" inputMode="decimal" style={{ width: 110, flex: "none" }} aria-label={`Kilos de ${p.nombre}`} value={vals[p.id] ?? ""} onChange={e => setVals({ ...vals, [p.id]: e.target.value })} />
      </label>)}
      <button className="btn btn-primary" style={{ marginTop: 10 }} onClick={aplicar}>Aplicar conteo</button>
    </>}
  </div>);
}

// VALUACIÓN DEL INVENTARIO de lo comprado a terceros con PEPS y promedio, presentada como el procedimiento
// analítico. La operación usa el promedio; los otros dos son para comparar.
function Valuacion({ eventos, hoy, abierto, abre }) {
  const periodos = useMemo(() => periodosDelInicio(hoy).filter(p => p.id !== "todo"), [hoy]);
  const [pid, setPid] = useState("mes"), [verProd, setVerProd] = useState("");
  const p = periodos.find(x => x.id === pid) || periodos[0];
  const v = useMemo(() => abierto === "valuacion" ? valuacionDelInventario(eventos, { desde: p.desde, hasta: p.hasta }) : null, [eventos, p.desde, p.hasta, abierto]);
  const M = Object.keys(METODOS), col = { peps: "PEPS", promedio: "Promedio" };
  const tabla = (x, etiqueta) => <div style={{ overflowX: "auto" }}><table className="pos-val" aria-label={etiqueta}>
    <thead><tr><th></th>{M.map(k => <th key={k}>{col[k]}</th>)}</tr></thead>
    <tbody>
      {[["Inventario inicial", "inventarioInicial"], ["+ Compras", "compras"], ["+ Sobrantes de conteo", "sobrantes"], ["± Redondeo del promedio a centavos", "redondeo"], ["= Disponible", "disponible", true], ["− Inventario final", "inventarioFinal"], ["− Mermas y faltantes", "mermas"], ["= Costo de lo vendido", "costoVentas", true]]
        .filter(([, c]) => !["sobrantes", "redondeo"].includes(c) || M.some(k => x[k][c])).map(([lb, c, f]) => <tr key={c} className={f ? "fuerte" : ""}><td>{lb}</td>{M.map(k => <td key={k}>{fmt(x[k][c])}</td>)}</tr>)}
      <tr><td>Ventas</td>{M.map(k => <td key={k}>{fmt(x[k].utilidad + x[k].costoVentas)}</td>)}</tr>
      <tr className="fuerte"><td>Utilidad bruta</td>{M.map(k => <td key={k}>{fmt(x[k].utilidad)}</td>)}</tr>
    </tbody></table></div>;
  return (<div className="card ancha" aria-label="Valuación del inventario">
    <div className="flex-b" style={{ gap: 8 }}>
      <div className="card-title" style={{ margin: 0 }}>Valuación del inventario</div>
      <button className="btn btn-sm" style={{ width: "auto" }} aria-expanded={abierto === "valuacion"} onClick={() => abre("valuacion")}>{abierto === "valuacion" ? "Cerrar" : "Ver"}</button>
    </div>
    <div className="text-xs text-muted">Lo comprado a terceros, con PEPS y costo promedio. La operación usa el promedio.</div>
    {abierto === "valuacion" && v && <>
      <select className="inp" style={{ width: "auto", minHeight: 40, marginTop: 8 }} aria-label="Periodo de la valuación" value={pid} onChange={e => setPid(e.target.value)}>{periodos.map(x => <option key={x.id} value={x.id}>{x.nombre}</option>)}</select>
      {!v.productos.length ? <div className="text-sm text-muted" style={{ marginTop: 8 }}>No hay movimientos de lo comprado a terceros en ese periodo.</div> : <>
        <div style={{ marginTop: 8 }}>{tabla(v.total, "Valuación de todo")}</div>
        {M.some(k => !v.total[k].cuadra) && <div className="text-xs" role="note" style={{ color: "var(--red)" }}>La cuenta no cuadra en algún producto: avísale a quien lleva el sistema.</div>}
        {v.total.promedio.sinCosto > 0 && <div className="text-xs" role="note" style={{ color: "var(--gold)", marginTop: 4 }}>{kg(v.total.promedio.sinCosto)} no tienen costo (se contaron sin precio o se vendió más de lo que había): no entran a estas cifras; no valen cero.</div>}
        <div className="text-xs text-muted" style={{ marginTop: 6 }}>El costo identificado no se puede sacar: al vender no se anota de qué compra salió cada kilo.</div>
        <div className="text-xs text-muted" style={{ fontWeight: 700, margin: "12px 0 4px" }}>POR PRODUCTO</div>
        {v.productos.map(x => <div key={x.productoId} style={{ borderTop: "1px solid var(--border)", padding: "6px 0" }}>
          <button className="btn btn-sm" style={{ width: "100%", display: "flex", justifyContent: "space-between" }} aria-expanded={verProd === x.productoId} onClick={() => setVerProd(verProd === x.productoId ? "" : x.productoId)}>
            <span>{x.nombre}</span><span className="text-xs">{kg(x.ventasKilos)} vendidos · quedan {kg(x.finalKilos)}</span></button>
          {verProd === x.productoId && <div style={{ marginTop: 6 }}>{tabla(x.metodos, `Valuación de ${x.nombre}`)}
            <div className="text-xs text-muted">Kilos: {kg(x.inicialKilos)} al empezar + {kg(x.comprasKilos)} comprados − {kg(x.ventasKilos)} vendidos − {kg(x.mermasKilos)} de mermas y faltantes{x.sobrantesKilos ? ` + ${kg(x.sobrantesKilos)} sobrantes` : ""} = {kg(x.finalKilos)}.</div></div>}
        </div>)}
      </>}
    </>}
  </div>);
}

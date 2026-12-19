// REPORTES → «PARA DECIDIR» (Luis, 19 dic): costo por hectárea de cada ciclo, rentabilidad por parcela, comparar ciclos,
// parcelas caras, qué actividades movieron el costo y el presupuesto de la siguiente temporada. La cuenta es de
// src/analisis.js (sobre los mismos renglones de los reportes); aquí sólo se escoge y se pinta. Lo que falta se dice.
import { useState, useMemo } from "react";
import { fmt } from "../calculos";
import { useRenglonesConCiclo, HojaPdf } from "../piezas.jsx";
import { renglonesConCiclo } from "../ciclosDelRancho.js";
import { salidasDe } from "../salidas.js";
import { analisisDelRancho, parcelasCaras, presupuestoDe, renglonDeSalida, CONCEPTOS_DE_COSTO } from "../analisis.js";

const n = (x, d = 0) => x == null ? "—" : Number(x).toLocaleString("es-MX", { maximumFractionDigits: d });
const fechaCorta = (f) => f ? new Date(f + "T12:00:00").toLocaleDateString("es-MX", { day: "numeric", month: "short", year: "numeric" }) : "—";

export function hojaParaDecidir(a, { ciclo, presupuesto }) {
  const $ = (v) => v == null ? "—" : { dinero: Number(v) || 0 };
  const secciones = [{ titulo: "Costo por hectárea de cada ciclo", tabla: {
    columnas: [{ t: "Ciclo" }, { t: "Hectáreas", num: true }, { t: "Costo", num: true }, { t: "Por hectárea", num: true }, ...Object.values(CONCEPTOS_DE_COSTO).map(t => ({ t: `${t} /ha`, num: true })), { t: "Kg por ha", num: true }, { t: "Costo por kg", num: true }],
    filas: a.ciclos.map(c => [c.nombre, c.ha == null ? "falta" : n(c.ha, 2), $(c.costo), $(c.porHa), ...Object.keys(CONCEPTOS_DE_COSTO).map(k => $(c.conceptosHa?.[k])), n(c.kgHa), $(c.costoKg)]) },
    notas: a.ciclos.filter(c => c.faltanHa.length).map(c => `${c.nombre}: faltan las hectáreas de ${c.faltanHa.join(", ")}.`) }];
  if (ciclo) secciones.push({ titulo: `Rentabilidad por parcela · ${ciclo.nombre}`, tabla: {
    columnas: [{ t: "Parcela" }, { t: "Hectáreas", num: true }, { t: "Costo", num: true }, { t: "Por ha", num: true }, { t: "Kg", num: true }, { t: "Kg por ha", num: true }, { t: "Vale la cosecha", num: true }, { t: "Utilidad", num: true }, { t: "Utilidad por ha", num: true }],
    filas: ciclo.parcelas.map(p => [p.nombre, p.ha == null ? "falta" : n(p.ha, 2), $(p.costo), $(p.porHa), n(p.kg), n(p.kgHa), $(p.valorCosecha), $(p.utilidad), $(p.utilidadHa)]) } });
  for (const cu of a.cultivos) for (const c of cu.comparaciones) secciones.push({ titulo: `${c.despues} contra ${c.antes}`, sub: true, tabla: {
    columnas: [{ t: "Actividad" }, { t: c.antes, num: true }, { t: c.despues, num: true }, { t: "Cambio", num: true }],
    filas: [...c.subieron, ...c.bajaron].map(x => [x.actividad, $(x.antes), $(x.despues), $(x.cambio)]), total: ["Total " + (c.porHa ? "por hectárea" : ""), $(c.totalAntes), $(c.totalDespues), $(c.cambio)] }, notas: [`Comparado ${c.base}. Registros de ${c.antes}: ${c.tramoAntes.desde} a ${c.tramoAntes.hasta}; de ${c.despues}: ${c.tramoDespues.desde} a ${c.tramoDespues.hasta}.`] });
  if (presupuesto?.ok) secciones.push({ titulo: `Presupuesto · ${presupuesto.cultivo}`, tabla: {
    columnas: [{ t: "Actividad" }, { t: "Por hectárea", num: true }, { t: presupuesto.hectareas ? `${n(presupuesto.hectareas, 2)} ha` : "Total", num: true }],
    filas: presupuesto.renglones.map(r => [r.actividad, $(r.porHa), $(r.total)]), total: ["Total", $(presupuesto.porHa), $(presupuesto.total)] }, notas: [presupuesto.dice] });
  return { titulo: "Para decidir", periodo: "Todo lo registrado", secciones, notas: [
    "El costo por hectárea usa las hectáreas de la siembra de ese ciclo en el Calendario (o las de la parcela). Sin ellas no se calcula: se dice cuáles faltan.",
    "Lo que vale la cosecha sale de las salidas por báscula (kilos por precio de cada categoría). Es el costo directo." ] };
}

export default function ParaDecidir({ data, session }) {
  const renglones = useRenglonesConCiclo(data);
  const nombreParcela = (id) => (data.parcelas || []).find(p => p.id === id)?.nombre || "Parcela que ya no está en el catálogo";
  const a = useMemo(() => {
    const salidas = salidasDe(data.eventos || []);
    const rsS = renglonesConCiclo(salidas.map(renglonDeSalida), { siembras: data.siembras || [] });
    return analisisDelRancho(renglones, { siembras: data.siembras || [], parcelas: data.parcelas || [], salidas, renglonesDeSalidas: rsS, nombreParcela });
  }, [renglones, data.siembras, data.parcelas, data.eventos]);
  const [cicloK, setCicloK] = useState("");
  const ciclo = a.ciclos.find(c => c.clave === cicloK) || [...a.ciclos].sort((x, y) => y.costo - x.costo)[0] || null;
  const [cultivoP, setCultivoP] = useState(""); const [haP, setHaP] = useState(""); const [base, setBase] = useState([]);
  const cultP = cultivoP || a.cultivos[0]?.cultivo || "";
  const pres = cultP ? presupuestoDe(cultP, { cultivos: a.cultivos, hectareas: Number(haP) || 0, ciclos: base.length ? base : null }) : null;
  const [hoja, setHoja] = useState(null);
  if (!a.ciclos.length) return <div className="card"><div className="text-sm text-muted">Todavía no hay costos con su ciclo para analizar.</div></div>;
  const caras = ciclo ? parcelasCaras(ciclo) : [];
  return (<>
    <div className="card ancha" aria-label="Costo por hectárea">
      <div className="flex-b" style={{ alignItems: "center", gap: 8 }}>
        <div className="card-title" style={{ marginBottom: 0 }}>Costo por hectárea de cada ciclo</div>
        <button className="btn btn-outline btn-sm boton-pdf" onClick={() => setHoja(hojaParaDecidir(a, { ciclo, presupuesto: pres }))}>PDF</button>
      </div>
      <div className="text-xs text-muted" style={{ margin: "4px 0 8px" }}>Mano de obra, insumos (fertilizantes y agroquímicos), maquinaria y combustible, y demás gastos, entre las hectáreas sembradas de ese ciclo.</div>
      <div style={{ overflowX: "auto" }}><table className="pos-val"><thead><tr><th>Ciclo</th><th className="num">Hectáreas</th><th className="num">Costo</th><th className="num">Por hectárea</th>{Object.values(CONCEPTOS_DE_COSTO).map(t => <th key={t} className="num">{t.split(" (")[0]} /ha</th>)}<th className="num">Kg/ha</th></tr></thead>
        <tbody>{a.ciclos.map(c => <tr key={c.clave}><td>{c.nombre}</td><td className="num">{c.ha == null ? <span className="text-xs" style={{ color: "var(--gold)" }}>faltan</span> : n(c.ha, 2)}</td><td className="num">{fmt(c.costo)}</td><td className="num"><b>{c.porHa == null ? "—" : fmt(c.porHa)}</b></td>
          {Object.keys(CONCEPTOS_DE_COSTO).map(k => <td key={k} className="num">{c.conceptosHa ? fmt(c.conceptosHa[k]) : "—"}</td>)}<td className="num">{n(c.kgHa)}</td></tr>)}</tbody></table></div>
      {a.ciclos.some(c => c.faltanHa.length) && <div className="text-xs" style={{ color: "var(--gold)", marginTop: 6 }} role="status">
        Sin hectáreas no hay costo por hectárea (no se supone ninguna). Faltan: {[...new Set(a.ciclos.flatMap(c => c.faltanHa))].join(", ")}. Se ponen en el Calendario (la superficie de la siembra) o en la parcela.</div>}
    </div>

    <div className="card ancha" aria-label="Rentabilidad por parcela">
      <div className="card-title">Rentabilidad por parcela</div>
      <select className="inp" aria-label="Ciclo" value={ciclo?.clave || ""} onChange={e => setCicloK(e.target.value)} style={{ marginBottom: 8 }}>
        {a.ciclos.map(c => <option key={c.clave} value={c.clave}>{c.nombre}</option>)}
      </select>
      {ciclo && <div style={{ overflowX: "auto" }}><table className="pos-val"><thead><tr><th>Parcela</th><th className="num">Ha</th><th className="num">Costo</th><th className="num">Por ha</th><th className="num">Kg/ha</th><th className="num">Vale la cosecha</th><th className="num">Utilidad</th><th className="num">Utilidad/ha</th></tr></thead>
        <tbody>{ciclo.parcelas.map(p => <tr key={p.parcelaId}><td>{p.nombre}{p.vsPromedio && p.vsPromedio >= 1.15 ? <span className="text-xs" style={{ color: "var(--danger)" }}> · {Math.round((p.vsPromedio - 1) * 100)}% arriba del promedio</span> : null}</td>
          <td className="num">{p.ha == null ? "—" : n(p.ha, 2)}</td><td className="num">{fmt(p.costo)}</td><td className="num">{p.porHa == null ? "—" : fmt(p.porHa)}</td><td className="num">{n(p.kgHa)}</td>
          <td className="num">{p.valorCosecha == null ? "—" : fmt(p.valorCosecha)}</td><td className="num">{p.utilidad == null ? "—" : fmt(p.utilidad)}</td><td className="num">{p.utilidadHa == null ? "—" : fmt(p.utilidadHa)}</td></tr>)}</tbody></table></div>}
      {ciclo && ciclo.sinParcela > 0 && <div className="text-xs text-muted" style={{ marginTop: 4 }}>Además {fmt(ciclo.sinParcela)} del ciclo sin parcela (bodega, días sin lugar): cuentan en el ciclo, no en una parcela.</div>}
      {ciclo && !ciclo.parcelas.some(p => p.valorCosecha != null || p.ingresos) && <div className="text-xs" style={{ color: "var(--gold)", marginTop: 4 }}>De este ciclo no hay salidas por báscula ni ventas con parcela: lo que produjo y lo que vale no se sabe todavía.</div>}
      {caras.length > 0 && <div className="text-sm" style={{ marginTop: 8 }} aria-label="Parcelas caras"><b>Más caras que el promedio del ciclo:</b> {caras.map(p => `${p.nombre} (${p.porQue})`).join(" · ")}</div>}
    </div>

    <div className="card ancha" aria-label="Comparar ciclos">
      <div className="card-title">Comparar ciclos y qué disparó el costo</div>
      {a.cultivos.every(c => !c.comparaciones.length) && <div className="text-sm text-muted">Todavía no hay dos ciclos del mismo cultivo para comparar.</div>}
      {a.cultivos.flatMap(cu => cu.comparaciones.map(c => <div key={c.antes + c.despues} className="dis-grupo" style={{ marginBottom: 8 }}>
        <div className="flex-b"><b>{c.despues} contra {c.antes}</b><span className={c.cambio > 0 ? "" : "text-muted"}>{c.pct == null ? "" : `${c.pct > 0 ? "+" : ""}${c.pct}%`}</span></div>
        <div className="text-xs text-muted">{fmt(c.totalAntes)} → {fmt(c.totalDespues)} {c.base}</div>
        <div className="text-xs text-muted">Hay registros de {c.antes} del {fechaCorta(c.tramoAntes.desde)} al {fechaCorta(c.tramoAntes.hasta)} y de {c.despues} del {fechaCorta(c.tramoDespues.desde)} al {fechaCorta(c.tramoDespues.hasta)}: si uno tiene pocas semanas capturadas, la comparación no es pareja.</div>
        {c.subieron.length > 0 && <div className="text-xs">Subieron: {c.subieron.map(x => `${x.actividad} +${fmt(x.cambio)}`).join(" · ")}</div>}
        {c.bajaron.length > 0 && <div className="text-xs text-muted">Bajaron: {c.bajaron.map(x => `${x.actividad} ${fmt(x.cambio)}`).join(" · ")}</div>}
      </div>))}
    </div>

    <div className="card ancha" aria-label="Presupuesto de la siguiente temporada">
      <div className="card-title">Presupuesto de la siguiente temporada</div>
      <div className="inp-row">
        <select className="inp" aria-label="Cultivo del presupuesto" value={cultP} onChange={e => { setCultivoP(e.target.value); setBase([]); }}>{a.cultivos.map(c => <option key={c.cultivo} value={c.cultivo}>{c.cultivo}</option>)}</select>
        <input className="inp" type="number" aria-label="Hectáreas a sembrar" placeholder="Hectáreas a sembrar" value={haP} onChange={e => setHaP(e.target.value)} />
      </div>
      <div className="dis-opciones" aria-label="Con qué ciclos">{(a.cultivos.find(c => c.cultivo === cultP)?.ciclos || []).map(c => { const on = base.includes(c.clave);
        return <button key={c.clave} className={`dis-chip${on ? " on" : ""}`} aria-pressed={on} disabled={!c.ha} onClick={() => setBase(on ? base.filter(x => x !== c.clave) : [...base, c.clave])}>{c.nombre}{c.ha ? "" : " (sin ha)"}</button>; })}</div>
      {pres && (pres.ok ? <>
        <div style={{ overflowX: "auto" }}><table className="pos-val"><thead><tr><th>Actividad</th><th className="num">Por hectárea</th><th className="num">{pres.hectareas ? `${n(pres.hectareas, 2)} ha` : "Total"}</th></tr></thead>
          <tbody>{pres.renglones.map(r => <tr key={r.actividad}><td>{r.actividad}</td><td className="num">{fmt(r.porHa)}</td><td className="num">{r.total == null ? "—" : fmt(r.total)}</td></tr>)}
            <tr><td><b>Total</b></td><td className="num"><b>{fmt(pres.porHa)}</b></td><td className="num"><b>{pres.total == null ? "—" : fmt(pres.total)}</b></td></tr></tbody></table></div>
        <div className="text-xs text-muted" style={{ marginTop: 4 }}>{pres.dice}</div></> : <div className="text-sm" style={{ color: "var(--gold)" }} role="status">{pres.dice}</div>)}
    </div>
    {hoja && <HojaPdf hoja={hoja} quien={session?.nombre || ""} onCerrar={() => setHoja(null)} />}
  </>);
}

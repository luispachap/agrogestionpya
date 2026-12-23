// REPORTES → «PARA DECIDIR» (Luis, 19 dic): costo por hectárea de cada ciclo, rentabilidad por parcela, comparar ciclos,
// parcelas caras, qué actividades movieron el costo y el presupuesto de la siguiente temporada. La cuenta es de
// src/analisis.js (sobre los mismos renglones de los reportes); aquí sólo se escoge y se pinta. Lo que falta se dice.
import { useState, useMemo } from "react";
import { fmt } from "../calculos";
import { useRenglonesConCiclo, HojaPdf, today, quienDe } from "../piezas.jsx";
import { contestar } from "../preguntas.js";
import { avisar } from "../avisar.js";
import { renglonesConCiclo } from "../ciclosDelRancho.js";
import { salidasDe } from "../salidas.js";
import { analisisDelRancho, parcelasCaras, presupuestoDe, renglonDeSalida, estimacionDeLoFaltante, CONCEPTOS_DE_COSTO, ESTADOS_DE_CICLO } from "../analisis.js";
import { MOMENTOS_DEL_CICLO } from "../ciclosDelRancho.js";

const n = (x, d = 0) => x == null ? "—" : Number(x).toLocaleString("es-MX", { maximumFractionDigits: d });
const fechaCorta = (f) => f ? new Date(f + "T12:00:00").toLocaleDateString("es-MX", { day: "numeric", month: "short", year: "numeric" }) : "—";

// Las parcelas con un día suelto de ese cultivo: su costo cuenta en el ciclo, sus hectáreas no (`PARTE_SUELTA`).
const DE_SUELTAS = (c) => `sin las hectáreas de ${c.sueltas.join(", ")}, donde sólo hubo trabajos sueltos de ese cultivo (su costo sí está en el ciclo).`;

export function hojaParaDecidir(a, { ciclo, presupuesto, todos = false }) {
  const cs = todos ? a.ciclos : a.ciclos.filter(c => c.estado !== "incompleto");
  const $ = (v) => v == null ? "—" : { dinero: Number(v) || 0 };
  const secciones = [{ titulo: "Costo por hectárea de cada ciclo", tabla: {
    columnas: [{ t: "Ciclo" }, { t: "Cómo está" }, { t: "Hectáreas", num: true }, { t: "Costo", num: true }, { t: "Por hectárea", num: true }, ...Object.values(CONCEPTOS_DE_COSTO).map(t => ({ t: `${t} /ha`, num: true })), { t: "Kg por ha", num: true }, { t: "Costo por kg", num: true }],
    filas: cs.map(c => [c.nombre, ESTADOS_DE_CICLO[c.estado], c.ha == null ? "falta" : n(c.ha, 2), $(c.costo), $(c.porHa), ...Object.keys(CONCEPTOS_DE_COSTO).map(k => $(c.conceptosHa?.[k])), n(c.kgHa), $(c.costoKg)]) },
    notas: [...cs.filter(c => c.faltanHa.length).map(c => `${c.nombre}: faltan las hectáreas de ${c.faltanHa.join(", ")}.`), ...cs.filter(c => c.sueltas.length).map(c => `${c.nombre}: ${DE_SUELTAS(c)}`)] }];
  if (ciclo) secciones.push({ titulo: `Rentabilidad por parcela · ${ciclo.nombre}`, tabla: {
    columnas: [{ t: "Parcela" }, { t: "Hectáreas", num: true }, { t: "Costo", num: true }, { t: "Por ha", num: true }, { t: "Kg", num: true }, { t: "Kg por ha", num: true }, { t: "Vale la cosecha", num: true }, { t: "Utilidad", num: true }, { t: "Utilidad por ha", num: true }],
    filas: ciclo.parcelas.map(p => [p.suelta ? `${p.nombre} (trabajos sueltos)` : p.nombre, p.ha == null ? "falta" : n(p.ha, 2), $(p.costo), $(p.porHa), n(p.kg), n(p.kgHa), $(p.valorCosecha), $(p.utilidad), $(p.utilidadHa)]) } });
  for (const cu of a.cultivos) for (const c of (todos ? cu.comparacionesTodas : cu.comparaciones)) secciones.push({ titulo: `${c.despues} contra ${c.antes}`, sub: true, tabla: {
    columnas: [{ t: "Actividad" }, { t: c.antes, num: true }, { t: c.despues, num: true }, { t: "Cambio", num: true }],
    filas: [...c.subieron, ...c.bajaron].map(x => [x.actividad, $(x.antes), $(x.despues), $(x.cambio)]), total: ["Total " + (c.porHa ? "por hectárea" : ""), $(c.totalAntes), $(c.totalDespues), $(c.cambio)] }, notas: [`Comparado ${c.base}. Registros de ${c.antes}: ${c.tramoAntes.desde} a ${c.tramoAntes.hasta}; de ${c.despues}: ${c.tramoDespues.desde} a ${c.tramoDespues.hasta}.`] });
  if (presupuesto?.ok) secciones.push({ titulo: `Presupuesto · ${presupuesto.cultivo}`, tabla: {
    columnas: [{ t: "Actividad" }, { t: "Por hectárea", num: true }, { t: presupuesto.hectareas ? `${n(presupuesto.hectareas, 2)} ha` : "Total", num: true }],
    filas: presupuesto.renglones.map(r => [r.actividad, $(r.porHa), $(r.total)]), total: ["Total", $(presupuesto.porHa), $(presupuesto.total)] }, notas: [presupuesto.dice] });
  for (const c of a.ciclos.filter(x => x.estado === "incompleto")) { const e = estimacionDeLoFaltante(c, { cultivos: a.cultivos }); if (!e.ok) continue;
    secciones.push({ titulo: `Lo que faltó capturar · ${c.nombre} (estimado)`, sub: true, tabla: { columnas: [{ t: "Momento" }, { t: "Registrado", num: true }, { t: "Con otro ciclo", num: true }, { t: "Omitido", num: true }],
      filas: e.momentos.map(m => [MOMENTOS_DEL_CICLO[m.momento], $(m.registrado), $(m.estimado), $(m.omitido)]), total: ["Total", $(e.registrado), "", $(e.omitido)] }, notas: [`Incompleto porque ${c.porqueIncompleto.join("; ")}.`, e.dice] }); }
  return { titulo: "Para decidir", periodo: todos ? "Todo lo registrado" : "Ciclos capturados desde su inicio", secciones, notas: [
    "El costo por hectárea usa las hectáreas de la siembra de ese ciclo en el Calendario (o las de la parcela). Sin ellas no se calcula: se dice cuáles faltan. Una parcela con menos de la décima parte por hectárea que la que más llevó, sin cosecha ni ventas, son trabajos sueltos: su costo cuenta, sus hectáreas no.",
    "Lo que vale la cosecha sale de las salidas por báscula (kilos por precio de cada categoría). Es el costo directo." ] };
}

// Las hectáreas que faltan se ponen AQUÍ (23 dic): la parcela puede ser una que ya no se trabaja, y ésas no se abren en Parcelas
// ni las pregunta el inicio. Es la misma respuesta de «¿Cuántas hectáreas tiene…?», con sus mismos cuidados.
function PonerHectareas({ parcelas, data, upd, session }) {
  const [v, setV] = useState({});
  const guardar = (p) => {
    const r = contestar({ clase: "hectareas", sobre: { sec: "parcelas", id: p.id, nombre: p.nombre } }, { hectareas: v[p.id] }, { data, quien: quienDe(session), hoy: today() });
    if (r.ok) for (const x of r.escribir) upd(x.sec, x.registro);
    avisar(r.dice);
  };
  return (
    <div role="group" aria-label="Poner las hectáreas que faltan" style={{ marginTop: 6 }}>
      {parcelas.map(p => (
        <div key={p.id} style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 6 }}>
          <span className="text-sm" style={{ flex: 1, minWidth: 0 }}>{p.nombre}</span>
          <input className="inp" type="number" inputMode="decimal" min="0" step="0.01" placeholder="ha" aria-label={`Hectáreas de ${p.nombre}`} style={{ width: 84 }} value={v[p.id] ?? ""} onChange={e => setV(x => ({ ...x, [p.id]: e.target.value }))} />
          <button className="btn btn-outline btn-sm" style={{ width: "auto", minHeight: 44 }} aria-label={`Guardar las hectáreas de ${p.nombre}`} disabled={!v[p.id]} onClick={() => guardar(p)}>Guardar</button>
        </div>))}
    </div>);
}

export default function ParaDecidir({ data, upd, session }) {
  const renglones = useRenglonesConCiclo(data);
  const nombreParcela = (id) => (data.parcelas || []).find(p => p.id === id)?.nombre || "Parcela que ya no está en el catálogo";
  const a = useMemo(() => {
    const salidas = salidasDe(data.eventos || []);
    const rsS = renglonesConCiclo(salidas.map(renglonDeSalida), { siembras: data.siembras || [] });
    return analisisDelRancho(renglones, { siembras: data.siembras || [], parcelas: data.parcelas || [], salidas, renglonesDeSalidas: rsS, nombreParcela, hoy: today() });
  }, [renglones, data.siembras, data.parcelas, data.eventos]);
  const [todos, setTodos] = useState(false);
  const incompletos = a.ciclos.filter(c => c.estado === "incompleto");
  const visibles = todos ? a.ciclos : a.ciclos.filter(c => c.estado !== "incompleto");
  const [cicloK, setCicloK] = useState("");
  const ciclo = a.ciclos.find(c => c.clave === cicloK) || [...visibles].sort((x, y) => y.costo - x.costo)[0] || [...a.ciclos].sort((x, y) => y.costo - x.costo)[0] || null;
  const [cultivoP, setCultivoP] = useState(""); const [haP, setHaP] = useState(""); const [base, setBase] = useState([]);
  const cultP = cultivoP || a.cultivos[0]?.cultivo || "";
  const pres = cultP ? presupuestoDe(cultP, { cultivos: a.cultivos, hectareas: Number(haP) || 0, ciclos: base.length ? base : null }) : null;
  const [hoja, setHoja] = useState(null);
  const puedePoner = !!upd && ["admin", "agronomo"].includes(session?.role);
  const sinHa = [...new Map(visibles.flatMap(c => c.sinHa).filter(p => (data.parcelas || []).some(x => x.id === p.id)).map(p => [p.id, p])).values()];
  if (!a.ciclos.length) return <div className="card"><div className="text-sm text-muted">Todavía no hay costos con su ciclo para analizar.</div></div>;
  const caras = ciclo ? parcelasCaras(ciclo) : [];
  return (<>
    <div className="card ancha" aria-label="Costo por hectárea">
      <div className="flex-b" style={{ alignItems: "center", gap: 8 }}>
        <div className="card-title" style={{ marginBottom: 0 }}>Costo por hectárea de cada ciclo</div>
        <button className="btn btn-outline btn-sm boton-pdf" onClick={() => setHoja(hojaParaDecidir(a, { ciclo, presupuesto: pres, todos }))}>PDF</button>
      </div>
      <div className="text-xs text-muted" style={{ margin: "4px 0 8px" }}>Mano de obra, insumos (fertilizantes y agroquímicos), maquinaria y combustible, y demás gastos, entre las hectáreas sembradas de ese ciclo.</div>
      <div style={{ overflowX: "auto" }}><table className="pos-val"><thead><tr><th>Ciclo</th><th className="num">Hectáreas</th><th className="num">Costo</th><th className="num">Por hectárea</th>{Object.values(CONCEPTOS_DE_COSTO).map(t => <th key={t} className="num">{t.split(" (")[0]} /ha</th>)}<th className="num">Kg/ha</th></tr></thead>
        <tbody>{visibles.map(c => <tr key={c.clave}><td>{c.nombre}<div className="text-xs" style={{ color: c.estado === "incompleto" ? "var(--gold)" : "var(--text-muted)" }}>{ESTADOS_DE_CICLO[c.estado]}</div></td><td className="num">{c.ha == null ? <span className="text-xs" style={{ color: "var(--gold)" }}>faltan</span> : n(c.ha, 2)}</td><td className="num">{fmt(c.costo)}</td><td className="num"><b>{c.porHa == null ? "—" : fmt(c.porHa)}</b></td>
          {Object.keys(CONCEPTOS_DE_COSTO).map(k => <td key={k} className="num">{c.conceptosHa ? fmt(c.conceptosHa[k]) : "—"}</td>)}<td className="num">{n(c.kgHa)}</td></tr>)}</tbody></table></div>
      {!visibles.length && <div className="text-sm text-muted" style={{ marginTop: 6 }}>Ningún ciclo está capturado desde su inicio todavía.</div>}
      <label className="text-sm" style={{ display: "flex", gap: 6, alignItems: "center", marginTop: 8 }}><input type="checkbox" checked={todos} onChange={e => setTodos(e.target.checked)} /> Ver también los ciclos incompletos ({incompletos.length})</label>
      <div className="text-xs text-muted">De entrada sólo salen los ciclos capturados desde su inicio: completos, o en proceso. Los incompletos no se comparan ni sirven para presupuestar.</div>
      {visibles.some(c => c.faltanHa.length) && <div className="text-xs" style={{ color: "var(--gold)", marginTop: 6 }} role="status">
        Sin hectáreas no hay costo por hectárea (no se supone ninguna). Faltan: {[...new Set(visibles.flatMap(c => c.faltanHa))].join(", ")}. {puedePoner ? "Ponlas aquí:" : "Se ponen en el Calendario (la superficie de la siembra) o en la parcela."}</div>}
      {puedePoner && sinHa.length > 0 && <PonerHectareas parcelas={sinHa} data={data} upd={upd} session={session} />}
      {visibles.some(c => c.sueltas.length) && <div className="text-xs text-muted" style={{ marginTop: 6 }} aria-label="Parcelas con trabajos sueltos">
        {visibles.filter(c => c.sueltas.length).map(c => <div key={c.clave}>{c.nombre}: {DE_SUELTAS(c)}</div>)}</div>}
    </div>

    <div className="card ancha" aria-label="Rentabilidad por parcela">
      <div className="card-title">Rentabilidad por parcela</div>
      <select className="inp" aria-label="Ciclo" value={ciclo?.clave || ""} onChange={e => setCicloK(e.target.value)} style={{ marginBottom: 8 }}>
        {a.ciclos.map(c => <option key={c.clave} value={c.clave}>{c.nombre}{c.estado === "incompleto" ? " (incompleto)" : ""}</option>)}
      </select>
      {ciclo && <div style={{ overflowX: "auto" }}><table className="pos-val"><thead><tr><th>Parcela</th><th className="num">Ha</th><th className="num">Costo</th><th className="num">Por ha</th><th className="num">Kg/ha</th><th className="num">Vale la cosecha</th><th className="num">Utilidad</th><th className="num">Utilidad/ha</th></tr></thead>
        <tbody>{ciclo.parcelas.map(p => <tr key={p.parcelaId} style={p.suelta ? { opacity: .7 } : undefined}><td>{p.nombre}{p.suelta ? <span className="text-xs text-muted"> · trabajos sueltos</span> : null}{p.vsPromedio && p.vsPromedio >= 1.15 ? <span className="text-xs" style={{ color: "var(--danger)" }}> · {Math.round((p.vsPromedio - 1) * 100)}% arriba del promedio</span> : null}</td>
          <td className="num">{p.ha == null ? "—" : n(p.ha, 2)}</td><td className="num">{fmt(p.costo)}</td><td className="num">{p.porHa == null ? "—" : fmt(p.porHa)}</td><td className="num">{n(p.kgHa)}</td>
          <td className="num">{p.valorCosecha == null ? "—" : fmt(p.valorCosecha)}</td><td className="num">{p.utilidad == null ? "—" : fmt(p.utilidad)}</td><td className="num">{p.utilidadHa == null ? "—" : fmt(p.utilidadHa)}</td></tr>)}</tbody></table></div>}
      {ciclo && ciclo.sinParcela > 0 && <div className="text-xs text-muted" style={{ marginTop: 4 }}>Además {fmt(ciclo.sinParcela)} del ciclo sin parcela (bodega, días sin lugar): cuentan en el ciclo, no en una parcela.</div>}
      {ciclo && !ciclo.parcelas.some(p => p.valorCosecha != null || p.ingresos) && <div className="text-xs" style={{ color: "var(--gold)", marginTop: 4 }}>De este ciclo no hay salidas por báscula ni ventas con parcela: lo que produjo y lo que vale no se sabe todavía.</div>}
      {caras.length > 0 && <div className="text-sm" style={{ marginTop: 8 }} aria-label="Parcelas caras"><b>Más caras que el promedio del ciclo:</b> {caras.map(p => `${p.nombre} (${p.porQue})`).join(" · ")}</div>}
    </div>

    <div className="card ancha" aria-label="Comparar ciclos">
      <div className="card-title">Comparar ciclos y qué disparó el costo</div>
      {a.cultivos.every(c => !(todos ? c.comparacionesTodas : c.comparaciones).length) && <div className="text-sm text-muted">Todavía no hay dos ciclos del mismo cultivo capturados desde su inicio para comparar.</div>}
      {a.cultivos.flatMap(cu => (todos ? cu.comparacionesTodas : cu.comparaciones).map(c => <div key={c.antes + c.despues} className="dis-grupo" style={{ marginBottom: 8 }}>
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
        return <button key={c.clave} className={`dis-chip${on ? " on" : ""}`} aria-pressed={on} disabled={!c.ha || (c.estado === "incompleto" && !todos)} onClick={() => setBase(on ? base.filter(x => x !== c.clave) : [...base, c.clave])}>{c.nombre}{c.ha ? (c.estado === "completo" ? "" : ` (${ESTADOS_DE_CICLO[c.estado].toLowerCase()})`) : " (sin ha)"}</button>; })}</div>
      {pres && (pres.ok ? <>
        <div style={{ overflowX: "auto" }}><table className="pos-val"><thead><tr><th>Actividad</th><th className="num">Por hectárea</th><th className="num">{pres.hectareas ? `${n(pres.hectareas, 2)} ha` : "Total"}</th></tr></thead>
          <tbody>{pres.renglones.map(r => <tr key={r.actividad}><td>{r.actividad}</td><td className="num">{fmt(r.porHa)}</td><td className="num">{r.total == null ? "—" : fmt(r.total)}</td></tr>)}
            <tr><td><b>Total</b></td><td className="num"><b>{fmt(pres.porHa)}</b></td><td className="num"><b>{pres.total == null ? "—" : fmt(pres.total)}</b></td></tr></tbody></table></div>
        <div className="text-xs text-muted" style={{ marginTop: 4 }}>{pres.dice}</div></> : <div className="text-sm" style={{ color: "var(--gold)" }} role="status">{pres.dice}</div>)}
    </div>
    {incompletos.length > 0 && <div className="card ancha" aria-label="Lo que faltó capturar">
      <div className="card-title">Lo que faltó capturar (estimado)</div>
      <div className="text-xs text-muted" style={{ marginBottom: 8 }}>De cada ciclo incompleto: por qué lo es y, cuando hay con qué, cuánto costaría lo que no se capturó si cada momento hubiera costado por hectárea lo mismo que en otro ciclo del mismo cultivo capturado desde su inicio. Es una estimación: no se suma a lo registrado.</div>
      {incompletos.map(c => { const e = estimacionDeLoFaltante(c, { cultivos: a.cultivos });
        return <div key={c.clave} className="dis-grupo" style={{ marginBottom: 8 }}>
          <div className="flex-b"><b>{c.nombre}</b><span>{fmt(c.costo)} registrado</span></div>
          <div className="text-xs text-muted">Incompleto porque {c.porqueIncompleto.join("; ")}.</div>
          {e.ok ? <>
            <table className="pos-val" style={{ marginTop: 4 }}><thead><tr><th>Momento</th><th>Registrado</th><th>Con otro ciclo</th><th>Omitido</th></tr></thead>
              <tbody>{e.momentos.map(m => <tr key={m.momento}><td>{MOMENTOS_DEL_CICLO[m.momento]}</td><td>{fmt(m.registrado)}</td><td>{m.estimado == null ? "—" : fmt(m.estimado)}</td><td>{m.omitido == null ? "—" : fmt(m.omitido)}</td></tr>)}
                <tr className="fuerte"><td>Total</td><td>{fmt(e.registrado)}</td><td></td><td>{fmt(e.omitido)}</td></tr></tbody></table>
            <div className="text-xs text-muted">{e.dice}{e.sinBase.length ? ` Sin referencia todavía: ${e.sinBase.map(k => MOMENTOS_DEL_CICLO[k].toLowerCase()).join(", ")}.` : ""}</div>
          </> : <div className="text-xs" style={{ color: "var(--gold)" }}>{e.dice}</div>}
        </div>; })}
    </div>}
    {hoja && <HojaPdf hoja={hoja} quien={session?.nombre || ""} onCerrar={() => setHoja(null)} />}
  </>);
}

// La pantalla «ResumenSemanal» y lo que sólo ella usa. Salió de App.jsx TAL CUAL (etapa 3 de docs/PARTIR-APP.md): se baja hasta
// que se abre (src/perezosa.jsx). Lo que comparte con otras pantallas lo trae de ../piezas.jsx.
import { cosechadoEntre } from "../porCiclo.js";
import { loTrabajado } from "../loTrabajado.js";
import { useMemo, useState } from "react";
import { Ic } from "../icons.jsx";
import { fmt, sumarDinero, delRancho, estaCritico, periodoCorto, Alza, fechaDicha, diasConNombre } from "../calculos";
import { periodosDelInicio } from "../periodos.js";
import { fueraDeLosCiclos } from "../cuentas.js";
import { costoDe, ingresosDe, vendidoDe, gastadoDe, dineroDe, today, GraficaBarras, useCiclosDelRancho } from "../piezas.jsx";

// Barras dobles por categoría (ej. ingresos vs egresos por mes).
function GraficaBarrasPar({ items, leyendaA = "A", leyendaB = "B", colorA = "var(--safe)", colorB = "var(--red)", formato = fmt }) {
  const filas = (items || []).filter(x => (x.a || 0) > 0 || (x.b || 0) > 0);
  if (!filas.length) return null;
  const max = Math.max(...filas.map(x => Math.max(x.a || 0, x.b || 0)));
  return (
    <div>
      <div className="text-xs" style={{ marginBottom: 8, display: "flex", flexWrap: "wrap", gap: "2px 14px" }}>
        <span><span style={{ display: "inline-block", width: 9, height: 9, borderRadius: 3, background: colorA, marginRight: 5 }} />{leyendaA}</span>
        <span><span style={{ display: "inline-block", width: 9, height: 9, borderRadius: 3, background: colorB, marginRight: 5 }} />{leyendaB}</span>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 9 }}>
        {filas.map((x, i) => (
          <div key={i}>
            <div className="text-xs text-muted" style={{ marginBottom: 2 }}>{x.label}</div>
            <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 3 }}>
              <div style={{ flex: 1, height: 8, borderRadius: 6, background: "rgba(255,255,255,.06)" }}>
                <div style={{ height: "100%", borderRadius: 6, width: `${max > 0 ? ((x.a || 0) / max) * 100 : 0}%`, background: colorA }} />
              </div>
              <span className="text-xs" style={{ fontWeight: 700, minWidth: 64, textAlign: "right" }}>{formato(x.a || 0)}</span>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <div style={{ flex: 1, height: 8, borderRadius: 6, background: "rgba(255,255,255,.06)" }}>
                <div style={{ height: "100%", borderRadius: 6, width: `${max > 0 ? ((x.b || 0) / max) * 100 : 0}%`, background: colorB }} />
              </div>
              <span className="text-xs" style={{ fontWeight: 700, minWidth: 64, textAlign: "right" }}>{formato(x.b || 0)}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
function ResumenSemanal({ incrustado, data, onClose }) {
  const R = useCiclosDelRancho(data), general = useMemo(() => fueraDeLosCiclos(data).monto, [data]);
  // LA MISMA SEMANA QUE EN EL INICIO (24 dic): de lunes a hoy, o la pasada completa. Aquí eran los últimos siete días con el título de «Esta semana»: las dos
  // pantallas decían cifras distintas, y entre lunes y viernes ésta traía la raya del sábado anterior.
  const [cual, setCual] = useState("semana"), hoyStr = today(), semanas = periodosDelInicio(hoyStr).filter(p => p.id === "semana" || p.id === "semana_pasada"), { desde, hasta } = semanas.find(p => p.id === cual);
  const enSemana = f => f && f >= desde && f <= hasta;

  // Las actividades que de verdad cuentan (con la mano de obra del checador, las cuadrillas y el almacén) y la cuenta del
  // cierre de mes (`costoDe`): antes se sumaban las compras para el almacén como gasto y otra vez al usarse.
  // También el trabajo de El día y del checador (antes se quitaba de esta lista y la semana salía sin trabajo, 23 dic).
  // Es la misma cuenta que contesta el asistente («¿qué se hizo esta semana?»): en días y personas, no en renglones (25 dic: «Encostalar 9 veces»).
  const trabajado = useMemo(() => loTrabajado(data, { desde, hasta, hoy: hoyStr }), [data, desde, hasta, hoyStr]);
  const semana = useMemo(() => costoDe(data, { desde, hasta }), [data, desde, hasta]);
  const ingSem = delRancho(vendidoDe(data)).filter(g => enSemana(g.fecha));
  const ingresosSemana = ingresosDe(data, desde, hasta);
  const balanceSemana = sumarDinero(ingresosSemana, -semana.rancho);
  // El dinero que cambió de mano esos días (el mismo flujo de Finanzas): pagar la raya no es otro costo, pero el dinero salió.
  const movido = useMemo(() => { const l = dineroDe(data).movs.filter(m => m.fecha >= desde && m.fecha <= hasta), S = (f) => sumarDinero(l.filter(f).map(m => m.monto)); return { entro: S(m => m.lado === "entra"), salio: S(m => m.lado === "sale"), nomina: S(m => m.lado === "sale" && m.grupo === "nomina") }; }, [data, desde, hasta]);

  const cosecha = cosechadoEntre(data, desde, hasta);

  // Pendientes que requieren atención
  const incPend = (data.incidencias || []).filter(i => i.estado === "pendiente").length;
  const comprasPend = (data.compras || []).filter(c => c.estado === "pendiente").length;
  const stockBajo = (data.inventario || []).filter(estaCritico).length;
  const tareasPend = (data.tareas || []).filter(t => t.estado === "pendiente").length;

  return (
    <div>
      {!incrustado && (<div className="top-bar">
        <button className="btn-ghost" onClick={onClose}>‹</button>
        <h2>Resumen semanal</h2>
      </div>)}
      <div className={incrustado ? undefined : "section-pad"}>
        <div className="tabs-pill" role="group" aria-label="De qué semana">{semanas.map(p => <button key={p.id} className={`tab-pill${cual === p.id ? " active" : ""}`} aria-pressed={cual === p.id} onClick={() => setCual(p.id)}>{p.nombre}</button>)}</div>
        <div className="text-xs text-muted mb-3" style={{ paddingLeft: 4 }}>{Alza(periodoCorto(desde, hasta))}</div>

        <div className="stat-row">
          <div className="stat-card wide">
            <div className="stat-label">Balance de la semana</div>
            <div className="stat-val" style={{ fontSize: 26, color: balanceSemana >= 0 ? "var(--safe)" : "var(--red)" }}>{fmt(balanceSemana)}</div>
            <div className="stat-sub">Ingresos {fmt(ingresosSemana)} · Costos y gastos {fmt(semana.rancho)}</div>
            {semana.paraAlmacen > 0 && <div className="stat-sub">Comprado para el almacén: {fmt(semana.paraAlmacen)} (cuenta cuando se usa)</div>}
            {(movido.entro > 0 || movido.salio > 0) && <div className="stat-sub" aria-label="Dinero que se movió en la semana">Dinero que entró {fmt(movido.entro)} · que salió {fmt(movido.salio)}{movido.nomina > 0 ? ` (nómina ${fmt(movido.nomina)})` : ""}</div>}
          </div>
        </div>
        <div className="stat-row">
          <div className="stat-card"><div className="stat-label">Días con trabajo</div><div className="stat-val" style={{ fontSize: 20 }}>{trabajado.dias}</div>{trabajado.gente > 0 && <div className="stat-sub">{trabajado.gente > 1 ? `hasta ${trabajado.gente} personas en un día` : "1 persona"}</div>}</div>
          <div className="stat-card"><div className="stat-label">Cosechado</div><div className="stat-val" style={{ fontSize: 16 }}>{cosecha.dice}</div>{cosecha.de && <div className="stat-sub">{cosecha.de}</div>}</div>
        </div>

        {(incPend > 0 || comprasPend > 0 || stockBajo > 0 || tareasPend > 0) && (
          <div className="card" style={{ borderColor: "var(--gold)" }}>
            <div className="card-title">Requiere tu atención</div>
            {comprasPend > 0 && <div className="flex-b" style={{ padding: "5px 0" }}><span className="text-sm">Compras por aprobar</span><span className="badge badge-gold">{comprasPend}</span></div>}
            {incPend > 0 && <div className="flex-b" style={{ padding: "5px 0" }}><span className="text-sm">Incidencias pendientes</span><span className="badge badge-gold">{incPend}</span></div>}
            {stockBajo > 0 && <div className="flex-b" style={{ padding: "5px 0" }}><span className="text-sm">Insumos con stock bajo</span><span className="badge badge-red">{stockBajo}</span></div>}
            {tareasPend > 0 && <div className="flex-b" style={{ padding: "5px 0" }}><span className="text-sm">Tareas sin completar</span><span className="badge badge-gold">{tareasPend}</span></div>}
          </div>
        )}

        <div className="card">
          <div className="card-title">Trabajo realizado {cual === "semana" ? "esta semana" : "la semana pasada"}</div>
          {trabajado.lista.length === 0 && <div className="text-muted text-sm">Sin actividades registradas {cual === "semana" ? "esta semana" : "la semana pasada"}</div>}
          {trabajado.lista.map(x => (
            <div key={`${x.tipo}|${x.donde}`} className="flex-b" style={{ padding: "6px 0", borderBottom: "1px solid var(--border)", gap: 10 }}>
              <span className="text-sm" style={{ minWidth: 0 }}>{x.tipo}<div className="text-xs text-muted">{x.donde === "Sin parcela" ? "sin decir en qué parcela" : x.donde}{x.sinHoras ? " · todavía sin sus horas" : ""}</div></span>
              <span className="text-sm" style={{ textAlign: "right", flexShrink: 0 }}>{x.dias ? <><b>{x.dias} {x.dias === 1 ? "día" : "días"}</b><div className="text-xs text-muted">{x.mas > 1 ? `${x.dias > 1 ? "hasta " : ""}${x.mas} personas` : "1 persona"}</div></> : <span className="text-xs text-muted">sin decir qué días</span>}</span>
            </div>
          ))}
          {trabajado.sinHoras.length > 0 && <div className="text-xs" style={{ marginTop: 6, color: "var(--gold)" }}>El {diasConNombre(trabajado.sinHoras)} hay gente en la tabla sin entrada ni salida: su costo todavía no está en el balance.</div>}
          {trabajado.sinDias.cuantos > 0 && <div className="text-xs text-muted" style={{ marginTop: 6 }}>Aparte, en la raya {trabajado.sinDias.cuantos === 1 ? "hay un pago" : `hay ${trabajado.sinDias.cuantos} pagos`} por {fmt(trabajado.sinDias.monto)} que no {trabajado.sinDias.cuantos === 1 ? "dice" : "dicen"} de qué días ni qué se hizo.</div>}
        </div>

        {ingSem.length > 0 && (
          <div className="card">
            <div className="card-title">Ventas e ingresos de la semana</div>
            {ingSem.map(g => (
              <div key={g.id} className="list-item">
                <div className="li-icon" style={{ background: "rgba(132,192,1,.12)" }}><Ic e="📈" /></div>
                <div className="li-body"><div className="li-title">{g.concepto}</div><div className="li-sub">{fechaDicha(g.fecha)} · {g.cliente || "—"}</div></div>
                <div className="li-right"><div className="li-val" style={{ color: "var(--safe)" }}>{fmt(g.monto)}</div></div>
              </div>
            ))}
          </div>
        )}

        {/* Panorama de meses: ingresos vs gastos, para ver la película completa */}
        {(() => {
          // Cada mes con la cuenta del cierre de mes (`costoDe`): antes sumaba la compra para el almacén y otra vez su uso.
          const conAlgo = new Set([...delRancho(vendidoDe(data)), ...delRancho(gastadoDe(data)), ...(data.actividadesContables || data.actividades || [])].map(x => (x.fecha || "").slice(0, 7)).filter(m => /^\d{4}-\d{2}$/.test(m) && m <= hoyStr.slice(0, 7)));
          const MESES = ["", "Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];
          const items = [...conAlgo].sort().slice(-6)
            .map(m => ({ label: `${MESES[parseInt(m.slice(5), 10)] || m.slice(5)} ${m.slice(2, 4)}`, a: ingresosDe(data, `${m}-01`, `${m}-31`), b: costoDe(data, { mes: m }).rancho }));
          if (items.length < 2) return null;
          return (
            <div className="card">
              <div className="card-title">Ingresos vs gastos por mes</div>
              <GraficaBarrasPar items={items} leyendaA="Ingresos" leyendaB="Costos y gastos (como en el cierre de mes)" />
            </div>
          );
        })()}

        {/* Costo por cultivo: la MISMA cuenta que «Resultado por ciclo» de Finanzas (src/ciclosDelRancho.js). Aquí había otra, que
            sólo miraba el ciclo de la parcela: el chile salía en una sexta parte y «fuera de un ciclo» era un tercio (23 dic). */}
        {(() => {
          const por = new Map(); for (const c of R.ciclos) por.set(c.cultivo, sumarDinero(por.get(c.cultivo) || 0, c.costo));
          const datos = [...por].map(([label, valor]) => ({ label, valor })).concat({ label: "Sin cultivo dicho", valor: R.sinCultivo.costo }, { label: "General del rancho", valor: general }).filter(d => d.valor > 0).sort((a, b) => b.valor - a.valor);
          if (datos.length < 2) return null;
          return (
            <div className="card" aria-label="Costo por cultivo">
              <div className="card-title">Costo por cultivo</div>
              <div className="text-xs text-muted mb-2">Todo lo registrado: suma los costos y gastos de siempre en Finanzas → Resultados. «Sin cultivo dicho» es el trabajo general, las ausencias pagadas y lo que nadie ha dicho de qué cultivo es; «General del rancho», las prestaciones y los gastos que no son de campo.</div>
              <GraficaBarras datos={datos} formato={fmt} suma maxBarras={12} />
            </div>
          );
        })()}
      </div>
    </div>
  );
}

export default ResumenSemanal;

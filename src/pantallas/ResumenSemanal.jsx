// La pantalla «ResumenSemanal» y lo que sólo ella usa. Salió de App.jsx TAL CUAL (etapa 3 de docs/PARTIR-APP.md): se baja hasta
// que se abre (src/perezosa.jsx). Lo que comparte con otras pantallas lo trae de ../piezas.jsx.
import { registrosVivos } from "../calculos.js";
import { useMemo } from "react";
import { resultadoPorCultivo } from "../ciclos.js";
import { Ic } from "../icons.jsx";
import { fmt, fmtN, sumarDinero, sumarDias, delRancho, estaCritico } from "../calculos";
import { costoDe, ingresosDe, vendidoDe, gastadoDe, dineroDe, today, costoActividad, GraficaBarras } from "../piezas.jsx";

// Barras dobles por categoría (ej. ingresos vs egresos por mes).
function GraficaBarrasPar({ items, leyendaA = "A", leyendaB = "B", colorA = "var(--safe)", colorB = "var(--red)", formato = fmt }) {
  const filas = (items || []).filter(x => (x.a || 0) > 0 || (x.b || 0) > 0);
  if (!filas.length) return null;
  const max = Math.max(...filas.map(x => Math.max(x.a || 0, x.b || 0)));
  return (
    <div>
      <div className="flex-b text-xs" style={{ marginBottom: 8 }}>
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
  const hoyStr = today();
  // La semana son SIEMPRE 7 días. Con toISOString() encogía a 6 a partir de
  // las 6 de la tarde, porque esa función devuelve UTC y el rancho va 6 h atrás.
  // Siete días contando hoy (antes eran ocho: del día de hace una semana al de hoy, los dos incluidos).
  const hace7 = sumarDias(hoyStr, -6);
  const enSemana = f => f && f >= hace7 && f <= hoyStr;

  // Las actividades que de verdad cuentan (con la mano de obra del checador, las cuadrillas y el almacén) y la cuenta del
  // cierre de mes (`costoDe`): antes se sumaban las compras para el almacén como gasto y otra vez al usarse.
  // También el trabajo de El día y del checador (antes se quitaba de esta lista y la semana salía sin trabajo, 23 dic).
  const actsSem = (data.actividadesContables || data.actividades || []).filter(a => enSemana(a.fecha) && (!a._deEventos || Number(a.costoMO) > 0));   // lo que sólo es un consumo del almacén no es trabajo
  const semana = useMemo(() => costoDe(data, { desde: hace7, hasta: hoyStr }), [data, hace7, hoyStr]);
  const ingSem = delRancho(vendidoDe(data)).filter(g => enSemana(g.fecha));
  const ingresosSemana = ingresosDe(data, hace7, hoyStr);
  const balanceSemana = sumarDinero(ingresosSemana, -semana.rancho);
  // El dinero que cambió de mano esos días (el mismo flujo de Finanzas): pagar la raya no es otro costo, pero el dinero salió.
  const movido = useMemo(() => { const l = dineroDe(data).movs.filter(m => m.fecha >= hace7 && m.fecha <= hoyStr), S = (f) => sumarDinero(l.filter(f).map(m => m.monto)); return { entro: S(m => m.lado === "entra"), salio: S(m => m.lado === "sale"), nomina: S(m => m.lado === "sale" && m.grupo === "nomina") }; }, [data, hace7, hoyStr]);

  // Cosecha de la semana
  let cosechaSemana = 0;
  (data.cosechas || []).forEach(c => registrosVivos(c).forEach(r => { if (enSemana(r.fecha)) cosechaSemana += parseFloat(r.cantidad) || 0; }));

  // Pendientes que requieren atención
  const incPend = (data.incidencias || []).filter(i => i.estado === "pendiente").length;
  const comprasPend = (data.compras || []).filter(c => c.estado === "pendiente").length;
  const stockBajo = (data.inventario || []).filter(estaCritico).length;
  const tareasPend = (data.tareas || []).filter(t => t.estado === "pendiente").length;

  // Actividad por tipo
  const porTipo = {};
  actsSem.forEach(a => { porTipo[a.tipo] = (porTipo[a.tipo] || 0) + 1; });
  const tiposOrden = Object.entries(porTipo).sort((a, b) => b[1] - a[1]);

  return (
    <div>
      {!incrustado && (<div className="top-bar">
        <button className="btn-ghost" onClick={onClose}>‹</button>
        <h2>Resumen semanal</h2>
      </div>)}
      <div className={incrustado ? undefined : "section-pad"}>
        <div className="text-xs text-muted mb-3" style={{ paddingLeft: 4 }}>Del {hace7} al {hoyStr}</div>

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
          <div className="stat-card"><div className="stat-label">Actividades</div><div className="stat-val" style={{ fontSize: 20 }}>{actsSem.length}</div></div>
          <div className="stat-card"><div className="stat-label">Cosechado</div><div className="stat-val" style={{ fontSize: 16 }}>{fmtN(cosechaSemana)}</div></div>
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
          <div className="card-title">Trabajo realizado esta semana</div>
          {tiposOrden.length === 0 && <div className="text-muted text-sm">Sin actividades registradas en la semana</div>}
          {tiposOrden.map(([tipo, n]) => (
            <div key={tipo} className="flex-b" style={{ padding: "6px 0", borderBottom: "1px solid var(--border)" }}>
              <span className="text-sm">{tipo}</span>
              <span className="text-sm font-bold">{n} {n === 1 ? "vez" : "veces"}</span>
            </div>
          ))}
        </div>

        {ingSem.length > 0 && (
          <div className="card">
            <div className="card-title">Ventas e ingresos de la semana</div>
            {ingSem.map(g => (
              <div key={g.id} className="list-item">
                <div className="li-icon" style={{ background: "rgba(132,192,1,.12)" }}><Ic e="📈" /></div>
                <div className="li-body"><div className="li-title">{g.concepto}</div><div className="li-sub">{g.fecha} · {g.cliente || "—"}</div></div>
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

        {/* Costo por cultivo: dónde se está yendo el dinero de trabajo */}
        {(() => {
          // El cultivo de cada trabajo es el del ciclo que tenía la parcela ESE DÍA (src/ciclos.js), como en Finanzas. Antes
          // sólo contaba las actividades ligadas a mano a una siembra y casi todo salía «sin cultivo ligado».
          const R = resultadoPorCultivo((data.actividadesContables || data.actividades || []).map(a => ({ tipo: "costo", monto: costoActividad(a), fecha: a.fecha, parcelaId: a.esBodega ? null : a.parcelaId, siembraId: a.siembraId,
            bodegaDe: a.esBodega && a.cultivoBodega && a.cultivoBodega !== "__general__" ? a.cultivoBodega : null, general: !!(a.esBodega && a.cultivoBodega === "__general__") })), data.siembras || []);
          const datos = [...R.cultivos.map(c => ({ label: c.cultivo, valor: Math.round(c.costo) })), { label: "Fuera de un ciclo", valor: Math.round(sumarDinero(R.sinCiclo.costo, R.sinParcela.costo)) }, { label: "Bodega general", valor: Math.round(R.general.costo) }]
            .filter(d => d.valor > 0).sort((a, b) => b.valor - a.valor);
          if (!datos.some(d => d.valor > 0) || datos.length < 2) return null;
          return (
            <div className="card">
              <div className="card-title">Costo de trabajo por cultivo</div>
              <div className="text-xs text-muted mb-2">Todo lo gastado en actividades, agrupado por cultivo (histórico completo).</div>
              <GraficaBarras datos={datos} formato={fmt} />
            </div>
          );
        })()}

        <div className="card" style={{ background: "rgba(228,178,63,.04)", border: "1px solid rgba(228,178,63,.15)" }}>
          <div className="text-xs text-muted">Este resumen cubre los últimos 7 días. Para el resultado de toda una temporada, usa el módulo Temporadas.</div>
        </div>
      </div>
    </div>
  );
}

export default ResumenSemanal;

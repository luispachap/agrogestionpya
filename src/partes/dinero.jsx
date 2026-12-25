// LAS PARTES DE FINANZAS QUE LEEN LA LISTA ÚNICA DEL DINERO (src/dineroMovido.js; Luis, 23 dic): el flujo de efectivo con la
// nómina por su nombre, el estado de resultados con de dónde sale cada cosa, y lo que entró a la caja de la raya sin decir
// qué fue. Aquí sólo se enseña y se contesta: ninguna cuenta se hace en la pantalla.
import { faltaLaBodega, DICE_SIN_LA_BODEGA } from "../bodegaYRancho.js";
import { useState, useMemo } from "react";
import { aguinaldoPorRegistrar } from "./aguinaldo.jsx";
import { fmt, fmtN, sumarDinero, periodoEnPalabras, fechaCorta, fechaDicha, enPlural } from "../calculos";
import { LLAVES } from "../supabase";
import { avisar } from "../avisar.js";
import { periodosDelInicio, periodoDe, PERIODO_DE_FABRICA } from "../periodos.js";
import { CLASES_DE_DINERO, GRUPOS_DE_DINERO, ventasPorBascula } from "../dineroMovido.js";
import { entregasPorBajar } from "../deudas.js";
import { decirQueEntro, QUE_ENTRO } from "../cajaRaya.js";
import { salidasDe } from "../salidas.js";
import { today, MESES, vendidoDe } from "../piezas.jsx";

const Fila = ({ t, v, sub, fuerte, color, chico }) => (
  <div className="flex-b" style={{ padding: chico ? "2px 0 2px 12px" : "4px 0", gap: 10, alignItems: "flex-start" }}>
    <span className={chico ? "text-xs text-muted" : fuerte ? "text-sm font-bold" : "text-sm text-muted"} style={{ minWidth: 0 }}>{t}{sub ? <span className="text-xs text-muted" style={{ display: "block" }}>{sub}</span> : null}</span>
    <span className={chico ? "text-xs" : `text-sm${fuerte ? " font-bold" : ""}`} style={{ flex: "0 0 auto", color }}>{fmt(v)}</span>
  </div>
);
const Nota = ({ children, ojo }) => <div className="text-xs" style={{ marginTop: 6, color: ojo ? "var(--gold)" : "var(--muted)" }}>{children}</div>;
const nombreMes = (k) => { const [y, m] = k.split("-"); return `${MESES[+m - 1]} ${y}`; };

// De cuándo es la cifra: el mismo botón (y la misma elección) que la utilidad del inicio, para que al tocarla abra lo mismo.
export function usePeriodoDeDinero() {
  const [id, setId] = useState(() => { try { return localStorage.getItem(LLAVES.periodoInicio) || PERIODO_DE_FABRICA; } catch { return PERIODO_DE_FABRICA; } });
  const escoger = (x) => { setId(x); try { localStorage.setItem(LLAVES.periodoInicio, x); } catch { /* sólo ahora */ } };
  return [periodoDe(id, today()), escoger];
}
export function PeriodoDeDinero({ periodo, escoger }) {
  return <div className="flex-b" style={{ gap: 10, marginBottom: 10, alignItems: "center" }}>
    <span className="text-xs text-muted" style={{ minWidth: 0 }}>{periodo.desde ? periodoEnPalabras(periodo.desde, periodo.hasta) : "Todo lo registrado"}</span>
    <select className="inp" aria-label="De cuándo es el reporte" value={periodo.id} onChange={e => escoger(e.target.value)} style={{ width: "auto", flex: "0 0 auto", minHeight: 40, padding: "4px 28px 4px 10px" }}>
      {periodosDelInicio(today()).map(p => <option key={p.id} value={p.id}>{p.id === "todo" ? "Todo lo registrado" : p.nombre}</option>)}
    </select>
  </div>;
}

// Lo que se vendió y no trajo dinero, y lo que falta por cobrar de la báscula, en ese periodo.
function ventasSinDinero(data, periodo) {
  const dentro = (f) => (!periodo.desde || f >= periodo.desde) && (!periodo.hasta || f <= periodo.hasta);
  const v = ventasPorBascula(salidasDe(data.eventos || []), data.ingresos || []).filter(x => x.venta != null && dentro(x.salida.fecha));
  return { adelanto: sumarDinero(v.filter(x => x.contraAdelanto).map(x => x.venta)), porCobrar: sumarDinero(v.map(x => x.falta)), sinDeuda: entregasPorBajar({ ventas: v, creditos: data.creditos || [], proveedores: data.proveedores || [] }).some(e => e.salidas.length && !e.creditos.length) };
}
// Lo que la bodega dice de antes de que la app tuviera lo del rancho, y a quién no le llega lo de la bodega.
export function NotaDeLaBodega({ data, session, que }) {
  const b = data.conLaBodega, a = b?.antes;
  if (!b?.hay) return faltaLaBodega(data, session?.role) ? <Nota>{DICE_SIN_LA_BODEGA}</Nota> : null;
  if (!a || !(a.vendido || a.entrego)) return null;
  return <Nota>{que === "flujo"
    ? <>Los libros de la bodega traen además del {fechaCorta(a.desde)} al {fechaCorta(a.hasta)}: le entregó {fmt(a.entrego)} al rancho y el rancho le prestó {fmt(a.presto)}. No entra aquí porque la app tiene la nómina del rancho desde el {fechaCorta(b.desde)}, y contar lo que entró sin lo que salió no diría la verdad.</>
    : <>Los libros de la bodega traen además del {fechaCorta(a.desde)} al {fechaCorta(a.hasta)}: tomó {fmt(a.vendido)} de producto del rancho. No entra aquí porque la app tiene la nómina del rancho desde el {fechaCorta(b.desde)}: contar esa venta sin sus costos daría una utilidad que no existe.</>}</Nota>;
}

/* ════════════ FLUJO DE EFECTIVO ════════════ */
export function FlujoDelRancho({ data, flujo, periodo, utilidad, session }) {
  const lados = (lado) => { const g = {}; for (const [k, v] of Object.entries(flujo.detalle)) if (flujo.lados[k] === lado) { const gr = CLASES_DE_DINERO[k]?.grupo || "gastos"; (g[gr] ||= []).push([k, v]); }
    return Object.entries(g).map(([gr, l]) => ({ gr, nombre: GRUPOS_DE_DINERO[gr], total: sumarDinero(l.map(x => x[1])), l: l.sort((a, b) => b[1] - a[1]) })).sort((a, b) => b.total - a.total); };
  const sin = ventasSinDinero(data, periodo), estimada = flujo.detalle.nomina_estimada || 0, noContado = flujo.noContado.filter(x => (!periodo.desde || x.fecha >= periodo.desde) && (!periodo.hasta || x.fecha <= periodo.hasta));
  const bloque = (titulo, lado, color) => { const gs = lados(lado); return gs.length > 0 && <div aria-label={titulo} style={{ marginBottom: 8 }}>
    <div className="text-xs font-bold" style={{ color, marginBottom: 2 }}>{titulo}</div>
    {gs.map(g => g.l.length === 1
      ? <Fila key={g.gr} t={g.nombre} sub={CLASES_DE_DINERO[g.l[0][0]].nombre} v={g.total} />
      : <div key={g.gr}><Fila t={g.nombre} v={g.total} />{g.l.map(([k, v]) => <Fila key={k} chico t={CLASES_DE_DINERO[k].nombre} v={v} />)}</div>)}
  </div>; };
  return (<>
    <div className="stat-row">
      <div className="stat-card"><div className="stat-label">Dinero que entró</div><div className="stat-val" style={{ fontSize: 17, color: "var(--safe)" }}>{fmt(flujo.ingresos)}</div></div>
      <div className="stat-card"><div className="stat-label">Dinero que salió</div><div className="stat-val" style={{ fontSize: 17, color: "var(--red)" }}>{fmt(flujo.egresos)}</div></div>
    </div>
    <div className="stat-row">
      <div className="stat-card wide">
        <div className="stat-label">Flujo neto acumulado</div>
        <div className="stat-val" style={{ fontSize: 26, color: flujo.neto >= 0 ? "var(--safe)" : "var(--red)" }}>{fmt(flujo.neto)}</div>
        <div className="stat-sub">Es dinero que se movió, no utilidad: la utilidad está en «Resultados» ({fmt(utilidad)}).</div>
      </div>
    </div>
    {flujo.meses.length > 0 && <div className="card" aria-label="En qué se movió el dinero">
      <div className="card-title">En qué se movió</div>
      {bloque("Entró", "ingresos", "var(--safe)")}
      {bloque("Salió", "egresos", "var(--red)")}
      {estimada > 0 && <Nota ojo>De la nómina, {fmt(estimada)} por transferencia son estimados: la raya en papel sólo trae el efectivo, y lo dispersado se calcula con la lista que se dio. Se corrige en Importar documentos, De la raya al costo.</Nota>}
      {flujo.detalle.abonos_prestamos > (flujo.detalle.prestamos_entregados || 0) && data.cajaRaya && <Nota>Entran más abonos de préstamos que préstamos: la raya anota cuando abonan y casi nunca cuando se les presta.</Nota>}
      {noContado.length > 0 && <Nota ojo>{noContado.length}{enPlural(" pago(s) de la raya no se cuenta(n) porque esa semana ya está pagada en la app. ", noContado.length)}{[...new Set(noContado.map(x => x.porque))].slice(0, 2).join(" ")}</Nota>}
      {sin.adelanto > 0 && <Nota>{fmt(sin.adelanto)} de ventas por báscula no trajeron dinero: se entregaron contra lo que el cliente ya había adelantado. Son ingreso (están en Resultados), no flujo.{sin.sinDeuda ? " Cuándo dio ese dinero no está capturado: se anota en Deudas y entonces el flujo lo trae el día que entró." : ""}</Nota>}
      {sin.porCobrar > 0 && <Nota ojo>Falta cobrar {fmt(sin.porCobrar)} de ventas por báscula. El cobro se registra en Salida por báscula.</Nota>}
      {flujo.ventasSinDinero > 0 && <Nota>Hay {fmt(flujo.ventasSinDinero)} de ventas cobradas en especie o a cuenta de una deuda: no son dinero que entró, por eso no están aquí (sí en Resultados).</Nota>}
      {flujo.fiado > 0 && <Nota>Además se compró fiado {fmt(flujo.fiado)}: es gasto (o está en el almacén) y se debe. El dinero sale cuando se le abona, en Deudas.</Nota>}
      <NotaDeLaBodega data={data} session={session} que="flujo" />
    </div>}
    <div className="card">
      <div className="card-title">Estado de flujo de efectivo por mes</div>
      {flujo.meses.length === 0 && <div className="text-muted text-sm">Sin movimientos registrados{periodo.desde ? " en ese periodo" : ""}</div>}
      {[...flujo.meses].reverse().map(m => (
        <div key={m.mes} style={{ borderBottom: "1px solid var(--border)", paddingBottom: 12, marginBottom: 12 }}>
          <div className="flex-b mb-2">
            <span className="font-bold text-sm">{nombreMes(m.mes)}</span>
            <span className="font-bold" style={{ color: m.neto >= 0 ? "var(--safe)" : "var(--red)", fontFamily: "'Plus Jakarta Sans',sans-serif" }}>{fmt(m.neto)}</span>
          </div>
          <div className="flex-b text-xs" style={{ marginBottom: 4 }}><span className="text-muted">↑ Ingresos</span><span style={{ color: "var(--safe)" }}>{fmt(m.ingresos)}</span></div>
          <div className="flex-b text-xs" style={{ marginBottom: 6 }}><span className="text-muted">↓ Egresos</span><span style={{ color: "var(--red)" }}>{fmt(m.egresos)}</span></div>
          <div className="text-xs text-muted" style={{ marginBottom: 4 }}>{Object.entries(m.detalle).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${CLASES_DE_DINERO[k]?.nombre || k} ${fmt(v)}`).join(" · ")}</div>
          <div className="text-xs text-muted">Saldo acumulado: <span className="font-bold" style={{ color: m.acumulado >= 0 ? "var(--safe)" : "var(--red)" }}>{fmt(m.acumulado)}</span></div>
        </div>
      ))}
    </div>
  </>);
}

/* ════════════ ESTADO DE RESULTADOS ════════════ */
export function EstadoDeResultados({ data, r, periodo, session, onIr }) {
  const deLaHoja = useMemo(() => aguinaldoPorRegistrar(data), [data]), ag = deLaHoja && (!periodo?.desde || (deLaHoja.fecha >= periodo.desde && deLaHoja.fecha <= (periodo.hasta || "9999"))) ? deLaHoja : null;   // sólo si ese periodo lo trae
  const linea = (l) => <div key={l.clave} style={{ padding: "4px 0" }}><div className="flex-b" style={{ gap: 10, alignItems: "flex-start" }}><span className="text-sm text-muted" style={{ minWidth: 0 }}>{l.nombre}{l.nota ? <div className="text-xs">{l.nota}</div> : null}</span><span className="text-sm" style={{ flex: "0 0 auto" }}>{fmt(l.monto)}</span></div>
    {(l.desglose || []).length > 0 && (l.desglose.length > 1 || l.desglose[0].clave !== "tecleada") && l.desglose.map(d => <Fila key={d.clave} chico t={d.nombre} v={d.monto} />)}</div>;
  // Lo que un rancho siempre gasta y en este periodo nadie capturó: la utilidad de verdad es menor. No se inventa cuánto.
  const v = (k) => r.lineas.find(l => l.clave === k)?.monto || 0, faltan = v("mo") > 0 ? [[v("insumos") + v("insumos_directos") + v("consumo_general") < 0.01 * v("mo"), "insumos (semilla, fertilizante, agroquímicos)"], [v("maq_cuota") + v("vehiculos") === 0, "diésel, refacciones ni taller"], [v("gastos") + v("gastos_parcela") === 0, "luz, fletes ni otros gastos"]].filter(x => x[0]).map(x => x[1]) : [];
  return (
    <div className="card" aria-label="Estado de resultados">
      <div className="card-title">Estado de resultados — {periodo.desde ? periodo.nombre : "General"}</div>
      <div className="flex-b" style={{ padding: "6px 0" }}><span className="text-sm">Ingresos totales</span><span className="text-sm font-bold" style={{ color: "var(--safe)" }}>{fmt(r.ingresos)}</span></div>
      {(r.lineasIngreso.length > 1 || r.lineasIngreso.some(l => l.clave !== "captura")) && r.lineasIngreso.map(l => <Fila key={l.clave} chico t={l.nombre} v={l.monto} />)}
      <div className="divider" style={{ margin: "8px 0" }} />
      <div className="text-xs font-bold" style={{ marginTop: 6 }}>Costos de producción</div>
      {r.produccion.filter(l => l.monto !== 0).map(linea)}
      <div className="flex-b" style={{ padding: "4px 0" }}><span className="text-sm">Suma de costos de producción</span><span className="text-sm font-bold">{fmt(r.costos)}</span></div>
      <div className="text-xs font-bold" style={{ marginTop: 6 }}>Gastos generales</div>
      {r.generales.filter(l => l.monto !== 0).map(linea)}
      <div className="flex-b" style={{ padding: "4px 0" }}><span className="text-sm">Suma de gastos generales</span><span className="text-sm font-bold">{fmt(r.gastos)}</span></div>
      <div className="divider" style={{ margin: "8px 0" }} />
      <div className="flex-b" style={{ padding: "4px 0" }}><span className="text-sm font-bold">Costos y gastos totales</span><span className="text-sm font-bold" style={{ color: "var(--red)" }}>{fmt(r.egresos)}</span></div>
      <div className="flex-b" style={{ padding: "10px 0 2px", borderTop: "2px solid var(--accent)", marginTop: 6 }}>
        <span className="font-bold font-syne">Utilidad neta</span>
        <span className="font-bold font-syne" style={{ fontSize: 18, color: r.utilidad >= 0 ? "var(--safe)" : "var(--red)" }}>{fmt(r.utilidad)}</span>
      </div>
      {faltan.length > 0 && <Nota ojo>Ojo: en este periodo nadie ha capturado {faltan.join("; ")}. Con ellos la utilidad sería menor.</Nota>}
      {ag && <Nota ojo>El aguinaldo de {ag.cuantas} {ag.cuantas === 1 ? "persona" : "personas"} que trae la hoja del {fechaCorta(ag.fecha)} ({fmt(ag.total)}) todavía no está registrado. {ag.salio > 0 ? `En el flujo ya salieron ${fmt(ag.salio)}. ` : ""}Aquí va lo que la app calcula que se generó; al registrarlo queda lo que de verdad se dio{onIr ? <>. <button className="acc-link" style={{ padding: 0 }} onClick={() => onIr("nomina", { tab: "prestaciones", abrir: "aguinaldo" })}>Registrarlo ›</button></> : ". Se registra en Pagos al personal."}</Nota>}
      {(r.iva?.n > 0 || r.iva?.regreso > 0) ? <Nota>Aparte van {fmt(r.iva.monto)} de IVA de {r.iva.n} {r.iva.n === 1 ? "factura" : "facturas"}: el rancho lo recupera, así que no es costo. {r.iva.regreso > 0 ? `Ya regresaron ${fmt(r.iva.regreso)}${r.iva.falta > 0 ? ` y faltan ${fmt(r.iva.falta)}` : ""}.` : 'Cuando lo regresen, anótalo en Ingresos como "Devolución de IVA".'}</Nota>
        : r.ivaEnElCosto > 0 && <Nota>Las facturas de aquí traen {fmt(r.ivaEnElCosto)} de IVA y cuenta como costo. Si el rancho lo recupera, dilo en Importar documentos → Facturas.</Nota>}
      <NotaDeLaBodega data={data} session={session} que="resultado" />
    </div>
  );
}

/* ════════════ LO QUE ENTRÓ A LA CAJA DE LA RAYA SIN DECIR QUÉ FUE ════════════ */
export function LoQueEntroALaRaya({ data, add, session }) {
  const lista = (data.cajaRaya?.porDecir || []).filter(x => !x.sinLado); if (!lista.length) return null;
  const puede = !!add && ["admin", "finanzas"].includes(session?.role), cultivos = [...new Set((data.cultivos || []).filter(c => c.activo !== false).map(c => c.nombre).filter(Boolean))].sort((a, b) => a.localeCompare(b, "es"));
  const decir = (x, valor) => { if (!valor) return; const [que, cultivo = ""] = valor.split("|");
    const r = decirQueEntro({ renglon: x, que, cultivo, quien: { id: session.id, nombre: session.nombre || "", rol: session.role }, cuando: new Date().toISOString(), fecha: today() });
    if (!r.ok) { avisar(r.dice); return; } add("eventos", r.evento); };
  return (
    <div className="card" style={{ borderColor: "var(--gold)" }} aria-label="Entró a la caja de la raya sin decir qué fue">
      <div className="flex-b"><span className="card-title" style={{ marginBottom: 0 }}>Entró a la caja de la raya y no dice qué fue</span><b>{fmt(sumarDinero(lista.map(x => x.monto)))}</b></div>
      <div className="text-xs text-muted" style={{ margin: "4px 0 8px" }}>La hoja de la raya anotó este dinero sin decir de quién ni por qué. Ya está en el flujo de efectivo (entró); no es ingreso hasta que alguien lo diga.</div>
      {lista.map(x => <div key={x.llave} style={{ borderTop: "1px solid var(--border-soft)", padding: "6px 0" }}>
        <div className="text-sm">"{x.concepto}" · <b>{fmt(x.monto)}</b><div className="text-xs text-muted">raya del {fechaCorta(x.fecha)}</div></div>
        {puede && <select className="inp" aria-label={`Qué fue ${x.concepto}`} value="" onChange={e => decir(x, e.target.value)}>
          <option value="">¿Qué fue?</option>
          <optgroup label="Una venta de…">{cultivos.map(c => <option key={c} value={`venta|${c}`}>{c}</option>)}<option value="venta|">otra cosa del rancho</option></optgroup>
          <option value="fondo">{QUE_ENTRO.fondo}</option><option value="prestamo">{QUE_ENTRO.prestamo}</option>
        </select>}
      </div>)}
    </div>
  );
}

/* ════════════ LO QUE CUENTA Y NO SE CAPTURA AQUÍ ════════════ */
// Las pestañas Ingresos y Egresos son lo CAPTURADO. Lo demás que cuenta se dice arriba, con cuánto es y dónde se ve: antes
// decía «Sin ingresos registrados» con el chile ya vendido por báscula.
export function LoQueCuentaSinCapturar({ data, lado, resultado, periodo, irA }) {
  const [abre, setAbre] = useState(false), dentro = (f) => (!periodo.desde || f >= periodo.desde) && (!periodo.hasta || f <= periodo.hasta);
  const ir = (p, t) => irA && <button className="btn btn-outline btn-sm" style={{ width: "auto", marginTop: 4 }} onClick={() => irA(p)}>{t}</button>;
  if (lado === "ingresos") {
    const v = vendidoDe(data).filter(g => g._de && dentro(g.fecha)); if (!v.length) return null;
    const de = (k) => v.filter(g => g._de === k), S = (l) => sumarDinero(l.map(g => g.monto)), b = de("bascula"), bo = de("bodega"), c = de("caja_raya");
    return <div className="card" aria-label="Ingresos que salen de otras pantallas"><div className="card-title">Ya cuentan y no se capturan aquí</div>
      {b.length > 0 && <><Fila t="Ventas por báscula" sub={`${b.length} ${b.length === 1 ? "salida" : "salidas"}, ${fmtN(b.reduce((s, g) => s + g.cantidad, 0))} kg`} v={S(b)} />{ir("salidas", "Ver las salidas")}</>}
      {bo.length > 0 && <><Fila t="Producto del rancho que tomó la bodega" sub={`${bo.length} días, de ${data.conLaBodega?.corte ? "la bodega" : "los libros de la bodega"}`} v={S(bo)} />{ir("caja-bodega", "Ver lo de la bodega")}</>}
      {c.length > 0 && <Fila t="Ventas que entraron a la caja de la raya" v={S(c)} />}
      <Nota>No las captures otra vez como ingreso: se contarían dos veces. El cobro de una salida por báscula se registra en esa salida.</Nota></div>;
  }
  const chicos = (data.egresosContables || []).filter(e => e._de === "caja_raya" && dentro(e.fecha)).sort((a, b) => b.fecha.localeCompare(a.fecha)), mo = resultado.produccion.find(l => l.clave === "mo")?.monto || 0;
  if (!chicos.length && !mo) return null;
  return <div className="card" aria-label="Gastos que salen de otras pantallas"><div className="card-title">Ya cuentan y no se capturan aquí</div>
    {mo > 0 && <Fila t="Nómina y mano de obra" sub="de la raya, de la asistencia y de las cuadrillas" v={mo} />}
    {chicos.length > 0 && <><Fila t="Gastos chicos de la caja de la raya" sub={`${chicos.length} renglones: gas, grúas, refacciones, lonches`} v={sumarDinero(chicos.map(e => e.monto))} />
      <button className="btn btn-outline btn-sm" style={{ width: "auto", marginTop: 4 }} aria-expanded={abre} onClick={() => setAbre(x => !x)}>{abre ? "Esconder" : "Ver uno por uno"}</button>
      {abre && <div style={{ marginTop: 6 }}>{chicos.map(e => <Fila key={e.id} chico t={`${fechaDicha(e.fecha)} · ${e.concepto}`} v={e.monto} />)}</div>}</>}
    <Nota>El pago a la gente no se captura como gasto: su costo ya cuenta el día que trabajó y el dinero sale en el flujo.</Nota></div>;
}

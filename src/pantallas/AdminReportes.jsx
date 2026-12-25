// La pantalla «AdminReportes» y lo que sólo ella usa. Salió de App.jsx TAL CUAL (etapa 3 de docs/PARTIR-APP.md): se baja hasta
// que se abre (src/perezosa.jsx). Lo que comparte con otras pantallas lo trae de ../piezas.jsx.
import { useState, useMemo } from "react";
import { costoCompleto, capturadoDespues } from "../indirectos.js";
import { cerrarMes, reabrirMes, estadoDeMes, ajustesPosteriores } from "../cierreMes.js";
import { conciliarMes } from "../conciliacion.js";
import { Ic } from "../icons.jsx";
import { fmt, fmtN, sumarDinero, sumarDias, periodoCorto, fechaCorta, fechaDicha, mesEnPalabras } from "../calculos";
import { estadoDeSiembra, enLaTierra } from "../siembras.js";
import { porCiclo, cuentasDe, analisisDe, directoYAjustes, porUnidad, vendidoSinCultivo } from "../porCiclo.js";
import { fueraDeLosCiclos } from "../cuentas.js";
import { costoDe, today, nombreDeSiembra, reporteSiembra, quienDe, puedeOp, seOfrece, PorValidar, CiclosDelRancho, useCiclosDelRancho, useRenglonesConCiclo, BotonPdf, HojaPdf } from "../piezas.jsx";
import { hojaDelCierre } from "../reportesPdf.js";
import { armarReporte, hojaDelDiseno, decirLoGeneral, opcionesDe, DIMENSIONES, DETALLES, CONCEPTOS, EXTRAS, renglonEnPalabras, PERIODOS, periodoDe, DISENO_INICIAL } from "../disenador.js";
import { MOMENTOS_DEL_CICLO, porParcelaYCiclo, nombreDelCultivo } from "../ciclosDelRancho.js";
import { LLAVES } from "../supabase.js";
import ParaDecidir from "./ParaDecidir.jsx";

// El reporte de UNA TEMPORADA: un ciclo entero de un cultivo (`c`, de `analisisDe`), con todas sus parcelas y lo de la bodega. Es la
// misma cifra que Finanzas → Resultado por ciclo. Antes juntaba las siembras del mismo año y dejaba fuera lo demás (23 dic).
function reporteTemporada(data, c) {
  const P = porCiclo(data), siembras = P.siembras.filter(s => P.cicloDe.get(s.id)?.clave === c.clave), reps = siembras.map(s => reporteSiembra(data, s.id)).filter(Boolean);
  const q = cuentasDe(P.renglones.filter(r => r.ciclo?.clave === c.clave)), registrada = reps.filter(r => !r.porBascula && r.cosechaTotal > 0);
  // Lo cosechado: lo registrado en Cosechas; si no hay, los kilos de la báscula (nunca los dos).
  const cosechaTotal = registrada.length ? registrada.reduce((n, r) => n + r.cosechaTotal, 0) : c.kg, cosechaUnidad = registrada[0]?.cosechaUnidad || "kg", hectareas = c.ha || 0;
  const presupuesto = sumarDinero(reps.map(r => Number(r.presupuesto) || 0)), repDe = (id) => reps.filter(r => r.si.parcelaId === id);
  return { ...q, c, siembras, hectareas, faltanHa: c.faltanHa, parcelas: c.parcelas.filter(p => !p.suelta), presupuesto, avancePresupuesto: presupuesto > 0 ? (q.total / presupuesto) * 100 : 0,
    completo: costoCompleto({ ...directoYAjustes(q), indirecto: { renglones: reps.flatMap(r => r.completo?.renglones || []), total: sumarDinero(reps.map(r => r.completo?.indirecto || 0)) } }),
    utilidad: sumarDinero(q.ingresoTotal, -q.total), porHa: hectareas ? q.total / hectareas : 0, cosechaTotal, cosechaUnidad, rendimientoHa: hectareas ? cosechaTotal / hectareas : 0, costoPorUnidad: porUnidad(q.total, cosechaTotal, registrada.reduce((n, r) => n + r.semilla, 0)),
    porParcela: c.parcelas.map(p => ({ id: p.parcelaId, nombre: p.nombre, ha: p.ha, costo: p.costo, ingresos: p.ingresos, utilidad: sumarDinero(p.ingresos, -p.costo), siembra: repDe(p.parcelaId)[0]?.si.id || null, suelta: p.suelta, cosecha: repDe(p.parcelaId).reduce((n, r) => n + r.cosechaTotal, 0), cosechaUnidad: repDe(p.parcelaId)[0]?.cosechaUnidad || "" })).sort((a, b) => b.costo - a.costo) };
}
const haDicha = (t) => (t.hectareas ? `${fmtN(t.hectareas)} ha` : t.faltanHa?.length ? `faltan las hectáreas de ${t.faltanHa.join(", ")}` : "sin hectáreas dichas");

// LO QUE DEJÓ UN CICLO. Sin ventas con su cultivo dicho no se sabe: «utilidad −$2,905» era lo que costó, no una pérdida, y el mapa y «Para decidir» ya
// contestaban «no se sabe» (25 dic). Lo que tomó la bodega no dice de qué cultivo fue: se dice cuánto es, y que no está aquí.
function LoQueDejo({ titulo, ingreso, costo, completo, data }) {
  const utilidad = sumarDinero(ingreso, -costo), bodega = ingreso > 0 ? 0 : vendidoSinCultivo(data).bodega;
  return (
    <div className="stat-row"><div className="stat-card wide">
      <div className="stat-label">{titulo}</div>
      <div className="stat-val" style={{ fontSize: 22, color: !(ingreso > 0) ? undefined : utilidad >= 0 ? "var(--safe)" : "var(--red)" }}>{ingreso > 0 ? fmt(utilidad) : "Todavía no se sabe"}</div>
      {ingreso > 0 ? completo?.hayMas && <div className="stat-sub">Con costo directo. Con costo completo: {fmt(ingreso - completo.completo)}</div>
        : <div className="stat-sub">No tiene ventas registradas con su cultivo.{bodega > 0 ? ` Lo que la bodega le ha tomado al rancho (${fmt(bodega)}) no dice de qué cultivo fue: no está aquí.` : ""}</div>}
    </div></div>
  );
}

// LAS DOS CIFRAS. El costo directo (lo de siempre) y el costo completo (directo
// + lo indirecto que le tocó). Se puede abrir para ver de dónde salió cada peso
// indirecto y cómo se calculó. Si no hay nada indirecto, no estorba.
function DosCifras({ c, data, ingreso, superficie, hasta }) {
  const [abierto, setAbierto] = useState(false);
  const [cual, setCual] = useState(null);
  const pend = data.indirectos || { pendiente: 0, pendientes: [], fuera: 0 };
  if (!c || (!c.hayMas && !(pend.pendiente > 0))) return null;
  const parcela = (id) => (data.parcelas || []).find(p => p.id === id)?.nombre || "";
  // En un periodo que ya terminó: lo indirecto que se capturó después de que terminó.
  const tarde = hasta && hasta < today() ? capturadoDespues(c.renglones.map(r => ({ monto: r.monto, fecha: r.fecha, capturado: r.capturado })), hasta) : null;
  return (
    <div className="card">
      <div className="card-title">Costo directo y costo completo</div>
      {c.ajustes !== 0 && <><div className="mo-act"><span>Lo que se cargó al capturarlo</span><span /><b>{fmt(c.directo)}</b></div>
        <div className="mo-act"><span>Precios que se supieron después<div className="text-xs text-muted">Lo que se usó antes de saber cuánto costaba, o que cambió con una compra capturada tarde</div></span><span /><b>{c.ajustes > 0 ? "+" : ""}{fmt(c.ajustes)}</b></div></>}
      <div className="mo-act"><span>Costo directo<div className="text-xs text-muted">Lo que se le cargó derecho: es la cifra que siempre ha enseñado este reporte</div></span><span /><b>{fmt(c.directoAjustado)}</b></div>
      {Object.entries(c.porFuente).map(([f, m]) => <div key={f} className="mo-act"><span>Indirecto: {f}</span><span /><b>{fmt(m)}</b></div>)}
      <div className="mo-act" style={{ borderTop: "1px solid var(--border)", paddingTop: 8, marginTop: 4 }}><span><b>Costo completo</b></span><span /><b>{fmt(c.completo)}</b></div>
      {superficie > 0 && <div className="text-xs text-muted">Por hectárea: {fmt(c.directoAjustado / superficie)} directo · {fmt(c.completo / superficie)} completo</div>}
      {ingreso != null && <div className="text-xs text-muted">Utilidad: {fmt(ingreso - c.directoAjustado)} con costo directo · {fmt(ingreso - c.completo)} con costo completo</div>}
      {tarde && tarde.total !== 0 && <div className="text-xs" style={{ color: "var(--gold)", marginTop: 6 }}>{fmt(tarde.total)} de lo indirecto se capturó después de que terminó el periodo. Cuando terminó, lo indirecto decía {fmt(tarde.original)}.</div>}
      {c.hayMas && <button className="acc-link" style={{ marginTop: 8 }} onClick={() => setAbierto(x => !x)}>{abierto ? "Ocultar" : "Ver de dónde sale cada importe"}</button>}
      {abierto && <>
        {c.ajustesLista.map(a => <div key={a.ev} className="text-xs" style={{ marginTop: 8 }}><b>{a.diferencia > 0 ? "+" : ""}{fmt(a.diferencia)}</b> · {fmtN(a.cantidad)} {a.unidad} de {a.articulo} del {fechaDicha(a.fecha)}: se capturó en {a.original == null ? "sin costo" : fmt(a.original)} y hoy se sabe que eran {fmt(a.recalculado)}. {a.porque} <span className="text-muted">La cifra original no se cambió.</span></div>)}
        {c.renglones.map((r, k) => (
          <div key={k} style={{ marginTop: 8 }}>
            <button className="mo-act" style={{ width: "100%", background: "none", border: 0, color: "inherit", textAlign: "left", padding: 0 }} onClick={() => setCual(cual === k ? null : k)}><span className="text-sm">{fechaDicha(r.fecha)} · {r.vehiculo || r.nombreFuente}<div className="text-xs text-muted">{r.base}</div></span><span className="text-muted">{cual === k ? "−" : "?"}</span><b>{fmt(r.monto)}</b></button>
            {cual === k && <div className="text-xs text-muted" style={{ marginTop: 4 }}>{r.explica}{r.deUnTotalDe ? ` A la parcela ${parcela(r.parcelaId)} le tocaron ${fmt(r.deUnTotalDe)}; a esta siembra, su parte.` : ""} Es el mismo dinero que ya está en el historial de su origen: no es un gasto más.</div>}
          </div>
        ))}
      </>}
      {pend.pendiente > 0 && <div className="text-xs" style={{ color: "var(--gold)", marginTop: 8 }}>Hay {fmt(pend.pendiente)} de costos indirectos del rancho sin repartir (no están en ninguna parcela). Las causas se ven en Mano de obra → A qué benefició cada vehículo.</div>}
    </div>
  );
}

const NOMBRE_DE_GASTO = { almacen_uso_general: "insumos de uso general del rancho", almacen_mermas: "mermas y faltantes del almacén", almacen_ajustes: "ajustes de valuación de insumos sin parcela", bonos: "bonos al personal", sueldos_socios: "sueldos de los socios (administración)", maquinaria_diferencia: "maquinaria: diferencia entre cuota y costo real", vehiculos: "vehículos: usos que no fueron para una parcela", compras_personal: "compras hechas por el personal", bodega_general: "trabajos generales de bodega", laboral_bajas: "laborales por bajas (prima de antigüedad e indemnizaciones)", servicios: "servicios", maquinaria: "renta de maquinaria", mano_obra: "mano de obra externa", transporte: "transporte", administrativo: "administrativo", financiero: "financiero", caja_chica: "caja chica", otro: "otros" };
// EL DISEÑADOR DE REPORTES (Luis, 18 dic: «un diseñador de reportes para determinar la cantidad de detalle… y el periodo…
// no limitativo, ilustrativo»). Se escoge periodo, qué entra, cómo se agrupa y cuánto detalle; se ve aquí y sale en PDF.
// La cuenta es de src/disenador.js; aquí sólo se escoge y se pinta. Los diseños guardados viven en este aparato.
const EJEMPLOS = [
  // Luis, 18 dic: «acomodar las parcelas por cultivo… ajos 2026 en San Felipe X gastó tanto en tal actividad y tanto en insumos».
  { nombre: "Cada cultivo: ciclo, parcela y actividad", d: { periodo: "todo", agrupar: ["cultivo", "ciclo", "parcela", "actividad"], detalle: "grupos", incluir: "todo", conceptos: true, extras: ["jornadas", "insumos"] } },
  { nombre: "Reporte completo por parcela", d: { periodo: "agricola", agrupar: ["parcela", "actividad"], detalle: "renglones", incluir: "todo", conceptos: true, extras: ["jornadas", "porJornada", "insumos", "quien", "escrito"] } },
  { nombre: "Detalle de un cultivo por actividad", d: { periodo: "agricola", agrupar: ["ciclo", "actividad"], detalle: "grupos", incluir: "costos" } },
  { nombre: "Por actividad, con cada día", d: { periodo: "mes", agrupar: ["actividad"], detalle: "renglones", incluir: "costos" } },
  { nombre: "Cada parcela por ciclo y concepto", d: { periodo: "anio", agrupar: ["parcela", "ciclo", "concepto"], detalle: "grupos", incluir: "costos" } },
  { nombre: "Jornadas por actividad", d: { periodo: "agricola", agrupar: ["actividad", "ciclo"], detalle: "grupos", incluir: "costos", extras: ["jornadas", "porJornada"] } },
  { nombre: "Lo aplicado por parcela", d: { periodo: "agricola", agrupar: ["parcela"], detalle: "grupos", incluir: "costos", extras: ["insumos"] } },
  { nombre: "Mes por mes de cada ciclo", d: { periodo: "anio", agrupar: ["ciclo", "mes"], detalle: "grupos", incluir: "todo" } },
  { nombre: "Cosecha y postcosecha por semana", d: { periodo: "tres_meses", agrupar: ["semana", "actividad"], detalle: "grupos", incluir: "costos", momentos: ["cosecha", "postcosecha"] } },
];
const leerGuardados = () => { try { return JSON.parse(localStorage.getItem(LLAVES.reportesGuardados) || "[]"); } catch { return []; } };
function Escoger({ titulo, opciones, valor, onCambio }) {
  const [abierto, setAbierto] = useState(false);
  const todos = !valor.length;
  return (
    <div className="form-group">
      <button className="dis-fila" aria-expanded={abierto} onClick={() => setAbierto(x => !x)}>
        <span className="form-label" style={{ margin: 0 }}>{titulo}</span>
        <span className="text-xs text-muted">{todos ? "Todos" : valor.length === 1 ? (opciones.find(o => o.clave === valor[0])?.nombre || "1") : `${valor.length} escogidos`} ▾</span>
      </button>
      {abierto && <div className="dis-opciones">
        <button className={`dis-chip${todos ? " on" : ""}`} onClick={() => onCambio([])}>Todos</button>
        {opciones.map(o => { const on = valor.includes(o.clave);
          return <button key={o.clave} className={`dis-chip${on ? " on" : ""}`} aria-pressed={on} onClick={() => onCambio(on ? valor.filter(x => x !== o.clave) : [...valor, o.clave])}>{o.nombre}</button>; })}
      </div>}
    </div>
  );
}
function DisenadorDeReportes({ data, session }) {
  const renglones = useRenglonesConCiclo(data);
  const hoy = today();
  const nombreParcela = (id) => (data.parcelas || []).find(p => p.id === id)?.nombre || "Parcela que ya no está en el catálogo";
  const [d, setD] = useState(DISENO_INICIAL);
  const [guardados, setGuardados] = useState(leerGuardados);
  const [hoja, setHoja] = useState(null);
  const [abierto, setAbierto] = useState(null);
  const pon = (k, v) => setD(x => ({ ...x, [k]: v }));
  const ops = useMemo(() => opcionesDe(renglones, { nombreParcela }), [renglones, data.parcelas]);
  const rep = useMemo(() => armarReporte(renglones, d, { hoy, nombreParcela }), [renglones, d, hoy, data.parcelas]);
  const general = useMemo(() => (rep.sinFiltro ? fueraDeLosCiclos(data, { desde: rep.desde, hasta: rep.hasta }).monto : 0), [data, rep.sinFiltro, rep.desde, rep.hasta]);
  const guardar = () => { const n = (d.titulo || rep.titulo).trim(); const lista = [...guardados.filter(g => g.nombre !== n), { nombre: n, d }]; setGuardados(lista); try { localStorage.setItem(LLAVES.reportesGuardados, JSON.stringify(lista)); } catch { /* sin almacenamiento */ } };
  const quitar = (n) => { const lista = guardados.filter(g => g.nombre !== n); setGuardados(lista); try { localStorage.setItem(LLAVES.reportesGuardados, JSON.stringify(lista)); } catch { /* */ } };
  const nivel = (i, v) => { const a = [...d.agrupar]; if (!v) a.splice(i); else a[i] = v; pon("agrupar", a.filter(Boolean).filter((x, j, arr) => arr.indexOf(x) === j)); };
  const conIng = d.incluir !== "costos" && (rep.total.ingresos || d.incluir === "ingresos");
  const ex = new Set(d.extras || []);
  const pintarCifras = ({ g, fuerte }) => <span className={`text-sm${fuerte ? " font-bold" : ""}`} style={{ whiteSpace: "nowrap" }}>{g.costo || !g.ingresos ? fmt(g.costo) : ""}{conIng && g.ingresos ? <span className="text-xs text-muted">{g.costo ? " · " : ""}ingresos {fmt(g.ingresos)}</span> : null}</span>;
  const pintarGrupo = ({ g, prof }) => {
    const k = `${prof}|${g.clave}`, hijos = g.grupos.length || g.renglones.length, ab = abierto?.[k] ?? true;
    return (
      <div key={g.clave} className="dis-grupo" style={{ marginLeft: prof * 10 }}>
        <button className="ciclo-cabeza" aria-expanded={hijos ? ab : undefined} onClick={() => hijos && setAbierto(x => ({ ...(x || {}), [k]: !ab }))}>
          <span className={prof === 0 ? "font-bold" : ""}>{hijos ? (ab ? "▾ " : "▸ ") : ""}{g.nombre}</span>{pintarCifras({ g, fuerte: prof === 0 })}
        </button>
        {d.conceptos && <div className="text-xs text-muted" style={{ marginLeft: 14 }}>{Object.entries(CONCEPTOS).filter(([c]) => g[c]).map(([c, n]) => `${n} ${fmt(g[c])}`).join(" · ")}</div>}
        {(ex.has("jornadas") || ex.has("porJornada")) && g.jornadas > 0 && <div className="text-xs text-muted" style={{ marginLeft: 14 }}>{ex.has("jornadas") ? `${g.jornadas.toLocaleString("es-MX")} ${g.jornadas === 1 ? "jornada" : "jornadas"}` : ""}{ex.has("jornadas") && ex.has("porJornada") ? " · " : ""}{ex.has("porJornada") && g.porJornada != null ? `${fmt(g.porJornada)} por jornada` : ""}</div>}
        {ex.has("insumos") && ab && g.aplicado?.length > 0 && <div className="text-xs" style={{ marginLeft: 14 }} aria-label={`Lo aplicado en ${g.nombre}`}>{g.aplicado.map(z => <div key={z.nombre + z.unidad} className="flex-b"><span className="text-muted">{z.nombre} · {z.cantidad.toLocaleString("es-MX")} {z.unidad}</span><span>{z.sinPrecio && !z.costo ? "sin precio" : fmt(z.costo)}</span></div>)}</div>}
        {ab && g.juntas && <div className="dis-juntas" style={{ marginLeft: (prof + 1) * 10 }} aria-label={`${g.nombre}: todas las actividades juntas`}>
          <div className="text-xs font-bold" style={{ margin: "4px 0 2px" }}>Todas las {g.juntasPor === "actividad" ? "actividades" : "partes"} juntas</div>
          {g.juntas.map(x => <div key={x.clave} className="flex-b text-xs" style={{ padding: "1px 0" }}><span className="text-muted">{x.nombre}{ex.has("jornadas") && x.jornadas ? ` · ${x.jornadas.toLocaleString("es-MX")} jorn.` : ""}</span><span>{fmt(x.costo)}</span></div>)}
          <div className="text-xs font-bold" style={{ margin: "6px 0 2px" }}>Por {DIMENSIONES[d.agrupar[d.agrupar.length - 2]]?.toLowerCase()}</div>
        </div>}
        {ab && g.grupos.map(h => pintarGrupo({ g: h, prof: prof + 1 }))}
        {ab && g.renglones.map((r, i) => <div key={i} className="flex-b text-xs" style={{ marginLeft: (prof + 1) * 10 + 4, padding: "2px 0", gap: 8 }}><span className="text-muted">{renglonEnPalabras(r, rep)}</span><span style={{ flex: "none" }}>{fmt(r.monto)}</span></div>)}
      </div>
    );
  };
  return (<>
    <div className="card" aria-label="Diseñar un reporte">
      <div className="card-title">Diseñar un reporte</div>
      <div className="text-xs text-muted" style={{ marginBottom: 8 }}>Escoge el periodo, qué entra, cómo se agrupa y cuánto detalle. Abajo se ve cómo queda y sale en PDF.</div>
      <div className="dis-opciones" aria-label="Ejemplos">
        {EJEMPLOS.map(e => <button key={e.nombre} className="dis-chip" onClick={() => setD({ ...DISENO_INICIAL, ...e.d, titulo: e.nombre })}>{e.nombre}</button>)}
        {guardados.map(g => <span key={g.nombre} className="dis-chip on" style={{ display: "inline-flex", gap: 6 }}><button className="chip-txt" onClick={() => setD({ ...DISENO_INICIAL, ...g.d })}>★ {g.nombre}</button><button className="chip-x" aria-label={`Quitar ${g.nombre}`} onClick={() => quitar(g.nombre)}>✕</button></span>)}
      </div>
      <div className="form-group"><label className="form-label" htmlFor="dis-periodo">Periodo</label>
        <select id="dis-periodo" className="inp" value={d.periodo} onChange={e => pon("periodo", e.target.value)}>
          {PERIODOS.map(p => <option key={p} value={p}>{p === "otro" ? "Otras fechas…" : periodoDe(p, hoy).nombre}</option>)}
        </select></div>
      {d.periodo === "otro" && <div className="inp-row">
        <div className="form-group" style={{ flex: 1 }}><label className="form-label" htmlFor="dis-desde">Desde</label><input id="dis-desde" type="date" className="inp" value={d.desde} onChange={e => pon("desde", e.target.value)} /></div>
        <div className="form-group" style={{ flex: 1 }}><label className="form-label" htmlFor="dis-hasta">Hasta</label><input id="dis-hasta" type="date" className="inp" value={d.hasta} onChange={e => pon("hasta", e.target.value)} /></div>
      </div>}
      <div className="form-group"><span className="form-label">Agrupar por</span>
        {[0, 1, 2, 3].map(i => (i === 0 || d.agrupar[i - 1]) && <select key={i} aria-label={`Agrupar, nivel ${i + 1}`} className="inp" style={{ marginBottom: 6 }} value={d.agrupar[i] || ""} onChange={e => nivel(i, e.target.value)}>
          <option value="">{i === 0 ? "Sin agrupar (sólo el total)" : "— nada más —"}</option>
          {Object.entries(DIMENSIONES).filter(([k]) => !d.agrupar.slice(0, i).includes(k)).map(([k, n]) => <option key={k} value={k}>{i === 0 ? n : `y luego por ${n.toLowerCase()}`}</option>)}
        </select>)}
      </div>
      <div className="form-group"><span className="form-label">Cuánto detalle</span>
        <div className="dis-opciones">{Object.entries(DETALLES).map(([k, n]) => <button key={k} className={`dis-chip${d.detalle === k ? " on" : ""}`} aria-pressed={d.detalle === k} onClick={() => pon("detalle", k)}>{n}</button>)}</div></div>
      <div className="form-group"><span className="form-label">Qué cuenta</span>
        <div className="dis-opciones">{[["todo", "Costos e ingresos"], ["costos", "Sólo costos"], ["ingresos", "Sólo ingresos"]].map(([k, n]) => <button key={k} className={`dis-chip${d.incluir === k ? " on" : ""}`} aria-pressed={d.incluir === k} onClick={() => pon("incluir", k)}>{n}</button>)}
          <button className={`dis-chip${d.conceptos ? " on" : ""}`} aria-pressed={d.conceptos} onClick={() => pon("conceptos", !d.conceptos)}>Columnas por concepto</button></div></div>
      <div className="form-group"><span className="form-label">Agregar al reporte</span>
        <div className="dis-opciones">{Object.entries(EXTRAS).map(([k, n]) => { const on = ex.has(k); return <button key={k} className={`dis-chip${on ? " on" : ""}`} aria-pressed={on} onClick={() => pon("extras", on ? [...ex].filter(x => x !== k) : [...ex, k])}>{n}</button>; })}</div></div>
      <Escoger titulo="Cultivos" opciones={ops.cultivos} valor={d.cultivos} onCambio={v => pon("cultivos", v)} />
      <Escoger titulo="Ciclos" opciones={ops.ciclos} valor={d.ciclos} onCambio={v => pon("ciclos", v)} />
      <Escoger titulo="Parcelas" opciones={ops.parcelas} valor={d.parcelas} onCambio={v => pon("parcelas", v)} />
      <Escoger titulo="Actividades" opciones={ops.actividades} valor={d.actividades} onCambio={v => pon("actividades", v)} />
      <Escoger titulo="Momento del ciclo" opciones={Object.entries(MOMENTOS_DEL_CICLO).map(([clave, nombre]) => ({ clave, nombre }))} valor={d.momentos} onCambio={v => pon("momentos", v)} />
      <div className="form-group"><label className="form-label" htmlFor="dis-titulo">Título del reporte</label><input id="dis-titulo" className="inp" placeholder={rep.titulo} value={d.titulo} onChange={e => pon("titulo", e.target.value)} /></div>
    </div>
    <div className="card ancha" aria-label="Así queda el reporte">
      <div className="flex-b" style={{ gap: 8, alignItems: "center" }}>
        <div><div className="card-title" style={{ marginBottom: 0 }}>{rep.titulo}</div><div className="text-xs text-muted">{rep.periodo}{rep.filtros.length ? ` · ${rep.filtros.join(" · ")}` : ""}</div></div>
        <div style={{ display: "flex", gap: 6, flex: "none" }}>
          <button className="btn btn-outline btn-sm" onClick={guardar}>☆ Guardar</button>
          <button className="btn btn-outline btn-sm boton-pdf" onClick={() => setHoja(hojaDelDiseno(rep, { general }))}><Ic e="📄" /> PDF</button>
        </div>
      </div>
      {rep.n === 0 ? <div className="text-sm text-muted" style={{ marginTop: 8 }}>No hay nada registrado con eso en ese periodo.</div> : <>
        {rep.grupos.map(g => pintarGrupo({ g, prof: 0 }))}
        <div className="flex-b" style={{ borderTop: "2px solid var(--border)", marginTop: 8, paddingTop: 6 }}><span className="font-bold">Total</span>{pintarCifras({ g: rep.total, fuerte: true })}</div>
        {(ex.has("jornadas") || ex.has("porJornada")) && rep.total.jornadas > 0 && <div className="text-xs text-muted" style={{ textAlign: "right" }}>{rep.total.jornadas.toLocaleString("es-MX")} {rep.total.jornadas === 1 ? "jornada" : "jornadas"}{rep.total.porJornada != null ? ` · ${fmt(rep.total.porJornada)} de mano de obra por jornada` : ""}{rep.total.sinJornadas > 0 ? `. Aparte, ${fmt(rep.total.sinJornadas)} a destajo, por flete o a un grupo sin decir cuántos eran` : ""}</div>}
        {ex.has("insumos") && rep.total.aplicado.length > 0 && <div className="text-xs text-muted" style={{ textAlign: "right" }}>Lo aplicado: {rep.total.aplicado.length} {rep.total.aplicado.length === 1 ? "producto" : "productos"} · {fmt(rep.total.aplicado.reduce((a, z) => a + (z.costo || 0), 0))}</div>}
        <div className="text-xs text-muted" style={{ marginTop: 4 }}>{rep.n} renglones · {rep.cuadra ? "los grupos suman exacto el total" : "OJO: los grupos no suman el total"} · costo directo</div>
        {decirLoGeneral(rep, general) && <div className="text-xs text-muted" style={{ marginTop: 4 }}>{decirLoGeneral(rep, general)}</div>}
      </>}
    </div>
    {hoja && <HojaPdf hoja={hoja} quien={session?.nombre || ""} onCerrar={() => setHoja(null)} />}
  </>);
}

// El cierre de mes: la foto de los costos. Lo que cambie después se ve como ajuste posterior; la foto no se toca.
function CierreDeMes({ data, add, session }) {
  const hoy = today(), mesPasado = sumarDias(`${hoy.slice(0, 7)}-01`, -1).slice(0, 7);
  const [mes, setMes] = useState(mesPasado); const [motivo, setMotivo] = useState(""); const [dice, setDice] = useState(""); const [avisos, setAvisos] = useState([]); const [ver, setVer] = useState(null);
  const costo = useMemo(() => costoDe(data, { mes }), [data, mes]);
  const ciclosDelMes = useCiclosDelRancho(data, { mes });
  const conc = useMemo(() => conciliarMes({ mes, cuentas: data.prestaciones?.cuentas || [], indirectos: data.indirectos }), [data, mes]);
  const s = estadoDeMes(data.eventos, mes), puede = add && seOfrece(session, "cerrar_mes");
  const aj = ajustesPosteriores(s.estado === "cerrado" ? s.cierre : null, costo);
  const base = () => ({ permitido: puedeOp("cerrar_mes"), eventos: data.eventos, quien: quienDe(session), cuando: new Date().toISOString(), fecha: hoy });
  const hacer = (r) => { if (!r.ok) { setDice(r.dice); return; } add("eventos", r.evento); setMotivo(""); setDice(""); setAvisos(r.avisos || []); };
  const foto = ver ? s.cierres.find(c => c.id === ver) : null;
  const tabla = (rs, tot) => (<>
    {rs.map(r => <div key={r.parcelaId} className="mo-act"><span>{r.nombre}<div className="text-xs text-muted">directo {fmt(r.directo)} · indirecto {fmt(r.indirecto)}</div></span><span /><b>{fmt(r.completo)}</b></div>)}
    <div className="mo-act" style={{ borderTop: "1px solid var(--border)", paddingTop: 6 }}><span><b>Costo de producción (parcelas)</b><div className="text-xs text-muted">lo que costó cada parcela, ya con lo indirecto que le toca</div></span><span /><b>{fmt(tot.completo)}</b></div>
    <div className="mo-act"><span>1. Costos directos de producción<div className="text-xs text-muted">en parcelas {fmt(tot.directo)}{(tot.bodega?.total || 0) !== 0 ? ` · en bodega ${tot.bodega.porCultivo.map(b => `${b.cultivo} ${fmt(b.monto)}`).join(", ")}` : ""}{(tot.sinParcela?.total || 0) !== 0 ? ` · sin decir parcela ${fmt(tot.sinParcela.total)} (${tot.sinParcela.n})` : ""}</div></span><span /><b>{fmt(sumarDinero(tot.directo, tot.bodega?.total || 0, tot.sinParcela?.total || 0))}</b></div>
    <div className="mo-act"><span>2. Costos indirectos atribuibles a producción<div className="text-xs text-muted">repartidos a parcelas {fmt(tot.indirecto)} · pendientes de distribuir {fmt(tot.pendiente || 0)} (falta el dato o la regla para repartirlos)</div></span><span /><b>{fmt(sumarDinero(tot.indirecto, tot.pendiente || 0))}</b></div>
    <div className="mo-act"><span>3. Gastos generales de operación y administración<div className="text-xs text-muted">{(tot.generales?.porCategoria || []).length ? tot.generales.porCategoria.map(g => `${NOMBRE_DE_GASTO[g.categoria] || g.categoria} ${fmt(g.monto)}`).join(" · ") : "sin gastos que no sean de una parcela"} · no se reparten a las parcelas ni suben su costo{(() => { const g = (tot.generales?.porCategoria || []).find(x => x.categoria === "bodega_general"); return g ? ` · en Finanzas, Resultados, ese trabajo general (${fmt(g.monto)}) va dentro de la nómina y no aquí; el total del rancho es el mismo` : ""; })()}</div></span><span /><b>{fmt(tot.generales?.total || 0)}</b></div>
    {(tot.noProduccion || 0) !== 0 && <div className="mo-act"><span>Otros costos que no son de producción<div className="text-xs text-muted">así los clasificó una regla del rancho</div></span><span /><b>{fmt(tot.noProduccion)}</b></div>}
    <div className="mo-act" style={{ borderTop: "1px solid var(--border)", paddingTop: 6 }}><span><b>Total de costos y gastos del rancho</b><div className="text-xs text-muted">1 + 2 + 3{(tot.noProduccion || 0) !== 0 ? " + otros" : ""} · cada peso está en un solo renglón</div></span><span /><b>{fmt(tot.rancho ?? tot.completo)}</b></div>
    {(tot.ajustesValuacion || 0) !== 0 && <div className="text-xs text-muted" style={{ marginTop: 4 }}>El costo directo de las parcelas incluye {fmt(tot.ajustesValuacion)} de ajustes de valuación: insumos cuyo costo se supo o cambió después de usarlos. El consumo original no se tocó.</div>}
    {(tot.porClasificar?.monto ?? tot.porClasificar ?? 0) > 0 && <div className="text-xs" style={{ marginTop: 4, color: "var(--gold)" }}>Hay {fmt(tot.porClasificar?.monto ?? tot.porClasificar)} de gastos de «insumos» que nadie ha clasificado (almacén, producción, uso general u otra cosa). No están en el total: se clasifican en Finanzas.</div>}
    {(tot.paraAlmacen || 0) > 0 && <div className="text-xs text-muted" style={{ marginTop: 4 }}>Aparte se compraron {fmt(tot.paraAlmacen)} de insumos para el almacén. No están en el total: se vuelven costo cuando se usan.</div>}
    {(tot.porValuar || 0) > 0 && <div className="text-xs" style={{ marginTop: 4, color: "var(--gold)" }}>Hay {fmt(tot.porValuar)} de compras del personal pendientes de recibir o de valuar. Todavía no son gasto ni inventario; no se cuentan en cero: falta su precio.</div>}
    {tot.maquinaria && tot.maquinaria.filas.length > 0 && <div style={{ marginTop: 10, borderTop: "1px solid var(--border)", paddingTop: 6 }}>
      <div className="text-sm font-bold">Maquinaria: lo aplicado por cuota contra lo que costó de verdad</div>
      <div className="text-xs text-muted" style={{ marginBottom: 4 }}>La cuota por hora es el costo que ya traen las actividades y las parcelas, provisional. El costo real es operador, combustible, mantenimiento y depreciación. Nunca se suman los dos: a los costos sólo entra, además de la cuota, la diferencia.</div>
      {tot.maquinaria.filas.map(f => <div key={f.vehiculoId} className="mo-act"><span>{f.nombre}<div className="text-xs text-muted">{f.modo === "reparto" || f.aplicado === 0
        ? `sin cuota por hora: su costo real (${fmt(f.real)}) se reparte por sus usos`
        : f.sinReal ? `aplicado por cuota ${fmt(f.aplicado)} · este mes no tiene ningún costo real capturado: no se pudo conciliar (no quiere decir que costó cero)`
        : f.incompleta && f.diferencia === 0 && f.diferenciaVista < 0 ? `aplicado por cuota ${fmt(f.aplicado)} · capturado ${fmt(f.real)} · conciliación incompleta: falta ${f.faltan.join("; ")}. Se conserva la cuota: no se le baja el costo a ninguna parcela con una cuenta a medias`
        : `aplicado por cuota ${fmt(f.aplicado)} · real ${fmt(f.real)}${f.componentes ? ` (operador ${fmt(f.componentes.operador)}, combustible ${fmt(f.componentes.combustible)}, mantenimiento ${fmt(f.componentes.mantenimiento)}, depreciación ${fmt(f.componentes.depreciacion)})` : ""} · ${f.diferencia === 0 ? "coinciden" : `${f.diferencia > 0 ? "la cuota se quedó corta" : "la cuota aplicó de más"}: ${({ pendiente: "queda pendiente de distribuir", aplicado: "repartida entre las parcelas que usaron la máquina, en proporción a la cuota", general: "va como gasto general de maquinaria" })[f.tratamiento] || ""}`}${f.incompleta && f.diferencia !== 0 ? ` · todavía incompleta: falta ${f.faltan.join("; ")}` : ""}${f.usoNoProductivo ? ` · ${fmt(f.usoNoProductivo)} de cuota fueron de uso general del rancho: su parte de la diferencia no va a parcelas` : ""}`}</div></span><span /><b>{f.sinReal || f.diferencia == null || (f.incompleta && f.diferencia === 0 && f.diferenciaVista < 0) ? "—" : fmt(f.diferencia)}</b></div>)}
      {tot.maquinaria.aplicado !== 0 && <div className="mo-act"><span><b>Total</b><div className="text-xs text-muted">aplicado {fmt(tot.maquinaria.aplicado)} · real {fmt(tot.maquinaria.real)}{tot.maquinaria.sinConciliar ? ` · ${tot.maquinaria.sinConciliar} sin conciliar` : ""}{tot.maquinaria.incompletas ? ` · ${tot.maquinaria.incompletas} con la cuenta incompleta` : ""}</div></span><span /><b>{fmt(tot.maquinaria.diferencia)}</b></div>}
    </div>}
  </>);
  return (<>
    <div className="card" style={s.estado === "cerrado" ? { borderColor: "var(--accent)" } : undefined}>
      <div className="flex-b" style={{ gap: 8, flexWrap: "wrap" }}><div className="card-title" style={{ marginBottom: 0 }}>Cierre de mes</div><BotonPdf quien={session?.nombre || ""} armar={() => hojaDelCierre(s.estado === "cerrado" ? { ...costo, ...s.cierre.datos } : costo, ciclosDelMes, { mes, estado: s.estado, nombreGasto: (k) => NOMBRE_DE_GASTO[k] || k })} /><input type="month" className="inp" aria-label="Mes que se cierra" style={{ width: 150 }} value={mes} max={hoy.slice(0, 7)} onChange={e => { setMes(e.target.value || mesPasado); setDice(""); setAvisos([]); setVer(null); }} /></div>
      <div className="text-xs text-muted" style={{ margin: "6px 0 10px" }}>{s.estado === "cerrado" ? `Cerrado · versión ${s.cierre.version} · lo cerró ${s.cierre.quien?.nombre} el ${fechaDicha(s.cierre.fecha)}${s.cierre.datos.motivo ? ` · ${s.cierre.datos.motivo}` : ""}. Abajo están las cifras de ese día.` : s.estado === "reabierto" ? `Reabierto por ${s.reaperturas[s.reaperturas.length - 1].quien?.nombre}: ${s.reaperturas[s.reaperturas.length - 1].datos.motivo}. La versión ${s.cierre.version} se conserva.` : "Abierto. Estas cifras se calculan de lo registrado y todavía pueden moverse; cerrar guarda cómo quedaron."}</div>
      {costo.rancho === 0 && s.estado !== "cerrado" ? <div className="text-sm text-muted">Ese mes no tiene costos ni gastos registrados.</div> : s.estado === "cerrado" ? tabla(s.cierre.datos.renglones, s.cierre.datos) : tabla(costo.renglones, costo)}
      {(() => { const de = (data.costoRaya?.actividades || []).filter(x => (x.fecha || "").slice(0, 7) === mes); if (!de.length) return null;
        const t = sumarDinero(de.map(x => x.costoTotal)), sin = sumarDinero(de.filter(x => !x.parcelaId && !x.esBodega).map(x => x.costoTotal));
        return <div className="text-xs" style={{ marginTop: 6, color: "var(--gold)" }}>De la mano de obra de este mes, {fmt(t)} salen de la RAYA importada ({de.some(x => x._deRaya?.estimado) ? "lo pagado en efectivo más la dispersión ESTIMADA de quien se dijo, repartido por día y lugar; la dispersión que no se dijo no viene en la raya" : de.some(x => x._deRaya?.dispersion > 0) ? "lo pagado en efectivo y lo que se transfirió, repartido por día y lugar" : "lo pagado en efectivo, repartido por día y lugar; lo dispersado por transferencia no viene en la raya"}){sin ? `; ${fmt(sin)} todavía sin parcela (Importar documentos → «De la raya al costo»)` : ""}.</div>; })()}
      {aj.hay && <div style={{ borderLeft: "3px solid var(--gold)", paddingLeft: 10, margin: "10px 0" }}>
        <div className="text-sm font-bold">Ajustes posteriores al cierre: {fmt(aj.rancho || aj.total)}</div>
        {aj.lista.map(x => <div key={x.parcelaId} className="text-xs text-muted">{x.nombre}: al cerrar eran {fmt(x.era)}, hoy son {fmt(x.es)}{x.directo ? ` · directo ${fmt(x.directo)}` : ""}{x.indirecto ? ` · indirecto ${fmt(x.indirecto)}` : ""}</div>)}
        {aj.pendiente !== 0 && <div className="text-xs text-muted">Lo pendiente de distribuir cambió en {fmt(aj.pendiente)}.</div>}
        {aj.generales !== 0 && <div className="text-xs text-muted">Los gastos generales cambiaron en {fmt(aj.generales)}.</div>}
        {(aj.bodega || 0) !== 0 && <div className="text-xs text-muted">El trabajo de bodega y sin parcela cambió en {fmt(aj.bodega)}.</div>}
        <div className="text-xs text-muted">Es algo que se registró o se aclaró después. Las cifras del cierre no se cambian solas: o se reabre el mes y se cierra otra vez, o esto queda a la vista como ajuste.</div>
      </div>}
      {avisos.map((a, k) => <div key={k} className="text-xs" style={{ color: "var(--gold)", marginTop: 6 }}>{a}</div>)}
      {!puede && add && s.estado !== "cerrado" && costo.rancho !== 0 && <div className="text-xs text-muted" style={{ marginTop: 8 }}>El cierre de mes lo firma quien tiene ese permiso (la superadministración, o a quien se le otorgue).</div>}
      {puede && s.estado !== "cerrado" && costo.rancho !== 0 && <>
        {s.estado === "reabierto" && <input className="inp" aria-label="Qué cambió en este cierre de mes" placeholder="Qué cambió respecto al cierre anterior" value={motivo} onChange={e => setMotivo(e.target.value)} style={{ margin: "8px 0" }} />}
        <button className="btn btn-accent" style={{ width: "100%", marginTop: 8 }} onClick={() => hacer(cerrarMes({ ...base(), costo, hoy, motivo, conciliacion: conc }))}>{s.estado === "reabierto" ? `Cerrar otra vez (versión ${s.cierres.length + 1})` : "Cerrar el mes"}</button>
      </>}
      {puede && s.estado === "cerrado" && <>
        <input className="inp" aria-label="Por qué se reabre el mes" placeholder="Para reabrir: por qué" value={motivo} onChange={e => setMotivo(e.target.value)} style={{ margin: "8px 0" }} />
        <button className="btn btn-outline" style={{ width: "100%" }} onClick={() => hacer(reabrirMes({ ...base(), mes, motivo }))}>Reabrir el mes</button>
      </>}
      {dice && <div className="text-sm" style={{ color: "var(--red)", marginTop: 8 }}>{dice}</div>}
      {s.cierres.length > 1 && <div style={{ marginTop: 8 }}>{s.cierres.slice(0, -1).map(c => <button key={c.id} className="acc-link" style={{ marginRight: 10 }} onClick={() => setVer(ver === c.id ? null : c.id)}>{ver === c.id ? "Ocultar" : "Ver"} la versión {c.version}</button>)}</div>}
      {foto && <div style={{ marginTop: 8, opacity: 0.85 }}><div className="text-xs text-muted">Versión {foto.version} · {foto.quien?.nombre} · {fechaDicha(foto.fecha)}{foto.datos.motivo ? ` · ${foto.datos.motivo}` : ""}</div>{tabla(foto.datos.renglones, foto.datos)}</div>}
    </div>
    <CiclosDelRancho data={data} mes={mes} titulo="Este mes por ciclo" />
    <ConciliacionDelPersonal conc={conc} alCerrar={s.estado === "cerrado" ? s.cierre.datos.personal : null} />
  </>);
}

// Prestaciones y bajas del mes: qué fue costo, qué fue pago, qué se debe, y por qué cada importe cae en este mes.
const CLASE_DE_MOVIMIENTO = { generado: "se generó", ajuste: "ajuste al determinar", baja: "costo nuevo por la baja", pago: "pago", pago_baja: "pago de la baja", saldo_inicial: "saldo inicial" };
function ConciliacionDelPersonal({ conc, alCerrar }) {
  const [abre, setAbre] = useState(null);
  if (!conc.filas.length && !conc.problemas.length) return null;
  return (
    <div className="card" style={conc.problemas.length ? { borderColor: "var(--gold)" } : undefined}>
      <div className="card-title">Conciliación de prestaciones y bajas · {mesEnPalabras(conc.mes)}</div>
      <div className="text-xs text-muted" style={{ marginBottom: 8 }}>Una prestación es costo del mes en que se gana, no del mes en que se paga. Aquí se ve qué entró al costo este mes, qué se pagó (que no es costo) y qué se queda debiendo.</div>
      <div className="mo-act"><span>Entró al costo este mes<div className="text-xs text-muted">se generó {fmt(conc.generado)} · ajustes al determinar {fmt(conc.ajustes)} · costo nuevo por bajas {fmt(conc.nuevo)}</div></span><span /><b>{fmt(conc.alCosto)}</b></div>
      <div className="mo-act"><span>Se pagó este mes<div className="text-xs text-muted">no es costo: baja lo que se debe</div></span><span /><b>{fmt(conc.pagado)}</b></div>
      <div className="mo-act"><span>Se queda debiendo al cierre del mes<div className="text-xs text-muted">de las personas y conceptos que se movieron este mes</div></span><span /><b>{fmt(conc.porPagar)}</b></div>
      {conc.cuadra === true && <div className="text-xs" style={{ color: "var(--safe)", marginTop: 6 }}>Comprobado: los {fmt(conc.alCosto)} de esta conciliación son exactamente los que entraron a los costos del rancho. Nada está dos veces.</div>}
      {conc.problemas.map((p, k) => <div key={k} className="text-sm" style={{ color: p.clase === "no_cuadra" ? "var(--red)" : "var(--gold)", marginTop: 6 }}>Por revisar: {p.dice}</div>)}
      {alCerrar && (alCerrar.alCosto !== conc.alCosto || alCerrar.pagado !== conc.pagado) && <div className="text-xs text-muted" style={{ marginTop: 6 }}>Al cerrar el mes eran {fmt(alCerrar.alCosto)} al costo y {fmt(alCerrar.pagado)} pagados. Lo que cambió se registró después.</div>}
      {conc.filas.map(f => { const k = `${f.personaId}|${f.concepto}`; return (
        <div key={k} style={{ padding: "8px 0", borderTop: "1px solid var(--border-soft)", marginTop: 6 }}>
          <div className="mo-act"><span><b>{f.nombre}</b> · {f.nombreConcepto}{f.periodos.length ? ` · ${f.periodos.join(", ")}` : ""}<div className="text-xs text-muted">al costo {fmt(f.alCosto)} · pagado {fmt(f.pagado)} · se debe {fmt(f.porPagar)}{f.estimado ? " · con datos estimados" : ""}</div></span><span /><button className="acc-link" aria-label={`Por qué ${f.nombreConcepto} de ${f.nombre}`} onClick={() => setAbre(abre === k ? null : k)}>{abre === k ? "Ocultar" : "¿Por qué?"}</button></div>
          {abre === k && <div className="text-xs text-muted">
            {f.porque.map((t, i) => <div key={i} style={{ marginTop: 3 }}>{t}</div>)}
            <div style={{ marginTop: 6 }}><b>Movimientos del mes</b></div>
            {f.movimientos.map((m, i) => <div key={i}>{fechaDicha(m.fecha)} · {CLASE_DE_MOVIMIENTO[m.clase] || m.clase} · {m.costo !== 0 ? `${fmt(m.costo)} al costo` : `${fmt(m.pago)} pagados`}{m.explica ? ` · ${m.explica}` : ""}</div>)}
          </div>}
        </div>); })}
    </div>);
}

// De dónde salió lo de una actividad (sólo lo que tiene: tres de cada cuatro renglones decían «Insumos $0 · Maquinaria $0»).
function EnQueSeFue({ g }) {
  const partes = [["mano de obra", g.mo], ["insumos", g.ins], ["maquinaria", g.maq], ["gasto", g.gastos]].filter(([, v]) => v);
  return <div className="text-xs text-muted" style={{ marginTop: 3 }}>{g.count} registro{g.count === 1 ? "" : "s"}{partes.length > 1 ? partes.map(([n, v]) => ` · ${n} ${fmt(v)}`).join("") : partes.length ? ` · ${partes[0][0]}` : ""}</div>;
}

// POR PARCELA: lo que llevó cada una en cada ciclo, con la misma cuenta que «Por cultivo y ciclo» y Finanzas (suma lo mismo).
// Tocar un ciclo enseña en qué se fue; si ese ciclo está en el Calendario, de ahí se abre su reporte completo.
function PorParcela({ data, verSiembra }) {
  const renglones = useRenglonesConCiclo(data), P = useMemo(() => porParcelaYCiclo(renglones), [renglones]), [abierto, setAbierto] = useState(""), { siembras, cicloDe } = porCiclo(data);
  const orden = [...(data.parcelas || [])].sort((a, b) => (a.activo === false) - (b.activo === false));
  return <>
    <div className="text-xs text-muted mb-3" style={{ paddingLeft: 4 }}>Lo que llevó cada parcela en cada ciclo, del más nuevo al más viejo. Toca un ciclo para ver en qué se fue.</div>
    {orden.length === 0 && <div className="text-muted text-sm" style={{ textAlign: "center", padding: "32px 0" }}>Todavía no hay parcelas.</div>}
    {orden.map(p => { const x = P.get(p.id), suyas = siembras.filter(s => s.parcelaId === p.id), sinCosto = suyas.filter(s => !x?.ciclos.some(c => c.clave === cicloDe.get(s.id)?.clave));
      return <div key={p.id} className="card" aria-label={`Ciclos de ${p.nombre}`}>
        <div className="flex-b mb-2" style={{ alignItems: "flex-start", gap: 10 }}>
          <div style={{ minWidth: 0 }}><div className="font-bold font-syne" style={{ fontSize: 15 }}>{p.emoji} {p.nombre}</div><div className="text-xs text-muted">{[p.hectareas ? `${fmtN(p.hectareas)} ha` : "", p.activo === false ? "ya no se trabaja" : ""].filter(Boolean).join(" · ")}</div></div>
          {x && <div style={{ textAlign: "right", flex: "0 0 auto" }}><div className="font-bold">{fmt(x.costo)}</div><div className="text-xs text-muted">costo directo</div></div>}
        </div>
        {!x && !sinCosto.length && <div className="text-xs text-muted">Todavía no tiene costos ni siembras.</div>}
        {(x?.ciclos || []).map(c => { const k = `${p.id}|${c.clave}`, sus = suyas.filter(q => cicloDe.get(q.id)?.clave === c.clave), ab = abierto === k;
          return <div key={c.clave} style={{ borderTop: "1px solid var(--border-soft)" }}>
            <button className="ciclo-cabeza" aria-expanded={ab} style={{ padding: "8px 0", width: "100%" }} onClick={() => setAbierto(ab ? "" : k)}>
              <span style={{ minWidth: 0 }}><span className="font-bold">{c.nombre}</span>{enLaTierra(sus).sembradas.length ? <span className="badge badge-green" style={{ marginLeft: 6 }}>en la tierra</span> : null}
                <span className="text-xs text-muted" style={{ display: "block", marginTop: 2 }}>{periodoCorto(c.desde, c.hasta)}{c.ingresos ? <> · vendido {fmt(c.ingresos)} · <b style={{ color: c.resultado >= 0 ? "var(--safe)" : "var(--red)" }}>resultado {fmt(c.resultado)}</b></> : null}</span></span>
              <span className="font-bold" style={{ flex: "0 0 auto" }}>{fmt(c.costo)}</span>
            </button>
            {ab && <div style={{ paddingBottom: 8 }} aria-label={`En qué se fue ${c.nombre} en ${p.nombre}`}>
              {c.actividades.map(a => <div key={a.actividad} className="flex-b text-sm" style={{ padding: "2px 0", gap: 10 }}><span style={{ minWidth: 0 }}>{a.actividad}</span><span style={{ flex: "0 0 auto" }}>{fmt(a.costo)}</span></div>)}
              {sus.map(q => <button key={q.id} className="btn btn-outline btn-sm" style={{ marginTop: 8, marginRight: 6 }} onClick={() => verSiembra(q.id)}>Ver el reporte de {sus.length > 1 ? `la del ${fechaCorta(q.fechaSiembra)}${q.variedadNombre ? ` (${q.variedadNombre})` : ""}` : "esta siembra"} ›</button>)}
            </div>}
          </div>; })}
        {x && (x.sin.costo > 0 || x.sin.ingresos > 0) && <div className="flex-b text-sm" style={{ borderTop: "1px solid var(--border-soft)", padding: "8px 0", gap: 10, color: "var(--gold)" }}><span style={{ minWidth: 0 }}>Sin cultivo dicho<span className="text-xs" style={{ display: "block" }}>{periodoCorto(x.sin.desde, x.sin.hasta)}: la parcela no tenía ciclo y nadie escribió de qué era</span></span><b style={{ flex: "0 0 auto" }}>{fmt(x.sin.costo || x.sin.ingresos)}</b></div>}
        {sinCosto.length > 0 && <div className="text-xs text-muted" style={{ borderTop: "1px solid var(--border-soft)", paddingTop: 6 }}>En el Calendario, sin costos suyos: {sinCosto.map((s, i) => <span key={s.id}>{i ? " · " : ""}<button className="acc-link" style={{ padding: 0 }} onClick={() => verSiembra(s.id)}>{nombreDeSiembra(data, s)}</button> ({estadoDeSiembra(s)})</span>)}</div>}
      </div>; })}
  </>;
}

function AdminReportes({ data, navParam, setNavParam, add, upd, session }) {
  // navParam: null | {tipo:"siembra", valor:siembraId}
  const [vista, setVista] = useState("parcelas"), hoy = today(), renglones = useRenglonesConCiclo(data);
  // Comparar y el detalle de una temporada: la cuenta por ciclo de «Para decidir». Sólo se hace si se está viendo.
  const seCompara = vista === "comparar" || navParam?.tipo === "temporada";
  const analisis = useMemo(() => (seCompara ? analisisDe(data, { hoy }) : null), [renglones, data.parcelas, hoy, seCompara]);   // eslint-disable-line
  const paraComparar = (analisis?.cultivos || []).filter(x => x.ciclos.length > 1), bodegaSinCultivo = seCompara ? vendidoSinCultivo(data).bodega : 0;

  // ── Detalle de una siembra (ciclo cultivo-parcela) ──
  if (navParam?.tipo === "siembra") {
    const r = reporteSiembra(data, navParam.valor);
    if (!r) { setNavParam(null); return null; }
    const si = r.si;
    return (
      <div>
        <div className="top-bar">
          <button className="btn-ghost" onClick={() => setNavParam(null)}>‹</button>
          <h2>{nombreDeSiembra(data, si)}</h2>
        </div>
        <div className="section-pad">
          <div className="stat-row">
            <div className="stat-card wide">
              <div className="stat-label">{r.completo?.hayMas ? "Costo completo del ciclo" : "Costo total del ciclo"}</div>
              <div className="stat-val" style={{ fontSize: 26 }}>{fmt(r.completo?.hayMas ? r.completo.completo : r.total)}</div>
              {r.completo?.hayMas && <div className="stat-sub">Costo directo {fmt(r.total)} · el desglose está abajo</div>}
              <div className="stat-sub">{r.p?.nombre} · {si.cultivoNombre} · {periodoCorto(si.fechaSiembra, si.fechaCosechaReal || si.fechaCosechaEstimada)}</div>
            </div>
          </div>
          <div className="stat-row">
            <div className="stat-card"><div className="stat-label">Costo directo / hectárea</div><div className="stat-val" style={{ fontSize: 17 }}>{fmt(r.porHa)}</div></div>
            <div className="stat-card"><div className="stat-label">Ingresos</div><div className="stat-val" style={{ fontSize: 17, color: "var(--safe)" }}>{r.ingresoTotal > 0 ? fmt(r.ingresoTotal) : "—"}</div></div>
          </div>
          <LoQueDejo titulo="Utilidad del ciclo" ingreso={r.ingresoTotal} costo={r.total} completo={r.completo} data={data} />
          <DosCifras c={r.completo} data={data} ingreso={r.ingresoTotal > 0 ? r.ingresoTotal : null} superficie={r.superficie} hasta={si.fechaCosechaReal || null} />

          {r.presupuesto > 0 && (
            <div className="card">
              <div className="card-title">Presupuesto vs. real</div>
              <div className="flex-b text-sm" style={{ marginBottom: 3 }}><span className="text-muted">Presupuestado</span><span>{fmt(r.presupuesto)}</span></div>
              <div className="flex-b text-sm" style={{ marginBottom: 6 }}><span className="text-muted">Gastado</span><span className="font-bold">{fmt(r.total)}</span></div>
              <div className="progress"><div className={`progress-fill ${r.avancePresupuesto > 100 ? "red" : r.avancePresupuesto > 85 ? "gold" : "green"}`} style={{ width: `${Math.min(100, r.avancePresupuesto)}%` }} /></div>
              <div className="text-xs mt-2" style={{ color: r.avancePresupuesto > 100 ? "var(--red)" : "var(--muted)" }}>
                {r.avancePresupuesto > 100
                  ? `Excedido por ${fmt(r.total - r.presupuesto)} (${Math.round(r.avancePresupuesto - 100)}% sobre presupuesto)`
                  : `${Math.round(r.avancePresupuesto)}% usado · queda ${fmt(r.presupuesto - r.total)}`}
              </div>
            </div>
          )}

          {r.cosechaTotal > 0 && (
            <div className="card" style={{ background: "rgba(245,166,35,.05)", border: "1px solid rgba(245,166,35,.2)" }}>
              <div className="card-title">Cosecha y rendimiento</div>
              <div className="flex-b text-sm" style={{ marginBottom: 4 }}><span className="text-muted">Total cosechado{r.porBascula ? " (por báscula)" : ""}</span><span className="font-bold">{fmtN(r.cosechaTotal)} {r.cosechaUnidad}</span></div>
              <div className="flex-b text-sm" style={{ marginBottom: 4 }}><span className="text-muted">Rendimiento/ha</span><span className="font-bold">{fmtN(Math.round(r.rendimientoHa))} {r.cosechaUnidad}/ha</span></div>
              <div className="flex-b text-sm"><span className="text-muted">Costo por {r.cosechaUnidad}</span><span className="font-bold text-accent">{fmt(r.costoPorUnidad)}</span></div>
            </div>
          )}

          <div className="card">
            <div className="card-title">Composición del costo</div>
            {[["Mano de obra", r.mo], ["Insumos", r.ins], ["Maquinaria", r.maq], ["Gastos directos", r.gastos]].map(([l, v]) => (
              <div key={l} style={{ marginBottom: 12 }}>
                <div className="flex-b mb-2"><span className="text-sm">{l}</span><span className="text-sm font-bold">{fmt(v)}</span></div>
                <div className="progress"><div className="progress-fill green" style={{ width: `${r.total ? (v / r.total) * 100 : 0}%` }} /></div>
              </div>
            ))}
          </div>

          <div className="card">
            <div className="card-title">Desglose por actividad</div>
            {r.porActividad.length === 0 && <div className="text-muted text-sm">Sin actividades en este ciclo</div>}
            {r.porActividad.map(g => (
              <div key={g.tipo} style={{ borderBottom: "1px solid var(--border)", paddingBottom: 10, marginBottom: 10 }}>
                <div className="flex-b"><span className="font-bold text-sm">{g.tipo}</span><span className="li-val">{fmt(g.total)}</span></div>
                <EnQueSeFue g={g} />
              </div>
            ))}
          </div>

          <div className="card">
            <div className="card-title">Insumos utilizados en el ciclo</div>
            {r.porInsumo.length === 0 && <div className="text-muted text-sm">Sin insumos registrados</div>}
            {r.porInsumo.map(i => (
              <div key={i.nombre} className="list-item">
                <div className="li-icon"><Ic e={i.emoji || "📦"} /></div>
                <div className="li-body"><div className="li-title">{i.nombre}</div><div className="li-sub">{fmtN(i.cantidad)} {i.unidad}</div></div>
                <div className="li-right"><div className="li-val">{fmt(i.costo)}</div></div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // ── Detalle de una temporada (cultivo + año, todas las parcelas) ──
  if (navParam?.tipo === "temporada") {
    const c = analisis?.ciclos.find(x => x.clave === navParam.valor);
    if (!c) { setNavParam(null); return null; }
    const t = reporteTemporada(data, c), emoji = (data.cultivos || []).find(x => nombreDelCultivo(x.nombre) === c.cultivo)?.emoji || "🌱";
    return (
      <div>
        <div className="top-bar">
          <button className="btn-ghost" onClick={() => setNavParam(null)}>‹</button>
          <h2>{emoji} {c.nombre}</h2>
        </div>
        <div className="section-pad">
          <div className="stat-row">
            <div className="stat-card wide">
              <div className="stat-label">{t.completo?.hayMas ? "Costo completo de la temporada" : "Costo total de la temporada"}</div>
              <div className="stat-val" style={{ fontSize: 26 }}>{fmt(t.completo?.hayMas ? t.completo.completo : t.total)}</div>
              {t.completo?.hayMas && <div className="stat-sub">Costo directo {fmt(t.total)} · el desglose está abajo</div>}
              <div className="stat-sub">{t.parcelas.length} {t.parcelas.length === 1 ? "parcela" : "parcelas"} · {haDicha(t)}{c.primero ? ` · ${periodoCorto(c.primero, c.ultimo)}` : ""}</div>
            </div>
          </div>
          <div className="stat-row">
            <div className="stat-card"><div className="stat-label">Costo directo / hectárea</div><div className="stat-val" style={{ fontSize: 17 }}>{t.hectareas ? fmt(t.porHa) : "—"}</div></div>
            <div className="stat-card"><div className="stat-label">Ingresos</div><div className="stat-val" style={{ fontSize: 17, color: "var(--safe)" }}>{t.ingresoTotal > 0 ? fmt(t.ingresoTotal) : "—"}</div></div>
          </div>
          <LoQueDejo titulo="Utilidad de la temporada" ingreso={t.ingresoTotal} costo={t.total} completo={t.completo} data={data} />
          <DosCifras c={t.completo} data={data} ingreso={t.ingresoTotal > 0 ? t.ingresoTotal : null} superficie={t.hectareas} />

          {t.presupuesto > 0 && (
            <div className="card">
              <div className="card-title">Presupuesto vs. real</div>
              <div className="flex-b text-sm" style={{ marginBottom: 3 }}><span className="text-muted">Presupuestado</span><span>{fmt(t.presupuesto)}</span></div>
              <div className="flex-b text-sm" style={{ marginBottom: 6 }}><span className="text-muted">Gastado</span><span className="font-bold">{fmt(t.total)}</span></div>
              <div className="progress"><div className={`progress-fill ${t.avancePresupuesto > 100 ? "red" : t.avancePresupuesto > 85 ? "gold" : "green"}`} style={{ width: `${Math.min(100, t.avancePresupuesto)}%` }} /></div>
              <div className="text-xs mt-2" style={{ color: t.avancePresupuesto > 100 ? "var(--red)" : "var(--muted)" }}>
                {t.avancePresupuesto > 100
                  ? `Excedido por ${fmt(t.total - t.presupuesto)} (${Math.round(t.avancePresupuesto - 100)}% sobre presupuesto)`
                  : `${Math.round(t.avancePresupuesto)}% usado · queda ${fmt(t.presupuesto - t.total)}`}
              </div>
            </div>
          )}

          {t.cosechaTotal > 0 && (
            <div className="card" style={{ background: "rgba(245,166,35,.05)", border: "1px solid rgba(245,166,35,.2)" }}>
              <div className="card-title">Cosecha y rendimiento</div>
              <div className="flex-b text-sm" style={{ marginBottom: 4 }}><span className="text-muted">Total cosechado</span><span className="font-bold">{fmtN(t.cosechaTotal)} {t.cosechaUnidad}</span></div>
              {t.hectareas > 0 && <div className="flex-b text-sm" style={{ marginBottom: 4 }}><span className="text-muted">Rendimiento promedio/ha</span><span className="font-bold">{fmtN(Math.round(t.rendimientoHa))} {t.cosechaUnidad}/ha</span></div>}
              <div className="flex-b text-sm"><span className="text-muted">Costo por {t.cosechaUnidad}</span><span className="font-bold text-accent">{fmt(t.costoPorUnidad)}</span></div>
            </div>
          )}

          <div className="card">
            <div className="card-title">Costos por tipo</div>
            <div className="flex-b text-sm" style={{ marginBottom: 4 }}><span className="text-muted"><Ic e="👷" /> Mano de obra</span><span className="font-bold">{fmt(t.mo)}</span></div>
            <div className="flex-b text-sm" style={{ marginBottom: 4 }}><span className="text-muted"><Ic e="🧪" /> Insumos</span><span className="font-bold">{fmt(t.ins)}</span></div>
            <div className="flex-b text-sm" style={{ marginBottom: 4 }}><span className="text-muted"><Ic e="🚜" /> Maquinaria</span><span className="font-bold">{fmt(t.maq)}</span></div>
            <div className="flex-b text-sm"><span className="text-muted"><Ic e="🧾" /> Gastos directos</span><span className="font-bold">{fmt(t.gastos)}</span></div>
          </div>

          <div className="card">
            <div className="card-title">Desglose por actividad</div>
            {t.porActividad.length === 0 && <div className="text-muted text-sm">Sin actividades en esta temporada</div>}
            {t.porActividad.map(g => (
              <div key={g.tipo} style={{ borderBottom: "1px solid var(--border)", paddingBottom: 10, marginBottom: 10 }}>
                <div className="flex-b"><span className="font-bold text-sm">{g.tipo}</span><span className="li-val">{fmt(g.total)}</span></div>
                <EnQueSeFue g={g} />
              </div>
            ))}
          </div>

          <div className="card">
            <div className="card-title">Insumos utilizados en la temporada</div>
            {t.porInsumo.length === 0 && <div className="text-muted text-sm">Sin insumos registrados</div>}
            {t.porInsumo.map(i => (
              <div key={i.nombre} className="list-item">
                <div className="li-icon"><Ic e={i.emoji || "📦"} /></div>
                <div className="li-body"><div className="li-title">{i.nombre}</div><div className="li-sub">{fmtN(i.cantidad)} {i.unidad}</div></div>
                <div className="li-right"><div className="li-val">{fmt(i.costo)}</div></div>
              </div>
            ))}
          </div>

          {t.porParcela.length > 1 && (
            <div className="card">
              <div className="card-title">Por parcela</div>
              <div className="text-xs text-muted mb-2">Toca una parcela para ver el reporte de su siembra.</div>
              {t.porParcela.map(pp => (
                <div key={pp.id} className="list-item" style={pp.siembra ? { cursor: "pointer" } : undefined} onClick={pp.siembra ? () => setNavParam({ tipo: "siembra", valor: pp.siembra }) : undefined}>
                  <div className="li-body">
                    <div className="li-title">{pp.nombre}</div>
                    <div className="li-sub">{[pp.suelta ? "trabajos sueltos" : pp.ha ? `${fmtN(pp.ha)} ha` : "", pp.cosecha > 0 ? `${fmtN(pp.cosecha)} ${pp.cosechaUnidad}` : "", pp.siembra ? "" : "sin siembra en el Calendario"].filter(Boolean).join(" · ")}</div>
                  </div>
                  <div className="li-right">
                    <div className="li-val">{fmt(pp.costo)}</div>
                    {pp.ingresos > 0 && <div className="li-val-sub" style={{ color: pp.utilidad >= 0 ? "var(--safe)" : "var(--red)" }}>resultado {fmt(pp.utilidad)}</div>}
                  </div>
                </div>
              ))}
              {c.sinParcela > 0 && <div className="flex-b text-sm text-muted" style={{ paddingTop: 8, gap: 10 }}><span>En la bodega o sin parcela dicha</span><span>{fmt(c.sinParcela)}</span></div>}
            </div>
          )}
        </div>
      </div>
    );
  }

  // ── Vista general ──
  return (
    <div>
      <div className="top-bar"><h2>Reportes</h2></div>
      <div className="tabs-pill">
        {[["disenar", "Diseñar un reporte"], ["decidir", "Para decidir"], ["cultivos", "Por cultivo y ciclo"], ["parcelas", "Por parcela"], ["comparar", "Comparar"], ["mes", "Cierre de mes"]].map(([v, lb]) => (
          <button key={v} className={`tab-pill${vista === v ? " active" : ""}`} onClick={() => setVista(v)}>{lb}</button>
        ))}
      </div>
      <div className="section-pad">
        {vista === "mes" && <><PorValidar data={data} /><CierreDeMes data={data} add={add} session={session || { role: "dueno" }} /></>}
        {vista === "parcelas" && <PorParcela data={data} verSiembra={(id) => setNavParam({ tipo: "siembra", valor: id })} />}
        {/* Por cultivo y ciclo (Luis, 18 dic): la forma vieja agrupaba por el año en que se registró la siembra y todo el
            ajo salía en «Ajo 2026». Ahora son los ciclos de src/ciclosDelRancho.js, los mismos de Finanzas → Resultados. */}
        {vista === "disenar" && <DisenadorDeReportes data={data} session={session} />}
        {vista === "decidir" && <ParaDecidir data={data} upd={upd} session={session} />}
        {vista === "cultivos" && <CiclosDelRancho data={data} titulo="Por cultivo y ciclo" quien={session?.nombre || ""} />}
        {vista === "comparar" && (
          <>
            <div className="text-xs text-muted mb-3" style={{ paddingLeft: 4 }}>Los ciclos de un mismo cultivo, uno junto al otro: costo, rendimiento y utilidad. Son las mismas cifras de Finanzas → Resultado por ciclo.{bodegaSinCultivo > 0 ? ` Lo que la bodega le ha tomado al rancho (${fmt(bodegaSinCultivo)}) no dice de qué cultivo fue: no está en ningún ciclo.` : ""}</div>
            {!paraComparar.length && <div className="text-muted text-sm" style={{ textAlign: "center", padding: "20px 0" }}>{analisis?.ciclos.length ? "Todavía no hay dos ciclos del mismo cultivo para comparar." : "Sin siembras para comparar"}</div>}
            {paraComparar.map(({ cultivo: cul, ciclos }) => {
              const temporadas = ciclos.map(x => reporteTemporada(data, x)), maxCosto = Math.max(...temporadas.map(t => t.total), 1), maxRend = Math.max(...temporadas.map(t => t.rendimientoHa), 1);
              return (
                <div key={cul} className="card" aria-label={`Comparar ${cul}`}>
                  <div className="font-bold font-syne mb-3" style={{ fontSize: 15 }}>{(data.cultivos || []).find(c => nombreDelCultivo(c.nombre) === cul)?.emoji || "🌱"} {cul}</div>
                  {temporadas.map(t => (
                    <div key={t.c.clave} style={{ borderBottom: "1px solid var(--border)", paddingBottom: 12, marginBottom: 12, cursor: "pointer" }} onClick={() => setNavParam({ tipo: "temporada", valor: t.c.clave })}>
                      <div className="flex-b mb-2" style={{ gap: 10, alignItems: "flex-start" }}>
                        <span className="font-bold text-sm">{t.c.nombre} ›</span>
                        <span className="text-xs text-muted" style={{ textAlign: "right" }}>{t.parcelas.length} {t.parcelas.length === 1 ? "parcela" : "parcelas"}{t.hectareas ? ` · ${fmtN(t.hectareas)} ha` : ""}</span>
                      </div>
                      {t.c.estado === "incompleto" && <div className="text-xs mb-1" style={{ color: "var(--gold)" }}>No está capturado desde su inicio: le faltan costos</div>}
                      <div className="flex-b text-xs mb-1"><span className="text-muted">Costo directo{t.hectareas ? ` · ${fmt(t.porHa)} por hectárea` : ""}</span><span>{fmt(t.total)}</span></div>
                      <div className="progress mb-2"><div className="progress-fill green" style={{ width: `${(t.total / maxCosto) * 100}%` }} /></div>
                      <div className="flex-b text-xs mb-1"><span className="text-muted">Rendimiento</span><span>{t.rendimientoHa > 0 ? `${fmtN(Math.round(t.rendimientoHa))} ${t.cosechaUnidad}/ha` : t.cosechaTotal > 0 ? `${fmtN(t.cosechaTotal)} ${t.cosechaUnidad}` : "—"}</span></div>
                      <div className="progress mb-2"><div className="progress-fill" style={{ width: `${(t.rendimientoHa / maxRend) * 100}%`, background: "var(--gold)" }} /></div>
                      <div className="flex-b text-xs">
                        <span className="text-muted">Costo/{t.cosechaUnidad || "u"}: <span className="font-bold text-accent">{t.cosechaTotal > 0 ? fmt(t.costoPorUnidad) : "—"}</span></span>
                        {t.ingresoTotal > 0 ? <span className="font-bold" style={{ color: t.utilidad >= 0 ? "var(--safe)" : "var(--red)" }}>Utilidad {fmt(t.utilidad)}</span> : <span className="text-muted">{bodegaSinCultivo > 0 ? "Sin ventas con su cultivo dicho" : "Sin ventas registradas"}</span>}
                      </div>
                    </div>
                  ))}
                  {(() => {
                    const conRend = temporadas.filter(t => t.rendimientoHa > 0);
                    if (conRend.length < 2) return null;
                    const mejor = conRend.reduce((a, b) => b.rendimientoHa > a.rendimientoHa ? b : a);
                    const conCosecha = temporadas.filter(t => t.cosechaTotal > 0);
                    const barato = conCosecha.length >= 2 ? conCosecha.reduce((a, b) => b.costoPorUnidad < a.costoPorUnidad ? b : a) : null;
                    return (
                      <div className="alert alert-blue" style={{ marginTop: 4 }}>
                        <span className="alert-icon"><Ic e="📊" /></span>
                        <div className="alert-body">
                          <div className="alert-desc">Mejor rendimiento: {mejor.c.nombre}{barato ? ` · Más barato por unidad: ${barato.c.nombre}` : ""}</div>
                        </div>
                      </div>
                    );
                  })()}
                </div>
              );
            })}
          </>
        )}
      </div>
    </div>
  );
}

export default AdminReportes;

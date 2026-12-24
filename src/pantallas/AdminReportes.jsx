// La pantalla «AdminReportes» y lo que sólo ella usa. Salió de App.jsx TAL CUAL (etapa 3 de docs/PARTIR-APP.md): se baja hasta
// que se abre (src/perezosa.jsx). Lo que comparte con otras pantallas lo trae de ../piezas.jsx.
import { useState, useMemo } from "react";
import { costoCompleto, capturadoDespues } from "../indirectos.js";
import { cerrarMes, reabrirMes, estadoDeMes, ajustesPosteriores } from "../cierreMes.js";
import { conciliarMes } from "../conciliacion.js";
import { historialDeParcela } from "../ciclos.js";
import { Ic } from "../icons.jsx";
import { fmt, fmtN, sumarDinero, sumarDias, periodoCorto } from "../calculos";
import { estadoDeSiembra } from "../siembras.js";
import { costoDe, today, nombreSiembra, anioSiembra, siembraActiva, reporteSiembra, quienDe, puedeOp, seOfrece, PorValidar, CiclosDelRancho, useCiclosDelRancho, useRenglonesConCiclo, BotonPdf, HojaPdf } from "../piezas.jsx";
import { hojaDelCierre } from "../reportesPdf.js";
import { armarReporte, hojaDelDiseno, opcionesDe, DIMENSIONES, DETALLES, CONCEPTOS, EXTRAS, renglonEnPalabras, PERIODOS, periodoDe, DISENO_INICIAL } from "../disenador.js";
import { MOMENTOS_DEL_CICLO } from "../ciclosDelRancho.js";
import { LLAVES } from "../supabase.js";
import ParaDecidir from "./ParaDecidir.jsx";

// Reporte de una temporada (todas las siembras de un cultivo en un año).
// Devuelve totales agregados, parcelas únicas, hectáreas, cosecha total, etc.
function reporteTemporada(data, cultivoNombre, anio) {
  const semb = (data.siembras || []).filter(s => s.cultivoNombre === cultivoNombre && anioSiembra(s) === anio);
  const reps = semb.map(s => ({ s, r: reporteSiembra(data, s.id) }));
  const total = reps.reduce((sum, x) => sum + (x.r.total || 0), 0);
  const completo = costoCompleto({ directo: total, ajustes: reps.flatMap(x => x.r.completo?.ajustesLista || []), indirecto: { renglones: reps.flatMap(x => x.r.completo?.renglones || []), total: sumarDinero(reps.map(x => x.r.completo?.indirecto || 0)) } });
  const mo = reps.reduce((sum, x) => sum + (x.r.mo || 0), 0);
  const ins = reps.reduce((sum, x) => sum + (x.r.ins || 0), 0);
  const maq = reps.reduce((sum, x) => sum + (x.r.maq || 0), 0);
  const ingresoTotal = reps.reduce((sum, x) => sum + (x.r.ingresoTotal || 0), 0);
  const presupuesto = reps.reduce((sum, x) => sum + (x.r.presupuesto || 0), 0);
  const parcelaIds = new Set(semb.map(s => s.parcelaId).filter(Boolean));
  const parcelas = [...parcelaIds].map(pid => (data.parcelas || []).find(p => p.id === pid)).filter(Boolean);
  const hectareas = parcelas.reduce((s, p) => s + (p.hectareas || 0), 0);
  const cosechaTotal = reps.reduce((sum, x) => sum + (x.r.cosechaTotal || 0), 0);
  const cosechaUnidad = reps.find(x => x.r.cosechaUnidad)?.r.cosechaUnidad || "";
  const utilidad = ingresoTotal - total;
  const rendimientoHa = hectareas > 0 ? cosechaTotal / hectareas : 0;
  const costoPorUnidad = cosechaTotal > 0 ? total / cosechaTotal : 0;

  // Tablas agregadas: combinar porActividad y porInsumo de todas las siembras
  const porActividad = {};
  reps.forEach(({ r }) => (r.porActividad || []).forEach(g => {
    if (!porActividad[g.tipo]) porActividad[g.tipo] = { tipo: g.tipo, total: 0, mo: 0, ins: 0, maq: 0, count: 0 };
    const x = porActividad[g.tipo];
    x.total += g.total || 0; x.mo += g.mo || 0; x.ins += g.ins || 0; x.maq += g.maq || 0; x.count += g.count || 0;
  }));
  const porInsumo = {};
  reps.forEach(({ r }) => (r.porInsumo || []).forEach(i => {
    const key = i.nombre;
    if (!porInsumo[key]) porInsumo[key] = { nombre: i.nombre, emoji: i.emoji, unidad: i.unidad, cantidad: 0, costo: 0 };
    porInsumo[key].cantidad += i.cantidad || 0;
    porInsumo[key].costo += i.costo || 0;
  }));
  // Por parcela (resumen breve para que aparezca al final)
  const porParcela = reps.map(({ s, r }) => {
    const p = data.parcelas.find(x => x.id === s.parcelaId);
    return {
      siembraId: s.id,
      parcelaNombre: p?.nombre || "—",
      hectareas: p?.hectareas || 0,
      costo: r.total || 0, costoCompleto: r.completo?.completo ?? (r.total || 0),
      ingreso: r.ingresoTotal || 0,
      utilidad: (r.ingresoTotal || 0) - (r.total || 0),
      cosecha: r.cosechaTotal || 0,
      cosechaUnidad: r.cosechaUnidad || "",
    };
  }).sort((a, b) => b.costo - a.costo);

  return {
    completo,
    cultivoNombre, anio, siembras: semb, parcelas, reps,
    total, mo, ins, maq, ingresoTotal, presupuesto, utilidad,
    hectareas, cosechaTotal, cosechaUnidad, rendimientoHa, costoPorUnidad,
    porHa: hectareas > 0 ? total / hectareas : 0,
    porActividad: Object.values(porActividad).sort((a, b) => b.total - a.total),
    porInsumo: Object.values(porInsumo).sort((a, b) => b.costo - a.costo),
    porParcela,
    avancePresupuesto: presupuesto > 0 ? (total / presupuesto) * 100 : 0,
  };
}

// Todas las siembras de una parcela, ordenadas de más reciente a más antigua
function siembrasDeParcela(data, parcelaId) {
  return (data.siembras || []).filter(s => s.parcelaId === parcelaId)
    .sort((a, b) => (b.fechaSiembra || "").localeCompare(a.fechaSiembra || ""));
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
      <div className="mo-act"><span>Costo directo<div className="text-xs text-muted">Lo que se le cargó derecho: es la cifra que siempre ha enseñado este reporte</div></span><span /><b>{fmt(c.directo)}</b></div>
      {c.ajustes !== 0 && <div className="mo-act"><span>Ajustes posteriores<div className="text-xs text-muted">Compras capturadas después que cambian lo que costaba un insumo ese día</div></span><span /><b>{c.ajustes > 0 ? "+" : ""}{fmt(c.ajustes)}</b></div>}
      {Object.entries(c.porFuente).map(([f, m]) => <div key={f} className="mo-act"><span>Indirecto: {f}</span><span /><b>{fmt(m)}</b></div>)}
      <div className="mo-act" style={{ borderTop: "1px solid var(--border)", paddingTop: 8, marginTop: 4 }}><span><b>Costo completo</b></span><span /><b>{fmt(c.completo)}</b></div>
      {superficie > 0 && <div className="text-xs text-muted">Por hectárea: {fmt(c.directo / superficie)} directo · {fmt(c.completo / superficie)} completo</div>}
      {ingreso != null && <div className="text-xs text-muted">Utilidad: {fmt(ingreso - c.directo)} con costo directo · {fmt(ingreso - c.completo)} con costo completo</div>}
      {tarde && tarde.total !== 0 && <div className="text-xs" style={{ color: "var(--gold)", marginTop: 6 }}>{fmt(tarde.total)} de lo indirecto se capturó después de que terminó el periodo. Cuando terminó, lo indirecto decía {fmt(tarde.original)}.</div>}
      {c.hayMas && <button className="acc-link" style={{ marginTop: 8 }} onClick={() => setAbierto(x => !x)}>{abierto ? "Ocultar" : "Ver de dónde sale cada importe"}</button>}
      {abierto && <>
        {c.ajustesLista.map(a => <div key={a.ev} className="text-xs" style={{ marginTop: 8 }}><b>{a.diferencia > 0 ? "+" : ""}{fmt(a.diferencia)}</b> · {fmtN(a.cantidad)} {a.unidad} de {a.articulo} del {a.fecha}: se capturó en {a.original == null ? "sin costo" : fmt(a.original)} y hoy se sabe que eran {fmt(a.recalculado)}. {a.porque} <span className="text-muted">La cifra original no se cambió.</span></div>)}
        {c.renglones.map((r, k) => (
          <div key={k} style={{ marginTop: 8 }}>
            <button className="mo-act" style={{ width: "100%", background: "none", border: 0, color: "inherit", textAlign: "left", padding: 0 }} onClick={() => setCual(cual === k ? null : k)}><span className="text-sm">{r.fecha} · {r.vehiculo || r.nombreFuente}<div className="text-xs text-muted">{r.base}</div></span><span className="text-muted">{cual === k ? "−" : "?"}</span><b>{fmt(r.monto)}</b></button>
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
          <button className="btn btn-outline btn-sm boton-pdf" onClick={() => setHoja(hojaDelDiseno(rep))}><Ic e="📄" /> PDF</button>
        </div>
      </div>
      {rep.n === 0 ? <div className="text-sm text-muted" style={{ marginTop: 8 }}>No hay nada registrado con eso en ese periodo.</div> : <>
        {rep.grupos.map(g => pintarGrupo({ g, prof: 0 }))}
        <div className="flex-b" style={{ borderTop: "2px solid var(--border)", marginTop: 8, paddingTop: 6 }}><span className="font-bold">Total</span>{pintarCifras({ g: rep.total, fuerte: true })}</div>
        {(ex.has("jornadas") || ex.has("porJornada")) && rep.total.jornadas > 0 && <div className="text-xs text-muted" style={{ textAlign: "right" }}>{rep.total.jornadas.toLocaleString("es-MX")} {rep.total.jornadas === 1 ? "jornada" : "jornadas"}{rep.total.porJornada != null ? ` · ${fmt(rep.total.porJornada)} de mano de obra por jornada` : ""}</div>}
        {ex.has("insumos") && rep.total.aplicado.length > 0 && <div className="text-xs text-muted" style={{ textAlign: "right" }}>Lo aplicado: {rep.total.aplicado.length} {rep.total.aplicado.length === 1 ? "producto" : "productos"} · {fmt(rep.total.aplicado.reduce((a, z) => a + (z.costo || 0), 0))}</div>}
        <div className="text-xs text-muted" style={{ marginTop: 4 }}>{rep.n} renglones · {rep.cuadra ? "los grupos suman exacto el total" : "OJO: los grupos no suman el total"} · costo directo</div>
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
    <div className="mo-act"><span>1. Costos directos de producción<div className="text-xs text-muted">en parcelas {fmt(tot.directo)}{(tot.bodega?.total || 0) !== 0 ? ` · en bodega ${tot.bodega.porCultivo.map(b => `${b.cultivo} ${fmt(b.monto)}`).join(", ")}` : ""}{(tot.sinParcela?.total || 0) !== 0 ? ` · actividades sin parcela ${fmt(tot.sinParcela.total)} (${tot.sinParcela.n}: hay que decir de dónde son)` : ""}</div></span><span /><b>{fmt(sumarDinero(tot.directo, tot.bodega?.total || 0, tot.sinParcela?.total || 0))}</b></div>
    <div className="mo-act"><span>2. Costos indirectos atribuibles a producción<div className="text-xs text-muted">repartidos a parcelas {fmt(tot.indirecto)} · pendientes de distribuir {fmt(tot.pendiente || 0)} (falta el dato o la regla para repartirlos)</div></span><span /><b>{fmt(sumarDinero(tot.indirecto, tot.pendiente || 0))}</b></div>
    <div className="mo-act"><span>3. Gastos generales de operación y administración<div className="text-xs text-muted">{(tot.generales?.porCategoria || []).length ? tot.generales.porCategoria.map(g => `${NOMBRE_DE_GASTO[g.categoria] || g.categoria} ${fmt(g.monto)}`).join(" · ") : "sin gastos que no sean de una parcela"} · no se reparten a las parcelas ni suben su costo</div></span><span /><b>{fmt(tot.generales?.total || 0)}</b></div>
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
      <div className="text-xs text-muted" style={{ margin: "6px 0 10px" }}>{s.estado === "cerrado" ? `Cerrado · versión ${s.cierre.version} · lo cerró ${s.cierre.quien?.nombre} el ${s.cierre.fecha}${s.cierre.datos.motivo ? ` · ${s.cierre.datos.motivo}` : ""}. Abajo están las cifras de ese día.` : s.estado === "reabierto" ? `Reabierto por ${s.reaperturas[s.reaperturas.length - 1].quien?.nombre}: ${s.reaperturas[s.reaperturas.length - 1].datos.motivo}. La versión ${s.cierre.version} se conserva.` : "Abierto. Estas cifras se calculan de lo registrado y todavía pueden moverse; cerrar guarda cómo quedaron."}</div>
      {costo.rancho === 0 && s.estado !== "cerrado" ? <div className="text-sm text-muted">Ese mes no tiene costos ni gastos registrados.</div> : s.estado === "cerrado" ? tabla(s.cierre.datos.renglones, s.cierre.datos) : tabla(costo.renglones, costo)}
      {(() => { const de = (data.costoRaya?.actividades || []).filter(x => (x.fecha || "").slice(0, 7) === mes); if (!de.length) return null;
        const t = sumarDinero(de.map(x => x.costoTotal)), sin = sumarDinero(de.filter(x => !x.parcelaId && !x.esBodega).map(x => x.costoTotal));
        return <div className="text-xs" style={{ marginTop: 6, color: "var(--gold)" }}>De la mano de obra de este mes, {fmt(t)} salen de la RAYA importada ({de.some(x => x._deRaya?.estimado) ? "lo pagado en efectivo más la dispersión ESTIMADA de quien se dijo, repartido por día y lugar; la dispersión que no se dijo no viene en la raya" : "lo pagado en efectivo, repartido por día y lugar; lo dispersado por transferencia no viene en la raya"}){sin ? `; ${fmt(sin)} todavía sin parcela (Importar documentos → «De la raya al costo»)` : ""}.</div>; })()}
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
      {foto && <div style={{ marginTop: 8, opacity: 0.85 }}><div className="text-xs text-muted">Versión {foto.version} · {foto.quien?.nombre} · {foto.fecha}{foto.datos.motivo ? ` · ${foto.datos.motivo}` : ""}</div>{tabla(foto.datos.renglones, foto.datos)}</div>}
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
      <div className="card-title">Conciliación de prestaciones y bajas · {conc.mes}</div>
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
            {f.movimientos.map((m, i) => <div key={i}>{m.fecha} · {CLASE_DE_MOVIMIENTO[m.clase] || m.clase} · {m.costo !== 0 ? `${fmt(m.costo)} al costo` : `${fmt(m.pago)} pagados`}{m.explica ? ` · ${m.explica}` : ""}</div>)}
          </div>}
        </div>); })}
    </div>);
}

function AdminReportes({ data, navParam, setNavParam, add, upd, session }) {
  // navParam: null | {tipo:"siembra", valor:siembraId}
  const [vista, setVista] = useState("parcelas");

  // ── Detalle de una siembra (ciclo cultivo-parcela) ──
  if (navParam?.tipo === "siembra") {
    const r = reporteSiembra(data, navParam.valor);
    if (!r) { setNavParam(null); return null; }
    const si = r.si;
    return (
      <div>
        <div className="top-bar">
          <button className="btn-ghost" onClick={() => setNavParam(null)}>‹</button>
          <h2>{nombreSiembra(si)}</h2>
        </div>
        <div className="section-pad">
          <div className="stat-row">
            <div className="stat-card wide">
              <div className="stat-label">{r.completo?.hayMas ? "Costo completo del ciclo" : "Costo total del ciclo"}</div>
              <div className="stat-val" style={{ fontSize: 26 }}>{fmt(r.completo?.hayMas ? r.completo.completo : r.total)}</div>
              {r.completo?.hayMas && <div className="stat-sub">Costo directo {fmt(r.total)} · el desglose está abajo</div>}
              <div className="stat-sub">{r.p?.nombre} · {si.cultivoNombre} · {si.fechaSiembra} → {si.fechaCosechaReal || si.fechaCosechaEstimada}</div>
            </div>
          </div>
          <div className="stat-row">
            <div className="stat-card"><div className="stat-label">Costo directo / hectárea</div><div className="stat-val" style={{ fontSize: 17 }}>{fmt(r.porHa)}</div></div>
            <div className="stat-card"><div className="stat-label">Ingresos</div><div className="stat-val" style={{ fontSize: 17, color: "var(--safe)" }}>{fmt(r.ingresoTotal)}</div></div>
          </div>
          <div className="stat-row">
            <div className="stat-card wide">
              <div className="stat-label">Utilidad del ciclo</div>
              <div className="stat-val" style={{ fontSize: 22, color: r.utilidad >= 0 ? "var(--safe)" : "var(--red)" }}>{fmt(r.utilidad)}</div>
              {r.completo?.hayMas && <div className="stat-sub">Con costo directo. Con costo completo: {fmt(r.ingresoTotal - r.completo.completo)}</div>}
            </div>
          </div>
          <DosCifras c={r.completo} data={data} ingreso={r.ingresoTotal} superficie={r.superficie} hasta={si.fechaCosechaReal || null} />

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
              <div className="flex-b text-sm" style={{ marginBottom: 4 }}><span className="text-muted">Total cosechado</span><span className="font-bold">{fmtN(r.cosechaTotal)} {r.cosechaUnidad}</span></div>
              <div className="flex-b text-sm" style={{ marginBottom: 4 }}><span className="text-muted">Rendimiento/ha</span><span className="font-bold">{fmtN(Math.round(r.rendimientoHa))} {r.cosechaUnidad}/ha</span></div>
              <div className="flex-b text-sm"><span className="text-muted">Costo por {r.cosechaUnidad}</span><span className="font-bold text-accent">{fmt(r.costoPorUnidad)}</span></div>
            </div>
          )}

          <div className="card">
            <div className="card-title">Composición del costo</div>
            {[["Mano de obra", r.mo], ["Insumos", r.ins], ["Maquinaria", r.maq], ["Gastos directos", r.costoEgr + r.costoComp]].map(([l, v]) => (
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
                <div className="text-xs text-muted" style={{ marginTop: 3 }}>{g.count} registro(s) · MO {fmt(g.mo)} · Insumos {fmt(g.ins)} · Maquinaria {fmt(g.maq)}</div>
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
    const { cultivo, anio } = navParam.valor;
    const t = reporteTemporada(data, cultivo, anio);
    if (!t || t.siembras.length === 0) { setNavParam(null); return null; }
    const emoji = (data.cultivos || []).find(c => c.nombre === cultivo)?.emoji || "🌱";
    return (
      <div>
        <div className="top-bar">
          <button className="btn-ghost" onClick={() => setNavParam(null)}>‹</button>
          <h2>{emoji} {cultivo} {anio}</h2>
        </div>
        <div className="section-pad">
          <div className="stat-row">
            <div className="stat-card wide">
              <div className="stat-label">{t.completo?.hayMas ? "Costo completo de la temporada" : "Costo total de la temporada"}</div>
              <div className="stat-val" style={{ fontSize: 26 }}>{fmt(t.completo?.hayMas ? t.completo.completo : t.total)}</div>
              {t.completo?.hayMas && <div className="stat-sub">Costo directo {fmt(t.total)} · el desglose está abajo</div>}
              <div className="stat-sub">{t.parcelas.length} {t.parcelas.length === 1 ? "parcela" : "parcelas"} · {fmtN(t.hectareas)} ha · {t.siembras.length} {t.siembras.length === 1 ? "siembra" : "siembras"}</div>
            </div>
          </div>
          <div className="stat-row">
            <div className="stat-card"><div className="stat-label">Costo directo / hectárea</div><div className="stat-val" style={{ fontSize: 17 }}>{fmt(t.porHa)}</div></div>
            <div className="stat-card"><div className="stat-label">Ingresos</div><div className="stat-val" style={{ fontSize: 17, color: "var(--safe)" }}>{fmt(t.ingresoTotal)}</div></div>
          </div>
          <div className="stat-row">
            <div className="stat-card wide">
              <div className="stat-label">Utilidad de la temporada</div>
              <div className="stat-val" style={{ fontSize: 22, color: t.utilidad >= 0 ? "var(--safe)" : "var(--red)" }}>{fmt(t.utilidad)}</div>
              {t.completo?.hayMas && <div className="stat-sub">Con costo directo. Con costo completo: {fmt(t.ingresoTotal - t.completo.completo)}</div>}
            </div>
          </div>
          <DosCifras c={t.completo} data={data} ingreso={t.ingresoTotal} superficie={t.hectareas} />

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
              <div className="flex-b text-sm" style={{ marginBottom: 4 }}><span className="text-muted">Rendimiento promedio/ha</span><span className="font-bold">{fmtN(Math.round(t.rendimientoHa))} {t.cosechaUnidad}/ha</span></div>
              <div className="flex-b text-sm"><span className="text-muted">Costo por {t.cosechaUnidad}</span><span className="font-bold text-accent">{fmt(t.costoPorUnidad)}</span></div>
            </div>
          )}

          <div className="card">
            <div className="card-title">Costos por tipo</div>
            <div className="flex-b text-sm" style={{ marginBottom: 4 }}><span className="text-muted"><Ic e="👷" /> Mano de obra</span><span className="font-bold">{fmt(t.mo)}</span></div>
            <div className="flex-b text-sm" style={{ marginBottom: 4 }}><span className="text-muted"><Ic e="🧪" /> Insumos</span><span className="font-bold">{fmt(t.ins)}</span></div>
            <div className="flex-b text-sm"><span className="text-muted"><Ic e="🚜" /> Maquinaria</span><span className="font-bold">{fmt(t.maq)}</span></div>
          </div>

          <div className="card">
            <div className="card-title">Desglose por actividad</div>
            {t.porActividad.length === 0 && <div className="text-muted text-sm">Sin actividades en esta temporada</div>}
            {t.porActividad.map(g => (
              <div key={g.tipo} style={{ borderBottom: "1px solid var(--border)", paddingBottom: 10, marginBottom: 10 }}>
                <div className="flex-b"><span className="font-bold text-sm">{g.tipo}</span><span className="li-val">{fmt(g.total)}</span></div>
                <div className="text-xs text-muted" style={{ marginTop: 3 }}>{g.count} registro(s) · MO {fmt(g.mo)} · Insumos {fmt(g.ins)} · Maquinaria {fmt(g.maq)}</div>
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
              <div className="text-xs text-muted mb-2">Si quieres ver el detalle individual de una parcela, toca su nombre.</div>
              {t.porParcela.map(pp => (
                <div key={pp.siembraId} className="list-item" style={{ cursor: "pointer" }}
                     onClick={() => setNavParam({ tipo: "siembra", valor: pp.siembraId })}>
                  <div className="li-body">
                    <div className="li-title">{pp.parcelaNombre}</div>
                    <div className="li-sub">
                      {pp.hectareas > 0 ? `${fmtN(pp.hectareas)} ha` : ""}
                      {pp.cosecha > 0 ? ` · ${fmtN(pp.cosecha)} ${pp.cosechaUnidad}` : ""}
                    </div>
                  </div>
                  <div className="li-right">
                    <div className="li-val">{fmt(pp.costo)}</div>
                    <div className="li-val-sub" style={{ color: pp.utilidad >= 0 ? "var(--safe)" : "var(--red)" }}>{fmt(pp.utilidad)} ›</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  // ── Vista general: por parcela y por cultivo ──
  // Para cada parcela: lista de siembras, con la activa marcada
  const cultivosUnicos = [...new Set((data.siembras || []).map(s => s.cultivoNombre))].filter(Boolean);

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
        {vista === "parcelas" && (
          <>
            <div className="text-xs text-muted mb-3" style={{ paddingLeft: 4 }}>Cada parcela muestra su ciclo actual y los anteriores. Toca un ciclo para ver su reporte.</div>
            {data.parcelas.map(p => {
              const semb = siembrasDeParcela(data, p.id);
              const activa = siembraActiva(data, p.id);
              if (semb.length === 0) return (
                <div key={p.id} className="card">
                  <div className="font-bold">{p.emoji} {p.nombre}</div>
                  <div className="text-xs text-muted mt-2">Sin siembras. Regístralas en el Calendario de cultivos.</div>
                </div>
              );
              return (
                <div key={p.id} className="card">
                  <div className="flex-b mb-2">
                    <div className="font-bold font-syne" style={{ fontSize: 15 }}>{p.emoji} {p.nombre}</div>
                    <span className="text-xs text-muted">{p.hectareas} ha</span>
                  </div>
                  {(() => { const h = historialDeParcela(data.siembras || [], p.id), otros = h.traslapes.filter(t => t.otroCultivo);
                    return (h.huecos.length || otros.length) ? <div className="text-xs" style={{ color: "var(--gold)", marginBottom: 6 }}>
                      {h.huecos.length > 0 && `Sin ciclo ${h.huecos.map(x => periodoCorto(x.desde, x.hasta)).join("; ")}: lo que se trabaje o gaste en esas fechas no se le carga a ningún cultivo.`}
                      {otros.length > 0 && ` Dos cultivos a la vez ${otros.map(t => periodoCorto(t.desde, t.hasta)).join("; ")}: lo que no se marque de cuál es se reparte entre los dos.`}</div> : null; })()}
                  {semb.map(s => {
                    const r = reporteSiembra(data, s.id);
                    const esActiva = s.id === activa?.id;
                    return (
                      <div key={s.id} className="list-item" style={{ cursor: "pointer", ...(esActiva ? { background: "rgba(228,178,63,.06)", borderRadius: 8 } : {}) }} onClick={() => setNavParam({ tipo: "siembra", valor: s.id })}>
                        <div className="li-icon"><Ic e={(data.cultivos || []).find(c => c.id === s.cultivoId)?.emoji || "🌱"} /></div>
                        <div className="li-body">
                          <div className="li-title">{nombreSiembra(s)} {esActiva && <span className="badge badge-green" style={{ marginLeft: 4 }}>actual</span>}</div>
                          <div className="li-sub">Costo directo {fmt(r.total)} · {estadoDeSiembra(s)}</div>
                        </div>
                        <div className="li-right">
                          <div className="li-val" style={{ color: r.utilidad >= 0 ? "var(--safe)" : "var(--red)" }}>{fmt(r.utilidad)}</div>
                          <div className="li-val-sub">utilidad</div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </>
        )}
        {/* Por cultivo y ciclo (Luis, 18 dic): la forma vieja agrupaba por el año en que se registró la siembra y todo el
            ajo salía en «Ajo 2026». Ahora son los ciclos de src/ciclosDelRancho.js, los mismos de Finanzas → Resultados. */}
        {vista === "disenar" && <DisenadorDeReportes data={data} session={session} />}
        {vista === "decidir" && <ParaDecidir data={data} upd={upd} session={session} />}
        {vista === "cultivos" && <CiclosDelRancho data={data} titulo="Por cultivo y ciclo" quien={session?.nombre || ""} />}
        {vista === "comparar" && (
          <>
            <div className="text-xs text-muted mb-3" style={{ paddingLeft: 4 }}>Compara las temporadas (años) de un mismo cultivo — costo, rendimiento y utilidad del ciclo completo.</div>
            {cultivosUnicos.length === 0 && <div className="text-muted text-sm" style={{ textAlign: "center", padding: "32px 0" }}>Sin siembras para comparar</div>}
            {cultivosUnicos.map(cul => {
              const aniosDelCultivo = [...new Set((data.siembras || []).filter(s => s.cultivoNombre === cul).map(anioSiembra))]
                .filter(Boolean).sort((a, b) => a.localeCompare(b)); // cronológico para comparar evolución
              if (aniosDelCultivo.length < 2) return null;
              const temporadas = aniosDelCultivo.map(a => reporteTemporada(data, cul, a));
              const maxCosto = Math.max(...temporadas.map(t => t.total), 1);
              const maxRend = Math.max(...temporadas.map(t => t.rendimientoHa), 1);
              return (
                <div key={cul} className="card">
                  <div className="font-bold font-syne mb-3" style={{ fontSize: 15 }}>{(data.cultivos || []).find(c => c.nombre === cul)?.emoji || "🌱"} {cul}</div>
                  {temporadas.map(t => (
                    <div key={t.anio} style={{ borderBottom: "1px solid var(--border)", paddingBottom: 12, marginBottom: 12, cursor: "pointer" }}
                         onClick={() => setNavParam({ tipo: "temporada", valor: { cultivo: cul, anio: t.anio } })}>
                      <div className="flex-b mb-2">
                        <span className="font-bold text-sm">{cul} {t.anio} ›</span>
                        <span className="text-xs text-muted">{t.parcelas.length} {t.parcelas.length === 1 ? "parcela" : "parcelas"} · {fmtN(t.hectareas)} ha</span>
                      </div>
                      <div className="flex-b text-xs mb-1"><span className="text-muted">Costo directo</span><span>{fmt(t.total)}</span></div>
                      <div className="progress mb-2"><div className="progress-fill green" style={{ width: `${(t.total / maxCosto) * 100}%` }} /></div>
                      <div className="flex-b text-xs mb-1"><span className="text-muted">Rendimiento</span><span>{t.rendimientoHa > 0 ? `${fmtN(Math.round(t.rendimientoHa))} ${t.cosechaUnidad}/ha` : "—"}</span></div>
                      <div className="progress mb-2"><div className="progress-fill" style={{ width: `${(t.rendimientoHa / maxRend) * 100}%`, background: "var(--gold)" }} /></div>
                      <div className="flex-b text-xs">
                        <span className="text-muted">Costo/{t.cosechaUnidad || "u"}: <span className="font-bold text-accent">{t.cosechaTotal > 0 ? fmt(t.costoPorUnidad) : "—"}</span></span>
                        <span className="font-bold" style={{ color: t.utilidad >= 0 ? "var(--safe)" : "var(--red)" }}>Utilidad {fmt(t.utilidad)}</span>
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
                          <div className="alert-desc">Mejor rendimiento: {cul} {mejor.anio}{barato ? ` · Más barato por unidad: ${cul} ${barato.anio}` : ""}</div>
                        </div>
                      </div>
                    );
                  })()}
                </div>
              );
            })}
            {cultivosUnicos.length > 0 && cultivosUnicos.every(cul => {
              const anios = new Set((data.siembras || []).filter(s => s.cultivoNombre === cul).map(anioSiembra));
              return anios.size < 2;
            }) && (
              <div className="text-muted text-sm" style={{ textAlign: "center", padding: "20px 0" }}>Necesitas al menos 2 años del mismo cultivo para comparar temporadas. Por ejemplo, sembrar Ajo en 2026 y 2027.</div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

export default AdminReportes;

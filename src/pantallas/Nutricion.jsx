// LA NUTRICIÓN DEL CULTIVO (src/nutricion.js). Todas las parcelas en un lugar: lo que se busca, lo que ya hay en el suelo,
// lo aplicado y lo que falta, por nutriente; la orden de la semana con su lista de compra en bultos; lo que trae cada
// producto, y los análisis. Lo aplicado sale de las aplicaciones de siempre: aquí no se vuelve a capturar.
import { useMemo, useState } from "react";
import { fmtN, unico, sumarDias, fechaDicha, periodoCorto, enPlural } from "../calculos.js";
import { today, quienDe, siembraEnFecha, Foto, YMas } from "../piezas.jsx";
import { cargarXlsx } from "../excelLoader.js";
import { pedirTexto } from "../avisar.js";
import { rotuloDeParcela, enUso } from "../facilidad.js";
import {
  NUTRIENTES, MICROS, TODOS, nutrientesConAlgo, CATEGORIAS, FUENTES_DE_META, BULTOS, SUGERIDAS, composicionDeProducto, composicionesDe, composicionPara, unidadesAplicadas, metaDeCiclo, metaDe,
  analisisNuevo, analisisDe, sueloPara, balance, ordenDeLaSemana, ordenesDe, totalesDeOrden, listaDeCompra, textoDeCompra, compararCiclos, sugerenciaDe, claveDeProducto, esDeNutricion,
  leerBitacora, bitacoraParaGuardar, bitacorasDe, unidadesDeBitacora, ciclosDeBitacora, conBitacora, renglonesDesdeBitacora, retiroDeBitacora, cicloDeFecha, normal,
} from "../nutricion.js";
import { dondePedirClima } from "../climaInicio.js";
import { traerHistorico, resumenDelPeriodo, climaDeLaFecha, fechaEnPalabras, resumenEnPalabras, FUENTE_HISTORICO } from "../climaHistorico.js";
import { leerPesticidas, articulosDePesticidas } from "../pesticidasExcel.js";
import { leerOrdenSemanal, proponerParcela, renglonesDeOrdenExcel, hectareasDeLaHoja } from "../ordenExcel.js";

const VACIO = Object.fromEntries(TODOS.map(n => [n.id, ""]));
const Seis = ({ valor, onChange, rotulo, sufijo }) => <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 6 }}>
  {NUTRIENTES.map(n => <div key={n.id} className="form-group" style={{ margin: 0 }}><label className="form-label">{n.corto}{sufijo ? ` ${sufijo}` : ""}</label>
    <input type="number" className="inp" aria-label={`${rotulo} ${n.nombre}`} value={valor[n.id] ?? ""} onChange={e => onChange({ ...valor, [n.id]: e.target.value })} /></div>)}
  <details style={{ gridColumn: "1 / -1" }} open={MICROS.some(n => valor[n.id] !== undefined && valor[n.id] !== "") || undefined}><summary className="text-xs text-muted" style={{ cursor: "pointer", padding: "8px 0", minHeight: 40 }}>Micronutrientes (hierro, manganeso, zinc, cobre, boro, molibdeno)</summary>
    <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 6 }}>{MICROS.map(n => <div key={n.id} className="form-group" style={{ margin: 0 }}><label className="form-label">{n.corto}{sufijo ? ` ${sufijo}` : ""}</label>
      <input type="number" className="inp" aria-label={`${rotulo} ${n.nombre}`} value={valor[n.id] ?? ""} onChange={e => onChange({ ...valor, [n.id]: e.target.value })} /></div>)}</div>
  </details>
</div>;
const traeTexto = (c) => TODOS.filter(n => c?.[n.id]).map(n => `${n.corto} ${c[n.id]}%`).join(" · ") || "no aporta N-P-K";

function Nutricion({ data, add, upd, session, onClose }) {
  const puede = ["admin", "agronomo"].includes(session?.role);
  const [tab, setTab] = useState("llevo");
  const [dice, setDice] = useState(""), [hecho, setHecho] = useState("");
  const eventos = data.eventos || [], parcelas = enUso(data.parcelas), inventario = data.inventario || [], aplicaciones = data.aplicaciones || [];
  const composiciones = useMemo(() => composicionesDe(eventos), [eventos]);
  const ahora = () => ({ quien: quienDe(session), cuando: new Date().toISOString(), fecha: today() });
  const guardar = (r, texto) => { if (!r.ok) { setDice(r.dice); setHecho(""); return false; } add("eventos", r.evento); setDice(""); setHecho(texto); return true; };

  /* Mi bitácora de Excel */
  const entradas = useMemo(() => bitacorasDe(eventos), [eventos]);
  const ciclosBit = useMemo(() => ciclosDeBitacora(eventos, { composiciones, aplicaciones }), [eventos, composiciones, aplicaciones]);
  const [subida, setSubida] = useState(null);   // { archivo, bitacoras: [{ …, parcelaId, ciclo, porHectarea }], noSon }
  const [delArchivo, setDelArchivo] = useState({});   // nombre normalizado → lo que el archivo dice que trae
  const [leyendo, setLeyendo] = useState(false);
  const leerExcel = async (f) => {
    if (!f) return;
    setLeyendo(true); setDice(""); setHecho("");
    try {
      const XLSX = await cargarXlsx();
      const wb = XLSX.read(await f.arrayBuffer());
      const hojas = wb.SheetNames.map(n => ({ nombre: n, filas: XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: true, defval: null }) }));
      const r = leerBitacora(hojas), o = leerOrdenSemanal(hojas), pe = leerPesticidas(hojas);
      setPest(pe.productos.length ? { archivo: f.name, hojas: pe.hojas, productos: pe.productos } : null);
      if (o.ordenes.length) {
        setOrdenSubida({ archivo: f.name, ordenes: o.ordenes.map(x => ({ ...x, bloques: x.bloques.map(b => ({ ...b, parcelaId: proponerParcela(b.parcelaEscrita, parcelas) || "" })) })) });
        setUnidadExtra({}); setConHa(true);
        if (!r.bitacoras.length) { setSubida(null); setTab("orden"); setHecho(`«${f.name}» es una orden semanal: revisa abajo de qué parcela es cada cuadro y pásala a la orden.`); return; }
      }
      if (!r.bitacoras.length && pe.productos.length) { setSubida(null); setTab("bitacora"); return; }
      if (!r.bitacoras.length) { setSubida(null); setDice(`En «${f.name}» no se encontró ninguna hoja con la forma de la bitácora de fertirriego (renglón «Producto», «Elemento» y una columna «Fecha») ni de la orden semanal (cuadros de «Parcela:» con sus «Fertilizantes:»). No se guardó nada.`); return; }
      const propuesta = (hoja) => { const n = normal(hoja); const c = parcelas.filter(p => n && (normal(p.nombre) === n || normal(p.clave) === n || normal(p.nombre).split(" ").includes(n))); return c.length === 1 ? c[0].id : ""; };
      setSubida({ archivo: f.name, noSon: r.noSon, bitacoras: r.bitacoras.map(b => ({ ...b, parcelaId: propuesta(b.hoja), ciclo: cicloDeFecha(b.desde), porHectarea: true })) });
      setDelArchivo(m => ({ ...m, ...Object.fromEntries(r.bitacoras.flatMap(b => b.productos.filter(x => Object.keys(x.composicion).length).map(x => [normal(x.nombre), x.composicion]))) }));
    } catch { setDice("No se pudo abrir ese archivo. Tiene que ser el Excel (.xlsx) de la bitácora."); }
    finally { setLeyendo(false); }
  };
  /* El clima de entonces, para las fechas de un ciclo ya subido. Se pide cuando la persona lo toca; no guarda nada. */
  const [climaDe, setClimaDe] = useState({});
  const verClima = async (g) => {
    const k = g.parcelaId + g.ciclo, donde = dondePedirClima({ ranchos: data.ranchos, parcelas, eventos });
    setClimaDe(c => ({ ...c, [k]: { cargando: true } }));
    const r = await traerHistorico({ lat: donde?.lat, lon: donde?.lon, desde: g.desde, hasta: sumarDias(g.hasta, 3), hoy: today() });
    setClimaDe(c => ({ ...c, [k]: { ...r, de: donde?.de || "" } }));
  };
  /* La hoja de pesticidas del mismo Excel: de ahí sólo sale el catálogo (no dice en qué parcela se aplicó). */
  const [pest, setPest] = useState(null);
  const altaDePesticidas = () => {
    const r = articulosDePesticidas(pest.productos, inventario);
    r.nuevos.forEach(a => add("inventario", { ...a, id: `i${unico()}` }));
    setPest(null); setDice(""); setHecho(`${r.nuevos.length} producto${r.nuevos.length === 1 ? "" : "s"} de tu hoja de pesticidas quedaron en el catálogo, sin existencia y sin costo. La reentrada y la carencia no venían en la hoja: hay que ponerlas de la etiqueta.`);
  };
  /* Mi orden semanal de Excel: se lee, se dice de qué parcela es cada cuadro y pasa a la orden nueva (que se revisa y se guarda). */
  const [ordenSubida, setOrdenSubida] = useState(null), [unidadExtra, setUnidadExtra] = useState({}), [conHa, setConHa] = useState(true);
  const cambiaCuadro = (k, i, parcelaId) => setOrdenSubida(x => ({ ...x, ordenes: x.ordenes.map((o, a) => a !== k ? o : { ...o, bloques: o.bloques.map((b, j) => j === i ? { ...b, parcelaId } : b) }) }));
  const pasarOrdenDeExcel = (k) => {
    const o = ordenSubida.ordenes[k], r = renglonesDeOrdenExcel(o.bloques, unidadExtra);
    if (!r.renglones.length) { setDice("Falta decir de qué parcela es por lo menos un cuadro."); setHecho(""); return; }
    const has = conHa && upd ? hectareasDeLaHoja(o.bloques, parcelas) : [];
    has.forEach(h => { const p = parcelas.find(x => x.id === h.parcelaId); if (p) upd("parcelas", { ...p, hectareas: h.hectareas }); });
    setOrden(x => ({ ...x, semana: o.fecha || x.semana, renglones: [...x.renglones, ...r.renglones] }));
    setOrdenSubida(x => { const quedan = x.ordenes.filter((_, a) => a !== k); return quedan.length ? { ...x, ordenes: quedan } : null; });
    setDice(""); setHecho(`Pasaron ${r.renglones.length} renglones de la hoja «${o.hoja}» a la orden nueva${has.length ? `, y ${has.map(h => `${h.parcela} quedó con ${fmtN(h.hectareas)} ha`).join(", ")}` : ""}${r.sinParcela.length ? `. No pasaron los cuadros sin parcela: ${r.sinParcela.join(", ")}` : ""}. Revísala y guárdala.`);
  };
  const cambiaHoja = (i, cambio) => setSubida(x => ({ ...x, bitacoras: x.bitacoras.map((b, k) => k === i ? { ...b, ...cambio } : b) }));
  const guardarHoja = (i) => {
    const b = subida.bitacoras[i], p = parcelas.find(x => x.id === b.parcelaId);
    const r = bitacoraParaGuardar({ parcelaId: b.parcelaId, ciclo: b.ciclo, renglones: b.renglones, porHectarea: b.porHectarea, hectareas: p?.hectareas, archivo: subida.archivo, hoja: b.hoja, yaEstan: entradas, ...ahora() });
    if (!r.ok) { setDice(r.dice); setHecho(""); return; }
    r.eventos.forEach(e => add("eventos", e));
    setDice(""); setHecho(`Se guardaron ${r.eventos.length} fecha${r.eventos.length === 1 ? "" : "s"} de la hoja «${b.hoja}» en ${p?.nombre}, ciclo ${b.ciclo}${r.yaEstaban ? ` (${r.yaEstaban} ya estaban y no se repitieron)` : ""}. Sólo cuentan para las unidades: no mueven el almacén ni el dinero.`);
    setSubida(x => { const quedan = x.bitacoras.filter((_, k) => k !== i); return quedan.length ? { ...x, bitacoras: quedan } : null; });
  };
  const quitarCiclo = async (g) => {
    const motivo = await pedirTexto(`¿Por qué se quita lo de la bitácora de ${nombreDe(g.parcelaId)}, ciclo ${g.ciclo}? (${g.entradas.length} fechas)`, "");
    if (!motivo || !motivo.trim()) return;
    guardar(retiroDeBitacora({ parcelaId: g.parcelaId, ciclo: g.ciclo, motivo, ...ahora() }), `Se quitaron las ${g.entradas.length} fechas de la bitácora de ${nombreDe(g.parcelaId)}, ciclo ${g.ciclo}. Queda anotado quién lo quitó y por qué; se puede volver a subir.`);
  };
  const confirmarDelArchivo = (x) => { const c = delArchivo[normal(x.nombre)] || x.sugerida?.composicion; if (c) guardar(composicionDeProducto({ nombre: x.nombre, composicion: c, deSugerencia: true, ...ahora() }), `${x.nombre}: quedó con ${traeTexto(c)}. Lo de la bitácora con ese producto ya cuenta.`); };
  const usarComoOrden = (e) => { setOrden(o => ({ ...o, renglones: [...o.renglones, ...renglonesDesdeBitacora(e)] })); setTab("orden"); setDice(""); setHecho(`Se copió lo del ${fechaDicha(e.dia)} (${nombreDe(e.parcelaId)}) a la orden nueva. Revísala, cambia lo que haga falta y guárdala.`); };

  /* Lo que llevo: una tarjeta por parcela con su ciclo de hoy */
  const tarjetas = useMemo(() => parcelas.map(p => {
    const ciclo = siembraEnFecha(data, p.id, today());
    const propias = unidadesAplicadas({ aplicaciones, composiciones, inventario, parcelaId: p.id, siembraId: ciclo?.id || null, hectareas: ciclo?.superficie || p.hectareas });
    // Lo de la bitácora de Excel que cae en el ciclo de hoy también cuenta (lo de ciclos pasados se ve en «Mi bitácora»).
    const aplicado = ciclo?.fechaSiembra ? conBitacora(propias, unidadesDeBitacora({ entradas, composiciones, aplicaciones, parcelaId: p.id, desde: ciclo.fechaSiembra })) : propias;
    const meta = metaDe(eventos, { parcelaId: p.id, siembraId: ciclo?.id || null }) || (ciclo ? metaDe(eventos, { parcelaId: p.id }) : null);
    const suelo = sueloPara(eventos, p.id);
    return { p, ciclo, aplicado, meta, suelo, filas: balance({ meta, suelo, aplicado }).filter(f => !f.micro || f.meta !== null || f.suelo !== null || (f.kilos?.total || 0) > 0), tiene: aplicado.aplicaciones > 0 || !!meta || aplicado.sinComposicion.length > 0 };
  }), [parcelas, aplicaciones, composiciones, eventos, inventario, entradas]); // eslint-disable-line react-hooks/exhaustive-deps
  const conAlgo = tarjetas.filter(t => t.tiene), sinNada = tarjetas.filter(t => !t.tiene);
  const [fm, setFm] = useState(null);   // { parcelaId, siembraId, metas, fuente }
  const [verCiclos, setVerCiclos] = useState("");

  /* Productos: los que faltan por decir */
  const faltan = useMemo(() => {
    const m = new Map();
    for (const t of tarjetas) for (const x of t.aplicado.sinComposicion) if (!m.has(x.clave)) m.set(x.clave, x);
    for (const i of inventario) if (esDeNutricion(i) && !composicionPara(composiciones, { insumoId: i.id, nombre: i.nombre })) { const k = claveDeProducto({ insumoId: i.id }); if (!m.has(k)) m.set(k, { clave: k, insumoId: i.id, nombre: i.nombre, veces: 0, sugerida: sugerenciaDe(i.nombre) }); }
    return [...m.values()];
  }, [tarjetas, inventario, composiciones]);
  const C0 = { insumoId: "", nombre: "", composicion: { ...VACIO }, categoria: "fertilizante", bultoKg: "", kgPorLitro: "" };
  const [fc, setFc] = useState(null);
  const usarSugerida = (x) => guardar(composicionDeProducto({ insumoId: x.insumoId || "", nombre: x.nombre, composicion: x.sugerida.composicion, deSugerencia: true, ...ahora() }), `${x.nombre}: quedó con ${traeTexto(x.sugerida.composicion)}. Lo ya aplicado con ese producto ya cuenta.`);

  /* Orden de la semana */
  const [orden, setOrden] = useState({ semana: today(), renglones: [], nota: "" });
  const [rn, setRn] = useState({ parcelaIds: [], insumoId: "", nombre: "", dosis: "" });
  const productosParaOrden = inventario.filter(i => esDeNutricion(i) || composicionPara(composiciones, { insumoId: i.id, nombre: i.nombre }));
  const agregar = () => {
    const art = inventario.find(i => i.id === rn.insumoId), nombre = art?.nombre || rn.nombre.trim();
    if (!rn.parcelaIds.length) { setDice("Escoge por lo menos una parcela."); return; }
    if (!nombre) { setDice("Falta el producto."); return; }
    if (!(Number(rn.dosis) > 0)) { setDice("Falta la dosis por hectárea."); return; }
    setOrden(o => ({ ...o, renglones: [...o.renglones, ...rn.parcelaIds.map(parcelaId => ({ parcelaId, insumoId: art?.id || null, nombre, dosis: Number(rn.dosis), unidad: "kg/ha" }))] }));
    setRn(x => ({ ...x, insumoId: "", nombre: "", dosis: "" })); setDice("");
  };
  const ctx = { parcelas, inventario, composiciones };
  // Una parcela de la orden sin hectáreas: se le ponen aquí mismo (sin ellas no hay total ni lista de compra).
  const [haNueva, setHaNueva] = useState({});
  const ponerHectareas = (p) => {
    const v = Number(String(haNueva[p.id] ?? "").replace(",", "."));
    if (!(v > 0)) { setDice(`Las hectáreas de ${p.nombre} tienen que ser más de cero.`); return; }
    upd("parcelas", { ...p, hectareas: v }); setDice(""); setHecho(`${p.nombre}: quedó con ${fmtN(v)} ha.`);
  };
  const borrador = totalesDeOrden(orden, ctx);
  const guardarOrden = () => { if (guardar(ordenDeLaSemana({ ...orden, ...ahora() }), "La orden quedó guardada. Abajo está su lista de compra.")) setOrden({ semana: today(), renglones: [], nota: "" }); };
  const ordenes = useMemo(() => ordenesDe(eventos), [eventos]);
  // De cuántos kilos es el bulto de un producto, dicho desde la lista de compra: lo que ya se sabía de él no cambia.
  const ponerBulto = (p, kg) => { const c = composicionPara(composiciones, p); if (c) guardar(composicionDeProducto({ insumoId: c.insumoId || "", nombre: c.nombre, composicion: c.composicion, categoria: c.categoria, bultoKg: kg, kgPorLitro: c.kgPorLitro ?? "", ...ahora() }), `${c.nombre}: bulto de ${kg} kg. La lista ya sale en bultos.`); };
  const [copiado, setCopiado] = useState("");

  /* Análisis */
  const A0 = { parcelaId: "", clase: "suelo", fechaMuestra: today(), laboratorio: "", ppm: { ...VACIO }, disponible: { ...VACIO }, foto: "", nota: "" };
  const [fa, setFa] = useState(null);
  const lista = useMemo(() => analisisDe(eventos), [eventos]);
  const leerFoto = (f) => { if (!f) return; const r = new FileReader(); r.onload = () => setFa(x => ({ ...x, foto: String(r.result) })); r.readAsDataURL(f); };
  const nombreDe = (id) => parcelas.find(p => p.id === id)?.nombre || "Parcela que ya no está";

  return (
    <div>
      <div className="top-bar"><button className="btn-ghost" onClick={onClose} aria-label="Regresar">‹</button><h2>Nutrición</h2></div>
      <div className="tabs-pill">
        {[["llevo", "Lo que llevo"], ["orden", "Orden de la semana"], ["productos", `Productos${faltan.length ? ` (${faltan.length})` : ""}`], ["analisis", "Análisis"], ["bitacora", "Mi bitácora"]].map(([v, lb]) => <button key={v} className={`tab-pill${tab === v ? " active" : ""}`} onClick={() => { setTab(v); setDice(""); setHecho(""); }}>{lb}</button>)}
      </div>
      <div className="section-pad">
        {dice && <div className="card" role="alert" style={{ borderColor: "var(--red)" }}><div className="text-sm">{dice}</div></div>}
        {hecho && <div className="card" role="status" style={{ borderColor: "var(--green)" }}><div className="text-sm">{hecho}</div></div>}

        {tab === "llevo" && <>
          {faltan.length > 0 && <div className="card" aria-label="Productos por decir" style={{ borderColor: "var(--gold)" }}>
            <div className="text-sm">De {faltan.length} producto{faltan.length === 1 ? "" : "s"} no se sabe qué trae{faltan.length === 1 ? "" : "n"} ({faltan.slice(0, 3).map(x => x.nombre).join(", ")}{faltan.length > 3 ? "…" : ""}). Lo aplicado con {faltan.length === 1 ? "él" : "ellos"} todavía no cuenta: no se supone.</div>
            <button className="btn btn-outline btn-sm" style={{ marginTop: 6 }} onClick={() => setTab("productos")}>Decir qué traen</button>
          </div>}
          {conAlgo.length === 0 && <div className="card"><div className="text-sm">Todavía no hay nada que enseñar. Las unidades salen solas de las aplicaciones que se registran (Aplicaciones), cuando se sabe qué trae cada producto. Aquí se pone la meta de cada parcela.</div></div>}
          {conAlgo.map(t => <div key={t.p.id} className="card ancha" aria-label={`Nutrición de ${t.p.nombre}`}>
            <div className="flex-b"><b>{t.p.nombre}</b><span className="text-xs text-muted">{t.ciclo ? `${t.ciclo.cultivoNombre}${t.ciclo.fechaSiembra ? ` · desde ${fechaDicha(t.ciclo.fechaSiembra)}` : ""}` : "sin ciclo en el Calendario: cuenta todo lo aplicado"}</span></div>
            <div className="text-xs text-muted" style={{ marginBottom: 6 }}>{t.aplicado.hectareas ? `${fmtN(t.aplicado.hectareas)} ha` : "sin hectáreas: no se puede sacar por hectárea"} · {t.aplicado.aplicaciones} aplicaci{t.aplicado.aplicaciones === 1 ? "ón" : "ones"} con nutrientes{t.meta ? ` · meta: ${FUENTES_DE_META.find(f => f.id === t.meta.fuente)?.nombre || ""}` : " · sin meta"}{t.suelo ? ` · suelo del ${fechaDicha(t.suelo.fechaMuestra)}` : ""}</div>
            <table style={{ width: "100%", fontSize: 14, borderCollapse: "collapse" }}>
              <thead><tr className="text-xs text-muted" style={{ textAlign: "right" }}><th style={{ textAlign: "left", fontWeight: 500 }}>Por hectárea</th><th style={{ fontWeight: 500 }}>Meta</th><th style={{ fontWeight: 500 }}>Suelo</th><th style={{ fontWeight: 500 }}>Llevo</th><th style={{ fontWeight: 500 }}>Falta</th></tr></thead>
              <tbody>{t.filas.map(f => <tr key={f.id} style={{ textAlign: "right", borderTop: "1px solid var(--border)" }}>
                <td style={{ textAlign: "left", padding: "6px 0" }}><b>{f.corto}</b></td><td>{f.meta ?? "—"}</td><td>{f.suelo ?? "—"}</td><td><b>{f.aplicado ?? "—"}</b></td>
                <td style={{ color: f.sobra ? "var(--gold)" : undefined }}>{f.falta === null ? <span className="text-xs text-muted">{f.dice}</span> : f.sobra ? `+${f.sobra} de más` : <b>{f.falta}</b>}</td></tr>)}</tbody>
            </table>
            {t.aplicado.hectareas && t.aplicado.aplicaciones > 0 && <details style={{ marginTop: 6 }}><summary className="text-xs text-muted" style={{ cursor: "pointer", padding: "6px 0" }}>De base, en fertirriego y otros</summary>
              <table aria-label="Por clase de aplicación" style={{ width: "100%", fontSize: 13, borderCollapse: "collapse" }}>
                <thead><tr className="text-xs text-muted" style={{ textAlign: "right" }}><th style={{ textAlign: "left", fontWeight: 500 }}>Por hectárea</th><th style={{ fontWeight: 500 }}>De base</th><th style={{ fontWeight: 500 }}>Fertirriego</th><th style={{ fontWeight: 500 }}>Otros</th></tr></thead>
                <tbody>{t.filas.map(f => <tr key={f.id} style={{ textAlign: "right", borderTop: "1px solid var(--border)" }}><td style={{ textAlign: "left", padding: "4px 0" }}>{f.corto}</td>{["base", "fertirriego", "otros"].map(k => <td key={k}>{fmtN(Math.round(f.kilos[k] / t.aplicado.hectareas * 10) / 10)}</td>)}</tr>)}</tbody>
              </table></details>}
            {t.aplicado.sinConvertir.length > 0 && <div className="text-xs" style={{ marginTop: 6 }}>No se pudo pasar a kilos: {t.aplicado.sinConvertir.map(x => x.nombre).join(", ")} (falta decir cuánto pesa el litro, en Productos).</div>}
            <div style={{ display: "flex", gap: 8, marginTop: 8, flexWrap: "wrap" }}>
              {puede && <button className="btn btn-outline btn-sm" onClick={() => setFm({ parcelaId: t.p.id, siembraId: t.ciclo?.id || null, metas: { ...VACIO, ...(t.meta?.metas || {}) }, fuente: t.meta?.fuente || "" })}>{t.meta ? "Cambiar la meta" : "Poner la meta"}</button>}
              <button className="btn btn-outline btn-sm" onClick={() => setVerCiclos(v => v === t.p.id ? "" : t.p.id)}>Comparar ciclos</button>
            </div>
            {verCiclos === t.p.id && (() => { const cs = compararCiclos({ siembras: data.siembras || [], aplicaciones, composiciones, inventario, parcela: t.p }); return cs.length < 2 ? <div className="text-xs text-muted" style={{ marginTop: 6 }}>Todavía no hay dos ciclos de esta parcela con aplicaciones registradas para comparar.</div> :
              <div style={{ marginTop: 6 }}>{cs.map(c => <div key={c.siembraId} className="text-xs" style={{ padding: "4px 0", borderTop: "1px solid var(--border)" }}><b>{c.cultivo} {fechaDicha(c.desde)}</b> · {NUTRIENTES.map(n => `${n.corto} ${c.porNutriente[n.id].porHa ?? "—"}`).join(" · ")} (por ha)</div>)}</div>; })()}
          </div>)}
          {fm && <div className="card captura" aria-label="Meta del ciclo">
            <div className="card-title">Meta de {nombreDe(fm.parcelaId)}</div>
            <div className="text-xs text-muted" style={{ marginBottom: 6 }}>Unidades (kilos de nutriente) por hectárea que se buscan en el ciclo. Lo que no se sepa se deja en blanco.</div>
            <Seis valor={fm.metas} onChange={metas => setFm(x => ({ ...x, metas }))} rotulo="Meta de" />
            <div className="form-group" style={{ marginTop: 8 }}><label className="form-label">De dónde salió</label><select className="inp" aria-label="De dónde salió la meta" value={fm.fuente} onChange={e => setFm(x => ({ ...x, fuente: e.target.value }))}><option value="">Escoger…</option>{FUENTES_DE_META.map(f => <option key={f.id} value={f.id}>{f.nombre}</option>)}</select></div>
            <div className="captura-pie"><div style={{ display: "flex", gap: 8 }}><button className="btn btn-accent" onClick={() => { if (guardar(metaDeCiclo({ ...fm, ...ahora() }), `Meta de ${nombreDe(fm.parcelaId)} guardada.`)) setFm(null); }}>Guardar la meta</button><button className="btn btn-outline" onClick={() => { setFm(null); setDice(""); }}>Cancelar</button></div></div>
          </div>}
          {puede && <div className="card" aria-label="Tu bitácora de Excel"><div className="flex-b" style={{ gap: 8, flexWrap: "wrap" }}><span className="text-sm">{ciclosBit.length ? `Tu bitácora de Excel: ${ciclosBit.length} ciclo${ciclosBit.length === 1 ? "" : "s"} guardado${ciclosBit.length === 1 ? "" : "s"}.` : "¿Llevas tu fertirriego en Excel? Súbelo y no lo vuelves a teclear."}</span><button className="btn btn-outline btn-sm" style={{ flex: "none" }} onClick={() => { setTab("bitacora"); setDice(""); setHecho(""); }}>{ciclosBit.length ? "Ver" : "Subir mi bitácora"}</button></div></div>}
          {puede && !fm && sinNada.length > 0 && <div className="card"><div className="text-xs text-muted" style={{ marginBottom: 6 }}>Sin aplicaciones con nutrientes ni meta todavía:</div>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>{sinNada.map(t => <button key={t.p.id} className="btn btn-outline btn-sm" onClick={() => setFm({ parcelaId: t.p.id, siembraId: t.ciclo?.id || null, metas: { ...VACIO }, fuente: "" })}>{t.p.nombre}: poner meta</button>)}</div></div>}
        </>}

        {tab === "orden" && <>
          {puede && !ordenSubida && <div className="flex-b" style={{ padding: "0 4px 8px", gap: 8 }}><span className="text-xs text-muted">¿La llevas en Excel, con un cuadro por parcela?</span>
            <label className="btn btn-outline btn-sm" style={{ display: "inline-flex", cursor: "pointer", flex: "0 0 auto" }}>{leyendo ? "Leyendo…" : "Subir mi orden de Excel"}<input type="file" accept=".xlsx,.xls" aria-label="Archivo de la orden" style={{ display: "none" }} onChange={e => { leerExcel(e.target.files?.[0]); e.target.value = ""; }} /></label></div>}
          {puede && ordenSubida && ordenSubida.ordenes.map((o, k) => { const has = hectareasDeLaHoja(o.bloques, parcelas); return <div key={o.hoja} className="card ancha" aria-label={`Orden de Excel ${o.hoja}`}>
            <div className="flex-b"><span className="card-title" style={{ marginBottom: 0 }}>Tu hoja «{o.hoja}»</span><span className="text-xs text-muted">{o.bloques.length} cuadro{o.bloques.length === 1 ? "" : "s"} con dosis{o.vacios ? ` · ${o.vacios} sin nada` : ""}{o.fecha ? ` · ${fechaDicha(o.fecha)}` : ""}</span></div>
            <div className="text-xs text-muted" style={{ margin: "4px 0 8px" }}>De «{ordenSubida.archivo}». Sólo se pasa lo que trae dosis. Las existencias de la hoja no se leen: las lleva el almacén.</div>
            <div className="orden-xl">
              {o.bloques.map((b, i) => <div key={i} className="orden-xl-c" aria-label={`Cuadro de ${b.parcelaEscrita || "sin nombre"}`}>
                <div className="flex-b" style={{ gap: 8 }}><b className="text-sm">{b.parcelaEscrita || "(sin nombre)"}</b><span className="text-xs text-muted">{[b.cultivo, b.hectareas ? `${fmtN(b.hectareas)} ha` : ""].filter(Boolean).join(" · ")}</span></div>
                <select className="inp" style={{ margin: "6px 0" }} aria-label={`Parcela del cuadro ${b.parcelaEscrita}`} value={b.parcelaId} onChange={e => cambiaCuadro(k, i, e.target.value)}><option value="">¿Qué parcela es?</option>{parcelas.map(p => <option key={p.id} value={p.id}>{rotuloDeParcela(p, data.ranchos)}</option>)}</select>
                {b.productos.map(p => <div key={p.nombre} className="flex-b text-sm" style={{ padding: "3px 0", borderTop: "1px solid var(--border)" }}><span>{p.nombre}</span><b>{fmtN(p.dosis)} kg/ha</b></div>)}
                {b.extras.map(x => { const ll = `${b.renglon}|${x.nombre}`; return <div key={"x" + x.nombre} className="flex-b text-sm" style={{ padding: "3px 0", borderTop: "1px solid var(--border)", gap: 8 }}><span>{x.nombre} <span className="text-xs text-muted">extra · {fmtN(x.dosis)} por ha</span></span>
                  <select className="inp" style={{ width: "auto", minWidth: 128, padding: "4px 30px 4px 10px", minHeight: 36 }} aria-label={`En qué se mide ${x.nombre}`} value={unidadExtra[ll] || ""} onChange={e => setUnidadExtra(u => ({ ...u, [ll]: e.target.value }))}><option value="">no pasarlo</option><option value="L/ha">litros</option><option value="kg/ha">kilos</option></select></div>; })}
              </div>)}
            </div>
            {has.length > 0 && upd && <label className="text-sm" style={{ display: "flex", gap: 8, alignItems: "flex-start", marginTop: 8 }}><input type="checkbox" checked={conHa} onChange={e => setConHa(e.target.checked)} aria-label="Poner las hectáreas de mi hoja" style={{ marginTop: 3 }} /><span>Poner también las hectáreas de mi hoja a las parcelas que no las tienen: {has.map(h => `${h.parcela} ${fmtN(h.hectareas)} ha`).join(", ")}.</span></label>}
            <div style={{ display: "flex", gap: 8, marginTop: 10 }}><button className="btn btn-accent" onClick={() => pasarOrdenDeExcel(k)}>Pasar a la orden</button><button className="btn btn-outline" onClick={() => setOrdenSubida(x => { const q = x.ordenes.filter((_, a) => a !== k); return q.length ? { ...x, ordenes: q } : null; })}>No pasarla</button></div>
          </div>; })}
          {puede && <div className="card captura" aria-label="Orden nueva">
            <div className="card-title">Orden de la semana</div>
            <div className="form-group"><label className="form-label">Semana del</label><input type="date" className="inp" aria-label="Semana de la orden" value={orden.semana} onChange={e => setOrden(o => ({ ...o, semana: e.target.value }))} /></div>
            <div className="form-group"><label className="form-label">Parcelas</label>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>{parcelas.map(p => <label key={p.id} className="text-sm" style={{ display: "flex", gap: 4, alignItems: "center", border: "1px solid var(--border)", borderRadius: 50, padding: "4px 10px" }}><input type="checkbox" checked={rn.parcelaIds.includes(p.id)} onChange={e => setRn(x => ({ ...x, parcelaIds: e.target.checked ? [...x.parcelaIds, p.id] : x.parcelaIds.filter(i => i !== p.id) }))} />{p.nombre}</label>)}</div>
            </div>
            <div className="inp-row">
              <div className="form-group" style={{ flex: 2 }}><label className="form-label">Producto</label>
                <select className="inp" aria-label="Producto de la orden" value={rn.insumoId} onChange={e => setRn(x => ({ ...x, insumoId: e.target.value, nombre: "" }))}><option value="">Otro (escribirlo)…</option>{productosParaOrden.map(i => <option key={i.id} value={i.id}>{i.nombre}</option>)}</select>
                {!rn.insumoId && <input className="inp" style={{ marginTop: 6 }} aria-label="Nombre del producto" placeholder="Nombre del producto" list="nutri-sugeridas" value={rn.nombre} onChange={e => setRn(x => ({ ...x, nombre: e.target.value }))} />}
                <datalist id="nutri-sugeridas">{[...composiciones.values()].map(c => <option key={c.clave} value={c.nombre} />)}{SUGERIDAS.map(s => <option key={s.nombre} value={s.nombre} />)}</datalist>
              </div>
              <div className="form-group" style={{ flex: 1 }}><label className="form-label">kg por ha</label><input type="number" className="inp" aria-label="Dosis por hectárea" value={rn.dosis} onChange={e => setRn(x => ({ ...x, dosis: e.target.value }))} /></div>
            </div>
            <button className="btn btn-outline" onClick={agregar}>Agregar a la orden</button>
            {borrador.renglones.length > 0 && <div style={{ marginTop: 10 }} aria-label="Renglones de la orden">
              {borrador.renglones.map((r, i) => <div key={i} className="flex-b text-sm" style={{ padding: "5px 0", borderTop: "1px solid var(--border)" }}>
                <span><b>{r.parcela}</b> · {r.nombre}<div className="text-xs text-muted">{fmtN(r.dosis)} kg/ha × {r.hectareas ? `${fmtN(r.hectareas)} ha` : "sin hectáreas"}</div></span>
                <span style={{ display: "flex", gap: 8, alignItems: "center" }}><b>{r.total === null ? "no se sabe" : `${fmtN(r.total)} kg`}</b><button className="btn btn-outline btn-sm" aria-label={`Quitar ${r.nombre} de ${r.parcela}`} onClick={() => setOrden(o => ({ ...o, renglones: o.renglones.filter((_, j) => j !== i) }))}>✕</button></span>
              </div>)}
              {upd && borrador.porParcela.filter(g => !g.hectareas).map(g => { const p = parcelas.find(x => x.id === g.parcelaId); return !p ? null : <div key={"ha" + g.parcelaId} className="flex-b" aria-label={`Faltan las hectáreas de ${p.nombre}`} style={{ gap: 8, padding: "6px 0", borderTop: "1px solid var(--border)" }}>
                <span className="text-sm" style={{ color: "var(--gold)" }}>A {p.nombre} le faltan sus hectáreas: sin ellas no sale el total.</span>
                <span style={{ display: "flex", gap: 6, flex: "none" }}><input type="number" className="inp" style={{ width: 84 }} placeholder="ha" aria-label={`Hectáreas de ${p.nombre}`} value={haNueva[p.id] ?? ""} onChange={e => setHaNueva(x => ({ ...x, [p.id]: e.target.value }))} /><button className="btn btn-outline btn-sm" onClick={() => ponerHectareas(p)}>Poner</button></span>
              </div>; })}
              {borrador.porParcela.map(g => <div key={g.parcelaId} className="text-xs text-muted" style={{ paddingTop: 4 }}>{g.parcela} recibe por ha: {TODOS.filter(n => g.aporte[n.id] > 0).map(n => `${n.corto} ${g.aporte[n.id]}`).join(" · ") || "—"}{g.sinComposicion.length ? ` (sin contar ${g.sinComposicion.join(", ")}: no se sabe qué trae)` : ""}</div>)}
              <div className="captura-pie"><button className="btn btn-accent" onClick={guardarOrden}>Guardar la orden</button></div>
            </div>}
          </div>}
          {ordenes.length === 0 && <div className="card"><div className="text-sm">Todavía no hay ninguna orden guardada.</div></div>}
          {ordenes.slice(0, 8).map((o, k) => { const t = totalesDeOrden(o, ctx), c = listaDeCompra(o, ctx), txt = textoDeCompra(o, c); return <div key={o.id} className="card ancha" aria-label={`Orden del ${o.semana}`}>
            <div className="flex-b"><b>Semana del {fechaDicha(o.semana)}</b><span className="text-xs text-muted">{o.quien}</span></div>
            {t.renglones.map((r, i) => <div key={i} className="flex-b text-sm" style={{ padding: "4px 0", borderTop: "1px solid var(--border)" }}><span>{r.parcela} · {r.nombre} <span className="text-xs text-muted">{fmtN(r.dosis)} kg/ha{r.hectareas ? ` × ${fmtN(r.hectareas)} ha` : ""}</span></span><b>{r.total === null ? "sin hectáreas" : `${fmtN(r.total)} kg`}</b></div>)}
            <div className="card-title" style={{ marginTop: 10 }}>Lo que hay que comprar</div>
            {c.grupos.map(g => <div key={g.id}><div className="text-xs text-muted" style={{ marginTop: 6, textTransform: "uppercase" }}>{g.nombre}</div>
              {g.productos.map(p => <div key={p.clave} className="flex-b text-sm" style={{ padding: "4px 0", borderTop: "1px solid var(--border)" }}>
                <span>{p.nombre}<div className="text-xs text-muted">se ocupan {fmtN(p.necesario)} {p.unidad} · {p.hay === null ? p.hayDice : `hay ${fmtN(p.hay)}`}</div></span>
                <span style={{ textAlign: "right" }}><b>{p.falta <= 0 ? "alcanza" : p.bultos !== null ? `${p.bultos} bulto${p.bultos === 1 ? "" : "s"} de ${p.bultoKg} kg` : `${fmtN(p.falta)} ${p.unidad}`}</b>
                  {puede && p.bultos === null && p.falta > 0 && composicionPara(composiciones, p) && <div style={{ display: "flex", gap: 4, justifyContent: "flex-end", marginTop: 4 }} aria-label={`Bulto de ${p.nombre}`}><span className="text-xs text-muted" style={{ alignSelf: "center", whiteSpace: "nowrap" }}>bulto de</span>{BULTOS.map(b => <button key={b} className="btn btn-outline btn-sm" style={{ whiteSpace: "nowrap" }} aria-label={`${p.nombre}: bulto de ${b} kg`} onClick={() => ponerBulto(p, b)}>{b} kg</button>)}</div>}
                </span></div>)}</div>)}
            {c.sinHectareas.length > 0 && <div className="text-xs" style={{ marginTop: 6 }}>Sin contar {c.sinHectareas.join(", ")}: le faltan las hectáreas.</div>}
            {c.lista.some(p => p.falta > 0 && p.bultos === null) && <div className="text-xs text-muted" style={{ marginTop: 6 }}>Para que salga en bultos, toca de cuántos kilos es el bulto de cada producto.</div>}
            {k === 0 && c.lista.some(p => p.falta > 0) && <><button className="btn btn-outline btn-sm" style={{ marginTop: 8 }} onClick={() => { try { navigator.clipboard?.writeText(txt)?.catch(() => {}); } catch { /* se queda a la vista */ } setCopiado(o.id); }}>Copiar el pedido (sin precios)</button>
              {copiado === o.id && <pre className="text-xs" aria-label="Pedido para mandar" style={{ whiteSpace: "pre-wrap", marginTop: 6, padding: 8, border: "1px solid var(--border)", borderRadius: 8 }}>{txt}</pre>}</>}
          </div>; })}<YMas n={ordenes.length} de={8} />
        </>}

        {tab === "productos" && <>
          {faltan.map(x => <div key={x.clave} className="card" aria-label={`Falta ${x.nombre}`} style={{ borderColor: "var(--gold)" }}>
            <div className="text-sm"><b>{x.nombre}</b>{x.veces ? ` · aplicado ${x.veces} ve${x.veces === 1 ? "z" : "ces"}` : ""}</div>
            {x.sugerida && <div className="text-xs text-muted">En la bitácora de 2024 se contaba como {traeTexto(x.sugerida.composicion)}. Confírmalo con la etiqueta.</div>}
            {puede && <div style={{ display: "flex", gap: 8, marginTop: 6, flexWrap: "wrap" }}>
              {x.sugerida && <button className="btn btn-accent btn-sm" onClick={() => usarSugerida(x)}>Sí, trae eso</button>}
              <button className="btn btn-outline btn-sm" onClick={() => setFc({ ...C0, insumoId: x.insumoId || "", nombre: x.nombre, composicion: { ...VACIO, ...(x.sugerida?.composicion || {}) } })}>Decir lo que trae</button>
            </div>}
          </div>)}
          {puede && !fc && <button className="btn btn-accent" onClick={() => setFc({ ...C0 })}>+ Producto</button>}
          {fc && <div className="card captura" aria-label="Lo que trae el producto">
            <div className="card-title">Lo que trae el producto</div>
            <div className="form-group"><label className="form-label">Producto</label><input className="inp" aria-label="Nombre del producto" value={fc.nombre} disabled={!!fc.insumoId} onChange={e => { const nombre = e.target.value, s = sugerenciaDe(nombre); setFc(x => ({ ...x, nombre, composicion: s && Object.values(x.composicion).every(v => v === "") ? { ...VACIO, ...s.composicion } : x.composicion })); }} /></div>
            <div className="text-xs text-muted" style={{ marginBottom: 6 }}>Por ciento de cada nutriente, como dice la etiqueta. En blanco lo que no trae.</div>
            <Seis valor={fc.composicion} onChange={composicion => setFc(x => ({ ...x, composicion }))} rotulo="Por ciento de" sufijo="%" />
            <div className="inp-row" style={{ marginTop: 8 }}>
              <div className="form-group" style={{ flex: 1 }}><label className="form-label">Qué es</label><select className="inp" aria-label="Clase de producto" value={fc.categoria} onChange={e => setFc(x => ({ ...x, categoria: e.target.value }))}>{CATEGORIAS.map(c => <option key={c.id} value={c.id}>{c.nombre}</option>)}</select></div>
              <div className="form-group" style={{ flex: 1 }}><label className="form-label">Bulto de (kg)</label>
                <div style={{ display: "flex", gap: 4 }}>{BULTOS.map(b => <button key={b} className={`btn btn-sm ${Number(fc.bultoKg) === b ? "btn-accent" : "btn-outline"}`} onClick={() => setFc(x => ({ ...x, bultoKg: String(b) }))}>{b}</button>)}<input type="number" className="inp" aria-label="Kilos del bulto" value={fc.bultoKg} onChange={e => setFc(x => ({ ...x, bultoKg: e.target.value }))} /></div></div>
            </div>
            <div className="form-group"><label className="form-label">Si es líquido: kilos que pesa el litro</label><input type="number" className="inp" aria-label="Kilos por litro" value={fc.kgPorLitro} onChange={e => setFc(x => ({ ...x, kgPorLitro: e.target.value }))} /></div>
            <div className="captura-pie"><div style={{ display: "flex", gap: 8 }}><button className="btn btn-accent" onClick={() => { if (guardar(composicionDeProducto({ ...fc, ...ahora() }), `${fc.nombre}: guardado.`)) setFc(null); }}>Guardar producto</button><button className="btn btn-outline" onClick={() => { setFc(null); setDice(""); }}>Cancelar</button></div></div>
          </div>}
          {[...composiciones.values()].sort((a, b) => a.nombre.localeCompare(b.nombre)).map(c => <div key={c.clave} className="card" aria-label={`Producto ${c.nombre}`}>
            <div className="flex-b"><b>{c.nombre}</b>{puede && !fc && <button className="btn btn-outline btn-sm" onClick={() => setFc({ ...C0, insumoId: c.insumoId || "", nombre: c.nombre, composicion: { ...VACIO, ...c.composicion }, categoria: c.categoria, bultoKg: c.bultoKg ?? "", kgPorLitro: c.kgPorLitro ?? "" })}>Cambiar</button>}</div>
            <div className="text-sm">{traeTexto(c.composicion)}</div>
            <div className="text-xs text-muted">{CATEGORIAS.find(x => x.id === c.categoria)?.nombre}{c.bultoKg ? ` · bulto de ${c.bultoKg} kg` : ""}{c.kgPorLitro ? ` · ${c.kgPorLitro} kg el litro` : ""} · lo dijo {c.quien}{c.deSugerencia ? " (de la bitácora de 2024)" : ""}{c.anteriores.length ? ` · se ha cambiado ${c.anteriores.length} ve${c.anteriores.length === 1 ? "z" : "ces"}` : ""}</div>
          </div>)}
          {composiciones.size === 0 && faltan.length === 0 && !fc && <div className="card"><div className="text-sm">Aquí se dice qué trae cada fertilizante (su N, fósforo, potasio…). Con eso, las unidades de cada parcela salen solas de las aplicaciones.</div></div>}
        </>}

        {tab === "bitacora" && <>
          {puede && <div className="card" aria-label="Subir la bitácora">
            <div className="card-title">Subir mi bitácora de Excel</div>
            <div className="text-xs text-muted" style={{ marginBottom: 8 }}>El Excel de fertirriego, con una hoja por parcela (renglón «Producto», «Elemento», «Fórmula» y un renglón por fecha). Se lee aquí en el teléfono, se enseña lo que se entendió y tú dices de qué parcela y de qué ciclo es cada hoja. Sirve para las unidades y para comparar ciclos: no mueve el almacén ni el dinero.</div>
            <label className="btn btn-accent" style={{ display: "inline-flex", cursor: "pointer" }}>{leyendo ? "Leyendo…" : "Escoger el archivo"}<input type="file" accept=".xlsx,.xls" aria-label="Archivo de la bitácora" style={{ display: "none" }} onChange={e => { leerExcel(e.target.files?.[0]); e.target.value = ""; }} /></label>
          </div>}
          {subida && subida.bitacoras.map((b, i) => <div key={b.hoja} className="card captura ancha" aria-label={`Hoja ${b.hoja}`} style={{ borderColor: "var(--gold)" }}>
            <div className="flex-b"><b>Hoja «{b.hoja}»</b><span className="text-xs text-muted">{subida.archivo}</span></div>
            <div className="text-sm">{b.renglones.length} fecha{b.renglones.length === 1 ? "" : "s"} con fertilizante, {periodoCorto(b.desde, b.hasta)}.</div>
            <div className="text-xs text-muted" style={{ margin: "4px 0" }}>{b.productos.map(x => `${x.nombre}${Object.keys(x.composicion).length ? ` (${traeTexto(x.composicion)})` : ""}`).join(" · ")}</div>
            {b.noEntendido.map(x => <div key={x.columna} className="text-xs" style={{ color: "var(--gold)" }}>No se importa: {x.dice}</div>)}
            {b.sinFecha.length > 0 && <div className="text-xs" style={{ color: "var(--gold)" }}>{b.sinFecha.length}{enPlural(" renglón(es) sin fecha legible no se importa(n) (renglón ", b.sinFecha.length)}{b.sinFecha.map(x => x.renglon).join(", ")} del Excel).</div>}
            <div className="inp-row" style={{ marginTop: 8 }}>
              <div className="form-group" style={{ flex: 2 }}><label className="form-label">¿De qué parcela es?</label><select className="inp" aria-label={`Parcela de la hoja ${b.hoja}`} value={b.parcelaId} onChange={e => cambiaHoja(i, { parcelaId: e.target.value })}><option value="">Escoger…</option>{parcelas.map(p => <option key={p.id} value={p.id}>{rotuloDeParcela(p, data.ranchos)}</option>)}</select></div>
              <div className="form-group" style={{ flex: 1 }}><label className="form-label">Ciclo</label><input className="inp" aria-label={`Ciclo de la hoja ${b.hoja}`} value={b.ciclo} onChange={e => cambiaHoja(i, { ciclo: e.target.value })} /></div>
            </div>
            <div className="form-group"><label className="form-label">Los kilos de la hoja son</label><select className="inp" aria-label={`Kilos de la hoja ${b.hoja}`} value={b.porHectarea ? "ha" : "total"} onChange={e => cambiaHoja(i, { porHectarea: e.target.value === "ha" })}><option value="ha">por hectárea</option><option value="total">el total de la parcela</option></select></div>
            <div className="captura-pie"><div style={{ display: "flex", gap: 8 }}><button className="btn btn-accent" onClick={() => guardarHoja(i)}>Guardar las {b.renglones.length} fechas</button><button className="btn btn-outline" onClick={() => setSubida(x => { const q = x.bitacoras.filter((_, k) => k !== i); return q.length ? { ...x, bitacoras: q } : null; })}>No guardar</button></div></div>
          </div>)}
          {puede && pest && (() => { const pr = articulosDePesticidas(pest.productos, inventario); return <div className="card ancha" aria-label="Hoja de pesticidas">
            <div className="flex-b"><span className="card-title" style={{ marginBottom: 0 }}>Tu hoja de pesticidas</span><span className="text-xs text-muted">{pest.productos.length} producto{pest.productos.length === 1 ? "" : "s"}{pr.yaEstaban.length ? ` · ${pr.yaEstaban.length} ya en el catálogo` : ""}</span></div>
            <div className="text-xs text-muted" style={{ margin: "4px 0 8px" }}>De «{pest.archivo}» ({pest.hojas.join(", ")}). La hoja no dice en qué parcela se aplicó cada cosa, así que no entra ninguna aplicación: sólo se propone el catálogo, para que la app sepa qué ingrediente trae cada producto.</div>
            {pest.productos.map(x => <div key={x.nombre} className="flex-b text-sm" style={{ padding: "5px 0", borderTop: "1px solid var(--border)", gap: 8 }}>
              <span><b>{x.nombre}</b>{x.tipoAgro ? <span className="text-xs" style={{ color: "var(--accent)" }}> · {x.tipoAgro === "Otro" && x.funcion ? x.funcion.toLowerCase() : x.tipoAgro}</span> : null}<div className="text-xs text-muted">{x.ingredienteActivo ? `I.A.: ${x.ingredienteActivo}` : "sin ingrediente activo en la hoja"}{pr.yaEstaban.includes(x.nombre) ? " · ya está en el catálogo" : ""}</div></span>
              <span className="text-sm" style={{ flex: "0 0 auto" }}>{x.dosisRec !== null ? `${fmtN(x.dosisRec)} ${x.unidadDosis}` : <span className="text-xs text-muted">sin dosis legible</span>}</span>
            </div>)}
            <div style={{ display: "flex", gap: 8, marginTop: 10 }}>{pr.nuevos.length > 0 && <button className="btn btn-accent" onClick={altaDePesticidas}>Dar de alta {pr.nuevos.length === 1 ? "el que falta" : `los ${pr.nuevos.length}`} en el catálogo</button>}<button className="btn btn-outline" onClick={() => setPest(null)}>{pr.nuevos.length ? "No darlos de alta" : "Cerrar"}</button></div>
          </div>; })()}
          {subida?.noSon?.length > 0 && <div className="card"><div className="text-xs text-muted">Hojas del archivo que no son bitácora y no se leyeron: {subida.noSon.map(x => `«${x.hoja}»`).join(", ")}.</div></div>}
          {ciclosBit.length === 0 && !subida && <div className="card"><div className="text-sm">Todavía no hay nada de tu bitácora. Al subirla vas a ver aquí, por parcela y por ciclo, las unidades por hectárea que aplicaste, y vas a poder copiar lo de una fecha a la orden de esta semana.</div></div>}
          {ciclosBit.map(g => <div key={g.parcelaId + g.ciclo} className="card ancha" aria-label={`Bitácora de ${nombreDe(g.parcelaId)} ${g.ciclo}`}>
            <div className="flex-b"><b>{nombreDe(g.parcelaId)} · ciclo {g.ciclo}</b><span className="text-xs text-muted">{g.entradas.length} fechas · {periodoCorto(g.desde, g.hasta)}</span></div>
            <table aria-label="Unidades por hectárea del ciclo" style={{ width: "100%", fontSize: 14, borderCollapse: "collapse", marginTop: 6 }}>
              <thead><tr className="text-xs text-muted">{nutrientesConAlgo(g.porHa).map(n => <th key={n.id} style={{ fontWeight: 500, textAlign: "right" }}>{n.corto}</th>)}</tr></thead>
              <tbody><tr>{nutrientesConAlgo(g.porHa).map(n => <td key={n.id} style={{ textAlign: "right", padding: "4px 0" }}><b>{fmtN(g.porHa[n.id])}</b></td>)}</tr></tbody>
            </table>
            <div className="text-xs text-muted">Unidades por hectárea en fertirriego, de lo que ya se sabe qué trae.{g.empalmes ? enPlural(` ${g.empalmes} producto(s) ya estaba(n) como aplicación ese día y no se [contó|contaron] dos veces.`) : ""}</div>
            {g.sinComposicion.map(x => { const c = delArchivo[normal(x.nombre)] || x.sugerida?.composicion; return <div key={x.clave} className="flex-b text-sm" style={{ padding: "6px 0", borderTop: "1px solid var(--border)", gap: 8 }}>
              <span><b>{x.nombre}</b> todavía no cuenta: no se ha dicho qué trae.{c ? <div className="text-xs text-muted">{delArchivo[normal(x.nombre)] ? "Tu archivo dice" : "En la bitácora de 2024 se contaba como"}: {traeTexto(c)}</div> : null}</span>
              {puede && (c ? <button className="btn btn-accent btn-sm" aria-label={`Confirmar lo que trae ${x.nombre}`} onClick={() => confirmarDelArchivo(x)}>Sí, trae eso</button> : <button className="btn btn-outline btn-sm" onClick={() => { setTab("productos"); setFc({ ...C0, nombre: x.nombre }); }}>Decirlo</button>)}
            </div>; })}
            {(() => { const cl = climaDe[g.parcelaId + g.ciclo]; return <div aria-label="Clima de ese ciclo" style={{ marginTop: 8, paddingTop: 8, borderTop: "1px solid var(--border)" }}>
              {!cl && <button className="btn btn-outline btn-sm" onClick={() => verClima(g)}>Ver cómo estuvo el clima en esas fechas</button>}
              {cl?.cargando && <div className="text-xs text-muted">Trayendo el clima de entonces…</div>}
              {cl && !cl.cargando && !cl.ok && <div className="flex-b" style={{ gap: 8 }}><span className="text-xs" style={{ color: "var(--gold)" }}>{cl.dice}</span><button className="btn btn-outline btn-sm" style={{ flex: "0 0 auto" }} onClick={() => verClima(g)}>Reintentar</button></div>}
              {cl?.ok && <><div className="text-sm"><b>El clima {periodoCorto(g.desde, g.hasta)}:</b> {resumenEnPalabras(resumenDelPeriodo(cl.dias, { desde: g.desde, hasta: g.hasta }))}.</div>
                <div className="text-xs text-muted" style={{ marginTop: 2 }}>En «Fecha por fecha» sale cómo estuvo cada día que regaste. Es una estimación para {cl.de || "ese lugar"} ({FUENTE_HISTORICO}), no una estación del rancho; sólo dice cómo estuvo, no por qué pasó algo.</div></>}
            </div>; })()}
            <details style={{ marginTop: 6 }}><summary className="text-xs text-muted" style={{ cursor: "pointer", padding: "6px 0" }}>Kilos por hectárea de cada producto en el ciclo</summary>
              {g.productos.map(x => <div key={x.nombre} className="flex-b text-sm" style={{ padding: "3px 0" }}><span>{x.nombre} <span className="text-xs text-muted">· {x.veces} ve{x.veces === 1 ? "z" : "ces"}</span></span><b>{fmtN(x.kgHa)} kg/ha</b></div>)}</details>
            <details><summary className="text-xs text-muted" style={{ cursor: "pointer", padding: "6px 0" }}>Fecha por fecha</summary>
              {g.entradas.map(e => <div key={e.id} style={{ padding: "6px 0", borderTop: "1px solid var(--border)" }}>
                <div className="flex-b text-sm"><b>{fechaDicha(e.dia)}</b>{e.horas ? <span className="text-xs text-muted">{fmtN(e.horas)} h de riego</span> : null}</div>
                <div className="text-xs text-muted">{e.productos.map(x => `${x.nombre} ${fmtN(x.dosis)}`).join(" · ")} (kg/ha)</div>
                {(() => { const cl = climaDe[g.parcelaId + g.ciclo], c = cl?.ok ? climaDeLaFecha(cl.dias, e.dia) : null; return c ? <div className="text-xs" style={{ marginTop: 2 }} aria-label={`Clima del ${e.dia}`}>Ese día: {fechaEnPalabras(c)}</div> : null; })()}
                {puede && <button className="btn btn-outline btn-sm" style={{ marginTop: 4 }} aria-label={`Usar lo del ${e.dia} como orden`} onClick={() => usarComoOrden(e)}>Usar como orden de esta semana</button>}
              </div>)}</details>
            {puede && <button className="btn btn-outline btn-sm" style={{ marginTop: 8 }} aria-label={`Quitar la bitácora de ${nombreDe(g.parcelaId)} ${g.ciclo}`} onClick={() => quitarCiclo(g)}>Quitar este ciclo</button>}
          </div>)}
        </>}

        {tab === "analisis" && <>
          {puede && !fa && <button className="btn btn-accent" onClick={() => setFa({ ...A0 })}>+ Análisis</button>}
          {fa && <div className="card captura" aria-label="Análisis nuevo">
            <div className="card-title">Análisis de suelo, de agua o de hoja</div>
            <div className="inp-row">
              <div className="form-group" style={{ flex: 2 }}><label className="form-label">Parcela</label><select className="inp" aria-label="Parcela del análisis" value={fa.parcelaId} onChange={e => setFa(x => ({ ...x, parcelaId: e.target.value }))}><option value="">Escoger…</option>{parcelas.map(p => <option key={p.id} value={p.id}>{rotuloDeParcela(p, data.ranchos)}</option>)}</select></div>
              <div className="form-group" style={{ flex: 1 }}><label className="form-label">De</label><select className="inp" aria-label="Clase de análisis" value={fa.clase} onChange={e => setFa(x => ({ ...x, clase: e.target.value }))}><option value="suelo">Suelo</option><option value="agua">Agua</option><option value="hoja">Hoja (foliar)</option></select></div>
            </div>
            <div className="inp-row">
              <div className="form-group" style={{ flex: 1 }}><label className="form-label">Fecha de la muestra</label><input type="date" className="inp" aria-label="Fecha de la muestra" value={fa.fechaMuestra} onChange={e => setFa(x => ({ ...x, fechaMuestra: e.target.value }))} /></div>
              <div className="form-group" style={{ flex: 1 }}><label className="form-label">Laboratorio</label><input className="inp" aria-label="Laboratorio" value={fa.laboratorio} onChange={e => setFa(x => ({ ...x, laboratorio: e.target.value }))} /></div>
            </div>
            <div className="form-label">Resultado (ppm)</div>
            <Seis valor={fa.ppm} onChange={ppm => setFa(x => ({ ...x, ppm }))} rotulo="ppm de" />
            {fa.clase === "suelo" && <><div className="form-label" style={{ marginTop: 8 }}>Disponible por hectárea (kg/ha)</div>
              <div className="text-xs text-muted" style={{ marginBottom: 4 }}>Lo dice quien interpreta el análisis: depende de la profundidad y del suelo, la app no lo convierte sola. Es lo que se resta de la meta.</div>
              <Seis valor={fa.disponible} onChange={disponible => setFa(x => ({ ...x, disponible }))} rotulo="Disponible de" /></>}
            <div className="form-group" style={{ marginTop: 8 }}><label className="form-label">Foto o PDF del análisis</label><input type="file" accept="image/*,application/pdf" aria-label="Foto del análisis" onChange={e => leerFoto(e.target.files?.[0])} />{fa.foto && <div className="text-xs text-muted">Adjunto listo.</div>}</div>
            <div className="captura-pie"><div style={{ display: "flex", gap: 8 }}><button className="btn btn-accent" onClick={() => { if (guardar(analisisNuevo({ ...fa, ...ahora() }), "Análisis guardado.")) setFa(null); }}>Guardar análisis</button><button className="btn btn-outline" onClick={() => { setFa(null); setDice(""); }}>Cancelar</button></div></div>
          </div>}
          {lista.length === 0 && !fa && <div className="card"><div className="text-sm">Todavía no hay análisis guardados. El de suelo dice cuánto hay ya disponible, y eso se resta de la meta.</div></div>}
          {lista.map(a => <div key={a.id} className="card" aria-label={`Análisis de ${nombreDe(a.parcelaId)}`}>
            <div className="flex-b"><b>{nombreDe(a.parcelaId)} · {a.clase}</b><span className="text-xs text-muted">{fechaDicha(a.fechaMuestra)}</span></div>
            {Object.keys(a.ppm || {}).length > 0 && <div className="text-sm">ppm: {TODOS.filter(n => a.ppm[n.id] !== undefined).map(n => `${n.corto} ${a.ppm[n.id]}`).join(" · ")}</div>}
            {Object.keys(a.disponible || {}).length > 0 && <div className="text-sm">Disponible (kg/ha): {TODOS.filter(n => a.disponible[n.id] !== undefined).map(n => `${n.corto} ${a.disponible[n.id]}`).join(" · ")}</div>}
            <div className="text-xs text-muted">{a.laboratorio || "laboratorio no dicho"} · lo capturó {a.quien}</div>
            {a.foto && (/pdf/i.test(a.foto) ? <div className="text-xs">Trae su PDF adjunto.</div> : <Foto src={a.foto} alt="Análisis" style={{ maxWidth: "100%", marginTop: 6, borderRadius: 8 }} />)}
          </div>)}
        </>}
      </div>
    </div>
  );
}
export default Nutricion;

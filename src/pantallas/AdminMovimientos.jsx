// La pantalla «AdminMovimientos» y lo que sólo ella usa. Salió de App.jsx TAL CUAL (etapa 3 de docs/PARTIR-APP.md): se baja hasta
// que se abre (src/perezosa.jsx). Lo que comparte con otras pantallas lo trae de ../piezas.jsx.
import { preguntar } from "../avisar.js";
import { useMemo, useState } from "react";
import { Ic } from "../icons.jsx";
import { fmt, fmtN, sumarDias, fechaCorta } from "../calculos";
import { nombreEjecutorAct, Foto, dineroDe, today, BotonCancelar, SelloCancelado } from "../piezas.jsx";
import { enUso } from "../facilidad.js";
import { FILTROS, listaDeMovimientos, filtrarMovimientos, totalesDe } from "../listaDeMovimientos.js";
import { catalogoDeClaves } from "../claves.js";
import { corregirConEl } from "../deudas.js";

/* ════════════ ADMIN — PANEL DE MOVIMIENTOS ════════════ */
// La lista la arma src/listaDeMovimientos.js con la lista única del dinero (23 dic): lo que suma «entró» y «salió» es exacto
// el flujo de efectivo de Finanzas en esas fechas. Lo que no movió dinero (el trabajo, el almacén) se ve y no suma.
function AdminMovimientos({ data, upd, del, cancelar, reactivar }) {
  const [limiteRender, setLimiteRender] = useState(150); // pintar por bloques: el teléfono no se congela con miles de movimientos
  const [filtro, setFiltro] = useState("todos");
  const [periodo, setPeriodo] = useState("todo");
  const [busqueda, setBusqueda] = useState("");
  const [parcelaFiltro, setParcelaFiltro] = useState("");
  const [detalle, setDetalle] = useState(null), [abierta, setAbierta] = useState("");

  const filas = useMemo(() => { const nombres = new Map((data.parcelas || []).map(p => [p.id, p.nombre]));
    return listaDeMovimientos({ dinero: dineroDe(data).movs, data, nombreParcela: (id) => nombres.get(id) || "", ejecutor: (r) => (r ? nombreEjecutorAct(data, r) : ""), catalogo: catalogoDeClaves(data.eventos || []) }); }, [data]);
  const hoy = today(), DIAS = { semana: 7, mes: 31, trimestre: 92 }, desde = DIAS[periodo] ? sumarDias(hoy, -DIAS[periodo]) : "";
  const lista = useMemo(() => filtrarMovimientos(filas, { grupo: filtro, desde, parcelaId: parcelaFiltro, busca: busqueda }), [filas, filtro, desde, parcelaFiltro, busqueda]);
  const t = totalesDe(lista), conAlgo = new Set(filas.map(f => f.grupo));
  const periodos = [["todo", "Todo"], ["semana", "7 días"], ["mes", "30 días"], ["trimestre", "90 días"]];

  if (detalle) return <MovimientoDetalle data={data} mov={detalle} upd={upd} del={del} cancelar={cancelar} reactivar={reactivar} onClose={() => setDetalle(null)} />;

  return (
    <div>
      <div className="top-bar"><h2>Movimientos</h2></div>
      <div className="tabs-pill">
        {FILTROS.filter(([v]) => v === "todos" || v === filtro || conAlgo.has(v)).map(([v, lb]) => (
          <button key={v} className={`tab-pill${filtro === v ? " active" : ""}`} onClick={() => setFiltro(v)}>{lb}</button>
        ))}
      </div>
      <div className="section-pad">
        <div className="form-group" style={{ marginBottom: 10 }}>
          <input className="inp" placeholder="Buscar por nombre, persona o fecha..." value={busqueda} onChange={e => setBusqueda(e.target.value)} />
        </div>
        <div className="form-group" style={{ marginBottom: 10 }}>
          <select className="inp" aria-label="De qué parcela" value={parcelaFiltro} onChange={e => setParcelaFiltro(e.target.value)}>
            <option value="">Todas las parcelas</option>
            {enUso(data.parcelas).map(p => <option key={p.id} value={p.id}>{p.emoji} {p.nombre}</option>)}
          </select>
        </div>
        <div className="pill-group">
          {periodos.map(([v, lb]) => (
            <button key={v} className={`pill${periodo === v ? " active" : ""}`} onClick={() => setPeriodo(v)}>{lb}</button>
          ))}
        </div>
        <div className="stat-row">
          <div className="stat-card"><div className="stat-label">Dinero que entró</div><div className="stat-val" style={{ fontSize: 16, color: "var(--safe)" }}>{fmt(t.entro)}</div></div>
          <div className="stat-card"><div className="stat-label">Dinero que salió</div><div className="stat-val" style={{ fontSize: 16, color: "var(--red)" }}>{fmt(t.salio)}</div></div>
        </div>
        <div className="text-xs text-muted mb-2" style={{ paddingLeft: 4 }}>Es el dinero de la lista, igual que en el flujo de efectivo de Finanzas; no es la utilidad.{t.sinMover > 0 ? ` El trabajo y lo que se usó del almacén (${fmt(t.sinMover)}) se ven aquí y no suman: el dinero sale al pagarlos o al comprarlo.` : ""}</div>
        <div className="text-xs text-muted mb-3" style={{ paddingLeft: 4 }}>{lista.length} movimiento(s) · toca uno para ver el detalle</div>
        {lista.length === 0 && <div className="text-muted text-sm" style={{ textAlign: "center", padding: "32px 0" }}>Sin movimientos que coincidan</div>}
        {lista.slice(0, limiteRender).map(m => { const seAbre = !!m.reg || !!m.personas, abre = () => m.reg ? setDetalle(m) : m.personas ? setAbierta(a => a === m.key ? "" : m.key) : null;
          return <div key={m.key}>
            <div className="list-item" role={seAbre ? "button" : undefined} tabIndex={seAbre ? 0 : undefined} aria-expanded={m.personas ? abierta === m.key : undefined} style={{ cursor: seAbre ? "pointer" : "default" }} onClick={abre} onKeyDown={e => { if (seAbre && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); abre(); } }}>
              <div className="li-icon"><Ic e={m.icono} /></div>
              <div className="li-body">
                <div className="li-title" style={m.cancelado ? { textDecoration: "line-through", opacity: .6 } : undefined}>{m.titulo}</div>
                <div className="li-sub">{fechaCorta(m.fecha) || "sin fecha"}{m.sub ? ` · ${m.sub}` : ""}{m.personas ? <b style={{ color: "var(--gold)" }}> {abierta === m.key ? "▾" : "▸"}</b> : null}</div>
                {m.noEs && m.grupo !== "trabajo" && <div className="li-sub" style={{ fontStyle: "italic" }}>{m.noEs}</div>}
              </div>
              <div className="li-right">
                <div className="li-val" style={{ color: m.lado === "entra" ? "var(--safe)" : m.lado === "sale" ? "var(--red)" : "var(--muted)", ...(m.cancelado ? { textDecoration: "line-through" } : {}) }}>{m.lado === "entra" ? "+" : m.lado === "sale" ? "−" : ""}{fmt(m.monto)}</div>
                <div className="li-val-sub">{m.estimado ? "estimado" : m.grupo === "trabajo" ? "trabajo" : (FILTROS.find(f => f[0] === m.grupo) || ["", ""])[1].toLowerCase()}</div>
              </div>
            </div>
            {m.personas && abierta === m.key && <div className="card" style={{ margin: "0 0 8px", padding: "8px 12px" }} aria-label={`Quiénes: ${m.titulo}`}>
              {m.personas.map(p => <div key={p.id} className="flex-b text-sm" style={{ padding: "3px 0", gap: 10 }}><span style={{ minWidth: 0 }}>{p.quien || "Sin nombre"}{p.nota ? <span className="text-xs text-muted" style={{ display: "block" }}>{p.nota}</span> : null}</span><span style={{ flex: "0 0 auto" }}>{fmt(p.monto)}</span></div>)}
            </div>}
          </div>; })}
        {lista.length > limiteRender && (
          <button className="btn btn-outline" style={{ width: "100%", marginTop: 8 }} onClick={() => setLimiteRender(l => l + 200)}>
            Ver más ({fmtN(lista.length - limiteRender)} restantes)
          </button>
        )}
      </div>
    </div>
  );
}

/* ──── Detalle / edición de un movimiento ──── */
function MovimientoDetalle({ data, mov, upd, del, cancelar, reactivar, onClose }) {
  const [edit, setEdit] = useState(false);
  const [form, setForm] = useState({ ...mov.reg });
  const tipoSec = { actividad: "actividades", compra: "compras", ingreso: "ingresos", egreso: "egresos", entrada: "entradas_inv" }[mov.tipo];

  const campos = {
    actividad: [["tipo", "Actividad", "text"], ["fecha", "Fecha", "date"], ["horas_trab", "Horas", "number"], ["hectareas_trab", "Hectáreas trabajadas", "number"], ["observaciones", "Observaciones", "text"]],
    compra: [["descripcion", "Descripción", "text"], ["proveedor", "Proveedor", "text"], ["monto", "Monto", "number"], ["fecha", "Fecha", "date"]],
    ingreso: [["concepto", "Concepto", "text"], ["cliente", "Cliente", "text"], ["monto", "Monto", "number"], ["cantidad", "Cantidad", "number"], ["fecha", "Fecha", "date"]],
    egreso: [["concepto", "Concepto", "text"], ["proveedor", "Proveedor", "text"], ["monto", "Monto", "number"], ["fecha", "Fecha", "date"]],
    entrada: [["proveedor", "Proveedor", "text"], ["cantidad", "Cantidad", "number"], ["costo_total", "Costo total", "number"], ["fecha", "Fecha", "date"]],
  }[mov.tipo] || [];

  const guardar = () => {
    const limpio = { ...form };
    ["monto", "costo_total", "costoTotal", "cantidad", "horas_trab", "hectareas_trab"].forEach(k => { if (limpio[k] !== undefined && limpio[k] !== "") limpio[k] = parseFloat(limpio[k]) || 0; });
    // Recalcular costos derivados de una actividad para que los acumulados se actualicen
    if (mov.tipo === "actividad") {
      const rp = limpio.registradoPor || {};
      let costoMO = limpio.costoMO || 0;
      if (rp.tipo === "planta") {
        const t = data.trabajadores.find(w => w.id === rp.id);
        if (t) costoMO = t.sueldo_dia * ((limpio.horas_trab || 0) / 8);
      }
      // Si la cuadrilla, se respeta el costoMO existente (depende de modalidad de pago)
      const maq = data.maquinaria.find(m => m.id === limpio.maquinariaId);
      const costoMaq = maq ? maq.costo_hora * (limpio.horas_maq || limpio.horas_trab || 0) : 0;
      const costoInsumos = (limpio.insumos || []).reduce((s, i) => s + (i.costo || 0), 0);
      limpio.costoMO = costoMO;
      limpio.costoMaq = costoMaq;
      limpio.costoInsumos = costoInsumos;
      limpio.costoTotal = costoMO + costoMaq + costoInsumos;
    }
    upd(tipoSec, limpio);
    // Lo fiado y su deuda, o el gasto y su movimiento de caja chica, son el mismo hecho: cambia en los dos.
    for (const x of corregirConEl(tipoSec, mov.reg, limpio, data)) upd(x.sec, x.item);
    setEdit(false);
    onClose();
  };
  const eliminar = async () => {
    if (!(await preguntar("¿Eliminar este movimiento? No se puede deshacer."))) return;
    // Si es una actividad de cosecha, quitar también su registro del módulo de cosechas
    if (mov.tipo === "actividad" && mov.reg?.cosecha) {
      const cos = (data.cosechas || []).find(c => c.parcelaId === mov.reg.parcelaId);
      if (cos) {
        // No se quita: se cancela (quitarlo no «pegaba» al sincronizar, y se perdía el rastro).
        const cuando = new Date().toISOString();
        if ((cos.registros || []).some(r => r.actividadId === mov.id && !r.cancelado)) upd("cosechas", { ...cos, registros: cos.registros.map(r => r.actividadId === mov.id && !r.cancelado ? { ...r, cancelado: { motivo: "Se eliminó la actividad de cosecha que lo generó", por: "quien eliminó la actividad", cuando } } : r) });
      }
    }
    del(tipoSec, mov.id);
    onClose();
  };

  return (
    <div>
      <div className="top-bar">
        <button className="btn-ghost" onClick={onClose}>‹</button>
        <h2>Detalle del movimiento</h2>
      </div>
      <div className="section-pad">
        <div className="card">
          <div className="flex-b mb-3">
            <span className={`badge badge-${mov.lado === "entra" ? "green" : "gold"}`}>{mov.tipo}</span>
            <span className="font-syne font-bold" style={{ fontSize: 18, color: mov.lado === "entra" ? "var(--safe)" : "var(--red)" }}>{mov.lado === "entra" ? "+" : mov.lado === "sale" ? "−" : ""}{fmt(mov.monto)}</span>
          </div>
          {!edit ? (
            <>
              {campos.map(([k, lb]) => (
                <div key={k} className="confirm-row"><span className="cr-label">{lb}</span><span className="cr-val">{form[k] !== undefined && form[k] !== "" ? String(form[k]) : "—"}</span></div>
              ))}
              {mov.tipo === "actividad" && (
                <>
                  <div className="confirm-row"><span className="cr-label">Mano obra</span><span className="cr-val">{fmt(form.costoMO)}</span></div>
                  <div className="confirm-row"><span className="cr-label">Insumos</span><span className="cr-val">{fmt(form.costoInsumos)}</span></div>
                  <div className="confirm-row"><span className="cr-label">Maquinaria</span><span className="cr-val">{fmt(form.costoMaq)}</span></div>
                  {(form.insumos || []).length > 0 && (
                    <div style={{ marginTop: 12 }}>
                      <div className="form-label">Insumos usados</div>
                      {form.insumos.map((i, idx) => (
                        <div key={idx} className="ins-chip"><span>{i.emoji || <Ic e="📦" />}</span><div className="ic-body"><div className="ic-name">{i.nombre}</div><div className="ic-qty">{i.cantidad} {i.unidad} · {fmt(i.costo)}</div></div></div>
                      ))}
                    </div>
                  )}
                </>
              )}
              {form.ticket && <Foto src={form.ticket} alt="comprobante" style={{ width: "100%", borderRadius: 12, marginTop: 12 }} />}
              <div className="gap-row mt-3">
                <button className="btn btn-outline" onClick={() => setEdit(true)}><Ic e="✏️" /> Editar</button>
              </div>
              {/* El dinero no se borra: se cancela con su motivo y se queda a la vista (aquí decía «Eliminar» y la base lo rechazaba, 23 dic). */}
              {["ingreso", "egreso"].includes(mov.tipo)
                ? <><SelloCancelado registro={mov.reg} seccion={tipoSec} reactivar={reactivar} /><BotonCancelar seccion={tipoSec} registro={mov.reg} etiqueta={`"${mov.titulo}" de ${fmt(mov.monto)}`} cancelar={cancelar} onHecho={onClose} className="btn btn-danger mt-2" estilo={{ width: "100%" }} texto="Cancelar este movimiento" /></>
                : <button className="btn btn-danger mt-2" onClick={eliminar}><Ic e="🗑" /> Eliminar movimiento</button>}
            </>
          ) : (
            <>
              {campos.map(([k, lb, t]) => (
                <div key={k} className="form-group">
                  <label className="form-label">{lb}</label>
                  <input type={t} className="inp" value={form[k] ?? ""} onChange={e => setForm(f => ({ ...f, [k]: e.target.value }))} />
                </div>
              ))}
              <div className="alert alert-green mb-3"><span className="alert-icon"><Ic e="🔄" /></span><div className="alert-body"><div className="alert-desc">Al guardar, los costos y acumulados se recalculan automáticamente con los nuevos valores.</div></div></div>
              <div className="gap-row">
                <button className="btn btn-outline" onClick={() => { setForm({ ...mov.reg }); setEdit(false); }}>Cancelar</button>
                <button className="btn btn-accent" onClick={guardar}>Guardar cambios</button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default AdminMovimientos;

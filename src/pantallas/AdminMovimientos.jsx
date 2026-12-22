// La pantalla «AdminMovimientos» y lo que sólo ella usa. Salió de App.jsx TAL CUAL (etapa 3 de docs/PARTIR-APP.md): se baja hasta
// que se abre (src/perezosa.jsx). Lo que comparte con otras pantallas lo trae de ../piezas.jsx.
import { preguntar } from "../avisar.js";
import { useState } from "react";
import { costoAFinanzas } from "../almacen.js";
import { Ic } from "../icons.jsx";
import { fmt, fmtN, vivos } from "../calculos";
import { nombreEjecutorAct, Foto } from "../piezas.jsx";
import { enUso } from "../facilidad.js";

/* ════════════ ADMIN — PANEL DE MOVIMIENTOS ════════════ */
function AdminMovimientos({ data, add, upd, del, setInv }) {
  const [limiteRender, setLimiteRender] = useState(150); // pintar por bloques: el teléfono no se congela con miles de movimientos
  const [filtro, setFiltro] = useState("todos");
  const [periodo, setPeriodo] = useState("todo");
  const [busqueda, setBusqueda] = useState("");
  const [parcelaFiltro, setParcelaFiltro] = useState("");
  const [detalle, setDetalle] = useState(null);

  const movs = [];
  // Índice de actividades contables: traen el costoMO repartido por día.
  // Se listan TODAS las actividades (incluidas pendientes de aprobar), pero
  // con el monto corregido cuando existe la versión contable.
  const contIdx = {};
  (data.actividadesContables || []).forEach(a => { contIdx[a.id] = a; });
  (data.actividades || []).forEach(a => {
    const ac = contIdx[a.id] || a;
    const p = data.parcelas.find(x => x.id === a.parcelaId);
    const quien = nombreEjecutorAct(data, a.registradoPor);
    movs.push({ tipo: "actividad", id: a.id, fecha: a.fecha, titulo: a.tipo, sub: `${p?.nombre || "—"} · ${quien || "—"}`, monto: ac.costoTotal, signo: -1, icon: p?.emoji || "🌿", reg: ac, parcelaId: a.parcelaId });
  });
  (data.compras || []).forEach(c => {
    const trab = data.trabajadores.find(t => t.id === c.trabajadorId)?.nombre || data.cuadrillas.find(q => q.id === c.trabajadorId)?.nombre;
    movs.push({ tipo: "compra", id: c.id, fecha: c.fecha, titulo: c.descripcion, sub: `${trab || "—"} · ${c.estado}`, monto: c.monto, signo: -1, icon: "🧾", reg: c, parcelaId: c.parcelaId });
  });
  vivos(data.ingresos).forEach(g => {
    movs.push({ tipo: "ingreso", id: g.id, fecha: g.fecha, titulo: g.concepto, sub: g.cliente || "—", monto: g.monto, signo: 1, icon: "📈", reg: g, parcelaId: g.parcelaId });
  });
  vivos(data.egresos).forEach(e => {
    movs.push({ tipo: "egreso", id: e.id, fecha: e.fecha, titulo: e.concepto, sub: e.proveedor || e.categoria, monto: e.monto, signo: -1, icon: "📉", reg: e, parcelaId: e.parcelaId });
  });
  (data.entradas_inv || []).forEach(e => {
    const inv = data.inventario.find(i => i.id === e.insumoId);
    // Un movimiento de bodega no siempre es dinero: un conteo no lo es, una
    // salida ya se pago cuando se compro, y una compra ya tiene su egreso en
    // la lista. Se enseñan todos —el movimiento existio— pero con el importe
    // que de verdad le toca, que muchas veces es ninguno.
    const esSalida = (Number(e.cantidad) || 0) < 0;
    const monto = costoAFinanzas(e);
    movs.push({
      tipo: "entrada", id: e.id, fecha: e.fecha,
      titulo: e.esConteo
        ? `Conteo: ${inv?.nombre || e.nombre || "insumo"}`
        : `${esSalida ? "Salida" : "Entrada"}: ${inv?.nombre || e.nombre || "insumo"}`,
      sub: `${e.proveedor || e.concepto || "—"} · ${fmtN(e.cantidad)} ${inv?.unidad || e.unidad || ""}`,
      monto, signo: -1, sinImporte: monto === 0, icon: e.esConteo ? "📋" : "📦",
      reg: e, parcelaId: e.parcelaId || null,
    });
  });

  const hoy = new Date();
  const dentroPeriodo = fecha => {
    if (periodo === "todo") return true;
    const d = new Date(fecha + "T00:00:00");
    const diff = (hoy - d) / 86400000;
    if (periodo === "semana") return diff <= 7;
    if (periodo === "mes") return diff <= 31;
    if (periodo === "trimestre") return diff <= 92;
    return true;
  };
  const q = busqueda.trim().toLowerCase();
  let lista = movs.filter(m =>
    (filtro === "todos" || m.tipo === filtro)
    && dentroPeriodo(m.fecha)
    && (!parcelaFiltro || m.parcelaId === parcelaFiltro)
    && (!q || m.titulo.toLowerCase().includes(q) || m.sub.toLowerCase().includes(q) || (m.fecha || "").includes(q))
  );
  lista.sort((a, b) => b.fecha.localeCompare(a.fecha));

  const totIngresos = lista.filter(m => m.signo > 0).reduce((s, m) => s + m.monto, 0);
  const totEgresos = lista.filter(m => m.signo < 0).reduce((s, m) => s + m.monto, 0);

  const filtros = [["todos", "Todos"], ["actividad", "Actividades"], ["compra", "Compras"], ["ingreso", "Ingresos"], ["egreso", "Egresos"], ["entrada", "Inventario"]];
  const periodos = [["todo", "Todo"], ["semana", "7 días"], ["mes", "30 días"], ["trimestre", "90 días"]];

  if (detalle) return <MovimientoDetalle data={data} mov={detalle} upd={upd} del={del} onClose={() => setDetalle(null)} />;

  return (
    <div>
      <div className="top-bar"><h2>Movimientos</h2></div>
      <div className="tabs-pill">
        {filtros.map(([v, lb]) => (
          <button key={v} className={`tab-pill${filtro === v ? " active" : ""}`} onClick={() => setFiltro(v)}>{lb}</button>
        ))}
      </div>
      <div className="section-pad">
        <div className="form-group" style={{ marginBottom: 10 }}>
          <input className="inp" placeholder="Buscar por nombre, persona o fecha..." value={busqueda} onChange={e => setBusqueda(e.target.value)} />
        </div>
        <div className="form-group" style={{ marginBottom: 10 }}>
          <select className="inp" value={parcelaFiltro} onChange={e => setParcelaFiltro(e.target.value)}>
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
          <div className="stat-card"><div className="stat-label">Entradas en la lista</div><div className="stat-val" style={{ fontSize: 16, color: "var(--safe)" }}>{fmt(totIngresos)}</div></div>
          <div className="stat-card"><div className="stat-label">Salidas en la lista</div><div className="stat-val" style={{ fontSize: 16, color: "var(--red)" }}>{fmt(totEgresos)}</div></div>
        </div>
        {(filtro === "todos" || filtro === "entrada") && <div className="text-xs text-muted mb-2" style={{ paddingLeft: 4 }}>Es la suma de lo que se ve aquí, no el resultado: una compra para el almacén, su entrada y su uso en una actividad salen las tres. Lo que costó el rancho está en Finanzas → Resultados.</div>}
        <div className="text-xs text-muted mb-3" style={{ paddingLeft: 4 }}>{lista.length} movimiento(s) · toca uno para ver el detalle</div>
        {lista.length === 0 && <div className="text-muted text-sm" style={{ textAlign: "center", padding: "32px 0" }}>Sin movimientos que coincidan</div>}
        {lista.slice(0, limiteRender).map(m => (
          <div key={`${m.tipo}-${m.id}`} className="list-item" style={{ cursor: "pointer" }} onClick={() => setDetalle(m)}>
            <div className="li-icon"><Ic e={m.icon} /></div>
            <div className="li-body">
              <div className="li-title">{m.titulo}</div>
              <div className="li-sub">{m.fecha} · {m.sub}</div>
            </div>
            <div className="li-right">
              <div className="li-val" style={{ color: m.signo > 0 ? "var(--safe)" : "var(--red)" }}>{m.signo > 0 ? "+" : "−"}{fmt(m.monto)}</div>
              <div className="li-val-sub">{m.tipo}</div>
            </div>
          </div>
        ))}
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
function MovimientoDetalle({ data, mov, upd, del, onClose }) {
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
            <span className={`badge badge-${mov.signo > 0 ? "green" : "gold"}`}>{mov.tipo}</span>
            <span className="font-syne font-bold" style={{ fontSize: 18, color: mov.signo > 0 ? "var(--safe)" : "var(--red)" }}>{mov.signo > 0 ? "+" : "−"}{fmt(mov.monto)}</span>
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
              <button className="btn btn-danger mt-2" onClick={eliminar}><Ic e="🗑" /> Eliminar movimiento</button>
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

// La pantalla «AdminMovimientos» y lo que sólo ella usa. Salió de App.jsx TAL CUAL (etapa 3 de docs/PARTIR-APP.md): se baja hasta
// que se abre (src/perezosa.jsx). Lo que comparte con otras pantallas lo trae de ../piezas.jsx.
import { preguntar, avisar } from "../avisar.js";
import { useMemo, useState } from "react";
import { Ic } from "../icons.jsx";
import { fmt, fmtN, fechaCorta, cuantos } from "../calculos";
import { ultimosDias } from "../periodos.js";
import { nombreEjecutorAct, Foto, dineroDe, today, BotonCancelar, SelloCancelado } from "../piezas.jsx";
import { enUso } from "../facilidad.js";
import { FILTROS, listaDeMovimientos, filtrarMovimientos, totalesDe, quitarMovimiento, SECCION_DE_MOVIMIENTO } from "../listaDeMovimientos.js";
import { catalogoDeClaves } from "../claves.js";
import { corregirConEl } from "../deudas.js";
import { corregirEntrada, quitarEntrada, actividadCorregida, conLoSuyo } from "../suOtraMitad.js";
import { aplicarOps } from "../partes/deudas.jsx";
import { quienDe } from "../quien.js";

/* ════════════ ADMIN — PANEL DE MOVIMIENTOS ════════════ */
// La lista la arma src/listaDeMovimientos.js con la lista única del dinero (23 dic): lo que suma «entró» y «salió» es exacto
// el flujo de efectivo de Finanzas en esas fechas. Lo que no movió dinero (el trabajo, el almacén) se ve y no suma.
function AdminMovimientos({ data, add, upd, del, cancelar, reactivar, session }) {
  const [limiteRender, setLimiteRender] = useState(150); // pintar por bloques: el teléfono no se congela con miles de movimientos
  const [filtro, setFiltro] = useState("todos");
  const [periodo, setPeriodo] = useState("todo");
  const [busqueda, setBusqueda] = useState("");
  const [parcelaFiltro, setParcelaFiltro] = useState("");
  const [detalle, setDetalle] = useState(null), [abierta, setAbierta] = useState("");

  const filas = useMemo(() => { const nombres = new Map((data.parcelas || []).map(p => [p.id, p.nombre]));
    return listaDeMovimientos({ dinero: dineroDe(data).movs, data, nombreParcela: (id) => nombres.get(id) || "", ejecutor: (r) => (r ? nombreEjecutorAct(data, r) : ""), catalogo: catalogoDeClaves(data.eventos || []) }); }, [data]);
  const DIAS = { semana: 7, mes: 30, trimestre: 90 }, desde = DIAS[periodo] ? ultimosDias(today(), DIAS[periodo]).desde : "";
  const lista = useMemo(() => filtrarMovimientos(filas, { grupo: filtro, desde, parcelaId: parcelaFiltro, busca: busqueda }), [filas, filtro, desde, parcelaFiltro, busqueda]);
  const t = totalesDe(lista), conAlgo = new Set(filas.map(f => f.grupo));
  const periodos = [["todo", "Todo"], ["semana", "7 días"], ["mes", "30 días"], ["trimestre", "90 días"]];

  if (detalle) return <MovimientoDetalle data={data} mov={detalle} add={add} upd={upd} del={del} session={session} cancelar={cancelar} reactivar={reactivar} onClose={() => setDetalle(null)} />;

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
        <div className="text-xs text-muted mb-3" style={{ paddingLeft: 4 }}>{cuantos(lista.length, "movimiento", "movimientos")} · toca uno para ver el detalle</div>
        {lista.length === 0 && <div className="text-muted text-sm" style={{ textAlign: "center", padding: "32px 0" }}>Sin movimientos que coincidan</div>}
        {lista.slice(0, limiteRender).map(m => { const seAbre = !!m.reg || !!m.personas, abre = () => m.reg ? setDetalle(m) : m.personas ? setAbierta(a => a === m.key ? "" : m.key) : null;
          return <div key={m.key}>
            <div className="list-item" role={seAbre ? "button" : undefined} tabIndex={seAbre ? 0 : undefined} aria-expanded={m.personas ? abierta === m.key : undefined} style={{ cursor: seAbre ? "pointer" : "default" }} onClick={abre} onKeyDown={e => { if (seAbre && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); abre(); } }}>
              <div className="li-icon"><Ic e={m.icono} /></div>
              <div className="li-body">
                <div className="li-title" style={m.cancelado ? { textDecoration: "line-through", opacity: .6 } : undefined}>{m.titulo}</div>
                <div className="li-sub">{fechaCorta(m.fecha) || "sin fecha"}{m.sub ? ` · ${m.sub}` : ""}{m.personas ? <b style={{ color: "var(--gold)" }}> {abierta === m.key ? "▾" : "▸"}</b> : null}</div>
                {m.noEs && (m.grupo !== "trabajo" || m.noCuenta) && <div className="li-sub" style={{ fontStyle: "italic" }}>{m.noEs}</div>}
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
function MovimientoDetalle({ data, mov, add, upd, del, session, cancelar, reactivar, onClose }) {
  const [edit, setEdit] = useState(false);
  const [form, setForm] = useState({ ...mov.reg });
  const tipoSec = SECCION_DE_MOVIMIENTO[mov.tipo];

  const campos = {
    actividad: [["tipo", "Actividad", "text"], ["fecha", "Fecha", "date"], ["horas_trab", "Horas", "number"], ...(mov.reg?.maquinariaId ? [["horas_maq", "Horas de la máquina", "number"]] : []), ["hectareas_trab", "Hectáreas trabajadas", "number"], ["observaciones", "Observaciones", "text"]],
    compra: [["descripcion", "Descripción", "text"], ["proveedor", "Proveedor", "text"], ["monto", "Monto", "number"], ["fecha", "Fecha", "date"]],
    ingreso: [["concepto", "Concepto", "text"], ["cliente", "Cliente", "text"], ["monto", "Monto", "number"], ["cantidad", "Cantidad", "number"], ["fecha", "Fecha", "date"]],
    egreso: [["concepto", "Concepto", "text"], ["proveedor", "Proveedor", "text"], ["monto", "Monto", "number"], ["fecha", "Fecha", "date"]],
    entrada: [["proveedor", "Proveedor", "text"], ["cantidad", "Cantidad", "number"], ["costo_total", "Costo total", "number"], ["fecha", "Fecha", "date"]],
  }[mov.tipo] || [];

  // Se corrige el registro como está guardado, no la copia ya costeada que enseña la lista; y sólo lo que se cambió.
  const guardado = (data[tipoSec] || []).find(x => x.id === mov.reg.id) || mov.reg, firma = () => ({ quien: quienDe(session), cuando: new Date().toISOString() });
  const guardar = () => {
    let limpio = { ...guardado };
    for (const [k, , t] of campos) if (form[k] !== mov.reg[k]) limpio[k] = t === "number" ? parseFloat(form[k]) || 0 : form[k];
    // Lo que tiene su otra mitad en otra pantalla se corrige en las dos (src/suOtraMitad.js y src/deudas.js): la existencia del almacén, la
    // deuda, la caja chica, lo que salió de la cosecha. Un trabajo se vuelve a costear con la cuota y el sueldo de ese día.
    let dice = "";
    if (mov.tipo === "actividad") limpio = actividadCorregida(guardado, limpio, data);
    if (mov.tipo === "entrada") { const r = corregirEntrada(guardado, limpio, data, { ...firma(), hoy: today() }); limpio = r.entrada; dice = r.dice; aplicarOps({ add, upd }, r.ops); }
    limpio = conLoSuyo(tipoSec, guardado, limpio);
    upd(tipoSec, limpio);
    for (const x of corregirConEl(tipoSec, guardado, limpio, data)) upd(x.sec, x.item);
    if (dice) avisar(dice);
    setEdit(false);
    onClose();
  };
  const eliminar = async () => {
    if (!(await preguntar("¿Eliminar este movimiento? No se puede deshacer."))) return;
    // Si es un trabajo de cosecha, también se cancela lo que anotó en Cosechas; si es una entrada, lo que subió en el almacén.
    const q = quitarMovimiento(mov, data, new Date().toISOString()); q.cambios.forEach(x => upd(x.sec, x.item));
    if (mov.tipo === "entrada") { const r = quitarEntrada(guardado, data, firma()); aplicarOps({ add, upd }, r.ops); if (r.dice) avisar(r.dice); }
    if (q.borrar) del(q.borrar.sec, q.borrar.id);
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

// La pantalla «EncargadoCaja» y lo que sólo ella usa. Salió de App.jsx TAL CUAL (etapa 3 de docs/PARTIR-APP.md): se baja hasta
// que se abre (src/perezosa.jsx). Lo que comparte con otras pantallas lo trae de ../piezas.jsx.
import { unico, fechaDicha, enPlural } from "../calculos.js";
import { useState } from "react";
import { CLASES_DE_SALIDA, ORDEN_DE_CLASES, nombreDeClase, claseDeSalida, revisarSalida, egresoDeCaja, estadoDeSalida, pendientesDeCaja, eventosParaLigar, revisarLiga, saldoDeCaja } from "../caja.js";
import { Ic } from "../icons.jsx";
import { fmt, estaCancelado, vivos } from "../calculos";
import { today, estiloCancelado, SelloCancelado, BotonCancelar, EditorRegistro } from "../piezas.jsx";
import { cultivoDeParcela } from "../ciclos.js";
import { enUso } from "../facilidad.js";

/* ════════════ ENCARGADO — CAJA CHICA ════════════ */
function EncargadoCaja({ data, add, upd, del, cancelar, reactivar, session }) {
  const [showForm, setShowForm] = useState(false);
  const [editItem, setEditItem] = useState(null);
  const FORM0 = { tipo: "salida", clase: "", concepto: "", monto: 0, fecha: today(), parcelaId: "", vehiculoId: "", eventoId: "" };
  const [form, setForm] = useState(FORM0);
  const [aviso, setAviso] = useState("");
  const [resolver, setResolver] = useState({});      // lo que se está escogiendo para una salida pendiente: { [id]: { clase, parcelaId } }

  const movs = [...(data.cajachica || [])].sort((a, b) => b.fecha.localeCompare(a.fecha));
  const saldo = saldoDeCaja(data.cajachica);
  const totalEntradas = vivos(data.cajachica).filter(c => c.tipo === "entrada").reduce((s, c) => s + c.monto, 0);
  const totalSalidas = vivos(data.cajachica).filter(c => c.tipo === "salida").reduce((s, c) => s + c.monto, 0);
  // No toda salida es gasto (src/caja.js): cada una dice qué fue, y de eso depende a dónde se carga.
  const ctx = { egresos: data.egresos || [], eventos: data.eventos || [], cajachica: data.cajachica || [] };
  const pend = pendientesDeCaja(data.cajachica || [], ctx);
  const quien = { rol: session.role || "encargado", id: session.id, nombre: session.nombre || "" };
  const nombreDe = (id) => [...(data.trabajadores || []), ...(data.encargados || [])].find(t => t.id === id)?.nombre || "";
  const etiquetaDe = (e) => { const n = e.nombre || nombreDe(e.trabajadorId); return `${fechaDicha(e.fecha)} · ${fmt(e.monto)}${n ? " · " + n : ""}`; };
  const nombreDeParcela = (id) => (data.parcelas || []).find(p => p.id === id)?.nombre || "";

  const guardar = () => {
    const monto = parseFloat(form.monto) || 0;
    const ccId = `cc${unico()}`;
    if (form.tipo === "entrada") {
      if (!form.concepto || !monto) { setAviso("Falta concepto o monto."); return; }
      add("cajachica", { id: ccId, tipo: "entrada", concepto: form.concepto, monto, fecha: form.fecha, registradoPor: session.id });
      setAviso(""); setForm(FORM0); setShowForm(false); return;
    }
    const falta = revisarSalida({ ...form, monto });
    if (falta) { setAviso(falta); return; }
    const mov = { id: ccId, tipo: "salida", clase: form.clase, concepto: form.concepto, monto, fecha: form.fecha, registradoPor: session.id, ...(form.clase === "gasto_parcela" ? { parcelaId: form.parcelaId } : {}), ...(form.clase === "gasto_maquina" ? { vehiculoId: form.vehiculoId } : {}) };
    if (form.eventoId && CLASES_DE_SALIDA[form.clase].liga) {
      const no = revisarLiga(mov, form.eventoId, ctx);
      if (no) { setAviso(no); return; }
      mov.eventoId = form.eventoId;
    }
    add("cajachica", mov);
    // Si es un gasto (de una parcela, general o una compra para el almacén) deja su gasto ligado: por ahí llega a los
    // reportes, una sola vez. Un préstamo, un pago o un traspaso NO crean gasto.
    const eg = egresoDeCaja(mov, quien);
    if (eg) add("egresos", eg);
    setAviso(""); setForm(FORM0); setShowForm(false);
  };
  // Decir después qué fue una salida que quedó por clasificar. El importe, la fecha y el concepto no cambian.
  const clasificar = (c) => {
    const r = resolver[c.id] || {};
    const falta = revisarSalida({ clase: r.clase, concepto: c.concepto, monto: c.monto, parcelaId: r.parcelaId, vehiculoId: r.vehiculoId });
    if (falta) { setAviso(falta); return; }
    const { parcelaId: _antes, ...resto } = c;
    const nuevo = { ...resto, clase: r.clase, ...(r.clase === "gasto_parcela" ? { parcelaId: r.parcelaId } : {}), ...(r.clase === "gasto_maquina" ? { vehiculoId: r.vehiculoId } : {}), clasificadoPor: { id: session.id, nombre: session.nombre || "", fecha: today() } };
    const eg = egresoDeCaja(nuevo, quien);
    if (eg && (data.egresos || []).some(e => e.id === eg.id)) { setAviso("El gasto de esta salida ya existe y está cancelado. Reactívalo en Movimientos en vez de crear otro."); return; }
    upd("cajachica", nuevo);
    if (eg) add("egresos", eg);
    setAviso(""); setResolver(x => ({ ...x, [c.id]: undefined }));
  };
  const ligar = (c, eventoId) => {
    const no = revisarLiga(c, eventoId, ctx);
    if (no) { setAviso(no); return; }
    upd("cajachica", { ...c, eventoId, ligadoPor: { id: session.id, nombre: session.nombre || "", fecha: today() } });
    setAviso("");
  };

  return (
    <div>
      <div className="top-bar">
        <h2>Caja chica</h2>
        <button className="btn btn-accent btn-sm" onClick={() => setShowForm(v => !v)}>{showForm ? "✕" : "+ Movimiento"}</button>
      </div>
      <div className="section-pad">
        {/* La captura va ARRIBA de los saldos: monto y «Guardar» quedan a la vista sin deslizar. */}
        {showForm && (
          <div className="card ab captura">
            <div className="card-title">Nuevo movimiento de caja</div>
            <div className="form-group">
              <div className="option-grid" role="group" aria-label="Tipo de movimiento" style={{ marginBottom: 0 }}>
                {[["entrada", "⬇️", "Entrada", "Fondo que recibí"], ["salida", "⬆️", "Salida", "Salió dinero"]].map(([v, ic, lb, sb]) => (
                  <div key={v} className={`option-card chica${form.tipo === v ? " active" : ""}`} onClick={() => setForm(f => ({ ...f, tipo: v }))}>
                    <span className="oc-icon"><Ic e={ic} /></span><span className="oc-label">{lb}</span><span className="oc-sub">{sb}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="inp-row"><div className="form-group" style={{ flex: 1, minWidth: 0 }}><label className="form-label">Monto</label><input type="number" className="inp" value={form.monto || ""} onChange={e => setForm(f => ({ ...f, monto: e.target.value }))} /></div><div className="form-group" style={{ flex: 1, minWidth: 0 }}><label className="form-label">Fecha</label><input type="date" className="inp" value={form.fecha} onChange={e => setForm(f => ({ ...f, fecha: e.target.value }))} max={today()} /></div></div>
            <div className="form-group"><label className="form-label">Concepto</label><input className="inp" placeholder={form.tipo === "entrada" ? "Ej: Fondo recibido de administración" : "Ej: Compra de diésel, refacción, pago de un día de trabajo..."} value={form.concepto} onChange={e => setForm(f => ({ ...f, concepto: e.target.value }))} /></div>
            {form.tipo === "entrada" && <div className="text-xs text-muted" style={{ marginBottom: 8 }}>El fondo que entra a la caja (o su reposición) no es un ingreso ni un gasto: es dinero del rancho que cambió de lugar. El gasto se cuenta cuando se usa.</div>}
            {form.tipo === "salida" && (
              <div className="form-group"><label className="form-label">¿Qué fue esta salida?</label>
                <select className="inp" aria-label="Qué fue esta salida" value={form.clase} onChange={e => setForm(f => ({ ...f, clase: e.target.value, parcelaId: "", vehiculoId: "", eventoId: "" }))}>
                  <option value="">Escoge una…</option>
                  {ORDEN_DE_CLASES.map(c => <option key={c} value={c}>{CLASES_DE_SALIDA[c].nombre}</option>)}
                </select>
                {form.clase && <div className="text-xs text-muted" style={{ marginTop: 4 }}>{CLASES_DE_SALIDA[form.clase].ayuda}</div>}
              </div>
            )}
            {form.tipo === "salida" && form.clase === "gasto_parcela" && (
              <div className="form-group"><label className="form-label">¿De qué parcela?</label>
                <select className="inp" aria-label="De qué parcela" value={form.parcelaId || ""} onChange={e => setForm(f => ({ ...f, parcelaId: e.target.value }))}>
                  <option value="">Escoge la parcela…</option>
                  {enUso(data.parcelas).map(p => <option key={p.id} value={p.id}>{[p.nombre, cultivoDeParcela(p, data.siembras)].filter(Boolean).join(" · ")}</option>)}
                </select>
              </div>
            )}
            {form.tipo === "salida" && form.clase === "gasto_maquina" && (
              <div className="form-group"><label className="form-label">¿De cuál máquina o vehículo?</label>
                <select className="inp" aria-label="De qué máquina" value={form.vehiculoId || ""} onChange={e => setForm(f => ({ ...f, vehiculoId: e.target.value }))}>
                  <option value="">{(data.maquinaria || []).length ? "Escoge la máquina…" : "No hay máquinas dadas de alta (Maquinaria y vehículos)"}</option>
                  {enUso(data.maquinaria).map(m => <option key={m.id} value={m.id}>{m.nombre}</option>)}
                </select>
              </div>
            )}
            {form.tipo === "salida" && CLASES_DE_SALIDA[form.clase]?.liga && (() => {
              const hay = eventosParaLigar(form.clase, ctx);
              return <div className="form-group"><label className="form-label">{form.clase === "prestamo" ? "¿Cuál préstamo entregado?" : "¿Cuál pago registrado?"}</label>
                <select className="inp" aria-label="Registro al que se liga" value={form.eventoId || ""} onChange={e => { const ev = hay.find(x => x.id === e.target.value); setForm(f => ({ ...f, eventoId: e.target.value, ...(ev ? { monto: ev.monto } : {}) })); }}>
                  <option value="">Todavía no está registrado (queda por ligar)</option>
                  {hay.map(e => <option key={e.id} value={e.id}>{etiquetaDe(e)}</option>)}
                </select>
                <div className="text-xs text-muted" style={{ marginTop: 4 }}>Ligarla evita que el mismo dinero se cuente dos veces: una por la caja y otra por {form.clase === "prestamo" ? "el préstamo" : "el pago"}.</div>
              </div>;
            })()}
            <button className="btn btn-accent" onClick={guardar}>Guardar movimiento</button>
          </div>
        )}

        <div className="stat-row">
          <div className="stat-card wide">
            <div className="stat-label">Saldo disponible en caja</div>
            <div className="stat-val" style={{ fontSize: 28, color: saldo >= 0 ? "var(--safe)" : "var(--red)" }}>{fmt(saldo)}</div>
            <div className="stat-sub">Lo que entró menos todo lo que salió, sea gasto o no</div>
          </div>
        </div>
        <div className="stat-row">
          <div className="stat-card"><div className="stat-label">Total recibido</div><div className="stat-val" style={{ fontSize: 16, color: "var(--safe)" }}>{fmt(totalEntradas)}</div></div>
          <div className="stat-card"><div className="stat-label">Total que salió</div><div className="stat-val" style={{ fontSize: 16, color: "var(--red)" }}>{fmt(totalSalidas)}</div></div>
        </div>

        {aviso && <div className="card" role="alert" style={{ borderColor: "var(--red)", color: "var(--red)" }}>{aviso}</div>}
        {(pend.porClasificar.length > 0 || pend.porLigar.length > 0) && <div className="card" style={{ borderColor: "var(--gold)" }}>
          <div className="card-title">Por resolver</div>
          {pend.porClasificar.length > 0 && <div className="text-sm">{pend.porClasificar.length}{enPlural(" salida(s) por ", pend.porClasificar.length)}<b>{fmt(pend.montoPorClasificar)}</b> que nadie ha dicho qué fueron. El dinero ya salió y está en el flujo de efectivo; no están en los resultados hasta que alguien lo diga.</div>}
          {pend.porLigar.length > 0 && <div className="text-sm" style={{ marginTop: 4 }}>{pend.porLigar.length}{enPlural(" salida(s) por ", pend.porLigar.length)}<b>{fmt(pend.montoPorLigar)}</b> anotadas como préstamo o pago a un trabajador y sin ligar a su registro. Si ese préstamo o ese pago ya está registrado, líguenlo aquí abajo para que no se cuente dos veces.</div>}
        </div>}
        <div className="card">
          <div className="card-title">Movimientos de caja</div>
          {movs.length === 0 && <div className="text-muted text-sm">Sin movimientos registrados</div>}
          {movs.map(c => (
            <div key={c.id} className="list-item">
              <div className="li-icon" style={{ background: c.tipo === "entrada" ? "rgba(132,192,1,.12)" : "rgba(224,82,82,.1)" }}><Ic e={c.tipo === "entrada" ? "⬇️" : "⬆️"} /></div>
              <div className="li-body">
                <div className="li-title" style={estiloCancelado(c)}>{c.concepto}</div>
                <div className="li-sub" style={estiloCancelado(c)}>{fechaDicha(c.fecha)}{c.tipo === "salida" ? ` · ${nombreDeClase(claseDeSalida(c))}${c.parcelaId && nombreDeParcela(c.parcelaId) ? " · " + nombreDeParcela(c.parcelaId) : ""}${c.vehiculoId ? ` · ${(data.maquinaria || []).find(m => m.id === c.vehiculoId)?.nombre || "máquina"}` : ""}` : " · Fondo recibido"}</div>
                {(() => {
                  // Lo que falta decir de esta salida se resuelve aquí mismo, sin tocar su importe ni su fecha.
                  const e = !estaCancelado(c) && estadoDeSalida(c, ctx);
                  if (!e || !e.pendiente) return null;
                  if (e.pendiente === "por_ligar") {
                    const hay = eventosParaLigar(e.clase, { ...ctx, propio: c.id });
                    return <div style={{ marginTop: 4 }}>
                      <div className="text-xs" style={{ color: "var(--gold)" }}>Por ligar a su {e.clase === "prestamo" ? "préstamo" : "pago"}</div>
                      {hay.length > 0
                        ? <select className="inp" aria-label={`Ligar ${c.concepto}`} value="" onChange={ev => ev.target.value && ligar(c, ev.target.value)}><option value="">Ligar con…</option>{hay.map(x => <option key={x.id} value={x.id}>{etiquetaDe(x)}</option>)}</select>
                        : <div className="text-xs text-muted">Todavía no hay {e.clase === "prestamo" ? "un préstamo entregado" : "un pago registrado"} con qué ligarla. Se registra en {e.clase === "prestamo" ? "Préstamos" : "Pagos al personal"}.</div>}
                    </div>;
                  }
                  const r = resolver[c.id] || {};
                  return <div style={{ marginTop: 4 }}>
                    <div className="text-xs" style={{ color: "var(--gold)" }}>Por clasificar</div>
                    <select className="inp" aria-label={`Qué fue ${c.concepto}`} value={r.clase || ""} onChange={ev => setResolver(x => ({ ...x, [c.id]: { clase: ev.target.value, parcelaId: "" } }))}>
                      <option value="">¿Qué fue?</option>{ORDEN_DE_CLASES.filter(k => k !== "otro").map(k => <option key={k} value={k}>{CLASES_DE_SALIDA[k].nombre}</option>)}
                    </select>
                    {r.clase === "gasto_maquina" && <select className="inp" style={{ marginTop: 4 }} aria-label={`Máquina de ${c.concepto}`} value={r.vehiculoId || ""} onChange={ev => setResolver(x => ({ ...x, [c.id]: { ...r, vehiculoId: ev.target.value } }))}><option value="">Escoge la máquina…</option>{enUso(data.maquinaria).map(m => <option key={m.id} value={m.id}>{m.nombre}</option>)}</select>}
                    {r.clase === "gasto_parcela" && <select className="inp" style={{ marginTop: 4 }} aria-label={`Parcela de ${c.concepto}`} value={r.parcelaId || ""} onChange={ev => setResolver(x => ({ ...x, [c.id]: { ...r, parcelaId: ev.target.value } }))}>
                      <option value="">Escoge la parcela…</option>{enUso(data.parcelas).map(p => <option key={p.id} value={p.id}>{p.nombre}</option>)}
                    </select>}
                    {r.clase && <button className="btn btn-sm" style={{ marginTop: 4 }} onClick={() => clasificar(c)}>Guardar qué fue</button>}
                  </div>;
                })()}
                <SelloCancelado registro={c} seccion="cajachica" reactivar={reactivar} />
              </div>
              <div className="li-right" style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <div className="li-val" style={{ color: c.tipo === "entrada" ? "var(--safe)" : "var(--red)", ...estiloCancelado(c) }}>{c.tipo === "entrada" ? "+" : "−"}{fmt(c.monto)}</div>
                <button className="btn-ghost" style={{ padding: 2, fontSize: 13 }} onClick={() => setEditItem(c)}><Ic e="✏️" /></button>
                <BotonCancelar seccion="cajachica" registro={c} etiqueta={`el movimiento de caja de ${fmt(c.monto)}`} cancelar={cancelar} />
              </div>
            </div>
          ))}
        </div>
      </div>
      {editItem && (
        <EditorRegistro
          seccion="cajachica" registro={editItem} titulo={editItem.concepto} upd={upd}
          // De un movimiento de dinero sólo se corrige cómo se llama. El importe, el tipo y la fecha no se editan ni se
          // borra el renglón: si están mal, se cancela con su motivo y se captura otro (antes se podían cambiar sin rastro).
          campos={[
            ["concepto", "Concepto", "text"],
          ]}
          onClose={() => setEditItem(null)}
        />
      )}
    </div>
  );
}

export default EncargadoCaja;

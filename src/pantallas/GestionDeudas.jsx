// La pantalla «GestionDeudas» y lo que sólo ella usa. Salió de App.jsx TAL CUAL (etapa 3 de docs/PARTIR-APP.md): se baja hasta
// que se abre (src/perezosa.jsx). Lo que comparte con otras pantallas lo trae de ../piezas.jsx.
import { avisar } from "../avisar.js";
import { unico } from "../calculos.js";
import { useState } from "react";
import { Ic } from "../icons.jsx";
import { fmt, sumarDias, saldoCredito, estaCancelado, fichaDeProveedor, nombreDelProveedor } from "../calculos";
import { today, estiloCancelado, SelloCancelado, EtiquetaVencimiento } from "../piezas.jsx";
import { EntregasContraAdelanto } from "../partes/cobros.jsx";

/* ──── Gestión de deudas: créditos con proveedores y pagos ──── */
function GestionDeudas({ data, add, upd, del, cancelar, reactivar, session, onClose }) {
  const [showForm, setShowForm] = useState(false);
  const [detalle, setDetalle] = useState(null);
  const F0 = { concepto: "", proveedorId: "", proveedor: "", monto: "", fecha: today(), vencimiento: "", condiciones: "", enDinero: false };
  const [form, setForm] = useState(F0);
  const [abono, setAbono] = useState({ id: null, monto: "" });

  const crearCredito = () => {
    if (!form.concepto || !form.monto) { avisar("Falta concepto o monto"); return; }
    if (!form.fecha) { avisar("Falta qué día fue."); return; }
    // El proveedor es la ficha de Proveedores. Un nombre nuevo crea su ficha (sin datos inventados); uno que ya existe usa esa.
    let ficha = (data.proveedores || []).find(p => p.id === form.proveedorId) || fichaDeProveedor(form.proveedor, data.proveedores);
    if (!ficha && String(form.proveedor || "").trim()) { ficha = { id: `pv${unico()}`, nombre: String(form.proveedor).trim().replace(/\s+/g, " ") }; add("proveedores", ficha); }
    add("creditos", {
      id: `cr${unico()}`, concepto: form.concepto, proveedorId: ficha?.id || "", proveedor: ficha?.nombre || "",
      monto: parseFloat(form.monto) || 0, fecha: form.fecha, estado: "activo", abonos: [],
      vencimiento: form.vencimiento || "", condiciones: form.condiciones || "",
      ...(form.enDinero ? { formaPago: "dinero" } : {}),   // lo dieron en dinero: ese día entró (el flujo lo cuenta)
      registradoPor: { rol: session.role, id: session.id, nombre: session.nombre },
    });
    setForm(F0); setShowForm(false);
  };

  const aplicarAbono = cr => {
    const m = parseFloat(abono.monto) || 0;
    if (m <= 0) { avisar("Indica el monto del abono"); return; }
    const nuevoAbono = { id: `ab${unico()}`, fecha: today(), tipo: "dinero", monto: m, registradoPor: { rol: session.role, id: session.id, nombre: session.nombre } };
    const nuevosAbonos = [...(cr.abonos || []), nuevoAbono];
    upd("creditos", { ...cr, abonos: nuevosAbonos, estado: saldoCredito({ ...cr, abonos: nuevosAbonos }).saldo <= 0 ? "pagado" : "activo" });
    setAbono({ id: null, monto: "" });
  };

  const creditos = [...(data.creditos || [])].sort((a, b) => (b.fecha || "").localeCompare(a.fecha || ""));

  if (detalle) {
    const cr = (data.creditos || []).find(c => c.id === detalle);
    if (!cr) { setDetalle(null); return null; }
    const sc = saldoCredito(cr);
    return (
      <div>
        <div className="top-bar">
          <button className="btn-ghost" onClick={() => setDetalle(null)}>‹</button>
          <h2>Crédito</h2>
        </div>
        <div className="section-pad">
          <div className="card">
            <div className="flex-b mb-2">
              <div className="font-syne font-bold" style={{ fontSize: 16 }}>{cr.concepto}</div>
              <span className={`badge badge-${cr.estado === "pagado" ? "green" : "gold"}`}>{cr.estado}</span>
            </div>
            <div className="confirm-row"><span className="cr-label">Proveedor</span><span className="cr-val">{nombreDelProveedor(cr, data.proveedores) || "—"}</span></div>
            <div className="confirm-row"><span className="cr-label">Monto original</span><span className="cr-val">{fmt(cr.monto)}</span></div>
            <div className="confirm-row"><span className="cr-label">Abonado</span><span className="cr-val">{fmt(sc.abonado)}</span></div>
            <div className="confirm-row"><span className="cr-label">Saldo</span><span className="cr-val" style={{ color: "var(--red)" }}>{fmt(sc.saldo)}</span></div>
            <div className="confirm-row"><span className="cr-label">Vencimiento</span><span className="cr-val">{cr.vencimiento || "no se capturó"}</span></div>
            {cr.condiciones && <div className="confirm-row"><span className="cr-label">Condiciones</span><span className="cr-val">{cr.condiciones}</span></div>}
            <EtiquetaVencimiento credito={cr} saldo={sc.saldo} />
            <SelloCancelado registro={cr} seccion="creditos" reactivar={reactivar} />
          </div>
          {cr.estado === "activo" && (
            <div className="card ab">
              <div className="card-title">Registrar abono</div>
              <div className="inp-row">
                <input type="number" className="inp" placeholder="Monto del abono" value={abono.id === cr.id ? abono.monto : ""} onChange={e => setAbono({ id: cr.id, monto: e.target.value })} />
                <button className="btn btn-accent btn-sm" style={{ flex: "0 0 auto" }} onClick={() => aplicarAbono(cr)}>✓ Abonar</button>
              </div>
            </div>
          )}
          <div className="card">
            <div className="card-title">Historial de abonos</div>
            {(cr.abonos || []).length === 0 && <div className="text-muted text-sm">Sin abonos todavía</div>}
            {(cr.abonos || []).map(ab => (
              <div key={ab.id} className="list-item">
                <div className="li-icon"><Ic e="💵" /></div>
                <div className="li-body"><div className="li-title" style={estiloCancelado(ab)}>{fmt(ab.monto)}</div><div className="li-sub" style={estiloCancelado(ab)}>{ab.fecha}</div>
                  {estaCancelado(ab) && <div className="text-xs" style={{ color: "var(--red)" }}>Cancelado por {ab.canceladoPor}: {ab.motivoCancelacion}</div>}</div>
                {!estaCancelado(ab) && <button className="btn-ghost" aria-label={`Cancelar el abono de ${fmt(ab.monto)}`} style={{ padding: 2, fontSize: 13, color: "var(--red)" }}
                  onClick={() => cancelar("creditos", cr.id, `el abono de ${fmt(ab.monto)}`, { abonoId: ab.id })}><Ic e="❌" /></button>}
              </div>
            ))}
          </div>
          {!estaCancelado(cr)
            ? <button className="btn btn-danger" onClick={async () => { if (await cancelar("creditos", cr.id, `el crédito "${cr.concepto || "sin concepto"}" de ${fmt(cr.monto)}`)) setDetalle(null); }}>Cancelar crédito</button>
            : <button className="btn btn-outline" onClick={() => reactivar("creditos", cr.id)}>Reactivar crédito</button>}
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="top-bar">
        <button className="btn-ghost" onClick={onClose}>‹</button>
        <h2 style={{ flex: 1 }}>Deudas y créditos</h2>
        <button className="btn btn-accent btn-sm" onClick={() => setShowForm(v => !v)}>{showForm ? "✕" : "+ Crédito"}</button>
      </div>
      <div className="section-pad">
        {showForm && (
          <div className="card ab">
            <div className="card-title">Nuevo crédito con proveedor</div>
            <div className="form-group"><label className="form-label">Concepto</label><input className="inp" placeholder="Ej: Compra de fertilizante a crédito" value={form.concepto} onChange={e => setForm(f => ({ ...f, concepto: e.target.value }))} /></div>
            <div className="form-group"><label className="form-label" htmlFor="deu-prov">Proveedor</label>
              <select id="deu-prov" className="inp" value={form.proveedorId} onChange={e => setForm(f => ({ ...f, proveedorId: e.target.value, proveedor: "" }))}>
                <option value="">Otro (escribir el nombre)</option>
                {(data.proveedores || []).map(p => <option key={p.id} value={p.id}>{p.nombre}</option>)}
              </select>
              {!form.proveedorId && <input className="inp" aria-label="Nombre del proveedor" placeholder="Nombre del proveedor" style={{ marginTop: 6 }} value={form.proveedor} onChange={e => setForm(f => ({ ...f, proveedor: e.target.value }))} />}
              {!form.proveedorId && fichaDeProveedor(form.proveedor, data.proveedores) && <div className="text-xs text-muted">Ya está en Proveedores: se usa esa ficha.</div>}
            </div>
            <div className="form-group"><label className="form-label">Monto ($)</label><input type="number" className="inp" value={form.monto} onChange={e => setForm(f => ({ ...f, monto: e.target.value }))} /></div>
            <div className="form-group"><label className="form-label">Fecha</label><input type="date" className="inp" value={form.fecha} onChange={e => setForm(f => ({ ...f, fecha: e.target.value }))} /></div>
            {/* Sin vencimiento, el saldo es un número, no una deuda: nadie se
                entera de que venció hasta que el proveedor corta el crédito. */}
            <div className="form-group">
              <label className="form-label">¿Cuándo se pactó pagar? (vencimiento)</label>
              <div className="inp-row">
                <input type="date" className="inp" value={form.vencimiento} onChange={e => setForm(f => ({ ...f, vencimiento: e.target.value }))} />
                {[30, 60, 90].map(d => (
                  <button key={d} type="button" className="btn btn-outline btn-sm" style={{ flex: "0 0 auto" }}
                          onClick={() => setForm(f => ({ ...f, vencimiento: sumarDias(f.fecha || today(), d) }))}>{d} d</button>
                ))}
              </div>
              <div className="text-xs text-muted mt-2">Si no se pactó plazo, déjalo en blanco: aparecerá como "sin fecha de vencimiento".</div>
            </div>
            <label className="text-sm" style={{ display: "flex", gap: 6, alignItems: "center", minHeight: 40 }}><input type="checkbox" checked={form.enDinero} onChange={e => setForm(f => ({ ...f, enDinero: e.target.checked }))} /> Lo dieron en dinero (un préstamo o un adelanto): ese día entró al rancho</label>
            <div className="form-group"><label className="form-label">Condiciones (opcional)</label><input className="inp" placeholder="Ej: 3 pagos, contra entrega de cosecha" value={form.condiciones} onChange={e => setForm(f => ({ ...f, condiciones: e.target.value }))} /></div>
            <button className="btn btn-accent" onClick={crearCredito}>Guardar crédito</button>
          </div>
        )}
        {!showForm && <EntregasContraAdelanto data={data} upd={upd} session={session} onCapturar={(e) => { const ficha = fichaDeProveedor(e.cliente, data.proveedores); setForm({ ...F0, concepto: `Adelanto de ${e.cliente || "un cliente"} por su cosecha`, proveedorId: ficha?.id || "", proveedor: ficha ? "" : e.cliente, fecha: "", condiciones: "Se le paga con cosecha", enDinero: true }); setShowForm(true); }} />}
        <div className="text-xs text-muted mb-3" style={{ paddingLeft: 4 }}>Créditos con proveedores. Toca uno para registrar abonos o ver su saldo.</div>
        {creditos.length === 0 && <div className="text-muted text-sm" style={{ textAlign: "center", padding: "32px 0" }}>Sin créditos registrados</div>}
        {creditos.map(cr => {
          const sc = saldoCredito(cr);
          return (
            <div key={cr.id} className="card" style={{ cursor: "pointer" }} onClick={() => setDetalle(cr.id)}>
              <div className="flex-b mb-1">
                <div className="font-bold" style={estiloCancelado(cr)}>{cr.concepto}</div>
                <span className={`badge badge-${estaCancelado(cr) ? "red" : cr.estado === "pagado" ? "green" : "gold"}`}>{estaCancelado(cr) ? "cancelado" : cr.estado}</span>
              </div>
              <div className="text-sm text-muted" style={estiloCancelado(cr)}>{nombreDelProveedor(cr, data.proveedores) || "—"} · {cr.fecha}</div>
              <EtiquetaVencimiento credito={cr} saldo={sc.saldo} />
              <SelloCancelado registro={cr} seccion="creditos" reactivar={reactivar} />
              <div className="flex-b mt-2">
                <span className="text-xs text-muted">{sc.saldo < 0 ? "Se le entregó de más: falta cobrárselo" : "Saldo por pagar"}</span>
                <span className="font-bold" style={{ color: sc.saldo > 0 ? "var(--red)" : "var(--safe)" }}>{fmt(Math.abs(sc.saldo))}</span>
              </div>
              <div className="progress mt-1"><div className="progress-fill green" style={{ width: `${cr.monto > 0 ? (sc.abonado / cr.monto) * 100 : 0}%` }} /></div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default GestionDeudas;

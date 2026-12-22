// La pantalla «AdminProveedores» y lo que sólo ella usa. Salió de App.jsx TAL CUAL (etapa 3 de docs/PARTIR-APP.md): se baja hasta
// que se abre (src/perezosa.jsx). Lo que comparte con otras pantallas lo trae de ../piezas.jsx.
import { avisar } from "../avisar.js";
import { unico } from "../calculos.js";
import { useState } from "react";
import { Ic } from "../icons.jsx";
import { fmt, fmtN, sumarDinero, sumarDias, saldoCredito, cubetaVencimiento, CUBETAS_VENCIMIENTO, estaCancelado, vivos, esDelProveedor } from "../calculos";
import { rotuloDeParcela, enUso } from "../facilidad.js";
import { today, estiloCancelado, SelloCancelado, COLOR_CUBETA, EtiquetaVencimiento, revisaFicha, EditorRegistro } from "../piezas.jsx";

// Banda de antigüedad de lo que debemos: por vencer / 1-30 / 31-60 / 61-90 / +90.
function BandaVencimientos({ porVencimiento }) {
  if (!porVencimiento || porVencimiento.length === 0) return null;
  return (
    <div className="card" style={{ padding: 12, marginBottom: 10 }}>
      <div className="card-title" style={{ marginBottom: 8 }}>Lo que debemos, por antigüedad</div>
      {porVencimiento.map(({ cubeta, monto }) => (
        <div key={cubeta} className="flex-b text-sm" style={{ marginBottom: 3 }}>
          <span style={{ color: COLOR_CUBETA[cubeta] }}>
            {cubeta === "por vencer" ? "Por vencer" : cubeta === "sin fecha" ? "Sin fecha de vencimiento" : `Vencido ${cubeta} días`}
          </span>
          <span className="font-bold" style={{ color: COLOR_CUBETA[cubeta] }}>{fmt(monto)}</span>
        </div>
      ))}
      {porVencimiento.some(x => x.cubeta === "sin fecha") && (
        <div className="text-xs text-muted" style={{ marginTop: 6 }}>
          Lo que está "sin fecha" no está al corriente: es que no se sabe cuándo vence.
        </div>
      )}
    </div>
  );
}

/* ════════════ ADMIN — PROVEEDORES Y ACREEDORES ════════════ */
function AdminProveedores({ data, add, upd, del, cancelar, reactivar, onBack }) {
  const [tab, setTab] = useState("creditos");
  const [showProv, setShowProv] = useState(false);
  const [showCred, setShowCred] = useState(false);
  const [detalle, setDetalle] = useState(null); // crédito seleccionado
  const [editItem, setEditItem] = useState(null);
  const FP0 = { nombre: "", tipo: "proveedor", contacto: "", telefono: "", notas: "" };
  const [provForm, setProvForm] = useState(FP0);
  const FC0 = { proveedorId: "", concepto: "", monto: 0, formaPago: "dinero", cosechaComprometida: "", parcelaId: "", fecha: today(), vencimiento: "", condiciones: "" };
  const [credForm, setCredForm] = useState(FC0);

  const guardarProv = () => {
    if (!provForm.nombre) { avisar("Falta el nombre"); return; }
    add("proveedores", { ...provForm, id: `pv${unico()}` });
    setProvForm(FP0); setShowProv(false);
  };
  const guardarCred = () => {
    if (!credForm.proveedorId || !credForm.monto) { avisar("Falta proveedor o monto"); return; }
    add("creditos", { ...credForm, id: `cr${unico()}`, monto: parseFloat(credForm.monto) || 0, abonos: [], estado: "activo" });
    setCredForm(FC0); setShowCred(false);
  };

  // Detalle de un crédito con sus abonos
  if (detalle) {
    const cr = (data.creditos || []).find(c => c.id === detalle);
    if (!cr) { setDetalle(null); return null; }
    return <CreditoDetalle data={data} cr={cr} add={add} upd={upd} del={del} cancelar={cancelar} reactivar={reactivar} onClose={() => setDetalle(null)} />;
  }

  const proveedores = data.proveedores || [];
  const creditos = data.creditos || [];         // incluye los cancelados, para poder verlos
  const creditosVivos = vivos(creditos);        // los que sí cuentan en los totales
  const deudaTotal = sumarDinero(creditosVivos.map(cr => saldoCredito(cr).saldo));
  const deudaDinero = sumarDinero(creditosVivos.filter(c => c.formaPago === "dinero").map(cr => saldoCredito(cr).saldo));
  const deudaCosecha = sumarDinero(creditosVivos.filter(c => c.formaPago === "cosecha").map(cr => saldoCredito(cr).saldo));
  // Antigüedad de lo que DEBEMOS, por cubeta. Un saldo sin fecha de vencimiento
  // no es una deuda, es un número: cae en "sin fecha" y la pantalla lo dice así.
  const porVencimiento = CUBETAS_VENCIMIENTO.map(cubeta => ({
    cubeta,
    monto: sumarDinero(creditosVivos
      .filter(cr => saldoCredito(cr).saldo > 0 && cubetaVencimiento(cr) === cubeta)
      .map(cr => saldoCredito(cr).saldo)),
  })).filter(x => x.monto > 0);

  return (
    <div>
      <div className="top-bar">
        <button className="btn-ghost" onClick={onBack}>‹</button>
        <h2>Proveedores</h2>
        <button className="btn btn-accent btn-sm" onClick={() => { tab === "directorio" ? setShowProv(v => !v) : setShowCred(v => !v); }}>
          {(tab === "directorio" ? showProv : showCred) ? "✕" : "+"}
        </button>
      </div>
      <div className="tabs-pill">
        {[["creditos", "Créditos y deudas"], ["directorio", "Directorio"]].map(([v, lb]) => (
          <button key={v} className={`tab-pill${tab === v ? " active" : ""}`} onClick={() => { setTab(v); setShowProv(false); setShowCred(false); }}>{lb}</button>
        ))}
      </div>

      {tab === "directorio" && showProv && (
        <div className="section-pad">
          <div className="card ab">
            <div className="card-title">Nuevo proveedor / acreedor</div>
            <div className="form-group"><label className="form-label">Tipo</label>
              <div className="option-grid" style={{ marginBottom: 0 }}>
                {[["proveedor", "📦", "Proveedor", "Vende insumos/servicios"], ["acreedor", "🏦", "Acreedor", "Otorga créditos/préstamos"]].map(([v, ic, lb, sb]) => (
                  <div key={v} className={`option-card${provForm.tipo === v ? " active" : ""}`} onClick={() => setProvForm(f => ({ ...f, tipo: v }))}>
                    <span className="oc-icon"><Ic e={ic} /></span><span className="oc-label">{lb}</span><span className="oc-sub">{sb}</span>
                  </div>
                ))}
              </div>
            </div>
            {[["Nombre / Razón social", "nombre"], ["Contacto", "contacto"], ["Teléfono", "telefono"], ["Notas", "notas"]].map(([l, k]) => (
              <div key={k} className="form-group"><label className="form-label">{l}</label><input className="inp" value={provForm[k]} onChange={e => setProvForm(f => ({ ...f, [k]: e.target.value }))} /></div>
            ))}
            <button className="btn btn-accent" onClick={guardarProv}>Guardar</button>
          </div>
        </div>
      )}

      {tab === "creditos" && showCred && (
        <div className="section-pad">
          <div className="card ab">
            <div className="card-title">Registrar crédito / préstamo recibido</div>
            <div className="form-group"><label className="form-label">Proveedor / Acreedor</label>
              <select className="inp" value={credForm.proveedorId} onChange={e => setCredForm(f => ({ ...f, proveedorId: e.target.value }))}>
                <option value="">Seleccionar...</option>
                {proveedores.map(p => <option key={p.id} value={p.id}>{p.tipo === "acreedor" ? "" : ""} {p.nombre}</option>)}
              </select>
              {proveedores.length === 0 && <div className="text-xs text-muted mt-2">Primero registra un proveedor en la pestaña Directorio.</div>}
            </div>
            <div className="form-group"><label className="form-label">Concepto</label><input className="inp" placeholder="Ej: Crédito de avío, compra a crédito..." value={credForm.concepto} onChange={e => setCredForm(f => ({ ...f, concepto: e.target.value }))} /></div>
            <div className="form-group"><label className="form-label">Monto del crédito ($)</label><input type="number" className="inp" value={credForm.monto || ""} onChange={e => setCredForm(f => ({ ...f, monto: e.target.value }))} /></div>
            <div className="form-group"><label className="form-label">¿Cómo se pactó pagar?</label>
              <div className="option-grid" style={{ marginBottom: 0 }}>
                {[["dinero", "💵", "Con dinero", "Pago en efectivo"], ["cosecha", "🌾", "Con cosecha", "Pago en especie"]].map(([v, ic, lb, sb]) => (
                  <div key={v} className={`option-card${credForm.formaPago === v ? " active" : ""}`} onClick={() => setCredForm(f => ({ ...f, formaPago: v }))}>
                    <span className="oc-icon"><Ic e={ic} /></span><span className="oc-label">{lb}</span><span className="oc-sub">{sb}</span>
                  </div>
                ))}
              </div>
            </div>
            {credForm.formaPago === "cosecha" && (
              <>
                <div className="form-group"><label className="form-label">Cosecha comprometida</label><input className="inp" placeholder="Ej: Maíz, 20 toneladas" value={credForm.cosechaComprometida} onChange={e => setCredForm(f => ({ ...f, cosechaComprometida: e.target.value }))} /></div>
                <div className="form-group"><label className="form-label">Parcela de origen (opcional)</label>
                  <select className="inp" value={credForm.parcelaId} onChange={e => setCredForm(f => ({ ...f, parcelaId: e.target.value }))}>
                    <option value="">Sin parcela específica</option>
                    {enUso(data.parcelas).map(p => <option key={p.id} value={p.id}>{rotuloDeParcela(p, data.ranchos)}</option>)}
                  </select>
                </div>
              </>
            )}
            <div className="form-group"><label className="form-label">Fecha</label><input type="date" className="inp" value={credForm.fecha} onChange={e => setCredForm(f => ({ ...f, fecha: e.target.value }))} /></div>
            {/* Sin fecha de vencimiento un saldo no es una deuda, es un número: el
                fertilizante a 90 días de marzo se descubre vencido cuando el
                proveedor corta el crédito a media aplicación. Se puede dejar en
                blanco —a veces de verdad no se pactó— y entonces la pantalla lo
                dice con esas palabras en vez de pintarlo de vigente. */}
            <div className="form-group">
              <label className="form-label">¿Cuándo se pactó pagar? (vencimiento)</label>
              <div className="inp-row">
                <input type="date" className="inp" value={credForm.vencimiento || ""} onChange={e => setCredForm(f => ({ ...f, vencimiento: e.target.value }))} />
                {[30, 60, 90].map(d => (
                  <button key={d} type="button" className="btn btn-outline btn-sm" style={{ flex: "0 0 auto" }}
                          onClick={() => setCredForm(f => ({ ...f, vencimiento: sumarDias(f.fecha || today(), d) }))}>{d} d</button>
                ))}
              </div>
              <div className="text-xs text-muted mt-2">Si no se pactó plazo, déjalo en blanco: va a aparecer como "sin fecha de vencimiento".</div>
            </div>
            <div className="form-group"><label className="form-label">Condiciones (opcional)</label><input className="inp" placeholder="Ej: 3 pagos, interés 2% mensual, contra entrega de cosecha" value={credForm.condiciones || ""} onChange={e => setCredForm(f => ({ ...f, condiciones: e.target.value }))} /></div>
            <button className="btn btn-accent" onClick={guardarCred}>Registrar crédito</button>
          </div>
        </div>
      )}

      <div className="section-pad">
        {tab === "creditos" && (
          <>
            <div className="stat-row">
              <div className="stat-card wide">
                <div className="stat-label">Deuda total pendiente</div>
                <div className="stat-val" style={{ fontSize: 26, color: deudaTotal > 0 ? "var(--gold)" : "var(--safe)" }}>{fmt(deudaTotal)}</div>
                <div className="stat-sub">Pagable en dinero: {fmt(deudaDinero)} · en cosecha: {fmt(deudaCosecha)}</div>
              </div>
            </div>
            <BandaVencimientos porVencimiento={porVencimiento} />
            {creditos.length === 0 && <div className="text-muted text-sm" style={{ textAlign: "center", padding: "32px 0" }}>Sin créditos registrados. Usa "+" para agregar uno.</div>}
            {[...creditos].sort((a, b) => b.fecha.localeCompare(a.fecha)).map(cr => {
              const prov = proveedores.find(p => esDelProveedor(cr, p));
              const { abonado, saldo } = saldoCredito(cr);
              return (
                <div key={cr.id} className="card" style={{ padding: 14, cursor: "pointer" }} onClick={() => setDetalle(cr.id)}>
                  <div className="flex-b mb-2">
                    <div style={{ flex: 1 }}>
                      <div className="font-bold text-sm" style={estiloCancelado(cr)}>{prov?.nombre || "—"}</div>
                      <div className="text-xs text-muted" style={estiloCancelado(cr)}>{cr.concepto} · {cr.fecha}</div>
                      <EtiquetaVencimiento credito={cr} saldo={saldo} />
                      <SelloCancelado registro={cr} seccion="creditos" reactivar={reactivar} />
                    </div>
                    <span className={`badge badge-${cr.formaPago === "cosecha" ? "blue" : "gold"}`}>{cr.formaPago === "cosecha" ? "Cosecha" : "Dinero"}</span>
                  </div>
                  <div className="flex-b text-sm" style={{ marginBottom: 3 }}><span className="text-muted">Monto del crédito</span><span>{fmt(cr.monto)}</span></div>
                  <div className="flex-b text-sm" style={{ marginBottom: 3 }}><span className="text-muted">Abonado</span><span style={{ color: "var(--safe)" }}>{fmt(abonado)}</span></div>
                  <div className="flex-b text-sm" style={{ marginBottom: 8 }}><span className="font-bold">Saldo pendiente</span><span className="font-bold" style={{ color: saldo > 0 ? "var(--red)" : "var(--safe)" }}>{fmt(saldo)}</span></div>
                  <div className="progress mb-2"><div className="progress-fill green" style={{ width: `${cr.monto ? (abonado / cr.monto) * 100 : 0}%` }} /></div>
                  {cr.cosechaComprometida && <div className="text-xs text-muted">Comprometido: {cr.cosechaComprometida}</div>}
                  <div className="text-xs text-accent" style={{ marginTop: 6, fontWeight: 700 }}>Ver detalle y registrar abonos ›</div>
                </div>
              );
            })}
          </>
        )}
        {tab === "directorio" && (
          <>
            {proveedores.length === 0 && <div className="text-muted text-sm" style={{ textAlign: "center", padding: "32px 0" }}>Sin proveedores. Usa "+" para agregar uno.</div>}
            {proveedores.map(p => {
              const creds = creditos.filter(c => esDelProveedor(c, p));
              const deuda = creds.reduce((s, c) => s + saldoCredito(c).saldo, 0);
              return (
                <div key={p.id} className="list-item">
                  <div className="li-icon"><Ic e={p.tipo === "acreedor" ? "🏦" : "📦"} /></div>
                  <div className="li-body">
                    <div className="li-title">{p.nombre}</div>
                    <div className="li-sub">{p.tipo} · {p.contacto || "—"}{p.telefono ? ` · ${p.telefono}` : ""}</div>
                    {p.notas && <div className="li-sub">{p.notas}</div>}
                  </div>
                  <div className="li-right" style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 2 }}>
                    <div className="li-val" style={{ color: deuda > 0 ? "var(--gold)" : "var(--muted)" }}>{fmt(deuda)}</div>
                    <div style={{ display: "flex", gap: 6 }}>
                      <button className="btn-ghost" style={{ padding: 2, fontSize: 13 }} onClick={() => setEditItem({ seccion: "proveedores", registro: p, titulo: p.nombre, campos: [["nombre", "Nombre / Razón social", "text"], ["tipo", "Tipo", "select", [{ v: "proveedor", l: "Proveedor" }, { v: "acreedor", l: "Acreedor" }]], ["contacto", "Contacto", "text"], ["telefono", "Teléfono", "text"], ["notas", "Notas", "textarea"]] })}><Ic e="✏️" /></button>
                      <button className="btn-ghost" style={{ padding: 2, fontSize: 13, color: "var(--red)" }} onClick={() => del("proveedores", p.id)}><Ic e="🗑" /></button>
                    </div>
                  </div>
                </div>
              );
            })}
          </>
        )}
      </div>
      {editItem && (
        <EditorRegistro
          seccion={editItem.seccion} registro={editItem.registro} titulo={editItem.titulo}
          campos={editItem.campos} upd={upd} del={del} onClose={() => setEditItem(null)} revisar={revisaFicha(data, editItem.seccion)}
        />
      )}
    </div>
  );
}

/* ──── Detalle de un crédito: abonos en dinero y en especie ──── */
function CreditoDetalle({ data, cr, add, upd, del, cancelar, reactivar, onClose }) {
  const [showAbono, setShowAbono] = useState(false);
  const [editCred, setEditCred] = useState(false);
  const FA0 = { tipo: "dinero", monto: 0, fecha: today(), nota: "", cultivo: "", cantidad: 0, unidad: "ton", parcelaId: cr.parcelaId || "" };
  const [abForm, setAbForm] = useState(FA0);
  const prov = (data.proveedores || []).find(p => p.id === cr.proveedorId);
  const { abonado, saldo } = saldoCredito(cr);

  const registrarAbono = () => {
    const monto = parseFloat(abForm.monto) || 0;
    if (monto <= 0) { avisar("El monto debe ser mayor a cero"); return; }
    const abonoId = `ab${unico()}`;
    const nuevoAbono = {
      id: abonoId, fecha: abForm.fecha, tipo: abForm.tipo, monto,
      nota: abForm.nota,
      ...(abForm.tipo === "especie" ? { cultivo: abForm.cultivo, cantidad: parseFloat(abForm.cantidad) || 0, unidad: abForm.unidad, parcelaId: abForm.parcelaId } : {}),
    };
    const nuevosAbonos = [...(cr.abonos || []), nuevoAbono];
    upd("creditos", { ...cr, abonos: nuevosAbonos, estado: saldoCredito({ ...cr, abonos: nuevosAbonos }).saldo <= 0 ? "pagado" : "activo" });

    // Un pago en especie cuenta como una venta: genera un ingreso registrado
    if (abForm.tipo === "especie") {
      const p = data.parcelas.find(x => x.id === abForm.parcelaId);
      add("ingresos", {
        id: `ing${unico()}`, fecha: abForm.fecha,
        concepto: `Pago en especie a ${prov?.nombre || "acreedor"} — ${abForm.cultivo || "cosecha"}`,
        categoria: "venta_cosecha", parcelaId: abForm.parcelaId || "", cultivo: p?.cultivo || abForm.cultivo,
        monto, cantidad: parseFloat(abForm.cantidad) || 0, unidad: abForm.unidad,
        cliente: prov?.nombre || "Acreedor", metodo: "especie", origenCredito: cr.id, abonoId,
      });
    }
    setAbForm(FA0); setShowAbono(false);
  };

  // Un abono es dinero: no se borra. Se cancela con su motivo y se queda en el historial, tachado.
  const cancelarAbono = ab => cancelar("creditos", cr.id, `el abono de ${fmt(ab.monto)}`, { abonoId: ab.id });

  return (
    <div>
      <div className="top-bar">
        <button className="btn-ghost" onClick={onClose}>‹</button>
        <h2>Detalle del crédito</h2>
      </div>
      <div className="section-pad">
        <div className="card">
          <div className="flex-b mb-2">
            <div className="font-syne font-bold" style={{ fontSize: 16 }}>{prov?.nombre || "—"}</div>
            <span className={`badge badge-${estaCancelado(cr) ? "red" : cr.estado === "pagado" ? "green" : "gold"}`}>{estaCancelado(cr) ? "Cancelado" : cr.estado === "pagado" ? "✓ Pagado" : "Activo"}</span>
          </div>
          <div className="text-sm text-muted mb-3" style={estiloCancelado(cr)}>{cr.concepto}</div>
          <EtiquetaVencimiento credito={cr} saldo={saldo} />
          {cr.condiciones && <div className="text-xs text-muted mb-2">Condiciones: {cr.condiciones}</div>}
          <SelloCancelado registro={cr} seccion="creditos" reactivar={reactivar} />
          <div className="flex-b text-sm" style={{ marginBottom: 3 }}><span className="text-muted">Monto del crédito</span><span className="font-bold">{fmt(cr.monto)}</span></div>
          <div className="flex-b text-sm" style={{ marginBottom: 3 }}><span className="text-muted">Total abonado</span><span style={{ color: "var(--safe)" }}>{fmt(abonado)}</span></div>
          <div className="flex-b text-sm" style={{ marginBottom: 8 }}><span className="font-bold">Saldo pendiente</span><span className="font-bold" style={{ fontSize: 16, color: saldo > 0 ? "var(--red)" : "var(--safe)" }}>{fmt(saldo)}</span></div>
          <div className="progress"><div className="progress-fill green" style={{ width: `${cr.monto ? (abonado / cr.monto) * 100 : 0}%` }} /></div>
          {cr.formaPago === "cosecha" && <div className="text-xs text-muted mt-2">🌾 Pactado pagar con: {cr.cosechaComprometida || "cosecha"}</div>}
        </div>

        {cr.estado !== "pagado" && (
          showAbono ? (
            <div className="card ab">
              <div className="card-title">Registrar abono</div>
              <div className="form-group"><label className="form-label">Tipo de pago</label>
                <div className="option-grid" style={{ marginBottom: 0 }}>
                  {[["dinero", "💵", "En dinero", "Efectivo o transferencia"], ["especie", "🌾", "En especie", "Pago con cosecha"]].map(([v, ic, lb, sb]) => (
                    <div key={v} className={`option-card${abForm.tipo === v ? " active" : ""}`} onClick={() => setAbForm(f => ({ ...f, tipo: v }))}>
                      <span className="oc-icon"><Ic e={ic} /></span><span className="oc-label">{lb}</span><span className="oc-sub">{sb}</span>
                    </div>
                  ))}
                </div>
              </div>
              {abForm.tipo === "especie" && (
                <>
                  <div className="alert alert-blue mb-3"><span className="alert-icon"><Ic e="ℹ️" /></span><div className="alert-body"><div className="alert-desc">El pago en especie se registra también como una venta de cosecha en los ingresos del rancho.</div></div></div>
                  <div className="form-group"><label className="form-label">Cultivo entregado</label><input className="inp" placeholder="Ej: Maíz" value={abForm.cultivo} onChange={e => setAbForm(f => ({ ...f, cultivo: e.target.value }))} /></div>
                  <div className="inp-row">
                    <div className="form-group" style={{ flex: 1 }}><label className="form-label">Cantidad</label><input type="number" className="inp" value={abForm.cantidad || ""} onChange={e => setAbForm(f => ({ ...f, cantidad: e.target.value }))} /></div>
                    <div className="form-group" style={{ flex: "0 0 90px" }}><label className="form-label">Unidad</label><input className="inp" value={abForm.unidad} onChange={e => setAbForm(f => ({ ...f, unidad: e.target.value }))} /></div>
                  </div>
                  <div className="form-group"><label className="form-label">Parcela de origen</label>
                    <select className="inp" value={abForm.parcelaId} onChange={e => setAbForm(f => ({ ...f, parcelaId: e.target.value }))}>
                      <option value="">Sin parcela específica</option>
                      {enUso(data.parcelas).map(p => <option key={p.id} value={p.id}>{rotuloDeParcela(p, data.ranchos)}</option>)}
                    </select>
                  </div>
                </>
              )}
              <div className="form-group"><label className="form-label">Valor del abono ($)</label><input type="number" className="inp" value={abForm.monto || ""} onChange={e => setAbForm(f => ({ ...f, monto: e.target.value }))} /></div>
              <div className="form-group"><label className="form-label">Fecha</label><input type="date" className="inp" value={abForm.fecha} onChange={e => setAbForm(f => ({ ...f, fecha: e.target.value }))} /></div>
              <div className="form-group"><label className="form-label">Nota (opcional)</label><input className="inp" value={abForm.nota} onChange={e => setAbForm(f => ({ ...f, nota: e.target.value }))} /></div>
              <div className="gap-row">
                <button className="btn btn-outline" onClick={() => { setAbForm(FA0); setShowAbono(false); }}>Cancelar</button>
                <button className="btn btn-accent" onClick={registrarAbono}>Registrar abono</button>
              </div>
            </div>
          ) : (
            <button className="btn btn-accent mb-3" onClick={() => setShowAbono(true)}>+ Registrar abono</button>
          )
        )}

        <div className="card">
          <div className="card-title">Historial de abonos</div>
          {(cr.abonos || []).length === 0 && <div className="text-muted text-sm">Aún no hay abonos registrados</div>}
          {[...(cr.abonos || [])].sort((a, b) => b.fecha.localeCompare(a.fecha)).map(ab => (
            <div key={ab.id} className="list-item">
              <div className="li-icon" style={{ background: ab.tipo === "especie" ? "rgba(74,159,212,.12)" : "rgba(132,192,1,.12)" }}><Ic e={ab.tipo === "especie" ? "🌾" : "💵"} /></div>
              <div className="li-body">
                <div className="li-title" style={estiloCancelado(ab)}>{ab.tipo === "especie" ? `Pago en especie${ab.cultivo ? ": " + ab.cultivo : ""}` : ab.tipo === "cosecha" ? "Abono con cosecha" : "Abono en dinero"}</div>
                <div className="li-sub" style={estiloCancelado(ab)}>{ab.fecha}{ab.tipo === "especie" && ab.cantidad ? ` · ${fmtN(ab.cantidad)} ${ab.unidad}` : ""}{ab.nota ? ` · ${ab.nota}` : ""}</div>
                {estaCancelado(ab) && <div className="text-xs" style={{ color: "var(--red)" }}>Cancelado por {ab.canceladoPor}: {ab.motivoCancelacion}</div>}
              </div>
              <div className="li-right">
                <div className="li-val" style={{ color: "var(--safe)", ...estiloCancelado(ab) }}>{fmt(ab.monto)}</div>
                {!estaCancelado(ab) && <button className="btn-ghost" aria-label={`Cancelar el abono de ${fmt(ab.monto)}`} style={{ padding: 2, fontSize: 13, color: "var(--red)" }} onClick={() => cancelarAbono(ab)}><Ic e="❌" /></button>}
              </div>
            </div>
          ))}
        </div>
        <button className="btn btn-outline mb-2" onClick={() => setEditCred(true)}><Ic e="✏️" /> Editar datos del crédito</button>
        {/* El crédito NO se borra: se cancela. Su historial de abonos es la prueba
            de lo que ya se pagó; sin él, un proveedor puede cobrar dos veces. */}
        {!estaCancelado(cr)
          ? <button className="btn btn-danger" onClick={async () => { if (await cancelar("creditos", cr.id, `el crédito "${cr.concepto || "sin concepto"}" de ${fmt(cr.monto)}`)) onClose(); }}>Cancelar crédito</button>
          : <button className="btn btn-outline" onClick={() => reactivar("creditos", cr.id)}>Reactivar crédito</button>}
      </div>
      {editCred && (
        <EditorRegistro
          seccion="creditos" registro={cr} titulo={cr.concepto || "Crédito"} upd={upd}
          campos={[
            ["concepto", "Concepto", "text"],
            ["monto", "Monto del crédito", "number"],
            ["fecha", "Fecha", "date"],
            ["vencimiento", "Vencimiento (cuándo se pactó pagar)", "date"],
            ["condiciones", "Condiciones", "text"],
            ["estado", "Estado", "select", [{ v: "activo", l: "Activo" }, { v: "pagado", l: "Pagado" }]],
          ]}
          onClose={() => setEditCred(false)}
        />
      )}
    </div>
  );
}

export default AdminProveedores;

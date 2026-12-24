// La pantalla «GestionDeudas» y lo que sólo ella usa. Salió de App.jsx TAL CUAL (etapa 3 de docs/PARTIR-APP.md): se baja hasta
// que se abre (src/perezosa.jsx). Lo que comparte con otras pantallas lo trae de ../piezas.jsx.
import { avisar } from "../avisar.js";
import { useState } from "react";
import { Ic } from "../icons.jsx";
import { fmt, fechaCorta, saldoCredito, estaCancelado, fichaDeProveedor, nombreDelProveedor } from "../calculos";
import { today, estiloCancelado, SelloCancelado, EtiquetaVencimiento } from "../piezas.jsx";
import { useVentasPorBascula } from "../partes/cobros.jsx";
import { abonarDeuda } from "../deudas.js";
import { EntregasContraAdelanto, FiadoSinDeuda, FormaDeDeuda, QueDieron, quienDeuda } from "../partes/deudas.jsx";

/* ──── Gestión de deudas: créditos con proveedores y pagos ──── */
function GestionDeudas({ data, add, upd, del, cancelar, reactivar, session, onClose }) {
  const [forma, setForma] = useState(null), [hecho, setHecho] = useState("");   // la forma de una deuda nueva, con lo que ya se sepa
  const [detalle, setDetalle] = useState(null);
  const [abono, setAbono] = useState({ id: null, monto: "" });
  const ventas = useVentasPorBascula(data);

  const aplicarAbono = cr => {
    const r = abonarDeuda(cr, { monto: abono.monto, fecha: today(), quien: quienDeuda(session) });
    if (!r.ok) { avisar("Indica el monto del abono"); return; }
    upd("creditos", r.credito); setAbono({ id: null, monto: "" });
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
            <div className="confirm-row"><span className="cr-label">Vencimiento</span><span className="cr-val">{cr.vencimiento ? fechaCorta(cr.vencimiento) : cr.formaPago === "cosecha" ? "se paga con cosecha" : "no se capturó"}</span></div>
            {cr.condiciones && <div className="confirm-row"><span className="cr-label">Condiciones</span><span className="cr-val">{cr.condiciones}</span></div>}
            <QueDieron cr={cr} data={data} />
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
                <div className="li-icon"><Ic e={ab.tipo === "cosecha" ? "🌾" : "💵"} /></div>
                <div className="li-body"><div className="li-title" style={estiloCancelado(ab)}>{fmt(ab.monto)}</div><div className="li-sub" style={estiloCancelado(ab)}>{fechaCorta(ab.fecha)}{ab.nota ? ` · ${ab.nota}` : ab.tipo === "cosecha" ? " · en cosecha" : ""}</div>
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
        <button className="btn btn-accent btn-sm" aria-label={forma ? "Cerrar" : "Nueva deuda"} onClick={() => { setHecho(""); setForma(forma ? null : {}); }}>{forma ? "✕" : "+ Deuda"}</button>
      </div>
      <div className="section-pad">
        {hecho && !forma && <div className="card" role="status" style={{ borderColor: "var(--green)" }}><div className="text-sm">{hecho}</div></div>}
        {forma && <FormaDeDeuda data={data} add={add} upd={upd} session={session} inicial={forma} onHecho={(t) => { setHecho(t); setForma(null); window.scrollTo(0, 0); }} />}
        {!forma && <FiadoSinDeuda data={data} onCapturar={(x) => { setHecho(""); setForma(x); }} />}
        {!forma && <EntregasContraAdelanto data={data} upd={upd} session={session} ventas={ventas} avisar={avisar} onCapturar={(e) => { const ficha = fichaDeProveedor(e.cliente, data.proveedores); setHecho(""); setForma({ concepto: `Adelanto de ${e.cliente || "un cliente"} por su cosecha`, proveedorId: ficha?.id || "", proveedor: ficha ? "" : e.cliente, fecha: "", condiciones: "Se le paga con cosecha", recibido: "dinero", formaPago: "cosecha" }); }} />}
        <div className="text-xs text-muted mb-3" style={{ paddingLeft: 4 }}>Lo que se debe: préstamos, adelantos y lo que se compró fiado. Toca una para registrar abonos o ver su saldo.</div>
        {creditos.length === 0 && <div className="text-muted text-sm" style={{ textAlign: "center", padding: "32px 0" }}>Sin créditos registrados</div>}
        {creditos.map(cr => {
          const sc = saldoCredito(cr);
          return (
            <div key={cr.id} className="card" style={{ cursor: "pointer" }} onClick={() => setDetalle(cr.id)}>
              <div className="flex-b mb-1">
                <div className="font-bold" style={estiloCancelado(cr)}>{cr.concepto}</div>
                <span className={`badge badge-${estaCancelado(cr) ? "red" : cr.estado === "pagado" ? "green" : "gold"}`}>{estaCancelado(cr) ? "cancelado" : cr.estado}</span>
              </div>
              <div className="text-sm text-muted" style={estiloCancelado(cr)}>{nombreDelProveedor(cr, data.proveedores) || "—"} · {fechaCorta(cr.fecha)}</div>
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

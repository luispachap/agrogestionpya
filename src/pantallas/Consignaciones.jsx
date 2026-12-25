// La pantalla «Consignaciones» y lo que sólo ella usa. Salió de App.jsx TAL CUAL (etapa 3 de docs/PARTIR-APP.md): se baja hasta
// que se abre (src/perezosa.jsx). Lo que comparte con otras pantallas lo trae de ../piezas.jsx.
import { avisar } from "../avisar.js";
import { unico, fechaDicha, enPlural } from "../calculos.js";
import { useState } from "react";
import { Ic } from "../icons.jsx";
import { fmt, fmtN, saldoCredito, sumarDinero, vivos } from "../calculos";
import { today, labelCalibre, YMas } from "../piezas.jsx";
import { PorCobrarDeBascula } from "../partes/cobros.jsx";

/* ════════════ CAPA 3: CONSIGNACIONES / LIQUIDACIÓN ════════════ */
/* Los embarques a cliente salen como "pendiente". Cuando el cliente paga
   (después, a un precio que no se sabía al embarcar), se liquida: se registra
   cuánto pagó y cómo (transferencia o contra una deuda con ese cliente).
   Eso genera el ingreso real y, si es contra deuda, abona al crédito. */

function liquidarEmbarque(data, add, upd, { embarque, monto, fecha, forma, creditoId, nota, parcial, registradoPor }) {
  const m = parseFloat(monto) || 0;
  if (m <= 0) return;
  // Cada cobro es un hecho propio: su identificador, su importe, su fecha, quién lo capturó y cuándo, y a qué venta
  // (y a qué abono, si fue contra una deuda) dio lugar. El ingreso apunta de regreso al cobro.
  const ingresoId = `ing${unico()}`, abonoId = forma === "deuda" && creditoId ? `ab${unico()}` : "";
  const liq = {
    id: `liq${unico()}`, fecha: fecha || today(), monto: m, forma,
    creditoId: creditoId || "", nota: nota || "",
    registradoPor: registradoPor || null, capturado: new Date().toISOString(), ingresoId, ...(abonoId ? { abonoId } : {}),
  };
  // 1) Registrar la liquidación dentro del embarque. Si es pago PARCIAL,
  //    el embarque sigue pendiente (el cliente debe el resto); si no, queda cobrado.
  const totalLiquidado = sumarDinero(vivos(embarque.liquidaciones).map(l => Number(l.monto) || 0), m);
  upd("embarques", {
    ...embarque,
    liquidaciones: [...(embarque.liquidaciones || []), liq],
    estadoCobro: parcial ? "pendiente" : "cobrado",
    montoCobrado: totalLiquidado,
  });
  // 2) Generar el ingreso (venta real, ahora que se conoce el precio)
  add("ingresos", {
    id: ingresoId, fecha: liq.fecha, liquidacionId: liq.id, ...(registradoPor ? { registradoPor } : {}),
    concepto: `Liquidación embarque ${embarque.folio}${embarque.cliente ? " · " + embarque.cliente : ""}`,
    categoria: "venta_cosecha", cultivo: embarque.cultivo || "",
    monto: m, cantidad: embarque.totalNeto || 0, unidad: "kg",
    cliente: embarque.cliente || "", metodo: forma === "deuda" ? "contra deuda" : "transferencia",
    cosechaCantidad: 0, embarqueId: embarque.id,
  });
  // 3) Si fue contra deuda, abonar al crédito
  if (forma === "deuda" && creditoId) {
    const cr = (data.creditos || []).find(c => c.id === creditoId);
    if (cr) {
      const nuevosAbonos = [...(cr.abonos || []), {
        id: abonoId, fecha: liq.fecha, tipo: "cosecha", monto: m,
        nota: `Embarque ${embarque.folio}`, embarqueId: embarque.id, liquidacionId: liq.id,
      }];
      upd("creditos", {
        ...cr,
        abonos: nuevosAbonos,
        // Si con este abono la deuda queda saldada, se marca pagada (igual que en Deudas)
        estado: saldoCredito({ ...cr, abonos: nuevosAbonos }).saldo <= 0 ? "pagado" : "activo",
      });
    }
  }
}

function Consignaciones({ data, add, upd, session, onClose }) {
  const [liquidando, setLiquidando] = useState(null); // embarque en proceso de liquidar
  const LIQ0 = { monto: "", fecha: today(), forma: "transferencia", creditoId: "", nota: "", parcial: false };
  const [liq, setLiq] = useState(LIQ0);

  const embarques = (data.embarques || []).filter(e => e.tipo === "cliente");
  const pendientes = embarques.filter(e => e.estadoCobro === "pendiente");
  const cobrados = embarques.filter(e => e.estadoCobro === "cobrado");
  // Créditos activos (deudas con proveedores/clientes) para abonar
  const creditosActivos = vivos(data.creditos).filter(c => c.estado !== "pagado");

  const hacerLiquidacion = (emb) => {
    if ((parseFloat(liq.monto) || 0) <= 0) { avisar("Captura el monto que pagó el cliente"); return; }
    if (liq.forma === "deuda" && !liq.creditoId) { avisar("Elige a qué deuda se abona"); return; }
    liquidarEmbarque(data, add, upd, {
      embarque: emb, ...liq,
      registradoPor: { rol: session.role, id: session.id, nombre: session.nombre },
    });
    setLiquidando(null); setLiq(LIQ0);
  };

  return (
    <div>
      <div className="top-bar">
        <button className="btn-ghost" onClick={onClose}>‹</button>
        <h2>Por cobrar</h2>
      </div>
      <div className="section-pad">
        <div className="text-xs text-muted mb-3" style={{ paddingLeft: 4 }}>
          Embarques a cliente pendientes de cobro. Cuando el cliente pague, liquida aquí para registrar la venta.
        </div>

        <PorCobrarDeBascula data={data} add={add} />
        <div className="card" style={{ background: "rgba(245,166,35,.08)", border: "1px solid rgba(245,166,35,.25)" }}>
          <div className="flex-b"><span className="font-bold">Pendientes de cobro</span>
            <span className="font-bold" style={{ color: "var(--gold)" }}>{pendientes.length} embarques</span>
          </div>
        </div>

        {pendientes.length === 0 && (
          <div className="text-muted text-sm" style={{ textAlign: "center", padding: "24px 0" }}>
            No hay embarques pendientes de cobro.
          </div>
        )}

        {pendientes.map(emb => (
          <div key={emb.id} className="card">
            <div className="flex-b">
              <div>
                <div className="font-bold">{emb.folio}</div>
                <div className="text-xs text-muted">{fechaDicha(emb.fecha)} · {emb.cliente || "Sin cliente"} · {emb.destino || "—"}</div>
              </div>
              <div style={{ textAlign: "right" }}>
                <div className="font-bold text-accent">{fmtN(emb.totalNeto)} kg</div>
                <div className="text-xs text-muted">{fmtN(emb.totalCajas)} cajas</div>
              </div>
            </div>
            {/* Resumen por calibre */}
            <div className="text-xs text-muted mt-1">
              {(emb.porCalibre || []).map(c => `${labelCalibre(c.calibre)}: ${fmtN(c.neto)} kg`).join(" · ")}
            </div>
            {vivos(emb.liquidaciones).length > 0 && (
              <div className="text-xs mt-1" style={{ color: "var(--gold)" }}>
                💵 Lleva cobrado {fmt(emb.montoCobrado || 0)} en {enPlural(`${vivos(emb.liquidaciones).length} pago(s) [parcial|parciales]`)}
              </div>
            )}
            {liquidando === emb.id ? (
              <div className="card" style={{ background: "rgba(228,178,63,.06)", margin: "10px 0 0" }}>
                <div className="text-sm font-bold mb-2">Registrar pago del cliente</div>
                <div className="form-group"><label className="form-label">Monto que pagó (MXN)</label><input type="number" className="inp" placeholder="0" value={liq.monto} onChange={e => setLiq(s => ({ ...s, monto: e.target.value }))} /></div>
                <div className="form-group"><label className="form-label">Fecha del pago</label><input type="date" className="inp" value={liq.fecha} onChange={e => setLiq(s => ({ ...s, fecha: e.target.value }))} /></div>
                <div className="form-group"><label className="form-label">¿Cómo pagó?</label>
                  <select className="inp" value={liq.forma} onChange={e => setLiq(s => ({ ...s, forma: e.target.value }))}>
                    <option value="transferencia">Transferencia / dinero</option>
                    <option value="deuda">A cuenta de una deuda que tenemos con él</option>
                  </select>
                </div>
                {liq.forma === "deuda" && (
                  <div className="form-group"><label className="form-label">¿A qué deuda se abona?</label>
                    <select className="inp" value={liq.creditoId} onChange={e => setLiq(s => ({ ...s, creditoId: e.target.value }))}>
                      <option value="">Elegir deuda…</option>
                      {creditosActivos.map(cr => {
                        const { saldo } = saldoCredito(cr);
                        return <option key={cr.id} value={cr.id}>{cr.concepto} (saldo {fmt(saldo)})</option>;
                      })}
                    </select>
                  </div>
                )}
                <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, cursor: "pointer", marginBottom: 10 }}>
                  <input type="checkbox" checked={liq.parcial} onChange={e => setLiq(s => ({ ...s, parcial: e.target.checked }))} />
                  Es pago parcial (el embarque sigue pendiente por el resto)
                </label>
                <div className="form-group"><label className="form-label">Nota</label><input className="inp" placeholder="Opcional" value={liq.nota} onChange={e => setLiq(s => ({ ...s, nota: e.target.value }))} /></div>
                <div className="gap-row">
                  <button className="btn btn-outline btn-sm" onClick={() => { setLiquidando(null); setLiq(LIQ0); }}>Cancelar</button>
                  <button className="btn btn-accent btn-sm" onClick={() => hacerLiquidacion(emb)}>Registrar pago</button>
                </div>
              </div>
            ) : (
              <button className="btn btn-accent btn-sm mt-2" style={{ width: "100%" }} onClick={() => { setLiquidando(emb.id); setLiq(LIQ0); }}><Ic e="💰" /> Liquidar (registrar pago)</button>
            )}
          </div>
        ))}

        {cobrados.length > 0 && (
          <div className="card">
            <div className="card-title">Ya cobrados ({cobrados.length})</div>
            {cobrados.slice().reverse().slice(0, 10).map(emb => (
              <div key={emb.id} className="list-item">
                <div className="li-icon"><Ic e="✅" /></div>
                <div className="li-body"><div className="li-title">{emb.folio} · {emb.cliente || "—"}</div><div className="li-sub">{fmtN(emb.totalNeto)} kg · cobrado {fmt(emb.montoCobrado || 0)}</div></div>
              </div>
            ))}<YMas n={cobrados.length} de={10} />
          </div>
        )}
      </div>
    </div>
  );
}

export default Consignaciones;

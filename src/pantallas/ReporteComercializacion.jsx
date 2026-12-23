import { fmt, fmtN } from "../calculos";
import { labelCalibre } from "../piezas.jsx";

/* ════════════ REPORTE DE COMERCIALIZACIÓN ════════════ */
/* Qué se ha embarcado, a quién, a qué precio real por kg (solo de lo ya
   cobrado, porque en consignación el precio se conoce hasta liquidar), y
   cuánto sigue en la calle. */
export default function ReporteComercializacion({ data, onClose }) {
  const embs = (data.embarques || []).filter(e => e.tipo === "cliente");
  const cobrados = embs.filter(e => e.estadoCobro === "cobrado");
  const pendientes = embs.filter(e => e.estadoCobro === "pendiente");

  const kgTotal = embs.reduce((s, e) => s + (e.totalNeto || 0), 0);
  const cobradoTotal = embs.reduce((s, e) => s + (e.montoCobrado || 0), 0);
  const kgCerrados = cobrados.reduce((s, e) => s + (e.totalNeto || 0), 0);
  const montoCerrado = cobrados.reduce((s, e) => s + (e.montoCobrado || 0), 0);
  const precioProm = kgCerrados > 0 ? montoCerrado / kgCerrados : 0;
  const kgPend = pendientes.reduce((s, e) => s + (e.totalNeto || 0), 0);

  // Por cliente
  const porCliente = {};
  embs.forEach(e => {
    const k = e.cliente || "Sin nombre";
    if (!porCliente[k]) porCliente[k] = { cliente: k, n: 0, kg: 0, cobrado: 0, kgCerrados: 0, montoCerrado: 0, pend: 0 };
    const c = porCliente[k];
    c.n++; c.kg += e.totalNeto || 0; c.cobrado += e.montoCobrado || 0;
    if (e.estadoCobro === "cobrado") { c.kgCerrados += e.totalNeto || 0; c.montoCerrado += e.montoCobrado || 0; }
    if (e.estadoCobro === "pendiente") c.pend++;
  });

  // Por calibre (kg embarcados)
  const porCal = {};
  embs.forEach(e => (e.porCalibre || []).forEach(c => {
    const k = c.calibre || "Otro";
    if (!porCal[k]) porCal[k] = { calibre: k, kg: 0, cajas: 0 };
    porCal[k].kg += c.neto || 0; porCal[k].cajas += c.cajas || 0;
  }));
  const cals = Object.values(porCal).sort((a, b) => String(a.calibre).localeCompare(String(b.calibre), undefined, { numeric: true }));
  const maxKgCal = Math.max(1, ...cals.map(c => c.kg));

  return (
    <div>
      <div className="top-bar">
        <button className="btn-ghost" onClick={onClose}>‹</button>
        <h2>Clientes y precios</h2>
      </div>
      <div className="section-pad">
        {embs.length === 0 && (
          <div className="text-muted text-sm" style={{ textAlign: "center", padding: "32px 0" }}>
            Aún no hay embarques a cliente. Este reporte se llena solo conforme embarques y liquides.
          </div>
        )}
        {embs.length > 0 && <>
          <div className="card" style={{ background: "rgba(228,178,63,.08)", border: "1px solid rgba(228,178,63,.25)" }}>
            <div className="flex-b" style={{ marginBottom: 5 }}><span className="text-sm text-muted">Embarcado a clientes</span><span className="font-bold">{fmtN(kgTotal)} kg · {embs.length} embarques</span></div>
            <div className="flex-b" style={{ marginBottom: 5 }}><span className="text-sm text-muted">Cobrado (incluye parciales)</span><span className="font-bold">{fmt(cobradoTotal)}</span></div>
            <div className="flex-b" style={{ marginBottom: 5 }}><span className="text-sm text-muted">Precio promedio (de lo cerrado)</span><span className="font-bold text-accent">{precioProm > 0 ? `${fmt(precioProm)} / kg` : "—"}</span></div>
            <div className="flex-b"><span className="text-sm text-muted">En la calle (pendiente)</span><span className="font-bold" style={{ color: pendientes.length ? "var(--gold)" : "var(--text)" }}>{pendientes.length} emb. · {fmtN(kgPend)} kg</span></div>
          </div>

          <div className="card">
            <div className="card-title">Por cliente</div>
            {Object.values(porCliente).sort((a, b) => b.kg - a.kg).map(c => (
              <div key={c.cliente} style={{ padding: "8px 0", borderBottom: "1px solid var(--border)" }}>
                <div className="flex-b">
                  <div className="font-bold text-sm">{c.cliente}</div>
                  <div className="text-sm">{fmtN(c.kg)} kg · {c.n} emb.</div>
                </div>
                <div className="flex-b text-xs text-muted" style={{ marginTop: 3 }}>
                  <span>Cobrado: {fmt(c.cobrado)}{c.pend > 0 ? <span style={{ color: "var(--gold)" }}> · {c.pend} pendiente{c.pend > 1 ? "s" : ""}</span> : null}</span>
                  <span>{c.kgCerrados > 0 ? `${fmt(c.montoCerrado / c.kgCerrados)} / kg` : "precio por cerrar"}</span>
                </div>
              </div>
            ))}
          </div>

          {cals.length > 0 && (
            <div className="card">
              <div className="card-title">Kg embarcados por calibre</div>
              {cals.map(c => (
                <div key={c.calibre} style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
                  <span className="text-xs" style={{ width: 46 }}>{labelCalibre(c.calibre)}</span>
                  <div style={{ flex: 1, background: "var(--border)", borderRadius: 6, height: 10 }}>
                    <div style={{ width: `${Math.round((c.kg / maxKgCal) * 100)}%`, background: "var(--accent)", height: 10, borderRadius: 6 }} />
                  </div>
                  <span className="text-xs" style={{ width: 74, textAlign: "right" }}>{fmtN(c.kg)} kg</span>
                </div>
              ))}
            </div>
          )}
        </>}
      </div>
    </div>
  );
}

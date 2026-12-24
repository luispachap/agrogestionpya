import { fmt, fmtN, sumarDinero, periodoCorto } from "../calculos";
import { labelCalibre } from "../piezas.jsx";
import { useVentasPorBascula } from "../partes/cobros.jsx";

/* ════════════ REPORTE DE COMERCIALIZACIÓN ════════════ */
/* Lo que se vendió por báscula (cualquier cultivo, con su precio desde que sale) y, del ajo embarcado,
   qué se ha embarcado, a quién, a qué precio real por kg (solo de lo ya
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

  // Lo vendido por báscula: por cliente y cultivo (23 dic: con el chile ya vendido, esta pantalla decía que no había nada).
  const ventas = useVentasPorBascula(data), porBascula = new Map();
  for (const v of ventas) { const s = v.salida, k = `${s.cliente || "Sin cliente"}|${s.cultivo || ""}`, x = porBascula.get(k) || { k, cliente: s.cliente || "Sin cliente", cultivo: s.cultivo || "", n: 0, kg: 0, venta: 0, kgConPrecio: 0, falta: 0, adelanto: 0, desde: s.fecha, hasta: s.fecha };
    x.n++; x.kg += Number(s.neto) || 0; x.falta = sumarDinero(x.falta, v.falta); if (s.fecha < x.desde) x.desde = s.fecha; if (s.fecha > x.hasta) x.hasta = s.fecha;
    if (v.venta != null) { x.venta = sumarDinero(x.venta, v.venta); x.kgConPrecio += v.kgConPrecio; if (v.contraAdelanto) x.adelanto = sumarDinero(x.adelanto, v.venta); }
    porBascula.set(k, x); }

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
        {porBascula.size > 0 && <div className="card" aria-label="Vendido por báscula">
          <div className="card-title">Vendido por báscula</div>
          {[...porBascula.values()].sort((a, b) => b.venta - a.venta || b.kg - a.kg).map(x => <div key={x.k} style={{ padding: "8px 0", borderBottom: "1px solid var(--border)" }}>
            <div className="flex-b"><div className="font-bold text-sm" style={{ minWidth: 0 }}>{x.cliente} · {x.cultivo}</div><div className="font-bold text-sm">{x.venta > 0 ? fmt(x.venta) : "sin precio"}</div></div>
            <div className="flex-b text-xs text-muted" style={{ marginTop: 3, gap: 10 }}><span>{fmtN(x.kg)} kg en {x.n} salida{x.n === 1 ? "" : "s"}, {periodoCorto(x.desde, x.hasta)}</span><span style={{ flex: "0 0 auto" }}>{x.kgConPrecio > 0 && x.venta > 0 ? `${fmt(Math.round(x.venta / x.kgConPrecio * 100) / 100)} / kg${x.kg - x.kgConPrecio > 0.5 ? ` · ${fmtN(Math.round(x.kg - x.kgConPrecio))} kg sin precio` : ""}` : ""}</span></div>
            {(x.falta > 0 || x.adelanto > 0) && <div className="text-xs" style={{ color: "var(--gold)", marginTop: 2 }}>{[x.falta > 0 ? `falta cobrar ${fmt(x.falta)}` : "", x.adelanto > 0 ? `${fmt(x.adelanto)} contra lo que ya había adelantado` : ""].filter(Boolean).join(" · ")}</div>}
          </div>)}
        </div>}
        {embs.length === 0 && (
          <div className="text-muted text-sm" style={{ textAlign: "center", padding: porBascula.size ? "12px 0" : "32px 0" }}>
            Aún no hay embarques de ajo a cliente. {porBascula.size ? "Se llenan aquí solos" : "Este reporte se llena solo"} conforme embarques y liquides.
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

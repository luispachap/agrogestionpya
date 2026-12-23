import { fmt, fmtN } from "../calculos";
import { reporteSiembra } from "../piezas.jsx";
import { Ic } from "../icons.jsx";

/* ════════════ CAPA 3: REPORTE COMPARATIVO DE VARIEDADES ════════════ */
/* Muestra, por cultivo, el costo y rendimiento de cada siembra/variedad,
   para poder compararlas. Usa reporteSiembra (que liga por siembraId). */
export default function ReporteVariedades({ data, onClose }) {
  const siembras = (data.siembras || []).filter(s => s.estado !== "cancelada");
  // Agrupar siembras por cultivo
  const porCultivo = {};
  siembras.forEach(s => {
    const k = s.cultivoNombre || "Sin cultivo";
    (porCultivo[k] = porCultivo[k] || []).push(s);
  });
  const cultivos = Object.keys(porCultivo).sort();

  const fmtRend = (rend) => {
    const e = Object.entries(rend || {});
    if (e.length === 0) return "—";
    return e.map(([u, v]) => `${fmtN(v)} ${u}`).join(", ");
  };

  return (
    <div>
      <div className="top-bar">
        {onClose && <button className="btn-ghost" onClick={onClose}>‹</button>}
        <h2>Variedades · costo y rendimiento</h2>
      </div>
      <div className="section-pad">
        <div className="text-xs text-muted mb-3" style={{ paddingLeft: 4 }}>
          Compara el costo y el rendimiento de cada variedad. Los datos salen de las actividades y cosechas ligadas a cada siembra.
        </div>

        {cultivos.length === 0 && (
          <div className="text-muted text-sm" style={{ textAlign: "center", padding: "32px 0" }}>
            No hay siembras registradas todavía.
          </div>
        )}

        {cultivos.map(cul => {
          const reps = porCultivo[cul].map(s => reporteSiembra(data, s.id)).filter(Boolean);
          // Ordenar por costo/ha para ver cuál variedad cuesta más por hectárea
          reps.sort((a, b) => b.porHa - a.porHa);
          return (
            <div key={cul} className="card">
              <div className="card-title">{cul}</div>
              {reps.map((r, i) => (
                <div key={i} className="list-item" style={{ flexDirection: "column", alignItems: "stretch", gap: 6, paddingTop: 10, paddingBottom: 10 }}>
                  <div className="flex-b" style={{ flexWrap: "wrap", gap: "2px 10px" }}>
                    <span className="font-bold"><Ic e="🧬" /> {r.variedad}</span>
                    <span className="text-sm text-muted">{r.parcela?.nombre || ""}</span>
                  </div>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 12, fontSize: 13 }}>
                    <span>Costo directo: <b>{fmt(r.total)}</b></span>
                    {r.costoRepartido > 0 && <span className="text-muted">(incluye {fmt(r.costoRepartido)} repartido)</span>}
                    <span>Rendimiento: <b>{fmtRend(r.rendimiento)}</b></span>
                    {r.superficie > 0 && <span>Costo/ha: <b>{fmt(r.porHa)}</b></span>}
                    {r.rendimientoPorHa > 0 && <span>Rend/ha: <b>{fmtN(r.rendimientoPorHa)}</b></span>}
                    {r.totalCosechado > 0 && r.total > 0 && <span>Costo/unidad: <b>{fmt(r.total / r.totalCosechado)}</b></span>}
                    {r.ingresoTotal > 0 && <span>Utilidad: <b style={{ color: r.utilidad >= 0 ? "var(--safe)" : "var(--red)" }}>{fmt(r.utilidad)}</b></span>}
                  </div>
                  {r.acts.length === 0 && <div className="text-xs text-muted">Sin actividades registradas aún</div>}
                </div>
              ))}
            </div>
          );
        })}
      </div>
    </div>
  );
}

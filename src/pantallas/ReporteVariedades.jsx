import { useMemo } from "react";
import { fmt, fmtN, juntar } from "../calculos";
import { nombreDeSiembra, today } from "../piezas.jsx";
import { fueraDelCalendario } from "../acomodoRaya.js";
import { reportesPorVariedad, siembrasPorCultivo } from "../porCiclo.js";
import { Ic } from "../icons.jsx";

/* ════════════ CAPA 3: REPORTE COMPARATIVO DE VARIEDADES ════════════ */
/* Muestra, por cultivo, el costo y rendimiento de cada siembra/variedad,
   para poder compararlas. Es la misma cuenta de cada ciclo (src/porCiclo.js). Cada renglón dice DE QUÉ CICLO es: la
   misma parcela sale una vez por ciclo, y sin decirlo parecía repetida (23 dic). El rendimiento cuenta también lo pesado en la báscula. */
export default function ReporteVariedades({ data, onClose }) {
  const cultivos = siembrasPorCultivo(data.siembras);
  const faltan = useMemo(() => fueraDelCalendario(data, today()), [data]);

  const fmtRend = (rend) => {
    const e = Object.entries(rend || {});
    if (e.length === 0) return "sin cosecha anotada";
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
          Compara lo que costó y lo que rindió cada variedad. Cada renglón es una siembra del Calendario, con lo de su ciclo: lo trabajado, lo aplicado, y lo cosechado (anotado o pesado en la báscula).
        </div>

        {faltan.length > 0 && <div className="card" aria-label="Lo que no sale en Variedades">
          <div className="text-sm"><b>Falta lo que no está en el Calendario.</b> La raya trae {juntar(faltan.map(f => `${f.cultivo} (${juntar(f.parcelas)})`))}, y aquí no {faltan.length === 1 && faltan[0].parcelas.length === 1 ? "sale" : "salen"}. Se {faltan.length === 1 && faltan[0].parcelas.length === 1 ? "pone" : "ponen"} de un toque en Calendario de cultivos.</div>
        </div>}

        {cultivos.length === 0 && (
          <div className="text-muted text-sm" style={{ textAlign: "center", padding: "32px 0" }}>
            No hay siembras registradas todavía.
          </div>
        )}

        {cultivos.map(({ cultivo: cul, siembras, cual }) => {
          const reps = reportesPorVariedad(data, siembras);
          // Ordenar por costo/ha para ver cuál variedad cuesta más por hectárea
          reps.sort((a, b) => b.porHa - a.porHa);
          return (
            <div key={cul} className="card">
              <div className="card-title">{cul}</div>
              {reps.map((r, i) => (
                <div key={i} className="list-item" style={{ flexDirection: "column", alignItems: "stretch", gap: 6, paddingTop: 10, paddingBottom: 10 }}>
                  <div className="flex-b" style={{ flexWrap: "wrap", gap: "2px 10px" }}>
                    <span className="font-bold">{r.si.variedadNombre ? <><Ic e="🧬" /> {r.si.variedadNombre} · </> : null}{nombreDeSiembra(data, r.si)}</span>
                    <span className="text-sm text-muted">{[r.parcela?.nombre, r.superficie > 0 ? `${fmtN(r.superficie)} ha` : "", r.si.variedadNombre ? "" : cual(r.si) || "sin variedad anotada"].filter(Boolean).join(" · ")}</span>
                  </div>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 12, fontSize: 13 }}>
                    <span>Costo directo: <b>{fmt(r.total)}</b></span>
                    {r.costoRepartido > 0 && <span className="text-muted">(incluye {fmt(r.costoRepartido)} repartido)</span>}
                    <span>Rendimiento: <b>{fmtRend(r.rendimiento)}</b>{r.porBascula ? " (por báscula)" : ""}</span>
                    {r.superficie > 0 && <span>Costo/ha: <b>{fmt(r.porHa)}</b></span>}
                    {r.rendimientoHa > 0 && <span>Por hectárea: <b>{fmtN(Math.round(r.rendimientoHa))} {r.cosechaUnidad}</b></span>}
                    {r.costoPorUnidad > 0 && <span>Costo por {r.cosechaUnidad}: <b>{fmt(r.costoPorUnidad)}</b></span>}
                    {r.ingresoTotal > 0 && <span>Utilidad: <b style={{ color: r.utilidad >= 0 ? "var(--safe)" : "var(--red)" }}>{fmt(r.utilidad)}</b></span>}
                  </div>
                  {r.trabajos === 0 && <div className="text-xs text-muted">Todavía sin costos registrados</div>}
                </div>
              ))}
            </div>
          );
        })}
      </div>
    </div>
  );
}

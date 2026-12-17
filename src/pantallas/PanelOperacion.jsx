// La pantalla «PanelOperacion» y lo que sólo ella usa. Salió de App.jsx TAL CUAL (etapa 3 de docs/PARTIR-APP.md): se baja hasta
// que se abre (src/perezosa.jsx). Lo que comparte con otras pantallas lo trae de ../piezas.jsx.
import { Ic } from "../icons.jsx";
import { fmtN } from "../calculos";
import { etapaActual, reporteSiembra, progresoSiembra } from "../piezas.jsx";

/* ──── Panel de operación: estado de TODO el rancho en vivo ──── */
// Cruza todas las siembras activas y arma tres bloques:
//  - enProceso: fases a medias (1-99%), agrupadas por labor
//  - pendientes: fases que ya deberían haber avanzado pero van atrasadas
//  - cosecha: parcelas en etapa de cosecha con lo que llevan recolectado
function panelOperacion(data) {
  const siembras = (data.siembras || []).filter(s => s.estado === "activa");
  const enProcesoPorLabor = {}; // labor -> [{parcela, pct, cultivo}]
  const pendientesPorLabor = {}; // labor -> [{parcela, cultivo, atraso}]
  const cosechas = [];

  siembras.forEach(s => {
    const pr = progresoSiembra(data, s.id);
    if (!pr) return;
    const p = pr.p;
    const nombreParcela = p?.nombre || "—";
    pr.etapas.forEach(e => {
      const esCosecha = e.etapa.toLowerCase().includes("cosecha") || e.etapa.toLowerCase().includes("corte");
      // En proceso: avance entre 1 y 99
      if (e.avanceReal > 0 && e.avanceReal < 100) {
        if (!enProcesoPorLabor[e.etapa]) enProcesoPorLabor[e.etapa] = [];
        enProcesoPorLabor[e.etapa].push({
          parcela: nombreParcela, parcelaId: p?.id, pct: Math.round(e.avanceReal),
          cultivo: s.cultivoNombre, siembraId: s.id, fuente: e.fuenteAvance, semaforo: e.semaforo,
        });
      }
      // Pendiente/atrasada: el calendario espera avance pero va en rojo/amarillo y no completada
      if (e.estado !== "completada" && (e.semaforo === "rojo" || e.semaforo === "amarillo")) {
        if (!pendientesPorLabor[e.etapa]) pendientesPorLabor[e.etapa] = [];
        pendientesPorLabor[e.etapa].push({
          parcela: nombreParcela, parcelaId: p?.id, cultivo: s.cultivoNombre,
          atraso: Math.round(e.atraso), siembraId: s.id, avance: Math.round(e.avanceReal),
        });
      }
    });
    // Cosecha en curso: si la etapa actual es cosecha/corte
    const ea = etapaActual(data, s);
    const enCosecha = ea && (ea.etapa.toLowerCase().includes("cosecha") || ea.etapa.toLowerCase().includes("corte"));
    if (enCosecha) {
      const rep = reporteSiembra(data, s.id);
      cosechas.push({
        parcela: nombreParcela, parcelaId: p?.id, cultivo: s.cultivoNombre, siembraId: s.id,
        cosechado: rep?.cosechaTotal || 0, unidad: rep?.cosechaUnidad || "",
      });
    }
  });

  return {
    enProceso: Object.entries(enProcesoPorLabor).map(([labor, items]) => ({ labor, items })).sort((a, b) => b.items.length - a.items.length),
    pendientes: Object.entries(pendientesPorLabor).map(([labor, items]) => ({ labor, items: items.sort((x, y) => y.atraso - x.atraso) })).sort((a, b) => b.items.length - a.items.length),
    cosechas,
    totalSiembrasActivas: siembras.length,
  };
}

/* ════════════ PANEL DE OPERACIÓN EN VIVO ════════════ */
/* Vista de toda la operación del rancho en este momento:
   qué se está haciendo, dónde, cuánto se lleva, y qué está atrasado. */
function PanelOperacion({ incrustado, data, onClose, onVerParcela }) {
  const op = panelOperacion(data);

  return (
    <div>
      {!incrustado && (<div className="top-bar">
        {onClose && <button className="btn-ghost" onClick={onClose}>‹</button>}
        <h2>Operación</h2>
      </div>)}
      <div className={incrustado ? undefined : "section-pad"}>
        <div className="text-xs text-muted mb-3" style={{ paddingLeft: 4 }}>
          Refleja lo último reportado en campo. {op.totalSiembrasActivas} siembra(s) activa(s).
        </div>

        {/* COSECHA EN CURSO */}
        {op.cosechas.length > 0 && (
          <div className="card" style={{ background: "rgba(245,166,35,.06)", border: "1px solid rgba(245,166,35,.25)" }}>
            <div className="card-title">Cosecha en curso</div>
            {op.cosechas.map((c, i) => (
              <div key={i} className="list-item" style={{ cursor: onVerParcela ? "pointer" : "default" }} onClick={() => onVerParcela && onVerParcela(c.siembraId)}>
                <div className="li-body">
                  <div className="li-title">{c.cultivo} · {c.parcela}</div>
                  <div className="li-sub">{c.cosechado > 0 ? `${fmtN(c.cosechado)} ${c.unidad} recolectado` : "Sin registro de cosecha aún"}</div>
                </div>
                <div className="li-right"><div className="li-val"><Ic e="🌾" /></div></div>
              </div>
            ))}
          </div>
        )}

        {/* EN PROCESO AHORA */}
        <div className="card">
          <div className="card-title">En proceso ahora</div>
          {op.enProceso.length === 0 && <div className="text-muted text-sm" style={{ padding: "12px 0" }}>Nada reportado en proceso. Si hay actividades en curso, repórtalas desde el detalle de cada siembra (botón "Reportar avance").</div>}
          {op.enProceso.map((grupo, i) => (
            <div key={i} style={{ marginBottom: 14 }}>
              <div className="font-bold text-sm mb-2" style={{ color: "var(--accent)" }}>{grupo.labor}</div>
              {grupo.items.map((it, j) => (
                <div key={j} className="list-item" style={{ cursor: onVerParcela ? "pointer" : "default", paddingLeft: 8 }} onClick={() => onVerParcela && onVerParcela(it.siembraId)}>
                  <div className="li-body">
                    <div className="li-title" style={{ fontSize: 14 }}>{it.parcela} <span className="text-muted" style={{ fontWeight: 400 }}>· {it.cultivo}</span></div>
                    <div className="progress" style={{ marginTop: 4 }}><div className="progress-fill" style={{ width: `${it.pct}%`, background: it.semaforo === "rojo" ? "var(--red)" : it.semaforo === "amarillo" ? "var(--gold)" : "var(--accent)" }} /></div>
                  </div>
                  <div className="li-right">
                    <div className="li-val">{it.pct}%</div>
                    {it.fuente === "manual" && <div className="li-val-sub">campo</div>}
                  </div>
                </div>
              ))}
            </div>
          ))}
        </div>

        {/* PENDIENTES / ATRASADAS */}
        <div className="card">
          <div className="card-title">Atrasado o pendiente</div>
          {op.pendientes.length === 0 && <div className="text-muted text-sm" style={{ padding: "12px 0" }}>Nada marcado como atrasado.</div>}
          {op.pendientes.map((grupo, i) => (
            <div key={i} style={{ marginBottom: 14 }}>
              <div className="font-bold text-sm mb-2" style={{ color: "var(--gold)" }}>{grupo.labor}</div>
              {grupo.items.map((it, j) => (
                <div key={j} className="list-item" style={{ cursor: onVerParcela ? "pointer" : "default", paddingLeft: 8 }} onClick={() => onVerParcela && onVerParcela(it.siembraId)}>
                  <div className="li-body">
                    <div className="li-title" style={{ fontSize: 14 }}>{it.parcela} <span className="text-muted" style={{ fontWeight: 400 }}>· {it.cultivo}</span></div>
                    <div className="li-sub">{it.avance > 0 ? `${it.avance}% hecho` : "sin empezar"}</div>
                  </div>
                  <div className="li-right">
                    <span className="badge badge-gold">atrasado</span>
                  </div>
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default PanelOperacion;

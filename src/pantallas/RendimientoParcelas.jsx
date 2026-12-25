import { useState } from "react";
import { salidasDe } from "../salidas.js";
import { rendimientoPorBascula, rendimientoDeCorridas } from "../rendimiento.js";
import { fmtN } from "../calculos";
import { labelCalibre, GraficaBarras } from "../piezas.jsx";

/* ════════════ RENDIMIENTO POR PARCELA (desde las corridas y la báscula) ════════════ */
/* Las corridas ya saben de qué parcela salió el ajo y cuántas cajas/kg dio cada calibre. Este reporte voltea esos datos: qué parcela
   produce más y qué calibres da cada una, UN CICLO A LA VEZ (dos cosechas no van entre las mismas hectáreas). Las cuentas, en src/rendimiento.js. */
export default function RendimientoParcelas({ data, onClose }) {
  const [cual, setCual] = useState("");
  const corridas = rendimientoDeCorridas(data.corridas || [], { parcelas: data.parcelas || [], siembras: data.siembras || [] }), ciclos = [...new Set(corridas.map(f => f.ciclo))], ciclo = ciclos.includes(cual) ? cual : ciclos[0] || "";
  const filas = corridas.filter(f => f.ciclo === ciclo), deParcela = filas.filter(f => f.parcelaId);
  // Lo que salió por báscula (todos los cultivos). Va APARTE de lo encajado en la corrida: son dos medidas, no se suman.
  const bascula = rendimientoPorBascula(salidasDe(data.eventos || []), data.parcelas || [], data.siembras || []);

  return (
    <div>
      <div className="top-bar">
        <button className="btn-ghost" onClick={onClose}>‹</button>
        <h2>Rendimiento por parcela</h2>
      </div>
      <div className="section-pad">
        <div className="text-xs text-muted mb-3" style={{ paddingLeft: 4 }}>
          Sale de las corridas de ajo (cajas y calibres) y de las salidas por báscula (kilos de cualquier cultivo). Útil para decidir dónde sembrar qué.
        </div>
        {bascula.length > 0 && <div className="card" aria-label="Lo que salió por báscula">
          <div className="card-title">Lo que salió por báscula</div>
          <div className="text-xs text-muted" style={{ marginBottom: 6 }}>Kilos netos de las salidas por báscula, por parcela, cultivo y año. No se suma con lo encajado en la corrida: es otra medida.</div>
          {bascula.map(b => <div key={`${b.parcelaId}|${b.cultivo}|${b.anio}`} style={{ borderTop: "1px solid var(--border)", padding: "8px 0" }}>
            <div className="flex-b">
              <div><div className="font-bold">{b.parcela} · {b.cultivo}</div><div className="text-xs text-muted">{b.anio} · {b.salidas} salida{b.salidas === 1 ? "" : "s"}{b.ha ? ` · ${fmtN(b.ha)} ha` : " · sin hectáreas anotadas"}</div></div>
              <div style={{ textAlign: "right" }}><div className="li-val">{fmtN(Math.round(b.kg))} kg</div><div className="text-xs text-muted">{b.kgHa !== null ? `${fmtN(b.kgHa)} kg/ha` : "kg/ha: no se sabe"}</div></div>
            </div>
            {b.categorias.length > 0 && <div className="text-xs" style={{ marginTop: 4 }}>{b.categorias.map(c => `${c.categoria} ${fmtN(Math.round(c.kg))} kg${c.pct !== null ? ` (${c.pct}%)` : ""}`).join(" · ")}{b.sinClasificarKg > 0 ? ` · sin clasificar ${fmtN(Math.round(b.sinClasificarKg))} kg` : ""}</div>}
            {b.sinPesar > 0 && <div className="text-xs" style={{ color: "var(--gold)", marginTop: 4 }}>{b.sinPesar} salida{b.sinPesar === 1 ? "" : "s"} sin pesada completa: no cuenta{b.sinPesar === 1 ? "" : "n"} aquí.</div>}
          </div>)}
        </div>}
        {filas.length === 0 && (
          <div className="text-muted text-sm" style={{ textAlign: "center", padding: "32px 0" }}>
            Aún no hay corridas con parcela de origen. Conforme Migue corra ajo ligando la estiba de origen, esto se llena solo.
          </div>
        )}
        {ciclos.length > 1 && <select className="inp" style={{ marginBottom: 10 }} aria-label="Ciclo del ajo" value={ciclo} onChange={e => setCual(e.target.value)}>{ciclos.map(c => <option key={c} value={c}>{c}</option>)}</select>}
        {/* Comparativa visual: qué parcela produce más (kg) de un vistazo */}
        {deParcela.length >= 2 && (
          <div className="card">
            <div className="card-title">Comparativa de parcelas · {ciclo}</div>
            <GraficaBarras datos={deParcela.map(f => ({ label: f.parcela, valor: Math.round(f.kg) }))} unidad=" kg" suma />
            {deParcela.some(f => f.kgHa) && (
              <div style={{ marginTop: 12 }}>
                <div className="text-xs text-muted" style={{ marginBottom: 6 }}>Rendimiento por hectárea (kg/ha) — la comparación justa:</div>
                <GraficaBarras datos={deParcela.filter(f => f.kgHa).sort((a, b) => b.kgHa - a.kgHa).map(f => ({ label: f.parcela, valor: f.kgHa }))} unidad=" kg/ha" color="var(--gold)" />
              </div>
            )}
          </div>
        )}
        {filas.map(f => {
          const maxCaj = Math.max(1, ...f.calibres.map(c => c.cajas));
          return (
            <div key={f.parcelaId || "sin"} className="card">
              <div className="flex-b">
                <div>
                  <div className="font-bold">{f.parcela}</div>
                  <div className="text-xs text-muted">{f.ciclo} · {f.corridas} corrida{f.corridas > 1 ? "s" : ""}{f.ha ? ` · ${fmtN(f.ha)} ha` : ""}{f.conMezcla ? " · incluye corridas combinadas (repartidas)" : ""}</div>
                </div>
                <div style={{ textAlign: "right" }}>
                  <div className="li-val">{fmtN(Math.round(f.cajas))} cajas</div>
                  <div className="text-xs text-muted">{fmtN(Math.round(f.kg))} kg{f.kgHa ? ` · ${fmtN(f.kgHa)} kg/ha` : ""}</div>
                </div>
              </div>
              {f.comun && <div className="text-xs mt-1" style={{ color: "var(--accent)" }}>Calibre más común: <b>{labelCalibre(f.comun.calibre)}</b> ({fmtN(Math.round(f.comun.cajas))} cajas)</div>}
              <div style={{ marginTop: 8 }}>
                {f.calibres.map(c => (
                  <div key={c.calibre} style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 5 }}>
                    <span className="text-xs" style={{ width: 46 }}>{labelCalibre(c.calibre)}</span>
                    <div style={{ flex: 1, background: "var(--border)", borderRadius: 6, height: 9 }}>
                      <div style={{ width: `${Math.round((c.cajas / maxCaj) * 100)}%`, background: "var(--accent)", height: 9, borderRadius: 6 }} />
                    </div>
                    <span className="text-xs" style={{ width: 64, textAlign: "right" }}>{fmtN(Math.round(c.cajas))} cj</span>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

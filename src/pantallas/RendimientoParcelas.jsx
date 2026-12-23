import { salidasDe, rendimientoPorBascula } from "../salidas.js";
import { fmtN } from "../calculos";
import { labelCalibre, GraficaBarras } from "../piezas.jsx";

/* ════════════ RENDIMIENTO POR PARCELA (desde las corridas) ════════════ */
/* Las corridas ya saben de qué parcela salió el ajo y cuántas cajas/kg dio
   cada calibre. Este reporte voltea esos datos: qué parcela produce más y
   qué calibres da cada una. Si una corrida combinó varias parcelas, se
   reparte en partes iguales (y se indica). */
export default function RendimientoParcelas({ data, onClose }) {
  const corridas = data.corridas || [];
  const acc = {}; // parcelaId → {cajas, kg, porCal:{}, nCorridas, conMezcla}
  corridas.forEach(c => {
    const parcelas = (c.parcelasOrigen || []).length > 0 ? c.parcelasOrigen : ["__sin__"];
    const frac = 1 / parcelas.length;
    parcelas.forEach(pid => {
      if (!acc[pid]) acc[pid] = { cajas: 0, kg: 0, porCal: {}, nCorridas: 0, conMezcla: false };
      const a = acc[pid];
      a.nCorridas++;
      if (parcelas.length > 1) a.conMezcla = true;
      (c.estibas || []).forEach(e => {
        a.cajas += (e.cajas || 0) * frac;
        a.kg += (e.neto || 0) * frac;
        const k = e.calibre || "Otro";
        if (!a.porCal[k]) a.porCal[k] = { cajas: 0, kg: 0 };
        a.porCal[k].cajas += (e.cajas || 0) * frac;
        a.porCal[k].kg += (e.neto || 0) * frac;
      });
    });
  });

  const filas = Object.entries(acc).map(([pid, a]) => {
    const p = (data.parcelas || []).find(x => x.id === pid);
    const ha = p ? (parseFloat(p.hectareas) || 0) : 0;
    const cals = Object.entries(a.porCal).map(([cal, v]) => ({ cal, ...v }))
      .sort((x, y) => String(x.cal).localeCompare(String(y.cal), undefined, { numeric: true }));
    const top = cals.slice().sort((x, y) => y.cajas - x.cajas)[0];
    return { pid, nombre: p ? p.nombre : (pid === "__sin__" ? "Sin parcela ligada" : pid), ...a, ha, kgHa: ha > 0 ? a.kg / ha : 0, cals, top };
  }).filter(f => f.cajas > 0).sort((a, b) => b.kg - a.kg);

  // Lo que salió por báscula (todos los cultivos). Va APARTE de lo encajado en la corrida: son dos medidas, no se suman.
  const bascula = rendimientoPorBascula(salidasDe(data.eventos || []), data.parcelas || []);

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
        {/* Comparativa visual: qué parcela produce más (kg) de un vistazo */}
        {filas.length >= 2 && (
          <div className="card">
            <div className="card-title">Comparativa de parcelas</div>
            <GraficaBarras datos={filas.map(f => ({ label: f.nombre, valor: Math.round(f.kg) }))} unidad=" kg" />
            {filas.some(f => f.kgHa > 0) && (
              <div style={{ marginTop: 12 }}>
                <div className="text-xs text-muted" style={{ marginBottom: 6 }}>Rendimiento por hectárea (kg/ha) — la comparación justa:</div>
                <GraficaBarras datos={filas.filter(f => f.kgHa > 0).sort((a, b) => b.kgHa - a.kgHa).map(f => ({ label: f.nombre, valor: Math.round(f.kgHa) }))} unidad=" kg/ha" color="var(--gold)" />
              </div>
            )}
          </div>
        )}
        {filas.map(f => {
          const maxCaj = Math.max(1, ...f.cals.map(c => c.cajas));
          return (
            <div key={f.pid} className="card">
              <div className="flex-b">
                <div>
                  <div className="font-bold">{f.nombre}</div>
                  <div className="text-xs text-muted">{f.nCorridas} corrida{f.nCorridas > 1 ? "s" : ""}{f.ha > 0 ? ` · ${fmtN(f.ha)} ha` : ""}{f.conMezcla ? " · incluye corridas combinadas (repartidas)" : ""}</div>
                </div>
                <div style={{ textAlign: "right" }}>
                  <div className="li-val">{fmtN(Math.round(f.cajas))} cajas</div>
                  <div className="text-xs text-muted">{fmtN(Math.round(f.kg))} kg{f.kgHa > 0 ? ` · ${fmtN(Math.round(f.kgHa))} kg/ha` : ""}</div>
                </div>
              </div>
              {f.top && <div className="text-xs mt-1" style={{ color: "var(--accent)" }}>Calibre más común: <b>{labelCalibre(f.top.cal)}</b> ({fmtN(Math.round(f.top.cajas))} cajas)</div>}
              <div style={{ marginTop: 8 }}>
                {f.cals.map(c => (
                  <div key={c.cal} style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 5 }}>
                    <span className="text-xs" style={{ width: 46 }}>{labelCalibre(c.cal)}</span>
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

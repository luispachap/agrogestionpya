// La pantalla «InventarioTerminado» y lo que sólo ella usa. Salió de App.jsx TAL CUAL (etapa 3 de docs/PARTIR-APP.md): se baja hasta
// que se abre (src/perezosa.jsx). Lo que comparte con otras pantallas lo trae de ../piezas.jsx.
import { avisar } from "../avisar.js";
import { unico, fechaDicha } from "../calculos.js";
import { useState } from "react";
import { Ic } from "../icons.jsx";
import { fmtN, conExistenciaDeLote } from "../calculos";
import { today, CALIBRES_AJO, labelCalibre, entradaTerminado } from "../piezas.jsx";

// Ajuste manual de existencia (merma, conteo físico, corrección)
function ajustarTerminado(data, upd, { terminadoId, nuevasCajas, nuevosKg, motivo, registradoPor }) {
  const exist = (data.terminados || []).find(t => t.id === terminadoId);
  if (!exist) return;
  const mov = {
    id: `mt${unico()}${Math.floor(Math.random() * 999)}`,
    tipo: "ajuste", fecha: today(),
    cajas: (parseFloat(nuevasCajas) || 0) - (exist.cajas || 0),
    kg: (parseFloat(nuevosKg) || 0) - (exist.kg || 0),
    nota: motivo || "Ajuste manual", registradoPor: registradoPor || null,
  };
  upd("terminados", conExistenciaDeLote({ ...exist, movimientos: [...(exist.movimientos || []), mov] }));
}

/* ════════════ PANTALLA: INVENTARIO DE AJO TERMINADO ════════════ */
function InventarioTerminado({ data, add, upd, session, onClose }) {
  const CALIBRES = CALIBRES_AJO;
  const cultivos = [...new Set((data.cultivos || []).map(c => c.nombre))].filter(Boolean);
  const [showEntrada, setShowEntrada] = useState(false);
  const [showAjuste, setShowAjuste] = useState(null); // id del terminado a ajustar
  const [showHist, setShowHist] = useState(null); // id del terminado con historial abierto
  const ENT0 = { cultivo: cultivos[0] || "Ajo", calibre: "7", variedad: "", cajas: "", kg: "", fecha: today(), nota: "" };
  const [ent, setEnt] = useState(ENT0);
  const [aj, setAj] = useState({ cajas: "", kg: "", motivo: "" });

  const terminados = (data.terminados || []).filter(t => (t.cajas || 0) > 0 || (t.kg || 0) > 0 || (t.movimientos || []).length > 0);
  // Agrupar por cultivo
  const porCultivo = {};
  terminados.forEach(t => { (porCultivo[t.cultivo] = porCultivo[t.cultivo] || []).push(t); });

  const totalCajas = terminados.reduce((s, t) => s + (t.cajas || 0), 0);
  const totalKg = terminados.reduce((s, t) => s + (t.kg || 0), 0);

  const guardarEntrada = () => {
    if ((parseFloat(ent.cajas) || 0) <= 0 && (parseFloat(ent.kg) || 0) <= 0) { avisar("Captura cajas o kilos"); return; }
    entradaTerminado(data, add, upd, { ...ent, registradoPor: { rol: session.role, id: session.id, nombre: session.nombre } });
    setEnt({ ...ENT0, cultivo: ent.cultivo, calibre: ent.calibre });
    setShowEntrada(false);
  };

  const guardarAjuste = (t) => {
    // Cambiar cuánto ajo terminado hay sin decir por qué es mover producto sin rastro: el motivo es obligatorio.
    if (!String(aj.motivo || "").trim()) { avisar("Falta el motivo del ajuste (conteo físico, merma, error de captura…). Sin motivo no se cambia el inventario."); return; }
    ajustarTerminado(data, upd, {
      terminadoId: t.id,
      nuevasCajas: aj.cajas === "" ? t.cajas : aj.cajas,
      nuevosKg: aj.kg === "" ? t.kg : aj.kg,
      motivo: aj.motivo, registradoPor: { rol: session.role, id: session.id, nombre: session.nombre },
    });
    setShowAjuste(null); setAj({ cajas: "", kg: "", motivo: "" });
  };

  return (
    <div>
      <div className="top-bar">
        <button className="btn-ghost" onClick={onClose}>‹</button>
        <h2>Ajo terminado</h2>
      </div>
      <div className="section-pad">
        <div className="text-xs text-muted mb-3" style={{ paddingLeft: 4 }}>
          Inventario de producto terminado, separado por calibre. El ajo entra aquí después de la seleccionadora y el encajado, y sale con los embarques.
        </div>

        {/* Totales */}
        <div className="card" style={{ background: "rgba(228,178,63,.08)", border: "1px solid rgba(228,178,63,.25)" }}>
          <div className="flex-b"><span className="font-bold">Total en bodega</span>
            <span className="font-bold text-accent">{fmtN(totalCajas)} cajas · {fmtN(totalKg)} kg</span>
          </div>
        </div>

        <button className="btn btn-accent" style={{ width: "100%", marginBottom: 14 }} onClick={() => setShowEntrada(v => !v)}>
          {showEntrada ? "✕ Cancelar" : "+ Registrar entrada (encajado)"}
        </button>

        {showEntrada && (
          <div className="card">
            <div className="card-title">Entrada de ajo terminado</div>
            <div className="text-xs text-muted mb-2">Lo que sale de la seleccionadora ya encajado por calibre.</div>
            <div className="inp-row">
              <div className="form-group" style={{ flex: 1 }}><label className="form-label">Cultivo</label>
                <select className="inp" value={ent.cultivo} onChange={e => setEnt(s => ({ ...s, cultivo: e.target.value }))}>
                  {cultivos.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div className="form-group" style={{ flex: 1 }}><label className="form-label">Calibre</label>
                <select className="inp" value={ent.calibre} onChange={e => setEnt(s => ({ ...s, calibre: e.target.value }))}>
                  {CALIBRES.map(c => <option key={c} value={c}>{labelCalibre(c)}</option>)}
                </select>
              </div>
            </div>
            <div className="form-group"><label className="form-label">Variedad (opcional, para más trazabilidad)</label><input className="inp" placeholder="Ej. Garra de tigre" value={ent.variedad} onChange={e => setEnt(s => ({ ...s, variedad: e.target.value }))} /></div>
            <div className="inp-row">
              <div className="form-group" style={{ flex: 1 }}><label className="form-label">Cajas</label><input type="number" className="inp" placeholder="0" value={ent.cajas} onChange={e => setEnt(s => ({ ...s, cajas: e.target.value }))} /></div>
              <div className="form-group" style={{ flex: 1 }}><label className="form-label">Kilos (opcional)</label><input type="number" className="inp" placeholder="0" value={ent.kg} onChange={e => setEnt(s => ({ ...s, kg: e.target.value }))} /></div>
            </div>
            <div className="form-group"><label className="form-label">Fecha</label><input type="date" className="inp" value={ent.fecha} onChange={e => setEnt(s => ({ ...s, fecha: e.target.value }))} /></div>
            <div className="form-group"><label className="form-label">Nota</label><input className="inp" placeholder="Opcional" value={ent.nota} onChange={e => setEnt(s => ({ ...s, nota: e.target.value }))} /></div>
            <button className="btn btn-accent" style={{ width: "100%" }} onClick={guardarEntrada}>Guardar entrada</button>
          </div>
        )}

        {/* Existencias por cultivo y calibre */}
        {Object.keys(porCultivo).length === 0 && (
          <div className="text-muted text-sm" style={{ textAlign: "center", padding: "32px 0" }}>
            Aún no hay ajo terminado registrado. Registra una entrada cuando salga de la seleccionadora.
          </div>
        )}
        {Object.entries(porCultivo).map(([cul, lotes]) => (
          <div key={cul} className="card">
            <div className="card-title">{cul}</div>
            {lotes.sort((a, b) => (a.calibre || "").localeCompare(b.calibre || "")).map(t => (
              <div key={t.id}>
                <div className="list-item">
                  <div className="li-icon"><Ic e="🧄" /></div>
                  <div className="li-body">
                    <div className="li-title">{labelCalibre(t.calibre)}{t.variedad ? ` · ${t.variedad}` : ""}</div>
                    <div className="li-sub">{(t.movimientos || []).length} movimientos</div>
                  </div>
                  <div className="li-right">
                    <div className="li-val" style={(t.cajas || 0) < 0 ? { color: "var(--red)" } : undefined}>{fmtN(t.cajas || 0)} cajas</div>
                    {(t.cajas || 0) < 0 && <div className="text-xs" style={{ color: "var(--red)" }}>Salieron {fmtN(-t.cajas)} más de las registradas: por explicar</div>}
                    {(t.kg || 0) > 0 && <div className="text-xs text-muted">{fmtN(t.kg)} kg</div>}
                    <button className="btn-ghost text-xs" onClick={() => { setShowAjuste(showAjuste === t.id ? null : t.id); setAj({ cajas: String(t.cajas || ""), kg: String(t.kg || ""), motivo: "" }); }}>ajustar</button>
                    <button className="btn-ghost text-xs" onClick={() => setShowHist(showHist === t.id ? null : t.id)}>historial</button>
                  </div>
                </div>
                {showHist === t.id && (
                  <div className="card" style={{ background: "rgba(228,178,63,.05)", margin: "4px 0 10px", padding: 10 }}>
                    <div className="text-xs font-bold mb-2">Historial del lote (trazabilidad)</div>
                    {(t.movimientos || []).length === 0 && <div className="text-xs text-muted">Sin movimientos registrados.</div>}
                    {(t.movimientos || []).slice().reverse().map(m => (
                      <div key={m.id} className="flex-b" style={{ fontSize: 12.5, padding: "4px 0", borderBottom: "1px solid var(--border)" }}>
                        <span style={{ flex: 1 }}>
                          <Ic e={m.tipo === "entrada" ? "📥" : m.tipo === "salida" ? "📤" : "✏️"} /> {fechaDicha(m.fecha)}
                          {m.nota ? <span className="text-muted"> · {m.nota}</span> : null}
                        </span>
                        <span className="font-bold" style={{ whiteSpace: "nowrap", marginLeft: 8, color: m.tipo === "salida" ? "var(--red)" : "var(--accent)" }}>
                          {m.tipo === "salida" ? "−" : m.tipo === "ajuste" && (m.cajas || 0) < 0 ? "" : "+"}{fmtN(Math.abs(m.cajas || 0))} cajas
                        </span>
                      </div>
                    ))}
                  </div>
                )}
                {showAjuste === t.id && (
                  <div className="card" style={{ background: "rgba(245,166,35,.06)", margin: "4px 0 10px" }}>
                    <div className="text-xs text-muted mb-2">Corrige la existencia real (conteo físico, merma).</div>
                    <div className="inp-row">
                      <div className="form-group" style={{ flex: 1 }}><label className="form-label">Cajas reales</label><input type="number" className="inp" value={aj.cajas} onChange={e => setAj(s => ({ ...s, cajas: e.target.value }))} /></div>
                      <div className="form-group" style={{ flex: 1 }}><label className="form-label">Kg reales</label><input type="number" className="inp" value={aj.kg} onChange={e => setAj(s => ({ ...s, kg: e.target.value }))} /></div>
                    </div>
                    <div className="form-group"><label className="form-label">Motivo</label><input className="inp" placeholder="Ej. conteo físico, merma" value={aj.motivo} onChange={e => setAj(s => ({ ...s, motivo: e.target.value }))} /></div>
                    <button className="btn btn-accent btn-sm" onClick={() => guardarAjuste(t)}>Guardar ajuste</button>
                  </div>
                )}
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export default InventarioTerminado;

// La pantalla «PaseLista» y lo que sólo ella usa. Salió de App.jsx TAL CUAL (etapa 3 de docs/PARTIR-APP.md): se baja hasta
// que se abre (src/perezosa.jsx). Lo que comparte con otras pantallas lo trae de ../piezas.jsx.
import { avisar } from "../avisar.js";
import { unico, periodoCorto, fechaDicha } from "../calculos.js";
import { useState } from "react";
import { catalogoEn as catalogoDeActividades } from "../actividades.js";
import { Ic } from "../icons.jsx";
import { today, getSugerencia, rangoSemanaNomina } from "../piezas.jsx";
import { cultivoDeParcela } from "../ciclos.js";
import { enUso } from "../facilidad.js";
import { CLASES_AUSENCIA } from "../pagos.js";
import { diaDeCadaQuien, diasSinDecir } from "../diaDeCadaQuien.js";

const LETRA = { vacaciones: "V", permiso: "P", descanso: "D", justificada: "J", falta: "F", festivo: "★" };

/* ════════════ PASE DE LISTA SEMANAL ════════════ */
/* Cuadrícula trabajadores × días: se palomea quién vino, en cualquier momento de
   la semana (no obliga a hacerlo día a día). Cruza contra las actividades: si
   alguien vino pero NO tiene actividad ese día, su costo no está aplicado — se
   marca ⚠️ y se puede capturar en masa o uno por uno desde aquí mismo. */
function PaseLista({ data, add, upd, session, onClose }) {
  const [offset, setOffset] = useState(0);
  const { ini, fin } = rangoSemanaNomina(offset);
  const hoy = today();
  // Los 7 días de la semana elegida
  const dias = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(ini + "T12:00:00");
    d.setDate(d.getDate() + i);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  });
  const ETIQ = ["L", "M", "M", "J", "V", "S", "D"];

  const trabajadores = (data.trabajadores || []).filter(t => t.activo !== false);

  // Qué se sabe del día de cada quien, de donde esté registrado (src/diaDeCadaQuien.js).
  const D = diaDeCadaQuien({ asistencia: data.asistencia, actividades: data.actividades, partes: data.manoDeObraEventos?.partes, eventos: data.eventos || [], raya: data.costoRaya?.actividades, dias: dias.filter(f => f <= hoy) });

  const togglePresente = (tid, f) => {
    if (f > hoy) return; // no se pasa lista al futuro
    const ya = D.palomeado(tid, f), est = D.estado(tid, f);
    if (est === "dicho") { avisar(`De ese día ya está dicho: ${D.nombreDeClase(tid, f) || "una ausencia"}. Se cambia en Pagos al personal → Asistencia.`); return; }
    if (est === "en-tabla" && !ya) { avisar("Ese día ya está en la tabla (El día → Por cortes). Sólo falta su entrada y su salida: se ponen ahí mismo."); return; }
    if (!ya && D.enRaya(tid, f).length) { avisar(`Ese día ya viene en la raya de Excel: ${[...new Set(D.enRaya(tid, f).map(a => a.tipo))].join(", ")}. No hace falta palomearlo.`); return; }
    if (!ya && D.checo(tid, f)) { avisar("Esa asistencia viene del checador (checó su entrada). Si está mal, se corrige en Jornadas, con su motivo."); return; }
    if (ya) upd("asistencia", { ...ya, presente: !ya.presente });
    else add("asistencia", { id: `as${unico()}${Math.floor(Math.random() * 999)}`, fecha: f, trabajadorId: tid, presente: true, registradoPor: session.id });
  };

  const hayDe = (est) => trabajadores.some(t => dias.some(f => f <= hoy && D.estado(t.id, f) === est));
  // Vino (palomeado) y nadie ha dicho en qué trabajó: ese día no entra a su raya ni a ningún costo.
  const faltantes = diasSinDecir(D, trabajadores, dias.filter(f => f <= hoy));

  // ── Captura masiva de faltantes ──
  const [capturar, setCapturar] = useState(false);
  const [selFalt, setSelFalt] = useState({}); // {`tid|fecha`: true}
  const CAP0 = { parcelaId: "", tipo: "", tipoOtro: "", horas: "8" };
  const [cap, setCap] = useState(CAP0);
  // Las actividades: las de campo del catálogo único (las de siempre y las del rancho) + las ya usadas en el rancho
  // (sin duplicar por mayúsculas/ortografía) + la sugerida del mes para la parcela. Antes traía su propia lista.
  const tiposCanon = catalogoDeActividades(data.eventos, hoy).nombres(["campo"]);
  const tiposMap = new Map();
  tiposCanon.forEach(t => tiposMap.set(t.toLowerCase(), t));
  (data.actividades || []).forEach(a => {
    const t = (a.tipo || "").trim();
    if (t && !tiposMap.has(t.toLowerCase())) tiposMap.set(t.toLowerCase(), t);
  });
  const tiposLista = [...tiposMap.values()].sort((a, b) => a.localeCompare(b));
  const parcelaCap = (data.parcelas || []).find(p => p.id === cap.parcelaId);
  const sugMes = parcelaCap ? getSugerencia(parcelaCap, new Date().getMonth() + 1) : null;
  const [hecho, setHecho] = useState(0);

  const abrirCaptura = () => {
    const sel = {};
    faltantes.forEach(x => { sel[`${x.t.id}|${x.fecha}`] = true; }); // todos marcados por defecto
    setSelFalt(sel); setCapturar(true); setHecho(0);
  };

  const ejecutarCaptura = () => {
    if (!cap.parcelaId) { avisar("Elige la parcela donde trabajaron"); return; }
    const tipoFinal = cap.tipo === "__otro__" ? (cap.tipoOtro || "").trim() : cap.tipo;
    if (!tipoFinal) { avisar("Elige qué actividad hicieron"); return; }
    const horas = parseFloat(cap.horas) || 8;
    const elegidos = faltantes.filter(x => selFalt[`${x.t.id}|${x.fecha}`]);
    if (elegidos.length === 0) { avisar("No hay nadie seleccionado"); return; }
    let idx = 0;
    elegidos.forEach(({ t, fecha }) => {
      const costoMO = (t.sueldo || 0) * (horas / 8);
      add("actividades", {
        id: `a${unico()}${idx}`, fecha, parcelaId: cap.parcelaId, tipo: tipoFinal,
        siembraId: null,
        registradoPor: { tipo: "planta", id: t.id },
        maquinariaId: null, horas_maq: 0, horas_trab: horas,
        insumos: [], costoMO, costoMaq: 0, costoInsumos: 0, costoTotal: costoMO,
        observaciones: "Capturado desde pase de lista (asistencia sin actividad)",
        flete: 0, extras: {}, hectareas_trab: 0,
        registradoEnNombrePor: { rol: session.role, id: session.id, nombre: session.nombre },
        registroMasivo: true, cosecha: null,
      });
      idx++;
    });
    setHecho(elegidos.length);
    setCapturar(false); setCap(CAP0); setSelFalt({});
  };

  return (
    <div>
      <div className="top-bar">
        <button className="btn-ghost" onClick={onClose}>‹</button>
        <h2>Pase de lista</h2>
      </div>
      <div className="section-pad">
        {/* Navegación de semana */}
        <div className="card" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "10px 14px" }}>
          <button className="btn-num" onClick={() => setOffset(o => o - 1)}>‹</button>
          <div style={{ textAlign: "center" }}>
            <div className="font-bold text-sm">{offset === 0 ? "Esta semana" : offset === -1 ? "Semana pasada" : `Hace ${-offset} semanas`}</div>
            <div className="text-xs text-muted">{periodoCorto(ini, fin)}</div>
          </div>
          <button className="btn-num" onClick={() => setOffset(o => Math.min(0, o + 1))} disabled={offset >= 0}>›</button>
        </div>

        <div className="text-xs text-muted mb-2" style={{ paddingLeft: 4 }}>
          Toca el día para palomear. <span style={{ color: "var(--safe)" }}>● vino y tiene actividad</span> · <span style={{ color: "var(--gold)" }}><Ic e="⚠️" /> vino pero su día no está registrado (no entra a su raya)</span>
          {hayDe("en-tabla") && <> · <b>…</b> está en la tabla del día y le falta su entrada y su salida</>}
          {hayDe("por-decir") && <> · <b>?</b> checó y no se ha dicho en qué trabajó (se dice en la tabla del día)</>}
          {D.clases.map(c => <span key={c}> · <b>{LETRA[c] || "A"}</b> {(CLASES_AUSENCIA[c]?.nombre || "ausencia").toLowerCase()}</span>)}
        </div>
        {D.sinLigar.length > 0 && <div className="text-xs mb-2" style={{ paddingLeft: 4, color: "var(--gold)" }}>En la raya de esa semana falta decir de quién {D.sinLigar.length === 1 ? "es un nombre" : `son ${D.sinLigar.length} nombres`}: {D.sinLigar.join(", ")}. Mientras, sus días no salen aquí.</div>}

        {hecho > 0 && (
          <div className="card" style={{ background: "rgba(228,178,63,.08)", border: "1px solid rgba(228,178,63,.25)" }}>
            <div className="text-sm" style={{ color: "var(--safe)", fontWeight: 700 }}>✓ {hecho} días registrados — ya cuentan para la raya de tu gente.</div>
          </div>
        )}

        {/* Aviso de inconsistencias + captura masiva */}
        {faltantes.length > 0 && !capturar && (
          <div className="card" style={{ background: "rgba(245,166,35,.08)", border: "1px solid rgba(245,166,35,.3)" }}>
            <div className="flex-b">
              <div>
                <div className="font-bold text-sm" style={{ color: "var(--gold)" }}><Ic e="⚠️" /> {faltantes.length} día{faltantes.length > 1 ? "s" : ""} de tu gente sin registrar</div>
                <div className="text-xs text-muted">Vinieron, pero esos días aún no entran a su raya.</div>
              </div>
              <button className="btn btn-accent btn-sm" onClick={abrirCaptura}>Capturar</button>
            </div>
          </div>
        )}

        {/* Panel de captura masiva */}
        {capturar && (
          <div className="card" style={{ background: "rgba(228,178,63,.06)", border: "1px solid rgba(228,178,63,.25)" }}>
            <div className="card-title">Registrar los días faltantes</div>
            <div className="form-group"><label className="form-label">Parcela donde trabajaron</label>
              <select className="inp" value={cap.parcelaId} onChange={e => setCap(c => ({ ...c, parcelaId: e.target.value }))}>
                <option value="">Elegir…</option>
                {enUso(data.parcelas).map(p => <option key={p.id} value={p.id}>{[p.nombre, cultivoDeParcela(p, data.siembras)].filter(Boolean).join(" · ")}</option>)}
              </select>
            </div>
            <div className="inp-row">
              <div className="form-group" style={{ flex: 2 }}><label className="form-label">¿Qué actividad hicieron?</label>
                <select className="inp" value={cap.tipo} onChange={e => setCap(c => ({ ...c, tipo: e.target.value }))}>
                  <option value="">Elegir actividad…</option>
                  {sugMes?.actividad && <option value={sugMes.actividad}>{sugMes.actividad} (sugerida este mes)</option>}
                  {tiposLista.filter(t => t !== sugMes?.actividad).map(t => <option key={t} value={t}>{t}</option>)}
                  <option value="__otro__">Otra…</option>
                </select>
              </div>
              <div className="form-group" style={{ flex: 1 }}><label className="form-label">Horas</label><input type="number" className="inp" value={cap.horas} onChange={e => setCap(c => ({ ...c, horas: e.target.value }))} /></div>
            </div>
            {cap.tipo === "__otro__" && (
              <div className="form-group"><label className="form-label">Escribe la actividad (revisa la ortografía: así saldrá en los reportes)</label>
                <input className="inp" value={cap.tipoOtro} onChange={e => setCap(c => ({ ...c, tipoOtro: e.target.value }))} />
              </div>
            )}
            <div className="text-xs text-muted mb-2">Desmarca a quien no aplique (o captúralo aparte con otra parcela/actividad).</div>
            {faltantes.map(({ t, fecha }) => {
              const k = `${t.id}|${fecha}`;
              return (
                <label key={k} style={{ display: "flex", alignItems: "center", gap: 8, padding: "5px 0", fontSize: 14, cursor: "pointer" }}>
                  <input type="checkbox" checked={!!selFalt[k]} onChange={() => setSelFalt(s => ({ ...s, [k]: !s[k] }))} />
                  <span style={{ flex: 1 }}>{t.nombre}</span>
                  <span className="text-muted text-xs">{fechaDicha(fecha)}</span>
                </label>
              );
            })}
            <div className="gap-row mt-2">
              <button className="btn btn-outline btn-sm" onClick={() => setCapturar(false)}>Cancelar</button>
              <button className="btn btn-accent btn-sm" onClick={ejecutarCaptura}>Capturar {Object.values(selFalt).filter(Boolean).length} actividades</button>
            </div>
          </div>
        )}

        {/* Cuadrícula */}
        <div className="card" style={{ padding: "12px 8px" }}>
          {/* Encabezado de días */}
          <div style={{ display: "flex", alignItems: "center", marginBottom: 6 }}>
            <div style={{ flex: 1 }} />
            {dias.map((f, i) => (
              <div key={f} style={{ width: 34, textAlign: "center" }}>
                <div className="text-xs font-bold">{ETIQ[i]}</div>
                <div className="text-xs text-muted" style={{ fontSize: 10 }}>{f.slice(8)}</div>
              </div>
            ))}
          </div>
          {trabajadores.length === 0 && <div className="text-muted text-sm" style={{ textAlign: "center", padding: 16 }}>No hay trabajadores registrados.</div>}
          {trabajadores.map(t => (
            <div key={t.id} style={{ display: "flex", alignItems: "center", flexWrap: "wrap", justifyContent: "flex-end", padding: "5px 0", borderTop: "1px solid var(--border)" }}>
              {/* El nombre va en su renglón, entero: al lado de los siete días no cabía y en un teléfono angosto quedaba sólo la inicial. */}
              <div style={{ flex: "1 1 100%", fontSize: 13.5, fontWeight: 700, padding: "2px 4px 4px", overflowWrap: "anywhere" }}>{t.nombre}</div>
              {dias.map(f => {
                const futuro = f > hoy, est = futuro ? "vacio" : D.estado(t.id, f);
                return (
                  <button key={f} onClick={() => togglePresente(t.id, f)} disabled={futuro}
                    style={{
                      width: 30, height: 30, margin: "0 2px", borderRadius: 8, border: "1.5px solid var(--border)",
                      background: est === "ok" ? "var(--safe)" : ["sin-actividad", "por-decir", "en-tabla"].includes(est) ? "rgba(245,166,35,.25)" : est === "dicho" ? "var(--card2)" : "transparent",
                      color: est === "ok" ? "#fff" : "var(--text)", fontSize: 13, opacity: futuro ? 0.25 : 1, cursor: futuro ? "default" : "pointer",
                    }}>
                    {est === "ok" ? "✓" : est === "sin-actividad" ? "⚠️" : est === "falta" ? "✕" : est === "dicho" ? LETRA[D.clase(t.id, f)] || "A" : est === "en-tabla" ? "…" : est === "por-decir" ? "?" : ""}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default PaseLista;

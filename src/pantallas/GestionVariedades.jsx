// La pantalla «GestionVariedades» y lo que sólo ella usa. Salió de App.jsx TAL CUAL (etapa 3 de docs/PARTIR-APP.md): se baja hasta
// que se abre (src/perezosa.jsx). Lo que comparte con otras pantallas lo trae de ../piezas.jsx.
import { avisar, preguntar } from "../avisar.js";
import { unico, revisarCultivo, revisarEtapas } from "../calculos.js";
import { useState } from "react";
import { categoriasDe } from "../salidas.js";

/* ════════════ CAPA 1: CATÁLOGO DE VARIEDADES POR CULTIVO ════════════ */
/* Pantalla para definir las variedades de cada cultivo (ej. tipos de ajo:
   garra de tigre, acelerado, frío). Es solo un catálogo: no toca costos
   ni siembras todavía. Esa es la base sobre la que se construye lo demás. */
function GestionVariedades({ data, add, upd, session, onClose }) {
  const [cultivoSel, setCultivoSel] = useState(null); // id del cultivo abierto
  const [nuevoCul, setNuevoCul] = useState(null);     // { nombre, duracionDias, unidadCosecha }
  const [diceCul, setDiceCul] = useState("");
  const guardarCultivo = () => {
    const r = revisarCultivo(nuevoCul, data.cultivos || []);
    if (!r.ok) { setDiceCul(r.dice); return; }
    add("cultivos", r.cultivo); setNuevoCul(null); setDiceCul(""); setCultivoSel(r.cultivo.id);
  };
  const [nuevaVar, setNuevaVar] = useState({ nombre: "", notas: "" });
  const puedeEditar = ["admin", "agronomo", "dueno"].includes(session.role);
  // Las etapas del cultivo: se editan como borrador y se guardan sólo si están en orden (`revisarEtapas`).
  const [etapasBorr, setEtapasBorr] = useState(null);
  const [diceEtapas, setDiceEtapas] = useState("");
  // Las categorías de la báscula (src/salidas.js): las de siempre hasta que alguien diga las suyas.
  const [catsBorr, setCatsBorr] = useState(null);
  // El riego y el plan del cultivo (src/propuestas.js): cada cuántos días se riega y «a los N días, tal cosa».
  const [planBorr, setPlanBorr] = useState(null), [dicePlan, setDicePlan] = useState("");
  const textoDePlan = (c) => [`riego cada ${c.riegoCadaDias || ""}`.trim(), ...(c.plan || []).map(x => `${x.dia} ${x.actividad}${x.nota ? ` · ${x.nota}` : ""}`)].join("\n");
  const guardarPlan = () => {
    const lineas = planBorr.split("\n").map(x => x.trim()).filter(Boolean);
    let riego = null; const plan = [];
    for (const l of lineas) {
      const r = /^riego cada\s*(\d+)?/i.exec(l);
      if (r) { riego = r[1] ? Number(r[1]) : null; continue; }
      const m = /^(\d+)\s+([^·]+?)(?:\s*·\s*(.+))?$/.exec(l);
      if (!m) { setDicePlan(`No entendí «${l}». Cada renglón: el día y la actividad, por ejemplo «40 Fertilización · segunda».`); return; }
      plan.push({ dia: Number(m[1]), actividad: m[2].trim(), nota: (m[3] || "").trim() });
    }
    upd("cultivos", { ...cultivo, riegoCadaDias: riego, plan: plan.sort((a, b) => a.dia - b.dia) }); setPlanBorr(null); setDicePlan("");
  };

  const cultivos = data.cultivos || [];
  const cultivo = cultivos.find(c => c.id === cultivoSel);

  const agregarVariedad = () => {
    if (!cultivo) return;
    if (!nuevaVar.nombre.trim()) { avisar("Escribe el nombre de la variedad."); return; }
    const variedades = Array.isArray(cultivo.variedades) ? cultivo.variedades : [];
    // Evitar duplicados por nombre
    if (variedades.some(v => v.nombre.toLowerCase() === nuevaVar.nombre.trim().toLowerCase())) {
      avisar("Ya existe una variedad con ese nombre en este cultivo."); return;
    }
    const nueva = {
      id: `var_${cultivo.id}_${unico()}`,
      nombre: nuevaVar.nombre.trim(),
      notas: nuevaVar.notas.trim(),
    };
    upd("cultivos", { ...cultivo, variedades: [...variedades, nueva] });
    setNuevaVar({ nombre: "", notas: "" });
  };

  const quitarVariedad = async (varId) => {
    if (!cultivo) return;
    const usos = (data.siembras || []).filter(x => x.variedadId === varId).length;
    if (usos > 0) { avisar(`Esa variedad ya está en ${usos} siembra${usos === 1 ? "" : "s"} del calendario: no se quita, para no dejar esas siembras sin su variedad.`); return; }
    if (!(await preguntar("¿Quitar esta variedad del cultivo?"))) return;
    const variedades = (cultivo.variedades || []).filter(v => v.id !== varId);
    upd("cultivos", { ...cultivo, variedades });
  };

  // ── Vista detalle de un cultivo y sus variedades ──
  if (cultivo) {
    const variedades = Array.isArray(cultivo.variedades) ? cultivo.variedades : [];
    return (
      <div>
        <div className="top-bar">
          <button className="btn-ghost" onClick={() => { setCultivoSel(null); setNuevaVar({ nombre: "", notas: "" }); }}>‹</button>
          <h2>{cultivo.emoji} {cultivo.nombre} · Variedades</h2>
        </div>
        <div className="section-pad">
          <div className="text-xs text-muted mb-3" style={{ paddingLeft: 4 }}>
            Define los tipos o variedades de {cultivo.nombre}. Más adelante podrás registrar costos y rendimientos por cada una.
          </div>

          <div className="card" aria-label="Riego y plan del cultivo">
            <div className="card-title">Riego y plan del cultivo</div>
            <div className="text-xs text-muted" style={{ marginBottom: 6 }}>De aquí salen las propuestas para mañana en El día: cada cuántos días se riega {cultivo.nombre} y qué toca a cuántos días de sembrado. La app propone; quien reparte decide.</div>
            {planBorr === null ? <>
              <div className="text-sm">{cultivo.riegoCadaDias ? `Riego cada ${cultivo.riegoCadaDias} días` : "Sin decir cada cuántos días se riega"}</div>
              {(cultivo.plan || []).map((x, i) => <div key={i} className="text-sm">A los {x.dia} días: {x.actividad}{x.nota ? ` (${x.nota})` : ""}</div>)}
              {puedeEditar && <button className="btn btn-outline btn-sm" style={{ marginTop: 6 }} onClick={() => setPlanBorr(textoDePlan(cultivo))}>Cambiar riego y plan</button>}
            </> : <>
              <textarea className="inp" rows={7} aria-label={`Riego y plan de ${cultivo.nombre}`} value={planBorr} onChange={e => setPlanBorr(e.target.value)} />
              <div className="text-xs text-muted" style={{ margin: "4px 0 6px" }}>Primer renglón «riego cada 8». Luego uno por actividad: «40 Fertilización · segunda».</div>
              {dicePlan && <div className="text-xs" role="alert" style={{ color: "var(--red)" }}>{dicePlan}</div>}
              <div style={{ display: "flex", gap: 8 }}><button className="btn btn-accent btn-sm" onClick={guardarPlan}>Guardar</button><button className="btn btn-outline btn-sm" onClick={() => { setPlanBorr(null); setDicePlan(""); }}>Cancelar</button></div>
            </>}
          </div>

          <div className="card" aria-label="Categorías para la báscula">
            <div className="card-title">Categorías para la báscula</div>
            <div className="text-xs text-muted" style={{ marginBottom: 6 }}>Lo que se pregunta al registrar una salida por báscula de {cultivo.nombre}: cuánto salió de cada una y a qué precio.{(cultivo.categorias || []).length ? "" : " Son las de siempre; se pueden cambiar."}</div>
            {catsBorr === null ? <>
              <div className="text-sm">{categoriasDe(cultivo).join(" · ")}</div>
              {puedeEditar && <button className="btn btn-outline btn-sm" style={{ marginTop: 6 }} onClick={() => setCatsBorr(categoriasDe(cultivo).join("\n"))}>Cambiar categorías</button>}
            </> : <>
              <textarea className="inp" rows={6} aria-label={`Categorías de ${cultivo.nombre}, una por renglón`} value={catsBorr} onChange={e => setCatsBorr(e.target.value)} />
              <div className="text-xs text-muted" style={{ margin: "4px 0 6px" }}>Una por renglón. Quitar una no cambia las salidas ya registradas: se quedan con la categoría que tenían.</div>
              <div style={{ display: "flex", gap: 8 }}>
                <button className="btn btn-accent btn-sm" onClick={() => { const lista = [...new Set(catsBorr.split("\n").map(x => x.trim()).filter(Boolean))]; if (!lista.length) return; upd("cultivos", { ...cultivo, categorias: lista }); setCatsBorr(null); }}>Guardar categorías</button>
                <button className="btn btn-outline btn-sm" onClick={() => setCatsBorr(null)}>Cancelar</button>
              </div>
            </>}
          </div>

          <div className="card">
            <div className="card-title">Etapas del cultivo</div>
            <div className="text-xs text-muted" style={{ marginBottom: 6 }}>Su calendario, en días desde la siembra{cultivo.duracionDias ? ` (dura ${cultivo.duracionDias} días)` : ""}. De aquí salen el avance por etapa, el calendario y lo atrasado en Operación. La app no las inventa: las escribe quien sabe.</div>
            {!etapasBorr && ((cultivo.fenologia || []).length === 0
              ? <div className="text-sm" style={{ color: "var(--gold)" }}>Todavía no tiene etapas: su avance por etapa sale vacío.</div>
              : (cultivo.fenologia || []).map((e, i) => <div key={i} className="flex-b text-sm" style={{ padding: "3px 0" }}><span>{e.etapa}</span><span className="text-muted">día {e.diaInicio} al {e.diaFin}</span></div>))}
            {etapasBorr && <>
              {etapasBorr.map((e, i) => (
                <div key={i} style={{ display: "flex", gap: 6, marginBottom: 6 }}>
                  <input className="inp" style={{ flex: 2 }} aria-label={`Etapa ${i + 1}`} placeholder="Nombre (ej. Siembra)" value={e.etapa} onChange={ev => setEtapasBorr(l => l.map((x, j) => j === i ? { ...x, etapa: ev.target.value } : x))} />
                  <input className="inp" style={{ flex: 1 }} inputMode="numeric" aria-label={`Desde el día, etapa ${i + 1}`} placeholder="desde" value={e.diaInicio} onChange={ev => setEtapasBorr(l => l.map((x, j) => j === i ? { ...x, diaInicio: ev.target.value.replace(/\D/g, "") } : x))} />
                  <input className="inp" style={{ flex: 1 }} inputMode="numeric" aria-label={`Hasta el día, etapa ${i + 1}`} placeholder="hasta" value={e.diaFin} onChange={ev => setEtapasBorr(l => l.map((x, j) => j === i ? { ...x, diaFin: ev.target.value.replace(/\D/g, "") } : x))} />
                </div>))}
              <button className="btn-ghost text-xs" onClick={() => setEtapasBorr(l => [...l, { etapa: "", diaInicio: l.length ? l[l.length - 1].diaFin : "0", diaFin: "" }])}>+ Otra etapa</button>
              {diceEtapas && <div className="text-sm" style={{ color: "var(--red)", margin: "6px 0" }}>{diceEtapas}</div>}
              <div style={{ display: "flex", gap: 8, marginTop: 6 }}>
                <button className="btn btn-outline" style={{ flex: 1 }} onClick={() => { setEtapasBorr(null); setDiceEtapas(""); }}>No</button>
                <button className="btn btn-accent" style={{ flex: 1 }} onClick={() => { const r = revisarEtapas(etapasBorr, cultivo.duracionDias); if (!r.ok) { setDiceEtapas(r.dice); return; } upd("cultivos", { ...cultivo, fenologia: r.etapas }); setEtapasBorr(null); setDiceEtapas(""); }}>Guardar etapas</button>
              </div>
            </>}
            {puedeEditar && !etapasBorr && <button className="btn btn-outline btn-sm" style={{ marginTop: 8 }} onClick={() => setEtapasBorr((cultivo.fenologia || []).length ? cultivo.fenologia.map(e => ({ etapa: e.etapa, diaInicio: String(e.diaInicio), diaFin: String(e.diaFin) })) : [{ etapa: "", diaInicio: "0", diaFin: "" }])}>{(cultivo.fenologia || []).length ? "Cambiar las etapas" : "Escribir las etapas"}</button>}
          </div>

          {variedades.length === 0 && (
            <div className="text-muted text-sm" style={{ textAlign: "center", padding: "24px 0" }}>
              Este cultivo todavía no tiene variedades.
            </div>
          )}

          {variedades.map(v => (
            <div key={v.id} className="card">
              <div className="flex-b">
                <div>
                  <div className="font-bold">{v.nombre}</div>
                  {v.notas && <div className="text-sm text-muted" style={{ marginTop: 2 }}>{v.notas}</div>}
                </div>
                {puedeEditar && (
                  <button className="btn-ghost text-xs" style={{ color: "var(--red)" }} onClick={() => quitarVariedad(v.id)}>quitar</button>
                )}
              </div>
            </div>
          ))}

          {puedeEditar && (
            <div className="card" style={{ background: "rgba(228,178,63,.05)", border: "1px solid rgba(228,178,63,.2)" }}>
              <div className="card-title">Agregar variedad</div>
              <div className="form-group">
                <label className="form-label">Nombre de la variedad</label>
                <input className="inp" placeholder="Ej: Garra de tigre, Acelerado, Frío..." value={nuevaVar.nombre} onChange={e => setNuevaVar(v => ({ ...v, nombre: e.target.value }))} />
              </div>
              <div className="form-group">
                <label className="form-label">Notas (opcional)</label>
                <input className="inp" placeholder="Ej: ciclo más corto, requiere más frío..." value={nuevaVar.notas} onChange={e => setNuevaVar(v => ({ ...v, notas: e.target.value }))} />
              </div>
              <button className="btn btn-accent" style={{ width: "100%" }} onClick={agregarVariedad}>+ Agregar variedad</button>
            </div>
          )}
        </div>
      </div>
    );
  }

  // ── Vista principal: lista de cultivos ──
  return (
    <div>
      <div className="top-bar">
        {onClose && <button className="btn-ghost" onClick={onClose}>‹</button>}
        <h2>Cultivos y variedades</h2>
      </div>
      <div className="section-pad">
        <div className="text-xs text-muted mb-3" style={{ paddingLeft: 4 }}>
          Los cultivos del rancho y sus variedades. Toca uno para ver o agregar variedades (el ajo puede tener garra de tigre, acelerado, frío…).
        </div>
        {cultivos.length === 0 && (
          <div className="text-muted text-sm" style={{ textAlign: "center", padding: "32px 0" }}>
            Todavía no hay cultivos. {puedeEditar ? "Da de alta el primero aquí abajo." : "Los da de alta un administrador o el agrónomo."}
          </div>
        )}
        {cultivos.map(c => {
          const n = Array.isArray(c.variedades) ? c.variedades.length : 0;
          return (
            <div key={c.id} className="card" style={{ cursor: "pointer" }} onClick={() => setCultivoSel(c.id)}>
              <div className="flex-b">
                <div className="font-bold">{c.emoji || "🌱"} {c.nombre}</div>
                <span className="badge badge-blue">{n} variedad{n === 1 ? "" : "es"}</span>
              </div>
              {n > 0 && (
                <div className="text-sm text-muted" style={{ marginTop: 4 }}>
                  {c.variedades.slice(0, 4).map(v => v.nombre).join(", ")}{n > 4 ? "..." : ""}
                </div>
              )}
            </div>
          );
        })}
        {puedeEditar && !nuevoCul && <button className="btn btn-accent" style={{ width: "100%" }} onClick={() => { setNuevoCul({ nombre: "", duracionDias: "", unidadCosecha: "kg" }); setDiceCul(""); }}>Nuevo cultivo</button>}
        {puedeEditar && nuevoCul && (
          <div className="card" style={{ background: "rgba(228,178,63,.05)", border: "1px solid rgba(228,178,63,.2)" }}>
            <div className="card-title">Nuevo cultivo</div>
            <div className="form-group"><label className="form-label" htmlFor="cul-nombre">Nombre del cultivo</label>
              <input id="cul-nombre" className="inp" placeholder="Ej: Ajo, Chile, Maíz" value={nuevoCul.nombre} onChange={e => setNuevoCul(v => ({ ...v, nombre: e.target.value }))} /></div>
            <div className="form-group"><label className="form-label" htmlFor="cul-dias">Días de la siembra a la cosecha</label>
              <input id="cul-dias" className="inp" inputMode="numeric" placeholder="Ej: 240" value={nuevoCul.duracionDias} onChange={e => setNuevoCul(v => ({ ...v, duracionDias: e.target.value === "" ? "" : parseInt(e.target.value.replace(/\D/g, ""), 10) || "" }))} />
              <div className="text-xs text-muted" style={{ marginTop: 4 }}>Con esto el calendario calcula la fecha estimada de cosecha.</div></div>
            <div className="form-group"><label className="form-label" htmlFor="cul-unidad">En qué se mide la cosecha</label>
              <input id="cul-unidad" className="inp" placeholder="kg, caja, tonelada…" value={nuevoCul.unidadCosecha} onChange={e => setNuevoCul(v => ({ ...v, unidadCosecha: e.target.value }))} /></div>
            {diceCul && <div className="text-sm" style={{ color: "var(--red)", marginBottom: 8 }}>{diceCul}</div>}
            <div style={{ display: "flex", gap: 8 }}><button className="btn btn-outline" style={{ flex: 1 }} onClick={() => { setNuevoCul(null); setDiceCul(""); }}>No</button><button className="btn btn-accent" style={{ flex: 1 }} onClick={guardarCultivo}>Guardar cultivo</button></div>
          </div>
        )}
      </div>
    </div>
  );
}

export default GestionVariedades;

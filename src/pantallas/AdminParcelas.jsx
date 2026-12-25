// La pantalla «AdminParcelas» y lo que sólo ella usa. Salió de App.jsx TAL CUAL (etapa 3 de docs/PARTIR-APP.md): se baja hasta
// que se abre (src/perezosa.jsx). Lo que comparte con otras pantallas lo trae de ../piezas.jsx.
import { avisar, preguntar, pedirTexto } from "../avisar.js";
import { dejarDeUsar, volverAUsar } from "../facilidad.js";
import { fechaLocal } from "../calculos.js";
import { unico, revisarRancho, revisarParcela, usoDeParcela } from "../calculos.js";
import { useState, useEffect, useMemo, useRef } from "react";
import { DE_FABRICA as ACTIVIDADES_DE_FABRICA } from "../actividades.js";
import { Ic } from "../icons.jsx";
import { fmt, fmtN, fechaCorta } from "../calculos";
import { MESES, mesActual, Foto, EditorRegistro, useRenglonesConCiclo, siembraActiva, nombreDeSiembra } from "../piezas.jsx";
import { porParcelaYCiclo } from "../ciclosDelRancho.js";

// Un rancho en palabras: sus hectáreas (las anotadas o, si no, las de sus parcelas) y cuántas parcelas se trabajan.
function delRanchoEnPalabras(r, parcelas) {
  const suyas = (parcelas || []).filter(p => p.ranchoId === r.id && p.activo !== false), ha = suyas.reduce((n, p) => n + (Number(p.hectareas) || 0), 0);
  if (!suyas.length) return Number(r.hectareas) > 0 ? `${fmtN(r.hectareas)} ha · sin parcelas que se trabajen` : "sin parcelas que se trabajen";
  return `${Number(r.hectareas) > 0 ? `${fmtN(r.hectareas)} ha` : ha > 0 ? `${fmtN(Math.round(ha * 100) / 100)} ha en sus parcelas` : "faltan sus hectáreas"} · ${suyas.length} ${suyas.length === 1 ? "parcela" : "parcelas"}`;
}

/* Catálogo de ubicaciones físicas (base de datos Agroselectos P&A — Excel 22F-23F) */
const UBICACIONES_CATALOG = [
  { codigo: "R00", clave: "BOD", nombre: "BODEGA" },
  { codigo: "R01", clave: "RA1", nombre: "RANCHO 1" },
  { codigo: "R02", clave: "RA2", nombre: "RANCHO 2" },
  { codigo: "R03", clave: "RA3", nombre: "RANCHO 3" },
  { codigo: "R04", clave: "RA4", nombre: "RANCHO 4" },
  { codigo: "R05", clave: "GON", nombre: "GON" },
  { codigo: "R06", clave: "CAN", nombre: "CANAL" },
  { codigo: "R07", clave: "CA1", nombre: "CARRETERA 1" },
  { codigo: "R08", clave: "CA2", nombre: "CARRETERA 2" },
  { codigo: "R09", clave: "R50", nombre: "EL 50" },
  { codigo: "R10", clave: "R51", nombre: "EL 51" },
  { codigo: "R11", clave: "R53", nombre: "EL 53" },
  { codigo: "R12", clave: "SF1", nombre: "SAN FELIPE 1" },
  { codigo: "R13", clave: "SF2", nombre: "SAN FELIPE 2" },
  { codigo: "R14", clave: "SF3", nombre: "SAN FELIPE 3" },
  { codigo: "R15", clave: "SF4", nombre: "SAN FELIPE 4" },
  { codigo: "R16", clave: "DJ1", nombre: "DON JOSE 1" },
  { codigo: "R17", clave: "DJ2", nombre: "DON JOSE 2" },
  { codigo: "R18", clave: "DJ3", nombre: "DON JOSE 3" },
  { codigo: "R19", clave: "TUL", nombre: "TULO" },
  { codigo: "R20", clave: "GU1", nombre: "GUERO 1" },
  { codigo: "R21", clave: "GU2", nombre: "GUERO 2" },
  { codigo: "R22", clave: "MAR", nombre: "MARCOS" },
  { codigo: "R23", clave: "RNJ", nombre: "RANCHO NARANJO" },
];
const nombreUbicacion = (codigo) => {
  if (!codigo) return "";
  const u = UBICACIONES_CATALOG.find(x => x.codigo === codigo);
  return u ? `${u.nombre} (${u.clave})` : codigo;
};

/* ════════════ ADMIN PARCELAS (ranchos + parcelas + fotos + ciclo fenológico) ════════════ */
function AdminParcelas({ data, add, upd, del, onBack, session }) {
  const [mapaSel, setMapaSel] = useState(null); // {lat, lng, titulo, aplicar(la, ln)}
  const [tab, setTab] = useState("lista");
  const [editId, setEditId] = useState(null);
  const renglones = useRenglonesConCiclo(data), porParcela = useMemo(() => porParcelaYCiclo(renglones), [renglones]);
  const trabajosDe = useMemo(() => { const m = new Map(), ya = new Set(); for (const r of renglones) if (r.parcelaId && r.tipo === "costo" && !ya.has(r.id)) { ya.add(r.id); m.set(r.parcelaId, (m.get(r.parcelaId) || 0) + 1); } return m; }, [renglones]);
  const FORM0 = { nombre: "", ranchoId: data.ranchos[0]?.id || "", ubicacionId: "", cultivo: "", hectareas: 10, emoji: "🌾", lat: "", lng: "", foto: null, cicloFenologico: [] };
  const [form, setForm] = useState(FORM0);
  const [fenForm, setFenForm] = useState({ mes: mesActual(), actividad: "Siembra", cultivo: "" });
  const [ranchoForm, setRanchoForm] = useState({ nombre: "", hectareas: 100, lat: "", lng: "" });
  const [editRancho, setEditRancho] = useState(null);
  const [diceP, setDiceP] = useState("");
  const fileRef = useRef(null);
  const editFileRef = useRef(null);
  const emojis = ["🌽", "🌾", "🫘", "🌶️", "🧅", "🥕", "🌱", "🍅", "🫑", "🌿"];
  const tiposAct = [...ACTIVIDADES_DE_FABRICA.filter(a => a.ambito === "campo").map(a => a.nombre), "Otro"];
  const editP = data.parcelas.find(x => x.id === editId);

  const handleFoto = (e, parcelaId) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => {
      if (parcelaId) { const p = data.parcelas.find(x => x.id === parcelaId); if (p) upd("parcelas", { ...p, foto: ev.target.result }); }
      else setForm(f => ({ ...f, foto: ev.target.result }));
    };
    reader.readAsDataURL(file);
  };
  const addFeno = pid => {
    const p = data.parcelas.find(x => x.id === pid);
    if (!p) return;
    upd("parcelas", { ...p, cicloFenologico: [...(p.cicloFenologico || []), { mes: fenForm.mes, actividad: fenForm.actividad, cultivo: fenForm.cultivo || p.cultivo }] });
  };
  const delFeno = (pid, idx) => {
    const p = data.parcelas.find(x => x.id === pid);
    if (!p) return;
    upd("parcelas", { ...p, cicloFenologico: p.cicloFenologico.filter((_, i) => i !== idx) });
  };

  return (
    <div>
      <div className="top-bar"><button className="btn-ghost" onClick={onBack}>‹</button><h2>Alta de ranchos y parcelas</h2></div>
      <div className="tabs-pill">
        {["lista", "nueva parcela", "nuevo rancho"].map(t => (
          <button key={t} className={`tab-pill${tab === t ? " active" : ""}`} onClick={() => { setTab(t); setEditId(null); setDiceP(""); }}>{t.charAt(0).toUpperCase() + t.slice(1)}</button>
        ))}
      </div>

      {tab === "lista" && !editId && (
        <div className="section-pad">
          {data.ranchos.length === 0 && <div className="text-muted text-sm" style={{ textAlign: "center", padding: "24px 0" }}>Todavía no hay ranchos. Empieza por «Nuevo rancho» y después da de alta sus parcelas.</div>}
          {data.ranchos.length > 0 && data.parcelas.length === 0 && <div className="text-muted text-sm" style={{ textAlign: "center", padding: "24px 0" }}>Ya hay rancho. Falta dar de alta sus parcelas en «Nueva parcela».</div>}
          {data.ranchos.map(r => (
            <div key={r.id} className="card">
              <div className="flex-b mb-3">
                <div><div className="font-bold font-syne" style={{ fontSize: 16 }}><Ic e="🏡" /> {r.nombre}</div><div className="text-xs text-muted">{delRanchoEnPalabras(r, data.parcelas)}</div></div>
              </div>
              {data.parcelas.filter(p => p.ranchoId === r.id && p.activo !== false).map(p => {
                // Lo mismo que Reportes → Por parcela: sus trabajos y también sus gastos (23 dic: aquí sólo contaba los trabajos).
                const suyo = porParcela.get(p.id), trabajos = trabajosDe.get(p.id) || 0, siembra = siembraActiva(data, p.id);
                return (
                  <div key={p.id} className="list-item" onClick={() => setEditId(p.id)} style={{ cursor: "pointer" }}>
                    <div className="li-icon"><Ic e={p.foto ? <Foto src={p.foto} alt="" /> : p.emoji} /></div>
                    <div className="li-body">
                      <div className="li-title">{p.nombre}</div>
                      <div className="li-sub">{[siembra?.estado === "activa" ? nombreDeSiembra(data, siembra) : p.cultivo, Number(p.hectareas) > 0 ? `${fmtN(p.hectareas)} ha` : "faltan sus hectáreas", p.ubicacionId ? nombreUbicacion(p.ubicacionId) : "", trabajos ? `${fmtN(trabajos)} ${trabajos === 1 ? "registro" : "registros"} de costo` : "sin costos todavía"].filter(Boolean).join(" · ")}</div>
                    </div>
                    <div className="li-right"><div className="li-val">{fmt(suyo?.costo || 0)}</div><div className="li-val-sub">editar ›</div></div>
                  </div>
                );
              })}
            </div>
          ))}
          {data.parcelas.some(p => p.activo === false) && (
            <div className="card" aria-label="Parcelas que ya no se trabajan">
              <div className="card-title">Ya no se trabajan ({data.parcelas.filter(p => p.activo === false).length})</div>
              <div className="text-xs text-muted" style={{ marginBottom: 6 }}>Ya no salen en las listas para escoger. Todo lo que se registró en ellas sigue contando igual.</div>
              {data.parcelas.filter(p => p.activo === false).map(p => (
                <div key={p.id} className="list-item">
                  <div className="li-body"><div className="li-title">{p.nombre}</div><div className="li-sub">{p.fuera?.desde ? `Desde el ${fechaCorta(p.fuera.desde)}` : ""}{p.fuera?.motivo ? ` · ${p.fuera.motivo}` : ""}{p.fuera?.por ? ` · lo dijo ${p.fuera.por}` : ""}</div></div>
                  <button className="btn btn-outline btn-sm" style={{ flex: "0 0 auto" }} aria-label={`Volver a trabajar ${p.nombre}`} onClick={() => { const r = volverAUsar(p, { quien: session, hoy: fechaLocal() }); if (r.ok) upd("parcelas", r.registro); }}>Volver a trabajarla</button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === "lista" && editId && editP && (
        <div className="section-pad">
          <div className="flex-b mb-3">
            <button className="btn btn-outline btn-sm" onClick={() => setEditId(null)}>‹ Volver</button>
            <span className="font-bold font-syne" style={{ fontSize: 15 }}>{editP.nombre}</span>
          </div>
          <input ref={editFileRef} type="file" accept="image/*" style={{ display: "none" }} onChange={e => handleFoto(e, editId)} />
          {editP.foto
            ? <div style={{ position: "relative", marginBottom: 12 }}>
                <Foto src={editP.foto} alt="" className="parcela-foto" />
              </div>
            : <div className="foto-ph" onClick={() => editFileRef.current?.click()}>
                <span style={{ fontSize: 36 }}><Ic e="📷" /></span>
                <span className="text-muted text-sm">Toca para agregar foto de la parcela</span>
              </div>
          }
          <button className="btn btn-outline mb-3" onClick={() => editFileRef.current?.click()}><Ic e="📷" /> {editP.foto ? "Cambiar foto" : "Agregar foto"}</button>
          {[["Nombre", "nombre"], ["Cultivo", "cultivo"], ["Hectáreas", "hectareas"]].map(([lb, k]) => (
            <div key={k} className="form-group">
              <label className="form-label">{lb}</label>
              <input type={k === "hectareas" ? "number" : "text"} className="inp" value={editP[k] || ""} onChange={e => upd("parcelas", { ...editP, [k]: k === "hectareas" ? parseFloat(e.target.value) || 0 : e.target.value })} />
            </div>
          ))}
          <div className="form-group">
            <label className="form-label"><Ic e="📍" /> Ubicación</label>
            <select className="inp" value={editP.ubicacionId || ""} onChange={e => upd("parcelas", { ...editP, ubicacionId: e.target.value })}>
              <option value="">— Sin ubicación asignada —</option>
              {UBICACIONES_CATALOG.map(u => <option key={u.codigo} value={u.codigo}>{u.nombre} ({u.clave})</option>)}
            </select>
          </div>
          {mapaSel && <SelectorMapa lat={mapaSel.lat} lng={mapaSel.lng} titulo={mapaSel.titulo} onClose={() => setMapaSel(null)} onSelect={(la, ln) => { mapaSel.aplicar(la, ln); setMapaSel(null); }} />}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
            <div className="form-group">
              <label className="form-label">Latitud GPS</label>
              <input type="number" step="0.0001" className="inp" placeholder="29.0900" value={editP.lat || ""} onChange={e => upd("parcelas", { ...editP, lat: parseFloat(e.target.value) || "" })} />
            </div>
            <div className="form-group">
              <label className="form-label">Longitud GPS</label>
              <input type="number" step="0.0001" className="inp" placeholder="-111.0400" value={editP.lng || ""} onChange={e => upd("parcelas", { ...editP, lng: parseFloat(e.target.value) || "" })} />
            </div>
          </div>
          <button className="btn btn-outline btn-sm" style={{ width: "100%", marginBottom: 10 }} onClick={() => setMapaSel({ lat: editP.lat, lng: editP.lng, titulo: editP.nombre, aplicar: (la, ln) => upd("parcelas", { ...editP, lat: la, lng: ln }) })}><Ic e="🛰️" /> Elegir en mapa satelital</button>
          <div className="form-group">
            <label className="form-label">Emoji</label>
            <div className="pill-group">
              {emojis.map(em => <button key={em} className={`pill${editP.emoji === em ? " active" : ""}`} style={{ padding: "8px 12px", fontSize: 20 }} onClick={() => upd("parcelas", { ...editP, emoji: em })}><Ic e={em} /></button>)}
            </div>
          </div>
          <div className="divider" />
          <div className="card-title">Ciclo Fenológico</div>
          <div className="text-xs text-muted mb-3">Define qué actividad va cada mes — el sistema la sugiere automáticamente a los trabajadores</div>
          {[...(editP.cicloFenologico || [])].sort((a, b) => a.mes - b.mes).map((ev, i) => (
            <div key={i} className="ins-chip">
              <span style={{ fontSize: 18 }}><Ic e="📅" /></span>
              <div className="ic-body"><div className="ic-name">{MESES[ev.mes - 1]} — {ev.actividad}</div><div className="ic-qty">{ev.cultivo}</div></div>
              <button className="ic-del" onClick={() => delFeno(editId, editP.cicloFenologico.indexOf(ev))}>✕</button>
            </div>
          ))}
          <div className="card" style={{ background: "rgba(228,178,63,.04)", border: "1px solid rgba(228,178,63,.15)", marginTop: 10 }}>
            <div className="text-xs text-muted mb-2 font-bold">+ AGREGAR EVENTO AL CICLO</div>
            <div className="form-group">
              <label className="form-label">Mes</label>
              <div className="feno-months">
                {MESES.map((m, i) => <span key={i} className={`feno-month${fenForm.mes === i + 1 ? " active" : ""}`} onClick={() => setFenForm(f => ({ ...f, mes: i + 1 }))}>{m}</span>)}
              </div>
            </div>
            <div className="form-group">
              <label className="form-label">Actividad</label>
              <select className="inp" value={fenForm.actividad} onChange={e => setFenForm(f => ({ ...f, actividad: e.target.value }))}>
                {tiposAct.map(t => <option key={t}>{t}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Cultivo (opcional)</label>
              <input className="inp" placeholder={editP.cultivo} value={fenForm.cultivo} onChange={e => setFenForm(f => ({ ...f, cultivo: e.target.value }))} />
            </div>
            <button className="btn btn-accent" onClick={() => addFeno(editId)}>+ Agregar al ciclo</button>
          </div>
          <div className="mt-3">
            <button className="btn btn-outline mb-3" aria-label={`Ya no se trabaja ${editP.nombre}`} onClick={async () => {
              const motivo = await pedirTexto(`¿Por qué ya no se trabaja ${editP.nombre}? (por ejemplo: ya no nos la rentan). Deja de salir en las listas; lo que ya se registró en ella sigue contando.`, "Ya no nos la rentan");
              if (motivo == null) return;
              const r = dejarDeUsar(editP, { motivo, quien: session, hoy: fechaLocal() }); if (!r.ok) { avisar(r.dice); return; }
              upd("parcelas", r.registro); setEditId(null); avisar(`${editP.nombre} ya no sale en las listas. Está al final de esta pantalla, en «Ya no se trabajan», por si regresa.`);
            }}>Ya no se trabaja (ya no se renta)</button>
            <button className="btn btn-danger" onClick={async () => { const u = usoDeParcela(data, editId); if (u.usada) { avisar(u.dice); return; } if ((await preguntar("¿Eliminar parcela? No tiene nada registrado."))) { del("parcelas", editId); setEditId(null); } }}><Ic e="🗑" /> Eliminar Parcela</button>
          </div>
        </div>
      )}

      {tab === "nueva parcela" && (
        <div className="section-pad">
          <div className="card ab">
            <div className="card-title">Nueva Parcela</div>
            <input ref={fileRef} type="file" accept="image/*" style={{ display: "none" }} onChange={e => handleFoto(e, null)} />
            {form.foto
              ? <Foto src={form.foto} alt="" className="parcela-foto" />
              : <div className="foto-ph" onClick={() => fileRef.current?.click()}><span style={{ fontSize: 36 }}><Ic e="📷" /></span><span className="text-muted text-sm">Agregar foto (opcional)</span></div>}
            <div className="form-group">
              <label className="form-label">Rancho</label>
              <select className="inp" value={form.ranchoId} onChange={e => setForm(f => ({ ...f, ranchoId: e.target.value }))}>
                {data.ranchos.map(r => <option key={r.id} value={r.id}>{r.nombre}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label"><Ic e="📍" /> Ubicación</label>
              <select className="inp" value={form.ubicacionId} onChange={e => setForm(f => ({ ...f, ubicacionId: e.target.value }))}>
                <option value="">— Sin ubicación asignada —</option>
                {UBICACIONES_CATALOG.map(u => <option key={u.codigo} value={u.codigo}>{u.nombre} ({u.clave})</option>)}
              </select>
            </div>
            {[["Nombre de la parcela", "text", "nombre"], ["Cultivo principal", "text", "cultivo"], ["Hectáreas", "number", "hectareas"]].map(([lb, t, k]) => (
              <div key={k} className="form-group"><label className="form-label">{lb}</label><input type={t} className="inp" value={form[k]} onChange={e => setForm(f => ({ ...f, [k]: t === "number" ? parseFloat(e.target.value) || 0 : e.target.value }))} /></div>
            ))}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
              <div className="form-group">
                <label className="form-label">Latitud GPS</label>
                <input type="number" step="0.0001" className="inp" placeholder="29.0900" value={form.lat} onChange={e => setForm(f => ({ ...f, lat: e.target.value }))} />
              </div>
              <div className="form-group">
                <label className="form-label">Longitud GPS</label>
                <input type="number" step="0.0001" className="inp" placeholder="-111.0400" value={form.lng} onChange={e => setForm(f => ({ ...f, lng: e.target.value }))} />
              </div>
            </div>
            <button className="btn btn-outline btn-sm" style={{ width: "100%", marginBottom: 10 }} onClick={() => setMapaSel({ lat: form.lat, lng: form.lng, titulo: form.nombre || "Nueva parcela", aplicar: (la, ln) => setForm(f => ({ ...f, lat: la, lng: ln })) })}><Ic e="🛰️" /> Elegir en mapa satelital</button>
            <div className="form-group">
              <label className="form-label">Emoji identificador</label>
              <div className="pill-group">
                {emojis.map(em => <button key={em} className={`pill${form.emoji === em ? " active" : ""}`} style={{ padding: "8px 12px", fontSize: 20 }} onClick={() => setForm(f => ({ ...f, emoji: em }))}><Ic e={em} /></button>)}
              </div>
            </div>
            {diceP && <div className="text-sm" style={{ color: "var(--red)", marginBottom: 8 }}>{diceP}</div>}
            <button className="btn btn-accent" onClick={() => {
              const r = revisarParcela(form, data.parcelas, data.ranchos);
              if (!r.ok) { setDiceP(r.dice); return; }
              const lat = parseFloat(form.lat) || null;
              const lng = parseFloat(form.lng) || null;
              add("parcelas", { ...form, nombre: r.nombre, cultivo: r.cultivo, ranchoId: r.ranchoId, lat, lng, id: `p${unico()}` });
              setForm({ ...FORM0, ranchoId: r.ranchoId }); setDiceP("");
              setTab("lista");
            }}>Crear Parcela</button>
          </div>
        </div>
      )}

      {tab === "nuevo rancho" && (
        <div className="section-pad">
          <div className="card ab">
            <div className="card-title">Nuevo Rancho</div>
            {[["Nombre del rancho", "text", "nombre"], ["Hectáreas totales", "number", "hectareas"]].map(([lb, t, k]) => (
              <div key={k} className="form-group"><label className="form-label">{lb}</label><input type={t} className="inp" value={ranchoForm[k]} onChange={e => setRanchoForm(f => ({ ...f, [k]: t === "number" ? parseFloat(e.target.value) || 0 : e.target.value }))} /></div>
            ))}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
              <div className="form-group">
                <label className="form-label">Latitud GPS</label>
                <input type="number" step="0.0001" className="inp" placeholder="29.0900" value={ranchoForm.lat} onChange={e => setRanchoForm(f => ({ ...f, lat: e.target.value }))} />
              </div>
              <div className="form-group">
                <label className="form-label">Longitud GPS</label>
                <input type="number" step="0.0001" className="inp" placeholder="-111.0400" value={ranchoForm.lng} onChange={e => setRanchoForm(f => ({ ...f, lng: e.target.value }))} />
              </div>
            </div>
            <button className="btn btn-outline btn-sm" style={{ width: "100%", marginBottom: 10 }} onClick={() => setMapaSel({ lat: ranchoForm.lat, lng: ranchoForm.lng, titulo: ranchoForm.nombre || "Nuevo rancho", aplicar: (la, ln) => setRanchoForm(f => ({ ...f, lat: la, lng: ln })) })}><Ic e="🛰️" /> Elegir en mapa satelital</button>
            <div className="text-xs text-muted mb-3" style={{ marginTop: -6 }}>Coordenadas GPS opcionales. Puedes obtenerlas en Google Maps.</div>
            {diceP && <div className="text-sm" style={{ color: "var(--red)", marginBottom: 8 }}>{diceP}</div>}
            <button className="btn btn-accent" onClick={() => {
              const r = revisarRancho(ranchoForm, data.ranchos);
              if (!r.ok) { setDiceP(r.dice); return; }
              const lat = parseFloat(ranchoForm.lat) || null;
              const lng = parseFloat(ranchoForm.lng) || null;
              add("ranchos", { ...ranchoForm, nombre: r.nombre, lat, lng, id: `r${unico()}` });
              setRanchoForm({ nombre: "", hectareas: 100, lat: "", lng: "" }); setDiceP("");
            }}>Crear Rancho</button>
          </div>
          <div className="card">
            <div className="card-title">Ranchos registrados</div>
            {data.ranchos.map(r => (
              <div key={r.id} className="list-item">
                <div className="li-icon"><Ic e="🏡" /></div>
                <div className="li-body"><div className="li-title">{r.nombre}</div><div className="li-sub">{delRanchoEnPalabras(r, data.parcelas)}</div></div>
                <div style={{ display: "flex", gap: 6 }}>
                  <button className="btn-ghost" style={{ padding: 4, fontSize: 14 }} onClick={() => setEditRancho(r)}><Ic e="✏️" /></button>
                  <button className="btn-ghost" style={{ color: "var(--red)", padding: 4 }} onClick={async () => { const n = data.parcelas.filter(p => p.ranchoId === r.id).length; if (n) { avisar(`No se puede eliminar: tiene ${n} parcela${n === 1 ? "" : "s"}. Un rancho con parcelas no se elimina.`); return; } if ((await preguntar("¿Eliminar rancho? No tiene parcelas."))) del("ranchos", r.id); }}><Ic e="🗑" /></button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
      {editRancho && (
        <EditorRegistro
          seccion="ranchos" registro={editRancho} titulo={editRancho.nombre} upd={upd}
          campos={[
            ["nombre", "Nombre del rancho", "text"],
            ["hectareas", "Hectáreas", "number"],
            ["lat", "Latitud GPS", "number"],
            ["lng", "Longitud GPS", "number"],
          ]}
          onClose={() => setEditRancho(null)}
        />
      )}
    </div>
  );
}


/* ════════════ SELECTOR DE UBICACIÓN EN MAPA SATELITAL ════════════ */
/* Usa Leaflet (cargado por CDN en index.html) con imágenes satelitales de
   Esri World Imagery — gratis, sin llaves de API. Toca el mapa para poner
   el pin sobre la parcela y listo. También acepta coordenadas pegadas de
   Google Maps ("22.7709, -102.5832"). Necesita internet para ver el mapa. */
function SelectorMapa({ lat, lng, titulo, onSelect, onClose }) {
  const mapRef = useRef(null);
  const [punto, setPunto] = useState(lat && lng ? { lat: parseFloat(lat), lng: parseFloat(lng) } : null);
  const [pegado, setPegado] = useState("");
  const puntoRef = useRef(punto);
  puntoRef.current = punto;

  useEffect(() => {
    const L = window.L;
    if (!L || !mapRef.current) return;
    const inicio = puntoRef.current || { lat: 22.75, lng: -102.55 }; // Zacatecas por defecto
    const map = L.map(mapRef.current).setView([inicio.lat, inicio.lng], puntoRef.current ? 16 : 12);
    L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", {
      maxZoom: 19, attribution: "Imágenes Esri",
    }).addTo(map);
    let marker = puntoRef.current
      ? L.circleMarker([inicio.lat, inicio.lng], { radius: 10, color: "#7ec832", fillColor: "#7ec832", fillOpacity: 0.6, weight: 3 }).addTo(map)
      : null;
    map.on("click", (ev) => {
      const p = { lat: Math.round(ev.latlng.lat * 1e6) / 1e6, lng: Math.round(ev.latlng.lng * 1e6) / 1e6 };
      setPunto(p);
      if (marker) marker.setLatLng([p.lat, p.lng]);
      else marker = L.circleMarker([p.lat, p.lng], { radius: 10, color: "#7ec832", fillColor: "#7ec832", fillOpacity: 0.6, weight: 3 }).addTo(map);
    });
    setTimeout(() => map.invalidateSize(), 150);
    return () => map.remove();
  }, []);

  const pegarCoords = (txt) => {
    setPegado(txt);
    const m = String(txt).match(/(-?\d{1,3}\.\d+)[,\s]+(-?\d{1,3}\.\d+)/);
    if (m) setPunto({ lat: parseFloat(m[1]), lng: parseFloat(m[2]) });
  };

  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 9000, background: "rgba(0,0,0,.75)", display: "flex", flexDirection: "column", padding: 10 }}>
      <div className="card" style={{ flex: 1, display: "flex", flexDirection: "column", padding: 12, margin: 0, overflow: "hidden" }}>
        <div className="flex-b" style={{ marginBottom: 8 }}>
          <div className="font-bold"><Ic e="📍" /> {titulo || "Ubicar en el mapa"}</div>
          <button className="btn-ghost" onClick={onClose}>✕</button>
        </div>
        {!window.L ? (
          <div className="text-sm text-muted" style={{ padding: 20, textAlign: "center" }}>
            El mapa necesita internet para cargar la primera vez. Conéctate e inténtalo de nuevo, o pega las coordenadas abajo.
          </div>
        ) : (
          <div ref={mapRef} style={{ flex: 1, borderRadius: 10, minHeight: 240 }} />
        )}
        <div className="text-xs text-muted" style={{ margin: "8px 0 4px" }}>
          Toca el mapa para poner el pin sobre la parcela — o pega coordenadas de Google Maps:
        </div>
        <input className="inp" placeholder="Ej: 22.7709, -102.5832" value={pegado} onChange={e => pegarCoords(e.target.value)} style={{ marginBottom: 8 }} />
        <div className="gap-row">
          <button className="btn btn-outline" onClick={onClose}>Cancelar</button>
          <button className="btn btn-accent" disabled={!punto} onClick={() => punto && onSelect(punto.lat, punto.lng)}>
            {punto ? `✓ Usar ${punto.lat.toFixed(5)}, ${punto.lng.toFixed(5)}` : "Toca el mapa primero"}
          </button>
        </div>
      </div>
    </div>
  );
}

export default AdminParcelas;

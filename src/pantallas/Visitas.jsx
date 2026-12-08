// LAS VISITAS A PUNTOS DE UNA PARCELA (src/visitas.js). Las propone el satélite; quien va toma las fotos guiadas en cada
// punto (el teléfono revisa antes de guardar si salió borrosa u oscura), dice lo que vio, y Fito escribe su diagnóstico.
import { useEffect, useMemo, useRef, useState } from "react";
import { contenidoDeArchivo } from "../almacenArchivos.js";
import { leerConIA } from "../lectorPapeles.js";
import { today, quienDe, Foto } from "../piezas.jsx";
import { visitasDe, nuevaMuestra, nuevoDiagnostico, nuevaHipotesis, revisarFoto, distanciaM, rumbo, rumboEnPalabras, LO_QUE_SE_VE } from "../visitas.js";

const ESTADO = { por_visitar: "Falta ir", por_revisar: "Falta el diagnóstico", con_diagnostico: "Con diagnóstico" };
// Qué foto toca, en orden: lo que la persona tiene que ver para que la foto sirva.
const GUIA = ["La planta completa, a un paso de distancia", "La base y el cuello de la planta, de cerca", "Una hoja de cerca (por los dos lados si se puede)", "La raíz o el bulbo, si se puede arrancar una"];

async function revisar(dataUrl) {
  const img = new Image(); img.src = dataUrl; await img.decode();
  const w = 160, h = Math.max(1, Math.round((img.height / img.width) * 160)), c = document.createElement("canvas"); c.width = w; c.height = h;
  const ctx = c.getContext("2d"); ctx.drawImage(img, 0, 0, w, h);
  const d = ctx.getImageData(0, 0, w, h).data, g = new Uint8Array(w * h);
  for (let i = 0; i < g.length; i++) g[i] = Math.round(0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2]);
  return revisarFoto(g, w, h);
}
const leer = (f) => new Promise((ok) => { const r = new FileReader(); r.onload = (e) => ok(e.target.result); r.readAsDataURL(f); });

function Visitas({ data, add, session, onClose }) {
  const visitas = useMemo(() => visitasDe(data.eventos || []), [data.eventos]);
  const [abierta, setAbierta] = useState(null), [punto, setPunto] = useState(null);
  const [fotos, setFotos] = useState([]), [vio, setVio] = useState([]), [nota, setNota] = useState(""), [dice, setDice] = useState(""), [revisando, setRevisando] = useState(false);
  const [yo, setYo] = useState(null), [diag, setDiag] = useState("");
  const puedeDiagnosticar = ["admin", "agronomo"].includes(session?.role);
  const vigila = useRef(null);
  useEffect(() => {
    if (!punto || !navigator.geolocation) return;
    vigila.current = navigator.geolocation.watchPosition(p => setYo({ lat: p.coords.latitude, lng: p.coords.longitude, precision: Math.round(p.coords.accuracy) }), () => setYo(null), { enableHighAccuracy: true, maximumAge: 5000 });
    return () => { if (vigila.current != null) navigator.geolocation.clearWatch(vigila.current); };
  }, [punto?.n, abierta]);   // eslint-disable-line
  const v = visitas.find(x => x.id === abierta);
  const parcela = (id) => (data.parcelas || []).find(p => p.id === id)?.nombre || "parcela";
  const agregarFoto = async (file) => {
    if (!file) return; setRevisando(true); setDice("");
    try {
      const url = await leer(file), r = await revisar(url);
      if (!r.sirve) setDice(`${r.problemas.join(" ")} Tómala otra vez.`); else setFotos(f => [...f, url]);
    } catch { setDice("No se pudo leer la foto. Tómala otra vez."); }
    setRevisando(false);
  };
  const guardarMuestra = () => {
    const r = nuevaMuestra({ visitaId: v.id, punto: punto.n, fotos, vio, nota, donde: yo, quien: quienDe(session), cuando: new Date().toISOString(), fecha: today() });
    if (!r.ok) { setDice(r.dice); return; }
    add("eventos", r.evento); setPunto(null); setFotos([]); setVio([]); setNota(""); setDice("");
  };
  // La IA sólo cuando alguien la pide (admin o agrónomo), una foto a la vez, con el tope del mes. Lo que diga es hipótesis.
  const [pidiendo, setPidiendo] = useState(null);
  const pedirIA = async (m, cultivo) => {
    setPidiendo(m.id); setDice("");
    try {
      const url = await contenidoDeArchivo(m.fotos[0]);
      if (!url || !/^data:image\//.test(String(url))) { setDice("Todavía no está la foto en este aparato ni en la nube: puede que no haya subido del teléfono que la tomó. Prueba cuando ese teléfono tenga señal."); setPidiendo(null); return; }
      const [cab, b64] = String(url).split(","), tipoMedio = (/data:([^;]+)/.exec(cab) || [])[1] || "image/jpeg";
      const r = await leerConIA({ imagenBase64: b64, tipoMedio, tipo: "planta", pistaEmisor: cultivo, operacion: "planta", origen: m.id });
      if (!r.ok) { setDice(r.dice); setPidiendo(null); return; }
      const h = nuevaHipotesis({ visitaId: v.id, muestraId: m.id, lectura: r, quien: quienDe(session), cuando: new Date().toISOString(), fecha: today() });
      if (h.ok) add("eventos", h.evento); else setDice(h.dice);
    } catch (e) { setDice(`No se pudo pedir a la IA (${e?.message || e}).`); }
    setPidiendo(null);
  };
  const guardarDiag = () => { const r = nuevoDiagnostico({ visitaId: v.id, dice: diag, quien: quienDe(session), cuando: new Date().toISOString(), fecha: today() }); if (!r.ok) { setDice(r.dice); return; } add("eventos", r.evento); setDiag(""); setDice(""); };

  if (v && punto) {
    const lejos = yo ? Math.round(distanciaM(yo, punto)) : null;
    const toca = GUIA[Math.min(fotos.length, GUIA.length - 1)];
    return (<div>
      <div className="top-bar"><button className="btn-ghost" onClick={() => { setPunto(null); setFotos([]); setVio([]); setDice(""); }} aria-label="Regresar">‹</button><h2>Punto {punto.n} · {parcela(v.parcelaId)}</h2></div>
      <div className="section-pad">
        <div className="card" aria-label="Cómo llegar">
          <div className="text-sm"><b>{punto.tipo === "sano" ? "Punto sano, para comparar" : "Zona que se ve más baja"}</b></div>
          <div className="text-sm">{yo ? (lejos <= 15 ? "Ya estás en el punto." : `A ${lejos} m hacia el ${rumboEnPalabras(rumbo(yo, punto))}.`) : "Buscando dónde estás…"}{yo ? <span className="text-xs text-muted"> (precisión {yo.precision} m)</span> : null}</div>
        </div>
        <div className="card captura">
          <div className="card-title">Antes de la foto: ¿qué ves?</div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>{Object.entries(LO_QUE_SE_VE).map(([k, t]) => <label key={k} className="text-sm" style={{ display: "flex", gap: 4, alignItems: "center", border: "1px solid var(--border)", borderRadius: 50, padding: "4px 10px" }}><input type="checkbox" checked={vio.includes(k)} onChange={e => setVio(x => e.target.checked ? [...x.filter(y => k === "nada" ? false : y !== "nada"), k] : x.filter(y => y !== k))} />{t}</label>)}</div>
          <div className="card-title" style={{ marginTop: 12 }}>Fotos ({fotos.length} de {v.fotos})</div>
          {fotos.length < v.fotos && <div className="text-sm" style={{ marginBottom: 6 }}>Ahora: <b>{toca}</b>. De espaldas al sol, con la mano o una pluma al lado para que se vea el tamaño.</div>}
          <label className="btn btn-outline btn-sm"><input type="file" accept="image/*" capture="environment" aria-label="Tomar foto de la planta" style={{ display: "none" }} onChange={e => agregarFoto(e.target.files?.[0])} />{revisando ? "Revisando la foto…" : "Tomar foto"}</label>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 6 }}>{fotos.map((f, i) => <Foto key={i} src={f} alt="" style={{ width: 64, height: 64, objectFit: "cover", borderRadius: 8 }} />)}</div>
          <div className="form-group" style={{ marginTop: 8 }}><label className="form-label">Nota (opcional)</label><input className="inp" aria-label="Nota de la muestra" value={nota} onChange={e => setNota(e.target.value)} /></div>
          {dice && <div className="text-sm" role="alert" style={{ color: "var(--gold)", marginBottom: 6 }}>{dice}</div>}
          <button className="btn btn-accent" onClick={guardarMuestra}>Guardar este punto</button>
        </div>
      </div>
    </div>);
  }

  if (v) return (<div>
    <div className="top-bar"><button className="btn-ghost" onClick={() => { setAbierta(null); setDice(""); }} aria-label="Regresar">‹</button><h2>Visita · {parcela(v.parcelaId)}</h2></div>
    <div className="section-pad">
      <div className="card"><div className="text-sm">La pidió {v.pidio} el {v.fecha}{v.lectura?.dia ? `, por la pasada del satélite del ${v.lectura.dia}` : ""}. {ESTADO[v.estado]}.</div>
        <div className="text-xs text-muted">El satélite sólo dijo dónde ver: lo que tiene la planta lo dice quien la ve.</div></div>
      {v.puntos.map(p => <div key={p.n} className="card" aria-label={`Punto ${p.n}`}>
        <div className="flex-b"><b>{p.n}. {p.tipo === "sano" ? "Punto sano" : "Zona más baja"}</b>{p.muestras.length ? <span className="text-xs">listo</span> : <button className="btn btn-accent btn-sm" onClick={() => setPunto(p)}>Ir a este punto</button>}</div>
        {p.muestras.map(m => <div key={m.id} style={{ marginTop: 6 }}>
          <div className="text-xs text-muted">{m.quien} · {m.fecha}{m.donde ? ` · a ${Math.round(distanciaM(m.donde, p))} m del punto` : " · sin ubicación"}</div>
          <div className="text-sm">{m.vio.map(k => LO_QUE_SE_VE[k]).join(", ")}{m.nota ? ` · ${m.nota}` : ""}</div>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 4 }}>{m.fotos.map((f, i) => <Foto key={i} src={f} alt="" style={{ width: 64, height: 64, objectFit: "cover", borderRadius: 8 }} />)}</div>
          {m.hipotesis.map((h, i) => <div key={i} className="text-xs" style={{ marginTop: 6, borderLeft: "3px solid var(--border)", paddingLeft: 8 }} aria-label="Sugerencia de la IA">
            <b>Sugerencia de la IA (hipótesis, no diagnóstico):</b> {h.loQueSeVe}
            {h.posibles.map((x, j) => <div key={j}>· {x.que} — confianza {x.confianza}. {x.porque}</div>)}
            {h.queRevisar.length > 0 && <div>Para confirmar: {h.queRevisar.join("; ")}.</div>}
            {h.avisos.length > 0 && <div className="text-muted">{h.avisos.join(" ")}</div>}
          </div>)}
          {puedeDiagnosticar && !m.hipotesis.length && <button className="btn btn-outline btn-sm" style={{ marginTop: 6 }} disabled={pidiendo === m.id} onClick={() => pedirIA(m, (data.parcelas || []).find(x => x.id === v.parcelaId)?.cultivo || "")}>{pidiendo === m.id ? "Preguntando…" : "Pedir sugerencia a la IA (menos de un centavo de dólar)"}</button>}
        </div>)}
      </div>)}
      <div className="card" aria-label="Diagnóstico">
        <div className="card-title">Diagnóstico</div>
        {v.diagnostico ? <div className="text-sm">{v.diagnostico.dice} <span className="text-xs text-muted">— {v.diagnostico.quien}, {v.diagnostico.fecha}</span></div> : <div className="text-sm text-muted">Todavía no hay.</div>}
        {puedeDiagnosticar && <><textarea className="inp" rows={3} style={{ marginTop: 6 }} aria-label="Escribir el diagnóstico" value={diag} onChange={e => setDiag(e.target.value)} placeholder="Lo que tiene, y lo que se va a hacer" />
          {dice && <div className="text-xs" role="alert" style={{ color: "var(--red)" }}>{dice}</div>}
          <button className="btn btn-accent btn-sm" style={{ marginTop: 6 }} onClick={guardarDiag}>{v.diagnostico ? "Cambiar diagnóstico" : "Guardar diagnóstico"}</button></>}
      </div>
    </div>
  </div>);

  return (<div>
    <div className="top-bar"><button className="btn-ghost" onClick={onClose} aria-label="Regresar">‹</button><h2>Visitas</h2></div>
    <div className="section-pad">
      {!visitas.length && <div className="text-sm text-muted" style={{ textAlign: "center", padding: "24px 0" }}>No hay visitas. Se piden desde el satélite de una parcela (Mapa → la parcela → Satélite → «¿Dónde conviene ir a ver?»).</div>}
      {visitas.map(x => <button key={x.id} className="card" style={{ width: "100%", textAlign: "left" }} aria-label={`Visita a ${parcela(x.parcelaId)}`} onClick={() => setAbierta(x.id)}>
        <div className="flex-b"><b>{parcela(x.parcelaId)}</b><span className="text-xs">{ESTADO[x.estado]}</span></div>
        <div className="text-xs text-muted">{x.fecha} · {x.puntos.length} puntos{x.faltan ? ` · faltan ${x.faltan}` : ""}</div>
      </button>)}
    </div>
  </div>);
}
export default Visitas;

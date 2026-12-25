// LAS VISITAS A PUNTOS DE UNA PARCELA (src/visitas.js). Las propone el satélite; quien va toma las fotos guiadas en cada
// punto (el teléfono revisa antes de guardar si salió borrosa u oscura), dice lo que vio, y Fito escribe su diagnóstico.
import { porQue } from "../porQue.js";
import { useEffect, useMemo, useRef, useState } from "react";
import { contenidoDeArchivo } from "../almacenArchivos.js";
import { leerConIA } from "../lectorPapeles.js";
import { today, quienDe, Foto } from "../piezas.jsx";
import { visitasDe, nuevaMuestra, nuevoDiagnostico, nuevaHipotesis, revisarFoto, distanciaM, rumbo, rumboEnPalabras, LO_QUE_SE_VE } from "../visitas.js";
import { rutaDeRevision, nuevaRutina, idDeRutina, nuevaFicha, fichasDe, fichaEnPalabras, SUELOS, AMBIENTES, GUIA_DE_RUTINA } from "../rutina.js";
import { expedientesDeLaSemana, textoDelExpediente, nuevaRecomendacion, nuevaRevision, recomendacionesDe, DECISIONES } from "../expediente.js";
import { fotosParaMandar, pedirOpinion } from "../expedienteRed.js";
import { diaConNombre, fechaDicha, conFechasDichas } from "../calculos.js";

const ESTADO = { por_visitar: "Falta ir", por_revisar: "Falta el diagnóstico", con_diagnostico: "Con diagnóstico", sin_novedad: "Sin novedad" };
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
  // EL RECORRIDO DE RUTINA (rutina.js): a dónde ir hoy y por qué. Empezar una revisión deja (o retoma) la visita de
  // rutina de esa parcela de hoy y abre de una vez las fotos guiadas.
  const ruta = useMemo(() => rutaDeRevision({ parcelas: data.parcelas || [], siembras: data.siembras || [], eventos: data.eventos || [], hoy: today() }), [data.parcelas, data.siembras, data.eventos]);
  const fichas = useMemo(() => fichasDe(data.eventos || []), [data.eventos]);
  const [todas, setTodas] = useState(false), [vista, setVista] = useState("lista"), [suelo, setSuelo] = useState(""), [ambiente, setAmbiente] = useState("");
  const empezarRutina = (parcelaId) => {
    const id = idDeRutina(parcelaId, today());
    if (!(data.eventos || []).some(e => e.id === id)) { const r = nuevaRutina({ parcelaId, quien: quienDe(session), cuando: new Date().toISOString(), fecha: today() }); if (!r.ok) { setDice(r.dice); return; } add("eventos", r.evento); }
    setAbierta(id); setPunto({ n: 1, tipo: "rutina" }); setFotos([]); setVio([]); setNota(""); setDice(""); setSuelo(""); setAmbiente("");
  };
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
    add("eventos", r.evento);
    // De paso, lo que se dijo del suelo o del ambiente de la parcela (sólo si faltaba y alguien lo escogió).
    if (suelo || ambiente) { const f = nuevaFicha({ parcelaId: v.parcelaId, suelo, ambiente, quien: quienDe(session), cuando: new Date().toISOString(), fecha: today() }); if (f.ok) add("eventos", f.evento); }
    if (punto.tipo === "rutina") setAbierta(null);
    setPunto(null); setFotos([]); setVio([]); setNota(""); setDice(""); setSuelo(""); setAmbiente("");
  };
  // LO QUE RECOMIENDA LA IA (expediente.js): se manda cuando alguien lo pide, viendo lo más que puede costar.
  const puedeIA = puedeDiagnosticar;
  const expedientes = useMemo(() => (vista === "ia" ? expedientesDeLaSemana({ data, hoy: today() }) : []), [vista, data]);
  const recomendaciones = useMemo(() => recomendacionesDe(data.eventos || []), [data.eventos]);
  const porRevisarIA = recomendaciones.reduce((s, r) => s + r.porRevisar, 0);
  const [nivel, setNivel] = useState("economico"), [mandando, setMandando] = useState(null), [verTexto, setVerTexto] = useState(null), [editando, setEditando] = useState(null), [otra, setOtra] = useState("");
  const mandarExpediente = async (x) => {
    setMandando(x.parcelaId); setDice("");
    try {
      const { fotos: listas, faltaron } = await fotosParaMandar(x.fotos);
      const r = await pedirOpinion({ expediente: textoDelExpediente(x), fotos: listas, nivel, origen: `${x.parcelaId}:${x.semana}` });
      if (!r.ok) { setDice(r.dice || "La IA no contestó. No se guardó nada."); setMandando(null); return; }
      const ev = nuevaRecomendacion({ expediente: { ...x, fotos: listas }, respuesta: r, nivel, quien: quienDe(session), cuando: new Date().toISOString(), fecha: today() });
      if (ev.ok) { add("eventos", ev.evento); setDice(faltaron ? `Listo. ${faltaron} foto${faltaron === 1 ? "" : "s"} no viaj${faltaron === 1 ? "ó" : "aron"}: todavía no están en este aparato ni en la nube.` : ""); } else setDice(ev.dice);
    } catch (e) { setDice(`No se pudo mandar (${porQue(e)}). No se guardó nada.`); }
    setMandando(null);
  };
  const decidir = (rec, n, decision, texto = "") => {
    const r = nuevaRevision({ recomendacionId: rec.id, n, decision, dice: texto, quien: quienDe(session), cuando: new Date().toISOString(), fecha: today() });
    if (!r.ok) { setDice(r.dice); return; }
    add("eventos", r.evento); setEditando(null); setOtra(""); setDice("");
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
    } catch (e) { setDice(`No se pudo pedir a la IA (${porQue(e)}).`); }
    setPidiendo(null);
  };
  const guardarDiag = () => { const r = nuevoDiagnostico({ visitaId: v.id, dice: diag, quien: quienDe(session), cuando: new Date().toISOString(), fecha: today() }); if (!r.ok) { setDice(r.dice); return; } add("eventos", r.evento); setDiag(""); setDice(""); };

  if (v && punto) {
    const deRutina = punto.tipo === "rutina", ficha = fichas.get(v.parcelaId) || null;
    const lejos = yo && !deRutina ? Math.round(distanciaM(yo, punto)) : null;
    const guia = deRutina ? GUIA_DE_RUTINA : GUIA, toca = guia[Math.min(fotos.length, guia.length - 1)];
    return (<div>
      <div className="top-bar"><button className="btn-ghost" onClick={() => { if (punto.tipo === "rutina") setAbierta(null); setPunto(null); setFotos([]); setVio([]); setDice(""); }} aria-label="Regresar">‹</button><h2>{deRutina ? "Revisión" : `Punto ${punto.n}`} · {parcela(v.parcelaId)}</h2></div>
      <div className="section-pad">
        {deRutina && <div className="card" aria-label="Revisión de rutina">
          <div className="text-sm"><b>Revisión de rutina.</b> Camina la parcela, di lo que ves y toma las {v.fotos} fotos que se piden. {yo ? "La ubicación del teléfono queda anotada." : ""}</div>
          <div className="text-xs text-muted">De esta parcela: {fichaEnPalabras(ficha)}.</div>
          {(!ficha?.suelo || !ficha?.ambiente) && <div className="inp-row" style={{ marginTop: 6 }}>
            {!ficha?.suelo && <div className="form-group" style={{ flex: 1 }}><label className="form-label">Suelo (si lo sabes)</label><select className="inp" aria-label="Tipo de suelo" value={suelo} onChange={e => setSuelo(e.target.value)}><option value="">No sé</option>{Object.entries(SUELOS).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></div>}
            {!ficha?.ambiente && <div className="form-group" style={{ flex: 1 }}><label className="form-label">Está en</label><select className="inp" aria-label="Dónde está el cultivo" value={ambiente} onChange={e => setAmbiente(e.target.value)}><option value="">Sin decir</option>{Object.entries(AMBIENTES).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></div>}
          </div>}
        </div>}
        {!deRutina && <div className="card" aria-label="Cómo llegar">
          <div className="text-sm"><b>{punto.tipo === "sano" ? "Punto sano, para comparar" : "Zona que se ve más baja"}</b></div>
          <div className="text-sm">{yo ? (lejos <= 15 ? "Ya estás en el punto." : `A ${lejos} m hacia el ${rumboEnPalabras(rumbo(yo, punto))}.`) : "Buscando dónde estás…"}{yo ? <span className="text-xs text-muted"> (precisión {yo.precision} m)</span> : null}</div>
        </div>}
        <div className="card captura">
          <div className="card-title">Antes de la foto: ¿qué ves?</div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>{Object.entries(LO_QUE_SE_VE).map(([k, t]) => <label key={k} className="text-sm" style={{ display: "flex", gap: 4, alignItems: "center", border: "1px solid var(--border)", borderRadius: 50, padding: "4px 10px" }}><input type="checkbox" checked={vio.includes(k)} onChange={e => setVio(x => e.target.checked ? [...x.filter(y => k === "nada" ? false : y !== "nada"), k] : x.filter(y => y !== k))} />{t}</label>)}</div>
          <div className="card-title" style={{ marginTop: 12 }}>Fotos ({fotos.length} de {v.fotos})</div>
          {fotos.length < v.fotos && <div className="text-sm" style={{ marginBottom: 6 }}>Ahora: <b>{toca}</b>. De espaldas al sol, con la mano o una pluma al lado para que se vea el tamaño.</div>}
          <label className="btn btn-outline btn-sm"><input type="file" accept="image/*" capture="environment" aria-label="Tomar foto de la planta" style={{ display: "none" }} onChange={e => agregarFoto(e.target.files?.[0])} />{revisando ? "Revisando la foto…" : "Tomar foto"}</label>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 6 }}>{fotos.map((f, i) => <Foto key={i} src={f} alt="" style={{ width: 64, height: 64, objectFit: "cover", borderRadius: 8 }} />)}</div>
          <div className="form-group" style={{ marginTop: 8 }}><label className="form-label">Nota (opcional)</label><input className="inp" aria-label="Nota de la muestra" value={nota} onChange={e => setNota(e.target.value)} /></div>
          {dice && <div className="text-sm" role="alert" style={{ color: "var(--gold)", marginBottom: 6 }}>{dice}</div>}
          <button className="btn btn-accent" onClick={guardarMuestra}>{deRutina ? "Guardar la revisión" : "Guardar este punto"}</button>
        </div>
      </div>
    </div>);
  }

  if (v) return (<div>
    <div className="top-bar"><button className="btn-ghost" onClick={() => { setAbierta(null); setDice(""); }} aria-label="Regresar">‹</button><h2>Visita · {parcela(v.parcelaId)}</h2></div>
    <div className="section-pad">
      <div className="card"><div className="text-sm">{v.clase === "rutina" ? `Revisión de rutina del ${diaConNombre(v.fecha)}, la empezó ${v.pidio}` : `La pidió ${v.pidio} el ${fechaDicha(v.fecha)}${v.lectura?.dia ? `, por la pasada del satélite del ${fechaDicha(v.lectura.dia)}` : ""}`}. {ESTADO[v.estado]}.</div>
        {v.clase !== "rutina" && <div className="text-xs text-muted">El satélite sólo dijo dónde ver: lo que tiene la planta lo dice quien la ve.</div>}</div>
      {v.puntos.map(p => <div key={p.n} className="card" aria-label={`Punto ${p.n}`}>
        <div className="flex-b"><b>{p.tipo === "rutina" ? "Lo que se vio" : `${p.n}. ${p.tipo === "sano" ? "Punto sano" : "Zona más baja"}`}</b>{p.muestras.length ? <span className="text-xs">listo</span> : <button className="btn btn-accent btn-sm" onClick={() => setPunto(p)}>Ir a este punto</button>}</div>
        {p.muestras.map(m => <div key={m.id} style={{ marginTop: 6 }}>
          <div className="text-xs text-muted">{m.quien} · {fechaDicha(m.fecha)}{p.tipo === "rutina" ? (m.donde ? " · con ubicación" : " · sin ubicación") : m.donde ? ` · a ${Math.round(distanciaM(m.donde, p))} m del punto` : " · sin ubicación"}</div>
          <div className="text-sm">{m.vio.map(k => LO_QUE_SE_VE[k]).join(", ")}{m.nota ? ` · ${m.nota}` : ""}</div>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 4 }}>{m.fotos.map((f, i) => <Foto key={i} src={f} alt="" style={{ width: 64, height: 64, objectFit: "cover", borderRadius: 8 }} />)}</div>
          {m.hipotesis.map((h, i) => <div key={i} className="text-xs" style={{ marginTop: 6, borderLeft: "3px solid var(--border)", paddingLeft: 8 }} aria-label="Sugerencia de la IA">
            <b>Sugerencia de la IA (hipótesis, no diagnóstico):</b> {h.loQueSeVe}
            {h.posibles.map((x, j) => <div key={j}>· {x.que} — confianza {x.confianza}. {x.porque}</div>)}
            {h.queRevisar.length > 0 && <div>Para confirmar: {h.queRevisar.join("; ")}.</div>}
            {h.avisos.length > 0 && <div className="text-muted">{h.avisos.join(" ")}</div>}
          </div>)}
          {puedeDiagnosticar && !m.hipotesis.length && <button className="btn btn-outline btn-sm" style={{ marginTop: 6 }} disabled={pidiendo === m.id} onClick={() => pedirIA(m, (data.parcelas || []).find(x => x.id === v.parcelaId)?.cultivo || "")}>{pidiendo === m.id ? "Preguntando…" : "Pedir sugerencia de esta foto"}</button>}
        </div>)}
      </div>)}
      <div className="card" aria-label="Diagnóstico">
        <div className="card-title">Diagnóstico</div>
        {v.diagnostico ? <div className="text-sm">{v.diagnostico.dice} <span className="text-xs text-muted">— {v.diagnostico.quien}, {fechaDicha(v.diagnostico.fecha)}</span></div> : <div className="text-sm text-muted">Todavía no hay.</div>}
        {puedeDiagnosticar && <><textarea className="inp" rows={3} style={{ marginTop: 6 }} aria-label="Escribir el diagnóstico" value={diag} onChange={e => setDiag(e.target.value)} placeholder="Lo que tiene, y lo que se va a hacer" />
          {dice && <div className="text-xs" role="alert" style={{ color: "var(--red)" }}>{dice}</div>}
          <button className="btn btn-accent btn-sm" style={{ marginTop: 6 }} onClick={guardarDiag}>{v.diagnostico ? "Cambiar diagnóstico" : "Guardar diagnóstico"}</button></>}
      </div>
    </div>
  </div>);

  if (vista === "ia" && puedeIA) return (<div>
    <div className="top-bar"><button className="btn-ghost" onClick={() => { setVista("lista"); setDice(""); }} aria-label="Regresar">‹</button><h2>Lo que recomienda la IA</h2></div>
    <div className="section-pad">
      <div className="card"><div className="text-sm">La IA lee el expediente de la semana de una parcela (lo que se vio en los recorridos y sus fotos, lo aplicado, lo regado, los análisis) y <b>propone</b>. Tú revisas cada propuesta con su fundamento y decides: tomarla como viene, modificarla o ignorarla.</div>
        <div className="text-xs text-muted">No es un diagnóstico y no hace nada sola: no manda tareas ni registra aplicaciones. Sólo se analiza cuando tú lo pides.</div></div>
      {dice && <div className="text-sm" role="alert" style={{ color: "var(--gold)", margin: "6px 0" }}>{dice}</div>}
      <div className="card" aria-label="Expedientes de esta semana">
        <div className="flex-b"><div className="card-title">Expedientes de esta semana</div>
          <select className="inp" style={{ width: "auto" }} aria-label="Qué tan a fondo" value={nivel} onChange={e => setNivel(e.target.value)}><option value="economico">Análisis normal</option><option value="superior">Análisis a fondo</option></select></div>
        {!expedientes.length && <div className="text-sm text-muted">Todavía no hay con qué armar un expediente: esta semana ninguna parcela con cultivo tiene revisiones, aplicaciones ni riegos registrados.</div>}
        {expedientes.map(x => <div key={x.parcelaId} style={{ borderTop: "1px solid var(--border)", padding: "8px 0" }} aria-label={`Expediente de ${x.parcela}`}>
          <div className="flex-b"><b>{x.parcela}</b><span className="text-xs text-muted">{x.cultivo}</span></div>
          <div className="text-xs">{x.revisiones.length} revisi{x.revisiones.length === 1 ? "ón" : "ones"} · {Math.min(x.fotos.length, 3)} foto{Math.min(x.fotos.length, 3) === 1 ? "" : "s"}{x.fotosEnTotal > x.fotos.length ? ` (de ${x.fotosEnTotal})` : ""} · {x.aplicaciones.length} aplicaci{x.aplicaciones.length === 1 ? "ón" : "ones"} · {x.riegos.length} riego{x.riegos.length === 1 ? "" : "s"} · {x.analisis.length} análisis</div>
          {x.falta.length > 0 && <div className="text-xs text-muted">Le falta: {x.falta.join(" ")}</div>}
          {(!x.suelo || !x.ambiente) && <div className="inp-row" style={{ marginTop: 4 }}>
            {!x.suelo && <select className="inp" aria-label={`Suelo de ${x.parcela}`} value="" onChange={e => { const f = nuevaFicha({ parcelaId: x.parcelaId, suelo: e.target.value, quien: quienDe(session), cuando: new Date().toISOString(), fecha: today() }); if (f.ok) add("eventos", f.evento); }}><option value="">Decir su suelo…</option>{Object.entries(SUELOS).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select>}
            {!x.ambiente && <select className="inp" aria-label={`Ambiente de ${x.parcela}`} value="" onChange={e => { const f = nuevaFicha({ parcelaId: x.parcelaId, ambiente: e.target.value, quien: quienDe(session), cuando: new Date().toISOString(), fecha: today() }); if (f.ok) add("eventos", f.evento); }}><option value="">Decir dónde está…</option>{Object.entries(AMBIENTES).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select>}
          </div>}
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 6 }}>
            <button className="btn btn-accent btn-sm" disabled={!!mandando} onClick={() => mandarExpediente(x)}>{mandando === x.parcelaId ? "Analizando…" : x.yaMandado ? "Pedir recomendaciones otra vez" : "Pedir recomendaciones"}</button>
            <button className="btn btn-outline btn-sm" onClick={() => setVerTexto(verTexto === x.parcelaId ? null : x.parcelaId)}>{verTexto === x.parcelaId ? "Ocultar" : "Ver el expediente"}</button>
          </div>
          {x.yaMandado && <div className="text-xs text-muted" style={{ marginTop: 4 }}>Ya se pidieron esta semana. Si no hay nada nuevo en el expediente, sale lo mismo.</div>}
          {verTexto === x.parcelaId && <pre className="text-xs" style={{ whiteSpace: "pre-wrap", marginTop: 6, background: "var(--bg)", padding: 8, borderRadius: 8 }} aria-label="El expediente">{textoDelExpediente(x)}</pre>}
        </div>)}
      </div>
      {recomendaciones.map(r => <div key={r.id} className="card" aria-label={`Recomendaciones para ${parcela(r.parcelaId)}`}>
        <div className="flex-b"><b>{parcela(r.parcelaId)}</b><span className="text-xs text-muted">semana del {diaConNombre(r.semana)}{r.nivel === "superior" ? " · análisis a fondo" : ""}</span></div>
        <div className="text-xs text-muted">Con {r.conQue.revisiones ?? 0} revisi{r.conQue.revisiones === 1 ? "ón" : "ones"}, {r.conQue.fotos ?? 0} foto{r.conQue.fotos === 1 ? "" : "s"}, {r.conQue.aplicaciones ?? 0} aplicaci{r.conQue.aplicaciones === 1 ? "ón" : "ones"} y {r.conQue.riegos ?? 0} riego{r.conQue.riegos === 1 ? "" : "s"}. La pidió {r.pidio}.</div>
        {r.resumen && <div className="text-sm" style={{ marginTop: 6 }}>{conFechasDichas(r.resumen)}</div>}
        {!r.recomendaciones.length && <div className="text-sm text-muted" style={{ marginTop: 6 }}>No propuso nada para esta semana.</div>}
        {r.recomendaciones.map(x => <div key={x.n} style={{ borderLeft: "3px solid var(--border)", paddingLeft: 8, marginTop: 10 }} aria-label={`Propuesta ${x.n + 1}`}>
          <div className="text-sm"><b>{conFechasDichas(x.que)}</b></div>
          <div className="text-xs">Por qué: {conFechasDichas(x.fundamento || "no dio fundamento.")}</div>
          {x.basadoEn.length > 0 && <div className="text-xs text-muted">Se basa en: {conFechasDichas(x.basadoEn.join("; "))}.</div>}
          <div className="text-xs text-muted">Confianza {x.confianza}.{x.falta.length ? ` Le faltó: ${conFechasDichas(x.falta.join("; "))}.` : ""}</div>
          {x.revision && <div className="text-sm" role="status" style={{ marginTop: 4 }}><b>{DECISIONES[x.revision.decision]}</b>{x.revision.dice ? `: ${x.revision.dice}` : ""} <span className="text-xs text-muted">— {x.revision.quien}, {diaConNombre(x.revision.fecha)}</span></div>}
          {editando?.id === r.id && editando.n === x.n ? <div style={{ marginTop: 6 }}>
            <textarea className="inp" rows={3} aria-label={editando.decision === "modificada" ? "Cómo queda" : "Por qué se ignora"} value={otra} onChange={e => setOtra(e.target.value)} placeholder={editando.decision === "modificada" ? "Lo que se va a hacer, en tus palabras" : "Por qué no (opcional)"} />
            <div style={{ display: "flex", gap: 6, marginTop: 4 }}><button className="btn btn-accent btn-sm" onClick={() => decidir(r, x.n, editando.decision, otra)}>Guardar</button><button className="btn btn-outline btn-sm" onClick={() => { setEditando(null); setOtra(""); setDice(""); }}>Cancelar</button></div>
          </div> : <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 6 }}>
            <button className="btn btn-outline btn-sm" onClick={() => decidir(r, x.n, "aceptada")}>Tomarla como viene</button>
            <button className="btn btn-outline btn-sm" onClick={() => { setEditando({ id: r.id, n: x.n, decision: "modificada" }); setOtra(x.revision?.decision === "modificada" ? x.revision.dice : x.que); }}>Modificarla</button>
            <button className="btn btn-outline btn-sm" onClick={() => { setEditando({ id: r.id, n: x.n, decision: "ignorada" }); setOtra(""); }}>Ignorarla</button>
          </div>}
        </div>)}
        {r.revisar.length > 0 && <div className="text-xs" style={{ marginTop: 10 }}>Para el próximo recorrido pide: {conFechasDichas(r.revisar.join("; "))}.</div>}
        {r.avisos.length > 0 && <div className="text-xs text-muted">{r.avisos.join(" ")}</div>}
      </div>)}
    </div>
  </div>);

  const aLaVista = todas ? ruta.lista : ruta.lista.filter(x => x.toca).slice(0, 5);
  const deSatelite = visitas.filter(x => x.clase !== "rutina"), deRutinaConAlgo = visitas.filter(x => x.clase === "rutina" && x.estado !== "sin_novedad" && x.estado !== "por_visitar");
  return (<div>
    <div className="top-bar"><button className="btn-ghost" onClick={onClose} aria-label="Regresar">‹</button><h2>Visitas</h2></div>
    <div className="section-pad">
      <div className="card" aria-label="Recorrido de hoy">
        <div className="flex-b"><div className="card-title">Recorrido de hoy</div><span className="text-xs text-muted">{ruta.hechasHoy ? `${ruta.hechasHoy} revisada${ruta.hechasHoy === 1 ? "" : "s"} hoy · ` : ""}{ruta.tocan} por revisar</span></div>
        {!ruta.lista.length && <div className="text-sm text-muted">No hay parcelas con cultivo que recorrer. Cuando se diga qué hay sembrado, aquí sale a cuál ir primero.</div>}
        {ruta.lista.length > 0 && !ruta.tocan && !todas && <div className="text-sm">Hoy no le toca a ninguna: todas tienen su revisión de los últimos {ruta.cada} días.</div>}
        {aLaVista.map(x => <div key={x.parcelaId} style={{ borderTop: "1px solid var(--border)", padding: "8px 0" }} aria-label={`Revisar ${x.parcela}`}>
          <div className="flex-b"><b>{x.parcela}</b><span className="text-xs text-muted">{x.cultivo}</span></div>
          <div className="text-xs">{x.porque}</div>
          <div style={{ display: "flex", gap: 6, marginTop: 6 }}>
            {x.visitaPedida && <button className="btn btn-accent btn-sm" onClick={() => setAbierta(x.visitaPedida)}>Ir a los puntos del satélite</button>}
            {!x.hechaHoy && <button className={`btn btn-sm ${x.visitaPedida ? "btn-outline" : "btn-accent"}`} onClick={() => empezarRutina(x.parcelaId)}>Empezar la revisión</button>}
          </div>
        </div>)}
        {ruta.lista.length > aLaVista.length || todas ? <button className="btn btn-outline btn-sm" style={{ marginTop: 6 }} onClick={() => setTodas(t => !t)}>{todas ? "Ver sólo las que tocan" : `Ver las ${ruta.lista.length} parcelas`}</button> : null}
        <div className="text-xs text-muted" style={{ marginTop: 6 }}>El orden es una propuesta: primero donde el satélite pidió ver, luego lo que lleva más días sin revisión registrada. Se revisa cada {ruta.cada} días (provisional).</div>
      </div>
      {puedeIA && <button className="card" style={{ width: "100%", textAlign: "left" }} aria-label="Lo que recomienda la IA" onClick={() => { setVista("ia"); setDice(""); }}>
        <div className="flex-b"><b>Lo que recomienda la IA</b><span className="text-xs">{porRevisarIA ? `${porRevisarIA} por revisar` : "Abrir"}</span></div>
        <div className="text-xs text-muted">Pide recomendaciones con el expediente de la semana de una parcela y decide sobre cada una.</div>
      </button>}
      {!deSatelite.length && <div className="text-sm text-muted" style={{ textAlign: "center", padding: "24px 0" }}>No hay visitas. Se piden desde el satélite de una parcela (Mapa → la parcela → Satélite → «¿Dónde conviene ir a ver?»).</div>}
      {[...deSatelite, ...deRutinaConAlgo].sort((a, b) => String(b.fecha).localeCompare(String(a.fecha))).map(x => <button key={x.id} className="card" style={{ width: "100%", textAlign: "left" }} aria-label={`${x.clase === "rutina" ? "Revisión de" : "Visita a"} ${parcela(x.parcelaId)}`} onClick={() => setAbierta(x.id)}>
        <div className="flex-b"><b>{parcela(x.parcelaId)}</b><span className="text-xs">{ESTADO[x.estado]}</span></div>
        <div className="text-xs text-muted">{fechaDicha(x.fecha)} · {x.clase === "rutina" ? "revisión de rutina" : `${x.puntos.length} puntos${x.faltan ? ` · faltan ${x.faltan}` : ""}`}</div>
      </button>)}
    </div>
  </div>);
}
export default Visitas;

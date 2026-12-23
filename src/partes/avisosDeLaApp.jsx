// LO QUE LA APP ENCIMA A CUALQUIER PANTALLA: la red que atrapa una pantalla que truena, deshacer lo recién capturado, el aviso de versión nueva y el botón de mensajes.
import { Component, useState, useEffect } from "react";
import { registrarFallo, mandarFallos, versionDeLaApp } from "../fallosRed.js";
import { Ic } from "../icons.jsx";
import { seDeshace, deshecha } from "../facilidad.js";
import { recienCapturadas } from "../piezas.jsx";
import { hayVersionNueva, tocaRevisarVersion, DONDE_PREGUNTAR } from "../version.js";

/* ════════════ ERROR BOUNDARY ════════════ */
/* Evita que un error puntual deje la pantalla en blanco.
   Si algo falla, muestra un aviso y permite recargar la vista. */
export class ErrorBoundary extends Component {
  constructor(props) { super(props); this.state = { error: null }; }
  static getDerivedStateFromError(error) { return { error }; }
  componentDidCatch(error, info) { console.error("AgroGestión error:", error, info); registrarFallo("pantalla", error, String(info?.componentStack || "").split("\n").map(x => x.trim().replace(/^at /, "").replace(/[ @(].*$/, "")).filter(Boolean).slice(0, 4).join(" < ")); mandarFallos(); }
  render() {
    if (this.state.error) {
      return (
        <div className="agro-root" style={{ display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }}>
          <div className="card" style={{ maxWidth: 360, textAlign: "center" }}>
            <div style={{ fontSize: 44, marginBottom: 12 }}><Ic e="🌾" /></div>
            <div className="font-syne font-bold" style={{ fontSize: 18, marginBottom: 8 }}>Algo salió mal</div>
            <div className="text-sm text-muted" style={{ marginBottom: 18 }}>
              Ocurrió un error al mostrar esta pantalla. Lo que capturaste sigue guardado. El fallo ya quedó anotado para corregirlo; mientras, puedes reintentar o volver al inicio.
            </div>
            <button className="btn btn-accent" onClick={() => this.setState({ error: null })}>Reintentar</button>
            <button className="btn btn-outline" style={{ marginTop: 10 }} onClick={() => { if (this.props.onReset) this.props.onReset(); this.setState({ error: null }); }}>Volver al inicio</button>
            {/* Aquí había «Reiniciar datos de la app»: borraba también lo que no había subido. Un fallo de pantalla no se arregla borrando capturas. */}
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
export function DeshacerReciente({ data, upd, session, anotar }) {
  const [, setTic] = useState(0);
  const [seguro, setSeguro] = useState(false);
  const [dice, setDice] = useState("");
  useEffect(() => {
    const oir = () => { setSeguro(false); setDice(""); setTic(n => n + 1); };
    window.addEventListener("agro-captura", oir); const t = setInterval(() => setTic(n => n + 1), 20000);
    return () => { window.removeEventListener("agro-captura", oir); clearInterval(t); };
  }, []);
  const ahora = Date.now();
  const r = [...recienCapturadas].reverse().find(x => seDeshace((data.actividades || []).find(a => a.id === x.id), { ahora, capturadaEn: x.cuando, capturadaPor: x.sesionId, sesionId: session.id, rol: session.role }));
  if (!r) return dice ? <div className="deshacer" role="status">{dice} <button className="btn-ghost btn-sm" aria-label="Cerrar el aviso" onClick={() => setDice("")}>✕</button></div> : null;
  const a = (data.actividades || []).find(x => x.id === r.id);
  const donde = (data.parcelas || []).find(p => p.id === a.parcelaId)?.nombre || "";
  return (
    <div className="deshacer" role="status">
      <span>Registraste <b>{a.tipo}</b>{donde ? ` en ${donde}` : ""}.</span>
      {!seguro ? <button className="btn btn-outline btn-sm" onClick={() => setSeguro(true)}>Deshacer</button>
        : <><button className="btn btn-accent btn-sm" onClick={() => {
            const d = deshecha(a, { quien: { rol: session.role, id: session.id, nombre: session.nombre || "" }, ahora: Date.now(), capturadaEn: r.cuando });
            upd("actividades", d); anotar?.("cancelo", "actividades", a, { motivo: d.motivoRechazo });
            setSeguro(false); setDice("Se deshizo: ya no cuenta. Quedó anotado que tú la deshiciste.");
          }}>Sí, deshacerla</button><button className="btn-ghost btn-sm" onClick={() => setSeguro(false)}>No</button></>}
    </div>
  );
}

// Hay una versión nueva en el sitio y este teléfono sigue con la anterior (lo dejaron abierto). Se AVISA; actualizar
// lo decide la persona, porque recargar a media captura le borra lo que estaba escribiendo. Lo ya guardado no se pierde.
// Lo que se sabe de la versión vive fuera del componente: la pantalla de entrada y la app son dos lugares distintos
// del árbol, y al cerrarse sola una sesión el aviso no debe olvidarse ni volver a preguntar.
const estadoDeVersion = { hay: false, ultima: Date.now() };   // recién abierta trae la versión del sitio: la primera pregunta es al rato
export function AvisoVersionNueva({ porSubir = 0 }) {
  const [hay, setHayLocal] = useState(estadoDeVersion.hay);
  const ultima = { get current() { return estadoDeVersion.ultima; }, set current(v) { estadoDeVersion.ultima = v; } };
  useEffect(() => { const oir = () => setHayLocal(estadoDeVersion.hay); window.addEventListener("agro-version", oir); oir(); return () => window.removeEventListener("agro-version", oir); }, []);
  useEffect(() => {
    if (hay) return;
    const revisar = async () => {
      if (!tocaRevisarVersion({ ahora: Date.now(), ultima: ultima.current, visible: document.visibilityState !== "hidden", enLinea: navigator.onLine !== false })) return;
      ultima.current = Date.now();
      try {
        const r = await fetch(DONDE_PREGUNTAR, { cache: "no-store" });
        if (r.ok && hayVersionNueva(await r.text(), versionDeLaApp())) { estadoDeVersion.hay = true; window.dispatchEvent(new Event("agro-version")); }
      } catch { /* sin señal: se pregunta después */ }
    };
    const t = setInterval(revisar, 60 * 1000);
    document.addEventListener("visibilitychange", revisar);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", revisar); };
  }, [hay]);
  if (!hay) return null;
  return (
    <div className="sync-bar aviso-version" style={{ justifyContent: "space-between" }}>
      <span><Ic e="🔄" /> Hay una versión nueva de AgroGestión.{porSubir > 0 ? " Lo que falta por subir se queda guardado." : ""}</span>
      <button className="btn btn-accent btn-sm" style={{ width: "auto", flex: "0 0 auto", padding: "8px 14px" }} onClick={() => window.location.reload()}>Actualizar</button>
    </div>
  );
}

// El botón flotante de Mensajes se guarda al deslizar hacia abajo y regresa al deslizar hacia arriba o al llegar arriba:
// fijo sobre la pantalla tapaba importes y botones de la orilla derecha, más en un teléfono angosto (22 dic).
export function FlotanteDeMensajes({ pagina, alTocar }) {
  const [guardado, setGuardado] = useState(false);
  useEffect(() => {
    setGuardado(false);
    let antes = window.scrollY || 0;
    const alDeslizar = () => {
      const y = window.scrollY || 0, paso = y - antes;
      if (y < 12) setGuardado(false);
      else if (paso > 6 && y > 60) setGuardado(true);
      else if (paso < -6) setGuardado(false);
      if (Math.abs(paso) > 6 || y < 12) antes = y;
    };
    window.addEventListener("scroll", alDeslizar, { passive: true });
    return () => window.removeEventListener("scroll", alDeslizar);
  }, [pagina]);
  return (<button className={`ai-fab${guardado ? " guardado" : ""}`} title="Mensajes" aria-label="Mensajes" onClick={alTocar}><Ic e="💬" /></button>);
}

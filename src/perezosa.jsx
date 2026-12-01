// Las pantallas que se bajan hasta que se abren (etapa 3 de docs/PARTIR-APP.md). El teléfono ya no baja todas las
// pantallas al abrir la app: baja la entrada y lo de todos los días, y cada pantalla pesada llega la primera vez que
// se abre —o sola, a los pocos segundos de entrar con señal, las que ese perfil puede abrir (`precargar`)—. Una vez
// bajada queda guardada en el teléfono (el trabajador de servicio guarda todo `/assets/`) y abre sin internet.
// Si se abre por primera vez SIN internet, se dice; no truena ni se queda en blanco.
import { useState, useEffect } from "react";

const REGISTRO = new Map();   // nombre → { paginas, C (ya bajada), bajar() }

export function perezosa(nombre, traer, paginas = []) {
  const r = { paginas, C: null, pidiendo: null };
  r.bajar = () => (r.C ? Promise.resolve(r.C) : (r.pidiendo ||= traer().then(m => { r.C = m.default; return r.C; }).finally(() => { r.pidiendo = null; })));
  REGISTRO.set(nombre, r);
  function Pantalla(props) {
    const [C, setC] = useState(() => r.C);
    const [falla, setFalla] = useState(false);
    const [vez, setVez] = useState(0);
    useEffect(() => {
      if (r.C) { setC(() => r.C); return; }
      let vivo = true; setFalla(false);
      r.bajar().then(c => { if (vivo) setC(() => c); }).catch(() => { if (vivo) setFalla(true); });
      return () => { vivo = false; };
    }, [vez]);
    if (C) return <C {...props} />;
    if (falla) return (
      <div className="section-pad"><div className="card" role="alert" style={{ borderColor: "var(--gold)" }}>
        <div className="card-title">Esta pantalla todavía no está guardada en este teléfono</div>
        <div className="text-sm text-muted" style={{ marginBottom: 10 }}>Se baja sola la primera vez que se abre con internet, y de ahí en adelante abre sin señal. Lo que ya capturaste no se pierde.</div>
        <button className="btn btn-outline" onClick={() => setVez(v => v + 1)}>Volver a intentar</button>
      </div></div>
    );
    return <div className="section-pad text-muted text-sm" role="status">Abriendo…</div>;
  }
  Pantalla.displayName = nombre;
  return Pantalla;
}

// Baja, una por una y sin estorbar, las pantallas que abren esas páginas. Sin señal no intenta nada. Nunca truena.
export async function precargar(paginas) {
  const quiere = new Set(paginas || []);
  let bajadas = 0, faltan = 0;
  for (const r of REGISTRO.values()) {
    if (r.C || !r.paginas.some(p => quiere.has(p))) continue;
    if (typeof navigator !== "undefined" && navigator.onLine === false) { faltan++; continue; }
    try { await r.bajar(); bajadas++; } catch { faltan++; }
  }
  return { bajadas, faltan };
}
// Todas de una vez (lo usa la versión de desarrollo, para que las pruebas no dependan de cuándo llegó cada una).
export const bajarTodas = () => Promise.all([...REGISTRO.values()].map(r => r.bajar().catch(() => null)));
export const estadoDePerezosas = () => [...REGISTRO].map(([nombre, r]) => ({ nombre, paginas: r.paginas, bajada: !!r.C }));

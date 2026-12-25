// La pantalla «RespaldoDatos» y lo que sólo ella usa. Salió de App.jsx TAL CUAL (etapa 3 de docs/PARTIR-APP.md): se baja hasta
// que se abre (src/perezosa.jsx). Lo que comparte con otras pantallas lo trae de ../piezas.jsx.
import { porQue } from "../porQue.js";
import { preguntar } from "../avisar.js";
import { useState, useEffect, useRef, useMemo } from "react";
import { estaVigente } from "../eventos.js";
import { borrarAlmacenDeEventos } from "../almacenEventos.js";
import { supabaseListo, ESPACIO, LLAVES } from "../supabase";
import { abrirRestauracion, leerRestauraciones, directorioDeCuentas, subirColeccion } from "../dataApi";
import { Ic } from "../icons.jsx";
import { vivos, diaCorto, enPlural } from "../calculos";
import { conSelloOriginal } from "../filas.js";
import { loDeAntes, sobreDeRespaldo, revisarRespaldo, soloLoCapturado, LLAVES_ANTERIORES } from "../espacio.js";
import { INITIAL, today, lsGet, TABLAS_NUBE, permisosVivos, quienDe } from "../piezas.jsx";
import { registrarCopia, estadoDeLaCopia } from "../copia.js";

/* ════════════ RESPALDO DE DATOS — ADMIN ════════════ */
/* Exportar e importar toda la información en un archivo, para no perder
   datos y poder pasarlos entre dispositivos antes de tener base de datos. */
function RespaldoDatos({ data, crudos, setData, add, session, pendientes = 0, onClose }) {
  const [msg, setMsg] = useState(null);
  const fileRef = useRef(null);
  const [subiendo, setSubiendo] = useState(false);
  const [motivo, setMotivo] = useState("");
  const [restauraciones, setRestauraciones] = useState([]);
  useEffect(() => { let vivo = true; leerRestauraciones().then(l => { if (vivo) setRestauraciones(l); }); return () => { vivo = false; }; }, [subiendo]);
  // Lo que se respalda es lo CAPTURADO (las colecciones como se guardan), no las cuentas ya hechas: ésas se recalculan.
  const COLECCIONES = [...new Set([...Object.keys(INITIAL).filter(k => Array.isArray(INITIAL[k])), ...TABLAS_NUBE, "eventos"])];

  const exportar = async () => {
    try {
      // El directorio de cuentas de hoy va en el respaldo: así se sabe de quién era cada autorización aunque cambien las cuentas.
      let cuentas = null; try { const d = await directorioDeCuentas(); cuentas = Array.isArray(d) ? d : (d && d.cuentas) || null; } catch { cuentas = null; }
      const lo = soloLoCapturado(crudos || data, COLECCIONES), registros = Object.values(lo).reduce((s, l) => s + (Array.isArray(l) ? l.length : 0), 0);
      const contenido = JSON.stringify(sobreDeRespaldo(lo, ESPACIO, new Date().toISOString(), cuentas));
      const blob = new Blob([contenido], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `respaldo-agroselectos-${today()}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      // Que se bajó queda anotado: con eso el inicio sabe cuándo recordar la siguiente (src/copia.js).
      if (add && session) { const r = registrarCopia({ registros, porSubir: pendientes, quien: quienDe(session), cuando: new Date().toISOString(), fecha: today() }); if (r.ok) add("eventos", r.evento); }
      setMsg({ tipo: "ok", txt: pendientes > 0 ? enPlural(`Respaldo descargado. Ojo: este aparato tiene ${pendientes} registro(s) que todavía no sube(n) a la nube; va(n) dentro del respaldo.`) : "Respaldo descargado. Guárdalo fuera del teléfono (correo, computadora o memoria)." });
    } catch (e) {
      setMsg({ tipo: "err", txt: "No se pudo exportar: " + porQue(e) });
    }
  };

  const importar = e => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    try { e.target.value = ""; } catch { /* da igual */ }   // para poder escoger el mismo archivo otra vez
    const reader = new FileReader();
    reader.onload = async ev => {
      try {
        // Sólo entra un respaldo de ESTE espacio. Uno de antes (o de pruebas)
        // metería registros inventados a la operación real.
        const rev = revisarRespaldo(JSON.parse(ev.target.result), ESPACIO);
        if (!rev.entra) { setMsg({ tipo: "err", txt: rev.dice }); return; }
        if (!Array.isArray(rev.datos.parcelas)) {
          setMsg({ tipo: "err", txt: "El archivo no parece un respaldo válido." });
          return;
        }
        const obj = soloLoCapturado(rev.datos, COLECCIONES);
        if (supabaseListo && motivo.trim().length < 5) { setMsg({ tipo: "err", txt: "Antes de restaurar escribe por qué se restaura: queda anotado junto con tu cuenta." }); return; }
        if (!(await preguntar(`${rev.dice}\n\n¿Reemplazar los datos de este aparato con los del respaldo y poner en la nube lo que falte? Lo que ya está en la nube NO se toca ni se duplica: si allá hay algo más reciente, se queda lo más reciente.`))) return;
        setData(prev => ({ ...prev, ...Object.fromEntries(COLECCIONES.map(c => [c, []])), ...obj }));
        if (!supabaseListo) { setMsg({ tipo: "ok", txt: "Datos restaurados en este aparato." }); return; }
        // Y a la nube: registro por registro con su mismo identificador, así que lo que ya estaba no se repite.
        // Antes se ABRE la restauración: es lo que deja que un pago o un cierre perdido conserve a quien lo autorizó.
        setSubiendo(true); let subidos = 0; const fallas = [];
        const abierta = await abrirRestauracion(motivo.trim());
        if (!abierta.ok && !(await preguntar(`No se pudo abrir la restauración (${abierta.dice}).\n\nSi sigues, los pagos, cierres y demás autorizaciones que se hubieran PERDIDO en la base quedarán a nombre de tu cuenta y con la fecha de hoy, no a nombre de quien los autorizó.\n\n¿Subir de todos modos?`))) {
          setSubiendo(false); setMsg({ tipo: "err", txt: "Restaurado sólo en este aparato. No se subió nada a la nube." }); return;
        }
        for (const c of TABLAS_NUBE) {
          if (!Array.isArray(obj[c]) || obj[c].length === 0) continue;
          try { subidos += await subirColeccion(c, c === "eventos" ? obj[c].map(conSelloOriginal) : obj[c], { soloFaltantes: true }); } catch (err) { subidos += err?.subidos || 0; fallas.push(`${c} (${porQue(err, "sin detalle")})`); }
        }
        setSubiendo(false);
        setMsg(fallas.length === 0
          ? { tipo: "ok", txt: enPlural(`Datos restaurados en este aparato y ${subidos} registro(s) revisado(s) contra la nube: lo que faltaba se puso y lo que ya estaba no se tocó.${abierta.ok ? " Lo que se había perdido conserva a quien lo autorizó y queda marcado como restaurado." : " Ojo: lo que se había perdido quedó autorizado a nombre de tu cuenta."}`) }
          : { tipo: "err", txt: enPlural(`Restaurado en este aparato, pero NO todo subió a la nube. [Subió|Subieron] ${subidos} registro(s); faltó: ${fallas.join("; ")}. No borres el archivo de respaldo.`) });
      } catch (err) {
        setSubiendo(false);
        setMsg({ tipo: "err", txt: "El archivo está dañado o no es un respaldo." });
      }
    };
    reader.readAsText(file);
  };

  const copia = estadoDeLaCopia(data, { hoy: today() });
  // Conteo rápido de lo que hay
  // Lo que de veras trae: decía «Actividades 0» y «Movimientos de dinero 0» con un año de raya y toda la bodega adentro (sólo contaba
  // las tablas de antes; lo de hoy vive en los registros).
  const resumen = useMemo(() => {
    const ev = (data.eventos || []).filter(estaVigente), n = (f) => ev.filter(f).length, renglones = ev.filter(e => e.tipo === "historico_lote").reduce((s, e) => s + (e.datos?.renglones || []).length, 0);
    return [
      ["Parcelas", (data.parcelas || []).length], ["Personas (con las que ya no están)", (data.trabajadores || []).length], ["Siembras", (data.siembras || []).length],
      ["Entradas, salidas y trabajos del día", n(e => ["marca", "asignacion", "ausencia", "destajo", "cuadrilla_dia"].includes(e.tipo)) + (data.actividades || []).length],
      ["Renglones de las rayas y otros documentos", renglones], ["Salidas por báscula", n(e => e.tipo === "salida_bascula")], ["Registros de la bodega", n(e => /^bod_/.test(e.tipo))],
      ["Ingresos, gastos, préstamos y caja chica", vivos(data.ingresos).length + vivos(data.egresos).length + vivos(data.prestamos).length + vivos(data.cajachica).length],
      ["Todo lo registrado", ev.length + Object.keys(data).filter(k => k !== "eventos" && Array.isArray(INITIAL[k]) && Array.isArray(data[k])).reduce((s, k) => s + data[k].length, 0)],
    ].filter(([, c]) => c > 0);
  }, [data]);

  return (
    <div>
      <div className="top-bar">
        <button className="btn-ghost" onClick={onClose}>‹</button>
        <h2>Respaldo de datos</h2>
      </div>
      <div className="section-pad">
        {msg && (
          <div className={`alert alert-${msg.tipo === "ok" ? "green" : "red"}`}>
            <span className="alert-icon"><Ic e={msg.tipo === "ok" ? "✅" : "⚠️"} /></span>
            <div className="alert-body"><div className="alert-desc">{msg.txt}</div></div>
          </div>
        )}
        <div className="card">
          <div className="card-title">¿Qué hay guardado?</div>
          {resumen.map(([l, n]) => (
            <div key={l} className="flex-b" style={{ padding: "5px 0" }}>
              <span className="text-sm text-muted">{l}</span>
              <span className="text-sm font-bold">{n}</span>
            </div>
          ))}
        </div>

        <div className="card">
          <div className="card-title">Guardar una copia</div>
          <div className="text-xs text-muted mb-3">Descarga toda la información en un archivo. Útil para no perder nada y para pasar los datos a otro teléfono o computadora.</div>
          <div className="text-xs mb-3" role="status" aria-label="Última copia">{copia.dice}</div>
          <button className="btn btn-accent" onClick={exportar}><Ic e="📥" /> Descargar respaldo</button>
        </div>

        <div className="card">
          <div className="card-title">Restaurar desde un respaldo</div>
          <div className="text-xs text-muted mb-3">Sólo se aceptan respaldos de esta misma operación. Los de cuando la app estaba a prueba no se cargan.</div>
          <div className="text-xs text-muted mb-3">Carga un archivo de respaldo: reemplaza los datos de este aparato por los del archivo y los vuelve a poner en la nube. Es para recuperar la información si se perdió; no hace falta para cambiar de teléfono (para eso basta entrar con tu cuenta).</div>
          {supabaseListo && <div className="form-group"><label className="form-label" htmlFor="motivo-restauracion">Por qué se restaura</label>
            <input id="motivo-restauracion" className="inp" aria-label="Por qué se restaura" placeholder="Ej: se perdieron los registros del 19 de noviembre" value={motivo} onChange={e => setMotivo(e.target.value)} />
            <div className="text-xs text-muted" style={{ marginTop: 4 }}>Restaurar no cambia quién autorizó cada pago o cierre: lo conserva, y deja anotado quién restauró, cuándo y por qué.</div></div>}
          {restauraciones.length > 0 && <div className="text-xs text-muted mb-3 restauraciones-hechas"><b>Restauraciones hechas:</b>{restauraciones.map((r, i) => <div key={i}>{diaCorto(r.desde)} · «{r.motivo}» · {r.eventos}{enPlural(" evento(s) [recuperó|recuperaron] su autorización", r.eventos)}</div>)}</div>}
          {supabaseListo && permisosVivos() && permisosVivos().rol !== "superadmin" ? <div className="text-sm text-muted">Restaurar un respaldo lo abre un superadministrador (queda anotado quién y por qué).</div> : <>
          <input ref={fileRef} type="file" accept="application/json,.json" onChange={importar} style={{ display: "none" }} />
          <button className="btn btn-outline" disabled={subiendo} onClick={() => fileRef.current && fileRef.current.click()}><Ic e="📤" /> {subiendo ? "Subiendo a la nube…" : "Elegir archivo de respaldo"}</button></>}
        </div>

        {(() => {
          // Lo que este teléfono guardaba de cuando la app estaba a prueba. La app ya
          // no lo lee ni lo sube; aquí sólo se puede DESCARGAR, tal cual, para archivo.
          const antes = loDeAntes(k => localStorage.getItem(k));
          if (!antes.hay) return null;
          return (
            <div className="card">
              <div className="card-title">Datos de antes en este teléfono</div>
              <div className="text-xs text-muted mb-3">
                Este teléfono guarda registros de cuando la app estaba a prueba. <b>No se usan ni se suben</b> a la operación actual, y nadie los borra. Puedes descargarlos para conservarlos.
              </div>
              <button className="btn btn-outline" onClick={() => {
                const todo = {};
                LLAVES_ANTERIORES.forEach(k => { const v = localStorage.getItem(k); if (v != null && !/session|token/.test(k)) todo[k] = v; });
                const a = document.createElement("a");
                a.href = URL.createObjectURL(new Blob([JSON.stringify({ _archivoAnterior: true, descargado: new Date().toISOString(), llaves: todo })], { type: "application/json" }));
                a.download = `datos-de-antes-${today()}.json`; a.click();
              }}><Ic e="📥" /> Descargar los datos de antes</button>
            </div>
          );
        })()}

        <div className="card" style={{ border: "1px solid rgba(245,166,35,.35)", background: "rgba(245,166,35,.05)" }}>
          <div className="card-title" style={{ color: "var(--gold)" }}>Recargar desde la nube</div>
          <div className="text-xs text-muted mb-3">
            Borra la copia guardada en <b>este dispositivo</b> y vuelve a leer todo desde la nube. Úsalo cuando este teléfono muestre datos viejos o distintos a los demás (por ejemplo, tras una limpieza en el servidor). <b>No afecta la nube ni a otros dispositivos.</b>
          </div>
          <button className="btn btn-outline" style={{ width: "100%", borderColor: "var(--gold)", color: "var(--gold)" }} onClick={async () => {
            // Con capturas sin subir NO se hace: aquí es el único lugar donde están.
            if (pendientes > 0) { setMsg({ tipo: "err", txt: enPlural(`Este aparato tiene ${pendientes} registro(s) que todavía no sube(n) a la nube. Recargar ahora lo(s) perdería: espera a tener señal (o descarga antes un respaldo).`) }); return; }
            const van = (lsGet(LLAVES.camino) || []).length;
            if (van > 0) { setMsg({ tipo: "err", txt: enPlural(`Van subiendo ${van} registro(s) y la nube todavía no contesta. Recargar ahora los perdería: espera tantito y vuelve a intentar.`) }); return; }
            if (!(await preguntar("Se borrará la copia de datos de ESTE dispositivo y se recargará desde la nube. ¿Continuar?"))) return;
            try {
              // Sólo el cajón de ESTE espacio. Lo de antes no se toca.
              [LLAVES.datos, LLAVES.cola, LLAVES.fallidas, LLAVES.camino].forEach(k => localStorage.removeItem(k));
            } catch { /* ignorar */ }
            // Los eventos viven aparte: también se borra su copia, para volver a bajarlos completos.
            borrarAlmacenDeEventos(LLAVES.eventos).finally(() => window.location.reload());
            return;
          }}><Ic e="🔄" /> Recargar este dispositivo desde la nube</button>
        </div>

        {/* Aquí estaba «Reiniciar datos» (borrar movimientos, poner el inventario en cero, borrar todo). Era de cuando la
            app estaba a prueba. En operación no existe: nada de dinero se borra y la existencia nadie la escribe. */}
        <div className="card" style={{ background: "rgba(228,178,63,.05)", border: "1px solid rgba(228,178,63,.2)" }}>
          <div className="text-xs text-muted">Tus datos se guardan en este dispositivo y se sincronizan con la nube. Aun así, conviene descargar un respaldo cada semana (al cerrar la semana) y guardarlo fuera del teléfono.</div>
        </div>
      </div>
    </div>
  );
}

export default RespaldoDatos;

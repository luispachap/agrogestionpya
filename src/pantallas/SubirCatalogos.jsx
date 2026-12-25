// La pantalla «SubirCatalogos» y lo que sólo ella usa. Salió de App.jsx TAL CUAL (etapa 3 de docs/PARTIR-APP.md): se baja hasta
// que se abre (src/perezosa.jsx). Lo que comparte con otras pantallas lo trae de ../piezas.jsx.
import { porQue } from "../porQue.js";
import { enPlural } from "../calculos.js";
import { avisar } from "../avisar.js";
import { useState, useRef } from "react";
import { supabaseListo } from "../supabase";
import { CATALOGOS } from "../dataApi";
import { generarPlantilla, leerExcel, excelAColecciones, validar } from "../excelLoader";
import { Ic } from "../icons.jsx";
import { normalizarNombre } from "../piezas.jsx";
import { nombreParejo } from "../cultivos.js";

/* ════════════ MIGRACIÓN INICIAL A LA NUBE ════════════ */

/* ════════════ MIGRACIÓN INICIAL DESDE EXCEL ════════════ */
/* Permite descargar una plantilla, llenarla, y subirla a Supabase + dejarla en el navegador. */
function SubirCatalogos({ data, add, session, onClose }) {
  const [paso, setPaso] = useState("inicio"); // inicio | revision | subiendo | hecho | error
  const [archivoLeido, setArchivoLeido] = useState(null);
  const [colecciones, setColecciones] = useState(null);
  const [validacion, setValidacion] = useState(null);
  const [resumen, setResumen] = useState(null);
  const [errorMsg, setErrorMsg] = useState("");
  const fileRef = useRef(null);

  const descargar = async () => {
    try { await generarPlantilla(); }
    catch (e) { avisar(navigator.onLine === false ? "Para bajar la plantilla por primera vez hace falta señal." : "No se pudo descargar la plantilla: " + porQue(e)); }
  };

  const cargarArchivo = async (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    try {
      const datos = await leerExcel(file);
      const cols = excelAColecciones(datos);
      const val = validar(cols);
      setArchivoLeido(file.name);
      setColecciones(cols);
      setValidacion(val);
      setPaso("revision");
    } catch (err) {
      setErrorMsg(err.message || "Error al leer el archivo");
      setPaso("error");
    }
  };

  // SÓLO ALTAS, por el camino de siempre (`add`): identificador nuevo, quién lo capturó, la marca de este espacio, el sueldo
  // desde hoy. Lo que ya existe con el mismo nombre NO se toca (antes se sobrescribía en la nube y se REEMPLAZABA el catálogo
  // del teléfono). Subir el mismo archivo dos veces no duplica. Sin PIN, sin cuentas, sin contraseñas.
  const subir = async () => {
    if (!colecciones) return;
    setPaso("subiendo");
    const llave = (x) => normalizarNombre(String(x?.nombre || "")).trim().replace(/\s+/g, " "), suLlave = (tabla, x) => llave(tabla === "cultivos" ? { nombre: nombreParejo(x?.nombre) } : x);   // «Tomate rojo» ya está: es Jitomate
    const ranchos = data.ranchos || [], unRancho = ranchos.length === 1 ? ranchos[0].id : "";
    const r = {};
    for (const tabla of CATALOGOS) {
      const registros = colecciones[tabla] || [];
      if (registros.length === 0) { r[tabla] = { ok: true, cantidad: 0, omitido: true }; continue; }
      const ya = new Set((data[tabla] || []).map(x => suLlave(tabla, x)));
      let n = 0, repetidos = 0;
      for (const reg of registros) {
        if (!llave(reg) || ya.has(suLlave(tabla, reg))) { repetidos++; continue; }
        const { id, pin, ...resto } = reg;
        const nuevo = tabla === "parcelas" ? { ...resto, ranchoId: unRancho } : tabla === "cultivos" ? { ...resto, id: `cul_${llave(reg).toLowerCase().replace(/[^a-z0-9]+/g, "_")}` } : resto;
        add(tabla, nuevo); ya.add(suLlave(tabla, reg)); n++;
      }
      r[tabla] = { ok: true, cantidad: n, repetidos };
    }
    setResumen(r); setPaso("hecho");
  };


  // Resumen de cuántos registros encontró en el Excel
  const cuentaSi = arr => arr && arr.length || 0;
  const totalRegistros = colecciones
    ? CATALOGOS.reduce((s, c) => s + cuentaSi(colecciones[c]), 0)
    : 0;

  return (
    <div>
      <div className="top-bar">
        <button className="btn-ghost" onClick={onClose}>‹</button>
        <h2>Subir a la nube</h2>
      </div>
      <div className="section-pad">

        {paso === "inicio" && (
          <>
            <div className="card" style={{ background: "rgba(228,178,63,.06)", border: "1px solid rgba(228,178,63,.2)" }}>
              <div className="card-title">¿Cómo funciona?</div>
              <div className="text-sm" style={{ lineHeight: 1.6 }}>
                1. Descarga la plantilla de Excel.<br/>
                2. Llénala con los catálogos del rancho (parcelas, trabajadores, proveedores, cultivos…).<br/>
                3. Súbela aquí. Sólo se dan de alta los que faltan: lo que ya existe no se toca.<br/>
                Las cuentas no van en la hoja: se invitan en Arranque → Cuentas. El PIN se pone en Equipo.
              </div>
            </div>

            <div className="card">
              <div className="card-title">Paso 1: descargar plantilla</div>
              <div className="text-sm text-muted mb-3" style={{ lineHeight: 1.5 }}>
                Excel con 8 hojas (Instrucciones + 7 catálogos), con ejemplos y encabezados ya listos.
              </div>
              <button className="btn btn-outline" onClick={descargar}><Ic e="📥" /> Descargar plantilla</button>
            </div>

            <div className="card">
              <div className="card-title">Paso 2: cargar plantilla llena</div>
              <div className="text-sm text-muted mb-3" style={{ lineHeight: 1.5 }}>
                Cuando tengas el Excel con tus datos, súbelo aquí.
              </div>
              <input ref={fileRef} type="file" accept=".xlsx,.xls"
                style={{ display: "none" }} onChange={cargarArchivo} />
              <button className="btn btn-accent" onClick={() => fileRef.current && fileRef.current.click()} disabled={!supabaseListo}>
                {supabaseListo ? "Elegir archivo Excel" : "La nube no está configurada"}
              </button>
            </div>
          </>
        )}

        {paso === "revision" && colecciones && validacion && (
          <>
            <div className="card">
              <div className="card-title">Archivo: {archivoLeido}</div>
              <div className="text-sm text-muted">Esto es lo que encontré:</div>
            </div>

            <div className="card">
              <div className="card-title">Resumen</div>
              {CATALOGOS.map(c => (
                <div key={c} className="confirm-row">
                  <span className="cr-label">{c}</span>
                  <span className="cr-val">{cuentaSi(colecciones[c])}</span>
                </div>
              ))}
              <div className="confirm-row" style={{ borderTop: "2px solid var(--accent)", marginTop: 8, paddingTop: 10 }}>
                <span className="cr-label" style={{ fontWeight: 700 }}>TOTAL</span>
                <span className="cr-val" style={{ fontWeight: 700, color: "var(--accent)" }}>{totalRegistros}</span>
              </div>
            </div>

            {validacion.errores.length > 0 && (
              <div className="alert alert-red">
                <span className="alert-icon"><Ic e="❌" /></span>
                <div className="alert-body">
                  <div className="alert-title">Errores ({validacion.errores.length})</div>
                  <div className="alert-desc">Corrige estos problemas antes de subir:</div>
                  <ul style={{ margin: "8px 0 0 16px", padding: 0 }}>
                    {validacion.errores.map((e, i) => <li key={i} className="text-sm">{e}</li>)}
                  </ul>
                </div>
              </div>
            )}

            {validacion.advertencias.length > 0 && (
              <div className="alert alert-gold">
                <span className="alert-icon"><Ic e="⚠️" /></span>
                <div className="alert-body">
                  <div className="alert-title">Advertencias</div>
                  <ul style={{ margin: "4px 0 0 16px", padding: 0 }}>
                    {validacion.advertencias.map((a, i) => <li key={i} className="text-sm">{a}</li>)}
                  </ul>
                </div>
              </div>
            )}

            <div className="gap-row mt-3">
              <button className="btn btn-outline" style={{ flex: 1 }} onClick={() => setPaso("inicio")}>Cancelar</button>
              <button className="btn btn-accent" style={{ flex: 1 }} onClick={subir} disabled={!validacion.ok}>
                {validacion.ok ? "Subir catálogos →" : "Corrige errores primero"}
              </button>
            </div>
          </>
        )}

        {paso === "subiendo" && (
          <div className="card" style={{ textAlign: "center", padding: "32px 16px" }}>
            <div style={{ fontSize: 48 }}><Ic e="☁️" /></div>
            <div className="font-bold mt-2">Subiendo a la nube...</div>
            <div className="text-sm text-muted mt-1">Esto puede tomar unos segundos. No cierres esta pantalla.</div>
          </div>
        )}

        {paso === "hecho" && (
          <>
            <div className="alert alert-green">
              <span className="alert-icon"><Ic e="✅" /></span>
              <div className="alert-body">
                <div className="alert-title">¡Listo!</div>
                <div className="alert-desc">Se dieron de alta los que faltaban; lo que ya estaba no se tocó. Suben a la nube como cualquier captura. A cada persona ponle su PIN en Equipo.</div>
              </div>
            </div>
            <div className="card">
              <div className="card-title">Resumen</div>
              {Object.entries(resumen || {}).map(([c, r]) => (
                <div key={c} className="confirm-row">
                  <span className="cr-label">{c}</span>
                  <span className="cr-val" style={{ color: r.ok ? "var(--safe)" : "var(--red)" }}>
                    {r.ok ? (r.omitido ? "— sin datos" : enPlural(`✓ ${r.cantidad} nuevo(s)${r.repetidos ? enPlural(` · ${r.repetidos} ya estaba(n)`) : ""}`)) : `✗ ${r.error}`}
                  </span>
                </div>
              ))}
            </div>
            <button className="btn btn-outline" onClick={onClose}>Cerrar</button>
          </>
        )}

        {paso === "error" && (
          <>
            <div className="alert alert-red">
              <span className="alert-icon"><Ic e="❌" /></span>
              <div className="alert-body">
                <div className="alert-title">Hubo un problema</div>
                <div className="alert-desc">{errorMsg || "Algo salió mal. Revisa el detalle abajo."}</div>
              </div>
            </div>
            {resumen && (
              <div className="card">
                <div className="card-title">Detalle</div>
                {Object.entries(resumen).map(([c, r]) => (
                  <div key={c} className="confirm-row">
                    <span className="cr-label">{c}</span>
                    <span className="cr-val" style={{ color: r.ok ? "var(--safe)" : "var(--red)" }}>
                      {r.ok ? `✓ ${r.cantidad}` : `✗ ${r.error}`}
                    </span>
                  </div>
                ))}
              </div>
            )}
            <button className="btn btn-outline" onClick={() => setPaso("inicio")}>Volver a intentar</button>
          </>
        )}

      </div>
    </div>
  );
}

export default SubirCatalogos;

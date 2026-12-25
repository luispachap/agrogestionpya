// La pantalla «ImportarDocumentos» y lo que sólo ella usa. Salió de App.jsx TAL CUAL (etapa 3 de docs/PARTIR-APP.md): se baja hasta
// que se abre (src/perezosa.jsx). Lo que comparte con otras pantallas lo trae de ../piezas.jsx.
import { porQue } from "../porQue.js";
import { unico, diaConNombre, fechaDicha, conFechasDichas, periodoCorto, Alza, enPlural } from "../calculos.js";
import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { supabase, supabaseListo, LLAVES } from "../supabase";
import { ESTADOS as ESTADOS_DOC, decirCuantos, CLASES as CLASES_DOC, CAMPOS_DE, NOMBRE_DE_CAMPO, esBasura, proponer, refrescar, recibirDocumento, anotarLectura, confirmarIncorporacion, descartarDocumento, eventoDeAprendizaje, bandejaDe, historicoDe, aprendidosDe, resumenDeBandeja, resumenDelHistorico } from "../importacion.js";
import { leerHojaDeEnvios, resumenDeEnvios } from "../hojaDeEnvios.js";
import { abrirArchivo, originalDe, guardarPropuesta, leerPropuesta, olvidarPropuesta, imagenParaIA, paginasParaIA, pedirInterpretacion, leerPresupuestoIA, expandirZips, pedirAlSat } from "../importador.js";
import { conexionSat, mesPasado, revisarPeriodo, claveDeSolicitud, NOMBRE_DE_TIPO, deBase64 } from "../satDescarga.js";
import { sinDatosSensibles, NIVELES as NIVELES_IA, necesitaIA, pedidoDeHoja, pedidoDeTexto, resultadoConIA, metricasDeIA, costoMaximo, enDolares, hastaEnDolares, estadoDelPresupuesto, NOMBRE_DE_RESULTADO } from "../interpretacion.js";
import { entenderHoja, fecharRaya, anotarDocumento } from "../importacion.js";
import { CLASES_DE_CLAVE, catalogoDeClaves, listaDeClaves, aprenderClave, relacionDeRenglon, decirRelacion, clavesPorPreguntar, usoDeClaves, referenciasDeClaves, sugerenciasDe, parecidasDe, decirFuente, CLASE_REFERENCIA, ligarParcela, ligasDeParcelas, TIPOS_DE_LIGA } from "../claves.js";
import { fuentesPorDia, cotejar } from "../cotejo.js";
import { cruceDelMes, mesesConMovimiento, ligarFactura, sinFacturaDicho } from "../cruceSat.js";
import { fmt, fmtN, mesEnPalabras, fechaCorta } from "../calculos";
import { cuantos } from "../deQueSePregunta.js";
import { aguinaldoPorRegistrar } from "../partes/aguinaldo.jsx";
import { Facturas, FacturasPorMeter } from "../partes/facturas.jsx";
import { facturasPorMeter, dichoQueSigue, leFaltaLectura, historicoSinMetidas, queDiceLaBandeja, laBandeja } from "../facturasDeUnJalon.js";
import RayaAlCosto from "./RayaAlCosto.jsx";
import ListaDeNomina from "./ListaDeNomina.jsx";
import { renglonesDelHistorico, archivosPorCompletar, CLASE_HISTORICA, cuentaEnElRancho } from "../historicoLotes.js";
// La raya semanal que trae lo PAGADO (la de 2026): se mete entera. Las de foto o las de 2024 siguen preguntando sus claves.
const esRayaConPagos = (r) => r?.clase === "raya" && (r.propuestas || []).some(p => p.datos?.clase === "raya_pago");
import { acomodoDeLaRaya, dichoDelAcomodo } from "../acomodoRaya.js";
import { almacenListo, contenidoDeArchivo } from "../almacenArchivos.js";
import { today, Foto, quienDe, YMas } from "../piezas.jsx";

// ════════════════════════════════════════════════════════════════════════
//  IMPORTAR DOCUMENTOS: muchos papeles de un jalón (sueltos, por montones o
//  una carpeta entera). Cada uno se abre EN ESTE APARATO, se dice qué es y se
//  propone qué hacer con él; nada entra hasta que una persona lo confirma.
//  Las reglas viven en importacion.js; aquí sólo se enseñan y se guardan.
// ════════════════════════════════════════════════════════════════════════
let __inicioSabido;   // la fecha de inicio de operaciones, ya preguntada a la base en esta sesión
function useInicioDeOperaciones() {
  const [v, setV] = useState(__inicioSabido !== undefined ? { sabido: true, inicio: __inicioSabido } : { sabido: false, inicio: null });
  useEffect(() => {
    if (v.sabido) return; let vivo = true;
    (async () => {
      if (import.meta.env.DEV && typeof window !== "undefined" && window.__agroInicio !== undefined) { __inicioSabido = window.__agroInicio; if (vivo) setV({ sabido: true, inicio: __inicioSabido }); return; }
      if (!supabaseListo) { if (vivo) setV({ sabido: true, inicio: null, sinNube: true }); return; }
      try {
        const { data: o, error } = await supabase.from("operacion").select("inicio_operaciones").maybeSingle();
        if (error) throw error;
        __inicioSabido = o?.inicio_operaciones || null; if (vivo) setV({ sabido: true, inicio: __inicioSabido });
      } catch { if (vivo) setV({ sabido: false, inicio: null, falla: true }); }
    })();
    return () => { vivo = false; };
  }, [v.sabido]);
  return v;
}
const NOMBRE_DE_DESTINO = { egresos: "Gasto por registrar", historico: "Al histórico (no crea nada de hoy)", trabajadores: "Persona para el catálogo", proveedores: "Proveedor para el catálogo" };
// Una clave de una raya que todavía no se sabe qué significa. La app pregunta; no propone significado.
// Lo que un documento anterior decía de una clave. Es una pista con su procedencia: la persona decide si la usa.
const COMO_CLASE = { actividad: "una actividad", ubicacion: "una ubicación", cultivo: "un cultivo", general: "trabajo general" };
function PistaDeClave({ r, onUsar }) {
  return (<div className="text-xs" style={{ marginTop: 4, padding: "6px 8px", border: "1px dashed var(--border-soft)", borderRadius: 8 }}>
    {r.parecida ? <>Se parece a <b>{r.claveDeLaReferencia}</b>, que en </> : <>En </>}{r.fuentes.map(decirFuente).join(" y en ")} {r.parecida ? "era" : "esta clave era"} {COMO_CLASE[r.clase] || r.clase}: <b>«{r.significado}»</b>{r.cultivoAsociado ? `, con cultivo ${r.cultivoAsociado}` : ""}.
    {" "}<span className="text-muted">{r.parecida ? "Parecerse no es ser la misma. " : ""}{r.variasInterpretaciones ? "Hay más de una interpretación de esta clave. " : ""}{r.estado === "otra_clase" ? "Aquí se usa para otra cosa: no se mezcla. " : "Vigencia por confirmar."}</span>
    {onUsar && r.estado !== "otra_clase" && <div className="acc-row" style={{ marginTop: 4 }}><button aria-label={`Usar ${r.significado}`} onClick={() => onUsar(r)}>Usar «{r.significado}»</button></div>}
  </div>);
}
function PreguntaDeClave({ p, onGuardar, pistas = [] }) {
  const [clase, setClase] = useState(p.clase || "");
  const [que, setQue] = useState("");
  const [de, setDe] = useState(null);
  const [dice, setDice] = useState(null);
  const pide = clase === "actividad" || clase === "ubicacion" || clase === "cultivo" || clase === "nota";
  const otras = (p.escritas || []).filter(x => x !== p.clave);
  return (<div style={{ borderTop: "1px solid var(--border-soft)", padding: "8px 0" }}>
    <div className="text-sm"><b>{p.clave}</b>{otras.length ? <span className="text-muted"> (en el papel: {otras.join(", ")})</span> : null} · sale {p.veces} {p.veces === 1 ? "vez" : "veces"}</div>
    {p.ejemplo && <div className="text-xs text-muted">Por ejemplo: {p.ejemplo}</div>}
    {pistas.slice(0, 4).map((r, i) => <PistaDeClave key={i} r={r} onUsar={(p.clase && p.clase !== r.clase) ? null : (x) => { setClase(x.clase); setQue(x.significado); setDe({ documento: x.fuentes[0]?.documento || "", clave: x.claveDeLaReferencia || x.clave, ...(x.parecida ? { parecida: true } : {}) }); setDice(null); }} />)}
    {p.clase ? <div className="text-xs text-muted" style={{ marginTop: 2 }}>Por cómo está escrita, es {p.clase === "actividad" ? "una clave de actividad" : p.clase === "cultivo" ? "un cultivo" : p.clase === "general" ? "trabajo general" : "una clave de ubicación"}.</div>
      : <select className="inp" style={{ marginTop: 6 }} aria-label={`Qué es ${p.clave}`} value={clase} onChange={e => { setClase(e.target.value); setDice(null); }}><option value="">¿Qué es «{p.original}»?</option>{Object.entries(CLASES_DE_CLAVE).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select>}
    {pide && <input className="inp" style={{ marginTop: 6 }} aria-label={`Qué significa ${p.clave}`} placeholder={clase === "actividad" ? `¿Qué actividad es ${p.clave}?` : clase === "ubicacion" ? `¿Qué lugar es ${p.clave}?` : clase === "cultivo" ? "¿Qué cultivo es?" : "¿Qué quiere decir?"} value={que} onChange={e => { setQue(e.target.value); setDice(null); }} />}
    {dice && <div className="text-xs" style={{ color: dice.ok ? "var(--gold)" : "var(--red)", marginTop: 4 }}>{dice.texto}</div>}
    {clase && <div className="acc-row" style={{ marginTop: 6 }}><button onClick={() => { const r = onGuardar(p.original, clase, que, de); if (!r.ok || r.aviso) setDice({ ok: r.ok, texto: r.ok ? r.aviso : r.dice }); }}>Guardar {p.clave}</button></div>}
  </div>);
}
// Una equivalencia ya guardada: se puede corregir; lo anterior queda a la vista.
function ClaveGuardada({ c, usos, onGuardar }) {
  const [edita, setEdita] = useState(false);
  const [que, setQue] = useState(c.significado);
  const [clase, setClase] = useState(c.clase);
  const [grupo, setGrupo] = useState(c.grupo || "");
  const [dice, setDice] = useState("");
  return (<div style={{ borderTop: "1px solid var(--border-soft)", padding: "6px 0" }}>
    <div className="flex-b text-sm"><span><b>{c.clave}</b> · {c.clase === "ignorar" ? "se ignora" : c.significado || (c.soloPeriodos ? "hoy: sin confirmar" : "—")}{c.grupo ? <span className="text-muted"> · grupo {c.grupo}</span> : null}</span><button className="btn-ghost" aria-label={`Corregir ${c.clave}`} onClick={() => { setEdita(x => !x); setQue(c.significado); setClase(c.clase); setGrupo(c.grupo || ""); setDice(""); }}>{edita ? "Cancelar" : "Corregir"}</button></div>
    <div className="text-xs text-muted">{c.deArranque ? "Lo dijo Luis al arrancar" : c.soloPeriodos ? "Confirmada sólo para unas fechas; fuera de ellas se sigue preguntando" : `Lo guardó ${c.quien || "alguien"} el ${fechaDicha(c.fecha)}`}{usos ? ` · sale ${usos} ${usos === 1 ? "vez" : "veces"} en lo ya importado` : ""}{c.anteriores.length ? ` · antes decía: ${c.anteriores.map(a => `«${a.significado || "se ignora"}»`).join(", ")}` : ""}{c.mismaQue ? ` · es otra forma de escribir ${c.mismaQue}${c.denominacionDe ? ` (así venía en ${c.denominacionDe})` : ""}` : ""}{c.puedeSer ? " · puede ser más de un lugar: no se escoge, se pregunta" : ""}</div>
    {(c.periodos || []).map((x, i) => <div key={i} className="text-xs" style={{ color: "var(--gold)" }}>{x.desde && x.hasta ? Alza(periodoCorto(x.desde, x.hasta)) : `Del ${fechaDicha(x.desde) || "…"} al ${fechaDicha(x.hasta) || "…"}`}: «{x.significado}»{x.quien ? ` · lo confirmó ${x.quien}` : ""}</div>)}
    {edita && <><select className="inp" style={{ marginTop: 6 }} aria-label={`Qué es ${c.clave}`} value={clase} onChange={e => setClase(e.target.value)}>{Object.entries(CLASES_DE_CLAVE).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select>
      <input className="inp" style={{ marginTop: 6 }} aria-label={`Nuevo significado de ${c.clave}`} value={que} onChange={e => setQue(e.target.value)} />
      {clase === "ubicacion" && <input className="inp" style={{ marginTop: 6 }} aria-label={`Grupo de ${c.clave}`} placeholder="Grupo (opcional): San Felipe, Ranchos 50s…" value={grupo} onChange={e => setGrupo(e.target.value)} />}
      <div className="text-xs text-muted" style={{ marginTop: 4 }}>Al corregir, lo ya importado con {c.clave} se enseña con el significado nuevo, pero cada renglón conserva el código del papel y lo que se entendió el día que se incorporó: nada confirmado se reescribe.</div>
      {dice && <div className="text-xs" style={{ color: "var(--red)", marginTop: 4 }}>{dice}</div>}
      <div className="acc-row" style={{ marginTop: 6 }}><button onClick={() => { const r = onGuardar(c.clave, clase, que, null, clase === "ubicacion" ? grupo : undefined); if (r.ok) setEdita(false); else setDice(r.dice); }}>Guardar corrección</button></div></>}
  </div>);
}

// ════════════════════════════════════════════════════════════════════════
//  DEL SAT: la descarga masiva con la e.firma. La e.firma se abre EN ESTE APARATO y vive sólo en la memoria de esta
//  pestaña: no se guarda en ningún lado y se olvida al salir. Las peticiones salen ya firmadas; el servidor sólo las
//  pasa al SAT. Lo que llega entra a la bandeja como cualquier XML: nada se registra sin confirmarlo.
//  Lo que se recuerda en el aparato es la lista de solicitudes (RFC, tipo, periodo, número del SAT, cómo va): nada
//  de la e.firma.
// ════════════════════════════════════════════════════════════════════════
const SOLICITUDES = "sat-solicitudes";
const ESTADO_EN_PALABRAS = { pedida: "Pedida al SAT", en_proceso: "El SAT la está armando", aceptada: "El SAT la aceptó; todavía no está lista", terminada: "Lista", bajada: "Bajada a la bandeja", sin_comprobantes: "El SAT no encontró comprobantes", error: "No se pudo" };
function DescargaSat({ hoy, recibir, ocupado, irABandeja }) {
  const firmaRef = useRef(null), conexionRef = useRef(null), revisandoRef = useRef(false);
  const [publica, setPublica] = useState(null);                 // { rfc, nombre, vence } — lo único que se enseña
  const [cer, setCer] = useState(null), [key, setKey] = useState(null), [contrasena, setContrasena] = useState("");
  const [abriendo, setAbriendo] = useState(false);
  const inicial = mesPasado(hoy);
  const [tipo, setTipo] = useState("recibidos"), [desde, setDesde] = useState(inicial.desde), [hasta, setHasta] = useState(inicial.hasta);
  const [solicitudes, setSolicitudes] = useState([]);
  const [dice, setDice] = useState(null);                       // { ok, texto }
  const [trabajando, setTrabajando] = useState("");
  const solRef = useRef([]); solRef.current = solicitudes;
  useEffect(() => { let vivo = true; leerPropuesta(LLAVES.importacion, SOLICITUDES).then(l => { if (vivo && Array.isArray(l)) setSolicitudes(l); }); return () => { vivo = false; firmaRef.current = null; conexionRef.current = null; }; }, []);
  const guardarLista = (fn) => setSolicitudes(prev => { const l = fn(prev); guardarPropuesta(LLAVES.importacion, SOLICITUDES, l); return l; });
  const cambiar = (clave, cambio) => guardarLista(l => l.map(x => x.clave === clave ? { ...x, ...cambio, revisada: new Date().toISOString() } : x));

  const abrir = async () => {
    setDice(null); setAbriendo(true);
    try {
      const [c, k] = await Promise.all([cer?.arrayBuffer(), key?.arrayBuffer()]);
      const { abrirFirma } = await import("../firmaSat.js");
      const r = await abrirFirma({ cer: c ? new Uint8Array(c) : null, key: k ? new Uint8Array(k) : null, contrasena });
      setContrasena("");
      if (!r.ok) { setDice({ ok: false, texto: r.dice }); return; }
      firmaRef.current = r.firma; conexionRef.current = conexionSat(r.firma, pedirAlSat);
      setPublica({ rfc: r.firma.rfc, nombre: r.firma.nombre, vence: r.firma.vence }); setCer(null); setKey(null);
    } catch (e) { setDice({ ok: false, texto: `No se pudo abrir la e.firma (${porQue(e)}).` }); }
    finally { setAbriendo(false); }
  };
  const olvidar = () => { firmaRef.current = null; conexionRef.current = null; setPublica(null); setDice({ ok: true, texto: "La e.firma se olvidó en este aparato." }); };

  // Bajar los paquetes de una solicitud lista y meterlos a la bandeja (cada paquete es un ZIP de XML).
  const bajar = async (s, paquetes) => {
    const sat = conexionRef.current; if (!sat) return;
    const hechos = new Set(s.bajados || []);
    for (const [i, id] of paquetes.entries()) {
      if (hechos.has(id)) continue;
      setTrabajando(`Bajando el paquete ${i + 1} de ${paquetes.length}…`);
      const r = await sat.descargar(id);
      if (!r.ok) { cambiar(s.clave, { dice: r.dice }); setDice({ ok: false, texto: r.dice }); return; }
      const nombre = `SAT ${s.tipo === "emitidos" ? "emitidas" : "recibidas"} ${s.desde} a ${s.hasta} paquete ${i + 1}.zip`;
      const archivo = new File([deBase64(r.paqueteBase64)], nombre, { type: "application/zip" });
      setTrabajando("Leyendo los XML del paquete…");
      const r2 = await recibir([archivo]);
      if (!r2 || r2.ocupado || r2.sinInicio) { const t = r2?.sinInicio ? "Falta señal para saber la fecha de inicio de operaciones; el paquete se vuelve a bajar en un rato." : "Se está leyendo otra cosa en la bandeja; el paquete se baja en cuanto termine."; cambiar(s.clave, { dice: t }); setDice({ ok: false, texto: t }); return; }
      hechos.add(id); cambiar(s.clave, { bajados: [...hechos] });
    }
    cambiar(s.clave, { estado: "bajada", dice: null });
    setDice({ ok: true, texto: `Listo: lo del SAT (${periodoCorto(s.desde, s.hasta)}) ya está en la bandeja. Nada se registra hasta que lo confirmes.` });
  };
  // Preguntarle al SAT cómo va cada solicitud que no ha terminado.
  const revisar = async () => {
    const sat = conexionRef.current; if (!sat || revisandoRef.current) return;
    const pendientes = solRef.current.filter(s => s.rfc === firmaRef.current?.rfc && ["pedida", "aceptada", "en_proceso", "terminada"].includes(s.estado));
    if (!pendientes.length) return;
    revisandoRef.current = true;
    try {
      for (const s of pendientes) {
        setTrabajando(`Preguntando al SAT (${periodoCorto(s.desde, s.hasta)})…`);
        const v = await sat.verificar(s.idSolicitud);
        if (!v.ok) { cambiar(s.clave, { estado: v.estado && ["error", "rechazada", "vencida"].includes(v.estado) ? "error" : s.estado, dice: v.dice }); if (v.estado) setDice({ ok: false, texto: v.dice }); continue; }
        if (v.sinComprobantes) { cambiar(s.clave, { estado: "sin_comprobantes", numero: 0, dice: null }); continue; }
        if (v.estado !== "terminada") { cambiar(s.clave, { estado: v.estado, dice: null }); continue; }
        cambiar(s.clave, { estado: "terminada", numero: v.numero, paquetes: v.paquetes, dice: null });
        await bajar({ ...s, paquetes: v.paquetes }, v.paquetes);
      }
    } finally { revisandoRef.current = false; setTrabajando(""); }
  };
  // Mientras la e.firma esté abierta y haya algo en camino, se pregunta solo cada minuto.
  useEffect(() => {
    if (!publica) return undefined;
    const cada = setInterval(() => { if (document.visibilityState === "visible") revisar(); }, 60000);
    return () => clearInterval(cada);
  }, [publica]);

  const pedir = async () => {
    setDice(null);
    const per = revisarPeriodo({ desde, hasta, hoy }); if (!per.ok) { setDice({ ok: false, texto: per.dice }); return; }
    const firma = firmaRef.current, sat = conexionRef.current; if (!firma || !sat) return;
    const clave = claveDeSolicitud({ rfc: firma.rfc, tipo, desde, hasta });
    const ya = solRef.current.find(s => s.clave === clave && s.estado !== "error");
    if (ya) { setDice({ ok: false, texto: `Ese mismo periodo ya se pidió en este aparato (${ESTADO_EN_PALABRAS[ya.estado] || ya.estado}). El SAT sólo deja pedir el mismo periodo pocas veces.` }); return; }
    setTrabajando("Pidiendo al SAT…");
    try {
      const r = await sat.solicitar({ tipo, desde, hasta });
      if (!r.ok) { setDice({ ok: false, texto: r.dice }); return; }
      const nueva = { clave, rfc: firma.rfc, tipo, desde, hasta, idSolicitud: r.idSolicitud, estado: "pedida", pedida: new Date().toISOString() };
      guardarLista(l => [nueva, ...l.filter(x => x.clave !== clave)]);
      solRef.current = [nueva, ...solRef.current.filter(x => x.clave !== clave)];
      setDice({ ok: true, texto: "El SAT recibió la solicitud. Tarda de unos minutos a unas horas en armar el paquete: deja esta pantalla abierta o vuelve luego, abre la e.firma y toca «Preguntar cómo va»." });
    } finally { setTrabajando(""); }
    await revisar();
  };

  const mias = publica ? solicitudes.filter(s => s.rfc === publica.rfc) : solicitudes;
  return (<>
    <div className="card captura">
      <div className="card-title">Bajar las facturas del SAT</div>
      <div className="text-xs text-muted" style={{ marginBottom: 8 }}>Con la e.firma (FIEL) del RFC: el SAT entrega los XML del periodo, entran a la bandeja como cualquier factura y se meten en "Facturas". Lo repetido no entra dos veces y nada se registra sin que lo confirmes.</div>
      {!publica && <>
        <div className="text-xs" style={{ marginBottom: 8, padding: "6px 8px", border: "1px dashed var(--border-soft)", borderRadius: 8 }}>La e.firma se abre en este aparato y <b>no se guarda en ningún lado</b>: ni en la base, ni en el servidor, ni en el teléfono. Al salir de esta pantalla se olvida.</div>
        <label className="text-xs text-muted">Certificado (.cer)</label>
        <input className="inp" type="file" accept=".cer" aria-label="Certificado de la e.firma (.cer)" onChange={e => { setCer(e.target.files?.[0] || null); setDice(null); }} />
        <label className="text-xs text-muted">Llave privada (.key)</label>
        <input className="inp" type="file" accept=".key" aria-label="Llave privada de la e.firma (.key)" onChange={e => { setKey(e.target.files?.[0] || null); setDice(null); }} />
        <label className="text-xs text-muted">Contraseña de la e.firma</label>
        <input className="inp" type="password" autoComplete="off" aria-label="Contraseña de la e.firma" value={contrasena} onChange={e => { setContrasena(e.target.value); setDice(null); }} />
        <div className="captura-pie">
          {dice && <div role={dice.ok ? "status" : "alert"} className="text-sm" style={{ color: dice.ok ? "var(--safe)" : "var(--red)", marginBottom: 6 }}>{dice.texto}</div>}
          <button className="btn-accent" disabled={abriendo} onClick={abrir}>{abriendo ? "Abriendo…" : "Abrir la e.firma"}</button>
        </div>
      </>}
      {publica && <>
        <div className="flex-b" style={{ marginBottom: 8 }}><div className="text-sm"><b>{publica.rfc}</b>{publica.nombre ? ` · ${publica.nombre}` : ""}<div className="text-xs text-muted">e.firma abierta en este aparato · vence el {fechaDicha(publica.vence)}</div></div><button className="btn-ghost" onClick={olvidar}>Olvidarla</button></div>
        <div style={{ display: "flex", gap: 6, marginBottom: 8 }}>{Object.entries(NOMBRE_DE_TIPO).map(([k, t]) => <button key={k} className={`tab-pill${tipo === k ? " active" : ""}`} aria-pressed={tipo === k} onClick={() => setTipo(k)}>{t}</button>)}</div>
        <div style={{ display: "flex", gap: 8 }}><div style={{ flex: 1 }}><label className="text-xs text-muted">Desde</label><input className="inp" type="date" aria-label="Desde" value={desde} onChange={e => setDesde(e.target.value)} /></div><div style={{ flex: 1 }}><label className="text-xs text-muted">Hasta</label><input className="inp" type="date" aria-label="Hasta" value={hasta} onChange={e => setHasta(e.target.value)} /></div></div>
        <div className="text-xs text-muted" style={{ marginTop: 4 }}>De entrada, el mes pasado completo. Sólo se piden los XML vigentes (los cancelados el SAT no los entrega como XML).</div>
        {trabajando && <div role="status" className="text-sm" style={{ marginTop: 8 }}>{trabajando}</div>}
        <div className="captura-pie">
          {dice && <div role={dice.ok ? "status" : "alert"} className="text-sm" style={{ color: dice.ok ? "var(--safe)" : "var(--red)", marginBottom: 6 }}>{dice.texto}</div>}
          <button className="btn-accent" disabled={!!trabajando || ocupado} onClick={pedir}>Pedir al SAT</button>
        </div>
      </>}
    </div>
    <div className="card">
      <div className="flex-b"><span className="card-title" style={{ marginBottom: 0 }}>Lo que se ha pedido desde este aparato</span>{publica && mias.some(s => ["pedida", "aceptada", "en_proceso", "terminada"].includes(s.estado)) && <button className="btn-ghost" disabled={!!trabajando} onClick={revisar}>Preguntar cómo va</button>}</div>
      {mias.length === 0 && <div className="text-sm text-muted" style={{ padding: "10px 0" }}>Todavía nada.</div>}
      {mias.map(s => <div key={s.clave} style={{ borderTop: "1px solid var(--border-soft)", padding: "8px 0" }}>
        <div className="flex-b text-sm"><b>{s.tipo === "emitidos" ? "Emitidas" : "Recibidas"} · {periodoCorto(s.desde, s.hasta)}</b><span className="text-xs" style={{ color: s.estado === "error" ? "var(--red)" : s.estado === "bajada" ? "var(--safe)" : "var(--gold)" }}>{ESTADO_EN_PALABRAS[s.estado] || s.estado}</span></div>
        <div className="text-xs text-muted">{s.rfc}{s.numero != null ? enPlural(` · ${s.numero} comprobante(s)`) : ""}{s.paquetes?.length ? enPlural(` · ${s.paquetes.length} paquete(s)`) : ""}{s.dice ? ` · ${s.dice}` : ""}</div>
        {s.estado === "bajada" && <button className="btn-ghost" style={{ marginTop: 4 }} onClick={irABandeja}>Ver en la bandeja</button>}
        {!publica && ["pedida", "aceptada", "en_proceso", "terminada"].includes(s.estado) && <div className="text-xs text-muted">Para saber cómo va, abre la e.firma de {s.rfc}.</div>}
      </div>)}
    </div>
  </>);
}

// EL CRUCE CON LO CAPTURADO: por mes, cada factura con su gasto (o su venta) y cada gasto con su factura. Las reglas viven
// en cruceSat.js; aquí sólo se enseñan y lo único que se guarda es lo que una persona dice: «es este gasto» o «no tiene factura».
const Renglon = ({ children }) => <div style={{ borderTop: "1px solid var(--border-soft)", padding: "8px 0" }}>{children}</div>;
const corto = (uuid) => String(uuid || "").slice(0, 8);
function CruceConLoCapturado({ data, upd, session, docs, inicio, irAFacturas }) {
  const rfcsPropios = (data.titulares || []).map(t => t.rfc).filter(Boolean);
  const meses = useMemo(() => mesesConMovimiento({ documentos: docs, egresos: data.egresos, ingresos: data.ingresos }), [docs, data.egresos, data.ingresos]);
  const [mes, setMes] = useState(null);
  const elMes = mes || meses.find(m => docs.some(d => d.cfdi?.fecha?.startsWith(m))) || meses[0] || today().slice(0, 7);
  const r = useMemo(() => cruceDelMes({ documentos: docs, egresos: data.egresos, ingresos: data.ingresos, rfcsPropios, inicio, mes: elMes }), [docs, data.egresos, data.ingresos, rfcsPropios.join(","), inicio, elMes]);
  const [dice, setDice] = useState(null), [nota, setNota] = useState({}), [ver, setVer] = useState({});
  const quien = { id: session.id, rol: session.role, nombre: session.nombre || "" }, hoy = today();
  const ligar = (lado, p, c) => {
    const sec = lado === "emitidas" ? "ingresos" : "egresos", reg = (data[sec] || []).find(x => x.id === c.registro.id);
    const x = ligarFactura(p.factura, reg, { quien, fecha: hoy, criterio: c.criterio });
    if (!x.ok) { setDice({ ok: false, texto: x.dice }); return; }
    upd(sec, { ...reg, ...x.cambio });
    setDice({ ok: true, texto: `Listo: la factura ${corto(p.factura.uuid)}… quedó ligada a «${reg.concepto || reg.proveedor || reg.cliente || "el registro"}». El importe no cambió.` });
  };
  const sinFactura = (g) => {
    const reg = (data.egresos || []).find(x => x.id === g.registro.id), x = sinFacturaDicho(reg, { quien, fecha: hoy, nota: nota[g.registro.id] || "" });
    if (!x.ok) { setDice({ ok: false, texto: x.dice }); return; }
    upd("egresos", { ...reg, ...x.cambio }); setNota(n => ({ ...n, [g.registro.id]: "" }));
    setDice({ ok: true, texto: `Anotado: «${reg.concepto || reg.proveedor || "el gasto"}» no tiene factura. Sigue contando igual; sólo no es deducible.` });
  };
  const deFactura = (f) => `${f.direccion === "emitida" ? (f.receptor.nombre || f.receptor.rfc) : (f.emisor.nombre || f.emisor.rfc)} · ${diaConNombre(f.fecha) || f.fecha} · ${fmt(f.total)}`;
  const deRegistro = (x) => `${x.concepto || x.proveedor || x.cliente || "Sin concepto"}${x.proveedor && x.concepto ? ` (${x.proveedor})` : ""}${x.cliente && x.concepto && !String(x.concepto).includes(x.cliente) ? ` (${x.cliente})` : ""} · ${diaConNombre(x.fecha) || x.fecha || "sin fecha"} · ${fmt(x.montoBruto ?? x.monto)}`;
  // Se llama como función, no como componente: definida aquí adentro, como componente se volvería a montar en cada tecleo.
  const posibles = (lado, lista, que) => lista.map(p => <Renglon key={p.factura.uuid}>
    <div className="text-sm"><b>{deFactura(p.factura)}</b></div>
    <div className="text-xs text-muted">Factura {corto(p.factura.uuid)}…{p.factura.concepto ? ` · ${p.factura.concepto}` : ""}</div>
    <div className="text-xs" style={{ margin: "4px 0" }}>{p.candidatos.length === 1 ? `Puede ser ${que} ya capturado:` : `Cuadran ${p.candidatos.length}; ninguno se escoge solo:`}</div>
    {p.candidatos.map(c => <div key={c.registro.id} style={{ padding: "6px 8px", border: "1px dashed var(--border-soft)", borderRadius: 8, marginBottom: 4 }}>
      <div className="text-sm">{deRegistro(c.registro)}</div>
      <div className="text-xs text-muted">{c.criterio}{c.tambienDe?.length ? ` · también cuadra con otra factura (${c.tambienDe.map(corto).join(", ")}…)` : ""}</div>
      <button className="btn-ghost" style={{ marginTop: 4 }} onClick={() => ligar(lado, p, c)}>{lado === "emitidas" ? "Es esta venta" : "Es este gasto"}</button>
    </div>)}
  </Renglon>);
  const t = r.totales;
  return (<>
    <div className="card">
      <div className="card-title">Cruce con lo capturado</div>
      <div className="text-xs text-muted" style={{ marginBottom: 8 }}>Cada factura del mes con su gasto o su venta, y cada gasto con su factura. Aquí no se registra nada solo: sólo se liga una factura a lo que ya estaba capturado, o se dice que un gasto no tiene factura.</div>
      <label className="text-xs text-muted">Mes</label>
      <select className="inp" aria-label="Mes del cruce" value={elMes} onChange={e => { setMes(e.target.value); setDice(null); }}>{(meses.includes(elMes) ? meses : [elMes, ...meses]).map(m => <option key={m} value={m}>{mesEnPalabras(m)}</option>)}</select>
      {rfcsPropios.length === 0 && <div className="text-xs" style={{ marginTop: 6, color: "var(--gold)" }}>No se sabe cuáles RFC son del rancho (faltan los titulares en Socios): todas las facturas se tomaron como recibidas.</div>}
      {dice && <div role={dice.ok ? "status" : "alert"} className="text-sm" style={{ marginTop: 8, color: dice.ok ? "var(--safe)" : "var(--red)" }}>{dice.texto}</div>}
      <div className="text-sm" style={{ marginTop: 10, lineHeight: 1.6 }}>
        <div>Facturas recibidas: <b>{t.recibidas}</b>{t.recibidas ? ` por ${fmt(t.recibidasMonto)}` : ""} · con su gasto: <b>{r.recibidas.ligadas.length}</b></div>
        <div>Facturas emitidas: <b>{t.emitidas}</b>{t.emitidas ? ` por ${fmt(t.emitidasMonto)}` : ""} · con su venta: <b>{r.emitidas.ligadas.length}</b></div>
        <div>Gastos del rancho sin factura: <b>{r.gastosSinFactura.length + r.gastosSinFacturaDicho.length}</b>{t.gastosSinFacturaMonto ? ` por ${fmt(t.gastosSinFacturaMonto)}` : ""}</div>
        <div style={{ marginTop: 4 }}>{r.pendientes ? <b style={{ color: "var(--gold)" }}>{r.pendientes} cosa{r.pendientes === 1 ? "" : "s"} por revisar</b> : <span style={{ color: "var(--safe)" }}>Nada por revisar en este mes.</span>}</div>
      </div>
      {r.sinFacturas && <div className="text-xs text-muted" style={{ marginTop: 6 }}>De este mes no hay facturas en la bandeja. Bájalas en «Del SAT» o súbelas (XML o ZIP) para que se crucen.</div>}
    </div>

    {(r.recibidas.posibles.length > 0 || r.recibidas.sinGasto.length > 0) && <div className="card">
      <div className="card-title">Facturas recibidas sin su gasto ligado</div>
      {posibles("recibidas", r.recibidas.posibles, "este gasto")}
      {r.recibidas.sinGasto.map(s => <Renglon key={s.factura.uuid}>
        <div className="text-sm"><b>{deFactura(s.factura)}</b></div>
        <div className="text-xs text-muted">Factura {corto(s.factura.uuid)}…{s.factura.concepto ? ` · ${s.factura.concepto}` : ""} · {s.porIncorporar ? "no hay ningún gasto capturado que cuadre; está por meter" : "no hay ningún gasto capturado que cuadre"}</div>
        {s.porIncorporar && <button className="btn-ghost" style={{ marginTop: 4 }} onClick={irAFacturas}>Meterla en Facturas</button>}
      </Renglon>)}
      {r.recibidas.sinGasto.length > 0 && <div className="text-xs text-muted" style={{ marginTop: 6 }}>Sin gasto capturado: {fmt(t.sinGastoMonto)}. Puede ser algo que nadie capturó, algo personal o algo que no es del rancho: si es así, descártala en la bandeja con su porqué.</div>}
    </div>}

    {r.gastosSinFactura.length > 0 && <div className="card">
      <div className="card-title">Gastos del mes sin factura</div>
      <div className="text-xs text-muted" style={{ marginBottom: 4 }}>No es un problema a esconder: un gasto sin factura no es deducible, y lo que importa es saber que existe. Si la factura va a llegar, déjalo así; si no, dilo.</div>
      {r.gastosSinFactura.map(g => <Renglon key={g.registro.id}>
        <div className="text-sm">{deRegistro(g.registro)}</div>
        {g.quizaEs.length > 0 && <div className="text-xs" style={{ color: "var(--gold)" }}>Puede ser la factura {g.quizaEs.map(corto).join(", ")}… (arriba)</div>}
        <div style={{ display: "flex", gap: 6, marginTop: 4 }}><input className="inp" style={{ flex: 1, marginBottom: 0 }} placeholder="Nota (opcional)" aria-label={`Nota de por qué no tiene factura: ${g.registro.concepto || g.registro.proveedor || "gasto"}`} value={nota[g.registro.id] || ""} onChange={e => setNota(n => ({ ...n, [g.registro.id]: e.target.value }))} /><button className="btn-ghost" onClick={() => sinFactura(g)}>No tiene factura</button></div>
      </Renglon>)}
    </div>}

    {(r.emitidas.posibles.length > 0 || r.emitidas.sinVenta.length > 0) && <div className="card">
      <div className="card-title">Facturas emitidas sin su venta ligada</div>
      {posibles("emitidas", r.emitidas.posibles, "esta venta")}
      {r.emitidas.sinVenta.map(s => <Renglon key={s.factura.uuid}>
        <div className="text-sm"><b>{deFactura(s.factura)}</b></div>
        <div className="text-xs text-muted">Factura {corto(s.factura.uuid)}… · no hay ninguna venta capturada que cuadre. Las ventas se registran en Finanzas (o al cobrar un embarque).</div>
      </Renglon>)}
    </div>}

    {(r.gastosSinFacturaDicho.length + r.ventasSinFactura.length + r.recibidas.descartadas.length + r.emitidas.descartadas.length + r.referencia.length + r.enOtraMoneda.length + r.ajenas.length + r.nomina + r.historicas + r.recibidas.ligadas.length + r.emitidas.ligadas.length) > 0 && <div className="card">
      <div className="card-title">Lo demás del mes</div>
      {[["ligadas", `Facturas ya ligadas a su gasto o venta: ${r.recibidas.ligadas.length + r.emitidas.ligadas.length}`, [...r.recibidas.ligadas, ...r.emitidas.ligadas].map(l => `${deFactura(l.factura)} → ${deRegistro(l.registro)}`)],
        ["dicho", `Gastos que alguien dijo que no tienen factura: ${r.gastosSinFacturaDicho.length}`, r.gastosSinFacturaDicho.map(g => `${deRegistro(g.registro)} · lo dijo ${g.registro.sinFactura?.por || "alguien"}${g.registro.sinFactura?.nota ? `: ${g.registro.sinFactura.nota}` : ""}`)],
        ["ventas", `Ventas sin factura emitida: ${r.ventasSinFactura.length}${t.ventasSinFacturaMonto ? ` por ${fmt(t.ventasSinFacturaMonto)}` : ""}`, r.ventasSinFactura.map(v => deRegistro(v.registro))],
        ["descartadas", `Facturas descartadas en la bandeja: ${r.recibidas.descartadas.length + r.emitidas.descartadas.length}`, [...r.recibidas.descartadas, ...r.emitidas.descartadas].map(d => `${deFactura(d.factura)} · ${d.motivo}`)],
        ["referencia", `Notas de crédito, complementos de pago y otros (no son gastos nuevos): ${r.referencia.length}`, r.referencia.map(deFactura)],
        ["moneda", `En otra moneda (no se cruzan: el importe no se convierte solo): ${r.enOtraMoneda.length}`, r.enOtraMoneda.map(f => `${deFactura(f)} ${f.moneda}`)],
        ["ajenas", `Entre RFC que no son titulares del rancho: ${r.ajenas.length}`, r.ajenas.map(deFactura)],
      ].filter(([, , l]) => l.length).map(([k, titulo, l]) => <div key={k} style={{ borderTop: "1px solid var(--border-soft)", padding: "6px 0" }}>
        <button className="btn-ghost" style={{ padding: "4px 0", minHeight: 40, width: "100%", textAlign: "left", fontSize: 13, justifyContent: "flex-start" }} aria-expanded={!!ver[k]} onClick={() => setVer(v => ({ ...v, [k]: !v[k] }))}>{ver[k] ? "▾" : "▸"} {titulo}</button>
        {ver[k] && l.map((x, i) => <div key={i} className="text-xs text-muted" style={{ padding: "2px 0 2px 14px" }}>{x}</div>)}
      </div>)}
      {r.nomina > 0 && <div className="text-xs text-muted" style={{ padding: "4px 0" }}>Recibos de nómina: {r.nomina}. No se cruzan con los pagos al personal.</div>}
      {r.historicas > 0 && <div className="text-xs text-muted" style={{ padding: "4px 0" }}>Anteriores al inicio de operaciones: {r.historicas}. Son histórico: no se cruzan.</div>}
    </div>}
    <div className="text-xs text-muted" style={{ padding: "0 4px 12px" }}>El SAT sólo entrega las facturas vigentes el día en que se bajan: si un proveedor cancela una después, aquí no se sabe hasta volver a bajar el mes.</div>
  </>);
}

// La nota de quien sube el documento: lo que sabe y el papel no dice («el pago que viene aquí es sólo el efectivo»).
function NotaDelDocumento({ doc, guardar }) {
  const [abierta, setAbierta] = useState(false), [texto, setTexto] = useState(""), [dice, setDice] = useState("");
  return (<div style={{ margin: "4px 0 8px" }}>
    {doc.nota && <div className="text-sm" style={{ borderLeft: "3px solid var(--accent)", paddingLeft: 8 }}>Nota: {doc.nota.texto} <span className="text-xs text-muted">— {doc.nota.quien} el {fechaDicha(doc.nota.fecha)}</span></div>}
    {!abierta ? <button className="btn-ghost" onClick={() => { setTexto(doc.nota?.texto || ""); setAbierta(true); }}>{doc.nota ? "Cambiar la nota" : "Agregar una nota sobre este documento"}</button>
      : <div style={{ marginTop: 4 }}>
        <textarea className="inp" rows={2} aria-label="Nota sobre este documento" placeholder="Lo que sabes y el papel no dice. Por ejemplo: el pago que viene aquí es sólo el efectivo." value={texto} onChange={e => setTexto(e.target.value)} />
        {dice && <div className="text-xs" role="alert" style={{ color: "var(--red)" }}>{dice}</div>}
        <div style={{ display: "flex", gap: 6, marginTop: 4 }}><button className="btn-accent" onClick={() => { const r = guardar(texto); if (r.ok) { setAbierta(false); setDice(""); } else setDice(r.dice); }}>Guardar la nota</button><button className="btn-ghost" onClick={() => setAbierta(false)}>Cancelar</button></div>
        <div className="text-xs text-muted" style={{ marginTop: 2 }}>Se enseña a quien revise el documento y, si se lee con IA, va como contexto. No cambia nada de lo leído.</div>
      </div>}
  </div>);
}

const CONTESTADO = "facturas-contestado";   // lo contestado en «Facturas» que todavía no se mete, en este aparato
function ImportarDocumentos({ data, add, upd, anotar, session, onClose, onIrCon, abrirEn = "" }) {
  const hoy = today(), quien = quienDe(session);
  const docs = useMemo(() => bandejaDe(data.eventos), [data.eventos]);
  const historico = useMemo(() => historicoDe(data.eventos), [data.eventos]);
  const aprendidos = useMemo(() => aprendidosDe(data.eventos), [data.eventos]);
  const catalogo = useMemo(() => catalogoDeClaves(data.eventos), [data.eventos]);
  const porCompletar = useMemo(() => archivosPorCompletar(data.eventos), [data.eventos]);
  const usos = useMemo(() => usoDeClaves(historico), [historico]);
  const ligas = useMemo(() => ligasDeParcelas(data.eventos), [data.eventos]);
  const [notaLiga, setNotaLiga] = useState({});
  const ligar = (clave, valor) => { const tipo = TIPOS_DE_LIGA[valor] ? valor : "parcela", nota = (notaLiga[clave] || "").trim();
    const r = ligarParcela({ catalogo: catalogoDeClaves(datosRef.current.eventos), clave, tipo, parcelaId: tipo === "parcela" ? valor : null, parcelas: datosRef.current.parcelas || [], nota, ...sello() });
    if (r.ok) { add("eventos", r.evento); setNotaLiga(x => ({ ...x, [clave]: "", [`dice:${clave}`]: "" })); } else setNotaLiga(x => ({ ...x, [`dice:${clave}`]: r.dice })); };
  const diasConVarias = useMemo(() => fuentesPorDia(historico).varias, [historico]);
  // Lo que decían los Excel anteriores de cada clave: referencias con su procedencia. Sólo se sugieren.
  const referencias = useMemo(() => referenciasDeClaves(historico), [historico]);
  const pistasDe = (clave, refs = referencias) => { const s = sugerenciasDe(clave, refs, catalogo); return s.length ? s : parecidasDe(clave, refs); };
  const ini = useInicioDeOperaciones();
  const [tab, setTab] = useState(["personas", "trabajo"].includes(abrirEn) ? "costo" : "bandeja");
  const [filtro, setFiltro] = useState("atender");
  const [avance, setAvance] = useState(null);          // { total, hechas, actual }
  const [aviso, setAviso] = useState([]);
  const porAguinaldo = useMemo(() => aguinaldoPorRegistrar(data), [data]);   // lo que trae la hoja y nadie ha registrado
  // Las facturas por meter, juntas por proveedor (facturasDeUnJalon.js). Mientras se lee un montón no se recalcula con cada archivo.
  const { egresos, creditos, proveedores, titulares, cajaRaya, cajachica, envios_bodega, compras, entradas_inv, parcelas, cultivos, maquinaria } = data, leyendo = !!avance;
  const facturas = useMemo(() => (leyendo ? null : facturasPorMeter({ documentos: docs, egresos, creditos, proveedores, titulares, cajaRaya, cajachica, envios_bodega, compras, entradas_inv, parcelas, cultivos, maquinaria })), [leyendo, docs, egresos, creditos, proveedores, titulares, cajaRaya, cajachica, envios_bodega, compras, entradas_inv, parcelas, cultivos, maquinaria]);
  const [dichoFacturas, setDichoFacturas] = useState(null);      // null: todavía no se busca lo que quedó contestado en este aparato
  // Cada respuesta deja sólo lo que sigue por meter: lo contestado hace un mes no contesta por las que lleguen hoy.
  const loUltimo = useRef(null); if (facturas) loUltimo.current = { facturas, parcelas, cultivos, maquinaria };
  const contestar = useCallback((f) => setDichoFacturas(d => f(loUltimo.current ? dichoQueSigue(d, loUltimo.current.facturas, loUltimo.current) : d || {})), []), irAFacturas = () => { setAbierto(null); setTab("facturas"); window.scrollTo(0, 0); };
  useEffect(() => { let vivo = true; leerPropuesta(LLAVES.importacion, CONTESTADO).then(x => { if (vivo) setDichoFacturas(y => y || x || {}); }); return () => { vivo = false; }; }, []);
  useEffect(() => { if (dichoFacturas) guardarPropuesta(LLAVES.importacion, CONTESTADO, dichoFacturas); }, [dichoFacturas]);
  const contestado = useMemo(() => (facturas ? dichoQueSigue(dichoFacturas, facturas, { parcelas, cultivos, maquinaria }) : {}), [dichoFacturas, facturas, parcelas, cultivos, maquinaria]);
  const [abierto, setAbierto] = useState(null);        // { doc, resultado, marcadas:Set, falta }
  const [ensena, setEnsena] = useState(null);          // { hoja, clase, mapa } — decir qué es una hoja
  const [motivo, setMotivo] = useState("");
  const [dice, setDice] = useState("");
  const trabajando = useRef(false);
  const archivosRef = useRef(null), carpetaRef = useRef(null);
  const datosRef = useRef(data); datosRef.current = data;
  const contexto = (extra = {}) => { const d = datosRef.current; return { inicio: ini.inicio, rfcsPropios: (d.titulares || []).map(t => t.rfc).filter(Boolean), egresos: d.egresos || [], historico: historicoDe(d.eventos), trabajadores: d.trabajadores || [], encargados: d.encargados || [], proveedores: d.proveedores || [], maquinaria: d.maquinaria || [], parcelas: d.parcelas || [], documentos: bandejaDe(d.eventos), aprendidos: aprendidosDe(d.eventos), claves: catalogoDeClaves(d.eventos), ...extra }; };
  // Guardar (o corregir) lo que significa una clave de las rayas. Queda para todos los documentos, también los ya importados.
  const guardarClave = (clave, clase, significado, docId = null, grupo = undefined, deReferencia = null, vigencia = {}) => { const r = aprenderClave({ catalogo: catalogoDeClaves(datosRef.current.eventos), clave, clase, significado, grupo, docId, deReferencia, ...vigencia, ...sello() }); if (r.ok) add("eventos", r.evento); return r; };
  const sello = () => ({ quien, cuando: new Date().toISOString(), fecha: hoy });
  const cede = () => new Promise(r => setTimeout(r, 0));

  // Lee un documento ya abierto y anota lo que salió. Las propuestas se quedan en este aparato hasta confirmarse.
  const leerYAnotar = async (doc, abiertoDeArchivo, vistos) => {
    if (abiertoDeArchivo.error) { add("eventos", anotarLectura({ doc, error: abiertoDeArchivo.error, ...sello() })); return { estado: "error", error: abiertoDeArchivo.error }; }
    const res = proponer({ ...doc, ...abiertoDeArchivo, id: doc.id }, contexto({ documentos: vistos || bandejaDe(datosRef.current.eventos) }));
    // (21 dic) La hoja de envíos de una cosecha (las ventas del chile) no es un papel de aquí: se reconoce y se manda a su pantalla.
    const envios = abiertoDeArchivo.hojas ? leerHojaDeEnvios(abiertoDeArchivo.hojas) : null;
    if (envios) { res.envios = envios; res.excepciones = [`Son los envíos de una cosecha (${envios.envios.length}): se meten en Salida por báscula, no aquí.`, ...(res.excepciones || [])]; }
    await guardarPropuesta(LLAVES.importacion, doc.id, res);
    add("eventos", anotarLectura({ doc, resultado: res, ...sello() }));
    return { estado: res.estado, res };
  };
  const recibir = async (lista) => {
    if (trabajando.current) return { ocupado: true };
    const escogidos = [...lista].filter(f => !esBasura(f.webkitRelativePath || f.name));
    if (escogidos.length === 0) return { recibidos: 0 };
    if (!ini.sabido) { setAviso(["Todavía no se sabe la fecha de inicio de operaciones (hace falta señal para preguntarla). Sin ella no se puede decidir qué es histórico: intenta de nuevo cuando haya conexión."]); return { recibidos: 0, sinInicio: true }; }
    trabajando.current = true; setAviso([]); setDice("");
    // Un ZIP (el del portal de facturas o el paquete de la descarga masiva) se abre aquí y entra archivo por archivo.
    const { archivos, notas: notasDeZip } = await expandirZips(escogidos);
    const lote = `L${unico()}`, notas = [...notasDeZip]; let repetidos = 0, sinOriginal = 0, recibidos = 0, releidos = 0, conEnvios = null;
    const vistos = bandejaDe(datosRef.current.eventos).slice(), huellas = new Set(vistos.map(d => d.huella));
    // De una factura que ya se dijo que no cuenta no se vuelve a preguntar por subir otra vez el ZIP del año (se regresa en «Facturas»).
    const yaDicho = new Set((facturas?.descartadas || []).flatMap(g => g.facturas.flatMap(f => f.docs.map(d => d.id))));
    for (let i = 0; i < archivos.length; i++) {
      const f = archivos[i]; setAvance({ total: archivos.length, hechas: i, actual: f.name }); await cede();
      const a = await abrirArchivo(f);
      if (!a.huella) { notas.push(`${f.name}: ${a.error}`); continue; }
      if (huellas.has(a.huella)) {
        // El mismo archivo otra vez (21 dic: Luis volvió a subir el de los chiles y «ya no lo dejó»). Si ya está
        // incorporado o leído y esperando revisión, no entra otra vez; si se quedó sin reconocer, con error o
        // descartado, se VUELVE A LEER con lo que la app sabe hoy: mismo documento, no uno nuevo.
        const ya = vistos.find(d => d.huella === a.huella);
        // Ya estaba metido, pero la app ahora le lee algo más (la caja y el aguinaldo de la bitácora): entra lo que faltaba.
        if (ya?.estado === "incorporado" && archivosPorCompletar(datosRef.current.eventos).some(x => x.docId === ya.id)) { const { _bytes: _b2, ...limpioIn } = a; notas.push(completarCon(ya, limpioIn)); continue; }
        // O se leyó antes de que la app supiera sacarle todo (los pagos de un comprobante de pago): se lee otra vez, sin meterlo de nuevo.
        if (!ya || yaDicho.has(ya.id) || !(["descartado", "error", "por_revisar", "recibido"].includes(ya.estado) || leFaltaLectura(ya))) { repetidos++; continue; }
        const { _bytes: _b, ...limpioYa } = a; const otra = await leerYAnotar(ya, limpioYa, vistos); releidos++;
        if (otra.res?.envios) conEnvios = { ...ya, estado: otra.estado };
        continue;
      }
      const conOriginal = almacenListo(); if (!conOriginal) sinOriginal++;
      const r = recibirDocumento({ huella: a.huella, nombre: a.nombre, ruta: a.ruta, formato: a.formato, bytes: a.bytes, lote, original: conOriginal ? originalDe(a) : null, eventos: [], ...sello() });
      if (!r.ok) { notas.push(`${f.name}: ${r.dice}`); continue; }
      const guardado = add("eventos", r.evento) || r.evento; huellas.add(a.huella); recibidos++;
      const doc = { id: r.evento.id, ...r.evento.datos, original: guardado?.datos?.original || null, estado: "recibido", intentos: 0, fecha: hoy, recibido: r.evento.cuando };
      const { _bytes, ...limpio } = a;
      const leido = await leerYAnotar(doc, limpio, vistos);
      vistos.push({ ...doc, estado: leido.estado, uuid: limpio.cfdi?.uuid || leido.res?.uuid || null });
      if (leido.res?.envios) conEnvios = { ...doc, estado: leido.estado };
    }
    if (repetidos) notas.unshift(enPlural(`${repetidos} archivo(s) ya se [había|habían] recibido antes: no se [recibió|recibieron] otra vez (está(n) en la lista).`));
    if (releidos) notas.unshift(enPlural(`${releidos} archivo(s) ya se [había|habían] subido y no se [había leído completo: se volvió|habían leído completos: se volvieron] a leer.`));
    if (sinOriginal) notas.push(enPlural(`Este aparato no deja guardar archivos (¿modo privado?): de ${sinOriginal} documento(s) se guardó lo leído, pero no el original.`));
    setAviso(notas); setAvance(null); trabajando.current = false; setFiltro("atender");
    // Los envíos de una cosecha no se incorporan aquí: se abre su ventana, que dice a dónde van y los lleva.
    if (conEnvios) await abrir(conEnvios);
    return { recibidos, repetidos, releidos };
  };
  // A UN ARCHIVO YA METIDO LA APP AHORA LE LEE ALGO MÁS (23 dic: la caja de la semana y el aguinaldo de la bitácora). Se lee otra vez
  // y entra sólo lo que no estaba; lo demás se reconoce por su renglón y no se repite.
  const completarCon = (d, leido) => {
    if (leido.error) return `${d.nombre}: ${leido.error}`;
    const r = proponer({ ...d, ...leido, id: d.id }, contexto()), k = confirmarIncorporacion({ doc: d, resultado: r, complemento: true, ...sello(), azar: Math.random });
    if (!k.ok) return `${d.nombre}: ${k.dice}`;
    for (const e of k.eventos) add("eventos", e);
    const de = (clase) => r.propuestas.filter(p => p.accion !== "duplicado" && p.datos.clase === clase).length, caja = de("caja_raya"), ag = de("raya_aguinaldo");
    return caja || ag ? `De «${d.nombre}» entró lo que faltaba: ${[caja ? `${caja} movimientos de la caja de la semana` : "", ag ? `el aguinaldo de ${ag} personas` : ""].filter(Boolean).join(" y ")}.` : `«${d.nombre}» ya estaba completo: no faltaba nada.`;
  };
  const completar = async (d) => {
    if (trabajando.current || !d) return; trabajando.current = true; setAviso([]); setAvance({ total: 1, hechas: 0, actual: d.nombre }); await cede();
    const contenido = d.original ? await contenidoDeArchivo(d.original) : null; let dicho = `El original de «${d.nombre}» no está en este aparato ni en la nube. Vuelve a subir el archivo y entra sólo lo que falta.`;
    if (contenido) { const blob = await (await fetch(contenido)).blob(), { _bytes, ...limpio } = await abrirArchivo(new File([blob], d.nombre, { type: blob.type })); dicho = completarCon(d, limpio); }
    setAvance(null); trabajando.current = false; setAviso([dicho]);
  };
  // Volver a leer uno que se quedó a medias, que tronó, o después de enseñarle una hoja: desde su original guardado.
  const releer = async (d) => {
    if (!d.original) return { estado: "sin_original" };
    const contenido = await contenidoDeArchivo(d.original);
    if (!contenido) return { estado: "sin_original" };
    const blob = await (await fetch(contenido)).blob();
    const a = await abrirArchivo(new File([blob], d.nombre, { type: blob.type }));
    const { _bytes, ...limpio } = a;
    return leerYAnotar(d, limpio);
  };
  const releerVarios = async (lista) => {
    if (trabajando.current || lista.length === 0) return; trabajando.current = true; let faltan = 0;
    for (let i = 0; i < lista.length; i++) { setAvance({ total: lista.length, hechas: i, actual: lista[i].nombre }); await cede(); if ((await releer(lista[i])).estado === "sin_original") faltan++; }
    setAvance(null); trabajando.current = false;
    setAviso(faltan ? [enPlural(`${faltan} documento(s) no se [pudo|pudieron] volver a leer porque su original no está en este aparato ni en la nube. Vuelve a subirlo(s).`)] : []);
  };
  const abrir = async (d) => {
    setDice(""); setMotivo(""); setEnsena(null);
    let res = await leerPropuesta(LLAVES.importacion, d.id);
    if (res) res = refrescar(res, contexto());
    // Lo que leyó la IA sin estar segura llega SIN marcar: la persona lo compara contra el papel y marca lo que sí va.
    const dudoso = !!res?.ia && !res.ia.confiable;
    setAbierto({ doc: d, resultado: res, marcadas: new Set(dudoso ? [] : (res?.propuestas || []).filter(p => p.accion !== "duplicado").map(p => p.llave)) });
  };
  // ── La lectura con IA: sólo para lo que los lectores gratuitos no pudieron, y sólo cuando una persona la pide ──
  const [presu, setPresu] = useState(undefined);
  const verPresupuesto = useCallback(async () => { setPresu(await leerPresupuestoIA()); }, []);
  useEffect(() => { verPresupuesto(); }, [verPresupuesto, tab, abierto?.doc?.id]);   // se vuelve a preguntar al abrir la pestaña o un documento: otro aparato pudo gastar
  const leerConIA = async (d, nivel = "economico") => {
    const nec = necesitaIA(d) || (d.ia ? { modo: d.ia.modo || "documento", via: d.ia.modo === "hoja" ? "hoja" : d.formato === "imagen" ? "imagen" : d.formato === "pdf" && !d.sinEntender ? "paginas" : "texto" } : null);
    if (!nec) return { error: "Este documento no necesita lectura con IA." };
    if (!d.original) return { error: "El original de este documento no está guardado: vuelve a subirlo." };
    const contenido = await contenidoDeArchivo(d.original);
    if (!contenido) return { error: "El original no está en este aparato ni en la nube: vuelve a subirlo." };
    const blob = await (await fetch(contenido)).blob();
    const pedido = { huella: d.huella, nivel, modo: nec.modo, nombre: d.nombre, imagenes: [], texto: "" }; let hojas = null, hojaIA = 0;
    if (nec.via === "imagen") { const r = await imagenParaIA(blob); if (!r.ok) return { error: r.dice }; pedido.imagenes = [r.imagen]; }
    else if (nec.via === "paginas") { const r = await paginasParaIA(blob, d.nombre); if (!r.ok) return { error: r.dice }; pedido.imagenes = r.imagenes; }
    else {
      const a = await abrirArchivo(new File([blob], d.nombre, { type: blob.type })); if (a.error) return { error: a.error };
      hojas = a.hojas || [];
      if (nec.via === "hoja") { hojaIA = hojas.findIndex(h => entenderHoja(h.filas, aprendidosDe(datosRef.current.eventos)).clase === "desconocido"); if (hojaIA < 0) return { error: "Esta hoja ya se reconoce sola: vuelve a leerla, sin IA." }; pedido.texto = pedidoDeHoja(hojas[hojaIA].filas); }
      else pedido.texto = pedidoDeTexto(a.texto || "");
      if (!pedido.texto.trim()) return { error: "El documento no trae texto que mandar a leer." };
    }
    // Los códigos que el rancho ya tiene registrados ayudan a leer un trazo dudoso (RA51 y no RASI). Sólo los códigos.
    // Lo que anotó quien lo subió: contexto para leerlo, sin datos sensibles.
    const nota = docs.find(x => x.id === d.id)?.nota?.texto; if (nota) pedido.nota = sinDatosSensibles(nota);
    if (nec.modo !== "hoja") pedido.claves = listaDeClaves(catalogoDeClaves(datosRef.current.eventos)).filter(c => ["actividad", "ubicacion", "general"].includes(c.clase)).map(c => c.clave);
    const respuesta = await pedirInterpretacion(pedido);
    const r = resultadoConIA({ ...d, hojas: hojas || undefined, hojaIA }, respuesta, contexto());
    verPresupuesto();
    if (r.error) return { error: r.error, motivo: r.motivo };
    const res = { ...r.resultado, ia: r.ia, ...(r.aprendido ? { aprendidoIA: r.aprendido } : {}) };
    await guardarPropuesta(LLAVES.importacion, d.id, res);
    add("eventos", anotarLectura({ doc: d, resultado: res, ia: r.ia, ...sello() }));
    return { estado: res.estado, res };
  };
  const leerVariosConIA = async (lista) => {
    if (trabajando.current || lista.length === 0) return; trabajando.current = true; const notas = []; let hechos = 0;
    for (let i = 0; i < lista.length; i++) {
      setAvance({ total: lista.length, hechas: i, actual: `${lista[i].nombre} (con IA)` }); await cede();
      const r = await leerConIA(lista[i]);
      if (r.error) { notas.push(`${lista[i].nombre}: ${r.error}`); if (["sin_presupuesto", "sin_llave", "sin_saldo", "llave_invalida", "sin_permiso", "sin_nube", "sin_senal", "sin_libreta"].includes(r.motivo)) { notas.push(`Se detuvo ahí: faltaron ${lista.length - i - 1} por leer.`); break; } }
      else hechos++;
    }
    setAvance(null); trabajando.current = false; setAviso([`Leídos con IA: ${hechos} de ${lista.length}. Revisa cada uno antes de incorporarlo.`, ...notas.slice(0, 6)]);
  };
  const leerEsteConIA = async (nivel) => {
    const d = abierto.doc; setDice(""); setLeyendoIA(true);
    const r = await leerConIA(d, nivel); setLeyendoIA(false);
    if (r.error) { setDice(r.error); return; }
    abrir({ ...d, estado: r.estado, resumen: r.res.resumen, excepciones: r.res.excepciones, ia: r.res.ia, iaMicrousd: (d.iaMicrousd || 0) + (r.res.ia?.microusd || 0) });
  };
  const [leyendoIA, setLeyendoIA] = useState(false);
  const confirmar = () => {
    const { doc, resultado, marcadas } = abierto;
    const c = confirmarIncorporacion({ doc, resultado: refrescar(resultado, contexto()), escogidas: [...marcadas], conIA: !!resultado.ia, ...sello(), azar: Math.random });
    if (!c.ok) { setDice(c.dice); return; }
    for (const o of c.registros) add(o.sec, o.item);
    for (const e of c.eventos) add("eventos", e);
    // Sólo se aprende de lo que una persona confirmó: ahora sí, las columnas que reconoció la IA quedan para las siguientes hojas iguales.
    if (resultado.aprendidoIA) { const a = eventoDeAprendizaje({ aprendidos, ...resultado.aprendidoIA, ...sello() }); if (a.ok) add("eventos", a.evento); }
    olvidarPropuesta(LLAVES.importacion, doc.id);
    const partes = Object.entries(c.cuenta).map(([k, n]) => enPlural(`${n} ${({ egresos: "gasto(s)", historico: "renglón(es) al histórico", trabajadores: "persona(s)", proveedores: "proveedor(es)" })[k] || k}`));
    setAbierto(null); setAviso([`«${doc.nombre}» incorporado: ${partes.join(" · ")}.${c.cuenta.egresos ? " Los gastos quedaron en Finanzas; los de «insumos» hay que decir qué fueron." : ""}`]);
  };
  // UNA RAYA SE METE ENTERA DE UN TOQUE (Luis, 10 dic: «lo de las propuestas se me hace una aberración… mete todo tú»):
  // todos sus renglones al histórico y, con eso, lo que la app ya sabe acomodar (claves de la hoja, lugares, personas,
  // ciclos; src/acomodoRaya.js). Lo que no se pudo queda dicho y se ve en «De la raya al costo».
  const meterRaya = () => {
    const { doc, resultado } = abierto, todas = resultado.propuestas.filter(p => p.accion !== "duplicado").map(p => p.llave);
    const c = confirmarIncorporacion({ doc, resultado: refrescar(resultado, contexto()), escogidas: todas, ...sello(), azar: Math.random });
    if (!c.ok) { setDice(c.dice); return; }
    for (const o of c.registros) add(o.sec, o.item);
    for (const e of c.eventos) add("eventos", e);
    olvidarPropuesta(LLAVES.importacion, doc.id);
    const d = datosRef.current, s = sello(), evs = [...(d.eventos || []), ...c.eventos];
    const a = acomodoDeLaRaya({ historico: renglonesDelHistorico(evs), eventos: evs, parcelas: d.parcelas || [], ranchos: d.ranchos || [], trabajadores: d.trabajadores || [], cultivos: d.cultivos || [], siembras: d.siembras || [], quien: s.quien, fecha: s.fecha, cuando: new Date(Date.now() + 1000).toISOString(), unico });
    for (const t of a.trabajadores) add("trabajadores", t);
    for (const e of a.eventos) add("eventos", e);
    for (const x of a.siembras) add("siembras", x);
    setAbierto(null); setTab("costo");
    const ag = resultado.propuestas.filter(p => p.accion !== "duplicado" && p.datos.clase === "raya_aguinaldo").length;
    setAviso([`«${doc.nombre}» metido: ${c.cuenta.historico || 0} renglones de la raya. ${dichoDelAcomodo(a)}`, ...(ag ? [`Trae el aguinaldo de ${ag} personas: se registra de un toque en Pagos al personal → Prestaciones.`] : [])]);
  };
  // LA LISTA DE NÓMINA FIRMADA se mete de un toque (src/listaNomina.js): la semana, la foto como lista firmada y el
  // documento como incorporado. Nada de pagos, abonos ni deudas.
  const meterLaLista = (hacer) => {
    const s = sello(), r = hacer({ quien: s.quien, cuando: s.cuando, fecha: s.fecha, azar: Math.random });
    if (!r.ok) return r;
    for (const e of r.eventos) add("eventos", e);
    const { doc, resultado } = abierto; olvidarPropuesta(LLAVES.importacion, doc.id); setAbierto(null);
    setAviso([`Lista de nómina metida (${periodoCorto(r.eventos[0].datos.desde, r.eventos[0].datos.hasta)}, ${r.eventos[0].datos.renglones.length} personas). Lo dispersado ya cuenta exacto en «De la raya al costo»; los préstamos se ven en Personal → Préstamos.`]);
    void resultado; return r;
  };
  const descartar = () => {
    const r = descartarDocumento({ doc: abierto.doc, motivo, ...sello() });
    if (!r.ok) { setDice(r.dice); return; }
    add("eventos", r.evento); olvidarPropuesta(LLAVES.importacion, abierto.doc.id); setAbierto(null);
  };
  const ensenar = async () => {
    const r = eventoDeAprendizaje({ aprendidos, encabezados: ensena.hoja.encabezadosVistos, clase: ensena.clase, mapa: Object.fromEntries(Object.entries(ensena.mapa).filter(([, v]) => v !== "" && v != null).map(([k, v]) => [k, Number(v)])), ...sello() });
    if (!r.ok) { setDice(r.dice); return; }
    add("eventos", r.evento); const d = abierto.doc; setEnsena(null); setDice("");
    await cede(); await cede(); const r2 = await releer(d);
    if (r2.estado === "sin_original") { setDice("Quedó aprendido para las siguientes, pero este documento no se pudo volver a leer: su original no está en este aparato. Vuelve a subirlo."); return; }
    abrir({ ...d, estado: r2.estado, resumen: r2.res?.resumen || "", error: r2.error || "", excepciones: r2.res?.excepciones || [] });
  };

  const vista = laBandeja(docs, facturas), res = resumenDeBandeja(vista);     // lo que «Facturas» ya explicó no cuenta como por atender
  const pe = estadoDelPresupuesto(presu), mi = useMemo(() => metricasDeIA(data.eventos), [data.eventos]);
  const candidatos = docs.filter(d => necesitaIA(d) && d.original && !d.ia);
  const costoDeCandidatos = candidatos.reduce((s, d) => s + costoMaximo("economico", { imagenes: d.formato === "imagen" ? 1 : d.formato === "pdf" && d.estado === "necesita_lectura" ? 3 : 0, caracteres: d.formato === "imagen" ? 0 : 6000 }), 0);
  const FILTROS = { atender: ["propuesto", "por_revisar", "necesita_lectura", "error", "recibido"], incorporado: ["incorporado"], duplicado: ["duplicado", "sin_uso", "descartado"], todos: null };
  const lista = vista.filter(d => !FILTROS[filtro] || FILTROS[filtro].includes(d.estado));
  const colorDe = (e) => ({ propuesto: "var(--accent)", incorporado: "var(--safe)", por_revisar: "var(--gold)", necesita_lectura: "var(--gold)", error: "var(--red)" })[e] || "var(--muted)";
  const pendientesDeLeer = docs.filter(d => d.estado === "recibido"), conError = docs.filter(d => d.estado === "error");
  const rh = resumenDelHistorico(historicoSinMetidas(historico, egresos)), mesesH = [...new Set(rh.map(x => x.mes))].sort().reverse();
  const soltar = (ev) => { ev.preventDefault(); if (ev.dataTransfer?.files?.length) recibir(ev.dataTransfer.files); };
  return (
    <div className="section-pad">
      <div className="flex-b mb-3"><div className="font-syne font-bold" style={{ fontSize: 18 }}>Importar documentos</div>{onClose && <button className="btn-ghost" onClick={onClose}>Cerrar</button>}</div>
      <div style={{ display: "flex", gap: 8, overflowX: "auto", marginBottom: 10 }}>{[["bandeja", `Bandeja${res.porAtender ? ` (${res.porAtender})` : ""}`], ["facturas", `Facturas${facturas?.n ? ` (${facturas.n})` : ""}`], ...(session.role === "admin" ? [["sat", "Del SAT"], ["cruce", "Cruce con lo capturado"]] : []), ["ia", "Lectura con IA"], ["claves", "Claves de las rayas"], ["costo", "De la raya al costo"], ["historico", "Histórico"], ["como", "Qué lee y qué no"]].map(([k, t]) => <button key={k} className={`tab-pill${tab === k ? " active" : ""}`} onClick={() => setTab(k)}>{t}</button>)}</div>

      {tab === "bandeja" && <>
        <div className="card" onDragOver={e => e.preventDefault()} onDrop={soltar} style={{ borderStyle: "dashed" }}>
          <div className="card-title">Subir documentos</div>
          <div className="text-xs text-muted" style={{ marginBottom: 8 }}>Uno, muchos a la vez o una carpeta completa: facturas en XML (sueltas o en un ZIP), hojas de Excel o CSV, PDF, Word y fotos. Se abren aquí mismo, en este aparato; nada entra a la operación hasta que tú lo confirmes.</div>
          <input ref={archivosRef} type="file" multiple style={{ display: "none" }} aria-label="Escoger archivos para importar" onChange={e => { recibir(e.target.files); e.target.value = ""; }} />
          <input ref={carpetaRef} type="file" multiple webkitdirectory="" directory="" style={{ display: "none" }} aria-label="Escoger una carpeta para importar" onChange={e => { recibir(e.target.files); e.target.value = ""; }} />
          <div className="acc-row"><button disabled={!!avance} onClick={() => archivosRef.current?.click()}>Escoger archivos</button><button disabled={!!avance} onClick={() => carpetaRef.current?.click()}>Escoger una carpeta</button></div>
          {avance && <div style={{ marginTop: 10 }}><div className="text-sm">Leyendo {avance.hechas + 1} de {avance.total}: {avance.actual}</div><div className="progress"><div className="progress-fill green" style={{ width: `${Math.round(avance.hechas / avance.total * 100)}%` }} /></div><div className="text-xs text-muted" style={{ marginTop: 4 }}>Si se cierra la app a la mitad, lo ya recibido no se pierde: al volver se sigue con lo que falte.</div></div>}
          {!ini.sabido && <div className="text-xs" style={{ color: "var(--gold)", marginTop: 8 }}>Falta señal para saber la fecha de inicio de operaciones. Sin ella no se puede separar lo histórico de lo de hoy.</div>}
          {ini.sabido && !ini.inicio && <div className="text-xs" style={{ color: "var(--gold)", marginTop: 8 }}>Las facturas se meten en "Facturas": cuentan como gasto en su fecha, sean de cuando sean. Lo demás, mientras no se declare la fecha de inicio de operaciones (en Arranque), entra como histórico; de ahí sólo cuenta la raya.</div>}
          {ini.sabido && ini.inicio && <div className="text-xs text-muted" style={{ marginTop: 8 }}>La operación arrancó el {fechaDicha(ini.inicio)}. Las facturas se meten en "Facturas": cuentan como gasto en su fecha, sean de antes o de después. De lo demás, lo anterior entra como histórico (sólo cuenta la raya) y lo posterior se propone como gasto por confirmar.</div>}
          {aviso.map((a, i) => <div key={i} className="text-sm" style={{ color: "var(--gold)", marginTop: 6 }}>{a}</div>)}
          {candidatos.length > 0 && !avance && <div className="text-xs text-muted" style={{ marginTop: 8 }}>{candidatos.length}{enPlural(" documento(s) no se [pudo|pudieron] leer gratis (fotos, escaneos u hojas desordenadas). Se puede(n) leer con IA, uno por uno o todos, en la pestaña «Lectura con IA».", candidatos.length)}</div>}
          {(pendientesDeLeer.length > 0 || conError.length > 0) && !avance && <div className="acc-row" style={{ marginTop: 8 }}>
            {pendientesDeLeer.length > 0 && <button onClick={() => releerVarios(pendientesDeLeer)}>Seguir leyendo los {pendientesDeLeer.length} que faltan</button>}
            {conError.length > 0 && <button onClick={() => releerVarios(conError)}>Reintentar los {conError.length} que fallaron</button>}
          </div>}
        </div>
        <FacturasPorMeter lista={facturas} onIr={irAFacturas} />
        {porCompletar.map(x => { const d = docs.find(y => y.id === x.docId); return d && <div key={x.docId} className="card" style={{ borderColor: "var(--accent)" }} aria-label={`Falta meter de ${d.nombre}`}>
          <div className="text-sm"><b>A «{d.nombre}» la app ya le lee más cosas:</b> la caja de cada semana (lo que entró, lo que se pagó de ahí y lo que se prestó) y el aguinaldo que se dio. Entra sólo eso; lo que ya estaba no se repite.</div>
          <button className="btn btn-accent" style={{ width: "100%", marginTop: 8 }} disabled={!!avance} onClick={() => completar(d)}>Meter lo que falta</button>
        </div>; })}
        {porAguinaldo && <div className="card" style={{ borderColor: "var(--accent)" }}><div className="text-sm">La hoja del {fechaCorta(porAguinaldo.fecha)} trae el aguinaldo de {porAguinaldo.cuantas} {porAguinaldo.cuantas === 1 ? "persona" : "personas"} ({fmt(porAguinaldo.total)}): falta dejarlo registrado.</div>
          <button className="btn btn-accent" style={{ width: "100%", marginTop: 8 }} onClick={() => onIrCon?.("nomina", { tab: "prestaciones", abrir: "aguinaldo" })}>Ir a registrar el aguinaldo</button></div>}
        <div className="card">
          <div className="flex-b"><span className="card-title" style={{ marginBottom: 0 }}>Bandeja</span><span className="text-xs text-muted">{cuantos(res.total, "documento", "documentos")}</span></div>
          <div className="text-xs text-muted" style={{ margin: "4px 0 8px" }}>{decirCuantos(res.por) || "Todavía no se ha subido nada."}</div>
          <div style={{ display: "flex", gap: 6, overflowX: "auto", marginBottom: 8 }}>{[["atender", `Por atender (${res.porAtender + res.pendientes})`], ["incorporado", `Incorporados (${res.por.incorporado || 0})`], ["duplicado", `Duplicados y sin uso (${(res.por.duplicado || 0) + (res.por.sin_uso || 0) + (res.por.descartado || 0)})`], ["todos", "Todos"]].map(([k, t]) => <button key={k} className={`tab-pill${filtro === k ? " active" : ""}`} style={{ padding: "5px 12px", fontSize: 12 }} onClick={() => setFiltro(k)}>{t}</button>)}</div>
          {lista.length === 0 && <div className="text-sm text-muted" style={{ padding: "12px 0" }}>Nada aquí.</div>}
          {lista.slice(0, 200).map(d => <div key={d.id} role="button" tabIndex={0} aria-label={`Abrir ${d.nombre}`} onClick={() => abrir(d)} onKeyDown={e => e.key === "Enter" && abrir(d)} style={{ borderTop: "1px solid var(--border-soft)", padding: "8px 0", cursor: "pointer" }}>
            <div className="flex-b"><b className="text-sm" style={{ wordBreak: "break-word" }}>{d.nombre}</b><span className="text-xs" style={{ color: colorDe(d.estado), whiteSpace: "nowrap", marginLeft: 8 }}>{ESTADOS_DOC[d.estado].split(":")[0]}</span></div>
            <div className="text-xs text-muted">{d.ruta ? `${d.ruta} · ` : ""}{d.estado === "error" ? d.error : queDiceLaBandeja(d, facturas) || conFechasDichas(d.resumen) || ESTADOS_DOC[d.estado]}</div>
          </div>)}
          {lista.length > 200 && <div className="text-xs text-muted" style={{ marginTop: 6 }}>Se enseñan los 200 más recientes de {lista.length}.</div>}
        </div>
      </>}

      {tab === "facturas" && (facturas ? <Facturas data={data} docs={docs} lista={facturas} dicho={contestado} setDicho={contestar} add={add} upd={upd} anotar={anotar} session={session} ocupado={!!avance} onReleer={releerVarios} onCerrar={(id) => olvidarPropuesta(LLAVES.importacion, id)} />
        : <div className="card"><div className="text-sm" role="status">Leyendo {avance.hechas + 1} de {avance.total}: {avance.actual}</div></div>)}
      {tab === "sat" && session.role === "admin" && <DescargaSat hoy={hoy} recibir={recibir} ocupado={!!avance} irABandeja={() => { setTab("bandeja"); setFiltro("atender"); }} />}
      {tab === "cruce" && session.role === "admin" && <CruceConLoCapturado data={data} upd={upd} session={session} docs={docs} inicio={ini.inicio} irAFacturas={irAFacturas} />}
      {tab === "ia" && <>
        <div className="card" style={{ borderColor: pe.agotado ? "var(--red)" : undefined }}>
          <div className="card-title">Presupuesto de la lectura con IA</div>
          <div className="text-sm" style={{ color: pe.seSabe ? undefined : "var(--gold)" }}>{pe.dice}</div>
          {pe.seSabe && <div className="progress"><div className="progress-fill green" style={{ width: `${Math.min(100, Math.round((pe.tope - pe.queda) / pe.tope * 100))}%` }} /></div>}
          <div className="text-xs text-muted" style={{ marginTop: 6 }}>Es un tope total, no mensual: al acabarse, el servidor deja de leer con IA y no gasta más hasta que un superadministrador autorice subirlo. La llave de la IA vive en el servidor; nunca en este aparato.</div>
          {pe.agotado && <div className="text-sm" style={{ color: "var(--red)", marginTop: 6 }}>Se acabó lo autorizado. Los documentos quedan guardados; se pueden capturar a mano.</div>}
        </div>
        <div className="card">
          <div className="card-title">Qué tan bien está leyendo</div>
          {mi.documentos === 0 ? <div className="text-sm text-muted">Todavía no se ha leído ningún documento con IA.</div> : <>
            <div className="stat-row"><div className="stat-card"><div className="stat-label">Documentos</div><div className="stat-val">{mi.documentos}</div></div><div className="stat-card"><div className="stat-label">Costo</div><div className="stat-val">{enDolares(mi.microusd)}</div></div><div className="stat-card"><div className="stat-label">Por documento</div><div className="stat-val">{enDolares(mi.promedio)}</div></div></div>
            <div className="mo-act" style={{ marginTop: 8 }}><span>Aceptados tal cual</span><span /><b>{mi.correctos}</b></div>
            <div className="mo-act"><span>Aceptados, pero alguien quitó o corrigió algo</span><span /><b>{mi.conCambios}</b></div>
            <div className="mo-act"><span>Descartados por una persona</span><span /><b>{mi.descartados}</b></div>
            <div className="mo-act"><span>La IA no pudo leerlos</span><span /><b>{mi.noPudo}</b></div>
            <div className="mo-act"><span>Leídos, falta que alguien los confirme</span><span /><b>{mi.pendientes}</b></div>
            <div className="mo-act"><span>La app pidió revisión humana (dudas, sumas que no cuadran, datos sin leer)</span><span /><b>{mi.pidieronRevision}</b></div>
            <div className="text-sm" style={{ marginTop: 8 }}>{mi.tasa == null ? "Todavía no hay documentos confirmados o descartados por una persona: no hay con qué medir." : enPlural(`De ${mi.decididos} documento(s) ya decidido(s) por una persona, ${mi.tasa} % se aceptaron tal cual.`)}{mi.superior ? ` ${mi.superior} necesitaron el nivel superior.` : ""}</div>
          </>}
        </div>
        {candidatos.length > 0 && <div className="card">
          <div className="card-title">Documentos que podrían leerse con IA ({candidatos.length})</div>
          <div className="text-xs text-muted" style={{ marginBottom: 8 }}>Son los que los lectores gratuitos no pudieron: fotos, escaneos y hojas desordenadas. Leerlos todos con el nivel económico costaría, a lo más, {hastaEnDolares(costoDeCandidatos)}. Nada se manda si no lo pides.</div>
          <div className="acc-row"><button disabled={!!avance || !pe.seSabe || pe.agotado} onClick={() => leerVariosConIA(candidatos)}>Leer con IA los {candidatos.length}</button></div>
        </div>}
        {mi.filas.length > 0 && <div className="card">
          <div className="card-title">Costo por documento</div>
          {mi.filas.slice(0, 100).map(f => <div key={f.docId} style={{ borderTop: "1px solid var(--border-soft)", padding: "6px 0" }}>
            <div className="flex-b"><b className="text-sm" style={{ wordBreak: "break-word" }}>{f.nombre}</b><span className="text-sm" style={{ whiteSpace: "nowrap", marginLeft: 8 }}>{enDolares(f.microusd)}</span></div>
            <div className="text-xs text-muted">{NOMBRE_DE_RESULTADO[f.resultado]} · {f.lecturas}{enPlural(" lectura(s) · ", f.lecturas)}{f.modelo}{f.revision.length ? ` · pidió revisión: ${f.revision[0]}` : ""}</div>
          </div>)}<YMas n={mi.filas.length} de={100} />
        </div>}
      </>}

      {tab === "claves" && (() => { const lista = listaDeClaves(catalogo), pend = clavesPorPreguntar(historico.filter(h => h.clase === "raya").map(h => ({ nombre: h.contraparte, fecha: h.fecha, claves: h.claves || [], cultivo: h.cultivoEscrito || "" })), catalogo);
        return (<>
          <div className="card">
            <div className="card-title">Claves de las rayas</div>
            <div className="text-xs text-muted">En las libretas cada renglón trae códigos: unos dicen qué se hizo (los que empiezan con A y un número) y otros dónde (Bod, SF4); el cultivo (Ajo) va aparte y no es una clave. Aquí está lo que ya se sabe. La app no inventa ninguno: los va preguntando conforme salen en los documentos, y lo que contestes sirve para todos.</div>
          </div>
          {pend.length > 0 && <div className="card" style={{ borderColor: "var(--gold)" }}>
            <div className="card-title">Salen en lo ya importado y falta decir qué son ({pend.length})</div>
            {pend.slice(0, 40).map(p => <PreguntaDeClave key={p.clave} p={p} pistas={pistasDe(p.clave)} onGuardar={(c, k, q, de) => guardarClave(c, k, q, null, undefined, de)} />)}<YMas n={pend.length} de={40} />
          </div>}
          {referencias.size > 0 && (() => { const filas = [...referencias.entries()].filter(([, l]) => l.some(r => !r.aliasDe)).sort((a, b) => a[0].localeCompare(b[0], "es", { numeric: true }));
            return (<div className="card">
              <div className="card-title">Lo que decían tus Excel anteriores ({filas.length} claves)</div>
              <div className="text-xs text-muted">Son referencias históricas, no definiciones: dicen qué significaba cada clave en ese archivo y en esas fechas. Los significados cambiaron entre versiones, así que ninguna se aplica sola. Si una era cierta sólo entonces, confírmala «en esas fechas»: vale para los papeles de ese periodo y no cambia lo que la clave significa hoy.</div>
              {filas.slice(0, 150).map(([clave, lista]) => (<div key={clave} style={{ borderTop: "1px solid var(--border-soft)", padding: "6px 0" }}>
                <div className="text-sm"><b>{clave}</b>{catalogo.get(clave) ? <span className="text-muted"> · hoy: {catalogo.get(clave).significado || "se ignora"}</span> : <span style={{ color: "var(--gold)" }}> · sin confirmar</span>}</div>
                {sugerenciasDe(clave, referencias, catalogo).filter(r => !r.aliasDe).map((r, i) => (<div key={i} className="text-xs" style={{ marginTop: 2 }}>
                  {COMO_CLASE[r.clase] || r.clase}: «{r.significado}»{r.cultivoAsociado ? ` · cultivo que tenía: ${r.cultivoAsociado}` : ""} <span className="text-muted">— {r.fuentes.map(decirFuente).join("; ")}{r.estado === "coincide" ? " · coincide con lo confirmado" : r.estado === "difiere" ? " · distinto de lo confirmado: no lo cambia" : r.estado === "otra_clase" ? " · aquí se usa para otra cosa" : ""}</span>
                  {r.estado === "nueva" && <button className="btn-ghost" aria-label={`Confirmar ${clave} como ${r.significado}`} onClick={() => guardarClave(clave, r.clase, r.significado, null, undefined, { documento: r.fuentes[0]?.documento || "", clave })}>Sí, y sigue igual hoy</button>}
                  {r.estado !== "otra_clase" && r.fuentes[0]?.desde && !(catalogo.get(clave)?.periodos || []).some(x => x.desde === r.fuentes[0].desde && x.significado === r.significado) && <button className="btn-ghost" aria-label={`Confirmar ${clave} como ${r.significado} sólo en esas fechas`} onClick={() => guardarClave(clave, r.clase, r.significado, null, undefined, { documento: r.fuentes[0]?.documento || "", clave }, { desde: r.fuentes[0].desde, hasta: r.fuentes[0].hasta || r.fuentes[0].desde })}>Sí, pero sólo en esas fechas</button>}
                </div>))}
              </div>))}<YMas n={filas.length} de={150} />
            </div>); })()}
          {(() => { const ubis = lista.filter(c => c.clase === "ubicacion" && !c.mismaQue && !c.soloPeriodos), parcelas = data.parcelas || [], faltan = ubis.filter(c => !ligas.has(c.clave)).length; if (!ubis.length) return null;
            return (<div className="card">
              <div className="card-title">¿Qué parcela de hoy es cada ubicación? ({faltan} por decir)</div>
              <div className="text-xs text-muted">Un lugar de las rayas antiguas no es una parcela de la app hasta que alguien que lo sabe lo dice. Mientras esté «por decir», lo histórico de ese lugar no se le carga a ninguna parcela ni a ningún cultivo. Se puede corregir; lo anterior se conserva.</div>
              {ubis.map(c => { const l = ligas.get(c.clave), valor = l ? (l.tipo === "parcela" ? l.parcelaId : l.tipo) : "";
                return (<div key={c.clave} style={{ borderTop: "1px solid var(--border-soft)", padding: "6px 0" }}>
                  <div className="text-sm"><b>{c.clave}</b> · {c.significado}{c.grupo ? <span className="text-muted"> · grupo {c.grupo}</span> : null}</div>
                  <select className="inp" style={{ marginTop: 4 }} aria-label={`Parcela de ${c.clave}`} value={valor} onChange={e => e.target.value && ligar(c.clave, e.target.value)}>
                    <option value="">Por decir</option>{parcelas.map(p => <option key={p.id} value={p.id}>{p.nombre}</option>)}{Object.entries(TIPOS_DE_LIGA).filter(([k]) => k !== "parcela").map(([k, t]) => <option key={k} value={k}>{t}</option>)}
                  </select>
                  <input className="inp" style={{ marginTop: 4 }} aria-label={`Nota de ${c.clave}`} placeholder="Nota (hace falta si son varias o ya no existe)" value={notaLiga[c.clave] || ""} onChange={e => setNotaLiga(x => ({ ...x, [c.clave]: e.target.value }))} />
                  {notaLiga[`dice:${c.clave}`] && <div className="text-xs" style={{ color: "var(--red)" }}>{notaLiga[`dice:${c.clave}`]}</div>}
                  {l && <div className="text-xs text-muted">Lo dijo {l.quien || "alguien"} el {fechaDicha(l.fecha)}{l.nota ? ` · ${l.nota}` : ""}{l.anteriores.length ? ` · antes: ${l.anteriores.map(a => a.tipo === "parcela" ? (parcelas.find(p => p.id === a.parcelaId)?.nombre || "otra parcela") : TIPOS_DE_LIGA[a.tipo]).join(", ")}` : ""}</div>}
                </div>); })}
            </div>); })()}
          {[["actividad", "Actividades"], ["ubicacion", "Ubicaciones"], ["general", "Trabajo general (sin rancho específico)"], ["cultivo", "Cultivos"], ["nota", "Anotaciones"], ["ignorar", "Se ignoran"]].map(([k, titulo]) => { const de = lista.filter(c => c.clase === k); if (!de.length && k !== "actividad") return null;
            return (<div className="card" key={k}><div className="card-title">{titulo} ({de.length})</div>
              {de.length === 0 && <div className="text-sm text-muted">Todavía no se ha guardado ninguna. Aparecen aquí conforme se contestan.</div>}
              {de.map(c => <ClaveGuardada key={c.clave} c={c} usos={usos.get(c.clave) || 0} onGuardar={guardarClave} />)}</div>); })}
        </>); })()}

      {tab === "costo" && <RayaAlCosto data={data} add={add} upd={upd} sello={sello} historico={historico} datosRef={datosRef} abrePersonas={abrirEn === "personas"} abreTrabajo={abrirEn === "trabajo"} />}
      {tab === "historico" && diasConVarias.length > 0 && <div className="card" style={{ borderColor: "var(--gold)" }}>
        <div className="card-title">Días que llegaron por más de un papel ({diasConVarias.length})</div>
        <div className="text-xs text-muted" style={{ marginBottom: 8 }}>Son dos testigos del mismo día, no el doble de trabajo: el día cuenta una sola vez y los dos papeles se conservan. Aquí se comparan; la app no corrige a ninguno ni junta personas por su cuenta.</div>
        {diasConVarias.slice(0, 30).map(d => { const [a, b] = d.fuentes, c = cotejar({ nombre: a.documento, renglones: a.renglones }, { nombre: b.documento, renglones: b.renglones }, catalogo, referencias);
          const dif = [...c.actividades, ...c.ubicaciones, ...c.cultivos].filter(x => !["coincide", "compatible: un papel no dice cuál", "mismo cultivo, clasificado distinto"].includes(x.estado));
          return (<div key={d.fecha} style={{ borderTop: "1px solid var(--border-soft)", padding: "6px 0" }}>
            <div className="text-sm font-bold">{d.dia} {fechaDicha(d.fecha)}</div>
            <div className="text-xs text-muted">A: {a.documento} ({a.renglones.length} renglones) · B: {b.documento} ({b.renglones.length}){d.fuentes.length > 2 ? enPlural(` · y ${d.fuentes.length - 2} papel(es) más`) : ""}</div>
            <div className="text-xs">Actividades: {c.actividades.map(x => `${x.clave} ${x.enA}/${x.enB}`).join(" · ") || "—"}</div>
            <div className="text-xs">Lugares: {c.ubicaciones.map(x => `${x.clave} ${x.enA}/${x.enB}${x.estado.startsWith("compatible") ? " (un papel no dice cuál)" : ""}`).join(" · ") || "—"}</div>
            <div className="text-xs">Cultivos: {c.cultivos.map(x => `${x.clave} ${x.enA}/${x.enB}`).join(" · ") || "—"}</div>
            <div className="text-xs" style={{ color: dif.length ? "var(--gold)" : "var(--muted)" }}>{dif.length ? enPlural(`${dif.length} cosa(s) no coincide(n): ${dif.slice(0, 6).map(x => `${x.clave} (${x.estado})`).join(", ")}${dif.length > 6 ? ` y ${dif.length - 6} más` : ""}.`) : "Lo que se pudo comparar coincide."} Personas que podrían ser la misma: {c.personas.posibles.length} (por confirmar); sin pareja: {c.personas.sinParejaEnA.length + c.personas.ambiguas.length} en A y {c.personas.sinParejaEnB.length} en B.</div>
          </div>); })}<YMas n={diasConVarias.length} de={30} />
      </div>}
      {tab === "historico" && <div className="card">
        <div className="card-title">Histórico importado</div>
        <div className="text-xs text-muted" style={{ marginBottom: 8 }}>Lo que trajeron tus documentos, tal cual venía. <b>Lo de la raya SÍ cuenta</b>: el trabajo de cada quien es costo, lo que se pagó sale en el flujo y lo de su caja (ventas chicas, comida, gastos) en los ingresos y los gastos. Lo demás es sólo para consultar y comparar: no está en los costos, ni en el resultado, ni en el flujo, ni en el almacén, ni le debe nada a nadie.</div>
        {historico.length === 0 && <div className="text-sm text-muted">Todavía no hay nada en el histórico.</div>}
        {mesesH.slice(0, 60).map(m => <div key={m} style={{ borderTop: "1px solid var(--border-soft)", padding: "6px 0" }}>
          <div className="text-sm font-bold">{mesEnPalabras(m) || "Sin fecha"}</div>
          {rh.filter(x => x.mes === m).map(x => <div key={x.clase} className="flex-b text-sm" style={{ gap: 10 }}><span className="text-muted">{CLASE_HISTORICA[x.clase] || "Otros renglones"} · {x.n} {x.n === 1 ? "renglón" : "renglones"}{cuentaEnElRancho(x.clase) ? "" : " · sólo consulta"}</span><span style={{ textAlign: "right", whiteSpace: "nowrap" }}>{x.monto ? fmt(x.monto) : x.entro || x.salio ? <>entró {fmt(x.entro || 0)}<br />salió {fmt(x.salio || 0)}</> : ""}</span></div>)}
        </div>)}<YMas n={mesesH.length} de={60} />
      </div>}

      {tab === "como" && <div className="card">
        <div className="card-title">Qué lee y qué no</div>
        <div className="text-sm" style={{ marginBottom: 8 }}><b>Las rayas con claves</b> (A07, Bod, SF4…) entran como relación de quién hizo qué y dónde, siempre al histórico. Lo que significa cada clave no se inventa: se pregunta una vez y queda guardado en «Claves de las rayas» para todos los documentos. </div><div className="text-sm" style={{ marginBottom: 8 }}><b>Lee solo, exacto y sin costo</b> (en este aparato, sin mandar el documento a ningún lado): el XML de una factura o de un recibo de nómina (también dentro de un ZIP, como el del portal de facturas o el paquete de la descarga masiva del SAT); hojas de Excel y CSV de personal, pagos al personal, combustible, actividades, compras y gastos, y proveedores; tablas dentro de un PDF con texto o de un Word.</div>
        <div className="text-sm" style={{ marginBottom: 8 }}><b>Con IA, sólo si tú lo pides:</b> fotos, tickets, escaneos y hojas desordenadas que los lectores gratuitos no pudieron. Cada lectura cuesta (fracciones de centavo de dólar con el nivel económico) y sale de un presupuesto con tope; el documento viaja al servidor de la IA para leerse. Lo que lea entra por el mismo camino: propuesta, comparación contra el original y tu confirmación.</div>
        <div className="text-sm" style={{ marginBottom: 8 }}><b>No adivina:</b> un renglón sin fecha o sin importe legible no se inventa: se dice cuál es. De una factura en PDF no saca el total (por eso pide su XML). Una hoja que no reconoce te pregunta qué es y cuáles son sus columnas, y lo aprende para la siguiente.</div>
        <div className="text-sm" style={{ marginBottom: 8 }}><b>No duplica:</b> el mismo archivo no se recibe dos veces; la misma factura (mismo folio fiscal) tampoco, aunque llegue como XML y como PDF; y un renglón igual a algo ya registrado no se propone otra vez.</div>
        <div className="text-sm" style={{ marginBottom: 8 }}><b>Las facturas se meten juntas</b> en "Facturas": por proveedor dices para qué fueron y cada una entra como gasto en su fecha, sea de antes o de después del arranque. La que es a crédito queda también en Deudas, con los pagos que digan sus comprobantes.</div>
        <div className="text-sm"><b>Nunca crea solo:</b> pagos al personal, préstamos, existencias del almacén ni actividades. De lo demás, lo anterior al arranque entra al histórico; de lo posterior sólo propone gastos, y personas y proveedores para el catálogo, y espera tu sí.</div>
      </div>}

      {abierto && <div className="modal-overlay" onClick={() => setAbierto(null)}><div className="modal-sheet" onClick={e => e.stopPropagation()}>
        <div className="flex-b mb-3"><div className="font-syne font-bold" style={{ fontSize: 16, wordBreak: "break-word" }}>{abierto.doc.nombre}</div><button className="btn-ghost" aria-label="Cerrar documento" onClick={() => setAbierto(null)} style={{ fontSize: 20 }}>✕</button></div>
        <div className="text-sm" style={{ color: colorDe(abierto.doc.estado) }}>{ESTADOS_DOC[abierto.doc.estado]}</div>
        <div className="text-xs text-muted" style={{ marginBottom: 8 }}>{queDiceLaBandeja(abierto.doc, facturas) || conFechasDichas(abierto.doc.resumen) || abierto.doc.error}{abierto.doc.recibio ? ` · lo subió ${abierto.doc.recibio} el ${fechaDicha(abierto.doc.fecha)}` : ""}{abierto.doc.incorporo ? ` · lo incorporó ${abierto.doc.incorporo}` : ""}{abierto.doc.motivo ? ` · ${abierto.doc.motivo}` : ""}</div>
        <NotaDelDocumento doc={docs.find(x => x.id === abierto.doc.id) || abierto.doc} guardar={(texto) => { const r = anotarDocumento({ doc: abierto.doc, texto, ...sello() }); if (r.ok) add("eventos", r.evento); return r; }} />
        {(abierto.resultado?.excepciones || abierto.doc.excepciones || []).map((x, i) => <div key={i} className="text-sm" style={{ color: "var(--gold)", marginBottom: 6 }}>{conFechasDichas(x)}</div>)}
        {abierto.doc.estado === "propuesto" && !abierto.resultado && <div className="text-sm" style={{ color: "var(--gold)" }}>Las propuestas de este documento se quedaron en el aparato donde se subió. Ábrelo ahí, o vuelve a leerlo aquí.</div>}
        {facturas?.proveedores.some(g => g.facturas.some(f => f.docs.some(d => d.id === abierto.doc.id))) && <div className="card" style={{ borderColor: "var(--accent)" }}>
          <div className="text-sm">Esta factura está por meter. En "Facturas" se dice para qué fue, junto con las demás de ese proveedor, y cuenta como gasto en su fecha.</div>
          <button className="btn btn-accent" style={{ width: "100%", marginTop: 8 }} onClick={irAFacturas}>Ir a Facturas</button></div>}
        {abierto.resultado && ["propuesto", "por_revisar"].includes(abierto.doc.estado) && <>
          {abierto.resultado.envios && (() => { const e = abierto.resultado.envios, r = resumenDeEnvios(e.envios); return <div className="card" style={{ borderColor: "var(--accent)" }} aria-label="Envíos de una cosecha">
            <div className="text-sm"><b>{e.titulo || "Envíos de una cosecha"}</b>: {r.envios}{enPlural(" envío(s), ", r.envios)}{fmtN(r.kg)} kg{r.importe ? `, ${fmt(r.importe)}` : ""}.</div>
            <div className="text-xs text-muted" style={{ margin: "4px 0 8px" }}>Entran como salidas de la parcela (lo que salió y a cuánto), no como gastos ni pagos. Allá dices qué parcela es cada una y se guardan.</div>
            {onIrCon ? <button className="btn btn-accent" onClick={() => { const env = e; setAbierto(null); onIrCon("salidas", { hojaDeEnvios: env }); }}>Pasarlos a Salida por báscula</button> : <div className="text-sm">Súbelo en Salida por báscula → «De un Excel».</div>}
          </div>; })()}
          {(abierto.resultado.hojas || []).filter(h => h.clase === "desconocido" && !abierto.resultado.envios).map((h, i) => <div key={i} className="card" style={{ borderColor: "var(--gold)" }}>
            <div className="text-sm"><b>La hoja «{h.nombre}» no se reconoce.</b> Dime qué es y cuáles son sus columnas; queda aprendido para las siguientes que vengan igual.</div>
            {ensena?.hoja.nombre === h.nombre ? <>
              <select className="inp" style={{ marginTop: 6 }} aria-label="Qué es esta hoja" value={ensena.clase} onChange={e => setEnsena(x => ({ ...x, clase: e.target.value, mapa: {} }))}><option value="">¿Qué es?</option>{["gastos", "raya", "nomina", "personal", "combustible", "actividades", "proveedores"].map(k => <option key={k} value={k}>{CLASES_DOC[k]}</option>)}</select>
              {ensena.clase && CAMPOS_DE(ensena.clase).map(c => <label key={c} className="text-xs text-muted" style={{ display: "block", marginTop: 6 }}>{NOMBRE_DE_CAMPO[c]}<select className="inp" aria-label={`Columna de ${NOMBRE_DE_CAMPO[c]}`} value={ensena.mapa[c] ?? ""} onChange={e => setEnsena(x => ({ ...x, mapa: { ...x.mapa, [c]: e.target.value } }))}><option value="">(no viene)</option>{ensena.hoja.encabezadosVistos.map((t, k) => t ? <option key={k} value={k}>{t}</option> : null)}</select></label>)}
              <div className="acc-row" style={{ marginTop: 8 }}><button onClick={ensenar}>Guardar y volver a leer</button><button onClick={() => { setEnsena(null); setDice(""); }}>Cancelar</button></div>
            </> : <div className="acc-row" style={{ marginTop: 6 }}><button onClick={() => { setEnsena({ hoja: { ...h, encabezadosVistos: h.primeraFila || [] }, clase: "", mapa: {} }); setDice(""); }}>Decir qué es</button></div>}
          </div>)}
          {abierto.resultado.propuestas.some(p => p.datos.clase === "raya" && !p.datos.fecha) && <div className="card" style={{ borderColor: "var(--gold)" }}>
            <div className="text-sm"><b>¿De qué día es esta raya?</b> No se alcanzó a leer en el papel. Si lo sabes, ponlo; si no, entra «sin fecha».</div>
            <input className="inp" type="date" style={{ marginTop: 6 }} aria-label="Día de esta raya" value={abierto.dia || ""} onChange={e => setAbierto(a => ({ ...a, dia: e.target.value }))} />
            <div className="acc-row" style={{ marginTop: 6 }}><button onClick={async () => { const f = fecharRaya(abierto.resultado, abierto.dia || "", { historico, claves: catalogo, documento: abierto.doc.nombre }); if (!f.ok) { setDice(f.dice); return; } setDice(""); const antes = abierto.resultado.propuestas; await guardarPropuesta(LLAVES.importacion, abierto.doc.id, f.resultado);
              setAbierto(a => ({ ...a, resultado: f.resultado, marcadas: new Set(f.resultado.propuestas.filter((p, i) => p.accion !== "duplicado" && a.marcadas.has(antes[i].llave)).map(p => p.llave)) })); }}>Poner ese día a los renglones</button></div>
          </div>}
          {abierto.resultado.clase === "lista_nomina" && abierto.resultado.lista && abierto.doc.estado !== "incorporado" && <ListaDeNomina key={abierto.doc.id} lista={abierto.resultado.lista} doc={abierto.doc} data={data} onMeter={meterLaLista} />}
          {esRayaConPagos(abierto.resultado) && abierto.doc.estado === "propuesto" && <div className="card" style={{ borderColor: "var(--accent)" }}>
            <div className="text-sm"><b>Es una lista de raya: no hace falta contestar nada.</b> «Meter todo» guarda sus {abierto.resultado.propuestas.filter(p => p.accion !== "duplicado").length} renglones y acomoda solo lo que ya se sabe: las claves como las dice la hoja, cada lugar a su parcela, cada persona y los ciclos. Lo que no se pueda, queda dicho en «De la raya al costo».</div>
            <button className="btn-accent" style={{ marginTop: 8 }} onClick={meterRaya}>Meter todo</button>
          </div>}
          {!esRayaConPagos(abierto.resultado) && (() => { const pend = clavesPorPreguntar(abierto.resultado.propuestas.filter(p => p.datos.clase === "raya" && p.accion !== "duplicado").map(p => ({ nombre: p.datos.contraparte, fecha: p.datos.fecha, claves: p.datos.claves || [], cultivo: p.datos.cultivoEscrito || "" })), catalogo);
            return pend.length === 0 ? null : (<div className="card" style={{ borderColor: "var(--gold)" }}>
              <div className="text-sm"><b>Claves que falta decir qué son ({pend.length}).</b> Contesta las que sepas; las demás se pueden dejar para después: el renglón se guarda con su código.</div>
              {(() => { const refs = referenciasDeClaves([...historico, ...abierto.resultado.propuestas.filter(x => x.datos.clase === CLASE_REFERENCIA).map(x => x.datos)]);
                return pend.slice(0, 30).map(p => <PreguntaDeClave key={p.clave} p={p} pistas={pistasDe(p.clave, refs)} onGuardar={(c, k, q, de) => guardarClave(c, k, q, abierto.doc.id, undefined, de)} />); })()}<YMas n={pend.length} de={30} />
            </div>); })()}
          {abierto.resultado.propuestas.length > 0 && !esRayaConPagos(abierto.resultado) && <>
            <div className="text-sm font-bold" style={{ marginTop: 6 }}>Lo que se propone ({abierto.marcadas.size}{enPlural(" marcado(s) de ", abierto.marcadas.size)}{abierto.resultado.propuestas.filter(p => p.accion !== "duplicado").length})</div>
            {abierto.resultado.propuestas.filter(p => p.accion !== "duplicado").length > 3 && <div className="acc-row" style={{ margin: "6px 0" }}><button onClick={() => setAbierto(a => ({ ...a, marcadas: new Set(a.resultado.propuestas.filter(p => p.accion !== "duplicado").map(p => p.llave)) }))}>Marcar todos</button><button onClick={() => setAbierto(a => ({ ...a, marcadas: new Set() }))}>Quitar todos</button></div>}
            {abierto.resultado.propuestas.slice(0, 150).map((p, i) => <label key={i} className="text-sm" style={{ display: "flex", gap: 8, alignItems: "flex-start", borderTop: "1px solid var(--border-soft)", padding: "6px 0", opacity: p.accion === "duplicado" ? 0.55 : 1 }}>
              <input type="checkbox" disabled={p.accion === "duplicado"} aria-label={`Incorporar ${p.datos.concepto || p.datos.nombre || p.datos.contraparte || p.llave}`} checked={p.accion !== "duplicado" && abierto.marcadas.has(p.llave)} onChange={e => setAbierto(a => { const m = new Set(a.marcadas); e.target.checked ? m.add(p.llave) : m.delete(p.llave); return { ...a, marcadas: m }; })} />
              <span style={{ flex: 1 }}>{p.datos.nombre || (p.destino === "historico" ? p.datos.contraparte || p.datos.concepto : p.datos.concepto || p.datos.proveedor) || "Renglón"}{p.datos.monto != null ? <b> · {fmt(p.datos.monto)}</b> : null}{p.datos.importeTentativo ? <span style={{ color: "var(--gold)" }}> · {fmt(p.datos.importeTentativo)} tentativo, por confirmar</span> : null}{p.datos.clase === "raya" && (() => { const rel = relacionDeRenglon({ nombre: p.datos.contraparte, fecha: p.datos.fecha, claves: p.datos.claves || [], cultivo: p.datos.cultivoEscrito || "", observacion: p.datos.observacion || "" }, catalogo); return rel.dudas.length ? <div className="text-xs" style={{ color: "var(--gold)" }}>{rel.dudas.join(" ")}</div> : null; })()}<div className="text-xs text-muted">{[fechaDicha(p.datos.fecha) || (p.datos.clase === "raya" ? "sin día" : ""), p.datos.clase === "raya" ? decirRelacion(relacionDeRenglon({ claves: p.datos.claves || [], cultivo: p.datos.cultivoEscrito || "", observacion: p.datos.observacion || "", fecha: p.datos.fecha, nombre: p.datos.contraparte }, catalogo)) : p.destino === "historico" ? (p.datos.contraparte ? p.datos.concepto : "") : p.datos.proveedor, p.datos.puesto, p.destino === "trabajadores" ? (p.datos.sueldo_dia ? `sueldo ${fmt(p.datos.sueldo_dia)} por día` : p.datos.sueldoEscrito ? `la hoja dice «sueldo» ${fmt(p.datos.sueldoEscrito)} sin decir si es por día: entra sin sueldo` : "sin sueldo") : "", p.datos.litros ? `${p.datos.litros} L` : "", p.datos.parcela].filter(Boolean).join(" · ")}</div><div className="text-xs" style={{ color: p.accion === "duplicado" ? "var(--muted)" : p.destino === "historico" ? "var(--muted)" : "var(--accent)" }}>{p.accion === "duplicado" ? p.nota : `${p.viaIA ? "Leído con IA · " : ""}${NOMBRE_DE_DESTINO[p.destino]}${p.datos.referencia ? " · posterior al arranque: sólo referencia" : ""}${p.destino === "egresos" && p.datos.categoria ? ` · ${p.datos.categoria}` : ""}`}</div></span>
            </label>)}
            {abierto.resultado.propuestas.length > 150 && <div className="text-xs text-muted" style={{ marginTop: 4 }}>Se enseñan 150 de {abierto.resultado.propuestas.length}; al incorporar entran todos los marcados.</div>}
          </>}
          {(abierto.resultado.descartadas || []).length > 0 && <div style={{ marginTop: 8 }}><div className="text-sm font-bold">Renglones que no se pudieron leer ({abierto.resultado.descartadas.length})</div>{abierto.resultado.descartadas.slice(0, 15).map((x, i) => <div key={i} className="text-xs text-muted">{x.hoja ? `${x.hoja}, ` : ""}renglón {x.renglon}: {x.porque} {x.vista ? `(${x.vista})` : ""}</div>)}<YMas n={abierto.resultado.descartadas.length} de={15} /></div>}
        </>}
        {abierto.doc.ia && <div className="text-xs" style={{ color: abierto.doc.ia.confiable ? "var(--muted)" : "var(--gold)", marginTop: 8 }}>Leído con IA ({NIVELES_IA[abierto.doc.ia.nivel] || abierto.doc.ia.nivel}{abierto.doc.ia.deMemoria ? ", de memoria: no volvió a costar" : ""}) · este documento lleva {enDolares(abierto.doc.iaMicrousd ?? abierto.doc.ia.microusd)}. {abierto.doc.ia.confiable ? "No encontró nada dudoso; aun así, compáralo contra el papel antes de incorporarlo." : "Hay algo por revisar: lo propuesto llega sin marcar. Compáralo contra el papel y marca sólo lo que esté bien."}</div>}
        {abierto.doc.formato === "imagen" && abierto.doc.original && (abierto.doc.ia || necesitaIA(abierto.doc)) && <Foto src={abierto.doc.original} alt={`Original de ${abierto.doc.nombre}`} style={{ width: "100%", borderRadius: 10, marginTop: 8 }} />}
        {(() => { const nec = necesitaIA(abierto.doc), ya = abierto.doc.ia; if (!abierto.doc.original || abierto.doc.estado === "incorporado" || (!nec && !ya)) return null;
          // Leída antes como nómina suelta (sin sus columnas) o descartada: se puede volver a leer como lista (cuesta otra vez).
          const otraVez = ya && (ya.clase === "nomina" || abierto.doc.estado === "descartado");
          const tam = { imagenes: abierto.doc.formato === "imagen" ? 1 : abierto.doc.formato === "pdf" && !abierto.doc.sinEntender ? 3 : 0, caracteres: abierto.doc.formato === "imagen" ? 0 : 6000 };
          return (<div className="card" style={{ marginTop: 8 }}>
            <div className="text-sm">{otraVez ? "Ahora la app ya lee las listas de nómina con todas sus columnas: se puede volver a leer." : ya ? "¿No quedó bien? Se puede intentar con el nivel superior, que lee mejor y cuesta unas veinte veces más." : `${nec.porque} Se puede mandar a leer con IA.`}</div>
            <div className="text-xs text-muted" style={{ margin: "4px 0 8px" }}>{pe.dice}</div>
            <div className="acc-row">
              {(!ya || otraVez) && <button disabled={leyendoIA || !pe.seSabe || pe.agotado} onClick={() => leerEsteConIA("economico")}>{leyendoIA ? "Leyendo…" : `Leer con IA (hasta ${hastaEnDolares(costoMaximo("economico", tam))})`}</button>}
              {ya && ya.nivel !== "superior" && <button disabled={leyendoIA || !pe.seSabe || pe.agotado} onClick={() => leerEsteConIA("superior")}>{leyendoIA ? "Leyendo…" : `Intentar con el nivel superior (hasta ${hastaEnDolares(costoMaximo("superior", tam))})`}</button>}
            </div>
          </div>); })()}
        {dice && <div className="text-sm" style={{ color: "var(--red)", margin: "8px 0" }}>{dice}</div>}
        <div className="acc-row" style={{ marginTop: 10 }}>
          {abierto.resultado && abierto.doc.estado === "propuesto" && !esRayaConPagos(abierto.resultado) && abierto.resultado.clase !== "lista_nomina" && <button onClick={confirmar}>Incorporar lo marcado</button>}
          {["error", "recibido", "por_revisar", "necesita_lectura"].includes(abierto.doc.estado) && abierto.doc.original && <button onClick={async () => { const d = abierto.doc; setAbierto(null); await releerVarios([d]); }}>Volver a leer</button>}
        </div>
        {!["incorporado", "descartado"].includes(abierto.doc.estado) && <div style={{ marginTop: 10 }}>
          <input className="inp" aria-label="Motivo para descartar el documento" placeholder="Para descartarlo: por qué (no es del rancho, ya está capturado…)" value={motivo} onChange={e => setMotivo(e.target.value)} />
          <div className="acc-row" style={{ marginTop: 6 }}><button onClick={descartar}>Descartar este documento</button></div>
        </div>}
        {abierto.doc.original && <div className="text-xs text-muted" style={{ marginTop: 8 }}>El original está guardado{abierto.doc.bytes > 3 * 1024 * 1024 ? " sólo en el aparato donde se subió (pesa más de 3 MB)" : ""}.</div>}
      </div></div>}
    </div>
  );
}

export default ImportarDocumentos;

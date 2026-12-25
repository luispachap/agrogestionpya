// La pantalla «ChatDelRancho» y lo que sólo ella usa. Salió de App.jsx TAL CUAL (etapa 3 de docs/PARTIR-APP.md): se baja hasta
// que se abre (src/perezosa.jsx). Lo que comparte con otras pantallas lo trae de ../piezas.jsx.
import { avisar, pedirTexto, preguntar } from "../avisar.js";
import { pedidoParaEntender, borradorDeLaIA } from "../entender.js";
import { pedirQueLoEntienda } from "../entenderRed.js";
import { catalogoEn } from "../actividades.js";
import { entenderPregunta, contestar as contestarPregunta, periodosDeLluvia, decirLluvia } from "../consultas.js";
import { traerHistorico } from "../climaHistorico.js";
import { dondePedirClima } from "../climaInicio.js";
import { FUNCIONES } from "../menu.js";
import { unico, diaCorto, diaDe, fechaDicha, enPlural } from "../calculos.js";
import { PANTALLAS_DE } from "../menu.js";
import React, { useState, useEffect, useRef, useMemo } from "react";
import { createPortal } from "react-dom";
import { LLAVES } from "../supabase";
import { consultasDeConversacion, consultarConversacion, verEvidencia, directorioDeCuentas } from "../dataApi";
import { estadoDelAparato, CLASES_DE_AVISO } from "../avisos.js";
import { activarAvisos, desactivarAvisos, avisoDePrueba, misPreferenciasDeAvisos, guardarPreferenciasDeAvisos, quitarAvisosDe, suscripcionDeEsteAparato } from "../avisosRed.js";
import { abrirConAsistente, esConAsistente, misConversaciones, mensajesDe, crearConversacion, puedeEscribir as puedeEscribirEn, relacionar as relacionarMensaje, conRelacion, paraElAsistente, respuestaDelAsistente, respuestaCorta, decirDeRespuestaCorta, temasAbiertos, propuestasDeLaPlatica, esPlatica, REGLAS as REGLAS_DE_MENSAJES, ASISTENTE, GENERAL as CONV_GENERAL, ROLES_CON_MENSAJES, ROLES_QUE_ABREN, NOMBRE_DE_GRUPO, nombreDeMiembro, hallazgosDe, antecedentes, temasDe, deDondeSalio, comoEvidencia, pedirConsulta, conversacionesDe as todasLasConversaciones, PERMISO_EVIDENCIA, PERMISO_SUPERVISION } from "../mensajeria.js";
import { clasificarMensaje, aQuienLeToca, marcarConfirmacion, tipoDeMensaje, estadoParaLaTabla, hiloDeMensajes, pendientesDeConfirmar, resumenDelDia } from "../chat.js";
import { preparar as prepararOperaciones, confirmarDelChat, aclarar as aclararPropuesta, preguntaDe, decirPropuesta, diaCompleto, dondeQueda, NATURALEZAS, OPERACIONES as OPERACIONES_DICHAS } from "../operaciones.js";
import { comoPuedeOir, dictar, grabar } from "../dictado.js";
import { puedePasarATexto, pasarATexto, decirAvance, MODELO_DE_VOZ } from "../vozLocal.js";
import { Ic } from "../icons.jsx";
import { hayVoz, vozPrendida, prenderVoz, decir, callar } from "../vozRespuesta.js";
import { estadoDeMensaje } from "../lecturas.js";
import { leerLecturas, marcarLoMio, hayPalomitas } from "../lecturasRed.js";
import { fmt, fechaLocal } from "../calculos";
import { leerPapel } from "../lectorPapeles";
import { mensajesDeLaCaptura, cuandoDe, origenDelGrupo, decirDelGrupo, numeroEnLaCaptura, quienLoDijo } from "../capturasChat.js";
import { partirDataUrl, revisarArchivo } from "../archivos.js";
import { leerCfdi } from "../importacion.js";
import { contenidoDeArchivo } from "../almacenArchivos.js";
import { today, atrasInterno, Foto, horaCorta, permisosVivos, costoDe, YMas } from "../piezas.jsx";
import { aguinaldoEn, loDeEstaSemana } from "../partes/aguinaldo.jsx";
import { enUso } from "../facilidad.js";

/* ════════════ EL CHAT DEL RANCHO ════════════ */
/* Luis: «se me acaba de ocurrir poner un chat en la aplicacion para hacer eso».
   El "eso" era monitorear el grupo de WhatsApp donde Fito manda la foto de su
   hoja, Gera dice por audio quién anduvo dónde, y alguien contesta "va".

   Eso funciona hasta el día en que hay que buscar, tres meses después, qué se
   le aplicó a la parcela 53 — y son cuatrocientos mensajes sin orden.

   Aquí es el mismo grupo, pero cada cosa que llega se entiende, se archiva
   donde va, y se confirma de un toque. Y NADA cuenta como movimiento hasta que
   una persona lo firma: entender no es lo mismo que estar seguro. La foto y el
   audio originales se quedan pegados para siempre — un movimiento sin su
   origen no se puede aclarar después.

   La lógica pura y sus 58 pruebas están en src/chat.js. */

const ICONO_CHAT = {
  actividad: "👷", gasto: "💵", necesidad: "🛒", incidencia: "⚠️", cosecha: "🌾",
  fertirriego: "💧", horometro: "⏱️", etiqueta: "🏷️", estado_cuenta: "🏦", nota: "📝",
};

function ChatDelRancho({ data, add, upd, session, onClose, abrir = null, onIr = null }) {
  const fileRef = useRef(null);
  const [texto, setTexto] = useState("");
  const [foto, setFoto] = useState(null);
  const [audio, setAudio] = useState(null);
  const [oyendo, setOyendo] = useState(false);
  const [mandando, setMandando] = useState(false);
  const [noSePudo, setNoSePudo] = useState(null);
  const [convId, setConvId] = useState(null);          // null = la lista de conversaciones
  const [nueva, setNueva] = useState(null);            // { clase, nombre, miembros: {llave: miembro} }
  const [verReglas, setVerReglas] = useState(false);
  const [doc, setDoc] = useState(null);
  const [resp, setResp] = useState({});                // lo que se está contestando a cada propuesta
  const [vista, setVista] = useState("conversaciones"); // en la lista: conversaciones · memoria · consulta
  const [filtro, setFiltro] = useState({ texto: "", parcelaId: "", tema: "" });
  const [rastro, setRastro] = useState(null);          // el hallazgo del que se preguntó «¿de dónde salió?»
  const [evidencia, setEvidencia] = useState({});      // mensajes de evidencia traídos de la base, por hallazgo
  const [consultas, setConsultas] = useState([]);      // consultas excepcionales (las concede y las vence la base)
  const [cuentas, setCuentas] = useState([]);
  const [pide, setPide] = useState({ conversacion: "", motivo: "", dice: "" });
  // Los avisos de este teléfono.
  const [avisos, setAvisos] = useState({ activo: false, prefs: {}, dice: "", ver: false });
  useEffect(() => { let vivo = true; (async () => { const sus = await suscripcionDeEsteAparato(); const prefs = await misPreferenciasDeAvisos(); if (vivo) setAvisos(a => ({ ...a, activo: !!sus, prefs })); })(); return () => { vivo = false; }; }, []);
  // Si se llegó tocando un aviso, se abre esa conversación (si todavía participo en ella).
  useEffect(() => { if (abrir?.conversacion) { setConvId(abrir.conversacion); } if (abrir?.texto) setTexto(abrir.texto); }, [abrir?.n]);
  const llaveLeido = `${LLAVES.menu}:mensajes-leidos:${session.id}`;
  const [leido, setLeido] = useState(() => { try { return JSON.parse(localStorage.getItem(llaveLeido) || "{}"); } catch { return {}; } });
  const otorgados = (permisosVivos() && permisosVivos().operaciones) || [];
  useEffect(() => { let vivo = true; consultasDeConversacion().then(c => { if (vivo) setConsultas(c); }); directorioDeCuentas().then(c => { if (vivo) setCuentas(c); }); return () => { vivo = false; }; }, []);
  // ── La conversación como pantalla de mensajería: lo de adelante es platicar; lo demás se abre encima. ──
  const camRef = useRef(null), pantallaRef = useRef(null), hiloRef = useRef(null), dentroRef = useRef(null), cajaRef = useRef(null), pegado = useRef(true);
  const [hoja, setHoja] = useState(null);        // pendientes · hoy · info · avisos · nuevaConv
  const [menu, setMenu] = useState(false);
  const [adjuntar, setAdjuntar] = useState(false);
  const [verFoto, setVerFoto] = useState(null);
  const [abiertas, setAbiertas] = useState({});  // propuestas desplegadas
  const [segundos, setSegundos] = useState(0);
  const [lejos, setLejos] = useState(false);
  const [corte, setCorte] = useState(null);      // hasta dónde había leído AL ABRIR: de ahí sale «mensajes nuevos»
  const [tic, setTic] = useState(0);
  const bajar = () => { const el = hiloRef.current; if (el) el.scrollTop = el.scrollHeight; };
  useEffect(() => { setCorte(convId ? { conv: convId, hasta: leido[convId] || "" } : null); setHoja(null); setMenu(false); setAdjuntar(false); setAbiertas({}); pegado.current = true; setLejos(false); }, [convId]);
  // Al abrir: a lo más reciente. Si hay mensajes nuevos que no caben en la pantalla, al primero de ellos.
  useEffect(() => {
    if (!convId) return;
    const r = requestAnimationFrame(() => {
      const el = hiloRef.current, marca = el?.querySelector(".msj-corte");
      if (el && marca && el.scrollHeight - marca.offsetTop > el.clientHeight) { el.scrollTop = Math.max(0, marca.offsetTop - 60); pegado.current = false; setLejos(true); }
      else bajar();
    });
    return () => cancelAnimationFrame(r);
  }, [convId, corte?.conv]);
  // Si estoy al final y algo crece (llega un mensaje, carga una foto, sale el teclado), sigo al final.
  useEffect(() => {
    if (!convId || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => { if (pegado.current) bajar(); });
    if (dentroRef.current) ro.observe(dentroRef.current);
    if (hiloRef.current) ro.observe(hiloRef.current);
    return () => ro.disconnect();
  }, [convId, corte?.conv]);
  // El teclado: la pantalla se ajusta a lo que de verdad se ve, para que la barra de escribir nunca quede tapada.
  useEffect(() => {
    if (!convId) return;
    const vv = window.visualViewport, antes = document.body.style.overflow;
    const poner = () => { const el = pantallaRef.current; if (!el || !vv) return; el.style.height = `${vv.height}px`; el.style.top = `${vv.offsetTop}px`; if (pegado.current) bajar(); };
    poner(); vv?.addEventListener("resize", poner); vv?.addEventListener("scroll", poner);
    document.body.style.overflow = "hidden";
    return () => { vv?.removeEventListener("resize", poner); vv?.removeEventListener("scroll", poner); document.body.style.overflow = antes; };
  }, [convId, corte?.conv]);
  useEffect(() => { if (!oyendo) { setSegundos(0); return; } const r = setInterval(() => setSegundos(s => s + 1), 1000); return () => clearInterval(r); }, [oyendo]);
  useEffect(() => { if (!convId) return; const r = setInterval(() => setTic(n => n + 1), 4000); return () => clearInterval(r); }, [convId]);
  useEffect(() => { const c = cajaRef.current; if (c) { c.style.height = "auto"; c.style.height = `${Math.min(c.scrollHeight, 120)}px`; } }, [texto, convId]);
  // Las actividades que el rancho agregó a su catálogo: un trabajo dicho queda con su nombre, no como «Trabajo de campo».
  const propias = useMemo(() => { try { return (catalogoEn(data.eventos || [], today()).actividades || []).filter(a => a.activa !== false && !a.deFabrica).map(a => a.nombre); } catch { return []; } }, [data.eventos]);
  // Estado de envío: sólo lo que se puede comprobar en este aparato (sigue en la cola, o la subida falló).
  const envio = useMemo(() => {
    const ids = (llave) => { try { return new Set(JSON.parse(localStorage.getItem(llave) || "[]").filter(o => o?.sec === "chat").map(o => o?.payload?.id)); } catch { return new Set(); } };
    return { porSubir: ids(LLAVES.cola), fallidas: ids(LLAVES.fallidas) };
  }, [tic, convId, (data.chat || []).length]);
  // Enviado · recibido · leído (hoja 61): las marcas de mis conversaciones se piden al entrar y cada rato con una
  // conversación abierta; y lo mío se marca (recibido lo que ya bajó; leído lo de la conversación que tengo abierta).
  const [lecturas, setLecturas] = useState([]);
  const [detalleDe, setDetalleDe] = useState(null);
  useEffect(() => {
    let vivo = true;
    const vuelta = async () => {
      if (document.visibilityState === "hidden") return;
      await marcarLoMio({ data, yo: { id: session.id, nombre: session.nombre, rol: session.role }, abierta: convId || null });
      const l = await leerLecturas(); if (vivo && l) setLecturas(l);
    };
    vuelta(); const r = setInterval(vuelta, convId ? 15000 : 60000);
    return () => { vivo = false; clearInterval(r); };
  }, [convId, (data.chat || []).length, session.id]);
  // El botón «atrás» del teléfono cierra lo de encima y luego la conversación, antes de salir de Mensajes.
  atrasInterno.fn = convId ? () => { if (verFoto) setVerFoto(null); else if (hoja || menu || adjuntar || verReglas) { setHoja(null); setMenu(false); setAdjuntar(false); setVerReglas(false); } else setConvId(null); return true; } : null;
  useEffect(() => () => { atrasInterno.fn = null; }, []);
  const docRef = useRef(null);
  const grabadora = useRef(null);
  const dictador = useRef(null);
  const capacidad = comoPuedeOir();

  // El rol NO se captura en ningún lado: se deduce de en qué catálogo está la
  // persona, que es donde la app ya lo sabe. Sin rol, chat.js deja todo sin
  // asignar y el chat se vuelve el mismo basurero que el grupo de WhatsApp.
  const gente = [
    ...(data.trabajadores || []).map(x => ({ ...x, rol: "trabajador" })),
    ...(data.encargados || []).map(x => ({ ...x, rol: "encargado" })),
    ...(data.agronomos || []).map(x => ({ ...x, rol: "agronomo" })),
    ...(data.cuadrillas || []).map(x => ({ ...x, rol: "cuadrilla" })),
    ...(data.externos || []).map(x => ({ ...x, rol: "externo" })),
  ];

  // La mensajería institucional: los mismos mensajes de siempre, ahora por conversación.
  const yo = { id: session.id, nombre: session.nombre, rol: session.role };
  const todos = data.chat || [];
  const convs = misConversaciones({ eventos: data.eventos || [], mensajes: todos, persona: yo, consultas, leido });
  // Al abrir una conversación se da por leída hasta su último mensaje (se recuerda en este aparato, por persona).
  useEffect(() => {
    if (!convId) return;
    quitarAvisosDe(`conv-${convId}`);     // lo leído ya no sigue como aviso pendiente en el teléfono
    const ultimo = mensajesDe(todos, convId).reduce((m, x) => (String(x.cuando || "") > m ? String(x.cuando) : m), "");
    if (ultimo && ultimo !== leido[convId]) { const n = { ...leido, [convId]: ultimo }; setLeido(n); try { localStorage.setItem(llaveLeido, JSON.stringify(n)); } catch { /* sin espacio: sólo no se recuerda */ } }
  }, [convId, todos.length]);
  // La memoria: lo interpretado de mis conversaciones y lo ya registrado que salió de alguna conversación.
  const hallazgos = hallazgosDe({ mensajes: todos.filter(m => convs.some(c => c.id === (m?.conversacion || CONV_GENERAL)) && !esPlatica(m)), conversaciones: convs,
    registros: { egresos: data.egresos, bitacora: data.bitacora, incidencias: data.incidencias, solicitudes_compra: data.solicitudes_compra, cosechas: data.cosechas, actividades: data.actividades, eventos: (data.eventos || []).filter(e => e.datos?.origenDicho) } });
  const encontrados = antecedentes(hallazgos, filtro);
  const ajenas = todasLasConversaciones(data.eventos || []).filter(c => !esConAsistente(c) && c.id !== CONV_GENERAL && !convs.some(x => x.id === c.id));
  const abrirConsulta = async () => {
    const c = ajenas.find(x => x.id === pide.conversacion);
    const r = pedirConsulta({ conversacion: c, motivo: pide.motivo, persona: yo, otorgados });
    if (!r.ok) { setPide(x => ({ ...x, dice: r.dice })); return; }
    const b = await consultarConversacion(r.conversacion, r.motivo);
    if (!b.ok) { setPide(x => ({ ...x, dice: b.mensaje })); return; }
    setConsultas(await consultasDeConversacion());
    setPide({ conversacion: "", motivo: "", dice: "La consulta quedó anotada. La conversación se baja a este aparato en la siguiente sincronización y se cierra sola en 24 horas." });
  };
  const traerEvidencia = async (h, ids) => {
    const r = await verEvidencia(ids, `Consulta del origen de: ${h.interpretado.que}`.slice(0, 200));
    setEvidencia(e => ({ ...e, [h.id]: r.ok ? { mensajes: r.mensajes } : { dice: r.mensaje } }));
  };
  const conv = convs.find(c => c.id === convId) || null;
  const visibles = new Set(convs.map(c => c.id));
  const mensajes = conv ? mensajesDe(todos, conv.id) : todos.filter(m => visibles.has(m?.conversacion || CONV_GENERAL));
  const operativos = mensajes.filter(m => !esPlatica(m));
  const hilo = hiloDeMensajes(mensajes);
  const pendientes = pendientesDeConfirmar(operativos);
  const resumen = resumenDelDia({ mensajes: operativos, fecha: today() });
  const puedoEscribir = !!conv && puedeEscribirEn(conv, yo);
  // La conversación con AgroGestión: todo lo que ahí se escribe es para el asistente, sin tener que llamarlo.
  const conAsistente = esConAsistente(conv);
  // AgroGestión contesta en voz alta si la persona lo prendió en este aparato (src/vozRespuesta.js). Sólo lo que llega DESPUÉS de abrir
  // la conversación: al abrirla no se lee lo de antes.
  const [enVoz, setEnVoz] = useState(() => vozPrendida(LLAVES.voz));
  const ultimoDicho = useRef(null);
  const ultimoDelAsistente = conAsistente ? [...mensajes].reverse().find(m => m.delAsistente) : null;
  useEffect(() => { ultimoDicho.current = ultimoDelAsistente?.id || null; }, [conv?.id]);   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!conAsistente || !ultimoDelAsistente || ultimoDelAsistente.id === ultimoDicho.current) return;
    ultimoDicho.current = ultimoDelAsistente.id;
    if (enVoz) decir(ultimoDelAsistente.texto);
  }, [ultimoDelAsistente?.id, enVoz, conAsistente]);   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => callar(), [conv?.id]);
  // Lo dicho, visto por el camino común (el mismo de siempre): qué es, dónde queda, qué falta y quién lo confirma.
  const planDe = (m) => {
    const dichas = (m.propuestas || []).filter(x => typeof x.i === "number"); if (!dichas.length) return null;
    const de = m.de?.id ? m.de : { id: m.deQuien || "sin-nombre", nombre: m.deQuien || "", rol: null };
    // De una captura del grupo, cada mensaje se ve por separado: con quién lo dijo y cuándo.
    const grupos = [...new Set(dichas.map(x => x.delGrupo?.k ?? null))];
    try {
      return { propuestas: grupos.flatMap(k => { const g = dichas.find(x => (x.delGrupo?.k ?? null) === k)?.delGrupo || null;
        return prepararOperaciones({ mensaje: { id: m.id, canal: m.canal || "chat", de: g ? { ...de, nombre: quienLoDijo(g, de.nombre) } : de, cuando: g?.cuando || m.cuando }, entendido: { propuestas: dichas.filter(x => (x.delGrupo?.k ?? null) === k) } }).propuestas; }) };
    } catch { return null; }
  };
  // Lo que no se pudo clasificar se puede dejar en la bitácora tal cual, con su audio: nunca se pierde lo dicho.
  // PEDIRLE A LA IA QUE LO ENTIENDA: sólo cuando la persona lo toca, en un mensaje que las reglas no reconocieron. Lo que
  // regresa queda como BORRADOR en la caja de texto; no se manda ni se registra solo (`entender.js`).
  const [iaDe, setIaDe] = useState({});
  const entenderConIA = async (m) => {
    if (iaDe[m.id]?.pasando) return;
    let acts = []; try { acts = (catalogoEn(data.eventos || [], today()).actividades || []).filter(a => a.activa !== false); } catch { /* sin lista de actividades también se puede pedir */ }
    const p = pedidoParaEntender({ frase: m.texto, parcelas: data.parcelas || [], actividades: acts, productos: (data.inventario || []).slice(0, 60), origen: m.id });
    if (!p.ok) { avisar(p.dice); return; }
    setIaDe(x => ({ ...x, [m.id]: { pasando: true } }));
    const b = borradorDeLaIA(m.texto, await pedirQueLoEntienda(p.pedido));
    setIaDe(x => ({ ...x, [m.id]: { pasando: false, pedida: true, dice: b.dice } }));
    if (b.ok) setTexto(t => (t.trim() ? `${t.trim()} ${b.texto}` : b.texto));
  };
  const aLaBitacora = (m) => {
    add("bitacora", { fecha: today(), nota: m.texto || "(audio sin transcribir)", audio: m.audio?.dataUrl || null, sinEntender: true, registradoPor: { rol: session.role, id: session.id, nombre: session.nombre }, origen: { canal: "chat", mensaje: m.id } });
    upd("chat", { ...m, enBitacora: true });
  };
  // Con quién se puede abrir una conversación: la gente con mensajería que la app conoce, y los grupos por puesto.
  const contactos = [
    ...(data.encargados || []).map(x => ({ tipo: "persona", id: x.id, nombre: x.nombre, rol: "encargado" })),
    ...(data.agronomos || []).map(x => ({ tipo: "persona", id: x.id, nombre: x.nombre, rol: "agronomo" })),
    ...todos.filter(m => m?.de?.id && ROLES_CON_MENSAJES.includes(m.de.rol)).map(m => ({ tipo: "persona", id: m.de.id, nombre: m.de.nombre, rol: m.de.rol })),
    ...convs.flatMap(c => c.miembros.filter(m => m.tipo === "persona")),
    ...cuentas.filter(c => ROLES_CON_MENSAJES.includes(c.rol)).map(c => ({ tipo: "persona", id: c.id, nombre: c.nombre, rol: c.rol })),
  ].filter((x, i, a) => x.id !== yo.id && x.nombre && a.findIndex(y => y.id === x.id) === i);
  const abrirNueva = () => {
    const r = crearConversacion({ clase: nueva.clase, nombre: nueva.nombre, miembros: Object.values(nueva.miembros), quien: yo, cuando: new Date().toISOString(), fecha: today() });
    if (!r.ok) { setNueva(x => ({ ...x, dice: r.dice })); return; }
    if (!(data.eventos || []).some(e => e.id === r.evento.id)) add("eventos", r.evento);
    setNueva(null); setConvId(r.evento.id);
  };
  const tomarDoc = (e) => {
    const f = e.target.files?.[0]; if (!f) return;
    const fr = new FileReader(); fr.onload = () => setDoc({ dataUrl: fr.result, nombre: f.name, tipo: f.type || "" }); fr.readAsDataURL(f);
    if (docRef.current) docRef.current.value = "";
  };
  const abrirDoc = async (d) => {
    const contenido = await contenidoDeArchivo(d.dataUrl);
    if (!contenido) { avisar("Este documento todavía no se ha bajado a este aparato."); return; }
    const a = document.createElement("a"); a.href = contenido; a.download = d.nombre || "documento"; a.click();
  };
  // Contestar lo que le falta a una propuesta, sin repetir el mensaje. Queda como un mensaje más de la conversación.
  const contestar = (mensaje, propuesta) => {
    const t = String(resp[propuesta.id] || "").trim(); if (!t) return;
    const aclaracion = { id: `msj${unico()}${Math.floor(Math.random() * 1000)}`, de: yo, cuando: new Date().toISOString(), texto: t };
    const r = aclararPropuesta({ propuesta, respuesta: aclaracion, personas: gente, parcelas: data.parcelas || [], hoy: today() });
    guardarAclaracion(mensaje, propuesta, r.propuesta, aclaracion, r.dice);
    setResp(x => ({ ...x, [propuesta.id]: "" })); setNoSePudo({ id: propuesta.id, dice: r.dice });
  };
  const guardarAclaracion = (mensaje, propuesta, nuevaPropuesta, aclaracion, dice) => {
    const actualizado = { ...mensaje, propuestas: (mensaje.propuestas || []).map(x => (x.id === propuesta.id ? { ...nuevaPropuesta, destino: x.destino } : x)) };
    upd("chat", { ...actualizado, estado: estadoParaLaTabla(actualizado) });
    add("chat", { ...aclaracion, conversacion: mensaje.conversacion || CONV_GENERAL, canal: "chat", propuestas: [], tipo: "texto", estado: "platica", fecha: today(), deQuien: aclaracion.de.nombre,
      aclaraA: { mensaje: mensaje.id, propuesta: propuesta.id, frase: propuesta.frase, dijo: mensaje.de?.nombre || mensaje.deQuien || "" }, seEntendio: dice });
  };

  /* ── Mandar un mensaje ── */

  const tomarFoto = async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const fr = new FileReader();
    fr.onload = () => setFoto({ dataUrl: fr.result, nombre: f.name, archivo: f });
    fr.readAsDataURL(f);
    if (fileRef.current) fileRef.current.value = "";
  };

  const hablar = async () => {
    if (oyendo) {
      dictador.current?.detener();
      if (grabadora.current) { setAudio(await grabadora.current.detener()); grabadora.current = null; }
      setOyendo(false);
      return;
    }
    // Se graba EN PARALELO al dictado: si el dictado falla a media frase, el
    // audio queda igual y no se pierde lo que dijo.
    if (capacidad.grabar) grabadora.current = await grabar({ onError: () => {} });
    if (capacidad.dictado) {
      dictador.current = dictar({
        onParcial: setTexto,
        // Si se está grabando, el dictado que termina o falla NO corta la grabación: el audio sigue hasta que la persona lo pare.
        onListo: (t) => { setTexto(t); if (!grabadora.current) setOyendo(false); },
        onError: (err) => { if (!grabadora.current) { avisar(err); setOyendo(false); } },
      });
    }
    setOyendo(true);
  };

  // LA NOTA DE VOZ A TEXTO, EN EL TELÉFONO (src/vozLocal.js). Deja un borrador en la caja: se revisa antes de mandar.
  const [voz, setVoz] = useState({ pasando: false, dice: "" });
  const aTexto = async () => {
    if (!audio?.dataUrl || voz.pasando) return;
    let yaEsta = false; try { yaEsta = !!(await globalThis.caches?.has?.("transformers-cache")); } catch { /* se pregunta */ }
    if (!yaEsta && !(await preguntar(`Para pasar audios a texto en este teléfono se baja, una sola vez, lo necesario (unos ${MODELO_DE_VOZ.megas} MB; mejor con wifi). El audio no sale del teléfono. ¿Lo bajo ahora?`))) return;
    setVoz({ pasando: true, dice: "Preparando…" });
    const r = await pasarATexto(audio.dataUrl, { alAvanzar: (a) => setVoz({ pasando: true, dice: decirAvance(a) }) });
    if (r.ok) { setTexto(t => (t.trim() ? `${t.trim()} ${r.texto}` : r.texto)); setVoz({ pasando: false, dice: "Es un borrador: léelo y corrígelo antes de mandar." }); }
    else setVoz({ pasando: false, dice: r.dice });
  };

  const mandar = async () => {
    if (!texto.trim() && !foto && !audio && !doc) { avisar("Escribe algo, o manda una foto, un audio o un documento."); return; }
    if (!puedoEscribir) { avisar("No participas en esta conversación."); return; }
    if (doc) { const pd = partirDataUrl(doc.dataUrl), rv = pd ? revisarArchivo({ tipo: pd.tipo, bytes: pd.bytes.length }) : { sube: false, dice: "No se pudo leer el documento." }; if (!rv.sube) { avisar(`Ese documento no se puede compartir: ${rv.dice}`); return; } }
    setMandando(true);
    try {
      let adjunto = null;
      if (foto) {
        adjunto = { dataUrl: foto.dataUrl, nombre: foto.nombre };
        // Una foto en un mensaje NO llama a la IA por su cuenta (Luis, 21 nov): aquí sólo corre lo gratis (el QR de
        // una factura). La lectura pagada se pide con el botón del mensaje (`leerFotoDe`).
        try {
          const lect = await leerPapel({ imagenDataUrl: foto.dataUrl, patrones: data.patrones_lectura || [], sinIA: true });
          if (lect?.ok) adjunto.lectura = lect;
          // Si la foto es la hoja de Fito, se le pasan los renglones para que
          // chat.js la valide con la multiplicación. Si no lo es, no se fuerza.
          const t = String(lect?.transcripcion || "");
          if (/ferti\s?l?r?riego/i.test(t)) adjunto.renglones = t.split(/\r?\n/);
        } catch { /* si no se pudo leer, el mensaje entra "por identificar" */ }
      }

      // LA FACTURA EN LA CONVERSACIÓN (9 dic): el XML de un CFDI se abre aquí mismo, gratis y exacto (sin IA), y sale la
      // propuesta del gasto para confirmar. Una factura que ya está capturada (mismo folio fiscal) se dice y no se
      // propone otra vez. De un PDF no se saca el total: se dice y se pide el XML.
      let papel = null, delArchivo = "";
      if (doc && !foto) {
        try {
          if (/\.xml$/i.test(doc.nombre || "")) {
            const pd = partirDataUrl(doc.dataUrl), xml = pd ? new TextDecoder("utf-8").decode(pd.bytes) : "";
            const lect = await leerPapel({ textoArchivo: xml, nombreArchivo: doc.nombre, patrones: data.patrones_lectura || [], sinIA: true });
            const folio = String(lect?.campos?.uuid || "").toUpperCase(), cf = leerCfdi(xml);
            const ya = folio ? (data.egresos || []).find(e => String(e.uuid || "").toUpperCase() === folio) : null;
            const mios = (data.titulares || []).map(t => String(t.rfc || "").toUpperCase()).filter(Boolean);
            if (ya) delArchivo = `Esa factura ya está registrada: ${ya.concepto || ya.proveedor || "gasto"} del ${fechaDicha(ya.fecha)}${ya.cancelado ? " (está cancelada)" : ""}. No propuse otro gasto.`;
            else if (cf.ok && cf.tipo === "nomina") delArchivo = "Es un recibo de nómina timbrado. No crea ningún pago: los pagos se registran en Pagos al personal. Quedó guardado aquí.";
            else if (cf.ok && cf.tipo === "pago") delArchivo = "Es un complemento de pago, no una compra nueva. No propuse ningún gasto; quedó guardado aquí.";
            else if (cf.ok && cf.tipo === "egreso") delArchivo = "Es una nota de crédito (devuelve o descuenta), no un gasto nuevo. No propuse nada; quedó guardada aquí.";
            else if (cf.ok && cf.tipo !== "ingreso") delArchivo = "Es un comprobante fiscal que no es una factura de compra. No propuse ningún gasto; quedó guardado aquí.";
            else if (cf.ok && mios.includes(cf.emisor.rfc)) delArchivo = "Esa factura la emitió el rancho: es una venta, no un gasto. Las ventas se registran en Finanzas; aquí quedó guardada.";
            else if (cf.ok && !cf.uuid) delArchivo = "Ese XML no trae folio fiscal (timbre): puede ser una prefactura. No propuse ningún gasto; quedó guardado aquí.";
            else if (cf.ok && cf.moneda && cf.moneda !== "MXN") delArchivo = `Esa factura está en ${cf.moneda}, no en pesos: el importe no se convierte solo. Captúrala en Finanzas con el tipo de cambio; aquí quedó guardada.`;
            else if (lect?.ok) papel = { lectura: lect, nombre: doc.nombre };
            else delArchivo = `No pude leer ese XML como factura${lect?.dice ? `: ${lect.dice}` : "."} Quedó guardado en la conversación.`;
          } else if (/\.pdf$/i.test(doc.nombre || "") && conAsistente) delArchivo = "De un PDF no saco el total: un número mal leído se ve creíble y nadie lo revisa. Si es una factura, mándame su XML y propongo el gasto; el PDF quedó guardado aquí.";
        } catch { delArchivo = "No pude abrir ese archivo. Quedó guardado en la conversación."; }
      }
      const crudo = {
        ...(papel ? { papel } : {}),
        id: `msj${unico()}${Math.floor(Math.random() * 1000)}`,
        de: { id: session.id, nombre: session.nombre, rol: session.role },
        cuando: new Date().toISOString(),
        texto: texto.trim(),
        audio: audio ? { dataUrl: audio.dataUrl, segundos: null } : null,
        foto: adjunto,
      };
      const alAsistente = conAsistente ? { es: true, texto: crudo.texto } : paraElAsistente(crudo.texto);
      // La conversación con AgroGestión nace en la base con su primer mensaje.
      if (conAsistente && conv.virtual) { const r = abrirConAsistente({ quien: yo, cuando: crudo.cuando, fecha: today() }); if (r.ok && !(data.eventos || []).some(e => e.id === r.evento.id)) add("eventos", r.evento); }
      const enLaConversacion = mensajesDe(todos, conv.id);
      // ¿Va con algo que ya se venía hablando aquí? Una aclaración completa la MISMA operación: no nace otra.
      const relacion = crudo.texto && !foto ? relacionarMensaje({ mensajes: enLaConversacion, nuevo: { ...crudo, texto: alAsistente.texto }, personas: gente, parcelas: data.parcelas || [], ahora: crudo.cuando, hoy: today() }) : null;
      if (relacion?.clase === "aclaracion") {
        const original = enLaConversacion.find(m => m.id === relacion.con.mensaje), antes = original.propuestas.find(x => x.id === relacion.con.propuesta);
        guardarAclaracion(original, antes, relacion.propuesta, { id: crudo.id, de: crudo.de, cuando: crudo.cuando, texto: crudo.texto }, relacion.dice);
        if (alAsistente.es) add("chat", { id: `${crudo.id}r`, de: ASISTENTE, delAsistente: true, cuando: new Date(Date.now() + 1).toISOString(), texto: relacion.dice, conversacion: conv.id, canal: "chat", propuestas: [], tipo: "texto", estado: "platica", fecha: today(), deQuien: ASISTENTE.nombre, respondeA: crudo.id });
        setTexto(""); setFoto(null); setAudio(null); setDoc(null);
        return;
      }

      // «Sí», «no», «gracias» al asistente: no trae nada propio. Se entiende contra lo que sigue sin confirmar aquí; un
      // «sí» con UNA sola propuesta abierta y completa la guarda igual que tocar «Guardar» (mismo permiso, mismo rastro).
      const corta = alAsistente.es && !foto && !audio && !doc ? respuestaCorta(alAsistente.texto, temasAbiertos(enLaConversacion, crudo.cuando)) : { clase: null };
      if (corta.clase) {
        add("chat", { ...crudo, propuestas: [], tipo: "texto", estado: "platica", platica: true, porIdentificar: false, conversacion: conv.id, canal: "chat", alAsistente: true, fecha: today(), deQuien: session.nombre || session.id });
        let guardado = null;
        if (corta.clase === "si" && corta.cuantos === 1) {
          const { mensaje: original, propuesta } = corta.tema;
          const plan = prepararOperaciones({ mensaje: { id: original.id, canal: "chat", de: original.de, cuando: original.cuando }, entendido: { propuestas: [propuesta] } }).propuestas[0];
          if (plan?.preguntas?.length) guardado = { ok: false, dice: `falta un dato. ${plan.preguntas[0]}` };
          else if (plan && !plan.permiso.puede) guardado = { ok: false, dice: plan.permiso.dice };
          else {
            const hecho = confirmarDelChat({ mensaje: original, propuesta, quien: { id: session.id, nombre: session.nombre, rol: session.role }, hoy: today(), cuando: new Date().toISOString(), parcelas: data.parcelas || [], maquinaria: data.maquinaria || [], eventos: data.eventos || [] });
            if (hecho.ok) await firmar(original, propuesta, "confirmado");
            guardado = { ok: hecho.ok, dice: hecho.dice };
          }
        }
        add("chat", { id: `${crudo.id}r`, de: ASISTENTE, delAsistente: true, cuando: new Date(Date.now() + 1).toISOString(), texto: decirDeRespuestaCorta(corta, { guardado }), conversacion: conv.id, canal: "chat", propuestas: [], tipo: "texto", estado: "platica", fecha: today(), deQuien: ASISTENTE.nombre, respondeA: crudo.id });
        setTexto(""); setFoto(null); setAudio(null); setDoc(null);
        return;
      }

      const entendido = clasificarMensaje({
        mensaje: { ...crudo, texto: alAsistente.texto }, personas: gente, parcelas: data.parcelas, insumos: data.inventario, hoy: today(), actividades: propias,
      });
      entendido.texto = crudo.texto;

      // UNA PREGUNTA al asistente (consultas.js): la cuenta la hace la app con lo ya registrado, sólo de lo que este
      // perfil ya puede ver; no registra nada ni llama a ningún modelo. Sin signo ni acento sólo es pregunta si además
      // no trae nada que registrar.
      const pregunta = alAsistente.es && !foto && !audio && !doc ? entenderPregunta(alAsistente.texto) : null;
      if (pregunta && (pregunta.segura || !(entendido.propuestas || []).some(x => x.tipo !== "nota" || x.seguro))) {
        add("chat", { ...crudo, propuestas: [], tipo: "texto", estado: "platica", platica: true, esPregunta: true, porIdentificar: false, conversacion: conv.id, canal: "chat", alAsistente: true, fecha: today(), deQuien: session.nombre || session.id });
        setTexto(""); setFoto(null); setAudio(null); setDoc(null);
        let r = contestarPregunta(pregunta, { data, hoy: today(), ahora: crudo.cuando, pantallasDelRol: PANTALLAS_DE[session?.role] || [], rol: session?.role || "", costoDe: (per) => costoDe(data, per), porPagarDeLaSemana: () => loDeEstaSemana(data), aguinaldo: () => aguinaldoEn(data, today()) });
        if (r.pide === "lluvia") {
          const lugar = dondePedirClima({ ranchos: data.ranchos || [], parcelas: data.parcelas || [], eventos: data.eventos || [] }), per = periodosDeLluvia(today(), pregunta.frase);
          if (!lugar) r = { ...r, sinDatos: true, texto: "Para decir la lluvia falta ubicar el rancho: en el inicio, en la tarjeta del clima, toca «Ubicar aquí» estando allá, o dibuja su límite en el Mapa." };
          else if (!per || per.falta) r = { ...r, ...decirLluvia({ hoy: today(), frase: pregunta.frase }) };
          else {
            const [este, pasado] = await Promise.all([traerHistorico({ lat: lugar.lat, lon: lugar.lon, ...per.este, hoy: today() }), traerHistorico({ lat: lugar.lat, lon: lugar.lon, ...per.pasado, hoy: today() })]);
            r = { ...r, ...decirLluvia({ hoy: today(), frase: pregunta.frase, donde: lugar.de, este, pasado }) };
          }
        }
        add("chat", { id: `${crudo.id}r`, de: ASISTENTE, delAsistente: true, cuando: new Date().toISOString(), texto: r.texto, consulta: { id: r.consulta || null, irA: r.irA || null, sinDatos: !!r.sinDatos }, conversacion: conv.id, canal: "chat", propuestas: [], tipo: "texto", estado: "platica", fecha: today(), deQuien: ASISTENTE.nombre, respondeA: crudo.id });
        return;
      }
      // Entre personas casi todo es plática: sólo queda como propuesta lo que de verdad dice algo del trabajo.
      entendido.propuestas = conRelacion(propuestasDeLaPlatica(entendido.propuestas, { alAsistente: alAsistente.es }), relacion);
      const platica = entendido.propuestas.length === 0 && !foto && !audio;

      // A quién le toca cada propuesta. Si no se sabe, se dice — no se le manda
      // a todos, porque lo que le llega a todos no lo hace nadie.
      const conDestino = (entendido.propuestas || []).map(pr => ({ ...pr, destino: aQuienLeToca({ propuesta: pr, personas: gente }) }));

      add("chat", {
        ...entendido,
        propuestas: conDestino,
        tipo: tipoDeMensaje(entendido) || (doc ? "documento" : "texto"),
        estado: platica ? "platica" : estadoParaLaTabla(entendido),
        ...(platica ? { platica: true, porIdentificar: false } : {}),
        conversacion: conv.id, canal: "chat", ...(alAsistente.es ? { alAsistente: true } : {}), ...(relacion ? { relacion: { clase: relacion.clase, con: relacion.con, dice: relacion.dice } } : {}),
        ...(doc ? { documento: { dataUrl: doc.dataUrl, nombre: doc.nombre, tipo: doc.tipo } } : {}),
        fecha: today(),
        deQuien: session.nombre || session.id,
      });
      // El asistente sólo contesta cuando se le habla.
      if (alAsistente.es) {
        const plan = prepararOperaciones({ mensaje: { id: crudo.id, canal: "chat", de: crudo.de, cuando: crudo.cuando }, entendido: { propuestas: conDestino.filter(x => typeof x.i === "number") } });
        add("chat", { id: `${crudo.id}r`, de: ASISTENTE, delAsistente: true, cuando: new Date(Date.now() + 1).toISOString(), texto: delArchivo ? delArchivo : !plan.propuestas.length && conDestino.length ? (papel ? "Abrí la factura (su XML, sin costo y exacto) y dejé la propuesta del gasto. Revísala antes de confirmar." : "Leí lo que mandaste y dejé una propuesta. Revísala antes de confirmar.") : !plan.propuestas.length && foto && !crudo.texto ? "Guardé la foto sin leerla. Si es un papel, toca «Leer este papel con IA»; si es una captura de un chat, toca «Es captura de un chat»: cada mensaje que traiga algo se vuelve propuesta." : !plan.propuestas.length && doc ? "Guardé el documento en esta conversación. Para que entre a los registros, súbelo en «Importar documentos»." : respuestaDelAsistente({ plan, relacion }), conversacion: conv.id, canal: "chat", propuestas: [], tipo: "texto", estado: "platica", fecha: today(), deQuien: ASISTENTE.nombre, respondeA: crudo.id });
      }

      if (delArchivo && !alAsistente.es) avisar(delArchivo);
      setTexto(""); setFoto(null); setAudio(null); setDoc(null);
    } finally { setMandando(false); }
  };

  /* ── Leer la foto de un mensaje, cuando alguien lo pide ── */
  // Es la única lectura pagada de Mensajes. Pasa por el tope del mes (hoja 50) y queda anotada con quién la pidió,
  // de qué mensaje salió, con qué modelo y cuánto costó. Lo leído sólo PROPONE: sigue faltando la confirmación.
  const [leyendo, setLeyendo] = useState(null);
  const [lectDice, setLectDice] = useState(null);
  const leerFotoDe = async (m, nivel = "economico", tipo = null) => {
    setLeyendo(m.id); setLectDice(null);
    try {
      const contenido = await contenidoDeArchivo(m.foto.dataUrl);
      if (!contenido) { setLectDice({ id: m.id, dice: "Esta foto todavía no se ha bajado a este aparato." }); return; }
      const lect = await leerPapel({ imagenDataUrl: contenido, patrones: data.patrones_lectura || [], nivel, operacion: "foto_en_mensaje", origen: m.id, tipo });
      if (!lect.ok) { setLectDice({ id: m.id, dice: lect.dice }); return; }
      // UNA CAPTURA DEL GRUPO: cada mensaje que se ve entra por el mismo camino que lo escrito aquí (la plática no
      // cuenta) y su propuesta lleva quién lo dijo en el grupo y cuándo. Nada se guarda sin confirmar.
      if (tipo === "conversacion" || lect.tipo === "conversacion") {
        const { mensajes, saltados } = mensajesDeLaCaptura(lect, { dia: m.fecha || today() });
        const nuevas = [];
        for (const g of mensajes) {
          const e = clasificarMensaje({ mensaje: { id: `${m.id}g${g.k}`, de: m.de, cuando: cuandoDe(g, m.cuando), texto: g.texto }, personas: gente, parcelas: data.parcelas, insumos: data.inventario, hoy: g.fecha || today(), actividades: propias });
          for (const pr of propuestasDeLaPlatica(e.propuestas || [], { alAsistente: false })) {
            if ((m.propuestas || []).some(x => x.id === pr.id)) continue;
            nuevas.push({ ...pr, i: numeroEnLaCaptura(g.k, pr.i), ...(pr.parteDe != null ? { parteDe: numeroEnLaCaptura(g.k, pr.parteDe) } : {}), delGrupo: origenDelGrupo(g, cuandoDe(g, m.cuando)), destino: aQuienLeToca({ propuesta: pr, personas: gente }) });
          }
        }
        const actualizado = { ...m, foto: { ...m.foto, lectura: lect, captura: { mensajes: mensajes.length, saltados: saltados.length } }, propuestas: [...(m.propuestas || []), ...nuevas], porIdentificar: nuevas.length === 0 && !(m.propuestas || []).length, platica: false };
        upd("chat", { ...actualizado, estado: estadoParaLaTabla(actualizado) });
        setLectDice({ id: m.id, dice: enPlural(`Se [leyó|leyeron] ${mensajes.length} mensaje(s) de la captura${saltados.length ? ` (${saltados.length} [era|eran] foto, audio o sticker)` : ""}: ${nuevas.length ? enPlural(`[quedó|quedaron] ${nuevas.length} propuesta(s) para revisar; lo demás era plática.`) : "ninguno trae algo que registrar."}${lect.presupuesto?.aviso ? ` El gasto en IA de este mes ya va en ${lect.presupuesto.pct} % de su límite.` : ""}`) });
        return;
      }
      const t = String(lect.transcripcion || ""), fotoLeida = { ...m.foto, lectura: lect, ...(/ferti\s?l?r?riego/i.test(t) ? { renglones: t.split(/\r?\n/) } : {}) };
      const e = clasificarMensaje({ mensaje: { id: m.id, de: m.de, cuando: m.cuando, texto: "", foto: fotoLeida }, personas: gente, parcelas: data.parcelas, insumos: data.inventario, hoy: today() });
      const nuevas = (e.propuestas || []).filter(pr => !(m.propuestas || []).some(x => x.id === pr.id)).map(pr => ({ ...pr, destino: aQuienLeToca({ propuesta: pr, personas: gente }) }));
      const actualizado = { ...m, foto: fotoLeida, propuestas: [...(m.propuestas || []), ...nuevas], porIdentificar: nuevas.length === 0 && !(m.propuestas || []).length, platica: false };
      upd("chat", { ...actualizado, estado: estadoParaLaTabla(actualizado) });
      setLectDice({ id: m.id, dice: `${nuevas.length ? "Leído: quedó una propuesta para revisar." : "Se leyó, pero no se reconoció qué registrar."}${lect.presupuesto?.aviso ? ` El gasto en IA de este mes ya va en ${lect.presupuesto.pct} % de su límite.` : ""}` });
    } finally { setLeyendo(null); }
  };

  /* ── Firmar una propuesta ── */
  // Nada cuenta como movimiento hasta aquí. Y firmar NO borra lo que llegó:
  // corregir conserva cómo venía.

  const firmar = async (mensaje, propuesta, estado) => {
    let motivo = null;
    if (estado === "rechazado") {
      motivo = (await pedirTexto("¿Por qué no? (queda anotado, igual que una merma)"));
      if (!motivo) return;
    }
    // Lo que se confirma entra por el camino común: se revisa el permiso de quien firma y
    // cada registro lleva de qué mensaje salió. Si no se puede, NO se firma.
    let hecho = null;
    if (estado !== "rechazado") {
      hecho = confirmarDelChat({ mensaje, propuesta, quien: { id: session.id, nombre: session.nombre, rol: session.role }, hoy: today(), cuando: new Date().toISOString(), parcelas: data.parcelas || [], maquinaria: data.maquinaria || [], eventos: data.eventos || [] });
      if (!hecho.ok) { setNoSePudo({ id: propuesta.id, dice: hecho.dice + (hecho.falta ? " Mándalo otra vez con ese dato, o di que no y regístralo en su pantalla." : "") + (hecho.sinPermiso && conAsistente ? " Esta conversación sólo la ves tú: mándalo en una conversación donde esté esa persona para que le llegue." : "") }); return; }
    }
    const r = marcarConfirmacion(propuesta, {
      estado, motivo,
      quien: { id: session.id, nombre: session.nombre },
    });
    if (!r.ok) { avisar(r.dice); return; }
    const firmada = hecho ? { ...r.propuesta, quedoEn: hecho.dice, ...(hecho.aviso ? { avisoAlGuardar: hecho.aviso } : {}) } : r.propuesta;
    const nuevas = (mensaje.propuestas || []).map(x => (x.id === propuesta.id ? { ...firmada, destino: x.destino } : x));
    // Lo confirmado vuelve EVIDENCIA a los mensajes que lo sustentan (el original y sus aclaraciones).
    const sensible = !!hecho && !!OPERACIONES_DICHAS[hecho.tipo || propuesta.tipo]?.dinero;
    const actualizado = hecho ? comoEvidencia({ ...mensaje, propuestas: nuevas }, { sensible }) : { ...mensaje, propuestas: nuevas };
    upd("chat", { ...actualizado, estado: estadoParaLaTabla(actualizado) });
    if (hecho) for (const a of todos.filter(x => x.aclaraA?.mensaje === mensaje.id && x.aclaraA?.propuesta === propuesta.id && !x.esEvidencia)) upd("chat", comoEvidencia(a, { sensible }));
    setNoSePudo(null);

    // Al confirmar es cuando el movimiento entra de verdad al sistema.
    for (const e of (hecho?.escrituras || [])) add(e.coleccion, e.registro);
  };

  /* ── Pantalla ── */

  const pintarPropuesta = ({ mensaje, pr }) => {
    const firma = pr.confirmacion;
    const d = pr.destino;
    return (
      <div className="card" style={{ padding: 10, marginTop: 6, opacity: firma?.estado === "rechazado" ? .5 : 1 }}>
        <div className="flex-b">
          <div className="text-sm font-bold"><Ic e={ICONO_CHAT[pr.tipo] || "📝"} /> {pr.tipo}</div>
          {firma && <span className={`badge${firma.estado === "rechazado" ? "" : " badge-green"}`}>{firma.estado}</span>}
        </div>
        <div className="text-xs text-muted" style={{ margin: "4px 0" }}>{pr.resumen || pr.frase}</div>
        {pr.delGrupo && <div className="text-xs text-muted chat-sobre">{decirDelGrupo(pr.delGrupo)}</div>}
        {pr.comoLlego && pr.monto != null && pr.comoLlego.monto == null && <div className="text-xs">Importe aclarado después: {fmt(pr.monto)}</div>}

        {/* La hoja de Fito: si no cuadra la multiplicación, se dice y no se firma. */}
        {pr.tipo === "fertirriego" && pr.confiable === false && (
          <div className="text-xs" style={{ color: "var(--red)" }}>
            {pr.renglonMalo
              ? `${pr.renglonMalo.nombre}: ${pr.renglonMalo.dosis} × ${pr.renglonMalo.superficie} = ${pr.renglonMalo.totalQueDeberia}, y la hoja dice ${pr.renglonMalo.totalQueDice}. No entra hasta aclararlo.`
              : "La hoja no cuadra. No entra hasta aclararlo."}
          </div>
        )}
        {pr.monto != null && <div className="text-xs">Monto: {fmt(pr.monto)}</div>}
        {pr.deQue !== "archivo" && pr.fecha && diaDe(mensaje.cuando) && pr.fecha !== diaDe(mensaje.cuando) && <div className="text-xs">Fecha: {diaCompleto(pr.fecha)}</div>}
        {pr.deQue === "archivo" && <div className="text-xs">{pr.proveedor ? `De: ${pr.proveedor}. ` : ""}{pr.campos?.fecha ? `Fecha de la factura: ${fechaDicha(pr.campos.fecha)}. ` : ""}{(pr.renglones || []).map(x => x?.concepto).filter(Boolean).slice(0, 2).join(" · ")}</div>}
        {pr.deQue === "archivo" && pr.campos?.uuid && <div className="text-xs text-muted">Folio fiscal …{String(pr.campos.uuid).slice(-12)}. Sale del XML: los datos son exactos.</div>}
        {(pr.personas || []).length > 0 && <div className="text-xs">Gente: {pr.personas.map(x => x.nombre).join(", ")}</div>}
        {(pr.falta || []).length > 0 && (
          <div className="text-xs" style={{ color: "var(--gold)" }}>Falta: {pr.falta.join(", ")}.</div>
        )}
        {(pr.ambiguos || []).length > 0 && (
          <div className="text-xs" style={{ color: "var(--gold)" }}>
            {pr.ambiguos.map(a => `Dijo "${a.dijo}" y puede ser: ${a.candidatos.map(c => c.nombre).join(" o ")}.`).join(" ")}
          </div>
        )}
        {pr.avisoDuplicado && <div className="text-xs" style={{ color: "var(--gold)" }}>{pr.avisoDuplicado}</div>}

        {/* A quién le toca. Sin dueño no se manda: lo que le llega a todos no lo hace nadie. */}
        {d && (
          <div className="text-xs" style={{ marginTop: 4, color: d.sinAsignar && !d.esParaNadie ? "var(--gold)" : "var(--text-muted)" }}>
            {d.paraQuien ? `Le toca a ${d.paraQuien.nombre}.` : d.esParaNadie ? "No le toca a nadie en particular." : d.porque}
          </div>
        )}

        {!firma && pr.confiable !== false && (
          <div style={{ display: "flex", gap: 6, marginTop: 8 }}>
            <button className="btn btn-accent btn-sm" style={{ flex: 1 }} onClick={() => firmar(mensaje, pr, "confirmado")}>Sí, así fue</button>
            <button className="btn btn-outline btn-sm" style={{ flex: 1, color: "var(--red)", borderColor: "var(--red)" }} onClick={() => firmar(mensaje, pr, "rechazado")}>No</button>
          </div>
        )}
        {pr.sobre && <div className="text-xs text-muted chat-sobre" style={{ marginTop: 4 }}>{pr.momento === "ejecutado" ? "Lo ejecutado de" : "Va con"}: «{pr.sobre.frase}»{pr.sobre.dijo ? ` (${pr.sobre.dijo})` : ""}.{(pr.heredado || []).includes("parcela") ? " La parcela se tomó de ese mensaje." : ""}</div>}
        {pr.pagadoCon && <div className="text-xs">Se pagó: {String(pr.pagadoCon).replace(/_/g, " ")}</div>}
        {(pr.aclaraciones || []).map((a, k) => <div key={k} className="text-xs text-muted chat-aclaracion" style={{ marginTop: 3 }}>↳ {a.de?.nombre || "Alguien"}: «{a.texto}»{a.entendido ? ` — ${a.entendido}` : " — no se entendió"}</div>)}
        {!firma && typeof pr.i === "number" && (pr.falta || []).length > 0 && puedoEscribir && (
          <div className="chat-pregunta" style={{ marginTop: 6 }}>
            <div className="text-xs" style={{ fontWeight: 700 }}>AgroGestión pregunta: {preguntaDe(pr.falta[0])}</div>
            <div style={{ display: "flex", gap: 6, marginTop: 4 }}>
              <input className="inp" aria-label="Respuesta" placeholder="Contesta en corto…" value={resp[pr.id] || ""} onChange={e => setResp(x => ({ ...x, [pr.id]: e.target.value }))} onKeyDown={e => { if (e.key === "Enter") contestar(mensaje, pr); }} />
              <button className="btn btn-outline btn-sm" onClick={() => contestar(mensaje, pr)}>Contestar</button>
            </div>
          </div>
        )}
        {noSePudo?.id === pr.id && <div className="text-xs chat-nose" style={{ marginTop: 6, color: "var(--gold)" }}>{noSePudo.dice}</div>}
        {firma && <div className="text-xs text-muted" style={{ marginTop: 4 }}>Firmó {firma.quien}{firma.motivo ? ` — ${firma.motivo}` : ""}{pr.quedoEn ? ` · ${pr.quedoEn}` : ""}</div>}
        {firma && pr.avisoAlGuardar && <div className="text-xs text-muted">{pr.avisoAlGuardar}</div>}
      </div>
    );
  };

  // La tarjeta de lo dicho, tal como era en «Dile a la app»: qué entendió, de qué clase es, dónde queda, qué falta
  // y quién lo confirma. Guardar pasa por `firmar`: el mismo permiso, el mismo rastro y la misma evidencia.
  const DE_MAQUINAS = { maquinaria: enUso(data.maquinaria), rol: session.role };
  const pintarPropuestaDicha = ({ mensaje, pr, p }) => {
    const firma = pr.confirmacion;
    return (
      <div className="card msj-dicha" style={{ padding: 10, marginTop: 6, opacity: firma?.estado === "rechazado" ? .5 : 1 }}>
        <div className="flex-b">
          <div className="font-bold text-sm"><Ic e={ICONO_DICHO[p.tipo] || "📝"} /> {decirPropuesta(p, DE_MAQUINAS)}</div>
          {firma && <span className={`badge${firma.estado === "rechazado" ? "" : " badge-green"}`}>{firma.estado === "rechazado" ? "descartado" : "guardado"}</span>}
        </div>
        <div className="text-xs text-muted" style={{ margin: "4px 0", fontStyle: "italic" }}>«{p.frase}»</div>
        {pr.delGrupo && <div className="text-xs text-muted chat-sobre">{decirDelGrupo(pr.delGrupo)}</div>}
        <div className="text-xs text-muted">{NATURALEZAS[p.naturaleza]} · queda en {dondeQueda(p, DE_MAQUINAS)}</div>
        {p.datos.personas.length > 0 && <div className="text-xs">Gente: {p.datos.personas.map(x => x.nombre).join(", ")}</div>}
        {p.datos.parcelaNombre && <div className="text-xs">Parcela: {p.datos.parcelaNombre}</div>}
        {p.datos.horas != null && <div className="text-xs">Horas: {p.datos.horas}</div>}
        {p.datos.monto != null && <div className="text-xs">Monto: {fmt(p.datos.monto)}</div>}
        {p.tipo !== "avance" && p.datos.cantidad && <div className="text-xs">Cantidad: {p.datos.cantidad.valor} {p.datos.cantidad.unidad || ""}</div>}
        {p.tipo === "avance" && <div className="text-xs text-muted">Es sólo el avance: no le registra el día a nadie ni genera pago. No se calcula porcentaje.{p.datos.pendiente ? ` Pendiente: «${p.datos.pendiente.texto}»` : ""}</div>}
        {p.datos.paraQuien && <div className="text-xs">Se le manda a: {p.datos.paraQuien}</div>}
        {pr.pagadoCon && <div className="text-xs">Se pagó: {String(pr.pagadoCon).replace(/_/g, " ")}</div>}
        {p.aviso && <div className="text-xs" style={{ color: "var(--gold)", marginTop: 4 }}>{p.aviso}</div>}
        {p.aviso && p.pantalla && onIr && (PANTALLAS_DE[session?.role] || []).includes(p.pantalla) && (
          <button className="btn btn-outline btn-sm" style={{ marginTop: 6 }} onClick={() => onIr(p.pantalla, p.pantalla === "aplicaciones" ? { dicho: p.frase } : p.pantalla === "eldia" ? { tab: "cortes", fecha: p.datos.fecha } : p.pantalla === "riego" && p.datos.parcelaId ? { parcelaId: p.datos.parcelaId } : null)}>
            {p.pantalla === "aplicaciones" ? "Abrir Aplicaciones con esto ya puesto" : `Ir a ${FUNCIONES[p.pantalla]?.nombre || "su pantalla"}`}
          </button>
        )}
        {!firma && p.preguntas.length > 0 && (
          <div className="chat-pregunta" style={{ marginTop: 6 }}>
            <div className="text-xs" style={{ fontWeight: 700, color: "var(--gold)" }}>{p.preguntas[0]}</div>
            <div style={{ display: "flex", gap: 6, marginTop: 4 }}>
              <input className="inp" style={{ flex: 1, minWidth: 0 }} aria-label="Respuesta" placeholder="Contesta en corto…" value={resp[pr.id] || ""} onChange={e => setResp(x => ({ ...x, [pr.id]: e.target.value }))} onKeyDown={e => { if (e.key === "Enter") contestar(mensaje, pr); }} />
              <button className="btn btn-outline btn-sm" style={{ whiteSpace: "nowrap", width: "auto" }} onClick={() => contestar(mensaje, pr)}>Contestar</button>
            </div>
          </div>
        )}
        {(pr.aclaraciones || []).map((a, k) => <div key={k} className="text-xs text-muted chat-aclaracion" style={{ marginTop: 3 }}>↳ «{a.texto}»{a.entendido ? ` — ${a.entendido}` : " — no se entendió"}</div>)}
        {p.mismoDineroQue && <div className="text-xs" style={{ color: "var(--gold)", marginTop: 4 }}>Es el mismo dinero que otra parte de lo que dijiste: se registra una sola vez.</div>}
        {!firma && !p.permiso.puede && p.falta.length === 0 && <div className="text-xs" style={{ color: "var(--gold)", marginTop: 4 }}>{p.permiso.dice} Esta conversación sólo la ves tú: mándalo en una conversación donde esté esa persona para que le llegue.</div>}
        {!firma && !p.seguro && p.falta.length === 0 && !p.aviso && <div className="text-xs text-muted mt-2">{p.porque}</div>}
        {noSePudo?.id === pr.id && <div className="text-xs chat-nose" style={{ marginTop: 6, color: "var(--gold)" }}>{noSePudo.dice}</div>}
        {!firma && (
          <div style={{ display: "flex", gap: 6, marginTop: 8 }}>
            {p.lista && p.permiso.puede && <button className="btn btn-accent btn-sm" style={{ flex: 1 }} aria-label={`Guardar ${decirPropuesta(p, DE_MAQUINAS)}`} onClick={() => firmar(mensaje, pr, "confirmado")}>Sí, guardar{p.tipo === "nota" ? " en la bitácora" : ""}</button>}
            <button className="btn btn-outline btn-sm" aria-label={`Descartar ${decirPropuesta(p, DE_MAQUINAS)}`} onClick={() => firmar(mensaje, pr, "rechazado")}>Descartar</button>
          </div>
        )}
        {firma && <div className="text-xs text-muted" style={{ marginTop: 4 }}>{firma.estado === "rechazado" ? "Descartó" : "Confirmó"} {firma.quien}{firma.motivo ? ` — ${firma.motivo}` : ""}{pr.quedoEn ? ` · ${pr.quedoEn}` : ""}</div>}
        {firma && pr.avisoAlGuardar && <div className="text-xs text-muted">{pr.avisoAlGuardar}</div>}
      </div>
    );
  };

  const cerrarHoja = e => { if (e.target === e.currentTarget) { setHoja(null); setMenu(false); } };
  const hojaReglas = verReglas && (
    <div className="modal-overlay" onClick={e => { if (e.target === e.currentTarget) setVerReglas(false); }}>
      <div className="modal-sheet msj-reglas">
        <div className="card-title">Cómo funcionan estos mensajes</div>
        {REGLAS_DE_MENSAJES.map((r, i) => <div key={i} className="text-sm" style={{ padding: "5px 0", borderBottom: "1px solid var(--border)" }}>{r}</div>)}
        <div className="text-xs text-muted" style={{ marginTop: 8 }}>Estas reglas las hace cumplir la base de datos, no sólo la pantalla. El personal de campo todavía no tiene mensajería propia. Las fotos y documentos de una conversación sólo los pueden abrir sus participantes.</div>
        <button className="btn btn-accent" style={{ marginTop: 12 }} onClick={() => setVerReglas(false)}>Entendido</button>
      </div>
    </div>
  );
  const hojaAvisos = hoja === "avisos" && (() => { const ap = estadoDelAparato(); return (
    <div className="modal-overlay" onClick={cerrarHoja}>
      <div className="modal-sheet msj-avisos">
        <div className="card-title">Avisos en este teléfono: {avisos.activo ? "activados" : "apagados"}</div>
        {!avisos.activo && <div className="text-xs text-muted" style={{ marginBottom: 6 }}>Sin esto sólo te enteras de un mensaje al abrir AgroGestión.</div>}
        {ap.dice && <div className="text-xs" style={{ color: ap.puede ? "var(--muted)" : "var(--gold)", marginBottom: 6 }}>{ap.dice}</div>}
        {!session.cuenta && <div className="text-xs" style={{ color: "var(--gold)", marginBottom: 6 }}>Los avisos son por cuenta: entra con tu correo y contraseña para activarlos. Con PIN no se pueden dirigir a una persona.</div>}
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          {!avisos.activo
            ? <button className="btn btn-accent btn-sm" disabled={!ap.puede || !session.cuenta} onClick={async () => { const r = await activarAvisos(); setAvisos(a => ({ ...a, activo: r.ok || a.activo, dice: r.dice })); }}>Activar avisos</button>
            : <>
              <button className="btn btn-outline btn-sm" onClick={async () => { const r = await avisoDePrueba(); setAvisos(a => ({ ...a, dice: r.dice })); }}>Mandarme un aviso de prueba</button>
              <button className="btn btn-outline btn-sm" onClick={async () => { const r = await desactivarAvisos(); setAvisos(a => ({ ...a, activo: !r.ok, dice: r.dice || "" })); }}>Apagarlos aquí</button>
            </>}
        </div>
        {avisos.dice && <div className="text-xs" style={{ marginTop: 6 }}>{avisos.dice}</div>}
        <div className="text-xs text-muted" style={{ margin: "10px 0 4px" }}>Qué quiero que me avise (vale para todos mis aparatos). El aviso no enseña el texto del mensaje ni importes.</div>
        {CLASES_DE_AVISO.filter(c => !c.perfiles || c.perfiles.includes(session.role)).map(c => (
          <label key={c.clave} className="text-sm" style={{ display: "flex", gap: 8, padding: "5px 0" }}>
            <input type="checkbox" disabled={c.obligatorio} checked={c.obligatorio || avisos.prefs[c.clave] !== false} onChange={async e => { const prefs = { ...avisos.prefs, [c.clave]: e.target.checked }; setAvisos(a => ({ ...a, prefs })); await guardarPreferenciasDeAvisos(prefs); }} />
            <span>{c.nombre}{c.obligatorio ? " (siempre llega)" : ""}</span>
          </label>
        ))}
        <button className="btn btn-outline" style={{ marginTop: 12 }} onClick={() => setHoja(null)}>Cerrar</button>
      </div>
    </div>
  ); })();

  /* ── Una conversación abierta: pantalla completa de mensajería ── */
  if (conv) {
    const hoyF = today(), ay = new Date(`${hoyF}T12:00:00`); ay.setDate(ay.getDate() - 1); const ayerF = fechaLocal(ay);
    const nombreDia = f => (f === hoyF ? "Hoy" : f === ayerF ? "Ayer" : new Date(`${f}T12:00:00`).toLocaleDateString("es-MX", { weekday: "long", day: "numeric", month: "long", ...(f.slice(0, 4) !== hoyF.slice(0, 4) ? { year: "numeric" } : {}) }));
    const esGrupo = conv.clase !== "directa" && !conAsistente;
    const integrantes = conv.clase === "general" ? "Todos los que tienen mensajería" : conv.miembros.map(nombreDeMiembro).join(", ");
    const nuevos = corte?.conv === conv.id && corte.hasta ? mensajes.filter(m => m.de?.id !== yo.id && String(m.cuando || "") > corte.hasta) : [];
    const primerNuevo = nuevos.length ? nuevos.reduce((a, b) => (String(a.cuando) < String(b.cuando) ? a : b)).id : null;
    const hayAlgo = !!(texto.trim() || foto || audio || doc);
    const fino = typeof window !== "undefined" && window.matchMedia?.("(pointer:fine)").matches;
    const enviar = async () => { pegado.current = true; setAdjuntar(false); await mandar(); requestAnimationFrame(bajar); };
    const cancelarAudio = async () => { dictador.current?.detener(); if (grabadora.current) { try { await grabadora.current.detener(); } catch { /* nada que guardar */ } grabadora.current = null; } setOyendo(false); setAudio(null); };
    let anterior = null;
    return createPortal(
      <div className="app msj-pantalla" ref={pantallaRef}>
        <div className="msj-cabeza">
          <button className="msj-ico msj-atras" aria-label="Volver a las conversaciones" onClick={() => { setConvId(null); }}>‹</button>
          <div className={`msj-avatar chico${conAsistente ? " asistente" : esGrupo ? " grupo" : ""}`}>{conAsistente ? <Ic e="✨" /> : esGrupo ? <Ic e="👥" /> : String(conv.titulo || "?").trim().charAt(0).toUpperCase()}</div>
          <button className="msj-cabeza-medio" aria-label="Información de la conversación" onClick={() => setHoja("info")}>
            <h2>{conv.titulo}</h2>
            <div className="msj-cabeza-s">{conAsistente ? "Asistente del sistema · sólo tú ves esta conversación" : esGrupo ? integrantes : "Conversación directa"}</div>
          </button>
          {conAsistente && hayVoz() && <button className="msj-ico" aria-pressed={enVoz} aria-label={enVoz ? "Dejar de leer las respuestas en voz alta" : "Leer las respuestas en voz alta"} title={enVoz ? "Contesta en voz alta" : "Contesta sólo por escrito"}
            onClick={() => { const n = !enVoz; prenderVoz(LLAVES.voz, n); setEnVoz(n); if (n) decir("Listo. Te contesto en voz alta."); }}><Ic name={enVoz ? "bocina" : "bocinaNo"} /></button>}
          <button className="msj-ico" aria-label="Opciones" onClick={() => setMenu(true)}><Ic name="dots" /></button>
        </div>
        {pendientes.cuantos > 0 && <button className="msj-pend" onClick={() => setHoja("pendientes")}><span>{pendientes.cuantos} por confirmar en esta conversación</span><span>Ver ›</span></button>}

        <div className="msj-hilo" ref={hiloRef} onScroll={e => { const el = e.currentTarget, cerca = el.scrollHeight - el.scrollTop - el.clientHeight < 90; pegado.current = cerca; if (lejos === cerca) setLejos(!cerca); }}>
          <div ref={dentroRef}>
            {hilo.dias.length === 0 && !conAsistente && <div className="msj-dia" style={{ marginTop: 30 }}><span>Todavía no hay mensajes. Escribe el primero.</span></div>}
            {conAsistente && hilo.dias.length === 0 && (
              <div className="msj-bienvenida">
                <div className="msj-avatar asistente" style={{ margin: "0 auto 8px" }}><Ic e="✨" /></div>
                <b>AgroGestión, el asistente del sistema</b>
                <div>Dile lo que pasó, como se dice, escrito o con el micrófono. Puedes juntar varias cosas en un mismo mensaje:</div>
                <i>«Hoy en San Felipe 1 anduvieron Juan y Pedro regando ocho horas. También se compraron doscientos litros de diésel, tres mil ochocientos pesos. Y hace falta un filtro para el tractor 3.»</i>
                <div>Lo entiende, lo separa y te lo deja listo. <b>Nada se guarda hasta que tú lo confirmas</b>, y sólo lo que a tu perfil le toca confirmar.</div>
                <div>También le puedes <b>preguntar</b>: <i>«¿Cuándo aplicamos en San Felipe 1 y con qué?»</i>, <i>«¿Qué pendientes quedaron?»</i>. Contesta con lo que ya está registrado y de lo que tu perfil puede ver; si no hay nada, lo dice.</div>
                <div className="text-xs text-muted">No es una persona y no participa en los grupos. {capacidad.porque}</div>
              </div>
            )}
            {hilo.dias.map(dia => (
              <div key={dia.fecha}>
                <div className="msj-dia"><span>{nombreDia(dia.fecha)}</span></div>
                {dia.mensajes.map(m => {
                  const mio = m.de?.id === yo.id && !m.delAsistente, quien = m.delAsistente ? "AgroGestión" : (m.deQuien || m.de?.nombre || "alguien");
                  const junto = anterior && anterior.dia === dia.fecha && anterior.quien === (m.delAsistente ? "*" : m.de?.id) && m.id !== primerNuevo; anterior = { dia: dia.fecha, quien: m.delAsistente ? "*" : m.de?.id };
                  // Lo que va con otra frase del mismo mensaje («fueron 1000 litros» con su compra) no se enseña aparte: no hay nada que firmar.
                  const props = (m.propuestas || []).filter(p => p.parteDe == null), plan = conAsistente ? planDe(m) : null;
                  // Con AgroGestión lo que falta confirmar va a la vista (a eso se viene); entre personas va plegado.
                  const estaAbierta = pr => (abiertas[pr.id] ?? (conAsistente && !pr.confirmacion));
                  const conAlgoAbierto = props.some(estaAbierta);
                  return (
                    <React.Fragment key={m.id}>
                      {m.id === primerNuevo && <div className="msj-corte"><span>{nuevos.length === 1 ? "1 mensaje nuevo" : `${nuevos.length} mensajes nuevos`}</span></div>}
                      <div className={`msj-renglon${mio ? " mio" : ""}${junto ? " junto" : ""}`}>
                        <div className={`msj-burbuja${mio ? " mio" : ""}${m.delAsistente ? " asistente" : ""}${conAlgoAbierto ? " ancha" : ""}`}>
                          {!mio && !junto && (esGrupo || m.delAsistente) && <div className="msj-quien">{quien}</div>}
                          {m.aclaraA && <div className="msj-cita">{m.aclaraA.dijo ? `${m.aclaraA.dijo}: ` : ""}«{m.aclaraA.frase}»</div>}
                          {m.foto?.dataUrl && <Foto src={m.foto.dataUrl} alt="Foto del mensaje" className="msj-img" onClick={() => setVerFoto(m.foto.dataUrl)} />}
                          {m.foto?.dataUrl && !m.foto.lectura && !m.foto.renglones && puedoEscribir && (
                            <button className="msj-prop-chip" disabled={leyendo === m.id} title="Usa una lectura pagada del mes. Sólo propone: nada se guarda sin confirmar." onClick={() => leerFotoDe(m)}>
                              <Ic e="✨" /><span>{leyendo === m.id ? "Leyendo…" : "Leer este papel con IA (lectura pagada)"}</span>
                            </button>)}
                          {m.foto?.dataUrl && !m.foto.lectura && !m.foto.renglones && puedoEscribir && leyendo !== m.id && (
                            <button className="msj-prop-chip" title="Usa una lectura pagada del mes. Cada mensaje de la captura sólo propone: nada se guarda sin confirmar." onClick={() => leerFotoDe(m, "economico", "conversacion")}>
                              <Ic e="💬" /><span>Es captura de un chat: leer sus mensajes</span>
                            </button>)}
                          {lectDice?.id === m.id && <div className="msj-nota chat-lectura">{lectDice.dice}</div>}
                          {m.documento && <button className="msj-doc" onClick={() => abrirDoc(m.documento)}><Ic e="📄" style={{ fontSize: 22 }} /><b>{m.documento.nombre || "Documento"}</b><span className="text-xs text-muted">Abrir</span></button>}
                          {m.audio?.dataUrl && <audio className="msj-audio" controls preload="metadata" src={m.audio.dataUrl} />}
                          {m.texto && <div className="msj-texto">{m.texto}</div>}
                          {m.delAsistente && m.consulta?.irA && onIr && (PANTALLAS_DE[session?.role] || []).includes(m.consulta.irA) && (
                            <button className="btn btn-outline btn-sm" style={{ marginTop: 6 }} onClick={() => onIr(m.consulta.irA)}>Verlo en {FUNCIONES[m.consulta.irA]?.nombre || "su pantalla"}</button>)}
                          {m.aclaraA && m.seEntendio && <div className="msj-nota">{m.seEntendio}</div>}
                          {m.relacion && m.relacion.clase !== "aclaracion" && <div className="msj-nota chat-relacion">{m.relacion.dice}</div>}
                          {m.porIdentificar && !esPlatica(m) && <div className="msj-nota">Guardado tal cual; AgroGestión no encontró qué registrar de esto.</div>}
                          {conAsistente && mio && !m.esPregunta && !props.length && !m.aclaraA && (m.texto || m.audio) && (m.enBitacora
                            ? <div className="msj-nota">Guardado en la bitácora, tal cual.</div>
                            : <button className="msj-prop-chip" onClick={() => aLaBitacora(m)}><Ic e="📝" /><span>Dejar tal cual en la bitácora</span></button>)}
                          {conAsistente && mio && !m.esPregunta && (!props.length || (plan?.propuestas?.length > 0 && plan.propuestas.every(x => x.tipoEntendido === "nota" && !x.seguro) && !props.some(x => x.confirmacion))) && !m.aclaraA && m.texto && !m.enBitacora && (iaDe[m.id]?.pedida
                            ? <div className="msj-nota" role="status" aria-label="Lo que dijo la IA">{iaDe[m.id].dice}</div>
                            : <button className="msj-prop-chip" disabled={!!iaDe[m.id]?.pasando} onClick={() => entenderConIA(m)}><Ic e="✨" /><span>{iaDe[m.id]?.pasando ? "Preguntándole a la IA…" : "Pedirle a la IA que lo entienda"}</span></button>)}
                          {props.map(pr => { const firma = pr.confirmacion, abierta = !!estaAbierta(pr), dicha = plan && typeof pr.i === "number" ? plan.propuestas.find(x => x.i === pr.i) : null,
                            // De qué es y si le falta algo lo dice la propuesta ya revisada: «nos depositaron 20 mil pesos» decía «gasto» arriba y «no es un gasto» abajo (25 dic).
                            que = dicha || pr, falta = (que.falta || []).length > 0; return (
                            <React.Fragment key={pr.id}>
                              <button className={`msj-prop-chip${firma ? (firma.estado === "rechazado" ? "" : " listo") : " espera"}`} aria-expanded={abierta} onClick={() => { pegado.current = false; setAbiertas(a => ({ ...a, [pr.id]: !abierta })); }}>
                                <Ic e={(dicha ? ICONO_DICHO[que.tipo] : ICONO_CHAT[pr.tipo]) || "📝"} /><span>{que.tipo === "prestamo" ? "préstamo" : que.tipo} · {firma ? (conAsistente ? (firma.estado === "rechazado" ? "descartado" : "guardado") : firma.estado) : falta ? "falta un dato" : "por confirmar"}</span>{abierta ? "▴" : "▾"}
                              </button>
                              {!abierta && !firma && falta && typeof pr.i === "number" && <div className="msj-pregunta">AgroGestión pregunta: {preguntaDe(que.falta[0])}</div>}
                              {!abierta && noSePudo?.id === pr.id && <div className="msj-nota chat-nose" style={{ color: "var(--gold)" }}>{noSePudo.dice}</div>}
                              {abierta && (dicha ? pintarPropuestaDicha({ mensaje: m, pr, p: dicha }) : pintarPropuesta({ mensaje: m, pr }))}
                            </React.Fragment>
                          ); })}
                          <div className="msj-pie">
                            <span>{m.cuando ? horaCorta(m.cuando) : ""}</span>
                            {mio && envio.fallidas.has(m.id) && <span title="No se pudo subir; se reintenta desde Sincronización" style={{ color: "var(--red)" }}>no subió</span>}
                            {mio && !envio.fallidas.has(m.id) && envio.porSubir.has(m.id) && <span title="Guardado en este teléfono; sube cuando haya señal"><Ic name="clock" /> por subir</span>}
                            {mio && !conAsistente && !m.delAsistente && hayPalomitas() && !envio.fallidas.has(m.id) && !envio.porSubir.has(m.id) && (() => {
                              const e = estadoDeMensaje(m, { lecturas: lecturas.filter(l => l.conversacion === convId), conversacion: conv, yo });
                              return <button className={`msj-palomitas${e.enColor ? " leido" : ""}`} aria-label={`${e.dice}. Tocar para ver quién`} title={e.dice} onClick={() => setDetalleDe(d => (d === m.id ? null : m.id))}>
                                <span aria-hidden="true">{e.palomitas === 2 ? "✓✓" : "✓"}</span>{e.deGrupo && e.dice !== "Enviado" && e.dice !== "Leído" && e.dice !== "Recibido" ? <span>{e.dice}</span> : null}
                              </button>;
                            })()}
                          </div>
                          {mio && detalleDe === m.id && (() => { const e = estadoDeMensaje(m, { lecturas: lecturas.filter(l => l.conversacion === convId), conversacion: conv, yo }); const fila = (t, l) => l.length ? <div><b>{t}:</b> {l.join(", ")}</div> : null; return (
                            <div className="msj-nota msj-quien" role="status" aria-label="Quién lo recibió y quién lo leyó">
                              {fila("Lo leyó", e.leyeron)}{fila("Lo recibió y no lo ha abierto", e.recibieron)}{fila("No le ha llegado", e.faltan)}
                              {!e.leyeron.length && !e.recibieron.length && !e.faltan.length && <div>Enviado. Todavía nadie lo ha recibido.</div>}
                              {!e.seSabeElTotal && <div className="text-muted">En esta conversación entra un puesto completo: sólo se cuenta a quien ya la abrió alguna vez.</div>}
                              <div className="text-muted">«Recibido» es que su app ya lo bajó; «leído», que abrió la conversación.</div>
                            </div>); })()}
                        </div>
                      </div>
                    </React.Fragment>
                  );
                })}
              </div>
            ))}
            {hilo.sinHora.length > 0 && <div className="msj-dia"><span>{hilo.sinHora.length}{enPlural(" mensaje(s) sin hora legible: no se [pudo|pudieron] acomodar en ningún día.", hilo.sinHora.length)}</span></div>}
          </div>
        </div>
        {lejos && <button className="msj-abajo" aria-label="Ir a lo más reciente" onClick={() => { pegado.current = true; bajar(); setLejos(false); }}><Ic e="⬇" /></button>}

        {puedoEscribir ? (
          <div className="msj-barra">
            <input ref={fileRef} type="file" aria-label="Adjuntar foto" accept="image/*" style={{ display: "none" }} onChange={tomarFoto} />
            <input ref={camRef} type="file" aria-label="Tomar foto" accept="image/*" capture="environment" style={{ display: "none" }} onChange={e => { tomarFoto(e); if (camRef.current) camRef.current.value = ""; }} />
            <input ref={docRef} type="file" aria-label="Adjuntar documento" accept=".pdf,.xlsx,.xls,.csv,.xml,.docx,.txt" style={{ display: "none" }} onChange={tomarDoc} />
            {adjuntar && (
              <div className="msj-adj">
                <button onClick={() => { setAdjuntar(false); fileRef.current?.click(); }}><Ic e="📷" />Foto o imagen</button>
                <button onClick={() => { setAdjuntar(false); docRef.current?.click(); }}><Ic e="📄" />Documento</button>
              </div>
            )}
            {foto && <div className="msj-prev"><Foto src={foto.dataUrl} alt="" /><span className="msj-prev-n">{foto.nombre || "Foto"}</span><button className="msj-ico" aria-label="Quitar la foto" onClick={() => setFoto(null)}>×</button></div>}
            {doc && <div className="msj-prev"><Ic e="📄" style={{ fontSize: 22 }} /><span className="msj-prev-n">{doc.nombre}</span><button className="msj-ico" aria-label="Quitar el documento" onClick={() => setDoc(null)}>×</button></div>}
            {audio && <div className="msj-prev"><audio className="msj-audio" style={{ flex: 1, width: "auto" }} controls src={audio.dataUrl} /><button className="msj-ico" aria-label="Quitar el audio" onClick={() => setAudio(null)}>×</button></div>}
            {audio && puedePasarATexto() && <div className="msj-prev" style={{ flexWrap: "wrap", gap: 6 }}>
              <button className="btn btn-outline btn-sm" style={{ width: "auto" }} disabled={!!voz.pasando} onClick={aTexto}>{voz.pasando ? "Pasando a texto…" : "Pasar el audio a texto"}</button>
              {voz.dice && <span className="text-xs text-muted" role="status" style={{ flex: 1, minWidth: 160 }}>{voz.dice}</span>}
            </div>}
            {oyendo ? (
              <div className="msj-barra-fila">
                <button className="msj-ico" aria-label="Cancelar la grabación" onClick={cancelarAudio}><Ic e="🗑" /></button>
                <div className="msj-grabando"><i />Grabando {Math.floor(segundos / 60)}:{String(segundos % 60).padStart(2, "0")}</div>
                <button className="msj-ico rojo" aria-label="Terminar de grabar" onClick={hablar}><Ic name="stop" /></button>
              </div>
            ) : (
              <div className="msj-barra-fila">
                <button className="msj-ico" aria-label="Adjuntar" aria-expanded={adjuntar} onClick={() => setAdjuntar(a => !a)}><Ic name="clip" /></button>
                <textarea ref={cajaRef} className="msj-caja" rows={1} value={texto} placeholder={conAsistente ? "Dile a AgroGestión lo que pasó" : "Mensaje"} aria-label="Mensaje"
                          onChange={e => setTexto(e.target.value)} onFocus={() => { setAdjuntar(false); if (pegado.current) setTimeout(bajar, 250); }}
                          onKeyDown={e => { if (fino && e.key === "Enter" && !e.shiftKey) { e.preventDefault(); if (hayAlgo && !mandando) enviar(); } }} />
                {!texto.trim() && <button className="msj-ico" aria-label="Cámara" onClick={() => camRef.current?.click()}><Ic e="📷" /></button>}
                {hayAlgo
                  ? <button className="msj-ico fuerte" aria-label="Mandar" disabled={mandando} onClick={enviar}>{mandando ? <Ic e="⏳" /> : <Ic name="send" />}</button>
                  : <button className="msj-ico fuerte" aria-label="Grabar audio" disabled={!capacidad.grabar && !capacidad.dictado} onClick={hablar}><Ic name="mic" /></button>}
              </div>
            )}
          </div>
        ) : <div className="msj-solo">{conv.porConsulta ? "La abriste por consulta excepcional: sólo lectura, y quedó anotado." : "En esta conversación sólo puedes leer."}</div>}

        {menu && (
          <div className="modal-overlay" onClick={cerrarHoja}>
            <div className="modal-sheet msj-menu">
              <button className="msj-opcion" onClick={() => { setMenu(false); setHoja("pendientes"); }}><Ic e="📝" />Por confirmar ({pendientes.cuantos})</button>
              <button className="msj-opcion" onClick={() => { setMenu(false); setHoja("hoy"); }}><Ic e="📅" />Lo de hoy en esta conversación</button>
              <button className="msj-opcion" onClick={() => { setMenu(false); setHoja("info"); }}><Ic e="👥" />Integrantes e información</button>
              <button className="msj-opcion" onClick={() => { setMenu(false); setHoja("avisos"); }}><Ic name="bellAlert" />Avisos de este teléfono</button>
              <button className="msj-opcion" onClick={() => { setMenu(false); setVerReglas(true); }}><Ic e="ℹ" />Reglas de los mensajes</button>
            </div>
          </div>
        )}
        {hoja === "info" && (
          <div className="modal-overlay" onClick={cerrarHoja}>
            <div className="modal-sheet msj-info">
              <div className="card-title">{conv.titulo}</div>
              <div className="text-xs text-muted" style={{ marginBottom: 8 }}>{conAsistente ? "Asistente del sistema" : conv.clase === "general" ? "Conversación general del rancho" : conv.clase === "directa" ? "Conversación directa" : "Grupo de trabajo"}</div>
              {conAsistente ? <div className="text-sm">Aquí le hablas directo a AgroGestión: dile lo que pasó y lo deja listo para que lo confirmes. No es una persona, no participa en los grupos y <b>esta conversación sólo la ves tú</b>; ni la administración la puede abrir. Lo que confirmes sí queda en los registros de siempre, con de qué mensaje salió.</div> : conv.clase === "general" ? <div className="text-sm">Participan todos los que tienen mensajería.</div> : conv.miembros.map((mb, k) => <div key={k} className="text-sm" style={{ padding: "6px 0", borderBottom: "1px solid var(--border)" }}>{nombreDeMiembro(mb)}</div>)}
              <div className="text-xs text-muted msj-aviso" style={{ marginTop: 10 }}>Conversación institucional de Agroselectos: {conAsistente ? "Nada se registra solo: cada cosa espera tu confirmación, y lo que no le toca confirmar a tu perfil no se guarda desde aquí." : "AgroGestión la lee para proponer registros, y nada se registra solo. Para pedirle algo directamente, empieza el mensaje con «Agro,», o escríbele en su conversación."}{conv.porConsulta ? " La abriste por consulta excepcional: sólo lectura, y quedó anotado." : ""}</div>
              <button className="btn btn-outline" style={{ marginTop: 12 }} onClick={() => setHoja(null)}>Cerrar</button>
            </div>
          </div>
        )}
        {hoja === "pendientes" && (
          <div className="modal-overlay" onClick={cerrarHoja}>
            <div className="modal-sheet msj-pendientes">
              <div className="card-title">Por confirmar</div>
              <div className="text-sm" style={{ marginBottom: 8 }}>{pendientes.dice}</div>
              {pendientes.filas.map((f, k) => <div key={f.mensajeId || k} className="card" style={{ padding: 12, borderLeft: f.apura ? "3px solid var(--gold)" : undefined }}><div className="text-sm">{f.dice}</div></div>)}
              {pendientes.sinHora.length > 0 && <div className="text-xs text-muted mt-2">{pendientes.sinHora.length} sin hora: no se puede decir cuánto llevan esperando.</div>}
              <div className="text-xs text-muted" style={{ marginTop: 8 }}>Para confirmar una, toca su etiqueta dentro del mensaje.</div>
              <button className="btn btn-outline" style={{ marginTop: 12 }} onClick={() => setHoja(null)}>Cerrar</button>
            </div>
          </div>
        )}
        {hoja === "hoy" && (
          <div className="modal-overlay" onClick={cerrarHoja}>
            <div className="modal-sheet msj-hoy">
              <div className="card-title">Lo de hoy</div>
              <div className="text-sm">{resumen.dice}</div>
              {resumen.gastado != null && <div className="text-sm mt-2">Se gastó {fmt(resumen.gastado)}.</div>}
              {resumen.gastosSinMonto > 0 && <div className="text-xs" style={{ color: "var(--gold)", marginTop: 4 }}>{resumen.gastosSinMonto}{enPlural(" gasto(s) confirmado(s) sin monto: ese total va corto.", resumen.gastosSinMonto)}</div>}
              {resumen.colgados.length > 0 && <><div className="card-title" style={{ marginTop: 12 }}>Colgados</div>{resumen.colgados.map(c => <div key={c.id} className="text-xs" style={{ padding: "3px 0" }}>{c.resumen || c.frase}</div>)}</>}
              {resumen.posiblesDuplicados.length > 0 && <><div className="card-title" style={{ marginTop: 12 }}>Puede que estén dos veces</div>{resumen.posiblesDuplicados.map((d, i) => <div key={i} className="text-xs" style={{ padding: "3px 0" }}>{d.dice}</div>)}</>}
              <button className="btn btn-outline" style={{ marginTop: 12 }} onClick={() => setHoja(null)}>Cerrar</button>
            </div>
          </div>
        )}
        {hojaAvisos}
        {hojaReglas}
        {verFoto && <div className="msj-visor" onClick={() => setVerFoto(null)}><Foto src={verFoto} alt="Foto del mensaje" /><button aria-label="Cerrar la foto" onClick={() => setVerFoto(null)}>×</button></div>}
      </div>, document.body);
  }

  return (
    <div>
      <div className="top-bar">
        <button className="btn-ghost" onClick={onClose}>‹</button>
        <h2 style={{ flex: 1 }}>Mensajes</h2>
        <button className="msj-ico" aria-label="Opciones" onClick={() => setMenu(true)}><Ic name="dots" /></button>
      </div>
      {menu && (
        <div className="modal-overlay" onClick={cerrarHoja}>
          <div className="modal-sheet msj-menu">
            <button className="msj-opcion" onClick={() => { setMenu(false); setHoja("avisos"); }}><Ic name="bellAlert" />Avisos de este teléfono: {avisos.activo ? "activados" : "apagados"}</button>
            <button className="msj-opcion" onClick={() => { setMenu(false); setVerReglas(true); }}><Ic e="ℹ" />Reglas de los mensajes</button>
          </div>
        </div>
      )}
      {hoja === "nuevaConv" && (
        <div className="modal-overlay" onClick={cerrarHoja}>
          <div className="modal-sheet msj-menu">
            <button className="msj-opcion" onClick={() => { setHoja(null); setNueva({ clase: "directa", nombre: "", miembros: {} }); }}><Ic e="👤" />Hablar con alguien</button>
            <button className="msj-opcion" onClick={() => { setHoja(null); setNueva({ clase: "grupo", nombre: "", miembros: {} }); }}><Ic e="👥" />Nuevo grupo</button>
          </div>
        </div>
      )}
      {hojaAvisos}
      {hojaReglas}

      {!conv && !nueva && (
        <div className="tabs-row">
          {[["conversaciones", `Conversaciones${convs.reduce((n, c) => n + c.sinLeer, 0) ? ` (${convs.reduce((n, c) => n + c.sinLeer, 0)})` : ""}`], ["memoria", "Memoria"], ["consulta", "Consultas"]].map(([v, lb]) => (
            <button key={v} className={`tab-pill${vista === v ? " active" : ""}`} onClick={() => { setVista(v); setRastro(null); }}>{lb}</button>
          ))}
        </div>
      )}

      {!conv && !nueva && vista === "memoria" && (
        <div className="section-pad msj-memoria">
          <div className="text-xs text-muted" style={{ marginBottom: 8 }}>Lo que AgroGestión ha entendido de las conversaciones de trabajo y de lo ya registrado. De cada cosa se puede preguntar de dónde salió.</div>
          <input className="inp" aria-label="Buscar en la memoria" placeholder="Buscar: maleza, clavos, un nombre…" value={filtro.texto} onChange={e => setFiltro(f => ({ ...f, texto: e.target.value }))} style={{ marginBottom: 6 }} />
          <div style={{ display: "flex", gap: 6, marginBottom: 8 }}>
            <select className="inp" aria-label="Parcela" value={filtro.parcelaId} onChange={e => setFiltro(f => ({ ...f, parcelaId: e.target.value }))}>
              <option value="">Todas las parcelas</option>
              {enUso(data.parcelas).map(p => <option key={p.id} value={p.id}>{p.nombre}</option>)}
            </select>
            <select className="inp" aria-label="Tema" value={filtro.tema} onChange={e => setFiltro(f => ({ ...f, tema: e.target.value }))}>
              <option value="">Todos los temas</option>
              {temasDe(hallazgos).map(t => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>
          {encontrados.length === 0 && <div className="text-xs text-muted">No hay nada con eso todavía.</div>}
          {encontrados.slice(0, 60).map(h => { const r = rastro === h.id ? deDondeSalio(h) : null; const ev = evidencia[h.id]; return (
            <div key={h.id} className="card msj-hallazgo" style={{ padding: 12 }}>
              <div className="flex-b"><div className="text-sm font-bold">{h.tema}</div><span className={`badge${h.estado === "registrado" ? " badge-green" : h.estado === "interpretado" ? " badge-gold" : ""}`}>{h.estado}</span></div>
              <div className="text-sm" style={{ margin: "4px 0" }}>{h.interpretado.que}</div>
              <div className="text-xs text-muted">{h.dicho[0].quien || "Alguien"}{h.cuando ? ` · ${diaCorto(h.cuando)}` : ""}{h.parcelaId ? ` · ${(data.parcelas || []).find(p => p.id === h.parcelaId)?.nombre || ""}` : ""}</div>
              <button className="btn btn-outline btn-sm mt-2" onClick={() => setRastro(rastro === h.id ? null : h.id)}>{rastro === h.id ? "Cerrar" : "¿De dónde salió?"}</button>
              {r && (
                <div className="msj-rastro" style={{ marginTop: 8 }}>
                  <div className="text-xs" style={{ fontWeight: 800 }}>1 · Lo que se dijo</div>
                  {r.dicho.map((d, k) => <div key={k} className="text-xs" style={{ padding: "2px 0" }}>{d.linea}{d.adjuntos?.length ? ` [${d.adjuntos.join(", ")}]` : ""}{!d.disponible ? " — es la frase que quedó en el registro; el mensaje completo es evidencia." : ""}</div>)}
                  <div className="text-xs" style={{ fontWeight: 800, marginTop: 6 }}>2 · Lo que AgroGestión interpretó</div>
                  {r.interpretado.map((x, k) => <div key={k} className="text-xs" style={{ padding: "2px 0" }}>{x}</div>)}
                  <div className="text-xs" style={{ fontWeight: 800, marginTop: 6 }}>3 · Lo que una persona confirmó</div>
                  <div className="text-xs">{r.confirmado}</div>
                  <div className="text-xs" style={{ fontWeight: 800, marginTop: 6 }}>4 · Lo que quedó registrado</div>
                  <div className="text-xs">{r.registrado}</div>
                  {r.evidenciaFuera.length > 0 && !ev && (otorgados.includes(PERMISO_EVIDENCIA)
                    ? <button className="btn btn-outline btn-sm mt-2" onClick={() => traerEvidencia(h, r.evidenciaFuera)}>Ver los mensajes de evidencia (queda anotado)</button>
                    : <div className="text-xs text-muted mt-2">Los mensajes completos son de una conversación en la que no participas. Verlos pide el permiso de evidencia.</div>)}
                  {ev?.dice && <div className="text-xs" style={{ color: "var(--gold)", marginTop: 4 }}>{ev.dice}</div>}
                  {ev?.mensajes && (ev.mensajes.length === 0 ? <div className="text-xs text-muted mt-2">No hay evidencia que puedas ver de esto.</div> : ev.mensajes.map(m => <div key={m.id} className="text-xs" style={{ padding: "3px 0" }}>📌 {m.de?.nombre || m.deQuien}: «{m.texto}»</div>))}
                </div>
              )}
            </div>
          ); })}<YMas n={encontrados.length} de={60} />
        </div>
      )}

      {!conv && !nueva && vista === "consulta" && (
        <div className="section-pad msj-consulta">
          <div className="card" style={{ padding: 12 }}>
            <div className="card-title">Consulta excepcional de una conversación</div>
            <div className="text-xs text-muted" style={{ marginBottom: 8 }}>Para abrir una conversación en la que no participas hace falta el permiso de supervisión otorgado a tu cuenta, decir el motivo, y dura 24 horas en sólo lectura. Queda anotado y todos pueden verlo aquí abajo.</div>
            {!otorgados.includes(PERMISO_SUPERVISION) ? <div className="text-xs" style={{ color: "var(--gold)" }}>Tu cuenta no tiene ese permiso. Ser administrador no lo da: lo otorga un superadministrador en Arranque → Cuentas, y queda registrado quién lo dio.</div> : <>
              <select className="inp" aria-label="Conversación a consultar" value={pide.conversacion} onChange={e => setPide(x => ({ ...x, conversacion: e.target.value, dice: "" }))} style={{ marginBottom: 6 }}>
                <option value="">Escoge la conversación…</option>
                {ajenas.map(c => <option key={c.id} value={c.id}>{c.clase === "directa" ? c.miembros.map(nombreDeMiembro).join(" y ") : c.nombre}</option>)}
              </select>
              <input className="inp" aria-label="Motivo de la consulta" placeholder="Motivo (obligatorio, lo verán los demás)" value={pide.motivo} onChange={e => setPide(x => ({ ...x, motivo: e.target.value, dice: "" }))} style={{ marginBottom: 6 }} />
              <button className="btn btn-accent btn-sm" onClick={abrirConsulta}>Abrir por 24 horas</button>
            </>}
            {pide.dice && <div className="text-xs" style={{ color: "var(--gold)", marginTop: 6 }}>{pide.dice}</div>}
          </div>
          <div className="card" style={{ padding: 12 }}>
            <div className="card-title">Consultas que se han hecho</div>
            {consultas.length === 0 && <div className="text-xs text-muted">Nadie ha abierto una conversación ajena.</div>}
            {consultas.map((c, k) => { const cv = todasLasConversaciones(data.eventos || []).find(x => x.id === c.conversacion); const quien = cuentas.find(x => x.id === c.usuario); return (
              <div key={k} className="text-xs" style={{ padding: "5px 0", borderBottom: "1px solid var(--border)" }}>{quien?.nombre || "Una cuenta"} abrió «{cv ? (cv.clase === "directa" ? cv.miembros.map(nombreDeMiembro).join(" y ") : cv.nombre) : c.conversacion}» el {diaCorto(c.desde)}. Motivo: {c.motivo}</div>
            ); })}
          </div>
        </div>
      )}

      {!conv && !nueva && vista === "conversaciones" && (
        <div className="section-pad msj-lista" style={{ paddingBottom: 90 }}>
          {!avisos.activo && <button className="msj-pend" style={{ borderRadius: 10, border: "1px solid var(--border)", marginBottom: 6 }} onClick={() => setHoja("avisos")}><span>Activa los avisos para enterarte de los mensajes sin abrir AgroGestión</span><span>›</span></button>}
          {convs.map(c => { const ult = c.ultimo, deHoy = ult?.cuando && fechaLocal(new Date(ult.cuando)) === today(); return (
            <button key={c.id} className={`msj-fila msj-conv${esConAsistente(c) ? " msj-conv-asistente" : ""}`} onClick={() => { setConvId(c.id); }}>
              <div className={`msj-avatar${esConAsistente(c) ? " asistente" : c.clase === "directa" ? "" : " grupo"}`}>{esConAsistente(c) ? <Ic e="✨" /> : c.clase === "directa" ? String(c.titulo || "?").trim().charAt(0).toUpperCase() : <Ic e="👥" />}</div>
              <div className="msj-fila-medio">
                <div className="msj-fila-t">{c.titulo}{esConAsistente(c) && <span className="msj-sello">Asistente</span>}</div>
                <div className="msj-fila-s">{esConAsistente(c) ? (ult ? ult.texto : "Dile lo que pasó y lo deja listo para confirmar") : ult ? `${ult.de && c.clase !== "directa" ? `${String(ult.de).split(" ")[0]}: ` : ""}${ult.texto}` : c.clase === "general" ? "Todos los que tienen mensajería" : c.clase === "directa" ? "Sin mensajes todavía" : c.miembros.map(nombreDeMiembro).join(", ")}</div>
                {(c.porConfirmar > 0 || c.porConsulta) && <div className="msj-fila-s" style={{ color: "var(--gold)", fontSize: 12 }}>{c.porConfirmar > 0 ? `${c.porConfirmar} por confirmar` : ""}{c.porConsulta ? `${c.porConfirmar > 0 ? " · " : ""}consulta excepcional (sólo lectura)` : ""}</div>}
              </div>
              <div className="msj-fila-der">
                <span>{ult?.cuando ? (deHoy ? horaCorta(ult.cuando) : new Date(ult.cuando).toLocaleDateString("es-MX", { day: "numeric", month: "short" })) : ""}</span>
                {c.sinLeer > 0 && <span className="msj-nuevos" aria-label={`${c.sinLeer} sin leer`}>{c.sinLeer}</span>}
              </div>
            </button>
          ); })}
          <div className="text-xs text-muted" style={{ marginTop: 12, textAlign: "center" }}>Mensajes de trabajo de Agroselectos. AgroGestión los lee para proponer registros; nada se registra solo.</div>
          {!ROLES_QUE_ABREN.includes(yo.rol) && <div className="text-xs text-muted" style={{ marginTop: 8, textAlign: "center" }}>Tu perfil participa en las conversaciones donde lo incluyan; abrir una nueva lo hace un administrador, un encargado o el agrónomo.</div>}
          {ROLES_QUE_ABREN.includes(yo.rol) && <button className="msj-fab" aria-label="Nueva conversación" onClick={() => setHoja("nuevaConv")}><Ic name="plus" /></button>}
        </div>
      )}

      {!conv && nueva && (
        <div className="section-pad msj-nueva">
          <div className="card" style={{ padding: 12 }}>
            <div className="card-title">{nueva.clase === "directa" ? "Hablar con alguien" : "Nuevo grupo de trabajo"}</div>
            {nueva.clase === "grupo" && <input className="inp" aria-label="Nombre del grupo" placeholder="Nombre del grupo (Riego, Almacén, Compras…)" value={nueva.nombre} onChange={e => setNueva(x => ({ ...x, nombre: e.target.value }))} style={{ marginBottom: 8 }} />}
            {[...(nueva.clase === "grupo" ? ROLES_CON_MENSAJES.map(rol => ({ tipo: "rol", rol, nombre: `Todos los de ${NOMBRE_DE_GRUPO[rol]}` })) : []), ...contactos].map(m => {
              const k = m.tipo === "rol" ? `rol:${m.rol}` : `p:${m.id}`, puesto = !!nueva.miembros[k];
              return (
                <label key={k} className="text-sm" style={{ display: "flex", gap: 8, padding: "6px 0", borderBottom: "1px solid var(--border)" }}>
                  <input type={nueva.clase === "directa" ? "radio" : "checkbox"} name="msj-miembro" checked={puesto} onChange={() => setNueva(x => { const mm = nueva.clase === "directa" ? {} : { ...x.miembros }; if (puesto) delete mm[k]; else mm[k] = m; return { ...x, miembros: mm, dice: "" }; })} />
                  <span>{m.nombre}{m.tipo === "persona" ? ` · ${NOMBRE_DE_GRUPO[m.rol] || m.rol}` : ""}</span>
                </label>
              );
            })}
            {contactos.length === 0 && <div className="text-xs text-muted" style={{ padding: "6px 0" }}>Todavía no hay a quién escogerle por nombre: aparecen los encargados y agrónomos del catálogo y quien ya haya escrito. Mientras, se puede hacer un grupo por puesto.</div>}
            {nueva.dice && <div className="text-xs" style={{ color: "var(--gold)", marginTop: 6 }}>{nueva.dice}</div>}
            <div style={{ display: "flex", gap: 6, marginTop: 10 }}>
              <button className="btn btn-outline btn-sm" style={{ flex: 1 }} onClick={() => setNueva(null)}>Cancelar</button>
              <button className="btn btn-accent btn-sm" style={{ flex: 1 }} onClick={abrirNueva}>Abrir</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ════════════ HABLARLE A LA APP ════════════ */
/* Gera anda en la troca entre parcelas, con las manos llenas de tierra. Si la
   app le exige un formulario de ocho campos, la respuesta no es que capture
   mejor: es que no capture.

   Aquí dice a viva voz lo que pasó, como se dice de verdad, y de un mismo
   audio salen los movimientos distintos que mencionó. La app ENTIENDE y
   PROPONE; nada se guarda sin que él diga que sí. Registrar la nómina de tres
   personas porque se creyó oír un nombre hace más daño que no entender nada.

   Y el audio se guarda SIEMPRE, se haya entendido o no — la misma idea que la
   foto borrosa del ticket. */

const ICONO_DICHO = { actividad: "👷", gasto: "💵", prestamo: "💵", necesidad: "🛒", incidencia: "⚠️", cosecha: "🌾", nota: "📝", avance: "✅" };

export default ChatDelRancho;

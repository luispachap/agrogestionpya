import { avisar, preguntar, pedirTexto } from "./avisar.js";
import { unico, conAutor, conNacimiento, conservarNacimiento, esIdentificadorOcupado } from "./calculos.js";
import { porExplicar } from "./porExplicar.js";
import { useState, useEffect, useCallback, useRef, useMemo, useLayoutEffect } from "react";
// Una operación, múltiples consecuencias: el evento se captura una vez.
import { sinRepetir, juntarEventos, exigirValidacion } from "./eventos.js";
import { abrirAlmacenDeEventos, borrarAlmacenDeEventos } from "./almacenEventos.js";
// El checador: credenciales, marcas de entrada y salida, y la jornada que sale de ellas.
import { quienEsPorPin } from "./checador.js";
// El almacén por movimientos: entregar no es gastar. Y lo que cuesta cada vehículo.
import { movimientoDeSiempre, instanteDe, fijarCosto, paraGuardarArticulo } from "./movimientos.js";
import { paraEmpezar } from "./arranque.js";
import { preguntasDe, cuantasFaltan } from "./preguntas.js";
// Encontrar las cosas: grupos, lo de cada perfil, lo anclado y lo que más se usa.
import { puertaDe, abreEn } from "./puerta.js";
import { conRegistrar, TARJETAS, estaQuitada, tarjetasPorVolver, PANTALLAS_DE, FUNCIONES, prefsDe, conPrefs, barraDe, necesitaMenu, anotarUso, mezclarPrefs, sellarAcomodo, mismoAcomodo } from "./menu.js";
import { supabase, supabaseListo, ESPACIO, LLAVES, DIRECCION_AL_ABRIR, cuentaGuardadaEnElAparato } from "./supabase";
// Quién entra y qué sesión guardada se puede creer (puro y probado).
import { sesionRestaurable, planDeRecarga, sesionDeCuenta, regresoDelCorreo, cuentaRecordada, debeCerrarse } from "./acceso.js";
import { puedeMeterPaquetes, CUENTAS_CON_PAQUETES, PAGINA_DE_PAQUETES } from "./acceso.js";
import { puedeVerComo, sesionDeVista, textoDeVista } from "./vista.js";
import { leerChatDesde, leerTodo, guardarRegistro, borrarRegistro, leerConsumo, hayCuentaLigada, leerPreferencias, guardarPreferencias, leerEventosDesde, horaDelServidor, cuandoSelle, misPermisos } from "./dataApi";
import { desfaseDe, selloDeReloj, estadoDelReloj, horaDeVerdad } from "./reloj.js";
import { conSusCampos } from "./campos.js";
// Pagos al personal: ausencias, lo que corresponde, lo entregado, lo pendiente y los recibos.
import { paraGuardarPrestamo } from "./pagos.js";
import { puedeChecarConGps } from "./gps.js";
import MapaAgricola from "./Mapa.jsx";
// El estado de cuenta del banco: se valida solo antes de entrar.
// Varios RFC, una sola empresa: el eje del sistema.
// El lector de PDF se carga aparte (pesa ~1 MB): sólo lo baja quien abre un PDF.
import { cargarXlsx } from "./excelLoader.js";
// La siembra, medida mientras pasa. El rancho es MÁS AGRÍCOLA que ganadero.
// Las hojas de fertirriego de Fito: la tabla que se valida sola.
// El día: el clima de copiloto, el reparto de tareas y lo que se va a acabar.
import { destinoDe as destinoDeAviso } from "./avisos.js";
import { conLimite, desactivarAvisos } from "./avisosRed.js";
import { idConAsistente, ROLES_CON_MENSAJES, carpetaDe } from "./mensajeria.js";
import { marcarLoMio } from "./lecturasRed.js";
import { queLlego } from "./compartir.js";
import { conQuienes, CLASES as CLASES_CON_QUIENES } from "./ejecucion.js";
// El recorrido del dron: fotos fechadas y ubicadas. NO es fotogrametría.
// El chat del rancho: lo que mandan Fito y Gera, ya clasificado.
// Hablarle a la app: entender lo dicho, y oírlo.
import { Ic, aplicarTemaGuardado } from "./icons.jsx";
// Cálculos puros (dinero, fechas, cancelación). Viven aparte para poder
// probarlos sin abrir la app: ver src/calculos.test.js y "npm test".
import { fmt, sumarDinero, fechaLocal, sumarDias, saldoCredito, estaCancelado, marcarCancelado, anotarCambioDeSueldo, sellarSueldoDelDia, sueldoDeAlta, conSueldoSemanal } from "./calculos";
import { cambiosConEl, motivoPorLaOtra, reactivado } from "./deudas.js";
import { enFila } from "./enFila.js";
import { libretaDeCamino } from "./camino.js";
// Las fotos y los PDF viven fuera de los registros (teléfono + almacén privado).
import { sacarArchivos, estadoDeConsumo, sha256Hex } from "./archivos.js";
import { abrirAlmacen, almacenListo, guardarEnTelefono, subirArchivosPendientes, archivosSinSubir } from "./almacenArchivos.js";
import { CSS } from "./estilos.js";
import { marcarEspacio } from "./espacio.js";
import { registrarFallo, mandarFallos, vigilarFallos, contextoDeFallos } from "./fallosRed.js";
import { esFallaDeRed, CADA_CUANTO_REINTENTAR_MS, tocaBajar, tocaBajarMensajes, mensajesQueFaltan, mezclarConNube, planDeSubida, puedeLigarTelefono, vinculoDe, abrePantallasSola } from "./sincroniza.js";
import { escucharInstalacion } from "./instalar.js";
import { BarraDeLaApp, resultadoDe, costoDe, flujoDe, INITIAL, today, lsGet, lsSet, useLS, TABLAS_NUBE, atrasInterno, recienCapturadas, quienDe, ponerPermisos, MenuCtx, TutorialDePantalla, AvisosDeLaApp, DialogosDeLaApp } from "./piezas.jsx";
import { perezosa, precargar, bajarTodas } from "./perezosa.jsx";
// Las partes de la app (22 dic: App.jsx se partió; cada una vive en su archivo).
import { genAlertas } from "./alertas.js";
import { normalizeData } from "./normalizar.js";
import { usePantallaAncha, FranjaDeVista, MenuLateral, VerComoOtroPerfil, QueRegistrar, MenuTodo } from "./partes/menu.jsx";
import { AvisoVersionNueva, DeshacerReciente, ErrorBoundary, FlotanteDeMensajes } from "./partes/avisosDeLaApp.jsx";
import { LoginScreen } from "./partes/entrada.jsx";
import { AvisoEntregas, AvisoCompras, AvisoSalarioMinimo, Recordatorios, AvisoGastoIA, AdminHome, EncargadoHome, AgronomoHome, DuenoHome, FinanzasHome } from "./partes/inicios.jsx";
import { AprobacionExternos, Checador, Credenciales } from "./partes/checar.jsx";
import { ResumenSemanal, ComoVamos, ProyeccionSemanal } from "./partes/comoVamos.jsx";
import { TrabHistorial, TrabCompras, TrabReporte, TrabReg, CuadrillaReg, CuadHistorial, ExternoReg, ExternoHistorial } from "./partes/campo.jsx";

// Las pantallas que se bajan hasta que se abren. Cada una vive en src/pantallas/ con lo que sólo ella usa.
const CorridaAjo = perezosa("CorridaAjo", () => import("./pantallas/CorridaAjo.jsx"), ["corrida"]);
const NominaSemanal = perezosa("NominaSemanal", () => import("./pantallas/NominaSemanal.jsx"), ["nomina"]);
const ElDia = perezosa("ElDia", () => import("./pantallas/ElDia.jsx"), ["eldia"]);
const ChatDelRancho = perezosa("ChatDelRancho", () => import("./pantallas/ChatDelRancho.jsx"), ["chat"]);
const BuzonPapeles = perezosa("BuzonPapeles", () => import("./pantallas/BuzonPapeles.jsx"), ["papeles"]);
const AdminReportes = perezosa("AdminReportes", () => import("./pantallas/AdminReportes.jsx"), ["reportes"]);
const ImportarDocumentos = perezosa("ImportarDocumentos", () => import("./pantallas/ImportarDocumentos.jsx"), ["importar"]);
const SolicitudesCompra = perezosa("SolicitudesCompra", () => import("./pantallas/SolicitudesCompra.jsx"), ["solicitudes"]);
const RegistroActividadAdmin = perezosa("RegistroActividadAdmin", () => import("./pantallas/RegistroActividadAdmin.jsx"), ["registrar-actividad"]);
const Estibas = perezosa("Estibas", () => import("./pantallas/Estibas.jsx"), ["estibas"]);
const AdminContabilidad = perezosa("AdminContabilidad", () => import("./pantallas/AdminContabilidad.jsx"), ["contabilidad"]);
const RegistroMasivo = perezosa("RegistroMasivo", () => import("./pantallas/RegistroMasivo.jsx"), ["registro-masivo"]);
const EstadoDeCuenta = perezosa("EstadoDeCuenta", () => import("./pantallas/EstadoDeCuenta.jsx"), ["banco"]);
const EmbarqueAjo = perezosa("EmbarqueAjo", () => import("./pantallas/EmbarqueAjo.jsx"), ["embarque"]);
const RecorridoDron = perezosa("RecorridoDron", () => import("./pantallas/RecorridoDron.jsx"), ["dron"]);
const CalendarioCultivos = perezosa("CalendarioCultivos", () => import("./pantallas/CalendarioCultivos.jsx"), ["calendario"]);
const EntregasAlmacen = perezosa("EntregasAlmacen", () => import("./pantallas/EntregasAlmacen.jsx"), ["entregas"]);
const AdminProveedores = perezosa("AdminProveedores", () => import("./pantallas/AdminProveedores.jsx"), ["proveedores"]);
const ArranqueLimpio = perezosa("ArranqueLimpio", () => import("./pantallas/ArranqueLimpio.jsx"), ["arranque"]);
const AdminParcelas = perezosa("AdminParcelas", () => import("./pantallas/AdminParcelas.jsx"), ["parcelas"]);
const HojaDeFito = perezosa("HojaDeFito", () => import("./pantallas/HojaDeFito.jsx"), ["fito"]);
const CajaBodega = perezosa("CajaBodega", () => import("./pantallas/CajaBodega.jsx"), ["caja-bodega"]);
const Visitas = perezosa("Visitas", () => import("./pantallas/Visitas.jsx"), ["visitas"]);
const Riego = perezosa("Riego", () => import("./pantallas/Riego.jsx"), ["riego"]);
const Nutricion = perezosa("Nutricion", () => import("./pantallas/Nutricion.jsx"), ["nutricion"]);
const SalidasBascula = perezosa("SalidasBascula", () => import("./pantallas/SalidasBascula.jsx"), ["salidas"]);
const Maquinas = perezosa("Maquinas", () => import("./pantallas/Maquinas.jsx"), ["maquinas"]);
const GestionAplicaciones = perezosa("GestionAplicaciones", () => import("./pantallas/GestionAplicaciones.jsx"), ["aplicaciones"]);
const PanelParcelas = perezosa("PanelParcelas", () => import("./pantallas/PanelParcelas.jsx"), ["panel-parcelas"]);
const GestionCosechas = perezosa("GestionCosechas", () => import("./pantallas/GestionCosechas.jsx"), ["cosechas"]);
const AgronomoIndicaciones = perezosa("AgronomoIndicaciones", () => import("./pantallas/AgronomoIndicaciones.jsx"), ["indicaciones"]);
const AdminEquipo = perezosa("AdminEquipo", () => import("./pantallas/AdminEquipo.jsx"), ["equipo"]);
const Organizacion = perezosa("Organizacion", () => import("./pantallas/Organizacion.jsx"), ["organizacion"]);
const Ganado = perezosa("Ganado", () => import("./pantallas/Ganado.jsx"), ["ganado"]);
const ManoDeObra = perezosa("ManoDeObra", () => import("./pantallas/ManoDeObra.jsx"), ["mano-obra"]);
const EncargadoPersonal = perezosa("EncargadoPersonal", () => import("./pantallas/EncargadoPersonal.jsx"), ["personal"]);
const AdminInventario = perezosa("AdminInventario", () => import("./pantallas/AdminInventario.jsx"), ["inventario"]);
const AdminMovimientos = perezosa("AdminMovimientos", () => import("./pantallas/AdminMovimientos.jsx"), ["movimientos"]);
const SubirCatalogos = perezosa("SubirCatalogos", () => import("./pantallas/SubirCatalogos.jsx"), ["subir-nube"]);
const PaseLista = perezosa("PaseLista", () => import("./pantallas/PaseLista.jsx"), ["asistencia","pase-lista"]);
const CuadrillasDelDia = perezosa("CuadrillasDelDia", () => import("./pantallas/CuadrillasDelDia.jsx"), ["cuadrillas-dia"]);
const SociosYBolsas = perezosa("SociosYBolsas", () => import("./pantallas/SociosYBolsas.jsx"), ["socios"]);
const CuentaSocios = perezosa("CuentaSocios", () => import("./pantallas/CuentaSocios.jsx"), ["cuenta-socios"]);
const PuntoDeVenta = perezosa("PuntoDeVenta", () => import("./pantallas/PuntoDeVenta.jsx"), ["pos"]);
const EncargadoCaja = perezosa("EncargadoCaja", () => import("./pantallas/EncargadoCaja.jsx"), ["caja"]);
const RespaldoDatos = perezosa("RespaldoDatos", () => import("./pantallas/RespaldoDatos.jsx"), ["respaldo"]);
const EncargadoTareas = perezosa("EncargadoTareas", () => import("./pantallas/EncargadoTareas.jsx"), ["tareas"]);
const Reparto = perezosa("Reparto", () => import("./pantallas/Reparto.jsx"), ["reparto"]);
const GestionVariedades = perezosa("GestionVariedades", () => import("./pantallas/GestionVariedades.jsx"), ["variedades"]);
const Consignaciones = perezosa("Consignaciones", () => import("./pantallas/Consignaciones.jsx"), ["consignaciones"]);
const InventarioTerminado = perezosa("InventarioTerminado", () => import("./pantallas/InventarioTerminado.jsx"), ["terminados"]);
const GestionDeudas = perezosa("GestionDeudas", () => import("./pantallas/GestionDeudas.jsx"), ["deudas"]);
const AlDia = perezosa("AlDia", () => import("./pantallas/AlDia.jsx"), ["aldia"]);
const Jornadas = perezosa("Jornadas", () => import("./pantallas/Jornadas.jsx"), ["jornadas"]);
const GestionCiclos = perezosa("GestionCiclos", () => import("./pantallas/GestionCiclos.jsx"), ["ciclos"]);
const PanelOperacion = perezosa("PanelOperacion", () => import("./pantallas/PanelOperacion.jsx"), ["operacion"]);
const ExportarContPAQi = perezosa("ExportarContPAQi", () => import("./pantallas/ExportarContPAQi.jsx"), ["contpaqi"]);
const AlmacenVales = perezosa("AlmacenVales", () => import("./pantallas/AlmacenVales.jsx"), ["vales"]);
const Bitacora = perezosa("Bitacora", () => import("./pantallas/Bitacora.jsx"), ["bitacora"]);
const ReporteVariedades = perezosa("ReporteVariedades", () => import("./pantallas/ReporteVariedades.jsx"), ["reporte-variedades"]);
const ReporteComercializacion = perezosa("ReporteComercializacion", () => import("./pantallas/ReporteComercializacion.jsx"), ["comercializacion"]);
const RendimientoParcelas = perezosa("RendimientoParcelas", () => import("./pantallas/RendimientoParcelas.jsx"), ["rendimiento-parcelas"]);
const PanelSeguridad = perezosa("PanelSeguridad", () => import("./pantallas/PanelSeguridad.jsx"), ["seguridad"]);
// Lo que Claude le da a Luis para meter: sólo la abre su cuenta (`puedeMeterPaquetes`). La cuenta de prueba de los recorridos
// existe nada más al desarrollar: la versión que se publica no la trae.
const LoDeClaude = perezosa("LoDeClaude", () => import("./pantallas/LoDeClaude.jsx"), [PAGINA_DE_PAQUETES]);
const CUENTAS_DE_PAQUETES = import.meta.env.DEV ? [...CUENTAS_CON_PAQUETES, "7af3e925b2e2bcd1ffc40b8c2e30b22df190a4f5a322a77dde68c70e833f101e"] : CUENTAS_CON_PAQUETES;
const AgronomoCompras = perezosa("AgronomoCompras", () => import("./pantallas/AgronomoCompras.jsx"), ["compras-insumos"]);

// Aplicar el tema guardado (oscuro/claro) antes del primer render.
aplicarTemaGuardado();
vigilarFallos();   // lo que nadie atrape queda anotado (src/fallos.js)
escucharInstalacion();   // el aviso de «se puede instalar» llega una vez, antes de pintar (src/instalar.js)
// Todo campo de número abre el teclado de números (en iPhone, sin esto sale el de letras con números arriba), y al
// tocarlo queda seleccionado lo que traía: escribir encima lo reemplaza, no hay que borrar primero.
if (typeof document !== "undefined") document.addEventListener("focusin", (e) => {
  const el = e.target;
  if (!el || el.tagName !== "INPUT" || el.type !== "number") return;
  if (!el.getAttribute("inputmode")) el.setAttribute("inputmode", "decimal");
  // Sólo si sigue como estaba al tocarlo: si la persona ya empezó a escribir (teléfono lento), seleccionar aquí le
  // comía los primeros números («37600» quedaba en «7600»).
  const alTocar = el.value;
  if (alTocar === "") return;
  setTimeout(() => { try { if (document.activeElement === el && el.value === alTocar) el.select(); } catch { /* hay navegadores que no dejan seleccionar un número */ } }, 0);
});

// El cajón del teléfono, con los EVENTOS aparte. Todo lo demás sigue en el
// cajón de siempre; los eventos (que crecen sin tope) viven en el almacén
// grande y se guardan uno por uno. Mientras no terminan de cargar, `listos` es
// falso: el checador espera, para no decidir "entrada o salida" con media lista.
function useCajon(llaves, init) {
  const [v, sv] = useState(() => { const stored = lsGet(llaves.datos); return stored === undefined ? init : stored; });
  const [listos, setListos] = useState(false);
  const almacen = useRef(null);            // null = todavía no / no hay: se guarda en el cajón de siempre
  const guardados = useRef(new Map());     // id → el objeto ya guardado (para guardar sólo lo que cambió)
  useEffect(() => {
    let vivo = true;
    (async () => {
      const a = await abrirAlmacenDeEventos(llaves.eventos);
      let lista = [];
      if (a) { try { lista = await a.leer(); } catch { lista = []; } }
      if (!vivo) return;
      almacen.current = a;
      for (const e of lista) guardados.current.set(e.id, e);
      // Lo que hubiera quedado en el cajón viejo se muda aquí (y se guarda en el siguiente paso).
      sv(d => ({ ...d, eventos: sinRepetir([...lista, ...(Array.isArray(d.eventos) ? d.eventos : [])]) }));
      setListos(true);
    })();
    return () => { vivo = false; };
  }, [llaves.eventos]);
  useEffect(() => {
    if (!listos || !almacen.current) { lsSet(llaves.datos, v); return; }
    const nuevos = (v.eventos || []).filter(e => e?.id && guardados.current.get(e.id) !== e);
    lsSet(llaves.datos, { ...v, eventos: [] });
    if (nuevos.length === 0) return;
    almacen.current.guardar(nuevos).then(() => { for (const e of nuevos) guardados.current.set(e.id, e); })
      .catch(() => { try { window.__agroGuardadoFallo = true; window.dispatchEvent(new Event("agro-guardado-fallo")); } catch { /* sin window */ } });
  }, [llaves.datos, v, listos]);
  return [v, sv, { listos, almacen }];
}

function useOffline() {
  const [online, setOnline] = useState(typeof navigator !== "undefined" ? navigator.onLine : true);
  // Cola de operaciones pendientes de enviar a Supabase. Cada item:
  //   { id, operacion: "add"|"upd"|"del"|"rescate"|"unir", sec, payload, queuedAt, intentos }
  const [pending, setPending] = useLS(LLAVES.cola, []);
  // Operaciones que fallaron muchas veces. NO se borran: se apartan aquí para
  // no atascar la cola, pero quedan disponibles para reintentar manualmente.
  // Así NUNCA se pierde un dato en silencio.
  const [fallidas, setFallidas] = useLS(LLAVES.fallidas, []);
  const [justSynced, setJustSynced] = useState(false);
  // La última pasada de la cola no pudo subir todo: la franja dice que se está reintentando, no «Sincronizando…» sin fin.
  const [reintentando, setReintentando] = useState(false);
  const [sinCuenta, setSinCuenta] = useState(false);
  const procesandoRef = useRef(false);
  const pendingRef = useRef(pending);
  pendingRef.current = pending;
  const MAX_INTENTOS = 5; // tras 5 fallos seguidos, se aparta a "fallidas" (no se borra)

  useEffect(() => {
    const up = () => setOnline(true), dn = () => setOnline(false);
    window.addEventListener("online", up);
    window.addEventListener("offline", dn);
    return () => { window.removeEventListener("online", up); window.removeEventListener("offline", dn); };
  }, []);

  // Agregar una operación a la cola de pendientes.
  const queue = useCallback((operacion, sec, payload) => {
    setPending(p => [...p, {
      id: `q${unico()}${Math.floor(Math.random() * 1000)}`,
      operacion, sec, payload, queuedAt: Date.now(), intentos: 0,
    }]);
  }, [setPending]);

  // ¿Ese registro ya tiene algo esperando? Lo suyo de después se forma detrás (src/enFila.js).
  const hayEnCola = useCallback((sec, id) => (pendingRef.current || []).some(op => op.sec === sec && (op.operacion === "del" ? op.payload : op.payload?.id) === id), []);

  // Procesar la cola: intenta enviar cada operación pendiente a Supabase.
  // - Las que se envían con éxito se quitan.
  // - Las que fallan suman un intento; tras MAX_INTENTOS se APARTAN a "fallidas"
  //   (no se borran) para que la cola no se atasque, pero sin perder nada.
  // Usa un ref como candado para no reentrar (evita disparos dobles de React).
  const procesarCola = useCallback(async () => {
    if (!supabaseListo || !online || procesandoRef.current) return;
    // Sin una cuenta ligada la base rechaza todo: intentar sólo quemaba los
    // cinco intentos y apartaba el registro. Mejor esperar a que haya cuenta.
    const conCuenta = await hayCuentaLigada();
    setSinCuenta(!conCuenta);
    if (!conCuenta) return;
    // La cola se lee de un espejo, no "espiando" dentro de setPending: eso
    // sólo funcionaba por casualidad y dejó de leer en cuanto hubo otra
    // actualización pendiente (la cola parecía vacía y nada subía).
    const actuales = pendingRef.current || [];
    if (actuales.length === 0) return;

    procesandoRef.current = true;
    const exitosas = new Set();
    const nuevosIntentos = new Map(); // id -> intentos nuevos
    const aApartar = [];             // operaciones que superaron el máximo
    let sinRespuesta = false;
    for (const op of actuales) {
      try {
        if (op.operacion === "del") await borrarRegistro(op.sec, op.payload);
        // Sale tarde: si mientras alguien dijo algo más nuevo de ese registro, no se le encima lo de aquí (`rescate`, subir.js).
        else await guardarRegistro(op.sec, op.payload, { rescate: true });
        exitosas.add(op.id);
      } catch (e) {
        // Sin respuesta (mala señal) no es un rechazo: no gasta intentos y se reintenta sola más tarde.
        if (esFallaDeRed(e)) { console.warn(`Cola: sin respuesta al subir ${op.sec}; se reintenta sola.`); sinRespuesta = true; break; }
        // La base encontró OTRO registro con ese identificador y no lo sobrescribió: reintentar no cambia nada. Se aparta ya, y se dice.
        if (esIdentificadorOcupado(e)) { aApartar.push({ ...op, intentos: (op.intentos || 0) + 1, ultimoError: e.message, ocupado: true }); registrarFallo("ocupado", e, `${op.sec} · ${op.operacion}`); continue; }
        const intentos = (op.intentos || 0) + 1;
        nuevosIntentos.set(op.id, intentos);
        if (intentos >= MAX_INTENTOS) { aApartar.push({ ...op, intentos, ultimoError: e?.message || "desconocido" }); registrarFallo("base", e, `${op.sec} · ${op.operacion}`); }
        console.warn(`Cola: falló ${op.operacion} en ${op.sec} (intento ${intentos}):`, e?.message);
      }
    }
    const idsApartados = new Set(aApartar.map(o => o.id));
    // Quitar de pending: las exitosas y las apartadas. A las demás, subir contador.
    setPending(p => p
      .filter(op => !exitosas.has(op.id) && !idsApartados.has(op.id))
      .map(op => nuevosIntentos.has(op.id) ? { ...op, intentos: nuevosIntentos.get(op.id) } : op)
    );
    // Guardar las apartadas (sin perderlas)
    if (aApartar.length > 0) { setFallidas(f => [...f, ...aApartar]); mandarFallos(); }
    setReintentando(sinRespuesta || nuevosIntentos.size > aApartar.filter(o => !o.ocupado).length);
    if (exitosas.size > 0) {
      setJustSynced(true);
      setTimeout(() => setJustSynced(false), 4000);
    }
    procesandoRef.current = false;
  }, [online, setPending, setFallidas]);

  // Reintentar las operaciones apartadas: las regresa a la cola con contador en cero.
  const reintentarFallidas = useCallback(() => {
    setFallidas(f => {
      if (f.length > 0) {
        setPending(p => [...p, ...f.map(op => ({ ...op, intentos: 0 }))]);
      }
      return [];
    });
  }, [setFallidas, setPending]);

  // Cuando vuelve la conexión y hay pendientes, procesar la cola; y mientras quede algo, reintentar cada medio minuto.
  // Antes sólo se reintentaba al cambiar la señal o al capturar algo más: con señal mala (el teléfono cree que tiene
  // y las subidas fallan) lo capturado se quedaba en el teléfono sin volver a intentarse.
  useEffect(() => {
    if (online && pending.length > 0) {
      const t = setTimeout(() => { procesarCola(); }, 1500);
      const cada = setInterval(() => { procesarCola(); }, CADA_CUANTO_REINTENTAR_MS);
      return () => { clearTimeout(t); clearInterval(cada); };
    }
  }, [online, pending.length, procesarCola]);

  const soltarOcupadas = useCallback((llaves) => setFallidas(f => f.filter(op => !(op.ocupado && llaves.has(op.sec + "/" + op.payload?.id)))), [setFallidas]);
  return { online, pending, fallidas, queue, hayEnCola, justSynced, reintentando, procesarCola, reintentarFallidas, sinCuenta, soltarOcupadas };
}

function TronarAProposito() { throw new Error("pantalla de prueba que truena"); }

function AppInner() {
  const [rawData, setData, cajonEventos] = useCajon(LLAVES, INITIAL);
  const eventosListos = cajonEventos.listos;
  // normalizeData incluye el cálculo de mano de obra (recorre todas las actividades),
  // así que lo memorizamos: solo se recalcula cuando rawData cambia, no en cada render.
  const data = useMemo(() => normalizeData(rawData), [rawData]);
  const [sesionReal, setSessionRaw] = useState(null);
  // Ver la app como otro perfil (sólo superadministrador; `vista.js`). Vive mientras la app está abierta: no se guarda.
  const [vista, setVista] = useState(null);
  const session = vista && sesionReal && vista.vista?.de?.id === sesionReal.id ? vista : sesionReal;
  // Restaurar sesión guardada al abrir la app. SEGURIDAD: los roles que ven
  // dinero (admin, finanzas, dueño) solo se restauran si Supabase confirma una
  // cuenta REAL activa — así nadie puede falsificar su rol editando el
  // localStorage. Los demás (trabajadores, cuadrillas) sí persisten directo,
  // porque no acceden a información sensible y se busca su comodidad en campo.
  useEffect(() => {
    try {
      const guardada = localStorage.getItem(LLAVES.sesion);
      if (!guardada) return;
      // sesionRestaurable NUNCA devuelve un rol de dirección (esos se reconstruyen
      // abajo, preguntándole su perfil al servidor) y sólo devuelve un rol de campo
      // si esa persona existe en el catálogo.
      const s = sesionRestaurable(JSON.parse(guardada), normalizeData(lsGet(LLAVES.datos)));
      if (s) setSessionRaw(s);
      // La de una cuenta no se cree desde aquí, pero se conserva: sin señal dice con qué perfil entró la última vez
      // (`cuentaRecordada`; sólo vale si el aparato conserva la sesión de ESA cuenta).
      // Una que no es de la cuenta cuya sesión conserva este aparato (escrita a mano, o de otra cuenta) se borra como siempre.
      else if (!cuentaRecordada(JSON.parse(guardada), cuentaGuardadaEnElAparato())) localStorage.removeItem(LLAVES.sesion);
    } catch { /* ignorar */ }
  }, []);
  // setSession persiste la sesión; al cerrar (null) la borra.
  const setSession = useCallback((s) => {
    setVista(null);
    setSessionRaw(s);
    try {
      if (s) localStorage.setItem(LLAVES.sesion, JSON.stringify(s));
      else localStorage.removeItem(LLAVES.sesion);
    } catch { /* ignorar */ }
  }, []);
  const [page, setPageRaw] = useState("home");
  // Abierta por pos.agroselectos.com: quien puede abrir el punto de venta empieza ahí (src/puerta.js).
  const puerta = useMemo(() => puertaDe(typeof location !== "undefined" ? location.hostname : ""), []);
  const yaAbrioPuerta = useRef(false);
  useEffect(() => {
    if (!puerta) return;
    document.title = "Punto de venta · Agroselectos";
    const l = document.querySelector('link[rel="manifest"]'); if (l) l.setAttribute("href", "/manifest-pos.json");
  }, [puerta]);
  const [navParam, setNavParam] = useState(null);
  const { online, pending, fallidas, queue, hayEnCola, justSynced, reintentando, reintentarFallidas, procesarCola, sinCuenta, soltarOcupadas } = useOffline();
  // El cajón de fotos del teléfono se abre antes que nada.
  useEffect(() => { abrirAlmacen(); }, []);
  // ¿Este teléfono quedó ligado a la cuenta de un encargado para que su gente capture?
  const [vinculo, setVinculo] = useLS(LLAVES.campo, null);
  // El medidor del plan gratuito: base, fotos e IA.
  const [consumo, setConsumo] = useState(null);
  const [sinSubir, setSinSubir] = useState({ cuantos: 0, bytes: 0, noSuben: 0 });
  const [guardadoFallo, setGuardadoFallo] = useState(() => typeof window !== "undefined" && !!window.__agroGuardadoFallo);
  useEffect(() => {
    const f = () => setGuardadoFallo(true);
    window.addEventListener("agro-guardado-fallo", f);
    return () => window.removeEventListener("agro-guardado-fallo", f);
  }, []);

  // Persiste la versión normalizada una sola vez si hizo falta migrar.
  useEffect(() => {
    // (El inventario se guarda SIN lo que le suman los movimientos al enseñarlo: si no, se contaría dos veces.)
    if (JSON.stringify(rawData) !== JSON.stringify(data)) setData({ ...data, inventario: (data.inventario || []).map(a => paraGuardarArticulo(a)), prestamos: (data.prestamos || []).filter(p => !p._deEventos).map(paraGuardarPrestamo) });
  }, []);

  // Restaurar sesión real de Supabase si hay una guardada (recargas, regresar al día siguiente).
  // SIN SEÑAL no se le puede preguntar su perfil al servidor: si este aparato conserva la sesión de la cuenta, entra con
  // el perfil de la última vez (`cuentaRecordada`) y se le vuelve a preguntar al servidor en cuanto hay señal.
  const sesionRealRef = useRef(null); sesionRealRef.current = sesionReal;
  const porComprobar = useRef(false);
  useEffect(() => {
    if (!supabaseListo) return;
    let activo = true, ocupado = false, otra = false;
    const pon = (s) => { if (JSON.stringify(sesionRealRef.current) !== JSON.stringify(s)) setSession(s); };
    const deMemoria = () => {
      const s = cuentaRecordada(lsGet(LLAVES.sesion), cuentaGuardadaEnElAparato());
      porComprobar.current = !!s;
      if (s && activo && !sesionRealRef.current && abrePantallasSola(lsGet(LLAVES.campo))) setSession(s);
    };
    const comprobar = async (alAbrir) => {
      if (ocupado) { otra = true; return; } ocupado = true;      // volvió la señal a media pregunta: se pregunta otra vez al acabar
      try {
        // Quien viene del correo de «Olvidé mi contraseña» NO entra con ese enlace: primero pone su contraseña nueva.
        if (regresoDelCorreo(DIRECCION_AL_ABRIR).recuperar) return;
        const { data: { session: ses } } = await supabase.auth.getSession();
        if (!activo) return;
        if (!ses) {
          // Caducada y sin internet para renovarla: el aparato la conserva. Si el servidor la rechazó, ya no está.
          if (cuentaGuardadaEnElAparato()) { if (alAbrir) deMemoria(); return; }
          if (porComprobar.current) { porComprobar.current = false; if (sesionRealRef.current?.cuenta) setSession(null); }
          return;
        }
        const { data: perfil, error } = await supabase.from("perfiles")
          .select("id, nombre, rol").eq("id", ses.user.id).maybeSingle();
        if (!activo) return;
        if (error) { if (alAbrir) deMemoria(); return; }      // no contestó: se queda con lo que el aparato recuerda
        const era = porComprobar.current; porComprobar.current = false;
        // En un teléfono de campo la cuenta del encargado sirve para SUBIR,
        // no para abrir sus pantallas a quien tome el teléfono.
        if (sesionDeCuenta(perfil)) { if (abrePantallasSola(lsGet(LLAVES.campo)) && (alAbrir || era)) pon(sesionDeCuenta(perfil)); }
        else if (era && sesionRealRef.current?.cuenta) setSession(null);   // entró de memoria y el servidor dice que ya no tiene perfil
      } catch { if (alAbrir) deMemoria(); }
      finally { ocupado = false; if (otra && activo) { otra = false; comprobar(false); } }
    };
    // De entrada, con lo que el aparato recuerda (al instante: con mala señal la pregunta al servidor tarda varios
    // segundos en darse por vencida, y mientras tanto se veía la pantalla de entrada); luego se le pregunta al servidor.
    if (!regresoDelCorreo(DIRECCION_AL_ABRIR).recuperar) deMemoria();
    comprobar(true);
    const otraVez = () => { if (porComprobar.current && navigator.onLine !== false) comprobar(false); };
    const t = setInterval(otraVez, 60 * 1000);
    window.addEventListener("online", otraVez);
    return () => { activo = false; clearInterval(t); window.removeEventListener("online", otraVez); };
  }, []);

  // Cerrar sesión: limpia la sesión local y, si era cuenta real, también en Supabase.
  const cerrarSesion = useCallback(async () => {
    // Viendo la app como otro perfil, «salir» es regresar a la vista propia: la cuenta sigue dentro.
    if (session && session.vista) { setVista(null); setPageRaw("home"); setNavParam(null); return; }
    // Este aparato deja de recibir los avisos de la cuenta que se va: un teléfono que cambia de manos no hereda avisos.
    // Con límite: sin señal (o sin el trabajador de servicio listo) quitar los avisos no puede impedir salir.
    if (session && session.cuenta) { try { await conLimite(desactivarAvisos(), 4000); } catch { /* sin avisos que quitar */ } }
    if (session && session.cuenta && supabaseListo) {
      // Un encargado puede dejar su cuenta ligada para que su gente capture
      // con PIN y lo capturado suba. Sólo encargados: nunca la cuenta de un
      // superadministrador en un teléfono que pasa de mano en mano.
      let ligar = false;
      if (puedeLigarTelefono(session)) {
        ligar = vinculo?.cuentaId === session.id || (await preguntar(
          "¿Este teléfono se queda para que tu gente capture?\n\n" +
          "SÍ — tu cuenta queda ligada sólo para SUBIR lo que capturen con su PIN. " +
          "Tus pantallas se cierran: para volver a entrar se pide tu contraseña.\n\n" +
          "NO — se cierra todo. Lo que alguien capture aquí se guarda en el teléfono y sube cuando una cuenta vuelva a entrar."));
      }
      if (ligar) {
        // ¿Es el teléfono de UNA persona (checa lo suyo, con su ubicación)? Sólo si hay alguien activado para eso.
        let soloDe = null;
        const conGps = (trabajadoresRef.current || []).filter(puedeChecarConGps);
        if (conGps.length && (await preguntar("¿Este teléfono es de UNA persona, para que cheque lo suyo desde aquí con su ubicación?\n\nSÍ — la persona escribe su PIN y el teléfono queda como suyo: sólo ella checa aquí, y se anota dónde está.\n\nNO — se queda para tu gente, como siempre."))) {
          const r = quienEsPorPin((await pedirTexto("Que la persona escriba su PIN:")) || "", conGps);
          if (r.ok) soloDe = { id: r.trabajador.id, nombre: r.trabajador.nombre };
          else avisar(`${r.dice} El teléfono se queda para tu gente, como siempre.`);
        }
        setVinculo({ ...vinculoDe(session), ...(soloDe ? { soloDe } : {}) });
      }
      else {
        setVinculo(null);
        // Con mala señal el aviso al servidor puede tardar: se espera poco y, pase lo que pase, la sesión se quita de ESTE aparato.
        // SÓLO la de este aparato (`local`): sin decirlo, el servicio cierra la cuenta en TODOS, y el teléfono que el
        // encargado dejó ligado para su gente dejaría de subir en menos de una hora.
        try { await conLimite(supabase.auth.signOut({ scope: "local" }), 5000); } catch { /* ignorar */ }
        ponPermisos(null);     // sin cuenta en el aparato, no hay permiso de nadie que recordar
      }
    }
    setSession(null);
  }, [session, vinculo, setVinculo]);

  // Teléfono compartido: la sesión de quien entró con PIN a capturar lo suyo se cierra sola si deja de usar el aparato.
  const [cerradaSola, setCerradaSola] = useState(false);
  useEffect(() => {
    if (!session || !debeCerrarse(session, Infinity, 0)) return;       // sólo los perfiles que se cierran solos
    let ultimo = Date.now();
    const toque = () => { ultimo = Date.now(); };
    const revisar = () => { if (debeCerrarse(session, Date.now(), ultimo)) { setCerradaSola(true); setSession(null); } };
    const t = setInterval(revisar, 20 * 1000);
    ["pointerdown", "keydown", "touchstart"].forEach(e => window.addEventListener(e, toque, { passive: true }));
    document.addEventListener("visibilitychange", revisar);
    return () => { clearInterval(t); ["pointerdown", "keydown", "touchstart"].forEach(e => window.removeEventListener(e, toque)); document.removeEventListener("visibilitychange", revisar); };
  }, [session?.id, session?.role, session?.cuenta]);
  useEffect(() => { if (session) setCerradaSola(false); }, [session?.id]);

  // Sincronización inicial: cuando hay sesión real, leer datos de Supabase y refrescar el navegador.
  // Supabase es la fuente de verdad. Si la red falla, se queda con lo que tenga local.
  // Qué NO se pudo leer de la nube en la última bajada, y qué vino recortado.
  // Se guarda para poder decirlo en pantalla: un dato que falta no es un cero,
  // y no haber mirado no es estar limpio.
  const [avisosLectura, setAvisosLectura] = useState({ fallas: [], topes: [], cuando: null });
  // Lo de los demás aparatos se vuelve a bajar solo cada cierto rato y al regresar a la app (`tocaBajar`), no sólo al entrar.
  const [ronda, setRonda] = useState(0);
  const ultimaBajada = useRef(0), bajarYa = useCallback(() => setRonda(n => n + 1), []);
  useEffect(() => {
    if (!supabaseListo || !session) return;
    const revisar = () => { if (tocaBajar({ ahora: Date.now(), ultima: ultimaBajada.current, visible: document.visibilityState !== "hidden", enLinea: navigator.onLine !== false })) setRonda(n => n + 1); };
    const t = setInterval(revisar, 60 * 1000);
    document.addEventListener("visibilitychange", revisar); window.addEventListener("online", revisar);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", revisar); window.removeEventListener("online", revisar); };
  }, [session?.id, session?.cuenta]);
  useEffect(() => {
    if (!supabaseListo || !session) return;
    let activo = true;
    ultimaBajada.current = Date.now();
    (async () => {
      try {
        const datosNube = await leerTodo();
        if (!activo) return;
        setAvisosLectura({
          fallas: datosNube._fallas || [],
          topes: datosNube._topes || [],
          cuando: new Date().toISOString(),
        });
        // SEÑAL DE RESETEO REMOTO: si admin ordenó limpiar todos los dispositivos,
        // config_seguridad trae un resetToken. Cada dispositivo guarda el último
        // que aplicó; si el de la nube es distinto, se limpia la copia local y se
        // recarga (lee de nuevo desde la nube ya limpia). Una orden → todos obedecen.
        try {
          const cfgSegNube = (datosNube.config_seguridad || [])[0] || {};
          const plan = planDeRecarga({
            tokenNube: cfgSegNube.resetToken, tokenLocal: lsGet(LLAVES.reset),
            pendientes: lsGet(LLAVES.cola), fallidas: lsGet(LLAVES.fallidas), camino: lsGet(LLAVES.camino), llaveDatos: LLAVES.datos,
          });
          if (plan.accion === "limpiar") {
            lsSet(LLAVES.reset, cfgSegNube.resetToken);
            plan.claves.forEach(k => localStorage.removeItem(k));
            await borrarAlmacenDeEventos(LLAVES.eventos);
            window.location.reload();
            return;
          }
          // "posponer": hay registros sin subir. No se borra nada; la orden se
          // aplicará sola en la siguiente sincronización, cuando ya hayan subido.
          if (plan.accion === "posponer") console.warn(`Recarga pospuesta: ${plan.sinSubir} registro(s) sin subir.`);
        } catch { /* si falla la señal, seguir normal */ }

        // Merge POR REGISTRO (no por tabla) para resolver conflictos entre dispositivos.
        // Regla: por cada id, gana el registro más reciente (por timestamp _actualizado).
        // - Registros solo en la nube: se agregan.
        // - Registros solo locales (aún sin subir): se conservan.
        // - Registros en ambos: gana el más reciente; así nadie pisa el trabajo del otro.
        // La mezcla vive en sincroniza.js, con sus pruebas. Lo que trae lápida
        // en la nube (alguien lo borró) se quita de este teléfono.
        // Lo que se UNIÓ y la nube no tenía completo (abonos de un crédito capturados en este aparato) se vuelve a subir.
        const porSubir = new Map();
        const movidos = new Set();
        setData(prev => { const m = mezclarConNube(prev, datosNube, { pendiente: (sec, id) => subirRef.current.hayEnCola(sec, id) || libretaRef.current.tiene(sec, id) }); for (const x of m.porSubir || []) porSubir.set(x.tabla + "/" + x.registro.id, x); for (const r of m.reubicados || []) movidos.add(r.tabla + "/" + r.de); return m.datos; });
        // Lo que la base había rechazado por identificador ocupado ya se reubicó con uno nuevo: deja de estar «sin subir».
        setTimeout(() => { for (const x of porSubir.values()) if (!x.union || !noPuedeUnir.current.has(x.tabla)) replicarRef.current?.(x.union ? "unir" : "upd", x.tabla, x.registro); if (movidos.size) soltarOcupadas(movidos); }, 50);
        bajarEventosRef.current?.().then(r => {
          if (activo && r && !r.ok) setAvisosLectura(a => ({ ...(a || {}), fallas: [...((a && a.fallas) || []), { tabla: "eventos", mensaje: r.mensaje || "no se pudo leer" }], topes: (a && a.topes) || [], cuando: new Date().toISOString() }));
        });
        // Con la bajada hecha: medir el plan y subir lo que falte.
        leerConsumo().then(c => { if (activo) setConsumo(c); });
        procesarCola();
      } catch (e) {
        console.warn("Sincronización con nube falló:", e?.message);
        // La bajada completa falló: lo que se ve en pantalla es SOLO lo que
        // este aparato tenía guardado. Hay que decirlo, no dejarlo pasar.
        if (activo) setAvisosLectura({
          fallas: [{ tabla: "todo", mensaje: e?.message || "no se pudo conectar" }],
          topes: [], cuando: new Date().toISOString(),
        });
      }
    })();
    return () => { activo = false; };
  }, [session?.id, session?.cuenta, ronda]);

  // Los eventos se bajan aparte y sólo lo nuevo: desde la marca del último que
  // este aparato ya tiene. Corre al entrar y luego cada dos minutos, para que la
  // tableta del checador se entere de quien llegó directo a campo (y al revés).
  // Lo que la base dijo que puede la cuenta de este aparato. Se guarda para tenerlo sin señal; la que decide es la base.
  const [permisos, setPermisos] = useState(() => { try { return JSON.parse(localStorage.getItem(LLAVES.permisos) || "null"); } catch { return null; } });
  // Viendo como otro perfil no se ofrece lo sensible: ese perfil no lo tiene por serlo (la base decide con la cuenta real).
  ponerPermisos(session?.vista ? { rol: session.role, operaciones: [], vista: true } : permisos);
  const ponPermisos = useCallback((m) => { setPermisos(prev => (JSON.stringify(prev) === JSON.stringify(m) ? prev : m)); try { if (m) localStorage.setItem(LLAVES.permisos, JSON.stringify(m)); else localStorage.removeItem(LLAVES.permisos); } catch { /* sin espacio: se pregunta otra vez */ } }, []);
  // Cuando la base devuelve un evento ya sellado (al subirlo), el sello entra de una vez: no hay que esperar la siguiente bajada.
  useEffect(() => { cuandoSelle((ev) => setData(prev => { const j = juntarEventos(prev.eventos, [ev]); return j.cambiaron.length ? { ...prev, eventos: j.eventos } : prev; })); return () => cuandoSelle(null); }, [setData]);
  const bajarEventosRef = useRef(null);
  const bajandoEventos = useRef(false);
  // Cuánto difiere el reloj de este teléfono de la hora del servidor (la última vez que se pudo cotejar).
  const [reloj, setReloj] = useState(() => { try { return JSON.parse(localStorage.getItem(LLAVES.reloj) || "null"); } catch { return null; } });
  const relojRef = useRef(reloj);
  bajarEventosRef.current = async () => {
    if (!supabaseListo || !online || !session || !eventosListos || bajandoEventos.current) return null;
    bajandoEventos.current = true;
    try {
      // De paso, el teléfono coteja su hora con la del servidor y guarda la diferencia.
      horaDelServidor().then(h => { if (!h.ok) return; const d = desfaseDe(h); if (d == null) return; const m = { desfase: d, cuando: Date.now() }; relojRef.current = m; setReloj(m); try { localStorage.setItem(LLAVES.reloj, JSON.stringify(m)); } catch { /* sin espacio: se queda en memoria */ } });
      misPermisos().then(r => {
        if (!r.ok) return;
        ponPermisos({ rol: r.rol, operaciones: r.operaciones });
        // Si un superadministrador le cambió el perfil a esta cuenta entre superadministración y administración del
        // rancho (hoja 66), la app lo toma sin tener que salir. Otro cambio de perfil se toma al volver a entrar (la base
        // ya lo aplica desde ahora).
        if (session.cuenta && !session.vista && (r.rol === "superadmin" || r.rol === "admin") && (r.rol === "superadmin") !== !!session.superadmin) {
          const nueva = sesionDeCuenta({ id: session.id, nombre: session.nombre, rol: r.rol });
          if (nueva) setSession({ ...session, ...nueva });
        }
      }).catch(() => {});
      const a = cajonEventos.almacen.current;
      const desde = a ? await a.meta("marca_nube").catch(() => null) : null;
      const r = await leerEventosDesde(desde || null);
      if (!r.ok) return r;
      if (r.eventos.length > 0) setData(prev => { const j = juntarEventos(prev.eventos, r.eventos); return j.cambiaron.length ? { ...prev, eventos: j.eventos } : prev; });
      if (a && r.marca && r.marca !== desde) await a.ponMeta("marca_nube", r.marca).catch(() => {});
      return r;
    } finally { bajandoEventos.current = false; }
  };
  useEffect(() => {
    if (!supabaseListo || !session || !online || !eventosListos) return;
    const primera = setTimeout(() => bajarEventosRef.current?.(), 1500);
    const reloj = setInterval(() => bajarEventosRef.current?.(), 120000);
    return () => { clearTimeout(primera); clearInterval(reloj); };
  }, [session?.id, online, eventosListos]);

  // Subir las fotos que falten cuando hay señal. Si el medidor dice que el
  // almacén está lleno, no se intenta: se quedan en el teléfono y se avisa.
  useEffect(() => {
    if (!online || !supabaseListo) return;
    let vivo = true;
    const t = setTimeout(async () => {
      if (await hayCuentaLigada()) await subirArchivosPendientes({ lleno: estadoDeConsumo(consumo).archivosLlenos === true });
      const s = await archivosSinSubir();
      if (vivo) setSinSubir(s);
    }, 2500);
    return () => { vivo = false; clearTimeout(t); };
  }, [online, data.archivos?.length, consumo]);

  const setPage = useCallback(p => { setPageRaw(p); setNavParam(null); }, []);
  useEffect(() => {
    if (!session) { yaAbrioPuerta.current = false; return; }
    if (yaAbrioPuerta.current) return;
    yaAbrioPuerta.current = true;
    const p = abreEn(puerta, PANTALLAS_DE[session.role] || []);
    if (p) setPage(p);
  }, [session?.id, session?.role, puerta, setPage]);
  // Cambiar de pantalla empieza ARRIBA: sin esto se abría a media página (donde iba la anterior) y las pestañas de
  // la familia quedaban fuera de la vista (14 dic).
  // Va ANTES de pintar (useLayoutEffect): así, si la pantalla que se abre lleva a su formulario (scrollIntoView en su
  // propio efecto, que corre después), gana ella y no este «arriba».
  useLayoutEffect(() => { try { window.scrollTo(0, 0); } catch { /* sin ventana */ } }, [page]);
  // Ir a una pantalla diciéndole en qué pestaña abrir (del inicio a «El día → Por cortes», a «Arranque → Qué falta»).
  const irCon = useCallback((p, param) => { setPageRaw(p); setNavParam(param ? { ...param, vez: Date.now() } : null); }, []);
  // Sólo al desarrollar: deja que la prueba de recorrido abra cada pantalla.
  // Vite quita este bloque entero de la versión que se publica.
  useEffect(() => { if (import.meta.env.DEV) window.__agroIr = setPage; }, [setPage]);
  // Los fallos de la app: se dice en qué pantalla y con qué perfil se está, y lo anotado se manda cada minuto si hay cuenta y señal.
  contextoDeFallos({ pagina: page, perfil: session?.role || "" });   // al pintar, no en un efecto: si la pantalla truena, el efecto ya no corre
  useEffect(() => { const t = setTimeout(mandarFallos, 8000); const c = setInterval(mandarFallos, 60000); return () => { clearTimeout(t); clearInterval(c); }; }, []);
  // LOS MENSAJES LLEGAN EN SEGUNDOS (8 dic): se preguntan aparte de la bajada general, sólo lo cambiado. Si llega algo de
  // una conversación que este teléfono todavía no conoce, se bajan también los hechos (ahí viene quién participa).
  const marcaDeMensajes = useRef(null), ultimaDeMensajes = useRef(0), pidiendoMensajes = useRef(false);
  useEffect(() => {
    if (!supabaseListo || !session?.id || !ROLES_CON_MENSAJES.includes(session.role)) return;
    const vuelta = async () => {
      if (pidiendoMensajes.current || !tocaBajarMensajes({ ahora: Date.now(), ultima: ultimaDeMensajes.current, enMensajes: page === "chat", visible: document.visibilityState !== "hidden", enLinea: navigator.onLine !== false })) return;
      pidiendoMensajes.current = true; ultimaDeMensajes.current = Date.now();
      try {
        const r = await leerChatDesde(marcaDeMensajes.current);
        if (r.ok) {
          marcaDeMensajes.current = r.marca;
          const nuevos = mensajesQueFaltan(crudoRef.current?.chat || [], r.filas);
          if (nuevos.length) {
            setData(prev => mezclarConNube(prev, { chat: nuevos }).datos);
            const conocidas = new Set((crudoRef.current?.eventos || []).map(e => e.id));
            if (nuevos.some(m => m.conversacion && m.conversacion !== "general" && !conocidas.has(m.conversacion))) bajarEventosRef.current?.();
          }
        }
      } catch { /* a la siguiente vuelta */ }
      pidiendoMensajes.current = false;
    };
    const t = setInterval(vuelta, 2500); vuelta();
    return () => clearInterval(t);
  }, [session?.id, session?.role, page === "chat"]);
  // Las palomitas (hoja 61): lo que este teléfono ya bajó de mis conversaciones queda «recibido», aunque no esté en
  // Mensajes. «Leído» sólo lo pone la pantalla de la conversación abierta.
  useEffect(() => {
    if (!session?.id || !ROLES_CON_MENSAJES.includes(session.role) || page === "chat") return;
    const t = setTimeout(() => { marcarLoMio({ data, yo: { id: session.id, nombre: session.nombre, rol: session.role } }); }, 2500);
    return () => clearTimeout(t);
  }, [session?.id, (data.chat || []).length, page]);
  // Abrir lo que dice un aviso del teléfono: sólo la pantalla y, si es un mensaje, la conversación. El contenido lo
  // enseña la pantalla con la sesión de la persona; si ya no tiene acceso, no ve nada.
  const [desdeAviso, setDesdeAviso] = useState(null);
  // La dirección vieja de «Dile a la app» lleva a su lugar nuevo: la conversación con AgroGestión.
  useEffect(() => { if (page !== "dictado") return; if (session?.id) setDesdeAviso({ pagina: "chat", conversacion: idConAsistente(session.id), n: Date.now() }); setPage("chat"); }, [page]);
  useEffect(() => {
    const abrir = (url) => { const d = destinoDeAviso(url); if (!d) return; setDesdeAviso({ ...d, n: Date.now() }); setPage(d.pagina); };
    if (window.location.search.includes("ir=")) { abrir(window.location.href); try { window.history.replaceState(null, "", window.location.pathname); } catch { /* da igual */ } }
    const oir = (e) => { if (e.data?.tipo === "abrir") abrir(e.data.url); };
    navigator.serviceWorker?.addEventListener?.("message", oir);
    // El aviso también deja su destino APUNTADO (public/sw.js): una ventana dormida no siempre oye el recado ni
    // conserva la dirección (teléfono real, 21 nov). Se lee al abrir y cada vez que la app vuelve al frente.
    const pendiente = async () => {
      try {
        const r = await caches.match("/__aviso_pendiente"); if (!r) return;
        const p = await r.json(); await (await caches.open("agrogestion-aviso")).delete("/__aviso_pendiente");
        if (p?.url && Date.now() - (p.cuando || 0) < 120000) abrir(new URL(p.url, window.location.origin).href);
      } catch { /* sin almacén: quedan los otros dos caminos */ }
    };
    const alVolver = () => { if (document.visibilityState === "visible") pendiente(); };
    pendiente(); document.addEventListener("visibilitychange", alVolver); window.addEventListener("focus", alVolver);
    return () => { navigator.serviceWorker?.removeEventListener?.("message", oir); document.removeEventListener("visibilitychange", alVolver); window.removeEventListener("focus", alVolver); };
  }, [setPage]);
  // LO COMPARTIDO DESDE WHATSAPP (6 dic): el trabajador de servicio lo apuntó en el aparato (public/sw.js); aquí se recoge
  // con la sesión de la persona y se lleva a «Papeles» (o, si sólo trajo texto, a la conversación con AgroGestión).
  const [compartido, setCompartido] = useState(null);
  useEffect(() => {
    if (!session?.id) return;
    const recoger = async () => {
      try {
        if (typeof caches === "undefined") return;
        const c = await caches.open("agrogestion-compartido"), r = await c.match("/__compartido/meta"); if (!r) return;
        const meta = await r.json(), archivos = [];
        for (let i = 0; i < (meta.cuantos || 0); i++) {
          const a = await c.match(`/__compartido/${i}`); if (!a) continue;
          const blob = await a.blob(), nombre = decodeURIComponent(a.headers.get("X-Nombre") || `compartido-${i}`);
          archivos.push(Object.assign(new File([blob], nombre, { type: blob.type || a.headers.get("Content-Type") || "" }), { nombre, tipo: blob.type || "" }));
        }
        for (const req of await c.keys()) await c.delete(req);
        try { if (window.location.search.includes("compartido=")) window.history.replaceState(null, "", window.location.pathname); } catch { /* da igual */ }
        const llego = queLlego(meta, archivos);
        if (!llego) return;
        const puedo = (pg) => (PANTALLAS_DE[session.role] || []).includes(pg);
        if (llego.destino === "papeles" && puedo("papeles")) { setCompartido({ ...llego, n: Date.now() }); setPage("papeles"); return; }
        if (llego.nota && puedo("chat")) { setDesdeAviso({ pagina: "chat", conversacion: idConAsistente(session.id), texto: llego.nota, n: Date.now() }); setPage("chat"); }
      } catch { /* sin almacén: no hay nada que recoger */ }
    };
    const alVolver = () => { if (document.visibilityState === "visible") recoger(); };
    recoger(); document.addEventListener("visibilitychange", alVolver);
    return () => document.removeEventListener("visibilitychange", alVolver);
  }, [session?.id, session?.role, setPage]);
  // Sólo en desarrollo: las pruebas leen aquí lo calculado para cruzar una pantalla contra otra.
  useEffect(() => { if (import.meta.env.DEV) { window.__agroDatos = data; window.__agroCuentas = () => ({ resultado: resultadoDe(data), flujo: flujoDe(data), costo: (periodo) => costoDe(data, periodo) }); } }, [data]);

  // Botón "atrás" del navegador/teléfono: retrocede dentro de la app en vez de salir.
  // Cuando se entra a una página que no es "home", se agrega una entrada al historial;
  // al presionar atrás, se vuelve a "home" en lugar de cerrar la app.
  useEffect(() => {
    if (page !== "home") {
      window.history.pushState({ agroPage: page }, "");
    }
  }, [page]);
  useEffect(() => {
    const onPop = () => {
      // Al presionar atrás: si no estamos en home, volver a home; si ya estamos en home, dejar salir.
      if (atrasInterno.fn && atrasInterno.fn()) { window.history.pushState({ agroPage: "chat" }, ""); return; }
      setPageRaw(prev => {
        if (prev !== "home") { setNavParam(null); return "home"; }
        return prev;
      });
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  useEffect(() => {
    try {
      if (document.getElementById("agro-fonts")) return;
      const l = document.createElement("link");
      l.id = "agro-fonts";
      l.rel = "stylesheet";
      l.href = "https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=Nunito:wght@400;600;700;800&display=swap";
      document.head.appendChild(l);
    } catch {}
  }, []);

  // Función auxiliar: replica un cambio a Supabase. Si no hay conexión o falla,
  // lo encola para reintentar cuando vuelva la señal (Etapa 3 - sincronización offline).
  // Lo de un mismo registro sube en el orden en que se guardó (src/enFila.js).
  // Y lo que va en camino queda anotado: si la app se cierra antes de que la nube conteste, al volver se manda otra vez (src/camino.js).
  const replicarRef = useRef(null), subirRef = useRef({}), filaRef = useRef(null), libretaRef = useRef(null);
  subirRef.current = { online, queue, hayEnCola };
  if (!libretaRef.current) libretaRef.current = libretaDeCamino({ leer: () => JSON.parse(localStorage.getItem(LLAVES.camino) || "[]"), escribir: (l) => (l.length ? localStorage.setItem(LLAVES.camino, JSON.stringify(l)) : localStorage.removeItem(LLAVES.camino)) });
  // "unir": lo que se juntó al bajar y a la nube le faltaba. No es de esta persona: si su cuenta no puede corregir esa tabla, o no hay
  // señal, no se forma en la cola ni se le dice que "no subió"; lo pone al día quien sí puede, o la siguiente bajada.
  const noPuedeUnir = useRef(new Set());
  if (!filaRef.current) filaRef.current = enFila({ libreta: libretaRef.current,
    mandar: (operacion, sec, x) => operacion === "unir" ? guardarRegistro(sec, x).catch((e) => { if (!esFallaDeRed(e)) noPuedeUnir.current.add(sec); }) : (operacion === "del" ? borrarRegistro(sec, x) : guardarRegistro(sec, x, { nuevo: operacion === "add", rescate: operacion === "rescate" })),
    encolar: (...lo) => subirRef.current.queue(...lo), hayEnCola: (sec, id) => subirRef.current.hayEnCola(sec, id), enLinea: () => subirRef.current.online,
    alFallar: (e, operacion, sec) => console.warn(`Replicar falló (${operacion} ${sec}), encolando:`, e?.message),
  });
  const replicarANube = useCallback((operacion, sec, payload) => { if (supabaseListo && TABLAS_NUBE.includes(sec)) filaRef.current(operacion, sec, payload); }, []);
  // Lo que se quedó en camino la vez pasada: ya con la cuenta y con señal, se manda con lo que el teléfono tiene de cada registro. Si la
  // sesión estaba vencida y no hay señal para renovarla, se vuelve a intentar; mientras, la barra lo cuenta como "por subir".
  const [porRescatar, setPorRescatar] = useState(() => libretaRef.current.deAntes().length);
  // Y lo que acaba de salir pero lleva rato sin respuesta (mala señal) también: la barra decía «Al día» y todavía no estaba en la nube.
  const [tardan, setTardan] = useState(0);
  useEffect(() => { const c = setInterval(() => setTardan(libretaRef.current.cuantos(5000)), 3000); return () => clearInterval(c); }, []);
  useEffect(() => {
    if (!porRescatar || !supabaseListo || !session || !online || !eventosListos) return;
    let vivo = true;
    const intenta = async () => {
      if (!(await hayCuentaLigada()) || !vivo) return; vivo = false;
      const indices = {}, el = (sec, id) => (indices[sec] ||= new Map((Array.isArray(crudoRef.current?.[sec]) ? crudoRef.current[sec] : []).map(x => [String(x?.id), x]))).get(id), van = [];
      for (const { op, sec, id } of libretaRef.current.deAntes()) {
        const x = op === "del" ? id : el(sec, id);
        if (x && TABLAS_NUBE.includes(sec)) van.push(filaRef.current(op === "del" ? "del" : "rescate", sec, x)); else libretaRef.current.llego(sec, id);
      }
      // Y ya que contestó la nube, se baja otra vez: si alguien lo corrigió mientras, aquí se ve lo suyo.
      Promise.allSettled(van).then(() => { setPorRescatar(0); setRonda(n => n + 1); });
    };
    const t = setTimeout(intenta, 2000), cada = setInterval(() => { if (vivo) intenta(); }, CADA_CUANTO_REINTENTAR_MS);
    return () => { vivo = false; clearTimeout(t); clearInterval(cada); };
  }, [porRescatar, session, online, eventosListos]);

  // Marca de tiempo de cuándo la PERSONA tocó el registro en este aparato.
  // Sin esto, lo capturado sin señal perdía siempre contra la nube al volver
  // el internet: la nube trae marca (se la pone dataApi al subir) y lo local
  // no traía ninguna, así que la corrección que alguien acababa de hacer
  // desaparecía de la pantalla. No se sube a Supabase (dataApi la descarta).
  // Cada registro que nace o se toca aquí lleva la marca de ESTE espacio. La
  // base rechaza lo que llegue sin ella (hoja SQL 31): así nada guardado para
  // otro proyecto, ni de cuando la app estaba a prueba, entra a la operación.
  replicarRef.current = replicarANube;
  // `_tocado` sí se sube: es con lo que otro teléfono sabe quién lo dijo al último, aunque uno haya subido tarde. Con la hora del
  // servidor si éste anda mal. Los hechos y los mensajes no lo llevan: tienen su propia hora y no se corrigen encima.
  const SIN_TOCADO = ["eventos", "auditoria", "chat"], horaDeTocar = () => horaDeVerdad(relojRef.current, Date.now());
  const marcarTocado = (item, sec) => marcarEspacio({ ...item, _actualizado: new Date().toISOString(), ...(SIN_TOCADO.includes(sec) ? {} : { _tocado: horaDeTocar() }) }, ESPACIO);

  // La marca de nacimiento de lo que se acaba de crear en ESTE rato. Una pantalla que crea un registro y lo corrige en
  // el mismo instante (cerrar una estiba y ponerle su peso) lo corregía antes de que el guardado trajera su marca: la
  // corrección subía sin marca y la base la rechazaba por «identificador ocupado» (quedaba «sin subir» para siempre).
  const marcasRef = useRef(new Map());
  const guardadoDe = (sec, id) => (Array.isArray(crudoRef.current?.[sec]) ? crudoRef.current[sec] : []).find(x => x.id === id) || (marcasRef.current.has(`${sec}|${id}`) ? { _nace: marcasRef.current.get(`${sec}|${id}`) } : undefined);
  const upd = useCallback((sec, item) => {
    // Un cambio de sueldo se ANOTA (desde cuándo y cuánto ganaba antes): así
    // el costo de los meses pasados no se recalcula con el sueldo nuevo.
    if (sec === "trabajadores") item = anotarCambioDeSueldo(trabajadoresRef.current.find(t => t.id === item.id), conSueldoSemanal(item), today());
    if (sec === "encargados") item = anotarCambioDeSueldo(encargadosRef.current.find(t => t.id === item.id), conSueldoSemanal(item), today());
    // El saldo de un préstamo se calcula de sus abonos: al guardarlo no se le escribe lo calculado.
    if (sec === "prestamos") { if (item._deEventos) return; item = paraGuardarPrestamo(item); }   // un préstamo que sale de sus eventos no se guarda como renglón
    // Que alguien esté de baja sale de su evento, no de su ficha: al guardar la ficha no se le escribe.
    if ((sec === "trabajadores" || sec === "encargados") && item._porBaja) { const { _porBaja, _activoBase, _fechaBajaBase, ...resto } = item; item = { ...resto, activo: _activoBase, fechaBaja: _fechaBajaBase }; if (item.activo === undefined) delete item.activo; if (item.fechaBaja === undefined) delete item.fechaBaja; }
    if (sec === "inventario") {
      // El catálogo no es por donde se mueve la existencia. Si una pantalla de
      // antes "le sumó" al número, esa diferencia se vuelve un MOVIMIENTO
      // (con su id propio, que no se pisa con el de otro aparato), y el número
      // guardado se queda como estaba.
      const visto = inventarioVistoRef.current.find(a => a.id === item.id);
      const dif = visto ? Math.round(((Number(item.existencia) || 0) - (Number(visto.existencia) || 0)) * 1000) / 1000 : 0;
      if (dif !== 0 && moverInvRef.current) moverInvRef.current(item.id, dif);
      // Y si le corrigieron el costo a mano: vale de aquí en adelante, como movimiento. Lo ya consumido no se toca.
      const costoN = Number(item.costo_unit) || 0;
      if (visto && dif === 0 && costoN > 0 && costoN !== (Number(visto.costo_unit) || 0) && fijarCostoRef.current) fijarCostoRef.current(visto, costoN);
      item = paraGuardarArticulo(item, inventarioRef.current.find(a => a.id === item.id));
    }
    const antes = guardadoDe(sec, item.id), it = marcarTocado(conSusCampos(sec, antes, conservarNacimiento(apartarArchivosRef.current ? apartarArchivosRef.current(sec, item) : item, antes), horaDeTocar()), sec);
    setData(d => {
      const col = Array.isArray(d[sec]) ? d[sec] : [];
      return { ...d, [sec]: col.some(x => x.id === it.id) ? col.map(x => x.id === it.id ? it : x) : [...col, it] };
    });
    replicarANube("upd", sec, it);
  }, [setData, replicarANube]);

  // El catálogo de trabajadores al momento, para pegarle a cada actividad
  // nueva la foto del sueldo con que se costea ese día.
  const trabajadoresRef = useRef([]);
  trabajadoresRef.current = data.trabajadores || [];
  // Para anotar, al guardar una actividad o una aplicación, quién la capturó y quién la ejecutó (`src/ejecucion.js`).
  const sesionRef = useRef(null); sesionRef.current = session;
  const catalogosRef = useRef({}); catalogosRef.current = { trabajadores: data.trabajadores, encargados: data.encargados, agronomos: data.agronomos, cuadrillas: data.cuadrillas, externos: data.externos };
  const encargadosRef = useRef([]);
  encargadosRef.current = data.encargados || [];
  // El catálogo tal como está guardado (sin lo que le suman los movimientos al enseñarlo).
  const inventarioRef = useRef([]);
  inventarioRef.current = rawData.inventario || [];
  // Lo guardado tal cual, para que una corrección conserve la marca de nacimiento del registro (`conservarNacimiento`).
  const crudoRef = useRef({}); crudoRef.current = rawData;
  const inventarioVistoRef = useRef([]);          // el mismo catálogo, como se ve en pantalla (con los movimientos sumados)
  inventarioVistoRef.current = data.inventario || [];
  const moverInvRef = useRef(null);
  const fijarCostoRef = useRef(null);
  const apartarArchivosRef = useRef(null);
  // Las fotos y los PDF salen del registro antes de guardarlo: el archivo se
  // queda en el teléfono (y sube aparte) y el registro sólo lleva la referencia.
  // Si el teléfono no deja guardar archivos (modo privado), todo sigue como antes.
  const apartarArchivos = useCallback((sec, item) => {
    if (sec === "archivos" || !almacenListo()) return item;
    let r;
    // Los adjuntos de una conversación cerrada van a su carpeta, y NO dejan ficha en la lista común de archivos.
    const carpeta = sec === "chat" ? carpetaDe(item?.conversacion) : "";
    try { r = sacarArchivos(item, { carpeta }); } catch { return item; }
    if (r.archivos.length === 0) return item;
    if (carpeta) { r.archivos.forEach(a => guardarEnTelefono(a)); return r.registro; }
    const fichas = r.archivos.map(a => {
      guardarEnTelefono(a);
      return marcarTocado({ id: a.id, ruta: a.ruta, tipo: a.tipo, bytes: a.bytes, de: sec, cuando: new Date().toISOString() }, "archivos");
    });
    setData(d => {
      const ya = new Set((d.archivos || []).map(x => x.id));
      const nuevas = fichas.filter(f => !ya.has(f.id));
      nuevas.forEach(f => replicarANube("add", "archivos", f));
      return nuevas.length ? { ...d, archivos: [...(d.archivos || []), ...nuevas] } : d;
    });
    return r.registro;
  }, [setData, replicarANube]);
  apartarArchivosRef.current = apartarArchivos;

  const add = useCallback((sec, item) => {
    if (sec === "actividades") item = sellarSueldoDelDia(item, trabajadoresRef.current);
    // El sueldo con que se da de alta a alguien vale desde ese día (si no, todo lo suyo salía como «sueldo estimado»).
    if (sec === "trabajadores" || sec === "encargados") item = sueldoDeAlta(conSueldoSemanal(item), today());
    // Quién lo ordenó, capturó, ejecutó y confirmó van aparte, sin suponer a nadie. No cambia pagos ni costos.
    if (CLASES_CON_QUIENES.includes(sec)) item = conQuienes(sec, item, { sesion: sesionRef.current, catalogos: catalogosRef.current });
    if (sec === "inventario") item = paraGuardarArticulo(item);
    item = conAutor(sec, item, sesionRef.current);
    // Capturado viendo la app como otro perfil: queda dicho qué cuenta lo hizo de verdad.
    if (sesionRef.current?.vista && sec !== "eventos" && sec !== "auditoria" && !item._enVista) item = { ...item, _enVista: { de: sesionRef.current.vista.de, como: sesionRef.current.vista.rol } };
    item = apartarArchivos(sec, item);
    // Cada evento nace diciendo cuánto difería el reloj de este teléfono del servidor (o que no se ha podido cotejar).
    if (sec === "eventos" && !item.reloj) item = { ...item, reloj: selloDeReloj(relojRef.current, Date.now()) };
    const ni = marcarTocado(conNacimiento({ ...item, id: item.id || `${sec[0]}${unico()}${Math.floor(Math.random() * 1000)}` }), sec);
    if (ni._nace) marcasRef.current.set(`${sec}|${ni.id}`, ni._nace);
    // Un artículo recién dado de alta puede recibir su entrada EN EL MISMO INSTANTE (alta + entrada desde un papel). `setInv`
    // busca el artículo en lo que ya se pintó, y el recién creado todavía no estaba: la entrada no se registraba y la
    // pantalla decía «entró al almacén» (5 dic). Aquí se deja a la vista de inmediato.
    if (sec === "inventario" && !inventarioRef.current.some(a => a.id === ni.id)) inventarioRef.current = [...inventarioRef.current, ni];
    // Un evento con el mismo identificador es el MISMO evento: un doble toque no lo mete dos veces. Y en las demás
    // colecciones, el mismo identificador es el mismo registro: se queda uno (el último), nunca dos renglones.
    setData(d => { const lista = Array.isArray(d[sec]) ? d[sec] : []; if (!lista.some(x => x.id === ni.id)) return { ...d, [sec]: [...lista, ni] }; return sec === "eventos" ? d : { ...d, [sec]: lista.map(x => x.id === ni.id ? ni : x) }; });
    replicarANube("add", sec, ni);
    if (sec === "actividades" && sesionRef.current?.id) { recienCapturadas.push({ id: ni.id, sesionId: sesionRef.current.id, cuando: Date.now() }); if (recienCapturadas.length > 20) recienCapturadas.shift(); setTimeout(() => window.dispatchEvent(new Event("agro-captura")), 0); }
    return ni;
  }, [setData, replicarANube, apartarArchivos]);

  const del = useCallback((sec, id) => {
    // Lo que se borra queda anotado en la bitácora antes de irse. El dinero ya
    // no pasa por aquí —se cancela—, pero un catálogo o una tarea borrada
    // también vale la pena poder reconstruirla.
    const registro = (Array.isArray(data[sec]) ? data[sec] : []).find(x => x.id === id);
    setData(d => ({ ...d, [sec]: (Array.isArray(d[sec]) ? d[sec] : []).filter(x => x.id !== id) }));
    replicarANube("del", sec, id);
    if (sec !== "auditoria" && registro) anotarEnBitacoraRef.current?.("borro", sec, registro);
  }, [data, setData, replicarANube]);

  // La bitácora se define más abajo (necesita `add`), así que se alcanza por
  // referencia para no reordenar todo el bloque.
  const anotarEnBitacoraRef = useRef(null);

  // Escribe un renglón en la bitácora. Se AGREGA y ya: la tabla no tiene
  // política de update ni de delete en Supabase, así que ni el admin puede
  // modificarla. Una auditoría que se puede editar no es una auditoría.
  //
  // Se llama después de la acción, no antes: si la acción no se hizo, no hay
  // nada que anotar.
  const anotarEnBitacora = useCallback((accion, sec, registro, extra = {}) => {
    add("auditoria", {
      fecha: today(),
      tabla: sec,
      registroId: registro?.id ?? null,
      accion,
      quien: session?.vista ? `${session.vista.de.nombre || "—"} (${textoDeVista(session).toLowerCase()})` : (session?.nombre || session?.id || "—"),
      rol: session?.role || null,
      cuando: new Date().toISOString(),
      // Lo que decía el registro, para poder reconstruirlo. Sin la foto, que
      // pesa y ya está guardada en el registro mismo.
      antes: registro ? Object.fromEntries(Object.entries(registro).filter(([k]) => !["foto", "ticket", "transcripcion"].includes(k))) : null,
      ...extra,
    });
  }, [add, session]);
  anotarEnBitacoraRef.current = anotarEnBitacora;

  // CANCELAR un movimiento de dinero. No lo borra: lo deja tachado y visible,
  // con motivo, con quién y con cuándo.
  //
  // Por qué no se borra: en una familia donde nadie desconfía de nadie, borrar
  // parece cómodo hasta el día en que hay que reconstruir un mes y la mitad de
  // los renglones ya no existe. Un abono de $30,000 borrado "porque estaba mal
  // capturado" y el proveedor que cobra otra vez: sin el registro no hay forma
  // de probar el primer pago.
  //
  // Devuelve true si se canceló, false si se arrepintió o no puso motivo.
  // Sólo al desarrollar: deja que las pruebas de navegador guarden registros
  // por la misma puerta que las pantallas. Vite lo quita de lo que se publica.
  useEffect(() => { if (import.meta.env.DEV) window.__agro = { add, upd, del }; }, [add, upd, del]);

  const cancelar = useCallback(async (sec, id, etiqueta = "este movimiento", parte = null) => {
    const col = Array.isArray(data[sec]) ? data[sec] : [];
    const registro = col.find(x => x.id === id);
    if (!registro) return false;
    // Un abono a un crédito vive dentro del crédito. Tampoco se borra: se cancela con su motivo y se queda a la vista.
    const abono = parte?.abonoId ? (registro.abonos || []).find(a => a.id === parte.abonoId) : null;
    if (parte?.abonoId && (!abono || estaCancelado(abono))) return false;
    // Cancelar una deuda que ya tiene abonos quita de las cuentas dinero que sí salió: se dice antes, no después.
    const abonado = sec === "creditos" && !abono ? sumarDinero((registro.abonos || []).filter(a => !estaCancelado(a)).map(a => a.monto || 0)) : 0;
    const motivo = (await pedirTexto(`Cancelar ${etiqueta}.${abonado > 0 ? `

OJO: ya tiene ${fmt(abonado)} abonados. Si se cancela, esos abonos dejan de contar. Si el pago sí se hizo, mejor no la canceles.` : ""}

El registro NO se borra: se queda tachado con tu nombre y el motivo, para que después se pueda saber qué pasó.

¿Por qué se cancela?`));
    if (motivo === null) return false;              // se arrepintió
    if (!String(motivo).trim()) {                    // sin motivo no se cancela
      avisar("Hace falta el motivo. Sin él, dentro de seis meses nadie va a saber por qué se canceló.");
      return false;
    }
    if (abono) {
      const quien = session?.nombre || session?.id || "—";
      const abonos = registro.abonos.map(a => a.id === abono.id ? marcarCancelado(a, { motivo, quien }) : a);
      upd(sec, { ...registro, abonos, estado: saldoCredito({ ...registro, abonos }).saldo <= 0 ? "pagado" : "activo" });
      anotarEnBitacora("cancelo", sec, { id: registro.id, concepto: `Abono de ${fmt(abono.monto)} al crédito «${registro.concepto || registro.id}»`, monto: abono.monto, fecha: abono.fecha, abonoId: abono.id }, { motivo });
      // Si el abono fue en especie dejó además una venta: se cancela con él.
      for (const g of (data.ingresos || []).filter(x => x.origenCredito === registro.id && x.abonoId === abono.id && !estaCancelado(x))) {
        upd("ingresos", marcarCancelado(g, { motivo: `Se canceló el abono en especie: ${motivo}`, quien }));
        anotarEnBitacora("cancelo", "ingresos", g, { motivo: `Se canceló el abono en especie: ${motivo}` });
      }
      return true;
    }
    upd(sec, marcarCancelado(registro, {
      motivo,
      quien: session?.nombre || session?.id || "—",
    }));
    anotarEnBitacora("cancelo", sec, registro, { motivo });
    // Lo fiado y su deuda son el mismo hecho: se cancelan juntos (src/deudas.js), y lo que ya estaba por su lado se suelta y queda
    // como estaba. Si la deuda ya tiene abonos se queda, y se dice.
    for (const x of cambiosConEl(sec, registro, data, { motivo, quien: session?.nombre || session?.id || "—" })) { upd(x.sec, x.item); if (x.accion) anotarEnBitacora(x.accion, x.sec, x.antes, { motivo: motivoPorLaOtra(sec, motivo) }); }
    if (sec === "egresos" && registro.creditoId && (data.creditos || []).some(c => c.id === registro.creditoId && !estaCancelado(c) && (c.abonos || []).some(a => !estaCancelado(a)))) avisar("Ese gasto era fiado y su deuda ya tiene abonos: la deuda se queda. Revísala en Deudas.");
    // Un gasto de caja chica hecho para una parcela dejó además un gasto ligado: si se cancela el de la caja, el ligado
    // también (si no, el costo de la parcela se quedaba con un gasto que ya no existe).
    if (sec === "cajachica") for (const e of (data.egresos || []).filter(x => x.cajachicaId === id && !estaCancelado(x))) {
      upd("egresos", marcarCancelado(e, { motivo: `Se canceló su movimiento de caja chica: ${motivo}`, quien: session?.nombre || session?.id || "—" }));
      anotarEnBitacora("cancelo", "egresos", e, { motivo: `Se canceló su movimiento de caja chica: ${motivo}` });
    }
    return true;
  }, [data, upd, session]);

  // Reactivar algo cancelado por error. Deja constancia de que estuvo cancelado.
  const reactivar = useCallback(async (sec, id) => {
    const col = Array.isArray(data[sec]) ? data[sec] : [];
    const r = col.find(x => x.id === id);
    if (!r) return;
    if (!(await preguntar("¿Reactivar este movimiento? Vuelve a contar en los totales."))) return;
    const firma = { quien: session?.nombre || session?.id || "—" };
    upd(sec, reactivado(r, firma));   // con el rastro de que estuvo cancelado y por qué
    anotarEnBitacora("reactivo", sec, r, { motivoOriginal: r.motivoCancelacion });
    // Y lo que se había cancelado (o soltado) junto con él: el gasto fiado de esa deuda, o la deuda de ese gasto.
    for (const x of cambiosConEl(sec, r, data, { ...firma, reactivar: true })) { upd(x.sec, x.item); if (x.accion) anotarEnBitacora(x.accion, x.sec, x.antes, { motivoOriginal: x.antes.motivoCancelacion }); }
    // Y su gasto ligado, si se había cancelado junto con él.
    if (sec === "cajachica") for (const e of (data.egresos || []).filter(x => x.cajachicaId === id && estaCancelado(x) && String(x.motivoCancelacion || "").startsWith("Se canceló su movimiento de caja chica"))) {
      upd("egresos", reactivado(e, firma));
      anotarEnBitacora("reactivo", "egresos", e, { motivoOriginal: e.motivoCancelacion });
    }
  }, [data, upd, session, anotarEnBitacora]);

  // Aplica VARIAS operaciones en una sola actualización de datos (un solo re-render).
  // Útil para acciones que crean/editan muchos registros de golpe (ej. confirmar una compra),
  // donde llamar add/upd uno por uno causaría muchos renders seguidos y bloquearía la UI.
  // ops: [{ tipo: "add"|"upd", sec, item }]. Devuelve los items finales (con id asignado).
  const aplicarLote = useCallback((ops) => {
    const resueltos = ops.map(o => {
      if (o.tipo === "add") {
        const ni = { ...o.item, id: o.item.id || `${o.sec[0]}${unico()}${Math.floor(Math.random() * 100000)}` };
        const conMarca = conNacimiento(ni); if (conMarca._nace) marcasRef.current.set(`${o.sec}|${conMarca.id}`, conMarca._nace);
        return { ...o, item: marcarTocado(conAutor(o.sec, conMarca, sesionRef.current), o.sec) };
      }
      const antes = guardadoDe(o.sec, o.item.id); return { ...o, item: marcarTocado(conSusCampos(o.sec, antes, conservarNacimiento(o.item, antes), horaDeTocar()), o.sec) };
    });
    // Un solo setData que aplica todo
    setData(d => {
      const next = { ...d };
      resueltos.forEach(o => {
        const col = Array.isArray(next[o.sec]) ? next[o.sec] : [];
        if (o.tipo === "add") {
          // Mismo identificador = el mismo registro: no se agrega dos veces.
          next[o.sec] = col.some(x => x.id === o.item.id) ? col.map(x => x.id === o.item.id ? o.item : x) : [...col, o.item];
        } else { // upd
          next[o.sec] = col.some(x => x.id === o.item.id) ? col.map(x => x.id === o.item.id ? o.item : x) : [...col, o.item];
        }
      });
      return next;
    });
    // Replicar cada una a la nube (asíncrono, no bloquea)
    resueltos.forEach(o => replicarANube(o.tipo, o.sec, o.item));
    return resueltos.map(o => o.item);
  }, [setData, replicarANube]);

  // setInv: cambia el stock de un insumo. Si recibe `movimiento` (con concepto, parcela, etc),
  // también registra el movimiento como un renglón en entradas_inv (con cantidad negativa si es salida).
  // "Súmale / réstale al inventario" ya NO cambia un número guardado: agrega un
  // movimiento. La existencia se calcula de todos los movimientos, así que dos
  // aparatos sin señal no se pisan y un reintento no duplica (mismo id).
  // El renglón de `entradas_inv` se sigue escribiendo: es el papel de la compra
  // o de la salida para finanzas, no la existencia.
  const setInv = useCallback((id, delta, movimiento, contexto) => {
    const item = inventarioVistoRef.current.find(i => i.id === id) || inventarioRef.current.find(i => i.id === id);
    if (!item || !Number(delta)) return;
    // `contexto`: para qué parcela fue y quién lo usó, cuando la pantalla lo sabe. Con eso se empata con lo que esa persona trae del almacén.
    const ahora = new Date().toISOString(); const fecha = (movimiento && movimiento.fecha) || contexto?.fecha || today();
    const quien = quienDe(session);
    const ev = movimientoDeSiempre({ articulo: item, delta, movimiento: { ...(contexto || {}), ...(movimiento || {}) }, usadoPor: movimiento?.usadoPor || contexto?.usadoPor || null, quien, cuando: instanteDe(fecha, today(), ahora), fecha });
    // `idFijo`: la entrada que es UN hecho con nombre propio (el renglón tal de la factura tal). Dos teléfonos que le den
    // entrada al mismo papel sin señal meten el mismo movimiento una vez, no dos.
    const fijo = Number(delta) > 0 && movimiento?.idFijo ? String(movimiento.idFijo) : null;
    if (ev) add("eventos", { ...ev, ...(fijo ? { id: `alm_entrada-${fijo}` } : {}), capturado: ahora });
    if (movimiento) add("entradas_inv", {
      id: fijo ? `mov-${fijo}` : `mov${unico()}_${id}`, insumoId: id, nombre: item.nombre, unidad: item.unidad, cantidad: delta, fecha,
      concepto: movimiento.concepto || (delta < 0 ? "Salida" : "Entrada"), parcelaId: movimiento.parcelaId || "", actividadId: movimiento.actividadId || "", indicacionId: movimiento.indicacionId || "",
      costo_unit: item.costo_unit || 0, costo_total: (item.costo_unit || 0) * delta, registradoPor: movimiento.registradoPor || null, _evento: (fijo ? `alm_entrada-${fijo}` : ev?.id) || null,
      ...(movimiento.esVale ? { esVale: true } : {}), ...(movimiento.destino ? { destino: movimiento.destino } : {}),
      // La entrada que nace de un gasto YA registrado (los renglones de una factura): el dinero salió con ese gasto, y
      // contar además la entrada lo sacaba dos veces del flujo y duplicaba «lo comprado para el almacén».
      ...(movimiento.egresoId ? { yaEsEgreso: true, egresoId: movimiento.egresoId } : {}),
    });
  }, [add, session]);
  moverInvRef.current = setInv;
  fijarCostoRef.current = (articulo, costoUnit) => { const r = fijarCosto({ articulo, costoUnit, motivo: "Corregido en la ficha del artículo", quien: quienDe(session), cuando: new Date().toISOString(), fecha: today() }); if (r.ok) add("eventos", r.evento); };

  // Memoizado: genAlertas escanea actividades, asistencia, embarques y créditos.
  // Sin esto se recalcularía en cada render de App (cada navegación lo pagaría).
  const alertas = useMemo(() => genAlertas(data), [data]);

  // ── El menú de cada quien: qué ancló, qué puso en la barra y qué abre más.
  // Vive en este teléfono, por persona. No es dato del rancho: no sube a la nube.
  const quienMenu = session?.vista ? `vista-${session.role}` : (session?.id || session?.role || null);
  const rolMenu = session?.role || "";
  const [menuTodas, setMenuTodas] = useState(() => { try { return JSON.parse(localStorage.getItem(LLAVES.menu) || "{}") || {}; } catch { return {}; } });
  const [menuAbierto, setMenuAbierto] = useState(null);   // null · "ver" · "acomodar"
  const [registrarAbierto, setRegistrarAbierto] = useState(false);   // la hoja de «+ Registrar»
  const prefsMenu = useMemo(() => prefsDe(menuTodas, quienMenu), [menuTodas, quienMenu]);
  const cambiarPrefsMenu = useCallback((fn, esAcomodo = true) => {
    if (!quienMenu) return;
    setMenuTodas(t => {
      const antes = prefsDe(t, quienMenu); let sale = fn(antes);
      // Cambiar el acomodo le pone la hora, para saber cuál gana entre dos aparatos.
      if (esAcomodo && sale !== antes) sale = sellarAcomodo(sale, new Date().toISOString());
      const n = conPrefs(t, quienMenu, sale);
      try { localStorage.setItem(LLAVES.menu, JSON.stringify(n)); } catch { /* si no cabe, se pierde el acomodo, no un dato */ }
      return n;
    });
  }, [quienMenu]);
  useEffect(() => { if (quienMenu && FUNCIONES[page]) cambiarPrefsMenu(p => anotarUso(p, page, new Date().toISOString()), false); }, [page, quienMenu, cambiarPrefsMenu]);
  // MODO CERRADO: la tableta de la nave se deja clavada en el checador. Quien
  // la tenga en la mano no puede salirse a otras pantallas del encargado; para
  // abrirla hace falta la clave que puso quien la cerró. Sobrevive a recargar.
  const [cerrado, setCerradoRaw] = useState(() => lsGet(LLAVES.checador) || null);
  const huellaDeClave = (c) => sha256Hex(new TextEncoder().encode("checador|" + String(c).trim()));
  const cerrarChecador = (clave) => {
    const c = String(clave || "").trim();
    if (!/^\d{4,8}$/.test(c)) return "La clave para abrir es de 4 a 8 números.";
    const estado = { huella: huellaDeClave(c), por: session?.nombre || "", desde: new Date().toISOString() };
    lsSet(LLAVES.checador, estado); setCerradoRaw(estado); return "";
  };
  const abrirChecador = (clave) => {
    if (!cerrado || huellaDeClave(clave) !== cerrado.huella) return false;
    try { localStorage.removeItem(LLAVES.checador); } catch { /* sin almacén */ }
    setCerradoRaw(null); return true;
  };
  const clavado = !!cerrado && ["admin", "encargado"].includes(session?.role);
  useEffect(() => { if (clavado && page !== "checador") setPage("checador"); }, [clavado, page]);

  // El checador tiene que servir sin señal. En los aparatos que no traen lector
  // de códigos (iPhone, iPad) el nuestro se baja aparte: se baja de una vez, con
  // señal, para que ya esté guardado cuando la tableta se quede sin internet.
  // La librería de Excel ya no viene en el archivo principal. A quien sí la usa se le baja sola, con señal y sin
  // estorbar el arranque, para que la tenga guardada cuando se quede sin internet.
  // Las pantallas que este perfil puede abrir se bajan solas a los pocos segundos de entrar con señal: así ya están
  // guardadas cuando el teléfono se quede sin internet. Las que su perfil no abre no se bajan en este teléfono.
  useEffect(() => {
    if (!session?.role || !online) return;
    const t = setTimeout(() => { precargar([...(PANTALLAS_DE[session.role] || []), ...(puedeMeterPaquetes(session, CUENTAS_DE_PAQUETES) ? [PAGINA_DE_PAQUETES] : [])]); }, 4000);
    return () => clearTimeout(t);
  }, [session?.role, online]);
  useEffect(() => {
    if (!["admin", "finanzas", "agronomo"].includes(session?.role) || !online) return;
    const t = setTimeout(() => { cargarXlsx().catch(() => {}); }, 15000);
    return () => clearTimeout(t);
  }, [session?.role, online]);
  useEffect(() => {
    if (!["admin", "encargado"].includes(session?.role) || !online) return;
    if (!("BarcodeDetector" in window)) import("jsqr").catch(() => {});
    import("qrcode-generator").catch(() => {});
  }, [session?.role, online]);
  // Que el acomodo siga a la persona: al entrar con cuenta se junta lo del
  // teléfono con lo guardado en la nube, y cada cambio de acomodo se sube.
  // Quien entra con PIN no tiene cuenta: su acomodo se queda en el teléfono.
  const cuentaMenu = session?.cuenta && !session?.vista && supabaseListo ? session.id : null;
  const menuSubido = useRef(null);      // lo último que se sabe que está en la nube
  useEffect(() => {
    if (!cuentaMenu || !online) return;
    let vivo = true; menuSubido.current = null;
    leerPreferencias(cuentaMenu).then(r => {
      if (!vivo || !r.ok) return;
      menuSubido.current = { datos: r.datos, usos: 0 };
      if (r.datos) cambiarPrefsMenu(local => mezclarPrefs(local, r.datos), false);
    });
    return () => { vivo = false; };
  }, [cuentaMenu, online, cambiarPrefsMenu]);
  useEffect(() => {
    if (!cuentaMenu || !online || !menuSubido.current) return;   // todavía no se sabe qué hay en la nube: no se pisa
    const usos = Object.values(prefsMenu.uso || {}).reduce((n, u) => n + (u?.n || 0), 0);
    // Lo visto de los tutoriales sube aunque nunca se haya acomodado nada (no lleva hora: se junta, no gana uno).
    const cambiaVistos = JSON.stringify(prefsMenu.vistos || {}) !== JSON.stringify(prefsDe({ x: menuSubido.current.datos }, "x").vistos);
    const cambioAcomodo = (!mismoAcomodo(prefsMenu, menuSubido.current.datos) && !!prefsMenu.cuando) || cambiaVistos;
    if (!cambioAcomodo && usos - menuSubido.current.usos < 15) return;
    const t = setTimeout(async () => {
      if (await guardarPreferencias(cuentaMenu, prefsMenu)) menuSubido.current = { datos: prefsMenu, usos };
    }, 1500);
    return () => clearTimeout(t);
  }, [cuentaMenu, online, prefsMenu]);
  const pantallaAncha = usePantallaAncha();
  // Las tarjetas que esta persona quitó de su inicio y que HOY tendrían algo que decir: se le ofrece volver a ponerlas
  // en «Tus accesos» y en el menú. Sólo se hace la cuenta de la que de verdad quitó.
  const tarjetasMenu = useMemo(() => {
    const quito = (id) => estaQuitada(prefsMenu, id) && TARJETAS[id].perfiles.includes(rolMenu);
    const estado = {};
    if (quito("preguntas")) { const f = cuantasFaltan(preguntasDe(data, { rol: rolMenu, hoy: today() })); estado.preguntas = f.cuantas; estado.delCampo = f.delCampo; }
    if (quito("empezar")) { const g = paraEmpezar({ parcelas: data.parcelas, siembras: data.siembras, trabajadores: data.trabajadores, encargados: data.encargados, eventos: data.eventos, actividades: data.actividades }); estado.empezar = !g.empezo && g.pasos.length > 0; }
    if (quito("hoy")) { const g = paraEmpezar({ parcelas: data.parcelas, siembras: data.siembras, trabajadores: data.trabajadores, encargados: data.encargados, eventos: data.eventos, actividades: data.actividades }); estado.hoy = g.empezo && (data.trabajadores || []).some(t => t && t.activo !== false && !t._porBaja); }
    if (quito("clima")) estado.clima = true;
    if (quito("explicar")) estado.explicar = porExplicar(data).length > 0;
    return tarjetasPorVolver(rolMenu, prefsMenu, estado);
  }, [rolMenu, prefsMenu, data]);
  const verComo = useCallback((rol, persona) => {
    const r = sesionDeVista(sesionReal, { rol, persona });
    if (!r.ok) return r;
    setVista(r.sesion); setMenuAbierto(null); setPageRaw("home"); setNavParam(null); window.scrollTo(0, 0);
    return r;
  }, [sesionReal]);
  const conPaquetes = useMemo(() => puedeMeterPaquetes(session, CUENTAS_DE_PAQUETES), [session]);
  useEffect(() => { if (session && page === PAGINA_DE_PAQUETES && !conPaquetes) setPage("home"); }, [session, page, conPaquetes, setPage]);
  const ctxMenu = useMemo(() => ({
    rol: rolMenu, prefs: prefsMenu, cambiar: cambiarPrefsMenu, pagina: page, conCuenta: !!(session?.cuenta && supabaseListo), tarjetas: tarjetasMenu,
    ir: (id) => { setMenuAbierto(null); setPage(id); },
    abrir: (acomodar) => setMenuAbierto(acomodar ? "acomodar" : "ver"), cerrar: () => setMenuAbierto(null),
    verComo: puedeVerComo(session) ? { data, entrar: verComo } : null,
    loDeClaude: conPaquetes ? () => { setMenuAbierto(null); setPage(PAGINA_DE_PAQUETES); } : null,
  }), [rolMenu, prefsMenu, cambiarPrefsMenu, page, session, tarjetasMenu, data, verComo, conPaquetes, setPage]);

  if (!session) return <div className="agro-root"><style>{CSS}</style><AvisoVersionNueva /><LoginScreen data={data} add={add} upd={upd} onLogin={setSession} vinculo={vinculo} eventosListos={eventosListos} cerradaSola={cerradaSola} /></div>;

  const isAdmin = session.role === "admin";
  const isCuad = session.role === "cuadrilla";
  const isEncargado = session.role === "encargado";
  const isTrab = session.role === "trabajador";
  // El único trabajador que pasa lista de otros es el cabo que nombró un administrador.
  const esCaboSesion = isTrab && !!((data.trabajadores || []).find(t => t.id === session.id) || {}).cabo;
  const isAgronomo = session.role === "agronomo";
  const isDueno = session.role === "dueno";
  const isFinanzas = session.role === "finanzas";
  const isExterno = session.role === "externo";
  const isBodega = session.role === "bodega";
  const navA = [
    { id: "home", icon: "📊", label: "Inicio" },
    { id: "movimientos", icon: "🗂️", label: "Movimientos" },
    { id: "reportes", icon: "📈", label: "Reportes" },
    { id: "contabilidad", icon: "💵", label: "Finanzas" },
    { id: "inventario", icon: "📦", label: "Inventario" },
  ];
  const navE = [
    { id: "home", icon: "🧰", label: "Inicio" },
    { id: "tareas", icon: "✅", label: "Tareas" },
    { id: "personal", icon: "👷", label: "Personal" },
    { id: "caja", icon: "💵", label: "Caja" },
  ];
  const navAg = [
    { id: "home", icon: "🌿", label: "Inicio" },
    { id: "aplicaciones", icon: "🧪", label: "Aplicaciones" },
    { id: "panel-parcelas", icon: "🌾", label: "Parcelas" },
    { id: "reporte", icon: "⚠️", label: "Reportar" },
  ];
  const navD = [
    { id: "home", icon: "👔", label: "Inicio" },
    { id: "panel-financiero", icon: "💰", label: "Dinero" },
    { id: "reportes", icon: "📈", label: "Reportes" },
    { id: "panel-parcelas", icon: "🌾", label: "Parcelas" },
  ];
  const navF = [
    { id: "home", icon: "💵", label: "Inicio" },
    { id: "solicitudes", icon: "🛒", label: "Compras" },
    { id: "deudas", icon: "🏦", label: "Deudas" },
    { id: "panel-financiero", icon: "📅", label: "¿Cómo vamos?" },
    { id: "contabilidad", icon: "📊", label: "Finanzas" },
  ];
  const navT = [
    { id: "home", icon: "✏️", label: "Registrar" },
    { id: "mis", icon: "📋", label: "Mis Días" },
    { id: "compras", icon: "🧾", label: "Compras" },
    { id: "reporte", icon: "⚠️", label: "Reportar" },
  ];
  const navExt = [
    { id: "home", icon: "✏️", label: "Registrar" },
    { id: "mis", icon: "📋", label: "Mis Días" },
    { id: "reporte", icon: "⚠️", label: "Reportar" },
  ];
  const navBase = isBodega ? [{ id: "home", icon: "🛒", label: "Vender" }] : isAdmin ? navA : isEncargado ? navE : isAgronomo ? navAg : isDueno ? navD : isFinanzas ? navF : isExterno ? navExt : navT;
  // El primer botón es el inicio de ese perfil; los demás los escoge la persona.
  const nav = [navBase[0], ...barraDe(rolMenu, prefsMenu).map(x => ({ id: x.id, icon: x.icono, label: x.corto }))];
  // La bodega tiene una sola pantalla: no hay menú que abrir.
  const conMenu = !isBodega && necesitaMenu(rolMenu, prefsMenu);
  const pendBadge = alertas.filter(a => a.tipo === "red").length + data.incidencias.filter(i => i.estado === "pendiente").length + (data.compras || []).filter(c => c.estado === "pendiente").length + (data.actividades || []).filter(a => a.estado === "pendiente_aprobacion").length;
  const tareasPend = (data.tareas || []).filter(t => t.estado === "pendiente" && t.asignadoA === session.id).length;

  return (
    <div className="agro-root">
      <style>{CSS}</style>
      <div className="app">
        {!pantallaAncha && <BarraDeLaApp session={session} enLinea={online} porSubir={pending.length + Math.max(porRescatar, tardan)} noSubieron={(fallidas || []).length} alBuscar={conMenu && !clavado ? () => { setMenuAbierto("buscar"); window.scrollTo(0, 0); } : null} />}
        {/* La franja va DESPUÉS de la barra: las dos se pegan arriba y la franja lee el alto de la barra. Al revés,
            la franja dejaba su hueco arriba y tapaba la barra (14 dic, visto en el teléfono de Luis). */}
        {session.vista && <FranjaDeVista session={session} alVolver={cerrarSesion} />}
        <AvisoVersionNueva porSubir={pending.length} />
        <DeshacerReciente data={rawData} upd={upd} session={session} anotar={anotarEnBitacora} />
        {guardadoFallo && (
          <div className="sync-bar" style={{ background: "rgba(232,90,82,.16)", color: "var(--red)", fontWeight: 700 }}>
            <span><Ic e="⚠️" /></span><span>Este teléfono NO está guardando (memoria llena). No cierres la app: avisa al administrador y descarga un respaldo.</span>
          </div>
        )}
        {(() => {
          // Capturas que no han subido porque ninguna cuenta está ligada aquí.
          const plan = planDeSubida({ nubeConfigurada: supabaseListo, enLinea: online, hayCuenta: !sinCuenta, pendientes: pending.length });
          return plan.motivo === "sin_cuenta" ? (
            <div className="sync-bar" style={{ background: "rgba(232,168,56,.16)", color: "var(--gold)", fontWeight: 600 }}>
              <span><Ic e="⚠️" /></span><span>{plan.dice}</span>
            </div>
          ) : null;
        })()}
        {(() => {
          // El medidor sólo habla cuando hay algo que decir, y sólo a quien puede hacer algo.
          const e = estadoDeConsumo(consumo);
          if (!consumo || !(e.peor === "alto" || e.peor === "lleno") || !["admin", "finanzas", "dueno"].includes(session?.role)) return null;
          return (
            <div className="sync-bar" style={{ background: e.peor === "lleno" ? "rgba(232,90,82,.16)" : "rgba(232,168,56,.16)", color: e.peor === "lleno" ? "var(--red)" : "var(--gold)", fontWeight: 600 }}>
              <span><Ic e="⚠️" /></span><span>{e.peor === "lleno" ? "Se llegó al tope del plan. " : "El plan se está llenando. "}{e.dice}</span>
            </div>
          );
        })()}
        {sinSubir.noSuben > 0 && (
          <div className="sync-bar" style={{ background: "rgba(232,168,56,.16)", color: "var(--gold)", fontWeight: 600 }}>
            <span><Ic e="⚠️" /></span><span>{sinSubir.noSuben} foto(s) pesan demasiado para subir. Siguen guardadas en este teléfono; hay que volver a tomarlas.</span>
          </div>
        )}
        {!online && (
          <div className="offline-bar">
            <span><Ic e="📵" /></span><span>Sin conexión — guardando localmente</span>
            {pending.length > 0 && <span className="badge badge-red" style={{ marginLeft: "auto" }}>{pending.length}</span>}
          </div>
        )}
        {online && pending.length > 0 && (
          <div className="sync-bar"><span className="spinner" style={{ width: 14, height: 14, borderWidth: 2 }} /><span>{reintentando ? `${pending.length} registro(s) por subir. No hubo respuesta; se reintenta solo cada medio minuto. Siguen guardados aquí.` : `Sincronizando ${pending.length} registro(s)...`}</span></div>
        )}
        {justSynced && <div className="online-bar"><span><Ic e="✅" /></span><span>Datos sincronizados correctamente</span></div>}
        {fallidas && fallidas.length > 0 && (
          <div className="sync-bar" style={{ background: "rgba(232,90,82,.12)", color: "var(--red)", cursor: "pointer" }}
               onClick={async () => { const oc = fallidas.filter(f => f.ocupado); if (oc.length) { avisar(`${oc.length} registro(s) no subieron porque en la nube ya existe OTRO registro con el mismo identificador (${oc.map(f => f.sec).join(", ")}). No se sobrescribió nada y lo tuyo sigue guardado en este teléfono: en la siguiente sincronización se le da un identificador nuevo y sube solo. Si el aviso sigue mañana, avisa al administrador.`); if (oc.length === fallidas.length) return; } if ((await preguntar(`Hay ${fallidas.length} registro(s) que no se pudieron subir a la nube (quizá faltó crear una tabla en Supabase, o hubo un problema de red). No se han perdido. ¿Reintentar ahora?`))) reintentarFallidas(); }}>
            <span><Ic e="⚠️" /></span><span>{fallidas.length} registro(s) sin subir — toca para reintentar</span>
          </div>
        )}
        {/* Lo que NO se pudo bajar de la nube. Se dice en pantalla porque si no,
            los reportes de esas tablas se calculan sin esos datos y salen igual
            de tranquilos: un dato que falta no es un cero. */}
        {avisosLectura.fallas.length > 0 && (
          <div className="sync-bar" style={{ background: "rgba(232,90,82,.12)", color: "var(--red)", cursor: "pointer" }}
               onClick={() => avisar(
                 avisosLectura.fallas[0].tabla === "todo"
                   ? `No se pudo leer nada de la nube (${avisosLectura.fallas[0].mensaje}).\n\nLo que estás viendo es SOLO lo que este aparato tenía guardado. Los totales pueden estar incompletos.`
                   : `No se pudieron leer estas tablas de la nube:\n\n${avisosLectura.fallas.map(f => `• ${f.tabla} — ${f.mensaje}`).join("\n")}\n\nLos totales que dependan de ellas están calculados SIN esos datos. No es que estén en cero: es que no se pudieron leer.`
               )}>
            <span><Ic e="⚠️" /></span>
            <span>{avisosLectura.fallas[0].tabla === "todo"
              ? "No se leyó la nube — estás viendo solo lo de este aparato"
              : `${avisosLectura.fallas.length} tabla(s) no se pudieron leer — los totales están incompletos`}</span>
          </div>
        )}
        {avisosLectura.fallas.length === 0 && avisosLectura.topes.length > 0 && (
          <div className="sync-bar" style={{ background: "rgba(230,160,40,.12)", color: "var(--gold)", cursor: "pointer" }}
               onClick={() => avisar(
                 `Estas tablas traen sólo los registros más recientes, porque ya llegaron a su tope de lectura:\n\n${avisosLectura.topes.map(t => `• ${t.tabla} — se bajaron ${t.tope}${t.hay ? ` de ${t.hay}` : ""}`).join("\n")}\n\nHay más historial en la nube que no está en este aparato. Los reportes que abarquen fechas viejas no lo incluyen.`
               )}>
            <span><Ic e="⚠️" /></span>
            <span>{avisosLectura.topes.length} tabla(s) llegaron al tope — hay historial que no se bajó</span>
          </div>
        )}
        {/* En el teléfono las pestañas de la familia viven FUERA de `.screen`: así sí se quedan pegadas bajo la barra. */}
        <div className="screen">
          {session && estadoDelReloj(reloj, Date.now()).clase === "mal" && <div className="section-pad" style={{ paddingBottom: 0 }}><div className="card" style={{ borderColor: "var(--gold)" }}><div className="text-sm">{estadoDelReloj(reloj, Date.now()).dice}</div></div></div>}
          {session && page === "home" && <AvisoEntregas data={data} session={session} onNav={setPage} />}
          {session && page === "home" && <AvisoCompras data={data} session={session} onNav={setPage} />}
          {session && page === "home" && <AvisoSalarioMinimo data={data} session={session} onNav={setPage} />}
          {session && page === "home" && <Recordatorios data={data} session={session} onNav={setPage} onIr={irCon} />}
          {session && page === "home" && <AvisoGastoIA session={session} />}
          <MenuCtx.Provider value={ctxMenu}>
          {session && !clavado && page !== "home" && <TutorialDePantalla pantalla={page} data={data} add={add} session={session} />}
          <ErrorBoundary key={`${session.role}-${page}`} onReset={() => { setSession(null); setPage("home"); setNavParam(null); }}>
            {import.meta.env.DEV && page === "__tronar" && <TronarAProposito />}
            {conPaquetes && page === PAGINA_DE_PAQUETES && <LoDeClaude data={data} crudos={rawData} add={add} upd={upd} del={del} anotar={anotarEnBitacora} bajar={bajarYa} session={session} onClose={() => setPage("home")} />}
            {isAdmin && <>
              {page === "caja-bodega" && <CajaBodega data={data} add={add} session={session} onClose={() => setPage("home")} />}
              {page === "visitas" && <Visitas data={data} add={add} session={session} onClose={() => setPage("home")} />}
              {page === "riego" && <Riego parcelaInicial={navParam?.parcelaId} data={data} add={add} upd={upd} session={session} onClose={() => setPage("home")} />}
              {page === "maquinas" && <Maquinas key={navParam?.vez || 0} data={data} add={add} upd={upd} del={del} session={session} onNav={setPage} abrirEn={navParam?.tab} />}
              {page === "nutricion" && <Nutricion data={data} add={add} upd={upd} session={session} onClose={() => setPage("home")} />}
              {page === "salidas" && <SalidasBascula data={data} add={add} upd={upd} session={session} hojaInicial={navParam?.hojaDeEnvios} onClose={() => setPage("home")} />}
              {page === "home" && <AdminHome data={data} alertas={alertas} onNav={setPage} onIr={irCon} onLogout={cerrarSesion} pending={pending} online={online} add={add} upd={upd} session={session} />}
              {page === "movimientos" && <AdminMovimientos data={data} upd={upd} del={del} cancelar={cancelar} reactivar={reactivar} />}
              {page === "reportes" && <AdminReportes data={data} navParam={navParam} setNavParam={setNavParam} add={add} upd={upd} session={session} />}
              {page === "contabilidad" && <AdminContabilidad data={data} add={add} upd={upd} del={del} cancelar={cancelar} reactivar={reactivar} setInv={setInv} onNav={setPage} onIr={irCon} session={session} />}
              {page === "importar" && <ImportarDocumentos key={navParam?.vez || 0} abrirEn={navParam?.tab} data={data} add={add} upd={upd} anotar={anotarEnBitacora} session={session} onIrCon={irCon} onClose={() => setPage("home")} />}
              {page === "papeles" && <BuzonPapeles data={data} add={add} upd={upd} setInv={setInv} session={session} almacenDe={navParam?.almacenDe} compartido={compartido} onClose={() => setPage("home")} />}
              {page === "banco" && <EstadoDeCuenta data={data} add={add} upd={upd} session={session} onClose={() => setPage("home")} />}
              {page === "socios" && <SociosYBolsas data={data} add={add} upd={upd} session={session} onClose={() => setPage("home")} />}
              {page === "pos" && <PuntoDeVenta data={data} add={add} upd={upd} session={session} onClose={() => setPage("home")} />}
              {page === "cuenta-socios" && <CuentaSocios data={data} add={add} upd={upd} session={session} onClose={() => setPage("home")} />}
              {page === "aldia" && <AlDia data={data} onClose={() => setPage("home")} />}
              {page === "ganado" && <Ganado data={data} add={add} upd={upd} session={session} onClose={() => setPage("home")} />}
              {page === "bitacora" && <Bitacora data={data} session={session} onClose={() => setPage("home")} />}
              {page === "vales" && <AlmacenVales data={data} add={add} upd={upd} setInv={setInv} session={session} onClose={() => setPage("home")} />}
              {page === "entregas" && <EntregasAlmacen data={data} add={add} upd={upd} session={session} onNav={setPage} onClose={() => setPage("home")} />}
              {page === "fito" && <HojaDeFito data={data} add={add} upd={upd} session={session} onClose={() => setPage("home")} />}
              {page === "chat" && <ChatDelRancho data={data} add={add} upd={upd} session={session} abrir={desdeAviso} onIr={irCon} onClose={() => setPage("home")} />}
              {page === "dron" && <RecorridoDron data={data} add={add} upd={upd} session={session} onClose={() => setPage("home")} />}
              {page === "eldia" && <ElDia key={navParam?.vez || 0} data={data} add={add} upd={upd} session={session} abrirEn={navParam?.tab} fechaInicial={navParam?.fecha} abrirHorario={!!navParam?.horario} onClose={() => setPage("home")} />}
              {page === "proveedores" && <AdminProveedores data={data} add={add} upd={upd} del={del} cancelar={cancelar} reactivar={reactivar} session={session} onBack={() => setPage("contabilidad")} />}
              {page === "inventario" && <AdminInventario data={data} add={add} upd={upd} del={del} setInv={setInv} session={session} />}
              {page === "equipo" && <AdminEquipo data={data} add={add} upd={upd} del={del} session={session} onNav={irCon} onBack={() => setPage("home")} />}
              {page === "aprobacion-externos" && <AprobacionExternos data={data} upd={upd} session={session} onBack={() => setPage("home")} />}
              {page === "parcelas" && <AdminParcelas data={data} add={add} upd={upd} del={del} session={session} onBack={() => setPage("home")} />}
              {page === "registrar-actividad" && <RegistroActividadAdmin parcelaInicial={navParam?.parcelaId} data={data} add={add} upd={upd} setInv={setInv} session={session} onClose={() => setPage("home")} />}
              {page === "registro-masivo" && <RegistroMasivo data={data} add={add} upd={upd} setInv={setInv} session={session} onClose={() => setPage("home")} />}
              {page === "cosechas" && <GestionCosechas data={data} add={add} upd={upd} del={del} session={session} onClose={() => setPage("home")} />}
              {page === "ciclos" && <GestionCiclos data={data} add={add} upd={upd} del={del} session={session} onClose={() => setPage("home")} />}
              {page === "calendario" && <CalendarioCultivos data={data} add={add} upd={upd} del={del} session={session} onClose={() => setPage("home")} />}
              {page === "panel-parcelas" && <PanelParcelas abrir={navParam?.parcelaId} onIrCon={irCon} data={data} add={add} upd={upd} del={del} session={session} onClose={() => setPage("home")} onNav={setPage} />}
              {page === "mapa" && <MapaAgricola onIrCon={irCon} data={data} add={add} upd={upd} session={session} onClose={() => setPage("home")} onNav={setPage} />}
              {page === "asistencia" && <PaseLista data={data} add={add} upd={upd} session={session} onClose={() => setPage("home")} />}
              {page === "resumen" && <ResumenSemanal data={data} onClose={() => setPage("home")} />}
              {page === "respaldo" && <RespaldoDatos data={data} crudos={rawData} setData={setData} add={add} session={session} pendientes={pending.length} onClose={() => setPage("home")} />}
              {page === "checador" && <Checador data={data} add={add} session={session} onNav={setPage} onIr={irCon} onClose={() => setPage("home")} listo={eventosListos} cerrado={clavado ? cerrado : null} onCerrar={cerrarChecador} onAbrir={abrirChecador} />}
              {page === "credenciales" && <Credenciales data={data} upd={upd} session={session} onClose={() => setPage("home")} />}
              {page === "reparto" && <Reparto data={data} add={add} session={session} onNav={setPage} onClose={() => setPage("home")} />}
              {page === "cuadrillas-dia" && <CuadrillasDelDia data={data} add={add} upd={upd} session={session} onClose={() => setPage("home")} />}
              {page === "mano-obra" && <ManoDeObra data={data} add={add} session={session} onClose={() => setPage("home")} />}
              {page === "jornadas" && <Jornadas data={data} add={add} upd={upd} session={session} onNav={setPage} onClose={() => setPage("home")} />}
              {page === "arranque" && <ArranqueLimpio data={data} add={add} upd={upd} setInv={setInv} session={session} abrirEn={navParam?.tab} onClose={() => setPage("home")} />}
              {page === "organizacion" && <Organizacion data={data} add={add} upd={upd} session={session} onClose={() => setPage("home")} />}
              {page === "seguridad" && <PanelSeguridad data={data} add={add} upd={upd} session={session} onClose={() => setPage("home")} />}
              {page === "panel-financiero" && <ComoVamos data={data} rol={session.role} onClose={() => setPage("home")} />}
              {page === "subir-nube" && <SubirCatalogos data={data} add={add} session={session} onClose={() => setPage("home")} />}
              {page === "solicitudes" && <SolicitudesCompra data={data} add={add} upd={upd} del={del} setInv={setInv} aplicarLote={aplicarLote} session={session} onClose={() => setPage("home")} />}
              {page === "operacion" && <PanelOperacion data={data} onClose={() => setPage("home")} onVerParcela={() => setPage("calendario")} />}
              {/* Funciones de gestión heredadas de otros perfiles (el admin puede todo) */}
              {page === "indicaciones" && <AgronomoIndicaciones data={data} add={add} upd={upd} del={del} setInv={setInv} session={session} onClose={() => setPage("home")} />}
              {page === "aplicaciones" && <GestionAplicaciones parcelaInicial={navParam?.parcelaId} data={data} add={add} upd={upd} del={del} setInv={setInv} session={session} dicho={navParam?.dicho || ""} onClose={() => setPage("home")} />}
              {page === "compras-insumos" && <AgronomoCompras data={data} add={add} upd={upd} del={del} setInv={setInv} session={session} onClose={() => setPage("home")} />}
              {page === "deudas" && <GestionDeudas data={data} add={add} upd={upd} del={del} cancelar={cancelar} reactivar={reactivar} session={session} onClose={() => setPage("home")} />}
              {page === "proyeccion" && <ProyeccionSemanal data={data} onClose={() => setPage("home")} />}
              {page === "tareas" && <EncargadoTareas data={data} add={add} upd={upd} del={del} session={session} />}
              {page === "personal" && <EncargadoPersonal data={data} add={add} upd={upd} del={del} cancelar={cancelar} reactivar={reactivar} session={session} />}
              {page === "caja" && <EncargadoCaja data={data} add={add} upd={upd} del={del} cancelar={cancelar} reactivar={reactivar} session={session} />}
              {/* Vistas de trabajador (para que el admin pueda ver/probar lo que ve el personal) */}
              {page === "mis" && <TrabHistorial data={data} add={add} upd={upd} session={session} onLogout={() => setPage("home")} />}
              {page === "compras" && <TrabCompras data={data} add={add} setInv={setInv} session={session} online={online} onLogout={() => setPage("home")} />}
              {page === "reporte" && <TrabReporte data={data} add={add} session={session} onLogout={() => setPage("home")} />}
              {page === "variedades" && <GestionVariedades data={data} add={add} upd={upd} session={session} onClose={() => setPage("home")} />}
              {page === "reporte-variedades" && <ReporteVariedades data={data} onClose={() => setPage("home")} />}
              {page === "contpaqi" && <ExportarContPAQi data={data} upd={upd} add={add} session={session} onClose={() => setPage("home")} />}
              {page === "embarque" && <EmbarqueAjo data={data} add={add} upd={upd} session={session} onClose={() => setPage("home")} />}
              {page === "terminados" && <InventarioTerminado data={data} add={add} upd={upd} session={session} onClose={() => setPage("home")} />}
              {page === "consignaciones" && <Consignaciones data={data} add={add} upd={upd} session={session} onClose={() => setPage("home")} />}
              {page === "corrida" && <CorridaAjo data={data} add={add} upd={upd} session={session} onClose={() => setPage("home")} />}
              {page === "estibas" && <Estibas data={data} add={add} upd={upd} session={session} onClose={() => setPage("home")} />}
              {page === "nomina" && <NominaSemanal data={data} add={add} upd={upd} session={session} onIr={irCon} irA={navParam} onClose={() => setPage("home")} />}
              {page === "pase-lista" && <PaseLista data={data} add={add} upd={upd} session={session} onClose={() => setPage("home")} />}
              {page === "comercializacion" && <ReporteComercializacion data={data} onClose={() => setPage("home")} />}
              {page === "rendimiento-parcelas" && <RendimientoParcelas data={data} onClose={() => setPage("home")} />}
            </>}
            {/* La bodega: su inicio ES el punto de venta (hoja 65). */}
            {isBodega && <>
              {(page === "home" || page === "pos") && <PuntoDeVenta data={data} add={add} upd={upd} session={session} onSalir={cerrarSesion} />}
            </>}
            {isEncargado && <>
              {page === "visitas" && <Visitas data={data} add={add} session={session} onClose={() => setPage("home")} />}
              {page === "riego" && <Riego parcelaInicial={navParam?.parcelaId} data={data} add={add} upd={upd} session={session} onClose={() => setPage("home")} />}
              {page === "maquinas" && <Maquinas key={navParam?.vez || 0} data={data} add={add} upd={upd} del={del} session={session} onNav={setPage} abrirEn={navParam?.tab} />}
              {page === "salidas" && <SalidasBascula data={data} add={add} upd={upd} session={session} hojaInicial={navParam?.hojaDeEnvios} onClose={() => setPage("home")} />}
              {page === "home" && <EncargadoHome data={data} session={session} onNav={setPage} onIr={irCon} onLogout={cerrarSesion} online={online} />}
              {page === "checador" && <Checador data={data} add={add} session={session} onNav={setPage} onIr={irCon} onClose={() => setPage("home")} listo={eventosListos} cerrado={clavado ? cerrado : null} onCerrar={cerrarChecador} onAbrir={abrirChecador} />}
              {page === "credenciales" && <Credenciales data={data} upd={upd} session={session} onClose={() => setPage("home")} />}
              {page === "reparto" && <Reparto data={data} add={add} session={session} onNav={setPage} onClose={() => setPage("home")} />}
              {page === "cuadrillas-dia" && <CuadrillasDelDia data={data} add={add} upd={upd} session={session} onClose={() => setPage("home")} />}
              {page === "jornadas" && <Jornadas data={data} add={add} upd={upd} session={session} onNav={setPage} onClose={() => setPage("home")} />}
              {page === "tareas" && <EncargadoTareas data={data} add={add} upd={upd} del={del} session={session} />}
              {page === "personal" && <EncargadoPersonal data={data} add={add} upd={upd} del={del} cancelar={cancelar} reactivar={reactivar} session={session} />}
              {page === "caja" && <EncargadoCaja data={data} add={add} upd={upd} del={del} cancelar={cancelar} reactivar={reactivar} session={session} />}
              {page === "papeles" && <BuzonPapeles data={data} add={add} upd={upd} setInv={setInv} session={session} almacenDe={navParam?.almacenDe} compartido={compartido} onClose={() => setPage("home")} />}
              {page === "ganado" && <Ganado data={data} add={add} upd={upd} session={session} onClose={() => setPage("home")} />}
              {page === "bitacora" && <Bitacora data={data} session={session} onClose={() => setPage("home")} />}
              {page === "vales" && <AlmacenVales data={data} add={add} upd={upd} setInv={setInv} session={session} onClose={() => setPage("home")} />}
              {page === "entregas" && <EntregasAlmacen data={data} add={add} upd={upd} session={session} onNav={setPage} onClose={() => setPage("home")} />}
              {page === "fito" && <HojaDeFito data={data} add={add} upd={upd} session={session} onClose={() => setPage("home")} />}
              {page === "chat" && <ChatDelRancho data={data} add={add} upd={upd} session={session} abrir={desdeAviso} onIr={irCon} onClose={() => setPage("home")} />}
              {page === "dron" && <RecorridoDron data={data} add={add} upd={upd} session={session} onClose={() => setPage("home")} />}
              {page === "mapa" && <MapaAgricola onIrCon={irCon} data={data} add={add} upd={upd} session={session} onClose={() => setPage("home")} onNav={setPage} />}
              {page === "eldia" && <ElDia key={navParam?.vez || 0} data={data} add={add} upd={upd} session={session} abrirEn={navParam?.tab} fechaInicial={navParam?.fecha} abrirHorario={!!navParam?.horario} onClose={() => setPage("home")} />}
              {page === "registrar-actividad" && <RegistroActividadAdmin parcelaInicial={navParam?.parcelaId} data={data} add={add} upd={upd} setInv={setInv} session={session} onClose={() => setPage("home")} />}
              {page === "registro-masivo" && <RegistroMasivo data={data} add={add} upd={upd} setInv={setInv} session={session} onClose={() => setPage("home")} />}
              {page === "cosechas" && <GestionCosechas data={data} add={add} upd={upd} del={del} session={session} onClose={() => setPage("home")} />}
              {page === "asistencia" && <PaseLista data={data} add={add} upd={upd} session={session} onClose={() => setPage("home")} />}
              {page === "aprobacion-externos" && <AprobacionExternos data={data} upd={upd} session={session} onBack={() => setPage("home")} />}
              {page === "solicitudes" && <SolicitudesCompra data={data} add={add} upd={upd} del={del} setInv={setInv} aplicarLote={aplicarLote} session={session} onClose={() => setPage("home")} />}
              {page === "operacion" && <PanelOperacion data={data} onClose={() => setPage("home")} />}
              {page === "panel-parcelas" && <PanelParcelas abrir={navParam?.parcelaId} onIrCon={irCon} data={data} add={add} upd={upd} del={del} session={session} onClose={() => setPage("home")} onNav={setPage} />}
              {page === "estibas" && <Estibas data={data} add={add} upd={upd} session={session} onClose={() => setPage("home")} />}
              {page === "corrida" && <CorridaAjo data={data} add={add} upd={upd} session={session} onClose={() => setPage("home")} />}
              {page === "pase-lista" && <PaseLista data={data} add={add} upd={upd} session={session} onClose={() => setPage("home")} />}
            </>}
            {isTrab && <>
              {page === "home" && <TrabReg data={data} add={add} upd={upd} setInv={setInv} session={session} online={online} onLogout={cerrarSesion} onNav={setPage} />}
              {page === "mis" && <TrabHistorial data={data} add={add} upd={upd} session={session} onLogout={cerrarSesion} />}
              {page === "compras" && <TrabCompras data={data} add={add} setInv={setInv} session={session} online={online} onLogout={cerrarSesion} />}
              {page === "pase-lista" && (esCaboSesion ? <PaseLista data={data} add={add} upd={upd} session={session} onClose={() => setPage("home")} />
                : <div><div className="top-bar"><button className="btn-ghost" onClick={() => setPage("home")}>‹</button><h2>Pase de lista</h2></div>
                  <div className="section-pad"><div className="card"><div className="text-sm">La asistencia de los demás la marca un encargado o el cabo que nombre un administrador.</div>
                    <div className="text-xs text-muted mt-2">Tu entrada y tu salida las registras en el checador.</div></div></div></div>)}
              {page === "reporte" && <TrabReporte data={data} add={add} session={session} onLogout={cerrarSesion} />}
              {page === "solicitudes" && <SolicitudesCompra data={data} add={add} upd={upd} del={del} setInv={setInv} aplicarLote={aplicarLote} session={session} onClose={() => setPage("home")} />}
            </>}
            {isCuad && <>
              {page === "home" && <CuadrillaReg data={data} add={add} upd={upd} setInv={setInv} session={session} online={online} onLogout={cerrarSesion} />}
              {page === "mis" && <CuadHistorial data={data} upd={upd} session={session} onLogout={cerrarSesion} />}
              {page === "compras" && <TrabCompras data={data} add={add} setInv={setInv} session={session} online={online} onLogout={cerrarSesion} />}
              {page === "reporte" && <TrabReporte data={data} add={add} session={session} onLogout={cerrarSesion} />}
            </>}
            {isExterno && <>
              {page === "home" && <ExternoReg data={data} add={add} setInv={setInv} session={session} online={online} onLogout={cerrarSesion} />}
              {page === "mis" && <ExternoHistorial data={data} session={session} onLogout={cerrarSesion} />}
              {page === "reporte" && <TrabReporte data={data} add={add} session={session} onLogout={cerrarSesion} />}
            </>}
            {isAgronomo && <>
              {page === "visitas" && <Visitas data={data} add={add} session={session} onClose={() => setPage("home")} />}
              {/* El agrónomo también ve los costos (Luis, 9 dic; hoja 63). Sólo para ver. */}
              {page === "cuenta-socios" && <CuentaSocios data={data} add={add} upd={upd} session={session} onClose={() => setPage("home")} />}
              {page === "panel-financiero" && <ComoVamos data={data} rol={session.role} onClose={() => setPage("home")} />}
              {page === "reportes" && <AdminReportes data={data} upd={upd} soloLectura={true} session={session} />}
              {page === "riego" && <Riego parcelaInicial={navParam?.parcelaId} data={data} add={add} upd={upd} session={session} onClose={() => setPage("home")} />}
              {page === "nutricion" && <Nutricion data={data} add={add} upd={upd} session={session} onClose={() => setPage("home")} />}
              {page === "salidas" && <SalidasBascula data={data} add={add} upd={upd} session={session} hojaInicial={navParam?.hojaDeEnvios} onClose={() => setPage("home")} />}
              {page === "chat" && <ChatDelRancho data={data} add={add} upd={upd} session={session} abrir={desdeAviso} onIr={irCon} onClose={() => setPage("home")} />}
              {page === "home" && <AgronomoHome data={data} session={session} onNav={setPage} onLogout={cerrarSesion} online={online} add={add} upd={upd} />}
              {page === "aplicaciones" && <GestionAplicaciones parcelaInicial={navParam?.parcelaId} data={data} add={add} upd={upd} del={del} setInv={setInv} session={session} dicho={navParam?.dicho || ""} onClose={() => setPage("home")} />}
              {page === "calendario" && <CalendarioCultivos data={data} add={add} upd={upd} del={del} session={session} onClose={() => setPage("home")} />}
              {page === "panel-parcelas" && <PanelParcelas abrir={navParam?.parcelaId} onIrCon={irCon} data={data} add={add} upd={upd} del={del} session={session} onClose={() => setPage("home")} onNav={setPage} />}
              {page === "mapa" && <MapaAgricola onIrCon={irCon} data={data} add={add} upd={upd} session={session} onClose={() => setPage("home")} onNav={setPage} />}
              {page === "indicaciones" && <AgronomoIndicaciones data={data} add={add} upd={upd} del={del} setInv={setInv} session={session} onClose={() => setPage("home")} />}
              {page === "compras-insumos" && <AgronomoCompras data={data} add={add} upd={upd} del={del} setInv={setInv} session={session} onClose={() => setPage("home")} />}
              {page === "reporte" && <TrabReporte data={data} add={add} session={session} onLogout={cerrarSesion} />}
              {page === "solicitudes" && <SolicitudesCompra data={data} add={add} upd={upd} del={del} setInv={setInv} aplicarLote={aplicarLote} session={session} onClose={() => setPage("home")} />}
              {page === "operacion" && <PanelOperacion data={data} onClose={() => setPage("home")} />}
              {page === "variedades" && <GestionVariedades data={data} add={add} upd={upd} session={session} onClose={() => setPage("home")} />}
              {page === "reporte-variedades" && <ReporteVariedades data={data} onClose={() => setPage("home")} />}
              {page === "rendimiento-parcelas" && <RendimientoParcelas data={data} onClose={() => setPage("home")} />}
            </>}
            {isDueno && <>
              {page === "caja-bodega" && <CajaBodega data={data} add={add} session={session} onClose={() => setPage("home")} />}
              {page === "riego" && <Riego parcelaInicial={navParam?.parcelaId} data={data} add={add} upd={upd} session={session} onClose={() => setPage("home")} />}
              {page === "maquinas" && <Maquinas key={navParam?.vez || 0} data={data} add={add} upd={upd} del={del} session={session} onNav={setPage} abrirEn={navParam?.tab} />}
              {page === "nutricion" && <Nutricion data={data} add={add} upd={upd} session={session} onClose={() => setPage("home")} />}
              {page === "salidas" && <SalidasBascula data={data} add={add} upd={upd} session={session} hojaInicial={navParam?.hojaDeEnvios} onClose={() => setPage("home")} />}
              {page === "chat" && <ChatDelRancho data={data} add={add} upd={upd} session={session} abrir={desdeAviso} onIr={irCon} onClose={() => setPage("home")} />}
              {page === "mano-obra" && <ManoDeObra data={data} add={add} session={session} onClose={() => setPage("home")} />}
              {page === "home" && <DuenoHome data={data} session={session} onNav={setPage} onLogout={cerrarSesion} />}
              {/* Dirección también participa (Luis, 9 dic; hoja 63): recorridos, tareas y pedir compras. */}
              {page === "cuenta-socios" && <CuentaSocios data={data} add={add} upd={upd} session={session} onClose={() => setPage("home")} />}
              {page === "visitas" && <Visitas data={data} add={add} session={session} onClose={() => setPage("home")} />}
              {page === "tareas" && <EncargadoTareas data={data} add={add} upd={upd} del={del} session={session} />}
              {page === "solicitudes" && <SolicitudesCompra data={data} add={add} upd={upd} del={del} setInv={setInv} aplicarLote={aplicarLote} session={session} onClose={() => setPage("home")} />}
              {page === "panel-financiero" && <ComoVamos data={data} rol={session.role} onClose={() => setPage("home")} />}
              {page === "reportes" && <AdminReportes data={data} soloLectura={true} session={session} />}
              {page === "panel-parcelas" && <PanelParcelas abrir={navParam?.parcelaId} onIrCon={irCon} data={data} add={add} del={del} session={session} onClose={() => setPage("home")} />}
              {page === "mapa" && <MapaAgricola onIrCon={irCon} data={data} add={add} upd={upd} session={session} onClose={() => setPage("home")} onNav={setPage} />}
              {page === "resumen" && <ResumenSemanal data={data} onClose={() => setPage("home")} />}
              {page === "operacion" && <PanelOperacion data={data} onClose={() => setPage("home")} />}
            </>}
            {isFinanzas && <>
              {page === "caja-bodega" && <CajaBodega data={data} add={add} session={session} onClose={() => setPage("home")} />}
              {page === "salidas" && <SalidasBascula data={data} add={add} upd={upd} session={session} hojaInicial={navParam?.hojaDeEnvios} onClose={() => setPage("home")} />}
              {page === "chat" && <ChatDelRancho data={data} add={add} upd={upd} session={session} abrir={desdeAviso} onIr={irCon} onClose={() => setPage("home")} />}
              {page === "mano-obra" && <ManoDeObra data={data} add={add} session={session} onClose={() => setPage("home")} />}
              {page === "jornadas" && <Jornadas data={data} add={add} upd={upd} session={session} onNav={setPage} onClose={() => setPage("home")} />}
              {page === "home" && <FinanzasHome data={data} session={session} onNav={setPage} onLogout={cerrarSesion} />}
              {page === "proyeccion" && <ProyeccionSemanal data={data} onClose={() => setPage("home")} />}
              {page === "deudas" && <GestionDeudas data={data} add={add} upd={upd} del={del} cancelar={cancelar} reactivar={reactivar} session={session} onClose={() => setPage("home")} />}
              {page === "contabilidad" && <AdminContabilidad data={data} add={add} upd={upd} del={del} cancelar={cancelar} reactivar={reactivar} setInv={setInv} session={session} />}
              {page === "solicitudes" && <SolicitudesCompra data={data} add={add} upd={upd} del={del} setInv={setInv} aplicarLote={aplicarLote} session={session} onClose={() => setPage("home")} />}
              {page === "operacion" && <PanelOperacion data={data} onClose={() => setPage("home")} />}
              {page === "panel-financiero" && <ComoVamos data={data} rol={session.role} onClose={() => setPage("home")} />}
              {page === "panel-parcelas" && <PanelParcelas abrir={navParam?.parcelaId} onIrCon={irCon} data={data} add={add} del={del} session={session} onClose={() => setPage("home")} />}
              {page === "contpaqi" && <ExportarContPAQi data={data} upd={upd} add={add} session={session} onClose={() => setPage("home")} />}
              {page === "embarque" && <EmbarqueAjo data={data} add={add} upd={upd} session={session} onClose={() => setPage("home")} />}
              {page === "terminados" && <InventarioTerminado data={data} add={add} upd={upd} session={session} onClose={() => setPage("home")} />}
              {page === "consignaciones" && <Consignaciones data={data} add={add} upd={upd} session={session} onClose={() => setPage("home")} />}
              {page === "corrida" && <CorridaAjo data={data} add={add} upd={upd} session={session} onClose={() => setPage("home")} />}
              {page === "estibas" && <Estibas data={data} add={add} upd={upd} session={session} onClose={() => setPage("home")} />}
              {page === "nomina" && <NominaSemanal data={data} add={add} upd={upd} session={session} onClose={() => setPage("home")} />}
              {page === "pase-lista" && <PaseLista data={data} add={add} upd={upd} session={session} onClose={() => setPage("home")} />}
              {page === "comercializacion" && <ReporteComercializacion data={data} onClose={() => setPage("home")} />}
              {page === "rendimiento-parcelas" && <RendimientoParcelas data={data} onClose={() => setPage("home")} />}
            </>}
          </ErrorBoundary>
          </MenuCtx.Provider>
        </div>
        {!clavado && <nav className="bottom-nav">
          {/* Con el menú completo a la vista, los atajos de la barra sobran: se queda Inicio. */}
          {nav.filter(n => !(conMenu && pantallaAncha) || n.id === "home").flatMap((n, i) => [
            // «+ Registrar» va en medio (después del primer acceso): todo lo que se puede registrar, desde cualquier lado.
            <button key={n.id} className={`bn-item${page === n.id ? " active" : ""}`} onClick={() => setPage(n.id)}>
              <span className="bn-icon"><Ic e={n.icon} /></span>
              <span className="bn-label">{n.label}</span>
              {n.id === "home" && isAdmin && pendBadge > 0 && <span className="bn-badge">{pendBadge}</span>}
              {n.id === "mis" && isTrab && tareasPend > 0 && <span className="bn-badge">{tareasPend}</span>}
            </button>,
            ...(conRegistrar(rolMenu) && i === (pantallaAncha && conMenu ? 0 : 1) ? [
              <button key="registrar" className={`bn-item bn-registrar${registrarAbierto ? " active" : ""}`} aria-label="Registrar" onClick={() => setRegistrarAbierto(true)}>
                <span className="bn-icon bn-mas">+</span>
                <span className="bn-label">Registrar</span>
              </button>] : []),
          ])}
          {conMenu && (
            <button className={`bn-item${menuAbierto ? " active" : ""}`} onClick={() => setMenuAbierto("ver")}>
              <span className="bn-icon"><Ic name="menu" /></span>
              <span className="bn-label">{pantallaAncha ? "Buscar y acomodar" : "Menú"}</span>
            </button>
          )}
          {/* En tableta acostada y computadora hay lugar: el menú completo se queda a la vista, por grupos. */}
          {conMenu && pantallaAncha && <MenuLateral rol={rolMenu} prefs={prefsMenu} pagina={page} onIr={setPage} />}
          {conMenu && pantallaAncha && ctxMenu.loDeClaude && <div style={{ padding: "8px 10px 0" }}><button className="btn-outline btn-sm" style={{ width: "100%" }} onClick={ctxMenu.loDeClaude}>Meter lo de Claude</button></div>}
          {conMenu && pantallaAncha && ctxMenu.verComo && <div style={{ padding: "8px 10px" }}><VerComoOtroPerfil {...ctxMenu.verComo} /></div>}
        </nav>}
        {registrarAbierto && !clavado && <QueRegistrar rol={rolMenu} onCerrar={() => setRegistrarAbierto(false)} onIr={(x) => { setRegistrarAbierto(false); irCon(x.pagina, x.tab ? { tab: x.tab, ...(x.ayer ? { fecha: sumarDias(fechaLocal(), -1) } : {}) } : null); }} />}
        {menuAbierto && !clavado && <MenuCtx.Provider value={ctxMenu}><MenuTodo acomodar={menuAbierto === "acomodar"} buscando={menuAbierto === "buscar"} /></MenuCtx.Provider>}
        {/* Un solo acceso: Mensajes. Ahí está la gente y, fijada arriba, la conversación con AgroGestión
            (lo que antes era «Dile a la app»). Sólo le sale a quien tiene mensajería. */}
        {ROLES_CON_MENSAJES.includes(session?.role) && page !== "chat" && page !== "checador" && page !== "reparto" && (
          <FlotanteDeMensajes pagina={page} alTocar={() => setPage("chat")} />
        )}
      </div>
    </div>
  );
}

/* App con protección global: si algo falla en cualquier nivel,
   muestra una pantalla de recuperación en lugar de quedar en blanco. */
export default function App() {
  // En desarrollo (y en los recorridos de prueba) las pantallas se bajan todas antes de pintar, para que ninguna prueba
  // dependa de cuándo llegó cada una. En el sitio publicado se bajan al abrirse o solas, por perfil (`precargar`).
  const [listas, setListas] = useState(!import.meta.env.DEV);
  useEffect(() => { if (!listas) bajarTodas().then(() => setListas(true)); }, [listas]);
  if (!listas) return null;
  return (
    <ErrorBoundary>
      <AppInner />
      <AvisosDeLaApp />
      <DialogosDeLaApp />
    </ErrorBoundary>
  );
}
// Con una base detrás, lo sensible (pagos, cierres, prestaciones, reglas) sólo cuenta cuando ELLA lo autoriza (hoja 37).
exigirValidacion(supabaseListo);

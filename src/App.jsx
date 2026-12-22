import { avisar, preguntar, pedirTexto } from "./avisar.js";
import { unico, conAutor, conNacimiento, conservarNacimiento, esIdentificadorOcupado, diaConNombre, ordenarAvisos } from "./calculos.js";
import { conLoRecalculado } from "./integridad.js";
import { porExplicar } from "./porExplicar.js";
import { salidasDe, rendimientoPorBascula } from "./salidas.js";
import { useState, useEffect, useCallback, useRef, useMemo, Component, useContext, useLayoutEffect } from "react";
// Una operación, múltiples consecuencias: el evento se captura una vez.
import { sinRepetir, juntarEventos, exigirValidacion, sinValidar } from "./eventos.js";
import { abrirAlmacenDeEventos, borrarAlmacenDeEventos } from "./almacenEventos.js";
// El checador: credenciales, marcas de entrada y salida, y la jornada que sale de ellas.
import { NAVE, emitirCredencial, textoDeCredencial, quienEsPorQR, quienEsPorPin, marcar, resumenDelDia as resumenDeAsistencia } from "./checador.js";
// Cuadrillas: a dónde se mandó a cada quien, y la mano de obra que sale de ahí.
import { manoDeObra, actividadesDeManoDeObra, unaSolaManoDeObra, ajusteVigente } from "./cuadrillas.js";
import { renglonesDelHistorico } from "./historicoLotes.js";
import { costoDeLaRaya, primerDiaDeLaApp, dispersionesDeRaya } from "./costoRaya.js";
import { dispersadoDeLaLista } from "./listaNomina.js";
import { catalogoDeClaves, ligasDeParcelas } from "./claves.js";
import { ultimasActividades } from "./acomodoRaya.js";
import { periodosDelInicio, periodoDe, PERIODO_DE_FABRICA } from "./periodos.js";
const CLASES_DE_COSTO_RAYA = new Set(["raya", "raya_pago"]);
// Cuadrillas: los grupos eventuales que llegan juntos, con su responsable y su transporte.
import { costoDeCuadrillas, actividadesDeCuadrillas, unaSolaFuente, yaEstaEnCuadrillas } from "./eventuales.js";
// El almacén por movimientos: entregar no es gastar. Y lo que cuesta cada vehículo.
import { movimientoDeSiempre, instanteDe, fijarCosto, ajustesDeValuacion, estadoDelAlmacen, porCerrar, avisosPara, actividadesDeAlmacen, salidasParaPrediccion, conExistenciaReal, paraGuardarArticulo } from "./movimientos.js";
import { vehiculosPorMes, fuenteVehiculos, consumosConAjustes } from "./vehiculos.js";
// Costo directo y costo completo: la estructura general para cualquier costo indirecto.
import { juntarFuentes } from "./indirectos.js";
import { paraEmpezar } from "./arranque.js";
import { preguntasDe, cuantasFaltan } from "./preguntas.js";
// Encontrar las cosas: grupos, lo de cada perfil, lo anclado y lo que más se usa.
import { puertaDe, abreEn } from "./puerta.js";
import { paraRegistrar, conRegistrar, topeBarra, menuPorSecciones, PARTES_DE_COMO_VAMOS, TARJETAS, estaQuitada, ponerTarjeta, tarjetasPorVolver, buscarTarjetas, PANTALLAS_DE, FUNCIONES, menuDe, menuAgrupado, pestanasDe, buscarEnMenu, prefsDe, conPrefs, ancladasDe, enBarraDe, barraDe, necesitaMenu, alternarInicio, alternarBarra, moverEnInicio, volverALoDeFabrica, anotarUso, TOPE_BARRA, PERFILES_CON_ENFOQUE, alternarGrupo, mezclarPrefs, sellarAcomodo, mismoAcomodo } from "./menu.js";
import { supabase, supabaseListo, ESPACIO, LLAVES, DIRECCION_AL_ABRIR, cuentaGuardadaEnElAparato } from "./supabase";
// Quién entra y qué sesión guardada se puede creer (puro y probado).
import { verificarPinDireccion, sesionRestaurable, planDeRecarga, sesionDeCuenta, regresoDelCorreo, revisarContrasenaNueva, AVISO_DE_ENLACE, esCorreo, cuentaRecordada, noHuboConexion, SIN_INTERNET_EN_LA_PUERTA, caminoDeEntrada, quienEntraConPin, entrarConCredencial, puertaDeAsistencia, debeCerrarse } from "./acceso.js";
import { PERFILES_DE_VISTA, puedeVerComo, personasPara, sesionDeVista, textoDeVista } from "./vista.js";
import { estadoDeIA, leerChatDesde, leerTodo, guardarRegistro, borrarRegistro, leerColeccion, leerConsumo, hayCuentaLigada, leerPreferencias, guardarPreferencias, leerEventosDesde, horaDelServidor, cuandoSelle, misPermisos } from "./dataApi";
import { desfaseDe, selloDeReloj, estadoDelReloj } from "./reloj.js";
// Pagos al personal: ausencias, lo que corresponde, lo entregado, lo pendiente y los recibos.
import { ausenciasDe, semanaDe, pagosA, saldosDePrestamos, paraGuardarPrestamo, T_ABONO } from "./pagos.js";
// Lo que se paga y no es una actividad en una parcela, las prestaciones y el cierre de la semana.
import { baseDePersonas, pagadoSinActividad, fuentePersonal, fuentePrestaciones, fuenteBajas, fuenteBonos, fuenteSocios } from "./personal.js";
import { renglonesDeSocios } from "./cuentaSocios.js";
import { T_DETERMINADA, T_PAGO_PRESTACION, cuentaDe as cuentaDePrestaciones, renglonesAlCosto, determinadasRepetidas, T_SALDO_INICIAL, remuneracionesDe } from "./prestaciones.js";
import { dondeEstoy, marcaDesdeSuTelefono, reglasDeGps, puedeChecarConGps } from "./gps.js";
import { prestamosDe } from "./prestamos.js";
import { bonosDe, renglonesDeBonos } from "./bonos.js";
import MapaAgricola from "./Mapa.jsx";
import { alertaDeSalarioMinimo } from "./salariosMinimos.js";
import { T_BAJA, T_PAGO_BAJA, bajasDe, pagosDeBaja, renglonesDeBajas } from "./bajas.js";
// El estado de cuenta del banco: se valida solo antes de entrar.
// Varios RFC, una sola empresa: el eje del sistema.
// El lector de PDF se carga aparte (pesa ~1 MB): sólo lo baja quien abre un PDF.
import { cargarXlsx } from "./excelLoader.js";
// Que el dueño se entere a tiempo.
// El ganado: padrón, báscula, jeringa y potreros.
// El almacén: salidas al costo promedio, mermas con nombre y conteo a ciegas.
import { revisarArticulo } from "./almacen.js";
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
import { Ic, ThemeBtn, aplicarTemaGuardado, saludoHora, fechaLarga } from "./icons.jsx";
// Cálculos puros (dinero, fechas, cancelación). Viven aparte para poder
// probarlos sin abrir la app: ver src/calculos.test.js y "npm test".
import { fmt, fmtN, sumarDinero, fechaLocal, saldoCredito, diasParaVencer, estaCancelado, vivos, marcarCancelado, distKm, calcularCostoManoObra, anotarCambioDeSueldo, sellarSueldoDelDia, sueldoVigente, sueldoDeAlta, conSueldoSemanal, nivelDeExistencia, juntarLotes } from "./calculos";
// El lector de papeles: la cascada de gratis a caro (QR y XML sin costo,
// patrón aprendido para lo ya conocido, IA sólo para un formato nuevo).
import { ventanasDeSeguridad } from "./lectura.js";
// Las fotos y los PDF viven fuera de los registros (teléfono + almacén privado).
import { sacarArchivos, estadoDeConsumo, sha256Hex } from "./archivos.js";
import { abrirAlmacen, almacenListo, guardarEnTelefono, subirArchivosPendientes, archivosSinSubir } from "./almacenArchivos.js";
import { CSS } from "./estilos.js";
import { posibleDuplicado } from "./compras.js";
import { hoyEnElRancho, elTrabajoDeHoy } from "./hoy.js";
import { marcarEspacio } from "./espacio.js";
import { registrarFallo, mandarFallos, vigilarFallos, contextoDeFallos, versionDeLaApp } from "./fallosRed.js";
import { hayVersionNueva, tocaRevisarVersion, DONDE_PREGUNTAR } from "./version.js";
import { coincide, subDeParcela, ultimaDe, seDeshace, deshecha } from "./facilidad.js";
import { esFallaDeRed, CADA_CUANTO_REINTENTAR_MS, tocaBajar, tocaBajarMensajes, mensajesQueFaltan, mezclarConNube, planDeSubida, puedeLigarTelefono, vinculoDe, abrePantallasSola } from "./sincroniza.js";
import { revisarHorometro, compararConsumo } from "./maquinaria.js";
import { escucharInstalacion } from "./instalar.js";
import { InstalarLaApp, BarraDeLaApp, TePregunta, useTarjetaDelInicio, TarjetasQuitadas, resultadoDe, costoDe, ingresosDe, flujoDe, LOGO_AGROSELECTOS, INITIAL, LOGO_AGRO, today, mesActual, hashPin, lsGet, lsSet, useLS, getSugerencia, reporteParcela, UNIDADES_COSECHA, labelCalibre, GraficaBarras, registrarCosecha, nombreEjecutorAct, nombreSiembra, anioSiembra, siembraEnFecha, siembraActiva, reporteSiembra, TABLAS_NUBE, quienesChecan, atrasInterno, IgualQueLaUltima, HorasRapidas, BuscarEnLista, AvisoReentrada, recienCapturadas, Foto, AprobacionExternosBanner, nombreDeCategoria, nombreDeModalidad, horaCorta, quienDe, ponerPermisos, seOfrece, LectorQR, tocaAlChecar, TocaHoy, DibujoQR, seguimientoDe, MenuCtx, AccesosInicio, ClimaDelInicio, LoQueFaltaExplicar, TutorialDePantalla, AvisosDeLaApp, DialogosDeLaApp, Enfoques, ResultadoDelAnio, calcProyeccionSemanal, rangoSemanaNomina } from "./piezas.jsx";
import { perezosa, precargar, bajarTodas } from "./perezosa.jsx";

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
const ResumenSemanal = perezosa("ResumenSemanal", () => import("./pantallas/ResumenSemanal.jsx"), ["resumen", "panel-financiero"]);
const InventarioTerminado = perezosa("InventarioTerminado", () => import("./pantallas/InventarioTerminado.jsx"), ["terminados"]);
const GestionDeudas = perezosa("GestionDeudas", () => import("./pantallas/GestionDeudas.jsx"), ["deudas"]);
const AlDia = perezosa("AlDia", () => import("./pantallas/AlDia.jsx"), ["aldia"]);
const Jornadas = perezosa("Jornadas", () => import("./pantallas/Jornadas.jsx"), ["jornadas"]);
const GestionCiclos = perezosa("GestionCiclos", () => import("./pantallas/GestionCiclos.jsx"), ["ciclos"]);
const PanelOperacion = perezosa("PanelOperacion", () => import("./pantallas/PanelOperacion.jsx"), ["operacion"]);
const ExportarContPAQi = perezosa("ExportarContPAQi", () => import("./pantallas/ExportarContPAQi.jsx"), ["contpaqi"]);
const AlmacenVales = perezosa("AlmacenVales", () => import("./pantallas/AlmacenVales.jsx"), ["vales"]);
const PanelFinanciero = perezosa("PanelFinanciero", () => import("./pantallas/PanelFinanciero.jsx"), ["panel-financiero"]);
const Bitacora = perezosa("Bitacora", () => import("./pantallas/Bitacora.jsx"), ["bitacora"]);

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

function genAlertas(data) {
  const al = [];
  data.inventario.forEach(i => {
    const nivel = nivelDeExistencia(i);
    if (nivel === "negativo") al.push({ tipo: "red", titulo: `Existencia en negativo: ${i.nombre}`, desc: `${fmtN(i.existencia)} ${i.unidad}: salió más de lo que entró (falta explicar)`, sec: "inventario" });
    else if (nivel === "critico") al.push({ tipo: "red", titulo: `Stock crítico: ${i.nombre}`, desc: `${fmtN(i.existencia)} ${i.unidad} (mín: ${fmtN(i.minimo)})`, sec: "inventario" });
    else if (nivel === "bajo") al.push({ tipo: "gold", titulo: `Stock bajo: ${i.nombre}`, desc: `${fmtN(i.existencia)} ${i.unidad}`, sec: "inventario" });
  });
  const pend = data.incidencias.filter(i => i.estado === "pendiente");
  if (pend.length) al.push({ tipo: "gold", titulo: `${pend.length} incidencia(s) pendiente(s)`, desc: String(pend[0].desc || pend[0].descripcion || "").slice(0, 60), sec: "equipo" });
  const comprasPend = (data.compras || []).filter(c => c.estado === "pendiente");
  if (comprasPend.length) al.push({ tipo: "gold", titulo: `${comprasPend.length} compra(s) por aprobar`, desc: String(comprasPend[0].descripcion || "").slice(0, 60), sec: "contabilidad" });
  const externosPend = (data.actividades || []).filter(a => a.estado === "pendiente_aprobacion");
  if (externosPend.length) al.push({ tipo: "gold", titulo: `${externosPend.length} registro(s) de externos por aprobar`, desc: "Revisa y aprueba antes de que cuenten en contabilidad", sec: "aprobacion-externos" });
  const cp = {};
  (data.actividadesContables || data.actividades).forEach(a => { cp[a.parcelaId] = (cp[a.parcelaId] || 0) + a.costoTotal; });
  Object.entries(cp).forEach(([pid, c]) => {
    const p = data.parcelas.find(x => x.id === pid);
    if (p && Number(p.hectareas) > 0 && c / p.hectareas > 6000) al.push({ tipo: "blue", titulo: `Costo directo/ha elevado: ${p.nombre}`, desc: `${fmt(c / p.hectareas)}/ha acumulado de costo directo`, sec: "reportes" });
  });
  // Alertas inteligentes por siembra
  const hoyStr = today();
  (data.siembras || []).filter(s => s.estado === "activa").forEach(s => {
    const p = data.parcelas.find(x => x.id === s.parcelaId);
    if (!p) return;
    // Presupuesto excedido o cerca
    if (s.presupuesto > 0) {
      const r = reporteSiembra(data, s.id);
      if (r && r.avancePresupuesto > 100) al.push({ tipo: "red", titulo: `Presupuesto excedido: ${nombreSiembra(s)}`, desc: `Gastado ${fmt(r.total)} de ${fmt(s.presupuesto)}`, sec: "calendario" });
      else if (r && r.avancePresupuesto > 85) al.push({ tipo: "gold", titulo: `Presupuesto casi agotado: ${nombreSiembra(s)}`, desc: `${Math.round(r.avancePresupuesto)}% usado`, sec: "calendario" });
    }
    // Parcela sin actividad en 20+ días
    const actsP = (data.actividades || []).filter(a => a.parcelaId === s.parcelaId);
    if (actsP.length > 0) {
      const ultimaFecha = actsP.map(a => a.fecha).sort().pop();
      const dias = Math.floor((new Date(hoyStr) - new Date(ultimaFecha)) / 86400000);
      if (dias > 20) al.push({ tipo: "gold", titulo: `Sin actividad reciente: ${p.nombre}`, desc: `${dias} días desde la última actividad`, sec: "calendario" });
    }
    // Cosecha estimada próxima (dentro de 14 días) sin registrar
    if (s.fechaCosechaEstimada) {
      const diasCosecha = Math.floor((new Date(s.fechaCosechaEstimada) - new Date(hoyStr)) / 86400000);
      if (diasCosecha >= 0 && diasCosecha <= 14) al.push({ tipo: "blue", titulo: `Cosecha próxima: ${nombreSiembra(s)}`, desc: `Estimada en ${diasCosecha} día(s)`, sec: "calendario" });
    }
  });
  // Créditos próximos a vencer (con cosecha comprometida cuya siembra ya se cosechó)
  vivos(data.creditos).filter(c => c.estado === "activo").forEach(cr => {
    const { saldo } = saldoCredito(cr);
    if (saldo > 0 && cr.formaPago === "cosecha" && cr.parcelaId) {
      const sa = siembraActiva(data, cr.parcelaId);
      if (sa && sa.fechaCosechaReal) al.push({ tipo: "gold", titulo: "Crédito por pagar con cosecha", desc: `Saldo ${fmt(saldo)} — la cosecha ya se realizó`, sec: "proveedores" });
    }
  });
  // Créditos por su FECHA DE VENCIMIENTO. El fertilizante a 90 días de marzo
  // se descubría vencido cuando el proveedor cortaba el crédito a media
  // aplicación; ahora avisa 15 días antes y sigue avisando después.
  {
    const conSaldo = vivos(data.creditos).filter(c => c.estado === "activo" && saldoCredito(c).saldo > 0);
    const vencidos = conSaldo.filter(c => (diasParaVencer(c, hoyStr) ?? 1) < 0);
    const porVencer = conSaldo.filter(c => { const d = diasParaVencer(c, hoyStr); return d !== null && d >= 0 && d <= 15; });
    const sinFecha = conSaldo.filter(c => diasParaVencer(c, hoyStr) === null);
    if (vencidos.length > 0) {
      const masViejo = vencidos.reduce((a, b) => (diasParaVencer(a, hoyStr) <= diasParaVencer(b, hoyStr) ? a : b));
      al.push({
        tipo: "red", titulo: `${vencidos.length} crédito(s) vencidos`,
        desc: `${fmt(sumarDinero(vencidos.map(c => saldoCredito(c).saldo)))} — el más viejo lleva ${-diasParaVencer(masViejo, hoyStr)} días`,
        sec: "proveedores",
      });
    }
    if (porVencer.length > 0) {
      al.push({
        tipo: "gold", titulo: `${porVencer.length} crédito(s) vencen en 15 días o menos`,
        desc: `${fmt(sumarDinero(porVencer.map(c => saldoCredito(c).saldo)))} por pagar`,
        sec: "proveedores",
      });
    }
    // Esto NO es una alarma de dinero: es que falta un dato. Se dice aparte
    // para no confundir "no sé cuándo vence" con "está al corriente".
    if (sinFecha.length > 0) {
      al.push({
        tipo: "blue", titulo: `${sinFecha.length} crédito(s) sin fecha de vencimiento`,
        desc: `${fmt(sumarDinero(sinFecha.map(c => saldoCredito(c).saldo)))} de saldo del que no se sabe cuándo vence`,
        sec: "proveedores",
      });
    }
  }
  // REENTRADA Y CARENCIA. Esto es seguridad de personas, no un dato más:
  // entrar a una parcela recién aplicada hace daño, y vender ajo antes de que
  // pase la carencia le llega al cliente. Va en rojo y hasta arriba.
  {
    const v = ventanasDeSeguridad({ aplicaciones: data.aplicaciones, inventario: data.inventario, hoy: hoyStr });
    const nombreP = id => (data.parcelas || []).find(p => p.id === id)?.nombre || "una parcela";
    for (const f of v.noEntrar) {
      al.push({ tipo: "red", seguridad: true, titulo: `No entrar a ${nombreP(f.parcelaId)}`, desc: f.entrada.dice, sec: "parcelas" });
    }
    for (const f of v.noCortar) {
      al.push({ tipo: "gold", seguridad: true, titulo: `No cortar en ${nombreP(f.parcelaId)}`, desc: f.corte.dice, sec: "parcelas" });
    }
    // Lo que NO se sabe va aparte: no es una alarma de peligro, es una alarma
    // de dato faltante. Confundirlas enseña a ignorar las dos.
    if (v.sinDato.length > 0) {
      const productos = [...new Set(v.sinDato.map(f => f.producto))];
      al.push({
        tipo: "blue",
        titulo: `${productos.length} producto(s) sin reentrada ni carencia capturadas`,
        desc: `${productos.join(", ")}. No se sabe cuándo se puede entrar ni cortar — que NO es lo mismo que decir que ya se puede. Está en la etiqueta del envase.`,
        sec: "inventario",
      });
    }
  }
  // (Aquí había un aviso rojo de «PINs de fábrica activos». Ya no existe ningún PIN de fábrica —sin PIN propio no se
  // entra por PIN, se entra con cuenta—, así que el aviso era una falsa alarma y las falsas alarmas enseñan a ignorarlas.)
  // Asistencias sin actividad (vino pero su costo no está aplicado), últimos 14 días
  const hace14 = (() => { const d = new Date(hoyStr + "T12:00:00"); d.setDate(d.getDate() - 14); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; })();
  const actKeys = new Set();
  (data.actividades || []).forEach(a => { if (a.registradoPor?.id && a.fecha) actKeys.add(`${a.registradoPor.id}|${a.fecha}`); });
  const sinAct = (data.asistencia || []).filter(a =>
    a.presente && a.fecha >= hace14 && a.fecha <= hoyStr && !actKeys.has(`${a.trabajadorId}|${a.fecha}`)).length;
  if (sinAct > 0) {
    al.push({
      tipo: "gold",
      titulo: `${sinAct} día${sinAct > 1 ? "s" : ""} de trabajadores sin registrar`,
      desc: "Vinieron, pero esos días no entran a su raya · captúralos en Pase de lista",
      sec: "pase-lista",
    });
  }
  // Dinero en la calle: embarques a cliente pendientes de cobro
  const pendCobro = (data.embarques || []).filter(e => e.tipo === "cliente" && e.estadoCobro === "pendiente");
  if (pendCobro.length > 0) {
    const kg = pendCobro.reduce((sm, e) => sm + (e.totalNeto || 0), 0);
    const masViejo = pendCobro.map(e => e.fecha).filter(Boolean).sort()[0];
    const dias = masViejo ? Math.floor((new Date(hoyStr) - new Date(masViejo)) / 86400000) : 0;
    al.push({
      tipo: dias > 30 ? "red" : "gold",
      titulo: `${pendCobro.length} embarque${pendCobro.length > 1 ? "s" : ""} sin cobrar`,
      desc: `${fmtN(kg)} kg en consignación${dias > 0 ? ` · el más antiguo lleva ${dias} días` : ""}`,
      sec: "consignaciones",
    });
  }
  return al;
}


// Reporte por cultivo: agrupa todas las parcelas del mismo cultivo
function reporteCultivo(data, cultivo) {
  const parcelas = data.parcelas.filter(p => p.cultivo === cultivo);
  const subreportes = parcelas.map(p => reporteParcela(data, p.id));
  let total = subreportes.reduce((s, r) => s + r.total, 0);
  let mo = subreportes.reduce((s, r) => s + r.mo, 0);
  let ins = subreportes.reduce((s, r) => s + r.ins, 0);
  let maq = subreportes.reduce((s, r) => s + r.maq, 0);
  const hectareas = parcelas.reduce((s, p) => s + (p.hectareas || 0), 0);
  const ingresoTotal = subreportes.reduce((s, r) => s + r.ingresoTotal, 0);
  // Combinar actividades de todas las parcelas
  const porActividad = {};
  subreportes.forEach(r => r.porActividad.forEach(g => {
    if (!porActividad[g.tipo]) porActividad[g.tipo] = { tipo: g.tipo, total: 0, mo: 0, ins: 0, maq: 0, count: 0 };
    const x = porActividad[g.tipo];
    x.total += g.total; x.mo += g.mo; x.ins += g.ins; x.maq += g.maq; x.count += g.count;
  }));
  const porInsumo = {};
  subreportes.forEach(r => r.porInsumo.forEach(i => {
    const key = i.nombre;
    if (!porInsumo[key]) porInsumo[key] = { nombre: i.nombre, emoji: i.emoji, unidad: i.unidad, cantidad: 0, costo: 0 };
    porInsumo[key].cantidad += i.cantidad; porInsumo[key].costo += i.costo;
  }));

  // Actividades de BODEGA ligadas a este cultivo (no tienen parcela, pero son costo del cultivo).
  const actsBodega = (data.actividadesContables || data.actividades || []).filter(a => a.esBodega && a.cultivoBodega === cultivo);
  let moBodega = 0, insBodega = 0, maqBodega = 0;
  actsBodega.forEach(a => {
    const aMo = a.costoMO || 0, aMaq = a.costoMaq || 0, aIns = a.costoInsumos || 0;
    moBodega += aMo; maqBodega += aMaq; insBodega += aIns;
    const t = a.tipo || "Otro";
    if (!porActividad[t]) porActividad[t] = { tipo: t, total: 0, mo: 0, ins: 0, maq: 0, count: 0, esBodega: true };
    const x = porActividad[t];
    x.total += aMo + aMaq + aIns; x.mo += aMo; x.maq += aMaq; x.ins += aIns; x.count += 1;
    (a.insumos || []).forEach(i => {
      if (!porInsumo[i.nombre]) porInsumo[i.nombre] = { nombre: i.nombre, emoji: i.emoji, unidad: i.unidad, cantidad: 0, costo: 0 };
      porInsumo[i.nombre].cantidad += i.cantidad || 0; porInsumo[i.nombre].costo += i.costo || 0;
    });
  });
  const totalBodega = moBodega + insBodega + maqBodega;
  total += totalBodega; mo += moBodega; ins += insBodega; maq += maqBodega;

  // Los trabajos GENERALES de bodega (no son de ningún cultivo: reparar, construir…) ya NO se reparten entre
  // los cultivos. Decisión de Luis (19 nov 2026): un gasto general no sube el costo de un cultivo ni de una
  // parcela sin una política justificada. Se dicen aparte, y en el cierre de mes salen como gasto general.
  const gastosGeneralesBodega = sumarDinero((data.actividadesContables || data.actividades || [])
    .filter(a => a.esBodega && a.cultivoBodega === "__general__").map(a => (a.costoMO || 0) + (a.costoMaq || 0) + (a.costoInsumos || 0)));
  const gastoGeneralRepartido = 0;

  return {
    cultivo, parcelas, total, mo, ins, maq, hectareas, ingresoTotal,
    porHa: hectareas ? total / hectareas : 0,
    utilidad: ingresoTotal - total,
    costoBodega: totalBodega,
    gastoGeneralRepartido, gastosGeneralesBodega,
    porActividad: Object.values(porActividad).sort((a, b) => b.total - a.total),
    porInsumo: Object.values(porInsumo).sort((a, b) => b.costo - a.costo),
    subreportes,
  };
}

// Agrupa siembras por cultivo + año. Retorna un mapa { "Ajo|2027": [siembra, siembra, ...] }
function siembrasPorTemporada(siembras) {
  const out = {};
  (siembras || []).forEach(s => {
    const a = anioSiembra(s);
    const key = `${s.cultivoNombre || "Cultivo"}|${a}`;
    if (!out[key]) out[key] = { cultivoNombre: s.cultivoNombre, anio: a, siembras: [] };
    out[key].siembras.push(s);
  });
  return out;
}

function useOffline() {
  const [online, setOnline] = useState(typeof navigator !== "undefined" ? navigator.onLine : true);
  // Cola de operaciones pendientes de enviar a Supabase. Cada item:
  //   { id, operacion: "upd"|"del", sec, payload, queuedAt, intentos }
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
        else await guardarRegistro(op.sec, op.payload);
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
  return { online, pending, fallidas, queue, justSynced, reintentando, procesarCola, reintentarFallidas, sinCuenta, soltarOcupadas };
}

/* ════════════ ERROR BOUNDARY ════════════ */
/* Evita que un error puntual deje la pantalla en blanco.
   Si algo falla, muestra un aviso y permite recargar la vista. */
class ErrorBoundary extends Component {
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

/* ════════════ APP ROOT ════════════ */
// Normaliza los datos guardados: garantiza que todas las colecciones existan
// como arreglos y siembra las del perfil Encargado la primera vez.
function normalizeData(d) {
  const fix = { ...(d && typeof d === "object" ? d : {}) };
  Object.keys(INITIAL).forEach(k => {
    if (!Array.isArray(fix[k])) fix[k] = [];
  });
  if (!fix._seed_encargado) {
    ["encargados", "tareas", "prestamos", "cajachica"].forEach(k => {
      if (!Array.isArray(fix[k]) || fix[k].length === 0) fix[k] = INITIAL[k];
    });
    fix._seed_encargado = true;
  }
  if (!fix._seed_proveedores) {
    ["proveedores", "creditos"].forEach(k => {
      if (!Array.isArray(fix[k]) || fix[k].length === 0) fix[k] = INITIAL[k];
    });
    fix._seed_proveedores = true;
  }
  if (!fix._seed_ciclos) {
    if (!Array.isArray(fix.ciclos) || fix.ciclos.length === 0) fix.ciclos = INITIAL.ciclos;
    fix._seed_ciclos = true;
  }
  if (!fix._seed_cultivos) {
    if (!Array.isArray(fix.cultivos) || fix.cultivos.length === 0) fix.cultivos = INITIAL.cultivos;
    fix._seed_cultivos = true;
  }
  if (!fix._seed_siembras) {
    // Si no hay siembras, crear una "siembra histórica" por cada parcela
    // para no perder las actividades y costos ya registrados.
    if (!Array.isArray(fix.siembras) || fix.siembras.length === 0) {
      const semb = [];
      (fix.parcelas || []).forEach(p => {
        const acts = (fix.actividades || []).filter(a => a.parcelaId === p.id);
        if (acts.length === 0) return; // No crear siembra si no hay actividades registradas
        const fechas = acts.map(a => a.fecha).filter(Boolean).sort();
        const cul = (fix.cultivos || []).find(c => c.nombre === p.cultivo);
        const fSiembra = fechas[0] || "2024-01-01";
        const fCosecha = fechas[fechas.length - 1] || today();
        semb.push({
          id: `si_hist_${p.id}`, parcelaId: p.id, cultivoId: cul?.id || "",
          cultivoNombre: p.cultivo || "Cultivo", fechaSiembra: fSiembra,
          fechaCosechaEstimada: fCosecha, fechaCosechaReal: "", estado: "activa",
          presupuesto: 0, notas: "Ciclo histórico (creado automáticamente al actualizar la app)",
        });
      });
      fix.siembras = semb;
    }
    fix._seed_siembras = true;
  }
  if (!fix._seed_agronomos) {
    if (!Array.isArray(fix.agronomos) || fix.agronomos.length === 0) fix.agronomos = INITIAL.agronomos;
    fix._seed_agronomos = true;
  }
  if (!fix._seed_trabajadores_reales) {
    if (!Array.isArray(fix.trabajadores) || fix.trabajadores.length === 0) fix.trabajadores = INITIAL.trabajadores;
    fix._seed_trabajadores_reales = true;
  }
  if (!fix._seed_parcelas_reales) {
    if (!Array.isArray(fix.ranchos) || fix.ranchos.length === 0) fix.ranchos = INITIAL.ranchos;
    if (!Array.isArray(fix.parcelas) || fix.parcelas.length === 0) fix.parcelas = INITIAL.parcelas;
    fix._seed_parcelas_reales = true;
  }
  // Blindaje de arreglos anidados que los componentes recorren con .map
  (fix.parcelas || []).forEach(p => {
    if (!Array.isArray(p.cicloFenologico)) p.cicloFenologico = [];
    if (p.ubicacionId === undefined) p.ubicacionId = "";
  });
  (fix.cultivos || []).forEach(c => { if (!Array.isArray(c.fenologia)) c.fenologia = []; });
  (fix.cosechas || []).forEach(c => {
    if (!Array.isArray(c.registros)) c.registros = [];
    if (!Array.isArray(c.ajustes)) c.ajustes = [];
    if (!Array.isArray(c.usosSemilla)) c.usosSemilla = [];
  });
  (fix.creditos || []).forEach(c => { if (!Array.isArray(c.abonos)) c.abonos = []; });
  (fix.actividades || []).forEach(a => { if (!Array.isArray(a.insumos)) a.insumos = []; });
  (fix.compras || []).forEach(c => { if (!Array.isArray(c.items)) c.items = []; });
  (fix.aplicaciones || []).forEach(a => { if (!Array.isArray(a.productos)) a.productos = []; });
  if (!Array.isArray(fix.envios_bodega)) fix.envios_bodega = [];
  if (!Array.isArray(fix.embarques)) fix.embarques = [];
  if (!Array.isArray(fix.terminados)) fix.terminados = [];
  fix.terminados = juntarLotes(fix.terminados);
  if (!Array.isArray(fix.corridas)) fix.corridas = [];
  if (!Array.isArray(fix.estibas)) fix.estibas = [];
  if (!Array.isArray(fix.externos)) fix.externos = [];
  // Vista contable: solo actividades aprobadas o sin estado (planta/cuadrilla legacy)
  // Lo dicho manda sobre lo calculado (src/integridad.js): si una pantalla guardó mal un importe, aquí se rehace
  // con lo que se dijo; lo guardado se queda como evidencia y lo que no cuadraba sale en `calculosQueNoCuadran`.
  const __rehecho = conLoRecalculado((fix.actividades || []).filter(a => !a.estado || a.estado === "aprobado"));
  fix.calculosQueNoCuadran = __rehecho.noCuadran;
  const actsBase = __rehecho.actividades;
  // Calcular el costo de mano de obra en vivo usando la fórmula:
  // sueldoDiario / horasTotalesDelDia × horasEnEstaActividad
  // Sin tocar el campo costoMO original — si la actividad ya lo tenía guardado, se respeta.
  const { desglosePorParcela: __mo } = calcularCostoManoObra(actsBase, fix.trabajadores || []);
  // Indexar el desglose por actividadId para enriquecer cada actividad
  const moPorActividad = {};
  Object.values(__mo).forEach(lista => {
    lista.forEach(d => {
      if (d.actividadId) moPorActividad[d.actividadId] = (moPorActividad[d.actividadId] || 0) + d.costo;
    });
  });
  fix.actividadesContables = actsBase.map(a => {
    const moCalculado = moPorActividad[a.id];
    if (moCalculado !== undefined) {
      // Cálculo en vivo siempre tiene prioridad sobre cualquier costoMO guardado.
      // Recalcula costoTotal restando el costoMO viejo y sumando el nuevo.
      const moViejo = a.costoMO || 0;
      const totalAjustado = (a.costoTotal || 0) - moViejo + moCalculado;
      return { ...a, costoMO: moCalculado, costoTotal: totalAjustado };
    }
    return a;
  });
  // La mano de obra que sale de los EVENTOS (checador + cuadrillas) entra a los
  // mismos reportes de siempre, sin que nadie la teclee como actividad. No se
  // guarda: se calcula cada vez. Lo que no tiene parcela NO entra aquí.
  if (!Array.isArray(fix.eventos)) fix.eventos = [];
  const __moEv = manoDeObra(fix.eventos, quienesChecan(fix), { hoy: fechaLocal(), ahora: new Date().toISOString() });
  fix.manoDeObraEventos = __moEv;
  // UNA SOLA FUENTE. Mientras existan las capturas de antes (la cuadrilla con su
  // PIN, la actividad tecleada a mano), el dinero de un día sale de un solo
  // lado: si ese día ya está en los eventos, lo tecleado NO cuenta su mano de
  // obra. No es un aviso, es la cuenta — y sale igual aunque las dos capturas
  // se hayan hecho sin señal en aparatos distintos.
  const __unaCq = unaSolaFuente(fix.actividadesContables, fix.eventos);
  const __unaMo = unaSolaManoDeObra(__unaCq.actividades, __moEv.partes);
  fix.noContado = { cuadrillas: __unaCq.sustituidas, totalCuadrillas: __unaCq.total, planta: __unaMo.cuantas, totalPlanta: __unaMo.total };
  fix.actividadesContables = __unaMo.actividades.concat(actividadesDeManoDeObra(__moEv.partes, fix.trabajadores || []));
  // Y lo de las cuadrillas eventuales: lo que cobró cada persona y el flete externo ya repartido.
  const __cq = costoDeCuadrillas(fix.eventos, { criterioFlete: ajusteVigente(fix.eventos, "criterio_flete").valor });
  fix.actividadesContables = fix.actividadesContables.concat(actividadesDeCuadrillas(__cq.partes));
  // El almacén: lo que movieron los eventos se le suma a la existencia al
  // enseñarla (no se guarda dos veces), y el costo nace en el CONSUMO, no al sacar.
  // La existencia se CALCULA de los movimientos; el número del catálogo es sólo el punto de partida.
  const __alm = estadoDelAlmacen(fix.eventos, fix.inventario);
  fix.almacen = __alm;
  fix.inventario = conExistenciaReal(fix.inventario, __alm);
  fix.salidasInv = (fix.entradas_inv || []).concat(salidasParaPrediccion(__alm));
  fix.actividadesContables = fix.actividadesContables.concat(actividadesDeAlmacen(__alm.consumos));
  // LA RAYA HISTÓRICA AL COSTO (Luis, 10 dic; src/costoRaya.js): lo PAGADO cada semana en la raya importada se reparte
  // entre los días de esa persona y cada día va a su parcela (y así a su ciclo), a la bodega de su cultivo o a general. Lo
  // que no se puede ubicar queda sin parcela, a la vista. Sin trabajadorId: es costo, no un día por pagar. Desde el primer
  // día con mano de obra propia de la app, la raya ya no se cuenta.
  const __hist = renglonesDelHistorico(fix.eventos, CLASES_DE_COSTO_RAYA);
  fix.costoRaya = __hist.length ? costoDeLaRaya({ historico: __hist, catalogo: catalogoDeClaves(fix.eventos), ligas: ligasDeParcelas(fix.eventos), parcelas: fix.parcelas || [], siembras: fix.siembras || [], desdeLaApp: primerDiaDeLaApp(fix.actividadesContables), dispersiones: dispersionesDeRaya(fix.eventos), dispersadoExacto: dispersadoDeLaLista(fix.eventos) }) : null;
  if (fix.costoRaya) fix.actividadesContables = fix.actividadesContables.concat(fix.costoRaya.actividades);
  // COSTOS INDIRECTOS. No entran a `actividadesContables` (eso es el costo DIRECTO,
  // que se queda como estaba): viven aparte y los reportes los enseñan encima.
  // Hoy la única fuente son los vehículos; una fuente nueva se agrega a esta lista.
  // Los ajustes de valuación se sacan ANTES: los de un vehículo se quedan en la cuenta de ese vehículo.
  fix.ajustesValuacion = ajustesDeValuacion(__alm);
  fix.repartosVehiculos = vehiculosPorMes({ vehiculos: fix.maquinaria || [], partes: __moEv.partes, consumos: consumosConAjustes(__alm.consumos.filter(c => !c.enActividad), fix.ajustesValuacion.lista), egresos: fix.egresos || [], viajes: __cq.propios,
    trabajo: __cq.partes.filter(p => p.clase === "pago").map(p => ({ fecha: p.fecha, cuadrillaId: p.cuadrillaId, parcelaId: p.parcelaId, personas: p.personas || 1 })),
    cuotas: vivos(fix.actividades || []).filter(a => a.maquinariaId), hoy: today(),
    criterioTraslado: ajusteVigente(fix.eventos, "criterio_traslado").valor, criterioVehiculo: ajusteVigente(fix.eventos, "criterio_vehiculo").valor, tratamientoDiferencia: ajusteVigente(fix.eventos, "maq_diferencia").valor });
  // PERSONAL: lo que se paga y no es una actividad en una parcela (permisos,
  // descansos, esperas, el día de un encargado) y las prestaciones que se van
  // generando. Nacen como costo indirecto, cada uno con su causa y su regla.
  const __hoy = today();
  const __personas = (fix.trabajadores || []).map(t => ({ ...t, _tipo: "planta" })).concat((fix.encargados || []).map(e => ({ ...e, _tipo: "encargado" })));
  const __aus = ausenciasDe(fix.eventos);
  const __base = baseDePersonas({ partes: __moEv.partes, actividades: __unaMo.actividades });
  const __regla = {}; ["permiso", "descanso", "justificada", "espera", "traslado", "mantenimiento", "inactividad", "otra", "encargado", "prestaciones"].forEach(k => { __regla[k] = ajusteVigente(fix.eventos, `ind_${k}`).valor; });
  fix.personalIndirecto = pagadoSinActividad({ personas: __personas, partes: __moEv.partes, actividades: __unaMo.actividades, ausencias: __aus, hoy: __hoy });
  // Desde cuándo lleva la cuenta el sistema: el primer día con algo registrado. Lo generado antes es obligación, no costo de un periodo que aquí no se llevó.
  let __inicio = __hoy;
  for (const e of fix.eventos) if (e.fecha && e.fecha < __inicio) __inicio = e.fecha;
  for (const a of fix.actividades || []) if (a.fecha && a.fecha < __inicio) __inicio = a.fecha;
  // La fecha de corte la declara un administrador; lo anterior a ella se captura como saldo inicial. Mientras no se declare, vale el primer día con registros.
  const __corte = ajusteVigente(fix.eventos, "prest_corte");
  if (__corte.valor) __inicio = __corte.valor;
  const __evPrest = fix.eventos.filter(e => e.tipo === T_DETERMINADA || e.tipo === T_PAGO_PRESTACION || e.tipo === T_SALDO_INICIAL);
  // Bajas: cuando ya terminó la relación de trabajo. Deja de generar ese día, y de lo ya generado sólo va al costo la diferencia.
  const __evBaja = fix.eventos.filter(e => e.tipo === T_BAJA || e.tipo === T_PAGO_BAJA), __bajas = bajasDe(__evBaja);
  const __reglasPrest = { aguinaldoDias: ajusteVigente(fix.eventos, "prest_aguinaldo_dias").valor, primaPct: ajusteVigente(fix.eventos, "prest_prima_pct").valor, vacExtra: ajusteVigente(fix.eventos, "prest_vac_extra").valor, diasPromedio: ajusteVigente(fix.eventos, "prest_dias_promedio").valor, zonaSM: ajusteVigente(fix.eventos, "zona_salario_minimo").valor };
  // Lo que ganó cada quien por día trabajado: de ahí sale la base de quien no tiene un sueldo fijo por día.
  const __rem = remuneracionesDe({ devengado: __moEv.devengado, actividades: __unaMo.actividades });
  const __vac = __aus.filter(e => e.datos.clase === "vacaciones");
  fix.prestaciones = { inicio: __inicio, corteDeclarado: !!__corte.valor, reglas: __reglasPrest, repetidas: determinadasRepetidas(__evPrest), remuneraciones: __rem,
    cuentas: __personas.filter(p => p.activo !== false || p.fechaBaja || __bajas.has(p.id)).map(p => ({ ...cuentaDePrestaciones(p, __evPrest, { inicio: __inicio, hoy: __hoy, reglas: __reglasPrest, remuneraciones: __rem.get(p.id) || [],
      baja: __bajas.get(p.id) || null, pagosBaja: __bajas.has(p.id) ? pagosDeBaja(__evBaja, __bajas.get(p.id).id) : [],
      vacacionesTomadas: __vac.filter(e => e.datos.trabajadorId === p.id).map(e => ({ fecha: e.fecha, monto: sueldoVigente(p, e.fecha).sueldo })) }), tipo: p._tipo })) };
  fix.indirectos = juntarFuentes([fuenteVehiculos(fix.repartosVehiculos),
    fuentePersonal({ items: fix.personalIndirecto.items, base: __base, politica: (c) => __regla[c] || "pendiente" }),
    fuentePrestaciones({ renglones: renglonesAlCosto(fix.prestaciones.cuentas), base: __base, politica: __regla.prestaciones }),
    fuenteBajas({ renglones: renglonesDeBajas(__evBaja), base: __base, politica: ajusteVigente(fix.eventos, "ind_bajas").valor }),
    // Bonos e incentivos: cada uno con el tratamiento de costo que se le dio al otorgarlo.
    fuenteBonos({ renglones: renglonesDeBonos(fix.eventos), base: __base }),
    // Los sueldos de los socios: gasto general de administración (Luis, 10 dic). Sólo llegan a quien la base deja verlos.
    fuenteSocios({ renglones: renglonesDeSocios(fix.eventos, __hoy), base: __base })]);
  fix.bonos = bonosDe(fix.eventos);
  // Quien ya tiene una baja registrada deja de salir como activo. No se escribe en su ficha: sale del evento.
  const __conBaja = (l) => (l || []).map(t => (__bajas.has(t.id) ? { ...t, activo: false, fechaBaja: __bajas.get(t.id).datos.fecha, _porBaja: true, _activoBase: t.activo, _fechaBajaBase: t.fechaBaja } : t));
  fix.trabajadores = __conBaja(fix.trabajadores); fix.encargados = __conBaja(fix.encargados);
  // Los préstamos: los que nacen de sus eventos (solicitud → autorización → entrega) más los que ya estaban, con su saldo
  // CALCULADO de sus abonos. Lo que se debe es lo ENTREGADO menos lo abonado; nadie escribe ese saldo.
  fix.prestamos = saldosDePrestamos((fix.prestamos || []).filter(p => !p._deEventos).concat(prestamosDe(fix.eventos.filter(e => e.tipo.startsWith("prestamo_")))), fix.eventos.filter(e => e.tipo === T_ABONO));
  // Lo sensible que todavía no cuenta: por validar (no ha llegado a la base) y lo que la base no autorizó.
  fix.sinValidar = sinValidar(fix.eventos);
  // Lo que cambió después por una compra capturada tarde: aparte, sin tocar el costo original.
  return fix;
}   // [{ id, sesionId, cuando }]
function DeshacerReciente({ data, upd, session, anotar }) {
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
function AvisoVersionNueva({ porSubir = 0 }) {
  const [hay, setHayLocal] = useState(estadoDeVersion.hay);
  const setHay = (v) => { estadoDeVersion.hay = v; setHayLocal(v); };
  const ultima = { get current() { return estadoDeVersion.ultima; }, set current(v) { estadoDeVersion.ultima = v; } };
  useEffect(() => { const oir = () => setHayLocal(estadoDeVersion.hay); window.addEventListener("agro-version", oir); oir(); return () => window.removeEventListener("agro-version", oir); }, []);
  useEffect(() => {
    if (hay) return;
    let vivo = true;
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
    return () => { vivo = false; clearInterval(t); document.removeEventListener("visibilitychange", revisar); };
  }, [hay]);
  if (!hay) return null;
  return (
    <div className="sync-bar aviso-version" style={{ justifyContent: "space-between" }}>
      <span><Ic e="🔄" /> Hay una versión nueva de AgroGestión.{porSubir > 0 ? " Lo que falta por subir se queda guardado." : ""}</span>
      <button className="btn btn-accent btn-sm" style={{ width: "auto", flex: "0 0 auto", padding: "8px 14px" }} onClick={() => window.location.reload()}>Actualizar</button>
    </div>
  );
}

function TronarAProposito() { throw new Error("pantalla de prueba que truena"); }

// El botón flotante de Mensajes se guarda al deslizar hacia abajo y regresa al deslizar hacia arriba o al llegar arriba:
// fijo sobre la pantalla tapaba importes y botones de la orilla derecha, más en un teléfono angosto (22 dic).
function FlotanteDeMensajes({ pagina, alTocar }) {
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
  const { online, pending, fallidas, queue, justSynced, reintentando, reintentarFallidas, procesarCola, sinCuenta, soltarOcupadas } = useOffline();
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
        ligar = vinculo?.cuentaId === session.id || window.confirm(
          "¿Este teléfono se queda para que tu gente capture?\n\n" +
          "ACEPTAR — tu cuenta queda ligada sólo para SUBIR lo que capturen con su PIN. " +
          "Tus pantallas se cierran: para volver a entrar se pide tu contraseña.\n\n" +
          "CANCELAR — se cierra todo. Lo que alguien capture aquí se guarda en el teléfono y sube cuando una cuenta vuelva a entrar.");
      }
      if (ligar) {
        // ¿Es el teléfono de UNA persona (checa lo suyo, con su ubicación)? Sólo si hay alguien activado para eso.
        let soloDe = null;
        const conGps = (trabajadoresRef.current || []).filter(puedeChecarConGps);
        if (conGps.length && window.confirm("¿Este teléfono es de UNA persona, para que cheque lo suyo desde aquí con su ubicación?\n\nACEPTAR — la persona escribe su PIN y el teléfono queda como suyo: sólo ella checa aquí, y se anota dónde está.\n\nCANCELAR — se queda para tu gente, como siempre.")) {
          const r = quienEsPorPin(window.prompt("Que la persona escriba su PIN:") || "", conGps);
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
  const [sincronizando, setSincronizando] = useState(false);
  // Qué NO se pudo leer de la nube en la última bajada, y qué vino recortado.
  // Se guarda para poder decirlo en pantalla: un dato que falta no es un cero,
  // y no haber mirado no es estar limpio.
  const [avisosLectura, setAvisosLectura] = useState({ fallas: [], topes: [], cuando: null });
  // Lo de los demás aparatos se vuelve a bajar solo cada cierto rato y al regresar a la app (`tocaBajar`), no sólo al entrar.
  const [ronda, setRonda] = useState(0);
  const ultimaBajada = useRef(0);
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
      setSincronizando(true);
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
            pendientes: lsGet(LLAVES.cola), fallidas: lsGet(LLAVES.fallidas), llaveDatos: LLAVES.datos,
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
        setData(prev => { const m = mezclarConNube(prev, datosNube); for (const x of m.porSubir || []) porSubir.set(x.tabla + "/" + x.registro.id, x); for (const r of m.reubicados || []) movidos.add(r.tabla + "/" + r.de); return m.datos; });
        // Lo que la base había rechazado por identificador ocupado ya se reubicó con uno nuevo: deja de estar «sin subir».
        setTimeout(() => { for (const x of porSubir.values()) replicarRef.current?.("upd", x.tabla, x.registro); if (movidos.size) soltarOcupadas(movidos); }, 50);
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
      } finally {
        if (activo) setSincronizando(false);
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
  const irCon = useCallback((p, param) => { setPageRaw(p); setNavParam(param || null); }, []);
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
  const replicarRef = useRef(null);
  const replicarANube = useCallback((operacion, sec, payload) => {
    if (!supabaseListo) return;
    if (!TABLAS_NUBE.includes(sec)) return;
    // Si no hay conexión, directo a la cola.
    if (!online) {
      queue(operacion, sec, payload);
      return;
    }
    // Hay conexión: intentar enviar ya. Si falla, encolar.
    (async () => {
      try {
        if (operacion === "del") await borrarRegistro(sec, payload);
        else await guardarRegistro(sec, payload);
      } catch (e) {
        console.warn(`Replicar falló (${operacion} ${sec}), encolando:`, e?.message);
        queue(operacion, sec, payload);
      }
    })();
  }, [online, queue]);

  // Marca de tiempo de cuándo la PERSONA tocó el registro en este aparato.
  // Sin esto, lo capturado sin señal perdía siempre contra la nube al volver
  // el internet: la nube trae marca (se la pone dataApi al subir) y lo local
  // no traía ninguna, así que la corrección que alguien acababa de hacer
  // desaparecía de la pantalla. No se sube a Supabase (dataApi la descarta).
  // Cada registro que nace o se toca aquí lleva la marca de ESTE espacio. La
  // base rechaza lo que llegue sin ella (hoja SQL 31): así nada guardado para
  // otro proyecto, ni de cuando la app estaba a prueba, entra a la operación.
  replicarRef.current = replicarANube;
  const marcarTocado = (item) => marcarEspacio({ ...item, _actualizado: new Date().toISOString() }, ESPACIO);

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
    const it = marcarTocado(conservarNacimiento(apartarArchivosRef.current ? apartarArchivosRef.current(sec, item) : item, guardadoDe(sec, item.id)));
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
      return marcarTocado({ id: a.id, ruta: a.ruta, tipo: a.tipo, bytes: a.bytes, de: sec, cuando: new Date().toISOString() });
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
    const ni = marcarTocado(conNacimiento({ ...item, id: item.id || `${sec[0]}${unico()}${Math.floor(Math.random() * 1000)}` }));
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
    const motivo = (await pedirTexto(`Cancelar ${etiqueta}.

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
    upd(sec, {
      ...r, cancelado: false,
      // Se conserva el rastro de que estuvo cancelado y por qué.
      historialCancelacion: [...(r.historialCancelacion || []), {
        motivo: r.motivoCancelacion, por: r.canceladoPor, en: r.canceladoEn,
        reactivadoPor: session?.nombre || session?.id || "—", reactivadoEn: new Date().toISOString(),
      }],
    });
    anotarEnBitacora("reactivo", sec, r, { motivoOriginal: r.motivoCancelacion });
    // Y su gasto ligado, si se había cancelado junto con él.
    if (sec === "cajachica") for (const e of (data.egresos || []).filter(x => x.cajachicaId === id && estaCancelado(x) && String(x.motivoCancelacion || "").startsWith("Se canceló su movimiento de caja chica"))) {
      upd("egresos", { ...e, cancelado: false, historialCancelacion: [...(e.historialCancelacion || []), { motivo: e.motivoCancelacion, por: e.canceladoPor, en: e.canceladoEn, reactivadoPor: session?.nombre || session?.id || "—", reactivadoEn: new Date().toISOString() }] });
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
        return { ...o, item: marcarTocado(conAutor(o.sec, conMarca, sesionRef.current)) };
      }
      return { ...o, item: marcarTocado(conservarNacimiento(o.item, guardadoDe(o.sec, o.item.id))) };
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
    const t = setTimeout(() => { precargar(PANTALLAS_DE[session.role] || []); }, 4000);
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
  const ctxMenu = useMemo(() => ({
    rol: rolMenu, prefs: prefsMenu, cambiar: cambiarPrefsMenu, pagina: page, conCuenta: !!(session?.cuenta && supabaseListo), tarjetas: tarjetasMenu,
    ir: (id) => { setMenuAbierto(null); setPage(id); },
    abrir: (acomodar) => setMenuAbierto(acomodar ? "acomodar" : "ver"), cerrar: () => setMenuAbierto(null),
    verComo: puedeVerComo(session) ? { data, entrar: verComo } : null,
  }), [rolMenu, prefsMenu, cambiarPrefsMenu, page, session, tarjetasMenu, data, verComo]);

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
        {!pantallaAncha && <BarraDeLaApp session={session} enLinea={online} porSubir={pending.length} noSubieron={(fallidas || []).length} alBuscar={conMenu && !clavado ? () => { setMenuAbierto("buscar"); window.scrollTo(0, 0); } : null} />}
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
                 `Estas tablas traen sólo los registros más recientes, porque ya llegaron a su tope de lectura:\n\n${avisosLectura.topes.map(t => `• ${t.tabla} — se bajaron ${t.tope}`).join("\n")}\n\nHay más historial en la nube que no está en este aparato. Los reportes que abarquen fechas viejas no lo incluyen.`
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
          {session && page === "home" && <AvisoGastoIA session={session} />}
          <MenuCtx.Provider value={ctxMenu}>
          {session && !clavado && page !== "home" && <TutorialDePantalla pantalla={page} data={data} add={add} session={session} />}
          <ErrorBoundary key={`${session.role}-${page}`} onReset={() => { setSession(null); setPage("home"); setNavParam(null); }}>
            {import.meta.env.DEV && page === "__tronar" && <TronarAProposito />}
            {isAdmin && <>
              {page === "caja-bodega" && <CajaBodega data={data} add={add} session={session} onClose={() => setPage("home")} />}
              {page === "visitas" && <Visitas data={data} add={add} session={session} onClose={() => setPage("home")} />}
              {page === "riego" && <Riego parcelaInicial={navParam?.parcelaId} data={data} add={add} upd={upd} session={session} onClose={() => setPage("home")} />}
              {page === "nutricion" && <Nutricion data={data} add={add} upd={upd} session={session} onClose={() => setPage("home")} />}
              {page === "salidas" && <SalidasBascula data={data} add={add} upd={upd} session={session} hojaInicial={navParam?.hojaDeEnvios} onClose={() => setPage("home")} />}
              {page === "home" && <AdminHome data={data} alertas={alertas} onNav={setPage} onIr={irCon} onLogout={cerrarSesion} pending={pending} online={online} add={add} upd={upd} session={session} />}
              {page === "movimientos" && <AdminMovimientos data={data} add={add} upd={upd} del={del} setInv={setInv} />}
              {page === "reportes" && <AdminReportes data={data} navParam={navParam} setNavParam={setNavParam} add={add} session={session} />}
              {page === "contabilidad" && <AdminContabilidad data={data} add={add} upd={upd} del={del} cancelar={cancelar} reactivar={reactivar} setInv={setInv} onNav={setPage} session={session} />}
              {page === "importar" && <ImportarDocumentos data={data} add={add} upd={upd} session={session} onIrCon={irCon} onClose={() => setPage("home")} />}
              {page === "papeles" && <BuzonPapeles data={data} add={add} upd={upd} setInv={setInv} session={session} almacenDe={navParam?.almacenDe} compartido={compartido} onClose={() => setPage("home")} />}
              {page === "banco" && <EstadoDeCuenta data={data} add={add} upd={upd} session={session} onClose={() => setPage("home")} />}
              {page === "socios" && <SociosYBolsas data={data} add={add} upd={upd} session={session} onClose={() => setPage("home")} />}
              {page === "pos" && <PuntoDeVenta data={data} add={add} upd={upd} session={session} onClose={() => setPage("home")} />}
              {page === "cuenta-socios" && <CuentaSocios data={data} add={add} upd={upd} session={session} onClose={() => setPage("home")} />}
              {page === "aldia" && <AlDia data={data} onClose={() => setPage("home")} />}
              {page === "ganado" && <Ganado data={data} add={add} upd={upd} session={session} onClose={() => setPage("home")} />}
              {page === "bitacora" && <Bitacora data={data} onClose={() => setPage("home")} />}
              {page === "vales" && <AlmacenVales data={data} add={add} upd={upd} setInv={setInv} session={session} onClose={() => setPage("home")} />}
              {page === "entregas" && <EntregasAlmacen data={data} add={add} upd={upd} session={session} onNav={setPage} onClose={() => setPage("home")} />}
              {page === "fito" && <HojaDeFito data={data} add={add} upd={upd} session={session} onClose={() => setPage("home")} />}
              {page === "chat" && <ChatDelRancho data={data} add={add} upd={upd} session={session} abrir={desdeAviso} onIr={irCon} onClose={() => setPage("home")} />}
              {page === "dron" && <RecorridoDron data={data} add={add} upd={upd} session={session} onClose={() => setPage("home")} />}
              {page === "eldia" && <ElDia data={data} add={add} upd={upd} session={session} abrirEn={navParam?.tab} fechaInicial={navParam?.fecha} onClose={() => setPage("home")} />}
              {page === "proveedores" && <AdminProveedores data={data} add={add} upd={upd} del={del} cancelar={cancelar} reactivar={reactivar} onBack={() => setPage("contabilidad")} />}
              {page === "inventario" && <AdminInventario data={data} add={add} upd={upd} del={del} setInv={setInv} session={session} />}
              {page === "equipo" && <AdminEquipo data={data} add={add} upd={upd} del={del} session={session} onBack={() => setPage("home")} />}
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
              {page === "respaldo" && <RespaldoDatos data={data} crudos={rawData} setData={setData} pendientes={pending.length} onClose={() => setPage("home")} />}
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
              {page === "nomina" && <NominaSemanal data={data} add={add} upd={upd} session={session} onIr={irCon} onClose={() => setPage("home")} />}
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
              {page === "salidas" && <SalidasBascula data={data} add={add} upd={upd} session={session} hojaInicial={navParam?.hojaDeEnvios} onClose={() => setPage("home")} />}
              {page === "home" && <EncargadoHome data={data} session={session} onNav={setPage} onLogout={cerrarSesion} online={online} />}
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
              {page === "bitacora" && <Bitacora data={data} onClose={() => setPage("home")} />}
              {page === "vales" && <AlmacenVales data={data} add={add} upd={upd} setInv={setInv} session={session} onClose={() => setPage("home")} />}
              {page === "entregas" && <EntregasAlmacen data={data} add={add} upd={upd} session={session} onNav={setPage} onClose={() => setPage("home")} />}
              {page === "fito" && <HojaDeFito data={data} add={add} upd={upd} session={session} onClose={() => setPage("home")} />}
              {page === "chat" && <ChatDelRancho data={data} add={add} upd={upd} session={session} abrir={desdeAviso} onIr={irCon} onClose={() => setPage("home")} />}
              {page === "dron" && <RecorridoDron data={data} add={add} upd={upd} session={session} onClose={() => setPage("home")} />}
              {page === "mapa" && <MapaAgricola onIrCon={irCon} data={data} add={add} upd={upd} session={session} onClose={() => setPage("home")} onNav={setPage} />}
              {page === "eldia" && <ElDia data={data} add={add} upd={upd} session={session} abrirEn={navParam?.tab} fechaInicial={navParam?.fecha} onClose={() => setPage("home")} />}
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
              {page === "reportes" && <AdminReportes data={data} soloLectura={true} session={session} />}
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
          {conMenu && pantallaAncha && ctxMenu.verComo && <div style={{ padding: "8px 10px" }}><VerComoOtroPerfil {...ctxMenu.verComo} /></div>}
        </nav>}
        {registrarAbierto && !clavado && <QueRegistrar rol={rolMenu} onCerrar={() => setRegistrarAbierto(false)} onIr={(x) => { setRegistrarAbierto(false); irCon(x.pagina, x.tab ? { tab: x.tab } : null); }} />}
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

// UNA SOLA ENTRADA. Nadie escoge su perfil: se escribe el PIN o el correo, o se enseña la credencial, y la app sabe
// quién es. Registrar asistencia va aparte y no abre sesión. Las reglas están en acceso.js.
function LoginScreen({ data, add, upd, onLogin, vinculo = null, eventosListos = true, cerradaSola = false }) {
  const [externo, setExterno] = useState(false);       // «soy externo y no tengo PIN»: entra con su nombre
  const [cred, setCred] = useState(null);              // null · { leyendo:true } · { texto, persona } — la credencial ya leída, falta el PIN
  const [checando, setChecando] = useState(false);     // la puerta de asistencia: checar sin abrir sesión
  const [marca, setMarca] = useState(null);            // { tono, titulo, linea } — lo último que se checó aquí
  const [pinChk, setPinChk] = useState("");
  const puerta = puertaDeAsistencia(vinculo);
  const eventosRef = useRef(data.eventos || []); eventosRef.current = data.eventos || [];
  const limpiaMarca = useRef(null);
  useEffect(() => () => clearTimeout(limpiaMarca.current), []);
  const [busq, setBusq] = useState("");
  const [pwd, setPwd] = useState("");
  const [error, setError] = useState("");
  const [cargando, setCargando] = useState(false);
  // Crear cuenta sin pasar por ningún panel: la persona se registra con su
  // correo y la base le da el perfil que le toca (por invitación, o con el
  // código de arranque si es uno de los dos primeros administradores).
  const [crear, setCrear] = useState(false);
  const [nuevo, setNuevo] = useState({ nombre: "", correo: "", pwd: "", pwd2: "" });
  const [codigo, setCodigo] = useState("");
  const [pideCodigo, setPideCodigo] = useState(false);
  const [aviso, setAviso] = useState("");
  // ¿La persona viene de tocar el enlace del correo de confirmación? Se le
  // dice qué pasó y se limpia la dirección. La sesión que ese enlace abre se
  // cierra: aquí se entra con correo y contraseña, para que el perfil se
  // reclame por el camino de siempre.
  const [reenviarA, setReenviarA] = useState("");
  useEffect(() => {
    const r = regresoDelCorreo(DIRECCION_AL_ABRIR);
    if (!r.viene) return;
    if (r.recuperar) {   // la sesión del enlace se conserva sólo para cambiar la contraseña; no abre ninguna pantalla
      setOlvide("nueva");
      try { window.history.replaceState(null, "", window.location.pathname); } catch { /* ignorar */ }
      return;
    }
    if (r.ok) setAviso(r.dice); else { setError(r.dice); setReenviarA(" "); }
    try { window.history.replaceState(null, "", window.location.pathname); } catch { /* ignorar */ }
    if (supabaseListo) setTimeout(() => { supabase.auth.signOut({ scope: "local" }).catch(() => {}); }, 1500);
  }, []);
  // Olvidé mi contraseña: "pedir" = escribir el correo para que llegue el enlace; "nueva" = ya volvió del enlace.
  const [olvide, setOlvide] = useState(false);
  const [nuevaPwd, setNuevaPwd] = useState({ a: "", b: "" });
  const salirDeOlvide = async () => {
    if (olvide === "nueva" && supabaseListo) { try { await supabase.auth.signOut({ scope: "local" }); } catch { /* ignorar */ } }
    setOlvide(false); setNuevaPwd({ a: "", b: "" }); setError("");
  };
  const pedirEnlace = async () => {
    setError(""); setAviso("");
    if (!supabaseListo) { setError("La conexión con la nube no está configurada"); return; }
    const correo = busq.trim().toLowerCase();
    if (!esCorreo(correo)) { setError("Escribe el correo de tu cuenta"); return; }
    setCargando(true);
    try {
      const { error: e } = await supabase.auth.resetPasswordForEmail(correo, { redirectTo: window.location.origin });
      if (e && /rate|seconds|limit/i.test(e.message)) setError("Se acaba de mandar uno, o ya se mandaron varios en esta hora. Espera unos minutos y vuelve a intentar.");
      else if (e && /fetch|network/i.test(e.message)) setError("No se pudo conectar. Intenta de nuevo.");
      else { setOlvide(false); setPwd(""); setAviso(AVISO_DE_ENLACE); }
    } catch { setError("No se pudo conectar. Intenta de nuevo."); }
    finally { setCargando(false); }
  };
  const guardarNueva = async () => {
    setError(""); setAviso("");
    const rev = revisarContrasenaNueva(nuevaPwd.a, nuevaPwd.b);
    if (!rev.ok) { setError(rev.dice); return; }
    setCargando(true);
    try {
      const { data: { session: ses } } = await supabase.auth.getSession();
      if (!ses) { setOlvide("pedir"); setError("Ese enlace ya se usó o caducó. Pide otro."); return; }
      const { error: e } = await supabase.auth.updateUser({ password: nuevaPwd.a });
      if (e) { setError(/different|same/i.test(e.message) ? "Esa es la contraseña que ya tenías. Escribe una distinta." : /weak|least|short/i.test(e.message) ? "Esa contraseña es muy fácil de adivinar. Escribe otra." : `No se pudo cambiar: ${e.message}`); return; }
      const correo = ses.user?.email || "";
      // Se cierra la sesión en TODOS los aparatos de esa cuenta: quien tuviera la contraseña vieja ya no entra.
      try { await supabase.auth.signOut({ scope: "global" }); } catch { /* ignorar */ }
      setOlvide(false); setNuevaPwd({ a: "", b: "" }); setBusq(correo); setPwd("");
      setAviso("Contraseña cambiada. Se cerró la sesión de esta cuenta en todos los aparatos: entra con tu correo y la contraseña nueva.");
    } catch { setError("No se pudo conectar. Intenta de nuevo."); }
    finally { setCargando(false); }
  };
  const reenviar = async () => {
    const correo = (busq.includes("@") ? busq : nuevo.correo).trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(correo)) { setError("Escribe tu correo arriba y vuelve a tocar \"Mandar otra vez\"."); return; }
    setCargando(true);
    try {
      const { error: e } = await supabase.auth.resend({ type: "signup", email: correo, options: { emailRedirectTo: window.location.origin } });
      if (e) setError(/rate|seconds|limit/i.test(e.message) ? "Se acaba de mandar uno. Espera un minuto y vuelve a intentar." : `No se pudo mandar: ${e.message}`);
      else { setError(""); setAviso(`Listo: se mandó otro correo de confirmación a ${correo}. Revisa también la carpeta de spam.`); }
    } catch { setError("No se pudo conectar. Intenta de nuevo."); }
    finally { setCargando(false); }
  };
  const crearCuenta = async () => {
    setError(""); setAviso("");
    if (!supabaseListo) { setError("La conexión con la nube no está configurada"); return; }
    const correo = nuevo.correo.trim().toLowerCase();
    if (!nuevo.nombre.trim()) { setError("Escribe tu nombre"); return; }
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(correo)) { setError("Ese correo no parece válido"); return; }
    if (nuevo.pwd.length < 10) { setError("La contraseña debe tener al menos 10 caracteres"); return; }
    if (nuevo.pwd !== nuevo.pwd2) { setError("Las dos contraseñas no coinciden"); return; }
    setCargando(true);
    try {
      const { data: r, error: e } = await supabase.auth.signUp({
        email: correo, password: nuevo.pwd,
        options: { data: { nombre: nuevo.nombre.trim() }, emailRedirectTo: window.location.origin },
      });
      if (e) { setError(/registered|already/i.test(e.message) ? "Ya existe una cuenta con ese correo. Entra con ella." : `No se pudo crear la cuenta: ${e.message}`); return; }
      setCrear(false); setBusq(correo); setPwd(""); setNuevo({ nombre: "", correo: "", pwd: "", pwd2: "" });
      setAviso(r?.session
        ? "Cuenta creada. Escribe tu contraseña para entrar."
        : "Cuenta creada. Te llegó un correo: toca el enlace para confirmarlo y regresa aquí a entrar con tu correo y contraseña.");
      if (r?.session) { try { await supabase.auth.signOut({ scope: "local" }); } catch { /* ignorar */ } }
    } catch { setError("No se pudo conectar con la nube. Intenta de nuevo."); }
    finally { setCargando(false); }
  };
  // Los 5 roles que pueden tener cuenta real (correo + contraseña).
  // Los demás (trabajador, cuadrilla, externo) entran solo por PIN.
  const esCuenta = !externo && !cred && busq.includes("@");
  const camino = caminoDeEntrada(busq);
  // Checar sin abrir sesión: sólo en un aparato que un encargado dejó para su gente. La marca queda a nombre de esa cuenta.
  const checar = (quienEs) => {
    const decir = (a) => { setMarca(a); clearTimeout(limpiaMarca.current); limpiaMarca.current = setTimeout(() => setMarca(null), a.toca ? 12000 : 4500); };
    if (!quienEs.ok) { decir({ tono: "mal", titulo: "No se registró", linea: quienEs.dice }); return; }
    if (!eventosListos) { decir({ tono: "aviso", titulo: "Un momento", linea: "Todavía se están cargando las marcas de este aparato." }); return; }
    const ahora = new Date();
    if (puerta.soloDe) { checarConGps(quienEs.trabajador, ahora, decir); return; }
    const r = marcar({ eventos: eventosRef.current, trabajador: quienEs.trabajador, via: quienEs.via, ahora: ahora.toISOString(), fecha: fechaLocal(ahora), quien: puerta.quien, lugar: NAVE, ventanaMin: ajusteVigente(eventosRef.current, "ventana_repetida_min").valor });
    if (!r.ok) { decir({ tono: r.repetida ? "aviso" : "mal", titulo: quienEs.trabajador.nombre, linea: r.dice }); return; }
    const guardado = add("eventos", r.evento); eventosRef.current = [...eventosRef.current, guardado];
    decir({ tono: r.sentido, titulo: quienEs.trabajador.nombre, linea: `${r.sentido === "entrada" ? "ENTRADA" : "SALIDA"} · ${horaCorta(r.evento.cuando)}`, toca: r.sentido === "entrada" ? tocaAlChecar(data, quienEs.trabajador.id, fechaLocal(ahora)) : null });
  };
  // En el teléfono propio: la ubicación del teléfono dice en qué rancho está (src/gps.js). Sin ubicación o lejos de todo
  // rancho no se registra; con poca precisión queda por revisar; en otro rancho se dice a qué fue.
  const checarConGps = (trabajador, ahora, decir) => {
    if (trabajador.id !== puerta.soloDe.id) { decir({ tono: "mal", titulo: "No se registró", linea: `Este teléfono es de ${puerta.soloDe.nombre}: aquí sólo checa esa persona.` }); return; }
    if (!navigator.geolocation) { decir({ tono: "mal", titulo: trabajador.nombre, linea: "Este teléfono no da la ubicación. Checa en el aparato de tu encargado." }); return; }
    decir({ tono: "aviso", titulo: trabajador.nombre, linea: "Buscando dónde estás…" });
    navigator.geolocation.getCurrentPosition((pos) => {
      const posicion = { lat: pos.coords.latitude, lng: pos.coords.longitude, precision: pos.coords.accuracy };
      const t = (data.trabajadores || []).find(x => x.id === trabajador.id) || trabajador;
      const donde = dondeEstoy({ posicion, ranchos: data.ranchos, ranchoHabitualId: t.ranchoId || null, ...reglasDeGps(eventosRef.current) });
      let motivo = "";
      if (donde.pideMotivo) { motivo = window.prompt(`${donde.dice}`) || ""; if (!motivo.trim()) { decir({ tono: "mal", titulo: t.nombre, linea: "No se registró: en otro rancho hay que decir a qué viniste." }); return; } }
      const r = marcaDesdeSuTelefono({ eventos: eventosRef.current, trabajador: t, soloDe: puerta.soloDe, ahora: ahora.toISOString(), fecha: fechaLocal(ahora), quien: puerta.quien, posicion, donde, motivo, ventanaMin: ajusteVigente(eventosRef.current, "ventana_repetida_min").valor });
      if (!r.ok) { decir({ tono: r.repetida ? "aviso" : "mal", titulo: t.nombre, linea: r.dice }); return; }
      const guardado = add("eventos", r.evento); eventosRef.current = [...eventosRef.current, guardado];
      decir({ tono: r.sentido, titulo: t.nombre, linea: `${r.sentido === "entrada" ? "ENTRADA" : "SALIDA"} · ${horaCorta(r.evento.cuando)} · ${donde.porRevisar ? "por revisar (poca precisión)" : donde.dice}` });
    }, () => decir({ tono: "mal", titulo: trabajador.nombre, linea: "No se pudo saber dónde estás (¿la ubicación está apagada o sin permiso?). No se registró: checa en el aparato de tu encargado." }),
    { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 });
  };
  const alLeerCredencial = (texto) => {
    const r = entrarConCredencial(texto, "", data);
    if (r.falta === "pin") { setCred({ texto, persona: r.persona }); setBusq(""); setError(""); }
    else { setCred(null); setError(r.dice || "No se pudo leer la credencial."); }
  };

  const entrar = async () => {
    setError(""); setAviso("");
    // ---- Camino A: cuenta real con correo y contraseña ----
    if (esCuenta) {
      if (!supabaseListo) { setError("La conexión con la nube no está configurada"); return; }
      if (!pwd) { setError("Escribe tu contraseña"); return; }
      setCargando(true);
      try {
        const { data: auth, error: errAuth } = await supabase.auth.signInWithPassword({
          email: busq.trim(), password: pwd,
        });
        if (errAuth) {
          const sinConfirmar = /confirm/i.test(errAuth.message);
          // Sin internet no se pudo preguntar: no es que la contraseña esté mal (antes decía «incorrectos»).
          if (noHuboConexion(errAuth, navigator.onLine)) { setError(SIN_INTERNET_EN_LA_PUERTA); setCargando(false); return; }
          setError(sinConfirmar ? "Falta confirmar tu correo: abre el mensaje que te llegó y toca el enlace." : "Correo o contraseña incorrectos");
          if (sinConfirmar) setReenviarA(busq.trim());
          setCargando(false); return;
        }
        // Buscar el perfil para saber el rol real
        // (La segunda lectura pide una columna más a propósito: así es una
        // consulta distinta y ningún navegador contesta con la respuesta
        // guardada de "todavía no tienes perfil".)
        const leerPerfil = (cols = "id, nombre, rol") => supabase.from("perfiles").select(cols).eq("id", auth.user.id).maybeSingle();
        let { data: perfil, error: errP } = await leerPerfil();
        if (!errP && !perfil) {
          // Primera vez: la base da el perfil si este correo fue invitado, o si
          // trae el código de arranque. Nadie se da perfil por su cuenta.
          const { error: errR } = await supabase.rpc("reclamar_acceso", { p_codigo: codigo.trim() || null });
          if (errR) {
            setPideCodigo(true);
            setError(errR.message || "Tu cuenta todavía no está invitada.");
            await supabase.auth.signOut({ scope: "local" });
            setCargando(false); return;
          }
          ({ data: perfil, error: errP } = await leerPerfil("id, nombre, rol, creado_en"));
        }
        if (errP || !sesionDeCuenta(perfil)) {
          setError("Tu cuenta entró pero no tiene un perfil asignado. Avisa al administrador.");
          await supabase.auth.signOut({ scope: "local" });
          setCargando(false); return;
        }
        onLogin(sesionDeCuenta(perfil));
        setCargando(false);
        return;
      } catch (e) {
        setError(SIN_INTERNET_EN_LA_PUERTA);
        setCargando(false); return;
      }
    }
    // ---- Camino B: la credencial ya leída + su PIN ----
    if (cred?.texto) {
      const r = entrarConCredencial(cred.texto, busq, data);
      if (r.ok) { onLogin(r.sesion); return; }
      setError(r.dice || "Escribe tu PIN."); return;
    }
    // ---- Camino C: externo, con su nombre (no ve nada de nadie: sólo reporta lo suyo) ----
    if (externo) {
      if (busq.trim().length < 5 || !/\s/.test(busq.trim())) { setError("Escribe tu nombre completo"); return; }
      const nombre = busq.trim().toUpperCase();
      let ext = (data.externos || []).find(e => e.nombre.toUpperCase() === nombre);
      if (!ext) { const newId = `ext${unico()}`; add("externos", { id: newId, nombre, fecha_registro: today() }); ext = { id: newId, nombre }; }
      onLogin({ role: "externo", nombre: ext.nombre, id: ext.id, sueldo_dia: ext.sueldo_dia || null }); return;
    }
    // ---- Camino D: PIN. La app busca de quién es; nadie escoge su perfil. ----
    // (La "cuenta técnica compartida" se retiró: su contraseña habría quedado en el JavaScript público. Hallazgo C-2.)
    if (camino !== "pin") { setError(camino === "vacio" ? "Escribe tu PIN o tu correo." : camino === "pin_corto" ? "El PIN es de 4 a 8 números." : "Escribe tu PIN (sólo números) o tu correo. Si no tienes ninguno de los dos, toca «Soy externo» o pídele tu PIN a tu encargado."); return; }
    const deCampo = quienEntraConPin(busq, data);
    if (deCampo.ok) { onLogin(deCampo.sesion); return; }
    if (deCampo.motivo === "repetido") { setError(deCampo.dice); return; }
    // No es de nadie de campo: ¿es el PIN propio de dirección? Sólo existe si alguien lo configuró (no hay PIN de fábrica),
    // y se baja FRESCO de la nube antes de comparar: lo que controla la puerta se trae antes de la puerta.
    let cfgSec = (data.config_seguridad || [])[0] || {};
    if (supabaseListo) {
      setCargando(true);
      try { const frescas = await leerColeccion("config_seguridad"); if (frescas && frescas[0]) { cfgSec = frescas[0]; upd("config_seguridad", frescas[0]); } } catch { /* sin conexión: usar lo local */ }
      setCargando(false);
    }
    let sinModoSeguro = false;
    for (const [rol, nombre] of [["admin", "Administrador"], ["dueno", "Dirección"], ["finanzas", "Finanzas"]]) {
      const r = await verificarPinDireccion(cfgSec, rol, busq.trim(), hashPin);
      if (r.ok) { onLogin({ role: rol, nombre, id: rol }); return; }
      if (r.motivo === "sin_modo_seguro") sinModoSeguro = true;
    }
    setError(sinModoSeguro ? "Tu navegador no soporta el modo seguro. Usa Chrome o Safari actualizado." : "PIN incorrecto. Si eres de dirección y no has puesto un PIN propio, entra con tu correo y tu contraseña.");
  };
  return (
    <div className="login-bg">
      <ThemeBtn style={{ position: "absolute", top: 14, right: 16, zIndex: 5 }} />
      <div className="login-hero">
        <div className="login-logo">
          {LOGO_AGROSELECTOS
            ? <img src={LOGO_AGROSELECTOS} alt="Agroselectos P&A" className="login-logo-img" />
            : <div className="login-emoji"><Ic e="🌿" /></div>}
        </div>
        <div className="login-title">AGROGESTIÓN</div>
        <div className="login-brand">Agroselectos P&amp;A</div>
      </div>
      <div className="login-sheet">
        {cerradaSola && <div className="card login-cerrada-sola" role="status" style={{ padding: 10, marginBottom: 10, border: "1px solid var(--gold)" }}><div className="text-sm">La sesión se cerró sola por no usarse un rato. Lo que se había capturado está guardado. Entra otra vez con tu PIN.</div></div>}
        {checando && puerta.ok ? <>
          <h3>Registrar mi entrada o salida</h3>
          {puerta.soloDe
            ? <div className="text-xs text-muted" style={{ marginBottom: 8 }}>Este es el teléfono de <b>{puerta.soloDe.nombre}</b>: aquí sólo checa esa persona. Se anota tu hora y dónde estás (con la ubicación del teléfono). No abre la app.</div>
            : <><div className="text-xs text-muted" style={{ marginBottom: 8 }}>Sólo queda anotada tu hora. No abre la app ni enseña nada de nadie. Este aparato lo dejó {puerta.quien.nombre}.</div>
              <LectorQR onLeer={(texto) => checar(quienEsPorQR(texto, quienesChecan(data)))} pausado={false} /></>}
          <div className={`chk-aviso ${marca ? marca.tono : "espera"}`} role="status" aria-live="polite">
            {marca ? <><div className="chk-aviso-t">{marca.titulo}</div><div className="chk-aviso-l">{marca.linea}</div><TocaHoy toca={marca.toca} data={data} /></> : <><div className="chk-aviso-t">Acerca tu credencial</div><div className="chk-aviso-l">o escribe tu PIN</div></>}
          </div>
          <div className="chk-pin">
            <div className="chk-pin-caja" aria-label="PIN para checar">{pinChk ? "•".repeat(pinChk.length) : <span className="text-muted">PIN</span>}</div>
            <div className="chk-teclas">
              {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map(k => <button key={k} onClick={() => setPinChk(x => (x + k).slice(0, 8))}>{k}</button>)}
              <button className="sec" onClick={() => setPinChk(x => x.slice(0, -1))}>Borrar</button>
              <button onClick={() => setPinChk(x => (x + "0").slice(0, 8))}>0</button>
              <button className="ok" disabled={pinChk.length < 4} onClick={() => { checar(quienEsPorPin(pinChk, quienesChecan(data))); setPinChk(""); }}>Checar</button>
            </div>
          </div>
          <button className="btn btn-outline mt-2" style={{ width: "100%" }} onClick={() => { setChecando(false); setMarca(null); setPinChk(""); }}>Quiero entrar a la app</button>
        </> : olvide ? <>
        <h3>{olvide === "nueva" ? "Pon tu contraseña nueva" : "Olvidé mi contraseña"}</h3>
        {olvide === "pedir" ? (
          <div className="form-group">
            <label className="form-label" htmlFor="olvide-correo">Correo de tu cuenta</label>
            <input id="olvide-correo" className="inp" type="email" autoCapitalize="none" placeholder="Tu correo" value={busq} onChange={e => setBusq(e.target.value)} onKeyDown={e => e.key === "Enter" && pedirEnlace()} />
            <div className="text-xs text-muted mt-2" style={{ paddingLeft: 4 }}>Te llega un mensaje con un enlace. Al tocarlo regresas aquí a escribir tu contraseña nueva. Nadie más la ve. Si entras con PIN, no es aquí: pídeselo a tu encargado.</div>
          </div>
        ) : (
          <div className="form-group">
            <label className="form-label" htmlFor="olvide-nueva">Contraseña nueva</label>
            <input id="olvide-nueva" className="inp" type="password" autoComplete="new-password" placeholder="Contraseña nueva (10 caracteres o más)" value={nuevaPwd.a} onChange={e => setNuevaPwd(n => ({ ...n, a: e.target.value }))} />
            <input className="inp mt-2" type="password" autoComplete="new-password" placeholder="Repite la contraseña" value={nuevaPwd.b} onChange={e => setNuevaPwd(n => ({ ...n, b: e.target.value }))} onKeyDown={e => e.key === "Enter" && guardarNueva()} />
            <div className="text-xs text-muted mt-2" style={{ paddingLeft: 4 }}>Apúntala o deja que tu teléfono la guarde. Al cambiarla se cierra la sesión de tu cuenta en todos los aparatos.</div>
          </div>
        )}
        {aviso && <div className="alert alert-green mb-3"><span className="alert-icon"><Ic e="✅" /></span><div className="alert-body"><div className="alert-desc">{aviso}</div></div></div>}
        {error && <div className="alert alert-red mb-3"><span className="alert-icon"><Ic e="❌" /></span><div className="alert-body"><div className="alert-desc">{error}</div></div></div>}
        {olvide === "pedir"
          ? <button className="btn btn-accent" onClick={pedirEnlace} disabled={cargando}>{cargando ? "Mandando..." : "Mandarme el enlace"}</button>
          : <button className="btn btn-accent" onClick={guardarNueva} disabled={cargando}>{cargando ? "Guardando..." : "Guardar mi contraseña nueva"}</button>}
        <button className="btn-ghost text-xs mt-2" style={{ width: "100%" }} onClick={salirDeOlvide}>Regresar a entrar</button>
        </> : <>
        <h3>{cred?.persona ? `Hola, ${cred.persona.nombre}` : externo ? "Entrar como externo" : crear ? "Crear mi cuenta" : "Entrar"}</h3>
        {puerta.ok && !crear && !cred && !externo && (
          <button className="btn btn-outline mb-3" style={{ width: "100%" }} onClick={() => { setChecando(true); setError(""); setAviso(""); }}><Ic e="🕒" /> Sólo vengo a registrar mi entrada o salida</button>
        )}
        {cred?.leyendo && <>
          <div className="text-xs text-muted" style={{ marginBottom: 6 }}>Enseña tu credencial a la cámara. La credencial dice quién eres; enseguida te pide tu PIN.</div>
          <LectorQR onLeer={alLeerCredencial} pausado={false} />
          <button className="btn-ghost text-xs mt-2" style={{ width: "100%" }} onClick={() => setCred(null)}>Mejor escribo mi PIN o mi correo</button>
        </>}
        {!crear && !cred?.leyendo && (
        <div className="form-group">
          <label className="form-label" htmlFor="entrada-campo">{cred?.persona ? "Tu PIN" : externo ? "Tu nombre completo" : esCuenta ? "Correo de la cuenta" : "Tu PIN o tu correo"}</label>
          <input id="entrada-campo" className="inp" autoComplete="off" autoCapitalize="none"
            type={!externo && !esCuenta && /^\d+$/.test(busq) ? "password" : "text"} inputMode={cred?.persona ? "numeric" : undefined}
            placeholder={cred?.persona ? "Escribe tu PIN" : externo ? "Ej: JUAN PEREZ GARCIA" : "Tu correo o tu PIN"}
            value={busq} onChange={e => setBusq(e.target.value)} onKeyDown={e => e.key === "Enter" && entrar()} />
          {esCuenta && (
            <input className="inp mt-2" type="password" placeholder="Contraseña"
              value={pwd} onChange={e => setPwd(e.target.value)} onKeyDown={e => e.key === "Enter" && entrar()} />
          )}
          <div className="text-xs text-muted mt-2" style={{ paddingLeft: 4 }}>
            {cred?.persona ? "La credencial dice quién eres; tu PIN demuestra que eres tú. Con la credencial sola no se abre la app."
              : externo ? "No necesitas PIN. Si es tu primera vez, se crea tu registro con tu nombre. Sólo vas a ver lo tuyo."
              : esCuenta ? "Cuenta con correo y contraseña" : "No hay que escoger perfil: con tu PIN o tu correo la app sabe quién eres y qué te toca."}
          </div>
        </div>)}
        {esCuenta && pideCodigo && !crear && (
          <div className="form-group">
            <label className="form-label">Código de arranque (sólo si te dieron uno)</label>
            <input className="inp" value={codigo} onChange={e => setCodigo(e.target.value.toUpperCase())} placeholder="XXXXX-XXXXX-XXXXX-XXXXX" autoCapitalize="characters" />
          </div>
        )}
        {crear && (
          <div className="form-group">
            <label className="form-label">Crear mi cuenta</label>
            <input className="inp" placeholder="Tu nombre completo" value={nuevo.nombre} onChange={e => setNuevo(n => ({ ...n, nombre: e.target.value }))} />
            <input className="inp mt-2" type="email" placeholder="Tu correo" value={nuevo.correo} onChange={e => setNuevo(n => ({ ...n, correo: e.target.value }))} />
            <input className="inp mt-2" type="password" placeholder="Contraseña (10 caracteres o más)" value={nuevo.pwd} onChange={e => setNuevo(n => ({ ...n, pwd: e.target.value }))} />
            <input className="inp mt-2" type="password" placeholder="Repite la contraseña" value={nuevo.pwd2} onChange={e => setNuevo(n => ({ ...n, pwd2: e.target.value }))} />
            <div className="text-xs text-muted mt-2" style={{ paddingLeft: 4 }}>
              Sólo sirve si un administrador ya te invitó con ese correo, o si tienes el código de arranque. La contraseña es tuya: no se comparte con nadie.
            </div>
          </div>
        )}
        {aviso && <div className="alert alert-green mb-3"><span className="alert-icon"><Ic e="✅" /></span><div className="alert-body"><div className="alert-desc">{aviso}</div></div></div>}
        {error && <div className="alert alert-red mb-3"><span className="alert-icon"><Ic e="❌" /></span><div className="alert-body"><div className="alert-desc">{error}</div></div></div>}
        {reenviarA && supabaseListo && !crear && (
          <button className="btn btn-outline mb-3" style={{ width: "100%" }} onClick={reenviar} disabled={cargando}>Mandar otra vez el correo de confirmación</button>
        )}
        {crear
          ? <button className="btn btn-accent" onClick={crearCuenta} disabled={cargando}>{cargando ? "Creando..." : "Crear mi cuenta"}</button>
          : !cred?.leyendo && <button className="btn btn-accent" onClick={entrar} disabled={cargando}>{cargando ? "Entrando..." : "Entrar →"}</button>}
        {!crear && !cred && !externo && (
          <button className="btn btn-outline mt-2" style={{ width: "100%" }} onClick={() => { setCred({ leyendo: true }); setError(""); setAviso(""); }}><Ic e="📷" /> Usar mi credencial</button>
        )}
        {(cred?.persona || externo) && (
          <button className="btn-ghost text-xs mt-2" style={{ width: "100%" }} onClick={() => { setCred(null); setExterno(false); setBusq(""); setError(""); }}>No soy yo: regresar</button>
        )}
        {!crear && !cred && !externo && (
          <button className="btn-ghost text-xs mt-2" style={{ width: "100%" }} onClick={() => { setExterno(true); setBusq(""); setError(""); setAviso(""); }}>Soy externo y no tengo PIN</button>
        )}
        {supabaseListo && esCuenta && !crear && (
          <button className="btn-ghost text-xs mt-2" style={{ width: "100%" }} onClick={() => { setOlvide("pedir"); setError(""); setAviso(""); }}>Olvidé mi contraseña</button>
        )}
        {supabaseListo && !cred && !externo && (
          <button className="btn-ghost text-xs mt-2" style={{ width: "100%" }} onClick={() => { setCrear(c => !c); setError(""); setAviso(""); }}>
            {crear ? "Ya tengo cuenta: entrar" : "Es mi primera vez: crear mi cuenta"}
          </button>
        )}
        {!puerta.ok && !crear && !cred && !externo && <div className="text-xs text-muted mt-2" style={{ textAlign: "center" }}>¿Sólo vienes a checar? {puerta.dice}</div>}
        </>}
        <InstalarLaApp estilo={{ marginTop: 14 }} />
      </div>
    </div>
  );
}

function AprobacionExternos({ data, upd, onBack, session }) {
  const pendientes = (data.actividades || [])
    .filter(a => a.estado === "pendiente_aprobacion")
    .sort((a, b) => b.fecha.localeCompare(a.fecha));
  const [tab, setTab] = useState("pendientes");
  const revisados = (data.actividades || [])
    .filter(a => a.estado === "aprobado" || a.estado === "rechazado")
    .filter(a => a.registradoPor?.tipo === "externo")
    .sort((a, b) => b.fecha.localeCompare(a.fecha))
    .slice(0, 30);

  // Aprobar es decir «esto se paga»: queda con quién lo decidió y cuándo. Rechazar pide el porqué (el externo lo ve).
  const revisa = () => ({ revisadoPor: session?.nombre || "", revisadoPorId: session?.id || "", revisadoEn: new Date().toISOString() });
  const aprobar = a => upd("actividades", { ...a, estado: "aprobado", ...revisa() });
  const rechazar = async a => { const motivo = ((await pedirTexto("¿Por qué se rechaza? Queda escrito con tu nombre.")) || "").trim(); if (!motivo) return; upd("actividades", { ...a, estado: "rechazado", motivoRechazo: motivo, ...revisa() }); };

  const renderAct = (a, showActions) => {
    const p = data.parcelas.find(x => x.id === a.parcelaId);
    const ext = (data.externos || []).find(e => e.id === a.registradoPor?.id);
    return (
      <div key={a.id} className="card" style={{ marginBottom: 10, padding: "12px 14px" }}>
        <div className="flex-b mb-1">
          <span style={{ fontWeight: 600, fontSize: 15 }}>{a.tipo}</span>
          {!showActions && (
            a.estado === "aprobado"
              ? <span style={{ fontSize: 12, background: "rgba(100,200,80,.15)", color: "var(--safe)", borderRadius: 6, padding: "2px 8px" }}><Ic e="✅" /> Aprobado</span>
              : <span style={{ fontSize: 12, background: "rgba(220,50,50,.12)", color: "var(--red)", borderRadius: 6, padding: "2px 8px" }}><Ic e="❌" /> Rechazado</span>
          )}
        </div>
        <div className="text-sm text-muted">{ext?.nombre || a.registradoPor?.nombre || "Externo"} · {p?.nombre || "Parcela"} · {a.fecha}</div>
        <div className="text-sm" style={{ marginTop: 4 }}>
          Pago: <b>{nombreDeModalidad(a.modalidadPago)}</b> · MO: <b>${(a.costoMO || 0).toLocaleString("es-MX")}</b> · Total: <b>${(a.costoTotal || 0).toLocaleString("es-MX")}</b>
        </div>
        {showActions && a.modalidadPago === "jornal" && (() => { const base = Number(ext?.sueldo_dia) || Number(ajusteVigente(data.eventos || [], "tarifa_externo_dia").valor) || 0; const pide = Number(a.externo_tarifa ?? a.costoMO) || 0;
          return !base ? <div className="text-xs text-muted" style={{ marginTop: 4 }}>El rancho no tiene un pago base para externos: no hay con qué compararlo.</div>
            : pide !== base ? <div className="text-xs" style={{ marginTop: 4, color: "var(--gold)" }}>Lo de siempre es {fmt(base)} por día; aquí se pide {fmt(pide)} ({pide > base ? "+" : "−"}{fmt(Math.abs(pide - base))}). Revisa que sea un caso acordado.</div> : null; })()}
        {!showActions && a.revisadoPor && <div className="text-xs text-muted" style={{ marginTop: 4 }}>{a.estado === "aprobado" ? "Lo aprobó" : "Lo rechazó"} {a.revisadoPor}{a.motivoRechazo ? `: «${a.motivoRechazo}»` : ""}</div>}
        {a.observaciones ? <div className="text-sm text-muted" style={{ fontStyle: "italic", marginTop: 2 }}>{a.observaciones}</div> : null}
        {showActions && (
          <div className="flex-b mt-2" style={{ gap: 8 }}>
            <button className="btn btn-accent" style={{ flex: 1, fontSize: 13 }} onClick={() => aprobar(a)}><Ic e="✅" /> Aprobar</button>
            <button className="btn btn-outline" style={{ flex: 1, fontSize: 13, color: "var(--red)", borderColor: "var(--red)" }} onClick={() => rechazar(a)}><Ic e="❌" /> Rechazar</button>
          </div>
        )}
      </div>
    );
  };

  return (
    <div>
      <div className="top-bar">
        <button className="btn-ghost" onClick={onBack}>← Volver</button>
        <h2 style={{ flex: 1 }}>Aprobación de Externos</h2>
      </div>
      <div className="section-pad">
        <div className="tabs-pill" style={{ padding: "0 0 12px" }}>
          <button className={`tab-pill${tab === "pendientes" ? " active" : ""}`} onClick={() => setTab("pendientes")}>
            Pendientes {pendientes.length > 0 && <span className="badge badge-gold" style={{ marginLeft: 4 }}>{pendientes.length}</span>}
          </button>
          <button className={`tab-pill${tab === "revisados" ? " active" : ""}`} onClick={() => setTab("revisados")}>Revisados</button>
        </div>
        {tab === "pendientes" && (
          pendientes.length === 0
            ? <div className="text-center text-muted" style={{ padding: 40 }}>No hay registros pendientes.</div>
            : pendientes.map(a => renderAct(a, true))
        )}
        {tab === "revisados" && (
          revisados.length === 0
            ? <div className="text-center text-muted" style={{ padding: 40 }}>Ningún registro revisado aún.</div>
            : revisados.map(a => renderAct(a, false))
        )}
      </div>
    </div>
  );
}
// Con una base detrás, lo sensible (pagos, cierres, prestaciones, reglas) sólo cuenta cuando ELLA lo autoriza (hoja 37).
exigirValidacion(supabaseListo);

function Checador({ data, add, session, onNav, onIr, onClose, listo = true, cerrado = null, onCerrar, onAbrir }) {
  // En la lista del día salen los trabajadores, y los encargados sólo si ya checaron hoy: para ellos el checador no es obligatorio.
  const trabajadores = (data.trabajadores || []).concat((data.encargados || []).filter(e => (data.eventos || []).some(x => x.tipo === "marca" && x.fecha === today() && x.datos?.trabajadorId === e.id)));
  const [lugarId, setLugarId] = useState("nave");
  const [pin, setPin] = useState("");
  const [aviso, setAviso] = useState(null);     // { tono, titulo, linea }
  const limpiar = useRef(null);
  const eventosRef = useRef(data.eventos || []); eventosRef.current = data.eventos || [];
  const lugar = lugarId === "nave" ? NAVE : (() => { const r = (data.ranchos || []).find(x => x.id === lugarId); return { tipo: "rancho", id: lugarId, nombre: r?.nombre || "Rancho" }; })();
  const decir = (a) => { setAviso(a); clearTimeout(limpiar.current); limpiar.current = setTimeout(() => setAviso(null), a.toca ? 12000 : 4500); };
  useEffect(() => () => clearTimeout(limpiar.current), []);

  const registrar = (quienEs) => {
    if (!quienEs.ok) { decir({ tono: "mal", titulo: "No se registró", linea: quienEs.dice }); return; }
    const ahora = new Date();
    if (!listo) { decir({ tono: "aviso", titulo: "Un momento", linea: "Todavía se están cargando las marcas de este aparato." }); return; }
    const r = marcar({ eventos: eventosRef.current, trabajador: quienEs.trabajador, via: quienEs.via, ahora: ahora.toISOString(), fecha: fechaLocal(ahora), quien: quienDe(session), lugar, ventanaMin: ajusteVigente(eventosRef.current, "ventana_repetida_min").valor });
    if (!r.ok) { decir({ tono: r.repetida ? "aviso" : "mal", titulo: quienEs.trabajador.nombre, linea: r.dice }); return; }
    const guardado = add("eventos", r.evento);
    eventosRef.current = [...eventosRef.current, guardado];   // la siguiente lectura ya la ve, aunque React no haya pintado
    // Al entrar se le dice a qué va según el plan. Sólo informa: checar no da por hecho lo planeado.
    const toca = r.sentido === "entrada" ? tocaAlChecar(data, quienEs.trabajador.id, fechaLocal(ahora)) : null;
    decir({ tono: r.sentido, titulo: quienEs.trabajador.nombre, linea: `${r.sentido === "entrada" ? "ENTRADA" : "SALIDA"} · ${horaCorta(r.evento.cuando)}${lugar.tipo !== "nave" ? ` · ${lugar.nombre}` : ""}`, toca });
  };
  const conPin = () => { if (pin) { registrar(quienEsPorPin(pin, quienesChecan(data))); setPin(""); } };
  const hoy = today();
  const r = resumenDeAsistencia(data.eventos, trabajadores, { fecha: hoy, hoy, ahora: new Date().toISOString() });
  // Sin PIN y sin credencial NO se puede checar: decir «checan con PIN» a quien no lo tiene mandaba a un callejón (4 dic).
  const sinNada = trabajadores.filter(t => t.activo !== false && !t._porBaja && !t.credencial?.codigo && String(t.pin ?? "").trim() === "").length;
  const sinCredencial = trabajadores.filter(t => t.activo !== false && !t._porBaja && !t.credencial?.codigo).length - sinNada;
  const [candado, setCandado] = useState(null);     // null · "cerrar" · "abrir"
  const [clave, setClave] = useState("");
  const [diceCandado, setDiceCandado] = useState("");
  const conCandado = () => {
    if (candado === "cerrar") { const d = onCerrar(clave); if (d) { setDiceCandado(d); return; } }
    else if (!onAbrir(clave)) { setDiceCandado("Esa no es la clave."); setClave(""); return; }
    setCandado(null); setClave(""); setDiceCandado("");
  };

  return (
    <div>
      <div className="top-bar">
        {!cerrado && <button className="btn-ghost" onClick={onClose}>‹</button>}
        <h2 style={{ flex: 1 }}>Checador</h2>
        {cerrado
          ? <button className="btn btn-outline btn-sm" onClick={() => { setCandado("abrir"); setClave(""); setDiceCandado(""); }}><Ic e="🔒" /> Abrir</button>
          : <>
            <button className="btn btn-outline btn-sm" onClick={() => { setCandado("cerrar"); setClave(""); setDiceCandado(""); }}><Ic e="🔒" /> Dejar cerrada</button>
            <button className="btn btn-outline btn-sm" onClick={() => onNav("jornadas")}>Ver el día</button>
          </>}
      </div>
      {candado && (
        <div className="modal-overlay" onClick={e => { if (e.target === e.currentTarget) setCandado(null); }}>
          <div className="modal-sheet">
            <div className="card-title">{candado === "cerrar" ? "Dejar la tableta cerrada en el checador" : "Abrir la tableta"}</div>
            <div className="text-sm text-muted" style={{ marginBottom: 12 }}>
              {candado === "cerrar"
                ? "Desde aquí sólo se podrá checar: sin menú, sin regresar, y sigue así aunque se apague. Para abrirla hará falta la clave que pongas ahora. Apúntala: si se olvida, hay que cerrar la sesión de este aparato y volver a entrar."
                : `La cerró ${cerrado?.por || "alguien"}. Escribe la clave que puso.`}
            </div>
            <input className="inp" type="password" inputMode="numeric" autoComplete="off" placeholder="Clave de 4 a 8 números" aria-label="Clave del checador" value={clave} onChange={e => setClave(e.target.value.replace(/\D/g, "").slice(0, 8))} style={{ marginBottom: 10 }} />
            {diceCandado && <div className="text-sm" style={{ color: "var(--red)", marginBottom: 10 }}>{diceCandado}</div>}
            <div style={{ display: "flex", gap: 8 }}>
              <button className="btn btn-outline" style={{ flex: 1 }} onClick={() => setCandado(null)}>No</button>
              <button className="btn btn-accent" style={{ flex: 1 }} disabled={clave.length < 4} onClick={conCandado}>{candado === "cerrar" ? "Cerrar" : "Abrir"}</button>
            </div>
          </div>
        </div>
      )}
      <div className="section-pad">
        <div className="chk-lugar">
          <span className="text-sm text-muted">Estás registrando en</span>
          <select className="inp" value={lugarId} disabled={!!cerrado} onChange={e => setLugarId(e.target.value)} aria-label="Dónde se registra">
            <option value="nave">La nave</option>
            {(data.ranchos || []).map(x => <option key={x.id} value={x.id}>Llegó directo a: {x.nombre}</option>)}
          </select>
        </div>
        {lugar.tipo !== "nave" && <div className="text-xs" style={{ color: "var(--gold)", margin: "-4px 2px 10px" }}>Llegada directa a campo: queda registrado que la autorizó {session.nombre}.</div>}

        <LectorQR onLeer={(texto) => registrar(quienEsPorQR(texto, quienesChecan(data)))} pausado={false} />

        <div className={`chk-aviso ${aviso ? aviso.tono : "espera"}`} role="status" aria-live="polite">
          {aviso ? <><div className="chk-aviso-t">{aviso.titulo}</div><div className="chk-aviso-l">{aviso.linea}</div><TocaHoy toca={aviso.toca} data={data} /></>
            : <><div className="chk-aviso-t">Acerca tu credencial</div><div className="chk-aviso-l">o escribe tu PIN</div></>}
        </div>

        <div className="chk-pin">
          <div className="chk-pin-caja" aria-label="PIN">{pin ? "•".repeat(pin.length) : <span className="text-muted">PIN</span>}</div>
          <div className="chk-teclas">
            {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map(n => <button key={n} onClick={() => setPin(p => (p + n).slice(0, 8))}>{n}</button>)}
            <button className="sec" onClick={() => setPin(p => p.slice(0, -1))}>Borrar</button>
            <button onClick={() => setPin(p => (p + "0").slice(0, 8))}>0</button>
            <button className="ok" onClick={conPin} disabled={pin.length < 4}>Checar</button>
          </div>
        </div>

        <div className="stat-row chk-tres" style={{ marginTop: 14 }}>
          <div className="stat-card"><div className="stat-label">Adentro</div><div className="stat-val">{r.adentro.length}</div></div>
          <div className="stat-card"><div className="stat-label">Ya salieron</div><div className="stat-val">{r.salieron.length}</div></div>
          <div className="stat-card"><div className="stat-label">Sin llegar</div><div className="stat-val">{r.sinLlegar.length}</div></div>
        </div>
        {sinNada > 0 && <div className="text-xs" role="note" aria-label="Quiénes no pueden checar todavía" style={{ marginTop: 8, color: "var(--gold)" }}>{sinNada === 1 ? "1 persona no tiene" : `${sinNada} personas no tienen`} PIN ni credencial: todavía no {sinNada === 1 ? "puede" : "pueden"} checar. Mientras, su día se registra en El día → «Por cortes».
          {!cerrado && session.role === "admin" && onIr ? <button className="acc-link" style={{ marginLeft: 4 }} onClick={() => onIr("arranque", { tab: "falta" })}>Ponerles PIN</button> : " El PIN se los pone un administrador (Arranque → «Qué falta»)."}</div>}
        {sinCredencial > 0 && <div className="text-xs text-muted" style={{ marginTop: 8 }}>{sinCredencial} trabajador(es) todavía no tienen credencial: checan con PIN.</div>}
      </div>
    </div>
  );
}

// Una credencial por trabajador, con su QR, para imprimir y enmicar.
function Credenciales({ data, upd, session, onClose }) {
  const activos = (data.trabajadores || []).map(t => ({ ...t, _sec: "trabajadores" })).concat((data.encargados || []).map(t => ({ ...t, _sec: "encargados" }))).filter(t => t.activo !== false).sort((a, b) => (a.nombre || "").localeCompare(b.nombre || ""));
  const con = activos.filter(t => t.credencial?.codigo), sin = activos.filter(t => !t.credencial?.codigo && t._sec === "trabajadores");   // a un encargado se le emite una por una: para él es opcional
  const [sel, setSel] = useState({});       // a quién imprimir; vacío = a todos los que tienen
  // Emitir cambia la ficha de la persona, y eso es de la administración (Luis, 24 nov). El encargado las ve y las imprime.
  const puedeEmitir = session?.role === "admin";
  const emitir = ({ _sec, ...t }) => upd(_sec, emitirCredencial(t, { cuando: new Date().toISOString(), quien: quienDe(session) }));
  const emitirFaltantes = () => sin.forEach(emitir);
  const otra = (t) => { if (window.confirm(`Se va a emitir OTRA credencial para ${t.nombre}. La que trae ahora deja de servir en cuanto este aparato y el checador sincronicen. ¿Seguro?`)) emitir(t); };
  const elegidos = con.filter(t => sel[t.id]);
  const aImprimir = elegidos.length ? elegidos : con;
  return (
    <div>
      <div className="top-bar"><button className="btn-ghost" onClick={onClose}>‹</button><h2>Credenciales</h2></div>
      <div className="section-pad">
        <div className="card">
          <div className="text-sm text-muted" style={{ marginBottom: 10 }}>Cada credencial trae un código propio. No lleva el PIN, el sueldo ni ningún dato de la persona: si se pierde, se emite otra y la vieja deja de servir.</div>
          {activos.length === 0 && <div className="text-sm">Todavía no hay trabajadores dados de alta. Se dan de alta en Equipo.</div>}
          {sin.length > 0 && puedeEmitir && <button className="btn btn-accent" style={{ width: "100%", marginBottom: 10 }} onClick={emitirFaltantes}>Emitir credencial a los {sin.length} que no tienen</button>}
          {sin.length > 0 && !puedeEmitir && <div className="text-sm cred-quien-emite" style={{ marginBottom: 10 }}>{sin.length} {sin.length === 1 ? "persona no tiene" : "personas no tienen"} credencial todavía. Las emite un administrador; aquí se ven y se imprimen.</div>}
          {con.length > 0 && <button className="btn btn-outline" style={{ width: "100%" }} onClick={() => window.print()}><Ic e="🖨️" /> Imprimir {elegidos.length ? `las ${elegidos.length} marcadas` : `las ${con.length}`}</button>}
        </div>
        {activos.length > 0 && (
          <div className="card">
            {activos.map(t => (
              <div key={t.id} className="mn-fila" style={{ borderTop: "1px solid var(--border-soft)", padding: "8px 0" }}>
                <label style={{ flex: 1, display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
                  <input type="checkbox" disabled={!t.credencial?.codigo} checked={!!sel[t.id]} onChange={e => setSel(x => ({ ...x, [t.id]: e.target.checked }))} />
                  <span className="mn-tx"><span className="mn-n">{t.nombre}</span>
                    <span className="mn-s">{t.credencial?.codigo ? `Emitida el ${fechaLocal(new Date(t.credencial.emitida))}${(t.credencialesAnteriores || []).length ? ` · van ${(t.credencialesAnteriores || []).length + 1}` : ""}` : "Sin credencial: checa con PIN"}</span></span>
                </label>
                {puedeEmitir && <button className="btn btn-outline btn-sm" onClick={() => (t.credencial?.codigo ? otra(t) : emitir(t))}>{t.credencial?.codigo ? "Emitir otra" : "Emitir"}</button>}
              </div>
            ))}
          </div>
        )}
        <div className="printable cred-hoja">
          {aImprimir.map(t => (
            <div key={t.id} className="cred">
              <img src={LOGO_AGRO} alt="" />
              <div className="cred-emp">AGROSELECTOS P&A</div>
              <DibujoQR texto={textoDeCredencial(t)} />
              <div className="cred-nom">{t.nombre}</div>
              {t.categoria && <div className="cred-cat">{nombreDeCategoria(t.categoria)}</div>}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// El aviso de lo entregado que nadie ha cerrado. Le sale al que lo trae y al
// encargado desde el primer plazo, y al administrador cuando pasa el segundo.
// (Es un aviso dentro de la app, al abrirla: no manda mensajes al teléfono.)
function AvisoEntregas({ data, session, onNav }) {
  const quien = quienDe(session);
  const estado = data.almacen;
  if (!estado || estado.lotes.length === 0) return null;
  const hoy = today();
  const plazos = { aviso_h: Number(ajusteVigente(data.eventos, "alm_aviso_h").valor), escala_h: Number(ajusteVigente(data.eventos, "alm_escala_h").valor), aviso_largo_d: Number(ajusteVigente(data.eventos, "alm_aviso_largo_d").valor), escala_largo_d: Number(ajusteVigente(data.eventos, "alm_escala_largo_d").valor) };
  const a = avisosPara(porCerrar(estado, { hoy, ahora: new Date().toISOString(), plazos }), quien);
  const deOtros = a.lista.filter(l => l.recibe.id !== quien.id);
  if (a.mios.length === 0 && deOtros.length === 0) return null;
  const puedeAbrir = quien.rol === "admin" || quien.rol === "encargado";
  return (
    <div className="section-pad" style={{ paddingBottom: 0 }}>
      {a.mios.length > 0 && (
        <div className="card" style={{ borderColor: a.mios.some(l => l.nivel === "aviso" || l.nivel === "escalado") ? "var(--gold)" : undefined }}>
          <div className="card-title" style={{ marginBottom: 4 }}>Traes del almacén</div>
          {a.mios.map(l => <div key={l.id} className="text-sm">{fmtN(l.saldo)} {l.unidad} de {l.articulo} <span className="text-muted">· {l.dias === 0 ? "desde hoy" : `desde hace ${l.dias} día(s)`}{l.nivel === "aviso" || l.nivel === "escalado" ? " · hay que decirle al encargado qué pasó con esto" : ""}</span></div>)}
        </div>
      )}
      {deOtros.length > 0 && (
        <div className="card" style={{ borderColor: a.nivel === "escalado" ? "var(--red)" : "var(--gold)" }} onClick={() => puedeAbrir && onNav("entregas")}>
          <div className="text-sm"><b>{deOtros.length} entrega(s) del almacén {a.nivel === "escalado" ? "llevan demasiado sin cerrarse" : "pasaron su plazo sin cerrarse"}.</b> {deOtros.slice(0, 3).map(l => `${l.recibe.nombre}: ${fmtN(l.saldo)} ${l.unidad} de ${l.articulo}`).join(" · ")}{deOtros.length > 3 ? "…" : ""}</div>
        </div>
      )}
    </div>
  );
}
// Aviso al abrir la app: al encargado desde el primer plazo, al administrador cuando pasa el segundo. No manda mensajes.
function AvisoCompras({ data, session, onNav }) {
  if (!["admin", "encargado"].includes(session.role)) return null;
  const sg = seguimientoDe(data), mias = session.role === "admin" ? sg.escaladas.concat(sg.diferencias.filter(d => d.nivel !== "escala")) : sg.porAvisar;
  if (mias.length === 0) return null;
  const cuantas = (k) => mias.filter(x => x.clase === k).length;
  const partes = [cuantas("no_recibida") && `${cuantas("no_recibida")} sin recibir`, cuantas("sin_precio") && `${cuantas("sin_precio")} sin precio`, cuantas("diferencia") && `${cuantas("diferencia")} con diferencias`].filter(Boolean);
  return (<div className="section-pad" style={{ paddingBottom: 0 }}><div className="card" style={{ borderColor: sg.escaladas.length ? "var(--red)" : "var(--gold)" }} onClick={() => onNav("entregas")}>
    <div className="text-sm"><b>Compras para el almacén a medias: {partes.join(" · ")}.</b> La más vieja lleva {Math.max(...mias.map(x => x.dias))} día(s). {mias.slice(0, 2).map(x => `${x.articulo || x.descripcion}${x.responsable ? ` (${x.responsable})` : ""}`).join(" · ")}{mias.length > 2 ? "…" : ""}</div>
  </div></div>);
}

// ¿Hay lugar para dejar el menú a la vista? (tableta acostada y computadora)
const ANCHO_CON_MENU = "(min-width:900px)";
function usePantallaAncha() {
  const [ancha, setAncha] = useState(() => typeof window !== "undefined" && !!window.matchMedia?.(ANCHO_CON_MENU).matches);
  useEffect(() => {
    const mq = window.matchMedia?.(ANCHO_CON_MENU); if (!mq) return;
    const oir = () => setAncha(mq.matches);
    mq.addEventListener?.("change", oir); return () => mq.removeEventListener?.("change", oir);
  }, []);
  return ancha;
}
// El menú completo, fijo a la izquierda, por grupos. Mismas entradas que el menú del teléfono (las familias juntas).
// La franja que acompaña mientras se ve la app como otro perfil: dice cuál y regresa de un toque.
function FranjaDeVista({ session, alVolver }) {
  useEffect(() => {
    const raiz = document.documentElement;
    raiz.style.setProperty("--vista-alto", "40px");
    return () => raiz.style.removeProperty("--vista-alto");
  }, []);
  return (
    <div className="franja-vista" role="status" aria-label="Vista de otro perfil">
      <span title="Lo que captures aquí es de verdad y queda a nombre de tu cuenta.">{textoDeVista(session)}</span>
      <button onClick={alVolver}>Volver a mi vista</button>
    </div>
  );
}

// Menú del superadministrador: ver la app como la ve cada perfil, sin crear cuentas de cada uno.
function VerComoOtroPerfil({ data, entrar }) {
  const [abierto, setAbierto] = useState(false);
  const [rol, setRol] = useState(null);
  const [dice, setDice] = useState("");
  const perfil = PERFILES_DE_VISTA.find(x => x.rol === rol);
  const gente = perfil?.catalogo ? personasPara(rol, data) : [];
  const escoger = (p) => {
    setDice("");
    if (p.catalogo) { setRol(p.rol); return; }
    const r = entrar(p.rol, null); if (r && !r.ok) setDice(r.dice);
  };
  if (!abierto) return <button className="btn-outline btn-sm" style={{ width: "100%" }} onClick={() => setAbierto(true)}>Ver la app como otro perfil</button>;
  return (
    <div className="ver-como" aria-label="Ver la app como otro perfil">
      <div style={{ fontWeight: 700, fontSize: 13 }}>Ver la app como…</div>
      <div className="text-xs text-muted" style={{ marginTop: 2 }}>Son sus pantallas con tu cuenta: lo que captures es de verdad. Regresas con «Volver a mi vista», arriba.</div>
      <div className="ver-como-ops">
        {PERFILES_DE_VISTA.map(p => <button key={p.rol} className={`tab-pill${rol === p.rol ? " active" : ""}`} onClick={() => escoger(p)}>{p.nombre}</button>)}
      </div>
      {perfil?.catalogo && (gente.length === 0
        ? <div className="text-xs" style={{ marginTop: 8, color: "var(--gold)" }}>No hay nadie dado de alta como {perfil.nombre.toLowerCase()}.</div>
        : <div style={{ marginTop: 8 }}>
            <div className="text-xs text-muted">¿De quién?</div>
            <select className="form-input" aria-label="De quién se ve la pantalla" defaultValue="" onChange={(e) => { const x = gente.find(g => g.id === e.target.value); if (x) { const r = entrar(rol, x); if (r && !r.ok) setDice(r.dice); } }}>
              <option value="" disabled>Escoge…</option>
              {gente.map(g => <option key={g.id} value={g.id}>{g.nombre}</option>)}
            </select>
          </div>)}
      {dice && <div role="alert" className="text-xs" style={{ marginTop: 8, color: "var(--red)" }}>{dice}</div>}
    </div>
  );
}

// «+ Registrar»: todo lo que esta persona puede registrar, por grupo y dicho como se dice. Cada renglón abre la captura
// de siempre (menu.js, REGISTRAR).
function QueRegistrar({ rol, onCerrar, onIr }) {
  const grupos = paraRegistrar(rol);
  return (
    <div className="modal-overlay" onClick={e => { if (e.target === e.currentTarget) onCerrar(); }}>
      <div className="modal-sheet mn-hoja" role="dialog" aria-label="¿Qué quieres registrar?">
        <div className="flex-b" style={{ marginBottom: 8 }}>
          <span className="card-title" style={{ marginBottom: 0, fontSize: 18 }}>¿Qué quieres registrar?</span>
          <button className="acc-link" onClick={onCerrar}>Cerrar</button>
        </div>
        {grupos.map(g => (
          <div key={g.grupo} className="mn-grupo abierto">
            <div className="mn-st">{g.grupo}</div>
            {g.cosas.map(x => (
              <div key={x.pagina + (x.tab || "")} className="mn-fila">
                <button className="mn-ir" onClick={() => onIr(x)}>
                  <span className="mn-ic"><Ic e={FUNCIONES[x.pagina]?.icono || "✏️"} /></span>
                  <span className="mn-tx"><span className="mn-n">{x.que}</span><span className="mn-s">{x.sub}</span></span>
                </button>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

function MenuLateral({ rol, prefs, pagina, onIr }) {
  const grupos = useMemo(() => menuPorSecciones(rol, prefs).filter(g => !g.oculto), [rol, prefs]);
  return (
    <div className="lat">
      {grupos.map(g => (
        <div key={g.id} className="lat-g">
          <div className="lat-gn">{g.nombre}</div>
          {g.secciones.map(sec => (
            <div key={sec.id} className="lat-sec">
              {sec.titulo && <div className="lat-st">{sec.titulo}</div>}
              {sec.funciones.map(x => (
                <button key={x.id} className={`lat-f${pagina === x.id ? " on" : ""}`} title={x.sub} onClick={() => onIr(x.id)}>
                  <span className="lat-ic"><Ic e={x.icono} /></span><span className="lat-n">{x.nombre}</span>
                </button>
              ))}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

// El menú completo: buscador arriba, y los grupos se abren y se cierran.
function MenuTodo({ acomodar: empiezaAcomodando, buscando = false }) {
  const m = useContext(MenuCtx);
  const [acomodar, setAcomodar] = useState(!!empiezaAcomodando);
  // Para andar por el menú, las pantallas que van juntas salen como UNA entrada; al acomodar salen todas, para poder
  // anclar o poner en la barra cada una.
  const grupos = useMemo(() => menuPorSecciones(m.rol, m.prefs), [m.rol, m.prefs]);
  const [verEscondidos, setVerEscondidos] = useState(false);
  const escondidos = grupos.filter(g => g.oculto).length;
  const [q, setQ] = useState("");
  const [dice, setDice] = useState("");
  const [abiertos, setAbiertos] = useState(() => {
    const g = FUNCIONES[m.pagina]?.grupo || grupos.find(x => !x.oculto)?.id;
    return g ? { [g]: true } : {};
  });
  const enInicio = ancladasDe(m.rol, m.prefs);
  const enBarra = enBarraDe(m.rol, m.prefs);
  const hallados = q.trim() ? buscarEnMenu(m.rol, q) : null;
  // Las tarjetas que la persona quitó de su inicio: aquí se vuelven a poner (y la lleva a su inicio, a verla).
  const quitadas = q.trim() ? buscarTarjetas(m.tarjetas, q) : (m.tarjetas || []);
  const ponerEnInicio = (id) => { m.cambiar(p => ponerTarjeta(p, id)); m.ir("home"); };
  const tocar = (alternar, id) => m.cambiar(p => { const r = alternar(m.rol, p, id); setDice(r.dice); return r.prefs; });

  const fila = (x) => (
    <div key={x.id} className={`mn-fila${m.pagina === x.id ? " aqui" : ""}`}>
      <button className="mn-ir" onClick={() => m.ir(x.id)}>
        <span className="mn-ic"><Ic e={x.icono} /></span>
        <span className="mn-tx"><span className="mn-n">{x.nombre}</span><span className="mn-s">{x.sub}</span></span>
      </button>
      {acomodar && (
        <button className={`mn-chip${enBarra.includes(x.id) ? " on" : ""}`} onClick={() => tocar(alternarBarra, x.id)}>Barra</button>
      )}
      <button className={`mn-pin${enInicio.includes(x.id) ? " on" : ""}`} title={enInicio.includes(x.id) ? "Quitar del inicio" : "Anclar al inicio"} onClick={() => tocar(alternarInicio, x.id)}><Ic name="star" /></button>
    </div>
  );

  return (
    <div className="modal-overlay" onClick={e => { if (e.target === e.currentTarget) m.cerrar(); }}>
      <div className="modal-sheet mn-hoja">
        <div className="flex-b" style={{ marginBottom: 12 }}>
          <span className="card-title" style={{ marginBottom: 0, fontSize: 18 }}>{acomodar ? "Acomodar tu menú" : "Menú"}</span>
          <div style={{ display: "flex", gap: 8 }}>
            <button className="acc-link" onClick={() => { setAcomodar(a => !a); setDice(""); }}>{acomodar ? "Listo" : "Acomodar"}</button>
            <button className="acc-link" onClick={m.cerrar}>Cerrar</button>
          </div>
        </div>
        <input className="inp" aria-label="Buscar una pantalla" autoFocus={buscando} placeholder="Buscar: nómina, banco, corrida…" value={q} onChange={e => setQ(e.target.value)} style={{ marginBottom: 12 }} />
        {acomodar && (
          <div className="mn-ayuda">
            La <b>estrella</b> lo pone en tu inicio. <b>Barra</b> lo pone abajo (caben {topeBarra(m.rol)}, además de Inicio{conRegistrar(m.rol) ? ", Registrar" : ""} y Menú). <b>Esconder</b> quita de tu vista un grupo que no usas; buscando sigue saliendo. Es sólo tuyo{m.conCuenta ? " y te sigue a cualquier aparato donde entres con tu cuenta" : " y de este teléfono"}.
          </div>
        )}
        {acomodar && !hallados && PERFILES_CON_ENFOQUE.includes(m.rol) && (
          <div style={{ marginBottom: 12 }}>
            <div className="acc-tit" style={{ marginTop: 0, marginBottom: 8 }}>A qué te dedicas más</div>
            <Enfoques m={m} />
            <div className="mn-ayuda" style={{ marginTop: 8, marginBottom: 0 }}>Escoger uno vuelve a acomodar tu inicio y tu barra con lo de ese trabajo.</div>
          </div>
        )}
        {dice && <div className="mn-ayuda" style={{ color: "var(--gold)" }}>{dice}</div>}
        {!q.trim() && !acomodar && <InstalarLaApp estilo={{ marginBottom: 12 }} />}
        {!q.trim() && !acomodar && m.verComo && <div style={{ marginBottom: 12 }}><VerComoOtroPerfil {...m.verComo} /></div>}
        {quitadas.length > 0 && <div className="mn-grupo abierto mn-quitadas"><TarjetasQuitadas lista={quitadas} alPoner={ponerEnInicio} /></div>}

        {acomodar && !hallados && enInicio.length > 0 && (
          <div className="mn-grupo abierto">
            <div className="mn-cab" style={{ cursor: "default" }}><span className="mn-ic"><Ic name="star" /></span><span className="mn-gn">Tu inicio, en este orden</span></div>
            {enInicio.map((id, i) => (
              <div key={id} className="mn-fila">
                <span className="mn-ir" style={{ cursor: "default" }}>
                  <span className="mn-ic"><Ic e={FUNCIONES[id].icono} /></span>
                  <span className="mn-tx"><span className="mn-n">{FUNCIONES[id].nombre}</span></span>
                </span>
                <button className="mn-pin" disabled={i === 0} title="Subir" onClick={() => m.cambiar(p => moverEnInicio(m.rol, p, id, -1))}><Ic name="arrowUp" /></button>
                <button className="mn-pin" disabled={i === enInicio.length - 1} title="Bajar" onClick={() => m.cambiar(p => moverEnInicio(m.rol, p, id, 1))}><Ic name="arrowDown" /></button>
                <button className="mn-pin on" title="Quitar del inicio" onClick={() => tocar(alternarInicio, id)}><Ic name="star" /></button>
              </div>
            ))}
          </div>
        )}

        {hallados && (hallados.length === 0
          ? (quitadas.length === 0 && <div className="text-sm text-muted" style={{ padding: "8px 4px" }}>No hay nada con ese nombre en tu menú.</div>)
          : <div className="mn-grupo abierto">{hallados.map(fila)}</div>)}

        {!hallados && grupos.filter(g => acomodar || verEscondidos || !g.oculto).map(g => {
          const abierto = !!abiertos[g.id];
          return (
            <div key={g.id} className={`mn-grupo${abierto ? " abierto" : ""}${g.oculto ? " escondido" : ""}`}>
              <div className="mn-cab-fila">
                <button className="mn-cab" onClick={() => setAbiertos(a => ({ ...a, [g.id]: !a[g.id] }))}>
                  <span className="mn-ic"><Ic e={g.icono} /></span>
                  <span className="mn-gn">{g.nombre}</span>
                  <span className="mn-cu">{g.funciones.length}</span>
                  <span className="mn-fl">{abierto ? "−" : "+"}</span>
                </button>
                {acomodar && <button className={`mn-chip${g.oculto ? " on" : ""}`} style={{ marginRight: 10 }} onClick={() => tocar(alternarGrupo, g.id)}>{g.oculto ? "Mostrar" : "Esconder"}</button>}
              </div>
              {abierto && g.secciones.map(sec => (
                <div key={sec.id} className="mn-sec" role="group" aria-label={sec.titulo || g.nombre}>
                  {sec.titulo && <div className="mn-st">{sec.titulo}</div>}
                  {sec.funciones.map(fila)}
                </div>
              ))}
            </div>
          );
        })}
        {!hallados && !acomodar && escondidos > 0 && (
          <button className="acc-link" style={{ display: "block", margin: "4px auto 0" }} onClick={() => setVerEscondidos(v => !v)}>
            {verEscondidos ? "Volver a esconderlos" : `Tienes ${escondidos} grupo(s) escondido(s) · Ver`}
          </button>
        )}

        {acomodar && (m.prefs.inicio || m.prefs.barra || m.prefs.ocultos.length > 0 || m.prefs.quitadas.length > 0) && (
          <button className="acc-todo" onClick={() => { m.cambiar(volverALoDeFabrica); setDice(""); }}>Dejarlo como venía</button>
        )}
      </div>
    </div>
  );
}

// PARA EMPEZAR: mientras el rancho no tenga ningún día de trabajo registrado, el inicio dice por dónde se empieza
// (`paraEmpezar`, arranque.js). Lo primero es lo de hoy; desaparece solo con el primer día registrado.
function ParaEmpezar({ data, onIr }) {
  const tarjeta = useTarjetaDelInicio("empezar");   // se puede quitar del inicio (✕) y volver a poner
  const g = paraEmpezar({ parcelas: data.parcelas, siembras: data.siembras, trabajadores: data.trabajadores, encargados: data.encargados, eventos: data.eventos, actividades: data.actividades });
  if (g.empezo || !g.pasos.length) return null;
  if (tarjeta.quitada) return tarjeta.aviso;
  return (
    <div className="card" role="region" aria-label="Para empezar" style={{ borderColor: "var(--accent)" }} ref={tarjeta.ref}>
      <div className="tarjeta-cab" style={{ marginBottom: 2 }}><div className="tarjeta-cab-tx"><div className="card-title" style={{ margin: 0 }}>Para empezar</div></div>{tarjeta.boton}</div>
      <div className="text-xs text-muted" style={{ marginBottom: 6 }}>Todavía no hay ningún día de trabajo registrado. Lo primero es lo de hoy; lo demás se puede ir llenando después.</div>
      {g.pasos.map((p, i) => (
        <button key={p.id} className="empezar-paso" onClick={() => onIr(p.pagina, p.tab ? { tab: p.tab } : null)}>
          <span className="li-icon" style={{ width: 32, height: 32, borderRadius: "50%", fontSize: 14, fontWeight: 800 }}>{i + 1}</span>
          <span className="li-body"><span className="li-title" style={{ display: "block", whiteSpace: "normal" }}>{p.titulo}</span><span className="li-sub" style={{ display: "block" }}>{p.dice}</span></span>
          <span aria-hidden="true" style={{ color: "var(--muted)", fontSize: 18 }}>›</span>
        </button>
      ))}
    </div>
  );
}

// EL TRABAJO DE HOY (inicio del administrador). «Para empezar» se apaga al registrar el primer día, y después en el inicio
// no quedaba nada que dijera dónde se registra el siguiente (recorrido de la primera semana, 5 dic). Aquí: un toque a la
// tabla de hoy, y lo que esta semana se quedó sin registrar o sin entrada y salida. Sólo dice y lleva: no registra nada.
// Lo de hoy para quien lleva el rancho: sólo cuando ya hubo un primer día (antes manda «Para empezar») y hay gente.
function useTrabajoDeHoy(data) {
  const hoy = today();
  const empezo = paraEmpezar({ parcelas: data.parcelas, siembras: data.siembras, trabajadores: data.trabajadores, encargados: data.encargados, eventos: data.eventos, actividades: data.actividades }).empezo;
  const t = useMemo(() => (empezo ? elTrabajoDeHoy({ eventos: data.eventos, personas: data.trabajadores, actividades: data.actividades, asistencia: data.asistencia, hoy, ahora: new Date().toISOString() }) : null),
    [empezo, data.eventos, data.trabajadores, data.actividades, data.asistencia, hoy]);
  return t && t.gente > 0 ? t : null;
}
// Si la tarjeta tiene algo que pedir (hoy sin registrar, días atrasados o gente sin entrada ni salida).
const faltaAlgoDeHoy = (t) => !!t && (t.hoySinNada || t.conAlgoHoy === 0 || t.sinMarcasHoy > 0 || t.sinSalidaHoy > 0 || t.atrasados.length > 0 || t.atrasadosDeAntes.length > 0 || t.sinMarcasAntes.length > 0 || t.sinSalidaAntes.length > 0);
function ElTrabajoDeHoy({ t, onIr }) {
  const tarjeta = useTarjetaDelInicio("hoy");
  const hoy = today();
  if (!t) return null;
  if (tarjeta.quitada) return tarjeta.aviso;
  const abrir = (fecha) => onIr("eldia", { tab: "cortes", fecha });
  const nadaHoy = t.hoySinNada || t.conAlgoHoy === 0;
  return (
    <div className="card" role="region" aria-label="El trabajo de hoy" ref={tarjeta.ref} style={nadaHoy ? { borderColor: "var(--accent)" } : undefined}>
      <div className="tarjeta-cab" style={{ marginBottom: 2 }}><div className="tarjeta-cab-tx"><div className="card-title" style={{ margin: 0 }}>El trabajo de hoy</div></div>{tarjeta.boton}</div>
      <div className="text-sm" style={{ marginBottom: 8 }}>{nadaHoy ? "Hoy todavía no hay nada registrado." : `Hoy hay registro de ${t.conAlgoHoy} de ${t.gente} personas.`}{t.sinMarcasHoy > 0 ? ` A ${t.sinMarcasHoy === 1 ? "una" : t.sinMarcasHoy} le${t.sinMarcasHoy === 1 ? "" : "s"} falta su entrada y su salida: sin eso su día no cuenta.` : ""}{t.sinSalidaHoy > 0 ? ` A ${t.sinSalidaHoy === 1 ? "una" : t.sinSalidaHoy} le${t.sinSalidaHoy === 1 ? "" : "s"} falta su salida: sin ella, mañana su costo de hoy ya no llega a la parcela.` : ""}</div>
      <button className={`btn ${nadaHoy || t.sinMarcasHoy > 0 || t.sinSalidaHoy > 0 ? "btn-accent" : "btn-outline"}`} style={{ width: "100%" }} onClick={() => abrir(hoy)}>{nadaHoy ? "Registrar el trabajo de hoy" : "Abrir la tabla de hoy"}</button>
      {t.atrasados.length > 0 && <div style={{ marginTop: 10 }} role="group" aria-label="Días de esta semana sin registrar">
        <div className="text-xs text-muted" style={{ marginBottom: 6 }}>Esta semana nadie tiene nada registrado {t.atrasados.length === 1 ? "este día" : "estos días"}. Si se trabajó, se registra igual que hoy:</div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>{t.atrasados.map(f => <button key={f} className="btn btn-outline btn-sm" aria-label={`Registrar el ${diaConNombre(f)}`} onClick={() => abrir(f)}>{diaConNombre(f)}</button>)}</div>
      </div>}
      {t.atrasadosDeAntes.length > 0 && <div style={{ marginTop: 10 }} role="group" aria-label="Días de la semana pasada sin registrar">
        <div className="text-xs text-muted" style={{ marginBottom: 6 }}>La semana pasada nadie tiene nada registrado {t.atrasadosDeAntes.length === 1 ? "este día" : "estos días"}. Si se trabajó, todavía se puede registrar:</div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>{t.atrasadosDeAntes.map(f => <button key={f} className="btn btn-outline btn-sm" aria-label={`Registrar el ${diaConNombre(f)} de la semana pasada`} onClick={() => abrir(f)}>{diaConNombre(f)}</button>)}</div>
      </div>}
      {t.sinMarcasAntes.length > 0 && <div style={{ marginTop: 10 }} role="group" aria-label="Días con gente pintada y sin entrada ni salida">
        {t.sinMarcasAntes.map(x => <div key={x.fecha} className="flex-b" style={{ gap: 8, marginTop: 4 }}><span className="text-xs">El {diaConNombre(x.fecha)}: {x.cuantos === 1 ? "1 persona pintada" : `${x.cuantos} personas pintadas`} sin entrada ni salida. Ese día todavía no {x.cuantos === 1 ? "le" : "les"} cuenta.</span>
          <button className="btn btn-outline btn-sm" style={{ flex: "0 0 auto" }} aria-label={`Abrir la tabla del ${diaConNombre(x.fecha)}`} onClick={() => abrir(x.fecha)}>Abrir</button></div>)}
      </div>}
      {t.sinSalidaAntes.length > 0 && <div style={{ marginTop: 10 }} role="group" aria-label="Días con gente a la que le falta su salida">
        {t.sinSalidaAntes.map(x => <div key={x.fecha} className="flex-b" style={{ gap: 8, marginTop: 4 }}><span className="text-xs">El {diaConNombre(x.fecha)}: a {x.cuantos === 1 ? "1 persona le" : `${x.cuantos} personas les`} falta su salida. Su día sí cuenta para el pago; sin la salida, su costo no llega a la parcela.</span>
          <button className="btn btn-outline btn-sm" style={{ flex: "0 0 auto" }} aria-label={`Abrir la tabla del ${diaConNombre(x.fecha)} para poner las salidas`} onClick={() => abrir(x.fecha)}>Abrir</button></div>)}
      </div>}
      <button className="acc-link" style={{ marginTop: 10, padding: 0 }} onClick={() => onIr("nomina")}>Pagos de la semana ›</button>
    </div>
  );
}

function AdminHome({ data, alertas, onNav, onIr, onLogout, pending, online, add, upd, session }) {
  const menu = useContext(MenuCtx);
  const [verAvisos, setVerAvisos] = useState(false);
  const trabajoDeHoy = useTrabajoDeHoy(data);
  const actsC = data.actividadesContables || data.actividades;
  const cTotal = actsC.reduce((s, a) => s + a.costoTotal, 0);
  const cMO = actsC.reduce((s, a) => s + a.costoMO, 0);
  const cIns = actsC.reduce((s, a) => s + a.costoInsumos, 0);
  const cMaq = actsC.reduce((s, a) => s + a.costoMaq, 0);
  const ultimas = useMemo(() => ultimasActividades(data.actividadesContables || data.actividades, { catalogo: catalogoDeClaves(data.eventos || []) }), [data.actividadesContables, data.actividades, data.eventos]);
  // La misma cuenta que enseña Finanzas (`resultadoDe`): antes cada pantalla sumaba por su lado y no coincidían.
  // De cuándo es la cifra (Luis, 12 dic): un botón por periodo; lo escogido se recuerda en este aparato. «Todo» es lo de siempre.
  const [periodoId, setPeriodoId] = useState(() => { try { return localStorage.getItem(LLAVES.periodoInicio) || PERIODO_DE_FABRICA; } catch { return PERIODO_DE_FABRICA; } });
  const periodo = periodoDe(periodoId, fechaLocal());
  const escogerPeriodo = (id) => { setPeriodoId(id); try { localStorage.setItem(LLAVES.periodoInicio, id); } catch { /* sin almacenamiento: sólo ahora */ } };
  const { totalIngresos, totalEgresos, utilidad } = useMemo(() => {
    if (periodo.id === "todo") { const r = resultadoDe(data); return { totalIngresos: r.ingresos, totalEgresos: r.egresos, utilidad: r.utilidad }; }
    const ing = ingresosDe(data, periodo.desde, periodo.hasta), cos = costoDe(data, { desde: periodo.desde, hasta: periodo.hasta }).rancho;
    return { totalIngresos: ing, totalEgresos: cos, utilidad: sumarDinero(ing, -cos) };
  }, [data, periodo.id, periodo.desde, periodo.hasta]);
  const comprasPend = (data.compras || []).filter(c => c.estado === "pendiente").length;
  return (
    <div>
      <div className="top-bar">
        <img src={LOGO_AGROSELECTOS} alt="" style={{ width: 38, height: 38, flexShrink: 0 }} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="tb-fecha">{fechaLarga()}</div>
          <h2>{saludoHora()}</h2>
        </div>
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <ThemeBtn />
          <button className="btn btn-outline btn-sm" onClick={onLogout}>Salir</button>
        </div>
      </div>
      <div className="section-pad">
        {/* Los avisos más graves primero; de entrada sólo dos, y los demás a un toque (antes se perdían: un crédito
            vencido quedaba escondido detrás de un aviso del almacén). */}
        {ordenarAvisos(alertas).slice(0, verAvisos ? undefined : 2).map((a, i) => (
          <div key={i} className={`alert alert-${a.tipo}`} onClick={() => onNav(a.sec)} style={{ cursor: "pointer" }}>
            <span className="alert-icon"><Ic e={a.tipo === "red" ? "🚨" : a.tipo === "gold" ? "⚠️" : "ℹ️"} /></span>
            <div className="alert-body"><div className="alert-title">{a.titulo}</div><div className="alert-desc">{a.desc}</div></div>
            <span style={{ color: "var(--muted)", fontSize: 18 }}>›</span>
          </div>
        ))}
        {alertas.length > 2 && <button className="acc-link" style={{ padding: "4px 0 10px", minHeight: 40 }} aria-expanded={verAvisos} onClick={() => setVerAvisos(v => !v)}>{verAvisos ? "Ver sólo los dos primeros avisos" : `Ver ${alertas.length - 2} aviso${alertas.length - 2 === 1 ? "" : "s"} más`}</button>}
        <ParaEmpezar data={data} onIr={onIr || onNav} />
        <ElTrabajoDeHoy t={trabajoDeHoy} onIr={onIr || onNav} />
        {/* Mientras «Para empezar» esté a la vista, o falte algo del trabajo de hoy, las preguntas abren plegadas en un renglón: lo primero es lo de hoy. */}
        {add && upd && session && <TePregunta data={data} add={add} upd={upd} session={session} onIr={onIr}
          plegadaDeEntrada={(() => { const g = paraEmpezar({ parcelas: data.parcelas, siembras: data.siembras, trabajadores: data.trabajadores, encargados: data.encargados, eventos: data.eventos, actividades: data.actividades });
            return (!g.empezo && g.pasos.length > 0 && !estaQuitada(menu?.prefs, "empezar")) || (faltaAlgoDeHoy(trabajoDeHoy) && !estaQuitada(menu?.prefs, "hoy")); })()} />}
        <div className="stat-row">
          <div className="stat-card wide stat-hero" style={{ cursor: "pointer", position: "relative", padding: "10px 14px" }} onClick={() => onNav("contabilidad")}>
            <div>
              <div className="stat-label" style={{ paddingRight: 140, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>Utilidad neta del rancho</div>
              <select className="inp" aria-label="De cuándo es la cifra" value={periodo.id} onClick={e => e.stopPropagation()} onChange={e => escogerPeriodo(e.target.value)} style={{ position: "absolute", top: 6, right: 6, width: "auto", maxWidth: 136, minHeight: 40, padding: "4px 8px", fontSize: 13 }}>
                {periodosDelInicio(fechaLocal()).map(p => <option key={p.id} value={p.id}>{p.id === "todo" ? "Todo lo registrado" : p.nombre}</option>)}
              </select>
            </div>
            <div className="stat-val" style={{ fontSize: 28, color: utilidad >= 0 ? "var(--money)" : "var(--red)" }}>{fmt(utilidad)}</div>
            <div className="stat-sub">Ingresos {fmt(totalIngresos)} · Egresos {fmt(totalEgresos)}{periodo.desde ? ` · del ${periodo.desde.slice(8)}/${periodo.desde.slice(5, 7)} al ${periodo.hasta.slice(8)}/${periodo.hasta.slice(5, 7)}${periodo.desde.slice(0, 4) !== fechaLocal().slice(0, 4) ? ` de ${periodo.desde.slice(0, 4)}` : ""}` : ""}</div>
          </div>
        </div>
        <div className="stat-row">
          <div className="stat-card"><div className="stat-label">Costo directo de campo</div><div className="stat-val" style={{ fontSize: 18 }}>{fmt(cTotal)}</div><div className="stat-sub">{actsC.length} actividades</div></div>
          <div className="stat-card"><div className="stat-label">Conexión</div><div className="stat-val" style={{ fontSize: 15, color: online ? "var(--safe)" : "var(--red)" }}>{online ? <><span className="dot-live" /> Online</> : <><span className="dot-live off" /> Offline</>}</div>{pending.length > 0 && <div className="stat-sub">{pending.length} por sync</div>}</div>
        </div>
        <LoQueFaltaExplicar data={data} onIr={onIr || onNav} />
        <ClimaDelInicio data={data} upd={upd} puedeUbicar />
        <AccesosInicio />
        <div className="card">
          <div className="flex-b mb-2"><span className="card-title" style={{ marginBottom: 0 }}>Últimas actividades</span><button className="btn-ghost btn-sm" onClick={() => onNav("movimientos")}>Ver todo ›</button></div>
          {ultimas.map(a => {
            const p = data.parcelas.find(x => x.id === a.parcelaId);
            return (
              <div key={a.id} className="list-item">
                <div className="li-icon"><Ic e={p?.foto ? <Foto src={p.foto} alt="" /> : p?.emoji || "🌿"} /></div>
                <div className="li-body"><div className="li-title">{a.tipo}</div><div className="li-sub">{p?.nombre || (a.esBodega ? (a.cultivoBodega === "__general__" ? "General" : `Bodega${a.cultivoBodega ? ` · ${a.cultivoBodega}` : ""}`) : "Sin parcela")} · {diaConNombre(a.fecha)}{a.deRaya ? ` · de la raya${a.personas ? `, ${a.personas} ${a.personas === 1 ? "persona" : "personas"}` : ""}` : ""}</div></div>
                <div className="li-right"><div className="li-val">{fmt(a.costoTotal)}</div></div>
              </div>
            );
          })}
        </div>
        {data.incidencias.filter(i => i.estado === "pendiente").length > 0 && (
          <div className="card" style={{ cursor: "pointer" }} onClick={() => onNav("equipo")}>
            <div className="flex-b"><span className="card-title" style={{ marginBottom: 0 }}>Incidencias pendientes</span><span className="badge badge-red">{data.incidencias.filter(i => i.estado === "pendiente").length}</span></div>
          </div>
        )}
        <AprobacionExternosBanner data={data} onNav={onNav} />
      </div>
    </div>
  );
}

/* ════════════ TRABAJADOR — REGISTRO CON PERFIL POR PUESTO ════════════ */
/* Cruza lo que el tractorista acaba de teclear contra lo que ya está
   guardado de esa misma máquina. Los dos datos ya existían; lo único que
   faltaba era juntarlos.

   NO usa la palabra robo, no dice qué hacer y no impide guardar. */
function AvisoHorometro({ data, maquinaId, form }) {
  const lectura = form?.extras?.horometro;
  const di = parseFloat(form?.extras?.diesel_inicial);
  const df = parseFloat(form?.extras?.diesel_final);
  const cargado = parseFloat(form?.extras?.diesel_cargado);
  const horasLabor = parseFloat(form?.horas_trab ?? form?.horas);

  const maq = (data.maquinaria || []).find(m => m.id === maquinaId);
  // Labores anteriores de ESTA máquina que sí traen horómetro.
  const previas = (data.actividades || [])
    .filter(a => (a.maquinariaId === maquinaId || a.extras?.maquinaId === maquinaId) && (a.extras?.horometro || a.horometro))
    .sort((a, b) => String(b.fecha || "").localeCompare(String(a.fecha || "")));
  const ultima = previas[0];

  const rev = revisarHorometro({
    lectura,
    lecturaAnterior: ultima ? (ultima.extras?.horometro ?? ultima.horometro) : null,
    fecha: form?.fecha, fechaAnterior: ultima?.fecha,
    horasTrabajadas: horasLabor,
  });

  // Litros de esta labor: lo que bajó el tanque, más lo que se cargó.
  const litros = (isFinite(di) && isFinite(df) && di >= df) ? (di - df) : (isFinite(cargado) ? cargado : null);
  const horasMaquina = rev.horasDelPeriodo ?? (isFinite(horasLabor) ? horasLabor : null);
  const comp = (litros !== null && horasMaquina !== null)
    ? compararConsumo({
        maquina: maq?.nombre || "Esta máquina",
        labor: form?.tipo || "esta actividad",
        litros, horas: horasMaquina,
        historial: previas.slice(0, 12).map(a => ({
          litros: (parseFloat(a.extras?.diesel_inicial) - parseFloat(a.extras?.diesel_final)) || parseFloat(a.extras?.diesel_cargado),
          horas: parseFloat(a.horas_trab ?? a.horas),
        })).filter(x => isFinite(x.litros) && isFinite(x.horas)),
      })
    : null;

  if (rev.estado === "sin lectura" && !comp) return null;

  return (
    <div className="card" style={{ padding: 10, marginBottom: 10, borderLeft: `3px solid ${rev.marcada ? "var(--red)" : "var(--accent)"}` }}>
      {rev.estado !== "sin lectura" && (
        <div className="text-xs" style={{ color: rev.marcada ? "var(--red)" : "var(--text-muted, inherit)" }}>
          {rev.marcada ? "⚠ " : ""}{rev.dice}
        </div>
      )}
      {comp && comp.hay && (
        <div className="text-xs" style={{ marginTop: 4, color: comp.llamaLaAtencion ? "var(--gold)" : "var(--text-muted, inherit)" }}>
          {comp.dice}
        </div>
      )}
      {rev.marcada && (
        <div className="text-xs text-muted" style={{ marginTop: 4 }}>
          Se guarda igual y queda marcado. Nadie va a corregir tu captura por su cuenta.
        </div>
      )}
    </div>
  );
}

function TrabReg({ data, add, upd, setInv, session, online, onLogout, onNav }) {
  const [busca, setBusca] = useState("");
  const [paso, setPaso] = useState(1);
  const FORM0 = { parcelaId: "", tipo: "", horas_trab: 8, maquinariaId: "", insumos: [], observaciones: "", fecha: null, extras: {}, cosechaCant: "", cosechaUnidad: "kg", hectareas_trab: "" };
  const [form, setForm] = useState(FORM0);
  const [insTmp, setInsTmp] = useState({ id: "", cantidad: "" });
  const [gps, setGps] = useState(null);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [enviado, setEnviado] = useState(false);
  const [fechaOpc, setFechaOpc] = useState(false);
  // ¿Este trabajador es cabo? (puede pasar lista de sus compañeros)
  const esCabo = !!((data.trabajadores || []).find(t => t.id === session.id) || {}).cabo;
  const categoria = session.categoria || "jornalero";
  const parcelaSel = data.parcelas.find(p => p.id === form.parcelaId);
  const mes = mesActual();
  const sugerencia = parcelaSel ? getSugerencia(parcelaSel, mes) : null;

  const obtenerGPS = () => {
    setGpsLoading(true);
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        pos => { setGps({ lat: pos.coords.latitude, lng: pos.coords.longitude }); setGpsLoading(false); },
        () => { setGps({ lat: 29.090, lng: -111.043, simulado: true }); setGpsLoading(false); },
        { timeout: 5000 }
      );
    } else { setGps({ lat: 29.090, lng: -111.043, simulado: true }); setGpsLoading(false); }
  };
  const parcOrd = (gps ? [...data.parcelas].sort((a, b) => distKm(gps.lat, gps.lng, a.lat, a.lng) - distKm(gps.lat, gps.lng, b.lat, b.lng)) : data.parcelas).filter(p => p && p.activo !== false);

  const tiposBase = [
    { label: "Preparación de suelo", icon: "🚜" }, { label: "Siembra", icon: "🌱" }, { label: "Fertilización", icon: "🧪" },
    { label: "Riego", icon: "💧" }, { label: "Control de plagas", icon: "🧴" }, { label: "Deshierbe", icon: "🌿" },
    { label: "Cosecha", icon: "🌾" }, { label: "Limpieza", icon: "✨" }, { label: "Transporte", icon: "🚛" }, { label: "Otro", icon: "📝" },
  ];
  const tiposTractorista = [
    { label: "Preparación de suelo", icon: "🚜" }, { label: "Siembra", icon: "🌱" }, { label: "Fertilización mecanizada", icon: "🧪" },
    { label: "Subsoleo", icon: "⬇️" }, { label: "Rastreo", icon: "🔄" }, { label: "Surcado", icon: "➰" },
    { label: "Transporte interno", icon: "🚛" }, { label: "Mantenimiento tractor", icon: "🔧" }, { label: "Otro", icon: "📝" },
  ];
  const tiposDronero = [
    { label: "Aplicación agroquímicos", icon: "🚁" }, { label: "Fumigación herbicida", icon: "🧴" },
    { label: "Fertilización aérea", icon: "🧪" }, { label: "Monitoreo de cultivo", icon: "👁️" },
    { label: "Mapeo de parcela", icon: "🗺️" }, { label: "Otro", icon: "📝" },
  ];
  const tiposDisponibles = categoria === "tractorista" ? tiposTractorista : categoria === "dronero" ? tiposDronero : tiposBase;

  const renderExtras = () => {
    if (categoria === "tractorista" && form.maquinariaId) {
      const maq = data.maquinaria.find(m => m.id === form.maquinariaId);
      const di = parseFloat(form.extras.diesel_inicial), df = parseFloat(form.extras.diesel_final);
      return (
        <div className="card" style={{ background: "rgba(228,178,63,.04)", border: "1px solid rgba(228,178,63,.15)" }}>
          <div className="text-sm font-bold mb-3">🚜 Datos del {maq?.nombre}</div>
          <div className="fuel-row">
            <span className="fuel-icon"><Ic e="⛽" /></span>
            <div className="fuel-inputs">
              <div><div className="fuel-label">Diesel inicial (L)</div><input type="number" className="fuel-inp" placeholder="0" value={form.extras.diesel_inicial || ""} onChange={e => setForm(f => ({ ...f, extras: { ...f.extras, diesel_inicial: e.target.value } }))} /></div>
              <div><div className="fuel-label">Diesel final (L)</div><input type="number" className="fuel-inp" placeholder="0" value={form.extras.diesel_final || ""} onChange={e => setForm(f => ({ ...f, extras: { ...f.extras, diesel_final: e.target.value } }))} /></div>
            </div>
          </div>
          {di > df && df >= 0 && <div className="text-xs text-accent mb-3">Consumo estimado: {(di - df).toFixed(1)} L</div>}
          <div className="form-group"><label className="form-label">¿Echaste combustible? (litros)</label><input type="number" className="inp" placeholder="0 si no echaste" value={form.extras.diesel_cargado || ""} onChange={e => setForm(f => ({ ...f, extras: { ...f.extras, diesel_cargado: e.target.value } }))} /></div>
          <div className="form-group"><label className="form-label">Lectura del horómetro (hr)</label><input type="number" className="inp" placeholder="Horómetro" value={form.extras.horometro || ""} onChange={e => setForm(f => ({ ...f, extras: { ...f.extras, horometro: e.target.value } }))} /></div>
          {/* El horómetro y el diésel LLEVABAN AÑOS capturándose y nadie los
              cruzaba: el horómetro se tecleaba y ahí moría. Aquí se cruzan.

              Esto INFORMA, no acusa ni bloquea: enseña la resta y se calla.
              El tractorista puede guardar la actividad aunque los números no
              cuadren — negarlo sólo lograría que nadie capture. */}
          <AvisoHorometro data={data} maquinaId={form.extras.maquinaId || form.maquinariaId} form={form} />
        </div>
      );
    }
    if (categoria === "dronero") {
      const vehiculos = data.maquinaria.filter(m => m.tipo === "vehiculo");
      const drones = data.maquinaria.filter(m => m.tipo === "dron" || (m.tipo === "implemento" && m.nombre.toLowerCase().includes("fumig")));
      const agroq = data.inventario.filter(i => i.cat === "agroquimico" || i.cat === "fertilizante" || i.cat === "nutricion");
      return (
        <div className="card" style={{ background: "rgba(74,159,212,.04)", border: "1px solid rgba(74,159,212,.15)" }}>
          <div className="text-sm font-bold mb-3"><Ic e="🚁" /> Datos de la operación de dron</div>
          <div className="form-group"><label className="form-label">Dron / Equipo de aplicación</label>
            <select className="inp" value={form.extras.dronId || ""} onChange={e => setForm(f => ({ ...f, extras: { ...f.extras, dronId: e.target.value } }))}>
              <option value="">Seleccionar dron...</option>
              {drones.map(m => <option key={m.id} value={m.id}>{m.emoji} {m.nombre}</option>)}
            </select>
          </div>
          <div className="form-group"><label className="form-label">Camioneta de traslado</label>
            <select className="inp" value={form.extras.vehiculoId || ""} onChange={e => setForm(f => ({ ...f, extras: { ...f.extras, vehiculoId: e.target.value } }))}>
              <option value="">Sin camioneta</option>
              {vehiculos.map(m => <option key={m.id} value={m.id}>{m.emoji} {m.nombre}</option>)}
            </select>
          </div>
          <div className="fuel-row">
            <span className="fuel-icon"><Ic e="⛽" /></span>
            <div className="fuel-inputs">
              <div><div className="fuel-label">Gasolina camioneta (L)</div><input type="number" className="fuel-inp" placeholder="0" value={form.extras.gas_camioneta || ""} onChange={e => setForm(f => ({ ...f, extras: { ...f.extras, gas_camioneta: e.target.value } }))} /></div>
              <div><div className="fuel-label">Gasolina generador (L)</div><input type="number" className="fuel-inp" placeholder="0" value={form.extras.gas_generador || ""} onChange={e => setForm(f => ({ ...f, extras: { ...f.extras, gas_generador: e.target.value } }))} /></div>
            </div>
          </div>
          <div className="form-group"><label className="form-label">¿El generador tenía gasolina al llegar?</label>
            <div className="pill-group">
              {[["lleno", "Lleno"], ["medio", "Medio"], ["bajo", "Bajo/vacío"]].map(([v, lb]) => (
                <button key={v} className={`pill${form.extras.gen_estado === v ? " active" : ""}`} onClick={() => setForm(f => ({ ...f, extras: { ...f.extras, gen_estado: v } }))}>{lb}</button>
              ))}
            </div>
          </div>
          <div className="form-group"><label className="form-label">Agroquímico / Producto aplicado</label>
            <select className="inp" value={form.extras.agroId || ""} onChange={e => setForm(f => ({ ...f, extras: { ...f.extras, agroId: e.target.value } }))}>
              <option value="">Seleccionar...</option>
              {agroq.map(i => <option key={i.id} value={i.id}>{i.emoji} {i.nombre}</option>)}
            </select>
          </div>
          {form.extras.agroId && (
            <div className="form-group"><label className="form-label">Cantidad aplicada ({data.inventario.find(i => i.id === form.extras.agroId)?.unidad})</label>
              <input type="number" className="inp" placeholder="Cantidad" value={form.extras.agro_qty || ""} onChange={e => setForm(f => ({ ...f, extras: { ...f.extras, agro_qty: e.target.value } }))} />
            </div>
          )}
          <div className="form-group"><label className="form-label">Hectáreas aplicadas</label><input type="number" className="inp" placeholder="Núm. hectáreas" value={form.extras.ha_app || ""} onChange={e => setForm(f => ({ ...f, extras: { ...f.extras, ha_app: e.target.value } }))} /></div>
        </div>
      );
    }
    return null;
  };

  const enviar = () => {
    const t = data.trabajadores.find(w => w.id === session.id);
    const costoMO = t ? t.sueldo_dia * (form.horas_trab / 8) : 0;
    const costoMaq = (data.maquinaria.find(m => m.id === form.maquinariaId)?.costo_hora || 0) * form.horas_trab;
    let insumosFinales = [...form.insumos];
    // Dronero: agroquímico aplicado
    if (categoria === "dronero" && form.extras.agroId && form.extras.agro_qty) {
      const inv = data.inventario.find(i => i.id === form.extras.agroId);
      if (inv) {
        const qty = parseFloat(form.extras.agro_qty);
        insumosFinales.push({ id: inv.id, nombre: inv.nombre, emoji: inv.emoji, cantidad: qty, unidad: inv.unidad, costo: inv.costo_unit * qty });
        setInv(inv.id, -qty);
      }
    }
    // Dronero: gasolina
    if (categoria === "dronero") {
      const gas = data.inventario.find(i => i.nombre.toLowerCase().includes("gasolina"));
      const totalGas = (parseFloat(form.extras.gas_camioneta) || 0) + (parseFloat(form.extras.gas_generador) || 0);
      if (gas && totalGas > 0) {
        insumosFinales.push({ id: gas.id, nombre: "Gasolina (operación dron)", emoji: "⛽", cantidad: totalGas, unidad: "L", costo: gas.costo_unit * totalGas });
        setInv(gas.id, -totalGas);
      }
    }
    // Tractorista: diesel cargado
    if (categoria === "tractorista" && form.extras.diesel_cargado) {
      const diesel = data.inventario.find(i => i.nombre.toLowerCase().includes("diesel"));
      if (diesel) {
        const qty = parseFloat(form.extras.diesel_cargado);
        insumosFinales.push({ id: diesel.id, nombre: "Diesel cargado", emoji: "⛽", cantidad: qty, unidad: "L", costo: diesel.costo_unit * qty });
        setInv(diesel.id, -qty);
      }
    }
    const costoIns = insumosFinales.reduce((s, i) => s + i.costo, 0);
    const actId = `a${unico()}`;
    const _sb = siembraEnFecha(data, form.parcelaId, form.fecha || today());
    add("actividades", {
      id: actId, fecha: form.fecha || today(), parcelaId: form.parcelaId, tipo: form.tipo,
      siembraId: _sb?.id || null,
      registradoPor: { tipo: "planta", id: session.id }, maquinariaId: form.maquinariaId || form.extras.dronId || null,
      horas_maq: (form.maquinariaId || form.extras.dronId) ? form.horas_trab : 0, horas_trab: form.horas_trab,
      costoHoraMaq: form.maquinariaId ? (data.maquinaria.find(m => m.id === form.maquinariaId)?.costo_hora || 0) : null,
      insumos: insumosFinales, costoMO, costoMaq, costoInsumos: costoIns, costoTotal: costoMO + costoMaq + costoIns,
      observaciones: form.observaciones, flete: 0, extras: form.extras,
      hectareas_trab: parseFloat(form.hectareas_trab) || 0,
      cosecha: form.tipo === "Cosecha" ? { cantidad: parseFloat(form.cosechaCant) || 0, unidad: form.cosechaUnidad } : null,
    });
    // Si es cosecha, registrar la cantidad en el módulo de cosechas de la parcela
    if (form.tipo === "Cosecha" && parseFloat(form.cosechaCant) > 0) {
      registrarCosecha(data, add, upd, {
        parcelaId: form.parcelaId, cantidad: form.cosechaCant, unidad: form.cosechaUnidad,
        registradoPor: { tipo: "planta", id: session.id }, fecha: form.fecha || today(),
        nota: form.observaciones, actividadId: actId,
      });
    }
    form.insumos.forEach(i => setInv(i.id, -i.cantidad, null, { parcelaId: form.parcelaId, fecha: form.fecha || today() }));
    setEnviado(true);
    setTimeout(() => { setEnviado(false); setPaso(1); setForm(FORM0); setGps(null); }, 2800);
  };

  if (enviado) return (
    <div className="success-screen">
      <div className="success-circle">✓</div>
      <div className="success-title">¡Listo!</div>
      <div className="success-sub">{!online ? "Guardado sin conexión — se sincronizará al volver el internet" : "Tu actividad fue registrada"}</div>
    </div>
  );

  const catIcon = { tractorista: "🚜", dronero: "🚁", jornalero: "👷", maquinista: "⚙️", supervisor: "🎯", especialista: "🔬" };
  return (
    <div>
      <div className="top-bar">
        <h2><Ic e={catIcon[categoria] || "✏️"} /> Mi Registro</h2>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          {!online && <span style={{ fontSize: 11, color: "var(--red)", fontWeight: 700 }}><Ic e="📵" /></span>}
          <span className="text-xs text-muted">{session.nombre.split(" ")[0]}</span>
          <button className="btn btn-outline btn-sm" onClick={onLogout}>Salir</button>
        </div>
      </div>
      <div className="reg-step">
        <div className="step-indicator">{[1, 2, 3, 4].map(i => <div key={i} className={`step-dot${i <= paso ? " done" : ""}`} />)}</div>

        {paso === 1 && (
          <>
            {(() => {
              const hoyB = today();
              const hace7 = (() => { const d = new Date(hoyB + "T12:00:00"); d.setDate(d.getDate() - 7); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; })();
              const actK = new Set((data.actividades || []).filter(a => a.registradoPor?.id === session.id).map(a => a.fecha));
              const diasSin = (data.asistencia || []).filter(a => a.trabajadorId === session.id && a.presente && a.fecha >= hace7 && a.fecha <= hoyB && !actK.has(a.fecha)).map(a => a.fecha);
              return diasSin.length > 0 ? (
                <div className="card" style={{ background: "rgba(245,166,35,.1)", border: "1px solid rgba(245,166,35,.35)", marginBottom: 12 }}>
                  <div className="text-sm font-bold" style={{ color: "var(--gold)" }}>⚠️ Tienes {diasSin.length} día{diasSin.length > 1 ? "s" : ""} que aún no entran a tu raya</div>
                  <div className="text-xs text-muted mt-1">{diasSin.join(", ")} — falta registrar qué hiciste esos días. Regístralo o avisa a tu encargado.</div>
                </div>
              ) : null;
            })()}
            {esCabo && (
              <div className="card" style={{ background: "rgba(228,178,63,.07)", border: "1px solid rgba(228,178,63,.25)", marginBottom: 12, display: "flex", alignItems: "center", justifyContent: "space-between", padding: "12px 14px" }}>
                <div>
                  <div className="text-sm font-bold"><Ic e="📋" /> Pase de lista</div>
                  <div className="text-xs text-muted">Registra los días de tus compañeros</div>
                </div>
                <button className="btn btn-accent btn-sm" onClick={() => onNav && onNav("pase-lista")}>Abrir</button>
              </div>
            )}
            <div className="big-question">¿Dónde trabajaste?</div>
            <div className="big-sub">Selecciona la parcela</div>
            {(() => { const u = ultimaDe(data.actividades, data.parcelas, session.id); return <IgualQueLaUltima ultima={u} onUsar={() => { setForm(f => ({ ...f, parcelaId: u.parcelaId, tipo: u.tipo })); setPaso(3); }} />; })()}
            {!gps
              ? <button className="btn btn-outline mb-3" onClick={obtenerGPS} disabled={gpsLoading}>{gpsLoading ? <><span className="spinner" />&nbsp;Localizando...</> : "Usar mi ubicación"}</button>
              : <div className="gps-chip mb-3"><Ic e="📍" /> {gps.simulado ? "Ubicación demo" : "GPS activo"} — más cercanas primero</div>}
            <BuscarEnLista lista={parcOrd} valor={busca} onCambio={setBusca} que="la parcela" />
            {parcOrd.filter(p => coincide(busca, p.nombre, subDeParcela(p, data.ranchos))).map(p => {
              const dist = gps ? distKm(gps.lat, gps.lng, p.lat, p.lng) : null;
              const sug = getSugerencia(p, mes);
              return (
                <div key={p.id} className={`parcela-card${form.parcelaId === p.id ? " active" : ""}`} onClick={() => { setForm(f => ({ ...f, parcelaId: p.id })); setPaso(2); }}>
                  {p.foto ? <Foto src={p.foto} className="parcela-thumb" alt="" /> : <div className="parcela-thumb-ph"><Ic e={p.emoji || "🗺️"} /></div>}
                  <div className="parcela-body">
                    <div className="pc-name">{p.nombre}</div>
                    <div className="pc-sub">{subDeParcela(p, data.ranchos)}</div>
                    <AvisoReentrada data={data} parcelaId={p.id} />
                    {sug && <div className="pc-tag"><Ic e="💡" /> {sug.actividad} este mes</div>}
                  </div>
                  {dist !== null && <div className="pc-dist"><span style={{ fontSize: 13, fontWeight: 800, color: "var(--accent)" }}>{dist < 1 ? `${Math.round(dist * 1000)}m` : `${dist.toFixed(1)}km`}</span><span style={{ fontSize: 10, color: "var(--muted)" }}>de aquí</span></div>}
                </div>
              );
            })}
            <button className="btn btn-ghost mt-2" style={{ color: "var(--muted)", fontSize: 13, width: "auto", padding: "8px 0" }} onClick={() => setFechaOpc(x => !x)}>{fechaOpc ? "▲ Ocultar" : "¿Es de otro día?"}</button>
            {fechaOpc && <input type="date" className="inp mt-2" value={form.fecha || today()} onChange={e => setForm(f => ({ ...f, fecha: e.target.value }))} max={today()} />}
          </>
        )}

        {paso === 2 && (
          <>
            <div className="big-question">¿Qué hiciste?</div>
            <div className="big-sub">En {parcelaSel?.nombre}</div>
            {sugerencia && (
              <div className="alert alert-green mb-3" style={{ cursor: "pointer" }} onClick={() => { setForm(f => ({ ...f, tipo: sugerencia.actividad })); setPaso(3); }}>
                <span className="alert-icon"><Ic e="💡" /></span>
                <div className="alert-body"><div className="alert-title">Sugerido para este mes</div><div className="alert-desc">Toca para elegir: {sugerencia.actividad} ({sugerencia.cultivo})</div></div>
              </div>
            )}
            <div className="act-grid">
              {tiposDisponibles.map(t => (
                <div key={t.label} className={`act-card${form.tipo === t.label ? " active" : ""}`} onClick={() => { setForm(f => ({ ...f, tipo: t.label })); setPaso(3); }}>
                  <span className="ac-icon"><Ic e={t.icon} /></span>
                  <span className="ac-name">{t.label}</span>
                  {sugerencia?.actividad === t.label && <span className="ac-sug"><Ic e="⭐" /> Sugerido</span>}
                </div>
              ))}
            </div>
            <button className="btn btn-outline mt-2" onClick={() => setPaso(1)}>‹ Atrás</button>
          </>
        )}

        {paso === 3 && (
          <>
            <div className="big-question">¿Cuántas horas?</div>
            <div className="big-sub">{form.tipo}</div>
            <div className="horas-display"><div className="horas-big">{form.horas_trab}</div><div className="horas-unit">horas</div></div>
            <HorasRapidas valor={form.horas_trab} onCambio={h => setForm(f => ({ ...f, horas_trab: h }))} />
            <input type="range" className="horas-slider mb-3" min="1" max="12" step="0.5" value={form.horas_trab} onChange={e => setForm(f => ({ ...f, horas_trab: parseFloat(e.target.value) }))} />
            <div className="divider" />
            {categoria === "tractorista" ? (
              <div className="form-group">
                <label className="form-label"><Ic e="🚜" /> ¿Qué tractor usaste?</label>
                <select className="inp" value={form.maquinariaId} onChange={e => setForm(f => ({ ...f, maquinariaId: e.target.value }))}>
                  <option value="">Seleccionar...</option>
                  {data.maquinaria.filter(m => m.tipo === "tractor" || m.tipo === "implemento").map(m => <option key={m.id} value={m.id}>{m.emoji} {m.nombre}</option>)}
                </select>
              </div>
            ) : categoria === "dronero" ? null : (
              <div className="form-group">
                <label className="form-label">Maquinaria (opcional)</label>
                <div className="pill-group">
                  <button className={`pill${!form.maquinariaId ? " active" : ""}`} onClick={() => setForm(f => ({ ...f, maquinariaId: "" }))}>No usé</button>
                  {data.maquinaria.map(m => <button key={m.id} className={`pill${form.maquinariaId === m.id ? " active" : ""}`} onClick={() => setForm(f => ({ ...f, maquinariaId: m.id }))}>{m.emoji} {m.nombre.split(" ").slice(0, 2).join(" ")}</button>)}
                </div>
              </div>
            )}
            {renderExtras()}
            {form.tipo === "Cosecha" && (
              <div className="card" style={{ background: "rgba(245,166,35,.06)", border: "1px solid rgba(245,166,35,.2)" }}>
                <div className="text-sm font-bold mb-3"><Ic e="🌾" /> ¿Cuánto cosechaste?</div>
                <div className="text-xs text-muted mb-3">Anota la cantidad que TÚ cosechaste. Se sumará con la de tus compañeros para el total de la parcela.</div>
                <div className="inp-row">
                  <div className="form-group" style={{ flex: 1 }}>
                    <label className="form-label">Cantidad</label>
                    <input type="number" className="inp" placeholder="0" value={form.cosechaCant} onChange={e => setForm(f => ({ ...f, cosechaCant: e.target.value }))} />
                  </div>
                  <div className="form-group" style={{ flex: "0 0 130px" }}>
                    <label className="form-label">Unidad</label>
                    <select className="inp" value={form.cosechaUnidad} onChange={e => setForm(f => ({ ...f, cosechaUnidad: e.target.value }))}>
                      {UNIDADES_COSECHA.map(u => <option key={u} value={u}>{u}</option>)}
                    </select>
                  </div>
                </div>
              </div>
            )}
            <div className="form-group">
              <label className="form-label">Hectáreas trabajadas (opcional)</label>
              <input type="number" className="inp" placeholder="¿Cuántas ha cubriste hoy?" value={form.hectareas_trab} onChange={e => setForm(f => ({ ...f, hectareas_trab: e.target.value }))} />
              <div className="text-xs text-muted mt-2" style={{ paddingLeft: 4 }}>Esto ayuda a medir el avance de la actividad en la parcela</div>
            </div>
            <div className="divider" />
            {categoria !== "dronero" && (
              <>
                <div className="card-title mb-2">¿Usaste insumos?</div>
                <div className="inp-row mb-2">
                  <select className="inp" value={insTmp.id} onChange={e => setInsTmp(x => ({ ...x, id: e.target.value }))}>
                    <option value="">Seleccionar...</option>
                    {data.inventario.map(i => <option key={i.id} value={i.id}>{i.emoji} {i.nombre} ({fmtN(i.existencia)} {i.unidad})</option>)}
                  </select>
                  <input type="number" className="inp" style={{ width: 80, flex: "0 0 80px" }} placeholder="Cant." value={insTmp.cantidad} onChange={e => setInsTmp(x => ({ ...x, cantidad: e.target.value }))} />
                  <button className="btn btn-accent btn-sm" style={{ flex: "0 0 auto" }} onClick={() => {
                    const inv = data.inventario.find(i => i.id === insTmp.id);
                    if (!inv || !insTmp.cantidad) return;
                    const qty = parseFloat(insTmp.cantidad);
                    setForm(f => ({ ...f, insumos: [...f.insumos, { id: inv.id, nombre: inv.nombre, emoji: inv.emoji, cantidad: qty, unidad: inv.unidad, costo: inv.costo_unit * qty }] }));
                    setInsTmp({ id: "", cantidad: "" });
                  }}>+</button>
                </div>
                {form.insumos.map((i, idx) => (
                  <div key={idx} className="ins-chip">
                    <span><Ic e={i.emoji} /></span>
                    <div className="ic-body"><div className="ic-name">{i.nombre}</div><div className="ic-qty">{i.cantidad} {i.unidad}</div></div>
                    <button className="ic-del" onClick={() => setForm(f => ({ ...f, insumos: f.insumos.filter((_, j) => j !== idx) }))}>✕</button>
                  </div>
                ))}
                <div className="divider" />
              </>
            )}
            <label className="form-label">Notas (opcional)</label>
            <textarea className="inp mb-3" placeholder="Algo que quieras reportar..." value={form.observaciones} onChange={e => setForm(f => ({ ...f, observaciones: e.target.value }))} />
            <div className="gap-row">
              <button className="btn btn-outline" style={{ flex: "0 0 auto", width: "auto", padding: "14px 20px" }} onClick={() => setPaso(2)}>‹</button>
              <button className="btn btn-accent" onClick={() => setPaso(4)}>Continuar →</button>
            </div>
          </>
        )}

        {paso === 4 && (
          <>
            <div className="big-question">¿Todo bien?</div>
            <div className="big-sub">Confirma tu registro</div>
            <div className="confirm-card">
              {[
                ["Parcela", parcelaSel?.nombre || "—"],
                ["Cultivo", parcelaSel?.cultivo || "—"],
                ["Actividad", form.tipo],
                ["Horas", `${form.horas_trab} horas`],
                form.tipo === "Cosecha" && form.cosechaCant && ["Cosechado", `${fmtN(parseFloat(form.cosechaCant))} ${form.cosechaUnidad}`],
                ["Fecha", form.fecha || today()],
                form.maquinariaId && ["Equipo", data.maquinaria.find(m => m.id === form.maquinariaId)?.nombre || "—"],
                categoria === "tractorista" && form.extras.diesel_cargado && ["Diesel cargado", `${form.extras.diesel_cargado} L`],
                categoria === "tractorista" && form.extras.diesel_inicial && ["Nivel diesel", `${form.extras.diesel_inicial}→${form.extras.diesel_final || "?"} L`],
                categoria === "dronero" && form.extras.dronId && ["Dron", data.maquinaria.find(m => m.id === form.extras.dronId)?.nombre],
                categoria === "dronero" && form.extras.agroId && ["Aplicado", `${data.inventario.find(i => i.id === form.extras.agroId)?.nombre} (${form.extras.agro_qty} ${data.inventario.find(i => i.id === form.extras.agroId)?.unidad})`],
                categoria === "dronero" && (form.extras.gas_camioneta || form.extras.gas_generador) && ["Gasolina", `${(parseFloat(form.extras.gas_camioneta) || 0) + (parseFloat(form.extras.gas_generador) || 0)} L total`],
                form.insumos.length > 0 && ["Insumos", form.insumos.map(i => `${i.nombre} (${i.cantidad})`).join(", ")],
                form.observaciones && ["Notas", form.observaciones],
              ].filter(Boolean).map(([l, v]) => (
                <div key={l} className="confirm-row"><span className="cr-label">{l}</span><span className="cr-val">{v}</span></div>
              ))}
            </div>
            {!online && <div className="alert alert-gold mb-3"><span className="alert-icon"><Ic e="📵" /></span><div className="alert-body"><div className="alert-title">Sin conexión</div><div className="alert-desc">Se guarda localmente y se sincroniza al volver el internet</div></div></div>}
            <div className="gap-row">
              <button className="btn btn-outline" style={{ flex: "0 0 auto", width: "auto", padding: "14px 20px" }} onClick={() => setPaso(3)}>‹</button>
              <button className="btn btn-accent" onClick={enviar}>✓ {online ? "Enviar" : "Guardar offline"}</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

/* ════════════ TRABAJADOR — HISTORIAL (sin costos) ════════════ */
function TrabHistorial({ data, add, upd, session, onLogout }) {
  const misActs = data.actividades.filter(a => a.registradoPor?.id === session.id && a.registradoPor?.tipo === "planta").sort((a, b) => b.fecha.localeCompare(a.fecha));
  const misTareas = (data.tareas || []).filter(t => t.asignadoA === session.id).sort((a, b) => {
    if (a.estado !== b.estado) return a.estado === "pendiente" ? -1 : 1;
    return b.fecha.localeCompare(a.fecha);
  });
  const pendientes = misTareas.filter(t => t.estado === "pendiente");
  // Resumen de días y raya
  const yo = data.trabajadores.find(t => t.id === session.id);
  const sueldoDia = yo?.sueldo_dia || session.sueldo_dia || 0;
  // LO MISMO QUE VE QUIEN PAGA. Antes aquí salía «pase de lista × sueldo», de toda la vida y sin restar lo ya pagado:
  // el trabajador veía $0 con dos actividades registradas, o un acumulado que nadie le debía. Ahora es la cuenta de
  // Pagos al personal, de esta semana: lo que corresponde, lo entregado y lo que falta.
  const semMia = (() => {
    const { ini, fin } = rangoSemanaNomina(0);
    if (!yo) return { ini, fin, corresponde: 0, trabajados: 0, entregado: 0, pendiente: 0 };
    const mo = manoDeObra(data.eventos || [], quienesChecan(data), { desde: ini, hasta: fin, hoy: today(), ahora: new Date().toISOString() });
    const sem = semanaDe({ trabajador: yo, desde: ini, hasta: fin, hoy: today(), devengado: mo.devengado, actividades: data.actividadesContables || data.actividades || [], ausencias: ausenciasDe(data.eventos || [], { desde: ini, hasta: fin }), asistencia: data.asistencia || [], modo: "checador" });
    const entregado = sumarDinero(pagosA(data.eventos || [], { tipo: "trabajador", id: yo.id, nombre: yo.nombre }, { desde: ini, hasta: fin }).map(x => x.datos.monto || 0));
    return { ini, fin, corresponde: sem.corresponde, trabajados: sem.trabajados, entregado, pendiente: sumarDinero(sem.corresponde, -entregado) };
  })();
  const bonosMios = (data.bonificaciones || []).filter(b => b.trabajadorId === session.id).reduce((s, b) => s + (b.monto || 0), 0);
  const prestamosMios = vivos(data.prestamos).filter(p => p.trabajadorId === session.id && p.estado === "activo")
    .reduce((s, p) => s + ((p.monto || 0) - (p.abonado || 0)), 0);
  return (
    <div>
      <div className="top-bar"><h2>Mis Días</h2><button className="btn btn-outline btn-sm" onClick={onLogout}>Salir</button></div>
      <div className="section-pad">
        {/* Resumen de raya — lo que más le importa al trabajador */}
        <div className="card" style={{ background: "rgba(228,178,63,.08)", border: "1px solid rgba(228,178,63,.25)" }}>
          <div className="stat-label">Esta semana me corresponde</div>
          <div style={{ fontSize: 32, fontWeight: 800, fontFamily: "'Plus Jakarta Sans',sans-serif", color: "var(--accent)" }}>{fmt(semMia.corresponde)}</div>
          <div className="text-sm text-muted mt-1">{semMia.trabajados} día(s) trabajado(s) · del {semMia.ini} al {semMia.fin}</div>
          <div className="flex-b text-sm mt-2" style={{ paddingTop: 8, borderTop: "1px solid var(--border)" }}><span className="text-muted">Ya me entregaron</span><span className="font-bold">{fmt(semMia.entregado)}</span></div>
          <div className="flex-b text-sm" style={{ marginTop: 4 }}><span className="text-muted">Falta por entregar</span><span className="font-bold">{fmt(Math.max(0, semMia.pendiente))}</span></div>
          <div className="text-xs text-muted" style={{ marginTop: 6 }}>Sale de lo registrado (checador, actividades y permisos pagados). Es la misma cuenta que ve quien paga; si algo no cuadra, díselo a tu encargado.</div>
          {bonosMios > 0 && <div className="flex-b text-sm mt-2" style={{ paddingTop: 8, borderTop: "1px solid var(--border)" }}><span className="text-muted">Bonos ganados</span><span className="font-bold" style={{ color: "var(--safe)" }}>+{fmt(bonosMios)}</span></div>}
          {prestamosMios > 0 && <div className="flex-b text-sm" style={{ marginTop: 4 }}><span className="text-muted">Préstamos por pagar</span><span className="font-bold" style={{ color: "var(--red)" }}>−{fmt(prestamosMios)}</span></div>}
        </div>
        {misTareas.length > 0 && (
          <div className="card" style={{ borderColor: pendientes.length > 0 ? "var(--accent)" : "var(--border)" }}>
            <div className="flex-b mb-2">
              <span className="card-title" style={{ marginBottom: 0 }}>Tareas asignadas</span>
              {pendientes.length > 0 && <span className="badge badge-gold">{pendientes.length} pendiente(s)</span>}
            </div>
            {misTareas.map(t => {
              const p = data.parcelas.find(x => x.id === t.parcelaId);
              return (
                <div key={t.id} style={{ borderBottom: "1px solid var(--border)", padding: "10px 0" }}>
                  <div className="flex-b">
                    <span className={`badge badge-${t.prioridad === "alta" ? "red" : t.prioridad === "media" ? "gold" : "green"}`}>{t.prioridad}</span>
                    {t.estado === "completada" && <span className="badge badge-green">✓ Completada</span>}
                  </div>
                  <div className="font-bold text-sm" style={{ marginTop: 6 }}>{t.titulo}</div>
                  {t.detalle && <div className="text-xs text-muted" style={{ marginTop: 3 }}>{t.detalle}</div>}
                  {p && <div className="text-xs text-accent" style={{ marginTop: 3 }}><Ic e="📍" /> {p.nombre}</div>}
                  {t.estado === "pendiente" && (
                    <button className="btn btn-accent btn-sm mt-2" style={{ width: "100%" }} onClick={() => upd("tareas", { ...t, estado: "completada", completadaPor: { id: session.id, nombre: session.nombre, rol: session.role }, completadaEn: new Date().toISOString() })}>Marcar como hecha</button>
                  )}
                </div>
              );
            })}
          </div>
        )}
        <div className="stat-row">
          <div className="stat-card"><div className="stat-label">Actividades</div><div className="stat-val">{misActs.length}</div></div>
          <div className="stat-card"><div className="stat-label">Horas totales</div><div className="stat-val">{misActs.reduce((s, a) => s + (a.horas_trab || 0), 0)}</div></div>
        </div>
        {misActs.length === 0 && <div className="text-muted text-sm" style={{ textAlign: "center", padding: "32px 0" }}>Aún no tienes actividades registradas</div>}
        {misActs.map(a => {
          const p = data.parcelas.find(x => x.id === a.parcelaId);
          return (
            <div key={a.id} className="list-item">
              <div className="li-icon"><Ic e={p?.foto ? <Foto src={p.foto} alt="" /> : p?.emoji || "🌿"} /></div>
              <div className="li-body">
                <div className="li-title">{a.tipo}</div>
                <div className="li-sub">{p?.nombre} · {a.fecha} · {a.horas_trab}h</div>
                {a.observaciones && <div className="li-sub">"{a.observaciones}"</div>}
              </div>
              <div className="li-right"><span className="badge badge-green">✓ Registrado</span></div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ════════════ REPORTAR INCIDENCIA ════════════ */
function TrabReporte({ data, add, session, onLogout }) {
  const [tipo, setTipo] = useState("equipo");
  const [prioridad, setPrioridad] = useState("media");
  const [desc, setDesc] = useState("");
  const [enviado, setEnviado] = useState(false);
  const enviar = () => {
    if (!desc.trim()) { avisar("Describe el problema"); return; }
    add("incidencias", { id: `inc${unico()}`, fecha: today(), trabajadorId: session.id, tipo, desc, estado: "pendiente", prioridad });
    setEnviado(true);
    setTimeout(() => { setEnviado(false); setDesc(""); setTipo("equipo"); setPrioridad("media"); }, 2500);
  };
  if (enviado) return <div className="success-screen"><div className="success-circle"><Ic e="📬" /></div><div className="success-title">Reporte enviado</div><div className="success-sub">El administrador lo revisará pronto</div></div>;
  return (
    <div>
      <div className="top-bar"><h2>Reportar</h2><button className="btn btn-outline btn-sm" onClick={onLogout}>Salir</button></div>
      <div className="reg-step">
        <div className="big-question">¿Qué pasó?</div>
        <div className="big-sub">Reporta un problema al administrador</div>
        <div className="option-grid mb-3">
          {[["equipo", "🔧", "Equipo"], ["seguridad", "⛑️", "Seguridad"], ["cultivo", "🌿", "Cultivo"], ["otro", "💬", "Otro"]].map(([v, ic, lb]) => (
            <div key={v} className={`option-card${tipo === v ? " active" : ""}`} onClick={() => setTipo(v)}>
              <span className="oc-icon"><Ic e={ic} /></span><span className="oc-label">{lb}</span>
            </div>
          ))}
        </div>
        <label className="form-label">Prioridad</label>
        <div className="pill-group">
          {[["alta", "Alta"], ["media", "Media"], ["baja", "Baja"]].map(([v, lb]) => (
            <button key={v} className={`pill${prioridad === v ? " active" : ""}`} onClick={() => setPrioridad(v)}>{lb}</button>
          ))}
        </div>
        <div className="form-group"><label className="form-label">Descripción</label><textarea className="inp" style={{ minHeight: 130 }} placeholder="Describe lo que pasó..." value={desc} onChange={e => setDesc(e.target.value)} /></div>
        <button className="btn btn-accent" onClick={enviar}>Enviar Reporte →</button>
      </div>
    </div>
  );
}

/* ════════════ CUADRILLA — REGISTRO DE JORNADA ════════════ */
function CuadrillaReg({ data, add, upd, setInv, session, online, onLogout }) {
  const [busca, setBusca] = useState("");
  const [paso, setPaso] = useState(1);
  const FORM0 = { parcelaId: "", tipo: "", modalidad: "jornal", tarifa: 0, unidades: 0, personas: session.miembros || 1, insumos: [], observaciones: "", fecha: null, flete: session.flete_dia || 0, cosechaCant: "", cosechaUnidad: "kg", hectareas_trab: "" };
  const [form, setForm] = useState(FORM0);
  const [insTmp, setInsTmp] = useState({ id: "", cantidad: "" });
  const [enviado, setEnviado] = useState(false);
  const [gps, setGps] = useState(null);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [fechaOpc, setFechaOpc] = useState(false);
  const tiposAct = [
    { label: "Siembra", icon: "🌱" }, { label: "Cosecha", icon: "🌾" }, { label: "Deshierbe", icon: "🌿" },
    { label: "Fertilización", icon: "🧪" }, { label: "Control de plagas", icon: "🧴" }, { label: "Limpieza", icon: "✨" },
    { label: "Empaque", icon: "📦" }, { label: "Otro", icon: "📝" },
  ];
  const calcMO = () => form.modalidad === "jornal" ? form.personas * form.tarifa + form.flete : form.modalidad === "tarea" ? form.tarifa + form.flete : form.tarifa * form.unidades + form.flete;
  const parcelaSel = data.parcelas.find(p => p.id === form.parcelaId);
  const sugerencia = parcelaSel ? getSugerencia(parcelaSel, mesActual()) : null;
  const obtenerGPS = () => {
    setGpsLoading(true);
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        pos => { setGps({ lat: pos.coords.latitude, lng: pos.coords.longitude }); setGpsLoading(false); },
        () => { setGps({ lat: 29.090, lng: -111.043, simulado: true }); setGpsLoading(false); },
        { timeout: 5000 }
      );
    } else { setGps({ lat: 29.090, lng: -111.043, simulado: true }); setGpsLoading(false); }
  };
  const parcOrd = (gps ? [...data.parcelas].sort((a, b) => distKm(gps.lat, gps.lng, a.lat, a.lng) - distKm(gps.lat, gps.lng, b.lat, b.lng)) : data.parcelas).filter(p => p && p.activo !== false);

  const yaRegistrado = yaEstaEnCuadrillas(data.eventos, session.id, form.fecha || today());
  const enviar = () => {
    // Una sola fuente por día: si el encargado ya los registró en Cuadrillas,
    // aquí no se captura otra vez. (Y si aun así llegaran dos, por capturarse
    // sin señal en aparatos distintos, la cuenta toma sólo el de Cuadrillas.)
    if (yaRegistrado) { avisar("El trabajo de ese día ya está registrado por el encargado. No se registra dos veces: su pago sale de ese registro."); return; }
    const mo = calcMO();
    const costoIns = form.insumos.reduce((s, i) => s + i.costo, 0);
    const actId = `a${unico()}`;
    const _sb = siembraEnFecha(data, form.parcelaId, form.fecha || today());
    add("actividades", {
      id: actId, fecha: form.fecha || today(), parcelaId: form.parcelaId, tipo: form.tipo,
      siembraId: _sb?.id || null,
      registradoPor: { tipo: "cuadrilla", id: session.id }, maquinariaId: null, horas_maq: 0, horas_trab: 8,
      insumos: form.insumos, costoMO: mo, costoMaq: 0, costoInsumos: costoIns, costoTotal: mo + costoIns,
      observaciones: form.observaciones, flete: form.flete, modalidadPago: form.modalidad,
      cuadrilla_tarifa: form.tarifa, cuadrilla_unidades: form.unidades, cuadrilla_personas: form.personas, extras: {},
      hectareas_trab: parseFloat(form.hectareas_trab) || 0,
      cosecha: form.tipo === "Cosecha" ? { cantidad: parseFloat(form.cosechaCant) || 0, unidad: form.cosechaUnidad } : null,
    });
    if (form.tipo === "Cosecha" && parseFloat(form.cosechaCant) > 0) {
      registrarCosecha(data, add, upd, {
        parcelaId: form.parcelaId, cantidad: form.cosechaCant, unidad: form.cosechaUnidad,
        registradoPor: { tipo: "cuadrilla", id: session.id }, fecha: form.fecha || today(),
        nota: form.observaciones, actividadId: actId,
      });
    }
    form.insumos.forEach(i => setInv(i.id, -i.cantidad, null, { parcelaId: form.parcelaId, fecha: form.fecha || today() }));
    setEnviado(true);
    setTimeout(() => { setEnviado(false); setPaso(1); setForm(FORM0); setGps(null); }, 2800);
  };

  if (enviado) return <div className="success-screen"><div className="success-circle">✓</div><div className="success-title">¡Registrado!</div><div className="success-sub">{!online ? "Guardado offline — se sincronizará pronto" : `Jornada de ${session.nombre}`}</div></div>;

  return (
    <div>
      <div className="top-bar">
        <h2>Cuadrilla</h2>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          {!online && <span style={{ fontSize: 11, color: "var(--red)", fontWeight: 700 }}><Ic e="📵" /></span>}
          <span className="text-xs text-muted">{session.nombre.split(" ")[0]}</span>
          <button className="btn btn-outline btn-sm" onClick={onLogout}>Salir</button>
        </div>
      </div>
      <div className="reg-step">
        <div className="step-indicator">{[1, 2, 3, 4].map(i => <div key={i} className={`step-dot${i <= paso ? " done" : ""}`} />)}</div>
        {yaRegistrado && <div className="card" style={{ borderColor: "var(--gold)" }}><div className="text-sm"><b>Su trabajo de ese día ya está registrado por el encargado.</b> No hace falta capturarlo aquí, y no se guarda dos veces.</div></div>}

        {paso === 1 && (
          <>
            <div className="big-question">¿En qué parcela?</div>
            <div className="big-sub">Selecciona dónde trabajaron</div>
            {!gps
              ? <button className="btn btn-outline mb-3" onClick={obtenerGPS} disabled={gpsLoading}>{gpsLoading ? <><span className="spinner" />&nbsp;Localizando...</> : "Usar ubicación"}</button>
              : <div className="gps-chip mb-3"><Ic e="📍" /> {gps.simulado ? "Ubicación demo" : "GPS activo"}</div>}
            <BuscarEnLista lista={parcOrd} valor={busca} onCambio={setBusca} que="la parcela" />
            {parcOrd.filter(p => coincide(busca, p.nombre, subDeParcela(p, data.ranchos))).map(p => {
              const dist = gps ? distKm(gps.lat, gps.lng, p.lat, p.lng) : null;
              const sug = getSugerencia(p, mesActual());
              return (
                <div key={p.id} className={`parcela-card${form.parcelaId === p.id ? " active" : ""}`} onClick={() => { setForm(f => ({ ...f, parcelaId: p.id })); setPaso(2); }}>
                  {p.foto ? <Foto src={p.foto} className="parcela-thumb" alt="" /> : <div className="parcela-thumb-ph"><Ic e={p.emoji || "🗺️"} /></div>}
                  <div className="parcela-body">
                    <div className="pc-name">{p.nombre}</div>
                    <div className="pc-sub">{subDeParcela(p, data.ranchos)}</div>
                    <AvisoReentrada data={data} parcelaId={p.id} />
                    {sug && <div className="pc-tag"><Ic e="💡" /> {sug.actividad} este mes</div>}
                  </div>
                  {dist !== null && <div className="pc-dist"><span style={{ fontSize: 13, fontWeight: 800, color: "var(--accent)" }}>{dist < 1 ? `${Math.round(dist * 1000)}m` : `${dist.toFixed(1)}km`}</span></div>}
                </div>
              );
            })}
            <button className="btn btn-ghost mt-2" style={{ color: "var(--muted)", fontSize: 13, width: "auto", padding: "8px 0" }} onClick={() => setFechaOpc(x => !x)}>{fechaOpc ? "▲ Ocultar" : "¿Es de otro día?"}</button>
            {fechaOpc && <input type="date" className="inp mt-2" value={form.fecha || today()} onChange={e => setForm(f => ({ ...f, fecha: e.target.value }))} max={today()} />}
          </>
        )}

        {paso === 2 && (
          <>
            <div className="big-question">¿Qué actividad?</div>
            <div className="big-sub">En {parcelaSel?.nombre}</div>
            {sugerencia && (
              <div className="alert alert-green mb-3" style={{ cursor: "pointer" }} onClick={() => { setForm(f => ({ ...f, tipo: sugerencia.actividad })); setPaso(3); }}>
                <span className="alert-icon"><Ic e="💡" /></span>
                <div className="alert-body"><div className="alert-title">Sugerido: {sugerencia.actividad}</div><div className="alert-desc">Según el ciclo de {sugerencia.cultivo}</div></div>
              </div>
            )}
            <div className="act-grid">
              {tiposAct.map(t => (
                <div key={t.label} className={`act-card${form.tipo === t.label ? " active" : ""}`} onClick={() => { setForm(f => ({ ...f, tipo: t.label })); setPaso(3); }}>
                  <span className="ac-icon"><Ic e={t.icon} /></span>
                  <span className="ac-name">{t.label}</span>
                  {sugerencia?.actividad === t.label && <span className="ac-sug"><Ic e="⭐" /> Sugerido</span>}
                </div>
              ))}
            </div>
            <button className="btn btn-outline mt-2" onClick={() => setPaso(1)}>‹ Atrás</button>
          </>
        )}

        {paso === 3 && (
          <>
            <div className="big-question">¿Cómo se paga?</div>
            <div className="big-sub">Elige la modalidad de pago</div>
            <div className="option-grid mb-3">
              {[["jornal", "💼", "Por día", "Por persona"], ["tarea", "📋", "Por tarea", "Monto fijo"], ["caja", "📦", "Por caja", "Por unidad"]].map(([v, ic, lb, sb]) => (
                <div key={v} className={`option-card${form.modalidad === v ? " active" : ""}`} onClick={() => setForm(f => ({ ...f, modalidad: v }))}>
                  <span className="oc-icon"><Ic e={ic} /></span><span className="oc-label">{lb}</span><span className="oc-sub">{sb}</span>
                </div>
              ))}
            </div>
            {form.modalidad === "jornal" && (
              <div style={{ background: "var(--card2)", border: "1.5px solid var(--border)", borderRadius: 14, padding: 16, marginBottom: 14 }}>
                <div className="form-label mb-2">Personas que trabajaron</div>
                <div className="num-input-big mb-3">
                  <button className="num-btn" onClick={() => setForm(f => ({ ...f, personas: Math.max(1, f.personas - 1) }))}>−</button>
                  <span className="num-val">{form.personas}</span>
                  <button className="num-btn" onClick={() => setForm(f => ({ ...f, personas: f.personas + 1 }))}>+</button>
                </div>
                <div className="form-label mb-2">Tarifa por persona</div>
                <input type="number" className="inp" value={form.tarifa || ""} onChange={e => setForm(f => ({ ...f, tarifa: parseFloat(e.target.value) || 0 }))} placeholder="$0" />
              </div>
            )}
            {form.modalidad === "tarea" && (
              <div style={{ background: "var(--card2)", border: "1.5px solid var(--border)", borderRadius: 14, padding: 16, marginBottom: 14 }}>
                <div className="form-label mb-2">Monto total de la tarea</div>
                <input type="number" className="inp" value={form.tarifa || ""} onChange={e => setForm(f => ({ ...f, tarifa: parseFloat(e.target.value) || 0 }))} placeholder="$0" />
              </div>
            )}
            {form.modalidad === "caja" && (
              <div style={{ background: "var(--card2)", border: "1.5px solid var(--border)", borderRadius: 14, padding: 16, marginBottom: 14 }}>
                <div className="form-label mb-2">Precio por caja / unidad</div>
                <input type="number" className="inp mb-3" value={form.tarifa || ""} onChange={e => setForm(f => ({ ...f, tarifa: parseFloat(e.target.value) || 0 }))} placeholder="$0" />
                <div className="form-label mb-2">Cajas producidas</div>
                <div className="num-input-big">
                  <button className="num-btn" onClick={() => setForm(f => ({ ...f, unidades: Math.max(0, f.unidades - 1) }))}>−</button>
                  <span className="num-val">{form.unidades}</span>
                  <button className="num-btn" onClick={() => setForm(f => ({ ...f, unidades: f.unidades + 1 }))}>+</button>
                </div>
              </div>
            )}
            <div className="form-group"><label className="form-label">Flete de la cuadrilla</label><input type="number" className="inp" value={form.flete || ""} onChange={e => setForm(f => ({ ...f, flete: parseFloat(e.target.value) || 0 }))} placeholder={`Sugerido: $${session.flete_dia}`} /></div>
            {form.tipo === "Cosecha" && (
              <div className="card" style={{ background: "rgba(245,166,35,.06)", border: "1px solid rgba(245,166,35,.2)" }}>
                <div className="text-sm font-bold mb-3"><Ic e="🌾" /> ¿Cuánto se cosechó?</div>
                <div className="text-xs text-muted mb-3">Cantidad total cosechada por la cuadrilla. Se suma al total de la parcela.</div>
                <div className="inp-row">
                  <div className="form-group" style={{ flex: 1 }}>
                    <label className="form-label">Cantidad</label>
                    <input type="number" className="inp" placeholder="0" value={form.cosechaCant} onChange={e => setForm(f => ({ ...f, cosechaCant: e.target.value }))} />
                  </div>
                  <div className="form-group" style={{ flex: "0 0 130px" }}>
                    <label className="form-label">Unidad</label>
                    <select className="inp" value={form.cosechaUnidad} onChange={e => setForm(f => ({ ...f, cosechaUnidad: e.target.value }))}>
                      {UNIDADES_COSECHA.map(u => <option key={u} value={u}>{u}</option>)}
                    </select>
                  </div>
                </div>
              </div>
            )}
            <div className="form-group">
              <label className="form-label">Hectáreas trabajadas (opcional)</label>
              <input type="number" className="inp" placeholder="¿Cuántas ha cubrió la cuadrilla?" value={form.hectareas_trab} onChange={e => setForm(f => ({ ...f, hectareas_trab: e.target.value }))} />
              <div className="text-xs text-muted mt-2" style={{ paddingLeft: 4 }}>Ayuda a medir el avance de la actividad en la parcela</div>
            </div>
            <label className="form-label">Insumos usados (opcional)</label>
            <div className="inp-row mb-2">
              <select className="inp" value={insTmp.id} onChange={e => setInsTmp(x => ({ ...x, id: e.target.value }))}>
                <option value="">Seleccionar...</option>
                {data.inventario.map(i => <option key={i.id} value={i.id}>{i.emoji} {i.nombre}</option>)}
              </select>
              <input type="number" className="inp" style={{ width: 80, flex: "0 0 80px" }} placeholder="Cant." value={insTmp.cantidad} onChange={e => setInsTmp(x => ({ ...x, cantidad: e.target.value }))} />
              <button className="btn btn-accent btn-sm" style={{ flex: "0 0 auto" }} onClick={() => {
                const inv = data.inventario.find(i => i.id === insTmp.id);
                if (!inv || !insTmp.cantidad) return;
                const qty = parseFloat(insTmp.cantidad);
                setForm(f => ({ ...f, insumos: [...f.insumos, { id: inv.id, nombre: inv.nombre, emoji: inv.emoji, cantidad: qty, unidad: inv.unidad, costo: inv.costo_unit * qty }] }));
                setInsTmp({ id: "", cantidad: "" });
              }}>+</button>
            </div>
            {form.insumos.map((i, idx) => (
              <div key={idx} className="ins-chip">
                <span><Ic e={i.emoji} /></span>
                <div className="ic-body"><div className="ic-name">{i.nombre}</div><div className="ic-qty">{i.cantidad} {i.unidad}</div></div>
                <button className="ic-del" onClick={() => setForm(f => ({ ...f, insumos: f.insumos.filter((_, j) => j !== idx) }))}>✕</button>
              </div>
            ))}
            <textarea className="inp mt-2 mb-3" placeholder="Notas (opcional)..." value={form.observaciones} onChange={e => setForm(f => ({ ...f, observaciones: e.target.value }))} />
            <div className="gap-row">
              <button className="btn btn-outline" style={{ flex: "0 0 auto", width: "auto", padding: "14px 20px" }} onClick={() => setPaso(2)}>‹</button>
              <button className="btn btn-accent" onClick={() => setPaso(4)}>Continuar →</button>
            </div>
          </>
        )}

        {paso === 4 && (
          <>
            <div className="big-question">¿Todo bien?</div>
            <div className="big-sub">Confirma la jornada</div>
            <div className="confirm-card">
              {[
                ["Parcela", parcelaSel?.nombre || "—"],
                ["Cultivo", parcelaSel?.cultivo || "—"],
                ["Actividad", form.tipo],
                ["Pago", form.modalidad === "jornal" ? `${form.personas} personas × $${form.tarifa}` : form.modalidad === "tarea" ? `Tarea: $${form.tarifa}` : `${form.unidades} cajas × $${form.tarifa}`],
                ["Flete", form.flete > 0 ? `$${form.flete}` : "Sin flete"],
                form.tipo === "Cosecha" && form.cosechaCant && ["Cosechado", `${fmtN(parseFloat(form.cosechaCant))} ${form.cosechaUnidad}`],
                ["Fecha", form.fecha || today()],
                form.insumos.length > 0 && ["Insumos", form.insumos.map(i => `${i.nombre} (${i.cantidad})`).join(", ")],
                form.observaciones && ["Notas", form.observaciones],
              ].filter(Boolean).map(([l, v]) => (
                <div key={l} className="confirm-row"><span className="cr-label">{l}</span><span className="cr-val">{v}</span></div>
              ))}
            </div>
            {!online && <div className="alert alert-gold mb-3"><span className="alert-icon"><Ic e="📵" /></span><div className="alert-body"><div className="alert-title">Sin conexión</div><div className="alert-desc">Se sincronizará automáticamente al volver el internet</div></div></div>}
            <div className="gap-row">
              <button className="btn btn-outline" style={{ flex: "0 0 auto", width: "auto", padding: "14px 20px" }} onClick={() => setPaso(3)}>‹</button>
              <button className="btn btn-accent" onClick={enviar}>✓ {online ? "Enviar" : "Guardar offline"}</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

/* ════════════ CUADRILLA — HISTORIAL ════════════ */
function CuadHistorial({ data, upd, session, onLogout }) {
  const acts = data.actividades.filter(a => a.registradoPor?.id === session.id && a.registradoPor?.tipo === "cuadrilla").sort((a, b) => b.fecha.localeCompare(a.fecha));
  const misTareas = (data.tareas || []).filter(t => t.asignadoA === session.id).sort((a, b) => {
    if (a.estado !== b.estado) return a.estado === "pendiente" ? -1 : 1;
    return b.fecha.localeCompare(a.fecha);
  });
  const pendientes = misTareas.filter(t => t.estado === "pendiente");
  return (
    <div>
      <div className="top-bar"><h2>Historial</h2><button className="btn btn-outline btn-sm" onClick={onLogout}>Salir</button></div>
      <div className="section-pad">
        {misTareas.length > 0 && (
          <div className="card" style={{ borderColor: pendientes.length > 0 ? "var(--accent)" : "var(--border)" }}>
            <div className="flex-b mb-2">
              <span className="card-title" style={{ marginBottom: 0 }}>Tareas asignadas</span>
              {pendientes.length > 0 && <span className="badge badge-gold">{pendientes.length} pendiente(s)</span>}
            </div>
            {misTareas.map(t => {
              const p = data.parcelas.find(x => x.id === t.parcelaId);
              return (
                <div key={t.id} style={{ borderBottom: "1px solid var(--border)", padding: "10px 0" }}>
                  <div className="flex-b">
                    <span className={`badge badge-${t.prioridad === "alta" ? "red" : t.prioridad === "media" ? "gold" : "green"}`}>{t.prioridad}</span>
                    {t.estado === "completada" && <span className="badge badge-green">✓ Completada</span>}
                  </div>
                  <div className="font-bold text-sm" style={{ marginTop: 6 }}>{t.titulo}</div>
                  {t.detalle && <div className="text-xs text-muted" style={{ marginTop: 3 }}>{t.detalle}</div>}
                  {p && <div className="text-xs text-accent" style={{ marginTop: 3 }}><Ic e="📍" /> {p.nombre}</div>}
                  {t.estado === "pendiente" && (
                    <button className="btn btn-accent btn-sm mt-2" style={{ width: "100%" }} onClick={() => upd("tareas", { ...t, estado: "completada", completadaPor: { id: session.id, nombre: session.nombre, rol: session.role }, completadaEn: new Date().toISOString() })}>Marcar como hecha</button>
                  )}
                </div>
              );
            })}
          </div>
        )}
        <div className="stat-row"><div className="stat-card wide"><div className="stat-label">Jornadas registradas</div><div className="stat-val">{acts.length}</div></div></div>
        {acts.length === 0 && <div className="text-muted text-sm" style={{ textAlign: "center", padding: "32px 0" }}>Aún no hay jornadas registradas</div>}
        {acts.map(a => {
          const p = data.parcelas.find(x => x.id === a.parcelaId);
          const mod = a.modalidadPago === "jornal" ? `${a.cuadrilla_personas} personas` : a.modalidadPago === "caja" ? `${a.cuadrilla_unidades} cajas` : "Por tarea";
          return (
            <div key={a.id} className="list-item">
              <div className="li-icon"><Ic e={p?.foto ? <Foto src={p.foto} alt="" /> : p?.emoji || "👥"} /></div>
              <div className="li-body">
                <div className="li-title">{a.tipo}</div>
                <div className="li-sub">{p?.nombre} · {a.fecha} · {mod}</div>
              </div>
              <div className="li-right"><span className="badge badge-green">✓ Registrado</span></div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ════════════ EXTERNO — REGISTRO DE ACTIVIDAD ════════════ */
function ExternoReg({ data, add, setInv, session, online, onLogout }) {
  const [paso, setPaso] = useState(1);
  // Lo que se le sugiere: lo acordado con él (su ficha) o la base del rancho. Sin ninguno, el campo va vacío.
  const tarifaBase = Number(session.sueldo_dia) || Number(ajusteVigente(data.eventos || [], "tarifa_externo_dia").valor) || "";
  const FORM0 = { parcelaId: "", tipo: "", modalidad: "jornal", tarifa: tarifaBase, unidades: 0, insumos: [], observaciones: "", fecha: null, hectareas_trab: "" };
  const [form, setForm] = useState(FORM0);
  // Los registros (y con ellos la base del rancho) pueden llegar después de abrir la pantalla: si el pago sigue vacío, se sugiere en cuanto se sabe.
  useEffect(() => { if (tarifaBase !== "") setForm(f => (f.tarifa === "" ? { ...f, tarifa: tarifaBase } : f)); }, [tarifaBase]);
  const [insTmp, setInsTmp] = useState({ id: "", cantidad: "" });
  const [enviado, setEnviado] = useState(false);
  const [gps, setGps] = useState(null);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [fechaOpc, setFechaOpc] = useState(false);
  const tiposAct = [
    { label: "Siembra", icon: "🌱" }, { label: "Cosecha", icon: "🌾" }, { label: "Deshierbe", icon: "🌿" },
    { label: "Fertilización", icon: "🧪" }, { label: "Control de plagas", icon: "🧴" }, { label: "Limpieza", icon: "✨" },
    { label: "Riego", icon: "💧" }, { label: "Preparación de suelo", icon: "🚜" }, { label: "Otro", icon: "📝" },
  ];
  const calcMO = () => form.modalidad === "jornal" ? form.tarifa : form.modalidad === "tarea" ? form.tarifa : form.tarifa * form.unidades;
  const parcelaSel = data.parcelas.find(p => p.id === form.parcelaId);
  const sugerencia = parcelaSel ? getSugerencia(parcelaSel, mesActual()) : null;
  const obtenerGPS = () => {
    setGpsLoading(true);
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        pos => { setGps({ lat: pos.coords.latitude, lng: pos.coords.longitude }); setGpsLoading(false); },
        () => { setGps({ lat: 29.090, lng: -111.043, simulado: true }); setGpsLoading(false); },
        { timeout: 5000 }
      );
    } else { setGps({ lat: 29.090, lng: -111.043, simulado: true }); setGpsLoading(false); }
  };
  const parcOrd = (gps ? [...data.parcelas].sort((a, b) => distKm(gps.lat, gps.lng, a.lat || 29.09, a.lng || -111.04) - distKm(gps.lat, gps.lng, b.lat || 29.09, b.lng || -111.04)) : data.parcelas).filter(p => p && p.activo !== false);

  const enviar = () => {
    const mo = calcMO();
    const costoIns = form.insumos.reduce((s, i) => s + i.costo, 0);
    const actId = `a${unico()}`;
    const _sb = siembraEnFecha(data, form.parcelaId, form.fecha || today());
    add("actividades", {
      id: actId, fecha: form.fecha || today(), parcelaId: form.parcelaId, tipo: form.tipo,
      siembraId: _sb?.id || null,
      registradoPor: { tipo: "externo", id: session.id, nombre: session.nombre },
      maquinariaId: null, horas_maq: 0, horas_trab: 8,
      insumos: form.insumos, costoMO: mo, costoMaq: 0, costoInsumos: costoIns, costoTotal: mo + costoIns,
      observaciones: form.observaciones, modalidadPago: form.modalidad,
      externo_tarifa: form.tarifa, externo_unidades: form.unidades,
      hectareas_trab: parseFloat(form.hectareas_trab) || 0, extras: {},
      estado: "pendiente_aprobacion",
    });
    form.insumos.forEach(i => setInv(i.id, -i.cantidad, null, { parcelaId: form.parcelaId, fecha: form.fecha || today() }));
    setEnviado(true);
    setTimeout(() => { setEnviado(false); setPaso(1); setForm(FORM0); setGps(null); }, 2800);
  };

  if (enviado) return <div className="success-screen"><div className="success-circle">✓</div><div className="success-title">¡Registrado!</div><div className="success-sub">{!online ? "Guardado offline" : `Jornada de ${session.nombre.split(" ")[0]}`}</div></div>;

  return (
    <div>
      <div className="top-bar">
        <h2>‍ Externo</h2>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          {!online && <span style={{ fontSize: 11, color: "var(--red)", fontWeight: 700 }}><Ic e="📵" /></span>}
          <span className="text-xs text-muted">{session.nombre.split(" ")[0]}</span>
          <button className="btn btn-outline btn-sm" onClick={onLogout}>Salir</button>
        </div>
      </div>
      <div className="reg-step">
        <div className="step-indicator">{[1, 2, 3, 4].map(i => <div key={i} className={`step-dot${i <= paso ? " done" : ""}`} />)}</div>

        {paso === 1 && (
          <>
            <div className="big-question">¿En qué parcela?</div>
            <div className="big-sub">Selecciona dónde trabajaste</div>
            {!gps
              ? <button className="btn btn-outline mb-3" onClick={obtenerGPS} disabled={gpsLoading}>{gpsLoading ? <><span className="spinner" />&nbsp;Localizando...</> : "Usar ubicación"}</button>
              : <div className="gps-chip mb-3"><Ic e="📍" /> {gps.simulado ? "Ubicación demo" : "GPS activo"}</div>}
            {parcOrd.map(p => {
              const dist = gps ? distKm(gps.lat, gps.lng, p.lat || 29.09, p.lng || -111.04) : null;
              const sug = getSugerencia(p, mesActual());
              return (
                <div key={p.id} className={`parcela-card${form.parcelaId === p.id ? " active" : ""}`} onClick={() => { setForm(f => ({ ...f, parcelaId: p.id })); setPaso(2); }}>
                  {p.foto ? <Foto src={p.foto} className="parcela-thumb" alt="" /> : <div className="parcela-thumb-ph"><Ic e={p.emoji || "🗺️"} /></div>}
                  <div className="parcela-body">
                    <div className="pc-name">{p.nombre}</div>
                    <div className="pc-sub">{p.cultivo || "Sin cultivo"} · {p.hectareas} ha</div>
                    {sug && <div className="pc-tag"><Ic e="💡" /> {sug.actividad} este mes</div>}
                  </div>
                  {dist !== null && <div className="pc-dist"><span style={{ fontSize: 13, fontWeight: 800, color: "var(--accent)" }}>{dist < 1 ? `${Math.round(dist * 1000)}m` : `${dist.toFixed(1)}km`}</span></div>}
                </div>
              );
            })}
            <button className="btn btn-ghost mt-2" style={{ color: "var(--muted)", fontSize: 13, width: "auto", padding: "8px 0" }} onClick={() => setFechaOpc(x => !x)}>{fechaOpc ? "▲ Ocultar" : "¿Es de otro día?"}</button>
            {fechaOpc && <input type="date" className="inp mt-2" value={form.fecha || today()} onChange={e => setForm(f => ({ ...f, fecha: e.target.value }))} max={today()} />}
          </>
        )}

        {paso === 2 && (
          <>
            <div className="big-question">¿Qué actividad?</div>
            <div className="big-sub">En {parcelaSel?.nombre}</div>
            {sugerencia && (
              <div className="alert alert-green mb-3" style={{ cursor: "pointer" }} onClick={() => { setForm(f => ({ ...f, tipo: sugerencia.actividad })); setPaso(3); }}>
                <span className="alert-icon"><Ic e="💡" /></span>
                <div className="alert-body"><div className="alert-title">Sugerido: {sugerencia.actividad}</div><div className="alert-desc">Según el ciclo de {sugerencia.cultivo}</div></div>
              </div>
            )}
            <div className="act-grid">
              {tiposAct.map(t => (
                <div key={t.label} className={`act-card${form.tipo === t.label ? " active" : ""}`} onClick={() => { setForm(f => ({ ...f, tipo: t.label })); setPaso(3); }}>
                  <span className="ac-icon"><Ic e={t.icon} /></span>
                  <span className="ac-name">{t.label}</span>
                  {sugerencia?.actividad === t.label && <span className="ac-sug"><Ic e="⭐" /> Sugerido</span>}
                </div>
              ))}
            </div>
            <button className="btn btn-outline mt-2" onClick={() => setPaso(1)}>‹ Atrás</button>
          </>
        )}

        {paso === 3 && (
          <>
            <div className="big-question">Pago acordado</div>
            <div className="big-sub">{form.tipo} en {parcelaSel?.nombre}</div>
            <div className="form-group">
              <label className="form-label">Modalidad de pago</label>
              <div className="pill-group">
                {[["jornal", "Por día"], ["tarea", "Monto fijo"], ["destajo", "Destajo"]].map(([v, l]) => (
                  <button key={v} className={`pill${form.modalidad === v ? " active" : ""}`} onClick={() => setForm(f => ({ ...f, modalidad: v }))}>{l}</button>
                ))}
              </div>
            </div>
            <div className="form-group">
              <label className="form-label">{form.modalidad === "jornal" ? "Pago por día ($)" : form.modalidad === "tarea" ? "Pago por la tarea ($)" : "Precio por unidad ($)"}</label>
              <input type="number" className="inp" inputMode="decimal" placeholder="¿Cuánto se acordó?" value={form.tarifa} onChange={e => setForm(f => ({ ...f, tarifa: e.target.value === "" ? "" : parseFloat(e.target.value) || 0 }))} />
              {form.modalidad === "jornal" && tarifaBase !== "" && <div className="text-xs text-muted" style={{ marginTop: 4 }}>Lo de siempre es {fmt(tarifaBase)}. Si en este caso se acordó otro pago, cámbialo: lo revisa tu encargado.</div>}
            </div>
            {form.modalidad === "destajo" && (
              <div className="form-group">
                <label className="form-label">Unidades realizadas</label>
                <input type="number" className="inp" value={form.unidades} onChange={e => setForm(f => ({ ...f, unidades: parseFloat(e.target.value) || 0 }))} />
              </div>
            )}
            <div className="form-group">
              <label className="form-label">Hectáreas trabajadas (opcional)</label>
              <input type="number" className="inp" value={form.hectareas_trab} onChange={e => setForm(f => ({ ...f, hectareas_trab: e.target.value }))} />
            </div>
            <div className="card" style={{ background: "rgba(228,178,63,.06)", border: "1px solid rgba(228,178,63,.2)", marginBottom: 12 }}>
              <div className="text-xs text-muted">Total a pagar</div>
              <div className="font-syne font-bold" style={{ fontSize: 22, color: "var(--accent)" }}>${calcMO().toLocaleString("es-MX")}</div>
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <button className="btn btn-outline" onClick={() => setPaso(2)}>‹ Atrás</button>
              <button className="btn btn-accent" style={{ flex: 1 }} onClick={() => { if (!(Number(form.tarifa) > 0)) { avisar("Falta cuánto se acordó pagar."); return; } if (form.modalidad === "destajo" && !(Number(form.unidades) > 0)) { avisar("Falta cuántas unidades se hicieron."); return; } setPaso(4); }}>Continuar ›</button>
            </div>
          </>
        )}

        {paso === 4 && (
          <>
            <div className="big-question">Confirmar</div>
            <div className="big-sub">Revisa antes de enviar</div>
            <div className="card mb-3">
              <div className="list-item" style={{ padding: 0 }}>
                <div className="li-icon"><Ic e="🌾" /></div>
                <div className="li-body"><div className="li-title">{parcelaSel?.nombre}</div><div className="li-sub">{form.tipo} · {form.fecha || today()}</div></div>
                <div className="li-right"><div className="li-val">${calcMO().toLocaleString("es-MX")}</div></div>
              </div>
            </div>
            <div className="form-group">
              <label className="form-label">Observaciones (opcional)</label>
              <textarea className="inp" rows={2} value={form.observaciones} onChange={e => setForm(f => ({ ...f, observaciones: e.target.value }))} placeholder="Notas sobre el trabajo..." />
            </div>
            <div className="card mb-3">
              <div className="text-xs text-muted mb-2 font-bold">+ INSUMOS USADOS (opcional)</div>
              <div style={{ display: "flex", gap: 8, marginBottom: 8 }}>
                <select className="inp" style={{ flex: 2 }} value={insTmp.id} onChange={e => setInsTmp(f => ({ ...f, id: e.target.value }))}>
                  <option value="">— Insumo —</option>
                  {data.inventario.filter(i => i.existencia > 0).map(i => <option key={i.id} value={i.id}>{i.emoji} {i.nombre} ({i.existencia} {i.unidad})</option>)}
                </select>
                <input type="number" className="inp" style={{ flex: 1 }} placeholder="Cant." value={insTmp.cantidad} onChange={e => setInsTmp(f => ({ ...f, cantidad: e.target.value }))} />
                <button className="btn btn-accent btn-sm" onClick={() => {
                  if (!insTmp.id || !insTmp.cantidad) return;
                  const inv = data.inventario.find(i => i.id === insTmp.id);
                  if (!inv) return;
                  const cant = parseFloat(insTmp.cantidad);
                  setForm(f => ({ ...f, insumos: [...f.insumos, { id: inv.id, nombre: inv.nombre, cantidad: cant, unidad: inv.unidad, emoji: inv.emoji, costo: cant * inv.costo_unit }] }));
                  setInsTmp({ id: "", cantidad: "" });
                }}>+</button>
              </div>
              {form.insumos.map((i, idx) => (
                <div key={idx} className="ins-chip">
                  <span style={{ fontSize: 18 }}><Ic e={i.emoji} /></span>
                  <div className="ic-body"><div className="ic-name">{i.nombre}</div><div className="ic-qty">{i.cantidad} {i.unidad}</div></div>
                  <button className="ic-del" onClick={() => setForm(f => ({ ...f, insumos: f.insumos.filter((_, j) => j !== idx) }))}>✕</button>
                </div>
              ))}
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <button className="btn btn-outline" onClick={() => setPaso(3)}>‹ Atrás</button>
              <button className="btn btn-accent" style={{ flex: 1 }} onClick={enviar}>✓ Enviar registro</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

/* ════════════ EXTERNO — HISTORIAL DE JORNADAS ════════════ */
function ExternoHistorial({ data, session, onLogout }) {
  const misActs = (data.actividades || [])
    .filter(a => a.registradoPor?.tipo === "externo" && a.registradoPor?.id === session.id)
    .sort((a, b) => b.fecha.localeCompare(a.fecha));
  const aprobadas = misActs.filter(a => !a.estado || a.estado === "aprobado");
  const totalMO = aprobadas.reduce((s, a) => s + (a.costoMO || 0), 0);
  const diasTrab = new Set(aprobadas.map(a => a.fecha)).size;
  const pendientes = misActs.filter(a => a.estado === "pendiente_aprobacion").length;

  const estadoBadge = est => {
    if (!est || est === "aprobado") return <span style={{ fontSize: 11, background: "rgba(100,200,80,.15)", color: "var(--safe)", borderRadius: 6, padding: "2px 6px" }}><Ic e="✅" /> Aprobado</span>;
    if (est === "pendiente_aprobacion") return <span style={{ fontSize: 11, background: "rgba(255,180,0,.15)", color: "var(--gold)", borderRadius: 6, padding: "2px 6px" }}><Ic e="🟡" /> Pendiente</span>;
    if (est === "rechazado") return <span style={{ fontSize: 11, background: "rgba(220,50,50,.12)", color: "var(--red)", borderRadius: 6, padding: "2px 6px" }}><Ic e="❌" /> Rechazado</span>;
    return null;
  };

  return (
    <div>
      <div className="top-bar">
        <h2>Mis Días</h2>
        <button className="btn btn-outline btn-sm" onClick={onLogout}>Salir</button>
      </div>
      <div className="section-pad">
        {pendientes > 0 && (
          <div className="alert alert-gold" style={{ marginBottom: 12 }}>
            <span className="alert-icon"><Ic e="🟡" /></span>
            <div className="alert-body"><div className="alert-title">{pendientes} registro(s) pendiente(s) de aprobación</div><div className="alert-desc">El encargado o administrador debe aprobarlos para que cuenten en tu pago.</div></div>
          </div>
        )}
        <div className="stats-row" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 16 }}>
          <div className="stat-card">
            <div className="stat-val">{diasTrab}</div>
            <div className="stat-label">Días aprobados</div>
          </div>
          <div className="stat-card">
            <div className="stat-val" style={{ color: "var(--accent)", fontSize: 18 }}>${totalMO.toLocaleString("es-MX")}</div>
            <div className="stat-label">Total aprobado</div>
          </div>
        </div>
        {misActs.length === 0
          ? <div className="text-center text-muted" style={{ padding: 40 }}>Aún no tienes jornadas registradas.</div>
          : misActs.map(a => {
            const p = data.parcelas.find(x => x.id === a.parcelaId);
            return (
              <div key={a.id} className="list-item">
                <div className="li-icon" style={{ fontSize: 22 }}><Ic e="🧑‍🌾" /></div>
                <div className="li-body">
                  <div className="li-title">{a.tipo} {estadoBadge(a.estado)}</div>
                  <div className="li-sub">{p?.nombre || "Parcela"} · {a.fecha}</div>
                  {a.observaciones ? <div className="li-sub text-muted" style={{ fontStyle: "italic" }}>{a.observaciones}</div> : null}
                </div>
                <div className="li-right">
                  <div className="li-val" style={{ color: a.estado === "rechazado" ? "var(--muted)" : undefined }}>${(a.costoMO || 0).toLocaleString("es-MX")}</div>
                  <div className="li-val-sub">{nombreDeModalidad(a.modalidadPago)}</div>
                </div>
              </div>
            );
          })}
      </div>
    </div>
  );
}

/* ════════════ TRABAJADOR/CUADRILLA — REGISTRAR COMPRAS ════════════ */
function TrabCompras({ data, add, setInv, session, online, onLogout }) {
  const [paso, setPaso] = useState(1);
  const FORM0 = { descripcion: "", proveedor: "", monto: 0, fecha: today(), ticket: null, items: [], afectaInventario: false };
  const [form, setForm] = useState(FORM0);
  const [itemTmp, setItemTmp] = useState({ nombre: "", cantidad: "", insumoId: "" });
  const [enviado, setEnviado] = useState(false);
  const fileRef = useRef(null);

  const misCompras = (data.compras || []).filter(c => c.trabajadorId === session.id).sort((a, b) => b.fecha.localeCompare(a.fecha));

  const handleTicket = e => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => setForm(f => ({ ...f, ticket: ev.target.result }));
    reader.readAsDataURL(file);
  };

  const agregarItem = () => {
    if (!itemTmp.nombre || !itemTmp.cantidad) return;
    const inv = data.inventario.find(i => i.id === itemTmp.insumoId);
    setForm(f => ({ ...f, items: [...f.items, { nombre: itemTmp.nombre, cantidad: parseFloat(itemTmp.cantidad) || 0, insumoId: itemTmp.insumoId || null, emoji: inv?.emoji || "📦", unidad: inv?.unidad || "pza" }] }));
    setItemTmp({ nombre: "", cantidad: "", insumoId: "" });
  };

  const enviando = useRef(false); // un doble toque no manda la compra dos veces (un gasto repetido se descubre tarde)
  const enviar = () => {
    if (!form.descripcion || !form.monto) { avisar("Falta descripción o monto"); return; }
    if (enviando.current) return; enviando.current = true;
    add("compras", {
      id: `co${unico()}`, fecha: form.fecha, trabajadorId: session.id, tipoTrab: session.role,
      descripcion: form.descripcion, proveedor: form.proveedor, monto: parseFloat(form.monto) || 0,
      estado: "pendiente", ticket: form.ticket, afectaInventario: form.afectaInventario, items: form.items,
    });
    setEnviado(true);
    setTimeout(() => { setEnviado(false); setPaso(1); setForm(FORM0); enviando.current = false; }, 2800);
  };

  if (enviado) return (
    <div className="success-screen">
      <div className="success-circle"><Ic e="🧾" /></div>
      <div className="success-title">Compra enviada</div>
      <div className="success-sub">{!online ? "Guardada sin conexión" : "El administrador la revisará"}</div>
    </div>
  );

  return (
    <div>
      <div className="top-bar">
        <h2>Compras</h2>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          {!online && <span style={{ fontSize: 11, color: "var(--red)", fontWeight: 700 }}><Ic e="📵" /></span>}
          <button className="btn btn-outline btn-sm" onClick={onLogout}>Salir</button>
        </div>
      </div>
      <div className="reg-step">
        <div className="step-indicator">{[1, 2, 3].map(i => <div key={i} className={`step-dot${i <= paso ? " done" : ""}`} />)}</div>

        {paso === 1 && (
          <>
            <div className="big-question">¿Qué compraste?</div>
            <div className="big-sub">Registra una compra hecha a nombre del rancho</div>
            <div className="form-group"><label className="form-label">Descripción de la compra</label><input className="inp" placeholder="Ej: Refacciones para el tractor" value={form.descripcion} onChange={e => setForm(f => ({ ...f, descripcion: e.target.value }))} /></div>
            <div className="form-group"><label className="form-label">¿Dónde la compraste?</label><input className="inp" placeholder="Nombre de la tienda o proveedor" value={form.proveedor} onChange={e => setForm(f => ({ ...f, proveedor: e.target.value }))} /></div>
            <div className="form-group"><label className="form-label">Monto total pagado ($)</label><input type="number" className="inp" placeholder="0" value={form.monto || ""} onChange={e => setForm(f => ({ ...f, monto: e.target.value }))} /></div>
            <div className="form-group"><label className="form-label">Fecha</label><input type="date" className="inp" value={form.fecha} onChange={e => setForm(f => ({ ...f, fecha: e.target.value }))} max={today()} /></div>
            <button className="btn btn-accent" onClick={() => { if (!form.descripcion || !form.monto) { avisar("Falta descripción o monto"); return; } setPaso(2); }}>Continuar →</button>
          </>
        )}

        {paso === 2 && (
          <>
            <div className="big-question">¿Qué artículos?</div>
            <div className="big-sub">Anota lo que compraste (opcional, ayuda al inventario)</div>
            <div className="form-group">
              <label className="form-label">Artículo</label>
              <input className="inp mb-2" placeholder="Nombre del artículo" value={itemTmp.nombre} onChange={e => setItemTmp(x => ({ ...x, nombre: e.target.value }))} />
              <label className="form-label">¿Es un insumo del inventario?</label>
              <select className="inp mb-2" value={itemTmp.insumoId} onChange={e => { const inv = data.inventario.find(i => i.id === e.target.value); setItemTmp(x => ({ ...x, insumoId: e.target.value, nombre: x.nombre || inv?.nombre || "" })); }}>
                <option value="">No es del inventario</option>
                {data.inventario.map(i => <option key={i.id} value={i.id}>{i.emoji} {i.nombre}</option>)}
              </select>
              <div className="inp-row">
                <input type="number" className="inp" placeholder="Cantidad" value={itemTmp.cantidad} onChange={e => setItemTmp(x => ({ ...x, cantidad: e.target.value }))} />
                <button className="btn btn-accent btn-sm" style={{ flex: "0 0 auto" }} onClick={agregarItem}>+ Agregar</button>
              </div>
            </div>
            {form.items.map((it, idx) => (
              <div key={idx} className="ins-chip">
                <span><Ic e={it.emoji} /></span>
                <div className="ic-body"><div className="ic-name">{it.nombre}</div><div className="ic-qty">{it.cantidad} {it.unidad}{it.insumoId ? " · va al inventario" : ""}</div></div>
                <button className="ic-del" onClick={() => setForm(f => ({ ...f, items: f.items.filter((_, j) => j !== idx) }))}>✕</button>
              </div>
            ))}
            {form.items.some(it => it.insumoId) && (
              <div className="card" style={{ background: "rgba(228,178,63,.04)", border: "1px solid rgba(228,178,63,.15)", marginTop: 10 }}>
                <label style={{ display: "flex", alignItems: "center", gap: 10, cursor: "pointer" }}>
                  <input type="checkbox" checked={form.afectaInventario} onChange={e => setForm(f => ({ ...f, afectaInventario: e.target.checked }))} style={{ width: 20, height: 20 }} />
                  <span className="text-sm">Sumar estos insumos al inventario cuando el admin apruebe la compra</span>
                </label>
              </div>
            )}
            <div className="gap-row mt-3">
              <button className="btn btn-outline" style={{ flex: "0 0 auto", width: "auto", padding: "14px 20px" }} onClick={() => setPaso(1)}>‹</button>
              <button className="btn btn-accent" onClick={() => setPaso(3)}>Continuar →</button>
            </div>
          </>
        )}

        {paso === 3 && (
          <>
            <div className="big-question">Comprobante</div>
            <div className="big-sub">Toma foto del ticket o factura</div>
            <input ref={fileRef} type="file" accept="image/*" capture="environment" style={{ display: "none" }} onChange={handleTicket} />
            {form.ticket
              ? <Foto src={form.ticket} alt="ticket" className="parcela-foto" />
              : <div className="foto-ph" onClick={() => fileRef.current?.click()}>
                  <span style={{ fontSize: 36 }}><Ic e="📷" /></span>
                  <span className="text-muted text-sm">Toca para tomar foto del ticket</span>
                </div>}
            <button className="btn btn-outline mb-3" onClick={() => fileRef.current?.click()}><Ic e="📷" /> {form.ticket ? "Cambiar foto" : "Tomar foto del comprobante"}</button>
            <div className="confirm-card">
              {[
                ["Compra", form.descripcion],
                ["Proveedor", form.proveedor || "—"],
                ["Monto", fmt(parseFloat(form.monto) || 0)],
                ["Fecha", form.fecha],
                form.items.length > 0 && ["Artículos", form.items.map(i => `${i.nombre} (${i.cantidad})`).join(", ")],
                ["Comprobante", form.ticket ? "Adjuntado" : "Sin comprobante"],
              ].filter(Boolean).map(([l, v]) => (
                <div key={l} className="confirm-row"><span className="cr-label">{l}</span><span className="cr-val">{v}</span></div>
              ))}
            </div>
            {!online && <div className="alert alert-gold mb-3"><span className="alert-icon"><Ic e="📵" /></span><div className="alert-body"><div className="alert-title">Sin conexión</div><div className="alert-desc">Se guardará y enviará al recuperar internet</div></div></div>}
            <div className="gap-row">
              <button className="btn btn-outline" style={{ flex: "0 0 auto", width: "auto", padding: "14px 20px" }} onClick={() => setPaso(2)}>‹</button>
              <button className="btn btn-accent" onClick={enviar}>✓ Enviar compra</button>
            </div>
          </>
        )}

        {paso === 1 && misCompras.length > 0 && (
          <>
            <div className="divider" />
            <div className="card-title">Mis compras registradas</div>
            {misCompras.map(c => (
              <div key={c.id} className="list-item">
                <div className="li-icon"><Ic e="🧾" /></div>
                <div className="li-body">
                  <div className="li-title">{c.descripcion}</div>
                  <div className="li-sub">{c.fecha} · {fmt(c.monto)}</div>
                </div>
                <div className="li-right">
                  <span className={`badge badge-${c.estado === "aprobada" ? "green" : c.estado === "rechazada" ? "red" : "gold"}`}>
                    {c.estado === "aprobada" ? "✓ Aprobada" : c.estado === "rechazada" ? "✕ Rechazada" : "Pendiente"}
                  </span>
                </div>
              </div>
            ))}
          </>
        )}
      </div>
    </div>
  );
}

/* ════════════ ENCARGADO — INICIO ════════════ */
function EncargadoHome({ data, session, onNav, onLogout, online }) {
  const tareasActivas = (data.tareas || []).filter(t => t.estado === "pendiente").length;
  const prestamosActivos = vivos(data.prestamos).filter(p => p.estado === "activo");
  const saldoPrestamos = prestamosActivos.reduce((s, p) => s + (p.monto - (p.abonado || 0)), 0);
  const caja = vivos(data.cajachica).reduce((s, c) => s + (c.tipo === "entrada" ? c.monto : -c.monto), 0);
  const misGastos = vivos(data.cajachica).filter(c => c.tipo === "salida").reduce((s, c) => s + c.monto, 0);
  // Resumen del día
  const hoy = today();
  const tareasHoy = (data.tareas || []).filter(t => t.estado === "pendiente");
  const tareasUrgentes = tareasHoy.filter(t => t.prioridad === "alta");
  const asistenciaHoy = (data.asistencia || []).filter(a => a.fecha === hoy);
  const presentesHoy = asistenciaHoy.filter(a => a.presente).length;
  const actividadesHoy = (data.actividades || []).filter(a => a.fecha === hoy).length;

  return (
    <div>
      <div className="top-bar">
        <img src={LOGO_AGROSELECTOS} alt="" style={{ width: 34, height: 34, borderRadius: 8, flexShrink: 0 }} />
        <h2 style={{ flex: 1 }}>Encargado</h2>
        <button className="btn btn-outline btn-sm" onClick={onLogout}>Salir</button>
      </div>
      <div className="section-pad">
        <div className="card" style={{ background: "rgba(228,178,63,.06)", border: "1px solid rgba(228,178,63,.2)" }}>
          <div className="font-syne font-bold" style={{ fontSize: 17 }}>Hola, {session.nombre.split(" ")[0]}</div>
          <div className="text-sm text-muted mt-2">Panel del encargado de campo</div>
        </div>

        {/* Resumen del día */}
        <div className="card">
          <div className="card-title">Tu día de hoy</div>
          <div className="stat-row" style={{ marginBottom: 10 }}>
            <div className="stat-card"><div className="stat-label">Presentes hoy</div><div className="stat-val" style={{ fontSize: 20 }}>{presentesHoy}</div></div>
            <div className="stat-card"><div className="stat-label">Registros hoy</div><div className="stat-val" style={{ fontSize: 20 }}>{actividadesHoy}</div></div>
          </div>
          {tareasUrgentes.length > 0 && (
            <div className="alert alert-red" style={{ marginBottom: 8 }}>
              <span className="alert-icon"><Ic e="🚨" /></span>
              <div className="alert-body"><div className="alert-title">{tareasUrgentes.length} tarea(s) urgente(s)</div><div className="alert-desc">{tareasUrgentes[0].titulo}</div></div>
            </div>
          )}
          {asistenciaHoy.length === 0 && (
            <div className="alert alert-gold" style={{ marginBottom: 0 }}>
              <span className="alert-icon"><Ic e="📅" /></span>
              <div className="alert-body"><div className="alert-desc">Aún no has pasado lista hoy</div></div>
            </div>
          )}
          {asistenciaHoy.length > 0 && tareasUrgentes.length === 0 && (
            <div className="text-sm text-muted">{tareasActivas} tarea(s) pendiente(s) en total</div>
          )}
        </div>

        <div className="stat-row">
          <div className="stat-card wide" style={{ cursor: "pointer" }} onClick={() => onNav("caja")}>
            <div className="stat-label">Caja chica disponible</div>
            <div className="stat-val" style={{ fontSize: 26, color: caja >= 0 ? "var(--safe)" : "var(--red)" }}>{fmt(caja)}</div>
            <div className="stat-sub">Gastos registrados: {fmt(misGastos)}</div>
          </div>
        </div>
        <div className="stat-row">
          <div className="stat-card"><div className="stat-label">Tareas activas</div><div className="stat-val" style={{ fontSize: 20 }}>{tareasActivas}</div></div>
          <div className="stat-card"><div className="stat-label">Préstamos por cobrar</div><div className="stat-val" style={{ fontSize: 16, color: "var(--gold)" }}>{fmt(saldoPrestamos)}</div></div>
        </div>
        <ClimaDelInicio data={data} />
        <AccesosInicio />
        <div className="card">
          <div className="card-title">Actividad reciente del equipo</div>
          {[...(data.actividades || [])].sort((a, b) => b.fecha.localeCompare(a.fecha)).slice(0, 4).map(a => {
            const p = data.parcelas.find(x => x.id === a.parcelaId);
            const quien = nombreEjecutorAct(data, a.registradoPor)?.split(" ")[0];
            return (
              <div key={a.id} className="list-item">
                <div className="li-icon"><Ic e={p?.foto ? <Foto src={p.foto} alt="" /> : p?.emoji || "🌿"} /></div>
                <div className="li-body"><div className="li-title">{a.tipo}</div><div className="li-sub">{p?.nombre} · {quien || "—"} · {a.fecha}</div></div>
              </div>
            );
          })}
          {(data.actividades || []).length === 0 && <div className="text-muted text-sm">Sin actividades aún</div>}
        </div>
        <AprobacionExternosBanner data={data} onNav={onNav} />
      </div>
    </div>
  );
}

/* ════════════ PERFIL AGRÓNOMO ════════════ */
function AgronomoHome({ data, session, onNav, onLogout, online, add, upd }) {
  const apls = (data.aplicaciones || []).filter(a => a.registradoPor === session.id);
  const esteMes = apls.filter(a => a.fecha.slice(0, 7) === today().slice(0, 7));
  const parcelasActivas = data.parcelas.filter(p => p && p.activo !== false).length;
  const tareasMias = (data.tareas || []).filter(t => t.asignadoPor === session.id && t.estado === "pendiente");

  return (
    <div>
      <div className="top-bar">
        <img src={LOGO_AGROSELECTOS} alt="" style={{ width: 34, height: 34, borderRadius: 8, flexShrink: 0 }} />
        <h2 style={{ flex: 1 }}>Hola, {session.nombre.split(" ")[0]}</h2>
        <button className="btn btn-outline btn-sm" onClick={onLogout}>Salir</button>
      </div>
      <div className="section-pad">
        {/* Lo que el sistema no sabe y él sí (qué hay sembrado, cuánto mide, la etiqueta): se le pregunta aquí, una a la vez. */}
        {add && upd && <TePregunta data={data} add={add} upd={upd} session={session} />}
        <div className="stat-row">
          <div className="stat-card"><div className="stat-label">Aplicaciones del mes</div><div className="stat-val">{esteMes.length}</div></div>
          <div className="stat-card"><div className="stat-label">Parcelas en campo</div><div className="stat-val">{parcelasActivas}</div></div>
        </div>

        <ClimaDelInicio data={data} upd={upd} />
        <AccesosInicio />

        <div className="card">
          <div className="card-title">Últimas aplicaciones</div>
          {apls.length === 0 && <div className="text-muted text-sm">Aún no has registrado aplicaciones</div>}
          {[...apls].sort((a, b) => b.fecha.localeCompare(a.fecha)).slice(0, 5).map(a => {
            const p = data.parcelas.find(x => x.id === a.parcelaId);
            return (
              <div key={a.id} className="list-item">
                <div className="li-icon"><Ic e="🧪" /></div>
                <div className="li-body"><div className="li-title">{a.tipo} · {p?.nombre || "—"}</div><div className="li-sub">{a.fecha} · {(a.productos || []).length} producto(s)</div></div>
              </div>
            );
          })}
        </div>

        {tareasMias.length > 0 && (
          <div className="card">
            <div className="card-title">Indicaciones que diste ({tareasMias.length})</div>
            {tareasMias.slice(0, 4).map(t => (
              <div key={t.id} className="list-item">
                <div className="li-icon"><Ic e="📋" /></div>
                <div className="li-body"><div className="li-title">{t.titulo}</div><div className="li-sub">{t.fecha}</div></div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/* ──── Agrónomo: compras de insumos y órdenes de compra ──── */
function AgronomoCompras({ data, add, upd, del, setInv, session, onClose }) {
  const [compraForm, setCompraForm] = useState({ insumoId: "", nuevoNombre: "", cat: "nutricion", unidad: "kg", cantidad: "", costoTotal: "", proveedor: "", fecha: today() });
  // Lo que falta y lo que quedó guardado se dicen en la pantalla (antes eran ventanas del navegador).
  const [falta, setFalta] = useState("");
  const [listo, setListo] = useState("");

  // Registrar una compra: entra al inventario y genera un egreso
  const registrarCompra = () => {
    const cant = parseFloat(compraForm.cantidad) || 0;
    const costo = parseFloat(compraForm.costoTotal) || 0;
    setListo("");
    if (!compraForm.insumoId) { setFalta("Elige el insumo, o «Insumo nuevo» si no está en la lista."); return; }
    if (cant <= 0 || costo <= 0) { setFalta("Falta la cantidad o el costo total de la compra."); return; }
    let insumoId = compraForm.insumoId;
    let nombreInsumo = "", unidad = compraForm.unidad;
    if (insumoId === "__nuevo__") {
      if (!compraForm.nuevoNombre.trim()) { setFalta("Escribe el nombre del insumo nuevo."); return; }
      { const rv = revisarArticulo({ nombre: compraForm.nuevoNombre, unidad: compraForm.unidad }, data.inventario); if (!rv.ok) { setFalta(rv.dice); return; } }
      const nuevo = add("inventario", {
        nombre: compraForm.nuevoNombre, cat: compraForm.cat, unidad: compraForm.unidad,
        existencia: cant, costo_unit: costo / cant, minimo: 0, emoji: "🧪",
      });
      insumoId = nuevo.id; nombreInsumo = compraForm.nuevoNombre;
    } else {
      const inv = data.inventario.find(i => i.id === insumoId);
      if (!inv) { setFalta("Elige el insumo, o «Insumo nuevo» si no está en la lista."); return; }
      nombreInsumo = inv.nombre; unidad = inv.unidad || "";
      // La compra entra como movimiento, con su cantidad y su precio. El promedio se calcula de ahí.
      setInv(inv.id, cant, null, { fecha: compraForm.fecha || today(), concepto: "Compra", costoUnit: cant > 0 ? costo / cant : null });
    }
    // Egreso en finanzas
    add("egresos", {
      fecha: compraForm.fecha, concepto: `Compra de insumo: ${nombreInsumo}`,
      categoria: "insumos", destinoInsumo: "inventario", monto: costo, proveedor: compraForm.proveedor,
      registradoPor: { rol: session.role, id: session.id, nombre: session.nombre },   // quien de verdad la registró (decía siempre «agrónomo»)
    });
    // Registro de entrada de inventario.
    // `yaEsEgreso` es lo que evita que la compra cuente DOS veces: aqui arriba
    // ya se escribio el egreso con este mismo importe, y los totales sumaban
    // los dos renglones. Cada saco costaba el doble en el reporte.
    add("entradas_inv", {
      fecha: compraForm.fecha, insumoId, cantidad: cant, costo_total: costo,
      proveedor: compraForm.proveedor, factura: "", yaEsEgreso: true,
    });
    setCompraForm({ insumoId: "", nuevoNombre: "", cat: "nutricion", unidad: "kg", cantidad: "", costoTotal: "", proveedor: "", fecha: today() });
    setFalta(""); setListo(`Compra registrada: ${fmtN(cant)} ${unidad} de ${nombreInsumo} por ${fmt(costo)}. Entró al inventario; su costo contará cuando se use.`);
  };
  // El mismo importe ya capturado en esos días por otro lado (un gasto, una compra del personal, una entrada): se avisa.
  const repetida = posibleDuplicado({ fecha: compraForm.fecha, monto: compraForm.costoTotal }, { compras: data.compras || [], egresos: data.egresos || [], entradas_inv: data.entradas_inv || [] });

  return (
    <div>
      <div className="top-bar">
        <button className="btn-ghost" onClick={onClose}>‹</button>
        <h2>Registrar compra de insumo</h2>
      </div>
      <div className="section-pad">
        {listo && <div className="card" role="status" style={{ borderColor: "var(--green)" }}><div className="text-sm">{listo}</div></div>}
        <div className="card ab captura">
          <div className="card-title">Compra ya realizada</div>
          <div className="text-xs text-muted mb-3">Registra aquí un insumo que YA compraste. Entra al inventario; el dinero sale hoy en el flujo, y su costo llega a los resultados cuando se usa. Si lo que quieres es <b>pedir</b> una compra para que la cotice finanzas, usa "Solicitar compra".</div>
          <div className="form-group"><label className="form-label">Insumo</label>
            <select className="inp" value={compraForm.insumoId} onChange={e => setCompraForm(f => ({ ...f, insumoId: e.target.value }))}>
              <option value="">Seleccionar...</option>
              {data.inventario.map(i => <option key={i.id} value={i.id}>{i.emoji} {i.nombre} ({fmtN(i.existencia)} {i.unidad})</option>)}
              <option value="__nuevo__">Insumo nuevo (no está en la lista)</option>
            </select>
          </div>
          {compraForm.insumoId === "__nuevo__" && (
            <>
              <div className="form-group"><label className="form-label">Nombre del nuevo insumo</label><input className="inp" value={compraForm.nuevoNombre} onChange={e => setCompraForm(f => ({ ...f, nuevoNombre: e.target.value }))} /></div>
              <div className="inp-row">
                <div className="form-group" style={{ flex: 1 }}><label className="form-label">Categoría</label>
                  <select className="inp" value={compraForm.cat} onChange={e => setCompraForm(f => ({ ...f, cat: e.target.value }))}>
                    {["nutricion", "semilla", "agroquimico", "combustible", "herramienta", "otro"].map(c => <option key={c} value={c}>{({nutricion:"Nutrición / Bioestimulación",semilla:"Semilla",agroquimico:"Agroquímico",combustible:"Combustible",herramienta:"Herramienta",otro:"Otro"})[c]}</option>)}
                  </select>
                </div>
                <div className="form-group" style={{ flex: 1 }}><label className="form-label">Unidad</label>
                  <select className="inp" value={compraForm.unidad} onChange={e => setCompraForm(f => ({ ...f, unidad: e.target.value }))}>
                    {["kg", "L", "ton", "saco", "pieza", "caja"].map(u => <option key={u}>{u}</option>)}
                  </select>
                </div>
              </div>
            </>
          )}
          <div className="inp-row">
            <div className="form-group" style={{ flex: 1 }}><label className="form-label">Cantidad</label><input type="number" className="inp" value={compraForm.cantidad} onChange={e => setCompraForm(f => ({ ...f, cantidad: e.target.value }))} /></div>
            <div className="form-group" style={{ flex: 1 }}><label className="form-label">Costo total ($)</label><input type="number" className="inp" value={compraForm.costoTotal} onChange={e => setCompraForm(f => ({ ...f, costoTotal: e.target.value }))} /></div>
          </div>
          <div className="form-group"><label className="form-label">Proveedor</label><input className="inp" value={compraForm.proveedor} onChange={e => setCompraForm(f => ({ ...f, proveedor: e.target.value }))} /></div>
          <div className="form-group"><label className="form-label">Fecha</label><input type="date" className="inp" value={compraForm.fecha} onChange={e => setCompraForm(f => ({ ...f, fecha: e.target.value }))} max={today()} /></div>
          {repetida.length > 0 && <div className="text-xs" style={{ color: "var(--gold)", marginBottom: 8 }}>Ojo: ya hay algo capturado por ese mismo importe en esos días ({repetida.slice(0, 3).map(x => `${x.donde} del ${x.fecha}${x.que ? `: ${x.que}` : ""}`).join("; ")}). Si es lo mismo, no lo registres otra vez: se contaría dos veces.</div>}
          <div className="captura-pie">{falta && <div className="text-sm" role="alert" style={{ color: "var(--red)", marginBottom: 8 }}>{falta}</div>}
            <button className="btn btn-accent" onClick={registrarCompra}>Registrar compra</button></div>
        </div>
      </div>
    </div>
  );
}

/* ════════════ PERFIL DIRECCIÓN / DUEÑO (solo lectura) ════════════ */
// HOY EN EL RANCHO, de un vistazo (Dirección). Sólo junta lo ya registrado hoy; lo que no hay se dice, no se pone en cero.
function HoyEnElRancho({ data }) {
  const h = hoyEnElRancho({ eventos: data.eventos, trabajadores: data.trabajadores, encargados: data.encargados, actividades: data.actividadesContables || data.actividades, parcelas: data.parcelas, egresos: data.egresos, ingresos: data.ingresos, incidencias: data.incidencias, aplicaciones: data.aplicaciones, hoy: today(), ahora: new Date().toISOString() });
  const renglon = (titulo, dice, sub) => (<div className="hoy-fila"><div className="hoy-t">{titulo}</div><div className="hoy-d">{dice}{sub && <div className="text-xs text-muted">{sub}</div>}</div></div>);
  const g = h.gente;
  return (
    <div className="card ancha" aria-label="Hoy en el rancho">
      <div className="card-title">Hoy en el rancho</div>
      <div className="text-xs text-muted mb-3">{fechaLarga(new Date())} · lo que se ha registrado hasta ahora. Lo que no aparece aquí no es que no pasó: es que nadie lo ha registrado.</div>
      {renglon("Gente", g.checaron ? `${g.checaron} checaron entrada · ${g.adentro} siguen adentro` : "Nadie ha checado entrada hoy",
        [g.sinChecarConActividad ? `${g.sinChecarConActividad} con trabajo registrado sin checar` : "", g.porRevisar ? `${g.porRevisar} con marcas por revisar` : "", g.sinRegistro ? `${g.sinRegistro} sin registro de entrada (no se sabe si vinieron)` : ""].filter(Boolean).join(" · "))}
      {renglon("Trabajo", h.trabajos.length ? `${h.trabajos.length} ${h.trabajos.length === 1 ? "frente" : "frentes"} de trabajo` : "No hay trabajo registrado hoy",
        h.trabajos.slice(0, 6).map(t => `${t.actividad} en ${t.parcela}${t.personas ? ` (${t.personas})` : ""}`).join(" · ") + (h.trabajos.length > 6 ? ` · y ${h.trabajos.length - 6} más` : ""))}
      {renglon("Gastos capturados", h.gastos.cuantos ? `${fmt(h.gastos.total)} en ${h.gastos.cuantos}` : "Ninguno capturado hoy", h.gastos.lista.slice(0, 3).map(x => `${x.concepto || "sin concepto"} ${fmt(x.monto)}`).join(" · "))}
      {renglon("Ventas e ingresos", h.ventas.cuantos ? `${fmt(h.ventas.total)} en ${h.ventas.cuantos}` : "Ninguno capturado hoy", h.ventas.lista.slice(0, 3).map(x => `${x.concepto || "sin concepto"} ${fmt(x.monto)}`).join(" · "))}
      {(() => { const sal = salidasDe(data.eventos || []).filter(x => x.fecha === today()); return sal.length > 0 && renglon("Salió por báscula", `${fmtN(sal.reduce((k, x) => k + (x.neto || 0), 0))} kg en ${sal.length} ${sal.length === 1 ? "salida" : "salidas"}`, sal.map(x => `${x.cultivo}${x.cliente ? ` a ${x.cliente}` : ""}${x.categorias.length ? `: ${x.categorias.map(c => c.categoria).join(", ")}` : ""}`).join(" · ")); })()}
      {h.aplicaciones.length > 0 && renglon("Aplicaciones", `${h.aplicaciones.length} hoy`, h.aplicaciones.map(a => `${a.parcela}${a.productos.length ? `: ${a.productos.join(", ")}` : ""}`).join(" · "))}
      {renglon("Incidencias", h.incidencias.pendientes.length ? `${h.incidencias.pendientes.length} sin atender` : "Ninguna sin atender", h.incidencias.pendientes.slice(0, 3).map(i => `${i.dice}${i.quien ? ` (${i.quien})` : ""}`).join(" · "))}
    </div>
  );
}

function DuenoHome({ data, session, onNav, onLogout }) {
  const siembrasActivas = (data.siembras || []).filter(s => s.estado === "activa").length;
  const cultivosActivos = (data.siembras || []).filter(s => s.estado === "activa");
  const enviosBodega = (data.envios_bodega || []).reduce((s, e) => s + (e.costoTotal || 0), 0);
  // Comercialización: lo que hay en bodega y lo que está en la calle por cobrar
  const cajasBodega = (data.terminados || []).reduce((s, t) => s + (t.cajas || 0), 0);
  const kgBodega = (data.terminados || []).reduce((s, t) => s + (t.kg || 0), 0);
  const embPend = (data.embarques || []).filter(e => e.tipo === "cliente" && e.estadoCobro === "pendiente");
  const kgPendientes = embPend.reduce((s, e) => s + (e.totalNeto || 0), 0);
  const cobradoParcial = embPend.reduce((s, e) => s + (e.montoCobrado || 0), 0);

  return (
    <div>
      <div className="top-bar">
        <img src={LOGO_AGROSELECTOS} alt="" style={{ width: 34, height: 34, borderRadius: 8, flexShrink: 0 }} />
        <h2 style={{ flex: 1 }}>Dirección</h2>
        <button className="btn btn-outline btn-sm" onClick={onLogout}>Salir</button>
      </div>
      <div className="section-pad">
        <div className="card" style={{ background: "rgba(228,178,63,.06)", border: "1px solid rgba(228,178,63,.2)" }}>
          <div className="font-syne font-bold" style={{ fontSize: 17 }}>Hola, {session.nombre}</div>
          <div className="text-sm text-muted mt-2">Vista de dirección — solo lectura. Aquí ves los resultados de todo Agroselectos para tomar decisiones.</div>
        </div>

        <HoyEnElRancho data={data} />

        <ResultadoDelAnio data={data} />

        <div className="stat-row">
          <div className="stat-card"><div className="stat-label">Cultivos activos</div><div className="stat-val" style={{ fontSize: 22 }}>{siembrasActivas}</div></div>
          <div className="stat-card"><div className="stat-label">Enviado a bodega</div><div className="stat-val" style={{ fontSize: 16 }}>{fmt(enviosBodega)}</div></div>
        </div>

        {(cajasBodega > 0 || embPend.length > 0) && (
          <div className="card">
            <div className="card-title">Comercialización</div>
            <div className="flex-b" style={{ marginBottom: 6 }}>
              <span className="text-sm text-muted">Ajo terminado en bodega</span>
              <span className="font-bold">{fmtN(cajasBodega)} cajas{kgBodega > 0 ? ` · ${fmtN(kgBodega)} kg` : ""}</span>
            </div>
            <div className="flex-b" style={{ marginBottom: 6 }}>
              <span className="text-sm text-muted">Embarques por cobrar</span>
              <span className="font-bold" style={{ color: embPend.length > 0 ? "var(--gold)" : "var(--text)" }}>{embPend.length} · {fmtN(kgPendientes)} kg</span>
            </div>
            {cobradoParcial > 0 && (
              <div className="flex-b">
                <span className="text-sm text-muted">Cobrado en parciales (de pendientes)</span>
                <span className="font-bold">{fmt(cobradoParcial)}</span>
              </div>
            )}
          </div>
        )}

        <ClimaDelInicio data={data} />
        <AccesosInicio />

        <div className="card">
          <div className="card-title">Cultivos en curso</div>
          {cultivosActivos.length === 0 && <div className="text-muted text-sm">Sin cultivos activos</div>}
          {cultivosActivos.map(s => {
            const p = data.parcelas.find(x => x.id === s.parcelaId);
            const rep = reporteSiembra(data, s.id) || { total: 0 };
            return (
              <div key={s.id} className="list-item">
                <div className="li-icon"><Ic e={p?.emoji || "🌱"} /></div>
                <div className="li-body"><div className="li-title">{nombreSiembra(s)}</div><div className="li-sub">{p?.nombre} · costo directo del ciclo {fmt(rep.total)}</div></div>
              </div>
            );
          })}
        </div>

        <div className="text-xs text-muted" style={{ textAlign: "center", padding: "8px 0" }}>
          Este perfil es de solo lectura: puedes ver todo, pero no modificar. Para cambios, usa el perfil de administrador.
        </div>
      </div>
    </div>
  );
}

/* ════════════ PERFIL FINANZAS ════════════ */
/* Para quien administra el dinero del rancho: deudas, pagos,
   y la proyección de cuánto se necesita la próxima semana. */
function FinanzasHome({ data, session, onNav, onLogout }) {
  const deudaCreditos = vivos(data.creditos).reduce((s, cr) => s + saldoCredito(cr).saldo, 0);
  const prestamosPorCobrar = vivos(data.prestamos).filter(p => p.estado === "activo")
    .reduce((s, p) => s + ((p.monto || 0) - (p.abonado || 0)), 0);
  const caja = vivos(data.cajachica).reduce((s, c) => s + (c.tipo === "entrada" ? c.monto : -c.monto), 0);
  // Proyección rápida de la semana
  const proy = calcProyeccionSemanal(data);

  return (
    <div>
      <div className="top-bar">
        <img src={LOGO_AGROSELECTOS} alt="" style={{ width: 34, height: 34, borderRadius: 8, flexShrink: 0 }} />
        <h2 style={{ flex: 1 }}>Finanzas</h2>
        <button className="btn btn-outline btn-sm" onClick={onLogout}>Salir</button>
      </div>
      <div className="section-pad">
        <div className="card" style={{ background: "rgba(228,178,63,.06)", border: "1px solid rgba(228,178,63,.2)" }}>
          <div className="font-syne font-bold" style={{ fontSize: 17 }}>Hola, {session.nombre}</div>
          <div className="text-sm text-muted mt-2">Control del dinero del rancho: deudas, pagos y lo que viene.</div>
        </div>

        {/* Lo que se necesita esta semana */}
        <div className="card" style={{ background: "rgba(245,166,35,.08)", border: "1px solid rgba(245,166,35,.3)" }}>
          <div className="stat-label">Se necesita esta semana (estimado)</div>
          <div style={{ fontSize: 30, fontWeight: 800, fontFamily: "'Plus Jakarta Sans',sans-serif", color: "var(--gold)" }}>{fmt(proy.total)}</div>
          <div className="text-xs text-muted mt-1">Rayas, abonos a proveedores y pagos próximos</div>
          <button className="btn btn-outline btn-sm mt-2" onClick={() => onNav("panel-financiero")}>Ver el desglose ›</button>
        </div>

        <div className="stat-row">
          <div className="stat-card"><div className="stat-label">Debemos (créditos)</div><div className="stat-val" style={{ fontSize: 16, color: "var(--red)" }}>{fmt(deudaCreditos)}</div></div>
          <div className="stat-card"><div className="stat-label">Nos deben (préstamos)</div><div className="stat-val" style={{ fontSize: 16, color: "var(--gold)" }}>{fmt(prestamosPorCobrar)}</div></div>
        </div>
        <div className="stat-row">
          <div className="stat-card wide"><div className="stat-label">Caja chica disponible</div><div className="stat-val" style={{ fontSize: 22, color: caja >= 0 ? "var(--safe)" : "var(--red)" }}>{fmt(caja)}</div></div>
        </div>

        <AccesosInicio />
      </div>
    </div>
  );
}

/* ──── Proyección semanal: desglose de lo que se necesita ──── */
// ¿Cómo vamos? en UNA pantalla (Luis, 17 dic: «muchas pantallas hacen exactamente lo mismo»): lo que eran Resumen,
// ¿Cómo vamos? y Semana, una debajo de otra, con las partes que cada perfil ya veía (PARTES_DE_COMO_VAMOS).
function ComoVamos({ data, rol, onClose }) {
  const partes = PARTES_DE_COMO_VAMOS[rol] || ["anio"];
  const titulo = { semana: "Esta semana", anio: "El año", viene: "Lo que se va a necesitar" };
  return (
    <div>
      <div className="top-bar">
        <button className="btn-ghost" onClick={onClose}>‹</button>
        <h2>¿Cómo vamos?</h2>
      </div>
      <div className="section-pad">
        {partes.map(x => (
          <section key={x} aria-label={titulo[x]}>
            {partes.length > 1 && <h3 className="parte-titulo">{titulo[x]}</h3>}
            {x === "semana" && <ResumenSemanal incrustado data={data} />}
            {x === "anio" && <PanelFinanciero incrustado data={data} />}
            {x === "viene" && <ProyeccionSemanal incrustado data={data} />}
          </section>
        ))}
      </div>
    </div>
  );
}

function ProyeccionSemanal({ incrustado, data, onClose }) {
  const p = calcProyeccionSemanal(data);
  const trabActivos = p.renglones.filter(r => r.clase === "trabajador");
  const encActivos = p.renglones.filter(r => r.clase === "encargado");

  return (
    <div>
      {!incrustado && (<div className="top-bar">
        <button className="btn-ghost" onClick={onClose}>‹</button>
        <h2>Semana</h2>
      </div>)}
      <div className={incrustado ? undefined : "section-pad"}>
        <div className="card" style={{ background: "rgba(245,166,35,.08)", border: "1px solid rgba(245,166,35,.3)" }}>
          <div className="stat-label">Total estimado para la semana</div>
          <div style={{ fontSize: 32, fontWeight: 800, fontFamily: "'Plus Jakarta Sans',sans-serif", color: "var(--gold)" }}>{fmt(p.total)}</div>
          <div className="text-xs text-muted mt-1">Pago al personal de la semana del {p.desde} al {p.hasta}, con el sueldo de cada quien por los días que le toca venir. Es una estimación para planear el dinero; lo que corresponde de verdad sale de lo registrado, en Pagos al personal.</div>
        </div>

        <div className="card">
          <div className="card-title">Rayas de trabajadores</div>
          <div className="text-xs text-muted mb-2">{trabActivos.length} trabajador(es) activos</div>
          {trabActivos.map(t => (
            <div key={t.id} className="list-item">
              <div className="li-icon"><Ic e="👷" /></div>
              <div className="li-body"><div className="li-title">{t.nombre}</div><div className="li-sub">{fmt(t.sueldo)}/día × {t.dias} día(s){t.estimado ? " · sueldo estimado" : ""}</div></div>
              <div className="li-right"><div className="li-val">{fmt(t.monto)}</div></div>
            </div>
          ))}
          <div className="flex-b" style={{ paddingTop: 10, borderTop: "1px solid var(--border)", marginTop: 6 }}>
            <span className="font-bold">Subtotal rayas</span>
            <span className="font-bold">{fmt(p.rayasSemana)}</span>
          </div>
        </div>

        {encActivos.length > 0 && (
          <div className="card">
            <div className="card-title">Sueldo de encargados</div>
            {encActivos.map(e => (
              <div key={e.id} className="list-item">
                <div className="li-icon"><Ic e="🧰" /></div>
                <div className="li-body"><div className="li-title">{e.nombre}</div><div className="li-sub">{fmt(e.sueldo)}/día × {e.dias} día(s)</div></div>
                <div className="li-right"><div className="li-val">{fmt(e.monto)}</div></div>
              </div>
            ))}
            <div className="flex-b" style={{ paddingTop: 10, borderTop: "1px solid var(--border)", marginTop: 6 }}>
              <span className="font-bold">Subtotal encargados</span>
              <span className="font-bold">{fmt(p.sueldoEncargados)}</span>
            </div>
          </div>
        )}

        {p.sinEstimar.length > 0 && (
          <div className="card" style={{ borderColor: "var(--gold)" }}>
            <div className="card-title">No se puede estimar</div>
            {p.sinEstimar.map(x => <div key={x.id} className="text-sm" style={{ padding: "3px 0" }}>{x.nombre} <span className="text-xs text-muted">· {x.porque}</span></div>)}
            <div className="text-xs text-muted mt-2">No se suma como cero: lo suyo hay que considerarlo aparte.</div>
          </div>
        )}

        {p.deudaProveedores > 0 && (
          <div className="card">
            <div className="card-title">Deuda con proveedores</div>
            <div className="text-xs text-muted mb-2">Esto no es un pago obligado de la semana, pero conviene tenerlo presente.</div>
            <div className="flex-b">
              <span className="text-sm">Saldo total de créditos por pagar</span>
              <span className="font-bold" style={{ color: "var(--red)" }}>{fmt(p.deudaProveedores)}</span>
            </div>
          </div>
        )}

        {p.comprasPendientes > 0 && (
          <div className="alert alert-gold">
            <span className="alert-icon"><Ic e="🛒" /></span>
            <div className="alert-body"><div className="alert-title">{p.comprasPendientes} orden(es) de compra pendiente(s)</div><div className="alert-desc">Revisa la sección de compras para ver montos</div></div>
          </div>
        )}

        <div className="text-xs text-muted" style={{ textAlign: "center", padding: "8px 0" }}>
          Las cuadrillas eventuales no están aquí: se pagan por lo que se registre de cada día.
        </div>
      </div>
    </div>
  );
}


/* ════════════ CAPA 3: REPORTE COMPARATIVO DE VARIEDADES ════════════ */
/* Muestra, por cultivo, el costo y rendimiento de cada siembra/variedad,
   para poder compararlas. Usa reporteSiembra (que liga por siembraId). */
function ReporteVariedades({ data, onClose }) {
  const siembras = (data.siembras || []).filter(s => s.estado !== "cancelada");
  // Agrupar siembras por cultivo
  const porCultivo = {};
  siembras.forEach(s => {
    const k = s.cultivoNombre || "Sin cultivo";
    (porCultivo[k] = porCultivo[k] || []).push(s);
  });
  const cultivos = Object.keys(porCultivo).sort();

  const fmtRend = (rend) => {
    const e = Object.entries(rend || {});
    if (e.length === 0) return "—";
    return e.map(([u, v]) => `${fmtN(v)} ${u}`).join(", ");
  };

  return (
    <div>
      <div className="top-bar">
        {onClose && <button className="btn-ghost" onClick={onClose}>‹</button>}
        <h2>Variedades · costo y rendimiento</h2>
      </div>
      <div className="section-pad">
        <div className="text-xs text-muted mb-3" style={{ paddingLeft: 4 }}>
          Compara el costo y el rendimiento de cada variedad. Los datos salen de las actividades y cosechas ligadas a cada siembra.
        </div>

        {cultivos.length === 0 && (
          <div className="text-muted text-sm" style={{ textAlign: "center", padding: "32px 0" }}>
            No hay siembras registradas todavía.
          </div>
        )}

        {cultivos.map(cul => {
          const reps = porCultivo[cul].map(s => reporteSiembra(data, s.id)).filter(Boolean);
          // Ordenar por costo/ha para ver cuál variedad cuesta más por hectárea
          reps.sort((a, b) => b.porHa - a.porHa);
          return (
            <div key={cul} className="card">
              <div className="card-title">{cul}</div>
              {reps.map((r, i) => (
                <div key={i} className="list-item" style={{ flexDirection: "column", alignItems: "stretch", gap: 6, paddingTop: 10, paddingBottom: 10 }}>
                  <div className="flex-b" style={{ flexWrap: "wrap", gap: "2px 10px" }}>
                    <span className="font-bold"><Ic e="🧬" /> {r.variedad}</span>
                    <span className="text-sm text-muted">{r.parcela?.nombre || ""}</span>
                  </div>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 12, fontSize: 13 }}>
                    <span>Costo directo: <b>{fmt(r.total)}</b></span>
                    {r.costoRepartido > 0 && <span className="text-muted">(incluye {fmt(r.costoRepartido)} repartido)</span>}
                    <span>Rendimiento: <b>{fmtRend(r.rendimiento)}</b></span>
                    {r.superficie > 0 && <span>Costo/ha: <b>{fmt(r.porHa)}</b></span>}
                    {r.rendimientoPorHa > 0 && <span>Rend/ha: <b>{fmtN(r.rendimientoPorHa)}</b></span>}
                    {r.totalCosechado > 0 && r.total > 0 && <span>Costo/unidad: <b>{fmt(r.total / r.totalCosechado)}</b></span>}
                    {r.ingresoTotal > 0 && <span>Utilidad: <b style={{ color: r.utilidad >= 0 ? "var(--safe)" : "var(--red)" }}>{fmt(r.utilidad)}</b></span>}
                  </div>
                  {r.acts.length === 0 && <div className="text-xs text-muted">Sin actividades registradas aún</div>}
                </div>
              ))}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// Prestaciones: saldo inicial, lo generado después del corte, ajustes, pagos y lo pendiente, por persona.
// Al abrir la app: falta el salario mínimo del año en curso, o ya es diciembre y falta el del que viene.
// Sólo le sale a quien puede capturarlo. No propone importe.
// El gasto en IA del mes: avisa a quien administra desde el 70 % del límite, y dice cuando ya quedó bloqueado.
// Si no se pudo saber, no dice nada (no se inventa un «todo bien»).
function AvisoGastoIA({ session }) {
  const [e, setE] = useState(null);
  const administra = ["admin", "finanzas"].includes(session?.role) && !!session?.cuenta;
  useEffect(() => { if (!administra) return; let vivo = true; estadoDeIA().then(x => { if (vivo) setE(x); }); return () => { vivo = false; }; }, [administra]);
  if (!administra || !e || e.estado === "bien") return null;
  const usd = (m) => `$${(Number(m || 0) / 1e6).toFixed(2)} USD`;
  return (
    <div className="section-pad" style={{ paddingBottom: 0 }}>
      <div className="card aviso-ia" style={{ borderColor: e.estado === "bloqueado" ? "var(--red)" : "var(--gold)" }}>
        <div className="text-sm"><b>{e.estado === "bloqueado" ? "Se llegó al límite de gasto en IA de este mes" : `El gasto en IA de este mes va en ${e.pct} % de su límite`}</b></div>
        <div className="text-xs text-muted" style={{ marginTop: 4 }}>Van {usd(e.gastado_microusd)} de {usd(e.tope_microusd)} en {e.llamadas} lectura(s). {e.estado === "bloqueado" ? "Ya no se hacen lecturas pagadas hasta el mes que entra, o hasta que un superadministrador suba el límite." : "Al llegar al límite las lecturas pagadas se detienen solas."} Los mensajes normales y el asistente no gastan.</div>
      </div>
    </div>);
}

function AvisoSalarioMinimo({ data, session, onNav }) {
  const [escondidoHasta, setEscondidoHasta] = useState(() => { try { return Number(localStorage.getItem(LLAVES.avisoSalarioMinimo)) || 0; } catch { return 0; } });
  if (!seOfrece(session, "cambiar_reglas")) return null;
  const a = alertaDeSalarioMinimo(today(), ajusteVigente(data.eventos, "zona_salario_minimo").valor, data.eventos);
  if (!a) return null;
  // El recordatorio de diciembre (el del año que viene) va en un renglón: todavía no urge y no debe ser lo primero que
  // lea quien abre la app. Cuando falta el del año en curso sí va completo y en rojo.
  // «Ahora no» lo esconde una semana en ESTE aparato (Luis, 10 dic: estaba todo el tiempo y todavía no salía en el DOF).
  if (a.nivel !== "urgente") {
    if (escondidoHasta > Date.now()) return null;
    return (
    <div className="section-pad" style={{ paddingBottom: 0 }}>
      <div className="card text-xs" role="note" aria-label="Recordatorio del salario mínimo" style={{ borderColor: "var(--gold)", padding: "8px 12px", marginBottom: 8, display: "flex", gap: 8, alignItems: "center" }}>
        <span style={{ flex: 1, cursor: "pointer" }} onClick={() => onNav("nomina")}>Falta el salario mínimo de {a.anio} (rige el 1 de enero). <b>Capturar ›</b></span>
        <button className="btn-ghost" style={{ minHeight: 40, padding: "0 10px" }} onClick={() => { const h = Date.now() + 7 * 864e5; try { localStorage.setItem(LLAVES.avisoSalarioMinimo, String(h)); } catch { /* sin almacenamiento: se esconde sólo ahora */ } setEscondidoHasta(h); }}>Ahora no</button>
      </div>
    </div>);
  }
  return (
    <div className="section-pad" style={{ paddingBottom: 0 }}>
      <div className="card" style={{ borderColor: a.nivel === "urgente" ? "var(--red)" : "var(--gold)", cursor: "pointer" }} onClick={() => onNav("nomina")}>
        <div className="text-sm"><b>{a.nivel === "urgente" ? "Falta un dato oficial" : "Hay que actualizar un dato oficial"}</b></div>
        <div className="text-xs text-muted" style={{ marginTop: 4 }}>{a.dice} Está en Pagos al personal → Prestaciones → Salarios mínimos oficiales.</div>
      </div>
    </div>);
}

/* ════════════ REPORTE DE COMERCIALIZACIÓN ════════════ */
/* Qué se ha embarcado, a quién, a qué precio real por kg (solo de lo ya
   cobrado, porque en consignación el precio se conoce hasta liquidar), y
   cuánto sigue en la calle. */
function ReporteComercializacion({ data, onClose }) {
  const embs = (data.embarques || []).filter(e => e.tipo === "cliente");
  const cobrados = embs.filter(e => e.estadoCobro === "cobrado");
  const pendientes = embs.filter(e => e.estadoCobro === "pendiente");

  const kgTotal = embs.reduce((s, e) => s + (e.totalNeto || 0), 0);
  const cobradoTotal = embs.reduce((s, e) => s + (e.montoCobrado || 0), 0);
  const kgCerrados = cobrados.reduce((s, e) => s + (e.totalNeto || 0), 0);
  const montoCerrado = cobrados.reduce((s, e) => s + (e.montoCobrado || 0), 0);
  const precioProm = kgCerrados > 0 ? montoCerrado / kgCerrados : 0;
  const kgPend = pendientes.reduce((s, e) => s + (e.totalNeto || 0), 0);

  // Por cliente
  const porCliente = {};
  embs.forEach(e => {
    const k = e.cliente || "Sin nombre";
    if (!porCliente[k]) porCliente[k] = { cliente: k, n: 0, kg: 0, cobrado: 0, kgCerrados: 0, montoCerrado: 0, pend: 0 };
    const c = porCliente[k];
    c.n++; c.kg += e.totalNeto || 0; c.cobrado += e.montoCobrado || 0;
    if (e.estadoCobro === "cobrado") { c.kgCerrados += e.totalNeto || 0; c.montoCerrado += e.montoCobrado || 0; }
    if (e.estadoCobro === "pendiente") c.pend++;
  });

  // Por calibre (kg embarcados)
  const porCal = {};
  embs.forEach(e => (e.porCalibre || []).forEach(c => {
    const k = c.calibre || "Otro";
    if (!porCal[k]) porCal[k] = { calibre: k, kg: 0, cajas: 0 };
    porCal[k].kg += c.neto || 0; porCal[k].cajas += c.cajas || 0;
  }));
  const cals = Object.values(porCal).sort((a, b) => String(a.calibre).localeCompare(String(b.calibre), undefined, { numeric: true }));
  const maxKgCal = Math.max(1, ...cals.map(c => c.kg));

  return (
    <div>
      <div className="top-bar">
        <button className="btn-ghost" onClick={onClose}>‹</button>
        <h2>Clientes y precios</h2>
      </div>
      <div className="section-pad">
        {embs.length === 0 && (
          <div className="text-muted text-sm" style={{ textAlign: "center", padding: "32px 0" }}>
            Aún no hay embarques a cliente. Este reporte se llena solo conforme embarques y liquides.
          </div>
        )}
        {embs.length > 0 && <>
          <div className="card" style={{ background: "rgba(228,178,63,.08)", border: "1px solid rgba(228,178,63,.25)" }}>
            <div className="flex-b" style={{ marginBottom: 5 }}><span className="text-sm text-muted">Embarcado a clientes</span><span className="font-bold">{fmtN(kgTotal)} kg · {embs.length} embarques</span></div>
            <div className="flex-b" style={{ marginBottom: 5 }}><span className="text-sm text-muted">Cobrado (incluye parciales)</span><span className="font-bold">{fmt(cobradoTotal)}</span></div>
            <div className="flex-b" style={{ marginBottom: 5 }}><span className="text-sm text-muted">Precio promedio (de lo cerrado)</span><span className="font-bold text-accent">{precioProm > 0 ? `${fmt(precioProm)} / kg` : "—"}</span></div>
            <div className="flex-b"><span className="text-sm text-muted">En la calle (pendiente)</span><span className="font-bold" style={{ color: pendientes.length ? "var(--gold)" : "var(--text)" }}>{pendientes.length} emb. · {fmtN(kgPend)} kg</span></div>
          </div>

          <div className="card">
            <div className="card-title">Por cliente</div>
            {Object.values(porCliente).sort((a, b) => b.kg - a.kg).map(c => (
              <div key={c.cliente} style={{ padding: "8px 0", borderBottom: "1px solid var(--border)" }}>
                <div className="flex-b">
                  <div className="font-bold text-sm">{c.cliente}</div>
                  <div className="text-sm">{fmtN(c.kg)} kg · {c.n} emb.</div>
                </div>
                <div className="flex-b text-xs text-muted" style={{ marginTop: 3 }}>
                  <span>Cobrado: {fmt(c.cobrado)}{c.pend > 0 ? <span style={{ color: "var(--gold)" }}> · {c.pend} pendiente{c.pend > 1 ? "s" : ""}</span> : null}</span>
                  <span>{c.kgCerrados > 0 ? `${fmt(c.montoCerrado / c.kgCerrados)} / kg` : "precio por cerrar"}</span>
                </div>
              </div>
            ))}
          </div>

          {cals.length > 0 && (
            <div className="card">
              <div className="card-title">Kg embarcados por calibre</div>
              {cals.map(c => (
                <div key={c.calibre} style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
                  <span className="text-xs" style={{ width: 46 }}>{labelCalibre(c.calibre)}</span>
                  <div style={{ flex: 1, background: "var(--border)", borderRadius: 6, height: 10 }}>
                    <div style={{ width: `${Math.round((c.kg / maxKgCal) * 100)}%`, background: "var(--accent)", height: 10, borderRadius: 6 }} />
                  </div>
                  <span className="text-xs" style={{ width: 74, textAlign: "right" }}>{fmtN(c.kg)} kg</span>
                </div>
              ))}
            </div>
          )}
        </>}
      </div>
    </div>
  );
}

/* ════════════ RENDIMIENTO POR PARCELA (desde las corridas) ════════════ */
/* Las corridas ya saben de qué parcela salió el ajo y cuántas cajas/kg dio
   cada calibre. Este reporte voltea esos datos: qué parcela produce más y
   qué calibres da cada una. Si una corrida combinó varias parcelas, se
   reparte en partes iguales (y se indica). */
function RendimientoParcelas({ data, onClose }) {
  const corridas = data.corridas || [];
  const acc = {}; // parcelaId → {cajas, kg, porCal:{}, nCorridas, conMezcla}
  corridas.forEach(c => {
    const parcelas = (c.parcelasOrigen || []).length > 0 ? c.parcelasOrigen : ["__sin__"];
    const frac = 1 / parcelas.length;
    parcelas.forEach(pid => {
      if (!acc[pid]) acc[pid] = { cajas: 0, kg: 0, porCal: {}, nCorridas: 0, conMezcla: false };
      const a = acc[pid];
      a.nCorridas++;
      if (parcelas.length > 1) a.conMezcla = true;
      (c.estibas || []).forEach(e => {
        a.cajas += (e.cajas || 0) * frac;
        a.kg += (e.neto || 0) * frac;
        const k = e.calibre || "Otro";
        if (!a.porCal[k]) a.porCal[k] = { cajas: 0, kg: 0 };
        a.porCal[k].cajas += (e.cajas || 0) * frac;
        a.porCal[k].kg += (e.neto || 0) * frac;
      });
    });
  });

  const filas = Object.entries(acc).map(([pid, a]) => {
    const p = (data.parcelas || []).find(x => x.id === pid);
    const ha = p ? (parseFloat(p.hectareas) || 0) : 0;
    const cals = Object.entries(a.porCal).map(([cal, v]) => ({ cal, ...v }))
      .sort((x, y) => String(x.cal).localeCompare(String(y.cal), undefined, { numeric: true }));
    const top = cals.slice().sort((x, y) => y.cajas - x.cajas)[0];
    return { pid, nombre: p ? p.nombre : (pid === "__sin__" ? "Sin parcela ligada" : pid), ...a, ha, kgHa: ha > 0 ? a.kg / ha : 0, cals, top };
  }).filter(f => f.cajas > 0).sort((a, b) => b.kg - a.kg);

  // Lo que salió por báscula (todos los cultivos). Va APARTE de lo encajado en la corrida: son dos medidas, no se suman.
  const bascula = rendimientoPorBascula(salidasDe(data.eventos || []), data.parcelas || []);

  return (
    <div>
      <div className="top-bar">
        <button className="btn-ghost" onClick={onClose}>‹</button>
        <h2>Rendimiento por parcela</h2>
      </div>
      <div className="section-pad">
        <div className="text-xs text-muted mb-3" style={{ paddingLeft: 4 }}>
          Sale de las corridas de ajo (cajas y calibres) y de las salidas por báscula (kilos de cualquier cultivo). Útil para decidir dónde sembrar qué.
        </div>
        {bascula.length > 0 && <div className="card" aria-label="Lo que salió por báscula">
          <div className="card-title">Lo que salió por báscula</div>
          <div className="text-xs text-muted" style={{ marginBottom: 6 }}>Kilos netos de las salidas por báscula, por parcela, cultivo y año. No se suma con lo encajado en la corrida: es otra medida.</div>
          {bascula.map(b => <div key={`${b.parcelaId}|${b.cultivo}|${b.anio}`} style={{ borderTop: "1px solid var(--border)", padding: "8px 0" }}>
            <div className="flex-b">
              <div><div className="font-bold">{b.parcela} · {b.cultivo}</div><div className="text-xs text-muted">{b.anio} · {b.salidas} salida{b.salidas === 1 ? "" : "s"}{b.ha ? ` · ${fmtN(b.ha)} ha` : " · sin hectáreas anotadas"}</div></div>
              <div style={{ textAlign: "right" }}><div className="li-val">{fmtN(Math.round(b.kg))} kg</div><div className="text-xs text-muted">{b.kgHa !== null ? `${fmtN(b.kgHa)} kg/ha` : "kg/ha: no se sabe"}</div></div>
            </div>
            {b.categorias.length > 0 && <div className="text-xs" style={{ marginTop: 4 }}>{b.categorias.map(c => `${c.categoria} ${fmtN(Math.round(c.kg))} kg${c.pct !== null ? ` (${c.pct}%)` : ""}`).join(" · ")}{b.sinClasificarKg > 0 ? ` · sin clasificar ${fmtN(Math.round(b.sinClasificarKg))} kg` : ""}</div>}
            {b.sinPesar > 0 && <div className="text-xs" style={{ color: "var(--gold)", marginTop: 4 }}>{b.sinPesar} salida{b.sinPesar === 1 ? "" : "s"} sin pesada completa: no cuenta{b.sinPesar === 1 ? "" : "n"} aquí.</div>}
          </div>)}
        </div>}
        {filas.length === 0 && (
          <div className="text-muted text-sm" style={{ textAlign: "center", padding: "32px 0" }}>
            Aún no hay corridas con parcela de origen. Conforme Migue corra ajo ligando la estiba de origen, esto se llena solo.
          </div>
        )}
        {/* Comparativa visual: qué parcela produce más (kg) de un vistazo */}
        {filas.length >= 2 && (
          <div className="card">
            <div className="card-title">Comparativa de parcelas</div>
            <GraficaBarras datos={filas.map(f => ({ label: f.nombre, valor: Math.round(f.kg) }))} unidad=" kg" />
            {filas.some(f => f.kgHa > 0) && (
              <div style={{ marginTop: 12 }}>
                <div className="text-xs text-muted" style={{ marginBottom: 6 }}>Rendimiento por hectárea (kg/ha) — la comparación justa:</div>
                <GraficaBarras datos={filas.filter(f => f.kgHa > 0).sort((a, b) => b.kgHa - a.kgHa).map(f => ({ label: f.nombre, valor: Math.round(f.kgHa) }))} unidad=" kg/ha" color="var(--gold)" />
              </div>
            )}
          </div>
        )}
        {filas.map(f => {
          const maxCaj = Math.max(1, ...f.cals.map(c => c.cajas));
          return (
            <div key={f.pid} className="card">
              <div className="flex-b">
                <div>
                  <div className="font-bold">{f.nombre}</div>
                  <div className="text-xs text-muted">{f.nCorridas} corrida{f.nCorridas > 1 ? "s" : ""}{f.ha > 0 ? ` · ${fmtN(f.ha)} ha` : ""}{f.conMezcla ? " · incluye corridas combinadas (repartidas)" : ""}</div>
                </div>
                <div style={{ textAlign: "right" }}>
                  <div className="li-val">{fmtN(Math.round(f.cajas))} cajas</div>
                  <div className="text-xs text-muted">{fmtN(Math.round(f.kg))} kg{f.kgHa > 0 ? ` · ${fmtN(Math.round(f.kgHa))} kg/ha` : ""}</div>
                </div>
              </div>
              {f.top && <div className="text-xs mt-1" style={{ color: "var(--accent)" }}>Calibre más común: <b>{labelCalibre(f.top.cal)}</b> ({fmtN(Math.round(f.top.cajas))} cajas)</div>}
              <div style={{ marginTop: 8 }}>
                {f.cals.map(c => (
                  <div key={c.cal} style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 5 }}>
                    <span className="text-xs" style={{ width: 46 }}>{labelCalibre(c.cal)}</span>
                    <div style={{ flex: 1, background: "var(--border)", borderRadius: 6, height: 9 }}>
                      <div style={{ width: `${Math.round((c.cajas / maxCaj) * 100)}%`, background: "var(--accent)", height: 9, borderRadius: 6 }} />
                    </div>
                    <span className="text-xs" style={{ width: 64, textAlign: "right" }}>{fmtN(Math.round(c.cajas))} cj</span>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}


/* ════════════ SEGURIDAD ════════════ */
/* Cambia los PINs de dirección (admin, dueño, finanzas). Se guardan SOLO como
   hash SHA-256 sincronizado en la nube: no quedan legibles en ningún lado.
   Mientras no se configuren, el panel de inicio lo marca en rojo. */
function PanelSeguridad({ data, add, upd, session, onClose }) {
  const cfg = (data.config_seguridad || [])[0] || null;
  const [pins, setPins] = useState({ admin: "", dueno: "", finanzas: "" });
  const [msg, setMsg] = useState(null);
  const ROLES = [
    { k: "admin", label: "Administrador" },
    { k: "dueno", label: "Dueño / Dirección" },
    { k: "finanzas", label: "Finanzas" },
  ];

  const guardar = async () => {
    const aCambiar = ROLES.filter(r => (pins[r.k] || "").trim() !== "");
    if (aCambiar.length === 0) { setMsg({ tipo: "err", txt: "Escribe al menos un PIN nuevo." }); return; }
    for (const r of aCambiar) {
      const p = pins[r.k].trim();
      if (!/^\d{6,10}$/.test(p)) { setMsg({ tipo: "err", txt: `El PIN de ${r.label} debe ser de 6 a 10 dígitos (números).` }); return; }
    }
    // Un PIN repetido no deja entrar a NADIE de los que lo comparten (así está la entrada, a propósito). Antes se podía poner
    // aquí el PIN de un trabajador, o el mismo a dos perfiles, y los dos se quedaban sin poder entrar sin saber por qué.
    const nuevos = aCambiar.map(r => pins[r.k].trim());
    if (new Set(nuevos).size < nuevos.length) { setMsg({ tipo: "err", txt: "No pongas el mismo PIN a dos perfiles: ninguno de los dos podría entrar." }); return; }
    const deGente = ["trabajadores", "encargados", "agronomos", "cuadrillas", "externos"].flatMap(sec => (data[sec] || []).filter(x => x.pin).map(x => String(x.pin).trim()));
    if (nuevos.some(n => deGente.includes(n))) { setMsg({ tipo: "err", txt: "Ese PIN ya lo usa alguien del personal. Escoge otro: con un PIN repetido no entra ninguno de los dos." }); return; }
    for (const r of ROLES.filter(x => !aCambiar.includes(x))) {
      const otro = cfg?.["pin_" + r.k]; if (!otro) continue;
      for (const n of nuevos) if ((await hashPin(n)) === otro) { setMsg({ tipo: "err", txt: `Ese PIN ya es el de ${r.label}. Escoge otro: con un PIN repetido no entra ninguno de los dos.` }); return; }
    }
    const nuevo = { ...(cfg || { id: "seguridad" }) };
    for (const r of aCambiar) {
      const h = await hashPin(pins[r.k]);
      if (!h) { setMsg({ tipo: "err", txt: "Tu navegador no soporta el modo seguro. Usa Chrome/Safari actualizado." }); return; }
      nuevo["pin_" + r.k] = h;
    }
    nuevo.actualizadoPor = session.id;
    nuevo.fecha = today();
    if (cfg) upd("config_seguridad", nuevo); else add("config_seguridad", nuevo);
    setPins({ admin: "", dueno: "", finanzas: "" });
    setMsg({ tipo: "ok", txt: `PIN${aCambiar.length > 1 ? "es" : ""} de ${aCambiar.map(r => r.label).join(", ")} actualizado${aCambiar.length > 1 ? "s" : ""}. Avisa el nuevo PIN solo a quien corresponda.` });
  };

  return (
    <div>
      <div className="top-bar">
        <button className="btn-ghost" onClick={onClose}>‹</button>
        <h2>Seguridad</h2>
      </div>
      <div className="section-pad">
        <div className="text-xs text-muted mb-3" style={{ paddingLeft: 4 }}>
          Los PINs se guardan cifrados (hash): ni el código ni la base de datos los muestran. Usa 6 a 10 dígitos y no los compartas por mensaje. El PIN sirve en un teléfono donde alguien ya entró con su cuenta (ahí queda guardado, cifrado); en un teléfono nuevo se entra primero con correo y contraseña. Un PIN no puede repetirse con el de nadie más.
        </div>
        {msg && (
          <div className="card" style={{ background: msg.tipo === "ok" ? "rgba(228,178,63,.08)" : "rgba(229,80,57,.08)", border: `1px solid ${msg.tipo === "ok" ? "rgba(228,178,63,.3)" : "rgba(229,80,57,.3)"}` }}>
            <div className="text-sm" style={{ color: msg.tipo === "ok" ? "var(--safe)" : "var(--red)" }}>{msg.txt}</div>
          </div>
        )}
        <div className="card">
          <div className="card-title">PINs de dirección</div>
          {ROLES.map(r => {
            const configurado = cfg && cfg["pin_" + r.k];
            return (
              <div key={r.k} className="form-group">
                <label className="form-label">
                  {r.label} · {configurado
                    ? <span style={{ color: "var(--safe)" }}>PIN propio configurado ✓</span>
                    : <span className="text-muted">sin PIN: sólo entra con su cuenta (correo y contraseña)</span>}
                </label>
                <input type="password" inputMode="numeric" className="inp" placeholder="Nuevo PIN (6 a 10 dígitos)" value={pins[r.k]} onChange={e => setPins(p => ({ ...p, [r.k]: e.target.value }))} />
              </div>
            );
          })}
          <button className="btn btn-accent" style={{ width: "100%" }} onClick={guardar}>Guardar PINs nuevos</button>
        </div>
        <div className="card" style={{ border: "1px solid rgba(245,166,35,.35)", background: "rgba(245,166,35,.05)" }}>
          <div className="card-title" style={{ color: "var(--gold)" }}>Recargar TODOS los dispositivos</div>
          <div className="text-xs text-muted mb-3">
            Manda una orden para que <b>todos los dispositivos</b> borren su copia local y recarguen desde la nube la próxima vez que abran la app. Úsalo después de una limpieza en el servidor, para no tener que entrar a cada teléfono. No borra nada de la nube.
          </div>
          <button className="btn btn-outline" style={{ width: "100%", borderColor: "var(--gold)", color: "var(--gold)" }} onClick={async () => {
            if (!window.confirm("Todos los dispositivos borrarán su copia local y recargarán desde la nube al abrir la app. Un aparato con registros sin subir espera a subirlos antes de recargar. ¿Mandar la orden?")) return;
            const token = `r${unico()}`;
            const nuevo = { ...(cfg || { id: "seguridad" }), resetToken: token, resetFecha: today(), resetPor: session.id };
            if (cfg) upd("config_seguridad", nuevo); else add("config_seguridad", nuevo);
            // Este mismo dispositivo ya queda al día con el token (no se recarga a sí mismo)
            try { lsSet(LLAVES.reset, token); } catch { /* ignorar */ }
            setMsg({ tipo: "ok", txt: "Orden enviada. Cada dispositivo se recargará desde la nube la próxima vez que abra la app." });
          }}><Ic e="🔄" /> Mandar orden de recarga a todos</button>
        </div>
        <div className="card" style={{ background: "rgba(245,166,35,.06)", border: "1px solid rgba(245,166,35,.25)" }}>
          <div className="card-title">Recordatorios importantes</div>
          <div className="text-sm" style={{ lineHeight: 1.6 }}>
            1. Cada quien entra con <b>su propia cuenta</b> (correo y contraseña). Nadie presta la suya.<br />
            2. Cada trabajador usa <b>su PIN personal</b> (se pone o se cambia en Equipo). Un PIN no se repite.<br />
            3. Para dirección y administración, lo seguro es entrar con cuenta. Ponerles PIN aquí es opcional y no se recomienda.
          </div>
        </div>
      </div>
    </div>
  );
}

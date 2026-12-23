// CON QUÉ EMPIEZA LA APP: las colecciones vacías, qué día es hoy y quiénes checan. Sin pantallas, para que las cuentas
// (src/normalizar.js) se puedan probar sin abrir la app. Salió de piezas.jsx el 22 dic, tal cual.
import { fechaLocal } from "./calculos.js";

export const INITIAL = {
  // NADA de fábrica. La operación arranca limpia: ranchos, parcelas y todo
  // catálogo entran por la revisión de catálogos, aprobados uno por uno.
  // (Las parcelas que antes venían escritas aquí están en
  // herramientas/catalogo-del-codigo.json, como una fuente más a revisar.)
  ranchos: [],
  parcelas: [],
  cultivos: [],
  siembras: [],
  // Los trabajadores NO van en el código: nombre, sueldo y PIN son datos personales
  // y este archivo acaba público en el navegador. Se cargan desde la base.
  trabajadores: [],
  cuadrillas: [],
  externos: [],
  maquinaria: [],
  inventario: [],
  actividades: [],
  bonificaciones: [],
  incidencias: [],
  entradas_inv: [],
  cosechas: [],
  ingresos: [],
  egresos: [],
  compras: [],
  solicitudes_compra: [],
  bitacora: [],
  avances_fase: [],
  encargados: [],
  tareas: [],
  prestamos: [],
  cajachica: [],
  proveedores: [],
  creditos: [],
  ciclos: [],
  asistencia: [],
  agronomos: [],
  aplicaciones: [],
  envios_bodega: [],
  embarques: [],
  terminados: [],
  corridas: [],
  estibas: [],
  config_contpaqi: [],
  config_emisor: [],
  config_seguridad: [],
  control_corrida: [],
  archivos: [],          // la ficha de cada foto o PDF (el archivo vive aparte)
  lecturas: [],          // el buzon de papeles: cada foto con lo que se leyo
  patrones_lectura: [],  // lo aprendido de cada proveedor (donde estaba cada dato)
  estados_cuenta: [],    // lo que dice el banco, con su validacion aritmetica
  titulares: [],         // cada persona o RFC de la familia
  bolsas: [],            // cuentas, tarjetas y efectivos, cada uno con su dueno
  aportaciones: [],      // cuando un socio mete o saca dinero del rancho
  animales: [],          // el padron del ganado, con su baja y su motivo
  pesajes: [],           // la bascula
  tratamientos: [],      // la jeringa y el TIEMPO DE RETIRO
  potreros: [],          // donde estan y cuantos aguanta cada pedazo
  auditoria: [],         // quien hizo que. SOLO se agrega: no se edita ni se borra
  indicaciones: [],      // lo que Fito y Gera mandan hacer, y quien lo confirmo
  chat: [],              // el chat del rancho: fotos, audios y texto, ya clasificados
  vuelos: [],            // el recorrido del dron: fotos fechadas y ubicadas por parcela
  eventos: [],           // UNA operación, múltiples consecuencias: lo que pasó, una sola vez (src/eventos.js)
};

export const today = () => fechaLocal();
export const quienesChecan = (d) => (d.trabajadores || []).concat(d.encargados || []);

// ════════════════════════════════════════════════════════════════════════
//  MENÚ — encontrar las cosas
//
//  El inicio del administrador eran 35 tarjetas iguales, una tras otra, en casi
//  cuatro pantallas de alto: encontrar algo era un trabajo. Aquí vive el orden:
//    · cada pantalla tiene UN nombre y vive en UN grupo;
//    · cada perfil ve sólo las suyas;
//    · cada persona ancla al inicio lo que usa, y escoge qué va en la barra de
//      abajo; lo que más abre sube solo a "Lo que más usas";
//    · dos administradores no hacen el mismo trabajo: cada uno dice a qué se
//      dedica más y la app le abre con eso, en su orden, y puede esconder los
//      grupos que no le tocan. Esconder NO quita permiso: es sólo no estorbar.
//  La app ACOMODA, no decide: lo anclado por la persona nunca lo mueve el uso.
//  Todo es puro: quién guarda y dónde lo decide App.jsx (LLAVES.menu).
// ════════════════════════════════════════════════════════════════════════

import { juntarVistos } from "./tutoriales.js";
export const GRUPOS = [
  { id: "campo", nombre: "Campo", icono: "🌾" },
  { id: "ajo", nombre: "Bodega y ajo", icono: "🏭" },
  { id: "dinero", nombre: "Dinero", icono: "💵" },
  { id: "almacen", nombre: "Almacén y compras", icono: "📦" },
  { id: "gente", nombre: "Gente", icono: "👷" },
  { id: "control", nombre: "Control y respaldo", icono: "🔐" },
];

const f = (grupo, icono, nombre, sub) => ({ grupo, icono, nombre, sub });
export const FUNCIONES = {
  // (No hay grupo "Hoy": lo de hoy no es lo mismo para el contador que para
  // el capataz. Lo de cada quien es lo que ancló, y sale primero en SU menú.)
  operacion: f("campo", "🎯", "Operación", "Qué pasa ahora en campo"),
  eldia: f("gente", "🌦", "El día", "Registrar el trabajo de hoy por cortes, el plan y el clima"),
  aldia: f("dinero", "🎯", "¿Alcanza?", "Y qué dejó de aparecer"),
  resumen: f("dinero", "📰", "Resumen", "Cómo va la semana"),
  "panel-financiero": f("dinero", "💰", "¿Cómo vamos?", "La semana, el año y lo que se va a necesitar"),
  chat: f("gente", "💬", "Mensajes", "Con tu gente y con AgroGestión, el asistente del sistema"),
  // Campo
  "registrar-actividad": f("campo", "✏️", "Registrar actividad", "Lo que se hizo en campo"),
  "registro-masivo": f("campo", "👥", "Registro de varios", "Varios trabajadores a la vez"),
  aplicaciones: f("campo", "🧪", "Aplicaciones", "Fertirriego y tratamientos"),
  nutricion: f("campo", "🌱", "Nutrición", "Unidades por parcela, lo que falta y la orden de la semana"),
  indicaciones: f("campo", "📋", "Indicaciones", "Mandar al personal"),
  tareas: f("campo", "✅", "Tareas", "Encargos y pendientes"),
  reporte: f("campo", "⚠️", "Reportar", "Una incidencia en el cultivo"),
  mapa: f("campo", "🗺️", "Mapa del rancho", "Parcelas, límites y cultivos"),
  parcelas: f("campo", "🗺️", "Alta de ranchos y parcelas", "Dar de alta y corregir ranchos, parcelas y su fenología"),
  "panel-parcelas": f("campo", "🌾", "Parcelas", "Todo de cada parcela: lo sembrado, lo hecho, riegos, revisiones y costo"),
  calendario: f("campo", "🗓️", "Calendario", "Siembras y cultivos"),
  cosechas: f("campo", "🌾", "Cosechas", "Rendimiento"),
  salidas: f("campo", "⚖", "Salida por báscula", "Lo que salió al camión, por categoría"),
  riego: f("campo", "💧", "Riego", "Pozos, horas de bomba y luz"),
  visitas: f("campo", "🔍", "Visitas", "Recorrido de hoy, puntos del satélite y lo que propone la IA"),
  "rendimiento-parcelas": f("campo", "🌱", "Rendimiento por parcela", "Cajas y calibres"),
  variedades: f("campo", "🧬", "Variedades", "Tipos de cada cultivo"),
  "reporte-variedades": f("campo", "📊", "Comparar variedades", "Costo y rendimiento"),
  fito: f("campo", "📄", "Hoja de Fito", "Fertirriego que se comprueba"),
  dron: f("campo", "🚁", "Dron", "Las parcelas desde arriba"),
  ganado: f("campo", "🐄", "Ganado", "Padrón, báscula y jeringa"),
  // Bodega y ajo
  corrida: f("ajo", "🏭", "Corrida de ajo", "Encajado por calibre"),
  estibas: f("ajo", "🏷️", "Estibas", "Etiquetas y trazabilidad"),
  terminados: f("ajo", "🧄", "Ajo terminado", "Inventario por calibre"),
  embarque: f("ajo", "🚛", "Salida de camión", "Embarque y pesada"),
  "caja-bodega": f("ajo", "🧾", "Caja de la bodega", "Cómo le va: ventas, gastos, lo que deben y la cuenta con el rancho"),
  pos: f("ajo", "🛒", "Punto de venta", "Vender en la bodega: precios del día, clientes y tickets"),
  consignaciones: f("ajo", "📋", "Por cobrar", "Embarques y consignaciones que falta cobrar"),
  comercializacion: f("ajo", "📈", "Clientes y precios", "Precio por kilo, clientes y lo pendiente"),
  // Dinero
  "mano-obra": f("dinero", "👷", "Mano de obra", "Quién, dónde, cuánto tiempo y cuánto costó"),
  contabilidad: f("dinero", "💵", "Ingresos y gastos", "Capturar lo que entra y lo que sale, y el resultado"),
  movimientos: f("dinero", "🗂️", "Movimientos", "Buscar en todo lo capturado de dinero"),
  caja: f("dinero", "💵", "Caja chica", "Gastos y movimientos"),
  papeles: f("dinero", "📷", "Papeles", "Foto de ticket o factura"),
  importar: f("dinero", "🗂️", "Importar documentos", "Muchos papeles de un jalón: facturas, hojas, PDF"),
  banco: f("dinero", "🏦", "Banco", "Estado de cuenta"),
  socios: f("dinero", "👥", "Socios", "Quién puso y quién sacó"),
  "cuenta-socios": f("dinero", "💵", "Cuenta de los socios", "Sueldos de la familia, lo pagado y lo que se debe"),
  deudas: f("dinero", "🏦", "Deudas y créditos", "Lo que se debe, a quién y sus pagos"),
  proyeccion: f("dinero", "📅", "Semana", "Qué se va a necesitar"),
  reportes: f("dinero", "📈", "Reportes", "Por cultivo y parcela"),
  ciclos: f("dinero", "📅", "Temporadas", "Resultado global"),
  contpaqi: f("dinero", "📑", "ContPAQi", "Exportar pólizas"),
  // Almacén y compras
  inventario: f("almacen", "📦", "Inventario", "Lo que hay en almacén"),
  entregas: f("almacen", "🧰", "Entregas del almacén", "Quién trae qué, qué se usó y qué regresó"),
  vales: f("almacen", "📦", "Conteo y mermas", "Contar a ciegas y ver las mermas"),
  solicitudes: f("almacen", "🛒", "Solicitudes de compra", "Lo que pide el personal"),
  compras: f("almacen", "🧾", "Mis compras", "Lo que compré o pedí"),
  "compras-insumos": f("almacen", "📦", "Registrar compra", "Un insumo que ya se compró"),
  proveedores: f("almacen", "🚛", "Proveedores", "A quién se le compra"),
  maquinas: f("almacen", "🚜", "Maquinaria y vehículos", "Qué cuesta cada una, qué se le arregla y cuánto está parada"),
  // Gente
  equipo: f("gente", "👷", "Fichas del personal", "Altas, sueldos, PIN y maquinaria"),
  personal: f("gente", "👷", "Préstamos y actividades", "Préstamos del personal y lo que hizo cada quien"),
  reparto: f("gente", "👥", "Equipos de trabajo", "Quién va a dónde y a qué"),
  "cuadrillas-dia": f("gente", "🚌", "Cuadrillas", "Los grupos eventuales: quién vino y cómo cobran"),
  checador: f("gente", "📲", "Checador", "Entrada y salida con QR o PIN"),
  jornadas: f("gente", "⏱", "Jornadas", "Quién está, horas y correcciones"),
  credenciales: f("gente", "🏷️", "Credenciales", "El QR de cada trabajador"),
  "pase-lista": f("gente", "✅", "Pase de lista", "Quién vino, de toda la semana"),
  asistencia: f("gente", "✅", "Asistencia", "Quién vino hoy"),
  nomina: f("gente", "🧾", "Pagos al personal", "Nómina de la semana: lo que corresponde, lo pagado, permisos y recibos"),
  "aprobacion-externos": f("gente", "✅", "Aprobar externos", "Revisar el trabajo que registró gente de fuera"),
  mis: f("gente", "📋", "Mis días", "Lo que llevo registrado"),
  // Control y respaldo
  arranque: f("control", "🎯", "Arranque", "Cuentas, conteo, saldos, inicio"),
  organizacion: f("control", "🧭", "Organización", "Áreas, equipos, responsables y de quién depende cada quien"),
  bitacora: f("control", "🔐", "Bitácora", "Quién hizo qué"),
  seguridad: f("control", "🔐", "Seguridad", "PIN de dirección"),
  respaldo: f("control", "💾", "Respaldo", "Guardar copia"),
  "subir-nube": f("control", "☁️", "Subir catálogos", "Carga inicial a la nube"),
};

// Qué puede abrir cada perfil. Tiene que coincidir con lo que App.jsx sabe
// pintarle a ese perfil: una prueba lo compara contra el propio App.jsx.
export const PANTALLAS_DE = {
  admin: ["pos", "maquinas", "cuenta-socios", "nutricion", "mapa", "caja-bodega", "riego", "visitas", "checador", "reparto", "cuadrillas-dia", "mano-obra", "jornadas", "credenciales", "aldia", "aplicaciones", "aprobacion-externos", "arranque", "organizacion", "asistencia", "banco", "bitacora", "caja", "calendario", "chat", "ciclos", "comercializacion", "compras", "compras-insumos", "consignaciones", "contabilidad", "contpaqi", "corrida", "cosechas", "salidas", "deudas", "dron", "eldia", "embarque", "equipo", "estibas", "fito", "ganado", "importar", "indicaciones", "inventario", "mis", "movimientos", "nomina", "operacion", "panel-financiero", "panel-parcelas", "papeles", "parcelas", "pase-lista", "personal", "proveedores", "proyeccion", "registrar-actividad", "registro-masivo", "rendimiento-parcelas", "reporte", "reporte-variedades", "reportes", "respaldo", "resumen", "seguridad", "socios", "solicitudes", "subir-nube", "tareas", "terminados", "entregas", "vales", "variedades"],
  // Banco, Socios y ¿Alcanza? (saldos de las cuentas) NO son del encargado: decisión de Luis, 22 nov. También lo niega la base (hoja 54).
  encargado: ["mapa", "maquinas", "riego", "visitas", "checador", "reparto", "cuadrillas-dia", "jornadas", "credenciales", "aprobacion-externos", "asistencia", "bitacora", "caja", "chat", "corrida", "cosechas", "salidas", "dron", "eldia", "estibas", "fito", "ganado", "operacion", "panel-parcelas", "papeles", "pase-lista", "personal", "registrar-actividad", "registro-masivo", "solicitudes", "tareas", "entregas", "vales"],
  // Luis, 22 nov: sólo un encargado o superior marca la asistencia de otros. El trabajador ya no tiene el pase de lista
  // (sólo el cabo que un administrador nombró para eso, desde su inicio).
  trabajador: ["compras", "mis", "reporte", "solicitudes"],
  cuadrilla: ["compras", "mis", "reporte"],
  externo: ["mis", "reporte"],
  // El Calendario es también del agrónomo (Luis, 5 dic; hoja 60): es quien sabe qué hay sembrado. No ve el presupuesto.
  // El agrónomo también ve los costos (Luis, 9 dic; hoja 63): el panel de dinero y los reportes, sólo para ver.
  agronomo: ["cuenta-socios", "nutricion", "chat", "salidas", "mapa", "riego", "visitas", "aplicaciones", "calendario", "compras-insumos", "indicaciones", "operacion", "panel-parcelas", "rendimiento-parcelas", "reporte", "reporte-variedades", "solicitudes", "panel-financiero", "reportes", "variedades"],
  // Dirección también participa (Luis, 9 dic; hoja 63): manda tareas, hace recorridos y pide compras. No captura dinero.
  dueno: ["cuenta-socios", "maquinas", "nutricion", "chat", "caja-bodega", "salidas", "mapa", "riego", "visitas", "tareas", "solicitudes", "mano-obra", "operacion", "panel-financiero", "panel-parcelas", "reportes", "resumen"],
  // La bodega (Luis, 13 dic; hoja 65): sólo su punto de venta. No ve nada del rancho.
  bodega: ["pos"],
  finanzas: ["chat", "caja-bodega", "salidas", "jornadas", "mano-obra", "comercializacion", "consignaciones", "contabilidad", "contpaqi", "corrida", "deudas", "embarque", "estibas", "nomina", "operacion", "panel-parcelas", "panel-financiero", "pase-lista", "proyeccion", "rendimiento-parcelas", "solicitudes", "terminados"],
};

// ── FAMILIAS: varias funciones que conviven en UNA pantalla, como pestañas (Luis, 28 nov) ──
// Las pantallas estaban muy dispersas: 67 entradas en el menú. No se quitó ninguna función: las que van juntas se
// abren desde una sola entrada del menú y se cambia de una a otra con las pestañas de arriba. Cada pestaña sigue
// siendo la pantalla de siempre (mismo identificador, mismos permisos): quien tenía una anclada la conserva, y a
// quien sólo le toca una de la familia no le sale ninguna pestaña. Esto ACOMODA; no da ni quita permiso.
const fam = (grupo, icono, nombre, sub, miembros) => ({ grupo, icono, nombre, sub, miembros: miembros.map(([id, pestana]) => ({ id, pestana })) });
export const FAMILIAS = [
  fam("campo", "✏️", "Captura de campo", "Actividades, aplicaciones e incidencias", [["registrar-actividad", "Una actividad"], ["registro-masivo", "De varios"], ["aplicaciones", "Aplicaciones"], ["nutricion", "Nutrición"], ["reporte", "Reportar"]]),
  fam("campo", "📋", "Indicaciones y tareas", "Mandar al personal y darle seguimiento", [["indicaciones", "Indicaciones"], ["tareas", "Tareas"], ["fito", "Hoja de Fito"]]),
  fam("campo", "🗺️", "Parcelas", "Ranchos, estado, mapa y dron", [["parcelas", "Ranchos y parcelas"], ["panel-parcelas", "Estado"], ["riego", "Riego"], ["visitas", "Visitas"], ["mapa", "Mapa"], ["dron", "Dron"]]),
  fam("campo", "🗓️", "Cultivos", "Calendario de siembras y variedades", [["calendario", "Calendario"], ["variedades", "Variedades"], ["reporte-variedades", "Comparar"]]),
  fam("campo", "🌾", "Cosechas", "Lo cosechado y su rendimiento", [["cosechas", "Cosechas"], ["salidas", "Báscula"], ["rendimiento-parcelas", "Rendimiento"]]),
  fam("ajo", "🏭", "Ajo en bodega", "Corrida, estibas y ajo terminado", [["corrida", "Corrida"], ["estibas", "Estibas"], ["terminados", "Ajo terminado"]]),
  fam("ajo", "🚛", "Ventas de ajo", "Camiones, cobros y clientes", [["embarque", "Salida de camión"], ["consignaciones", "Por cobrar"], ["comercializacion", "Clientes y precios"], ["caja-bodega", "Caja de la bodega"], ["pos", "Punto de venta"]]),
  fam("dinero", "💵", "Finanzas", "Ingresos, egresos, caja chica y deudas", [["contabilidad", "Finanzas"], ["movimientos", "Movimientos"], ["caja", "Caja chica"], ["deudas", "Deudas"]]),
  fam("dinero", "📷", "Documentos", "Tickets, facturas y papeles de un jalón", [["papeles", "Papeles"], ["importar", "Importar"]]),
  fam("dinero", "🏦", "Banco y socios", "Estados de cuenta, socios y si alcanza", [["banco", "Banco"], ["socios", "Socios"], ["cuenta-socios", "Sueldos"], ["aldia", "¿Alcanza?"]]),
  fam("dinero", "💰", "¿Cómo vamos?", "El dinero del año, la semana y lo que viene", [["panel-financiero", "¿Cómo vamos?"], ["resumen", "Resumen"], ["proyeccion", "Semana"]]),
  fam("dinero", "📈", "Reportes", "Por cultivo, parcela, temporada y pólizas", [["reportes", "Reportes"], ["ciclos", "Temporadas"], ["contpaqi", "ContPAQi"]]),
  fam("almacen", "📦", "Almacén", "Lo que hay, quién lo trae y el conteo", [["inventario", "Inventario"], ["entregas", "Entregas"], ["vales", "Conteo y mermas"]]),
  fam("almacen", "🛒", "Compras", "Lo que se pide, se compra y a quién", [["solicitudes", "Solicitudes"], ["compras", "Mis compras"], ["compras-insumos", "Registrar compra"], ["proveedores", "Proveedores"]]),
  fam("gente", "👷", "Personal", "Fichas, préstamos y credenciales", [["equipo", "Equipo"], ["personal", "Actividades y préstamos"], ["credenciales", "Credenciales"]]),
  fam("gente", "📲", "Asistencia", "Checar, jornadas y pase de lista", [["checador", "Checador"], ["jornadas", "Jornadas"], ["pase-lista", "Pase de lista"], ["asistencia", "Pase de lista"]]),
  fam("gente", "👥", "Trabajo del día", "El plan, los equipos, las cuadrillas y los externos", [["eldia", "El día"], ["reparto", "Equipos"], ["cuadrillas-dia", "Cuadrillas"], ["aprobacion-externos", "Externos"]]),
  fam("control", "🔐", "Administración", "Arranque, organización, seguridad y respaldo", [["arranque", "Arranque"], ["organizacion", "Organización"], ["seguridad", "Seguridad"], ["respaldo", "Respaldo"], ["subir-nube", "Subir catálogos"], ["bitacora", "Bitácora"]]),
];
// «Asistencia» y «Pase de lista» son la misma pantalla con dos nombres: en las pestañas sale una sola.
const MISMA_PESTANA = { asistencia: "pase-lista" };
export const familiaDe = (id) => FAMILIAS.find(f => f.miembros.some(m => m.id === id)) || null;
// Las pestañas que le tocan a un perfil estando en una pantalla. Con menos de dos no hay pestañas.
export function pestanasDe(rol, id) {
  const f = familiaDe(id); if (!f) return null;
  const ok = new Set(permitidas(rol));
  const mias = f.miembros.filter(m => ok.has(m.id) && !(MISMA_PESTANA[m.id] && ok.has(MISMA_PESTANA[m.id])));
  if (mias.length < 2) return null;
  const aqui = mias.some(m => m.id === id) ? id : (MISMA_PESTANA[id] || id);
  return { nombre: f.nombre, icono: f.icono, pestanas: mias.map(m => ({ ...m, aqui: m.id === aqui })) };
}
// El menú con las familias juntas: una entrada por familia (abre la primera pestaña que le toca a la persona).
// A quien de una familia sólo le toca una pantalla, le sale esa pantalla con su nombre de siempre.
export function menuAgrupado(rol, prefs) {
  return menuDe(rol, prefs).map(g => {
    const vistas = new Set(); const funciones = [];
    for (const x of g.funciones) {
      const f = familiaDe(x.id); const p = f && pestanasDe(rol, x.id);
      if (!p) { if (!(MISMA_PESTANA[x.id] && g.funciones.some(y => y.id === MISMA_PESTANA[x.id]))) funciones.push(x); continue; }
      if (vistas.has(f)) continue;
      vistas.add(f);
      funciones.push({ id: p.pestanas[0].id, grupo: f.grupo, icono: f.icono, nombre: f.nombre, sub: f.sub, familia: p.pestanas.map(m => m.id), dentro: p.pestanas.map(m => ({ id: m.id, pestana: m.pestana })) });
    }
    return { ...g, funciones };
  });
}

// ── EL MENÚ POR SECCIONES (Luis, 17 dic: «es mejor que estén separadas y bien direccionadas… aceptando que son
// subcategorías y no pantallas… cada subcategoría con su pantalla y acceso fácil»). Ya no hay pestañas arriba de las
// pantallas: en el menú, cada grupo enseña sus secciones (las familias) con un título, y debajo CADA pantalla con su
// renglón, su nombre y lo que hace. Menú → grupo → pantalla. Lo que no es de ninguna familia (o es la única que ese
// perfil tiene de la suya) va primero, sin título.
export function menuPorSecciones(rol, prefs) {
  return menuDe(rol, prefs).map(g => {
    const sueltas = [], secciones = [], vistas = new Set();
    for (const x of g.funciones) {
      const f = familiaDe(x.id);
      if (f && vistas.has(f)) continue;
      const dentro = f ? f.miembros.map(m => g.funciones.find(y => y.id === m.id)).filter(Boolean) : [];
      if (dentro.length < 2) { sueltas.push(x); continue; }
      vistas.add(f);
      secciones.push({ id: f.nombre, titulo: f.nombre, funciones: dentro });
    }
    return { ...g, secciones: [...(sueltas.length ? [{ id: "sueltas", titulo: null, funciones: sueltas }] : []), ...secciones] };
  });
}

// Con qué abre cada perfil antes de que la persona acomode nada.
export const DE_FABRICA = {
  admin: { barra: ["contabilidad", "nomina", "inventario"], inicio: ["arranque", "papeles", "registrar-actividad", "aldia", "corrida", "pase-lista"] },
  encargado: { barra: ["checador", "eldia", "tareas"], inicio: ["eldia", "checador", "cuadrillas-dia", "jornadas", "registrar-actividad", "pase-lista", "entregas", "solicitudes", "corrida"] },
  trabajador: { barra: ["mis", "compras", "reporte"], inicio: [] },
  cuadrilla: { barra: ["mis", "compras", "reporte"], inicio: [] },
  externo: { barra: ["mis", "reporte"], inicio: [] },
  agronomo: { barra: ["aplicaciones", "panel-parcelas", "indicaciones"], inicio: ["aplicaciones", "indicaciones", "calendario", "compras-insumos", "solicitudes", "variedades"] },
  bodega: { barra: [], inicio: [] },
  dueno: { barra: ["panel-financiero", "reportes", "panel-parcelas"], inicio: ["panel-financiero", "visitas", "tareas", "solicitudes", "mano-obra", "reportes", "panel-parcelas"] },
  finanzas: { barra: ["contabilidad", "nomina", "solicitudes"], inicio: ["contabilidad", "mano-obra", "corrida", "nomina", "panel-financiero", "embarque", "terminados"] },
};

// A qué se dedica más cada administrador. Los dos superadministradores pueden
// lo mismo, pero no hacen lo mismo: uno lleva los números y el otro el rancho.
// Escoger uno cambia con qué abre y en qué orden salen los grupos. Nada más.
export const ENFOQUES = [
  { id: "dinero", nombre: "Los números", sub: "Pólizas, movimientos, conciliar",
    barra: ["contabilidad", "nomina", "banco"],
    inicio: ["arranque", "mano-obra", "papeles", "banco", "contpaqi", "socios", "aldia", "deudas", "nomina", "reportes"],
    orden: ["dinero", "almacen", "gente", "ajo", "campo", "control"] },
  { id: "campo", nombre: "El rancho", sub: "Actividades, gente, comprobantes",
    barra: ["checador", "eldia", "papeles"],
    inicio: ["arranque", "eldia", "checador", "cuadrillas-dia", "jornadas", "mano-obra", "registrar-actividad", "pase-lista", "papeles", "entregas", "tareas"],
    orden: ["campo", "gente", "almacen", "ajo", "dinero", "control"] },
  { id: "bodega", nombre: "La bodega", sub: "Corrida, estibas, embarques",
    barra: ["corrida", "embarque", "inventario"],
    inicio: ["arranque", "corrida", "estibas", "terminados", "embarque", "consignaciones", "comercializacion", "pase-lista"],
    orden: ["ajo", "almacen", "gente", "dinero", "campo", "control"] },
  { id: "todo", nombre: "De todo un poco", sub: "Lo dejo como viene",
    barra: null, inicio: null, orden: null },
];
export const PERFILES_CON_ENFOQUE = ["admin"];
const enfoqueDe = (rol, prefs) => (PERFILES_CON_ENFOQUE.includes(rol) && ENFOQUES.find(e => e.id === prefs?.enfoque)) || null;
// ¿Hay que preguntarle a qué se dedica? Sólo a quien aplica y todavía no contesta.
export const faltaEnfoque = (rol, prefs) => PERFILES_CON_ENFOQUE.includes(rol) && !ENFOQUES.some(e => e.id === prefs?.enfoque);
// Con qué abre esta persona si no ha acomodado nada: lo de su enfoque, o lo de su perfil.
const fabricaDe = (rol, prefs) => {
  const e = enfoqueDe(rol, prefs), d = DE_FABRICA[rol] || { barra: [], inicio: [] };
  return { barra: e?.barra || d.barra, inicio: e?.inicio || d.inicio };
};
// Escoger enfoque acomoda de nuevo el inicio y la barra con lo de ese trabajo.
export const elegirEnfoque = (prefs, id) => (ENFOQUES.some(e => e.id === id) ? { ...prefs, enfoque: id, barra: null, inicio: null } : prefs);

export const TOPE_BARRA = 3;     // más Inicio y Menú: cinco botones, lo que cabe en un teléfono

// ── «+ REGISTRAR» (Luis, 17 dic: «que no se sabe dónde hacer nada ni qué hacer dónde»). UN botón en medio de la barra
// de abajo, en toda la app, con TODO lo que esa persona puede registrar, dicho como se dice («Un riego», «Un gasto»).
// Cada renglón abre la MISMA captura de siempre: no hay otra forma de guardar nada. Sólo sale lo que su perfil puede
// abrir. Con el botón en medio, a la barra le caben dos accesos además de Inicio y Menú (cinco botones en total).
export const REGISTRAR = [
  { grupo: "En el campo", que: "El trabajo de hoy", sub: "Quién trabajó dónde, por cortes", pagina: "eldia", tab: "cortes" },
  { grupo: "En el campo", que: "El trabajo de ayer", sub: "La misma tabla, con el día de ayer", pagina: "eldia", tab: "cortes", ayer: true },
  { grupo: "En el campo", que: "Una actividad con insumos o máquina", sub: "Una por una", pagina: "registrar-actividad" },
  { grupo: "En el campo", que: "Una aplicación", sub: "Fertirriego o tratamiento", pagina: "aplicaciones" },
  { grupo: "En el campo", que: "Un riego", sub: "Horas de bomba", pagina: "riego" },
  { grupo: "En el campo", que: "Una revisión de parcela", sub: "Con fotos", pagina: "visitas" },
  { grupo: "En el campo", que: "Se descompuso una máquina", sub: "Tractor, camioneta, trilladora…", pagina: "maquinas", tab: "descompuso" },
  { grupo: "En el campo", que: "Lo que salió por báscula", sub: "Pesadas y categorías", pagina: "salidas" },
  { grupo: "En el campo", que: "Un problema en el cultivo", sub: "Una incidencia", pagina: "reporte" },
  { grupo: "Gente", que: "Una tarea para alguien", sub: "Encargos y pendientes", pagina: "tareas" },
  { grupo: "Gente", que: "Una cuadrilla del día", sub: "Quién vino y cómo cobran", pagina: "cuadrillas-dia" },
  { grupo: "Gente", que: "Un pago al personal", sub: "La semana de cada quien", pagina: "nomina" },
  { grupo: "Dinero", que: "Un gasto o un ingreso", sub: "Lo que entra y lo que sale", pagina: "contabilidad" },
  { grupo: "Dinero", que: "Una salida de caja chica", sub: "Con qué fue", pagina: "caja" },
  { grupo: "Dinero", que: "Un ticket o una factura", sub: "Con foto o el XML", pagina: "papeles" },
  { grupo: "Almacén y compras", que: "Pedir una compra", sub: "Lo que hace falta", pagina: "solicitudes" },
  { grupo: "Almacén y compras", que: "Un insumo que ya se compró", sub: "Entra al almacén", pagina: "compras-insumos" },
  { grupo: "Almacén y compras", que: "Una entrega del almacén", sub: "Quién se lleva qué", pagina: "entregas" },
  { grupo: "Bodega y ajo", que: "Una corrida de ajo", sub: "Encajado por calibre", pagina: "corrida" },
  { grupo: "Bodega y ajo", que: "Una venta en la bodega", sub: "Punto de venta", pagina: "pos" },
];
export const PERFILES_CON_REGISTRAR = ["admin", "encargado", "agronomo", "dueno", "finanzas"];
// Lo que ESTA persona puede registrar, por grupo y en orden.
export function paraRegistrar(rol) {
  if (!PERFILES_CON_REGISTRAR.includes(rol)) return [];
  const ok = new Set(permitidas(rol)); const grupos = [];
  for (const x of REGISTRAR.filter(x => ok.has(x.pagina))) {
    const g = grupos.find(g => g.grupo === x.grupo) || (grupos.push({ grupo: x.grupo, cosas: [] }), grupos[grupos.length - 1]);
    g.cosas.push(x);
  }
  return grupos;
}
export const conRegistrar = (rol) => paraRegistrar(rol).reduce((n, g) => n + g.cosas.length, 0) >= 2;
export const topeBarra = (rol) => (conRegistrar(rol) ? 2 : TOPE_BARRA);
export const TOPE_INICIO = 12;

export const RENOMBRADAS = { dictado: "chat" };

// ── RETIRADAS DEL MENÚ (Luis, 17 dic: «hay demasiadas pantallas una dentro de otra y muchas hacen exactamente lo mismo») ──
// Cada una tiene a dónde se fue lo que hacía. Ya no salen en el menú, en las pestañas, en el buscador, en la barra ni en
// el inicio: quien la tenía anclada se queda con la de destino. NO se borró ningún dato: lo que se capturó ahí sigue
// contando. Para registrar el día se queda la tabla por cortes (El día), que ya hacía lo de Registro de varios y lo de
// Equipos de trabajo. Una pantalla sólo se retira para quien puede abrir su destino (a Dirección, que no tiene el punto
// de venta, la Caja de la bodega se le queda).
export const RETIRADAS = {
  "registro-masivo": "eldia",
  reparto: "eldia",
  asistencia: "pase-lista",
  resumen: "panel-financiero",
  proyeccion: "panel-financiero",
  operacion: "panel-parcelas",
  "caja-bodega": "pos",
};
// ¿Cómo vamos? junta lo que eran tres pantallas. A cada perfil le salen SÓLO las partes que ya veía: la semana (lo que
// era Resumen), el año (lo que era ¿Cómo vamos?) y lo que viene (lo que era Semana: el pago estimado del personal, que
// al agrónomo no se le enseña). Hay prueba de que esto coincide con lo que cada perfil podía abrir.
export const PARTES_DE_COMO_VAMOS = { admin: ["semana", "anio", "viene"], dueno: ["semana", "anio"], agronomo: ["anio"], finanzas: ["viene"] };
export const destinoDe = (rol, id) => { const d = RETIRADAS[id]; return d && (PANTALLAS_DE[rol] || []).includes(d) ? d : null; };
const permitidas = (rol) => (PANTALLAS_DE[rol] || []).filter(id => !destinoDe(rol, id));
const limpiar = (lista, rol, tope) => {
  const ok = new Set(permitidas(rol)); const vistos = new Set(); const sale = [];
  // «Dile a la app» ya vive dentro de Mensajes: quien lo tenía anclado conserva el lugar, ahora con Mensajes.
  for (const viejo of Array.isArray(lista) ? lista : []) {
    const id = destinoDe(rol, RENOMBRADAS[viejo] || viejo) || RENOMBRADAS[viejo] || viejo;
    if (ok.has(id) && FUNCIONES[id] && !vistos.has(id)) { vistos.add(id); sale.push(id); }
  }
  return sale.slice(0, tope);
};
const conDatos = (ids) => ids.map(id => ({ id, ...FUNCIONES[id] }));

// El menú completo de una persona: los grupos en SU orden, sin grupos vacíos,
// y cada uno dice si la persona lo escondió.
export function menuDe(rol, prefs) {
  const ok = new Set(permitidas(rol));
  const orden = enfoqueDe(rol, prefs)?.orden;
  const escondidos = new Set(Array.isArray(prefs?.ocultos) ? prefs.ocultos : []);
  const grupos = orden ? [...GRUPOS].sort((a, b) => orden.indexOf(a.id) - orden.indexOf(b.id)) : GRUPOS;
  return grupos
    .map(g => ({ ...g, oculto: escondidos.has(g.id), funciones: Object.keys(FUNCIONES).filter(id => FUNCIONES[id].grupo === g.id && ok.has(id)).map(id => ({ id, ...FUNCIONES[id] })) }))
    .filter(g => g.funciones.length > 0);
}
// Esconder o volver a enseñar un grupo. Nunca se pueden esconder todos.
export function alternarGrupo(rol, prefs, grupo) {
  const todos = menuDe(rol, prefs).map(g => g.id);
  if (!todos.includes(grupo)) return { prefs, dice: "" };
  const ya = (Array.isArray(prefs?.ocultos) ? prefs.ocultos : []).filter(g => todos.includes(g));
  if (ya.includes(grupo)) return { prefs: { ...prefs, ocultos: ya.filter(g => g !== grupo) }, dice: "" };
  if (ya.length >= todos.length - 1) return { prefs, dice: "Tiene que quedar al menos un grupo a la vista." };
  return { prefs: { ...prefs, ocultos: [...ya, grupo] }, dice: "" };
}

// Buscar sin acentos ni mayúsculas, en el nombre y en la descripción.
const plano = (t) => String(t || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
export function buscarEnMenu(rol, texto) {
  const q = plano(texto);
  if (!q) return [];
  return conDatos(permitidas(rol).filter(id => FUNCIONES[id] && (plano(FUNCIONES[id].nombre).includes(q) || plano(FUNCIONES[id].sub).includes(q))));
}

// ── Las tarjetas del inicio que cada quien puede quitar (Luis, 5 dic: «una forma de quitar las tarjetas esas… o de
// encontrarlas una vez que las quitas») ──
// «Para empezar» y «AgroGestión te pregunta» salen solas en el inicio. Quitar una NO apaga ni borra nada: deja de salir
// en el inicio de ESA persona, y se vuelve a poner desde «Tus accesos» o desde el menú. Es parte de su acomodo: la sigue
// a cualquier aparato donde entre con su cuenta. Una tarjeta nueva que se pueda quitar se da de alta aquí.
export const TARJETAS = {
  empezar: { nombre: "Para empezar", icono: "🏁", sub: "Por dónde se empieza: lo de hoy, los PIN y las parcelas", perfiles: ["admin"] },
  preguntas: { nombre: "AgroGestión te pregunta", icono: "💬", sub: "Lo que le falta saber a la app, una pregunta a la vez", perfiles: ["admin", "agronomo"] },
  hoy: { nombre: "El trabajo de hoy", icono: "📋", sub: "La tabla de hoy y los días de la semana que faltan de registrar", perfiles: ["admin"] },
  explicar: { nombre: "Lo que falta explicar", icono: "🔍", sub: "Caja, almacén, tiempo e importes que nadie ha explicado, en un solo lugar", perfiles: ["admin"] },
  clima: { nombre: "El clima", icono: "🌦", sub: "Lluvia, temperatura, viento y heladas de los próximos días", perfiles: ["admin", "dueno", "agronomo", "encargado"] },
};
const quitadasDe = (p) => (Array.isArray(p?.quitadas) ? [...new Set(p.quitadas.filter(id => TARJETAS[id]))] : []);
export const estaQuitada = (prefs, id) => quitadasDe(prefs).includes(id);
export const quitarTarjeta = (prefs, id) => (!TARJETAS[id] || estaQuitada(prefs, id) ? prefs : { ...prefs, quitadas: [...quitadasDe(prefs), id] });
export const ponerTarjeta = (prefs, id) => (estaQuitada(prefs, id) ? { ...prefs, quitadas: quitadasDe(prefs).filter(x => x !== id) } : prefs);
// Lo que se le ofrece VOLVER A PONER: lo que esta persona quitó, es de su perfil y HOY tendría algo que decir. Una
// tarjeta que no enseñaría nada no se ofrece: ponerla y que no salga nada es peor que no ofrecerla.
// `estado` lo arma quien tiene los datos: { preguntas: cuántas hay por contestar, delCampo: si ninguna es suya,
// empezar: si todavía no hay ningún día de trabajo registrado, hoy: si ya hay alguno y hay gente dada de alta }.
export function tarjetasPorVolver(rol, prefs, estado = {}) {
  return Object.keys(TARJETAS).filter(id => estaQuitada(prefs, id) && TARJETAS[id].perfiles.includes(rol)).map(id => {
    if (id !== "preguntas") return estado[id] ? { id, ...TARJETAS[id], dice: TARJETAS[id].sub } : null;
    const n = Math.max(0, Math.floor(Number(estado.preguntas) || 0));
    if (!n) return null;
    const cuantas = n === 1 ? "1 pregunta" : `${n} preguntas`;
    return { id, ...TARJETAS[id], dice: estado.delCampo ? `Tiene ${cuantas} del campo, por si las sabes` : `Tiene ${cuantas} para ti` };
  }).filter(Boolean);
}
// Buscando en el menú también se encuentran («preguntas», «empezar»).
export const buscarTarjetas = (lista, texto) => { const q = plano(texto); return q ? (lista || []).filter(t => plano(t.nombre).includes(q) || plano(t.dice).includes(q)) : []; };

// Las preferencias de UNA persona. `null` en barra/inicio = todavía no acomoda
// nada y se le enseña lo de fábrica de su perfil; una lista vacía es SU decisión.
export const prefsVacias = () => ({ barra: null, inicio: null, enfoque: null, ocultos: [], quitadas: [], cuando: null, uso: {}, vistos: {}, sinTutoriales: false });
export function prefsDe(todas, quien) {
  const p = (todas && quien && todas[quien]) || {};
  return {
    barra: Array.isArray(p.barra) ? p.barra : null, inicio: Array.isArray(p.inicio) ? p.inicio : null,
    enfoque: typeof p.enfoque === "string" ? p.enfoque : null, ocultos: Array.isArray(p.ocultos) ? p.ocultos : [],
    quitadas: quitadasDe(p),
    cuando: typeof p.cuando === "string" ? p.cuando : null, uso: p.uso && typeof p.uso === "object" ? p.uso : {},
    // Los tutoriales (src/tutoriales.js): qué versión vio de cada pantalla y si los apagó.
    vistos: p.vistos && typeof p.vistos === "object" && !Array.isArray(p.vistos) ? p.vistos : {}, sinTutoriales: p.sinTutoriales === true,
  };
}
export const conPrefs = (todas, quien, prefs) => (quien ? { ...(todas || {}), [quien]: prefs } : (todas || {}));

export const ancladasDe = (rol, prefs) => limpiar(prefs?.inicio ?? fabricaDe(rol, prefs).inicio, rol, TOPE_INICIO);
export const enBarraDe = (rol, prefs) => limpiar(prefs?.barra ?? fabricaDe(rol, prefs).barra, rol, topeBarra(rol));

// En la barra de abajo el nombre va corto: caben unas diez letras.
const CORTOS = {
  contabilidad: "Finanzas", parcelas: "Parcelas", equipo: "Fichas", personal: "Préstamos", deudas: "Deudas",
  "registrar-actividad": "Registrar", "registro-masivo": "Varios", "panel-parcelas": "Parcelas", "rendimiento-parcelas": "Rendimiento",
  "reporte-variedades": "Comparar", solicitudes: "Compras", compras: "Compras", "compras-insumos": "Compra", "aprobacion-externos": "Externos",
  "panel-financiero": "Dinero", "pase-lista": "Lista", credenciales: "Credencial", reparto: "Equipos", entregas: "Entregas", vales: "Conteo", "cuadrillas-dia": "Cuadrillas", "mano-obra": "M. de obra", corrida: "Corrida", terminados: "Terminado", embarque: "Camión",
  comercializacion: "Ventas", nomina: "Pagos", "subir-nube": "Subir", consignaciones: "Por cobrar", proveedores: "Proveed.",
  mis: "Mis días", fito: "Fito", caja: "Caja", indicaciones: "Indicar",
};
// La barra de abajo: lo que la persona escogió (Inicio y Menú los pone la app).
export function barraDe(rol, prefs) {
  return conDatos(enBarraDe(rol, prefs)).map(x => ({ ...x, corto: CORTOS[x.id] || x.nombre }));
}
// ¿Le hace falta el botón de Menú? Sólo si tiene más pantallas de las que ya están en su barra.
export const necesitaMenu = (rol, prefs) => permitidas(rol).length > enBarraDe(rol, prefs).length;

// Anclar o soltar del inicio. Devuelve prefs nuevas; nunca muta.
export function alternarInicio(rol, prefs, id) {
  if (!permitidas(rol).includes(id) || !FUNCIONES[id]) return { prefs, dice: "" };
  const ya = ancladasDe(rol, prefs);
  if (ya.includes(id)) return { prefs: { ...prefs, inicio: ya.filter(x => x !== id) }, dice: "" };
  if (ya.length >= TOPE_INICIO) return { prefs, dice: `En el inicio caben ${TOPE_INICIO}. Quita uno para poner otro.` };
  return { prefs: { ...prefs, inicio: [...ya, id] }, dice: "" };
}
export function alternarBarra(rol, prefs, id) {
  if (!permitidas(rol).includes(id) || !FUNCIONES[id]) return { prefs, dice: "" };
  const ya = enBarraDe(rol, prefs);
  if (ya.includes(id)) return { prefs: { ...prefs, barra: ya.filter(x => x !== id) }, dice: "" };
  if (ya.length >= topeBarra(rol)) return { prefs, dice: `En la barra de abajo caben ${topeBarra(rol)}, además de Inicio${conRegistrar(rol) ? ", Registrar" : ""} y Menú. Quita uno para poner otro.` };
  return { prefs: { ...prefs, barra: [...ya, id] }, dice: "" };
}
// Subir o bajar un acceso anclado (dir = -1 sube, +1 baja).
export function moverEnInicio(rol, prefs, id, dir) {
  const ya = ancladasDe(rol, prefs); const i = ya.indexOf(id); const j = i + dir;
  if (i < 0 || j < 0 || j >= ya.length) return prefs;
  const n = [...ya]; [n[i], n[j]] = [n[j], n[i]];
  return { ...prefs, inicio: n };
}
export const volverALoDeFabrica = (prefs) => ({ ...prefs, barra: null, inicio: null, ocultos: [], quitadas: [] });

// Cada vez que se abre una pantalla del menú, se cuenta. Sólo eso: cuántas
// veces y cuándo fue la última. No se guarda qué se hizo adentro.
export function anotarUso(prefs, id, cuando) {
  if (!FUNCIONES[id]) return prefs;
  const antes = prefs.uso?.[id] || { n: 0 };
  return { ...prefs, uso: { ...(prefs.uso || {}), [id]: { n: (antes.n || 0) + 1, ult: cuando } } };
}

// "Lo que más usas": lo más abierto que NO está ya anclado ni en la barra.
// Con menos de 3 aperturas no sale: una vez por curiosidad no es costumbre.
export function masUsadas(rol, prefs, cuantas = 4) {
  const fuera = new Set([...ancladasDe(rol, prefs), ...enBarraDe(rol, prefs)]);
  const ok = new Set(permitidas(rol));
  const ids = Object.entries(prefs?.uso || {})
    .filter(([id, u]) => ok.has(id) && FUNCIONES[id] && !fuera.has(id) && (u?.n || 0) >= 3)
    .sort((a, b) => (b[1].n - a[1].n) || String(b[1].ult || "").localeCompare(String(a[1].ult || "")))
    .slice(0, cuantas).map(([id]) => id);
  return conDatos(ids);
}

export const ancladasConDatos = (rol, prefs) => conDatos(ancladasDe(rol, prefs));

// ── Que el acomodo siga a la persona de un aparato a otro ──────────────────
// El acomodo (inicio, barra, enfoque, grupos escondidos) lleva la hora en que
// se cambió: gana el más reciente, entero, no una mezcla de los dos. El uso sí
// se junta: de cada pantalla se queda la cuenta más alta.
export const sellarAcomodo = (prefs, cuando) => ({ ...prefs, cuando });
const acomodoDe = (p) => ({ barra: p.barra, inicio: p.inicio, enfoque: p.enfoque, ocultos: p.ocultos, quitadas: p.quitadas, sinTutoriales: p.sinTutoriales, cuando: p.cuando });
// Lo visto de cada tutorial se JUNTA entre aparatos (`juntarVistos`: de cada pantalla, la versión más alta).
export function mezclarPrefs(local, nube) {
  const l = prefsDe({ x: local }, "x"), n = prefsDe({ x: nube }, "x");
  const ganaNube = !!n.cuando && (!l.cuando || n.cuando > l.cuando);
  const uso = { ...n.uso };
  for (const [id, u] of Object.entries(l.uso)) {
    const o = uso[id];
    uso[id] = !o || (u?.n || 0) >= (o?.n || 0) ? u : o;
  }
  return { ...acomodoDe(ganaNube ? n : l), uso, vistos: juntarVistos(l.vistos, n.vistos) };
}
// ¿Hay algo que valga la pena subir? El puro uso no: se sube cuando cambie el acomodo
// o cuando ya se juntó suficiente.
export const mismoAcomodo = (a, b) => { const x = prefsDe({ x: a }, "x"), y = prefsDe({ x: b }, "x"); return JSON.stringify(acomodoDe(x)) === JSON.stringify(acomodoDe(y)) && JSON.stringify(x.vistos) === JSON.stringify(y.vistos); };

// ════════════════════════════════════════════════════════════════════════
//  ARRANQUE LIMPIO — con qué empieza la operación, y con qué no
//
//  La base nueva empieza SIN movimientos. Lo único que puede venir de antes
//  son CATÁLOGOS (trabajadores, parcelas, proveedores...), y sólo los que Luis
//  y Migue aprueben uno por uno. Aquí están las reglas, puras y probadas:
//
//   · candidatosDeCatalogo — de un respaldo viejo saca SÓLO catálogos, sin PIN,
//     sin contraseñas, sin existencias, sin costos; junta repetidos y marca lo
//     que huele a prueba. No decide: propone y dice por qué duda.
//   · catalogoAprobado — convierte lo que la persona marcó "sí" en registros
//     nuevos, con id nuevo, sin PIN, y con la constancia de quién lo aprobó.
//   · revisarConteoInicial / revisarSaldoInicial — el inventario y los saldos
//     de arranque no se copian ni se inventan: se cuentan y se documentan.
// ════════════════════════════════════════════════════════════════════════
import { aCentavos, enPlural } from "./calculos.js";

// Lo único que puede venir de antes, y qué columnas de cada uno.
// Lo que no está aquí NO se copia (PIN, existencias, costos, saldos, fotos).
export const CATALOGOS_QUE_PUEDEN_VENIR = {
  ranchos:      ["nombre", "hectareas", "lat", "lng"],
  parcelas:     ["nombre", "ubicacionId", "hectareas", "cultivo", "lat", "lng"],
  cultivos:     ["nombre", "variedad", "emoji"],
  trabajadores: ["nombre", "categoria", "codigoNomina", "sueldo_dia"],
  encargados:   ["nombre", "sueldo_dia"],
  agronomos:    ["nombre"],
  cuadrillas:   ["nombre", "miembros", "flete_dia"],
  maquinaria:   ["nombre", "tipo", "marca", "modelo", "placas", "serie"],
  proveedores:  ["nombre", "rfc", "telefono", "giro"],
  inventario:   ["nombre", "cat", "unidad", "ingredienteActivo", "reentradaDias", "carenciaDias"],  // el artículo, NO cuánto hay ni cuánto costó
};
// Jamás viajan, estén donde estén.
const PROHIBIDOS = /^(pin|password|contrasena|clave|token|hash|pin_.*|existencia|costo_unit|saldo|foto|ticket)$/i;

const normal = (s) => String(s == null ? "" : s).normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase().replace(/\s+/g, " ").trim();
const HUELE_A_PRUEBA = /\b(PRUEBA|TEST|DEMO|EJEMPLO|XXX+|ASDF?|QWERTY|BORRAR|FULANO|N\/A)\b|^(.)\2{2,}$|^\d+$/;

// Por qué dudar de un renglón. Vacío = no hay motivo a la vista (eso no lo
// vuelve verdadero: lo decide quien conoce el rancho).
export function dudasDe(tabla, fila) {
  const dudas = [];
  const n = normal(fila.nombre);
  if (!n) dudas.push("no tiene nombre");
  else if (n.length < 3) dudas.push("el nombre es demasiado corto");
  else if (HUELE_A_PRUEBA.test(n)) dudas.push("el nombre parece de prueba");
  if ((tabla === "trabajadores" || tabla === "encargados") && fila.sueldo_dia != null) {
    const s = Number(fila.sueldo_dia);
    if (!(s > 0)) dudas.push("sueldo en cero");
    else if (s < 100 || s > 3000) dudas.push(`sueldo fuera de lo usual (${s})`);
  }
  if (tabla === "parcelas" && !(Number(fila.hectareas) > 0)) dudas.push("sin hectáreas");
  return dudas;
}

// De una o varias fuentes viejas (respaldos de teléfonos, la lista que venía
// escrita en el código) arma la hoja de candidatos. `fuentes` = [{ nombre, datos }].
export function candidatosDeCatalogo(fuentes) {
  const hoja = [];
  for (const [tabla, columnas] of Object.entries(CATALOGOS_QUE_PUEDEN_VENIR)) {
    const porNombre = new Map();
    for (const f of fuentes || []) {
      for (const r of (f.datos && Array.isArray(f.datos[tabla]) ? f.datos[tabla] : [])) {
        if (!r || typeof r !== "object") continue;
        const limpio = {};
        for (const c of columnas) if (!PROHIBIDOS.test(c) && r[c] !== undefined && r[c] !== null && r[c] !== "") limpio[c] = r[c];
        const llave = normal(limpio.nombre) || `(sin nombre ${porNombre.size + 1})`;
        const previo = porNombre.get(llave);
        if (!previo) { porNombre.set(llave, { tabla, ...limpio, fuentes: [f.nombre], versiones: [limpio] }); continue; }
        if (!previo.fuentes.includes(f.nombre)) previo.fuentes.push(f.nombre);
        previo.versiones.push(limpio);
      }
    }
    for (const c of porNombre.values()) {
      const dudas = dudasDe(tabla, c);
      // El mismo nombre con datos distintos en dos fuentes: no se elige uno, se dice.
      const distintos = columnas.filter(col => col !== "nombre" && new Set(c.versiones.map(v => JSON.stringify(v[col] ?? null))).size > 1);
      if (distintos.length) dudas.push(`aparece con datos distintos en: ${distintos.join(", ")}`);
      const { versiones, ...fila } = c;
      hoja.push({ ...fila, veces: versiones.length, dudas, entra: "", correccion: "" });   // "entra" lo llena una persona
    }
  }
  return hoja;
}

// Lo que la persona aprobó, listo para entrar. Sólo lo marcado "sí"
// expresamente: una casilla en blanco es NO.
export function catalogoAprobado(hoja, { aprobadoPor, fecha, espacio, nuevoId }) {
  if (!aprobadoPor || !fecha) return { ok: false, dice: "Falta quién aprueba y en qué fecha.", registros: {} };
  const registros = {}, fuera = [];
  for (const fila of hoja || []) {
    const si = /^(s[ií]|x|✓|1|true)$/i.test(String(fila.entra || "").trim());
    if (!si) { fuera.push(fila); continue; }
    const columnas = CATALOGOS_QUE_PUEDEN_VENIR[fila.tabla];
    if (!columnas) { fuera.push(fila); continue; }
    const r = { id: nuevoId(fila.tabla) };
    for (const c of columnas) if (!PROHIBIDOS.test(c) && fila[c] !== undefined && fila[c] !== "") r[c] = fila[c];
    if (String(fila.correccion || "").trim()) r.nombre = String(fila.correccion).trim();
    if (!normal(r.nombre)) { fuera.push(fila); continue; }
    r.origen = { de: "catálogo validado", aprobadoPor, fecha, fuentes: fila.fuentes || [] };
    if (espacio) r._espacio = espacio;
    if (fila.tabla === "inventario") { r.existencia = 0; r.costo_unit = 0; }   // cuánto hay lo dice el conteo, no un respaldo
    (registros[fila.tabla] = registros[fila.tabla] || []).push(r);
  }
  // Las parcelas son de un rancho. Si se aprobó UNO solo, son de ése; si hay
  // varios (o ninguno) no se adivina: quedan sin rancho y se asignan en la app.
  const unRancho = (registros.ranchos || []).length === 1 ? registros.ranchos[0].id : null;
  let parcelasSinRancho = 0;
  for (const p of registros.parcelas || []) { if (unRancho) p.ranchoId = unRancho; else parcelasSinRancho++; }
  return { ok: true, registros, entran: Object.values(registros).reduce((s, l) => s + l.length, 0), fuera: fuera.length, parcelasSinRancho, dice: "" };
}

/* ════════════ CON QUÉ SE ABRE ════════════ */

// El inventario inicial sale de un conteo físico. Sin fecha, lugar y
// responsable no es un conteo: es un número que alguien escribió.
export function revisarConteoInicial({ fecha, ubicacion, responsable, renglones }) {
  const falta = [];
  if (!fecha) falta.push("la fecha del conteo");
  if (!String(ubicacion || "").trim()) falta.push("dónde se contó");
  if (!String(responsable || "").trim()) falta.push("quién contó");
  const filas = (renglones || []).filter(r => r && r.insumoId);
  if (filas.length === 0) falta.push("al menos un artículo contado");
  const malos = filas.filter(r => r.contado === "" || r.contado == null || !(Number(r.contado) >= 0));
  if (malos.length) falta.push(enPlural(`${malos.length} artículo(s) sin cantidad contada (cero se escribe: 0)`));
  return { ok: falta.length === 0, falta, dice: falta.length ? `Falta: ${falta.join("; ")}.` : "" };
}

// El saldo inicial de una bolsa (banco, tarjeta, efectivo): con fecha de
// corte, responsable y evidencia. Sin evidencia se puede GUARDAR —un saldo sin
// papel sigue siendo mejor que ninguno— pero queda marcado y no se disfraza.
export function revisarSaldoInicial({ bolsaId, fechaCorte, monto, responsable, evidencia }) {
  const falta = [];
  if (!bolsaId) falta.push("de qué cuenta o caja es");
  if (!fechaCorte) falta.push("la fecha de corte");
  if (monto === "" || monto == null || !Number.isFinite(Number(monto))) falta.push("el saldo (si es cero, se escribe 0)");
  if (!String(responsable || "").trim()) falta.push("quién lo captura");
  const sinEvidencia = !evidencia;
  return {
    ok: falta.length === 0, falta, sinEvidencia,
    centavos: falta.length === 0 ? aCentavos(Number(monto)) : null,
    dice: falta.length ? `Falta: ${falta.join("; ")}.`
      : sinEvidencia ? "Se guarda, pero SIN evidencia: queda marcado así hasta que se adjunte el estado de cuenta o el arqueo." : "",
  };
}

// ¿Este registro es de antes o de después del inicio oficial?
export function respectoAlInicio(fechaRegistro, inicio) {
  if (!inicio) return { seSabe: false, dice: "Todavía no se declara la fecha de inicio de operaciones." };
  if (!fechaRegistro) return { seSabe: false, dice: "El registro no trae fecha." };
  return { seSabe: true, antes: fechaRegistro < inicio, dice: fechaRegistro < inicio ? `Es anterior al inicio de operaciones (${inicio}).` : "" };
}

// ── QUÉ FALTA PARA ARRANCAR, CON NOMBRE ────────────────────────────────────────────────────────────────────────────
// No decide nada: enseña lo que cada parcela y cada persona todavía no tiene, para que se llene de una sentada.
// Una parcela con ciclo registrado ya dice su cultivo (el del ciclo); sin PIN una persona no entra ni checa con PIN;
// sin fecha de ingreso no se le pueden calcular prestaciones (y eso no es un cero: es «no se puede calcular»).
const deAlta = (lista) => (Array.isArray(lista) ? lista : []).filter(p => p && p.activo !== false && !p._porBaja && !p.cancelado);
export function queFalta({ parcelas = [], siembras = [], trabajadores = [], encargados = [] } = {}) {
  const conCiclo = new Set((siembras || []).filter(s => s && !s.cancelado).map(s => s.parcelaId));
  const deParcelas = deAlta(parcelas).map(p => {
    const falta = [];
    if (!(Number(p.hectareas) > 0)) falta.push("hectáreas");
    if (!String(p.cultivo || "").trim() && !conCiclo.has(p.id)) falta.push("cultivo");
    return { id: p.id, nombre: p.nombre || "", falta };
  }).filter(x => x.falta.length);
  const persona = (sec) => (p) => {
    const falta = [];
    if (String(p.pin ?? "").trim() === "") falta.push("PIN");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(p.fechaIngreso || ""))) falta.push("fecha de ingreso");
    if (!(Number(p.sueldo_dia) > 0) && !(Number(p.sueldo_semana) > 0)) falta.push("sueldo");
    return { id: p.id, sec, nombre: p.nombre || "", falta };
  };
  const dePersonas = [...deAlta(trabajadores).map(persona("trabajadores")), ...deAlta(encargados).map(persona("encargados"))].filter(x => x.falta.length);
  const avisos = [];
  if (!deAlta(parcelas).length) avisos.push("Todavía no hay ninguna parcela dada de alta.");
  if (!deAlta(trabajadores).length) avisos.push("Todavía no hay ningún trabajador dado de alta.");
  if (!deAlta(encargados).length) avisos.push("Todavía no hay ningún encargado: sin encargado nadie liga un teléfono de campo ni pasa lista.");
  return { parcelas: deParcelas, personas: dePersonas, avisos, total: deParcelas.length + dePersonas.length + avisos.length };
}

// PARA EMPEZAR (4 dic: «los que deberían usarla son mis hermanos»). Un rancho con gente y parcelas dadas de alta pero sin
// ningún día de trabajo registrado abría en puros ceros, sin decir por dónde se empieza. Esto arma los pasos, en orden:
// primero lo de HOY (no pide nada antes: ni PIN, ni hectáreas), después lo que conviene ir llenando. No inventa pasos:
// cada uno sale de lo que falta de verdad. En cuanto hay un día de trabajo registrado ya no hay nada que decir aquí
// (lo que siga faltando vive en Arranque → «Qué falta»).
const TRABAJO = new Set(["asignacion", "destajo", "cuadrilla_dia"]);
export function paraEmpezar({ parcelas = [], siembras = [], trabajadores = [], encargados = [], eventos = [], actividades = [] } = {}) {
  const hayTrabajo = (eventos || []).some(e => e && TRABAJO.has(e.tipo) && (e.estado || "vigente") === "vigente")
    || (actividades || []).some(a => a && !a.cancelado && a.estado !== "rechazado");
  if (hayTrabajo) return { empezo: true, pasos: [] };
  const f = queFalta({ parcelas, siembras, trabajadores, encargados });
  const gente = deAlta(trabajadores).length + deAlta(encargados).length, tierras = deAlta(parcelas).length;
  const pasos = [];
  if (!gente) pasos.push({ id: "gente", titulo: "Da de alta a tu gente", dice: "Con su nombre y su sueldo basta para empezar.", pagina: "equipo" });
  if (!tierras) pasos.push({ id: "parcelas", titulo: "Da de alta tus parcelas", dice: "Con el nombre basta para empezar; las hectáreas y el cultivo pueden ir después.", pagina: "parcelas" });
  if (gente && tierras) pasos.push({ id: "hoy", titulo: "Registra el trabajo de hoy", dice: "Quién vino y en qué parcela anduvo, en una tabla. No hace falta que chequen ni llenar nada antes.", pagina: "eldia", tab: "cortes" });
  const sinPin = f.personas.filter(x => x.falta.includes("PIN")).length;
  if (sinPin) pasos.push({ id: "pin", titulo: `Ponle PIN a ${sinPin === 1 ? "1 persona" : `${sinPin} personas`}`, dice: "Para que chequen solas su entrada y su salida. La app los propone y saca la hoja para repartirlos.", pagina: "arranque", tab: "falta" });
  if (f.parcelas.length) pasos.push({ id: "tierras", titulo: `Completa ${f.parcelas.length === 1 ? "1 parcela" : `${f.parcelas.length} parcelas`}`, dice: "Hectáreas y cultivo: con eso el costo se ve por hectárea y por cultivo.", pagina: "arranque", tab: "falta" });
  return { empezo: false, pasos };
}

// PIN para quien no tiene: de cuatro números, que no lo tenga nadie más (ni de los que ya tienen ni de los propuestos)
// y que no sea de los que se adivinan (1234, 0000, 1111…). Sólo PROPONE: se guardan cuando una persona lo dice.
const ADIVINABLES = new Set(["1234", "4321", "0123", "2580", "1212", "6969"]);
export function proponerPines(ids = [], ocupados = [], azar = Math.random) {
  const usados = new Set((ocupados || []).map(x => String(x ?? "").trim()).filter(Boolean));
  const sale = {};
  for (const id of ids) {
    let pin = "", vueltas = 0;
    do {
      pin = String(Math.floor(azar() * 10000)).padStart(4, "0"); vueltas++;
    } while ((usados.has(pin) || ADIVINABLES.has(pin) || /^(\d)\1{3}$/.test(pin)) && vueltas < 500);
    if (vueltas >= 500) continue;      // no se encontró uno libre: se queda sin propuesta, no se repite uno
    usados.add(pin); sale[id] = pin;
  }
  return sale;
}

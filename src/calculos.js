// ============================================================
//  AgroGestión — Cálculos puros
//
//  Aquí vive lo que se puede probar sin abrir la app: dinero,
//  fechas, conversiones y cálculos chicos. Ninguna función de
//  este archivo toca la pantalla, el almacenamiento ni la red.
//
//  Por qué existe: mientras todo vivía dentro de App.jsx no se
//  podía llamar nada desde fuera, así que no se podía escribir
//  ni una prueba. Sacar estas funciones es lo que destapa eso.
//
//  Las pruebas están en src/calculos.test.js y se corren con
//  "npm test" (usa el corredor que ya trae node, sin instalar nada).
// ============================================================
import { unirCampos, leFaltanCampos } from "./campos.js";

/* ════════════ DINERO ════════════ */

// El dinero se guarda en pesos pero se OPERA en centavos enteros.
// Por qué: 0.1 + 0.2 en punto flotante da 0.30000000000000004. En un
// rancho que paga a destajo por kilo y reparte costos entre parcelas,
// ese sobrante se acumula hasta que la suma de las partes ya no da
// el total. En centavos enteros no hay sobrante que acumular.

// Pasa un monto en pesos a centavos enteros.
export const aCentavos = (monto) => Math.round((parseFloat(monto) || 0) * 100);

// Pasa centavos enteros de vuelta a pesos.
export const aPesos = (centavos) => (Math.round(centavos) || 0) / 100;

// Suma montos sin que se arrastre el error del punto flotante.
export const sumarDinero = (...montos) =>
  aPesos(montos.flat().reduce((s, m) => s + aCentavos(m), 0));

// Multiplica un precio por una cantidad y redondea al centavo.
// Ej: precio por caja × número de cajas, tarifa de destajo × unidades.
// El precio NO se redondea antes: 40,000 ml a $0.125 son $5,000, no $5,200 (redondearlo a $0.13 cobraba 4 % de más, y un
// precio de menos de medio centavo salía en cero). Se redondea una vez, al final. `toPrecision` quita el error del punto flotante.
export const multiplicarDinero = (monto, cantidad) =>
  aPesos(Math.round(Number(((parseFloat(monto) || 0) * (parseFloat(cantidad) || 0) * 100).toPrecision(13))));

// Reparte un monto entre varias partes según sus pesos relativos,
// y le da el sobrante a la última para que la suma cuadre EXACTA.
// Es el mismo patrón que ya usaba el reparto de la revoltura entre
// tarimas, subido aquí para que lo use todo el que reparta dinero.
// Devuelve un arreglo de montos en pesos, del mismo largo que "pesos".
export function repartirDinero(total, pesos) {
  const partes = (pesos || []).map(p => parseFloat(p) || 0);
  if (partes.length === 0) return [];
  const suma = partes.reduce((s, p) => s + p, 0);
  const totalCent = aCentavos(total);
  if (suma <= 0) {
    // Sin pesos con que repartir: todo a la primera, para no perder centavos.
    return partes.map((_, i) => (i === 0 ? aPesos(totalCent) : 0));
  }
  // El sobrante es para la última parte QUE PESA: a quien no le toca nada no le cae un centavo.
  let ultima = partes.length - 1;
  while (ultima > 0 && !(partes[ultima] > 0)) ultima--;
  const cent = partes.map((p, i) => (i === ultima ? 0 : Math.round(totalCent * (p / suma))));
  cent[ultima] = totalCent - cent.reduce((s, c) => s + c, 0); // el resto, para que cuadre al centavo
  // Un importe chico entre muchas partes (5 centavos entre 10): redondear cada una hacia arriba dejaba a la última en
  // NEGATIVO. Entonces se redondea lo acumulado: ninguna parte cambia de signo y la suma sigue exacta.
  if (cent[ultima] * totalCent < 0) {
    let va = 0, antes = 0;
    return partes.map(p => { va += p; const hasta = Math.round(totalCent * (va / suma)), c = hasta - antes; antes = hasta; return aPesos(c); });
  }
  return cent.map(aPesos);
}

// Formato de dinero para pantalla.
// Muestra centavos SOLO cuando los hay: así las pantallas siguen
// limpias ($12,400) pero un descuadre de centavos se ve ($12,400.03)
// en vez de quedar escondido por el redondeo.
export const fmt = (n) => {
  const cent = aCentavos(n);
  const conCentavos = cent % 100 !== 0;
  return new Intl.NumberFormat("es-MX", {
    style: "currency", currency: "MXN",
    minimumFractionDigits: conCentavos ? 2 : 0,
    maximumFractionDigits: conCentavos ? 2 : 0,
  }).format(aPesos(cent));
};

export const fmtN = (n) => new Intl.NumberFormat("es-MX").format(n || 0);
// Cuántos hay, en palabras: «1 día», «1,514 pagos». (Las pantallas decían «3342 movimiento(s)» y «1 días».)
export const cuantos = (n, uno, varios) => `${fmtN(n)} ${Number(n) === 1 ? uno : varios}`;
// UNA FRASE CON SUS DOS FORMAS: «${n} renglón(es) distinto(s)», «no se ha(n) contado», «no se [pudo|pudieron] leer». Se dice
// la que va con el número que lleva antes; si no lleva, con el que sigue («Se [leyó|leyeron] 1 mensaje(s)»); o con `n` si está en
// otra parte de la pantalla. No son la cuenta: el
// dinero, ni lo que va entre paréntesis o entre comillas («1 bono (Cosecha 2026)» es uno, no dos mil veintiséis). Lo
// escrito con sus dos formas nunca llega así a la pantalla: lo vigila `src/plurales.test.js`.
const SIN_ACENTO = { á: "a", é: "e", í: "i", ó: "o", ú: "u" };
const DOS_FORMAS = /(\$\s?)?(\d[\d,]*(?:\.\d+)?)|([A-Za-zÁÉÍÓÚÑÜáéíóúñü]+)\((s|es|n)\)|\[([^[\]|{}<>]+)\|([^[\]|{}<>]+)\]|([(«])|([)»])/g;
export function enPlural(texto, n = null) {
  const t = String(texto ?? ""), deAfuera = []; let c = n == null ? null : Number(n);
  const elQueSigue = (desde) => { for (const m of t.slice(desde).matchAll(/(\$\s?)?(\d[\d,]*(?:\.\d+)?)/g)) if (!m[1]) return Number(m[2].replace(/,/g, "")); return null; };
  return t.replace(DOS_FORMAS, (todo, pesos, num, palabra, fin, uno, varios, abre, cierra, donde) => {
    if (num !== undefined) { if (!pesos) c = Number(num.replace(/,/g, "")); return todo; }
    if (abre) { deAfuera.push(c); return todo; }
    if (cierra) { if (deAfuera.length) c = deAfuera.pop(); return todo; }
    const esUno = (c ?? elQueSigue(donde)) === 1;
    if (uno !== undefined) return esUno ? uno : varios;
    return esUno ? palabra : `${fin === "es" ? palabra.replace(/([áéíóú])([ns])$/, (_, v, k) => SIN_ACENTO[v] + k) : palabra}${fin}`;
  });
}

/* ════════════ CANTIDAD CON LETRA ════════════ */

// Convierte un monto a cantidad con letra en español (para remisiones de venta).
// El monto se redondea a centavos ANTES de partirlo: si primero se corta el
// entero y luego se redondean los centavos por separado, 1.999 imprime
// "UN PESO 100/100 M.N." — y eso sale en el papel que se le entrega al cliente.
export function numeroALetras(monto) {
  const totalCent = aCentavos(monto);
  const negativo = totalCent < 0;
  const abs = Math.abs(totalCent);
  const entero = Math.floor(abs / 100);
  const cents = abs % 100;
  const signo = negativo ? "MENOS " : "";
  if (entero === 0) return `${signo}CERO PESOS ${String(cents).padStart(2, "0")}/100 M.N.`;
  const UNI = ["", "UN", "DOS", "TRES", "CUATRO", "CINCO", "SEIS", "SIETE", "OCHO", "NUEVE", "DIEZ", "ONCE", "DOCE", "TRECE", "CATORCE", "QUINCE", "DIECISÉIS", "DIECISIETE", "DIECIOCHO", "DIECINUEVE", "VEINTE", "VEINTIUNO", "VEINTIDÓS", "VEINTITRÉS", "VEINTICUATRO", "VEINTICINCO", "VEINTISÉIS", "VEINTISIETE", "VEINTIOCHO", "VEINTINUEVE"];
  const DEC = ["", "", "", "TREINTA", "CUARENTA", "CINCUENTA", "SESENTA", "SETENTA", "OCHENTA", "NOVENTA"];
  const CEN = ["", "CIENTO", "DOSCIENTOS", "TRESCIENTOS", "CUATROCIENTOS", "QUINIENTOS", "SEISCIENTOS", "SETECIENTOS", "OCHOCIENTOS", "NOVECIENTOS"];
  const aLetras = (n, apocope) => {
    // apocope: "VEINTIUNO"→"VEINTIÚN" y "UNO"→"UN" cuando antecede a MIL/MILLONES.
    if (n <= 29) { const s = UNI[n]; return apocope && n === 21 ? "VEINTIÚN" : s; }
    if (n < 100) { const d = Math.floor(n / 10), u = n % 10; return DEC[d] + (u ? " Y " + (apocope && u === 1 ? "UN" : UNI[u]) : ""); }
    if (n === 100) return "CIEN";
    if (n < 1000) { const c = Math.floor(n / 100), r = n % 100; return CEN[c] + (r ? " " + aLetras(r, apocope) : ""); }
    if (n < 1000000) { const m = Math.floor(n / 1000), r = n % 1000; return (m === 1 ? "MIL" : aLetras(m, true) + " MIL") + (r ? " " + aLetras(r, apocope) : ""); }
    const mill = Math.floor(n / 1000000), r = n % 1000000;
    return (mill === 1 ? "UN MILLÓN" : aLetras(mill, true) + " MILLONES") + (r ? " " + aLetras(r, apocope) : "");
  };
  // Gramática: "UN PESO" (singular), y millones exactos llevan "DE" (UN MILLÓN DE PESOS).
  const palabraPesos = entero === 1 ? "PESO" : "PESOS";
  const millonExacto = entero >= 1000000 && entero % 1000000 === 0;
  return `${signo}${aLetras(entero, true)}${millonExacto ? " DE" : ""} ${palabraPesos} ${String(cents).padStart(2, "0")}/100 M.N.`;
}

/* ════════════ FECHAS ════════════ */

// Regla de la casa: para DECIDIR qué día es, hora de México (la del
// dispositivo). Para GUARDAR una marca de tiempo, UTC.
//
// Nunca uses toISOString() para sacar un día o un mes: devuelve UTC, y
// Zacatecas va seis horas atrás. A las 7 de la noche del 30 de septiembre,
// toISOString() ya dice octubre. Eso hizo que el panel del dueño cambiara
// de mes a media tarde y que el resumen semanal encogiera de 7 a 6 días.

// Día local en formato YYYY-MM-DD.
export const fechaLocal = (d = new Date()) => {
  const f = d instanceof Date ? d : new Date(d);
  return `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, "0")}-${String(f.getDate()).padStart(2, "0")}`;
};

// El día (de aquí) en que pasó algo guardado con su hora. Un "2026-09-08" pelón YA es un día de aquí: pasarlo por `new Date()` lo leería como la
// medianoche de Londres y en el rancho retrocedería uno. A una marca de tiempo nunca se le corta el día (`marcasDeTiempo.test.js`).
export function diaDe(cuando) {
  if (!cuando) return null;
  const s = String(cuando);
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  if (/^\d+(-\d{1,2})?$/.test(s)) return null;      // un mes («2026-12»), un año o un número suelto no son un día
  const d = new Date(s);
  return isNaN(d.getTime()) ? null : fechaLocal(d);
}

// Mes local en formato YYYY-MM.
export const mesLocal = (d = new Date()) => fechaLocal(d).slice(0, 7);

// Suma (o resta, con número negativo) días a una fecha YYYY-MM-DD.
// Trabaja con el calendario local, así que respeta fines de mes y años bisiestos.
export function sumarDias(fecha, dias) {
  const base = fecha ? new Date(String(fecha).slice(0, 10) + "T00:00:00") : new Date();
  base.setDate(base.getDate() + (parseInt(dias, 10) || 0));
  return fechaLocal(base);
}

// Mes anterior a un YYYY-MM dado.
export function mesAnterior(mes) {
  const [y, m] = String(mes).split("-").map(Number);
  return mesLocal(new Date(y, m - 2, 1));
}

// Días entre dos fechas YYYY-MM-DD (b − a). Positivo si b es posterior.
export function diasEntre(a, b) {
  if (!a || !b) return null;
  const da = new Date(String(a).slice(0, 10) + "T00:00:00");
  const db = new Date(String(b).slice(0, 10) + "T00:00:00");
  if (isNaN(da) || isNaN(db)) return null;
  return Math.round((db - da) / 86400000);
}

/* ════════════ CRÉDITOS ════════════ */

export function saldoCredito(cr) {
  // Un abono cancelado no se borra: se queda en el historial, tachado, y deja de contar.
  const abonado = sumarDinero((cr?.abonos || []).filter(a => !estaCancelado(a)).map(a => a.monto || 0));
  return { abonado, saldo: sumarDinero(cr?.monto || 0, -abonado) };
}

// DOS APARATOS ABONANDO AL MISMO CRÉDITO. Los abonos viven dentro del crédito, así que el que subía al último pisaba
// el abono del otro: dinero pagado que desaparecía del registro. Dos versiones del mismo crédito se UNEN: se conservan
// los abonos de las dos (por su id), y si en alguna un abono está cancelado, queda cancelado (cancelar no se deshace
// por llegar tarde), salvo que alguien ya lo haya puesto otra vez (`unirCancelado`). Los demás datos son los de la versión que gana.
export function unirAbonos(a = [], b = []) {
  const porId = new Map();
  for (const ab of [...(a || []), ...(b || [])]) {
    if (!ab || ab.id == null) continue;
    const ya = porId.get(ab.id);
    porId.set(ab.id, ya ? unirCancelado(ya, ab) : ab);
  }
  return [...porId.values()].sort((x, y) => String(x.fecha || "").localeCompare(String(y.fecha || "")) || String(x.id).localeCompare(String(y.id)));
}
export function unirCredito(gana, otro) {
  if (!gana) return otro;
  if (!otro) return gana;
  const abonos = unirAbonos(gana.abonos, otro.abonos);
  const unido = { ...gana, abonos };
  return { ...unido, estado: saldoCredito(unido).saldo <= 0 ? "pagado" : "activo" };
}
// ¿A `a` le falta algo que `b` sí tiene? (un abono, o saber que uno se canceló o que alguien lo puso otra vez)
const noSeEntero = (a = [], b = []) => { const suyos = new Map((a || []).map(x => [x.id, x])), veces = (x) => (x.historialCancelacion || []).length; return (b || []).some(x => { const s = suyos.get(x.id); return !s || (estaCancelado(x) && !estaCancelado(s)) || veces(x) > veces(s); }); };
export const leFaltanAbonos = (a, b) => noSeEntero(a?.abonos, b?.abonos);

// Días que faltan para que venza (negativo = ya venció). null si no hay fecha.
export const diasParaVencer = (credito, hoy = fechaLocal()) =>
  credito && credito.vencimiento ? diasEntre(hoy, credito.vencimiento) : null;

// Cubeta de antigüedad, la de siempre en un estado de cuenta.
// "sin fecha" no es lo mismo que "por vencer": un saldo sin fecha de
// vencimiento no es una deuda, es un número, y la pantalla lo dice así.
export function cubetaVencimiento(credito, hoy = fechaLocal()) {
  const d = diasParaVencer(credito, hoy);
  if (d === null) return credito?.formaPago === "cosecha" ? "con cosecha" : "sin fecha";   // se va bajando con cada entrega: no le falta una fecha (como `leFaltaVencimiento`)
  if (d >= 0) return "por vencer";
  const vencidos = -d;
  if (vencidos <= 30) return "1-30";
  if (vencidos <= 60) return "31-60";
  if (vencidos <= 90) return "61-90";
  return "+90";
}

export const CUBETAS_VENCIMIENTO = ["por vencer", "1-30", "31-60", "61-90", "+90", "con cosecha", "sin fecha"];

/* ════════════ QUIÉN GANA AL SINCRONIZAR ════════════ */

// Cuando el mismo registro existe en el aparato y en la nube, gana el más
// reciente, y en un empate gana el LOCAL: es lo que la persona acaba de tocar.
//
// Por qué importa: la marca "_actualizado" la pone este aparato al guardar, y
// dataApi le pone la suya a lo que baja de la nube. Si lo local no llevara
// marca, la nube ganaría siempre y una corrección hecha sin señal
// desaparecería de la pantalla en cuanto volviera el internet. El dato no se
// perdía —la cola de subida lo guarda aparte— pero la persona veía que su
// corrección se borró sola, y eso es peor: o la recaptura, o deja de confiar.
export function ganaAlSincronizar(local, nube) {
  if (!local) return nube;
  if (!nube) return local;
  const tn = nube._actualizado || "";
  const tl = local._actualizado || "";
  return tn > tl ? nube : local;
}

/* ════════════ CANCELACIÓN (nada de dinero se borra) ════════════ */

// Un movimiento de dinero cancelado se queda en su lugar, tachado y visible,
// con quién lo canceló, cuándo y por qué. Se borra sólo lo que nunca existió.
export const estaCancelado = (r) => !!(r && r.cancelado);

// Filtra lo cancelado de una lista antes de sumar.
export const vivos = (lista) => (lista || []).filter(r => !estaCancelado(r));
// Lo que es DEL RANCHO: sin lo cancelado, sin lo que una persona marcó como personal en Socios y sin los traspasos entre
// bolsas propias. Lo personal no se borra (sigue en Socios y en el banco, que debe cuadrar): sólo no es ingreso ni gasto
// del rancho. Toda suma de resultado, costo o flujo pasa por aquí; las listas y la cuenta entre socios usan `vivos`.
export const esPersonal = (m) => !!m && m.destino === "personal";
export const delRancho = (lista) => vivos(lista).filter(m => !esPersonal(m) && !m?.traspasoCon);

// Marca un registro como cancelado. NO lo quita: devuelve una copia marcada.
export function marcarCancelado(registro, { motivo, quien, cuando } = {}) {
  return {
    ...registro,
    cancelado: true,
    motivoCancelacion: String(motivo || "").trim(),
    canceladoPor: quien || "—",
    canceladoEn: cuando || new Date().toISOString(),
  };
}

/* ════════════ OTROS CÁLCULOS ════════════ */

// Distancia en kilómetros entre dos coordenadas (fórmula de Haversine).
export function distKm(lat1, lng1, lat2, lng2) {
  const R = 6371, dLat = (lat2 - lat1) * Math.PI / 180, dLng = (lng2 - lng1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// Limpia un número de teléfono y lo deja en formato internacional (con 52 al inicio).
export function formatearTelefonoMX(tel) {
  if (!tel) return "";
  const limpio = String(tel).replace(/\D/g, "");
  if (!limpio) return "";
  if (limpio.startsWith("52") && limpio.length >= 12) return limpio;
  if (limpio.length === 10) return "52" + limpio;
  return limpio; // confiar en lo que el usuario puso
}

// Un registro de cosecha NO se borra: se cancela con motivo y deja de contar. (Además, borrarlo ya no «pegaba»: al
// unir con lo que otro teléfono tenía, el registro borrado volvía.)
export const registrosVivos = (cos) => (cos?.registros || []).filter(r => r && !r.cancelado);
export function cancelarRegistroDeCosecha(cos, regId, { motivo, quien, cuando }) {
  if (!String(motivo || "").trim()) return { ok: false, dice: "Para cancelar un registro de cosecha hay que decir por qué." };
  const reg = (cos?.registros || []).find(r => r.id === regId);
  if (!reg) return { ok: false, dice: "Ese registro ya no está." };
  if (reg.cancelado) return { ok: false, dice: "Ese registro ya estaba cancelado." };
  return { ok: true, cosecha: { ...cos, registros: cos.registros.map(r => r.id === regId ? { ...r, cancelado: { motivo: String(motivo).trim(), por: quien || "", cuando } } : r) } };
}
// CADA REGISTRO DE COSECHA DICE SU UNIDAD (25 dic). Kilos y toneladas se convierten; 40 cajas no son 40 kilos: no se suman con ellos, se dicen aparte (`enOtraUnidad`).
const UNIDAD_DE_COSECHA = { kilo: "kg", kilos: "kg", kgs: "kg", kilogramo: "kg", kilogramos: "kg", tonelada: "toneladas", ton: "toneladas", tons: "toneladas", caja: "cajas", arpilla: "arpillas", costal: "costales", reja: "rejas", manojo: "manojos", bulto: "bultos", pieza: "piezas" };
export const unidadDeCosecha = (u) => { const t = String(u || "").trim().toLowerCase(); return UNIDAD_DE_COSECHA[t] || t || "kg"; };
export function cuantoEn(registro, unidad) {
  const n = parseFloat(registro?.cantidad) || 0, es = unidadDeCosecha(registro?.unidad || unidad), va = unidadDeCosecha(unidad);
  return es === va ? n : es === "toneladas" && va === "kg" ? Math.round(n * 1e6) / 1000 : es === "kg" && va === "toneladas" ? n / 1000 : null;
}
export function enOtraUnidad(cos) {
  const por = new Map(); for (const r of registrosVivos(cos)) if (cuantoEn(r, cos.unidad) === null && parseFloat(r.cantidad) > 0) { const u = unidadDeCosecha(r.unidad); por.set(u, (por.get(u) || 0) + parseFloat(r.cantidad)); }
  return [...por].map(([unidad, cantidad]) => ({ unidad, cantidad }));
}
export function totalCosecha(cos) {
  if (!cos) return 0;
  const regs = registrosVivos(cos).reduce((s, r) => s + (cuantoEn(r, cos.unidad) || 0), 0);
  const ajus = (cos.ajustes || []).reduce((s, a) => s + (parseFloat(a.delta) || 0), 0);
  return regs + ajus;
}

// La semilla que se apartó, sigue en pie y dice a cuánto se valuó: ya no carga su costo en la cosecha que la dio (src/semillaPropia.js). El costo por kilo
// se saca de lo que queda. La de antes no dice a cuánto: de ésa no se sabe cuánto pasar y no se inventa. `deEsta(uso)`: cuáles cuentan.
export const semillaEnPie = (cos) => (cos?.usosSemilla || []).filter(u => u && !u.cancelado && parseFloat(u.cantidad) > 0 && parseFloat(u.costoUnit) > 0);
export const cuantaSemilla = (cos, deEsta = () => true) => Math.round(semillaEnPie(cos).filter(deEsta).reduce((t, u) => t + parseFloat(u.cantidad), 0) * 1000) / 1000;

/* ──── Costo de mano de obra ──── */
// Distribuye el sueldo diario de cada trabajador entre las parcelas donde
// trabajó ese día, en proporción a las horas. Retorna un mapa parcelaId -> costo total.
//
// Lógica: para cada trabajador-día, costoPorHora = sueldoDiario / horasTotalesDelDía
// Luego cada parcela recibe (horasEnParcela * costoPorHora).
// Si un trabajador trabajó 4h en R01 y 4h en R02 con sueldo de $400:
//   costoPorHora = 400/8 = 50 → R01 recibe $200, R02 recibe $200.
//
// Si solo trabajó 4h ese día (un solo bloque): 400/4 = 100/h → la parcela recibe $400 completo.
//
// El sueldo del día se REPARTE en centavos enteros y el sobrante se le da a
// la última parcela: así lo que se le carga a las parcelas suma exactamente
// el sueldo que se le pagó, sin centavos perdidos ni inventados.
//
// Quien cobra POR HORA (`modalidadPago: "hora"`) devenga sólo sus horas (sueldo ÷ jornada × horas), igual que cuando checa:
// antes, una actividad de 4 horas tecleada a mano le cargaba el día completo.
export function calcularCostoManoObra(actividades, trabajadores, { horasJornada = 8 } = {}) {
  // Estructura: { "trabajadorId|fecha": [actividad, actividad, ...] }
  const porTrabajadorDia = {};
  (actividades || []).forEach(a => {
    if (!a || !a.fecha) return;
    // Las actividades de bodega no tienen parcela: usan una clave virtual por cultivo.
    const claveParcela = a.parcelaId || (a.esBodega && a.cultivoBodega ? `bodega:${a.cultivoBodega}` : "");
    if (!claveParcela) return;
    // Las actividades guardan las horas como "horas" (modal nuevo) u "horas_trab" (admin/registro).
    const horas = parseFloat(a.horas) || parseFloat(a.horas_trab) || 0;
    if (horas <= 0) return;
    // ¿Quién trabajó? Distintos formularios usan distintos campos:
    //   • trabajadorId directo
    //   • registradoPor.id (puede ser trabajador, cuadrilla, encargado…)
    //   • registradoPor.tipo es "planta"/"cuadrilla"/"encargado"/"externo" según el formulario admin
    //   • registradoPor.rol es "trabajador"/"agronomo"/etc. según los formularios nuevos
    const trabajadorId = a.trabajadorId || (a.registradoPor && a.registradoPor.id);
    if (!trabajadorId) return;
    // Excluir cuando la actividad fue registrada por admin o dueño (sin trabajador real ligado)
    const rol = a.registradoPor && (a.registradoPor.rol || a.registradoPor.tipo);
    if (rol === "admin" || rol === "dueno" || rol === "finanzas") return;
    const k = `${trabajadorId}|${a.fecha}`;
    if (!porTrabajadorDia[k]) porTrabajadorDia[k] = [];
    porTrabajadorDia[k].push({
      parcelaId: claveParcela, horas, actividadId: a.id,
      sueldoDia: parseFloat(a.sueldoDia) || 0, trabajadorNombre: a.trabajadorNombre || "",
      // ¿Es de alguien de planta? (una cuadrilla o un encargado también capturan,
      // pero su costo no es sueldo por día y no debe salir como "faltante").
      dePlanta: !!a.trabajadorId || rol === "trabajador" || rol === "planta",
    });
  });

  // Calcular costo por parcela
  const costoPorParcela = {};   // parcelaId -> costoTotal
  const desglosePorParcela = {}; // parcelaId -> [{trabajadorId, fecha, horas, costo}]
  const sinSueldo = [];          // días trabajados que no se pudieron costear
  const estimados = [];          // actividades costeadas con un sueldo que no consta para esa fecha

  Object.entries(porTrabajadorDia).forEach(([k, acts]) => {
    const [trabajadorId, fecha] = k.split("|");
    const enCatalogo = (trabajadores || []).find(t => t.id === trabajadorId);
    // El sueldo que vale es el que tenía ESE DÍA (la foto que se guardó al
    // capturar). Sólo si el registro es viejo y no trae foto se usa el del
    // catálogo de hoy. Así un aumento no reescribe los meses pasados, y dar de
    // baja a alguien no borra lo que ya costó.
    const foto = acts.find(a => a.sueldoDia > 0);
    // Sin foto: lo que diga el historial de sueldos para ESA fecha. Y si
    // tampoco hay historial, el sueldo de hoy — pero marcado como estimado,
    // porque nadie puede probar que ése era el sueldo de aquel día.
    const vigente = foto ? { sueldo: foto.sueldoDia, origen: "foto" } : sueldoVigente(enCatalogo, fecha);
    const sueldoDiario = vigente.sueldo;
    const trabajador = enCatalogo || { nombre: (acts.find(a => a.trabajadorNombre) || {}).trabajadorNombre || "(ya no está en el catálogo)" };
    if (sueldoDiario <= 0) {
      // Un dato que falta no es un cero: se dice cuáles días quedaron sin costo.
      // (Quien sí está en el catálogo pero sin sueldo —un encargado que captura,
      // por ejemplo— no entra aquí: ése nunca tuvo costo por día.)
      if (!enCatalogo && acts.some(a => a.dePlanta)) sinSueldo.push({ trabajadorId, fecha, horas: acts.reduce((t, a) => t + a.horas, 0), actividades: acts.map(a => a.actividadId) });
      return;
    }
    const horasTotalesDelDia = acts.reduce((s, a) => s + a.horas, 0);
    if (horasTotalesDelDia <= 0) return;
    const delDia = enCatalogo?.modalidadPago === "hora" ? multiplicarDinero(sueldoDiario / horasJornada, horasTotalesDelDia) : sueldoDiario;
    const costoPorHora = delDia / horasTotalesDelDia;
    // El sueldo del día se reparte proporcional a las horas, al centavo.
    const montos = repartirDinero(delDia, acts.map(a => a.horas));
    acts.forEach((a, i) => {
      const costo = montos[i];
      costoPorParcela[a.parcelaId] = sumarDinero(costoPorParcela[a.parcelaId] || 0, costo);
      if (!desglosePorParcela[a.parcelaId]) desglosePorParcela[a.parcelaId] = [];
      desglosePorParcela[a.parcelaId].push({
        trabajadorId, trabajadorNombre: trabajador.nombre, fecha,
        horas: a.horas, costoPorHora, costo, actividadId: a.actividadId,
        origenSueldo: vigente.origen, estimado: vigente.estimado === true,
      });
      if (vigente.estimado) estimados.push(a.actividadId);
    });
  });

  return { costoPorParcela, desglosePorParcela, sinSueldo, estimados };
}

/* ──── El sueldo de la SEMANA ──── */
// Luis, 22 nov: «el sueldo por día es el de la semana entre 6», para que TODO el sueldo semanal se reparta entre las
// actividades de los días trabajados. Quien cobra por semana lleva en su ficha `sueldo_semana`, y cada día de su
// calendario (lunes a sábado si no se dice otro) vale su PARTE, repartida al centavo: la semana completa suma exacto lo
// que gana —3,500 = 583.33 × 5 + 583.35—, no 3,499.98. El centavo que sobra se lo lleva el último día de su calendario.
// Un día fuera de su calendario (un domingo que sí vino) vale el promedio. Su `sueldo_dia` es ese promedio: es el que se
// enseña y la base de sus prestaciones.
// Lo que queda anotado en una parcela de la que se dijo «no hay nada sembrado». NO es un cultivo: ninguna cuenta la agrupa así.
export const EN_DESCANSO = "En descanso";
export const DIAS_DE_SIEMPRE = [1, 2, 3, 4, 5, 6];
export const diaDeLaSemana = (fecha) => { const d = new Date(fecha + "T12:00:00Z").getUTCDay(); return d === 0 ? 7 : d; };
// UN DÍA EN PALABRAS, como se dice en el rancho: «lunes 7». Donde lo lee una persona no va 2026-12-07.
const NOMBRE_DEL_DIA = ["", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo"];
export const diaConNombre = (fecha) => (/^\d{4}-\d{2}-\d{2}$/.test(String(fecha || "")) ? `${NOMBRE_DEL_DIA[diaDeLaSemana(fecha)]} ${Number(String(fecha).slice(8))}` : "");
// Varios días en una frase: «lunes 7», «lunes 7 y martes 8», «lunes 7, martes 8 y jueves 10».
// Un periodo como va en un papel que se firma: «del lunes 7 al domingo 13 de diciembre de 2026». Si cambia el mes o el
// año, cada fecha lleva lo suyo. Lo que no es una fecha no se inventa.
const NOMBRE_DEL_MES = ["", "enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
export const periodoEnPalabras = (desde, hasta) => {
  const esFecha = (f) => /^\d{4}-\d{2}-\d{2}$/.test(String(f || ""));
  if (!esFecha(desde) || !esFecha(hasta)) return "";
  const anio = (f) => f.slice(0, 4), mes = (f) => NOMBRE_DEL_MES[Number(f.slice(5, 7))];
  const fin = `${diaConNombre(hasta)} de ${mes(hasta)} de ${anio(hasta)}`;
  if (desde === hasta) return `el ${fin}`;
  const ini = anio(desde) !== anio(hasta) ? `${diaConNombre(desde)} de ${mes(desde)} de ${anio(desde)}` : mes(desde) !== mes(hasta) ? `${diaConNombre(desde)} de ${mes(desde)}` : diaConNombre(desde);
  return `del ${ini} al ${fin}`;
};
// Y corta, para el renglón de una lista: «19 dic 2026», «del 14 al 19 dic 2026», «del 30 nov al 5 dic 2026».
// "agosto de 2026": un mes dicho, no como se guarda ("2026-08").
export const mesEnPalabras = (m) => { const x = /^(\d{4})-(\d{2})/.exec(String(m || "")); return x && NOMBRE_DEL_MES[Number(x[2])] ? `${NOMBRE_DEL_MES[Number(x[2])]} de ${x[1]}` : ""; };
export const fechaCorta = (f) => (/^\d{4}-\d{2}-\d{2}$/.test(String(f || "")) ? `${Number(f.slice(8))} ${NOMBRE_DEL_MES[Number(f.slice(5, 7))].slice(0, 3)} ${f.slice(0, 4)}` : "");
// Lo mismo, de algo guardado con su hora: "24 dic 2026", y con la hora de aquí: "24 dic 2026, 7:59 p.m.".
export const diaCorto = (cuando) => fechaCorta(diaDe(cuando));
// UNA FECHA, COMO SE DICE (24 dic). Unas pantallas decían «24 dic 2026» y otras la enseñaban como se guarda, «2026-12-24». Toda fecha que se pinta pasa por aquí
// (o por `periodoCorto` si es un tramo, o `fechaCompleta` en un documento); lo que no es fecha se queda como viene.
export const fechaDicha = (f) => {
  const t = f instanceof Date ? f.toISOString() : String(f ?? "");
  return /^\d{4}-\d{2}$/.test(t) ? mesEnPalabras(t) || t : /^\d{4}-\d{2}-\d{2}/.test(t) ? diaCorto(t) || t : t;      // «2026» o «12» no son una fecha: `new Date` les inventaría un día
};
// Lo que cabe de una lista y lo que se queda fuera: cuántos son y cuánto suman. Lo que vale cero no se enseña ni se cuenta.
export function loQueSeEnsena(datos, cuantos) {
  const con = (datos || []).filter(d => (d?.valor || 0) > 0), fuera = con.slice(cuantos);
  return { items: con.slice(0, cuantos), faltan: fuera.length, suman: sumarDinero(fuera.map(d => d.valor)) };
}
// Un texto que trae fechas adentro (lo que contestó la IA: «revisión del 2026-12-08»).
export const conFechasDichas = (texto) => String(texto ?? "").replace(/(?<![\w-])20\d\d-\d\d-\d\d(?![\w-])/g, fechaDicha);
// «24 de diciembre de 2026», para un pagaré o una remisión.
export const fechaCompleta = (f) => { const d = diaDe(f); return /^\d{4}-\d{2}-\d{2}$/.test(d) ? `${Number(d.slice(8))} de ${NOMBRE_DEL_MES[Number(d.slice(5, 7))]} de ${d.slice(0, 4)}` : String(f ?? ""); };
export const diaYHora = (cuando) => { const d = diaCorto(cuando); return !d || /^\d{4}-\d{2}-\d{2}$/.test(String(cuando)) ? d : `${d}, ${new Date(cuando).toLocaleTimeString("es-MX", { hour: "numeric", minute: "2-digit" })}`; };
export const periodoCorto = (desde, hasta) => {
  const a = fechaCorta(desde), b = fechaCorta(hasta || desde); if (!a || !b) return a || b;
  if (desde === (hasta || desde)) return `el ${a}`;
  const [da, ma, ya] = a.split(" "), [, mb, yb] = b.split(" ");
  return `del ${ya !== yb ? a : ma !== mb ? `${da} ${ma}` : da} al ${b}`;
};
// Con la primera letra en mayúscula, para empezar un renglón.
export const Alza = (t) => { const x = String(t || ""); return x.charAt(0).toUpperCase() + x.slice(1); };
// Varias cosas en una frase: «Ana», «Ana y Beto», «Ana, Beto y Carlos».
export const juntar = (l) => (l.length <= 1 ? l.join("") : `${l.slice(0, -1).join(", ")} y ${l[l.length - 1]}`);
export const diasConNombre = (fechas) => juntar((fechas || []).map(diaConNombre).filter(Boolean));
// El calendario con que se repartía su semana en ese renglón del historial (si no lo dice, el de hoy): pasar a alguien de
// seis a cinco días no cambia lo que ya ganó.
const conSuCalendario = (t, r) => (Array.isArray(r?.dias) && r.dias.length ? { ...t, diasAsistencia: r.dias } : t);
const diasDelCalendario = (t) => (Array.isArray(t?.diasAsistencia) && t.diasAsistencia.length ? [...new Set(t.diasAsistencia.map(Number))].sort((a, b) => a - b) : DIAS_DE_SIEMPRE);
// EL SALARIO DIARIO DE LEY (Luis, 23 nov): «el aguinaldo se calcula en base a salario semanal entre 7, ése es el
// verdadero salario diario». La semana entre 7 es la base de aguinaldo, vacaciones, prima, finiquito y salario integrado.
// El costo y el pago de cada día siguen siendo la semana entre los días de su calendario (6): faltar un día deja de
// pagar semana ÷ 6 = 1 1/6 días de ley. Son dos usos del mismo sueldo, no dos sueldos.
export const diarioDeLey = (semana) => Math.round((parseFloat(semana) || 0) / 7 * 100) / 100;
export const promedioDeSemana = (semana, trabajador) => Math.round((parseFloat(semana) || 0) / diasDelCalendario(trabajador).length * 100) / 100;
export function parteDelDia(semana, trabajador, fecha) {
  const s = parseFloat(semana) || 0; if (!(s > 0)) return 0;
  const dias = diasDelCalendario(trabajador), i = fecha ? dias.indexOf(diaDeLaSemana(fecha)) : -1;
  return i >= 0 ? repartirDinero(s, dias.map(() => 1))[i] : promedioDeSemana(s, trabajador);
}
// Al guardar una ficha que cobra por semana, su sueldo por día es el promedio (no se teclea aparte).
export function conSueldoSemanal(persona) {
  const s = parseFloat(persona?.sueldo_semana);
  return s > 0 ? { ...persona, sueldo_semana: Math.round(s * 100) / 100, sueldo_dia: promedioDeSemana(s, persona) } : persona;
}

/* ──── El sueldo de cada fecha, con su evidencia ──── */
// ¿Cuánto ganaba esta persona ESE día? De mejor a peor evidencia:
//   "historial"         — hay un cambio de sueldo anotado que cubre la fecha.
//   "anterior_conocido" — la fecha es anterior al primer cambio anotado: se
//                         usa el sueldo que tenía antes de ese cambio. Consta
//                         que lo tenía; no consta desde cuándo. ESTIMADO.
//   "catalogo_actual"   — no hay historial: se usa el de hoy. ESTIMADO.
// Nunca se escribe un sueldo viejo con el valor de hoy como si fuera un hecho.
export function sueldoVigente(trabajador, fecha) {
  if (!trabajador) return { sueldo: 0, origen: "sin_dato", estimado: true };
  // Quien cobra por semana: el día vale su parte de la semana (y se dice el promedio y la semana de donde salió).
  const de = (r, origen, estimado) => { const sem = parseFloat(r.sueldo_semana) || 0, con = conSuCalendario(trabajador, r);
    return sem > 0 ? { sueldo: parteDelDia(sem, con, fecha), promedio: promedioDeSemana(sem, con), deLey: diarioDeLey(sem), semana: sem, origen, estimado } : { sueldo: parseFloat(r.sueldo_dia) || 0, origen, estimado }; };
  const hist = (trabajador.historialSueldo || []).filter(h => h && h.desde).sort((a, b) => (a.desde < b.desde ? -1 : 1));
  if (hist.length > 0 && fecha) {
    let vigente = null;
    for (const h of hist) if (h.desde <= fecha) vigente = h;
    if (vigente) return de(vigente, "historial", false);
    const antes = parseFloat(hist[0].anterior);
    // Si antes también cobraba por semana, se conserva la SEMANA: de ahí sale su salario diario de ley (÷ 7). Sin esto, una
    // fecha anterior al primer renglón usaba la parte del día (÷ 6) como base de aguinaldo y vacaciones: 17 % de más. El
    // renglón del alta no la traía: ahí el sueldo de antes es el mismo, así que su semana también.
    const semAntes = parseFloat(hist[0].anteriorSemana) || (hist[0].anteriorSemana === undefined && antes === (parseFloat(hist[0].sueldo_dia) || 0) ? parseFloat(hist[0].sueldo_semana) || 0 : 0);
    if (semAntes > 0) return de({ sueldo_semana: semAntes, dias: hist[0].anteriorDias || hist[0].dias }, "anterior_conocido", true);
    if (antes > 0) return { sueldo: antes, origen: "anterior_conocido", estimado: true };
  }
  return de(trabajador, "catalogo_actual", true);
}

// Al dar de ALTA a alguien, el sueldo que se le pone vale desde ese día: se anota como el primer renglón de su
// historial. Sin esto, todo lo que trabajara salía marcado como «sueldo estimado» aunque el sueldo fuera el suyo.
export function sueldoDeAlta(persona, hoy) {
  const s = parseFloat(persona && persona.sueldo_dia) || 0, sem = parseFloat(persona && persona.sueldo_semana) || 0;
  if (!persona || !(s > 0) || (persona.historialSueldo || []).length > 0) return persona;
  return { ...persona, historialSueldo: [{ desde: hoy, sueldo_dia: s, anterior: s, ...(sem > 0 ? { sueldo_semana: sem, anteriorSemana: sem, dias: diasDelCalendario(persona) } : {}) }] };
}

// Al cambiarle el sueldo a alguien se ANOTA el cambio: desde qué día, cuánto,
// y cuánto ganaba antes. Si el sueldo no cambió, no se anota nada.
export function anotarCambioDeSueldo(antes, despues, hoy) {
  if (!despues) return despues;
  const viejo = parseFloat(antes && antes.sueldo_dia) || 0, nuevo = parseFloat(despues.sueldo_dia) || 0;
  const semViejo = parseFloat(antes && antes.sueldo_semana) || 0, semNuevo = parseFloat(despues.sueldo_semana) || 0;
  if (!antes || (viejo === nuevo && semViejo === semNuevo)) return despues;
  const hist = [...(despues.historialSueldo || antes.historialSueldo || [])];
  // Dos cambios el mismo día (una corrección de dedo) son uno solo.
  const mismoDia = hist.findIndex(h => h.desde === hoy);
  const renglon = { desde: hoy, sueldo_dia: nuevo, anterior: mismoDia >= 0 ? hist[mismoDia].anterior : viejo,
    ...(semNuevo > 0 ? { sueldo_semana: semNuevo, dias: diasDelCalendario(despues) } : {}),
    // Lo que ganaba por semana antes del cambio, y con qué calendario (cero = no cobraba por semana).
    ...(mismoDia >= 0 ? { ...(hist[mismoDia].anteriorSemana !== undefined ? { anteriorSemana: hist[mismoDia].anteriorSemana } : {}), ...(hist[mismoDia].anteriorDias ? { anteriorDias: hist[mismoDia].anteriorDias } : {}) }
      : semViejo > 0 ? { anteriorSemana: semViejo, anteriorDias: diasDelCalendario(antes) } : semNuevo > 0 ? { anteriorSemana: 0 } : {}) };
  // Un renglón de antes que no decía con qué calendario se repartía: era el que tenía hasta hoy.
  if (semViejo > 0) hist.forEach((h, i) => { if (h.desde < hoy && parseFloat(h.sueldo_semana) > 0 && !h.dias) hist[i] = { ...h, dias: diasDelCalendario(antes) }; });
  if (mismoDia >= 0) hist[mismoDia] = renglon; else hist.push(renglon);
  return { ...despues, historialSueldo: hist };
}

/* ──── Lo devengado no es lo mismo que el costo repartido ──── */
// Son dos preguntas distintas y aquí se contestan por separado:
//   1. DEVENGADO: ¿cuánto se ganó cada persona cada día, y por qué modalidad?
//      (por día, por hora o a destajo). Esto es lo que se le debe.
//   2. DISTRIBUCIÓN: de eso, ¿cuánto le toca a cada parcela y a cada labor?
// La suma de la distribución SIEMPRE es igual a lo devengado: repartir no crea
// ni pierde dinero.
//
// La modalidad sale de la actividad ("destajo" con tarifa y unidades) o del
// trabajador (`modalidadPago`: "dia" —la de siempre— u "hora"). Sin dato, "dia".
// NO cambia ninguna regla de pago: sólo las deja separadas y a la vista.
export function remuneracionDevengada(actividades, trabajadores, { horasJornada = 8 } = {}) {
  const dias = {};
  for (const a of actividades || []) {
    if (!a || !a.fecha || estaCancelado(a)) continue;
    const id = a.trabajadorId || (a.registradoPor && a.registradoPor.id);
    const rol = a.registradoPor && (a.registradoPor.rol || a.registradoPor.tipo);
    if (!id || rol === "admin" || rol === "dueno" || rol === "finanzas") continue;
    const k = `${id}|${a.fecha}`;
    (dias[k] = dias[k] || []).push(a);
  }
  const devengado = [];
  for (const [k, acts] of Object.entries(dias)) {
    const [trabajadorId, fecha] = k.split("|");
    const t = (trabajadores || []).find(x => x.id === trabajadorId);
    const foto = acts.find(a => parseFloat(a.sueldoDia) > 0);
    const v = foto ? { sueldo: parseFloat(foto.sueldoDia), origen: "foto", estimado: false } : sueldoVigente(t, fecha);
    const destajo = acts.filter(a => a.modalidad === "destajo" && parseFloat(a.tarifa) > 0 && parseFloat(a.unidades) > 0);
    const jornal = acts.filter(a => !destajo.includes(a) && (parseFloat(a.horas) || parseFloat(a.horas_trab) || 0) > 0);
    const partes = [];
    for (const a of destajo) {
      partes.push({ actividadId: a.id, parcelaId: a.parcelaId || null, tipo: a.tipo || null, modalidad: "destajo",
        unidades: parseFloat(a.unidades), monto: multiplicarDinero(parseFloat(a.tarifa), parseFloat(a.unidades)) });
    }
    if (jornal.length > 0 && v.sueldo > 0) {
      const horas = jornal.map(a => parseFloat(a.horas) || parseFloat(a.horas_trab) || 0);
      const porHora = (t && t.modalidadPago) === "hora";
      // Por día: se devenga el día completo y se reparte entre lo que hizo.
      // Por hora: se devenga sólo lo trabajado.
      const total = porHora ? multiplicarDinero(v.sueldo / horasJornada, horas.reduce((s, h) => s + h, 0)) : v.sueldo;
      const montos = repartirDinero(total, horas);
      jornal.forEach((a, i) => partes.push({ actividadId: a.id, parcelaId: a.parcelaId || null, tipo: a.tipo || null,
        modalidad: porHora ? "hora" : "dia", horas: horas[i], monto: montos[i] }));
    }
    if (partes.length === 0) continue;
    devengado.push({
      trabajadorId, trabajadorNombre: (t && t.nombre) || (acts.find(a => a.trabajadorNombre) || {}).trabajadorNombre || "",
      fecha, monto: sumarDinero(partes.map(p => p.monto)), origenSueldo: v.origen, estimado: v.estimado === true && partes.some(p => p.modalidad !== "destajo"),
      partes,
    });
  }
  return devengado;
}

// De lo devengado, cuánto le toca a cada parcela, a cada labor y a cada modalidad.
export function distribuirCosto(devengado) {
  const porParcela = {}, porActividad = {}, porModalidad = {};
  let total = 0, estimado = 0;
  for (const d of devengado || []) {
    for (const p of d.partes || []) {
      const par = p.parcelaId || "(sin parcela)", lab = p.tipo || "(sin actividad)";
      porParcela[par] = sumarDinero(porParcela[par] || 0, p.monto);
      porActividad[lab] = sumarDinero(porActividad[lab] || 0, p.monto);
      porModalidad[p.modalidad] = sumarDinero(porModalidad[p.modalidad] || 0, p.monto);
      total = sumarDinero(total, p.monto);
      if (d.estimado && p.modalidad !== "destajo") estimado = sumarDinero(estimado, p.monto);
    }
  }
  // "estimado" es la parte del total calculada con un sueldo que no consta
  // para esa fecha. Se enseña junto al total, nunca escondida dentro de él.
  return { porParcela, porActividad, porModalidad, total, estimado };
}

// La foto del sueldo: al capturar una actividad se le pega el sueldo diario que
// la persona tiene HOY y su nombre. No cambia cuánto se le paga a nadie; sólo
// deja escrito con qué sueldo se costeó ese día. Si ya trae foto, no se toca.
export function sellarSueldoDelDia(actividad, trabajadores) {
  if (!actividad || parseFloat(actividad.sueldoDia) > 0) return actividad;
  const id = actividad.trabajadorId || (actividad.registradoPor && actividad.registradoPor.id);
  const t = id && (trabajadores || []).find(x => x.id === id);
  // Quien cobra por semana: la foto es la parte de la semana que vale ESE día (no el promedio).
  const sueldo = t && parseFloat(t.sueldo_semana) > 0 ? parteDelDia(t.sueldo_semana, t, actividad.fecha) : parseFloat(t && t.sueldo_dia) || 0;
  if (!t || sueldo <= 0) return actividad;
  return { ...actividad, sueldoDia: sueldo, trabajadorNombre: actividad.trabajadorNombre || t.nombre || "" };
}

// UN IDENTIFICADOR QUE NO SE REPITE ENTRE TELÉFONOS. Antes casi todos los registros nacían con «letra + hora del
// teléfono en milésimas»: dos aparatos capturando en la misma milésima (o uno guardando dos renglones seguidos) hacían
// el MISMO identificador, y en la nube el segundo registro pisaba al primero sin avisar. La hora se queda (ordena y
// ayuda a leer) y se le pega una parte al azar.
export const unico = () => `${Date.now()}${Math.random().toString(36).slice(2, 9).padEnd(7, "0")}`;

// TODO REGISTRO DE DINERO O DE ALMACÉN DICE QUIÉN LO CAPTURÓ. Un gasto o un ingreso tecleado en Finanzas se guardaba sin
// autor: se sabía el importe y no quién lo había metido. Se estampa al guardar, con la sesión; nunca se pisa el que
// ya traiga (lo que capturó un trabajador y aprueba otro sigue siendo del trabajador).
export const COLECCIONES_CON_AUTOR = ["egresos", "ingresos", "cajachica", "creditos", "entradas_inv", "compras", "solicitudes_compra", "ventas", "consignaciones"];
export function conAutor(sec, item, sesion) {
  if (!COLECCIONES_CON_AUTOR.includes(sec) || !item || item.registradoPor || !sesion?.id) return item;
  // Viendo la app como otro perfil, queda dicho qué cuenta lo capturó de verdad.
  return { ...item, registradoPor: { rol: sesion.role || sesion.rol || "", id: sesion.id, nombre: sesion.nombre || "", ...(sesion.vista ? { porCuenta: sesion.vista.de } : {}) } };
}

// LOS COBROS DE UN EMBARQUE TAMPOCO SE PISAN. Cada cobro vive dentro de su embarque (`liquidaciones`): si dos teléfonos
// cobraban parte del mismo, uno sin señal, el que subía después dejaba al embarque sin el cobro del otro (el ingreso sí
// quedaba, y el embarque decía que se había cobrado menos). Igual que los abonos de un crédito: se UNEN por identificador.
export function unirEmbarque(gana, otro) {
  if (!gana) return otro;
  if (!otro) return gana;
  const porId = new Map();
  for (const l of [...(gana.liquidaciones || []), ...(otro.liquidaciones || [])]) if (l && l.id != null) porId.set(l.id, porId.has(l.id) ? unirCancelado(porId.get(l.id), l) : l);
  const liquidaciones = [...porId.values()].sort((x, y) => String(x.fecha || "").localeCompare(String(y.fecha || "")) || String(x.id).localeCompare(String(y.id)));
  if (!liquidaciones.length) return gana;
  // «Cobrado» lo dijo alguien con los cobros que veía: si uno de ésos se canceló después (deudas.js), ya no vale lo que dice esa copia.
  const cobrado = [gana, otro].some(x => x.estadoCobro === "cobrado" && (x.liquidaciones || []).every(l => estaCancelado(l) || !estaCancelado(porId.get(l.id))));
  return { ...gana, liquidaciones, montoCobrado: sumarDinero(vivos(liquidaciones).map(l => Number(l.monto) || 0)), estadoCobro: cobrado ? "cobrado" : [gana, otro].map(x => x.estadoCobro).find(x => x && x !== "cobrado") || "pendiente" };
}
export function leFaltanCobros(a, b) {
  const yaCobrado = (x) => x?.estadoCobro === "cobrado";
  return noSeEntero(a?.liquidaciones, b?.liquidaciones) || (yaCobrado(b) && !yaCobrado(a));
}
// Las colecciones cuyos registros llevan una lista que crece desde varios teléfonos: se unen, nunca se escoge uno.
// LA COSECHA DE UNA PARCELA TAMPOCO SE PISA. Lo cosechado se anota dentro del registro de cosecha de la parcela
// (`registros`, `ajustes`, `usosSemilla`), y lo anotan varias personas desde varios teléfonos: el que subía después
// dejaba fuera lo del otro. Se unen por identificador. Y el registro de la parcela lleva identificador de nombre propio
// (`cos-<parcela>`): dos teléfonos que anotan la PRIMERA cosecha sin señal ya no dejan dos registros de la misma parcela.
export const idDeCosecha = (parcelaId) => `cos-${parcelaId}`;
const LISTAS_DE_COSECHA = ["registros", "ajustes", "usosSemilla"];
const unirLista = (a, b) => { const m = new Map(); for (const x of [...(b || []), ...(a || [])]) if (x && x.id != null && !(m.get(x.id)?.cancelado && !x.cancelado)) m.set(x.id, x); /* lo cancelado gana */ return [...m.values()].sort((x, y) => String(x.fecha || "").localeCompare(String(y.fecha || "")) || String(x.id).localeCompare(String(y.id))); };
export function unirCosecha(gana, otro) {
  if (!gana) return otro;
  if (!otro) return gana;
  const u = { ...gana };
  for (const k of LISTAS_DE_COSECHA) if ((gana[k] || []).length || (otro[k] || []).length) u[k] = unirLista(gana[k], otro[k]);
  return u;
}
export function leFaltaCosecha(a, b) {
  return LISTAS_DE_COSECHA.some(k => { const ids = new Set((a?.[k] || []).map(x => x.id)); return (b?.[k] || []).some(x => !ids.has(x.id)); });
}
// EL LOTE DE AJO TERMINADO (un cultivo + calibre + variedad) es UN registro con identidad propia (`idDeLote`): dos
// teléfonos que cierran estibas del mismo calibre sin señal llegan al MISMO lote, no a dos. Sus cajas y sus kilos NO se
// escriben: se CALCULAN de sus movimientos (`existenciaDeLote`), que se UNEN entre teléfonos (`unirLote`). Antes cada
// teléfono reescribía el número y el último en subir borraba la entrada o la salida del otro.
// Una salida mayor a lo que hay NO se recorta en cero: el lote queda en negativo y eso es lo que dice que falta explicar.
export const idDeLote = (clave) => "term-" + String(clave || "?").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9_]+/g, "-");
const r3l = (n) => Math.round((Number(n) || 0) * 1000) / 1000;
export function existenciaDeLote(lote) {
  const movs = Array.isArray(lote?.movimientos) ? lote.movimientos : [];
  if (!movs.length) return { cajas: r3l(lote?.cajas), kg: r3l(lote?.kg) };
  let cajas = 0, kg = 0;
  for (const m of movs) {
    if (!m || m.cancelado) continue;
    const s = m.tipo === "salida" ? -1 : 1; // entrada suma; un ajuste ya trae su diferencia con signo
    cajas += s * (Number(m.cajas) || 0); kg += s * (Number(m.kg) || 0);
  }
  return { cajas: r3l(cajas), kg: r3l(kg) };
}
export const conExistenciaDeLote = (lote) => (lote ? { ...lote, ...existenciaDeLote(lote) } : lote);
export function unirLote(gana, otro) {
  if (!gana) return otro;
  if (!otro) return gana;
  return conExistenciaDeLote({ ...gana, movimientos: unirLista(gana.movimientos, otro.movimientos) });
}
export function leFaltanMovimientos(a, b) { const ids = new Set((a?.movimientos || []).map(x => x.id)); return (b?.movimientos || []).some(x => !ids.has(x.id)); }
// Lotes de antes que quedaron repetidos (mismo cultivo y calibre con otro identificador): se enseñan como uno solo,
// con los movimientos de todos, y se queda el identificador propio del lote si alguno lo tiene.
export function juntarLotes(lotes = []) {
  const por = new Map();
  for (const l of lotes || []) {
    if (!l) continue;
    const k = l.clave || l.id;
    const ya = por.get(k);
    if (!ya) { por.set(k, l); continue; }
    const propio = [ya, l].find(x => x.id === idDeLote(k)) || ya;
    por.set(k, { ...propio, movimientos: unirLista(ya.movimientos, l.movimientos) });
  }
  return [...por.values()].map(conExistenciaDeLote);
}
// LO CANCELADO NO REVIVE PORQUE OTRO TELÉFONO NO SE HABÍA ENTERADO (24 dic). Si alguien cancela un gasto y otro, que todavía lo veía vivo,
// le corrige algo después, su versión es la más nueva y el gasto volvía a contar sin que nadie lo dijera. Y al revés: lo que alguien
// reactivó a propósito no se vuelve a tachar porque la cancelación llegue tarde, o la mande otra vez quien no supo que sí había llegado.
// Cada cancelación se distingue por su hora (`canceladoEn`). La que alguien reactivó queda en el historial (`reactivado`, deudas.js): ésa
// ya no cuenta, en ningún teléfono. Está cancelado si alguna de las dos versiones trae una que nadie ha reactivado.
const unirHistoria = (a = [], b = []) => { const ya = new Set((a || []).map(h => h.en)), faltan = (b || []).filter(h => !ya.has(h.en)); return faltan.length ? [...(a || []), ...faltan] : a || []; };
const laQueVale = (gana, otro, historia) => { const ya = new Set(historia.map(h => h.en)); return [gana, otro].find(x => estaCancelado(x) && !ya.has(x.canceladoEn)); };
export function unirCancelado(gana, otro) {
  if (!gana || !otro) return gana || otro;
  const historia = unirHistoria(gana.historialCancelacion, otro.historialCancelacion), c = laQueVale(gana, otro, historia), conHistoria = historia.length > (gana.historialCancelacion || []).length ? { historialCancelacion: historia } : {};
  if (c === gana || (!c && !estaCancelado(gana))) return conHistoria.historialCancelacion ? { ...gana, ...conHistoria } : gana;
  return c ? { ...gana, ...conHistoria, cancelado: true, motivoCancelacion: c.motivoCancelacion, canceladoPor: c.canceladoPor, canceladoEn: c.canceladoEn } : { ...gana, ...conHistoria, cancelado: false };
}
// ¿A `a` le falta enterarse de algo de `b`? (`b` es la unión de las dos)
const leFaltaEnterarse = (a, b) => estaCancelado(a) !== estaCancelado(b) || (b?.historialCancelacion || []).length > (a?.historialCancelacion || []).length || leFaltanCampos(a, b);
const DE_DINERO = { unir: (gana, otro) => (!gana || !otro ? gana || otro : unirCancelado(unirCampos(gana, otro), otro)), falta: leFaltaEnterarse };
// UN PAGO DE VERDAD NO DESAPARECE porque otro canceló la deuda sin saber que se había pagado: si llega un abono vivo que la cancelación no
// traía, la deuda vuelve a contar y queda dicho por qué (`porAbono`), para que una persona lo vea. Si quien la canceló ya lo veía, sabía lo
// que hacía (la app se lo avisa antes): sigue cancelada.
function unirDeuda(gana, otro) {
  if (!gana || !otro) return gana || otro;
  const u = unirCancelado(unirCredito(unirCampos(gana, otro), otro), otro); if (!estaCancelado(u)) return u;
  const c = [gana, otro].find(x => estaCancelado(x) && x.canceladoEn === u.canceladoEn) || gana, vio = new Set((c.abonos || []).map(a => a.id)), nuevos = u.abonos.filter(a => !estaCancelado(a) && !vio.has(a.id)); if (!nuevos.length) return u;
  return { ...u, cancelado: false, historialCancelacion: [...(u.historialCancelacion || []), { motivo: u.motivoCancelacion, por: u.canceladoPor, en: u.canceladoEn, reactivadoPor: "un abono que llegó después", reactivadoEn: u.canceladoEn, porAbono: nuevos.map(a => a.id) }] };
}
// ¿Volvió a contar porque le llegó un abono, y nadie ha dicho nada desde entonces? La cancelación que tenía, o nada.
export const volvioPorUnAbono = (cr) => { const h = (cr?.historialCancelacion || []).at(-1); return cr && !estaCancelado(cr) && h?.porAbono && (cr.abonos || []).some(a => h.porAbono.includes(a.id) && !estaCancelado(a)) ? h : null; };
export const UNIONES_DE_REGISTROS = { ingresos: DE_DINERO, egresos: DE_DINERO, prestamos: DE_DINERO, cajachica: DE_DINERO, aplicaciones: DE_DINERO,
  creditos: { unir: unirDeuda, falta: (a, b) => leFaltanAbonos(a, b) || leFaltaEnterarse(a, b) }, embarques: { unir: unirEmbarque, falta: leFaltanCobros }, cosechas: { unir: unirCosecha, falta: leFaltaCosecha }, terminados: { unir: unirLote, falta: leFaltanMovimientos } };

// CERRAR UNA TARIMA QUE TODAVÍA TRAE CAJAS. Antes bastaba un «¿Confirmar?» y esas cajas salían de circulación sin que
// quedara por qué ni quién. Ahora, si trae cajas, hay que decir el porqué; cerrarla queda con quién y cuándo.
export function cerrarTarima(estiba, { saldo, motivo = "", quien = null, cuando }) {
  const s = Number(saldo) || 0, m = String(motivo || "").trim();
  if (!estiba?.id) return { ok: false, dice: "Falta cuál tarima." };
  if (estiba.estado === "consumida") return { ok: false, dice: "Esa tarima ya estaba cerrada." };
  if (s > 0 && !m) return { ok: false, dice: `La tarima todavía trae ${s} cajas: di por qué se cierra (se mermó, se mezcló con otra, se contó y no había…).` };
  return { ok: true, estiba: { ...estiba, estado: "consumida", saldoAlCerrar: s, cerradaManual: s > 0, cerrada: { cuando, quien, ...(m ? { motivo: m } : {}) } } };
}

// LAS CATEGORÍAS APARTE (corona, grano, deshecho, pata de perro) van al almacén como un artículo por categoría, con
// identidad propia: dos teléfonos que registran corona el mismo día llegan al MISMO artículo. Lo que entra es un
// MOVIMIENTO; nadie le escribe la existencia.
export const idDeArticuloAparte = (categoria) => "art-ajo-" + String(categoria || "?").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

// LA MARCA DE NACIMIENTO (`_nace`). La parte al azar del identificador hace una coincidencia casi imposible, pero eso lo
// decide el teléfono. La que de verdad cuida es la BASE (hoja 56): cada registro capturado nace con esta marca, que
// viaja con él para siempre; si a un identificador ocupado llega un registro con OTRA marca, la base lo rechaza y el
// guardado queda intacto. Sólo la llevan los identificadores hechos al momento (`unico()` o los de un evento); los de
// nombre propio (recibir una compra, comprar una solicitud, una configuración) son «el mismo hecho» a propósito.
// OJO: el identificador ENTERO tiene que ser el hecho al momento (prefijo de letras + hora + azar). Uno de nombre propio
// que lleva DENTRO el identificador de otra cosa (`eg-sol-<solicitud>-0`, `eg-<movimiento de caja>`,
// `alm_entrada-compra-<compra>-0`) NO lleva marca: antes la llevaba, y entonces el mismo hecho capturado en dos teléfonos
// sin señal se rechazaba y se reubicaba como si fuera otro — o sea, se duplicaba.
const HECHO_AL_MOMENTO = /^[A-Za-z_]*\d{13}[a-z0-9]{7}\d{0,5}$|^ev-[a-z0-9]+-[a-z0-9]+-[a-z0-9]{7}$/;
// La marca sale del generador de azar del sistema (no del mismo que usa el identificador): si dos teléfonos coinciden
// en el identificador, que coincidan además en esto no es cosa de suerte.
export const marcaNueva = () => {
  try { const b = new Uint8Array(12); globalThis.crypto.getRandomValues(b); return Array.from(b, x => x.toString(16).padStart(2, "0")).join(""); }
  catch { return `${Math.random().toString(36).slice(2, 12)}${Math.random().toString(36).slice(2, 12)}`; }
};
export function conNacimiento(item, marca = marcaNueva) {
  if (!item || item._nace || !HECHO_AL_MOMENTO.test(String(item.id || ""))) return item;
  return { ...item, _nace: marca() };
}
// Al corregir un registro, su marca no se pierde aunque la pantalla lo haya vuelto a armar sin ella.
export const conservarNacimiento = (item, guardado) => (item && !item._nace && guardado?._nace ? { ...item, _nace: guardado._nace } : item);
export const esIdentificadorOcupado = (e) => /identificador_ocupado/.test(String(e?.message || e || ""));

// ALTA DE UN CULTIVO desde la app. Antes sólo entraban por la hoja de Excel de catálogos: en un rancho que arranca
// limpio nadie podía dar de alta «Ajo», y sin cultivo no hay calendario, ciclos ni resultado por cultivo.
// El identificador sale del NOMBRE: dos teléfonos que dan de alta el mismo cultivo sin señal dejan uno solo.
const sinAcentos = (t) => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase().replace(/\s+/g, " ");
// LAS ETAPAS DE UN CULTIVO (su calendario: preparación, siembra, desarrollo, cosecha…). Antes sólo entraban por la hoja
// de Excel: un cultivo dado de alta en la app no tenía etapas y el avance por fase, el calendario y Operación salían
// vacíos. La app no las inventa: las escribe quien sabe (Fito). Se revisa que cada una tenga nombre, que empiece antes
// de terminar, que vayan en orden sin encimarse y que no pasen de lo que dura el cultivo.
const num_ = (v) => (v === "" || v == null ? NaN : Number(v));
export function revisarEtapas(etapas = [], duracionDias = null) {
  const limpias = (etapas || []).map(e => ({ etapa: String(e?.etapa || "").trim().replace(/\s+/g, " "), diaInicio: num_(e?.diaInicio), diaFin: num_(e?.diaFin) }))
    .filter(e => e.etapa || Number.isFinite(e.diaInicio) || Number.isFinite(e.diaFin));
  if (limpias.length === 0) return { ok: false, dice: "Escribe al menos una etapa." };
  for (const [i, e] of limpias.entries()) {
    const n = `La etapa ${i + 1}${e.etapa ? ` («${e.etapa}»)` : ""}`;
    if (!e.etapa) return { ok: false, dice: `${n} no tiene nombre.` };
    if (!Number.isInteger(e.diaInicio) || !Number.isInteger(e.diaFin) || e.diaInicio < 0) return { ok: false, dice: `${n}: faltan sus días (desde qué día y hasta qué día, contados desde la siembra).` };
    if (e.diaFin <= e.diaInicio) return { ok: false, dice: `${n} termina antes de empezar.` };
    if (duracionDias && e.diaFin > Number(duracionDias)) return { ok: false, dice: `${n} termina el día ${e.diaFin}, pero el cultivo dura ${duracionDias} días.` };
    if (i > 0 && e.diaInicio < limpias[i - 1].diaFin) return { ok: false, dice: `${n} empieza antes de que termine la anterior: van en orden y sin encimarse.` };
    if (limpias.slice(0, i).some(x => sinAcentos(x.etapa) === sinAcentos(e.etapa))) return { ok: false, dice: `${n} se repite.` };
  }
  return { ok: true, etapas: limpias };
}

export function revisarCultivo(form, cultivos = []) {
  const nombre = String(form?.nombre || "").trim().replace(/\s+/g, " ");
  if (!nombre) return { ok: false, dice: "Falta el nombre del cultivo." };
  const otro = (cultivos || []).find(c => sinAcentos(c.nombre) === sinAcentos(nombre));
  if (otro) return { ok: false, dice: `Ya está dado de alta ${otro.nombre}. Si es otra clase del mismo cultivo, agrégala como variedad.` };
  const dias = Number(form?.duracionDias);
  if (!Number.isInteger(dias) || dias < 20 || dias > 730) return { ok: false, dice: "Falta cuántos días dura de la siembra a la cosecha (entre 20 y 730). Con eso se calcula la fecha estimada de cosecha." };
  const unidad = String(form?.unidadCosecha || "").trim() || "kg";
  return { ok: true, cultivo: { id: `cul_${sinAcentos(nombre).replace(/[^a-z0-9]+/g, "_")}`, nombre, emoji: "🌱", duracionDias: dias, unidadCosecha: unidad, camasPorHa: 0, fenologia: [], variedades: [] } };
}

// ALTA DE RANCHOS Y PARCELAS. Antes «Crear» no hacía nada si faltaba un dato (y no decía cuál), dejaba crear una parcela
// sin rancho y dos con el mismo nombre; y se podía ELIMINAR una parcela con actividades, siembras o gastos, que se
// quedaban apuntando a nada.
export function revisarRancho(form, ranchos = []) {
  const nombre = String(form?.nombre || "").trim().replace(/\s+/g, " ");
  if (!nombre) return { ok: false, dice: "Falta el nombre del rancho." };
  const otro = (ranchos || []).find(r => r.id !== form.id && sinAcentos(r.nombre) === sinAcentos(nombre));
  if (otro) return { ok: false, dice: `Ya hay un rancho que se llama ${otro.nombre}.` };
  if (!(Number(form?.hectareas) > 0)) return { ok: false, dice: "Faltan las hectáreas del rancho." };
  return { ok: true, nombre };
}
export function revisarParcela(form, parcelas = [], ranchos = []) {
  const nombre = String(form?.nombre || "").trim().replace(/\s+/g, " ");
  if (!(ranchos || []).length) return { ok: false, dice: "Primero da de alta un rancho: cada parcela pertenece a uno." };
  const ranchoId = (ranchos || []).some(r => r.id === form?.ranchoId) ? form.ranchoId : ranchos[0].id;
  if (!nombre) return { ok: false, dice: "Falta el nombre de la parcela." };
  const otra = (parcelas || []).find(p => p.id !== form.id && p.ranchoId === ranchoId && sinAcentos(p.nombre) === sinAcentos(nombre));
  if (otra) return { ok: false, dice: `En ese rancho ya hay una parcela que se llama ${otra.nombre}.` };
  if (!String(form?.cultivo || "").trim()) return { ok: false, dice: "Falta el cultivo principal (el que tiene o va a tener)." };
  if (!(Number(form?.hectareas) > 0)) return { ok: false, dice: "Faltan las hectáreas de la parcela." };
  return { ok: true, nombre, ranchoId, cultivo: String(form.cultivo).trim() };
}
// Qué hay registrado sobre una parcela. Si hay algo, no se elimina.
const COLECCIONES_CON_PARCELA = [["actividades", "actividades"], ["siembras", "siembras"], ["cosechas", "cosechas"], ["egresos", "gastos"], ["ingresos", "ingresos"], ["aplicaciones", "aplicaciones"], ["estibas", "estibas"], ["indicaciones", "tareas o indicaciones"], ["incidencias", "reportes"], ["cajachica", "movimientos de caja"]];
export function usoDeParcela(data, parcelaId) {
  const partes = [];
  for (const [col, nombre] of COLECCIONES_CON_PARCELA) {
    const n = (data?.[col] || []).filter(x => x && (x.parcelaId === parcelaId || (Array.isArray(x.parcelas) && x.parcelas.includes(parcelaId)) || (Array.isArray(x.parcelaIds) && x.parcelaIds.includes(parcelaId)))).length;
    if (n) partes.push({ que: nombre, cuantos: n });
  }
  const ev = (data?.eventos || []).filter(e => e?.datos?.parcelaId === parcelaId).length;
  if (ev) partes.push({ que: "registros de trabajo, almacén o mapa", cuantos: ev });
  return { usada: partes.length > 0, partes, dice: partes.length ? `No se puede eliminar: tiene ${partes.map(p => `${p.cuantos} ${p.que}`).join(", ")}. Lo registrado se quedaría sin su parcela.` : "" };
}

// UN PROVEEDOR, UNA FICHA (defecto 14). Deudas guardaba el proveedor como texto y Proveedores como ficha: el mismo
// proveedor salía como dos y su deuda no se juntaba. Ahora una deuda nueva apunta a la ficha (`proveedorId`); si se
// escribe un nombre que ya existe (sin importar acentos ni mayúsculas) se usa esa ficha; y las deudas de antes, que
// sólo traen el texto, se leen como de la ficha que se llama igual. Nada se reescribe.
export const nombreLlano = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().replace(/\s+/g, " ").trim();
export const fichaDeProveedor = (nombre, proveedores = []) => (nombreLlano(nombre) ? (proveedores || []).find(p => nombreLlano(p.nombre) === nombreLlano(nombre)) || null : null);
export function esDelProveedor(credito, proveedor) {
  if (!credito || !proveedor) return false;
  if (credito.proveedorId) return credito.proveedorId === proveedor.id;
  return !!nombreLlano(credito.proveedor) && nombreLlano(credito.proveedor) === nombreLlano(proveedor.nombre);
}
export const nombreDelProveedor = (credito, proveedores = []) => (proveedores || []).find(p => p.id === credito?.proveedorId)?.nombre || credito?.proveedor || "";

// UNA MÁQUINA, UNA FICHA. Se podía dar de alta una máquina sin nombre, o la misma dos veces: su diésel, su horómetro y su
// costo real quedaban partidos en dos. El mismo nombre con otras mayúsculas o acentos es la misma máquina.
export function revisarMaquina(form, maquinaria = [], { propioId = null } = {}) {
  const nombre = String(form?.nombre || "").trim().replace(/\s+/g, " ");
  if (!nombre) return { ok: false, dice: "Falta el nombre de la máquina." };
  if ((maquinaria || []).some(m => m.id !== propioId && nombreLlano(m.nombre) === nombreLlano(nombre))) return { ok: false, dice: `Ya hay una máquina que se llama «${nombre}».` };
  const c = Number(form?.costo_hora ?? 0); if (!(c >= 0)) return { ok: false, dice: "El costo por hora es un número (0 si no se cobra por hora)." };
  return { ok: true, nombre };
}

// CUÁNDO UN ARTÍCULO ESTÁ BAJO. Antes «existencia ≤ mínimo» marcaba crítico a TODO artículo sin mínimo capturado que
// estuviera en cero (el ajo de categoría aparte recién creado, una herramienta prestada): alarmas que no lo eran, y las
// alarmas falsas enseñan a ignorar las de verdad. Sin mínimo no hay «bajo»; en negativo sí se avisa (falta explicar algo).
export function nivelDeExistencia(articulo) {
  const e = Number(articulo?.existencia) || 0, m = Number(articulo?.minimo) || 0;
  if (e < 0) return "negativo";
  if (!(m > 0)) return "ok";
  if (e <= m) return "critico";
  if (e <= m * 1.5) return "bajo";
  return "ok";
}
export const estaCritico = (a) => ["critico", "negativo"].includes(nivelDeExistencia(a));

// UNA SIEMBRA CON ALGO REGISTRADO NO SE ELIMINA. Antes bastaba un «¿Eliminar?» y las actividades, los gastos, la
// cosecha y las estibas de esa temporada se quedaban sin ciclo (y la trazabilidad de las estibas, sin siembra). Igual
// que una parcela: si tiene registros se dice cuáles; si se sembró por error y no tiene nada, sí se puede.
const COLECCIONES_CON_SIEMBRA = [["actividades", "actividades"], ["egresos", "gastos"], ["ingresos", "ingresos"], ["aplicaciones", "aplicaciones"], ["estibas", "estibas"], ["avances_fase", "avances reportados"], ["indicaciones", "tareas"]];
export function usoDeSiembra(data, siembraId) {
  const partes = [];
  for (const [col, nombre] of COLECCIONES_CON_SIEMBRA) {
    const n = (data?.[col] || []).filter(x => x && x.siembraId === siembraId).length;
    if (n) partes.push({ que: nombre, cuantos: n });
  }
  const cos = (data?.cosechas || []).reduce((s, c) => s + (c?.registros || []).filter(r => r && r.siembraId === siembraId && !r.cancelado).length, 0);
  if (cos) partes.push({ que: "registros de cosecha", cuantos: cos });
  const semilla = (data?.siembras || []).filter(x => x && x.id !== siembraId && x.semilla?.siembraId === siembraId).length;
  if (semilla) partes.push({ que: "siembras con su semilla", cuantos: semilla });
  return { usada: partes.length > 0, partes, dice: partes.length ? `No se puede eliminar: tiene ${partes.map(p => `${p.cuantos} ${p.que}`).join(", ")}. Lo registrado se quedaría sin su temporada. Si ya terminó, márcala como cosechada.` : "" };
}

// UNA TEMPORADA (el periodo con que se mide un resultado). Cerrarla y reabrirla cambia qué dinero entra en su resultado,
// así que queda quién y cuándo; reabrir pide el porqué y, si la fecha de fin la puso el cierre, la quita (antes la
// temporada reabierta seguía terminando el día que se cerró y lo de después ya no le entraba).
export function revisarTemporada(form) {
  if (!String(form?.nombre || "").trim() || !form?.fechaInicio) return { ok: false, dice: "Falta el nombre o la fecha de inicio." };
  if (form.fechaFin && form.fechaFin < form.fechaInicio) return { ok: false, dice: "La fecha de fin no puede ser antes del inicio." };
  return { ok: true };
}
export function cerrarTemporada(ciclo, { hoy, quien, cuando }) {
  if (!ciclo?.id || ciclo.estado === "cerrado") return { ok: false, dice: "Esa temporada ya está cerrada." };
  const puesta = !ciclo.fechaFin;
  return { ok: true, ciclo: { ...ciclo, estado: "cerrado", fechaFin: ciclo.fechaFin || hoy, cierre: { quien, cuando, finPuestaAlCerrar: puesta }, historial: [...(ciclo.historial || []), { que: "cerrada", quien, cuando }] } };
}
export function reabrirTemporada(ciclo, { motivo, quien, cuando }) {
  if (!ciclo?.id || ciclo.estado !== "cerrado") return { ok: false, dice: "Esa temporada no está cerrada." };
  if (!String(motivo || "").trim()) return { ok: false, dice: "Para reabrir una temporada hay que decir por qué." };
  const { cierre, ...resto } = ciclo;
  return { ok: true, ciclo: { ...resto, estado: "activo", fechaFin: cierre?.finPuestaAlCerrar ? "" : ciclo.fechaFin, historial: [...(ciclo.historial || []), { que: "reabierta", quien, cuando, motivo: String(motivo).trim() }] } };
}

/* ──── LA CALIDAD Y SU ORIGEN (Luis, 23 nov) ────
   «Hay que estudiar la trazabilidad de los ajos y con eso la calidad del ajo en bruto; con eso vamos a saber si subimos o
   bajamos la velocidad a la corrida… queda registrado que de esa parcela o ese grupo trazable a la tarima que se está
   corriendo… así fue que bajó la calidad». Cada muestra de calidad guarda qué había en la mesa, de qué parcelas venía
   (la traza de siempre: padres hasta la parcela) y a qué ritmo iba la corredora. Esto sólo lo junta y lo enseña: la app
   informa, Migue manda. */
export function parcelasDeEstiba(estibas, estibaId, visto = new Set()) {
  if (!estibaId || visto.has(estibaId)) return []; visto.add(estibaId);
  const e = (estibas || []).find(x => x.id === estibaId); if (!e) return [];
  const l = [...(e.parcelasOrigen || []), ...(e.parcelaId ? [e.parcelaId] : []), ...(e.padres || []).flatMap(p => parcelasDeEstiba(estibas, p, visto))];
  return [...new Set(l.filter(Boolean))];
}
export function origenDeLaMesa({ estibas = [], enMesa = [], modo = "preciso" }) {
  const tarimas = [...new Set((enMesa || []).filter(Boolean))].map(id => { const e = estibas.find(x => x.id === id); return e ? { id, codigo: e.codigo || id, fase: e.fase || "", padres: (e.padres || []).map(p => estibas.find(x => x.id === p)?.codigo || p) } : { id, codigo: id, fase: "", padres: [] }; });
  const parcelas = [...new Set(tarimas.flatMap(t => parcelasDeEstiba(estibas, t.id)))].sort();
  return { modo, tarimas, parcelas };
}
// Juntar las muestras por origen (las parcelas de lo que había en la mesa) y ritmo. El % es de cabezas, no promedio de
// porcentajes: una muestra de 20 cabezas no pesa lo mismo que una de 200.
export function calidadPorOrigen(muestras = []) {
  const grupos = new Map(); let sinOrigen = 0;
  for (const m of muestras || []) {
    const t = Number(m.totalCabezas) || 0; if (!(t > 0)) continue;
    const ps = m.origen?.parcelas || []; if (!ps.length) { sinOrigen++; continue; }
    const k = `${ps.join("+")}|${m.ritmo || "sin ritmo"}`;
    const g = grupos.get(k) || { parcelas: ps, ritmo: m.ritmo || "sin ritmo", muestras: 0, cabezas: 0, buenas: 0, tarimas: new Set(), ultima: "" };
    g.muestras++; g.cabezas += t; g.buenas += t - (Number(m.malos) || 0); (m.origen.tarimas || []).forEach(x => g.tarimas.add(x.codigo)); if ((m.fecha || "") > g.ultima) g.ultima = m.fecha || "";
    grupos.set(k, g);
  }
  const filas = [...grupos.values()].map(g => ({ ...g, tarimas: [...g.tarimas], pct: g.cabezas ? Math.round(g.buenas / g.cabezas * 1000) / 10 : null }))
    .sort((a, b) => a.parcelas.join().localeCompare(b.parcelas.join()) || ORDEN_RITMO.indexOf(a.ritmo) - ORDEN_RITMO.indexOf(b.ritmo));
  return { filas, sinOrigen };
}
const ORDEN_RITMO = ["bajo", "medio", "alto", "sin ritmo"];
// La tendencia, dicha como dato: cómo venía, cómo viene, a qué ritmo y de dónde. Nunca dice qué hacer.
export function tendenciaDeCalidad(muestrasDeHoy = [], { nombreParcela = (id) => id } = {}) {
  if (muestrasDeHoy.length < 2) return null;
  const [actual, previo] = muestrasDeHoy;   // la más reciente primero
  const a = actual.pctBueno || 0, p = previo.pctBueno || 0, dif = a - p;
  const dir = Math.abs(dif) < 0.01 ? "igual" : dif > 0 ? "mejor" : "peor";
  const de = (m) => (m.origen?.tarimas?.length ? `${m.origen.tarimas.map(t => t.codigo).join(", ")}${m.origen.parcelas?.length ? ` (${m.origen.parcelas.map(nombreParcela).join(", ")})` : ""}` : "");
  const cambioOrigen = de(actual) && de(previo) && de(actual) !== de(previo);
  const partes = [
    `${dir === "peor" ? "Bajó" : dir === "mejor" ? "Subió" : "Se mantiene"} de ${(p * 100).toFixed(1)}% a ${(a * 100).toFixed(1)}% de bueno.`,
    actual.ritmo ? `${actual.ritmo === previo.ritmo ? "Ibas" : "Ahora vas"} a ritmo ${actual.ritmo}${previo.ritmo && actual.ritmo !== previo.ritmo ? ` (antes ${previo.ritmo})` : ""}.` : "",
    de(actual) ? `En la mesa: ${de(actual)}${cambioOrigen ? `; antes: ${de(previo)}` : ""}.` : "Esta muestra no dice qué había en la mesa.",
  ];
  return { dir, actual: a, previo: p, dif, ritmo: actual.ritmo || "", cambioOrigen: !!cambioOrigen, dice: partes.filter(Boolean).join(" ") };
}

// LOS AVISOS DEL INICIO, EN ORDEN (7 dic): el inicio enseña dos de entrada y los demás a un toque, así que el orden decide
// qué se ve. Primero la seguridad de personas (no entrar, no cortar), luego lo rojo, lo ámbar y al final lo que es un
// dato que falta. Dentro de cada nivel, el orden en que se armaron.
const NIVEL_DE_AVISO = { red: 1, gold: 2, blue: 3 };
export const ordenarAvisos = (avisos = []) => avisos.map((a, i) => ({ a, i })).sort((x, y) => ((y.a.seguridad ? 1 : 0) - (x.a.seguridad ? 1 : 0)) || ((NIVEL_DE_AVISO[x.a.tipo] || 9) - (NIVEL_DE_AVISO[y.a.tipo] || 9)) || x.i - y.i).map(x => x.a);

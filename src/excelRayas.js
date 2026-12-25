// ============================================================
//  AgroGestión — El Excel antiguo de rayas («Formato de Lista de Rayas 2024»)
//  Puro: recibe los renglones de una hoja y devuelve lo que se puede leer.
//
//  De ese Excel se recuperan DOS cosas, y nada más:
//  1. Sus catálogos de claves (actividades, ubicaciones, cultivos) como
//     REFERENCIAS HISTÓRICAS: «en este archivo, A07 era Desgranar». No son
//     definiciones: los significados cambiaron entre versiones del Excel, así
//     que cada una lleva de qué archivo salió y de qué fechas era, y su
//     vigencia queda «por confirmar». Una misma clave puede tener varias.
//  2. Las hojas semanales (un renglón por trabajador, tres columnas por día:
//     actividad · ubicación · cultivo) como rayas históricas: quién hizo qué,
//     dónde y en qué cultivo, día por día.
//
//  LO QUE NO SE RECUPERA, A PROPÓSITO
//  · El tabulador de sueldos, las percepciones y las retenciones: son datos de
//    pago de personas. De este archivo no sale ningún pago ni ningún sueldo.
//  · Los importes que el Excel calculó: muchas semanas traen #N/A (el nombre de
//    la ubicación dejó de coincidir con el catálogo y ese día ya no se contó).
//  · La regla «una ubicación = un cultivo para siempre»: el cultivo que traía
//    cada día se guarda como lo que DECÍA el Excel, no como verdad de la parcela.
//  · La lista de gastos de cada hoja: es la misma copiada de una semana a otra.
// ============================================================

const texto = (v) => (v === null || v === undefined ? "" : String(v)).replace(/\s+/g, " ").trim();
const plano = (v) => texto(v).normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase();
const esError = (v) => /^#(N\/A|N\/D|REF!|VALUE!|¡?VALOR!|NAME\?|¿?NOMBRE\?|DIV\/0!)/i.test(texto(v));
// Con las faltas de ortografía con que de verdad se escriben en las hojas («DISIEMBRE»).
const MESES = { ENERO: 1, FEBRERO: 2, MARZO: 3, ABRIL: 4, MAYO: 5, JUNIO: 6, JULIO: 7, AGOSTO: 8, SEPTIEMBRE: 9, SETIEMBRE: 9, OCTUBRE: 10, OCTUVRE: 10, NOVIEMBRE: 11, NOBIEMBRE: 11, DICIEMBRE: 12, DISIEMBRE: 12 };
const dia = (a, m, d) => `${a}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
const sumarDias = (f, n) => { const [a, m, d] = f.split("-").map(Number), x = new Date(Date.UTC(a, m - 1, d + n)); return dia(x.getUTCFullYear(), x.getUTCMonth() + 1, x.getUTCDate()); };
// Un código al final del nombre: «Desgranar A07», «SAN FELIPE 4 SF4», «CANAL CAN». Tres signos, con letra al principio.
const CODIGO = /^[A-Z][A-Z0-9]{2}$/;
export function separarCodigo(nombre) {
  const t = texto(nombre), partes = t.split(" ");
  const ultimo = plano(partes[partes.length - 1]);
  if (partes.length >= 2 && CODIGO.test(ultimo) && /\d|^[A-Z]{3}$/.test(ultimo)) return { codigo: ultimo, nombre: partes.slice(0, -1).join(" ") };
  return { codigo: "", nombre: t };
}

// «Semana del 30 de Septiembre al 06 de Octubre del 2024» → { desde, hasta }. null si no se entiende: no se supone.
// También como se escribió en 2026: «SEMANA DEL 5 AL 10 DE ENERO 2026» (sin «del» antes del año), «DEL 30 AL 4 DE ABRIL
// 2026» (cruza de mes sin decir el primero: es el mes de antes) y «DEL 29 DE DISIEMBRE 25 AL 3 DE ENERO 26» (años de dos cifras).
export function fechasDeSemana(titulo) {
  const t = plano(titulo), m = /DEL? (\d{1,2})(?: DE ([A-Z]+))?(?:(?: DEL?)? (\d{2,4}))? AL (\d{1,2}) DE ([A-Z]+)(?: DEL?)? (\d{2,4})\b/.exec(t);
  if (!m) return null;
  const año = (v) => (v.length === 2 ? 2000 + Number(v) : Number(v));
  const anio = año(m[6]), mesFin = MESES[m[5]];
  let mesIni = m[2] ? MESES[m[2]] : mesFin, anioIni = m[3] ? año(m[3]) : anio;
  if (!mesFin || !mesIni) return null;
  // «Del 30 al 4 de abril»: el primer día es del mes anterior.
  if (!m[2] && Number(m[1]) > Number(m[4])) { mesIni = mesFin === 1 ? 12 : mesFin - 1; if (mesFin === 1) anioIni = anio - 1; }
  else if (!m[3] && mesIni > mesFin) anioIni = anio - 1;
  const desde = dia(anioIni, mesIni, Number(m[1])), hasta = dia(anio, mesFin, Number(m[4]));
  return desde <= hasta ? { desde, hasta } : null;
}

/* ════════════ 1 · LOS CATÁLOGOS ════════════ */
const CLASE_DE_SECCION = (titulo) => { const t = plano(titulo); return /ACTIVIDAD/.test(t) ? "actividad" : /UBICACI/.test(t) ? "ubicacion" : /PRODUCTO|CULTIVO/.test(t) ? "cultivo" : null; };
// Busca tablas «CÓDIGO | NOMBRE» con su título arriba (ACTIVIDADES, UBICACIONES, PRODUCTOS). Lo demás (trabajadores,
// tabulador de sueldos) no tiene esa forma o no tiene esa clase, y no se toca.
export function leerCatalogos(filas = []) {
  const referencias = [], secciones = [];
  for (let i = 0; i < Math.min(filas.length, 12); i++) {
    const f = filas[i] || [];
    for (let c = 0; c < f.length - 1; c++) {
      if (plano(f[c]) !== "CODIGO" || plano(f[c + 1]) !== "NOMBRE") continue;
      // El título: la celda con texto más cercana hacia arriba, en esa columna o las dos de junto.
      let titulo = "";
      for (let r = i - 1; r >= 0 && !titulo; r--) for (const k of [c, c + 1, c - 1]) { const v = texto((filas[r] || [])[k]); if (v) { titulo = v; break; } }
      const clase = CLASE_DE_SECCION(titulo); if (!clase) continue;
      const conCultivo = clase === "ubicacion" && /CULTIVO/.test(plano(f[c + 2]));
      let n = 0, vacios = 0;
      for (let r = i + 1; r < filas.length && vacios < 3; r++) {
        const cod = plano((filas[r] || [])[c]).replace(/\s+/g, ""), nom = texto((filas[r] || [])[c + 1]);
        if (!cod && !nom) { vacios++; continue; }
        vacios = 0;
        if (!nom || esError(nom)) continue;
        const s = separarCodigo(nom), significado = s.codigo && (!cod || s.codigo === cod) ? s.nombre : nom;
        const cultivoAsociado = conCultivo ? plano((filas[r] || [])[c + 2]) : "";
        // Sin código en el catálogo (pasa con varias bodegas): la clave es el nombre mismo, que es como se escribía.
        const clave = cod || s.codigo || plano(significado).replace(/\s+/g, ""), mas = cultivoAsociado && !esError(cultivoAsociado) ? { cultivoAsociado } : {};
        referencias.push({ clave, clase, significado, escrita: nom, sinCodigo: !cod && !s.codigo, ...mas });
        // En las hojas semanales la misma cosa se escribió a veces con su código y a veces sólo con el nombre («SAN FELIPE 4
        // SF4» y «SAN FELIPE 4»): el nombre también se guarda como referencia, apuntando a su código.
        const porNombre = plano(significado).replace(/[^A-Z0-9]/g, "");
        if (porNombre && porNombre !== clave && porNombre.length <= 24) referencias.push({ clave: porNombre, clase, significado, escrita: nom, aliasDe: clave, ...mas });
        n++;
      }
      if (n) secciones.push({ titulo, clase, renglones: n });
    }
  }
  return { referencias, secciones };
}

/* ════════════ 2 · LA HOJA SEMANAL ════════════ */
const DIAS = ["LUNES", "MARTES", "MIERCOLES", "JUEVES", "VIERNES", "SABADO", "DOMINGO"];
// ¿Es una hoja semanal? Tiene un renglón con los días y, abajo, «ACTIVIDAD / UBICACIÓN» repetido. null si no lo es.
export function leerRayaSemanal(filas = []) {
  let i = -1, columnas = [];
  for (let r = 0; r < Math.min(filas.length, 10); r++) {
    const cols = (filas[r] || []).map((v, c) => ({ d: DIAS.indexOf(plano(v)), c })).filter(x => x.d >= 0);
    if (cols.length >= 5 && cols.every((x, k) => k === 0 || x.c > cols[k - 1].c)) { i = r; columnas = cols; break; }
  }
  if (i < 0) return null;
  const sub = (filas[i + 1] || []).map(plano);
  // 2024: «ACTIVIDAD» en su columna y la ubicación en la de junto. 2026: «Actibidad Uvicasion» en UNA celda por día, y en
  // esa celda va todo junto («A16 RA4 AJOS»).
  if (!columnas.every(x => /^ACTI[VB]IDAD/.test(sub[x.c] || ""))) return null;
  const junto = columnas.some(x => /U[VB]ICA[CS]ION/.test(sub[x.c] || ""));
  if (!junto && !columnas.every(x => sub[x.c] === "ACTIVIDAD")) return null;
  const ancho = columnas[1].c - columnas[0].c, conCultivo = !junto && ancho >= 3 && sub[columnas[0].c + 2] === "CULTIVO";
  // El nombre: la columna «NOMBRE» en el renglón de los días o en los dos de abajo (en 2026 va abajo, con «Número»).
  let colNombre = -1, colNumero = -1, rEnc = i;
  for (let r = i; r <= i + 2 && colNombre < 0; r++) { const enc = (filas[r] || []).map(plano); colNombre = enc.findIndex(v => /NOMBRE/.test(v)); if (colNombre >= 0) { rEnc = r; colNumero = enc.findIndex(v => /^NUMERO/.test(v)); } }
  if (colNombre < 0) colNombre = Math.max(0, columnas[0].c - 1);
  // 2026: lo que se le PAGÓ en efectivo esa semana («PAGO», a la derecha del último día) y lo que abonó a su préstamo
  // («PAGOS DE PRESTAMO», escrito de arriba abajo). Entre los dos, a veces cómo se pagó («PAGADO», «INTERNET»).
  const ultimoDia = columnas[columnas.length - 1].c + (junto ? Math.max(1, ancho) - 1 : ancho - 1);
  let colPago = -1, colAbono = -1;
  for (let r = 0; r <= Math.min(rEnc + 1, filas.length - 1); r++) (filas[r] || []).forEach((v, c) => {
    if (c <= ultimoDia) return;
    const t = plano(v);
    if (colPago < 0 && /^PAGO$/.test(t)) colPago = c;
    if (colAbono < 0 && /PRESTAMO/.test(t)) colAbono = c;
  });
  if (colAbono >= 0 && colAbono <= colPago) colAbono = -1;
  let semana = null;
  // El título puede venir partido en varias celdas («SEMANA | DEL | 5 | AL | 10 | DE | ENERO | 2026»): se lee junto.
  for (let r = 0; r < i && !semana; r++) { const f = filas[r] || []; for (const v of f) { semana = fechasDeSemana(v); if (semana) break; } if (!semana) semana = fechasDeSemana(f.map(texto).filter(Boolean).join(" ")); }
  const registros = [], descartadas = [], pagos = [], caja = []; let sinActividad = 0, conError = 0, ultimoRenglon = rEnc, totalEscrito = null; const prestamosDados = [];
  const numero = (v) => { if (typeof v === "number") return v; const t = texto(v).replace(/[$,\s]/g, ""); return /^-?\d+(\.\d+)?$/.test(t) ? Number(t) : null; };
  let r = Math.max(i + 2, rEnc + 1);
  for (; r < filas.length; r++) {
    const f = filas[r] || [], primera = plano(f.find(v => texto(v)) ?? "");
    if (/^TOTALES|LISTA DE RAYAS AJENOS|^INGRE?SOS|^DEUDA ANTERIOR/.test(primera)) break;   // lo que sigue son cuadrillas, cuentas y préstamos
    // «TOTAL GASTADO» a media hoja (2026, semana 1): ahí acaban las personas y empieza la cuenta de la caja.
    if (f.some((v, c) => c !== colNombre && /^TOTAL/.test(plano(v)))) break;
    let nombre = texto(f[colNombre]);
    // El renglón sin nombre con un número en la columna del pago es la SUMA que escribió quien hizo la hoja: se guarda para
    // comparar contra lo que suman las personas (si no da, se dice; no se corrige ninguno de los dos).
    // Sin nombre pero con días escritos: es una persona a la que no le pusieron nombre (su pago cuenta igual). Sin días y con
    // «PRESTAMO» al lado: un préstamo que se dio esa semana y entró a la suma.
    const diasEscritos = columnas.filter(({ c }) => texto(f[c]) && numero(f[c]) === null);
    const sinNombreConDias = !nombre && (diasEscritos.length >= 2 || diasEscritos.some(({ c }) => separarCelda(texto(f[c])).actividad));
    if (!nombre && !sinNombreConDias && colPago >= 0 && numero(f[colPago]) > 0) {
      const otros = f.map((v, c) => (c === colPago || c === colNumero ? "" : texto(v))).filter(v => v && numero(v) === null);
      if (otros.some(v => /P[RT]*E?STAMO/.test(plano(v)))) prestamosDados.push({ nombre: otros.filter(v => !/P[RT]*E?STAMO/.test(plano(v))).join(" "), monto: numero(f[colPago]), renglon: r + 1 });
      else totalEscrito = Math.max(totalEscrito || 0, numero(f[colPago]));
      continue;
    }
    if (!sinNombreConDias && (nombre.length < 2 || esError(nombre) || /^NOMBRE$/.test(plano(nombre)))) continue;
    // Con columna «Número», un renglón de persona trae su número (lo de abajo —notas, préstamos— no).
    // (Una persona a la que se le olvidó el número sigue siendo persona si trae días y pago.)
    if (colNumero >= 0 && !/^\d+$/.test(texto(f[colNumero])) && !(!texto(f[colNumero]) && diasEscritos.length && colPago >= 0 && numero(f[colPago]) > 0)) continue;
    ultimoRenglon = r;
    if (sinNombreConDias) nombre = `Sin nombre (renglón ${r + 1})`;
    // «GASTOS LUNES… 1700»: un renglón numerado como persona que en realidad es lo que salió de la caja ese día.
    if (/^GASTOS?\b/.test(plano(nombre))) {
      const m = colPago >= 0 ? numero(f[colPago]) : null;
      if (m) caja.push({ lado: "salida", monto: m, concepto: f.filter((v, c) => c !== colPago && c !== colNumero && texto(v) && numero(v) === null).map(texto).join(" "), renglon: r + 1 });
      continue;
    }
    if (colPago >= 0) {
      const m = numero(f[colPago]), a = colAbono >= 0 ? numero(f[colAbono]) : null;
      const estado = colPago >= 0 ? f.slice(colPago + 1, colAbono >= 0 ? colAbono : colPago + 2).map(texto).filter(v => v && numero(v) === null).join(" ") : "";
      if (m || a) pagos.push({ nombre, monto: m || 0, abono: a || 0, ...(estado ? { estado } : {}), renglon: r + 1 });
    }
    // Una palabra escrita una sílaba por día («IN | CA | PA | SI | TA | DO» = incapacitado): es UNA palabra para toda la semana.
    const celdas = columnas.map(({ c }) => texto(f[c]));
    const silabas = celdas.filter(Boolean);
    const partida = junto && silabas.length >= 3 && silabas.every(x => /^[A-ZÁÉÍÓÚÑa-záéíóúñ]{1,3}$/.test(x) && !["SIN", "SN", "VAC", "FAJ", "FNJ"].includes(plano(x))) && new Set(silabas.map(plano)).size === silabas.length;
    const palabra = partida ? silabas.join("").toUpperCase() : "";
    for (const { d, c } of columnas) {
      if (junto) {
        // Una columna por día (2026 desde la semana 8): la celda de junto ya es el día siguiente. Dos por día (las primeras
        // semanas): la de junto completa la del día.
        const celda = palabra ? (texto(f[c]) ? palabra : "") : [texto(f[c]), ancho >= 2 ? texto(f[c + 1]) : ""].filter(Boolean).join(" ");
        if (!celda || esError(celda)) { sinActividad++; continue; }
        const x = separarCelda(celda);
        // Lo escrito sin clave («QUITA HILO», «FALTA», «VACACIONES») no se vuelve clave: va como observación, tal cual.
        registros.push({ clase: "raya", fecha: semana ? sumarDias(semana.desde, d) : null, nombre, claves: [...(x.actividad ? [x.actividad] : []), ...(x.lugar ? [x.lugar] : [])],
          escrito: { actividad: celda, ubicacion: x.lugar }, cultivo: x.actividad ? x.resto : "", observacion: x.actividad ? "" : celda, monto: null, renglon: r + 1, dia: DIAS[d] });
        continue;
      }
      const act = texto(f[c]), ubi = texto(f[c + 1]), cul = conCultivo ? texto(f[c + 2]) : "";
      if (!act || esError(act)) { if (ubi && !esError(ubi)) descartadas.push({ renglon: r + 1, motivo: `${nombre}, ${DIAS[d].toLowerCase()}: trae ubicación pero no actividad.` }); else sinActividad++; continue; }
      const a = separarCodigo(act), u = ubi && !esError(ubi) ? separarCodigo(ubi) : { codigo: "", nombre: "" };
      // Al abrir el archivo, una celda con error (#N/A) llega VACÍA: por eso «sin cultivo» y «cultivo con error» son lo mismo aquí.
      const cultivoMalo = esError(cul); if (conCultivo && (cultivoMalo || !cul)) conError++;
      // «GEN / GENERAL» como cultivo quiere decir que no es de ningún cultivo: se deja vacío.
      const cultivo = cultivoMalo || /^GEN(ERAL)?$/.test(plano(cul)) ? "" : cul;
      registros.push({ clase: "raya", fecha: semana ? sumarDias(semana.desde, d) : null, nombre, claves: [a.codigo || a.nombre, ...(u.codigo || u.nombre ? [u.codigo || u.nombre] : [])],
        escrito: { actividad: act, ubicacion: ubi }, cultivo, observacion: "", monto: null, renglon: r + 1, dia: DIAS[d] });
    }
  }
  const resto = junto ? cuentasDeAbajo(filas, Math.max(ultimoRenglon + 1, r), numero) : { caja: [], prestamos: [] };
  return { semana, conCultivo, junto, registros, descartadas, sinActividad, cultivoConError: conError, referencias: junto ? claveDeLaHoja(filas) : [],
    pagos, caja: caja.concat(resto.caja), prestamos: resto.prestamos, prestamosDados,
    ...(totalEscrito || resto.caja.some(c => c.esLaRaya) ? { totalEscrito: totalEscrito ?? resto.caja.find(c => c.esLaRaya).monto } : {}) };
}

// Abajo de las personas (2026): la cuenta de la caja de esa semana («INGRESOS» a la izquierda, «GASTOS» a la derecha,
// cada importe con su concepto a un lado; los números sueltos son sumas y no se leen) y, en algunas semanas, la lista de
// préstamos («DEUDA ANTERIOR | ABONOS | PRESTAMO | SALDO»). Se lee lo que dice, tal cual: nada de esto es un pago ni una deuda.
const SUMA = /^(TOTAL|MENOS|IGUAL|SOBRA|FALTA|SUMA|GASTOS?$|INGRE?SOS?$)/;
function cuentasDeAbajo(filas, desde, numero) {
  const caja = [], prestamos = [];
  let rDeuda = filas.findIndex((f, r) => r >= desde && (f || []).some(v => /DEUDA ANTERIOR/.test(plano(v))));
  const hasta = rDeuda >= 0 ? rDeuda : filas.length;
  let ci = -1, cg = -1, rIng = -1, despuesDeGastado = false;
  for (let r = desde; r < hasta; r++) (filas[r] || []).forEach((v, c) => { const t = plano(v); if (ci < 0 && /^INGRE?SOS$/.test(t)) { ci = c; rIng = r; } if (cg < 0 && t === "GASTOS") cg = c; });
  for (let r = desde; r < hasta; r++) {
    const f = filas[r] || [], textos = f.map((v, c) => ({ c, t: texto(v), n: numero(v) })).filter(x => x.t && !esError(x.t));
    if (textos.some(x => /TOTAL GASTADO/.test(plano(x.t)))) { despuesDeGastado = true; continue; }
    if (textos.some(x => x.n === null && SUMA.test(plano(x.t)))) continue;
    const nums = textos.filter(x => x.n !== null && x.c > 0);
    for (const x of nums) {
      // Su concepto: el texto que sigue a la derecha (puede venir en dos celdas) hasta el siguiente número.
      const der = []; for (let c = x.c + 1; c < f.length; c++) { const t = esError(f[c]) ? "" : texto(f[c]); if (!t) { if (der.length) break; if (c > x.c + 2) break; continue; } if (numero(t) !== null) break; der.push(t); }
      let concepto = der.join(" ");
      if (!concepto && nums.length === 1) concepto = textos.filter(y => y.c < x.c && y.n === null).map(y => y.t).join(" ");
      if (!concepto || SUMA.test(plano(concepto))) continue;
      let lado = "sin_decir";
      if (ci >= 0 && cg >= 0) lado = Math.abs(x.c - ci) <= Math.abs(x.c - cg) ? "entrada" : "salida";
      else if (ci >= 0) lado = r > rIng && x.c - ci <= 2 ? "entrada" : "salida";
      else if (despuesDeGastado) lado = "entrada";
      // «DE RAYAS» del lado de lo que salió es el total de la raya de arriba: ya está persona por persona, no es otro gasto.
      caja.push({ lado, monto: x.n, concepto, ...(lado !== "entrada" && /RAYA/.test(plano(concepto)) ? { esLaRaya: true } : {}), renglon: r + 1 });
    }
  }
  // Los préstamos: puede haber más de una lista, una tras otra, separadas por renglones vacíos.
  while (rDeuda >= 0) {
    const enc = (filas[rDeuda] || []).map(plano);
    const cD = enc.findIndex(v => /DEUDA ANTERIOR/.test(v)), cA = enc.findIndex(v => /ABONO/.test(v)), cP = enc.findIndex(v => /PRESTAMO/.test(v)), cS = enc.findIndex(v => /SALDO/.test(v));
    const cN = Math.max(0, cD - 1), titulo = texto(filas[rDeuda][cN]);
    let lista = 1, vacios = 0, siguiente = -1;
    for (let r = rDeuda + 1; r < filas.length; r++) {
      const f = filas[r] || [];
      if (f.some(v => /DEUDA ANTERIOR/.test(plano(v)))) { siguiente = r; break; }
      if (!f.some(v => texto(v))) { vacios++; continue; }
      if (vacios) { lista++; vacios = 0; }
      const nombre = texto(f[cN]), n = (c) => (c >= 0 ? numero(f[c]) : null);
      const d = { deudaAnterior: n(cD), abonos: n(cA), prestamo: n(cP), saldo: n(cS) };
      if (!nombre || numero(nombre) !== null || Object.values(d).every(v => v === null)) continue;
      const nota = f.slice(Math.max(cD, cA, cP, cS) + 1).map(texto).filter(Boolean).join(" ");
      prestamos.push({ nombre, ...d, ...(nota ? { nota } : {}), lista, ...(titulo && lista === 1 ? { titulo } : {}), renglon: r + 1 });
    }
    rDeuda = siguiente;
  }
  return { caja, prestamos };
}

// 2026: en una celda va todo junto: «A16 RA4 AJOS» = actividad · lugar · cultivo. La actividad es la clave del principio
// (A + número, GO/GA + número, VAC, FAJ, FNJ); el lugar, la primera palabra con letras y número (RA4, SF3, DJ1) o BOD/GEN;
// lo demás es el cultivo como se escribió. Lo que no empieza con clave («QUITA HILO NARANJO») se queda como texto: no se le
// inventa clave. «G01» se escribe también «GO1»: es la misma (el catálogo de la hoja la trae con O).
const CLAVE_26 = /^(A\d{1,2}|G[O0A]\d|VAC|FAJ|FNJ)$/;
const normalizarClave26 = (t) => { let k = plano(t).replace(/\s+/g, ""); if (/^G0\d$/.test(k)) k = "GO" + k.slice(2); if (/^A\d$/.test(k)) k = "A0" + k.slice(1); return k; };
// Los lugares también se escriben con palabra (CARRETERA, NARANJO 1, GON, CAN) y con faltas de dedo (BO, BOB por BOD; NARA 1
// por NARANJO1). Se reconocen como LUGAR para que una persona diga qué parcela es; ninguno se liga solo a una parcela.
const PALABRA_LUGAR = [[/^(BOD|BO|BOB|BODEGA)$/, () => "BOD"], [/^GEN(ERAL)?$/, () => "GEN"], [/^CARRE(TERA)?(\d?)$/, (m) => `CARRETERA${m[2]}`], [/^NARA(N(JO)?)?(\d{0,2})$/, (m) => `NARANJO${m[3]}`], [/^(GON|CAN|CANAL)$/, (m) => m[1]]];
const comoLugar = (t) => { if (/^[A-Z]{2,3}\d{1,2}$/.test(t) && !/^[AG][O0A]?\d+$/.test(t) && !/^DIA\d/.test(t)) return t; for (const [re, f] of PALABRA_LUGAR) { const m = t.match(re); if (m) return f(m); } return ""; };
function fichas(celda) {
  let p = plano(celda).replace(/[,;]/g, " ").split(" ").filter(Boolean);
  // «A 14» = A14; «AO8» = A08; «A04SF3» = A04 SF3; «DJ3AJOS» = DJ3 AJOS; «SF 1», «RA 53», «NARANJO 2» = SF1, RA53, NARANJO2.
  if (p[0] === "A" && /^\d{1,2}$/.test(p[1] || "")) p.splice(0, 2, "A" + p[1]);
  if (/^A[O0]\d$/.test(p[0] || "")) p[0] = "A0" + p[0].slice(2);
  p = p.flatMap(t => { const m = t.match(/^(A\d\d|G[O0]\d)([A-Z]{2,3}\d{1,2})$/) || t.match(/^([A-Z]{2,3}\d)([A-Z]{3,})$/); return m ? [m[1], m[2]] : [t]; });
  for (let k = 0; k < p.length - 1; k++) if (/^[A-Z]{2,}$/.test(p[k]) && /^\d{1,2}$/.test(p[k + 1]) && (comoLugar(p[k] + p[k + 1]) || /^(SF|RA|DJ|GU|CA|NA)$/.test(p[k]))) p.splice(k, 2, p[k] + p[k + 1]);
  return p;
}
export function separarCelda(celda) {
  const p = fichas(celda);
  // Sin clave de actividad («QUITA HILO NARANJO», «FALTA», «CHOFER»): es texto libre; si trae un lugar se reconoce, lo demás
  // se queda como se escribió.
  if (!p.length || !CLAVE_26.test(normalizarClave26(p[0]))) { const lugar = p.map(comoLugar).find(Boolean) || ""; return { actividad: "", lugar, resto: plano(celda) }; }
  const actividad = normalizarClave26(p[0]), resto = p.slice(1);
  const k = resto.findIndex(t => comoLugar(t));
  const lugar = k >= 0 ? comoLugar(resto.splice(k, 1)[0]) : "";
  return { actividad, lugar, resto: resto.join(" ") };
}
// El catálogo que viene al lado de cada semana de 2026: «#16 | A16 | REGAR». Sólo REFERENCIA (se sugiere al preguntar
// la clave; una persona confirma), igual que los catálogos de 2024.
function claveDeLaHoja(filas) {
  const vistas = new Map();
  for (const f of filas) {
    const v = (f || []).map(texto);
    for (let c = 0; c < v.length; c++) {
      if (!CLAVE_26.test(normalizarClave26(v[c]))) continue;
      const antes = v[c - 1] || "", nombre = v.slice(c + 1, c + 4).filter(Boolean).join(" ");
      // Debe ser renglón de catálogo: el «#número» antes, o la clave suelta al principio del renglón, y un nombre sin clave.
      if (!(/^#\d+$/.test(antes) || v.slice(0, c).every(x => !x)) || !nombre || CLAVE_26.test(normalizarClave26(nombre.split(" ")[0])) || /\d{3,}/.test(nombre)) continue;
      const clave = normalizarClave26(v[c]); if (!vistas.has(clave)) vistas.set(clave, { clave, clase: "actividad", significado: nombre, escrita: nombre });
      break;
    }
  }
  return [...vistas.values()];
}

// El periodo que cubre un libro completo: de la primera a la última semana que se pudo leer.
export function periodoDelLibro(hojas = []) {
  const s = hojas.map(h => { for (const f of (h.filas || []).slice(0, 6)) for (const v of f || []) { const x = fechasDeSemana(v); if (x) return x; } return null; }).filter(Boolean);
  return s.length ? { desde: s.map(x => x.desde).sort()[0], hasta: s.map(x => x.hasta).sort().pop() } : null;
}

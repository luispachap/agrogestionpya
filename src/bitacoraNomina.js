// ============================================================
//  AgroGestión — La «Bitácora de actividades para nómina» (Excel del rancho, desde noviembre de 2026)
//  Puro: recibe los renglones de una hoja y devuelve lo mismo que `leerRayaSemanal` (excelRayas.js), para que entre por
//  el camino de siempre de las rayas: histórico → costo por parcela y ciclo. No crea pagos, préstamos ni actividades.
//
//  LA HOJA: una por semana («Nomina 19Dic26» = la semana que se paga ese sábado). Un renglón por persona y, por cada día
//  de lunes a sábado, TRES CORTES (T1, T2, T3), cada uno con su actividad abreviada y, al lado, el lugar («PARC»).
//  A la derecha: faltas, sueldo, lo dispersado, el efectivo, lo que queda después de las faltas («Final»), lo que abonó a
//  su préstamo y lo que debe.
//
//  CÓMO SE LEE
//  · Los cortes seguidos de un día con la misma actividad y el mismo lugar son UN tramo. Cada día pesa lo mismo (el
//    sueldo es por semana) y se reparte parejo entre sus cortes escritos: el sábado de dos cortes vale un día.
//  · Las abreviaturas son las que dijo Luis (20 dic: DESH deshierbe, APCHI apartar chiles, JF juntar frijol…). La que no
//    está en la lista se queda escrita como venía y se dice: no se le inventa significado.
//  · Los lugares se escriben como en la raya de siempre (R4 = RA4, 51 = RA51, NAR1 = NARANJO1, WERO2 = GU2, C2 = CA2);
//    B1 y B2 son la bodega; ALL es general. Qué parcela es cada uno lo sigue diciendo una persona.
//  · Lo que costó la semana de cada quien = «Final» (el efectivo ya sin sus faltas) + lo dispersado, que aquí SÍ viene
//    escrito (no se estima). El abono a su préstamo no es costo.
//  · Una hoja con casi nadie escrito (la de la semana que viene, ya con las vacaciones puestas) no se lee todavía.
//  · LA CAJA DE LA SEMANA (23 dic), abajo a la derecha: «Dinero y gastos» (lo que entró), «gastos» (lo que se pagó de ahí) y
//    «Prestamos» (lo que se le prestó a alguien). Sale con la forma de la caja de la raya de siempre (cajaRaya.js dice qué es
//    cada renglón); «Sueldos» y «Sueldo y Aguinaldo» son la raya misma: ya van persona por persona.
//  · EL AGUINALDO (23 dic), la tabla «Aguinaldo | Adeudos | Balance | Aguinaldo Disperso | Efectivo Aguinaldo»: lo que se le
//    dio a cada quien, lo que se le descontó de lo que debía (o, en negativo, lo que se le debía a él) y por dónde se le dio.
//    Entra al histórico; quedar registrado en Prestaciones lo confirma una persona (aguinaldoDeHoja.js).
// ============================================================
const texto = (v) => (v === null || v === undefined ? "" : String(v)).replace(/\s+/g, " ").trim();
const plano = (v) => texto(v).normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase();
const numero = (v) => { if (typeof v === "number") return Number.isFinite(v) ? v : null; const t = texto(v).replace(/[$,\s]/g, ""); return /^-?\d+(\.\d+)?$/.test(t) ? Number(t) : null; };
const DIAS = ["LUNES", "MARTES", "MIERCOLES", "JUEVES", "VIERNES", "SABADO", "DOMINGO"];
const MESES = { ENE: 1, FEB: 2, MAR: 3, ABR: 4, MAY: 5, JUN: 6, JUL: 7, AGO: 8, SEP: 9, SET: 9, OCT: 10, NOV: 11, DIC: 12 };
const dia = (a, m, d) => `${a}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
const sumarDias = (f, n) => { const [a, m, d] = f.split("-").map(Number), x = new Date(Date.UTC(a, m - 1, d + n)); return dia(x.getUTCFullYear(), x.getUTCMonth() + 1, x.getUTCDate()); };

// Lo que dijo Luis (20 dic). La frase es como la escribiría la raya de siempre: así la lee lo que ya sabe leerla
// (textoDeRaya.js: el verbo da la actividad y la palabra del cultivo, el cultivo).
export const ABREVIATURAS = {
  DESH: "DESHIERBAR", DESB: "DESBROZAR", MOL: "MOLER", MOLER: "MOLER", MEC: "MECANICO", SUP: "SUPERVISAR", SUB: "SUBSOLEAR", CULT: "CULTIVAR",
  REP: "REPARAR", LIMP: "LIMPIAR", RASTR: "RASTREAR", RASTA: "RASTREAR", RAST: "RASTREAR", RASTRA: "RASTREAR", FUMIG: "FUMIGAR", ESCARDAR: "ESCARDAR",
  APCHI: "APARTA CHILES", EMPCH: "EMPACA CHILES", SEMILLACH: "SACA SEMILLA CHILE",
  JF: "JUNTA FRIJOL", JUNFRI: "JUNTA FRIJOL", VOLFRI: "VOLTEA FRIJOL", AFFRI: "AFLOJA FRIJOL", AFLFRI: "AFLOJA FRIJOL", TRFRI: "TRILLA FRIJOL", TRILL: "TRILLAR",
  PINTO: "CRIBAR FRIJOL PINTO", CRIBA: "CRIBAR FRIJOL PINTO",
  HULE: "PONE HULE", AFLOHULE: "AFLOJA HULE", SAHUL: "SACA HULE", CINT: "CINTILLA", CINTA: "CINTILLA", JUNTC: "JUNTA CINTILLA",
  RIEGO: "RIEGO", RIE: "RIEGO", AGUA: "RIEGO", AGU: "RIEGO", CARG: "CARGAR", CARGAR: "CARGAR", VACAS: "ALIMENTA GANADO",
  V: "VACACIONES", F: "FALTA",
};
// El lugar, como lo escribe la raya de siempre. Lo que no se reconoce se queda como venía.
export function lugarDeBitacora(escrito) {
  const t = plano(escrito).replace(/\s+/g, ""); if (!t) return "";
  let m;
  if ((m = t.match(/^R(\d{1,2})$/))) return `RA${m[1]}`;
  if (/^(50|51|53)$/.test(t)) return `RA${t}`;
  if ((m = t.match(/^NAR(?:ANJO)?(\d)$/))) return `NARANJO${m[1]}`;
  if ((m = t.match(/^[WG]U?ERO(\d?)$/))) return `GU${m[1] || 1}`;        // Luis, 20 dic: «wero» sin número, el 1
  if ((m = t.match(/^C(\d)$/))) return `CA${m[1]}`;
  if (/^(B\d|BOD|BODEGA)$/.test(t)) return "BOD";
  if (/^(ALL|GEN|GENERAL|CAMINO)$/.test(t)) return "GEN";              // Luis, 20 dic: «all» es todo el rancho
  return t;
}
// De qué semana es: el nombre de la hoja dice el sábado en que se paga («Nomina 19Dic26»).
export function semanaDeLaHoja(nombre) {
  const m = plano(nombre).match(/(\d{1,2})\s*([A-Z]{3})[A-Z]*\s*(\d{2,4})\s*$/); if (!m || !MESES[m[2]]) return null;
  const a = Number(m[3]) < 100 ? 2000 + Number(m[3]) : Number(m[3]), hasta = dia(a, MESES[m[2]], Number(m[1]));
  return { desde: sumarDias(hasta, -5), hasta };
}

// La caja de la semana. Cada bloque va de su encabezado al siguiente: el concepto en su columna y el importe, el primer número a
// su derecha. Un renglón sin concepto (una resta que hicieron al lado) no se lee; «Total» cierra el bloque.
export function cajaDeLaHoja(filas = []) {
  for (let r = 0; r < filas.length; r++) {
    const e = (filas[r] || []).map(plano), entro = e.findIndex(v => /^DINERO Y GASTOS?$/.test(v)); if (entro < 0) continue;
    const salio = e.findIndex((v, c) => c > entro && /^GASTOS?$/.test(v)), presto = e.findIndex((v, c) => c > entro && /^PRESTAMOS?$/.test(v)), sale = [];
    const bloques = [{ c: entro, fin: salio > 0 ? salio : entro + 7, lado: "entrada" }, ...(salio > 0 ? [{ c: salio, fin: presto > salio ? presto : salio + 5, lado: "salida" }] : []), ...(presto > 0 ? [{ c: presto, fin: presto + 5, lado: "salida", prestamo: true }] : [])];
    for (const b of bloques) for (let q = r + 1; q < Math.min(filas.length, r + 60); q++) {
      const f = filas[q] || [], concepto = texto(f[b.c]); if (!concepto || numero(concepto) !== null) continue;
      if (/^TOTAL\b/.test(plano(concepto))) break;
      let monto = null; for (let c = b.c + 1; c < b.fin && monto === null; c++) monto = numero(f[c]);
      if (!(monto > 0)) continue;
      const aQuien = concepto.replace(/^prest\w*\s+(a\s+)?/i, "").trim();
      sale.push({ concepto: b.prestamo ? `Préstamo a ${aQuien}` : concepto, monto, lado: b.lado, renglon: q + 1, ...(b.prestamo ? { aQuien } : {}), ...(b.lado === "salida" && !b.prestamo && /^(SUELDOS?|RAYAS?|NOMINAS?|AGUINALDOS?)\b/.test(plano(concepto)) ? { esLaRaya: true } : {}) });
    }
    return sale;
  }
  return [];
}
// El aguinaldo de cada quien. La tabla lleva el nombre completo; al lado, en el mismo renglón, va la lista de nómina con el nombre
// con que se le conoce en la raya: vale sólo si las dos hablan de la misma persona (el mismo sueldo). Lo de abajo, separado por un
// renglón vacío (la gente de la bodega), no es de esta tabla y no se lee. `enLaBitacora`: renglón → nombre en la lista de los días;
// la lista de nómina va en el mismo orden, así que a quien ahí le ponen otro nombre se le deja el de la bitácora (el de sus pagos).
export function aguinaldoDeLaTabla(filas = [], enLaBitacora = new Map()) {
  for (let r = 0; r < filas.length; r++) {
    const e = (filas[r] || []).map(plano), cA = e.findIndex(v => v === "AGUINALDO"); if (cA < 0) continue;
    const nombres = e.map((v, c) => (v === "EMPLEADO" && c < cA ? c : -1)).filter(c => c >= 0), cN = nombres.at(-1); if (cN === undefined) continue;
    const de = (re) => e.findIndex((v, c) => c > cN && re.test(v)), cD = de(/^ADEUDOS?$/), cT = de(/^AGUINALDO DISPERSO$/), cE = de(/^EFECTIVO AGUINALDO$/), cS = de(/^SUELDO$/), fin = Math.max(cA, cD, cT, cE, de(/^TOTAL A ENTREGAR$/));
    if (cD < 0 && cE < 0) continue;
    const cCorto = nombres.length > 1 ? nombres.at(-2) : -1, sCorto = cCorto >= 0 ? e.findIndex((v, c) => c > cCorto && c < cN && v === "SUELDO") : -1, sale = [];
    for (let q = r + 1; q < filas.length; q++) {
      const f = filas[q] || [], completo = texto(f[cN]); if (!completo || numero(completo) !== null) { if (sale.length) break; continue; }
      const aguinaldo = numero(f[cA]); if (!(aguinaldo > 0)) continue;
      const mismo = cCorto >= 0 && sCorto >= 0 && cS >= 0 && texto(f[cCorto]) && numero(f[sCorto]) !== null && numero(f[sCorto]) === numero(f[cS]);
      sale.push({ nombre: mismo ? texto(f[cCorto]) : completo, nombreCompleto: completo, aguinaldo, adeudos: cD >= 0 ? numero(f[cD]) || 0 : 0, transferencia: cT >= 0 ? numero(f[cT]) || 0 : 0,
        pendiente: f.some((v, c) => c > cA && c <= fin + 6 && /PENDIENTE/.test(plano(v))), renglon: q + 1 });
    }
    const corrimientos = new Map(); for (const x of sale) for (const [ren, n] of enLaBitacora) if (plano(n) === plano(x.nombre)) corrimientos.set(x.renglon - ren, (corrimientos.get(x.renglon - ren) || 0) + 1);
    const top = [...corrimientos.entries()].sort((a, b) => b[1] - a[1])[0];
    if (top && top[1] * 2 > sale.length) { const usados = new Set(sale.map(x => plano(x.nombre))), conocidos = new Set([...enLaBitacora.values()].map(plano));
      for (const x of sale) { const n = enLaBitacora.get(x.renglon - top[0]); if (n && !conocidos.has(plano(x.nombre)) && !usados.has(plano(n))) { usados.add(plano(n)); x.nombre = n; } } }
    return sale;
  }
  return [];
}

export function leerBitacoraNomina(filas = [], nombreDeHoja = "", { hoy = null } = {}) {
  // El renglón de los días y, abajo, «Empleado | T1 | PARC | T2 | PARC | T3 | PARC | LATE» por cada día.
  let rDias = -1, dias = [];
  for (let r = 0; r < Math.min(filas.length, 10); r++) {
    const cols = (filas[r] || []).map((v, c) => ({ d: DIAS.indexOf(plano(v)), c })).filter(x => x.d >= 0);
    if (cols.length >= 5) { rDias = r; dias = cols; break; }
  }
  if (rDias < 0) return null;
  const enc = (filas[rDias + 1] || []).map(plano), colNombre = enc.findIndex(v => /^EMPLEADO$/.test(v));
  if (colNombre < 0 || !dias.every(x => enc[x.c] === "T1")) return null;
  const cortesDe = (x, k) => { const fin = dias[k + 1]?.c ?? x.c + 7, cs = []; for (let c = x.c; c < fin; c++) if (/^T\d$/.test(enc[c])) cs.push({ corte: enc[c], c, lugar: enc[c + 1] === "PARC" ? c + 1 : -1 }); return cs; };
  const columnas = dias.map((x, k) => ({ d: x.d, cortes: cortesDe(x, k) }));
  const finDeDias = Math.max(...columnas.flatMap(x => x.cortes.map(y => y.c))) + 2;
  const col = (re) => enc.findIndex((v, c) => c >= finDeDias && re.test(v));
  const cFinal = col(/^FINAL$/), cDisp = col(/^DISPERSION$/), cAbono = col(/^PRESTAMOS$/), cDebe = col(/^PRESTAMOS A FIN/), cSueldo = col(/^SUELDO$/);
  const semana = semanaDeLaHoja(nombreDeHoja);
  const registros = [], pagos = [], prestamos = [], sinLeer = new Map(), nombres = new Map(); let personas = 0, conDias = 0;
  for (let r = rDias + 2; r < filas.length; r++) {
    const f = filas[r] || [], nombre = texto(f[colNombre]);
    if (!nombre || numero(nombre) !== null) { if (personas) break; continue; }
    personas++; nombres.set(r + 1, nombre);
    let escritos = 0;
    for (const { d, cortes } of columnas) {
      const hechos = cortes.map(k => ({ corte: k.corte, a: plano(f[k.c]), l: k.lugar >= 0 ? texto(f[k.lugar]) : "" })).filter(x => x.a);
      if (!hechos.length) continue;
      escritos++;
      // Tramos: cortes seguidos con lo mismo. Cada corte escrito pesa una parte igual del día.
      const tramos = [];
      for (const h of hechos) { const u = tramos[tramos.length - 1]; if (u && u.a === h.a && plano(u.l) === plano(h.l)) { u.n++; u.hasta = h.corte; } else tramos.push({ ...h, n: 1, hasta: h.corte }); }
      for (const t of tramos) {
        const frase = ABREVIATURAS[t.a] || t.a, lugar = lugarDeBitacora(t.l);
        if (!ABREVIATURAS[t.a]) sinLeer.set(t.a, (sinLeer.get(t.a) || 0) + t.n);
        registros.push({ clase: "raya", fecha: semana ? sumarDias(semana.desde, d) : null, nombre, claves: lugar ? [lugar] : [],
          escrito: { actividad: frase, ubicacion: lugar, comoVenia: [t.a, texto(t.l)].filter(Boolean).join(" ") }, cultivo: "", observacion: frase, monto: null, renglon: r + 1, dia: DIAS[d],
          ...(tramos.length > 1 ? { corte: t.corte === t.hasta ? t.corte : `${t.corte}-${t.hasta}` } : {}), peso: t.n / hechos.length });
      }
    }
    if (escritos) conDias++;
    const final = cFinal >= 0 ? numero(f[cFinal]) : null, disp = cDisp >= 0 ? numero(f[cDisp]) || 0 : 0, abono = cAbono >= 0 ? numero(f[cAbono]) || 0 : 0;
    // «Final» negativo (faltó toda la semana y el descuento pasó del efectivo): lo que falta se quita de lo dispersado.
    const efectivo = Math.max(0, final || 0), dispersion = Math.max(0, disp + Math.min(0, final || 0));
    if (final !== null && (efectivo || dispersion || abono)) pagos.push({ nombre, monto: efectivo, dispersion, abono, ...(cSueldo >= 0 && numero(f[cSueldo]) ? { sueldo: numero(f[cSueldo]) } : {}), renglon: r + 1 });
    const debe = cDebe >= 0 ? numero(f[cDebe]) : null;
    if (debe) prestamos.push({ nombre, deudaAnterior: null, abonos: abono || null, prestamo: null, saldo: debe, lista: 1, renglon: r + 1 });
  }
  if (!personas) return null;
  // LAS CUADRILLAS, abajo de las personas: «Lunes | Unidad | Valor …| Total» y un renglón por concepto (la cuadrilla, su
  // supervisor, su flete), con cuántas unidades y a cuánto cada día. La hoja no dice en qué parcela trabajaron: su costo
  // entra SIN parcela, a la vista, hasta que alguien lo diga. Un renglón en ceros no se lee.
  for (let r = rDias + 2; r < filas.length; r++) {
    const e = (filas[r] || []).map(plano), unidades = e.map((v, c) => (v === "UNIDAD" ? c : -1)).filter(c => c >= 0);
    if (unidades.length < 5) continue;
    const valorDe = (c) => { for (let k = c + 1; k <= c + 2; k++) if (e[k] === "VALOR") return k; return c + 1; };
    let cuadrilla = "";
    for (let q = r + 1; q < filas.length; q++) {
      const f = filas[q] || [], nombre = texto(f[colNombre]);
      if (!nombre || (f || []).some(v => plano(v) === "UNIDAD")) break;
      const esExtra = /^(SUPERV|FLETE)/.test(plano(nombre)); if (!esExtra) cuadrilla = nombre;
      const quien = esExtra ? `Cuadrilla ${cuadrilla} · ${/^SUPERV/.test(plano(nombre)) ? "supervisor" : "flete"}` : `Cuadrilla ${nombre}`;
      let total = 0; const dias = [];
      unidades.forEach((c, d) => { const u = numero(f[c]), v = numero(f[valorDe(c)]); if (u > 0 && v > 0) { dias.push({ d, u, v }); total += u * v; } });
      total = Math.round(total * 100) / 100;
      if (!dias.length) continue;
      const frase = /^SUPERV/.test(plano(nombre)) ? "SUPERVISAR CUADRILLA" : /^FLETE/.test(plano(nombre)) ? "FLETE DE CUADRILLA" : "CUADRILLA";
      for (const x of dias) registros.push({ clase: "raya", fecha: semana ? sumarDias(semana.desde, x.d) : null, nombre: quien, claves: [],
        escrito: { actividad: `${frase} ${x.u}X${Math.round(x.v * 100) / 100}`, ubicacion: "", comoVenia: `${x.u} × ${Math.round(x.v * 100) / 100}` }, cultivo: "", observacion: `${frase} ${x.u}X${Math.round(x.v * 100) / 100}`, monto: null, renglon: q + 1, dia: DIAS[x.d] });
      pagos.push({ nombre: quien, monto: total, dispersion: 0, abono: 0, cuadrilla: true, renglon: q + 1 });
    }
  }
  // La hoja de una semana que todavía no acaba (ya con las vacaciones puestas): no se lee todavía. Una semana que ya pasó
  // y casi no trae días escritos SÍ se lee: lo pagado cuenta, sin día ni parcela, y se dice.
  if (hoy && semana ? semana.hasta > hoy : conDias * 2 < personas) return { semana, junto: true, bitacora: true, sinLlenar: true, registros: [], descartadas: [], sinActividad: 0, cultivoConError: 0, referencias: [], pagos: [], caja: [], prestamos: [], prestamosDados: [], aguinaldo: [] };
  return { semana, conCultivo: false, junto: true, bitacora: true, registros, descartadas: [], sinActividad: 0, cultivoConError: 0, referencias: [], pagos, caja: cajaDeLaHoja(filas), prestamos, prestamosDados: [], aguinaldo: aguinaldoDeLaTabla(filas, nombres),
    ...(conDias * 2 < personas ? { casiSinDias: true } : {}), sinLeer: [...sinLeer].map(([clave, veces]) => ({ clave, veces })).sort((a, b) => b.veces - a.veces) };
}

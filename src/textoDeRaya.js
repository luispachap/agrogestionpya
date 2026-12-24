// LO ESCRITO A MANO EN LA RAYA, LEÍDO COMO LO LEERÍA ALGUIEN DEL RANCHO (Luis, 18 dic: «hay actividades que dicen aflojar
// frijol y la parcela donde fue y dice sin cultivo… G01 es reparar… seguido del vehículo… incapacidades escritas diferente…
// aparta chiles es seleccionar los chiles, postcosecha… revisa lo que pones como que no tiene categoría y acomódalo»).
//
// Un día de la raya que NO trae clave conocida trae texto libre: «AFLOJA FRIJOL RA51», «ECHA TIERRA GU1 CH»,
// «GO1 TRAC ALTO», «INCAPASITADO». De ese texto salen, por separado:
//   · la ACTIVIDAD con su nombre de siempre (`actividadDeTexto`): el verbo manda («AFLOJA» → Aflojar), y lo que es del
//     rancho y no de un cultivo (reparar maquinaria, tarimas, chofer, mandados, pastura) se marca como GENERAL;
//   · las AUSENCIAS pagadas escritas como venga («VACASIONES», «ICAPACITADO», «DIA 1 DEL AÑO») con un solo nombre;
//   · el LUGAR escrito dentro (`lugarEnTexto`): una ubicación ya dicha en «Claves de las rayas», aunque venga pegada
//     («AJOSDJ3») o cortada («NARAN 1» = Naranjo 1);
//   · el CULTIVO escrito dentro (`cultivoEnTexto`): «FRIJOL», «FRI», «PINTOS», «CHI», «T/M» (con lo que ya dice el
//     catálogo de claves: TM = Tomatillo morado).
// Sólo LEE: lo escrito no cambia (`_deRaya.escrito`) y cada renglón dice que se leyó del texto. Lo que no se reconoce
// se queda escrito como venía (no se inventa).
import { recordar } from "./recordar.js";
import { canonica, normalizarClave } from "./claves.js";

const plano = recordar((v) => String(v ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().replace(/\s+/g, " ").trim());

// Las ausencias pagadas, como se escriban.
const AUSENCIAS = [
  [/^(DE )?VA?CA?[CS]I?[OÓ]?NE?S|^VAC\b|^VACACI/, "Vacaciones"],
  [/^I?N?C?A?PA[CS]ITAD|^INCA|^IN CA|^ICAPA|^INAPA|^INCAP/, "Incapacidad"],
  [/^D[IÍ]A (PRIMERO|1)\b|^FESTIVO|^DIA FESTIVO/, "Día festivo"],
  [/^PERMISO/, "Permiso"],
];
export function ausenciaDeTexto(texto) {
  const t = plano(texto);
  for (const [re, n] of AUSENCIAS) if (re.test(t)) return n;
  return "";
}

// Lo que es del rancho y no de un cultivo. «GO1»/«G01» = reparar (lo que sigue es la máquina o la cosa).
const GENERALES = [
  [/^G[O0]\s?1\b|^G[O0]1/, "Arreglar maquinaria", "mantenimiento"],
  [/\bTARIMA/, "Reparar tarimas", "mantenimiento"],
  [/^[VB]ATER[IÍ]A/, "Baterías", "mantenimiento"],
  [/^(ARREGLA|REPARA)(?! [CS]IN?TILLA)/, "Reparar", "mantenimiento"],
  [/^FLETE DE CUADRILLA/, "Flete de cuadrilla", "general"], [/^SUPERVISAR CUADRILLA/, "Supervisar cuadrilla", "general"],
  [/^MECANIC/, "Reparar maquinaria", "mantenimiento"], [/^SUPERVIS/, "Supervisar", "general"],   // la bitácora para nómina (MEC, SUP)
  [/PASTURA|^ORDE[NÑ]|^ALIMENTA (EL )?GANADO/, "Pastura y ganado", "ganado"],
  [/^C?H?O?FE?R+$|^CHOF|^COFER|^CHFER/, "Chofer", "general"],
  // Mover, arrimar o armar la maquinaria (Luis, 18 dic: en el Naranjo hay una bodega de implementos: «arrimar la
  // manojeadora» es llevarla ahí). La frase puede venir partida en varios días: «ARMA TRCTOR 90».
  [/^ARRIMA|^ARMA\b.*\b(TRA?C|TRCTOR|MANOJ|SEMBRAD|RASTRA|ARADO)|MANOJEADORA|SEMBRADORA|\bTR?A?C?TOR\b|\bTRCTOR\b|\bTRAC\b/, "Mover o armar maquinaria", "mantenimiento"],
  [/^(FUE|VA) POR (DI+E+S|GAS|FERT|INSUM|VENENO|ABONO)/, "Traer insumos", "general"],
  [/^QUITA TEJAB|^QUITA TEJAV/, "Trabajo general", "general"],
  [/^INVENTARIO/, "Inventario", "general"],
  [/^LIMPIA (EL )?RANCHO/, "Limpiar el rancho", "general"],
  [/\bAL? DOC(TOR)?\b|^MANDADO/, "Mandados", "general"],
  [/^TRAE (FERT|INSUM|VENENO|ABONO)|^TRAE FERTE/, "Traer insumos", "general"],
];

// Las actividades por su verbo. Nombre de siempre + momento cuando el verbo lo dice (`cicloAgricola.js` lo lee igual).
const VERBOS = [
  // El hule y la cintilla van antes que «aflojar» y «juntar» a secas (que son de la cosecha).
  [/^AF[LR]OJA\w* (EL )?HULE/, "Aflojar hule"], [/^SACA\w* (EL )?HULE/, "Sacar hule"], [/^PON[EI]\w* (EL )?HULE/, "Poner hule"],
  [/^JUNTA\w* (LA )?[CS]INTILLA/, "Juntar cintilla"], [/^[CS]INTILLA\b/, "Cintilla"],
  [/^CUADRILLA\b/, "Cuadrilla"],
  [/^DESHIERB/, "Deshierbe"], [/^DESBROZ/, "Desbrozar"], [/^SUBSOLE/, "Subsoleo"], [/^RASTREA/, "Rastreo"], [/^CULTIVAR?\b/, "Cultivar"],
  [/^TRILLA/, "Trillar"], [/^CRIBA/, "Cribar"], [/^RIEGO\b|^REGAR\b/, "Riego"], [/^VOLTEA/, "Voltear"], [/^FUMIGA/, "Fumigar"], [/^ESCARDA/, "Escardar"],
  [/^EMPACA/, "Empacar"], [/^LIMPIAR\b/, "Limpiar"],
  [/^AF[LR]OJ/, "Aflojar"],
  [/^DA?E?SCARGA/, "Descargar"],
  [/^TUMBA/, "Tumbar"],
  [/^MARCA\b/, "Marcar"],
  [/^REVISA (EL )?POZO/, "Revisar el pozo"],
  [/^APART/, "Seleccionar"],
  [/^ECH(A|AN|O)? TIERRA/, "Echar tierra"],
  [/^QU?[IU]?TA HILO|^QUTA HILO/, "Quitar hilo"],
  [/^PON[EI]N? HILO/, "Poner hilo"],
  [/^SAC?A? EST/, "Sacar estacas"],
  [/^JUNTA ESTAC/, "Juntar estacas"],
  [/^PON[EI]N? ESTAC/, "Poner estacas"],
  [/^ACOMODA ESTAC/, "Acomodar estacas"],
  [/^CORTA ESTAC/, "Cortar estacas"],
  [/^SACA (SEM|SAM)/, "Sacar semilla"],
  [/^ARPILL/, "Arpillar"],
  [/^A[C0-9]?[C1]?R+E[AO]|^ACARR/, "Acarrear"],
  [/^JUNTA/, "Juntar"],
  [/^ACO?M?O?DA/, "Acomodar"],
  [/^MOLER|^MUELE/, "Moler"],
  [/^ENCOSTAL/, "Encostalar"],
  [/^LL[AE][VB][AEO]R?\b|^VA A DEJAR/, "Llevar a vender o limpiar"],
  [/^HACE [SZ]ANJA|^[SZ]ANJE/, "Hacer zanja"],
  [/^SURCA/, "Surcar"],
  [/^(FUE|VA) POR PLANTA|^TRAE PLANTA/, "Traer planta"],
  [/^SACA AGUA/, "Sacar agua"],
  [/^CARGA/, "Cargar"],
];

export function actividadDeTexto(texto) {
  const t = plano(texto); if (!t) return null;
  const aus = ausenciaDeTexto(t);
  if (aus) return { nombre: aus, clase: "ausencia" };
  for (const [re, nombre, que] of GENERALES) if (re.test(t)) {
    const maquina = nombre === "Arreglar maquinaria" ? t.replace(/^G[O0]\s?1\s*/, "").trim() : "";
    return { nombre, clase: "general", que, ...(maquina ? { maquina: maquina.charAt(0) + maquina.slice(1).toLowerCase().replace(/\bcavina\b/g, "cabina") } : {}) };
  }
  for (const [re, nombre] of VERBOS) if (re.test(t)) {
    // El nombre de la actividad no lleva el cultivo (Luis, 19 dic: «dicen seleccionar un concepto y otro seleccionar
    // cultivo»): «APARTA CHILES» es Seleccionar, y el chile va en su campo de cultivo.
    return { nombre, clase: "trabajo" };
  }
  return null;
}

// El cultivo escrito dentro del texto (cualquier palabra). «CH» sola al final es chile («ECHA TIERRA GU1 CH»).
const CULTIVO_PALABRA = [[/^(AJ|9J|2J|PAJ)OS?$|^AJOS?/, "Ajo"], [/^CH(I|IL|ILE|ILES|LES)$|^CHILE/, "Chile"], [/^FR?I?J?OL$|^FRI$|^FRIJO$|^FRJ|^FIJOL$|^PINTOS?$/, "Frijol"],
  [/^MAIZ$|^MAB$/, "Maíz"], [/^T\/?M$|^TOMATILL/, "Tomatillo"], [/^CEBOLL/, "Cebolla"], [/^JITOMAT|^TOMATES?$/, "Jitomate"],
  [/^ALMA?R?[CS]IGOS?$/, "Chile"]];   // Luis, 18 dic: los almácigos (la hechura de la planta) abren la temporada del chile
export function cultivoEnTexto(texto, catalogo = new Map()) {
  const palabras = plano(texto).split(" ").filter(Boolean);
  for (let i = 0; i < palabras.length; i++) {
    const w = palabras[i].replace(/[.,;]+$/, "");
    const e = catalogo.get(normalizarClave(w.replace(/\//g, "\\")).clave) || catalogo.get(normalizarClave(w.replace(/[/\\]/g, "")).clave);
    if (e?.clase === "cultivo" && e.significado) return e.significado;
    for (const [re, n] of CULTIVO_PALABRA) if (re.test(w)) return n;
    if (w === "CH" && i === palabras.length - 1 && i > 0) return "Chile";
    const pegado = w.match(/^(AJOS?|FRIJOL|CHILES?)([A-Z]{2,3}\d)$/); if (pegado) return cultivoEnTexto(pegado[1], catalogo);
  }
  return "";
}

// El lugar escrito dentro del texto: una ubicación del catálogo (o una ligada a parcela), entera, pegada a la palabra de
// antes («AJOSDJ3»), o cortada con su número aparte («NARAN 1» → Naranjo 1, «NARANJO 2» → NA2/NJ2).
export function lugarEnTexto(texto, catalogo = new Map(), ligas = new Map()) {
  const palabras = plano(texto).split(" ").filter(Boolean);
  const esLugar = (k) => { if (!k) return ""; const c = canonica(k, catalogo), e = catalogo.get(c); return (e?.clase === "ubicacion" || ligas.has(c)) && c !== "BOD" ? c : ""; };
  const ubicaciones = [...catalogo.entries()].filter(([k, e]) => e.clase === "ubicacion" && k !== "BOD").map(([k, e]) => ({ k, nombre: plano(e.significado) }));
  for (let i = 0; i < palabras.length; i++) {
    const w = palabras[i], sig = palabras[i + 1] || "";
    if (/^\d+$/.test(w)) continue;
    const directo = esLugar(normalizarClave(w).clave); if (directo && !(directo.length <= 2)) {
      if (/^\d$/.test(sig)) { const con = ubicaciones.find(u => u.nombre === `${plano(catalogo.get(directo)?.significado)} ${sig}`); if (con) return con.k; }
      return directo;
    }
    const conCultivo = w.match(/^([A-Z]{2,3}\d{1,2})[A-Z/\\]+$/); if (conCultivo) { const p = esLugar(conCultivo[1]); if (p) return p; }   // «RA3TM»
    if (/^[A-Z]{4,}\d{1,2}$/.test(w)) for (const n of [2, 3]) { const m = w.match(new RegExp(`([A-Z]{${n}}\\d{1,2})$`)); const p = m && esLugar(m[1]); if (p) return p; }
    if (w.length >= 3 && /^[A-Z]+$/.test(w)) {   // cortada: NARA, NARAN → la ubicación cuyo nombre empieza así
      const n = /^\d$/.test(sig) ? sig : "";
      const cand = ubicaciones.filter(u => u.nombre.split(" ")[0].startsWith(w) && u.nombre.split(" ")[0].length > w.length && (n ? u.nombre.endsWith(` ${n}`) : !/\d$/.test(u.nombre)));
      const unicas = [...new Set(cand.map(u => canonica(u.k, catalogo)))];
      if (unicas.length === 1) return unicas[0];
    }
  }
  return "";
}

// Un cultivo mal escrito (Luis, 18 dic: «revisa lo que pones como que no tiene categoría»): «AAJOS» (letra de más),
// «ACHILES» (pegado a la A de antes), «FRUJOL»/«FREIJOL» (una letra cambiada o de más), «T(M» y «2TM» (T/M), «DM/A»
// (de M/A). Sólo palabras de cinco letras o más con UNA diferencia, o el nombre completo dentro: lo corto no se adivina.
const NOMBRES = [["FRIJOL", "Frijol"], ["CHILES", "Chile"], ["CHILE", "Chile"], ["AJOS", "Ajo"], ["TOMATILLO", "Tomatillo"], ["JITOMATE", "Jitomate"], ["CEBOLLA", "Cebolla"]];
const distancia = (a, b) => { const m = a.length, n = b.length, d = Array.from({ length: m + 1 }, (_, i) => [i, ...Array(n).fill(0)]); for (let j = 1; j <= n; j++) d[0][j] = j;
  for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return d[m][n]; };
export function cultivoParecido(texto, catalogo = new Map()) {
  for (const w0 of plano(texto).split(" ").filter(Boolean)) {
    const w = w0.replace(/\(/g, "/").replace(/^\d+/, "").replace(/^D(?=[A-Z]\/)/, "");
    if (!w) continue;
    const directo = cultivoEnTexto(w, catalogo); if (directo) return directo;
    const sinDoble = w.replace(/^([A-Z])\1/, "$1"); if (sinDoble !== w) { const c = cultivoEnTexto(sinDoble, catalogo); if (c) return c; }
    for (const [n, c] of NOMBRES) if (w.length > n.length && w.includes(n)) return c;
    if (w.length >= 5) for (const [n, c] of NOMBRES) if (n.length >= 5 && distancia(w, n) === 1) return c;
  }
  // Partido en dos: «ACOMODAA JOS» (la A de «ajos» se pegó a la palabra de antes).
  const ps = plano(texto).split(" ").filter(Boolean);
  for (let i = 0; i + 1 < ps.length; i++) { const junto = ps[i] + ps[i + 1]; for (const [n, c] of NOMBRES) if (!ps[i].includes(n) && !ps[i + 1].includes(n) && junto.includes(n)) return c; }
  return "";
}

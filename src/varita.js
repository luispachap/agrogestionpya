// ============================================================
//  AgroGestión — La varita del mapa: tocar una parcela y que la app proponga su orilla (Luis, 7 dic: «sale en el
//  satélite como los cuadraditos de una parcela; si sabes que esta parcela es tuya, le picas y queda seleccionada»).
//
//  Puro: recibe recortes de Sentinel-2 (el mismo servicio público y abierto del análisis de satélite: cuadros de 10 m)
//  de VARIAS FECHAS del último año y el punto que se tocó, y devuelve el contorno PROPUESTO.
//
//  CÓMO (probado con imágenes reales de Calera, Zac., 7 dic): las orillas de las parcelas —caminos, bordos, canales, el
//  cambio de un cultivo a otro— son líneas que salen en casi todas las fechas; lo de adentro (manchones, surcos, la
//  sombra de una nube que el satélite no marcó) cambia de una fecha a otra. Se mide qué tan «orilla» es cada cuadro en
//  cada fecha, se promedia, y lo más «orilla» de la imagen es MURO. La parcela es lo que queda encerrado alrededor del
//  toque. Con una sola fecha (en diciembre casi todo es tierra del mismo color) se juntaban parcelas vecinas; juntar
//  cuadros parecidos desde el toque se desbordaba o partía las parcelas en pedazos. Esto no.
//
//  REGLAS
//  · Propone, no decide: el contorno entra al editor de siempre, una persona lo revisa, lo ajusta y dice de qué
//    parcela es. Nada se guarda como límite sin ese «sí».
//  · Lo que no se ve no se adivina: un cuadro con nube, sombra o sin dato no se junta; si se tocó ahí, se dice.
//  · Si no encuentra orilla (se desborda hasta el borde del recorte o crece demasiado), NO entrega un contorno: lo dice.
//  · El cuadro mide 10 m: la orilla queda a ±10 m. Por eso se ajusta sobre la imagen fina del fondo.
//  · Donde no hay parcelas (monte, cerro) también dibuja algo: un muro es lo más «orilla» de ESA imagen. Por eso nunca
//    se guarda sola: la persona la ve sobre la imagen fina y dice si es.
// ============================================================
import { superficieDe } from "./mapa.js";
import { sumarDias } from "./calculos.js";

const SCL_MALO = new Set([0, 1, 3, 8, 9, 10, 11]);  // sin dato, saturado, sombra de nube, nubes, cirros, nieve
export const BANDAS_DE_LA_VARITA = ["B02", "B03", "B04", "B08", "SCL"];
export const LADO_M = 1500;   // la caja que se baja alrededor del punto: ~150 × 150 cuadros, unos 270 kB por fecha
export const TOLERANCIA = { chica: 0.6, normal: 1, grande: 1.6 };
const BASE = 0.11;            // qué tanto puede apartarse del color de la parcela un cuadro del muro para regresársele
// Qué parte de la imagen es muro: lo más «orilla» por encima de este lugar (0.6 = el 40 % más orilla), según el tamaño
// escogido; y nunca menos que el piso (en una imagen pareja, la textura no es orilla). Probado con imágenes reales.
const MURO = { chica: 0.5, normal: 0.6, grande: 0.7 }, PISO = 0.03, CERRAR = 1, ESCALON = 1;

// Lo que describe a cada cuadro: color (rojo, verde, azul) y verdor (NDVI).
function crudos(rec) {
  const { ancho: w, alto: h } = rec, b = rec.bandas || {}, n = w * h;
  const R = b.B04, G = b.B03, B = b.B02, N = b.B08, S = b.SCL, off = rec.desfase || 0, sin = rec.mascara;
  const valido = new Uint8Array(n), crudo = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    // Un número crudo en 0 es «sin dato»; desde 2022 el dato trae un desfase de 1000 que se quita antes de medir.
    if (!(R?.[i] > 0 && G?.[i] > 0 && B?.[i] > 0 && N?.[i] > 0) || (S && SCL_MALO.has(S[i])) || (sin && !sin[i])) continue;
    const r = Math.max(1, R[i] - off), g = Math.max(1, G[i] - off), bl = Math.max(1, B[i] - off), nir = Math.max(1, N[i] - off);
    valido[i] = 1; crudo[i * 4] = (r / 10000) * 4; crudo[i * 4 + 1] = (g / 10000) * 4; crudo[i * 4 + 2] = (bl / 10000) * 4; crudo[i * 4 + 3] = ((nir - r) / (nir + r)) * 1.5;
  }
  return { valido, crudo };
}
// Una sombra de nube que el satélite no marcó (pasó en una de las fechas reales que se probaron): ese día el cuadro sale
// mucho más oscuro que en las demás fechas. Con tres fechas o más, ese cuadro de ese día no cuenta. Un riego oscurece
// la tierra, pero no tanto.
function sinSombras(capas, n) {
  if (capas.length < 3) return;
  const brillo = (c, i) => c.crudo[i * 4] + c.crudo[i * 4 + 1] + c.crudo[i * 4 + 2];
  for (let i = 0; i < n; i++) {
    const bs = capas.filter(c => c.valido[i]).map(c => brillo(c, i)).sort((a, b) => a - b); if (bs.length < 3) continue;
    const mediana = bs[Math.floor(bs.length / 2)];
    for (const c of capas) if (c.valido[i] && brillo(c, i) < mediana * 0.55) c.valido[i] = 0;
  }
}
// Suavizar con los vecinos válidos (3×3): una parcela tiene textura (surcos, manchones), su orilla no.
function suavizar(c, w, h) {
  const n = w * h, s = new Float32Array(n * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x; if (!c.valido[i]) continue; let k = 0; const a = [0, 0, 0, 0];
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue; const j = yy * w + xx; if (!c.valido[j]) continue;
      for (let q = 0; q < 4; q++) a[q] += c.crudo[j * 4 + q]; k++;
    }
    for (let q = 0; q < 4; q++) s[i * 4 + q] = a[q] / k;
  }
  c.f = s; return c;
}

// Otra pasada, puesta en la cuadrícula de la primera (cuadro por cuadro, el más cercano). Casi siempre ya es la misma.
function aLaRejilla(ref, otro) {
  const a = ref.geo, b = otro.geo;
  if (otro.ancho === ref.ancho && otro.alto === ref.alto && Math.abs(a.oeste - b.oeste) < 1e-9 && Math.abs(a.norte - b.norte) < 1e-9 && Math.abs(a.dx - b.dx) < 1e-12 && Math.abs(a.dy - b.dy) < 1e-12) return otro;
  const n = ref.ancho * ref.alto, idx = new Int32Array(n);
  for (let y = 0; y < ref.alto; y++) for (let x = 0; x < ref.ancho; x++) {
    const lat = a.norte - (y + 0.5) * a.dy, lng = a.oeste + (x + 0.5) * a.dx, xx = Math.floor((lng - b.oeste) / b.dx), yy = Math.floor((b.norte - lat) / b.dy);
    idx[y * ref.ancho + x] = xx >= 0 && yy >= 0 && xx < otro.ancho && yy < otro.alto ? yy * otro.ancho + xx : -1;
  }
  const tomar = (arr) => { if (!arr) return arr; const r = new Float32Array(n); for (let i = 0; i < n; i++) r[i] = idx[i] >= 0 ? arr[idx[i]] : 0; return r; };
  return { ...otro, ancho: ref.ancho, alto: ref.alto, geo: a, bandas: Object.fromEntries(Object.entries(otro.bandas || {}).map(([k, v]) => [k, tomar(v)])), mascara: otro.mascara ? tomar(otro.mascara) : null };
}
const distancia = (f, i, media) => { let d = 0; for (let c = 0; c < 4; c++) { const e = f[i * 4 + c] - media[c]; d += e * e; } return Math.sqrt(d); };

// Qué tan «orilla» es cada cuadro: cuánto cambia el color de un lado al otro (ya suavizado), promediado entre las
// fechas en que se ve. `cu` = en cuántas fechas se vio (0 = en ninguna: nube o sin dato en todas).
function mapaDeOrillas(capas, w, h) {
  const e = new Float32Array(w * h), cu = new Uint8Array(w * h);
  for (const c of capas) for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x, a = i - 1, b = i + 1, u = i - w, d = i + w;
    if (!c.valido[i] || !c.valido[a] || !c.valido[b] || !c.valido[u] || !c.valido[d]) continue;
    let g = 0; for (let q = 0; q < 4; q++) { const gx = c.f[b * 4 + q] - c.f[a * 4 + q], gy = c.f[d * 4 + q] - c.f[u * 4 + q]; g += gx * gx + gy * gy; }
    e[i] += Math.sqrt(g) / 2; cu[i]++;
  }
  for (let i = 0; i < w * h; i++) e[i] = cu[i] ? e[i] / cu[i] : 0;
  return { e, cu };
}
function porMuros(capas, w, h, x0, y0, tolerancia, maxFraccion) {
  const n = w * h, i0 = y0 * w + x0;
  if (!capas.some(c => c.valido[i0])) return { ok: false, porque: "nube" };
  const { e, cu } = mapaDeOrillas(capas, w, h), vistos = [...e].filter((_, i) => cu[i]).sort((a, b) => a - b);
  const q = tolerancia <= TOLERANCIA.chica ? MURO.chica : tolerancia >= TOLERANCIA.grande ? MURO.grande : MURO.normal;
  const umbral = Math.max(PISO * tolerancia, vistos[Math.floor(vistos.length * q)] ?? Infinity);
  // Muro: lo muy «orilla» y lo que no se ve en ninguna fecha. La última vuelta de la imagen NO es muro: llegar ahí es
  // desbordarse (la parcela no se cerró dentro de lo que se bajó) y se dice, no se recorta.
  const marco = (i) => { const x = i % w, y = (i - x) / w; return x === 0 || y === 0 || x === w - 1 || y === h - 1; };
  let muro = new Uint8Array(n); for (let i = 0; i < n; i++) muro[i] = marco(i) ? 0 : !cu[i] || e[i] > umbral ? 1 : 0;
  // Un muro con un hueco de un cuadro deja pasar: se engruesa un cuadro para cerrarlo (y al final se le regresa a la parcela).
  for (let r = 0; r < CERRAR; r++) { const g = muro.slice(); for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x; if (muro[i]) continue; if ((x > 0 && muro[i - 1]) || (x < w - 1 && muro[i + 1]) || (y > 0 && muro[i - w]) || (y < h - 1 && muro[i + w])) g[i] = 1; } muro = g; }
  // Si se tocó justo encima de un muro, se busca el cuadro libre más cercano (a un par de cuadros).
  let s0 = muro[i0] ? -1 : i0;
  for (let r = 1; s0 < 0 && r <= 3; r++) for (let dy = -r; dy <= r && s0 < 0; dy++) for (let dx = -r; dx <= r && s0 < 0; dx++) { const xx = x0 + dx, yy = y0 + dy; if (xx >= 0 && yy >= 0 && xx < w && yy < h && !muro[yy * w + xx]) s0 = yy * w + xx; }
  if (s0 < 0) return { ok: false, porque: "orilla" };
  const m = new Uint8Array(n), cola = [s0], tope = Math.floor(n * maxFraccion); let k = 1; m[s0] = 1;
  while (cola.length) {
    const i = cola.pop(), x = i % w, y = (i - x) / w;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= w || yy >= h) return { ok: false, porque: "desborda" };
      const j = yy * w + xx; if (m[j] || muro[j]) continue; m[j] = 1; k++; cola.push(j);
      if (xx === 0 || yy === 0 || xx === w - 1 || yy === h - 1 || k > tope) return { ok: false, porque: "desborda" };
    }
  }
  // El muro tiene grueso (el suavizado lo ensancha hacia los dos lados) y se engrosó para cerrar huecos: lo que es de la
  // parcela se le regresa, cuadro por cuadro y hasta tres vueltas, sólo si su color propio (sin revolver) se parece al
  // de la parcela. Un camino o el surco de la parcela de junto no se parecen: se quedan fuera.
  const media = capas.map(c => { const a = [0, 0, 0, 0]; let z = 0; for (let i = 0; i < n; i++) if (m[i] && c.valido[i]) { for (let q = 0; q < 4; q++) a[q] += c.crudo[i * 4 + q]; z++; } return z ? a.map(v => v / z) : null; });
  const lim = BASE * 0.8 * tolerancia;
  const seParece = (i) => { let suma = 0, nd = 0; for (let d = 0; d < capas.length; d++) { if (!media[d] || !capas[d].valido[i]) continue; const x = distancia(capas[d].crudo, i, media[d]); suma += x * x; nd++; } return nd > 0 && Math.sqrt(suma / nd) <= lim; };
  for (let r = 0; r < CERRAR + 2; r++) {
    const nuevos = [];
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x; if (m[i] || !muro[i]) continue; if ((m[i - 1] || m[i + 1] || m[i - w] || m[i + w]) && seParece(i)) nuevos.push(i); }
    if (!nuevos.length) break; for (const i of nuevos) { m[i] = 1; k++; }
  }
  return { ok: true, m, k };
}

// Rellenar los huecos (un árbol, un charco dentro de la parcela) y quitar los picos de un cuadro.
function limpiar(m, w, h, semilla) {
  const fuera = new Uint8Array(w * h), cola = [];
  for (let x = 0; x < w; x++) for (const y of [0, h - 1]) { const i = y * w + x; if (!m[i] && !fuera[i]) { fuera[i] = 1; cola.push(i); } }
  for (let y = 0; y < h; y++) for (const x of [0, w - 1]) { const i = y * w + x; if (!m[i] && !fuera[i]) { fuera[i] = 1; cola.push(i); } }
  while (cola.length) { const i = cola.pop(), x = i % w, y = (i - x) / w; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue; const j = yy * w + xx; if (!m[j] && !fuera[j]) { fuera[j] = 1; cola.push(j); } } }
  const r = new Uint8Array(w * h); for (let i = 0; i < w * h; i++) r[i] = fuera[i] ? 0 : 1;
  // Quitar los picos y pasillos de un cuadro (abrir con un cuadrado de 3×3: lo que no cabe en 30 m de ancho no es
  // parcela) y quedarse sólo con el pedazo donde se tocó.
  const encoge = (a) => { const b = new Uint8Array(w * h); for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { let t = 1; for (let dy = -1; dy <= 1 && t; dy++) for (let dx = -1; dx <= 1; dx++) if (!a[(y + dy) * w + x + dx]) { t = 0; break; } b[y * w + x] = t; } return b; };
  const crece = (a) => { const b = new Uint8Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let t = 0; for (let dy = -1; dy <= 1 && !t; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < w && yy < h && a[yy * w + xx]) { t = 1; break; } } b[y * w + x] = t; } return b; };
  let a = crece(encoge(r)); if (!a[semilla]) { let mejor = -1, dm = Infinity; for (let i = 0; i < w * h; i++) if (a[i]) { const d = Math.hypot(i % w - semilla % w, Math.floor(i / w) - Math.floor(semilla / w)); if (d < dm) { dm = d; mejor = i; } } if (mejor < 0 || dm > 3) return r; semilla = mejor; }
  const solo = new Uint8Array(w * h), pila = [semilla]; solo[semilla] = 1;
  while (pila.length) { const i = pila.pop(), x = i % w, y = (i - x) / w; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue; const j = yy * w + xx; if (a[j] && !solo[j]) { solo[j] = 1; pila.push(j); } } }
  return solo;
}

// La orilla de la máscara, por las esquinas de los cuadros, en el sentido de las manecillas (el interior a la derecha).
function orilla(m, w, h) {
  const sale = new Map(), llave = (x, y) => y * (w + 1) + x, en = (x, y) => x >= 0 && y >= 0 && x < w && y < h && m[y * w + x];
  const poner = (a, b) => { const k = llave(...a); (sale.get(k) || sale.set(k, []).get(k)).push(b); };
  let inicio = null;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!en(x, y)) continue;
    if (!en(x, y - 1)) { poner([x, y], [x + 1, y]); inicio = inicio || [x, y]; }
    if (!en(x + 1, y)) poner([x + 1, y], [x + 1, y + 1]);
    if (!en(x, y + 1)) poner([x + 1, y + 1], [x, y + 1]);
    if (!en(x - 1, y)) poner([x, y + 1], [x, y]);
  }
  if (!inicio) return [];
  const anillo = [inicio]; let actual = inicio, dir = [1, 0];
  for (let paso = 0; paso < 4 * w * h; paso++) {
    const ops = sale.get(llave(...actual)); if (!ops?.length) break;
    // En una esquina donde se tocan dos pedazos, dar vuelta a la derecha: así cada vuelta se cierra sola.
    const der = [-dir[1], dir[0]], izq = [dir[1], -dir[0]], orden = [der, dir, izq];
    let k = 0; for (const o of orden) { const j = ops.findIndex(b => b[0] - actual[0] === o[0] && b[1] - actual[1] === o[1]); if (j >= 0) { k = j; break; } }
    const sig = ops.splice(k, 1)[0]; dir = [sig[0] - actual[0], sig[1] - actual[1]]; actual = sig;
    if (actual[0] === inicio[0] && actual[1] === inicio[1]) break;
    anillo.push(actual);
  }
  return anillo;
}

// Quitar los escalones de los cuadros (Douglas-Peucker en un anillo cerrado).
function simplificar(p, eps) {
  if (p.length <= 4) return p;
  const dist = (q, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy); return l ? Math.abs(dy * q[0] - dx * q[1] + b[0] * a[1] - b[1] * a[0]) / l : Math.hypot(q[0] - a[0], q[1] - a[1]); };
  const dp = (pts) => { if (pts.length < 3) return pts; let mx = 0, k = 0; for (let i = 1; i < pts.length - 1; i++) { const d = dist(pts[i], pts[0], pts[pts.length - 1]); if (d > mx) { mx = d; k = i; } } return mx > eps ? [...dp(pts.slice(0, k + 1)).slice(0, -1), ...dp(pts.slice(k))] : [pts[0], pts[pts.length - 1]]; };
  let lejos = 0, mx = 0; for (let i = 1; i < p.length; i++) { const d = Math.hypot(p[i][0] - p[0][0], p[i][1] - p[0][1]); if (d > mx) { mx = d; lejos = i; } }
  const a = dp(p.slice(0, lejos + 1)), b = dp([...p.slice(lejos), p[0]]);
  return [...a.slice(0, -1), ...b.slice(0, -1)];
}

// LA VARITA. recortes = uno o varios de lo que devuelve leerRecorte con BANDAS_DE_LA_VARITA (cada uno con `desfase`:
// 1000 si la pasada lo trae), el más reciente primero: su cuadrícula es la que manda. punto = { lat, lng }.
// Devuelve { ok, anillo: [[lat, lng]…], m2, ha, cuadros, avisos } o { ok: false, porque, dice }.
export function orillaDesde(recortes, punto, { tolerancia = TOLERANCIA.normal, maxFraccion = 0.45 } = {}) {
  const lista = (Array.isArray(recortes) ? recortes : [recortes]).filter(r => r?.geo && r.ancho && r.alto), recorte = lista[0];
  const g = recorte?.geo, w = recorte?.ancho, h = recorte?.alto;
  if (!g || !w || !h) return { ok: false, dice: "No llegó la imagen de satélite." };
  const x0 = Math.floor((punto.lng - g.oeste) / g.dx), y0 = Math.floor((g.norte - punto.lat) / g.dy);
  if (x0 < 1 || y0 < 1 || x0 >= w - 1 || y0 >= h - 1) return { ok: false, dice: "El punto quedó en la orilla de la imagen que se bajó: toca más al centro de la parcela." };
  const capas = lista.map(r => crudos(aLaRejilla(recorte, r))); sinSombras(capas, w * h); capas.forEach(k => suavizar(k, w, h));
  const c = porMuros(capas, w, h, x0, y0, tolerancia, maxFraccion);
  if (!c.ok) return { ok: false, porque: c.porque, dice: c.porque === "nube"
    ? "Ahí la imagen tiene nube, sombra o no trae dato. Toca en otro lugar de la parcela, o trázala a mano."
    : c.porque === "orilla" ? "Tocaste justo en una orilla (un camino o un bordo). Toca más adentro de la parcela."
    : "No se encontró dónde termina: la parcela se confunde con lo de alrededor (mismo color, sin camino ni bordo que la separe). Prueba con «Más chico», toca más adentro, o trázala a mano." };
  const m = limpiar(c.m, w, h, y0 * w + x0), pts = simplificar(orilla(m, w, h), ESCALON);
  if (pts.length < 3) return { ok: false, dice: "Salió demasiado chica para ser una parcela. Prueba con «Más grande» o trázala a mano." };
  const anillo = pts.map(([cx, cy]) => [Math.round((g.norte - cy * g.dy) * 1e7) / 1e7, Math.round((g.oeste + cx * g.dx) * 1e7) / 1e7]);
  const s = superficieDe({ anillo }), avisos = ["Propuesta con imágenes de 10 m: la orilla puede estar corrida unos metros. Revísala sobre la imagen y arrastra las esquinas que no caigan en su lugar."];
  if (c.k < 30) avisos.push("Es muy chica (menos de 30 cuadros): revisa que sea toda la parcela.");
  return { ok: true, anillo, m2: s.m2, ha: s.ha, cuadros: c.k, fechas: lista.length, avisos };
}

// La caja que se baja alrededor del punto tocado (en metros por lado), como anillo [lat, lng].
export function cajaAlrededor({ lat, lng }, metrosPorLado, mpg) {
  const dy = metrosPorLado / 2 / mpg.norte, dx = metrosPorLado / 2 / mpg.este;
  return [[lat - dy, lng - dx], [lat - dy, lng + dx], [lat + dy, lng + dx], [lat + dy, lng - dx]];
}
// Qué fechas bajar: la más reciente con poca nube (de los últimos tres meses) y, para ver la orilla con otros cultivos,
// la más limpia de cada trimestre anterior del último año. Cuatro como mucho (unos 270 kB cada una). Sin ninguna limpia
// reciente, la de menos nube.
const limpia = (e) => e.cubreTodo !== false && e.nubesEscena != null && e.nubesEscena <= 15;
export function pasadasParaLaVarita(escenas = [], hoy) {
  const enVentana = (de, a) => escenas.filter(e => limpia(e) && e.fecha >= sumarDias(hoy, -a) && e.fecha <= sumarDias(hoy, -de));
  const primera = [...enVentana(0, 90)].sort((x, y) => y.fecha.localeCompare(x.fecha))[0] || mejorPasada(escenas.filter(e => e.fecha >= sumarDias(hoy, -90)));
  if (!primera) return [];
  const otras = [[91, 180], [181, 270], [271, 365]].map(([de, a]) => enVentana(de, a).sort((x, y) => x.nubesEscena - y.nubesEscena || y.fecha.localeCompare(x.fecha))[0]).filter(Boolean);
  return [primera, ...otras];
}
// De las pasadas que hay, la más reciente con poca nube que cubra todo; si no hay, la de menos nube.
export function mejorPasada(escenas = []) {
  const buenas = escenas.filter(e => e.cubreTodo !== false && e.nubesEscena != null && e.nubesEscena <= 15);
  if (buenas.length) return [...buenas].sort((a, b) => b.fecha.localeCompare(a.fecha))[0];
  return [...escenas].filter(e => e.cubreTodo !== false).sort((a, b) => (a.nubesEscena ?? 100) - (b.nubesEscena ?? 100) || b.fecha.localeCompare(a.fecha))[0] || null;
}

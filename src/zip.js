// ABRIR UN ZIP EN EL APARATO, sin librerías: el paquete que baja el SAT (y el ZIP que da el portal de facturas) es un
// ZIP común con XML adentro. Se lee el directorio central y cada archivo se descomprime con lo que trae el navegador
// (DecompressionStream «deflate-raw»). Nunca truena: lo que no se puede abrir se dice en `noSeAbrieron`, con su porqué.
// No abre ZIP con contraseña ni ZIP de más de 4 GB (ZIP64): los dice.

import { porQue } from "./porQue.js";
const u16 = (b, i) => b[i] | (b[i + 1] << 8);
const u32 = (b, i) => (b[i] | (b[i + 1] << 8) | (b[i + 2] << 16) | (b[i + 3] << 24)) >>> 0;

export const esZip = (bytes) => !!bytes && bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04;

async function inflar(datos) {
  const ds = new DecompressionStream("deflate-raw");
  const salida = new Blob([datos]).stream().pipeThrough(ds);
  return new Uint8Array(await new Response(salida).arrayBuffer());
}

// Devuelve { archivos: [{ nombre, ruta, bytes }], noSeAbrieron: [{ nombre, porque }] } o { error }.
export async function abrirZip(bytes, { tope = 200 * 1024 * 1024, maxArchivos = 5000 } = {}) {
  if (!esZip(bytes)) return { error: "No es un archivo ZIP." };
  // El final del directorio central: se busca de atrás para adelante (puede traer un comentario).
  let fin = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 22 - 65535); i--) if (u32(bytes, i) === 0x06054b50) { fin = i; break; }
  if (fin < 0) return { error: "El ZIP está incompleto o dañado (no trae su índice). Vuelve a bajarlo." };
  const total = u16(bytes, fin + 10), inicio = u32(bytes, fin + 16);
  if (total === 0xffff || inicio === 0xffffffff) return { error: "El ZIP es de los muy grandes (más de 4 GB o más de 65 mil archivos): pártelo en varios." };
  const archivos = [], noSeAbrieron = []; let p = inicio, acumulado = 0;
  const td = new TextDecoder("utf-8");
  for (let k = 0; k < total && k < maxArchivos; k++) {
    if (u32(bytes, p) !== 0x02014b50) return { error: "El índice del ZIP está dañado. Vuelve a bajarlo.", archivos, noSeAbrieron };
    const banderas = u16(bytes, p + 8), metodo = u16(bytes, p + 10), comprimido = u32(bytes, p + 20), tamano = u32(bytes, p + 24);
    const ln = u16(bytes, p + 28), le = u16(bytes, p + 30), lc = u16(bytes, p + 32), local = u32(bytes, p + 42);
    const completo = td.decode(bytes.subarray(p + 46, p + 46 + ln));
    p += 46 + ln + le + lc;
    if (completo.endsWith("/")) continue;                         // una carpeta
    const partes = completo.split("/"), nombre = partes.pop(), ruta = partes.join("/");
    if (banderas & 1) { noSeAbrieron.push({ nombre: completo, porque: "viene con contraseña" }); continue; }
    if (u32(bytes, local) !== 0x04034b50) { noSeAbrieron.push({ nombre: completo, porque: "está dañado" }); continue; }
    acumulado += tamano;
    if (acumulado > tope) { noSeAbrieron.push({ nombre: completo, porque: "el ZIP abierto pasaría de lo que este aparato aguanta" }); continue; }
    const datos = local + 30 + u16(bytes, local + 26) + u16(bytes, local + 28);
    const crudo = bytes.subarray(datos, datos + comprimido);
    try {
      let contenido;
      if (metodo === 0) contenido = crudo.slice();
      else if (metodo === 8) contenido = await inflar(crudo);
      else { noSeAbrieron.push({ nombre: completo, porque: `usa una compresión que aquí no se abre (${metodo})` }); continue; }
      if (contenido.length !== tamano) { noSeAbrieron.push({ nombre: completo, porque: "salió de otro tamaño del que dice el ZIP (¿dañado?)" }); continue; }
      archivos.push({ nombre, ruta, bytes: contenido });
    } catch (e) { noSeAbrieron.push({ nombre: completo, porque: `no se pudo descomprimir (${porQue(e)})` }); }
  }
  if (total > maxArchivos) noSeAbrieron.push({ nombre: "…", porque: `el ZIP trae ${total} archivos y aquí se abren hasta ${maxArchivos} de una vez` });
  return { archivos, noSeAbrieron };
}

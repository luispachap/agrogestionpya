// Un GeoTIFF escrito a mano para las pruebas (lo usan los recortes de mentira del satélite y de la varita).
// Un GeoTIFF mínimo, escrito a mano: sin compresión, bandas intercaladas, en latitud/longitud.
export function tiff(bandas, { W, H, bits, oeste, norte, res }) {
  const N = bandas.length, bps = bits / 8, datos = Buffer.alloc(W * H * N * bps);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) for (let b = 0; b < N; b++) { const o = ((y * W + x) * N + b) * bps, v = bandas[b][y][x]; if (bits === 16) datos.writeUInt16LE(v, o); else datos.writeUInt8(v, o); }
  const shorts = (a) => { const b = Buffer.alloc(a.length * 2); a.forEach((v, i) => b.writeUInt16LE(v, i * 2)); return b; }, dobles = (a) => { const b = Buffer.alloc(a.length * 8); a.forEach((v, i) => b.writeDoubleLE(v, i * 8)); return b; };
  const etiquetas = [[256, 3, [W]], [257, 3, [H]], [258, 3, Array(N).fill(bits)], [259, 3, [1]], [262, 3, [1]], [273, 4, ["DATOS"]], [277, 3, [N]], [278, 3, [H]], [279, 4, [datos.length]], [284, 3, [1]], [338, 3, Array(N - 1).fill(0)], [339, 3, Array(N).fill(1)],
    [33550, 12, [res, res, 0]], [33922, 12, [0, 0, 0, oeste, norte, 0]], [34735, 3, [1, 1, 0, 3, 1024, 0, 1, 2, 1025, 0, 1, 1, 2048, 0, 1, 4326]]];
  const ifd = Buffer.alloc(2 + etiquetas.length * 12 + 4), extras = []; let fuera = 8 + ifd.length; ifd.writeUInt16LE(etiquetas.length, 0);
  const bloques = etiquetas.map(([, tipo, v]) => (tipo === 12 ? dobles(v) : tipo === 3 ? shorts(v) : null));
  const tamExtras = bloques.reduce((n, b, i) => n + (b && (b.length > 4) ? b.length : 0), 0), inicioDatos = fuera + tamExtras;
  etiquetas.forEach(([id, tipo, v], i) => { const o = 2 + i * 12; ifd.writeUInt16LE(id, o); ifd.writeUInt16LE(tipo, o + 2); ifd.writeUInt32LE(v.length, o + 4);
    if (tipo === 4) ifd.writeUInt32LE(v[0] === "DATOS" ? inicioDatos : v[0], o + 8);
    else if (bloques[i].length <= 4) bloques[i].copy(ifd, o + 8);
    else { ifd.writeUInt32LE(fuera, o + 8); extras.push(bloques[i]); fuera += bloques[i].length; } });
  const cab = Buffer.alloc(8); cab.write("II"); cab.writeUInt16LE(42, 2); cab.writeUInt32LE(8, 4);
  return Buffer.concat([cab, ifd, ...extras, datos]);
}

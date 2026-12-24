// RECORDAR lo ya leído: una función PURA de un texto (misma entrada, misma salida) no se vuelve a calcular. La raya trae más de
// nueve mil renglones con unos cientos de frases distintas, y quitarles acentos una y otra vez era la quinta parte de lo que
// tarda la app en armar sus datos (23 dic). Se vacía sola al llenarse. No sirve para nada que dependa de otra cosa que el texto.
export const recordar = (f, tope = 5000) => {
  const m = new Map();
  return (x) => { const k = typeof x === "string" ? x : String(x ?? ""); let v = m.get(k); if (v === undefined) { v = f(x); if (m.size >= tope) m.clear(); m.set(k, v); } return v; };
};

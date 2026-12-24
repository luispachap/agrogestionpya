// RECORDAR lo ya leído: una función PURA de un texto (misma entrada, misma salida) no se vuelve a calcular. La raya trae más de
// nueve mil renglones con unos cientos de frases distintas, y quitarles acentos una y otra vez era la quinta parte de lo que
// tarda la app en armar sus datos (23 dic). Se vacía sola al llenarse. No sirve para nada que dependa de otra cosa que el texto.
export const recordar = (f, tope = 5000) => {
  const m = new Map();
  return (x) => { const k = typeof x === "string" ? x : String(x ?? ""); let v = m.get(k); if (v === undefined) { v = f(x); if (m.size >= tope) m.clear(); m.set(k, v); } return v; };
};
// La última respuesta, mientras los datos de los que sale sean LOS MISMOS (la misma lista, no una igual). Para cuentas que piden
// varias pantallas a la vez con los mismos datos: se hacen una vez y en cuanto algo cambia se vuelven a hacer.
export const recordarUltimo = (deQue, cuenta) => {
  let antes = null, valor;
  return (x) => { const d = deQue(x); if (!antes || d.some((v, i) => v !== antes[i])) { valor = cuenta(x); antes = d; } return valor; };
};

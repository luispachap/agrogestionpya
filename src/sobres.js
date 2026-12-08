// LOS SOBRES DEL SÁBADO (lista de ideas del 8 dic). Para pagar en efectivo hay que pedir al banco el dinero en billetes y
// monedas que alcancen para armar cada sobre exacto. La app ya sabe cuánto lleva cada sobre (Pagos al personal); aquí
// sólo se dice cuántos de cada uno. No mueve dinero ni registra nada: es una cuenta para ir al banco.
import { aCentavos } from "./calculos.js";

// Billetes y monedas que circulan. El de mil casi no se usa para pagar a la gente (no tienen cambio): va apagado de
// entrada. La moneda de 50 centavos sí, porque hay sueldos con centavos.
export const DENOMINACIONES = [1000, 500, 200, 100, 50, 20, 10, 5, 2, 1, 0.5];
export const DE_ENTRADA_SIN = [1000];

// Un sobre: de la denominación más grande a la más chica. Lo que no se puede armar (menos de 50 centavos) se dice.
export function desglose(monto, { sin = DE_ENTRADA_SIN } = {}) {
  let resta = aCentavos(monto);
  const piezas = [];
  for (const d of DENOMINACIONES) {
    if (sin.includes(d)) continue;
    const c = aCentavos(d), k = Math.floor(resta / c);
    if (k > 0) { piezas.push({ valor: d, cuantas: k }); resta -= k * c; }
  }
  return { piezas, sobra: resta / 100 };
}

// Todos los sobres juntos: cuántas de cada denominación pedir al banco, el total y lo que no se puede armar.
export function paraElBanco(sobres = [], opciones = {}) {
  const m = new Map(); let total = 0, sobra = 0;
  const porSobre = sobres.filter(s => aCentavos(s.monto) > 0).map(s => {
    const d = desglose(s.monto, opciones);
    for (const p of d.piezas) m.set(p.valor, (m.get(p.valor) || 0) + p.cuantas);
    total += aCentavos(s.monto); sobra += aCentavos(d.sobra);
    return { ...s, ...d };
  });
  const piezas = DENOMINACIONES.filter(v => m.has(v)).map(v => ({ valor: v, cuantas: m.get(v), importe: Math.round(v * m.get(v) * 100) / 100 }));
  // Lo que se pide al banco es la suma de las piezas; lo que llevan los sobres, la de los montos. La diferencia son los
  // centavos que ninguna moneda arma (se dicen aparte).
  return { porSobre, piezas, total: (total - sobra) / 100, enSobres: total / 100, sobra: sobra / 100 };
}

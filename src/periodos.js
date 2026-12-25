// DE CUÁNDO ES LA CIFRA DEL INICIO (Luis, 12 dic: «¿qué criterio tiene ese anuncio? ¿es por año?… debería tener botones:
// 1 mes, mes presente, 1 semana, meses, años»). La utilidad del inicio sumaba TODO lo registrado, sin decirlo: al entrar
// la raya de un año completo salió una pérdida de millones sin fecha. Aquí sólo se dice el periodo de cada botón; la
// cuenta la siguen haciendo `costoDe` e `ingresosDe`, las mismas del cierre de mes.
import { sumarDias } from "./calculos.js";

const finDeMes = (aaaaMm) => { const [a, m] = aaaaMm.split("-").map(Number); return `${aaaaMm}-${String(new Date(a, m, 0).getDate()).padStart(2, "0")}`; };
const mesAntes = (aaaaMm, n) => { const [a, m] = aaaaMm.split("-").map(Number), d = new Date(a, m - 1 - n, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; };

// LOS ÚLTIMOS TANTOS DÍAS, contando hoy (24 dic: «7 días» en Movimientos sumaba ocho, y un sábado traía dos rayas; «30 días» eran 32). Y los últimos tantos
// meses: del día siguiente al mismo día de hace N meses, hasta hoy. Toda pantalla que diga una de estas cosas las toma de aquí.
export const ultimosDias = (hoy, n) => ({ desde: sumarDias(hoy, 1 - n), hasta: hoy });
export const ultimosMeses = (hoy, n) => { const mes = mesAntes(hoy.slice(0, 7), n), fin = finDeMes(mes), igual = `${mes}-${hoy.slice(8)}`; return { desde: sumarDias(igual > fin ? fin : igual, 1), hasta: hoy }; };

export const PERIODO_DE_FABRICA = "todo";
// `hoy` = AAAA-MM-DD (del rancho). Cada periodo: desde y hasta, los dos incluidos; «todo» no lleva fechas.
export function periodosDelInicio(hoy) {
  const mes = hoy.slice(0, 7), anio = hoy.slice(0, 4), dia = new Date(`${hoy}T12:00:00`).getDay(), lunes = sumarDias(hoy, -((dia + 6) % 7));
  const antes = mesAntes(mes, 1);
  return [
    { id: "semana", nombre: "Esta semana", desde: lunes, hasta: hoy },
    { id: "semana_pasada", nombre: "Semana pasada", desde: sumarDias(lunes, -7), hasta: sumarDias(lunes, -1) },
    { id: "mes", nombre: "Este mes", desde: `${mes}-01`, hasta: hoy },
    { id: "mes_pasado", nombre: "Mes pasado", desde: `${antes}-01`, hasta: finDeMes(antes) },
    { id: "3meses", nombre: "3 meses", desde: `${mesAntes(mes, 2)}-01`, hasta: hoy },
    { id: "anio", nombre: "Este año", desde: `${anio}-01-01`, hasta: hoy },
    { id: "anio_pasado", nombre: "Año pasado", desde: `${Number(anio) - 1}-01-01`, hasta: `${Number(anio) - 1}-12-31` },
    { id: "todo", nombre: "Todo", desde: "", hasta: "" },
  ];
}
export const periodoDe = (id, hoy) => { const l = periodosDelInicio(hoy); return l.find(p => p.id === id) || l.find(p => p.id === PERIODO_DE_FABRICA); };

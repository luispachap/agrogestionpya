// LO DICHO MANDA SOBRE LO CALCULADO (Luis, 8 dic 2026: «si hay algún error en la programación, que el registro siga
// intacto… y cuando se resuelva el problema siga todo bien y no se pierda un día»).
//
// Cada captura guarda DOS cosas: lo que la persona dijo (tarifa, personas, unidades, flete, horas, cantidad y costo de
// cada insumo, precio por hora de la máquina) y lo que la pantalla calculó en ese momento (costoMO, costoMaq,
// costoInsumos, costoTotal). Si la pantalla calculó mal —un error de la app—, el número guardado está mal, pero lo
// dicho sigue ahí. Por eso las cuentas se vuelven a hacer CON LO DICHO cada vez que se leen: corregir el error en el
// código corrige todos los días ya capturados, sin reteclear nada. Lo guardado no se toca: se queda como evidencia de
// lo que la pantalla enseñó ese día, y si no coincide con lo recalculado sale en `noCuadran`, para que alguien lo vea.
//
// Lo que NO se recalcula a propósito: el costo de un insumo o de una máquina AL DÍA en que se usó (integridad
// histórica: una compra posterior no cambia lo que ya pasó). Eso se guarda como dato —el costo de cada insumo, el
// precio por hora usado— y se suma de nuevo; no se vuelve a buscar el precio de hoy. Y la mano de obra de alguien de
// planta tampoco sale de aquí: la reparte `calcularCostoManoObra` con su sueldo vigente y las horas del día.
import { sumarDinero, multiplicarDinero, aCentavos } from "./calculos.js";

const num = (v) => (v === null || v === undefined || v === "" ? null : Number(v));
const hay = (v) => num(v) !== null && Number.isFinite(num(v));

// La mano de obra que se puede rehacer con lo dicho (cuadrilla por el PIN, la captura de varios o la del
// administrador; externo por el PIN o la captura de varios). Las fórmulas son las de esas pantallas.
function manoDeObraDicha(a) {
  if (hay(a.cuadrilla_tarifa) && a.modalidadPago) {
    const t = num(a.cuadrilla_tarifa), fl = hay(a.flete) ? num(a.flete) : 0;
    if (a.modalidadPago === "jornal") return { monto: sumarDinero(multiplicarDinero(t, num(a.cuadrilla_personas) || 0), fl), con: "cuadrilla: personas × pago por día + flete" };
    if (a.modalidadPago === "tarea") return { monto: sumarDinero(t, fl), con: "cuadrilla: precio por el trabajo + flete" };
    return { monto: sumarDinero(multiplicarDinero(t, num(a.cuadrilla_unidades) || 0), fl), con: "cuadrilla: unidades × precio + flete" };
  }
  if (hay(a.externo_tarifa)) {
    const t = num(a.externo_tarifa);
    if (a.modalidadPago === "jornal" || a.modalidadPago === "tarea") return { monto: sumarDinero(t), con: "externo: su pago acordado" };
    return { monto: multiplicarDinero(t, num(a.externo_unidades) || 0), con: "externo: unidades × precio" };
  }
  return null;
}

// Una actividad, recalculada con lo que se dijo. Devuelve los cuatro importes, de dónde salió cada uno y en qué no
// coincide con lo guardado (a un centavo).
export function recalcularActividad(a) {
  const g = { mo: Number(a?.costoMO) || 0, maq: Number(a?.costoMaq) || 0, ins: Number(a?.costoInsumos) || 0, total: Number(a?.costoTotal) || 0 };
  const dicha = manoDeObraDicha(a || {});
  const mo = dicha ? dicha.monto : g.mo;
  const maq = hay(a?.costoHoraMaq) && hay(a?.horas_maq) ? multiplicarDinero(num(a.costoHoraMaq), num(a.horas_maq)) : g.maq;
  const lista = Array.isArray(a?.insumos) ? a.insumos : [];
  const ins = lista.length ? sumarDinero(lista.map(i => Number(i?.costo) || 0)) : g.ins;
  // Lo que el total traía aparte de sus tres partes (si algo) se respeta: sólo se cambian las partes.
  const total = sumarDinero(g.total, -g.mo, -g.maq, -g.ins, mo, maq, ins);
  const difiere = [];
  const ve = (campo, guardado, calculado, con) => { if (aCentavos(guardado) !== aCentavos(calculado)) difiere.push({ campo, guardado, calculado, con }); };
  if (dicha) ve("costoMO", g.mo, mo, dicha.con);
  if (hay(a?.costoHoraMaq) && hay(a?.horas_maq)) ve("costoMaq", g.maq, maq, "horas de máquina × precio por hora de ese día");
  if (lista.length) ve("costoInsumos", g.ins, ins, "la suma de cada insumo con su costo de ese día");
  ve("costoTotal", g.total, total, "mano de obra + máquina + insumos");
  return { mo, maq, ins, total, moDicha: !!dicha, difiere };
}

// Todas: las actividades con sus importes rehechos (lo guardado se conserva en `_guardado` si cambió) y la lista de
// las que no cuadraban. Nada se escribe: esto corre cada vez que se leen los datos.
export function conLoRecalculado(actividades) {
  const noCuadran = [];
  const salen = (actividades || []).map(a => {
    if (!a || typeof a !== "object") return a;
    const r = recalcularActividad(a);
    if (!r.difiere.length) return a;
    noCuadran.push({ id: a.id, fecha: a.fecha || "", parcelaId: a.parcelaId || "", tipo: a.tipo || "", difiere: r.difiere });
    return { ...a, costoMO: r.mo, costoMaq: r.maq, costoInsumos: r.ins, costoTotal: r.total,
      _guardado: { costoMO: a.costoMO, costoMaq: a.costoMaq, costoInsumos: a.costoInsumos, costoTotal: a.costoTotal } };
  });
  return { actividades: salen, noCuadran };
}

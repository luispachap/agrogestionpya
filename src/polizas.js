// ════════════════════════════════════════════════════════════════════════
//  LO QUE VA EN LAS PÓLIZAS PARA CONTPAQi (Luis, 23 dic: la nómina no llegaba completa a lo contable)
//
//  Las pólizas llevaban el COSTO de la mano de obra con abono a «sueldos por pagar», y nada que lo pagara: esa cuenta sólo
//  crecía. Tampoco iban los préstamos al personal ni las compras. Ahora salen de las mismas listas que Finanzas
//  (src/dineroMovido.js), así que lo que dice la app y lo que se exporta es lo mismo:
//
//    ingreso    lo que se vendió desde el rancho (capturado y por báscula)     cargo banco/clientes · abono ventas
//    egreso     los gastos, y lo chico de la caja de la raya                   cargo gasto · abono banco/caja/proveedores
//    compra     compras del personal y para el almacén                         cargo inventario (o gasto) · abono banco
//    consumo    lo que se usó del almacén (sólo si hay cuenta de inventario)   cargo gasto · abono inventario
//    costoMO    la mano de obra, el día que se trabajó, por cultivo            cargo costo · abono sueldos por pagar
//    pago       lo que se le pagó a la gente                                   cargo sueldos por pagar · abono banco/caja
//               el aguinaldo, las vacaciones y los finiquitos                  cargo su provisión (o mano de obra) · abono banco/caja
//    prestamo   lo que se le prestó a alguien; su abono va al revés            cargo deudores · abono banco/caja
//    credito    lo que dieron prestado, y lo que se abona a una deuda          cargo banco · abono proveedores, y al revés
//
//  Un pago de la raya va junto por semana y por medio, no persona por persona. Lo que no va se DICE con su importe
//  (`fuera`): lo que tomó la bodega (pasa de una mano a otra dentro del negocio) y, si nadie ha dicho en qué cuenta se lleva lo que
//  se le debe a proveedores y acreedores, los créditos. Con esa cuenta dicha, lo fiado va contra ella (24 dic; src/deudas.js).
//  Una cuenta que nadie escribió usa la que le toca de las otras (`CUENTAS`, «si la dejas vacía»); no se inventa ninguna.
// ════════════════════════════════════════════════════════════════════════
import { sumarDinero, delRancho, repartirDinero } from "./calculos.js";
import { partesDe } from "./ciclos.js";
import { nombreDelCultivo } from "./ciclosDelRancho.js";
import { esConsumoDeAlmacen, claseDeInsumo, COBROS_SIN_DINERO } from "./resultado.js";

export const CUENTAS_NUEVAS = [
  { cuenta: "cuentaPagos", contra: "contraPagos", tCuenta: "Pagos al personal (cargo: sueldos por pagar)", tContra: "Contracuenta de los pagos (abono: banco/caja)", sinCuenta: "contraManoObra", sinContra: "contraEgresos", ayuda: "Si las dejas vacías se usan la contracuenta de mano de obra y la de egresos." },
  { cuenta: "cuentaPrestaciones", contra: null, tCuenta: "Aguinaldo, vacaciones, prima y finiquitos que se pagan (cargo: provisión)", sinCuenta: "cuentaManoObra", ayuda: "Lo que se va generando de prestaciones no va en las pólizas; lo que se paga, sí. Si la dejas vacía va a la cuenta de mano de obra: es costo el día que se paga." },
  { cuenta: "cuentaPrestamos", contra: null, tCuenta: "Préstamos al personal (cargo: deudores)", ayuda: "Lo que se presta sale de la misma cuenta que los pagos; el abono va al revés." },
  { cuenta: "cuentaCompras", contra: null, tCuenta: "Compras para el almacén (cargo: inventario)", sinCuenta: "cuentaEgresos", ayuda: "Si la dejas vacía van a la cuenta de gastos, como hasta ahora." },
  { cuenta: "cuentaIva", contra: null, tCuenta: "IVA acreditable de las facturas", ayuda: "Sólo se usa si en las reglas del rancho el IVA se recupera. Si la dejas vacía, el IVA se queda con su gasto." },
  { cuenta: "cuentaCreditos", contra: null, tCuenta: "Lo que se debe a proveedores y acreedores", ayuda: "Lo comprado fiado, los préstamos que dieron y sus abonos. Si la dejas vacía, los créditos no van en las pólizas y lo fiado sale contra la contracuenta de egresos." },
];

export function movimientosContables({ vendido = [], gastado = [], actividades = [], dinero = [], fiados = [], parcelas = [], siembras = [], regresaron = [] } = {}, cfg = {}, { desde = "", hasta = "" } = {}) {
  const enRango = (f) => !!f && (!desde || f >= desde) && (!hasta || f <= hasta), salen = [], fuera = new Map(), esFiado = new Set(fiados.map(x => x.id)), debe = cfg.cuentaCreditos || "";
  const cuenta = (k) => cfg[k] || cfg[CUENTAS_NUEVAS.find(c => c.cuenta === k)?.sinCuenta] || "", banco = cfg.contraPagos || cfg.contraEgresos || "";
  // El centro de costos es el cultivo con el MISMO nombre y el mismo orden que los ciclos (ciclosDelRancho.js): lo que dice el propio
  // registro; si no, el ciclo que tenía la parcela ESE DÍA —con dos, el importe se parte entre los dos, en centavos—; si no, el anotado en la
  // parcela. Antes ganaba la etiqueta de la parcela: el jitomate de una que ya descansa salía en el centro «En descanso» (24 dic).
  const porCultivo = (r, monto) => {
    const dicho = nombreDelCultivo(r.cultivo); if (dicho) return [{ cultivo: dicho, monto }];
    const p = parcelas.find(x => x.id === r.parcelaId), partes = r.parcelaId ? partesDe({ parcelaId: r.parcelaId, fecha: r.fecha, siembraId: r.siembraId }, siembras) : [];
    if (partes.length <= 1) return [{ cultivo: nombreDelCultivo(partes[0]?.siembra.cultivoNombre || p?.cultivo), monto }];
    const montos = repartirDinero(monto, partes.map(x => x.parte));
    return partes.map((x, i) => ({ cultivo: nombreDelCultivo(x.siembra.cultivoNombre), monto: montos[i] }));
  };
  const pon = (m) => { if (Number(m.monto) > 0) salen.push({ cultivo: "", referencia: "", ...m }); }, noVa = (que, monto) => { const x = fuera.get(que) || { que, monto: 0, n: 0 }; x.monto = sumarDinero(x.monto, monto); x.n++; fuera.set(que, x); };

  // Lo aplicado con producto del almacén no es otro gasto pagado: su compra ya va. Lo comprado para el almacén, a su cuenta.
  for (const e of delRancho(gastado)) { if (!enRango(e.fecha)) continue;
    // La semilla que se apartó de la cosecha pasa del costo al almacén, al revés de un insumo que se usa; y igual que él, sólo si el almacén tiene su cuenta.
    if (e._de === "semilla") { if (cfg.cuentaCompras) for (const x of porCultivo(e, -e.monto)) pon({ fecha: e.fecha, tipo: "consumo", concepto: e.concepto, monto: x.monto, cuenta: cfg.cuentaCompras, contracuenta: cfg.cuentaEgresos || "", cultivo: x.cultivo }); continue; }
    const compra = claseDeInsumo(e) === "inventario", consumo = esConsumoDeAlmacen(e);
    // El IVA que se recupera va a su cuenta; si no la tiene, se queda con su gasto: del banco (o de lo que se debe) sale siempre el total.
    const contracuenta = consumo ? cuenta("cuentaCompras") : (esFiado.has(e.id) && debe) || cfg.contraEgresos || "", tipo = compra ? "compra" : "egreso", referencia = e.proveedor || "", aparte = e._iva > 0 && cfg.cuentaIva ? e._iva : 0;
    for (const x of porCultivo(e, sumarDinero(e.monto, e._iva || 0, -aparte))) pon({ fecha: e.fecha, tipo, concepto: e.concepto || "Egreso", monto: x.monto, cuenta: compra ? cuenta("cuentaCompras") : cfg.cuentaEgresos || "", contracuenta, cultivo: x.cultivo, referencia });
    if (aparte) pon({ fecha: e.fecha, tipo, concepto: `IVA de ${e.concepto || "un gasto"}`, monto: aparte, cuenta: cfg.cuentaIva, contracuenta, referencia }); }
  for (const g of delRancho(vendido)) { if (!enRango(g.fecha)) continue; if (g._de === "bodega") { noVa("lo que tomó la bodega del rancho", g.monto); continue; }
    // Lo que se le entregó a quien ya había adelantado (o se pagó en especie) es venta y no es dinero que entró: le baja a lo que se debe.
    const contraDeuda = COBROS_SIN_DINERO.includes(g.metodo); if (contraDeuda && !debe) { noVa("ventas que se fueron a pagar una deuda (no entró dinero)", g.monto); continue; }
    for (const x of porCultivo(g, g.monto)) pon({ fecha: g.fecha, tipo: "ingreso", concepto: g.concepto || "Ingreso", monto: x.monto, cuenta: cfg.cuentaIngresos || "", contracuenta: contraDeuda ? debe : cfg.contraIngresos || "", cultivo: x.cultivo, referencia: g.cliente || "" }); }
  // El IVA que regresó el SAT, si nunca fue costo, no es una venta: baja lo que se llevaba por recuperar.
  for (const g of delRancho(regresaron)) { if (!enRango(g.fecha)) continue; if (!cfg.cuentaIva) { noVa("devoluciones de IVA", g.monto); continue; }
    pon({ fecha: g.fecha, tipo: "ingreso", concepto: g.concepto || "Devolución de IVA", monto: Number(g.monto) || 0, cuenta: cfg.cuentaIva, contracuenta: cfg.contraIngresos || "", referencia: g.cliente || "" }); }
  for (const a of actividades) { const mo = Number(a.costoMO) || 0; if (!enRango(a.fecha) || mo <= 0) continue;
    for (const x of a.esBodega ? [{ cultivo: nombreDelCultivo(a.cultivoBodega), monto: mo }] : porCultivo(a, mo)) pon({ fecha: a.fecha, tipo: "costoMO", concepto: `Mano de obra: ${a.tipo || "actividad"}`, monto: x.monto, cuenta: cfg.cuentaManoObra || "", contracuenta: cfg.contraManoObra || "", cultivo: x.cultivo }); }
  // Con una cuenta de inventario propia, lo que se usa del almacén sale de ella y entra al gasto el día que se usó.
  if (cfg.cuentaCompras) for (const c of actividades) { const ins = Number(c.costoInsumos) || 0; if (!enRango(c.fecha) || ins <= 0) continue;
    for (const x of porCultivo(c, ins)) pon({ fecha: c.fecha, tipo: "consumo", concepto: `Insumos usados: ${c.tipo || "actividad"}`, monto: x.monto, cuenta: cfg.cuentaEgresos || "", contracuenta: cfg.cuentaCompras, cultivo: x.cultivo }); }
  // Del dinero que cambió de mano, lo que arriba no va: pagos, préstamos y compras. (Gastos y ventas ya van arriba.)
  // De la nómina, lo que NO trae su costo arriba (las prestaciones y los finiquitos; los bonos y lo de los socios) no se paga contra sueldos por
  // pagar: ahí nadie lo abonó y esa cuenta quedaba en negativo (24 dic). El aguinaldo que viene como un renglón de la raya sí lo trae.
  const conCosto = new Set(actividades.filter(a => a.tipo === "Aguinaldo" && a._deRaya).map(a => `raya-pago:${a._deRaya.documento}:${a._deRaya.hoja}:${a._deRaya.renglon}`));
  const cargoDe = (m) => (m.clase === "pagos_prestaciones" || m.clase === "pagos_bajas" ? (conCosto.has(m.ref?.raya) ? "cuentaPagos" : "cuentaPrestaciones") : m.clase === "pagos_bonos" || m.clase === "pagos_socios" ? "cuentaManoObra" : "cuentaPagos");
  const juntos = new Map();
  for (const m of dinero) {
    if (!enRango(m.fecha)) continue;
    if (m.clase === "compras" || (m.clase === "almacen" && m.ref?.sec === "entradas_inv")) { for (const x of porCultivo(m, m.monto)) pon({ fecha: m.fecha, tipo: "compra", concepto: m.concepto, monto: x.monto, cuenta: cuenta("cuentaCompras"), contracuenta: cfg.contraEgresos || "", cultivo: x.cultivo, referencia: m.quien || "" }); continue; }
    if (m.grupo === "creditos" && !debe) { noVa("créditos y sus abonos", m.monto); continue; }
    if (m.grupo === "creditos") { const entra = m.lado === "entra"; pon({ fecha: m.fecha, tipo: "credito", concepto: m.concepto, monto: m.monto, cuenta: entra ? banco : debe, contracuenta: entra ? debe : banco, referencia: m.quien || "" }); continue; }
    if (m.clase === "caja_raya_entro") { noVa("dinero que entró a la caja de la raya sin decir de qué", m.monto); continue; }
    if (m.grupo !== "nomina" && m.grupo !== "prestamos") continue;
    const tipo = m.grupo === "nomina" ? "pago" : "prestamo", alReves = tipo === "prestamo" && m.lado === "entra";
    const cargo = tipo === "pago" ? cargoDe(m) : "", k = m.junta ? `${m.junta}|${m.lado}|${cargo}` : m.id, y = juntos.get(k) || { fecha: m.fecha, tipo, cargo, alReves, concepto: m.concepto, monto: 0, personas: 0, quien: m.quien || "" };
    y.monto = sumarDinero(y.monto, m.monto); y.personas++; juntos.set(k, y);
  }
  for (const y of juntos.values()) { const c = y.tipo === "pago" ? cuenta(y.cargo) : cfg.cuentaPrestamos || "";
    pon({ fecha: y.fecha, tipo: y.tipo, concepto: y.personas > 1 ? `${y.concepto} (${y.personas} personas)` : y.concepto, monto: y.monto, cuenta: y.alReves ? banco : c, contracuenta: y.alReves ? c : banco, referencia: y.personas > 1 ? "" : y.quien }); }
  const por = {}; for (const m of salen) { const x = (por[m.tipo] ||= { n: 0, monto: 0 }); x.n++; x.monto = sumarDinero(x.monto, m.monto); }
  return { movimientos: salen.sort((a, b) => a.fecha.localeCompare(b.fecha)), por, fuera: [...fuera.values()] };
}
export const NOMBRE_DE_POLIZA = { ingreso: "ventas e ingresos", egreso: "gastos", compra: "compras", consumo: "insumos usados del almacén y semilla apartada", costoMO: "mano de obra", pago: "pagos al personal", prestamo: "préstamos al personal y sus abonos", credito: "créditos y sus abonos" };

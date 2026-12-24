// ════════════════════════════════════════════════════════════════════════════════════════════════════════════
//  LO QUE SE PUEDE METER DE UN PAQUETE (src/paquete.js; Luis, 24 dic: «ponerle algo en la aplicación para que yo pueda
//  meterle lo que tú me des»). La lista es CERRADA: lo que no está aquí no se puede meter, y la app lo dice.
//
//  Cada operación usa la función que su pantalla YA usa (una deuda se arma igual aquí que en Deudas): no hay otra manera de
//  guardar nada. `hacer(c, x)` no escribe: contesta
//    dice       en palabras, lo que va a quedar (se enseña ANTES de aprobar)
//    ops        lo que se guarda, en orden: { tipo: "add" | "upd", sec, item }
//    ya         ya está metido (o la app ya lo tiene igual)
//    parecida   alguien ya capturó algo así: no entra solo, Luis dice si es otro
//    mismo      { dice, ops }: qué se hace si dice que es el mismo (se liga con lo que ya estaba y no cuenta dos veces)
//    no         por qué no se puede
//    avisos     lo que conviene saber y no lo impide
//  `c` son sus datos ya leídos (montos y fechas de verdad); `x`, el contexto que arma `revisarPaquete`.
// ════════════════════════════════════════════════════════════════════════════════════════════════════════════
import { fmt, fechaCorta, sumarDinero, vivos, estaCancelado, marcarCancelado, saldoCredito, revisarMaquina, nombreDelProveedor, diasEntre } from "./calculos.js";
import { CATEGORIAS_DE_INGRESO, CATEGORIAS_DE_EGRESO } from "./categoriasDeDinero.js";
import { deudaNueva, gastoFiado, abonarDeuda, entregasPorBajar, bajarDeLasDeudas, cambiosConEl, gastoDeEsaDeuda, deudaDeEseGasto, recibioDinero, conSuNombre, PARA_QUE_FUE } from "./deudas.js";
import { dondeSeCancela } from "./suOtraMitad.js";
import { ventasPorBascula, quizaYaContado } from "./dineroMovido.js";
import { salidasDe } from "./salidas.js";
import { posibleDuplicado } from "./compras.js";
import { DESTINOS_DE_INSUMO } from "./resultado.js";
import { decirQueEntro, loDichoDeLaCaja, QUE_ENTRO, T_CAJA_RAYA_DICHA } from "./cajaRaya.js";
import { llaveDeNombre, personasDeRayaLigadas, ligarPersonaDeRaya, altaDeQuienYaNoTrabaja, T_PERSONA_RAYA } from "./costoRaya.js";
import { semanasPorNombre, nombresEncimados } from "./quienEsEnLaRaya.js";
import { decirTrabajoDeRaya, trabajosDichos, porDecirTrabajo, T_TRABAJO_RAYA } from "./trabajoDeRaya.js";
import { catalogoEn } from "./actividades.js";
import { saldoInicialDePrestamo, T_SALDO_INICIAL } from "./prestamos.js";
import { siembraNueva, siembrasEn } from "./ciclos.js";
import { TIPOS_DE_MAQUINA, EMOJI_DE_MAQUINA } from "./equipos.js";
import { AJUSTES, TIPO_AJUSTE, ajusteVigente, cambiarAjuste } from "./cuadrillas.js";
import { cancelarEvento, estaVigente } from "./eventos.js";
import { nombreDeHecho } from "./nombresDeHechos.js";

const llano = (t) => String(t ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
const igual = (a, b) => Math.abs((Number(a) || 0) - (Number(b) || 0)) < 0.005;
const cerca = (a, b, dias) => !!a && !!b && Math.abs(diasEntre(a, b)) <= dias;
// Las clases de dato. `si` = obligatorio. En `uno`, lo que se escribe → el valor de adentro.
const texto = (si) => ({ t: "texto", si: !!si }), dinero = (si) => ({ t: "dinero", si: !!si }), numero = (si) => ({ t: "numero", si: !!si }), fecha = (si) => ({ t: "fecha", si: !!si });
const uno = (opciones, si) => ({ t: "uno", si: !!si, opciones: Array.isArray(opciones) ? Object.fromEntries(opciones.map(o => [o, o])) : opciones });
// Una categoría se puede escribir por su nombre corto («transporte»), por el de adentro o como sale en la pantalla.
const deLista = (lista) => Object.fromEntries(lista.flatMap(([v, l]) => [[v, v], [llano(v.replace(/_/g, " ")), v], [llano(l), v], [llano(l.split(/[(/]/)[0]), v]]));
const COMO_PAGO = { efectivo: "efectivo", transferencia: "transferencia", cheque: "cheque" };
// El folio fiscal de una factura: con él, la misma no entra dos veces aunque se suba en XML o se escriba con otro nombre.
const folioFiscal = (v) => { const t = String(v || "").trim().toUpperCase(); return /^[0-9A-F]{8}-([0-9A-F]{4}-){3}[0-9A-F]{12}$/.test(t) ? t : ""; }, NO_ES_FOLIO = (v) => `"${v}" no es un folio fiscal (el de 36 letras y números de la factura).`;

// La raya del año son miles de renglones y un paquete puede traer veinte nombres: se recorre una vez por lista, no una por nombre.
const HECHO = new WeakMap(), SIN = [];
const unaVez = (lista, clave, hacer) => { if (!HECHO.has(lista)) HECHO.set(lista, {}); return (HECHO.get(lista)[clave] ??= hacer(lista)); };
const renglonesPorNombre = (l) => { const m = new Map(); for (const a of l) if (a._deRaya) { const k = llaveDeNombre(a.trabajadorNombre); if (!m.has(k)) m.set(k, []); m.get(k).push(a); } return m; };

// Lo que alguien ya había capturado parecido, en palabras.
// Lo que dieron en cosas, ¿cómo cuenta? De eso depende si los costos lo ven: se dice siempre, y sin saberlo no entra.
const comoCuenta = (para, maquina, parcela, cultivo) => ({ produccion: `cuenta como costo de ${parcela?.nombre || cultivo?.nombre || "producción"}`, almacen: "entró al almacén y cuenta cuando se use", maquina: `va en la cuenta de ${maquina?.nombre || "esa máquina"}`, general: "cuenta como gasto general" })[para];
const UN = { "gasto capturado": "un gasto capturado", "compra del personal": "una compra del personal", "entrada del almacén": "una entrada del almacén", "salida de caja chica": "una salida de caja chica" };
const comoEse = (d) => `Ya hay ${UN[d.donde] || d.donde} por esa cantidad${d.fecha ? ` el ${fechaCorta(d.fecha)}` : ""}${d.que ? `: ${d.que}` : ""}.`, comoEsa = (y, quien) => `En Deudas ya hay ${fmt(y.monto)} con ${quien}: ${y.concepto}, del ${fechaCorta(y.fecha)}.`, NO_HA_LLEGADO = "Ese día todavía no ha llegado.";
// ¿Es la misma persona? Con el nombre de su ficha o con el que se capturó (se lo pudieron completar después).
const mismos = (w) => { const q = conSuNombre(w.creditos || [], w.proveedores || []); return (a, b) => !!q(a) && q(a) === q(b); };
// Lo que se compró fiado va en UN renglón (la deuda, que deja su gasto; o el gasto fiado, que deja su deuda). Si el paquete trae los dos, se avisa.
const dosVeces = (x, monto, fecha, esLaOtra) => { const e = vivos(x.w.egresos || []).find(y => x.esDeEste(y.id) && igual(y.monto, monto) && cerca(y.fecha, fecha, 3) && esLaOtra(y)); return e ? [`Ojo: en este mismo paquete, el renglón ${e.dePaquete?.renglon} ya trae ${fmt(monto)} de "${e.concepto}". Si es lo mismo, costaría dos veces.`] : []; };
// Lo que se contradice no se guarda a medias: un gasto general no lleva parcela, lo del almacén se carga cuando se use, y lo de una
// máquina va en la cuenta de la máquina. `va`: qué dato sí lleva cada clase.
const LLEVA = { produccion: ["parcela", "cultivo"], almacen: [], inventario: [], maquina: ["maquina"], general: [], otro: [] };
const seContradice = (clase, c) => { const sobra = LLEVA[clase] && ["parcela", "maquina", "cultivo"].find(k => c[k] && !LLEVA[clase].includes(k)); return sobra ? `Dice que fue para "${clase}" y también trae ${sobra === "parcela" ? "una parcela" : sobra === "maquina" ? "una máquina" : "un cultivo"}: falta decir cuál de las dos cosas es.` : ""; };

export const OPERACIONES_DE_PAQUETE = {
  "deuda": {
    nombre: "Deuda", campos: { de: texto(1), dio: uno(["dinero", "cosas"], 1), concepto: texto(1), monto: dinero(1), fecha: fecha(1), se_paga: uno(["dinero", "cosecha"]), cosecha: texto(), vence: fecha(), condiciones: texto(), para: uno(Object.keys(PARA_QUE_FUE).filter(k => k !== "capturado")), parcela: texto(), maquina: texto(), cultivo: texto() },
    hacer(c, x) {
      const parcela = x.parcela(c.parcela), maquina = x.maquina(c.maquina), cultivo = x.cultivo(c.cultivo), no = parcela.no || maquina.no || cultivo.no; if (no) return { no };
      if (c.dio === "dinero" && ["para", "parcela", "maquina", "cultivo"].some(k => c[k])) return { no: "Dice que dio dinero y también para qué fue: eso sólo va en lo que dio en cosas." };
      const para = c.para || (maquina.x ? "maquina" : parcela.x ? "produccion" : ""), choca = seContradice(para, c); if (choca) return { no: choca }; if (para === "maquina" && !maquina.x) return { no: "Falta decir para qué máquina fue." }; if (c.dio === "cosas" && !para) return { no: `Falta decir para qué fue lo que dio (para: ${Object.keys(PARA_QUE_FUE).filter(k => k !== "capturado").join(", ")}): sin eso no contaría en los costos.` };
      const dice = `Se le deben ${fmt(c.monto)} a ${c.de}: ${c.concepto}, del ${fechaCorta(c.fecha)}. ${c.dio === "dinero" ? "Dio dinero: cuenta como entrado ese día." : `Dio cosas: no es dinero que entró; ${comoCuenta(para, maquina.x, parcela.x, cultivo.x)}.`}${c.se_paga === "cosecha" ? " Se le paga con cosecha." : ""}${c.vence ? ` Vence el ${fechaCorta(c.vence)}.` : ""}`;
      const { id, ya } = x.propio("creditos", "cr"); if (ya) return { dice, ya: true };
      const arma = (mas) => deudaNueva({ id, concepto: c.concepto, proveedor: c.de, monto: c.monto, fecha: c.fecha, recibido: c.dio, formaPago: c.se_paga || "dinero", cosechaComprometida: c.cosecha || "", vencimiento: c.vence || "", condiciones: c.condiciones || (c.se_paga === "cosecha" ? "Se le paga con cosecha" : ""), paraQue: para, gastoParcelaId: parcela.x?.id || "", vehiculoId: maquina.x?.id || "", cultivo: cultivo.x?.nombre || "", extra: x.marca, ...mas }, { proveedores: x.w.proveedores || [], creditos: x.w.creditos || [], egresos: x.w.egresos || [], quien: x.quien, hoy: x.hoy, nuevoId: (p) => x.deNombre("proveedores", p, c.de) }), r = arma(), mismo = mismos(x.w);
      if (!r.ok) return { no: r.dice };
      const otra = vivos(x.w.creditos || []).find(y => mismo(nombreDelProveedor(y, x.w.proveedores), c.de) && igual(y.monto, c.monto) && cerca(y.fecha, c.fecha, 3) && !x.esDeEste(y.id)); if (otra) return { dice, ops: r.ops, parecida: comoEsa(otra, c.de) };
      // La otra mitad: lo que dio en cosas pudo haberse capturado ya como un gasto pagado, y lo que dio en dinero, como un ingreso.
      const suGasto = c.dio === "cosas" ? gastoDeEsaDeuda({ monto: c.monto, fecha: c.fecha, proveedor: c.de }, (x.w.egresos || []).filter(e => !x.esDeEste(e.id)), x.w.creditos || []) : null, ligada = suGasto ? arma({ paraQue: "capturado", egresoId: suGasto.id }) : null;
      if (suGasto) return { dice, ops: r.ops, parecida: comoEse({ donde: "un gasto", fecha: suGasto.fecha, que: suGasto.concepto }), ...(ligada.ok ? { mismo: { dice: "Es el mismo: a ese gasto se le pone su deuda, y deja de contar como dinero que ya salió", ops: ligada.ops } } : {}) };
      const avisos = c.dio === "cosas" ? dosVeces(x, c.monto, c.fecha, (y) => !y.creditoId) : [], suIngreso = c.dio === "dinero" ? vivos(x.w.ingresos || []).find(y => !x.esDeEste(y.id) && !y.salidaId && igual(y.monto, c.monto) && cerca(y.fecha, c.fecha, 3)) : null;
      return { dice, ops: r.ops, avisos, parecida: suIngreso ? `${comoEse({ donde: "un ingreso", fecha: suIngreso.fecha, que: suIngreso.concepto })} Si es ese mismo dinero, no fue una venta: cancela ese ingreso y luego mete éste.` : "" };
    },
  },
  "entregado": {
    nombre: "Bajarle lo entregado", campos: { a: texto(1), monto: dinero() },
    hacer(c, x) {
      const mismo = mismos(x.w), e = entregasPorBajar({ ventas: ventasPorBascula(salidasDe(x.w.eventos || []), x.w.ingresos || []), creditos: x.w.creditos || [], proveedores: x.w.proveedores || [] }).find(y => mismo(y.cliente, c.a) && y.salidas.length);
      if (!e) return vivos(x.w.creditos || []).some(y => mismo(nombreDelProveedor(y, x.w.proveedores), c.a) && vivos(y.abonos || []).some(a => a.salidaId)) ? { dice: `A ${c.a} ya se le bajó de su deuda todo lo que se le ha entregado.`, ya: true } : { no: `No hay entregas por báscula a ${c.a} que falte bajarle.` };
      if (!e.creditos.length) return { no: `${c.a} no tiene ninguna deuda capturada a la que bajárselo.` };
      if (c.monto && !igual(c.monto, e.total)) return { no: `A ${c.a} hay ${fmt(e.total)} por bajarle y el paquete dice ${fmt(c.monto)}: algo cambió desde que lo armé.` };
      const queda = sumarDinero(e.saldo, -e.total);
      return { dice: `A ${c.a} se le bajan ${fmt(e.total)} de ${e.cultivos.join(" y ").toLowerCase() || "cosecha"} que ya se le entregó (${e.salidas.length} ${e.salidas.length === 1 ? "salida" : "salidas"}). ${queda >= 0 ? `Se le quedan debiendo ${fmt(queda)}.` : `Se le habrán entregado ${fmt(-queda)} de más: falta cobrárselo.`}`, ops: bajarDeLasDeudas(e, { quien: x.quien }).map(item => ({ tipo: "upd", sec: "creditos", item })) };
    },
  },
  "abono": {
    nombre: "Abono a una deuda", campos: { a: texto(1), monto: dinero(1), fecha: fecha(1), de: texto(), factura: texto(), nota: texto() },
    hacer(c, x) {
      const f = folioFiscal(c.factura); if (c.factura && !f) return { no: NO_ES_FOLIO(c.factura) }; const deEsa = new Set(f ? (x.w.egresos || []).filter(e => folioFiscal(e.uuid) === f).map(e => e.id) : []);
      const mismo = mismos(x.w), deEl = (x.w.creditos || []).filter(y => mismo(nombreDelProveedor(y, x.w.proveedores), c.a)), id = `ab-${x.huella}`, esEste = (a) => a.id === id || String(a.id || "").startsWith(`${id}-v`);
      const dice = `Se le abonaron ${fmt(c.monto)} a ${c.a} el ${fechaCorta(c.fecha)}. Es dinero que salió ese día.`; if (vivos(deEl).some(y => vivos(y.abonos || []).some(esEste))) return { dice, ya: true }; if (c.fecha > x.hoy) return { no: NO_HA_LLEGADO };
      const antes = deEl.flatMap(y => y.abonos || []).filter(esEste); if (antes.length) x.yaSeTacho(antes[antes.length - 1]);
      const suyas = vivos(deEl).filter(y => (!c.de || llano(y.concepto) === llano(c.de)) && (!f || deEsa.has(y.egresoId))), d = suyas.filter(y => saldoCredito(y).saldo > 0).sort((p, q) => String(p.fecha).localeCompare(String(q.fecha)))[0];
      // ¿Ya estaba anotado? Pudo haber liquidado su deuda, y éste se iría a la que sigue: se busca en todas las suyas.
      const repe = vivos(deEl).flatMap(y => vivos(y.abonos || []).filter(a => !a.salidaId && !x.esDeEste(a.id) && igual(a.monto, c.monto) && cerca(a.fecha, c.fecha, 3)).map(a => ({ a, y })))[0], yaEsta = repe ? `Ya hay un abono de ${fmt(repe.a.monto)} del ${fechaCorta(repe.a.fecha)} a "${repe.y.concepto}".` : "";
      if (!d) return { no: `${yaEsta ? `${yaEsta} Y ` : ""}${c.a} no tiene ninguna deuda${c.de ? ` que diga "${c.de}"` : ""}${f ? " de esa factura" : ""} por pagar.` };
      const { saldo } = saldoCredito(d); if (c.monto > saldo + 0.004) return { no: `${yaEsta ? `${yaEsta} ` : ""}De "${d.concepto}" se le deben ${fmt(saldo)} a ${c.a} y el abono es de ${fmt(c.monto)}.` };
      const v = deEl.flatMap(y => y.abonos || []).filter(esEste).length, r = abonarDeuda(d, { id: v ? `${id}-v${v + 1}` : id, monto: c.monto, fecha: c.fecha, nota: c.nota, quien: x.quien, extra: x.marca }); if (!r.ok) return { no: r.dice };
      // O pudo haberse capturado como un gasto o una salida de la caja chica. (Lo que se compró fiado no: ese dinero no ha salido.)
      const pagado = yaEsta ? null : posibleDuplicado({ fecha: c.fecha, monto: c.monto }, { ...x.w, egresos: (x.w.egresos || []).filter(e => !e.creditoId) }).find(y => !x.esDeEste(y.id));
      return { dice: `${dice} Deuda: ${d.concepto}; quedan ${fmt(sumarDinero(saldo, -c.monto))}.`, ops: [{ tipo: "upd", sec: "creditos", item: r.credito }], parecida: yaEsta || (pagado ? `${comoEse(pagado)} Si es este mismo pago, saldría dos veces.` : "") };
    },
  },
  "gasto": {
    nombre: "Gasto", campos: { concepto: texto(1), monto: dinero(1), fecha: fecha(1), categoria: uno(deLista(CATEGORIAS_DE_EGRESO), 1), proveedor: texto(), pago: uno({ ...COMO_PAGO, fiado: "credito" }), vence: fecha(), parcela: texto(), maquina: texto(), cultivo: texto(), destino: uno(Object.keys(DESTINOS_DE_INSUMO)), factura: texto() },
    hacer(c, x) {
      const parcela = x.parcela(c.parcela), maquina = x.maquina(c.maquina), cultivo = x.cultivo(c.cultivo), no = parcela.no || maquina.no || cultivo.no; if (no) return { no };
      if (parcela.x && maquina.x) return { no: "Un gasto va a una parcela o a una máquina, no a las dos." }; if (maquina.x && cultivo.x) return { no: "Un gasto va a un cultivo o a una máquina, no a los dos." }; const uuid = folioFiscal(c.factura); if (c.factura && !uuid) return { no: NO_ES_FOLIO(c.factura) };
      if (c.destino && c.categoria !== "insumos") return { no: `"destino" sólo va en un gasto de insumos, y éste es de ${CATEGORIAS_DE_EGRESO.find(([v]) => v === c.categoria)?.[1] || c.categoria}.` }; const choca = seContradice(c.destino, c); if (choca) return { no: choca };
      const fiado = c.pago === "credito", para = maquina.x ? ` para ${maquina.x.nombre}` : parcela.x ? ` para ${parcela.x.nombre}` : ""; if (c.vence && !fiado) return { no: `Dice cuándo vence y no que se quedó a deber: si se compró fiado, falta "pago: fiado".` };
      const dice = `Gasto de ${fmt(c.monto)}: ${c.concepto}${para}, del ${fechaCorta(c.fecha)}${c.proveedor ? `, con ${c.proveedor}` : ""}.${fiado ? ` No salió dinero: se queda a deber${c.vence ? ` y vence el ${fechaCorta(c.vence)}` : ""}.` : ""}`;
      const { id, ya } = x.propio("egresos", "eg"); if (ya) return { dice, ya: true }; if (c.fecha > x.hoy) return { no: NO_HA_LLEGADO };
      const crId = `cr-${id}`, deEsa = uuid ? vivos(x.w.egresos || []).find(e => folioFiscal(e.uuid) === uuid) : null;
      if (deEsa) {
        if (!igual(deEsa.monto, c.monto)) return { no: `Esa factura ya está capturada: es de ${fmt(deEsa.monto)} y el paquete dice ${fmt(c.monto)}.` };
        if (!fiado || deEsa.creditoId) return { dice: `${dice} Esa factura ya estaba capturada.`, ya: true };
        const r = deudaNueva({ id: crId, concepto: c.concepto, proveedor: c.proveedor, monto: c.monto, fecha: c.fecha, recibido: "cosas", formaPago: "dinero", vencimiento: c.vence || "", paraQue: "capturado", egresoId: deEsa.id, extra: x.marca }, { proveedores: x.w.proveedores || [], creditos: x.w.creditos || [], egresos: x.w.egresos || [], quien: x.quien, hoy: x.hoy, nuevoId: (p) => x.deNombre("proveedores", p, c.proveedor) });
        return r.ok ? { dice: `${dice} Esa factura ya estaba capturada como pagada: se le pone su deuda, y deja de contar como dinero que ya salió.`, ops: r.ops } : { no: r.dice };
      }
      const egreso = { id, fecha: c.fecha, concepto: c.concepto, categoria: c.categoria, monto: c.monto, proveedor: c.proveedor || "", metodo: c.pago || "", parcelaId: parcela.x?.id || null, vehiculoId: maquina.x?.id || null, ...(c.categoria === "insumos" && c.destino ? { destinoInsumo: c.destino } : {}), ...(cultivo.x ? { cultivo: cultivo.x.nombre } : {}), ...(uuid ? { uuid, tieneComprobanteFiscal: true } : {}), registradoPor: x.autor, ...x.marca };
      const avisos = c.categoria === "insumos" && !c.destino && !parcela.x && !maquina.x && !cultivo.x ? ["No dice a dónde fue: queda por clasificar y no cuenta en los costos hasta que se diga."] : []; if (!fiado) avisos.push(...dosVeces(x, c.monto, c.fecha, (y) => y.creditoId));
      const repe = posibleDuplicado({ id, fecha: c.fecha, monto: c.monto }, x.w).filter(d => !x.esDeEste(d.id)), parecida = repe.length ? comoEse(repe[0]) : "";
      if (!fiado) return { dice, ops: [{ tipo: "add", sec: "egresos", item: egreso }], parecida, avisos };
      const arma = (mas) => gastoFiado(egreso, { proveedores: x.w.proveedores || [], creditos: x.w.creditos || [], quien: x.quien, hoy: x.hoy, vencimiento: c.vence || "", extra: x.marca, nuevoId: (p) => (p === "cr" ? crId : x.deNombre("proveedores", p, c.proveedor)), ...mas }), r = arma(); if (!r.ok) return { no: r.dice };
      const suDeuda = parecida ? null : deudaDeEseGasto({ proveedor: c.proveedor, monto: c.monto, fecha: c.fecha }, (x.w.creditos || []).filter(y => !x.esDeEste(y.id)), x.w.proveedores || []), ligado = suDeuda ? arma({ deudaYaCapturada: suDeuda }) : null;
      return { dice, ops: r.ops, parecida: suDeuda ? comoEsa(suDeuda, c.proveedor) : parecida, avisos, ...(ligado?.ok ? { mismo: { dice: "Es la misma deuda: el gasto se liga a ella y no se debe dos veces", ops: ligado.ops } } : {}) };
    },
  },
  "ingreso": {
    nombre: "Ingreso", campos: { concepto: texto(1), monto: dinero(1), fecha: fecha(1), categoria: uno(deLista(CATEGORIAS_DE_INGRESO), 1), cliente: texto(), pago: uno(COMO_PAGO), parcela: texto(), cultivo: texto(), cantidad: numero(), unidad: texto() },
    hacer(c, x) {
      const parcela = x.parcela(c.parcela), cultivo = x.cultivo(c.cultivo), no = parcela.no || cultivo.no; if (no) return { no };
      const dice = `Entraron ${fmt(c.monto)}: ${c.concepto}, el ${fechaCorta(c.fecha)}${c.cliente ? `, de ${c.cliente}` : ""}.`, { id, ya } = x.propio("ingresos", "ing"); if (ya) return { dice, ya: true }; if (c.fecha > x.hoy) return { no: NO_HA_LLEGADO };
      // Sin cultivo dicho se queda sin decir: de cuál era lo contesta el ciclo que la parcela tenía ese día, no el de hoy.
      const g = { id, fecha: c.fecha, concepto: c.concepto, categoria: c.categoria, parcelaId: parcela.x?.id || "", cultivo: cultivo.x?.nombre || "", monto: c.monto, montoBruto: c.monto, costoVenta: 0, conceptoCostoVenta: "", cantidad: c.cantidad || 0, unidad: c.unidad || "", cliente: c.cliente || "", metodo: c.pago || "", cosechaCantidad: c.categoria === "venta_cosecha" && parcela.x ? c.cantidad || 0 : 0, registradoPor: x.autor, ...x.marca }, ops = [{ tipo: "add", sec: "ingresos", item: g }];
      const otro = vivos(x.w.ingresos || []).find(y => !x.esDeEste(y.id) && igual(y.monto, c.monto) && cerca(y.fecha, c.fecha, 3)); if (otro) return { dice, ops, parecida: comoEse({ donde: "un ingreso", fecha: otro.fecha, que: otro.concepto }) };
      // Lo que ese cliente se llevó por báscula ya contó como venta el día que salió: si esto es un pago de eso, es dinero que entra y no otra venta.
      const mismo = mismos(x.w), salidas = salidasDe(x.w.eventos || []), porCobrar = c.categoria === "venta_cosecha" ? ventasPorBascula(salidas, x.w.ingresos || []).filter(v => v.falta > 0 && mismo(v.salida.cliente, c.cliente)).sort((p, q) => String(p.salida.fecha).localeCompare(String(q.salida.fecha))) : [], falta = sumarDinero(porCobrar.map(v => v.falta));
      if (porCobrar.length) {
        const cobros = []; let queda = c.monto; for (const v of porCobrar) { if (queda < 0.005) break; const m = Math.min(queda, v.falta), s = v.salida; queda = sumarDinero(queda, -m); cobros.push({ tipo: "add", sec: "ingresos", item: { ...g, id: cobros.length ? id.replace(/^ing-/, `ing${cobros.length + 1}-`) : id, monto: m, montoBruto: m, cantidad: 0, cosechaCantidad: 0, unidad: "kg", parcelaId: s.parcelaId || "", cultivo: s.cultivo || "", salidaId: s.id } }); }
        return { dice, ops, parecida: `De lo que se llevó ${c.cliente} por báscula hay ${fmt(falta)} por cobrar, y eso ya contó como venta el día que salió.`, otro: "Es otra venta: que entre", ...(queda < 0.005 ? { mismo: { dice: "Es un pago de eso: entra el dinero y no cuenta otra venta", ops: cobros } } : {}) };
      }
      const doble = quizaYaContado(g, { salidas, bodega: x.w.conLaBodega, ingresos: x.w.ingresos || [] })[0], prestado = vivos(x.w.creditos || []).find(y => !x.esDeEste(y.id) && recibioDinero(y) && igual(y.monto, c.monto) && cerca(y.fecha, c.fecha, 3));
      return { dice, ops, parecida: doble ? `Es la misma cantidad que ${doble.dice}: puede ser el mismo dinero.` : prestado ? `${comoEsa(prestado, nombreDelProveedor(prestado, x.w.proveedores) || "alguien")} Si es ese mismo dinero, ya está contado y no es una venta.` : "" };
    },
  },
  "caja de la raya": {
    nombre: "Dinero de la caja de la raya", campos: { dice: texto(1), monto: dinero(1), fecha: fecha(1), fue: uno(Object.keys(QUE_ENTRO), 1), cultivo: texto() },
    hacer(c, x) {
      const cultivo = x.cultivo(c.cultivo); if (cultivo.no) return { no: cultivo.no };
      const caja = x.w.cajaRaya || {}, dichas = loDichoDeLaCaja(x.w.eventos || []), es = (y) => llano(y.concepto ?? y.escrito) === llano(c.dice) && igual(y.monto, c.monto);
      const r = [...(caja.otras || []), ...(caja.porDecir || []), ...(caja.yaDichas || [])].find(y => es(y) && !y.sinLado && y.fecha === c.fecha), dicha = r ? dichas.get(r.llave) : [...dichas.values()].find(es);
      const fue = c.fue === "venta" ? `fue una venta${cultivo.x ? ` de ${cultivo.x.nombre}` : ""}` : c.fue === "fondo" ? "era dinero del rancho o de la familia, no un ingreso" : "era de un préstamo, no un ingreso";
      const dice = `"${r?.concepto || c.dice}" por ${fmt(c.monto)}, de la raya del ${fechaCorta(c.fecha)}: ${fue}.`; if (dicha && dicha.que === c.fue && llano(dicha.cultivo) === llano(cultivo.x?.nombre)) return { dice, ya: true };
      if (!r) return { no: `En las rayas no hay un renglón que diga "${c.dice}" por ${fmt(c.monto)} el ${fechaCorta(c.fecha)}.` };
      const id = x.libre("eventos", T_CAJA_RAYA_DICHA), e = decirQueEntro({ renglon: r, que: c.fue, cultivo: cultivo.x?.nombre || "", quien: x.quien, cuando: x.cuando, fecha: x.hoy }); if (!e.ok) return { no: e.dice };
      return { dice, ops: [x.evento(e.evento, id)], avisos: dicha ? [`Hoy está dicho que fue otra cosa (${QUE_ENTRO[dicha.que]}); vale lo último que se diga.`] : [] };
    },
  },
  "nombre de la raya": {
    nombre: "Quién es un nombre de la raya", campos: { nombre: texto(1), es: texto(1) },
    hacer(c, x) {
      const k = llaveDeNombre(c.nombre), raya = x.w.actividadesContables || SIN, deRaya = unaVez(raya, "nombres", renglonesPorNombre).get(k) || [], dias = deRaya.map(a => a.fecha).sort(), semanas = new Set(deRaya.map(a => a._deRaya.semana?.hasta || a.fecha)).size, yaDicho = personasDeRayaLigadas(x.w.eventos || []), hoy = yaDicho.get(k), deQuien = (id) => (x.w.trabajadores || []).find(t => t.id === id)?.nombre || "alguien";
      const seFue = /^ya no (trabaja|esta)/.test(llano(c.es)), q = seFue ? null : x.persona(c.es); if (q?.no) return { no: q.no };
      if (!semanas && !hoy) return { no: `En las rayas no sale nadie que se llame "${c.nombre}".` };
      const dice = seFue ? `${k} se da de alta como alguien que ya no trabaja aquí, con su historial (${semanas} ${semanas === 1 ? "semana" : "semanas"}).` : `En la raya, ${k} es ${q.x.nombre}.`;
      if (hoy && (seFue ? (x.w.trabajadores || []).find(t => t.id === hoy.trabajadorId)?.deRaya : hoy.trabajadorId === q.x.id)) return { dice, ya: true };
      const id = x.libre("eventos", T_PERSONA_RAYA), ops = []; let trabajadorId = q?.x.id, gente = x.w.trabajadores || [];
      if (seFue) { const t = { ...altaDeQuienYaNoTrabaja({ nombre: c.nombre, desde: dias[0], hasta: dias[dias.length - 1], id: x.libre("trabajadores", "tr") }), ...x.marca }; ops.push({ tipo: "add", sec: "trabajadores", item: t }); gente = [...gente, t]; trabajadorId = t.id; }
      const r = ligarPersonaDeRaya({ nombre: c.nombre, trabajadorId, trabajadores: gente, quien: x.quien, cuando: x.cuando, fecha: x.hoy }); if (!r.ok) return { no: r.dice };
      const junto = new Map([...yaDicho, [k, { trabajadorId }]]), encima = nombresEncimados({ historial: unaVez(raya, "semanas", semanasPorNombre), ligadas: junto }).filter(y => y.nombres.includes(k));
      return { dice, ops: [...ops, x.evento(r.evento, id)], avisos: [...(hoy ? [`Hoy está dicho que es ${deQuien(hoy.trabajadorId)}; vale lo último que se diga.`] : []), ...encima.map(y => `Ojo: ${deQuien(trabajadorId)} también es ${y.nombres.find(m => m !== k)}, y los dos cobran las mismas semanas: uno de los dos no es.`)] };
    },
  },
  "trabajo de la raya": {
    nombre: "Dónde trabajó lo que la raya no dice", campos: { de: texto(1), del: fecha(1), al: fecha(1), actividad: texto(), parcela: texto(), cultivo: texto(), donde: uno(["bodega", "general"]) },
    hacer(c, x) {
      const parcela = x.parcela(c.parcela), cultivo = x.cultivo(c.cultivo), no = parcela.no || cultivo.no; if (no) return { no };
      const todos = /^(los|quienes) (que )?no traen/.test(llano(c.de)), donde = parcela.x ? "parcela" : c.donde || (cultivo.x ? "cultivo" : ""); if (!donde) return { no: "Falta decir dónde fue: su parcela, su cultivo, o si fue en la bodega o general." };
      const suya = c.actividad ? catalogoEn(x.w.eventos || [], x.hoy).normalizar(c.actividad) : null, t = { nombre: todos ? "" : c.de, desde: c.del, hasta: c.al, actividad: suya?.nombre || c.actividad || "", donde, parcelaId: parcela.x?.id || "", cultivo: cultivo.x?.nombre || "" }, r = decirTrabajoDeRaya({ ...t, quien: x.quien, cuando: x.cuando, fecha: x.hoy }); if (!r.ok) return { no: r.dice };
      const que = [t.actividad, donde === "parcela" ? `en ${parcela.x.nombre}${cultivo.x ? ` (${cultivo.x.nombre})` : ""}` : donde === "cultivo" ? `de ${cultivo.x.nombre}, sin saber en qué parcela` : donde === "bodega" ? `en la bodega${cultivo.x ? ` (${cultivo.x.nombre})` : ""}` : "general del rancho"].filter(Boolean).join(" "), cuando = `del ${fechaCorta(c.del)} al ${fechaCorta(c.al)}`;
      const d = r.evento.datos, ya = trabajosDichos(x.w.eventos || []).find(y => ["nombre", "desde", "hasta", "actividad", "donde", "parcelaId", "cultivo"].every(k => (y[k] || "") === (d[k] || ""))); if (ya) return { dice: `${c.de}, ${cuando}: ${que}.`, ya: true };
      // Lo que se va a mover: sólo lo que hoy no dice dónde fue, con su flete y su supervisor.
      const suyos = porDecirTrabajo(x.w.costoRaya?.actividades || [], { desde: c.del, hasta: c.al, de: todos ? "" : c.de }).filter(g => !todos || !g.nombre), monto = sumarDinero(suyos.map(g => sumarDinero(g.monto, g.aparte)));
      if (!suyos.length) return { no: `En las rayas no hay nada de "${c.de}" ${cuando} que no diga dónde fue.` };
      return { dice: `${c.de}, ${cuando}: ${fmt(monto)} que la hoja no dice dónde fue. ${que.charAt(0).toUpperCase()}${que.slice(1)}.`, ops: [x.evento(r.evento, x.libre("eventos", T_TRABAJO_RAYA))], avisos: !suya || suya.actividadId ? [] : [`"${c.actividad}" no está en el catálogo de actividades: queda escrito así.`] };
    },
  },
  "lo que debia": {
    nombre: "Lo que un trabajador ya debía", campos: { persona: texto(1), monto: dinero(1), al: fecha(1), responde: texto(1), abono: dinero(), nota: texto() },
    hacer(c, x) {
      const q = x.persona(c.persona); if (q.no) return { no: q.no };
      const dice = `${q.x.nombre} ya debía ${fmt(c.monto)} al ${fechaCorta(c.al)}${c.abono ? `, con abonos de ${fmt(c.abono)} por semana` : ""}. Responde por esa cifra: ${c.responde}.`, { id, ya } = x.propio("eventos", T_SALDO_INICIAL); if (ya) return { dice, ya: true };
      const r = saldoInicialDePrestamo({ permitido: x.permitido(T_SALDO_INICIAL), eventos: x.w.eventos || [], trabajador: q.x, monto: c.monto, fechaCorte: c.al, responsable: c.responde, abonoSemanal: c.abono ?? null, nota: c.nota || "", quien: x.quien, cuando: x.cuando, fecha: x.hoy });
      return r.ok ? { dice, ops: [x.evento(r.evento, id)] } : { no: r.dice };
    },
  },
  "siembra": {
    nombre: "Siembra", campos: { parcela: texto(1), cultivo: texto(1), fecha: fecha(1), hectareas: numero(), cosecha: fecha(), notas: texto() },
    hacer(c, x) {
      const p = x.parcela(c.parcela), cu = x.cultivo(c.cultivo); if (p.no || cu.no) return { no: p.no || cu.no };
      const dice = `${cu.x.nombre} en ${p.x.nombre}, sembrado el ${fechaCorta(c.fecha)}${c.hectareas ? `, ${c.hectareas} hectáreas` : ""}${c.cosecha ? `; se acabó de cosechar el ${fechaCorta(c.cosecha)}` : ""}.`, { id, ya } = x.propio("siembras", "si"); if (ya) return { dice, ya: true };
      if (c.cosecha && c.cosecha < c.fecha) return { no: "La cosecha no puede ser antes de la siembra." }; if (c.cosecha && c.cosecha > x.hoy) return { no: "Dice que se acabó de cosechar un día que todavía no ha llegado." }; if (c.fecha > x.hoy) return { no: "Ese día todavía no ha llegado: lo que se va a sembrar se planea en el Calendario." };
      const s = { ...siembraNueva({ id, parcelaId: p.x.id, cultivo: cu.x, fechaSiembra: c.fecha, superficie: c.hectareas || 0, notas: c.notas || "", quien: x.quien }), ...(c.cosecha ? { fechaCosechaReal: c.cosecha, estado: "cosechada" } : {}), ...x.marca };
      const suyas = (x.w.siembras || []).filter(y => y.parcelaId === p.x.id && !y.cancelado && y.estado !== "cancelada"), otra = suyas.find(y => llano(y.cultivoNombre) === llano(cu.x.nombre) && cerca(y.fechaSiembra, c.fecha, 60)), encima = siembrasEn(suyas, p.x.id, c.fecha).filter(y => y !== otra);
      return { dice, ops: [{ tipo: "add", sec: "siembras", item: s }], parecida: otra ? `En el Calendario ya hay ${otra.cultivoNombre} en ${p.x.nombre} desde el ${fechaCorta(otra.fechaSiembra)}.` : "", avisos: encima.map(y => `Ese día la parcela todavía tenía ${y.cultivoNombre} (desde el ${fechaCorta(y.fechaSiembra)}): quedarían los dos.`) };
    },
  },
  "hectareas": {
    nombre: "Hectáreas de una parcela", campos: { parcela: texto(1), hectareas: numero(1) },
    hacer(c, x) {
      const p = x.parcela(c.parcela); if (p.no) return { no: p.no }; if (!(c.hectareas > 0)) return { no: "Las hectáreas son un número mayor que cero." };
      const hoy = Number(p.x.hectareas) || 0, dice = `${p.x.nombre} mide ${c.hectareas} hectáreas${hoy && !igual(hoy, c.hectareas) ? ` (hoy la app tiene ${hoy})` : ""}.`;
      return igual(hoy, c.hectareas) ? { dice, ya: true } : { dice, ops: [{ tipo: "upd", sec: "parcelas", item: { ...p.x, hectareas: Math.round(c.hectareas * 1000) / 1000, superficieAntes: p.x.hectareas ?? null } }] };
    },
  },
  "maquina": {
    nombre: "Máquina o vehículo", campos: { nombre: texto(1), tipo: uno(Object.keys(TIPOS_DE_MAQUINA), 1), por_hora: numero(), valor: dinero(), compra: dinero(), ano: numero(), depreciacion: dinero(), datos: texto() },
    hacer(c, x) {
      const dice = `${c.nombre}: ${TIPOS_DE_MAQUINA[c.tipo].toLowerCase()}${c.valor ? `, reponerla cuesta ${fmt(c.valor)}` : ""}${c.por_hora ? `, se le cargan ${fmt(c.por_hora)} por hora a la parcela` : ""}.`, { id, ya } = x.propio("maquinaria", "m"); if (ya) return { dice, ya: true };
      if (x.maquina(c.nombre).x) return { dice: `${dice} Ya está dada de alta: lo demás se corrige en Maquinaria y vehículos.`, ya: true };
      const r = revisarMaquina({ nombre: c.nombre, costo_hora: c.por_hora || 0 }, x.w.maquinaria || []); if (!r.ok) return { no: r.dice };
      return { dice, ops: [{ tipo: "add", sec: "maquinaria", item: { id, cap_tanque: 0, nombre: r.nombre, tipo: c.tipo, emoji: EMOJI_DE_MAQUINA[c.tipo] || "🔧", valor_reposicion: c.valor || null, valor_compra: c.compra || null, ano_compra: c.ano || null, depreciacion_mes: c.depreciacion || 0, costo_hora: c.por_hora || 0, datosFisicos: c.datos || "", ...x.marca } }] };
    },
  },
  "entro a trabajar": {
    nombre: "Fecha de ingreso de una persona", campos: { persona: texto(1), fecha: fecha(1) },
    hacer(c, x) {
      const q = x.persona(c.persona); if (q.no) return { no: q.no }; if (c.fecha > x.hoy) return { no: NO_HA_LLEGADO }; const sec = (x.w.trabajadores || []).some(t => t.id === q.x.id) ? "trabajadores" : "encargados";
      const hoy = q.x.fechaIngreso || "", dice = `${q.x.nombre} trabaja aquí desde el ${fechaCorta(c.fecha)}${hoy && hoy !== c.fecha ? ` (hoy su ficha dice ${fechaCorta(hoy)})` : ""}. De eso salen su aguinaldo y sus vacaciones.`;
      return hoy === c.fecha ? { dice, ya: true } : { dice, ops: [{ tipo: "upd", sec, item: { ...q.x, fechaIngreso: c.fecha } }] };
    },
  },
  "cancelar": {
    nombre: "Cancelar", campos: { que: uno({ gasto: "egresos", ingreso: "ingresos", deuda: "creditos", registro: "eventos" }, 1), id: texto(1), monto: dinero(), motivo: texto(1) },
    hacer(c, x) {
      const r = (x.w[c.que] || []).find(y => y.id === c.id), que = { egresos: "gasto", ingresos: "ingreso", creditos: "deuda", eventos: "registro" }[c.que]; if (!r) return { no: `No hay un ${que} con ese identificador.`.replace("un deuda", "una deuda") };
      const monto = Number(c.que === "eventos" ? r.datos?.monto : r.monto) || 0, nombre = c.que === "eventos" ? nombreDeHecho(r.tipo) : r.concepto || "", el = que === "deuda" ? "la deuda" : `el ${que}`;
      const dice = `Se cancela ${el}${monto ? ` de ${fmt(monto)}` : ""} del ${fechaCorta(r.fecha)}: ${nombre}. Motivo: ${c.motivo}. No se borra: queda tachado.`;
      if (monto && !igual(monto, c.monto)) return { no: `${el.charAt(0).toUpperCase()}${el.slice(1)} es de ${fmt(monto)} y el paquete dice ${fmt(c.monto || 0)}: no se cancela sin estar seguros de que es ése.` };
      if (c.que === "eventos") { if (!estaVigente(r)) return { dice, ya: true }; const k = cancelarEvento(r, { motivo: c.motivo, quien: x.quien, cuando: x.cuando }); return k.ok ? { dice, ops: [{ tipo: "upd", sec: "eventos", item: k.evento }] } : { no: k.dice }; }
      if (estaCancelado(r)) return { dice, ya: true };
      // Con abonos hay dinero que sí salió: eso lo ve una persona, abono por abono.
      const conAbonos = (d) => !!d && !estaCancelado(d) && vivos(d.abonos || []).length > 0; if (c.que === "creditos" && conAbonos(r)) return { no: "Esa deuda ya tiene abonos, y es dinero que sí salió: primero se cancelan sus abonos en Deudas." };
      if (c.que === "egresos" && r.creditoId && conAbonos((x.w.creditos || []).find(d => d.id === r.creditoId))) return { no: "Ese gasto se quedó a deber y su deuda ya tiene abonos: primero se cancelan esos abonos en Deudas." };
      const firma = { motivo: c.motivo, quien: x.quien.nombre || "—", cuando: x.cuando };
      if (c.que === "ingresos" && cambiosConEl(c.que, r, x.w, firma).length) return { no: "Ese ingreso también bajó una deuda, o es el cobro de un embarque: cancélalo en Finanzas, en Ingresos, y ahí se cancelan juntos." };
      const alla = dondeSeCancela(c.que, r, x.w); if (alla) return { no: alla };
      return { dice, ops: [{ tipo: "upd", sec: c.que, item: marcarCancelado(r, firma) }, ...cambiosConEl(c.que, r, x.w, firma).map(y => ({ tipo: "upd", sec: y.sec, item: y.item }))] };
    },
  },
  "nota": {
    nombre: "Nota", campos: { texto: texto(1), fecha: fecha(), parcela: texto() },
    hacer(c, x) {
      const p = x.parcela(c.parcela); if (p.no) return { no: p.no };
      const dice = `Nota en la bitácora${p.x ? ` de ${p.x.nombre}` : ""}: ${c.texto}`, { id, ya } = x.propio("bitacora", "b"); if (ya) return { dice, ya: true };
      return { dice, ops: [{ tipo: "add", sec: "bitacora", item: { id, fecha: c.fecha || x.hoy, tipo: "observacion", texto: c.texto, parcelaId: p.x?.id || "", cultivoNombre: p.x?.cultivo || "", creadaEn: Date.parse(x.cuando), creadaPor: { id: x.quien.id, nombre: x.quien.nombre || "", rol: x.quien.rol }, registradoPor: x.autor, ...x.marca } }] };
    },
  },
  "regla": {
    nombre: "Regla del rancho", campos: { regla: texto(1), vale: texto(1) },
    hacer(c, x) {
      const def = AJUSTES[c.regla]; if (!def) return { no: `No hay una regla que se llame "${c.regla}".` };
      const hoy = ajusteVigente(x.w.eventos || [], c.regla).valor, comoSeDice = (v) => def.opciones?.[v] || String(v ?? "sin decir"), dice = `${def.nombre}: ${comoSeDice(c.vale)}${String(hoy) !== c.vale ? ` (hoy: ${comoSeDice(hoy)})` : ""}.`; if (String(hoy) === c.vale) return { dice, ya: true };
      const r = cambiarAjuste({ permitido: x.permitido(TIPO_AJUSTE), clave: c.regla, valor: c.vale, quien: x.quien, cuando: x.cuando, fecha: x.hoy }); if (!r.ok) return { no: r.dice };
      return { dice, ops: [x.evento(r.evento, x.libre("eventos", TIPO_AJUSTE))] };
    },
  },
};

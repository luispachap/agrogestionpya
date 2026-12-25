// LO GUARDADO, LISTO PARA USARSE: junta lo que se capturó con lo que se CALCULA (mano de obra, almacén, raya, prestaciones, indirectos…).
// Salió de App.jsx el 22 dic, tal cual. No escribe nada: se calcula cada vez que cambian los datos.
import { conLoRecalculado } from "./integridad.js";
import { conNombreParejo } from "./cultivos.js";
import { sinValidar, vigentes } from "./eventos.js";
import { anioDelAguinaldo } from "./aguinaldo.js";
import { manoDeObra, actividadesDeManoDeObra, unaSolaManoDeObra, ajusteVigente } from "./cuadrillas.js";
import { renglonesDelHistorico, CLASES_DE_COSTO_RAYA, CLASES_DE_CAJA_RAYA } from "./historicoLotes.js";
import { costoDeLaRaya, manoDeObraDeLaApp, personasDeRayaLigadas, dispersionesDeRaya } from "./costoRaya.js";
import { dispersadoDeLaLista } from "./listaNomina.js";
import { trabajosDichos, trabajoDichoDe } from "./trabajoDeRaya.js";
import { catalogoDeClaves, ligasDeParcelas } from "./claves.js";
import { costoDeCuadrillas, actividadesDeCuadrillas, unaSolaFuente } from "./eventuales.js";
import { ajustesDeValuacion, estadoDelAlmacen, actividadesDeAlmacen, salidasParaPrediccion, conExistenciaReal } from "./movimientos.js";
import { vehiculosPorMes, fuenteVehiculos, consumosConAjustes } from "./vehiculos.js";
import { juntarFuentes, capDeHoy, enSusSemanas } from "./indirectos.js";
import { ausenciasDe, saldosDePrestamos, semanaDe, modoDeSemana, T_ABONO } from "./pagos.js";
import { baseDePersonas, pagadoSinActividad, fuentePersonal, fuentePrestaciones, fuenteBajas, fuenteBonos, fuenteSocios } from "./personal.js";
import { renglonesDeSocios } from "./cuentaSocios.js";
import {
  T_DETERMINADA, T_PAGO_PRESTACION, cuentaDe as cuentaDePrestaciones, corteDePrestaciones, renglonesAlCosto, determinadasRepetidas, T_SALDO_INICIAL, remuneracionesDe,
  condicionesDe
} from "./prestaciones.js";
import { prestamosDe } from "./prestamos.js";
import { bonosDe, renglonesDeBonos } from "./bonos.js";
import { cajaDeLaRaya, loDichoDeLaCaja } from "./cajaRaya.js";
import { dineroConLaBodega } from "./bodegaYRancho.js";
import { ingresosContables, egresosContables } from "./dineroMovido.js";
import { semillaApartada } from "./semillaPropia.js";
import { gastosAlCosto, ingresosAlResultado } from "./ivaDeFacturas.js";
import { siembrasAlDia, siembrasQueFaltan, conSuSiembra, esDeSembrar, naceDeLaRaya } from "./siembras.js";
import { cultivosDichos } from "./ciclosDelRancho.js";
import { salidasDe } from "./salidas.js";
import { T_BAJA, T_PAGO_BAJA, bajasDe, pagosDeBaja, renglonesDeBajas } from "./bajas.js";
import { fechaLocal, vivos, calcularCostoManoObra, sueldoVigente, juntarLotes } from "./calculos.js";
import { INITIAL, today, quienesChecan } from "./inicial.js";


/* ════════════ APP ROOT ════════════ */
// Normaliza los datos guardados: garantiza que todas las colecciones existan
// como arreglos y siembra las del perfil Encargado la primera vez.
export function normalizeData(d) {
  const fix = { ...(d && typeof d === "object" ? d : {}) };
  Object.keys(INITIAL).forEach(k => {
    if (!Array.isArray(fix[k])) fix[k] = [];
  });
  if (!fix._seed_encargado) {
    ["encargados", "tareas", "prestamos", "cajachica"].forEach(k => {
      if (!Array.isArray(fix[k]) || fix[k].length === 0) fix[k] = INITIAL[k];
    });
    fix._seed_encargado = true;
  }
  if (!fix._seed_proveedores) {
    ["proveedores", "creditos"].forEach(k => {
      if (!Array.isArray(fix[k]) || fix[k].length === 0) fix[k] = INITIAL[k];
    });
    fix._seed_proveedores = true;
  }
  if (!fix._seed_ciclos) {
    if (!Array.isArray(fix.ciclos) || fix.ciclos.length === 0) fix.ciclos = INITIAL.ciclos;
    fix._seed_ciclos = true;
  }
  if (!fix._seed_cultivos) {
    if (!Array.isArray(fix.cultivos) || fix.cultivos.length === 0) fix.cultivos = INITIAL.cultivos;
    fix._seed_cultivos = true;
  }
  if (!fix._seed_siembras) {
    // Si no hay siembras, crear una "siembra histórica" por cada parcela
    // para no perder las actividades y costos ya registrados.
    if (!Array.isArray(fix.siembras) || fix.siembras.length === 0) {
      const semb = [];
      (fix.parcelas || []).forEach(p => {
        const acts = (fix.actividades || []).filter(a => a.parcelaId === p.id);
        if (acts.length === 0) return; // No crear siembra si no hay actividades registradas
        const fechas = acts.map(a => a.fecha).filter(Boolean).sort();
        const cul = (fix.cultivos || []).find(c => c.nombre === p.cultivo);
        const fSiembra = fechas[0] || "2024-01-01";
        const fCosecha = fechas[fechas.length - 1] || today();
        semb.push({
          id: `si_hist_${p.id}`, parcelaId: p.id, cultivoId: cul?.id || "",
          cultivoNombre: p.cultivo || "Cultivo", fechaSiembra: fSiembra,
          fechaCosechaEstimada: fCosecha, fechaCosechaReal: "", estado: "activa",
          presupuesto: 0, notas: "Ciclo histórico (creado automáticamente al actualizar la app)",
        });
      });
      fix.siembras = semb;
    }
    fix._seed_siembras = true;
  }
  if (!fix._seed_agronomos) {
    if (!Array.isArray(fix.agronomos) || fix.agronomos.length === 0) fix.agronomos = INITIAL.agronomos;
    fix._seed_agronomos = true;
  }
  if (!fix._seed_trabajadores_reales) {
    if (!Array.isArray(fix.trabajadores) || fix.trabajadores.length === 0) fix.trabajadores = INITIAL.trabajadores;
    fix._seed_trabajadores_reales = true;
  }
  if (!fix._seed_parcelas_reales) {
    if (!Array.isArray(fix.ranchos) || fix.ranchos.length === 0) fix.ranchos = INITIAL.ranchos;
    if (!Array.isArray(fix.parcelas) || fix.parcelas.length === 0) fix.parcelas = INITIAL.parcelas;
    fix._seed_parcelas_reales = true;
  }
  // Blindaje de arreglos anidados que los componentes recorren con .map
  (fix.parcelas || []).forEach(p => {
    if (!Array.isArray(p.cicloFenologico)) p.cicloFenologico = [];
    if (p.ubicacionId === undefined) p.ubicacionId = "";
  });
  (fix.cultivos || []).forEach(c => { if (!Array.isArray(c.fenologia)) c.fenologia = []; });
  // El mismo cultivo, con un solo nombre en todas las pantallas (cultivos.js).
  fix.cultivos = conNombreParejo(fix.cultivos, "nombre", true); fix.siembras = conNombreParejo(fix.siembras, "cultivoNombre"); fix.parcelas = conNombreParejo(fix.parcelas, "cultivo");
  (fix.cosechas || []).forEach(c => {
    if (!Array.isArray(c.registros)) c.registros = [];
    if (!Array.isArray(c.ajustes)) c.ajustes = [];
    if (!Array.isArray(c.usosSemilla)) c.usosSemilla = [];
  });
  (fix.creditos || []).forEach(c => { if (!Array.isArray(c.abonos)) c.abonos = []; });
  (fix.actividades || []).forEach(a => { if (!Array.isArray(a.insumos)) a.insumos = []; });
  (fix.compras || []).forEach(c => { if (!Array.isArray(c.items)) c.items = []; });
  (fix.aplicaciones || []).forEach(a => { if (!Array.isArray(a.productos)) a.productos = []; });
  if (!Array.isArray(fix.envios_bodega)) fix.envios_bodega = [];
  if (!Array.isArray(fix.embarques)) fix.embarques = [];
  if (!Array.isArray(fix.terminados)) fix.terminados = [];
  fix.terminados = juntarLotes(fix.terminados);
  if (!Array.isArray(fix.corridas)) fix.corridas = [];
  if (!Array.isArray(fix.estibas)) fix.estibas = [];
  if (!Array.isArray(fix.externos)) fix.externos = [];
  // Vista contable: solo actividades aprobadas o sin estado (planta/cuadrilla legacy)
  // Lo dicho manda sobre lo calculado (src/integridad.js): si una pantalla guardó mal un importe, aquí se rehace
  // con lo que se dijo; lo guardado se queda como evidencia y lo que no cuadraba sale en `calculosQueNoCuadran`.
  const __rehecho = conLoRecalculado((fix.actividades || []).filter(a => !a.estado || a.estado === "aprobado"));
  fix.calculosQueNoCuadran = __rehecho.noCuadran;
  const actsBase = __rehecho.actividades;
  // Calcular el costo de mano de obra en vivo usando la fórmula:
  // sueldoDiario / horasTotalesDelDia × horasEnEstaActividad
  // Sin tocar el campo costoMO original — si la actividad ya lo tenía guardado, se respeta.
  const { desglosePorParcela: __mo } = calcularCostoManoObra(actsBase, fix.trabajadores || [], { horasJornada: ajusteVigente(Array.isArray(fix.eventos) ? fix.eventos : [], "horas_jornada").valor });
  // Indexar el desglose por actividadId para enriquecer cada actividad
  const moPorActividad = {};
  Object.values(__mo).forEach(lista => {
    lista.forEach(d => {
      if (d.actividadId) moPorActividad[d.actividadId] = (moPorActividad[d.actividadId] || 0) + d.costo;
    });
  });
  fix.actividadesContables = actsBase.map(a => {
    const moCalculado = moPorActividad[a.id];
    if (moCalculado !== undefined) {
      // Cálculo en vivo siempre tiene prioridad sobre cualquier costoMO guardado.
      // Recalcula costoTotal restando el costoMO viejo y sumando el nuevo.
      const moViejo = a.costoMO || 0;
      const totalAjustado = (a.costoTotal || 0) - moViejo + moCalculado;
      return { ...a, costoMO: moCalculado, costoTotal: totalAjustado };
    }
    return a;
  });
  // La mano de obra que sale de los EVENTOS (checador + cuadrillas) entra a los
  // mismos reportes de siempre, sin que nadie la teclee como actividad. No se
  // guarda: se calcula cada vez. Lo que no tiene parcela NO entra aquí.
  if (!Array.isArray(fix.eventos)) fix.eventos = [];
  const __moEv = manoDeObra(fix.eventos, quienesChecan(fix), { hoy: fechaLocal(), ahora: new Date().toISOString() });
  fix.manoDeObraEventos = __moEv;
  // UNA SOLA FUENTE. Mientras existan las capturas de antes (la cuadrilla con su
  // PIN, la actividad tecleada a mano), el dinero de un día sale de un solo
  // lado: si ese día ya está en los eventos, lo tecleado NO cuenta su mano de
  // obra. No es un aviso, es la cuenta — y sale igual aunque las dos capturas
  // se hayan hecho sin señal en aparatos distintos.
  const __unaCq = unaSolaFuente(fix.actividadesContables, fix.eventos);
  const __unaMo = unaSolaManoDeObra(__unaCq.actividades, __moEv.partes);
  fix.noContado = { cuadrillas: __unaCq.sustituidas, totalCuadrillas: __unaCq.total, planta: __unaMo.cuantas, totalPlanta: __unaMo.total };
  fix.actividadesContables = __unaMo.actividades.concat(actividadesDeManoDeObra(__moEv.partes, fix.trabajadores || []));
  // Y lo de las cuadrillas eventuales: lo que cobró cada persona y el flete externo ya repartido.
  const __cq = costoDeCuadrillas(fix.eventos, { criterioFlete: ajusteVigente(fix.eventos, "criterio_flete").valor });
  fix.actividadesContables = fix.actividadesContables.concat(actividadesDeCuadrillas(__cq.partes));
  // El almacén: lo que movieron los eventos se le suma a la existencia al
  // enseñarla (no se guarda dos veces), y el costo nace en el CONSUMO, no al sacar.
  // La existencia se CALCULA de los movimientos; el número del catálogo es sólo el punto de partida.
  const __alm = estadoDelAlmacen(fix.eventos, fix.inventario);
  fix.almacen = __alm;
  fix.inventario = conExistenciaReal(fix.inventario, __alm);
  fix.salidasInv = (fix.entradas_inv || []).concat(salidasParaPrediccion(__alm));
  fix.actividadesContables = fix.actividadesContables.concat(actividadesDeAlmacen(__alm.consumos));
  // LA RAYA HISTÓRICA AL COSTO (Luis, 10 dic; src/costoRaya.js): lo PAGADO cada semana en la raya importada se reparte
  // entre los días de esa persona y cada día va a su parcela (y así a su ciclo), a la bodega de su cultivo o a general. Lo
  // que no se puede ubicar queda sin parcela, a la vista. Sin trabajadorId: es costo, no un día por pagar. El día de
  // una persona que la app ya trae no se cuenta otra vez (persona por persona, no todo el rancho de un jalón).
  // Primero, cómo va cada siembra que salió de la raya (src/siembras.js): el ajo recién sembrado sigue en la tierra, y lo que
  // se le trabaje es suyo aunque la hoja no escriba el cultivo.
  fix.siembras = siembrasAlDia(fix.siembras || [], { hoy: today() });
  const __hist = renglonesDelHistorico(fix.eventos, CLASES_DE_COSTO_RAYA);
  // Las vacaciones de quien tiene cuenta de prestaciones se cargan al costo conforme las genera: su día en la raya no es costo otra vez.
  const __corteP = corteDePrestaciones({ eventos: fix.eventos, actividades: fix.actividades, declarado: ajusteVigente(fix.eventos, "prest_corte").valor, hoy: today() });
  const __conCuenta = new Set([...(fix.trabajadores || []), ...(fix.encargados || [])].filter(p => { const c = condicionesDe(p); return !c.sinPrestaciones && !c.falta.length; }).map(p => p.id));
  // Y su aguinaldo, si viene como un renglón de la raya, desde que la app lleva la cuenta de ese año (en enero se paga el del año pasado).
  const __aguDesde = corteDePrestaciones({ eventos: fix.eventos, actividades: fix.actividades, declarado: ajusteVigente(fix.eventos, "prest_corte").valor, hoy: today(), inicioDeCostos: __hist.reduce((m, h) => { const f = h.clase === "raya_pago" ? h.semana?.desde || h.fecha : ""; return f && (!m || f < m) ? f : m; }, "") }).aguinaldo;
  // Lo que la app ya trae de una persona en una semana: lo mismo que «le corresponde» en Pagos al personal. Es para el pago de la raya que no trae días.
  const __ausencias = ausenciasDe(fix.eventos), __semanas = new Map(), __encargados = new Set((fix.encargados || []).map(p => p.id));
  const __yaEnLaSemana = (id, { desde, hasta }) => { const k = `${id}|${desde}|${hasta}`, p = __semanas.has(k) ? null : quienesChecan(fix).find(x => x.id === id);
    if (!__semanas.has(k)) __semanas.set(k, p ? semanaDe({ trabajador: p, desde, hasta, hoy: today(), devengado: __moEv.devengado, actividades: fix.actividadesContables, ausencias: __ausencias, asistencia: fix.asistencia || [], modo: modoDeSemana(p, __encargados.has(id)) }).corresponde : 0);
    return __semanas.get(k); };
  fix.costoRaya = __hist.length ? costoDeLaRaya({ yaEnLaSemana: __yaEnLaSemana, fichas: new Map(quienesChecan(fix).map(p => [p.id, p.nombre || ""])), yaGenerada: (id, fecha) => __conCuenta.has(id) && fecha >= __corteP.inicio, aguinaldoGenerado: (id, fecha) => { const a = anioDelAguinaldo(fecha); return !!a && __conCuenta.has(id) && `${a}-12-31` >= __aguDesde; }, historico: __hist, catalogo: catalogoDeClaves(fix.eventos), ligas: ligasDeParcelas(fix.eventos), parcelas: fix.parcelas || [], siembras: fix.siembras || [], deLaApp: manoDeObraDeLaApp({ actividades: fix.actividadesContables, partes: __moEv.partes, ausencias: __ausencias }), personas: personasDeRayaLigadas(fix.eventos), dispersiones: dispersionesDeRaya(fix.eventos), dispersadoExacto: dispersadoDeLaLista(fix.eventos), trabajoDicho: ((t) => (nombre, fecha, sinDias) => trabajoDichoDe(t, nombre, fecha, sinDias))(trabajosDichos(fix.eventos)) }) : null;
  if (fix.costoRaya) fix.actividadesContables = fix.actividadesContables.concat(fix.costoRaya.actividades);
  // Cuándo se sembró lo que salió de la raya: su fecha es la del primer trabajo en esa tierra, no la de la siembra.
  if (fix.siembras.some(naceDeLaRaya)) { const __l = fix.actividadesContables.filter(esDeSembrar), __de = cultivosDichos(__l, () => catalogoDeClaves(fix.eventos)); fix.siembras = conSuSiembra(fix.siembras, __l, (a) => __de.get(a.id)); }
  // Lo que la raya dice que está sembrado y nadie ha dado de alta: Parcelas lo ofrece de un toque.
  fix.siembrasPorDar = fix.costoRaya ? siembrasQueFaltan(fix.costoRaya.ciclos, fix.siembras, { hoy: today() }) : [];
  // LO QUE SE VENDIÓ Y LO QUE SE GASTÓ, UNA SOLA LISTA (Luis, 23 dic; src/dineroMovido.js). `ingresos` y `egresos` son lo
  // CAPTURADO (lo que se enseña para corregir o cancelar); estas dos son lo que CUENTA: además, las ventas por báscula, lo que
  // la bodega tomó del rancho y lo chico que se pagó de la caja de la raya. Toda cuenta de resultado lee éstas.
  const __caja = renglonesDelHistorico(fix.eventos, CLASES_DE_CAJA_RAYA);
  fix.cajaRaya = __caja.length ? cajaDeLaRaya(__caja, loDichoDeLaCaja(fix.eventos)) : null;
  // Desde qué día tiene la app la nómina del rancho: antes de ese día no hay costos con qué comparar (bodegaYRancho.js).
  fix.inicioDeCostos = fix.actividadesContables.reduce((m, a) => (Number(a?.costoMO) > 0 && a.fecha && (!m || a.fecha < m) ? a.fecha : m), "") || (fix.egresos || []).reduce((m, e) => (e?.fecha && (!m || e.fecha < m) ? e.fecha : m), "");
  fix.conLaBodega = dineroConLaBodega(fix.eventos, { desde: fix.inicioDeCostos });
  // El IVA que se recupera no es costo, y cuando el SAT lo regresa no es ingreso (src/ivaDeFacturas.js). De fábrica no aparta nada.
  const __entro = ingresosAlResultado(ingresosContables({ ingresos: fix.ingresos || [], salidas: salidasDe(fix.eventos), bodega: fix.conLaBodega, cajaRaya: fix.cajaRaya }), fix.eventos);
  fix.ingresosContables = __entro.cuentan; fix.ivaRegresado = __entro.regresaron;
  fix.egresosContables = gastosAlCosto(egresosContables({ egresos: fix.egresos || [], cajaRaya: fix.cajaRaya, envios: fix.envios_bodega || [], cajachica: fix.cajachica || [], semilla: semillaApartada(fix.cosechas) }), fix.eventos, fix.titulares);
  fix.gastosDeMaquinas = gastosAlCosto(fix.egresos, fix.eventos, fix.titulares);   // los mismos gastos, para las cuentas de las máquinas
  // COSTOS INDIRECTOS. No entran a `actividadesContables` (eso es el costo DIRECTO,
  // que se queda como estaba): viven aparte y los reportes los enseñan encima.
  // Hoy la única fuente son los vehículos; una fuente nueva se agrega a esta lista.
  // Los ajustes de valuación se sacan ANTES: los de un vehículo se quedan en la cuenta de ese vehículo.
  fix.ajustesValuacion = ajustesDeValuacion(__alm);
  // Lo que la pantalla de Maquinaria junta por máquina (src/equipos.js): son los mismos renglones, no otra cuenta.
  fix.paraMaquinas = { partes: __moEv.partes, consumos: consumosConAjustes(__alm.consumos.filter(c => !c.enActividad), fix.ajustesValuacion.lista), viajes: __cq.propios };
  fix.repartosVehiculos = vehiculosPorMes({ vehiculos: fix.maquinaria || [], partes: __moEv.partes, consumos: consumosConAjustes(__alm.consumos.filter(c => !c.enActividad), fix.ajustesValuacion.lista), egresos: fix.gastosDeMaquinas, viajes: __cq.propios,
    trabajo: __cq.partes.filter(p => p.clase === "pago").map(p => ({ fecha: p.fecha, cuadrillaId: p.cuadrillaId, parcelaId: p.parcelaId, personas: p.personas || 1 })),
    cuotas: vivos(fix.actividades || []).filter(a => a.maquinariaId), hoy: today(),
    criterioTraslado: ajusteVigente(fix.eventos, "criterio_traslado").valor, criterioVehiculo: ajusteVigente(fix.eventos, "criterio_vehiculo").valor, tratamientoDiferencia: ajusteVigente(fix.eventos, "maq_diferencia").valor });
  // PERSONAL: lo que se paga y no es una actividad en una parcela (permisos,
  // descansos, esperas, el día de un encargado) y las prestaciones que se van
  // generando. Nacen como costo indirecto, cada uno con su causa y su regla.
  const __hoy = today();
  // Quien ya terminó, con su último día: por su baja registrada, o por «ya no trabaja aquí» en su ficha. Lo que generó hasta
  // ese día se conserva (antes, marcar a alguien como que ya no trabaja le borraba lo generado, también de los meses pasados).
  const __bajasYa = bajasDe(fix.eventos.filter(e => e.tipo === T_BAJA));
  const __conSalida = (p) => { const f = __bajasYa.get(p.id)?.datos.fecha || p.fechaBaja || (p.activo === false ? p.fuera?.desde : ""); return f && f !== p.fechaBaja ? { ...p, fechaBaja: f } : p; };
  const __personas = (fix.trabajadores || []).map(t => ({ ...t, _tipo: "planta" })).concat((fix.encargados || []).map(e => ({ ...e, _tipo: "encargado" }))).map(__conSalida);
  const __aus = ausenciasDe(fix.eventos);
  const __base = baseDePersonas({ partes: __moEv.partes, actividades: __unaMo.actividades });
  const __regla = {}; ["permiso", "descanso", "festivo", "justificada", "espera", "traslado", "mantenimiento", "inactividad", "otra", "encargado", "prestaciones"].forEach(k => { __regla[k] = ajusteVigente(fix.eventos, `ind_${k}`).valor; });
  __regla.vacaciones = __regla.prestaciones;   // las vacaciones de quien no tiene cuenta siguen la regla de las prestaciones
  fix.personalIndirecto = pagadoSinActividad({ personas: __personas, partes: __moEv.partes, actividades: __unaMo.actividades, ausencias: __aus, hoy: __hoy,
    sinCuenta: new Set(__personas.filter(p => { const c = condicionesDe(p); return c.sinPrestaciones || c.falta.length > 0; }).map(p => p.id)) });
  // Desde cuándo lleva la cuenta el sistema (`corteDePrestaciones`). Lo generado antes es obligación, no costo de un periodo que aquí no se llevó.
  const __corte = corteDePrestaciones({ eventos: fix.eventos, actividades: fix.actividades, declarado: ajusteVigente(fix.eventos, "prest_corte").valor, inicioDeCostos: fix.inicioDeCostos, hoy: __hoy });
  const __evPrest = fix.eventos.filter(e => e.tipo === T_DETERMINADA || e.tipo === T_PAGO_PRESTACION || e.tipo === T_SALDO_INICIAL);
  // El aguinaldo que se pagó en la raya cuenta como pagado en su cuenta, si nadie lo registró además en Prestaciones (el mismo, a dos meses o menos).
  for (const g of fix.costoRaya?.aguinaldos || []) if (!vigentes(__evPrest).some(e => e.tipo === T_PAGO_PRESTACION && e.datos.concepto === "aguinaldo" && e.datos.personaId === g.trabajadorId && Math.abs(Date.parse(e.fecha) - Date.parse(g.fecha)) <= 60 * 864e5))
    __evPrest.push({ id: g.id, tipo: T_PAGO_PRESTACION, estado: "vigente", cuando: `${g.fecha}T18:00:00.000Z`, fecha: g.fecha, datos: { personaId: g.trabajadorId, concepto: "aguinaldo", periodo: String(anioDelAguinaldo(g.fecha)), monto: g.monto, medio: "efectivo", deLaRaya: true } });
  // Bajas: cuando ya terminó la relación de trabajo. Deja de generar ese día, y de lo ya generado sólo va al costo la diferencia.
  const __evBaja = fix.eventos.filter(e => e.tipo === T_BAJA || e.tipo === T_PAGO_BAJA), __bajas = bajasDe(__evBaja);
  const __reglasPrest = { aguinaldoDias: ajusteVigente(fix.eventos, "prest_aguinaldo_dias").valor, primaPct: ajusteVigente(fix.eventos, "prest_prima_pct").valor, vacExtra: ajusteVigente(fix.eventos, "prest_vac_extra").valor, diasPromedio: ajusteVigente(fix.eventos, "prest_dias_promedio").valor, zonaSM: ajusteVigente(fix.eventos, "zona_salario_minimo").valor };
  // Lo que ganó cada quien por día trabajado: de ahí sale la base de quien no tiene un sueldo fijo por día.
  const __rem = remuneracionesDe({ devengado: __moEv.devengado, actividades: __unaMo.actividades });
  const __vac = __aus.filter(e => e.datos.clase === "vacaciones");
  fix.prestaciones = { inicio: __corte.inicio, inicioAguinaldo: __corte.aguinaldo, corteDeclarado: __corte.declarado, reglas: __reglasPrest, repetidas: determinadasRepetidas(__evPrest), remuneraciones: __rem,
    cuentas: __personas.filter(p => p.activo !== false || p.fechaBaja || __bajas.has(p.id)).map(p => ({ ...cuentaDePrestaciones(p, __evPrest, { inicio: __corte.inicio, inicioAguinaldo: __corte.aguinaldo, hoy: __hoy, reglas: __reglasPrest, remuneraciones: __rem.get(p.id) || [],
      baja: __bajas.get(p.id) || null, pagosBaja: __bajas.has(p.id) ? pagosDeBaja(__evBaja, __bajas.get(p.id).id) : [],
      vacacionesTomadas: __vac.filter(e => e.datos.trabajadorId === p.id).map(e => ({ fecha: e.fecha, monto: sueldoVigente(p, e.fecha).sueldo }))
        .concat((fix.costoRaya?.vacaciones || []).filter(v => v.trabajadorId === p.id).map(v => ({ fecha: v.fecha, monto: v.monto, deLaRaya: true }))) }), tipo: p._tipo })) };
  fix.indirectos = capDeHoy(enSusSemanas(juntarFuentes([fuenteVehiculos(fix.repartosVehiculos),
    fuentePersonal({ items: fix.personalIndirecto.items, base: __base, politica: (c) => __regla[c] || "pendiente" }),
    fuentePrestaciones({ renglones: renglonesAlCosto(fix.prestaciones.cuentas), base: __base, politica: __regla.prestaciones }),
    fuenteBajas({ renglones: renglonesDeBajas(__evBaja), base: __base, politica: ajusteVigente(fix.eventos, "ind_bajas").valor }),
    // Bonos e incentivos: cada uno con el tratamiento de costo que se le dio al otorgarlo.
    fuenteBonos({ renglones: renglonesDeBonos(fix.eventos), base: __base }),
    // Los sueldos de los socios: gasto general de administración (Luis, 10 dic). Sólo llegan a quien la base deja verlos.
    fuenteSocios({ renglones: renglonesDeSocios(fix.eventos, __hoy), base: __base })])), __hoy);
  fix.bonos = bonosDe(fix.eventos);
  // Quien ya tiene una baja registrada deja de salir como activo. No se escribe en su ficha: sale del evento.
  const __conBaja = (l) => (l || []).map(t => (__bajas.has(t.id) ? { ...t, activo: false, fechaBaja: __bajas.get(t.id).datos.fecha, _porBaja: true, _activoBase: t.activo, _fechaBajaBase: t.fechaBaja } : t));
  fix.trabajadores = __conBaja(fix.trabajadores); fix.encargados = __conBaja(fix.encargados);
  // Los préstamos: los que nacen de sus eventos (solicitud → autorización → entrega) más los que ya estaban, con su saldo
  // CALCULADO de sus abonos. Lo que se debe es lo ENTREGADO menos lo abonado; nadie escribe ese saldo.
  fix.prestamos = saldosDePrestamos((fix.prestamos || []).filter(p => !p._deEventos).concat(prestamosDe(fix.eventos.filter(e => e.tipo.startsWith("prestamo_")))), fix.eventos.filter(e => e.tipo === T_ABONO));
  // Lo sensible que todavía no cuenta: por validar (no ha llegado a la base) y lo que la base no autorizó.
  fix.sinValidar = sinValidar(fix.eventos);
  // Lo que cambió después por una compra capturada tarde: aparte, sin tocar el costo original.
  return fix;
}   // [{ id, sesionId, cuando }]

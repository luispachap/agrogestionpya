// ============================================================
//  AgroGestión — Que el dueño se entere a tiempo
//
//  Tres cosas que el sistema no hacía y que salen directo de para qué existe:
//  control interno en un negocio familiar. No es contabilidad ni es fiscal.
//  Es que no se pierda dinero, que nadie mueva algo sin dejar rastro, y que
//  el dueño se entere A TIEMPO — sin tener que creerle a nadie.
//
//  1. ¿ALCANZA PARA EL SÁBADO?
//     La raya no se aplaza, ni la luz de los pozos. Una palabra: alcanza,
//     falta, o NO SÉ TU SALDO. Y siempre pegado de dónde salió cada saldo y
//     de qué fecha es. Un saldo de hace dos meses sigue siendo mejor que
//     ninguno, pero NO se disfraza de actual.
//
//  2. LO QUE DEJÓ DE APARECER
//     La métrica que importa no es "falló", es "NO APARECIÓ". Una captura que
//     truena se ve. La peligrosa es la que dejó de hacerse y nadie se enteró:
//     el tractor que lleva doce días sin reportar diésel, la parcela que lleva
//     tres semanas sin una sola actividad, la lista que no se pasó.
//
//  3. CONTRA EL MISMO PERIODO DEL AÑO PASADO
//     Un rancho es estacional: en agosto siempre cae. Comparar contra el mes
//     pasado produce alarmas falsas, y las alarmas falsas enseñan a ignorar
//     las alarmas. Se compara agosto contra agosto.
//
//  Nada de esto ordena nada. Informa, y la persona decide.
//
//  Sus pruebas están en src/vigilancia.test.js.
// ============================================================

import { sumarDinero, fechaLocal, diasEntre, mesLocal, fmt, saldoCredito, estaCancelado, fechaCorta, mesEnPalabras, fechaDicha, diasConNombre, enPlural } from "./calculos.js";
import { vigentes } from "./eventos.js";
import { cuentasDeMaquinas } from "./equipos.js";

function num(v) {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return isFinite(n) ? n : null;
}

/* ════════════ 1 · ¿ALCANZA PARA EL SÁBADO? ════════════ */

// LO QUE HAY QUE PAGAR ESTA SEMANA, de lo que la app ya sabe (23 dic: la pantalla pedía la raya a mano, y en ¿Cómo vamos? ya
// estaba calculada): lo que falta entregarle al personal y a las cuadrillas (`raya`: lo que devuelve `loQueFaltaDeLaSemana`,
// src/semanaDePago.js, la misma cuenta de Pagos al personal); lo demás que ya se le debe a alguien (`demas`: `loDemasPorEntregar`,
// ahí mismo); el aguinaldo dicho y sin pagar; y las deudas que se vencen de aquí
// al domingo o ya se vencieron. Se puede cambiar o quitar en la pantalla.
export function loQueHayQuePagar({ raya = null, demas = [], aguinaldo = null, creditos = [], nombreDe = () => "" } = {}) {
  const l = [], falta = raya?.falta || 0, deCuadrillas = raya?.cuadrillas?.falta || 0;
  // Ya pagados los demás, lo que falta son los días que nadie ha registrado: se dice cuáles (si no, «¿por qué me sigue pidiendo?»).
  const deQue = !(falta > 0) ? "" : !raya.estimado ? " (lo que falta entregar)" : raya.pagado > 0 && raya.porRegistrar?.length ? ` (por registrar: ${diasConNombre(raya.porRegistrar)})` : " (estimada con los sueldos)";
  l.push({ de: "raya", concepto: `Raya de la semana${deQue}`, monto: falta > 0 ? String(falta) : "", ...(falta > 0 && raya.estimado ? { estimado: true } : {}) });
  if (deCuadrillas > 0) l.push({ de: "cuadrillas", concepto: "Cuadrillas y temporales (lo registrado)", monto: String(deCuadrillas) });
  for (const x of demas) l.push({ ...x, monto: String(x.monto) });
  l.push({ de: "luz", concepto: "Luz de los pozos", monto: "" });
  const porDar = sumarDinero(aguinaldo?.falta || 0, aguinaldo?.faltaSegunHoja || 0);   // lo dicho sin pagar y lo que la hoja de la semana deja pendiente
  if (porDar > 0) l.push({ de: "aguinaldo", concepto: `Aguinaldo de ${aguinaldo.anio} (falta pagar)`, monto: String(porDar) });
  // (Lo que se paga con cosecha no pide dinero: se va bajando con cada entrega.)
  for (const c of creditos) { const s = saldoCredito(c).saldo; if (estaCancelado(c) || c.formaPago === "cosecha" || c.estado === "pagado" || !(s > 0) || !c.vencimiento || !raya || c.vencimiento > raya.hasta) continue;
    l.push({ de: "deuda", id: c.id, concepto: `${nombreDe(c) || c.concepto || "Deuda"} (${c.vencimiento < fechaLocal() ? "se venció" : "se vence"} el ${fechaCorta(c.vencimiento)})`, monto: String(s) }); }
  return l;
}

// EL SALDO DE CADA BOLSA, con SU FECHA DE CORTE: de su último estado de cuenta confiable y sólo de ahí; sin estado, el saldo inicial que se capturó en el
// arranque (en cuanto haya un estado más reciente que ese corte, manda el estado). De la que no se sabe, `null`. La misma en ¿Alcanza? y en el asistente.
const llano = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().trim();
export const saldosDeBolsas = (data) => (data?.bolsas || []).map(b => {
  // Primero el estado que se subió diciendo de qué bolsa era; los de antes (sin bolsa dicha), por el nombre del banco en el de la bolsa.
  const ult = (data.estados_cuenta || []).filter(e => e.confiable && (e.bolsaId ? e.bolsaId === b.id : (llano(e.banco) && llano(b.nombre).includes(llano(e.banco))))).sort((a, c) => String(c.periodo).localeCompare(String(a.periodo)))[0];
  const alCorte = ult?.movimientos?.length ? ult.movimientos[ult.movimientos.length - 1].fecha : null, ini = b.saldoInicial;
  if (ini && (!ult || !alCorte || ini.fechaCorte > alCorte)) return { nombre: b.nombre, saldo: ini.monto, saldoAl: ini.fechaCorte };
  return { nombre: b.nombre, saldo: ult ? ult.saldoFinal : null, saldoAl: alCorte };
});

export const RESPUESTAS = ["alcanza", "falta", "no sé tu saldo"];

// Contesta con una palabra, y con la letra chica pegada: de dónde salió cada
// saldo y de qué fecha es.
//
// Si falta el saldo de alguna bolsa, o el que hay está viejo, **no contesta
// "alcanza"**: contesta que no sabe. Decir que alcanza sobre un saldo que
// nadie miró es exactamente el pecado que este sistema evita.
export function alcanzaPara({ bolsas, compromisos, hoy, diasParaEnvejecer = 15 }) {
  const dia = hoy || fechaLocal();

  // Sin bolsas registradas la respuesta NO es "alcanza": es que no se sabe.
  // Contestar que alcanza sobre cero bolsas es afirmar sobre lo que nadie
  // miró — el pecado exacto que este sistema existe para evitar.
  if (!bolsas || bolsas.length === 0) {
    return {
      respuesta: "no sé tu saldo",
      necesita: sumarDinero((compromisos || []).map(c => c.monto || 0)),
      hay: null, detalle: [], sinSaldo: [], viejos: [],
      dice: "No hay ninguna bolsa registrada, así que no se sabe cuánto dinero hay. Registra las cuentas, tarjetas y efectivos en Socios y bolsas, y sube el estado de cuenta del banco.",
    };
  }
  const detalle = (bolsas || []).map(b => {
    const saldo = num(b.saldo);
    const dias = b.saldoAl ? diasEntre(b.saldoAl, dia) : null;
    return {
      nombre: b.nombre, saldo, saldoAl: b.saldoAl || null, dias,
      sinSaldo: saldo === null,
      viejo: dias !== null && dias > diasParaEnvejecer,
      dice: saldo === null
        ? `De ${b.nombre} no se sabe el saldo.`
        : dias === null ? `${b.nombre}: ${fmt(saldo)}, sin fecha de corte.`
        : dias === 0 ? `${b.nombre}: ${fmt(saldo)}, al día de hoy.`
        : enPlural(`${b.nombre}: ${fmt(saldo)} al ${fechaDicha(b.saldoAl)}, hace ${dias} día(s).`),
    };
  });

  const necesita = sumarDinero((compromisos || []).map(c => c.monto || 0));
  const sinSaldo = detalle.filter(d => d.sinSaldo);
  const viejos = detalle.filter(d => d.viejo);
  const hay = sumarDinero(detalle.filter(d => !d.sinSaldo).map(d => d.saldo));

  // No se sabe: falta un saldo, o el que hay está viejo.
  if (sinSaldo.length > 0 || viejos.length > 0) {
    const razones = [];
    if (sinSaldo.length) razones.push(`no se sabe el saldo de ${sinSaldo.map(d => d.nombre).join(", ")}`);
    if (viejos.length) razones.push(`el saldo de ${viejos.map(d => `${d.nombre} es de hace ${d.dias} días`).join(", ")}`);
    return {
      respuesta: "no sé tu saldo",
      necesita, hay, detalle, sinSaldo, viejos,
      dice: `No se puede contestar: ${razones.join(", y ")}. Con lo que sí se sabe habría ${fmt(hay)} contra ${fmt(necesita)} de compromisos, pero eso está incompleto.`,
    };
  }

  const sobra = sumarDinero(hay, -necesita);
  return {
    respuesta: sobra >= 0 ? "alcanza" : "falta",
    necesita, hay, sobra, detalle, sinSaldo: [], viejos: [],
    // Ni una palabra de "no compres". Los números y ya.
    dice: sobra >= 0
      ? `Hay ${fmt(hay)} y se necesitan ${fmt(necesita)}: sobran ${fmt(sobra)}.`
      : `Hay ${fmt(hay)} y se necesitan ${fmt(necesita)}: faltan ${fmt(-sobra)}.`,
  };
}

/* ════════════ 2 · LO QUE DEJÓ DE APARECER ════════════ */

// Cada cosa que se captura de rutina declara cada cuánto DEBERÍA aparecer.
// Esto compara contra la última vez que apareció de verdad.
//
// Una captura que truena se ve sola. La que dejó de hacerse, no — y esa es la
// peligrosa: el tractor que lleva doce días sin reportar diésel puede estar
// descompuesto, prestado, o alguien dejó de anotar.
//
// NO acusa a nadie ni supone por qué. Dice cuántos días lleva sin aparecer.
export function loQueDejoDeAparecer({ rutinas, hoy }) {
  const dia = hoy || fechaLocal();
  const filas = (rutinas || []).map(r => {
    const cada = num(r.cadaDias);
    const ultima = r.ultima || null;
    const dias = ultima ? diasEntre(ultima, dia) : null;
    if (!ultima) {
      return {
        ...r, ultima: null, dias: null, estado: "nunca",
        dice: `${r.que} no se ha capturado nunca.`,
      };
    }
    if (cada === null) {
      return {
        ...r, ultima, dias, estado: "sin ritmo",
        dice: enPlural(`${r.que}: la última vez fue hace ${dias} día(s). No se ha dicho cada cuánto debería aparecer, así que no se puede saber si va tarde.`),
      };
    }
    if (dias > cada) {
      return {
        ...r, ultima, dias, estado: "no apareció",
        dice: `${r.que} lleva ${dias} días sin aparecer, y debería ser cada ${cada}. Última vez: ${fechaDicha(ultima)}.`,
      };
    }
    return { ...r, ultima, dias, estado: "al día", dice: enPlural(`${r.que}: al día (hace ${dias} día(s)).`) };
  });

  return {
    filas,
    // Se separan a propósito: "nunca se ha capturado" es un problema de
    // arranque; "dejó de aparecer" es un problema de hoy.
    dejaronDeAparecer: filas.filter(f => f.estado === "no apareció"),
    nunca: filas.filter(f => f.estado === "nunca"),
    sinRitmo: filas.filter(f => f.estado === "sin ritmo"),
    alDia: filas.filter(f => f.estado === "al día"),
  };
}

// Arma las rutinas a partir de los datos que la app ya tiene. Cada una dice
// qué mirar y cada cuánto debería aparecer.
export function rutinasDelRancho({ data, hoy }) {
  const ultima = (lista, campoFecha = "fecha") => {
    const fechas = (lista || []).map(x => x?.[campoFecha]).filter(Boolean).sort();
    return fechas.length ? fechas[fechas.length - 1] : null;
  };
  // La asistencia también se registra con el checador, y el trabajo con el reparto y las cuadrillas (eventos): sólo con el
  // pase de lista y lo tecleado, un rancho que ya checa salía «dejó de aparecer» todos los días — una alarma falsa, y las
  // alarmas falsas enseñan a ignorar las alarmas.
  const marcas = vigentes(data?.eventos || []).filter(e => e.tipo === "marca").map(e => ({ fecha: e.fecha || (e.cuando ? fechaLocal(new Date(e.cuando)) : null) }));
  const rutinas = [
    { clave: "asistencia", que: "La asistencia (pase de lista o checador)", cadaDias: 2, ultima: ultima([...(data?.asistencia || []), ...marcas]) },
    { clave: "actividades", que: "El registro del trabajo de campo", cadaDias: 3, ultima: ultima(data?.actividadesContables || data?.actividades) },
    { clave: "egresos", que: "La captura de gastos", cadaDias: 7, ultima: ultima(data?.egresos) },
    { clave: "cajachica", que: "El movimiento de caja chica", cadaDias: 15, ultima: ultima(data?.cajachica) },
  ];
  // Cada máquina, por su cuenta: el tractor que dejó de reportar es lo que
  // más se nota tarde.
  // Se sabe de ella por lo que tecleó su operador y por su cuenta (la tabla del día, su diésel, llevar gente, su taller): con sólo lo
  // tecleado, un tractor pintado ayer en El día salía como que dejó de aparecer (24 dic). La que está descompuesta ya se avisa aparte y
  // la que ya no tienen no se echa de menos.
  const hasta = hoy || fechaLocal(), maquinas = (data?.maquinaria || []).filter(m => m.activo !== false);
  for (const c of cuentasDeMaquinas({ maquinaria: maquinas, ...(data?.paraMaquinas || {}), egresos: data?.egresos || [], actividades: (data?.actividades || []).filter(a => a.maquinariaId), eventos: data?.eventos || [], desde: "2000-01-01", hasta }).filter(c => c.estado !== "parada").sort((a, b) => maquinas.indexOf(a.maquina) - maquinas.indexOf(b.maquina))) {
    const suyas = (data?.actividades || []).filter(a => a.extras?.maquinaId === c.id).concat(c.renglones.filter(r => r.tipo !== "fijo"), c.ultimoTrabajo ? [{ fecha: c.ultimoTrabajo }] : []);
    rutinas.push({ clave: `maq:${c.id}`, que: `${c.nombre}`, cadaDias: 15, ultima: ultima(suyas) });
  }
  return loQueDejoDeAparecer({ rutinas, hoy });
}

/* ════════════ 3 · CONTRA EL MISMO PERIODO DEL AÑO PASADO ════════════ */

// Un rancho es estacional: en agosto siempre cae. Comparar contra el mes
// pasado produce alarmas falsas, y las alarmas falsas enseñan a ignorar las
// alarmas.
//
// Si no hay datos del año pasado, NO se compara contra el mes anterior como
// premio de consolación: se dice que todavía no hay con qué comparar.
//
// Y UN MES A MEDIAS NO SE COMPARA (23 dic): si la app empieza a tener lo del rancho el 29 de diciembre, ese diciembre no
// costó tanto: es que no se sabe. `desdeCuando` es el primer día con registros; si cae después del día 10 de ese
// mes (o más adelante), no hay con qué comparar.
// Y EL MES EN CURSO, CONTRA LOS MISMOS DÍAS (24 dic): del 1 a hoy de este año contra del 1 al mismo día del pasado. Contra el mes entero, a
// principios de mes todo salía «abajo». Las dos pantallas que comparan (¿Alcanza? y ¿Cómo vamos?) toman de aquí los días.
export function mismosDias(hoy = fechaLocal()) {
  const mes = hoy.slice(0, 7), mesAtras = `${Number(mes.slice(0, 4)) - 1}${mes.slice(4)}`, atras = `${mesAtras}${hoy.slice(7)}`;
  return { mes, mesAtras, dia: Number(hoy.slice(8)), ahora: { desde: `${mes}-01`, hasta: hoy }, antes: { desde: `${mesAtras}-01`, hasta: atras.endsWith("-02-29") ? `${mesAtras}-28` : atras } };
}
export const seComparaCon = (mes, desdeCuando) => !!desdeCuando && desdeCuando <= `${mes}-10`;
const mesDicho = (m, mayuscula = true) => { const t = mesEnPalabras(m) || String(m); return mayuscula ? t[0].toUpperCase() + t.slice(1) : t; };
export function contraElAnoPasado({ movimientos, mes, campoMonto = "monto", desdeCuando = null, dia = null }) {
  const mesRef = mes || mesLocal();
  const [y, m] = mesRef.split("-");
  const mesAnterior = `${Number(y) - 1}-${m}`;

  const deMes = (mm) => (movimientos || []).filter(x => String(x?.fecha || "").slice(0, 7) === mm);
  const suma = (l) => sumarDinero(l.map(x => x?.[campoMonto] || 0));

  const ahora = deMes(mesRef);
  const antes = deMes(mesAnterior);

  if (antes.length === 0 || (desdeCuando !== null && !seComparaCon(mesAnterior, desdeCuando))) {
    return {
      mes: mesRef, mesComparado: mesAnterior,
      ahora: suma(ahora), antes: null, diferencia: null, porciento: null,
      hayConQueComparar: false,
      // Nada de comparar contra el mes pasado: en un rancho eso no dice nada.
      dice: `${mesDicho(mesRef)}: ${fmt(suma(ahora))}. No hay datos de ${mesDicho(mesAnterior, false)} para comparar. Comparar contra el mes pasado no serviría: en un rancho el trabajo va por temporada, no por calendario.`,
    };
  }

  const a = suma(ahora), b = suma(antes), cuando = dia ? `Del 1 al ${dia} de ${mesDicho(mesRef, false)}` : mesDicho(mesRef), contra = dia ? "de los mismos días" : "del mismo mes";
  const dif = sumarDinero(a, -b);
  const pct = b !== 0 ? Math.round((dif / Math.abs(b)) * 100) : null;
  return {
    mes: mesRef, mesComparado: mesAnterior,
    ahora: a, antes: b, diferencia: dif, porciento: pct,
    hayConQueComparar: true,
    movimientosAhora: ahora.length, movimientosAntes: antes.length,
    dice: dif === 0
      ? `${cuando}: ${fmt(a)}, igual que en ${mesDicho(mesAnterior, false)}.`
      : `${cuando}: ${fmt(a)} contra ${fmt(b)} ${contra} del año pasado — ${dif > 0 ? "arriba" : "abajo"} ${fmt(Math.abs(dif))}${pct !== null ? ` (${Math.abs(pct)}%)` : ""}.`,
  };
}

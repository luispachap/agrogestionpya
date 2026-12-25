// LOS AVISOS DEL INICIO que salen de los datos (existencias, créditos por vencer, préstamos…). Salió de App.jsx el 22 dic, tal cual.
import { diaDeCadaQuien, diasSinDecir } from "./diaDeCadaQuien.js";
import { fmt, fmtN, sumarDinero, saldoCredito, diasParaVencer, diasEntre, vivos, nivelDeExistencia, enPlural } from "./calculos";
import { descomposturasDe } from "./equipos.js";
import { leFaltaVencimiento } from "./deudas.js";
import { loQueFaltaCobrar } from "./dineroMovido.js";
import { ultimoDiaPorParcela } from "./porPersona.js";
import { ventanasDeSeguridad } from "./lectura.js";
import { today, nombreDeSiembra, siembraActiva, reporteSiembra } from "./piezas.jsx";

export function genAlertas(data) {
  const al = [];
  data.inventario.forEach(i => {
    const nivel = nivelDeExistencia(i);
    if (nivel === "negativo") al.push({ tipo: "red", titulo: `Existencia en negativo: ${i.nombre}`, desc: `${fmtN(i.existencia)} ${i.unidad}: salió más de lo que entró (falta explicar)`, sec: "inventario" });
    else if (nivel === "critico") al.push({ tipo: "red", titulo: `Stock crítico: ${i.nombre}`, desc: `${fmtN(i.existencia)} ${i.unidad} (mín: ${fmtN(i.minimo)})`, sec: "inventario" });
    else if (nivel === "bajo") al.push({ tipo: "gold", titulo: `Stock bajo: ${i.nombre}`, desc: `${fmtN(i.existencia)} ${i.unidad}`, sec: "inventario" });
  });
  descomposturasDe(data.eventos || []).filter(d => !d.hasta && d.parada).forEach(d => {
    const m = (data.maquinaria || []).find(x => x.id === d.maquinaId), dias = Math.max(0, Math.round((new Date(today()) - new Date(d.desde)) / 86400000));
    if (m && m.activo !== false) al.push({ tipo: "gold", titulo: `Descompuesta: ${m.nombre}`, desc: `${d.falla} · ${dias === 0 ? "desde hoy" : `lleva ${dias} día${dias === 1 ? "" : "s"}`}`, sec: "maquinas" });
  });
  const pend = data.incidencias.filter(i => i.estado === "pendiente");
  if (pend.length) al.push({ tipo: "gold", titulo: enPlural(`${pend.length} incidencia(s) pendiente(s)`), desc: String(pend[0].desc || pend[0].descripcion || "").slice(0, 60), sec: "equipo" });
  const comprasPend = (data.compras || []).filter(c => c.estado === "pendiente");
  if (comprasPend.length) al.push({ tipo: "gold", titulo: enPlural(`${comprasPend.length} compra(s) por aprobar`), desc: String(comprasPend[0].descripcion || "").slice(0, 60), sec: "contabilidad" });
  const externosPend = (data.actividades || []).filter(a => a.estado === "pendiente_aprobacion");
  if (externosPend.length) al.push({ tipo: "gold", titulo: enPlural(`${externosPend.length} registro(s) de externos por aprobar`), desc: "Revisa y aprueba antes de que cuenten en contabilidad", sec: "aprobacion-externos" });
  // (Aquí había un aviso de «costo por hectárea elevado» con un tope fijo de $6,000, sin decir de qué cultivo ni de qué
  // ciclo: con las rayas ya subidas y las hectáreas puestas, 16 parcelas salían «elevadas» el mismo día (23 dic). El ajo
  // cuesta treinta mil y es lo normal. Qué parcela se sale de lo que gastaron las demás de SU cultivo y SU ciclo lo dice
  // Reportes → Para decidir (`parcelasCaras`); como aviso, un ciclo a medio camino siempre acusaría a la que se sembró primero.)
  // Alertas inteligentes por siembra
  const hoyStr = today();
  const activas = (data.siembras || []).filter(s => s.estado === "activa"), ultimoDia = activas.length ? ultimoDiaPorParcela({ actividades: data.actividadesContables || data.actividades, eventos: data.eventos }) : new Map();
  activas.forEach(s => {
    const p = data.parcelas.find(x => x.id === s.parcelaId);
    if (!p) return;
    // Presupuesto excedido o cerca
    if (s.presupuesto > 0) {
      const r = reporteSiembra(data, s.id);
      if (r && r.avancePresupuesto > 100) al.push({ tipo: "red", titulo: `Presupuesto excedido: ${nombreDeSiembra(data, s)}`, desc: `Gastado ${fmt(r.total)} de ${fmt(s.presupuesto)}`, sec: "calendario" });
      else if (r && r.avancePresupuesto > 85) al.push({ tipo: "gold", titulo: `Presupuesto casi agotado: ${nombreDeSiembra(data, s)}`, desc: `${Math.round(r.avancePresupuesto)}% usado`, sec: "calendario" });
    }
    // Parcela sin actividad en 20+ días
    // (De donde esté registrado: la raya, la tabla del día o lo tecleado. Sólo miraba lo tecleado.)
    const ultimaFecha = ultimoDia.get(s.parcelaId);
    if (ultimaFecha) {
      const dias = Math.floor((new Date(hoyStr) - new Date(ultimaFecha)) / 86400000);
      if (dias > 20) al.push({ tipo: "gold", titulo: `Sin actividad reciente: ${p.nombre}`, desc: `${dias} días desde la última actividad`, sec: "calendario" });
    }
    // Cosecha estimada próxima (dentro de 14 días) sin registrar
    if (s.fechaCosechaEstimada) {
      const diasCosecha = Math.floor((new Date(s.fechaCosechaEstimada) - new Date(hoyStr)) / 86400000);
      if (diasCosecha >= 0 && diasCosecha <= 14) al.push({ tipo: "blue", titulo: `Cosecha próxima: ${nombreDeSiembra(data, s)}`, desc: enPlural(`Estimada en ${diasCosecha} día(s)`), sec: "calendario" });
    }
  });
  // Créditos próximos a vencer (con cosecha comprometida cuya siembra ya se cosechó)
  vivos(data.creditos).filter(c => c.estado === "activo").forEach(cr => {
    const { saldo } = saldoCredito(cr);
    if (saldo > 0 && cr.formaPago === "cosecha" && cr.parcelaId) {
      const sa = siembraActiva(data, cr.parcelaId);
      if (sa && sa.fechaCosechaReal) al.push({ tipo: "gold", titulo: "Crédito por pagar con cosecha", desc: `Saldo ${fmt(saldo)} — la cosecha ya se realizó`, sec: "proveedores" });
    }
  });
  // Créditos por su FECHA DE VENCIMIENTO. El fertilizante a 90 días de marzo
  // se descubría vencido cuando el proveedor cortaba el crédito a media
  // aplicación; ahora avisa 15 días antes y sigue avisando después.
  {
    const conSaldo = vivos(data.creditos).filter(c => c.estado === "activo" && saldoCredito(c).saldo > 0);
    const vencidos = conSaldo.filter(c => (diasParaVencer(c, hoyStr) ?? 1) < 0);
    const porVencer = conSaldo.filter(c => { const d = diasParaVencer(c, hoyStr); return d !== null && d >= 0 && d <= 15; });
    const sinFecha = conSaldo.filter(leFaltaVencimiento);
    if (vencidos.length > 0) {
      const masViejo = vencidos.reduce((a, b) => (diasParaVencer(a, hoyStr) <= diasParaVencer(b, hoyStr) ? a : b));
      al.push({
        tipo: "red", titulo: enPlural(`${vencidos.length} crédito(s) vencido(s)`),
        desc: `${fmt(sumarDinero(vencidos.map(c => saldoCredito(c).saldo)))} — el más viejo lleva ${-diasParaVencer(masViejo, hoyStr)} días`,
        sec: "proveedores",
      });
    }
    if (porVencer.length > 0) {
      al.push({
        tipo: "gold", titulo: enPlural(`${porVencer.length} crédito(s) vence(n) en 15 días o menos`),
        desc: `${fmt(sumarDinero(porVencer.map(c => saldoCredito(c).saldo)))} por pagar`,
        sec: "proveedores",
      });
    }
    // Esto NO es una alarma de dinero: es que falta un dato. Se dice aparte
    // para no confundir "no sé cuándo vence" con "está al corriente".
    if (sinFecha.length > 0) {
      al.push({
        tipo: "blue", titulo: enPlural(`${sinFecha.length} crédito(s) sin fecha de vencimiento`),
        desc: `${fmt(sumarDinero(sinFecha.map(c => saldoCredito(c).saldo)))} de saldo del que no se sabe cuándo vence`,
        sec: "proveedores",
      });
    }
  }
  // REENTRADA Y CARENCIA. Esto es seguridad de personas, no un dato más:
  // entrar a una parcela recién aplicada hace daño, y vender ajo antes de que
  // pase la carencia le llega al cliente. Va en rojo y hasta arriba.
  {
    const v = ventanasDeSeguridad({ aplicaciones: data.aplicaciones, inventario: data.inventario, hoy: hoyStr });
    const nombreP = id => (data.parcelas || []).find(p => p.id === id)?.nombre || "una parcela";
    for (const f of v.noEntrar) {
      al.push({ tipo: "red", seguridad: true, titulo: `No entrar a ${nombreP(f.parcelaId)}`, desc: f.entrada.dice, sec: "parcelas" });
    }
    for (const f of v.noCortar) {
      al.push({ tipo: "gold", seguridad: true, titulo: `No cortar en ${nombreP(f.parcelaId)}`, desc: f.corte.dice, sec: "parcelas" });
    }
    // Lo que NO se sabe va aparte: no es una alarma de peligro, es una alarma
    // de dato faltante. Confundirlas enseña a ignorar las dos.
    if (v.sinDato.length > 0) {
      const productos = [...new Set(v.sinDato.map(f => f.producto))];
      al.push({
        tipo: "blue",
        titulo: enPlural(`${productos.length} producto(s) sin reentrada ni carencia capturadas`),
        desc: `${productos.join(", ")}. No se sabe cuándo se puede entrar ni cortar — que NO es lo mismo que decir que ya se puede. Está en la etiqueta del envase.`,
        sec: "inventario",
      });
    }
  }
  // (Aquí había un aviso rojo de «PINs de fábrica activos». Ya no existe ningún PIN de fábrica —sin PIN propio no se
  // entra por PIN, se entra con cuenta—, así que el aviso era una falsa alarma y las falsas alarmas enseñan a ignorarlas.)
  // Asistencias sin actividad (vino pero su costo no está aplicado), últimos 14 días
  const hace14 = (() => { const d = new Date(hoyStr + "T12:00:00"); d.setDate(d.getDate() - 14); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; })();
  // Con la misma cuenta del Pase de lista (src/diaDeCadaQuien.js): también vale lo que está en la tabla del día.
  const palomeados = (data.asistencia || []).filter(a => a?.presente && a.fecha >= hace14 && a.fecha <= hoyStr), diasP = [...new Set(palomeados.map(a => a.fecha))];
  const sinAct = palomeados.length ? diasSinDecir(diaDeCadaQuien({ asistencia: palomeados, actividades: data.actividades, partes: data.manoDeObraEventos?.partes, eventos: data.eventos || [], raya: data.costoRaya?.actividades, dias: diasP }), [...new Set(palomeados.map(a => a.trabajadorId))].map(id => ({ id })), diasP).length : 0;
  if (sinAct > 0) {
    al.push({
      tipo: "gold",
      titulo: `${sinAct} día${sinAct > 1 ? "s" : ""} de trabajadores sin registrar`,
      desc: "Vinieron, pero esos días no entran a su raya · captúralos en Pase de lista",
      sec: "pase-lista",
    });
  }
  // Dinero en la calle: lo que salió por báscula y no se ha pagado, lo entregado de más, y los embarques pendientes de cobro
  const porCobrar = loQueFaltaCobrar(data), pendCobro = porCobrar.embarques;
  if (porCobrar.total > 0) {
    const dias = porCobrar.desde ? diasEntre(porCobrar.desde, hoyStr) : 0, quienes = [...porCobrar.bascula, ...porCobrar.deMas].map(x => `${x.quien} ${fmt(x.monto)}`);
    al.push({ tipo: dias > 30 ? "red" : "gold", titulo: `Falta cobrar ${fmt(porCobrar.total)}`, desc: `${quienes.slice(0, 2).join(" · ")}${quienes.length > 2 ? ` y ${quienes.length - 2} más` : ""}${dias > 0 ? ` · lo más antiguo lleva ${dias} días` : ""}`, sec: "consignaciones" });
  }
  if (pendCobro.length > 0) {
    const kg = pendCobro.reduce((sm, e) => sm + (e.totalNeto || 0), 0);
    const masViejo = pendCobro.map(e => e.fecha).filter(Boolean).sort()[0];
    const dias = masViejo ? Math.floor((new Date(hoyStr) - new Date(masViejo)) / 86400000) : 0;
    al.push({
      tipo: dias > 30 ? "red" : "gold",
      titulo: `${pendCobro.length} embarque${pendCobro.length > 1 ? "s" : ""} sin cobrar`,
      desc: `${fmtN(kg)} kg en consignación${dias > 0 ? ` · el más antiguo lleva ${dias} días` : ""}`,
      sec: "consignaciones",
    });
  }
  return al;
}

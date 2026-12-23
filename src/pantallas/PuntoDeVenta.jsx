// EL PUNTO DE VENTA DE LA BODEGA, etapa 1 (Luis, 12–13 dic; docs/POS.md). Las cuentas las hace `bodega.js`; aquí se
// pinta y se registra. La venta va en UNA pantalla: cliente, productos y cobrar; el botón de la forma de pago es el de
// cobrar. Todavía no hay caja, cobranza, compras ni inventario: se dice en la pantalla para que nadie lo dé por hecho.
import { useEffect, useMemo, useRef, useState } from "react";
import { pedirTexto, avisar } from "../avisar.js";
import { fmt, sumarDinero, sumarDias, diaConNombre, delRancho } from "../calculos.js";
import { periodosDelInicio } from "../periodos.js";
import { cuentaConElRancho, resultadoDeLaBodega, porCanal, decirCostoDelRancho, costosDelRancho, costoDelRanchoEn, llaveDeRancho, CLASES_DE_CUENTA } from "../cuentaBodega.js";
import { LLAVES } from "../supabase.js";
import { today, quienDe, Foto } from "../piezas.jsx";
import { cancelarEvento } from "../eventos.js";
import { coincide } from "../facilidad.js";
import PasarDelPos from "./PasarDelPos.jsx";
import LibrosDeExcel from "./LibrosDeExcel.jsx";
import FacturasBodega from "./FacturasBodega.jsx";
import NominaBodega from "./NominaBodega.jsx";
import { QuienCobra, PersonalDeCaja } from "./QuienCobra.jsx";
import { cajaLigada, sigueCobrando, conCajero, porCajero } from "../cajeros.js";
import PapelDeBodega from "./PapelDeBodega.jsx";
import ResumenRapido from "./ResumenRapido.jsx";
import ReporteDeLaBodega from "./ReporteBodega.jsx";
import { ordenDeCobranza } from "../resumenBodega.js";
import { facturaDeVentas } from "../facturasBodega.js";
import { gruposDeVenta, grupoDelArticulo, varianteDelArticulo, origenPara, articuloPara, preciosPorCalibre, nombreDeVenta } from "../gruposBodega.js";
import { historicoDeLaBodega } from "../respaldoPos.js";
import { catalogoDeBodega, cobrosDe, categoriasDeBodega, guardarProducto, preciosDelDia, ponerPrecio, historialDePrecios, precioEn, clientesDeBodega, guardarCliente, leerDiferencia, diferenciaEnPalabras, renglonDe, prepararVenta, cancelarVenta, ventasDe, resumenDeVentas, masVendidos, loDeSiempre, clientesParaVender, ticketDe, negocioDe, guardarNegocio, CLASES, FORMAS_DE_PAGO, POR_COBRAR, CLIENTE_GENERAL, DIFERENCIAS_RAPIDAS, cuentasPorCobrar, avisoDeLoDeAntes, cobrar, ventasPorEntregar, entregar, enReparto, repartidores, regresoDelReparto, REGRESOS, registrarGasto, ultimoGasto, quitarCategoria, categoriasQuitadas, gastosDe, categoriasDeGasto, resumenDeGastos, retirar, ponerFondo, cajaDelDia, cerrarCaja, cierresGuardados, diferenciaContraElCierre, MEDIOS_DE_COBRO, ORIGENES_DE_GASTO, DESTINOS_DE_RETIRO, proveedoresDeBodega, guardarProveedor, registrarCompra, comprasDe, saldosDeProveedores, pagarAProveedor, pagosAProveedoresDe, recibirDelRancho, ajustarExistencia, contarExistencia, existenciasDeBodega, movimientosDe, margenDe, PAGOS_DE_COMPRA, MEDIOS_DE_PAGO_A_PROVEEDOR, CAUSAS_DE_AJUSTE, corregirFormaDePago, reporteDelDia, reciboDeCompra } from "../bodega.js";

// Quién vende y cambia precios: la administración y quien manda en la bodega. Los demás, si la ven, sólo leen.
export const vendeEnBodega = (session) => ["admin", "bodega"].includes(session?.role);
// Quién ve lo que cuesta el producto del rancho (y por eso lo que deja): la administración y Dirección. La bodega no.
export const veCostoDelRancho = (session) => ["admin", "dueno"].includes(session?.role);

const leer = (llave, defecto) => { try { const v = localStorage.getItem(llave); return v == null ? defecto : JSON.parse(v); } catch { return defecto; } };
const guardar = (llave, v) => { try { localStorage.setItem(llave, JSON.stringify(v)); } catch { /* sin almacenamiento: sólo en esta sesión */ } };
// Cómo se llama este aparato en el folio: tres letras que se sacan una vez y se quedan.
function aparatoDeAqui() {
  let a = leer(LLAVES.aparatoBodega, "");
  if (!a) { a = Math.random().toString(36).replace(/[^a-z]/g, "").slice(0, 3).toUpperCase().padEnd(3, "X"); guardar(LLAVES.aparatoBodega, a); }
  return a;
}
const leerFoto = (file) => new Promise((ok) => { const r = new FileReader(); r.onload = (e) => ok(e.target.result); r.readAsDataURL(file); });
const horaDe = (cuando) => { try { return new Date(cuando).toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit", timeZone: "America/Mexico_City" }); } catch { return ""; } };
const TECLAS = { F2: "efectivo", F4: "transferencia", F8: "credito", F9: "pendiente" };
const TECLA_DE = Object.fromEntries(Object.entries(TECLAS).map(([k, v]) => [v, k]));
const CORTAS = { efectivo: "Efectivo", transferencia: "Transfer.", credito: "Crédito", pendiente: "Pendiente" };
// Qué es cada parte del punto de venta, dicho en corto (para «Más»).
const QUE_ES = { precios: "Los precios de hoy, por calibre", cobrar: "Notas a crédito y repartos por cobrar", gastos: "Lo que sale de la caja", nomina: "El pago de la gente de la bodega",
  compras: "Lo que se compró a proveedores", existencias: "Lo que hay y el conteo", personal: "Quién cobra en la caja y su PIN", resumen: "Cómo va la bodega",
  facturas: "Pedir factura de tickets", productos: "El catálogo y cómo se vende", clientes: "Los clientes y sus datos", negocio: "Lo que dice el ticket y pasar datos" };
const VACIA = { clienteId: CLIENTE_GENERAL.id, renglones: [], seLleva: false, quienLleva: "", pagaCon: "" };

export default function PuntoDeVenta({ data, add, upd, session: cuenta, onClose, onSalir }) {
  const hoy = today(), eventos = data.eventos || [];
  const puede = vendeEnBodega(cuenta);
  // La computadora ligada como caja (sólo la cuenta de la bodega la liga): aquí cobra quien puso su PIN.
  const [ligada, setLigada] = useState(() => leer(LLAVES.cajaBodega, null));
  const enCaja = puede && cuenta?.role === "bodega" && !cuenta?.vista && cajaLigada(ligada, cuenta);
  const [cobra, setCobraRaw] = useState(() => leer(LLAVES.cobraBodega, null));
  const setCobra = (v) => { setCobraRaw(v); guardar(LLAVES.cobraBodega, v); };
  const [, setTic] = useState(0);
  useEffect(() => { if (!enCaja) return; const t = setInterval(() => setTic(x => x + 1), 30000); return () => clearInterval(t); }, [enCaja]);
  const tocoLaCaja = () => { if (enCaja && cobra?.cajero && Date.now() - (cobra.ultimo || 0) > 20000) setCobra({ ...cobra, ultimo: Date.now() }); };
  const cobrando = enCaja && sigueCobrando(cobra) ? cobra.cajero : null;
  const session = cobrando ? conCajero(cuenta, cobrando) : cuenta;
  const desligar = () => { try { localStorage.removeItem(LLAVES.cajaBodega); localStorage.removeItem(LLAVES.cobraBodega); } catch { /* nada */ } setLigada(null); setCobraRaw(null); onSalir?.(); };
  const [tab, setTab] = useState(puede ? "vender" : "ventas");
  const [dice, setDice] = useState(""), [hecho, setHecho] = useState("");
  const sello = () => ({ eventos, quien: quienDe(session), cuando: new Date().toISOString(), fecha: hoy });
  const catalogo = useMemo(() => catalogoDeBodega(eventos), [eventos]);
  const clientes = useMemo(() => clientesDeBodega(eventos).filter(c => c.activo), [eventos]);
  const negocio = useMemo(() => negocioDe(eventos), [eventos]);
  const cambia = (t) => { setTab(t); setDice(""); setHecho(""); setMasAbierto(false); };
  const [masAbierto, setMasAbierto] = useState(false);

  const pestanas = [...(puede ? [["vender", "Vender"], ["precios", "Precios del día"]] : []), ["cobrar", "Por cobrar"], ...(puede ? [["gastos", "Gastos"], ["nomina", "Nómina"], ["compras", "Compras"]] : [["nomina", "Nómina"]]), ["existencias", "Existencias"], ["caja", "Caja"], ...(puede && !enCaja ? [["personal", "Personal de caja"]] : []), ["resumen", "Resumen"], ["ventas", "Ventas"], ["facturas", "Facturas"], ["productos", "Productos"], ["clientes", "Clientes"], ...(puede ? [["negocio", "Ticket"]] : [])];
  // Cancelar un hecho de la bodega (un cobro, un gasto, un retiro): con su porqué, y se queda a la vista.
  const cancelarHecho = async (evento, que) => {
    const motivo = await pedirTexto(`¿Por qué se cancela ${que}? Queda escrito con tu nombre; no se borra.`); if (!motivo || !motivo.trim()) return;
    const r = cancelarEvento(evento, { motivo: motivo.trim(), quien: quienDe(session), cuando: new Date().toISOString() });
    if (r.ok) { upd("eventos", r.evento); setHecho("Cancelado. Queda a la vista con su porqué."); } else avisar(r.dice);
  };
  if (enCaja && !cobrando) return (<div className="pos">
    <div className="top-bar no-print">{onClose && <button className="btn-ghost" onClick={onClose} aria-label="Regresar">‹</button>}<h2 style={{ flex: 1 }}>Punto de venta</h2></div>
    <div className="section-pad"><QuienCobra {...{ eventos, sello, add, llaveFallas: LLAVES.fallasCaja, onEntra: (c) => setCobra({ cajero: c, desde: Date.now(), ultimo: Date.now() }), onDesligar: desligar }} /></div>
  </div>);
  return (<div className="pos" onPointerDown={tocoLaCaja} onKeyDown={tocoLaCaja}>
    <div className="top-bar no-print">{onClose && <button className="btn-ghost" onClick={onClose} aria-label="Regresar">‹</button>}<h2 style={{ flex: 1 }}>Punto de venta</h2>{cobrando && <button className="btn btn-sm" style={{ width: "auto", minHeight: 40 }} aria-label={`Cobra ${cobrando.nombre}. Cambiar de persona`} onClick={() => setCobra(null)}>Cobra: {cobrando.nombre} · Cambiar</button>}{onSalir && <button className="btn btn-sm" style={{ width: "auto" }} onClick={onSalir}>Salir</button>}</div>
    <div className="section-pad">
      {/* Arriba sólo lo de todo el día (Luis, 17 dic: «son 10 pantallas dentro de cada una»): Vender, Caja y Ventas. Lo
          demás está en «Más», con su nombre y lo que hace; la que se abrió se dice en el botón. */}
      {(() => {
        const nombre = Object.fromEntries(pestanas);
        const arriba = ["vender", "caja", "ventas"].filter(v => nombre[v]);
        const demas = pestanas.filter(([v]) => !arriba.includes(v));
        const enMas = !arriba.includes(tab);
        return (<>
          <div className="tabs-pill no-print" role="tablist" aria-label="Partes del punto de venta">
            {arriba.map(v => <button key={v} role="tab" aria-selected={tab === v} className={`tab-pill${tab === v ? " active" : ""}`} onClick={() => cambia(v)}>{nombre[v]}</button>)}
            {demas.length > 0 && <button role="tab" aria-selected={enMas} aria-expanded={masAbierto} className={`tab-pill${enMas ? " active" : ""}`} onClick={() => setMasAbierto(x => !x)}>{enMas ? `${nombre[tab]} ▾` : "Más ▾"}</button>}
          </div>
          {masAbierto && (
            <div className="card no-print pos-mas" role="group" aria-label="Más del punto de venta">
              {demas.map(([v, lb]) => <button key={v} className={tab === v ? "on" : ""} onClick={() => cambia(v)}><b>{lb}</b><span>{QUE_ES[v] || ""}</span></button>)}
            </div>
          )}
        </>);
      })()}
      {hecho && <div className="card no-print" role="status" style={{ borderColor: "var(--safe)" }}><div className="text-sm">{hecho}</div></div>}
      {tab === "vender" && <Vender {...{ eventos, catalogo, clientes, negocio, hoy, add, sello, irA: cambia }} />}
      {tab === "precios" && <Precios {...{ eventos, hoy, add, sello, setHecho, dice, setDice }} />}
      {tab === "cobrar" && <PorCobrar {...{ eventos, hoy, add, sello, puede, setHecho, dice, setDice, cancelarHecho }} />}
      {tab === "gastos" && <Gastos {...{ eventos, hoy, add, sello, setHecho, dice, setDice, cancelarHecho }} />}
      {tab === "compras" && <Compras {...{ eventos, catalogo, hoy, add, sello, setHecho, dice, setDice, cancelarHecho }} />}
      {tab === "existencias" && <Existencias {...{ eventos, catalogo, hoy, add, sello, puede, setHecho, dice, setDice, cancelarHecho }} />}
      {tab === "caja" && <Caja {...{ eventos, hoy, add, sello, puede, setHecho, dice, setDice, cancelarHecho }} />}
      {tab === "caja" && <CobradoPorPersona {...{ eventos, hoy }} />}
      {tab === "personal" && <PersonalDeCaja {...{ eventos, sello, add, puedeLigar: cuenta?.role === "bodega" && !cuenta?.vista, ligada: cajaLigada(ligada, cuenta), llaveCaja: LLAVES.cajaBodega, cuenta, setHecho, dice, setDice }} />}
      {tab === "resumen" && <Resumen {...{ eventos, catalogo, hoy, add, sello, session, ingresos: data.ingresos, setHecho, dice, setDice, cancelarHecho }} />}
      {tab === "ventas" && <Ventas {...{ eventos, hoy, add, upd, sello, session, puede, negocio }} />}
      {tab === "nomina" && <NominaBodega {...{ eventos, negocio, hoy, add, sello, puede, setHecho, dice, setDice, cancelarHecho }} />}
      {tab === "facturas" && <FacturasBodega {...{ eventos, clientes, hoy, add, sello, puede, session, titulares: data.titulares, setHecho, dice, setDice, cancelarHecho }} />}
      {tab === "productos" && <Productos {...{ eventos, catalogo, hoy, add, sello, puede, setHecho, dice, setDice }} />}
      {tab === "clientes" && <Clientes {...{ eventos, clientes, add, sello, puede, setHecho, dice, setDice }} />}
      {tab === "negocio" && <Negocio {...{ eventos, negocio, add, sello, setHecho, dice, setDice }} />}
      {tab === "negocio" && session?.role === "admin" && <PasarDelPos {...{ eventos, add, sello, hoy, setHecho }} />}
      {tab === "negocio" && session?.role === "admin" && <LibrosDeExcel {...{ eventos, add, sello, setHecho }} />}
    </div>
  </div>);
}

// Lo que cobró cada quien HOY: de referencia (la caja es una sola y se cierra una vez). Sólo sale cuando cobró más de uno.
function CobradoPorPersona({ eventos, hoy }) {
  const l = porCajero(eventos, hoy);
  if (l.length < 2) return null;
  return (<div className="card" aria-label="Lo que cobró cada quien">
    <div className="card-title">Lo que cobró cada quien hoy</div>
    <div className="text-xs text-muted">De referencia: la caja es una sola y se cuenta una vez al cerrar.</div>
    {l.map(x => <div key={x.id} className="flex-b text-sm" style={{ padding: "4px 0" }}>
      <span><b>{x.nombre}</b> <span className="text-xs text-muted">· {x.tickets} {x.tickets === 1 ? "ticket" : "tickets"}{x.canceladas ? ` · ${x.canceladas} suyas canceladas` : ""}{x.cancelo ? ` · canceló ${x.cancelo}` : ""}</span></span>
      <span>{fmt(x.total)} <span className="text-xs text-muted">(efectivo {fmt(x.efectivo)})</span></span>
    </div>)}
  </div>);
}

// ── Vender ──────────────────────────────────────────────────────────────────
function Vender({ eventos, catalogo, clientes, negocio, hoy, add, sello, irA }) {
  const [v, setV] = useState(VACIA);
  const [q, setQ] = useState(""), [qc, setQc] = useState("");
  const [dice, setDice] = useState(""), [ticket, setTicket] = useState(null);
  const [espera, setEspera] = useState(() => leer(LLAVES.esperaBodega, []));
  const buscar = useRef(null), kilosDe = useRef({});
  const activos = catalogo.filter(p => p.activo);
  const cliente = v.clienteId === CLIENTE_GENERAL.id ? CLIENTE_GENERAL : clientes.find(c => c.id === v.clienteId) || CLIENTE_GENERAL;
  const vendidos = useMemo(() => masVendidos(eventos, hoy), [eventos, hoy]);
  const llevan = useMemo(() => repartidores(eventos), [eventos]);
  const suyos = useMemo(() => loDeSiempre(eventos, cliente.id, hoy), [eventos, cliente.id, hoy]);
  const orden = useMemo(() => {
    const lugar = (p) => { const i = suyos.indexOf(p.id); return i >= 0 ? i - 1000 : -(vendidos.get(p.id) || 0); };
    return [...activos].sort((a, b) => lugar(a) - lugar(b) || a.nombre.localeCompare(b.nombre));
  }, [activos, suyos, vendidos]);
  // Cómo se vende: un botón por producto («Ajo»), no uno por calibre ni por dueño. El orden es el de su artículo más vendido.
  const grupos = useMemo(() => { const lugar = new Map(orden.map((p, i) => [p.id, i])); return [...gruposDeVenta(activos)].sort((a, b) => Math.min(...a.ids.map(id => lugar.get(id))) - Math.min(...b.ids.map(id => lugar.get(id)))); }, [activos, orden]);
  const hay = useMemo(() => existenciasDeBodega(eventos, hoy), [eventos, hoy]);
  const aLaVista = q.trim() ? grupos.filter(g => coincide(q, g.nombre, g.categoria, ...g.variantes.map(x => `${g.nombre} ${x.variante}`))) : grupos;
  // A quién se le vende: los que más compran primero (aquí, y lo del programa anterior mientras siga fresco).
  const paraVender = useMemo(() => clientesParaVender(eventos, hoy), [eventos, hoy]);
  const deEste = cliente.id === CLIENTE_GENERAL.id ? null : paraVender.find(c => c.id === cliente.id) || null;
  const conHistoria = paraVender.filter(c => c.veces > 0 || c.compras > 0);
  const aLaMano = (qc.trim() ? paraVender.filter(c => coincide(qc, c.nombre, c.telefono)).slice(0, 12) : (conHistoria.length ? conHistoria : paraVender).slice(0, 6)).filter(c => c.id !== cliente.id);
  const esNuevo = qc.trim().length >= 2 && !paraVender.some(c => c.nombre.trim().toLowerCase() === qc.trim().toLowerCase());

  const hechos = v.renglones.map(r => { const producto = catalogo.find(p => p.id === r.productoId); const dia = precioEn(eventos, r.productoId, hoy); return { ...r, producto, dia, cuenta: renglonDe({ producto, kilos: r.kilos, precioDia: dia.precio, diferencia: r.diferencia ?? cliente.diferencia, precio: r.precio }) }; });
  const total = hechos.reduce((s, r) => sumarDinero(s, r.cuenta.importe || 0), 0);
  const cambio = v.pagaCon !== "" && Number(v.pagaCon) >= total ? sumarDinero(Number(v.pagaCon), -total) : null;

  const pon = (cambios) => { setV(x => ({ ...x, ...cambios })); setDice(""); };
  const ponRenglon = (i, cambios) => pon({ renglones: v.renglones.map((r, j) => (j === i ? { ...r, ...cambios } : r)) });
  // Al tocar un producto entra su calibre de siempre (el de ese cliente, o el más vendido) que todavía no esté en la
  // venta; si el calibre existe del rancho y comprado, entra el que dicen las existencias (se cambia en su renglón).
  const agregar = (g) => {
    const puestos = new Set(v.renglones.map(r => r.productoId)), lugar = (x) => Math.min(...x.ids.map(id => { const i = orden.findIndex(p => p.id === id); return i < 0 ? 9999 : i; }));
    const libres = g.variantes.filter(x => !x.ids.some(id => puestos.has(id))), cual = [...(libres.length ? libres : g.variantes)].sort((a, b) => lugar(a) - lugar(b))[0];
    const p = articuloPara(cual, origenPara(cual, hay).deRancho);
    if (!p) return;
    if (!puestos.has(p.id)) pon({ renglones: [...v.renglones, { productoId: p.id, kilos: "", diferencia: null, precio: null }] });
    setQ(""); setTicket(null);
    setTimeout(() => kilosDe.current[p.id]?.focus(), 30);
  };
  // Cambiar el calibre o el dueño de un renglón cambia el artículo: el precio vuelve a ser el suyo; los kilos se quedan.
  const cambiarArticulo = (i, p) => { if (!p || v.renglones.some((r, j) => j !== i && r.productoId === p.id)) { setDice(p ? `${nombreDeVenta(p)} ya está en la venta: súmale los kilos en su renglón.` : ""); return; } ponRenglon(i, { productoId: p.id, precio: null }); };
  const escogerCliente = (c) => { pon({ clienteId: c.id, seLleva: !!c.seLeLleva, renglones: v.renglones.map(r => ({ ...r, diferencia: null })) }); setQc(""); };
  // Un cliente que no está: se da de alta con el nombre tecleado y queda escogido (sus datos se completan en Clientes).
  const altaDeCliente = () => {
    const r = guardarCliente({ ...sello(), nombre: qc });
    if (!r.ok) { setDice(r.dice); return; }
    add("eventos", r.evento); escogerCliente({ id: r.evento.datos.clienteId, seLeLleva: false });
  };
  const moverDiferencia = (i, paso) => { const r = hechos[i], d = leerDiferencia(r.cuenta.diferencia); ponRenglon(i, { diferencia: { tipo: d.tipo, valor: d.valor + paso }, precio: null }); };
  const cambiarTipo = (i) => { const d = leerDiferencia(hechos[i].cuenta.diferencia); ponRenglon(i, { diferencia: { tipo: d.tipo === "%" ? "$" : "%", valor: 0 }, precio: null }); };

  const cobrar = (formaPago) => {
    const r = prepararVenta({ ...sello(), renglones: v.renglones, clienteId: v.clienteId, formaPago, entrega: v.seLleva ? "por_entregar" : "entregado", quienLleva: v.seLleva ? v.quienLleva : "", pagaCon: formaPago === "efectivo" ? v.pagaCon : "", aparato: aparatoDeAqui() });
    if (!r.ok) { setDice(r.dice); return; }
    add("eventos", r.evento);
    setTicket({ ...r.evento.datos, fecha: r.evento.fecha, cuando: r.evento.cuando, avisos: r.avisos });
    setV(VACIA); setDice(""); setQ("");
  };
  useEffect(() => {
    const tecla = (e) => { if (TECLAS[e.key] && v.renglones.length) { e.preventDefault(); cobrar(TECLAS[e.key]); } };
    window.addEventListener("keydown", tecla); return () => window.removeEventListener("keydown", tecla);
  });

  const dejarEnEspera = () => { const n = [...espera, { ...v, nombre: cliente.nombre, hora: new Date().toISOString() }]; setEspera(n); guardar(LLAVES.esperaBodega, n); setV(VACIA); setDice(""); };
  const retomar = (i) => { const x = espera[i], n = espera.filter((_, j) => j !== i); if (v.renglones.length) n.push({ ...v, nombre: cliente.nombre, hora: new Date().toISOString() }); setEspera(n); guardar(LLAVES.esperaBodega, n); setV({ ...VACIA, ...x }); setTicket(null); };

  if (!activos.length) return <div className="card"><div className="text-sm">Todavía no hay productos. Dalos de alta para poder vender.</div><button className="btn btn-accent" style={{ marginTop: 10 }} onClick={() => irA("productos")}>Ir a Productos</button></div>;

  return (<div className="pos-venta">
    {ticket && <TicketHecho venta={ticket} negocio={negocio} onOtra={() => { setTicket(null); setTimeout(() => buscar.current?.focus(), 30); }} />}
    {espera.length > 0 && <div className="pos-espera no-print" aria-label="Ventas en espera">{espera.map((x, i) => <button key={x.hora} className="btn btn-sm" onClick={() => retomar(i)}>En espera: {x.nombre} ({x.renglones.length})</button>)}</div>}

    <div className="card no-print" aria-label="Cliente">
      <div className="flex-b"><div><span className="text-xs text-muted">Cliente</span><div><b>{cliente.nombre}</b>{cliente.id !== CLIENTE_GENERAL.id && leerDiferencia(cliente.diferencia).valor !== 0 && <span className="text-xs text-muted"> · {diferenciaEnPalabras(cliente.diferencia)}</span>}</div>
          {cliente.id !== CLIENTE_GENERAL.id && (() => { const c = cuentasPorCobrar(eventos, hoy).find(x => x.clienteId === cliente.id); return c && c.debe > 0 && <div className="text-xs" aria-label="Lo que ya debe" style={{ color: "var(--gold)", fontWeight: 700 }}>Ya debe {fmt(c.debe)} · {c.notas.length} {c.notas.length === 1 ? "nota" : "notas"} · la más vieja {c.dias === 0 ? "es de hoy" : `tiene ${c.dias} ${c.dias === 1 ? "día" : "días"}`}</div>; })()}</div>
        {cliente.id !== CLIENTE_GENERAL.id && <button className="btn btn-sm" onClick={() => escogerCliente(CLIENTE_GENERAL)}>Cliente general</button>}</div>
      {deEste && (deEste.compras > 0 || deEste.suele.length > 0) && <div className="text-xs text-muted" aria-label="Lo que se sabe de este cliente" style={{ marginTop: 4 }}>
        {deEste.frecuente ? <b style={{ color: "var(--accent)" }}>Cliente frecuente</b> : deEste.veces > 0 ? "Compra de vez en cuando" : "Hace más de tres meses que no compra"}
        {deEste.veces > 0 && ` · ${deEste.veces} ${deEste.veces === 1 ? "compra" : "compras"} en tres meses`}{deEste.ultima && ` · la última, el ${diaConNombre(deEste.ultima)}`}
        {deEste.deAntes && deEste.suele.length > 0 && <div>Suele llevar: {deEste.suele.join(", ")} (del programa anterior)</div>}
      </div>}
      <input className="inp" type="search" autoComplete="off" enterKeyHint="search" placeholder="Buscar cliente o escribir uno nuevo…" aria-label="Buscar cliente" style={{ marginTop: 8 }} value={qc}
        onChange={e => setQc(e.target.value)} onKeyDown={e => { if (e.key === "Enter" && aLaMano[0]) { e.preventDefault(); escogerCliente(aLaMano[0]); } }} />
      <div className="pos-chips" role="group" aria-label={qc.trim() ? "Clientes que coinciden" : "Clientes que más compran"}>
        {aLaMano.map(c => <button key={c.id} className={`btn btn-sm${c.frecuente ? " pos-frecuente" : ""}`} title={c.veces > 0 ? `${c.veces} compras en tres meses` : undefined} onClick={() => escogerCliente(c)}>{c.nombre}</button>)}
        {esNuevo && <button className="btn btn-sm" onClick={altaDeCliente}>Dar de alta a «{qc.trim()}»</button>}
      </div>
      {qc.trim() && !aLaMano.length && !esNuevo && <div className="text-xs text-muted" style={{ marginTop: 6 }}>Ya es el cliente de esta venta.</div>}
    </div>

    <div className="card no-print" aria-label="Productos">
      {activos.length > 8 && <input ref={buscar} className="inp" type="search" autoComplete="off" enterKeyHint="search" placeholder="Buscar producto…" aria-label="Buscar producto" value={q}
        onChange={e => setQ(e.target.value)} onKeyDown={e => { if (e.key === "Enter" && aLaVista[0]) { e.preventDefault(); agregar(aLaVista[0]); } }} />}
      <div className="pos-productos">
        {aLaVista.slice(0, q.trim() ? 24 : 12).map(g => { const puesto = v.renglones.some(r => g.ids.includes(r.productoId)), uno = g.variantes.length === 1, d = uno ? precioEn(eventos, articuloPara(g.variantes[0], origenPara(g.variantes[0], hay).deRancho).id, hoy) : null;
          return <button key={g.clave} className={`pos-prod${puesto ? " puesto" : ""}`} onClick={() => agregar(g)} aria-label={`Agregar ${g.nombre}`}>
            <b>{g.nombre}</b><span>{!uno ? `${g.variantes.length} calibres` : d.precio == null ? "sin precio" : fmt(d.precio)}</span></button>; })}
      </div>
      {!q.trim() && aLaVista.length > 12 && <div className="text-xs text-muted" style={{ marginTop: 6 }}>Se ven los 12 que más se venden; busca para ver los otros {aLaVista.length - 12}.</div>}
    </div>

    {v.renglones.length > 0 && <div className="card no-print" aria-label="Lo que lleva">
      {hechos.map((r, i) => { const d = leerDiferencia(r.cuenta.diferencia), g = grupoDelArticulo(grupos, r.productoId), cal = varianteDelArticulo(g, r.productoId), o = origenPara(cal, hay), esDelRancho = r.producto?.clase === "rancho";
        return <div key={r.productoId} className="pos-renglon" aria-label={`Renglón de ${r.producto?.nombre}`}>
          <div className="flex-b"><b>{nombreDeVenta(r.producto)}</b><button className="btn-ghost" aria-label={`Quitar ${r.producto?.nombre}`} onClick={() => pon({ renglones: v.renglones.filter((_, j) => j !== i) })}>✕</button></div>
          {g && g.variantes.length > 1 && <div className="pos-chips" role="group" aria-label={`Calibre de ${g.nombre}`}>{g.variantes.map(x => <button key={x.variante} className={`btn btn-sm${x === cal ? " btn-accent" : ""}`} style={{ minHeight: 40 }} aria-pressed={x === cal} onClick={() => x !== cal && cambiarArticulo(i, articuloPara(x, origenPara(x, hay).deRancho))}>{x.variante || g.nombre}</button>)}</div>}
          {o.sePregunta && <label className="text-sm" style={{ display: "flex", alignItems: "center", gap: 8, minHeight: 40 }}><input type="checkbox" aria-label={`${nombreDeVenta(r.producto)} es de Agroselectos`} checked={esDelRancho} onChange={e => cambiarArticulo(i, articuloPara(cal, e.target.checked))} /> Es de Agroselectos (del rancho)
            {esDelRancho && o.aviso && <span className="text-xs" role="note" style={{ color: "var(--gold)" }}>{o.aviso} Si sí hay, sigue: después se cuenta.</span>}
            {!esDelRancho && o.hayDelRancho > 0 && <span className="text-xs text-muted">Hay {Number(o.hayDelRancho).toLocaleString("es-MX", { maximumFractionDigits: 1 })} kg de Agroselectos.</span>}</label>}
          <div className="pos-renglon-fila">
            <label className="text-xs">Kilos<input ref={el => { kilosDe.current[r.productoId] = el; }} className="inp" type="number" inputMode="decimal" step="any" aria-label={`Kilos de ${r.producto?.nombre}`} value={r.kilos}
              onChange={e => ponRenglon(i, { kilos: e.target.value })} onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); buscar.current?.focus(); } }} /></label>
            <label className="text-xs">Precio por kilo<input className="inp" type="number" inputMode="decimal" step="any" aria-label={`Precio de ${r.producto?.nombre}`} value={r.precio ?? (r.cuenta.precio ?? "")}
              onChange={e => ponRenglon(i, { precio: e.target.value === "" ? null : e.target.value })} /></label>
            <div className="pos-importe" aria-label={`Importe de ${r.producto?.nombre}`}>{r.cuenta.importe == null ? "—" : fmt(r.cuenta.importe)}</div>
          </div>
          <div className="pos-dif">
            <span className="text-xs text-muted">{r.dia.precio == null ? "Sin precio del día: escríbelo aquí o ponlo en Precios del día" : `Del día ${fmt(r.dia.precio)}${r.dia.deHoy ? "" : ` (desde el ${diaConNombre(r.dia.desde)})`} · ${diferenciaEnPalabras(r.cuenta.diferencia)}`}</span>
            {r.dia.precio != null && <span className="pos-dif-botones">
              <button className="btn btn-sm" aria-label={`Bajar el precio de ${r.producto?.nombre}`} onClick={() => moverDiferencia(i, -1)}>−1</button>
              <button className="btn btn-sm" aria-label={`Subir el precio de ${r.producto?.nombre}`} onClick={() => moverDiferencia(i, 1)}>+1</button>
              <button className="btn btn-sm" aria-label={`Cambiar entre pesos y porcentaje en ${r.producto?.nombre}`} onClick={() => cambiarTipo(i)}>{d.tipo === "%" ? "%" : "$"}</button>
            </span>}
          </div>
        </div>; })}
      <label className="pos-lleva text-sm"><input type="checkbox" checked={v.seLleva} onChange={e => pon({ seLleva: e.target.checked })} /> Se le lleva (queda por entregar)</label>
      {v.seLleva && <input className="inp" placeholder="¿Quién lo lleva?" aria-label="Quién lo lleva" value={v.quienLleva} onChange={e => pon({ quienLleva: e.target.value })} />}
      {v.seLleva && llevan.length > 0 && <div className="pos-chips" role="group" aria-label="Quién lo lleva, de un toque">{llevan.slice(0, 5).map(n => <button key={n} className={`btn btn-sm${v.quienLleva === n ? " btn-accent" : ""}`} aria-pressed={v.quienLleva === n} onClick={() => pon({ quienLleva: n })}>{n}</button>)}</div>}
    </div>}

    {v.renglones.length > 0 && <div className="card no-print" aria-label="Antes de cobrar">
      <div className="flex-b" style={{ gap: 8 }}>
        <label className="text-xs" style={{ flex: 1 }}>Paga con (opcional)<input className="inp" type="number" inputMode="decimal" aria-label="Paga con" value={v.pagaCon} onChange={e => pon({ pagaCon: e.target.value })} /></label>
        {cambio != null && <div className="text-sm" aria-label="Cambio">Cambio <b>{fmt(cambio)}</b></div>}
      </div>
      {cliente.id === CLIENTE_GENERAL.id && <div className="text-xs text-muted" style={{ marginTop: 6 }}>Crédito y pendiente piden escoger al cliente: al cliente general no se le puede cobrar después.</div>}
      <button className="btn btn-sm" style={{ marginTop: 8 }} onClick={dejarEnEspera}>Dejar en espera y atender a otro</button>
    </div>}

    {/* Cobrar va SIEMPRE a la vista, pegado abajo: el botón de la forma de pago cierra la venta. */}
    {v.renglones.length > 0 && <div className="captura no-print pos-cobro" aria-label="Cobrar">
      {dice && <div className="text-sm" role="alert" style={{ color: "var(--red)", marginBottom: 6 }}>{dice}</div>}
      <div className="flex-b"><span className="text-sm">Total</span><b className="pos-total" aria-label="Total de la venta">{fmt(total)}</b></div>
      <div className="pos-pagos pos-pagos-4">
        {Object.entries(FORMAS_DE_PAGO).map(([f, lb]) => <button key={f} className={`btn ${f === "efectivo" ? "btn-accent" : ""}`} aria-label={`Cobrar: ${lb}`} disabled={POR_COBRAR.includes(f) && cliente.id === CLIENTE_GENERAL.id}
          onClick={() => cobrar(f)}>{CORTAS[f]}<small>{TECLA_DE[f]}</small></button>)}
      </div>
    </div>}
  </div>);
}

// El ticket de la venta recién hecha (o de una anterior): se imprime o se comparte como texto.
function TicketHecho({ venta, negocio, onOtra, titulo = "Venta registrada" }) {
  const texto = ticketDe(venta, { ...negocio, fmt, hora: horaDe(venta.cuando) });
  const compartir = async () => {
    try { if (navigator.share) { await navigator.share({ title: `Ticket ${venta.folio}`, text: texto }); return; } } catch { /* la persona cerró el cuadro de compartir */ return; }
    try { await navigator.clipboard.writeText(texto); avisar("El ticket quedó copiado: pégalo en WhatsApp."); } catch { avisar("Este aparato no dejó copiar el ticket."); }
  };
  return (<div className="card" role="status" aria-label={titulo} style={{ borderColor: "var(--safe)" }}>
    <div className="flex-b no-print"><b>{titulo}</b><b>{fmt(venta.total)}</b></div>
    {(venta.avisos || []).map(a => <div key={a} className="text-xs no-print" style={{ color: "var(--gold)" }}>{a}</div>)}
    <PapelDeBodega texto={texto} nombre="Ticket" />
    <div className="pos-pagos no-print">
      <button className="btn" onClick={() => window.print()}>Imprimir</button>
      <button className="btn" onClick={compartir}>Mandar el ticket</button>
      {onOtra && <button className="btn btn-accent" onClick={onOtra}>Otra venta</button>}
    </div>
  </div>);
}

// ── Precios del día ─────────────────────────────────────────────────────────
function Precios({ eventos, hoy, add, sello, setHecho, dice, setDice }) {
  // Un renglón por calibre, no uno por dueño: el del rancho y el comprado del mismo calibre llevan el mismo precio.
  const tabla = preciosPorCalibre(preciosDelDia(eventos, hoy));
  const [nuevos, setNuevos] = useState({});
  const cambiados = tabla.filter(p => nuevos[p.clave] != null && nuevos[p.clave] !== "" && (Number(nuevos[p.clave]) !== p.precio || p.distintos));
  const guardarTodos = () => {
    const hechos = []; let ev = eventos;
    for (const p of cambiados) for (const id of p.ids) { const r = ponerPrecio({ ...sello(), eventos: ev, productoId: id, precio: nuevos[p.clave] }); if (!r.ok && !r.igual) { setDice(r.dice); return; } if (r.ok) { hechos.push(r.evento); ev = [...ev, r.evento]; } }
    hechos.forEach(e => add("eventos", e)); setNuevos({}); setDice(""); setHecho(`Precio de hoy puesto en ${cambiados.length} producto${cambiados.length === 1 ? "" : "s"}. Lo ya vendido se queda con el precio al que se vendió.`);
  };
  if (!tabla.length) return <div className="card"><div className="text-sm">Todavía no hay productos activos.</div></div>;
  return (<div className="card captura" aria-label="Precios del día">
    <div className="card-title">Precios de hoy, {diaConNombre(hoy)}</div>
    <div className="text-xs text-muted" style={{ marginBottom: 8 }}>Cambia sólo los que se movieron; los demás siguen con el precio que traían. Cada cambio queda guardado con su fecha.</div>
    {tabla.map(p => <div key={p.clave} className="pos-precio-fila">
      <div><b>{p.nombre}</b><div className="text-xs text-muted">{p.distintos ? `El de Agroselectos y el comprado traen precios distintos (${p.precios.map(x => (x.precio == null ? "sin precio" : fmt(x.precio))).join(" y ")}): al poner uno aquí quedan iguales` : p.precio == null ? "Sin precio todavía" : `${fmt(p.precio)} por kilo${p.deHoy ? " · puesto hoy" : ` · desde el ${diaConNombre(p.desde)}`}`}</div></div>
      <input className="inp" type="number" inputMode="decimal" step="any" placeholder={p.precio == null ? "Precio" : String(p.precio)} aria-label={`Precio de hoy de ${p.nombre}`} value={nuevos[p.clave] ?? ""} onChange={e => { setNuevos({ ...nuevos, [p.clave]: e.target.value }); setDice(""); setHecho(""); }} />
    </div>)}
    <div className="captura-pie">{dice && <div className="text-sm" role="alert" style={{ color: "var(--red)" }}>{dice}</div>}
      <button className="btn btn-accent" disabled={!cambiados.length} onClick={guardarTodos}>{cambiados.length ? `Guardar ${cambiados.length} precio${cambiados.length === 1 ? "" : "s"}` : "Guardar precios"}</button></div>
  </div>);
}

// ── Ventas del día ──────────────────────────────────────────────────────────
function Ventas({ eventos, hoy, add, upd, sello, session, puede, negocio }) {
  const [dia, setDia] = useState(hoy), [abierta, setAbierta] = useState(null);
  // Buscar en el historial: por cliente (o folio) y entre dos fechas. Lo del día sigue siendo lo que se ve al entrar.
  const [b, setB] = useState(null), [forma, setForma] = useState(null);
  const hallados = useMemo(() => (b ? ventasDe(eventos, { desde: b.desde, hasta: b.hasta }).filter(x => !b.q.trim() || coincide(b.q, x.cliente, x.folio)).reverse() : []), [eventos, b]);
  const totalHallado = hallados.filter(x => !x.cancelada).reduce((t, x) => sumarDinero(t, x.total), 0);
  const lista = b ? hallados.slice(0, 150) : ventasDe(eventos, { desde: dia, hasta: dia }).reverse(), r = resumenDeVentas(eventos, dia);
  const corregirForma = async (x, f) => {
    const motivo = await pedirTexto(`El ticket ${x.folio} pasa de ${FORMAS_DE_PAGO[x.formaPago].toLowerCase()} a ${FORMAS_DE_PAGO[f].toLowerCase()}. ¿Por qué? Queda escrito con tu nombre.`); if (!motivo || !motivo.trim()) return;
    const c = corregirFormaDePago({ ...sello(), ventaId: x.id, formaPago: f, motivo });
    if (c.ok) { add("eventos", c.evento); setForma(null); } else avisar(c.dice);
  };
  const cancelar = async (venta) => {
    const previo = cancelarVenta(venta._evento, { eventos, motivo: "por decir", quien: quienDe(session), cuando: new Date().toISOString() }); if (!previo.ok) { avisar(previo.dice); return; }
    const factura = facturaDeVentas(eventos).get(venta.id);
    const motivo = await pedirTexto(`${factura ? `OJO: este ticket ya está en una factura ${factura.estado === "hecha" ? "hecha" : "pedida"}; avísale a quien factura. ` : ""}¿Por qué se cancela el ticket ${venta.folio}? Queda escrito con tu nombre; la venta no se borra.`); if (!motivo || !motivo.trim()) return;
    const x = cancelarVenta(venta._evento, { eventos, motivo, quien: quienDe(session), cuando: new Date().toISOString() });
    if (x.ok) upd("eventos", x.evento); else avisar(x.dice);
  };
  const porEntregar = new Set(ventasPorEntregar(eventos).map(x => x.id));
  const marcarEntregada = (x) => { const e = entregar({ ...sello(), ventaId: x.id }); if (e.ok) add("eventos", e.evento); else avisar(e.dice); };
  return (<>
    <div className="card no-print" aria-label="Buscar ventas">
      {!b ? <button className="acc-link" onClick={() => { setB({ q: "", desde: sumarDias(hoy, -30), hasta: hoy }); setAbierta(null); }}>Buscar ventas de un cliente o de otras fechas</button> : <>
        <input className="inp" type="search" autoComplete="off" placeholder="Cliente o folio…" aria-label="Buscar por cliente o folio" value={b.q} onChange={e => setB({ ...b, q: e.target.value })} />
        <div className="flex" style={{ gap: 6 }}><label className="text-xs" style={{ flex: 1 }}>Desde<input className="inp" type="date" aria-label="Ventas desde" max={b.hasta} value={b.desde} onChange={e => setB({ ...b, desde: e.target.value })} /></label>
          <label className="text-xs" style={{ flex: 1 }}>Hasta<input className="inp" type="date" aria-label="Ventas hasta" max={hoy} value={b.hasta} onChange={e => setB({ ...b, hasta: e.target.value })} /></label></div>
        <div className="flex-b text-sm" style={{ marginTop: 6 }}><span aria-label="Ventas encontradas">{hallados.length} {hallados.length === 1 ? "venta" : "ventas"}{hallados.length > 150 ? " (se enseñan las 150 más nuevas)" : ""}</span><b>{fmt(totalHallado)}</b></div>
        <button className="acc-link" onClick={() => setB(null)}>Volver a las ventas del día</button>
      </>}
    </div>
    {!b && <div className="card no-print">
      <div className="flex-b"><button className="btn btn-sm" aria-label="Día anterior" onClick={() => { setDia(sumarDias(dia, -1)); setAbierta(null); }}>‹</button>
        <b>{dia === hoy ? "Hoy, " : ""}{diaConNombre(dia)}</b>
        <button className="btn btn-sm" aria-label="Día siguiente" disabled={dia >= hoy} onClick={() => { setDia(sumarDias(dia, 1)); setAbierta(null); }}>›</button></div>
      {!r.tickets && !r.canceladas ? <div className="text-sm text-muted" style={{ marginTop: 8 }}>No hay ventas registradas ese día.</div> : <>
        <div className="flex-b" style={{ marginTop: 8 }}><span className="text-sm">{r.tickets} ticket{r.tickets === 1 ? "" : "s"} · {r.kilos} kg</span><b aria-label="Vendido en el día">{fmt(r.total)}</b></div>
        {Object.entries(FORMAS_DE_PAGO).filter(([f]) => r.porForma[f]).map(([f, lb]) => <div key={f} className="flex-b text-sm"><span>{lb}</span><span>{fmt(r.porForma[f])}</span></div>)}
        <div className="text-xs text-muted" style={{ marginTop: 6 }}>Producto del rancho {fmt(r.porClase.rancho)} · de terceros {fmt(r.porClase.terceros)}{r.canceladas ? ` · ${r.canceladas} cancelada${r.canceladas === 1 ? "" : "s"}` : ""}</div>
        {(r.porCobrar.length > 0 || r.porEntregar.length > 0) && <div className="text-xs" style={{ marginTop: 6 }}>{r.porCobrar.length > 0 && <>Por cobrar: {r.porCobrar.length} ({fmt(r.porCobrar.reduce((s, x) => sumarDinero(s, x.total), 0))}). </>}{r.porEntregar.length > 0 && <>Por entregar: {r.porEntregar.length}.</>}</div>}
      </>}
    </div>}
    {lista.map(x => <div key={x.id} className="card" aria-label={`Ticket ${x.folio}`} style={x.cancelada ? { opacity: 0.6 } : undefined}>
      <div className="flex-b no-print"><span style={x.cancelada ? { textDecoration: "line-through" } : undefined}><b>{x.folio}</b> · {b ? `${diaConNombre(x.fecha)} ` : ""}{horaDe(x.cuando)} · {x.cliente}</span><b>{fmt(x.total)}</b></div>
      <div className="text-xs text-muted no-print">{FORMAS_DE_PAGO[x.formaPago]}{x.entrega === "por_entregar" ? (porEntregar.has(x.id) ? ` · por entregar${x.quienLleva ? " (" + x.quienLleva + ")" : ""}` : " · ya se entregó") : ""} · {x.quien}{x.cancelada ? ` · CANCELADA: ${x.motivo}` : ""}{x.formaCorregida ? ` · se corrigió (antes ${FORMAS_DE_PAGO[x.formaCorregida.antes].toLowerCase()}): ${x.formaCorregida.motivo}` : ""}</div>
      <div className="pos-chips no-print">
        <button className="btn btn-sm" aria-expanded={abierta === x.id} onClick={() => setAbierta(abierta === x.id ? null : x.id)}>{abierta === x.id ? "Ocultar" : "Ver ticket"}</button>
        {puede && porEntregar.has(x.id) && <button className="btn btn-sm btn-accent" aria-label={`Marcar entregado el ticket ${x.folio}`} onClick={() => marcarEntregada(x)}>Ya se entregó</button>}
        {puede && !x.cancelada && x.fecha === hoy && <button className="btn btn-sm" aria-label={`Corregir cómo se pagó el ticket ${x.folio}`} aria-expanded={forma === x.id} onClick={() => setForma(forma === x.id ? null : x.id)}>Corregir el pago</button>}
        {puede && !x.cancelada && <button className="btn btn-sm" aria-label={`Cancelar el ticket ${x.folio}`} onClick={() => cancelar(x)}>Cancelar</button>}
      </div>
      {forma === x.id && <div className="pos-chips no-print" role="group" aria-label="Cómo se pagó de verdad">{Object.entries(FORMAS_DE_PAGO).filter(([f]) => f !== x.formaPago).map(([f, lb]) => <button key={f} className="btn btn-sm" onClick={() => corregirForma(x, f)}>{lb}</button>)}</div>}
      {abierta === x.id && <TicketHecho venta={x} negocio={negocio} titulo={`Ticket ${x.folio}`} />}
    </div>)}
  </>);
}

// El reporte del día: el mismo de la Caja, en texto, para mandarlo al grupo o imprimirlo.
function ReporteDelDia({ eventos, hoy }) {
  const [ver, setVer] = useState(false), negocio = negocioDe(eventos);
  const texto = ver ? reporteDelDia(eventos, hoy, { negocio: negocio.negocio, dinero: fmt, dia: diaConNombre }).join("\n") : "";
  const mandar = async () => { try { if (navigator.share) { await navigator.share({ title: "Reporte del día", text: texto }); return; } } catch { return; } try { await navigator.clipboard.writeText(texto); avisar("El reporte quedó copiado: pégalo en el grupo."); } catch { avisar("Este aparato no dejó copiarlo: está completo aquí."); } };
  return (<div className="card" aria-label="Reporte del día">
    <div className="flex-b no-print"><div className="card-title" style={{ margin: 0 }}>Reporte del día</div><button className="btn btn-sm" style={{ width: "auto" }} onClick={() => setVer(v => !v)}>{ver ? "Cerrar" : "Verlo"}</button></div>
    {ver && <><PapelDeBodega texto={texto} nombre="El reporte del día" />
      <div className="flex no-print" style={{ gap: 6, marginTop: 8 }}><button className="btn" onClick={mandar}>Mandar</button><button className="btn" onClick={() => window.print()}>Imprimir</button></div></>}
  </div>);
}

// ── Por cobrar ──────────────────────────────────────────────────────────────
// LO QUE SE HA COBRADO (22 dic): un cobro mal capturado no tenía dónde cancelarse. Se cancela con su porqué, se queda
// tachado y lo que tapaba se vuelve a deber.
function CobrosRecientes({ eventos, hoy, puede, cancelarHecho }) {
  const [abierto, setAbierto] = useState(false), [todos, setTodos] = useState(false);
  const lista = useMemo(() => cobrosDe(eventos, { desde: sumarDias(hoy, -60) }).reverse(), [eventos, hoy]);
  if (!lista.length) return null;
  return <div className="card" aria-label="Cobros recientes">
    <button className="acc-link" aria-expanded={abierto} onClick={() => setAbierto(!abierto)}>{abierto ? "Ocultar los cobros" : `Ver los cobros de los últimos 60 días (${lista.length})`}</button>
    {abierto && <>
      <div className="text-xs text-muted">Si un cobro se anotó mal, se cancela y sus notas se vuelven a deber.</div>
      {(todos ? lista : lista.slice(0, 15)).map(c => <div key={c.id} style={{ borderTop: "1px solid var(--border)", padding: "6px 0" }}>
        <div className="flex-b text-sm" style={c.cancelado ? { textDecoration: "line-through", opacity: .6 } : undefined}><span>{c.cliente} · {MEDIOS_DE_COBRO[c.medio]}</span><b>{fmt(c.monto)}</b></div>
        <div className="flex-b text-xs text-muted" style={{ gap: 8 }}><span>{diaConNombre(c.fecha)} · {(c.partes || []).map(p => p.folio).join(", ")} · {c.quien}{c.cancelado ? ` · Cancelado: ${c.motivo}` : ""}</span>
          {puede && !c.cancelado && <button className="btn btn-sm" style={{ width: "auto" }} aria-label={`Cancelar el cobro a ${c.cliente} de ${fmt(c.monto)}`} onClick={() => cancelarHecho(c._evento, `el cobro de ${fmt(c.monto)} a ${c.cliente}`)}>Cancelar</button>}</div>
      </div>)}
      {!todos && lista.length > 15 && <button className="acc-link" onClick={() => setTodos(true)}>Ver los {lista.length}</button>}
    </>}
  </div>;
}
function PorCobrar({ eventos, hoy, add, sello, puede, setHecho, dice, setDice, cancelarHecho }) {
  const [orden, setOrden] = useState("antiguedad");
  const cuentas = ordenDeCobranza(cuentasPorCobrar(eventos, hoy), orden), total = cuentas.reduce((s, c) => sumarDinero(s, c.debe), 0);
  const aviso = avisoDeLoDeAntes(eventos)?.dice || "";
  const [f, setF] = useState(null);
  const guardar_ = () => {
    const r = cobrar({ ...sello(), hoy, clienteId: f.clienteId, ventaIds: f.todas ? null : f.ventaIds, monto: f.monto, medio: f.medio });
    if (!r.ok) { setDice(r.dice); return; }
    add("eventos", r.evento); setF(null); setDice(""); setHecho(`Cobrado: ${fmt(r.evento.datos.monto)} de ${r.evento.datos.cliente} en ${MEDIOS_DE_COBRO[r.evento.datos.medio].toLowerCase()}, a ${r.evento.datos.partes.length} nota${r.evento.datos.partes.length === 1 ? "" : "s"}.`);
  };
  const estado = (c) => `Estado de cuenta de ${c.cliente}\n${c.notas.map(v => `${v.fecha}  ${v.folio}  ${fmt(v.falta)}${v.cobrado ? ` (de ${fmt(v.total)})` : ""}`).join("\n")}\nTOTAL ${fmt(c.debe)}`;
  const mandar = async (c) => { const t = estado(c); try { if (navigator.share) { await navigator.share({ title: `Estado de cuenta de ${c.cliente}`, text: t }); return; } } catch { return; } try { await navigator.clipboard.writeText(t); avisar("El estado de cuenta quedó copiado: pégalo en WhatsApp."); } catch { avisar("Este aparato no dejó copiarlo."); } };
  const reparto = enReparto(eventos, hoy);
  const regreso = (v, como) => {
    const r = regresoDelReparto({ ...sello(), hoy, ventaId: v.id, como });
    if (!r.ok) { setDice(r.dice); return; }
    for (const e of r.eventos) add("eventos", e);
    setDice(""); setHecho(r.cobrado ? `Entregado y cobrado: ${fmt(r.cobrado)} de ${v.cliente} (${como === "efectivo" ? "efectivo, ya está en la caja" : "transferencia"}).` : como === "credito" && v.falta > 0 ? `Entregado. ${v.cliente} firmó: ${fmt(v.falta)} quedan a crédito.` : `Entregado el pedido de ${v.cliente}.`);
  };
  const enRepartoCard = reparto.length > 0 && <div className="card" aria-label="En reparto">
    <div className="card-title">En reparto</div>
    <div className="text-xs text-muted">Pedidos que salieron y no han regresado. Al volver, un toque dice cómo quedó.</div>
    {reparto.map(v => <div key={v.id} aria-label={`Pedido ${v.folio}`} style={{ borderTop: "1px solid var(--border)", padding: "8px 0" }}>
      <div className="flex-b text-sm"><span><b>{v.cliente}</b>{v.quienLleva ? ` · lo lleva ${v.quienLleva}` : ""}</span><b>{fmt(v.total)}</b></div>
      <div className="text-xs text-muted">{v.folio} · {v.falta > 0.004 ? `falta cobrar ${fmt(v.falta)}` : "ya pagado"}</div>
      {puede && <div className="pos-chips" style={{ marginTop: 6 }}>{v.falta > 0.004
        ? Object.entries(REGRESOS).map(([k, lb]) => <button key={k} className="btn btn-sm" style={{ minHeight: 40 }} onClick={() => regreso(v, k)}>{lb}</button>)
        : <button className="btn btn-sm" style={{ minHeight: 40 }} onClick={() => regreso(v, "")}>Ya se entregó</button>}</div>}
    </div>)}
    {dice && <div className="text-sm" role="alert" style={{ color: "var(--red)" }}>{dice}</div>}
  </div>;
  if (!cuentas.length) return <>{enRepartoCard}<div className="card"><div className="text-sm">Nadie debe nada: no hay notas a crédito ni pendientes de pago.</div></div><CobrosRecientes {...{ eventos, hoy, puede, cancelarHecho }} /></>;
  return (<>
    {enRepartoCard}
    {aviso && <div className="card" role="note" aria-label="Lo de antes por poner al día" style={{ borderLeft: "4px solid var(--gold)" }}><div className="text-sm">{aviso}</div></div>}
    <div className="card"><div className="flex-b"><span className="text-sm">{cuentas.length} cliente{cuentas.length === 1 ? "" : "s"} deben</span><b aria-label="Total por cobrar">{fmt(total)}</b></div>
      {cuentas.length > 1 && <div className="tabs-pill" role="group" aria-label="Orden de la cobranza" style={{ marginTop: 8 }}>{[["antiguedad", "Lo más viejo primero"], ["importe", "Lo que más deben"]].map(([k, lb]) => <button key={k} className={`tab-pill${orden === k ? " active" : ""}`} aria-pressed={orden === k} onClick={() => setOrden(k)}>{lb}</button>)}</div>}</div>
    {cuentas.map(c => { const abierto = f?.clienteId === c.clienteId, escogido = abierto && !f.todas ? c.notas.filter(v => f.ventaIds.includes(v.id)).reduce((s, v) => sumarDinero(s, v.falta), 0) : c.debe;
      return <div key={c.clienteId} className="card" aria-label={`Cuenta de ${c.cliente}`}>
        <div className="flex-b"><b>{c.cliente}</b><b>{fmt(c.debe)}</b></div>
        <div className="text-xs text-muted">{c.notas.length} nota{c.notas.length === 1 ? "" : "s"} · la más vieja es del {diaConNombre(c.masVieja)}{c.dias > 0 ? ` (hace ${c.dias} día${c.dias === 1 ? "" : "s"})` : " (hoy)"}</div>
        {c.notas.map(v => <label key={v.id} className="flex-b text-sm pos-nota"><span>{abierto && <input type="checkbox" aria-label={`Cobrar la nota ${v.folio}`} checked={f.todas || f.ventaIds.includes(v.id)} onChange={e => { const ids = (f.todas ? c.notas.map(x => x.id) : f.ventaIds).filter(x => x !== v.id).concat(e.target.checked ? [v.id] : []); const suma = c.notas.filter(x => ids.includes(x.id)).reduce((s, x) => sumarDinero(s, x.falta), 0); setF({ ...f, todas: false, ventaIds: ids, monto: String(suma) }); setDice(""); }} />} {diaConNombre(v.fecha)} · {v.folio}</span><span>{fmt(v.falta)}{v.cobrado ? <span className="text-xs text-muted"> de {fmt(v.total)}</span> : null}</span></label>)}
        {!abierto && <div className="flex" style={{ gap: 6, marginTop: 8 }}>
          {puede && <button className="btn btn-sm btn-accent" onClick={() => { setF({ clienteId: c.clienteId, todas: true, ventaIds: [], monto: String(c.debe), medio: "transferencia" }); setDice(""); setHecho(""); }}>Cobrar</button>}
          <button className="btn btn-sm" onClick={() => mandar(c)}>Mandar su estado de cuenta</button></div>}
        {abierto && <div className="captura" style={{ marginTop: 8 }}>
          <label className="text-sm">¿Cuánto pagó? (debe {fmt(escogido)} de lo marcado)<input className="inp" type="number" inputMode="decimal" step="any" aria-label="Importe del cobro" value={f.monto} onChange={e => { setF({ ...f, monto: e.target.value }); setDice(""); }} /></label>
          <div className="text-xs text-muted">Si paga menos, queda como abono a la nota más vieja.</div>
          <div className="captura-pie">{dice && <div className="text-sm" role="alert" style={{ color: "var(--red)" }}>{dice}</div>}
            <div className="pos-chips">{Object.entries(MEDIOS_DE_COBRO).map(([m, lb]) => <button key={m} className={`btn btn-sm${f.medio === m ? " btn-accent" : ""}`} aria-pressed={f.medio === m} onClick={() => setF({ ...f, medio: m })}>{lb}</button>)}</div>
            <div className="flex" style={{ gap: 6, marginTop: 6 }}><button className="btn btn-sm" onClick={() => { setF(null); setDice(""); }}>No</button><button className="btn btn-accent" onClick={guardar_}>Guardar el cobro</button></div></div>
        </div>}
      </div>; })}
    <CobrosRecientes {...{ eventos, hoy, puede, cancelarHecho }} />
  </>);
}

// ── Gastos ──────────────────────────────────────────────────────────────────
function Gastos({ eventos, hoy, add, sello, setHecho, dice, setDice, cancelarHecho }) {
  const VACIO = { categoria: "", libre: false, monto: "", origen: "caja", comentario: "", comprobante: "", pagado: true, quienPuso: "" };
  const [f, setF] = useState(VACIO), [desde, setDesde] = useState(sumarDias(hoy, -6)), [busca, setBusca] = useState(""), [acomodar, setAcomodar] = useState(false);
  const ultimo = ultimoGasto(eventos), quitadas = categoriasQuitadas(eventos);
  const igualQueLaUltima = () => { setF({ ...VACIO, categoria: ultimo.categoria, libre: false, monto: String(ultimo.monto), origen: ultimo.origen || "caja", comentario: ultimo.comentario || "", quienPuso: ultimo.quienPuso || "" }); setDice(""); };
  const cambiarCategoria = (c, quitada) => { const x = quitarCategoria({ ...sello(), eventos, categoria: c, quitada }); if (!x.ok) { setDice(x.dice); return; } add("eventos", x.evento); if (quitada && f.categoria === c) setF({ ...f, categoria: "" }); setHecho(quitada ? `"${c}" ya no sale en los botones. Sus gastos siguen igual.` : `"${c}" volvió a los botones.`); };
  const categorias = categoriasDeGasto(eventos), r = resumenDeGastos(eventos, desde, hoy), lista = gastosDe(eventos, { desde, hasta: hoy }).reverse().filter(g => !busca.trim() || coincide(busca, g.categoria, g.comentario, g.quienPuso));
  const guardar_ = () => {
    const x = registrarGasto({ ...sello(), ...f });
    if (!x.ok) { setDice(x.dice); return; }
    add("eventos", x.evento); setF(VACIO); setDice(""); setHecho(`Gasto anotado: ${x.evento.datos.categoria}, ${fmt(x.evento.datos.monto)}${x.evento.datos.origen === "caja" ? ". Ya bajó de lo esperado en la caja." : "."}`);
  };
  return (<>
    <div className="card captura" aria-label="Registrar un gasto">
      <div className="flex-b"><div className="card-title" style={{ marginBottom: 0 }}>Registrar un gasto</div>
        <button className="btn btn-sm" style={{ width: "auto" }} aria-pressed={acomodar} onClick={() => setAcomodar(!acomodar)}>{acomodar ? "Listo" : "Acomodar categorías"}</button></div>
      {ultimo && !acomodar && <button className="btn btn-sm" style={{ marginTop: 8 }} aria-label="Igual que la última vez" onClick={igualQueLaUltima}>Igual que la última vez: {ultimo.categoria}, {fmt(ultimo.monto)}</button>}
      {acomodar && <div role="group" aria-label="Acomodar categorías" style={{ marginTop: 8 }}>
        <div className="text-xs text-muted">Quitar una categoría sólo la saca de los botones: sus gastos siguen igual y se puede volver a poner.</div>
        {categorias.map(c => <div key={c} className="flex-b text-sm" style={{ padding: "4px 0" }}><span>{c}</span><button className="btn btn-sm" style={{ width: "auto" }} aria-label={`Quitar ${c}`} onClick={() => cambiarCategoria(c, true)}>Quitar</button></div>)}
        {quitadas.length > 0 && <div className="text-xs text-muted" style={{ fontWeight: 700, marginTop: 8 }}>QUITADAS</div>}
        {quitadas.map(c => <div key={c} className="flex-b text-sm" style={{ padding: "4px 0" }}><span className="text-muted">{c}</span><button className="btn btn-sm" style={{ width: "auto" }} aria-label={`Volver a poner ${c}`} onClick={() => cambiarCategoria(c, false)}>Volver a poner</button></div>)}
      </div>}
      <div className="pos-chips" role="group" aria-label="Categoría del gasto">
        {categorias.slice(0, 9).map(c => <button key={c} className={`btn btn-sm${!f.libre && f.categoria === c ? " btn-accent" : ""}`} aria-pressed={!f.libre && f.categoria === c} onClick={() => { setF({ ...f, categoria: c, libre: false }); setDice(""); }}>{c}</button>)}
        <button className={`btn btn-sm${f.libre ? " btn-accent" : ""}`} aria-pressed={f.libre} onClick={() => setF({ ...f, categoria: "", libre: true })}>Otra…</button>
      </div>
      {f.libre && <label className="text-sm">¿En qué se gastó?<input className="inp" aria-label="Otra categoría" value={f.categoria} onChange={e => setF({ ...f, categoria: e.target.value })} /></label>}
      <label className="text-sm">¿Cuánto?<input className="inp" type="number" inputMode="decimal" step="any" aria-label="Importe del gasto" value={f.monto} onChange={e => { setF({ ...f, monto: e.target.value }); setDice(""); }} /></label>
      <div className="text-sm" style={{ marginTop: 6 }}>¿De dónde salió?</div>
      <div className="pos-chips">{Object.entries(ORIGENES_DE_GASTO).map(([o, lb]) => <button key={o} className={`btn btn-sm${f.origen === o ? " btn-accent" : ""}`} aria-pressed={f.origen === o} onClick={() => setF({ ...f, origen: o })}>{lb}</button>)}</div>
      {f.origen === "otro" && <label className="text-sm">¿Quién lo puso?<input className="inp" aria-label="Quién puso el dinero" value={f.quienPuso} onChange={e => setF({ ...f, quienPuso: e.target.value })} /></label>}
      <label className="text-sm">Comentario (opcional)<input className="inp" aria-label="Comentario del gasto" value={f.comentario} onChange={e => setF({ ...f, comentario: e.target.value })} /></label>
      <div className="flex" style={{ gap: 8, alignItems: "center", marginTop: 6 }}>
        <label className="btn btn-sm" style={{ width: "auto" }}>{f.comprobante ? "Cambiar la foto" : "Foto del comprobante"}<input type="file" accept="image/*" capture="environment" aria-label="Foto del comprobante" style={{ display: "none" }} onChange={async e => { const fl = e.target.files?.[0]; if (fl) setF({ ...f, comprobante: await leerFoto(fl) }); }} /></label>
        <label className="pos-lleva text-sm" style={{ marginTop: 0 }}><input type="checkbox" checked={!f.pagado} onChange={e => setF({ ...f, pagado: !e.target.checked })} /> Todavía no se paga</label>
      </div>
      <div className="captura-pie">{dice && <div className="text-sm" role="alert" style={{ color: "var(--red)" }}>{dice}</div>}
        <button className="btn btn-accent" onClick={guardar_}>Guardar el gasto</button></div>
    </div>
    <div className="card" aria-label="Reporte de gastos">
      <div className="flex-b"><div className="card-title" style={{ marginBottom: 0 }}>Gastos</div>
        <select className="inp" style={{ width: "auto", padding: "6px 10px" }} aria-label="Desde cuándo" value={desde} onChange={e => setDesde(e.target.value)}>
          <option value={hoy}>Hoy</option><option value={sumarDias(hoy, -6)}>Últimos 7 días</option><option value={sumarDias(hoy, -29)}>Últimos 30 días</option></select></div>
      {!r.movimientos ? <div className="text-sm text-muted" style={{ marginTop: 8 }}>No hay gastos anotados en esos días.</div> : <>
        <div className="flex-b" style={{ marginTop: 8 }}><span className="text-sm">{r.movimientos} movimiento{r.movimientos === 1 ? "" : "s"}</span><b aria-label="Total de gastos">{fmt(r.total)}</b></div>
        <div className="text-xs text-muted">Salió de la caja {fmt(r.deCaja)}{r.pendiente ? ` · pendiente de pagar ${fmt(r.pendiente)}` : ""}</div>
        {r.porCategoria.map(c => <div key={c.categoria} className="flex-b text-sm" style={{ padding: "3px 0" }}><span>{c.categoria} <span className="text-xs text-muted">({c.movimientos})</span></span><span>{fmt(c.total)}</span></div>)}
      </>}
    </div>
    <input className="inp" type="search" autoComplete="off" placeholder="Buscar en los gastos…" aria-label="Buscar en los gastos" style={{ marginBottom: 8 }} value={busca} onChange={e => setBusca(e.target.value)} />
    {lista.map(g => <div key={g.id} className="card" aria-label={`Gasto ${g.categoria} de ${g.fecha}`} style={g.cancelado ? { opacity: 0.6 } : undefined}>
      <div className="flex-b"><span style={g.cancelado ? { textDecoration: "line-through" } : undefined}><b>{g.categoria}</b> · {diaConNombre(g.fecha)}</span><b>{fmt(g.monto)}</b></div>
      <div className="text-xs text-muted">{ORIGENES_DE_GASTO[g.origen]}{g.quienPuso ? ` (${g.quienPuso})` : ""}{g.pagado ? "" : " · sin pagar"}{g.comentario ? ` · ${g.comentario}` : ""} · {g.quien}{g._deNomina ? " · sale de la pestaña Nómina" : ""}{g.cancelado ? ` · CANCELADO: ${g.motivo}` : ""}</div>
      {g.comprobante && <Foto src={g.comprobante} alt="Comprobante del gasto" style={{ maxWidth: 120, borderRadius: 8, marginTop: 6 }} />}
      {!g.cancelado && <button className="btn btn-sm" style={{ marginTop: 6 }} aria-label={`Cancelar el gasto ${g.categoria} de ${fmt(g.monto)}`} onClick={() => cancelarHecho(g._evento, "este gasto")}>Cancelar</button>}
    </div>)}
  </>);
}

// ── Compras a terceros y lo que se les debe ─────────────────────────────────
const kg = (n) => `${Number(n).toLocaleString("es-MX", { maximumFractionDigits: 3 })} kg`;
function Compras({ eventos, catalogo, hoy, add, sello, setHecho, dice, setDice, cancelarHecho }) {
  const VACIA_C = { proveedorId: "", renglones: [], pago: "", comprobante: "", nota: "" };
  const [f, setF] = useState(VACIA_C), [nuevoProv, setNuevoProv] = useState(null), [pago, setPago] = useState(null), [recibo, setRecibo] = useState("");
  const negocio = negocioDe(eventos), reciboDe = (c) => reciboDeCompra(c, { eventos, negocio: negocio.negocio, direccion: negocio.direccion, dinero: fmt, dia: diaConNombre, hora: horaDe(c.cuando) }).join("\n");
  const proveedores = proveedoresDeBodega(eventos).filter(p => p.activo), deTerceros = catalogo.filter(p => p.activo && p.clase === "terceros");
  const saldos = saldosDeProveedores(eventos, hoy), lista = comprasDe(eventos, { desde: sumarDias(hoy, -29), hasta: hoy }).reverse();
  const pagos = pagosAProveedoresDe(eventos, { desde: sumarDias(hoy, -29), hasta: hoy }).reverse();
  const total = f.renglones.reduce((t, r) => sumarDinero(t, (Number(r.kilos) > 0 && Number(r.precio) > 0) ? Math.round(Number(r.kilos) * Number(r.precio) * 100) / 100 : 0), 0);
  const pon = (i, campo, v) => { setF({ ...f, renglones: f.renglones.map((r, j) => j === i ? { ...r, [campo]: v } : r) }); setDice(""); };
  const agregar = (p) => { if (f.renglones.some(r => r.productoId === p.id)) return; const ult = comprasDe(eventos).filter(c => !c.cancelada).flatMap(c => c.renglones).filter(r => r.productoId === p.id).pop(); setF({ ...f, renglones: [...f.renglones, { productoId: p.id, nombre: p.nombre, kilos: "", precio: ult ? String(ult.precio) : "" }] }); setDice(""); };
  const guardarProv = () => {
    const x = guardarProveedor({ ...sello(), ...nuevoProv });
    if (!x.ok) { setDice(x.dice); return; }
    add("eventos", x.evento); setF({ ...f, proveedorId: x.evento.datos.proveedorId }); setNuevoProv(null); setDice("");
  };
  const guardar_ = () => {
    const x = registrarCompra({ ...sello(), ...f });
    if (!x.ok) { setDice(x.dice); return; }
    add("eventos", x.evento); setF(VACIA_C); setDice(""); setRecibo(x.evento.id);
    setHecho(`Compra anotada: ${kg(x.evento.datos.kilos)} a ${x.evento.datos.proveedor}, ${fmt(x.evento.datos.total)}. Ya entró a las existencias${x.evento.datos.pago === "credito" ? " y se le queda debiendo." : x.evento.datos.pago === "caja" ? " y bajó de lo esperado en la caja." : "."}`);
  };
  const pagar = () => {
    const x = pagarAProveedor({ ...sello(), proveedorId: pago.proveedorId, monto: pago.monto, medio: pago.medio });
    if (!x.ok) { setDice(x.dice); return; }
    add("eventos", x.evento); setPago(null); setDice(""); setHecho(`Pago anotado: ${fmt(x.evento.datos.monto)} a ${x.evento.datos.proveedor}. ${x.evento.datos.quedaDebiendo > 0 ? `Se le quedan debiendo ${fmt(x.evento.datos.quedaDebiendo)}.` : "Ya no se le debe nada."}`);
  };
  return (<>
    <div className="card captura" aria-label="Registrar una compra">
      <div className="card-title">Registrar una compra</div>
      <div className="text-xs text-muted">Lo que se le compra a terceros. Lo del rancho no se compra: se anota en Existencias, "Llegó del rancho".</div>
      <div className="text-sm" style={{ marginTop: 8 }}>¿A quién?</div>
      <div className="pos-chips" role="group" aria-label="Proveedor">
        {proveedores.map(p => <button key={p.id} className={`btn btn-sm${f.proveedorId === p.id ? " btn-accent" : ""}`} aria-pressed={f.proveedorId === p.id} onClick={() => { setF({ ...f, proveedorId: p.id }); setDice(""); }}>{p.nombre}</button>)}
        <button className="btn btn-sm" onClick={() => setNuevoProv({ nombre: "", telefono: "" })}>Nuevo proveedor…</button>
      </div>
      {nuevoProv && <div style={{ marginTop: 8 }}>
        <label className="text-sm">Nombre del proveedor<input className="inp" aria-label="Nombre del proveedor" value={nuevoProv.nombre} onChange={e => setNuevoProv({ ...nuevoProv, nombre: e.target.value })} /></label>
        <label className="text-sm">Teléfono (opcional)<input className="inp" inputMode="tel" aria-label="Teléfono del proveedor" value={nuevoProv.telefono} onChange={e => setNuevoProv({ ...nuevoProv, telefono: e.target.value })} /></label>
        <div className="flex" style={{ gap: 8, marginTop: 6 }}><button className="btn btn-sm btn-accent" style={{ width: "auto" }} onClick={guardarProv}>Guardar el proveedor</button><button className="btn btn-sm" style={{ width: "auto" }} onClick={() => setNuevoProv(null)}>Ahora no</button></div>
      </div>}
      <div className="text-sm" style={{ marginTop: 10 }}>¿Qué se compró?</div>
      {!deTerceros.length ? <div className="text-sm text-muted">Todavía no hay productos de terceros en el catálogo: dalos de alta en Productos.</div> :
        <div className="pos-chips" role="group" aria-label="Productos de terceros">{deTerceros.map(p => <button key={p.id} className={`btn btn-sm${f.renglones.some(r => r.productoId === p.id) ? " btn-accent" : ""}`} aria-label={`Comprar ${p.nombre}`} onClick={() => agregar(p)}>{p.nombre}</button>)}</div>}
      {f.renglones.map((r, i) => <div key={r.productoId} className="pos-renglon" aria-label={`Renglón de compra de ${r.nombre}`}>
        <div className="flex-b"><b>{r.nombre}</b><button className="btn-ghost" aria-label={`Quitar ${r.nombre} de la compra`} onClick={() => setF({ ...f, renglones: f.renglones.filter((_, j) => j !== i) })}>✕</button></div>
        <div className="pos-renglon-fila">
          <label className="text-xs">Kilos<input className="inp" type="number" inputMode="decimal" step="any" aria-label={`Kilos comprados de ${r.nombre}`} value={r.kilos} onChange={e => pon(i, "kilos", e.target.value)} /></label>
          <label className="text-xs">Precio por kilo<input className="inp" type="number" inputMode="decimal" step="any" aria-label={`Precio de compra de ${r.nombre}`} value={r.precio} onChange={e => pon(i, "precio", e.target.value)} /></label>
          <div className="pos-importe">{Number(r.kilos) > 0 && Number(r.precio) > 0 ? fmt(Math.round(Number(r.kilos) * Number(r.precio) * 100) / 100) : "—"}</div>
        </div>
      </div>)}
      {f.renglones.length > 0 && <div className="flex-b" style={{ marginTop: 8 }}><span className="text-sm">Total de la compra</span><b aria-label="Total de la compra">{fmt(total)}</b></div>}
      <div className="text-sm" style={{ marginTop: 10 }}>¿Cómo se pagó?</div>
      <div className="pos-chips" role="group" aria-label="Cómo se pagó la compra">{Object.entries(PAGOS_DE_COMPRA).map(([k, lb]) => <button key={k} className={`btn btn-sm${f.pago === k ? " btn-accent" : ""}`} aria-pressed={f.pago === k} onClick={() => { setF({ ...f, pago: k }); setDice(""); }}>{lb}</button>)}</div>
      <div className="flex" style={{ gap: 8, alignItems: "center", marginTop: 8 }}>
        <label className="btn btn-sm" style={{ width: "auto" }}>{f.comprobante ? "Cambiar la foto" : "Foto del recibo"}<input type="file" accept="image/*" capture="environment" aria-label="Foto del recibo de la compra" style={{ display: "none" }} onChange={async e => { const fl = e.target.files?.[0]; if (fl) setF({ ...f, comprobante: await leerFoto(fl) }); }} /></label>
      </div>
      <div className="captura-pie">{dice && !pago && <div className="text-sm" role="alert" style={{ color: "var(--red)" }}>{dice}</div>}
        <button className="btn btn-accent" onClick={guardar_}>Guardar la compra</button></div>
    </div>
    <div className="card" aria-label="Lo que se debe a proveedores">
      <div className="card-title">Lo que se debe a proveedores</div>
      {!saldos.length ? <div className="text-sm text-muted">No se le debe nada a ningún proveedor.</div> : <>
        <div className="flex-b"><span className="text-sm">{saldos.length} proveedor{saldos.length === 1 ? "" : "es"}</span><b aria-label="Total que se debe a proveedores">{fmt(saldos.reduce((t, x) => sumarDinero(t, x.debe), 0))}</b></div>
        <div className="text-xs text-muted">Sólo terceros. Lo del rancho va en su propia cuenta, aparte.</div>
        {saldos.map(x => <div key={x.proveedorId} className="pos-renglon" aria-label={`Deuda con ${x.proveedor}`}>
          <div className="flex-b"><span><b>{x.proveedor}</b>{x.dias != null ? <span className="text-xs text-muted"> · desde hace {x.dias} día{x.dias === 1 ? "" : "s"}</span> : null}</span><b>{fmt(x.debe)}</b></div>
          {pago?.proveedorId === x.proveedorId ? <div>
            <label className="text-sm">¿Cuánto se le paga?<input className="inp" type="number" inputMode="decimal" step="any" aria-label={`Importe del pago a ${x.proveedor}`} value={pago.monto} onChange={e => { setPago({ ...pago, monto: e.target.value }); setDice(""); }} /></label>
            {dice && <div className="text-sm" role="alert" style={{ color: "var(--red)" }}>{dice}</div>}
            <div className="pos-chips">{Object.entries(MEDIOS_DE_PAGO_A_PROVEEDOR).map(([k, lb]) => <button key={k} className={`btn btn-sm${pago.medio === k ? " btn-accent" : ""}`} aria-pressed={pago.medio === k} onClick={() => setPago({ ...pago, medio: k })}>{lb}</button>)}</div>
            <div className="flex" style={{ gap: 8, marginTop: 8 }}><button className="btn btn-sm btn-accent" style={{ width: "auto" }} onClick={pagar}>Guardar el pago</button><button className="btn btn-sm" style={{ width: "auto" }} onClick={() => { setPago(null); setDice(""); }}>Ahora no</button></div>
          </div> : <button className="btn btn-sm" style={{ marginTop: 6, width: "auto" }} aria-label={`Pagarle a ${x.proveedor}`} onClick={() => { setPago({ proveedorId: x.proveedorId, monto: String(x.debe), medio: "" }); setDice(""); }}>Pagarle</button>}
        </div>)}
      </>}
    </div>
    {lista.map(c => <div key={c.id} className="card" aria-label={`Compra a ${c.proveedor} de ${c.fecha}`} style={c.cancelada ? { opacity: 0.6 } : undefined}>
      <div className="flex-b"><span style={c.cancelada ? { textDecoration: "line-through" } : undefined}><b>{c.proveedor}</b> · {diaConNombre(c.fecha)}</span><b>{fmt(c.total)}</b></div>
      {c.renglones.map(r => <div key={r.productoId} className="text-sm">{r.nombre}: {kg(r.kilos)} a {fmt(r.precio)}</div>)}
      <div className="text-xs text-muted">{PAGOS_DE_COMPRA[c.pago]} · {c.quien}{c.cancelada ? ` · CANCELADA: ${c.motivo}` : ""}</div>
      <button className="btn btn-sm no-print" style={{ marginTop: 6, width: "auto" }} aria-label={`Recibo de la compra a ${c.proveedor}`} aria-expanded={recibo === c.id} onClick={() => setRecibo(recibo === c.id ? "" : c.id)}>{recibo === c.id ? "Cerrar el recibo" : "Recibo"}</button>
      {recibo === c.id && <><PapelDeBodega texto={reciboDe(c)} nombre="Recibo de compra" /><button className="btn btn-sm no-print" style={{ marginTop: 6, width: "auto" }} onClick={() => window.print()}>Imprimir</button></>}
      {c.comprobante && <Foto src={c.comprobante} alt="Recibo de la compra" style={{ maxWidth: 120, borderRadius: 8, marginTop: 6 }} />}
      {!c.cancelada && <button className="btn btn-sm" style={{ marginTop: 6, width: "auto" }} aria-label={`Cancelar la compra a ${c.proveedor} de ${fmt(c.total)}`} onClick={() => cancelarHecho(c._evento, "esta compra")}>Cancelar</button>}
    </div>)}
    {pagos.length > 0 && <div className="card" aria-label="Pagos a proveedores"><div className="card-title">Pagos a proveedores</div>
      {pagos.map(x => <div key={x.id} className="flex-b text-sm" style={{ padding: "4px 0", ...(x.cancelado ? { opacity: 0.6, textDecoration: "line-through" } : {}) }}>
        <span>{x.proveedor} · {diaConNombre(x.fecha)} <span className="text-xs text-muted">· {MEDIOS_DE_PAGO_A_PROVEEDOR[x.medio]}{x.cancelado ? ` · CANCELADO: ${x.motivo}` : ""}</span></span>
        <span>{fmt(x.monto)} {!x.cancelado && <button className="btn-ghost" aria-label={`Cancelar el pago a ${x.proveedor} de ${fmt(x.monto)}`} onClick={() => cancelarHecho(x._evento, "este pago")}>✕</button>}</span></div>)}
    </div>}
  </>);
}

// ── Existencias ─────────────────────────────────────────────────────────────
function Existencias({ eventos, catalogo, hoy, add, sello, puede, setHecho, dice, setDice, cancelarHecho }) {
  const [que, setQue] = useState(null), [abierto, setAbierto] = useState("");
  const hay = useMemo(() => existenciasDeBodega(eventos, hoy).filter(x => x.activo), [eventos, hoy]);
  const abre = (clase, productoId = "") => { setQue({ clase, productoId, kilos: "", cajas: "", origen: "", causa: "", sube: null, nota: "" }); setDice(""); };
  const guardar_ = () => {
    const base = { ...sello(), ...que };
    const x = que.clase === "llego" ? recibirDelRancho(base) : que.clase === "ajuste" ? ajustarExistencia(base) : contarExistencia(base);
    if (!x.ok) { setDice(x.dice); return; }
    add("eventos", x.evento); setDice("");
    const antes = hay.find(h => h.productoId === que.productoId);
    setHecho(que.clase === "llego" ? `Anotado: llegaron ${kg(x.evento.datos.kilos)} de ${x.evento.datos.nombre} del rancho.`
      : que.clase === "ajuste" ? `Ajuste anotado: ${x.evento.datos.kilos > 0 ? "+" : "−"}${kg(Math.abs(x.evento.datos.kilos))} de ${x.evento.datos.nombre}.`
      : `Conteo anotado: ${kg(x.evento.datos.kilos)} de ${x.evento.datos.nombre}.${antes?.seSabe ? ` Según lo anotado había ${kg(antes.kilos)}: ${Math.abs(x.evento.datos.kilos - antes.kilos) < 0.0005 ? "cuadra." : `diferencia de ${kg(Math.round((x.evento.datos.kilos - antes.kilos) * 1000) / 1000)}.`}` : ""}`);
    setQue(null);
  };
  const opciones = que ? catalogo.filter(p => p.activo && (que.clase !== "llego" || p.clase === "rancho")) : [];
  const TITULO = { llego: "Llegó del rancho", ajuste: "Merma, devolución o faltante", conteo: "Contar lo que hay" };
  return (<>
    {puede && !que && <div className="card" aria-label="Movimientos de existencias"><div className="pos-chips" style={{ marginTop: 0 }}>
      <button className="btn btn-sm" onClick={() => abre("llego")}>Llegó del rancho</button>
      <button className="btn btn-sm" onClick={() => abre("conteo")}>Contar lo que hay</button>
      <button className="btn btn-sm" onClick={() => abre("ajuste")}>Merma o devolución</button>
    </div><div className="text-xs text-muted" style={{ marginTop: 6 }}>Lo comprado a terceros entra solo al guardar su compra. Para empezar, cuenta lo que hay de cada producto.</div></div>}
    {que && <div className="card captura" aria-label={TITULO[que.clase]}>
      <div className="flex-b"><div className="card-title" style={{ marginBottom: 0 }}>{TITULO[que.clase]}</div><button className="btn-ghost" aria-label="Cerrar" onClick={() => { setQue(null); setDice(""); }}>✕</button></div>
      {que.clase === "conteo" && <div className="text-xs text-muted">Escribe lo que pesaste o contaste. Lo que dice la app se enseña después de guardar, para que el conteo sea tuyo.</div>}
      {que.clase === "llego" && <div className="text-xs text-muted">Mercancía del rancho, en consignación: sigue siendo del rancho hasta que se vende. No lleva precio.</div>}
      <div className="pos-chips" role="group" aria-label="Producto">{opciones.map(p => <button key={p.id} className={`btn btn-sm${que.productoId === p.id ? " btn-accent" : ""}`} aria-pressed={que.productoId === p.id} onClick={() => { setQue({ ...que, productoId: p.id }); setDice(""); }}>{p.nombre}</button>)}</div>
      {!opciones.length && <div className="text-sm text-muted">No hay productos {que.clase === "llego" ? "del rancho " : ""}en el catálogo: dalos de alta en Productos.</div>}
      <label className="text-sm">{que.clase === "conteo" ? "Kilos contados" : "Kilos"}<input className="inp" type="number" inputMode="decimal" step="any" aria-label={que.clase === "conteo" ? "Kilos contados" : "Kilos"} value={que.kilos} onChange={e => { setQue({ ...que, kilos: e.target.value }); setDice(""); }} /></label>
      {que.clase === "llego" && <>
        <label className="text-sm">Cajas (opcional)<input className="inp" type="number" inputMode="numeric" aria-label="Cajas que llegaron" value={que.cajas} onChange={e => setQue({ ...que, cajas: e.target.value })} /></label>
        <label className="text-sm">De qué viaje o tarima (opcional)<input className="inp" aria-label="De qué viaje o tarima" value={que.origen} onChange={e => setQue({ ...que, origen: e.target.value })} /></label></>}
      {que.clase === "ajuste" && <>
        <div className="text-sm" style={{ marginTop: 6 }}>¿Qué pasó?</div>
        <div className="pos-chips" role="group" aria-label="Causa del ajuste">{Object.entries(CAUSAS_DE_AJUSTE).map(([k, c]) => <button key={k} className={`btn btn-sm${que.causa === k ? " btn-accent" : ""}`} aria-pressed={que.causa === k} onClick={() => { setQue({ ...que, causa: k }); setDice(""); }}>{c.nombre}</button>)}</div>
        {que.causa === "otro" && <div className="pos-chips"><button className={`btn btn-sm${que.sube === true ? " btn-accent" : ""}`} aria-pressed={que.sube === true} onClick={() => setQue({ ...que, sube: true })}>Sube lo que hay</button><button className={`btn btn-sm${que.sube === false ? " btn-accent" : ""}`} aria-pressed={que.sube === false} onClick={() => setQue({ ...que, sube: false })}>Baja lo que hay</button></div>}
        <label className="text-sm">Nota{que.causa === "otro" ? "" : " (opcional)"}<input className="inp" aria-label="Nota del ajuste" value={que.nota} onChange={e => setQue({ ...que, nota: e.target.value })} /></label></>}
      <div className="captura-pie">{dice && <div className="text-sm" role="alert" style={{ color: "var(--red)" }}>{dice}</div>}
        <button className="btn btn-accent" onClick={guardar_}>Guardar</button></div>
    </div>}
    <div className="card" aria-label="Lo que hay en la bodega">
      <div className="card-title">Lo que hay en la bodega</div>
      {!hay.length ? <div className="text-sm text-muted">Todavía no hay productos en el catálogo.</div> : hay.map(x => {
        const m = x.clase === "terceros" ? margenDe(eventos, x.productoId, hoy) : null;
        return <div key={x.productoId} className="pos-renglon" aria-label={`Existencia de ${x.nombre}`}>
          <button className="flex-b" style={{ width: "100%", background: "none", border: 0, padding: 0, color: "inherit", textAlign: "left", minHeight: 40 }} aria-expanded={abierto === x.productoId} aria-label={`Ver los movimientos de ${x.nombre}`} onClick={() => setAbierto(abierto === x.productoId ? "" : x.productoId)}>
            <span><b>{x.nombre}</b> <span className="text-xs text-muted">· {x.clase === "rancho" ? "del rancho" : "de terceros"}</span></span>
            <b style={x.negativo ? { color: "var(--red)" } : undefined}>{x.seSabe ? kg(x.kilos) : "sin contar"}</b></button>
          <div className="text-xs text-muted">
            {!x.seSabe ? "No se ha anotado ninguna entrada ni conteo: no se sabe cuánto hay." : x.negativo ? "En negativo: entró algo que no se anotó, o se vendió de más." : x.seAcaba ? `Se acaba: al ritmo de ${kg(x.porSemana)} por semana alcanza para menos de una semana.` : x.semanasQueAlcanza != null ? `Se venden ${kg(x.porSemana)} por semana: alcanza para unas ${x.semanasQueAlcanza} semanas.` : "Sin ventas en las últimas cuatro semanas."}
            {x.diasSinVender != null && x.diasSinVender >= 14 ? ` Lleva ${x.diasSinVender} días sin venderse.` : ""}
            {x.costoDeArranque ? " (Costo que traía del programa anterior; cambia con la primera compra.)" : ""}
            {m ? ` Costó ${fmt(m.costo)} el kilo en promedio; hoy deja ${fmt(m.porKilo)} por kilo${m.abajoDelCosto ? " (ABAJO del costo)" : ""}.` : x.clase === "terceros" && x.costo != null ? ` Costó ${fmt(x.costo)} el kilo en promedio.` : ""}
            {x.ultimoConteo ? ` Último conteo: ${diaConNombre(x.ultimoConteo.fecha)}, ${kg(x.ultimoConteo.contado)}${Math.abs(x.ultimoConteo.diferencia) > 0.0005 && x.ultimoConteo.habia !== 0 ? ` (había ${kg(x.ultimoConteo.habia)} anotados)` : ""}.` : ""}
          </div>
          {abierto === x.productoId && <div style={{ marginTop: 6 }}>
            {puede && <div className="pos-chips" style={{ marginTop: 0 }}>{x.clase === "rancho" && <button className="btn btn-sm" onClick={() => abre("llego", x.productoId)}>Llegó del rancho</button>}<button className="btn btn-sm" onClick={() => abre("conteo", x.productoId)}>Contar</button><button className="btn btn-sm" onClick={() => abre("ajuste", x.productoId)}>Merma o devolución</button></div>}
            {movimientosDe(eventos, x.productoId, 15).map(mv => <div key={mv.id + mv.clase} className="flex-b text-xs" style={{ padding: "3px 0", ...(mv.cancelado ? { opacity: 0.55, textDecoration: "line-through" } : {}) }}>
              <span>{diaConNombre(mv.fecha)} · {mv.dice} · {mv.quien}</span>
              <span>{mv.clase === "conteo" ? "= " : mv.kilos > 0 ? "+" : "−"}{kg(Math.abs(mv.kilos))}{puede && !mv.cancelado && ["entrada", "ajuste", "conteo"].includes(mv.clase) ? <button className="btn-ghost" aria-label={`Cancelar ${mv.dice} de ${mv.fecha}`} onClick={() => cancelarHecho(mv._evento, "este movimiento")}>✕</button> : null}</span></div>)}
            {!x.movimientos && <div className="text-xs text-muted">Sin movimientos.</div>}
          </div>}
        </div>;
      })}
    </div>
  </>);
}

// ── La caja del día ─────────────────────────────────────────────────────────
// EL RESUMEN: cómo le fue a la bodega en un periodo y cómo va su cuenta con el rancho. Aquí no se captura nada de
// la bodega: se junta lo ya registrado. Lo único que se dice aquí (y sólo la administración) es cuánto cuesta el kilo
// del producto del rancho, porque ese dato no vive en la bodega.
function Resumen({ eventos, catalogo, hoy, add, sello, session, ingresos, setHecho, dice, setDice, cancelarHecho }) {
  const periodos = useMemo(() => [{ id: "hoy", nombre: "Hoy", desde: hoy, hasta: hoy }, ...periodosDelInicio(hoy)], [hoy]);
  const [pid, setPid] = useState("mes"), [verMovs, setVerMovs] = useState(false), [costo, setCosto] = useState(null);
  const p = periodos.find(x => x.id === pid) || periodos[0];
  const conCosto = veCostoDelRancho(session), captura = session?.role === "admin";
  const r = useMemo(() => resultadoDeLaBodega(eventos, { desde: p.desde, hasta: p.hasta, conCostoDelRancho: conCosto }), [eventos, p.desde, p.hasta, conCosto]);
  const cuenta = useMemo(() => cuentaConElRancho(eventos), [eventos]);
  const canal = useMemo(() => conCosto ? porCanal({ eventos, ingresos: delRancho(ingresos || []), desde: p.desde, hasta: p.hasta }) : null, [eventos, ingresos, p.desde, p.hasta, conCosto]);
  const costos = useMemo(() => conCosto ? costosDelRancho(eventos) : [], [eventos, conCosto]);
  const delRanchoCat = useMemo(() => { const m = new Map(); for (const x of catalogo) if (x.clase === "rancho" && x.activo !== false) { const k = llaveDeRancho(x); if (!m.has(k)) m.set(k, x.categoria || x.nombre); } return [...m.entries()].map(([llave, nombre]) => ({ llave, nombre, vale: costoDelRanchoEn(costos, llave, hoy) })); }, [catalogo, costos, hoy]);
  const fila = (lb, v, ayuda, fuerte) => <div className="flex-b text-sm" style={{ padding: "4px 0", fontWeight: fuerte ? 700 : 400 }}><span>{lb}{ayuda && <span className="text-xs text-muted"> · {ayuda}</span>}</span><span>{v}</span></div>;
  const kg = (n) => `${Number(n).toLocaleString("es-MX", { maximumFractionDigits: 3 })} kg`;
  const guardarCosto = () => {
    const x = decirCostoDelRancho({ ...sello(), ...costo }); if (!x.ok) { setDice(x.dice); return; }
    add("eventos", x.evento); setDice(""); setCosto(null); setHecho(`Anotado: el kilo de ${x.evento.datos.categoria} cuesta ${fmt(x.evento.datos.costo)} desde el ${diaConNombre(x.evento.datos.desde)}. Lo vendido antes de ese día no cambia.`);
  };
  const debe = cuenta.saldo > 0.004, tiene = cuenta.saldo < -0.004;
  const antes = useMemo(() => historicoDeLaBodega(eventos), [eventos]);
  return (<>
    <ResumenRapido {...{ eventos, catalogo, hoy, add, sello, puede: vendeEnBodega(session), conCosto, setHecho, setDice }} />
    <div className="card" aria-label="Periodo del resumen">
      <div className="flex-b" style={{ gap: 8 }}>
        <div className="card-title" style={{ margin: 0 }}>Cómo le fue a la bodega</div>
        <select className="inp" style={{ width: "auto", minHeight: 40 }} aria-label="De cuándo" value={pid} onChange={e => setPid(e.target.value)}>{periodos.map(x => <option key={x.id} value={x.id}>{x.nombre}</option>)}</select>
      </div>
      <div className="text-xs text-muted">{p.desde ? (p.desde === p.hasta ? diaConNombre(p.desde) : `Del ${diaConNombre(p.desde)} al ${diaConNombre(p.hasta)}`) : "Todo lo registrado"} · {r.tickets} {r.tickets === 1 ? "venta" : "ventas"}</div>
      {r.tickets === 0 && r.gastos.total === 0 ? <div className="text-sm text-muted" style={{ marginTop: 8 }}>No hay nada registrado en ese periodo.</div> : <>
        <div className="text-xs text-muted" style={{ marginTop: 10, fontWeight: 700 }}>LO PROPIO DE LA BODEGA (COMPRA Y VENTA)</div>
        {fila("Vendido de terceros", fmt(r.terceros.ventas), kg(r.terceros.kilos))}
        {fila("Lo que costaba ese día", `− ${fmt(r.terceros.costo)}`)}
        {!r.terceros.completo && <div className="text-xs" role="note" style={{ color: "var(--gold)" }}>{fmt(r.terceros.sinCosto)} se vendieron sin ninguna compra anotada antes: de eso no se sabe el costo y no se cuenta su utilidad.</div>}
        {r.mermas.kilos > 0 && fila("Mermas", `− ${fmt(r.mermas.costo)}`, kg(r.mermas.kilos) + (r.mermas.sinCosto > 0 ? `; ${kg(r.mermas.sinCosto)} sin costo conocido` : ""))}
        {fila("Gastos de la bodega", `− ${fmt(r.gastos.total)}`)}
        {r.gastos.porCategoria.map(g => <div key={g.categoria} className="flex-b text-xs text-muted" style={{ paddingLeft: 12 }}><span>{g.categoria}</span><span>{fmt(g.total)}</span></div>)}
        <div aria-label="Utilidad propia de la bodega">{fila("Deja lo propio de la bodega", fmt(r.propia), null, true)}</div>
        <div className="text-xs text-muted" style={{ marginTop: 10, fontWeight: 700 }}>PRODUCTO DEL RANCHO VENDIDO AQUÍ (EN CONSIGNACIÓN)</div>
        {r.rancho.ventas === 0 ? <div className="text-sm text-muted">No se vendió producto del rancho en ese periodo.</div> : <>
          {r.rancho.filas.map(f => <div key={f.llave} className="flex-b text-sm" style={{ padding: "4px 0" }}><span>{f.nombre}<span className="text-xs text-muted"> · {kg(f.kilos)} a {fmt(f.precio)} en promedio</span></span><span>{fmt(f.ventas)}</span></div>)}
          {!conCosto ? <div className="text-xs text-muted" role="note">Lo que cuesta producirlo lo lleva el rancho: aquí sólo se dice lo vendido.</div> : <>
            {fila("Lo que costó producirlo", `− ${fmt(r.rancho.costo)}`, "costo por kilo dicho por la administración; provisional hasta cerrar el ciclo")}
            {!r.rancho.completo && <div className="text-xs" role="note" style={{ color: "var(--gold)" }}>{fmt(r.rancho.sinCosto)} vendidos de producto sin costo por kilo dicho para esas fechas: no se sabe cuánto dejaron (no se supone cero).</div>}
            <div aria-label="Lo que dejó el producto del rancho">{fila("Dejó el producto del rancho", r.rancho.completo ? fmt(r.rancho.bruta) : "no se sabe", null, true)}</div>
            <div aria-label="La bodega completa">{fila("La bodega completa (lo propio + lo del rancho vendido aquí)", r.celula == null ? "no se sabe" : fmt(r.celula), null, true)}</div>
          </>}
        </>}
      </>}
    </div>

    <ReporteDeLaBodega eventos={eventos} hoy={hoy} conCosto={conCosto} negocio={negocioDe(eventos).negocio || ""} quien={session?.nombre || ""} />

    <div className="card" aria-label="Cuenta con el rancho">
      <div className="card-title">La cuenta entre la bodega y el rancho</div>
      <div className="text-xs text-muted">Hasta hoy, con todo lo registrado. El rancho no es un proveedor: va aquí, aparte de lo que se debe a terceros.</div>
      <div style={{ fontSize: 22, fontWeight: 800, margin: "8px 0" }} aria-label="Saldo con el rancho">{debe ? `La bodega le debe al rancho ${fmt(cuenta.saldo)}` : tiene ? `El rancho tiene ${fmt(-cuenta.saldo)} que son de la bodega` : "Están a mano"}</div>
      {Object.entries(CLASES_DE_CUENTA).map(([k, lb]) => Math.abs(cuenta.por[k]) > 0.004 && <div key={k} className="flex-b text-sm" style={{ padding: "4px 0" }}><span>{lb}</span><span>{cuenta.por[k] > 0 ? "+ " : "− "}{fmt(Math.abs(cuenta.por[k]))}</span></div>)}
      {cuenta.movimientos.length === 0 && <div className="text-sm text-muted">Todavía no hay nada que mueva esta cuenta.</div>}
      {cuenta.porCobrarDelRancho > 0.004 && <div className="text-xs text-muted" style={{ marginTop: 6 }}>Además hay {fmt(cuenta.porCobrarDelRancho)} de producto del rancho vendido a crédito que todavía no se cobra: entra a la cuenta cuando se cobre.</div>}
      {(cuenta.aparte.alBanco > 0 || cuenta.aparte.deSuBolsa > 0) && <div className="text-xs" role="note" style={{ marginTop: 6, color: "var(--gold)" }}>No se cuenta aquí porque no se sabe de quién es: {[cuenta.aparte.alBanco > 0 && `${fmt(cuenta.aparte.alBanco)} depositados al banco`, cuenta.aparte.deSuBolsa > 0 && `${fmt(cuenta.aparte.deSuBolsa)} de gastos que alguien puso de su bolsa`].filter(Boolean).join(" y ")}.</div>}
      {cuenta.movimientos.length > 0 && <button className="btn btn-sm" style={{ width: "auto", marginTop: 8, minHeight: 40 }} onClick={() => setVerMovs(v => !v)}>{verMovs ? "Esconder los movimientos" : `Ver los ${cuenta.movimientos.length} movimientos`}</button>}
      {verMovs && <div style={{ marginTop: 6 }}>{[...cuenta.movimientos].reverse().slice(0, 200).map(m => <div key={m.id} className="flex-b text-xs" style={{ padding: "3px 0", borderTop: "1px solid var(--border)" }}><span>{diaConNombre(m.fecha)} · {m.dice}<span className="text-muted"> · {CLASES_DE_CUENTA[m.clase]}</span></span><span style={{ whiteSpace: "nowrap" }}>{m.monto > 0 ? "+ " : "− "}{fmt(Math.abs(m.monto))}</span></div>)}</div>}
    </div>

    {conCosto && <div className="card captura" aria-label="Costo del producto del rancho">
      <div className="card-title">Lo que cuesta el kilo del producto del rancho</div>
      <div className="text-xs text-muted">No hay venta del rancho a la bodega: su producto se vende aquí y deja lo vendido menos este costo (producción más flete). Es provisional hasta que cierre el ciclo; cambiarlo vale desde la fecha que digas y lo anterior se queda.</div>
      {delRanchoCat.length === 0 && <div className="text-sm text-muted" style={{ marginTop: 6 }}>No hay productos del rancho en el catálogo.</div>}
      {delRanchoCat.map(x => <div key={x.llave} className="flex-b text-sm" style={{ padding: "6px 0", gap: 8 }}>
        <span>{x.nombre}<span className="text-xs text-muted"> · {x.vale ? `${fmt(x.vale.costo)} el kilo desde el ${diaConNombre(x.vale.desde)} (${x.vale.nota})` : "sin costo dicho"}</span></span>
        {captura && <button className="btn btn-sm" style={{ width: "auto", minHeight: 40 }} aria-label={`Decir el costo de ${x.nombre}`} onClick={() => { setCosto({ categoria: x.nombre, costo: "", desde: hoy, nota: "" }); setDice(""); }}>{x.vale ? "Cambiar" : "Decirlo"}</button>}
      </div>)}
      {costo && <div style={{ marginTop: 8 }}>
        <div className="text-sm" style={{ fontWeight: 700 }}>{costo.categoria}</div>
        <label className="text-xs text-muted">Costo por kilo</label>
        <input className="inp" type="number" inputMode="decimal" step="any" aria-label="Costo por kilo" value={costo.costo} onChange={e => { setCosto({ ...costo, costo: e.target.value }); setDice(""); }} />
        <label className="text-xs text-muted">Desde qué día vale</label>
        <input className="inp" type="date" aria-label="Desde qué día vale" value={costo.desde} onChange={e => setCosto({ ...costo, desde: e.target.value })} />
        <label className="text-xs text-muted">De dónde sale (cómo se calculó)</label>
        <input className="inp" aria-label="De dónde sale el costo" placeholder="Costo del ciclo entre kilos cosechados, más flete" value={costo.nota} onChange={e => { setCosto({ ...costo, nota: e.target.value }); setDice(""); }} />
        {dice && <div role="alert" className="text-sm" style={{ color: "var(--red)", margin: "6px 0" }}>{dice}</div>}
        <div style={{ display: "flex", gap: 8, marginTop: 8 }}><button className="btn" style={{ minHeight: 44 }} onClick={() => { setCosto(null); setDice(""); }}>Cancelar</button><button className="btn btn-accent" style={{ minHeight: 44 }} onClick={guardarCosto}>Guardar el costo</button></div>
      </div>}
      {costos.length > 1 && <details style={{ marginTop: 8 }}><summary className="text-xs text-muted" style={{ minHeight: 40, display: "flex", alignItems: "center" }}>Los costos dichos antes ({costos.length})</summary>{costos.map(c => <div key={c.id} className="text-xs" style={{ padding: "3px 0" }}>{c.categoria}: {fmt(c.costo)} desde el {diaConNombre(c.desde)} · {c.nota} · {c.quien}</div>)}</details>}
    </div>}

    {canal && <div className="card" aria-label="Los dos canales">
      <div className="card-title">Por dónde se vende lo del rancho</div>
      <div className="text-xs text-muted">Sólo informa, en el mismo periodo de arriba. Los dos renglones no se suman aquí: lo vendido desde el rancho sale de los ingresos capturados en la app.</div>
      <div className="flex-b text-sm" style={{ padding: "6px 0" }}><span>A través de la bodega<span className="text-xs text-muted"> · {kg(canal.bodega.kilos)}{canal.bodega.precio != null ? ` a ${fmt(canal.bodega.precio)} en promedio` : ""}{canal.bodega.diasACobro != null ? ` · ${canal.bodega.diasACobro} días de la venta al cobro` : ""}</span></span><span>{fmt(canal.bodega.importe)}</span></div>
      {canal.bodega.porCobrar > 0.004 && <div className="text-xs text-muted" style={{ paddingLeft: 12 }}>{fmt(canal.bodega.porCobrar)} de eso todavía no se cobra.</div>}
      <div className="flex-b text-sm" style={{ padding: "6px 0" }}><span>Desde el rancho<span className="text-xs text-muted"> · {canal.rancho.ventas === 0 ? "nada capturado en ese periodo" : `${canal.rancho.ventas} ${canal.rancho.ventas === 1 ? "ingreso capturado" : "ingresos capturados"}`}</span></span><span>{canal.rancho.ventas === 0 ? "—" : fmt(canal.rancho.importe)}</span></div>
      <div className="text-xs text-muted" style={{ marginTop: 4 }}>En la bodega quedan {kg(canal.enBodega)} de producto del rancho sin vender.</div>
    </div>}
    {antes.length > 0 && <div className="card ancha" aria-label="Antes del cambio">
      <div className="card-title">Antes del cambio de programa</div>
      <div className="text-xs text-muted">Lo que vendió la bodega según el programa anterior, mes por mes, y de quién era el producto. Es historia: no entra a las cuentas de arriba.</div>
      <div style={{ overflowX: "auto" }}><table className="tabla" style={{ width: "100%", fontSize: 13 }}><thead><tr><th style={{ textAlign: "left" }}>Mes</th><th style={{ textAlign: "right" }}>Vendido</th><th style={{ textAlign: "right" }}>Del rancho</th><th style={{ textAlign: "right" }}>De terceros</th></tr></thead>
        <tbody>{antes.map(m => <tr key={m.mes}><td>{m.mes}</td><td style={{ textAlign: "right" }}>{fmt(m.ventas)}</td><td style={{ textAlign: "right" }}>{fmt(m.rancho.importe)}</td><td style={{ textAlign: "right" }}>{fmt(m.terceros.importe)}</td></tr>)}
          <tr style={{ fontWeight: 700 }}><td>Total</td><td style={{ textAlign: "right" }}>{fmt(antes.reduce((t, m) => sumarDinero(t, m.ventas), 0))}</td><td style={{ textAlign: "right" }}>{fmt(antes.reduce((t, m) => sumarDinero(t, m.rancho.importe), 0))}</td><td style={{ textAlign: "right" }}>{fmt(antes.reduce((t, m) => sumarDinero(t, m.terceros.importe), 0))}</td></tr></tbody></table></div>
      {antes.some(m => m.sinOrigen > 1) && <div className="text-xs text-muted">De {fmt(antes.reduce((t, m) => sumarDinero(t, m.sinOrigen), 0))} el programa no dice de quién era el producto (ventas de antes de que llevara inventario).</div>}
    </div>}
  </>);
}

function Caja({ eventos, hoy, add, sello, puede, setHecho, dice, setDice, cancelarHecho }) {
  const k = cajaDelDia(eventos, hoy), tarde = diferenciaContraElCierre(eventos, hoy), cierres = cierresGuardados(eventos);
  const [fondo, setFondo] = useState(""), [contado, setContado] = useState(""), [comentario, setComentario] = useState(""), [ret, setRet] = useState(null);
  const guardarFondo = () => { const r = ponerFondo({ ...sello(), monto: fondo }); if (!r.ok) { setDice(r.dice); return; } add("eventos", r.evento); setFondo(""); setDice(""); setHecho(`La caja de hoy empieza con ${fmt(r.evento.datos.monto)}.`); };
  const guardarRetiro = () => { const r = retirar({ ...sello(), ...ret }); if (!r.ok) { setDice(r.dice); return; } add("eventos", r.evento); setRet(null); setDice(""); setHecho(`Anotado: salieron ${fmt(r.evento.datos.monto)} de la caja (${DESTINOS_DE_RETIRO[r.evento.datos.destino].toLowerCase()}). No es un gasto.`); };
  const cerrar = () => { const r = cerrarCaja({ ...sello(), contado, comentario }); if (!r.ok) { setDice(r.dice); return; } add("eventos", r.evento); setContado(""); setComentario(""); setDice(""); setHecho(`Día cerrado: se esperaban ${fmt(r.evento.datos.esperado)} y se contaron ${fmt(r.evento.datos.contado)}${r.evento.datos.diferencia ? ` (diferencia ${fmt(r.evento.datos.diferencia)})` : ", sin diferencia"}. Mañana la caja empieza con lo contado.`); };
  const fila = (lb, v, ayuda) => <div className="flex-b text-sm" style={{ padding: "4px 0" }}><span>{lb}{ayuda && <span className="text-xs text-muted"> · {ayuda}</span>}</span><span>{v}</span></div>;
  const dif = contado !== "" && k.esperado != null ? sumarDinero(Number(contado), -k.esperado) : null;
  return (<>
    {k.fondo.monto == null && <div className="card captura" aria-label="Fondo inicial">
      <div className="card-title">¿Con cuánto efectivo empieza la caja?</div>
      <div className="text-xs text-muted">Sólo se pregunta esta vez: desde mañana la caja empieza con lo que se cuente al cerrar.</div>
      <input className="inp" type="number" inputMode="decimal" step="any" aria-label="Fondo inicial" value={fondo} onChange={e => { setFondo(e.target.value); setDice(""); }} />
      <div className="captura-pie">{dice && <div className="text-sm" role="alert" style={{ color: "var(--red)" }}>{dice}</div>}<button className="btn btn-accent" disabled={!puede} onClick={guardarFondo}>Guardar el fondo</button></div>
    </div>}
    <div className="card" aria-label="La caja de hoy">
      <div className="card-title">La caja de hoy, {diaConNombre(hoy)}</div>
      {fila("Fondo con que empezó", k.fondo.monto == null ? "no se ha dicho" : fmt(k.fondo.monto), k.fondo.de === "cierre" ? `lo contado el ${diaConNombre(k.fondo.fecha)}` : "")}
      {fila("Ventas en efectivo", fmt(k.ventasEfectivo))}
      {fila("Cobros de notas en efectivo", fmt(k.cobrosEfectivo))}
      {fila("Gastos pagados con la caja", k.gastosDeCaja ? `−${fmt(k.gastosDeCaja)}` : fmt(0))}
      {k.comprasDeCaja > 0 && fila("Compras pagadas con la caja", `−${fmt(k.comprasDeCaja)}`)}
      {k.pagosDeCaja > 0 && fila("Pagos a proveedores con la caja", `−${fmt(k.pagosDeCaja)}`)}
      {fila("Efectivo que salió de la caja", k.retirado ? `−${fmt(k.retirado)}` : fmt(0), "no es gasto")}
      <div className="flex-b" style={{ marginTop: 6, paddingTop: 6, borderTop: "1px solid var(--border-soft)" }}><b>Efectivo esperado</b><b className="pos-total" aria-label="Efectivo esperado">{k.esperado == null ? "falta el fondo" : fmt(k.esperado)}</b></div>
      <div className="card-title" style={{ marginTop: 12 }}>Lo que no pasó por la caja</div>
      {fila("Ventas con transferencia", fmt(k.ventasTransferencia))}
      {fila("Notas cobradas por transferencia", fmt(k.cobrosTransferencia))}
      {fila("Cayó a la cuenta de la familia", fmt(k.transferencias))}
      {fila("Ventas a crédito o pendientes de hoy", fmt(k.ventasCredito))}
      {fila("Gastos del día (todos)", fmt(k.gastosTotal))}
      {k.retiros.map(x => <div key={x.id} className="flex-b text-xs" style={{ padding: "2px 0" }}><span>Salió: {DESTINOS_DE_RETIRO[x.destino]}{x.nota ? ` · ${x.nota}` : ""} · {x.quien}</span><span>{fmt(x.monto)} {puede && <button className="btn-ghost text-xs" aria-label={`Cancelar la salida de ${fmt(x.monto)}`} onClick={() => cancelarHecho(eventos.find(e => e.id === x.id), "esta salida de efectivo")}>Cancelar</button>}</span></div>)}
      {puede && !ret && <button className="btn btn-sm" style={{ marginTop: 8 }} onClick={() => { setRet({ monto: "", destino: "rancho", nota: "" }); setDice(""); setHecho(""); }}>Salió efectivo de la caja (al rancho, al banco…)</button>}
      {ret && <div style={{ marginTop: 8 }}>
        <label className="text-sm">¿Cuánto salió?<input className="inp" type="number" inputMode="decimal" step="any" aria-label="Efectivo que salió" value={ret.monto} onChange={e => { setRet({ ...ret, monto: e.target.value }); setDice(""); }} /></label>
        <div className="pos-chips">{Object.entries(DESTINOS_DE_RETIRO).map(([d, lb]) => <button key={d} className={`btn btn-sm${ret.destino === d ? " btn-accent" : ""}`} aria-pressed={ret.destino === d} onClick={() => setRet({ ...ret, destino: d })}>{lb}</button>)}</div>
        <label className="text-sm">Nota{ret.destino === "otro" ? "" : " (opcional)"}<input className="inp" aria-label="Nota de la salida" value={ret.nota} onChange={e => setRet({ ...ret, nota: e.target.value })} /></label>
        {dice && <div className="text-sm" role="alert" style={{ color: "var(--red)" }}>{dice}</div>}
        <div className="flex" style={{ gap: 6, marginTop: 6 }}><button className="btn btn-sm" onClick={() => { setRet(null); setDice(""); }}>No</button><button className="btn btn-accent" onClick={guardarRetiro}>Guardar la salida</button></div>
      </div>}
    </div>
    {k.cierre && <div className="card" role="status" aria-label="Cierre de hoy" style={{ borderColor: tarde ? "var(--gold)" : "var(--safe)" }}>
      <div className="text-sm">Hoy ya se cerró{k.cierre.version > 1 ? ` (versión ${k.cierre.version})` : ""}: se esperaban {fmt(k.cierre.esperado)}, se contaron {fmt(k.cierre.contado)}{k.cierre.diferencia ? `, diferencia ${fmt(k.cierre.diferencia)}` : ""} · {k.cierre.quien}{k.cierre.comentario ? ` · ${k.cierre.comentario}` : ""}</div>
      {tarde && <div className="text-sm" style={{ color: "var(--gold)", marginTop: 4 }}>Después de cerrar llegaron movimientos: lo esperado pasó de {fmt(tarde.antes)} a {fmt(tarde.ahora)}. Cuenta otra vez y cierra de nuevo.</div>}
    </div>}
    {puede && k.fondo.monto != null && <div className="card captura" aria-label="Cerrar el día">
      <div className="card-title">{k.cierre ? "Cerrar otra vez" : "Cerrar el día"}</div>
      <label className="text-sm">Efectivo contado<input className="inp" type="number" inputMode="decimal" step="any" aria-label="Efectivo contado" value={contado} onChange={e => { setContado(e.target.value); setDice(""); }} /></label>
      {dif != null && <div className="text-sm" aria-label="Diferencia" style={{ color: Math.abs(dif) > 0.004 ? "var(--red)" : "var(--safe)" }}>{Math.abs(dif) > 0.004 ? `Diferencia ${fmt(dif)} (${dif > 0 ? "sobra" : "falta"})` : "Sin diferencia"}</div>}
      <label className="text-sm">Comentario del cierre<input className="inp" placeholder="Faltante, sobrante, quién cerró…" aria-label="Comentario del cierre" value={comentario} onChange={e => { setComentario(e.target.value); setDice(""); }} /></label>
      <div className="captura-pie">{dice && <div className="text-sm" role="alert" style={{ color: "var(--red)" }}>{dice}</div>}<button className="btn btn-accent" onClick={cerrar}>Cerrar el día</button></div>
    </div>}
    <ReporteDelDia eventos={eventos} hoy={hoy} />
    {cierres.length > 0 && <div className="card" aria-label="Cierres guardados"><div className="card-title">Cierres guardados</div>
      {cierres.slice(0, 14).map(c => <div key={c.id} className="flex-b text-sm" style={{ padding: "3px 0" }}><span>{diaConNombre(c.fecha)} {c.fecha.slice(5, 7)}/{c.fecha.slice(0, 4)}{c.version > 1 ? ` v${c.version}` : ""} <span className="text-xs text-muted">{c.quien}{c.comentario ? ` · ${c.comentario}` : ""}</span></span><span>{fmt(c.contado)}{c.diferencia ? <span className="text-xs" style={{ color: "var(--red)" }}> ({fmt(c.diferencia)})</span> : null}</span></div>)}</div>}
  </>);
}

// ── Productos ───────────────────────────────────────────────────────────────

function Productos({ eventos, catalogo, hoy, add, sello, puede, setHecho, dice, setDice }) {
  const [f, setF] = useState(null), [historial, setHistorial] = useState(null);
  const categorias = categoriasDeBodega(eventos);
  const guardar_ = () => {
    const r = guardarProducto({ ...sello(), productoId: f.id || "", nombre: f.nombre, categoria: f.categoria, clase: f.clase, activo: f.activo, grupo: f.grupo || "", variante: f.variante || "", ...(f.grupo ? { enTicket: f.enTicket || `${f.grupo} ${f.variante || ""}`.trim() } : { enTicket: "" }) });
    if (!r.ok) { setDice(r.dice); return; }
    const hechos = [r.evento];
    if (f.precio !== "" && f.precio != null) { const p = ponerPrecio({ ...sello(), eventos: [...eventos, r.evento], productoId: r.evento.datos.productoId, precio: f.precio }); if (!p.ok && !p.igual) { setDice(p.dice); return; } if (p.ok) hechos.push(p.evento); }
    hechos.forEach(e => add("eventos", e)); setF(null); setDice(""); setHecho(`${r.evento.datos.nombre} quedó ${f.id ? "cambiado" : "dado de alta"}.`);
  };
  const activar = (p, activo) => { const r = guardarProducto({ ...sello(), productoId: p.id, nombre: p.nombre, categoria: p.categoria, clase: p.clase, activo }); if (r.ok) { add("eventos", r.evento); setHecho(`${p.nombre} quedó ${activo ? "activo" : "desactivado: ya no sale para vender"}.`); } else avisar(r.dice); };
  return (<>
    {puede && !f && <button className="btn btn-accent" style={{ width: "100%", marginBottom: 10 }} onClick={() => { setF({ nombre: "", categoria: "", clase: "", activo: true, precio: "", grupo: "", variante: "" }); setDice(""); setHecho(""); }}>Nuevo producto</button>}
    {f && <div className="card captura" aria-label="Producto">
      <div className="card-title">{f.id ? "Cambiar el producto" : "Nuevo producto"}</div>
      <label className="text-sm">Nombre<input className="inp" aria-label="Nombre del producto" value={f.nombre} onChange={e => setF({ ...f, nombre: e.target.value })} /></label>
      <label className="text-sm">Categoría<input className="inp" list="pos-categorias" aria-label="Categoría del producto" value={f.categoria} onChange={e => setF({ ...f, categoria: e.target.value })} /></label>
      <datalist id="pos-categorias">{categorias.map(c => <option key={c} value={c} />)}</datalist>
      <div className="text-sm" style={{ marginTop: 6 }}>¿De quién es la mercancía?</div>
      <div className="pos-chips">{Object.entries(CLASES).map(([c, lb]) => <button key={c} className={`btn btn-sm${f.clase === c ? " btn-accent" : ""}`} aria-pressed={f.clase === c} onClick={() => setF({ ...f, clase: c })}>{lb}</button>)}</div>
      <div className="text-xs text-muted">Lo del rancho está en consignación: sigue siendo del rancho hasta que se vende. Lo de terceros es lo que la bodega compra para vender.</div>
      <div className="text-sm" style={{ marginTop: 8, fontWeight: 700 }}>Cómo se vende (opcional)</div>
      <div className="text-xs text-muted">Si varios productos son el mismo con distinto calibre (o el mismo del rancho y comprado), dilo aquí y al vender sale un solo botón.</div>
      <label className="text-sm">Se vende dentro de<input className="inp" list="pos-grupos" placeholder="Por ejemplo: Ajo" aria-label="Se vende dentro de" value={f.grupo || ""} onChange={e => setF({ ...f, grupo: e.target.value })} /></label>
      <datalist id="pos-grupos">{[...new Set(catalogo.map(p => p.grupo).filter(Boolean))].map(g => <option key={g} value={g} />)}</datalist>
      <label className="text-sm">Calibre o presentación<input className="inp" placeholder="Por ejemplo: #8" aria-label="Calibre o presentación" value={f.variante || ""} onChange={e => setF({ ...f, variante: e.target.value })} /></label>
      {!f.id && <label className="text-sm">Precio de hoy por kilo (opcional)<input className="inp" type="number" inputMode="decimal" step="any" aria-label="Precio de hoy del producto" value={f.precio} onChange={e => setF({ ...f, precio: e.target.value })} /></label>}
      <div className="captura-pie">{dice && <div className="text-sm" role="alert" style={{ color: "var(--red)" }}>{dice}</div>}
        <div className="flex" style={{ gap: 6 }}><button className="btn btn-sm" onClick={() => { setF(null); setDice(""); }}>No</button><button className="btn btn-accent" onClick={guardar_}>Guardar el producto</button></div></div>
    </div>}
    {!catalogo.length && !f && <div className="text-sm text-muted" style={{ textAlign: "center", padding: "24px 0" }}>Todavía no hay productos.</div>}
    {catalogo.map(p => { const d = precioEn(eventos, p.id, hoy);
      return <div key={p.id} className="card" aria-label={`Producto ${p.nombre}`} style={p.activo ? undefined : { opacity: 0.6 }}>
        <div className="flex-b"><b>{p.nombre}</b><b>{d.precio == null ? "sin precio" : fmt(d.precio)}</b></div>
        <div className="text-xs text-muted">{p.categoria || "Sin categoría"} · {CLASES[p.clase] || p.clase}{p.grupo && (p.variante || p.grupo !== p.nombre) ? ` · se vende como ${p.grupo}${p.variante ? " " + p.variante : ""}` : ""}{p.activo ? "" : " · desactivado"}</div>
        <div className="flex" style={{ gap: 6, marginTop: 6, flexWrap: "wrap" }}>
          {puede && <button className="btn btn-sm" onClick={() => { setF({ id: p.id, nombre: p.nombre, categoria: p.categoria, clase: p.clase, activo: p.activo, grupo: p.grupo, variante: p.variante, enTicket: p.enTicket }); setDice(""); setHecho(""); }}>Cambiar</button>}
          {puede && <button className="btn btn-sm" onClick={() => activar(p, !p.activo)}>{p.activo ? "Desactivar" : "Activar"}</button>}
          <button className="btn btn-sm" aria-expanded={historial === p.id} onClick={() => setHistorial(historial === p.id ? null : p.id)}>Precios que ha tenido</button>
        </div>
        {historial === p.id && <div style={{ marginTop: 6 }}>{historialDePrecios(eventos, p.id).map(h => <div key={h.eventoId} className="flex-b text-xs"><span>{diaConNombre(h.fecha)} {h.fecha.slice(5, 7)}/{h.fecha.slice(0, 4)} · {h.quien}</span><span>{fmt(h.precio)}</span></div>)}
          {!historialDePrecios(eventos, p.id).length && <div className="text-xs text-muted">Todavía no se le ha puesto precio.</div>}</div>}
      </div>; })}
  </>);
}

// ── Clientes ────────────────────────────────────────────────────────────────
function Clientes({ eventos, clientes, add, sello, puede, setHecho, dice, setDice }) {
  const [f, setF] = useState(null);
  const guardar_ = () => {
    const r = guardarCliente({ ...sello(), clienteId: f.id || "", nombre: f.nombre, telefono: f.telefono, diferencia: { tipo: f.tipo, valor: f.valor === "" ? 0 : f.valor }, pagoHabitual: f.pagoHabitual, seLeLleva: f.seLeLleva });
    if (!r.ok) { setDice(r.dice); return; }
    add("eventos", r.evento); setF(null); setDice(""); setHecho(`${r.evento.datos.nombre} quedó ${f.id ? "cambiado" : "dado de alta"}: ${diferenciaEnPalabras(r.evento.datos.diferencia)}.`);
  };
  return (<>
    {puede && !f && <button className="btn btn-accent" style={{ width: "100%", marginBottom: 10 }} onClick={() => { setF({ nombre: "", telefono: "", tipo: "$", valor: "", pagoHabitual: "", seLeLleva: false }); setDice(""); setHecho(""); }}>Nuevo cliente</button>}
    {f && <div className="card captura" aria-label="Cliente">
      <div className="card-title">{f.id ? "Cambiar el cliente" : "Nuevo cliente"}</div>
      <label className="text-sm">Nombre<input className="inp" aria-label="Nombre del cliente" value={f.nombre} onChange={e => setF({ ...f, nombre: e.target.value })} /></label>
      <label className="text-sm">Teléfono (opcional)<input className="inp" type="tel" aria-label="Teléfono del cliente" value={f.telefono} onChange={e => setF({ ...f, telefono: e.target.value })} /></label>
      <div className="text-sm" style={{ marginTop: 6 }}>Su precio contra el precio del día</div>
      <div className="pos-chips">{DIFERENCIAS_RAPIDAS.map(d => <button key={d} className={`btn btn-sm${f.tipo === "$" && Number(f.valor || 0) === d ? " btn-accent" : ""}`} onClick={() => setF({ ...f, tipo: "$", valor: String(d) })}>{d === 0 ? "El del día" : `${d > 0 ? "+" : "−"}$${Math.abs(d)}`}</button>)}</div>
      <div className="flex" style={{ gap: 6 }}>
        <label className="text-xs" style={{ flex: 1 }}>Otra diferencia por kilo (negativa baja el precio)<input className="inp" type="number" inputMode="decimal" step="any" aria-label="Diferencia del cliente" value={f.valor} onChange={e => setF({ ...f, valor: e.target.value })} /></label>
        <label className="text-xs">En<select className="inp" aria-label="Pesos o porcentaje" value={f.tipo} onChange={e => setF({ ...f, tipo: e.target.value })}><option value="$">pesos</option><option value="%">porcentaje</option></select></label>
      </div>
      <label className="text-sm">Cómo paga casi siempre<select className="inp" aria-label="Forma de pago habitual" value={f.pagoHabitual} onChange={e => setF({ ...f, pagoHabitual: e.target.value })}><option value="">Sin decir</option>{Object.entries(FORMAS_DE_PAGO).map(([v, lb]) => <option key={v} value={v}>{lb}</option>)}</select></label>
      <label className="pos-lleva text-sm"><input type="checkbox" checked={f.seLeLleva} onChange={e => setF({ ...f, seLeLleva: e.target.checked })} /> Casi siempre se le lleva</label>
      <div className="captura-pie">{dice && <div className="text-sm" role="alert" style={{ color: "var(--red)" }}>{dice}</div>}
        <div className="flex" style={{ gap: 6 }}><button className="btn btn-sm" onClick={() => { setF(null); setDice(""); }}>No</button><button className="btn btn-accent" onClick={guardar_}>Guardar el cliente</button></div></div>
    </div>}
    {!clientes.length && !f && <div className="text-sm text-muted" style={{ textAlign: "center", padding: "24px 0" }}>Todavía no hay clientes dados de alta. Al que no da su nombre se le vende como cliente general.</div>}
    {clientes.map(c => <div key={c.id} className="card" aria-label={`Cliente ${c.nombre}`}>
      <div className="flex-b"><b>{c.nombre}</b><span className="text-sm">{diferenciaEnPalabras(c.diferencia)}</span></div>
      <div className="text-xs text-muted">{[c.telefono, c.pagoHabitual && `paga con ${FORMAS_DE_PAGO[c.pagoHabitual].toLowerCase()}`, c.seLeLleva && "se le lleva"].filter(Boolean).join(" · ") || "Sin más datos"}</div>
      {puede && <button className="btn btn-sm" style={{ marginTop: 6 }} onClick={() => { const d = leerDiferencia(c.diferencia); setF({ id: c.id, nombre: c.nombre, telefono: c.telefono, tipo: d.tipo, valor: String(d.valor), pagoHabitual: c.pagoHabitual, seLeLleva: c.seLeLleva }); setDice(""); setHecho(""); }}>Cambiar</button>}
    </div>)}
  </>);
}

// ── Lo que dice el ticket ───────────────────────────────────────────────────
function Negocio({ negocio, add, sello, setHecho, dice, setDice }) {
  const [f, setF] = useState(negocio);
  const guardar_ = () => { const r = guardarNegocio({ ...sello(), ...f }); if (!r.ok) { setDice(r.dice); return; } add("eventos", r.evento); setDice(""); setHecho("Así saldrá el ticket desde la siguiente venta."); };
  return (<div className="card captura" aria-label="Lo que dice el ticket">
    <div className="card-title">Lo que dice el ticket</div>
    <label className="text-sm">Nombre del negocio<input className="inp" aria-label="Nombre del negocio" value={f.negocio} onChange={e => setF({ ...f, negocio: e.target.value })} /></label>
    <label className="text-sm">Dirección (opcional)<input className="inp" aria-label="Dirección del negocio" value={f.direccion} onChange={e => setF({ ...f, direccion: e.target.value })} /></label>
    <label className="text-sm">Leyenda al final (opcional)<input className="inp" aria-label="Leyenda del ticket" value={f.leyenda} onChange={e => setF({ ...f, leyenda: e.target.value })} /></label>
    <div className="text-xs text-muted">Este aparato firma sus folios como <b>{aparatoDeAqui()}</b>: así dos aparatos sin señal no repiten el número de ticket.</div>
    <div className="captura-pie">{dice && <div className="text-sm" role="alert" style={{ color: "var(--red)" }}>{dice}</div>}
      <button className="btn btn-accent" onClick={guardar_}>Guardar</button></div>
  </div>);
}

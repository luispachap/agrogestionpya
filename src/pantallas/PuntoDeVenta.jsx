// EL PUNTO DE VENTA DE LA BODEGA, etapa 1 (Luis, 12–13 dic; docs/POS.md). Las cuentas las hace `bodega.js`; aquí se
// pinta y se registra. La venta va en UNA pantalla: cliente, productos y cobrar; el botón de la forma de pago es el de
// cobrar. Todavía no hay caja, cobranza, compras ni inventario: se dice en la pantalla para que nadie lo dé por hecho.
import { useEffect, useMemo, useRef, useState } from "react";
import { pedirTexto, avisar } from "../avisar.js";
import { fmt, sumarDinero, sumarDias, diaConNombre } from "../calculos.js";
import { LLAVES } from "../supabase.js";
import { today, quienDe } from "../piezas.jsx";
import { coincide } from "../facilidad.js";
import {
  catalogoDeBodega, categoriasDeBodega, guardarProducto, preciosDelDia, ponerPrecio, historialDePrecios, precioEn,
  clientesDeBodega, guardarCliente, leerDiferencia, diferenciaEnPalabras, renglonDe, prepararVenta, cancelarVenta, ventasDe,
  resumenDeVentas, masVendidos, loDeSiempre, ticketDe, negocioDe, guardarNegocio,
  CLASES, FORMAS_DE_PAGO, POR_COBRAR, CLIENTE_GENERAL, DIFERENCIAS_RAPIDAS,
} from "../bodega.js";

// Quién vende y cambia precios: la administración y quien manda en la bodega. Los demás, si la ven, sólo leen.
export const vendeEnBodega = (session) => ["admin", "bodega"].includes(session?.role);

const leer = (llave, defecto) => { try { const v = localStorage.getItem(llave); return v == null ? defecto : JSON.parse(v); } catch { return defecto; } };
const guardar = (llave, v) => { try { localStorage.setItem(llave, JSON.stringify(v)); } catch { /* sin almacenamiento: sólo en esta sesión */ } };
// Cómo se llama este aparato en el folio: tres letras que se sacan una vez y se quedan.
function aparatoDeAqui() {
  let a = leer(LLAVES.aparatoBodega, "");
  if (!a) { a = Math.random().toString(36).replace(/[^a-z]/g, "").slice(0, 3).toUpperCase().padEnd(3, "X"); guardar(LLAVES.aparatoBodega, a); }
  return a;
}
const horaDe = (cuando) => { try { return new Date(cuando).toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit", timeZone: "America/Mexico_City" }); } catch { return ""; } };
const TECLAS = { F2: "efectivo", F4: "transferencia", F8: "credito", F9: "pendiente" };
const TECLA_DE = Object.fromEntries(Object.entries(TECLAS).map(([k, v]) => [v, k]));
const CORTAS = { efectivo: "Efectivo", transferencia: "Transfer.", credito: "Crédito", pendiente: "Pendiente" };
const VACIA = { clienteId: CLIENTE_GENERAL.id, renglones: [], seLleva: false, quienLleva: "", pagaCon: "" };

export default function PuntoDeVenta({ data, add, upd, session, onClose, onSalir }) {
  const hoy = today(), eventos = data.eventos || [];
  const puede = vendeEnBodega(session);
  const [tab, setTab] = useState(puede ? "vender" : "ventas");
  const [dice, setDice] = useState(""), [hecho, setHecho] = useState("");
  const sello = () => ({ eventos, quien: quienDe(session), cuando: new Date().toISOString(), fecha: hoy });
  const catalogo = useMemo(() => catalogoDeBodega(eventos), [eventos]);
  const clientes = useMemo(() => clientesDeBodega(eventos).filter(c => c.activo), [eventos]);
  const negocio = useMemo(() => negocioDe(eventos), [eventos]);
  const cambia = (t) => { setTab(t); setDice(""); setHecho(""); };

  const pestanas = [...(puede ? [["vender", "Vender"], ["precios", "Precios del día"]] : []), ["ventas", "Ventas"], ["productos", "Productos"], ["clientes", "Clientes"], ...(puede ? [["negocio", "Ticket"]] : [])];
  return (<div className="pos">
    <div className="top-bar no-print">{onClose && <button className="btn-ghost" onClick={onClose} aria-label="Regresar">‹</button>}<h2 style={{ flex: 1 }}>Punto de venta</h2>{onSalir && <button className="btn btn-sm" style={{ width: "auto" }} onClick={onSalir}>Salir</button>}</div>
    <div className="section-pad">
      <div className="tabs-pill no-print" role="tablist" aria-label="Partes del punto de venta">
        {pestanas.map(([v, lb]) => <button key={v} role="tab" aria-selected={tab === v} className={`tab-pill${tab === v ? " active" : ""}`} onClick={() => cambia(v)}>{lb}</button>)}
      </div>
      {hecho && <div className="card no-print" role="status" style={{ borderColor: "var(--safe)" }}><div className="text-sm">{hecho}</div></div>}
      {tab === "vender" && <Vender {...{ eventos, catalogo, clientes, negocio, hoy, add, sello, irA: cambia }} />}
      {tab === "precios" && <Precios {...{ eventos, hoy, add, sello, setHecho, dice, setDice }} />}
      {tab === "ventas" && <Ventas {...{ eventos, hoy, upd, session, puede, negocio }} />}
      {tab === "productos" && <Productos {...{ eventos, catalogo, hoy, add, sello, puede, setHecho, dice, setDice }} />}
      {tab === "clientes" && <Clientes {...{ eventos, clientes, add, sello, puede, setHecho, dice, setDice }} />}
      {tab === "negocio" && <Negocio {...{ eventos, negocio, add, sello, setHecho, dice, setDice }} />}
    </div>
  </div>);
}

// ── Vender ──────────────────────────────────────────────────────────────────
function Vender({ eventos, catalogo, clientes, negocio, hoy, add, sello, irA }) {
  const [v, setV] = useState(VACIA);
  const [q, setQ] = useState(""), [qc, setQc] = useState(""), [verClientes, setVerClientes] = useState(false);
  const [dice, setDice] = useState(""), [ticket, setTicket] = useState(null);
  const [espera, setEspera] = useState(() => leer(LLAVES.esperaBodega, []));
  const buscar = useRef(null), kilosDe = useRef({});
  const activos = catalogo.filter(p => p.activo);
  const cliente = v.clienteId === CLIENTE_GENERAL.id ? CLIENTE_GENERAL : clientes.find(c => c.id === v.clienteId) || CLIENTE_GENERAL;
  const vendidos = useMemo(() => masVendidos(eventos, hoy), [eventos, hoy]);
  const suyos = useMemo(() => loDeSiempre(eventos, cliente.id, hoy), [eventos, cliente.id, hoy]);
  const orden = useMemo(() => {
    const lugar = (p) => { const i = suyos.indexOf(p.id); return i >= 0 ? i - 1000 : -(vendidos.get(p.id) || 0); };
    return [...activos].sort((a, b) => lugar(a) - lugar(b) || a.nombre.localeCompare(b.nombre));
  }, [activos, suyos, vendidos]);
  const aLaVista = q.trim() ? orden.filter(p => coincide(q, p.nombre, p.categoria)) : orden;
  const frecuentes = useMemo(() => {
    const n = new Map(); for (const x of ventasDe(eventos, { desde: sumarDias(hoy, -60), hasta: hoy })) if (!x.cancelada) n.set(x.clienteId, (n.get(x.clienteId) || 0) + 1);
    return [...clientes].sort((a, b) => (n.get(b.id) || 0) - (n.get(a.id) || 0) || a.nombre.localeCompare(b.nombre));
  }, [clientes, eventos, hoy]);

  const hechos = v.renglones.map(r => { const producto = catalogo.find(p => p.id === r.productoId); const dia = precioEn(eventos, r.productoId, hoy); return { ...r, producto, dia, cuenta: renglonDe({ producto, kilos: r.kilos, precioDia: dia.precio, diferencia: r.diferencia ?? cliente.diferencia, precio: r.precio }) }; });
  const total = hechos.reduce((s, r) => sumarDinero(s, r.cuenta.importe || 0), 0);
  const cambio = v.pagaCon !== "" && Number(v.pagaCon) >= total ? sumarDinero(Number(v.pagaCon), -total) : null;

  const pon = (cambios) => { setV(x => ({ ...x, ...cambios })); setDice(""); };
  const ponRenglon = (i, cambios) => pon({ renglones: v.renglones.map((r, j) => (j === i ? { ...r, ...cambios } : r)) });
  const agregar = (p) => {
    const ya = v.renglones.findIndex(r => r.productoId === p.id);
    if (ya < 0) pon({ renglones: [...v.renglones, { productoId: p.id, kilos: "", diferencia: null, precio: null }] });
    setQ(""); setTicket(null);
    setTimeout(() => kilosDe.current[p.id]?.focus(), 30);
  };
  const escogerCliente = (c) => { pon({ clienteId: c.id, seLleva: !!c.seLeLleva, renglones: v.renglones.map(r => ({ ...r, diferencia: null })) }); setVerClientes(false); setQc(""); };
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
      <div className="flex-b"><div><span className="text-xs text-muted">Cliente</span><div><b>{cliente.nombre}</b>{cliente.id !== CLIENTE_GENERAL.id && leerDiferencia(cliente.diferencia).valor !== 0 && <span className="text-xs text-muted"> · {diferenciaEnPalabras(cliente.diferencia)}</span>}</div></div>
        {cliente.id !== CLIENTE_GENERAL.id && <button className="btn btn-sm" onClick={() => escogerCliente(CLIENTE_GENERAL)}>Cliente general</button>}</div>
      <div className="pos-chips">
        {frecuentes.slice(0, 5).filter(c => c.id !== cliente.id).map(c => <button key={c.id} className="btn btn-sm" onClick={() => escogerCliente(c)}>{c.nombre}</button>)}
        {clientes.length > 5 && <button className="btn btn-sm" aria-expanded={verClientes} onClick={() => setVerClientes(!verClientes)}>Otro cliente…</button>}
      </div>
      {verClientes && <div style={{ marginTop: 8 }}>
        <input className="inp" type="search" autoComplete="off" placeholder="Buscar cliente…" aria-label="Buscar cliente" value={qc} onChange={e => setQc(e.target.value)} />
        <div className="pos-chips">{clientes.filter(c => coincide(qc, c.nombre)).slice(0, 12).map(c => <button key={c.id} className="btn btn-sm" onClick={() => escogerCliente(c)}>{c.nombre}</button>)}</div>
      </div>}
    </div>

    <div className="card no-print" aria-label="Productos">
      {activos.length > 8 && <input ref={buscar} className="inp" type="search" autoComplete="off" enterKeyHint="search" placeholder="Buscar producto…" aria-label="Buscar producto" value={q}
        onChange={e => setQ(e.target.value)} onKeyDown={e => { if (e.key === "Enter" && aLaVista[0]) { e.preventDefault(); agregar(aLaVista[0]); } }} />}
      <div className="pos-productos">
        {aLaVista.slice(0, q.trim() ? 24 : 12).map(p => { const d = precioEn(eventos, p.id, hoy), puesto = v.renglones.some(r => r.productoId === p.id);
          return <button key={p.id} className={`pos-prod${puesto ? " puesto" : ""}`} onClick={() => agregar(p)} aria-label={`Agregar ${p.nombre}`}>
            <b>{p.nombre}</b><span>{d.precio == null ? "sin precio" : fmt(d.precio)}</span></button>; })}
      </div>
      {!q.trim() && aLaVista.length > 12 && <div className="text-xs text-muted" style={{ marginTop: 6 }}>Se ven los 12 que más se venden; busca para ver los otros {aLaVista.length - 12}.</div>}
    </div>

    {v.renglones.length > 0 && <div className="card no-print" aria-label="Lo que lleva">
      {hechos.map((r, i) => { const d = leerDiferencia(r.cuenta.diferencia);
        return <div key={r.productoId} className="pos-renglon" aria-label={`Renglón de ${r.producto?.nombre}`}>
          <div className="flex-b"><b>{r.producto?.nombre}</b><button className="btn-ghost" aria-label={`Quitar ${r.producto?.nombre}`} onClick={() => pon({ renglones: v.renglones.filter((_, j) => j !== i) })}>✕</button></div>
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
    <pre className="pos-ticket printable" aria-label="Ticket">{texto}</pre>
    <div className="pos-pagos no-print">
      <button className="btn" onClick={() => window.print()}>Imprimir</button>
      <button className="btn" onClick={compartir}>Mandar el ticket</button>
      {onOtra && <button className="btn btn-accent" onClick={onOtra}>Otra venta</button>}
    </div>
  </div>);
}

// ── Precios del día ─────────────────────────────────────────────────────────
function Precios({ eventos, hoy, add, sello, setHecho, dice, setDice }) {
  const tabla = preciosDelDia(eventos, hoy);
  const [nuevos, setNuevos] = useState({});
  const cambiados = tabla.filter(p => nuevos[p.id] != null && nuevos[p.id] !== "" && Number(nuevos[p.id]) !== p.precio);
  const guardarTodos = () => {
    const hechos = []; let ev = eventos;
    for (const p of cambiados) { const r = ponerPrecio({ ...sello(), eventos: ev, productoId: p.id, precio: nuevos[p.id] }); if (!r.ok) { setDice(r.dice); return; } hechos.push(r.evento); ev = [...ev, r.evento]; }
    hechos.forEach(e => add("eventos", e)); setNuevos({}); setDice(""); setHecho(`Precio de hoy puesto en ${hechos.length} producto${hechos.length === 1 ? "" : "s"}. Lo ya vendido se queda con el precio al que se vendió.`);
  };
  if (!tabla.length) return <div className="card"><div className="text-sm">Todavía no hay productos activos.</div></div>;
  return (<div className="card captura" aria-label="Precios del día">
    <div className="card-title">Precios de hoy, {diaConNombre(hoy)}</div>
    <div className="text-xs text-muted" style={{ marginBottom: 8 }}>Cambia sólo los que se movieron; los demás siguen con el precio que traían. Cada cambio queda guardado con su fecha.</div>
    {tabla.map(p => <div key={p.id} className="pos-precio-fila">
      <div><b>{p.nombre}</b><div className="text-xs text-muted">{p.precio == null ? "Sin precio todavía" : `${fmt(p.precio)} por kilo${p.deHoy ? " · puesto hoy" : ` · desde el ${diaConNombre(p.desde)}`}`}</div></div>
      <input className="inp" type="number" inputMode="decimal" step="any" placeholder={p.precio == null ? "Precio" : String(p.precio)} aria-label={`Precio de hoy de ${p.nombre}`} value={nuevos[p.id] ?? ""} onChange={e => { setNuevos({ ...nuevos, [p.id]: e.target.value }); setDice(""); setHecho(""); }} />
    </div>)}
    <div className="captura-pie">{dice && <div className="text-sm" role="alert" style={{ color: "var(--red)" }}>{dice}</div>}
      <button className="btn btn-accent" disabled={!cambiados.length} onClick={guardarTodos}>{cambiados.length ? `Guardar ${cambiados.length} precio${cambiados.length === 1 ? "" : "s"}` : "Guardar precios"}</button></div>
  </div>);
}

// ── Ventas del día ──────────────────────────────────────────────────────────
function Ventas({ eventos, hoy, upd, session, puede, negocio }) {
  const [dia, setDia] = useState(hoy), [abierta, setAbierta] = useState(null);
  const lista = ventasDe(eventos, { desde: dia, hasta: dia }).reverse(), r = resumenDeVentas(eventos, dia);
  const cancelar = async (venta) => {
    const motivo = await pedirTexto(`¿Por qué se cancela el ticket ${venta.folio}? Queda escrito con tu nombre; la venta no se borra.`); if (!motivo || !motivo.trim()) return;
    const x = cancelarVenta(venta._evento, { motivo, quien: quienDe(session), cuando: new Date().toISOString() });
    if (x.ok) upd("eventos", x.evento); else avisar(x.dice);
  };
  return (<>
    <div className="card no-print">
      <div className="flex-b"><button className="btn btn-sm" aria-label="Día anterior" onClick={() => { setDia(sumarDias(dia, -1)); setAbierta(null); }}>‹</button>
        <b>{dia === hoy ? "Hoy, " : ""}{diaConNombre(dia)}</b>
        <button className="btn btn-sm" aria-label="Día siguiente" disabled={dia >= hoy} onClick={() => { setDia(sumarDias(dia, 1)); setAbierta(null); }}>›</button></div>
      {!r.tickets && !r.canceladas ? <div className="text-sm text-muted" style={{ marginTop: 8 }}>No hay ventas registradas ese día.</div> : <>
        <div className="flex-b" style={{ marginTop: 8 }}><span className="text-sm">{r.tickets} ticket{r.tickets === 1 ? "" : "s"} · {r.kilos} kg</span><b aria-label="Vendido en el día">{fmt(r.total)}</b></div>
        {Object.entries(FORMAS_DE_PAGO).filter(([f]) => r.porForma[f]).map(([f, lb]) => <div key={f} className="flex-b text-sm"><span>{lb}</span><span>{fmt(r.porForma[f])}</span></div>)}
        <div className="text-xs text-muted" style={{ marginTop: 6 }}>Producto del rancho {fmt(r.porClase.rancho)} · de terceros {fmt(r.porClase.terceros)}{r.canceladas ? ` · ${r.canceladas} cancelada${r.canceladas === 1 ? "" : "s"}` : ""}</div>
        {(r.porCobrar.length > 0 || r.porEntregar.length > 0) && <div className="text-xs" style={{ marginTop: 6 }}>{r.porCobrar.length > 0 && <>Por cobrar: {r.porCobrar.length} ({fmt(r.porCobrar.reduce((s, x) => sumarDinero(s, x.total), 0))}). </>}{r.porEntregar.length > 0 && <>Por entregar: {r.porEntregar.length}.</>}</div>}
      </>}
      <div className="text-xs text-muted" style={{ marginTop: 6 }}>Cobrar lo pendiente, marcar entregado y el cierre de caja llegan en la siguiente etapa.</div>
    </div>
    {lista.map(x => <div key={x.id} className="card" aria-label={`Ticket ${x.folio}`} style={x.cancelada ? { opacity: 0.6 } : undefined}>
      <div className="flex-b no-print"><span style={x.cancelada ? { textDecoration: "line-through" } : undefined}><b>{x.folio}</b> · {horaDe(x.cuando)} · {x.cliente}</span><b>{fmt(x.total)}</b></div>
      <div className="text-xs text-muted no-print">{FORMAS_DE_PAGO[x.formaPago]}{x.entrega === "por_entregar" ? ` · por entregar${x.quienLleva ? " (" + x.quienLleva + ")" : ""}` : ""} · {x.quien}{x.cancelada ? ` · CANCELADA: ${x.motivo}` : ""}</div>
      <div className="flex no-print" style={{ gap: 6, marginTop: 6 }}>
        <button className="btn btn-sm" aria-expanded={abierta === x.id} onClick={() => setAbierta(abierta === x.id ? null : x.id)}>{abierta === x.id ? "Ocultar" : "Ver ticket"}</button>
        {puede && !x.cancelada && <button className="btn btn-sm" aria-label={`Cancelar el ticket ${x.folio}`} onClick={() => cancelar(x)}>Cancelar</button>}
      </div>
      {abierta === x.id && <TicketHecho venta={x} negocio={negocio} titulo={`Ticket ${x.folio}`} />}
    </div>)}
  </>);
}

// ── Productos ───────────────────────────────────────────────────────────────
function Productos({ eventos, catalogo, hoy, add, sello, puede, setHecho, dice, setDice }) {
  const [f, setF] = useState(null), [historial, setHistorial] = useState(null);
  const categorias = categoriasDeBodega(eventos);
  const guardar_ = () => {
    const r = guardarProducto({ ...sello(), productoId: f.id || "", nombre: f.nombre, categoria: f.categoria, clase: f.clase, activo: f.activo });
    if (!r.ok) { setDice(r.dice); return; }
    const hechos = [r.evento];
    if (f.precio !== "" && f.precio != null) { const p = ponerPrecio({ ...sello(), eventos: [...eventos, r.evento], productoId: r.evento.datos.productoId, precio: f.precio }); if (!p.ok && !p.igual) { setDice(p.dice); return; } if (p.ok) hechos.push(p.evento); }
    hechos.forEach(e => add("eventos", e)); setF(null); setDice(""); setHecho(`${r.evento.datos.nombre} quedó ${f.id ? "cambiado" : "dado de alta"}.`);
  };
  const activar = (p, activo) => { const r = guardarProducto({ ...sello(), productoId: p.id, nombre: p.nombre, categoria: p.categoria, clase: p.clase, activo }); if (r.ok) { add("eventos", r.evento); setHecho(`${p.nombre} quedó ${activo ? "activo" : "desactivado: ya no sale para vender"}.`); } else avisar(r.dice); };
  return (<>
    {puede && !f && <button className="btn btn-accent" style={{ width: "100%", marginBottom: 10 }} onClick={() => { setF({ nombre: "", categoria: "", clase: "", activo: true, precio: "" }); setDice(""); setHecho(""); }}>Nuevo producto</button>}
    {f && <div className="card captura" aria-label="Producto">
      <div className="card-title">{f.id ? "Cambiar el producto" : "Nuevo producto"}</div>
      <label className="text-sm">Nombre<input className="inp" aria-label="Nombre del producto" value={f.nombre} onChange={e => setF({ ...f, nombre: e.target.value })} /></label>
      <label className="text-sm">Categoría<input className="inp" list="pos-categorias" aria-label="Categoría del producto" value={f.categoria} onChange={e => setF({ ...f, categoria: e.target.value })} /></label>
      <datalist id="pos-categorias">{categorias.map(c => <option key={c} value={c} />)}</datalist>
      <div className="text-sm" style={{ marginTop: 6 }}>¿De quién es la mercancía?</div>
      <div className="pos-chips">{Object.entries(CLASES).map(([c, lb]) => <button key={c} className={`btn btn-sm${f.clase === c ? " btn-accent" : ""}`} aria-pressed={f.clase === c} onClick={() => setF({ ...f, clase: c })}>{lb}</button>)}</div>
      <div className="text-xs text-muted">Lo del rancho está en consignación: sigue siendo del rancho hasta que se vende. Lo de terceros es lo que la bodega compra para vender.</div>
      {!f.id && <label className="text-sm">Precio de hoy por kilo (opcional)<input className="inp" type="number" inputMode="decimal" step="any" aria-label="Precio de hoy del producto" value={f.precio} onChange={e => setF({ ...f, precio: e.target.value })} /></label>}
      <div className="captura-pie">{dice && <div className="text-sm" role="alert" style={{ color: "var(--red)" }}>{dice}</div>}
        <div className="flex" style={{ gap: 6 }}><button className="btn btn-sm" onClick={() => { setF(null); setDice(""); }}>No</button><button className="btn btn-accent" onClick={guardar_}>Guardar el producto</button></div></div>
    </div>}
    {!catalogo.length && !f && <div className="text-sm text-muted" style={{ textAlign: "center", padding: "24px 0" }}>Todavía no hay productos.</div>}
    {catalogo.map(p => { const d = precioEn(eventos, p.id, hoy);
      return <div key={p.id} className="card" aria-label={`Producto ${p.nombre}`} style={p.activo ? undefined : { opacity: 0.6 }}>
        <div className="flex-b"><b>{p.nombre}</b><b>{d.precio == null ? "sin precio" : fmt(d.precio)}</b></div>
        <div className="text-xs text-muted">{p.categoria || "Sin categoría"} · {CLASES[p.clase] || p.clase}{p.activo ? "" : " · desactivado"}</div>
        <div className="flex" style={{ gap: 6, marginTop: 6, flexWrap: "wrap" }}>
          {puede && <button className="btn btn-sm" onClick={() => { setF({ id: p.id, nombre: p.nombre, categoria: p.categoria, clase: p.clase, activo: p.activo }); setDice(""); setHecho(""); }}>Cambiar</button>}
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

// Punto de venta → pestaña «Facturas» (15 dic). La bodega marca los tickets de un cliente y pide la factura; a quien
// factura le llega ARMADA (datos fiscales, conceptos, tickets y total), la hace donde siempre y aquí sólo dice con qué
// RFC salió y su folio. Todo lo decide src/facturasBodega.js; aquí se pinta. No timbra ni calcula impuestos.
import { useMemo, useState } from "react";
import { fmt, diaConNombre, sumarDinero, sumarDias } from "../calculos.js";
import { avisar } from "../avisar.js";
import { coincide } from "../facilidad.js";
import { CLIENTE_GENERAL, ventasDe } from "../bodega.js";
import { REGIMENES, USOS, revisarFiscales, guardarFiscales, fiscalesDeClientes, pedirFactura, facturasPedidas, facturaDeVentas, marcarFacturada, facturadoPorEmisor, textoDeSolicitud } from "../facturasBodega.js";

const VACIOS = { rfc: "", razon: "", cp: "", regimen: "", uso: "G01", correo: "" };
const ESTADO = { pedida: ["Por hacer", "var(--accent)"], hecha: ["Hecha", "var(--safe)"], cancelada: ["Cancelada", "var(--red)"] };
const DIAS_QUE_SE_OFRECEN = 90;   // un ticket más viejo casi nunca se factura; se encuentra buscando al cliente

function DatosFiscales({ f, setF }) {
  const pon = (k) => (e) => setF({ ...f, [k]: e.target.value });
  return (<>
    <label className="text-sm">RFC<input className="inp" aria-label="RFC del cliente" autoCapitalize="characters" autoComplete="off" value={f.rfc} onChange={pon("rfc")} /></label>
    <label className="text-sm">Nombre o razón social, como en su constancia<input className="inp" aria-label="Razón social" autoComplete="off" value={f.razon} onChange={pon("razon")} /></label>
    <div className="flex" style={{ gap: 6 }}>
      <label className="text-sm" style={{ flex: 1 }}>Código postal<input className="inp" inputMode="numeric" maxLength={5} aria-label="Código postal fiscal" value={f.cp} onChange={pon("cp")} /></label>
      <label className="text-sm" style={{ flex: 1 }}>Uso<select className="inp" aria-label="Uso del CFDI" value={f.uso} onChange={pon("uso")}>{Object.entries(USOS).map(([k, v]) => <option key={k} value={k}>{k} · {v}</option>)}</select></label>
    </div>
    <label className="text-sm">Régimen fiscal<select className="inp" aria-label="Régimen fiscal" value={f.regimen} onChange={pon("regimen")}><option value="">Escoge…</option>{Object.entries(REGIMENES).map(([k, v]) => <option key={k} value={k}>{k} · {v}</option>)}</select></label>
    <label className="text-sm">Correo a donde se manda (opcional)<input className="inp" type="email" aria-label="Correo para la factura" autoComplete="off" value={f.correo} onChange={pon("correo")} /></label>
  </>);
}

export default function FacturasBodega({ eventos, clientes, hoy, add, sello, puede, session, titulares = [], setHecho, dice, setDice, cancelarHecho }) {
  const factura = session?.role === "admin" && !session?.vista;   // quien factura; la base no distingue estos hechos entre quienes ven la bodega
  const [q, setQ] = useState(""), [clienteId, setClienteId] = useState(""), [marcados, setMarcados] = useState([]), [nota, setNota] = useState("");
  const [f, setF] = useState(null), [abierta, setAbierta] = useState(""), [h, setH] = useState(null), [verTodas, setVerTodas] = useState(false);
  const fiscales = useMemo(() => fiscalesDeClientes(eventos), [eventos]);
  const pedidas = useMemo(() => facturasPedidas(eventos), [eventos]);
  const libres = useMemo(() => { const ya = facturaDeVentas(eventos); return ventasDe(eventos, { desde: sumarDias(hoy, -DIAS_QUE_SE_OFRECEN) }).filter(v => !v.cancelada && !ya.has(v.id)).sort((a, b) => String(b.cuando).localeCompare(String(a.cuando))); }, [eventos, hoy]);
  const porCliente = useMemo(() => { const m = new Map(); for (const v of libres) m.set(v.clienteId, [...(m.get(v.clienteId) || []), v]); return m; }, [libres]);
  const conTickets = [...(porCliente.has(CLIENTE_GENERAL.id) ? [CLIENTE_GENERAL] : []), ...clientes.filter(c => porCliente.has(c.id))];
  const aLaMano = (q.trim() ? conTickets.filter(c => coincide(q, c.nombre)) : conTickets).slice(0, 12);
  const cliente = clienteId ? (clienteId === CLIENTE_GENERAL.id ? CLIENTE_GENERAL : clientes.find(c => c.id === clienteId)) : null;
  const suyos = cliente ? porCliente.get(cliente.id) || [] : [], guardados = cliente ? fiscales.get(cliente.id) : null, esGeneral = cliente?.id === CLIENTE_GENERAL.id;
  const total = suyos.filter(v => marcados.includes(v.id)).reduce((s, v) => sumarDinero(s, v.total), 0);
  const escoger = (c) => { setClienteId(c.id); setMarcados([]); setNota(""); setQ(""); setDice(""); setHecho(""); setF(fiscales.get(c.id) ? null : { ...VACIOS }); };
  const alternar = (id) => setMarcados(m => (m.includes(id) ? m.filter(x => x !== id) : [...m, id]));

  const guardarDatos = () => {
    const r = guardarFiscales({ ...sello(), clienteId: cliente.id, fiscales: f });
    if (!r.ok) { setDice(r.dice); return; }
    add("eventos", r.evento); setF(null); setDice(""); setHecho(`Los datos fiscales de ${cliente.nombre} quedaron guardados: ya no hay que volver a pedirlos.`);
  };
  const pedir = () => {
    const dictados = esGeneral || f ? f : null;
    if (dictados && !esGeneral) { const g = guardarFiscales({ ...sello(), clienteId: cliente.id, fiscales: dictados }); if (!g.ok) { setDice(g.dice); return; } add("eventos", g.evento); }
    const r = pedirFactura({ ...sello(), ventaIds: marcados, fiscales: dictados ? revisarFiscales(dictados).fiscales || dictados : null, nota });
    if (!r.ok) { setDice(r.dice); return; }
    add("eventos", r.evento); setClienteId(""); setMarcados([]); setNota(""); setF(null); setDice("");
    setHecho(`Factura pedida para ${r.evento.datos.fiscales.razon}: ${r.evento.datos.tickets.length} ${r.evento.datos.tickets.length === 1 ? "ticket" : "tickets"}, ${fmt(r.evento.datos.total)}. Le llega armada a quien factura.`);
  };
  const copiar = async (p) => { try { await navigator.clipboard.writeText(textoDeSolicitud(p, { dinero: fmt })); avisar("La solicitud quedó copiada."); } catch { avisar("Este aparato no dejó copiarla: está completa aquí en la pantalla."); } };
  const conRfc = (titulares || []).filter(t => t.rfc);
  const hacer = (p) => {
    const t = conRfc.find(x => x.id === h.emisorId), emisor = t ? { id: t.id, rfc: t.rfc, nombre: t.nombre } : { rfc: h.rfc, nombre: "" };
    const r = marcarFacturada({ ...sello(), pedidoId: p.id, emisor, folio: h.folio, fechaFactura: h.fecha });
    if (!r.ok) { setDice(r.dice); return; }
    add("eventos", r.evento); setH(null); setDice(""); setHecho(`Quedó anotada la factura de ${p.fiscales.razon} con el RFC ${r.evento.datos.emisor.rfc}.`);
  };
  const porHacer = pedidas.filter(p => p.estado === "pedida"), otras = pedidas.filter(p => p.estado !== "pedida");
  const delAnio = useMemo(() => facturadoPorEmisor(eventos, hoy.slice(0, 4)), [eventos, hoy]);

  return (<>
    {puede && <div className="card captura" aria-label="Pedir una factura">
      <div className="card-title">Pedir una factura</div>
      {!cliente && <>
        <div className="text-xs text-muted">Escoge al cliente y marca sus tickets. A quien factura le llega armada, con todo.</div>
        <input className="inp" type="search" autoComplete="off" placeholder="Buscar cliente…" aria-label="Buscar cliente para facturar" style={{ marginTop: 8 }} value={q} onChange={e => setQ(e.target.value)} />
        <div className="pos-chips" role="group" aria-label="Clientes con tickets sin facturar">{aLaMano.map(c => <button key={c.id} className="btn btn-sm" onClick={() => escoger(c)}>{c.nombre} · {(porCliente.get(c.id) || []).length}</button>)}</div>
        {!conTickets.length && <div className="text-sm text-muted" style={{ marginTop: 8 }}>No hay tickets de los últimos tres meses sin factura pedida.</div>}
      </>}
      {cliente && <>
        <div className="flex-b"><b>{cliente.nombre}</b><button className="btn btn-sm" style={{ width: "auto" }} onClick={() => { setClienteId(""); setF(null); setDice(""); }}>Otro cliente</button></div>
        {guardados && !f && <div className="text-sm" aria-label="Datos fiscales guardados" style={{ marginTop: 6 }}>{guardados.razon}<div className="text-xs text-muted">RFC {guardados.rfc} · CP {guardados.cp} · régimen {guardados.regimen} · uso {guardados.uso}{guardados.correo ? ` · ${guardados.correo}` : ""}</div>
          <button className="btn btn-sm" style={{ marginTop: 4, width: "auto" }} onClick={() => setF({ ...VACIOS, ...guardados })}>Cambiar sus datos</button></div>}
        {f && <div aria-label="Datos fiscales" style={{ marginTop: 6 }}>
          <div className="text-xs text-muted">{esGeneral ? "Es una venta al cliente general: sus datos fiscales se dictan aquí y van sólo en esta factura." : guardados ? "Corrige lo que cambió." : "Es la primera vez que se le factura: sus datos se piden una vez y quedan guardados."}</div>
          <DatosFiscales f={f} setF={setF} />
          {!esGeneral && guardados && <div className="flex" style={{ gap: 6, marginTop: 6 }}><button className="btn btn-sm" onClick={() => { setF(null); setDice(""); }}>No cambiar</button><button className="btn btn-sm" onClick={guardarDatos}>Guardar sus datos</button></div>}
        </div>}
        <div className="text-sm" style={{ marginTop: 10 }}><b>Sus tickets sin factura</b> <button className="acc-link" style={{ fontSize: 12 }} onClick={() => setMarcados(marcados.length === suyos.length ? [] : suyos.map(v => v.id))}>{marcados.length === suyos.length ? "Quitar todos" : "Marcar todos"}</button></div>
        {suyos.map(v => <label key={v.id} className="pos-lleva text-sm" style={{ display: "flex", justifyContent: "space-between", gap: 8 }}><span><input type="checkbox" aria-label={`Ticket ${v.folio}`} checked={marcados.includes(v.id)} onChange={() => alternar(v.id)} /> {v.folio} · {diaConNombre(v.fecha)}</span><b>{fmt(v.total)}</b></label>)}
        <label className="text-sm">Nota para quien factura (opcional)<input className="inp" aria-label="Nota para quien factura" value={nota} onChange={e => setNota(e.target.value)} /></label>
        <div className="captura-pie">{dice && <div className="text-sm" role="alert" style={{ color: "var(--red)" }}>{dice}</div>}
          <button className="btn btn-accent" disabled={!marcados.length} onClick={pedir}>{marcados.length ? `Pedir factura de ${marcados.length} ${marcados.length === 1 ? "ticket" : "tickets"} · ${fmt(total)}` : "Marca los tickets"}</button></div>
      </>}
    </div>}

    <div className="card-title" style={{ margin: "14px 4px 6px" }}>Facturas por hacer{porHacer.length ? ` (${porHacer.length})` : ""}</div>
    {!porHacer.length && <div className="text-sm text-muted" style={{ padding: "4px 4px 10px" }}>No hay ninguna pendiente.</div>}
    {[...porHacer, ...(verTodas ? otras : otras.slice(0, 5))].map(p => <div key={p.id} className="card" aria-label={`Factura de ${p.fiscales.razon}`}>
      <div className="flex-b"><b>{p.fiscales.razon}</b><span className="text-xs" style={{ color: ESTADO[p.estado][1], fontWeight: 800 }}>{ESTADO[p.estado][0]}</span></div>
      <div className="text-xs text-muted">RFC {p.fiscales.rfc} · {p.tickets.length} {p.tickets.length === 1 ? "ticket" : "tickets"} · <b>{fmt(p.total)}</b> · la pidió {p.pidio} el {diaConNombre(p.fecha)}</div>
      {p.estado === "hecha" && <div className="text-xs" style={{ marginTop: 4 }}>Facturó el RFC {p.hecha.emisor.rfc}{p.hecha.emisor.nombre ? ` (${p.hecha.emisor.nombre})` : ""} el {diaConNombre(p.hecha.fechaFactura)} · folio {p.hecha.folio}</div>}
      {p.estado === "cancelada" && <div className="text-xs" style={{ marginTop: 4 }}>Se canceló: {p.motivo}</div>}
      <div className="pos-chips">
        <button className="btn btn-sm" style={{ width: "auto" }} onClick={() => setAbierta(abierta === p.id ? "" : p.id)}>{abierta === p.id ? "Cerrar" : "Verla completa"}</button>
        <button className="btn btn-sm" style={{ width: "auto" }} onClick={() => copiar(p)}>Copiar</button>
        {factura && p.estado === "pedida" && h?.id !== p.id && <button className="btn btn-sm btn-accent" style={{ width: "auto" }} onClick={() => { setH({ id: p.id, emisorId: conRfc[0]?.id || "", rfc: "", folio: "", fecha: hoy }); setDice(""); }}>Ya la hice</button>}
        {(puede || factura) && p.estado === "pedida" && <button className="btn btn-sm" style={{ width: "auto", color: "var(--red)" }} onClick={() => cancelarHecho(p._evento, "esta solicitud de factura")}>Cancelar</button>}
      </div>
      {abierta === p.id && <pre className="text-xs" aria-label="La solicitud completa" style={{ whiteSpace: "pre-wrap", margin: "8px 0 0", fontFamily: "inherit" }}>{textoDeSolicitud(p, { dinero: fmt })}</pre>}
      {h?.id === p.id && <div aria-label="Con qué quedó facturada" style={{ marginTop: 8 }}>
        <label className="text-sm">Con qué RFC se facturó<select className="inp" aria-label="RFC que facturó" value={h.emisorId} onChange={e => setH({ ...h, emisorId: e.target.value })}>{conRfc.map(t => <option key={t.id} value={t.id}>{t.nombre} · {t.rfc}</option>)}<option value="">Otro RFC…</option></select></label>
        {!h.emisorId && <label className="text-sm">RFC<input className="inp" aria-label="Otro RFC que facturó" autoCapitalize="characters" value={h.rfc} onChange={e => setH({ ...h, rfc: e.target.value })} /></label>}
        <label className="text-sm">Folio fiscal de la factura<input className="inp" aria-label="Folio fiscal" autoComplete="off" placeholder="00000000-0000-0000-0000-000000000000" value={h.folio} onChange={e => setH({ ...h, folio: e.target.value })} /></label>
        <label className="text-sm">Fecha de la factura<input className="inp" type="date" aria-label="Fecha de la factura" max={hoy} value={h.fecha} onChange={e => setH({ ...h, fecha: e.target.value })} /></label>
        {dice && <div className="text-sm" role="alert" style={{ color: "var(--red)" }}>{dice}</div>}
        <div className="flex" style={{ gap: 6, marginTop: 6 }}><button className="btn btn-sm" onClick={() => { setH(null); setDice(""); }}>No</button><button className="btn btn-accent" onClick={() => hacer(p)}>Guardar que ya se facturó</button></div>
      </div>}
    </div>)}
    {otras.length > 5 && !verTodas && <button className="acc-link" onClick={() => setVerTodas(true)}>Ver las {otras.length - 5} anteriores</button>}

    {factura && delAnio.length > 0 && <div className="card" aria-label="Facturado desde aquí este año">
      <div className="card-title">Facturado desde aquí en {hoy.slice(0, 4)}, por RFC</div>
      {delAnio.map(x => <div key={x.rfc} className="flex-b text-sm"><span>{x.nombre || x.rfc}<span className="text-xs text-muted"> · {x.facturas} {x.facturas === 1 ? "factura" : "facturas"}</span></span><b>{fmt(x.total)}</b></div>)}
      <div className="text-xs text-muted" style={{ marginTop: 6 }}>Sólo cuenta lo que se pidió por aquí; lo facturado por fuera no aparece. Los importes son los del ticket, sin impuestos.</div>
    </div>}
  </>);
}

// LAS FACTURAS DE UN JALÓN, EN PANTALLA (24 dic). Va en Importar documentos → Facturas: por proveedor, un menú de para qué fue lo suyo y un
// solo botón. Las reglas viven en src/facturasDeUnJalon.js; aquí sólo se enseña, se pregunta y se guarda por las puertas de siempre.
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { fmt, fechaCorta, periodoCorto, sumarDinero } from "../calculos.js";
import { avisar, preguntar } from "../avisar.js";
import { today, quienDe, ReglasDelRancho } from "../piezas.jsx";
import { seRecuperaElIva, dichoDeSusNotas } from "../ivaDeFacturas.js";
import { T_DOC } from "../importacion.js";
import { aplicarOps, conFicha, EsElMismo } from "./deudas.jsx";
import { menuDeDestinos, valoresDe, nombreDeDestino, destinoDeGasto, revisarDicho, meterFacturas, dichoDeLoMetido, dichoQueSigue, anotarPagos, aplicarNotas, facturasMetidas, cambiarDestino, quitarDeLasCuentas, regresarDescartadas, DONDE_YA_CUENTA, NO_CUENTA } from "../facturasDeUnJalon.js";

const n = (k, uno, varios) => `${k} ${k === 1 ? uno : varios}`, facturas = (k) => n(k, "factura", "facturas");
const corta = (t, tope = 44) => { const x = String(t || "").trim(); return x.length > tope ? `${x.slice(0, tope).trim()}…` : x; };
const PRIMEROS = 12, DE_A = 30;
const RAYITA = { borderTop: "1px solid var(--border-soft)", padding: "12px 0" }, MENUS = { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 220px), 1fr))", gap: 8, marginTop: 6 };
const SI = { si: true, no: false }, deSi = (v) => (v === true ? "si" : v === false ? "no" : "");

// ¿PARA QUÉ FUE? El mismo menú para un proveedor, para una factura y para corregir. `vacia`: lo que dice sin contestar ("" = no hay esa opción).
const MenuDestino = memo(function MenuDestino({ menu, valor, vacia, que, clave, onDecir, despues = false, propuesta = false, sobra = "" }) {
  return <select className="inp" aria-label={que} value={valor} style={propuesta ? { borderColor: "var(--gold)" } : undefined} onChange={e => onDecir(clave, "destino", e.target.value)}>
    {vacia && <option value="">{vacia}</option>}
    {sobra && <option value={valor}>{sobra}</option>}
    {menu.sueltas.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
    {menu.grupos.map(g => <optgroup key={g.que} label={g.nombre}>{g.opciones.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</optgroup>)}
    <optgroup label="No cuenta">{menu.noCuenta.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</optgroup>
    {despues && <option value="despues">Dejar para después</option>}
  </select>;
});
const MenuSiNo = ({ valor, pregunta, si, no, que, onCambio }) => <select className="inp" aria-label={que} value={deSi(valor)} onChange={e => onCambio(SI[e.target.value])}><option value="">{pregunta}</option><option value="si">{si}</option><option value="no">{no}</option></select>;
const Plegable = ({ titulo, abierto, onAbrir }) => <button className="btn-ghost text-sm" style={{ width: "100%", textAlign: "left", padding: "10px 0", minHeight: 44 }} aria-expanded={abierto} onClick={onAbrir}>{titulo} <span aria-hidden="true">{abierto ? "▾" : "▸"}</span></button>;
const seParece = (p) => `${DONDE_YA_CUENTA[p.de]}: "${corta(p.que || "sin concepto", 36)}", ${fechaCorta(p.fecha)}`, laDe = (f) => `La de ${fmt(f.total)}${f.notas.length ? ` (${fmt(f.neto)} con su nota de crédito)` : ""} del ${fechaCorta(f.fecha)}`;
// Lo que se pregunta de las que se parecen a algo que ya cuenta: siempre se pregunta, aunque sea igualita.
const siSonLasMismas = (l) => (l.length === 1 ? `${laDe(l[0])} se parece a ${seParece(l[0].parecida)}. ¿Es la misma?` : `${l.length} se parecen a algo que ya cuenta. ${l.slice(0, 3).map(f => `${laDe(f)}: ${seParece(f.parecida)}.`).join(" ")}${l.length > 3 ? ` Y otras ${l.length - 3}.` : ""} ¿Son las mismas?`);

// Una factura, dentro de «Ver las N»: lo suyo manda sobre lo de su proveedor. `sola`: es la única de su proveedor, se contesta arriba.
function UnaFactura({ f, g, x, menu, onDecir, sola, varias }) {
  const de = `la del ${fechaCorta(f.fecha)} por ${fmt(f.total)} de ${g.nombre}`, p = f.parecida, sinPago = f.credito && !f.pagos.length && !f.deuda, escoger = p && (varias || f.candidatos.length > 1);
  const detalle = [f.folio && `Folio ${f.folio}`, dichoDeSusNotas(f.notas, f.total), f.ivaNeto > 0 && `trae ${fmt(f.ivaNeto)} de IVA`, f.retenido > 0 && `ya sin ${fmt(f.retenido)} retenidos`, f.credito && (f.pagos.length ? `a crédito; se pagó ${f.pagos.map(y => `${fmt(y.monto)} el ${fechaCorta(y.fecha)}`).join(", ")}` : "a crédito"), f.historico && "estaba en el histórico", f.cancelado && `su gasto se canceló: ${f.cancelado}`].filter(Boolean).join(" · ");
  return <div style={{ ...RAYITA, padding: "8px 0 8px 10px" }}>
    <div className="flex-b text-sm" style={{ alignItems: "flex-start" }}><span>{fechaCorta(f.fecha)} · {corta(f.concepto || "sin concepto", 90)}</span><b style={{ flex: "0 0 auto" }}>{fmt(f.neto)}</b></div>
    {detalle && <div className="text-xs text-muted">{detalle}</div>}
    {p && <div className="text-xs" style={{ color: "var(--gold)" }}>Se parece a {seParece(p)}</div>}
    {(!sola || escoger) && <div style={MENUS}>
      {!sola && <MenuDestino menu={menu} valor={x.destino || ""} vacia="Igual que las demás" que={`Para qué fue ${de}`} clave={f.uuid} onDecir={onDecir} despues />}
      {escoger && <select className="inp" aria-label={`¿Es la misma ${de}?`} value={x.es || ""} onChange={e => onDecir(f.uuid, "es", e.target.value)}><option value="">Lo que dije arriba</option>
        {f.candidatos.length ? f.candidatos.map(c => <option key={c.registro.id} value={c.registro.id}>Es: {corta(c.registro.concepto || c.registro.proveedor || "un gasto", 30)}, {fechaCorta(c.registro.fecha)}</option>) : <option value="misma">Sí, es la misma</option>}
        <option value="otra">No, es otra</option></select>}
      {!sola && sinPago && <MenuSiNo valor={x.pagada} pregunta="¿Ya se pagó?" si="Sí, ya se pagó" no="No, se debe" que={`¿Ya se pagó ${de}?`} onCambio={v => onDecir(f.uuid, "pagada", v)} />}
    </div>}
  </div>;
}

// Un proveedor con todas sus facturas: un menú contesta por todas.
function Proveedor({ g, dicho, rev, menu, data, onDecir }) {
  const [ver, setVer] = useState(false), [tope, setTope] = useState(DE_A), x = dicho[g.clave] || {}, propone = !x.destino && g.propuesto, valor = x.destino || g.propuesto?.valor || "", parecidas = g.facturas.filter(f => f.parecida), cambian = g.facturas.filter(f => f.cambia), sola = g.n === 1, una = parecidas.length === 1, debe = g.sinPago.n > 0 && (rev.faltaPago > 0 || x.pagadas != null);
  return <div role="group" aria-label={`Facturas de ${g.nombre}`} style={RAYITA}>
    <div className="flex-b" style={{ alignItems: "flex-start" }}><b className="text-sm" style={{ overflowWrap: "anywhere" }}>{g.nombre}</b><b style={{ flex: "0 0 auto" }}>{fmt(g.monto)}</b></div>
    <div className="text-xs text-muted">{facturas(g.n)} · {periodoCorto(g.desde, g.hasta)}{rev.faltan === 0 && !propone && <b style={{ color: "var(--safe)" }}> · contestado</b>}</div>
    {g.vende.length > 0 && <div className="text-xs">{g.vende.map(v => corta(v)).join(" · ")}</div>}
    {g.rebaja.n > 0 && <div className="text-xs text-muted">Ya {g.rebaja.n === 1 ? "va restada" : "van restadas"} {n(g.rebaja.n, "nota de crédito", "notas de crédito")} por {fmt(g.rebaja.monto)}.</div>}
    {g.notas.n > 0 && <div className="text-xs" style={{ color: "var(--gold)" }}>Trae {n(g.notas.n, "nota de crédito", "notas de crédito")} por {fmt(g.notas.monto)} que no se {g.notas.n === 1 ? "restó" : "restaron"}: abajo dice por qué.</div>}
    {g.igualitas.map(q => <div key={`${q.fecha}${q.total}`} className="text-xs" style={{ color: "var(--gold)" }}>Hay {q.n} igualitas de {fmt(q.total)} del {fechaCorta(q.fecha)}, con otro folio. Si a una la cancelaron, dilo en su menú.</div>)}
    {g.sinFactura.n > 0 && <div className="text-xs" style={{ color: "var(--gold)" }}>Ojo: de este proveedor ya hay {n(g.sinFactura.n, "gasto capturado", "gastos capturados")} sin factura por {fmt(g.sinFactura.monto)} en esos días. Si {g.sinFactura.n === 1 ? "es esto mismo" : "son esto mismo"}, se contaría dos veces.</div>}
    {cambian.map(f => <div key={f.uuid} className="text-xs" style={{ color: "var(--gold)" }}>{laDe(f)} cambia a la de {fmt(f.cambia.monto)} del {fechaCorta(f.cambia.fecha)}, que ya estaba metida: al meter ésta, aquélla se cancela.</div>)}
    <div style={MENUS}>
      <MenuDestino menu={menu} valor={valor} vacia={g.propuesto ? "" : "¿Para qué fue?"} que={`Para qué fue lo de ${g.nombre}`} clave={g.clave} onDecir={onDecir} despues={!!g.propuesto} propuesta={!!propone} />
      {debe && <MenuSiNo valor={x.pagadas} pregunta={g.sinPago.n === 1 ? "¿Ya se pagó?" : "¿Ya se pagaron?"} si={g.sinPago.n === 1 ? "Sí, ya se pagó" : "Sí, ya se pagaron"} no={g.sinPago.n === 1 ? "No, se debe" : "No, se deben"} que={`¿Ya se pagaron las de ${g.nombre}?`} onCambio={v => onDecir(g.clave, "pagadas", v)} />}
    </div>
    {propone && <div className="text-xs" style={{ color: "var(--gold)", marginTop: 4 }}>Propuesta: {nombreDeDestino(valor, data)}, como la vez pasada ({fechaCorta(g.propuesto.fecha)}). Cámbiala si no es.</div>}
    {valor === "almacen" && <div className="text-xs text-muted" style={{ marginTop: 4 }}>Es costo cuando se use. Falta darle entrada en Inventario (cuánto y de qué); ahí mismo di que es esta compra, para que el dinero no salga dos veces.</div>}
    {NO_CUENTA[valor] && <div className="text-xs text-muted" style={{ marginTop: 4 }}>No {sola ? "va" : "van"} a contar: {sola ? "queda descartada y se puede" : "quedan descartadas y se pueden"} regresar.</div>}
    {debe && <div className="text-xs text-muted" style={{ marginTop: 4 }}>{n(g.sinPago.n, "es a crédito", "son a crédito")} ({fmt(g.sinPago.monto)}) y no trae{g.sinPago.n === 1 ? "" : "n"} comprobante de pago. {x.pagadas === false ? `${g.sinPago.n === 1 ? "Se va" : "Se van"} también a Deudas.` : x.pagadas ? "El dinero sale el día de la factura." : ""}</div>}
    {parecidas.length > 0 && !NO_CUENTA[valor] && <div style={{ marginTop: 8 }}><EsElMismo pregunta={siSonLasMismas(parecidas)} mismo={una ? "Sí, es la misma" : "Sí, son las mismas"} otro={una ? "No, es otra" : "No, son otras"} valor={x.mismas === true ? "mismo" : x.mismas === false ? "otro" : ""} onCambio={v => onDecir(g.clave, "mismas", v === "mismo")} /></div>}
    <Plegable titulo={sola ? "Ver la factura" : `Ver las ${g.n}`} abierto={ver} onAbrir={() => setVer(v => !v)} />
    {ver && g.facturas.slice(0, tope).map(f => <UnaFactura key={f.uuid} f={f} g={g} x={dicho[f.uuid] || {}} menu={menu} onDecir={onDecir} sola={sola} varias={parecidas.length > 1} />)}
    {ver && g.n > tope && <button className="btn-ghost text-sm" onClick={() => setTope(t => t + DE_A)}>Ver más ({g.n - tope})</button>}
  </div>;
}

// Lo de un proveedor que ya está metido: su menú cambia de destino todos sus gastos a la vez. Se guarda con su botón, no al escoger.
function Metida({ g, menu, valores, data, onCambiar }) {
  const [ver, setVer] = useState(false), [tope, setTope] = useState(DE_A), [nuevo, setNuevo] = useState({});
  const poner = useCallback((clave, _campo, v) => setNuevo(y => ({ ...y, [clave]: v })), []);
  const corregir = (clave, gastos, valor, de, vacia) => { const v = nuevo[clave] ?? valor, cambia = v && v !== valor;
    return <div style={MENUS}><MenuDestino menu={menu} valor={v} vacia={valor ? "" : vacia} que={`Para qué fue ${de}`} clave={clave} onDecir={poner} sobra={v && !valores.has(v) ? nombreDeDestino(v, data) || "Otro" : ""} />
      {cambia && <button className="btn btn-accent btn-sm" style={{ width: "100%" }} onClick={async () => { if (await onCambiar(gastos, v, g.nombre)) setNuevo(y => ({ ...y, [clave]: undefined })); }}>{NO_CUENTA[v] ? (gastos.length === 1 ? "Cancelar ese gasto" : `Cancelar los ${gastos.length}`) : gastos.length === 1 ? "Cambiarlo" : `Cambiar los ${gastos.length}`}</button>}</div>; };
  return <div role="group" aria-label={`Ya metidas de ${g.nombre}`} style={RAYITA}>
    <div className="flex-b" style={{ alignItems: "flex-start" }}><b className="text-sm" style={{ overflowWrap: "anywhere" }}>{g.nombre}</b><b style={{ flex: "0 0 auto" }}>{fmt(g.monto)}</b></div>
    <div className="text-xs text-muted">{n(g.n, "gasto", "gastos")} con factura{g.destinos.length > 1 ? `: ${g.destinos.map(d => `${nombreDeDestino(d.valor, data) || "sin decir para qué"} (${d.n})`).join(", ")}` : ""}{g.fijas ? `. ${n(g.fijas, "se corrige", "se corrigen")} en su pantalla: ya ${g.fijas === 1 ? "tiene" : "tienen"} su entrada en el almacén o ${g.fijas === 1 ? "nació" : "nacieron"} en otro lado` : ""}</div>
    {g.fijas < g.n && corregir(g.clave, g.gastos, g.valor, `todo lo de ${g.nombre}`, g.destinos.length > 1 ? "Son de varios: ¿cambiarlos todos?" : "¿Para qué fue?")}
    {g.n > 1 && <Plegable titulo={`Ver los ${g.n}`} abierto={ver} onAbrir={() => setVer(v => !v)} />}
    {ver && g.gastos.slice(0, tope).map(e => <div key={e.id} style={{ ...RAYITA, padding: "8px 0 8px 10px" }}><div className="flex-b text-sm" style={{ alignItems: "flex-start" }}><span>{fechaCorta(e.fecha)} · {corta(e.concepto || "sin concepto", 90)}</span><b style={{ flex: "0 0 auto" }}>{fmt(e.monto)}</b></div>{e.notas?.length > 0 && <div className="text-xs text-muted">{dichoDeSusNotas(e.notas, e.totalFactura)}</div>}{corregir(e.id, [e], destinoDeGasto(e), `el gasto del ${fechaCorta(e.fecha)} por ${fmt(e.monto)} de ${g.nombre}`, "¿Para qué fue?")}</div>)}
    {ver && g.n > tope && <button className="btn-ghost text-sm" onClick={() => setTope(t => t + DE_A)}>Ver más ({g.n - tope})</button>}
  </div>;
}

// Lo que se subió y aquí no entra: se dice cuánto es y por qué.
function NoEntran({ lista }) {
  const { notas, anuladas, cambiadas, otraMoneda, emitidas, nomina, entreTitulares, otros } = lista.fuera, { sinFactura, noCaben } = lista.pagos;
  const l = [[notas.n, "Notas de crédito que no se restaron", fmt(notas.monto), `${Object.entries(notas.porque).map(([porque, k]) => `${k}: ${porque}`).join(". ")}.`], [anuladas.n, "Las que su nota de crédito dejó en cero", fmt(anuladas.monto), "Se devolvió todo: no hay gasto que contar."], [cambiadas.n, "Las que el proveedor cambió por otra", fmt(cambiadas.monto), "Cuenta la nueva; la de antes ya no vale."], [otraMoneda.n, "En otra moneda", Object.entries(otraMoneda.por).map(([m, x]) => `${fmt(x)} ${m}`).join(", "), "El importe no se cambia solo a pesos: se capturan en Finanzas."],
    [emitidas.n, "Las que hizo el rancho", fmt(emitidas.monto), "Son ventas, no gastos."], [nomina.n, "Recibos de nómina", fmt(nomina.monto), "Lo que se paga al personal ya cuenta por la raya y por Pagos al personal."], [entreTitulares.n, "De un titular a otro", fmt(entreTitulares.monto), "Es dinero que cambia de bolsa, no un gasto del rancho."],
    [otros.n, "Traslados y otras sin importe", "", ""], [sinFactura.n, "Pagos de facturas que no están aquí", fmt(sinFactura.monto), "Sube esas facturas y su pago se anota solo."], [noCaben.length, "Pagos mayores a lo que se debe", fmt(sumarDinero(noCaben.map(p => p.monto))), `No se anotaron: ${[...new Set(noCaben.map(p => p.nombre))].slice(0, 3).join(", ")}. Revísalo en Deudas.`]].filter(x => x[0]);
  return l.length ? <div className="card" aria-label="Las que no entran"><div className="card-title">Las que no entran</div>
    {l.map(([k, que, cuanto, porque]) => <div key={que} style={{ ...RAYITA, padding: "8px 0" }}><div className="flex-b text-sm"><span>{que}: {k}</span><span style={{ flex: "0 0 auto" }}>{cuanto}</span></div>{porque && <div className="text-xs text-muted">{porque}</div>}</div>)}</div> : null;
}

// La tarjeta de la bandeja: que se sepa que todavía no cuentan, y a dónde ir.
const cuantasNotas = (lista) => new Set((lista?.notas.porAplicar || []).map(x => x.nota.uuid)).size;
export function FacturasPorMeter({ lista, onIr }) {
  const pagos = lista?.pagos.porAnotar.length || 0, notas = cuantasNotas(lista); if (!lista?.n && !pagos && !notas) return null;
  return <div className="card" aria-label="Facturas por meter" style={{ borderColor: "var(--accent)" }}>
    <div className="text-sm">{lista.n > 0 && <><b>{facturas(lista.n)} por meter</b> · {fmt(lista.monto)} · {n(lista.proveedores.length, "proveedor", "proveedores")}</>}{pagos > 0 && <div>{n(pagos, "pago", "pagos")} de facturas por anotar en Deudas</div>}{notas > 0 && <div>{n(notas, "nota de crédito", "notas de crédito")} por restar a facturas que ya están</div>}</div>
    {lista.n > 0 && <div className="text-xs text-muted" style={{ marginTop: 2 }}>Todavía no cuentan en los costos. Dices una vez para qué fue lo de cada proveedor y entran todas juntas.</div>}
    <button className="btn btn-accent" style={{ width: "100%", marginTop: 8 }} onClick={onIr}>{lista.n > 0 ? "Meterlas por proveedor" : "Verlos"}</button>
  </div>;
}

export function Facturas({ data, docs, lista, dicho, setDicho, add, upd, anotar, session, ocupado, onReleer, onCerrar }) {
  const menu = useMemo(() => menuDeDestinos({ parcelas: data.parcelas, ranchos: data.ranchos, cultivos: data.cultivos, maquinaria: data.maquinaria }), [data.parcelas, data.ranchos, data.cultivos, data.maquinaria]);
  const valores = useMemo(() => new Set([...valoresDe(menu), ...Object.keys(NO_CUENTA)]), [menu]);
  const rev = useMemo(() => revisarDicho(lista, dicho), [lista, dicho]), metidas = useMemo(() => facturasMetidas({ egresos: data.egresos, entradas_inv: data.entradas_inv }), [data.egresos, data.entradas_inv]);
  const [todos, setTodos] = useState(false), [ver, setVer] = useState({}), [listo, setListo] = useState(""), [falla, setFalla] = useState(""), metiendo = useRef(false);
  useEffect(() => { metiendo.current = false; }, [lista]);        // ya se pintó lo metido: el botón vuelve a servir
  const abre = (k) => setVer(v => ({ ...v, [k]: !v[k] })), sello = () => ({ quien: quienDe(session), hoy: today(), cuando: new Date().toISOString() });
  const guardar = (r) => { aplicarOps({ add, upd }, [...r.ops, ...(r.eventos || []).map(item => ({ tipo: "add", sec: "eventos", item }))]); for (const b of r.bitacora || []) anotar?.("cancelo", b.sec, b.registro, { motivo: b.motivo }); };
  const decir = useCallback((clave, campo, valor) => { setListo(""); setFalla(""); setDicho(d => { const { [campo]: _era, ...resto } = d[clave] || {}; return { ...d, [clave]: valor === "" || valor == null ? resto : { ...resto, [campo]: valor } }; }); }, [setDicho]);
  const meter = () => {
    if (metiendo.current) return; const r = meterFacturas(lista, dicho, { ...data, ...sello(), conFicha: conFicha(session) }); if (!r.ok) { setFalla(r.dice); return; }
    metiendo.current = true; guardar(r); for (const e of r.eventos) if (e.tipo === T_DOC.incorporado) onCerrar(e.datos.docId);       // su propuesta ya no hace falta en el aparato
    setDicho(d => dichoQueSigue(d, lista, { ...data, hechas: r.hechas })); setFalla(""); setListo(dichoDeLoMetido(r)); window.scrollTo(0, 0);
  };
  const pagos = () => { const r = anotarPagos(lista, { ...data, ...sello() }); if (!r.ok) { avisar(r.dice); return; } guardar(r); setListo(`Se ${r.n === 1 ? "anotó 1 pago" : `anotaron ${r.n} pagos`} por ${fmt(r.monto)} en Deudas, en su fecha.`); };
  const porBajar = lista.notas.porAplicar, nNotas = cuantasNotas(lista);
  const notas = () => { const r = aplicarNotas(lista, { ...data, ...sello() }); if (!r.ok) { avisar(r.dice); return; } guardar(r); setListo(`Se ${r.n === 1 ? "restó 1 nota de crédito" : `restaron ${r.n} notas de crédito`} por ${fmt(r.monto)}: el gasto ya dice lo que de verdad costó.`); };
  const corregir = async (gastos, valor, nombre) => {
    const uno = gastos.length === 1; if (NO_CUENTA[valor] && !(await preguntar(`¿Cancelar ${uno ? "el gasto" : `los ${gastos.length} gastos`} de ${nombre}? No se ${uno ? "borra: queda cancelado" : "borran: quedan cancelados"} con tu nombre y el motivo "${NO_CUENTA[valor]}".`))) return false;
    const r = NO_CUENTA[valor] ? quitarDeLasCuentas(gastos, valor, { ...data, documentos: docs, ...sello() }) : cambiarDestino(gastos, valor, { ...data, ...sello() }); avisar(r.dice); if (r.ok) guardar(r); return r.ok;
  };
  const regresar = (g) => { const r = regresarDescartadas(g.facturas, { eventos: data.eventos, ...sello() }); avisar(r.dice); if (r.ok) guardar(r); };
  const bloque = (g) => <Proveedor key={g.clave} g={g} dicho={dicho} rev={rev.grupos.get(g.clave)} menu={menu} data={data} onDecir={decir} />, porAnotar = lista.pagos.porAnotar;

  return <>
    <div className="card">
      <div className="card-title">Facturas</div>
      {listo && <div className="text-sm" role="status" style={{ color: "var(--safe)", marginBottom: 8 }}>{listo}</div>}
      <div className="text-xs text-muted">{lista.n > 0 ? "Di para qué fue lo de cada proveedor y entran todas las suyas, cada una en su fecha y por su total, ya sin lo que le bajó su nota de crédito. Lo que no contestes se queda aquí. Si sabes que una se canceló, dilo en su menú: el XML no lo trae." : "No hay facturas por meter. Salen aquí solas al subir su XML en la Bandeja, sueltos o en un ZIP."}</div>
      {seRecuperaElIva(data.eventos) && <div className="text-xs text-muted" style={{ marginTop: 6 }}>Su IVA no cuenta como costo, porque el rancho lo recupera. El dinero que salió sí es el total.</div>}
      {lista.sinTitulares && lista.n > 0 && <div className="text-xs" style={{ color: "var(--gold)", marginTop: 6 }}>No se sabe cuáles RFC son del rancho (faltan los titulares en Socios): todas se tomaron como gastos.</div>}
      {lista.sinBajar > 0 && <div className="text-xs" style={{ color: "var(--gold)", marginTop: 6 }}>{n(lista.sinBajar, "ya se metió", "ya se metieron")} en otro teléfono y aquí falta que {lista.sinBajar === 1 ? "baje su gasto" : "bajen sus gastos"}: no se {lista.sinBajar === 1 ? "ofrece" : "ofrecen"} para no contar{lista.sinBajar === 1 ? "la" : "las"} dos veces.</div>}
      {lista.porReleer.length > 0 && <div style={{ marginTop: 8 }}><div className="text-xs" style={{ color: "var(--gold)" }}>{n(lista.porReleer.length, "archivo se leyó", "archivos se leyeron")} antes de que la app supiera sacarles todo (qué se pagó y cuándo).</div><button className="btn btn-outline btn-sm" style={{ marginTop: 6 }} disabled={ocupado} onClick={() => onReleer(lista.porReleer)}>{ocupado ? "Leyendo…" : lista.porReleer.length === 1 ? "Volver a leerlo" : "Volver a leerlos"}</button></div>}
    </div>

    {porAnotar.length > 0 && <div className="card" aria-label="Pagos por anotar" style={{ borderColor: "var(--accent)" }}>
      <div className="text-sm"><b>{n(porAnotar.length, "pago", "pagos")} por anotar</b> de facturas que ya están en Deudas</div>
      {porAnotar.slice(0, 6).map(p => <div key={p.id} className="flex-b text-xs" style={{ padding: "4px 0" }}><span>{fechaCorta(p.fecha)} · {p.nombre}</span><b>{fmt(p.monto)}</b></div>)}{porAnotar.length > 6 && <div className="text-xs text-muted">Y otros {porAnotar.length - 6}.</div>}
      <button className="btn btn-accent" style={{ width: "100%", marginTop: 8 }} onClick={pagos}>{porAnotar.length === 1 ? "Anotar el pago" : `Anotar los ${porAnotar.length} pagos`}</button>
    </div>}

    {porBajar.length > 0 && <div className="card" aria-label="Notas de crédito por restar" style={{ borderColor: "var(--accent)" }}>
      <div className="text-sm"><b>{n(nNotas, "nota de crédito", "notas de crédito")} por restar</b> a facturas que ya están</div>
      {porBajar.slice(0, 6).map(x => <div key={`${x.nota.uuid}|${x.egreso.id}`} className="flex-b text-xs" style={{ padding: "4px 0", gap: 10 }}><span>{x.nombre}: le baja a la del {fechaCorta(x.egreso.fecha)} por {fmt(x.egreso.monto)}</span><b style={{ flex: "0 0 auto" }}>{fmt(x.nota.monto)}</b></div>)}{porBajar.length > 6 && <div className="text-xs text-muted">Y otras {porBajar.length - 6}.</div>}
      <button className="btn btn-accent" style={{ width: "100%", marginTop: 8 }} onClick={notas}>{nNotas === 1 ? "Restar la nota" : `Restar las ${nNotas} notas`}</button>
    </div>}

    {(lista.n > 0 || lista.nAparte > 0) && <div className="card captura ancha" aria-label="Facturas por proveedor">
      {lista.n > 0 && <div className="flex-b"><b>{n(lista.proveedores.length, "proveedor", "proveedores")}</b><span className="text-sm text-muted">{facturas(lista.n)} · {fmt(lista.monto)}</span></div>}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 320px), 1fr))", gap: "0 24px", alignItems: "start", marginTop: 6 }}>{(todos ? lista.proveedores : lista.proveedores.slice(0, PRIMEROS)).map(bloque)}</div>
      {!todos && lista.proveedores.length > PRIMEROS && <button className="btn btn-outline" style={{ width: "100%" }} onClick={() => setTodos(true)}>Ver los {lista.proveedores.length - PRIMEROS} que faltan</button>}
      {lista.nAparte > 0 && <div style={lista.n > 0 ? RAYITA : undefined}><Plegable titulo={`A nombre de otro RFC: ${facturas(lista.nAparte)}, ${fmt(lista.montoAparte)}`} abierto={!!ver.aparte} onAbrir={() => abre("aparte")} />
        {ver.aparte && <><div className="text-xs text-muted">No están a nombre de ningún titular del rancho ({[...new Set(lista.aparte.flatMap(g => g.aNombreDe))].slice(0, 4).join(", ")}): no se propone nada. Si alguna sí fue gasto del rancho, dilo; si no, escoge "{NO_CUENTA.ajena}". Si es de un titular, falta poner su RFC en Socios.</div>{lista.aparte.map(bloque)}</>}</div>}
      {(lista.n > 0 || rev.hacer > 0) && <div className="captura-pie">
        {falla && <div className="text-sm" role="alert" style={{ color: "var(--red)" }}>{falla}</div>}
        <button className="btn btn-accent" style={{ width: "100%" }} disabled={!rev.hacer || ocupado} onClick={meter}>{rev.nuevas ? `Meter ${facturas(rev.nuevas)} (${fmt(rev.monto)})` : rev.hacer ? `Guardar lo de ${facturas(rev.hacer)}` : "Falta decir para qué fueron"}</button>
        <div className="text-xs text-muted" style={{ textAlign: "center", marginTop: 4 }}>{[rev.propuestas && `${rev.propuestas} como la vez pasada`, rev.descartar && `${rev.descartar} no ${rev.descartar === 1 ? "va" : "van"} a contar`, rev.faltan && `${rev.faltan === 1 ? "falta" : "faltan"} ${rev.faltan} por contestar (${fmt(rev.montoQueFalta)})`].filter(Boolean).join(" · ") || "Todas contestadas."}</div>
      </div>}
    </div>}

    <NoEntran lista={lista} />

    {metidas.length > 0 && <div className="card" aria-label="Ya metidas"><Plegable titulo={<b>Ya metidas: {facturas(metidas.reduce((t, g) => t + g.n, 0))} de {n(metidas.length, "proveedor", "proveedores")}</b>} abierto={!!ver.metidas} onAbrir={() => abre("metidas")} />
      {ver.metidas && <><div className="text-xs text-muted">Si algo se dijo mal, aquí se corrige para todo lo de ese proveedor. No cambia el importe ni la fecha.</div>{(ver.todasMetidas ? metidas : metidas.slice(0, PRIMEROS)).map(g => <Metida key={g.clave} g={g} menu={menu} valores={valores} data={data} onCambiar={corregir} />)}
        {!ver.todasMetidas && metidas.length > PRIMEROS && <button className="btn btn-outline" style={{ width: "100%" }} onClick={() => abre("todasMetidas")}>Ver los {metidas.length - PRIMEROS} que faltan</button>}</>}</div>}

    {lista.descartadas.length > 0 && <div className="card" aria-label="Descartadas"><Plegable titulo={<b>Descartadas: {facturas(lista.descartadas.reduce((t, g) => t + g.n, 0))}</b>} abierto={!!ver.descartadas} onAbrir={() => abre("descartadas")} />
      {ver.descartadas && <><div className="text-xs text-muted">No cuentan. Si alguna sí era del rancho, regrésala.</div>{lista.descartadas.map(g => <div key={g.clave} style={RAYITA}><div className="flex-b text-sm" style={{ alignItems: "flex-start" }}><span style={{ overflowWrap: "anywhere" }}><b>{g.nombre}</b> · {facturas(g.n)}</span><b style={{ flex: "0 0 auto" }}>{fmt(g.monto)}</b></div><div className="text-xs text-muted">{[...new Set(g.facturas.map(f => f.motivo))].slice(0, 3).join(" · ")}</div><button className="btn btn-outline btn-sm" style={{ marginTop: 6 }} aria-label={`Regresar lo de ${g.nombre}`} onClick={() => regresar(g)}>{g.n === 1 ? "Regresarla" : "Regresarlas"}</button></div>)}</>}</div>}

    <ReglasDelRancho data={data} add={add} session={session} claves={["iva_facturas"]} />
  </>;
}

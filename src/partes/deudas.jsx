// LO QUE SE DEBE, EN PANTALLA (24 dic; reglas en src/deudas.js). Una sola forma para capturar una deuda —la usan Deudas y
// Proveedores, que tenían cada una la suya y decían cosas distintas con el mismo dato—, el «Fiado» de las pantallas donde se
// anota un gasto, y lo que el cliente ha dado según su hoja de envíos.
import { useState } from "react";
import { Ic } from "../icons.jsx";
import { volvioPorUnAbono, fmt, sumarDias, sumarDinero, vivos, fichaDeProveedor, nombreDelProveedor, periodoCorto, fechaCorta } from "../calculos";
import { rotuloDeParcela, enUso } from "../facilidad.js";
import { deudaNueva, opsDeAbono, compraFiada, gastoDeEsaDeuda, deudasQueYaEstaban, fichasBorradas, libre, deudasDeLaHoja, entregasPorBajar, bajarDeLasDeudas, recibioDinero, conSuNombre, fiadosSinDeuda, QUE_DIERON, COMO_SE_PAGA, PARA_QUE_FUE } from "../deudas.js";
import { cultivoDeLaCosecha } from "../ciclos.js";
import { today } from "../piezas.jsx";

// Guardar lo que una función pura armó: cada renglón por la misma puerta que las demás capturas.
export const aplicarOps = ({ add, upd }, ops) => { for (const o of ops) (o.tipo === "add" ? add : upd)(o.sec, o.item); };
export const quienDeuda = (session) => ({ id: session?.id || "", nombre: session?.nombre || "", rol: session?.role || "" });
// Dar de alta un proveedor es de la administración: la base se lo niega a Finanzas (la deuda le lleva el nombre).
export const conFicha = (session) => session?.role === "admin";
export const puedeFiado = (session) => ["admin", "finanzas"].includes(session?.role);

const Opciones = ({ opciones, valor, onCambio, que }) => (
  <div className="option-grid" role="group" aria-label={que} style={{ marginBottom: 0 }}>
    {opciones.map(([v, ic, x]) => (
      <button type="button" key={v} aria-pressed={valor === v} className={`option-card chica${valor === v ? " active" : ""}`} style={{ font: "inherit", color: "inherit" }} onClick={() => onCambio(v)}>
        <span className="oc-icon"><Ic e={ic} /></span><span className="oc-label">{x.nombre}</span><span className="oc-sub">{x.dice}</span>
      </button>
    ))}
  </div>
);
// Sin vencimiento, el saldo es un número, no una deuda: nadie se entera de que venció hasta que el proveedor corta el crédito.
export function Vencimiento({ valor, desde, onCambio }) {
  return (
    <div className="form-group">
      <label className="form-label" htmlFor="deu-vence">¿Cuándo se pactó pagar? (vencimiento)</label>
      <div className="inp-row">
        <input id="deu-vence" type="date" className="inp" min={desde || undefined} value={valor || ""} onChange={e => onCambio(e.target.value)} />
        {[30, 60, 90].map(d => <button key={d} type="button" className="btn btn-outline btn-sm" style={{ flex: "0 0 auto" }} onClick={() => onCambio(sumarDias(desde || today(), d))}>{d} d</button>)}
      </div>
      <div className="text-xs text-muted mt-2">Si no se pactó plazo, déjalo en blanco: aparecerá como "sin fecha de vencimiento".</div>
    </div>
  );
}

// LA OTRA MITAD YA ESTABA CAPTURADA (24 dic): un gasto que alguien anotó como pagado y ahora se captura su deuda, o al revés. Contarla otra
// vez cobra dos veces lo mismo. Se pregunta; la app no decide.
export function EsElMismo({ pregunta, mismo, otro, valor, onCambio }) {
  return <div className="card" role="group" aria-label={pregunta} style={{ background: "var(--card2)", padding: 10, borderColor: "var(--gold)" }}>
    <div className="text-sm" style={{ color: "var(--gold)", marginBottom: 8, overflowWrap: "anywhere" }}>{pregunta}</div>
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 150px), 1fr))", gap: 8 }}>{[["mismo", mismo], ["otro", otro]].filter(([, t]) => t).map(([v, t]) => <button type="button" key={v} aria-pressed={valor === v} className={`btn btn-sm ${valor === v ? "btn-accent" : "btn-outline"}`} style={{ whiteSpace: "normal", height: "auto" }} onClick={() => onCambio(v)}>{t}</button>)}</div>
  </div>;
}
const comoEsa = (d, quien) => `En Deudas ya hay ${fmt(d.monto)} con ${quien || d.proveedor || "ese proveedor"}: ${d.concepto || "sin concepto"}, del ${fechaCorta(d.fecha)}.`, comoEse = (e) => `Ya hay un gasto de ${fmt(e.monto)} del ${fechaCorta(e.fecha)}: ${e.concepto || "sin concepto"}.`;
// Debajo de «¿cómo se pagó?» de un gasto, cuando se quedó a deber. `gastos`: lo que se está capturando (uno, o uno por producto); si
// la compra, o alguno de sus productos, ya tiene su deuda en Deudas se pregunta si es la misma, y `yaEstaba` guarda lo contestado.
const conNumero = (gastos) => gastos.map((g, i) => ({ ...g, id: g.id || `g${i}` }));
export const OpcionFiado = ({ session }) => (puedeFiado(session) ? <option value="credito">Fiado (se queda a deber)</option> : null);
export function SiEsFiado({ metodo, vencimiento, desde, onVencimiento, falta, data = null, gastos = [], yaEstaba = {}, onYaEstaba }) {
  if (metodo !== "credito") return null;
  const ya = data ? deudasQueYaEstaban(conNumero(gastos), data.creditos || [], data.proveedores || []) : { delTotal: null, deCada: {} }, iguales = ya.delTotal ? [ya.delTotal] : Object.values(ya.deCada), parte = !ya.delTotal && gastos.length > 1;
  return <div className="card" style={{ background: "var(--card2)", padding: 10 }} aria-label="Se queda a deber">
    <div className="text-xs text-muted" style={{ marginBottom: 6 }}>Queda como gasto ese día y como deuda con ese proveedor. El dinero sale cuando se le abone, en Deudas.</div>
    {falta && <div className="text-xs" style={{ color: "var(--gold)", marginBottom: 6 }}>Falta escribir el proveedor: es a quién se le debe.</div>}
    {iguales.map(d => <EsElMismo key={d.id} pregunta={`${comoEsa(d)} ${parte ? "¿Es uno de estos productos?" : "¿Es esta misma compra?"}`} mismo="Es la misma" otro="Es otra" valor={yaEstaba?.[d.id]} onCambio={v => onYaEstaba({ ...yaEstaba, [d.id]: v })} />)}
    <Vencimiento valor={vencimiento} desde={desde} onCambio={onVencimiento} />
  </div>;
}

// Guardar un gasto que quizá se quedó a deber (Finanzas, Registrar compra, la compra de una solicitud, Maquinaria): si es fiado
// nacen juntos el gasto y su deuda. Devuelve lo que se guarda, o por qué no se puede.
export function opsDelGasto(egreso, opts) {
  if (egreso.metodo !== "credito") return { ok: true, ops: [{ tipo: "add", sec: "egresos", item: egreso }], dice: "" };
  return opsDeLaCompra([egreso], opts);
}
// Lo mismo con varios productos: un gasto por producto y una deuda por el total (src/deudas.js).
export function opsDeLaCompra(egresos, { vencimiento = "", yaEstaba = {}, concepto = "", data, session }) {
  if (egresos[0]?.metodo !== "credito") return { ok: true, ops: egresos.map(item => ({ tipo: "add", sec: "egresos", item })), dice: "" };
  const proveedores = data.proveedores || [], creditos = data.creditos || [], ya = deudasQueYaEstaban(conNumero(egresos), creditos, proveedores), son = ya.delTotal ? [ya.delTotal] : Object.values(ya.deCada), falta = son.find(d => !yaEstaba?.[d.id]), mismo = (d) => (d && yaEstaba?.[d.id] === "mismo" ? d : null);
  if (falta) return { ok: false, dice: `${comoEsa(falta)} Di si es ${ya.delTotal ? "esta misma compra" : "uno de estos productos"}.` };
  const deCada = Object.fromEntries(Object.entries(ya.deCada).filter(([, d]) => mismo(d))), suDeuda = mismo(ya.delTotal), ligadas = suDeuda ? 1 : Object.keys(deCada).length;
  const r = compraFiada(egresos, { suDeuda, deCada, concepto, proveedores, creditos, quien: quienDeuda(session), hoy: today(), vencimiento, conFicha: conFicha(session), borradas: fichasBorradas(data.auditoria) });
  return r.ok ? { ...r, dice: suDeuda || (ligadas && !r.credito) ? ", ligado a la deuda que ya estaba" : `, y como deuda con ${r.credito.proveedor}` } : r;
}

// LA FORMA DE UNA DEUDA. `inicial`: lo que ya se sabe (lo que adelantó un cliente). Guarda y contesta qué quedó.
export function FormaDeDeuda({ data, add, upd, session, inicial = {}, onHecho }) {
  const [f, setF] = useState({ concepto: "", proveedorId: "", proveedor: "", monto: "", fecha: today(), vencimiento: "", condiciones: "", recibido: "", formaPago: "dinero", cosechaComprometida: "", parcelaId: "", paraQue: "", egresoId: "", gastoParcelaId: "", vehiculoId: "", ...inicial }), [dice, setDice] = useState("");
  const pon = (k) => (e) => { setDice(""); const v = e?.target ? e.target.value : e; setF(x => ({ ...x, [k]: v })); };
  const ya = f.proveedorId ? null : fichaDeProveedor(f.proveedor, data.proveedores), parcelas = enUso(data.parcelas), maquinas = enUso(data.maquinaria || []), monto = Number(f.monto) || 0;
  // Los gastos que pueden ser ése: del mismo importe si ya se escribió, lo más reciente primero, y que no tengan ya su deuda.
  const gastos = f.paraQue === "capturado" ? vivos(data.egresos || []).filter(e => libre(e, data.creditos || []) && (!monto || Math.abs((Number(e.monto) || 0) - monto) < 0.005)).sort((a, b) => String(b.fecha).localeCompare(String(a.fecha))).slice(0, 40) : [];
  // ¿Ya estaba? La misma deuda, o su otra mitad: el gasto que alguien anotó como pagado, o un ingreso por lo que dieron en dinero.
  const [dijo, setDijo] = useState({}), creditos = data.creditos || [], suNombre = (data.proveedores || []).find(p => p.id === f.proveedorId)?.nombre || f.proveedor, quien = conSuNombre(creditos, data.proveedores || []), cerca = (x) => Math.abs((Number(x.monto) || 0) - monto) < 0.005 && !!x.fecha && !!f.fecha && Math.abs(Date.parse(x.fecha) - Date.parse(f.fecha)) <= 3 * 864e5;
  const igual = monto > 0 && quien(suNombre) ? vivos(creditos).find(c => cerca(c) && quien(nombreDelProveedor(c, data.proveedores)) === quien(suNombre)) : null;
  const suGasto = !igual && monto > 0 && f.recibido === "cosas" && f.paraQue !== "capturado" ? gastoDeEsaDeuda({ monto, fecha: f.fecha, proveedor: suNombre }, data.egresos || [], creditos) : null;
  const suIngreso = monto > 0 && f.recibido === "dinero" ? vivos(data.ingresos || []).find(g => !g.salidaId && cerca(g)) : null;
  const guardar = () => {
    if (igual && !dijo[igual.id]) { setDice(`${comoEsa(igual, suNombre)} Si es otra, dilo arriba.`); return; } if (suGasto && !dijo[suGasto.id]) { setDice(`${comoEse(suGasto)} Di si es esto mismo.`); return; }
    const esEse = suGasto && dijo[suGasto.id] === "mismo", x = esEse ? { ...f, paraQue: "capturado", egresoId: suGasto.id } : f;
    const r = deudaNueva(x, { proveedores: data.proveedores || [], creditos, egresos: data.egresos || [], quien: quienDeuda(session), hoy: today(), conFicha: conFicha(session), borradas: fichasBorradas(data.auditoria) });
    if (!r.ok) { setDice(r.dice); return; }
    aplicarOps({ add, upd }, r.ops);
    onHecho(`Quedó la deuda de ${fmt(r.credito.monto)} con ${r.credito.proveedor}. ${f.recibido === "dinero" ? `Ese dinero ya cuenta como entrado el ${fechaCorta(r.credito.fecha)}.` : x.paraQue === "capturado" ? "Su gasto ya estaba: ahora se sabe que se debe, y el dinero sale cuando se abone." : f.paraQue || f.gastoParcelaId ? "Quedó también como gasto; el dinero sale cuando se abone." : "Su gasto quedó por clasificar: cuenta en los costos cuando se diga para qué fue."}`);
  };
  return (
    <div className="card ab" aria-label="Nueva deuda">
      <div className="card-title">Nueva deuda</div>
      <div className="form-group"><label className="form-label" htmlFor="deu-prov">¿A quién se le debe?</label>
        <select id="deu-prov" className="inp" value={f.proveedorId} onChange={e => { setDice(""); setF(x => ({ ...x, proveedorId: e.target.value, proveedor: "" })); }}>
          <option value="">Otro (escribir el nombre)</option>
          {(data.proveedores || []).map(p => <option key={p.id} value={p.id}>{p.nombre}</option>)}
        </select>
        {!f.proveedorId && <input className="inp" aria-label="Nombre del proveedor" placeholder="Nombre de la persona o negocio" style={{ marginTop: 6 }} value={f.proveedor} onChange={pon("proveedor")} />}
        {ya && <div className="text-xs text-muted">Ya está en Proveedores: se usa esa ficha.</div>}
      </div>
      <div className="form-group"><div className="form-label">¿Qué les dieron?</div><Opciones que="Qué les dieron" valor={f.recibido} onCambio={pon("recibido")} opciones={[["dinero", "💵", QUE_DIERON.dinero], ["cosas", "📦", QUE_DIERON.cosas]]} /></div>
      {f.recibido === "cosas" && <>
        <div className="form-group"><label className="form-label" htmlFor="deu-para">¿Para qué fue?</label>
          <select id="deu-para" className="inp" value={f.paraQue} onChange={pon("paraQue")}>
            <option value="">Todavía no sé (queda por clasificar)</option>
            {Object.entries(PARA_QUE_FUE).filter(([k]) => k !== "maquina" || maquinas.length).map(([k, x]) => <option key={k} value={k}>{x.nombre}</option>)}
          </select>
          <div className="text-xs text-muted" style={{ marginTop: 4 }}>{f.paraQue === "capturado" ? "No se captura otra vez: ese gasto se queda, y se sabe que se debe." : "Al guardar queda también como gasto de ese día: no lo captures aparte."}</div>
        </div>
        {f.paraQue === "capturado" && <div className="form-group"><label className="form-label" htmlFor="deu-gasto">¿Cuál gasto es?</label>
          <select id="deu-gasto" className="inp" value={f.egresoId} onChange={pon("egresoId")}><option value="">{gastos.length ? "Escoger…" : monto ? `No hay un gasto de ${fmt(monto)}` : "Escribe primero cuánto fue"}</option>{gastos.map(e => <option key={e.id} value={e.id}>{fechaCorta(e.fecha)} · {e.concepto || "Gasto"} · {fmt(e.monto)}</option>)}</select></div>}
        {f.paraQue === "maquina" && <div className="form-group"><label className="form-label" htmlFor="deu-maq">¿Para cuál máquina?</label>
          <select id="deu-maq" className="inp" value={f.vehiculoId} onChange={pon("vehiculoId")}><option value="">Escoger…</option>{maquinas.map(m => <option key={m.id} value={m.id}>{m.nombre}</option>)}</select></div>}
        {["produccion", "general", ""].includes(f.paraQue) && <div className="form-group"><label className="form-label" htmlFor="deu-parc">¿Para qué parcela? (opcional)</label>
          <select id="deu-parc" className="inp" value={f.gastoParcelaId} onChange={pon("gastoParcelaId")}><option value="">Ninguna en particular</option>{parcelas.map(p => <option key={p.id} value={p.id}>{rotuloDeParcela(p, data.ranchos)}</option>)}</select></div>}
      </>}
      <div className="form-group"><label className="form-label" htmlFor="deu-conc">Concepto</label><input id="deu-conc" className="inp" placeholder={f.recibido === "dinero" ? "Ej: Adelanto por la cosecha" : "Ej: Fertilizante a crédito"} value={f.concepto} onChange={pon("concepto")} /></div>
      <div className="inp-row">
        <div className="form-group" style={{ flex: 1, minWidth: 0 }}><label className="form-label" htmlFor="deu-monto">¿Cuánto es? ($)</label><input id="deu-monto" type="number" inputMode="decimal" className="inp" value={f.monto} onChange={pon("monto")} /></div>
        <div className="form-group" style={{ flex: 1, minWidth: 0 }}><label className="form-label" htmlFor="deu-dia">{f.recibido === "dinero" ? "¿Qué día lo dieron?" : "Fecha"}</label><input id="deu-dia" type="date" className="inp" max={today()} value={f.fecha} onChange={pon("fecha")} /></div>
      </div>
      <div className="form-group"><div className="form-label">¿Cómo se va a pagar?</div><Opciones que="Cómo se va a pagar" valor={f.formaPago} onCambio={pon("formaPago")} opciones={[["dinero", "💵", COMO_SE_PAGA.dinero], ["cosecha", "🌾", COMO_SE_PAGA.cosecha]]} /></div>
      {f.formaPago === "cosecha" && <>
        <div className="form-group"><label className="form-label" htmlFor="deu-cos">Cosecha comprometida (opcional)</label><input id="deu-cos" className="inp" placeholder="Ej: Maíz, 20 toneladas" value={f.cosechaComprometida} onChange={pon("cosechaComprometida")} /></div>
        <div className="form-group"><label className="form-label" htmlFor="deu-ori">¿De qué parcela? (opcional)</label><select id="deu-ori" className="inp" value={f.parcelaId} onChange={pon("parcelaId")}><option value="">Sin parcela específica</option>{parcelas.map(p => <option key={p.id} value={p.id}>{rotuloDeParcela(p, data.ranchos)}</option>)}</select></div>
      </>}
      <Vencimiento valor={f.vencimiento} desde={f.fecha} onCambio={pon("vencimiento")} />
      <div className="form-group"><label className="form-label" htmlFor="deu-cond">Condiciones (opcional)</label><input id="deu-cond" className="inp" placeholder="Ej: 3 pagos, contra entrega de cosecha" value={f.condiciones} onChange={pon("condiciones")} /></div>
      {igual && <EsElMismo pregunta={`${comoEsa(igual, suNombre)} Si es la misma, no la captures otra vez.`} otro="Es otra deuda" valor={dijo[igual.id]} onCambio={v => { setDice(""); setDijo(d => ({ ...d, [igual.id]: v })); }} />}
      {suGasto && <EsElMismo pregunta={`${comoEse(suGasto)} ¿Es esto mismo?`} mismo="Es el mismo: ponerle su deuda" otro="Es otra cosa" valor={dijo[suGasto.id]} onCambio={v => { setDice(""); setDijo(d => ({ ...d, [suGasto.id]: v })); }} />}
      {suIngreso && <div className="text-xs" style={{ color: "var(--gold)", marginBottom: 8 }}>Ojo: ya hay un ingreso de {fmt(suIngreso.monto)} del {fechaCorta(suIngreso.fecha)}: {suIngreso.concepto || "sin concepto"}. Si es ese mismo dinero, cancela ese ingreso: lo que prestan o adelantan no es una venta, y contaría dos veces.</div>}
      {dice && <div className="text-sm" role="alert" style={{ color: "var(--red)", marginBottom: 8 }}>{dice}</div>}
      <button className="btn btn-accent" onClick={guardar}>Guardar la deuda</button>
    </div>
  );
}

// En el detalle de una deuda: qué dieron, y el gasto que nació con ella.
export function QueDieron({ cr, data }) {
  const suyos = vivos(data.egresos || []).filter(e => e.creditoId === cr.id), entro = recibioDinero(cr), volvio = volvioPorUnAbono(cr);
  // Alguien la canceló y en otro teléfono, que no lo sabía, se le pagó: el pago no se esconde, y una persona dice qué fue (calculos.js).
  const aviso = volvio && <div className="text-xs" role="note" style={{ marginTop: 4, color: "var(--gold)", overflowWrap: "anywhere" }}>{volvio.por && volvio.por !== "—" ? `${volvio.por} la había cancelado` : "Se había cancelado"}{volvio.motivo ? ` ("${volvio.motivo}")` : ""} y después se le anotó un abono: volvió a contar. Si de veras no se debe, cancela primero el abono y luego la deuda.</div>;
  if (!entro && !suyos.length && !cr.recibido) return aviso || null;
  return <><div className="text-xs text-muted" style={{ marginTop: 4 }}>{entro ? `Lo dieron en dinero: cuenta como entrado el ${fechaCorta(cr.fecha)}.` : suyos.length ? `Es algo fiado: está como gasto (${suyos.map(e => e.concepto || "Gasto").join(", ")}) y el dinero sale con cada abono.` : "Es algo fiado y no tiene su gasto capturado."}</div>{aviso}</>;
}

/* ════════════ DE SU HOJA DE ENVÍOS: LO QUE EL CLIENTE HA DADO ════════════ */
// Un renglón por cosa que dio, con lo que se propone (dinero o cosas) y lo que ya está en Deudas. De un toque quedan todas, y se les
// baja lo que ya se entregó por báscula. Nada se guarda sin ese toque, y subir la hoja otra vez no repite.
export function LoQueHaDado({ data, add, upd, session, pagos, ventas, cultivo, enviado }) {
  const [dicho, setDicho] = useState({}), [hecho, setHecho] = useState(""), [dice, setDice] = useState("");
  // A lo que dio en cosas se le busca si su gasto ya estaba capturado (un gasto, un renglón) y se pregunta si es el mismo.
  const usados = new Set(), filas = deudasDeLaHoja({ pagos, creditos: data.creditos || [], proveedores: data.proveedores || [] }).map(x => {
    const y = { ...x, recibido: dicho[x.id]?.recibido ?? x.recibido, dia: dicho[x.id]?.fecha ?? x.fecha }, g = y.estado === "nueva" && y.recibido === "cosas" && y.dia ? gastoDeEsaDeuda({ monto: y.monto, fecha: y.dia, proveedor: y.cliente }, (data.egresos || []).filter(e => !usados.has(e.id)), data.creditos || []) : null;
    if (g) usados.add(g.id); return { ...y, suGasto: g, dijo: g ? dicho[x.id]?.[`gasto:${g.id}`] || "" : "otro" };
  });
  const pon = (id, k, v) => { setDice(""); setDicho(d => ({ ...d, [id]: { ...d[id], [k]: v } })); };
  const nuevas = filas.filter(x => x.estado === "nueva"), faltan = nuevas.filter(x => !x.recibido || !x.dia || !x.dijo), S = (l) => sumarDinero(l.map(x => Number(x.monto) || 0));
  const guardar = () => {
    let proveedores = data.proveedores || []; const ops = [], creditos = [...(data.creditos || [])];
    for (const x of nuevas) {
      const r = deudaNueva({ id: x.id, concepto: x.concepto, proveedor: x.cliente, monto: x.monto, fecha: x.dia, recibido: x.recibido, formaPago: "cosecha", cosechaComprometida: cultivo || "", condiciones: "Se le paga con cosecha", ...(x.dijo === "mismo" ? { paraQue: "capturado", egresoId: x.suGasto.id } : { paraQue: "produccion", cultivo }), extra: { deHoja: { fecha: x.fecha, concepto: x.concepto } } }, { proveedores, creditos, egresos: data.egresos || [], quien: quienDeuda(session), hoy: today(), conFicha: conFicha(session), borradas: fichasBorradas(data.auditoria) });
      if (!r.ok) { setDice(`${x.concepto} de ${fmt(x.monto)}: ${r.dice}`); return; }
      ops.push(...r.ops); creditos.push(r.credito); for (const o of r.ops) if (o.sec === "proveedores") proveedores = [...proveedores, o.item];
    }
    // Y lo que ya se le entregó se le baja en el mismo toque: es la misma cuenta.
    const quien = conSuNombre(creditos, proveedores), entregas = entregasPorBajar({ ventas, creditos, proveedores }).filter(e => e.salidas.length && nuevas.some(x => quien(x.cliente) === quien(e.cliente))), bajado = sumarDinero(entregas.map(e => e.total));
    const cambian = new Map(entregas.flatMap(e => bajarDeLasDeudas(e, { quien: quienDeuda(session) })).map(c => [c.id, c]));
    // Una deuda que nace ya abonada se guarda una vez, completa.
    aplicarOps({ add, upd }, ops.map(o => (o.sec === "creditos" && cambian.has(o.item.id) ? { ...o, item: cambian.get(o.item.id) } : o)));
    for (const c of cambian.values()) if (!ops.some(o => o.item.id === c.id)) upd("creditos", c);
    setHecho(`Quedaron en Deudas ${nuevas.length} ${nuevas.length === 1 ? "cosa que dio" : "cosas que dio"} por ${fmt(S(nuevas))}${bajado ? `, y se les bajaron ${fmt(bajado)} de lo que ya se entregó` : ""}.`);
  };
  const clientes = [...new Set(filas.map(x => x.cliente))];
  return <div aria-label="Lo que el cliente ha dado">
    <div className="card-title">Lo que el cliente ha dado</div>
    {clientes.map(c => { const suyas = filas.filter(x => x.cliente === c), dado = S(suyas), env = enviado(c), queda = sumarDinero(dado, -env);
      return <div key={c} style={{ marginBottom: 6 }}>
        <div className="text-sm">{c}: ha dado <b>{fmt(dado)}</b> y se le ha enviado {fmt(env)}. {queda > 0 ? <>Se le quedan debiendo <b>{fmt(queda)}</b>.</> : queda < 0 ? <>Se le ha enviado {fmt(-queda)} de más.</> : "Quedan a mano."}</div>
        {suyas.map(x => <div key={x.id} style={{ borderTop: "1px solid var(--border-soft)", padding: "6px 0" }} aria-label={`${x.concepto} de ${fmt(x.monto)}`}>
          <div className="flex-b text-sm" style={{ gap: 10 }}><span style={{ minWidth: 0 }}>{x.concepto}{x.fecha ? <span className="text-xs text-muted"> · {fechaCorta(x.fecha)}</span> : null}</span><b style={{ flex: "0 0 auto" }}>{fmt(x.monto)}</b></div>
          {x.estado === "ya" && <div className="text-xs text-muted">Ya está en Deudas{x.aMano ? " (alguien la capturó)" : ""}.</div>}
          {x.estado === "cancelada" && <div className="text-xs text-muted">Está en Deudas y alguien la canceló: no se vuelve a meter.</div>}
          {x.estado === "cambio" && <div className="text-xs" style={{ color: "var(--gold)" }}>En Deudas está por {fmt(x.con.monto)} y la hoja ahora dice {fmt(x.monto)}: revisa cuál es la buena y corrígela en Deudas.</div>}
          {x.estado === "nueva" && <><div className="inp-row" style={{ marginTop: 4 }}>
            <select className="inp" style={{ flex: "1 1 50%", minWidth: 0 }} aria-label={`Qué dio: ${x.concepto} ${fmt(x.monto)}`} value={x.recibido || ""} onChange={e => pon(x.id, "recibido", e.target.value)}><option value="">¿Dio dinero o cosas?</option><option value="dinero">Dinero</option><option value="cosas">Cosas (material)</option></select>
            <input type="date" className="inp" style={{ flex: "1 1 50%", minWidth: 0 }} max={today()} aria-label={`Qué día: ${x.concepto} ${fmt(x.monto)}`} value={x.dia || ""} onChange={e => pon(x.id, "fecha", e.target.value)} /></div>
            {x.preguntaCuando && x.recibido === "dinero" && <div className="text-xs text-muted" style={{ marginTop: 2 }}>La hoja sólo dice que ese día ya se debía. Si el dinero entró antes, pon el día que lo dio.</div>}
            {x.suGasto && <div style={{ marginTop: 6 }}><EsElMismo pregunta={`${comoEse(x.suGasto)} ¿Es esto mismo?`} mismo="Es el mismo: ponerle su deuda" otro="Es otra cosa" valor={x.dijo} onCambio={v => pon(x.id, `gasto:${x.suGasto.id}`, v)} /></div>}
            {x.recibido === "cosas" && x.dijo !== "mismo" && <div className="text-xs text-muted" style={{ marginTop: 2 }}>No es dinero que entró: queda como gasto{cultivo ? ` de ${cultivo}` : ""} y como deuda.</div>}</>}
        </div>)}
      </div>; })}
    {hecho && <div className="text-sm" role="status" style={{ color: "var(--safe)", marginTop: 6 }}>{hecho}</div>}
    {dice && <div className="text-sm" role="alert" style={{ color: "var(--red)", marginTop: 6 }}>{dice}</div>}
    {nuevas.length > 0 && <><button className="btn btn-accent" style={{ marginTop: 8 }} disabled={faltan.length > 0} onClick={guardar}>Guardar en Deudas lo que dio ({nuevas.length})</button>
      <div className="text-xs text-muted" style={{ marginTop: 4 }}>{faltan.length ? `Falta decir de ${faltan.length} si dio dinero o cosas, qué día, o si su gasto es el que ya estaba.` : `Quedan ${nuevas.length === 1 ? "como una deuda" : `como ${nuevas.length} deudas`} con ese cliente, y se les baja lo que ya se le entregó por báscula.`}</div></>}
  </div>;
}

// Deudas → lo que alguien dijo que se compró fiado (al asistente, por ejemplo) y nadie ha dicho a quién se le debe.
export function FiadoSinDeuda({ data, onCapturar }) {
  const l = fiadosSinDeuda(data.egresos || [], data.creditos || []); if (!l.length) return null;
  return <div className="card" style={{ borderColor: "var(--gold)" }} aria-label="Se compró fiado y falta su deuda">
    <div className="card-title">Se compró fiado y falta decir a quién se le debe</div>
    {l.map(e => <div key={e.id} className="flex-b" style={{ borderTop: "1px solid var(--border-soft)", padding: "6px 0", gap: 10 }}>
      <div className="text-sm" style={{ minWidth: 0 }}>{e.concepto || "Gasto"}<div className="text-xs text-muted">{fechaCorta(e.fecha)} · {fmt(e.monto)}</div></div>
      <button className="btn btn-outline btn-sm" style={{ flex: "0 0 auto", width: "auto" }} aria-label={`Capturar la deuda de ${e.concepto || "ese gasto"}`} onClick={() => onCapturar({ concepto: e.concepto || "", proveedor: e.proveedor || "", monto: e.monto, fecha: e.fecha, recibido: "cosas", paraQue: "capturado", egresoId: e.id })}>Capturar la deuda</button>
    </div>)}
    <div className="text-xs text-muted">Mientras no tenga su deuda, ese gasto cuenta como dinero que ya salió.</div>
  </div>;
}

// Deudas → lo que se le ha entregado a un cliente contra lo que adelantó, y todavía no se le baja.
export function EntregasContraAdelanto({ data, upd, session, ventas, onCapturar, avisar }) {
  const l = entregasPorBajar({ ventas, creditos: data.creditos || [], proveedores: data.proveedores || [] });
  return l.map(e => {
    const hay = e.salidas.length > 0, de = hay ? periodoCorto(e.salidas[0].fecha, e.salidas[e.salidas.length - 1].fecha) : "", queda = e.saldo == null ? 0 : sumarDinero(e.saldo, -e.total);
    return <div key={e.cliente || "sin"} className="card" style={{ borderColor: "var(--gold)" }} aria-label={`Entregado a ${e.cliente || "un cliente"} contra lo que adelantó`}>
      {hay && <><div className="flex-b" style={{ alignItems: "flex-start", gap: 10 }}><b style={{ minWidth: 0 }}>{e.cliente || "Un cliente sin nombre"} ya había adelantado dinero</b><b style={{ flex: "0 0 auto" }}>{fmt(e.total)}</b></div>
        <div className="text-sm text-muted" style={{ marginTop: 4 }}>Se le han entregado {fmt(e.total)} de {e.cultivos.join(" y ").toLowerCase() || "cosecha"} ({e.salidas.length} {e.salidas.length === 1 ? "salida" : "salidas"}, {de}) y no se le han bajado a ninguna deuda.</div></>}
      {hay && (e.creditos.length ? <>
        <div className="text-sm" style={{ marginTop: 4 }}>{e.saldo > 0 ? `De lo que adelantó se le deben ${fmt(e.saldo)}${e.creditos.length > 1 ? ` en ${e.creditos.length} deudas` : ""}.` : "Lo que adelantó ya se le pagó todo."}{queda < 0 ? ` Con esto se le habrán entregado ${fmt(-queda)} de más: eso falta cobrárselo.` : ` Quedarían ${fmt(queda)}.`}</div>
        <button className="btn btn-accent btn-sm" style={{ marginTop: 8 }} onClick={() => { for (const c of bajarDeLasDeudas(e, { quien: quienDeuda(session) })) upd("creditos", c); avisar(`A lo que se le debe a ${e.cliente} se le bajaron ${fmt(e.total)} pagados con cosecha.`); }}>Bajárselo a su deuda</button>
      </> : <>
        <div className="text-sm" style={{ marginTop: 4, color: "var(--gold)" }}>Cuánto adelantó no está capturado: por eso el flujo de efectivo no trae cuándo entró ese dinero ni se sabe si todavía se le debe.</div>
        <button className="btn btn-accent btn-sm" style={{ marginTop: 8 }} onClick={() => onCapturar(e)}>Capturar cuánto adelantó</button>
      </>)}
      {e.deMas > 0 && <div className="text-sm" style={{ marginTop: 4, color: "var(--gold)" }}>A {e.cliente || "un cliente"} se le bajaron {fmt(e.deMas)} de más: una entrega que ya se le había bajado ahora vale menos o se canceló. Cancela ese abono en su deuda; si todavía hay que bajarle algo, aquí se ofrece.</div>}
    </div>;
  });
}

// REGISTRAR UN ABONO, igual en Deudas que en Proveedores (24 dic). Se dice con qué se pagó: en Deudas no se preguntaba y a lo que se paga con
// cosecha le salía dinero que nadie pagó. Lo que salió por báscula no va aquí: se baja solo con «Bajárselo a su deuda».
export function FormaDeAbono({ cr, data, add, upd, session, boton = "Registrar abono", onCancelar = null, onHecho = null }) {
  const VACIA = { tipo: cr.formaPago === "cosecha" ? "especie" : "dinero", monto: "", fecha: today(), nota: "", cultivo: cr.cosechaComprometida || "", cantidad: "", unidad: "kg", parcelaId: cr.parcelaId || "" };
  const [f, setF] = useState(VACIA), [falta, setFalta] = useState(""), pon = (k) => (e) => { setFalta(""); setF(x => ({ ...x, [k]: e.target.value })); }, especie = f.tipo === "especie";
  const registrar = () => {
    const r = opsDeAbono(cr, f, { quien: quienDeuda(session), cliente: nombreDelProveedor(cr, data.proveedores), cultivoDe: (id, dia) => cultivoDeLaCosecha(data, id, dia) }); if (!r.ok) { setFalta(r.dice); return; }
    aplicarOps({ add, upd }, r.ops); setF(VACIA); setFalta(""); onHecho?.();
  };
  return (
    <div className="card ab">
      <div className="card-title">Registrar abono</div>
      <div className="form-group"><label className="form-label">¿Con qué se le pagó?</label>
        <Opciones que="Con qué se le pagó" valor={f.tipo} onCambio={v => { setFalta(""); setF(x => ({ ...x, tipo: v })); }} opciones={[["dinero", "💵", { nombre: "En dinero", dice: "Sale del flujo ese día" }], ["especie", "🌾", { nombre: "Con cosecha", dice: "En especie: cuenta como venta" }]]} /></div>
      {especie && <>
        <div className="text-xs text-muted" style={{ marginBottom: 10 }}>No sale dinero: queda como venta de cosecha. Si lo que se le entregó se registró en Salida por báscula, no lo pongas aquí: en Deudas se ofrece bajárselo.</div>
        <div className="form-group"><label className="form-label">Cultivo entregado</label><input className="inp" placeholder="Ej: Chile" value={f.cultivo} onChange={pon("cultivo")} /></div>
        <div className="inp-row">
          <div className="form-group" style={{ flex: 1 }}><label className="form-label">Cantidad</label><input type="number" className="inp" value={f.cantidad} onChange={pon("cantidad")} /></div>
          <div className="form-group" style={{ flex: "0 0 90px" }}><label className="form-label">Unidad</label><input className="inp" value={f.unidad} onChange={pon("unidad")} /></div>
        </div>
        <div className="form-group"><label className="form-label">Parcela de origen</label>
          <select className="inp" value={f.parcelaId} onChange={pon("parcelaId")}>
            <option value="">Sin parcela específica</option>
            {enUso(data.parcelas).map(p => <option key={p.id} value={p.id}>{rotuloDeParcela(p, data.ranchos)}</option>)}
          </select>
        </div>
      </>}
      <div className="form-group"><label className="form-label">Valor del abono ($)</label><input type="number" className="inp" placeholder="Monto del abono" value={f.monto} onChange={pon("monto")} /></div>
      <div className="form-group"><label className="form-label">Fecha</label><input type="date" className="inp" value={f.fecha} onChange={pon("fecha")} /></div>
      <div className="form-group"><label className="form-label">Nota (opcional)</label><input className="inp" value={f.nota} onChange={pon("nota")} /></div>
      {falta && <div className="text-sm" role="alert" style={{ color: "var(--red)", marginBottom: 8 }}>{falta}</div>}
      <div className="gap-row">
        {onCancelar && <button className="btn btn-outline" onClick={onCancelar}>Cancelar</button>}
        <button className="btn btn-accent" onClick={registrar}>{boton}</button>
      </div>
    </div>
  );
}

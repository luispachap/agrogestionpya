// Punto de venta → pestaña «Ticket» → «Pasar los datos del programa anterior» (Luis, 14 dic). Abre el respaldo del programa
// anterior EN EL APARATO, enseña qué trae y qué se propone pasar, y lo pasa cuando la persona lo dice. La lectura y lo
// que se escribe los decide src/respaldoPos.js; aquí sólo se pinta. Sólo la administración.
import { useMemo, useState } from "react";
import { fmt, diaConNombre } from "../calculos.js";
import { esRespaldoDelPos, leerRespaldo, eventosDelRespaldo, PARTES } from "../respaldoPos.js";

const kg = (n) => `${Number(n).toLocaleString("es-MX", { maximumFractionDigits: 0 })} kg`;

export default function PasarDelPos({ eventos, add, sello, hoy, setHecho }) {
  const [crudo, setCrudo] = useState(null), [nombre, setNombre] = useState(""), [dice, setDice] = useState("");
  const [ranchos, setRanchos] = useState(null), [corte, setCorte] = useState(hoy), [partes, setPartes] = useState(Object.keys(PARTES)), [verNotas, setVerNotas] = useState(false);
  const r = useMemo(() => (crudo ? leerRespaldo(crudo, { ranchos }) : null), [crudo, ranchos]);
  const plan = useMemo(() => (r && r.ok ? eventosDelRespaldo(r, { ...sello(), eventos, partes, corte }) : null), [r, eventos, partes, corte]); // eslint-disable-line react-hooks/exhaustive-deps
  const abrir = async (archivo) => {
    setDice(""); setCrudo(null); setRanchos(null);
    try {
      const obj = JSON.parse(await archivo.text());
      if (!esRespaldoDelPos(obj)) { setDice("Ese archivo no es un respaldo del programa de la bodega. Es el que baja el botón «Descargar respaldo» (termina en .json)."); return; }
      setNombre(archivo.name); setCrudo(obj);
    } catch { setDice("No se pudo abrir ese archivo. Tiene que ser el respaldo (.json) tal como lo bajó el programa."); }
  };
  const cambiaRancho = (llave) => { const hoyVale = new Set((r?.origenes || []).filter(o => o.esRancho).map(o => o.llave)); hoyVale.has(llave) ? hoyVale.delete(llave) : hoyVale.add(llave); setRanchos([...hoyVale]); };
  const cambiaParte = (p) => setPartes(x => (x.includes(p) ? x.filter(y => y !== p) : [...x, p]));
  const pasar = () => {
    if (!plan || !plan.ok) { setDice(plan?.dice || "Primero hay que abrir el respaldo."); return; }
    if (!plan.eventos.length) { setDice("Todo eso ya está pasado: no hay nada nuevo que guardar."); return; }
    for (const e of plan.eventos) add("eventos", e);
    const h = plan.hecho, dijo = [h.catalogo && `${h.catalogo} productos`, h.clientes && `${h.clientes} clientes`, h.proveedores && `${h.proveedores} proveedores`, h.notas && `${h.notas} notas por cobrar`, h.foto && "lo que se debía ese día (lo pagado allá ya no se debe aquí)", h.saldos && `${h.saldos} saldos de proveedores`, h.cuentaRancho && "el saldo con el rancho", h.historico && `${h.historico} meses de historia`, h.historia && (h.historia === 1 ? "lo que compraba 1 cliente" : `lo que compraban ${h.historia} clientes`)].filter(Boolean).join(", ");
    setDice(""); setHecho(`Pasado: ${dijo}. Las existencias no se copiaron: se ponen contando lo que hay (Existencias → Contar lo que hay).`);
  };
  const fila = (lb, v) => <div className="flex-b text-sm" style={{ padding: "3px 0" }}><span>{lb}</span><span>{v}</span></div>;
  const nuevos = plan && plan.ok ? plan.hecho : {}, yaEstan = plan && plan.ok ? plan.saltado : {};
  const cuantos = (p, total) => `${total}${nuevos[p] != null && nuevos[p] !== total ? ` · ${nuevos[p]} por pasar` : ""}${yaEstan[p] ? ` · ${yaEstan[p]} ya están` : ""}`;
  return (<div className="card" aria-label="Pasar los datos del programa anterior">
    <div className="card-title">Pasar los datos del programa anterior</div>
    <div className="text-sm text-muted">Abre aquí el respaldo que baja el otro programa («Descargar respaldo»). Se lee en este aparato; nada se guarda hasta que lo digas.</div>
    <label className="btn btn-sm" style={{ width: "auto", marginTop: 8 }}>{crudo ? "Abrir otro respaldo" : "Escoger el respaldo"}
      <input type="file" accept=".json,application/json" aria-label="Respaldo del programa anterior" style={{ display: "none" }} onChange={e => { const f = e.target.files?.[0]; if (f) abrir(f); e.target.value = ""; }} /></label>
    {r && r.ok && <>
      <div className="text-xs text-muted" style={{ marginTop: 8 }}>{nombre} · del {diaConNombre(r.desde)} al {diaConNombre(r.hasta)}</div>
      <div aria-label="Lo que trae el respaldo" style={{ marginTop: 6 }}>
        {fila("Vendido en ese tiempo", `${fmt(r.totales.ventas)} · ${r.totales.tickets.toLocaleString("es-MX")} tickets`)}
        {fila("De eso, del rancho", `${fmt(r.totales.delRancho)} · ${kg(r.totales.kilosDelRancho)}`)}
        {fila("De terceros", `${fmt(r.totales.deTerceros)} · ${kg(r.totales.kilosDeTerceros)}`)}
        {fila("Deben los clientes", `${fmt(r.totales.debenClientes)} · ${r.notas.length} notas`)}
        {fila("Se debe a proveedores", `${fmt(r.totales.seDebeAProveedores)} · ${r.saldos.length}`)}
      </div>

      <div className="text-sm" style={{ fontWeight: 700, marginTop: 12 }}>¿Cuáles de estos son el rancho?</div>
      <div className="text-xs text-muted">Lo que entró a nombre del rancho es producto en consignación, no una compra. Se propone el que se llama así; corrígelo si no.</div>
      <div role="group" aria-label="Cuáles son el rancho" style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 6 }}>
        {r.origenes.map(o => <button key={o.llave} className={`btn btn-sm${o.esRancho ? " btn-accent" : ""}`} style={{ width: "auto", minHeight: 40 }} aria-pressed={o.esRancho} onClick={() => cambiaRancho(o.llave)}>{o.nombre}{o.kilos > 0 ? ` · ${kg(o.kilos)}` : ""}</button>)}
      </div>

      <div className="text-sm" style={{ fontWeight: 700, marginTop: 12 }}>Qué se pasa</div>
      <div role="group" aria-label="Qué se pasa">
        {[["catalogo", r.productos.filter(p => p.activo).length], ["clientes", r.clientes.filter(c => c.activo).length], ["proveedores", r.proveedores.filter(p => p.activo).length], ["notas", r.notas.length], ["saldos", r.saldos.length], ["cuentaRancho", fmt(r.cuentaRancho.saldo)], ["historico", r.historico.length], ["historia", (r.historia || []).length], ["dias", (r.dias || []).length]].map(([p, n]) =>
          <label key={p} className="flex-b text-sm" style={{ padding: "6px 0", gap: 8, minHeight: 40 }}><span><input type="checkbox" checked={partes.includes(p)} onChange={() => cambiaParte(p)} aria-label={PARTES[p]} /> {PARTES[p]}</span><span className="text-xs text-muted">{cuantos(p, n)}</span></label>)}
      </div>
      {r.productos.some(p => p.partido) && <div className="text-xs text-muted" role="note">{r.productos.filter(p => p.partido && p.clase === "rancho").length} productos llegaron del rancho y también de terceros. Por dentro se llevan aparte (lo del rancho y lo comprado no se mezclan), pero al vender sale un solo botón por producto, con su calibre y la casilla «Es de Agroselectos».</div>}
      {r.productos.some(p => p.sinEntradas && p.activo) && <div className="text-xs text-muted">Sin ninguna entrada en el programa (pasan como comprados; se puede cambiar en Productos): {r.productos.filter(p => p.sinEntradas && p.activo).map(p => p.nombre).join(", ")}.</div>}
      <button className="btn btn-sm" style={{ width: "auto", marginTop: 6 }} onClick={() => setVerNotas(!verNotas)}>{verNotas ? "Esconder" : "Ver"} lo que debe cada quien</button>
      {verNotas && <div aria-label="Lo que debe cada quien" className="text-sm" style={{ marginTop: 6 }}>
        {r.notas.map(n => <div key={n.ventaAnterior} className="flex-b" style={{ padding: "3px 0" }}><span>{n.cliente} <span className="text-xs text-muted">· nota {n.folio} · {diaConNombre(n.fecha)}</span></span><span>{fmt(n.debe)}</span></div>)}
        {r.saldos.map(s => <div key={s.proveedorClave} className="flex-b" style={{ padding: "3px 0" }}><span>{s.proveedor} <span className="text-xs text-muted">· se le debe</span></span><span>{fmt(s.debe)}</span></div>)}
      </div>}
      {r.avisos.map((a, i) => <div key={i} className="text-xs" role="note" style={{ color: "var(--gold)", marginTop: 4 }}>{a}</div>)}

      <div className="card" aria-label="La cuenta con el rancho en el programa anterior" style={{ marginTop: 10 }}>
        <div className="text-sm" style={{ fontWeight: 700 }}>La cuenta con el rancho, como la llevaba el programa</div>
        {fila("Lo que le «compró» al rancho", fmt(r.cuentaRancho.leCompro))}
        {fila("Lo que le «abonó» (transferencias de clientes y efectivo)", fmt(r.cuentaRancho.leAbono))}
        {fila("Lo del rancho, a precio de venta", fmt(r.totales.delRancho))}
        {fila(r.cuentaRancho.saldo < 0 ? "Saldo: el rancho tiene dinero de la bodega" : "Saldo: la bodega le debe al rancho", fmt(Math.abs(r.cuentaRancho.saldo)))}
        <div className="text-xs text-muted">La cuenta con el rancho empieza con ese saldo (se puede desmarcar arriba para empezar de cero).</div>
      </div>

      <label className="text-sm" style={{ display: "block", marginTop: 10 }}>Fecha de corte (el día en que se deja el programa anterior)
        <input className="inp" type="date" aria-label="Fecha de corte" value={corte} max={hoy} onChange={e => setCorte(e.target.value)} /></label>
      <div className="text-xs text-muted">Las existencias no se copian: se arrancan contando lo que hay. Lo vendido antes queda como historia y no entra a las cuentas de hoy.</div>
      {dice && <div className="text-sm" role="alert" style={{ color: "var(--red)", marginTop: 6 }}>{dice}</div>}
      <button className="btn btn-accent" style={{ marginTop: 8 }} disabled={!plan || !plan.ok || !plan.eventos.length} onClick={pasar}>{plan && plan.ok && !plan.eventos.length ? "Ya está todo pasado" : "Pasar lo marcado"}</button>
    </>}
    {(!r || !r.ok) && dice && <div className="text-sm" role="alert" style={{ color: "var(--red)", marginTop: 6 }}>{dice}</div>}
  </div>);
}

// EL RIEGO CON SUS POZOS (src/riego.js). Regar = parcela + horas de bomba (el pozo sale de la parcela). Lo demás se
// calcula: litros, lámina, kWh y luz. Los pozos con su ficha, y el recibo de CFE cruzado contra las horas anotadas.
import { useMemo, useState } from "react";
import { fmt, fmtN, unico, fechaDicha, periodoCorto, sumarDias, cuantos } from "../calculos.js";
import { corregirEvento } from "../eventos.js";
import { today, quienDe, BuscarEnLista, YMas } from "../piezas.jsx";
import { rotuloDeParcela, coincide, enUso } from "../facilidad.js";
import { fichaDePozo, datosDeFicha, pozosDe, pozoDeParcela, nuevoRiego, riegosDe, ultimoRiego, trabajosDeRiego, riegosSinParcela, nuevoReciboCFE, recibosDe, cruzarConCFE, gastoDelRecibo, egresoDelRecibo } from "../riego.js";

const HORAS = [2, 4, 6, 8, 12];

function Riego({ data, add, upd, session, onClose, parcelaInicial = "" }) {
  const puedeRegar = ["admin", "encargado", "agronomo"].includes(session?.role);
  const puedeFicha = ["admin", "agronomo"].includes(session?.role);
  const [tab, setTab] = useState(puedeRegar ? "regar" : "parcelas");
  const pozos = useMemo(() => pozosDe(data.eventos || []), [data.eventos]);
  const ctx = { pozos, parcelas: data.parcelas || [] };
  const riegos = useMemo(() => riegosDe(data.eventos || [], ctx), [data.eventos, pozos, data.parcelas]); // eslint-disable-line react-hooks/exhaustive-deps
  const [dice, setDice] = useState(""), [hecho, setHecho] = useState("");
  const ahora = () => { const d = new Date(); return { quien: quienDe(session), cuando: d.toISOString(), fecha: today() }; };

  /* Regar */
  const [rg, setRg] = useState({ parcelaId: parcelaInicial || "", pozoId: "", horas: "" });   // desde la página de una parcela, ya puesta
  const [busca, setBusca] = useState("");
  const escoger = (id) => setRg(x => ({ ...x, parcelaId: id, pozoId: pozoDeParcela(pozos, id)?.id || x.pozoId }));
  const guardarRiego = () => {
    const r = nuevoRiego({ ...rg, ...ahora() });
    if (!r.ok) { setDice(r.dice); return; }
    add("eventos", r.evento); setDice("");
    const leido = riegosDe([...(data.eventos || []), r.evento], ctx).find(x => x.id === r.evento.id);
    setHecho(`Riego anotado: ${leido.parcela}, ${fmtN(leido.horas)} h${leido.lamina !== null ? ` · ${leido.lamina} mm` : ""}${leido.costo !== null ? ` · luz ${fmt(leido.costo)}` : ""}.`);
    setRg({ parcelaId: "", pozoId: "", horas: "" });
  };

  /* Pozos */
  const P0 = { nombre: "", parcelaIds: [], lps: "", lpsDe: "", kw: "", tarifaKwh: "", nota: "" };
  const [fp, setFp] = useState(null);   // null · { ...P0, editando: evento }
  const guardarPozo = () => {
    if (fp.editando) {
      const ant = (data.eventos || []).find(e => e.id === fp.editando);
      const f = fichaDePozo({ ...fp, ...ahora() }); if (!f.ok) { setDice(f.dice); return; }
      const r = corregirEvento(ant, { datos: datosDeFicha(ant, { ...f.evento.datos, pozoId: undefined }) }, { motivo: "Se cambió la ficha del pozo", ...ahora() });
      if (!r.ok) { setDice(r.dice); return; }
      upd("eventos", r.anterior); add("eventos", r.nuevo);
    } else {
      const f = fichaDePozo({ ...fp, ...ahora() }); if (!f.ok) { setDice(f.dice); return; }
      add("eventos", f.evento);
    }
    setFp(null); setDice("");
  };

  /* CFE */
  const R0 = { pozoId: "", desde: "", hasta: "", kwh: "", importe: "" };
  const [rc, setRc] = useState(R0);
  const guardarRecibo = () => { const r = nuevoReciboCFE({ ...rc, ...ahora() }); if (!r.ok) { setDice(r.dice); return; } add("eventos", r.evento); setRc(R0); setDice(""); };
  const llevaDinero = ["admin", "finanzas"].includes(session?.role);
  const cruces = recibosDe(data.eventos || []).map(r => ({ ...cruzarConCFE(r, riegos, pozos), recibo: r, gasto: gastoDelRecibo(r, data.egresos || []) })).sort((a, b) => String(b.hasta).localeCompare(String(a.hasta)));

  const trabajos = useMemo(() => trabajosDeRiego({ actividades: data.actividadesContables || data.actividades || [], eventos: data.eventos || [] }), [data.actividadesContables, data.actividades, data.eventos]);
  const lista = ultimoRiego(riegos, enUso(data.parcelas), today(), trabajos);   // la que ya no se trabaja no sale esperando riego
  const sinLugar = riegosSinParcela({ actividades: data.actividadesContables || data.actividades || [], despuesDe: sumarDias(today(), -60) });
  const pozoSel = pozos.find(p => p.id === rg.pozoId);
  return (
    <div>
      <div className="top-bar"><button className="btn-ghost" onClick={onClose} aria-label="Regresar">‹</button><h2>Riego</h2></div>
      <div className="tabs-pill">
        {[...(puedeRegar ? [["regar", "Regar"]] : []), ["parcelas", "Por parcela"], ["pozos", "Pozos"], ["cfe", "Recibo de CFE"]].map(([v, lb]) => <button key={v} className={`tab-pill${tab === v ? " active" : ""}`} onClick={() => { setTab(v); setDice(""); setHecho(""); }}>{lb}</button>)}
      </div>
      <div className="section-pad">
        {dice && <div className="card" role="alert" style={{ borderColor: "var(--red)" }}><div className="text-sm">{dice}</div></div>}
        {hecho && tab === "regar" && <div className="card" role="status" style={{ borderColor: "var(--green)" }}><div className="text-sm">{hecho}</div></div>}

        {tab === "regar" && puedeRegar && <div className="card captura">
          {!pozos.length && <div className="text-sm" style={{ color: "var(--gold)", marginBottom: 8 }}>Todavía no hay pozos. Primero se da de alta el pozo, con qué parcelas riega (pestaña «Pozos»).</div>}
          <div className="form-group"><label className="form-label">Parcela que se regó</label>
            <BuscarEnLista lista={data.parcelas || []} valor={busca} onCambio={setBusca} que="parcela" />
            <select className="inp" aria-label="Parcela que se regó" value={rg.parcelaId} onChange={e => escoger(e.target.value)}>
              <option value="">Escoger…</option>
              {enUso(data.parcelas).filter(x => !busca || coincide(busca, rotuloDeParcela(x, data.ranchos)) || x.id === rg.parcelaId).map(x => <option key={x.id} value={x.id}>{rotuloDeParcela(x, data.ranchos)}</option>)}
            </select>
          </div>
          <div className="form-group"><label className="form-label">Con qué pozo</label>
            <select className="inp" aria-label="Con qué pozo" value={rg.pozoId} onChange={e => setRg(x => ({ ...x, pozoId: e.target.value }))}>
              <option value="">Escoger…</option>{pozos.map(p => <option key={p.id} value={p.id}>{p.nombre}</option>)}
            </select>
          </div>
          <div className="form-group"><label className="form-label">Horas de bomba</label>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 6 }}>{HORAS.map(h => <button key={h} className={`btn btn-sm ${Number(rg.horas) === h ? "btn-accent" : "btn-outline"}`} onClick={() => setRg(x => ({ ...x, horas: String(h) }))}>{h} h</button>)}</div>
            <input type="number" className="inp" aria-label="Horas de bomba" value={rg.horas} onChange={e => setRg(x => ({ ...x, horas: e.target.value }))} />
            <div className="text-xs text-muted" style={{ marginTop: 4 }}>Las horas que trabajó la bomba, no las de la persona.</div>
          </div>
          {pozoSel && Number(rg.horas) > 0 && <div className="text-sm" style={{ marginBottom: 8 }}>{pozoSel.lps ? `${fmtN(Math.round(pozoSel.lps * 3600 * Number(rg.horas)))} litros` : "Litros: no se sabe (falta el aforo del pozo)"}{pozoSel.kw ? ` · ${fmtN(Math.round(pozoSel.kw * Number(rg.horas) * 10) / 10)} kWh` : ""}</div>}
          <button className="btn btn-accent" onClick={guardarRiego}>Anotar riego</button>
        </div>}

        {tab === "parcelas" && <div className="card" aria-label="Riego por parcela">
          <div className="text-xs text-muted" style={{ marginBottom: 6 }}>Primero la que lleva más días sin riego. Cuenta lo anotado aquí y el trabajo de regar que traen la raya y la tabla del día, que no dice las horas de bomba.</div>
          {sinLugar.dias > 0 && <div className="text-xs" style={{ color: "var(--gold)", marginBottom: 6 }}>{cuantos(sinLugar.dias, "día de riego de los últimos dos meses no dice", "días de riego de los últimos dos meses no dicen")} en qué parcela (el último, el {fechaDicha(sinLugar.ultimo)}): alguna de éstas pudo regarse después de lo que aquí sale.</div>}
          {lista.map(x => <div key={x.parcelaId} className="flex-b" style={{ padding: "6px 0", borderTop: "1px solid var(--border)" }}>
            <span className="text-sm"><b>{x.parcela}</b>{x.lamina !== null ? <div className="text-xs text-muted">último: {x.lamina} mm</div> : x.deTrabajo ? <div className="text-xs text-muted">por el trabajo registrado</div> : null}</span>
            <span className="text-sm">{x.dias === null ? "sin riego registrado" : x.dias === 0 ? "hoy" : `hace ${x.dias} día${x.dias === 1 ? "" : "s"}`}</span>
          </div>)}
          {riegos.length > 0 && <>
            <div className="card-title" style={{ marginTop: 12 }}>Riegos anotados</div>
            {riegos.slice(0, 30).map(r => <div key={r.id} className="text-xs" style={{ padding: "4px 0", borderTop: "1px solid var(--border)" }}><b>{fechaDicha(r.fecha)}</b> · {r.parcela} · {r.pozo} · {fmtN(r.horas)} h{r.litros !== null ? ` · ${fmtN(r.litros)} L` : ""}{r.lamina !== null ? ` · ${r.lamina} mm` : ""}{r.kwh !== null ? ` · ${fmtN(r.kwh)} kWh` : ""}{r.costo !== null ? ` · ${fmt(r.costo)}` : ""}{r.faltan.length ? <span className="text-muted"> · falta {r.faltan.join(", ")}</span> : null}</div>)}<YMas n={riegos.length} de={30} />
          </>}
        </div>}

        {tab === "pozos" && <>
          {pozos.map(p => <div key={p.id} className="card" aria-label={`Pozo ${p.nombre}`}>
            <div className="flex-b"><b>{p.nombre}</b>{puedeFicha && !fp && <button className="btn btn-outline btn-sm" onClick={() => setFp({ ...P0, ...p, lps: p.lps ?? "", kw: p.kw ?? "", tarifaKwh: p.tarifaKwh ?? "", editando: p.evento })}>Cambiar</button>}</div>
            <div className="text-xs text-muted">Riega: {(p.parcelaIds || []).map(id => (data.parcelas || []).find(x => x.id === id)?.nombre).filter(Boolean).join(", ") || "ninguna parcela dicha"}</div>
            <div className="text-xs">{p.lps ? `${p.lps} L/s (${p.lpsDe === "aforo" ? "aforo" : "dato del instalador"})` : "Gasto: no se sabe (falta un aforo)"} · {p.kw ? `bomba de ${p.kw} kW` : "potencia: no se sabe"}{p.tarifaKwh ? ` · ${fmt(p.tarifaKwh)}/kWh` : ""}</div>
          </div>)}
          {puedeFicha && !fp && <button className="btn btn-accent" onClick={() => setFp({ ...P0 })}>+ Pozo</button>}
          {fp && <div className="card captura">
            <div className="card-title">{fp.editando ? "Cambiar ficha" : "Nuevo pozo"}</div>
            <div className="form-group"><label className="form-label">Nombre</label><input className="inp" aria-label="Nombre del pozo" value={fp.nombre} onChange={e => setFp(x => ({ ...x, nombre: e.target.value }))} /></div>
            <div className="form-group"><label className="form-label">Parcelas que riega</label>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>{enUso(data.parcelas).map(x => <label key={x.id} className="text-sm" style={{ display: "flex", gap: 4, alignItems: "center", border: "1px solid var(--border)", borderRadius: 50, padding: "4px 10px" }}><input type="checkbox" checked={fp.parcelaIds.includes(x.id)} onChange={e => setFp(y => ({ ...y, parcelaIds: e.target.checked ? [...y.parcelaIds, x.id] : y.parcelaIds.filter(z => z !== x.id) }))} />{x.nombre}</label>)}</div>
            </div>
            <div className="inp-row">
              <div className="form-group" style={{ flex: 1 }}><label className="form-label">Agua (L/s)</label><input type="number" className="inp" aria-label="Litros por segundo" value={fp.lps} onChange={e => setFp(x => ({ ...x, lps: e.target.value }))} /></div>
              <div className="form-group" style={{ flex: 1 }}><label className="form-label">¿De dónde?</label><select className="inp" aria-label="De dónde salió el gasto" value={fp.lpsDe} onChange={e => setFp(x => ({ ...x, lpsDe: e.target.value }))}><option value="">—</option><option value="aforo">Un aforo</option><option value="instalador">Quien instaló la bomba</option></select></div>
            </div>
            <div className="text-xs text-muted" style={{ marginBottom: 6 }}>El diámetro del tubo no dice cuánta agua sale. Si no se sabe, déjalo en blanco.</div>
            <div className="inp-row">
              <div className="form-group" style={{ flex: 1 }}><label className="form-label">Bomba (kW)</label><input type="number" className="inp" aria-label="Potencia de la bomba en kW" value={fp.kw} onChange={e => setFp(x => ({ ...x, kw: e.target.value }))} /></div>
              <div className="form-group" style={{ flex: 1 }}><label className="form-label">Precio del kWh</label><input type="number" className="inp" aria-label="Precio del kWh" value={fp.tarifaKwh} onChange={e => setFp(x => ({ ...x, tarifaKwh: e.target.value }))} /></div>
            </div>
            <div style={{ display: "flex", gap: 8 }}><button className="btn btn-accent" onClick={guardarPozo}>Guardar pozo</button><button className="btn btn-outline" onClick={() => { setFp(null); setDice(""); }}>Cancelar</button></div>
          </div>}
        </>}

        {tab === "cfe" && <>
          {puedeFicha && <div className="card captura">
            <div className="card-title">Recibo de CFE</div>
            <div className="form-group"><label className="form-label">Pozo</label><select className="inp" aria-label="Pozo del recibo" value={rc.pozoId} onChange={e => setRc(x => ({ ...x, pozoId: e.target.value }))}><option value="">Escoger…</option>{pozos.map(p => <option key={p.id} value={p.id}>{p.nombre}</option>)}</select></div>
            <div className="inp-row">
              <div className="form-group" style={{ flex: 1 }}><label className="form-label">Del</label><input type="date" className="inp" aria-label="Periodo desde" value={rc.desde} onChange={e => setRc(x => ({ ...x, desde: e.target.value }))} /></div>
              <div className="form-group" style={{ flex: 1 }}><label className="form-label">Al</label><input type="date" className="inp" aria-label="Periodo hasta" value={rc.hasta} onChange={e => setRc(x => ({ ...x, hasta: e.target.value }))} /></div>
            </div>
            <div className="inp-row">
              <div className="form-group" style={{ flex: 1 }}><label className="form-label">kWh cobrados</label><input type="number" className="inp" aria-label="kWh del recibo" value={rc.kwh} onChange={e => setRc(x => ({ ...x, kwh: e.target.value }))} /></div>
              <div className="form-group" style={{ flex: 1 }}><label className="form-label">Importe</label><input type="number" className="inp" aria-label="Importe del recibo" value={rc.importe} onChange={e => setRc(x => ({ ...x, importe: e.target.value }))} /></div>
            </div>
            <div className="text-xs text-muted" style={{ marginBottom: 6 }}>Esto es para cruzar contra las horas de riego. El pago del recibo se registra como gasto, como siempre.</div>
            <button className="btn btn-accent" onClick={guardarRecibo}>Guardar recibo</button>
          </div>}
          {cruces.map((c, i) => <div key={i} className="card" aria-label="Cruce con CFE" style={{ borderColor: c.cuadra === false ? "var(--gold)" : undefined }}>
            <div className="text-sm"><b>{c.pozo}</b> · {periodoCorto(c.desde, c.hasta)}</div>
            <div className="text-sm">{c.dice}</div>
            {/* Si lo que se pagó no está como gasto, la luz no está en los costos: se dice, y quien lleva el dinero lo registra aquí. */}
            {c.importe > 0 && (c.gasto ? <div className="text-xs text-muted" style={{ marginTop: 4 }}>Su gasto está registrado: {fmt(c.gasto.monto)}, el {fechaDicha(c.gasto.fecha)}.</div>
              : <div className="text-xs" style={{ marginTop: 4, color: "var(--gold)" }}>Estos {fmt(c.importe)} no están como gasto del rancho.{llevaDinero && <> <button className="btn btn-outline btn-sm" style={{ width: "auto", marginTop: 4 }} onClick={() => { const q = quienDe(session); const eg = egresoDelRecibo(c.recibo, c.pozo, { fecha: c.hasta > today() ? today() : c.hasta, quien: { tipo: q.rol || session.role, id: q.id, nombre: q.nombre } }); add("egresos", (data.egresos || []).some(e => e.id === eg.id) ? { ...eg, id: `${eg.id}-${unico()}` } : eg); }}>Registrarlo como gasto</button></>}</div>)}
          </div>)}
        </>}
      </div>
    </div>
  );
}
export default Riego;

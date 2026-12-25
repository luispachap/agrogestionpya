// La pantalla «AlmacenVales» y lo que sólo ella usa. Salió de App.jsx TAL CUAL (etapa 3 de docs/PARTIR-APP.md): se baja hasta
// que se abre (src/perezosa.jsx). Lo que comparte con otras pantallas lo trae de ../piezas.jsx.
import { useState } from "react";
import { merma as registrarMerma, contar as registrarConteo, estadoDelAlmacen, resumenDeAjustes, CAUSAS_AJUSTE, NAVE as ALMACEN_PRINCIPAL } from "../movimientos.js";
import { compararConteo, loQueFaltaContar, CAUSAS_MERMA } from "../almacen.js";
import { fmt, fmtN, fechaDicha, enPlural } from "../calculos";
import { today, quienDe, YMas } from "../piezas.jsx";

// «Dile a la app» ya no es una pantalla aparte: es la conversación con AgroGestión dentro de Mensajes
// (`esConAsistente` en ChatDelRancho). Mismo motor (`operaciones.js`), misma tarjeta (`PropuestaDicha`).

/* ════════════ EL ALMACÉN: VALES, MERMAS Y CONTEO A CIEGAS ════════════ */
/* Tres reglas mandan aquí:

   · El vale NUNCA bloquea. El producto ya salió del almacén, y negar el
     registro no lo devuelve al estante — sólo logra que nadie capture y que
     el sistema se vuelva mentira.
   · Una merma sin causa no es una merma. "No se sabe" es una causa válida y
     honesta; dejarlo en blanco no lo es.
   · El conteo es A CIEGAS: primero se captura lo contado y SÓLO DESPUÉS se
     enseña lo que decía el sistema. Un conteo en que el capturista ve el
     saldo no es un conteo, es una copia. */

function AlmacenVales({ data, add, session, onClose }) {
  // Las salidas van en Entregas del almacén. Aquí se CUENTA y se registran mermas.
  // Un conteo no le suma ni le resta al número: deja dicho "a esta hora había
  // tanto", y la diferencia se calcula contra los movimientos.
  const hoy = today(); const quien = quienDe(session);
  const [tab, setTab] = useState("conteo");
  const [lugar, setLugar] = useState(ALMACEN_PRINCIPAL);
  const [sel, setSel] = useState("");
  const [contado, setContado] = useState("");
  const [resultado, setResultado] = useState(null);     // sólo existe DESPUÉS de capturar lo contado
  const [causa, setCausa] = useState("");
  const [nota, setNota] = useState("");
  const [dice, setDice] = useState("");
  const [listo, setListo] = useState("");
  const [m, setM] = useState({ articuloId: "", cantidad: "", causa: "", nota: "" });
  const insumos = data.inventario || [];
  const estado = data.almacen || estadoDelAlmacen(data.eventos, []);
  const lugares = [ALMACEN_PRINCIPAL, ...new Set(insumos.flatMap(a => Object.keys(a._otrosLugares || {})))];
  const insumo = insumos.find(i => i.id === sel);
  const hayEn = (a, l) => (l === ALMACEN_PRINCIPAL ? Number(a.existencia) || 0 : Number((a._otrosLugares || {})[l]) || 0);
  const faltaContar = loQueFaltaContar({ insumos, conteos: estado.conteos.map(c => ({ insumoId: c.articuloId, fecha: c.fecha })), hoy });
  const resumen = resumenDeAjustes(estado, insumos);
  const limpia = () => { setResultado(null); setContado(""); setCausa(""); setNota(""); setDice(""); };
  const comparar = () => { const r = compararConteo({ contado, insumo: { existencia: hayEn(insumo, lugar) } }); if (!r.hay) { setDice(r.porque); return; } setResultado(r); setDice(""); };
  const guardarConteo = () => {
    const ahora = new Date().toISOString();
    const res = registrarConteo({ articulo: insumo, lugar, contado: resultado.contado, existencia: resultado.sistema, causa, nota, responsable: session.nombre || "", quien, cuando: ahora, fecha: hoy });
    if (!res.ok) { setDice(res.dice); return; }
    add("eventos", res.evento);
    setListo(res.diferencia === 0 ? `Conteo registrado: ${insumo.nombre} cuadró en ${fmtN(resultado.contado)} ${insumo.unidad}.` : `Conteo registrado: ${insumo.nombre} queda en ${fmtN(resultado.contado)} ${insumo.unidad}. ${res.diferencia < 0 ? "Faltaron" : "Sobraron"} ${fmtN(Math.abs(res.diferencia))}, por: ${CAUSAS_AJUSTE[causa] || causa}.`);
    limpia(); setSel("");
  };
  const guardarMerma = () => {
    const a = insumos.find(i => i.id === m.articuloId);
    const res = registrarMerma({ articulo: a, lugar, cantidad: m.cantidad, causa: m.causa, nota: m.nota, quien, cuando: new Date().toISOString(), fecha: hoy });
    if (!res.ok) { setDice(res.dice); return; }
    add("eventos", res.evento); setListo(`Merma registrada: ${fmtN(Number(m.cantidad))} ${a.unidad} de ${a.nombre}.`); setM({ articuloId: "", cantidad: "", causa: "", nota: "" }); setDice("");
  };
  const selLugar = lugares.length > 1 && (
    <div className="form-group"><label className="form-label" htmlFor="ct-lugar">Bodega</label>
      <select id="ct-lugar" className="inp" value={lugar} onChange={e => { setLugar(e.target.value); limpia(); }}>{lugares.map(l => <option key={l} value={l}>{l === ALMACEN_PRINCIPAL ? "Almacén principal" : l}</option>)}</select></div>
  );
  return (
    <div>
      <div className="top-bar"><button className="btn-ghost" onClick={onClose}>‹</button><h2 style={{ flex: 1 }}>Conteo y mermas</h2></div>
      <div className="tabs-pill">
        {[["conteo", `Conteo${faltaContar.tocan.length ? ` (${faltaContar.tocan.length})` : ""}`], ["mermas", "Mermas"]].map(([v, lb]) => (
          <button key={v} className={`tab-pill${tab === v ? " active" : ""}`} onClick={() => { setTab(v); limpia(); setListo(""); }}>{lb}</button>
        ))}
      </div>
      <div className="section-pad">
        {listo && <div className="card" style={{ borderColor: "var(--green)" }}><div className="text-sm">{listo}</div></div>}
        {tab === "conteo" && <>
          <div className="card ab">
            <div className="card-title">Conteo a ciegas</div>
            <div className="text-xs text-muted mb-3">Cuenta primero y escribe lo que contaste. <b>Lo que dice el sistema no se enseña hasta después</b>: un conteo en que ves el número de la pantalla no es un conteo, es una copia.</div>
            {selLugar}
            <div className="form-group"><label className="form-label" htmlFor="ct-art">Artículo</label>
              <select id="ct-art" className="inp" value={sel} onChange={e => { setSel(e.target.value); limpia(); }}>
                <option value="">— elige —</option>
                {/* A propósito NO se enseña la existencia aquí. */}
                {insumos.map(i => <option key={i.id} value={i.id}>{i.nombre} ({i.unidad})</option>)}
              </select>
            </div>
            {insumo && !resultado && <>
              <div className="form-group"><label className="form-label" htmlFor="ct-cont">Lo que contaste</label><input id="ct-cont" type="number" inputMode="decimal" className="inp" value={contado} onChange={e => setContado(e.target.value)} /></div>
              {dice && <div className="text-sm" style={{ color: "var(--red)", marginBottom: 8 }}>{dice}</div>}
              <button className="btn btn-accent" onClick={comparar}>Comparar</button>
            </>}
            {insumo && resultado && <>
              <div className="card" style={{ borderColor: resultado.cuadra ? "var(--green)" : "var(--gold)" }}><div className="text-sm">{resultado.porque}</div>
                {insumo._conAlguien > 0 && lugar === ALMACEN_PRINCIPAL && <div className="text-xs text-muted" style={{ marginTop: 6 }}>Aparte, {fmtN(insumo._conAlguien)} {insumo.unidad} andan fuera con alguien (ver Entregas): ésos no deben estar en el estante.</div>}
              </div>
              {!resultado.cuadra && <>
                <div className="form-group"><label className="form-label" htmlFor="ct-causa">¿Por qué no cuadra?</label>
                  <select id="ct-causa" className="inp" value={causa} onChange={e => setCausa(e.target.value)}><option value="">— elige —</option>{Object.entries(CAUSAS_AJUSTE).filter(([k]) => k !== "inicial").map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
                <div className="form-group"><label className="form-label" htmlFor="ct-nota">Nota (opcional)</label><input id="ct-nota" className="inp" value={nota} onChange={e => setNota(e.target.value)} /></div>
              </>}
              {dice && <div className="text-sm" style={{ color: "var(--red)", marginBottom: 8 }}>{dice}</div>}
              <div style={{ display: "flex", gap: 8 }}>
                <button className="btn btn-outline" style={{ flex: 1 }} onClick={limpia}>Volver a contar</button>
                <button className="btn btn-accent" style={{ flex: 1 }} onClick={guardarConteo}>Registrar conteo</button>
              </div>
              <div className="text-xs text-muted mt-3">Queda escrito que a esta hora había {fmtN(resultado.contado)}. No se le suma ni se le resta a un número: si otro aparato sube después un movimiento anterior, la diferencia se recalcula sola.</div>
            </>}
          </div>
          <div className="card"><div className="card-title">Lo que falta contar</div><div className="text-sm text-muted">{faltaContar.dice}</div>
            {faltaContar.tocan.slice(0, 12).map(f => <div key={f.insumo.id} className="mo-act"><span>{f.insumo.nombre}</span><span /><span className="text-muted">{f.nunca ? "nunca" : `hace ${f.dias} días`}</span></div>)}<YMas n={faltaContar.tocan.length} de={12} />
          </div>
        </>}
        {tab === "mermas" && <>
          <div className="card ab">
            <div className="card-title">Registrar una merma</div>
            <div className="text-xs text-muted mb-3">Para lo que se sabe que se perdió sin tener que contar todo: se derramó, se mojó, caducó.</div>
            {selLugar}
            <select className="inp" aria-label="Artículo de la merma" value={m.articuloId} onChange={e => setM(x => ({ ...x, articuloId: e.target.value }))} style={{ marginBottom: 8 }}><option value="">¿Qué artículo?</option>{insumos.filter(i => !i.esHerramienta).map(i => <option key={i.id} value={i.id}>{i.nombre} ({i.unidad})</option>)}</select>
            <input className="inp" type="number" inputMode="decimal" aria-label="Cuánto se perdió" placeholder="¿Cuánto?" value={m.cantidad} onChange={e => setM(x => ({ ...x, cantidad: e.target.value }))} style={{ marginBottom: 8 }} />
            <select className="inp" aria-label="Causa de la merma" value={m.causa} onChange={e => setM(x => ({ ...x, causa: e.target.value }))} style={{ marginBottom: 8 }}><option value="">¿Qué pasó?</option>{CAUSAS_MERMA.map(c => <option key={c} value={c}>{c}</option>)}</select>
            <input className="inp" aria-label="Nota de la merma" placeholder="Nota (opcional)" value={m.nota} onChange={e => setM(x => ({ ...x, nota: e.target.value }))} style={{ marginBottom: 10 }} />
            {dice && <div className="text-sm" style={{ color: "var(--red)", marginBottom: 8 }}>{dice}</div>}
            <button className="btn btn-accent" onClick={guardarMerma}>Registrar merma</button>
          </div>
          <div className="card">
            <div className="flex-b"><span className="card-title" style={{ marginBottom: 0 }}>Faltantes y mermas</span><b>{fmt(resumen.faltante)}</b></div>
            {resumen.lista.length === 0 && <div className="text-sm text-muted">No hay mermas ni diferencias de conteo registradas.</div>}
            {Object.entries(resumen.porCausa).map(([k, v]) => <div key={k} className="mo-act"><span>{CAUSAS_AJUSTE[k] || k}</span><span /><b>{fmt(v)}</b></div>)}
            {resumen.sinSaber > 0 && <div className="text-xs" style={{ color: "var(--gold)", marginTop: 6 }}>{fmt(resumen.sinSaber)} está en "no se sabe": ése es el que hay que bajar.</div>}
            {resumen.sobrantes.length > 0 && <div className="text-xs text-muted" style={{ marginTop: 6 }}>{resumen.sobrantes.length}{enPlural(" conteo(s) [encontró|encontraron] MÁS de lo que decía el sistema: entró algo que nadie capturó.", resumen.sobrantes.length)}</div>}
          </div>
          {resumen.lista.slice().reverse().slice(0, 30).map(a => (
            <div key={a.ev} className="card"><div className="flex-b"><b>{a.articulo}</b><b style={{ color: a.diferencia < 0 ? "var(--red)" : undefined }}>{a.diferencia > 0 ? "+" : ""}{fmtN(a.diferencia)} {a.unidad}</b></div>
              <div className="text-xs text-muted">{fechaDicha(a.fecha)} · {a.lugar === ALMACEN_PRINCIPAL ? "Almacén principal" : a.lugar} · {a.clase === "conteo" ? `conteo: había ${fmtN(a.calculado)}, se contaron ${fmtN(a.contado)}` : "merma"} · {CAUSAS_AJUSTE[a.causa] || a.causa} · {a.quien}{a.nota ? ` · "${a.nota}"` : ""}</div></div>
          ))}<YMas n={resumen.lista.length} de={30} />
        </>}
      </div>
    </div>
  );
}

export default AlmacenVales;

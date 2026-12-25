// La pantalla «EntregasAlmacen» y lo que sólo ella usa. Salió de App.jsx TAL CUAL (etapa 3 de docs/PARTIR-APP.md): se baja hasta
// que se abre (src/perezosa.jsx). Lo que comparte con otras pantallas lo trae de ../piezas.jsx.
import { useState } from "react";
import { cambioPermitido, cancelarEvento } from "../eventos.js";
import { ajusteVigente } from "../cuadrillas.js";
import { entregar, cerrar as cerrarEntrega, seQueda, consumirDirecto, transferir, resolver as resolverAlmacen, estadoDelAlmacen, porCerrar, porRevisar, costoDeConsumos, textoDeArticulo, leerArticulo, CAUSAS_BAJA, NAVE as ALMACEN_PRINCIPAL } from "../movimientos.js";
import { DE_FABRICA as ACTIVIDADES_DE_FABRICA } from "../actividades.js";
import { fmt, fmtN, sumarDias, fechaDicha, enPlural } from "../calculos";
import { today, Foto, horaCorta, quienDe, LectorQR, DibujoQR, ReglasDelRancho, RecepcionDeCompras } from "../piezas.jsx";
import { enUso } from "../facilidad.js";

// Las cuadrillas se registran en UNA sola pantalla (Cuadrillas). En el registro
// de actividades del administrador y en el registro masivo ya no se ofrecen: lo
// que se capturó ahí antes se conserva y se sigue leyendo.
// Las actividades de campo de fábrica salen del catálogo único (`src/actividades.js`): ya no hay una lista aparte aquí.
const ACTIVIDADES_DE_CAMPO = ACTIVIDADES_DE_FABRICA.filter(a => a.ambito === "campo").map(a => a.nombre);

function EntregasAlmacen({ data, add, upd, session, onNav, onClose }) {
  const hoy = today();
  const quien = quienDe(session);
  const estado = data.almacen || estadoDelAlmacen(data.eventos, []);
  const plazos = { aviso_h: Number(ajusteVigente(data.eventos, "alm_aviso_h").valor), escala_h: Number(ajusteVigente(data.eventos, "alm_escala_h").valor), aviso_largo_d: Number(ajusteVigente(data.eventos, "alm_aviso_largo_d").valor), escala_largo_d: Number(ajusteVigente(data.eventos, "alm_escala_largo_d").valor) };
  const [sigue, setSigue] = useState(null);           // { lote, proxima }
  const [revisa, setRevisa] = useState(null);         // { item, texto } — explicar una discrepancia o decidir sobre una baja
  const articulos = data.inventario || [];
  const [tab, setTab] = useState("entregar");
  const E0 = { articuloId: "", cantidad: "", recibe: "", otro: "", destino: "", destinoId: "", actividad: "", nota: "", revisarEl: "" };
  const [form, setForm] = useState(E0);
  const [dice, setDice] = useState("");
  const [listo, setListo] = useState(null);           // { texto, avisos }
  const [leyendo, setLeyendo] = useState(false);
  const [cierre, setCierre] = useState(null);         // { lote, usado, devuelto, pasaCant, pasaA, pasaOtro, bajaCant, bajaCausa, destino, destinoId, actividad }
  const [cancela, setCancela] = useState(null);       // { lote, motivo }
  const [codigo, setCodigo] = useState(null);         // artículo del que se enseña el código
  const [mueve, setMueve] = useState(null);           // { articulo, cantidad, a }
  const pon = (c) => setForm(f => ({ ...f, ...c }));
  const articulo = articulos.find(a => a.id === form.articuloId);
  const parcelaN = (id) => (data.parcelas || []).find(p => p.id === id)?.nombre || "Parcela";
  const gente = [
    ...(data.trabajadores || []).filter(t => t.activo !== false).map(t => ({ v: `trabajador|${t.id}`, tipo: "trabajador", id: t.id, nombre: t.nombre })),
    ...(data.encargados || []).map(t => ({ v: `encargado|${t.id}`, tipo: "encargado", id: t.id, nombre: t.nombre })),
    ...(data.cuadrillas || []).map(t => ({ v: `cuadrilla|${t.id}`, tipo: "cuadrilla", id: t.id, nombre: t.nombre })),
  ];
  const quienRecibe = (v, otro) => (v === "__otro__" ? (otro.trim() ? { tipo: "otro", id: null, nombre: otro } : null) : gente.find(g => g.v === v) || null);
  const destinoDe = (tipo, id, actividad) => {
    if (tipo === "parcela") return id ? { tipo, id, nombre: parcelaN(id), actividad } : null;
    if (tipo === "vehiculo") return id ? { tipo, id, nombre: (data.maquinaria || []).find(m => m.id === id)?.nombre || "Vehículo", actividad } : null;
    if (tipo === "general") return { tipo, actividad };
    return null;
  };
  const decirDestino = (d) => (!d ? "sin decir para qué" : d.tipo === "general" ? "uso general del rancho" : `${d.nombre}${d.actividad ? ` · ${d.actividad}` : ""}`);
  const pendientes = porCerrar(estado, { hoy, ahora: new Date().toISOString(), plazos });
  const revisar = porRevisar(estado);
  const bajasSinVer = estado.bajas.filter(b => !b.resuelta);
  const NIVEL = { aviso: ["Pasó el primer plazo", "var(--gold)"], escalado: ["Pasó el segundo plazo: lo ve el administrador", "var(--red)"], en_uso: ["En uso", "var(--muted)"] };
  const consumosHoy = costoDeConsumos(estado, { desde: hoy, hasta: hoy });
  const lugares = [...new Set(articulos.flatMap(a => Object.keys(a._otrosLugares || {})))];

  const camposDestino = (v, cambia, pref) => (<>
    <select className="inp" aria-label={`${pref}Para qué es`} value={v.destino} onChange={e => cambia({ destino: e.target.value, destinoId: "" })} style={{ marginBottom: 8 }}>
      <option value="">¿Para qué es?</option><option value="parcela">Para una parcela</option><option value="vehiculo">Para un vehículo o maquinaria</option><option value="general">Uso general del rancho</option>
    </select>
    {v.destino === "parcela" && <select className="inp" aria-label={`${pref}Parcela`} value={v.destinoId} onChange={e => cambia({ destinoId: e.target.value })} style={{ marginBottom: 8 }}><option value="">¿Cuál parcela?</option>{enUso(data.parcelas).map(p => <option key={p.id} value={p.id}>{p.nombre}</option>)}</select>}
    {v.destino === "vehiculo" && <select className="inp" aria-label={`${pref}Vehículo`} value={v.destinoId} onChange={e => cambia({ destinoId: e.target.value })} style={{ marginBottom: 8 }}><option value="">¿Cuál?</option>{enUso(data.maquinaria).map(m => <option key={m.id} value={m.id}>{m.nombre}</option>)}</select>}
    {v.destino === "parcela" && <select className="inp" aria-label={`${pref}Actividad`} value={v.actividad} onChange={e => cambia({ actividad: e.target.value })} style={{ marginBottom: 8 }}><option value="">¿En qué actividad? (opcional)</option>{ACTIVIDADES_DE_CAMPO.map(a => <option key={a} value={a}>{a}</option>)}</select>}
  </>);
  const elegirArticulo = () => (<>
    <div style={{ display: "flex", gap: 8, marginBottom: 8 }}>
      <select className="inp" aria-label="Artículo" value={form.articuloId} onChange={e => pon({ articuloId: e.target.value })} style={{ flex: 1 }}>
        <option value="">¿Qué artículo?</option>
        {articulos.map(a => <option key={a.id} value={a.id}>{a.nombre} · hay {fmtN(a.existencia)} {a.unidad}</option>)}
      </select>
      <button className="btn btn-outline btn-sm" onClick={() => { setLeyendo(true); setDice(""); }}>Leer código</button>
    </div>
    <input className="inp" type="number" inputMode="decimal" aria-label="Cantidad" placeholder={articulo ? `¿Cuánto? (${articulo.unidad})` : "¿Cuánto?"} value={form.cantidad} onChange={e => pon({ cantidad: e.target.value })} style={{ marginBottom: 8 }} />
  </>);

  const guardarEntrega = () => {
    const ahora = new Date().toISOString();
    const res = entregar({ articulo, cantidad: form.cantidad, recibe: quienRecibe(form.recibe, form.otro), destino: destinoDe(form.destino, form.destinoId, form.actividad), nota: form.nota, revisarEl: form.revisarEl || null, existencia: articulo?.existencia, quien, cuando: ahora, fecha: hoy, capturado: ahora });
    if (!res.ok) { setDice(res.dice); return; }
    add("eventos", res.evento);
    setListo({ texto: `Entregado: ${fmtN(res.evento.datos.cantidad)} ${res.evento.datos.unidad} de ${res.evento.datos.articulo} a ${res.evento.datos.recibe.nombre}. Queda a su cargo hasta que se cierre; todavía no cuenta como gastado.`, avisos: res.avisos });
    setForm(E0); setDice("");
  };
  const guardarDirecto = () => {
    const ahora = new Date().toISOString();
    const res = consumirDirecto({ articulo, cantidad: form.cantidad, destino: destinoDe(form.destino, form.destinoId, form.actividad), quien, cuando: ahora, fecha: hoy, capturado: ahora });
    if (!res.ok) { setDice(res.dice); return; }
    add("eventos", res.evento);
    const d = res.evento.datos;
    setListo({ texto: `Usado: ${fmtN(d.cantidad)} ${d.unidad} de ${d.articulo} en ${decirDestino(d.destino)}${d.costoUnit ? `. Se le cargan ${fmt(d.costoUnit * d.cantidad)}, al costo promedio.` : "."}`, avisos: res.avisos });
    setForm(E0); setDice("");
  };
  const guardarCierre = () => {
    const ahora = new Date().toISOString(); const c = cierre;
    const art = articulos.find(a => a.id === c.lote.articuloId);
    const res = cerrarEntrega({ lote: c.lote, articulo: art, usado: c.usado, devuelto: c.devuelto,
      pasa: Number(c.pasaCant) > 0 ? { cantidad: c.pasaCant, recibe: quienRecibe(c.pasaA, c.pasaOtro) } : null,
      baja: Number(c.bajaCant) > 0 ? { cantidad: c.bajaCant, causa: c.bajaCausa, nota: c.bajaNota, valorUnit: c.bajaValor, evidencia: c.bajaFoto } : null,
      destino: destinoDe(c.destino, c.destinoId, c.actividad), quien, cuando: ahora, fecha: hoy, capturado: ahora });
    if (!res.ok) { setDice(res.dice); return; }
    res.eventos.forEach(e => add("eventos", e));
    setListo({ texto: `Cerrado lo de ${c.lote.recibe.nombre}.`, avisos: res.avisos }); setCierre(null); setDice("");
  };
  const sigueConEl = () => { const r = seQueda({ lote: sigue.lote, proxima: sigue.proxima || null, quien, cuando: new Date().toISOString(), fecha: hoy }); if (!r.ok) { setDice(r.dice); return; } add("eventos", r.evento); setSigue(null); setDice(""); };
  const guardarRevision = () => { const r = resolverAlmacen({ evId: revisa.item.ev, texto: revisa.texto, quien, cuando: new Date().toISOString(), fecha: hoy }); if (!r.ok) { setDice(r.dice); return; } add("eventos", r.evento); setRevisa(null); setDice(""); };
  const fotoDeBaja = (e) => { const f = e.target.files?.[0]; if (!f) return; const fr = new FileReader(); fr.onload = () => setCierre(c => ({ ...c, bajaFoto: fr.result })); fr.readAsDataURL(f); };
  const cancelarEntrega = () => {
    const e = (data.eventos || []).find(x => x.id === cancela.lote.id);
    const res = cancelarEvento(e, { motivo: cancela.motivo, quien, cuando: new Date().toISOString() });
    if (!res.ok) { setDice(res.dice); return; }
    if (cambioPermitido(e, res.evento)) upd("eventos", res.evento);
    setCancela(null); setDice("");
  };
  const guardarMovida = () => {
    const res = transferir({ articulo: mueve.articulo, cantidad: mueve.cantidad, de: ALMACEN_PRINCIPAL, a: mueve.a.trim(), quien, cuando: new Date().toISOString(), fecha: hoy });
    if (!res.ok) { setDice(res.dice); return; }
    add("eventos", res.evento); setMueve(null); setDice("");
  };
  const resta = cierre ? Math.round((cierre.lote.saldo - ["usado", "devuelto", "pasaCant", "bajaCant"].reduce((t, k) => t + (Number(cierre[k]) || 0), 0)) * 1000) / 1000 : 0;
  const tarjeta = (l, revisado) => (
    <div key={l.id} className="card" style={NIVEL[l.nivel] && l.nivel !== "en_uso" ? { borderColor: NIVEL[l.nivel][1] } : undefined}>
      <div className="flex-b"><span className="card-title" style={{ marginBottom: 0 }}>{l.recibe.nombre}</span><b>{fmtN(l.saldo)} {l.unidad}</b></div>
      <div className="text-sm" style={{ margin: "2px 0 4px" }}>{l.articulo}{l.herramienta ? " · herramienta" : ""} · {l.herramienta ? "prestada" : decirDestino(l.destino)}</div>
      <div className="text-xs text-muted">{l.dias === 0 ? `Desde hoy a las ${horaCorta(l.desde)}` : enPlural(`Lo trae desde hace ${l.dias} día(s) (${fechaDicha(l.fecha)})`)}{l.cantidad !== l.saldo ? ` · se le entregaron ${fmtN(l.cantidad)}` : ""} · lo entregó {l.entrego}{l.revisadoHoy ? " · revisado hoy" : ""}</div>
      {NIVEL[l.nivel] && <div className="text-xs" style={{ color: NIVEL[l.nivel][1], marginTop: 4 }}>{l.nivel === "en_uso" ? `Sigue en uso: se vuelve a preguntar el ${fechaDicha(l.proxima)}` : NIVEL[l.nivel][0]}</div>}
      {l.usadoAct > 0 && <div className="text-xs text-muted" style={{ marginTop: 4 }}>Ya reportó en sus actividades {fmtN(l.usadoAct)} {l.unidad}: eso ya está contado, no hay que cerrarlo otra vez.</div>}
      <div className="jor-acc">
        <button onClick={() => { setCierre({ lote: l, usado: "", devuelto: "", pasaCant: "", pasaA: "", pasaOtro: "", bajaCant: "", bajaCausa: "", bajaNota: "", bajaValor: "", bajaFoto: null, destino: "", destinoId: "", actividad: "" }); setDice(""); setListo(null); }}>{l.herramienta ? "Regresó o cambió de manos" : "Cerrar: se usó o regresó"}</button>
        <button onClick={() => { setSigue({ lote: l, proxima: sumarDias(hoy, l.largo ? 7 : 1) }); setDice(""); }}>Sigue con {l.recibe.nombre.split(" ")[0]}</button>
        {l.cantidad === l.saldo && <button onClick={() => { setCancela({ lote: l, motivo: "" }); setDice(""); }}>Fue un error</button>}
      </div>
    </div>
  );

  return (
    <div>
      <div className="top-bar"><button className="btn-ghost" onClick={onClose}>‹</button><h2 style={{ flex: 1 }}>Entregas del almacén</h2>
        <button className="btn btn-outline btn-sm" onClick={() => onNav("vales")}>Conteo</button></div>
      <div className="tabs-pill">
        {[["entregar", "Entregar"], ["cerrar", `Por cerrar${pendientes.pendientes.length ? ` (${pendientes.pendientes.length})` : ""}`], ["directo", "Usar directo"], ["hay", "Qué hay"], ["revisar", `Por revisar${revisar.pendientes.length + bajasSinVer.length ? ` (${revisar.pendientes.length + bajasSinVer.length})` : ""}`]].map(([v, t]) => (
          <button key={v} className={`tab-pill${tab === v ? " active" : ""}`} onClick={() => { setTab(v); setDice(""); setListo(null); setForm(E0); }}>{t}</button>
        ))}
      </div>
      <div className="section-pad">
        {listo && (
          <div className="card" style={{ borderColor: "var(--green)" }}>
            <div className="text-sm">{listo.texto}</div>
            {listo.avisos.map((a, i) => <div key={i} className="text-xs" style={{ color: "var(--gold)", marginTop: 6 }}>{a}</div>)}
          </div>
        )}
        <RecepcionDeCompras data={data} add={add} session={session} />
        {articulos.length === 0 && <div className="card"><div className="text-sm text-muted">Todavía no hay artículos en el inventario. Se dan de alta en Inventario, con su conteo inicial.</div></div>}

        {tab === "entregar" && articulos.length > 0 && (
          <div className="card captura">
            <div className="card-title">Sale del almacén y lo trae alguien</div>
            {elegirArticulo()}
            <select className="inp" aria-label="Quién lo recibe" value={form.recibe} onChange={e => pon({ recibe: e.target.value })} style={{ marginBottom: 8 }}>
              <option value="">¿Quién lo recibe?</option>
              {gente.map(g => <option key={g.v} value={g.v}>{g.nombre}{g.tipo === "cuadrilla" ? " (cuadrilla)" : ""}</option>)}
              <option value="__otro__">Otra persona…</option>
            </select>
            {form.recibe === "__otro__" && <input className="inp" aria-label="Nombre de quien recibe" placeholder="¿Quién?" value={form.otro} onChange={e => pon({ otro: e.target.value })} style={{ marginBottom: 8 }} />}
            {articulo?.esHerramienta
              ? <div className="text-xs text-muted" style={{ marginBottom: 8 }}>Es una herramienta: se presta y se devuelve. No genera costo.</div>
              : camposDestino(form, pon, "")}
            <input className="inp" aria-label="Nota" placeholder="Nota (opcional)" value={form.nota} onChange={e => pon({ nota: e.target.value })} style={{ marginBottom: 8 }} />
            <div className="form-group"><label className="form-label" htmlFor="en-rev">Si va a tardar, ¿cuándo se revisa? (opcional)</label><input id="en-rev" type="date" className="inp" min={hoy} value={form.revisarEl} onChange={e => pon({ revisarEl: e.target.value })} /></div>
            {dice && <div className="text-sm" style={{ color: "var(--red)", marginBottom: 8 }}>{dice}</div>}
            <button className="btn btn-accent" style={{ width: "100%" }} onClick={guardarEntrega}>Entregar</button>
            <div className="text-xs text-muted" style={{ marginTop: 8 }}>Entregar no es gastar: baja la existencia del almacén y queda a cargo de quien lo recibe. El costo se carga cuando se dice cuánto se usó.</div>
          </div>
        )}

        {tab === "cerrar" && <>
          {pendientes.pendientes.length === 0 && pendientes.yaRevisados.length === 0 && <div className="card"><div className="text-sm text-muted">Nadie trae nada del almacén. Todo lo entregado ya se cerró.</div></div>}
          {pendientes.escalados.length > 0 && <div className="text-sm" style={{ color: "var(--red)", marginBottom: 6 }}>{pendientes.escalados.length}{enPlural(" entrega(s) [pasó|pasaron] el segundo plazo.", pendientes.escalados.length)}</div>}
          {pendientes.avisos.length > 0 && <div className="text-sm" style={{ color: "var(--gold)", marginBottom: 10 }}>{pendientes.avisos.length}{enPlural(" entrega(s) [pasó|pasaron] el primer plazo sin cerrarse.", pendientes.avisos.length)}</div>}
          {pendientes.pendientes.map(l => tarjeta(l, false))}
          {pendientes.yaRevisados.length > 0 && <div className="form-label" style={{ margin: "14px 0 8px" }}>Ya revisado: siguen con ellos</div>}
          {pendientes.yaRevisados.map(l => tarjeta(l, true))}
          {consumosHoy.consumos.length > 0 && (
            <div className="card">
              <div className="flex-b"><span className="card-title" style={{ marginBottom: 0 }}>Lo que se usó hoy</span><b>{fmt(consumosHoy.total)}</b></div>
              {consumosHoy.consumos.map(c => <div key={c.ev} className="mo-act"><span>{fmtN(c.cantidad)} {c.unidad} de {c.articulo}<div className="text-xs text-muted">{decirDestino(c.destino)} · {c.quien}</div></span><span /><b>{c.costo != null ? fmt(c.costo) : "sin costo"}</b></div>)}
              {consumosHoy.sinCosto.length > 0 && <div className="text-xs" style={{ color: "var(--gold)", marginTop: 6 }}>{consumosHoy.sinCosto.length}{enPlural(" consumo(s) de artículos sin costo capturado: no [cargó|cargaron] nada. Un costo que falta no es un cero.", consumosHoy.sinCosto.length)}</div>}
            </div>
          )}
          {revisar.pendientes.length > 0 && <div className="card" style={{ borderColor: "var(--gold)" }}><div className="text-sm">{revisar.pendientes.length}{enPlural(" asunto(s) del almacén espera(n) revisión. ", revisar.pendientes.length)}<button className="acc-link" onClick={() => setTab("revisar")}>Verlos</button></div></div>}
        </>}

        {tab === "directo" && articulos.length > 0 && (
          <div className="card">
            <div className="card-title">Sale y se usa en el momento</div>
            <div className="text-xs text-muted" style={{ marginBottom: 10 }}>Para lo que no queda a cargo de nadie: el diésel que va directo al tanque, el aceite que se le pone a la bomba.</div>
            {elegirArticulo()}
            {camposDestino(form, pon, "")}
            {dice && <div className="text-sm" style={{ color: "var(--red)", marginBottom: 8 }}>{dice}</div>}
            <button className="btn btn-accent" style={{ width: "100%" }} onClick={guardarDirecto}>Registrar el uso</button>
          </div>
        )}

        {tab === "hay" && articulos.map(a => {
          const fuera = estado.lotes.filter(l => l.articuloId === a.id && l.saldo > 0);
          return (
            <div key={a.id} className="card">
              <div className="flex-b"><span className="card-title" style={{ marginBottom: 0 }}>{a.nombre}</span><b style={{ color: a.existencia < 0 ? "var(--red)" : undefined }}>{fmtN(a.existencia)} {a.unidad}</b></div>
              <div className="text-xs text-muted">En el almacén principal{a.esHerramienta ? " · herramienta" : a.usoProlongado ? " · de uso prolongado" : ""}{a.existencia < 0 ? " · en negativo: hay una discrepancia pendiente de revisar" : ""}</div>
              {Object.entries(a._otrosLugares || {}).map(([lugar, n]) => <div key={lugar} className="mo-act"><span>En {lugar}</span><span /><b>{fmtN(n)} {a.unidad}</b></div>)}
              {fuera.map(l => <div key={l.id} className="mo-act"><span>Lo trae {l.recibe.nombre}</span><span className="text-muted">{l.fecha === hoy ? "hoy" : l.fecha}</span><b>{fmtN(l.saldo)} {a.unidad}</b></div>)}
              <div className="jor-acc">
                <button onClick={() => setCodigo(a)}>Su código</button>
                <button onClick={() => { setMueve({ articulo: a, cantidad: "", a: "" }); setDice(""); }}>Mover a otro lugar</button>
                {quien.rol === "admin" && <button onClick={() => upd("inventario", { ...a, esHerramienta: !a.esHerramienta })}>{a.esHerramienta ? "Ya no es herramienta" : "Es herramienta"}</button>}
                {quien.rol === "admin" && !a.esHerramienta && <button onClick={() => upd("inventario", { ...a, usoProlongado: !a.usoProlongado })}>{a.usoProlongado ? "Es de consumo inmediato" : "Es de uso prolongado"}</button>}
              </div>
            </div>
          );
        })}
        {tab === "hay" && <ReglasDelRancho data={data} add={add} session={session} claves={["alm_aviso_h", "alm_escala_h", "alm_aviso_largo_d", "alm_escala_largo_d", "compra_aviso_d", "compra_escala_d"]} />}

        {tab === "revisar" && <>
          {revisar.pendientes.length === 0 && bajasSinVer.length === 0 && <div className="card"><div className="text-sm text-muted">No hay nada del almacén esperando revisión.</div></div>}
          {revisar.pendientes.map(x => (
            <div key={`${x.clase}-${x.ev}`} className="card" style={{ borderColor: "var(--gold)" }}>
              <div className="card-title" style={{ marginBottom: 4 }}>{x.clase === "sin_existencia" ? "Salió sin que alcanzara la existencia" : x.clase === "de_mas" ? "Dos cierres de la misma entrega" : x.clase === "conteos_distintos" ? "Dos conteos que no coinciden" : x.clase === "conteo_cambio" ? "La diferencia de un conteo cambió" : "Cierre sin su entrega"}</div>
              <div className="text-sm">{x.dice}</div>
              <div className="text-xs text-muted" style={{ marginTop: 4 }}>{fechaDicha(x.fecha)}{x.quien ? ` · ${x.quien}` : ""}</div>
              {quien.rol === "admin" ? <div className="jor-acc"><button onClick={() => { setRevisa({ item: x, texto: "", titulo: "Qué se revisó" }); setDice(""); }}>Dejar escrito qué se revisó</button></div> : <div className="text-xs text-muted" style={{ marginTop: 6 }}>Lo revisa un administrador.</div>}
            </div>
          ))}
          {revisar.negativos.length > 0 && <div className="card"><div className="card-title">En negativo ahorita</div>{revisar.negativos.map(n => <div key={`${n.articuloId}-${n.lugar}`} className="mo-act"><span>{articulos.find(a => a.id === n.articuloId)?.nombre || "Artículo"}</span><span className="text-muted">{n.lugar === ALMACEN_PRINCIPAL ? "Almacén principal" : n.lugar}</span><b style={{ color: "var(--red)" }}>{fmtN(n.hay)}</b></div>)}<div className="text-xs text-muted" style={{ marginTop: 6 }}>No se corrige solo ni se inventa una compra: se arregla capturando lo que faltó (la compra que nadie registró) o con un conteo.</div></div>}
          {estado.bajas.length > 0 && <div className="form-label" style={{ margin: "14px 0 8px" }}>Herramientas y artículos dados de baja</div>}
          {estado.bajas.slice().reverse().map(b => (
            <div key={b.ev} className="card">
              <div className="flex-b"><b>{fmtN(b.cantidad)} {b.unidad} de {b.articulo}</b><b>{b.valor != null ? fmt(b.valor) : "sin valor"}</b></div>
              <div className="text-sm" style={{ margin: "2px 0" }}>{CAUSAS_BAJA[b.causa] || b.causa} · la traía {b.responsable}</div>
              <div className="text-xs text-muted">{fechaDicha(b.fecha)} · lo anotó {b.quien}{b.nota ? ` · "${b.nota}"` : ""}</div>
              {b.evidencia && <Foto src={b.evidencia} alt="evidencia" style={{ width: "100%", borderRadius: 10, marginTop: 8, maxHeight: 180, objectFit: "cover" }} />}
              {b.resuelta ? <div className="text-xs" style={{ marginTop: 6 }}>Revisado por {b.resuelta.por}: "{b.resuelta.texto}"</div>
                : quien.rol === "admin" ? <div className="jor-acc"><button onClick={() => { setRevisa({ item: b, texto: "", titulo: "Qué se decidió" }); setDice(""); }}>Dejar escrito qué se decidió</button></div>
                : <div className="text-xs text-muted" style={{ marginTop: 6 }}>Pendiente de que lo revise un administrador.</div>}
              <div className="text-xs text-muted" style={{ marginTop: 6 }}>La baja no descuenta nada a nadie. Si hubiera alguna responsabilidad, la revisa y autoriza una persona, conforme a la ley laboral.</div>
            </div>
          ))}
          {(data.ajustesValuacion?.lista || []).length > 0 && (
            <div className="card">
              <div className="flex-b"><span className="card-title" style={{ marginBottom: 0 }}>Costos que cambiaron después</span><b>{data.ajustesValuacion.total > 0 ? "+" : ""}{fmt(data.ajustesValuacion.total)}</b></div>
              <div className="text-xs text-muted" style={{ margin: "4px 0 8px" }}>El costo con que se capturó cada consumo no se toca. Esto es la diferencia contra lo que hoy se sabe, y en los reportes sale aparte como "ajustes posteriores".</div>
              {data.ajustesValuacion.lista.slice(-15).map(a => <div key={a.ev} className="text-xs" style={{ marginBottom: 6 }}><b>{a.diferencia > 0 ? "+" : ""}{fmt(a.diferencia)}</b> · {fechaDicha(a.fecha)} · {fmtN(a.cantidad)} {a.unidad} de {a.articulo}: {a.original == null ? "sin costo" : fmt(a.original)} → {fmt(a.recalculado)}. {a.porque}</div>)}
            </div>
          )}
          {(revisar.relojes.length > 0 || revisar.conteosSinHora.length > 0) && (
            <div className="card">
              <div className="card-title">La hora de los teléfonos</div>
              {revisar.relojes.length > 0 && <div className="text-sm" style={{ marginBottom: 6 }}>{revisar.relojes.length}{enPlural(" movimiento(s) se [capturó|capturaron] en un teléfono con la hora mal puesta. Se [acomodó|acomodaron] con la hora del servidor, no con la del teléfono.", revisar.relojes.length)}</div>}
              {revisar.relojes.slice(-8).map(x => <div key={x.ev} className="text-xs text-muted" style={{ marginBottom: 4 }}>{fechaDicha(x.fecha)} · {x.quien}{x.articulo ? ` · ${x.articulo}` : ""}: su teléfono iba {x.nota} {x.minutos >= 120 ? `${Math.round(x.minutos / 60)} horas` : `${x.minutos} minutos`}.</div>)}
              {revisar.conteosSinHora.length > 0 && <div className="text-xs" style={{ color: "var(--gold)", marginTop: 6 }}>{revisar.conteosSinHora.length}{enPlural(" conteo(s) todavía no tiene(n) la hora comprobada: se [hizo|hicieron] sin señal en un teléfono que no había cotejado su hora. Se confirma(n) solo(s) cuando ese teléfono tenga señal.", revisar.conteosSinHora.length)}</div>}
            </div>
          )}
          {revisar.empalmes.length > 0 && <div className="card"><div className="card-title">Capturado dos veces, contado una</div>{revisar.empalmes.slice(-10).map((x, k) => <div key={k} className="text-xs text-muted" style={{ marginBottom: 4 }}>{fechaDicha(x.fecha)} · {fmtN(x.cantidad)} {x.unidad} de {x.articulo}: {x.quien} lo reportó en su actividad y también se cerró en su entrega.</div>)}</div>}
          {revisar.resueltas.length > 0 && <div className="card"><div className="card-title">Ya revisado</div>{revisar.resueltas.slice(-10).map(x => <div key={`${x.clase}-${x.ev}`} className="text-xs text-muted" style={{ marginBottom: 6 }}>{fechaDicha(x.fecha)} · {x.dice} — <b>{x.resuelta.por}:</b> "{x.resuelta.texto}"</div>)}</div>}
        </>}
      </div>

      {sigue && (
        <div className="modal-overlay" onClick={e => { if (e.target === e.currentTarget) setSigue(null); }}>
          <div className="modal-sheet">
            <div className="card-title">Sigue con {sigue.lote.recibe.nombre}</div>
            <div className="text-sm text-muted" style={{ marginBottom: 10 }}>No es consumo ni devolución: sólo queda dicho que lo sigue usando y cuándo se vuelve a preguntar.</div>
            <div className="form-group"><label className="form-label" htmlFor="sg-prox">Próxima revisión</label><input id="sg-prox" type="date" className="inp" min={hoy} value={sigue.proxima} onChange={e => setSigue(x => ({ ...x, proxima: e.target.value }))} /></div>
            {dice && <div className="text-sm" style={{ color: "var(--red)", marginBottom: 8 }}>{dice}</div>}
            <div style={{ display: "flex", gap: 8 }}>
              <button className="btn btn-outline" style={{ flex: 1 }} onClick={() => setSigue(null)}>No</button>
              <button className="btn btn-accent" style={{ flex: 1 }} onClick={sigueConEl}>Sigue en uso</button>
            </div>
          </div>
        </div>
      )}
      {revisa && (
        <div className="modal-overlay" onClick={e => { if (e.target === e.currentTarget) setRevisa(null); }}>
          <div className="modal-sheet">
            <div className="card-title">{revisa.titulo}</div>
            <div className="text-sm text-muted" style={{ marginBottom: 10 }}>Queda escrito con tu nombre. No mueve existencias ni dinero, y no descuenta nada a nadie.</div>
            <textarea className="inp" rows={3} aria-label="Qué se revisó o decidió" value={revisa.texto} onChange={e => setRevisa(x => ({ ...x, texto: e.target.value }))} style={{ marginBottom: 10 }} />
            {dice && <div className="text-sm" style={{ color: "var(--red)", marginBottom: 8 }}>{dice}</div>}
            <div style={{ display: "flex", gap: 8 }}>
              <button className="btn btn-outline" style={{ flex: 1 }} onClick={() => setRevisa(null)}>No</button>
              <button className="btn btn-accent" style={{ flex: 1 }} onClick={guardarRevision}>Guardar</button>
            </div>
          </div>
        </div>
      )}

      {leyendo && (
        <div className="modal-overlay" onClick={e => { if (e.target === e.currentTarget) setLeyendo(false); }}>
          <div className="modal-sheet">
            <div className="flex-b" style={{ marginBottom: 8 }}><span className="card-title" style={{ marginBottom: 0 }}>Código del artículo</span><button className="acc-link" onClick={() => setLeyendo(false)}>Cerrar</button></div>
            <LectorQR pausado={false} onLeer={(texto) => { const r = leerArticulo(texto, articulos); if (r.ok) { pon({ articuloId: r.articulo.id }); setLeyendo(false); setDice(""); } else setDice(r.dice); }} />
            {dice && <div className="text-sm" style={{ color: "var(--red)", marginTop: 8 }}>{dice}</div>}
          </div>
        </div>
      )}
      {codigo && (
        <div className="modal-overlay" onClick={e => { if (e.target === e.currentTarget) setCodigo(null); }}>
          <div className="modal-sheet" style={{ textAlign: "center" }}>
            <div className="card-title">{codigo.nombre}</div>
            <DibujoQR texto={textoDeArticulo(codigo)} lado={200} />
            <div className="text-xs text-muted" style={{ margin: "10px 0" }}>Se pega en el estante o en el envase. Sólo dice cuál artículo es: ni cuánto hay ni cuánto cuesta.</div>
            <div style={{ display: "flex", gap: 8 }}>
              <button className="btn btn-outline" style={{ flex: 1 }} onClick={() => setCodigo(null)}>Cerrar</button>
              <button className="btn btn-accent" style={{ flex: 1 }} onClick={() => window.print()}>Imprimir</button>
            </div>
          </div>
        </div>
      )}
      {mueve && (
        <div className="modal-overlay" onClick={e => { if (e.target === e.currentTarget) setMueve(null); }}>
          <div className="modal-sheet">
            <div className="card-title">Mover {mueve.articulo.nombre} a otro lugar</div>
            <div className="text-sm text-muted" style={{ marginBottom: 10 }}>Sale del almacén principal y queda guardado en otro lado (otra bodega, la caseta del pozo). No es un gasto ni queda a cargo de una persona.</div>
            <input className="inp" type="number" inputMode="decimal" aria-label="Cuánto se mueve" placeholder={`¿Cuánto? (${mueve.articulo.unidad})`} value={mueve.cantidad} onChange={e => setMueve(m => ({ ...m, cantidad: e.target.value }))} style={{ marginBottom: 8 }} />
            <input className="inp" list="alm-lugares" aria-label="A qué lugar" placeholder="¿A dónde?" value={mueve.a} onChange={e => setMueve(m => ({ ...m, a: e.target.value }))} style={{ marginBottom: 10 }} />
            <datalist id="alm-lugares">{lugares.map(l => <option key={l} value={l} />)}</datalist>
            {dice && <div className="text-sm" style={{ color: "var(--red)", marginBottom: 8 }}>{dice}</div>}
            <div style={{ display: "flex", gap: 8 }}>
              <button className="btn btn-outline" style={{ flex: 1 }} onClick={() => setMueve(null)}>No</button>
              <button className="btn btn-accent" style={{ flex: 1 }} onClick={guardarMovida}>Mover</button>
            </div>
          </div>
        </div>
      )}
      {cancela && (
        <div className="modal-overlay" onClick={e => { if (e.target === e.currentTarget) setCancela(null); }}>
          <div className="modal-sheet">
            <div className="card-title">Cancelar la entrega a {cancela.lote.recibe.nombre}</div>
            <div className="text-sm text-muted" style={{ marginBottom: 10 }}>No se borra: queda tachada, con quién la canceló y por qué, y la existencia regresa al almacén.</div>
            <input className="inp" aria-label="Por qué se cancela" placeholder="Por qué (queda escrito)" value={cancela.motivo} onChange={e => setCancela(c => ({ ...c, motivo: e.target.value }))} style={{ marginBottom: 10 }} />
            {dice && <div className="text-sm" style={{ color: "var(--red)", marginBottom: 8 }}>{dice}</div>}
            <div style={{ display: "flex", gap: 8 }}>
              <button className="btn btn-outline" style={{ flex: 1 }} onClick={() => setCancela(null)}>No</button>
              <button className="btn btn-accent" style={{ flex: 1 }} onClick={cancelarEntrega}>Cancelar entrega</button>
            </div>
          </div>
        </div>
      )}
      {cierre && (
        <div className="modal-overlay" onClick={e => { if (e.target === e.currentTarget) setCierre(null); }}>
          <div className="modal-sheet">
            <div className="card-title">{cierre.lote.recibe.nombre} trae {fmtN(cierre.lote.saldo)} {cierre.lote.unidad} de {cierre.lote.articulo}</div>
            {!cierre.lote.herramienta && <div className="form-group"><label className="form-label" htmlFor="ci-uso">Se usó</label><input id="ci-uso" className="inp" type="number" inputMode="decimal" placeholder="0" value={cierre.usado} onChange={e => setCierre(c => ({ ...c, usado: e.target.value }))} /></div>}
            {!cierre.lote.herramienta && Number(cierre.usado) > 0 && !cierre.lote.destino && camposDestino(cierre, (c) => setCierre(x => ({ ...x, ...c })), "Cierre: ")}
            <div className="form-group"><label className="form-label" htmlFor="ci-dev">Regresó al almacén</label><input id="ci-dev" className="inp" type="number" inputMode="decimal" placeholder="0" value={cierre.devuelto} onChange={e => setCierre(c => ({ ...c, devuelto: e.target.value }))} /></div>
            <div className="form-group"><label className="form-label" htmlFor="ci-pasa">Se quedó con otra persona</label>
              <div style={{ display: "flex", gap: 8 }}>
                <input id="ci-pasa" className="inp" type="number" inputMode="decimal" placeholder="0" value={cierre.pasaCant} onChange={e => setCierre(c => ({ ...c, pasaCant: e.target.value }))} style={{ flex: 1 }} />
                <select className="inp" aria-label="Con quién se queda" value={cierre.pasaA} onChange={e => setCierre(c => ({ ...c, pasaA: e.target.value }))} style={{ flex: 2 }}>
                  <option value="">¿Con quién?</option>{gente.map(g => <option key={g.v} value={g.v}>{g.nombre}</option>)}<option value="__otro__">Otra persona…</option>
                </select>
              </div>
              {cierre.pasaA === "__otro__" && <input className="inp" aria-label="Nombre de quien se lo queda" placeholder="¿Quién?" value={cierre.pasaOtro} onChange={e => setCierre(c => ({ ...c, pasaOtro: e.target.value }))} style={{ marginTop: 8 }} />}
            </div>
            <div className="form-group"><label className="form-label" htmlFor="ci-baja">Se rompió, se perdió o se acabó</label>
              <div style={{ display: "flex", gap: 8 }}>
                <input id="ci-baja" className="inp" type="number" inputMode="decimal" placeholder="0" value={cierre.bajaCant} onChange={e => setCierre(c => ({ ...c, bajaCant: e.target.value }))} style={{ flex: 1 }} />
                <select className="inp" aria-label="Por qué se da de baja" value={cierre.bajaCausa} onChange={e => setCierre(c => ({ ...c, bajaCausa: e.target.value }))} style={{ flex: 2 }}>
                  <option value="">¿Qué pasó?</option>{Object.entries(CAUSAS_BAJA).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
              </div>
              {Number(cierre.bajaCant) > 0 && <>
                <input className="inp" aria-label="Qué pasó, con detalle" placeholder="Qué pasó (queda escrito)" value={cierre.bajaNota} onChange={e => setCierre(c => ({ ...c, bajaNota: e.target.value }))} style={{ marginTop: 8 }} />
                <input className="inp" type="number" inputMode="decimal" aria-label="Valor de cada pieza" placeholder={`Valor de cada una ($)${articulos.find(a => a.id === cierre.lote.articuloId)?.costo_unit ? ` — si se deja vacío: ${fmt(articulos.find(a => a.id === cierre.lote.articuloId).costo_unit)}` : ""}`} value={cierre.bajaValor} onChange={e => setCierre(c => ({ ...c, bajaValor: e.target.value }))} style={{ marginTop: 8 }} />
                <label className="text-xs text-muted" style={{ display: "block", marginTop: 8 }}>Foto, si hay (opcional) <input type="file" accept="image/*" capture="environment" aria-label="Foto de la baja" onChange={fotoDeBaja} /></label>
                <div className="text-xs text-muted" style={{ marginTop: 6 }}>Esto es sólo la baja del artículo. No le descuenta nada a nadie.</div>
              </>}
            </div>
            <div className="text-sm" style={{ marginBottom: 10, color: resta < 0 ? "var(--red)" : undefined }}>{resta < 0 ? `Sobran ${fmtN(-resta)}: es más de lo que traía.` : resta > 0 ? `Lo demás (${fmtN(resta)} ${cierre.lote.unidad}) sigue con ${cierre.lote.recibe.nombre}.` : "Con esto queda todo cerrado."}</div>
            {dice && <div className="text-sm" style={{ color: "var(--red)", marginBottom: 8 }}>{dice}</div>}
            <div style={{ display: "flex", gap: 8 }}>
              <button className="btn btn-outline" style={{ flex: 1 }} onClick={() => setCierre(null)}>No</button>
              <button className="btn btn-accent" style={{ flex: 1 }} onClick={guardarCierre}>Guardar</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default EntregasAlmacen;

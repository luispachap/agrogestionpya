// LA SALIDA POR BÁSCULA (src/salidas.js). Capturar lo que salió al camión de cualquier cultivo —pesadas con su ticket,
// quién verificó, cuánto de cada categoría y a qué precio si ya se sabe— y ver la estadística: cuánto salió de cada
// categoría y su precio promedio. Captura por pasos (`.reg-step`), lo calculado no se guarda.
import { pedirTexto } from "../avisar.js";
import { useEffect, useMemo, useState } from "react";
import { Ic } from "../icons.jsx";
import { fmt, fmtN } from "../calculos.js";
import { today, quienDe, Foto, BuscarEnLista, siembraEnFecha } from "../piezas.jsx";
import { rotuloDeParcela, coincide, enUso } from "../facilidad.js";
import { categoriasDe, netoDePesada, revisarSalida, nuevaSalida, salidasDe, estadisticaPorCategoria } from "../salidas.js";
import { corregirEvento, cancelarEvento } from "../eventos.js";
import { ventasPorBascula } from "../dineroMovido.js";
import { unico } from "../calculos.js";
import { leerHojaDeEnvios, proponerParcelaDeEnvio, salidasDeLaHoja, resumenDeEnvios } from "../hojaDeEnvios.js";
import { abrirArchivo } from "../importador.js";

const leerFoto = (file) => new Promise((ok) => { const r = new FileReader(); r.onload = (e) => ok(e.target.result); r.readAsDataURL(file); });
const PESADA0 = { bruto: "", tara: "", ticket: "", folio: "", aMano: false };

function SalidasBascula({ data, add, upd, session, onClose, hojaInicial }) {
  const puedeCapturar = ["admin", "encargado"].includes(session?.role);
  const [tab, setTab] = useState(puedeCapturar ? "nueva" : "numeros");
  const salidas = useMemo(() => salidasDe(data.eventos || []), [data.eventos]);
  const cultivosConSalida = [...new Set(salidas.map(s => s.cultivo))];
  const [cultivoVer, setCultivoVer] = useState("");
  const parcela = (id) => (data.parcelas || []).find(p => p.id === id);
  const gente = [...(data.encargados || []), ...(data.trabajadores || []), ...(data.agronomos || []), { id: session.id, nombre: session.nombre }].filter((x, i, l) => x?.id && x.nombre && x.activo !== false && l.findIndex(y => y.id === x.id) === i);

  /* ── Nueva salida ── */
  const F0 = () => ({ parcelaId: "", cultivo: "", fecha: today(), cliente: "", destino: "", pesadas: [{ ...PESADA0 }], categorias: [], pactado: { categoria: "", precioKg: "" }, verificoId: "", nota: "", contraAdelanto: false });
  const [f, setF] = useState(F0);
  const [dice, setDice] = useState(""), [hecho, setHecho] = useState(""), [busca, setBusca] = useState("");
  const p = parcela(f.parcelaId);
  const cultivoReg = (data.cultivos || []).find(c => c.nombre === f.cultivo);
  const cats = categoriasDe(cultivoReg || f.cultivo);
  const escogerParcela = (id) => {
    const sb = siembraEnFecha(data, id, f.fecha);
    setF(x => ({ ...x, parcelaId: id, cultivo: sb?.cultivoNombre || parcela(id)?.cultivo || x.cultivo, categorias: [] }));
  };
  const ponPesada = (i, k, v) => setF(x => ({ ...x, pesadas: x.pesadas.map((q, j) => (j === i ? { ...q, [k]: v } : q)) }));
  const ponCat = (cat, k, v) => setF(x => { const hay = x.categorias.find(c => c.categoria === cat); const lista = hay ? x.categorias.map(c => (c.categoria === cat ? { ...c, [k]: v } : c)) : [...x.categorias, { categoria: cat, kg: "", precioKg: "", [k]: v }]; return { ...x, categorias: lista }; });
  const neto = f.pesadas.reduce((s, q) => s + (netoDePesada(q) || 0), 0);
  const clasificado = f.categorias.reduce((s, c) => s + (Number(String(c.kg).replace(",", "")) || 0), 0);
  const verifico = gente.find(g => g.id === f.verificoId) || null;
  const datos = { ...f, siembraId: siembraEnFecha(data, f.parcelaId, f.fecha)?.id || null, verifico };
  const rv = revisarSalida(datos);
  const guardar = () => {
    if (!rv.ok) { setDice(rv.faltan[0]); return; }
    const r = nuevaSalida({ datos, quien: quienDe(session), cuando: new Date().toISOString(), fecha: f.fecha });
    if (!r.ok) { setDice(r.dice); return; }
    add("eventos", r.evento);
    setHecho(`Salida guardada: ${fmtN(neto)} kg de ${f.cultivo} de ${p?.nombre || "la parcela"}.`); setDice(""); setF(F0());
  };

  /* ── Poner precio después (corrección del evento, con motivo) ── */
  const [precioDe, setPrecioDe] = useState(null);
  const [precios, setPrecios] = useState({});
  const ponerPrecios = (s) => {
    const ev = (data.eventos || []).find(e => e.id === s.id);
    const categorias = (ev.datos.categorias || []).map(c => ({ ...c, precioKg: Number(precios[c.categoria]) > 0 ? Number(precios[c.categoria]) : c.precioKg }));
    const r = corregirEvento(ev, { datos: { categorias } }, { motivo: "Se supo el precio", quien: quienDe(session), cuando: new Date().toISOString() });
    if (!r.ok) { setDice(r.dice); return; }
    upd("eventos", r.anterior); add("eventos", r.nuevo); setPrecioDe(null); setPrecios({});
  };
  const cancelar = async (s) => {
    const motivo = ((await pedirTexto("¿Por qué se cancela esta salida? Queda escrito con tu nombre.")) || "").trim();
    const ev = (data.eventos || []).find(e => e.id === s.id);
    const r = cancelarEvento(ev, { motivo, quien: quienDe(session), cuando: new Date().toISOString() });
    if (r.ok) upd("eventos", r.evento); else if (motivo) setDice(r.dice);
  };

  /* ── De un Excel de envíos (hojaDeEnvios.js): se propone, una persona dice las parcelas y el cultivo, y entra ── */
  const esAdmin = session?.role === "admin";
  const [hoja, setHoja] = useState(null), [parcelaDe, setParcelaDe] = useState({}), [cultivoHoja, setCultivoHoja] = useState(""), [haSi, setHaSi] = useState({}), [contraAdelanto, setContraAdelanto] = useState({});
  const llaveP = (n) => String(n || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().replace(/\s+/g, " ").trim();
  const abrirHoja = async (file) => {
    setDice(""); setHecho("");
    const doc = await abrirArchivo(file);
    const l = doc?.hojas ? leerHojaDeEnvios(doc.hojas) : null;
    if (!l) { setHoja(null); setDice(doc?.error || "Ese archivo no trae envíos que se puedan leer: se espera una hoja por cliente con Parcela, Fecha, Tipo, Bultos, Peso y Precio."); return; }
    ponerHoja(l);
  };
  const ponerHoja = (l) => {
    setHoja(l);
    setParcelaDe(Object.fromEntries(l.parcelasEscritas.map(n => [llaveP(n), proponerParcelaDeEnvio(n, data.parcelas || [])])));
    const cs = (data.cultivos || []).filter(c => coincide(l.cultivoEscrito.replace(/s$/i, ""), c.nombre)); setCultivoHoja(cs.length === 1 ? cs[0].nombre : "");
    setHaSi({}); setContraAdelanto(Object.fromEntries([...new Set(l.pagos.map(q => q.cliente))].map(c => [c, true])));
  };
  // Llega ya leída desde Importar documentos (21 dic: Luis la subió allá, que es donde se suben los papeles).
  useEffect(() => { if (hojaInicial?.envios?.length && session?.role === "admin") { ponerHoja(hojaInicial); setTab("hoja"); } }, [hojaInicial]); // eslint-disable-line react-hooks/exhaustive-deps
  const propuestaHoja = hoja ? salidasDeLaHoja({ lectura: hoja, parcelaDe, cultivo: cultivoHoja, eventos: data.eventos || [] }) : null;
  const meterHoja = () => {
    if (!cultivoHoja) { setDice("Falta decir de qué cultivo son los envíos."); return; }
    let n = 0;
    for (const x of propuestaHoja.listas) {
      const nota = contraAdelanto[x.datos.cliente] ? "Entregado contra lo que el cliente ya había adelantado (no es dinero que entra)." : "";
      const r = nuevaSalida({ id: x.id, datos: { ...x.datos, nota, contraAdelanto: !!contraAdelanto[x.datos.cliente], siembraId: siembraEnFecha(data, x.datos.parcelaId, x.fecha)?.id || null }, quien: quienDe(session), cuando: `${x.fecha}T18:00:00.000Z`, fecha: x.fecha });
      if (r.ok) { add("eventos", r.evento); n++; }
    }
    let has = 0;
    for (const h of hoja.hectareas) { const id = parcelaDe[llaveP(h.parcela)], pa = parcela(id); if (id && haSi[llaveP(h.parcela)] && pa) { upd("parcelas", { ...pa, hectareas: h.ha, superficieDe: "hoja de envíos", superficieAntes: pa.hectareas ?? null }); has++; } }
    setHecho(`Entraron ${n} envío(s) como salidas${has ? ` y se pusieron las hectáreas de ${has} parcela(s)` : ""}. Los que traen precio ya cuentan como venta del rancho; no se creó ningún cobro.`); setDice(""); setHoja(null); setTab("lista");
  };

  /* ── El cobro de una salida: un ingreso ligado. Es dinero que entra; la venta ya contó el día que salió ── */
  const puedeCobrar = ["admin", "finanzas"].includes(session?.role);
  const cuentaDe = useMemo(() => new Map(ventasPorBascula(salidas, data.ingresos || []).map(x => [x.salida.id, x])), [salidas, data.ingresos]);
  const [cobroDe, setCobroDe] = useState(null), [cobro, setCobro] = useState({ monto: "", fecha: today(), metodo: "transferencia", liquida: false });
  const abrirCobro = (s) => { setCobroDe(s.id); setDice(""); setCobro({ monto: String(cuentaDe.get(s.id)?.falta || ""), fecha: today(), metodo: "transferencia", liquida: false }); };
  const guardarCobro = (s) => {
    const m = Math.round((Number(String(cobro.monto).replace(/,/g, "")) || 0) * 100) / 100, x = cuentaDe.get(s.id);
    if (!(m > 0)) { setDice("Falta cuánto pagaron."); return; }
    if (m > (x?.falta || 0) + 0.004 && !cobro.liquida) { setDice(`Falta cobrar ${fmt(x?.falta || 0)}. Si de verdad pagaron más, marca que con esto queda liquidada: la venta queda por lo que pagaron.`); return; }
    add("ingresos", { id: `ing${unico()}`, fecha: cobro.fecha, concepto: `Cobro de ${s.cultivo}, salida del ${s.fecha}`, categoria: "venta_cosecha", parcelaId: s.parcelaId || "", cultivo: s.cultivo || "", monto: m, cantidad: 0, unidad: "kg", cliente: s.cliente || "", metodo: cobro.metodo, cosechaCantidad: 0, salidaId: s.id, ...(cobro.liquida ? { liquidaSalida: true } : {}) });
    setCobroDe(null); setHecho(`Cobro guardado: ${fmt(m)}. Entra al flujo de efectivo; la venta ya contaba desde el día que salió.`);
  };

  const est = estadisticaPorCategoria(salidas, { cultivo: cultivoVer || cultivosConSalida[0] || null });

  return (
    <div>
      <div className="top-bar"><button className="btn-ghost" onClick={onClose} aria-label="Regresar">‹</button><h2>Salida por báscula</h2></div>
      <div className="tabs-pill">
        {[...(puedeCapturar ? [["nueva", "Nueva salida"]] : []), ["lista", "Salidas"], ["numeros", "Por categoría"], ...(esAdmin ? [["hoja", "De un Excel"]] : [])].map(([v, lb]) => <button key={v} className={`tab-pill${tab === v ? " active" : ""}`} onClick={() => setTab(v)}>{lb}</button>)}
      </div>
      <div className="section-pad">
        {hecho && (tab === "nueva" || tab === "lista") && <div className="card" role="status" style={{ borderColor: "var(--green)" }}><div className="text-sm">{hecho}</div></div>}

        {tab === "nueva" && puedeCapturar && <div className="card captura">
          <div className="card-title">¿De dónde salió?</div>
          <div className="form-group"><label className="form-label">Parcela</label>
            <BuscarEnLista lista={data.parcelas || []} valor={busca} onCambio={setBusca} que="parcela" />
            <select className="inp" aria-label="Parcela" value={f.parcelaId} onChange={e => escogerParcela(e.target.value)}>
              <option value="">Escoger…</option>
              {enUso(data.parcelas).filter(x => !busca || coincide(busca, rotuloDeParcela(x, data.ranchos)) || x.id === f.parcelaId).map(x => <option key={x.id} value={x.id}>{rotuloDeParcela(x, data.ranchos)}</option>)}
            </select>
          </div>
          <div className="inp-row">
            <div className="form-group" style={{ flex: 1 }}><label className="form-label">Cultivo</label><input className="inp" aria-label="Cultivo" value={f.cultivo} onChange={e => setF(x => ({ ...x, cultivo: e.target.value, categorias: [] }))} list="cultivos-salida" /><datalist id="cultivos-salida">{(data.cultivos || []).map(c => <option key={c.id} value={c.nombre} />)}</datalist></div>
            <div className="form-group" style={{ flex: 1 }}><label className="form-label">Fecha</label><input type="date" className="inp" aria-label="Fecha" value={f.fecha} max={today()} onChange={e => setF(x => ({ ...x, fecha: e.target.value }))} /></div>
          </div>
          <div className="inp-row">
            <div className="form-group" style={{ flex: 1 }}><label className="form-label">Cliente</label><input className="inp" aria-label="Cliente" value={f.cliente} onChange={e => setF(x => ({ ...x, cliente: e.target.value }))} /></div>
            <div className="form-group" style={{ flex: 1 }}><label className="form-label">Destino</label><input className="inp" aria-label="Destino" value={f.destino} onChange={e => setF(x => ({ ...x, destino: e.target.value }))} placeholder="Ej. bodega de Aguascalientes" /></div>
          </div>

          <div className="card-title" style={{ marginTop: 12 }}>La báscula</div>
          {f.pesadas.map((q, i) => { const nt = netoDePesada(q); return <div key={i} className="card" style={{ background: "var(--card2)", padding: 10 }}>
            <div className="inp-row">
              <div className="form-group" style={{ flex: 1 }}><label className="form-label">Cargado (kg)</label><input type="number" className="inp" aria-label={`Pesada ${i + 1}: cargado`} value={q.bruto} onChange={e => ponPesada(i, "bruto", e.target.value)} /></div>
              <div className="form-group" style={{ flex: 1 }}><label className="form-label">Vacío (kg)</label><input type="number" className="inp" aria-label={`Pesada ${i + 1}: vacío`} value={q.tara} onChange={e => ponPesada(i, "tara", e.target.value)} /></div>
            </div>
            <div className="text-sm" style={{ marginBottom: 6 }}>{q.bruto && q.tara ? (nt === null ? <span style={{ color: "var(--red)" }}>Cargado tiene que pesar más que vacío.</span> : <>Neto: <b>{fmtN(nt)} kg</b></>) : <span className="text-muted">Neto = cargado − vacío</span>}</div>
            <div className="inp-row" style={{ alignItems: "center" }}>
              <label className="btn btn-outline btn-sm" style={{ flex: "0 0 auto" }}><Ic e="📷" /> {q.ticket ? "Cambiar foto" : "Foto del ticket"}<input type="file" accept="image/*" capture="environment" aria-label={`Pesada ${i + 1}: foto del ticket`} style={{ display: "none" }} onChange={async e => { const fl = e.target.files?.[0]; if (fl) ponPesada(i, "ticket", await leerFoto(fl)); }} /></label>
              <label className="text-sm" style={{ display: "flex", gap: 6, alignItems: "center" }}><input type="checkbox" checked={q.aMano} onChange={e => ponPesada(i, "aMano", e.target.checked)} /> Es un papel a mano</label>
            </div>
            {q.ticket && <Foto src={q.ticket} alt="Ticket" style={{ width: 80, height: 80, objectFit: "cover", borderRadius: 8, marginTop: 6 }} />}
          </div>; })}
          <button className="btn btn-outline btn-sm" onClick={() => setF(x => ({ ...x, pesadas: [...x.pesadas, { ...PESADA0 }] }))}>+ Otra pesada (otro camión o vuelta)</button>
          <div className="form-group" style={{ marginTop: 10 }}><label className="form-label">¿Quién verificó la pesada?</label>
            <select className="inp" aria-label="Quién verificó la pesada" value={f.verificoId} onChange={e => setF(x => ({ ...x, verificoId: e.target.value }))}>
              <option value="">No se dijo</option>{gente.map(g => <option key={g.id} value={g.id}>{g.nombre}</option>)}
            </select>
          </div>

          {f.cultivo && <>
            <div className="card-title" style={{ marginTop: 12 }}>¿Cuánto de cada categoría?</div>
            <div className="text-xs text-muted" style={{ marginBottom: 6 }}>Las de {f.cultivo}{cultivoReg?.categorias?.length ? "" : " (las de siempre; se pueden cambiar en el cultivo)"}. El precio por kilo, si ya se sabe; si no, se pone después.</div>
            {cats.map(c => { const v = f.categorias.find(x => x.categoria === c) || {}; return <div key={c} className="inp-row" style={{ alignItems: "center" }}>
              <span className="text-sm" style={{ flex: "1 1 40%" }}>{c}</span>
              <input type="number" className="inp" style={{ flex: 1 }} placeholder="kg" aria-label={`${c}: kilos`} value={v.kg || ""} onChange={e => ponCat(c, "kg", e.target.value)} />
              <input type="number" className="inp" style={{ flex: 1 }} placeholder="$/kg" aria-label={`${c}: precio por kilo`} value={v.precioKg || ""} onChange={e => ponCat(c, "precioKg", e.target.value)} />
            </div>; })}
            <div className="text-sm" style={{ marginTop: 4 }}>{neto > 0 ? (Math.abs(neto - clasificado) < 0.5 ? <>Clasificado: <b>{fmtN(clasificado)} kg</b>, igual que la báscula.</> : <>Báscula <b>{fmtN(neto)} kg</b> · clasificado {fmtN(clasificado)} kg · {neto > clasificado ? `sin clasificar ${fmtN(neto - clasificado)} kg` : <span style={{ color: "var(--gold)" }}>clasificaste {fmtN(clasificado - neto)} kg de más</span>}</>) : null}</div>
            <div className="inp-row" style={{ marginTop: 8 }}>
              <div className="form-group" style={{ flex: 1 }}><label className="form-label">Lo pactado (si hubo)</label><select className="inp" aria-label="Categoría pactada" value={f.pactado.categoria} onChange={e => setF(x => ({ ...x, pactado: { ...x.pactado, categoria: e.target.value } }))}><option value="">Nada pactado</option>{cats.map(c => <option key={c}>{c}</option>)}</select></div>
              {f.pactado.categoria && <div className="form-group" style={{ flex: 1 }}><label className="form-label">Precio pactado $/kg</label><input type="number" className="inp" aria-label="Precio pactado" value={f.pactado.precioKg} onChange={e => setF(x => ({ ...x, pactado: { ...x.pactado, precioKg: e.target.value } }))} /></div>}
            </div>
          </>}
          {f.cliente && <label className="text-sm" style={{ display: "flex", gap: 6, alignItems: "center", minHeight: 40 }}><input type="checkbox" checked={f.contraAdelanto} onChange={e => setF(x => ({ ...x, contraAdelanto: e.target.checked }))} /> El cliente ya había adelantado este dinero (no queda por cobrar)</label>}
          <div className="form-group"><label className="form-label">Nota (opcional)</label><input className="inp" aria-label="Nota" value={f.nota} onChange={e => setF(x => ({ ...x, nota: e.target.value }))} /></div>
          {rv.ok && rv.avisos.length > 0 && <div className="text-xs" style={{ color: "var(--gold)", marginBottom: 6 }}>{rv.avisos.join(" ")} Se puede guardar así.</div>}
          {dice && <div className="text-sm" role="alert" style={{ color: "var(--red)", marginBottom: 6 }}>{dice}</div>}
          <button className="btn btn-accent" onClick={guardar}>Guardar salida</button>
        </div>}

        {tab === "hoja" && esAdmin && <div className="card" aria-label="Envíos de un Excel">
          <div className="card-title">Los envíos de una cosecha, de un Excel</div>
          <div className="text-xs text-muted" style={{ marginBottom: 8 }}>Una hoja por cliente con Parcela, Fecha, Tipo, Bultos, Peso y Precio. Cada envío entra como una salida con el peso ya neto (sin ticket de báscula). Con precio cuentan como venta; no crea cobros.</div>
          <input type="file" accept=".xlsx,.xls" aria-label="Escoger el Excel de envíos" onChange={e => { const fl = e.target.files?.[0]; e.target.value = ""; if (fl) abrirHoja(fl); }} />
          {dice && !hoja && <div className="text-sm" role="alert" style={{ color: "var(--red)", marginTop: 8 }}>{dice}</div>}
          {hoja && (() => { const r = resumenDeEnvios(hoja.envios); return <div style={{ marginTop: 10 }}>
            <div className="text-sm"><b>{hoja.titulo || "Envíos"}</b>: {r.envios} envío(s), {fmtN(r.kg)} kg{r.importe ? `, ${fmt(r.importe)}` : ""}{r.sinPrecioKg ? ` · ${fmtN(r.sinPrecioKg)} kg sin precio` : ""}.</div>
            <div className="form-group" style={{ marginTop: 8 }}><label className="form-label">¿De qué cultivo son?</label>
              <select className="inp" aria-label="Cultivo de los envíos" value={cultivoHoja} onChange={e => setCultivoHoja(e.target.value)}><option value="">Escoger…</option>{(data.cultivos || []).map(c => <option key={c.id || c.nombre}>{c.nombre}</option>)}</select></div>
            <div className="card-title" style={{ marginTop: 8 }}>¿Qué parcela es cada una?</div>
            {hoja.parcelasEscritas.map(n => { const k = llaveP(n), h = hoja.hectareas.find(x => llaveP(x.parcela) === k), pa = parcela(parcelaDe[k]); return <div key={k} style={{ padding: "6px 0", borderTop: "1px solid var(--border)" }}>
              <div className="inp-row" style={{ alignItems: "center" }}><span className="text-sm" style={{ flex: "1 1 35%" }}><b>{n}</b></span>
                <select className="inp" style={{ flex: "1 1 60%" }} aria-label={`Parcela de ${n}`} value={parcelaDe[k] || ""} onChange={e => setParcelaDe(x => ({ ...x, [k]: e.target.value }))}><option value="">Falta decir cuál…</option>{enUso(data.parcelas).map(x => <option key={x.id} value={x.id}>{rotuloDeParcela(x, data.ranchos)}</option>)}</select></div>
              {h && pa && <label className="text-xs" style={{ display: "flex", gap: 6, alignItems: "center", marginTop: 4 }}><input type="checkbox" aria-label={`Poner ${h.ha} hectáreas a ${n}`} checked={!!haSi[k]} onChange={e => setHaSi(x => ({ ...x, [k]: e.target.checked }))} />La hoja dice {h.ha} ha{parseFloat(pa.hectareas) > 0 ? ` (la app tiene ${pa.hectareas})` : " (la app no tiene hectáreas)"}: ponerlas</label>}
            </div>; })}
            {hoja.pagos.length > 0 && <div style={{ marginTop: 8 }}>
              <div className="card-title">Lo que el cliente ha dado (no se registra aquí)</div>
              {[...new Set(hoja.pagos.map(q => q.cliente))].map(c => { const suyos = hoja.pagos.filter(q => q.cliente === c), dado = suyos.reduce((a, q) => a + q.monto, 0), enviado = resumenDeEnvios(hoja.envios.filter(x => x.cliente === c)).importe; return <div key={c}>
                <div className="text-sm">{c}: ha dado <b>{fmt(dado)}</b> ({suyos.map(q => `${q.concepto} ${fmt(q.monto)}`).join(" · ")}) y se le ha enviado {fmt(enviado)}.</div>
                <label className="text-xs" style={{ display: "flex", gap: 6, alignItems: "center", marginTop: 4 }}><input type="checkbox" aria-label={`Envíos de ${c} contra lo adelantado`} checked={!!contraAdelanto[c]} onChange={e => setContraAdelanto(x => ({ ...x, [c]: e.target.checked }))} />Sus envíos son contra lo que ya había adelantado (se anota en cada salida)</label>
              </div>; })}
              <div className="text-xs text-muted" style={{ marginTop: 4 }}>Es dinero: los préstamos y adeudos se llevan en sus pantallas. Aquí sólo se enseña.</div>
            </div>}
            {propuestaHoja.yaEstan.length > 0 && <div className="text-xs text-muted" style={{ marginTop: 6 }}>{propuestaHoja.yaEstan.length} envío(s) ya estaban: no se repiten.</div>}
            {propuestaHoja.sinParcela.length > 0 && <div className="text-xs" style={{ color: "var(--gold)", marginTop: 6 }}>{propuestaHoja.sinParcela.length} envío(s) se quedan fuera hasta decir su parcela.</div>}
            {hoja.descartadas.length > 0 && <div className="text-xs" style={{ color: "var(--gold)", marginTop: 6 }}>{hoja.descartadas.length} renglón(es) no se pudieron leer y no entran.</div>}
            {dice && <div className="text-sm" role="alert" style={{ color: "var(--red)", marginTop: 6 }}>{dice}</div>}
            <button className="btn btn-accent" style={{ marginTop: 10 }} disabled={!propuestaHoja.listas.length} onClick={meterHoja}>Meter {propuestaHoja.listas.length} envío(s)</button>
          </div>; })()}
        </div>}

        {tab === "lista" && <>
          {salidas.length === 0 && <div className="text-sm text-muted" style={{ textAlign: "center", padding: "24px 0" }}>Todavía no hay salidas por báscula.</div>}
          {salidas.map(s => <div key={s.id} className="card" aria-label={`Salida ${s.fecha} ${s.cultivo}`}>
            <div className="flex-b"><b>{s.cultivo} · {parcela(s.parcelaId)?.nombre || "parcela"}</b><span className="text-sm">{s.fecha}</span></div>
            <div className="text-sm">{s.sinBascula ? "Peso dicho (sin báscula)" : "Báscula"}: <b>{s.neto === null ? "no cuadra" : `${fmtN(s.neto)} kg`}</b>{s.cliente ? ` · ${s.cliente}` : ""}{s.importe !== null ? ` · ${fmt(s.importe)}` : ""}</div>
            <div className="text-xs text-muted">{s.categorias.map(c => `${c.categoria} ${fmtN(c.kg)} kg${c.precioKg ? ` a ${fmt(c.precioKg)}` : ""}`).join(" · ") || "Sin clasificar"}{s.sinClasificar > 0 ? ` · sin clasificar ${fmtN(s.sinClasificar)} kg` : ""}</div>
            {s.nota && <div className="text-xs text-muted">{s.nota}</div>}
            <div className="text-xs text-muted">{s.sinBascula ? "pesado por bultos" : `${s.tickets}/${s.pesadas} ticket(s) con foto`} · {s.verifico ? `verificó ${s.verifico.nombre}` : "no se dijo quién verificó"}</div>
            {s.pactado && <div className="text-xs" style={{ color: s.pactado.otrasKg > 0 ? "var(--gold)" : undefined }}>Pactado: {s.pactado.categoria}{s.pactado.precioKg ? ` a ${fmt(s.pactado.precioKg)}/kg` : ""} · entregado de eso {fmtN(s.pactado.entregadoKg)} kg{s.pactado.otrasKg > 0 ? ` · de otra categoría ${fmtN(s.pactado.otrasKg)} kg` : ""}</div>}
            {(() => { const x = cuentaDe.get(s.id); if (!x || x.venta == null) return null; return <div className="text-xs" style={{ marginTop: 2, color: x.falta > 0 ? "var(--gold)" : "var(--muted)" }}>
              {x.contraAdelanto ? "Es venta; no trajo dinero: el cliente ya lo había adelantado." : x.falta > 0 ? `${x.cobrado > 0 ? `Cobrado ${fmt(x.cobrado)} · ` : ""}falta cobrar ${fmt(x.falta)}` : `Cobrado ${fmt(x.cobrado)}.`}</div>; })()}
            {puedeCobrar && (cuentaDe.get(s.id)?.falta || 0) > 0 && cobroDe !== s.id && <button className="btn btn-outline btn-sm" style={{ marginTop: 6, marginRight: 6 }} onClick={() => abrirCobro(s)}>Registrar el cobro</button>}
            {cobroDe === s.id && <div className="card" style={{ background: "var(--card2)", padding: 10, marginTop: 6 }} aria-label="Cobro de la salida">
              <div className="inp-row">
                <div className="form-group" style={{ flex: 1 }}><label className="form-label">¿Cuánto pagaron?</label><input type="number" className="inp" aria-label="Cuánto pagaron" value={cobro.monto} onChange={e => setCobro(c => ({ ...c, monto: e.target.value }))} /></div>
                <div className="form-group" style={{ flex: 1 }}><label className="form-label">Fecha</label><input type="date" className="inp" aria-label="Fecha del cobro" max={today()} value={cobro.fecha} onChange={e => setCobro(c => ({ ...c, fecha: e.target.value }))} /></div>
              </div>
              <div className="form-group"><label className="form-label">¿Cómo pagaron?</label><select className="inp" aria-label="Cómo pagaron" value={cobro.metodo} onChange={e => setCobro(c => ({ ...c, metodo: e.target.value }))}><option value="transferencia">Transferencia</option><option value="efectivo">Efectivo</option><option value="cheque">Cheque</option></select></div>
              <label className="text-sm" style={{ display: "flex", gap: 6, alignItems: "center", minHeight: 40 }}><input type="checkbox" checked={cobro.liquida} onChange={e => setCobro(c => ({ ...c, liquida: e.target.checked }))} /> Con esto queda liquidada (aunque no sea el importe exacto)</label>
              {dice && <div className="text-sm" role="alert" style={{ color: "var(--red)", marginBottom: 6 }}>{dice}</div>}
              <div className="gap-row"><button className="btn btn-accent btn-sm" onClick={() => guardarCobro(s)}>Guardar el cobro</button><button className="btn btn-outline btn-sm" onClick={() => setCobroDe(null)}>Cancelar</button></div>
            </div>}
            {puedeCapturar && s.sinPrecioKg > 0 && precioDe !== s.id && <button className="btn btn-outline btn-sm" style={{ marginTop: 6 }} onClick={() => { setPrecioDe(s.id); setPrecios({}); }}>Poner precio</button>}
            {precioDe === s.id && <div style={{ marginTop: 6 }}>{s.categorias.filter(c => !c.precioKg).map(c => <div key={c.categoria} className="inp-row" style={{ alignItems: "center" }}><span className="text-sm" style={{ flex: 1 }}>{c.categoria}</span><input type="number" className="inp" style={{ flex: 1 }} placeholder="$/kg" aria-label={`Precio de ${c.categoria}`} value={precios[c.categoria] || ""} onChange={e => setPrecios(x => ({ ...x, [c.categoria]: e.target.value }))} /></div>)}<button className="btn btn-accent btn-sm" onClick={() => ponerPrecios(s)}>Guardar precios</button></div>}
            {puedeCapturar && <button className="btn-ghost btn-sm" style={{ marginTop: 4, color: "var(--red)" }} onClick={() => cancelar(s)}>Cancelar salida</button>}
          </div>)}
        </>}

        {tab === "numeros" && <div className="card" aria-label="Por categoría">
          {cultivosConSalida.length > 1 && <select className="inp" aria-label="Cultivo a ver" value={cultivoVer || cultivosConSalida[0]} onChange={e => setCultivoVer(e.target.value)} style={{ marginBottom: 8 }}>{cultivosConSalida.map(c => <option key={c}>{c}</option>)}</select>}
          {!est.salidas ? <div className="text-sm text-muted">Todavía no hay salidas por báscula.</div> : <>
            <div className="card-title">{cultivoVer || cultivosConSalida[0]}: {fmtN(est.totalKg)} kg en {est.salidas} salida(s)</div>
            {est.filas.map(r => <div key={r.categoria} className="flex-b" style={{ padding: "6px 0", borderTop: "1px solid var(--border)" }}>
              <span className="text-sm"><b>{r.categoria}</b><div className="text-xs text-muted">{fmtN(r.kg)} kg · {r.pct} %</div></span>
              <span className="text-sm" style={{ textAlign: "right" }}>{r.precioPromedio !== null ? <>promedio <b>{fmt(r.precioPromedio)}/kg</b></> : "sin precio"}{r.kgSinPrecio > 0 && r.precioPromedio !== null ? <div className="text-xs text-muted">{fmtN(r.kgSinPrecio)} kg sin precio</div> : null}</span>
            </div>)}
            {est.sinClasificarKg > 0 && <div className="text-xs text-muted" style={{ marginTop: 6 }}>Sin clasificar: {fmtN(est.sinClasificarKg)} kg (salieron por la báscula pero nadie dijo de qué categoría).</div>}
            <div className="text-xs text-muted" style={{ marginTop: 6 }}>El promedio es por kilo y sólo con lo que tiene precio; lo que no lo tiene no cuenta como cero.</div>
          </>}
        </div>}
      </div>
    </div>
  );
}
export default SalidasBascula;

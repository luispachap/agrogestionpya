// La pantalla «Estibas» y lo que sólo ella usa. Salió de App.jsx TAL CUAL (etapa 3 de docs/PARTIR-APP.md): se baja hasta
// que se abre (src/perezosa.jsx). Lo que comparte con otras pantallas lo trae de ../piezas.jsx.
import { avisar, preguntar, pedirTexto } from "../avisar.js";
import { useState } from "react";
import { Ic } from "../icons.jsx";
import { fmtN, totalCosecha, cerrarTarima, fechaDicha } from "../calculos";
import { LOGO_AGRO, labelCalibre, FASES_ESTIBA, crearEstiba, rastrearOrigen, DibujoQR, LectorQR } from "../piezas.jsx";
import { textoDeEstiba, leerEstiba, origenDe } from "../trazabilidad.js";

/* ════════════ PANTALLA: ESTIBAS Y TRAZABILIDAD ════════════ */
/* Maneja el flujo barbecho → limpio → re-limpia con CONSUMO PARCIAL:
   una estiba nueva toma cajas de una o varias estibas origen (total o parcial),
   y el saldo de cada origen baja. Cuando una estiba llega a saldo 0, se consume.
   La trazabilidad sigue la genealogía hasta la parcela. */
function Estibas({ data, add, upd, session, onClose }) {
  const cultivos = [...new Set((data.cultivos || []).map(c => c.nombre))].filter(Boolean);
  const [fase, setFase] = useState("barbecho");
  const [crear, setCrear] = useState(false);
  const F0 = { cajas: "", cultivo: cultivos[0] || "Ajo", siembraId: "", nota: "" };
  const [form, setForm] = useState(F0);
  // Consumos: { [estibaId]: cajasTomadas }  (cuántas cajas se toman de cada origen)
  const [consumos, setConsumos] = useState({});
  const [verEtiqueta, setVerEtiqueta] = useState(null);
  const [rastreo, setRastreo] = useState(null);
  // Escanear la etiqueta (src/trazabilidad.js): el QR lleva el código; también se puede escribir.
  const [escaneando, setEscaneando] = useState(false), [codigoEscrito, setCodigoEscrito] = useState(""), [diceQR, setDiceQR] = useState("");
  const abrirCodigo = (texto) => { const r = leerEstiba(texto, data.estibas || []); if (r.ok) { setRastreo(r.estiba); setEscaneando(false); setDiceQR(""); setCodigoEscrito(""); } else setDiceQR(r.dice); };
  // Alta MASIVA: dar de alta muchas estibas iguales de una parcela de un golpe.
  // Para barbecho/limpio cuando ya están físicamente apiladas en bodega.
  const [masivo, setMasivo] = useState(false);
  const M0 = { cultivo: cultivos[0] || "Ajo", siembraId: "", origenTipo: "parcela", barbechoId: "", numEstibas: "", cajasCadaUna: "", excepciones: [] };
  const [masForm, setMasForm] = useState(M0);
  const [creadasMasivo, setCreadasMasivo] = useState(null); // resumen tras crear (para imprimir)

  const estibas = (data.estibas || []);
  const saldoDe = (e) => (e.saldo != null ? e.saldo : e.cajas);
  const activas = estibas.filter(e => e.estado === "activa" && saldoDe(e) > 0);
  const nombreParcela = (pid) => (data.parcelas || []).find(p => p.id === pid)?.nombre || pid;

  // De qué fase se alimenta cada fase: limpio←barbecho, relimpia←limpio
  const faseOrigen = { limpia: "barbecho", relimpia: "limpia" }[fase];
  const origenesPosibles = faseOrigen ? activas.filter(e => e.fase === faseOrigen && e.cultivo === form.cultivo) : [];

  const setConsumo = (id, val) => setConsumos(c => ({ ...c, [id]: val }));
  const toggleConsumoTotal = (e) => {
    // marca/desmarca tomar TODO el saldo de esa estiba
    setConsumos(c => {
      if (c[e.id] != null) { const { [e.id]: _, ...rest } = c; return rest; }
      return { ...c, [e.id]: String(saldoDe(e)) };
    });
  };

  // Total de cajas que se están tomando de los orígenes
  const totalConsumido = Object.values(consumos).reduce((s, v) => s + (parseFloat(v) || 0), 0);

  // Crear MUCHAS estibas de un golpe (misma parcela, mismo número de cajas, con
  // excepciones puntuales). Para barbecho/limpio ya apiladas en bodega.
  const crearMasivo = () => {
    const num = parseInt(masForm.numEstibas) || 0;
    const cajasBase = parseFloat(masForm.cajasCadaUna) || 0;
    if (num <= 0) { avisar("¿Cuántas estibas vas a dar de alta?"); return; }
    if (cajasBase <= 0) { avisar("¿Cuántas cajas tiene cada estiba?"); return; }

    // Resolver origen/parcela
    let parcelaId = "", siembraId = "", consumosBarbecho = null, etiquetaOrigen = "";
    if (masForm.origenTipo === "parcela") {
      if (!masForm.siembraId) { avisar("Elige la parcela / siembra de origen"); return; }
      const sb = (data.siembras || []).find(s => s.id === masForm.siembraId);
      if (sb) { parcelaId = sb.parcelaId; siembraId = sb.id; etiquetaOrigen = nombreParcela(sb.parcelaId); }
    } else {
      // Limpio que hereda de UNA estiba de barbecho ya registrada
      if (!masForm.barbechoId) { avisar("Elige la estiba de barbecho de origen"); return; }
      consumosBarbecho = masForm.barbechoId;
      const bb = estibas.find(e => e.id === masForm.barbechoId);
      etiquetaOrigen = bb ? bb.codigo : "";
    }

    // Cajas por estiba: base, con excepciones {indice: cajas}
    const cajasPorEstiba = Array.from({ length: num }, (_, i) => {
      const exc = masForm.excepciones.find(x => x.idx === i);
      return exc && (parseFloat(exc.cajas) || 0) > 0 ? parseFloat(exc.cajas) : cajasBase;
    });

    const creadas = [];
    cajasPorEstiba.forEach(cajas => {
      // Para limpio desde barbecho: el consumo apunta al barbecho (trazabilidad),
      // pero NO descuenta saldo 1:1 (limpio y barbecho difieren), igual que la corrida.
      const consumos = consumosBarbecho ? [{ id: consumosBarbecho, cajas }] : [];
      const nueva = crearEstiba(data, add, upd, {
        fase, cajas, cultivo: masForm.cultivo,
        parcelaId: masForm.origenTipo === "parcela" ? parcelaId : "",
        siembraId: masForm.origenTipo === "parcela" ? siembraId : "",
        consumos, noDescontar: true,
        nota: `Alta masiva${etiquetaOrigen ? " · " + etiquetaOrigen : ""}`,
        registradoPor: { rol: session.role, id: session.id, nombre: session.nombre },
      });
      creadas.push({ codigo: nueva.codigo, cajas, id: nueva.id });
    });

    setCreadasMasivo({ fase, origen: etiquetaOrigen, estibas: creadas, total: creadas.reduce((s, e) => s + e.cajas, 0) });
    setMasForm(M0);
    setMasivo(false);
  };


  const guardar = async () => {
    const nCajas = parseFloat(form.cajas) || 0;
    if (fase === "barbecho") {
      if (!form.siembraId) { avisar("Elige la parcela/siembra de origen"); return; }
      if (nCajas <= 0) { avisar("Captura el número de cajas"); return; }
    } else {
      const consumoArr = Object.entries(consumos).filter(([, v]) => (parseFloat(v) || 0) > 0);
      // Sin origen registrado: se permite (el ajo ya puede estar en limpio sin
      // barbecho capturado), pero con aviso claro de que quedará huérfana.
      if (consumoArr.length === 0) {
        if (nCajas <= 0) { avisar("Captura el número de cajas de la estiba"); return; }
        const seguir = (await preguntar(`Esta estiba se registrará SIN estiba de origen: no tendrá trazabilidad hasta parcela (quedará huérfana). ¿Continuar?`));
        if (!seguir) return;
      }
      // Validar que no se tomen más cajas de las disponibles
      for (const [id, v] of consumoArr) {
        const e = estibas.find(x => x.id === id);
        if (e && (parseFloat(v) || 0) > saldoDe(e)) {
          avisar(`No puedes tomar ${v} cajas de ${e.codigo}: solo tiene ${saldoDe(e)} disponibles.`); return;
        }
      }
    }
    const sb = (data.siembras || []).find(s => s.id === form.siembraId);
    const consumoArr = Object.entries(consumos)
      .filter(([, v]) => (parseFloat(v) || 0) > 0)
      .map(([id, v]) => ({ id, cajas: parseFloat(v) || 0 }));
    // Si es fase de origen (no barbecho) y no se capturó "cajas" de la nueva, usar el total consumido
    const cajasNueva = fase === "barbecho" ? nCajas : (nCajas > 0 ? nCajas : totalConsumido);
    // Herencia PARCIAL: tomó cajas de estibas con origen pero se completó con
    // cajas sin origen registrado — se avisa y queda anotado en la estiba.
    const totConsumido = consumoArr.reduce((sm, c) => sm + c.cajas, 0);
    const sinOrigen = fase === "barbecho" ? 0 : Math.max(0, cajasNueva - totConsumido);
    if (sinOrigen > 0 && totConsumido > 0) {
      const seguir = (await preguntar(`De las ${fmtN(cajasNueva)} cajas, ${fmtN(totConsumido)} vienen de estibas con origen y ${fmtN(sinOrigen)} NO tienen origen registrado. La etiqueta y el rastreo lo indicarán. ¿Continuar?`));
      if (!seguir) return;
    }
    const nueva = crearEstiba(data, add, upd, {
      fase, cajas: cajasNueva, cultivo: form.cultivo,
      parcelaId: sb ? sb.parcelaId : "", siembraId: form.siembraId,
      consumos: consumoArr, nota: form.nota, cajasSinOrigen: sinOrigen,
      registradoPor: { rol: session.role, id: session.id, nombre: session.nombre },
    });
    setForm(F0); setConsumos({}); setCrear(false);
    setVerEtiqueta(nueva);
  };

  // --- Resumen tras alta masiva: imprime todas las etiquetas de un golpe ---
  if (creadasMasivo) {
    return (
      <div>
        <div className="top-bar"><button className="btn-ghost" onClick={() => setCreadasMasivo(null)}>‹</button><h2>Estibas creadas</h2></div>
        <div className="section-pad">
          <div className="card" style={{ background: "rgba(228,178,63,.08)", border: "1px solid rgba(228,178,63,.3)" }}>
            <div className="text-sm font-bold" style={{ color: "var(--safe)" }}>✓ {creadasMasivo.estibas.length} estibas de {(FASES_ESTIBA[creadasMasivo.fase] || {}).nombre.toLowerCase()} dadas de alta</div>
            <div className="text-xs text-muted" style={{ marginTop: 2 }}>{creadasMasivo.origen ? `Origen: ${creadasMasivo.origen} · ` : ""}total {fmtN(creadasMasivo.total)} cajas</div>
          </div>
          <button className="btn btn-accent" style={{ width: "100%", marginBottom: 12 }} onClick={() => window.print()}><Ic e="🖨️" /> Imprimir todas las etiquetas</button>
          <div className="printable">
            {creadasMasivo.estibas.map(e => (
              <div key={e.id} className="card" style={{ background: "#fff", color: "#1a1a1a", textAlign: "center", border: "2px solid #1f3a1e", pageBreakInside: "avoid", marginBottom: 10 }}>
                <img src={LOGO_AGRO} alt="Agroselectos" style={{ width: 36, height: 36, objectFit: "contain", margin: "0 auto 2px" }} />
                <div style={{ fontSize: 12, color: "#666", letterSpacing: 1 }}>AGROSELECTOS P&A</div>
                <div style={{ fontSize: 11, color: "#888" }}>{(FASES_ESTIBA[creadasMasivo.fase] || {}).nombre}{creadasMasivo.origen ? ` · ${creadasMasivo.origen}` : ""}</div>
                <div style={{ fontSize: 26, fontWeight: 800, letterSpacing: 2, color: "#1f3a1e", fontFamily: "monospace", margin: "8px 0" }}>{e.codigo}</div>
                <div style={{ display: "flex", justifyContent: "center" }}><DibujoQR texto={textoDeEstiba(e)} lado={100} /></div>
                <div style={{ fontSize: 14 }}><b>{fmtN(e.cajas)} cajas</b></div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // --- Vista etiqueta ---
  if (verEtiqueta) {
    const e = verEtiqueta;
    const parcelas = rastrearOrigen(data, e.id).map(nombreParcela);
    return (
      <div>
        <div className="top-bar"><button className="btn-ghost" onClick={() => setVerEtiqueta(null)}>‹</button><h2>Etiqueta de estiba</h2></div>
        <div className="section-pad">
          <div className="card printable" style={{ background: "#fff", color: "#1a1a1a", textAlign: "center", border: "3px solid #1f3a1e" }}>
            <img src={LOGO_AGRO} alt="Agroselectos" style={{ width: 44, height: 44, objectFit: "contain", margin: "0 auto 4px" }} />
            <div style={{ fontSize: 13, color: "#666", letterSpacing: 1 }}>AGROSELECTOS P&A</div>
            <div style={{ fontSize: 12, color: "#888", marginBottom: 8 }}>{(FASES_ESTIBA[e.fase] || {}).nombre}</div>
            <div style={{ fontSize: 32, fontWeight: 800, letterSpacing: 2, color: "#1f3a1e", fontFamily: "monospace", margin: "10px 0" }}>{e.codigo}</div>
            <div style={{ display: "flex", justifyContent: "center" }} aria-label="QR de la estiba"><DibujoQR texto={textoDeEstiba(e)} lado={120} /></div>
            <div style={{ fontSize: 15, margin: "10px 0" }}><b>{fmtN(e.cajas)} cajas</b> · {e.cultivo}</div>
            <div style={{ fontSize: 12, color: "#666" }}>Fecha: {fechaDicha(e.fecha)}</div>
            {parcelas.length > 0 && <div style={{ fontSize: 12, color: "#666", marginTop: 6 }}>Origen: {parcelas.join(", ")}{(e.cajasSinOrigen || 0) > 0 ? `· ${fmtN(e.cajasSinOrigen)} cajas sin origen registrado` : ""}</div>}
            {parcelas.length === 0 && <div style={{ fontSize: 12, color: "#996b00", marginTop: 6 }}><Ic e="⚠️" /> Sin trazabilidad de origen</div>}
          </div>
          <div className="gap-row mt-2">
            <button className="btn btn-outline" onClick={() => window.print()}><Ic e="🖨️" /> Imprimir etiqueta</button>
            <button className="btn btn-accent" onClick={() => setVerEtiqueta(null)}>Listo</button>
          </div>
        </div>
      </div>
    );
  }

  // --- Vista rastreo ---
  if (rastreo) {
    const parcelas = rastrearOrigen(data, rastreo.id).map(nombreParcela);
    const cadena = [];
    const construir = (id, nivel) => {
      const e = estibas.find(x => x.id === id);
      if (!e) return;
      cadena.push({ e, nivel });
      (e.padres || []).forEach(pid => construir(pid, nivel + 1));
    };
    construir(rastreo.id, 0);
    return (
      <div>
        <div className="top-bar"><button className="btn-ghost" onClick={() => setRastreo(null)}>‹</button><h2>Trazabilidad</h2></div>
        <div className="section-pad">
          <div className="card" style={{ background: "rgba(228,178,63,.08)", border: "1px solid rgba(228,178,63,.25)" }}>
            <div className="text-sm font-bold" style={{ fontFamily: "monospace" }}>{rastreo.codigo}</div>
            <div className="text-sm text-muted mt-1">Parcelas de origen: <b>{parcelas.length > 0 ? parcelas.join(", ") : "—"}</b></div>
          </div>
          {(() => {
            const fechas = cadena.map(x => x.e.fecha).filter(Boolean).sort();
            const og = origenDe({ parcelasIds: rastrearOrigen(data, rastreo.id), fechaMasVieja: fechas[0], parcelas: data.parcelas, siembras: data.siembras, aplicaciones: data.aplicaciones });
            if (!og.length) return null;
            return <div className="card" aria-label="De dónde viene">
              <div className="card-title">De dónde viene</div>
              {og.map(o => <div key={o.parcelaId} style={{ padding: "6px 0", borderTop: "1px solid var(--border)" }}>
                <div className="text-sm"><b>{o.parcela}</b>{o.ciclo ? ` · ${o.ciclo.cultivo}${o.ciclo.variedad ? ` ${o.ciclo.variedad}` : ""}${o.ciclo.siembra ? `, sembrado el ${fechaDicha(o.ciclo.siembra)}` : ""}${o.ciclo.cosecha ? `, cosechado el ${fechaDicha(o.ciclo.cosecha)}` : ""}` : " · sin ciclo registrado"}</div>
                {o.aplicaciones.length === 0 ? <div className="text-xs text-muted">No hay aplicaciones registradas en ese ciclo.</div>
                  : o.aplicaciones.map((a, i) => <div key={i} className="text-xs text-muted">{fechaDicha(a.fecha)} · {a.tipo}{a.productos.length ? `: ${a.productos.join(", ")}` : ""}{a.aplicaron.length ? ` (aplicó ${a.aplicaron.join(", ")})` : ""}</div>)}
              </div>)}
            </div>;
          })()}
          <div className="card">
            <div className="card-title">Cadena de origen (genealogía)</div>
            {cadena.map(({ e, nivel }, i) => (
              <div key={e.id + i} className="list-item" style={{ paddingLeft: 12 + nivel * 18 }}>
                <div className="li-icon"><Ic e={nivel === 0 ? "📦" : "↳"} /></div>
                <div className="li-body">
                  <div className="li-title" style={{ fontFamily: "monospace" }}>{e.codigo}</div>
                  <div className="li-sub">{(FASES_ESTIBA[e.fase] || {}).nombre} · {fmtN(e.cajas)} cajas{e.parcelaId ? ` · ${nombreParcela(e.parcelaId)}` : ""}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="top-bar"><button className="btn-ghost" onClick={onClose}>‹</button><h2>Estibas y trazabilidad</h2></div>
      <div className="section-pad">
        <div className="text-xs text-muted mb-3" style={{ paddingLeft: 4 }}>
          Cada estiba recibe un código para etiquetarla. Al avanzar de fase, las estibas nuevas toman cajas de las anteriores (total o parcial) y conservan su origen — así rastreas cualquier ajo hasta su parcela.
        </div>

        <div className="card" aria-label="Buscar una estiba por su etiqueta">
          {escaneando ? <LectorQR pausado={false} onLeer={abrirCodigo} /> : null}
          <div className="inp-row" style={{ alignItems: "center", flexWrap: "wrap", marginTop: escaneando ? 8 : 0 }}>
            <button className="btn btn-outline btn-sm" style={{ flex: "0 0 auto" }} onClick={() => { setEscaneando(v => !v); setDiceQR(""); }}><Ic e="📷" /> {escaneando ? "Cerrar cámara" : "Escanear etiqueta"}</button>
            <input className="inp" style={{ flex: "1 1 150px" }} placeholder="o escribe el código (AS-C-012)" aria-label="Código de la estiba" value={codigoEscrito} onChange={e => setCodigoEscrito(e.target.value)} onKeyDown={e => { if (e.key === "Enter") abrirCodigo(codigoEscrito); }} />
            <button className="btn btn-accent btn-sm" style={{ flex: "0 0 auto" }} onClick={() => abrirCodigo(codigoEscrito)}>Ver origen</button>
          </div>
          {diceQR && <div className="text-xs" role="alert" style={{ color: "var(--gold)", marginTop: 4 }}>{diceQR}</div>}
        </div>

        <div className="tabs-pill" style={{ marginBottom: 12 }}>
          <button className={`tab-pill${fase === "barbecho" ? " active" : ""}`} onClick={() => { setFase("barbecho"); setForm(F0); setConsumos({}); }}>Barbecho</button>
          <button className={`tab-pill${fase === "limpia" ? " active" : ""}`} onClick={() => { setFase("limpia"); setForm(F0); setConsumos({}); }}>Limpio</button>
          <button className={`tab-pill${fase === "relimpia" ? " active" : ""}`} onClick={() => { setFase("relimpia"); setForm(F0); setConsumos({}); }}>Re-limpia</button>
          <button className={`tab-pill${fase === "calibre" ? " active" : ""}`} onClick={() => { setFase("calibre"); setForm(F0); setConsumos({}); setCrear(false); }}>Calibre</button>
        </div>

        {fase === "calibre" ? (
          <div className="text-xs text-muted mb-3" style={{ paddingLeft: 4 }}>
            Las estibas de calibre nacen en la <b>Corrida de ajo</b><Ic e="🏭" /> al cerrar cada calibre. Aquí puedes ver sus etiquetas y rastrearlas.
          </div>
        ) : (
          <>
            <button className="btn btn-accent" style={{ width: "100%", marginBottom: 8 }} onClick={() => { setCrear(v => !v); setForm(F0); setConsumos({}); setMasivo(false); }}>
              {crear ? "✕ Cancelar" : `+ Nueva estiba de ${(FASES_ESTIBA[fase] || {}).nombre.toLowerCase()}`}
            </button>
            <button className="btn btn-outline" style={{ width: "100%", marginBottom: 14 }} onClick={() => { setMasivo(v => !v); setMasForm(M0); setCrear(false); }}>
              {masivo ? "✕ Cancelar" : `Alta masiva (varias estibas de una parcela)`}
            </button>
          </>
        )}

        {masivo && (
          <div className="card">
            <div className="card-title">Alta masiva · {(FASES_ESTIBA[fase] || {}).nombre}</div>
            <div className="text-xs text-muted mb-3">Da de alta muchas estibas iguales de una parcela de un solo golpe. Útil cuando ya están apiladas en bodega.</div>
            <div className="form-group"><label className="form-label">Cultivo</label>
              <select className="inp" value={masForm.cultivo} onChange={e => setMasForm(f => ({ ...f, cultivo: e.target.value }))}>
                {cultivos.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            {fase === "limpia" && (
              <div className="form-group"><label className="form-label">¿De dónde viene el origen?</label>
                <select className="inp" value={masForm.origenTipo} onChange={e => setMasForm(f => ({ ...f, origenTipo: e.target.value }))}>
                  <option value="parcela">Directo de una parcela (sé de cuál es)</option>
                  <option value="barbecho">De una estiba de barbecho ya registrada</option>
                </select>
              </div>
            )}
            {masForm.origenTipo === "parcela" ? (
              <div className="form-group"><label className="form-label"><Ic e="🔗" /> Parcela / siembra de origen</label>
                <select className="inp" value={masForm.siembraId} onChange={e => setMasForm(f => ({ ...f, siembraId: e.target.value }))}>
                  <option value="">Elegir parcela…</option>
                  {(data.siembras || []).filter(s => s.cultivoNombre === masForm.cultivo && s.estado !== "cancelada").map(s => {
                    const p = (data.parcelas || []).find(x => x.id === s.parcelaId);
                    return <option key={s.id} value={s.id}>{p?.nombre || s.parcelaId}{s.variedad ? ` · ${s.variedad}` : ""}</option>;
                  })}
                </select>
              </div>
            ) : (
              <div className="form-group"><label className="form-label"><Ic e="🔗" /> Estiba de barbecho de origen</label>
                <select className="inp" value={masForm.barbechoId} onChange={e => setMasForm(f => ({ ...f, barbechoId: e.target.value }))}>
                  <option value="">Elegir estiba…</option>
                  {activas.filter(e => e.fase === "barbecho" && e.cultivo === masForm.cultivo).map(e => (
                    <option key={e.id} value={e.id}>{e.codigo} · {fmtN(saldoDe(e))} cajas{e.parcelaId ? ` · ${nombreParcela(e.parcelaId)}` : ""}</option>
                  ))}
                </select>
              </div>
            )}
            <div className="inp-row">
              <div className="form-group" style={{ flex: 1 }}><label className="form-label">¿Cuántas estibas?</label>
                <input type="number" className="inp" placeholder="Ej: 15" value={masForm.numEstibas} onChange={e => setMasForm(f => ({ ...f, numEstibas: e.target.value, excepciones: [] }))} />
              </div>
              <div className="form-group" style={{ flex: 1 }}><label className="form-label">Cajas c/u</label>
                <input type="number" className="inp" placeholder="Ej: 30" value={masForm.cajasCadaUna} onChange={e => setMasForm(f => ({ ...f, cajasCadaUna: e.target.value }))} />
              </div>
            </div>
            {/* Excepciones: estibas con número distinto */}
            {(parseInt(masForm.numEstibas) || 0) > 0 && (parseFloat(masForm.cajasCadaUna) || 0) > 0 && (
              <div className="mb-2">
                <div className="text-xs text-muted mb-1">¿Alguna estiba tiene un número distinto? (opcional)</div>
                {masForm.excepciones.map((exc, i) => (
                  <div key={i} className="inp-row" style={{ marginBottom: 4 }}>
                    <div className="form-group" style={{ flex: 1, margin: 0 }}>
                      <select className="inp" value={exc.idx} onChange={e => setMasForm(f => { const ex = [...f.excepciones]; ex[i] = { ...ex[i], idx: parseInt(e.target.value) }; return { ...f, excepciones: ex }; })}>
                        {Array.from({ length: parseInt(masForm.numEstibas) || 0 }, (_, n) => <option key={n} value={n}>Estiba #{n + 1}</option>)}
                      </select>
                    </div>
                    <div className="form-group" style={{ flex: 1, margin: 0 }}>
                      <input type="number" className="inp" placeholder="cajas" value={exc.cajas} onChange={e => setMasForm(f => { const ex = [...f.excepciones]; ex[i] = { ...ex[i], cajas: e.target.value }; return { ...f, excepciones: ex }; })} />
                    </div>
                    <button className="btn-ghost" style={{ color: "var(--red)" }} onClick={() => setMasForm(f => ({ ...f, excepciones: f.excepciones.filter((_, j) => j !== i) }))}>✕</button>
                  </div>
                ))}
                <button className="btn-ghost text-xs" style={{ color: "var(--accent)" }} onClick={() => setMasForm(f => ({ ...f, excepciones: [...f.excepciones, { idx: 0, cajas: "" }] }))}>+ Agregar excepción</button>
              </div>
            )}
            {/* Resumen previo */}
            {(parseInt(masForm.numEstibas) || 0) > 0 && (parseFloat(masForm.cajasCadaUna) || 0) > 0 && (() => {
              const num = parseInt(masForm.numEstibas);
              const base = parseFloat(masForm.cajasCadaUna);
              const total = Array.from({ length: num }, (_, i) => {
                const exc = masForm.excepciones.find(x => x.idx === i);
                return exc && (parseFloat(exc.cajas) || 0) > 0 ? parseFloat(exc.cajas) : base;
              }).reduce((s, v) => s + v, 0);
              return <div className="text-sm" style={{ color: "var(--accent)", marginBottom: 8 }}>Se crearán <b>{num} estibas</b> · total <b>{fmtN(total)} cajas</b></div>;
            })()}
            <button className="btn btn-accent" style={{ width: "100%" }} onClick={crearMasivo}>Dar de alta todas</button>
          </div>
        )}

        {crear && (
          <div className="card">
            <div className="card-title">Nueva estiba · {(FASES_ESTIBA[fase] || {}).nombre}</div>
            <div className="form-group"><label className="form-label">Cultivo</label>
              <select className="inp" value={form.cultivo} onChange={e => { setForm(f => ({ ...f, cultivo: e.target.value })); setConsumos({}); }}>
                {cultivos.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            {fase === "barbecho" ? (
              <>
                <div className="form-group"><label className="form-label"><Ic e="🔗" /> Parcela / siembra de origen</label>
                  <select className="inp" value={form.siembraId} onChange={e => setForm(f => ({ ...f, siembraId: e.target.value }))}>
                    <option value="">Elegir…</option>
                    {(data.siembras || []).filter(s => s.cultivoNombre === form.cultivo && s.estado !== "cancelada").map(s => {
                      const p = (data.parcelas || []).find(x => x.id === s.parcelaId);
                      return <option key={s.id} value={s.id}>{p?.nombre || "Parcela"}{s.variedadNombre ? ` · ${s.variedadNombre}` : ""}</option>;
                    })}
                  </select>
                </div>
                {form.siembraId && (() => {
                  const sb = (data.siembras || []).find(x => x.id === form.siembraId);
                  const cos = sb ? (data.cosechas || []).find(c => c.parcelaId === sb.parcelaId && c.unidad === "cajas") : null;
                  const tot = cos ? totalCosecha(cos) : 0;
                  return tot > 0 ? (
                    <div className="text-xs mb-2" style={{ color: "var(--accent)" }}><Ic e="🌾" /> Cosecha registrada de esta parcela: <b>{fmtN(tot)} cajas</b>
                      <button className="btn-ghost text-xs" style={{ color: "var(--accent)", marginLeft: 6 }} onClick={() => setForm(f => ({ ...f, cajas: String(tot) }))}>usar</button>
                    </div>
                  ) : null;
                })()}
                <div className="form-group"><label className="form-label">Número de cajas</label><input type="number" className="inp" placeholder="0" value={form.cajas} onChange={e => setForm(f => ({ ...f, cajas: e.target.value }))} /></div>
              </>
            ) : (
              <>
                <div className="form-group">
                  <label className="form-label">🔗 ¿De qué estiba o estibas de {(FASES_ESTIBA[faseOrigen] || {}).nombre.toLowerCase()} viene?</label>
                  {origenesPosibles.length === 0 && <div className="text-xs text-muted">No hay estibas activas de {faseOrigen}. Crea primero esas.</div>}
                  {origenesPosibles.map(e => {
                    const elegido = consumos[e.id] != null;
                    const saldo = saldoDe(e);
                    return (
                      <div key={e.id} style={{ padding: "8px 0", borderBottom: "1px solid var(--border)" }}>
                        <label style={{ display: "flex", alignItems: "center", gap: 8, cursor: "pointer", fontSize: 14 }}>
                          <input type="checkbox" checked={elegido} onChange={() => toggleConsumoTotal(e)} />
                          <span style={{ fontFamily: "monospace" }}>{e.codigo}</span>
                          <span className="text-muted">({fmtN(saldo)} cajas disp.{e.parcelaId ? ` · ${nombreParcela(e.parcelaId)}` : ""})</span>
                        </label>
                        {elegido && (
                          <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 6, paddingLeft: 26 }}>
                            <span className="text-xs text-muted">Tomar:</span>
                            <input type="number" className="inp" value={consumos[e.id]} max={saldo} onChange={ev => setConsumo(e.id, ev.target.value)} style={{ width: 80, padding: "6px 8px" }} />
                            <span className="text-xs text-muted">de {fmtN(saldo)}</span>
                            <button className="btn-ghost text-xs" onClick={() => setConsumo(e.id, String(saldo))} style={{ color: "var(--accent)" }}>todo</button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                  {totalConsumido > 0 && <div className="text-xs mt-2" style={{ color: "var(--accent)" }}>Total a tomar: <b>{fmtN(totalConsumido)} cajas</b></div>}
                </div>
                <div className="form-group"><label className="form-label">Cajas de la estiba nueva (si difiere del total tomado)</label><input type="number" className="inp" placeholder={`${fmtN(totalConsumido)} (por defecto)`} value={form.cajas} onChange={e => setForm(f => ({ ...f, cajas: e.target.value }))} /></div>
              </>
            )}
            <div className="form-group"><label className="form-label">Nota</label><input className="inp" placeholder="Opcional" value={form.nota} onChange={e => setForm(f => ({ ...f, nota: e.target.value }))} /></div>
            <button className="btn btn-accent" style={{ width: "100%" }} onClick={guardar}>Crear estiba y generar código</button>
          </div>
        )}

        <div className="card">
          <div className="card-title">Estibas activas · {(FASES_ESTIBA[fase] || {}).nombre}</div>
          {activas.filter(e => e.fase === fase).length === 0 && (
            <div className="text-muted text-sm" style={{ textAlign: "center", padding: "20px 0" }}>No hay estibas activas en esta fase.</div>
          )}
          {activas.filter(e => e.fase === fase).slice().reverse().map(e => {
            const saldo = saldoDe(e);
            const parcial = saldo < e.cajas;
            return (
              <div key={e.id} className="list-item">
                <div className="li-icon"><Ic e="🏷️" /></div>
                <div className="li-body">
                  <div className="li-title" style={{ fontFamily: "monospace" }}>{e.codigo}</div>
                  <div className="li-sub">{e.calibre ? `${labelCalibre(e.calibre)} · ` : ""}{fmtN(saldo)} cajas disp.{parcial ? ` (de ${fmtN(e.cajas)})` : ""} · {e.cultivo}{e.parcelaId ? ` · ${nombreParcela(e.parcelaId)}` : ""}</div>
                </div>
                <div className="li-right" style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                  <button className="btn-ghost text-xs" onClick={() => setVerEtiqueta(e)}>etiqueta</button>
                  <button className="btn-ghost text-xs" onClick={() => setRastreo(e)}>rastrear</button>
                  {(e.fase === "limpia" || e.fase === "relimpia") && (
                    <button className="btn-ghost text-xs" style={{ color: "var(--gold)" }} onClick={async () => {
                      let motivo = "";
                      if (saldo > 0) {
                        motivo = (await pedirTexto(`La tarima ${e.codigo} todavía trae ${fmtN(saldo)} cajas. Si la cierras ya no aparece en la corrida y esas cajas salen de circulación. ¿Por qué se cierra?`));
                        if (motivo == null) return;
                      } else if (!(await preguntar(`Cerrar la tarima ${e.codigo}. Ya no aparecerá como origen en la corrida. ¿Confirmar?`))) return;
                      const r = cerrarTarima(e, { saldo, motivo, quien: { id: session.id, nombre: session.nombre, rol: session.role }, cuando: new Date().toISOString() });
                      if (!r.ok) { avisar(r.dice); return; }
                      upd("estibas", r.estiba);
                    }}>cerrar</button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export default Estibas;

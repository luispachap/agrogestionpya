// La pantalla «EmbarqueAjo» y lo que sólo ella usa. Salió de App.jsx TAL CUAL (etapa 3 de docs/PARTIR-APP.md): se baja hasta
// que se abre (src/perezosa.jsx). Lo que comparte con otras pantallas lo trae de ../piezas.jsx.
import { avisar, preguntar } from "../avisar.js";
import { unico, fechaCompleta } from "../calculos.js";
import { useState } from "react";
import { Ic } from "../icons.jsx";
import { fmtN, numeroALetras, conExistenciaDeLote } from "../calculos";
import { LOGO_AGRO, today, CALIBRES_AJO, labelCalibre, claveTerminado, rastrearOrigen } from "../piezas.jsx";

// Busca el registro de terminado de un cultivo/calibre/variedad
function buscarTerminado(data, cultivo, calibre, variedad) {
  const clave = claveTerminado(cultivo, calibre, variedad);
  return (data.terminados || []).find(t => t.clave === clave);
}

// SALIDA del inventario de terminados (por embarque o ajuste).
// Resta cajas y kg. Si sale más de lo que había, el lote queda en NEGATIVO a la vista: recortarlo en cero borraba la
// diferencia que había que explicar.
function salidaTerminado(data, add, upd, { cultivo, calibre, variedad, cajas, kg, fecha, nota, ref, registradoPor }) {
  const nCajas = parseFloat(cajas) || 0;
  const nKg = parseFloat(kg) || 0;
  const exist = (data.terminados || []).find(t => t.clave === claveTerminado(cultivo, calibre, variedad));
  if (!exist) return false;
  const mov = {
    id: `mt${unico()}${Math.floor(Math.random() * 999)}`,
    tipo: "salida", fecha: fecha || today(), cajas: nCajas, kg: nKg,
    nota: nota || "", ref: ref || "", registradoPor: registradoPor || null,
  };
  upd("terminados", conExistenciaDeLote({ ...exist, movimientos: [...(exist.movimientos || []), mov] }));
  return true;
}

/* ════════════ EMBARQUE / SALIDA DE CAMIÓN (pesada de tarimas) ════════════ */
/* Captura un embarque de ajo: varias tarimas, cada una de un calibre, con su
   pesada (peso bruto - tara del pallet = peso neto). Genera el formato de salida. */
function EmbarqueAjo({ data, add, upd, session, onClose }) {
  const CALIBRES = CALIBRES_AJO;
  const FENV = {
    fecha: today(), tipo: "cliente", cultivo: (data.cultivos || [])[0]?.nombre || "Ajo",
    cliente: "", destino: "", transportista: "", placas: "", chofer: "", licencia: "", descVehiculo: "",
    notas: "", folio: "", descontarInv: true,
  };
  const [env, setEnv] = useState(FENV);
  const [tarimas, setTarimas] = useState([]);
  // Captura de una tarima en curso
  const TAR0 = { calibre: "7", variedad: "", numCajas: "", pesoBruto: "", tara: "", estibaId: "", precio: "" };
  const [tar, setTar] = useState(TAR0);
  const [guardado, setGuardado] = useState(null);

  const cultivos = [...new Set((data.cultivos || []).map(c => c.nombre))].filter(Boolean);
  // Sugerencias desde embarques anteriores: no volver a teclear cliente/chofer
  const sugerirDe = (campo) => [...new Set((data.embarques || []).map(e => e[campo]).filter(Boolean))].slice(0, 12);
  const sugClientes = sugerirDe("cliente"), sugTransp = sugerirDe("transportista"), sugChoferes = sugerirDe("chofer");
  // Estibas de calibre disponibles para ligar a la tarima (trazabilidad completa:
  // la tarima embarcada hereda el origen de su estiba hasta la parcela).
  const saldoEst = (e) => (e.saldo != null ? e.saldo : e.cajas);
  const estibasCalibre = (data.estibas || []).filter(e =>
    e.fase === "calibre" && e.estado === "activa" && saldoEst(e) > 0 &&
    e.cultivo === env.cultivo && (!e.calibre || e.calibre === tar.calibre));
  // Existencia disponible del calibre que se está capturando,
  // descontando lo que YA va cargado al camión en esta sesión.
  const dispTarima = (() => {
    const t = buscarTerminado(data, env.cultivo, tar.calibre, tar.variedad);
    const enCamion = tarimas
      .filter(x => x.calibre === tar.calibre && (x.variedad || "") === (tar.variedad || ""))
      .reduce((s, x) => s + (parseFloat(x.numCajas) || 0), 0);
    return { cajas: Math.max(0, (t?.cajas || 0) - enCamion), kg: t?.kg || 0 };
  })();

  const netoTarima = (t) => {
    const bruto = parseFloat(t.pesoBruto) || 0;
    const tara = parseFloat(t.tara) || 0;
    return Math.max(0, bruto - tara); // neto = bruto - tara del pallet
  };

  const agregarTarima = async () => {
    if (!tar.pesoBruto || parseFloat(tar.pesoBruto) <= 0) { avisar("Captura el peso bruto de la tarima"); return; }
    // Aviso suave si se va a cargar más de lo disponible en inventario (no bloquea:
    // el conteo físico manda, pero conviene enterarse de la discrepancia).
    const nCajas = parseFloat(tar.numCajas) || 0;
    if (env.descontarInv && nCajas > dispTarima.cajas) {
      const seguir = (await preguntar(`Vas a cargar ${fmtN(nCajas)} cajas de ${labelCalibre(tar.calibre)}, pero el inventario solo muestra ${fmtN(dispTarima.cajas)} disponibles (ya descontando lo cargado al camión). ¿Continuar de todos modos?`));
      if (!seguir) return;
    }
    const estSel = tar.estibaId ? (data.estibas || []).find(e => e.id === tar.estibaId) : null;
    setTarimas(prev => [...prev, { ...tar, id: `t${unico()}`, neto: netoTarima(tar), estibaCodigo: estSel ? estSel.codigo : "" }]);
    setTar({ ...TAR0, calibre: tar.calibre }); // conserva el calibre por comodidad
  };
  const quitarTarima = (id) => setTarimas(prev => prev.filter(t => t.id !== id));

  // Totales del embarque
  const totalTarimas = tarimas.length;
  const totalCajas = tarimas.reduce((s, t) => s + (parseFloat(t.numCajas) || 0), 0);
  const totalBruto = tarimas.reduce((s, t) => s + (parseFloat(t.pesoBruto) || 0), 0);
  const totalTara = tarimas.reduce((s, t) => s + (parseFloat(t.tara) || 0), 0);
  const totalNeto = tarimas.reduce((s, t) => s + (t.neto || 0), 0);
  // Resumen por calibre
  const porCalibre = {};
  tarimas.forEach(t => {
    const k = t.calibre || "Otro";
    if (!porCalibre[k]) porCalibre[k] = { calibre: k, tarimas: 0, cajas: 0, neto: 0 };
    porCalibre[k].tarimas++; porCalibre[k].cajas += parseFloat(t.numCajas) || 0; porCalibre[k].neto += t.neto || 0;
  });

  const guardarEmbarque = () => {
    if (tarimas.length === 0) { avisar("Agrega al menos una tarima"); return; }
    const folio = env.folio || `EMB-${Date.now().toString().slice(-6)}`;
    const idEmb = `emb${unico()}`;
    const registro = {
      id: idEmb, ...env, folio,
      tarimas, totalTarimas, totalCajas, totalBruto, totalTara, totalNeto,
      porCalibre: Object.values(porCalibre),
      registradoPor: { rol: session.role, id: session.id, nombre: session.nombre },
      creado: new Date().toISOString(),
      // Estado de cobro: los embarques a cliente arrancan "pendiente" (consignación)
      estadoCobro: env.tipo === "cliente" ? "pendiente" : "na",
      liquidaciones: [],
    };
    add("embarques", registro);
    // Capa 2: descontar del inventario de terminados.
    // IMPORTANTE: se agrupa por lote (calibre+variedad) y se hace UNA salida por
    // lote. Varias salidas al mismo lote en un solo evento se pisarían entre sí
    // (cada una calcularía desde el mismo valor viejo y solo contaría la última).
    if (env.descontarInv) {
      const grupos = {};
      tarimas.forEach(t => {
        const k = claveTerminado(env.cultivo, t.calibre, t.variedad || "");
        if (!grupos[k]) grupos[k] = { calibre: t.calibre, variedad: t.variedad || "", cajas: 0, kg: 0 };
        grupos[k].cajas += parseFloat(t.numCajas) || 0;
        grupos[k].kg += t.neto || 0;
      });
      const sinLote = [];
      Object.values(grupos).forEach(g => {
        const ok = salidaTerminado(data, add, upd, {
          cultivo: env.cultivo, calibre: g.calibre, variedad: g.variedad,
          cajas: g.cajas, kg: g.kg,
          fecha: env.fecha, ref: folio,
          nota: `Embarque ${folio}${env.tipo === "cliente" ? " (cliente)" : " (bodega)"}`,
          registradoPor: { rol: session.role, id: session.id, nombre: session.nombre },
        });
        if (!ok) sinLote.push(labelCalibre(g.calibre));
      });
      if (sinLote.length > 0) {
        avisar(`Aviso: no había lote en el inventario de terminados para: ${sinLote.join(", ")}. El embarque se guardó igual, pero revisa el inventario.`);
      }
    }
    // Consumir el saldo de las estibas de calibre ligadas a las tarimas.
    // Se agrupa por estiba y se hace UNA sola actualización por cada una
    // (varias al mismo registro en un evento se pisarían entre sí).
    const porEstiba = {};
    tarimas.forEach(t => {
      if (t.estibaId) porEstiba[t.estibaId] = (porEstiba[t.estibaId] || 0) + (parseFloat(t.numCajas) || 0);
    });
    Object.entries(porEstiba).forEach(([eid, cj]) => {
      const est = (data.estibas || []).find(e => e.id === eid);
      if (!est) return;
      const saldoActual = est.saldo != null ? est.saldo : est.cajas;
      const nuevoSaldo = Math.max(0, saldoActual - cj);
      upd("estibas", { ...est, saldo: nuevoSaldo, estado: nuevoSaldo <= 0 ? "consumida" : "activa" });
    });
    setGuardado(registro);
  };

  const nuevoEmbarque = () => { setEnv(FENV); setTarimas([]); setTar(TAR0); setGuardado(null); };

  // Pantalla de confirmación con el formato generado
  if (guardado) {
    return (
      <div>
        <div className="top-bar">
          <button className="btn-ghost" onClick={onClose}>‹</button>
          <h2>Embarque guardado ✓</h2>
        </div>
        <div className="section-pad">
          <FormatoSalida emb={guardado} emisor={(data.config_emisor || [])[0]} />
          <div className="gap-row mt-2">
            <button className="btn btn-outline" onClick={() => window.print()}><Ic e="🖨️" /> Imprimir / PDF</button>
            <button className="btn btn-accent" onClick={nuevoEmbarque}>+ Nuevo embarque</button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="top-bar">
        <button className="btn-ghost" onClick={onClose}>‹</button>
        <h2>Salida de camión</h2>
      </div>
      <div className="section-pad">
        {/* Tipo de embarque y cultivo */}
        <div className="card">
          <div className="card-title">Tipo de salida</div>
          <div className="tabs-pill" style={{ marginBottom: 12 }}>
            <button className={`tab-pill${env.tipo === "cliente" ? " active" : ""}`} onClick={() => setEnv(s => ({ ...s, tipo: "cliente" }))}><Ic e="🚛" /> A cliente</button>
            <button className={`tab-pill${env.tipo === "bodega" ? " active" : ""}`} onClick={() => setEnv(s => ({ ...s, tipo: "bodega" }))}><Ic e="🏚️" /> A nuestra bodega</button>
          </div>
          <div className="text-xs text-muted mb-2">
            {env.tipo === "cliente"
              ? "Salida a cliente. Queda como pendiente de cobro (consignación) hasta que liquides."
              : "Traslado a tu propia bodega. Solo mueve inventario, no es venta."}
          </div>
          <div className="form-group"><label className="form-label">Cultivo</label>
            <select className="inp" value={env.cultivo} onChange={e => setEnv(s => ({ ...s, cultivo: e.target.value }))}>
              {cultivos.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, cursor: "pointer" }}>
            <input type="checkbox" checked={env.descontarInv} onChange={e => setEnv(s => ({ ...s, descontarInv: e.target.checked }))} />
            Descontar del inventario de ajo terminado
          </label>
        </div>

        {/* Paso 1: agregar tarimas (la pesada) */}
        <div className="card" style={{ background: "rgba(245,166,35,.06)", border: "1px solid rgba(245,166,35,.2)" }}>
          <div className="card-title">Pesar tarima</div>
          <div className="text-xs text-muted mb-2">Cada tarima lleva un solo calibre. Peso neto = bruto − tara del pallet.</div>
          <div className="inp-row">
            <div className="form-group" style={{ flex: 1 }}><label className="form-label">Calibre</label>
              <select className="inp" value={tar.calibre} onChange={e => setTar(t => ({ ...t, calibre: e.target.value }))}>
                {CALIBRES.map(c => <option key={c} value={c}>{labelCalibre(c)}</option>)}
              </select>
            </div>
            <div className="form-group" style={{ flex: 1 }}><label className="form-label">Variedad (opcional)</label><input className="inp" placeholder="—" value={tar.variedad} onChange={e => setTar(t => ({ ...t, variedad: e.target.value }))} /></div>
          </div>
          {estibasCalibre.length > 0 && (
            <div className="form-group">
              <label className="form-label"><Ic e="🏷️" /> Estiba de origen (opcional, hereda trazabilidad)</label>
              <select className="inp" value={tar.estibaId} onChange={e => setTar(t => ({ ...t, estibaId: e.target.value }))}>
                <option value="">Sin ligar a estiba</option>
                {estibasCalibre.map(e => {
                  const parc = rastrearOrigen(data, e.id).map(pid => (data.parcelas || []).find(p => p.id === pid)?.nombre || pid);
                  return <option key={e.id} value={e.id}>{e.codigo} · {fmtN(saldoEst(e))} cajas{parc.length ? ` (${parc.join(", ")})` : ""}</option>;
                })}
              </select>
            </div>
          )}
          {env.descontarInv && (
            <div className="text-xs mb-2" style={{ color: dispTarima.cajas > 0 ? "var(--accent)" : "var(--gold)" }}>
              📦 Disponible de {labelCalibre(tar.calibre)}: <b>{fmtN(dispTarima.cajas)} cajas</b>{dispTarima.kg > 0 ? ` · ${fmtN(dispTarima.kg)} kg` : ""}
            </div>
          )}
          <div className="form-group"><label className="form-label">Número de cajas</label><input type="number" className="inp" placeholder="0" value={tar.numCajas} onChange={e => setTar(t => ({ ...t, numCajas: e.target.value }))} /></div>
          <div className="form-group"><label className="form-label">Precio por caja (opcional, para la remisión)</label><input type="number" className="inp" placeholder="0" value={tar.precio} onChange={e => setTar(t => ({ ...t, precio: e.target.value }))} /></div>
          <div className="inp-row">
            <div className="form-group" style={{ flex: 1 }}><label className="form-label">Peso bruto (kg)</label><input type="number" className="inp" placeholder="0" value={tar.pesoBruto} onChange={e => setTar(t => ({ ...t, pesoBruto: e.target.value }))} /></div>
            <div className="form-group" style={{ flex: 1 }}><label className="form-label">Tara pallet (kg)</label><input type="number" className="inp" placeholder="0" value={tar.tara} onChange={e => setTar(t => ({ ...t, tara: e.target.value }))} /></div>
          </div>
          <div className="flex-b" style={{ marginBottom: 10 }}>
            <span className="text-sm text-muted">Peso neto de esta tarima</span>
            <span className="font-bold text-accent" style={{ fontSize: 18 }}>{fmtN(netoTarima(tar))} kg</span>
          </div>
          <button className="btn btn-accent" style={{ width: "100%" }} onClick={agregarTarima}>+ Agregar tarima al camión</button>
        </div>

        {/* Lista de tarimas cargadas */}
        {tarimas.length > 0 && (
          <div className="card">
            <div className="card-title">Tarimas cargadas ({totalTarimas})</div>
            {tarimas.map((t, i) => (
              <div key={t.id} className="list-item">
                <div className="li-icon"><Ic e="🟫" /></div>
                <div className="li-body">
                  <div className="li-title">#{i + 1} · {labelCalibre(t.calibre)}</div>
                  <div className="li-sub">{t.numCajas || "?"} cajas · bruto {fmtN(parseFloat(t.pesoBruto) || 0)} − tara {fmtN(parseFloat(t.tara) || 0)}{t.estibaCodigo ? `· ${t.estibaCodigo}` : ""}</div>
                </div>
                <div className="li-right">
                  <div className="li-val">{fmtN(t.neto)} kg</div>
                  <button className="btn-ghost text-xs" style={{ color: "var(--red)" }} onClick={() => quitarTarima(t.id)}>quitar</button>
                </div>
              </div>
            ))}
            {/* Resumen por calibre */}
            <div className="divider" />
            <div className="text-sm font-bold mb-2">Resumen por calibre</div>
            {Object.values(porCalibre).map(c => (
              <div key={c.calibre} className="flex-b" style={{ fontSize: 14, marginBottom: 4 }}>
                <span>{labelCalibre(c.calibre)} <span className="text-muted">({c.tarimas} tarimas, {fmtN(c.cajas)} cajas)</span></span>
                <span className="font-bold">{fmtN(c.neto)} kg</span>
              </div>
            ))}
            <div className="divider" />
            <div className="flex-b"><span className="text-muted text-sm">Total bruto</span><span>{fmtN(totalBruto)} kg</span></div>
            <div className="flex-b"><span className="text-muted text-sm">Total tara</span><span>− {fmtN(totalTara)} kg</span></div>
            <div className="flex-b" style={{ marginTop: 6 }}><span className="font-bold">PESO NETO TOTAL</span><span className="font-bold text-accent" style={{ fontSize: 20 }}>{fmtN(totalNeto)} kg</span></div>
          </div>
        )}

        {/* Paso 2: datos del envío */}
        {tarimas.length > 0 && (
          <div className="card">
            <div className="card-title">Datos del envío</div>
            <div className="form-group"><label className="form-label">Folio (opcional, se genera solo)</label><input className="inp" placeholder="EMB-000000" value={env.folio} onChange={e => setEnv(s => ({ ...s, folio: e.target.value }))} /></div>
            <div className="form-group"><label className="form-label">Fecha</label><input type="date" className="inp" value={env.fecha} onChange={e => setEnv(s => ({ ...s, fecha: e.target.value }))} /></div>
            <div className="form-group"><label className="form-label">Cliente / comprador</label><input className="inp" placeholder="Nombre del cliente" list="dl-emb-clientes" value={env.cliente} onChange={e => setEnv(s => ({ ...s, cliente: e.target.value }))} /></div>
            <div className="form-group"><label className="form-label">Destino</label><input className="inp" placeholder="Ciudad / lugar de entrega" value={env.destino} onChange={e => setEnv(s => ({ ...s, destino: e.target.value }))} /></div>
            <div className="inp-row">
              <div className="form-group" style={{ flex: 1 }}><label className="form-label">Transportista</label><input className="inp" placeholder="Línea / nombre" list="dl-emb-transp" value={env.transportista} onChange={e => setEnv(s => ({ ...s, transportista: e.target.value }))} /></div>
              <div className="form-group" style={{ flex: 1 }}><label className="form-label">Placas</label><input className="inp" placeholder="Placas" value={env.placas} onChange={e => setEnv(s => ({ ...s, placas: e.target.value }))} /></div>
            </div>
            <div className="form-group"><label className="form-label">Chofer</label><input className="inp" placeholder="Nombre del chofer" list="dl-emb-choferes" value={env.chofer} onChange={e => setEnv(s => ({ ...s, chofer: e.target.value }))} /></div>
            <div className="inp-row">
              <div className="form-group" style={{ flex: 1 }}><label className="form-label">Núm. de licencia</label><input className="inp" placeholder="Licencia del chofer" value={env.licencia} onChange={e => setEnv(s => ({ ...s, licencia: e.target.value }))} /></div>
            </div>
            <div className="form-group"><label className="form-label">Descripción del vehículo</label><input className="inp" placeholder="Ej: Torton azul Kenworth, redila blanca con azul" value={env.descVehiculo} onChange={e => setEnv(s => ({ ...s, descVehiculo: e.target.value }))} /></div>
            <datalist id="dl-emb-clientes">{sugClientes.map(c => <option key={c} value={c} />)}</datalist>
            <datalist id="dl-emb-transp">{sugTransp.map(c => <option key={c} value={c} />)}</datalist>
            <datalist id="dl-emb-choferes">{sugChoferes.map(c => <option key={c} value={c} />)}</datalist>
            <div className="form-group"><label className="form-label">Notas</label><textarea className="inp" rows="2" placeholder="Observaciones del embarque" value={env.notas} onChange={e => setEnv(s => ({ ...s, notas: e.target.value }))} /></div>
            <button className="btn btn-accent" style={{ width: "100%" }} onClick={guardarEmbarque}>Guardar embarque y generar formato</button>
          </div>
        )}
      </div>
    </div>
  );
}

/* Formato de salida imprimible de un embarque */
function FormatoSalida({ emb, emisor }) {
  // Datos fiscales del emisor (configurables en Ajustes; defaults del formato de Migue)
  const EM = emisor || {};
  const razon = EM.razon || "MA. GUADALUPE APARICIO ESCOBEDO";
  const rfc = EM.rfc || "AAEM-710115-698";
  const dom1 = EM.dom1 || "RANCHO FLOR DE ROCIO S/N, PALMIRA";
  const dom2 = EM.dom2 || "FRESNILLO, ZACATECAS, MEXICO";
  // ¿Hay precios capturados? Si sí, es remisión de venta (con importe); si no, solo control.
  const conPrecio = (emb.tarimas || []).some(t => (parseFloat(t.precio) || 0) > 0);
  const importeDe = t => (parseFloat(t.precio) || 0) * (parseFloat(t.numCajas) || 0);
  const totalImporte = (emb.tarimas || []).reduce((s, t) => s + importeDe(t), 0);

  const pintarBloque = ({ tipo }) => (
    <div style={{ pageBreakInside: "avoid", marginBottom: 24 }}>
      <div style={{ textAlign: "center", fontWeight: 700, fontSize: 12, color: "#666", letterSpacing: 1 }}>REMISIÓN {tipo}</div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", borderBottom: "2px solid #1f3a1e", paddingBottom: 8, marginBottom: 8 }}>
        <div style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
          <img src={LOGO_AGRO} alt="Agroselectos" style={{ width: 54, height: 54, objectFit: "contain" }} />
          <div>
            <div style={{ fontWeight: 800, fontSize: 15, color: "#1f3a1e" }}>{razon}</div>
            <div style={{ fontSize: 11, color: "#444" }}>RFC: {rfc}</div>
            <div style={{ fontSize: 11, color: "#444" }}>{dom1}</div>
            <div style={{ fontSize: 11, color: "#444" }}>{dom2}</div>
          </div>
        </div>
        <div style={{ textAlign: "right" }}>
          <div style={{ fontSize: 11, color: "#666" }}>No.</div>
          <div style={{ fontWeight: 800, fontSize: 16, color: "#1f3a1e" }}>{emb.folio}</div>
        </div>
      </div>
      <div style={{ fontSize: 11.5, lineHeight: 1.5, marginBottom: 8 }}>
        <div><b>Fecha y lugar de expedición:</b> {fechaCompleta(emb.fecha)}, {dom2}</div>
        <div><b>Cliente:</b> {emb.cliente || "—"}</div>
        <div><b>Destino:</b> {emb.destino || "—"}</div>
        {emb.descVehiculo && <div><b>Datos del vehículo:</b> {emb.descVehiculo}</div>}
        <div><b>Transportista / placas:</b> {emb.transportista || "—"}{emb.placas ? ` · ${emb.placas}` : ""}</div>
        <div><b>Chofer:</b> {emb.chofer || "—"}{emb.licencia ? ` · Lic. ${emb.licencia}` : ""}</div>
      </div>
      <div style={{ textAlign: "center", fontWeight: 700, fontSize: 11, background: "#f0f0e8", padding: "3px 0", marginBottom: 4 }}>MERCANCÍA</div>
      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 11.5 }}>
        <thead>
          <tr style={{ background: "#f0f0e8" }}>
            <th style={{ textAlign: "left", padding: "4px 6px", border: "1px solid #ddd" }}>Descripción</th>
            {conPrecio && <th style={{ textAlign: "right", padding: "4px 6px", border: "1px solid #ddd" }}>Precio</th>}
            {conPrecio && <th style={{ textAlign: "right", padding: "4px 6px", border: "1px solid #ddd" }}>Importe</th>}
            <th style={{ textAlign: "right", padding: "4px 6px", border: "1px solid #ddd" }}>Cajas</th>
            <th style={{ textAlign: "right", padding: "4px 6px", border: "1px solid #ddd" }}>Peso (Kg)</th>
          </tr>
        </thead>
        <tbody>
          {emb.tarimas.map((t, i) => (
            <tr key={t.id}>
              <td style={{ padding: "4px 6px", border: "1px solid #ddd" }}>{t.cultivo || emb.cultivo || "Ajo"} {labelCalibre(t.calibre)}{t.variedad ? ` · ${t.variedad}` : ""}{t.estibaCodigo ? <span style={{ fontSize: 9, color: "#999", fontFamily: "monospace" }}> · {t.estibaCodigo}</span> : null}</td>
              {conPrecio && <td style={{ textAlign: "right", padding: "4px 6px", border: "1px solid #ddd" }}>{(parseFloat(t.precio) || 0) > 0 ? `$${fmtN(parseFloat(t.precio))}` : "—"}</td>}
              {conPrecio && <td style={{ textAlign: "right", padding: "4px 6px", border: "1px solid #ddd" }}>{importeDe(t) > 0 ? `$${fmtN(importeDe(t))}` : "—"}</td>}
              <td style={{ textAlign: "right", padding: "4px 6px", border: "1px solid #ddd" }}>{fmtN(parseFloat(t.numCajas) || 0)}</td>
              <td style={{ textAlign: "right", padding: "4px 6px", border: "1px solid #ddd" }}>{fmtN(t.neto)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr style={{ background: "#f0f0e8", fontWeight: 700 }}>
            <td style={{ padding: "5px 6px", border: "1px solid #ddd" }}>TOTAL</td>
            {conPrecio && <td style={{ border: "1px solid #ddd" }}></td>}
            {conPrecio && <td style={{ textAlign: "right", padding: "5px 6px", border: "1px solid #ddd" }}>${fmtN(totalImporte)}</td>}
            <td style={{ textAlign: "right", padding: "5px 6px", border: "1px solid #ddd" }}>{fmtN(emb.totalCajas)}</td>
            <td style={{ textAlign: "right", padding: "5px 6px", border: "1px solid #ddd" }}>{fmtN(emb.totalNeto)}</td>
          </tr>
        </tfoot>
      </table>
      {conPrecio && <div style={{ fontSize: 11, marginTop: 6 }}><b>Cantidad con letra:</b> {numeroALetras(totalImporte)}</div>}
      {emb.notas && <div style={{ fontSize: 11, marginTop: 4 }}><b>Notas:</b> {emb.notas}</div>}
      <div style={{ display: "flex", justifyContent: "space-between", marginTop: 28, fontSize: 11 }}>
        <div style={{ textAlign: "center", borderTop: "1px solid #999", paddingTop: 4, width: "40%" }}>Entregó</div>
        <div style={{ textAlign: "center", borderTop: "1px solid #999", paddingTop: 4, width: "40%" }}>Recibió<div style={{ fontSize: 9, color: "#888" }}>Fecha de recepción: _______________</div></div>
      </div>
    </div>
  );

  return (
    <div className="card printable" style={{ background: "#fff", color: "#1a1a1a" }}>
      {pintarBloque({ tipo: "ORIGINAL" })}
      {pintarBloque({ tipo: "COPIA" })}
    </div>
  );
}

export default EmbarqueAjo;

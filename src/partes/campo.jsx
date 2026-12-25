// LA CAPTURA DE CAMPO de trabajadores, cuadrillas y externos: su registro, lo que llevan y sus compras. Va en el arranque y no aparte: es lo que más
// se abre sin señal.
import { cultivoDeParcela } from "../ciclos.js";
import { revisarHorometro, compararConsumo } from "../maquinaria.js";
import { unico, fechaDicha, periodoCorto, enPlural } from "../calculos.js";
import { useState, useEffect, useRef, useMemo } from "react";
import { fmtN, distKm, fmt, sumarDinero, vivos, fechaCorta, diasConNombre } from "../calculos";
import { trabajosDe } from "../porPersona.js";
import { lugarDeActividad } from "../acomodoRaya.js";
import { diaDeCadaQuien, diasSinDecir } from "../diaDeCadaQuien.js";
import { coincide, subDeParcela, ultimaDe, enUso } from "../facilidad.js";
import {
  today, mesActual, getSugerencia, UNIDADES_COSECHA, registrarCosecha, siembraEnFecha, IgualQueLaUltima, BuscarEnLista, Foto, AvisoReentrada,
  HorasRapidas, quienesChecan, rangoSemanaNomina, nombreDeModalidad
} from "../piezas.jsx";
import { Ic } from "../icons.jsx";
import { manoDeObra, ajusteVigente } from "../cuadrillas.js";
import { ausenciasDe, semanaDe, pagosA } from "../pagos.js";
import { pagadoConLaRaya } from "../dineroMovido.js";
import { avisar } from "../avisar.js";
import { yaEstaEnCuadrillas } from "../eventuales.js";

/* ════════════ TRABAJADOR — REGISTRO CON PERFIL POR PUESTO ════════════ */
/* Cruza lo que el tractorista acaba de teclear contra lo que ya está
   guardado de esa misma máquina. Los dos datos ya existían; lo único que
   faltaba era juntarlos.

   NO usa la palabra robo, no dice qué hacer y no impide guardar. */
function AvisoHorometro({ data, maquinaId, form }) {
  const lectura = form?.extras?.horometro;
  const di = parseFloat(form?.extras?.diesel_inicial);
  const df = parseFloat(form?.extras?.diesel_final);
  const cargado = parseFloat(form?.extras?.diesel_cargado);
  const horasLabor = parseFloat(form?.horas_trab ?? form?.horas);

  const maq = (data.maquinaria || []).find(m => m.id === maquinaId);
  // Labores anteriores de ESTA máquina que sí traen horómetro.
  const previas = (data.actividades || [])
    .filter(a => (a.maquinariaId === maquinaId || a.extras?.maquinaId === maquinaId) && (a.extras?.horometro || a.horometro))
    .sort((a, b) => String(b.fecha || "").localeCompare(String(a.fecha || "")));
  const ultima = previas[0];

  const rev = revisarHorometro({
    lectura,
    lecturaAnterior: ultima ? (ultima.extras?.horometro ?? ultima.horometro) : null,
    fecha: form?.fecha, fechaAnterior: ultima?.fecha,
    horasTrabajadas: horasLabor,
  });

  // Litros de esta labor: lo que bajó el tanque, más lo que se cargó.
  const litros = (isFinite(di) && isFinite(df) && di >= df) ? (di - df) : (isFinite(cargado) ? cargado : null);
  const horasMaquina = rev.horasDelPeriodo ?? (isFinite(horasLabor) ? horasLabor : null);
  const comp = (litros !== null && horasMaquina !== null)
    ? compararConsumo({
        maquina: maq?.nombre || "Esta máquina",
        labor: form?.tipo || "esta actividad",
        litros, horas: horasMaquina,
        historial: previas.slice(0, 12).map(a => ({
          litros: (parseFloat(a.extras?.diesel_inicial) - parseFloat(a.extras?.diesel_final)) || parseFloat(a.extras?.diesel_cargado),
          horas: parseFloat(a.horas_trab ?? a.horas),
        })).filter(x => isFinite(x.litros) && isFinite(x.horas)),
      })
    : null;

  if (rev.estado === "sin lectura" && !comp) return null;

  return (
    <div className="card" style={{ padding: 10, marginBottom: 10, borderLeft: `3px solid ${rev.marcada ? "var(--red)" : "var(--accent)"}` }}>
      {rev.estado !== "sin lectura" && (
        <div className="text-xs" style={{ color: rev.marcada ? "var(--red)" : "var(--text-muted, inherit)" }}>
          {rev.marcada ? "⚠ " : ""}{rev.dice}
        </div>
      )}
      {comp && comp.hay && (
        <div className="text-xs" style={{ marginTop: 4, color: comp.llamaLaAtencion ? "var(--gold)" : "var(--text-muted, inherit)" }}>
          {comp.dice}
        </div>
      )}
      {rev.marcada && (
        <div className="text-xs text-muted" style={{ marginTop: 4 }}>
          Se guarda igual y queda marcado. Nadie va a corregir tu captura por su cuenta.
        </div>
      )}
    </div>
  );
}

export function TrabReg({ data, add, upd, setInv, session, online, onLogout, onNav }) {
  const [busca, setBusca] = useState("");
  const [paso, setPaso] = useState(1);
  const FORM0 = { parcelaId: "", tipo: "", horas_trab: 8, maquinariaId: "", insumos: [], observaciones: "", fecha: null, extras: {}, cosechaCant: "", cosechaUnidad: "kg", hectareas_trab: "" };
  const [form, setForm] = useState(FORM0);
  const [insTmp, setInsTmp] = useState({ id: "", cantidad: "" });
  const [gps, setGps] = useState(null);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [enviado, setEnviado] = useState(false);
  const [fechaOpc, setFechaOpc] = useState(false);
  // ¿Este trabajador es cabo? (puede pasar lista de sus compañeros)
  const esCabo = !!((data.trabajadores || []).find(t => t.id === session.id) || {}).cabo;
  const categoria = session.categoria || "jornalero";
  const parcelaSel = data.parcelas.find(p => p.id === form.parcelaId);
  const mes = mesActual();
  const sugerencia = parcelaSel ? getSugerencia(parcelaSel, mes) : null;

  const obtenerGPS = () => {
    setGpsLoading(true);
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        pos => { setGps({ lat: pos.coords.latitude, lng: pos.coords.longitude }); setGpsLoading(false); },
        () => { setGps({ lat: 29.090, lng: -111.043, simulado: true }); setGpsLoading(false); },
        { timeout: 5000 }
      );
    } else { setGps({ lat: 29.090, lng: -111.043, simulado: true }); setGpsLoading(false); }
  };
  const parcOrd = (gps ? [...data.parcelas].sort((a, b) => distKm(gps.lat, gps.lng, a.lat, a.lng) - distKm(gps.lat, gps.lng, b.lat, b.lng)) : data.parcelas).filter(p => p && p.activo !== false);

  const tiposBase = [
    { label: "Preparación de suelo", icon: "🚜" }, { label: "Siembra", icon: "🌱" }, { label: "Fertilización", icon: "🧪" },
    { label: "Riego", icon: "💧" }, { label: "Control de plagas", icon: "🧴" }, { label: "Deshierbe", icon: "🌿" },
    { label: "Cosecha", icon: "🌾" }, { label: "Limpieza", icon: "✨" }, { label: "Transporte", icon: "🚛" }, { label: "Otro", icon: "📝" },
  ];
  const tiposTractorista = [
    { label: "Preparación de suelo", icon: "🚜" }, { label: "Siembra", icon: "🌱" }, { label: "Fertilización mecanizada", icon: "🧪" },
    { label: "Subsoleo", icon: "⬇️" }, { label: "Rastreo", icon: "🔄" }, { label: "Surcado", icon: "➰" },
    { label: "Transporte interno", icon: "🚛" }, { label: "Mantenimiento tractor", icon: "🔧" }, { label: "Otro", icon: "📝" },
  ];
  const tiposDronero = [
    { label: "Aplicación agroquímicos", icon: "🚁" }, { label: "Fumigación herbicida", icon: "🧴" },
    { label: "Fertilización aérea", icon: "🧪" }, { label: "Monitoreo de cultivo", icon: "👁️" },
    { label: "Mapeo de parcela", icon: "🗺️" }, { label: "Otro", icon: "📝" },
  ];
  const tiposDisponibles = categoria === "tractorista" ? tiposTractorista : categoria === "dronero" ? tiposDronero : tiposBase;

  const renderExtras = () => {
    if (categoria === "tractorista" && form.maquinariaId) {
      const maq = data.maquinaria.find(m => m.id === form.maquinariaId);
      const di = parseFloat(form.extras.diesel_inicial), df = parseFloat(form.extras.diesel_final);
      return (
        <div className="card" style={{ background: "rgba(228,178,63,.04)", border: "1px solid rgba(228,178,63,.15)" }}>
          <div className="text-sm font-bold mb-3">🚜 Datos del {maq?.nombre}</div>
          <div className="fuel-row">
            <span className="fuel-icon"><Ic e="⛽" /></span>
            <div className="fuel-inputs">
              <div><div className="fuel-label">Diesel inicial (L)</div><input type="number" className="fuel-inp" placeholder="0" value={form.extras.diesel_inicial || ""} onChange={e => setForm(f => ({ ...f, extras: { ...f.extras, diesel_inicial: e.target.value } }))} /></div>
              <div><div className="fuel-label">Diesel final (L)</div><input type="number" className="fuel-inp" placeholder="0" value={form.extras.diesel_final || ""} onChange={e => setForm(f => ({ ...f, extras: { ...f.extras, diesel_final: e.target.value } }))} /></div>
            </div>
          </div>
          {di > df && df >= 0 && <div className="text-xs text-accent mb-3">Consumo estimado: {(di - df).toFixed(1)} L</div>}
          <div className="form-group"><label className="form-label">¿Echaste combustible? (litros)</label><input type="number" className="inp" placeholder="0 si no echaste" value={form.extras.diesel_cargado || ""} onChange={e => setForm(f => ({ ...f, extras: { ...f.extras, diesel_cargado: e.target.value } }))} /></div>
          <div className="form-group"><label className="form-label">Lectura del horómetro (hr)</label><input type="number" className="inp" placeholder="Horómetro" value={form.extras.horometro || ""} onChange={e => setForm(f => ({ ...f, extras: { ...f.extras, horometro: e.target.value } }))} /></div>
          {/* El horómetro y el diésel LLEVABAN AÑOS capturándose y nadie los
              cruzaba: el horómetro se tecleaba y ahí moría. Aquí se cruzan.

              Esto INFORMA, no acusa ni bloquea: enseña la resta y se calla.
              El tractorista puede guardar la actividad aunque los números no
              cuadren — negarlo sólo lograría que nadie capture. */}
          <AvisoHorometro data={data} maquinaId={form.extras.maquinaId || form.maquinariaId} form={form} />
        </div>
      );
    }
    if (categoria === "dronero") {
      const vehiculos = enUso(data.maquinaria).filter(m => m.tipo === "vehiculo");
      const drones = enUso(data.maquinaria).filter(m => m.tipo === "dron" || (m.tipo === "implemento" && m.nombre.toLowerCase().includes("fumig")));
      const agroq = data.inventario.filter(i => i.cat === "agroquimico" || i.cat === "fertilizante" || i.cat === "nutricion");
      return (
        <div className="card" style={{ background: "rgba(74,159,212,.04)", border: "1px solid rgba(74,159,212,.15)" }}>
          <div className="text-sm font-bold mb-3"><Ic e="🚁" /> Datos de la operación de dron</div>
          <div className="form-group"><label className="form-label">Dron / Equipo de aplicación</label>
            <select className="inp" value={form.extras.dronId || ""} onChange={e => setForm(f => ({ ...f, extras: { ...f.extras, dronId: e.target.value } }))}>
              <option value="">Seleccionar dron...</option>
              {drones.map(m => <option key={m.id} value={m.id}>{m.emoji} {m.nombre}</option>)}
            </select>
          </div>
          <div className="form-group"><label className="form-label">Camioneta de traslado</label>
            <select className="inp" value={form.extras.vehiculoId || ""} onChange={e => setForm(f => ({ ...f, extras: { ...f.extras, vehiculoId: e.target.value } }))}>
              <option value="">Sin camioneta</option>
              {vehiculos.map(m => <option key={m.id} value={m.id}>{m.emoji} {m.nombre}</option>)}
            </select>
          </div>
          <div className="fuel-row">
            <span className="fuel-icon"><Ic e="⛽" /></span>
            <div className="fuel-inputs">
              <div><div className="fuel-label">Gasolina camioneta (L)</div><input type="number" className="fuel-inp" placeholder="0" value={form.extras.gas_camioneta || ""} onChange={e => setForm(f => ({ ...f, extras: { ...f.extras, gas_camioneta: e.target.value } }))} /></div>
              <div><div className="fuel-label">Gasolina generador (L)</div><input type="number" className="fuel-inp" placeholder="0" value={form.extras.gas_generador || ""} onChange={e => setForm(f => ({ ...f, extras: { ...f.extras, gas_generador: e.target.value } }))} /></div>
            </div>
          </div>
          <div className="form-group"><label className="form-label">¿El generador tenía gasolina al llegar?</label>
            <div className="pill-group">
              {[["lleno", "Lleno"], ["medio", "Medio"], ["bajo", "Bajo/vacío"]].map(([v, lb]) => (
                <button key={v} className={`pill${form.extras.gen_estado === v ? " active" : ""}`} onClick={() => setForm(f => ({ ...f, extras: { ...f.extras, gen_estado: v } }))}>{lb}</button>
              ))}
            </div>
          </div>
          <div className="form-group"><label className="form-label">Agroquímico / Producto aplicado</label>
            <select className="inp" value={form.extras.agroId || ""} onChange={e => setForm(f => ({ ...f, extras: { ...f.extras, agroId: e.target.value } }))}>
              <option value="">Seleccionar...</option>
              {agroq.map(i => <option key={i.id} value={i.id}>{i.emoji} {i.nombre}</option>)}
            </select>
          </div>
          {form.extras.agroId && (
            <div className="form-group"><label className="form-label">Cantidad aplicada ({data.inventario.find(i => i.id === form.extras.agroId)?.unidad})</label>
              <input type="number" className="inp" placeholder="Cantidad" value={form.extras.agro_qty || ""} onChange={e => setForm(f => ({ ...f, extras: { ...f.extras, agro_qty: e.target.value } }))} />
            </div>
          )}
          <div className="form-group"><label className="form-label">Hectáreas aplicadas</label><input type="number" className="inp" placeholder="Núm. hectáreas" value={form.extras.ha_app || ""} onChange={e => setForm(f => ({ ...f, extras: { ...f.extras, ha_app: e.target.value } }))} /></div>
        </div>
      );
    }
    return null;
  };

  const enviar = () => {
    const t = data.trabajadores.find(w => w.id === session.id);
    const costoMO = t ? t.sueldo_dia * (form.horas_trab / 8) : 0;
    const costoMaq = (data.maquinaria.find(m => m.id === form.maquinariaId)?.costo_hora || 0) * form.horas_trab;
    let insumosFinales = [...form.insumos];
    // Dronero: agroquímico aplicado
    if (categoria === "dronero" && form.extras.agroId && form.extras.agro_qty) {
      const inv = data.inventario.find(i => i.id === form.extras.agroId);
      if (inv) {
        const qty = parseFloat(form.extras.agro_qty);
        insumosFinales.push({ id: inv.id, nombre: inv.nombre, emoji: inv.emoji, cantidad: qty, unidad: inv.unidad, costo: inv.costo_unit * qty });
        setInv(inv.id, -qty);
      }
    }
    // Dronero: gasolina
    if (categoria === "dronero") {
      const gas = data.inventario.find(i => i.nombre.toLowerCase().includes("gasolina"));
      const totalGas = (parseFloat(form.extras.gas_camioneta) || 0) + (parseFloat(form.extras.gas_generador) || 0);
      if (gas && totalGas > 0) {
        insumosFinales.push({ id: gas.id, nombre: "Gasolina (operación dron)", emoji: "⛽", cantidad: totalGas, unidad: "L", costo: gas.costo_unit * totalGas });
        setInv(gas.id, -totalGas);
      }
    }
    // Tractorista: diesel cargado
    if (categoria === "tractorista" && form.extras.diesel_cargado) {
      const diesel = data.inventario.find(i => i.nombre.toLowerCase().includes("diesel"));
      if (diesel) {
        const qty = parseFloat(form.extras.diesel_cargado);
        insumosFinales.push({ id: diesel.id, nombre: "Diesel cargado", emoji: "⛽", cantidad: qty, unidad: "L", costo: diesel.costo_unit * qty });
        setInv(diesel.id, -qty);
      }
    }
    const costoIns = insumosFinales.reduce((s, i) => s + i.costo, 0);
    const actId = `a${unico()}`;
    const _sb = siembraEnFecha(data, form.parcelaId, form.fecha || today());
    add("actividades", {
      id: actId, fecha: form.fecha || today(), parcelaId: form.parcelaId, tipo: form.tipo,
      siembraId: _sb?.id || null,
      registradoPor: { tipo: "planta", id: session.id }, maquinariaId: form.maquinariaId || form.extras.dronId || null,
      horas_maq: (form.maquinariaId || form.extras.dronId) ? form.horas_trab : 0, horas_trab: form.horas_trab,
      costoHoraMaq: form.maquinariaId ? (data.maquinaria.find(m => m.id === form.maquinariaId)?.costo_hora || 0) : null,
      insumos: insumosFinales, costoMO, costoMaq, costoInsumos: costoIns, costoTotal: costoMO + costoMaq + costoIns,
      observaciones: form.observaciones, flete: 0, extras: form.extras,
      hectareas_trab: parseFloat(form.hectareas_trab) || 0,
      cosecha: form.tipo === "Cosecha" ? { cantidad: parseFloat(form.cosechaCant) || 0, unidad: form.cosechaUnidad } : null,
    });
    // Si es cosecha, registrar la cantidad en el módulo de cosechas de la parcela
    if (form.tipo === "Cosecha" && parseFloat(form.cosechaCant) > 0) {
      registrarCosecha(data, add, upd, {
        parcelaId: form.parcelaId, cantidad: form.cosechaCant, unidad: form.cosechaUnidad,
        registradoPor: { tipo: "planta", id: session.id }, fecha: form.fecha || today(),
        nota: form.observaciones, actividadId: actId,
      });
    }
    form.insumos.forEach(i => setInv(i.id, -i.cantidad, null, { parcelaId: form.parcelaId, fecha: form.fecha || today() }));
    setEnviado(true);
    setTimeout(() => { setEnviado(false); setPaso(1); setForm(FORM0); setGps(null); }, 2800);
  };

  if (enviado) return (
    <div className="success-screen">
      <div className="success-circle">✓</div>
      <div className="success-title">¡Listo!</div>
      <div className="success-sub">{!online ? "Guardado sin conexión — se sincronizará al volver el internet" : "Tu actividad fue registrada"}</div>
    </div>
  );

  const catIcon = { tractorista: "🚜", dronero: "🚁", jornalero: "👷", maquinista: "⚙️", supervisor: "🎯", especialista: "🔬" };
  return (
    <div>
      <div className="top-bar">
        <h2><Ic e={catIcon[categoria] || "✏️"} /> Mi Registro</h2>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          {!online && <span style={{ fontSize: 11, color: "var(--red)", fontWeight: 700 }}><Ic e="📵" /></span>}
          <span className="text-xs text-muted">{session.nombre.split(" ")[0]}</span>
          <button className="btn btn-outline btn-sm" onClick={onLogout}>Salir</button>
        </div>
      </div>
      <div className="reg-step">
        <div className="step-indicator">{[1, 2, 3, 4].map(i => <div key={i} className={`step-dot${i <= paso ? " done" : ""}`} />)}</div>

        {paso === 1 && (
          <>
            {(() => {
              const hoyB = today();
              const hace7 = (() => { const d = new Date(hoyB + "T12:00:00"); d.setDate(d.getDate() - 7); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; })();
              // La misma cuenta que Pase de lista (diaDeCadaQuien.js): un día puesto en la tabla o en la bodega ya está dicho.
              const suyos = (data.asistencia || []).filter(a => a.trabajadorId === session.id && a.presente && a.fecha >= hace7 && a.fecha <= hoyB), dias = [...new Set(suyos.map(a => a.fecha))].sort();
              const diasSin = dias.length ? diasSinDecir(diaDeCadaQuien({ asistencia: suyos, actividades: data.actividades, partes: data.manoDeObraEventos?.partes, eventos: data.eventos || [], raya: data.costoRaya?.actividades, dias }), [{ id: session.id }], dias).map(x => x.fecha) : [];
              return diasSin.length > 0 ? (
                <div className="card" style={{ background: "rgba(245,166,35,.1)", border: "1px solid rgba(245,166,35,.35)", marginBottom: 12 }}>
                  <div className="text-sm font-bold" style={{ color: "var(--gold)" }}>⚠️ Tienes {diasSin.length} día{diasSin.length > 1 ? "s" : ""} que aún no {diasSin.length > 1 ? "entran" : "entra"} a tu raya</div>
                  <div className="text-xs text-muted mt-1">{diasConNombre(diasSin)}: falta registrar qué hiciste esos días. Regístralo o avisa a tu encargado.</div>
                </div>
              ) : null;
            })()}
            {esCabo && (
              <div className="card" style={{ background: "rgba(228,178,63,.07)", border: "1px solid rgba(228,178,63,.25)", marginBottom: 12, display: "flex", alignItems: "center", justifyContent: "space-between", padding: "12px 14px" }}>
                <div>
                  <div className="text-sm font-bold"><Ic e="📋" /> Pase de lista</div>
                  <div className="text-xs text-muted">Registra los días de tus compañeros</div>
                </div>
                <button className="btn btn-accent btn-sm" onClick={() => onNav && onNav("pase-lista")}>Abrir</button>
              </div>
            )}
            <div className="big-question">¿Dónde trabajaste?</div>
            <div className="big-sub">Selecciona la parcela</div>
            {(() => { const u = ultimaDe(data.actividades, data.parcelas, session.id); return <IgualQueLaUltima ultima={u} onUsar={() => { setForm(f => ({ ...f, parcelaId: u.parcelaId, tipo: u.tipo })); setPaso(3); }} />; })()}
            {!gps
              ? <button className="btn btn-outline mb-3" onClick={obtenerGPS} disabled={gpsLoading}>{gpsLoading ? <><span className="spinner" />&nbsp;Localizando...</> : "Usar mi ubicación"}</button>
              : <div className="gps-chip mb-3"><Ic e="📍" /> {gps.simulado ? "Ubicación demo" : "GPS activo"} — más cercanas primero</div>}
            <BuscarEnLista lista={parcOrd} valor={busca} onCambio={setBusca} que="la parcela" />
            {parcOrd.filter(p => coincide(busca, p.nombre, subDeParcela(p, data.ranchos))).map(p => {
              const dist = gps ? distKm(gps.lat, gps.lng, p.lat, p.lng) : null;
              const sug = getSugerencia(p, mes);
              return (
                <div key={p.id} className={`parcela-card${form.parcelaId === p.id ? " active" : ""}`} onClick={() => { setForm(f => ({ ...f, parcelaId: p.id })); setPaso(2); }}>
                  {p.foto ? <Foto src={p.foto} className="parcela-thumb" alt="" /> : <div className="parcela-thumb-ph"><Ic e={p.emoji || "🗺️"} /></div>}
                  <div className="parcela-body">
                    <div className="pc-name">{p.nombre}</div>
                    <div className="pc-sub">{subDeParcela(p, data.ranchos)}</div>
                    <AvisoReentrada data={data} parcelaId={p.id} />
                    {sug && <div className="pc-tag"><Ic e="💡" /> {sug.actividad} este mes</div>}
                  </div>
                  {dist !== null && <div className="pc-dist"><span style={{ fontSize: 13, fontWeight: 800, color: "var(--accent)" }}>{dist < 1 ? `${Math.round(dist * 1000)}m` : `${dist.toFixed(1)}km`}</span><span style={{ fontSize: 10, color: "var(--muted)" }}>de aquí</span></div>}
                </div>
              );
            })}
            <button className="btn btn-ghost mt-2" style={{ color: "var(--muted)", fontSize: 13, width: "auto", padding: "8px 0" }} onClick={() => setFechaOpc(x => !x)}>{fechaOpc ? "▲ Ocultar" : "¿Es de otro día?"}</button>
            {fechaOpc && <input type="date" className="inp mt-2" value={form.fecha || today()} onChange={e => setForm(f => ({ ...f, fecha: e.target.value }))} max={today()} />}
          </>
        )}

        {paso === 2 && (
          <>
            <div className="big-question">¿Qué hiciste?</div>
            <div className="big-sub">En {parcelaSel?.nombre}</div>
            {sugerencia && (
              <div className="alert alert-green mb-3" style={{ cursor: "pointer" }} onClick={() => { setForm(f => ({ ...f, tipo: sugerencia.actividad })); setPaso(3); }}>
                <span className="alert-icon"><Ic e="💡" /></span>
                <div className="alert-body"><div className="alert-title">Sugerido para este mes</div><div className="alert-desc">Toca para elegir: {sugerencia.actividad} ({sugerencia.cultivo})</div></div>
              </div>
            )}
            <div className="act-grid">
              {tiposDisponibles.map(t => (
                <div key={t.label} className={`act-card${form.tipo === t.label ? " active" : ""}`} onClick={() => { setForm(f => ({ ...f, tipo: t.label })); setPaso(3); }}>
                  <span className="ac-icon"><Ic e={t.icon} /></span>
                  <span className="ac-name">{t.label}</span>
                  {sugerencia?.actividad === t.label && <span className="ac-sug"><Ic e="⭐" /> Sugerido</span>}
                </div>
              ))}
            </div>
            <button className="btn btn-outline mt-2" onClick={() => setPaso(1)}>‹ Atrás</button>
          </>
        )}

        {paso === 3 && (
          <>
            <div className="big-question">¿Cuántas horas?</div>
            <div className="big-sub">{form.tipo}</div>
            <div className="horas-display"><div className="horas-big">{form.horas_trab}</div><div className="horas-unit">horas</div></div>
            <HorasRapidas valor={form.horas_trab} onCambio={h => setForm(f => ({ ...f, horas_trab: h }))} />
            <input type="range" className="horas-slider mb-3" min="1" max="12" step="0.5" value={form.horas_trab} onChange={e => setForm(f => ({ ...f, horas_trab: parseFloat(e.target.value) }))} />
            <div className="divider" />
            {categoria === "tractorista" ? (
              <div className="form-group">
                <label className="form-label"><Ic e="🚜" /> ¿Qué tractor usaste?</label>
                <select className="inp" value={form.maquinariaId} onChange={e => setForm(f => ({ ...f, maquinariaId: e.target.value }))}>
                  <option value="">Seleccionar...</option>
                  {enUso(data.maquinaria).filter(m => m.tipo === "tractor" || m.tipo === "implemento").map(m => <option key={m.id} value={m.id}>{m.emoji} {m.nombre}</option>)}
                </select>
              </div>
            ) : categoria === "dronero" ? null : (
              <div className="form-group">
                <label className="form-label">Maquinaria (opcional)</label>
                <div className="pill-group">
                  <button className={`pill${!form.maquinariaId ? " active" : ""}`} onClick={() => setForm(f => ({ ...f, maquinariaId: "" }))}>No usé</button>
                  {enUso(data.maquinaria).map(m => <button key={m.id} className={`pill${form.maquinariaId === m.id ? " active" : ""}`} onClick={() => setForm(f => ({ ...f, maquinariaId: m.id }))}>{m.emoji} {m.nombre.split(" ").slice(0, 2).join(" ")}</button>)}
                </div>
              </div>
            )}
            {renderExtras()}
            {form.tipo === "Cosecha" && (
              <div className="card" style={{ background: "rgba(245,166,35,.06)", border: "1px solid rgba(245,166,35,.2)" }}>
                <div className="text-sm font-bold mb-3"><Ic e="🌾" /> ¿Cuánto cosechaste?</div>
                <div className="text-xs text-muted mb-3">Anota la cantidad que TÚ cosechaste. Se sumará con la de tus compañeros para el total de la parcela.</div>
                <div className="inp-row">
                  <div className="form-group" style={{ flex: 1 }}>
                    <label className="form-label">Cantidad</label>
                    <input type="number" className="inp" placeholder="0" value={form.cosechaCant} onChange={e => setForm(f => ({ ...f, cosechaCant: e.target.value }))} />
                  </div>
                  <div className="form-group" style={{ flex: "0 0 130px" }}>
                    <label className="form-label">Unidad</label>
                    <select className="inp" value={form.cosechaUnidad} onChange={e => setForm(f => ({ ...f, cosechaUnidad: e.target.value }))}>
                      {UNIDADES_COSECHA.map(u => <option key={u} value={u}>{u}</option>)}
                    </select>
                  </div>
                </div>
              </div>
            )}
            <div className="form-group">
              <label className="form-label">Hectáreas trabajadas (opcional)</label>
              <input type="number" className="inp" placeholder="¿Cuántas ha cubriste hoy?" value={form.hectareas_trab} onChange={e => setForm(f => ({ ...f, hectareas_trab: e.target.value }))} />
              <div className="text-xs text-muted mt-2" style={{ paddingLeft: 4 }}>Esto ayuda a medir el avance de la actividad en la parcela</div>
            </div>
            <div className="divider" />
            {categoria !== "dronero" && (
              <>
                <div className="card-title mb-2">¿Usaste insumos?</div>
                <div className="inp-row mb-2">
                  <select className="inp" value={insTmp.id} onChange={e => setInsTmp(x => ({ ...x, id: e.target.value }))}>
                    <option value="">Seleccionar...</option>
                    {data.inventario.map(i => <option key={i.id} value={i.id}>{i.emoji} {i.nombre} ({fmtN(i.existencia)} {i.unidad})</option>)}
                  </select>
                  <input type="number" className="inp" style={{ width: 80, flex: "0 0 80px" }} placeholder="Cant." value={insTmp.cantidad} onChange={e => setInsTmp(x => ({ ...x, cantidad: e.target.value }))} />
                  <button className="btn btn-accent btn-sm" style={{ flex: "0 0 auto" }} onClick={() => {
                    const inv = data.inventario.find(i => i.id === insTmp.id);
                    if (!inv || !insTmp.cantidad) return;
                    const qty = parseFloat(insTmp.cantidad);
                    setForm(f => ({ ...f, insumos: [...f.insumos, { id: inv.id, nombre: inv.nombre, emoji: inv.emoji, cantidad: qty, unidad: inv.unidad, costo: inv.costo_unit * qty }] }));
                    setInsTmp({ id: "", cantidad: "" });
                  }}>+</button>
                </div>
                {form.insumos.map((i, idx) => (
                  <div key={idx} className="ins-chip">
                    <span><Ic e={i.emoji} /></span>
                    <div className="ic-body"><div className="ic-name">{i.nombre}</div><div className="ic-qty">{i.cantidad} {i.unidad}</div></div>
                    <button className="ic-del" onClick={() => setForm(f => ({ ...f, insumos: f.insumos.filter((_, j) => j !== idx) }))}>✕</button>
                  </div>
                ))}
                <div className="divider" />
              </>
            )}
            <label className="form-label">Notas (opcional)</label>
            <textarea className="inp mb-3" placeholder="Algo que quieras reportar..." value={form.observaciones} onChange={e => setForm(f => ({ ...f, observaciones: e.target.value }))} />
            <div className="gap-row">
              <button className="btn btn-outline" style={{ flex: "0 0 auto", width: "auto", padding: "14px 20px" }} onClick={() => setPaso(2)}>‹</button>
              <button className="btn btn-accent" onClick={() => setPaso(4)}>Continuar →</button>
            </div>
          </>
        )}

        {paso === 4 && (
          <>
            <div className="big-question">¿Todo bien?</div>
            <div className="big-sub">Confirma tu registro</div>
            <div className="confirm-card">
              {[
                ["Parcela", parcelaSel?.nombre || "—"],
                ["Cultivo", parcelaSel?.cultivo || "—"],
                ["Actividad", form.tipo],
                ["Horas", `${form.horas_trab} horas`],
                form.tipo === "Cosecha" && form.cosechaCant && ["Cosechado", `${fmtN(parseFloat(form.cosechaCant))} ${form.cosechaUnidad}`],
                ["Fecha", fechaDicha(form.fecha || today())],
                form.maquinariaId && ["Equipo", data.maquinaria.find(m => m.id === form.maquinariaId)?.nombre || "—"],
                categoria === "tractorista" && form.extras.diesel_cargado && ["Diesel cargado", `${form.extras.diesel_cargado} L`],
                categoria === "tractorista" && form.extras.diesel_inicial && ["Nivel diesel", `${form.extras.diesel_inicial}→${form.extras.diesel_final || "?"} L`],
                categoria === "dronero" && form.extras.dronId && ["Dron", data.maquinaria.find(m => m.id === form.extras.dronId)?.nombre],
                categoria === "dronero" && form.extras.agroId && ["Aplicado", `${data.inventario.find(i => i.id === form.extras.agroId)?.nombre} (${form.extras.agro_qty} ${data.inventario.find(i => i.id === form.extras.agroId)?.unidad})`],
                categoria === "dronero" && (form.extras.gas_camioneta || form.extras.gas_generador) && ["Gasolina", `${(parseFloat(form.extras.gas_camioneta) || 0) + (parseFloat(form.extras.gas_generador) || 0)} L total`],
                form.insumos.length > 0 && ["Insumos", form.insumos.map(i => `${i.nombre} (${i.cantidad})`).join(", ")],
                form.observaciones && ["Notas", form.observaciones],
              ].filter(Boolean).map(([l, v]) => (
                <div key={l} className="confirm-row"><span className="cr-label">{l}</span><span className="cr-val">{v}</span></div>
              ))}
            </div>
            {!online && <div className="alert alert-gold mb-3"><span className="alert-icon"><Ic e="📵" /></span><div className="alert-body"><div className="alert-title">Sin conexión</div><div className="alert-desc">Se guarda localmente y se sincroniza al volver el internet</div></div></div>}
            <div className="gap-row">
              <button className="btn btn-outline" style={{ flex: "0 0 auto", width: "auto", padding: "14px 20px" }} onClick={() => setPaso(3)}>‹</button>
              <button className="btn btn-accent" onClick={enviar}>✓ {online ? "Enviar" : "Guardar offline"}</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

/* ════════════ TRABAJADOR — HISTORIAL (sin costos) ════════════ */
export function TrabHistorial({ data, add, upd, session, onLogout }) {
  // Lo que hizo, de donde esté registrado: lo que él tecleó, la tabla del día y la raya (23 dic).
  const misActs = useMemo(() => trabajosDe(session.id, { actividades: data.actividadesContables || data.actividades, eventos: data.eventos }), [session.id, data.actividadesContables, data.actividades, data.eventos]);
  const [cuantas, setCuantas] = useState(40), misDias = new Set(misActs.map(a => a.fecha)).size, misHoras = misActs.reduce((s, a) => s + (a.horas_trab || 0), 0);
  const misTareas = (data.tareas || []).filter(t => t.asignadoA === session.id).sort((a, b) => {
    if (a.estado !== b.estado) return a.estado === "pendiente" ? -1 : 1;
    return b.fecha.localeCompare(a.fecha);
  });
  const pendientes = misTareas.filter(t => t.estado === "pendiente");
  // Resumen de días y raya
  const yo = data.trabajadores.find(t => t.id === session.id);
  // LO MISMO QUE VE QUIEN PAGA. Antes aquí salía «pase de lista × sueldo», de toda la vida y sin restar lo ya pagado:
  // el trabajador veía $0 con dos actividades registradas, o un acumulado que nadie le debía. Ahora es la cuenta de
  // Pagos al personal, de esta semana: lo que corresponde, lo entregado y lo que falta.
  const semMia = (() => {
    const { ini, fin } = rangoSemanaNomina(0);
    if (!yo) return { ini, fin, corresponde: 0, trabajados: 0, entregado: 0, pendiente: 0 };
    const mo = manoDeObra(data.eventos || [], quienesChecan(data), { desde: ini, hasta: fin, hoy: today(), ahora: new Date().toISOString() });
    const sem = semanaDe({ trabajador: yo, desde: ini, hasta: fin, hoy: today(), devengado: mo.devengado, actividades: data.actividadesContables || data.actividades || [], ausencias: ausenciasDe(data.eventos || [], { desde: ini, hasta: fin }), asistencia: data.asistencia || [], modo: "checador" });
    // Lo de la app y lo que ya venía pagado en la raya de Excel (con lo que abonó a su préstamo, que ya no se le debe).
    const enRaya = pagadoConLaRaya(data, { desde: ini, hasta: fin }).por.get(yo.id), entregado = sumarDinero(pagosA(data.eventos || [], { tipo: "trabajador", id: yo.id, nombre: yo.nombre }, { desde: ini, hasta: fin }).concat(enRaya?.pagos || []).map(x => x.datos.monto || 0));
    const corresponde = sumarDinero(sem.corresponde, enRaya?.toco || 0);
    return { ini, fin, corresponde, trabajados: sem.trabajados + new Set((enRaya?.trabajos || []).map(x => x.fecha)).size, entregado, pendiente: sumarDinero(corresponde, -entregado, -(enRaya?.abono || 0)) };
  })();
  const bonosMios = (data.bonificaciones || []).filter(b => b.trabajadorId === session.id).reduce((s, b) => s + (b.monto || 0), 0);
  const prestamosMios = vivos(data.prestamos).filter(p => p.trabajadorId === session.id && p.estado === "activo")
    .reduce((s, p) => s + ((p.monto || 0) - (p.abonado || 0)), 0);
  return (
    <div>
      <div className="top-bar"><h2>Mis Días</h2><button className="btn btn-outline btn-sm" onClick={onLogout}>Salir</button></div>
      <div className="section-pad">
        {/* Resumen de raya — lo que más le importa al trabajador */}
        <div className="card" style={{ background: "rgba(228,178,63,.08)", border: "1px solid rgba(228,178,63,.25)" }}>
          <div className="stat-label">Esta semana me corresponde</div>
          <div style={{ fontSize: 32, fontWeight: 800, fontFamily: "'Plus Jakarta Sans',sans-serif", color: "var(--accent)" }}>{fmt(semMia.corresponde)}</div>
          <div className="text-sm text-muted mt-1">{semMia.trabajados}{enPlural(" día(s) trabajado(s) · ", semMia.trabajados)}{periodoCorto(semMia.ini, semMia.fin)}</div>
          <div className="flex-b text-sm mt-2" style={{ paddingTop: 8, borderTop: "1px solid var(--border)" }}><span className="text-muted">Ya me entregaron</span><span className="font-bold">{fmt(semMia.entregado)}</span></div>
          <div className="flex-b text-sm" style={{ marginTop: 4 }}><span className="text-muted">Falta por entregar</span><span className="font-bold">{fmt(Math.max(0, semMia.pendiente))}</span></div>
          <div className="text-xs text-muted" style={{ marginTop: 6 }}>Sale de lo registrado (checador, actividades y permisos pagados). Es la misma cuenta que ve quien paga; si algo no cuadra, díselo a tu encargado.</div>
          {bonosMios > 0 && <div className="flex-b text-sm mt-2" style={{ paddingTop: 8, borderTop: "1px solid var(--border)" }}><span className="text-muted">Bonos ganados</span><span className="font-bold" style={{ color: "var(--safe)" }}>+{fmt(bonosMios)}</span></div>}
          {prestamosMios > 0 && <div className="flex-b text-sm" style={{ marginTop: 4 }}><span className="text-muted">Préstamos por pagar</span><span className="font-bold" style={{ color: "var(--red)" }}>−{fmt(prestamosMios)}</span></div>}
        </div>
        {misTareas.length > 0 && (
          <div className="card" style={{ borderColor: pendientes.length > 0 ? "var(--accent)" : "var(--border)" }}>
            <div className="flex-b mb-2">
              <span className="card-title" style={{ marginBottom: 0 }}>Tareas asignadas</span>
              {pendientes.length > 0 && <span className="badge badge-gold">{pendientes.length}{enPlural(" pendiente(s)", pendientes.length)}</span>}
            </div>
            {misTareas.map(t => {
              const p = data.parcelas.find(x => x.id === t.parcelaId);
              return (
                <div key={t.id} style={{ borderBottom: "1px solid var(--border)", padding: "10px 0" }}>
                  <div className="flex-b">
                    <span className={`badge badge-${t.prioridad === "alta" ? "red" : t.prioridad === "media" ? "gold" : "green"}`}>{t.prioridad}</span>
                    {t.estado === "completada" && <span className="badge badge-green">✓ Completada</span>}
                  </div>
                  <div className="font-bold text-sm" style={{ marginTop: 6 }}>{t.titulo}</div>
                  {t.detalle && <div className="text-xs text-muted" style={{ marginTop: 3 }}>{t.detalle}</div>}
                  {p && <div className="text-xs text-accent" style={{ marginTop: 3 }}><Ic e="📍" /> {p.nombre}</div>}
                  {t.estado === "pendiente" && (
                    <button className="btn btn-accent btn-sm mt-2" style={{ width: "100%" }} onClick={() => upd("tareas", { ...t, estado: "completada", completadaPor: { id: session.id, nombre: session.nombre, rol: session.role }, completadaEn: new Date().toISOString() })}>Marcar como hecha</button>
                  )}
                </div>
              );
            })}
          </div>
        )}
        <div className="stat-row">
          <div className="stat-card"><div className="stat-label">Días con trabajo registrado</div><div className="stat-val">{misDias}</div></div>
          {misHoras > 0 ? <div className="stat-card"><div className="stat-label">Horas anotadas</div><div className="stat-val">{Math.round(misHoras * 10) / 10}</div></div> : <div className="stat-card"><div className="stat-label">Trabajos</div><div className="stat-val">{misActs.length}</div></div>}
        </div>
        {misActs.length === 0 && <div className="text-muted text-sm" style={{ textAlign: "center", padding: "32px 0" }}>Aún no tienes actividades registradas</div>}
        {misActs.slice(0, cuantas).map(a => {
          const p = data.parcelas.find(x => x.id === a.parcelaId);
          return (
            <div key={a.id} className="list-item">
              <div className="li-icon"><Ic e={p?.foto ? <Foto src={p.foto} alt="" /> : p?.emoji || "🌿"} /></div>
              <div className="li-body">
                <div className="li-title">{a.tipo}</div>
                <div className="li-sub">{[lugarDeActividad(a, () => p?.nombre), fechaCorta(a.fecha), a.horas_trab ? `${a.horas_trab} h` : ""].filter(Boolean).join(" · ")}</div>
                {a.observaciones && <div className="li-sub">"{a.observaciones}"</div>}
              </div>
              <div className="li-right"><span className="badge badge-green">✓ Registrado</span></div>
            </div>
          );
        })}
        {misActs.length > cuantas && <button className="btn btn-outline mt-2" onClick={() => setCuantas(n => n + 40)}>Ver más ({misActs.length - cuantas})</button>}
      </div>
    </div>
  );
}

/* ════════════ REPORTAR INCIDENCIA ════════════ */
export function TrabReporte({ data, add, session, onLogout }) {
  const [tipo, setTipo] = useState("equipo");
  const [prioridad, setPrioridad] = useState("media");
  const [desc, setDesc] = useState("");
  const [enviado, setEnviado] = useState(false);
  const enviar = () => {
    if (!desc.trim()) { avisar("Describe el problema"); return; }
    add("incidencias", { id: `inc${unico()}`, fecha: today(), trabajadorId: session.id, tipo, desc, estado: "pendiente", prioridad });
    setEnviado(true);
    setTimeout(() => { setEnviado(false); setDesc(""); setTipo("equipo"); setPrioridad("media"); }, 2500);
  };
  if (enviado) return <div className="success-screen"><div className="success-circle"><Ic e="📬" /></div><div className="success-title">Reporte enviado</div><div className="success-sub">El administrador lo revisará pronto</div></div>;
  return (
    <div>
      <div className="top-bar"><h2>Reportar</h2><button className="btn btn-outline btn-sm" onClick={onLogout}>Salir</button></div>
      <div className="reg-step">
        <div className="big-question">¿Qué pasó?</div>
        <div className="big-sub">Reporta un problema al administrador</div>
        <div className="option-grid mb-3">
          {[["equipo", "🔧", "Equipo"], ["seguridad", "⛑️", "Seguridad"], ["cultivo", "🌿", "Cultivo"], ["otro", "💬", "Otro"]].map(([v, ic, lb]) => (
            <div key={v} className={`option-card${tipo === v ? " active" : ""}`} onClick={() => setTipo(v)}>
              <span className="oc-icon"><Ic e={ic} /></span><span className="oc-label">{lb}</span>
            </div>
          ))}
        </div>
        <label className="form-label">Prioridad</label>
        <div className="pill-group">
          {[["alta", "Alta"], ["media", "Media"], ["baja", "Baja"]].map(([v, lb]) => (
            <button key={v} className={`pill${prioridad === v ? " active" : ""}`} onClick={() => setPrioridad(v)}>{lb}</button>
          ))}
        </div>
        <div className="form-group"><label className="form-label">Descripción</label><textarea className="inp" style={{ minHeight: 130 }} placeholder="Describe lo que pasó..." value={desc} onChange={e => setDesc(e.target.value)} /></div>
        <button className="btn btn-accent" onClick={enviar}>Enviar Reporte →</button>
      </div>
    </div>
  );
}

/* ════════════ CUADRILLA — REGISTRO DE JORNADA ════════════ */
export function CuadrillaReg({ data, add, upd, setInv, session, online, onLogout }) {
  const [busca, setBusca] = useState("");
  const [paso, setPaso] = useState(1);
  const FORM0 = { parcelaId: "", tipo: "", modalidad: "jornal", tarifa: 0, unidades: 0, personas: session.miembros || 1, insumos: [], observaciones: "", fecha: null, flete: session.flete_dia || 0, cosechaCant: "", cosechaUnidad: "kg", hectareas_trab: "" };
  const [form, setForm] = useState(FORM0);
  const [insTmp, setInsTmp] = useState({ id: "", cantidad: "" });
  const [enviado, setEnviado] = useState(false);
  const [gps, setGps] = useState(null);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [fechaOpc, setFechaOpc] = useState(false);
  const tiposAct = [
    { label: "Siembra", icon: "🌱" }, { label: "Cosecha", icon: "🌾" }, { label: "Deshierbe", icon: "🌿" },
    { label: "Fertilización", icon: "🧪" }, { label: "Control de plagas", icon: "🧴" }, { label: "Limpieza", icon: "✨" },
    { label: "Empaque", icon: "📦" }, { label: "Otro", icon: "📝" },
  ];
  const calcMO = () => form.modalidad === "jornal" ? form.personas * form.tarifa + form.flete : form.modalidad === "tarea" ? form.tarifa + form.flete : form.tarifa * form.unidades + form.flete;
  const parcelaSel = data.parcelas.find(p => p.id === form.parcelaId);
  const sugerencia = parcelaSel ? getSugerencia(parcelaSel, mesActual()) : null;
  const obtenerGPS = () => {
    setGpsLoading(true);
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        pos => { setGps({ lat: pos.coords.latitude, lng: pos.coords.longitude }); setGpsLoading(false); },
        () => { setGps({ lat: 29.090, lng: -111.043, simulado: true }); setGpsLoading(false); },
        { timeout: 5000 }
      );
    } else { setGps({ lat: 29.090, lng: -111.043, simulado: true }); setGpsLoading(false); }
  };
  const parcOrd = (gps ? [...data.parcelas].sort((a, b) => distKm(gps.lat, gps.lng, a.lat, a.lng) - distKm(gps.lat, gps.lng, b.lat, b.lng)) : data.parcelas).filter(p => p && p.activo !== false);

  const yaRegistrado = yaEstaEnCuadrillas(data.eventos, session.id, form.fecha || today());
  const enviar = () => {
    // Una sola fuente por día: si el encargado ya los registró en Cuadrillas,
    // aquí no se captura otra vez. (Y si aun así llegaran dos, por capturarse
    // sin señal en aparatos distintos, la cuenta toma sólo el de Cuadrillas.)
    if (yaRegistrado) { avisar("El trabajo de ese día ya está registrado por el encargado. No se registra dos veces: su pago sale de ese registro."); return; }
    const mo = calcMO();
    const costoIns = form.insumos.reduce((s, i) => s + i.costo, 0);
    const actId = `a${unico()}`;
    const _sb = siembraEnFecha(data, form.parcelaId, form.fecha || today());
    add("actividades", {
      id: actId, fecha: form.fecha || today(), parcelaId: form.parcelaId, tipo: form.tipo,
      siembraId: _sb?.id || null,
      registradoPor: { tipo: "cuadrilla", id: session.id }, maquinariaId: null, horas_maq: 0, horas_trab: 8,
      insumos: form.insumos, costoMO: mo, costoMaq: 0, costoInsumos: costoIns, costoTotal: mo + costoIns,
      observaciones: form.observaciones, flete: form.flete, modalidadPago: form.modalidad,
      cuadrilla_tarifa: form.tarifa, cuadrilla_unidades: form.unidades, cuadrilla_personas: form.personas, extras: {},
      hectareas_trab: parseFloat(form.hectareas_trab) || 0,
      cosecha: form.tipo === "Cosecha" ? { cantidad: parseFloat(form.cosechaCant) || 0, unidad: form.cosechaUnidad } : null,
    });
    if (form.tipo === "Cosecha" && parseFloat(form.cosechaCant) > 0) {
      registrarCosecha(data, add, upd, {
        parcelaId: form.parcelaId, cantidad: form.cosechaCant, unidad: form.cosechaUnidad,
        registradoPor: { tipo: "cuadrilla", id: session.id }, fecha: form.fecha || today(),
        nota: form.observaciones, actividadId: actId,
      });
    }
    form.insumos.forEach(i => setInv(i.id, -i.cantidad, null, { parcelaId: form.parcelaId, fecha: form.fecha || today() }));
    setEnviado(true);
    setTimeout(() => { setEnviado(false); setPaso(1); setForm(FORM0); setGps(null); }, 2800);
  };

  if (enviado) return <div className="success-screen"><div className="success-circle">✓</div><div className="success-title">¡Registrado!</div><div className="success-sub">{!online ? "Guardado offline — se sincronizará pronto" : `Jornada de ${session.nombre}`}</div></div>;

  return (
    <div>
      <div className="top-bar">
        <h2>Cuadrilla</h2>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          {!online && <span style={{ fontSize: 11, color: "var(--red)", fontWeight: 700 }}><Ic e="📵" /></span>}
          <span className="text-xs text-muted">{session.nombre.split(" ")[0]}</span>
          <button className="btn btn-outline btn-sm" onClick={onLogout}>Salir</button>
        </div>
      </div>
      <div className="reg-step">
        <div className="step-indicator">{[1, 2, 3, 4].map(i => <div key={i} className={`step-dot${i <= paso ? " done" : ""}`} />)}</div>
        {yaRegistrado && <div className="card" style={{ borderColor: "var(--gold)" }}><div className="text-sm"><b>Su trabajo de ese día ya está registrado por el encargado.</b> No hace falta capturarlo aquí, y no se guarda dos veces.</div></div>}

        {paso === 1 && (
          <>
            <div className="big-question">¿En qué parcela?</div>
            <div className="big-sub">Selecciona dónde trabajaron</div>
            {!gps
              ? <button className="btn btn-outline mb-3" onClick={obtenerGPS} disabled={gpsLoading}>{gpsLoading ? <><span className="spinner" />&nbsp;Localizando...</> : "Usar ubicación"}</button>
              : <div className="gps-chip mb-3"><Ic e="📍" /> {gps.simulado ? "Ubicación demo" : "GPS activo"}</div>}
            <BuscarEnLista lista={parcOrd} valor={busca} onCambio={setBusca} que="la parcela" />
            {parcOrd.filter(p => coincide(busca, p.nombre, subDeParcela(p, data.ranchos))).map(p => {
              const dist = gps ? distKm(gps.lat, gps.lng, p.lat, p.lng) : null;
              const sug = getSugerencia(p, mesActual());
              return (
                <div key={p.id} className={`parcela-card${form.parcelaId === p.id ? " active" : ""}`} onClick={() => { setForm(f => ({ ...f, parcelaId: p.id })); setPaso(2); }}>
                  {p.foto ? <Foto src={p.foto} className="parcela-thumb" alt="" /> : <div className="parcela-thumb-ph"><Ic e={p.emoji || "🗺️"} /></div>}
                  <div className="parcela-body">
                    <div className="pc-name">{p.nombre}</div>
                    <div className="pc-sub">{subDeParcela(p, data.ranchos)}</div>
                    <AvisoReentrada data={data} parcelaId={p.id} />
                    {sug && <div className="pc-tag"><Ic e="💡" /> {sug.actividad} este mes</div>}
                  </div>
                  {dist !== null && <div className="pc-dist"><span style={{ fontSize: 13, fontWeight: 800, color: "var(--accent)" }}>{dist < 1 ? `${Math.round(dist * 1000)}m` : `${dist.toFixed(1)}km`}</span></div>}
                </div>
              );
            })}
            <button className="btn btn-ghost mt-2" style={{ color: "var(--muted)", fontSize: 13, width: "auto", padding: "8px 0" }} onClick={() => setFechaOpc(x => !x)}>{fechaOpc ? "▲ Ocultar" : "¿Es de otro día?"}</button>
            {fechaOpc && <input type="date" className="inp mt-2" value={form.fecha || today()} onChange={e => setForm(f => ({ ...f, fecha: e.target.value }))} max={today()} />}
          </>
        )}

        {paso === 2 && (
          <>
            <div className="big-question">¿Qué actividad?</div>
            <div className="big-sub">En {parcelaSel?.nombre}</div>
            {sugerencia && (
              <div className="alert alert-green mb-3" style={{ cursor: "pointer" }} onClick={() => { setForm(f => ({ ...f, tipo: sugerencia.actividad })); setPaso(3); }}>
                <span className="alert-icon"><Ic e="💡" /></span>
                <div className="alert-body"><div className="alert-title">Sugerido: {sugerencia.actividad}</div><div className="alert-desc">Según el ciclo de {sugerencia.cultivo}</div></div>
              </div>
            )}
            <div className="act-grid">
              {tiposAct.map(t => (
                <div key={t.label} className={`act-card${form.tipo === t.label ? " active" : ""}`} onClick={() => { setForm(f => ({ ...f, tipo: t.label })); setPaso(3); }}>
                  <span className="ac-icon"><Ic e={t.icon} /></span>
                  <span className="ac-name">{t.label}</span>
                  {sugerencia?.actividad === t.label && <span className="ac-sug"><Ic e="⭐" /> Sugerido</span>}
                </div>
              ))}
            </div>
            <button className="btn btn-outline mt-2" onClick={() => setPaso(1)}>‹ Atrás</button>
          </>
        )}

        {paso === 3 && (
          <>
            <div className="big-question">¿Cómo se paga?</div>
            <div className="big-sub">Elige la modalidad de pago</div>
            <div className="option-grid mb-3">
              {[["jornal", "💼", "Por día", "Por persona"], ["tarea", "📋", "Por tarea", "Monto fijo"], ["caja", "📦", "Por caja", "Por unidad"]].map(([v, ic, lb, sb]) => (
                <div key={v} className={`option-card${form.modalidad === v ? " active" : ""}`} onClick={() => setForm(f => ({ ...f, modalidad: v }))}>
                  <span className="oc-icon"><Ic e={ic} /></span><span className="oc-label">{lb}</span><span className="oc-sub">{sb}</span>
                </div>
              ))}
            </div>
            {form.modalidad === "jornal" && (
              <div style={{ background: "var(--card2)", border: "1.5px solid var(--border)", borderRadius: 14, padding: 16, marginBottom: 14 }}>
                <div className="form-label mb-2">Personas que trabajaron</div>
                <div className="num-input-big mb-3">
                  <button className="num-btn" onClick={() => setForm(f => ({ ...f, personas: Math.max(1, f.personas - 1) }))}>−</button>
                  <span className="num-val">{form.personas}</span>
                  <button className="num-btn" onClick={() => setForm(f => ({ ...f, personas: f.personas + 1 }))}>+</button>
                </div>
                <div className="form-label mb-2">Tarifa por persona</div>
                <input type="number" className="inp" value={form.tarifa || ""} onChange={e => setForm(f => ({ ...f, tarifa: parseFloat(e.target.value) || 0 }))} placeholder="$0" />
              </div>
            )}
            {form.modalidad === "tarea" && (
              <div style={{ background: "var(--card2)", border: "1.5px solid var(--border)", borderRadius: 14, padding: 16, marginBottom: 14 }}>
                <div className="form-label mb-2">Monto total de la tarea</div>
                <input type="number" className="inp" value={form.tarifa || ""} onChange={e => setForm(f => ({ ...f, tarifa: parseFloat(e.target.value) || 0 }))} placeholder="$0" />
              </div>
            )}
            {form.modalidad === "caja" && (
              <div style={{ background: "var(--card2)", border: "1.5px solid var(--border)", borderRadius: 14, padding: 16, marginBottom: 14 }}>
                <div className="form-label mb-2">Precio por caja / unidad</div>
                <input type="number" className="inp mb-3" value={form.tarifa || ""} onChange={e => setForm(f => ({ ...f, tarifa: parseFloat(e.target.value) || 0 }))} placeholder="$0" />
                <div className="form-label mb-2">Cajas producidas</div>
                <div className="num-input-big">
                  <button className="num-btn" onClick={() => setForm(f => ({ ...f, unidades: Math.max(0, f.unidades - 1) }))}>−</button>
                  <span className="num-val">{form.unidades}</span>
                  <button className="num-btn" onClick={() => setForm(f => ({ ...f, unidades: f.unidades + 1 }))}>+</button>
                </div>
              </div>
            )}
            <div className="form-group"><label className="form-label">Flete de la cuadrilla</label><input type="number" className="inp" value={form.flete || ""} onChange={e => setForm(f => ({ ...f, flete: parseFloat(e.target.value) || 0 }))} placeholder={`Sugerido: $${session.flete_dia}`} /></div>
            {form.tipo === "Cosecha" && (
              <div className="card" style={{ background: "rgba(245,166,35,.06)", border: "1px solid rgba(245,166,35,.2)" }}>
                <div className="text-sm font-bold mb-3"><Ic e="🌾" /> ¿Cuánto se cosechó?</div>
                <div className="text-xs text-muted mb-3">Cantidad total cosechada por la cuadrilla. Se suma al total de la parcela.</div>
                <div className="inp-row">
                  <div className="form-group" style={{ flex: 1 }}>
                    <label className="form-label">Cantidad</label>
                    <input type="number" className="inp" placeholder="0" value={form.cosechaCant} onChange={e => setForm(f => ({ ...f, cosechaCant: e.target.value }))} />
                  </div>
                  <div className="form-group" style={{ flex: "0 0 130px" }}>
                    <label className="form-label">Unidad</label>
                    <select className="inp" value={form.cosechaUnidad} onChange={e => setForm(f => ({ ...f, cosechaUnidad: e.target.value }))}>
                      {UNIDADES_COSECHA.map(u => <option key={u} value={u}>{u}</option>)}
                    </select>
                  </div>
                </div>
              </div>
            )}
            <div className="form-group">
              <label className="form-label">Hectáreas trabajadas (opcional)</label>
              <input type="number" className="inp" placeholder="¿Cuántas ha cubrió la cuadrilla?" value={form.hectareas_trab} onChange={e => setForm(f => ({ ...f, hectareas_trab: e.target.value }))} />
              <div className="text-xs text-muted mt-2" style={{ paddingLeft: 4 }}>Ayuda a medir el avance de la actividad en la parcela</div>
            </div>
            <label className="form-label">Insumos usados (opcional)</label>
            <div className="inp-row mb-2">
              <select className="inp" value={insTmp.id} onChange={e => setInsTmp(x => ({ ...x, id: e.target.value }))}>
                <option value="">Seleccionar...</option>
                {data.inventario.map(i => <option key={i.id} value={i.id}>{i.emoji} {i.nombre}</option>)}
              </select>
              <input type="number" className="inp" style={{ width: 80, flex: "0 0 80px" }} placeholder="Cant." value={insTmp.cantidad} onChange={e => setInsTmp(x => ({ ...x, cantidad: e.target.value }))} />
              <button className="btn btn-accent btn-sm" style={{ flex: "0 0 auto" }} onClick={() => {
                const inv = data.inventario.find(i => i.id === insTmp.id);
                if (!inv || !insTmp.cantidad) return;
                const qty = parseFloat(insTmp.cantidad);
                setForm(f => ({ ...f, insumos: [...f.insumos, { id: inv.id, nombre: inv.nombre, emoji: inv.emoji, cantidad: qty, unidad: inv.unidad, costo: inv.costo_unit * qty }] }));
                setInsTmp({ id: "", cantidad: "" });
              }}>+</button>
            </div>
            {form.insumos.map((i, idx) => (
              <div key={idx} className="ins-chip">
                <span><Ic e={i.emoji} /></span>
                <div className="ic-body"><div className="ic-name">{i.nombre}</div><div className="ic-qty">{i.cantidad} {i.unidad}</div></div>
                <button className="ic-del" onClick={() => setForm(f => ({ ...f, insumos: f.insumos.filter((_, j) => j !== idx) }))}>✕</button>
              </div>
            ))}
            <textarea className="inp mt-2 mb-3" placeholder="Notas (opcional)..." value={form.observaciones} onChange={e => setForm(f => ({ ...f, observaciones: e.target.value }))} />
            <div className="gap-row">
              <button className="btn btn-outline" style={{ flex: "0 0 auto", width: "auto", padding: "14px 20px" }} onClick={() => setPaso(2)}>‹</button>
              <button className="btn btn-accent" onClick={() => setPaso(4)}>Continuar →</button>
            </div>
          </>
        )}

        {paso === 4 && (
          <>
            <div className="big-question">¿Todo bien?</div>
            <div className="big-sub">Confirma la jornada</div>
            <div className="confirm-card">
              {[
                ["Parcela", parcelaSel?.nombre || "—"],
                ["Cultivo", parcelaSel?.cultivo || "—"],
                ["Actividad", form.tipo],
                ["Pago", form.modalidad === "jornal" ? `${form.personas} personas × $${form.tarifa}` : form.modalidad === "tarea" ? `Tarea: $${form.tarifa}` : `${form.unidades} cajas × $${form.tarifa}`],
                ["Flete", form.flete > 0 ? `$${form.flete}` : "Sin flete"],
                form.tipo === "Cosecha" && form.cosechaCant && ["Cosechado", `${fmtN(parseFloat(form.cosechaCant))} ${form.cosechaUnidad}`],
                ["Fecha", fechaDicha(form.fecha || today())],
                form.insumos.length > 0 && ["Insumos", form.insumos.map(i => `${i.nombre} (${i.cantidad})`).join(", ")],
                form.observaciones && ["Notas", form.observaciones],
              ].filter(Boolean).map(([l, v]) => (
                <div key={l} className="confirm-row"><span className="cr-label">{l}</span><span className="cr-val">{v}</span></div>
              ))}
            </div>
            {!online && <div className="alert alert-gold mb-3"><span className="alert-icon"><Ic e="📵" /></span><div className="alert-body"><div className="alert-title">Sin conexión</div><div className="alert-desc">Se sincronizará automáticamente al volver el internet</div></div></div>}
            <div className="gap-row">
              <button className="btn btn-outline" style={{ flex: "0 0 auto", width: "auto", padding: "14px 20px" }} onClick={() => setPaso(3)}>‹</button>
              <button className="btn btn-accent" onClick={enviar}>✓ {online ? "Enviar" : "Guardar offline"}</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

/* ════════════ CUADRILLA — HISTORIAL ════════════ */
export function CuadHistorial({ data, upd, session, onLogout }) {
  const acts = data.actividades.filter(a => a.registradoPor?.id === session.id && a.registradoPor?.tipo === "cuadrilla").sort((a, b) => b.fecha.localeCompare(a.fecha));
  const misTareas = (data.tareas || []).filter(t => t.asignadoA === session.id).sort((a, b) => {
    if (a.estado !== b.estado) return a.estado === "pendiente" ? -1 : 1;
    return b.fecha.localeCompare(a.fecha);
  });
  const pendientes = misTareas.filter(t => t.estado === "pendiente");
  return (
    <div>
      <div className="top-bar"><h2>Historial</h2><button className="btn btn-outline btn-sm" onClick={onLogout}>Salir</button></div>
      <div className="section-pad">
        {misTareas.length > 0 && (
          <div className="card" style={{ borderColor: pendientes.length > 0 ? "var(--accent)" : "var(--border)" }}>
            <div className="flex-b mb-2">
              <span className="card-title" style={{ marginBottom: 0 }}>Tareas asignadas</span>
              {pendientes.length > 0 && <span className="badge badge-gold">{pendientes.length}{enPlural(" pendiente(s)", pendientes.length)}</span>}
            </div>
            {misTareas.map(t => {
              const p = data.parcelas.find(x => x.id === t.parcelaId);
              return (
                <div key={t.id} style={{ borderBottom: "1px solid var(--border)", padding: "10px 0" }}>
                  <div className="flex-b">
                    <span className={`badge badge-${t.prioridad === "alta" ? "red" : t.prioridad === "media" ? "gold" : "green"}`}>{t.prioridad}</span>
                    {t.estado === "completada" && <span className="badge badge-green">✓ Completada</span>}
                  </div>
                  <div className="font-bold text-sm" style={{ marginTop: 6 }}>{t.titulo}</div>
                  {t.detalle && <div className="text-xs text-muted" style={{ marginTop: 3 }}>{t.detalle}</div>}
                  {p && <div className="text-xs text-accent" style={{ marginTop: 3 }}><Ic e="📍" /> {p.nombre}</div>}
                  {t.estado === "pendiente" && (
                    <button className="btn btn-accent btn-sm mt-2" style={{ width: "100%" }} onClick={() => upd("tareas", { ...t, estado: "completada", completadaPor: { id: session.id, nombre: session.nombre, rol: session.role }, completadaEn: new Date().toISOString() })}>Marcar como hecha</button>
                  )}
                </div>
              );
            })}
          </div>
        )}
        <div className="stat-row"><div className="stat-card wide"><div className="stat-label">Jornadas registradas</div><div className="stat-val">{acts.length}</div></div></div>
        {acts.length === 0 && <div className="text-muted text-sm" style={{ textAlign: "center", padding: "32px 0" }}>Aún no hay jornadas registradas</div>}
        {acts.map(a => {
          const p = data.parcelas.find(x => x.id === a.parcelaId);
          const mod = a.modalidadPago === "jornal" ? `${a.cuadrilla_personas} personas` : a.modalidadPago === "caja" ? `${a.cuadrilla_unidades} cajas` : "Por tarea";
          return (
            <div key={a.id} className="list-item">
              <div className="li-icon"><Ic e={p?.foto ? <Foto src={p.foto} alt="" /> : p?.emoji || "👥"} /></div>
              <div className="li-body">
                <div className="li-title">{a.tipo}</div>
                <div className="li-sub">{p?.nombre} · {fechaDicha(a.fecha)} · {mod}</div>
              </div>
              <div className="li-right"><span className="badge badge-green">✓ Registrado</span></div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ════════════ EXTERNO — REGISTRO DE ACTIVIDAD ════════════ */
export function ExternoReg({ data, add, setInv, session, online, onLogout }) {
  const [paso, setPaso] = useState(1);
  // Lo que se le sugiere: lo acordado con él (su ficha) o la base del rancho. Sin ninguno, el campo va vacío.
  const tarifaBase = Number(session.sueldo_dia) || Number(ajusteVigente(data.eventos || [], "tarifa_externo_dia").valor) || "";
  const FORM0 = { parcelaId: "", tipo: "", modalidad: "jornal", tarifa: tarifaBase, unidades: 0, insumos: [], observaciones: "", fecha: null, hectareas_trab: "" };
  const [form, setForm] = useState(FORM0);
  // Los registros (y con ellos la base del rancho) pueden llegar después de abrir la pantalla: si el pago sigue vacío, se sugiere en cuanto se sabe.
  useEffect(() => { if (tarifaBase !== "") setForm(f => (f.tarifa === "" ? { ...f, tarifa: tarifaBase } : f)); }, [tarifaBase]);
  const [insTmp, setInsTmp] = useState({ id: "", cantidad: "" });
  const [enviado, setEnviado] = useState(false);
  const [gps, setGps] = useState(null);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [fechaOpc, setFechaOpc] = useState(false);
  const tiposAct = [
    { label: "Siembra", icon: "🌱" }, { label: "Cosecha", icon: "🌾" }, { label: "Deshierbe", icon: "🌿" },
    { label: "Fertilización", icon: "🧪" }, { label: "Control de plagas", icon: "🧴" }, { label: "Limpieza", icon: "✨" },
    { label: "Riego", icon: "💧" }, { label: "Preparación de suelo", icon: "🚜" }, { label: "Otro", icon: "📝" },
  ];
  const calcMO = () => form.modalidad === "jornal" ? form.tarifa : form.modalidad === "tarea" ? form.tarifa : form.tarifa * form.unidades;
  const parcelaSel = data.parcelas.find(p => p.id === form.parcelaId);
  const sugerencia = parcelaSel ? getSugerencia(parcelaSel, mesActual()) : null;
  const obtenerGPS = () => {
    setGpsLoading(true);
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        pos => { setGps({ lat: pos.coords.latitude, lng: pos.coords.longitude }); setGpsLoading(false); },
        () => { setGps({ lat: 29.090, lng: -111.043, simulado: true }); setGpsLoading(false); },
        { timeout: 5000 }
      );
    } else { setGps({ lat: 29.090, lng: -111.043, simulado: true }); setGpsLoading(false); }
  };
  const parcOrd = (gps ? [...data.parcelas].sort((a, b) => distKm(gps.lat, gps.lng, a.lat || 29.09, a.lng || -111.04) - distKm(gps.lat, gps.lng, b.lat || 29.09, b.lng || -111.04)) : data.parcelas).filter(p => p && p.activo !== false);

  const enviar = () => {
    const mo = calcMO();
    const costoIns = form.insumos.reduce((s, i) => s + i.costo, 0);
    const actId = `a${unico()}`;
    const _sb = siembraEnFecha(data, form.parcelaId, form.fecha || today());
    add("actividades", {
      id: actId, fecha: form.fecha || today(), parcelaId: form.parcelaId, tipo: form.tipo,
      siembraId: _sb?.id || null,
      registradoPor: { tipo: "externo", id: session.id, nombre: session.nombre },
      maquinariaId: null, horas_maq: 0, horas_trab: 8,
      insumos: form.insumos, costoMO: mo, costoMaq: 0, costoInsumos: costoIns, costoTotal: mo + costoIns,
      observaciones: form.observaciones, modalidadPago: form.modalidad,
      externo_tarifa: form.tarifa, externo_unidades: form.unidades,
      hectareas_trab: parseFloat(form.hectareas_trab) || 0, extras: {},
      estado: "pendiente_aprobacion",
    });
    form.insumos.forEach(i => setInv(i.id, -i.cantidad, null, { parcelaId: form.parcelaId, fecha: form.fecha || today() }));
    setEnviado(true);
    setTimeout(() => { setEnviado(false); setPaso(1); setForm(FORM0); setGps(null); }, 2800);
  };

  if (enviado) return <div className="success-screen"><div className="success-circle">✓</div><div className="success-title">¡Registrado!</div><div className="success-sub">{!online ? "Guardado offline" : `Jornada de ${session.nombre.split(" ")[0]}`}</div></div>;

  return (
    <div>
      <div className="top-bar">
        <h2>‍ Externo</h2>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          {!online && <span style={{ fontSize: 11, color: "var(--red)", fontWeight: 700 }}><Ic e="📵" /></span>}
          <span className="text-xs text-muted">{session.nombre.split(" ")[0]}</span>
          <button className="btn btn-outline btn-sm" onClick={onLogout}>Salir</button>
        </div>
      </div>
      <div className="reg-step">
        <div className="step-indicator">{[1, 2, 3, 4].map(i => <div key={i} className={`step-dot${i <= paso ? " done" : ""}`} />)}</div>

        {paso === 1 && (
          <>
            <div className="big-question">¿En qué parcela?</div>
            <div className="big-sub">Selecciona dónde trabajaste</div>
            {!gps
              ? <button className="btn btn-outline mb-3" onClick={obtenerGPS} disabled={gpsLoading}>{gpsLoading ? <><span className="spinner" />&nbsp;Localizando...</> : "Usar ubicación"}</button>
              : <div className="gps-chip mb-3"><Ic e="📍" /> {gps.simulado ? "Ubicación demo" : "GPS activo"}</div>}
            {parcOrd.map(p => {
              const dist = gps ? distKm(gps.lat, gps.lng, p.lat || 29.09, p.lng || -111.04) : null;
              const sug = getSugerencia(p, mesActual());
              return (
                <div key={p.id} className={`parcela-card${form.parcelaId === p.id ? " active" : ""}`} onClick={() => { setForm(f => ({ ...f, parcelaId: p.id })); setPaso(2); }}>
                  {p.foto ? <Foto src={p.foto} className="parcela-thumb" alt="" /> : <div className="parcela-thumb-ph"><Ic e={p.emoji || "🗺️"} /></div>}
                  <div className="parcela-body">
                    <div className="pc-name">{p.nombre}</div>
                    <div className="pc-sub">{[cultivoDeParcela(p, data.siembras) || "Sin cultivo", Number(p.hectareas) > 0 ? `${p.hectareas} ha` : ""].filter(Boolean).join(" · ")}</div>
                    {sug && <div className="pc-tag"><Ic e="💡" /> {sug.actividad} este mes</div>}
                  </div>
                  {dist !== null && <div className="pc-dist"><span style={{ fontSize: 13, fontWeight: 800, color: "var(--accent)" }}>{dist < 1 ? `${Math.round(dist * 1000)}m` : `${dist.toFixed(1)}km`}</span></div>}
                </div>
              );
            })}
            <button className="btn btn-ghost mt-2" style={{ color: "var(--muted)", fontSize: 13, width: "auto", padding: "8px 0" }} onClick={() => setFechaOpc(x => !x)}>{fechaOpc ? "▲ Ocultar" : "¿Es de otro día?"}</button>
            {fechaOpc && <input type="date" className="inp mt-2" value={form.fecha || today()} onChange={e => setForm(f => ({ ...f, fecha: e.target.value }))} max={today()} />}
          </>
        )}

        {paso === 2 && (
          <>
            <div className="big-question">¿Qué actividad?</div>
            <div className="big-sub">En {parcelaSel?.nombre}</div>
            {sugerencia && (
              <div className="alert alert-green mb-3" style={{ cursor: "pointer" }} onClick={() => { setForm(f => ({ ...f, tipo: sugerencia.actividad })); setPaso(3); }}>
                <span className="alert-icon"><Ic e="💡" /></span>
                <div className="alert-body"><div className="alert-title">Sugerido: {sugerencia.actividad}</div><div className="alert-desc">Según el ciclo de {sugerencia.cultivo}</div></div>
              </div>
            )}
            <div className="act-grid">
              {tiposAct.map(t => (
                <div key={t.label} className={`act-card${form.tipo === t.label ? " active" : ""}`} onClick={() => { setForm(f => ({ ...f, tipo: t.label })); setPaso(3); }}>
                  <span className="ac-icon"><Ic e={t.icon} /></span>
                  <span className="ac-name">{t.label}</span>
                  {sugerencia?.actividad === t.label && <span className="ac-sug"><Ic e="⭐" /> Sugerido</span>}
                </div>
              ))}
            </div>
            <button className="btn btn-outline mt-2" onClick={() => setPaso(1)}>‹ Atrás</button>
          </>
        )}

        {paso === 3 && (
          <>
            <div className="big-question">Pago acordado</div>
            <div className="big-sub">{form.tipo} en {parcelaSel?.nombre}</div>
            <div className="form-group">
              <label className="form-label">Modalidad de pago</label>
              <div className="pill-group">
                {[["jornal", "Por día"], ["tarea", "Monto fijo"], ["destajo", "Destajo"]].map(([v, l]) => (
                  <button key={v} className={`pill${form.modalidad === v ? " active" : ""}`} onClick={() => setForm(f => ({ ...f, modalidad: v }))}>{l}</button>
                ))}
              </div>
            </div>
            <div className="form-group">
              <label className="form-label">{form.modalidad === "jornal" ? "Pago por día ($)" : form.modalidad === "tarea" ? "Pago por la tarea ($)" : "Precio por unidad ($)"}</label>
              <input type="number" className="inp" inputMode="decimal" placeholder="¿Cuánto se acordó?" value={form.tarifa} onChange={e => setForm(f => ({ ...f, tarifa: e.target.value === "" ? "" : parseFloat(e.target.value) || 0 }))} />
              {form.modalidad === "jornal" && tarifaBase !== "" && <div className="text-xs text-muted" style={{ marginTop: 4 }}>Lo de siempre es {fmt(tarifaBase)}. Si en este caso se acordó otro pago, cámbialo: lo revisa tu encargado.</div>}
            </div>
            {form.modalidad === "destajo" && (
              <div className="form-group">
                <label className="form-label">Unidades realizadas</label>
                <input type="number" className="inp" value={form.unidades} onChange={e => setForm(f => ({ ...f, unidades: parseFloat(e.target.value) || 0 }))} />
              </div>
            )}
            <div className="form-group">
              <label className="form-label">Hectáreas trabajadas (opcional)</label>
              <input type="number" className="inp" value={form.hectareas_trab} onChange={e => setForm(f => ({ ...f, hectareas_trab: e.target.value }))} />
            </div>
            <div className="card" style={{ background: "rgba(228,178,63,.06)", border: "1px solid rgba(228,178,63,.2)", marginBottom: 12 }}>
              <div className="text-xs text-muted">Total a pagar</div>
              <div className="font-syne font-bold" style={{ fontSize: 22, color: "var(--accent)" }}>${calcMO().toLocaleString("es-MX")}</div>
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <button className="btn btn-outline" onClick={() => setPaso(2)}>‹ Atrás</button>
              <button className="btn btn-accent" style={{ flex: 1 }} onClick={() => { if (!(Number(form.tarifa) > 0)) { avisar("Falta cuánto se acordó pagar."); return; } if (form.modalidad === "destajo" && !(Number(form.unidades) > 0)) { avisar("Falta cuántas unidades se hicieron."); return; } setPaso(4); }}>Continuar ›</button>
            </div>
          </>
        )}

        {paso === 4 && (
          <>
            <div className="big-question">Confirmar</div>
            <div className="big-sub">Revisa antes de enviar</div>
            <div className="card mb-3">
              <div className="list-item" style={{ padding: 0 }}>
                <div className="li-icon"><Ic e="🌾" /></div>
                <div className="li-body"><div className="li-title">{parcelaSel?.nombre}</div><div className="li-sub">{form.tipo} · {form.fecha || today()}</div></div>
                <div className="li-right"><div className="li-val">${calcMO().toLocaleString("es-MX")}</div></div>
              </div>
            </div>
            <div className="form-group">
              <label className="form-label">Observaciones (opcional)</label>
              <textarea className="inp" rows={2} value={form.observaciones} onChange={e => setForm(f => ({ ...f, observaciones: e.target.value }))} placeholder="Notas sobre el trabajo..." />
            </div>
            <div className="card mb-3">
              <div className="text-xs text-muted mb-2 font-bold">+ INSUMOS USADOS (opcional)</div>
              <div style={{ display: "flex", gap: 8, marginBottom: 8 }}>
                <select className="inp" style={{ flex: 2 }} value={insTmp.id} onChange={e => setInsTmp(f => ({ ...f, id: e.target.value }))}>
                  <option value="">— Insumo —</option>
                  {data.inventario.filter(i => i.existencia > 0).map(i => <option key={i.id} value={i.id}>{i.emoji} {i.nombre} ({i.existencia} {i.unidad})</option>)}
                </select>
                <input type="number" className="inp" style={{ flex: 1 }} placeholder="Cant." value={insTmp.cantidad} onChange={e => setInsTmp(f => ({ ...f, cantidad: e.target.value }))} />
                <button className="btn btn-accent btn-sm" onClick={() => {
                  if (!insTmp.id || !insTmp.cantidad) return;
                  const inv = data.inventario.find(i => i.id === insTmp.id);
                  if (!inv) return;
                  const cant = parseFloat(insTmp.cantidad);
                  setForm(f => ({ ...f, insumos: [...f.insumos, { id: inv.id, nombre: inv.nombre, cantidad: cant, unidad: inv.unidad, emoji: inv.emoji, costo: cant * inv.costo_unit }] }));
                  setInsTmp({ id: "", cantidad: "" });
                }}>+</button>
              </div>
              {form.insumos.map((i, idx) => (
                <div key={idx} className="ins-chip">
                  <span style={{ fontSize: 18 }}><Ic e={i.emoji} /></span>
                  <div className="ic-body"><div className="ic-name">{i.nombre}</div><div className="ic-qty">{i.cantidad} {i.unidad}</div></div>
                  <button className="ic-del" onClick={() => setForm(f => ({ ...f, insumos: f.insumos.filter((_, j) => j !== idx) }))}>✕</button>
                </div>
              ))}
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <button className="btn btn-outline" onClick={() => setPaso(3)}>‹ Atrás</button>
              <button className="btn btn-accent" style={{ flex: 1 }} onClick={enviar}>✓ Enviar registro</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

/* ════════════ EXTERNO — HISTORIAL DE JORNADAS ════════════ */
export function ExternoHistorial({ data, session, onLogout }) {
  const misActs = (data.actividades || [])
    .filter(a => a.registradoPor?.tipo === "externo" && a.registradoPor?.id === session.id)
    .sort((a, b) => b.fecha.localeCompare(a.fecha));
  const aprobadas = misActs.filter(a => !a.estado || a.estado === "aprobado");
  const totalMO = aprobadas.reduce((s, a) => s + (a.costoMO || 0), 0);
  const diasTrab = new Set(aprobadas.map(a => a.fecha)).size;
  const pendientes = misActs.filter(a => a.estado === "pendiente_aprobacion").length;

  const estadoBadge = est => {
    if (!est || est === "aprobado") return <span style={{ fontSize: 11, background: "rgba(100,200,80,.15)", color: "var(--safe)", borderRadius: 6, padding: "2px 6px" }}><Ic e="✅" /> Aprobado</span>;
    if (est === "pendiente_aprobacion") return <span style={{ fontSize: 11, background: "rgba(255,180,0,.15)", color: "var(--gold)", borderRadius: 6, padding: "2px 6px" }}><Ic e="🟡" /> Pendiente</span>;
    if (est === "rechazado") return <span style={{ fontSize: 11, background: "rgba(220,50,50,.12)", color: "var(--red)", borderRadius: 6, padding: "2px 6px" }}><Ic e="❌" /> Rechazado</span>;
    return null;
  };

  return (
    <div>
      <div className="top-bar">
        <h2>Mis Días</h2>
        <button className="btn btn-outline btn-sm" onClick={onLogout}>Salir</button>
      </div>
      <div className="section-pad">
        {pendientes > 0 && (
          <div className="alert alert-gold" style={{ marginBottom: 12 }}>
            <span className="alert-icon"><Ic e="🟡" /></span>
            <div className="alert-body"><div className="alert-title">{pendientes}{enPlural(" registro(s) pendiente(s) de aprobación", pendientes)}</div><div className="alert-desc">El encargado o administrador debe aprobarlos para que cuenten en tu pago.</div></div>
          </div>
        )}
        <div className="stats-row" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 16 }}>
          <div className="stat-card">
            <div className="stat-val">{diasTrab}</div>
            <div className="stat-label">Días aprobados</div>
          </div>
          <div className="stat-card">
            <div className="stat-val" style={{ color: "var(--accent)", fontSize: 18 }}>${totalMO.toLocaleString("es-MX")}</div>
            <div className="stat-label">Total aprobado</div>
          </div>
        </div>
        {misActs.length === 0
          ? <div className="text-center text-muted" style={{ padding: 40 }}>Aún no tienes jornadas registradas.</div>
          : misActs.map(a => {
            const p = data.parcelas.find(x => x.id === a.parcelaId);
            return (
              <div key={a.id} className="list-item">
                <div className="li-icon" style={{ fontSize: 22 }}><Ic e="🧑‍🌾" /></div>
                <div className="li-body">
                  <div className="li-title">{a.tipo} {estadoBadge(a.estado)}</div>
                  <div className="li-sub">{p?.nombre || "Parcela"} · {fechaDicha(a.fecha)}</div>
                  {a.observaciones ? <div className="li-sub text-muted" style={{ fontStyle: "italic" }}>{a.observaciones}</div> : null}
                </div>
                <div className="li-right">
                  <div className="li-val" style={{ color: a.estado === "rechazado" ? "var(--muted)" : undefined }}>${(a.costoMO || 0).toLocaleString("es-MX")}</div>
                  <div className="li-val-sub">{nombreDeModalidad(a.modalidadPago)}</div>
                </div>
              </div>
            );
          })}
      </div>
    </div>
  );
}

/* ════════════ TRABAJADOR/CUADRILLA — REGISTRAR COMPRAS ════════════ */
export function TrabCompras({ data, add, setInv, session, online, onLogout }) {
  const [paso, setPaso] = useState(1);
  const FORM0 = { descripcion: "", proveedor: "", monto: 0, fecha: today(), ticket: null, items: [], afectaInventario: false };
  const [form, setForm] = useState(FORM0);
  const [itemTmp, setItemTmp] = useState({ nombre: "", cantidad: "", insumoId: "" });
  const [enviado, setEnviado] = useState(false);
  const fileRef = useRef(null);

  const misCompras = (data.compras || []).filter(c => c.trabajadorId === session.id).sort((a, b) => b.fecha.localeCompare(a.fecha));

  const handleTicket = e => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => setForm(f => ({ ...f, ticket: ev.target.result }));
    reader.readAsDataURL(file);
  };

  const agregarItem = () => {
    if (!itemTmp.nombre || !itemTmp.cantidad) return;
    const inv = data.inventario.find(i => i.id === itemTmp.insumoId);
    setForm(f => ({ ...f, items: [...f.items, { nombre: itemTmp.nombre, cantidad: parseFloat(itemTmp.cantidad) || 0, insumoId: itemTmp.insumoId || null, emoji: inv?.emoji || "📦", unidad: inv?.unidad || "pza" }] }));
    setItemTmp({ nombre: "", cantidad: "", insumoId: "" });
  };

  const enviando = useRef(false); // un doble toque no manda la compra dos veces (un gasto repetido se descubre tarde)
  const enviar = () => {
    if (!form.descripcion || !form.monto) { avisar("Falta descripción o monto"); return; }
    if (enviando.current) return; enviando.current = true;
    add("compras", {
      id: `co${unico()}`, fecha: form.fecha, trabajadorId: session.id, tipoTrab: session.role,
      descripcion: form.descripcion, proveedor: form.proveedor, monto: parseFloat(form.monto) || 0,
      estado: "pendiente", ticket: form.ticket, afectaInventario: form.afectaInventario, items: form.items,
    });
    setEnviado(true);
    setTimeout(() => { setEnviado(false); setPaso(1); setForm(FORM0); enviando.current = false; }, 2800);
  };

  if (enviado) return (
    <div className="success-screen">
      <div className="success-circle"><Ic e="🧾" /></div>
      <div className="success-title">Compra enviada</div>
      <div className="success-sub">{!online ? "Guardada sin conexión" : "El administrador la revisará"}</div>
    </div>
  );

  return (
    <div>
      <div className="top-bar">
        <h2>Compras</h2>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          {!online && <span style={{ fontSize: 11, color: "var(--red)", fontWeight: 700 }}><Ic e="📵" /></span>}
          <button className="btn btn-outline btn-sm" onClick={onLogout}>Salir</button>
        </div>
      </div>
      <div className="reg-step">
        <div className="step-indicator">{[1, 2, 3].map(i => <div key={i} className={`step-dot${i <= paso ? " done" : ""}`} />)}</div>

        {paso === 1 && (
          <>
            <div className="big-question">¿Qué compraste?</div>
            <div className="big-sub">Registra una compra hecha a nombre del rancho</div>
            <div className="form-group"><label className="form-label">Descripción de la compra</label><input className="inp" placeholder="Ej: Refacciones para el tractor" value={form.descripcion} onChange={e => setForm(f => ({ ...f, descripcion: e.target.value }))} /></div>
            <div className="form-group"><label className="form-label">¿Dónde la compraste?</label><input className="inp" placeholder="Nombre de la tienda o proveedor" value={form.proveedor} onChange={e => setForm(f => ({ ...f, proveedor: e.target.value }))} /></div>
            <div className="form-group"><label className="form-label">Monto total pagado ($)</label><input type="number" className="inp" placeholder="0" value={form.monto || ""} onChange={e => setForm(f => ({ ...f, monto: e.target.value }))} /></div>
            <div className="form-group"><label className="form-label">Fecha</label><input type="date" className="inp" value={form.fecha} onChange={e => setForm(f => ({ ...f, fecha: e.target.value }))} max={today()} /></div>
            <button className="btn btn-accent" onClick={() => { if (!form.descripcion || !form.monto) { avisar("Falta descripción o monto"); return; } setPaso(2); }}>Continuar →</button>
          </>
        )}

        {paso === 2 && (
          <>
            <div className="big-question">¿Qué artículos?</div>
            <div className="big-sub">Anota lo que compraste (opcional, ayuda al inventario)</div>
            <div className="form-group">
              <label className="form-label">Artículo</label>
              <input className="inp mb-2" placeholder="Nombre del artículo" value={itemTmp.nombre} onChange={e => setItemTmp(x => ({ ...x, nombre: e.target.value }))} />
              <label className="form-label">¿Es un insumo del inventario?</label>
              <select className="inp mb-2" value={itemTmp.insumoId} onChange={e => { const inv = data.inventario.find(i => i.id === e.target.value); setItemTmp(x => ({ ...x, insumoId: e.target.value, nombre: x.nombre || inv?.nombre || "" })); }}>
                <option value="">No es del inventario</option>
                {data.inventario.map(i => <option key={i.id} value={i.id}>{i.emoji} {i.nombre}</option>)}
              </select>
              <div className="inp-row">
                <input type="number" className="inp" placeholder="Cantidad" value={itemTmp.cantidad} onChange={e => setItemTmp(x => ({ ...x, cantidad: e.target.value }))} />
                <button className="btn btn-accent btn-sm" style={{ flex: "0 0 auto" }} onClick={agregarItem}>+ Agregar</button>
              </div>
            </div>
            {form.items.map((it, idx) => (
              <div key={idx} className="ins-chip">
                <span><Ic e={it.emoji} /></span>
                <div className="ic-body"><div className="ic-name">{it.nombre}</div><div className="ic-qty">{it.cantidad} {it.unidad}{it.insumoId ? " · va al inventario" : ""}</div></div>
                <button className="ic-del" onClick={() => setForm(f => ({ ...f, items: f.items.filter((_, j) => j !== idx) }))}>✕</button>
              </div>
            ))}
            {form.items.some(it => it.insumoId) && (
              <div className="card" style={{ background: "rgba(228,178,63,.04)", border: "1px solid rgba(228,178,63,.15)", marginTop: 10 }}>
                <label style={{ display: "flex", alignItems: "center", gap: 10, cursor: "pointer" }}>
                  <input type="checkbox" checked={form.afectaInventario} onChange={e => setForm(f => ({ ...f, afectaInventario: e.target.checked }))} style={{ width: 20, height: 20 }} />
                  <span className="text-sm">Sumar estos insumos al inventario cuando el admin apruebe la compra</span>
                </label>
              </div>
            )}
            <div className="gap-row mt-3">
              <button className="btn btn-outline" style={{ flex: "0 0 auto", width: "auto", padding: "14px 20px" }} onClick={() => setPaso(1)}>‹</button>
              <button className="btn btn-accent" onClick={() => setPaso(3)}>Continuar →</button>
            </div>
          </>
        )}

        {paso === 3 && (
          <>
            <div className="big-question">Comprobante</div>
            <div className="big-sub">Toma foto del ticket o factura</div>
            <input ref={fileRef} type="file" accept="image/*" capture="environment" style={{ display: "none" }} onChange={handleTicket} />
            {form.ticket
              ? <Foto src={form.ticket} alt="ticket" className="parcela-foto" />
              : <div className="foto-ph" onClick={() => fileRef.current?.click()}>
                  <span style={{ fontSize: 36 }}><Ic e="📷" /></span>
                  <span className="text-muted text-sm">Toca para tomar foto del ticket</span>
                </div>}
            <button className="btn btn-outline mb-3" onClick={() => fileRef.current?.click()}><Ic e="📷" /> {form.ticket ? "Cambiar foto" : "Tomar foto del comprobante"}</button>
            <div className="confirm-card">
              {[
                ["Compra", form.descripcion],
                ["Proveedor", form.proveedor || "—"],
                ["Monto", fmt(parseFloat(form.monto) || 0)],
                ["Fecha", fechaDicha(form.fecha)],
                form.items.length > 0 && ["Artículos", form.items.map(i => `${i.nombre} (${i.cantidad})`).join(", ")],
                ["Comprobante", form.ticket ? "Adjuntado" : "Sin comprobante"],
              ].filter(Boolean).map(([l, v]) => (
                <div key={l} className="confirm-row"><span className="cr-label">{l}</span><span className="cr-val">{v}</span></div>
              ))}
            </div>
            {!online && <div className="alert alert-gold mb-3"><span className="alert-icon"><Ic e="📵" /></span><div className="alert-body"><div className="alert-title">Sin conexión</div><div className="alert-desc">Se guardará y enviará al recuperar internet</div></div></div>}
            <div className="gap-row">
              <button className="btn btn-outline" style={{ flex: "0 0 auto", width: "auto", padding: "14px 20px" }} onClick={() => setPaso(2)}>‹</button>
              <button className="btn btn-accent" onClick={enviar}>✓ Enviar compra</button>
            </div>
          </>
        )}

        {paso === 1 && misCompras.length > 0 && (
          <>
            <div className="divider" />
            <div className="card-title">Mis compras registradas</div>
            {misCompras.map(c => (
              <div key={c.id} className="list-item">
                <div className="li-icon"><Ic e="🧾" /></div>
                <div className="li-body">
                  <div className="li-title">{c.descripcion}</div>
                  <div className="li-sub">{fechaDicha(c.fecha)} · {fmt(c.monto)}</div>
                </div>
                <div className="li-right">
                  <span className={`badge badge-${c.estado === "aprobada" ? "green" : c.estado === "rechazada" ? "red" : "gold"}`}>
                    {c.estado === "aprobada" ? "✓ Aprobada" : c.estado === "rechazada" ? "✕ Rechazada" : "Pendiente"}
                  </span>
                </div>
              </div>
            ))}
          </>
        )}
      </div>
    </div>
  );
}

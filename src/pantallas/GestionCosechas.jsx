// La pantalla «GestionCosechas» y lo que sólo ella usa. Salió de App.jsx TAL CUAL (etapa 3 de docs/PARTIR-APP.md): se baja hasta
// que se abre (src/perezosa.jsx). Lo que comparte con otras pantallas lo trae de ../piezas.jsx.
import { avisar, pedirTexto } from "../avisar.js";
import { unico, idDeCosecha, cancelarRegistroDeCosecha, fechaDicha } from "../calculos.js";
import { cultivoDeLaCosecha, cultivoDeParcela } from "../ciclos.js";
import { useState } from "react";
import { Ic } from "../icons.jsx";
import { fmt, fmtN } from "../calculos";
import { enUso } from "../facilidad.js";
import { today, reporteCosechaParcela, registrarCosecha, nombreEjecutorAct, Foto } from "../piezas.jsx";
import { salidasDe } from "../salidas.js";
import { rendimientoPorBascula } from "../rendimiento.js";
import { apartarSemilla, quitarSemilla } from "../semillaPropia.js";
import { aplicarOps } from "../partes/deudas.jsx";
import { quienDe } from "../quien.js";

/* ════════════ GESTIÓN DE COSECHAS — ENCARGADO / ADMIN ════════════ */
/* Ver y ajustar las cosechas registradas por los trabajadores. */
function GestionCosechas({ data, add, upd, del, session, onClose }) {
  const [detalle, setDetalle] = useState(null); // parcelaId

  // Detalle de la cosecha de una parcela
  if (detalle) {
    return <CosechaDetalle data={data} parcelaId={detalle} add={add} upd={upd} session={session} onClose={() => setDetalle(null)} />;
  }

  // Las que ya no se trabajan salen al final y sólo si tienen algo anotado (23 dic: salían revueltas, como si siguieran).
  const bascula = rendimientoPorBascula(salidasDe(data.eventos || []), data.parcelas || [], data.siembras || []);
  const todas = data.parcelas || [], conAlgo = (p) => reporteCosechaParcela(data, p.id).total > 0 || bascula.some(b => b.parcelaId === p.id);
  const parcelas = [...enUso(todas), ...todas.filter(p => p.activo === false && conAlgo(p))];
  // Lo que salió por báscula también es cosecha de esa parcela (23 dic: aquí decía «Sin cosecha» con el chile ya vendido). No se
  // suma con lo registrado aquí: es otra medida de lo mismo.
  return (
    <div>
      <div className="top-bar">
        <button className="btn-ghost" onClick={onClose}>‹</button>
        <h2>Cosechas</h2>
      </div>
      <div className="section-pad">
        <div className="text-xs text-muted mb-3" style={{ paddingLeft: 4 }}>Rendimiento por parcela. Toca una para registrar lo cosechado, ver el detalle y ajustar.</div>
        {parcelas.length === 0 && <div className="text-muted text-sm" style={{ textAlign: "center", padding: "32px 0" }}>Todavía no hay parcelas. La cosecha se registra por parcela: primero da de alta una en «Parcelas».</div>}
        {parcelas.map(p => {
          const r = reporteCosechaParcela(data, p.id), porBascula = bascula.filter(b => b.parcelaId === p.id), cultivo = cultivoDeParcela(p, data.siembras);
          return (
            <div key={p.id} className="card" style={{ cursor: "pointer" }} onClick={() => setDetalle(p.id)}>
              <div className="flex-b mb-2">
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  {p.foto ? <Foto src={p.foto} alt="" style={{ width: 40, height: 40, borderRadius: 10, objectFit: "cover" }} /> : <span style={{ fontSize: 26 }}><Ic e={p.emoji} /></span>}
                  <div>
                    <div className="font-bold">{p.nombre}</div>
                    <div className="text-xs text-muted">{[cultivo, p.hectareas ? `${fmtN(p.hectareas)} ha` : "", p.activo === false ? "ya no se trabaja" : ""].filter(Boolean).join(" · ")}</div>
                  </div>
                </div>
                <div style={{ textAlign: "right" }}>
                  <div className="text-accent font-syne font-bold" style={{ fontSize: 16 }}>{r.total > 0 ? `${fmtN(r.total)} ${r.unidad}` : porBascula.length ? `${fmtN(porBascula.reduce((s, b) => s + b.kg, 0))} kg` : <span className="text-xs text-muted" style={{ fontWeight: 400 }}>Nada anotado</span>}</div>
                  {r.total > 0 && <div className="text-xs text-muted">{fmtN(Math.round(r.porHa))} {r.unidad}/ha{r.temporadas.filter(t => t.cantidad > 0).length > 1 ? " la última temporada" : ""}</div>}
                </div>
              </div>
              {porBascula.map(b => <div key={`${b.cultivo}${b.anio}`} className="text-xs text-muted" aria-label={`Por báscula de ${p.nombre}`}>Por báscula: {b.cultivo} {b.anio}, {fmtN(b.kg)} kg en {b.salidas} salida{b.salidas === 1 ? "" : "s"}{b.kgHa ? ` · ${fmtN(b.kgHa)} kg/ha` : ""}</div>)}
              {r.total > 0 && (
                <div className="flex-b text-xs" style={{ marginTop: 4 }}>
                  <span className="text-muted">Costo/{r.unidad}{r.temporadaVigente ? ` (temporada desde ${fechaDicha(r.temporadaVigente.desde)})` : ""}: <span className="font-bold text-accent">{fmt(r.costoPorUnidad)}</span></span>
                  <span className="text-accent" style={{ fontWeight: 700 }}>Ver detalle ›</span>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ──── Detalle de la cosecha de una parcela ──── */
function CosechaDetalle({ data, parcelaId, add, upd, session, onClose }) {
  const r = reporteCosechaParcela(data, parcelaId);
  const cos = r.cos;
  const [showAjuste, setShowAjuste] = useState(false);
  const [showReg, setShowReg] = useState(false);
  const [showSemilla, setShowSemilla] = useState(false);
  const FA0 = { delta: "", motivo: "" };
  const [ajForm, setAjForm] = useState(FA0);
  const FR0 = { cantidad: "", ejecutorTipo: "planta", ejecutorId: "", nota: "" };
  const [regForm, setRegForm] = useState(FR0);
  const FSEM0 = { cantidad: "", nota: "" };
  const [semForm, setSemForm] = useState(FSEM0);
  const [showEnvio, setShowEnvio] = useState(false);
  const FENV0 = { cantidad: "", costoAsignado: "", transporte: "", nota: "" };
  const [envForm, setEnvForm] = useState(FENV0);

  const aplicarAjuste = () => {
    const delta = parseFloat(ajForm.delta) || 0;
    if (delta === 0) { avisar("Indica el ajuste (puede ser positivo o negativo)"); return; }
    if (!ajForm.motivo.trim()) { avisar("Indica el motivo del ajuste"); return; }
    const ajuste = { id: `aj${unico()}`, fecha: today(), delta, motivo: ajForm.motivo, ajustadoPor: { rol: session.role, nombre: session.nombre } };
    if (cos) {
      upd("cosechas", { ...cos, ajustes: [...(cos.ajustes || []), ajuste] });
    } else {
      add("cosechas", { id: idDeCosecha(parcelaId), parcelaId, cultivo: cultivoDeLaCosecha(data, parcelaId, today()), unidad: "kg", registros: [], ajustes: [ajuste], notas: "" });
    }
    setAjForm(FA0); setShowAjuste(false);
  };

  const agregarRegistro = () => {
    const cant = parseFloat(regForm.cantidad) || 0;
    if (cant <= 0) { avisar("Indica la cantidad"); return; }
    if (!regForm.ejecutorId) { avisar("Indica quién cosechó"); return; }
    registrarCosecha(data, add, upd, {
      parcelaId, cantidad: cant, unidad: cos?.unidad || "kg",
      registradoPor: { tipo: regForm.ejecutorTipo, id: regForm.ejecutorId },
      fecha: today(), nota: regForm.nota || "Registro manual",
    });
    setRegForm(FR0); setShowReg(false);
  };

  // Aparta parte de la cosecha como semilla: sale de lo disponible y entra al almacén, a su costo. Es un solo hecho (src/semillaPropia.js).
  const guardarSemilla = () => {
    const a = apartarSemilla({ cosecha: cos, cuanto: parseFloat(semForm.cantidad) || 0, costoUnit: r.costoPorUnidad || 0, disponible: r.disponible, nota: semForm.nota, cultivo: cultivoDeLaCosecha(data, parcelaId, today()), siembraId: r.temporadaVigente?.id || "" }, data, { quien: quienDe(session), cuando: new Date().toISOString(), hoy: today() });
    if (!a.ok) { avisar(a.dice); return; }
    aplicarOps({ add, upd }, a.ops); setSemForm(FSEM0); setShowSemilla(false);
  };
  const regresarSemilla = async (u) => {
    const motivo = await pedirTexto(`¿Por qué se quita este apartado? Los ${fmtN(u.cantidad)} ${r.unidad} regresan a la cosecha y salen del almacén.`); if (motivo == null) return;
    const q = quitarSemilla(cos, u.id, data, { quien: session?.nombre || "", por: quienDe(session), cuando: new Date().toISOString(), motivo }); if (!q.ok) { avisar(q.dice); return; }
    aplicarOps({ add, upd }, q.ops); if (q.dice) avisar(q.dice);
  };

  // Envía parte de la cosecha a la bodega de Aguascalientes con un costo asignado.
  // El costo asignado es la base con la que la bodega fijará su precio de venta.
  const enviarABodega = () => {
    const cant = parseFloat(envForm.cantidad) || 0;
    if (cant <= 0) { avisar("Indica cuánta cosecha enviar a la bodega"); return; }
    if (cant > r.disponible) { avisar(`Solo hay ${fmtN(r.disponible)} ${r.unidad} disponibles`); return; }
    // Costo asignado: si no se indica, se usa el costo de producción por unidad
    const costoUnit = parseFloat(envForm.costoAsignado) || r.costoPorUnidad || 0;
    const transporte = parseFloat(envForm.transporte) || 0;
    add("envios_bodega", {
      id: `env${unico()}`, fecha: today(), parcelaId,
      cultivo: cultivoDeLaCosecha(data, parcelaId, today()), cantidad: cant, unidad: r.unidad,
      costoUnitario: costoUnit, costoTotal: costoUnit * cant + transporte,
      transporte, nota: envForm.nota,
      registradoPor: { rol: session.role, id: session.id, nombre: session.nombre },
    });
    setEnvForm(FENV0); setShowEnvio(false);
    avisar(`Envío registrado: ${fmtN(cant)} ${r.unidad} a la bodega de Aguascalientes.`);
  };

  const nombreEjecutor = rp => nombreEjecutorAct(data, rp);

  return (
    <div>
      <div className="top-bar">
        <button className="btn-ghost" onClick={onClose}>‹</button>
        <h2>{r.p?.nombre || "Cosecha"}</h2>
      </div>
      <div className="section-pad">
        <div className="stat-row">
          <div className="stat-card wide">
            <div className="stat-label">Cosecha total de la parcela</div>
            <div className="stat-val" style={{ fontSize: 26 }}>{fmtN(r.total)} {r.unidad}</div>
            {r.enOtraUnidad.length > 0 && <div className="stat-sub" style={{ color: "var(--gold)" }}>Aparte: {r.enOtraUnidad.map(x => `${fmtN(x.cantidad)} ${x.unidad}`).join(" y ")}. No se {r.enOtraUnidad.length > 1 || r.enOtraUnidad[0].cantidad !== 1 ? "suman" : "suma"} con {r.unidad}.</div>}
            <div className="stat-sub">{r.p?.cultivo} · {r.p?.hectareas} ha</div>
          </div>
        </div>
        <div className="stat-row">
          <div className="stat-card"><div className="stat-label">Rendimiento/ha{r.temporadaVigente ? ", esta temporada" : ""}</div><div className="stat-val" style={{ fontSize: 16 }}>{fmtN(Math.round(r.porHa))} {r.unidad}</div></div>
          <div className="stat-card"><div className="stat-label">Costo directo por {r.unidad}{r.temporadaVigente ? ", esta temporada" : ""}</div><div className="stat-val" style={{ fontSize: 16, color: "var(--accent)" }}>{fmt(r.costoPorUnidad)}</div></div>
        </div>
        <div className="stat-row">
          <div className="stat-card wide">
            <div className="stat-label">Costo directo de producción de la parcela</div>
            <div className="stat-val" style={{ fontSize: 18 }}>{fmt(r.costoTotal)}</div>
            <div className="stat-sub">{r.total > 0 ? `Producir cada ${r.unidad === "kg" ? "kilo" : r.unidad.replace(/s$/, "")} costó ${fmt(r.costoPorUnidad)}` : "Aún sin cosecha registrada"}</div>
          </div>
          {r.temporadas.length > 0 && <div className="card" aria-label="Costo por temporada" style={{ gridColumn: "1 / -1", flex: "1 1 100%", margin: 0 }}>
            <div className="card-title">Por temporada</div>
            <div className="text-xs text-muted" style={{ marginBottom: 6 }}>Lo que costó cada temporada, con la preparación de la tierra, entre lo que se cosechó en ella. Es el mismo costo que en su reporte.</div>
            {r.temporadas.map(t => <div key={t.id} className="flex-b text-sm" style={{ padding: "4px 0", borderTop: "1px solid var(--border-soft)" }}>
              <span>{t.cultivo}{t.variedad ? ` ${t.variedad}` : ""} · {fechaDicha(t.desde)}{t.hasta ? ` a ${fechaDicha(t.hasta)}` : " (en curso)"}</span>
              <span className="text-muted">{t.cantidad > 0 ? `${fmtN(t.cantidad)} ${r.unidad} · ${fmt(t.costoPorUnidad)}/${r.unidad}` : `${fmt(t.costo)} sin cosecha todavía`}</span>
            </div>)}
          </div>}
        </div>
        {r.total > 0 && (
          <div className="card" style={{ background: "rgba(132,192,1,.05)", border: "1px solid rgba(132,192,1,.2)" }}>
            <div className="card-title">Inventario de producto cosechado</div>
            <div className="flex-b text-sm" style={{ marginBottom: 4 }}><span className="text-muted">Cosechado</span><span className="font-bold">{fmtN(r.total)} {r.unidad}</span></div>
            <div className="flex-b text-sm" style={{ marginBottom: 4 }}><span className="text-muted">Vendido o entregado</span><span style={{ color: "var(--safe)" }}>{fmtN(r.vendido)} {r.unidad}</span></div>
            <div className="flex-b text-sm" style={{ marginBottom: 8 }}><span className="font-bold">Disponible para venta</span><span className="font-bold" style={{ color: r.disponible > 0 ? "var(--accent)" : "var(--muted)" }}>{fmtN(r.disponible)} {r.unidad}</span></div>
            <div className="progress"><div className="progress-fill green" style={{ width: `${r.total ? (r.vendido / r.total) * 100 : 0}%` }} /></div>
            {r.porAnotar > 0 && <div className="text-xs mt-2" style={{ color: "var(--gold)" }}>Salieron {fmtN(r.porAnotar)} {r.unidad} más de lo que se ha anotado como cosechado: falta anotar cosecha.</div>}
            <div className="text-xs text-muted mt-2">Del disponible se descuenta lo que se vendió en Finanzas con esta parcela y lo que salió por báscula{r.kgSinConvertir > 0 ? `. Por báscula salieron ${fmtN(r.kgSinConvertir)} kg, que no se pueden restar de ${r.unidad}` : r.porBascula > 0 ? ` (${fmtN(r.porBascula)} ${r.unidad})` : ""}.</div>
          </div>
        )}

        <div className="gap-row mb-3" style={{ flexWrap: "wrap" }}>
          <button className="btn btn-outline btn-sm" style={{ flex: 1 }} onClick={() => { setShowReg(v => !v); setShowAjuste(false); setShowSemilla(false); setShowEnvio(false); }}>{showReg ? "✕ Cancelar" : "+ Registro"}</button>
          <button className="btn btn-outline btn-sm" style={{ flex: 1 }} onClick={() => { setShowAjuste(v => !v); setShowReg(false); setShowSemilla(false); setShowEnvio(false); }}>{showAjuste ? "✕ Cancelar" : "Ajustar"}</button>
          <button className="btn btn-outline btn-sm" style={{ flex: 1 }} onClick={() => { setShowSemilla(v => !v); setShowReg(false); setShowAjuste(false); setShowEnvio(false); }}>{showSemilla ? "✕ Cancelar" : "Semilla"}</button>
          <button className="btn btn-outline btn-sm" style={{ flex: 1 }} onClick={() => { setShowEnvio(v => !v); setShowReg(false); setShowAjuste(false); setShowSemilla(false); }}>{showEnvio ? "✕ Cancelar" : "A bodega"}</button>
        </div>

        {showEnvio && (
          <div className="card ab">
            <div className="card-title">Enviar cosecha a la bodega de Aguascalientes</div>
            <div className="text-xs text-muted mb-3">Registra la mercancía que sale del rancho hacia la bodega. Se le asigna un costo que servirá de base para fijar el precio de venta allá.</div>
            <div className="alert alert-blue mb-3"><span className="alert-icon"><Ic e="🌾" /></span><div className="alert-body"><div className="alert-desc">Disponible: {fmtN(r.disponible)} {r.unidad} · Costo de producción: {fmt(r.costoPorUnidad)}/{r.unidad}</div></div></div>
            <div className="form-group"><label className="form-label">Cantidad a enviar ({r.unidad})</label><input type="number" className="inp" placeholder="0" value={envForm.cantidad} onChange={e => setEnvForm(f => ({ ...f, cantidad: e.target.value }))} /></div>
            <div className="form-group"><label className="form-label">Costo asignado por {r.unidad} ($)</label><input type="number" className="inp" placeholder={`Si lo dejas vacío se usa ${fmt(r.costoPorUnidad)}`} value={envForm.costoAsignado} onChange={e => setEnvForm(f => ({ ...f, costoAsignado: e.target.value }))} /></div>
            <div className="form-group"><label className="form-label">Costo de transporte ($, opcional)</label><input type="number" className="inp" placeholder="0" value={envForm.transporte} onChange={e => setEnvForm(f => ({ ...f, transporte: e.target.value }))} /></div>
            <div className="form-group"><label className="form-label">Nota (opcional)</label><input className="inp" placeholder="Ej: Envío para venta en central de abastos" value={envForm.nota} onChange={e => setEnvForm(f => ({ ...f, nota: e.target.value }))} /></div>
            {parseFloat(envForm.cantidad) > 0 && (
              <div className="text-xs mb-2" style={{ color: "var(--accent)", fontWeight: 700 }}>
                Valor del envío: {fmt((parseFloat(envForm.costoAsignado) || r.costoPorUnidad || 0) * (parseFloat(envForm.cantidad) || 0) + (parseFloat(envForm.transporte) || 0))}
              </div>
            )}
            <button className="btn btn-accent" onClick={enviarABodega}><Ic e="📦" /> Registrar envío a bodega</button>
          </div>
        )}

        {showSemilla && (
          <div className="card ab">
            <div className="card-title">Apartar cosecha como semilla</div>
            <div className="text-xs text-muted mb-3">Guarda parte de esta cosecha para sembrar el próximo ciclo. Se descuenta del disponible y entra al almacén como semilla, a lo que costó producirla: ese costo sale de esta cosecha y lo carga la siembra donde se use.</div>
            <div className="alert alert-blue mb-3"><span className="alert-icon"><Ic e="🌾" /></span><div className="alert-body"><div className="alert-desc">Disponible: {fmtN(r.disponible)} {r.unidad} · Costo: {fmt(r.costoPorUnidad)}/{r.unidad}</div></div></div>
            <div className="form-group"><label className="form-label">Cantidad para semilla ({r.unidad})</label><input type="number" className="inp" placeholder="0" value={semForm.cantidad} onChange={e => setSemForm(f => ({ ...f, cantidad: e.target.value }))} /></div>
            <div className="form-group"><label className="form-label">Nota (opcional)</label><input className="inp" placeholder="Ej: Para siembra de Ajo 2026" value={semForm.nota} onChange={e => setSemForm(f => ({ ...f, nota: e.target.value }))} /></div>
            <button className="btn btn-accent" onClick={guardarSemilla}>Apartar como semilla</button>
          </div>
        )}

        {showReg && (
          <div className="card ab">
            <div className="card-title">Agregar registro de cosecha</div>
            <div className="text-xs text-muted mb-3">Usa esto si un trabajador no registró su cosecha.</div>
            <div className="form-group"><label className="form-label">¿Quién cosechó?</label>
              <select className="inp" value={regForm.ejecutorTipo === "planta" ? `t:${regForm.ejecutorId}` : `c:${regForm.ejecutorId}`}
                onChange={e => { const [tp, id] = e.target.value.split(":"); setRegForm(f => ({ ...f, ejecutorTipo: tp === "t" ? "planta" : "cuadrilla", ejecutorId: id })); }}>
                <option value="t:">Seleccionar...</option>
                {data.trabajadores.filter(t => t.activo !== false).map(t => <option key={t.id} value={`t:${t.id}`}>{t.nombre}</option>)}
                {data.cuadrillas.map(c => <option key={c.id} value={`c:${c.id}`}>{c.nombre}</option>)}
              </select>
            </div>
            <div className="form-group"><label className="form-label">Cantidad cosechada ({cos?.unidad || "kg"})</label><input type="number" className="inp" value={regForm.cantidad} onChange={e => setRegForm(f => ({ ...f, cantidad: e.target.value }))} /></div>
            <div className="form-group"><label className="form-label">Nota (opcional)</label><input className="inp" value={regForm.nota} onChange={e => setRegForm(f => ({ ...f, nota: e.target.value }))} /></div>
            <button className="btn btn-accent" onClick={agregarRegistro}>Guardar registro</button>
          </div>
        )}

        {showAjuste && (
          <div className="card ab">
            <div className="card-title">Ajustar la cosecha total</div>
            <div className="text-xs text-muted mb-3">Suma o resta al total. Usa números negativos para restar (ej. −500 si se contó de más).</div>
            <div className="form-group"><label className="form-label">Ajuste ({cos?.unidad || "kg"})</label><input type="number" className="inp" placeholder="Ej: 500 ó -300" value={ajForm.delta} onChange={e => setAjForm(f => ({ ...f, delta: e.target.value }))} /></div>
            <div className="form-group"><label className="form-label">Motivo del ajuste</label><input className="inp" placeholder="Ej: Báscula recalibrada, merma..." value={ajForm.motivo} onChange={e => setAjForm(f => ({ ...f, motivo: e.target.value }))} /></div>
            <button className="btn btn-accent" onClick={aplicarAjuste}>Aplicar ajuste</button>
          </div>
        )}

        <div className="card">
          <div className="card-title">Registros de los trabajadores</div>
          {(!cos || (cos.registros || []).length === 0) && <div className="text-muted text-sm">Sin registros individuales todavía</div>}
          {(cos?.registros || []).map(reg => (
            <div key={reg.id} className="list-item">
              <div className="li-icon"><Ic e={reg.registradoPor?.tipo === "cuadrilla" ? "👥" : "👷"} /></div>
              <div className="li-body">
                <div className="li-title" style={reg.cancelado ? { textDecoration: "line-through", opacity: .6 } : null}>{nombreEjecutor(reg.registradoPor)}</div>
                <div className="li-sub">{fechaDicha(reg.fecha)}{reg.nota ? ` · ${reg.nota}` : ""}</div>
                {reg.cancelado && <div className="li-sub" style={{ color: "var(--red)" }}>Cancelado por {reg.cancelado.por || "—"}: «{reg.cancelado.motivo}». No cuenta.</div>}
              </div>
              <div className="li-right" style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <div className="li-val" style={reg.cancelado ? { textDecoration: "line-through", opacity: .6 } : null}>{fmtN(reg.cantidad)} {reg.unidad}</div>
                {!reg.cancelado && <button className="btn-ghost" style={{ padding: 2, fontSize: 13, color: "var(--red)" }} aria-label={`Cancelar el registro de ${fmtN(reg.cantidad)} ${reg.unidad}`}
                  onClick={async () => { const motivo = (await pedirTexto("¿Por qué se cancela este registro de cosecha? Queda escrito con tu nombre.")); if (motivo == null) return; const r = cancelarRegistroDeCosecha(cos, reg.id, { motivo, quien: session?.nombre || "", cuando: new Date().toISOString() }); if (r.ok) upd("cosechas", r.cosecha); else avisar(r.dice); }}><Ic e="🗑" /></button>}
              </div>
            </div>
          ))}
        </div>

        {cos && (cos.usosSemilla || []).length > 0 && (
          <div className="card">
            <div className="card-title">Apartado como semilla</div>
            {cos.usosSemilla.map(u => (
              <div key={u.id} className="list-item">
                <div className="li-icon"><Ic e="🌱" /></div>
                <div className="li-body"><div className="li-title" style={u.cancelado ? { textDecoration: "line-through", opacity: .6 } : null}>{u.nota || "Semilla"}</div><div className="li-sub">{fechaDicha(u.fecha)}</div>
                  {u.cancelado && <div className="li-sub" style={{ color: "var(--red)" }}>Lo quitó {u.cancelado.por || "—"}: «{u.cancelado.motivo}». No cuenta.</div>}</div>
                <div className="li-right" style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <div className="li-val" style={u.cancelado ? { textDecoration: "line-through", opacity: .6 } : null}>{fmtN(u.cantidad)} {r.unidad}</div>
                  {!u.cancelado && <button className="btn-ghost" style={{ padding: 2, fontSize: 13, color: "var(--red)" }} aria-label={`Quitar el apartado de ${fmtN(u.cantidad)} ${r.unidad}`} onClick={() => regresarSemilla(u)}><Ic e="🗑" /></button>}
                </div>
              </div>
            ))}
          </div>
        )}

        {cos && (cos.ajustes || []).length > 0 && (
          <div className="card">
            <div className="card-title">Ajustes manuales</div>
            {cos.ajustes.map(aj => (
              <div key={aj.id} className="list-item">
                <div className="li-icon" style={{ background: "rgba(74,159,212,.12)" }}><Ic e="⚖️" /></div>
                <div className="li-body">
                  <div className="li-title">{aj.motivo}</div>
                  <div className="li-sub">{fechaDicha(aj.fecha)} · {aj.ajustadoPor?.nombre || "—"}</div>
                </div>
                <div className="li-right"><div className="li-val" style={{ color: aj.delta >= 0 ? "var(--safe)" : "var(--red)" }}>{aj.delta >= 0 ? "+" : ""}{fmtN(aj.delta)}</div></div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default GestionCosechas;

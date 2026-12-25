// La pantalla «CuadrillasDelDia» y lo que sólo ella usa. Salió de App.jsx TAL CUAL (etapa 3 de docs/PARTIR-APP.md): se baja hasta
// que se abre (src/perezosa.jsx). Lo que comparte con otras pantallas lo trae de ../piezas.jsx.
import { useState } from "react";
import { estaVigente, cambioPermitido, cancelarEvento } from "../eventos.js";
import { ajusteVigente } from "../cuadrillas.js";
import { registrarCuadrilla, registrarTraslado, integrantesConocidos, yaTieneTraslado, pagosDe, CRITERIOS_FLETE, capturasAnterioresDe } from "../eventuales.js";
import { catalogoEn as catalogoDeActividades } from "../actividades.js";
import { fmt, fmtN, enPlural } from "../calculos";
import { today, AvisoReentrada, quienDe } from "../piezas.jsx";
import { enUso } from "../facilidad.js";

// Las cuadrillas eventuales: quiénes vinieron hoy, a qué parcela, a hacer qué,
// cómo cobran y cómo llegaron. Una captura por cuadrilla y actividad.
function CuadrillasDelDia({ data, add, upd, session, onClose }) {
  const hoy = today();
  const F0 = { cuadrillaId: "", otra: "", responsable: "", parcelaId: "", actividad: "", otraAct: "", modalidad: "dia", pagoTodos: "", gente: [{ nombre: "", valor: "" }], unidad: "caja", tarifa: "", soloTotal: false, total: "", parejo: false, transporte: "", vehiculoId: "", flete: "", fecha: hoy, precio: "", cuantos: "", hectareas: "", nota: "" };
  const [form, setForm] = useState(null);
  const [dia, setDia] = useState(hoy);
  const [dice, setDice] = useState("");
  const [cancelando, setCancelando] = useState(null);     // { evento, motivo }
  const quien = quienDe(session);
  const catalogo = data.cuadrillas || [];
  const parcela = (id) => (data.parcelas || []).find(p => p.id === id)?.nombre || "Parcela que no está en este aparato";
  const deHoy = (data.eventos || []).filter(e => e.tipo === "cuadrilla_dia" && e.fecha === dia).sort((a, b) => a.capturado.localeCompare(b.capturado));
  const trasladosHoy = (data.eventos || []).filter(e => e.tipo === "traslado_cuadrilla" && e.fecha === dia && estaVigente(e));
  const actividades = [...new Set([...catalogoDeActividades(data.eventos, today()).nombres(["campo"]), ...(data.eventos || []).filter(e => e.tipo === "cuadrilla_dia").map(e => e.datos.actividad)])].sort((a, b) => a.localeCompare(b));
  const elegida = form && catalogo.find(c => c.id === form.cuadrillaId);
  const esInd = form?.cuadrillaId === "__ind__";
  const idCq = form ? (esInd ? "independientes" : form.cuadrillaId === "__otra__" ? `sin-catalogo:${form.otra.trim().toLowerCase()}` : form.cuadrillaId) : "";
  const nombreCq = form ? (esInd ? "Temporales independientes" : form.cuadrillaId === "__otra__" ? form.otra : elegida?.nombre || "") : "";
  const conocidos = form && idCq ? integrantesConocidos(data.eventos, idCq) : [];
  const fechaReg = form?.fecha || hoy;
  const yaLlegaron = form && idCq ? yaTieneTraslado(data.eventos, idCq, fechaReg) : false;
  // Lo que ese día ya se capturó de esta cuadrilla por la pantalla anterior: al guardar aquí, deja de contar.
  const anteriores = form && idCq ? capturasAnterioresDe(data.actividades, idCq, fechaReg) : [];
  const pon = (cambios) => setForm(f => ({ ...f, ...cambios }));
  const ponGente = (i, cambios) => setForm(f => ({ ...f, gente: f.gente.map((g, k) => (k === i ? { ...g, ...cambios } : g)) }));
  const gente = form ? form.gente.filter(g => g.nombre.trim()) : [];

  const guardar = () => {
    const ahora = new Date().toISOString();
    if (fechaReg > hoy) { setDice("No se registra un día que todavía no llega."); return; }
    // De otro día: pasó ese día (a mediodía del rancho), y se capturó hoy.
    const paso = fechaReg === hoy ? ahora : new Date(`${fechaReg}T12:00:00`).toISOString();
    const comun = { independiente: esInd, cuadrillaId: esInd ? "independientes" : form.cuadrillaId === "__otra__" ? null : form.cuadrillaId, cuadrilla: nombreCq, responsable: esInd ? "" : form.responsable, parcelaId: form.parcelaId,
      actividad: form.actividad === "__otra__" ? form.otraAct : form.actividad, hectareas: form.hectareas, nota: form.nota, fecha: fechaReg, cuando: paso, capturado: ahora, quien };
    const res = form.modalidad === "precio"
      ? registrarCuadrilla({ ...comun, modalidad: "precio", precio: { monto: form.precio, nombres: gente.map(g => g.nombre), personas: form.cuantos } })
      : form.modalidad === "dia"
      ? registrarCuadrilla({ ...comun, modalidad: "dia", integrantes: gente.map(g => ({ nombre: g.nombre, pagoDia: g.valor || form.pagoTodos })) })
      : registrarCuadrilla({ ...comun, modalidad: "destajo", destajo: { unidad: form.unidad, tarifa: form.tarifa, produccion: gente.map(g => ({ nombre: g.nombre, cantidad: form.soloTotal ? "" : g.valor })), total: form.soloTotal ? form.total : "", autorizoParejo: form.soloTotal && form.parejo ? session.nombre : "" } });
    if (!res.ok) { setDice(res.dice); return; }
    let traslado = null;
    if (!yaLlegaron) {
      if (!form.transporte) { setDice("Falta decir cómo llegaron (si no se sabe, escoge \"Sin transporte registrado\")."); return; }
      const v = (data.maquinaria || []).find(m => m.id === form.vehiculoId);
      const t = registrarTraslado({ cuadrillaId: comun.cuadrillaId, cuadrilla: nombreCq, tipo: form.transporte, vehiculoId: form.vehiculoId, vehiculo: v?.nombre || "", monto: form.flete, km: form.km, personas: gente.length || Number(form.cuantos) || 0, fecha: fechaReg, cuando: paso, capturado: ahora, quien });
      if (!t.ok) { setDice(t.dice); return; }
      traslado = t.evento;
    }
    add("eventos", res.evento); if (traslado) add("eventos", traslado);
    setDia(fechaReg); setForm(null); setDice("");
  };
  const cancelarRegistro = () => {
    const res = cancelarEvento(cancelando.evento, { motivo: cancelando.motivo, quien, cuando: new Date().toISOString() });
    if (!res.ok) { setDice(res.dice); return; }
    if (cambioPermitido(cancelando.evento, res.evento)) upd("eventos", res.evento);
    setCancelando(null); setDice("");
  };

  if (form) {
    const totalDia = gente.reduce((s, g) => s + (Number(g.valor || form.pagoTodos) || 0), 0);
    const unidades = form.soloTotal ? Number(form.total) || 0 : gente.reduce((s, g) => s + (Number(g.valor) || 0), 0);
    return (
      <div>
        <div className="top-bar"><button className="btn-ghost" onClick={() => { setForm(null); setDice(""); }}>‹</button><h2>Registrar cuadrilla</h2></div>
        <div className="section-pad">
          <div className="card">
            <div className="form-group"><label className="form-label" htmlFor="cq-fecha">Día en que trabajaron</label><input id="cq-fecha" type="date" className="inp" max={hoy} value={form.fecha} onChange={e => pon({ fecha: e.target.value || hoy })} /></div>
            <div className="form-group"><label className="form-label" htmlFor="cq-cual">Cuadrilla</label>
              <select id="cq-cual" className="inp" value={form.cuadrillaId} onChange={e => { const c = catalogo.find(x => x.id === e.target.value); pon({ cuadrillaId: e.target.value, responsable: c?.responsable || form.responsable }); }}>
                <option value="">¿Cuál vino?</option>
                {catalogo.map(c => <option key={c.id} value={c.id}>{c.nombre}</option>)}
                <option value="__otra__">Otra que no está en la lista…</option>
                <option value="__ind__">Trabajadores temporales independientes (sin cuadrilla)</option>
              </select></div>
            {form.cuadrillaId === "__ind__" && <div className="text-xs text-muted" style={{ margin: "-6px 0 12px" }}>No vienen con un responsable: se le paga a cada quien, directo, por día o por destajo.</div>}
            {form.cuadrillaId === "__otra__" && <input className="inp" aria-label="Nombre de la cuadrilla" placeholder="¿Cómo se le conoce?" value={form.otra} onChange={e => pon({ otra: e.target.value })} style={{ marginBottom: 12 }} />}
            {form.cuadrillaId !== "__ind__" && <div className="form-group"><label className="form-label" htmlFor="cq-resp">Responsable</label><input id="cq-resp" className="inp" placeholder="Quién viene a cargo" value={form.responsable} onChange={e => pon({ responsable: e.target.value })} /></div>}
            <select className="inp" aria-label="Parcela" value={form.parcelaId} onChange={e => pon({ parcelaId: e.target.value })} style={{ marginBottom: 8 }}>
              <option value="">¿En qué parcela?</option>{enUso(data.parcelas).map(p => <option key={p.id} value={p.id}>{p.nombre}</option>)}
            </select>
            {form.parcelaId && <AvisoReentrada data={data} parcelaId={form.parcelaId} />}
            <select className="inp" aria-label="Qué hicieron" value={form.actividad} onChange={e => pon({ actividad: e.target.value })}>
              <option value="">¿Haciendo qué?</option>{actividades.map(a => <option key={a} value={a}>{a}</option>)}<option value="__otra__">Otra cosa…</option>
            </select>
            {form.actividad === "__otra__" && <input className="inp" aria-label="Otra actividad" placeholder="¿Qué hicieron?" value={form.otraAct} onChange={e => pon({ otraAct: e.target.value })} style={{ marginTop: 8 }} />}
            <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
              <input className="inp" type="number" inputMode="decimal" aria-label="Hectáreas trabajadas" placeholder="Hectáreas (opcional)" value={form.hectareas} onChange={e => pon({ hectareas: e.target.value })} style={{ flex: 1 }} />
              <input className="inp" aria-label="Nota" placeholder="Nota (opcional)" value={form.nota} onChange={e => pon({ nota: e.target.value })} style={{ flex: 2 }} />
            </div>
          </div>
          {anteriores.length > 0 && (
            <div className="card" style={{ borderColor: "var(--gold)" }}>
              <div className="card-title" style={{ color: "var(--gold)" }}>Ese día ya está capturado por la pantalla anterior</div>
              <div className="text-sm">{anteriores.length}{enPlural(" registro(s) por ", anteriores.length)}{fmt(anteriores.reduce((t, a) => t + (Number(a.costoMO) || 0), 0))}. Si guardas éste, <b>el pago de ese día sale de aquí</b> y lo anterior deja de contar (no se borra). Nunca se suman los dos.</div>
            </div>
          )}

          <div className="card">
            <div className="card-title">Cómo cobran</div>
            <div className="tabs-pill" style={{ padding: "0 0 12px" }}>
              <button className={`tab-pill${form.modalidad === "dia" ? " active" : ""}`} onClick={() => pon({ modalidad: "dia", gente: form.gente.map(g => ({ ...g, valor: "" })) })}>Por día</button>
              <button className={`tab-pill${form.modalidad === "destajo" ? " active" : ""}`} onClick={() => pon({ modalidad: "destajo", gente: form.gente.map(g => ({ ...g, valor: "" })) })}>Destajo</button>
              {!esInd && <button className={`tab-pill${form.modalidad === "precio" ? " active" : ""}`} onClick={() => pon({ modalidad: "precio", soloTotal: false, gente: form.gente.map(g => ({ ...g, valor: "" })) })}>Precio por el trabajo</button>}
            </div>
            {form.modalidad === "precio" && <>
              <div className="form-group"><label className="form-label" htmlFor="cq-precio">En cuánto se acordó todo el trabajo ($)</label><input id="cq-precio" className="inp" type="number" inputMode="decimal" value={form.precio} onChange={e => pon({ precio: e.target.value })} /></div>
              <div className="form-group"><label className="form-label" htmlFor="cq-cuantos">Cuántos vinieron (si no se anotan los nombres)</label><input id="cq-cuantos" className="inp" type="number" inputMode="numeric" value={form.cuantos} onChange={e => pon({ cuantos: e.target.value })} /></div>
              <div className="text-xs text-muted" style={{ marginBottom: 8 }}>Es un pago al grupo: no se le calcula a cada persona cuánto le tocó.</div>
            </>}
            {form.modalidad === "dia" && <div className="form-group"><label className="form-label" htmlFor="cq-todos">Pago por día de cada persona ($)</label><input id="cq-todos" className="inp" type="number" inputMode="decimal" placeholder="Lo mismo para todos, salvo quien tenga otro" value={form.pagoTodos} onChange={e => pon({ pagoTodos: e.target.value })} /></div>}
            {form.modalidad === "destajo" && (
              <div style={{ display: "flex", gap: 8 }}>
                <div className="form-group" style={{ flex: 1 }}><label className="form-label" htmlFor="cq-u">Se paga por</label><input id="cq-u" className="inp" value={form.unidad} onChange={e => pon({ unidad: e.target.value })} /></div>
                <div className="form-group" style={{ flex: 1 }}><label className="form-label" htmlFor="cq-t">A cómo cada una ($)</label><input id="cq-t" className="inp" type="number" inputMode="decimal" value={form.tarifa} onChange={e => pon({ tarifa: e.target.value })} /></div>
              </div>
            )}
            <div className="flex-b" style={{ marginBottom: 6 }}>
              <span className="form-label" style={{ marginBottom: 0 }}>Quiénes vinieron ({gente.length})</span>
              {conocidos.length > 0 && gente.length === 0 && <button className="acc-link" onClick={() => pon({ gente: conocidos.map(c => ({ nombre: c.nombre, valor: form.modalidad === "dia" && c.pagoDia ? String(c.pagoDia) : "" })) })}>Los de la vez pasada ({conocidos.length})</button>}
            </div>
            {form.gente.map((g, i) => (
              <div key={i} className="dj-fila" style={{ gridTemplateColumns: form.soloTotal || form.modalidad === "precio" ? "1fr 34px" : "1fr 96px 34px" }}>
                <input className="inp" aria-label={`Nombre ${i + 1}`} placeholder="Nombre" value={g.nombre} onChange={e => ponGente(i, { nombre: e.target.value })} />
                {!form.soloTotal && form.modalidad !== "precio" && <input className="inp" type="number" inputMode="decimal" aria-label={form.modalidad === "dia" ? `Pago de ${g.nombre || i + 1}` : `Cuánto hizo ${g.nombre || i + 1}`} placeholder={form.modalidad === "dia" ? (form.pagoTodos || "$") : form.unidad} value={g.valor} onChange={e => ponGente(i, { valor: e.target.value })} />}
                <button className="btn-ghost" title="Quitar" onClick={() => pon({ gente: form.gente.length > 1 ? form.gente.filter((_, k) => k !== i) : [{ nombre: "", valor: "" }] })}>×</button>
              </div>
            ))}
            <button className="acc-todo" style={{ marginTop: 6 }} onClick={() => pon({ gente: [...form.gente, { nombre: "", valor: "" }] })}>Agregar persona</button>
            {form.modalidad === "destajo" && <>
              <button className="acc-link" style={{ padding: "10px 0 4px" }} onClick={() => pon({ soloTotal: !form.soloTotal, parejo: false })}>{form.soloTotal ? "Tengo cuánto hizo cada quien" : "Sólo tengo el total del grupo"}</button>
              {form.soloTotal && <>
                <div className="form-group"><label className="form-label" htmlFor="cq-total">Total del grupo ({form.unidad})</label><input id="cq-total" className="inp" type="number" inputMode="decimal" value={form.total} onChange={e => pon({ total: e.target.value })} /></div>
                <label className="dj-parejo"><input type="checkbox" checked={form.parejo} onChange={e => pon({ parejo: e.target.checked })} /> No se sabe cuánto hizo cada quien: repartirlo parejo. Lo autorizo yo, {session.nombre}.</label>
              </>}
            </>}
            {form.modalidad === "dia" && totalDia > 0 && <div className="text-sm" style={{ marginTop: 10 }}>Son <b>{fmt(totalDia)}</b> entre {gente.length}.</div>}
            {form.modalidad === "destajo" && unidades > 0 && Number(form.tarifa) > 0 && <div className="text-sm" style={{ marginTop: 10 }}>Son {fmtN(unidades)} {form.unidad}: <b>{fmt(unidades * Number(form.tarifa))}</b>.</div>}
          </div>

          <div className="card">
            <div className="card-title">Cómo llegaron</div>
            {yaLlegaron ? <div className="text-sm text-muted">Su transporte de ese día ya está registrado. No se vuelve a capturar.</div> : <>
              <select className="inp" aria-label="Transporte" value={form.transporte} onChange={e => pon({ transporte: e.target.value })} style={{ marginBottom: 8 }}>
                <option value="">Escoge…</option>
                <option value="propio">En un vehículo del rancho</option>
                <option value="flete">En un flete que se pagó</option>
                <option value="ninguno">Sin transporte registrado</option>
              </select>
              {form.transporte === "propio" && <>
                <select className="inp" aria-label="Vehículo" value={form.vehiculoId} onChange={e => pon({ vehiculoId: e.target.value })} style={{ marginBottom: 6 }}>
                  <option value="">¿En cuál?</option>{enUso(data.maquinaria).map(m => <option key={m.id} value={m.id}>{m.nombre}</option>)}
                </select>
                <input className="inp" type="number" inputMode="decimal" aria-label="Kilómetros del viaje" placeholder="Kilómetros del viaje (opcional)" value={form.km || ""} onChange={e => pon({ km: e.target.value })} style={{ marginBottom: 6 }} />
                <div className="text-xs text-muted">No se le pone importe: lo que cuesta ese viaje sale del combustible, el mantenimiento y el operador del vehículo. Ponerlo aquí lo contaría dos veces.{(data.maquinaria || []).length === 0 ? " Todavía no hay vehículos dados de alta en Equipo." : ""}</div>
              </>}
              {form.transporte === "flete" && <>
                <input className="inp" type="number" inputMode="decimal" aria-label="Cuánto se pagó de flete" placeholder="¿Cuánto se pagó de flete? ($)" value={form.flete} onChange={e => pon({ flete: e.target.value })} style={{ marginBottom: 6 }} />
                <div className="text-xs text-muted">Se reparte así: {CRITERIOS_FLETE[ajusteVigente(data.eventos, "criterio_flete").valor].toLowerCase()}. Un administrador lo cambia en Mano de obra.</div>
              </>}
            </>}
          </div>
          {dice && <div className="text-sm" style={{ color: "var(--red)", marginBottom: 10 }}>{dice}</div>}
          <button className="btn btn-accent" style={{ width: "100%" }} onClick={guardar}>Guardar</button>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="top-bar"><button className="btn-ghost" onClick={onClose}>‹</button><h2>Cuadrillas</h2></div>
      <div className="section-pad">
        <button className="btn btn-accent" style={{ width: "100%", marginBottom: 10 }} onClick={() => { setForm({ ...F0, fecha: dia }); setDice(""); }}>Registrar una cuadrilla</button>
        <div className="form-group"><label className="form-label" htmlFor="cq-dia">Ver el día</label><input id="cq-dia" type="date" className="inp" max={hoy} value={dia} onChange={e => setDia(e.target.value || hoy)} /></div>
        {deHoy.length === 0 && <div className="card"><div className="text-sm text-muted">{dia === hoy ? "Hoy" : "Ese día"} no se ha registrado ninguna cuadrilla. Aquí van los grupos eventuales que llegan juntos; los trabajadores de planta checan con su credencial y se asignan en Equipos de trabajo.</div></div>}
        {deHoy.map(e => {
          const vive = estaVigente(e); const pagos = pagosDe(e); const t = trasladosHoy.find(x => x.datos.cuadrillaId === e.datos.cuadrillaId);
          return (
            <div key={e.id} className="card" style={{ opacity: vive ? 1 : 0.55 }}>
              <div className="flex-b"><span className="card-title" style={{ marginBottom: 0, textDecoration: vive ? "none" : "line-through" }}>{e.datos.cuadrilla}</span><b>{fmt(pagos.reduce((s, p) => s + p.monto, 0))}</b></div>
              <div className="text-sm" style={{ margin: "2px 0 8px" }}>{parcela(e.datos.parcelaId)} · {e.datos.actividad} · {enPlural(`${e.datos.modalidad === "precio" ? e.datos.precio.personas : pagos.length} persona(s)`)} · {e.datos.modalidad === "dia" ? "pago por día" : e.datos.modalidad === "precio" ? "precio por el trabajo" : `destajo a ${fmt(e.datos.destajo.tarifa)} por ${e.datos.destajo.unidad}`}{e.datos.hectareas ? ` · ${fmtN(e.datos.hectareas)} ha` : ""}</div>
              {e.datos.nota && <div className="text-xs text-muted" style={{ marginBottom: 6 }}>"{e.datos.nota}"</div>}
              {pagos.map(p => <div key={p.persona} className="mo-act"><span>{p.persona}</span><span className="text-muted">{p.unidades != null ? `${fmtN(p.unidades)} ${e.datos.destajo.unidad}${p.parejo ? " (parejo)" : ""}` : ""}</span><b>{fmt(p.monto)}</b></div>)}
              <div className="text-xs text-muted" style={{ marginTop: 8 }}>
                {e.datos.responsable ? `Responsable: ${e.datos.responsable} · ` : ""}{t ? (t.datos.tipo === "flete" ? `Flete externo de ${fmt(t.datos.monto)}` : t.datos.tipo === "propio" ? `Llegaron en ${t.datos.vehiculo || "vehículo del rancho"}` : "Sin transporte registrado") : "Transporte sin registrar"} · Lo registró {e.quien?.nombre}
                {e.estado === "cancelado" ? ` · CANCELADO por ${e.cancelado?.por?.nombre}: "${e.cancelado?.motivo}"` : ""}
              </div>
              {vive && <div className="jor-acc"><button onClick={() => { setCancelando({ evento: e, motivo: "" }); setDice(""); }}>Cancelar este registro</button></div>}
            </div>
          );
        })}
      </div>
      {cancelando && (
        <div className="modal-overlay" onClick={ev => { if (ev.target === ev.currentTarget) setCancelando(null); }}>
          <div className="modal-sheet">
            <div className="card-title">Cancelar el registro de {cancelando.evento.datos.cuadrilla}</div>
            <div className="text-sm text-muted" style={{ marginBottom: 10 }}>No se borra: queda tachado, con quién lo canceló y por qué, y deja de contar en los costos. Si había un error, se registra otra vez bien.</div>
            <input className="inp" aria-label="Por qué se cancela" placeholder="Por qué (queda escrito)" value={cancelando.motivo} onChange={ev => setCancelando(c => ({ ...c, motivo: ev.target.value }))} style={{ marginBottom: 10 }} />
            {dice && <div className="text-sm" style={{ color: "var(--red)", marginBottom: 8 }}>{dice}</div>}
            <div style={{ display: "flex", gap: 8 }}>
              <button className="btn btn-outline" style={{ flex: 1 }} onClick={() => setCancelando(null)}>No</button>
              <button className="btn btn-accent" style={{ flex: 1 }} onClick={cancelarRegistro}>Cancelar registro</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default CuadrillasDelDia;

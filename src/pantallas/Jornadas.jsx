// La pantalla «Jornadas» y lo que sólo ella usa. Salió de App.jsx TAL CUAL (etapa 3 de docs/PARTIR-APP.md): se baja hasta
// que se abre (src/perezosa.jsx). Lo que comparte con otras pantallas lo trae de ../piezas.jsx.
import { useState } from "react";
import { estaVigente, cambioPermitido } from "../eventos.js";
import { marcaQueFalto, cancelarMarca, cambiarHoraDeMarca, voltearMarca, resumenDelDia as resumenDeAsistencia, horasYMinutos } from "../checador.js";
import { textoDeMarcaGps } from "../gps.js";
import { diaDeCadaQuien } from "../diaDeCadaQuien.js";
import { fechaLarga } from "../icons.jsx";
import { today, horaCorta, quienDe, ReglasDelRancho } from "../piezas.jsx";

// El día de un vistazo, y el lugar donde se corrige una marca — siempre con motivo.
function Jornadas({ data, add, upd, session, onNav, onClose }) {
  const hoy = today();
  const [fecha, setFecha] = useState(hoy);
  const [abierto, setAbierto] = useState(null);         // trabajadorId
  const [form, setForm] = useState(null);               // { que, marca?, sentido, hora, motivo }
  const [dice, setDice] = useState("");
  const puedeCorregir = ["admin", "encargado"].includes(session.role);
  const trabajadores = data.trabajadores || [];
  const nombre = (id) => trabajadores.find(t => t.id === id)?.nombre || "Trabajador que no está en este aparato";
  const r = resumenDeAsistencia(data.eventos, trabajadores, { fecha, hoy, ahora: new Date().toISOString() });
  // De quien no checó, lo que ya está registrado de su día en otra pantalla.
  const D = diaDeCadaQuien({ asistencia: data.asistencia, actividades: data.actividades, partes: data.manoDeObraEventos?.partes, eventos: data.eventos || [], raya: data.costoRaya?.actividades, dias: [fecha] });
  const parcelaDe = (v) => (v.parcelaId ? (data.parcelas || []).find(p => p.id === v.parcelaId)?.nombre || "" : v.bodega ? "bodega" : v.vehiculo || "");
  const loQueSeSabe = (id) => { const e = D.estado(id, fecha);
    if (e === "dicho") return D.nombreDeClase(id, fecha);
    if (e === "en-tabla") return `En la tabla del día: ${[...new Set(D.enLaTabla(id, fecha).map(v => [v.actividad, parcelaDe(v)].filter(Boolean).join(", ")))].join("; ")}. Le falta su entrada y su salida.`;
    if (e === "ok" && D.enRaya(id, fecha).length) return `En la raya de Excel: ${[...new Set(D.enRaya(id, fecha).map(a => [a.tipo, parcelaDe({ parcelaId: a.parcelaId, bodega: a.esBodega })].filter(Boolean).join(", ")))].join("; ")}.`;
    return e === "ok" ? "Su trabajo de ese día está capturado a mano." : e === "sin-actividad" ? "Está palomeado; falta decir en qué trabajó." : e === "falta" ? "Se marcó que no vino." : ""; };
  const todasLasMarcas = (tid) => (data.eventos || []).filter(e => e.tipo === "marca" && e.fecha === fecha && e.datos?.trabajadorId === tid).sort((a, b) => a.cuando.localeCompare(b.cuando));
  const aIso = (hhmm) => new Date(`${fecha}T${hhmm}:00`).toISOString();

  const aplicar = () => {
    const op = { motivo: form.motivo, quien: quienDe(session), cuando: new Date().toISOString() };
    let res;
    if (form.que === "falto") {
      res = marcaQueFalto({ trabajadorId: abierto, sentido: form.sentido, cuando: aIso(form.hora), fecha, motivo: form.motivo, quien: op.quien, capturado: op.cuando });
      if (res.ok) add("eventos", res.evento);
    } else if (form.que === "cancelar") {
      res = cancelarMarca(form.marca, op);
      if (res.ok && cambioPermitido(form.marca, res.evento)) upd("eventos", res.evento);
    } else {
      res = form.que === "voltear" ? voltearMarca(form.marca, op) : cambiarHoraDeMarca(form.marca, aIso(form.hora), op);
      if (res.ok) { add("eventos", res.nuevo); upd("eventos", res.anterior); }
    }
    if (!res.ok) { setDice(res.dice); return; }
    setForm(null); setDice("");
  };

  const fila = (j, linea, tono) => (
    <button key={j.trabajadorId} className="jor-fila" onClick={() => { setAbierto(j.trabajadorId); setForm(null); setDice(""); }}>
      <span className={`jor-punto ${tono}`} />
      <span className="mn-tx" style={{ flex: 1 }}><span className="mn-n">{nombre(j.trabajadorId)}</span><span className="mn-s">{linea}</span></span>
      {j.aMano && <span className="jor-etq">a mano</span>}
      <span className="mn-fl">›</span>
    </button>
  );
  const lineaDe = (j) => {
    const e = j.tramos[0]?.entrada, lug = j.lugar?.tipo !== "nave" ? ` · ${j.lugar.nombre}` : "";
    if (j.adentro) return `Entró ${e ? horaCorta(e.cuando) : "?"} · lleva ${horasYMinutos(j.minutos + j.minutosCorriendo)}${lug}`;
    if (j.avisos.length) return j.avisos[0];
    return `${horasYMinutos(j.minutos)} en el rancho${lug}`;
  };

  if (abierto) {
    const j = r.jornadas.find(x => x.trabajadorId === abierto);
    const marcas = todasLasMarcas(abierto);
    return (
      <div>
        <div className="top-bar"><button className="btn-ghost" onClick={() => setAbierto(null)}>‹</button><h2>{nombre(abierto)}</h2></div>
        <div className="section-pad">
          <div className="card">
            <div className="card-title" style={{ marginBottom: 4 }}>{fechaLarga(new Date(fecha + "T12:00:00"))}</div>
            <div className="text-sm" style={{ marginBottom: 6 }}>{j ? (j.adentro ? `Está adentro. Lleva ${horasYMinutos(j.minutos + j.minutosCorriendo)}.` : `Horas que se saben: ${horasYMinutos(j.minutos)}.`) : "No tiene marcas vigentes este día."}</div>
            {j?.avisos.map((a, i) => <div key={i} className="text-sm" style={{ color: "var(--gold)" }}>{a}</div>)}
            <div className="text-xs text-muted" style={{ marginTop: 8 }}>Estas son horas en el rancho. A qué parcela se cargan lo dice su asignación en Equipos de trabajo, no esta pantalla.</div>
          </div>
          <div className="card">
            <div className="card-title">Sus marcas</div>
            {marcas.length === 0 && <div className="text-sm text-muted">Ninguna.</div>}
            {marcas.map(m => {
              const vive = estaVigente(m);
              return (
                <div key={m.id} className="jor-marca" style={{ opacity: vive ? 1 : 0.55 }}>
                  <div style={{ textDecoration: vive ? "none" : "line-through" }}>
                    <b>{horaCorta(m.cuando)}</b> · {m.datos.sentido} · {m.datos.via === "qr" ? "credencial" : m.datos.via === "pin" ? "PIN" : m.datos.via === "telefono_propio" ? "su teléfono" : m.datos.via === "remoto" ? `directo a ${m.datos.lugar?.nombre || "campo"}` : "puesta a mano"}
                    {m.datos.desdeSuTelefono && <div className="text-xs" style={{ color: m.datos.porRevisar || m.datos.gps?.estado === "en_otro_rancho" ? "var(--gold)" : "var(--muted)" }}>{textoDeMarcaGps(m)}</div>}
                  </div>
                  <div className="text-xs text-muted">
                    La registró {m.quien?.nombre || "—"}
                    {m.datos.motivo ? ` · "${m.datos.motivo}"` : ""}{m.datos.motivoCorreccion ? ` · corrección: "${m.datos.motivoCorreccion}"` : ""}
                    {m.estado === "cancelado" ? ` · CANCELADA por ${m.cancelado?.por?.nombre || "—"}: "${m.cancelado?.motivo || ""}"` : ""}
                    {m.estado === "corregido" ? " · se corrigió (ver la siguiente)" : ""}
                  </div>
                  {vive && puedeCorregir && (
                    <div className="jor-acc">
                      <button onClick={() => setForm({ que: "hora", marca: m, hora: new Date(m.cuando).toTimeString().slice(0, 5), motivo: "" })}>Cambiar hora</button>
                      <button onClick={() => setForm({ que: "voltear", marca: m, motivo: "" })}>Era {m.datos.sentido === "entrada" ? "salida" : "entrada"}</button>
                      <button onClick={() => setForm({ que: "cancelar", marca: m, motivo: "" })}>Cancelar</button>
                    </div>
                  )}
                </div>
              );
            })}
            {puedeCorregir && !form && <button className="acc-todo" onClick={() => setForm({ que: "falto", sentido: j?.tramos.some(t => t.entrada && !t.salida) ? "salida" : "entrada", hora: "", motivo: "" })}>Poner una marca que faltó</button>}
          </div>
          {form && (
            <div className="card">
              <div className="card-title">{form.que === "falto" ? "Marca que faltó" : form.que === "cancelar" ? `Cancelar la marca de las ${horaCorta(form.marca.cuando)}` : form.que === "voltear" ? `La de las ${horaCorta(form.marca.cuando)} era ${form.marca.datos.sentido === "entrada" ? "salida" : "entrada"}` : `Cambiar la hora de las ${horaCorta(form.marca.cuando)}`}</div>
              {form.que === "falto" && (
                <div className="form-group"><label className="form-label">Qué faltó</label>
                  <select className="inp" value={form.sentido} onChange={e => setForm(f => ({ ...f, sentido: e.target.value }))}><option value="entrada">Entrada</option><option value="salida">Salida</option></select></div>
              )}
              {(form.que === "falto" || form.que === "hora") && (
                <div className="form-group"><label className="form-label" htmlFor="jor-hora">Hora que vale</label>
                  <input id="jor-hora" type="time" className="inp" value={form.hora} onChange={e => setForm(f => ({ ...f, hora: e.target.value }))} /></div>
              )}
              <div className="form-group"><label className="form-label" htmlFor="jor-motivo">Por qué (queda escrito)</label>
                <input id="jor-motivo" className="inp" placeholder="Ej: se le olvidó checar al salir" value={form.motivo} onChange={e => setForm(f => ({ ...f, motivo: e.target.value }))} /></div>
              {dice && <div className="text-sm" style={{ color: "var(--red)", marginBottom: 8 }}>{dice}</div>}
              <div style={{ display: "flex", gap: 8 }}>
                <button className="btn btn-outline" style={{ flex: 1 }} onClick={() => { setForm(null); setDice(""); }}>No</button>
                <button className="btn btn-accent" style={{ flex: 1 }} disabled={(form.que === "falto" || form.que === "hora") && !form.hora} onClick={aplicar}>Guardar</button>
              </div>
              <div className="text-xs text-muted" style={{ marginTop: 8 }}>Nada se borra: la marca original queda en el historial con quién la cambió y por qué.</div>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="top-bar">
        <button className="btn-ghost" onClick={onClose}>‹</button><h2 style={{ flex: 1 }}>Jornadas</h2>
        {puedeCorregir && <button className="btn btn-outline btn-sm" onClick={() => onNav("checador")}>Checador</button>}
      </div>
      <div className="section-pad">
        <input type="date" className="inp" value={fecha} max={hoy} onChange={e => setFecha(e.target.value || hoy)} aria-label="Día" style={{ marginBottom: 12 }} />
        <div className="stat-row chk-tres">
          <div className="stat-card"><div className="stat-label">{fecha === hoy ? "Adentro" : "Sin cerrar"}</div><div className="stat-val">{fecha === hoy ? r.adentro.length : r.porRevisar.length}</div></div>
          <div className="stat-card"><div className="stat-label">Checaron</div><div className="stat-val">{r.jornadas.length}</div></div>
          <div className="stat-card"><div className="stat-label">Sin marca</div><div className="stat-val">{r.sinLlegar.length}</div></div>
        </div>
        {r.porRevisar.length > 0 && <div className="card"><div className="card-title" style={{ color: "var(--gold)" }}>Por revisar ({r.porRevisar.length})</div>{r.porRevisar.map(j => fila(j, lineaDe(j), "ambar"))}</div>}
        {r.adentro.length > 0 && <div className="card"><div className="card-title">Adentro ({r.adentro.length})</div>{r.adentro.map(j => fila(j, lineaDe(j), "verde"))}</div>}
        {r.salieron.length > 0 && <div className="card"><div className="card-title">Ya salieron ({r.salieron.length})</div>{r.salieron.map(j => fila(j, lineaDe(j), "gris"))}</div>}
        {r.sinLlegar.length > 0 && (
          <div className="card"><div className="card-title">Sin marca este día ({r.sinLlegar.length})</div>
            <div className="text-xs text-muted" style={{ marginBottom: 6 }}>No quiere decir que faltaron: quiere decir que no checaron. Si se sabe algo de su día por otro lado, aquí se dice.</div>
            {r.sinLlegar.map(t => (
              <button key={t.id} className="jor-fila" onClick={() => { setAbierto(t.id); setForm(null); }}><span className="jor-punto vacio" /><span className="mn-tx" style={{ flex: 1 }}><span className="mn-n">{t.nombre}</span>{loQueSeSabe(t.id) && <span className="mn-s">{loQueSeSabe(t.id)}</span>}</span><span className="mn-fl">›</span></button>
            ))}
          </div>
        )}
        {r.jornadas.length === 0 && r.sinLlegar.length === 0 && <div className="card"><div className="text-sm text-muted">Todavía no hay trabajadores dados de alta ni marcas este día.</div></div>}
        <ReglasDelRancho data={data} add={add} session={session} claves={["ventana_repetida_min"]} />
      </div>
    </div>
  );
}

export default Jornadas;

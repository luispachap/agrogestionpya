// La pantalla «AdminEquipo» y lo que sólo ella usa. Salió de App.jsx TAL CUAL (etapa 3 de docs/PARTIR-APP.md): se baja hasta
// que se abre (src/perezosa.jsx). Lo que comparte con otras pantallas lo trae de ../piezas.jsx.
import { avisar, preguntar, pedirTexto } from "../avisar.js";
import { dejarDeUsar, volverAUsar } from "../facilidad.js";
import { unico, fechaDicha } from "../calculos.js";
import { useState, useMemo } from "react";
import { revisarAlta } from "../acceso.js";
import { trabajoPorPersona, nombresSinDueno } from "../porPersona.js";
import { calendarioActivo, activarCalendario, cerrarCalendario } from "../pagos.js";
import { Ic } from "../icons.jsx";
import { fmt, sumarDinero, vivos, promedioDeSemana, periodoCorto } from "../calculos";
import { today, nombreDeCategoria, quienDe, ReglasDelRancho, revisaFicha, EditorRegistro } from "../piezas.jsx";

/* ════════════ ADMIN EQUIPO ════════════ */
function AdminEquipo({ data, add, upd, del, onBack, onNav, session = { role: "admin", id: "admin", nombre: "Administrador" } }) {
  const [busqP, setBusqP] = useState(""); // buscador de trabajadores
  const [tab, setTab] = useState("planta");
  const [showAdd, setShowAdd] = useState(false);
  const [editItem, setEditItem] = useState(null); // {seccion, registro, campos, titulo}
  const [tForm, setTForm] = useState({ nombre: "", categoria: "jornalero", sueldo_dia: 350, pin: "", codigoNomina: "" });
  const [cqForm, setCqForm] = useState({ nombre: "", responsable: "", miembros: 1, flete_dia: 0, pin: "" });
  const [bonForm, setBonForm] = useState({ trabajadorId: "", monto: 0, anio: new Date().getFullYear(), concepto: "Bono" });
  const [encForm, setEncForm] = useState({ nombre: "", pin: "", sueldo_dia: 0 });
  const [cal, setCal] = useState(null); const [calDice, setCalDice] = useState("");   // activar o quitar el pago por calendario de UN encargado
  const anio = today().slice(0, 4), trabajo = useMemo(() => trabajoPorPersona({ actividades: data.actividadesContables || data.actividades || [], eventos: data.eventos || [], desde: `${anio}-01-01`, hasta: `${anio}-12-31` }), [data.actividadesContables, data.actividades, data.eventos, anio]);
  const sinDueno = useMemo(() => nombresSinDueno({ actividades: data.actividadesContables || [], eventos: data.eventos || [] }), [data.actividadesContables, data.eventos]);
  const cats = ["jornalero", "tractorista", "dronero", "maquinista", "supervisor", "especialista"];
  return (
    <div>
      <div className="top-bar">
        {onBack && <button className="btn-ghost" onClick={onBack}>‹</button>}
        <h2>Fichas del personal</h2>
        {tab !== "maquinaria" && <button className="btn btn-accent btn-sm" onClick={() => setShowAdd(v => !v)}>{showAdd ? "✕" : "+"}</button>}
      </div>
      <div className="tabs-pill">
        {["planta", "externos", "encargados", "cuadrillas", "maquinaria", "incid."].map(t => <button key={t} className={`tab-pill${tab === t ? " active" : ""}`} onClick={() => setTab(t)}>{t.charAt(0).toUpperCase() + t.slice(1)}</button>)}
      </div>
      {showAdd && tab === "encargados" && (
        <div className="section-pad">
          <div className="card ab">
            <div className="card-title">Nuevo Encargado / Capataz</div>
            {[["Nombre", "text", "nombre"], ["PIN de acceso", "text", "pin"], ["Sueldo por día", "number", "sueldo_dia"], ["Retención (% del pago, 0 = se paga íntegro)", "number", "retencion_pct"]].map(([l, t, k]) => (
              <div key={k} className="form-group"><label className="form-label">{l}</label><input type={t} className="inp" value={encForm[k]} onChange={e => setEncForm(f => ({ ...f, [k]: t === "number" ? (parseFloat(e.target.value) || 0) : e.target.value }))} /></div>
            ))}
            <div className="text-xs text-muted mb-3">El encargado puede asignar tareas, ver actividades del personal, registrar préstamos, manejar caja chica y reportar incidencias. También es personal con sueldo: puede registrar sus propias actividades y recibir bonificaciones.</div>
            <button className="btn btn-accent" onClick={async () => { const r = revisarAlta({ ...encForm, sueldo_dia: encForm.sueldo_dia || encForm.sueldo }, data, { pideSueldo: false }); if (!r.ok) { avisar(r.dice); return; } if (r.aviso && !(await preguntar(r.aviso + "\n\n¿Guardar así?"))) return; add("encargados", { ...encForm, id: `en${unico()}`, categoria: "encargado", sueldo_dia: encForm.sueldo_dia || 0 }); setEncForm({ nombre: "", pin: "", sueldo_dia: 0 }); setShowAdd(false); }}>Guardar</button>
          </div>
        </div>
      )}
      {showAdd && tab === "planta" && (
        <div className="section-pad">
          <div className="card ab">
            <div className="card-title">Nuevo Trabajador</div>
            <div className="form-group"><label className="form-label" htmlFor="alta-semana">Sueldo por semana (si cobra por semana)</label><input id="alta-semana" type="number" inputMode="decimal" className="inp" value={tForm.sueldo_semana || ""} onChange={e => { const v = e.target.value; setTForm(f => ({ ...f, sueldo_semana: v, ...(Number(v) > 0 ? { sueldo_dia: promedioDeSemana(v, f) } : {}) })); }} />{Number(tForm.sueldo_semana) > 0 && <div className="text-xs text-muted">Entre los 6 días de lunes a sábado: {fmt(promedioDeSemana(tForm.sueldo_semana, tForm))} por día. La semana completa suma exacto {fmt(Number(tForm.sueldo_semana))}.</div>}</div>
            {[["Nombre completo", "text", "nombre"], ["Código de nómina (ej. E00)", "text", "codigoNomina"], ["Sueldo/día", "number", "sueldo_dia"], ["PIN de acceso", "text", "pin"]].map(([l, t, k]) => (
              <div key={k} className="form-group"><label className="form-label">{l}</label><input type={t} className="inp" value={tForm[k]} onChange={e => setTForm(f => ({ ...f, [k]: t === "number" ? parseFloat(e.target.value) || 0 : e.target.value }))} /></div>
            ))}
            <div className="form-group"><label className="form-label">Categoría / Puesto</label>
              <select className="inp" value={tForm.categoria} onChange={e => setTForm(f => ({ ...f, categoria: e.target.value }))}>
                {cats.map(c => <option key={c} value={c}>{nombreDeCategoria(c)}</option>)}
              </select>
              <div className="text-xs text-muted mt-2">El puesto define la interfaz de registro: tractorista, dronero, etc.</div>
            </div>
            <button className="btn btn-accent" onClick={async () => { const r = revisarAlta(tForm, data); if (!r.ok) { avisar(r.dice); return; } if (r.aviso && !(await preguntar(r.aviso + "\n\n¿Guardar así?"))) return; add("trabajadores", { ...tForm, nombre: tForm.nombre.trim(), pin: String(tForm.pin || "").trim(), id: `t${unico()}` }); setTForm({ nombre: "", categoria: "jornalero", sueldo_dia: 350, pin: "", codigoNomina: "" }); setShowAdd(false); }}>Guardar</button>
          </div>
        </div>
      )}
      {showAdd && tab === "cuadrillas" && (
        <div className="section-pad">
          <div className="card ab">
            <div className="card-title">Nueva Cuadrilla</div>
            {[["Nombre", "text", "nombre"], ["Responsable", "text", "responsable"], ["Miembros", "number", "miembros"], ["Flete/día", "number", "flete_dia"], ["PIN", "text", "pin"]].map(([l, t, k]) => (
              <div key={k} className="form-group"><label className="form-label">{l}</label><input type={t} className="inp" value={cqForm[k]} onChange={e => setCqForm(f => ({ ...f, [k]: t === "number" ? parseFloat(e.target.value) || 0 : e.target.value }))} /></div>
            ))}
            <button className="btn btn-accent" onClick={() => { const r = revisarAlta(cqForm, data, { pideSueldo: false }); if (!r.ok) { avisar(r.dice); return; } add("cuadrillas", { ...cqForm, id: `cq${unico()}` }); setCqForm({ nombre: "", responsable: "", miembros: 1, flete_dia: 0, pin: "" }); setShowAdd(false); }}>Guardar</button>
          </div>
        </div>
      )}
      <div className="section-pad">
        {tab === "planta" && (
          <input className="inp" placeholder="Buscar trabajador..." value={busqP} onChange={e => setBusqP(e.target.value)} style={{ marginBottom: 10 }} />
        )}
        {tab === "planta" && sinDueno.length > 0 && onNav && <div className="card" aria-label="Nombres de las rayas sin decir de quién son" style={{ borderColor: "var(--gold)" }}>
          <div className="text-sm"><b>En las rayas hay {sinDueno.length} {sinDueno.length === 1 ? "nombre" : "nombres"} sin decir de quién {sinDueno.length === 1 ? "es" : "son"}.</b> Los días de esos nombres no salen en la ficha de nadie.</div>
          <button className="btn btn-outline btn-sm" style={{ marginTop: 8 }} onClick={() => onNav("importar", { tab: "personas" })}>Decir quiénes son</button>
        </div>}
        {tab === "planta" && data.trabajadores.filter(t => t.activo !== false).filter(t => !busqP.trim() || (t.nombreCompleto || "").toLowerCase().includes(busqP.trim().toLowerCase()) || (t.nombre || "").toLowerCase().includes(busqP.trim().toLowerCase()) || (t.rol || "").toLowerCase().includes(busqP.trim().toLowerCase())).map(t => {
          const suyo = trabajo.get(t.id) || { dias: 0, monto: 0 };
          const bons = sumarDinero(data.bonificaciones.filter(b => b.trabajadorId === t.id).map(b => b.monto), (data.bonos || []).filter(b => b.personaId === t.id && b.hasta.startsWith(String(anio))).map(b => b.monto));   // los de la pantalla vieja y los de Pagos al personal
          const prestamoSaldo = vivos(data.prestamos).filter(p => p.trabajadorId === t.id && p.estado === "activo").reduce((s, p) => s + Math.max(0, (p.monto || 0) - (p.abonado || 0)), 0);
          const ci = { tractorista: "🚜", dronero: "🚁", jornalero: "👷", maquinista: "⚙️", supervisor: "🎯", especialista: "🔬" };
          return (
            <div key={t.id} className="list-item">
              <div className="li-icon"><Ic e={ci[t.categoria] || "👤"} /></div>
              <div className="li-body">
                <div className="li-title">{t.nombre}{t.cabo ? <span style={{ color: "var(--accent)", fontSize: 11, marginLeft: 6 }}>· CABO</span> : null}</div>
                {(t.nombreCompleto || t.correo) && <div className="li-sub">{[t.nombreCompleto, t.correo].filter(Boolean).join(" · ")}</div>}
                <div className="li-sub">{nombreDeCategoria(t.categoria)}{t.codigoNomina ? ` · ${t.codigoNomina}` : ""} · {Number(t.sueldo_semana) > 0 ? `${fmt(t.sueldo_semana)}/semana · ` : ""}{Number(t.sueldo_dia) > 0 ? `${fmt(t.sueldo_dia)}/día` : "falta su sueldo"} · {String(t.pin ?? "").trim() ? `PIN ${t.pin}` : "sin PIN"}</div>
                <div className="li-sub">{suyo.dias ? `${suyo.dias} ${suyo.dias === 1 ? "día registrado" : "días registrados"} ${periodoCorto(suyo.primero, suyo.ultimo)}` : `sin días registrados en ${anio}`}{bons > 0 ? ` · bonos ${fmt(bons)}` : ""}{prestamoSaldo > 0 ? <span style={{ color: "var(--gold)" }}> · 💸 Debe {fmt(prestamoSaldo)}</span> : null}</div>
              </div>
              <div className="li-right" style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 2 }}>
                <div className="li-val" title={`Lo que ganó en ${anio}`}>{fmt(suyo.monto)}</div>
                <div style={{ display: "flex", gap: 6 }}>
                  <button className="btn-ghost" style={{ padding: 2, fontSize: 13 }} aria-label={`Editar la ficha de ${t.nombre}`} onClick={() => setEditItem({ seccion: "trabajadores", registro: t, titulo: t.nombre, campos: [["nombre", "Nombre (como se le dice)", "text"], ["nombreCompleto", "Nombre completo (como va en un pagaré o un recibo)", "text"], ["correo", "Correo", "text"], ["fechaIngreso", "Fecha de ingreso", "date"], ["codigoNomina", "Código nómina", "text"], ["categoria", "Categoría", "select", [{ v: "jornalero", l: "general" }, { v: "tractorista", l: "tractorista" }, { v: "dronero", l: "dronero" }, { v: "maquinista", l: "maquinista" }, { v: "supervisor", l: "supervisor" }, { v: "especialista", l: "especialista" }]], ["sueldo_semana", "Sueldo por semana (si cobra por semana: el de por día sale solo)", "number"], ["sueldo_dia", "Sueldo por día", "number"], ["retencion_pct", "Retención (%, 0 = íntegro)", "number"], ["pin", "PIN de acceso", "text"], ["ranchoId", "Rancho de siempre", "select", [{ v: "", l: "— sin rancho de siempre —" }, ...(data.ranchos || []).map(r => ({ v: r.id, l: r.nombre }))]], ["checaConGps", "¿Checa desde su teléfono, con su ubicación?", "select", [{ v: "", l: "No: checa en el aparato del encargado" }, { v: "si", l: "Sí (un encargado liga su teléfono)" }]]] })}><Ic e="✏️" /></button>
                  <button className="btn-ghost" style={{ padding: 2, fontSize: 13, opacity: t.cabo ? 1 : 0.35 }} title="Nombrar cabo (puede pasar lista de sus compañeros)" onClick={async () => {
                    if (!t.cabo && !(await preguntar(`¿Nombrar cabo a ${t.nombre}? Desde su propio acceso podrá pasar lista y registrar los días de sus compañeros.`))) return;
                    upd("trabajadores", { ...t, cabo: !t.cabo });
                  }}><Ic e="📋" /></button>
                  <button className="btn-ghost" aria-label={`${t.nombre} ya no trabaja aquí`} title="Ya no trabaja aquí" style={{ padding: 2, fontSize: 13 }} onClick={async () => {
                    const motivo = await pedirTexto(`¿${t.nombre} ya no trabaja aquí? Deja de salir en las listas (tabla del día, pase de lista, pagos de las semanas que vienen) y ya no entra con su PIN. Lo que ya trabajó y lo que debe sigue contando. Si quieres, di por qué:`, "Ya no trabaja aquí");
                    if (motivo == null) return;
                    const r = dejarDeUsar(t, { motivo, quien: session, hoy: today() }); if (r.ok) { upd("trabajadores", r.registro); avisar(`${t.nombre} ya no sale en las listas. Está al final de esta lista, en «Ya no trabajan aquí», por si regresa. Si le toca finiquito, se hace en Pagos al personal → Prestaciones.`); }
                  }}><Ic e="🚪" /></button>
                  <button className="btn-ghost" aria-label={`Borrar a ${t.nombre}`} style={{ padding: 2, fontSize: 13, color: "var(--red)" }} onClick={async () => { if ((await preguntar(`¿Borrar a ${t.nombre}?\n\nSus días ya registrados dejarán de contar en los costos y la nómina. Si sólo ya no trabaja aquí, mejor no lo borres.\n\nQueda anotado en la bitácora.`))) del("trabajadores", t.id); }}><Ic e="🗑" /></button>
                </div>
              </div>
            </div>
          );
        })}
        {tab === "planta" && data.trabajadores.some(t => t.activo === false) && (
          <div className="card" aria-label="Personas que ya no trabajan aquí" style={{ marginTop: 10 }}>
            <div className="card-title">Ya no trabajan aquí ({data.trabajadores.filter(t => t.activo === false).length})</div>
            <div className="text-xs text-muted" style={{ marginBottom: 6 }}>No salen en las listas ni entran con su PIN. Lo que trabajaron y lo que deben sigue contando.</div>
            {data.trabajadores.filter(t => t.activo === false).map(t => (
              <div key={t.id} className="list-item">
                <div className="li-body"><div className="li-title">{t.nombre}</div><div className="li-sub">{t.fuera?.desde ? `Desde el ${fechaDicha(t.fuera.desde)}` : ""}{t.fuera?.motivo ? ` · ${t.fuera.motivo}` : ""}{t.fuera?.por ? ` · lo dijo ${t.fuera.por}` : ""}</div></div>
                <button className="btn btn-outline btn-sm" style={{ flex: "0 0 auto" }} aria-label={`${t.nombre} volvió a trabajar aquí`} onClick={() => { const r = volverAUsar(t, { quien: session, hoy: today() }); if (r.ok) upd("trabajadores", r.registro); }}>Volvió</button>
              </div>
            ))}
          </div>
        )}
        {tab === "externos" && (
          <>
            <div className="text-xs text-muted mb-3" style={{ padding: "4px 0" }}>
              Los externos se auto-registran con su nombre en la pantalla de inicio. Aquí puedes ver su historial y editar su tarifa.
            </div>
            <ReglasDelRancho data={data} add={add} session={session} claves={["tarifa_externo_dia"]} />
            {(data.externos || []).length === 0 && (
              <div className="text-muted text-sm" style={{ textAlign: "center", padding: "32px 0" }}>
                Ningún externo se ha registrado todavía. Cuando ingresen con su nombre en la pantalla de inicio aparecerán aquí.
              </div>
            )}
            {(data.externos || []).map(ext => {
              const acts = (data.actividades || []).filter(a => a.registradoPor?.tipo === "externo" && a.registradoPor?.id === ext.id);
              // Suma lo que cuenta en Resultados: lo que nadie ha aprobado y lo rechazado se dice aparte (24 dic).
              const por = (estado) => acts.filter(a => a.estado === estado).length, sinAprobar = por("pendiente_aprobacion"), rechazados = por("rechazado"), total = sumarDinero(acts.filter(a => !["pendiente_aprobacion", "rechazado"].includes(a.estado)).map(a => a.costoMO || 0));
              return (
                <div key={ext.id} className="list-item">
                  <div className="li-icon"><Ic e="🧑‍🌾" /></div>
                  <div className="li-body">
                    <div className="li-title">{ext.nombre}</div>
                    <div className="li-sub">Desde: {ext.fecha_registro} · {acts.length} registro{acts.length === 1 ? "" : "s"}{sinAprobar ? ` (${sinAprobar} por aprobar)` : ""}{rechazados ? ` (${rechazados} rechazado${rechazados === 1 ? "" : "s"})` : ""} · {ext.sueldo_dia ? `${fmt(ext.sueldo_dia)}/día acordado con él` : "sin pago propio: se le sugiere la base del rancho"}</div>
                  </div>
                  <div className="li-right" style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 2 }}>
                    <div className="li-val">{fmt(total)}</div>
                    <div style={{ display: "flex", gap: 6 }}>
                      <button className="btn-ghost" style={{ padding: 2, fontSize: 13 }} onClick={() => setEditItem({ seccion: "externos", registro: ext, titulo: ext.nombre, campos: [["nombre", "Nombre", "text"], ["sueldo_dia", "Tarifa por día", "number"]] })}><Ic e="✏️" /></button>
                      <button className="btn-ghost" style={{ padding: 2, fontSize: 13, color: "var(--red)" }} onClick={async () => { if ((await preguntar("¿Eliminar externo?"))) del("externos", ext.id); }}><Ic e="🗑" /></button>
                    </div>
                  </div>
                </div>
              );
            })}
          </>
        )}
        {tab === "encargados" && (
          <>
            {(data.encargados || []).length === 0 && <div className="text-muted text-sm" style={{ textAlign: "center", padding: "32px 0" }}>Sin encargados. Usa "+" para agregar uno.</div>}
            {(data.encargados || []).map(e => (
              <div key={e.id} className="list-item">
                <div className="li-icon"><Ic e="🧰" /></div>
                <div className="li-body">
                  <div className="li-title">{e.nombre}</div>
                  <div className="li-sub">Encargado / Capataz · PIN {e.pin}</div>
                  <div className="li-sub">Asistencia: {calendarioActivo(e, today()) ? `por calendario desde el ${fechaDicha(calendarioActivo(e, today()).desde)}` : "por lo que registre o cheque"} · {session.role === "admin" && <button className="acc-link" onClick={() => { setCal({ id: e.id, fecha: today() }); setCalDice(""); }}>{calendarioActivo(e, today()) ? "Quitar calendario" : "Pagar por calendario"}</button>}</div>
                  {calendarioActivo(e, today())?.activo && <div className="li-sub">Lo activó {calendarioActivo(e, today()).activo.por} el {fechaDicha(calendarioActivo(e, today()).activo.el)}</div>}
                  {cal?.id === e.id && <div style={{ marginTop: 6 }}>
                    <label className="form-label" htmlFor={`cal-${e.id}`}>{calendarioActivo(e, today()) ? "Último día que se le paga por calendario" : "Desde qué día se le paga por calendario"}</label>
                    <div style={{ display: "flex", gap: 8 }}><input id={`cal-${e.id}`} type="date" className="inp" value={cal.fecha} onChange={x => setCal(c => ({ ...c, fecha: x.target.value }))} />
                      <button className="btn btn-accent btn-sm" onClick={() => { const r = calendarioActivo(e, today()) ? cerrarCalendario(e, { hasta: cal.fecha, hoy: today(), quien: quienDe(session) }) : activarCalendario(e, { desde: cal.fecha, hoy: today(), quien: quienDe(session) }); if (!r.ok) { setCalDice(r.dice); return; } upd("encargados", r.persona); setCal(null); }}>Guardar</button>
                      <button className="btn btn-outline btn-sm" onClick={() => setCal(null)}>No</button></div>
                    {calDice && <div className="text-xs" style={{ color: "var(--red)" }}>{calDice}</div>}
                  </div>}
                </div>
                <div style={{ display: "flex", gap: 6 }}>
                  <button className="btn-ghost" style={{ padding: 4, fontSize: 14 }} onClick={() => setEditItem({ seccion: "encargados", registro: e, titulo: e.nombre, campos: [["nombre", "Nombre (como se le dice)", "text"], ["nombreCompleto", "Nombre completo (como va en un pagaré o un recibo)", "text"], ["correo", "Correo", "text"], ["pin", "PIN de acceso", "text"], ["sueldo_dia", "Sueldo por día", "number"], ["fechaIngreso", "Fecha de ingreso", "date"]] })}><Ic e="✏️" /></button>
                  <button className="btn-ghost" style={{ padding: 4, fontSize: 14, color: "var(--red)" }} onClick={() => del("encargados", e.id)}><Ic e="🗑" /></button>
                </div>
              </div>
            ))}
          </>
        )}
        {tab === "cuadrillas" && data.cuadrillas.map(c => {
          const acts = (data.actividadesContables || data.actividades).filter(a => a.registradoPor?.id === c.id && a.registradoPor?.tipo === "cuadrilla");
          return (
            <div key={c.id} className="list-item">
              <div className="li-icon"><Ic e="👥" /></div>
              <div className="li-body"><div className="li-title">{c.nombre}</div><div className="li-sub">{c.responsable} · {c.miembros} pers. · PIN {c.pin}</div><div className="li-sub">Flete {fmt(c.flete_dia)}/día · {acts.length} jornadas</div></div>
              <div className="li-right" style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 2 }}>
                <div className="li-val">{fmt(acts.reduce((s, a) => s + a.costoMO, 0))}</div>
                <div style={{ display: "flex", gap: 6 }}>
                  <button className="btn-ghost" style={{ padding: 2, fontSize: 13 }} onClick={() => setEditItem({ seccion: "cuadrillas", registro: c, titulo: c.nombre, campos: [["nombre", "Nombre", "text"], ["responsable", "Responsable", "text"], ["miembros", "Miembros", "number"], ["flete_dia", "Flete por día", "number"], ["pin", "PIN de acceso", "text"]] })}><Ic e="✏️" /></button>
                  <button className="btn-ghost" style={{ padding: 2, fontSize: 13, color: "var(--red)" }} onClick={() => del("cuadrillas", c.id)}><Ic e="🗑" /></button>
                </div>
              </div>
            </div>
          );
        })}
        {/* Las máquinas tienen su pantalla (22 dic). Aquí quedaba otra lista con otra cuenta (horas por su tarifa) que no decía sus refacciones ni sus reparaciones. */}
        {tab === "maquinaria" && (
          <div className="card">
            <div className="card-title">{data.maquinaria.length ? `${data.maquinaria.length} ${data.maquinaria.length === 1 ? "máquina" : "máquinas"}` : "Las máquinas"}</div>
            <div className="text-sm text-muted" style={{ marginBottom: 10 }}>Tienen su propia pantalla, con lo que ha costado cada una: refacciones, diésel, taller y la mano de obra de sus reparaciones.</div>
            <button className="btn btn-accent" onClick={() => onNav?.("maquinas")}>Abrir Maquinaria y vehículos</button>
          </div>
        )}
        {tab === "bonific." && (
          <>
            <div className="card ab mb-3">
              <div className="card-title">+ Registrar un bono</div>
              <div className="text-xs" style={{ color: "var(--gold)", marginBottom: 8 }}>Esta pantalla es de antes y sólo deja una nota: lo anotado aquí NO entra a los costos, ni a los pagos, ni al flujo. El aguinaldo, las vacaciones y la prima ya no van aquí: se llevan en Pagos al personal → Prestaciones (ahí sí cuentan, una sola vez). Un bono o una ayuda que la persona recibe seguido se anota en sus condiciones («Otras percepciones»), porque cuenta para su salario integrado.</div>
              <div className="text-xs text-muted mb-3">Es sólo una nota: no se suma a ningún costo ni a ningún pago.</div>
              <div className="form-group"><label className="form-label">Trabajador</label>
                <select className="inp" value={bonForm.trabajadorId} onChange={e => setBonForm(f => ({ ...f, trabajadorId: e.target.value }))}>
                  <option value="">Seleccionar...</option>
                  <optgroup label="Trabajadores de planta">
                    {data.trabajadores.filter(t => t.activo !== false).map(t => <option key={t.id} value={t.id}>{t.nombre}</option>)}
                  </optgroup>
                  {(data.encargados || []).length > 0 && (
                    <optgroup label="Encargados">
                      {data.encargados.map(e => <option key={e.id} value={e.id}>{e.nombre} (encargado)</option>)}
                    </optgroup>
                  )}
                </select>
              </div>
              {[["Monto", "number", "monto"], ["Concepto", "text", "concepto"], ["Año", "number", "anio"]].map(([l, t, k]) => (
                <div key={k} className="form-group"><label className="form-label">{l}</label><input type={t} className="inp" value={bonForm[k] || ""} onChange={e => setBonForm(f => ({ ...f, [k]: t === "number" ? parseFloat(e.target.value) || 0 : e.target.value }))} /></div>
              ))}
              <button className="btn btn-accent" onClick={() => { if (!bonForm.trabajadorId) return; add("bonificaciones", { ...bonForm, id: `b${unico()}` }); setBonForm({ trabajadorId: "", monto: 0, anio: new Date().getFullYear(), concepto: "Bono" }); }}>Registrar</button>
            </div>
            {data.bonificaciones.map(b => {
              const t = data.trabajadores.find(x => x.id === b.trabajadorId) || (data.encargados || []).find(x => x.id === b.trabajadorId);
              const esEnc = !!(data.encargados || []).find(x => x.id === b.trabajadorId);
              return (
                <div key={b.id} className="list-item">
                  <div className="li-icon"><Ic e="🎁" /></div>
                  <div className="li-body"><div className="li-title">{t?.nombre || "—"}{esEnc ? " (encargado)" : ""}</div><div className="li-sub">{b.concepto} · {b.anio}</div></div>
                  <div className="li-right" style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <div className="li-val">{fmt(b.monto)}</div>
                    <button className="btn-ghost" style={{ padding: 2, fontSize: 13 }} onClick={() => setEditItem({ seccion: "bonificaciones", registro: b, titulo: "Bonificación", campos: [["concepto", "Concepto", "text"], ["monto", "Monto", "number"], ["anio", "Año", "number"]] })}><Ic e="✏️" /></button>
                    <button className="btn-ghost" style={{ padding: 2, fontSize: 13, color: "var(--red)" }} onClick={() => del("bonificaciones", b.id)}><Ic e="🗑" /></button>
                  </div>
                </div>
              );
            })}
          </>
        )}
        {tab === "incid." && (
          <>
            {data.incidencias.filter(i => i.estado === "pendiente").length === 0 && <div className="alert alert-green"><span className="alert-icon"><Ic e="✅" /></span><div className="alert-body"><div className="alert-title">Sin incidencias pendientes</div></div></div>}
            {data.incidencias.filter(i => i.estado !== "pendiente").length > 0 && <details style={{ marginBottom: 10 }}><summary className="text-xs text-muted" style={{ cursor: "pointer" }}>Ya atendidas ({data.incidencias.filter(i => i.estado !== "pendiente").length})</summary>
              {data.incidencias.filter(i => i.estado !== "pendiente").map(inc => <div key={inc.id} className="text-xs text-muted" style={{ padding: "4px 0", borderTop: "1px solid var(--border)" }}>{inc.desc || inc.descripcion} · {fechaDicha(inc.fecha)}{inc.resueltaPor ? ` · atendida por ${inc.resueltaPor}` : ""}</div>)}
            </details>}
            {data.incidencias.filter(i => i.estado === "pendiente").map(inc => {
              const quien = data.trabajadores.find(t => t.id === inc.trabajadorId)?.nombre || data.cuadrillas.find(c => c.id === inc.trabajadorId)?.nombre || (data.encargados || []).find(e => e.id === inc.trabajadorId)?.nombre || "—";
              const icon = { equipo: "🔧", seguridad: "⛑️", cultivo: "🌿", otro: "💬" };
              const camposInc = [["desc", "Descripción", "textarea"], ["tipo", "Tipo", "select", [{ v: "equipo", l: "Equipo" }, { v: "seguridad", l: "Seguridad" }, { v: "cultivo", l: "Cultivo" }, { v: "otro", l: "Otro" }]], ["prioridad", "Prioridad", "select", [{ v: "alta", l: "Alta" }, { v: "media", l: "Media" }, { v: "baja", l: "Baja" }]], ["estado", "Estado", "select", [{ v: "pendiente", l: "Pendiente" }, { v: "resuelta", l: "Resuelta" }]], ["fecha", "Fecha", "date"]];
              return (
                <div key={inc.id} className={`alert alert-${inc.prioridad === "alta" ? "red" : "gold"}`} style={{ marginBottom: 10 }}>
                  <span className="alert-icon"><Ic e={icon[inc.tipo] || "⚠️"} /></span>
                  <div className="alert-body"><div className="alert-title">{inc.desc || inc.descripcion}</div><div className="alert-desc">{quien} · {fechaDicha(inc.fecha)} · {inc.prioridad}</div></div>
                  <div style={{ display: "flex", gap: 4 }}>
                    <button className="btn-ghost" style={{ padding: 2, fontSize: 13 }} onClick={() => setEditItem({ seccion: "incidencias", registro: inc, titulo: "Incidencia", campos: camposInc })}><Ic e="✏️" /></button>
                    <button className="btn btn-accent btn-sm" aria-label="Marcar como atendida" onClick={() => upd("incidencias", { ...inc, estado: "resuelta", resueltaPor: session?.nombre || "", resueltaEn: new Date().toISOString() })}>✓</button>
                  </div>
                </div>
              );
            })}
            {data.incidencias.filter(i => i.estado === "resuelta").map(inc => (
              <div key={inc.id} className="list-item">
                <div className="li-icon" style={{ background: "rgba(132,192,1,.1)" }}><Ic e="✅" /></div>
                <div className="li-body"><div className="li-title">{String(inc.desc || inc.descripcion || "").slice(0, 48)}</div><div className="li-sub">{fechaDicha(inc.fecha)} · resuelta</div></div>
                <div style={{ display: "flex", gap: 6 }}>
                  <button className="btn-ghost" style={{ padding: 4, fontSize: 13 }} onClick={() => upd("incidencias", { ...inc, estado: "pendiente" })}><Ic e="↩️" /></button>
                  <button className="btn-ghost" style={{ padding: 4, fontSize: 13, color: "var(--red)" }} onClick={() => del("incidencias", inc.id)}><Ic e="🗑" /></button>
                </div>
              </div>
            ))}
          </>
        )}
      </div>
      {editItem && (
        <EditorRegistro
          seccion={editItem.seccion} registro={editItem.registro} titulo={editItem.titulo}
          campos={editItem.campos} upd={upd} del={del} onClose={() => setEditItem(null)} revisar={revisaFicha(data, editItem.seccion)}
        />
      )}
    </div>
  );
}

export default AdminEquipo;

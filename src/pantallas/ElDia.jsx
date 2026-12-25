// La pantalla «ElDia» y lo que sólo ella usa. Salió de App.jsx TAL CUAL (etapa 3 de docs/PARTIR-APP.md): se baja hasta
// que se abre (src/perezosa.jsx). Lo que comparte con otras pantallas lo trae de ../piezas.jsx.
import { porQue } from "../porQue.js";
import { avisar, pedirTexto, preguntar } from "../avisar.js";
import { unico, enPlural, juntar } from "../calculos.js";
import { useState, useEffect, useRef, useMemo } from "react";
import { estaVigente, cancelarEvento } from "../eventos.js";
import { registrarAusencia, ausenciasDe, CLASES_AUSENCIA } from "../pagos.js";
import { anotarTareas, aclararTiempo, cambiarHorario, cambiarDescansos, descansosDe, BODEGA_GENERAL, nombreDeBodega } from "../cuadrillas.js";
import { festivoEn } from "../festivos.js";
import { DiaFestivo, NoSeTrabajo, comoEstaEn } from "../partes/festivo.jsx";
import { SiguenDeVacaciones } from "../partes/vacaciones.jsx";
import { estadoDeSemana } from "../cierres.js";
import { losMismosDe, horarioDe, pintar as pintarCorte, borrarCelda, tablaDelDia, celdasDelDia, valorDe as valorDeCelda, instanteDeCorte as instanteDeCortePara, seFueAntes, llaveDePincel, mismoPincel, propuestaDelPlan, marcasPorLoPintado, actividadDeExterno, pintadosCon, paraPintarEnGrupo, conSoloLaEntradaPuesta, ultimoMotivoDeMarcas, diaParaCopiar, hayQuePreguntarSiTermino, faltaPintarLoUltimo } from "../cortes.js";
import { traerPronostico, planDelDia } from "../clima.js";
import { planDelDia as planMandadoDe, quitarAsignacion, cambiarAsignacion } from "../asignaciones.js";
import { experienciaObservada, catalogoEn as catalogoDeActividades } from "../actividades.js";
import { jornadaDe, cerrarJornada, reabrirJornada, cierreDe as cierreDeJornada, diferenciasDelCierre as diferenciasDeJornada, tareasParaManana, MOTIVOS as MOTIVOS_DE_JORNADA, ESTADOS as ESTADOS_DE_JORNADA, ROLES_QUE_CIERRAN as ROLES_QUE_CIERRAN_JORNADA } from "../jornada.js";
import { repartirElDia, aQueSeVaCadaQuien, quienNoTieneNada, chocanLasTareas, indicacionParaElTrabajador, comoVaElDia } from "../plan.js";
import { loQueVaAFaltar } from "../prediccion.js";
import { propuestasParaManana } from "../propuestas.js";
import { riegosDe, pozosDe, trabajosDeRiego } from "../riego.js";
import { sugerenciasDeContinuidad, registrarAvance, UNIDADES_DE_AVANCE } from "../avances.js";
import { comoPuedeOir, dictar, grabar } from "../dictado.js";
import { Ic, fechaLarga } from "../icons.jsx";
import { fmt, sumarDias, diaConNombre, fechaLocal } from "../calculos";
import { today, siembraEnFecha, AvisoReentrada, horaCorta, seOfrece, puedeOp, quienDe, useDicho } from "../piezas.jsx";
import { enUso } from "../facilidad.js";

/* ════════════ EL DÍA ════════════ */
/* Tres cosas que parecen distintas y son la misma faena: planear el día.

   · EL CLIMA como copiloto. Luis: «poner el pronóstico del clima al sistema
     para ser un copiloto en la planeación del día». No es un widget bonito:
     es qué SE PUEDE y qué NO se puede hacer hoy, y a qué hora.
   · EL REPARTO. Gera graba un audio a las seis de la mañana diciendo quién se
     va a dónde, y de ahí sale la indicación de cada quien.
   · LOS INSUMOS. Qué se va a acabar, cuándo hay que pedirlo —que NO es el día
     que se acaba, sino ése menos lo que tarda el proveedor— y qué cuesta.

   Tres reglas que se repiten en las tres: nada bloquea, nada se manda solo, y
   una tarea sin dueño se queda arriba y en rojo hasta que alguien diga de
   quién es. Repartir mal el día es peor que no repartirlo.

   La lógica pura vive en src/clima.js, src/plan.js y src/prediccion.js. */

// EL HORARIO DEL DÍA (22 dic): los cortes se escriben con sus horas y valen desde un día. Lo que queda entre dos cortes es
// el descanso. Lo ya pintado se queda como estaba.
function HorarioDelDia({ data, add, session, hoy, abrir = false }) {
  const [abierto, setAbierto] = useState(abrir), [dice, setDice] = useState(""), [malo, setMalo] = useState(false);
  const ultimo = horarioDe(data.eventos), pintado = useMemo(() => (data.eventos || []).filter(e => estaVigente(e) && e.datos?.corte && (e.tipo === "asignacion" || e.tipo === "fin_asignacion") && e.fecha >= hoy).map(e => e.fecha).sort().pop(), [data.eventos, hoy]);
  const [filas, setFilas] = useState(null), [desde, setDesde] = useState("");
  if (!seOfrece(session, "cambiar_reglas")) return null;
  const l = filas || ultimo.cortes.map(c => ({ desde: c.desde, hasta: c.hasta })), dia = desde || (pintado ? sumarDias(pintado, 1) : hoy);
  const pon = (i, k, v) => setFilas(l.map((x, j) => (j === i ? { ...x, [k]: v } : x)));
  const guardar = () => {
    const ahora = new Date(), r = cambiarHorario({ eventos: data.eventos, permitido: puedeOp("cambiar_reglas"), valor: l.map(x => `${x.desde}-${x.hasta}`).join(","), desde: dia, quien: quienDe(session), cuando: ahora.toISOString(), fecha: fechaLocal(ahora) });
    setMalo(!r.ok); if (!r.ok) { setDice(r.dice); return; }
    add("eventos", r.evento); setFilas(null); setDesde(""); setAbierto(false); setDice(`Horario guardado: vale desde el ${diaConNombre(dia)}.`);
  };
  return <div className="card" aria-label="Horario del día">
    <div className="flex-b"><div className="card-title" style={{ marginBottom: 0 }}>Horario</div><button className="btn btn-outline btn-sm" style={{ width: "auto" }} onClick={() => { setAbierto(!abierto); setDice(""); }}>{abierto ? "Cerrar" : "Cambiar el horario"}</button></div>
    <div className="text-sm" style={{ marginTop: 4 }}>{ultimo.cortes.map(c => c.nombre).join(", ")}{ultimo.desde ? ` · desde el ${diaConNombre(ultimo.desde)}, lo puso ${ultimo.por}` : ""}</div>
    {abierto && <div style={{ marginTop: 8 }}>
      {l.map((x, i) => <div key={i} style={{ display: "flex", gap: 6, alignItems: "center", marginBottom: 6 }}>
        <input className="inp" type="time" aria-label={`Corte ${i + 1}, empieza`} value={x.desde} onChange={e => pon(i, "desde", e.target.value)} style={{ flex: 1, minWidth: 0, padding: "10px 4px", fontSize: 14, textAlign: "center" }} /><span>a</span>
        <input className="inp" type="time" aria-label={`Corte ${i + 1}, termina`} value={x.hasta} onChange={e => pon(i, "hasta", e.target.value)} style={{ flex: 1, minWidth: 0, padding: "10px 4px", fontSize: 14, textAlign: "center" }} />
        {l.length > 1 && <button className="btn-ghost" aria-label={`Quitar el corte ${i + 1}`} onClick={() => setFilas(l.filter((_, j) => j !== i))}>✕</button>}</div>)}
      {l.length < 6 && <button className="btn btn-outline btn-sm" onClick={() => setFilas([...l, { desde: l[l.length - 1].hasta, hasta: "" }])}>+ Otro corte</button>}
      <div className="form-group" style={{ marginTop: 8 }}><label className="form-label" htmlFor="horario-desde">¿Desde qué día vale?</label><input id="horario-desde" className="inp" type="date" value={dia} onChange={e => setDesde(e.target.value)} /></div>
      <div className="text-xs text-muted" style={{ marginBottom: 8 }}>Lo que queda entre dos cortes es el descanso. Los días ya pintados se quedan con sus horas. El sábado se pinta sólo hasta donde trabajaron.</div>
      <button className="btn btn-accent" onClick={guardar}>Guardar el horario</button>
    </div>}
    {dice && <div role="status" className="text-sm" style={{ color: malo ? "var(--red)" : "var(--green)", marginTop: 6 }}>{dice}</div>}
  </div>;
}
// LA TABLA POR CORTES (src/cortes.js): gente en renglones, cortes del día en columnas; se escoge un pincel (actividad
// en una parcela, o manejando un vehículo) y se pinta. Cada celda es una asignación de siempre: el costo sale del motor
// de mano de obra. El horario (regla «cortes_dia») se escribe arriba de los pinceles y vale desde un día.
// Luis (23 nov): «el pintar es un digno sucesor de Registro de varios y del reparto; pásale sus funciones, que no se
// pierda nada». Aquí también: vehículo y para qué parcela, el plan de cada quien y «pintar como el plan», lo que quedó
// pendiente de otros días, quién lo ha hecho antes (sólo informa), destajo (también de externos), avance, la comida como
// descanso y la entrada y salida de quien no checó (con motivo). Las pantallas viejas siguen hasta validarlo con Miguel.
const LETRAS = (t) => String(t || "").split(/\s+/).filter(Boolean).slice(0, 2).map(x => x[0]).join("").toUpperCase();
const capital = (t) => { const s = String(t || "").trim(); return s ? s[0].toUpperCase() + s.slice(1) : ""; };
// A quién agregó cada quien a mano a la tabla de un día. Vive aquí (no en la pantalla) para que no se pierda al ir a otra
// pantalla y volver: no es un dato del rancho, no se guarda ni sube; lo pintado sí.
const AGREGADOS_A_MANO = {};
function TablaPorCortes({ data, add, upd, session, fechaInicial = null, abrirHorario = false }) {
  const hoy = today();
  const [fecha, setFecha] = useState(/^\d{4}-\d{2}-\d{2}$/.test(fechaInicial || "") && fechaInicial <= hoy ? fechaInicial : hoy);
  const [pinceles, setPinceles] = useState([]);           // [{ parcelaId, vehiculoId, vehiculo, beneficiaId, actividad }]
  const [sel, setSel] = useState(null);                    // la llave del pincel, o "borrar"
  const [nuevo, setNuevo] = useState({ donde: "", beneficiaId: "", actividad: "" });
  const [dice, setDice, dondeSeDice] = useDicho();
  const [hoja, setHoja] = useState(null);                  // { clase: "destajo" | "avance", pincel, ... }
  const [agregados, setAgregadosCrudo] = useState(() => ({ ...(AGREGADOS_A_MANO[session.id] || {}) }));   // { fecha: [ids] }: gente agregada a mano a un día para pintarla
  const setAgregados = (f) => setAgregadosCrudo(a => { const b = f(a); AGREGADOS_A_MANO[session.id] = b; return b; });
  const [borradosAhora, setBorradosAhora] = useState({});   // { fecha: [ids] }: a quién se le acaba de borrar algo (sigue a la vista hasta «quitar»)
  const horario = horarioDe(data.eventos, fecha), cortes = horario.cortes;
  const personas = [...(data.trabajadores || []), ...(data.encargados || [])].filter(p => p.activo !== false && !p._porBaja);
  const ahora = new Date().toISOString();
  // QUIEN NO VINO PORQUE ESTÁ DE VACACIONES (Migue, 22 dic): se pinta con su pincel, persona por persona. Es la ausencia
  // de siempre (Pagos al personal → Asistencia): se paga en su semana y no es costo de ninguna parcela.
  const ausDelDia = new Map(ausenciasDe(data.eventos || [], { desde: fecha, hasta: fecha }).map(e => [e.datos.trabajadorId, e]));
  const t = tablaDelDia({ eventos: data.eventos, personas, asistencia: data.asistencia, fecha, cortes, hoy, ahora, incluir: [...(agregados[fecha] || []), ...ausDelDia.keys()], recienBorrados: borradosAhora[fecha] || [] });
  const nombreParcela = (id) => (data.parcelas || []).find(p => p.id === id)?.nombre || "—";
  const faltan = personas.filter(p => !t.filas.some(f => f.persona.id === p.id)).sort((a, b) => String(a.nombre).localeCompare(String(b.nombre)));
  const nombrePersona = (id) => personas.find(p => p.id === id)?.nombre || (data.trabajadores || []).find(p => p.id === id)?.nombre || "—";
  const maquina = (id) => (data.maquinaria || []).find(m => m.id === id);
  const donde = (v) => (v?.bodega ? nombreDeBodega(v.bodega) : v?.vehiculoId ? `${v.vehiculo || maquina(v.vehiculoId)?.nombre || "Vehículo"}${v.beneficiaId ? ` → ${nombreParcela(v.beneficiaId)}` : ""}` : nombreParcela(v?.parcelaId));
  const catalogo = catalogoDeActividades(data.eventos, hoy);
  const esVehiculo = nuevo.donde.startsWith("v:"), esBodega = nuevo.donde.startsWith("b:");
  const actividades = [...new Set([...catalogo.nombres(esVehiculo ? ["vehiculo", "campo"] : esBodega ? ["bodega", "campo", "general"] : ["campo"]), ...(data.eventos || []).filter(e => e.tipo === "asignacion").map(e => e.datos.actividad)])].filter(Boolean).sort((a, b) => a.localeCompare(b));
  // Los pinceles de ese día: los que se escogieron aquí y los que ya están pintados (cada uno con su color fijo).
  const todos = [...pinceles];
  for (const c of t.celdas.values()) if (c.valor && (c.valor.parcelaId || c.valor.vehiculoId || c.valor.bodega) && !todos.some(x => mismoPincel(x, c.valor))) todos.push(c.valor);
  const llave = llaveDePincel;
  const deLlave = (k) => todos.find(x => llave(x) === k) || null;
  const colorDe = (v) => { const i = todos.findIndex(x => mismoPincel(x, v)); return i < 0 ? "var(--card2)" : `var(--pincel-${(i % 6) + 1})`; };
  const lunes = (() => { const d = new Date(fecha + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7)); return d.toISOString().slice(0, 10); })();
  const domingo = sumarDias(lunes, 6);
  const semanaCerrada = estadoDeSemana(data.eventos, lunes, domingo).estado === "cerrada";
  const quien = { id: session.id, nombre: session.nombre, rol: session.role === "superadmin" ? "admin" : session.role };
  let paso = 0; const capturado = () => new Date(Date.now() + (paso++)).toISOString();   // en orden, aunque sea el mismo instante
  const agregarPincel = (v) => { if (!todos.some(x => mismoPincel(x, v))) setPinceles(p => [...p, v]); setSel(llave(v)); };
  // En grupo (`enGrupo`) no se le pinta a quien ya se fue antes de que empiece ese corte.
  const aplicar = (idsTodos, corteId, pincel = sel, enGrupo = idsTodos.length > 1) => {
    if (pincel == null) { setDice("Primero escoge un pincel (arriba)."); return false; }
    if (pincel === "vacaciones") { setDice("Las vacaciones se ponen persona por persona: toca su nombre."); return false; }
    // A quien está de vacaciones (o con otra ausencia dicha) ese día no se le pinta trabajo: en grupo se salta; solo, se dice.
    if (pincel !== "borrar") { const conAus = idsTodos.filter(id => ausDelDia.has(id)); if (conAus.length && !enGrupo) { setDice(`${nombrePersona(conAus[0])} tiene ${nombreDeAusencia(ausDelDia.get(conAus[0])).toLowerCase()} ese día. Si sí vino, toca «quitar» en su renglón y ya se puede pintar.`); return false; } idsTodos = idsTodos.filter(id => !ausDelDia.has(id)); }
    const c = cortes.find(x => x.id === corteId), ini = c ? instanteDeCortePara(fecha, c.desde) : null;
    const ids = enGrupo && ini ? idsTodos.filter(id => !seFueAntes(data.eventos, { trabajadorId: id, fecha, instante: ini })) : idsTodos;
    // Nunca callado: si no se pintó a nadie, se dice por qué.
    if (!ids.length) { setDice(idsTodos.length ? `A los de ${c?.nombre || "ese corte"} ya se les registró su salida antes de esa hora: toca la celda de quien sí estuvo.` : "No hay a quién pintar: primero pon a la gente en la tabla (abajo)."); return false; }
    if (pincel !== "borrar" && ini && ini > new Date().toISOString()) { setDice(`${c.nombre} todavía no empieza: se pinta cuando llegue su hora.`); return false; }
    const base = { trabajadorIds: ids, fecha, corteId, cortes, quien, capturado: capturado(), semanaCerrada };
    const pz = pincel === "borrar" ? null : (typeof pincel === "object" ? pincel : deLlave(pincel));
    if (pincel !== "borrar" && !pz) { setDice("Ese pincel ya no está: escógelo otra vez."); return false; }
    const r = pincel === "borrar" ? borrarCelda(base) : pintarCorte({ ...base, eventos: data.eventos, parcelaId: pz.parcelaId, vehiculoId: pz.vehiculoId || null, vehiculo: pz.vehiculo || "", beneficiaId: pz.beneficiaId || null, bodega: pz.bodega || "", actividad: pz.actividad });
    if (!r.ok) { setDice(r.dice); return false; }
    r.eventos.forEach(e => add("eventos", e)); setDice(""); if (pincel === "borrar") setBorradosAhora(a => ({ ...a, [fecha]: [...new Set([...(a[fecha] || []), ...ids])] })); return true;
  };
  const nombreDeAusencia = (e) => CLASES_AUSENCIA[e?.datos?.clase]?.nombre || "Ausencia";
  const ponerVacaciones = (id) => {
    if (semanaCerrada) { setDice("Esa semana ya está cerrada. Para cambiarla hay que reabrirla (con motivo)."); return; }
    if (ausDelDia.has(id)) { setDice(`${nombrePersona(id)} ya tiene ${nombreDeAusencia(ausDelDia.get(id)).toLowerCase()} ese día.`); return; }
    if (cortes.some(c => valorDeCelda(t.celdas, id, c.id))) { setDice(`${nombrePersona(id)} tiene trabajo pintado ese día. Si no vino, bórraselo primero (pincel «Borrar») y luego ponle sus vacaciones.`); return; }
    const r = registrarAusencia({ trabajadorId: id, desde: fecha, hasta: fecha, clase: "vacaciones", autorizo: quien.nombre || session.nombre || "", quien, cuando: capturado(), capturado: capturado() });
    if (!r.ok) { setDice(r.dice); return; }
    r.eventos.forEach(e => add("eventos", e)); setDice(`${nombrePersona(id)}: vacaciones el ${diaConNombre(fecha)}. Se le paga en su semana y no se le carga a ninguna parcela.`);
  };
  const quitarAusencia = async (id) => {
    const ev = ausDelDia.get(id); if (!ev) return;
    if (semanaCerrada) { setDice("Esa semana ya está cerrada. Para cambiarla hay que reabrirla (con motivo)."); return; }
    const motivo = await pedirTexto(`¿Por qué se le quita a ${nombrePersona(id)} lo de ${nombreDeAusencia(ev).toLowerCase()} de ese día? Queda escrito con tu nombre.`, "Sí vino a trabajar");
    if (motivo == null || !motivo.trim()) return;
    const r = cancelarEvento(ev, { motivo: motivo.trim(), quien, cuando: new Date().toISOString() });
    // Se queda en la tabla, listo para pintarle en qué anduvo (si se quitó porque sí vino).
    if (r?.ok) { upd("eventos", r.evento); setAgregados(x => ({ ...x, [fecha]: [...new Set([...(x[fecha] || []), id])] })); setDice(""); } else if (r?.dice) setDice(r.dice);
  };
  const presentes = t.filas.filter(f => f.checo || f.deLista).map(f => f.persona.id);
  // A quiénes pinta un toque en grupo: a todos los de la tabla (checaron, están en lista, se agregaron a mano o ya están pintados).
  const delGrupo = paraPintarEnGrupo(t).filter(id => !ausDelDia.has(id));
  const ponerA = (l) => setAgregados(a => ({ ...a, [fecha]: [...new Set([...(a[fecha] || []), ...l.map(p => p.id)])] })), ponerATodos = () => ponerA(faltan);
  const quitarDeLaTabla = (id) => { const sin = (a) => ({ ...a, [fecha]: (a[fecha] || []).filter(x => x !== id) }); setAgregados(sin); setBorradosAhora(sin); };
  const repetirAnterior = (i) => {
    const c0 = cortes[i - 1], c1 = cortes[i]; const celdas = t.celdas;
    const grupos = new Map();
    for (const f of t.filas) { const v = valorDeCelda(celdas, f.persona.id, c0.id); if (!v || valorDeCelda(celdas, f.persona.id, c1.id)) continue; const k = llave(v); if (!grupos.has(k)) grupos.set(k, { v, ids: [] }); grupos.get(k).ids.push(f.persona.id); }
    if (!grupos.size) { setDice(`En ${c0.nombre} no hay a quién repetirle (o en ${c1.nombre} ya están pintados).`); return; }
    for (const { v, ids } of grupos.values()) aplicar(ids, c1.id, v, true);
  };
  // De qué día se copia: de ayer, o del más cercano con algo pintado (un lunes, ayer fue domingo; un día atrasado).
  const origenDeCopia = useMemo(() => diaParaCopiar(data.eventos, { fecha, hoy }), [data.eventos, fecha, hoy]);
  const mismos = losMismosDe(data.eventos, { fecha: origenDeCopia?.fecha, faltan });   // los que estuvieron ese día y aquí todavía no están
  const copiarAyer = () => {
    const ayer = origenDeCopia?.fecha || sumarDias(fecha, -1); const celdas = celdasDelDia(data.eventos, { fecha: ayer }), luego = []; let hubo = 0;
    for (const c of cortes) {
      const grupos = new Map();
      for (const id of delGrupo) { const v = valorDeCelda(celdas, id, c.id); if (!v || valorDeCelda(t.celdas, id, c.id)) continue; const k = llave(v); if (!grupos.has(k)) grupos.set(k, { v, ids: [] }); grupos.get(k).ids.push(id); }
      if (grupos.size && instanteDeCortePara(fecha, c.desde) > new Date().toISOString()) { luego.push(c.nombre); continue; }   // ese corte todavía no empieza: se dice al final, junto
      for (const { v, ids } of grupos.values()) if (aplicar(ids, c.id, v, true)) hubo++;
    }
    const deCual = origenDeCopia && !origenDeCopia.ayer ? `El ${diaConNombre(ayer)}` : "Ayer";
    if (luego.length) { setDice(`${hubo ? "Quedó copiado lo que ya empezó. " : ""}Lo de ${juntar(luego)} todavía no empieza: cuando llegue su hora, vuelve a tocar el botón.`); return; }
    if (!hubo) setDice(delGrupo.length ? `${deCual} no hay nada pintado de la gente que está hoy en la tabla (o ya está pintado, o sus cortes todavía no empiezan).` : `Primero pon a la gente en la tabla: se copia lo ${origenDeCopia && !origenDeCopia.ayer ? `del ${diaConNombre(ayer)}` : "de ayer"} de quien esté en ella.`);
  };
  // El plan de cada quien (las indicaciones de siempre) y «pintar como el plan».
  const planDe = (id) => (data.indicaciones || []).filter(i => i && i.tipo === "tarea" && i.fecha === fecha && i.asignadoA === id && !i.cancelado && !["cancelada", "cambiada"].includes(i.estado));
  const hayPlan = presentes.some(id => planDe(id).length);
  const pintarComoPlan = () => {
    const r = propuestaDelPlan({ indicaciones: data.indicaciones, fecha, presentes, celdas: t.celdas, cortes, ahora, normalizar: catalogo.normalizar });
    let hubo = 0; for (const g of r.pintar) if (aplicar(g.ids, g.corteId, g.valor, true)) hubo++;
    const dudas = r.dudas.map(d => `${nombrePersona(d.trabajadorId)}: ${d.dice}`);
    setDice([hubo ? "" : "No hay nada del plan que pintar (o ya está pintado, o sus cortes todavía no empiezan).", ...dudas].filter(Boolean).join(" "));
  };
  // Lo que quedó pendiente otros días (avances): se vuelve pincel con un toque. Decide quien dirige el rancho.
  const pendientes = fecha === hoy ? sugerenciasDeContinuidad(data.eventos || [], hoy, data.parcelas || []) : [];
  // La comida: el rato entre dos cortes que no se tocan. Para quien checó y se pintó antes y después, un toque lo aclara
  // como descanso autorizado (lo dice una persona; si no, queda «por aclarar» como siempre).
  const huecos = cortes.slice(1).map((c, j) => ({ antes: cortes[j], despues: c })).filter(h => h.antes.hasta < h.despues.desde);
  const rotuloDeHueco = (h) => `${h.antes.hasta.replace(/^0/, "").replace(/:00$/, "")}–${h.despues.desde.replace(/^0/, "").replace(/:00$/, "")}`;
  // Si el rancho ya dijo que esos ratos siempre son descanso (`descanso_cortes`), no hay nada que aclarar cada día.
  const descanso = descansosDe(data.eventos || [], fecha), siempreDescanso = descanso.como !== "preguntar";
  const comidaAclarada = (id, h) => { if (siempreDescanso) return true; const desde = instanteDeCortePara(fecha, h.antes.hasta); return (data.eventos || []).some(e => e.tipo === "aclaracion" && estaVigente(e) && e.fecha === fecha && e.datos?.trabajadorId === id && e.datos.desde === desde); };
  // Con más de un descanso en el día (10–11 y 15–16), un solo toque los aclara todos.
  const descansos = () => {
    let n = 0; const quienes = new Set();
    for (const h of huecos) for (const f of t.filas) {
      const id = f.persona.id; if (!f.checo || !valorDeCelda(t.celdas, id, h.antes.id) || !valorDeCelda(t.celdas, id, h.despues.id) || comidaAclarada(id, h)) continue;
      const r = aclararTiempo({ trabajadorId: id, fecha, desde: instanteDeCortePara(fecha, h.antes.hasta), hasta: instanteDeCortePara(fecha, h.despues.desde), causa: "descanso_autorizado", nota: "Descanso entre cortes (tabla por cortes)", quien, cuando: capturado() });
      if (!r.ok) { setDice(r.dice); return; } add("eventos", r.evento); n++; quienes.add(id);
    }
    setDice(n ? `Descansos aclarados para ${quienes.size} persona${quienes.size === 1 ? "" : "s"}.` : "Nadie que haya checado tiene trabajo pintado antes y después de esos ratos (o ya están aclarados).");
  };
  const ratos = huecos.map(rotuloDeHueco).join(" y ");
  // DICHO UNA VEZ (23 dic): con 7–10, 11–15 y 16–18:30 son dos horas al día por persona que se quedaban por aclarar si nadie
  // tocaba el botón de cada día. Vale desde el lunes de la semana que se ve (si no está cerrada); lo de antes no se mueve.
  const decirDescansos = async (valor) => {
    const desde = semanaCerrada ? hoy : lunes, deSiempre = valor !== "preguntar";
    const va = await preguntar(deSiempre ? `¿${ratos} ${huecos.length > 1 ? "son" : "es"} descanso todos los días?\n\nSí: desde el ${diaConNombre(desde)} ya no se pregunta. Se paga igual que siempre, y lo que se paga en ese rato va con lo que hizo cada quien ese día.\nSi un día alguien sí trabajó en su descanso, se dice en Mano de obra.` : `¿Volver a preguntar cada día por ${ratos}?\n\nSí: desde el ${diaConNombre(fecha)} ese rato vuelve a quedar por aclarar hasta que alguien diga que fue descanso.`);
    if (!va) return;
    const r = cambiarDescansos({ permitido: puedeOp("cambiar_reglas"), valor, desde: deSiempre ? desde : fecha, quien: quienDe(session), cuando: new Date().toISOString(), fecha: hoy });
    if (!r.ok) { setDice(r.dice); return; }
    add("eventos", r.evento); setDice(deSiempre ? `Listo: ${ratos} ${huecos.length > 1 ? "cuentan" : "cuenta"} como descanso desde el ${diaConNombre(desde)}.` : "Listo: se vuelve a preguntar cada día.");
  };
  const comida = (h) => {
    const desde = instanteDeCortePara(fecha, h.antes.hasta), hasta = instanteDeCortePara(fecha, h.despues.desde);
    const ya = (id) => comidaAclarada(id, h);
    const ids = t.filas.filter(f => f.checo && valorDeCelda(t.celdas, f.persona.id, h.antes.id) && valorDeCelda(t.celdas, f.persona.id, h.despues.id) && !ya(f.persona.id)).map(f => f.persona.id);
    if (!ids.length) { setDice(`Nadie que haya checado está pintado antes y después de ${h.antes.hasta.replace(/^0/, "")} (o ya está aclarado).`); return; }
    for (const id of ids) { const r = aclararTiempo({ trabajadorId: id, fecha, desde, hasta, causa: "descanso_autorizado", nota: "La comida, entre cortes (tabla por cortes)", quien, cuando: capturado() }); if (r.ok) add("eventos", r.evento); else { setDice(r.dice); return; } }
    setDice(`Comida aclarada como descanso para ${ids.length}.`);
  };
  // Quien se pintó y no checó: su entrada y salida por lo pintado, con motivo (la marca a mano de siempre).
  const ponerMarcas = async (ids) => {
    // Si a nadie se le pintó la última parte de un día que ya acabó, puede que falte pintarla: con la salida puesta, lo que se pinte después ya no cuenta.
    const corto = faltaPintarLoUltimo({ celdas: t.celdas, personas: t.filas.map(f => f.persona.id), fecha, cortes, ahora: new Date().toISOString() });
    if (corto) {
      const falta = juntar(corto.faltan.map(c => c.nombre)), hora = corto.hasta.replace(/^0/, "");
      if (!(await preguntar(`De ${falta} no hay nadie pintado. ¿${ids.length === 1 ? `${nombrePersona(ids[0])} salió` : "Todos salieron"} a las ${hora}?\n\nSí: se ${ids.length === 1 ? "le" : "les"} pone su salida a esa hora.\nNo: no se pone nada todavía; primero se pinta lo que falta.`))) {
        setDice(`No se puso nada: falta pintar ${falta}. Si siguieron en lo mismo, toca «Repetir en ${corto.faltan[0].nombre} lo de ${corto.antes.nombre}» y luego pon las entradas y salidas.`); return;
      }
    }
    // El porqué que esta persona usó la última vez va escrito de entrada: lo confirma o lo cambia, no lo teclea a diario.
    const motivo = (await pedirTexto(`¿Por qué se pone a mano la entrada y salida de ${ids.length === 1 ? nombrePersona(ids[0]) : `${ids.length} personas`}? (por ejemplo: «ese rancho no tiene checador»)`, ultimoMotivoDeMarcas(data.eventos, session.id) || "Todavía no se checa en el rancho"));
    if (motivo == null) return;
    if (!motivo.trim()) { setDice("No se puso nada: hay que decir por qué se pone a mano."); return; }
    // A medio día la salida no se pone sola: si lo pintado de alguien ya acabó y el día no, se pregunta si ya terminaron.
    const dudosos = hayQuePreguntarSiTermino({ celdas: t.celdas, trabajadorIds: ids, fecha, cortes, ahora: new Date().toISOString() });
    const termino = dudosos.length > 0 && (await preguntar(`Todavía no acaba el día. ¿${dudosos.length === 1 ? `${nombrePersona(dudosos[0])} ya terminó` : `Esas ${dudosos.length} personas ya terminaron`} por hoy?\n\nSí: se pone también su salida, a la hora en que acabó lo pintado.\nNo: sólo la entrada; la salida se pone al final del día, con lo que quede pintado.`));
    const dichos = []; const conMarcas = [];
    for (const id of ids) { const r = marcasPorLoPintado({ eventos: data.eventos, trabajadorId: id, fecha, cortes, quien, capturado: capturado(), motivo, terminoElDia: termino }); if (r.ok) { r.eventos.forEach(e => add("eventos", e)); conMarcas.push(id); } dichos.push(`${nombrePersona(id)}: ${r.dice}`); }
    const puestas = conMarcas.length;
    // LA HORA DE LA COMIDA. Entre dos cortes que no se tocan queda un rato sin pintar; no se reparte solo (queda «por
    // aclarar») y, si fue descanso, lo dice una persona con un toque. Sin saber que ese botón existe, la hora de cada
    // quien se quedaba por aclarar todos los días (un décimo del día de cada persona, recorrido del 5 dic). Aquí sólo se
    // AVISA, al poner las marcas: decir que fue descanso lo sigue tocando una persona.
    const hueco = huecos.find(h => conMarcas.some(id => valorDeCelda(t.celdas, id, h.antes.id) && valorDeCelda(t.celdas, id, h.despues.id) && !comidaAclarada(id, h)));
    const pista = hueco && huecos.length > 1 ? ` Los ratos ${ratos} quedan por aclarar: si fueron descanso, toca «${ratos} fueron descanso».` : hueco ? ` La hora de la comida (${rotuloDeHueco(hueco)}) queda por aclarar: si fue descanso, toca «La comida (${rotuloDeHueco(hueco)}) fue descanso».` : "";
    // Con mucha gente, un renglón por persona no se lee: se dice cuántas y lo que les pasó a todas igual.
    const iguales = new Set(dichos.map(d => d.slice(d.indexOf(": ") + 2)));
    if (ids.length > 3 && iguales.size === 1) { setDice(`${puestas === ids.length ? `A las ${ids.length} personas` : `A ${puestas} de ${ids.length}`}: ${[...iguales][0]}${pista}`); return; }
    // Con mucha gente y casos distintos: lo que les pasó igual a varias va junto, y cada caso distinto con su nombre.
    const grupos = new Map(); for (const d of dichos) { const k = d.slice(d.indexOf(": ") + 2); if (!grupos.has(k)) grupos.set(k, []); grupos.get(k).push(d.slice(0, d.indexOf(": "))); }
    setDice((ids.length > 3 ? [...grupos].sort((a, b) => b[1].length - a[1].length).map(([k, nombres]) => (nombres.length > 3 ? `A ${nombres.length} personas: ${k}` : `${nombres.join(", ")}: ${k}`)).join(" ") : dichos.join(" ")) + pista);
  };
  const sinChecar = t.filas.filter(f => f.pintadoSinChecar).map(f => f.persona.id);
  // A quien se le puso a mano sólo la entrada (su último corte no acababa): falta su salida.
  const sinSalida = conSoloLaEntradaPuesta(data.eventos, { fecha, trabajadorIds: t.filas.map(f => f.persona.id) });
  const faltaSalida = (id) => sinSalida.includes(id);
  // El pincel escogido: quién lo ha hecho antes (sólo informa) y lo que se puede anotar de él.
  const pz = sel && sel !== "borrar" ? deLlave(sel) : null;
  const conEse = pz ? pintadosCon(t.celdas, pz) : [];
  const experiencia = pz ? experienciaObservada(data.actividadesContables || data.actividades || [], { actividad: pz.actividad, hasta: fecha, catalogo, personas: t.filas.map(f => f.persona.id) }) : [];

  const guardarDestajo = () => {
    const h = hoja; const { pincel } = h;
    const conCantidad = conEse.filter(id => Number(h.porPersona[id]) > 0);
    const externos = (data.externos || []).filter(x => h.ext[x.id]?.incluir);
    if (!conCantidad.length && !h.soloTotal && !externos.length) { setDice("Falta cuánto hizo cada quien."); return; }
    const _sb = siembraEnFecha(data, pincel.parcelaId, fecha);
    if (conCantidad.length || h.soloTotal) {
      const comun = { parcelaId: pincel.parcelaId, actividad: pincel.actividad, unidad: h.unidad, tarifa: h.tarifa, cuando: capturado(), fecha, quien, capturado: capturado() };
      const r = h.soloTotal ? anotarTareas({ ...comun, trabajadorIds: conEse, cantidad: h.cantidad, repartirParejo: h.parejo })
        : anotarTareas({ ...comun, produccion: conCantidad.map(id => ({ trabajadorId: id, cantidad: h.porPersona[id] })) });
      if (!r.ok) { setDice(r.dice); return; }
      add("eventos", r.evento);
    }
    for (const x of externos) {
      const c = h.ext[x.id];
      const r = actividadDeExterno({ id: `a${unico()}`, externo: x, fecha, parcelaId: pincel.parcelaId, actividad: pincel.actividad, siembraId: _sb?.id || null, tarifa: c.tarifa, unidades: c.unidades, hectareas: c.ha, nota: c.nota, quien });
      if (!r.ok) { setDice(r.dice); return; }
      add("actividades", r.actividad);
    }
    setHoja(null); setDice("Destajo anotado.");
  };
  const guardarAvance = () => {
    const h = hoja;
    const r = registrarAvance({ parcelaId: h.pincel.parcelaId || h.pincel.beneficiaId, parcelas: data.parcelas || [], actividad: h.pincel.actividad, cantidad: h.cantidad, unidad: h.unidad, unidadDicha: h.unidadDicha, personas: conEse.length || null,
      pendiente: h.pendienteCantidad || h.pendienteTexto ? { cantidad: h.pendienteCantidad, unidad: h.unidad, texto: h.pendienteTexto } : null, nota: h.nota, quien, cuando: capturado(), fecha });
    if (!r.ok) { setDice(r.dice); return; }
    add("eventos", r.evento); setHoja(null); setDice("Avance anotado. Lo pendiente aparece aquí mañana para continuarlo.");
  };

  return (
    <div className="section-pad">
      <div className="card">
        <div className="flex-b" style={{ marginBottom: 6 }}><div className="card-title" style={{ marginBottom: 0 }}>Tabla por cortes</div>
          <input type="date" className="inp" aria-label="Día de la tabla" style={{ width: 150 }} value={fecha} max={hoy} onChange={e => setFecha(e.target.value)} /></div>
        <div role="group" aria-label="Ir a un día" style={{ display: "flex", gap: 6, marginBottom: 8 }}>{[["Hoy", hoy], ["Ayer", sumarDias(hoy, -1)]].map(([n, f]) => <button key={n} className={`btn btn-sm ${fecha === f ? "btn-accent" : "btn-outline"}`} style={{ width: "auto" }} aria-pressed={fecha === f} onClick={() => setFecha(f)}>{n}</button>)}</div>
        <div className="text-xs text-muted">Escoge un pincel y toca las celdas. Tocar un corte pinta a todos los de la tabla; tocar un nombre pinta su día. Pintar no es pagar: cada quien cobra su día y los cortes sólo lo reparten entre parcelas. Lo asignado en Equipos de trabajo se ve punteado y la tabla no lo pisa. Las cuadrillas que llegan con su responsable se registran en «Cuadrillas».</div>
        <div className="text-xs text-muted" style={{ marginTop: 4 }}>Horario de ese día: {cortes.map(c => c.nombre).join(", ")}{horario.deFabrica ? " (el que trae la app)" : ""}. {seOfrece(session, "cambiar_reglas") ? "Se cambia aquí abajo." : "Lo cambia un administrador."}</div>
        {semanaCerrada && <div className="text-xs" style={{ color: "var(--red)", marginTop: 4 }}>Esa semana está cerrada: para pintar hay que reabrirla (con motivo).</div>}
      </div>
      {festivoEn(fecha) && <DiaFestivo dia={comoEstaEn(data, fecha)} data={data} add={add} upd={upd} session={session} siempre />}
      <SiguenDeVacaciones key={`vac-${fecha}`} fecha={fecha} data={data} add={add} session={session} />
      <HorarioDelDia data={data} add={add} session={session} hoy={hoy} abrir={abrirHorario} />
      {pendientes.length > 0 && <div className="card">
        <div className="card-title">Lo que quedó pendiente, como pincel</div>
        <div className="text-xs text-muted" style={{ marginBottom: 6 }}>Lo de arriba («Quedó pendiente»), listo para pintar. Decide quien reparte el día.</div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
          {pendientes.map((s, i) => <button key={i} className="btn btn-outline btn-sm" aria-label={`Hacer pincel: ${capital(s.actividad)} en ${nombreParcela(s.parcelaId)}`} onClick={() => agregarPincel({ parcelaId: s.parcelaId, actividad: catalogo.normalizar(s.actividad).nombre || capital(s.actividad) })}>+ {capital(s.actividad)} · {nombreParcela(s.parcelaId)}</button>)}
        </div>
      </div>}
      <div className="card">
        <div className="card-title">Pinceles</div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
          {todos.map((p, i) => <button key={llave(p)} className={`btn btn-sm ${sel === llave(p) ? "btn-accent" : "btn-outline"}`} aria-pressed={sel === llave(p)} aria-label={`Pincel ${p.actividad} en ${donde(p)}`} style={{ background: sel === llave(p) ? undefined : `var(--pincel-${(i % 6) + 1})` }} onClick={() => setSel(llave(p))}>{LETRAS(p.actividad)} · {p.actividad} · {donde(p)}</button>)}
          <button className={`btn btn-sm ${sel === "vacaciones" ? "btn-accent" : "btn-outline"}`} aria-pressed={sel === "vacaciones"} aria-label="Pincel Vacaciones" onClick={() => { setSel("vacaciones"); setDice(""); }}>Vacaciones</button>
          <button className={`btn btn-sm ${sel === "borrar" ? "btn-accent" : "btn-outline"}`} aria-pressed={sel === "borrar"} onClick={() => setSel("borrar")}>Borrar</button>
        </div>
        <div className="inp-row" style={{ marginTop: 8 }}>
          <select className="inp" aria-label="Parcela del pincel nuevo" value={nuevo.donde} onChange={e => setNuevo(n => ({ ...n, donde: e.target.value, beneficiaId: "", actividad: e.target.value.startsWith("v:") && !n.actividad ? "Traslado de personal" : n.actividad }))}>
            <option value="">Parcela, bodega o vehículo…</option>
            <optgroup label="Parcelas">{enUso(data.parcelas).map(p => <option key={p.id} value={p.id}>{p.nombre}</option>)}</optgroup>
            <optgroup label="Bodega (no es de una parcela)">{[...new Set((data.cultivos || []).map(c => c.nombre))].filter(Boolean).map(c => <option key={c} value={`b:${c}`}>Bodega · {c}</option>)}<option value={`b:${BODEGA_GENERAL}`}>Bodega (general: no es de un cultivo)</option></optgroup>
            {enUso(data.maquinaria).length > 0 && <optgroup label="Vehículos y maquinaria (operador)">{enUso(data.maquinaria).map(m => <option key={m.id} value={`v:${m.id}`}>{m.nombre}</option>)}</optgroup>}
          </select>
          <select className="inp" aria-label="Actividad del pincel nuevo" value={nuevo.actividad} onChange={e => setNuevo(n => ({ ...n, actividad: e.target.value }))}><option value="">Actividad…</option>{[...new Set([...actividades, ...(esVehiculo ? ["Reparar la máquina", "Traslado de personal"] : [])])].map(a => <option key={a} value={a}>{a}</option>)}</select>
        </div>
        {esVehiculo && nuevo.actividad !== "Traslado de personal" && nuevo.actividad !== "Reparar la máquina" && <select className="inp" aria-label="Para qué parcela es" style={{ marginTop: 6 }} value={nuevo.beneficiaId} onChange={e => setNuevo(n => ({ ...n, beneficiaId: e.target.value }))}>
          <option value="">¿Para qué parcela es? (si no es para ninguna, déjalo así)</option>
          {enUso(data.parcelas).map(p => <option key={p.id} value={p.id}>{p.nombre}</option>)}
        </select>}
        {esBodega && <div className="text-xs text-muted" style={{ marginTop: 4 }}>{nuevo.donde === `b:${BODEGA_GENERAL}` ? "El trabajo general de la bodega no se le carga a ningún cultivo ni parcela: sale en los gastos generales." : "El trabajo de bodega se le carga a ese cultivo, no a una parcela."}</div>}
        {sel === "vacaciones" && <div className="text-xs text-muted" style={{ marginTop: 4 }}>Vacaciones: toca el nombre de quien está de vacaciones ese día. Se le paga en su semana y no se le carga a ninguna parcela. Si no está en la tabla, agrégalo abajo.</div>}
        {esVehiculo && <div className="text-xs text-muted" style={{ marginTop: 4 }}>El rato del operador se le carga al vehículo con lo que ya gana; el costo del vehículo se reparte a la parcela que digas.</div>}
        <button className="btn btn-outline btn-sm" style={{ width: "100%", marginTop: 6 }} onClick={() => {
          if (!nuevo.donde || !nuevo.actividad) { setDice("Para el pincel nuevo escoge la parcela (o la bodega, o el vehículo) y la actividad."); return; }
          const m = esVehiculo ? maquina(nuevo.donde.slice(2)) : null;
          agregarPincel(esBodega ? { parcelaId: null, bodega: nuevo.donde.slice(2), actividad: nuevo.actividad } : m ? { parcelaId: null, vehiculoId: m.id, vehiculo: m.nombre, beneficiaId: nuevo.actividad !== "Traslado de personal" && nuevo.actividad !== "Reparar la máquina" ? nuevo.beneficiaId || null : null, actividad: nuevo.actividad } : { parcelaId: nuevo.donde, actividad: nuevo.actividad });
          setNuevo({ donde: "", beneficiaId: "", actividad: "" }); setDice("");
        }}>+ Pincel nuevo</button>
        {pz && <div style={{ marginTop: 8, paddingTop: 8, borderTop: "1px solid var(--border)" }}>
          <div className="text-xs"><b>{pz.actividad} · {donde(pz)}</b>{conEse.length ? ` · pintados hoy: ${conEse.length}` : ""}</div>
          {(pz.parcelaId || pz.beneficiaId) && fecha === today() && <AvisoReentrada data={data} parcelaId={pz.parcelaId || pz.beneficiaId} />}
          <div className="text-xs text-muted" aria-label="Quién lo ha hecho antes">{experiencia.length ? `Lo han hecho antes (de los de hoy, último año, según lo registrado): ${experiencia.slice(0, 6).map(x => `${nombrePersona(x.personaId)} ${x.dias} día${x.dias === 1 ? "" : "s"}`).join(", ")}${experiencia.length > 6 ? ` y ${experiencia.length - 6} más` : ""}. Sólo informa: no es una especialidad ni autoriza a nadie.` : "De los de hoy, nadie tiene registrado haberlo hecho en el último año (o todavía no hay historial)."}</div>
          <div style={{ display: "flex", gap: 6, marginTop: 6, flexWrap: "wrap" }}>
            {pz.parcelaId && <button className="btn btn-outline btn-sm" onClick={() => { setHoja({ clase: "destajo", pincel: pz, porPersona: {}, soloTotal: false, cantidad: "", parejo: false, unidad: "caja", tarifa: "", ext: {} }); setDice(""); }}>Anotar destajo</button>}
            {(pz.parcelaId || pz.beneficiaId) && <button className="btn btn-outline btn-sm" onClick={() => { setHoja({ clase: "avance", pincel: pz, cantidad: "", unidad: "surco", unidadDicha: "", pendienteCantidad: "", pendienteTexto: "", nota: "" }); setDice(""); }}>Anotar avance</button>}
          </div>
        </div>}
      </div>
      {dice && <div className="text-sm" role="alert" ref={dondeSeDice} style={{ color: "var(--gold)", margin: "0 4px 8px" }}>{dice}</div>}
      <div className="card" style={{ padding: 8, overflowX: "auto" }}>
        {faltan.length > 0 && <select className="inp" aria-label="Agregar a alguien a este día" value="" style={{ marginBottom: 6 }} onChange={e => { const id = e.target.value; if (id) setAgregados(a => ({ ...a, [fecha]: [...(a[fecha] || []), id] })); }}>
          <option value="">+ Agregar a alguien a este día (no checó ni está en la lista)…</option>
          {faltan.map(p => <option key={p.id} value={p.id}>{p.nombre}</option>)}
        </select>}
        {mismos.length > 0 && mismos.length < faltan.length && <button className="btn btn-accent btn-sm" style={{ width: "100%", marginBottom: 6 }} onClick={() => ponerA(mismos)}>Poner a los mismos {origenDeCopia.ayer ? "de ayer" : `del ${diaConNombre(origenDeCopia.fecha)}`} ({mismos.length})</button>}
        {faltan.length > 1 && <button className="btn btn-outline btn-sm" style={{ width: "100%", marginBottom: 6 }} aria-label="Poner a todos en la tabla" onClick={ponerATodos}>{t.filas.length ? `Poner a los ${faltan.length} que faltan` : `Poner a toda la gente (${faltan.length})`}</button>}
        {t.filas.length === 0 ? <div className="text-sm text-muted">Ese día todavía no checó nadie ni se pasó lista. Si en el rancho todavía no se checa, pon a toda la gente con un toque, quita a quien no vino y pinta en qué anduvo cada quien.
          {!festivoEn(fecha) && !semanaCerrada && <div style={{ marginTop: 8 }}>Si ese día no se trabajó: <NoSeTrabajo fecha={fecha} data={data} add={add} session={session} className="btn btn-outline btn-sm" style={{ width: "auto" }} texto="No se trabajó: pagarles su día" /></div>}</div> : (
          <table className="tabla-cortes" style={{ width: "100%", borderCollapse: "separate", borderSpacing: 3, fontSize: 12 }}>
            <thead><tr><th style={{ textAlign: "left" }}>Persona</th>{cortes.map(c => <th key={c.id}><button className="btn-ghost text-xs" aria-label={`Pintar a todos en ${c.nombre}`} onClick={() => aplicar(delGrupo, c.id, sel, true)}>{c.nombre}</button></th>)}</tr></thead>
            <tbody>
              {t.filas.map(f => {
                const plan = planDe(f.persona.id);
                return (
                  <tr key={f.persona.id}>
                    <td><button className="btn-ghost text-xs" style={{ textAlign: "left", padding: 0 }} aria-label={`Pintar el día de ${f.persona.nombre}`} onClick={() => { if (sel === "vacaciones") { ponerVacaciones(f.persona.id); return; } for (const c of cortes) { if (aplicar([f.persona.id], c.id) === false && ausDelDia.has(f.persona.id)) break; } }}>{f.persona.nombre}</button>
                      {!f.checo && <div className="text-xs" style={{ color: f.pintadoSinChecar ? "var(--gold)" : "var(--muted)" }}>{f.deLista ? "en lista, no checó" : "no checó"}
                        {(f.agregado || f.borrado) && !f.deLista && !f.fila.some(x => x.celda?.valor) && <button className="acc-link text-xs" style={{ marginLeft: 6, padding: "0 4px" }} aria-label={`Quitar a ${f.persona.nombre} de la tabla de este día`} onClick={() => quitarDeLaTabla(f.persona.id)}>quitar</button>}</div>}
                      {faltaSalida(f.persona.id) && <button className="acc-link text-xs" style={{ padding: 0 }} onClick={() => ponerMarcas([f.persona.id])}>Ponerle su salida por lo pintado</button>}
                      {plan.length > 0 && <div className="text-xs text-muted" aria-label={`Plan de ${f.persona.nombre}`}>Plan: {plan.map(i => `${capital(i.que) || "tarea"}${i.parcelaId ? ` en ${nombreParcela(i.parcelaId)}` : ""}${i.hora ? ` (${i.hora})` : ""}`).join("; ")}</div>}</td>
                    {ausDelDia.has(f.persona.id) && !f.fila.some(x => x.celda?.valor) ? <td colSpan={cortes.length}><div aria-label={`${f.persona.nombre}: ${nombreDeAusencia(ausDelDia.get(f.persona.id))}`} style={{ minHeight: 44, borderRadius: 8, border: "1px solid var(--border)", background: "var(--card2)", display: "flex", alignItems: "center", justifyContent: "center", gap: 8, fontSize: 12 }}><b>{nombreDeAusencia(ausDelDia.get(f.persona.id))}</b><button className="acc-link text-xs" aria-label={`Quitarle a ${f.persona.nombre} lo de ${nombreDeAusencia(ausDelDia.get(f.persona.id)).toLowerCase()}`} onClick={() => quitarAusencia(f.persona.id)}>quitar</button></div></td> : f.fila.map(({ corte, celda, fuera, despues }) => {
                      const v = celda?.valor;
                      // Lo de Equipos de trabajo se ve (punteado): la tabla no lo pisa. Un cambio a medio corte se avisa en la celda.
                      const otro = despues ? (despues.terminado ? ` · a las ${horaCorta(despues.desde)} terminó (Equipos de trabajo)` : ` · desde las ${horaCorta(despues.desde)}: ${despues.actividad} en ${donde(despues)} (Equipos de trabajo)`) : "";
                      const dice = v ? `${v.actividad} en ${donde(v)}${otro}` : fuera ? `${fuera.actividad} en ${donde(fuera)} (asignado en Equipos de trabajo desde las ${horaCorta(fuera.desde)})` : "sin pintar";
                      return <td key={corte.id}><button className="celda-corte" aria-label={`${f.persona.nombre}, ${corte.nombre}: ${dice}`} title={celda?.historial?.length ? `Antes: ${celda.historial.map(h => h.valor ? `${h.valor.actividad} · ${donde(h.valor)}` : "sin pintar").join(" → ")} (pintó ${celda.por})${otro}` : celda ? `Pintó ${celda.por}${otro}` : fuera ? dice : ""}
                        style={{ width: "100%", minHeight: 44, borderRadius: 8, border: fuera ? "1px dashed var(--muted)" : "1px solid var(--border)", background: v ? colorDe(v) : "transparent", color: fuera ? "var(--muted)" : "var(--text)", fontSize: 11, lineHeight: 1.2 }}
                        onClick={() => (sel === "vacaciones" ? ponerVacaciones(f.persona.id) : aplicar([f.persona.id], corte.id))}>{v ? <><b>{LETRAS(v.actividad)}</b><br />{donde(v)}{despues ? " *" : ""}</> : fuera ? <><b>{LETRAS(fuera.actividad)}</b><br />{donde(fuera)}</> : "—"}{celda?.historial?.length ? " ↺" : ""}</button></td>;
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
        {t.filas.length > 0 && <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 8 }}>
          {hayPlan && <button className="btn btn-outline btn-sm" onClick={pintarComoPlan}>Pintar como el plan</button>}
          {cortes.slice(1).map((c, j) => <button key={c.id} className="btn btn-outline btn-sm" onClick={() => repetirAnterior(j + 1)}>Repetir en {c.nombre} lo de {cortes[j].nombre}</button>)}
          {(origenDeCopia || fecha === hoy) && <button className="btn btn-outline btn-sm" onClick={copiarAyer}>{origenDeCopia && !origenDeCopia.ayer ? `Copiar lo del ${diaConNombre(origenDeCopia.fecha)}` : "Copiar lo de ayer"}</button>}
          {sinSalida.length > 1 && <button className="btn btn-outline btn-sm" onClick={() => ponerMarcas(sinSalida)}>Ponerles su salida a los {sinSalida.length} (por lo pintado)</button>}
          {!siempreDescanso && (huecos.length > 1 ? <button className="btn btn-outline btn-sm" onClick={descansos}>{ratos} fueron descanso</button> : huecos.map(h => <button key={h.antes.id} className="btn btn-outline btn-sm" onClick={() => comida(h)}>La comida ({rotuloDeHueco(h)}) fue descanso</button>))}
          {!siempreDescanso && huecos.length > 0 && seOfrece(session, "cambiar_reglas") && <button className="btn btn-outline btn-sm" onClick={() => decirDescansos("con_el_dia")}>{ratos}: siempre es descanso</button>}
        </div>}
        {t.filas.length > 0 && siempreDescanso && huecos.length > 0 && <div className="text-xs text-muted" style={{ marginTop: 6 }} aria-label="Los descansos del día">{ratos} {huecos.length > 1 ? "cuentan" : "cuenta"} como descanso todos los días: no hay que decirlo. {seOfrece(session, "cambiar_reglas") && <button className="acc-link text-xs" style={{ padding: 0 }} onClick={() => decirDescansos("preguntar")}>Volver a preguntarlo cada día</button>}</div>}
      </div>
      {t.avisos.length > 0 && <div className="card" style={{ borderColor: "var(--gold)" }}>
        <div className="card-title">Para revisar</div>
        {/* Lo de todos va arriba: con veinte renglones abajo no se veía. */}
        {sinChecar.length > 1 && <button className="btn btn-outline btn-sm" style={{ width: "100%", marginBottom: 8 }} onClick={() => ponerMarcas(sinChecar)}>Ponerles entrada y salida a los {sinChecar.length} que no checaron</button>}
        {t.avisos.map((a, i) => <div key={i} className="text-xs" style={{ padding: "3px 0" }}>{a.dice}
          {a.clase === "pintado_sin_checar" && <button className="acc-link" style={{ marginLeft: 6 }} onClick={() => ponerMarcas([a.persona.id])}>Ponerle entrada y salida por lo pintado</button>}</div>)}
      </div>}

      {hoja?.clase === "destajo" && (
        <div className="modal-overlay" onClick={e => { if (e.target === e.currentTarget) setHoja(null); }}>
          <div className="modal-sheet">
            <div className="card-title">Destajo · {hoja.pincel.actividad} · {nombreParcela(hoja.pincel.parcelaId)}</div>
            <div style={{ display: "flex", gap: 8 }}>
              <div className="form-group" style={{ flex: 1 }}><label className="form-label" htmlFor="tc-u">Se paga por</label><input id="tc-u" className="inp" value={hoja.unidad} onChange={e => setHoja(d => ({ ...d, unidad: e.target.value }))} /></div>
              <div className="form-group" style={{ flex: 1 }}><label className="form-label" htmlFor="tc-t">A cómo cada una ($)</label><input id="tc-t" className="inp" type="number" inputMode="decimal" value={hoja.tarifa} onChange={e => setHoja(d => ({ ...d, tarifa: e.target.value }))} /></div>
            </div>
            {conEse.length === 0 && <div className="text-xs text-muted" style={{ marginBottom: 6 }}>Nadie del personal está pintado con este pincel ese día. Puedes anotar sólo externos.</div>}
            {conEse.length > 0 && !hoja.soloTotal && <>
              <div className="form-label" style={{ marginBottom: 6 }}>Cuánto hizo cada quien</div>
              {conEse.map(id => <div key={id} className="dj-fila">
                <label htmlFor={`tc-${id}`}>{nombrePersona(id)}</label>
                <input id={`tc-${id}`} className="inp" type="number" inputMode="decimal" placeholder="0" value={hoja.porPersona[id] ?? ""} onChange={e => setHoja(d => ({ ...d, porPersona: { ...d.porPersona, [id]: e.target.value } }))} />
                <span className="text-sm text-muted">{Number(hoja.porPersona[id]) > 0 && Number(hoja.tarifa) > 0 ? fmt(Number(hoja.porPersona[id]) * Number(hoja.tarifa)) : ""}</span>
              </div>)}
            </>}
            {conEse.length > 0 && hoja.soloTotal && <>
              <div className="form-group"><label className="form-label" htmlFor="tc-c">Total entre los {conEse.length}</label><input id="tc-c" className="inp" type="number" inputMode="decimal" value={hoja.cantidad} onChange={e => setHoja(d => ({ ...d, cantidad: e.target.value }))} /></div>
              <label className="dj-parejo"><input type="checkbox" checked={hoja.parejo} onChange={e => setHoja(d => ({ ...d, parejo: e.target.checked }))} /> No se sabe cuánto hizo cada quien: repartirlo parejo</label>
            </>}
            {conEse.length > 0 && <button className="acc-link" style={{ padding: "8px 0" }} onClick={() => setHoja(d => ({ ...d, soloTotal: !d.soloTotal }))}>{hoja.soloTotal ? "Tengo cuánto hizo cada quien" : "Sólo tengo el total del grupo"}</button>}
            {(data.externos || []).length > 0 && <>
              <div className="form-label" style={{ margin: "8px 0 4px" }}>Externos (prestadores: tarifa × unidades, su pago incluye todo)</div>
              {(data.externos || []).filter(x => x.activo !== false).map(x => { const c = hoja.ext[x.id] || {}; const pon = (k, v) => setHoja(d => ({ ...d, ext: { ...d.ext, [x.id]: { ...(d.ext[x.id] || {}), [k]: v } } }));
                return <div key={x.id} style={{ marginBottom: 6 }}>
                  <label className="text-sm"><input type="checkbox" checked={!!c.incluir} onChange={e => pon("incluir", e.target.checked)} /> {x.nombre}</label>
                  {c.incluir && <div className="inp-row" style={{ marginTop: 4 }}>
                    <input className="inp" type="number" inputMode="decimal" aria-label={`A cómo, ${x.nombre}`} placeholder="$ por unidad" value={c.tarifa ?? ""} onChange={e => pon("tarifa", e.target.value)} />
                    <input className="inp" type="number" inputMode="decimal" aria-label={`Unidades, ${x.nombre}`} placeholder="Unidades" value={c.unidades ?? ""} onChange={e => pon("unidades", e.target.value)} />
                    <input className="inp" type="number" inputMode="decimal" aria-label={`Hectáreas, ${x.nombre}`} placeholder="ha (opcional)" value={c.ha ?? ""} onChange={e => pon("ha", e.target.value)} />
                  </div>}
                </div>; })}
            </>}
            {dice && <div className="text-sm" style={{ color: "var(--red)", marginBottom: 8 }}>{dice}</div>}
            <div style={{ display: "flex", gap: 8 }}>
              <button className="btn btn-outline" style={{ flex: 1 }} onClick={() => setHoja(null)}>No</button>
              <button className="btn btn-accent" style={{ flex: 1 }} onClick={guardarDestajo}>Guardar destajo</button>
            </div>
          </div>
        </div>
      )}
      {hoja?.clase === "avance" && (
        <div className="modal-overlay" onClick={e => { if (e.target === e.currentTarget) setHoja(null); }}>
          <div className="modal-sheet">
            <div className="card-title">Avance · {hoja.pincel.actividad} · {nombreParcela(hoja.pincel.parcelaId || hoja.pincel.beneficiaId)}</div>
            <div className="text-xs text-muted" style={{ marginBottom: 8 }}>El avance no es un pago ni un porcentaje: dice cuánto se hizo y qué quedó pendiente.{conEse.length ? enPlural(` Lo [hizo|hicieron] ${conEse.length} persona(s) pintada(s) con este pincel.`) : ""}</div>
            <div style={{ display: "flex", gap: 8 }}>
              <div className="form-group" style={{ flex: 1 }}><label className="form-label" htmlFor="av-c">Cuánto se avanzó</label><input id="av-c" className="inp" type="number" inputMode="decimal" value={hoja.cantidad} onChange={e => setHoja(d => ({ ...d, cantidad: e.target.value }))} /></div>
              <div className="form-group" style={{ flex: 1 }}><label className="form-label" htmlFor="av-u">En qué</label>
                <select id="av-u" className="inp" value={hoja.unidad} onChange={e => setHoja(d => ({ ...d, unidad: e.target.value }))}>{Object.keys(UNIDADES_DE_AVANCE).map(u => <option key={u} value={u}>{u === "otra" ? "Otra…" : UNIDADES_DE_AVANCE[u][0]}</option>)}</select></div>
            </div>
            {hoja.unidad === "otra" && <input className="inp" aria-label="Cuál otra unidad" placeholder="¿En qué se mide?" value={hoja.unidadDicha} onChange={e => setHoja(d => ({ ...d, unidadDicha: e.target.value }))} style={{ marginBottom: 8 }} />}
            <div style={{ display: "flex", gap: 8 }}>
              <div className="form-group" style={{ flex: 1 }}><label className="form-label" htmlFor="av-pc">Quedó pendiente (cuánto)</label><input id="av-pc" className="inp" type="number" inputMode="decimal" value={hoja.pendienteCantidad} onChange={e => setHoja(d => ({ ...d, pendienteCantidad: e.target.value }))} /></div>
              <div className="form-group" style={{ flex: 2 }}><label className="form-label" htmlFor="av-pt">O dicho en palabras</label><input id="av-pt" className="inp" value={hoja.pendienteTexto} onChange={e => setHoja(d => ({ ...d, pendienteTexto: e.target.value }))} /></div>
            </div>
            <div className="form-group"><label className="form-label" htmlFor="av-n">Nota (opcional)</label><input id="av-n" className="inp" value={hoja.nota} onChange={e => setHoja(d => ({ ...d, nota: e.target.value }))} /></div>
            {dice && <div className="text-sm" style={{ color: "var(--red)", marginBottom: 8 }}>{dice}</div>}
            <div style={{ display: "flex", gap: 8 }}>
              <button className="btn btn-outline" style={{ flex: 1 }} onClick={() => setHoja(null)}>No</button>
              <button className="btn btn-accent" style={{ flex: 1 }} onClick={guardarAvance}>Guardar avance</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const PESTANAS_DE_EL_DIA = ["clima", "reparto", "cortes", "jornada", "insumos"];
// El día YA NO TIENE PESTAÑAS (Luis, 17 dic: «son 10 pantallas dentro de cada una… mejor que estén separadas y bien
// direccionadas»). Abre en una columna de tarjetas, una por cosa (el trabajo de hoy por cortes, el plan, la jornada, el
// clima, lo que se acaba), cada una con lo que hay que saber; tocarla la abre a toda la pantalla, y «‹» regresa aquí.
// «+ Registrar → El trabajo de hoy» y los avisos del inicio llegan directo a la que toca (`abrirEn`).
const NOMBRE_EN_EL_DIA = { cortes: "El trabajo de hoy", reparto: "El plan del día", jornada: "La jornada", clima: "El clima", insumos: "Lo que se acaba" };
function ElDia({ data, add, upd, session, onClose, abrirEn = null, fechaInicial = null, abrirHorario = false }) {
  const [tab, setTab] = useState(PESTANAS_DE_EL_DIA.includes(abrirEn) ? abrirEn : null);
  const [pron, setPron] = useState(null);
  const [bajando, setBajando] = useState(false);
  const [texto, setTexto] = useState("");
  const [oyendo, setOyendo] = useState(false);
  const [reparto, setReparto] = useState(null);
  const grabadora = useRef(null);
  const dictador = useRef(null);
  const capacidad = comoPuedeOir();

  const parcelas = enUso(data.parcelas);
  const gente = [
    ...(data.trabajadores || []), ...(data.encargados || []),
    ...(data.cuadrillas || []), ...(data.agronomos || []),
  ];

  // De dónde salen las coordenadas del rancho. El campo existe en las parcelas
  // pero está en blanco en las 23; el dron las va llenando conforme se suben
  // vuelos, y si no, se pueden tomar del teléfono aquí mismo.
  const conCoords = [...(data.ranchos || []), ...parcelas].find(x => x?.lat != null && x?.lng != null);
  const lat = conCoords?.lat ?? null;
  const lon = conCoords?.lng ?? null;

  const bajarClima = async () => {
    if (lat == null || lon == null) { avisar("No se sabe de qué lugar pedir el clima: ninguna parcela ni rancho tiene coordenadas. Usa el botón de abajo para tomarlas del teléfono, o súbelas con una foto del dron."); return; }
    setBajando(true);
    try { setPron(await traerPronostico({ lat, lon })); }
    finally { setBajando(false); }
  };

  const tomarUbicacion = () => {
    if (!navigator.geolocation) { avisar("Este teléfono no da la ubicación."); return; }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const r = (data.ranchos || [])[0];
        if (!r) { avisar("No hay ningún rancho dado de alta al cual ponerle las coordenadas."); return; }
        upd("ranchos", { ...r, lat: pos.coords.latitude, lng: pos.coords.longitude, coordenadasDe: "teléfono", coordenadasEl: today() });
        avisar(`Listo: ${r.nombre} quedó en ${pos.coords.latitude.toFixed(5)}, ${pos.coords.longitude.toFixed(5)}. Ya se puede pedir el clima.`);
      },
      (err) => avisar(`No se pudo tomar la ubicación (${porQue(err)}).`)
    );
  };

  useEffect(() => { if (lat != null && lon != null && !pron) bajarClima(); }, [lat, lon]);

  const plan = pron?.pronostico ? planDelDia({ pronostico: pron.pronostico, hoy: today() }) : null;

  /* ── El reparto del día, dictado ── */

  const hablar = async () => {
    if (oyendo) {
      dictador.current?.detener();
      if (grabadora.current) { await grabadora.current.detener(); grabadora.current = null; }
      setOyendo(false);
      return;
    }
    if (capacidad.grabar) grabadora.current = await grabar({ onError: () => {} });
    if (capacidad.dictado) {
      dictador.current = dictar({
        onParcial: setTexto,
        onListo: (t) => { setTexto(t); setOyendo(false); },
        onError: (e) => { avisar(e); setOyendo(false); },
      });
    }
    setOyendo(true);
  };

  const repartir = () => {
    if (!texto.trim()) { avisar("Di o escribe cómo se reparte el día."); return; }
    setReparto(repartirElDia({
      texto, personas: gente, parcelas, maquinaria: enUso(data.maquinaria),
      hoy: today(), deQuien: session.nombre,
      dichoALas: new Date().toTimeString().slice(0, 5),
    }));
  };

  const choques = reparto ? chocanLasTareas(reparto.tareas) : null;
  const sinNada = reparto ? quienNoTieneNada({ tareas: reparto.tareas, personas: gente }) : null;
  const porPersona = reparto ? aQueSeVaCadaQuien(reparto.tareas) : [];

  const yaMandada = (tarea, paraId) => (data.indicaciones || []).some(i => i.tipo === "tarea" && i.estado === "mandada" && i.fecha === tarea.fecha
    && i.asignadoA === paraId && (i.parcelaId || null) === (tarea.parcela?.id || null) && (i.que || "") === (tarea.que || ""));
  const mandarTarea = (tarea) => {
    const ind = indicacionParaElTrabajador(tarea);
    if (!ind.mandable) { avisar(ind.porque); return; }
    // La misma tarea no se manda dos veces a la misma persona (un doble toque duplicaba el plan).
    const porMandar = ind.mensajes.filter(m => !yaMandada(tarea, m.paraId));
    if (porMandar.length === 0) { avisar("Esa tarea ya está en el plan. Si cambió algo, usa «Cambiar» en el plan mandado."); return; }
    for (const m of porMandar) {
      add("indicaciones", {
        tipo: "tarea", estado: "mandada", fecha: tarea.fecha,
        parcelaId: tarea.parcela?.id || null, asignadoA: m.paraId,
        resumen: m.texto, que: tarea.que, hora: tarea.hora,
        maquina: tarea.maquina?.nombre || null,
        deQuien: tarea.deQuien || session.nombre,
        tareaId: tarea.id,
        registradoPor: { rol: session.role, id: session.id, nombre: session.nombre },
      });
    }
    avisar(`Le llegó a ${porMandar.map(m => m.para).join(", ")}.`);
  };

  /* ── El plan mandado: se puede ver el de hoy o el de mañana, y cambiarlo ── */
  // ── La jornada: lo planeado contra lo que de verdad pasó, y su cierre ──
  const [diaJ, setDiaJ] = useState("hoy");
  const [motivosJ, setMotivosJ] = useState({});
  const [pasanJ, setPasanJ] = useState({});
  const [notaJ, setNotaJ] = useState("");
  const [diceJ, setDiceJ] = useState("");
  const [reabreJ, setReabreJ] = useState(null);
  const fechaJ = diaJ === "hoy" ? today() : sumarDias(today(), -1);
  const jornada = jornadaDe({ fecha: fechaJ, indicaciones: data.indicaciones || [], eventos: data.eventos || [], incidencias: data.incidencias || [], personas: gente, parcelas, quienesChecan: data.trabajadores || [], hoy: today(), ahora: new Date().toISOString() });   // los encargados pueden checar, pero no es obligatorio: de ellos no se dice «no vino»
  const cierreJ = cierreDeJornada(data.eventos || [], fechaJ);
  const difJ = cierreJ.vigente ? diferenciasDeJornada(cierreJ.vigente, jornada) : [];
  const quienJ = { id: session.id, nombre: session.nombre, rol: session.role };
  const puedeCerrarJ = ROLES_QUE_CIERRAN_JORNADA.includes(session.role);
  const cerrarLaJornada = () => {
    const r = cerrarJornada({ jornada, eventos: data.eventos || [], motivos: motivosJ, pasan: Object.keys(pasanJ).filter(k => pasanJ[k]), nota: notaJ, quien: quienJ, cuando: new Date().toISOString() });
    if (!r.ok) { setDiceJ(r.dice); return; }
    add("eventos", r.evento); setDiceJ(r.dice); setMotivosJ({}); setPasanJ({}); setNotaJ("");
  };
  const reabrirLaJornada = () => {
    const r = reabrirJornada({ fecha: fechaJ, eventos: data.eventos || [], motivo: reabreJ, quien: quienJ, cuando: new Date().toISOString() });
    if (!r.ok) { setDiceJ(r.dice); return; }
    add("eventos", r.evento); setReabreJ(null); setDiceJ("La jornada se reabrió. La foto anterior queda guardada.");
  };
  const mananaJ = sumarDias(fechaJ, 1);
  const porPasarJ = cierreJ.vigente ? tareasParaManana({ cierre: cierreJ.vigente, indicaciones: data.indicaciones || [], manana: mananaJ, quien: quienJ, cuando: new Date().toISOString(), idNuevo: k => `ind${unico()}${k}` }) : [];
  const pasarAManana = () => { for (const t of porPasarJ) add("indicaciones", t); setDiceJ(enPlural(`${porPasarJ.length} tarea(s) [quedó|quedaron] en el plan del ${fechaLarga(new Date(`${mananaJ}T12:00:00`))}. Se pueden cambiar en Reparto.`)); };

  const [diaPlan, setDiaPlan] = useState("hoy");
  const [tocando, setTocando] = useState(null);      // { id, modo: "cambiar" | "quitar", parcelaId, hora, motivo }
  const [dicePlan, setDicePlan] = useState("");
  const fechaPlan = diaPlan === "hoy" ? today() : sumarDias(today(), 1);
  const planMandado = planMandadoDe(data.indicaciones || [], fechaPlan, { personas: gente, parcelas });
  const quienCambia = { id: session.id, nombre: session.nombre, rol: session.role };
  const aplicarCambio = () => {
    const ind = (data.indicaciones || []).find(i => i.id === tocando.id);
    const cuando = new Date().toISOString();
    const r = tocando.modo === "quitar"
      ? quitarAsignacion(ind, { quien: quienCambia, motivo: tocando.motivo, cuando })
      : cambiarAsignacion(ind, { parcelaId: tocando.parcelaId || null, hora: tocando.hora || null, ...(tocando.asignadoA ? { asignadoA: tocando.asignadoA } : {}), ...(String(tocando.resumen || "").trim() ? { resumen: String(tocando.resumen).trim() } : {}) }, { quien: quienCambia, motivo: tocando.motivo, cuando, id: `ind${unico()}${Math.floor(Math.random() * 1000)}`, parcelas });
    if (!r.ok) { setDicePlan(r.dice); return; }
    upd("indicaciones", r.anterior);
    if (r.nueva) add("indicaciones", r.nueva);
    setTocando(null); setDicePlan(r.dice);
  };

  /* ── Cómo va el día (lo ya mandado) ── */
  const mandadas = (data.indicaciones || []).filter(i => i.tipo === "tarea" && i.fecha === today());
  const seguimiento = comoVaElDia({
    tareas: mandadas.map(i => ({ id: i.tareaId || i.id, fecha: i.fecha, personas: [{ id: i.asignadoA, nombre: gente.find(g => g.id === i.asignadoA)?.nombre || i.asignadoA }], dice: i.resumen, frase: i.resumen })),
    confirmaciones: mandadas.filter(i => i.respuesta).map(i => ({ tareaId: i.tareaId || i.id, personaId: i.asignadoA, dijo: i.respuesta, cuando: i.respondidoEl })),
    hoy: today(),
  });

  /* ── Lo que se va a acabar ── */
  const faltantes = loQueVaAFaltar({
    inventario: data.inventario, salidas: data.salidasInv || data.entradas_inv, hoy: today(), horizonteDias: 30,
  });

  return (
    <div>
      <div className="top-bar">
        <button className="btn-ghost" aria-label={tab ? "Regresar a El día" : "Regresar"} onClick={tab ? () => setTab(null) : onClose}>‹</button>
        <h2 style={{ flex: 1 }}>{tab ? NOMBRE_EN_EL_DIA[tab] : "El día"}</h2>
      </div>

      {/* Sin pestañas: las cosas del día, una debajo de otra. El nombre de cada tarjeta dice qué es y qué hay. */}
      {!tab && (
        <div className="section-pad eldia-hub" style={{ paddingBottom: 0 }}>
          {[
            ["cortes", "El trabajo de hoy, por cortes", "Quién trabajó dónde: se pinta por partes del día", "✏️", true],
            ["reparto", "Reparto: el plan del día", "Lo mandado para hoy y lo propuesto para mañana", "📋"],
            ["jornada", "Jornada: lo planeado contra lo hecho", jornada.cuenta.planeadas ? (cierreJ.cerrada ? "El día ya se cerró" : `${jornada.cuenta.sinHacer} de ${jornada.cuenta.planeadas} tareas sin evidencia de hecha`) : "No se mandó ninguna tarea para hoy", "⏱"],
            ["clima", "Clima: el pronóstico y sus alertas", lat == null ? "Falta decir de qué lugar pedirlo" : "Cuatro días, viento, lluvia y helada", "🌦"],
            ["insumos", "Insumos: lo que se acaba", faltantes.yaVanTarde.length ? `${faltantes.yaVanTarde.length} ya van tarde para pedirse` : "Nada urgente por pedir", "📦"],
          ].map(([v, titulo, sub, ic, principal]) => (
            <button key={v} className={`eldia-ir${principal ? " principal" : ""}`} aria-label={titulo} onClick={() => setTab(v)}>
              <span className="eldia-ic"><Ic e={ic} /></span>
              <span className="eldia-tx"><span className="eldia-n">{titulo}</span><span className="eldia-s">{sub}</span></span>
              <span className="eldia-fl">›</span>
            </button>
          ))}
        </div>
      )}

      {/* Lo que quedó pendiente de días anteriores, dicho por quien lo trabajó. Sugiere; no reparte ni asigna a nadie. */}
      {(!tab || tab === "reparto" || tab === "cortes") && (() => { const pend = sugerenciasDeContinuidad(data.eventos || [], today(), data.parcelas || []); if (!pend.length) return null;
        return (<div className="section-pad" style={{ paddingBottom: 0 }}><div className="card" style={{ borderColor: "var(--gold)" }}>
          <div className="card-title">Quedó pendiente ({pend.length})</div>
          {pend.map((x, i) => <div key={i} style={{ borderTop: i ? "1px solid var(--border-soft)" : "none", padding: "6px 0" }}>
            <div className="text-sm">{x.dice}</div>
            <div className="text-xs text-muted">{x.estimacion ? x.estimacion.dice : x.sinEstimar}</div>
          </div>)}
          <div className="text-xs text-muted" style={{ marginTop: 6 }}>Sale de los avances registrados. Es una sugerencia: quién va y a dónde lo decide quien reparte el día.</div>
        </div></div>); })()}

      {/* LO PROPUESTO PARA MAÑANA (src/propuestas.js): riego, etapas, el plan del cultivo y el clima, cada uno con su porqué. */}
      {tab === "reparto" && (() => {
        const pr = propuestasParaManana({ parcelas, siembras: data.siembras || [], cultivos: data.cultivos || [], riegos: [...riegosDe(data.eventos || [], { pozos: pozosDe(data.eventos || []), parcelas }), ...trabajosDeRiego({ actividades: data.actividadesContables || data.actividades || [], eventos: data.eventos || [] })], actividades: data.actividadesContables || data.actividades || [], pronostico: pron?.pronostico || null, hoy: today() });
        if (!pr.propuestas.length && !pr.noSeSabe.length) return null;
        return <div className="section-pad" style={{ paddingTop: 0 }}><div className="card" aria-label="Propuesto para mañana">
          <div className="card-title">Propuesto para mañana</div>
          {pr.propuestas.length === 0 && <div className="text-sm text-muted">Con lo que se sabe hoy, nada en particular.</div>}
          {pr.propuestas.map(x => <div key={x.id} style={{ padding: "6px 0", borderTop: "1px solid var(--border)" }}>
            <div className="text-sm"><b>{x.que}</b> · {x.parcela}</div>
            <div className="text-xs text-muted">{x.porque}</div>
          </div>)}
          {pr.noSeSabe.length > 0 && <details style={{ marginTop: 6 }}><summary className="text-xs text-muted">Lo que falta saber para proponer más ({pr.noSeSabe.length})</summary>{pr.noSeSabe.map((x, i) => <div key={i} className="text-xs text-muted">{x.parcela}: {x.dice}</div>)}</details>}
          <div className="text-xs text-muted" style={{ marginTop: 6 }}>Son propuestas: quién va y a dónde lo decide quien reparte. Salen del riego anotado, las etapas y el plan de cada cultivo (Variedades) y el clima.</div>
        </div></div>;
      })()}

      {tab === "cortes" && <TablaPorCortes data={data} add={add} upd={upd} session={session} fechaInicial={fechaInicial} abrirHorario={abrirHorario} />}

      {/* ══ CLIMA ══ */}
      {tab === "clima" && (
        <div className="section-pad">
          {lat == null && (
            <div className="card ab" style={{ borderLeft: "3px solid var(--gold)" }}>
              <div className="text-sm">No se sabe de qué lugar pedir el clima.</div>
              <div className="text-xs text-muted mt-2">
                Ninguna parcela ni rancho tiene coordenadas guardadas. Se pueden tomar del
                teléfono aquí mismo, o se llenan solas cuando subas fotos del dron.
              </div>
              <button className="btn btn-accent btn-sm mt-2" onClick={tomarUbicacion}>
                <Ic e="📍" /> Tomar la ubicación de este teléfono
              </button>
            </div>
          )}

          {bajando && <div className="card" style={{ textAlign: "center", padding: 24 }}><span className="spinner" /></div>}

          {pron && (
            <>
              {/* Un pronóstico viejo disfrazado de fresco es peor que ninguno,
                  porque se ve igualito. Por eso la edad va pegada arriba. */}
              {!pron.fresco && (
                <div className="card" style={{ borderLeft: "3px solid var(--gold)", padding: 12 }}>
                  <div className="text-sm" style={{ color: "var(--gold)" }}>{pron.edad?.dice || pron.dice}</div>
                </div>
              )}

              {plan?.ok ? (
                <>
                  <div className="card" style={{ padding: 12 }}>
                    <div className="card-title">Hoy</div>
                    <div className="text-sm">{plan.dice}</div>
                  </div>

                  {plan.rojas.length > 0 && (
                    <div className="card" style={{ borderLeft: "3px solid var(--red)", padding: 12 }}>
                      <div className="card-title" style={{ color: "var(--red)" }}>Cuidado</div>
                      {plan.rojas.map((a, i) => <div key={i} className="text-sm" style={{ padding: "3px 0" }}>{a.dice}</div>)}
                    </div>
                  )}

                  {/* Azul, aparte del rojo y el ámbar: "no sé" no es una alarma
                      de peligro, es una de dato faltante, y confundirlas enseña
                      a ignorar las dos. Misma regla que las ventanas de reentrada. */}
                  {plan.sinDato.length > 0 && (
                    <div className="card" style={{ borderLeft: "3px solid var(--accent)", padding: 12 }}>
                      <div className="card-title">De esto no hay dato</div>
                      {plan.sinDato.map((a, i) => <div key={i} className="text-xs text-muted" style={{ padding: "3px 0" }}>{a.dice}</div>)}
                    </div>
                  )}

                  <div className="card" style={{ padding: 12 }}>
                    <div className="card-title">Cuándo se puede aplicar</div>
                    {plan.ventanas.length === 0
                      ? <div className="text-xs text-muted">No hay ninguna ventana buena en los próximos días.</div>
                      : plan.ventanas.map((v, i) => <div key={i} className="text-sm" style={{ padding: "4px 0", borderBottom: "1px solid var(--border)" }}>{v.dice}</div>)}
                  </div>
                </>
              ) : (
                <div className="card" style={{ padding: 12 }}>
                  <div className="text-sm">{plan?.dice || pron.dice}</div>
                </div>
              )}

              <button className="btn btn-outline mt-2" onClick={bajarClima}>Volver a pedir el pronóstico</button>
            </>
          )}
        </div>
      )}

      {/* ══ REPARTO ══ */}
      {tab === "reparto" && (
        <div className="section-pad">
          <div className="card ab">
            <div className="card-title">Reparte el día</div>
            <div className="text-xs text-muted mb-3">
              Dilo como lo dices: <i>«Hoy Juan y Pedro se van a la 53 a regar, el Chato que ande
              con el tractor 3 en el Naranjo, y a Ramiro mándalo a la bodega por los sacos.»</i>
            </div>
            <textarea className="inp" rows={4} value={texto} onChange={e => setTexto(e.target.value)}
                      placeholder="…o escríbelo aquí." />
            <div style={{ display: "flex", gap: 6, marginTop: 8 }}>
              <button className={`btn btn-sm ${oyendo ? "btn-danger" : "btn-outline"}`} onClick={hablar}>
                <Ic e={oyendo ? "⏳" : "🎤"} /> {oyendo ? "Ya terminé" : "Hablar"}
              </button>
              <button className="btn btn-accent btn-sm" style={{ flex: 1 }} onClick={repartir}>Ver el reparto</button>
            </div>
          </div>

          {reparto && (
            <>
              <div className="card" style={{ padding: 12 }}>
                <div className="text-sm">{reparto.dice}</div>
              </div>

              {/* ARRIBA Y EN ROJO: lo que no tiene dueño. Es lo primero que hay
                  que resolver, porque una tarea sin persona no la hace nadie. */}
              {reparto.sinAsignar.length > 0 && (
                <div className="card" style={{ borderLeft: "3px solid var(--red)", padding: 12 }}>
                  <div className="card-title" style={{ color: "var(--red)" }}>Sin dueño — nadie las va a hacer</div>
                  {reparto.sinAsignar.map(t => (
                    <div key={t.id} style={{ padding: "6px 0", borderBottom: "1px solid var(--border)" }}>
                      <div className="text-sm">{t.dice}</div>
                      <div className="text-xs" style={{ color: "var(--gold)" }}>Falta: {t.falta.join(", ")}.</div>
                    </div>
                  ))}
                  <div className="text-xs text-muted mt-2">
                    Corrige el texto de arriba diciendo quién y vuelve a darle "ver el reparto".
                  </div>
                </div>
              )}

              {choques?.hay && (
                <div className="card" style={{ borderLeft: "3px solid var(--gold)", padding: 12 }}>
                  <div className="card-title" style={{ color: "var(--gold)" }}>Se encima</div>
                  {choques.choques.map((c, i) => <div key={i} className="text-sm" style={{ padding: "3px 0" }}>{c.dice}</div>)}
                </div>
              )}
              {choques?.porRevisar.length > 0 && (
                <div className="card" style={{ padding: 12 }}>
                  <div className="text-xs text-muted">
                    {choques.porRevisar.map((c, i) => <div key={i} style={{ padding: "2px 0" }}>{c.dice}</div>)}
                  </div>
                </div>
              )}

              {reparto.tareas.map(t => (
                <div key={t.id} className="card" style={{ padding: 12 }}>
                  <div className="text-sm font-bold">{t.dice}</div>
                  {t.falta.length > 0 && <div className="text-xs" style={{ color: "var(--gold)" }}>Falta: {t.falta.join(", ")}.</div>}
                  {t.ambiguos.length > 0 && (
                    <div className="text-xs" style={{ color: "var(--gold)" }}>
                      {t.ambiguos.map(a => `Dijo "${a.dijo}" y puede ser: ${a.candidatos.map(c => c.nombre).join(" o ")}.`).join(" ")}
                    </div>
                  )}
                  {(() => { const para = indicacionParaElTrabajador(t).mensajes || []; return para.length > 0 && para.every(m => yaMandada(t, m.paraId))
                    ? <div className="text-xs mt-2 plan-ya-mandada" style={{ color: "var(--safe)", fontWeight: 700 }}>✓ Ya está en el plan</div>
                    : <button className="btn btn-accent btn-sm mt-2" onClick={() => mandarTarea(t)}>Mandarla</button>; })()}
                </div>
              ))}

              {/* A quién no le tocó nada. La app PREGUNTA, no supone: a veces es
                  descanso y a veces se le olvidó a Gera. */}
              {sinNada?.sinTarea.length > 0 && (
                <div className="card" style={{ padding: 12 }}>
                  <div className="card-title">Sin nada hoy</div>
                  {sinNada.sinTarea.map(x => <div key={x.id} className="text-xs" style={{ padding: "3px 0" }}>{x.pregunta}</div>)}
                </div>
              )}

              {porPersona.length > 0 && (
                <div className="card" style={{ padding: 12 }}>
                  <div className="card-title">Cómo le queda a cada quien</div>
                  {porPersona.map(x => <div key={x.personaId} className="text-xs" style={{ padding: "4px 0", borderBottom: "1px solid var(--border)" }}>{x.dice}</div>)}
                </div>
              )}
            </>
          )}

          {/* El plan mandado, de hoy o de mañana. Se puede cambiar; lo anterior queda guardado. */}
          <div className="card plan-mandado" style={{ padding: 12 }}>
            <div className="flex-b">
              <div className="card-title" style={{ marginBottom: 0 }}>Plan mandado</div>
              <div style={{ display: "flex", gap: 4 }}>
                {[["hoy", "Hoy"], ["manana", "Mañana"]].map(([v, lb]) => <button key={v} className={`tab-pill${diaPlan === v ? " active" : ""}`} onClick={() => { setDiaPlan(v); setTocando(null); setDicePlan(""); }}>{lb}</button>)}
              </div>
            </div>
            <div className="text-xs text-muted" style={{ margin: "6px 0" }}>
              {planMandado.hay
                ? enPlural(`${planMandado.cuantas} tarea(s) para ${planMandado.personas} persona(s). Al checar su entrada, cada quien ve la suya.`)
                : `No se ha mandado nada para ${diaPlan === "hoy" ? "hoy" : "mañana"}. Para planear mañana, di «mañana» en el reparto.`}
              {planMandado.cambiadas > 0 ? enPlural(` ${planMandado.cambiadas} cambio(s) guardado(s).`) : ""}
            </div>
            <div className="text-xs text-muted" style={{ marginBottom: 6 }}>El plan no es asistencia ni trabajo hecho: no genera pagos ni costos.</div>
            {planMandado.filas.map(f => (
              <div key={f.personaId} style={{ padding: "6px 0", borderTop: "1px solid var(--border)" }}>
                <div className="text-sm font-bold">{f.nombre}</div>
                {f.tareas.map(t => (
                  <div key={t.id} className="plan-renglon" style={{ padding: "4px 0" }}>
                    <div className="text-xs">{t.dice}{t.donde ? ` · ${t.donde}` : ""}{t.hora ? ` · ${t.hora}` : ""}</div>
                    {tocando?.id === t.id ? (
                      <div style={{ marginTop: 6 }}>
                        {tocando.modo === "cambiar" && <>
                          <select className="inp" aria-label="Parcela" value={tocando.parcelaId} onChange={e => setTocando(x => ({ ...x, parcelaId: e.target.value }))} style={{ marginBottom: 6 }}>
                            <option value="">Sin parcela</option>
                            {parcelas.map(p => <option key={p.id} value={p.id}>{p.nombre}</option>)}
                          </select>
                          {tocando.parcelaId && <AvisoReentrada data={data} parcelaId={tocando.parcelaId} />}
                          <select className="inp" aria-label="Persona" value={tocando.asignadoA} onChange={e => setTocando(x => ({ ...x, asignadoA: e.target.value }))} style={{ marginBottom: 6 }}>
                            {gente.map(g => <option key={g.id} value={g.id}>{g.nombre}</option>)}
                          </select>
                          <input className="inp" type="time" aria-label="Hora" value={tocando.hora} onChange={e => setTocando(x => ({ ...x, hora: e.target.value }))} style={{ marginBottom: 6 }} />
                          <input className="inp" aria-label="Qué va a hacer ahora" placeholder="¿Qué va a hacer ahora? (si cambia la tarea)" value={tocando.resumen || ""} onChange={e => setTocando(x => ({ ...x, resumen: e.target.value }))} style={{ marginBottom: 6 }} />
                        </>}
                        <input className="inp" aria-label="Motivo del cambio" placeholder={tocando.modo === "quitar" ? "¿Por qué se quita? (obligatorio)" : "¿Por qué cambia? (opcional)"} value={tocando.motivo} onChange={e => setTocando(x => ({ ...x, motivo: e.target.value }))} style={{ marginBottom: 6 }} />
                        <div style={{ display: "flex", gap: 6 }}>
                          <button className="btn btn-outline btn-sm" style={{ flex: 1 }} onClick={() => { setTocando(null); setDicePlan(""); }}>Dejarlo como estaba</button>
                          <button className="btn btn-accent btn-sm" style={{ flex: 1 }} onClick={aplicarCambio}>{tocando.modo === "quitar" ? "Quitar del plan" : "Guardar el cambio"}</button>
                        </div>
                      </div>
                    ) : (
                      <div style={{ display: "flex", gap: 6, marginTop: 4 }}>
                        <button className="btn btn-outline btn-sm" onClick={() => { setTocando({ id: t.id, modo: "cambiar", parcelaId: t.parcelaId || "", asignadoA: f.personaId, hora: t.hora || "", motivo: "" }); setDicePlan(""); }}>Cambiar</button>
                        <button className="btn btn-outline btn-sm" onClick={() => { setTocando({ id: t.id, modo: "quitar", motivo: "" }); setDicePlan(""); }}>Quitar</button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ))}
            {dicePlan && <div className="text-xs plan-dice" style={{ color: "var(--gold)", marginTop: 6 }}>{dicePlan}</div>}
          </div>

          {/* Lo ya mandado hoy. */}
          {mandadas.length > 0 && (
            <div className="card" style={{ padding: 12 }}>
              <div className="card-title">Cómo va lo de hoy</div>
              <div className="text-sm">{seguimiento.dice}</div>
              {seguimiento.filas.map((f, i) => (
                <div key={i} className="text-xs" style={{ padding: "4px 0", borderBottom: "1px solid var(--border)" }}>{f.dice}</div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ══ INSUMOS ══ */}
      {tab === "jornada" && (
        <div className="section-pad jornada">
          <div className="tabs-row" style={{ padding: 0, marginBottom: 8 }}>
            {[["hoy", "Hoy"], ["ayer", "Ayer"]].map(([v, lb]) => <button key={v} className={`tab-pill${diaJ === v ? " active" : ""}`} onClick={() => { setDiaJ(v); setDiceJ(""); setMotivosJ({}); setPasanJ({}); }}>{lb}</button>)}
          </div>
          <div className="card" style={{ padding: 12 }}>
            <div className="card-title">La jornada del {fechaLarga(new Date(`${fechaJ}T12:00:00`))}{cierreJ.cerrada ? ` · cerrada (versión ${cierreJ.vigente.version})` : ""}</div>
            {jornada.cuenta.planeadas === 0
              ? <div className="text-sm text-muted">No hay tareas mandadas para este día. Se mandan en la pestaña Reparto.</div>
              : <div className="text-sm">De {jornada.cuenta.planeadas}{enPlural(" tarea(s) mandada(s): ", jornada.cuenta.planeadas)}<b>{jornada.cuenta.hechas}</b> {enPlural("[marcada como hecha|marcadas como hechas]", jornada.cuenta.hechas)}, <b>{jornada.cuenta.enCurso + jornada.cuenta.seTrabajo}</b> con trabajo registrado sin marcar terminada y <b>{jornada.cuenta.sinHacer}</b> sin evidencia de que se hicieran.{jornada.cuenta.cambios > 0 ? enPlural(` El plan tuvo ${jornada.cuenta.cambios} cambio(s) en el día.`) : ""}</div>}
            <div className="text-xs text-muted" style={{ marginTop: 6 }}>Esto compara lo planeado con lo registrado en el checador, en Equipos de trabajo y en los avances. No registra horas, pagos ni costos.</div>
          </div>

          {jornada.tareas.length > 0 && (
            <div className="card" style={{ padding: 12 }}>
              <div className="card-title">Lo planeado, tarea por tarea</div>
              {jornada.tareas.map(t => { const m = motivosJ[t.id] || {}, guardado = cierreJ.vigente?.tareas?.find(x => x.id === t.id); return (
                <div key={t.id} className="jornada-tarea" style={{ borderTop: "1px solid var(--border-soft)", padding: "8px 0" }}>
                  <div className="flex-b" style={{ gap: 8 }}>
                    <div className="text-sm"><b>{t.nombre}</b>{t.donde ? ` · ${t.donde}` : ""}</div>
                    <span className={`badge${t.estado === "hecha" ? " badge-green" : t.pideMotivo ? " badge-gold" : ""}`}>{ESTADOS_DE_JORNADA[t.estado].nombre}</span>
                  </div>
                  <div className="text-sm" style={{ marginTop: 2 }}>{t.dice || "(sin texto)"}</div>
                  <div className="text-xs text-muted" style={{ marginTop: 2 }}>{t.porque}</div>
                  {cierreJ.cerrada && guardado?.motivo && <div className="text-xs" style={{ marginTop: 3 }}>Al cerrar se dijo: {MOTIVOS_DE_JORNADA[guardado.motivo]}{guardado.nota ? ` — ${guardado.nota}` : ""}{cierreJ.vigente.pasan.includes(t.id) ? " · pasa a mañana" : ""}</div>}
                  {!cierreJ.cerrada && t.pideMotivo && puedeCerrarJ && (
                    <div style={{ marginTop: 6 }}>
                      <select className="inp" aria-label={`Por qué no se hizo: ${t.nombre}`} value={m.motivo || ""} onChange={e => setMotivosJ(x => ({ ...x, [t.id]: { ...x[t.id], motivo: e.target.value } }))}>
                        <option value="">¿Por qué no se hizo?</option>
                        {Object.entries(MOTIVOS_DE_JORNADA).map(([k, n]) => <option key={k} value={k}>{n}</option>)}
                      </select>
                      {m.motivo && <input className="inp" style={{ marginTop: 4 }} aria-label={`Nota: ${t.nombre}`} placeholder={m.motivo === "otro" ? "Di qué pasó" : "Nota (opcional)"} value={m.nota || ""} onChange={e => setMotivosJ(x => ({ ...x, [t.id]: { ...x[t.id], nota: e.target.value } }))} />}
                      <label className="text-xs" style={{ display: "flex", gap: 6, marginTop: 6 }}><input type="checkbox" aria-label={`Pasa a mañana: ${t.nombre}`} checked={!!pasanJ[t.id]} onChange={e => setPasanJ(x => ({ ...x, [t.id]: e.target.checked }))} />Pasa a mañana</label>
                    </div>
                  )}
                  {!cierreJ.cerrada && !t.pideMotivo && t.estado !== "hecha" && puedeCerrarJ && (
                    <label className="text-xs" style={{ display: "flex", gap: 6, marginTop: 6 }}><input type="checkbox" aria-label={`Pasa a mañana: ${t.nombre}`} checked={!!pasanJ[t.id]} onChange={e => setPasanJ(x => ({ ...x, [t.id]: e.target.checked }))} />No se terminó: pasa a mañana</label>
                  )}
                  {cierreJ.cerrada && !guardado?.motivo && cierreJ.vigente.pasan.includes(t.id) && <div className="text-xs" style={{ marginTop: 3 }}>Al cerrar se dijo: no se terminó · pasa a mañana</div>}
                </div>
              ); })}
            </div>
          )}

          {jornada.cambios.length > 0 && (
            <div className="card jornada-cambios" style={{ padding: 12 }}>
              <div className="card-title">Cambios de plan en el día ({jornada.cambios.length})</div>
              <div className="text-xs text-muted" style={{ marginBottom: 4 }}>Lo que se había mandado antes sigue guardado tal cual. Aquí se ve qué se cambió, quién, a qué hora y por qué.</div>
              {jornada.cambios.map(c => (
                <div key={c.id} className="jornada-cambio" style={{ borderTop: "1px solid var(--border-soft)", padding: "8px 0" }}>
                  <div className="flex-b" style={{ gap: 8 }}>
                    <div className="text-sm"><b>{c.nombre}</b>{c.donde ? ` · ${c.donde}` : ""}</div>
                    <span className="badge">{c.clase === "cambiada" ? "Se cambió" : "Se quitó"}</span>
                  </div>
                  <div className="text-sm" style={{ marginTop: 2, textDecoration: "line-through", opacity: .75 }}>{c.dice || "(sin texto)"}</div>
                  {c.ahora && <div className="text-sm" style={{ marginTop: 2 }}>{c.ahora}</div>}
                  <div className="text-xs text-muted" style={{ marginTop: 2 }}>{c.por ? `Lo cambió ${c.por}` : "No quedó anotado quién lo cambió"}{c.cuando ? ` · ${horaCorta(c.cuando)}` : ""} — {c.motivo ? `«${c.motivo}»` : "sin motivo anotado"}</div>
                  {c.trabajoAhi && <div className="text-xs" style={{ marginTop: 2 }}>{c.trabajoAhi.dice}</div>}
                </div>
              ))}
            </div>
          )}

          {jornada.fueraDelPlan.length > 0 && (
            <div className="card" style={{ padding: 12 }}>
              <div className="card-title">Se trabajó y no estaba en el plan</div>
              {jornada.fueraDelPlan.map((f, i) => <div key={i} className="text-sm" style={{ padding: "4px 0" }}><b>{f.nombre}</b> — {f.dice}{f.sinTarea ? " (no tenía tarea mandada)" : ""}</div>)}
            </div>
          )}
          {jornada.porAclarar.length > 0 && (
            <div className="card" style={{ padding: 12 }}>
              <div className="card-title" style={{ color: "var(--gold)" }}>Tiempo por aclarar</div>
              {jornada.porAclarar.map(p => <div key={p.personaId} className="text-sm" style={{ padding: "3px 0" }}><b>{p.nombre}</b> — {p.dice}</div>)}
              <div className="text-xs text-muted" style={{ marginTop: 4 }}>Se aclara en Equipos de trabajo. Mientras, no se le carga a ninguna parcela.</div>
            </div>
          )}
          <div className="card" style={{ padding: 12 }}>
            <div className="card-title">Avances reportados ({jornada.avances.length})</div>
            {jornada.avances.length === 0 && <div className="text-sm text-muted">Nadie ha reportado avances de este día. Se reportan diciéndoselo a AgroGestión en Mensajes.</div>}
            {jornada.avances.map(a => <div key={a.evento} className="text-sm" style={{ padding: "3px 0" }}>{a.cantidad} {a.unidad === "otra" ? a.unidadDicha || "unidades" : a.unidad}(s) de {a.actividad}{a.donde ? ` en ${a.donde}` : ""}{a.personas != null ? enPlural(` · ${a.personas} persona(s)`) : ""}{a.pendiente ? " · quedó pendiente" : ""}</div>)}
          </div>
          <div className="card" style={{ padding: 12 }}>
            <div className="card-title" style={{ color: jornada.cuenta.incidenciasAbiertas ? "var(--red)" : undefined }}>Incidencias del día ({jornada.incidencias.length})</div>
            {jornada.incidencias.length === 0 && <div className="text-sm text-muted">No se reportó ninguna.</div>}
            {jornada.incidencias.map(x => <div key={x.id} className="text-sm" style={{ padding: "3px 0" }}>{x.dice}{x.prioridad ? ` · ${x.prioridad}` : ""}{x.resuelta ? " · resuelta" : " · abierta"}</div>)}
          </div>

          <div className="card" style={{ padding: 12, borderColor: cierreJ.cerrada ? "var(--safe)" : "var(--border)" }}>
            <div className="card-title">Cierre de la jornada</div>
            {cierreJ.cerrada ? (
              <>
                <div className="text-sm">La cerró {cierreJ.vigente.quien} · {horaCorta(cierreJ.vigente.cuando)}{cierreJ.vigente.nota ? ` — «${cierreJ.vigente.nota}»` : ""}</div>
                {difJ.length > 0 && <div style={{ marginTop: 8 }}><div className="text-xs" style={{ color: "var(--gold)", fontWeight: 700 }}>Cambió después de cerrar (la foto no se toca):</div>{difJ.map((d, i) => <div key={i} className="text-xs" style={{ padding: "2px 0" }}>{d}</div>)}</div>}
                {porPasarJ.length > 0 && puedeCerrarJ && <button className="btn btn-accent btn-sm" style={{ marginTop: 10 }} onClick={pasarAManana}>Poner en el plan de mañana lo que quedó ({porPasarJ.length})</button>}
                {cierreJ.vigente.pasan.length > 0 && porPasarJ.length === 0 && <div className="text-xs text-muted" style={{ marginTop: 6 }}>Lo que quedó ya está en el plan del día siguiente.</div>}
                {puedeCerrarJ && (reabreJ === null
                  ? <button className="btn btn-outline btn-sm" style={{ marginTop: 10 }} onClick={() => setReabreJ("")}>Reabrir la jornada</button>
                  : <div style={{ marginTop: 10 }}><input className="inp" aria-label="Motivo para reabrir" placeholder="¿Por qué se reabre?" value={reabreJ} onChange={e => setReabreJ(e.target.value)} /><div style={{ display: "flex", gap: 6, marginTop: 6 }}><button className="btn btn-accent btn-sm" onClick={reabrirLaJornada}>Reabrir</button><button className="btn btn-outline btn-sm" onClick={() => setReabreJ(null)}>No</button></div></div>)}
              </>
            ) : puedeCerrarJ ? (
              <>
                {cierreJ.reabierta && <div className="text-xs" style={{ color: "var(--gold)", marginBottom: 6 }}>Reabierta por {cierreJ.reabierta.quien}: «{cierreJ.reabierta.motivo}». Ya tuvo {cierreJ.versiones}{enPlural(" cierre(s).", cierreJ.versiones)}</div>}
                <div className="text-xs text-muted" style={{ marginBottom: 6 }}>Cerrar deja una foto del día: qué se planeó, qué se hizo, qué no y por qué. No cambia horas ni pagos, y lo que llegue después se verá aparte.</div>
                <input className="inp" aria-label="Nota del cierre" placeholder="Nota del día (opcional)" value={notaJ} onChange={e => setNotaJ(e.target.value)} />
                <button className="btn btn-accent" style={{ marginTop: 8 }} disabled={jornada.cuenta.planeadas === 0 && jornada.fueraDelPlan.length === 0 && jornada.avances.length === 0} onClick={cerrarLaJornada}>Cerrar la jornada</button>
              </>
            ) : <div className="text-sm text-muted">La cierra un administrador o un encargado.</div>}
            {diceJ && <div className="text-xs jornada-dice" style={{ marginTop: 8, color: "var(--gold)" }}>{diceJ}</div>}
          </div>
        </div>
      )}

      {tab === "insumos" && (
        <div className="section-pad">
          <div className="card" style={{ padding: 12 }}>
            <div className="text-sm">{faltantes.dice}</div>
          </div>

          {faltantes.yaVanTarde.map(f => (
            <div key={f.insumoId || f.nombre} className="card" style={{ borderLeft: "3px solid var(--red)", padding: 12 }}>
              <div className="font-bold text-sm">{f.nombre}</div>
              <div className="text-xs" style={{ color: "var(--red)", marginTop: 4 }}>{f.dice}</div>
            </div>
          ))}
          {faltantes.seVanAAcabar.map(f => (
            <div key={f.insumoId || f.nombre} className="card" style={{ borderLeft: "3px solid var(--gold)", padding: 12 }}>
              <div className="font-bold text-sm">{f.nombre}</div>
              <div className="text-xs text-muted mt-1">{f.dice}</div>
            </div>
          ))}
          {faltantes.noSeSabe.length > 0 && (
            <div className="card" style={{ borderLeft: "3px solid var(--accent)", padding: 12 }}>
              <div className="card-title">De éstos no se sabe</div>
              <div className="text-xs text-muted mb-2">No saber no es que aguanten.</div>
              {faltantes.noSeSabe.map(f => (
                <div key={f.insumoId || f.nombre} className="text-xs" style={{ padding: "3px 0" }}>{f.dice}</div>
              ))}
            </div>
          )}
          {faltantes.aguantan.length > 0 && (
            <div className="card" style={{ padding: 12 }}>
              <div className="card-title">Éstos aguantan</div>
              {faltantes.aguantan.map(f => (
                <div key={f.insumoId || f.nombre} className="text-xs text-muted" style={{ padding: "3px 0" }}>{f.dice}</div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Dentro de una, las otras quedan a un toque, abajo: no hay que regresar para cambiar. */}
      {tab && (
        <div className="section-pad">
          <div className="eldia-otras" role="group" aria-label="También en El día">
            <span className="text-xs text-muted">También en El día:</span>
            {PESTANAS_DE_EL_DIA.filter(v => v !== tab).map(v => <button key={v} onClick={() => { setTab(v); window.scrollTo?.(0, 0); }}>{({ cortes: "Por cortes", reparto: "Reparto", jornada: "Jornada", clima: "Clima", insumos: "Insumos" })[v]}</button>)}
          </div>
        </div>
      )}
    </div>
  );
}

export default ElDia;

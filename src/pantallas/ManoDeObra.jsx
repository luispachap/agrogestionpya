// La pantalla «ManoDeObra» y lo que sólo ella usa. Salió de App.jsx TAL CUAL (etapa 3 de docs/PARTIR-APP.md): se baja hasta
// que se abre (src/perezosa.jsx). Lo que comparte con otras pantallas lo trae de ../piezas.jsx.
import { useState, useMemo } from "react";
import { aclararTiempo, CAUSAS_SIN_ASIGNAR, manoDeObra, agrupar, capturasDobles, ajusteVigente, horasDe, acumular } from "../cuadrillas.js";
import { dondeSeTrabajo, llaveDeLugar, nombreDeLugar, LO_QUE_PAGO_SIN_TRABAJARSE } from "../loTrabajado.js";
import { costoDeCuadrillas, pagosDe, CRITERIOS_FLETE } from "../eventuales.js";
import { estadoDelAlmacen, costoDeConsumos } from "../movimientos.js";
import { costoDeVehiculos, indirectoPorParcela } from "../vehiculos.js";
import { cortesVigentes, instanteDeCorte as instanteDeCortePara } from "../cortes.js";
import { tiempoEsperando } from "../espera.js";
import { fmt, fmtN, sumarDinero, fechaLocal, diaConNombre, fechaCorta, fechaDicha, mesEnPalabras, enPlural } from "../calculos";
import { personasDeRayaLigadas, llaveDeNombre } from "../costoRaya.js";
import { today, nombreEjecutorAct, quienesChecan, horaCorta, quienDe, ReglasDelRancho, YMas } from "../piezas.jsx";
import { enUso } from "../facilidad.js";

// Quién trabajó, dónde, cuánto tiempo, haciendo qué y cuánto costó. Todo sale
// de las marcas del checador y de las asignaciones: aquí no se captura nada.
function ManoDeObra({ data, add, session, onClose }) {
  const hoy = today();
  const lunes = (() => { const d = new Date(hoy + "T12:00:00"); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return fechaLocal(d); })();
  const [rango, setRango] = useState({ desde: hoy, hasta: hoy, cual: "hoy" });
  const [vista, setVista] = useState("parcela");
  const [abierto, setAbierto] = useState(null), [todos, setTodos] = useState(null);
  const [rastro, setRastro] = useState(null);         // una parte
  const [aclara, setAclara] = useState(null);         // { causa, parcelaId, actividad, nota }
  const [diceAclara, setDiceAclara] = useState("");
  const puedeAclarar = ["admin", "encargado"].includes(session.role);
  const guardarAclaracion = () => {
    const res = aclararTiempo({ trabajadorId: rastro.trabajadorId, fecha: rastro.fecha, desde: rastro.desde, hasta: rastro.hasta, ...aclara, quien: quienDe(session), cuando: new Date().toISOString() });
    if (!res.ok) { setDiceAclara(res.dice); return; }
    add("eventos", res.evento); setAclara(null); setRastro(null); setDiceAclara("");
  };
  const r = useMemo(() => manoDeObra(data.eventos, quienesChecan(data), { desde: rango.desde, hasta: rango.hasta, hoy, ahora: new Date().toISOString() }), [data.eventos, data.trabajadores, data.encargados, rango.desde, rango.hasta, hoy]);
  const dobles = capturasDobles(data.actividades, r.partes);
  // La mano de obra que se TECLEÓ como actividad (de quien no checa, o de antes del checador). Ya cuenta en los reportes
  // (`actividadesContables`); aquí no se veía y la pantalla decía $0 aunque hubiera trabajo registrado. Lo que el checador ya
  // cubre ese día no viene aquí: `unaSolaManoDeObra` le quitó su mano de obra (una sola fuente por día).
  const tecleadas = useMemo(() => (data.actividadesContables || []).filter(a => !a._deEventos && a.fecha >= rango.desde && a.fecha <= rango.hasta && Number(a.costoMO) > 0), [data.actividadesContables, rango.desde, rango.hasta]);
  // LO DE LA RAYA (23 dic): también venía en esa suma, con el nombre de «capturado como actividad», y abajo —por parcela y por
  // persona— la pantalla decía que en esas fechas no había nada. Todo lo que suma arriba se reparte abajo.
  const deRaya = tecleadas.filter(a => a._deRaya), aMano = tecleadas.filter(a => !a._deRaya), totalRaya = sumarDinero(deRaya.map(a => Number(a.costoMO) || 0)), totalAMano = sumarDinero(aMano.map(a => Number(a.costoMO) || 0));
  const partesTec = useMemo(() => {
    const ligadas = personasDeRayaLigadas(data.eventos || []);
    return tecleadas.map(a => { const nombreDe = a.trabajadorNombre || a.registradoPor?.nombre || nombreEjecutorAct(data, a.registradoPor);
      return { trabajadorId: (a._deRaya ? ligadas.get(llaveDeNombre(nombreDe))?.trabajadorId : a.trabajadorId || a.registradoPor?.id) || `n|${nombreDe}`, persona: nombreDe, fecha: a.fecha, parcelaId: llaveDeLugar(a), actividad: a.tipo || "Actividad", monto: Number(a.costoMO) || 0, minutos: 0, modalidad: a._deRaya ? "raya" : "tecleada", deActividad: a, evs: [] }; });
  }, [tecleadas, data.eventos, data.trabajadores]);
  const tec = useMemo(() => dondeSeTrabajo(tecleadas), [tecleadas]), totalTecleado = tec.total, aBodega = sumarDinero(r.totalABodega, tec.bodega);
  // Las cuadrillas eventuales entran al mismo reporte: lo que cobró cada persona y el flete externo repartido.
  const cq = useMemo(() => costoDeCuadrillas(data.eventos, { desde: rango.desde, hasta: rango.hasta, criterioFlete: ajusteVigente(data.eventos, "criterio_flete").valor }), [data.eventos, rango.desde, rango.hasta]);
  const partesCq = cq.partes.map(p => ({ ...p, trabajadorId: `cq|${p.cuadrillaId}|${p.persona || "~flete"}`, minutos: null, deCuadrilla: true }));
  // Para agrupar: el tiempo de un operador va con su vehículo, no en "fuera de parcelas".
  const todas = [...r.partes.map(p => (p.vehiculoId && !p.parcelaId ? { ...p, parcelaId: `v:${p.vehiculoId}` } : p.bodega && !p.parcelaId ? { ...p, parcelaId: `b:${p.bodega}` } : p)), ...partesCq, ...partesTec];
  const consumosAlm = useMemo(() => costoDeConsumos(data.almacen || estadoDelAlmacen(data.eventos), { desde: rango.desde, hasta: rango.hasta }), [data.almacen, data.eventos, rango.desde, rango.hasta]);
  const vehiculos = useMemo(() => costoDeVehiculos({ vehiculos: data.maquinaria || [], partes: r.partes, consumos: consumosAlm.consumos, egresos: data.gastosDeMaquinas || data.egresos || [], viajes: cq.propios, desde: rango.desde, hasta: rango.hasta }), [data.maquinaria, data.gastosDeMaquinas, data.egresos, r.partes, consumosAlm, cq.propios, rango.desde, rango.hasta]);
  const noContado = data.noContado || { cuadrillas: [], totalCuadrillas: 0, planta: 0, totalPlanta: 0 };
  // La otra vista del mismo dinero: a qué parcelas benefició cada vehículo.
  // El reparto se hace MES POR MES (lo de cada mes entre los usos de ese mes) y es el mismo que ven los reportes de costo.
  const repartos = useMemo(() => (data.repartosVehiculos || []).filter(v => v.mes >= rango.desde.slice(0, 7) && v.mes <= rango.hasta.slice(0, 7)), [data.repartosVehiculos, rango.desde, rango.hasta]);
  const indirecto = useMemo(() => indirectoPorParcela(repartos), [repartos]);
  const [verReparto, setVerReparto] = useState(null);
  const nombre = (id) => {
    if (String(id).startsWith("cq|")) { const p = partesCq.find(x => x.trabajadorId === id); return p ? (p.persona ? `${p.persona} · ${p.cuadrilla}` : `Flete externo · ${p.cuadrilla}`) : "Cuadrilla"; }
    if (String(id).startsWith("n|")) return String(id).slice(2) || "Sin nombre";
    return [...(data.trabajadores || []), ...(data.encargados || [])].find(t => t.id === id)?.nombre || partesTec.find(p => p.trabajadorId === id)?.persona || "Sin ficha en este aparato";
  };
  const parcela = (id) => (!id ? "Fuera de parcelas" : nombreDeLugar(id) ? nombreDeLugar(id) : String(id).startsWith("v:") ? `${(data.maquinaria || []).find(m => m.id === String(id).slice(2))?.nombre || "Vehículo"} (operador)` : (data.parcelas || []).find(p => p.id === id)?.nombre || "Parcela que no está en este aparato");
  const grupos = vista === "parcela" ? agrupar(todas, ["parcelaId"]) : agrupar(todas, ["trabajadorId"]);
  const adicionales = acumular(r.horasAdicionales, "trabajadorId");
  const etiquetas = (g) => <>{g.provisional && <span className="jor-etq">sigue adentro</span>}{g.estimado && <span className="jor-etq">sueldo estimado</span>}</>;
  const modalidad = { dia: "pago por día", hora: "pago por hora", destajo: "destajo", flete: "flete externo", precio: "precio por el trabajo", raya: "de la raya", tecleada: "capturado a mano" };
  const decir = (id) => {
    const e = (data.eventos || []).find(x => x.id === id);
    if (!e) return { titulo: "Un evento que este aparato todavía no ha bajado", linea: id };
    const base = `${fechaLocal(new Date(e.cuando))} · ${horaCorta(e.cuando)}`;
    const quienFue = `Lo registró ${e.quien?.nombre || "—"}${e.relacion === "corrige" ? " (corrección)" : ""}`;
    if (e.tipo === "marca") return { titulo: `${base} · ${e.datos.sentido}`, linea: `${e.datos.via === "qr" ? "Con credencial" : e.datos.via === "pin" ? "Con PIN" : e.datos.via === "remoto" ? `Directo a ${e.datos.lugar?.nombre || "campo"}` : `A mano: "${e.datos.motivo || ""}"`} · ${quienFue}` };
    if (e.tipo === "asignacion") return { titulo: `${base} · asignado a ${e.datos.bodega ? parcela(`b:${e.datos.bodega}`) : e.datos.vehiculoId ? (e.datos.vehiculo || "un vehículo") : parcela(e.datos.parcelaId)}`, linea: `${e.datos.actividad}${e.datos.cuadrilla ? ` · ${e.datos.cuadrilla}` : ""} · junto con ${e.datos.trabajadorIds.length - 1} más · ${quienFue}` };
    if (e.tipo === "destajo") return { titulo: `${base} · destajo`, linea: `${e.datos.produccion ? "Con lo que hizo cada quien" : `${fmtN(e.datos.cantidad)} ${e.datos.unidad} entre ${e.datos.trabajadorIds.length}${e.datos.parejo ? ", repartido parejo" : ""}`} · a ${fmt(e.datos.tarifa)} por ${e.datos.unidad} · ${quienFue}` };
    if (e.tipo === "cuadrilla_dia") return { titulo: `${fechaDicha(e.fecha)} · ${e.datos.cuadrilla} en ${parcela(e.datos.parcelaId)}`, linea: enPlural(`${e.datos.actividad} · ${e.datos.modalidad === "precio" ? e.datos.precio.personas : pagosDe(e).length} persona(s) · ${e.datos.modalidad === "dia" ? "pago por día" : e.datos.modalidad === "precio" ? `precio por el trabajo: ${fmt(e.datos.precio.monto)}` : `destajo a ${fmt(e.datos.destajo.tarifa)} por ${e.datos.destajo.unidad}${e.datos.destajo.parejo ? `, repartido parejo (lo autorizó ${e.datos.destajo.autorizoParejo})` : ""}`}${e.datos.responsable ? ` · responsable: ${e.datos.responsable}` : ""} · ${quienFue}`) };
    if (e.tipo === "traslado_cuadrilla") return { titulo: `${fechaDicha(e.fecha)} · transporte de ${e.datos.cuadrilla}`, linea: `${e.datos.tipo === "flete" ? `Flete externo de ${fmt(e.datos.monto)}` : e.datos.tipo === "propio" ? `Vehículo propio: ${e.datos.vehiculo}` : "Sin transporte"} · ${quienFue}` };
    if (e.tipo === "aclaracion") return { titulo: `Aclarado: ${CAUSAS_SIN_ASIGNAR[e.datos.causa] || e.datos.causa}`, linea: `${e.datos.nota ? `"${e.datos.nota}" · ` : ""}${quienFue}` };
    return { titulo: `${base} · ${e.tipo}`, linea: quienFue };
  };
  const linea = (p, i) => (
    <button key={i} className="jor-fila" onClick={() => setRastro(p)}>
      <span className="mn-tx" style={{ flex: 1 }}>
        <span className="mn-n">{vista === "parcela" ? nombre(p.trabajadorId) : parcela(p.parcelaId)}</span>
        <span className="mn-s">{p.fecha !== rango.desde || rango.desde !== rango.hasta ? `${fechaDicha(p.fecha)} · ` : ""}{p.actividad || (p.sinHoras ? "no checó salida" : p.causa ? CAUSAS_SIN_ASIGNAR[p.causa] : "sin asignar, por aclarar")} · {p.modalidad === "flete" ? "transporte" : p.modalidad === "destajo" ? `${fmtN(p.unidades)} ${p.unidad}` : p.deActividad ? "" : p.deCuadrilla ? "su día" : horasDe(p.minutos)}{p.deActividad ? "" : " · "}{modalidad[p.modalidad]}</span>
      </span>
      <b>{fmt(p.monto)}</b><span className="mn-fl">›</span>
    </button>
  );

  return (
    <div>
      <div className="top-bar"><button className="btn-ghost" onClick={onClose}>‹</button><h2>Mano de obra</h2></div>
      <div className="section-pad">
        <div className="tabs-pill" style={{ padding: "0 0 10px" }}>
          <button className={`tab-pill${rango.cual === "hoy" ? " active" : ""}`} onClick={() => setRango({ desde: hoy, hasta: hoy, cual: "hoy" })}>Hoy</button>
          <button className={`tab-pill${rango.cual === "semana" ? " active" : ""}`} onClick={() => setRango({ desde: lunes, hasta: hoy, cual: "semana" })}>Esta semana</button>
          <button className={`tab-pill${rango.cual === "fechas" ? " active" : ""}`} onClick={() => setRango(x => ({ ...x, cual: "fechas" }))}>Otras fechas</button>
        </div>
        {rango.cual === "fechas" && (
          <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
            <input type="date" className="inp" aria-label="Desde" value={rango.desde} max={rango.hasta} onChange={e => setRango(x => ({ ...x, desde: e.target.value || x.desde }))} />
            <input type="date" className="inp" aria-label="Hasta" value={rango.hasta} max={hoy} onChange={e => setRango(x => ({ ...x, hasta: e.target.value || x.hasta }))} />
          </div>
        )}
        <div className="card">
          <div className="stat-label">Lo que se ganó el personal por su trabajo</div>
          <div className="stat-val" style={{ fontSize: 30 }}>{fmt(sumarDinero(r.total, cq.totalPagos, totalTecleado))}</div>
          {(cq.total > 0 || totalTecleado > 0) && <div className="text-xs text-muted">Con el checador {fmt(r.total)}{cq.total > 0 ? ` · cuadrillas ${fmt(cq.totalPagos)}` : ""}{totalRaya > 0 ? ` · de la raya ${fmt(totalRaya)}` : ""}{totalAMano > 0 ? ` · capturado como actividad ${fmt(totalAMano)}` : ""}{cq.totalFlete > 0 ? ` · más ${fmt(cq.totalFlete)} de flete externo` : ""}</div>}
          <div className="mo-dos">
            <div><div className="stat-label">Cargado a parcelas</div><b>{fmt(sumarDinero(r.totalAParcelas, cq.total, tec.parcelas))}</b>{(r.minutosAParcelas > 0 || !totalRaya) && <div className="text-xs text-muted">{horasDe(r.minutosAParcelas)} de planta</div>}</div>
            <div><div className="stat-label">Fuera de parcelas</div><b>{fmt(sumarDinero(r.totalSinAsignar, tec.resto))}</b>{(r.minutosSinAsignar > 0 || !totalRaya) && <div className="text-xs text-muted">{horasDe(r.minutosSinAsignar)}</div>}</div>
          </div>
          {r.totalSinAsignar > 0 && (
            // Es el desglose de «Fuera de parcelas», no otros renglones: revuelto con los de abajo, las partes sumaban de más (25 dic).
            <div style={{ margin: "10px 0 0 12px" }} aria-label="De lo que está fuera de parcelas">
              <div className="text-xs text-muted" style={{ paddingBottom: 6 }}>De lo que está fuera de parcelas:</div>
              {tec.resto > 0 && <div className="mo-act"><span>Sin decir en qué parcela</span><b>{fmt(tec.resto)}</b></div>}
              {r.porAclarar.monto > 0 && <div className="mo-act" style={{ color: "var(--gold)" }}><span>Sin asignar, por aclarar</span><span>{horasDe(r.porAclarar.minutos)}</span><b>{fmt(r.porAclarar.monto)}</b></div>}
              {r.porCausa.map(c => <div key={c.causa} className="mo-act"><span>{CAUSAS_SIN_ASIGNAR[c.causa]}</span><span className="text-muted">{horasDe(c.minutos)}</span><b>{fmt(c.monto)}</b></div>)}
            </div>
          )}
          {aBodega > 0 && <div className="mo-act" style={{ marginTop: 10 }}><span>En la bodega (no es de una parcela)</span><b>{fmt(aBodega)}</b></div>}
          {tec.general.map(g => <div key={g.que} className="mo-act" style={{ marginTop: 10 }}><span>{g.nombre}</span><b>{fmt(g.monto)}</b></div>)}
          {tec.ausencias > 0 && <div className="mo-act" style={{ marginTop: 10 }}><span>{LO_QUE_PAGO_SIN_TRABAJARSE}</span><b>{fmt(tec.ausencias)}</b></div>}
          {r.totalAVehiculos > 0 && <div className="mo-act" style={{ marginTop: 10 }}><span>Operando vehículos</span><span className="text-muted">{horasDe(r.porVehiculo.reduce((n, v) => n + v.minutos, 0))}</span><b>{fmt(r.totalAVehiculos)}</b></div>}
          <div className="text-xs text-muted" style={{ marginTop: 8 }}>Las partes suman exacto{cq.totalFlete > 0 ? "; lo cargado a parcelas trae además el flete externo" : ""}. {tec.ausencias > 0 ? "De lo registrado en la app es sólo lo trabajado; la raya trae además lo que pagó sin trabajarse, en su renglón." : "Es sólo lo trabajado: las vacaciones, los festivos y los permisos que se pagan están en Pagos al personal."} Tiempo sin asignar no quiere decir tiempo perdido: quiere decir que falta aclararlo. No se reparte entre las parcelas para que cuadre.</div>
        </div>

        {aMano.length > 0 && (
          <div className="card">
            <div className="card-title">Capturado como actividad</div>
            {aMano.slice().sort((x, y) => (y.fecha || "").localeCompare(x.fecha || "")).slice(0, 40).map(a => (
              <div key={a.id} className="mo-act"><span>{a.tipo || "Actividad"} · {parcela(a.parcelaId)}<div className="text-xs text-muted">{fechaDicha(a.fecha)} · {a.trabajadorNombre || a.registradoPor?.nombre || nombreEjecutorAct(data, a.registradoPor)}{a.cuadrilla_personas ? ` · ${a.cuadrilla_personas} personas` : ""}</div></span><span /><b>{fmt(a.costoMO)}</b></div>
            ))}
            {aMano.length > 40 && <div className="text-xs text-muted">Y {aMano.length - 40} más en el periodo (suman en el total de arriba).</div>}
            <div className="text-xs text-muted" style={{ marginTop: 8 }}>Es lo que se tecleó en una actividad. Si ese mismo día la persona checó, cuenta lo del checador y esto no se suma (una sola fuente por día).</div>
          </div>
        )}
        {(r.partes.length > 0 || !totalRaya) && <div className="card">
          <div className="card-title">El tiempo de los trabajadores de planta</div>
          <div className="mo-act"><span>Trabajado en actividades</span><span /><b>{horasDe(r.tiempo.trabajado)}</b></div>
          <div className="mo-act" style={{ color: r.tiempo.porAclarar ? "var(--gold)" : undefined }}><span>Por aclarar</span><span /><b>{horasDe(r.tiempo.porAclarar)}</b></div>
          <div className="mo-act"><span>Espera, traslado, mantenimiento y descansos</span><span /><b>{horasDe(r.tiempo.otros)}</b></div>
          <div className="mo-act"><span>Inactividad confirmada</span><span /><b>{horasDe(r.tiempo.improductivo)}</b></div>
          <div className="text-xs text-muted" style={{ marginTop: 8 }}>Son cuatro cuentas distintas. Lo que está por aclarar no es tiempo perdido: sólo cuenta como improductivo lo que alguien confirmó.{totalRaya > 0 ? " La raya trae días, no horas: aquí sólo sale lo que se registró en la app." : ""}</div>
        </div>}
        {(() => {
          // EL TIEMPO ESPERANDO TAREA (Luis, 23 nov): cuánto se podría ahorrar con un plan hecho de víspera. Sólo informa.
          const huecos = (f) => { const cortesDia = cortesVigentes(data.eventos, f); return cortesDia.slice(1).map((c, j) => ({ desde: instanteDeCortePara(f, cortesDia[j].hasta), hasta: instanteDeCortePara(f, c.desde) })).filter(h => h.desde < h.hasta); };
          const e = tiempoEsperando(r, { huecos }); const veces = (n) => `${n} ${n === 1 ? "vez" : "veces"}`;
          if (!e.renglones.length) return null;
          return (
            <div className="card" aria-label="Tiempo esperando tarea">
              <div className="card-title">Tiempo esperando tarea</div>
              <div className="mo-act"><span>Al llegar, antes de su primera tarea</span><span className="text-muted">{veces(e.porMomento.al_llegar.veces)}</span><b>{horasDe(e.porMomento.al_llegar.minutos)}</b></div>
              <div className="mo-act"><span>Entre una tarea y la siguiente</span><span className="text-muted">{veces(e.porMomento.entre_tareas.veces)}</span><b>{horasDe(e.porMomento.entre_tareas.minutos)}</b></div>
              <div className="mo-act" style={{ fontWeight: 700 }}><span>Lo que un plan hecho de víspera podría ahorrar</span><span>{horasDe(e.esperando.minutos)}</span><b>{fmt(e.esperando.monto)}</b></div>
              <div className="text-xs text-muted" style={{ marginTop: 4 }}>{e.esperando.confirmado.minutos ? `${horasDe(e.esperando.confirmado.minutos)} aclarado como espera; ` : ""}{horasDe(e.esperando.sinAclarar.minutos)} sin aclarar (puede ser trabajo que no se anotó).</div>
              {e.porPersona.slice(0, 8).map(x => <div key={x.trabajadorId} className="mo-act"><span>{nombre(x.trabajadorId)}</span><span className="text-muted">{veces(x.veces)}</span><b>{horasDe(x.minutos)}</b></div>)}<YMas n={e.porPersona.length} de={8} />
              <div className="text-xs text-muted" style={{ marginTop: 8 }}>Aparte, y sin contar como espera: {horasDe(e.porMomento.al_final.minutos)} después de su última tarea y antes de salir, {horasDe(e.porMomento.comida.minutos)} en la comida entre cortes, y {horasDe(e.conOtraCausa.minutos)} con otra causa (descanso, traslado, mantenimiento). {e.dice} No cambia pagos ni costos.</div>
            </div>
          );
        })()}
        {adicionales.length > 0 && (
          <div className="card">
            <div className="card-title">Horas adicionales registradas</div>
            {adicionales.sort((a, b) => b.minutos - a.minutos).map(h => <div key={h.trabajadorId} className="mo-act"><span>{nombre(h.trabajadorId)}</span><span className="text-muted">{h.dias} {h.dias === 1 ? "día" : "días"}</span><b>{horasDe(h.minutos)}</b></div>)}
            <div className="text-xs text-muted" style={{ marginTop: 8 }}>Es el tiempo por encima de las {ajusteVigente(data.eventos, "horas_jornada").valor} horas del horario habitual, sacado de las marcas. Registrarlas no cambia el pago: se reconocen, si se van a pagar, en Pagos al personal → Más → Horas adicionales.</div>
          </div>
        )}
        {(cq.pendientes.length > 0 || cq.propios.length > 0) && (
          <div className="card">
            <div className="card-title">Transporte de cuadrillas</div>
            {cq.pendientes.map((x, i) => <div key={"p" + i} className="jor-marca" style={{ color: "var(--gold)" }}><b>{x.cuadrilla}</b> · {fechaDicha(x.fecha)} · {fmt(x.monto)}<div className="text-xs text-muted">{x.dice}</div></div>)}
            {cq.propios.map((x, i) => <div key={"v" + i} className="jor-marca"><b>{x.cuadrilla}</b> · {fechaDicha(x.fecha)} · {x.vehiculo || "vehículo propio"}{x.personas ? ` · ${x.personas} personas` : ""}<div className="text-xs text-muted">No lleva importe aquí: su costo sale del combustible, mantenimiento y operador de ese vehículo.</div></div>)}
          </div>
        )}
        {vehiculos.length > 0 && (
          <div className="card">
            <div className="card-title">Lo que costaron los vehículos</div>
            {vehiculos.map(v => (
              <div key={v.vehiculoId} style={{ marginBottom: 12 }}>
                <div className="flex-b"><b>{v.nombre}</b><b>{fmt(v.total)}</b></div>
                <div className="mo-act"><span>Operador</span><span className="text-muted">{v.minutos ? horasDe(v.minutos) : ""}</span><b>{fmt(v.operador)}</b></div>
                <div className="mo-act"><span>Combustible y materiales del almacén</span><span /><b>{fmt(v.almacen)}</b></div>
                <div className="mo-act"><span>Taller y otros gastos pagados</span><span /><b>{fmt(v.gastos)}</b></div>
                {v.viajes.length > 0 && <div className="text-xs text-muted">{v.viajes.length}{enPlural(" viaje(s) con cuadrilla", v.viajes.length)}{v.viajesSinOperador > 0 ? ` · en ${v.viajesSinOperador} no hay operador asignado ese día: el tiempo de quien manejó no está en esta cuenta` : ""}</div>}
                {v.sinCosto > 0 && <div className="text-xs" style={{ color: "var(--gold)" }}>{v.sinCosto}{enPlural(" consumo(s) de un artículo sin costo capturado: no suma(n) aquí.", v.sinCosto)}</div>}
              </div>
            ))}
            <div className="text-xs text-muted">El operador sale de lo que ya gana (no es otro pago).</div>
          </div>
        )}
        {repartos.length > 0 && (
          <div className="card">
            <div className="card-title">A qué benefició cada vehículo</div>
            <div className="text-xs text-muted" style={{ marginBottom: 10 }}>Es el mismo dinero del historial del vehículo, visto desde las parcelas: no es un gasto más. Se reparte por mes completo (lo de cada mes entre los usos de ese mes), así que aquí sale todo el mes aunque arriba estés viendo un día.</div>
            {repartos.map(v => (
              <div key={`${v.vehiculoId}-${v.mes}`} style={{ marginBottom: 12 }}>
                <div className="flex-b"><b>{v.nombre} · {mesEnPalabras(v.mes)}</b><b>{fmt(v.costoReal)}</b></div>
                {v.depreciacion > 0 && <div className="mo-act"><span>Incluye depreciación del periodo (calculada, no pagada)</span><span /><b>{fmt(v.depreciacion)}</b></div>}
                {v.modo === "cuota" ? <div className="text-sm" style={{ marginTop: 4 }}>{v.dice}</div> : <>
                  <div className="mo-act"><span>Repartido a parcelas</span><span /><b>{fmt(v.repartido)}</b></div>
                  {v.noProduccion > 0 && <div className="mo-act"><span>Usos que no fueron para una parcela</span><span /><b>{fmt(v.noProduccion)}</b></div>}
                  {v.pendiente > 0 && <div className="mo-act"><span style={{ color: "var(--gold)" }}>Pendiente de repartir</span><span /><b>{fmt(v.pendiente)}</b></div>}
                  {v.pendientes.map((x, k) => <div key={k} className="text-xs" style={{ color: "var(--gold)" }}>{fmt(x.monto)}: {x.porque}</div>)}
                  {!v.cuadra && <div className="text-xs" style={{ color: "var(--red)" }}>Lo repartido no suma el costo del vehículo: hay que revisarlo.</div>}
                </>}
              </div>
            ))}
            {indirecto.length > 0 && <div className="form-label" style={{ margin: "6px 0" }}>Lo que le tocó a cada parcela (costo indirecto)</div>}
            {indirecto.map(x => (
              <div key={x.parcelaId}>
                <button className="mo-act" style={{ width: "100%", background: "none", border: 0, color: "inherit", textAlign: "left", padding: "6px 0" }} onClick={() => setVerReparto(verReparto === x.parcelaId ? null : x.parcelaId)}><span>{parcela(x.parcelaId)}</span><span className="text-muted">{verReparto === x.parcelaId ? "−" : "+"}</span><b>{fmt(x.monto)}</b></button>
                {verReparto === x.parcelaId && x.renglones.map((r, k) => <div key={k} className="text-xs text-muted" style={{ marginBottom: 4 }}>{fmt(r.monto)} · {r.vehiculo} · {r.origen === "operador" ? "operador" : "combustible, taller y depreciación"} · {r.base}</div>)}
              </div>
            ))}
            <div className="text-xs text-muted" style={{ marginTop: 8 }}>El costo directo de cada parcela no cambia: esto va encima, y es lo que los reportes de costo enseñan como costo completo.</div>
          </div>
        )}
        {(noContado.totalCuadrillas > 0 || noContado.totalPlanta > 0) && (
          <div className="card">
            <div className="card-title">Capturas anteriores que ya no cuentan</div>
            {noContado.totalCuadrillas > 0 && <div className="mo-act"><span>Cuadrillas capturadas también por la pantalla anterior</span><span className="text-muted">{noContado.cuadrillas.length}</span><b>{fmt(noContado.totalCuadrillas)}</b></div>}
            {noContado.totalPlanta > 0 && <div className="mo-act"><span>Actividades tecleadas de quien ya checó ese día</span><span className="text-muted">{noContado.planta}</span><b>{fmt(noContado.totalPlanta)}</b></div>}
            <div className="text-xs text-muted" style={{ marginTop: 8 }}>Ese dinero estaba capturado dos veces. Cuenta una sola: la que sale del checador y de Cuadrillas. La captura anterior sigue ahí, sin borrar, pero su mano de obra no entra a los costos. En todo el historial, no sólo en estas fechas.</div>
          </div>
        )}
        {(r.avisos.length > 0 || dobles.length > 0) && (
          <div className="card">
            <div className="card-title" style={{ color: "var(--gold)" }}>Por revisar ({r.avisos.length + dobles.length})</div>
            {/* Lo mismo de varias personas el mismo día se dice una vez, con sus nombres. */}
            {[...r.avisos.reduce((m, a) => { const k = `${a.fecha}|${a.dice}`; if (!m.has(k)) m.set(k, { fecha: a.fecha, dice: a.dice, ids: [] }); m.get(k).ids.push(a.trabajadorId); return m; }, new Map()).values()].map((g, i) => <div key={i} className="jor-marca"><b>{diaConNombre(g.fecha).split(" ")[0]} {fechaCorta(g.fecha)}</b> · {[...new Set(g.ids)].map(nombre).sort().join(", ")}<div className="text-xs text-muted">{g.dice}</div></div>)}
            {dobles.map((d, i) => <div key={"d" + i} className="jor-marca"><b>{nombre(d.trabajadorId)}</b> · {fechaDicha(d.fecha)}<div className="text-xs text-muted">Ese día también tiene una actividad tecleada a mano en {parcela(d.parcelaId)}. No se cuenta dos veces: manda lo del checador. Conviene cancelar la tecleada para que no confunda.</div></div>)}
          </div>
        )}

        <div className="tabs-pill" style={{ padding: "0 0 10px" }}>
          <button className={`tab-pill${vista === "parcela" ? " active" : ""}`} onClick={() => { setVista("parcela"); setAbierto(null); }}>Por parcela</button>
          <button className={`tab-pill${vista === "persona" ? " active" : ""}`} onClick={() => { setVista("persona"); setAbierto(null); }}>Por persona</button>
        </div>
        {grupos.length === 0 && <div className="card"><div className="text-sm text-muted">{r.avisos.length > 0 ? "Hay trabajo puesto en esas fechas, pero todavía no cuenta: arriba, en «Por revisar», dice de quién y qué le falta." : "En esas fechas no hay marcas del checador, destajos, cuadrillas ni raya."} Aquí no se captura: sale de lo que se checó, de a dónde se mandó a cada quien y de lo que traen las rayas.</div></div>}
        {grupos.map(g => {
          const k = vista === "parcela" ? (g.parcelaId || "_sin") : g.trabajadorId;
          const esSuelto = vista === "parcela" && !g.parcelaId;
          return (
            <div key={k} className="card" style={esSuelto ? { borderColor: "var(--gold)" } : undefined}>
              <button className="mo-cab" onClick={() => setAbierto(abierto === k ? null : k)}>
                <span className="mn-tx" style={{ flex: 1 }}>
                  <span className="mn-n" style={{ fontSize: 16, color: esSuelto ? "var(--gold)" : undefined }}>{vista === "parcela" ? (g.parcelaId ? parcela(g.parcelaId) : "Fuera de parcelas") : nombre(g.trabajadorId)}</span>
                  <span className="mn-s">{g.minutos > 0 ? `${horasDe(g.minutos)} · ` : ""}{enPlural(`${new Set(g.partes.filter(p => vista !== "parcela" || p.modalidad !== "flete").map(p => vista === "parcela" ? p.trabajadorId : p.parcelaId)).size} ${vista === "parcela" ? "persona(s)" : "lugar(es)"}`)}{vista === "parcela" && g.partes.some(p => p.modalidad === "flete") ? " · con flete externo" : ""}</span>
                </span>
                {etiquetas(g)}<b style={{ fontSize: 17 }}>{fmt(g.monto)}</b><span className="mn-fl">{abierto === k ? "−" : "+"}</span>
              </button>
              {abierto === k && vista === "parcela" && agrupar(g.partes, ["actividad"]).map(a => (
                <div key={a.actividad || "_"} className="mo-act"><span>{a.actividad || "Sin actividad"}</span><span className="text-muted">{a.minutos > 0 ? horasDe(a.minutos) : `${a.partes.length} ${a.partes.length === 1 ? "día" : "días"}`}</span><b>{fmt(a.monto)}</b></div>
              ))}
              {abierto === k && g.partes.slice().sort((x, y) => String(y.fecha).localeCompare(String(x.fecha))).slice(0, todos === k ? undefined : 60).map(linea)}
              {abierto === k && g.partes.length > 60 && todos !== k && <button className="acc-link" onClick={() => setTodos(k)}>Ver los {fmtN(g.partes.length)} renglones</button>}
            </div>
          );
        })}
        <ReglasDelRancho data={data} add={add} session={session} claves={["horas_jornada", "horas_sabado", "horas_domingo", "criterio_flete", "criterio_traslado", "criterio_vehiculo", "maq_diferencia"]} />
      </div>

      {rastro && (
        <div className="modal-overlay" onClick={e => { if (e.target === e.currentTarget) { setRastro(null); setAclara(null); } }}>
          <div className="modal-sheet">
            <div className="flex-b" style={{ marginBottom: 6 }}><span className="card-title" style={{ marginBottom: 0 }}>De dónde sale {fmt(rastro.monto)}</span><button className="acc-link" onClick={() => { setRastro(null); setAclara(null); }}>Cerrar</button></div>
            <div className="text-sm" style={{ marginBottom: 10 }}>{nombre(rastro.trabajadorId)} · {parcela(rastro.parcelaId)} · {fechaDicha(rastro.fecha)}</div>
            {rastro.evs.map(id => { const d = decir(id); return <div key={id} className="jor-marca"><b>{d.titulo}</b><div className="text-xs text-muted">{d.linea}</div></div>; })}
            <div className="text-xs text-muted" style={{ marginTop: 10 }}>
              {rastro.deActividad ? (rastro.deActividad._deRaya ? <>De la raya: {rastro.deActividad._deRaya.documento}, hoja {rastro.deActividad._deRaya.hoja}, renglón {rastro.deActividad._deRaya.renglon}. Esa semana se le pagaron {fmt(rastro.deActividad._deRaya.pagoSemana)} en efectivo{rastro.deActividad._deRaya.dispersion ? ` y ${fmt(rastro.deActividad._deRaya.dispersion)} por transferencia${rastro.deActividad._deRaya.estimado ? " (estimado)" : ""}` : ""}, y se reparten entre los días que trae escritos.{rastro.deActividad._deRaya.porque ? ` ${rastro.deActividad._deRaya.porque}` : ""}</> : "Se capturó a mano como una actividad de ese día.") : rastro.modalidad === "precio" ? "Cuadrilla, precio por el trabajo: una cantidad acordada por todo, pagada al grupo. No se le reparte a cada persona." : rastro.vehiculoId ? "Tiempo operando el vehículo: la parte de su día que le toca a ese rato. Sale de lo que ya gana." : rastro.deCuadrilla && rastro.modalidad === "dia" ? "Cuadrilla, pago por día: lo que se acordó con esta persona por ese día." : rastro.modalidad === "dia" ? "Cobra por día: su día se reparte entre lo que hizo, según el tiempo en cada cosa." : rastro.modalidad === "hora" ? `Cobra por hora: sólo el tiempo que se sabe, sobre un día de ${ajusteVigente(data.eventos, "horas_jornada").valor} horas.` : rastro.parejo ? "Destajo: sólo se sabía el total del grupo y se repartió parejo." : rastro.modalidad === "flete" ? `Flete externo repartido: ${CRITERIOS_FLETE[rastro.criterio] || ""}.` : "Destajo: lo que hizo esta persona por el precio de cada unidad."}
              {rastro.estimado ? " El sueldo de ese día no consta en su historial: se usó el de hoy, como estimado." : ""}
              {rastro.provisional ? " Sigue adentro: el reparto puede cambiar cuando cheque su salida." : ""}
            </div>
            {puedeAclarar && !rastro.deCuadrilla && !rastro.deActividad && rastro.modalidad !== "destajo" && rastro.desde && rastro.hasta && (!rastro.parcelaId || rastro.aclarado) && !aclara && (
              <button className="acc-todo" onClick={() => { setAclara({ causa: rastro.causa || "", parcelaId: "", actividad: "", nota: "" }); setDiceAclara(""); }}>{rastro.causa ? "Cambiar la aclaración" : "Aclarar este tiempo"}</button>
            )}
            {aclara && (
              <div style={{ marginTop: 12 }}>
                <div className="form-group"><label className="form-label" htmlFor="ac-causa">¿Qué pasó en ese rato?</label>
                  <select id="ac-causa" className="inp" value={aclara.causa} onChange={e => setAclara(a => ({ ...a, causa: e.target.value }))}>
                    <option value="">Escoge…</option>
                    {Object.entries(CAUSAS_SIN_ASIGNAR).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select></div>
                {aclara.causa === "trabajo_no_registrado" && <>
                  <select className="inp" aria-label="Parcela donde trabajó" value={aclara.parcelaId} onChange={e => setAclara(a => ({ ...a, parcelaId: e.target.value }))} style={{ marginBottom: 8 }}>
                    <option value="">¿En qué parcela?</option>{enUso(data.parcelas).map(p => <option key={p.id} value={p.id}>{p.nombre}</option>)}
                  </select>
                  <input className="inp" aria-label="Qué hizo" placeholder="¿Haciendo qué?" value={aclara.actividad} onChange={e => setAclara(a => ({ ...a, actividad: e.target.value }))} style={{ marginBottom: 8 }} />
                </>}
                <input className="inp" aria-label="Nota de la aclaración" placeholder="Nota (queda escrita)" value={aclara.nota} onChange={e => setAclara(a => ({ ...a, nota: e.target.value }))} style={{ marginBottom: 8 }} />
                {diceAclara && <div className="text-sm" style={{ color: "var(--red)", marginBottom: 8 }}>{diceAclara}</div>}
                <div style={{ display: "flex", gap: 8 }}>
                  <button className="btn btn-outline" style={{ flex: 1 }} onClick={() => setAclara(null)}>No</button>
                  <button className="btn btn-accent" style={{ flex: 1 }} onClick={guardarAclaracion}>Guardar aclaración</button>
                </div>
                <div className="text-xs text-muted" style={{ marginTop: 8 }}>No cambia las marcas ni lo que ganó. Sólo "sí trabajó" manda ese tiempo y su costo a una parcela.</div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default ManoDeObra;

// EL INICIO DE CADA PERFIL, con sus tarjetas (docs/reglas/pantallas.md).
import { ajusteVigente } from "../cuadrillas.js";
import { porCerrar, avisosPara } from "../movimientos.js";
import { fmtN, fmt, sumarDinero, fechaLocal, periodoCorto, vivos, fechaDicha, estaCancelado, enPlural } from "../calculos";
import { loQueSeDebe, conQueSePaga } from "../deudas.js";
import { cifrasDelInicio, gastosComoSePagaron } from "../cuentas.js";
import { loQueFaltaCobrar } from "../dineroMovido.js";
import {
  today, quienDe, seguimientoDe, useTarjetaDelInicio, LOGO_AGROSELECTOS, MenuCtx, TePregunta, LoQueFaltaExplicar,
  ClimaDelInicio, AccesosInicio, Foto, AprobacionExternosBanner, nombreDeSiembra, reporteSiembra, ResultadoDelAnio,
  seOfrece, dineroDe, vendidoDe } from "../piezas.jsx";
import { paraEmpezar } from "../arranque.js";
import { useMemo, useState, useContext, useEffect } from "react";
import { elTrabajoDeHoy, diasDeLaRaya, hoyEnElRancho, decirDeLaGenteEnUna } from "../hoy.js";
import { diaConNombre, ordenarAvisos, sumarDias, cuantos } from "../calculos.js";
import { semanasSinPagar } from "../semanaDePago.js";
import { catalogoDeClaves } from "../claves.js";
import { lugarDeActividad } from "../acomodoRaya.js";
import { loHecho, aplicadoSinDecirConQue } from "../porPersona.js";
import { periodosDelInicio, periodoDe, PERIODO_DE_FABRICA } from "../periodos.js";
import { estaQuitada } from "../menu.js";
import { LLAVES } from "../supabase";
import { saludoHora, fechaLarga, ThemeBtn, Ic } from "../icons.jsx";
import { salidasDe } from "../salidas.js";
import { estadoDeIA } from "../dataApi";
import { alertaDeSalarioMinimo } from "../salariosMinimos.js";
import { estadoDeLaCopia } from "../copia.js";
import { FestivosDelInicio } from "./festivo.jsx";
import { aguinaldoEn, loDeEstaSemana } from "./aguinaldo.jsx";
import { archivosPorCompletar } from "../historicoLotes.js";
import { registradosPorDia } from "../pagos.js";
import { enLaTierra } from "../siembras.js";

// El aviso de lo entregado que nadie ha cerrado. Le sale al que lo trae y al
// encargado desde el primer plazo, y al administrador cuando pasa el segundo.
// (Es un aviso dentro de la app, al abrirla: no manda mensajes al teléfono.)
export function AvisoEntregas({ data, session, onNav }) {
  const quien = quienDe(session);
  const estado = data.almacen;
  if (!estado || estado.lotes.length === 0) return null;
  const hoy = today();
  const plazos = { aviso_h: Number(ajusteVigente(data.eventos, "alm_aviso_h").valor), escala_h: Number(ajusteVigente(data.eventos, "alm_escala_h").valor), aviso_largo_d: Number(ajusteVigente(data.eventos, "alm_aviso_largo_d").valor), escala_largo_d: Number(ajusteVigente(data.eventos, "alm_escala_largo_d").valor) };
  const a = avisosPara(porCerrar(estado, { hoy, ahora: new Date().toISOString(), plazos }), quien);
  const deOtros = a.lista.filter(l => l.recibe.id !== quien.id);
  if (a.mios.length === 0 && deOtros.length === 0) return null;
  const puedeAbrir = quien.rol === "admin" || quien.rol === "encargado";
  return (
    <div className="section-pad" style={{ paddingBottom: 0 }}>
      {a.mios.length > 0 && (
        <div className="card" style={{ borderColor: a.mios.some(l => l.nivel === "aviso" || l.nivel === "escalado") ? "var(--gold)" : undefined }}>
          <div className="card-title" style={{ marginBottom: 4 }}>Traes del almacén</div>
          {a.mios.map(l => <div key={l.id} className="text-sm">{fmtN(l.saldo)} {l.unidad} de {l.articulo} <span className="text-muted">· {l.dias === 0 ? "desde hoy" : enPlural(`desde hace ${l.dias} día(s)`)}{l.nivel === "aviso" || l.nivel === "escalado" ? " · hay que decirle al encargado qué pasó con esto" : ""}</span></div>)}
        </div>
      )}
      {deOtros.length > 0 && (
        <div className="card" style={{ borderColor: a.nivel === "escalado" ? "var(--red)" : "var(--gold)" }} onClick={() => puedeAbrir && onNav("entregas")}>
          <div className="text-sm"><b>{deOtros.length}{enPlural(" entrega(s) del almacén ", deOtros.length)}{a.nivel === "escalado" ? "llevan demasiado sin cerrarse" : "pasaron su plazo sin cerrarse"}.</b> {deOtros.slice(0, 3).map(l => `${l.recibe.nombre}: ${fmtN(l.saldo)} ${l.unidad} de ${l.articulo}`).join(" · ")}{deOtros.length > 3 ? "…" : ""}</div>
        </div>
      )}
    </div>
  );
}
// Aviso al abrir la app: al encargado desde el primer plazo, al administrador cuando pasa el segundo. No manda mensajes.
export function AvisoCompras({ data, session, onNav }) {
  if (!["admin", "encargado"].includes(session.role)) return null;
  const sg = seguimientoDe(data), mias = session.role === "admin" ? sg.escaladas.concat(sg.diferencias.filter(d => d.nivel !== "escala")) : sg.porAvisar;
  if (mias.length === 0) return null;
  const cuantas = (k) => mias.filter(x => x.clase === k).length;
  const partes = [cuantas("no_recibida") && `${cuantas("no_recibida")} sin recibir`, cuantas("sin_precio") && `${cuantas("sin_precio")} sin precio`, cuantas("diferencia") && `${cuantas("diferencia")} con diferencias`].filter(Boolean);
  return (<div className="section-pad" style={{ paddingBottom: 0 }}><div className="card" style={{ borderColor: sg.escaladas.length ? "var(--red)" : "var(--gold)" }} onClick={() => onNav("entregas")}>
    <div className="text-sm"><b>Compras para el almacén a medias: {partes.join(" · ")}.</b> La más vieja lleva {Math.max(...mias.map(x => x.dias))}{enPlural(" día(s). ", Math.max(...mias.map(x => x.dias)))}{mias.slice(0, 2).map(x => `${x.articulo || x.descripcion}${x.responsable ? ` (${x.responsable})` : ""}`).join(" · ")}{mias.length > 2 ? "…" : ""}</div>
  </div></div>);
}

// PARA EMPEZAR: mientras el rancho no tenga ningún día de trabajo registrado, el inicio dice por dónde se empieza
// (`paraEmpezar`, arranque.js). Lo primero es lo de hoy; desaparece solo con el primer día registrado.
function ParaEmpezar({ data, onIr }) {
  const tarjeta = useTarjetaDelInicio("empezar");   // se puede quitar del inicio (✕) y volver a poner
  const g = paraEmpezar({ parcelas: data.parcelas, siembras: data.siembras, trabajadores: data.trabajadores, encargados: data.encargados, eventos: data.eventos, actividades: data.actividades });
  if (g.empezo || !g.pasos.length) return null;
  if (tarjeta.quitada) return tarjeta.aviso;
  return (
    <div className="card" role="region" aria-label="Para empezar" style={{ borderColor: "var(--accent)" }} ref={tarjeta.ref}>
      <div className="tarjeta-cab" style={{ marginBottom: 2 }}><div className="tarjeta-cab-tx"><div className="card-title" style={{ margin: 0 }}>Para empezar</div></div>{tarjeta.boton}</div>
      <div className="text-xs text-muted" style={{ marginBottom: 6 }}>Todavía no hay ningún día de trabajo registrado. Lo primero es lo de hoy; lo demás se puede ir llenando después.</div>
      {g.pasos.map((p, i) => (
        <button key={p.id} className="empezar-paso" onClick={() => onIr(p.pagina, p.tab ? { tab: p.tab } : null)}>
          <span className="li-icon" style={{ width: 32, height: 32, borderRadius: "50%", fontSize: 14, fontWeight: 800 }}>{i + 1}</span>
          <span className="li-body"><span className="li-title" style={{ display: "block", whiteSpace: "normal" }}>{p.titulo}</span><span className="li-sub" style={{ display: "block" }}>{p.dice}</span></span>
          <span aria-hidden="true" style={{ color: "var(--muted)", fontSize: 18 }}>›</span>
        </button>
      ))}
    </div>
  );
}

// EL TRABAJO DE HOY (inicio del administrador). «Para empezar» se apaga al registrar el primer día, y después en el inicio
// no quedaba nada que dijera dónde se registra el siguiente (recorrido de la primera semana, 5 dic). Aquí: un toque a la
// tabla de hoy, y lo que esta semana se quedó sin registrar o sin entrada y salida. Sólo dice y lleva: no registra nada.
// Lo de hoy para quien lleva el rancho: sólo cuando ya hubo un primer día (antes manda «Para empezar») y hay gente.
function useTrabajoDeHoy(data) {
  const hoy = today();
  const empezo = paraEmpezar({ parcelas: data.parcelas, siembras: data.siembras, trabajadores: data.trabajadores, encargados: data.encargados, eventos: data.eventos, actividades: data.actividades }).empezo;
  const t = useMemo(() => (empezo ? elTrabajoDeHoy({ eventos: data.eventos, personas: data.trabajadores, actividades: data.actividades, asistencia: data.asistencia, hoy, ahora: new Date().toISOString(), enLaRaya: diasDeLaRaya(data.costoRaya) }) : null),
    [empezo, data.eventos, data.trabajadores, data.actividades, data.asistencia, data.costoRaya, hoy]);
  return t && t.gente > 0 ? t : null;
}
// Si la tarjeta tiene algo que pedir (hoy sin registrar, días atrasados o gente sin entrada ni salida).
const faltaAlgoDeHoy = (t) => !!t && ((!t.descanso && !t.festivo && (t.hoySinNada || t.conAlgoHoy === 0)) || t.sinMarcasHoy > 0 || t.sinSalidaHoy > 0 || t.atrasados.length > 0 || t.atrasadosDeAntes.length > 0 || t.sinMarcasAntes.length > 0 || t.sinSalidaAntes.length > 0);
// `sinPagar`: lo que se quedó sin pagar de semanas anteriores (semanasSinPagar): al empezar otra semana, nadie lo decía.
function ElTrabajoDeHoy({ t, onIr, conPagos = true, sinPagar = [] }) {
  const tarjeta = useTarjetaDelInicio("hoy");
  const hoy = today();
  if (!t) return null;
  if (tarjeta.quitada) return tarjeta.aviso;
  const abrir = (fecha) => onIr("eldia", { tab: "cortes", fecha });
  // AYER siempre a la mano (Migue, 22 dic: «para cargar lo de ayer, ¿cómo le hago?»): aunque ya tenga algo registrado.
  const ayer = t.anterior, yaSale = [...t.atrasados, ...t.atrasadosDeAntes, ...t.sinMarcasAntes.map(x => x.fecha), ...t.sinSalidaAntes.map(x => x.fecha)].includes(ayer);
  const nadaHoy = t.hoySinNada || t.conAlgoHoy === 0, libre = !nadaHoy ? "" : t.descanso ? `Hoy es ${t.descanso}: a nadie le toca trabajar.` : t.festivo ? `Hoy es festivo: ${t.festivo}.` : "", urge = nadaHoy && !libre;   // en domingo o en festivo no hay nada que reclamar
  const atrasados = t.atrasados;
  return (
    <div className="card" role="region" aria-label="El trabajo de hoy" ref={tarjeta.ref} style={urge ? { borderColor: "var(--accent)" } : undefined}>
      <div className="tarjeta-cab" style={{ marginBottom: 2 }}><div className="tarjeta-cab-tx"><div className="card-title" style={{ margin: 0 }}>El trabajo de hoy</div></div>{tarjeta.boton}</div>
      <div className="text-sm" style={{ marginBottom: 8 }}>{libre ? `${libre} Si alguien vino, se registra igual.` : nadaHoy ? "Hoy todavía no hay nada registrado." : `Hoy hay registro de ${t.conAlgoHoy} de ${t.gente} personas.`}{t.sinMarcasHoy > 0 ? ` A ${t.sinMarcasHoy === 1 ? "una" : t.sinMarcasHoy} le${t.sinMarcasHoy === 1 ? "" : "s"} falta su entrada y su salida: sin eso su día no cuenta.` : ""}{t.sinSalidaHoy > 0 ? ` A ${t.sinSalidaHoy === 1 ? "una" : t.sinSalidaHoy} le${t.sinSalidaHoy === 1 ? "" : "s"} falta su salida: sin ella, mañana su costo de hoy ya no llega a la parcela.` : ""}</div>
      <button className={`btn ${urge || t.sinMarcasHoy > 0 || t.sinSalidaHoy > 0 ? "btn-accent" : "btn-outline"}`} style={{ width: "100%" }} onClick={() => abrir(hoy)}>{nadaHoy ? "Registrar el trabajo de hoy" : "Abrir la tabla de hoy"}</button>
      {!yaSale && <button className="btn btn-outline" style={{ width: "100%", marginTop: 6 }} onClick={() => abrir(ayer)}>{ayer === sumarDias(hoy, -1) ? `Abrir la tabla de ayer (${diaConNombre(ayer)})` : `Abrir la tabla del ${diaConNombre(ayer)}`}</button>}
      {atrasados.length > 0 && <div style={{ marginTop: 10 }} role="group" aria-label="Días de esta semana sin registrar">
        <div className="text-xs text-muted" style={{ marginBottom: 6 }}>Esta semana nadie tiene nada registrado {atrasados.length === 1 ? "este día" : "estos días"}. Si se trabajó, se registra igual que hoy; si no se trabajó, en esa misma tabla se dice por qué:</div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>{atrasados.map(f => <button key={f} className="btn btn-outline btn-sm" aria-label={`Registrar el ${diaConNombre(f)}`} onClick={() => abrir(f)}>{diaConNombre(f)}</button>)}</div>
      </div>}
      {t.atrasadosDeAntes.length > 0 && <div style={{ marginTop: 10 }} role="group" aria-label="Días de la semana pasada sin registrar">
        <div className="text-xs text-muted" style={{ marginBottom: 6 }}>La semana pasada nadie tiene nada registrado {t.atrasadosDeAntes.length === 1 ? "este día" : "estos días"}. Si se trabajó, todavía se puede registrar:</div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>{t.atrasadosDeAntes.map(f => <button key={f} className="btn btn-outline btn-sm" aria-label={`Registrar el ${diaConNombre(f)} de la semana pasada`} onClick={() => abrir(f)}>{diaConNombre(f)}</button>)}</div>
      </div>}
      {sinPagar.length > 0 && <div style={{ marginTop: 10 }} role="group" aria-label="Semanas sin pagar">
        {sinPagar.map(x => <div key={x.desde} className="flex-b" style={{ gap: 8, marginTop: 4 }}><span className="text-xs">De la semana {periodoCorto(x.desde, x.hasta)} falta pagar {fmt(sumarDinero(x.falta, x.cuadrillas))}{x.cuantas > 0 ? ` a ${cuantos(x.cuantas, "persona", "personas")}` : ""}{x.cuadrillas > 0 ? (x.cuantas > 0 ? " y lo de las cuadrillas" : " a las cuadrillas") : ""}, de lo registrado. Si ya se pagó, regístralo ahí o sube la raya de Excel de esa semana.</span>
          <button className="btn btn-outline btn-sm" style={{ flex: "0 0 auto" }} aria-label={`Abrir los pagos de la semana ${periodoCorto(x.desde, x.hasta)}`} onClick={() => onIr("nomina", { semana: x.desde })}>Abrir</button></div>)}
      </div>}
      {t.sinMarcasAntes.length > 0 && <div style={{ marginTop: 10 }} role="group" aria-label="Días con gente pintada y sin entrada ni salida">
        {t.sinMarcasAntes.map(x => <div key={x.fecha} className="flex-b" style={{ gap: 8, marginTop: 4 }}><span className="text-xs">El {diaConNombre(x.fecha)}: {x.cuantos === 1 ? "1 persona pintada" : `${x.cuantos} personas pintadas`} sin entrada ni salida. Ese día todavía no {x.cuantos === 1 ? "le" : "les"} cuenta.</span>
          <button className="btn btn-outline btn-sm" style={{ flex: "0 0 auto" }} aria-label={`Abrir la tabla del ${diaConNombre(x.fecha)}`} onClick={() => abrir(x.fecha)}>Abrir</button></div>)}
      </div>}
      {t.sinSalidaAntes.length > 0 && <div style={{ marginTop: 10 }} role="group" aria-label="Días con gente a la que le falta su salida">
        {t.sinSalidaAntes.map(x => <div key={x.fecha} className="flex-b" style={{ gap: 8, marginTop: 4 }}><span className="text-xs">El {diaConNombre(x.fecha)}: a {x.cuantos === 1 ? "1 persona le" : `${x.cuantos} personas les`} falta su salida. Su día sí cuenta para el pago; sin la salida, su costo no llega a la parcela.</span>
          <button className="btn btn-outline btn-sm" style={{ flex: "0 0 auto" }} aria-label={`Abrir la tabla del ${diaConNombre(x.fecha)} para poner las salidas`} onClick={() => abrir(x.fecha)}>Abrir</button></div>)}
      </div>}
      {conPagos && <><button className="acc-link" style={{ marginTop: 10, padding: 0 }} onClick={() => onIr("nomina")}>Pagos de la semana ›</button>
      <button className="acc-link" style={{ marginTop: 10, marginLeft: 16, padding: 0 }} onClick={() => onIr("eldia", { tab: "cortes", fecha: hoy, horario: true })}>Cambiar el horario ›</button></>}
    </div>
  );
}

// LAS ÚLTIMAS ACTIVIDADES, una sola lista para todos los inicios (23 dic: el encargado leía «Sin actividades aún» con toda la raya y la
// tabla del día adentro, porque la suya sólo miraba lo tecleado a mano). Lo que costó sólo sale donde hay a dónde ir a verlo.
function UltimasActividades({ data, onVerTodo }) {
  // Lo de HOY que todavía no tiene horas ya lo dice «El trabajo de hoy», arriba: aquí, de ayer para atrás.
  const ayer = sumarDias(today(), -1), ultimas = useMemo(() => loHecho({ actividades: data.actividadesContables || data.actividades, eventos: data.eventos || [], hasta: ayer, catalogo: catalogoDeClaves(data.eventos || []) }), [data.actividadesContables, data.actividades, data.eventos, ayer]);
  return (
    <div className="card">
      <div className="flex-b mb-2"><span className="card-title" style={{ marginBottom: 0 }}>Últimas actividades</span>{onVerTodo && <button className="btn-ghost btn-sm" onClick={onVerTodo}>Ver todo ›</button>}</div>
      {ultimas.length === 0 && <div className="text-muted text-sm">Sin actividades aún</div>}
      {ultimas.map(a => {
        const p = data.parcelas.find(x => x.id === a.parcelaId);
        return (
          <div key={a.id} className="list-item">
            <div className="li-icon"><Ic e={p?.foto ? <Foto src={p.foto} alt="" /> : p?.emoji || "🌿"} /></div>
            <div className="li-body"><div className="li-title">{a.tipo}</div><div className="li-sub">{lugarDeActividad(a, () => p?.nombre)} · {a.fecha === today() ? "hoy" : a.fecha === ayer ? "ayer" : diaConNombre(a.fecha)}{a.deRaya ? " · de la raya" : ""}{a.personas ? `${a.deRaya ? "," : " ·"} ${a.personas} ${a.personas === 1 ? "persona" : "personas"}` : ""}{a.sinHoras ? " · todavía sin sus horas" : ""}</div></div>
            {onVerTodo && !a.sinHoras && <div className="li-right"><div className="li-val">{fmt(a.costoTotal)}</div></div>}
          </div>
        );
      })}
    </div>
  );
}

export function AdminHome({ data, alertas, onNav, onIr, onLogout, pending, online, add, upd, session }) {
  const menu = useContext(MenuCtx);
  const [verAvisos, setVerAvisos] = useState(false);
  const trabajoDeHoy = useTrabajoDeHoy(data), hoyDia = today();
  const sinPagar = useMemo(() => semanasSinPagar(data, { hoy: hoyDia, ahora: new Date().toISOString() }), [data, hoyDia]);
  // La misma cuenta que enseña Finanzas (`resultadoDe`): antes cada pantalla sumaba por su lado y no coincidían.
  // De cuándo es la cifra (Luis, 12 dic): un botón por periodo; lo escogido se recuerda en este aparato. «Todo» es lo de siempre.
  const [periodoId, setPeriodoId] = useState(() => { try { return localStorage.getItem(LLAVES.periodoInicio) || PERIODO_DE_FABRICA; } catch { return PERIODO_DE_FABRICA; } });
  const periodo = periodoDe(periodoId, fechaLocal());
  const escogerPeriodo = (id) => { setPeriodoId(id); try { localStorage.setItem(LLAVES.periodoInicio, id); } catch { /* sin almacenamiento: sólo ahora */ } };
  const { ingresos: totalIngresos, egresos: totalEgresos, utilidad, directo, trabajos } = useMemo(() => cifrasDelInicio(data, periodo.id === "todo" ? {} : { desde: periodo.desde, hasta: periodo.hasta }), [data, periodo.id, periodo.desde, periodo.hasta]);
  return (
    <div>
      <div className="top-bar">
        <img src={LOGO_AGROSELECTOS} alt="" style={{ width: 38, height: 38, flexShrink: 0 }} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="tb-fecha">{fechaLarga()}</div>
          <h2>{saludoHora()}</h2>
        </div>
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <ThemeBtn />
          <button className="btn btn-outline btn-sm" onClick={onLogout}>Salir</button>
        </div>
      </div>
      <div className="section-pad">
        {/* Los avisos más graves primero; de entrada sólo dos, y los demás a un toque (antes se perdían: un crédito
            vencido quedaba escondido detrás de un aviso del almacén). */}
        {ordenarAvisos(alertas).slice(0, verAvisos ? undefined : 2).map((a, i) => (
          <div key={i} className={`alert alert-${a.tipo}`} onClick={() => onNav(a.sec)} style={{ cursor: "pointer" }}>
            <span className="alert-icon"><Ic e={a.tipo === "red" ? "🚨" : a.tipo === "gold" ? "⚠️" : "ℹ️"} /></span>
            <div className="alert-body"><div className="alert-title">{a.titulo}</div><div className="alert-desc">{a.desc}</div></div>
            <span style={{ color: "var(--muted)", fontSize: 18 }}>›</span>
          </div>
        ))}
        {alertas.length > 2 && <button className="acc-link" style={{ padding: "4px 0 10px", minHeight: 40 }} aria-expanded={verAvisos} onClick={() => setVerAvisos(v => !v)}>{verAvisos ? "Ver sólo los dos primeros avisos" : `Ver ${alertas.length - 2} aviso${alertas.length - 2 === 1 ? "" : "s"} más`}</button>}
        <ParaEmpezar data={data} onIr={onIr || onNav} />
        {add && upd && session && <FestivosDelInicio data={data} add={add} upd={upd} session={session} />}
        <ElTrabajoDeHoy t={trabajoDeHoy} onIr={onIr || onNav} sinPagar={sinPagar} />
        {/* Mientras «Para empezar» esté a la vista, o falte algo del trabajo de hoy, las preguntas abren plegadas en un renglón: lo primero es lo de hoy. */}
        {add && upd && session && <TePregunta data={data} add={add} upd={upd} session={session} onIr={onIr}
          plegadaDeEntrada={(() => { const g = paraEmpezar({ parcelas: data.parcelas, siembras: data.siembras, trabajadores: data.trabajadores, encargados: data.encargados, eventos: data.eventos, actividades: data.actividades });
            return (!g.empezo && g.pasos.length > 0 && !estaQuitada(menu?.prefs, "empezar")) || (faltaAlgoDeHoy(trabajoDeHoy) && !estaQuitada(menu?.prefs, "hoy")); })()} />}
        <div className="stat-row">
          <div className="stat-card wide stat-hero" style={{ cursor: "pointer", position: "relative", padding: "10px 14px" }} onClick={() => onNav("contabilidad")}>
            <div>
              <div className="stat-label" style={{ paddingRight: 140, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>Utilidad neta del rancho</div>
              <select className="inp" aria-label="De cuándo es la cifra" value={periodo.id} onClick={e => e.stopPropagation()} onChange={e => escogerPeriodo(e.target.value)} style={{ position: "absolute", top: 6, right: 6, width: "auto", maxWidth: 146, minHeight: 40, padding: "4px 24px 4px 8px", backgroundPosition: "right 8px center", textOverflow: "ellipsis", fontSize: 13 }}>
                {periodosDelInicio(fechaLocal()).map(p => <option key={p.id} value={p.id}>{p.id === "todo" ? "Todo lo registrado" : p.nombre}</option>)}
              </select>
            </div>
            <div className="stat-val" style={{ fontSize: 28, color: utilidad >= 0 ? "var(--money)" : "var(--red)" }}>{fmt(utilidad)}</div>
            <div className="stat-sub">Ingresos {fmt(totalIngresos)} · Egresos {fmt(totalEgresos)}{periodo.desde ? ` · ${periodoCorto(periodo.desde, periodo.hasta)}` : ""}</div>
          </div>
        </div>
        <div className="stat-row">
          <div className="stat-card"><div className="stat-label">Costo directo de campo</div><div className="stat-val" style={{ fontSize: 18 }}>{fmt(directo)}</div><div className="stat-sub">{fmtN(trabajos)} trabajos en las parcelas</div></div>
          <div className="stat-card"><div className="stat-label">Conexión</div><div className="stat-val" style={{ fontSize: 15, color: online ? "var(--safe)" : "var(--red)" }}>{online ? <><span className="dot-live" /> Con señal</> : <><span className="dot-live off" /> Sin señal</>}</div>{pending.length > 0 && <div className="stat-sub">{pending.length} por sync</div>}</div>
        </div>
        <LoQueFaltaExplicar data={data} onIr={onIr || onNav} />
        <ClimaDelInicio data={data} upd={upd} puedeUbicar />
        <AccesosInicio />
        <UltimasActividades data={data} onVerTodo={() => onNav("movimientos")} />
        {data.incidencias.filter(i => i.estado === "pendiente").length > 0 && (
          <div className="card" style={{ cursor: "pointer" }} onClick={() => onNav("equipo")}>
            <div className="flex-b"><span className="card-title" style={{ marginBottom: 0 }}>Incidencias pendientes</span><span className="badge badge-red">{data.incidencias.filter(i => i.estado === "pendiente").length}</span></div>
          </div>
        )}
        <AprobacionExternosBanner data={data} onNav={onNav} />
      </div>
    </div>
  );
}

/* ════════════ ENCARGADO — INICIO ════════════ */
export function EncargadoHome({ data, session, onNav, onIr, onLogout, online }) {
  // El mismo día que ve la administración (23 dic: aquí decía «Presentes hoy 0» y «aún no has pasado lista» con 17 personas puestas en
  // la tabla del día: sólo leía el pase de lista palomeado y lo tecleado a mano).
  const trabajoDeHoy = useTrabajoDeHoy(data);
  const tareasActivas = (data.tareas || []).filter(t => t.estado === "pendiente").length;
  const prestamosActivos = vivos(data.prestamos).filter(p => p.estado === "activo");
  const saldoPrestamos = prestamosActivos.reduce((s, p) => s + (p.monto - (p.abonado || 0)), 0);
  const caja = vivos(data.cajachica).reduce((s, c) => s + (c.tipo === "entrada" ? c.monto : -c.monto), 0);
  const misGastos = vivos(data.cajachica).filter(c => c.tipo === "salida").reduce((s, c) => s + c.monto, 0);
  const tareasUrgentes = (data.tareas || []).filter(t => t.estado === "pendiente" && t.prioridad === "alta");

  return (
    <div>
      <div className="top-bar">
        <img src={LOGO_AGROSELECTOS} alt="" style={{ width: 34, height: 34, borderRadius: 8, flexShrink: 0 }} />
        <h2 style={{ flex: 1 }}>Encargado</h2>
        <button className="btn btn-outline btn-sm" onClick={onLogout}>Salir</button>
      </div>
      <div className="section-pad">
        <div className="card" style={{ background: "rgba(228,178,63,.06)", border: "1px solid rgba(228,178,63,.2)" }}>
          <div className="font-syne font-bold" style={{ fontSize: 17 }}>Hola, {session.nombre.split(" ")[0]}</div>
          <div className="text-sm text-muted mt-2">Panel del encargado de campo</div>
        </div>

        {tareasUrgentes.length > 0 && (
          <div className="alert alert-red" style={{ cursor: "pointer" }} onClick={() => onNav("tareas")}>
            <span className="alert-icon"><Ic e="🚨" /></span>
            <div className="alert-body"><div className="alert-title">{tareasUrgentes.length === 1 ? "1 tarea urgente" : `${tareasUrgentes.length} tareas urgentes`}</div><div className="alert-desc">{tareasUrgentes[0].titulo}</div></div>
          </div>
        )}
        <ElTrabajoDeHoy t={trabajoDeHoy} onIr={onIr || onNav} conPagos={false} />

        <div className="stat-row">
          <div className="stat-card wide" style={{ cursor: "pointer" }} onClick={() => onNav("caja")}>
            <div className="stat-label">Caja chica disponible</div>
            <div className="stat-val" style={{ fontSize: 26, color: caja >= 0 ? "var(--safe)" : "var(--red)" }}>{fmt(caja)}</div>
            <div className="stat-sub">Gastos registrados: {fmt(misGastos)}</div>
          </div>
        </div>
        <div className="stat-row">
          <div className="stat-card"><div className="stat-label">Tareas activas</div><div className="stat-val" style={{ fontSize: 20 }}>{tareasActivas}</div></div>
          <div className="stat-card"><div className="stat-label">Préstamos por cobrar</div><div className="stat-val" style={{ fontSize: 16, color: "var(--gold)" }}>{fmt(saldoPrestamos)}</div></div>
        </div>
        <ClimaDelInicio data={data} />
        <AccesosInicio />
        <UltimasActividades data={data} />
        <AprobacionExternosBanner data={data} onNav={onNav} />
      </div>
    </div>
  );
}

/* ════════════ PERFIL AGRÓNOMO ════════════ */
export function AgronomoHome({ data, session, onNav, onLogout, online, add, upd }) {
  // Las del rancho, las haya registrado quien las haya registrado, y lo que se fumigó o fertilizó según el trabajo registrado, que no dice con qué.
  // (25 dic: sólo contaba las que registraba él, también las canceladas, y decía «0 este mes» con las de la raya adentro.)
  const hoyDia = today(), sinDecir = useMemo(() => aplicadoSinDecirConQue({ aplicaciones: data.aplicaciones || [], actividades: data.actividadesContables || [], eventos: data.eventos || [], catalogo: catalogoDeClaves(data.eventos || []), hoy: hoyDia }), [data.aplicaciones, data.actividadesContables, data.eventos, hoyDia]);
  const apls = [...(data.aplicaciones || []).filter(a => a?.fecha && !estaCancelado(a)).map(a => ({ id: a.id, fecha: a.fecha, tipo: a.tipo, parcelaId: a.parcelaId, dice: cuantos((a.productos || []).length, "producto", "productos") })), ...sinDecir.map(x => ({ id: x.id, fecha: x.fecha, tipo: x.tipo, parcelaId: x.parcelaId, dice: "no dice con qué", falta: true }))].sort((a, b) => b.fecha.localeCompare(a.fecha));
  const esteMes = apls.filter(a => a.fecha.slice(0, 7) === hoyDia.slice(0, 7)), mesSinDecir = esteMes.filter(a => a.falta).length;
  const parcelasActivas = data.parcelas.filter(p => p && p.activo !== false).length, tierra = enLaTierra(data.siembras);
  const tareasMias = (data.tareas || []).filter(t => t.asignadoPor === session.id && t.estado === "pendiente");

  return (
    <div>
      <div className="top-bar">
        <img src={LOGO_AGROSELECTOS} alt="" style={{ width: 34, height: 34, borderRadius: 8, flexShrink: 0 }} />
        <h2 style={{ flex: 1 }}>Hola, {session.nombre.split(" ")[0]}</h2>
        <button className="btn btn-outline btn-sm" onClick={onLogout}>Salir</button>
      </div>
      <div className="section-pad">
        {/* Lo que el sistema no sabe y él sí (qué hay sembrado, cuánto mide, la etiqueta): se le pregunta aquí, una a la vez. */}
        {add && upd && <TePregunta data={data} add={add} upd={upd} session={session} />}
        <div className="stat-row">
          <div className="stat-card"><div className="stat-label">Aplicaciones del mes</div><div className="stat-val">{esteMes.length}</div>{mesSinDecir > 0 && <div className="stat-sub">{mesSinDecir === esteMes.length ? "" : `${mesSinDecir} `}sin decir con qué</div>}</div>
          <div className="stat-card" style={{ cursor: "pointer" }} onClick={() => onNav("panel-parcelas")}><div className="stat-label">Siembras en la tierra</div><div className="stat-val">{tierra.sembradas.length}</div><div className="stat-sub">de {parcelasActivas} {parcelasActivas === 1 ? "parcela" : "parcelas"}{tierra.porSembrar.length > 0 ? `; ${tierra.porSembrar.length} sin siembra registrada` : ""}</div></div>
        </div>

        <ClimaDelInicio data={data} upd={upd} />
        <AccesosInicio />

        <div className="card">
          <div className="flex-b mb-2"><span className="card-title" style={{ marginBottom: 0 }}>Últimas aplicaciones</span><button className="btn-ghost btn-sm" onClick={() => onNav("aplicaciones")}>Ver todas ›</button></div>
          {apls.length === 0 && <div className="text-muted text-sm">Todavía no hay aplicaciones registradas</div>}
          {apls.slice(0, 5).map(a => {
            const p = data.parcelas.find(x => x.id === a.parcelaId);
            return (
              <div key={a.id} className="list-item">
                <div className="li-icon"><Ic e="🧪" /></div>
                <div className="li-body"><div className="li-title">{a.tipo} · {p?.nombre || "—"}</div><div className="li-sub">{fechaDicha(a.fecha)} · {a.dice}</div></div>
              </div>
            );
          })}
        </div>

        {tareasMias.length > 0 && (
          <div className="card">
            <div className="card-title">Indicaciones que diste ({tareasMias.length})</div>
            {tareasMias.slice(0, 4).map(t => (
              <div key={t.id} className="list-item">
                <div className="li-icon"><Ic e="📋" /></div>
                <div className="li-body"><div className="li-title">{t.titulo}</div><div className="li-sub">{fechaDicha(t.fecha)}</div></div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/* ════════════ PERFIL DIRECCIÓN / DUEÑO (ve todo; el dinero no lo captura) ════════════ */
// HOY EN EL RANCHO, de un vistazo (Dirección). Sólo junta lo ya registrado hoy; lo que no hay se dice, no se pone en cero.
function HoyEnElRancho({ data }) {
  const h = hoyEnElRancho({ eventos: data.eventos, trabajadores: data.trabajadores, encargados: data.encargados, actividades: data.actividadesContables || data.actividades, asistencia: data.asistencia, parcelas: data.parcelas, egresos: gastosComoSePagaron(data), ingresos: vendidoDe(data), movido: dineroDe(data).movs, incidencias: data.incidencias, aplicaciones: data.aplicaciones, hoy: today(), ahora: new Date().toISOString() });
  const renglon = (titulo, dice, sub) => (<div className="hoy-fila"><div className="hoy-t">{titulo}</div><div className="hoy-d">{dice}{sub && <div className="text-xs text-muted">{sub}</div>}</div></div>);
  const g = h.gente;
  return (
    <div className="card ancha" aria-label="Hoy en el rancho">
      <div className="card-title">Hoy en el rancho</div>
      <div className="text-xs text-muted mb-3">{fechaLarga(new Date())} · lo que se ha registrado hasta ahora. Lo que no aparece aquí no es que no pasó: es que nadie lo ha registrado.</div>
      {renglon("Gente", g.conAlgo ? `Hay registro de ${g.conAlgo} de ${g.total} personas` : g.descanso ? decirDeLaGenteEnUna(g) : "Nadie ha checado entrada hoy", g.descanso ? "" : decirDeLaGenteEnUna(g))}
      {renglon("Trabajo", h.trabajos.length ? `${h.trabajos.length} ${h.trabajos.length === 1 ? "frente" : "frentes"} de trabajo` : "No hay trabajo registrado hoy",
        h.trabajos.slice(0, 6).map(t => `${t.actividad} en ${t.parcela}${t.personas ? ` (${t.personas})` : ""}`).join(" · ") + (h.trabajos.length > 6 ? ` · y ${h.trabajos.length - 6} más` : ""))}
      {renglon("Gastos capturados", h.gastos.cuantos ? `${fmt(h.gastos.total)} en ${h.gastos.cuantos}` : "Ninguno capturado hoy", h.gastos.lista.slice(0, 3).map(x => `${x.concepto || "sin concepto"} ${fmt(x.monto)}`).join(" · "))}
      {h.pagos.cuantos > 0 && renglon("Pagos a la gente", `${fmt(h.pagos.total)} en ${h.pagos.cuantos}`, [h.pagos.nomina ? `nómina ${fmt(h.pagos.nomina)}` : "", h.pagos.prestamos ? `préstamos ${fmt(h.pagos.prestamos)}` : ""].filter(Boolean).join(" · "))}
      {renglon("Ventas e ingresos", h.ventas.cuantos ? `${fmt(h.ventas.total)} en ${h.ventas.cuantos}` : "Ninguno capturado hoy", h.ventas.lista.slice(0, 3).map(x => `${x.concepto || "sin concepto"} ${fmt(x.monto)}`).join(" · "))}
      {(() => { const sal = salidasDe(data.eventos || []).filter(x => x.fecha === today()); return sal.length > 0 && renglon("Salió por báscula", `${fmtN(sal.reduce((k, x) => k + (x.neto || 0), 0))} kg en ${sal.length} ${sal.length === 1 ? "salida" : "salidas"}`, sal.map(x => `${x.cultivo}${x.cliente ? ` a ${x.cliente}` : ""}${x.categorias.length ? `: ${x.categorias.map(c => c.categoria).join(", ")}` : ""}`).join(" · ")); })()}
      {h.aplicaciones.length > 0 && renglon("Aplicaciones", `${h.aplicaciones.length} hoy`, h.aplicaciones.map(a => `${a.parcela}${a.productos.length ? `: ${a.productos.join(", ")}` : ""}`).join(" · "))}
      {renglon("Incidencias", h.incidencias.pendientes.length ? `${h.incidencias.pendientes.length} sin atender` : "Ninguna sin atender", h.incidencias.pendientes.slice(0, 3).map(i => `${i.dice}${i.quien ? ` (${i.quien})` : ""}`).join(" · "))}
    </div>
  );
}

export function DuenoHome({ data, session, onNav, onLogout }) {
  const tierra = enLaTierra(data.siembras);
  const cultivosActivos = (data.siembras || []).filter(s => s.estado === "activa");
  // Lo que la bodega le tomó al rancho en el año (sus ventas de producto del rancho); decía «Enviado a bodega $0» con tres millones y
  // medio vendidos allá (23 dic): sólo leía el flete de los envíos. Si la bodega no se lleva en la app, se queda el envío.
  const anio = today().slice(0, 4), tomoLaBodega = data.conLaBodega?.hay ? sumarDinero(data.conLaBodega.vendido.filter(x => x.fecha.startsWith(anio)).map(x => x.monto)) : 0;
  const enviosBodega = sumarDinero(vivos(data.envios_bodega).filter(e => String(e.fecha || "").startsWith(anio)).map(e => Number(e.costoTotal) || 0));
  // Comercialización: lo que hay en bodega y lo que está en la calle por cobrar
  const cajasBodega = (data.terminados || []).reduce((s, t) => s + (t.cajas || 0), 0);
  const kgBodega = (data.terminados || []).reduce((s, t) => s + (t.kg || 0), 0);
  const porCobrar = useMemo(() => loQueFaltaCobrar(data), [data]), embPend = porCobrar.embarques, kgPendientes = porCobrar.kgEmbarques;
  const cobradoParcial = embPend.reduce((s, e) => s + (e.montoCobrado || 0), 0);

  return (
    <div>
      <div className="top-bar">
        <img src={LOGO_AGROSELECTOS} alt="" style={{ width: 34, height: 34, borderRadius: 8, flexShrink: 0 }} />
        <h2 style={{ flex: 1 }}>Dirección</h2>
        <button className="btn btn-outline btn-sm" onClick={onLogout}>Salir</button>
      </div>
      <div className="section-pad">
        <div className="card" style={{ background: "rgba(228,178,63,.06)", border: "1px solid rgba(228,178,63,.2)" }}>
          <div className="font-syne font-bold" style={{ fontSize: 17 }}>Hola, {session.nombre}</div>
          <div className="text-sm text-muted mt-2">Aquí ves cómo va todo Agroselectos. También puedes mandar tareas, hacer recorridos, pedir compras y escribir en Mensajes.</div>
        </div>

        <HoyEnElRancho data={data} />

        <ResultadoDelAnio data={data} />

        <div className="stat-row">
          <div className="stat-card"><div className="stat-label">Siembras en la tierra</div><div className="stat-val" style={{ fontSize: 22 }}>{tierra.sembradas.length}</div>{tierra.porSembrar.length > 0 && <div className="stat-sub">y {tierra.porSembrar.length} sin siembra registrada</div>}</div>
          {tomoLaBodega > 0 ? <div className="stat-card" style={{ cursor: "pointer" }} onClick={() => onNav("caja-bodega")}><div className="stat-label">La bodega tomó del rancho en {anio}</div><div className="stat-val" style={{ fontSize: 16 }}>{fmt(tomoLaBodega)}</div></div>
            : <div className="stat-card"><div className="stat-label">Enviado a la bodega en {anio}, a su costo</div><div className="stat-val" style={{ fontSize: 16 }}>{fmt(enviosBodega)}</div></div>}
        </div>

        {(cajasBodega > 0 || embPend.length > 0 || porCobrar.total > 0) && (
          <div className="card">
            <div className="card-title">Comercialización</div>
            {porCobrar.total > 0 && <div style={{ marginBottom: 6 }}><div className="flex-b"><span className="text-sm text-muted">Falta cobrar</span><span className="font-bold" style={{ color: "var(--gold)" }}>{fmt(porCobrar.total)}</span></div>
              <div className="text-xs text-muted">{[...porCobrar.bascula.map(x => `${x.quien} ${fmt(x.monto)}`), ...porCobrar.deMas.map(x => `${x.quien} ${fmt(x.monto)} que se le entregó de más`)].slice(0, 3).join(" · ")}</div></div>}
            <div className="flex-b" style={{ marginBottom: 6 }}>
              <span className="text-sm text-muted">Ajo terminado en bodega</span>
              <span className="font-bold">{fmtN(cajasBodega)} cajas{kgBodega > 0 ? ` · ${fmtN(kgBodega)} kg` : ""}</span>
            </div>
            <div className="flex-b" style={{ marginBottom: 6 }}>
              <span className="text-sm text-muted">Embarques por cobrar</span>
              <span className="font-bold" style={{ color: embPend.length > 0 ? "var(--gold)" : "var(--text)" }}>{embPend.length} · {fmtN(kgPendientes)} kg</span>
            </div>
            {cobradoParcial > 0 && (
              <div className="flex-b">
                <span className="text-sm text-muted">Cobrado en parciales (de pendientes)</span>
                <span className="font-bold">{fmt(cobradoParcial)}</span>
              </div>
            )}
          </div>
        )}

        <ClimaDelInicio data={data} />
        <AccesosInicio />

        <div className="card">
          <div className="card-title">Cultivos en curso</div>
          {cultivosActivos.length === 0 && <div className="text-muted text-sm">Sin cultivos activos</div>}
          {cultivosActivos.map(s => {
            const p = data.parcelas.find(x => x.id === s.parcelaId);
            const rep = reporteSiembra(data, s.id) || { total: 0 };
            return (
              <div key={s.id} className="list-item">
                <div className="li-icon"><Ic e={p?.emoji || "🌱"} /></div>
                <div className="li-body"><div className="li-title">{nombreDeSiembra(data, s)}</div><div className="li-sub">{p?.nombre} · costo directo del ciclo {fmt(rep.total)}</div></div>
              </div>
            );
          })}
        </div>

        <div className="text-xs text-muted" style={{ textAlign: "center", padding: "8px 0" }}>
          El dinero, los pagos y los catálogos los captura la administración: aquí se ven, no se cambian.
        </div>
      </div>
    </div>
  );
}

/* ════════════ PERFIL FINANZAS ════════════ */
/* Para quien administra el dinero del rancho: deudas, pagos,
   y la proyección de cuánto se necesita la próxima semana. */
export function FinanzasHome({ data, session, onNav, onLogout }) {
  const deuda = loQueSeDebe(data.creditos);
  const prestamosPorCobrar = vivos(data.prestamos).filter(p => p.estado === "activo")
    .reduce((s, p) => s + ((p.monto || 0) - (p.abonado || 0)), 0);
  const caja = vivos(data.cajachica).reduce((s, c) => s + (c.tipo === "entrada" ? c.monto : -c.monto), 0);
  // Proyección rápida de la semana
  // Lo que falta pagar esta semana: la misma lista que ¿Alcanza? (antes sólo el pago al personal, sin restar lo ya pagado, y decía «abonos a proveedores»).
  const porPagar = loDeEstaSemana(data).map(x => ({ ...x, monto: Number(x.monto) || 0 })).filter(x => x.monto > 0);

  return (
    <div>
      <div className="top-bar">
        <img src={LOGO_AGROSELECTOS} alt="" style={{ width: 34, height: 34, borderRadius: 8, flexShrink: 0 }} />
        <h2 style={{ flex: 1 }}>Finanzas</h2>
        <button className="btn btn-outline btn-sm" onClick={onLogout}>Salir</button>
      </div>
      <div className="section-pad">
        <div className="card" style={{ background: "rgba(228,178,63,.06)", border: "1px solid rgba(228,178,63,.2)" }}>
          <div className="font-syne font-bold" style={{ fontSize: 17 }}>Hola, {session.nombre}</div>
          <div className="text-sm text-muted mt-2">Control del dinero del rancho: deudas, pagos y lo que viene.</div>
        </div>

        {/* Lo que se necesita esta semana */}
        <div className="card" style={{ background: "rgba(245,166,35,.08)", border: "1px solid rgba(245,166,35,.3)" }}>
          <div className="stat-label">Se necesita esta semana{porPagar.some(x => x.estimado) ? " (estimado)" : ""}</div>
          <div style={{ fontSize: 30, fontWeight: 800, fontFamily: "'Plus Jakarta Sans',sans-serif", color: "var(--gold)" }}>{fmt(sumarDinero(porPagar.map(x => x.monto)))}</div>
          {porPagar.map((x, i) => <div key={i} className="flex-b text-xs text-muted" style={{ marginTop: 3, gap: 8 }}><span>{x.concepto}</span><span>{fmt(x.monto)}</span></div>)}
          {!porPagar.length && <div className="text-xs text-muted mt-1">Lo que la app sabe de esta semana ya está pagado.</div>}
          <button className="btn btn-outline btn-sm mt-2" onClick={() => onNav("panel-financiero")}>Ver el desglose ›</button>
        </div>

        <div className="stat-row">
          <div className="stat-card"><div className="stat-label">Debemos (créditos)</div><div className="stat-val" style={{ fontSize: 16, color: deuda.dinero > 0 ? "var(--red)" : "var(--gold)" }}>{fmt(deuda.total)}</div>{conQueSePaga(deuda) && <div className="stat-sub">{conQueSePaga(deuda)}</div>}</div>
          <div className="stat-card"><div className="stat-label">Nos deben (préstamos)</div><div className="stat-val" style={{ fontSize: 16, color: "var(--gold)" }}>{fmt(prestamosPorCobrar)}</div></div>
        </div>
        <div className="stat-row">
          <div className="stat-card wide"><div className="stat-label">Caja chica disponible</div><div className="stat-val" style={{ fontSize: 22, color: caja >= 0 ? "var(--safe)" : "var(--red)" }}>{fmt(caja)}</div></div>
        </div>

        <AccesosInicio />
      </div>
    </div>
  );
}

// Prestaciones: saldo inicial, lo generado después del corte, ajustes, pagos y lo pendiente, por persona.
// Al abrir la app: falta el salario mínimo del año en curso, o ya es diciembre y falta el del que viene.
// Sólo le sale a quien puede capturarlo. No propone importe.
// El gasto en IA del mes: avisa a quien administra desde el 70 % del límite, y dice cuando ya quedó bloqueado.
// Si no se pudo saber, no dice nada (no se inventa un «todo bien»).
export function AvisoGastoIA({ session }) {
  const [e, setE] = useState(null);
  const administra = ["admin", "finanzas"].includes(session?.role) && !!session?.cuenta;
  useEffect(() => { if (!administra) return; let vivo = true; estadoDeIA().then(x => { if (vivo) setE(x); }); return () => { vivo = false; }; }, [administra]);
  if (!administra || !e || e.estado === "bien") return null;
  const usd = (m) => `$${(Number(m || 0) / 1e6).toFixed(2)} USD`;
  return (
    <div className="section-pad" style={{ paddingBottom: 0 }}>
      <div className="card aviso-ia" style={{ borderColor: e.estado === "bloqueado" ? "var(--red)" : "var(--gold)" }}>
        <div className="text-sm"><b>{e.estado === "bloqueado" ? "Se llegó al límite de gasto en IA de este mes" : `El gasto en IA de este mes va en ${e.pct} % de su límite`}</b></div>
        <div className="text-xs text-muted" style={{ marginTop: 4 }}>Van {usd(e.gastado_microusd)} de {usd(e.tope_microusd)} en {e.llamadas}{enPlural(" lectura(s). ", e.llamadas)}{e.estado === "bloqueado" ? "Ya no se hacen lecturas pagadas hasta el mes que entra, o hasta que un superadministrador suba el límite." : "Al llegar al límite las lecturas pagadas se detienen solas."} Los mensajes normales y el asistente no gastan.</div>
      </div>
    </div>);
}

// LOS RECORDATORIOS QUE NO URGEN, UNO A LA VEZ (23 dic): un renglón, y «Ahora no» lo esconde una semana en ESTE aparato (Luis,
// 10 dic: estaba todo el tiempo). Juntos tapaban el inicio; sale el primero de la lista, y el que sigue, la próxima vez que se
// abra. Van de lo que tiene fecha de ley a lo que puede esperar.
const escondidoHasta = (llave) => { try { return Number(localStorage.getItem(llave)) || 0; } catch { return 0; } };
export function Recordatorios({ data, session, onNav, onIr }) {
  const [callado, setCallado] = useState(false);
  const hoy = today(), mes = hoy.slice(5, 7), esAdmin = session?.role === "admin", llevaAguinaldo = !!session && (mes === "12" || mes === "01") && seOfrece(session, "determinar_prestaciones");
  // El aguinaldo que aquí no está registrado, o que ya se dijo y falta pagar. Sólo si el rancho ya lleva aquí su trabajo (algo
  // registrado en las dos semanas de antes): el primer día no se empieza por esto.
  const ag = useMemo(() => (llevaAguinaldo && registradosPorDia({ personas: data.trabajadores || [], eventos: data.eventos || [], actividades: data.actividades || [], asistencia: data.asistencia || [], desde: sumarDias(hoy, -14), hasta: hoy }).por.size > 0 ? aguinaldoEn(data, hoy) : null), [data, hoy, llevaAguinaldo]);
  const sm = !!session && seOfrece(session, "cambiar_reglas") ? alertaDeSalarioMinimo(hoy, ajusteVigente(data.eventos, "zona_salario_minimo").valor, data.eventos) : null;
  // Bajar la copia de lo capturado: mientras no haya respaldo automático, es la única copia fuera de la nube.
  const copia = useMemo(() => (esAdmin ? estadoDeLaCopia(data, { hoy }) : null), [data, hoy, esAdmin]);
  // La bitácora de nómina que se metió antes de que la app le leyera la caja de la semana y el aguinaldo: falta un toque.
  const porCompletar = useMemo(() => (esAdmin ? archivosPorCompletar(data.eventos || []) : []), [data.eventos, esAdmin]);
  const r = callado ? null : [
    porCompletar.length > 0 && { llave: LLAVES.avisoAguinaldo, etiqueta: "Recordatorio de la bitácora", ir: () => onNav("importar"), boton: "Meter lo que falta ›", texto: "A la bitácora de nómina que subiste ya se le lee la caja de cada semana y el aguinaldo que se dio." },
    ag && (ag.sinDecir.length > 0 || ag.porPagar.length > 0) && { llave: LLAVES.avisoAguinaldo, etiqueta: "Recordatorio del aguinaldo", ir: () => onIr("nomina", { tab: "prestaciones", abrir: "aguinaldo" }), boton: "Abrir la hoja ›",
      texto: ag.porRegistrar.filas.length ? `Aguinaldo de ${ag.anio}: la hoja del ${diaConNombre(ag.dicho.fecha)} ya trae lo que se dio (${fmt(ag.porRegistrar.total)}); falta registrarlo.` : ag.sinDecir.length ? `Aguinaldo de ${ag.anio}: falta registrar el de ${ag.sinDecir.length} persona${ag.sinDecir.length === 1 ? "" : "s"}${ag.propuestoSinDecir > 0 ? ` (${fmt(ag.propuestoSinDecir)})` : ""}.` : `Aguinaldo de ${ag.anio}: faltan por pagar ${fmt(ag.falta)}.` },
    sm && sm.nivel !== "urgente" && { llave: LLAVES.avisoSalarioMinimo, etiqueta: "Recordatorio del salario mínimo", ir: () => onNav("nomina"), boton: "Capturar ›", texto: `Falta el salario mínimo de ${sm.anio} (rige el 1 de enero).` },
    copia?.toca && { llave: LLAVES.avisoCopia, etiqueta: "Recordatorio de la copia", ir: () => onNav("respaldo"), boton: "Bajar una copia ›", texto: copia.dice },
  ].find(x => x && escondidoHasta(x.llave) <= Date.now());
  if (!r) return null;
  return (
    <div className="section-pad" style={{ paddingBottom: 0 }}>
      <div className="card text-xs" role="note" aria-label={r.etiqueta} style={{ borderColor: "var(--gold)", padding: "8px 12px", marginBottom: 8, display: "flex", gap: 8, alignItems: "center" }}>
        <span style={{ flex: 1, cursor: "pointer" }} onClick={r.ir}>{r.texto} <b>{r.boton}</b></span>
        <button className="btn-ghost" style={{ minHeight: 40, padding: "0 6px", fontSize: 13, flex: "0 0 auto" }} onClick={() => { try { localStorage.setItem(r.llave, String(Date.now() + 7 * 864e5)); } catch { /* sin almacenamiento: se esconde sólo ahora */ } setCallado(true); }}>Ahora no</button>
      </div>
    </div>);
}

// Cuando falta el salario mínimo del año EN CURSO sí va completo y en rojo. (El del año que viene va en los recordatorios.)
export function AvisoSalarioMinimo({ data, session, onNav }) {
  if (!seOfrece(session, "cambiar_reglas")) return null;
  const a = alertaDeSalarioMinimo(today(), ajusteVigente(data.eventos, "zona_salario_minimo").valor, data.eventos);
  if (a?.nivel !== "urgente") return null;
  return (
    <div className="section-pad" style={{ paddingBottom: 0 }}>
      <div className="card" style={{ borderColor: "var(--red)", cursor: "pointer" }} onClick={() => onNav("nomina")}>
        <div className="text-sm"><b>Falta un dato oficial</b></div>
        <div className="text-xs text-muted" style={{ marginTop: 4 }}>{a.dice} Está en Pagos al personal → Prestaciones → Salarios mínimos oficiales.</div>
      </div>
    </div>);
}

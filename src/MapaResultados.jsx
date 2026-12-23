// LO QUE SE VE EN EL MAPA DE CADA PARCELA Y DE CADA CICLO (Luis, 21 dic: «que salga en el mapa los resultados y la
// información completa de cada parcela»). Sólo PINTA lo que arma `mapaResultados.js` (las cuentas de «Para decidir») y lo
// que ya dicen la página de la parcela, Visitas, Riego y la reentrada. No calcula ni escribe nada.
import { fmt, fmtN } from "./calculos.js";

const DIA = (f) => (f ? String(f).slice(0, 10).split("-").reverse().join("/") : "—");
const MES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const mesCorto = (m) => `${MES[Number(m.slice(5, 7)) - 1]} ${m.slice(2, 4)}`;
const ha = (n) => `${(Math.round(n * 100) / 100).toLocaleString("es-MX", { maximumFractionDigits: 2 })} ha`;
const dinero = (n) => fmt(Math.round(Number(n) || 0));

function Cifra({ t, v, s, tono }) {
  return (<div className="mp-dato"><small>{t}</small><b style={tono ? { color: `var(--${tono})` } : null}>{v}</b>{s ? <i>{s}</i> : null}</div>);
}
// Una barra por renglón: cuánto es del total. La barra es proporción; la cifra va escrita.
function Barras({ filas, total, nombre }) {
  const max = Math.max(1, ...filas.map(f => f.costo));
  return (<div aria-label={nombre}>{filas.map(f => (
    <div key={f.id || f.actividad || f.nombre} className="mp-barra-r">
      <div className="mp-barra-t"><span>{f.nombre || f.actividad}</span><b>{dinero(f.costo)}{total ? <small> · {f.parte} %</small> : null}</b></div>
      <div className="mp-barra-h"><i style={{ width: `${Math.max(2, Math.round((f.costo / max) * 100))}%` }} /></div>
    </div>))}</div>);
}

// CÓMO ESTÁ HOY: lo que ya dicen sus pantallas, junto. Lo que no hay se dice («sin revisión registrada»), no se supone.
export function ComoEsta({ estado }) {
  if (!estado) return null;
  const { seguridad, revision, riego, dias, cultivo } = estado;
  return (<div aria-label="Cómo está hoy">
    {seguridad?.noEntrar && <div className="mp-ojo mp-rojo" role="alert">{seguridad.noEntrar.dice}</div>}
    {seguridad?.noSeSabe && <div className="mp-ojo mp-azul" role="note">{seguridad.noSeSabe.dice}</div>}
    <div className="mp-datos">
      <Cifra t="Sembrado" v={cultivo || "Sin cultivo dicho"} s={dias != null ? `${dias} día${dias === 1 ? "" : "s"} desde la siembra` : ""} />
      <Cifra t="Última revisión" v={revision ? (revision.dias === 0 ? "Hoy" : `Hace ${revision.dias} día${revision.dias === 1 ? "" : "s"}`) : "Sin revisión registrada"} s={revision ? DIA(revision.fecha) : ""} />
      <Cifra t="Último riego" v={riego?.ultimo ? (riego.dias === 0 ? "Hoy" : `Hace ${riego.dias} día${riego.dias === 1 ? "" : "s"}`) : "Sin riego registrado"} s={riego?.ultimo ? `${DIA(riego.ultimo)}${riego.lamina != null ? ` · ${riego.lamina} mm` : ""}` : ""} />
    </div>
  </div>);
}

// LOS RESULTADOS DE LA PARCELA, ciclo por ciclo.
export function ResultadosDeLaParcela({ res, cicloK, onCiclo, onVerCiclo }) {
  if (!res || !res.ciclos.length) return <div className="mp-nota" aria-label="Resultados de la parcela">Esta parcela no tiene costos ni ingresos registrados con su ciclo. Lo que se registre aquí (trabajo, aplicaciones, gastos, salidas por báscula) sale solo.</div>;
  const c = res.ciclos.find(x => x.clave === cicloK) || res.ciclos[0], a = c.contraElAnterior;
  const vs = c.vsPromedio != null ? Math.round((c.vsPromedio - 1) * 100) : null;
  return (<div aria-label="Resultados de la parcela">
    {res.ciclos.length > 1 && <div className="mp-pildoras" role="group" aria-label="Ciclos de la parcela" style={{ marginBottom: 8 }}>
      {res.ciclos.map(x => <button key={x.clave} className={`mp-pildora${x.clave === c.clave ? " activa" : ""}`} aria-pressed={x.clave === c.clave} onClick={() => onCiclo(x.clave)}>{x.nombre}</button>)}</div>}
    <div className="mp-hoja-titulo">{c.nombre}{c.estado ? ` · ${c.estadoDice.toLowerCase()}` : ""}</div>
    {c.estado === "incompleto" && <div className="mp-ojo" role="note">Este ciclo está capturado a medias ({c.porque.join("; ")}): lo de abajo es sólo lo registrado, no todo lo que costó.</div>}
    <div className="mp-datos">
      <Cifra t="Costó" v={dinero(c.costo)} s={c.primero ? `registros del ${DIA(c.primero)} al ${DIA(c.ultimo)}` : ""} />
      <Cifra t="Por hectárea" v={c.porHa != null ? dinero(c.porHa) : "No se sabe"} s={c.porHa != null ? `${ha(c.ha)}${c.haDe ? ` (${c.haDe})` : ""}` : "faltan las hectáreas"} />
      <Cifra t="Salió por báscula" v={c.kg ? `${fmtN(Math.round(c.kg))} kg` : "Sin salidas"} s={c.kgHa != null ? `${fmtN(c.kgHa)} kg por hectárea` : c.kg ? "sin hectáreas no hay por hectárea" : ""} />
      <Cifra t="Valió la cosecha" v={c.valorCosecha != null ? dinero(c.valorCosecha) : c.ingresos ? dinero(c.ingresos) : "No se sabe"} s={c.valorCosecha != null ? (c.sinPrecioKg ? `${fmtN(Math.round(c.sinPrecioKg))} kg sin precio no cuentan` : "kilos por su precio") : c.ingresos ? "ventas registradas" : "sin báscula con precio ni ventas"} />
      <Cifra t={c.utilidad != null && c.utilidad < 0 ? "Faltó" : "Dejó"} v={c.utilidad != null ? dinero(Math.abs(c.utilidad)) : "No se sabe"} tono={c.utilidad == null ? null : c.utilidad >= 0 ? "safe" : "danger"} s={c.utilidadHa != null ? `${dinero(Math.abs(c.utilidadHa))} por hectárea` : c.utilidad != null ? "" : "falta lo que valió la cosecha"} />
      <Cifra t="Costo por kilo" v={c.costoKg != null ? fmt(c.costoKg) : "No se sabe"} s={c.costoKg != null ? "costo entre los kilos de báscula" : "sin kilos de báscula"} />
    </div>
    {vs != null && c.otrasParcelas > 0 && <div className="mp-nota">{vs === 0 ? "Igual que" : `${Math.abs(vs)} % ${vs > 0 ? "arriba" : "abajo"} de`} el promedio por hectárea de las parcelas de su ciclo ({dinero(c.promedioHa)}). Lleva {c.parte} % del costo de {c.nombre}.
      {onVerCiclo && <> <button className="mp-liga" onClick={() => onVerCiclo(c.clave)}>Ver todo el ciclo</button></>}</div>}
    {c.suelta && <div className="mp-nota" aria-label="Trabajos sueltos">Aquí sólo hubo trabajos sueltos de este cultivo: su costo está en el ciclo, pero sus hectáreas no cuentan en el promedio por hectárea.</div>}
    {a && <div className="mp-nota" aria-label="Contra el ciclo anterior">Contra {a.nombre}: {a.porHa ? "por hectárea" : "en total (falta saber las hectáreas de alguno)"} pasó de {dinero(a.antes)} a {dinero(a.ahora)}{a.pct != null ? ` (${a.cambio > 0 ? "+" : ""}${Math.round(a.pct)} %)` : ""}.{a.parejo ? "" : " Uno de los dos está capturado a medias: no es una comparación pareja."}</div>}
    {c.conceptos.length > 0 && <><div className="mp-hoja-titulo" style={{ marginTop: 12 }}>En qué se fue</div><Barras nombre="En qué se fue" filas={c.conceptos} total /></>}
    {c.momentos.length > 1 && <><div className="mp-hoja-titulo" style={{ marginTop: 12 }}>Por etapa</div><Barras nombre="Por etapa" filas={c.momentos} total /></>}
    {c.actividades.length > 0 && <><div className="mp-hoja-titulo" style={{ marginTop: 12 }}>Las actividades que más costaron</div>
      <Barras nombre="Actividades que más costaron" filas={c.actividades.slice(0, 8)} total />
      {c.actividades.length > 8 && <div className="mp-nota">Y {c.actividades.length - 8} más, por {dinero(c.actividades.slice(8).reduce((s, x) => s + x.costo, 0))}.</div>}</>}
    {c.porMes.length > 1 && <><div className="mp-hoja-titulo" style={{ marginTop: 12 }}>Mes por mes</div>
      <div className="mp-meses" aria-label="Costo mes por mes">{(() => { const max = Math.max(1, ...c.porMes.map(m => m.costo)); return c.porMes.map(m => (
        <div key={m.mes} className="mp-mes" title={`${mesCorto(m.mes)}: ${dinero(m.costo)}`}><i style={{ height: `${Math.max(3, Math.round((m.costo / max) * 100))}%` }} /><small>{mesCorto(m.mes)}</small></div>)); })()}</div>
      <div className="mp-nota">El mes más cargado: {(() => { const m = [...c.porMes].sort((x, y) => y.costo - x.costo)[0]; return `${mesCorto(m.mes)}, ${dinero(m.costo)}`; })()}.</div></>}
    <div className="mp-nota">Es el costo directo de la parcela en ese ciclo (trabajo, insumos, máquina y gastos con su parcela), la misma cuenta de Reportes → Para decidir. Lo general del rancho no va aquí.</div>
  </div>);
}

// LO QUE SE HA HECHO: lo último, lo más nuevo primero (la misma lista de la página de la parcela).
export function LoHecho({ linea = [], conDinero, onVerTodo }) {
  if (!linea.length) return <div className="mp-nota" aria-label="Lista de lo que se ha hecho">No hay nada registrado en esta parcela.</div>;
  return (<div aria-label="Lista de lo que se ha hecho">
    {linea.slice(0, 12).map(x => (<div key={x.id} className="mp-renglon">
      <span><b>{x.que}</b><small>{DIA(x.fecha)}{x.detalle ? ` · ${x.detalle}` : ""}</small></span>
      {conDinero && x.costo ? <b>{dinero(x.costo)}</b> : null}</div>))}
    {linea.length > 12 && <div className="mp-nota">Son {linea.length} registros; aquí van los 12 más nuevos. {onVerTodo && <button className="mp-liga" onClick={onVerTodo}>Ver todos</button>}</div>}
  </div>);
}

// EL CICLO SOBRE EL MAPA: sus totales y sus parcelas. Tocar una parcela la abre.
export function ElCicloEnElMapa({ ciclos, resumen, onCiclo, onParcela, capas, capa, onCapa, conLimite = () => true }) {
  if (!resumen) return <div className="mp-nota" aria-label="Resultados del ciclo">Todavía no hay costos con su ciclo. En cuanto haya trabajo, aplicaciones o gastos con su parcela, aquí sale el resultado de cada ciclo.</div>;
  const r = resumen, orden = [...r.parcelas].sort((a, b) => (b.porHa ?? -1) - (a.porHa ?? -1) || b.costo - a.costo), porHa = r.maxPorHa > 0;
  return (<div aria-label="Resultados del ciclo">
    <select className="inp" aria-label="De qué ciclo" value={r.clave} onChange={e => onCiclo(e.target.value)}>
      {ciclos.map(c => <option key={c.clave} value={c.clave}>{c.nombre}{c.enCurso ? " · en curso" : ""}{c.estado === "incompleto" ? " · a medias" : ""}</option>)}</select>
    {r.estado === "incompleto" && <div className="mp-ojo" role="note">Este ciclo está capturado a medias ({r.porque.join("; ")}): las cifras son sólo lo registrado.</div>}
    <div className="mp-datos" style={{ marginTop: 8 }}>
      <Cifra t="Costó" v={dinero(r.costo)} s={r.primero ? `del ${DIA(r.primero)} al ${DIA(r.ultimo)}` : ""} />
      <Cifra t="Por hectárea" v={r.porHa != null ? dinero(r.porHa) : "No se sabe"} s={r.ha != null ? ha(r.ha) : r.faltanHa.length ? `faltan hectáreas de ${r.faltanHa.slice(0, 3).join(", ")}${r.faltanHa.length > 3 ? ` y ${r.faltanHa.length - 3} más` : ""}` : ""} />
      <Cifra t="Salió por báscula" v={r.kg ? `${fmtN(Math.round(r.kg))} kg` : "Sin salidas"} s={r.kgHa != null ? `${fmtN(r.kgHa)} kg por hectárea` : ""} />
      <Cifra t={r.utilidad != null && r.utilidad < 0 ? "Faltó" : "Dejó"} v={r.utilidad != null ? dinero(Math.abs(r.utilidad)) : "No se sabe"} tono={r.utilidad == null ? null : r.utilidad >= 0 ? "safe" : "danger"} s={r.utilidad != null ? `la cosecha valió ${dinero(r.valorCosecha != null ? r.valorCosecha : r.ingresos)}` : "sin báscula con precio ni ventas"} />
    </div>
    {capas.length > 0 && <><div className="mp-hoja-titulo" style={{ marginTop: 12 }}>Pintar el mapa con</div>
      <div className="mp-fila" role="group" aria-label="Pintar el mapa con">{capas.map(c => <button key={c.id} className={`mp-pildora${capa === c.id ? " activa" : ""}`} aria-pressed={capa === c.id} onClick={() => onCapa(c.id)}>{c.nombre.replace(" del ciclo", "")}</button>)}</div></>}
    <div className="mp-hoja-titulo" style={{ marginTop: 12 }}>Sus parcelas{porHa ? ", de la que más gastó por hectárea a la que menos" : ""}</div>
    <div aria-label="Parcelas del ciclo">{orden.map(p => { const largo = porHa && p.porHa != null ? p.porHa / r.maxPorHa : r.maxCosto ? p.costo / r.maxCosto : 0;
      return (<button key={p.parcelaId} className="mp-parcela-r" aria-label={`Abrir ${p.nombre}`} onClick={() => onParcela(p.parcelaId)}>
        <div className="mp-barra-t"><span>{p.nombre}{conLimite(p.parcelaId) ? "" : " · sin límite en el mapa"}</span>
          <b>{p.porHa != null ? `${dinero(p.porHa)}/ha` : dinero(p.costo)}</b></div>
        <div className="mp-barra-h"><i style={{ width: `${Math.max(2, Math.round(largo * 100))}%` }} /></div>
        <small>{p.suelta ? "Trabajos sueltos · " : ""}{dinero(p.costo)}{p.ha ? ` · ${ha(p.ha)}` : " · sin hectáreas"}{p.kg ? ` · ${fmtN(Math.round(p.kg))} kg` : ""}{p.utilidad != null ? ` · ${p.utilidad >= 0 ? "dejó" : "faltaron"} ${dinero(Math.abs(p.utilidad))}` : ""}</small>
      </button>); })}</div>
    {r.sinParcela > 0 && <div className="mp-nota">Además, {dinero(r.sinParcela)} de este ciclo no tienen parcela dicha (bodega, o trabajo sin lugar): cuentan en el ciclo y no en ninguna parcela.</div>}
    {r.sueltas.length > 0 && <div className="mp-nota">Las hectáreas de {r.sueltas.join(", ")} no entran en el promedio: ahí sólo hubo trabajos sueltos de este cultivo (menos de la décima parte por hectárea que en la que más se gastó). Su costo sí está en el ciclo.</div>}
    {!r.cuadra && <div className="mp-ojo" role="alert">OJO: las parcelas no suman el total del ciclo.</div>}
    <div className="mp-nota">Costo directo, la misma cuenta de Reportes → Para decidir. Lo que valió la cosecha sale de las salidas por báscula con precio; si no hay, de las ventas registradas.</div>
  </div>);
}

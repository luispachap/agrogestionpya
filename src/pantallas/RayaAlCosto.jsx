// Importar documentos → «De la raya al costo» (Luis, 10 dic 2026). Lo que hace falta decir para que lo PAGADO en las
// rayas importadas llegue a su parcela y a su ciclo: qué parcela es cada lugar, qué ciclos hubo y quién es cada persona.
// La cuenta la hace src/costoRaya.js (en normalizeData); aquí sólo se enseña y se contesta.
import { YMas } from "../piezas.jsx";
import { useMemo, useState } from "react";
import { fmt, unico, sumarDinero, revisarParcela, periodoCorto, fechaDicha, cuantos, enPlural } from "../calculos.js";
import { today } from "../inicial.js";
import { catalogoDeClaves, aprenderClave, ligarParcela, canonica, ligasDeParcelas } from "../claves.js";
import { ciclosDeLaRaya, llaveDeNombre, personasDeRayaLigadas, ligarPersonaDeRaya, altaDeQuienYaNoTrabaja, quienPodriaSer, dispersionesDeRaya, decirDispersionDeRaya, leerDispersionesPegadas } from "../costoRaya.js";
import { siembraDeRaya, mismoCiclo, nombreSiembra, sigueEnLaTierra, juntarTramos, cabeEnOtro } from "../siembras.js";
import { listasDeNomina } from "../listaNomina.js";
import { semanasPorNombre, porLoQueCobra, nombresEncimados } from "../quienEsEnLaRaya.js";
import { esCuadrilla } from "../porPersona.js";
import { avisar } from "../avisar.js";
import { acomodoDeLaRaya, resumenDelAcomodo, dichoDelAcomodo, cultivoDelCiclo, cultivosPosibles } from "../acomodoRaya.js";
import { salidasDe } from "../salidas.js";
import { DondeTrabajaron } from "../partes/dondeTrabajaron.jsx";

const plano = (v) => String(v ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase().replace(/[^A-Z0-9]/g, "");

export default function RayaAlCosto({ data, add, upd, sello, historico, datosRef, abrePersonas = false, abreTrabajo = false }) {
  const costo = data.costoRaya, parcelas = data.parcelas || [], ranchos = data.ranchos || [], trabajadores = data.trabajadores || [];
  const catalogo = useMemo(() => catalogoDeClaves(data.eventos), [data.eventos]);
  const ligas = useMemo(() => ligasDeParcelas(data.eventos), [data.eventos]);
  const pagos = useMemo(() => historico.filter(h => h.clase === "raya_pago"), [historico]);
  const [ver, setVer] = useState({ lugares: !abrePersonas && !abreTrabajo, ciclos: false, personas: !!abrePersonas }), [buscaDicha, setBuscaDicha] = useState("");

  // Cada lugar que sale en la raya: cuánto se le pagó ahí, y si ya se sabe qué parcela es.
  const lugares = useMemo(() => {
    const m = new Map();
    for (const a of costo?.actividades || []) {
      const l = a._deRaya.lugar; if (!l || l === "BOD" || l === "GEN") continue;
      const k = canonica(l, catalogo), x = m.get(k) || { clave: k, monto: 0, dias: 0, parcelaId: a.parcelaId || null, general: a.esBodega && a.cultivoBodega === "__general__" };
      x.monto = sumarDinero(x.monto, a.costoTotal); x.dias++; m.set(k, x);
    }
    return [...m.values()].sort((a, b) => (!!a.parcelaId || a.general) - (!!b.parcelaId || b.general) || b.monto - a.monto);
  }, [costo, catalogo]);
  // La parcela que PROBABLEMENTE es: el rancho que tiene esa clave (si tiene una sola parcela, o una con su mismo nombre),
  // o la parcela que se llama como lo que ya se dijo de la clave. Sólo se propone.
  const propuesta = (clave) => {
    // (RA51 en la raya es «R51 · El 51» en el catálogo del rancho.)
    const r = ranchos.find(x => plano(x.clave) === plano(clave)) || ranchos.find(x => plano(x.clave) === plano(clave).replace(/^RA(5\d)$/, "R$1"));
    const deR = r ? parcelas.filter(p => p.ranchoId === r.id) : [];
    if (deR.length === 1) return deR[0].id;
    // En el rancho, «Rancho 4» (RA4) es un lugar y la parcela «Rancho 4» vive dentro de «Rancho»: se busca por su nombre.
    const mismo = r ? parcelas.filter(p => plano(p.nombre) === plano(r.nombre)) : []; if (mismo.length === 1) return mismo[0].id;
    const sig = catalogo.get(clave)?.significado, porNombre = parcelas.filter(p => sig && plano(p.nombre) === plano(sig) || plano(p.nombre) === plano(clave));
    if (porNombre.length === 1) return porNombre[0].id;
    // Escrita con faltas o abreviada (Luis, 10 dic: DEJ3 es DJ3; NA1, NJ2 y NARANJO1 son Naranjo 1): el mismo número y las
    // letras de una dentro de las de la otra, en orden y empezando igual.
    const { letras, num } = partes(clave);
    if (num) {
      const r2 = ranchos.filter(x => x.clave && partes(x.clave).num === num && dentro(partes(x.clave).letras, letras));
      const p2 = r2.length === 1 ? parcelas.filter(p => plano(p.nombre) === plano(r2[0].nombre) || p.ranchoId === r2[0].id) : [];
      if (p2.length === 1) return p2[0].id;
      const p3 = parcelas.filter(p => { const n = partes(p.nombre); return n.num === num && dentro(letras, n.letras); });
      if (p3.length === 1) return p3[0].id;
    }
    // Sin número («CARRETERA», «NARANJO»): si hay varias parcelas que se llaman así con número, es una de ellas.
    const grupo = grupoDe(clave); return grupo.length >= 2 ? `grupo:${grupo.map(p => p.id).join(",")}` : "";
  };
  const partes = (t) => { const x = plano(t); return { letras: x.replace(/\d+/g, ""), num: (x.match(/\d+/) || [""])[0] }; };
  const dentro = (corta, larga) => { if (!corta || !larga || corta[0] !== larga[0]) return false; let i = 0; for (const ch of larga) if (ch === corta[i]) i++; return i === corta.length; };
  const grupoDe = (clave) => { const { letras, num } = partes(clave); if (num || letras.length < 3) return [];
    return parcelas.filter(p => { const n = partes(p.nombre); return n.num && n.letras === letras; }).sort((a, b) => Number(partes(a.nombre).num) - Number(partes(b.nombre).num)); };
  const [eleccion, setEleccion] = useState({});
  const decirLugar = (clave, valor) => {
    if (!valor) return;
    const ev = datosRef.current.eventos || [], cat0 = catalogoDeClaves(ev), previo = cat0.get(clave), s = sello();
    if (valor === "general") {
      const r = aprenderClave({ catalogo: cat0, clave, clase: "general", significado: "Trabajo general (sin parcela)", ...s });
      if (!r.ok) return avisar(r.dice); add("eventos", r.evento); return;
    }
    if (valor.startsWith("grupo:")) {
      const ids = valor.slice(6).split(","), nombres = ids.map(id => parcelas.find(p => p.id === id)?.nombre).filter(Boolean), nuevos = [];
      if (!previo || previo.clase !== "ubicacion") { const r = aprenderClave({ catalogo: cat0, clave, clase: "ubicacion", significado: `Una de: ${nombres.join(", ")}`, ...s }); if (!r.ok) return avisar(r.dice); nuevos.push(r.evento); }
      const r2 = ligarParcela({ catalogo: catalogoDeClaves([...ev, ...nuevos]), clave, tipo: "grupo", parcelaIds: ids, parcelas, ...s, cuando: new Date(Date.now() + 1).toISOString() });
      if (!r2.ok) return avisar(r2.dice);
      for (const e of [...nuevos, r2.evento]) add("eventos", e);
      return avisar(`Listo: cada día de «${clave}» va a ${nombres.join(" o ")} según el cultivo que se escribió; si no lo decide, a ${nombres[0]}.`);
    }
    const p = parcelas.find(x => x.id === valor); if (!p) return;
    const nuevos = [];
    if (!previo || previo.clase !== "ubicacion") { const r = aprenderClave({ catalogo: cat0, clave, clase: "ubicacion", significado: p.nombre, ...s }); if (!r.ok) return avisar(r.dice); nuevos.push(r.evento); }
    const r2 = ligarParcela({ catalogo: catalogoDeClaves([...ev, ...nuevos]), clave, tipo: "parcela", parcelaId: p.id, parcelas, ...s, cuando: new Date(Date.now() + 1).toISOString() });
    if (!r2.ok) return avisar(r2.dice);
    for (const e of [...nuevos, r2.evento]) add("eventos", e);
    avisar(`Listo: lo de «${clave}» ya cae en ${p.nombre}.`);
  };

  const ciclos = useMemo(() => juntarTramos(ciclosDeLaRaya({ historico, catalogo, ligas })).sort((a, b) => a.lugar.localeCompare(b.lugar, "es", { numeric: true }) || a.desde.localeCompare(b.desde)), [historico, catalogo, ligas]);
  // El cultivo del catálogo (acomodoRaya.js): igual de nombre, el ÚNICO que empieza así, o el que salió por la báscula de esa parcela.
  // Con «Chile» a secas y dos chiles en el catálogo no se escoge: se pregunta cuál.
  const salidas = useMemo(() => salidasDe(data.eventos || []), [data.eventos]), cultivoDe = (c) => cultivoDelCiclo(c, { cultivos: data.cultivos || [], salidas });
  const yaHayCiclo = (c) => (data.siembras || []).some(s => !s.cancelado && s.estado !== "cancelada" && s.parcelaId === c.parcelaId && mismoCiclo(s, c));
  const darDeAlta = (c, dicho = null) => {
    const cu = dicho || cultivoDe(c);
    if (!cu) return avisar(`No sé cuál cultivo del catálogo es «${c.cultivo}» (no hay, o hay varios que empiezan así): dalo de alta en el Calendario escogiéndolo tú.`);
    const nueva = siembraDeRaya(c, cu, { quien: sello().quien, hoy: today() });
    add("siembras", nueva);
    avisar(`${nombreSiembra(nueva)} en ${parcelas.find(p => p.id === c.parcelaId)?.nombre || c.lugar}: dado de alta ${periodoCorto(c.desde, c.hasta)}${nueva.estado === "activa" ? ", y sigue en la tierra" : ""}.`);
  };

  const ligadas = useMemo(() => personasDeRayaLigadas(data.eventos), [data.eventos]);
  const personas = useMemo(() => {
    const m = new Map();
    for (const p of pagos) { const k = llaveDeNombre(p.contraparte); if (!k) continue; const x = m.get(k) || { nombre: k, escrito: p.contraparte, semanas: 0, total: 0, desde: p.semana?.desde || p.fecha, hasta: p.semana?.hasta || p.fecha };
      x.semanas++; x.total = sumarDinero(x.total, p.monto || 0); const d = p.semana?.desde || p.fecha, h = p.semana?.hasta || p.fecha; if (d < x.desde) x.desde = d; if (h > x.hasta) x.hasta = h; m.set(k, x); }
    return [...m.values()].sort((a, b) => b.total - a.total);
  }, [pagos]);
  const porLigar = personas.filter(p => !ligadas.has(p.nombre) && !esCuadrilla(p.escrito));   // una cuadrilla no es una persona
  // Quién podría ser por lo que cobra y cuándo, y los nombres que ya se dijeron de alguien y no pueden ser la misma persona.
  const historial = useMemo(() => semanasPorNombre(data.actividadesContables || []), [data.actividadesContables]);
  const encimados = useMemo(() => nombresEncimados({ historial, ligadas }), [historial, ligadas]);
  const nombreDe = (id) => trabajadores.find(t => t.id === id)?.nombre || "?";
  const [quienEs, setQuienEs] = useState({});
  // Un renglón para decir quién es un nombre. `hoy` = la persona que ya está dicha (para corregirla).
  const renglonDePersona = (p, hoy) => {
    const pr = quienPodriaSer(p.escrito, trabajadores), pago = porLoQueCobra(p.nombre, { historial, trabajadores, ligadas }), parecen = pr.length ? pr : pago.ids;
    const valor = quienEs[p.nombre] ?? (hoy || (parecen.length === 1 ? parecen[0] : ""));
    return (<div key={p.nombre} style={{ borderTop: "1px solid var(--border-soft)", padding: "6px 0" }}>
      <div className="text-sm"><b>{p.escrito}</b> · {p.semanas} {p.semanas === 1 ? "semana" : "semanas"} · {fmt(p.total)} · {periodoCorto(p.desde, p.hasta)}</div>
      {!hoy && pago.ids.length > 0 && pago.ids.length <= 4 && <div className="text-xs" style={{ color: "var(--gold)" }}>Cobraba {fmt(pago.cobra)} a la semana, como {pago.ids.map(nombreDe).join(", ").replace(/, ([^,]*)$/, " y $1")}{pago.ids.length === 1 ? "" : " (uno de ellos)"}, y sus semanas no se enciman.</div>}
      {!hoy && pago.estorban.filter(e => pr.includes(e.id)).map(e => <div key={e.id} className="text-xs" style={{ color: "var(--gold)" }}>Cobraba lo mismo que {nombreDe(e.id)} ({fmt(pago.cobra)} a la semana), pero {e.nombres.join(" y ")} está dicho como {nombreDe(e.id)} y sale en las mismas semanas con otro pago: uno de los dos no es. Abajo se corrige.</div>)}
      <div style={{ display: "flex", gap: 6, marginTop: 4 }}>
        <select className="inp" aria-label={`Quién es ${p.escrito}`} value={valor} onChange={e => setQuienEs(x => ({ ...x, [p.nombre]: e.target.value }))}>
          <option value="">Escoge…</option>
          {trabajadores.map(t => <option key={t.id} value={t.id}>{t.nombre}{t.activo === false ? " (ya no trabaja)" : ""}{parecen.includes(t.id) ? " (parece)" : ""}</option>)}
          <option value="__alta__">Darla de alta: ya no trabaja aquí</option>
        </select>
        <button className="btn-accent" aria-label={`Guardar quién es ${p.escrito}`} disabled={!valor || valor === hoy} onClick={() => decirPersona(p, valor)}>Es</button>
      </div>
    </div>);
  };
  const decirPersona = (p, valor) => {
    if (!valor) return;
    const s = sello();
    let lista = datosRef.current.trabajadores || [], id = valor;
    if (valor === "__alta__") { const t = altaDeQuienYaNoTrabaja({ nombre: p.escrito, desde: p.desde, hasta: p.hasta, id: `tr${unico()}` }); add("trabajadores", t); lista = [...lista, t]; id = t.id; }
    const r = ligarPersonaDeRaya({ nombre: p.escrito, trabajadorId: id, trabajadores: lista, ...s });
    if (!r.ok) return avisar(r.dice); add("eventos", r.evento);
  };

  // (Para enseñar el plan hace falta quién lo haría: los eventos de muestra no se guardan.)
  const soloQuien = (x) => ({ quien: x.quien, fecha: x.fecha });
  // ACOMODAR TODO DE UN TOQUE (Luis, 10 dic: «ya me cansé de aclararle lo mismo mil veces… hazlo tú»): src/acomodoRaya.js.
  const plan = useMemo(() => { try { return acomodoDeLaRaya({ historico, eventos: data.eventos || [], parcelas, ranchos, trabajadores, cultivos: data.cultivos || [], siembras: data.siembras || [], ...soloQuien(sello()), unico: () => "x" }); } catch { return { eventos: [], trabajadores: [], siembras: [], cuenta: {}, noSe: { lugares: [], ciclos: [], personas: [] } }; } },
    [historico, data.eventos, parcelas, ranchos, trabajadores, data.cultivos, data.siembras]);
  const [pegado, setPegado] = useState(""), [diceDisp, setDiceDisp] = useState("");
  const [haciendo, setHaciendo] = useState(false);
  const acomodarTodo = () => {
    setHaciendo(true);
    const d = datosRef.current, s = sello();
    const a = acomodoDeLaRaya({ historico, eventos: d.eventos || [], parcelas: d.parcelas || [], ranchos: d.ranchos || [], trabajadores: d.trabajadores || [], cultivos: d.cultivos || [], siembras: d.siembras || [], quien: s.quien, fecha: s.fecha, unico });
    for (const t of a.trabajadores) add("trabajadores", t);
    for (const e of a.eventos) add("eventos", e);
    for (const x of a.siembras) add("siembras", x);
    setHaciendo(false);
    avisar(dichoDelAcomodo(a));
  };

  // Va ANTES del regreso de abajo: un gancho después de un `return` truena la pantalla en cuanto llegan las primeras rayas.
  const dispersiones = useMemo(() => [...dispersionesDeRaya(data.eventos || []).values()].flat(), [data.eventos]);
  if (!pagos.length) return (<div className="card"><div className="card-title">De la raya al costo</div>
    <div className="text-sm text-muted">Todavía no hay rayas importadas con lo que se pagó cada semana. Cuando subas el Excel de rayas y lo incorpores, aquí sale cuánto costó la mano de obra de esas fechas y qué falta decir para que llegue a cada parcela y a su ciclo.</div></div>);

  const en = (f) => sumarDinero((costo?.actividades || []).filter(f).map(a => a.costoTotal));
  const enParcela = en(a => a.parcelaId), enBodega = en(a => a.esBodega && a.cultivoBodega !== "__general__"), general = en(a => a.esBodega && a.cultivoBodega === "__general__");
  const totalPagado = sumarDinero(pagos.map(p => p.monto || 0));
  // La dispersión que no viene en la raya: se pega de un jalón o se quita una por una.
  const guardarDispersiones = () => {
    const { ok, mal } = leerDispersionesPegadas(pegado), nombres = new Set(personas.map(p => p.nombre)), s = sello();
    const noEstan = ok.filter(x => !nombres.has(llaveDeNombre(x.nombre))), si = ok.filter(x => nombres.has(llaveDeNombre(x.nombre)));
    si.forEach((x, i) => { const r = decirDispersionDeRaya({ ...x, fuente: "Lista de nómina", ...s, cuando: new Date(Date.now() + i).toISOString() }); if (r.ok) add("eventos", r.evento); });
    setDiceDisp([si.length ? `Guardadas ${si.length}.` : "", noEstan.length ? `No salen en la raya con ese nombre: ${noEstan.map(x => x.nombre).join(", ")}.` : "", mal.length ? enPlural(`No entendí ${mal.length} renglón(es): ${mal.join(" · ")}`) : ""].filter(Boolean).join(" "));
    if (si.length && !noEstan.length && !mal.length) setPegado("");
  };
  const quitarDispersion = (x) => { const r = decirDispersionDeRaya({ nombre: x.escrito, monto: 0, desde: x.desde, ...sello() }); if (r.ok) add("eventos", r.evento); };
  const lugaresFaltan = lugares.filter(l => !l.parcelaId && !l.general);
  return (<>
    <div className="card">
      <div className="card-title">De la raya al costo</div>
      <div className="text-xs text-muted">Lo que se le pagó a cada persona cada semana se reparte entre sus días, y cada día va a donde dice su raya: a la parcela de ese lugar (y así al ciclo que tenía ESE día), a la bodega de su cultivo o a general. Lo que no se puede ubicar no se reparte a ojo: queda sin parcela hasta que digas qué es. <b>La raya trae sólo el efectivo</b>: lo dispersado por transferencia se dice abajo, como estimado; lo que no se diga no viene en la raya.</div>
      <div className="text-sm" style={{ marginTop: 8, display: "grid", gap: 2 }}>
        <div>Pagado en las rayas: <b>{fmt(totalPagado)}</b> ({cuantos(pagos.length, "pago", "pagos")} de {cuantos(personas.length, "persona", "personas")})</div>
        {costo?.dispersado > 0 && <div>Dispersión sumada al costo: <b>{fmt(costo.dispersado)}</b>{costo.dispersadoDeLista > 0 ? ` (${fmt(costo.dispersadoDeLista)} exacta, de las listas de nómina; ${fmt(sumarDinero(costo.dispersado, -costo.dispersadoDeLista))} estimada)` : " (estimada)"}</div>}
        <div>Ya en una parcela: <b>{fmt(enParcela)}</b></div>
        <div>En la bodega, por cultivo: <b>{fmt(enBodega)}</b> · General: <b>{fmt(general)}</b></div>
        <div style={{ color: costo?.pendiente > 0 ? "var(--gold)" : undefined }}>Sin parcela todavía: <b>{fmt(costo?.pendiente || 0)}</b></div>
        {costo?.noContado?.length > 0 && <div className="text-muted">No se cuenta: {fmt(sumarDinero(costo.noContado.map(n => n.monto ?? n.pagoSemana)))} ({[["ya está en la app", n => n.fecha && !/ligado/.test(n.porque)], ["falta decir quién es esa persona", n => n.fecha && /ligado/.test(n.porque)], ["es dinero prestado", n => !n.fecha]].map(([dice, es]) => { const l = costo.noContado.filter(es); return l.length ? `${dice}: ${fmt(sumarDinero(l.map(n => n.monto ?? n.pagoSemana)))}` : ""; }).filter(Boolean).join(" · ")})</div>}
      </div>
      <div className="text-xs text-muted" style={{ marginTop: 6 }}>Se ve en Finanzas (resultados y flujo de efectivo), en Reportes y en cada ciclo, marcado como de la raya.</div>
    </div>

    <DondeTrabajaron data={data} add={add} upd={upd} sello={sello} abierta={abreTrabajo} />

    {(() => { const listas = listasDeNomina(data.eventos || []); if (!listas.length) return null;
      const nombreDe = new Map(trabajadores.map(t => [t.id, t.nombre]));
      return <div className="card">
        <button className="btn-ghost" style={{ width: "100%", textAlign: "left" }} aria-expanded={!!ver.listas} onClick={() => setVer(v => ({ ...v, listas: !v.listas }))}><b>Listas de nómina firmadas</b> · {listas.length} semana{listas.length === 1 ? "" : "s"} <span aria-hidden="true">{ver.listas ? "▾" : "▸"}</span></button>
        <div className="text-xs text-muted">Lo dispersado que dicen estas listas cuenta EXACTO en el costo de esa semana (manda sobre lo estimado). Faltas y horas son de referencia.</div>
        {ver.listas && listas.slice().reverse().map(l => <div key={l.id} style={{ borderTop: "1px solid var(--border-soft)", padding: "6px 0", marginTop: 6 }}>
          <div className="text-sm"><b>{periodoCorto(l.desde, l.hasta)}</b> · {l.renglones.length} personas · disperso {fmt(l.totales?.disperso || 0)} · efectivo {fmt(l.totales?.efectivo || 0)} · faltas {l.renglones.reduce((s, r) => s + (r.faltas || 0), 0)}</div>
          <div style={{ overflowX: "auto" }}><table className="text-xs" style={{ borderCollapse: "collapse", minWidth: 520, width: "100%", marginTop: 4 }}>
            <thead><tr>{["Persona", "Disperso", "Efectivo", "Préstamo", "Faltas", "Horas"].map(h => <th key={h} style={{ textAlign: "left", padding: "2px 6px" }}>{h}</th>)}</tr></thead>
            <tbody>{l.renglones.map((r, i) => <tr key={i}><td style={{ padding: "2px 6px" }}>{nombreDe.get(r.trabajadorId) || r.nombre}{!r.trabajadorId ? " ·?" : ""}</td><td style={{ padding: "2px 6px" }}>{r.disperso == null ? "—" : fmt(r.disperso)}</td><td style={{ padding: "2px 6px" }}>{r.efectivo == null ? "—" : fmt(r.efectivo)}</td><td style={{ padding: "2px 6px" }}>{r.prestamo ? fmt(r.prestamo) : ""}</td><td style={{ padding: "2px 6px" }}>{r.faltas ?? ""}</td><td style={{ padding: "2px 6px" }}>{r.horas ?? ""}</td></tr>)}</tbody>
          </table></div>
          <div className="text-xs text-muted">Metida por {l.quien}{l.documento ? ` · de «${l.documento}»` : ""}</div>
        </div>)}
      </div>; })()}

    <div className="card">
      <button className="btn-ghost" style={{ width: "100%", textAlign: "left" }} aria-expanded={!!ver.disp} onClick={() => setVer(v => ({ ...v, disp: !v.disp }))}><b>La dispersión que no viene en la raya</b>{dispersiones.length ? ` · ${dispersiones.length} dichas` : ""} <span aria-hidden="true">{ver.disp ? "▾" : "▸"}</span></button>
      {ver.disp && <div style={{ marginTop: 8 }}>
        <div className="text-xs text-muted">La raya trae sólo el efectivo. A quien además se le dispersa por transferencia, di cuánto por semana y desde qué semana: se suma al costo de sus días, marcado como <b>estimado</b> (se supone igual cada semana). No es un pago ni mueve dinero.</div>
        {dispersiones.map(x => <div key={x.nombre + x.desde} className="text-sm" style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 6 }}>
          <span style={{ flex: 1 }}>{x.escrito} · <b>{fmt(x.monto)}</b> por semana{x.desde ? ` · desde ${fechaDicha(x.desde)}` : " · todo el año"}</span>
          <button className="btn-ghost" style={{ minHeight: 40 }} aria-label={`Quitar la dispersión de ${x.escrito}`} onClick={() => quitarDispersion(x)}>Quitar</button>
        </div>)}
        <label className="form-label" htmlFor="rc-disp" style={{ marginTop: 10 }}>Pegar la lista: un renglón por persona, «NOMBRE, importe por semana, desde» (la fecha es opcional)</label>
        <textarea id="rc-disp" className="inp" rows={4} value={pegado} onChange={e => setPegado(e.target.value)} placeholder={"NOMBRE COMO EN LA RAYA, 2395\nOTRO NOMBRE, 2395, 2026-10-17"} />
        {diceDisp && <div className="text-xs" role="status" style={{ marginTop: 4 }}>{diceDisp}</div>}
        <button className="btn-accent" style={{ marginTop: 8 }} disabled={!pegado.trim()} onClick={guardarDispersiones}>Guardar la dispersión</button>
      </div>}
    </div>

    {(plan.eventos.length + plan.siembras.length + plan.trabajadores.length) > 0 && <div className="card" style={{ borderColor: "var(--accent)" }}>
      <div className="card-title">Acomodar todo de un toque</div>
      <div className="text-sm">{resumenDelAcomodo(plan)}</div>
      <div className="text-xs text-muted" style={{ marginTop: 4 }}>Todo se puede corregir después, uno por uno; lo anterior queda guardado.</div>
      <button className="btn-accent" style={{ marginTop: 8 }} disabled={haciendo} onClick={acomodarTodo}>{haciendo ? "Acomodando…" : "Acomodar todo así"}</button>
    </div>}

    <div className="card">
      <button className="btn-ghost" style={{ width: "100%", textAlign: "left" }} aria-expanded={ver.lugares} onClick={() => setVer(v => ({ ...v, lugares: !v.lugares }))}><b>¿Qué parcela es cada lugar?</b> {lugaresFaltan.length ? `(${lugaresFaltan.length} por decir)` : "(todos dichos)"}</button>
      {ver.lugares && <>
        <div className="text-xs text-muted" style={{ marginTop: 4 }}>Mientras un lugar esté por decir, lo de ahí queda sin parcela. Al decirlo, todo lo de ese lugar se acomoda solo. Se puede corregir después; lo anterior se conserva.</div>
        {lugares.map(l => { const pr = propuesta(l.clave), valor = eleccion[l.clave] ?? (l.parcelaId || pr), g = grupoDe(l.clave), lg = ligas.get(l.clave);
          if (lg?.tipo === "grupo") return (<div key={l.clave} className="text-sm" style={{ borderTop: "1px solid var(--border-soft)", padding: "6px 0" }}><b>{l.clave}</b> · {cuantos(l.dias, "día", "días")} · {fmt(l.monto)}<span className="text-muted"> · una de {(lg.parcelaIds || []).map(id => parcelas.find(p => p.id === id)?.nombre).join(", ")}, según el cultivo del día</span></div>);
          return (<div key={l.clave} style={{ borderTop: "1px solid var(--border-soft)", padding: "6px 0" }}>
            <div className="text-sm"><b>{l.clave}</b> · {cuantos(l.dias, "día", "días")} · {fmt(l.monto)}{l.parcelaId ? <span className="text-muted"> · ya es {parcelas.find(p => p.id === l.parcelaId)?.nombre}</span> : l.general ? <span className="text-muted"> · general</span> : <span style={{ color: "var(--gold)" }}> · por decir</span>}</div>
            {!l.parcelaId && !l.general && <div style={{ display: "flex", gap: 6, marginTop: 4 }}>
              <select className="inp" aria-label={`Parcela de ${l.clave}`} value={valor} onChange={e => setEleccion(x => ({ ...x, [l.clave]: e.target.value }))}>
                <option value="">Escoge…</option>{parcelas.map(p => <option key={p.id} value={p.id}>{p.nombre}{p.id === pr ? " (parece ésta)" : ""}</option>)}{g.length >= 2 && <option value={`grupo:${g.map(p => p.id).join(",")}`}>Una de: {g.map(p => p.nombre).join(", ")} (según el cultivo del día; si no, {g[0].nombre}){pr.startsWith("grupo:") ? " (parece)" : ""}</option>}<option value="general">No es una parcela: trabajo general</option><option value="nueva">No está en la app: darla de alta…</option>
              </select>
              <button className="btn-accent" aria-label={`Guardar qué es ${l.clave}`} disabled={!valor || valor === "nueva"} onClick={() => decirLugar(l.clave, valor)}>Es ésta</button>
            </div>}
            {valor === "nueva" && !l.parcelaId && <ParcelaNueva clave={l.clave} data={data} add={add} alGuardar={(id) => { setEleccion(x => ({ ...x, [l.clave]: id })); }} />}
          </div>); })}
        {(costo?.porLugar || []).filter(x => !lugares.some(l => l.clave === x.lugar)).map(x => (<div key={x.lugar} className="text-xs text-muted" style={{ borderTop: "1px solid var(--border-soft)", padding: "6px 0" }}>{x.lugar === "(sin lugar)" ? "Días sin lugar escrito" : x.lugar}: {cuantos(x.dias, "día", "días")} · {fmt(x.monto)} — {x.lugar === "(sin lugar)" ? "lo que fue trabajo se dice arriba, en «¿Dónde trabajaron?»; lo demás son vacaciones, incapacidades o el aguinaldo" : x.porque}</div>))}
      </>}
    </div>

    <div className="card">
      <button className="btn-ghost" style={{ width: "100%", textAlign: "left" }} aria-expanded={ver.ciclos} onClick={() => setVer(v => ({ ...v, ciclos: !v.ciclos }))}><b>Los ciclos que se ven en la raya</b> ({ciclos.length})</button>
      {ver.ciclos && <>
        <div className="text-xs text-muted" style={{ marginTop: 4 }}>Si en un lugar se escribió el mismo cultivo durante semanas, ahí hubo ese cultivo. Son los días en que se TRABAJÓ, no la siembra ni la cosecha: al darlo de alta, corrige las fechas si las sabes. Sin ciclo, el costo de esas fechas queda «sin ciclo» en su parcela.</div>
        {ciclos.map((c, i) => { const ya = c.parcelaId && yaHayCiclo(c);
          return (<div key={i} className="text-sm" style={{ borderTop: "1px solid var(--border-soft)", padding: "6px 0" }}>
            <b>{c.cultivo}</b> en {c.lugar}{c.parcelaId ? ` (${parcelas.find(p => p.id === c.parcelaId)?.nombre || "?"})` : ""} · {periodoCorto(c.desde, c.hasta)} · {c.dias} {c.dias === 1 ? "día escrito" : "días escritos"}{sigueEnLaTierra(c, { hoy: today() }) ? <b style={{ color: "var(--safe)" }}> · sigue en la tierra</b> : null}
            <div style={{ marginTop: 4 }}>{ya ? <span className="text-xs text-muted">Ya hay un ciclo de {c.cultivo} en esas fechas.</span>
              : cabeEnOtro(c, ciclos) ? <span className="text-xs text-muted">Ahí había {cabeEnOtro(c, ciclos).cultivo.toLowerCase()} en esas fechas: no es otra siembra.</span>
              : c.parcelaId && !cultivoDe(c) && cultivosPosibles(c.cultivo, data.cultivos).length > 1 ? <span className="text-xs">¿Cuál era? {cultivosPosibles(c.cultivo, data.cultivos).map(x => <button key={x.id} className="btn btn-outline btn-sm" style={{ width: "auto", margin: "4px 6px 0 0" }} aria-label={`Era ${x.nombre} en ${c.lugar} del ${c.desde}`} onClick={() => darDeAlta(c, x)}>{x.nombre}</button>)}</span>
              : c.parcelaId ? <button className="btn-ghost" aria-label={`Dar de alta ${c.cultivo} en ${c.lugar} del ${c.desde}`} onClick={() => darDeAlta(c)}>Darlo de alta en el Calendario{cultivoDe(c) && plano(cultivoDe(c).nombre) !== plano(c.cultivo) ? ` como ${cultivoDe(c).nombre}` : ""}</button>
              : <span className="text-xs" style={{ color: "var(--gold)" }}>Primero di qué parcela es {c.lugar}.</span>}</div>
          </div>); })}
      </>}
    </div>

    <div className="card">
      <button className="btn-ghost" style={{ width: "100%", textAlign: "left" }} aria-expanded={ver.personas} onClick={() => setVer(v => ({ ...v, personas: !v.personas }))}><b>¿Quién es cada persona de la raya?</b> {porLigar.length ? `(${porLigar.length} por decir)` : "(todas dichas)"}</button>
      {ver.personas && <>
        <div className="text-xs text-muted" style={{ marginTop: 4 }}>Deja el historial de cada quien ligado a su ficha, con los días que ha trabajado y lo que ha ganado. El costo no cambia (va por lugar y fecha); sólo dejan de contar las vacaciones de quien tiene su ficha, porque ya se le van generando. Quien ya no trabaja aquí se da de alta como baja, sin PIN ni sueldo, y no entra a pagos ni al checador. Si un nombre viene escrito de dos formas, escoge la misma persona en las dos.</div>
        {encimados.length > 0 && <div style={{ border: "1px solid var(--gold)", borderRadius: 10, padding: 10, marginTop: 8 }} aria-label="Nombres que no pueden ser la misma persona">
          <div className="text-sm font-bold">Estos nombres no pueden ser la misma persona</div>
          <div className="text-xs text-muted">Están dichos como alguien y los dos salen en las mismas semanas. Di quién es el que no es (o dalo de alta como alguien que ya no trabaja aquí).</div>
          {encimados.slice(0, 12).map(x => <div key={x.nombres.join("|")} style={{ marginTop: 8 }}>
            <div className="text-sm">Dichos como <b>{nombreDe(x.trabajadorId)}</b>, juntos en {x.semanas} {x.semanas === 1 ? "semana" : "semanas"}:</div>
            {x.nombres.map(n => { const p = personas.find(q => q.nombre === n); return p ? renglonDePersona(p, x.trabajadorId) : null; })}
          </div>)}<YMas n={encimados.length} de={12} />
        </div>}
        {porLigar.slice(0, 60).map(p => renglonDePersona(p, ""))}
        {porLigar.length > 60 && <div className="text-xs text-muted">Y {porLigar.length - 60} más: aparecen al ir contestando.</div>}
        {personas.filter(p => ligadas.has(p.nombre)).length > 0 && <>
          <button className="btn-ghost text-sm" style={{ marginTop: 6, padding: "8px 0" }} aria-expanded={!!ver.yaDichas} onClick={() => setVer(v => ({ ...v, yaDichas: !v.yaDichas }))}>{personas.filter(p => ligadas.has(p.nombre)).length} ya dichas {ver.yaDichas ? "▾" : "▸"}</button>
          {ver.yaDichas && <>
            <input className="inp" placeholder="Buscar un nombre de la raya…" aria-label="Buscar un nombre ya dicho" value={buscaDicha} onChange={e => setBuscaDicha(e.target.value)} />
            {(() => { const dichas = personas.filter(p => ligadas.has(p.nombre) && (!buscaDicha.trim() || `${p.nombre} ${nombreDe(ligadas.get(p.nombre).trabajadorId)}`.toUpperCase().includes(buscaDicha.trim().toUpperCase())));
              return <>{dichas.slice(0, 20).map(p => <div key={p.nombre}>{renglonDePersona(p, ligadas.get(p.nombre).trabajadorId)}</div>)}<YMas n={dichas.length} de={20} que="(búscalos por su nombre)" /></>; })()}
          </>}
        </>}
      </>}
    </div>
  </>);
}

// Una parcela que sale en la raya y no está en la app (Naranjo 1, Naranjo 2): se da de alta aquí con lo mínimo de siempre.
function ParcelaNueva({ clave, data, add, alGuardar }) {
  const ranchos = data.ranchos || [], cultivos = data.cultivos || [];
  const [f, setF] = useState({ nombre: "", ranchoId: ranchos[0]?.id || "", cultivo: "", hectareas: "" }), [dice, setDice] = useState("");
  return (<div style={{ marginTop: 6, padding: 8, border: "1px dashed var(--border)", borderRadius: 8 }}>
    <div className="text-xs text-muted">Parcela nueva para «{clave}». Si son varias (1 y 2), da de alta cada una; luego «{clave}» se liga a la suya.</div>
    <input className="inp" aria-label={`Nombre de la parcela nueva de ${clave}`} placeholder="Nombre (por ejemplo: Naranjo 1)" value={f.nombre} onChange={e => setF({ ...f, nombre: e.target.value })} />
    <select className="inp" aria-label={`Rancho de la parcela nueva de ${clave}`} value={f.ranchoId} onChange={e => setF({ ...f, ranchoId: e.target.value })}>{ranchos.map(r => <option key={r.id} value={r.id}>{r.nombre}</option>)}</select>
    <select className="inp" aria-label={`Cultivo de la parcela nueva de ${clave}`} value={f.cultivo} onChange={e => setF({ ...f, cultivo: e.target.value })}><option value="">Cultivo principal…</option>{cultivos.map(c => <option key={c.id} value={c.nombre}>{c.nombre}</option>)}</select>
    <input className="inp" type="number" aria-label={`Hectáreas de la parcela nueva de ${clave}`} placeholder="Hectáreas" value={f.hectareas} onChange={e => setF({ ...f, hectareas: e.target.value })} />
    {dice && <div className="text-xs" role="alert" style={{ color: "var(--red)" }}>{dice}</div>}
    <button className="btn-accent" style={{ marginTop: 4 }} onClick={() => { const r = revisarParcela(f, data.parcelas || [], ranchos); if (!r.ok) return setDice(r.dice);
      const id = `p${unico()}`; add("parcelas", { id, nombre: r.nombre, ranchoId: r.ranchoId, cultivo: r.cultivo, hectareas: Number(f.hectareas) }); setDice(""); setF({ ...f, nombre: "" }); alGuardar(id); avisar(`${r.nombre} dada de alta.`); }}>Dar de alta la parcela</button>
  </div>);
}

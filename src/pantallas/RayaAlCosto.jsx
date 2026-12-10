// Importar documentos → «De la raya al costo» (Luis, 10 dic 2026). Lo que hace falta decir para que lo PAGADO en las
// rayas importadas llegue a su parcela y a su ciclo: qué parcela es cada lugar, qué ciclos hubo y quién es cada persona.
// La cuenta la hace src/costoRaya.js (en normalizeData); aquí sólo se enseña y se contesta.
import { useMemo, useState } from "react";
import { fmt, unico, sumarDinero } from "../calculos.js";
import { catalogoDeClaves, aprenderClave, ligarParcela, canonica, ligasDeParcelas } from "../claves.js";
import { ciclosDeLaRaya, llaveDeNombre, personasDeRayaLigadas, ligarPersonaDeRaya, altaDeQuienYaNoTrabaja, quienPodriaSer } from "../costoRaya.js";
import { siembraNueva } from "../ciclos.js";
import { avisar } from "../avisar.js";

const plano = (v) => String(v ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase().replace(/[^A-Z0-9]/g, "");

export default function RayaAlCosto({ data, add, sello, historico, datosRef }) {
  const costo = data.costoRaya, parcelas = data.parcelas || [], ranchos = data.ranchos || [], trabajadores = data.trabajadores || [];
  const catalogo = useMemo(() => catalogoDeClaves(data.eventos), [data.eventos]);
  const ligas = useMemo(() => ligasDeParcelas(data.eventos), [data.eventos]);
  const pagos = useMemo(() => historico.filter(h => h.clase === "raya_pago"), [historico]);
  const [ver, setVer] = useState({ lugares: true, ciclos: false, personas: false });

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
    const sig = catalogo.get(clave)?.significado, porNombre = parcelas.filter(p => sig && plano(p.nombre) === plano(sig));
    return porNombre.length === 1 ? porNombre[0].id : "";
  };
  const [eleccion, setEleccion] = useState({});
  const decirLugar = (clave, valor) => {
    if (!valor) return;
    const ev = datosRef.current.eventos || [], cat0 = catalogoDeClaves(ev), previo = cat0.get(clave), s = sello();
    if (valor === "general") {
      const r = aprenderClave({ catalogo: cat0, clave, clase: "general", significado: "Trabajo general (sin parcela)", ...s });
      if (!r.ok) return avisar(r.dice); add("eventos", r.evento); return;
    }
    const p = parcelas.find(x => x.id === valor); if (!p) return;
    const nuevos = [];
    if (!previo || previo.clase !== "ubicacion") { const r = aprenderClave({ catalogo: cat0, clave, clase: "ubicacion", significado: p.nombre, ...s }); if (!r.ok) return avisar(r.dice); nuevos.push(r.evento); }
    const r2 = ligarParcela({ catalogo: catalogoDeClaves([...ev, ...nuevos]), clave, tipo: "parcela", parcelaId: p.id, parcelas, ...s, cuando: new Date(Date.now() + 1).toISOString() });
    if (!r2.ok) return avisar(r2.dice);
    for (const e of [...nuevos, r2.evento]) add("eventos", e);
    avisar(`Listo: lo de «${clave}» ya cae en ${p.nombre}.`);
  };

  const ciclos = useMemo(() => ciclosDeLaRaya({ historico, catalogo, ligas }), [historico, catalogo, ligas]);
  const cultivoDe = (nombre) => (data.cultivos || []).find(c => plano(c.nombre) === plano(nombre));
  const yaHayCiclo = (c) => (data.siembras || []).some(s => !s.cancelado && s.parcelaId === c.parcelaId && plano(s.cultivoNombre) === plano(c.cultivo) && s.fechaSiembra <= c.hasta && (s.fechaCosechaReal || s.fechaCosechaEstimada || "9999") >= c.desde);
  const darDeAlta = (c) => {
    const cu = cultivoDe(c.cultivo);
    if (!cu) return avisar(`Primero da de alta el cultivo «${c.cultivo}» (Variedades o Calendario).`);
    add("siembras", { ...siembraNueva({ parcelaId: c.parcelaId, cultivo: cu, fechaSiembra: c.desde, notas: `Propuesto por la raya: se trabajó ${c.cultivo} en ${c.lugar} del ${c.desde} al ${c.hasta} (${c.dias} días escritos). Las fechas son de trabajo, no de siembra ni de cosecha: corrígelas si las sabes.`, quien: sello().quien }), fechaCosechaReal: c.hasta, estado: "cosechada", deLaRaya: { lugar: c.lugar, desde: c.desde, hasta: c.hasta } });
    avisar(`Ciclo de ${c.cultivo} en ${parcelas.find(p => p.id === c.parcelaId)?.nombre || c.lugar} dado de alta del ${c.desde} al ${c.hasta}.`);
  };

  const ligadas = useMemo(() => personasDeRayaLigadas(data.eventos), [data.eventos]);
  const personas = useMemo(() => {
    const m = new Map();
    for (const p of pagos) { const k = llaveDeNombre(p.contraparte); if (!k) continue; const x = m.get(k) || { nombre: k, escrito: p.contraparte, semanas: 0, total: 0, desde: p.semana?.desde || p.fecha, hasta: p.semana?.hasta || p.fecha };
      x.semanas++; x.total = sumarDinero(x.total, p.monto || 0); const d = p.semana?.desde || p.fecha, h = p.semana?.hasta || p.fecha; if (d < x.desde) x.desde = d; if (h > x.hasta) x.hasta = h; m.set(k, x); }
    return [...m.values()].sort((a, b) => b.total - a.total);
  }, [pagos]);
  const porLigar = personas.filter(p => !ligadas.has(p.nombre));
  const [quienEs, setQuienEs] = useState({});
  const decirPersona = (p, valor) => {
    if (!valor) return;
    const s = sello();
    let lista = datosRef.current.trabajadores || [], id = valor;
    if (valor === "__alta__") { const t = altaDeQuienYaNoTrabaja({ nombre: p.escrito, desde: p.desde, hasta: p.hasta, id: `tr${unico()}` }); add("trabajadores", t); lista = [...lista, t]; id = t.id; }
    const r = ligarPersonaDeRaya({ nombre: p.escrito, trabajadorId: id, trabajadores: lista, ...s });
    if (!r.ok) return avisar(r.dice); add("eventos", r.evento);
  };

  if (!pagos.length) return (<div className="card"><div className="card-title">De la raya al costo</div>
    <div className="text-sm text-muted">Todavía no hay rayas importadas con lo que se pagó cada semana. Cuando subas el Excel de rayas y lo incorpores, aquí sale cuánto costó la mano de obra de esas fechas y qué falta decir para que llegue a cada parcela y a su ciclo.</div></div>);

  const en = (f) => sumarDinero((costo?.actividades || []).filter(f).map(a => a.costoTotal));
  const enParcela = en(a => a.parcelaId), enBodega = en(a => a.esBodega && a.cultivoBodega !== "__general__"), general = en(a => a.esBodega && a.cultivoBodega === "__general__");
  const totalPagado = sumarDinero(pagos.map(p => p.monto || 0));
  const lugaresFaltan = lugares.filter(l => !l.parcelaId && !l.general);
  return (<>
    <div className="card">
      <div className="card-title">De la raya al costo</div>
      <div className="text-xs text-muted">Lo que se le pagó a cada persona cada semana se reparte entre sus días, y cada día va a donde dice su raya: a la parcela de ese lugar (y así al ciclo que tenía ESE día), a la bodega de su cultivo o a general. Lo que no se puede ubicar no se reparte a ojo: queda sin parcela hasta que digas qué es. <b>Es sólo el efectivo</b>: lo dispersado por transferencia no viene en la raya.</div>
      <div className="text-sm" style={{ marginTop: 8, display: "grid", gap: 2 }}>
        <div>Pagado en las rayas: <b>{fmt(totalPagado)}</b> ({pagos.length} pagos de {personas.length} personas)</div>
        <div>Ya en una parcela: <b>{fmt(enParcela)}</b></div>
        <div>En la bodega, por cultivo: <b>{fmt(enBodega)}</b> · General: <b>{fmt(general)}</b></div>
        <div style={{ color: costo?.pendiente > 0 ? "var(--gold)" : undefined }}>Sin parcela todavía: <b>{fmt(costo?.pendiente || 0)}</b></div>
        {costo?.noContado?.length > 0 && <div className="text-muted">No se cuenta otra vez (ya está registrado en la app): {fmt(sumarDinero(costo.noContado.map(n => n.pagoSemana)))}</div>}
      </div>
      <div className="text-xs text-muted" style={{ marginTop: 6 }}>Se ve en Reportes (cierre de mes y resultado por cultivo), marcado como de la raya.</div>
    </div>

    <div className="card">
      <button className="btn-ghost" style={{ width: "100%", textAlign: "left" }} aria-expanded={ver.lugares} onClick={() => setVer(v => ({ ...v, lugares: !v.lugares }))}><b>¿Qué parcela es cada lugar?</b> {lugaresFaltan.length ? `(${lugaresFaltan.length} por decir)` : "(todos dichos)"}</button>
      {ver.lugares && <>
        <div className="text-xs text-muted" style={{ marginTop: 4 }}>Mientras un lugar esté por decir, lo de ahí queda sin parcela. Al decirlo, todo lo de ese lugar se acomoda solo. Se puede corregir después; lo anterior se conserva.</div>
        {lugares.map(l => { const pr = propuesta(l.clave), valor = eleccion[l.clave] ?? (l.parcelaId || pr);
          return (<div key={l.clave} style={{ borderTop: "1px solid var(--border-soft)", padding: "6px 0" }}>
            <div className="text-sm"><b>{l.clave}</b> · {l.dias} días · {fmt(l.monto)}{l.parcelaId ? <span className="text-muted"> · ya es {parcelas.find(p => p.id === l.parcelaId)?.nombre}</span> : l.general ? <span className="text-muted"> · general</span> : <span style={{ color: "var(--gold)" }}> · por decir</span>}</div>
            {!l.parcelaId && !l.general && <div style={{ display: "flex", gap: 6, marginTop: 4 }}>
              <select className="inp" aria-label={`Parcela de ${l.clave}`} value={valor} onChange={e => setEleccion(x => ({ ...x, [l.clave]: e.target.value }))}>
                <option value="">Escoge…</option>{parcelas.map(p => <option key={p.id} value={p.id}>{p.nombre}{p.id === pr ? " (parece ésta)" : ""}</option>)}<option value="general">No es una parcela: trabajo general</option>
              </select>
              <button className="btn-accent" aria-label={`Guardar qué es ${l.clave}`} disabled={!valor} onClick={() => decirLugar(l.clave, valor)}>Es ésta</button>
            </div>}
          </div>); })}
        {(costo?.porLugar || []).filter(x => !lugares.some(l => l.clave === x.lugar)).map(x => (<div key={x.lugar} className="text-xs text-muted" style={{ borderTop: "1px solid var(--border-soft)", padding: "6px 0" }}>{x.lugar === "(sin lugar)" ? "Días sin lugar escrito" : x.lugar}: {x.dias} días · {fmt(x.monto)} — {x.porque}</div>))}
      </>}
    </div>

    <div className="card">
      <button className="btn-ghost" style={{ width: "100%", textAlign: "left" }} aria-expanded={ver.ciclos} onClick={() => setVer(v => ({ ...v, ciclos: !v.ciclos }))}><b>Los ciclos que se ven en la raya</b> ({ciclos.length})</button>
      {ver.ciclos && <>
        <div className="text-xs text-muted" style={{ marginTop: 4 }}>Si en un lugar se escribió el mismo cultivo durante semanas, ahí hubo ese cultivo. Son los días en que se TRABAJÓ, no la siembra ni la cosecha: al darlo de alta, corrige las fechas si las sabes. Sin ciclo, el costo de esas fechas queda «sin ciclo» en su parcela.</div>
        {ciclos.map((c, i) => { const ya = c.parcelaId && yaHayCiclo(c);
          return (<div key={i} className="text-sm" style={{ borderTop: "1px solid var(--border-soft)", padding: "6px 0" }}>
            <b>{c.cultivo}</b> en {c.lugar}{c.parcelaId ? ` (${parcelas.find(p => p.id === c.parcelaId)?.nombre || "?"})` : ""} · del {c.desde} al {c.hasta} · {c.dias} días escritos
            <div style={{ marginTop: 4 }}>{ya ? <span className="text-xs text-muted">Ya hay un ciclo de {c.cultivo} en esas fechas.</span>
              : c.parcelaId ? <button className="btn-ghost" onClick={() => darDeAlta(c)}>Darlo de alta en el Calendario</button>
              : <span className="text-xs" style={{ color: "var(--gold)" }}>Primero di qué parcela es {c.lugar}.</span>}</div>
          </div>); })}
      </>}
    </div>

    <div className="card">
      <button className="btn-ghost" style={{ width: "100%", textAlign: "left" }} aria-expanded={ver.personas} onClick={() => setVer(v => ({ ...v, personas: !v.personas }))}><b>¿Quién es cada persona de la raya?</b> {porLigar.length ? `(${porLigar.length} por decir)` : "(todas dichas)"}</button>
      {ver.personas && <>
        <div className="text-xs text-muted" style={{ marginTop: 4 }}>No cambia el costo (ése va por lugar y fecha): deja el historial de cada quien ligado a su ficha. Quien ya no trabaja aquí se da de alta como baja, sin PIN ni sueldo, y no entra a pagos ni al checador. Si un nombre viene escrito de dos formas, escoge la misma persona en las dos.</div>
        {porLigar.slice(0, 60).map(p => { const pr = quienPodriaSer(p.escrito, trabajadores), valor = quienEs[p.nombre] ?? (pr.length === 1 ? pr[0] : "");
          return (<div key={p.nombre} style={{ borderTop: "1px solid var(--border-soft)", padding: "6px 0" }}>
            <div className="text-sm"><b>{p.escrito}</b> · {p.semanas} semanas · {fmt(p.total)} · {p.desde} a {p.hasta}</div>
            <div style={{ display: "flex", gap: 6, marginTop: 4 }}>
              <select className="inp" aria-label={`Quién es ${p.escrito}`} value={valor} onChange={e => setQuienEs(x => ({ ...x, [p.nombre]: e.target.value }))}>
                <option value="">Escoge…</option>
                {trabajadores.map(t => <option key={t.id} value={t.id}>{t.nombre}{t.activo === false ? " (ya no trabaja)" : ""}{pr.includes(t.id) ? " (parece)" : ""}</option>)}
                <option value="__alta__">Darla de alta: ya no trabaja aquí</option>
              </select>
              <button className="btn-accent" aria-label={`Guardar quién es ${p.escrito}`} disabled={!valor} onClick={() => decirPersona(p, valor)}>Es</button>
            </div>
          </div>); })}
        {porLigar.length > 60 && <div className="text-xs text-muted">Y {porLigar.length - 60} más: aparecen al ir contestando.</div>}
        {personas.length - porLigar.length > 0 && <div className="text-xs text-muted" style={{ marginTop: 6 }}>{personas.length - porLigar.length} ya ligadas.</div>}
      </>}
    </div>
  </>);
}

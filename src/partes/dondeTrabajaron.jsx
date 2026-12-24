// ¿DÓNDE TRABAJARON? (Luis, 24 dic: «¿qué es lo que dice cuadrilla?»). Va en Importar documentos → De la raya al costo. Lo pagado que
// la hoja no dice en qué se trabajó ni dónde: una cuadrilla, quien cobró sin días escritos, un día sin lugar. Una persona lo dice y
// ese costo se va a su cultivo. La regla vive en src/trabajoDeRaya.js; aquí sólo se enseña y se contesta.
import { useMemo, useState } from "react";
import { fmt, periodoCorto, sumarDinero } from "../calculos.js";
import { today } from "../inicial.js";
import { avisar } from "../avisar.js";
import { rotuloDeParcela, enUso } from "../facilidad.js";
import { cancelarEvento } from "../eventos.js";
import { catalogoEn } from "../actividades.js";
import { cultivoEn } from "../ciclos.js";
import { esCuadrilla } from "../porPersona.js";
import { decirTrabajoDeRaya, porDecirTrabajo, loMasHechoEsaSemana, trabajosDichos, DONDE_FUE } from "../trabajoDeRaya.js";

const enLista = (l, tope = 3) => (l.length > tope + 1 ? `${l.slice(0, tope).join(", ")} y ${l.length - tope} más` : l.join(", ").replace(/, ([^,]*)$/, " y $1"));

export function DondeTrabajaron({ data, add, upd, sello, abierta = false }) {
  const acts = data.costoRaya?.actividades, parcelas = data.parcelas || [], cultivos = data.cultivos || [];
  const grupos = useMemo(() => porDecirTrabajo(acts || []), [acts]), dichos = useMemo(() => trabajosDichos(data.eventos || []).reverse(), [data.eventos]);
  const actividades = useMemo(() => [...new Set(catalogoEn(data.eventos || [], today()).nombres())].sort((a, b) => a.localeCompare(b, "es")), [data.eventos]);
  const [ver, setVer] = useState(abierta), [todos, setTodos] = useState(false), [verDichos, setVerDichos] = useState(false), [f, setF] = useState({}), [listo, setListo] = useState("");
  if (!grupos.length && !dichos.length) return null;
  const nombreDe = (id) => parcelas.find(p => p.id === id)?.nombre || "una parcela", total = sumarDinero(grupos.map(g => g.monto));
  // Sin cultivo dicho, el costo va al que esa parcela tenía esos días: se dice cuál.
  const elDeAhi = (x) => x.cultivo || cultivoEn(data.siembras || [], x.parcelaId, x.hasta).cultivo || "";
  const comoFue = (x) => [x.actividad, x.donde === "parcela" ? `en ${nombreDe(x.parcelaId)}${elDeAhi(x) ? ` (${elDeAhi(x)})` : ""}` : x.donde === "cultivo" ? `de ${x.cultivo}` : x.donde === "bodega" ? `en la bodega${x.cultivo ? ` (${x.cultivo})` : ""}` : "general del rancho"].filter(Boolean).join(" ");
  const decir = (g, x) => {
    const r = decirTrabajoDeRaya({ nombre: g.nombre, desde: g.desde, hasta: g.hasta, ...x, ...sello() }); if (!r.ok) { avisar(r.dice); return; }
    add("eventos", r.evento); setF(y => ({ ...y, [g.clave]: undefined })); setListo(`${g.nombre || `${g.personas.length} personas`}, ${periodoCorto(g.desde, g.hasta)}: ${comoFue({ ...x, hasta: g.hasta })}.`);
  };
  const quitar = async (x) => { const e = (data.eventos || []).find(y => y.id === x.id); if (!e) return; const s = sello(), r = cancelarEvento(e, { motivo: "Se quitó lo dicho: vuelve a como venía en la hoja", quien: s.quien, cuando: s.cuando }); if (r.ok) { upd("eventos", r.evento); setListo(""); } else avisar(r.dice); };
  const deValor = (v) => { const [donde, k] = v.split(":"); return donde === "parcela" ? { donde, parcelaId: k, cultivo: "" } : { donde, parcelaId: "", cultivo: k || "" }; };
  return <div className="card" aria-label="¿Dónde trabajaron?" style={grupos.length ? { borderColor: "var(--gold)" } : undefined}>
    <button className="btn-ghost" style={{ width: "100%", textAlign: "left" }} aria-expanded={ver} onClick={() => setVer(v => !v)}><b>¿Dónde trabajaron?</b> {grupos.length ? `(${grupos.length} por decir · ${fmt(total)})` : "(todo dicho)"} <span aria-hidden="true">{ver ? "▾" : "▸"}</span></button>
    {ver && <>
      <div className="text-xs text-muted" style={{ margin: "4px 0 10px" }}>A esta gente se le pagó y la hoja no dice qué hizo o en dónde. Ya cuenta en el costo del rancho, pero no llega a ningún cultivo. Al decirlo se va solo a donde le toca; no cambia cuánto se pagó.</div>
      {listo && <div className="text-sm" role="status" style={{ color: "var(--safe)", marginTop: 6 }}>Quedó: {listo}</div>}
      {(todos ? grupos : grupos.slice(0, 6)).map(g => { const x = f[g.clave] || {}, pon = (k) => (e) => setF(y => ({ ...y, [g.clave]: { ...x, [k]: e.target.value } })), m = loMasHechoEsaSemana(acts, g.semana, g.actividad && g.actividad !== "varias" ? g.actividad : ""), quien = g.nombre || (g.personas.length === 1 ? g.personas[0] : `${g.personas.length} personas`), sinActividad = !g.actividad, uno = g.nombre ? !esCuadrilla(g.nombre) : g.personas.length === 1;
        return <div key={g.clave} style={{ borderTop: "1px solid var(--border-soft)", padding: "10px 0" }} aria-label={`${quien}, ${periodoCorto(g.desde, g.hasta)}`}>
          <div className="flex-b text-sm" style={{ gap: 10, alignItems: "flex-start" }}><span style={{ minWidth: 0 }}><b>{quien}</b><span className="text-xs text-muted"> · {periodoCorto(g.desde, g.hasta)}</span></span><b style={{ flex: "0 0 auto" }}>{fmt(g.monto)}</b></div>
          <div className="text-xs text-muted">{g.nombre ? <>La hoja dice: {enLista(g.escrito.map(t => `"${t}"`))}.{g.aparte ? ` Van con ella ${fmt(g.aparte)} de su flete y de quien la supervisó.` : ""}</> : <>{g.personas.length > 1 ? `${enLista(g.personas)}. ` : ""}{/descanso|falta/.test(g.porque) ? `Sus días dicen falta o descanso, y sí ${uno ? "cobró" : "cobraron"}.` : uno ? "Cobró y la hoja no trae qué hizo." : "Cobraron y la hoja no trae qué hicieron."}</>}</div>
          {m && (sinActividad ? m.de >= 10 : g.actividad !== "varias" && m.de >= 5) && <button className="btn btn-outline btn-sm" style={{ marginTop: 6, textAlign: "left", height: "auto", whiteSpace: "normal" }} onClick={() => decir(g, { actividad: sinActividad ? m.actividad : "", donde: m.donde, parcelaId: m.parcelaId, cultivo: m.cultivo })}>{sinActividad ? "Lo que más se hizo esa semana" : "Esa semana los demás lo hicieron así"}: {comoFue({ ...m, hasta: g.hasta })} ({m.dias} de {m.de} días). Fue eso</button>}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 200px), 1fr))", gap: 8, marginTop: 6 }}>
            {sinActividad && <select className="inp" aria-label={`Qué hizo ${quien}`} value={x.actividad || ""} onChange={pon("actividad")}><option value="">{uno ? "¿Qué hizo?" : "¿Qué hicieron?"}</option>{actividades.map(a => <option key={a}>{a}</option>)}</select>}
            <select className="inp" aria-label={`Dónde trabajó ${quien}`} value={x.donde || ""} onChange={pon("donde")}><option value="">¿Dónde?</option>
              <optgroup label={DONDE_FUE.parcela}>{enUso(parcelas).map(p => <option key={p.id} value={`parcela:${p.id}`}>{rotuloDeParcela(p, data.ranchos)}</option>)}</optgroup>
              <optgroup label={DONDE_FUE.cultivo}>{cultivos.map(c => <option key={c.id} value={`cultivo:${c.nombre}`}>{c.nombre}</option>)}</optgroup>
              <optgroup label={DONDE_FUE.bodega}>{cultivos.map(c => <option key={c.id} value={`bodega:${c.nombre}`}>Bodega: {c.nombre}</option>)}<option value="bodega:">Bodega, en general</option></optgroup>
              <option value="general:">{DONDE_FUE.general}</option></select>
          </div>
          {x.donde && (x.actividad || !sinActividad) && <button className="btn btn-accent btn-sm" style={{ marginTop: 6 }} aria-label={`Guardar dónde trabajó ${quien}`} onClick={() => decir(g, { actividad: x.actividad || "", ...deValor(x.donde) })}>Así fue</button>}
        </div>; })}
      {!todos && grupos.length > 6 && <button className="btn-ghost text-sm" style={{ padding: "8px 0" }} onClick={() => setTodos(true)}>Ver los {grupos.length - 6} que faltan</button>}
      {dichos.length > 0 && <><button className="btn-ghost text-sm" style={{ padding: "8px 0" }} aria-expanded={verDichos} onClick={() => setVerDichos(v => !v)}>{dichos.length === 1 ? "1 ya dicho" : `${dichos.length} ya dichos`} {verDichos ? "▾" : "▸"}</button>
        {verDichos && dichos.map(x => <div key={x.id} className="text-sm" style={{ borderTop: "1px solid var(--border-soft)", padding: "6px 0", display: "flex", gap: 8, alignItems: "center" }}><span style={{ flex: 1, minWidth: 0 }}>{x.escrito || "Los que no traen sus días"} · {periodoCorto(x.desde, x.hasta)}<div className="text-xs text-muted">{comoFue(x)} · lo dijo {x.quien}</div></span><button className="btn-ghost" style={{ minHeight: 40 }} aria-label={`Quitar lo dicho de ${x.escrito || "los que no traen sus días"}, ${periodoCorto(x.desde, x.hasta)}`} onClick={() => quitar(x)}>Quitar</button></div>)}</>}
    </>}
  </div>;
}

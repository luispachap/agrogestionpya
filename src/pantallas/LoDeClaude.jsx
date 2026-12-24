// LO DE CLAUDE (Luis, 24 dic: «se me ocurre ponerte algo en la aplicación para que yo pueda meterle lo que tú me des… pero sólo
// para mí, ¿eh?»). Se pega aquí el texto que Claude dio en el chat, la app dice renglón por renglón qué va a quedar y cómo quedan
// las cuentas, y nada entra hasta que se aprueba. Se puede deshacer completo. Reglas en src/paquete.js; quién la ve, en
// `puedeMeterPaquetes` (src/acceso.js): sólo esa cuenta. No sale en el menú, el buscador ni las ayudas de nadie más.
import { useEffect, useMemo, useRef, useState } from "react";
import { pedirTexto } from "../avisar.js";
import { fmt, fechaCorta } from "../calculos.js";
import { loQueSeDebe } from "../deudas.js";
import { normalizeData } from "../normalizar.js";
import { leerPaquete, revisarPaquete, meterPaquete, deshacerPaquete, paquetesMetidos, loQueMetio, contarleAClaude, aplicarA, aniosQueToca } from "../paquete.js";
import { today, quienDe, puedeOp, resultadoDe, flujoDe } from "../piezas.jsx";

const n = (x, uno, varios) => `${x} ${x === 1 ? uno : varios}`;
const COMO = { lista: ["Va a entrar", "var(--safe)"], ya: ["Ya está", "var(--muted)"], parecida: ["Se parece a algo que ya está", "var(--gold)"], mal: ["No se puede", "var(--red)"], espera: ["Bajando", "var(--gold)"] };
// Las cuentas de un año, para enseñar cómo quedan antes de aprobar.
function cuentasDelAnio(d, a) {
  const p = { desde: `${a}-01-01`, hasta: `${a}-12-31` }, r = resultadoDe(d, p), f = flujoDe(d, p);
  return { ingresos: r.ingresos, costos: r.egresos, resultado: r.utilidad, entro: f.ingresos, salio: f.egresos, debe: loQueSeDebe(d.creditos).total };
}
const RENGLONES = [["ingresos", "Ingresos del año"], ["costos", "Costos del año"], ["resultado", "Resultado del año"], ["entro", "Dinero que entró"], ["salio", "Dinero que salió"], ["debe", "Lo que se debe"]];

function ComoQuedan({ data, crudos, ops }) {
  const [c, setC] = useState(null), anios = useMemo(() => aniosQueToca(ops, today()), [ops]);
  // Rehacer las cuentas con lo del paquete tarda un poco en el teléfono: se hace después de pintar, y sólo la última vez que se pida.
  useEffect(() => { setC(null); if (!ops.length) return; const t = setTimeout(() => { try { const luego = normalizeData(aplicarA(crudos, ops)); setC({ de: anios.map(a => ({ a, hoy: cuentasDelAnio(data, a), queda: cuentasDelAnio(luego, a) })) }); } catch { setC({ falla: true }); } }, 350); return () => clearTimeout(t); }, [data, crudos, ops, anios]);
  if (!ops.length) return null;
  const cambian = (x) => RENGLONES.filter(([k]) => Math.abs(x.hoy[k] - x.queda[k]) > 0.004);
  return <>{anios.map(a => { const x = c?.de?.find(y => y.a === a), son = x ? cambian(x) : []; return <div key={a} className="card" aria-label={`Cómo quedan las cuentas de ${a}`}><div className="card-title">Cómo quedan las cuentas de {a}</div>
    {!c ? <div className="text-sm text-muted" role="status">Haciendo la cuenta…</div> : !x ? <div className="text-sm" style={{ color: "var(--gold)" }}>No se pudo hacer la cuenta de antes y después. Lo de arriba sí dice qué va a entrar.</div>
      : !son.length ? <div className="text-sm text-muted">Esto no mueve ninguna cuenta de dinero.</div>
      : son.map(([k, t]) => <div key={k} className="flex-b text-sm" style={{ gap: 10, padding: "4px 0", borderTop: "1px solid var(--border-soft)" }}><span style={{ minWidth: 0 }}>{t}</span><span style={{ textAlign: "right" }}><span className="text-xs text-muted">{fmt(x.hoy[k])} → </span><b>{fmt(x.queda[k])}</b></span></div>)}
  </div>; })}</>;
}

function LoDeClaude({ data, crudos, add, upd, del, anotar, bajar, session, onClose }) {
  const [texto, setTexto] = useState(""), [sin, setSin] = useState(() => new Set()), [con, setCon] = useState(() => new Map()), [dice, setDice] = useState(""), [hecho, setHecho] = useState(null), [abierto, setAbierto] = useState(null);
  const ocupado = useRef(false), quien = useMemo(() => quienDe(session), [session]);
  const paquete = useMemo(() => (texto.trim() ? leerPaquete(texto) : null), [texto]);
  const ctx = (d) => ({ data: d, quien, hoy: today(), cuando: new Date().toISOString(), permitido: puedeOp, sin, con });
  const rev = useMemo(() => (paquete?.ok ? revisarPaquete(paquete, { data, quien, hoy: today(), cuando: new Date().toISOString(), permitido: puedeOp, sin, con }) : null), [paquete, data, quien, sin, con]);
  // Entró desde otro aparato y éste no lo acaba de bajar: se baja ya, sin esperar los cinco minutos.
  const falta = !!rev?.esperan; useEffect(() => { if (falta) bajar?.(); }, [falta, bajar]);
  const metidos = useMemo(() => paquetesMetidos(data.eventos || []), [data.eventos]);
  // Lo que se acaba de meter se comprueba contra lo que la app YA tiene, no contra lo que se quiso guardar.
  const quedo = useMemo(() => (hecho ? revisarPaquete(hecho.paquete, { data, quien, hoy: today(), cuando: new Date().toISOString(), permitido: puedeOp }).renglones.filter(r => hecho.renglones.has(r.n) && r.estado === "ya").length : 0), [hecho, data, quien]);
  const poner = (t) => { setTexto(t); setSin(new Set()); setCon(new Map()); setDice(""); if (t.trim()) setHecho(null); };
  const pegar = async () => { try { const t = await navigator.clipboard.readText(); if (t.trim()) poner(t); else setDice("No hay nada copiado."); } catch { setDice("El teléfono no dejó leer lo copiado: deja el dedo en el cuadro y escoge Pegar."); } };
  const alternar = (num) => setSin(s => { const x = new Set(s); if (!x.delete(num)) x.add(num); return x; });
  // De lo que se parece a algo que ya está, Luis dice: no meterlo (así empieza), que es el mismo (se ligan) o que es otro.
  const decir = (num, que) => setCon(s => { const x = new Map(s); if (que) x.set(num, que); else x.delete(num); return x; });
  const meter = () => {
    if (ocupado.current) return; ocupado.current = true;
    const r = meterPaquete(paquete, ctx(data)); if (!r.ok) { setDice(r.dice); ocupado.current = false; return; }
    for (const o of r.ops) (o.tipo === "add" ? add : upd)(o.sec, o.item);
    for (const b of r.bitacora) anotar(b.accion, b.sec, b.registro, { motivo: b.motivo });
    setHecho({ paquete, renglones: new Set(r.renglones.filter(x => x.entra).map(x => x.n)) }); setTexto(""); setSin(new Set()); setCon(new Map()); setDice(""); setAbierto(r.evento.id); window.scrollTo(0, 0); ocupado.current = false;
  };
  const deshacer = async (p) => {
    const motivo = await pedirTexto(`¿Por qué se deshace "${p.titulo}"? El dinero no se borra: queda cancelado con tu nombre y el motivo.`, "Me equivoqué"); if (motivo == null) return;
    const r = deshacerPaquete(p.evento, { data, quien, cuando: new Date().toISOString(), motivo }); if (!r.ok) { setDice(r.dice); return; }
    for (const o of r.ops) { if (o.tipo === "del") del(o.sec, o.id); else upd(o.sec, o.item); }
    for (const b of r.bitacora) anotar(b.accion, b.sec, b.registro, b.accion === "reactivo" ? { motivoOriginal: b.motivo } : { motivo: b.motivo });
    setHecho(null); setDice(`Se deshizo "${p.titulo}".${r.quedan.length ? ` Esto se quedó: ${r.quedan.join(" ")}` : ""}`); window.scrollTo(0, 0);
  };
  const copiar = async (p) => { try { await navigator.clipboard.writeText(contarleAClaude(p, data)); setDice("Copiado: pégaselo a Claude en el chat."); } catch { setDice("El teléfono no dejó copiar."); } };

  return (
    <div>
      <div className="top-bar"><button className="btn-ghost" onClick={onClose} aria-label="Regresar">‹</button><h2>Lo de Claude</h2></div>
      <div className="section-pad">
        {dice && <div className="card" role="status" style={{ borderColor: "var(--gold)" }}><div className="text-sm">{dice}</div></div>}
        {hecho && <div className="card" role="status" style={{ borderColor: "var(--green)" }}><div className="card-title">Listo: {n(hecho.renglones.size, "cosa entró", "cosas entraron")}</div>
          <div className="text-sm">{quedo === hecho.renglones.size ? `Comprobado: ${quedo === 1 ? "ya está en la app" : `las ${quedo} ya están en la app`}, y cuentan en sus pantallas.` : `Ojo: de ${hecho.renglones.size} la app encuentra ${quedo}. Dile a Claude.`}</div></div>}

        {!paquete?.ok && <div className="card">
          <div className="card-title">Pega aquí lo que te dio Claude</div>
          <div className="text-xs text-muted" style={{ marginBottom: 8 }}>Nada entra hasta que lo apruebes: primero ves renglón por renglón qué va a quedar. Esta pantalla sólo sale con tu cuenta.</div>
          <textarea className="inp" aria-label="Lo que te dio Claude" rows={5} spellCheck={false} autoCapitalize="off" autoCorrect="off" value={texto} onChange={e => poner(e.target.value)} placeholder="AGROGESTION 1 | paquete: …" style={{ fontFamily: "monospace", fontSize: 12, resize: "vertical" }} />
          {paquete && <div className="text-sm" role="alert" style={{ color: "var(--red)", marginTop: 6 }}>{paquete.dice}</div>}
          <div className="gap-row" style={{ marginTop: 8 }}>
            <button className="btn btn-accent" onClick={pegar}>Pegar lo copiado</button>
            <label className="btn btn-outline" style={{ textAlign: "center", cursor: "pointer" }}>Abrir un archivo<input type="file" accept=".txt,text/plain" aria-label="Abrir el archivo de Claude" style={{ display: "none" }} onChange={async e => { const f = e.target.files?.[0]; e.target.value = ""; if (f) poner(await f.text()); }} /></label>
          </div>
        </div>}

        {rev && <>
          <div className="card" aria-label="El paquete"><div className="flex-b" style={{ alignItems: "flex-start", gap: 10 }}><div style={{ minWidth: 0 }}><div className="card-title" style={{ marginBottom: 2 }}>{paquete.titulo}</div>
            <div className="text-sm text-muted">{[rev.listos && n(rev.listos, "renglón va a entrar", "renglones van a entrar"), rev.ya && n(rev.ya, "ya estaba", "ya estaban"), rev.parecidos && n(rev.parecidos, "se parece a algo que ya está", "se parecen a algo que ya está"), rev.esperan && n(rev.esperan, "está bajando de la nube", "están bajando de la nube"), rev.malos && n(rev.malos, "no se puede", "no se pueden")].filter(Boolean).join(" · ")}</div></div>
            <button className="acc-link" style={{ flex: "0 0 auto" }} onClick={() => poner("")}>Quitar</button></div>
            {paquete.aviso && <div className="text-sm" role="alert" style={{ color: "var(--gold)", marginTop: 6 }}>{paquete.aviso}</div>}</div>
          <div className="card" aria-label="Qué va a quedar">{rev.renglones.map((r, i) => { const [t, color] = COMO[r.estado], elige = r.estado === "lista", id = `cl-${r.n}`;
            return <div key={r.n} style={{ display: "flex", gap: 10, padding: "10px 0", borderTop: i ? "1px solid var(--border-soft)" : 0 }} data-estado={r.estado}>
              {elige ? <input id={id} type="checkbox" checked={r.entra} onChange={() => alternar(r.n)} aria-label={`Meter el renglón ${r.n}`} style={{ width: 22, height: 22, flex: "0 0 auto", marginTop: 2, accentColor: "var(--accent)" }} /> : <span aria-hidden="true" style={{ width: 22, flex: "0 0 auto", textAlign: "center", color, fontWeight: 700 }}>{{ ya: "✓", parecida: "?", mal: "✕", espera: "…" }[r.estado]}</span>}
              <div style={{ minWidth: 0, flex: 1 }}>
                <label htmlFor={elige ? id : undefined} style={{ display: "block", opacity: elige && !r.entra ? 0.6 : 1 }}>
                  <div className="text-xs" style={{ color, fontWeight: 700 }}>{r.n}. {r.nombre} · {t}</div>
                  <div className="text-sm" style={{ overflowWrap: "anywhere" }}>{r.dice}</div>
                  {r.porque && <div className="text-xs" style={{ color, marginTop: 2, overflowWrap: "anywhere" }}>{r.porque}</div>}
                  {r.avisos.map(a => <div key={a} className="text-xs" style={{ color: "var(--gold)", marginTop: 2 }}>{a}</div>)}
                </label>
                {r.opciones && <div role="radiogroup" aria-label={`Qué hacer con el renglón ${r.n}`} style={{ marginTop: 6 }}>{[["", "No meterlo"], ...(r.opciones.mismo ? [["mismo", r.opciones.mismo]] : []), ["otro", r.opciones.otro]].map(([que, dice_]) => <label key={que} className="text-sm" style={{ display: "flex", gap: 8, alignItems: "flex-start", padding: "7px 0", cursor: "pointer" }}><input type="radio" name={id} checked={(r.dijo || "") === que} onChange={() => decir(r.n, que)} style={{ width: 20, height: 20, flex: "0 0 auto", margin: 0, accentColor: "var(--accent)" }} /><span style={{ minWidth: 0 }}>{dice_}</span></label>)}</div>}
              </div></div>; })}</div>
          <ComoQuedan data={data} crudos={crudos} ops={rev.ops} />
          <button className="btn btn-accent" disabled={!rev.entran} onClick={meter}>{rev.entran ? `Meter ${n(rev.entran, "cosa", "cosas")}` : "No hay nada que meter"}</button>
        </>}

        {metidos.length > 0 && <div className="card" style={{ marginTop: 14 }} aria-label="Lo que ya metiste"><div className="card-title">Lo que ya metiste</div>
          {metidos.map((p, i) => { const ve = abierto === p.evento.id; return <div key={p.evento.id} style={{ borderTop: i ? "1px solid var(--border-soft)" : 0, padding: "8px 0" }}>
            <button className="acc-link" aria-expanded={ve} style={{ padding: 0, textAlign: "left", width: "100%", color: "inherit" }} onClick={() => setAbierto(ve ? null : p.evento.id)}><div className="text-sm"><b>{p.titulo}</b></div><div className="text-xs text-muted">{fechaCorta(p.fecha)} · {n(p.renglones, "cosa", "cosas")} · {ve ? "cerrar" : "ver"}</div></button>
            {ve && <div style={{ marginTop: 6 }}>{loQueMetio(p.evento, data).map(d => <div key={d.renglon} className="text-xs text-muted" style={{ padding: "3px 0", overflowWrap: "anywhere", textDecoration: d.cancelado ? "line-through" : "none" }}>{d.renglon}. {d.dice}{d.cancelado ? " (ya está cancelado)" : ""}</div>)}
              <div className="gap-row" style={{ marginTop: 8 }}><button className="btn btn-outline btn-sm" onClick={() => copiar(p)}>Copiar para Claude</button><button className="btn btn-danger btn-sm" onClick={() => deshacer(p)}>Deshacer todo</button></div></div>}
          </div>; })}</div>}
      </div>
    </div>
  );
}

export default LoDeClaude;

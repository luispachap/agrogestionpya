// EL AGUINALDO DE TODOS, EN UNA HOJA (src/aguinaldo.js). Sale arriba en Pagos al personal → Prestaciones, de noviembre a
// febrero. Enseña cuánto le toca a cada quien con su cuenta; se deja dicho, se registra pagado y se imprime para que firmen.
// No decide la cifra ni paga nada sola.
import { useMemo, useState } from "react";
import { fmt, sumarDinero, diaConNombre, nombreDelProveedor } from "../calculos.js";
import { anioDelAguinaldo, hojaDeAguinaldo, decirAguinaldo, pagarAguinaldo, hojaParaFirmar } from "../aguinaldo.js";
import { aguinaldoEnLaHoja, registrarDeLaHoja } from "../aguinaldoDeHoja.js";
import { ligarPersonaDeRaya } from "../costoRaya.js";
import { archivosPorCompletar } from "../historicoLotes.js";
import { avisar } from "../avisar.js";
import { today, quienDe, seOfrece, puedeOp, HojaPdf, calcProyeccionSemanal } from "../piezas.jsx";
import { loQueHayQuePagar } from "../vigilancia.js";
import { loDemasPorEntregar } from "../semanaDePago.js";

const n2 = (x) => Number(x).toLocaleString("es-MX", { maximumFractionDigits: 2 });
const cuantas = (k) => `${k} persona${k === 1 ? "" : "s"}`;
export const aguinaldoEn = (data, hoy, corte) => {
  const anio = anioDelAguinaldo(hoy), pr = data.prestaciones; if (!anio || !pr?.cuentas?.length) return null;
  const personas = [...(data.trabajadores || []), ...(data.encargados || [])];
  return hojaDeAguinaldo({ anio, ...(corte ? { corte } : {}), personas, dicho: aguinaldoEnLaHoja(data.eventos || [], anio, { personas }), cuentas: pr.cuentas, eventos: data.eventos || [], reglas: pr.reglas, remuneraciones: pr.remuneraciones });
};

// Lo que hay que pagar esta semana, para ¿Alcanza? y el inicio de Finanzas: la misma lista en los dos (24 dic).
export const loDeEstaSemana = (data) => loQueHayQuePagar({ raya: calcProyeccionSemanal(data), demas: loDemasPorEntregar(data, today()), aguinaldo: aguinaldoEn(data, today()), creditos: data.creditos || [], nombreDe: (c) => nombreDelProveedor(c, data.proveedores) });

// Lo que la hoja de la semana dice que se dio y nadie ha registrado. `salio`: lo que de verdad se entregó (sin lo descontado de lo que
// debían ni lo que la hoja deja pendiente); eso ya está en el flujo. Lo dicen Finanzas → Resultados e Importar documentos (23 dic).
export const aguinaldoPorRegistrar = (data, hoy = today()) => { const h = aguinaldoEn(data, hoy), p = h?.porRegistrar; return p?.filas.length ? { cuantas: p.filas.length, total: p.total, salio: sumarDinero(p.filas.filter(x => !x.d.pendiente).map(x => x.d.neto)), fecha: h.dicho.fecha, anio: h.anio } : null; };

export function AguinaldoDeTodos({ data, add, session, abierto = false, onNav }) {
  const hoy = today(), puedeDecir = seOfrece(session, "determinar_prestaciones"), puedePagar = seOfrece(session, "autorizar_pagos");
  const [ver, setVer] = useState(abierto), [corte, setCorte] = useState(""), [montos, setMontos] = useState({}), [corregir, setCorregir] = useState(false);
  const [pago, setPago] = useState(null);        // { dia, medio, foto, ids }
  const [dice, setDice] = useState(""), [hoja, setHoja] = useState(null);
  const h = useMemo(() => aguinaldoEn(data, hoy, corte), [data, hoy, corte]);
  if (!h || !h.filas.length) return null;
  const { anio } = h, listo = !h.sinDecir.length && !h.porPagar.length, tarde = hoy > h.limite;
  const valor = (f) => (f.det ? f.monto : montos[f.id] !== undefined && montos[f.id] !== "" ? Number(montos[f.id]) || 0 : f.deHoja?.monto ?? f.propuesto ?? 0);
  const total = sumarDinero(h.filas.map(valor)), queDeben = (f) => (f.det ? f.falta : valor(f));
  const sello = () => ({ quien: quienDe(session), cuando: new Date().toISOString(), autorizo: session.nombre || "", eventos: data.eventos || [] });
  const guardar = (r, texto) => { if (!r.ok) { setDice(r.dice); return; } r.eventos.forEach(e => add("eventos", e)); setDice(""); setPago(null); setCorregir(false); setMontos({}); avisar(texto(r) + (r.sin?.length ? ` Falta decir cuánto es el de ${r.sin.join(", ")}.` : "")); };
  const decir = () => guardar(decirAguinaldo({ filas: h.filas, montos, anio, corte: h.corte, permitido: puedeOp("determinar_prestaciones"), fecha: hoy, ...sello() }), r => `Quedó dicho el aguinaldo de ${cuantas(r.personas)}: ${fmt(r.total)}. Todavía sale por pagar.`);
  // Lo que trae la hoja de la semana, de un toque: a cada quien lo suyo, con la fecha de esa hoja y por donde se le dio.
  const comoLaHoja = () => guardar(registrarDeLaHoja({ h, dicho: h.dicho, permitidoDeterminar: puedeOp("determinar_prestaciones"), permitidoPagar: puedeOp("autorizar_pagos"), hoy, azar: Math.random(), ...sello() }),
    r => `Quedó registrado el aguinaldo de ${cuantas(r.personas)} como viene en la hoja: ${fmt(r.total)}.${r.porPagar.length ? ` Falta entregarle a ${r.porPagar.join(" y a ")}.` : ""}${r.sinReconocer.length ? ` No se encontró en la app a ${r.sinReconocer.join(", ")}.` : ""}`);
  // Un nombre de la hoja que la app no conoce («Alfredo», que aquí es Toquis): queda dicho para esto y para toda la raya.
  const quienEs = (nombre, trabajadorId) => { const r = ligarPersonaDeRaya({ nombre, trabajadorId, trabajadores: [...(data.trabajadores || []), ...(data.encargados || [])], quien: quienDe(session), cuando: new Date().toISOString(), fecha: hoy }); if (r.ok) { add("eventos", r.evento); setDice(""); } else setDice(r.dice); };
  const abrirPago = () => { setPago({ dia: hoy, medio: "", foto: null, ids: new Set(h.filas.filter(f => queDeben(f) > 0).map(f => f.id)) }); setDice(""); };
  const pagar = () => guardar(pagarAguinaldo({ hoja: h, ids: pago.ids, montos, dia: pago.dia, hoy, medio: pago.medio, comprobante: pago.foto, permitidoDeterminar: puedeOp("determinar_prestaciones"), permitidoPagar: puedeOp("autorizar_pagos"), ...sello() }), r => `Quedó pagado el aguinaldo de ${cuantas(r.personas)}: ${fmt(r.total)}${pago.medio === "transferencia" ? " por transferencia" : " en efectivo"}.`);
  const marcados = pago ? h.filas.filter(f => pago.ids.has(f.id) && queDeben(f) > 0) : [];
  const marcar = (id) => setPago(p => { const s = new Set(p.ids); if (s.has(id)) s.delete(id); else s.add(id); return { ...p, ids: s }; });
  const leer = (e) => { const x = e.target.files?.[0]; if (!x) return; const fr = new FileReader(); fr.onload = () => setPago(p => p && ({ ...p, foto: fr.result })); fr.readAsDataURL(x); };
  return (
    <div className="card" role="region" aria-label={`Aguinaldo de ${anio}`} style={listo ? undefined : { borderColor: "var(--gold)" }}>
      <div className="flex-b" style={{ gap: 8 }}><div className="card-title" style={{ marginBottom: 0 }}>Aguinaldo de {anio}</div><b>{fmt(total)}</b></div>
      <div className="text-sm" style={{ margin: "6px 0" }}>{listo ? `A ${h.filas.length === 1 ? "la persona que le toca" : `las ${h.filas.length} personas`} ya se le${h.filas.length === 1 ? "" : "s"} pagó.`
        : h.sinDecir.length ? `${h.sinDecir.length === h.filas.length ? "Aquí no está registrado el de nadie" : `Falta el de ${cuantas(h.sinDecir.length)}`}${h.porPagar.length ? `, y a ${cuantas(h.porPagar.length)} se le${h.porPagar.length === 1 ? "" : "s"} debe${h.porPagar.length === 1 ? "" : "n"} ${fmt(h.falta)}` : ""}.`
        : `Ya está dicho cuánto es; faltan por pagar ${fmt(h.falta)} a ${cuantas(h.porPagar.length)}.`}</div>
      {!h.dicho && !listo && session.role === "admin" && archivosPorCompletar(data.eventos || []).length > 0 && <div className="text-sm" style={{ border: "1px solid var(--accent)", borderRadius: 12, padding: 12, margin: "8px 0" }}>
        <b>La bitácora de nómina que subiste trae el aguinaldo que se dio.</b> Mete primero lo que le falta y aquí sale lo de cada quien, en vez de los quince días de ley.
        {onNav && <button className="btn btn-accent" style={{ width: "100%", marginTop: 8 }} onClick={() => onNav("importar")}>Ir a meterlo</button>}
      </div>}
      {h.porRegistrar.filas.length > 0 && <div className="text-sm" role="group" aria-label="Lo que trae la hoja de la semana" style={{ border: "1px solid var(--accent)", borderRadius: 12, padding: 12, margin: "8px 0" }}>
        <b>La hoja del {diaConNombre(h.dicho.fecha)} ya trae lo que se dio: {fmt(h.porRegistrar.total)} a {cuantas(h.porRegistrar.filas.length)}.</b>
        <div className="text-xs text-muted" style={{ marginTop: 4 }}>{[h.dicho.descontado > 0 ? `Se les descontaron ${fmt(h.dicho.descontado)} que debían (eso no es dinero que salió)` : "", h.dicho.pendientes.length ? `la hoja deja pendiente${h.dicho.pendientes.length === 1 ? "" : "s"} a ${h.dicho.pendientes.map(p => p.nombre).join(" y ")}` : "", h.porRegistrar.sinReconocer.length ? `${h.porRegistrar.sinReconocer.length === 1 ? "a una persona no la conozco" : `a ${h.porRegistrar.sinReconocer.length} no las conozco`} con ese nombre: di quién es` : ""].filter(Boolean).join("; ")}{h.dicho.descontado > 0 || h.dicho.pendientes.length || h.porRegistrar.sinReconocer.length ? "." : ""}</div>
        {h.porRegistrar.sinReconocer.map(n => <label key={n} className="text-sm" style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 8 }}><span style={{ flex: 1 }}>¿Quién es {n}?</span>
          <select className="inp" aria-label={`Quién es ${n} en la app`} style={{ width: 170, marginBottom: 0 }} value="" onChange={e => e.target.value && quienEs(n, e.target.value)}><option value="">Escógelo</option>{h.filas.filter(f => !f.det && !f.deHoja).map(f => <option key={f.id} value={f.id}>{f.nombre}</option>)}</select></label>)}
        {puedeDecir && puedePagar ? <button className="btn btn-accent" style={{ width: "100%", marginTop: 8 }} onClick={comoLaHoja}>Registrarlo como viene en la hoja</button> : <div className="text-xs text-muted" style={{ marginTop: 6 }}>Lo registra un administrador.</div>}
      </div>}
      {!listo && <div className="text-xs" style={{ color: tarde ? "var(--gold)" : "var(--text-muted)", marginBottom: 6 }}>La ley pide pagarlo antes del 20 de diciembre: 15 días de salario por lo menos, o su parte si entró este año (LFT, art. 87).{tarde ? " Si ya se pagó, regístralo con el día en que se pagó." : ""}</div>}
      <button className="btn btn-outline btn-sm" aria-expanded={ver} onClick={() => setVer(v => !v)}>{ver ? "Cerrar la hoja" : "Abrir la hoja"}</button>
      {ver && <div style={{ marginTop: 10 }}>
        {h.sinDecir.length > 0 && !pago && <div className="form-group"><label className="form-label" htmlFor="ag-corte">Se cuentan sus días hasta el</label>
          <input id="ag-corte" type="date" className="inp" min={`${anio}-12-01`} max={`${anio}-12-31`} value={h.corte} onChange={e => setCorte(e.target.value || "")} /></div>}
        {h.filas.map(f => (
          <div key={f.id} style={{ borderTop: "1px solid var(--border-soft)", padding: "8px 0", display: "flex", gap: 10, alignItems: "center" }}>
            {pago && (queDeben(f) > 0 || !f.det) && <input type="checkbox" aria-label={`Se le pagó a ${f.nombre}`} checked={pago.ids.has(f.id)} onChange={() => marcar(f.id)} style={{ width: 22, height: 22, flex: "0 0 auto" }} />}
            <div style={{ flex: 1, minWidth: 0 }}>
              <div className="text-sm font-bold" style={{ overflowWrap: "anywhere" }}>{f.nombre}</div>
              <div className="text-xs text-muted">{f.det ? (f.falta > 0 ? `Dicho${f.pagado > 0 ? ` · se le han dado ${fmt(f.pagado)}` : ""} · se le deben ${fmt(f.falta)}` : `Pagado${f.pagos.length ? ` el ${diaConNombre(f.pagos[f.pagos.length - 1].fecha)}` : ""}`) : f.deHoja ? `La hoja: ${[f.deHoja.transferencia > 0 ? `${fmt(f.deHoja.transferencia)} por transferencia` : "", f.deHoja.efectivo > 0 ? `${fmt(f.deHoja.efectivo)} en efectivo` : "", f.deHoja.descontado > 0 ? `${fmt(f.deHoja.descontado)} descontado de lo que debía` : ""].filter(Boolean).join(" · ")}${f.deHoja.pendiente ? " · pendiente de pago" : ""}${f.propuesto != null ? ` (por ley, ${fmt(f.propuesto)})` : ""}` : f.propuesto != null ? `${n2(f.dias)} días × ${fmt(f.base)}` : f.porque}{f.porValidar ? " · por validar" : ""}</div>
              {f.revisar && !f.det && <div className="text-xs" style={{ color: "var(--gold)" }}>Por revisar: {f.revisar}</div>}
              {!f.det && f.propuesto != null && valor(f) < f.propuesto - 0.004 && <div className="text-xs" style={{ color: "var(--gold)" }}>Es menos de lo que le toca ({fmt(f.propuesto)}).</div>}
            </div>
            {!f.det && (corregir || (f.propuesto == null && !f.deHoja)) ? <input className="inp" type="number" inputMode="decimal" aria-label={`Aguinaldo de ${f.nombre}`} placeholder={f.deHoja ? String(f.deHoja.monto) : f.propuesto != null ? String(f.propuesto) : "$"} value={montos[f.id] ?? ""} onChange={e => setMontos(m => ({ ...m, [f.id]: e.target.value }))} style={{ width: 118, marginBottom: 0, flex: "0 0 auto" }} />
              : <b className="text-sm" style={{ flex: "0 0 auto" }}>{fmt(valor(f))}</b>}
          </div>))}
        <div className="flex-b" style={{ borderTop: "1px solid var(--border-soft)", padding: "10px 0" }}><b>Total</b><b>{fmt(total)}</b></div>
        {pago && <div style={{ marginBottom: 10 }}>
          <div className="form-group"><label className="form-label" htmlFor="ag-dia">Qué día se les pagó</label><input id="ag-dia" type="date" className="inp" max={hoy} value={pago.dia} onChange={e => setPago(p => ({ ...p, dia: e.target.value }))} /></div>
          <div className="form-label">Con qué</div>
          <div style={{ display: "flex", gap: 8, marginBottom: 8 }}>{[["transferencia", "Transferencia"], ["efectivo", "Efectivo"]].map(([k, t]) => <button key={k} className={`btn btn-sm ${pago.medio === k ? "btn-accent" : "btn-outline"}`} style={{ flex: 1 }} aria-pressed={pago.medio === k} onClick={() => setPago(p => ({ ...p, medio: k }))}>{t}</button>)}</div>
          <div className="text-xs text-muted" style={{ marginBottom: 8 }}>Si a unos fue por transferencia y a otros en efectivo, desmarca a los otros y regístralos después.</div>
          <label className="btn btn-outline btn-sm" style={{ display: "block", textAlign: "center", cursor: "pointer" }}>{pago.foto ? "La foto de la lista firmada está lista" : "Subir la foto de la lista firmada (si ya la tienes)"}<input type="file" accept="image/*,application/pdf" aria-label="Foto de la lista de aguinaldo firmada" onChange={leer} style={{ display: "none" }} /></label>
        </div>}
        {dice && <div role="alert" className="text-sm" style={{ color: "var(--red)", marginBottom: 8 }}>{dice}</div>}
        {pago ? <div style={{ display: "flex", gap: 8 }}><button className="btn btn-outline" style={{ flex: 1 }} onClick={() => { setPago(null); setDice(""); }}>No</button><button className="btn btn-accent" style={{ flex: 2 }} disabled={!marcados.length} onClick={pagar}>Registrar el pago de {marcados.length}: {fmt(sumarDinero(marcados.map(queDeben)))}</button></div>
          : <>
            {!listo && puedePagar && (puedeDecir || h.porPagar.length > 0) && <button className="btn btn-accent" style={{ width: "100%", marginBottom: 8 }} onClick={abrirPago}>Ya se les pagó</button>}
            {h.sinDecir.length > 0 && puedeDecir && <button className="btn btn-outline" style={{ width: "100%", marginBottom: 8 }} onClick={decir}>Todavía no: sólo dejar dicho cuánto es</button>}
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}><button className="btn btn-outline btn-sm" style={{ flex: 1, width: "auto" }} onClick={() => setHoja(hojaParaFirmar({ ...h, total, filas: h.filas.map(f => ({ ...f, monto: valor(f) })) }))}>Lista para firmar</button>
              {h.sinDecir.some(f => f.propuesto != null) && puedeDecir && <button className="btn btn-outline btn-sm" style={{ flex: 1, width: "auto" }} aria-pressed={corregir} onClick={() => setCorregir(v => !v)}>{corregir ? "Listo, así queda" : "Corregir un importe"}</button>}</div>
            {!puedeDecir && !puedePagar && <div className="text-xs text-muted">Lo registra un administrador.</div>}
          </>}
        {h.salieron.length > 0 && <div className="text-xs" style={{ marginTop: 8 }} role="note" aria-label="Quien salió este año">A quien salió durante el año también le toca su parte (LFT, art. 87): {h.salieron.join(", ")}. Va en su finiquito: abajo, en su tarjeta, «Dar de baja».</div>}
        <div className="text-xs text-muted" style={{ marginTop: 8 }}>Es el importe antes de retenciones. El CFDI de nómina lo lleva contabilidad; esto no lo sustituye.</div>
      </div>}
      {hoja && <HojaPdf hoja={hoja} quien={session.nombre} onCerrar={() => setHoja(null)} />}
    </div>
  );
}

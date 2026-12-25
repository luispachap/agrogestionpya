// La pantalla «SociosYBolsas» y lo que sólo ella usa. Salió de App.jsx TAL CUAL (etapa 3 de docs/PARTIR-APP.md): se baja hasta
// que se abre (src/perezosa.jsx). Lo que comparte con otras pantallas lo trae de ../piezas.jsx.
import { avisar } from "../avisar.js";
import { useMemo, useState } from "react";
import { queFaltaDecir, deudasSinBolsa, conSuBolsa, libroDelRancho, cuentaCorriente, proponerDestino, comprobantesPorTitular, TIPOS_BOLSA } from "../socios.js";
import { fmt, sumarDinero, vivos, fechaDicha, nombreDelProveedor, enPlural } from "../calculos";
import { esConsumoDeAlmacen } from "../resultado.js";
import { dineroDe, YMas } from "../piezas.jsx";

/* ════════════ VARIOS RFC, UNA SOLA EMPRESA ════════════ */
/* Fiscalmente son personas distintas. Económicamente es UN SOLO NEGOCIO.

   Migue paga al proveedor con su tarjeta personal: es gasto del rancho, y el
   rancho le queda debiendo a Migue. Un cliente deposita en la cuenta de
   Rodolfo: es ingreso del rancho, aunque esté a nombre del papá.

   La cuenta corriente entre socios es la función que evita pleitos entre
   hermanos. Y la regla que la sostiene: la app NO decide qué es del rancho y
   qué es personal. Propone, dice en qué se basa, y espera un sí. */

function SociosYBolsas({ data, add, upd, session, onClose }) {
  const [tab, setTab] = useState("cuenta");
  const [showT, setShowT] = useState(false);
  const [showB, setShowB] = useState(false);
  const [formT, setFormT] = useState({ nombre: "", rfc: "" });
  const [formB, setFormB] = useState({ nombre: "", tipo: "banco", titularId: "" });

  const titulares = data.titulares || [];
  const bolsas = data.bolsas || [];
  const ingresos = vivos(data.ingresos);
  // Lo aplicado con producto del almacén no es dinero: ya se había pagado al comprarlo, y aquí salía que el socio lo ponía otra vez (24 dic).
  const egresos = vivos(data.egresos).filter(e => !esConsumoDeAlmacen(e));

  const libro = libroDelRancho({ ingresos, egresos });
  const cc = cuentaCorriente({ ingresos, egresos, bolsas, titulares, aportaciones: data.aportaciones, creditos: data.creditos || [] });
  const comprobantes = comprobantesPorTitular({ egresos, titulares });
  const historial = [...ingresos, ...egresos];
  // Primero lo que nadie ha dicho si es del rancho; luego lo del rancho que no dice de qué bolsa salió.
  const falta = new Map([...ingresos, ...egresos].map(m => [m.id, queFaltaDecir(m, { bolsas })])), pideDestino = (m) => falta.get(m.id).includes("destino");
  const pendientes = [...ingresos, ...egresos].filter(m => falta.get(m.id).length).sort((a, b) => pideDestino(b) - pideDestino(a)), deDeudas = deudasSinBolsa(data.creditos || [], { bolsas }), porMarcar = pendientes.length + deDeudas.length;

  // Lo que movió dinero y no trae bolsa: se dice cuánto es, para que esta cuenta no parezca completa (23 dic).
  const sinBolsa = useMemo(() => { const l = dineroDe(data).movs.filter(m => !["ingresos", "egresos", "creditos"].includes(m.ref?.sec)), S = (f) => sumarDinero(l.filter(f).map(m => m.monto)); return { nomina: S(m => m.lado === "sale" && m.grupo === "nomina"), otros: S(m => m.lado === "sale" && m.grupo !== "nomina"), entro: S(m => m.lado === "entra") }; }, [data]);

  const nombreBolsa = (id) => bolsas.find(b => b.id === id)?.nombre || "sin bolsa";

  // Marcar un movimiento. Lo hace la PERSONA; la app sólo propuso.
  const marcar = (m, destino) => {
    const sec = ingresos.includes(m) ? "ingresos" : "egresos";
    upd(sec, { ...m, destino, marcadoPor: session.nombre, marcadoEn: new Date().toISOString() });
  };
  const asignarBolsa = (m, bolsaId) => {
    const sec = ingresos.includes(m) ? "ingresos" : "egresos";
    upd(sec, { ...m, bolsaId });
  };

  return (
    <div>
      <div className="top-bar">
        <button className="btn-ghost" onClick={onClose}>‹</button>
        <h2 style={{ flex: 1 }}>Socios y bolsas</h2>
      </div>
      <div className="tabs-pill">
        {[["cuenta", "Cuenta entre socios"], ["marcar", `Por marcar${porMarcar ? ` (${porMarcar})` : ""}`], ["bolsas", "Titulares y bolsas"], ["comprobantes", "Comprobantes"]].map(([v, lb]) => (
          <button key={v} className={`tab-pill${tab === v ? " active" : ""}`} onClick={() => setTab(v)}>{lb}</button>
        ))}
      </div>

      {tab === "cuenta" && (
        <div className="section-pad">
          <div className="stat-row">
            <div className="stat-card wide">
              <div className="stat-label">Ingresos menos gastos capturados</div>
              <div className="stat-val" style={{ fontSize: 26, color: libro.utilidad >= 0 ? "var(--safe)" : "var(--red)" }}>{fmt(libro.utilidad)}</div>
              <div className="stat-sub">Ingresos {fmt(libro.ingresos)} · Egresos {fmt(libro.egresos)} · sólo los ingresos y gastos capturados, también lo que se quedó a deber; no es la utilidad del rancho (ésa, con mano de obra y almacén, está en Finanzas → Resultados)</div>
            </div>
          </div>
          {/* El total NUNCA va solo. Esta frase va pegada a él. */}
          <div className="card" style={{ padding: 12, marginBottom: 10, borderLeft: `3px solid ${libro.completo ? "var(--safe)" : "var(--gold)"}` }}>
            <div className="text-xs" style={{ color: libro.completo ? "var(--muted)" : "var(--gold)" }}>{libro.sobreQue}</div>
            {(sinBolsa.nomina > 0 || sinBolsa.otros > 0 || sinBolsa.entro > 0) && <div className="text-xs text-muted mt-2" aria-label="Lo que no dice de qué bolsa salió">Esta cuenta junta los gastos y las ventas que alguien capturó. No están aquí, porque no dicen de qué bolsa salieron: {[sinBolsa.nomina > 0 ? `${fmt(sinBolsa.nomina)} de nómina` : "", sinBolsa.otros > 0 ? `${fmt(sinBolsa.otros)} de préstamos (al personal y a la bodega), compras y la caja de la raya` : "", sinBolsa.entro > 0 ? `${fmt(sinBolsa.entro)} que entraron (de la bodega, de los abonos del personal y a la caja de la raya)` : ""].filter(Boolean).join("; ")}. Todo junto está en Finanzas, Flujo de efectivo.</div>}
            {libro.excluidoTraspasos > 0 && (
              <div className="text-xs text-muted mt-2">
                {fmt(libro.excluidoTraspasos)} son traspasos entre bolsas propias: no son ingreso ni gasto, sólo dinero que cambió de lugar.
              </div>
            )}
          </div>

          <div className="card">
            <div className="card-title">Quién ha puesto y quién ha sacado</div>
            {titulares.length === 0 && <div className="text-sm text-muted">Primero registra a los titulares en la pestaña de al lado.</div>}
            {cc.filas.map(f => (
              <div key={f.titularId} className="flex-b text-sm" style={{ marginBottom: 6 }}>
                <div style={{ flex: 1 }}>
                  <div className="font-bold">{f.nombre}</div>
                  <div className="text-xs text-muted">
                    Puso de su bolsa {fmt(f.pusoDeSuBolsa)} · recibió {fmt(f.recibioEnSuBolsa)}
                    {f.aporto ? ` · aportó ${fmt(f.aporto)}` : ""}{f.retiro ? ` · retiró ${fmt(f.retiro)}` : ""}
                  </div>
                </div>
                <span className="font-bold" style={{ color: f.neto > 0 ? "var(--safe)" : f.neto < 0 ? "var(--gold)" : "var(--muted)" }}>
                  {f.neto === 0 ? "a mano" : fmt(Math.abs(f.neto))}
                </span>
              </div>
            ))}
            {cc.filas.map(f => f.neto !== 0 && (
              <div key={`d${f.titularId}`} className="text-xs text-muted">· {f.dice}</div>
            ))}
            {!cc.completa && (
              <div className="text-xs mt-3" style={{ color: "var(--gold)" }}>{cc.sobreQue}</div>
            )}
          </div>
        </div>
      )}

      {tab === "marcar" && (
        <div className="section-pad">
          <div className="text-xs text-muted mb-3" style={{ paddingLeft: 4 }}>
            Cada movimiento es del rancho o es personal. <b>La app propone; tú decides.</b>
            Marcar como personal el pago de un proveedor esconde un gasto real; marcar como
            del rancho la despensa de una casa infla el costo y ensucia la cuenta entre
            hermanos. Las dos duelen.
          </div>
          {porMarcar === 0 && <div className="text-muted text-sm" style={{ textAlign: "center", padding: "32px 0" }}>No hay movimientos por marcar.</div>}
          {pendientes.slice(0, 30).map(m => {
            const p = proponerDestino({ movimiento: m, historial });
            return (
              <div key={m.id} className="card" style={{ padding: 12 }}>
                <div className="flex-b">
                  <div style={{ flex: 1 }}>
                    <div className="font-bold text-sm">{m.concepto}</div>
                    <div className="text-xs text-muted">{fechaDicha(m.fecha)} · {m.proveedor || m.cliente || "—"} · {nombreBolsa(m.bolsaId)}</div>
                  </div>
                  <span className="li-val">{fmt(m.monto)}</span>
                </div>
                <div className="text-xs" style={{ color: pideDestino(m) && p.propone ? "var(--accent)" : "var(--muted)", margin: "6px 0" }}>{pideDestino(m) ? p.porque : `Ya se sabe que es del rancho. Falta decir ${ingresos.includes(m) ? "a qué bolsa entró" : "de qué bolsa salió"}.`}</div>
                <div className="form-group" style={{ marginBottom: 8 }}>
                  <select className="inp" value={m.bolsaId || ""} onChange={e => asignarBolsa(m, e.target.value)}>
                    <option value="">{ingresos.includes(m) ? "— ¿a qué bolsa entró? —" : "— ¿de qué bolsa salió? —"}</option>
                    {bolsas.map(b => <option key={b.id} value={b.id}>{b.nombre}</option>)}
                  </select>
                </div>
                {!m.destino && <div className="gap-row">
                  {pideDestino(m) && <button className="btn btn-accent btn-sm" style={{ flex: 1 }} onClick={() => marcar(m, "rancho")}>Es del rancho</button>}
                  <button className="btn btn-outline btn-sm" style={{ flex: 1 }} onClick={() => marcar(m, "personal")}>Es personal</button>
                </div>}
              </div>
            );
          })}
          {pendientes.length > 30 && <div className="text-xs text-muted mt-2">…y {pendientes.length - 30} más.</div>}
          {deDeudas.slice(0, 30).map(x => { const c = data.creditos.find(q => q.id === x.creditoId); return (
            <div key={x.id} className="card" style={{ padding: 12 }}>
              <div className="flex-b">
                <div style={{ flex: 1 }}>
                  <div className="font-bold text-sm">{x.concepto}</div>
                  <div className="text-xs text-muted">{fechaDicha(x.fecha)} · {nombreDelProveedor(c, data.proveedores || []) || "—"}</div>
                </div>
                <span className="li-val">{fmt(x.monto)}</span>
              </div>
              <div className="text-xs text-muted" style={{ margin: "6px 0" }}>{x.entro ? "Es dinero que alguien le dio al rancho. Falta decir a qué bolsa entró." : "Es dinero que se le pagó de una deuda. Falta decir de qué bolsa salió."}</div>
              <select className="inp" value="" aria-label={`Bolsa de ${x.concepto} ${fmt(x.monto)}`} onChange={e => e.target.value && upd("creditos", conSuBolsa(c, x, e.target.value))}>
                <option value="">{x.entro ? "— ¿a qué bolsa entró? —" : "— ¿de qué bolsa salió? —"}</option>
                {bolsas.map(b => <option key={b.id} value={b.id}>{b.nombre}</option>)}
              </select>
            </div>); })}<YMas n={deDeudas.length} de={30} />
        </div>
      )}

      {tab === "bolsas" && (
        <div className="section-pad">
          <div className="gap-row mb-3">
            <button className="btn btn-outline btn-sm" style={{ flex: 1 }} onClick={() => setShowT(v => !v)}>+ Titular</button>
            <button className="btn btn-outline btn-sm" style={{ flex: 1 }} onClick={() => setShowB(v => !v)}>+ Bolsa</button>
          </div>
          {showT && (
            <div className="card ab">
              <div className="card-title">Nuevo titular</div>
              <div className="form-group"><label className="form-label">Nombre</label><input className="inp" placeholder="Rodolfo, Migue, Fito…" value={formT.nombre} onChange={e => setFormT(f => ({ ...f, nombre: e.target.value }))} /></div>
              <div className="form-group"><label className="form-label">RFC (opcional)</label><input className="inp" value={formT.rfc} onChange={e => setFormT(f => ({ ...f, rfc: e.target.value.toUpperCase() }))} />
                <div className="text-xs text-muted mt-2">Sirve para saber a nombre de quién quedó cada factura. Aquí NO se calculan impuestos.</div>
              </div>
              <button className="btn btn-accent" onClick={() => { if (!formT.nombre) { avisar("Falta el nombre"); return; } add("titulares", { ...formT }); setFormT({ nombre: "", rfc: "" }); setShowT(false); }}>Guardar</button>
            </div>
          )}
          {showB && (
            <div className="card ab">
              <div className="card-title">Nueva bolsa</div>
              <div className="form-group"><label className="form-label">Nombre</label><input className="inp" placeholder="Bajío de Rodolfo, Tarjeta de Migue, Caja de Zacatecas…" value={formB.nombre} onChange={e => setFormB(f => ({ ...f, nombre: e.target.value }))} /></div>
              <div className="form-group"><label className="form-label">Tipo</label>
                <select className="inp" value={formB.tipo} onChange={e => setFormB(f => ({ ...f, tipo: e.target.value }))}>
                  {TIPOS_BOLSA.map(t => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
              <div className="form-group"><label className="form-label">¿De quién es?</label>
                <select className="inp" value={formB.titularId} onChange={e => setFormB(f => ({ ...f, titularId: e.target.value }))}>
                  <option value="">— elige —</option>
                  {titulares.map(t => <option key={t.id} value={t.id}>{t.nombre}</option>)}
                </select>
                <div className="text-xs text-muted mt-2">Cada bolsa tiene UN dueño. De ahí sale la cuenta entre socios.</div>
              </div>
              <button className="btn btn-accent" onClick={() => { if (!formB.nombre || !formB.titularId) { avisar("Falta el nombre o el dueño"); return; } add("bolsas", { ...formB }); setFormB({ nombre: "", tipo: "banco", titularId: "" }); setShowB(false); }}>Guardar</button>
            </div>
          )}
          {titulares.map(t => (
            <div key={t.id} className="card" style={{ padding: 12 }}>
              <div className="font-bold text-sm">{t.nombre}</div>
              {t.rfc && <div className="text-xs text-muted">{t.rfc}</div>}
              {bolsas.filter(b => b.titularId === t.id).map(b => (
                <div key={b.id} className="text-xs text-muted" style={{ marginTop: 4 }}>· {b.nombre} ({b.tipo})</div>
              ))}
              {bolsas.filter(b => b.titularId === t.id).length === 0 && <div className="text-xs text-muted mt-2">Sin bolsas registradas.</div>}
            </div>
          ))}
          {titulares.length === 0 && <div className="text-muted text-sm" style={{ textAlign: "center", padding: "32px 0" }}>Todavía no hay titulares. Empieza por ahí.</div>}
        </div>
      )}

      {tab === "comprobantes" && (
        <div className="section-pad">
          <div className="card">
            <div className="card-title">A nombre de quién quedó cada gasto</div>
            <div className="text-xs text-muted mb-3">
              Quién puede deducir una factura depende del RFC a que salió. Aquí sólo se deja
              dicho: <b>este sistema no calcula impuestos</b>.
            </div>
            {comprobantes.filas.map(f => (
              <div key={f.titularId} className="flex-b text-sm" style={{ marginBottom: 3 }}>
                <span className="text-muted">{f.nombre} · {f.cuantas}{enPlural(" factura(s)", f.cuantas)}</span>
                <span className="font-bold">{fmt(f.monto)}</span>
              </div>
            ))}
            {comprobantes.filas.length === 0 && <div className="text-sm text-muted">Todavía no hay gastos del rancho con RFC de receptor capturado.</div>}
          </div>
          <div className="card" style={{ borderLeft: "3px solid var(--gold)" }}>
            <div className="text-sm" style={{ fontWeight: 700 }}>Gastos sin comprobante fiscal</div>
            <div className="text-xs text-muted mt-2">{comprobantes.dice}</div>
          </div>
        </div>
      )}
    </div>
  );
}

export default SociosYBolsas;

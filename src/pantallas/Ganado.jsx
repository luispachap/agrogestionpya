// La pantalla «Ganado» y lo que sólo ella usa. Salió de App.jsx TAL CUAL (etapa 3 de docs/PARTIR-APP.md): se baja hasta
// que se abre (src/perezosa.jsx). Lo que comparte con otras pantallas lo trae de ../piezas.jsx.
import { fechaDicha, enPlural } from "../calculos.js";
import { avisar, pedirTexto } from "../avisar.js";
import { useState } from "react";
import {
  estaEnElHato, cuadreDelHato, gananciaDiaria, puedeVenderse, hatoParaVenta,
  cargaAnimal, MOTIVOS_BAJA,
} from "../ganado.js";
import { today, normalizarNombre } from "../piezas.jsx";

/* ════════════ EL GANADO ════════════ */
/* Dos reglas mandan aquí, y las dos son la misma idea:

   · El TIEMPO DE RETIRO es seguridad, igual que la reentrada en las parcelas.
     Vender un animal antes de que pase el retiro de un medicamento le llega
     al consumidor. Si no se capturó el retiro, la respuesta NO es "ya se
     puede vender": es "no sé".
   · El hato se CUADRA, pero no se AJUSTA. Si el conteo del potrero no
     coincide con el padrón, la diferencia se queda con su nombre. Un animal
     que falta es una pregunta, no un número que se corrige. */

function Ganado({ data, add, upd, session, onClose }) {
  const [tab, setTab] = useState("hato");
  const [showAlta, setShowAlta] = useState(false);
  const [conteo, setConteo] = useState("");
  const [detalle, setDetalle] = useState(null);
  const A0 = { arete: "", sexo: "hembra", raza: "", origen: "", potreroId: "", unidadAnimal: 1 };
  const [formA, setFormA] = useState(A0);
  const P0 = { kg: "", fecha: today() };
  const [formP, setFormP] = useState(P0);
  const T0 = { producto: "", dosis: "", retiroDias: "", fecha: today() };
  const [formT, setFormT] = useState(T0);

  const animales = data.animales || [];
  const tratamientos = data.tratamientos || [];
  const pesajes = data.pesajes || [];
  const potreros = data.potreros || [];

  const cuadre = cuadreDelHato({ animales, conteoFisico: conteo === "" ? null : parseFloat(conteo) });
  const venta = hatoParaVenta({ animales, tratamientos });

  const guardarAnimal = () => {
    if (!formA.arete) { avisar("Falta el arete: es el nombre y apellido del animal."); return; }
    if (animales.some(a => normalizarNombre(a.arete) === normalizarNombre(formA.arete))) {
      avisar("Ya hay un animal con ese arete. Dos animales con el mismo arete hacen imposible el cuadre del hato.");
      return;
    }
    add("animales", { ...formA, unidadAnimal: parseFloat(formA.unidadAnimal) || 1, altaEn: today(), registradoPor: session.nombre });
    setFormA(A0); setShowAlta(false);
  };

  // La baja SIEMPRE lleva motivo. Un animal no puede simplemente dejar de
  // aparecer: eso es exactamente lo que hay que poder ver.
  const darDeBaja = async (a) => {
    const motivo = (await pedirTexto(`Dar de baja el arete ${a.arete}.\n\n¿Por qué sale del hato?\n${MOTIVOS_BAJA.map((m, i) => `${i + 1}. ${m}`).join("\n")}\n\nEscribe el número:`));
    const i = parseInt(motivo, 10) - 1;
    if (!(i >= 0 && i < MOTIVOS_BAJA.length)) return;
    const causa = (await pedirTexto("¿Algo que anotar? (de qué murió, a quién se vendió, etc.)")) || "";
    upd("animales", { ...a, baja: { motivo: MOTIVOS_BAJA[i], fecha: today(), causa, por: session.nombre } });
  };

  if (detalle) {
    const a = animales.find(x => x.id === detalle);
    if (!a) { setDetalle(null); return null; }
    const misPesajes = pesajes.filter(p => p.animalId === a.id);
    const misTratos = tratamientos.filter(t => t.animalId === a.id);
    const gdp = gananciaDiaria(misPesajes);
    const pv = puedeVenderse({ tratamientos: misTratos });
    const colorVenta = pv.puede ? "var(--safe)" : pv.estado === "en retiro" ? "var(--red)" : "var(--gold)";
    return (
      <div>
        <div className="top-bar">
          <button className="btn-ghost" onClick={() => setDetalle(null)}>‹</button>
          <h2 style={{ flex: 1 }}>Arete {a.arete}</h2>
        </div>
        <div className="section-pad">
          {/* Lo primero, porque es seguridad. */}
          <div className="card" style={{ borderLeft: `3px solid ${colorVenta}` }}>
            <div className="text-sm" style={{ fontWeight: 700, color: colorVenta }}>
              {pv.puede ? "Se puede vender" : pv.estado === "en retiro" ? "NO se puede vender" : "No se sabe si se puede vender"}
            </div>
            <div className="text-xs text-muted mt-2">{pv.dice}</div>
          </div>

          <div className="card">
            <div className="confirm-row"><span className="cr-label">Sexo</span><span className="cr-val">{a.sexo}</span></div>
            {a.raza && <div className="confirm-row"><span className="cr-label">Raza</span><span className="cr-val">{a.raza}</span></div>}
            {a.origen && <div className="confirm-row"><span className="cr-label">Origen</span><span className="cr-val">{a.origen}</span></div>}
            <div className="confirm-row"><span className="cr-label">Potrero</span><span className="cr-val">{potreros.find(p => p.id === a.potreroId)?.nombre || "sin potrero"}</span></div>
            {a.baja && <div className="text-xs" style={{ color: "var(--red)", marginTop: 6 }}>Baja el {fechaDicha(a.baja.fecha)}: {a.baja.motivo}{a.baja.causa ? ` — ${a.baja.causa}` : ""}</div>}
          </div>

          <div className="card">
            <div className="card-title">La báscula</div>
            <div className="text-sm">{gdp.dice}</div>
            {misPesajes.length > 0 && (
              <div className="mt-2">
                {[...misPesajes].sort((x, y) => String(y.fecha).localeCompare(String(x.fecha))).map(pp => (
                  <div key={pp.id} className="flex-b text-sm"><span className="text-muted">{fechaDicha(pp.fecha)}</span><span>{pp.kg} kg</span></div>
                ))}
              </div>
            )}
            <div className="inp-row mt-2">
              <input type="number" className="inp" placeholder="kg" value={formP.kg} onChange={e => setFormP(f => ({ ...f, kg: e.target.value }))} />
              <input type="date" className="inp" value={formP.fecha} onChange={e => setFormP(f => ({ ...f, fecha: e.target.value }))} />
              <button className="btn btn-accent btn-sm" style={{ flex: "0 0 auto" }}
                      onClick={() => { if (!(parseFloat(formP.kg) > 0)) { avisar("Falta el peso."); return; } add("pesajes", { animalId: a.id, kg: parseFloat(formP.kg), fecha: formP.fecha, por: session.nombre }); setFormP(P0); }}>+</button>
            </div>
          </div>

          <div className="card">
            <div className="card-title">La jeringa</div>
            {misTratos.length === 0 && <div className="text-sm text-muted">Sin tratamientos registrados.</div>}
            {[...misTratos].sort((x, y) => String(y.fecha).localeCompare(String(x.fecha))).map(t => (
              <div key={t.id} style={{ marginBottom: 6 }}>
                <div className="flex-b text-sm"><span>{t.producto}</span><span className="text-muted">{fechaDicha(t.fecha)}</span></div>
                <div className="text-xs" style={{ color: t.retiroDias == null ? "var(--gold)" : "var(--muted)" }}>
                  {t.retiroDias == null
                    ? "Sin tiempo de retiro capturado — búscalo en el frasco."
                    : `Retiro: ${t.retiroDias} días`}
                </div>
              </div>
            ))}
            <div className="form-group mt-2"><label className="form-label">Producto</label>
              <input className="inp" value={formT.producto} onChange={e => setFormT(f => ({ ...f, producto: e.target.value }))} /></div>
            <div className="inp-row">
              <input className="inp" placeholder="Dosis" value={formT.dosis} onChange={e => setFormT(f => ({ ...f, dosis: e.target.value }))} />
              <input type="number" className="inp" placeholder="Días de retiro" value={formT.retiroDias} onChange={e => setFormT(f => ({ ...f, retiroDias: e.target.value }))} />
              <input type="date" className="inp" value={formT.fecha} onChange={e => setFormT(f => ({ ...f, fecha: e.target.value }))} />
            </div>
            {/* Se puede guardar sin el retiro —a veces el frasco no está a la
                mano— pero entonces el animal queda en "no se sabe", NO en
                "se puede vender". */}
            <div className="text-xs text-muted mt-2">
              Si no traes el frasco, deja el retiro en blanco: el animal va a quedar como
              <b> "no se sabe si se puede vender"</b>, que es distinto de poder venderlo.
            </div>
            <button className="btn btn-accent mt-2"
                    onClick={() => { if (!formT.producto) { avisar("Falta el producto."); return; }
                      add("tratamientos", { animalId: a.id, producto: formT.producto, dosis: formT.dosis, fecha: formT.fecha,
                        retiroDias: formT.retiroDias === "" ? null : parseFloat(formT.retiroDias), por: session.nombre });
                      setFormT(T0); }}>Registrar tratamiento</button>
          </div>

          {estaEnElHato(a) && <button className="btn btn-danger" onClick={() => { darDeBaja(a); setDetalle(null); }}>Dar de baja</button>}
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="top-bar">
        <button className="btn-ghost" onClick={onClose}>‹</button>
        <h2 style={{ flex: 1 }}>Ganado</h2>
        <button className="btn btn-accent btn-sm" onClick={() => setShowAlta(v => !v)}>{showAlta ? "✕" : "+"}</button>
      </div>
      <div className="tabs-pill">
        {[["hato", "El hato"], ["venta", `Para venta${venta.enRetiro.length + venta.sinSaber.length ? ` (${venta.enRetiro.length + venta.sinSaber.length})` : ""}`], ["potreros", "Potreros"]].map(([v, lb]) => (
          <button key={v} className={`tab-pill${tab === v ? " active" : ""}`} onClick={() => setTab(v)}>{lb}</button>
        ))}
      </div>

      {showAlta && (
        <div className="section-pad">
          <div className="card ab">
            <div className="card-title">Nuevo animal</div>
            <div className="form-group"><label className="form-label">Arete</label>
              <input className="inp" placeholder="MX-0001" value={formA.arete} onChange={e => setFormA(f => ({ ...f, arete: e.target.value }))} />
              <div className="text-xs text-muted mt-2">Es el nombre y apellido del animal. Sin él no hay padrón que cuadre.</div>
            </div>
            <div className="form-group"><label className="form-label">Sexo</label>
              <select className="inp" value={formA.sexo} onChange={e => setFormA(f => ({ ...f, sexo: e.target.value }))}>
                <option value="hembra">hembra</option><option value="macho">macho</option>
              </select>
            </div>
            <div className="form-group"><label className="form-label">Raza</label><input className="inp" value={formA.raza} onChange={e => setFormA(f => ({ ...f, raza: e.target.value }))} /></div>
            <div className="form-group"><label className="form-label">Origen</label>
              <input className="inp" placeholder="Nacido aquí, comprado a…, etc." value={formA.origen} onChange={e => setFormA(f => ({ ...f, origen: e.target.value }))} /></div>
            <div className="form-group"><label className="form-label">Potrero</label>
              <select className="inp" value={formA.potreroId} onChange={e => setFormA(f => ({ ...f, potreroId: e.target.value }))}>
                <option value="">— sin potrero —</option>
                {potreros.map(pp => <option key={pp.id} value={pp.id}>{pp.nombre}</option>)}
              </select>
            </div>
            <button className="btn btn-accent" onClick={guardarAnimal}>Dar de alta</button>
          </div>
        </div>
      )}

      {tab === "hato" && (
        <div className="section-pad">
          <div className="card">
            <div className="card-title">El cuadre del hato</div>
            <div className="stat-row" style={{ marginBottom: 8 }}>
              <div className="stat-card"><div className="stat-label">Según el padrón</div><div className="stat-val" style={{ fontSize: 22 }}>{cuadre.segunPadron}</div></div>
              <div className="stat-card"><div className="stat-label">Bajas</div><div className="stat-val" style={{ fontSize: 22 }}>{cuadre.bajas}</div></div>
            </div>
            <div className="inp-row">
              <input type="number" className="inp" placeholder="¿Cuántos contaste en el potrero?" value={conteo} onChange={e => setConteo(e.target.value)} />
            </div>
            <div className="text-sm mt-2" style={{ color: cuadre.diferencia ? "var(--red)" : "var(--muted)" }}>{cuadre.dice}</div>
            {Object.keys(cuadre.porMotivo).length > 0 && (
              <div className="text-xs text-muted mt-2">
                Bajas por motivo: {Object.entries(cuadre.porMotivo).map(([m, n]) => `${m} ${n}`).join(" · ")}.
              </div>
            )}
            {cuadre.sinMotivo > 0 && (
              <div className="text-xs" style={{ color: "var(--red)", marginTop: 4 }}>
                {enPlural(`${cuadre.sinMotivo} baja(s) sin motivo.`)} Un animal no debería salir del hato sin decir por qué.
              </div>
            )}
          </div>

          {animales.length === 0 && <div className="text-muted text-sm" style={{ textAlign: "center", padding: "32px 0" }}>Todavía no hay animales. Usa "+" para dar de alta el primero.</div>}
          {animales.map(a => {
            const pv = puedeVenderse({ tratamientos: tratamientos.filter(t => t.animalId === a.id) });
            return (
              <div key={a.id} className="list-item" style={{ cursor: "pointer" }} onClick={() => setDetalle(a.id)}>
                <div className="li-body">
                  <div className="li-title" style={estaEnElHato(a) ? undefined : { textDecoration: "line-through", opacity: .55 }}>{a.arete}</div>
                  <div className="li-sub">{a.sexo}{a.raza ? ` · ${a.raza}` : ""}{a.potreroId ? ` · ${potreros.find(p => p.id === a.potreroId)?.nombre || ""}` : ""}</div>
                  {a.baja && <div className="li-sub" style={{ color: "var(--red)" }}>Baja: {a.baja.motivo}{a.baja.causa ? ` — ${a.baja.causa}` : ""}</div>}
                  {estaEnElHato(a) && !pv.puede && (
                    <div className="li-sub" style={{ color: pv.estado === "en retiro" ? "var(--red)" : "var(--gold)" }}>
                      {pv.estado === "en retiro" ? "En retiro" : "Sin saber si se puede vender"}
                    </div>
                  )}
                </div>
                <div className="li-right"><span className="text-xs text-accent">ver ›</span></div>
              </div>
            );
          })}
        </div>
      )}

      {tab === "venta" && (
        <div className="section-pad">
          <div className="text-xs text-muted mb-3" style={{ paddingLeft: 4 }}>
            Vender un animal antes de que pase el tiempo de retiro de un medicamento le llega
            al consumidor. <b>Es seguridad, no un dato más.</b>
          </div>
          {venta.enRetiro.length > 0 && (
            <div className="card" style={{ borderLeft: "3px solid var(--red)" }}>
              <div className="text-sm" style={{ fontWeight: 700, color: "var(--red)" }}>NO se pueden vender ({venta.enRetiro.length})</div>
              {venta.enRetiro.map((f, i) => (
                <div key={i} className="text-xs text-muted" style={{ marginTop: 4 }}>· {f.animal.arete}: {f.dice}</div>
              ))}
            </div>
          )}
          {/* Aparte: "no sé" no es una alarma de peligro, es una de dato
              faltante. Confundirlas enseña a ignorar las dos. */}
          {venta.sinSaber.length > 0 && (
            <div className="card" style={{ borderLeft: "3px solid var(--gold)" }}>
              <div className="text-sm" style={{ fontWeight: 700, color: "var(--gold)" }}>No se sabe ({venta.sinSaber.length})</div>
              <div className="text-xs text-muted mt-2">
                Esto NO quiere decir que no se puedan vender: quiere decir que falta el tiempo de
                retiro de algún tratamiento. Está en la etiqueta del frasco.
              </div>
              {venta.sinSaber.map((f, i) => (
                <div key={i} className="text-xs text-muted" style={{ marginTop: 4 }}>· {f.animal.arete}: {f.dice}</div>
              ))}
            </div>
          )}
          {venta.libres.length > 0 && (
            <div className="card">
              <div className="text-sm" style={{ fontWeight: 700, color: "var(--safe)" }}>Sin retiro pendiente ({venta.libres.length})</div>
              <div className="text-xs text-muted mt-2">{venta.libres.map(f => f.animal.arete).join(", ")}</div>
            </div>
          )}
          {venta.filas.length === 0 && <div className="text-muted text-sm" style={{ textAlign: "center", padding: "32px 0" }}>No hay animales en el hato.</div>}
        </div>
      )}

      {tab === "potreros" && (
        <div className="section-pad">
          {(
            <div className="card">
              {potreros.length === 0 && <div className="text-sm text-muted">Todavía no hay potreros. Se registran igual que las parcelas, con sus hectáreas y cuántas unidades animal aguantan.</div>}
              <button className="btn btn-outline mt-2" onClick={async () => {
                const nombre = (await pedirTexto("Nombre del potrero:")); if (!nombre) return;
                const ha = (await pedirTexto("¿Cuántas hectáreas tiene? (déjalo en blanco si no se sabe)"));
                const carga = (await pedirTexto("¿Cuántas unidades animal por hectárea aguanta? (en blanco si no se sabe)"));
                add("potreros", { nombre, hectareas: ha === "" || ha === null ? null : parseFloat(ha), cargaMaxima: carga === "" || carga === null ? null : parseFloat(carga) });
              }}>+ Registrar potrero</button>
            </div>
          )}
          {potreros.map(pp => {
            const c = cargaAnimal({ potrero: pp, animales });
            return (
              <div key={pp.id} className="card" style={{ padding: 12, borderLeft: `3px solid ${c.llamaLaAtencion ? "var(--gold)" : "var(--accent)"}` }}>
                <div className="flex-b"><div className="font-bold text-sm">{pp.nombre}</div><span className="text-xs text-muted">{c.cabezas} cabezas</span></div>
                <div className="text-xs text-muted mt-2">{c.dice}</div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default Ganado;

// La pantalla «AdminInventario» y lo que sólo ella usa. Salió de App.jsx TAL CUAL (etapa 3 de docs/PARTIR-APP.md): se baja hasta
// que se abre (src/perezosa.jsx). Lo que comparte con otras pantallas lo trae de ../piezas.jsx.
import { unico, fechaDicha } from "../calculos.js";
import { useState } from "react";
import { gastosDeLaMismaCompra, ligarEntradaAGasto } from "../resultado.js";
import { esRegreso, costoAFinanzas, revisarArticulo } from "../almacen.js";
import { Ic } from "../icons.jsx";
import { fmt, fmtN, nivelDeExistencia } from "../calculos";
import { today, reporteCosechaParcela, EditorRegistro, CAT_EMOJI, CAT_LABEL, YMas } from "../piezas.jsx";
import { renglonesDelAlmacen } from "../movimientos.js";

/* ════════════ ADMIN INVENTARIO ════════════ */
function AdminInventario({ data, add, upd, del, setInv, session = {} }) {
  const [tab, setTab] = useState("stock");
  const [diceAlta, setDiceAlta] = useState("");
  const [showF, setShowF] = useState(false);
  const [showE, setShowE] = useState(false);
  const [editItem, setEditItem] = useState(null);
  const [form, setForm] = useState({ nombre: "", cat: "nutricion", unidad: "kg", existencia: 0, costo_unit: 0, minimo: 0, emoji: "🌱", tipoAgro: "", ingredienteActivo: "", paraQueSirve: "", dosisRec: "", unidadDosis: "kg/ha", intervaloSeguridad: "" });
  const [ent, setEnt] = useState({ insumoId: "", cantidad: "", proveedor: "", costo_total: "", factura: "", fecha: today() });
  const catEmoji = CAT_EMOJI, catLabel = CAT_LABEL;   // una sola lista, compartida con el alta desde un papel
  // Subtipos de agroquímico que dictó Fito
  const TIPOS_AGRO = ["Fungicida", "Herbicida", "Bactericida", "Insecticida", "Acaricida", "Nematicida", "Otro"];
  return (
    <div>
      <div className="top-bar">
        <h2>Inventario</h2>
        <div style={{ display: "flex", gap: 8 }}>
          <button className="btn btn-outline btn-sm" onClick={() => { setShowE(v => !v); setShowF(false); }}><Ic e="📥" /></button>
          <button className="btn btn-accent btn-sm" onClick={() => { setShowF(v => !v); setShowE(false); }}>+</button>
        </div>
      </div>
      <div className="tabs-pill">
        {[["stock", "Insumos"], ["cosechas", "Cosechas"], ["entradas", "Entradas"], ["movimientos", "Movim."]].map(([t, lb]) => <button key={t} className={`tab-pill${tab === t ? " active" : ""}`} onClick={() => setTab(t)}>{lb}</button>)}
      </div>
      {showF && (
        <div className="section-pad">
          <div className="card ab">
            <div className="card-title">Nuevo Insumo</div>
            {[["Nombre", "text", "nombre"], ["Unidad", "text", "unidad"], ["Costo unitario", "number", "costo_unit"], ["Stock mínimo", "number", "minimo"]].map(([l, t, k]) => (
              <div key={k} className="form-group"><label className="form-label">{l}</label><input type={t} className="inp" value={form[k]} onChange={e => setForm(f => ({ ...f, [k]: t === "number" ? parseFloat(e.target.value) || 0 : e.target.value }))} /></div>
            ))}
            <div className="form-group"><label className="form-label">Categoría</label>
              <select className="inp" value={form.cat} onChange={e => setForm(f => ({ ...f, cat: e.target.value, emoji: catEmoji[e.target.value] }))}>
                {Object.keys(catEmoji).map(c => <option key={c} value={c}>{catLabel[c]}</option>)}
              </select>
            </div>
            {/* Ficha técnica para agroquímicos y nutrición (lo que pidió Fito) */}
            {(form.cat === "agroquimico" || form.cat === "nutricion") && (
              <>
                {form.cat === "agroquimico" && (
                  <div className="form-group"><label className="form-label">Tipo de agroquímico</label>
                    <select className="inp" value={form.tipoAgro} onChange={e => setForm(f => ({ ...f, tipoAgro: e.target.value }))}>
                      <option value="">Elegir tipo…</option>
                      {TIPOS_AGRO.map(t => <option key={t} value={t}>{t}</option>)}
                    </select>
                  </div>
                )}
                <div className="form-group"><label className="form-label">Ingrediente activo</label>
                  <input className="inp" placeholder="Ej: Glifosato 360 g/L, Mancozeb 80%" value={form.ingredienteActivo} onChange={e => setForm(f => ({ ...f, ingredienteActivo: e.target.value }))} />
                </div>
                <div className="form-group"><label className="form-label">¿Para qué sirve?</label>
                  <textarea className="inp" rows={2} placeholder={form.cat === "agroquimico" ? "Qué plaga, hongo o maleza combate" : "Qué nutre o bioestimula"} value={form.paraQueSirve} onChange={e => setForm(f => ({ ...f, paraQueSirve: e.target.value }))} />
                </div>
                <div className="inp-row">
                  <div className="form-group" style={{ flex: 2 }}><label className="form-label">Dosis recomendada</label>
                    <input type="number" className="inp" placeholder="Ej: 2" value={form.dosisRec} onChange={e => setForm(f => ({ ...f, dosisRec: e.target.value }))} />
                  </div>
                  <div className="form-group" style={{ flex: 1 }}><label className="form-label">Unidad</label>
                    <select className="inp" value={form.unidadDosis} onChange={e => setForm(f => ({ ...f, unidadDosis: e.target.value }))}>
                      {["kg/ha", "L/ha", "g/ha", "ml/ha", "kg/100L", "L/100L", "ml/100L", "g/100L"].map(u => <option key={u} value={u}>{u}</option>)}
                    </select>
                  </div>
                </div>
                {form.cat === "agroquimico" && (
                  <div className="form-group"><label className="form-label">Intervalo de seguridad (días a cosecha)</label>
                    <input type="number" className="inp" placeholder="Días que deben pasar antes de cosechar" value={form.intervaloSeguridad} onChange={e => setForm(f => ({ ...f, intervaloSeguridad: e.target.value }))} />
                  </div>
                )}
              </>
            )}
            {diceAlta && <div className="text-sm" style={{ color: "var(--red)", marginBottom: 8 }}>{diceAlta}</div>}
            <button className="btn btn-accent" onClick={() => { const r = revisarArticulo(form, data.inventario); if (!r.ok) { setDiceAlta(r.dice); return; } setDiceAlta(""); add("inventario", { ...form, nombre: r.nombre, unidad: r.unidad, id: `i${unico()}` }); setShowF(false); setForm({ nombre: "", cat: "nutricion", unidad: "kg", existencia: 0, costo_unit: 0, minimo: 0, emoji: "🌱", tipoAgro: "", ingredienteActivo: "", paraQueSirve: "", dosisRec: "", unidadDosis: "kg/ha", intervaloSeguridad: "" }); }}>Guardar</button>
          </div>
        </div>
      )}
      {showE && (
        <div className="section-pad">
          <div className="card ab">
            <div className="card-title">Entrada de Inventario</div>
            <div className="form-group"><label className="form-label">Insumo</label>
              <select className="inp" value={ent.insumoId} onChange={e => setEnt(x => ({ ...x, insumoId: e.target.value }))}>
                <option value="">Seleccionar...</option>
                {data.inventario.map(i => <option key={i.id} value={i.id}>{i.emoji} {i.nombre}</option>)}
              </select>
            </div>
            {[["Cantidad", "number", "cantidad"], ["Proveedor", "text", "proveedor"], ["Costo total", "number", "costo_total"], ["Factura/Ref.", "text", "factura"]].map(([l, t, k]) => (
              <div key={k} className="form-group"><label className="form-label">{l}</label><input type={t} className="inp" value={ent[k]} onChange={e => setEnt(x => ({ ...x, [k]: e.target.value }))} /></div>
            ))}
            <button className="btn btn-accent" onClick={() => {
              if (!ent.insumoId || !ent.cantidad) return;
              const _evento = setInv(ent.insumoId, parseFloat(ent.cantidad) || 0, null, { fecha: ent.fecha, concepto: `Entrada${ent.proveedor ? ` de ${ent.proveedor}` : ""}`, costoUnit: (parseFloat(ent.costo_total) || 0) > 0 ? (parseFloat(ent.costo_total) || 0) / (parseFloat(ent.cantidad) || 1) : null });
              const nuevaEnt = { ...ent, id: `ei${unico()}`, cantidad: parseFloat(ent.cantidad) || 0, costo_total: parseFloat(ent.costo_total) || 0, ...(_evento ? { _evento } : {}) };
              add("entradas_inv", nuevaEnt);
              // Si ya hay un gasto por ese mismo importe en esos días, se enseña la lista de entradas: ahí se pregunta si es la misma compra.
              if (gastosDeLaMismaCompra(nuevaEnt, { egresos: data.egresos || [], entradas_inv: data.entradas_inv || [] }).length) setTab("entradas");
              setShowE(false); setEnt({ insumoId: "", cantidad: "", proveedor: "", costo_total: "", factura: "", fecha: today() });
            }}>Registrar Entrada</button>
          </div>
        </div>
      )}
      <div className="section-pad">
        {tab === "cosechas" && (
          <>
            <div className="text-xs text-muted mb-3" style={{ paddingLeft: 4 }}>Producto cosechado. Lo que se vende en Finanzas y lo que sale por báscula se descuenta de aquí.</div>
            {data.parcelas.map(p => {
              const rc = reporteCosechaParcela(data, p.id);
              if (rc.total <= 0) return null;
              const pct = rc.total > 0 ? (rc.disponible / rc.total) * 100 : 0;
              return (
                <div key={p.id} className="card">
                  <div className="flex-b mb-2">
                    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                      <span style={{ fontSize: 24 }}><Ic e="🌾" /></span>
                      <div>
                        <div className="font-bold">{p.cultivo}</div>
                        <div className="text-xs text-muted">{p.nombre}</div>
                      </div>
                    </div>
                    <div style={{ textAlign: "right" }}>
                      <div className="font-syne font-bold text-accent" style={{ fontSize: 16 }}>{fmtN(rc.disponible)} {rc.unidad}</div>
                      <div className="text-xs text-muted">disponible</div>
                    </div>
                  </div>
                  <div className="progress mb-2"><div className="progress-fill green" style={{ width: `${pct}%` }} /></div>
                  <div className="flex-b text-xs text-muted">
                    <span>Cosechado: {fmtN(rc.total)}</span>
                    <span>Vendido: {fmtN(rc.vendido)}</span>
                    {rc.usadoSemilla > 0 && <span>Semilla: {fmtN(rc.usadoSemilla)}</span>}
                    {rc.enviadoBodega > 0 && <span>A bodega: {fmtN(rc.enviadoBodega)}</span>}
                  </div>
                </div>
              );
            })}
            {data.parcelas.every(p => reporteCosechaParcela(data, p.id).total <= 0) && (
              <div className="text-muted text-sm" style={{ textAlign: "center", padding: "32px 0" }}>Aún no hay cosechas registradas</div>
            )}
            {data.inventario.filter(i => i.cat === "semilla" && i.origenCosecha).length > 0 && (
              <>
                <div className="card-title mt-3 mb-2" style={{ paddingLeft: 4 }}>Semilla guardada de cosechas</div>
                {data.inventario.filter(i => i.cat === "semilla" && i.origenCosecha).map(i => (
                  <div key={i.id} className="list-item">
                    <div className="li-icon"><Ic e="🌱" /></div>
                    <div className="li-body"><div className="li-title">{i.nombre}</div><div className="li-sub">{fmtN(i.existencia)} {i.unidad} · de cosecha propia</div></div>
                  </div>
                ))}
              </>
            )}
          </>
        )}
        {tab === "stock" && data.inventario.map(i => {
          const est = { negativo: "Crítico", critico: "Crítico", bajo: "Bajo", ok: "OK" }[nivelDeExistencia(i)];
          return (
            <div key={i.id} className="list-item">
              <div className="li-icon"><Ic e={i.emoji} /></div>
              <div className="li-body">
                <div className="li-title">{i.nombre}{i.tipoAgro ? <span className="text-xs" style={{ color: "var(--accent)", marginLeft: 6 }}>· {i.tipoAgro}</span> : null}</div>
                <div className="li-sub">{fmtN(i.existencia)} {i.unidad} · {fmt(i.costo_unit)}/{i.unidad}</div>
                {/* Reentrada y carencia son seguridad de personas. Si faltan, se
                    dice AQUÍ, que es donde alguien las puede capturar de la
                    etiqueta del envase. Faltar no es lo mismo que ser cero. */}
                {(i.cat === "agroquimico" || i.cat === "nutricion") && (i.reentradaDias == null || i.carenciaDias == null) && (
                  <div className="li-sub" style={{ color: "var(--gold)" }}>
                    Falta de la etiqueta: {[i.reentradaDias == null && "reentrada", i.carenciaDias == null && "carencia al corte"].filter(Boolean).join(" y ")}.
                    Sin eso no se puede decir cuándo se entra ni cuándo se corta.
                  </div>
                )}
                {(i.reentradaDias != null || i.carenciaDias != null) && (
                  <div className="li-sub" style={{ color: "var(--safe)" }}>
                    {i.reentradaDias != null ? `Reentrada: ${i.reentradaDias} d` : ""}
                    {i.reentradaDias != null && i.carenciaDias != null ? " · " : ""}
                    {i.carenciaDias != null ? `Carencia al corte: ${i.carenciaDias} d` : ""}
                  </div>
                )}
                {i.ingredienteActivo && <div className="text-xs text-muted" style={{ marginTop: 1 }}>I.A.: {i.ingredienteActivo}</div>}
                <div className="progress" style={{ marginTop: 6 }}><div className={`progress-fill ${est === "Crítico" ? "red" : est === "Bajo" ? "gold" : "green"}`} style={{ width: `${Math.min(100, i.existencia / (i.minimo * 3) * 100)}%` }} /></div>
              </div>
              <div className="li-right" style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 4 }}>
                <span className={`badge badge-${est === "Crítico" ? "red" : est === "Bajo" ? "gold" : "green"}`}>{est}</span>
                <button className="btn-ghost" style={{ padding: 2, fontSize: 13 }} onClick={() => setEditItem(i)}><Ic e="✏️" /></button>
              </div>
            </div>
          );
        })}
        {tab === "entradas" && data.entradas_inv.length === 0 && <div className="text-muted text-sm" style={{ textAlign: "center", padding: 24 }}>Todavía no hay entradas registradas.</div>}
        {tab === "entradas" && data.entradas_inv.map(e => {
          const inv = data.inventario.find(i => i.id === e.insumoId);
          // Un conteo y una salida no tienen importe propio: enseñar "$0" hace
          // creer que costaron cero, cuando lo que pasa es que no son dinero.
          const importe = costoAFinanzas(e);
          const conDinero = importe > 0;
          const mismas = gastosDeLaMismaCompra(e, { egresos: data.egresos || [], entradas_inv: data.entradas_inv || [] });
          const suGasto = e.egresoId ? (data.egresos || []).find(x => x.id === e.egresoId) : null;
          const esLaMisma = (g) => { const r = ligarEntradaAGasto(e, g, { id: session.id, nombre: session.nombre || "" }, today()); if (!r.ok) return; upd("entradas_inv", r.entrada); upd("egresos", r.egreso); };
          return (
            <div key={e.id} className="list-item" style={{ flexWrap: "wrap" }}>
              <div className="li-icon"><Ic e={e.esConteo ? "📋" : (inv?.emoji || "📦")} /></div>
              <div className="li-body">
                <div className="li-title">{inv?.nombre || e.nombre || "Insumo"}</div>
                <div className="li-sub">
                  {e.esConteo ? "Conteo" : (Number(e.cantidad) || 0) < 0 ? "Salida" : "Entrada"}
                  {" · "}{fmtN(e.cantidad)} {inv?.unidad || e.unidad || ""}
                  {e.proveedor ? ` · ${e.proveedor}` : ""} · {fechaDicha(e.fecha)}
                </div>
              </div>
              <div className="li-right">
                <div className="li-val">{conDinero ? fmt(importe) : "—"}</div>
                {!conDinero && (
                  <div className="text-xs text-muted">
                    {e.esConteo ? "no es dinero" : esRegreso(e) ? "regresó: ya estaba pagado" : e.yaEsEgreso ? "ya en egresos" : "ya se pagó al comprar"}
                  </div>
                )}
              </div>
              {suGasto && <div className="text-xs text-muted" style={{ flexBasis: "100%", marginTop: 4 }}>Es la misma compra que el gasto «{suGasto.concepto}» del {fechaDicha(suGasto.fecha)}: el dinero se cuenta una vez{e.ligadoPor?.nombre ? ` (lo dijo ${e.ligadoPor.nombre})` : ""}.</div>}
              {mismas.length > 0 && <div style={{ flexBasis: "100%", marginTop: 6 }}>
                <div className="text-xs" style={{ color: "var(--gold)" }}>Parece la misma compra que {mismas.length === 1 ? "un gasto ya capturado" : "alguno de estos gastos"}. Si lo es, dilo: así el dinero no sale dos veces en el flujo. Si son dos compras distintas, no hagas nada.</div>
                {mismas.map(g => <div key={g.id} className="flex-b" style={{ marginTop: 4, gap: 8 }}><span className="text-xs">{g.concepto} · {fechaDicha(g.fecha)} · {fmt(g.monto)}{g.cajachicaId ? " · de caja chica" : ""}</span><button className="btn btn-outline btn-sm" style={{ flex: "0 0 auto" }} aria-label={`Es la misma compra que ${g.concepto}`} onClick={() => esLaMisma(g)}>Es la misma compra</button></div>)}
              </div>}
            </div>
          );
        })}
        {tab === "movimientos" && (() => {
          // Todo lo que entró, se entregó, se usó, se perdió o se contó (renglonesDelAlmacen): sólo salía lo tecleado en una actividad.
          const l = renglonesDelAlmacen({ eventos: data.eventos || [], entradas: data.entradas_inv || [], actividades: data.actividades || [], inventario: data.inventario || [], parcelas: data.parcelas || [], maquinaria: data.maquinaria || [] });
          if (!l.length) return <div className="text-muted text-sm" style={{ textAlign: "center", padding: 24 }}>Todavía no hay movimientos en el almacén.</div>;
          return <>
            {l.slice(0, 60).map(x => (
              <div key={x.id} className="list-item">
                <div className="li-icon"><Ic e={data.inventario.find(i => i.id === x.articuloId)?.emoji || "📦"} /></div>
                <div className="li-body"><div className="li-title">{x.articulo || "—"}</div><div className="li-sub">{x.que}{x.detalle ? ` · ${x.detalle}` : ""} · {fechaDicha(x.fecha)}</div></div>
                <div className="li-right"><div className={`li-val${x.cambia < 0 ? " text-red" : ""}`}>{x.cambia > 0 ? "+" : x.cambia < 0 ? "−" : ""}{fmtN(x.cambia ? Math.abs(x.cambia) : x.cantidad)} {x.unidad}</div>{!x.cambia && <div className="text-xs text-muted">no cambia lo que hay</div>}</div>
              </div>
            ))}
            <YMas n={l.length} de={60} />
          </>;
        })()}
      </div>
      {editItem && (
        <EditorRegistro
          seccion="inventario" registro={editItem} titulo={editItem.nombre} upd={upd} del={del}
          campos={[
            ["nombre", "Nombre", "text"],
            ["emoji", "Emoji", "text"],
            ["cat", "Categoría", "text"],
            ["unidad", "Unidad", "text"],
            ["costo_unit", "Costo unitario", "number"],
            ["minimo", "Stock mínimo", "number"],
          ]}
          onClose={() => setEditItem(null)}
        />
      )}
    </div>
  );
}

export default AdminInventario;

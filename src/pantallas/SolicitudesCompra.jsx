// La pantalla «SolicitudesCompra» y lo que sólo ella usa. Salió de App.jsx TAL CUAL (etapa 3 de docs/PARTIR-APP.md): se baja hasta
// que se abre (src/perezosa.jsx). Lo que comparte con otras pantallas lo trae de ../piezas.jsx.
import { avisar, preguntar } from "../avisar.js";
import { unico, fechaDicha, enPlural } from "../calculos.js";
import { useState } from "react";
import { movimientoDeSiempre, instanteDe } from "../movimientos.js";
import { revisarArticulo } from "../almacen.js";
import { Ic } from "../icons.jsx";
import { fmt, formatearTelefonoMX } from "../calculos";
import { today, quienDe } from "../piezas.jsx";
import { opsDeLaCompra, OpcionFiado, SiEsFiado, puedeFiado } from "../partes/deudas.jsx";

// Arma el mensaje de WhatsApp para COTIZAR una solicitud de compra.
// Si se pasa un proveedor con teléfono, va directo a él; si no, abre WhatsApp genérico.
function urlWhatsAppCotizacion(solicitud, proveedor) {
  const partes = [];
  partes.push(`*SOLICITUD DE COTIZACIÓN*`);
  partes.push(`Agroselectos P&A`);
  partes.push(``);
  if (proveedor && proveedor.nombre) partes.push(`Para: ${proveedor.nombre}`);
  partes.push(`Buen día, necesito cotización de lo siguiente:`);
  partes.push(``);
  (solicitud.items || []).forEach((it, i) => {
    const cant = it.cantidad ? `${it.cantidad}${it.unidad ? " " + it.unidad : ""}` : "";
    const linea = `${i + 1}. ${it.nombre}${cant ? " — " + cant : ""}${it.nota ? " (" + it.nota + ")" : ""}`;
    partes.push(linea);
  });
  partes.push(``);
  if (solicitud.paraCuando) partes.push(`Se necesita para: ${solicitud.paraCuando}`);
  partes.push(`Quedo atento a precio y disponibilidad. ¡Gracias!`);
  const mensaje = encodeURIComponent(partes.join("\n"));
  const tel = proveedor && proveedor.telefono ? formatearTelefonoMX(proveedor.telefono) : "";
  return tel ? `https://wa.me/${tel}?text=${mensaje}` : `https://wa.me/?text=${mensaje}`;
}

/* ════════════ SOLICITUDES DE COMPRA ════════════ */
/* Cualquiera crea solicitudes itemizadas. Finanzas/admin/encargados las gestionan.
   Botón de WhatsApp para cotizar con proveedores. */
function SolicitudesCompra({ data, add, upd, del, setInv, aplicarLote, session, onClose }) {
  const rol = session.role;
  const puedeGestionar = ["admin", "finanzas", "encargado", "dueno"].includes(rol);
  const puedeConfirmarCompra = ["admin", "finanzas"].includes(rol);
  const [showForm, setShowForm] = useState(false);
  const [verSolic, setVerSolic] = useState(null); // solicitud abierta en detalle
  const [filtro, setFiltro] = useState("todas"); // todas | pendiente | cotizando | comprada
  const [confirmarCompra, setConfirmarCompra] = useState(null); // solicitud que se está convirtiendo en compra

  // Formulario de nueva solicitud
  const F0 = { paraCuando: "", notas: "", items: [] };
  const [form, setForm] = useState(F0);
  const [itemTmp, setItemTmp] = useState({ insumoId: "", nombre: "", cantidad: "", unidad: "", nota: "" });

  // Mis solicitudes (las que creé) o todas (si gestiono)
  const solicitudes = (data.solicitudes_compra || [])
    .filter(s => puedeGestionar || (s.creadaPor && s.creadaPor.id === session.id))
    .filter(s => filtro === "todas" || s.estado === filtro)
    .sort((a, b) => (b.fecha || "").localeCompare(a.fecha || ""));

  const agregarItem = () => {
    const nombre = itemTmp.insumoId
      ? (data.inventario.find(i => i.id === itemTmp.insumoId)?.nombre || itemTmp.nombre)
      : itemTmp.nombre.trim();
    if (!nombre) { avisar("Escribe o elige un producto."); return; }
    const inv = itemTmp.insumoId ? data.inventario.find(i => i.id === itemTmp.insumoId) : null;
    setForm(f => ({
      ...f,
      items: [...f.items, {
        id: `it${unico()}`,
        insumoId: itemTmp.insumoId || null,
        nombre,
        cantidad: itemTmp.cantidad || "",
        unidad: itemTmp.unidad || (inv?.unidad || ""),
        nota: itemTmp.nota.trim(),
      }],
    }));
    setItemTmp({ insumoId: "", nombre: "", cantidad: "", unidad: "", nota: "" });
  };

  const quitarItem = (id) => setForm(f => ({ ...f, items: f.items.filter(x => x.id !== id) }));

  const guardar = () => {
    if (form.items.length === 0) { avisar("Agrega al menos un producto a la solicitud."); return; }
    add("solicitudes_compra", {
      fecha: today(),
      paraCuando: form.paraCuando,
      notas: form.notas,
      items: form.items,
      estado: "pendiente",
      creadaPor: { id: session.id, nombre: session.nombre || "", rol },
    });
    setForm(F0);
    setShowForm(false);
  };

  const cambiarEstado = (s, nuevoEstado) => upd("solicitudes_compra", { ...s, estado: nuevoEstado });

  const badgeColor = (estado) => estado === "comprada" ? "green" : estado === "cotizando" ? "gold" : estado === "cancelada" ? "red" : "blue";
  const estadoLabel = (estado) => ({ pendiente: "Pendiente", cotizando: "Cotizando", comprada: "Comprada", cancelada: "Cancelada" }[estado] || estado);

  // ── Vista detalle de una solicitud ──
  if (verSolic) {
    const s = (data.solicitudes_compra || []).find(x => x.id === verSolic.id) || verSolic;
    return (
      <div>
        <div className="top-bar">
          <button className="btn-ghost" onClick={() => setVerSolic(null)}>‹</button>
          <h2>Solicitud de compra</h2>
        </div>
        <div className="section-pad">
          <div className="card">
            <div className="flex-b mb-2">
              <span className={`badge badge-${badgeColor(s.estado)}`}>{estadoLabel(s.estado)}</span>
              <span className="text-xs text-muted">{fechaDicha(s.fecha)}</span>
            </div>
            <div className="text-sm text-muted">Solicitó: {s.creadaPor?.nombre || "—"} ({s.creadaPor?.rol || "—"})</div>
            {s.paraCuando && <div className="text-sm mt-1">📅 Para: {s.paraCuando}</div>}
            {s.notas && <div className="text-sm mt-2" style={{ fontStyle: "italic" }}>{s.notas}</div>}
          </div>

          <div className="card">
            <div className="card-title">Productos ({s.items?.length || 0})</div>
            {(s.items || []).map((it, i) => (
              <div key={it.id || i} className="list-item">
                <div className="li-body">
                  <div className="li-title">{i + 1}. {it.nombre}</div>
                  <div className="li-sub">
                    {it.cantidad ? `${it.cantidad} ${it.unidad || ""}` : "cantidad sin especificar"}
                    {it.nota ? ` · ${it.nota}` : ""}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {puedeGestionar && (
            <>
              <div className="card">
                <div className="card-title">Cotizar por WhatsApp</div>
                <div className="text-sm text-muted mb-3">Manda la lista a un proveedor para pedir precio. Elige uno o mándalo genérico.</div>
                {(data.proveedores || []).length > 0 && (
                  <div style={{ marginBottom: 10 }}>
                    {(data.proveedores || []).map(pv => (
                      <a key={pv.id} className="btn btn-outline btn-sm mb-2" style={{ width: "100%", textDecoration: "none", display: "block" }}
                         href={urlWhatsAppCotizacion(s, pv)} target="_blank" rel="noopener noreferrer"
                         onClick={() => { if (s.estado === "pendiente") cambiarEstado(s, "cotizando"); }}>
                        📲 {pv.nombre}{pv.telefono ? "" : " (elegir contacto)"}
                      </a>
                    ))}
                  </div>
                )}
                <a className="btn btn-accent btn-sm" style={{ width: "100%", textDecoration: "none", display: "block" }}
                   href={urlWhatsAppCotizacion(s, null)} target="_blank" rel="noopener noreferrer"
                   onClick={() => { if (s.estado === "pendiente") cambiarEstado(s, "cotizando"); }}><Ic e="📲" /> Mandar genérico (elegir contacto)
                </a>
              </div>

              {puedeConfirmarCompra && s.estado !== "comprada" && s.estado !== "cancelada" && (
                <div className="card" style={{ background: "rgba(228,178,63,.06)", border: "1px solid rgba(228,178,63,.25)" }}>
                  <div className="card-title">Registrar la compra</div>
                  <div className="text-sm text-muted mb-3">Cuando ya compraste estos productos, regístralo aquí: entrarán al inventario y se registrará el gasto en finanzas, todo de una vez.</div>
                  <button className="btn btn-accent" style={{ width: "100%" }} onClick={() => setConfirmarCompra(s)}>
                    Confirmar compra y mover inventario
                  </button>
                </div>
              )}

              {s.estado === "comprada" && (
                <div className="card" style={{ background: "rgba(228,178,63,.08)" }}>
                  <div className="text-sm" style={{ color: "var(--safe)", fontWeight: 700 }}>✓ Compra registrada</div>
                  <div className="text-xs text-muted mt-1">Los productos entraron al inventario y el gasto quedó en finanzas.</div>
                </div>
              )}

              <div className="card">
                <div className="card-title">Cambiar estado</div>
                <div className="gap-row" style={{ flexWrap: "wrap" }}>
                  {["pendiente", "cotizando", "cancelada"].map(est => (
                    <button key={est} className={`btn btn-sm ${s.estado === est ? "btn-accent" : "btn-outline"}`}
                            style={{ flex: "1 1 45%" }} onClick={() => cambiarEstado(s, est)}>
                      {estadoLabel(est)}
                    </button>
                  ))}
                </div>
                <div className="text-xs text-muted mt-2">El estado "comprada" se asigna al confirmar la compra arriba.</div>
              </div>

              <button className="btn btn-danger" onClick={async () => { if ((await preguntar("¿Borrar esta solicitud?"))) { del("solicitudes_compra", s.id); setVerSolic(null); } }}><Ic e="🗑" /> Borrar solicitud
              </button>
            </>
          )}
        </div>
        {confirmarCompra && (
          <ConfirmarCompraModal
            solicitud={confirmarCompra} data={data} add={add} upd={upd} setInv={setInv} aplicarLote={aplicarLote} session={session}
            onClose={() => setConfirmarCompra(null)}
            onHecho={() => { setConfirmarCompra(null); }}
          />
        )}
      </div>
    );
  }

  // ── Vista principal: lista + crear ──
  return (
    <div>
      <div className="top-bar">
        {onClose && <button className="btn-ghost" onClick={onClose}>‹</button>}
        <h2>Solicitudes de compra</h2>
      </div>
      <div className="section-pad">
        {!showForm && (
          <button className="btn btn-accent mb-3" style={{ width: "100%" }} onClick={() => setShowForm(true)}>
            + Nueva solicitud
          </button>
        )}

        {showForm && (
          <div className="card">
            <div className="card-title">Nueva solicitud de compra</div>

            <div className="form-group">
              <label className="form-label">¿Para cuándo se necesita? (opcional)</label>
              <input className="inp" placeholder="Ej: esta semana, antes del viernes..." value={form.paraCuando} onChange={e => setForm(f => ({ ...f, paraCuando: e.target.value }))} />
            </div>

            <div style={{ borderTop: "1px solid var(--border)", paddingTop: 12, marginTop: 4 }}>
              <div className="card-title">Agregar producto</div>
              <div className="form-group">
                <label className="form-label">Del inventario (opcional)</label>
                <select className="inp" value={itemTmp.insumoId} onChange={e => {
                  const inv = data.inventario.find(i => i.id === e.target.value);
                  setItemTmp(x => ({ ...x, insumoId: e.target.value, nombre: inv?.nombre || "", unidad: inv?.unidad || "" }));
                }}>
                  <option value="">— Escribir libre —</option>
                  {(data.inventario || []).map(i => <option key={i.id} value={i.id}>{i.emoji || ""} {i.nombre}</option>)}
                </select>
              </div>
              {!itemTmp.insumoId && (
                <div className="form-group">
                  <label className="form-label">Producto (texto libre)</label>
                  <input className="inp" placeholder="Ej: Urea, Glifosato, semilla..." value={itemTmp.nombre} onChange={e => setItemTmp(x => ({ ...x, nombre: e.target.value }))} />
                </div>
              )}
              <div className="gap-row">
                <div className="form-group" style={{ flex: 1 }}>
                  <label className="form-label">Cantidad</label>
                  <input type="number" className="inp" placeholder="0" value={itemTmp.cantidad} onChange={e => setItemTmp(x => ({ ...x, cantidad: e.target.value }))} />
                </div>
                <div className="form-group" style={{ flex: 1 }}>
                  <label className="form-label">Unidad</label>
                  <input className="inp" placeholder="kg, L, pza..." value={itemTmp.unidad} onChange={e => setItemTmp(x => ({ ...x, unidad: e.target.value }))} />
                </div>
              </div>
              <div className="form-group">
                <label className="form-label">Nota (opcional)</label>
                <input className="inp" placeholder="Marca, urgencia, detalle..." value={itemTmp.nota} onChange={e => setItemTmp(x => ({ ...x, nota: e.target.value }))} />
              </div>
              <button className="btn btn-outline btn-sm" style={{ width: "100%" }} onClick={agregarItem}>+ Agregar a la lista</button>
            </div>

            {form.items.length > 0 && (
              <div style={{ marginTop: 14 }}>
                <div className="card-title">Lista ({form.items.length})</div>
                {form.items.map((it, i) => (
                  <div key={it.id} className="list-item">
                    <div className="li-body">
                      <div className="li-title">{i + 1}. {it.nombre}</div>
                      <div className="li-sub">{it.cantidad ? `${it.cantidad} ${it.unidad || ""}` : "—"}{it.nota ? ` · ${it.nota}` : ""}</div>
                    </div>
                    <button className="btn btn-danger btn-sm" style={{ flex: "0 0 auto" }} onClick={() => quitarItem(it.id)}>✕</button>
                  </div>
                ))}
              </div>
            )}

            <div className="form-group" style={{ marginTop: 12 }}>
              <label className="form-label">Notas generales (opcional)</label>
              <textarea className="inp" placeholder="Cualquier comentario para quien gestione la compra..." value={form.notas} onChange={e => setForm(f => ({ ...f, notas: e.target.value }))} />
            </div>

            <div className="gap-row mt-2">
              <button className="btn btn-outline" style={{ flex: 1 }} onClick={() => { setForm(F0); setShowForm(false); }}>Cancelar</button>
              <button className="btn btn-accent" style={{ flex: 1.5 }} onClick={guardar}>Enviar solicitud</button>
            </div>
          </div>
        )}

        {!showForm && (
          <>
            {puedeGestionar && (
              <div className="tabs-pill mb-3">
                {[["todas", "Todas"], ["pendiente", "Pendientes"], ["cotizando", "Cotizando"], ["comprada", "Compradas"]].map(([v, lb]) => (
                  <button key={v} className={`tab-pill${filtro === v ? " active" : ""}`} onClick={() => setFiltro(v)}>{lb}</button>
                ))}
              </div>
            )}
            {solicitudes.length === 0 && <div className="text-muted text-sm" style={{ textAlign: "center", padding: "32px 0" }}>Sin solicitudes {filtro !== "todas" ? `(${estadoLabel(filtro).toLowerCase()})` : ""}</div>}
            {solicitudes.map(s => (
              <div key={s.id} className="card" style={{ cursor: "pointer" }} onClick={() => setVerSolic(s)}>
                <div className="flex-b mb-1">
                  <span className={`badge badge-${badgeColor(s.estado)}`}>{estadoLabel(s.estado)}</span>
                  <span className="text-xs text-muted">{fechaDicha(s.fecha)}</span>
                </div>
                <div className="font-bold">{enPlural(`${s.items?.length || 0} producto(s)`)}</div>
                <div className="text-sm text-muted" style={{ marginTop: 2 }}>
                  {(s.items || []).slice(0, 3).map(it => it.nombre).join(", ")}{(s.items?.length || 0) > 3 ? "..." : ""}
                </div>
                {puedeGestionar && <div className="text-xs text-muted" style={{ marginTop: 4 }}>Solicitó: {s.creadaPor?.nombre || "—"}</div>}
                {s.paraCuando && <div className="text-xs" style={{ color: "var(--accent)", marginTop: 2 }}><Ic e="📅" /> {s.paraCuando}</div>}
              </div>
            ))}
          </>
        )}
      </div>
    </div>
  );
}

/* ════════════ MODAL: CONFIRMAR COMPRA DE UNA SOLICITUD ════════════ */
/* Convierte una solicitud en compra real: cada item entra al inventario
   (subiendo existencia y recalculando costo promedio) y genera su egreso
   en finanzas. La solicitud queda marcada como "comprada". */
function ConfirmarCompraModal({ solicitud, data, add, upd, setInv, aplicarLote, session, onClose, onHecho }) {
  // Pre-llenar cada item de la solicitud con: insumo destino, cantidad y costo.
  // Si el item ya venía ligado a un insumo del inventario, se respeta.
  const [lineas, setLineas] = useState(() => (solicitud.items || []).map(it => {
    // Intentar adivinar el insumo por nombre si no trae insumoId
    let insumoId = it.insumoId || "";
    if (!insumoId) {
      const m = (data.inventario || []).find(i => i.nombre.toLowerCase() === (it.nombre || "").toLowerCase());
      if (m) insumoId = m.id;
    }
    return {
      idLinea: it.id || `l${Math.random()}`,
      insumoId: insumoId || "__nuevo__",
      nombreNuevo: insumoId ? "" : (it.nombre || ""),
      cat: "nutricion",
      unidad: it.unidad || "kg",
      cantidad: it.cantidad || "",
      costoTotal: "",
    };
  }));
  const [proveedor, setProveedor] = useState("");
  const [fecha, setFecha] = useState(today());
  const [guardando, setGuardando] = useState(false);
  const [metodo, setMetodo] = useState(""), [vencimiento, setVencimiento] = useState(""), [yaEstaba, setYaEstaba] = useState({});

  const setLinea = (idLinea, campo, valor) => setLineas(ls => ls.map(l => l.idLinea === idLinea ? { ...l, [campo]: valor } : l));

  const totalCompra = lineas.reduce((s, l) => s + (parseFloat(l.costoTotal) || 0), 0);

  const confirmar = () => {
    // Validar
    for (const l of lineas) {
      const cant = parseFloat(l.cantidad) || 0;
      if (cant <= 0) { avisar("Cada producto necesita una cantidad mayor a cero."); return; }
      if (l.insumoId === "__nuevo__" && !l.nombreNuevo.trim()) { avisar("Escribe el nombre del insumo nuevo."); return; }
      if (l.insumoId === "__nuevo__") { const rv = revisarArticulo({ nombre: l.nombreNuevo, unidad: l.unidad }, data.inventario); if (!rv.ok) { avisar(rv.dice); return; } }
    }
    if (metodo === "credito" && !proveedor.trim()) { avisar("Falta el proveedor: es a quién se le debe."); return; }
    if (guardando) return;
    setGuardando(true);

    // Armar las operaciones de catálogo y de dinero en un solo lote (un solo re-render).
    // LA EXISTENCIA NO SE ESCRIBE: lo que llegó entra como un MOVIMIENTO del almacén, con su costo, igual que una entrada
    // capturada en Inventario. (Antes aquí se le escribía al artículo la existencia y el costo promedio ya calculados:
    // lo que entraba no subía la existencia y el costo de lo ya consumido cambiaba hacia atrás.)
    // Los identificadores salen de la solicitud y del renglón: registrar la misma compra desde dos teléfonos es el
    // mismo gasto, la misma entrada y el mismo movimiento, no dos.
    const ops = [], gastos = [], movimientos = [];
    const ahora = new Date().toISOString(), quien = quienDe(session);
    lineas.forEach((l, idx) => {
      const cant = parseFloat(l.cantidad) || 0;
      const costo = parseFloat(l.costoTotal) || 0;
      let insumoId = l.insumoId;
      let articulo = null;

      if (insumoId === "__nuevo__") {
        insumoId = `inv-sol-${solicitud.id}-${idx}`;
        articulo = { id: insumoId, nombre: l.nombreNuevo.trim(), cat: l.cat, unidad: l.unidad, existencia: 0, costo_unit: 0, minimo: 0, emoji: "🧪" };
        ops.push({ tipo: "add", sec: "inventario", item: articulo });
      } else {
        articulo = (data.inventario || []).find(i => i.id === insumoId);
        if (!articulo) return;
      }
      const nombreInsumo = articulo.nombre;
      const ev = movimientoDeSiempre({ articulo, delta: cant, movimiento: { concepto: `Compra de la solicitud${proveedor ? ` · ${proveedor}` : ""}`, costoUnit: costo > 0 ? costo / cant : null, ref: solicitud.id }, quien, cuando: instanteDe(fecha, today(), ahora), fecha });
      if (ev) movimientos.push({ ...ev, id: `alm_entrada-solicitud-${solicitud.id}-${idx}`, capturado: ahora });

      if (costo > 0) {
        gastos.push({
          id: `eg-sol-${solicitud.id}-${idx}`, fecha, concepto: `Compra: ${nombreInsumo}`, categoria: "insumos", destinoInsumo: "inventario",
          monto: costo, proveedor, solicitudId: solicitud.id, ...(metodo ? { metodo } : {}),
          registradoPor: { rol: session.role, id: session.id, nombre: session.nombre || "" },
        });
      }
      ops.push({ tipo: "add", sec: "entradas_inv", item: {
        id: `ei-sol-${solicitud.id}-${idx}`, fecha, insumoId, cantidad: cant, costo_total: costo, proveedor, factura: "",
        concepto: "Compra desde solicitud",
        // Arriba ya se escribio el egreso con este importe. Sin esta marca, la
        // compra se cuenta dos veces en todos los totales.
        yaEsEgreso: costo > 0, ...(costo > 0 ? { egresoId: `eg-sol-${solicitud.id}-${idx}` } : {}),
        nombre: nombreInsumo, unidad: articulo.unidad || "", ...(ev ? { _evento: `alm_entrada-solicitud-${solicitud.id}-${idx}` } : {}),
      }});
    });

    // Un gasto por producto. Si se quedó a deber, una deuda por el total (src/deudas.js): el dinero sale al abonarle. Nada se guarda a
    // medias: si a lo fiado le falta algo se dice, y no entra ni al almacén ni a finanzas.
    const g = gastos.length ? opsDeLaCompra(gastos, { vencimiento, yaEstaba, data, session, concepto: gastos.map(x => x.concepto.replace(/^Compra: /, "")).join(", ") }) : { ok: true, ops: [] };
    if (!g.ok) { setGuardando(false); avisar(g.dice); return; }
    ops.push(...g.ops);

    // Marcar la solicitud como comprada (misma operación en lote)
    ops.push({ tipo: "upd", sec: "solicitudes_compra", item: {
      ...solicitud, estado: "comprada",
      compraInfo: { fecha, proveedor, total: totalCompra, confirmadaPor: { id: session.id, nombre: session.nombre || "" } },
    }});

    // Aplicar TODO de una vez (un solo render, sin bloqueo)
    aplicarLote(ops);
    movimientos.forEach(ev => add("eventos", ev));

    avisar(metodo === "credito" ? `Compra registrada: los productos entraron al inventario, y lo que se debe a ${proveedor.trim()} quedó en Deudas.` : "Compra registrada: los productos entraron al inventario y el gasto quedó en finanzas.");
    onHecho && onHecho();
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-sheet" onClick={e => e.stopPropagation()} style={{ maxHeight: "90vh", overflowY: "auto" }}>
        <div className="flex-b mb-3">
          <h3 style={{ margin: 0, fontSize: 18 }}>Confirmar compra</h3>
          <button className="btn-ghost" onClick={onClose} style={{ fontSize: 20 }}>✕</button>
        </div>
        <div className="text-sm text-muted mb-3">Revisa y ajusta lo que realmente se compró. Al confirmar, entra al inventario y se registra el gasto.</div>

        {lineas.map((l, idx) => {
          const itemOrig = (solicitud.items || [])[idx];
          return (
            <div key={l.idLinea} className="card" style={{ padding: "12px 14px" }}>
              <div className="font-bold text-sm mb-2">{itemOrig?.nombre || `Producto ${idx + 1}`}</div>
              <div className="form-group">
                <label className="form-label">¿A qué insumo del inventario?</label>
                <select className="inp" value={l.insumoId} onChange={e => setLinea(l.idLinea, "insumoId", e.target.value)}>
                  {(data.inventario || []).map(i => <option key={i.id} value={i.id}>{i.emoji || ""} {i.nombre}</option>)}
                  <option value="__nuevo__">Insumo nuevo</option>
                </select>
              </div>
              {l.insumoId === "__nuevo__" && (
                <div className="inp-row">
                  <div className="form-group" style={{ flex: 2 }}><label className="form-label">Nombre nuevo</label><input className="inp" value={l.nombreNuevo} onChange={e => setLinea(l.idLinea, "nombreNuevo", e.target.value)} /></div>
                  <div className="form-group" style={{ flex: 1 }}><label className="form-label">Unidad</label>
                    <select className="inp" value={l.unidad} onChange={e => setLinea(l.idLinea, "unidad", e.target.value)}>
                      {["kg", "L", "ton", "saco", "pieza", "caja"].map(u => <option key={u}>{u}</option>)}
                    </select>
                  </div>
                </div>
              )}
              <div className="inp-row">
                <div className="form-group" style={{ flex: 1 }}><label className="form-label">Cantidad</label><input type="number" className="inp" value={l.cantidad} onChange={e => setLinea(l.idLinea, "cantidad", e.target.value)} /></div>
                <div className="form-group" style={{ flex: 1 }}><label className="form-label">Costo total ($)</label><input type="number" className="inp" value={l.costoTotal} onChange={e => setLinea(l.idLinea, "costoTotal", e.target.value)} /></div>
              </div>
            </div>
          );
        })}

        <div className="inp-row">
          <div className="form-group" style={{ flex: 1 }}><label className="form-label">Proveedor</label><input className="inp" value={proveedor} onChange={e => setProveedor(e.target.value)} /></div>
          <div className="form-group" style={{ flex: 1 }}><label className="form-label">Fecha</label><input type="date" className="inp" value={fecha} onChange={e => setFecha(e.target.value)} max={today()} /></div>
        </div>
        {puedeFiado(session) && <div className="form-group"><label className="form-label" htmlFor="sc-met">¿Cómo se pagó?</label><select id="sc-met" className="inp" value={metodo} onChange={e => setMetodo(e.target.value)}><option value="">Ya se pagó</option>{OpcionFiado({ session })}</select></div>}
        <SiEsFiado metodo={metodo} vencimiento={vencimiento} desde={fecha} falta={!proveedor.trim()} onVencimiento={setVencimiento} data={data} gastos={lineas.map(l => ({ proveedor, fecha, monto: l.costoTotal }))} yaEstaba={yaEstaba} onYaEstaba={setYaEstaba} />

        <div className="card" style={{ background: "var(--surface2)", padding: "10px 14px" }}>
          <div className="flex-b"><span className="font-bold">Total de la compra</span><span className="font-bold text-accent">{fmt(totalCompra)}</span></div>
        </div>

        <div className="gap-row" style={{ marginTop: 12 }}>
          <button className="btn btn-outline" style={{ flex: 1 }} onClick={onClose}>Cancelar</button>
          <button className="btn btn-accent" style={{ flex: 1.5 }} onClick={confirmar} disabled={guardando}>Confirmar e ingresar</button>
        </div>
      </div>
    </div>
  );
}

export default SolicitudesCompra;

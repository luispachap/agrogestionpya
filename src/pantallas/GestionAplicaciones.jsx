// La pantalla «GestionAplicaciones» y lo que sólo ella usa. Salió de App.jsx TAL CUAL (etapa 3 de docs/PARTIR-APP.md): se baja hasta
// que se abre (src/perezosa.jsx). Lo que comparte con otras pantallas lo trae de ../piezas.jsx.
import { porQue } from "../porQue.js";
import { avisar, preguntar, pedirTexto } from "../avisar.js";
import { unico, fechaDicha, cuantos, enPlural } from "../calculos.js";
import { useState, useEffect, useMemo } from "react";
import { revisarAntesDeAplicar, DIAS_MISMO_INGREDIENTE, climaDelDia, climaEnPalabras, loDichoDeAplicacion } from "../antesDeAplicar.js";
import { leerPronosticoGuardado, traerPronostico, describirEdad } from "../clima.js";
import { mezclaPorTanque } from "../mezcla.js";
import { dondePedirClima } from "../climaInicio.js";
import { ajusteVigente } from "../cuadrillas.js";
import { quienesDe, textoDe as textoDeQuienes } from "../ejecucion.js";
import { Ic } from "../icons.jsx";
import { fmt, fmtN, estaCancelado, marcarCancelado } from "../calculos";
import { rotuloDeParcela, enUso } from "../facilidad.js";
import { today, SelloCancelado, siembraEnFecha, YMas } from "../piezas.jsx";
import { aplicadoSinDecirConQue } from "../porPersona.js";
import { catalogoDeClaves } from "../claves.js";

/* Genera un reporte de texto de una aplicación y lo comparte o descarga.
   Replica el formato de los reportes de fertirriego en Excel. */
function generarReporteAplicacion(a, parcela) {
  const lineas = [];
  lineas.push("REPORTE DE " + (a.tipo || "APLICACIÓN").toUpperCase());
  lineas.push("Agroselectos P&A");
  lineas.push("");
  lineas.push("Parcela: " + (parcela?.nombre || "—"));
  lineas.push("Cultivo: " + (a.cultivo || "—"));
  lineas.push("Superficie: " + (a.superficie || 0) + " ha");
  lineas.push("Fecha: " + a.fecha);
  lineas.push("");
  lineas.push("PRODUCTOS APLICADOS");
  lineas.push("Producto | Dosis | Total");
  (a.productos || []).forEach(pr => {
    lineas.push(pr.nombre + " | " + pr.dosis + " " + pr.unidad + " | " + fmtN(pr.total));
  });
  if (a.notas) { lineas.push(""); lineas.push("Notas: " + a.notas); }
  lineas.push("");
  lineas.push("Generado con AgroGestión — " + today());
  const texto = lineas.join("\n");
  // Intentar compartir; si no se puede, descargar como archivo de texto
  if (navigator.share) {
    navigator.share({ title: "Reporte de aplicación", text: texto }).catch(() => descargarTexto(texto, a));
  } else {
    descargarTexto(texto, a);
  }
}
function descargarTexto(texto, a) {
  try {
    const blob = new Blob([texto], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const el = document.createElement("a");
    el.href = url;
    el.download = "reporte-" + (a.tipo || "aplicacion").toLowerCase().replace(/\s+/g, "-") + "-" + a.fecha + ".txt";
    document.body.appendChild(el);
    el.click();
    document.body.removeChild(el);
    URL.revokeObjectURL(url);
  } catch (e) {
    avisar("No se pudo generar el archivo: " + porQue(e));
  }
}

/* ──── Gestión de aplicaciones (fertirriego / tratamientos) ──── */
function GestionAplicaciones({ data, add, upd, del, setInv, session, onClose, dicho = "", parcelaInicial = "" }) {
  // Desde la página de una parcela se llega con la forma abierta y esa parcela puesta.
  const [showForm, setShowForm] = useState(!!parcelaInicial);
  const [detalle, setDetalle] = useState(null);
  const [filtroParcela, setFiltroParcela] = useState("");
  // El tanque y el agua por hectárea casi nunca cambian: se proponen los de la última aplicación que los dijo.
  const ultMezcla = [...(data.aplicaciones || [])].filter(x => x.tanqueL && x.aguaLHa && !x.cancelado).sort((x, y) => String(y.fecha).localeCompare(String(x.fecha)))[0] || null;
  const F0 = { parcelaId: "", tipo: "Fertirriego", fecha: today(), notas: "", productos: [], aplicaron: [], indicoId: "", ...(ultMezcla ? { tanqueL: ultMezcla.tanqueL, aguaLHa: ultMezcla.aguaLHa } : {}) };
  // Quién pudo aplicar o indicar: la gente que la app conoce. Una aplicación puede tener varios aplicadores.
  const genteAp = [...(data.trabajadores || []), ...(data.encargados || []), ...(data.agronomos || []), { id: session.id, nombre: session.nombre }].filter((x, i, l) => x?.id && x.nombre && x.activo !== false && l.findIndex(y => y.id === x.id) === i).map(x => ({ id: x.id, nombre: x.nombre })).sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
  const catalogosAp = { trabajadores: data.trabajadores, encargados: data.encargados, agronomos: data.agronomos };
  const [form, setForm] = useState(parcelaInicial ? { ...F0, parcelaId: parcelaInicial } : F0);
  // Vino de lo que se le dijo al asistente: la forma abre con lo que se alcanzó a entender. Nada se guarda solo.
  const [deLoDicho, setDeLoDicho] = useState(null);
  useEffect(() => {
    if (!dicho) return;
    const d = loDichoDeAplicacion(dicho, { parcelas: data.parcelas, inventario: data.inventario });
    if (!d) return;
    setForm(f => ({ ...f, parcelaId: d.parcelaId || f.parcelaId, tipo: d.tipo || f.tipo, notas: d.notas }));
    setDeLoDicho(d); setShowForm(true);
  }, [dicho]); // eslint-disable-line react-hooks/exhaustive-deps
  // Lo que se fumigó o fertilizó según el trabajo registrado, sin su producto (25 dic: aquí decía «sin aplicaciones» con setenta y ocho días en la raya).
  const hoyDia = today(), sinDecirTodas = useMemo(() => aplicadoSinDecirConQue({ aplicaciones: data.aplicaciones || [], actividades: data.actividadesContables || [], eventos: data.eventos || [], catalogo: catalogoDeClaves(data.eventos || []), hoy: hoyDia }), [data.aplicaciones, data.actividadesContables, data.eventos, hoyDia]);
  // Guardar sin decir quién aplicó se puede, pero nunca sin que la pantalla lo advierta antes.
  const [avisoSinAplicador, setAvisoSinAplicador] = useState(false);
  const [prod, setProd] = useState({ nombre: "", dosis: "", unidad: "kg/ha", insumoId: "", ingredienteActivo: "", paraQueSirve: "", tipoAgro: "" });

  // REVISAR ANTES DE APLICAR (src/antesDeAplicar.js): el clima de hoy para ese tipo, el mismo ingrediente reciente en la
  // parcela y la dosis contra la recomendada. Avisa; no bloquea.
  const [pron, setPron] = useState(() => leerPronosticoGuardado());
  useEffect(() => {
    if (!showForm) return;
    const edad = pron?.guardadoEn ? describirEdad({ guardadoEn: pron.guardadoEn }) : null;
    if (edad?.fresco) return;
    const donde = dondePedirClima({ ranchos: data.ranchos, parcelas: data.parcelas, eventos: data.eventos });
    if (!donde) return;
    let vivo = true;
    traerPronostico({ lat: donde.lat, lon: donde.lon }).then(r => { if (vivo && r.pronostico) setPron({ pronostico: r.pronostico, guardadoEn: r.guardadoEn }); });
    return () => { vivo = false; };
  }, [showForm]); // eslint-disable-line react-hooks/exhaustive-deps
  const parcelaSel = data.parcelas.find(p => p.id === form.parcelaId);
  const superficie = Number(parcelaSel?.hectareas) || 0;
  // SIN HECTÁREAS NO SE CALLA (5 dic). Las dosis van por hectárea: con la parcela sin superficie el total salía en cero, no
  // se descontaba nada del almacén ni se cargaba costo, y la pantalla no decía nada. Ahora lo dice, deja poner las
  // hectáreas ahí mismo (el administrador o el agrónomo: hoja 60) y, si se guarda así, avisa antes.
  const puedeDecirHectareas = !!upd && ["admin", "agronomo"].includes(session?.role);
  const [haNueva, setHaNueva] = useState("");
  const ponerHectareas = () => {
    const h = Number(String(haNueva).replace(",", "."));
    if (!(h > 0)) { avisar("Escribe cuántas hectáreas son (un número mayor que cero)."); return; }
    upd("parcelas", { ...parcelaSel, hectareas: Math.round(h * 100) / 100 }); setHaNueva("");
  };

  const agregarProducto = () => {
    if (!prod.nombre || !prod.dosis) { avisar("Falta nombre o dosis del producto"); return; }
    const dosis = parseFloat(prod.dosis) || 0;
    const total = dosis * superficie;
    setForm(f => ({ ...f, productos: [...f.productos, { ...prod, dosis, total }] }));
    setProd({ nombre: "", dosis: "", unidad: "kg/ha", insumoId: "", ingredienteActivo: "", paraQueSirve: "", tipoAgro: "" });
  };

  const guardar = async (asi) => {
    if (!form.parcelaId) { avisar("Elige una parcela"); return; }
    if ((form.productos || []).length === 0) { avisar("Agrega al menos un producto"); return; }
    if ((form.aplicaron || []).length === 0 && asi !== true) { setAvisoSinAplicador(true); return; }
    // El total de cada producto se saca AL GUARDAR, con la superficie de ese momento (si las hectáreas se pusieron después
    // de agregar el producto, el total que traía era de cuando no las había).
    const conTotal = (form.productos || []).map(pr => ({ ...pr, total: (parseFloat(pr.dosis) || 0) * superficie }));
    if (!(superficie > 0) && conTotal.some(pr => pr.insumoId) && !(await preguntar(`${parcelaSel?.nombre || "Esta parcela"} no tiene hectáreas: la aplicación se guarda, pero NO se va a descontar producto del almacén ni a cargar su costo a la parcela.\n\n¿Guardarla así?`))) return;
    const apId = `ap${unico()}`;
    const { aplicaron, indicoId, ...loDemas } = form;
    // El cultivo es el de la temporada que tenía la parcela ESE día, no el anotado en la parcela; y la aplicación queda
    // ligada a esa temporada (así una siembra con aplicaciones no se puede eliminar).
    const _sb = siembraEnFecha(data, form.parcelaId, form.fecha || today());
    // Cada producto guarda el costo con que salió: si la aplicación se cancela, regresa al almacén con ESE costo.
    const productos = conTotal.map(pr => { const inv = pr.insumoId && data.inventario.find(i => i.id === pr.insumoId); return inv ? { ...pr, costoUnit: inv.costo_unit || 0 } : pr; });
    add("aplicaciones", {
      ...loDemas, productos, id: apId, cultivo: _sb?.cultivoNombre || parcelaSel?.cultivo || "", siembraId: _sb?.id || null,
      superficie, registradoPor: session.id,
      // Lo que decía el pronóstico para ese día (si se tiene): queda pegado a la aplicación para verlo después.
      ...(climaDelDia(pron?.pronostico, form.fecha || today()) ? { clima: climaDelDia(pron?.pronostico, form.fecha || today()) } : {}),
      // Quien registra no es por eso quien aplicó: si no se dice quién aplicó, queda vacío y así se enseña.
      ejecutores: genteAp.filter(g => aplicaron.includes(g.id)), ordenadoPor: genteAp.find(g => g.id === indicoId) || null,
    });
    // Descontar del inventario y calcular el costo de los insumos aplicados
    let costoAplicacion = 0;
    conTotal.forEach(pr => {
      if (pr.insumoId && pr.total > 0) {
        setInv(pr.insumoId, -pr.total);
        const inv = data.inventario.find(i => i.id === pr.insumoId);
        if (inv) costoAplicacion += (inv.costo_unit || 0) * pr.total;
      }
    });
    // Cargar el costo de los insumos a la parcela como egreso
    if (costoAplicacion > 0) {
      add("egresos", {
        fecha: form.fecha, concepto: `${form.tipo} — ${parcelaSel?.nombre || "parcela"}`,
        categoria: "insumos", monto: costoAplicacion, parcelaId: form.parcelaId,
        aplicacionId: apId, deInventario: true, registradoPor: { rol: "agronomo", id: session.id, nombre: session.nombre },
      });
    }
    setForm(F0); setShowForm(false); setAvisoSinAplicador(false);
    if (costoAplicacion > 0) avisar(`Aplicación registrada. Se descontó del inventario y se cargó ${fmt(costoAplicacion)} a la parcela.`);
  };

  if (detalle) {
    const a = (data.aplicaciones || []).find(x => x.id === detalle);
    if (!a) { setDetalle(null); return null; }
    const p = data.parcelas.find(x => x.id === a.parcelaId);
    return (
      <div>
        <div className="top-bar">
          <button className="btn-ghost" onClick={() => setDetalle(null)}>‹</button>
          <h2>Aplicación</h2>
        </div>
        <div className="section-pad">
          <div className="card">
            <div className="flex-b mb-2">
              <div className="font-bold font-syne" style={{ fontSize: 16 }}>{a.tipo}</div>
              <span className="badge badge-green">{fechaDicha(a.fecha)}</span>
            </div>
            <div className="confirm-row"><span className="cr-label">Parcela</span><span className="cr-val">{p?.nombre || "—"}</span></div>
            <div className="confirm-row"><span className="cr-label">Cultivo</span><span className="cr-val">{a.cultivo || "—"}</span></div>
            <div className="confirm-row"><span className="cr-label">Superficie</span><span className="cr-val">{a.superficie} ha</span></div>
          </div>
          {(() => { const q = quienesDe("aplicaciones", a, catalogosAp); return (
            <div className="card ap-quienes-detalle">
              <div className="card-title">Quién</div>
              <div className="confirm-row"><span className="cr-label">La aplicó</span><span className="cr-val" style={{ color: q.sabeQuienEjecuto ? undefined : "var(--gold)" }}>{q.sabeQuienEjecuto ? textoDeQuienes(q.ejecutaron) : "No se dijo quién aplicó"}</span></div>
              {!q.sabeQuienEjecuto && <div className="text-xs ap-detalle-aviso" style={{ color: "var(--gold)", margin: "2px 0 6px" }}>Atención: esta aplicación no tiene aplicadores identificados. Quien la registró no cuenta como quien la aplicó.</div>}
              <div className="confirm-row"><span className="cr-label">La indicó</span><span className="cr-val">{q.ordeno?.nombre || "No se dijo"}</span></div>
              <div className="confirm-row"><span className="cr-label">La registró</span><span className="cr-val">{q.capturo?.nombre || "No quedó anotado"}</span></div>
              <div className="confirm-row"><span className="cr-label">La confirmó</span><span className="cr-val">{q.confirmo?.nombre || "Todavía nadie"}</span></div>
              {q.origen === "registro_anterior" && <div className="text-xs text-muted" style={{ marginTop: 4 }}>Registro de antes de que se anotara quién aplica: no se le supone aplicador.</div>}
            </div>
          ); })()}
          <div className="card">
            <div className="card-title">Productos aplicados</div>
            {(a.productos || []).map((pr, i) => (
              <div key={i} className="list-item" style={{ alignItems: "flex-start" }}>
                <div className="li-icon"><Ic e="🧴" /></div>
                <div className="li-body">
                  <div className="li-title">{pr.nombre}{pr.tipoAgro ? ` · ${pr.tipoAgro}` : ""}</div>
                  <div className="li-sub">{pr.dosis} {pr.unidad}</div>
                  {pr.ingredienteActivo && <div className="text-xs text-muted" style={{ marginTop: 2 }}>I.A.: {pr.ingredienteActivo}</div>}
                  {pr.paraQueSirve && <div className="text-xs" style={{ marginTop: 2, color: "var(--accent)" }}>{pr.paraQueSirve}</div>}
                </div>
                <div className="li-right"><div className="li-val">{fmtN(pr.total)}</div><div className="li-val-sub">total</div></div>
              </div>
            ))}
          </div>
          {a.notas && <div className="card"><div className="card-title">Notas</div><div className="text-sm text-muted">{a.notas}</div></div>}
          <button className="btn btn-accent mb-2" onClick={() => generarReporteAplicacion(a, p)}><Ic e="📄" /> Generar reporte para compartir</button>
          {/* Una aplicación no se borra: borrarla dejaba su costo cargado a la parcela y el producto descontado, y quitaba
              en silencio el aviso de reentrada. Se CANCELA con su porqué: queda tachada, el producto regresa al almacén
              (un movimiento) y su costo se cancela con el mismo porqué. */}
          <SelloCancelado registro={a} />
          {!estaCancelado(a) && <button className="btn btn-danger" onClick={async () => {
            const motivo = (await pedirTexto("¿Por qué se cancela esta aplicación? (por ejemplo: se capturó por error, no se aplicó). El producto regresa al almacén y su costo se cancela."));
            if (motivo == null) return;
            if (!motivo.trim()) { avisar("Hace falta decir por qué se cancela."); return; }
            const quien = session.nombre || "—", cuando = new Date().toISOString();
            upd("aplicaciones", marcarCancelado(a, { motivo, quien, cuando }));
            (data.egresos || []).filter(e => e.aplicacionId === a.id && !estaCancelado(e)).forEach(e => upd("egresos", marcarCancelado(e, { motivo: `Se canceló la aplicación: ${motivo}`, quien, cuando })));
            const eg = (data.egresos || []).filter(e => e.aplicacionId === a.id);
            const conInsumo = (a.productos || []).filter(pr => pr.insumoId && pr.total > 0);
            conInsumo.forEach(pr => {
              // El costo con que salió; de una aplicación de antes con un solo producto, el del gasto que cargó. Si no se sabe, entra sin precio (por valuar), no al de hoy.
              const cu = pr.costoUnit ?? (conInsumo.length === 1 && eg[0] ? (Number(eg[0].monto) || 0) / pr.total : null);
              setInv(pr.insumoId, pr.total, { concepto: `Regresa: se canceló la aplicación del ${fechaDicha(a.fecha)}`, regreso: true, ...(cu > 0 ? { costoUnit: cu } : {}), fecha: today() });
            });
            setDetalle(null);
          }}><Ic e="⚠️" /> Cancelar aplicación</button>}
        </div>
      </div>
    );
  }

  const apls = [...(data.aplicaciones || [])].sort((a, b) => b.fecha.localeCompare(a.fecha)), sinDecir = sinDecirTodas.filter(x => !filtroParcela || x.parcelaId === filtroParcela);
  return (
    <div>
      <div className="top-bar">
        <button className="btn-ghost" onClick={onClose}>‹</button>
        <h2 style={{ flex: 1 }}>Aplicaciones</h2>
        <button className="btn btn-accent btn-sm" onClick={() => setShowForm(v => !v)}>{showForm ? "✕" : "+ Nueva"}</button>
      </div>
      <div className="section-pad">
        {showForm && (
          <div className="card ab">
            <div className="card-title">Registrar aplicación</div>
            {deLoDicho && <div className="text-xs" role="status" aria-label="Lo que se entendió de lo dicho" style={{ border: "1px solid var(--gold)", borderRadius: 10, padding: 8, marginBottom: 10 }}>
              <b>De lo que dijiste:</b> «{deLoDicho.notas}». {deLoDicho.parcelaId ? "Ya está puesta la parcela" : deLoDicho.dudaDeParcela.length ? `Nombraste ${deLoDicho.dudaDeParcela.join(" y ")}: escoge la parcela` : "No se reconoció la parcela: escógela"}{deLoDicho.tipo ? ` y la clase (${deLoDicho.tipo})` : ""}. {deLoDicho.productos.length ? `Del almacén nombraste ${deLoDicho.productos.map(x => x.nombre).join(", ")}: agrégalo con su dosis.` : "Agrega el producto con su dosis."} Nada se guarda hasta que tú lo guardes.
            </div>}
            <div className="form-group"><label className="form-label">Parcela</label>
              <select className="inp" value={form.parcelaId} onChange={e => setForm(f => ({ ...f, parcelaId: e.target.value }))}>
                <option value="">Seleccionar...</option>
                {enUso(data.parcelas).map(p => <option key={p.id} value={p.id}>{rotuloDeParcela(p, data.ranchos)}</option>)}
              </select>
            </div>
            <div className="inp-row">
              <div className="form-group" style={{ flex: 1 }}><label className="form-label">Tipo</label>
                <select className="inp" value={form.tipo} onChange={e => setForm(f => ({ ...f, tipo: e.target.value }))}>
                  {["Fertirriego", "Fertilización de base", "Foliar", "Control de plagas", "Fungicida", "Herbicida", "Bioestimulante", "Otro"].map(t => <option key={t}>{t}</option>)}
                </select>
              </div>
              <div className="form-group" style={{ flex: 1 }}><label className="form-label">Fecha</label>
                <input type="date" className="inp" value={form.fecha} onChange={e => setForm(f => ({ ...f, fecha: e.target.value }))} max={today()} />
              </div>
            </div>
            {parcelaSel && superficie > 0 && <div className="alert alert-blue mb-3"><span className="alert-icon"><Ic e="📐" /></span><div className="alert-body"><div className="alert-desc">Superficie: {superficie} ha — las dosis se multiplican por esta superficie</div></div></div>}
            {parcelaSel && !(superficie > 0) && <div className="alert alert-gold mb-3" role="alert" aria-label="Parcela sin hectáreas"><span className="alert-icon"><Ic e="📐" /></span><div className="alert-body">
              <div className="alert-desc">{parcelaSel.nombre} no tiene hectáreas. Las dosis van por hectárea: sin ese dato no se puede calcular cuánto producto se usó ni lo que costó.</div>
              {puedeDecirHectareas
                ? <div className="inp-row" style={{ marginTop: 8 }}><input className="inp" type="number" min="0" step="0.01" placeholder="Hectáreas" aria-label={`Hectáreas de ${parcelaSel.nombre}`} value={haNueva} onChange={e => setHaNueva(e.target.value)} /><button type="button" className="btn btn-outline btn-sm" style={{ width: "auto" }} onClick={ponerHectareas}>Guardar hectáreas</button></div>
                : <div className="text-xs" style={{ marginTop: 4 }}>Las pone un administrador o el agrónomo.</div>}
            </div></div>}

            <div className="card" style={{ background: "var(--card2)", padding: 12 }}>
              <div className="text-sm font-bold mb-2">Agregar producto</div>
              <div className="form-group"><label className="form-label">Producto</label><input className="inp" placeholder="Ej: MAP, Nitrato de calcio..." value={prod.nombre} onChange={e => setProd(p => ({ ...p, nombre: e.target.value }))} /></div>
              <div className="inp-row">
                <div className="form-group" style={{ flex: 1 }}><label className="form-label">Dosis</label><input type="number" className="inp" placeholder="0" value={prod.dosis} onChange={e => setProd(p => ({ ...p, dosis: e.target.value }))} /></div>
                <div className="form-group" style={{ flex: 1 }}><label className="form-label">Unidad</label>
                  <select className="inp" value={prod.unidad} onChange={e => setProd(p => ({ ...p, unidad: e.target.value }))}>
                    {["kg/ha", "L/ha", "g/ha", "mL/ha"].map(u => <option key={u}>{u}</option>)}
                  </select>
                </div>
              </div>
              <div className="form-group"><label className="form-label">Vincular a insumo del inventario (opcional)</label>
                <select className="inp" value={prod.insumoId} onChange={e => {
                  const inv = data.inventario.find(i => i.id === e.target.value);
                  setProd(p => ({
                    ...p, insumoId: e.target.value,
                    nombre: inv ? inv.nombre : p.nombre,
                    // Jalar la ficha del catálogo: dosis recomendada, unidad, ingrediente y para qué sirve
                    dosis: inv && inv.dosisRec ? String(inv.dosisRec) : p.dosis,
                    unidad: inv && inv.unidadDosis ? inv.unidadDosis : p.unidad,
                    ingredienteActivo: inv ? (inv.ingredienteActivo || "") : "",
                    paraQueSirve: inv ? (inv.paraQueSirve || "") : "",
                    tipoAgro: inv ? (inv.tipoAgro || "") : "",
                  }));
                }}>
                  <option value="">No descontar de inventario</option>
                  {data.inventario.filter(i => i.cat === "agroquimico" || i.cat === "nutricion").map(i => <option key={i.id} value={i.id}>{i.emoji} {i.nombre}{i.ingredienteActivo ? ` — ${i.ingredienteActivo}` : ""} ({fmtN(i.existencia)} {i.unidad})</option>)}
                  <option disabled>──────────</option>
                  {data.inventario.filter(i => i.cat !== "agroquimico" && i.cat !== "nutricion").map(i => <option key={i.id} value={i.id}>{i.emoji} {i.nombre} ({fmtN(i.existencia)} {i.unidad})</option>)}
                </select>
              </div>
              {/* Ficha del producto elegido: ingrediente activo, para qué sirve, dosis recomendada */}
              {prod.insumoId && (() => {
                const inv = data.inventario.find(i => i.id === prod.insumoId);
                if (!inv || (!inv.ingredienteActivo && !inv.paraQueSirve && !inv.dosisRec)) return null;
                return (
                  <div className="text-xs mb-2" style={{ background: "rgba(228,178,63,.08)", borderRadius: 8, padding: "6px 8px", lineHeight: 1.5 }}>
                    {inv.tipoAgro && <div><b>Tipo:</b> {inv.tipoAgro}</div>}
                    {inv.ingredienteActivo && <div><b>Ingrediente activo:</b> {inv.ingredienteActivo}</div>}
                    {inv.paraQueSirve && <div><b>Para qué sirve:</b> {inv.paraQueSirve}</div>}
                    {inv.dosisRec && <div><b>Dosis recomendada:</b> {fmtN(inv.dosisRec)} {inv.unidadDosis}</div>}
                    {inv.intervaloSeguridad && <div style={{ color: "var(--gold)" }}><b>⚠️ No cosechar antes de {inv.intervaloSeguridad} días</b></div>}
                  </div>
                );
              })()}
              {prod.dosis && superficie > 0 && <div className="text-xs text-accent mb-2" style={{ fontWeight: 700 }}>Total a aplicar: {fmtN((parseFloat(prod.dosis) || 0) * superficie)}</div>}
              <button className="btn btn-outline btn-sm" onClick={agregarProducto}>+ Agregar a la lista</button>
            </div>

            {(form.productos || []).length > 0 && (
              <div style={{ marginTop: 12 }}>
                <div className="text-sm font-bold mb-2">Productos en esta aplicación:</div>
                {(form.productos || []).map((pr, i) => (
                  <div key={i} className="ins-chip">
                    <span><Ic e="🧴" /></span>
                    <div className="ic-body"><div className="ic-name">{pr.nombre}</div><div className="ic-qty">{pr.dosis} {pr.unidad} · total {fmtN(pr.total)}{pr.insumoId ? " · descuenta inventario" : ""}</div></div>
                    <button className="ic-del" onClick={() => setForm(f => ({ ...f, productos: f.productos.filter((_, j) => j !== i) }))}>✕</button>
                  </div>
                ))}
              </div>
            )}
            {(form.productos || []).length > 0 && (() => {
              // La mezcla por tanque (src/mezcla.js): sólo hace la cuenta con lo que se le dice; no cambia la dosis.
              const m = mezclaPorTanque({ superficie, tanqueL: form.tanqueL, aguaLHa: form.aguaLHa, productos: form.productos });
              return (
                <details style={{ marginTop: 10 }} aria-label="Mezcla por tanque" open={!!(form.tanqueL || form.aguaLHa)}>
                  <summary className="text-sm" style={{ cursor: "pointer", padding: "8px 0", fontWeight: 700 }}>¿Cuánto va en cada tanque?</summary>
                  <div className="inp-row">
                    <div className="form-group" style={{ flex: 1 }}><label className="form-label">Litros del tanque</label><input type="number" className="inp" aria-label="Litros del tanque" value={form.tanqueL ?? ""} onChange={e => setForm(f => ({ ...f, tanqueL: e.target.value }))} /></div>
                    <div className="form-group" style={{ flex: 1 }}><label className="form-label">Litros de agua por ha</label><input type="number" className="inp" aria-label="Litros de agua por hectárea" value={form.aguaLHa ?? ""} onChange={e => setForm(f => ({ ...f, aguaLHa: e.target.value }))} /></div>
                  </div>
                  {!m.ok ? ((form.tanqueL || form.aguaLHa) ? <div className="text-xs text-muted">{m.dice}</div> : <div className="text-xs text-muted">Con esos dos datos sale cuántos tanques son y cuánto de cada producto va en cada uno.</div>) : (
                    <div role="status" aria-label="Cuenta de la mezcla">
                      <div className="text-sm"><b>{m.tanques} tanque{m.tanques === 1 ? "" : "s"}</b> · cada tanque lleno cubre {fmtN(m.haPorTanque)} ha{m.ultimoL ? ` · el último va con ${fmtN(m.ultimoL)} L de agua` : ""}</div>
                      {m.productos.map((x, i) => <div key={i} className="flex-b text-sm" style={{ padding: "4px 0", borderTop: "1px solid var(--border)" }}>
                        <span>{x.nombre}</span>
                        <span style={{ textAlign: "right" }}><b>{m.completos > 0 ? `${fmtN(x.porTanque)} ${x.unidad} por tanque` : `${fmtN(x.enElUltimo)} ${x.unidad}`}</b>{m.completos > 0 && x.enElUltimo !== null ? <div className="text-xs text-muted">en el último: {fmtN(x.enElUltimo)} {x.unidad}</div> : null}</span>
                      </div>)}
                      <div className="text-xs text-muted" style={{ marginTop: 4 }}>Es sólo la cuenta: la dosis y lo que se descuenta del almacén no cambian.</div>
                    </div>
                  )}
                </details>
              );
            })()}

            {form.parcelaId && ajusteVigente(data.eventos || [], "proc_antes_de_aplicar").valor !== "no" && (() => {
              const rv = revisarAntesDeAplicar({ form, aplicaciones: data.aplicaciones || [], inventario: data.inventario || [], pronostico: pron?.pronostico || null, hoy: today() });
              const hayAlgo = rv.clima || rv.ingrediente.length || rv.dosis.length || rv.sinIngrediente.length;
              if (!hayAlgo) return null;
              const color = rv.clima?.puede === false || rv.ingrediente.length || rv.dosis.some(d => d.comparable) ? "var(--gold)" : "var(--border)";
              return <div className="card" aria-label="Antes de aplicar" style={{ padding: 12, marginTop: 12, border: `1px solid ${color}` }}>
                <div className="card-title">Antes de aplicar</div>
                {rv.clima && <div className="text-sm" style={{ marginBottom: 6 }}><b>Clima:</b> {rv.clima.porque}{pron?.guardadoEn ? <span className="text-xs text-muted"> ({describirEdad({ guardadoEn: pron.guardadoEn }).dice})</span> : null}</div>}
                {rv.ingrediente.map(x => <div key={x.ingrediente} className="text-sm" style={{ marginBottom: 6 }}><b>Mismo ingrediente:</b> {x.ingrediente} ya se aplicó en esta parcela hace {x.diasAtras}{enPlural(" día(s) (", x.diasAtras)}{fechaDicha(x.fechaAnterior)}, {x.productoAnterior || x.tipoAnterior}). Repetir el mismo modo de acción seguido ayuda a que la plaga se haga resistente; revisa si es lo que se quiere.</div>)}
                {rv.dosis.map(d => <div key={d.producto} className="text-sm" style={{ marginBottom: 6 }}><b>Dosis:</b> {d.comparable ? `${d.producto} va a ${d.dosis} ${d.unidad}, ${d.veces} veces la recomendada (${d.recomendada} ${d.unidadRec}).` : `${d.producto} va en ${d.unidad} y la recomendada está en ${d.unidadRec}: no se pueden comparar.`}</div>)}
                {rv.sinIngrediente.length > 0 && <div className="text-xs text-muted">Sin ingrediente activo anotado: {rv.sinIngrediente.join(", ")}. De esos no se puede revisar si se repite.</div>}
                <div className="text-xs text-muted" style={{ marginTop: 4 }}>Sólo avisa: la aplicación se guarda igual. El mismo ingrediente se busca en los últimos {DIAS_MISMO_INGREDIENTE} días (provisional, lo dice Fito).</div>
              </div>;
            })()}
            <div className="card ap-quienes" style={{ padding: 12, marginTop: 12 }}>
              <div className="card-title">¿Quién aplicó?</div>
              <div className="text-xs text-muted" style={{ marginBottom: 6 }}>Pueden ser varias personas. Quien registra la aplicación no cuenta como quien la aplicó: si no lo marcas, queda «no se dijo quién aplicó».</div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                {genteAp.map(g => <label key={g.id} className="text-sm" style={{ display: "flex", gap: 4, alignItems: "center", border: "1px solid var(--border)", borderRadius: 50, padding: "4px 10px" }}><input type="checkbox" aria-label={`Aplicó ${g.nombre}`} checked={form.aplicaron.includes(g.id)} onChange={e => setForm(f => ({ ...f, aplicaron: e.target.checked ? [...f.aplicaron, g.id] : f.aplicaron.filter(x => x !== g.id) }))} />{g.nombre}</label>)}
              </div>
              <div className="form-group" style={{ marginTop: 10 }}><label className="form-label">¿Quién la indicó? (si se sabe)</label>
                <select className="inp" aria-label="Quién indicó la aplicación" value={form.indicoId} onChange={e => setForm(f => ({ ...f, indicoId: e.target.value }))}>
                  <option value="">No se sabe o no se dijo</option>
                  {genteAp.map(g => <option key={g.id} value={g.id}>{g.nombre}</option>)}
                </select>
              </div>
            </div>
            <div className="form-group" style={{ marginTop: 12 }}><label className="form-label">Notas (opcional)</label><textarea className="inp" value={form.notas} onChange={e => setForm(f => ({ ...f, notas: e.target.value }))} /></div>
            {avisoSinAplicador && form.aplicaron.length === 0 ? (
              <div className="card ap-sin-aplicador" role="alert" style={{ padding: 12, border: "1px solid var(--gold)" }}>
                <div className="font-bold" style={{ color: "var(--gold)" }}>No marcaste quién aplicó</div>
                <div className="text-sm" style={{ margin: "6px 0 10px" }}>Si la guardas así, la aplicación queda registrada pero incompleta: dirá «no se dijo quién aplicó», no se le pondrá a quien la registra y no le contará de experiencia a nadie.</div>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <button className="btn btn-accent" onClick={() => { setAvisoSinAplicador(false); document.querySelector(".ap-quienes")?.scrollIntoView({ block: "center" }); }}>Marcar quién aplicó</button>
                  <button className="btn" onClick={() => guardar(true)}>Guardar sin aplicadores</button>
                </div>
              </div>
            ) : <button className="btn btn-accent" onClick={guardar}>Guardar aplicación</button>}
          </div>
        )}
        <div className="form-group">
          <label className="form-label">Filtrar por parcela</label>
          <select className="inp" value={filtroParcela} onChange={e => setFiltroParcela(e.target.value)}>
            <option value="">Todas las parcelas</option>
            {enUso(data.parcelas).map(p => <option key={p.id} value={p.id}>{p.emoji} {p.nombre}</option>)}
          </select>
        </div>
        {filtroParcela && (() => {
          const p = data.parcelas.find(x => x.id === filtroParcela);
          const aplsP = apls.filter(a => a.parcelaId === filtroParcela);
          return (
            <div className="card" style={{ background: "rgba(228,178,63,.06)", border: "1px solid rgba(228,178,63,.2)" }}>
              <div className="card-title">Historial de {p?.nombre}</div>
              <div className="text-sm text-muted">{aplsP.length}{enPlural(" aplicación(es) registrada(s)", aplsP.length)}</div>
            </div>
          );
        })()}
        <div className="text-xs text-muted mb-3" style={{ paddingLeft: 4 }}>Registro de fertirriego y tratamientos por parcela. Toca uno para ver el detalle.</div>
        {sinDecir.length > 0 && <div className="card" role="region" aria-label="Aplicaciones sin decir con qué">
          <div className="card-title">Se fumigó o se fertilizó, y no dice con qué ({sinDecir.length})</div>
          <div className="text-xs text-muted" style={{ marginBottom: 6 }}>Lo trae el trabajo registrado (la raya o la tabla del día): el día, la parcela y quiénes, no el producto. Quien lo sepa lo puede decir.</div>
          {sinDecir.slice(0, 10).map(x => { const donde = data.parcelas.find(p => p.id === x.parcelaId)?.nombre || "—"; return (
            <div key={x.id} className="flex-b" style={{ gap: 8, padding: "6px 0", borderTop: "1px solid var(--border)" }}><span className="text-sm">{x.tipo} · {donde}<span className="text-xs text-muted" style={{ display: "block" }}>{fechaDicha(x.fecha)} · {cuantos(x.personas || 1, "persona", "personas")}{x.deRaya ? " · de la raya" : ""}</span></span>
              <button className="btn btn-outline btn-sm" style={{ flex: "0 0 auto" }} aria-label={`Decir con qué: ${x.tipo} en ${donde} el ${fechaDicha(x.fecha)}`} onClick={() => { setForm({ ...F0, parcelaId: x.parcelaId, fecha: x.fecha, tipo: /^(fertiliz|fertirrig|abonar)/i.test(x.tipo) ? "Fertirriego" : "Otro" }); setShowForm(true); window.scrollTo(0, 0); }}>Decir con qué</button></div>); })}
          <YMas n={sinDecir.length} de={10} />
        </div>}
        {apls.filter(a => !filtroParcela || a.parcelaId === filtroParcela).length === 0 && <div className="text-muted text-sm" style={{ textAlign: "center", padding: "32px 0" }}>{sinDecir.length ? "Con su producto todavía no hay ninguna registrada." : "Sin aplicaciones registradas"}</div>}
        {apls.filter(a => !filtroParcela || a.parcelaId === filtroParcela).map(a => {
          const p = data.parcelas.find(x => x.id === a.parcelaId);
          return (
            <div key={a.id} className="card ap-fila" style={{ cursor: "pointer" }} onClick={() => setDetalle(a.id)}>
              <div className="flex-b mb-2">
                <div className="font-bold">{a.tipo}</div>
                <span className="text-xs text-muted">{fechaDicha(a.fecha)}</span>
              </div>
              <div className="text-sm text-muted">{[`${p?.emoji || ""} ${p?.nombre || "—"}`.trim(), a.cultivo, Number(a.superficie) > 0 ? `${a.superficie} ha` : "sin hectáreas (no descontó producto)"].filter(Boolean).join(" · ")}</div>
              {a.clima && <div className="text-xs text-muted" aria-label="Clima de ese día">Ese día: {climaEnPalabras(a.clima)} <span>(pronóstico)</span></div>}
              {!quienesDe("aplicaciones", a, catalogosAp).sabeQuienEjecuto && <div className="text-xs ap-sin-aplicador-marca" style={{ marginTop: 6, color: "var(--gold)", fontWeight: 700 }}>Sin aplicadores identificados</div>}
              <div className="text-xs text-accent" style={{ marginTop: 6, fontWeight: 700 }}>{(a.productos || []).length}{enPlural(" producto(s) · ver detalle ›", (a.productos || []).length)}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default GestionAplicaciones;

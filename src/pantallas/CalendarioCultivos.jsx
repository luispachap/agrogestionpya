// La pantalla «CalendarioCultivos» y lo que sólo ella usa. Salió de App.jsx TAL CUAL (etapa 3 de docs/PARTIR-APP.md): se baja hasta
// que se abre (src/perezosa.jsx). Lo que comparte con otras pantallas lo trae de ../piezas.jsx.
import { avisar, preguntar, pedirTexto } from "../avisar.js";
import { enUso } from "../facilidad.js";
import { useState, useMemo } from "react";
import { cosechaPorTemporada, siembraNueva, siembrasDelMes } from "../ciclos.js";
import { Ic } from "../icons.jsx";
import { estadoDeSiembra, cuantoLleva, naceDeLaRaya, sembradoEl } from "../siembras.js";
import { ciclosQueFaltan } from "../acomodoRaya.js";
import { salidasDe } from "../salidas.js";
import { cuantos } from "../deQueSePregunta.js";
import { fmtN, sumarDias, totalCosecha, usoDeSiembra, fechaDicha, periodoCorto, enPlural } from "../calculos";
import { today, nombreSiembra, nombreDeSiembra, etapaActual, progresoSiembra, siembraEnFecha, EditorRegistro, ReportarAvanceModal } from "../piezas.jsx";

/* ════════════ CALENDARIO DE CULTIVOS — ADMIN ════════════ */
/* Planea qué cultivo va en qué parcela y cuándo. Cada siembra es un ciclo. */
/* ════════════ CALENDARIO DE CULTIVOS (TABLA) — ADMIN ════════════ */
/* Tabla de planeación: parcelas en filas, meses en columnas.
   En cada celda se asigna el cultivo que estará en esa parcela ese mes. */
function CalendarioCultivos({ data, add, upd, del, session, onClose }) {
  const hoy = new Date();
  // EL CALENDARIO TAMBIÉN ES DEL AGRÓNOMO (Luis, 5 dic; hoja 60): es quien sabe qué hay sembrado. Lo que no es suyo no se
  // le enseña ni lo manda: el PRESUPUESTO del ciclo es de la administración (la base tampoco se lo deja poner ni cambiar),
  // y sólo puede eliminar las siembras que él mismo registró (la base borra sólo lo que subió su cuenta).
  const esAdmin = session?.role === "admin";
  const esMia = (si) => !!si?.registradoPor?.id && si.registradoPor.id === session?.id;
  const [anio, setAnio] = useState(hoy.getFullYear());
  const [celda, setCelda] = useState(null); // { parcelaId, mes }
  const [detalleSiembra, setDetalleSiembra] = useState(null);
  const [editSiembra, setEditSiembra] = useState(null);
  const [reportarAvance, setReportarAvance] = useState(null); // { siembra, etapa }
  const MESES_CORTO = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];

  // Lo que la raya trae sembrado y aquí no está (24 dic): se ofrece, lo pone una persona. Sus fechas son las de trabajo.
  const deLaRaya = useMemo(() => ciclosQueFaltan(data.costoRaya?.ciclos, { cultivos: data.cultivos || [], siembras: data.siembras || [], salidas: salidasDe(data.eventos || []), fecha: today(), quien: { rol: session?.role || "", id: session?.id || "", nombre: session?.nombre || "" } }).faltan, [data.costoRaya, data.cultivos, data.siembras, data.eventos, session?.id, session?.nombre, session?.role]);

  // Calcula la fecha de cosecha estimada dada una fecha de siembra y cultivo
  const cosechaEstimada = (fechaSiembra, cultivoId) => {
    const cul = (data.cultivos || []).find(c => c.id === cultivoId);
    if (!cul || !fechaSiembra) return "";
    // Por el calendario local. Aquí el resultado ya salía bien, pero se pasa
    // por el mismo helper que los demás para que nadie repita el tropiezo.
    return sumarDias(fechaSiembra, cul.duracionDias || 120);
  };

  // Crear una siembra desde una celda (mes/parcela)
  const FC0 = { cultivoId: "", presupuesto: 0, notas: "", variedadId: "", superficie: "", semillaOrigen: "", semillaCosechaId: "", semillaProveedor: "", semillaLote: "", semillaAnio: "", tambien: [] };
  const [celdaForm, setCeldaForm] = useState(FC0);

  // Las otras parcelas que no tienen ninguna siembra en esa fecha: a ésas se les puede poner lo mismo de un jalón.
  const parcelasLibresEn = (fecha, menos) => enUso(data.parcelas).filter(p => p.id !== menos && !siembraEnFecha(data, p.id, fecha));
  const crearSiembraEnCelda = () => {
    if (!celda || !celdaForm.cultivoId) { avisar("Elige un cultivo"); return; }
    const cul = (data.cultivos || []).find(c => c.id === celdaForm.cultivoId);
    // La siembra inicia el día 1 del mes elegido
    const fechaSiembra = `${anio}-${String(celda.mes + 1).padStart(2, "0")}-01`;
    // NOTA: ya NO cerramos la siembra anterior. El calendario es el plan anual de
    // cultivos: una parcela puede tener varias siembras (rotación por temporada,
    // o varias variedades a la vez). Cada una vive por su cuenta.
    // LO MISMO EN VARIAS PARCELAS (4 dic): en un rancho de ajo casi todas llevan lo mismo, sembrado el mismo mes; decirlo
    // parcela por parcela eran 22 formas. Cada parcela queda con SU siembra (su propio registro): la superficie y el
    // presupuesto que se escriben aquí son sólo de la parcela que se tocó; los de las demás se ponen en su siembra.
    const libres = parcelasLibresEn(fechaSiembra, celda.parcelaId).map(p => p.id);
    const destinos = [celda.parcelaId, ...(celdaForm.tambien || []).filter(id => libres.includes(id))];
    destinos.forEach((parcelaId, i) => {
      // La forma de una siembra es una sola (`siembraNueva`): la misma que deja la respuesta a «¿qué hay sembrado?».
      add("siembras", siembraNueva({
        parcelaId, cultivo: cul, fechaSiembra, variedadId: celdaForm.variedadId || "", notas: celdaForm.notas,
        superficie: i === 0 ? parseFloat(celdaForm.superficie) || 0 : 0,
        ...(esAdmin ? { presupuesto: i === 0 ? parseFloat(celdaForm.presupuesto) || 0 : 0 } : {}),
        semilla: {
          origen: celdaForm.semillaOrigen || "",        // "propia" | "comprada" | ""
          // Si es propia: de qué cosecha y DE QUÉ TEMPORADA (la cosecha de una parcela junta todas sus temporadas).
          cosechaId: (celdaForm.semillaCosechaId || "").split("|")[0] || "",
          siembraId: (celdaForm.semillaCosechaId || "").split("|")[1] || "",
          proveedor: celdaForm.semillaProveedor || "",   // si es comprada
          lote: celdaForm.semillaLote || "", anio: celdaForm.semillaAnio || "",
        },
        quien: { rol: session?.role || "", id: session?.id || "", nombre: session?.nombre || "" },
      }));
      const p = data.parcelas.find(x => x.id === parcelaId);
      if (p) upd("parcelas", { ...p, cultivo: cul?.nombre || p.cultivo });
    });
    setCelda(null); setCeldaForm(FC0);
  };

  // ── Detalle de siembra ──
  if (detalleSiembra) {
    const si = (data.siembras || []).find(s => s.id === detalleSiembra);
    if (!si) { setDetalleSiembra(null); return null; }
    const cultivo = (data.cultivos || []).find(c => c.id === si.cultivoId);
    const ea = etapaActual(data, si);
    const pr = progresoSiembra(data, si.id);
    return (
      <div>
        <div className="top-bar">
          <button className="btn-ghost" onClick={() => setDetalleSiembra(null)}>‹</button>
          <h2>{nombreDeSiembra(data, si)}</h2>
        </div>
        <div className="section-pad">
          <div className="card">
            <div className="flex-b mb-2">
              <div className="font-syne font-bold" style={{ fontSize: 16 }}>{cultivo?.emoji} {si.cultivoNombre}</div>
              <span className={`badge badge-${si.estado === "activa" ? "green" : si.estado === "planeada" ? "blue" : "gray"}`}>{estadoDeSiembra(si)}</span>
            </div>
            <div className="text-sm text-muted mb-2">{data.parcelas.find(p => p.id === si.parcelaId)?.nombre}</div>
            {si._segunRaya && <div className="text-xs mb-2" style={{ color: "var(--gold)" }} aria-label="De dónde salió esta siembra">{si.estado === "activa" ? "Lo dice la raya: se ha trabajado aquí y su ciclo no ha terminado, así que sigue en la tierra." : "Lo dice la raya."} Sus fechas son las del trabajo registrado. Si no es así, corrígelo aquí y vale lo que tú digas.</div>}
            {naceDeLaRaya(si) ? <>
              <div className="confirm-row"><span className="cr-label">Se trabaja desde</span><span className="cr-val">{fechaDicha(si.fechaSiembra)}</span></div>
              <div className="confirm-row"><span className="cr-label">Se sembró</span><span className="cr-val">{si._sembrado ? periodoCorto(si._sembrado.desde, si._sembrado.hasta) : "no está registrado"}</span></div>
            </> : <div className="confirm-row"><span className="cr-label">Siembra</span><span className="cr-val">{fechaDicha(si.fechaSiembra)}</span></div>}
            <div className="confirm-row"><span className="cr-label">Cosecha estimada</span><span className="cr-val">{fechaDicha(si.fechaCosechaEstimada) || "—"}</span></div>
            {si.estado === "activa" && !(pr?.totalEtapas > 0) && sembradoEl(si) && <div className="confirm-row"><span className="cr-label">Lleva</span><span className="cr-val">{cuantoLleva(si).split(", ").at(-1)}</span></div>}
            {si.fechaCosechaReal && <div className="confirm-row"><span className="cr-label">{naceDeLaRaya(si) && si.fechaCosechaReal === si.deLaRaya.hasta ? "Se trabajó hasta" : "Cosecha real"}</span><span className="cr-val">{fechaDicha(si.fechaCosechaReal)}</span></div>}
            {si.variedadNombre && <div className="confirm-row"><span className="cr-label">Variedad</span><span className="cr-val"><Ic e="🧬" /> {si.variedadNombre}</span></div>}
            {si.semilla && si.semilla.origen === "propia" && (() => {
              const co = (data.cosechas || []).find(x => x.id === si.semilla.cosechaId);
              const p = co && data.parcelas.find(x => x.id === co.parcelaId);
              const de = si.semilla.siembraId && (data.siembras || []).find(x => x.id === si.semilla.siembraId);
              return <div className="confirm-row"><span className="cr-label">Semilla</span><span className="cr-val">Propia{co ? ` · ${p?.nombre || ""}${de ? ` · ${de.cultivoNombre || ""}${de.variedadNombre ? ` ${de.variedadNombre}` : ""} ${String(de.fechaSiembra || "").slice(0, 4)}` : ""}` : ""}</span></div>;
            })()}
            {si.semilla && si.semilla.origen === "comprada" && (
              <div className="confirm-row"><span className="cr-label">Semilla</span><span className="cr-val">Comprada{si.semilla.proveedor ? ` · ${si.semilla.proveedor}` : ""}{si.semilla.lote ? ` · lote ${si.semilla.lote}` : ""}</span></div>
            )}
          </div>

          {/* Sin las fases del cultivo no hay avance que medir: decía «Etapa actual: —» y «0%» de lo que ya está en la tierra (25 dic). */}
          {ea && si.estado === "activa" && pr?.totalEtapas > 0 && (
            <div className="card" style={{ background: "rgba(228,178,63,.06)", border: "1px solid rgba(228,178,63,.2)" }}>
              <div className="card-title">Etapa actual del cultivo</div>
              <div className="font-syne font-bold" style={{ fontSize: 18 }}>{ea.etapa}</div>
              <div className="text-xs text-muted mt-2">Día {ea.dias} desde la siembra{ea.proxima ? ` · Próxima: ${ea.proxima.etapa}` : ""}</div>
              {pr && (
                <>
                  <div className="flex-b mt-3 mb-2"><span className="text-sm">Avance del ciclo</span><span className="text-sm font-bold text-accent">{Math.round(pr.avanceGeneral)}%</span></div>
                  <div className="progress"><div className="progress-fill green" style={{ width: `${pr.avanceGeneral}%` }} /></div>
                </>
              )}
            </div>
          )}

          {cultivo && pr?.totalEtapas > 0 && (
            <div className="card">
              <div className="card-title">Avance por fase — {cultivo.nombre}</div>
              <div className="text-xs text-muted mb-3">El avance se calcula solo, pero puedes reportar a mano lo que se ve en campo (emergencia, brotación, etc.).</div>
              {pr.etapas.map((e, i) => {
                const fechaEt = new Date(si.fechaSiembra + "T00:00:00");
                fechaEt.setDate(fechaEt.getDate() + e.diaInicio);
                const esActual = ea && ea.etapa === e.etapa;
                const colorBarra = e.estado === "completada" ? "var(--safe)" : e.semaforo === "rojo" ? "var(--red)" : e.semaforo === "amarillo" ? "var(--gold)" : "var(--accent)";
                return (
                  <div key={i} style={{ borderBottom: i < pr.etapas.length - 1 ? "1px solid var(--border)" : "none", paddingBottom: 12, marginBottom: 12 }}>
                    <div className="flex-b mb-1">
                      <span className="text-sm font-bold" style={esActual ? { color: "var(--accent)" } : {}}>
                        {esActual ? "▶ " : ""}{e.etapa}
                      </span>
                      <span className="text-sm font-bold">{Math.round(e.avanceReal)}%</span>
                    </div>
                    <div className="progress mb-1"><div className="progress-fill" style={{ width: `${e.avanceReal}%`, background: colorBarra }} /></div>
                    <div className="flex-b">
                      <span className="text-xs text-muted">
                        {e.fuenteAvance === "manual"
                          ? `Reportado en campo${e.avManual?.fecha ? " · " + fechaDicha(e.avManual.fecha) : ""}`
                          : e.nActs > 0 ? enPlural(`${e.nActs} actividad(es)`) : "Calculado por fecha"}
                      </span>
                      {si.estado === "activa" && (
                        <button className="btn-ghost text-xs" style={{ color: "var(--accent)", fontWeight: 700 }}
                                onClick={() => setReportarAvance({ siembra: si, etapa: e.etapa, actual: e.avManual })}>
                          Reportar avance
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {si.estado === "activa" && (
            <button className="btn btn-accent" onClick={async () => {
              const f = ((await pedirTexto("Fecha de cosecha real (AAAA-MM-DD):", today())) || "").trim();
              if (!f) return;
              // Una fecha mal escrita partía los costos del ciclo: todo se calcula entre la siembra y esta fecha.
              if (!/^\d{4}-\d{2}-\d{2}$/.test(f) || isNaN(new Date(`${f}T12:00:00`).getTime())) { avisar("Escribe la fecha como AAAA-MM-DD, por ejemplo " + today() + "."); return; }
              if (f < si.fechaSiembra) { avisar(`La cosecha no puede ser antes de la siembra (${fechaDicha(si.fechaSiembra)}).`); return; }
              upd("siembras", { ...si, estado: "finalizada", fechaCosechaReal: f }); setDetalleSiembra(null);
            }}><Ic e="🌾" /> Marcar como cosechada</button>
          )}
          {/* «finalizada» la pone este botón y «cosechada» la raya: es lo mismo dicho de dos modos, y las dos se pueden reactivar. */}
          {["finalizada", "cosechada"].includes(si.estado) && (
            <button className="btn btn-outline" onClick={() => upd("siembras", { ...si, estado: "activa", ...(si.estado === "cosechada" ? { fechaCosechaReal: "" } : {}) })}>Reactivar siembra</button>
          )}
          <button className="btn btn-outline mt-2" onClick={() => setEditSiembra(si)}><Ic e="✏️" /> Editar datos de la siembra</button>
          {(esAdmin || esMia(si))
            ? <button className="btn btn-danger mt-2" onClick={async () => { const u = usoDeSiembra(data, si.id); if (u.usada) { avisar(u.dice); return; } if ((await preguntar("¿Eliminar esta siembra? No tiene nada registrado."))) { del("siembras", si.id); setDetalleSiembra(null); } }}><Ic e="🗑" /> Eliminar siembra</button>
            : <div className="text-xs text-muted mt-2" aria-label="Por qué no se puede eliminar">Esta siembra la registró {si.registradoPor?.nombre || "la administración"}: sólo quien la registró o un administrador la puede eliminar. Sus fechas y su estado sí los puedes corregir.</div>}
        </div>
        {editSiembra && (
          <EditorRegistro
            seccion="siembras" registro={editSiembra.estado === "cosechada" ? { ...editSiembra, estado: "finalizada" } : editSiembra} titulo={nombreDeSiembra(data, editSiembra)} upd={upd}
            campos={[
              ["cultivoNombre", "Nombre del cultivo", "text"],
              ["fechaSiembra", "Fecha de siembra", "date"],
              ["fechaCosechaEstimada", "Cosecha estimada", "date"],
              ["fechaCosechaReal", "Cosecha real", "date"],
              ...(esAdmin ? [["presupuesto", "Presupuesto del ciclo", "number"]] : []),
              // La superficie reparte el costo cuando dos temporadas comparten la parcela: tiene que poderse corregir.
              ["superficie", "Superficie (ha)", "number"],
              ["estado", "Estado", "select", [{ v: "activa", l: "En la tierra" }, { v: "finalizada", l: "Cosechada" }, { v: "planeada", l: "Planeada" }]],
              ["notas", "Notas", "textarea"],
            ]}
            onClose={() => setEditSiembra(null)}
          />
        )}
        {reportarAvance && (
          <ReportarAvanceModal
            siembra={reportarAvance.siembra} etapa={reportarAvance.etapa} actual={reportarAvance.actual}
            data={data} add={add} session={session} onClose={() => setReportarAvance(null)}
          />
        )}
      </div>
    );
  }

  return (
    <div>
      <div className="top-bar">
        <button className="btn-ghost" onClick={onClose}>‹</button>
        <h2 style={{ flex: 1 }}>Calendario de cultivos</h2>
      </div>
      <div className="section-pad">
        {deLaRaya.length > 0 && <div className="card" aria-label="Cultivos que trae la raya y aquí no están">
          <div className="card-title">La raya trae {cuantos(deLaRaya.length, "cultivo que aquí no está", "cultivos que aquí no están")}</div>
          <div className="text-xs text-muted mb-2">Ya se trabajaron y se pagaron en esas parcelas. Al ponerlos salen también en la parcela y cuentan sus hectáreas. Sus fechas son las del trabajo: tócalos después para corregirlas.</div>
          {deLaRaya.map(s => <div key={`${s.parcelaId}|${s.cultivoId}|${s.fechaSiembra}`} className="flex-b text-sm" style={{ marginBottom: 6, gap: 8 }}>
            <span style={{ minWidth: 0 }}><b>{data.parcelas.find(p => p.id === s.parcelaId)?.nombre}</b> · {s.cultivoNombre} · {s.fechaCosechaReal ? periodoCorto(s.fechaSiembra, s.fechaCosechaReal) : `desde el ${fechaDicha(s.fechaSiembra)}, sigue en la tierra`}</span>
            <button className="btn btn-outline btn-sm" style={{ width: "auto", flexShrink: 0 }} aria-label={`Poner ${s.cultivoNombre} en ${data.parcelas.find(p => p.id === s.parcelaId)?.nombre || "la parcela"}`} onClick={() => add("siembras", s)}>Ponerlo</button>
          </div>)}
          {deLaRaya.length > 1 && <button className="btn btn-accent mt-2" onClick={() => { const n = deLaRaya.length; deLaRaya.forEach(s => add("siembras", s)); avisar(`Listo: ${n} cultivos puestos en el calendario.`); }}>Ponerlos todos</button>}
        </div>}
        <div className="flex-b mb-3">
          <button className="btn btn-outline btn-sm" style={{ width: "auto", padding: "8px 14px" }} onClick={() => setAnio(a => a - 1)}>‹</button>
          <div className="font-syne font-bold" style={{ fontSize: 18 }}>{anio}</div>
          <button className="btn btn-outline btn-sm" style={{ width: "auto", padding: "8px 14px" }} onClick={() => setAnio(a => a + 1)}>›</button>
        </div>
        <div className="text-xs text-muted mb-3" style={{ paddingLeft: 4 }}>Toca una celda para asignar un cultivo a esa parcela en ese mes. El ciclo se nombra solo: el ajo por los años que abarca (Ajo 2026-2027) y lo demás por el año en que se siembra (Chile 2026).</div>

        {/* Tabla de planeación */}
        <div style={{ overflowX: "auto", borderRadius: 12, border: "1px solid var(--border)" }}>
          <table className="cal-table">
            <thead>
              <tr>
                <th className="cal-corner">Parcela</th>
                {MESES_CORTO.map((m, i) => <th key={i} className="cal-mes">{m}</th>)}
              </tr>
            </thead>
            <tbody>
              {data.parcelas.filter(p => p.activo !== false || (data.siembras || []).some(x => x.parcelaId === p.id)).map(p => (
                <tr key={p.id}>
                  <td className="cal-parcela">{p.emoji} {p.nombre}</td>
                  {MESES_CORTO.map((m, mi) => {
                    // El mes en que uno se levanta y otro se siembra tiene los dos: cada uno se abre tocándolo.
                    const delMes = siembrasDelMes(data.siembras, p.id, anio, mi + 1), esteMes = `${anio}-${String(mi + 1).padStart(2, "0")}`;
                    return (
                      <td key={mi} className="cal-celda"
                        style={{ background: delMes.length ? "rgba(228,178,63,.14)" : "transparent", cursor: "pointer" }}
                        onClick={() => { if (delMes.length) { setDetalleSiembra(delMes[0].id); } else { setCelda({ parcelaId: p.id, mes: mi }); setCeldaForm(FC0); } }}>
                        {delMes.length ? (
                          <div className="cal-cell-content">
                            {delMes.map(si => { const cul = (data.cultivos || []).find(c => c.id === si.cultivoId); return (
                              <span key={si.id} title={nombreDeSiembra(data, si)} style={{ display: "inline-flex", flexDirection: "column", alignItems: "center" }} onClick={(e) => { e.stopPropagation(); setDetalleSiembra(si.id); }}>
                                <span style={{ display: "inline-flex", alignItems: "center", gap: 2 }}>
                                  <span style={{ fontSize: 15 }}>{cul?.emoji || <Ic e="🌱" />}</span>
                                  {sembradoEl(si).slice(0, 7) === esteMes && <span className="cal-tag" style={{ background: "var(--accent)" }}>S</span>}
                                  {String(si.fechaCosechaReal || si.fechaCosechaEstimada || "").slice(0, 7) === esteMes && <span className="cal-tag" style={{ background: "var(--gold)" }}>C</span>}
                                </span>
                                {/* Con el mismo dibujo en todos los cultivos no se sabía cuál era: se dice su nombre. */}
                                <span style={{ fontSize: 10, lineHeight: 1.1, whiteSpace: "nowrap" }}>{String(si.cultivoNombre || "").split(" ")[0]}</span>
                              </span>); })}
                          </div>
                        ) : <span style={{ color: "var(--border)", fontSize: 16 }}>+</span>}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex-b text-xs text-muted mt-2" style={{ gap: 12, justifyContent: "flex-start", paddingLeft: 4 }}>
          <span><span className="cal-tag" style={{ background: "var(--accent)", position: "static", display: "inline-block" }}>S</span> = mes de siembra</span>
          <span><span className="cal-tag" style={{ background: "var(--gold)", position: "static", display: "inline-block" }}>C</span> = mes de cosecha</span>
        </div>

        {/* Progreso de los cultivos activos */}
        <div className="card-title mt-3 mb-2" style={{ paddingLeft: 4 }}>Progreso de los cultivos</div>
        {(data.siembras || []).filter(s => s.estado === "activa").length === 0 && (
          <div className="text-muted text-sm" style={{ textAlign: "center", padding: "20px 0" }}>Sin cultivos activos. Asigna uno en la tabla.</div>
        )}
        {(data.siembras || []).filter(s => s.estado === "activa").map(s => {
          const pr = progresoSiembra(data, s.id);
          const ea = etapaActual(data, s);
          const cul = (data.cultivos || []).find(c => c.id === s.cultivoId);
          return (
            <div key={s.id} className="card" style={{ cursor: "pointer" }} onClick={() => setDetalleSiembra(s.id)}>
              <div className="flex-b mb-2">
                <div className="font-bold">{cul?.emoji} {nombreDeSiembra(data, s)}</div>
                <span className="text-xs text-muted">{data.parcelas.find(p => p.id === s.parcelaId)?.nombre}</span>
              </div>
              {pr?.totalEtapas > 0 ? <>
                <div className="flex-b text-xs mb-1">
                  <span className="text-muted">{ea?.etapa || "—"}</span>
                  <span className="font-bold text-accent">{Math.round(pr.avanceGeneral)}%</span>
                </div>
                <div className="progress"><div className="progress-fill green" style={{ width: `${pr.avanceGeneral}%` }} /></div>
              </> : <div className="text-xs text-muted">{cuantoLleva(s)}</div>}
            </div>
          );
        })}
      </div>

      {/* Modal de asignación de cultivo a una celda */}
      {celda && (
        <div className="modal-overlay" onClick={() => setCelda(null)}>
          <div className="modal-sheet" onClick={e => e.stopPropagation()}>
            <div className="flex-b mb-3">
              <div className="font-syne font-bold" style={{ fontSize: 17 }}>
                Asignar cultivo
              </div>
              <button className="btn-ghost" onClick={() => setCelda(null)} style={{ fontSize: 20 }}>✕</button>
            </div>
            <div className="text-sm text-muted mb-3">
              {data.parcelas.find(p => p.id === celda.parcelaId)?.nombre} · {MESES_CORTO[celda.mes]} {anio}
            </div>
            <div className="form-group"><label className="form-label">Cultivo</label>
              <select className="inp" value={celdaForm.cultivoId} onChange={e => setCeldaForm(f => ({ ...f, cultivoId: e.target.value }))}>
                <option value="">Seleccionar...</option>
                {(data.cultivos || []).map(c => <option key={c.id} value={c.id}>{c.emoji} {c.nombre} ({c.duracionDias} días)</option>)}
              </select>
            </div>
            {celdaForm.cultivoId && (
              <div className="alert alert-blue mb-3">
                <span className="alert-icon"><Ic e="📅" /></span>
                <div className="alert-body">
                  <div className="alert-desc">
                    {(() => {
                      const fs = `${anio}-${String(celda.mes + 1).padStart(2, "0")}-01`;
                      const fc = cosechaEstimada(fs, celdaForm.cultivoId);
                      const cul = (data.cultivos || []).find(c => c.id === celdaForm.cultivoId);
                      return `Se nombrará "${nombreSiembra({ cultivoNombre: cul?.nombre, fechaSiembra: fs, fechaCosechaEstimada: fc })}" · cosecha estimada ${fechaDicha(fc)}`;
                    })()}
                  </div>
                </div>
              </div>
            )}
            {/* Capa 2: variedad y semilla (solo si el cultivo tiene variedades) */}
            {(() => {
              const cul = (data.cultivos || []).find(c => c.id === celdaForm.cultivoId);
              const variedades = cul?.variedades || [];
              if (!celdaForm.cultivoId) return null;
              return (
                <>
                  {variedades.length > 0 && (
                    <div className="form-group"><label className="form-label">Variedad (opcional)</label>
                      <select className="inp" value={celdaForm.variedadId} onChange={e => setCeldaForm(f => ({ ...f, variedadId: e.target.value }))}>
                        <option value="">Sin especificar</option>
                        {variedades.map(v => <option key={v.id} value={v.id}>{v.nombre}</option>)}
                      </select>
                    </div>
                  )}
                  {variedades.length === 0 && (
                    <div className="text-xs text-muted mb-3" style={{ paddingLeft: 2 }}><Ic e="💡" /> Este cultivo no tiene variedades definidas. Puedes agregarlas en "Variedades".</div>
                  )}
                  <div className="form-group"><label className="form-label">Origen de la semilla (opcional)</label>
                    <select className="inp" value={celdaForm.semillaOrigen} onChange={e => setCeldaForm(f => ({ ...f, semillaOrigen: e.target.value, semillaCosechaId: "", semillaProveedor: "" }))}>
                      <option value="">Sin especificar</option>
                      <option value="propia">Propia (de una cosecha)</option>
                      <option value="comprada">Comprada</option>
                    </select>
                  </div>
                  {celdaForm.semillaOrigen === "propia" && (
                    <div className="form-group"><label className="form-label">¿De qué cosecha?</label>
                      <select className="inp" value={celdaForm.semillaCosechaId} onChange={e => setCeldaForm(f => ({ ...f, semillaCosechaId: e.target.value }))}>
                        <option value="">Seleccionar cosecha...</option>
                        {(data.cosechas || []).flatMap(co => {
                          // Una opción por temporada que de verdad cosechó (antes decía «undefined · … · 0»: la cosecha de
                          // una parcela no tiene fecha ni cantidad propias, las tienen sus registros).
                          const p = data.parcelas.find(x => x.id === co.parcelaId);
                          const temps = cosechaPorTemporada({ cosecha: co, siembras: data.siembras || [], parcelaId: co.parcelaId, costoEntre: () => 0, hoy: today() }).filter(t => t.cantidad > 0);
                          if (!temps.length) { const tot = totalCosecha(co); return tot > 0 ? [<option key={co.id} value={`${co.id}|`}>{p?.nombre || "—"} · {fmtN(tot)} {co.unidad}</option>] : []; }
                          return temps.map(t => <option key={`${co.id}|${t.id}`} value={`${co.id}|${t.id}`}>{p?.nombre || "—"} · {t.cultivo}{t.variedad ? ` ${t.variedad}` : ""} {t.desde.slice(0, 4)} · {fmtN(t.cantidad)} {co.unidad}</option>);
                        })}
                      </select>
                      {(data.cosechas || []).length === 0 && <div className="text-xs text-muted mt-1">No hay cosechas registradas todavía.</div>}
                    </div>
                  )}
                  {celdaForm.semillaOrigen === "comprada" && (
                    <>
                      <div className="form-group"><label className="form-label">Proveedor</label><input className="inp" value={celdaForm.semillaProveedor} onChange={e => setCeldaForm(f => ({ ...f, semillaProveedor: e.target.value }))} /></div>
                      <div className="inp-row">
                        <div className="form-group" style={{ flex: 1 }}><label className="form-label">Lote</label><input className="inp" value={celdaForm.semillaLote} onChange={e => setCeldaForm(f => ({ ...f, semillaLote: e.target.value }))} /></div>
                        <div className="form-group" style={{ flex: 1 }}><label className="form-label">Año</label><input className="inp" value={celdaForm.semillaAnio} onChange={e => setCeldaForm(f => ({ ...f, semillaAnio: e.target.value }))} /></div>
                      </div>
                    </>
                  )}
                </>
              );
            })()}
            <div className="form-group"><label className="form-label">Superficie de esta siembra (ha, opcional)</label><input type="number" className="inp" placeholder="Si hay varias siembras en la parcela, sirve para repartir costos" value={celdaForm.superficie} onChange={e => setCeldaForm(f => ({ ...f, superficie: e.target.value }))} /></div>
            {esAdmin && <div className="form-group"><label className="form-label">Presupuesto del ciclo (opcional)</label><input type="number" className="inp" value={celdaForm.presupuesto || ""} onChange={e => setCeldaForm(f => ({ ...f, presupuesto: e.target.value }))} /></div>}
            <div className="form-group"><label className="form-label">Notas (opcional)</label><input className="inp" value={celdaForm.notas} onChange={e => setCeldaForm(f => ({ ...f, notas: e.target.value }))} /></div>
            {(() => {
              const libres = parcelasLibresEn(`${anio}-${String(celda.mes + 1).padStart(2, "0")}-01`, celda.parcelaId);
              if (!libres.length) return null;
              const marcadas = (celdaForm.tambien || []).filter(id => libres.some(p => p.id === id)), todas = marcadas.length === libres.length;
              const alternar = (id) => setCeldaForm(f => ({ ...f, tambien: (f.tambien || []).includes(id) ? f.tambien.filter(x => x !== id) : [...(f.tambien || []), id] }));
              return (
                <div className="form-group" role="group" aria-label="Lo mismo en otras parcelas">
                  <label className="form-label">Lo mismo en otras parcelas (opcional)</label>
                  <div className="text-xs text-muted" style={{ marginBottom: 6 }}>Mismo cultivo y mismo mes de siembra. {esAdmin ? "La superficie y el presupuesto de arriba son sólo de esta parcela; los de las demás se ponen después, en su siembra." : "La superficie de arriba es sólo de esta parcela; la de las demás se pone después, en su siembra."}</div>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                    <button type="button" className={`btn btn-sm ${todas ? "btn-accent" : "btn-outline"}`} aria-pressed={todas} onClick={() => setCeldaForm(f => ({ ...f, tambien: todas ? [] : libres.map(p => p.id) }))}>Todas las que no tienen siembra ({libres.length})</button>
                    {libres.map(p => <button type="button" key={p.id} className={`btn btn-sm ${marcadas.includes(p.id) ? "btn-accent" : "btn-outline"}`} aria-pressed={marcadas.includes(p.id)} aria-label={`También en ${p.nombre}`} onClick={() => alternar(p.id)}>{p.nombre}</button>)}
                  </div>
                </div>);
            })()}
            <button className="btn btn-accent" onClick={crearSiembraEnCelda}>{(() => { const n = (celdaForm.tambien || []).length; return n ? `Asignar cultivo a ${n + 1} parcelas` : "Asignar cultivo"; })()}</button>
          </div>
        </div>
      )}
    </div>
  );
}

export default CalendarioCultivos;

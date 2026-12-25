// La pantalla «HojaDeFito» y lo que sólo ella usa. Salió de App.jsx TAL CUAL (etapa 3 de docs/PARTIR-APP.md): se baja hasta
// que se abre (src/perezosa.jsx). Lo que comparte con otras pantallas lo trae de ../piezas.jsx.
import { porQue } from "../porQue.js";
import { fechaDicha } from "../calculos.js";
import { avisar } from "../avisar.js";
import { useState, useRef } from "react";
import { leerPdf } from "../pdf.js";
import { leerHojaCompleta } from "../excelLoader.js";
import {
  leerFertiriego, validarFertiriego, alcanzaParaLaAplicacion, indicacionDesdeHoja,
} from "../fertiriego.js";
import { Ic } from "../icons.jsx";
import { leerPapel } from "../lectorPapeles";
import { today } from "../piezas.jsx";

/* ════════════ LA HOJA DE FERTIRRIEGO DE FITO ════════════ */
/* Fito, el ingeniero agrónomo, manda sus indicaciones como foto de su hoja de
   Excel. Hasta hoy esa foto se quedaba en el grupo de WhatsApp y alguien la
   copiaba a mano — o no la copiaba.

   Lo que hace esta pantalla, y es lo único que importa: COMPRUEBA LA TABLA.
   Cada renglón dice una dosis por hectárea y un total, y el total tiene que ser
   la dosis por las hectáreas. 20 × 11 = 220. Si un dígito se leyó mal en la
   foto, la multiplicación no cuadra y se ve CUÁL renglón.

   Una hoja que no cuadra NO entra. Es preferible pedirle a Fito el archivo que
   mandar a fertilizar once hectáreas con una cifra inventada. */

function HojaDeFito({ data, add, upd, session, onClose }) {
  const fileRef = useRef(null);
  const [leyendo, setLeyendo] = useState(false);
  const [foto, setFoto] = useState(null);
  const [nombreArchivo, setNombreArchivo] = useState("");
  const [comoEntro, setComoEntro] = useState(null);   // excel | pdf | foto
  const [hoja, setHoja] = useState(null);
  const [error, setError] = useState(null);
  const [aQuien, setAQuien] = useState("");
  const [tab, setTab] = useState("nueva");

  const gente = [...(data.trabajadores || []), ...(data.encargados || []), ...(data.cuadrillas || [])];
  const validacion = hoja ? validarFertiriego(hoja) : null;
  const surtido = hoja?.ok ? alcanzaParaLaAplicacion({ hoja, inventario: data.inventario || [] }) : null;
  const indicacion = hoja?.ok ? indicacionDesdeHoja({ hoja, parcelas: data.parcelas || [], hoy: today() }) : null;
  const mandadas = (data.indicaciones || []).filter(i => i.tipo === "fertirriego");

  const limpiar = () => { setHoja(null); setError(null); setFoto(null); setAQuien(""); setComoEntro(null); };

  const abrir = async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    limpiar();
    setNombreArchivo(f.name);
    setLeyendo(true);
    try {
      // De gratis a caro, como en todo el sistema.
      // 1. El Excel de Fito se lee EXACTO, sin señal y sin costar nada.
      if (/\.(xlsx|xls|csv)$/i.test(f.name)) {
        const h = await leerHojaCompleta(f);
        setComoEntro("excel");
        setHoja(leerFertiriego(h.filas));
        return;
      }
      // 2. Un PDF casi siempre trae su texto adentro: también gratis.
      if (/\.pdf$/i.test(f.name)) {
        const r = await leerPdf(f);
        if (r.ok && r.legible) {
          setComoEntro("pdf");
          setHoja(leerFertiriego(String(r.texto || "").split(/\r?\n/)));
          return;
        }
        setError(r.dice || "Ese PDF es un escaneo: no trae texto. Súbelo como foto.");
        return;
      }
      // 3. La foto es el último recurso, y la única que puede equivocarse.
      //    Por eso la multiplicación de abajo importa tanto justo aquí.
      const fr = new FileReader();
      const dataUrl = await new Promise((ok) => { fr.onload = () => ok(fr.result); fr.readAsDataURL(f); });
      setFoto(dataUrl);
      setComoEntro("foto");
      const r = await leerPapel({ imagenDataUrl: dataUrl, patrones: data.patrones_lectura || [] });
      const texto = r?.transcripcion || "";
      if (!texto.trim()) {
        setError("No se pudo sacar el texto de la foto. La foto se puede guardar igual y revisarla con Fito.");
        return;
      }
      setHoja(leerFertiriego(texto.split(/\r?\n/)));
    } catch (err) {
      setError(`No se pudo leer el archivo (${porQue(err)}).`);
    } finally {
      setLeyendo(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  // Mandar la indicación. SÓLO si la tabla cuadró y SÓLO con destinatario:
  // una indicación sin dueño no la hace nadie.
  const mandar = () => {
    if (!validacion?.confiable) return;
    if (!aQuien) { avisar("Falta decir a quién le toca. Una indicación sin dueño no la hace nadie."); return; }
    add("indicaciones", {
      tipo: "fertirriego",
      estado: "mandada",
      fecha: indicacion.fecha,
      parcelaId: indicacion.parcelaId,
      asignadoA: aQuien,
      cultivo: indicacion.cultivo,
      parcelaNombre: indicacion.parcelaNombre,
      superficie: indicacion.superficie,
      productos: indicacion.productos,
      resumen: indicacion.resumen,
      deQuien: "Fito",
      // El origen se guarda SIEMPRE: de dónde salió, y la foto tal cual. Sin
      // esto, la aclaración de dos meses después no tiene con qué hacerse.
      origen: { comoEntro, nombreArchivo, foto: foto || null },
      // Lo que se comprobó, guardado con la indicación. Que en tres meses se
      // pueda ver que sí cuadró, y contra qué.
      comprobacion: { revisados: validacion.revisados, porque: validacion.porque, avisos: validacion.avisos },
      faltantes: (surtido?.faltantes || []).map(f => ({ nombre: f.nombre, falta: f.falta })),
      mandadaPor: { rol: session.role, id: session.id, nombre: session.nombre },
    });
    avisar(`Listo. Le llega a ${gente.find(g => g.id === aQuien)?.nombre || "el trabajador"}.`);
    limpiar();
    setTab("mandadas");
  };

  // Guardar la hoja aunque no se haya podido leer o no cuadre. Nunca se pierde
  // lo que Fito mandó — es la misma regla del buzón de papeles.
  const guardarSinMandar = () => {
    add("indicaciones", {
      tipo: "fertirriego", estado: "propuesta",
      fecha: hoja?.fecha || today(),
      parcelaId: indicacion?.parcelaId || null,
      asignadoA: null,
      resumen: indicacion?.resumen || "Hoja de fertirriego que no se pudo comprobar",
      deQuien: "Fito",
      noEntro: true,
      porqueNoEntro: validacion?.porque || error || "No se pudo leer.",
      origen: { comoEntro, nombreArchivo, foto: foto || null },
      mandadaPor: { rol: session.role, id: session.id, nombre: session.nombre },
    });
    avisar("Se guardó la hoja tal cual, sin mandar la indicación. Queda para revisarla con Fito.");
    limpiar();
  };

  return (
    <div>
      <div className="top-bar">
        <button className="btn-ghost" onClick={onClose}>‹</button>
        <h2 style={{ flex: 1 }}>Hoja de Fito</h2>
      </div>

      <div className="tabs-row">
        {[["nueva", "Subir hoja"], ["mandadas", `Mandadas (${mandadas.length})`]].map(([v, lb]) => (
          <button key={v} className={`tab-pill${tab === v ? " active" : ""}`} onClick={() => setTab(v)}>{lb}</button>
        ))}
      </div>

      {tab === "nueva" && (
        <div className="section-pad">
          <div className="card ab">
            <div className="card-title">La hoja de fertirriego</div>
            <div className="text-xs text-muted mb-3">
              El <b>Excel</b> de Fito es el mejor: se lee exacto, sin señal y sin costo.
              El <b>PDF</b> también, si trae texto. La <b>foto</b> es el último recurso —
              pero aunque venga de foto, <b>la tabla tiene que cuadrar para entrar</b>:
              cada total debe ser la dosis por las hectáreas, y un dígito mal leído se cacha solo.
            </div>
            <input ref={fileRef} type="file" accept=".xlsx,.xls,.csv,.pdf,image/*"
                   style={{ display: "none" }} onChange={abrir} />
            <button className="btn btn-accent" onClick={() => fileRef.current?.click()}>
              <Ic e="📄" /> Elegir Excel, PDF o foto
            </button>
          </div>

          {leyendo && <div className="card" style={{ textAlign: "center", padding: 24 }}><span className="spinner" /></div>}

          {error && (
            <div className="card" style={{ borderLeft: "3px solid var(--red)" }}>
              <div className="text-sm" style={{ color: "var(--red)", fontWeight: 700 }}>No se pudo leer</div>
              <div className="text-xs text-muted mt-2">{error}</div>
              {foto && <button className="btn btn-outline btn-sm mt-2" onClick={guardarSinMandar}>Guardar la foto de todos modos</button>}
            </div>
          )}

          {hoja && !hoja.ok && (
            <div className="card" style={{ borderLeft: "3px solid var(--red)" }}>
              <div className="text-sm" style={{ color: "var(--red)", fontWeight: 700 }}>Esto no se pudo leer como hoja de fertirriego</div>
              <div className="text-xs text-muted mt-2">{hoja.porque}</div>
              <button className="btn btn-outline btn-sm mt-2" onClick={guardarSinMandar}>Guardarla igual, para verla con Fito</button>
            </div>
          )}

          {hoja?.ok && (
            <>
              {/* ── LA COMPROBACIÓN, ARRIBA DE TODO: es lo que decide ── */}
              <div className="card" style={{ borderLeft: `3px solid ${validacion.confiable ? "var(--green)" : "var(--red)"}` }}>
                <div className="text-sm" style={{ fontWeight: 700, color: validacion.confiable ? "var(--green)" : "var(--red)" }}>
                  {validacion.confiable ? "✓ La tabla cuadra" : "✕ La tabla NO cuadra"}
                </div>
                <div className="text-xs text-muted mt-2">{validacion.porque}</div>
                {validacion.renglonMalo && (
                  <div className="card" style={{ marginTop: 10, padding: 10, background: "var(--bg-2)" }}>
                    <div className="text-sm" style={{ fontWeight: 700 }}>{validacion.renglonMalo.nombre}</div>
                    <div className="text-xs" style={{ marginTop: 4 }}>
                      {validacion.renglonMalo.dosis} kg/ha × {validacion.renglonMalo.superficie} ha
                      {" = "}<b>{validacion.renglonMalo.totalQueDeberia}</b>
                      {"  ·  la hoja dice "}<b style={{ color: "var(--red)" }}>{validacion.renglonMalo.totalQueDice}</b>
                    </div>
                  </div>
                )}
                {(validacion.avisos || []).map((a, i) => (
                  <div key={i} className="text-xs" style={{ color: "var(--gold)", marginTop: 6 }}>{a}</div>
                ))}
              </div>

              {/* ── La cabecera ── */}
              <div className="card" style={{ padding: 12 }}>
                <div className="flex-b">
                  <div className="font-bold text-sm">{indicacion.parcelaNombre || "(parcela sin identificar)"}</div>
                  <span className="badge">{hoja.superficie ?? "?"} ha</span>
                </div>
                <div className="text-xs text-muted mt-1">
                  {hoja.cultivo || "sin cultivo"} · {fechaDicha(hoja.fecha) || "sin fecha"} · entró por {comoEntro}
                </div>
                {!indicacion.parcelaReconocida && (
                  <div className="text-xs" style={{ color: "var(--gold)", marginTop: 6 }}>
                    La parcela «{hoja.parcela}» no está en el catálogo. Se puede mandar igual, pero
                    conviene darla de alta para que el gasto caiga en la parcela correcta.
                  </div>
                )}
              </div>

              {/* ── La tabla, con la multiplicación a la vista ── */}
              <div className="card" style={{ padding: 12 }}>
                <div className="card-title">Lo que pide la hoja</div>
                {hoja.fertilizantes.filter(f => f.seAplica).map(f => {
                  // Si el renglón no multiplica, se pinta el descuadre — NO el número
                  // que trae la hoja. Escribir "25 × 11 = 175" es repetir el error con
                  // cara de cuenta hecha, que es exactamente lo que hay que evitar.
                  const deberia = Math.round(f.dosis * (hoja.superficie || 0) * 100) / 100;
                  const cuadra = f.total !== null && Math.abs(deberia - f.total) <= 0.5;
                  return (
                    <div key={f.nombre} className="flex-b" style={{ padding: "5px 0", borderBottom: "1px solid var(--border)" }}>
                      <span className="text-sm" style={{ color: cuadra ? undefined : "var(--red)" }}>{f.nombre}</span>
                      <span className="text-xs text-muted">
                        {cuadra
                          ? <>{f.dosis} × {hoja.superficie} = <b style={{ color: "var(--text)" }}>{f.total} kg</b></>
                          : <>{f.dosis} × {hoja.superficie} = <b>{deberia}</b>, la hoja dice <b style={{ color: "var(--red)" }}>{f.total}</b></>}
                      </span>
                    </div>
                  );
                })}
                {(hoja.extras || []).filter(e => (e.dosis ?? 0) > 0).map(e => (
                  <div key={e.nombre} className="flex-b" style={{ padding: "5px 0", borderBottom: "1px solid var(--border)" }}>
                    <span className="text-sm">{e.nombre} <span className="text-xs text-muted">(extra)</span></span>
                    <span className="text-xs text-muted">
                      {/* Un extra con dosis y total en cero es una celda que Fito no llenó.
                          Decir "= 0" sería afirmar que no se aplica, y eso no se sabe. */}
                      {(e.total ?? 0) > 0
                        ? <>{e.dosis} × {hoja.superficie} = <b style={{ color: "var(--text)" }}>{e.total}</b></>
                        : <>{e.dosis} por ha · <b style={{ color: "var(--gold)" }}>total sin llenar</b></>}
                    </span>
                  </div>
                ))}
                {/* Los que NO se aplican también se dicen: que quede claro que se
                    leyeron y que están en cero a propósito, no que se perdieron. */}
                <div className="text-xs text-muted mt-2">
                  No se aplican: {hoja.fertilizantes.filter(f => !f.seAplica).map(f => f.nombre).join(", ") || "ninguno"}.
                </div>
              </div>

              {/* ── ¿Hay con qué? ── */}
              {surtido && (
                <div className="card" style={{ padding: 12 }}>
                  <div className="card-title">¿Hay en la bodega?</div>
                  <div className="text-xs text-muted mb-2">{surtido.dice}</div>
                  {surtido.filas.map(f => (
                    <div key={f.nombre} className="text-xs" style={{
                      padding: "4px 0",
                      color: f.alcanza === false ? "var(--red)" : f.alcanza === null ? "var(--gold)" : "var(--text-muted)",
                    }}>{f.dice}</div>
                  ))}
                </div>
              )}

              {/* ── Mandarla ── */}
              <div className="card" style={{ padding: 12 }}>
                {validacion.confiable ? (
                  <>
                    <div className="form-group">
                      <label className="form-label">¿A quién le toca?</label>
                      <select className="inp" value={aQuien} onChange={e => setAQuien(e.target.value)}>
                        <option value="">— elige —</option>
                        {gente.map(g => <option key={g.id} value={g.id}>{g.nombre}</option>)}
                      </select>
                    </div>
                    <button className="btn btn-accent" onClick={mandar}>
                      <Ic e="📨" /> Mandar la indicación
                    </button>
                    <div className="text-xs text-muted mt-2">
                      Le llega a su teléfono y él confirma cuando la haga. La foto y el archivo
                      quedan pegados a la indicación.
                    </div>
                  </>
                ) : (
                  <>
                    <div className="text-xs" style={{ color: "var(--red)" }}>
                      Mientras la tabla no cuadre, la indicación no se manda. Pídele a Fito el
                      archivo de Excel — ése se lee exacto — o revisen juntos el renglón de arriba.
                    </div>
                    <button className="btn btn-outline mt-2" onClick={guardarSinMandar}>
                      Guardar la hoja sin mandar nada
                    </button>
                  </>
                )}
              </div>
            </>
          )}
        </div>
      )}

      {tab === "mandadas" && (
        <div className="section-pad">
          {mandadas.length === 0 && <div className="text-xs text-muted">Todavía no hay hojas de Fito.</div>}
          {[...mandadas].reverse().map(i => (
            <div key={i.id} className="card" style={{ padding: 12, opacity: i.noEntro ? .6 : 1 }}>
              <div className="flex-b">
                <div className="font-bold text-sm">{i.parcelaNombre || "(sin parcela)"}</div>
                <span className={`badge${i.estado === "hecha" ? " badge-green" : ""}`}>{i.estado}</span>
              </div>
              <div className="text-xs text-muted mt-1">{fechaDicha(i.fecha)} · {i.resumen}</div>
              {i.noEntro && (
                <div className="text-xs" style={{ color: "var(--red)", marginTop: 4 }}>
                  No entró: {i.porqueNoEntro}
                </div>
              )}
              {i.asignadoA && (
                <div className="text-xs mt-1">
                  Le tocó a {gente.find(g => g.id === i.asignadoA)?.nombre || i.asignadoA}
                </div>
              )}
              {(i.faltantes || []).length > 0 && (
                <div className="text-xs" style={{ color: "var(--gold)", marginTop: 4 }}>
                  Faltaba en bodega: {i.faltantes.map(f => `${f.nombre} (${f.falta})`).join(", ")}
                </div>
              )}
              {i.estado === "mandada" && (
                <button className="btn btn-outline btn-sm mt-2"
                        onClick={() => upd("indicaciones", { ...i, estado: "hecha", hechaEl: today() })}>
                  Marcar como hecha
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default HojaDeFito;

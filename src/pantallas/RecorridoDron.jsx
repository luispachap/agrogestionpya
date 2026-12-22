// La pantalla «RecorridoDron» y lo que sólo ella usa. Salió de App.jsx TAL CUAL (etapa 3 de docs/PARTIR-APP.md): se baja hasta
// que se abre (src/perezosa.jsx). Lo que comparte con otras pantallas lo trae de ../piezas.jsx.
import { avisar, preguntar } from "../avisar.js";
import { unico } from "../calculos.js";
import { useState, useRef, useMemo } from "react";
import { supabase, supabaseListo } from "../supabase";
import { limitesDe, conPoligonos } from "../mapa.js";
import { recorrido, parcelasSinVolar, compararVuelos, prepararRevision, guardarObservacion, resumenDeParcela, TIPOS_OCURRENCIA } from "../dron.js";
import { leerExif } from "../exif.js";
import { Ic } from "../icons.jsx";
import { contenidoDeArchivo } from "../almacenArchivos.js";
import { today, Foto } from "../piezas.jsx";

/* ════════════ EL RECORRIDO DEL DRON ════════════ */
/* Luis: «me interesa bastante la fotogrametría por drone, ir periódicamente
   recorriendo las parcelas y subiéndolas para que estén siempre una
   visualización de las mismas, observaciones y hasta un análisis completo a la
   parcela por ia».

   HAY QUE DECIRLO CLARO, PORQUE LA PALABRA SE PRESTA: esto NO es
   fotogrametría. No hay ortomosaico ni NDVI calibrado — eso es un servicio
   aparte, con su equipo y su costo. Lo que sí hay, y sirve: fotos con fecha y
   con GPS, ordenadas por parcela en una línea del tiempo, para ver cómo va
   cambiando cada pedazo; la bitácora de lo que se vio; y una revisión con IA
   que dice DÓNDE ir a ver a pie.

   Y una cosa que sale gratis: las 23 parcelas tienen sus coordenadas en blanco.
   La primera vez que una foto no cae en ninguna, se elige la parcela a mano —
   y esa foto le enseña a la app dónde está. De ahí en adelante se ubican solas.

   La lógica pura y sus 55 pruebas están en src/dron.js. */

function RecorridoDron({ data, add, upd, session, onClose }) {
  const fileRef = useRef(null);
  const [leyendo, setLeyendo] = useState(false);
  const [avance, setAvance] = useState(null);
  const [nuevas, setNuevas] = useState([]);        // fotos leídas, sin guardar
  const [tab, setTab] = useState("parcelas");
  const [verParcela, setVerParcela] = useState(null);
  const [nota, setNota] = useState("");
  const [tipoNota, setTipoNota] = useState("");
  const [revisando, setRevisando] = useState(false);

  // Si la parcela ya tiene su límite en el mapa, una foto cae dentro o no cae: ya no se adivina por cercanía.
  const parcelas = useMemo(() => conPoligonos((data.parcelas || []).filter(p => p && p.activo !== false), limitesDe(data.eventos || [])), [data.parcelas, data.eventos]);
  // Cada renglón de `vuelos` guarda las fotos de un vuelo. Se aplanan porque
  // dron.js razona sobre fotos, no sobre renglones.
  const fotos = (data.vuelos || []).flatMap(v => (v.fotos || []).map(f => ({ ...f, vueloId: v.id })));
  const observaciones = (data.vuelos || []).flatMap(v => v.observaciones || []);
  const pendientes = parcelasSinVolar({ fotos, parcelas, hoy: today(), cada: 30 });

  // Una foto del dron pesa varios megas y aquí caben unas cuantas: se achican
  // fuerte y se dice. Guardar 30 fotos de 4 MB llena el almacén del teléfono y
  // la app deja de guardar TODO, no sólo las fotos.
  const achicar = (archivo) => new Promise((ok) => {
    const fr = new FileReader();
    fr.onload = () => {
      const img = new Image();
      img.onload = () => {
        const max = 1000;
        const esc = Math.min(1, max / Math.max(img.width, img.height));
        const cv = document.createElement("canvas");
        cv.width = Math.round(img.width * esc); cv.height = Math.round(img.height * esc);
        cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height);
        ok(cv.toDataURL("image/jpeg", 0.7));
      };
      img.onerror = () => ok(fr.result);
      img.src = fr.result;
    };
    fr.readAsDataURL(archivo);
  });

  const TOPE_FOTOS = 30;

  const subir = async (e) => {
    const archivos = [...(e.target.files || [])];
    if (archivos.length === 0) return;
    setLeyendo(true);
    setNuevas([]);
    try {
      const cuantas = Math.min(archivos.length, TOPE_FOTOS);
      const leidas = [];
      for (let i = 0; i < cuantas; i++) {
        setAvance(`Leyendo ${i + 1} de ${cuantas}…`);
        const a = archivos[i];
        // El EXIF se lee del archivo ORIGINAL: achicarlo con canvas lo borra.
        const ex = await leerExif(a);
        const chica = await achicar(a);
        leidas.push({
          id: `fp${unico()}_${i}`,
          dataUrl: chica, nombre: a.name, orden: i,
          lat: ex.lat, lng: ex.lon, fecha: ex.fecha, tomadaEn: ex.tomadaEl,
          porqueSinGps: ex.tieneGps ? null : ex.porque,
        });
      }
      setNuevas(leidas);
      if (archivos.length > TOPE_FOTOS) {
        avisar(`Se leyeron ${TOPE_FOTOS} de ${archivos.length} fotos. Las demás quedaron fuera — súbelas en otra tanda. No se guardan más de ${TOPE_FOTOS} por vuelo porque el teléfono se queda sin espacio y entonces la app deja de guardar TODO, no sólo fotos.`);
      }
    } finally { setLeyendo(false); setAvance(null); if (fileRef.current) fileRef.current.value = ""; }
  };

  // Con lo leído: a qué parcela cae cada foto, y qué no se pudo ubicar.
  const propuesta = nuevas.length > 0 ? recorrido({ fotos: nuevas, parcelas }) : null;

  // Ubicar a mano las que no cayeron — y de paso ENSEÑARLE a la app dónde está
  // esa parcela, usando el GPS de la propia foto. Es lo que hace que la segunda
  // vez ya no haya que ubicar nada.
  const ubicarAMano = async (fila, parcelaId) => {
    if (!parcelaId) return;
    const par = parcelas.find(x => x.id === parcelaId);
    const f = fila.foto;
    setNuevas(ns => ns.map(x => (x.id === f.id ? { ...x, parcelaIdForzada: parcelaId } : x)));
    if (par && (par.lat == null || par.lng == null) && f.lat != null && f.lng != null) {
      if ((await preguntar(`${par.nombre} no tiene coordenadas guardadas.\n\n¿Le pongo las de esta foto (${f.lat.toFixed(5)}, ${f.lng.toFixed(5)})?\n\nAsí las próximas fotos de esa parcela se ubican solas.`))) {
        { const { poligono: _calculado, ...sinPoligono } = par; upd("parcelas", { ...sinPoligono, lat: f.lat, lng: f.lng, coordenadasDe: "foto de dron", coordenadasEl: today() }); }
      }
    }
  };

  const guardarVuelos = () => {
    if (!propuesta) return;
    // Se respeta lo que la persona ubicó a mano por encima de lo que dedujo el GPS.
    const conMano = nuevas.map(f => {
      if (!f.parcelaIdForzada) return f;
      return { ...f, parcelaId: f.parcelaIdForzada };
    });
    const rec = recorrido({ fotos: conMano.filter(f => !f.parcelaIdForzada), parcelas });
    const porMano = {};
    for (const f of conMano.filter(x => x.parcelaIdForzada)) {
      const k = `${f.parcelaIdForzada}|${f.fecha || today()}`;
      (porMano[k] = porMano[k] || []).push(f);
    }
    const todos = [
      ...rec.vuelos,
      ...Object.entries(porMano).map(([k, fs]) => {
        const [parcelaId, fecha] = k.split("|");
        return { id: k, parcelaId, parcelaNombre: parcelas.find(p => p.id === parcelaId)?.nombre || parcelaId, fecha, fotos: fs, cuantas: fs.length };
      }),
    ];
    if (todos.length === 0) { avisar("Ninguna foto quedó ubicada en una parcela. Elige la parcela de cada una abajo."); return; }
    for (const v of todos) {
      add("vuelos", {
        fecha: v.fecha, parcelaId: v.parcelaId, parcelaNombre: v.parcelaNombre,
        fotos: v.fotos, cuantas: v.cuantas, observaciones: [],
        subidoPor: { rol: session.role, id: session.id, nombre: session.nombre },
      });
    }
    // Lo que NO entró se dice por su nombre. Un renglón que se cae en silencio
    // es el mismo bug del estado de cuenta del banco.
    const fuera = nuevas.length - todos.reduce((s, v) => s + v.cuantas, 0);
    avisar(`Se guardaron ${todos.length} vuelo(s).` + (fuera > 0 ? `\n\n${fuera} foto(s) NO se guardaron porque no se supo de qué parcela son. Vuelve a subirlas y elige la parcela.` : ""));
    setNuevas([]);
    setTab("parcelas");
  };

  /* ── Una parcela: su línea del tiempo, su comparación y sus notas ── */

  const resumen = verParcela
    ? resumenDeParcela({ parcela: parcelas.find(p => p.id === verParcela), fotos, observaciones, hoy: today(), cada: 30 })
    : null;
  const linea = resumen?.linea || [];
  const comparacion = linea.length >= 2 ? compararVuelos(linea[linea.length - 2], linea[linea.length - 1]) : null;

  const anotar = () => {
    if (!nota.trim()) { avisar("Escribe qué se vio."); return; }
    const r = guardarObservacion({
      parcelaId: verParcela, vueloId: linea[linea.length - 1]?.id || null,
      fecha: today(), texto: nota, tipo: tipoNota || null,
      quien: session.nombre, origen: "persona",
    });
    if (!r.ok) { avisar(r.porque); return; }
    const vuelo = (data.vuelos || []).find(v => v.id === (linea[linea.length - 1]?.id)) || (data.vuelos || []).filter(v => v.parcelaId === verParcela).slice(-1)[0];
    if (!vuelo) { avisar("No hay ningún vuelo de esta parcela al cual pegarle la nota."); return; }
    upd("vuelos", { ...vuelo, observaciones: [...(vuelo.observaciones || []), r.observacion] });
    if (r.avisos?.length) avisar(r.avisos.join("\n"));
    setNota(""); setTipoNota("");
  };

  const revisarConIA = async () => {
    const ultimo = linea[linea.length - 1];
    if (!ultimo) return;
    const par = parcelas.find(p => p.id === verParcela);
    const prep = prepararRevision({
      vuelo: ultimo, parcela: par,
      bitacora: data.bitacora, aplicaciones: data.aplicaciones,
    });
    if (!prep.listo) { avisar(prep.dice); return; }
    if (!supabaseListo) { avisar("La revisión con IA necesita conexión con la nube. Las fotos ya están guardadas y la línea del tiempo funciona sin ella."); return; }
    setRevisando(true);
    try {
      const sinCabecera = (u) => String(u || "").slice(String(u || "").indexOf(",") + 1);
      const anterior = linea.length >= 2 ? linea[linea.length - 2] : null;
      const { data: res, error } = await supabase.functions.invoke("revisar-parcela", {
        body: {
          fotos: await Promise.all(prep.fotos.map(async f => sinCabecera(await contenidoDeArchivo(f.dataUrl)))),
          fotosAnteriores: await Promise.all((anterior?.fotos || []).slice(0, 6).map(async f => sinCabecera(await contenidoDeArchivo(f.dataUrl)))),
          contexto: { ...prep.contexto, fechaVuelo: ultimo.fecha, fechaVueloAnterior: anterior?.fecha || null },
          dejadasFuera: prep.fotosFuera,
        },
      });
      if (error || !res || res.error) { avisar(res?.dice || error?.message || "No se pudo revisar. Las fotos siguen guardadas."); return; }
      if (!res.seAlcanzaAVer) { avisar(`La revisión no alcanzó a ver: ${res.resumen}`); return; }

      // Lo que dice la IA entra como OBSERVACIÓN sin confirmar, nunca como dato.
      const vuelo = (data.vuelos || []).find(v => v.id === ultimo.id) || (data.vuelos || []).filter(v => v.parcelaId === verParcela).slice(-1)[0];
      const nuevasObs = [];
      for (const o of (res.observaciones || [])) {
        const g = guardarObservacion({
          parcelaId: verParcela, vueloId: ultimo.id, fecha: ultimo.fecha,
          texto: `${o.donde}: ${o.que}${o.comparadoConAntes ? ` — contra el vuelo anterior: ${o.comparadoConAntes}` : ""}${o.coincideCon ? ` (coincide con: ${o.coincideCon})` : ""} [${o.seguridad}]`,
          origen: "ia",
        });
        if (g.ok) nuevasObs.push(g.observacion);
      }
      upd("vuelos", {
        ...vuelo,
        observaciones: [...(vuelo.observaciones || []), ...nuevasObs],
        revision: { ...res, cuando: new Date().toISOString(), fotosMandadas: prep.fotosMandadas, fotosFuera: prep.fotosFuera },
      });
      avisar(`${res.resumen}\n\n${(res.aDondeIr || []).length > 0 ? `Conviene ir a ver:\n· ${res.aDondeIr.join("\n· ")}` : "No hace falta ir a ningún lado."}\n\nEsto es una OPINIÓN sobre unas fotos, no una medición. Quedó anotada sin confirmar.`);
    } catch (err) {
      avisar(`No se pudo revisar (${err?.message || err}). Las fotos siguen guardadas.`);
    } finally { setRevisando(false); }
  };

  /* ── Pantalla ── */

  return (
    <div>
      <div className="top-bar">
        <button className="btn-ghost" onClick={() => (verParcela ? setVerParcela(null) : onClose())}>‹</button>
        <h2 style={{ flex: 1 }}>{verParcela ? (resumen?.parcelaNombre || "Parcela") : "Recorrido del dron"}</h2>
      </div>

      {!verParcela && (
        <>
          <div className="tabs-row">
            {[["parcelas", "Parcelas"], ["subir", "Subir vuelo"]].map(([v, lb]) => (
              <button key={v} className={`tab-pill${tab === v ? " active" : ""}`} onClick={() => setTab(v)}>{lb}</button>
            ))}
          </div>

          {tab === "subir" && (
            <div className="section-pad">
              <div className="card ab">
                <div className="card-title">Sube las fotos del vuelo</div>
                <div className="text-xs text-muted mb-3">
                  Se ordenan solas por parcela y por día, usando el <b>GPS y la fecha</b> que trae
                  cada foto. Súbelas <b>desde el dron o desde la galería</b>: si las reenvías por
                  WhatsApp llegan sin GPS y sin fecha, porque WhatsApp se los quita.
                  Se guardan hasta {TOPE_FOTOS} por tanda y se achican, para no llenar el teléfono.
                </div>
                <input ref={fileRef} type="file" accept="image/*" multiple style={{ display: "none" }} onChange={subir} />
                <button className="btn btn-accent" onClick={() => fileRef.current?.click()}><Ic e="🚁" /> Elegir fotos</button>
                {leyendo && <div className="text-xs text-accent mt-2">{avance || "Leyendo…"}</div>}
              </div>

              {propuesta && (
                <>
                  <div className="card" style={{ padding: 12 }}>
                    <div className="text-sm">{propuesta.dice}</div>
                  </div>
                  {propuesta.vuelos.map(v => (
                    <div key={v.id} className="card" style={{ padding: 12 }}>
                      <div className="flex-b">
                        <div className="font-bold text-sm">{v.parcelaNombre}</div>
                        <span className="badge">{v.cuantas} foto(s)</span>
                      </div>
                      <div className="text-xs text-muted">{v.fecha}</div>
                      <div style={{ display: "flex", gap: 4, overflowX: "auto", marginTop: 8 }}>
                        {v.fotos.slice(0, 8).map(f => <Foto key={f.id} src={f.dataUrl} alt="" style={{ height: 54, borderRadius: 4 }} />)}
                      </div>
                    </div>
                  ))}

                  {/* Lo que NO se pudo ubicar. Se elige a mano y la foto le enseña
                      a la app dónde está esa parcela. */}
                  {[...propuesta.sinUbicar, ...propuesta.sinFecha, ...propuesta.fechaIlegible].map(fila => (
                    <div key={fila.foto.id} className="card" style={{ padding: 12, borderLeft: "3px solid var(--gold)" }}>
                      <div className="flex-b">
                        <Foto src={fila.foto.dataUrl} alt="" style={{ height: 48, borderRadius: 4 }} />
                        <div className="text-xs" style={{ flex: 1, marginLeft: 8, color: "var(--gold)" }}>{fila.porque}</div>
                      </div>
                      {nuevas.find(x => x.id === fila.foto.id)?.parcelaIdForzada ? (
                        <div className="text-xs text-accent mt-2">
                          Quedó en {parcelas.find(p => p.id === nuevas.find(x => x.id === fila.foto.id).parcelaIdForzada)?.nombre}.
                        </div>
                      ) : (
                        <select className="inp mt-2" defaultValue="" onChange={e => ubicarAMano(fila, e.target.value)}>
                          <option value="">¿De qué parcela es?</option>
                          {parcelas.map(p => <option key={p.id} value={p.id}>{p.nombre}{p.lat == null ? " (sin coordenadas)" : ""}</option>)}
                        </select>
                      )}
                    </div>
                  ))}

                  <button className="btn btn-accent mt-2" onClick={guardarVuelos}>Guardar el vuelo</button>
                </>
              )}
            </div>
          )}

          {tab === "parcelas" && (
            <div className="section-pad">
              <div className="card" style={{ padding: 12 }}>
                <div className="text-sm">{pendientes.dice}</div>
                {pendientes.sinMirar.hay && (
                  <div className="text-xs" style={{ color: "var(--gold)", marginTop: 6 }}>{pendientes.sinMirar.dice}</div>
                )}
              </div>
              {pendientes.filas.map(f => (
                <div key={f.parcelaId} className="card" style={{ padding: 12, cursor: "pointer" }} onClick={() => setVerParcela(f.parcelaId)}>
                  <div className="flex-b">
                    <div className="font-bold text-sm">{f.parcelaNombre}</div>
                    <span className={`badge${f.estado === "sin volar" ? "" : f.estado === "al día" ? " badge-green" : ""}`}>{f.estado}</span>
                  </div>
                  <div className="text-xs text-muted mt-1">{f.dice}</div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {verParcela && resumen && (
        <div className="section-pad">
          <div className="card" style={{ padding: 12 }}>
            <div className="text-sm">{resumen.dice}</div>
            {resumen.fotosSinFecha + resumen.fotosFechaIlegible + resumen.fotosFueraDeVuelos > 0 && (
              <div className="text-xs" style={{ color: "var(--gold)", marginTop: 6 }}>
                {resumen.fotosSinFecha + resumen.fotosFechaIlegible + resumen.fotosFueraDeVuelos} foto(s) de esta parcela no entraron a ningún vuelo.
              </div>
            )}
          </div>

          {/* La línea del tiempo: cómo va cambiando el mismo pedazo. */}
          {linea.map(v => (
            <div key={v.id} className="card" style={{ padding: 12 }}>
              <div className="flex-b">
                <div className="font-bold text-sm">{v.fecha}</div>
                <span className="badge">{v.cuantas} foto(s)</span>
              </div>
              <div className="text-xs text-muted">{v.dice}</div>
              <div style={{ display: "flex", gap: 4, overflowX: "auto", marginTop: 8 }}>
                {v.fotos.map(f => <Foto key={f.id} src={f.dataUrl} alt="" style={{ height: 90, borderRadius: 4 }} />)}
              </div>
            </div>
          ))}

          {/* Los dos últimos vuelos, lado a lado. */}
          {comparacion?.comparable && (
            <div className="card" style={{ padding: 12 }}>
              <div className="card-title">Del {comparacion.antes.fecha} al {comparacion.despues.fecha}</div>
              <div className="text-xs text-muted">{comparacion.dice}</div>
              <div className="text-xs text-muted mt-1" style={{ fontStyle: "italic" }}>{comparacion.porqueNoHayPorcentaje}</div>
              {comparacion.pares.slice(0, 5).map((par, i) => (
                <div key={i} style={{ display: "flex", gap: 6, marginTop: 8, alignItems: "center" }}>
                  <Foto src={par.antes.dataUrl} alt="" style={{ width: "48%", borderRadius: 4 }} />
                  <Foto src={par.despues.dataUrl} alt="" style={{ width: "48%", borderRadius: 4 }} />
                </div>
              ))}
            </div>
          )}

          {/* La revisión con IA. */}
          {linea.length > 0 && (
            <div className="card" style={{ padding: 12 }}>
              <button className="btn btn-outline" disabled={revisando} onClick={revisarConIA}>
                <Ic e="🔍" /> {revisando ? "revisando…" : "Que la IA revise el último vuelo"}
              </button>
              <div className="text-xs text-muted mt-2">
                Lo que salga de ahí es una <b>opinión sobre unas fotos</b>, no una medición: señala
                dónde conviene ir a ver a pie. Queda anotada sin confirmar, y nunca mueve nada sola.
              </div>
            </div>
          )}

          {/* La bitácora de ocurrencias. */}
          <div className="card" style={{ padding: 12 }}>
            <div className="card-title">Qué se vio</div>
            <select className="inp" value={tipoNota} onChange={e => setTipoNota(e.target.value)}>
              <option value="">— qué tipo de cosa —</option>
              {TIPOS_OCURRENCIA.map(t => <option key={t} value={t}>{t}</option>)}
            </select>
            <textarea className="inp mt-2" rows={2} value={nota} onChange={e => setNota(e.target.value)}
                      placeholder="Lo que se vio en esta parcela…" />
            <button className="btn btn-accent btn-sm mt-2" onClick={anotar}>Anotar</button>
          </div>

          {resumen.observaciones.todas.length > 0 && (
            <div className="card" style={{ padding: 12 }}>
              <div className="card-title">Anotado</div>
              {[...resumen.observaciones.todas].reverse().map(o => (
                <div key={o.id} style={{ padding: "6px 0", borderBottom: "1px solid var(--border)" }}>
                  <div className="text-xs text-muted">
                    {o.fecha} · {o.quien || "sin nombre"}
                    {o.origen === "ia" && <span className="badge" style={{ marginLeft: 6 }}>opinión de la IA</span>}
                  </div>
                  <div className="text-sm">{o.texto}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default RecorridoDron;

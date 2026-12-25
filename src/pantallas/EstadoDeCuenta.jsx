// La pantalla «EstadoDeCuenta» y lo que sólo ella usa. Salió de App.jsx TAL CUAL (etapa 3 de docs/PARTIR-APP.md): se baja hasta
// que se abre (src/perezosa.jsx). Lo que comparte con otras pantallas lo trae de ../piezas.jsx.
import { porQue } from "../porQue.js";
import { avisar, preguntar, pedirTexto } from "../avisar.js";
import { useState, useRef, useMemo } from "react";
import { leerHojaCruda } from "../excelLoader";
import {
  enmascararCuenta, claveEstado, detectarColumnas, leerMovimientos,
  validarEstado, proponerConciliacion, candidatosDelBanco, aDondeSeFue,
} from "../banco.js";
import { dineroDe, YMas } from "../piezas.jsx";
import { leerPdf, comoHoja } from "../pdf.js";
import { Ic } from "../icons.jsx";
import { fmt, sumarDinero, vivos, fechaDicha } from "../calculos";
import { leerConIA } from "../lectorPapeles";

/* ════════════ EL ESTADO DE CUENTA DEL BANCO ════════════ */
/* Se sube el archivo que el banco da (Excel o CSV) y la app lo COMPRUEBA
   antes de creerle nada:

       saldo inicial + Σ abonos − Σ cargos = saldo final
       saldo anterior + abono − cargo      = saldo del renglón

   La segunda es la valiosa: la primera dice que algo está mal, la segunda
   dice CUÁL RENGLÓN. Si no cuadra al centavo, el archivo NO ENTRA — es
   preferible pedir otro que conciliar contra cifras inventadas.

   Aquí NO se piden claves del banco ni se guarda ninguna. Se sube un archivo
   que una persona descargó. */

function EstadoDeCuenta({ data, add, upd, session, onClose }) {
  const fileRef = useRef(null);
  const [cargando, setCargando] = useState(false);
  const [previa, setPrevia] = useState(null);
  const [meta, setMeta] = useState({ banco: "", cuenta: "", periodo: "", saldoInicial: "", saldoFinal: "", bolsaId: "" });
  const [tab, setTab] = useState("subir");

  const estados = data.estados_cuenta || [];
  const confiables = estados.filter(e => e.confiable);
  const movimientosTodos = confiables.flatMap(e => (e.movimientos || []).map(m => ({ ...m, estadoId: e.id, banco: e.banco })));
  const destino = aDondeSeFue(movimientosTodos);

  // Conciliar: emparejar cada movimiento del banco con el gasto o ingreso que
  // ya está capturado en la app.
  //
  // Un gasto se concilia UNA SOLA VEZ: si no, el mismo depósito "pagaría" dos
  // cosas y el ingreso se duplica. Por eso se lleva la lista de lo ya usado.
  const yaConciliados = movimientosTodos.map(m => m.conciliadoCon).filter(Boolean);
  const porConciliar = movimientosTodos.filter(m => !m.conciliadoCon && !m.explicacion);
  // Todo lo que movió dinero y pudo pasar por el banco: gastos y ventas, y también la nómina dispersada, préstamos, créditos…
  const candidatosBanco = useMemo(() => candidatosDelBanco({ dinero: dineroDe(data).movs, ingresos: vivos(data.ingresos), egresos: vivos(data.egresos), dejaronParaRaya: data.cajaRaya?.dejaron || [] }), [data]);

  // Guarda la conciliación DENTRO del estado de cuenta, tocando sólo ese
  // movimiento. El movimiento del banco no se edita ni se borra nunca: sólo
  // se le anota a qué corresponde. El banco es la verdad.
  const anotarEnMovimiento = (mov, cambios) => {
    const est = estados.find(e => e.id === mov.estadoId);
    if (!est) return;
    upd("estados_cuenta", {
      ...est,
      movimientos: (est.movimientos || []).map(x =>
        (x.fecha === mov.fecha && x.concepto === mov.concepto && x.saldo === mov.saldo)
          ? { ...x, ...cambios, anotadoPor: session.nombre, anotadoEn: new Date().toISOString() }
          : x),
    });
  };

  const conciliar = (mov, candidato) => {
    anotarEnMovimiento(mov, { conciliadoCon: candidato.id, tieneComprobante: !!candidato.uuid });
  };

  // Un gasto sin comprobante NO es un problema a esconder: es un gasto no
  // deducible que hay que registrar como tal. Lo grave no es que exista, es
  // que nadie sepa que existe.
  const explicarSinComprobante = async (mov) => {
    const t = (await pedirTexto(`¿Qué fue este movimiento de ${fmt(mov.cargo > 0 ? mov.cargo : mov.abono)} del ${fechaDicha(mov.fecha)}?\n\n${mov.concepto}\n\nEscríbelo aunque no haya comprobante: "retiro para la raya", "préstamo a Fito". Un gasto sin factura no es un problema a esconder — lo grave es que nadie sepa que existe.`));
    if (!t || !t.trim()) return;
    anotarEnMovimiento(mov, { explicacion: t.trim() });
  };

  // Acepta Excel, CSV, PDF y FOTO. Sea cual sea el camino, el archivo acaba
  // pasando por LA MISMA validación aritmética — y eso es lo que hace segura
  // la foto: si la IA leyó mal un dígito, la cadena de saldos se rompe y el
  // estado no entra. La aritmética atrapa lo que el ojo no.
  const abrir = async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setCargando(true); setPrevia(null);
    try {
      const hoja = await abrirComoHoja(f, setPrevia);
      if (!hoja) return;
      const cols = detectarColumnas(hoja.encabezados);
      if (!cols.sirve) {
        setPrevia({ error: true, porque: cols.porque, encabezados: hoja.encabezados });
        return;
      }
      const { movimientos: movs, descartadas } = leerMovimientos(hoja.filas, cols.mapa);
      // El saldo inicial se propone del primer renglón hacia atrás, pero la
      // persona lo confirma: si el archivo no lo trae, no se inventa.
      const primero = movs[0];
      const propuestoInicial = primero && primero.saldo !== null
        ? sumarDinero(primero.saldo, -primero.abono, primero.cargo) : "";
      const ultimo = movs[movs.length - 1];
      // El periodo y los saldos son DE ESTE archivo: se vuelven a proponer con cada archivo que se abre. Antes se quedaban
      // los del archivo anterior (después de «Descartar») y el nuevo salía «ya está cargado» o «no cuadra» sin serlo.
      setMeta(m => ({
        ...m,
        periodo: primero ? primero.fecha.slice(0, 7) : "",
        saldoInicial: String(propuestoInicial ?? ""),
        saldoFinal: String(ultimo?.saldo ?? ""),
      }));
      setPrevia({ archivo: f.name, movimientos: movs, descartadas, aviso: hoja.porque, encabezados: hoja.encabezados });
    } catch (err) {
      setPrevia({ error: true, porque: `No se pudo abrir el archivo (${porQue(err)}). Pídele al banco el Excel o el CSV de movimientos.` });
    } finally { setCargando(false); }
  };

  const validacion = previa && !previa.error
    ? validarEstado({ saldoInicial: meta.saldoInicial, saldoFinal: meta.saldoFinal, movimientos: previa.movimientos, descartadas: previa.descartadas })
    : null;

  const yaEsta = previa && !previa.error && meta.banco && meta.periodo
    ? estados.find(e => claveEstado({ banco: e.banco, cuenta: e.cuenta, periodo: e.periodo }) === claveEstado({ banco: meta.banco, cuenta: meta.cuenta, periodo: meta.periodo }))
    : null;

  const guardar = async () => {
    if (!meta.banco || !meta.periodo) { avisar("Falta el banco o el periodo."); return; }
    if (yaEsta) { avisar("Ese estado de cuenta ya está cargado. Cargarlo otra vez duplicaría todos sus movimientos."); return; }
    if (!validacion.confiable && !(await preguntar(`${validacion.porque}\n\nSe puede guardar de todos modos, pero va a quedar marcado NO CONFIABLE y NO va a alimentar ningún reporte. Lo correcto es pedirle otro archivo al banco.\n\n¿Lo guardo así?`))) return;
    add("estados_cuenta", {
      banco: meta.banco,
      cuenta: enmascararCuenta(meta.cuenta),   // el número completo NO se guarda
      periodo: meta.periodo,
      bolsaId: meta.bolsaId || null,      // de qué bolsa es: de aquí sale su saldo en ¿Alcanza?
      confiable: validacion.confiable,
      saldoInicial: aNumeroSeguro(meta.saldoInicial),
      saldoFinal: aNumeroSeguro(meta.saldoFinal),
      movimientos: previa.movimientos,
      validacion: { porque: validacion.porque, renglonMalo: validacion.renglonMalo },
      archivo: previa.archivo,
      cargadoPor: { rol: session.role, id: session.id, nombre: session.nombre },
      cargadoEn: new Date().toISOString(),
    });
    setPrevia(null);
    setMeta({ banco: "", cuenta: "", periodo: "", saldoInicial: "", saldoFinal: "", bolsaId: "" });
    setTab("estados");
  };

  return (
    <div>
      <div className="top-bar">
        <button className="btn-ghost" onClick={onClose}>‹</button>
        <h2 style={{ flex: 1 }}>Banco</h2>
      </div>
      <div className="tabs-pill">
        {[["subir", "Subir estado"], ["estados", `Cargados${estados.length ? ` (${estados.length})` : ""}`], ["conciliar", `Conciliar${porConciliar.length ? ` (${porConciliar.length})` : ""}`], ["peso", "¿A dónde se fue?"]].map(([v, lb]) => (
          <button key={v} className={`tab-pill${tab === v ? " active" : ""}`} onClick={() => setTab(v)}>{lb}</button>
        ))}
      </div>

      {tab === "subir" && (
        <div className="section-pad">
          <div className="card ab">
            <div className="card-title">Sube el archivo del banco</div>
            <div className="text-xs text-muted mb-3">
              El <b>Excel o CSV</b> que descargas del portal del banco. Casi todos lo dan.
              La app <b>no se conecta al banco y no te pide ninguna clave</b>: sólo lee el
              archivo que tú bajaste.
            </div>
            <input ref={fileRef} type="file" accept=".xlsx,.xls,.csv,.pdf,image/*" style={{ display: "none" }} onChange={abrir} />
            <button className="btn btn-accent" onClick={() => fileRef.current?.click()}>
              <Ic e="📥" /> Elegir archivo o tomar foto
            </button>
            <div className="text-xs text-muted mt-3">
              Se admiten <b>Excel, CSV, PDF y foto</b>. El Excel y el CSV son los mejores:
              se leen exactos, sin señal y sin costo. Un PDF del portal del banco casi
              siempre trae su texto adentro y también se lee gratis. La foto es el último
              recurso — pero aunque venga de una foto, <b>el estado tiene que cuadrar al
              centavo para entrar</b>, así que un dígito mal leído se cacha solo.
            </div>
          </div>

          {cargando && <div className="card" style={{ textAlign: "center", padding: 24 }}><span className="spinner" /></div>}

          {previa?.error && (
            <div className="card" style={{ borderLeft: "3px solid var(--red)" }}>
              <div className="text-sm" style={{ color: "var(--red)", fontWeight: 700 }}>No se pudo leer</div>
              <div className="text-xs text-muted mt-2">{previa.porque}</div>
              {previa.encabezados && <div className="text-xs text-muted mt-2">Lo que trae el archivo: {previa.encabezados.filter(Boolean).join(" · ")}</div>}
            </div>
          )}

          {previa && !previa.error && (
            <>
              <div className="card ab">
                <div className="card-title">De qué cuenta es</div>
                {previa.aviso && <div className="text-xs text-muted mb-2">{previa.aviso}</div>}
                <div className="form-group"><label className="form-label">Banco</label>
                  <input className="inp" placeholder="BBVA, Banorte, Bajío, caja popular…" value={meta.banco} onChange={e => setMeta(m => ({ ...m, banco: e.target.value }))} /></div>
                <div className="form-group"><label className="form-label">Cuenta</label>
                  <input className="inp" placeholder="Los últimos 4 dígitos bastan" value={meta.cuenta} onChange={e => setMeta(m => ({ ...m, cuenta: e.target.value }))} />
                  <div className="text-xs text-muted mt-2">Sólo se guardan los últimos cuatro: {enmascararCuenta(meta.cuenta) || "****"}. El número completo no se guarda en ningún lado.</div>
                </div>
                <div className="form-group"><label className="form-label">¿De qué bolsa es?</label>
                  <select className="inp" value={meta.bolsaId} onChange={e => setMeta(m => ({ ...m, bolsaId: e.target.value }))}>
                    <option value="">— sin decir —</option>
                    {(data.bolsas || []).map(b => <option key={b.id} value={b.id}>{b.nombre}</option>)}
                  </select>
                  <div className="text-xs text-muted mt-2">{(data.bolsas || []).length ? "De aquí sale el saldo de esa bolsa en ¿Alcanza?." : "Las bolsas se dan de alta en Socios y bolsas."}</div>
                </div>
                <div className="form-group"><label className="form-label">Periodo</label>
                  <input className="inp" placeholder="2026-08" value={meta.periodo} onChange={e => setMeta(m => ({ ...m, periodo: e.target.value }))} /></div>
                <div className="inp-row">
                  <div style={{ flex: 1 }}><label className="form-label">Saldo inicial</label>
                    <input type="number" className="inp" aria-label="Saldo inicial" value={meta.saldoInicial} onChange={e => setMeta(m => ({ ...m, saldoInicial: e.target.value }))} /></div>
                  <div style={{ flex: 1 }}><label className="form-label">Saldo final</label>
                    <input type="number" className="inp" aria-label="Saldo final" value={meta.saldoFinal} onChange={e => setMeta(m => ({ ...m, saldoFinal: e.target.value }))} /></div>
                </div>
                <div className="text-xs text-muted mt-2">Vienen del propio estado de cuenta. Si no cuadran con los movimientos, la app te lo va a decir — de eso se trata.</div>
              </div>

              {/* LA VALIDACIÓN. Es lo que decide si el archivo entra o no. */}
              <div className="card" style={{ borderLeft: `3px solid ${validacion.confiable ? "var(--safe)" : "var(--red)"}` }}>
                <div className="text-sm" style={{ fontWeight: 700, color: validacion.confiable ? "var(--safe)" : "var(--red)" }}>
                  {validacion.confiable ? "Cuadra: el estado se valida solo" : "NO CUADRA — este archivo no debería entrar"}
                </div>
                <div className="text-xs text-muted mt-2">{validacion.porque}</div>
                {validacion.renglonMalo && (
                  <div className="text-xs mt-2" style={{ color: "var(--red)" }}>
                    Ahí se rompe la cadena. Los renglones de abajo sólo arrastran el error: el problema está en ése.
                  </div>
                )}
                {/* Un renglón que no se pudo leer es dinero que desaparece sin
                    que nadie se entere, y lo que queda puede cuadrar solo. */}
                {(validacion.descartadas || []).length > 0 && (
                  <div className="text-xs mt-2" style={{ color: "var(--red)" }}>
                    {validacion.descartadas.map(d => `Renglón ${d.renglon}: ${d.porque}`).join(" · ")}
                  </div>
                )}
              </div>

              {yaEsta && (
                <div className="card" style={{ borderLeft: "3px solid var(--gold)" }}>
                  <div className="text-sm" style={{ color: "var(--gold)", fontWeight: 700 }}>Ya está cargado</div>
                  <div className="text-xs text-muted mt-2">
                    {meta.banco} {enmascararCuenta(meta.cuenta)} de {meta.periodo} ya se subió antes.
                    Cargarlo otra vez duplicaría todos sus movimientos.
                  </div>
                </div>
              )}

              <div className="card">
                <div className="card-title">{previa.movimientos.length} movimientos</div>
                {previa.movimientos.slice(0, 8).map((m, i) => (
                  <div key={i} className="flex-b text-sm" style={{ marginBottom: 3, opacity: validacion.renglonMalo && i > validacion.renglonMalo.i ? .5 : 1 }}>
                    <span className="text-muted" style={{ flex: 1, color: validacion.renglonMalo?.i === i ? "var(--red)" : undefined }}>
                      {fechaDicha(m.fecha)} · {(m.concepto || "—").slice(0, 28)}
                    </span>
                    <span style={{ color: m.cargo > 0 ? "var(--red)" : "var(--safe)" }}>
                      {m.cargo > 0 ? `−${fmt(m.cargo)}` : `+${fmt(m.abono)}`}
                    </span>
                  </div>
                ))}
                {previa.movimientos.length > 8 && <div className="text-xs text-muted mt-2">…y {previa.movimientos.length - 8} más.</div>}
              </div>

              <button className="btn btn-accent" onClick={guardar} disabled={!!yaEsta}>
                {validacion.confiable ? "Guardar el estado de cuenta" : "Guardar marcado NO CONFIABLE"}
              </button>
              <button className="btn-ghost text-xs mt-2" onClick={() => setPrevia(null)}>Descartar</button>
            </>
          )}
        </div>
      )}

      {tab === "estados" && (
        <div className="section-pad">
          {estados.length === 0 && <div className="text-muted text-sm" style={{ textAlign: "center", padding: "32px 0" }}>Todavía no se ha subido ningún estado de cuenta.</div>}
          {estados.map(e => (
            <div key={e.id} className="card" style={{ padding: 12, borderLeft: `3px solid ${e.confiable ? "var(--safe)" : "var(--red)"}` }}>
              <div className="flex-b">
                <div className="font-bold text-sm">{e.banco} {e.cuenta}</div>
                <span className={`badge badge-${e.confiable ? "green" : "red"}`}>{e.confiable ? "cuadra" : "NO CONFIABLE"}</span>
              </div>
              <div className="text-xs text-muted">{e.periodo} · {(e.movimientos || []).length} movimientos · saldo final {fmt(e.saldoFinal)}{e.bolsaId ? ` · ${(data.bolsas || []).find(b => b.id === e.bolsaId)?.nombre || "bolsa que ya no está"}` : ""}</div>
              {!e.confiable && <div className="text-xs" style={{ color: "var(--red)", marginTop: 4 }}>{e.validacion?.porque}</div>}
              {!e.confiable && <div className="text-xs text-muted" style={{ marginTop: 4 }}>No alimenta ningún reporte. Consigue otro archivo del banco.</div>}
            </div>
          ))}
        </div>
      )}

      {tab === "conciliar" && (
        <div className="section-pad">
          <div className="text-xs text-muted mb-3" style={{ paddingLeft: 4 }}>
            Cada movimiento del banco contra lo que ya está capturado. <b>La app propone con
            el criterio a la vista y espera tu sí</b> — dos pagos del mismo importe también
            cuadran perfecto, así que no elige sola. Y un gasto se concilia una sola vez.
          </div>
          {movimientosTodos.length === 0 && (
            <div className="text-muted text-sm" style={{ textAlign: "center", padding: "32px 0" }}>
              Todavía no hay movimientos de banco confiables. Sube un estado de cuenta.
            </div>
          )}
          {porConciliar.length === 0 && movimientosTodos.length > 0 && (
            <div className="text-muted text-sm" style={{ textAlign: "center", padding: "32px 0" }}>
              Todos los movimientos ya tienen nombre.
            </div>
          )}
          {porConciliar.slice(0, 25).map((m, i) => {
            const esSalida = m.cargo > 0;
            const candidatos = esSalida ? candidatosBanco.sale : candidatosBanco.entra;
            const p = proponerConciliacion({ movimiento: m, candidatos, yaConciliados });
            return (
              <div key={i} className="card" style={{ padding: 12 }}>
                <div className="flex-b">
                  <div style={{ flex: 1 }}>
                    <div className="font-bold text-sm">{m.concepto || "Sin concepto"}</div>
                    <div className="text-xs text-muted">{fechaDicha(m.fecha)} · {m.banco}</div>
                  </div>
                  <span className="li-val" style={{ color: esSalida ? "var(--red)" : "var(--safe)" }}>
                    {esSalida ? `−${fmt(m.cargo)}` : `+${fmt(m.abono)}`}
                  </span>
                </div>

                {/* Los CRITERIOS en palabras, no un porcentaje: "92 %" no le
                    sirve a nadie; "importe exacto + el nombre en el concepto +
                    3 días de diferencia" sí, porque se juzga de un vistazo. */}
                <div className="text-xs" style={{ color: p.hay ? "var(--accent)" : "var(--muted)", margin: "6px 0" }}>
                  {p.porque}
                </div>

                {p.hay && !p.varias && (
                  <button className="btn btn-accent btn-sm" onClick={() => conciliar(m, p.propuesta.candidato)}>
                    Es «{p.propuesta.candidato.concepto || p.propuesta.candidato.proveedor}» — conciliar
                  </button>
                )}
                {p.hay && p.varias && (
                  <div className="gap-row" style={{ flexWrap: "wrap" }}>
                    {p.propuestas.map((pp, j) => (
                      <button key={j} className="btn btn-outline btn-sm" onClick={() => conciliar(m, pp.candidato)}>
                        {pp.candidato.concepto || pp.candidato.proveedor} ({fechaDicha(pp.candidato.fecha)})
                      </button>
                    ))}
                  </div>
                )}
                <button className="btn-ghost text-xs mt-2" onClick={() => explicarSinComprobante(m)}>
                  No hay nada capturado: explicarlo con palabras
                </button>
              </div>
            );
          })}<YMas n={porConciliar.length} de={25} />
          {porConciliar.length > 25 && <div className="text-xs text-muted mt-2">…y {porConciliar.length - 25} más.</div>}
        </div>
      )}

      {tab === "peso" && (
        <div className="section-pad">
          <div className="card">
            <div className="card-title">¿A dónde se fue cada peso?</div>
            <div className="text-xs text-muted mb-3">
              La pregunta no es cuáles movimientos tienen factura — ésa es la pregunta chica.
              Es que <b>ninguno se quede sin nombre</b>.
            </div>
            {movimientosTodos.length === 0
              ? <div className="text-sm text-muted">Todavía no hay movimientos de banco confiables que revisar.</div>
              : (
                <>
                  {["explicado", "explicado sin comprobante", "SIN EXPLICACIÓN"].map(k => (
                    <div key={k} className="flex-b text-sm" style={{ marginBottom: 3 }}>
                      <span style={{ color: k === "SIN EXPLICACIÓN" ? "var(--red)" : k === "explicado" ? "var(--safe)" : "var(--gold)" }}>{k}</span>
                      <span className="font-bold">{fmt(destino.porEstado[k])}</span>
                    </div>
                  ))}
                  <div className="text-xs text-muted mt-3">{destino.dice}</div>
                </>
              )}
          </div>
          {destino.sinExplicar.slice(0, 15).map((m, i) => (
            <div key={i} className="list-item">
              <div className="li-body">
                <div className="li-title">{m.concepto || "Sin concepto"}</div>
                <div className="li-sub">{fechaDicha(m.fecha)} · {m.banco}</div>
              </div>
              <div className="li-right"><div className="li-val" style={{ color: "var(--red)" }}>{fmt(m.monto)}</div></div>
            </div>
          ))}<YMas n={destino.sinExplicar.length} de={15} />
        </div>
      )}
    </div>
  );
}

// Abre lo que sea —Excel, CSV, PDF o foto— y lo deja con la misma forma:
// { encabezados, filas }. De ahí en adelante todos los caminos son el mismo,
// incluida la validación aritmética.
//
// El orden es de gratis a caro, igual que con los papeles:
//   Excel/CSV → exacto, sin señal, sin costo
//   PDF con texto → exacto, sin señal, sin costo (sólo baja el lector 1 vez)
//   PDF escaneado o foto → IA, y aun así tiene que cuadrar para entrar
async function abrirComoHoja(f, setPrevia) {
  const nombre = String(f.name || "").toLowerCase();

  if (/\.pdf$/.test(nombre)) {
    const r = await leerPdf(f);
    if (!r.ok) { setPrevia({ error: true, porque: r.dice }); return null; }
    // Lo que decide NO es cuántos renglones trae, sino si se encuentran las
    // columnas. Un estado de un mes flojo trae cinco movimientos y sigue
    // siendo perfectamente legible. Medir la cosa vale más que medir un
    // parecido de la cosa.
    if (r.renglones.length > 0) {
      // Con las FILAS (que traen la posición X de cada celda), no con el
      // texto: la geometría del PDF ES la información de columnas.
      const h = comoHoja(r.filas && r.filas.length ? r.filas : r.renglones);
      if (detectarColumnas(h.encabezados).sirve) {
        h.porque = ["El PDF trae su texto adentro: se lee exacto, sin IA y sin señal.", h.porque, r.recortado].filter(Boolean).join(" ");
        return h;
      }
    }
    // Es un escaneo: una foto metida en un PDF. Se dice qué es.
    setPrevia({
      error: true,
      porque: `${r.dice} Vuelve a subirlo como foto (con el botón de elegir archivo, eligiendo la imagen), o consigue el Excel o CSV del portal del banco — ése se lee exacto.`,
    });
    return null;
  }

  if (/^image\//.test(f.type || "") || /\.(jpe?g|png|heic|webp)$/.test(nombre)) {
    const fr = new FileReader();
    const dataUrl = await new Promise((ok) => { fr.onload = () => ok(fr.result); fr.readAsDataURL(f); });
    const base64 = String(dataUrl).split(",")[1] || "";
    const ia = await leerConIA({ imagenBase64: base64, tipoMedio: f.type || "image/jpeg", tipo: "estado_cuenta" });
    if (!ia.ok) { setPrevia({ error: true, porque: ia.dice }); return null; }
    const h = comoHoja(String(ia.transcripcion || "").split("\n"));
    h.porque = "Se leyó la foto con IA. Aunque venga de una foto, el estado tiene que cuadrar al centavo para entrar: si se leyó mal un dígito, la cadena de saldos se rompe y se ve.";
    return h;
  }

  return await leerHojaCruda(f);
}

// Número o null. No se usa aNumero de lectura.js aquí para no arrastrar el
// módulo entero a esta pantalla.
const aNumeroSeguro = (v) => {
  if (v === "" || v === null || v === undefined) return null;
  const n = Number(v);
  return isFinite(n) ? n : null;
};

export default EstadoDeCuenta;

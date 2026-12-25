// La pantalla «ArranqueLimpio» y lo que sólo ella usa. Salió de App.jsx TAL CUAL (etapa 3 de docs/PARTIR-APP.md): se baja hasta
// que se abre (src/perezosa.jsx). Lo que comparte con otras pantallas lo trae de ../piezas.jsx.
import { porQue } from "../porQue.js";
import { useState, useEffect, useCallback } from "react";
import { OPERACIONES, SOLO_OTORGADOS, FUERA_DEL_ADMINISTRADOR } from "../eventos.js";
import { preguntar, pedirTexto } from "../avisar.js";
import { contar as registrarConteo, instanteDe } from "../movimientos.js";
import { supabase, supabaseListo } from "../supabase";
import { revisarAlta, pinesOcupados } from "../acceso.js";
import { permisosDeTodos, cambiarPermiso } from "../dataApi";
import { Ic } from "../icons.jsx";
import { fmt, fechaDicha, enPlural } from "../calculos";
import { enUso } from "../facilidad.js";
import { revisarConteoInicial, revisarSaldoInicial, queFalta, proponerPines } from "../arranque.js";
import { today, quienDe, LoQueFaltaDeLasParcelas } from "../piezas.jsx";

// QUÉ FALTA PARA ARRANCAR, CON NOMBRE, Y LLENARLO DE UNA SENTADA. No decide nada: enseña lo que cada parcela y cada
// persona no tiene y deja escribirlo ahí mismo. El PIN se PROPONE (no se guarda solo) y la hoja para imprimir trae
// sólo los que se acaban de poner aquí, para recortar y entregar en mano.
function QueFaltaParaArrancar({ data, upd }) {
  const f = queFalta({ parcelas: data.parcelas, siembras: data.siembras, trabajadores: data.trabajadores, encargados: data.encargados });
  const [per, setPer] = useState({});       // { personaId: { pin, fechaIngreso } }
  const [dice, setDice] = useState(null);
  const [puestos, setPuestos] = useState([]);   // [{ nombre, pin }] de esta sentada, para la hoja
  const sinPin = f.personas.filter(x => x.falta.includes("PIN"));
  const proponer = () => {
    const ocupados = pinesOcupados(data).concat(Object.values(per).map(x => x.pin));
    const libres = sinPin.filter(x => !String(per[x.id]?.pin || "").trim()).map(x => x.id);
    const nuevos = proponerPines(libres, ocupados);
    setPer(a => { const b = { ...a }; for (const [id, pin] of Object.entries(nuevos)) b[id] = { ...b[id], pin }; return b; });
    setDice({ ok: true, txt: `Se propuso PIN a ${Object.keys(nuevos).length}. Revísalos (los puedes cambiar) y toca «Guardar lo de las personas».` });
  };
  const guardarPersonas = () => {
    const hoy = today(); const cambios = []; const vistos = new Map();
    for (const x of f.personas) {
      const c = per[x.id]; if (!c) continue;
      const pin = String(c.pin || "").trim(), fecha = String(c.fechaIngreso || "");
      if (!pin && !fecha) continue;
      const persona = (data[x.sec] || []).find(q => q.id === x.id); if (!persona) continue;
      if (fecha && fecha > hoy) { setDice({ ok: false, txt: `${x.nombre}: la fecha de ingreso no puede ser después de hoy.` }); return; }
      if (pin) {
        const r = revisarAlta({ nombre: persona.nombre, pin }, data, { propioId: persona.id, pideSueldo: false });
        if (!r.ok && r.falta === "pin") { setDice({ ok: false, txt: `${x.nombre}: ${r.dice}` }); return; }
        if (vistos.has(pin)) { setDice({ ok: false, txt: `${x.nombre} y ${vistos.get(pin)} tienen el mismo PIN en esta lista. Cámbiale a uno.` }); return; }
        vistos.set(pin, x.nombre);
      }
      cambios.push({ x, persona, pin, fecha });
    }
    if (!cambios.length) { setDice({ ok: false, txt: "No escribiste nada de ninguna persona." }); return; }
    for (const { x, persona, pin, fecha } of cambios) upd(x.sec, { ...persona, ...(pin ? { pin } : {}), ...(fecha ? { fechaIngreso: fecha } : {}) });
    setPuestos(a => [...a, ...cambios.filter(c => c.pin).map(c => ({ nombre: c.persona.nombre, pin: c.pin }))]);
    setPer({}); setDice({ ok: true, txt: `Se guardó lo de ${cambios.length} persona${cambios.length === 1 ? "" : "s"}.` });
  };
  return (<>
    <div className="card ancha">
      <div className="card-title">Qué falta, con nombre</div>
      <div className="text-xs text-muted mb-3">Lo que cada parcela y cada persona todavía no tiene. Se puede llenar aquí mismo, de una sentada. Nada se inventa: lo que dejes en blanco se queda pendiente.</div>
      {f.total === 0 && <div className="text-sm" aria-label="Nada falta"><Ic e="✅" /> A las parcelas y a las personas dadas de alta no les falta nada de esto.</div>}
      {f.avisos.map((a, i) => <div key={i} className="text-sm" style={{ color: "var(--gold)", marginBottom: 6 }}><Ic e="⏳" /> {a}</div>)}
      {dice && !f.personas.length && <div className="text-sm" role="status" style={{ color: dice.ok ? "var(--safe)" : "var(--danger)", marginTop: 6 }}>{dice.txt}</div>}
    </div>
    {/* Lo de las parcelas (hectáreas y cultivo) es una pieza compartida: también la tiene el agrónomo en «Estado de parcelas». */}
    <LoQueFaltaDeLasParcelas data={data} upd={upd} />
    {f.personas.length > 0 && (
      <div className="card ancha captura">
        <div className="card-title">Personas ({f.personas.length})</div>
        <div className="text-xs text-muted mb-3">Sin PIN no entra a la app ni checa con PIN. Sin fecha de ingreso no se le pueden calcular aguinaldo ni vacaciones. El sueldo se pone en su ficha (Equipo).</div>
        {sinPin.length > 0 && <button className="btn btn-outline" style={{ width: "100%", marginBottom: 10 }} onClick={proponer}>Proponer PIN a los {sinPin.length} que no tienen</button>}
        {f.personas.map(x => (
          <div key={x.id} className="falta-fila">
            <div className="falta-nombre"><b>{x.nombre}</b><span className="text-xs text-muted"> · falta {x.falta.join(", ")}</span></div>
            <div className="inp-row">
              {x.falta.includes("PIN") && <input className="inp" inputMode="numeric" maxLength={8} placeholder="PIN (4 a 8 números)" aria-label={`PIN de ${x.nombre}`} value={per[x.id]?.pin ?? ""} onChange={e => setPer(a => ({ ...a, [x.id]: { ...a[x.id], pin: e.target.value.replace(/\D/g, "") } }))} />}
              {x.falta.includes("fecha de ingreso") && <input className="inp" type="date" max={today()} aria-label={`Fecha de ingreso de ${x.nombre}`} value={per[x.id]?.fechaIngreso ?? ""} onChange={e => setPer(a => ({ ...a, [x.id]: { ...a[x.id], fechaIngreso: e.target.value } }))} />}
            </div>
          </div>
        ))}
        {/* Lo que pasó con lo de las personas se dice aquí, junto a su botón (lo de las parcelas lo dice su propia tarjeta). */}
        {dice && <div className="text-sm" role="status" style={{ color: dice.ok ? "var(--safe)" : "var(--danger)", marginTop: 8 }}>{dice.txt}</div>}
        <button className="btn btn-accent" style={{ width: "100%", marginTop: 10 }} onClick={guardarPersonas}>Guardar lo de las personas</button>
      </div>
    )}
    {puestos.length > 0 && (
      <div className="card ancha">
        <div className="card-title">Hoja de PIN para entregar ({puestos.length})</div>
        <div className="text-xs text-muted mb-3">Sólo los que se acaban de poner aquí. Se imprime, se recorta y se entrega en mano a cada quien. Al salir de esta pantalla la hoja se borra (el PIN queda en la ficha de cada persona).</div>
        <button className="btn btn-outline" style={{ width: "100%", marginBottom: 10 }} onClick={() => window.print()}><Ic e="🖨️" /> Imprimir la hoja</button>
        <div className="printable pin-hoja">
          {puestos.map((x, i) => <div key={i} className="pin-tira"><span>{x.nombre}</span><b>{x.pin}</b><small>Tu PIN para entrar a AgroGestión. No lo compartas.</small></div>)}
        </div>
      </div>
    )}
  </>);
}


const PESTANAS_DE_ARRANQUE = ["estado", "falta", "cuentas", "conteo", "saldos", "inicio"];
function ArranqueLimpio({ data, add, upd, setInv, session, onClose, abrirEn = null }) {
  const [tab, setTab] = useState(PESTANAS_DE_ARRANQUE.includes(abrirEn) ? abrirEn : "estado");
  const [op, setOp] = useState(null);            // el renglón de "operacion" en la base
  const [opFalla, setOpFalla] = useState("");
  const [invitaciones, setInvitaciones] = useState([]);
  const [perfiles, setPerfiles] = useState([]);
  const [permisosOp, setPermisosOp] = useState([]);   // permisos de operación de todas las cuentas (hoja 37)
  const [msg, setMsg] = useState(null);
  const quien = { rol: session.role, id: session.id, nombre: session.nombre };
  const esSuper = !!session.superadmin;

  const refrescar = useCallback(async () => {
    if (!supabaseListo) { setOpFalla("Este teléfono no está conectado a la nube."); return; }
    try {
      const { data: o, error } = await supabase.from("operacion").select("espacio, inicio_operaciones, declarado_el, nota").maybeSingle();
      if (error) { setOpFalla(`No se pudo leer el estado de la operación (${porQue(error)}).`); return; }
      // Lo declarado aquí mismo no se pisa con una lectura anterior a declararlo.
      setOp(prev => ({ ...(o || {}), inicio_operaciones: (o && o.inicio_operaciones) || (prev && prev.inicio_operaciones) || null })); setOpFalla("");
      if (esSuper) {
        const [i, p] = await Promise.all([
          supabase.from("invitaciones").select("correo, nombre, rol, usada_el, cancelada, creada").order("creada", { ascending: false }),
          supabase.from("perfiles").select("id, nombre, rol"),
        ]);
        setInvitaciones(i.data || []); setPerfiles(p.data || []);
        const po = await permisosDeTodos(); if (po.ok) setPermisosOp(po.permisos);
      }
    } catch (e) { setOpFalla(`No se pudo leer el estado de la operación (${porQue(e, "sin señal")}).`); }
  }, [esSuper]);
  useEffect(() => { refrescar(); }, [refrescar]);

  /* ── Cuentas ── */
  const [inv, setInv_] = useState({ correo: "", nombre: "", rol: "encargado" });
  const invitar = async () => {
    const correo = inv.correo.trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(correo) || !inv.nombre.trim()) { setMsg({ tipo: "err", txt: "Falta el nombre o el correo no es válido." }); return; }
    if (inv.rol === "superadmin" && !(await preguntar(`Vas a invitar a ${inv.nombre} como SUPERADMINISTRADOR: podrá todo lo que puedes tú. ¿Seguro?`))) return;
    const { error } = await supabase.from("invitaciones").insert({ correo, nombre: inv.nombre.trim(), rol: inv.rol, invitado_por: session.id });
    if (error) { setMsg({ tipo: "err", txt: /duplicate/i.test(error.message) ? "Ese correo ya tiene una invitación." : `No se pudo invitar: ${porQue(error)}` }); return; }
    setMsg({ tipo: "ok", txt: `Listo. Dile a ${inv.nombre} que abra la app, toque "Es mi primera vez" y cree su cuenta con ${correo}.` });
    setInvitaciones(l => [{ correo, nombre: inv.nombre.trim(), rol: inv.rol, usada_el: null, cancelada: false }, ...l]);
    setInv_({ correo: "", nombre: "", rol: "encargado" });
  };
  const cancelarInvitacion = async (correo) => {
    if (!(await preguntar(`¿Cancelar la invitación de ${correo}?`))) return;
    await supabase.from("invitaciones").update({ cancelada: true }).eq("correo", correo); refrescar();
  };

  /* ── Conteo inicial ── */
  const articulos = (data.inventario || []).slice().sort((a, b) => String(a.nombre).localeCompare(String(b.nombre)));
  const conteosIniciales = (data.entradas_inv || []).filter(m => m.conteoInicial);
  const yaContados = new Set(conteosIniciales.map(m => m.insumoId));
  const [conteo, setConteo] = useState({ fecha: today(), ubicacion: "", responsable: session.nombre || "" });
  const [contados, setContados] = useState({});
  const guardarConteo = async () => {
    const renglones = articulos.filter(a => contados[a.id] !== undefined && contados[a.id] !== "").map(a => ({ insumoId: a.id, contado: contados[a.id] }));
    const rev = revisarConteoInicial({ ...conteo, renglones });
    if (!rev.ok) { setMsg({ tipo: "err", txt: rev.dice }); return; }
    if (!(await preguntar(enPlural(`Se va a registrar el conteo físico de ${renglones.length} artículo(s) en "${conteo.ubicacion}", contado por ${conteo.responsable} el ${fechaDicha(conteo.fecha)}.\n\nLa existencia de cada uno quedará en lo contado. ¿Lo registro?`)))) return;
    for (const r of renglones) {
      const a = articulos.find(x => x.id === r.insumoId);
      const contado = Number(r.contado), antes = Number(a.existencia) || 0, delta = Math.round((contado - antes) * 1000) / 1000;
      // El conteo inicial es un movimiento: "ese día había TANTO". No sobrescribe un número.
      const ahoraC = new Date().toISOString();
      const ev = registrarConteo({ articulo: a, contado, existencia: antes, causa: "inicial", nota: `Conteo físico inicial en ${conteo.ubicacion.trim()}`, responsable: conteo.responsable, quien: quienDe(session), cuando: instanteDe(conteo.fecha, today(), ahoraC), fecha: conteo.fecha });
      if (ev.ok) add("eventos", { ...ev.evento, capturado: ahoraC });
      add("entradas_inv", {
        esConteo: true, conteoInicial: true, esAjuste: delta !== 0, insumoId: a.id, nombre: a.nombre,
        contado, segunSistema: antes, cantidad: delta, causa: "inventario inicial",
        fecha: conteo.fecha, ubicacion: conteo.ubicacion.trim(), contadoPor: conteo.responsable.trim(), registradoPor: quien,
      });
    }
    setContados({}); setMsg({ tipo: "ok", txt: enPlural(`Conteo registrado: ${renglones.length} artículo(s).`) });
  };

  /* ── Saldos iniciales ── */
  const bolsas = data.bolsas || [];
  const [saldo, setSaldo] = useState({ bolsaId: "", fechaCorte: today(), monto: "", responsable: session.nombre || "", evidencia: null, evidenciaNombre: "" });
  const tomarEvidencia = (e) => {
    const f = e.target.files?.[0]; if (!f) return;
    const fr = new FileReader();
    fr.onload = () => setSaldo(s => ({ ...s, evidencia: fr.result, evidenciaNombre: f.name }));
    fr.readAsDataURL(f);
  };
  const guardarSaldo = async () => {
    const rev = revisarSaldoInicial(saldo);
    if (!rev.ok) { setMsg({ tipo: "err", txt: rev.dice }); return; }
    const b = bolsas.find(x => x.id === saldo.bolsaId);
    if (b.saldoInicial && !(await preguntar(`${b.nombre} ya tiene un saldo inicial (${fmt(b.saldoInicial.monto)} al ${fechaDicha(b.saldoInicial.fechaCorte)}). ¿Lo reemplazo? El anterior queda en la bitácora.`))) return;
    if (rev.sinEvidencia && !(await preguntar(`${rev.dice}\n\n¿Lo guardo así?`))) return;
    upd("bolsas", { ...b, saldoInicial: {
      monto: rev.centavos / 100, fechaCorte: saldo.fechaCorte, responsable: saldo.responsable.trim(),
      evidencia: saldo.evidencia || null, evidenciaNombre: saldo.evidenciaNombre || "", sinEvidencia: rev.sinEvidencia,
      capturadoPor: quien, capturadoEl: new Date().toISOString(),
    } });
    add("auditoria", { fecha: today(), accion: "saldo inicial", tabla: "bolsas", registroId: b.id, quien: session.nombre, rol: session.role, cuando: new Date().toISOString(),
      detalle: `${b.nombre}: ${fmt(rev.centavos / 100)} al ${fechaDicha(saldo.fechaCorte)}${rev.sinEvidencia ? " (sin evidencia)" : ""}`, anterior: b.saldoInicial ? { monto: b.saldoInicial.monto, fechaCorte: b.saldoInicial.fechaCorte } : null });
    setSaldo(s => ({ ...s, bolsaId: "", monto: "", evidencia: null, evidenciaNombre: "" }));
    setMsg({ tipo: "ok", txt: `Saldo inicial de ${b.nombre} guardado.` });
  };

  /* ── Inicio de operaciones ── */
  const [inicio, setInicio] = useState({ fecha: today(), nota: "" });
  const faltantes = [
    articulos.length === 0 ? "No hay artículos en el almacén." : articulos.filter(a => !yaContados.has(a.id)).length > 0 ? enPlural(`${articulos.filter(a => !yaContados.has(a.id)).length} artículo(s) del almacén sin conteo inicial.`) : null,
    bolsas.length === 0 ? "No hay cuentas ni cajas dadas de alta." : bolsas.filter(b => !b.saldoInicial).length > 0 ? enPlural(`${bolsas.filter(b => !b.saldoInicial).length} cuenta(s) o caja(s) sin saldo inicial.`) : null,
    bolsas.some(b => b.saldoInicial?.sinEvidencia) ? enPlural(`${bolsas.filter(b => b.saldoInicial?.sinEvidencia).length} saldo(s) sin evidencia.`) : null,
    (data.trabajadores || []).length === 0 ? "No hay trabajadores dados de alta." : null,
    (data.parcelas || []).length === 0 ? "No hay parcelas dadas de alta." : null,
  ].filter(Boolean);
  const declarar = async () => {
    if (!inicio.fecha) { setMsg({ tipo: "err", txt: "Falta la fecha." }); return; }
    const aviso = faltantes.length ? `Todavía falta:\n· ${faltantes.join("\n· ")}\n\nPuedes declarar el inicio así; lo que falte se captura después y quedará con su propia fecha.\n\n` : "";
    if (!(await preguntar(`${aviso}Vas a declarar el ${fechaDicha(inicio.fecha)} como fecha oficial de inicio de operaciones.\n\nSe declara UNA sola vez y ya no se puede cambiar. ¿Continuar?`))) return;
    if ((await pedirTexto("Para confirmar, escribe la palabra:\n\nINICIO")) !== "INICIO") { setMsg({ tipo: "err", txt: "No se declaró (no se escribió INICIO)." }); return; }
    const { error } = await supabase.rpc("declarar_inicio", { p_fecha: inicio.fecha, p_nota: inicio.nota.trim() || null });
    if (error) { setMsg({ tipo: "err", txt: `No se pudo declarar: ${porQue(error)}` }); return; }
    // Se refleja de una vez en pantalla; la relectura sólo lo confirma.
    setOp(o => ({ ...(o || {}), inicio_operaciones: inicio.fecha, nota: inicio.nota.trim() || null }));
    setMsg({ tipo: "ok", txt: `Inicio de operaciones declarado: ${fechaDicha(inicio.fecha)}.` }); refrescar();
  };

  const ROLES_INVITAR = [["encargado", "Encargado"], ["finanzas", "Finanzas"], ["agronomo", "Agrónomo"], ["bodega", "Bodega (punto de venta)"], ["dueno", "Dirección"], ["admin", "Administración del rancho"], ["superadmin", "Superadministrador"]];
  const NOMBRE_DE_PERFIL = Object.fromEntries(ROLES_INVITAR);
  // Cambiar el perfil de una cuenta que ya existe (hoja 66: p. ej. pasar a administración del rancho). Sólo otra cuenta,
  // con su porqué, y queda en la bitácora. La base sólo deja hacerlo a un superadministrador y nunca deja al rancho sin uno.
  const [perfilNuevo, setPerfilNuevo] = useState({});
  const cambiarPerfil = async (p) => {
    const rol = perfilNuevo[p.id];
    if (!rol || rol === p.rol) return;
    if (!(await preguntar(`¿Cambiar a ${p.nombre} de ${NOMBRE_DE_PERFIL[p.rol] || p.rol} a ${NOMBRE_DE_PERFIL[rol] || rol}? Cambia lo que puede hacer en la app y en la base.`))) return;
    const motivo = await pedirTexto("¿Por qué se cambia? (queda en la bitácora)", "");
    if (motivo == null) return;
    if (motivo.trim().length < 5) { setMsg({ tipo: "err", txt: "Escribe por qué se cambia el perfil (al menos unas palabras)." }); return; }
    const { data: hecho, error } = await supabase.from("perfiles").update({ rol }).eq("id", p.id).select("id");
    if (error || !hecho || hecho.length !== 1) { setMsg({ tipo: "err", txt: `No se pudo cambiar el perfil${error ? ` (${porQue(error)})` : ""}.` }); return; }
    add("auditoria", { fecha: today(), tabla: "perfiles", registroId: p.id, accion: "cambio_perfil", quien: session.nombre || session.id, rol: session.role, cuando: new Date().toISOString(), antes: { nombre: p.nombre, rol: p.rol }, despues: { rol }, motivo: motivo.trim() });
    setMsg({ tipo: "ok", txt: `${p.nombre} ahora es ${NOMBRE_DE_PERFIL[rol] || rol}. En su teléfono cambia al volver a abrir la app.` });
    setPerfilNuevo(v => ({ ...v, [p.id]: undefined })); refrescar();
  };
  const paso = (hecho, texto, sub) => (
    <div className="list-item" style={{ cursor: "default" }}>
      <div className="li-icon"><Ic e={hecho ? "✅" : "⏳"} /></div>
      <div className="li-body"><div className="li-title">{texto}</div>{sub && <div className="li-sub">{sub}</div>}</div>
    </div>
  );

  return (
    <div>
      <div className="top-bar">
        <button className="btn-ghost" onClick={onClose}>‹</button>
        <h2>Arranque de la operación</h2>
      </div>
      <div className="section-pad">
        <div className="tabs-pill" style={{ padding: "0 0 12px" }}>
          {[["estado", "Estado"], ["falta", "Qué falta"], ["cuentas", "Cuentas"], ["conteo", "Conteo"], ["saldos", "Saldos"], ["inicio", "Inicio"]].map(([k, l]) => (
            <button key={k} className={`tab-pill${tab === k ? " active" : ""}`} onClick={() => { setTab(k); setMsg(null); }}>{l}</button>
          ))}
        </div>
        {msg && (
          <div className={`alert alert-${msg.tipo === "ok" ? "green" : "red"}`}>
            <span className="alert-icon"><Ic e={msg.tipo === "ok" ? "✅" : "⚠️"} /></span>
            <div className="alert-body"><div className="alert-desc">{msg.txt}</div></div>
          </div>
        )}

        {tab === "estado" && (
          <div className="card">
            <div className="card-title">Con qué se abre</div>
            <div className="text-xs text-muted mb-3">La operación empieza limpia: nada se copió de las pruebas anteriores. Lo que hay aquí es lo que ustedes capturen de hoy en adelante.</div>
            {opFalla && <div className="text-sm" style={{ color: "var(--gold)", marginBottom: 8 }}>{opFalla}</div>}
            {paso(!!op?.espacio, "Base conectada y sellada", op?.espacio ? `Espacio ${op.espacio}` : "No se sabe todavía")}
            {paso(perfiles.filter(p => p.rol === "superadmin").length >= 1 && perfiles.filter(p => ["superadmin", "admin"].includes(p.rol)).length >= 2, "Administración con cuenta propia", esSuper ? enPlural(`${perfiles.filter(p => p.rol === "superadmin").length} de superadministración · ${perfiles.filter(p => p.rol === "admin").length} de administración del rancho · ${perfiles.length} cuenta(s) en total`) : "Sólo lo ve un superadministrador")}
            {paso((data.trabajadores || []).length > 0 && (data.parcelas || []).length > 0, "Catálogos", enPlural(`${enUso(data.parcelas).length} parcela(s) · ${enUso(data.trabajadores).filter(t => !t._porBaja).length} trabajador(es) · ${articulos.length} artículo(s) de almacén`))}
            {paso(articulos.length > 0 && articulos.every(a => yaContados.has(a.id)), "Inventario inicial por conteo físico", articulos.length ? enPlural(`${articulos.filter(a => yaContados.has(a.id)).length} de ${articulos.length} artículo(s) contado(s)`) : "Primero hay que dar de alta los artículos")}
            {paso(bolsas.length > 0 && bolsas.every(b => b.saldoInicial), "Saldos iniciales", bolsas.length ? `${bolsas.filter(b => b.saldoInicial).length} de ${bolsas.length} cuentas o cajas` : "Primero hay que dar de alta las cuentas en Socios y bolsas")}
            {paso(!!op?.inicio_operaciones, "Fecha oficial de inicio", op?.inicio_operaciones ? `Desde el ${fechaDicha(op.inicio_operaciones)}${op.nota ? ` — ${op.nota}` : ""}` : "Sin declarar")}
          </div>
        )}

        {tab === "falta" && <QueFaltaParaArrancar data={data} upd={upd} />}
        {tab === "cuentas" && (!esSuper ? (
          <div className="card"><div className="text-sm text-muted">Sólo un superadministrador, entrando con su correo y contraseña, puede invitar cuentas.</div></div>
        ) : (
          <>
            <div className="card">
              <div className="card-title">Invitar a alguien</div>
              <div className="text-xs text-muted mb-3">La persona crea su propia cuenta y su propia contraseña con el correo que pongas aquí. Tú nunca ves su contraseña.</div>
              <input className="inp" placeholder="Nombre completo" value={inv.nombre} onChange={e => setInv_(v => ({ ...v, nombre: e.target.value }))} />
              <input className="inp mt-2" type="email" placeholder="Correo" value={inv.correo} onChange={e => setInv_(v => ({ ...v, correo: e.target.value }))} />
              <select className="inp mt-2" value={inv.rol} onChange={e => setInv_(v => ({ ...v, rol: e.target.value }))}>
                {ROLES_INVITAR.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
              </select>
              <button className="btn btn-accent mt-3" onClick={invitar}>Invitar</button>
            </div>
            <div className="card">
              <div className="card-title">Cuentas</div>
              <div className="text-xs text-muted mb-2">Cerrar la semana, determinar prestaciones, registrar pagos, decidir cómo se paga un día y cambiar reglas son permisos aparte: se dan cuenta por cuenta. Tener perfil de encargado no da ninguno, y un teléfono ligado a la cuenta de un encargado tampoco los hereda. La base los comprueba cada vez que recibe una de esas operaciones.</div>
              {perfiles.map(p => <div key={p.id} className="text-sm" style={{ padding: "6px 0", borderBottom: "1px solid var(--border)" }}><b>{p.nombre}</b> · {NOMBRE_DE_PERFIL[p.rol] || p.rol}
                {p.id !== session.id && <div style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 4 }}>
                  <select className="inp" aria-label={`Perfil de ${p.nombre}`} style={{ flex: 1 }} value={perfilNuevo[p.id] || p.rol} onChange={e => setPerfilNuevo(v => ({ ...v, [p.id]: e.target.value }))}>
                    {ROLES_INVITAR.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                  </select>
                  {perfilNuevo[p.id] && perfilNuevo[p.id] !== p.rol && <button className="btn btn-outline" style={{ width: "auto" }} onClick={() => cambiarPerfil(p)}>Cambiar perfil</button>}
                </div>}
                {p.rol === "superadmin" && <div className="text-xs text-muted">Puede todas las operaciones, menos las que se otorgan aparte:</div>}
                {p.rol === "admin" && <div className="text-xs text-muted">Ve y opera todo lo del rancho (pagos, préstamos, cierre de semana, prestaciones). No cambia reglas, no cierra el mes y no administra cuentas ni permisos. Lo de abajo se le puede otorgar:</div>}
                {Object.entries(OPERACIONES).filter(([op]) => p.rol === "superadmin" ? SOLO_OTORGADOS.includes(op) : p.rol === "admin" ? (SOLO_OTORGADOS.includes(op) || FUERA_DEL_ADMINISTRADOR.includes(op)) : true).map(([op, texto]) => { const tiene = permisosOp.find(x => x.usuario === p.id && x.operacion === op && !x.revocado); return (
                  <label key={op} className="text-xs" style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 4 }}>
                    <input type="checkbox" aria-label={`${p.nombre}: ${texto}`} checked={!!tiene} onChange={async e => { const r = await cambiarPermiso(p.id, op, e.target.checked); if (!r.ok) setMsg({ tipo: "err", txt: `No se pudo cambiar el permiso (${r.mensaje}).` }); refrescar(); }} />
                    <span>{texto}{tiene ? <span className="text-muted"> · desde el {fechaDicha(tiene.otorgado)}, lo dio {perfiles.find(x => x.id === tiene.otorgado_por)?.nombre || "un administrador"}</span> : null}</span>
                  </label>); })}
              </div>)}
              {invitaciones.filter(i => !i.usada_el && !i.cancelada).map(i => (
                <div key={i.correo} className="text-sm" style={{ padding: "6px 0", borderBottom: "1px solid var(--border)", display: "flex", justifyContent: "space-between", gap: 8 }}>
                  <span>{i.nombre} · {i.rol} · <span className="text-muted">{i.correo} — invitado, aún no entra</span></span>
                  <button className="btn-ghost text-xs" onClick={() => cancelarInvitacion(i.correo)}>Cancelar</button>
                </div>
              ))}
              {perfiles.length === 0 && invitaciones.length === 0 && <div className="text-sm text-muted">Todavía no hay cuentas.</div>}
            </div>
          </>
        ))}

        {tab === "conteo" && (
          <div className="card">
            <div className="card-title">Inventario inicial: conteo físico</div>
            <div className="text-xs text-muted mb-3">Las existencias no se copian de ningún lado: se cuentan. Escribe lo que hay en el estante; si no hay, escribe 0. Lo que dejes en blanco no se registra.</div>
            <div className="form-group"><label className="form-label">Fecha del conteo</label><input className="inp" type="date" value={conteo.fecha} onChange={e => setConteo(c => ({ ...c, fecha: e.target.value }))} /></div>
            <div className="form-group"><label className="form-label">Dónde se contó</label><input className="inp" placeholder="Ej: Bodega del rancho" value={conteo.ubicacion} onChange={e => setConteo(c => ({ ...c, ubicacion: e.target.value }))} /></div>
            <div className="form-group"><label className="form-label">Quién contó</label><input className="inp" value={conteo.responsable} onChange={e => setConteo(c => ({ ...c, responsable: e.target.value }))} /></div>
            {articulos.length === 0 && <div className="text-sm" style={{ color: "var(--gold)" }}>Todavía no hay artículos en el almacén. Dalos de alta primero (o carga el catálogo aprobado) y regresa a contarlos.</div>}
            {articulos.map(a => (
              <div key={a.id} style={{ display: "flex", alignItems: "center", gap: 8, padding: "6px 0", borderBottom: "1px solid var(--border)" }}>
                <div style={{ flex: 1 }}><div className="text-sm">{a.nombre}</div><div className="text-xs text-muted">{a.unidad || ""}{yaContados.has(a.id) ? " · ya tiene conteo inicial" : ""}</div></div>
                <input className="inp" style={{ width: 110 }} type="number" inputMode="decimal" min="0" placeholder="Contado" aria-label={`Contado de ${a.nombre}`}
                  value={contados[a.id] ?? ""} onChange={e => setContados(c => ({ ...c, [a.id]: e.target.value }))} />
              </div>
            ))}
            {articulos.length > 0 && <button className="btn btn-accent mt-3" onClick={guardarConteo}>Registrar conteo</button>}
          </div>
        )}

        {tab === "saldos" && (
          <>
            <div className="card">
              <div className="card-title">Saldo inicial de una cuenta o caja</div>
              <div className="text-xs text-muted mb-3">Con fecha de corte, responsable y evidencia (el estado de cuenta o el arqueo). No se inventa: si no se sabe, no se captura.</div>
              {bolsas.length === 0 ? <div className="text-sm" style={{ color: "var(--gold)" }}>Primero da de alta las cuentas, tarjetas y cajas en "Socios y bolsas".</div> : (
                <>
                  <select className="inp" value={saldo.bolsaId} onChange={e => setSaldo(s => ({ ...s, bolsaId: e.target.value }))} aria-label="Cuenta o caja">
                    <option value="">¿De qué cuenta o caja?</option>
                    {bolsas.map(b => <option key={b.id} value={b.id}>{b.nombre}{b.saldoInicial ? " (ya tiene)" : ""}</option>)}
                  </select>
                  <div className="form-group mt-2"><label className="form-label">Fecha de corte</label><input className="inp" type="date" value={saldo.fechaCorte} onChange={e => setSaldo(s => ({ ...s, fechaCorte: e.target.value }))} /></div>
                  <div className="form-group"><label className="form-label">Saldo a esa fecha</label><input className="inp" type="number" inputMode="decimal" placeholder="0.00" value={saldo.monto} onChange={e => setSaldo(s => ({ ...s, monto: e.target.value }))} aria-label="Saldo a la fecha de corte" /></div>
                  <div className="form-group"><label className="form-label">Quién lo captura</label><input className="inp" value={saldo.responsable} onChange={e => setSaldo(s => ({ ...s, responsable: e.target.value }))} /></div>
                  <div className="form-group"><label className="form-label">Evidencia (foto o PDF)</label>
                    <input type="file" accept="image/*,application/pdf" onChange={tomarEvidencia} aria-label="Evidencia del saldo" />
                    {saldo.evidenciaNombre && <div className="text-xs text-muted mt-2">Adjunto: {saldo.evidenciaNombre}</div>}
                  </div>
                  <button className="btn btn-accent" onClick={guardarSaldo}>Guardar saldo inicial</button>
                </>
              )}
            </div>
            {bolsas.filter(b => b.saldoInicial).map(b => (
              <div key={b.id} className="card" style={{ padding: 12 }}>
                <div className="font-bold text-sm">{b.nombre}: {fmt(b.saldoInicial.monto)} al {fechaDicha(b.saldoInicial.fechaCorte)}</div>
                <div className="text-xs text-muted">Capturó {b.saldoInicial.responsable}{b.saldoInicial.sinEvidencia ? " · SIN evidencia" : " · con evidencia"}</div>
              </div>
            ))}
          </>
        )}

        {tab === "inicio" && (
          <div className="card">
            <div className="card-title">Fecha oficial de inicio de operaciones</div>
            {op?.inicio_operaciones ? (
              <div className="text-sm">Declarada: <b>{fechaDicha(op.inicio_operaciones)}</b>{op.nota ? ` — ${op.nota}` : ""}. Ya no se cambia.</div>
            ) : !esSuper ? (
              <div className="text-sm text-muted">Sólo un superadministrador, entrando con su correo y contraseña, puede declararla.</div>
            ) : (
              <>
                <div className="text-xs text-muted mb-3">Es la raya entre las pruebas y la operación real. Se declara una sola vez y queda anotado quién y cuándo.</div>
                {faltantes.length > 0 && <div className="text-sm mb-3" style={{ color: "var(--gold)" }}>Todavía falta: {faltantes.join(" ")}</div>}
                <div className="form-group"><label className="form-label">Fecha</label><input className="inp" type="date" value={inicio.fecha} onChange={e => setInicio(i => ({ ...i, fecha: e.target.value }))} /></div>
                <div className="form-group"><label className="form-label">Nota (opcional)</label><input className="inp" placeholder="Ej: arranque con conteo físico del 1 de diciembre" value={inicio.nota} onChange={e => setInicio(i => ({ ...i, nota: e.target.value }))} /></div>
                <button className="btn btn-accent" onClick={declarar}>Declarar inicio de operaciones</button>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default ArranqueLimpio;

// LA ENTRADA: con qué se entra y qué se ve antes de entrar (docs/reglas/acceso.md).
import { porQue } from "../porQue.js";
import { pedirTexto } from "../avisar.js";
import { unico } from "../calculos.js";
import { useState, useEffect, useRef } from "react";
import { NAVE, quienEsPorQR, quienEsPorPin, marcar } from "../checador.js";
import { ajusteVigente } from "../cuadrillas.js";
import { supabase, supabaseListo, DIRECCION_AL_ABRIR } from "../supabase";
import {
  verificarPinDireccion, sesionDeCuenta, regresoDelCorreo, revisarContrasenaNueva, AVISO_DE_ENLACE, esCorreo, noHuboConexion,
  SIN_INTERNET_EN_LA_PUERTA, caminoDeEntrada, quienEntraConPin, entrarConCredencial, puertaDeAsistencia
} from "../acceso.js";
import { leerColeccion } from "../dataApi";
import { dondeEstoy, marcaDesdeSuTelefono, reglasDeGps } from "../gps.js";
import { fechaLocal } from "../calculos";
import { LOGO_AGROSELECTOS, today, hashPin, quienesChecan, horaCorta, tocaAlChecar, LectorQR, TocaHoy, InstalarLaApp } from "../piezas.jsx";
import { ThemeBtn, Ic } from "../icons.jsx";

// UNA SOLA ENTRADA. Nadie escoge su perfil: se escribe el PIN o el correo, o se enseña la credencial, y la app sabe
// quién es. Registrar asistencia va aparte y no abre sesión. Las reglas están en acceso.js.
export function LoginScreen({ data, add, upd, onLogin, vinculo = null, eventosListos = true, cerradaSola = false }) {
  const [externo, setExterno] = useState(false);       // «soy externo y no tengo PIN»: entra con su nombre
  const [cred, setCred] = useState(null);              // null · { leyendo:true } · { texto, persona } — la credencial ya leída, falta el PIN
  const [checando, setChecando] = useState(false);     // la puerta de asistencia: checar sin abrir sesión
  const [marca, setMarca] = useState(null);            // { tono, titulo, linea } — lo último que se checó aquí
  const [pinChk, setPinChk] = useState("");
  const puerta = puertaDeAsistencia(vinculo);
  const eventosRef = useRef(data.eventos || []); eventosRef.current = data.eventos || [];
  const limpiaMarca = useRef(null);
  useEffect(() => () => clearTimeout(limpiaMarca.current), []);
  const [busq, setBusq] = useState("");
  const [pwd, setPwd] = useState("");
  const [error, setError] = useState("");
  const [cargando, setCargando] = useState(false);
  // Crear cuenta sin pasar por ningún panel: la persona se registra con su
  // correo y la base le da el perfil que le toca (por invitación, o con el
  // código de arranque si es uno de los dos primeros administradores).
  const [crear, setCrear] = useState(false);
  const [nuevo, setNuevo] = useState({ nombre: "", correo: "", pwd: "", pwd2: "" });
  const [codigo, setCodigo] = useState("");
  const [pideCodigo, setPideCodigo] = useState(false);
  const [aviso, setAviso] = useState("");
  // ¿La persona viene de tocar el enlace del correo de confirmación? Se le
  // dice qué pasó y se limpia la dirección. La sesión que ese enlace abre se
  // cierra: aquí se entra con correo y contraseña, para que el perfil se
  // reclame por el camino de siempre.
  const [reenviarA, setReenviarA] = useState("");
  useEffect(() => {
    const r = regresoDelCorreo(DIRECCION_AL_ABRIR);
    if (!r.viene) return;
    if (r.recuperar) {   // la sesión del enlace se conserva sólo para cambiar la contraseña; no abre ninguna pantalla
      setOlvide("nueva");
      try { window.history.replaceState(null, "", window.location.pathname); } catch { /* ignorar */ }
      return;
    }
    if (r.ok) setAviso(r.dice); else { setError(r.dice); setReenviarA(" "); }
    try { window.history.replaceState(null, "", window.location.pathname); } catch { /* ignorar */ }
    if (supabaseListo) setTimeout(() => { supabase.auth.signOut({ scope: "local" }).catch(() => {}); }, 1500);
  }, []);
  // Olvidé mi contraseña: "pedir" = escribir el correo para que llegue el enlace; "nueva" = ya volvió del enlace.
  const [olvide, setOlvide] = useState(false);
  const [nuevaPwd, setNuevaPwd] = useState({ a: "", b: "" });
  const salirDeOlvide = async () => {
    if (olvide === "nueva" && supabaseListo) { try { await supabase.auth.signOut({ scope: "local" }); } catch { /* ignorar */ } }
    setOlvide(false); setNuevaPwd({ a: "", b: "" }); setError("");
  };
  const pedirEnlace = async () => {
    setError(""); setAviso("");
    if (!supabaseListo) { setError("La conexión con la nube no está configurada"); return; }
    const correo = busq.trim().toLowerCase();
    if (!esCorreo(correo)) { setError("Escribe el correo de tu cuenta"); return; }
    setCargando(true);
    try {
      const { error: e } = await supabase.auth.resetPasswordForEmail(correo, { redirectTo: window.location.origin });
      if (e && /rate|seconds|limit/i.test(e.message)) setError("Se acaba de mandar uno, o ya se mandaron varios en esta hora. Espera unos minutos y vuelve a intentar.");
      else if (e && /fetch|network/i.test(e.message)) setError("No se pudo conectar. Intenta de nuevo.");
      else { setOlvide(false); setPwd(""); setAviso(AVISO_DE_ENLACE); }
    } catch { setError("No se pudo conectar. Intenta de nuevo."); }
    finally { setCargando(false); }
  };
  const guardarNueva = async () => {
    setError(""); setAviso("");
    const rev = revisarContrasenaNueva(nuevaPwd.a, nuevaPwd.b);
    if (!rev.ok) { setError(rev.dice); return; }
    setCargando(true);
    try {
      const { data: { session: ses } } = await supabase.auth.getSession();
      if (!ses) { setOlvide("pedir"); setError("Ese enlace ya se usó o caducó. Pide otro."); return; }
      const { error: e } = await supabase.auth.updateUser({ password: nuevaPwd.a });
      if (e) { setError(/different|same/i.test(e.message) ? "Esa es la contraseña que ya tenías. Escribe una distinta." : /weak|least|short/i.test(e.message) ? "Esa contraseña es muy fácil de adivinar. Escribe otra." : `No se pudo cambiar: ${porQue(e)}`); return; }
      const correo = ses.user?.email || "";
      // Se cierra la sesión en TODOS los aparatos de esa cuenta: quien tuviera la contraseña vieja ya no entra.
      try { await supabase.auth.signOut({ scope: "global" }); } catch { /* ignorar */ }
      setOlvide(false); setNuevaPwd({ a: "", b: "" }); setBusq(correo); setPwd("");
      setAviso("Contraseña cambiada. Se cerró la sesión de esta cuenta en todos los aparatos: entra con tu correo y la contraseña nueva.");
    } catch { setError("No se pudo conectar. Intenta de nuevo."); }
    finally { setCargando(false); }
  };
  const reenviar = async () => {
    const correo = (busq.includes("@") ? busq : nuevo.correo).trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(correo)) { setError("Escribe tu correo arriba y vuelve a tocar \"Mandar otra vez\"."); return; }
    setCargando(true);
    try {
      const { error: e } = await supabase.auth.resend({ type: "signup", email: correo, options: { emailRedirectTo: window.location.origin } });
      if (e) setError(/rate|seconds|limit/i.test(e.message) ? "Se acaba de mandar uno. Espera un minuto y vuelve a intentar." : `No se pudo mandar: ${porQue(e)}`);
      else { setError(""); setAviso(`Listo: se mandó otro correo de confirmación a ${correo}. Revisa también la carpeta de spam.`); }
    } catch { setError("No se pudo conectar. Intenta de nuevo."); }
    finally { setCargando(false); }
  };
  const crearCuenta = async () => {
    setError(""); setAviso("");
    if (!supabaseListo) { setError("La conexión con la nube no está configurada"); return; }
    const correo = nuevo.correo.trim().toLowerCase();
    if (!nuevo.nombre.trim()) { setError("Escribe tu nombre"); return; }
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(correo)) { setError("Ese correo no parece válido"); return; }
    if (nuevo.pwd.length < 10) { setError("La contraseña debe tener al menos 10 caracteres"); return; }
    if (nuevo.pwd !== nuevo.pwd2) { setError("Las dos contraseñas no coinciden"); return; }
    setCargando(true);
    try {
      const { data: r, error: e } = await supabase.auth.signUp({
        email: correo, password: nuevo.pwd,
        options: { data: { nombre: nuevo.nombre.trim() }, emailRedirectTo: window.location.origin },
      });
      if (e) { setError(/registered|already/i.test(e.message) ? "Ya existe una cuenta con ese correo. Entra con ella." : `No se pudo crear la cuenta: ${porQue(e)}`); return; }
      setCrear(false); setBusq(correo); setPwd(""); setNuevo({ nombre: "", correo: "", pwd: "", pwd2: "" });
      setAviso(r?.session
        ? "Cuenta creada. Escribe tu contraseña para entrar."
        : "Cuenta creada. Te llegó un correo: toca el enlace para confirmarlo y regresa aquí a entrar con tu correo y contraseña.");
      if (r?.session) { try { await supabase.auth.signOut({ scope: "local" }); } catch { /* ignorar */ } }
    } catch { setError("No se pudo conectar con la nube. Intenta de nuevo."); }
    finally { setCargando(false); }
  };
  // Los 5 roles que pueden tener cuenta real (correo + contraseña).
  // Los demás (trabajador, cuadrilla, externo) entran solo por PIN.
  const esCuenta = !externo && !cred && busq.includes("@");
  const camino = caminoDeEntrada(busq);
  // Checar sin abrir sesión: sólo en un aparato que un encargado dejó para su gente. La marca queda a nombre de esa cuenta.
  const checar = (quienEs) => {
    const decir = (a) => { setMarca(a); clearTimeout(limpiaMarca.current); limpiaMarca.current = setTimeout(() => setMarca(null), a.toca ? 12000 : 4500); };
    if (!quienEs.ok) { decir({ tono: "mal", titulo: "No se registró", linea: quienEs.dice }); return; }
    if (!eventosListos) { decir({ tono: "aviso", titulo: "Un momento", linea: "Todavía se están cargando las marcas de este aparato." }); return; }
    const ahora = new Date();
    if (puerta.soloDe) { checarConGps(quienEs.trabajador, ahora, decir); return; }
    const r = marcar({ eventos: eventosRef.current, trabajador: quienEs.trabajador, via: quienEs.via, ahora: ahora.toISOString(), fecha: fechaLocal(ahora), quien: puerta.quien, lugar: NAVE, ventanaMin: ajusteVigente(eventosRef.current, "ventana_repetida_min").valor });
    if (!r.ok) { decir({ tono: r.repetida ? "aviso" : "mal", titulo: quienEs.trabajador.nombre, linea: r.dice }); return; }
    const guardado = add("eventos", r.evento); eventosRef.current = [...eventosRef.current, guardado];
    decir({ tono: r.sentido, titulo: quienEs.trabajador.nombre, linea: `${r.sentido === "entrada" ? "ENTRADA" : "SALIDA"} · ${horaCorta(r.evento.cuando)}`, toca: r.sentido === "entrada" ? tocaAlChecar(data, quienEs.trabajador.id, fechaLocal(ahora)) : null });
  };
  // En el teléfono propio: la ubicación del teléfono dice en qué rancho está (src/gps.js). Sin ubicación o lejos de todo
  // rancho no se registra; con poca precisión queda por revisar; en otro rancho se dice a qué fue.
  const checarConGps = (trabajador, ahora, decir) => {
    if (trabajador.id !== puerta.soloDe.id) { decir({ tono: "mal", titulo: "No se registró", linea: `Este teléfono es de ${puerta.soloDe.nombre}: aquí sólo checa esa persona.` }); return; }
    if (!navigator.geolocation) { decir({ tono: "mal", titulo: trabajador.nombre, linea: "Este teléfono no da la ubicación. Checa en el aparato de tu encargado." }); return; }
    decir({ tono: "aviso", titulo: trabajador.nombre, linea: "Buscando dónde estás…" });
    navigator.geolocation.getCurrentPosition(async (pos) => {
      const posicion = { lat: pos.coords.latitude, lng: pos.coords.longitude, precision: pos.coords.accuracy };
      const t = (data.trabajadores || []).find(x => x.id === trabajador.id) || trabajador;
      const donde = dondeEstoy({ posicion, ranchos: data.ranchos, ranchoHabitualId: t.ranchoId || null, ...reglasDeGps(eventosRef.current) });
      let motivo = "";
      if (donde.pideMotivo) { motivo = (await pedirTexto(`${donde.dice}`)) || ""; if (!motivo.trim()) { decir({ tono: "mal", titulo: t.nombre, linea: "No se registró: en otro rancho hay que decir a qué viniste." }); return; } }
      const r = marcaDesdeSuTelefono({ eventos: eventosRef.current, trabajador: t, soloDe: puerta.soloDe, ahora: ahora.toISOString(), fecha: fechaLocal(ahora), quien: puerta.quien, posicion, donde, motivo, ventanaMin: ajusteVigente(eventosRef.current, "ventana_repetida_min").valor });
      if (!r.ok) { decir({ tono: r.repetida ? "aviso" : "mal", titulo: t.nombre, linea: r.dice }); return; }
      const guardado = add("eventos", r.evento); eventosRef.current = [...eventosRef.current, guardado];
      decir({ tono: r.sentido, titulo: t.nombre, linea: `${r.sentido === "entrada" ? "ENTRADA" : "SALIDA"} · ${horaCorta(r.evento.cuando)} · ${donde.porRevisar ? "por revisar (poca precisión)" : donde.dice}` });
    }, () => decir({ tono: "mal", titulo: trabajador.nombre, linea: "No se pudo saber dónde estás (¿la ubicación está apagada o sin permiso?). No se registró: checa en el aparato de tu encargado." }),
    { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 });
  };
  const alLeerCredencial = (texto) => {
    const r = entrarConCredencial(texto, "", data);
    if (r.falta === "pin") { setCred({ texto, persona: r.persona }); setBusq(""); setError(""); }
    else { setCred(null); setError(r.dice || "No se pudo leer la credencial."); }
  };

  const entrar = async () => {
    setError(""); setAviso("");
    // ---- Camino A: cuenta real con correo y contraseña ----
    if (esCuenta) {
      if (!supabaseListo) { setError("La conexión con la nube no está configurada"); return; }
      if (!pwd) { setError("Escribe tu contraseña"); return; }
      setCargando(true);
      try {
        const { data: auth, error: errAuth } = await supabase.auth.signInWithPassword({
          email: busq.trim(), password: pwd,
        });
        if (errAuth) {
          const sinConfirmar = /confirm/i.test(errAuth.message);
          // Sin internet no se pudo preguntar: no es que la contraseña esté mal (antes decía «incorrectos»).
          if (noHuboConexion(errAuth, navigator.onLine)) { setError(SIN_INTERNET_EN_LA_PUERTA); setCargando(false); return; }
          setError(sinConfirmar ? "Falta confirmar tu correo: abre el mensaje que te llegó y toca el enlace." : "Correo o contraseña incorrectos");
          if (sinConfirmar) setReenviarA(busq.trim());
          setCargando(false); return;
        }
        // Buscar el perfil para saber el rol real
        // (La segunda lectura pide una columna más a propósito: así es una
        // consulta distinta y ningún navegador contesta con la respuesta
        // guardada de "todavía no tienes perfil".)
        const leerPerfil = (cols = "id, nombre, rol") => supabase.from("perfiles").select(cols).eq("id", auth.user.id).maybeSingle();
        let { data: perfil, error: errP } = await leerPerfil();
        if (!errP && !perfil) {
          // Primera vez: la base da el perfil si este correo fue invitado, o si
          // trae el código de arranque. Nadie se da perfil por su cuenta.
          const { error: errR } = await supabase.rpc("reclamar_acceso", { p_codigo: codigo.trim() || null });
          if (errR) {
            setPideCodigo(true);
            setError(errR.message || "Tu cuenta todavía no está invitada.");
            await supabase.auth.signOut({ scope: "local" });
            setCargando(false); return;
          }
          ({ data: perfil, error: errP } = await leerPerfil("id, nombre, rol, creado_en"));
        }
        if (errP || !sesionDeCuenta(perfil)) {
          setError("Tu cuenta entró pero no tiene un perfil asignado. Avisa al administrador.");
          await supabase.auth.signOut({ scope: "local" });
          setCargando(false); return;
        }
        onLogin(sesionDeCuenta(perfil));
        setCargando(false);
        return;
      } catch (e) {
        setError(SIN_INTERNET_EN_LA_PUERTA);
        setCargando(false); return;
      }
    }
    // ---- Camino B: la credencial ya leída + su PIN ----
    if (cred?.texto) {
      const r = entrarConCredencial(cred.texto, busq, data);
      if (r.ok) { onLogin(r.sesion); return; }
      setError(r.dice || "Escribe tu PIN."); return;
    }
    // ---- Camino C: externo, con su nombre (no ve nada de nadie: sólo reporta lo suyo) ----
    if (externo) {
      if (busq.trim().length < 5 || !/\s/.test(busq.trim())) { setError("Escribe tu nombre completo"); return; }
      const nombre = busq.trim().toUpperCase();
      let ext = (data.externos || []).find(e => e.nombre.toUpperCase() === nombre);
      if (!ext) { const newId = `ext${unico()}`; add("externos", { id: newId, nombre, fecha_registro: today() }); ext = { id: newId, nombre }; }
      onLogin({ role: "externo", nombre: ext.nombre, id: ext.id, sueldo_dia: ext.sueldo_dia || null }); return;
    }
    // ---- Camino D: PIN. La app busca de quién es; nadie escoge su perfil. ----
    // (La "cuenta técnica compartida" se retiró: su contraseña habría quedado en el JavaScript público. Hallazgo C-2.)
    if (camino !== "pin") { setError(camino === "vacio" ? "Escribe tu PIN o tu correo." : camino === "pin_corto" ? "El PIN es de 4 a 8 números." : "Escribe tu PIN (sólo números) o tu correo. Si no tienes ninguno de los dos, toca «Soy externo» o pídele tu PIN a tu encargado."); return; }
    const deCampo = quienEntraConPin(busq, data);
    if (deCampo.ok) { onLogin(deCampo.sesion); return; }
    if (deCampo.motivo === "repetido") { setError(deCampo.dice); return; }
    // No es de nadie de campo: ¿es el PIN propio de dirección? Sólo existe si alguien lo configuró (no hay PIN de fábrica),
    // y se baja FRESCO de la nube antes de comparar: lo que controla la puerta se trae antes de la puerta.
    let cfgSec = (data.config_seguridad || [])[0] || {};
    if (supabaseListo) {
      setCargando(true);
      try { const frescas = await leerColeccion("config_seguridad"); if (frescas && frescas[0]) { cfgSec = frescas[0]; upd("config_seguridad", frescas[0]); } } catch { /* sin conexión: usar lo local */ }
      setCargando(false);
    }
    let sinModoSeguro = false;
    for (const [rol, nombre] of [["admin", "Administrador"], ["dueno", "Dirección"], ["finanzas", "Finanzas"]]) {
      const r = await verificarPinDireccion(cfgSec, rol, busq.trim(), hashPin);
      if (r.ok) { onLogin({ role: rol, nombre, id: rol }); return; }
      if (r.motivo === "sin_modo_seguro") sinModoSeguro = true;
    }
    setError(sinModoSeguro ? "Tu navegador no soporta el modo seguro. Usa Chrome o Safari actualizado." : "PIN incorrecto. Si eres de dirección y no has puesto un PIN propio, entra con tu correo y tu contraseña.");
  };
  return (
    <div className="login-bg">
      <ThemeBtn style={{ position: "absolute", top: 14, right: 16, zIndex: 5 }} />
      <div className="login-hero">
        <div className="login-logo">
          {LOGO_AGROSELECTOS
            ? <img src={LOGO_AGROSELECTOS} alt="Agroselectos P&A" className="login-logo-img" />
            : <div className="login-emoji"><Ic e="🌿" /></div>}
        </div>
        <div className="login-title">AGROGESTIÓN</div>
        <div className="login-brand">Agroselectos P&amp;A</div>
      </div>
      <div className="login-sheet">
        {cerradaSola && <div className="card login-cerrada-sola" role="status" style={{ padding: 10, marginBottom: 10, border: "1px solid var(--gold)" }}><div className="text-sm">La sesión se cerró sola por no usarse un rato. Lo que se había capturado está guardado. Entra otra vez con tu PIN.</div></div>}
        {checando && puerta.ok ? <>
          <h3>Registrar mi entrada o salida</h3>
          {puerta.soloDe
            ? <div className="text-xs text-muted" style={{ marginBottom: 8 }}>Este es el teléfono de <b>{puerta.soloDe.nombre}</b>: aquí sólo checa esa persona. Se anota tu hora y dónde estás (con la ubicación del teléfono). No abre la app.</div>
            : <><div className="text-xs text-muted" style={{ marginBottom: 8 }}>Sólo queda anotada tu hora. No abre la app ni enseña nada de nadie. Este aparato lo dejó {puerta.quien.nombre}.</div>
              <LectorQR onLeer={(texto) => checar(quienEsPorQR(texto, quienesChecan(data)))} pausado={false} /></>}
          <div className={`chk-aviso ${marca ? marca.tono : "espera"}`} role="status" aria-live="polite">
            {marca ? <><div className="chk-aviso-t">{marca.titulo}</div><div className="chk-aviso-l">{marca.linea}</div><TocaHoy toca={marca.toca} data={data} /></> : <><div className="chk-aviso-t">Acerca tu credencial</div><div className="chk-aviso-l">o escribe tu PIN</div></>}
          </div>
          <div className="chk-pin">
            <div className="chk-pin-caja" aria-label="PIN para checar">{pinChk ? "•".repeat(pinChk.length) : <span className="text-muted">PIN</span>}</div>
            <div className="chk-teclas">
              {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map(k => <button key={k} onClick={() => setPinChk(x => (x + k).slice(0, 8))}>{k}</button>)}
              <button className="sec" onClick={() => setPinChk(x => x.slice(0, -1))}>Borrar</button>
              <button onClick={() => setPinChk(x => (x + "0").slice(0, 8))}>0</button>
              <button className="ok" disabled={pinChk.length < 4} onClick={() => { checar(quienEsPorPin(pinChk, quienesChecan(data))); setPinChk(""); }}>Checar</button>
            </div>
          </div>
          <button className="btn btn-outline mt-2" style={{ width: "100%" }} onClick={() => { setChecando(false); setMarca(null); setPinChk(""); }}>Quiero entrar a la app</button>
        </> : olvide ? <>
        <h3>{olvide === "nueva" ? "Pon tu contraseña nueva" : "Olvidé mi contraseña"}</h3>
        {olvide === "pedir" ? (
          <div className="form-group">
            <label className="form-label" htmlFor="olvide-correo">Correo de tu cuenta</label>
            <input id="olvide-correo" className="inp" type="email" autoCapitalize="none" placeholder="Tu correo" value={busq} onChange={e => setBusq(e.target.value)} onKeyDown={e => e.key === "Enter" && pedirEnlace()} />
            <div className="text-xs text-muted mt-2" style={{ paddingLeft: 4 }}>Te llega un mensaje con un enlace. Al tocarlo regresas aquí a escribir tu contraseña nueva. Nadie más la ve. Si entras con PIN, no es aquí: pídeselo a tu encargado.</div>
          </div>
        ) : (
          <div className="form-group">
            <label className="form-label" htmlFor="olvide-nueva">Contraseña nueva</label>
            <input id="olvide-nueva" className="inp" type="password" autoComplete="new-password" placeholder="Contraseña nueva (10 caracteres o más)" value={nuevaPwd.a} onChange={e => setNuevaPwd(n => ({ ...n, a: e.target.value }))} />
            <input className="inp mt-2" type="password" autoComplete="new-password" placeholder="Repite la contraseña" value={nuevaPwd.b} onChange={e => setNuevaPwd(n => ({ ...n, b: e.target.value }))} onKeyDown={e => e.key === "Enter" && guardarNueva()} />
            <div className="text-xs text-muted mt-2" style={{ paddingLeft: 4 }}>Apúntala o deja que tu teléfono la guarde. Al cambiarla se cierra la sesión de tu cuenta en todos los aparatos.</div>
          </div>
        )}
        {aviso && <div className="alert alert-green mb-3"><span className="alert-icon"><Ic e="✅" /></span><div className="alert-body"><div className="alert-desc">{aviso}</div></div></div>}
        {error && <div className="alert alert-red mb-3"><span className="alert-icon"><Ic e="❌" /></span><div className="alert-body"><div className="alert-desc">{error}</div></div></div>}
        {olvide === "pedir"
          ? <button className="btn btn-accent" onClick={pedirEnlace} disabled={cargando}>{cargando ? "Mandando..." : "Mandarme el enlace"}</button>
          : <button className="btn btn-accent" onClick={guardarNueva} disabled={cargando}>{cargando ? "Guardando..." : "Guardar mi contraseña nueva"}</button>}
        <button className="btn-ghost text-xs mt-2" style={{ width: "100%" }} onClick={salirDeOlvide}>Regresar a entrar</button>
        </> : <>
        <h3>{cred?.persona ? `Hola, ${cred.persona.nombre}` : externo ? "Entrar como externo" : crear ? "Crear mi cuenta" : "Entrar"}</h3>
        {puerta.ok && !crear && !cred && !externo && (
          <button className="btn btn-outline mb-3" style={{ width: "100%" }} onClick={() => { setChecando(true); setError(""); setAviso(""); }}><Ic e="🕒" /> Sólo vengo a registrar mi entrada o salida</button>
        )}
        {cred?.leyendo && <>
          <div className="text-xs text-muted" style={{ marginBottom: 6 }}>Enseña tu credencial a la cámara. La credencial dice quién eres; enseguida te pide tu PIN.</div>
          <LectorQR onLeer={alLeerCredencial} pausado={false} />
          <button className="btn-ghost text-xs mt-2" style={{ width: "100%" }} onClick={() => setCred(null)}>Mejor escribo mi PIN o mi correo</button>
        </>}
        {!crear && !cred?.leyendo && (
        <div className="form-group">
          <label className="form-label" htmlFor="entrada-campo">{cred?.persona ? "Tu PIN" : externo ? "Tu nombre completo" : esCuenta ? "Correo de la cuenta" : "Tu PIN o tu correo"}</label>
          <input id="entrada-campo" className="inp" autoComplete="off" autoCapitalize="none"
            type={!externo && !esCuenta && /^\d+$/.test(busq) ? "password" : "text"} inputMode={cred?.persona ? "numeric" : undefined}
            placeholder={cred?.persona ? "Escribe tu PIN" : externo ? "Ej: JUAN PEREZ GARCIA" : "Tu correo o tu PIN"}
            value={busq} onChange={e => setBusq(e.target.value)} onKeyDown={e => e.key === "Enter" && entrar()} />
          {esCuenta && (
            <input className="inp mt-2" type="password" placeholder="Contraseña"
              value={pwd} onChange={e => setPwd(e.target.value)} onKeyDown={e => e.key === "Enter" && entrar()} />
          )}
          <div className="text-xs text-muted mt-2" style={{ paddingLeft: 4 }}>
            {cred?.persona ? "La credencial dice quién eres; tu PIN demuestra que eres tú. Con la credencial sola no se abre la app."
              : externo ? "No necesitas PIN. Si es tu primera vez, se crea tu registro con tu nombre. Sólo vas a ver lo tuyo."
              : esCuenta ? "Cuenta con correo y contraseña" : "No hay que escoger perfil: con tu PIN o tu correo la app sabe quién eres y qué te toca."}
          </div>
        </div>)}
        {esCuenta && pideCodigo && !crear && (
          <div className="form-group">
            <label className="form-label">Código de arranque (sólo si te dieron uno)</label>
            <input className="inp" value={codigo} onChange={e => setCodigo(e.target.value.toUpperCase())} placeholder="XXXXX-XXXXX-XXXXX-XXXXX" autoCapitalize="characters" />
          </div>
        )}
        {crear && (
          <div className="form-group">
            <label className="form-label">Crear mi cuenta</label>
            <input className="inp" placeholder="Tu nombre completo" value={nuevo.nombre} onChange={e => setNuevo(n => ({ ...n, nombre: e.target.value }))} />
            <input className="inp mt-2" type="email" placeholder="Tu correo" value={nuevo.correo} onChange={e => setNuevo(n => ({ ...n, correo: e.target.value }))} />
            <input className="inp mt-2" type="password" placeholder="Contraseña (10 caracteres o más)" value={nuevo.pwd} onChange={e => setNuevo(n => ({ ...n, pwd: e.target.value }))} />
            <input className="inp mt-2" type="password" placeholder="Repite la contraseña" value={nuevo.pwd2} onChange={e => setNuevo(n => ({ ...n, pwd2: e.target.value }))} />
            <div className="text-xs text-muted mt-2" style={{ paddingLeft: 4 }}>
              Sólo sirve si un administrador ya te invitó con ese correo, o si tienes el código de arranque. La contraseña es tuya: no se comparte con nadie.
            </div>
          </div>
        )}
        {aviso && <div className="alert alert-green mb-3"><span className="alert-icon"><Ic e="✅" /></span><div className="alert-body"><div className="alert-desc">{aviso}</div></div></div>}
        {error && <div className="alert alert-red mb-3"><span className="alert-icon"><Ic e="❌" /></span><div className="alert-body"><div className="alert-desc">{error}</div></div></div>}
        {reenviarA && supabaseListo && !crear && (
          <button className="btn btn-outline mb-3" style={{ width: "100%" }} onClick={reenviar} disabled={cargando}>Mandar otra vez el correo de confirmación</button>
        )}
        {crear
          ? <button className="btn btn-accent" onClick={crearCuenta} disabled={cargando}>{cargando ? "Creando..." : "Crear mi cuenta"}</button>
          : !cred?.leyendo && <button className="btn btn-accent" onClick={entrar} disabled={cargando}>{cargando ? "Entrando..." : "Entrar →"}</button>}
        {!crear && !cred && !externo && (
          <button className="btn btn-outline mt-2" style={{ width: "100%" }} onClick={() => { setCred({ leyendo: true }); setError(""); setAviso(""); }}><Ic e="📷" /> Usar mi credencial</button>
        )}
        {(cred?.persona || externo) && (
          <button className="btn-ghost text-xs mt-2" style={{ width: "100%" }} onClick={() => { setCred(null); setExterno(false); setBusq(""); setError(""); }}>No soy yo: regresar</button>
        )}
        {!crear && !cred && !externo && (
          <button className="btn-ghost text-xs mt-2" style={{ width: "100%" }} onClick={() => { setExterno(true); setBusq(""); setError(""); setAviso(""); }}>Soy externo y no tengo PIN</button>
        )}
        {supabaseListo && esCuenta && !crear && (
          <button className="btn-ghost text-xs mt-2" style={{ width: "100%" }} onClick={() => { setOlvide("pedir"); setError(""); setAviso(""); }}>Olvidé mi contraseña</button>
        )}
        {supabaseListo && !cred && !externo && (
          <button className="btn-ghost text-xs mt-2" style={{ width: "100%" }} onClick={() => { setCrear(c => !c); setError(""); setAviso(""); }}>
            {crear ? "Ya tengo cuenta: entrar" : "Es mi primera vez: crear mi cuenta"}
          </button>
        )}
        {!puerta.ok && !crear && !cred && !externo && <div className="text-xs text-muted mt-2" style={{ textAlign: "center" }}>¿Sólo vienes a checar? {puerta.dice}</div>}
        </>}
        <InstalarLaApp estilo={{ marginTop: 14 }} />
      </div>
    </div>
  );
}

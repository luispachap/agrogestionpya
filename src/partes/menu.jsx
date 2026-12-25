// EL MENÚ en teléfono y en computadora, «¿Qué quieres registrar?» y ver la app como otro perfil (docs/reglas/pantallas.md).
import { enPlural } from "../calculos.js";
import { useState, useEffect, useMemo, useContext } from "react";
import { textoDeVista, PERFILES_DE_VISTA, personasPara } from "../vista.js";
import {
  paraRegistrar, FUNCIONES, menuPorSecciones, conRegistrar, topeBarra, ponerTarjeta, buscarTarjetas, buscarEnMenu, ancladasDe, enBarraDe,
  alternarInicio, alternarBarra, moverEnInicio, volverALoDeFabrica, PERFILES_CON_ENFOQUE, alternarGrupo
} from "../menu.js";
import { Ic } from "../icons.jsx";
import { MenuCtx, Enfoques, InstalarLaApp, TarjetasQuitadas } from "../piezas.jsx";

// ¿Hay lugar para dejar el menú a la vista? (tableta acostada y computadora)
const ANCHO_CON_MENU = "(min-width:900px)";
export function usePantallaAncha() {
  const [ancha, setAncha] = useState(() => typeof window !== "undefined" && !!window.matchMedia?.(ANCHO_CON_MENU).matches);
  useEffect(() => {
    const mq = window.matchMedia?.(ANCHO_CON_MENU); if (!mq) return;
    const oir = () => setAncha(mq.matches);
    mq.addEventListener?.("change", oir); return () => mq.removeEventListener?.("change", oir);
  }, []);
  return ancha;
}
// El menú completo, fijo a la izquierda, por grupos. Mismas entradas que el menú del teléfono (las familias juntas).
// La franja que acompaña mientras se ve la app como otro perfil: dice cuál y regresa de un toque.
export function FranjaDeVista({ session, alVolver }) {
  useEffect(() => {
    const raiz = document.documentElement;
    raiz.style.setProperty("--vista-alto", "40px");
    return () => raiz.style.removeProperty("--vista-alto");
  }, []);
  return (
    <div className="franja-vista" role="status" aria-label="Vista de otro perfil">
      <span title="Lo que captures aquí es de verdad y queda a nombre de tu cuenta.">{textoDeVista(session)}</span>
      <button onClick={alVolver}>Volver a mi vista</button>
    </div>
  );
}

// Menú del superadministrador: ver la app como la ve cada perfil, sin crear cuentas de cada uno.
export function VerComoOtroPerfil({ data, entrar }) {
  const [abierto, setAbierto] = useState(false);
  const [rol, setRol] = useState(null);
  const [dice, setDice] = useState("");
  const perfil = PERFILES_DE_VISTA.find(x => x.rol === rol);
  const gente = perfil?.catalogo ? personasPara(rol, data) : [];
  const escoger = (p) => {
    setDice("");
    if (p.catalogo) { setRol(p.rol); return; }
    const r = entrar(p.rol, null); if (r && !r.ok) setDice(r.dice);
  };
  if (!abierto) return <button className="btn-outline btn-sm" style={{ width: "100%" }} onClick={() => setAbierto(true)}>Ver la app como otro perfil</button>;
  return (
    <div className="ver-como" aria-label="Ver la app como otro perfil">
      <div style={{ fontWeight: 700, fontSize: 13 }}>Ver la app como…</div>
      <div className="text-xs text-muted" style={{ marginTop: 2 }}>Son sus pantallas con tu cuenta: lo que captures es de verdad. Regresas con «Volver a mi vista», arriba.</div>
      <div className="ver-como-ops">
        {PERFILES_DE_VISTA.map(p => <button key={p.rol} className={`tab-pill${rol === p.rol ? " active" : ""}`} onClick={() => escoger(p)}>{p.nombre}</button>)}
      </div>
      {perfil?.catalogo && (gente.length === 0
        ? <div className="text-xs" style={{ marginTop: 8, color: "var(--gold)" }}>No hay nadie dado de alta como {perfil.nombre.toLowerCase()}.</div>
        : <div style={{ marginTop: 8 }}>
            <div className="text-xs text-muted">¿De quién?</div>
            <select className="form-input" aria-label="De quién se ve la pantalla" defaultValue="" onChange={(e) => { const x = gente.find(g => g.id === e.target.value); if (x) { const r = entrar(rol, x); if (r && !r.ok) setDice(r.dice); } }}>
              <option value="" disabled>Escoge…</option>
              {gente.map(g => <option key={g.id} value={g.id}>{g.nombre}</option>)}
            </select>
          </div>)}
      {dice && <div role="alert" className="text-xs" style={{ marginTop: 8, color: "var(--red)" }}>{dice}</div>}
    </div>
  );
}

// «+ Registrar»: todo lo que esta persona puede registrar, por grupo y dicho como se dice. Cada renglón abre la captura
// de siempre (menu.js, REGISTRAR).
export function QueRegistrar({ rol, onCerrar, onIr }) {
  const grupos = paraRegistrar(rol);
  return (
    <div className="modal-overlay" onClick={e => { if (e.target === e.currentTarget) onCerrar(); }}>
      <div className="modal-sheet mn-hoja" role="dialog" aria-label="¿Qué quieres registrar?">
        <div className="flex-b" style={{ marginBottom: 8 }}>
          <span className="card-title" style={{ marginBottom: 0, fontSize: 18 }}>¿Qué quieres registrar?</span>
          <button className="acc-link" onClick={onCerrar}>Cerrar</button>
        </div>
        {grupos.map(g => (
          <div key={g.grupo} className="mn-grupo abierto">
            <div className="mn-st">{g.grupo}</div>
            {g.cosas.map(x => (
              <div key={x.que} className="mn-fila">
                <button className="mn-ir" onClick={() => onIr(x)}>
                  <span className="mn-ic"><Ic e={FUNCIONES[x.pagina]?.icono || "✏️"} /></span>
                  <span className="mn-tx"><span className="mn-n">{x.que}</span><span className="mn-s">{x.sub}</span></span>
                </button>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export function MenuLateral({ rol, prefs, pagina, onIr }) {
  const grupos = useMemo(() => menuPorSecciones(rol, prefs).filter(g => !g.oculto), [rol, prefs]);
  return (
    <div className="lat">
      {grupos.map(g => (
        <div key={g.id} className="lat-g">
          <div className="lat-gn">{g.nombre}</div>
          {g.secciones.map(sec => (
            <div key={sec.id} className="lat-sec">
              {sec.titulo && <div className="lat-st">{sec.titulo}</div>}
              {sec.funciones.map(x => (
                <button key={x.id} className={`lat-f${pagina === x.id ? " on" : ""}`} title={x.sub} onClick={() => onIr(x.id)}>
                  <span className="lat-ic"><Ic e={x.icono} /></span><span className="lat-n">{x.nombre}</span>
                </button>
              ))}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

// El menú completo: buscador arriba, y los grupos se abren y se cierran.
export function MenuTodo({ acomodar: empiezaAcomodando, buscando = false }) {
  const m = useContext(MenuCtx);
  const [acomodar, setAcomodar] = useState(!!empiezaAcomodando);
  // Para andar por el menú, las pantallas que van juntas salen como UNA entrada; al acomodar salen todas, para poder
  // anclar o poner en la barra cada una.
  const grupos = useMemo(() => menuPorSecciones(m.rol, m.prefs), [m.rol, m.prefs]);
  const [verEscondidos, setVerEscondidos] = useState(false);
  const escondidos = grupos.filter(g => g.oculto).length;
  const [q, setQ] = useState("");
  const [dice, setDice] = useState("");
  const [abiertos, setAbiertos] = useState(() => {
    const g = FUNCIONES[m.pagina]?.grupo || grupos.find(x => !x.oculto)?.id;
    return g ? { [g]: true } : {};
  });
  const enInicio = ancladasDe(m.rol, m.prefs);
  const enBarra = enBarraDe(m.rol, m.prefs);
  const hallados = q.trim() ? buscarEnMenu(m.rol, q) : null;
  // Las tarjetas que la persona quitó de su inicio: aquí se vuelven a poner (y la lleva a su inicio, a verla).
  const quitadas = q.trim() ? buscarTarjetas(m.tarjetas, q) : (m.tarjetas || []);
  const ponerEnInicio = (id) => { m.cambiar(p => ponerTarjeta(p, id)); m.ir("home"); };
  const tocar = (alternar, id) => m.cambiar(p => { const r = alternar(m.rol, p, id); setDice(r.dice); return r.prefs; });

  const fila = (x) => (
    <div key={x.id} className={`mn-fila${m.pagina === x.id ? " aqui" : ""}`}>
      <button className="mn-ir" onClick={() => m.ir(x.id)}>
        <span className="mn-ic"><Ic e={x.icono} /></span>
        <span className="mn-tx"><span className="mn-n">{x.nombre}</span><span className="mn-s">{x.sub}</span></span>
      </button>
      {acomodar && (
        <button className={`mn-chip${enBarra.includes(x.id) ? " on" : ""}`} onClick={() => tocar(alternarBarra, x.id)}>Barra</button>
      )}
      <button className={`mn-pin${enInicio.includes(x.id) ? " on" : ""}`} title={enInicio.includes(x.id) ? "Quitar del inicio" : "Anclar al inicio"} onClick={() => tocar(alternarInicio, x.id)}><Ic name="star" /></button>
    </div>
  );

  return (
    <div className="modal-overlay" onClick={e => { if (e.target === e.currentTarget) m.cerrar(); }}>
      <div className="modal-sheet mn-hoja">
        <div className="flex-b" style={{ marginBottom: 12 }}>
          <span className="card-title" style={{ marginBottom: 0, fontSize: 18 }}>{acomodar ? "Acomodar tu menú" : "Menú"}</span>
          <div style={{ display: "flex", gap: 8 }}>
            <button className="acc-link" onClick={() => { setAcomodar(a => !a); setDice(""); }}>{acomodar ? "Listo" : "Acomodar"}</button>
            <button className="acc-link" onClick={m.cerrar}>Cerrar</button>
          </div>
        </div>
        <input className="inp" aria-label="Buscar una pantalla" autoFocus={buscando} placeholder="Buscar: nómina, banco, corrida…" value={q} onChange={e => setQ(e.target.value)} style={{ marginBottom: 12 }} />
        {acomodar && (
          <div className="mn-ayuda">
            La <b>estrella</b> lo pone en tu inicio. <b>Barra</b> lo pone abajo (caben {topeBarra(m.rol)}, además de Inicio{conRegistrar(m.rol) ? ", Registrar" : ""} y Menú). <b>Esconder</b> quita de tu vista un grupo que no usas; buscando sigue saliendo. Es sólo tuyo{m.conCuenta ? " y te sigue a cualquier aparato donde entres con tu cuenta" : " y de este teléfono"}.
          </div>
        )}
        {acomodar && !hallados && PERFILES_CON_ENFOQUE.includes(m.rol) && (
          <div style={{ marginBottom: 12 }}>
            <div className="acc-tit" style={{ marginTop: 0, marginBottom: 8 }}>A qué te dedicas más</div>
            <Enfoques m={m} />
            <div className="mn-ayuda" style={{ marginTop: 8, marginBottom: 0 }}>Escoger uno vuelve a acomodar tu inicio y tu barra con lo de ese trabajo.</div>
          </div>
        )}
        {dice && <div className="mn-ayuda" style={{ color: "var(--gold)" }}>{dice}</div>}
        {!q.trim() && !acomodar && <InstalarLaApp estilo={{ marginBottom: 12 }} />}
        {(!q.trim() || /clau|paquet/i.test(q)) && !acomodar && m.loDeClaude && <button className="btn-outline btn-sm" style={{ width: "100%", marginBottom: 12 }} onClick={m.loDeClaude}>Meter lo de Claude</button>}
        {!q.trim() && !acomodar && m.verComo && <div style={{ marginBottom: 12 }}><VerComoOtroPerfil {...m.verComo} /></div>}
        {quitadas.length > 0 && <div className="mn-grupo abierto mn-quitadas"><TarjetasQuitadas lista={quitadas} alPoner={ponerEnInicio} /></div>}

        {acomodar && !hallados && enInicio.length > 0 && (
          <div className="mn-grupo abierto">
            <div className="mn-cab" style={{ cursor: "default" }}><span className="mn-ic"><Ic name="star" /></span><span className="mn-gn">Tu inicio, en este orden</span></div>
            {enInicio.map((id, i) => (
              <div key={id} className="mn-fila">
                <span className="mn-ir" style={{ cursor: "default" }}>
                  <span className="mn-ic"><Ic e={FUNCIONES[id].icono} /></span>
                  <span className="mn-tx"><span className="mn-n">{FUNCIONES[id].nombre}</span></span>
                </span>
                <button className="mn-pin" disabled={i === 0} title="Subir" onClick={() => m.cambiar(p => moverEnInicio(m.rol, p, id, -1))}><Ic name="arrowUp" /></button>
                <button className="mn-pin" disabled={i === enInicio.length - 1} title="Bajar" onClick={() => m.cambiar(p => moverEnInicio(m.rol, p, id, 1))}><Ic name="arrowDown" /></button>
                <button className="mn-pin on" title="Quitar del inicio" onClick={() => tocar(alternarInicio, id)}><Ic name="star" /></button>
              </div>
            ))}
          </div>
        )}

        {hallados && (hallados.length === 0
          ? (quitadas.length === 0 && <div className="text-sm text-muted" style={{ padding: "8px 4px" }}>No hay nada con ese nombre en tu menú.</div>)
          : <div className="mn-grupo abierto">{hallados.map(fila)}</div>)}

        {!hallados && grupos.filter(g => acomodar || verEscondidos || !g.oculto).map(g => {
          const abierto = !!abiertos[g.id];
          return (
            <div key={g.id} className={`mn-grupo${abierto ? " abierto" : ""}${g.oculto ? " escondido" : ""}`}>
              <div className="mn-cab-fila">
                <button className="mn-cab" onClick={() => setAbiertos(a => ({ ...a, [g.id]: !a[g.id] }))}>
                  <span className="mn-ic"><Ic e={g.icono} /></span>
                  <span className="mn-gn">{g.nombre}</span>
                  <span className="mn-cu">{g.funciones.length}</span>
                  <span className="mn-fl">{abierto ? "−" : "+"}</span>
                </button>
                {acomodar && <button className={`mn-chip${g.oculto ? " on" : ""}`} style={{ marginRight: 10 }} onClick={() => tocar(alternarGrupo, g.id)}>{g.oculto ? "Mostrar" : "Esconder"}</button>}
              </div>
              {abierto && g.secciones.map(sec => (
                <div key={sec.id} className="mn-sec" role="group" aria-label={sec.titulo || g.nombre}>
                  {sec.titulo && <div className="mn-st">{sec.titulo}</div>}
                  {sec.funciones.map(fila)}
                </div>
              ))}
            </div>
          );
        })}
        {!hallados && !acomodar && escondidos > 0 && (
          <button className="acc-link" style={{ display: "block", margin: "4px auto 0" }} onClick={() => setVerEscondidos(v => !v)}>
            {verEscondidos ? "Volver a esconderlos" : enPlural(`Tienes ${escondidos} grupo(s) escondido(s) · Ver`)}
          </button>
        )}

        {acomodar && (m.prefs.inicio || m.prefs.barra || m.prefs.ocultos.length > 0 || m.prefs.quitadas.length > 0) && (
          <button className="acc-todo" onClick={() => { m.cambiar(volverALoDeFabrica); setDice(""); }}>Dejarlo como venía</button>
        )}
      </div>
    </div>
  );
}

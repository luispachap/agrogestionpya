// La pantalla «Bitacora» y lo que sólo ella usa. Salió de App.jsx TAL CUAL (etapa 3 de docs/PARTIR-APP.md): se baja hasta
// que se abre (src/perezosa.jsx). Lo que comparte con otras pantallas lo trae de ../piezas.jsx.
import { useState, useEffect, useMemo } from "react";
import { loCanceladoOCorregido } from "../loCorregido.js";
import { fmt } from "../calculos";
import { mandarFallos, leerFallos, fallosDeEsteAparato } from "../fallosRed.js";
import { resumenDeFallos, CLASES as CLASES_DE_FALLO } from "../fallos.js";
import { permisosVivos } from "../piezas.jsx";
import { supabaseListo } from "../supabase";

/* ════════════ LA BITÁCORA ════════════ */
/* Quién hizo qué y cuándo. En Supabase esta tabla NO tiene política de update
   ni de delete: se puede escribir y leer, y nada más. Ni el admin puede
   modificarla. Una auditoría que se puede editar no es una auditoría, es una
   sugerencia.

   Y una bitácora que nadie puede leer tampoco sirve — por eso esta pantalla. */

const QUE_PASO = {
  cancelo: { verbo: "canceló", color: "var(--red)" },
  reactivo: { verbo: "reactivó", color: "var(--gold)" },
  borro: { verbo: "borró", color: "var(--red)" },
  cambio: { verbo: "cambió", color: "var(--muted)" },
  corrigio: { verbo: "corrigió", color: "var(--gold)" },
};
// Las tablas de adentro, con el nombre que se usa en el rancho.
const DONDE = { egresos: "los gastos", ingresos: "los ingresos", prestamos: "los préstamos", cajachica: "la caja chica", creditos: "las deudas", actividades: "las actividades", trabajadores: "las fichas del personal", parcelas: "las parcelas", siembras: "el Calendario", ciclos: "las temporadas", inventario: "el almacén", maquinaria: "la maquinaria", proveedores: "los proveedores", compras: "las compras", tareas: "las tareas", cosechas: "las cosechas", embarques: "los embarques", aplicaciones: "las aplicaciones", eventos: "los registros" };

// Los fallos de la app, para quien administra: qué falló, cuántas veces, en qué pantalla y en qué versión.
// No trae lo que se capturó: sólo el error. Sirve para saber que algo anda mal y para corregirlo.
function FallosDeLaApp() {
  const [estado, setEstado] = useState({ cargando: true, ok: false, filas: [] });
  const [abierto, setAbierto] = useState(null);
  useEffect(() => { let vivo = true; mandarFallos().then(() => leerFallos()).then(r => { if (vivo) setEstado({ cargando: false, ...r }); }); return () => { vivo = false; }; }, []);
  const aqui = fallosDeEsteAparato();
  const porMandarAqui = aqui.filter(f => (f.veces || 1) > (f.mandadas || 0)).length;
  const grupos = resumenDeFallos(estado.ok ? estado.filas : aqui.map(f => ({ ...f, cuando: f.ultima || f.cuando })));
  const dia = (s) => { try { return new Date(s).toLocaleString("es-MX", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }); } catch { return String(s || ""); } };
  return (
    <div>
      <div className="text-xs text-muted mb-3" style={{ paddingLeft: 4 }}>
        Cuando una pantalla truena o la base rechaza un registro, el teléfono lo anota y lo manda aquí: qué falló, en qué pantalla,
        con qué perfil y en qué versión. <b>No lleva lo que se capturó</b>: ni nombres ni importes. Nadie los puede cambiar ni borrar.
      </div>
      {estado.cargando && <div className="text-muted text-sm">Leyendo…</div>}
      {!estado.cargando && !estado.ok && <div className="alert alert-warn mb-3"><div className="alert-desc">No se pudieron leer los de la base (sin señal, o esta cuenta no es de administrador). Abajo salen sólo los de este aparato.</div></div>}
      {porMandarAqui > 0 && <div className="text-xs text-muted mb-3" style={{ paddingLeft: 4 }}>En este aparato hay {porMandarAqui} por mandar; suben solos cuando hay señal.</div>}
      {!estado.cargando && grupos.length === 0 && <div className="text-muted text-sm" style={{ textAlign: "center", padding: "32px 0" }}>No hay fallos anotados.</div>}
      {grupos.slice(0, 80).map(g => (
        <div key={g.huella} className="list-item" style={{ cursor: "pointer", alignItems: "flex-start" }} onClick={() => setAbierto(abierto === g.huella ? null : g.huella)}>
          <div className="li-body">
            <div className="li-title" style={{ whiteSpace: "normal" }}>{CLASES_DE_FALLO[g.clase] || g.clase}{g.donde ? ` · ${g.donde}` : ""}</div>
            <div className="li-sub" style={{ whiteSpace: "normal" }}>{g.mensaje}</div>
            <div className="li-sub">{g.veces} {g.veces === 1 ? "vez" : "veces"}{g.cuentas > 1 ? ` · ${g.cuentas} cuentas` : ""} · última {dia(g.ultima)}{g.paginas.length ? ` · en ${g.paginas.slice(0, 3).join(", ")}` : ""}{g.perfiles.length ? ` · ${g.perfiles.join(", ")}` : ""}</div>
            {abierto === g.huella && <pre className="text-xs text-muted" style={{ whiteSpace: "pre-wrap", wordBreak: "break-word", marginTop: 8 }}>{`fallo ${g.huella} · desde ${dia(g.primera)}\nversión: ${g.versiones.join(", ") || "—"}\n${g.pila || "(sin rastro)"}`}</pre>}
          </div>
        </div>
      ))}
    </div>
  );
}

// A la hora del rancho: se guarda en UTC y aquí se leía tal cual (seis horas adelantada).
const cuandoFue = (s) => { if (!s) return ""; if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s; const d = new Date(s); return Number.isNaN(d.getTime()) ? String(s) : d.toLocaleString("es-MX", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }); };
function Bitacora({ data, session, onClose }) {
  const [filtro, setFiltro] = useState("");
  const [vista, setVista] = useState("bitacora");
  // Los fallos de la app sólo los lee un superadministrador (hoja 59); a la administración del rancho no se le ofrece una lista que siempre saldría vacía.
  const veFallos = !supabaseListo || !permisosVivos() || permisosVivos().rol === "superadmin";
  const todo = useMemo(() => { const n = new Map([...(data.trabajadores || []), ...(data.encargados || []), ...(data.externos || [])].map(t => [t.id, t.nombre]));
    return loCanceladoOCorregido({ auditoria: data.auditoria, eventos: data.eventos, conDinero: session?.role !== "encargado", nombreDe: (id) => n.get(id) || "" }); }, [data.auditoria, data.eventos, data.trabajadores, data.encargados, data.externos, session?.role]);
  const filtrado = filtro
    ? todo.filter(r => JSON.stringify(r).toLowerCase().includes(filtro.toLowerCase()))
    : todo;

  const resumen = (r) => {
    if (r._de === "evento") return [r.que, r.monto != null ? fmt(r.monto) : ""].filter(Boolean).join(" · ");
    const a = r.antes || {};
    const partes = [];
    if (a.concepto) partes.push(a.concepto);
    if (a.monto != null) partes.push(fmt(a.monto));
    if (a.proveedor || a.cliente) partes.push(a.proveedor || a.cliente);
    if (a.nombre && !a.concepto) partes.push(a.nombre);
    if (a.arete) partes.push(`arete ${a.arete}`);
    return partes.join(" · ") || r.registroId || "—";
  };

  return (
    <div>
      <div className="top-bar">
        <button className="btn-ghost" onClick={onClose}>‹</button>
        <h2 style={{ flex: 1 }}>Bitácora</h2>
      </div>
      <div className="tabs-pill">
        <button className={`tab-pill${vista === "bitacora" ? " active" : ""}`} onClick={() => setVista("bitacora")}>Movimientos</button>
        {veFallos && <button className={`tab-pill${vista === "fallos" ? " active" : ""}`} onClick={() => setVista("fallos")}>Fallos de la app</button>}
      </div>
      {vista === "fallos" && veFallos && <div className="section-pad"><FallosDeLaApp /></div>}
      {vista === "bitacora" && <div className="section-pad">
        <div className="text-xs text-muted mb-3" style={{ paddingLeft: 4 }}>
          Quién hizo qué y cuándo. <b>Esta bitácora sólo se agrega</b>: en la base de datos no
          tiene permiso de edición ni de borrado, así que nadie —tampoco el admin— puede
          cambiarla. Es lo único que sirve el día que hay que reconstruir un mes.
        </div>
        <input className="inp mb-3" placeholder="Buscar por nombre, concepto, tabla…" value={filtro} onChange={e => setFiltro(e.target.value)} />

        {todo.length === 0 && (
          <div className="text-muted text-sm" style={{ textAlign: "center", padding: "32px 0" }}>
            Todavía no hay nada anotado. Aquí van a aparecer las cancelaciones, las
            correcciones, las reactivaciones y los borrados.
          </div>
        )}
        {filtrado.slice(0, 100).map(r => {
          const q = QUE_PASO[r.accion] || { verbo: r.accion, color: "var(--muted)" };
          return (
            <div key={r.id} className="list-item">
              <div className="li-body">
                <div className="li-title">
                  <span style={{ color: q.color }}>{r.quien} {q.verbo}</span>{r.tabla ? ` en ${DONDE[r.tabla] || r.tabla}` : ""}
                </div>
                <div className="li-sub">{resumen(r)}</div>
                {r.motivo && <div className="li-sub" style={{ color: "var(--red)" }}>Motivo: {r.motivo}</div>}
                <div className="li-sub">{cuandoFue(r.cuando || r.fecha)}{r.rol ? ` · ${r.rol}` : ""}</div>
              </div>
            </div>
          );
        })}
        {filtrado.length > 100 && <div className="text-xs text-muted mt-2">…y {filtrado.length - 100} más. Usa el buscador.</div>}
      </div>}
    </div>
  );
}

export default Bitacora;

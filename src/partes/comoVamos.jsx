// ¿CÓMO VAMOS? y lo que viene la próxima semana.
import { perezosa } from "../perezosa.jsx";
import { PARTES_DE_COMO_VAMOS } from "../menu.js";
import { fmt, periodoCorto, sumarDinero } from "../calculos";
import { calcProyeccionSemanal } from "../piezas.jsx";
import { Ic } from "../icons.jsx";

export const ResumenSemanal = perezosa("ResumenSemanal", () => import("../pantallas/ResumenSemanal.jsx"), ["resumen", "panel-financiero"]);
const PanelFinanciero = perezosa("PanelFinanciero", () => import("../pantallas/PanelFinanciero.jsx"), ["panel-financiero"]);

/* ──── Proyección semanal: desglose de lo que se necesita ──── */
// ¿Cómo vamos? en UNA pantalla (Luis, 17 dic: «muchas pantallas hacen exactamente lo mismo»): lo que eran Resumen,
// ¿Cómo vamos? y Semana, una debajo de otra, con las partes que cada perfil ya veía (PARTES_DE_COMO_VAMOS).
export function ComoVamos({ data, rol, onClose }) {
  const partes = PARTES_DE_COMO_VAMOS[rol] || ["anio"];
  const titulo = { semana: "Esta semana", anio: "El año", viene: "Lo que se va a necesitar" };
  return (
    <div>
      <div className="top-bar">
        <button className="btn-ghost" onClick={onClose}>‹</button>
        <h2>¿Cómo vamos?</h2>
      </div>
      <div className="section-pad">
        {partes.map(x => (
          <section key={x} aria-label={titulo[x]}>
            {partes.length > 1 && <h3 className="parte-titulo">{titulo[x]}</h3>}
            {x === "semana" && <ResumenSemanal incrustado data={data} />}
            {x === "anio" && <PanelFinanciero incrustado data={data} rol={rol} />}
            {x === "viene" && <ProyeccionSemanal incrustado data={data} />}
          </section>
        ))}
      </div>
    </div>
  );
}

export function ProyeccionSemanal({ incrustado, data, onClose }) {
  const p = calcProyeccionSemanal(data);
  const trabActivos = p.renglones.filter(r => r.clase === "trabajador");
  const encActivos = p.renglones.filter(r => r.clase === "encargado");

  return (
    <div>
      {!incrustado && (<div className="top-bar">
        <button className="btn-ghost" onClick={onClose}>‹</button>
        <h2>Semana</h2>
      </div>)}
      <div className={incrustado ? undefined : "section-pad"}>
        <div className="card" style={{ background: "rgba(245,166,35,.08)", border: "1px solid rgba(245,166,35,.3)" }}>
          <div className="stat-label">Total estimado para la semana</div>
          <div style={{ fontSize: 32, fontWeight: 800, fontFamily: "'Plus Jakarta Sans',sans-serif", color: "var(--gold)" }}>{fmt(p.total)}</div>
          <div className="text-xs text-muted mt-1">Pago al personal de la semana {periodoCorto(p.desde, p.hasta)}, con el sueldo de cada quien por los días que le toca venir. Es una estimación para planear el dinero; lo que corresponde de verdad sale de lo registrado, en Pagos al personal.</div>
          {p.enLaRaya > 0 && <div className="text-sm mt-2">Ya se pagaron {fmt(p.enLaRaya)} con la raya de Excel{p.total > p.enLaRaya ? `: faltarían ${fmt(sumarDinero(p.total, -p.enLaRaya))}` : ""}.</div>}
        </div>

        <div className="card">
          <div className="card-title">Rayas de trabajadores</div>
          <div className="text-xs text-muted mb-2">{trabActivos.length} trabajador(es) activos</div>
          {trabActivos.map(t => (
            <div key={t.id} className="list-item">
              <div className="li-icon"><Ic e="👷" /></div>
              <div className="li-body"><div className="li-title">{t.nombre}</div><div className="li-sub">{fmt(t.sueldo)}/día × {t.dias} día(s){t.estimado ? " · sueldo estimado" : ""}</div></div>
              <div className="li-right"><div className="li-val">{fmt(t.monto)}</div></div>
            </div>
          ))}
          <div className="flex-b" style={{ paddingTop: 10, borderTop: "1px solid var(--border)", marginTop: 6 }}>
            <span className="font-bold">Subtotal rayas</span>
            <span className="font-bold">{fmt(p.rayasSemana)}</span>
          </div>
        </div>

        {encActivos.length > 0 && (
          <div className="card">
            <div className="card-title">Sueldo de encargados</div>
            {encActivos.map(e => (
              <div key={e.id} className="list-item">
                <div className="li-icon"><Ic e="🧰" /></div>
                <div className="li-body"><div className="li-title">{e.nombre}</div><div className="li-sub">{fmt(e.sueldo)}/día × {e.dias} día(s)</div></div>
                <div className="li-right"><div className="li-val">{fmt(e.monto)}</div></div>
              </div>
            ))}
            <div className="flex-b" style={{ paddingTop: 10, borderTop: "1px solid var(--border)", marginTop: 6 }}>
              <span className="font-bold">Subtotal encargados</span>
              <span className="font-bold">{fmt(p.sueldoEncargados)}</span>
            </div>
          </div>
        )}

        {p.sinEstimar.length > 0 && (
          <div className="card" style={{ borderColor: "var(--gold)" }}>
            <div className="card-title">No se puede estimar</div>
            {p.sinEstimar.map(x => <div key={x.id} className="text-sm" style={{ padding: "3px 0" }}>{x.nombre} <span className="text-xs text-muted">· {x.porque}</span></div>)}
            <div className="text-xs text-muted mt-2">No se suma como cero: lo suyo hay que considerarlo aparte.</div>
          </div>
        )}

        {p.deudaProveedores > 0 && (
          <div className="card">
            <div className="card-title">Deuda con proveedores</div>
            <div className="text-xs text-muted mb-2">Esto no es un pago obligado de la semana, pero conviene tenerlo presente.</div>
            <div className="flex-b">
              <span className="text-sm">Saldo total de créditos por pagar</span>
              <span className="font-bold" style={{ color: "var(--red)" }}>{fmt(p.deudaProveedores)}</span>
            </div>
          </div>
        )}

        {p.comprasPendientes > 0 && (
          <div className="alert alert-gold">
            <span className="alert-icon"><Ic e="🛒" /></span>
            <div className="alert-body"><div className="alert-title">{p.comprasPendientes} orden(es) de compra pendiente(s)</div><div className="alert-desc">Revisa la sección de compras para ver montos</div></div>
          </div>
        )}

        <div className="text-xs text-muted" style={{ textAlign: "center", padding: "8px 0" }}>
          Las cuadrillas eventuales no están aquí: se pagan por lo que se registre de cada día.
        </div>
      </div>
    </div>
  );
}

// ¿CÓMO VAMOS? y lo que viene la próxima semana.
import { perezosa } from "../perezosa.jsx";
import { PARTES_DE_COMO_VAMOS } from "../menu.js";
import { fmt, periodoCorto, diasConNombre, sumarDinero, enPlural } from "../calculos";
import { calcProyeccionSemanal } from "../piezas.jsx";
import { conQueSePaga } from "../deudas.js";
import { Ic } from "../icons.jsx";

export const ResumenSemanal = perezosa("ResumenSemanal", () => import("../pantallas/ResumenSemanal.jsx"), ["resumen", "panel-financiero"]);
const PanelFinanciero = perezosa("PanelFinanciero", () => import("../pantallas/PanelFinanciero.jsx"), ["panel-financiero"]);

/* ──── Proyección semanal: desglose de lo que se necesita ──── */
// ¿Cómo vamos? en UNA pantalla (Luis, 17 dic: «muchas pantallas hacen exactamente lo mismo»): lo que eran Resumen,
// ¿Cómo vamos? y Semana, una debajo de otra, con las partes que cada perfil ya veía (PARTES_DE_COMO_VAMOS).
export function ComoVamos({ data, rol, onClose }) {
  const partes = PARTES_DE_COMO_VAMOS[rol] || ["anio"];
  const titulo = { semana: "La semana", anio: "El año", viene: "Lo que se va a necesitar" };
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

// De cada quien: lo que ya está registrado y, de los días que faltan, su sueldo. Y lo que ya se le entregó.
const dias = (n) => `${n} ${n === 1 ? "día" : "días"}`;
const comoSale = (r) => [r.dias > 0 && `${dias(r.dias)} ${r.dias === 1 ? "registrado" : "registrados"}: ${fmt(sumarDinero(r.registrado, -r.restoDeLaHoja))}`, r.restoDeLaHoja > 0 && `${fmt(r.restoDeLaHoja)} de la raya de Excel, que no dice de qué días`, r.porRegistrar.length > 0 && `${r.dias > 0 ? (r.porRegistrar.length === 1 ? "falta " : "faltan ") : ""}${dias(r.porRegistrar.length)} a ${fmt(r.sueldo)}`].filter(Boolean).join(" · ") + (r.sueldoEstimado ? " · sueldo estimado" : "");
function GenteDeLaSemana({ personas, titulo, subtotal, icono, total }) {
  if (!personas.length) return null;
  return (
    <div className="card">
      <div className="card-title">{titulo}</div>
      <div className="text-xs text-muted mb-2">{personas.length === 1 ? "1 persona" : `${personas.length} personas`}</div>
      {personas.map(r => (
        <div key={r.id} className="list-item">
          <div className="li-icon"><Ic e={icono} /></div>
          <div className="li-body"><div className="li-title">{r.nombre}</div><div className="li-sub">{comoSale(r)}</div>
            {r.quizaEnLaHoja && <div className="li-sub">En la raya de Excel viene un pago de {fmt(r.quizaEnLaHoja.ganado)} a “{r.quizaEnLaHoja.nombre}”: falta decir si es la misma persona.</div>}
            {r.pagado > 0 && <div className="li-sub">{r.falta > 0 ? `Ya se le dieron ${fmt(r.pagado)}: faltan ${fmt(r.falta)}` : "Ya se le pagó"}</div>}</div>
          <div className="li-right"><div className="li-val">{fmt(r.total)}</div></div>
        </div>
      ))}
      <div className="flex-b" style={{ paddingTop: 10, borderTop: "1px solid var(--border)", marginTop: 6 }}><span className="font-bold">{subtotal}</span><span className="font-bold">{fmt(total)}</span></div>
    </div>
  );
}

export function ProyeccionSemanal({ incrustado, data, onClose }) {
  const p = calcProyeccionSemanal(data);

  return (
    <div>
      {!incrustado && (<div className="top-bar">
        <button className="btn-ghost" onClick={onClose}>‹</button>
        <h2>Semana</h2>
      </div>)}
      <div className={incrustado ? undefined : "section-pad"}>
        <div className="card" style={{ background: "rgba(245,166,35,.08)", border: "1px solid rgba(245,166,35,.3)" }}>
          <div className="stat-label">{p.estimado ? "Total estimado para la semana" : "Total de la semana"}</div>
          <div style={{ fontSize: 32, fontWeight: 800, fontFamily: "'Plus Jakarta Sans',sans-serif", color: "var(--gold)" }}>{fmt(p.total)}</div>
          <div className="text-xs text-muted mt-1">Pago al personal de la semana {periodoCorto(p.desde, p.hasta)}: lo que ya está registrado{p.estimado ? " y, de los días que faltan por registrar, el sueldo de cada quien. Es una estimación para planear el dinero" : ""}. Lo que le corresponde a cada quien se ve en Pagos al personal.</div>
          {p.pagado > 0 && <div className="text-sm mt-2">Ya se pagaron <b>{fmt(p.pagado)}</b>{p.enLaRaya > 0 ? " (con la raya de Excel)" : ""}{p.descuentos > 0 ? ` y ${fmt(p.descuentos)} se quedan de sus abonos y retenciones` : ""}: {p.falta > 0 ? <>faltan <b>{fmt(p.falta)}</b>{p.porRegistrar.length > 0 ? `, con lo que está por registrar (${diasConNombre(p.porRegistrar)})` : ""}</> : "no falta nada"}.</div>}
          {p.sinDecir > 0 && <div className="text-xs text-muted mt-1">De lo pagado, {fmt(p.sinDecir)} son de personas de la raya de quien falta decir quién es (Importar documentos): por eso abajo pueden salir sin su pago.</div>}
        </div>

        <GenteDeLaSemana personas={p.personas.filter(r => r.clase === "trabajador")} titulo="Rayas de trabajadores" subtotal="Subtotal rayas" icono="👷" total={p.trabajadores} />
        <GenteDeLaSemana personas={p.personas.filter(r => r.clase === "encargado")} titulo="Sueldo de encargados" subtotal="Subtotal encargados" icono="🧰" total={p.encargados} />
        {p.cuadrillas.corresponde > 0 && (
          <div className="card">
            <div className="card-title">Cuadrillas y temporales</div>
            <div className="flex-b text-sm"><span>Lo registrado de esta semana</span><b>{fmt(p.cuadrillas.corresponde)}</b></div>
            {p.cuadrillas.entregado > 0 && <div className="flex-b text-sm"><span>Ya se entregaron</span><span>{fmt(p.cuadrillas.entregado)}</span></div>}
            <div className="flex-b text-sm"><span>Falta por entregar</span><b>{fmt(p.cuadrillas.falta)}</b></div>
            <div className="text-xs text-muted mt-2">Va aparte del total de arriba. Se le entrega a cada responsable, en Pagos al personal.</div>
          </div>
        )}

        {p.sinEstimar.length > 0 && (
          <div className="card" style={{ borderColor: "var(--gold)" }}>
            <div className="card-title">No se puede estimar</div>
            {p.sinEstimar.map(x => <div key={x.id} className="text-sm" style={{ padding: "3px 0" }}>{x.nombre} <span className="text-xs text-muted">· {x.porque}</span></div>)}
            <div className="text-xs text-muted mt-2">No se suma como cero: lo suyo hay que considerarlo aparte.</div>
          </div>
        )}

        {p.deuda.total > 0 && (
          <div className="card">
            <div className="card-title">Deuda con proveedores</div>
            <div className="text-xs text-muted mb-2">Esto no es un pago obligado de la semana{p.deuda.dinero > 0 ? ", pero conviene tenerlo presente" : ""}. {conQueSePaga(p.deuda)}</div>
            <div className="flex-b">
              <span className="text-sm">Lo que se debe en total</span>
              <span className="font-bold" style={{ color: p.deuda.dinero > 0 ? "var(--red)" : "var(--gold)" }}>{fmt(p.deuda.total)}</span>
            </div>
          </div>
        )}

        {p.comprasPendientes > 0 && (
          <div className="alert alert-gold">
            <span className="alert-icon"><Ic e="🛒" /></span>
            <div className="alert-body"><div className="alert-title">{p.comprasPendientes}{enPlural(" [orden|órdenes] de compra pendiente(s)", p.comprasPendientes)}</div><div className="alert-desc">Revisa la sección de compras para ver montos</div></div>
          </div>
        )}

        {!(p.cuadrillas.corresponde > 0) && <div className="text-xs text-muted" style={{ textAlign: "center", padding: "8px 0" }}>
          Las cuadrillas eventuales se pagan por lo que se registre de cada día: esta semana no hay nada de ellas.
        </div>}
      </div>
    </div>
  );
}

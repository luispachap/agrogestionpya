// La pantalla «ExportarContPAQi» y lo que sólo ella usa. Salió de App.jsx TAL CUAL (etapa 3 de docs/PARTIR-APP.md): se baja hasta
// que se abre (src/perezosa.jsx). Lo que comparte con otras pantallas lo trae de ../piezas.jsx.
import { porQue } from "../porQue.js";
import { avisar } from "../avisar.js";
import { useState } from "react";
import { exportarPolizas } from "../excelLoader";
import { Ic } from "../icons.jsx";
import { fmt } from "../calculos";
import { movimientosContables, CUENTAS_NUEVAS, NOMBRE_DE_POLIZA } from "../polizas.js";
import { today, vendidoDe, gastadoDe, dineroDe } from "../piezas.jsx";

/* ════════════ EXPORTAR PÓLIZAS A CONTPAQi ════════════ */
/* Mapea los movimientos de la app (ventas, gastos, compras, mano de obra, pagos y préstamos; src/polizas.js)
   a pólizas de diario para importar en ContPAQi. El cultivo va como centro de
   costos. El usuario define una vez las cuentas contables de su catálogo. */
function ExportarContPAQi({ data, upd, add, session, onClose }) {
  // El mapeo de cuentas se guarda como un registro único en la colección "config_contpaqi"
  const cfgExist = (data.config_contpaqi || [])[0];
  const [cfg, setCfg] = useState(cfgExist || {
    id: "cfg_contpaqi",
    cuentaEgresos: "", cuentaIngresos: "", cuentaManoObra: "",
    contraEgresos: "", contraIngresos: "", contraManoObra: "",
  });
  const [desde, setDesde] = useState("");
  const [hasta, setHasta] = useState(today());
  const [resultado, setResultado] = useState(null);

  const guardarCfg = () => {
    if (cfgExist) upd("config_contpaqi", cfg);
    else add("config_contpaqi", cfg);
    avisar("Cuentas guardadas. Se usarán en las próximas exportaciones.");
  };

  // Lo que va lo decide src/polizas.js, con las mismas listas que Finanzas.
  const armar = (d, h, dinero = dineroDe(data)) => movimientosContables({ vendido: vendidoDe(data), gastado: gastadoDe(data), regresaron: data.ivaRegresado, actividades: data.actividadesContables || data.actividades || [], dinero: dinero.movs, fiados: dinero.fiados, parcelas: data.parcelas || [], siembras: data.siembras || [] }, cfg, { desde: d, hasta: h });
  const exportar = async () => {
    const { movimientos, por, fuera } = armar(desde || "2000-01-01", hasta || today());
    if (movimientos.length === 0) { avisar("No hay movimientos en ese rango de fechas."); return; }
    try { setResultado({ ...(await exportarPolizas(movimientos, { nombreEmpresa: "Agroselectos P&A" })), por, fuera }); }
    catch (e) { avisar(navigator.onLine === false ? "Para armar el Excel por primera vez hace falta señal." : "No se pudo armar el Excel: " + porQue(e)); }
  };

  const faltanCuentas = !cfg.cuentaEgresos && !cfg.cuentaIngresos && !cfg.cuentaManoObra;

  return (
    <div>
      <div className="top-bar">
        {onClose && <button className="btn-ghost" onClick={onClose}>‹</button>}
        <h2>Exportar a ContPAQi</h2>
      </div>
      <div className="section-pad">
        <div className="text-xs text-muted mb-3" style={{ paddingLeft: 4 }}>
          Genera un Excel con pólizas de diario (una por día) para importar en ContPAQi. El cultivo va como centro de costos.
        </div>

        <div className="card">
          <div className="card-title">1. Cuentas de tu catálogo</div>
          <div className="text-xs text-muted mb-3">Escribe los números de cuenta de ContPAQi (sin guiones). Se guardan para la próxima vez.</div>
          <div className="form-group"><label className="form-label">Cuenta de gastos/egresos (cargo)</label><input className="inp" placeholder="Ej: 6000000000" value={cfg.cuentaEgresos} onChange={e => setCfg(c => ({ ...c, cuentaEgresos: e.target.value }))} /></div>
          <div className="form-group"><label className="form-label">Contracuenta de egresos (abono: banco/caja/proveedores)</label><input className="inp" placeholder="Ej: 1110000000" value={cfg.contraEgresos} onChange={e => setCfg(c => ({ ...c, contraEgresos: e.target.value }))} /></div>
          <div className="divider" />
          <div className="form-group"><label className="form-label">Cuenta de ingresos/ventas (abono)</label><input className="inp" placeholder="Ej: 4000000000" value={cfg.cuentaIngresos} onChange={e => setCfg(c => ({ ...c, cuentaIngresos: e.target.value }))} /></div>
          <div className="form-group"><label className="form-label">Contracuenta de ingresos (cargo: banco/clientes)</label><input className="inp" placeholder="Ej: 1120000000" value={cfg.contraIngresos} onChange={e => setCfg(c => ({ ...c, contraIngresos: e.target.value }))} /></div>
          <div className="divider" />
          <div className="form-group"><label className="form-label">Cuenta de mano de obra (cargo)</label><input className="inp" placeholder="Ej: 6000000100" value={cfg.cuentaManoObra} onChange={e => setCfg(c => ({ ...c, cuentaManoObra: e.target.value }))} /></div>
          <div className="form-group"><label className="form-label">Contracuenta de mano de obra (abono: sueldos por pagar)</label><input className="inp" placeholder="Ej: 2110000000" value={cfg.contraManoObra} onChange={e => setCfg(c => ({ ...c, contraManoObra: e.target.value }))} /></div>
          {CUENTAS_NUEVAS.map(c => <div key={c.cuenta}>
            <div className="divider" />
            <div className="form-group"><label className="form-label" htmlFor={`cp-${c.cuenta}`}>{c.tCuenta}</label><input id={`cp-${c.cuenta}`} className="inp" value={cfg[c.cuenta] || ""} onChange={e => setCfg(x => ({ ...x, [c.cuenta]: e.target.value }))} /></div>
            {c.contra && <div className="form-group"><label className="form-label" htmlFor={`cp-${c.contra}`}>{c.tContra}</label><input id={`cp-${c.contra}`} className="inp" value={cfg[c.contra] || ""} onChange={e => setCfg(x => ({ ...x, [c.contra]: e.target.value }))} /></div>}
            <div className="text-xs text-muted" style={{ margin: "-6px 0 10px" }}>{c.ayuda}</div>
          </div>)}
          <button className="btn btn-outline" onClick={guardarCfg}>Guardar cuentas</button>
        </div>

        <div className="card">
          <div className="card-title">2. Periodo a exportar</div>
          <div className="inp-row">
            <div className="form-group" style={{ flex: 1 }}><label className="form-label">Desde</label><input type="date" className="inp" value={desde} onChange={e => setDesde(e.target.value)} /></div>
            <div className="form-group" style={{ flex: 1 }}><label className="form-label">Hasta</label><input type="date" className="inp" value={hasta} onChange={e => setHasta(e.target.value)} max={today()} /></div>
          </div>
          {faltanCuentas && <div className="text-xs" style={{ color: "var(--gold)", marginBottom: 8 }}><Ic e="⚠️" /> Define al menos una cuenta arriba para que las pólizas salgan completas.</div>}
          <button className="btn btn-accent" style={{ width: "100%" }} onClick={exportar}><Ic e="📥" /> Generar Excel de pólizas</button>
        </div>

        {resultado && (
          <div className="card" style={{ background: "rgba(228,178,63,.08)", border: "1px solid rgba(228,178,63,.25)" }}>
            <div className="text-sm" style={{ color: "var(--safe)", fontWeight: 700 }}>✓ Excel generado</div>
            <div className="text-sm text-muted mt-1">{resultado.polizas} pólizas · {resultado.movimientos} movimientos. Revísalo antes de importar a ContPAQi.</div>
            <div className="text-xs text-muted mt-2" aria-label="Qué lleva el archivo">{Object.entries(resultado.por).map(([t, x]) => `${NOMBRE_DE_POLIZA[t]} ${fmt(x.monto)}`).join(" · ")}.</div>
            {resultado.fuera.length > 0 && <div className="text-xs mt-1" style={{ color: "var(--gold)" }}>No va en el archivo: {resultado.fuera.map(x => `${x.que}, ${fmt(x.monto)}`).join("; ")}. Regístralo tú si te toca.</div>}
          </div>
        )}

        <div className="card" style={{ background: "rgba(96,165,250,.05)", border: "1px solid rgba(96,165,250,.2)" }}>
          <div className="text-xs text-muted"><Ic e="💡" /> Cada movimiento genera dos líneas (cargo y abono) para que la póliza cuadre. Revisa el Excel y ajústalo a tu catálogo antes de importarlo. La estructura exacta de importación puede variar según tu versión de ContPAQi.</div>
        </div>
      </div>
    </div>
  );
}

export default ExportarContPAQi;

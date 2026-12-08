// La pantalla «ExportarContPAQi» y lo que sólo ella usa. Salió de App.jsx TAL CUAL (etapa 3 de docs/PARTIR-APP.md): se baja hasta
// que se abre (src/perezosa.jsx). Lo que comparte con otras pantallas lo trae de ../piezas.jsx.
import { avisar } from "../avisar.js";
import { useState } from "react";
import { partesDe } from "../ciclos.js";
import { exportarPolizas } from "../excelLoader";
import { Ic } from "../icons.jsx";
import { repartirDinero, delRancho } from "../calculos";
import { today } from "../piezas.jsx";

/* ════════════ EXPORTAR PÓLIZAS A CONTPAQi ════════════ */
/* Mapea los movimientos de la app (egresos, ingresos, costos de mano de obra)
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

  // El centro de costos es el cultivo del ciclo que tenía la parcela ESE DÍA (src/ciclos.js), no la etiqueta de la parcela:
  // con la etiqueta, el ajo de una temporada y el maíz de la siguiente salían en el mismo centro (el error del Excel). Si ese
  // día la parcela tenía dos ciclos, el importe se parte entre los dos (en centavos, la suma exacta). Una parcela que nunca
  // ha tenido un ciclo registrado usa su cultivo anotado.
  const porCultivo = (r, monto) => {
    const p = (data.parcelas || []).find(x => x.id === r.parcelaId);
    const partes = r.parcelaId ? partesDe({ parcelaId: r.parcelaId, fecha: r.fecha, siembraId: r.siembraId }, data.siembras || []) : [];
    if (partes.length <= 1) return [{ cultivo: partes[0]?.siembra.cultivoNombre || p?.cultivo || "", monto }];
    const montos = repartirDinero(monto, partes.map(x => x.parte));
    return partes.map((x, i) => ({ cultivo: x.siembra.cultivoNombre || "", monto: montos[i] }));
  };

  const exportar = async () => {
    const d = desde || "2000-01-01";
    const h = hasta || today();
    const enRango = f => f && f >= d && f <= h;
    const movimientos = [];

    // Egresos
    delRancho(data.egresos).filter(e => enRango(e.fecha)).forEach(e => porCultivo(e, e.monto).forEach(x => {
      movimientos.push({
        fecha: e.fecha, tipo: "egreso", concepto: e.concepto || "Egreso",
        monto: x.monto, cuenta: cfg.cuentaEgresos, contracuenta: cfg.contraEgresos,
        cultivo: x.cultivo, referencia: e.proveedor || "",
      });
    }));
    // Ingresos
    delRancho(data.ingresos).filter(g => enRango(g.fecha)).forEach(g => porCultivo(g, g.monto).forEach(x => {
      movimientos.push({
        fecha: g.fecha, tipo: "ingreso", concepto: g.concepto || "Ingreso",
        monto: x.monto, cuenta: cfg.cuentaIngresos, contracuenta: cfg.contraIngresos,
        cultivo: x.cultivo, referencia: g.cliente || "",
      });
    }));
    // Costos de mano de obra (de las actividades)
    (data.actividadesContables || data.actividades || []).filter(a => enRango(a.fecha)).forEach(a => {
      const mo = parseFloat(a.costoMO) || 0;
      if (mo <= 0) return;
      const partes = a.esBodega ? [{ cultivo: a.cultivoBodega === "__general__" ? "" : a.cultivoBodega || "", monto: mo }] : porCultivo(a, mo);
      partes.forEach(x => movimientos.push({
        fecha: a.fecha, tipo: "costoMO", concepto: `Mano de obra: ${a.tipo || "actividad"}`,
        monto: x.monto, cuenta: cfg.cuentaManoObra, contracuenta: cfg.contraManoObra,
        cultivo: x.cultivo, referencia: "",
      }));
    });

    if (movimientos.length === 0) { avisar("No hay movimientos en ese rango de fechas."); return; }
    try { setResultado(await exportarPolizas(movimientos, { nombreEmpresa: "Agroselectos P&A" })); }
    catch (e) { avisar(navigator.onLine === false ? "Para armar el Excel por primera vez hace falta señal." : "No se pudo armar el Excel: " + (e?.message || e)); }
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

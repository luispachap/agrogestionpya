// La pantalla «PanelFinanciero» y lo que sólo ella usa. Salió de App.jsx TAL CUAL (etapa 3 de docs/PARTIR-APP.md): se baja hasta
// que se abre (src/perezosa.jsx). Lo que comparte con otras pantallas lo trae de ../piezas.jsx.
import { useMemo } from "react";
import { Ic } from "../icons.jsx";
import { fmt, sumarDinero, mesLocal } from "../calculos";
import { seComparaCon } from "../vigilancia.js";
import { costoDe, ingresosDe, empiezanLosRegistros, today, nombreSiembra, reporteSiembra, ResultadoDelAnio } from "../piezas.jsx";

const MESES_LARGOS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

function PanelFinanciero({ incrustado, data, onClose }) {
  // El mes y el año se deciden con la hora del rancho (`today`/`mesLocal`), nunca con toISOString().
  const hoy = today(), mesAct = mesLocal(), anioAtras = String(+mesAct.slice(0, 4) - 1);
  const mesAtras = `${anioAtras}${mesAct.slice(4)}`;
  // Este mes contra el MISMO mes del año pasado, del día 1 al mismo día. Un rancho es estacional: contra el mes anterior
  // salían alarmas falsas («650 % más que el mes pasado»), y las alarmas falsas enseñan a ignorar las alarmas.
  const diaAtras = (() => { const d = `${anioAtras}-${hoy.slice(5)}`; return d.endsWith("-02-29") ? `${anioAtras}-02-28` : d; })();
  const ahora = useMemo(() => costoDe(data, { desde: `${mesAct}-01`, hasta: hoy }), [data, mesAct, hoy]);
  const antes = useMemo(() => costoDe(data, { desde: `${mesAtras}-01`, hasta: diaAtras }), [data, mesAtras, diaAtras]);
  // Hay con qué comparar sólo si la app ya tenía lo del rancho al empezar ese mes (`seComparaCon`, vigilancia.js): si los
  // registros empiezan el 29, «del 1 al 23» daba cero y todo lo de este año salía como «más que el año pasado» (23 dic).
  const desdeCuando = empiezanLosRegistros(data), hayAntes = seComparaCon(mesAtras, desdeCuando);
  const iAct = ingresosDe(data, `${mesAct}-01`, hoy), iAntes = ingresosDe(data, `${mesAtras}-01`, diaAtras);
  const dif = sumarDinero(ahora.rancho, -antes.rancho), pct = antes.rancho > 0 ? Math.round((dif / antes.rancho) * 100) : null;
  const nombreMes = (m) => `${MESES_LARGOS[+m.slice(5, 7) - 1]} de ${m.slice(0, 4)}`;

  // Cada cultivo activo con lo de SU ciclo (`reporteSiembra`): antes se sumaba todo lo de la parcela desde siempre.
  const activas = (data.siembras || []).filter(s => s.estado === "activa");
  const inversionEnCurso = activas.map(s => { const rep = reporteSiembra(data, s.id) || { total: 0, ingresoTotal: 0 }; return { siembra: s, parcela: data.parcelas.find(x => x.id === s.parcelaId), invertido: rep.total, ingreso: rep.ingresoTotal }; });
  const parcelasAlerta = inversionEnCurso.filter(x => x.siembra.presupuesto > 0 && x.invertido > x.siembra.presupuesto).map(x => ({ ...x, gastado: x.invertido, presupuesto: x.siembra.presupuesto, exceso: x.invertido - x.siembra.presupuesto }));
  const totalInvertido = sumarDinero(inversionEnCurso.map(x => x.invertido));

  return (
    <div>
      {!incrustado && (<div className="top-bar">
        <button className="btn-ghost" onClick={onClose}>‹</button>
        <h2>¿Cómo vamos?</h2>
      </div>)}
      <div className={incrustado ? undefined : "section-pad"}>
        <ResultadoDelAnio data={data} />

        <div className="card">
          <div className="card-title">Este mes contra el mismo mes del año pasado</div>
          <div className="text-xs text-muted mb-2">Del 1 al {+hoy.slice(8)} de cada mes. Contra el mes anterior no se compara: en un rancho el trabajo va por temporada.</div>
          <div className="flex-b" style={{ padding: "6px 0" }}>
            <span className="text-sm">Costos y gastos de {nombreMes(mesAct)}</span>
            <span className="font-bold">{fmt(ahora.rancho)}</span>
          </div>
          {hayAntes ? <>
            <div className="flex-b" style={{ padding: "6px 0" }}>
              <span className="text-sm">Costos y gastos de {nombreMes(mesAtras)}</span>
              <span className="text-muted">{fmt(antes.rancho)}</span>
            </div>
            {dif !== 0 && <div className={`alert alert-${dif > 0 ? "gold" : "green"}`} style={{ marginTop: 8 }}>
              <span className="alert-icon"><Ic e={dif > 0 ? "📈" : "📉"} /></span>
              <div className="alert-body"><div className="alert-desc">{fmt(Math.abs(dif))} {dif > 0 ? "más" : "menos"} que en {nombreMes(mesAtras)}{pct !== null ? ` (${Math.abs(pct)} %)` : ""}.</div></div>
            </div>}
          </> : <div className="text-sm text-muted" style={{ padding: "6px 0" }}>Todavía no hay con qué comparar: {desdeCuando ? `la app tiene lo del rancho desde el ${+desdeCuando.slice(8)} de ${nombreMes(desdeCuando)}` : `no hay registros de ${nombreMes(mesAtras)}`}.</div>}
          <div className="flex-b" style={{ padding: "6px 0", borderTop: "1px solid var(--border)", marginTop: 6 }}>
            <span className="text-sm">Ingresos de {nombreMes(mesAct)}</span>
            <span className="font-bold" style={{ color: "var(--safe)" }}>{fmt(iAct)}</span>
          </div>
          {hayAntes && <div className="flex-b" style={{ padding: "6px 0" }}><span className="text-sm">Ingresos de {nombreMes(mesAtras)}</span><span className="text-muted">{fmt(iAntes)}</span></div>}
        </div>

        {/* Parcelas pasadas de presupuesto */}
        {parcelasAlerta.length > 0 && (
          <div className="card">
            <div className="card-title">Parcelas pasadas de presupuesto</div>
            {parcelasAlerta.map(x => (
              <div key={x.siembra.id} className="list-item">
                <div className="li-icon" style={{ background: "rgba(224,90,90,.12)" }}><Ic e={x.parcela?.emoji || "🌱"} /></div>
                <div className="li-body">
                  <div className="li-title">{nombreSiembra(x.siembra)} · {x.parcela?.nombre || "parcela que ya no está"}</div>
                  <div className="li-sub">Presupuesto {fmt(x.presupuesto)} · gastado {fmt(x.gastado)}</div>
                </div>
                <div className="li-right"><div className="li-val" style={{ color: "var(--red)" }}>+{fmt(x.exceso)}</div></div>
              </div>
            ))}
          </div>
        )}

        {/* Inversión en cultivos en curso */}
        <div className="card">
          <div className="card-title">Invertido en cultivos sin cosechar</div>
          <div className="text-xs text-muted mb-2">Costo directo de cada ciclo activo, desde su siembra (lo de ciclos anteriores de la misma parcela no cuenta aquí).</div>
          {inversionEnCurso.length === 0 && <div className="text-muted text-sm">No hay cultivos activos</div>}
          {inversionEnCurso.map(x => (
            <div key={x.siembra.id} className="list-item">
              <div className="li-icon"><Ic e={x.parcela?.emoji || "🌱"} /></div>
              <div className="li-body">
                <div className="li-title">{nombreSiembra(x.siembra)}</div>
                <div className="li-sub">{x.parcela?.nombre}</div>
              </div>
              <div className="li-right"><div className="li-val">{fmt(x.invertido)}</div></div>
            </div>
          ))}
          {inversionEnCurso.length > 0 && (
            <div className="flex-b" style={{ paddingTop: 10, borderTop: "2px solid var(--accent)", marginTop: 8 }}>
              <span className="font-bold">Total comprometido</span>
              <span className="font-bold text-accent">{fmt(totalInvertido)}</span>
            </div>
          )}
        </div>

        {/* Proyección simple por cultivo activo */}
        <div className="card">
          <div className="card-title">¿Van a dar ganancia?</div>
          <div className="text-xs text-muted mb-2">Comparación de lo invertido contra lo que ya se ha vendido de cada cultivo activo.</div>
          {inversionEnCurso.map(x => {
            const dif = x.ingreso - x.invertido;
            return (
              <div key={x.siembra.id} className="list-item">
                <div className="li-icon"><Ic e={dif >= 0 ? "✅" : "⏳"} /></div>
                <div className="li-body">
                  <div className="li-title">{nombreSiembra(x.siembra)}</div>
                  <div className="li-sub">{dif >= 0 ? "Ya cubrió la inversión" : `Falta vender ${fmt(Math.abs(dif))} para cubrir`}</div>
                </div>
              </div>
            );
          })}
          {inversionEnCurso.length === 0 && <div className="text-muted text-sm">Sin cultivos activos para proyectar</div>}
        </div>
      </div>
    </div>
  );
}

export default PanelFinanciero;

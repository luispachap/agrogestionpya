// La pantalla «PanelFinanciero» y lo que sólo ella usa. Salió de App.jsx TAL CUAL (etapa 3 de docs/PARTIR-APP.md): se baja hasta
// que se abre (src/perezosa.jsx). Lo que comparte con otras pantallas lo trae de ../piezas.jsx.
import { useMemo } from "react";
import { Ic } from "../icons.jsx";
import { fmt, sumarDinero, mesLocal } from "../calculos";
import { seComparaCon } from "../vigilancia.js";
import { porCiclo } from "../porCiclo.js";
import { costoDe, ingresosDe, empiezanLosRegistros, today, nombreSiembra, nombreDeSiembra, reporteSiembra, ResultadoDelAnio, useCiclosDelRancho } from "../piezas.jsx";

const MESES_LARGOS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

function PanelFinanciero({ incrustado, data, rol, onClose }) {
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

  // Lo que está en la tierra, por CICLO y con la misma cuenta que Finanzas → Resultados (`useCiclosDelRancho`): lo de sus
  // parcelas y también lo de la bodega (la semilla) o sin parcela. Antes era una lista de parcelas sueltas y no sumaba lo mismo.
  const R = useCiclosDelRancho(data), activas = (data.siembras || []).filter(s => s.estado === "activa"), nombreParcela = (id) => (data.parcelas || []).find(x => x.id === id)?.nombre || "parcela que ya no está";
  const enLaTierra = useMemo(() => {
    const m = new Map(), { siembras, cicloDe } = porCiclo(data);
    for (const s of siembras.filter(x => x.estado === "activa")) {
      const ciclo = R.ciclos.find(x => x.clave === cicloDe.get(s.id)?.clave) || null, k = ciclo?.clave || nombreSiembra(s);
      if (!m.has(k)) m.set(k, { k, nombre: ciclo?.nombre || nombreSiembra(s), ciclo, ids: new Set() });
      m.get(k).ids.add(s.parcelaId);
    }
    // Las parcelas donde está sembrado, una por una; lo demás del ciclo (trabajos sueltos en otras, la semilla en la bodega), junto.
    return [...m.values()].map(g => { const de = (id) => g.ciclo?.parcelas.find(p => p.parcelaId === id)?.costo || 0, parcelas = [...g.ids].map(id => ({ id, costo: de(id) })).sort((a, b) => b.costo - a.costo);
      const invertido = g.ciclo?.costo || 0, otras = sumarDinero((g.ciclo?.parcelas || []).filter(p => !g.ids.has(p.parcelaId)).map(p => p.costo));
      return { ...g, invertido, ingreso: g.ciclo?.ingresos || 0, parcelas, otras, sinParcela: sumarDinero(invertido, -otras, -sumarDinero(parcelas.map(p => p.costo))) }; }).sort((a, b) => b.invertido - a.invertido);
  }, [R, data]);
  const parcelasAlerta = activas.filter(s => s.presupuesto > 0).map(s => ({ siembra: s, gastado: reporteSiembra(data, s.id)?.total || 0, presupuesto: s.presupuesto })).filter(x => x.gastado > x.presupuesto).map(x => ({ ...x, parcela: (data.parcelas || []).find(p => p.id === x.siembra.parcelaId), exceso: sumarDinero(x.gastado, -x.presupuesto) }));
  const totalInvertido = sumarDinero(enLaTierra.map(x => x.invertido));

  return (
    <div>
      {!incrustado && (<div className="top-bar">
        <button className="btn-ghost" onClick={onClose}>‹</button>
        <h2>¿Cómo vamos?</h2>
      </div>)}
      <div className={incrustado ? undefined : "section-pad"}>
        <ResultadoDelAnio data={data} rol={rol} />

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
                  <div className="li-title">{nombreDeSiembra(data, x.siembra)} · {x.parcela?.nombre || "parcela que ya no está"}</div>
                  <div className="li-sub">Presupuesto {fmt(x.presupuesto)} · gastado {fmt(x.gastado)}</div>
                </div>
                <div className="li-right"><div className="li-val" style={{ color: "var(--red)" }}>+{fmt(x.exceso)}</div></div>
              </div>
            ))}
          </div>
        )}

        {/* Lo invertido en lo que está en la tierra, y cuánto falta vender para cubrirlo */}
        <div className="card" aria-label="Invertido en cultivos sin cosechar">
          <div className="card-title">Invertido en cultivos sin cosechar</div>
          <div className="text-xs text-muted mb-2">Costo directo de cada ciclo que sigue en la tierra, con la preparación y la semilla. Es la misma cifra que en Finanzas → Resultados por ciclo.</div>
          {enLaTierra.length === 0 && <div className="text-muted text-sm">No hay cultivos en la tierra</div>}
          {enLaTierra.map(x => { const falta = sumarDinero(x.invertido, -x.ingreso);
            return <div key={x.k} style={{ padding: "8px 0", borderBottom: "1px solid var(--border-soft)" }}>
              <div className="flex-b" style={{ gap: 10 }}><span className="font-bold" style={{ minWidth: 0 }}>{x.nombre}</span><span className="font-bold" style={{ flex: "0 0 auto" }}>{fmt(x.invertido)}</span></div>
              {x.parcelas.map(p => <div key={p.id} className="flex-b text-xs text-muted" style={{ padding: "1px 0 1px 12px", gap: 10 }}><span style={{ minWidth: 0 }}>{nombreParcela(p.id)}</span><span>{fmt(p.costo)}</span></div>)}
              {x.otras > 0 && <div className="flex-b text-xs text-muted" style={{ padding: "1px 0 1px 12px", gap: 10 }}><span style={{ minWidth: 0 }}>Trabajos sueltos en otras parcelas</span><span>{fmt(x.otras)}</span></div>}
              {x.sinParcela > 0 && <div className="flex-b text-xs text-muted" style={{ padding: "1px 0 1px 12px", gap: 10 }}><span style={{ minWidth: 0 }}>En la bodega (semilla) o sin parcela dicha</span><span>{fmt(x.sinParcela)}</span></div>}
              <div className="text-xs" style={{ marginTop: 3, color: falta > 0 ? "var(--gold)" : "var(--safe)" }}>{falta > 0 ? `${x.ingreso > 0 ? `Vendido ${fmt(x.ingreso)}. ` : ""}Falta vender ${fmt(falta)} para cubrirlo` : `Vendido ${fmt(x.ingreso)}: ya cubrió lo invertido`}</div>
            </div>; })}
          {enLaTierra.length > 1 && (
            <div className="flex-b" style={{ paddingTop: 10, borderTop: "2px solid var(--accent)", marginTop: 8 }}>
              <span className="font-bold">Total comprometido</span>
              <span className="font-bold text-accent">{fmt(totalInvertido)}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default PanelFinanciero;

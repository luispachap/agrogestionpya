// La pantalla «AlDia» y lo que sólo ella usa. Salió de App.jsx TAL CUAL (etapa 3 de docs/PARTIR-APP.md): se baja hasta
// que se abre (src/perezosa.jsx). Lo que comparte con otras pantallas lo trae de ../piezas.jsx.
import { useMemo, useState } from "react";
import { alcanzaPara, loQueHayQuePagar, rutinasDelRancho, contraElAnoPasado } from "../vigilancia.js";
import { mesLocal, nombreDelProveedor } from "../calculos";
import { normalizarNombre, today, costoDe, ingresosDe, empiezanLosRegistros, calcProyeccionSemanal } from "../piezas.jsx";
import { aguinaldoEn } from "../partes/aguinaldo.jsx";

/* ════════════ QUE EL DUEÑO SE ENTERE A TIEMPO ════════════ */
/* Tres cosas que salen de para qué existe este sistema: control interno en un
   negocio familiar. Que no se pierda dinero, que nadie mueva algo sin dejar
   rastro, y que Rodolfo se entere A TIEMPO — sin tener que creerle a nadie.

   Ninguna de las tres ordena nada. Informan, y la persona decide. */

function AlDia({ data, onClose }) {
  const [tab, setTab] = useState("alcanza");
  // Lo que la app ya sabe que se debe entra solo (la raya de la semana, el aguinaldo dicho, las deudas que se vencen). Se puede
  // quitar o cambiar.
  const [compromisos, setCompromisos] = useState(() => loQueHayQuePagar({ raya: calcProyeccionSemanal(data), eventos: data.eventos || [], aguinaldo: aguinaldoEn(data, today()), creditos: data.creditos || [], nombreDe: (c) => nombreDelProveedor(c, data.proveedores) }));

  // Las bolsas con su saldo: de los estados de cuenta confiables sale el
  // saldo del banco, con SU FECHA DE CORTE — de ahí, y sólo de ahí.
  const bolsasConSaldo = (data.bolsas || []).map(b => {
    const estados = (data.estados_cuenta || [])
      // Primero el que se subió diciendo de qué bolsa era; los de antes (sin bolsa dicha), por el nombre del banco en el de la bolsa.
      .filter(e => e.confiable && (e.bolsaId ? e.bolsaId === b.id : (normalizarNombre(e.banco || "") && normalizarNombre(b.nombre).includes(normalizarNombre(e.banco)))))
      .sort((a, c) => String(c.periodo).localeCompare(String(a.periodo)));
    const ult = estados[0];
    const movs = ult?.movimientos || [];
    const alCorte = movs.length ? movs[movs.length - 1].fecha : null;
    // Sin estado de cuenta todavía, vale el saldo inicial capturado en el
    // arranque (con su fecha de corte). En cuanto haya un estado más
    // reciente que ese corte, manda el estado.
    const ini = b.saldoInicial;
    if (ini && (!ult || !alCorte || ini.fechaCorte > alCorte)) return { nombre: b.nombre, saldo: ini.monto, saldoAl: ini.fechaCorte };
    return {
      nombre: b.nombre,
      saldo: ult ? ult.saldoFinal : null,
      // La fecha del último movimiento del estado: de ahí sale el "saldo al día X".
      saldoAl: alCorte,
    };
  });

  const respuesta = alcanzaPara({
    bolsas: bolsasConSaldo,
    compromisos: compromisos.filter(c => parseFloat(c.monto) > 0).map(c => ({ ...c, monto: parseFloat(c.monto) })),
  });
  const rutinas = rutinasDelRancho({ data });
  // Contra el mismo mes del año pasado, TODO lo que costó el rancho (la cuenta del cierre: con la nómina, el almacén, las
  // máquinas) y todo lo que se vendió. Antes sólo comparaba los gastos capturados a mano y decía «$0» con la raya pagada.
  const { compGasto, compIngreso } = useMemo(() => {
    const mesAct = mesLocal(), mesAtras = `${+mesAct.slice(0, 4) - 1}${mesAct.slice(4)}`, desdeCuando = empiezanLosRegistros(data);
    const deLosDos = (cuenta) => [mesAtras, mesAct].map(m => ({ fecha: `${m}-01`, monto: cuenta(m) })).filter(x => x.monto !== 0);
    return { compGasto: contraElAnoPasado({ movimientos: deLosDos(m => costoDe(data, { mes: m }).rancho), desdeCuando }), compIngreso: contraElAnoPasado({ movimientos: deLosDos(m => ingresosDe(data, `${m}-01`, `${m}-31`)), desdeCuando }) };
  }, [data]);

  const colorRespuesta = { alcanza: "var(--safe)", falta: "var(--red)", "no sé tu saldo": "var(--gold)" };

  return (
    <div>
      <div className="top-bar">
        <button className="btn-ghost" onClick={onClose}>‹</button>
        <h2 style={{ flex: 1 }}>¿Alcanza?</h2>
      </div>
      <div className="tabs-pill">
        {[["alcanza", "¿Alcanza?"], ["dejo", `Dejó de aparecer${rutinas.dejaronDeAparecer.length ? ` (${rutinas.dejaronDeAparecer.length})` : ""}`], ["ano", "Contra el año pasado"]].map(([v, lb]) => (
          <button key={v} className={`tab-pill${tab === v ? " active" : ""}`} onClick={() => setTab(v)}>{lb}</button>
        ))}
      </div>

      {tab === "alcanza" && (
        <div className="section-pad">
          <div className="card" style={{ borderLeft: `3px solid ${colorRespuesta[respuesta.respuesta]}` }}>
            <div style={{ fontSize: 26, fontWeight: 800, color: colorRespuesta[respuesta.respuesta], textTransform: "uppercase" }}>
              {respuesta.respuesta}
            </div>
            <div className="text-sm text-muted mt-2">{respuesta.dice}</div>
          </div>

          <div className="card">
            <div className="card-title">De dónde salió cada saldo</div>
            {/* La letra chica va PEGADA a la respuesta. Un saldo de hace dos
                meses sigue siendo mejor que ninguno, pero no se disfraza de
                actual. */}
            {respuesta.detalle.length === 0 && <div className="text-sm text-muted">No hay bolsas registradas. Regístralas en Socios y bolsas, y sube el estado de cuenta del banco.</div>}
            {respuesta.detalle.map((d, i) => (
              <div key={i} className="text-sm" style={{ marginBottom: 4, color: d.sinSaldo || d.viejo ? "var(--gold)" : undefined }}>
                · {d.dice}
              </div>
            ))}
          </div>

          <div className="card ab">
            <div className="card-title">Qué hay que pagar</div>
            {compromisos.map((c, i) => (
              <div key={i} className="inp-row" style={{ marginBottom: 6, flexWrap: "wrap" }}>
                <input className="inp" style={{ flex: "1 1 160px" }} placeholder="¿Qué hay que pagar?" aria-label={`Qué hay que pagar ${i + 1}`} value={c.concepto} onChange={e => setCompromisos(cs => cs.map((x, j) => j === i ? { ...x, concepto: e.target.value } : x))} />
                <input type="number" className="inp" placeholder="$" aria-label={`Cuánto ${i + 1}`} style={{ flex: "1 1 90px", maxWidth: 160 }} value={c.monto}
                       onChange={e => setCompromisos(cs => cs.map((x, j) => j === i ? { ...x, monto: e.target.value } : x))} />
              </div>
            ))}
            <button className="btn-ghost text-xs" onClick={() => setCompromisos(cs => [...cs, { concepto: "", monto: "" }])}>+ Agregar otro</button>
          </div>
        </div>
      )}

      {tab === "dejo" && (
        <div className="section-pad">
          <div className="text-xs text-muted mb-3" style={{ paddingLeft: 4 }}>
            Una captura que truena se ve sola. La peligrosa es la que <b>dejó de hacerse</b> y
            nadie se enteró. Esto no supone por qué —puede estar descompuesto, prestado, o
            alguien dejó de anotar— sólo dice cuántos días lleva.
          </div>
          {rutinas.dejaronDeAparecer.length === 0 && rutinas.nunca.length === 0 && (
            <div className="text-muted text-sm" style={{ textAlign: "center", padding: "32px 0" }}>Todo lo que se captura de rutina está al día.</div>
          )}
          {rutinas.dejaronDeAparecer.map((f, i) => (
            <div key={i} className="card" style={{ padding: 12, borderLeft: "3px solid var(--gold)" }}>
              <div className="font-bold text-sm">{f.que}</div>
              <div className="text-xs text-muted mt-2">{f.dice}</div>
            </div>
          ))}
          {rutinas.nunca.length > 0 && (
            <div className="card" style={{ padding: 12 }}>
              <div className="card-title" style={{ marginBottom: 6 }}>Nunca se ha capturado</div>
              <div className="text-xs text-muted mb-2">
                Esto es distinto de "dejó de aparecer": es un problema de arranque, no de hoy.
              </div>
              {rutinas.nunca.map((f, i) => <div key={i} className="text-sm">· {f.que}</div>)}
            </div>
          )}
          {rutinas.alDia.length > 0 && (
            <div className="text-xs text-muted mt-3" style={{ paddingLeft: 4 }}>
              Al día: {rutinas.alDia.map(f => f.que).join(", ")}.
            </div>
          )}
        </div>
      )}

      {tab === "ano" && (
        <div className="section-pad">
          <div className="text-xs text-muted mb-3" style={{ paddingLeft: 4 }}>
            Se compara <b>agosto contra agosto</b>, no contra julio. Un rancho es estacional:
            comparar contra el mes pasado produce alarmas falsas, y las alarmas falsas enseñan
            a ignorar las alarmas. Es la misma cuenta del cierre de mes: con la nómina, no sólo los gastos capturados.
          </div>
          {[["Costos y gastos", compGasto], ["Ingresos", compIngreso]].map(([titulo, c]) => (
            <div key={titulo} className="card" style={{ borderLeft: `3px solid ${c.hayConQueComparar ? "var(--accent)" : "var(--muted)"}` }}>
              <div className="card-title">{titulo}</div>
              <div className="text-sm">{c.dice}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default AlDia;

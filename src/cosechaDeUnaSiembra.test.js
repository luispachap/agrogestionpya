// LO COSECHADO DE UNA SIEMBRA, UNA SOLA CIFRA (25 dic). Cosechas y Comparar variedades la contaban cada quien a su modo: en cuanto un corte decía de qué siembra era, Variedades dejaba fuera los
// cortes que no lo decían y los ajustes (y su costo por kilo salía otro); y con dos variedades en la misma parcela, un corte sin decir de cuál contaba completo en las dos. Cifras inventadas.
import { test } from "node:test";
import assert from "node:assert/strict";
import { reporteSiembra } from "./porCiclo.js";
import { cosechaPorTemporada, cosechadoDe, cosechaAnotada } from "./ciclos.js";
import { totalCosecha } from "./calculos.js";
import { normalizeData } from "./normalizar.js";

const siembra = (id, mas = {}) => ({ id, parcelaId: "p1", cultivoNombre: "Ajo", variedadNombre: id.toUpperCase(), fechaSiembra: "2026-09-01", fechaCosechaEstimada: "2027-04-30", estado: "activa", superficie: 3, ...mas });
const datos = (cosecha, siembras) => normalizeData({ parcelas: [{ id: "p1", nombre: "UNA", hectareas: 3 }], siembras, actividades: [], ingresos: [], eventos: [], cosechas: [{ id: "cos-p1", parcelaId: "p1", cultivo: "Ajo", unidad: "kg", registros: [], ajustes: [], usosSemilla: [], ...cosecha }],
  egresos: [{ id: "e1", fecha: "2026-11-01", concepto: "Riego", categoria: "servicios", monto: 2600, parcelaId: "p1" }] });
const enCosechas = (d) => cosechaPorTemporada({ cosecha: d.cosechas[0], siembras: d.siembras, parcelaId: "p1", hoy: "2026-12-25", costoEntre: (_a, _b, s) => reporteSiembra(d, s.id).total }), r = (id, cantidad, mas = {}) => ({ id, fecha: "2026-11-10", cantidad, unidad: "kg", ...mas });

test("cosechas_y_variedades_dicen_lo_mismo_de_una_siembra_aunque_un_corte_diga_de_cual_es_y_otro_no", () => {
  const d = datos({ registros: [r("a", 700, { siembraId: "garra" }), r("b", 650)], ajustes: [{ id: "aj", fecha: "2026-11-12", delta: -50, motivo: "tierra" }] }, [siembra("garra")]), v = reporteSiembra(d, "garra"), [t] = enCosechas(d);
  assert.deepEqual([v.cosechaTotal, t.cantidad, totalCosecha(d.cosechas[0])], [1300, 1300, 1300]); assert.deepEqual([v.costoPorUnidad, t.costoPorUnidad], [2, 2]);
});
test("con_dos_variedades_un_corte_que_no_dice_de_cual_es_se_reparte_y_no_se_cuenta_dos_veces", () => {
  const d = datos({ registros: [r("a", 300), r("b", 100, { siembraId: "garra" })], ajustes: [{ id: "aj", fecha: "2026-11-12", delta: -30, motivo: "tierra" }], usosSemilla: [{ id: "u", fecha: "2026-11-15", cantidad: 60, costoUnit: 2 }] }, [siembra("garra", { superficie: 2 }), siembra("frio", { superficie: 1 })]);
  const v = ["garra", "frio"].map(id => reporteSiembra(d, id)), t = enCosechas(d); assert.deepEqual(v.map(x => x.cosechaTotal), [280, 90], "según las hectáreas de cada una, como los costos"); assert.deepEqual(["garra", "frio"].map(id => t.find(x => x.id === id).cantidad), [280, 90]);
  assert.equal(v[0].cosechaTotal + v[1].cosechaTotal, totalCosecha(d.cosechas[0])); assert.deepEqual(v.map(x => x.semilla), [40, 20]);
});
test("un_corte_ligado_a_una_siembra_que_ya_no_esta_cuenta_por_su_fecha", () => { const d = datos({ registros: [r("a", 700, { siembraId: "la-que-se-borro" })] }, [siembra("garra")]); assert.deepEqual([reporteSiembra(d, "garra").cosechaTotal, enCosechas(d)[0].cantidad], [700, 700]); });
test("lo_de_otra_unidad_va_aparte_en_las_dos", () => { const d = datos({ registros: [r("a", 700), r("b", 40, { unidad: "cajas" })] }, [siembra("garra")]); assert.deepEqual(reporteSiembra(d, "garra").rendimiento, { kg: 700, cajas: 40 }); assert.deepEqual(cosechadoDe(d.cosechas[0], d.siembras[0], d.siembras), { cantidad: 700, semilla: 0, otras: { cajas: 40 } }); });
test("al_anotar_una_cosecha_no_se_escoge_de_cual_siembra_es_si_nadie_lo_dijo", () => {
  const uno = (mas) => cosechaAnotada({ cosechas: [], siembras: [siembra("garra"), siembra("frio")], parcelas: [{ id: "p1" }] }, { parcelaId: "p1", cantidad: 10, unidad: "kilos", fecha: "2026-11-10", ...mas }).registro.registros[0]; assert.equal(uno({}).siembraId, ""); assert.equal(uno({ siembraId: "frio" }).siembraId, "frio");
});

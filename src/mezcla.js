// LA MEZCLA POR TANQUE (de los programas de registro de aspersiones: «cuánto le pongo a cada tanque»).
// Con la capacidad del tanque y los litros de agua por hectárea sale cuántas hectáreas cubre un tanque, cuántos tanques
// son y cuánto de cada producto va en cada uno (y en el último, que casi nunca va lleno). Sólo hace la cuenta: no
// cambia la dosis ni lo que se descuenta del almacén, y sin los dos datos no dice nada (no supone el gasto de agua).
const num = (v) => { if (v === null || v === undefined || v === "") return null; const x = Number(String(v).replace(",", ".")); return Number.isFinite(x) ? x : null; };
const r2 = (x) => Math.round(x * 100) / 100;

export function mezclaPorTanque({ superficie, tanqueL, aguaLHa, productos = [] } = {}) {
  const ha = num(superficie), t = num(tanqueL), a = num(aguaLHa);
  if (!(t > 0) || !(a > 0)) return { ok: false, dice: "Faltan los litros del tanque y los litros de agua por hectárea." };
  if (!(ha > 0)) return { ok: false, dice: "Faltan las hectáreas de la parcela." };
  const haPorTanque = t / a, aguaTotal = ha * a;
  const completos = Math.floor(aguaTotal / t + 1e-9), restoL = r2(aguaTotal - completos * t), haResto = restoL / a;
  const tanques = completos + (restoL > 0.005 ? 1 : 0);
  return {
    ok: true, haPorTanque: r2(haPorTanque), aguaTotal: r2(aguaTotal), tanques, completos, ultimoL: restoL > 0.005 ? restoL : null,
    productos: productos.filter(p => num(p.dosis) > 0).map(p => {
      const d = num(p.dosis), u = String(p.unidad || "").split("/")[0] || "";
      return { nombre: p.nombre, unidad: u, porTanque: r2(d * haPorTanque), enElUltimo: restoL > 0.005 ? r2(d * haResto) : null, total: r2(d * ha) };
    }),
  };
}

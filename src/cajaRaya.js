// ============================================================
//  LA CAJA DE LA RAYA (Luis, 23 dic: «nada de lo que se ha movido de nóminas aparece en el flujo de efectivo»).
//
//  Abajo de cada raya viene la cuenta de la caja de esa semana: con cuánto empezó, lo que le dejaron para pagar, lo que
//  abonaron de préstamos y lo chico que se pagó de ahí mismo (el gas del montacargas, una grúa, un balero, el lonche).
//  La importación ya guardaba esos renglones tal cual (`caja_raya`), pero ninguna cuenta los leía: lo chico no estaba en
//  los gastos ni en el flujo. Aquí se dice QUÉ es cada renglón, y sólo tres cosas cuentan:
//
//    gasto     dinero que salió de esa caja y no es la raya        → gasto general del rancho, y dinero que salió
//    abono     lo que alguien pagó de su préstamo                  → dinero que entró (no es ingreso)
//    prestado  lo que se le prestó a alguien de esa caja           → dinero que salió (no es gasto)
//
//  Lo demás NO cuenta, y es a propósito:
//    raya      el total de la raya: ya está persona por persona (`raya_pago`)
//    fondo     lo que le dejaron para pagar la raya: es dinero del rancho que cambió de mano, no un ingreso (`dejaron`: sirve
//              para reconocer en el banco el retiro con que se pagó)
//    saldo     con cuánto empezó o cuánto le faltó: es la misma caja de la semana pasada
//    suma      una suma escrita en la hoja
//    otra      entró dinero y la hoja no dice de quién ni por qué («de tomatillos»): se cuenta como dinero que entró y queda
//              POR DECIR qué fue; no es ingreso hasta que una persona lo diga (`caja_raya_dicha`)
//
//  Los renglones se quedan como vinieron: esto se CALCULA cada vez y no guarda nada. Un renglón que no se entiende no se
//  adivina. En una hoja que trae los lados volteados (lo que le dejaron, del lado de los gastos) los renglones sueltos no
//  son de fiar: vale el total de gastos que escribió la hoja menos la raya.
// ============================================================
import { sumarDinero } from "./calculos.js";
import { nuevoEvento, vigentes } from "./eventos.js";

const plano = (v) => String(v ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase().replace(/\s+/g, " ").trim();

// Como de verdad se escribe en las hojas («MEDIO», «ME ENTRGO», «COMENSO», «C0MENSO», «INISIA»).
const SALDO = /\bC[O0A]M[IE]*N\w*\s+(LA\s+)?S+EMANA|\bINI[SC]I\w*\s+(LA\s+)?S+EMANA|\b(QUEDO|SOBR\w+)\s+DE\s+LA\s+SEMANA|^FALTO\b/;
const LE_DI = /\bLE ?D[IE]\b(?! JARON)/;
const FONDO = /\bPARA RAYAS?\b|\bM?E ?DI[OE]\b|\bMEDIO\b|\bDEDIO\b|\bDEJ[OE]\b|\bMEJO\b|\bTRAJO\b|\bDEPOSIT\w*|\bEN?M?TRE?GA?R?O\w*|\bREGRES\w*/;
const PRESTADO = /\bPREST(O|E|ARON|AMOS?)\s+A\b/;
// Lo que se sacó del banco para pagar y lo que prestó el papá: dinero del rancho o de la familia, no el abono de un trabajador.
const DE_CASA = /\bSA(QUE|CO|CAMOS|CADO)\b.*\bBANCO\b|\bRETIRO\b|\bPREST\w*\s+(DE\s+)?(MI\s+|EL\s+)?(PAPA|APA|PATRON)\b/;
const ABONO = /\bPAG(O|A|ARON|ARO)\b|\bABON\w*|\bPRESTAMOS?\b/;
const RAYA = /\bRAYAS?\b/;
const SUMA = /^(GASTADOS?\b|GASTOS EN GENERA|TOTAL)/;

// Qué es un renglón, por lo que dice. "" = no dice nada de esto: es un gasto (si salió) u otra entrada (si entró).
export function claseDeRenglon(concepto) {
  const t = plano(concepto);
  if (SUMA.test(t)) return "suma";
  if (SALDO.test(t)) return "saldo";
  if (LE_DI.test(t)) return PRESTADO.test(t) ? "prestado" : "gasto";
  if (DE_CASA.test(t)) return "fondo";
  if (FONDO.test(t)) return "fondo";
  if (RAYA.test(t)) return "raya";
  if (PRESTADO.test(t)) return "prestado";
  if (ABONO.test(t)) return "abono";
  return "";
}

const DE_ENTRADA = new Set(["fondo", "abono"]);

export const T_CAJA_RAYA_DICHA = "caja_raya_dicha";
export const QUE_ENTRO = { venta: "Fue una venta", fondo: "Era dinero del rancho o de la familia (no es ingreso)", prestamo: "Era de un préstamo (no es ingreso)" };
// Decir qué fue un dinero que entró a la caja de la raya. Vale lo último dicho; el renglón de la hoja no se toca.
export function decirQueEntro({ renglon, que, cultivo = "", quien, cuando, fecha, azar }) {
  if (!renglon?.llave) return { ok: false, dice: "Falta de qué renglón de la raya se habla." };
  if (!QUE_ENTRO[que]) return { ok: false, dice: "Falta decir qué fue ese dinero." };
  if (!quien?.id) return { ok: false, dice: "Falta quién lo dice." };
  return { ok: true, evento: nuevoEvento({ tipo: T_CAJA_RAYA_DICHA, cuando, fecha, quien, azar, datos: { llave: renglon.llave, que, cultivo: que === "venta" ? String(cultivo || "").trim() : "", escrito: renglon.concepto || "", monto: Number(renglon.monto) || 0 } }) };
}
export function loDichoDeLaCaja(eventos = []) {
  const m = new Map();
  for (const e of vigentes(eventos).filter(x => x.tipo === T_CAJA_RAYA_DICHA).sort((a, b) => String(a.cuando).localeCompare(String(b.cuando)) || String(a.id).localeCompare(String(b.id)))) m.set(e.datos.llave, e.datos);
  return m;
}

// historico: los renglones de clase `caja_raya`. Devuelve cada cosa que cuenta, con su fecha y lo que decía la hoja.
export function cajaDeLaRaya(historico = [], dichas = new Map()) {
  const hojas = new Map(), vistos = new Set();
  for (const r of historico) {
    if (r?.clase !== "caja_raya" || !(Number(r.importe) > 0) || (r.llave && vistos.has(r.llave))) continue;
    if (r.llave) vistos.add(r.llave);
    const k = `${r.documento}|${r.hoja}`; if (!hojas.has(k)) hojas.set(k, []); hojas.get(k).push(r);
  }
  const gastos = [], abonos = [], prestado = [], otras = [], porDecir = [], dejaron = [], yaDichas = []; let fondos = 0;   // `yaDichas`: lo que alguien dijo que no era venta, para poder corregirlo
  const fila = (r, extra = {}) => ({ llave: r.llave || `${r.documento}|${r.hoja}|${r.renglon}`, fecha: r.fecha || r.semana?.hasta || "", monto: Number(r.importe) || 0, concepto: String(r.concepto || "").trim(), hoja: r.hoja, documento: r.documento, semana: r.semana || null, ...extra });
  for (const rs of hojas.values()) {
    // (El lector ya sabe cuál es la raya misma: «Sueldos», «Sueldo y Aguinaldo», «DE RAYAS».)
    const con = rs.map(r => ({ r, clase: r.esLaRaya ? "raya" : claseDeRenglon(r.concepto) }));
    // ¿Los lados vienen volteados? Lo que por fuerza entró (lo que le dejaron, los abonos), escrito del lado de lo que salió.
    const alReves = con.filter(x => DE_ENTRADA.has(x.clase) && x.r.lado === "salida").length, bien = con.filter(x => DE_ENTRADA.has(x.clase) && x.r.lado === "entrada").length;
    const volteada = alReves > bien, total = con.find(x => x.clase === "suma"), raya = con.filter(x => x.clase === "raya").sort((a, b) => b.r.importe - a.r.importe)[0];
    const porTotal = volteada && total && raya && total.r.importe > raya.r.importe;
    if (porTotal) gastos.push(fila(total.r, { llave: `${total.r.llave}:resto`, monto: sumarDinero(total.r.importe, -raya.r.importe), concepto: "Gastos de la semana, según el total que escribió la hoja" }));
    for (const { r, clase } of con) {
      if (clase === "fondo") { const devuelto = /REGRES/.test(plano(r.concepto)); fondos = sumarDinero(fondos, devuelto ? -r.importe : r.importe); if (!devuelto) dejaron.push(fila(r)); }   // «REGRESE»: lo devolvió
      else if (clase === "abono") abonos.push(fila(r));
      else if (clase === "prestado") prestado.push(fila(r));
      else if (clase === "gasto" || (clase === "" && (volteada || r.lado === "salida"))) { if (!porTotal) gastos.push(fila(r)); }
      else if (clase === "" && r.lado === "entrada") {
        const f = fila(r), d = dichas.get(f.llave);
        if (d && d.que !== "venta") yaDichas.push({ ...f, dicho: d.que });
        if (d?.que === "fondo") fondos = sumarDinero(fondos, f.monto);
        else if (d?.que === "prestamo") abonos.push(f);
        else { otras.push({ ...f, dicho: d?.que || "", cultivo: d?.cultivo || "" }); if (!d) porDecir.push(f); }
      } else if (clase === "" && r.lado === "sin_decir") porDecir.push(fila(r, { sinLado: true }));
    }
  }
  const S = (l) => sumarDinero(l.map(x => x.monto));
  return { gastos, abonos, prestado, otras, porDecir, yaDichas, dejaron, fondos, totalGastos: S(gastos), totalAbonos: S(abonos), totalOtras: S(otras) };
}

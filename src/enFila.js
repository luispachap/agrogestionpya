// ════════════════════════════════════════════════════════════════════════════════════════════════════════════
//  LO DE UN MISMO REGISTRO SUBE EN ORDEN (24 dic, lo encontró la revisión antes de publicar).
//
//  Con señal, cada guardado salía en cuanto se hacía, sin esperar al anterior. Si una pantalla guardaba dos veces seguidas el mismo
//  registro (a la deuda se le quitan sus abonos y luego se cancela), los dos iban por la red al mismo tiempo, y con mala señal el
//  primero podía llegar al último: en la nube quedaba lo viejo y lo cancelado revivía en los demás teléfonos.
//
//  Aquí, lo de un mismo registro va uno tras otro. Lo de registros distintos no se espera. Y si el anterior no pudo subir y se fue a la
//  cola, el siguiente se forma detrás: si subiera directo, al volver la señal la cola pondría el viejo encima.
//    mandar(op, sec, x)    lo sube (truena si no se pudo) · encolar(op, sec, x)   lo deja para cuando se pueda
//    hayEnCola(sec, id)    ¿ese registro ya tiene algo esperando en la cola? · enLinea()   ¿hay señal?
//    libreta               donde se anota lo que va en camino, por si la app se cierra antes de que la nube conteste (src/camino.js)
// Sin señal, lo que no espera a nadie se va a la cola en ese mismo instante.
// ════════════════════════════════════════════════════════════════════════════════════════════════════════════
const RECIEN_MS = 2000;
// La operación "unir" (lo que se juntó al bajar, sincroniza.js) no se anota ni se forma: si no llega, la siguiente bajada lo vuelve a ver.
const SIN_LIBRETA = { sale: () => {}, llego: () => {} };
export function enFila({ mandar, encolar, hayEnCola = () => false, enLinea = () => true, alFallar = () => {}, libreta = SIN_LIBRETA }) {
  const enCamino = new Map();   // sec|id → la promesa del último que salió: contesta si subió
  // Lo que se acaba de formar: la cola vive en la pantalla y tarda un instante en verse.
  const formados = new Map(), recien = (k) => Date.now() - (formados.get(k) || 0) < RECIEN_MS;
  const formar = (k, ...lo) => { if (formados.size > 500) for (const [q, t] of formados) if (Date.now() - t >= RECIEN_MS) formados.delete(q); formados.set(k, Date.now()); if (lo[0] !== "unir") encolar(...lo); return false; };
  return (op, sec, x) => {
    const id = op === "del" ? x : x?.id, clave = `${sec}|${id}`, anterior = enCamino.get(clave), anotar = () => { if (op !== "unir") libreta.sale(op, sec, id); };
    const va = (async () => {
      if (anterior) anotar();
      const bien = anterior ? await anterior : true;
      if (!bien || !enLinea() || recien(clave) || hayEnCola(sec, id)) return formar(clave, op, sec, x);
      anotar();
      try { await mandar(op, sec, x); return true; } catch (e) { alFallar(e, op, sec); return formar(clave, op, sec, x); }
    })();
    enCamino.set(clave, va); va.finally(() => { if (enCamino.get(clave) === va) { enCamino.delete(clave); libreta.llego(sec, id); } });
    return va;
  };
}

/** La cola se manda en UNA pasada a la vez. El candado se cierra antes de esperar nada (renovar la cuenta puede tardar, y mientras se vence el otro reloj
    de la cola) y se abre aunque la pasada truene: si no, nada volvería a subir hasta cerrar la app. */
export function unaALaVez() {
  let va = false;
  return async (pasada) => { if (va) return; va = true; try { return await pasada(); } finally { va = false; } };
}

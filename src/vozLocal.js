// LA NOTA DE VOZ SE PASA A TEXTO EN EL TELÉFONO (Luis, 8 dic: «no lo contrates, haz la otra»). El dictado del navegador
// no sirve en todos los teléfonos (a Fito no le funcionó); aquí el audio que ya se grabó se pasa a texto con un modelo
// que corre DENTRO del aparato: no se contrata ningún servicio y el audio no sale del teléfono. El modelo (unos 80 MB)
// se baja una sola vez, de preferencia con wifi, y queda guardado. Lo que sale es un BORRADOR: va a la caja de texto
// para que la persona lo lea y lo corrija antes de mandar; nunca se manda solo.
export const MODELO_DE_VOZ = { id: "onnx-community/whisper-base", megas: 80 };
export const SEGUNDOS_MAXIMOS = 300;

export const puedePasarATexto = () => typeof Worker !== "undefined" && typeof WebAssembly !== "undefined" && typeof (globalThis.AudioContext || globalThis.webkitAudioContext) !== "undefined";

// Lo que se le dice a la persona mientras tanto.
export function decirAvance(a) {
  if (!a) return "Preparando…";
  if (a.oyendo) return "Pasando el audio a texto…";
  if (a.total) return `Bajando lo necesario (una sola vez): ${Math.round(a.bajado / 1e6)} de ${Math.round(a.total / 1e6)} MB`;
  return "Preparando…";
}
// Por qué no se pudo, dicho para una persona.
export function decirFalla(mensaje, enLinea = true) {
  const m = String(mensaje || "");
  if (!enLinea || /fetch|network|load failed|failed to fetch/i.test(m)) return "No se pudo bajar lo necesario para pasar el audio a texto. Hace falta señal la primera vez (de preferencia wifi). El audio se queda: puedes mandarlo así o escribir.";
  if (/memory|alloc|out of/i.test(m)) return "A este teléfono no le alcanzó la memoria para pasar el audio a texto. El audio se queda: puedes mandarlo así o escribir.";
  if (/largo/.test(m)) return m;
  return "No se pudo pasar el audio a texto en este teléfono. El audio se queda: puedes mandarlo así o escribir.";
}

// El audio grabado → muestras a 16 kHz en un solo canal, que es lo que oye el modelo.
async function aMuestras(dataUrl) {
  const datos = await (await fetch(dataUrl)).arrayBuffer();
  const Ctx = globalThis.AudioContext || globalThis.webkitAudioContext, ctx = new Ctx();
  try {
    const audio = await ctx.decodeAudioData(datos);
    if (audio.duration > SEGUNDOS_MAXIMOS) throw new Error(`El audio es muy largo para pasarlo a texto aquí (más de ${SEGUNDOS_MAXIMOS / 60} minutos). Mándalo así o grábalo en partes.`);
    const Fuera = globalThis.OfflineAudioContext || globalThis.webkitOfflineAudioContext;
    const fuera = new Fuera(1, Math.max(1, Math.ceil(audio.duration * 16000)), 16000), fuente = fuera.createBufferSource();
    fuente.buffer = audio; fuente.connect(fuera.destination); fuente.start();
    return (await fuera.startRendering()).getChannelData(0);
  } finally { try { await ctx.close(); } catch { /* ya estaba cerrado */ } }
}

let trabajador = null, turno = 0;
export async function pasarATexto(dataUrl, { alAvanzar = () => {} } = {}) {
  try {
    const muestras = await aMuestras(dataUrl);
    if (!trabajador) trabajador = new Worker(new URL("./vozTrabajador.js", import.meta.url), { type: "module" });
    const id = ++turno;
    const texto = await new Promise((si, no) => {
      const oye = (ev) => {
        if (ev.data?.id !== id) return;
        if (ev.data.avance) { alAvanzar(ev.data.avance); return; }
        trabajador.removeEventListener("message", oye);
        ev.data.error ? no(new Error(ev.data.error)) : si(ev.data.texto);
      };
      trabajador.addEventListener("message", oye);
      trabajador.addEventListener("error", (e) => no(new Error(e.message || "falló")), { once: true });
      trabajador.postMessage({ id, modelo: MODELO_DE_VOZ.id, muestras }, [muestras.buffer]);
    });
    return texto ? { ok: true, texto } : { ok: false, dice: "No se entendió nada en el audio. Puedes mandarlo así o escribir." };
  } catch (e) {
    try { trabajador?.terminate(); } catch { /* nada */ } trabajador = null;
    return { ok: false, dice: decirFalla(e?.message, typeof navigator === "undefined" || navigator.onLine !== false) };
  }
}

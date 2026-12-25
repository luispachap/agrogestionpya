// Mandar el expediente de una parcela a la IA (la función del servidor `opinion-agronomica`). Sólo cuando una persona lo
// pide. Las fotos se ACHICAN en el teléfono antes de mandarse (lado mayor de 1,024 puntos): pesan y cuestan menos.
import { porQue } from "./porQue.js";
import { supabase, supabaseListo } from "./supabase.js";
import { contenidoDeArchivo } from "./almacenArchivos.js";

async function achicar(dataUrl, lado = 1024) {
  const img = new Image(); img.src = dataUrl; await img.decode();
  const k = Math.min(1, lado / Math.max(img.width, img.height)), c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k));
  c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", 0.8);
}
// Las fotos del expediente, listas para viajar. La que no está en este aparato ni en la nube se dice, no se inventa.
export async function fotosParaMandar(refs = []) {
  const fotos = []; let faltaron = 0;
  for (const ref of refs) {
    try {
      const url = /^data:image\//.test(String(ref)) ? ref : await contenidoDeArchivo(ref);
      if (!url || !/^data:image\//.test(String(url))) { faltaron++; continue; }
      const chica = await achicar(String(url));
      fotos.push({ b64: chica.split(",")[1], tipoMedio: "image/jpeg" });
    } catch { faltaron++; }
  }
  return { fotos, faltaron };
}
export async function pedirOpinion({ expediente, fotos = [], nivel = "economico", origen = null }) {
  if (import.meta.env.DEV && typeof window !== "undefined" && typeof window.__agroOpinion === "function") return window.__agroOpinion({ expediente, fotos: fotos.length, nivel, origen });
  if (!supabaseListo) return { ok: false, dice: "No hay conexión con la nube. No se mandó nada." };
  if (typeof navigator !== "undefined" && navigator.onLine === false) return { ok: false, dice: "Mandar el expediente necesita señal. No se mandó nada." };
  try {
    const { data, error } = await supabase.functions.invoke("opinion-agronomica", { body: { expediente, fotos, nivel, origen } });
    if (error) {
      let dice = `No se pudo pedir (${porQue(error)}). No se guardó nada.`;
      try { const c = await error.context?.json?.(); if (c?.dice) dice = c.dice; } catch { /* se queda el mensaje */ }
      return { ok: false, dice: dice || "La IA no contestó. No se guardó nada." };
    }
    if (!data?.ok) return { ok: false, dice: data?.dice || "La IA no contestó. No se guardó nada." };
    return data;
  } catch (e) { return { ok: false, dice: `No se pudo pedir (${porQue(e)}). No se guardó nada.` }; }
}

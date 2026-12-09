// La llamada al servidor de «pedirle a la IA que lo entienda» (`supabase/functions/entender-mensaje`). Nunca truena:
// devuelve `{ error, dice }` y el mensaje de la persona sigue guardado tal cual. Lo puro está en `entender.js`.
import { supabase, supabaseListo } from "./supabase.js";

export async function pedirQueLoEntienda(pedido) {
  // En desarrollo, los recorridos ponen aquí un servidor de mentira: ninguna prueba gasta.
  if (import.meta.env.DEV && typeof window !== "undefined" && typeof window.__agroEntender === "function") return window.__agroEntender(pedido);
  if (!supabaseListo) return { error: "sin_nube", dice: "Este aparato no está conectado a la nube: la ayuda de la IA se pide al servidor." };
  if (typeof navigator !== "undefined" && navigator.onLine === false) return { error: "sin_senal", dice: "Pedirle ayuda a la IA necesita señal. Tu mensaje queda guardado tal cual." };
  try {
    const { data, error } = await supabase.functions.invoke("entender-mensaje", { body: pedido });
    if (error) {
      let cuerpo = null; try { cuerpo = await error.context?.json?.(); } catch { /* sin cuerpo */ }
      return cuerpo?.error ? cuerpo : { error: "fallo", dice: "La ayuda de la IA todavía no está disponible. Tu mensaje queda guardado tal cual." };
    }
    return data || { error: "fallo", dice: "El servidor no contestó nada." };
  } catch { return { error: "fallo", dice: "No se pudo pedir la ayuda de la IA. Tu mensaje queda guardado tal cual." }; }
}

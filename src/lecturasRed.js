// Las palomitas, del lado de la red (hoja 61). Regla de esta pieza: NUNCA truena y nunca estorba. Si la base todavía no
// tiene la hoja, si no hay señal o no hay cuenta, simplemente no hay palomitas de recibido ni de leído (lo demás sigue).
import { supabase, supabaseListo, LLAVES } from "./supabase.js";
import { queMarcar } from "./lecturas.js";
import { misConversaciones, mensajesDe, esConAsistente } from "./mensajeria.js";

const llave = (id) => `${LLAVES.menu}:lecturas:${id}`;
const mias = (id) => { try { return JSON.parse(localStorage.getItem(llave(id)) || "{}"); } catch { return {}; } };
const guardar = (id, m) => { try { localStorage.setItem(llave(id), JSON.stringify(m)); } catch { /* sin espacio: se vuelve a marcar, no pasa nada */ } };
let sirve = true;      // si la base contestó que no conoce la función o la tabla, no se le vuelve a preguntar en esta sesión

export const hayPalomitas = () => !!supabaseListo && sirve;

// Las marcas de las conversaciones que esta cuenta puede ver (la base decide cuáles).
export async function leerLecturas() {
  if (!hayPalomitas() || (typeof navigator !== "undefined" && navigator.onLine === false)) return null;
  try {
    const { data, error } = await supabase.from("chat_lecturas").select("conversacion,miembro,nombre,recibido,leido");
    if (error) { if (/does not exist|not find|schema cache|404|PGRST2/i.test(`${error.code} ${error.message}`)) sirve = false; return null; }
    return data || [];
  } catch { return null; }
}

// Marca lo que esta persona ya recibió (y, de la conversación abierta, lo que ya leyó). Sólo manda lo que cambió.
export async function marcarLoMio({ data, yo, abierta = null }) {
  if (!hayPalomitas() || !yo?.id || (typeof navigator !== "undefined" && navigator.onLine === false)) return 0;
  let n = 0;
  try {
    const previas = mias(yo.id);
    for (const c of misConversaciones({ eventos: data.eventos || [], mensajes: data.chat || [], persona: yo })) {
      if (esConAsistente(c) || c.porConsulta) continue;      // con AgroGestión no hay a quién avisarle; quien consulta no deja marca
      const m = queMarcar({ previa: previas[c.id], mensajes: mensajesDe(data.chat || [], c.id), yo, abierta: abierta === c.id });
      if (!m) continue;
      const { data: ok, error } = await supabase.rpc("marcar_lectura", { p_conversacion: c.id, p_miembro: yo.id, p_nombre: yo.nombre || "", p_recibido: m.recibido, p_leido: m.leido });
      if (error) { if (/does not exist|not find|schema cache|404|PGRST2/i.test(`${error.code} ${error.message}`)) sirve = false; return n; }
      if (ok) { previas[c.id] = m; n++; }
    }
    if (n) guardar(yo.id, previas);
  } catch { /* se intenta en la siguiente vuelta */ }
  return n;
}

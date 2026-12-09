// ============================================================
//  AgroGestión — La opinión de la IA sobre el expediente de una parcela (Edge Function)
//
//  CUÁNDO SE LLAMA
//  Sólo cuando la administración o el agrónomo tocan «Mandar el expediente a la IA» en Visitas → Recomendaciones,
//  después de ver lo más que puede costar. Nunca sola, ni al guardar una revisión, ni por horario.
//
//  LO QUE DEVUELVE
//  Recomendaciones con su fundamento, su confianza y lo que le faltó saber. La app las guarda como PROPUESTA
//  (`recomendacion_ia`); quien decide es el agrónomo, una por una. No registra aplicaciones, tareas ni diagnósticos.
//
//  EL DINERO: apartado contra el tope del MES antes de llamar (hoja 50), operación `opinion_agronomica`.
//  LA LLAVE (`ANTHROPIC_API_KEY`) vive en el servidor. Mientras no exista, contesta «no está configurada» y no gasta.
// ============================================================
import { opinar, type Pedido } from "./nucleo.ts";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const responder = (cuerpo: unknown, status = 200) => new Response(JSON.stringify(cuerpo), { status, headers: { ...CORS, "Content-Type": "application/json" } });
const BASE = Deno.env.get("SUPABASE_URL") ?? "";
const PUBLICA_DEL_SERVIDOR = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
// Quién puede pedirla: la administración y el agrónomo. Lo dice la base con la sesión de quien llama.
const ROLES = ["superadmin", "admin", "agronomo"];

async function quienLlama(autorizacion: string | null, llaveDeLaApp: string | null): Promise<{ ok: boolean; estado: number; dice: string; cuenta?: string | null }> {
  const PUBLICA = llaveDeLaApp || PUBLICA_DEL_SERVIDOR;
  if (!autorizacion || !BASE || !PUBLICA) return { ok: false, estado: 401, dice: "Hay que entrar con tu cuenta para pedirle una opinión a la IA." };
  try {
    const r = await fetch(`${BASE}/rest/v1/rpc/mi_rol`, { method: "POST", headers: { Authorization: autorizacion, apikey: PUBLICA, "Content-Type": "application/json" }, body: "{}" });
    if (!r.ok) return { ok: false, estado: 401, dice: "Hay que entrar con tu cuenta para pedirle una opinión a la IA." };
    const rol = await r.json();
    if (!ROLES.includes(String(rol))) return { ok: false, estado: 403, dice: "Pedirle una opinión a la IA es de la administración y del agrónomo." };
    let cuenta: string | null = null;
    try { cuenta = JSON.parse(atob(autorizacion.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))).sub ?? null; } catch { /* sólo para anotar quién */ }
    return { ok: true, estado: 200, dice: "", cuenta };
  } catch { return { ok: false, estado: 503, dice: "No se pudo comprobar tu cuenta. Intenta de nuevo." }; }
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return responder({ error: "Usa POST" }, 405);
  const quien = await quienLlama(req.headers.get("Authorization"), req.headers.get("apikey"));
  if (!quien.ok) return responder({ error: "sin_permiso", dice: quien.dice }, quien.estado);
  let c: Pedido;
  try { c = await req.json(); } catch { return responder({ error: "cuerpo_invalido", dice: "No se entendió la petición." }, 400); }
  const r = await opinar(c, quien.cuenta ?? null);
  return responder(r.cuerpo, r.estado);
});

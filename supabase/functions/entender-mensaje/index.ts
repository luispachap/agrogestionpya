// ============================================================
//  AgroGestión — Pedirle a la IA que entienda un mensaje (Edge Function)
//
//  CUÁNDO SE LLAMA
//  Sólo cuando una persona le escribió algo al asistente, las reglas de la app no lo entendieron, y ELLA toca «Pedirle
//  a la IA que lo entienda». Nunca al mandar un mensaje ni al guardar algo.
//
//  LO QUE DEVUELVE
//  Frases claras con lo mismo que dijo la persona. No registra nada: la app las pone como borrador en la caja de texto
//  y la persona decide si las manda.
//
//  EL DINERO: el modelo barato, con tope de salida chico, y el apartado contra el tope del MES (hoja 50). Cada llamada
//  queda en `uso_ia` con su operación (`entender_mensaje`) y de qué mensaje salió.
//
//  LA LLAVE (`ANTHROPIC_API_KEY`) vive en el servidor. Mientras no exista, contesta «no está configurada» y no gasta.
// ============================================================
import { entender, type Pedido } from "./nucleo.ts";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const responder = (cuerpo: unknown, status = 200) => new Response(JSON.stringify(cuerpo), { status, headers: { ...CORS, "Content-Type": "application/json" } });
const BASE = Deno.env.get("SUPABASE_URL") ?? "";
const PUBLICA_DEL_SERVIDOR = Deno.env.get("SUPABASE_ANON_KEY") ?? "";

// Sólo una cuenta con perfil (la base lo dice con la sesión de quien llama; nunca con lo que diga la petición).
async function quienLlama(autorizacion: string | null, llaveDeLaApp: string | null): Promise<{ ok: boolean; estado: number; dice: string; cuenta?: string | null }> {
  const PUBLICA = llaveDeLaApp || PUBLICA_DEL_SERVIDOR;
  if (!autorizacion || !BASE || !PUBLICA) return { ok: false, estado: 401, dice: "Hay que entrar con tu cuenta para pedirle ayuda a la IA." };
  try {
    const r = await fetch(`${BASE}/rest/v1/rpc/tiene_perfil`, { method: "POST", headers: { Authorization: autorizacion, apikey: PUBLICA, "Content-Type": "application/json" }, body: "{}" });
    if (r.ok && (await r.json()) === true) {
      let cuenta: string | null = null;
      try { cuenta = JSON.parse(atob(autorizacion.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))).sub ?? null; } catch { /* sólo para anotar quién */ }
      return { ok: true, estado: 200, dice: "", cuenta };
    }
    return { ok: false, estado: 403, dice: "Tu cuenta no tiene perfil en AgroGestión." };
  } catch { return { ok: false, estado: 503, dice: "No se pudo comprobar tu cuenta. Intenta de nuevo." }; }
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return responder({ error: "Usa POST" }, 405);
  const quien = await quienLlama(req.headers.get("Authorization"), req.headers.get("apikey"));
  if (!quien.ok) return responder({ error: "sin_permiso", dice: quien.dice }, quien.estado);
  let c: Pedido;
  try { c = await req.json(); } catch { return responder({ error: "cuerpo_invalido", dice: "No se entendió la petición." }, 400); }
  const r = await entender(c, quien.cuenta ?? null);
  return responder(r.cuerpo, r.estado);
});

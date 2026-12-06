// ============================================================
//  AgroGestión — Pasar al SAT las peticiones de la descarga masiva (Edge Function)
//
//  POR QUÉ EXISTE: el navegador no puede hablar directo con el servicio del SAT (el SAT no lo permite desde una
//  página web). Esta función sólo PASA la petición, tal cual, y regresa lo que contestó el SAT.
//
//  LO QUE NO HACE, a propósito:
//  · No tiene la e.firma, no la recibe y no puede firmar nada. Las peticiones llegan YA firmadas desde el aparato de
//    quien las pide; si alguien cambia una sola letra, el SAT la rechaza.
//  · No guarda nada: ni la petición, ni la respuesta, ni el permiso de cinco minutos que da el SAT. No escribe en la
//    bitácora ni en ninguna tabla.
//  · Sólo habla con las cuatro direcciones del SAT de abajo, con su acción fija. No es un paso abierto a internet.
//  · Sólo atiende a un administrador con sesión (lo pregunta a la base con la sesión de quien llama).
//
//  Si cambian las direcciones, se cambian aquí Y en src/satDescarga.js (hay prueba que compara las dos).
// ============================================================

const SERVICIO: Record<string, { url: string; accion: string }> = {
  autentica: { url: "https://cfdidescargamasivasolicitud.clouda.sat.gob.mx/Autenticacion/Autenticacion.svc", accion: "http://DescargaMasivaTerceros.gob.mx/IAutenticacion/Autentica" },
  solicita_recibidos: { url: "https://cfdidescargamasivasolicitud.clouda.sat.gob.mx/SolicitaDescargaService.svc", accion: "http://DescargaMasivaTerceros.sat.gob.mx/ISolicitaDescargaService/SolicitaDescargaRecibidos" },
  solicita_emitidos: { url: "https://cfdidescargamasivasolicitud.clouda.sat.gob.mx/SolicitaDescargaService.svc", accion: "http://DescargaMasivaTerceros.sat.gob.mx/ISolicitaDescargaService/SolicitaDescargaEmitidos" },
  verifica: { url: "https://cfdidescargamasivasolicitud.clouda.sat.gob.mx/VerificaSolicitudDescargaService.svc", accion: "http://DescargaMasivaTerceros.sat.gob.mx/IVerificaSolicitudDescargaService/VerificaSolicitudDescarga" },
  descarga: { url: "https://cfdidescargamasiva.clouda.sat.gob.mx/DescargaMasivaService.svc", accion: "http://DescargaMasivaTerceros.sat.gob.mx/IDescargaMasivaTercerosService/Descargar" },
};
const TOPE_PETICION = 100_000;          // una petición firmada pesa unos 5 kB
const TOPE_RESPUESTA = 60 * 1024 * 1024; // un paquete del SAT, en base64

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const responder = (cuerpo: unknown, status = 200) => new Response(JSON.stringify(cuerpo), { status, headers: { ...CORS, "Content-Type": "application/json" } });

async function esAdministrador(autorizacion: string | null): Promise<{ ok: boolean; estado: number; dice: string }> {
  const base = Deno.env.get("SUPABASE_URL"), publica = Deno.env.get("SUPABASE_ANON_KEY");
  if (!autorizacion || !base || !publica) return { ok: false, estado: 401, dice: "Hay que entrar con tu cuenta para pedir la descarga al SAT." };
  try {
    const r = await fetch(`${base}/rest/v1/rpc/es_admin`, { method: "POST", headers: { Authorization: autorizacion, apikey: publica, "Content-Type": "application/json" }, body: "{}" });
    if (r.ok && (await r.json()) === true) return { ok: true, estado: 200, dice: "" };
    return { ok: false, estado: 403, dice: "La descarga masiva del SAT la pide un administrador." };
  } catch { return { ok: false, estado: 503, dice: "No se pudo comprobar tu cuenta. Intenta de nuevo." }; }
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return responder({ error: "Usa POST" }, 405);
  const quien = await esAdministrador(req.headers.get("Authorization"));
  if (!quien.ok) return responder({ error: "sin_permiso", dice: quien.dice }, quien.estado);

  let cuerpo: { paso?: string; sobre?: string; token?: string };
  try { cuerpo = await req.json(); } catch { return responder({ error: "cuerpo_invalido", dice: "No se entendió la petición." }, 400); }
  const destino = SERVICIO[String(cuerpo.paso)];
  if (!destino) return responder({ error: "paso_desconocido", dice: "Ese paso no existe en la descarga del SAT." }, 400);
  const sobre = String(cuerpo.sobre || "");
  if (!sobre.startsWith("<s:Envelope") || sobre.length > TOPE_PETICION) return responder({ error: "sobre_invalido", dice: "La petición no tiene la forma que espera el SAT." }, 400);
  const token = cuerpo.paso === "autentica" ? "" : String(cuerpo.token || "");
  if (cuerpo.paso !== "autentica" && (!token || token.length > 8000 || /["\r\n]/.test(token))) return responder({ error: "sin_token", dice: "Falta el permiso del SAT (hay que autenticar primero)." }, 400);

  try {
    const r = await fetch(destino.url, {
      method: "POST",
      headers: { "Content-Type": "text/xml; charset=utf-8", SOAPAction: `"${destino.accion}"`, ...(token ? { Authorization: `WRAP access_token="${token}"` } : {}) },
      body: sobre,
      signal: AbortSignal.timeout(90_000),
    });
    const texto = await r.text();
    if (texto.length > TOPE_RESPUESTA) return responder({ error: "muy_grande", dice: "El paquete del SAT es demasiado grande para pasarlo de una vez. Pide un periodo más corto." }, 413);
    return responder({ estado: r.status, cuerpo: texto });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return responder({ error: "sin_respuesta", dice: `El SAT no contestó (${msg}). Su servicio a veces está lento: intenta en un rato.` }, 502);
  }
});

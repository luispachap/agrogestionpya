// POR QUÉ FALLÓ, EN PALABRAS (25 dic). El navegador lo dice en inglés y cada uno a su modo («Failed to fetch» en Android, «Load failed» en iPhone, «User denied
// Geolocation»), y así llegaba a la pantalla: en el rancho, donde la señal va y viene, el inicio decía «No se pudo bajar el pronóstico (Failed to fetch)».
// `porQue(e)` va dentro del aviso: «No se pudo … (no hay señal, o está muy débil)». Lo que ya viene en palabras se queda, y lo que no se conoce NO se esconde.
const DICE = [
  [/aborted|aborterror|timeout|timed out|tard[oó] demasiado/i, "tardó demasiado en contestar"],
  [/failed to fetch|load failed|networkerror|network request failed|fetch failed|network error|err_internet|err_network|failed to send a request/i, "no hay señal, o está muy débil"],
  [/jwt|refresh token|not authenticated|invalid token|session.*(missing|expired)/i, "la sesión se venció: sal y vuelve a entrar"],
  [/row-level security|permission denied for|insufficient.privilege/i, "esta cuenta no tiene permiso para eso"],
  [/permission denied|user denied|notallowederror|not allowed by the user/i, "el teléfono no le dio permiso a la app: se da en los ajustes del navegador"],
  [/quota|no space|storage is full/i, "el teléfono se quedó sin espacio"],
  [/not valid json|unexpected token|unexpected end of (json|input)|json\.parse/i, "contestó algo que no se entiende"],
];
export function porQue(e, siNoDice = "no se pudo conectar") {
  const m = String(e?.message || (typeof e === "string" ? e : "") || "").trim(), todo = `${e?.name || ""} ${m}`;
  // La ubicación del teléfono falla con un número: 1 sin permiso, 2 no la encontró, 3 tardó.
  if (e && typeof e === "object" && "PERMISSION_DENIED" in e) return { 1: DICE[4][1], 2: "el teléfono no encontró dónde está", 3: DICE[0][1] }[e.code] || m || siNoDice;
  return DICE.find(([re]) => re.test(todo))?.[1] || m || siNoDice;
}
// Lo mismo, cuando va solo y no entre paréntesis.
export const fallaDicha = (e, siNoDice) => { const t = porQue(e, siNoDice); return t.charAt(0).toUpperCase() + t.slice(1); };

// AGROGESTIÓN TE CONTESTA EN VOZ ALTA (Luis, 9 dic: «que cuando le hables te conteste así»). Con la voz que ya trae el
// teléfono (speechSynthesis): no cuesta, no manda nada a ningún lado y funciona sin señal. Se prende y se apaga en la
// conversación con AgroGestión; lo que decide cada quien se guarda en ESTE aparato (no es dato del rancho).
// Suena como suena la voz del aparato (a GPS); una voz natural es un servicio de paga y no está contratado.

export const hayVoz = () => typeof window !== "undefined" && "speechSynthesis" in window && typeof window.SpeechSynthesisUtterance === "function";
// `llave`: LLAVES.voz (la pasa la pantalla: este archivo no toca la configuración de la base, así se puede probar).
export function vozPrendida(llave) { try { return localStorage.getItem(llave) === "si"; } catch { return false; } }
export function prenderVoz(llave, si) { try { localStorage.setItem(llave, si ? "si" : "no"); } catch { /* sin almacenamiento: vale por esta vez */ } if (!si) callar(); }
export const callar = () => { try { if (hayVoz()) window.speechSynthesis.cancel(); } catch { /* nada */ } };

// Lo que se dice no es lo que se lee: «$7,500» se dice «7,500 pesos»; los renglones de listas, con una pausa.
export function paraDecir(texto) {
  return String(texto || "")
    .replace(/\$\s?(-?[\d,]+(?:\.\d{1,2})?)/g, "$1 pesos")
    .replace(/[·•]/g, ", ").replace(/[*_#>`]/g, "").replace(/\s*\n+\s*/g, ". ")
    .replace(/\s{2,}/g, " ").trim().slice(0, 900);
}

// La voz en español del aparato, de México si la hay.
function vozEnEspanol() {
  const vs = window.speechSynthesis.getVoices() || [];
  return vs.find(v => /^es[-_]MX/i.test(v.lang)) || vs.find(v => /^es[-_](US|419)/i.test(v.lang)) || vs.find(v => /^es/i.test(v.lang)) || null;
}
export function decir(texto) {
  if (!hayVoz()) return false;
  const t = paraDecir(texto); if (!t) return false;
  try {
    const u = new window.SpeechSynthesisUtterance(t), v = vozEnEspanol();
    u.lang = v?.lang || "es-MX"; if (v) u.voice = v; u.rate = 1.02;
    window.speechSynthesis.cancel(); window.speechSynthesis.speak(u);
    return true;
  } catch { return false; }
}

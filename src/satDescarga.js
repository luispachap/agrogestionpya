// ════════════════════════════════════════════════════════════════════════
//  DESCARGA MASIVA DEL SAT — lo que se le pide y cómo se lee lo que contesta
//
//  El servicio web del SAT (versión 1.5) son cuatro pasos, y los cuatro van firmados con la e.firma (FIEL) de quien
//  pide: AUTENTICAR (da un permiso de cinco minutos), SOLICITAR (recibidas o emitidas de un periodo: da un número de
//  solicitud), VERIFICAR (cada rato, hasta que el SAT dice «terminada» y da los paquetes) y DESCARGAR (cada paquete es
//  un ZIP con los XML). El SAT tarda de minutos a horas en armar el paquete.
//
//  AQUÍ NO HAY LLAVES. Este archivo arma el texto de cada petición y lo deja listo para firmar; la firma la pone quien
//  llama, con `firma.firmar(texto)` y `firma.digerir(texto)`, y la e.firma vive sólo en la memoria de la pantalla
//  (`firmaSat.js`). Nada de esto se guarda. Es puro: se prueba sin red (`satDescarga.test.js`).
//
//  Los textos que se firman se escriben YA en su forma canónica (sin espacios entre etiquetas, atributos en orden,
//  cada elemento con su par de cierre). Así lo que se digiere es exactamente lo que el SAT va a canonicalizar; la
//  prueba lo comprueba contra una canonicalización de verdad (xml-crypto).
// ════════════════════════════════════════════════════════════════════════

export const SERVICIO = {
  autentica: { url: "https://cfdidescargamasivasolicitud.clouda.sat.gob.mx/Autenticacion/Autenticacion.svc", accion: "http://DescargaMasivaTerceros.gob.mx/IAutenticacion/Autentica" },
  solicita_recibidos: { url: "https://cfdidescargamasivasolicitud.clouda.sat.gob.mx/SolicitaDescargaService.svc", accion: "http://DescargaMasivaTerceros.sat.gob.mx/ISolicitaDescargaService/SolicitaDescargaRecibidos" },
  solicita_emitidos: { url: "https://cfdidescargamasivasolicitud.clouda.sat.gob.mx/SolicitaDescargaService.svc", accion: "http://DescargaMasivaTerceros.sat.gob.mx/ISolicitaDescargaService/SolicitaDescargaEmitidos" },
  verifica: { url: "https://cfdidescargamasivasolicitud.clouda.sat.gob.mx/VerificaSolicitudDescargaService.svc", accion: "http://DescargaMasivaTerceros.sat.gob.mx/IVerificaSolicitudDescargaService/VerificaSolicitudDescarga" },
  descarga: { url: "https://cfdidescargamasiva.clouda.sat.gob.mx/DescargaMasivaService.svc", accion: "http://DescargaMasivaTerceros.sat.gob.mx/IDescargaMasivaTercerosService/Descargar" },
};
export const PASOS = Object.keys(SERVICIO);

const NS = {
  s: "http://schemas.xmlsoap.org/soap/envelope/",
  u: "http://docs.oasis-open.org/wss/2004/01/oasis-200401-wss-wssecurity-utility-1.0.xsd",
  o: "http://docs.oasis-open.org/wss/2004/01/oasis-200401-wss-wssecurity-secext-1.0.xsd",
  ds: "http://www.w3.org/2000/09/xmldsig#",
  des: "http://DescargaMasivaTerceros.sat.gob.mx",
};
const X509V3 = "http://docs.oasis-open.org/wss/2004/01/oasis-200401-wss-x509-token-profile-1.0#X509v3";
const BASE64 = "http://docs.oasis-open.org/wss/2004/01/oasis-200401-wss-soap-message-security-1.0#Base64Binary";
const C14N = "http://www.w3.org/2001/10/xml-exc-c14n#";

// Escapar como lo hace la forma canónica (atributos y texto).
export const escAtr = (v) => String(v).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;").replace(/\t/g, "&#x9;").replace(/\n/g, "&#xA;").replace(/\r/g, "&#xD;");
export const escTexto = (v) => String(v).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\r/g, "&#xD;");
// Atributos sin prefijo, en el orden de la forma canónica (por nombre).
const atributos = (o) => Object.keys(o).filter(k => o[k] !== undefined && o[k] !== null && o[k] !== "").sort().map(k => ` ${k}="${escAtr(o[k])}"`).join("");

// La parte «qué se firmó» de una firma XML. `uri` = a qué se refiere ("#_0" o "" = el elemento de la petición).
export function infoFirmada(uri, digesto) {
  return `<SignedInfo xmlns="${NS.ds}"><CanonicalizationMethod Algorithm="${C14N}"></CanonicalizationMethod><SignatureMethod Algorithm="http://www.w3.org/2000/09/xmldsig#rsa-sha1"></SignatureMethod><Reference URI="${uri}"><Transforms><Transform Algorithm="${C14N}"></Transform></Transforms><DigestMethod Algorithm="http://www.w3.org/2000/09/xmldsig#sha1"></DigestMethod><DigestValue>${digesto}</DigestValue></Reference></SignedInfo>`;
}

const revisarFirma = (firma) => {
  if (!firma || typeof firma.firmar !== "function" || typeof firma.digerir !== "function" || !firma.certificado) throw new Error("Falta abrir la e.firma.");
};

// 1 · AUTENTICAR. `ahora` = Date; el permiso dura cinco minutos.
export async function sobreAutentica(firma, { ahora = new Date(), id } = {}) {
  revisarFirma(firma);
  const creado = new Date(ahora).toISOString(), vence = new Date(new Date(ahora).getTime() + 5 * 60000).toISOString();
  const token = id || `uuid-${Math.random().toString(16).slice(2, 10)}-${Date.now().toString(16)}-1`;
  const sello = `<u:Timestamp xmlns:u="${NS.u}" u:Id="_0"><u:Created>${creado}</u:Created><u:Expires>${vence}</u:Expires></u:Timestamp>`;
  const info = infoFirmada("#_0", await firma.digerir(sello));
  const valor = await firma.firmar(info);
  return `<s:Envelope xmlns:s="${NS.s}" xmlns:u="${NS.u}"><s:Header><o:Security xmlns:o="${NS.o}" s:mustUnderstand="1">`
    + `<u:Timestamp u:Id="_0"><u:Created>${creado}</u:Created><u:Expires>${vence}</u:Expires></u:Timestamp>`
    + `<o:BinarySecurityToken u:Id="${token}" ValueType="${X509V3}" EncodingType="${BASE64}">${firma.certificado}</o:BinarySecurityToken>`
    + `<Signature xmlns="${NS.ds}">${info.replace(` xmlns="${NS.ds}"`, "")}<SignatureValue>${valor}</SignatureValue><KeyInfo><o:SecurityTokenReference><o:Reference ValueType="${X509V3}" URI="#${token}"></o:Reference></o:SecurityTokenReference></KeyInfo></Signature>`
    + `</o:Security></s:Header><s:Body><Autentica xmlns="http://DescargaMasivaTerceros.gob.mx"></Autentica></s:Body></s:Envelope>`;
}

// Una petición firmada (pasos 2 a 4): `operacion` es el elemento de afuera y `hijo` el que lleva los datos y la firma.
async function peticionFirmada(firma, operacion, hijo, datos, adentro = "") {
  revisarFirma(firma);
  const attrs = atributos(datos);
  const paraDigerir = `<des:${operacion} xmlns:des="${NS.des}"><des:${hijo}${attrs}>${adentro}</des:${hijo}></des:${operacion}>`;
  const info = infoFirmada("", await firma.digerir(paraDigerir));
  const valor = await firma.firmar(info);
  const llave = `<KeyInfo><X509Data><X509IssuerSerial><X509IssuerName>${escTexto(firma.emisor || "")}</X509IssuerName><X509SerialNumber>${escTexto(firma.serie || "")}</X509SerialNumber></X509IssuerSerial><X509Certificate>${firma.certificado}</X509Certificate></X509Data></KeyInfo>`;
  const sig = `<Signature xmlns="${NS.ds}">${info.replace(` xmlns="${NS.ds}"`, "")}<SignatureValue>${valor}</SignatureValue>${llave}</Signature>`;
  return `<s:Envelope xmlns:s="${NS.s}" xmlns:des="${NS.des}" xmlns:xd="${NS.ds}"><s:Header></s:Header><s:Body>`
    + `<des:${operacion}><des:${hijo}${attrs}>${adentro}${sig}</des:${hijo}></des:${operacion}></s:Body></s:Envelope>`;
}

// Fechas del SAT: «AAAA-MM-DDTHH:MM:SS», hora de México como la escribe la persona (sin zona).
export const fechaSat = (dia, finDelDia = false) => `${dia}T${finDelDia ? "23:59:59" : "00:00:00"}`;

// 2 · SOLICITAR. `tipo` = recibidos | emitidos. Sólo XML vigentes (los cancelados no se pueden bajar como XML).
export function sobreSolicitud(firma, { tipo, desde, hasta }) {
  const rfc = firma?.rfc;
  if (!rfc) throw new Error("La e.firma no dice su RFC.");
  const base = { FechaInicial: fechaSat(desde), FechaFinal: fechaSat(hasta, true), RfcSolicitante: rfc, TipoSolicitud: "CFDI", EstadoComprobante: "Vigente" };
  if (tipo === "emitidos") return peticionFirmada(firma, "SolicitaDescargaEmitidos", "solicitud", { ...base, RfcEmisor: rfc });
  return peticionFirmada(firma, "SolicitaDescargaRecibidos", "solicitud", { ...base, RfcReceptor: rfc });
}
// 3 · VERIFICAR
export const sobreVerifica = (firma, idSolicitud) => peticionFirmada(firma, "VerificaSolicitudDescarga", "solicitud", { IdSolicitud: idSolicitud, RfcSolicitante: firma?.rfc });
// 4 · DESCARGAR un paquete
export const sobreDescarga = (firma, idPaquete) => peticionFirmada(firma, "PeticionDescargaMasivaTercerosEntrada", "peticionDescarga", { IdPaquete: idPaquete, RfcSolicitante: firma?.rfc });

/* ──── Lo que contesta el SAT ──── */
// Sin depender del navegador: se busca la etiqueta por su nombre (con o sin prefijo) y se leen sus atributos.
const etiqueta = (xml, nombre) => { const m = String(xml || "").match(new RegExp(`<(?:[\\w-]+:)?${nombre}\\b([^>]*?)(/?)>`)); return m ? { attrs: m[1], vacia: m[2] === "/", fin: m.index + m[0].length } : null; };
const atr = (attrs, nombre) => { const m = String(attrs || "").match(new RegExp(`(?:^|\\s)${nombre}="([^"]*)"`)); return m ? m[1].replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&") : null; };
const contenido = (xml, nombre) => { const t = etiqueta(xml, nombre); if (!t || t.vacia) return null; const resto = String(xml).slice(t.fin), m = resto.match(new RegExp(`</(?:[\\w-]+:)?${nombre}>`)); return m ? resto.slice(0, m.index).trim() : null; };

// Lo que el SAT dice con sus códigos, en palabras del rancho.
export const CODIGOS = {
  "300": "El SAT no reconoce a quien pide (¿la e.firma es de este RFC?).",
  "301": "El SAT dice que la petición está mal formada.",
  "302": "El SAT dice que la firma está mal formada.",
  "303": "El SAT dice que la firma no corresponde a este RFC.",
  "304": "El SAT dice que el certificado de la e.firma está revocado o caduco.",
  "305": "El SAT dice que el certificado no es válido.",
  "404": "El SAT tuvo un error que no controla. Inténtalo más tarde.",
  "5002": "Ya se pidió ese mismo periodo las veces que el SAT permite. Cambia aunque sea un día del periodo.",
  "5003": "El periodo trae más comprobantes de los que el SAT entrega de una vez. Pide un periodo más corto.",
  "5004": "El SAT no encontró comprobantes en ese periodo.",
  "5005": "Ya hay una solicitud igual en proceso con el SAT.",
  "5011": "Se llegó al límite de descargas de ese paquete por día.",
};
export const ESTADOS_SOLICITUD = { 1: "aceptada", 2: "en_proceso", 3: "terminada", 4: "error", 5: "rechazada", 6: "vencida" };
const queDice = (cod, mensaje) => CODIGOS[cod] || (mensaje ? `El SAT dice: ${mensaje}` : `El SAT contestó con el código ${cod}.`);

// Un error del servicio (fault de SOAP) también se dice.
const falla = (xml) => { const f = contenido(xml, "faultstring"); return f ? { ok: false, dice: `El SAT rechazó la petición: ${f.replace(/<[^>]+>/g, "")}` } : null; };

export function leerAutentica(xml) {
  const token = contenido(xml, "AutenticaResult");
  if (token) return { ok: true, token };
  return falla(xml) || { ok: false, dice: "El SAT no dio permiso (no contestó con su clave de acceso)." };
}
export function leerSolicitud(xml) {
  const t = etiqueta(xml, "SolicitaDescarga(?:Recibidos|Emitidos)?Result");
  if (!t) return falla(xml) || { ok: false, dice: "El SAT no contestó la solicitud." };
  const cod = atr(t.attrs, "CodEstatus"), id = atr(t.attrs, "IdSolicitud"), mensaje = atr(t.attrs, "Mensaje");
  if (cod === "5000" && id) return { ok: true, idSolicitud: id, mensaje };
  return { ok: false, codigo: cod, dice: queDice(cod, mensaje) };
}
export function leerVerifica(xml) {
  const t = etiqueta(xml, "VerificaSolicitudDescargaResult");
  if (!t) return falla(xml) || { ok: false, dice: "El SAT no contestó cómo va la solicitud." };
  const cod = atr(t.attrs, "CodEstatus"), mensaje = atr(t.attrs, "Mensaje");
  if (cod !== "5000") return { ok: false, codigo: cod, dice: queDice(cod, mensaje) };
  const estado = ESTADOS_SOLICITUD[Number(atr(t.attrs, "EstadoSolicitud"))] || "desconocido";
  const codSol = atr(t.attrs, "CodigoEstadoSolicitud");
  const paquetes = [...String(xml).matchAll(/<(?:[\w-]+:)?IdsPaquetes>([^<]+)<\/(?:[\w-]+:)?IdsPaquetes>/g)].map(m => m[1].trim());
  const numero = Number(atr(t.attrs, "NumeroCFDIs") || 0);
  const r = { ok: true, estado, numero, paquetes, mensaje };
  if (estado === "terminada" && codSol === "5004") return { ...r, sinComprobantes: true };
  if (estado === "error" || estado === "rechazada" || estado === "vencida") return { ...r, ok: false, dice: codSol && codSol !== "5000" ? queDice(codSol, mensaje) : `El SAT dice que la solicitud quedó ${estado}${mensaje ? `: ${mensaje}` : ""}.` };
  return r;
}
export function leerDescarga(xml) {
  const r = etiqueta(xml, "respuesta");
  const cod = r ? atr(r.attrs, "CodEstatus") : null, mensaje = r ? atr(r.attrs, "Mensaje") : null;
  const paquete = contenido(xml, "Paquete");
  if (paquete) return { ok: true, paqueteBase64: paquete.replace(/\s+/g, "") };
  if (cod && cod !== "5000") return { ok: false, codigo: cod, dice: queDice(cod, mensaje) };
  return falla(xml) || { ok: false, dice: "El SAT no entregó el paquete." };
}

/* ──── El periodo que se pide ──── */
// De entrada, el mes pasado completo (es lo que se pide en un cierre).
export function mesPasado(hoy) {
  const [a, m] = hoy.split("-").map(Number), am = m === 1 ? a - 1 : a, mm = m === 1 ? 12 : m - 1;
  const ultimo = new Date(Date.UTC(am, mm, 0)).getUTCDate();
  return { desde: `${am}-${String(mm).padStart(2, "0")}-01`, hasta: `${am}-${String(mm).padStart(2, "0")}-${String(ultimo).padStart(2, "0")}` };
}
export function revisarPeriodo({ desde, hasta, hoy }) {
  const f = /^\d{4}-\d{2}-\d{2}$/;
  if (!f.test(desde || "") || !f.test(hasta || "")) return { ok: false, dice: "Falta decir desde y hasta qué día." };
  if (hasta < desde) return { ok: false, dice: "El periodo termina antes de empezar." };
  if (hoy && desde > hoy) return { ok: false, dice: "El periodo empieza después de hoy." };
  return { ok: true };
}
// Lo que se recuerda de cada solicitud (en ESTE aparato; no lleva nada de la e.firma).
export const claveDeSolicitud = ({ rfc, tipo, desde, hasta }) => `${rfc}|${tipo}|${desde}|${hasta}`;
export const NOMBRE_DE_TIPO = { recibidos: "Recibidas (lo que te facturaron)", emitidos: "Emitidas (lo que facturaste)" };

/* ──── Una conexión con el SAT: los cuatro pasos, con el permiso de cinco minutos renovado solo ──── */
// `pedir({ paso, sobre, token })` es quien lleva la petición (la función del servidor, o un SAT de mentira en las
// pruebas) y regresa { estado, cuerpo } o { error, dice }. Nada de esto se guarda.
export function conexionSat(firma, pedir, { reloj = () => new Date() } = {}) {
  let token = null, desde = 0;
  const llamar = async (paso, sobre, conToken = true) => {
    const r = await pedir({ paso, sobre, ...(conToken ? { token } : {}) });
    if (!r || r.error) return { ok: false, dice: r?.dice || "No se pudo hablar con el SAT." };
    return { ok: true, cuerpo: String(r.cuerpo || "") };
  };
  const permiso = async () => {
    if (token && reloj().getTime() - desde < 4 * 60000) return { ok: true };
    const r = await llamar("autentica", await sobreAutentica(firma, { ahora: reloj() }), false);
    if (!r.ok) return r;
    const a = leerAutentica(r.cuerpo);
    if (!a.ok) return a;
    token = a.token; desde = reloj().getTime(); return { ok: true };
  };
  const conPermiso = async (paso, armar, leer) => {
    const p = await permiso(); if (!p.ok) return p;
    const r = await llamar(paso, await armar()); if (!r.ok) return r;
    return leer(r.cuerpo);
  };
  return {
    autenticar: permiso,
    solicitar: ({ tipo, desde: d, hasta }) => conPermiso(tipo === "emitidos" ? "solicita_emitidos" : "solicita_recibidos", () => sobreSolicitud(firma, { tipo, desde: d, hasta }), leerSolicitud),
    verificar: (idSolicitud) => conPermiso("verifica", () => sobreVerifica(firma, idSolicitud), leerVerifica),
    descargar: (idPaquete) => conPermiso("descarga", () => sobreDescarga(firma, idPaquete), leerDescarga),
  };
}
// Base64 → bytes, sin depender de Buffer (en el navegador y en node).
export function deBase64(b64) { const bin = atob(String(b64 || "")); const out = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i); return out; }

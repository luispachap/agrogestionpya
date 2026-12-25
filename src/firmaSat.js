// ABRIR LA E.FIRMA EN EL APARATO (FIEL: el .cer, el .key y su contraseña) para firmar las peticiones de la descarga
// masiva. **No se guarda en ningún lado**: ni en la base, ni en el servidor, ni en el teléfono. Vive en la memoria de la
// pantalla mientras está abierta y se olvida al salir. La librería de criptografía se baja sólo aquí (import dinámico).
//
// Devuelve { ok, firma } o { ok: false, dice }. `firma` trae lo público (RFC, nombre, vigencia, certificado) y dos
// funciones: `digerir(texto)` (SHA-1 en base64) y `firmar(texto)` (RSA-SHA1 en base64). La llave privada sólo existe
// dentro de esas funciones.
import { fechaDicha } from "./calculos.js";

const cargarForge = async () => { const m = await import("node-forge"); return m.default || m; };

const NOMBRES_CORTOS = { "2.5.4.3": "CN", "2.5.4.6": "C", "2.5.4.7": "L", "2.5.4.8": "ST", "2.5.4.10": "O", "2.5.4.11": "OU", "2.5.4.9": "street", "2.5.4.17": "postalCode", "1.2.840.113549.1.9.1": "emailAddress", "2.5.4.45": "x500UniqueIdentifier", "2.5.4.5": "serialNumber", "1.2.840.113549.1.9.2": "unstructuredName", "2.5.4.41": "name" };
const escRfc4514 = (v) => String(v).replace(/([,+"\\<>;=])/g, "\\$1").replace(/^([ #])/, "\\$1").replace(/ $/, "\\ ");
// El emisor del certificado como lo escribe el estándar (RFC 4514): del último al primero, separado por comas.
export const nombreRfc4514 = (atributos) => [...(atributos || [])].reverse().map(a => `${NOMBRES_CORTOS[a.type] || a.type}=${escRfc4514(a.value)}`).join(",");
// El número de serie viene en hexadecimal; en la firma va en decimal.
export const serieDecimal = (hex) => BigInt(`0x${String(hex || "0").replace(/[^0-9a-f]/gi, "") || "0"}`).toString(10);
// El RFC está en el atributo 2.5.4.45 («RFC / CURP» en persona física).
export const rfcDe = (atributos) => { const a = (atributos || []).find(x => x.type === "2.5.4.45"); return a ? String(a.value).split("/")[0].trim().toUpperCase() : null; };
const valorDe = (atributos, tipo) => (atributos || []).find(x => x.type === tipo)?.value || null;

const aBinario = (bytes) => { let s = ""; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)); return s; };

export async function abrirFirma({ cer, key, contrasena, hoy = new Date() }) {
  if (!cer?.length) return { ok: false, dice: "Falta el archivo .cer de la e.firma." };
  if (!key?.length) return { ok: false, dice: "Falta el archivo .key de la e.firma." };
  if (!contrasena) return { ok: false, dice: "Falta la contraseña de la e.firma." };
  const forge = await cargarForge();
  let cert;
  try { cert = forge.pki.certificateFromAsn1(forge.asn1.fromDer(aBinario(cer))); }
  catch { return { ok: false, dice: "El .cer no se pudo leer. ¿Es el certificado de la e.firma (termina en .cer)?" }; }
  // El certificado de sello (CSD) también es .cer/.key, pero NO sirve para la descarga: trae «sucursal» (OU).
  if (valorDe(cert.subject.attributes, "2.5.4.11")) return { ok: false, dice: "Ése es un certificado de sello digital (CSD), el de facturar. Para la descarga masiva se usa la e.firma (FIEL)." };
  let llave;
  try {
    const info = forge.pki.decryptPrivateKeyInfo(forge.asn1.fromDer(aBinario(key)), contrasena);
    if (!info) return { ok: false, dice: "La contraseña no abre el .key. Revísala (distingue mayúsculas)." };
    llave = forge.pki.privateKeyFromAsn1(info);
  } catch { return { ok: false, dice: "La contraseña no abre el .key, o el .key no es de una e.firma." }; }
  if (llave.n.compareTo(cert.publicKey.n) !== 0) return { ok: false, dice: "El .key no es pareja de ese .cer: son de e.firmas distintas." };
  const vence = cert.validity.notAfter, desde = cert.validity.notBefore;
  if (vence < hoy) return { ok: false, dice: `La e.firma venció el ${fechaDicha(vence.toISOString())}. Hay que renovarla con el SAT.` };
  if (desde > hoy) return { ok: false, dice: "La e.firma todavía no está vigente." };
  const rfc = rfcDe(cert.subject.attributes);
  if (!rfc) return { ok: false, dice: "El certificado no dice su RFC: ¿es de una e.firma del SAT?" };
  const firma = {
    rfc,
    nombre: valorDe(cert.subject.attributes, "2.5.4.41") || valorDe(cert.subject.attributes, "2.5.4.3") || "",
    vence: vence.toISOString().slice(0, 10),
    certificado: forge.util.encode64(forge.asn1.toDer(forge.pki.certificateToAsn1(cert)).getBytes()),
    emisor: nombreRfc4514(cert.issuer.attributes),
    serie: serieDecimal(cert.serialNumber),
    digerir: async (texto) => { const md = forge.md.sha1.create(); md.update(texto, "utf8"); return forge.util.encode64(md.digest().getBytes()); },
    firmar: async (texto) => { const md = forge.md.sha1.create(); md.update(texto, "utf8"); return forge.util.encode64(llave.sign(md)); },
  };
  return { ok: true, firma };
}

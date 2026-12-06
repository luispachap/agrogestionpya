// Fabrica una e.firma DE MENTIRA para las pruebas (un certificado hecho aquí, con un RFC genérico; el SAT no la
// reconocería). Uso: node pruebas/apoyo/efirma_de_mentira.mjs <carpeta> <contraseña>  →  escribe prueba.cer y prueba.key
import forge from "node-forge";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
const [dir, contrasena] = process.argv.slice(2);
const par = forge.pki.rsa.generateKeyPair({ bits: 1024, e: 0x10001 });
const cert = forge.pki.createCertificate();
cert.publicKey = par.publicKey; cert.serialNumber = "3330303031303030303030353030303033343136";
cert.validity.notBefore = new Date(Date.now() - 30 * 864e5); cert.validity.notAfter = new Date(Date.now() + 3 * 365 * 864e5);
cert.setSubject([{ name: "commonName", value: "PERSONA DE PRUEBA" }, { type: "2.5.4.41", value: "PERSONA DE PRUEBA" }, { type: "2.5.4.45", value: "XAXX010101000 / XEXX010101HNEXXXA4", valueTagClass: forge.asn1.Type.PRINTABLESTRING }]);
cert.setIssuer([{ name: "commonName", value: "AC DE PRUEBA" }, { name: "countryName", value: "MX" }]);
cert.sign(par.privateKey, forge.md.sha256.create());
const bin = (s) => Buffer.from(s, "binary");
writeFileSync(join(dir, "prueba.cer"), bin(forge.asn1.toDer(forge.pki.certificateToAsn1(cert)).getBytes()));
const info = forge.pki.wrapRsaPrivateKey(forge.pki.privateKeyToAsn1(par.privateKey));
writeFileSync(join(dir, "prueba.key"), bin(forge.asn1.toDer(forge.pki.encryptPrivateKeyInfo(info, contrasena, { algorithm: "3des" })).getBytes()));

// La descarga masiva del SAT, probada SIN red y SIN una e.firma de verdad: aquí se fabrica una e.firma de mentira (un
// certificado hecho en la prueba, con un RFC genérico) y se comprueba lo que el SAT va a revisar: que cada petición
// está bien firmada, que lo que se digiere es lo mismo que sale de canonicalizar el XML con una librería de verdad
// (xml-crypto), y que lo que contesta el SAT se lee bien, también cuando dice que no.
import { test } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import forge from "node-forge";
import { DOMParser } from "@xmldom/xmldom";
import xmlCrypto from "xml-crypto";
import { createRequire } from "node:module";
const { SignedXml } = xmlCrypto;
const { ExclusiveCanonicalization } = createRequire(import.meta.url)("xml-crypto/lib/exclusive-canonicalization");
import { sobreAutentica, sobreSolicitud, sobreVerifica, sobreDescarga, leerAutentica, leerSolicitud, leerVerifica, leerDescarga, mesPasado, revisarPeriodo, SERVICIO } from "./satDescarga.js";
import { abrirFirma, nombreRfc4514, serieDecimal } from "./firmaSat.js";
import { abrirZip, esZip } from "./zip.js";

const RFC = "XAXX010101000";
// Una e.firma de mentira, armada como las del SAT: el RFC en el atributo 2.5.4.45 («RFC / CURP») y el .key cifrado.
function eFirmaDeMentira({ conSucursal = false, vence = new Date(Date.now() + 365 * 864e5), llaveDeOtra = false } = {}) {
  const par = forge.pki.rsa.generateKeyPair({ bits: 1024, e: 0x10001 });
  const otra = llaveDeOtra ? forge.pki.rsa.generateKeyPair({ bits: 1024, e: 0x10001 }) : par;
  const cert = forge.pki.createCertificate();
  cert.publicKey = par.publicKey; cert.serialNumber = "3330303031303030303030353030303033343136";
  cert.validity.notBefore = new Date(Date.now() - 864e5); cert.validity.notAfter = vence;
  const sujeto = [{ name: "commonName", value: "PERSONA DE PRUEBA" }, { type: "2.5.4.41", value: "PERSONA DE PRUEBA" }, { type: "2.5.4.45", value: `${RFC} / XEXX010101HNEXXXA4`, valueTagClass: forge.asn1.Type.PRINTABLESTRING }];
  if (conSucursal) sujeto.push({ type: "2.5.4.11", value: "Sucursal 1" });
  cert.setSubject(sujeto);
  cert.setIssuer([{ name: "commonName", value: "AC DE PRUEBA" }, { name: "organizationName", value: "SERVICIO DE PRUEBA" }, { name: "countryName", value: "MX" }]);
  cert.sign(par.privateKey, forge.md.sha256.create());
  const derCert = forge.asn1.toDer(forge.pki.certificateToAsn1(cert)).getBytes();
  const info = forge.pki.wrapRsaPrivateKey(forge.pki.privateKeyToAsn1(otra.privateKey));
  const cifrada = forge.pki.encryptPrivateKeyInfo(info, "Contra123", { algorithm: "3des" });
  const derKey = forge.asn1.toDer(cifrada).getBytes();
  const aBytes = (s) => Uint8Array.from(s, c => c.charCodeAt(0));
  return { cer: aBytes(derCert), key: aBytes(derKey), pem: forge.pki.certificateToPem(cert) };
}
const MENTIRA = eFirmaDeMentira();

test("la_efirma_se_abre_en_el_aparato_con_su_rfc_y_su_vigencia", async () => {
  const r = await abrirFirma({ ...MENTIRA, contrasena: "Contra123" });
  assert.equal(r.ok, true, r.dice);
  assert.equal(r.firma.rfc, RFC);
  assert.equal(r.firma.serie, serieDecimal("3330303031303030303030353030303033343136"));
  assert.match(r.firma.emisor, /^C=MX,O=SERVICIO DE PRUEBA,CN=AC DE PRUEBA$/);
  assert.equal(typeof r.firma.firmar, "function");
  assert.equal(JSON.stringify(r.firma).includes("PRIVATE"), false, "la llave no sale en lo que se puede copiar");
});

test("la_efirma_que_no_abre_dice_por_que_sin_adivinar", async () => {
  assert.match((await abrirFirma({ ...MENTIRA, contrasena: "otra" })).dice, /contraseña/);
  assert.match((await abrirFirma({ cer: MENTIRA.cer, contrasena: "x" })).dice, /\.key/);
  assert.match((await abrirFirma({ cer: Uint8Array.from([1, 2, 3]), key: MENTIRA.key, contrasena: "Contra123" })).dice, /\.cer/);
  const csd = eFirmaDeMentira({ conSucursal: true });
  assert.match((await abrirFirma({ ...csd, contrasena: "Contra123" })).dice, /sello digital/);
  const vieja = eFirmaDeMentira({ vence: new Date(Date.now() - 864e5) });
  assert.match((await abrirFirma({ ...vieja, contrasena: "Contra123" })).dice, /venció/);
  const dispareja = eFirmaDeMentira({ llaveDeOtra: true });
  assert.match((await abrirFirma({ ...dispareja, contrasena: "Contra123" })).dice, /pareja/);
});

test("un_key_cifrado_con_openssl_como_los_del_sat_tambien_se_abre", async () => {
  const dir = mkdtempSync(join(tmpdir(), "efirma-"));
  execFileSync("openssl", ["genrsa", "-out", join(dir, "k.pem"), "1024"], { stdio: "ignore" });
  execFileSync("openssl", ["pkcs8", "-topk8", "-v2", "des3", "-v2prf", "hmacWithSHA1", "-in", join(dir, "k.pem"), "-outform", "DER", "-out", join(dir, "k.key"), "-passout", "pass:Abc12345"], { stdio: "ignore" });
  const derKey = readFileSync(join(dir, "k.key"));
  const priv = forge.pki.privateKeyFromPem(readFileSync(join(dir, "k.pem"), "utf8"));
  const cert = forge.pki.createCertificate();
  cert.publicKey = forge.pki.setRsaPublicKey(priv.n, priv.e); cert.serialNumber = "01";
  cert.validity.notBefore = new Date(Date.now() - 864e5); cert.validity.notAfter = new Date(Date.now() + 864e5);
  cert.setSubject([{ type: "2.5.4.45", value: RFC, valueTagClass: forge.asn1.Type.PRINTABLESTRING }]); cert.setIssuer([{ name: "commonName", value: "AC" }]);
  cert.sign(priv, forge.md.sha256.create());
  const cer = Uint8Array.from(forge.asn1.toDer(forge.pki.certificateToAsn1(cert)).getBytes(), c => c.charCodeAt(0));
  const r = await abrirFirma({ cer, key: new Uint8Array(derKey), contrasena: "Abc12345" });
  assert.equal(r.ok, true, r.dice);
});

const parse = (xml) => new DOMParser().parseFromString(xml, "text/xml");
const c14n = (nodo) => new ExclusiveCanonicalization().process(nodo, {}).toString();
const sha1 = (t) => crypto.createHash("sha1").update(t, "utf8").digest("base64");
const hijos = (n, nombre) => Array.from(n.getElementsByTagNameNS("*", nombre));

test("la_peticion_de_autenticar_va_firmada_y_la_verifica_una_libreria_de_firmas_xml", async () => {
  const { firma } = await abrirFirma({ ...MENTIRA, contrasena: "Contra123" });
  const xml = await sobreAutentica(firma, { ahora: new Date("2026-12-06T18:00:00Z"), id: "uuid-prueba-1" });
  const doc = parse(xml), sig = hijos(doc, "Signature")[0];
  const v = new SignedXml({ publicCert: MENTIRA.pem, idAttributes: ["Id"] });
  v.loadSignature(sig);
  assert.equal(v.checkSignature(xml), true, "la firma y el digesto del sello de tiempo cuadran");
  assert.match(xml, /<u:Expires>2026-12-06T18:05:00.000Z<\/u:Expires>/);
});

for (const [nombre, armar, operacion] of [
  ["recibidas", (f) => sobreSolicitud(f, { tipo: "recibidos", desde: "2026-11-01", hasta: "2026-11-30" }), "SolicitaDescargaRecibidos"],
  ["emitidas", (f) => sobreSolicitud(f, { tipo: "emitidos", desde: "2026-11-01", hasta: "2026-11-30" }), "SolicitaDescargaEmitidos"],
  ["verificar", (f) => sobreVerifica(f, "4e80345d-917f-40bb-a98f-4a73939343c5"), "VerificaSolicitudDescarga"],
  ["descargar", (f) => sobreDescarga(f, "4E80345D-917F-40BB-A98F-4A73939343C5_01"), "PeticionDescargaMasivaTercerosEntrada"],
]) test(`la_peticion_de_${nombre}_digiere_lo_mismo_que_la_canonicalizacion_de_verdad_y_va_firmada`, async () => {
  const { firma } = await abrirFirma({ ...MENTIRA, contrasena: "Contra123" });
  const xml = await armar(firma), doc = parse(xml);
  const op = hijos(doc, operacion)[0], sig = hijos(doc, "Signature")[0];
  const digesto = hijos(sig, "DigestValue")[0].textContent, valor = hijos(sig, "SignatureValue")[0].textContent;
  // Lo que el SAT digiere: el elemento de la petición SIN la firma, en forma canónica.
  const copia = op.cloneNode(true); const s = hijos(copia, "Signature")[0]; s.parentNode.removeChild(s);
  assert.equal(sha1(c14n(copia)), digesto, "el digesto es el de la forma canónica del elemento");
  const info = c14n(hijos(sig, "SignedInfo")[0]);
  assert.equal(crypto.verify("RSA-SHA1", Buffer.from(info, "utf8"), MENTIRA.pem, Buffer.from(valor, "base64")), true, "la firma es de la e.firma");
  assert.equal(hijos(sig, "X509SerialNumber")[0].textContent, firma.serie);
  assert.match(xml, new RegExp(`RfcSolicitante="${RFC}"`));
});

test("se_piden_sólo_los_xml_vigentes_del_rfc_de_la_efirma", async () => {
  const { firma } = await abrirFirma({ ...MENTIRA, contrasena: "Contra123" });
  const rec = await sobreSolicitud(firma, { tipo: "recibidos", desde: "2026-11-01", hasta: "2026-11-30" });
  assert.match(rec, /EstadoComprobante="Vigente" FechaFinal="2026-11-30T23:59:59" FechaInicial="2026-11-01T00:00:00" RfcReceptor="XAXX010101000" RfcSolicitante="XAXX010101000" TipoSolicitud="CFDI"/);
  const emi = await sobreSolicitud(firma, { tipo: "emitidos", desde: "2026-11-01", hasta: "2026-11-30" });
  assert.match(emi, /RfcEmisor="XAXX010101000"/); assert.doesNotMatch(emi, /RfcReceptor/);
  assert.ok(Object.values(SERVICIO).every(s => s.url.startsWith("https://") && s.url.includes(".sat.gob.mx")));
});

test("lo_que_contesta_el_sat_se_lee_tambien_cuando_dice_que_no", () => {
  assert.deepEqual(leerAutentica(`<s:Envelope xmlns:s="x"><s:Body><AutenticaResponse xmlns="y"><AutenticaResult>eyJ0b2tlbg</AutenticaResult></AutenticaResponse></s:Body></s:Envelope>`), { ok: true, token: "eyJ0b2tlbg" });
  assert.match(leerAutentica(`<s:Envelope><s:Body><s:Fault><faultcode>a:InvalidSecurity</faultcode><faultstring xml:lang="en-US">An error occurred when verifying security for the message.</faultstring></s:Fault></s:Body></s:Envelope>`).dice, /rechazó.*verifying/);
  assert.deepEqual(leerSolicitud(`<SolicitaDescargaRecibidosResult IdSolicitud="abc-1" RfcSolicitante="${RFC}" CodEstatus="5000" Mensaje="Solicitud Aceptada"/>`), { ok: true, idSolicitud: "abc-1", mensaje: "Solicitud Aceptada" });
  assert.match(leerSolicitud(`<SolicitaDescargaRecibidosResult CodEstatus="5002" Mensaje="Se han agotado las solicitudes de por vida"/>`).dice, /Cambia aunque sea un día/);
  assert.match(leerSolicitud(`<SolicitaDescargaEmitidosResult CodEstatus="305" Mensaje="Certificado Inválido"/>`).dice, /no es válido/);
  const lista = leerVerifica(`<VerificaSolicitudDescargaResult CodEstatus="5000" EstadoSolicitud="3" CodigoEstadoSolicitud="5000" NumeroCFDIs="12" Mensaje="Solicitud Aceptada"><IdsPaquetes>P_01</IdsPaquetes><IdsPaquetes>P_02</IdsPaquetes></VerificaSolicitudDescargaResult>`);
  assert.deepEqual([lista.ok, lista.estado, lista.numero, lista.paquetes], [true, "terminada", 12, ["P_01", "P_02"]]);
  assert.equal(leerVerifica(`<VerificaSolicitudDescargaResult CodEstatus="5000" EstadoSolicitud="2" CodigoEstadoSolicitud="5000" NumeroCFDIs="0"/>`).estado, "en_proceso");
  assert.equal(leerVerifica(`<VerificaSolicitudDescargaResult CodEstatus="5000" EstadoSolicitud="3" CodigoEstadoSolicitud="5004" NumeroCFDIs="0"/>`).sinComprobantes, true);
  assert.match(leerVerifica(`<VerificaSolicitudDescargaResult CodEstatus="5000" EstadoSolicitud="5" CodigoEstadoSolicitud="5003" NumeroCFDIs="0"/>`).dice, /periodo más corto/);
  assert.deepEqual(leerDescarga(`<s:Envelope><s:Header><h:respuesta CodEstatus="5000" Mensaje="Solicitud Aceptada" xmlns:h="z"/></s:Header><s:Body><RespuestaDescargaMasivaTercerosSalida><Paquete>UEsDBA\n==</Paquete></RespuestaDescargaMasivaTercerosSalida></s:Body></s:Envelope>`), { ok: true, paqueteBase64: "UEsDBA==" });
  assert.match(leerDescarga(`<h:respuesta CodEstatus="5011" Mensaje="Límite de descargas por folio por día"/>`).dice, /por día/);
});

test("el_periodo_de_entrada_es_el_mes_pasado_completo", () => {
  assert.deepEqual(mesPasado("2026-12-06"), { desde: "2026-11-01", hasta: "2026-11-30" });
  assert.deepEqual(mesPasado("2027-01-15"), { desde: "2026-12-01", hasta: "2026-12-31" });
  assert.deepEqual(mesPasado("2028-03-01"), { desde: "2028-02-01", hasta: "2028-02-29" });
  assert.equal(revisarPeriodo({ desde: "2026-11-30", hasta: "2026-11-01" }).ok, false);
  assert.equal(revisarPeriodo({ desde: "2026-12-07", hasta: "2026-12-08", hoy: "2026-12-06" }).ok, false);
  assert.equal(nombreRfc4514([{ type: "2.5.4.3", value: "A,B" }, { type: "2.5.4.6", value: "MX" }]), "C=MX,CN=A\\,B");
});

test("el_zip_del_sat_se_abre_en_el_aparato_con_sus_xml", async () => {
  const dir = mkdtempSync(join(tmpdir(), "zip-"));
  execFileSync("sh", ["-c", `cd ${dir} && mkdir sub && printf '<cfdi:Comprobante Total="100.00"/>' > a.xml && printf '%0500d' 0 > sub/b.xml && zip -q -r paquete.zip a.xml sub && zip -q -0 solo.zip a.xml`]);
  const r = await abrirZip(new Uint8Array(readFileSync(join(dir, "paquete.zip"))));
  assert.equal(r.error, undefined);
  assert.deepEqual(r.archivos.map(a => [a.ruta, a.nombre, a.bytes.length]).sort(), [["", "a.xml", 34], ["sub", "b.xml", 500]]);
  assert.equal(new TextDecoder().decode(r.archivos.find(a => a.nombre === "a.xml").bytes), '<cfdi:Comprobante Total="100.00"/>');
  const sin = await abrirZip(new Uint8Array(readFileSync(join(dir, "solo.zip"))));
  assert.equal(sin.archivos.length, 1);
  assert.equal(esZip(Uint8Array.from([1, 2, 3, 4])), false);
  const roto = new Uint8Array(readFileSync(join(dir, "paquete.zip"))).slice(0, 60);
  assert.match((await abrirZip(roto)).error, /incompleto|dañado/);
});

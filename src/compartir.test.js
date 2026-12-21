import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { sirveComoPapel, notaDeLoCompartido, queLlego, VIGENCIA_MS } from "./compartir.js";

test("de_lo_compartido_sirven_fotos_pdf_y_el_xml_de_una_factura_y_no_un_audio", () => {
  assert.equal(sirveComoPapel({ nombre: "IMG-20261206-WA0007.jpg", tipo: "image/jpeg" }), true);
  assert.equal(sirveComoPapel({ nombre: "factura.xml", tipo: "text/xml" }), true);
  assert.equal(sirveComoPapel({ nombre: "estado.pdf", tipo: "application/pdf" }), true);
  assert.equal(sirveComoPapel({ nombre: "factura.XML", tipo: "" }), true);
  assert.equal(sirveComoPapel({ nombre: "PTT-20261206-WA0001.opus", tipo: "audio/ogg" }), false);
});

test("lo_que_decia_el_mensaje_se_queda_como_nota_sin_repetirse", () => {
  assert.equal(notaDeLoCompartido({ titulo: "son unos muelles", texto: "son  unos muelles\npara la camioneta" }), "son unos muelles para la camioneta");
  assert.equal(notaDeLoCompartido({}), "");
  assert.equal(notaDeLoCompartido({ texto: "x".repeat(600) }).length, 498);
});

test("lo_compartido_va_a_papeles_si_trae_papeles_y_a_la_conversacion_si_solo_trae_texto", () => {
  const ahora = 1_000_000_000_000, meta = { cuando: ahora - 1000, texto: "pagué 800 de diésel" };
  const foto = { nombre: "a.jpg", tipo: "image/jpeg" }, audio = { nombre: "b.opus", tipo: "audio/ogg" };
  assert.deepEqual(queLlego(meta, [foto, audio], ahora), { papeles: [foto], noSirven: 1, nota: "pagué 800 de diésel", destino: "papeles" });
  assert.equal(queLlego(meta, [], ahora).destino, "chat");
  assert.equal(queLlego({ cuando: ahora }, [audio], ahora), null);
});

test("lo_compartido_que_nadie_abrio_en_un_dia_ya_no_se_ofrece", () => {
  const ahora = 1_000_000_000_000;
  assert.equal(queLlego({ cuando: ahora - VIGENCIA_MS - 1, texto: "x" }, [], ahora), null);
  assert.equal(queLlego(null, [], ahora), null);
});

test("el_telefono_ofrece_agrogestion_al_compartir_y_el_trabajador_de_servicio_lo_recoge_y_no_lo_borra_al_actualizarse", () => {
  const m = JSON.parse(readFileSync(new URL("../public/manifest.json", import.meta.url), "utf8"));
  assert.equal(m.share_target.action, "/compartir");
  assert.equal(m.share_target.method, "POST");
  assert.equal(m.share_target.params.files[0].name, "archivos");
  const sw = readFileSync(new URL("../public/sw.js", import.meta.url), "utf8");
  assert.match(sw, /pathname === "\/compartir"/);
  assert.match(sw, /k !== CACHE_COMPARTIDO/);
  assert.match(sw, /fd\.getAll\("archivos"\)/);
  assert.match(sw, /fd\.get\("texto"\)/);
});

test("el_trabajador_de_servicio_no_guarda_datos_de_fuera_como_el_pronostico_del_clima", () => {
  // 21 dic (Luis: «el clima ya no jaló»): guardaba para siempre todo lo externo; el pronóstico se quedó en el del primer día.
  const sw = readFileSync(new URL("../public/sw.js", import.meta.url), "utf8");
  const lista = JSON.parse(sw.match(/const EXTERNOS_QUE_NO_CAMBIAN = (\[[^\]]+\])/)[1]);
  for (const dato of ["open-meteo.com", "planetarycomputer.microsoft.com", "sat.gob.mx", "huggingface.co"]) assert.ok(!lista.some(h => h.endsWith(dato) || dato.endsWith(h)), `${dato} es un dato vivo: no se guarda`);
  assert.match(sw, /if \(esExterno\) \{\s*if \(!EXTERNOS_QUE_NO_CAMBIAN\.some\([^\n]+\)\) return;/, "lo externo que no está en la lista no se intercepta");
  assert.ok(!/agrogestion-ext-v2/.test(sw.replace(/\/\/.*$/gm, "")), "el cajón viejo, con el pronóstico congelado, se tira al activar");
});

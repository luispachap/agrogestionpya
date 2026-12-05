// EL AGRÓNOMO DICE QUÉ HAY SEMBRADO (hoja 60), atacando la base como quien se brinca la app.
// Lo que se le dio: dar de alta y corregir siembras (sin tocar el presupuesto), borrar sólo las suyas, y de una parcela
// que ya existe sólo sus hectáreas y su cultivo. Lo que NO se le dio tiene que seguir negado.
import { test, before } from "node:test";
import assert from "node:assert/strict";
import { armarBase, como, verdad, CUENTAS } from "./base.mjs";

let db;
const P = "p1763500000000ab12cd3", S_ADMIN = "si1763500000000ad00001", S_MIA = "si1763500000000ag00001";
const datos = (o) => JSON.stringify({ _espacio: "prueba", ...o });
before(async () => {
  db = await armarBase();
  if (!(await verdad(db, "select espacio from operacion"))[0]?.espacio) await verdad(db, "select sellar_espacio('prueba')");
  // Lo que ya había: una parcela y una siembra con presupuesto, las dos de la administración.
  assert.ok((await como(db, "luis", "insert into parcelas (id, rancho_id, nombre, datos) values ($1, 'r1', 'SAN FELIPE 1', $2)", [P, datos({ _nace: "n-p", clave: "SF1", nota: "DE LA ADMINISTRACIÓN" })])).ok);
  assert.ok((await como(db, "luis", "insert into siembras (id, parcela_id, cultivo_id, estado, datos) values ($1, $2, 'cul_ajo', 'activa', $3)", [S_ADMIN, P, datos({ _nace: "n-s1", presupuesto: 50000, fechaSiembra: "2026-10-01" })])).ok);
});
const parcela = async () => (await verdad(db, "select * from parcelas where id = $1", [P]))[0];
const siembra = async (id) => (await verdad(db, "select * from siembras where id = $1", [id]))[0];
// Como sube la app: el renglón entero, encima de lo que haya.
const subirParcela = (quien, f) => como(db, quien, `insert into parcelas (id, rancho_id, nombre, cultivo, datos, actualizado) values ($1, $2, $3, $4, $5, now())
  on conflict (id) do update set rancho_id = excluded.rancho_id, nombre = excluded.nombre, cultivo = excluded.cultivo, datos = excluded.datos, actualizado = excluded.actualizado`, [f.id, f.rancho_id, f.nombre, f.cultivo, JSON.stringify(f.datos)]);
const subirSiembra = (quien, f) => como(db, quien, `insert into siembras (id, parcela_id, cultivo_id, estado, datos, actualizado) values ($1, $2, $3, $4, $5, now())
  on conflict (id) do update set parcela_id = excluded.parcela_id, cultivo_id = excluded.cultivo_id, estado = excluded.estado, datos = excluded.datos, actualizado = excluded.actualizado`, [f.id, f.parcela_id, f.cultivo_id, f.estado, JSON.stringify(f.datos)]);

test("el_agronomo_le_pone_hectareas_y_cultivo_a_una_parcela_que_ya_existe_subiendola_como_la_sube_la_app", async () => {
  const r = await subirParcela("agronomo", { id: P, rancho_id: "r1", nombre: "SAN FELIPE 1", cultivo: "Ajo", datos: { _espacio: "prueba", _nace: "n-p", clave: "SF1", nota: "DE LA ADMINISTRACIÓN", hectareas: 4.5 } });
  assert.ok(r.ok, r.error);
  const p = await parcela();
  assert.equal(p.cultivo, "Ajo");
  assert.equal(p.datos.hectareas, 4.5);
  assert.equal(p.subido_por, CUENTAS.agronomo, "queda dicho qué cuenta lo tocó al último");
  assert.equal(p.creado_por, CUENTAS.luis, "quien la dio de alta no se reescribe");
});

test("de_la_parcela_el_agronomo_no_cambia_nada_mas_aunque_lo_mande_y_lo_suyo_si_entra", async () => {
  // Trae una copia vieja (o lo intenta a propósito): otro nombre, otro rancho, otra clave, sin la nota, y un campo nuevo.
  const r = await subirParcela("agronomo", { id: P, rancho_id: "r-otro", nombre: "MI PARCELA", cultivo: "Chile", datos: { _espacio: "prueba", _nace: "n-p", clave: "XX9", hectareas: 5, lat: 22.1, dueno: "yo" } });
  assert.ok(r.ok, r.error);
  const p = await parcela();
  assert.deepEqual([p.nombre, p.rancho_id, p.datos.clave, p.datos.nota], ["SAN FELIPE 1", "r1", "SF1", "DE LA ADMINISTRACIÓN"], "lo que no es suyo se queda como estaba");
  assert.equal(p.datos.lat, undefined); assert.equal(p.datos.dueno, undefined);
  assert.deepEqual([p.cultivo, p.datos.hectareas], ["Chile", 5], "sus dos campos sí cambian");
  // Y por una orden directa de corregir, lo mismo.
  assert.ok((await como(db, "agronomo", "update parcelas set nombre = 'OTRA', datos = datos || '{\"nota\": \"mía\", \"hectareas\": 6}'::jsonb where id = $1", [P])).ok);
  const q = await parcela();
  assert.deepEqual([q.nombre, q.datos.nota, q.datos.hectareas], ["SAN FELIPE 1", "DE LA ADMINISTRACIÓN", 6]);
});

test("una_copia_que_llega_sin_las_hectareas_no_borra_las_que_ya_estaban", async () => {
  await subirParcela("agronomo", { id: P, rancho_id: "r1", nombre: "SAN FELIPE 1", cultivo: null, datos: { _espacio: "prueba", _nace: "n-p" } });
  const p = await parcela();
  assert.deepEqual([p.cultivo, p.datos.hectareas], ["Chile", 6]);
});

test("el_agronomo_no_da_de_alta_parcelas_ni_las_borra_ni_les_quita_la_lapida", async () => {
  const alta = await subirParcela("agronomo", { id: "p1763500000000ag99999", rancho_id: "r1", nombre: "INVENTADA", cultivo: "Ajo", datos: { _espacio: "prueba", _nace: "n-x" } });
  assert.equal(alta.ok, false); assert.equal(alta.codigo, "42501");
  assert.equal((await verdad(db, "select count(*)::int n from parcelas"))[0].n, 1);
  assert.equal((await como(db, "agronomo", "select borrar_registro('parcelas', $1)", [P])).ok, false);
  assert.equal((await como(db, "agronomo", "delete from parcelas where id = $1", [P])).afectadas, 0);
  assert.equal((await parcela()).borrado, null);
  // Una parcela que la administración borró no revive porque él la suba.
  assert.ok((await como(db, "luis", "select borrar_registro('parcelas', $1)", [P])).ok);
  await subirParcela("agronomo", { id: P, rancho_id: "r1", nombre: "SAN FELIPE 1", cultivo: "Ajo", datos: { _espacio: "prueba", _nace: "n-p", hectareas: 7 } });
  assert.notEqual((await parcela()).borrado, null);
  assert.ok((await como(db, "luis", "select restaurar_registro('parcelas', $1)", [P])).ok);
  assert.equal((await parcela()).borrado, null);
});

test("otro_registro_en_el_identificador_de_la_parcela_no_la_pisa_ni_por_esta_puerta", async () => {
  const r = await subirParcela("agronomo", { id: P, rancho_id: "r1", nombre: "SAN FELIPE 1", cultivo: "Maíz", datos: { _espacio: "prueba", _nace: "OTRA-MARCA", hectareas: 99 } });
  assert.equal(r.ok, false); assert.match(r.error, /identificador_ocupado/);
  assert.notEqual((await parcela()).datos.hectareas, 99);
  const viejo = await subirParcela("agronomo", { id: P, rancho_id: "r1", nombre: "SAN FELIPE 1", cultivo: "Maíz", datos: { _espacio: "de-antes", _nace: "n-p", hectareas: 98 } });
  assert.equal(viejo.ok, false, "lo que no trae la marca de este espacio no entra, aunque sea una corrección");
  assert.notEqual((await parcela()).datos.hectareas, 98);
});

test("el_agronomo_da_de_alta_una_siembra_y_el_presupuesto_que_mande_no_entra", async () => {
  const r = await subirSiembra("agronomo", { id: S_MIA, parcela_id: P, cultivo_id: "cul_ajo", estado: "activa", datos: { _espacio: "prueba", _nace: "n-s2", fechaSiembra: "2026-10-01", presupuesto: 999999 } });
  assert.ok(r.ok, r.error);
  const s = await siembra(S_MIA);
  assert.equal(s.datos.fechaSiembra, "2026-10-01");
  assert.equal(s.datos.presupuesto, undefined, "el presupuesto no es suyo");
  assert.equal(s.creado_por, CUENTAS.agronomo);
});

test("el_agronomo_corrige_una_siembra_y_el_presupuesto_se_queda_como_lo_dejo_la_administracion", async () => {
  const r = await subirSiembra("agronomo", { id: S_ADMIN, parcela_id: P, cultivo_id: "cul_ajo", estado: "finalizada", datos: { _espacio: "prueba", _nace: "n-s1", fechaSiembra: "2026-10-05", fechaCosechaReal: "2027-04-20", presupuesto: 1 } });
  assert.ok(r.ok, r.error);
  let s = await siembra(S_ADMIN);
  assert.deepEqual([s.estado, s.datos.fechaSiembra, s.datos.fechaCosechaReal, s.datos.presupuesto], ["finalizada", "2026-10-05", "2027-04-20", 50000]);
  // Tampoco lo quita mandando el renglón sin ese campo, ni se lo pone a una que no lo tenía.
  await subirSiembra("agronomo", { id: S_ADMIN, parcela_id: P, cultivo_id: "cul_ajo", estado: "activa", datos: { _espacio: "prueba", _nace: "n-s1", fechaSiembra: "2026-10-05" } });
  s = await siembra(S_ADMIN);
  assert.deepEqual([s.estado, s.datos.presupuesto], ["activa", 50000]);
  await subirSiembra("agronomo", { id: S_MIA, parcela_id: P, cultivo_id: "cul_ajo", estado: "activa", datos: { _espacio: "prueba", _nace: "n-s2", fechaSiembra: "2026-10-01", presupuesto: 777 } });
  assert.equal((await siembra(S_MIA)).datos.presupuesto, undefined);
  // La administración sí lo pone y lo cambia.
  assert.ok((await subirSiembra("luis", { id: S_MIA, parcela_id: P, cultivo_id: "cul_ajo", estado: "activa", datos: { _espacio: "prueba", _nace: "n-s2", fechaSiembra: "2026-10-01", presupuesto: 30000 } })).ok);
  assert.equal((await siembra(S_MIA)).datos.presupuesto, 30000);
});

test("el_agronomo_borra_la_siembra_que_subio_su_cuenta_y_no_la_de_la_administracion", async () => {
  const ajena = await como(db, "agronomo", "select borrar_registro('siembras', $1) as si", [S_ADMIN]);
  assert.equal(ajena.ok, false); assert.equal(ajena.codigo, "42501"); assert.match(ajena.error, /tu propia cuenta/);
  assert.equal((await siembra(S_ADMIN)).borrado, null);
  const mia = await como(db, "agronomo", "select borrar_registro('siembras', $1) as si", [S_MIA]);
  assert.ok(mia.ok, mia.error); assert.equal(mia.filas[0].si, true);
  const s = await siembra(S_MIA);
  assert.notEqual(s.borrado, null, "queda con lápida, no se quita el renglón");
  assert.equal(s.datos.presupuesto, 30000, "y con todo lo que decía");
  // Borrar otra vez, o algo que no existe, no es un error: dice que no borró nada.
  assert.equal((await como(db, "agronomo", "select borrar_registro('siembras', $1) as si", [S_MIA])).filas[0].si, false);
  assert.equal((await como(db, "agronomo", "select borrar_registro('siembras', 'no-existe') as si")).filas[0].si, false);
  assert.equal((await como(db, "luis", "select borrar_registro('siembras', 'no-existe') as si")).filas[0].si, false, "antes contestaba que sí siempre");
  // Quitarle la lápida por una orden directa no se puede.
  await como(db, "agronomo", "update siembras set borrado = null where id = $1", [S_MIA]);
  assert.notEqual((await siembra(S_MIA)).borrado, null);
});

test("la_misma_siembra_dicha_desde_dos_telefonos_con_su_identificador_de_nombre_propio_queda_una_sola", async () => {
  // «En tal parcela hay ajo, sembrado en octubre» contestado por el agrónomo y por la administración sin verse: mismo
  // identificador, sin marca de nacimiento. El segundo cae sobre el primero, sea quien sea el primero.
  const fila = (id, extra = {}) => ({ id, parcela_id: P, cultivo_id: "cul_ajo", estado: "activa", datos: { _espacio: "prueba", fechaSiembra: "2026-10-01", ...extra } });
  const A = `si-dicho-${P}-cul_ajo-2026-10`, B = `si-dicho-${P}-cul_ajo-2026-09`;
  assert.ok((await subirSiembra("agronomo", fila(A))).ok); assert.ok((await subirSiembra("luis", fila(A, { presupuesto: 1000 }))).ok);
  assert.ok((await subirSiembra("luis", fila(B, { presupuesto: 2000 }))).ok); const r = await subirSiembra("agronomo", fila(B, { presupuesto: 5 }));
  assert.ok(r.ok, r.error);
  const filas = await verdad(db, "select id, creado_por, datos->>'presupuesto' pres from siembras where id in ($1, $2) order by id", [A, B]);
  assert.deepEqual(filas.map(f => [f.id, f.creado_por, f.pres]), [[B, CUENTAS.luis, "2000"], [A, CUENTAS.agronomo, "1000"]], "una por hecho; el presupuesto es el de la administración");
});

test("ni_con_la_senal_de_borrado_puesta_se_brinca_la_letra_chica", async () => {
  // La señal `agro.lapida` la pone borrar_registro() por dentro. Si alguien lograra ponerla, el candado sigue cuidando
  // los campos: sólo deja pasar un cambio que no toca nada más que la lápida.
  await db.query("select set_config('agro.lapida', 'si', false)");
  try {
    await como(db, "agronomo", "update parcelas set nombre = 'CON TRAMPA', datos = datos || '{\"nota\": \"trampa\", \"hectareas\": 8}'::jsonb where id = $1", [P]);
  } finally { await db.query("select set_config('agro.lapida', '', false)"); }
  const p = await parcela();
  assert.deepEqual([p.nombre, p.datos.nota, p.datos.hectareas], ["SAN FELIPE 1", "DE LA ADMINISTRACIÓN", 8]);
});

test("los_demas_perfiles_siguen_como_estaban_con_parcelas_y_siembras", async () => {
  for (const quien of ["dueno", "finanzas"]) {
    assert.equal((await subirParcela(quien, { id: P, rancho_id: "r1", nombre: "X", cultivo: "X", datos: { _espacio: "prueba", _nace: "n-p", hectareas: 1 } })).ok, false, `${quien} no cambia parcelas`);
    assert.equal((await subirSiembra(quien, { id: "si1763500000000zz00001", parcela_id: P, cultivo_id: "cul_ajo", estado: "activa", datos: { _espacio: "prueba", _nace: "n-z" } })).ok, false, `${quien} no da de alta siembras`);
    assert.equal((await como(db, quien, "select borrar_registro('siembras', $1)", [S_ADMIN])).ok, false, `${quien} no borra siembras`);
  }
  assert.equal((await subirSiembra("encargado", { id: "si1763500000000zz00002", parcela_id: P, cultivo_id: "cul_ajo", estado: "activa", datos: { _espacio: "prueba", _nace: "n-z2" } })).ok, false, "el encargado no da de alta siembras");
  // El encargado sí corrige la parcela entera, como antes: a él no lo limita la letra chica del agrónomo.
  assert.ok((await subirParcela("encargado", { id: P, rancho_id: "r1", nombre: "SAN FELIPE UNO", cultivo: "Ajo", datos: { _espacio: "prueba", _nace: "n-p", clave: "SF1", hectareas: 6, nota: "DEL ENCARGADO" } })).ok);
  const p = await parcela();
  assert.deepEqual([p.nombre, p.datos.nota], ["SAN FELIPE UNO", "DEL ENCARGADO"]);
  assert.equal((await como(db, null, "select * from parcelas")).filas.length, 0, "sin sesión no se ve nada");
});

test("la_letra_chica_solo_la_cambia_un_superadministrador_y_toda_tabla_que_la_tiene_lleva_su_candado", async () => {
  await como(db, "agronomo", "update permisos_rol set solo_cambia = null, borrar = true where rol = 'agronomo' and tabla = 'parcelas'");
  const pr = (await verdad(db, "select solo_cambia, borrar from permisos_rol where rol = 'agronomo' and tabla = 'parcelas'"))[0];
  assert.deepEqual([pr.solo_cambia, pr.borrar], [["cultivo", "hectareas"], false]);
  const con = (await verdad(db, "select distinct tabla from permisos_rol where solo_cambia is not null or nunca_toca is not null order by tabla")).map(f => f.tabla);
  const candados = (await verdad(db, "select c.relname t from pg_trigger tg join pg_class c on c.oid = tg.tgrelid where tg.tgname = 'b_cuidar_campos' order by 1")).map(f => f.t);
  assert.deepEqual(candados, con);
  assert.deepEqual(con, ["parcelas", "siembras"]);
});

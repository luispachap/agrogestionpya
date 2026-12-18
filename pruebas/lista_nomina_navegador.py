"""LA LISTA DE NÓMINA FIRMADA, en navegador real y SIN gastar (Luis, 17 dic 2026: «Migue me mandó esto… lo metí y no me lo
leyó bien»; «que aprenda el formato»). La IA es de mentira y los datos, inventados (ninguna persona ni importe de verdad).
Como persona: la foto se leyó antes como nómina suelta y se descartó; se vuelve a leer y ahora sale la TABLA de la lista
con todas sus columnas; lo que no cuadra o trae algo a mano va marcado; se corrige ahí mismo; se mete de un toque; queda
como lista firmada de esa semana; lo dispersado cuenta EXACTO en «De la raya al costo»; faltas y horas se ven por semana;
y en Préstamos se ve lo que dicen las listas, con la foto lista para usarla de evidencia. Nada crea pagos, abonos ni deudas.
Uso:  npx vite --port 5173 &   →   python3 pruebas/lista_nomina_navegador.py"""
import sys as _sys, pathlib as _pl; _sys.path.insert(0, str(_pl.Path(__file__).parent / "apoyo")); import dialogos as _preguntas
import json, pathlib, sys, tempfile, os
from playwright.sync_api import sync_playwright
from PIL import Image
aqui = pathlib.Path(__file__).parent
g = {"__file__": str(aqui / "recorrido_navegador.py")}
exec((aqui / "recorrido_navegador.py").read_text(encoding="utf8").split("with sync_playwright()")[0], g)
g["URL"] = f"http://localhost:{os.environ.get('PUERTO', '5173')}/"
import openpyxl; g["openpyxl"] = openpyxl
# El libro de la raya inventada y las parcelas son los mismos de raya_costo_navegador.py (sin nombres ni importes reales).
exec("DIAS = " + (aqui / "raya_costo_navegador.py").read_text(encoding="utf8").split("DIAS = ")[1].split("d = pathlib.Path(tempfile.mkdtemp())")[0], g)
res = []
def caso(n, ok, det=""): res.append(ok); print(("PASA  " if ok else "FALLA ") + n + (" — " + str(det) if det else ""))
plano = lambda t: t.replace("\n", " | ")
LEER = """() => new Promise((ok) => { const r = indexedDB.open('agro_eventos_v8:local', 1);
  r.onupgradeneeded = () => { r.result.createObjectStore('eventos', { keyPath: 'id' }); r.result.createObjectStore('meta'); };
  r.onsuccess = () => { const q = r.result.transaction('eventos').objectStore('eventos').getAll(); q.onsuccess = () => { r.result.close(); ok(q.result); }; q.onerror = () => ok([]); };
  r.onerror = () => ok([]); })"""
de = lambda pg, tipo: sorted([e for e in pg.evaluate(LEER) if e["tipo"] == tipo], key=lambda e: e["capturado"])
def ir(pg, pagina): pg.evaluate("p => window.__agroIr(p)", pagina); pg.wait_for_timeout(500)
def tab(pg, nombre):
    # Lo que no está arriba vive en «Más ▾» (Luis, 17 dic).
    t = pg.locator(".tab-pill:not(.mas)", has_text=nombre)
    if not t.count() and pg.locator(".tab-pill.mas").count():
        if not pg.locator(".mas-op", has_text=nombre).count(): pg.locator(".tab-pill.mas").first.click(); pg.wait_for_timeout(200)
        t = pg.locator(".mas-op", has_text=nombre)
    t.first.click(); pg.wait_for_timeout(400)
SERVIDOR = """
window.__ia = { pedidos: [], forma: 'vieja' };
window.__agroPresupuestoIA = () => ({ tope: 4000000, gastado: 0, apartado: 0, lecturas: 0 });
const F = (nombre, x) => Object.assign({ nombre, sueldo: '3,500.00', disperso: '$ -', faltas: '0', horas: '0', prestamo: '$0.00', efectivo: '$3,500.00', nuevo_prestamo: '', a_mano: '', firmo: 'si' }, x);
window.__agroIA = (p) => {
  window.__ia.pedidos.push({ nivel: p.nivel, nombre: p.nombre });
  const uso = { modelo: 'claude-haiku-5-5', nivel: p.nivel, entrada: 5800, salida: 3000, microusd: 2100 };
  if (window.__ia.forma === 'vieja') return { ok: true, modo: 'documento', uso, lectura: { clase: 'nomina', confianza: 'media', emisor: '', fecha: '', folio: '', subtotal: '', total: '', moneda: '', renglones: [{ fecha: '', nombre: 'PERSONA RAYA UNO', concepto: '', cantidad: '', unidad: '', importe: '500', litros: '', vehiculo: '', parcela: '', dias: '', puesto: '', claves: '', cultivo: '', observacion: '' }], lista_nomina: { periodo: '', renglones: [], notas: [] }, no_se_leyo: ['fecha'], avisos: [] } };
  return { ok: true, modo: 'documento', uso, lectura: { clase: 'lista_nomina', confianza: 'media', emisor: '', fecha: '', folio: '', subtotal: '', total: '', moneda: '', renglones: [], no_se_leyo: [], avisos: [],
    lista_nomina: { periodo: '5 al 10 de enero 2026', notas: ['Caja chica 4700'], renglones: [
      F('PERSONA RAYA UNO', { disperso: '$ 1,000.00', efectivo: '$500.00' }),
      F('PERSONA RAYA TRES', { prestamo: '$200.00', efectivo: '$3,300.00', nuevo_prestamo: '1000', a_mano: 'Debo 31' }),
      F('PERSONA RAYA CUATRO', { faltas: '3', horas: '2', efectivo: '$2,900.00' }),
      F('ALGUIEN INVENTADO', { efectivo: '-$100.00', firmo: 'no' }),
    ] } } };
};
"""
d = pathlib.Path(tempfile.mkdtemp()); g["libro"](d / "rayas inventadas.xlsx")
Image.new("RGB", (1200, 1600), (235, 235, 230)).save(d / "lista inventada.jpg", quality=70)
with sync_playwright() as p:
    br = p.chromium.launch()
    ctx = br.new_context(viewport={"width": 1280, "height": 900}, timezone_id="America/Mexico_City")
    ctx.route("**/*", lambda x: x.continue_() if "localhost" in x.request.url else x.abort())
    pg = ctx.new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e))); pg.on("dialog", lambda x: x.accept()); _preguntas.conectar(pg, lambda x: x.accept())
    pg.add_init_script(SERVIDOR)
    pg.clock.install(time="2026-12-17T09:00:00-06:00")
    g["SEMILLA"].update(g["EXTRA"]); g["SEMILLA"]["trabajadores"] = g["SEMILLA"].get("trabajadores", []) + [{"id": "t-uno", "nombre": "PERSONA RAYA UNO", "categoria": "jornalero", "sueldo_dia": 500, "pin": "5821"}]; g["sembrar"](pg); g["entrar"](pg, "Admin", "7391"); pg.wait_for_timeout(400)
    ir(pg, "importar")
    # La raya del mismo periodo, metida de un toque (como en el rancho).
    pg.get_by_label("Escoger archivos para importar").set_input_files([str(d / "rayas inventadas.xlsx"), str(d / "lista inventada.jpg")])
    pg.wait_for_function("() => !document.body.innerText.includes('Leyendo ')", timeout=90000); pg.wait_for_timeout(800)
    pg.get_by_label("Abrir rayas inventadas.xlsx").click(); pg.wait_for_timeout(600)
    pg.get_by_role("button", name="Meter todo").click(); pg.wait_for_timeout(2000)
    if pg.locator(".modal-sheet").count(): pg.locator(".modal-sheet").get_by_label("Cerrar documento").click(); pg.wait_for_timeout(300)
    # Como pasó: se leyó con la forma de antes, salió mal, y se descartó.
    tab(pg, "Bandeja"); tab(pg, "Todos"); pg.get_by_label("Abrir lista inventada.jpg").click(); pg.wait_for_timeout(400)
    pg.get_by_role("button", name="Leer con IA (hasta").click(); pg.wait_for_timeout(1500)
    pg.get_by_label("Motivo para descartar el documento").fill("Se leyó mal"); pg.get_by_role("button", name="Descartar este documento").click(); pg.wait_for_timeout(500)
    pg.evaluate("() => { window.__ia.forma = 'nueva'; }")
    tab(pg, "Todos"); pg.get_by_label("Abrir lista inventada.jpg").click(); pg.wait_for_timeout(400)
    m = pg.locator(".modal-sheet").inner_text()
    caso("una foto leída antes como nómina suelta y descartada se puede volver a leer, y se dice por qué", "ya lee las listas de nómina con todas sus columnas" in m and pg.get_by_role("button", name="Leer con IA (hasta").count() == 1, plano(m)[:400])
    pg.get_by_role("button", name="Leer con IA (hasta").click(); pg.wait_for_timeout(1500)
    m = pg.locator(".modal-sheet").inner_text()
    caso("ahora sale la tabla de la lista con su semana y todas sus columnas, no renglones sueltos", "Es una lista de nómina firmada" in m and pg.get_by_label("Primer día de la lista").input_value() == "2026-01-05" and pg.get_by_label("Disperso de PERSONA RAYA UNO").input_value() == "1000" and "Incorporar lo marcado" not in m, plano(m)[:500])
    caso("lo que no cuadra, lo negativo y lo escrito a mano va marcado, sin corregirlo solo", "no cuadra por $2,000" in m and "efectivo en negativo" in m and "corregido o anotado a mano" in m and "Debo 31" in m and "4 personas · 4 para revisar" in m, plano(m)[:900])
    quien = pg.get_by_label("Quién es PERSONA RAYA UNO")
    caso("quien se llama igual que alguien del personal se reconoce solo; a quien no, se le deja sin decir", quien.input_value() == "t-uno" and pg.get_by_label("Quién es ALGUIEN INVENTADO").input_value() == "", quien.input_value())
    caso("lo escrito abajo de la tabla se enseña y se dice que no entra a ninguna cuenta", "Caja chica 4700" in m and "no entra a ninguna cuenta" in m)
    pg.get_by_label("Efectivo de PERSONA RAYA UNO").fill("2500"); pg.wait_for_timeout(200)
    m = pg.locator(".modal-sheet").inner_text()
    caso("al corregir el renglón contra la foto, deja de estar marcado", "no cuadra por $2,000" not in m and "3 para revisar" in m, plano(m)[:400])
    pg.get_by_role("button", name="Meter esta semana").click(); pg.wait_for_timeout(1000)
    L, F = de(pg, "lista_nomina"), de(pg, "lista_firmada")
    caso("queda UN hecho con la semana revisada y la foto como lista firmada de esa semana", len(L) == 1 and L[0]["datos"]["desde"] == "2026-01-05" and [x["efectivo"] for x in L[0]["datos"]["renglones"]][0] == 2500 and len(F) == 1 and F[0]["datos"]["desde"] == "2026-01-05" and F[0]["datos"]["foto"].startswith("archivo:"), [L, F][:1])
    caso("no se creó ningún pago, abono, préstamo ni gasto", not de(pg, "pago_personal") and not de(pg, "abono_prestamo") and not de(pg, "prestamo_entrega") and not pg.evaluate("() => (window.__agroDatos.egresos || []).length"))
    tab(pg, "Todos"); t = pg.locator("body").inner_text()
    caso("el documento queda incorporado", "Incorporados (2)" in t, plano(t)[:300])
    tab(pg, "De la raya al costo"); t = pg.locator("body").inner_text()
    caso("lo dispersado de la lista cuenta EXACTO en el costo de esa semana", "1,000 exacta, de las listas de nómina" in t or "$1,000 exacta, de las listas de nómina" in t, plano(t)[:900])
    pg.get_by_role("button", name="Listas de nómina firmadas").click(); pg.wait_for_timeout(300); t = pg.locator("body").inner_text()
    caso("las listas metidas se ven por semana, con faltas y horas", "2026-01-05 al 2026-01-10" in t and "faltas 3" in t, plano(t)[:900])
    ir(pg, "personal"); tab(pg, "Préstamos"); t = pg.locator("body").inner_text()
    caso("en Préstamos se ve lo que dicen las listas (abono, préstamo nuevo y lo escrito a mano), sin volverlo deuda", "Según las listas de nómina firmadas" in t and "abonó $200" in t and "nuevo $1,000" in t and "Debo 31" in t, plano(t)[:900])
    caso("ninguna pantalla tronó", not g["trono"](pg) and not errs, errs[:2])
    br.close()
print(f"\n{sum(res)}/{len(res)} pasan"); sys.exit(0 if all(res) else 1)

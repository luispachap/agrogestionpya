"""El recorrido de parcelas, en navegador real (Luis, 7 dic: «me voy a ir yo al rancho a registrar todo»): parcela por
parcela, su límite con la varita, sus hectáreas, su cultivo y una foto, y pasar a la siguiente. Con un rancho INVENTADO y
la imagen de satélite DE MENTIRA de la varita (pruebas/apoyo/varita_falsa.mjs); no toca la red.
Lo que se comprueba: que empieza por la primera a la que le falta algo; que el mapa va a ella; que la varita regresa al
recorrido al guardar; que las hectáreas no cambian solas (se ofrece la medida y una persona la pone); que el cultivo del
Calendario no se pregunta; que la foto se guarda aparte; que saltar no guarda nada y la saltada se puede retomar; que al
recargar se retoma sin guardar nada propio; que tocar una parcela en el mapa la escoge; y que el encargado no lo tiene.
Uso:  npx vite --port 5173 &   →   LEAFLET=…/leaflet/dist python3 pruebas/auditoria_recorrido_navegador.py"""
import sys as _sys, pathlib as _pl; _sys.path.insert(0, str(_pl.Path(__file__).parent / "apoyo")); import dialogos as _preguntas
import os, pathlib, sys, tempfile, subprocess, json
from playwright.sync_api import sync_playwright
aqui = pathlib.Path(__file__).parent
src = (aqui / "mapa_navegador.py").read_text(encoding="utf8").split("with sync_playwright() as p:")[0].replace("def abrir(b, pin, ancho=390):", "def abrir_viejo(b, pin, ancho=390):")
g = {"__file__": str(aqui / "mapa_navegador.py")}; exec(src, g)
res = []
def caso(n, ok, det=""): res.append(ok); print(("PASA  " if ok else "FALLA ") + n + (" — " + str(det)[:800] if det else ""))
plano = lambda t: t.replace("\n", " | ")
DIST, de, ir = g["DIST"], g["de"], g["ir"]
F = pathlib.Path(tempfile.mkdtemp())
subprocess.run(["node", str(aqui / "apoyo" / "varita_falsa.mjs"), str(F)], check=True, capture_output=True, cwd=str(aqui.parent))
M = json.loads((F / "medidas.json").read_text())
cuadro = lambda x, y: (M["norte"] - (y + 0.5) * M["res"], M["oeste"] + (x + 0.5) * M["res"])
pedidos = {"catalogo": 0, "recorte": 0, "otros": []}
def abrir(b, pin, falla=False):
    ctx = b.new_context(viewport={"width": 390, "height": 820}, timezone_id="America/Mexico_City")
    def ruta(r):
        u = r.request.url
        if "localhost" in u: return r.continue_()
        if "leaflet" in u and u.endswith(".js"): return r.fulfill(path=str(DIST / "leaflet.js"), content_type="application/javascript")
        if "leaflet" in u and u.endswith(".css"): return r.fulfill(path=str(DIST / "leaflet.css"), content_type="text/css")
        cors = {"access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "POST"}
        if r.request.method == "OPTIONS" and "planetarycomputer" in u: return r.fulfill(status=204, headers=cors)
        if "planetarycomputer.microsoft.com/api/stac/v1/search" in u:
            if falla: return r.fulfill(status=503, body="no", headers=cors)
            pedidos["catalogo"] += 1; return r.fulfill(path=str(F / "catalogo.json"), content_type="application/geo+json", headers=cors)
        if "planetarycomputer.microsoft.com/api/data/v1/item/crop.tif" in u:
            pedidos["recorte"] += 1; pedidos.setdefault("items", []).append(u.split("item=")[1].split("&")[0]); pedidos["assets"] = u.count("assets=")
            return r.fulfill(path=str(F / "varita.tif"), content_type="image/tiff", headers=cors)
        # El pronóstico del inicio (open-meteo) es del clima, no del satélite.
        if "arcgis" not in u and "openstreetmap" not in u and "fonts" not in u and "open-meteo" not in u: pedidos["otros"].append(u[:80])
        return r.abort()
    ctx.route("**/*", ruta)
    pg = ctx.new_page(); pg.errs = []
    pg.on("pageerror", lambda e: pg.errs.append(str(e))); pg.on("dialog", lambda x: x.accept()); _preguntas.conectar(pg, lambda x: x.accept())
    pg.clock.install(time="2026-11-21T09:00:00-06:00")
    g["g"]["sembrar"](pg); g["g"]["entrar"](pg, "", pin); pg.wait_for_timeout(400)
    return pg
def acomodar(pg): pg.evaluate("([a, b]) => window.__agroMapa.setView([a, b], 16, { animate: false })", list(cuadro(75, 112))); pg.wait_for_timeout(400)
def tocar(pg, x, y):
    lat, lng = cuadro(x, y)
    xy = pg.evaluate("([a, b]) => { const p = window.__agroMapa.latLngToContainerPoint([a, b]), r = window.__agroMapa.getContainer().getBoundingClientRect(); return [r.left + p.x, r.top + p.y]; }", [lat, lng])
    if os.environ.get("VER"): print("toco", x, y, xy, pg.evaluate("([a,b]) => { const e = document.elementFromPoint(a,b); if (!e) return 'nada'; return e.className && e.className.baseVal !== undefined ? 'svg:' + e.className.baseVal : e.className + ' ' + (e.innerText||'').slice(0,40); }", xy))
    pg.mouse.click(xy[0], xy[1])
    pg.wait_for_function("() => !document.querySelector('[aria-label=\"Varita\"]')?.innerText.includes('Buscando')", timeout=20000); pg.wait_for_timeout(300)
hoja = lambda pg: pg.locator("[aria-label='Varita']").inner_text()
haDe = lambda t: float(t.split("Propuesta: ")[1].split(" ha")[0].replace(",", ""))


hojaR = lambda pg: pg.locator("[aria-label='Recorrido de parcelas']").inner_text()
parcela = lambda pg, pid: pg.evaluate("id => window.__agroDatos.parcelas.find(p => p.id === id)", pid)
FOTO = F / "parcela.jpg"; FOTO.write_bytes(bytes.fromhex("ffd8ffe000104a46494600010100000100010000ffdb004300") + bytes(6000) + bytes.fromhex("ffd9"))

with sync_playwright() as p:
    b = p.chromium.launch()
    pg = abrir(b, "7391"); ir(pg, "mapa")
    caso("el administrador tiene el botón del recorrido", pg.get_by_label("Recorrer las parcelas una por una").count() == 1)
    pg.get_by_label("Recorrer las parcelas una por una").click(); pg.wait_for_timeout(500)
    t = hojaR(pg)
    caso("empieza por la primera a la que le falta algo, con lo que ya se sabe de ella", "PARCELA DOS" in t and "1 de 2" in t and "Todavía no está en el mapa" in t and "Dice 3 ha" in t and "Sin capturar" in t, plano(t)[:400])
    c = pg.evaluate("() => { const c = window.__agroMapa.getCenter(); return [c.lat, c.lng]; }")
    caso("el mapa va a donde está esa parcela", abs(c[0] - 22.903) < 0.0005 and abs(c[1] + 102.7) < 0.0005, c)
    caso("mientras se recorre no se abre la ficha ni los otros botones flotantes", pg.get_by_label("Varita: tocar una parcela en la imagen").count() == 0 and pg.locator("[aria-label^='Ficha de']").count() == 0)
    # el límite con la varita, sin salir del recorrido
    pg.get_by_label("Tocar PARCELA DOS en la imagen").click(); pg.wait_for_timeout(300); acomodar(pg); tocar(pg, 60, 72)
    caso("la varita propone y ya trae escogida la parcela del recorrido", "Propuesta:" in hoja(pg) and pg.get_by_label("De qué parcela o rancho es").input_value() == "parcela:p2")
    pg.get_by_role("button", name="Es ésta: guardar").click(); pg.wait_for_timeout(600)
    t = hojaR(pg); ev = de(pg, "limite_geo")
    caso("al guardar el límite regresa al recorrido, en la misma parcela", len(ev) == 1 and ev[0]["datos"]["de"]["id"] == "p2" and "PARCELA DOS" in t and "Límite guardado" in t and "✓ Límite" in t, plano(t)[:300])
    caso("las hectáreas no cambiaron solas", parcela(pg, "p2")["hectareas"] == 3)
    # hectáreas: se ofrece la medida; cero no entra
    pg.get_by_label("Hectáreas de PARCELA DOS").fill("0"); pg.get_by_role("button", name="Guardar y seguir").click(); pg.wait_for_timeout(300)
    caso("cero hectáreas no se guarda y se dice", "mayor que cero" in hojaR(pg) and parcela(pg, "p2")["hectareas"] == 3)
    pg.get_by_role("button", name="Usar la medida del mapa").click(); pg.wait_for_timeout(200)
    medida = float(pg.get_by_label("Hectáreas de PARCELA DOS").input_value())
    caso("«usar la medida» pone la del mapa en la casilla (todavía sin guardar)", abs(medida - M["A"]) / M["A"] < 0.06 and parcela(pg, "p2")["hectareas"] == 3, medida)
    pg.get_by_label("Cultivo de PARCELA DOS").fill("Ajo")
    pg.get_by_label("Archivo de la foto de la parcela").set_input_files(str(FOTO)); pg.wait_for_timeout(600)
    p2 = parcela(pg, "p2")
    caso("la foto se guarda aparte, no dentro de la parcela", str(p2.get("foto", "")).startswith("archivo:") and "foto guardada" in hojaR(pg), str(p2.get("foto"))[:40])
    pg.get_by_role("button", name="Guardar y seguir").click(); pg.wait_for_timeout(500)
    p2 = parcela(pg, "p2"); t = hojaR(pg)
    caso("se guardaron hectáreas (con de dónde salieron y lo de antes) y cultivo", p2["hectareas"] == medida and p2.get("superficieDe") == "medida en el mapa" and p2.get("superficieAntes") == 3 and p2["cultivo"] == "Ajo", {k: p2.get(k) for k in ("hectareas", "superficieDe", "superficieAntes", "cultivo")})
    caso("pasa sola a la siguiente que le falta algo", "PARCELA UNO" in t and "PARCELA DOS: guardado" in t, plano(t)[:300])
    caso("de la que no tiene lugar en el mapa se dice, y su cultivo sale del Calendario sin preguntarlo", "No se sabe dónde está en el mapa" in t and "Ajo, del Calendario" in t and pg.get_by_label("Cultivo de PARCELA UNO").count() == 0, plano(t)[:500])
    pg.get_by_role("button", name="Saltar").click(); pg.wait_for_timeout(300); t = hojaR(pg)
    caso("saltar no guarda nada y, sin otra que le falte, lo dice con la saltada a la mano", "Ya no queda ninguna en esta vuelta" in t and "1 de 2 parcela(s) con límite, hectáreas y cultivo" in t and "PARCELA UNO" in t and "falta límite" in t and len(de(pg, "limite_geo")) == 1, plano(t)[:400])
    pg.get_by_role("button", name="Ir").click(); pg.wait_for_timeout(300)
    caso("la saltada se retoma con un toque", "PARCELA UNO" in hojaR(pg) and "2 de 2" in hojaR(pg))
    # tocar otra parcela en el mapa la escoge (sin abrir su ficha)
    pg.evaluate("([a, b]) => window.__agroMapa.setView([a, b], 16, { animate: false })", list(cuadro(60, 72))); pg.wait_for_timeout(300)
    xy = pg.evaluate("([a, b]) => { const p = window.__agroMapa.latLngToContainerPoint([a, b]), r = window.__agroMapa.getContainer().getBoundingClientRect(); return [r.left + p.x, r.top + p.y]; }", list(cuadro(60, 64)))
    pg.mouse.click(xy[0], xy[1]); pg.wait_for_timeout(400)
    caso("tocar una parcela en el mapa la escoge en el recorrido, sin abrir su ficha", "PARCELA DOS" in hojaR(pg) and pg.locator("[aria-label^='Ficha de']").count() == 0, plano(hojaR(pg))[:200])
    pg.get_by_label("Terminar el recorrido").click(); pg.wait_for_timeout(300)
    caso("terminar regresa el mapa de siempre", pg.locator("[aria-label='Recorrido de parcelas']").count() == 0 and pg.get_by_label("Recorrer las parcelas una por una").count() == 1)
    # al recargar se retoma con lo que ya está (nada propio guardado)
    pg.reload(); pg.wait_for_selector("#root > *", state="attached"); pg.wait_for_timeout(1500)
    if pg.get_by_label("Varita: tocar una parcela en la imagen").count() == 0 and "mapa" not in pg.url: g["g"]["entrar"](pg, "", "7391"); pg.wait_for_timeout(400)
    ir(pg, "mapa"); pg.get_by_label("Recorrer las parcelas una por una").click(); pg.wait_for_timeout(500); t = hojaR(pg)
    caso("al recargar se retoma donde quedó: la completa ya no se visita", "PARCELA UNO" in t and "1 de 2 completas" in t, plano(t)[:300])
    caso("el recorrido no creó gastos, actividades ni más eventos que el límite", pg.evaluate("() => [window.__agroDatos.egresos.length, window.__agroDatos.actividades.length, (window.__agroDatos.eventos || []).filter(e => e.tipo !== 'limite_geo').length]") == [1, 4, 0])
    caso("nada tronó (administrador)", not g["g"]["trono"](pg) and not pg.errs, pg.errs[:2])
    pg2 = abrir(b, "5501"); ir(pg2, "mapa")
    caso("el encargado no tiene el recorrido", pg2.get_by_label("Recorrer las parcelas una por una").count() == 0 and pg2.get_by_role("button", name="Recorrer las parcelas una por una").count() == 0 and not pg2.errs)
    b.close()
print(f"\n{sum(res)}/{len(res)} pasan"); sys.exit(0 if all(res) else 1)

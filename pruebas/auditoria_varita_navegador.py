"""La varita del mapa, en navegador real: se toca una parcela en la imagen y la app propone su orilla. Con un rancho
INVENTADO y una imagen de satélite DE MENTIRA (pruebas/apoyo/varita_falsa.mjs: dos parcelas pegadas, caminos, monte y un
manchón de nube; no es de ningún lugar). La prueba no toca la red ni el servicio de imágenes de verdad.
Lo que se comprueba: que la imagen se pide sólo al tocar, una vez para varias parcelas cercanas; que la orilla sale con
su superficie; que «más chico/más grande» no vuelve a pedir nada; que nada se guarda sin decir de qué es; que se guarda
como límite «propuesto por la imagen y confirmado por una persona», con la fecha de la imagen; que las hectáreas de la
parcela no cambian solas; que se puede dar de alta una parcela nueva desde ahí; que donde no hay orilla, o hay nube, no
inventa nada; que si el servicio falla se dice; y que quien no es administrador no tiene la varita.
Uso:  npx vite --port 5173 &   →   LEAFLET=…/leaflet/dist python3 pruebas/auditoria_varita_navegador.py"""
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

with sync_playwright() as p:
    b = p.chromium.launch()
    pg = abrir(b, "7391"); ir(pg, "mapa"); acomodar(pg)
    caso("el administrador tiene la varita y nada se ha pedido todavía", pg.get_by_label("Varita: tocar una parcela en la imagen").count() == 1 and pedidos["catalogo"] == 0 and pedidos["recorte"] == 0, pedidos)
    pg.get_by_label("Varita: tocar una parcela en la imagen").click(); pg.wait_for_timeout(300)
    t = pg.locator(".mp-pagina").inner_text()
    caso("al empezar dice qué hacer y de dónde sale la imagen", "toca dentro de una parcela" in t.lower() and "Copernicus Sentinel" in t and "el fondo es otra" in t, plano(t)[:400])
    tocar(pg, 60, 72); t = hoja(pg)
    caso("tocar la parcela A propone su orilla con su superficie", "Propuesta:" in t and abs(haDe(t) - M["A"]) / M["A"] < 0.06, [plano(t)[:200], round(M["A"], 2)])
    caso("dice de qué fecha es la imagen: la reciente con poca nube (no la nublada), comparada con otras del año", "Sentinel-2 del 14 nov 2026 (3.2 % de nubes), comparada con 2 fecha(s) más del último año" in t, plano(t)[:220])
    caso("dice que es una propuesta a ±10 m y que se revisa", "imágenes de 10 m" in t and "Revísala" in t)
    caso("se pidió el catálogo y un recorte por fecha (la reciente y la más limpia de cada trimestre), con las cinco bandas", pedidos["catalogo"] == 1 and pedidos["recorte"] == 3 and sorted(pedidos["items"]) == ["S2A_VARITA_20260820", "S2C_VARITA_20260510", "S2C_VARITA_20261114"] and pedidos["assets"] == 5 and not pedidos["otros"], pedidos)
    caso("lo propuesto se dibuja punteado en el mapa", pg.locator(".mp-pagina path[stroke-dasharray='8 6']").count() == 1)
    a0 = haDe(t); pg.get_by_role("button", name="Más chico").click(); pg.wait_for_timeout(500); pg.get_by_role("button", name="Más grande").click(); pg.wait_for_timeout(500); pg.get_by_role("button", name="Más grande").click(); pg.wait_for_timeout(500)
    caso("más chico y más grande no vuelven a pedir la imagen", pedidos["recorte"] == 3 and pedidos["catalogo"] == 1 and "Propuesta:" in hoja(pg), pedidos)
    pg.get_by_role("button", name="Más chico").click(); pg.wait_for_timeout(500)
    pg.get_by_role("button", name="Es ésta: guardar").click(); pg.wait_for_timeout(300)
    caso("sin decir de qué es, no se guarda nada", "Falta decir de qué parcela o rancho es" in hoja(pg) and len(de(pg, "limite_geo")) == 0)
    pg.get_by_label("De qué parcela o rancho es").select_option("parcela:p1"); pg.wait_for_timeout(200)
    caso("de la parcela escogida dice que sus hectáreas no cambian solas", "La parcela dice 1 ha; no cambia sola" in hoja(pg), plano(hoja(pg))[-300:])
    pg.get_by_role("button", name="Es ésta: guardar").click(); pg.wait_for_timeout(600)
    ev = de(pg, "limite_geo"); d0 = ev[0]["datos"] if ev else {}
    caso("se guardó el límite de PARCELA UNO como «propuesto por la imagen», con la fecha de la imagen", len(ev) == 1 and d0["de"] == {"tipo": "parcela", "id": "p1"} and d0["fuente"] == "varita" and "imágenes Sentinel-2 de 3 fechas (14 nov 2026, 20 ago 2026, 10 may 2026)" in d0.get("nota", "") and abs(d0["m2"] / 1e4 - M["A"]) / M["A"] < 0.06, d0 and {k: d0.get(k) for k in ("fuente", "nota", "m2")})
    p1 = pg.evaluate("() => window.__agroDatos.parcelas.find(p => p.id === 'p1')")
    caso("las hectáreas capturadas de la parcela no cambiaron", p1["hectareas"] == 1, p1.get("hectareas"))
    caso("después de guardar sigue la varita, lista para otra parcela", "Toca otra parcela" in hoja(pg) and pg.locator("[aria-label='Varita']").count() == 1)
    # la parcela de junto, con otro color y SIN camino de por medio: no se junta con la A, y la imagen ya está
    tocar(pg, 90, 72); t = hoja(pg)
    caso("la parcela B (pegada a la A, otro color) sale sola y sin volver a pedir la imagen", "Propuesta:" in t and abs(haDe(t) - M["B"]) / M["B"] < 0.06 and pedidos["recorte"] == 3, [plano(t)[:120], pedidos["recorte"]])
    pg.get_by_label("De qué parcela o rancho es").select_option("nueva"); pg.wait_for_timeout(200)
    pg.get_by_label("Nombre de la parcela nueva").fill("PARCELA TRES")
    hv = pg.get_by_label("Hectáreas de la parcela nueva").input_value()
    caso("una parcela nueva propone de entrada la medida del mapa (se puede cambiar)", abs(float(hv) - haDe(t)) < 0.01, hv)
    pg.get_by_role("button", name="Es ésta: guardar").click(); pg.wait_for_timeout(300)
    caso("sin cultivo no se da de alta: dice qué falta", "Falta el cultivo principal" in hoja(pg) and pg.evaluate("() => window.__agroDatos.parcelas.length") == 2)
    pg.get_by_label("Cultivo de la parcela nueva").fill("Ajo")
    pg.get_by_role("button", name="Es ésta: guardar").click(); pg.wait_for_timeout(600)
    nueva = pg.evaluate("() => window.__agroDatos.parcelas.find(p => p.nombre === 'PARCELA TRES')"); ev = de(pg, "limite_geo")
    caso("se dio de alta la parcela nueva, en su rancho, con su límite", nueva and nueva["ranchoId"] == "r1" and nueva["cultivo"] == "Ajo" and abs(nueva["hectareas"] - float(hv)) < 0.01 and nueva.get("superficieDe") == "medida en el mapa" and len(ev) == 2 and ev[1]["datos"]["de"]["id"] == nueva["id"], nueva)
    # donde no hay orilla, no se inventa
    tocar(pg, 40, 100); t = hoja(pg)
    caso("en el monte parejo, sin orilla, no propone nada y lo dice", "No salió" in t and "No se encontró dónde termina" in t and pg.locator(".mp-pagina path[stroke-dasharray='8 6']").count() == 0, plano(t)[:300])
    pg.evaluate("([a, b]) => window.__agroMapa.setView([a, b], 16, { animate: false })", list(cuadro(110, 60))); pg.wait_for_timeout(300)
    tocar(pg, 123, 26); t = hoja(pg)
    caso("donde la imagen tiene nube, no propone y dice que es nube", "nube" in t and "Propuesta:" not in t, plano(t)[:300])
    # ajustar las esquinas antes de guardar: entra al editor de siempre y se guarda igual como «varita»
    acomodar(pg); tocar(pg, 60, 72)
    pg.get_by_label("De qué parcela o rancho es").select_option("parcela:p2"); pg.get_by_role("button", name="Ajustar esquinas").click(); pg.wait_for_timeout(400)
    t = pg.locator(".mp-pagina").inner_text(); n = pg.locator(".mp-esq").count()
    caso("«Ajustar esquinas» abre el editor con las esquinas propuestas", "Trazando el límite de PARCELA DOS" in t and n >= 8, [n, plano(t)[:200]])
    pg.get_by_role("button", name="Deshacer").click(); pg.wait_for_timeout(200)   # quita la última esquina: ya es un ajuste a mano
    pg.locator(".mp-herramientas .btn-accent").click(); pg.wait_for_timeout(600)
    ev = de(pg, "limite_geo"); d2 = ev[-1]["datos"]
    caso("lo ajustado se guarda como propuesto por la imagen y «ajustado a mano»", len(ev) == 3 and d2["de"]["id"] == "p2" and d2["fuente"] == "varita" and "; ajustado a mano" in d2.get("nota", ""), d2.get("nota"))
    t = pg.locator(".mp-hoja").inner_text()
    caso("la ficha dice de dónde salió el límite", "propuesto por la imagen de satélite y confirmado por una persona" in t, plano(t)[-400:])
    caso("la varita no creó gastos, actividades ni pagos", pg.evaluate("() => [window.__agroDatos.egresos.length, window.__agroDatos.actividades.length, (window.__agroDatos.eventos || []).filter(e => e.tipo !== 'limite_geo').length]") == [1, 4, 0])
    caso("nada tronó (administrador)", not g["g"]["trono"](pg) and not pg.errs, pg.errs[:2])
    # si el servicio de imágenes no contesta, se dice
    pg3 = abrir(b, "7391", falla=True); ir(pg3, "mapa"); acomodar(pg3)
    pg3.get_by_label("Varita: tocar una parcela en la imagen").click(); pg3.wait_for_timeout(200); tocar(pg3, 60, 72); t = hoja(pg3)
    caso("si el servicio de imágenes falla, lo dice y no propone nada", "No salió" in t and "503" in t and "Propuesta:" not in t and not pg3.errs, plano(t)[:300])
    # quien no es administrador no tiene la varita
    pg2 = abrir(b, "5501"); ir(pg2, "mapa"); pg2.get_by_label("Parcelas sin límite").click(); pg2.wait_for_timeout(300)
    caso("el encargado no tiene la varita", pg2.get_by_label("Varita: tocar una parcela en la imagen").count() == 0 and pg2.get_by_role("button", name="✦ Tocarla").count() == 0 and not pg2.errs)
    # desde «parcelas sin límite», «Tocarla» ya trae escogida la parcela
    pg4 = abrir(b, "7391"); ir(pg4, "mapa"); pg4.get_by_label("Parcelas sin límite").click(); pg4.wait_for_timeout(300)
    pg4.get_by_label("Tocar PARCELA UNO en la imagen").click(); pg4.wait_for_timeout(300); acomodar(pg4); tocar(pg4, 60, 72)
    caso("«Tocarla» desde la lista ya trae escogida esa parcela", pg4.get_by_label("De qué parcela o rancho es").input_value() == "parcela:p1" and not pg4.errs)
    b.close()
print(f"\n{sum(res)}/{len(res)} pasan"); sys.exit(0 if all(res) else 1)

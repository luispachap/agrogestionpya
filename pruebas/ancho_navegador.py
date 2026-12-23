"""Tableta y computadora: el menú a la izquierda, las pestañas de familia y que nada se salga de la pantalla.
A 390 px (teléfono) nada de esto debe aparecer. Sin red.
Uso:  npx vite --port 5173 &   →   python3 pruebas/ancho_navegador.py"""
import sys as _sys, pathlib as _pl; _sys.path.insert(0, str(_pl.Path(__file__).parent / "apoyo")); import dialogos as _preguntas
import sys, pathlib
from playwright.sync_api import sync_playwright
aqui = pathlib.Path(__file__).parent
g = {"__file__": str(aqui / "recorrido_navegador.py")}
exec((aqui / "recorrido_navegador.py").read_text(encoding="utf8").split("with sync_playwright()")[0], g)
g["SEMILLA"]["trabajadores"] = g["SEMILLA"]["trabajadores"] + [{"id": f"t-ancho{i}", "nombre": f"PERSONA {i} DE PRUEBA", "categoria": "jornalero", "sueldo_dia": 350, "pin": str(5600 + i)} for i in range(1, 6)]
# Con algo trabajado el LUNES de esta semana, para que Pagos tenga una tarjeta por persona. Desde el 5 dic, quien no tiene nada esta semana ya no
# sale persona por persona (se dice una vez «ese día nadie registró»), y sin esto la prueba dependía de qué día se corría.
import datetime, zoneinfo
_d = datetime.datetime.now(zoneinfo.ZoneInfo("America/Mexico_City")).date(); _lunes = (_d - datetime.timedelta(days=_d.weekday())).isoformat()
g["SEMILLA"]["actividades"] = [{"id": f"act-ancho{i}", "fecha": _lunes, "trabajadorId": f"t-ancho{i}", "tipo": "Deshierbe", "horas_trab": 8, "insumos": [], "registradoPor": {"id": f"t-ancho{i}"}} for i in range(1, 6)]
res = []
def caso(n, ok, det=""): res.append(ok); print(("PASA  " if ok else "FALLA ") + n + (" — " + str(det) if det else ""))
PAGINAS = ["home", "contabilidad", "nomina", "inventario", "reportes", "corrida", "eldia", "parcelas", "equipo", "arranque", "chat", "checador", "calendario"]
def abrir(p, ancho, alto):
    b = p.chromium.launch(); ctx = b.new_context(viewport={"width": ancho, "height": alto})
    ctx.route("**/*", lambda r: r.continue_() if "localhost" in r.request.url else r.abort())
    pg = ctx.new_page(); pg.errs = []; pg.on("pageerror", lambda e: pg.errs.append(str(e))); pg.on("dialog", lambda d: d.dismiss()); _preguntas.conectar(pg, lambda d: d.dismiss())
    g["sembrar"](pg); g["entrar"](pg, "Admin", "7391"); pg.wait_for_timeout(400)
    if pg.locator(".enf").count(): pg.locator(".enf").last.click(); pg.wait_for_timeout(300)
    return b, pg
def desbordes(pg):
    malas = []
    for pag in PAGINAS:
        pg.evaluate("p => window.__agroIr(p)", pag); pg.wait_for_timeout(500)
        if g["trono"](pg): malas.append(pag + " (tronó)"); continue
        if pg.evaluate("document.documentElement.scrollWidth > window.innerWidth + 1"): malas.append(pag)
    return malas
with sync_playwright() as p:
    # ── Computadora ──
    b, pg = abrir(p, 1440, 900)
    caso("en computadora el menú completo queda a la izquierda", pg.locator(".lat").count() == 1 and [x.lower() for x in pg.locator(".lat-gn").all_inner_texts()[:2]] == ["campo", "bodega y ajo"], pg.locator(".lat-gn").all_inner_texts())
    caja = pg.locator(".bottom-nav").bounding_box()
    caso("y es una columna, no una barra abajo", caja and caja["x"] < 5 and caja["height"] > 600 and caja["width"] < 300, caja)
    caso("la barra ya no repite accesos: sólo Inicio, Registrar y buscar", pg.locator(".bn-label").all_inner_texts() == ["Inicio", "Registrar", "Buscar y acomodar"], pg.locator(".bn-label").all_inner_texts())
    caso("el menú de la izquierda trae cada sección con su título y cada pantalla con su renglón", "Almacén" in pg.locator(".lat-st").all_inner_texts() and pg.locator(".lat-f", has_text="Conteo y mermas").count() == 1, pg.locator(".lat-st").all_inner_texts())
    pg.locator(".lat-f", has_text="Conteo y mermas").first.click(); pg.wait_for_timeout(500)
    caso("un toque abre esa pantalla, marcada en el menú y sin pestañas arriba", pg.locator(".fam, .fam-p").count() == 0 and "Conteo y mermas" in " ".join(pg.locator(".lat-f.on").all_inner_texts()), pg.locator(".lat-f.on").all_inner_texts())
    pg.evaluate("p => window.__agroIr(p)", "nomina"); pg.wait_for_timeout(600)
    xs = pg.evaluate("[...document.querySelectorAll('.section-pad > .card')].map(c => Math.round(c.getBoundingClientRect().x))")
    caso("las tarjetas se acomodan en columnas", len(set(xs)) >= 2, sorted(set(xs)))
    malas = desbordes(pg)
    caso("ninguna pantalla se sale de lo ancho ni truena (computadora)", not malas and not pg.errs, malas or pg.errs[:2])
    pg.locator(".bn-item", has_text="Buscar y acomodar").click(); pg.wait_for_timeout(400)
    caso("el buscador del menú sigue disponible", pg.get_by_placeholder("Buscar").count() == 1)
    b.close()
    # ── Tableta acostada ──
    b, pg = abrir(p, 1024, 768)
    malas = desbordes(pg)
    caso("tableta acostada: menú a la izquierda y nada se sale", pg.locator(".lat").count() == 1 and not malas and not pg.errs, malas or pg.errs[:2])
    b.close()
    # ── Tableta de pie ──
    b, pg = abrir(p, 820, 1180)
    malas = desbordes(pg)
    caso("tableta de pie: barra abajo como en el teléfono, sin columna", pg.locator(".lat").count() == 0 and "Menú" in pg.locator(".bn-label").all_inner_texts())
    caso("tableta de pie: nada se sale ni truena", not malas and not pg.errs, malas or pg.errs[:2])
    ancho = pg.evaluate("document.querySelector('.app').getBoundingClientRect().width")
    caso("tableta de pie: usa todo lo ancho", ancho > 780, ancho)
    b.close()
    # ── Teléfono ──
    b, pg = abrir(p, 390, 800)
    caso("en el teléfono no hay columna y el botón se llama Menú", pg.locator(".lat").count() == 0 and pg.locator(".bn-label").all_inner_texts()[-1] == "Menú")
    pg.evaluate("p => window.__agroIr(p)", "inventario"); pg.wait_for_timeout(500)
    caso("en el teléfono tampoco hay pestañas encima de la pantalla", pg.locator(".fam, .fam-p").count() == 0)
    b.close()
    # ── Teléfono angosto: el de Luis mide unos 309 puntos (22 dic: fechas lado a lado, títulos con botón y nombres cortados) ──
    g["SEMILLA"]["ranchos"] = [{"id": "r-a", "nombre": "RANCHO DE PRUEBA", "lat": 22.9, "lng": -102.7}]
    g["SEMILLA"]["parcelas"] = [{"id": "p-a", "nombre": "PARCELA SIN HECTAREAS", "ranchoId": "r-a", "hectareas": 0, "cultivo": "", "emoji": "🌾"}]
    g["SEMILLA"]["egresos"] = [{"id": "e-a", "parcelaId": "p-a", "fecha": _lunes, "monto": 9000, "concepto": "gasto de prueba", "categoria": "otros"}]
    g["SEMILLA"]["trabajadores"][1]["nombre"] = "PERSONA CON UN NOMBRE BIEN LARGO DE PRUEBA"
    b, pg = abrir(p, 309, 669)
    caso("teléfono angosto: sin hectáreas no sale un costo por hectárea infinito en el inicio", "∞" not in pg.locator(".screen").inner_text(), pg.locator(".screen").inner_text()[:200])
    PAGINAS = PAGINAS + ["aplicaciones", "checador", "riego", "mano-obra", "contpaqi", "estibas", "indicaciones", "jornadas", "personal", "salidas", "pase-lista", "aldia", "entregas", "maquinas"]
    def de_lado(pg):
        malas = []
        for pag in PAGINAS:
            pg.evaluate("p => window.__agroIr(p)", pag); pg.wait_for_timeout(450)
            if pg.get_by_role("button", name="Ocultar las ayudas").count(): pg.get_by_role("button", name="Ocultar las ayudas").first.click(); pg.wait_for_timeout(200)
            if g["trono"](pg): malas.append(pag + " (tronó)"); continue
            n = pg.locator(".screen .tab-pill:not(.mas)").count()
            for k in [None] + list(range(1, min(n, 7))):
                if k is not None:
                    try: pg.locator(".screen .tab-pill:not(.mas)").nth(k).click(timeout=1500); pg.wait_for_timeout(300)
                    except Exception: break
                sale = pg.evaluate("() => { const s = document.querySelector('.screen'); return document.documentElement.scrollWidth > innerWidth + 1 || (s && s.scrollWidth > s.clientWidth + 1); }")
                if sale: malas.append(pag + ("" if k is None else f" (parte {k + 1})"))
        return malas
    malas = de_lado(pg)
    caso("teléfono angosto: ninguna pantalla ni sus partes se salen de lado ni truenan", not malas and not pg.errs, malas or pg.errs[:2])
    pg.evaluate("p => window.__agroIr(p)", "pase-lista"); pg.wait_for_timeout(500)
    caso("teléfono angosto: el pase de lista dice el nombre entero, no sólo la inicial", "PERSONA CON UN NOMBRE BIEN LARGO DE PRUEBA" in pg.locator(".screen").inner_text() and pg.evaluate("() => [...document.querySelectorAll('.screen div')].filter(e => e.children.length === 0 && e.innerText.includes('NOMBRE BIEN LARGO')).every(e => e.scrollWidth <= e.clientWidth + 1 && e.getBoundingClientRect().width > 150)"))
    pg.evaluate("p => window.__agroIr(p)", "movimientos"); pg.wait_for_timeout(500)
    fab = pg.locator(".ai-fab")
    antes = fab.count() == 1 and "guardado" not in (fab.get_attribute("class") or "")
    pg.evaluate("() => { document.querySelector('.section-pad').style.minHeight = '2400px'; }"); pg.mouse.wheel(0, 500); pg.wait_for_timeout(500)
    abajo = "guardado" in (fab.get_attribute("class") or "")
    pg.mouse.wheel(0, -200); pg.wait_for_timeout(500)
    caso("el flotante de Mensajes se guarda al deslizar hacia abajo y regresa al deslizar hacia arriba", antes and abajo and "guardado" not in (fab.get_attribute("class") or ""), [antes, abajo, fab.get_attribute("class")])
    b.close()
malos = res.count(False)
print(f"\n{len(res) - malos}/{len(res)} pasan")
sys.exit(1 if malos else 0)

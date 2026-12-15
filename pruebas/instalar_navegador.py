"""INSTALAR AGROGESTIÓN (src/instalar.js): en Android el botón la instala de verdad (no el acceso directo), en iPhone
enseña los pasos, y ya instalada no sale. El aviso del navegador («se puede instalar») es de IMITACIÓN: un teléfono
de verdad es la prueba de campo.
Uso:  npx vite --port 5173 &   →   python3 pruebas/instalar_navegador.py"""
import os, pathlib, sys
from playwright.sync_api import sync_playwright
aqui = pathlib.Path(__file__).parent
g = {"__file__": str(aqui / "recorrido_navegador.py")}
exec((aqui / "recorrido_navegador.py").read_text(encoding="utf8").replace("localhost:5173", f"localhost:{os.environ.get('PUERTO', '5173')}").split("with sync_playwright()")[0], g)
res = []
def caso(n, ok, det=""): res.append(ok); print(("PASA  " if ok else "FALLA ") + n + ("" if ok or det == "" else f" — {det}"))
ANDROID = "Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36"
IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1"
# El aviso que manda Chrome cuando la app se puede instalar, imitado: anota si se pidió y contesta lo que se le diga.
AVISA = """(respuesta) => { const e = new Event('beforeinstallprompt', { cancelable: true }); window.__pedidas = 0;
  e.prompt = () => { window.__pedidas++; return Promise.resolve(); }; e.userChoice = Promise.resolve({ outcome: respuesta }); window.dispatchEvent(e); }"""
BOTON = "button.instalar-btn"
with sync_playwright() as p:
    b = p.chromium.launch()
    def telefono(ua, instalada=False, ancho=390, alto=800):
        ctx = b.new_context(viewport={"width": ancho, "height": alto}, user_agent=ua, timezone_id="America/Mexico_City")
        ctx.route("**/*", lambda r: r.continue_() if "localhost" in r.request.url else r.abort())
        pg = ctx.new_page(); pg.errs = []; pg.on("pageerror", lambda e: pg.errs.append(str(e)))
        if instalada: pg.add_init_script("const mm = window.matchMedia.bind(window); window.matchMedia = (q) => /standalone/.test(q) ? { matches: true, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} } : mm(q);")
        return pg
    # ── Android ──
    A = telefono(ANDROID); g["sembrar"](A); A.wait_for_timeout(500)
    caso("en Android, mientras el navegador no avise que se puede, la entrada no ofrece instalar (el botón no haría nada)", A.locator(BOTON).count() == 0)
    A.locator(".login-sheet").wait_for(timeout=15000); A.evaluate(AVISA, "accepted"); A.wait_for_timeout(600)
    bt = A.locator(BOTON)
    caso("cuando avisa, la pantalla de entrada ofrece «Instalar AgroGestión en este teléfono», del tamaño de un dedo", bt.count() == 1 and "Instalar AgroGestión en este teléfono" in bt.inner_text() and (bt.bounding_box() or {}).get("height", 0) >= 40, bt.count() and bt.bounding_box())
    bt.click(); A.wait_for_timeout(400)
    caso("un toque pide la instalación de verdad al navegador (una vez) y dice que quedó", A.evaluate("() => window.__pedidas") == 1 and A.locator("[role=status]", has_text="ya está entre tus aplicaciones").count() == 1 and A.locator(BOTON).count() == 0, A.evaluate("() => window.__pedidas"))
    A.evaluate(AVISA, "dismissed"); A.wait_for_timeout(300); A.locator(BOTON).click(); A.wait_for_timeout(400)
    caso("si la persona dice que no, no se insiste ni se dice que quedó", A.locator("[role=status]", has_text="ya está entre").count() == 0 and A.locator(BOTON).count() == 0)
    A.evaluate(AVISA, "accepted"); A.wait_for_timeout(200)
    g["entrar"](A, "Admin", "7391"); A.wait_for_timeout(700)
    A.locator(".bn-item", has_text="Menú").click(); A.wait_for_timeout(500)
    caso("ya dentro, el botón está también arriba del Menú", A.locator(BOTON).count() == 1 and A.locator(BOTON).is_visible())
    # ── iPhone ──
    I = telefono(IPHONE); g["sembrar"](I); I.wait_for_timeout(500)
    bi = I.locator(BOTON)
    caso("en iPhone la entrada ofrece «Instalar AgroGestión en este iPhone» sin esperar ningún aviso", bi.count() == 1 and "en este iPhone" in bi.inner_text())
    bi.click(); I.wait_for_timeout(300)
    t = I.locator(".instalar-pasos").inner_text() if I.locator(".instalar-pasos").count() else ""
    caso("al tocarlo enseña los pasos: Safari, Compartir, «Agregar a inicio» y Agregar", all(x in t for x in ("Safari", "Compartir", "Agregar a inicio", "Toca «Agregar»")) and I.locator(".instalar-pasos li").count() == 4, t[:200])
    bi.click(); I.wait_for_timeout(300)
    caso("y otro toque los guarda", I.locator(".instalar-pasos").count() == 0)
    # ── Ya instalada ──
    Y = telefono(ANDROID, instalada=True); g["sembrar"](Y); Y.wait_for_timeout(400); Y.evaluate(AVISA, "accepted"); Y.wait_for_timeout(300)
    caso("abierta como aplicación instalada, no se ofrece instalar (ni aunque el navegador avise)", Y.locator(BOTON).count() == 0)
    Z = telefono(IPHONE); Z.add_init_script("Object.defineProperty(navigator, 'standalone', { get: () => true })"); g["sembrar"](Z); Z.wait_for_timeout(400)
    caso("en un iPhone que ya la tiene en su inicio, tampoco", Z.locator(BOTON).count() == 0)
    # ── La barra de arriba, sólo instalada ──
    caso("en el navegador no sale la barra de arriba (ahí ya está la del navegador)", A.locator(".barra-app").count() == 0)
    g["entrar"](Y, "Admin", "7391"); Y.wait_for_timeout(700)
    ba = Y.locator(".barra-app"); t = ba.inner_text() if ba.count() else ""
    caso("instalada, arriba hay una barra con el nombre de la app, quién está dentro y que todo está al día", ba.count() == 1 and "AgroGestión" in t and "Administración" in t and "Al día" in t and (ba.bounding_box() or {}).get("y", 9) == 0 and (ba.bounding_box() or {}).get("height", 99) <= 52, [t, ba.count() and ba.bounding_box()])
    Y.context.set_offline(True); Y.wait_for_timeout(500)
    caso("sin señal, la barra lo dice", "Sin señal" in Y.locator(".barra-app-estado").inner_text(), Y.locator(".barra-app-estado").inner_text())
    Y.context.set_offline(False); Y.wait_for_timeout(500)
    caso("y al volver la señal regresa a «Al día»", "Al día" in Y.locator(".barra-app-estado").inner_text(), Y.locator(".barra-app-estado").inner_text())
    lupa = Y.get_by_role("button", name="Buscar una pantalla")
    caso("la barra trae una lupa del tamaño de un dedo", lupa.count() == 1 and min((lupa.bounding_box() or {}).get("width", 0), (lupa.bounding_box() or {}).get("height", 0)) >= 40, lupa.count() and lupa.bounding_box())
    lupa.click(); Y.wait_for_timeout(500)
    bus = Y.get_by_label("Buscar una pantalla").locator("xpath=self::input")
    caso("un toque abre el buscador de pantallas, listo para escribir", bus.count() == 1 and Y.evaluate("() => document.activeElement && document.activeElement.tagName") == "INPUT")
    Y.keyboard.type("nomin"); Y.wait_for_timeout(400)
    caso("escribir «nomin» encuentra Pagos al personal, y al tocarlo la abre", Y.locator(".mn-fila", has_text="Pagos al personal").count() >= 1)
    Y.locator(".mn-fila .mn-ir", has_text="Pagos al personal").first.click(); Y.wait_for_timeout(900)
    caso("abre esa pantalla", "Pagos" in Y.locator("body").inner_text()[:600] and Y.get_by_label("Buscar una pantalla").locator("xpath=self::input").count() == 0)
    Y.evaluate("p => window.__agroIr(p)", "home"); Y.wait_for_timeout(600)
    # Se repliega al deslizar hacia abajo y regresa al deslizar hacia arriba.
    arriba = lambda: (Y.locator(".barra-app").bounding_box() or {}).get("y", 0)
    Y.mouse.move(195, 400); Y.mouse.wheel(0, 500); Y.wait_for_timeout(600)
    caso("al deslizar hacia abajo la barra se repliega (deja la pantalla entera a lo que se está viendo)", Y.evaluate("() => window.scrollY") > 100 and arriba() <= -40, [Y.evaluate("() => window.scrollY"), arriba()])
    Y.mouse.wheel(0, -60); Y.wait_for_timeout(600)
    caso("al deslizar tantito hacia arriba regresa, sin tener que volver hasta el principio", Y.evaluate("() => window.scrollY") > 100 and arriba() == 0, [Y.evaluate("() => window.scrollY"), arriba()])
    Y.evaluate("p => window.__agroIr(p)", "contabilidad"); Y.wait_for_timeout(900); Y.evaluate("() => window.scrollTo(0, 0)"); Y.wait_for_timeout(500)
    caso("al cambiar de pantalla y volver arriba, la barra está a la vista", arriba() == 0)
    Y.evaluate("p => window.__agroIr(p)", "home"); Y.wait_for_timeout(600); Y.evaluate("() => window.scrollTo(0, 0)"); Y.wait_for_timeout(500)
    Y.screenshot(path=os.environ.get("FOTO", "/dev/null")) if os.environ.get("FOTO") else None
    # ── EL TELÉFONO DE LUIS (14 dic): instalada y ANGOSTA (unos 309 puntos: letra del sistema grande). Lo que vio: un
    #    hueco arriba, el título tapando lo de abajo y las pestañas de la familia tapadas por el título. Salía de darle
    #    «top» a piezas que viven dentro de `.screen` (que no se desliza): en vez de pegarlas, las EMPUJABA. ──
    W = telefono(ANDROID, instalada=True, ancho=309, alto=640); g["sembrar"](W); W.wait_for_timeout(400)
    g["entrar"](W, "Admin", "7391"); W.wait_for_timeout(900)
    CAJAS = """() => { const r = (s) => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return [Math.round(b.top), Math.round(b.bottom)]; };
      const t = document.querySelector('.top-bar'), sig = t && t.nextElementSibling, sb = sig && sig.getBoundingClientRect();
      return { y: Math.round(scrollY), barra: r('.barra-app'), fam: r('.fam'), top: r('.top-bar'), sigue: sb ? Math.round(sb.top) : null, ancho: document.documentElement.scrollWidth }; }"""
    c = W.evaluate(CAJAS)
    caso("angosta: en el inicio la barra va arriba y el encabezado NO tapa lo que sigue", c["barra"] == [0, 48] and c["top"] and c["sigue"] is not None and c["sigue"] >= c["top"][1] - 1, c)
    caso("angosta: nada se sale de lo ancho en el inicio", c["ancho"] <= 309, c)
    W.mouse.move(150, 300); W.mouse.wheel(0, 400); W.wait_for_timeout(500)
    W.evaluate("p => window.__agroIr(p)", "banco"); W.wait_for_timeout(1200)
    bt = W.get_by_role("button", name="Ocultar las ayudas")
    if bt.count(): bt.first.click(); W.wait_for_timeout(250)
    c = W.evaluate(CAJAS)
    caso("al abrir otra pantalla se empieza ARRIBA, no a media página", c["y"] == 0, c)
    if os.environ.get("FOTOS"): W.screenshot(path=os.environ["FOTOS"] + "/familia.png")
    caso("las pestañas de la familia van pegadas debajo de la barra, sin hueco, y el título va DEBAJO de ellas", c["fam"] and c["fam"][0] == 48 and c["top"] and c["top"][0] >= c["fam"][1], c)
    caso("angosta: nada se sale de lo ancho en Banco", c["ancho"] <= 309, c)
    W.mouse.wheel(0, 260); W.wait_for_timeout(600); c = W.evaluate(CAJAS)
    caso("al deslizar hacia abajo la barra se va y las pestañas se quedan a la vista, hasta arriba", c["y"] > 60 and c["barra"][1] <= 0 and c["fam"] and c["fam"][0] == 0, c)
    W.mouse.wheel(0, -40); W.wait_for_timeout(600); c = W.evaluate(CAJAS)
    caso("y al regresar tantito, la barra vuelve y las pestañas quedan debajo de ella (no tapadas)", c["barra"] == [0, 48] and c["fam"][0] == 48, c)
    W.locator(".fam-p", has_text="Socios").click(); W.wait_for_timeout(900); c = W.evaluate(CAJAS)
    caso("tocar una pestaña cambia de pantalla y vuelve a empezar arriba", c["y"] == 0 and "on" in (W.locator(".fam-p", has_text="Socios").get_attribute("class") or ""), c)
    W.locator(".bn-item", has_text="Menú").click(); W.wait_for_timeout(500)
    dentro = W.get_by_role("group", name="Dentro de Documentos")
    caso("el Menú dice qué hay DENTRO de cada familia (Documentos: Papeles e Importar), a un toque", dentro.count() == 1 and dentro.get_by_role("button").all_inner_texts() == ["Papeles", "Importar"], dentro.count() and dentro.get_by_role("button").all_inner_texts())
    if os.environ.get("FOTOS"): dentro.scroll_into_view_if_needed(); W.wait_for_timeout(200); W.screenshot(path=os.environ["FOTOS"] + "/menu.png")
    dentro.get_by_role("button", name="Importar").click(); W.wait_for_timeout(1200)
    caso("y ese toque abre Importar con su pestaña marcada", "on" in (W.locator(".fam-p", has_text="Importar").get_attribute("class") or "") and "Importar" in W.locator("body").inner_text())
    caso("ninguna pantalla tronó", not (A.errs or I.errs or Y.errs or Z.errs or W.errs), (A.errs + I.errs + Y.errs + Z.errs + W.errs)[:2])
malos = res.count(False)
print(f"\n{len(res) - malos}/{len(res)} pasan")
sys.exit(1 if malos else 0)

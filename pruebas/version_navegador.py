"""HAY UNA VERSIÓN NUEVA: un teléfono que dejó la app abierta se entera de que el sitio ya sirve otra, y actualiza
cuando la persona quiere. Se prueba con la versión que se publica (en desarrollo no hay versión que comparar).
Uso:  npm run build && npx vite preview --port 4173 &   →   python3 pruebas/version_navegador.py"""
import json, os, re, sys
from playwright.sync_api import sync_playwright
URL = "http://localhost:" + os.environ.get("PUERTO", "4173") + "/"
res = []
def caso(n, ok, det=""): res.append(bool(ok)); print(("PASA  " if ok else "FALLA ") + n + (" — " + str(det)[:300] if det and not ok else ""))
SEMILLA = {"trabajadores": [{"id": "t-uno", "nombre": "PERSONA INVENTADA", "categoria": "jornalero", "sueldo_dia": 350, "pin": "4101"}],
           "ranchos": [{"id": "r1", "nombre": "RANCHO INVENTADO"}], "parcelas": [{"id": "p1", "ranchoId": "r1", "nombre": "PARCELA UNO", "hectareas": 2}]}
with sync_playwright() as p:
    b = p.chromium.launch()
    def abre(responde):
        ctx = b.new_context(viewport={"width": 390, "height": 800}, service_workers="block")
        preguntas = []
        def ruta(r):
            u = r.request.url
            if "solo-version" in u: preguntas.append(u); return responde(r)
            return r.continue_() if "localhost" in u else r.abort()
        ctx.route("**/*", ruta)
        pg = ctx.new_page(); pg.errs = []; pg.on("pageerror", lambda e: pg.errs.append(str(e))); pg.preguntas = preguntas
        pg.clock.install()
        pg.goto(URL); pg.wait_for_selector("#root > *", state="attached"); pg.wait_for_timeout(800)
        pg.evaluate("s => localStorage.setItem('agro_v8:local', s)", json.dumps(SEMILLA)); pg.reload(); pg.wait_for_selector("#root > *", state="attached"); pg.wait_for_timeout(800)
        pg.locator(".login-sheet input").first.fill("4101"); pg.get_by_role("button", name="Entrar").click(); pg.wait_for_timeout(800)
        return pg
    real = {}
    def otra(r):
        html = r.fetch().text(); real["v"] = re.search(r'/assets/(index-[\w-]+)\.js', html).group(1)
        r.fulfill(status=200, content_type="text/html", body=re.sub(r'/assets/index-[\w-]+\.js', '/assets/index-OtraVersion.js', html))
    A = abre(otra)
    caso("recién abierta no pregunta ni avisa (trae la versión del sitio)", A.locator(".aviso-version").count() == 0 and not A.preguntas, A.preguntas)
    A.clock.fast_forward(11 * 60 * 1000); A.wait_for_timeout(800)
    caso("a los diez minutos pregunta, y no por la portada que guarda el trabajador de servicio", len(A.preguntas) == 1 and A.preguntas[0].endswith("/index.html?solo-version"), A.preguntas)
    caso("si el sitio ya sirve otra versión, avisa", A.locator(".aviso-version").count() == 1 and "versión nueva" in A.locator(".aviso-version").inner_text(), A.locator("body").inner_text()[:200])
    caso("y no recarga sola: sigue en la pantalla de entrada, donde lo dejó la sesión que se cerró sola", A.locator(".login-bg").count() == 1 and len(A.preguntas) == 1)
    A.clock.fast_forward(30 * 60 * 1000); A.wait_for_timeout(500)
    caso("ya avisada, deja de preguntar", len(A.preguntas) == 1, len(A.preguntas))
    A.locator(".aviso-version button").click(); A.wait_for_timeout(1500)
    d = A.evaluate("() => JSON.parse(localStorage.getItem('agro_v8:local') || '{}')")
    caso("«Actualizar» recarga la app y lo guardado sigue en el teléfono", A.locator(".aviso-version").count() == 0 and len(d.get("trabajadores", [])) == 1, A.locator("body").inner_text()[:160])
    # La misma versión, una página de error y sin señal: nunca avisa
    B = abre(lambda r: r.continue_()); B.clock.fast_forward(4 * 60 * 1000); B.wait_for_timeout(300); B.mouse.move(50, 300); B.mouse.click(200, 400); B.clock.fast_forward(4 * 60 * 1000); B.wait_for_timeout(300); B.mouse.click(200, 400); B.clock.fast_forward(4 * 60 * 1000); B.wait_for_timeout(800)
    caso("con la sesión abierta y la misma versión pregunta y no avisa", len(B.preguntas) == 1 and B.locator(".aviso-version").count() == 0 and B.locator(".login-bg").count() == 0, B.preguntas)
    C = abre(lambda r: r.fulfill(status=200, content_type="text/html", body="<html>mantenimiento</html>")); C.clock.fast_forward(11 * 60 * 1000); C.wait_for_timeout(800)
    caso("una respuesta que no es la portada no se toma por versión nueva", len(C.preguntas) == 1 and C.locator(".aviso-version").count() == 0)
    D = abre(lambda r: r.abort()); D.clock.fast_forward(11 * 60 * 1000); D.wait_for_timeout(800)
    caso("si la pregunta no llega, no avisa ni truena", D.locator(".aviso-version").count() == 0 and not D.errs, D.errs[:1])
    caso("ninguna pantalla tronó", not (A.errs or B.errs or C.errs or D.errs), (A.errs + B.errs + C.errs + D.errs)[:2])
    b.close()
malos = res.count(False)
print(f"\n{len(res) - malos}/{len(res)} pasan"); sys.exit(1 if malos else 0)

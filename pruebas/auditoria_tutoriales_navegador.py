"""AUDITORÍA FUNCIONAL · LOS TUTORIALES DE CADA PANTALLA (Luis, 8 dic): «Cómo se hace» la primera vez, la novedad cuando el
proceso cambió, apagarlos, verlos con el ?, que lo visto siga a la persona en otro aparato, la opinión (¿ayudó o
estorbó?) y el interruptor para regresar el proceso a como estaba. Con cuentas, 390 px, nube de imitación.
Uso:  VITE_SUPABASE_URL=http://localhost:5199 VITE_SUPABASE_ANON_KEY=prueba npx vite --port 5174 &
      python3 pruebas/auditoria_tutoriales_navegador.py"""
import sys as _sys, pathlib as _pl; _sys.path.insert(0, str(_pl.Path(__file__).parent / "apoyo")); import dialogos as _preguntas
import pathlib, sys
sys.path.insert(0, str(pathlib.Path(__file__).parent / "apoyo")); import nube_entera as N
from playwright.sync_api import sync_playwright
URL = "http://localhost:5174/"; HOY = "2026-12-08"
res = []
def caso(n, ok, det=""): res.append(bool(ok)); print(("PASA  " if ok else "FALLA ") + n + (" — " + str(det)[:700] if det and not ok else ""), flush=True)
ADM = N.cuenta(1, "admin@prueba.invalid", "ADMIN DE PRUEBA", "superadmin"); AGR = N.cuenta(5, "agronomo@prueba.invalid", "AGRONOMO DE PRUEBA", "agronomo")
FIT = N.cuenta(6, "fito@prueba.invalid", "OTRO AGRONOMO DE PRUEBA", "agronomo")
nube = N.Nube([ADM, AGR, FIT]); E = {"_espacio": "localhost"}; V = "2026-11-01T00:00:00Z"; t = nube.t
t["ranchos"] = {"r1": {"id": "r1", "nombre": "RANCHO INVENTADO", "datos": E, "actualizado": V}}
t["parcelas"] = {"p1": {"id": "p1", "nombre": "PARCELA UNO", "rancho_id": "r1", "cultivo": "Ajo", "datos": {"hectareas": 2, **E}, "actualizado": V}}
# Este agrónomo ya había visto la versión 1 del tutorial de Aplicaciones (antes de «Antes de aplicar»).
t["preferencias"] = {FIT["id"]: {"id": FIT["id"], "datos": {"vistos": {"aplicaciones": 1}}, "actualizado": V}}
ir = lambda pg, p: (pg.evaluate("p => window.__agroIr(p)", "home"), pg.wait_for_timeout(250), pg.evaluate("p => window.__agroIr(p)", p), pg.wait_for_timeout(900))
tut = lambda pg: pg.locator('.card.tutorial')
opiniones = lambda: [(r.get("datos") or {}).get("datos") or {} for r in t.get("eventos", {}).values() if r.get("tipo") == "opinion_proceso"]

with sync_playwright() as p:
    b = p.chromium.launch(); errs = []
    def aparato(cuenta):
        ctx = b.new_context(viewport={"width": 390, "height": 820}, timezone_id="America/Mexico_City", service_workers="block")
        ctx.route("**/*", lambda r: r.continue_() if "localhost" in r.request.url else r.abort()); ctx.route(N.NUBE + "/**", nube)
        pg = ctx.new_page(); pg.on("pageerror", lambda e: errs.append(str(e))); pg.on("dialog", lambda d: d.accept()); _preguntas.conectar(pg, lambda d: d.accept())
        pg.clock.install(time=f"{HOY}T09:00:00-06:00"); pg.goto(URL); pg.wait_for_selector("#root > *", state="attached"); pg.wait_for_timeout(1500)
        pg.get_by_placeholder("Tu correo o tu PIN").fill(cuenta["correo"]); pg.get_by_placeholder("Contraseña", exact=True).fill("contrasena-larga-1"); pg.get_by_role("button", name="Entrar").click()
        for _ in range(30):
            pg.wait_for_timeout(300)
            if pg.locator(".login-bg").count() == 0: break
        pg.wait_for_timeout(3500); return pg

    # ══ 1. La primera vez ══
    G = aparato(AGR); ir(G, "aplicaciones")
    tx = tut(G).inner_text() if tut(G).count() else ""
    caso("la primera vez que abre Aplicaciones sale «Cómo se hace», paso 1 de 4", "Cómo se hace: Aplicaciones" in tx and "1 de 4" in tx and "Parcela, tipo y fecha" in tx, tx)
    caso("y la pantalla sigue debajo, sin taparla", G.get_by_role("button", name="+ Nueva").is_visible())
    for _ in range(3): tut(G).get_by_role("button", name="Siguiente").click(); G.wait_for_timeout(150)
    tx = tut(G).inner_text()
    caso("se recorre paso por paso; uno de ellos explica «Antes de aplicar»", "4 de 4" in tx and "Quién aplicó" in tx, tx)
    tut(G).get_by_role("button", name="Ya entendí").click(); G.wait_for_timeout(2500)
    caso("«Ya entendí» lo quita", tut(G).count() == 0)
    G.reload(); G.wait_for_selector("#root > *", state="attached"); G.wait_for_timeout(3500); ir(G, "aplicaciones")
    caso("al recargar ya no sale", tut(G).count() == 0)
    prefsG = (t.get("preferencias", {}).get(AGR["id"]) or {}).get("datos", {})
    caso("lo visto subió al renglón de preferencias de ESTA persona, aunque nunca acomodó su menú", prefsG.get("vistos", {}).get("aplicaciones") == 2, prefsG)
    G2 = aparato(AGR); ir(G2, "aplicaciones")
    caso("en otro teléfono, con la misma cuenta, tampoco sale: lo visto sigue a la persona", tut(G2).count() == 0)
    G.get_by_role("button", name="Cómo se hace").click(); G.wait_for_timeout(300)
    caso("el ? lo vuelve a enseñar cuando quiera", tut(G).count() == 1 and "1 de 4" in tut(G).inner_text())
    G.get_by_role("button", name="Cerrar la ayuda").click(); G.wait_for_timeout(200)

    # Cada paso trae su imagen: la pantalla de verdad con datos de ejemplo y lo que se toca resaltado.
    ir(G, "panel-parcelas"); G.wait_for_timeout(1200)
    caso("el paso 1 trae su imagen, y carga", tut(G).locator("img").count() == 1 and G.evaluate("() => document.querySelector('.card.tutorial img').naturalWidth") > 100)
    uno = tut(G).locator("img").get_attribute("src"); tut(G).get_by_role("button", name="Siguiente").click(); G.wait_for_timeout(900)
    caso("y al pasar al paso 2 cambia por la de ese paso", tut(G).locator("img").count() == 1 and tut(G).locator("img").get_attribute("src") != uno and "-2.jpg" in tut(G).locator("img").get_attribute("src"))
    while tut(G).get_by_role("button", name="Siguiente").count(): tut(G).get_by_role("button", name="Siguiente").click(); G.wait_for_timeout(120)
    tut(G).get_by_role("button", name="Ya entendí").click()
    G.wait_for_timeout(800)

    # ══ 2. La novedad y la opinión ══
    F = aparato(FIT); ir(F, "aplicaciones")
    tx = tut(F).inner_text() if tut(F).count() else ""
    caso("a quien ya había visto la versión anterior le sale sólo la NOVEDAD", "Hay cambios en este proceso" in tx and "Antes de aplicar" in tx and "1 de" not in tx, tx)
    tut(F).get_by_role("button", name="Ya entendí").click(); F.wait_for_timeout(1500)
    ir(F, "aplicaciones"); op = F.locator('[aria-label="¿Ayudó el cambio?"]')
    caso("la siguiente vez pregunta una sola vez si el cambio ayudó o estorbó", op.count() == 1 and "Ayudó" in op.inner_text() and "Estorbó" in op.inner_text())
    F.get_by_label("Por qué ayudó o estorbó").fill("Tarda en salir el clima"); op.get_by_role("button", name="Estorbó").click(); F.wait_for_timeout(1500)
    o = opiniones()
    caso("la opinión queda como un hecho: quién, qué versión, qué dijo y por qué", len(o) == 1 and o[0].get("dice") == "estorbo" and o[0].get("version") == 2 and o[0].get("porque") == "Tarda en salir el clima", o)
    ir(F, "aplicaciones")
    caso("ya no se vuelve a preguntar", F.locator('[aria-label="¿Ayudó el cambio?"]').count() == 0)

    # ══ 3. El administrador ve las opiniones y puede regresar el proceso ══
    A = aparato(ADM); ir(A, "aplicaciones")
    if tut(A).count(): tut(A).get_by_role("button", name="Ocultar las ayudas").click(); A.wait_for_timeout(500)
    A.get_by_role("button", name="Cómo se hace").click(); A.wait_for_timeout(500)
    tx = tut(A).inner_text()
    caso("al administrador, el ? le enseña lo que opinó la gente, con sus porqués", "estorbó 1" in tx and "Tarda en salir el clima" in tx and "OTRO AGRONOMO DE PRUEBA" in tx, tx)
    sel = A.get_by_label("Aplicaciones: el cuadro «Antes de aplicar»")
    caso("y el interruptor para regresar Aplicaciones a como estaba", sel.count() == 1)
    sel.select_option("no"); tut(A).get_by_role("button", name="Guardar").first.click(); A.wait_for_timeout(1500)
    A.get_by_role("button", name="Cerrar la ayuda").click(); A.wait_for_timeout(200)
    A.get_by_role("button", name="+ Nueva").click(); A.wait_for_timeout(400); A.locator("select.inp").first.select_option("p1"); A.wait_for_timeout(400)
    caso("con el interruptor en «como estaba», el cuadro ya no sale (sin volver a publicar)", A.locator('[aria-label="Antes de aplicar"]').count() == 0)
    ajustes = [r for r in t.get("eventos", {}).values() if r.get("tipo") == "ajuste" or "ajuste" in str(r.get("tipo"))]
    caso("y queda quién lo cambió y cuándo, como toda regla", any("proc_antes_de_aplicar" in str(r.get("datos")) for r in ajustes), [r.get("tipo") for r in ajustes][:5])

    # ══ 4. Apagarlos ══
    ir(A, "salidas")
    caso("con «Ocultar las ayudas» no sale en ninguna otra pantalla", tut(A).count() == 0)
    A.get_by_role("button", name="Cómo se hace").click(); A.wait_for_timeout(300)
    caso("pero el ? sí, y desde ahí se vuelven a prender", tut(A).count() == 1 and tut(A).get_by_role("button", name="Volver a enseñarlos").count() == 1)
    caso("sin errores de la página", not errs, errs[:3])
    b.close()

print(f"\n{sum(res)} de {len(res)}"); sys.exit(0 if all(res) else 1)

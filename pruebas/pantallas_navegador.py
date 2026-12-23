"""LAS PANTALLAS SE BAJAN HASTA QUE SE ABREN (etapa 3 de docs/PARTIR-APP.md), probado con la versión que se publica y
su trabajador de servicio de verdad. Que al abrir la app no se bajen las pantallas pesadas; que a cada perfil se le
bajen solas SÓLO las suyas; que una pantalla abra aunque todavía no se haya bajado; que ya bajadas abran sin señal; y
que abrir una por primera vez SIN señal lo diga (no truene ni quede en blanco) y abra al volver la señal.
Uso:  npm run build && npx vite preview --port 4173 &   →   python3 pruebas/pantallas_navegador.py"""
import hashlib, json, os, sys
from playwright.sync_api import sync_playwright
URL = "http://localhost:" + os.environ.get("PUERTO", "4173") + "/"
res = []
def caso(n, ok, det=""): res.append(bool(ok)); print(("PASA  " if ok else "FALLA ") + n + (" — " + str(det)[:400] if det and not ok else ""))
h = lambda pin: hashlib.sha256(("agroselectos|" + pin).encode()).hexdigest()
SEMILLA = {"config_seguridad": [{"id": "seg", "pin_admin": h("7391")}],
           "trabajadores": [{"id": "t-uno", "nombre": "PERSONA INVENTADA", "categoria": "jornalero", "sueldo_dia": 350, "pin": "4101"}],
           "ranchos": [{"id": "r1", "nombre": "RANCHO INVENTADO"}], "parcelas": [{"id": "p1", "ranchoId": "r1", "nombre": "PARCELA UNO", "hectareas": 2}]}
PESADAS = ("CorridaAjo-", "NominaSemanal-", "EstadoDeCuenta-", "AdminReportes-", "AdminContabilidad-", "ImportarDocumentos-")
guardadas = "async () => { const o = []; for (const k of await caches.keys()) for (const r of await (await caches.open(k)).keys()) o.push(new URL(r.url).pathname); return o; }"
with sync_playwright() as p:
    b = p.chromium.launch()
    def abre():
        ctx = b.new_context(**{k: v for k, v in p.devices["Pixel 7"].items() if k != "default_browser_type"})
        ctx.route("**/*", lambda r: r.continue_() if "localhost" in r.request.url else r.abort())
        pg = ctx.new_page(); pg.ctx = ctx; pg.errs = []; pg.pedidas = []
        pg.on("pageerror", lambda e: pg.errs.append(str(e))); pg.on("request", lambda r: pg.pedidas.append(r.url.split("/")[-1]) if "/assets/" in r.url else None)
        pg.goto(URL); pg.wait_for_selector("#root > *", state="attached"); pg.wait_for_timeout(2500)
        pg.evaluate("s => localStorage.setItem('agro_v8:local', s)", json.dumps(SEMILLA)); pg.reload(); pg.wait_for_selector("#root > *", state="attached"); pg.wait_for_timeout(2000)
        return pg
    def entra(pg, clave):
        pg.locator(".login-sheet input").first.fill(clave); pg.get_by_role("button", name="Entrar").click(); pg.wait_for_timeout(900)
        if pg.locator(".enf").count(): pg.locator(".enf").last.click(); pg.wait_for_timeout(300)
    barra = lambda pg, n: pg.locator(".bottom-nav").get_by_text(n, exact=True)
    # ── 1 · Al abrir no se baja ninguna pantalla pesada ──
    T = abre()
    caso("al abrir la app (en la entrada) no se bajó ninguna pantalla pesada", not [x for x in T.pedidas if x.startswith(PESADAS)], [x for x in T.pedidas if x.startswith(PESADAS)])
    caso("lo que se bajó para arrancar es el archivo principal y su hoja de estilos", any(x.startswith("index-") and x.endswith(".js") for x in T.pedidas), T.pedidas[:6])
    # ── 2 · Al trabajador sólo se le bajan las suyas ──
    entra(T, "4101"); T.wait_for_timeout(7000)
    caso("el trabajador entra y ve lo suyo", T.locator(".login-bg").count() == 0 and "PARCELA UNO" in T.locator("body").inner_text())
    caso("al trabajador no se le bajan las pantallas que su perfil no abre (pagos, banco, reportes, corrida)", not [x for x in T.pedidas if x.startswith(PESADAS)], [x for x in T.pedidas if x.startswith(PESADAS)])
    # ── 3 · El administrador abre una pantalla antes de que se baje sola ──
    A = abre(); entra(A, "7391")
    barra(A, "Finanzas").click(); A.wait_for_timeout(1500)
    caso("una pantalla abre aunque todavía no se hubiera bajado (se baja al abrirla)", "Flujo de efectivo" in A.locator("body").inner_text(), A.locator("body").inner_text()[:200])
    A.wait_for_timeout(14000)
    g = A.evaluate(guardadas)
    caso("a los pocos segundos al administrador se le bajaron solas las suyas y quedaron guardadas en el teléfono", all(any(("/assets/" + q) in x for x in g) for q in PESADAS), [q for q in PESADAS if not any(("/assets/" + q) in x for x in g)])
    # ── 4 · Ya bajadas, abren sin señal (también después de cerrar y volver a abrir) ──
    A.ctx.set_offline(True)
    barra(A, "Pagos").click(); A.wait_for_timeout(1200)
    caso("sin señal, una pantalla que no se había abierto nunca abre", "Pagos al personal" in A.locator("body").inner_text(), A.locator("body").inner_text()[:200])
    A.reload(timeout=20000); A.wait_for_timeout(2500)
    if A.locator(".login-bg").count(): entra(A, "7391")
    barra(A, "Finanzas").click(); A.wait_for_timeout(1500)
    tx = A.locator("body").inner_text()
    caso("y al volver a abrir la app sin señal también", "todavía no está guardada" not in tx and "Flujo de efectivo" in tx and len(tx) > 80, tx[:200])
    # ── 5 · Abrirla por primera vez SIN señal se dice, y abre al volver la señal ──
    N = abre(); entra(N, "7391"); N.ctx.set_offline(True)
    barra(N, "Pagos").click(); N.wait_for_timeout(2500)
    tx = N.locator("body").inner_text()
    caso("abrir por primera vez sin señal una pantalla que no se ha bajado lo dice (no truena ni queda en blanco)", "todavía no está guardada en este teléfono" in tx and N.get_by_role("button", name="Volver a intentar").count() == 1, tx[:300])
    caso("y la barra de abajo sigue ahí para irse a otra pantalla", N.locator(".bottom-nav").is_visible())
    N.ctx.set_offline(False); N.wait_for_timeout(300)
    N.get_by_role("button", name="Volver a intentar").click(); N.wait_for_timeout(2500)
    caso("al volver la señal, «Volver a intentar» la abre", "Pagos al personal" in N.locator("body").inner_text(), N.locator("body").inner_text()[:200])
    # ── 6 · Al cambiar de versión se quitan del teléfono las pantallas de la versión anterior ──
    N.evaluate("""async () => { const c = await caches.open((await caches.keys()).find(k => k.startsWith('agrogestion-v')));
        await c.put('/assets/index-VersionVieja.js', new Response('//', { headers: { 'content-type': 'text/javascript' } }));
        await c.put('/assets/NominaSemanal-Vieja.js', new Response('//', { headers: { 'content-type': 'text/javascript' } })); }""")
    N.reload(); N.wait_for_selector("#root > *", state="attached"); N.wait_for_timeout(3500)
    g = N.evaluate(guardadas)
    caso("lo de la versión anterior se quita y lo de ésta se queda", "/assets/NominaSemanal-Vieja.js" not in g and "/assets/index-VersionVieja.js" not in g and any(x.startswith("/assets/NominaSemanal-") for x in g) and any(x.startswith("/assets/index-") for x in g), [x for x in g if "Nomina" in x or "index-" in x])
    malos = [e for e in T.errs + A.errs + N.errs if "ERR_INTERNET_DISCONNECTED" not in e and "Failed to fetch" not in e]
    caso("ninguna pantalla tronó", not malos, malos[:2])
    b.close()
print(f"\n{sum(res)}/{len(res)} pasan"); sys.exit(0 if all(res) else 1)

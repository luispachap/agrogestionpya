"""LA PUERTA pos.agroselectos.com (Luis, 15 dic). Mismo sitio y mismos permisos: abierta por pos.*, quien puede abrir
el punto de venta empieza en él, la pestaña dice «Punto de venta» y al instalarla se llama así. Quien no lo puede abrir
(el encargado) sigue en su inicio. Por la dirección de siempre nada cambia. Datos inventados, nube de imitación.
Uso:  VITE_SUPABASE_URL=http://localhost:5199 VITE_SUPABASE_ANON_KEY=prueba npx vite --port 5174 &
      python3 pruebas/puerta_pos_navegador.py"""
import os, pathlib, sys
sys.path.insert(0, str(pathlib.Path(__file__).parent / "apoyo")); import nube_entera as N
from playwright.sync_api import sync_playwright

P = os.environ.get("PUERTO", "5174")
res = []
def caso(n, ok, det=""): res.append(bool(ok)); print(("PASA  " if ok else "FALLA ") + n + (" — " + str(det)[:400] if det and not ok else ""), flush=True)
ADM = N.cuenta(1, "admin@prueba.invalid", "ADMIN DE PRUEBA", "superadmin"); ENC = N.cuenta(2, "encargado@prueba.invalid", "ENCARGADO DE PRUEBA", "encargado")
BOD = N.cuenta(7, "bodega@prueba.invalid", "BODEGA DE PRUEBA", "bodega")
nube = N.Nube([ADM, ENC, BOD])

with sync_playwright() as p:
    b = p.chromium.launch(); errs = []
    def aparato(cuenta, host):
        ctx = b.new_context(viewport={"width": 390, "height": 820}, timezone_id="America/Mexico_City", service_workers="block")
        ctx.route("**/*", lambda r: r.continue_() if "localhost" in r.request.url else r.abort()); ctx.route(N.NUBE + "/**", nube)
        pg = ctx.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.goto(f"http://{host}:{P}/"); pg.wait_for_timeout(1500)
        pg.get_by_placeholder("Tu correo o tu PIN").fill(cuenta["correo"]); pg.get_by_placeholder("Contraseña", exact=True).fill("contrasena-larga-1"); pg.get_by_role("button", name="Entrar").click()
        for _ in range(30):
            pg.wait_for_timeout(300)
            if pg.locator(".login-bg").count() == 0: break
        pg.wait_for_timeout(2500); return pg
    es_pos = lambda pg: pg.locator(".top-bar h2", has_text="Punto de venta").count() > 0
    manifiesto = lambda pg: pg.evaluate("() => document.querySelector('link[rel=manifest]')?.getAttribute('href')")

    A = aparato(ADM, "pos.localhost")
    caso("la administración que entra por pos.* empieza en el punto de venta", es_pos(A))
    caso("la pestaña dice Punto de venta", A.title().startswith("Punto de venta"), A.title())
    caso("al instalarla desde pos.* se llama Punto de venta", manifiesto(A) == "/manifest-pos.json", manifiesto(A))
    A.evaluate("p => window.__agroIr(p)", "home"); A.wait_for_timeout(800)
    caso("puede salir del punto de venta a su inicio y no la regresa sola", not es_pos(A))
    A.reload(); A.wait_for_selector("#root > *", state="attached"); A.wait_for_timeout(3000)
    caso("al recargar con la sesión abierta empieza otra vez en el punto de venta", es_pos(A))

    E = aparato(ENC, "pos.localhost")
    caso("el encargado que entra por pos.* sigue en su inicio (no tiene el punto de venta)", not es_pos(E))

    B = aparato(BOD, "pos.localhost")
    caso("la bodega entra directo al punto de venta", es_pos(B))

    C = aparato(ADM, "localhost")
    caso("por la dirección de siempre la administración empieza en su inicio", not es_pos(C))
    caso("por la dirección de siempre se instala como AgroGestión", manifiesto(C) == "/manifest.json", manifiesto(C))

    caso("ninguna pantalla tronó", not errs, errs[:3])
    b.close()
print(f"\n{sum(res)}/{len(res)} pasan"); sys.exit(0 if all(res) else 1)

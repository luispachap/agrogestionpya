"""AUDITORÍA FUNCIONAL · LO QUE FALTA EXPLICAR, JUNTO (lista de ideas del 8 dic). Lo pendiente de caja, insumos, almacén,
tiempo e importes rehechos sale en una sola tarjeta del inicio del administrador, con cuánto es y a dónde ir. No cambia
ningún número. Con cuentas, 390 px, nube de imitación.
Uso:  VITE_SUPABASE_URL=http://localhost:5199 VITE_SUPABASE_ANON_KEY=prueba npx vite --port 5174 &
      python3 pruebas/auditoria_explicar_navegador.py"""
import json, pathlib, sys
sys.path.insert(0, str(pathlib.Path(__file__).parent / "apoyo")); import nube_entera as N
from playwright.sync_api import sync_playwright
URL = "http://localhost:5174/"; HOY = "2026-12-08"
res = []
def caso(n, ok, det=""): res.append(bool(ok)); print(("PASA  " if ok else "FALLA ") + n + (" — " + str(det)[:700] if det and not ok else ""), flush=True)
ADM = N.cuenta(1, "admin@prueba.invalid", "ADMIN DE PRUEBA", "superadmin"); ENC = N.cuenta(2, "encargado@prueba.invalid", "ENCARGADO DE PRUEBA", "encargado")
nube = N.Nube([ADM, ENC]); E = {"_espacio": "localhost"}; V = "2026-11-01T00:00:00Z"; t = nube.t
t["ranchos"] = {"r1": {"id": "r1", "nombre": "RANCHO INVENTADO", "datos": E, "actualizado": V}}
t["parcelas"] = {"p1": {"id": "p1", "nombre": "PARCELA UNO", "rancho_id": "r1", "cultivo": "Ajo", "datos": {"hectareas": 2, **E}, "actualizado": V}}
t["cajachica"] = {"cc1763500000000ab12cd3": {"id": "cc1763500000000ab12cd3", "fecha": "2026-12-05", "tipo": "salida", "monto": 300, "datos": {"concepto": "VARIOS INVENTADOS", **E}, "actualizado": V}}
t["egresos"] = {"eg1763500000000ab12cd4": {"id": "eg1763500000000ab12cd4", "fecha": "2026-12-06", "parcela_id": None, "datos": {"concepto": "INSUMO SIN DECIR", "monto": 1200, "categoria": "insumos", **E}, "actualizado": V}}
ir = lambda pg, p: (pg.evaluate("p => window.__agroIr(p)", "home"), pg.wait_for_timeout(250), pg.evaluate("p => window.__agroIr(p)", p), pg.wait_for_timeout(900))
tarjeta = lambda pg: pg.locator('[aria-label="Lo que falta explicar"]')

with sync_playwright() as p:
    b = p.chromium.launch(); errs = []
    def aparato(cuenta):
        ctx = b.new_context(viewport={"width": 390, "height": 820}, timezone_id="America/Mexico_City", service_workers="block")
        ctx.route("**/*", lambda r: r.continue_() if "localhost" in r.request.url else r.abort()); ctx.route(N.NUBE + "/**", nube)
        pg = ctx.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.clock.install(time=f"{HOY}T09:00:00-06:00"); pg.goto(URL); pg.wait_for_selector("#root > *", state="attached"); pg.wait_for_timeout(1500)
        pg.get_by_placeholder("Tu correo o tu PIN").fill(cuenta["correo"]); pg.get_by_placeholder("Contraseña", exact=True).fill("contrasena-larga-1"); pg.get_by_role("button", name="Entrar").click()
        for _ in range(30):
            pg.wait_for_timeout(300)
            if pg.locator(".login-bg").count() == 0: break
        pg.wait_for_timeout(3000); return pg

    A = aparato(ADM)
    tx = tarjeta(A).inner_text() if tarjeta(A).count() else ""
    caso("en el inicio del administrador sale lo que falta explicar, junto", tarjeta(A).count() == 1 and "Salidas de caja chica sin decir qué fueron" in tx and "Gastos de insumos sin decir" in tx, tx)
    caso("cada renglón dice cuánto es y dónde se resuelve", "$300" in tx and "$1,200" in tx and "Caja chica" in tx and "Finanzas → Resultados" in tx, tx)
    caso("y aclara que falta información, no necesariamente dinero", "no necesariamente dinero" in tx)
    antes = A.evaluate("() => JSON.stringify(window.__agroCuentas().resultado)")
    tarjeta(A).get_by_role("button", name="Salidas de caja chica").click(); A.wait_for_timeout(900)
    caso("tocar un renglón lleva a donde se resuelve", "Caja chica" in A.locator(".top-bar").first.inner_text(), A.locator(".top-bar").first.inner_text())
    caso("juntar lo pendiente no cambia ningún número", A.evaluate("() => JSON.stringify(window.__agroCuentas().resultado)") == antes)
    ir(A, "home"); tarjeta(A).get_by_role("button", name="Quitar «Lo que falta explicar» de mi inicio").click(); A.wait_for_timeout(400)
    caso("se puede quitar del inicio", tarjeta(A).count() == 0)
    B = aparato(ENC)
    caso("el encargado no la tiene (no ve la caja de todos ni Finanzas)", tarjeta(B).count() == 0)
    caso("sin errores de la página", not errs, errs[:3])
    b.close()

print(f"\n{sum(res)} de {len(res)}"); sys.exit(0 if all(res) else 1)

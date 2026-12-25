"""AUDITORÍA FUNCIONAL · EL ORIGEN DE UNA ESTIBA DESDE SU ETIQUETA (lista de ideas del 8 dic). La etiqueta lleva un QR con
su código; al leerlo (o escribir el código) sale la cadena hasta la parcela, el ciclo y lo que se le aplicó en ese ciclo.
Con cuentas, 390 px, nube de imitación. La cámara no se prueba aquí (no hay cámara en la prueba): se prueba el mismo
camino escribiendo el código, y la lectura del QR con su prueba de cálculo (trazabilidad.test).
Uso:  VITE_SUPABASE_URL=http://localhost:5199 VITE_SUPABASE_ANON_KEY=prueba npx vite --port 5174 &
      python3 pruebas/auditoria_qr_navegador.py"""
import pathlib, sys
sys.path.insert(0, str(pathlib.Path(__file__).parent / "apoyo")); import nube_entera as N
from playwright.sync_api import sync_playwright
URL = "http://localhost:5174/"; HOY = "2026-12-08"
res = []
def caso(n, ok, det=""): res.append(bool(ok)); print(("PASA  " if ok else "FALLA ") + n + (" — " + str(det)[:700] if det and not ok else ""), flush=True)
ADM = N.cuenta(1, "admin@prueba.invalid", "ADMIN DE PRUEBA", "superadmin")
nube = N.Nube([ADM]); E = {"_espacio": "localhost"}; V = "2026-11-01T00:00:00Z"; t = nube.t
t["ranchos"] = {"r1": {"id": "r1", "nombre": "RANCHO INVENTADO", "datos": E, "actualizado": V}}
t["parcelas"] = {p: {"id": p, "nombre": n, "rancho_id": "r1", "datos": {"hectareas": 2, "cultivo": "Ajo", **E}, "actualizado": V} for p, n in [("p1", "PARCELA UNO"), ("p2", "PARCELA DOS")]}
t["cultivos"] = {"c1": {"id": "c1", "nombre": "Ajo", "datos": E, "actualizado": V}}
t["siembras"] = {"s1": {"id": "s1", "parcela_id": "p1", "cultivo_id": "c1", "estado": "cosechada", "datos": {"cultivoNombre": "Ajo", "variedadNombre": "PERLA INVENTADA", "fechaSiembra": "2025-09-01", "fechaCosechaReal": "2026-04-10", "superficie": 2, **E}, "actualizado": V}}
t["aplicaciones"] = {"ap1763000000000ab1234": {"id": "ap1763000000000ab1234", "parcela_id": "p1", "fecha": "2025-11-02", "tipo": "Fungicida", "datos": {"parcelaId": "p1", "productos": [{"nombre": "FUNGICIDA INVENTADO"}], "ejecutores": [{"id": "t1", "nombre": "ANA INVENTADA"}], **E}, "actualizado": V},
                     "ap1763000000000ab9999": {"id": "ap1763000000000ab9999", "parcela_id": "p1", "fecha": "2025-05-02", "tipo": "Herbicida", "datos": {"parcelaId": "p1", "productos": [{"nombre": "DEL CICLO PASADO"}], **E}, "actualizado": V}}
def estiba(i, cod, fase, cajas, p=None, padres=()): return {"id": i, "datos": {"codigo": cod, "fase": fase, "cajas": cajas, "saldo": cajas, "cultivo": "Ajo", "parcelaId": p, "siembraId": "s1" if p else None, "padres": list(padres), "consumos": [], "estado": "activa", "fecha": "2026-04-20", **E}, "actualizado": V}
t["estibas"] = {"B1": estiba("B1", "AS-B-001", "barbecho", 80, "p1"), "L1": estiba("L1", "AS-L-001", "limpia", 60, None, ["B1"]), "C1": estiba("C1", "AS-C-012", "calibre", 40, None, ["L1"])}
ir = lambda pg, p: (pg.evaluate("p => window.__agroIr(p)", "home"), pg.wait_for_timeout(250), pg.evaluate("p => window.__agroIr(p)", p), pg.wait_for_timeout(900))

with sync_playwright() as p:
    b = p.chromium.launch(); errs = []
    ctx = b.new_context(viewport={"width": 390, "height": 820}, timezone_id="America/Mexico_City", service_workers="block")
    ctx.route("**/*", lambda r: r.continue_() if "localhost" in r.request.url else r.abort()); ctx.route(N.NUBE + "/**", nube)
    A = ctx.new_page(); A.on("pageerror", lambda e: errs.append(str(e)))
    A.clock.install(time=f"{HOY}T09:00:00-06:00"); A.goto(URL); A.wait_for_selector("#root > *", state="attached"); A.wait_for_timeout(1500)
    A.get_by_placeholder("Tu correo o tu PIN").fill(ADM["correo"]); A.get_by_placeholder("Contraseña", exact=True).fill("contrasena-larga-1"); A.get_by_role("button", name="Entrar").click()
    A.wait_for_timeout(4000)
    ir(A, "estibas")
    caso("Estibas ofrece escanear la etiqueta o escribir el código", A.get_by_role("button", name="Escanear etiqueta").count() == 1 and A.get_by_label("Código de la estiba").count() == 1)
    A.get_by_label("Código de la estiba").fill("AS-C-999"); A.get_by_role("button", name="Ver origen").click(); A.wait_for_timeout(300)
    caso("un código que no existe se dice, no abre otra cosa", "AS-C-999 no está" in A.locator("[role=alert]").first.inner_text())
    A.get_by_label("Código de la estiba").fill("as-c-012"); A.get_by_role("button", name="Ver origen").click(); A.wait_for_timeout(600)
    tx = A.locator('[aria-label="De dónde viene"]').inner_text() if A.locator('[aria-label="De dónde viene"]').count() else ""
    caso("con el código de una caja de calibre sale su origen hasta la parcela, con su ciclo y su variedad", "PARCELA UNO" in tx and "PERLA INVENTADA" in tx and "sembrado el 1 sep 2025" in tx and "cosechado el 10 abr 2026" in tx, tx)
    caso("y lo que se le aplicó en ESE ciclo, con quién lo aplicó (no lo del ciclo pasado)", "FUNGICIDA INVENTADO" in tx and "aplicó ANA INVENTADA" in tx and "DEL CICLO PASADO" not in tx, tx)
    caso("la cadena de estibas sigue ahí", all(c in A.locator("body").inner_text() for c in ("AS-C-012", "AS-L-001", "AS-B-001")))
    A.locator(".top-bar .btn-ghost").first.click(); A.wait_for_timeout(300)
    A.locator(".tab-pill", has_text="Calibre").first.click(); A.wait_for_timeout(300)
    A.get_by_role("button", name="etiqueta", exact=True).first.click(); A.wait_for_timeout(1500)
    caso("la etiqueta para imprimir lleva el QR", A.locator('[aria-label="QR de la estiba"] svg').count() == 1, [A.locator('[aria-label="QR de la estiba"]').count(), A.locator(".top-bar").first.inner_text(), A.locator('[aria-label="QR de la estiba"]').first.inner_html()[:200] if A.locator('[aria-label="QR de la estiba"]').count() else ""])
    caso("sin errores de la página", not errs, errs[:3])
    b.close()

print(f"\n{sum(res)} de {len(res)}"); sys.exit(0 if all(res) else 1)

"""AUDITORÍA FUNCIONAL · EL RIEGO CON SUS POZOS (Luis, 8 dic). El pozo con su ficha (sin aforo los litros no se saben),
anotar un riego con horas de bomba (el pozo sale de la parcela), lo calculado, los días sin riego y el recibo de CFE
cruzado contra las horas. Con cuentas, 390 px, nube de imitación, recarga.
Uso:  VITE_SUPABASE_URL=http://localhost:5199 VITE_SUPABASE_ANON_KEY=prueba npx vite --port 5174 &
      python3 pruebas/auditoria_riego_navegador.py"""
import pathlib, sys
sys.path.insert(0, str(pathlib.Path(__file__).parent / "apoyo")); import nube_entera as N
from playwright.sync_api import sync_playwright
URL = "http://localhost:5174/"; HOY = "2026-12-08"
res = []
def caso(n, ok, det=""): res.append(bool(ok)); print(("PASA  " if ok else "FALLA ") + n + (" — " + str(det)[:700] if det and not ok else ""), flush=True)
ADM = N.cuenta(1, "admin@prueba.invalid", "ADMIN DE PRUEBA", "superadmin"); ENC = N.cuenta(2, "encargado@prueba.invalid", "ENCARGADO DE PRUEBA", "encargado")
nube = N.Nube([ADM, ENC]); E = {"_espacio": "localhost"}; V = "2026-11-01T00:00:00Z"; t = nube.t
t["ranchos"] = {"r1": {"id": "r1", "nombre": "RANCHO INVENTADO", "datos": E, "actualizado": V}}
t["parcelas"] = {p: {"id": p, "nombre": n, "rancho_id": "r1", "cultivo": "Ajo", "datos": {"hectareas": h, **E}, "actualizado": V} for p, n, h in (("p1", "PARCELA UNO", 9), ("p2", "PARCELA DOS", 4))}
ir = lambda pg, p: (pg.evaluate("p => window.__agroIr(p)", "home"), pg.wait_for_timeout(250), pg.evaluate("p => window.__agroIr(p)", p), pg.wait_for_timeout(900))
tab = lambda pg, n: (pg.locator(".tab-pill", has_text=n).first.click(), pg.wait_for_timeout(400))
ev = lambda tipo: [(r.get("datos") or {}).get("datos") or {} for r in t.get("eventos", {}).values() if r.get("tipo") == tipo and r.get("estado") == "vigente"]
def cierra_tutorial(pg):
    if pg.locator(".card.tutorial").count(): pg.locator(".card.tutorial").get_by_role("button", name="Ocultar las ayudas").click(); pg.wait_for_timeout(300)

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

    A = aparato(ADM); ir(A, "riego"); cierra_tutorial(A)
    caso("sin pozos, Regar dice que primero va el pozo", "Todavía no hay pozos" in A.locator("body").inner_text())
    tab(A, "Pozos"); A.get_by_role("button", name="+ Pozo").click(); A.wait_for_timeout(300)
    A.get_by_label("Nombre del pozo").fill("POZO INVENTADO"); A.locator("label", has_text="PARCELA UNO").locator("input").check()
    A.get_by_label("Litros por segundo").fill("25"); A.get_by_role("button", name="Guardar pozo").click(); A.wait_for_timeout(300)
    caso("con el gasto pero sin decir de dónde salió, no se guarda", "de dónde salió el gasto" in A.locator("[role=alert]").inner_text() and not ev("pozo_ficha"))
    A.get_by_label("De dónde salió el gasto").select_option("aforo"); A.get_by_label("Potencia de la bomba en kW").fill("55"); A.get_by_label("Precio del kWh").fill("1.2")
    A.get_by_role("button", name="Guardar pozo").click(); A.wait_for_timeout(800)
    caso("el pozo queda con su ficha", len(ev("pozo_ficha")) == 1 and "25 L/s (aforo)" in A.locator('[aria-label="Pozo POZO INVENTADO"]').inner_text())
    A.get_by_role("button", name="+ Pozo").click(); A.get_by_label("Nombre del pozo").fill("POZO SIN AFORO"); A.locator("label", has_text="PARCELA DOS").locator("input").check(); A.get_by_label("Potencia de la bomba en kW").fill("30")
    A.get_by_role("button", name="Guardar pozo").click(); A.wait_for_timeout(800)
    caso("un pozo sin aforo se guarda y dice que su gasto no se sabe", "falta un aforo" in A.locator('[aria-label="Pozo POZO SIN AFORO"]').inner_text())

    tab(A, "Regar"); A.get_by_label("Parcela que se regó").select_option("p1"); A.wait_for_timeout(200)
    caso("al escoger la parcela, el pozo sale solo", A.get_by_label("Con qué pozo").locator("option:checked").inner_text() == "POZO INVENTADO")
    A.get_by_role("button", name="5 h").count() == 0 and A.get_by_label("Horas de bomba").fill("5"); A.wait_for_timeout(200)
    caso("antes de guardar dice los litros y los kWh", "450,000 litros" in A.locator("body").inner_text() and "275 kWh" in A.locator("body").inner_text())
    A.get_by_role("button", name="Anotar riego").click(); A.wait_for_timeout(700)
    st = A.locator("[role=status]").inner_text()
    caso("anotado: la lámina y la luz salen calculadas (5 mm sobre 9 ha, $330)", "5 mm" in st and "$330" in st, st)
    caso("se guardan sólo las horas, la parcela y el pozo: lo calculado no", ev("riego") and set(ev("riego")[0]) >= {"parcelaId", "pozoId", "horas"} and "litros" not in ev("riego")[0], ev("riego"))
    A.get_by_label("Parcela que se regó").select_option("p2"); A.get_by_role("button", name="4 h").click(); A.get_by_role("button", name="Anotar riego").click(); A.wait_for_timeout(700)
    caso("con el pozo sin aforo no inventa litros", "mm" not in A.locator("[role=status]").inner_text())
    tab(A, "Por parcela"); tx = A.locator('[aria-label="Riego por parcela"]').inner_text()
    caso("por parcela, cuándo fue el último riego; lo que falta se dice", "hoy" in tx and "falta cuánta agua da el pozo (un aforo)" in tx, tx)

    tab(A, "Recibo de CFE"); A.get_by_label("Pozo del recibo").select_option(label="POZO INVENTADO")
    A.get_by_label("Periodo desde").fill("2026-12-01"); A.get_by_label("Periodo hasta").fill("2026-12-31"); A.get_by_label("kWh del recibo").fill("825"); A.get_by_role("button", name="Guardar recibo").click(); A.wait_for_timeout(700)
    tx = A.locator('[aria-label="Cruce con CFE"]').inner_text()
    caso("el recibo se cruza con las horas: faltan unas 10 horas de bomba, sin acusar a nadie", "faltan unas 10 horas" in tx and "rob" not in tx.lower(), tx)

    B = aparato(ENC); ir(B, "riego"); cierra_tutorial(B)
    caso("el encargado anota riegos pero no cambia fichas ni captura recibos", B.locator(".tab-pill", has_text="Regar").count() == 1 and (tab(B, "Pozos") or True) and B.get_by_role("button", name="+ Pozo").count() == 0)
    A.reload(); A.wait_for_selector("#root > *", state="attached"); A.wait_for_timeout(3500); ir(A, "riego"); tab(A, "Por parcela")
    caso("al recargar, igual", "hoy" in A.locator('[aria-label="Riego por parcela"]').inner_text())
    caso("ningún identificador ocupado", not nube.ocupados, nube.ocupados[:2])
    caso("sin errores de la página", not errs, errs[:3])
    b.close()

print(f"\n{sum(res)} de {len(res)}"); sys.exit(0 if all(res) else 1)

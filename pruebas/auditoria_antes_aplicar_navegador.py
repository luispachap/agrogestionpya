"""AUDITORÍA FUNCIONAL · REVISAR ANTES DE APLICAR (lista de ideas del 8 dic). Al capturar una aplicación la pantalla dice el
clima de hoy para ESE tipo de aplicación, si el mismo ingrediente activo ya se aplicó en esa parcela hace pocos días y si
la dosis pasa de la recomendada. No bloquea. Agrónomo con cuenta, 390 px, nube y pronóstico de imitación.
Uso:  VITE_SUPABASE_URL=http://localhost:5199 VITE_SUPABASE_ANON_KEY=prueba npx vite --port 5174 &
      python3 pruebas/auditoria_antes_aplicar_navegador.py"""
import sys as _sys, pathlib as _pl; _sys.path.insert(0, str(_pl.Path(__file__).parent / "apoyo")); import dialogos as _preguntas
import json, pathlib, sys
sys.path.insert(0, str(pathlib.Path(__file__).parent / "apoyo")); import nube_entera as N
from playwright.sync_api import sync_playwright
URL = "http://localhost:" + __import__("os").environ.get("PUERTO", "5174") + "/"; HOY = "2026-12-08"
res = []
def caso(n, ok, det=""): res.append(bool(ok)); print(("PASA  " if ok else "FALLA ") + n + (" — " + str(det)[:700] if det and not ok else ""), flush=True)
AGR = N.cuenta(5, "agronomo@prueba.invalid", "AGRONOMO DE PRUEBA", "agronomo")
nube = N.Nube([AGR]); E = {"_espacio": "localhost"}; V = "2026-11-01T00:00:00Z"; t = nube.t
t["ranchos"] = {"r1": {"id": "r1", "nombre": "RANCHO INVENTADO", "datos": {"lat": 23.0, "lng": -102.9, **E}, "actualizado": V}}
t["parcelas"] = {p: {"id": p, "nombre": n, "rancho_id": "r1", "cultivo": "Ajo", "datos": {"hectareas": 2, "emoji": "🌾", **E}, "actualizado": V} for p, n in (("p1", "PARCELA UNO"), ("p2", "PARCELA DOS"))}
t["inventario"] = {"i-manco": {"id": "i-manco", "nombre": "FUNGICIDA INVENTADO", "cat": "agroquimico", "unidad": "kg", "existencia": 30, "costo_unit": 200, "minimo": 0,
                               "datos": {"ingredienteActivo": "Mancozeb 80%", "dosisRec": "2", "unidadDosis": "kg/ha", **E}, "actualizado": V}}
t["aplicaciones"] = {"ap1763000000000ab1234": {"id": "ap1763000000000ab1234", "parcela_id": "p1", "fecha": "2026-12-03", "tipo": "Fungicida",
                     "datos": {"parcelaId": "p1", "productos": [{"nombre": "OTRA MARCA INVENTADA", "ingredienteActivo": "MANCOZEB 75", "dosis": 2, "unidad": "kg/ha", "total": 4}], "superficie": 2, **E}, "actualizado": V}}
VIENTO = {"kmh": 26}
def meteo(route):
    horas = [f"2026-12-{8 + d:02d}T{h:02d}:00" for d in range(3) for h in range(24)]
    route.fulfill(status=200, content_type="application/json", headers={"Access-Control-Allow-Origin": "*"}, body=json.dumps({
        "latitude": 23.0, "longitude": -102.9, "timezone": "America/Mexico_City", "utc_offset_seconds": -21600,
        "hourly": {"time": horas, "temperature_2m": [18] * len(horas), "relative_humidity_2m": [50] * len(horas), "precipitation": [0] * len(horas),
                   "precipitation_probability": [5] * len(horas), "weather_code": [0] * len(horas), "wind_speed_10m": [VIENTO["kmh"]] * len(horas), "wind_gusts_10m": [VIENTO["kmh"] + 4] * len(horas)}}))
ir = lambda pg, p: (pg.evaluate("p => window.__agroIr(p)", "home"), pg.wait_for_timeout(250), pg.evaluate("p => window.__agroIr(p)", p), pg.wait_for_timeout(900))
campo = lambda pg, etiqueta: pg.locator(".form-group", has=pg.locator("label", has_text=etiqueta)).locator("input, select, textarea").first
panel = lambda pg: pg.locator('[aria-label="Antes de aplicar"]')

with sync_playwright() as p:
    b = p.chromium.launch(); errs = []
    ctx = b.new_context(viewport={"width": 390, "height": 820}, timezone_id="America/Mexico_City", service_workers="block")
    ctx.route("**/*", lambda r: r.continue_() if "localhost" in r.request.url else r.abort()); ctx.route(N.NUBE + "/**", nube); ctx.route("https://api.open-meteo.com/**", meteo)
    G = ctx.new_page(); G.on("pageerror", lambda e: errs.append(str(e))); G.on("dialog", lambda d: d.accept()); _preguntas.conectar(G, lambda d: d.accept())
    G.clock.install(time=f"{HOY}T07:30:00-06:00"); G.goto(URL); G.wait_for_selector("#root > *", state="attached"); G.wait_for_timeout(1500)
    G.get_by_placeholder("Tu correo o tu PIN").fill(AGR["correo"]); G.get_by_placeholder("Contraseña", exact=True).fill("contrasena-larga-1"); G.get_by_role("button", name="Entrar").click()
    for _ in range(30):
        G.wait_for_timeout(300)
        if G.locator(".login-bg").count() == 0: break
    G.wait_for_timeout(3000)

    ir(G, "aplicaciones"); G.get_by_role("button", name="+ Nueva").click(); G.wait_for_timeout(1200)
    G.locator("select.inp").first.select_option("p1"); campo(G, "Tipo").select_option("Fungicida")
    campo(G, "Vincular a insumo del inventario").select_option("i-manco"); G.wait_for_timeout(200)
    caso("al escoger el producto se llena la dosis recomendada de su ficha", campo(G, "Dosis").input_value() == "2")
    campo(G, "Dosis").fill("4"); G.get_by_role("button", name="+ Agregar a la lista").click(); G.wait_for_timeout(500)
    tx = panel(G).inner_text() if panel(G).count() else ""
    caso("sale «Antes de aplicar» con el clima de hoy: con 26 km/h no conviene fumigar, y dice por qué", panel(G).count() == 1 and "No conviene" in tx and "km/h" in tx, tx[:400])
    caso("avisa que el mismo ingrediente (mancozeb) se aplicó en esta parcela hace 5 días, aunque fue otra marca", "mancozeb ya se aplicó en esta parcela hace 5 día" in tx and "OTRA MARCA INVENTADA" in tx, tx)
    caso("y que la dosis va al doble de la recomendada", "2 veces la recomendada" in tx and "4 kg/ha" in tx, tx)
    caso("y deja claro que sólo avisa", "se guarda igual" in tx)

    campo(G, "Tipo").select_option("Fertirriego"); G.wait_for_timeout(300)
    tx = panel(G).inner_text()
    caso("como fertirriego, el viento no cuenta: el clima ya no dice que no", "No conviene" not in tx and "Sí se puede fertirrigar" in tx, tx[:300])
    G.locator("select.inp").first.select_option("p2"); G.wait_for_timeout(300)
    tx = panel(G).inner_text()
    caso("en otra parcela no hay repetición de ingrediente que avisar", "Mismo ingrediente" not in tx, tx[:300])

    G.locator("select.inp").first.select_option("p1"); campo(G, "Tipo").select_option("Fungicida"); G.wait_for_timeout(300)
    # La mezcla por tanque: sólo hace la cuenta.
    mz = G.locator('[aria-label="Mezcla por tanque"]'); mz.locator("summary").click(); G.wait_for_timeout(200)
    caso("sin decir el tanque ni el agua por hectárea, la mezcla no supone nada", G.locator('[aria-label="Cuenta de la mezcla"]').count() == 0)
    ha_p1 = float(G.evaluate("() => (window.__agroDatos.parcelas.find(p => p.id === 'p1') || {}).hectareas || 0"))
    G.get_by_label("Litros del tanque").fill("2000"); G.get_by_label("Litros de agua por hectárea").fill("400"); G.wait_for_timeout(300)
    cm = G.locator('[aria-label="Cuenta de la mezcla"]').inner_text() if G.locator('[aria-label="Cuenta de la mezcla"]').count() else ""
    import math
    caso("con tanque de 2,000 L y 400 L por hectárea dice cuántos tanques son (cada uno cubre 5 ha) y cuánto del producto va en cada tanque (dosis 4 × 5 = 20)", f"{math.ceil(ha_p1 * 400 / 2000)} tanque" in cm and "cubre 5 ha" in cm and ("20 " in cm or ha_p1 < 5), [ha_p1, cm])
    G.get_by_role("button", name="Guardar aplicación").click(); G.wait_for_timeout(400)
    G.get_by_role("button", name="Guardar sin aplicadores").click(); G.wait_for_timeout(1500)
    aps = [a for a in G.evaluate("() => window.__agroDatos").get("aplicaciones", []) if a.get("fecha") == HOY]
    caso("con todos los avisos, la aplicación se guarda igual: no bloquea", len(aps) == 1 and aps[0]["productos"][0]["dosis"] == 4, aps[:1])
    caso("la cuenta de la mezcla no cambió la dosis ni el total, y el tanque queda anotado para proponerlo la próxima vez", aps[0]["productos"][0]["total"] == 4 * ha_p1 and str(aps[0].get("tanqueL")) == "2000" and str(aps[0].get("aguaLHa")) == "400", aps[:1])
    cl = (aps[0].get("clima") or {}) if aps else {}
    caso("y se le queda pegado el clima que decía el pronóstico para ese día (temperatura, viento, lluvia), dicho como pronóstico", cl.get("de") == "pronostico" and cl.get("viento") is not None and cl.get("tMax") is not None, cl)
    lista = G.locator('[aria-label="Clima de ese día"]')
    caso("en la lista de aplicaciones se ve el clima de ese día", lista.count() >= 1 and "Ese día:" in lista.first.inner_text() and "km/h" in lista.first.inner_text() and "(pronóstico)" in lista.first.inner_text(), lista.count() and lista.first.inner_text())
    caso("sin errores de la página", not errs, errs[:3])
    b.close()

print(f"\n{sum(res)} de {len(res)}"); sys.exit(0 if all(res) else 1)

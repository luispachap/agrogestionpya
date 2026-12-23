"""AUDITORÍA FUNCIONAL · LO PROPUESTO PARA MAÑANA (Luis, 8 dic). Fito escribe una vez el riego y el plan del cultivo; El día
→ Reparto propone para mañana el riego que ya toca (si no viene lluvia), la etapa que empieza y lo del plan que no se ha
hecho, cada uno con su porqué. No crea tareas ni manda a nadie. Con cuentas, 390 px, nube y pronóstico de imitación.
Uso:  VITE_SUPABASE_URL=http://localhost:5199 VITE_SUPABASE_ANON_KEY=prueba npx vite --port 5174 &
      python3 pruebas/auditoria_propuestas_navegador.py"""
import json, pathlib, sys
sys.path.insert(0, str(pathlib.Path(__file__).parent / "apoyo")); import nube_entera as N
from playwright.sync_api import sync_playwright
URL = "http://localhost:5174/"; HOY = "2026-12-08"
res = []
def caso(n, ok, det=""): res.append(bool(ok)); print(("PASA  " if ok else "FALLA ") + n + (" — " + str(det)[:700] if det and not ok else ""), flush=True)
ADM = N.cuenta(1, "admin@prueba.invalid", "ADMIN DE PRUEBA", "superadmin")
nube = N.Nube([ADM]); E = {"_espacio": "localhost"}; V = "2026-11-01T00:00:00Z"; t = nube.t
t["ranchos"] = {"r1": {"id": "r1", "nombre": "RANCHO INVENTADO", "datos": {"lat": 23.0, "lng": -102.9, **E}, "actualizado": V}}
t["parcelas"] = {"p1": {"id": "p1", "nombre": "PARCELA UNO", "rancho_id": "r1", "cultivo": "Ajo", "datos": {"hectareas": 9, **E}, "actualizado": V}}
t["cultivos"] = {"cul_ajo": {"id": "cul_ajo", "nombre": "Ajo", "datos": {"emoji": "🌱", "duracionDias": 240, "unidadCosecha": "kg", "fenologia": [{"etapa": "Desarrollo", "diaInicio": 42, "diaFin": 90}], "variedades": [], **E}, "actualizado": V}}
t["siembras"] = {"s1": {"id": "s1", "parcela_id": "p1", "cultivo_id": "cul_ajo", "estado": "activa", "datos": {"cultivoNombre": "Ajo", "fechaSiembra": "2026-10-30", "superficie": 9, **E}, "actualizado": V}}
POZO = "ev-pozoficha-aaaa-bbbbbbb"
def evento(i, tipo, fecha, datos): return {"id": i, "tipo": tipo, "estado": "vigente", "cuando": f"{fecha}T15:00:00Z", "fecha": fecha, "datos": {"id": i, "tipo": tipo, "estado": "vigente", "cuando": f"{fecha}T15:00:00.000Z", "fecha": fecha, "capturado": f"{fecha}T15:00:00.000Z", "quien": {"id": ADM["id"], "nombre": "ADMIN DE PRUEBA", "rol": "admin"}, "origen": None, "relacion": None, "datos": datos, **E}, "actualizado": V}
t["eventos"] = {POZO: evento(POZO, "pozo_ficha", "2026-11-01", {"nombre": "POZO INVENTADO", "parcelaIds": ["p1"], "lps": 25, "lpsDe": "aforo", "kw": 55, "tarifaKwh": None, "nota": "", "pozoId": POZO}),
                "ev-riego-cccc-ddddddd": evento("ev-riego-cccc-ddddddd", "riego", "2026-11-29", {"parcelaId": "p1", "pozoId": POZO, "horas": 6, "nota": ""})}
def meteo(route):
    hs = [f"2026-12-{8 + d:02d}T{h:02d}:00" for d in range(6) for h in range(24)]
    route.fulfill(status=200, content_type="application/json", headers={"Access-Control-Allow-Origin": "*"}, body=json.dumps({"latitude": 23, "longitude": -102.9, "timezone": "America/Mexico_City", "utc_offset_seconds": -21600,
        "hourly": {"time": hs, "temperature_2m": [15] * len(hs), "relative_humidity_2m": [50] * len(hs), "precipitation": [0] * len(hs), "precipitation_probability": [5] * len(hs), "weather_code": [0] * len(hs), "wind_speed_10m": [8] * len(hs), "wind_gusts_10m": [12] * len(hs)}}))
ir = lambda pg, p: (pg.evaluate("p => window.__agroIr(p)", "home"), pg.wait_for_timeout(250), pg.evaluate("p => window.__agroIr(p)", p), pg.wait_for_timeout(1200))
def cierra_tutorial(pg):
    if pg.locator(".card.tutorial").count(): pg.locator(".card.tutorial").get_by_role("button", name="Ocultar las ayudas").click(); pg.wait_for_timeout(300)

with sync_playwright() as p:
    b = p.chromium.launch(); errs = []
    ctx = b.new_context(viewport={"width": 390, "height": 820}, timezone_id="America/Mexico_City", service_workers="block")
    ctx.route("**/*", lambda r: r.continue_() if "localhost" in r.request.url else r.abort()); ctx.route(N.NUBE + "/**", nube); ctx.route("https://api.open-meteo.com/**", meteo)
    A = ctx.new_page(); A.on("pageerror", lambda e: errs.append(str(e)))
    A.clock.install(time=f"{HOY}T17:00:00-06:00"); A.goto(URL); A.wait_for_selector("#root > *", state="attached"); A.wait_for_timeout(1500)
    A.get_by_placeholder("Tu correo o tu PIN").fill(ADM["correo"]); A.get_by_placeholder("Contraseña", exact=True).fill("contrasena-larga-1"); A.get_by_role("button", name="Entrar").click(); A.wait_for_timeout(4000)
    ir(A, "eldia"); A.get_by_role("button", name="Reparto").first.click(); A.wait_for_timeout(800)
    if A.locator('[aria-label="Propuesto para mañana"] summary').count(): A.locator('[aria-label="Propuesto para mañana"] summary').click(); A.wait_for_timeout(200)
    tx = A.locator('[aria-label="Propuesto para mañana"]').inner_text() if A.locator('[aria-label="Propuesto para mañana"]').count() else ""
    caso("sin el plan de Fito, dice qué falta para proponer (no se inventa la frecuencia de riego)", "cada cuántos días se riega Ajo" in tx and "Riego ·" not in tx, tx)
    caso("la etapa que viene sale aunque falte lo demás", "Entra a Desarrollo" in tx and "En 2 día(s) cumple 42 días" in tx, tx)

    ir(A, "variedades"); cierra_tutorial(A); A.locator(".card", has_text="Ajo").first.click(); A.wait_for_timeout(400)
    A.get_by_role("button", name="Cambiar riego y plan").click()
    A.get_by_label("Riego y plan de Ajo").fill("riego cada 8\nesto no se entiende"); A.get_by_role("button", name="Guardar", exact=True).click(); A.wait_for_timeout(300)
    caso("un renglón que no se entiende se dice, y no guarda", "No entendí «esto no se entiende»" in A.locator("[role=alert]").inner_text())
    A.get_by_label("Riego y plan de Ajo").fill("riego cada 8\n40 Fertilización · segunda"); A.get_by_role("button", name="Guardar", exact=True).click(); A.wait_for_timeout(800)
    caso("el plan del cultivo queda guardado como lo escribió Fito", "Riego cada 8 días" in A.locator('[aria-label="Riego y plan del cultivo"]').inner_text() and "A los 40 días: Fertilización (segunda)" in A.locator('[aria-label="Riego y plan del cultivo"]').inner_text())

    ir(A, "eldia"); A.get_by_role("button", name="Reparto").first.click(); A.wait_for_timeout(1500)
    tx = A.locator('[aria-label="Propuesto para mañana"]').inner_text()
    caso("ya con el plan: propone el riego con su porqué (10 días sin riego, se riega cada 8, no viene lluvia)", "Riego" in tx and "Lleva 10 días sin riego y Ajo se riega cada 8" in tx, tx)
    caso("y lo del plan que no se ha registrado", "Fertilización" in tx and "a los 40 días, Fertilización (segunda)" in tx, tx)
    caso("y dice que son propuestas: decide quien reparte", "lo decide quien reparte" in tx)
    n_ind = len(A.evaluate("() => window.__agroDatos.indicaciones || []"))
    caso("proponer no crea tareas ni manda a nadie", n_ind == 0)
    caso("sin errores de la página", not errs, errs[:3])
    b.close()

print(f"\n{sum(res)} de {len(res)}"); sys.exit(0 if all(res) else 1)

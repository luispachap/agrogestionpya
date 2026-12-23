"""AUDITORÍA FUNCIONAL · EL CLIMA EN EL INICIO (Luis, 7 dic: «que revise el clima y lo muestre… la probabilidad de lluvia…
para que no anden buscando en otro lado»). Con cuentas, 390 px, nube de imitación y un pronóstico de imitación (nunca se
llama al servicio real). Sin ubicación no se pide a ciegas; con ella salen cuatro días y la helada como aviso; sin señal
se enseña el guardado con su edad; Dirección lo ve sin poder cambiar nada; se puede quitar del inicio y volver a poner.
Uso:  VITE_SUPABASE_URL=http://localhost:5199 VITE_SUPABASE_ANON_KEY=prueba npx vite --port 5174 &
      python3 pruebas/auditoria_clima_navegador.py"""
import json, pathlib, sys, urllib.parse
import os
sys.path.insert(0, str(pathlib.Path(__file__).parent / "apoyo")); import nube_entera as N
from playwright.sync_api import sync_playwright
URL = "http://localhost:" + os.environ.get("PUERTO", "5174") + "/"; HOY = "2026-12-08"
res = []
def caso(n, ok, det=""): res.append(bool(ok)); print(("PASA  " if ok else "FALLA ") + n + (" — " + str(det)[:700] if det and not ok else ""), flush=True)
ADM = N.cuenta(1, "admin@prueba.invalid", "ADMIN DE PRUEBA", "superadmin"); DIR = N.cuenta(3, "direccion@prueba.invalid", "DIRECCION DE PRUEBA", "dueno")
nube = N.Nube([ADM, DIR]); E = {"_espacio": "localhost"}; V = "2026-11-01T00:00:00Z"
nube.t["ranchos"] = {"r1": {"id": "r1", "nombre": "RANCHO INVENTADO", "datos": E, "actualizado": V}}

def pronostico():
    horas = []
    for d in range(5):
        dia = f"2026-12-{8 + d:02d}"
        for h in range(24):
            frio = d == 1 and h == 6
            horas.append({"t": f"{dia}T{h:02d}:00", "temp": -3 if frio else 16, "prob": 70 if d == 2 and h == 15 else 5, "mm": 3 if d == 2 and h == 15 else 0, "viento": 9})
    return {"latitude": 23.0, "longitude": -102.9, "timezone": "America/Mexico_City", "utc_offset_seconds": -21600,
            "hourly": {"time": [x["t"] for x in horas], "temperature_2m": [x["temp"] for x in horas], "relative_humidity_2m": [50] * len(horas),
                       "precipitation": [x["mm"] for x in horas], "precipitation_probability": [x["prob"] for x in horas], "weather_code": [0] * len(horas),
                       "wind_speed_10m": [x["viento"] for x in horas], "wind_gusts_10m": [x["viento"] + 5 for x in horas]}}
servicio = {"pedidos": [], "falla": False}
def meteo(route):
    servicio["pedidos"].append(route.request.url)
    if servicio["falla"]: return route.fulfill(status=503, body="no")
    route.fulfill(status=200, content_type="application/json", headers={"Access-Control-Allow-Origin": "*"}, body=json.dumps(pronostico()))

ir = lambda pg, p: (pg.evaluate("p => window.__agroIr(p)", "home"), pg.wait_for_timeout(250), pg.evaluate("p => window.__agroIr(p)", p), pg.wait_for_timeout(800))
clima = lambda pg: pg.locator('[aria-label="El clima"]')

with sync_playwright() as p:
    b = p.chromium.launch(); errs = []
    def aparato(cuenta, ctx=None):
        ctx = ctx or b.new_context(viewport={"width": 390, "height": 820}, timezone_id="America/Mexico_City", service_workers="block", geolocation={"latitude": 23.0, "longitude": -102.9}, permissions=["geolocation"])
        ctx.route("**/*", lambda r: r.continue_() if "localhost" in r.request.url else r.abort()); ctx.route(N.NUBE + "/**", nube); ctx.route("https://api.open-meteo.com/**", meteo)
        pg = ctx.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.clock.install(time=f"{HOY}T07:00:00-06:00"); pg.goto(URL); pg.wait_for_selector("#root > *", state="attached"); pg.wait_for_timeout(1500)
        pg.get_by_placeholder("Tu correo o tu PIN").fill(cuenta["correo"]); pg.get_by_placeholder("Contraseña", exact=True).fill("contrasena-larga-1"); pg.get_by_role("button", name="Entrar").click()
        for _ in range(30):
            pg.wait_for_timeout(300)
            if pg.locator(".login-bg").count() == 0: break
        pg.wait_for_timeout(3000); return pg

    A = aparato(ADM)
    t = clima(A).inner_text() if clima(A).count() else ""
    caso("sin ubicación del rancho, la tarjeta dice qué falta en un renglón y no pide el clima a ciegas", clima(A).count() == 1 and "falta ubicar el rancho" in t and not servicio["pedidos"], [t[:200], servicio["pedidos"][:1]])
    A.get_by_role("button", name="Estoy en el rancho: tomar la ubicación").click(); A.wait_for_timeout(2500)
    r1 = nube.t["ranchos"]["r1"]["datos"]
    caso("con la ubicación del teléfono, el rancho queda ubicado (y dice de dónde salió)", abs((r1.get("lat") or 0) - 23.0) < 1e-6 and r1.get("coordenadasDe") == "teléfono", r1)
    q = urllib.parse.parse_qs(urllib.parse.urlparse(servicio["pedidos"][-1]).query) if servicio["pedidos"] else {}
    caso("y el pronóstico se pide de ese lugar, en hora de aquí", float(q.get("latitude", ["0"])[0]) == 23.0 and float(q.get("longitude", ["0"])[0]) == -102.9 and q.get("timezone") == ["America/Mexico_City"], q)
    t = clima(A).inner_text()
    caso("hoy va en grande y los tres días que siguen en sus cuadros, sin tocar nada", clima(A).locator(".clima-hoy").count() == 1 and clima(A).locator(".clima-dia").count() == 3, t[:300])
    caso("con máxima, mínima, lluvia y viento", "Hoy" in t and "lluvia" in t.lower() and "viento" in t.lower() and "16°" in t, t[:400])
    caso("cada día trae su dibujo del cielo", clima(A).locator(".cielo svg").count() == 4)
    caso("la tarjeta no se sale de lo ancho del teléfono", A.evaluate("document.documentElement.scrollWidth <= window.innerWidth"))
    if os.environ.get("FOTO"): clima(A).scroll_into_view_if_needed(); A.screenshot(path=os.environ["FOTO"])
    caso("la helada de mañana sale como aviso, en rojo y antes que todo", "HELADA" in t and t.index("HELADA") < t.index("Hoy") and "helada" in t.lower(), t[:300])
    caso("el día con lluvia dice su probabilidad y sus milímetros", "70 %" in t and "3 mm" in t, t)
    caso("dice de dónde sale el pronóstico y de cuándo es", "Open-Meteo" in t and "RANCHO INVENTADO" in t and "menos de una hora" in t, t[-200:])

    # Sin señal: se enseña el guardado con su edad.
    n0 = len(servicio["pedidos"]); servicio["falla"] = True
    A.clock.fast_forward(4 * 3600 * 1000); A.reload(); A.wait_for_selector("#root > *", state="attached"); A.wait_for_timeout(4000)
    t = clima(A).inner_text()
    caso("sin poder bajar uno nuevo, enseña el que estaba guardado y dice de hace cuánto", len(servicio["pedidos"]) > n0 and "estaba guardado" in t and "hace 4 hora" in t and "HELADA" in t, t[-300:])
    servicio["falla"] = False

    # Dirección: lo ve, sin el botón de ubicar.
    D = aparato(DIR)
    t = clima(D).inner_text() if clima(D).count() else ""
    caso("Dirección lo ve en su inicio, con la helada de mañana", clima(D).count() == 1 and "HELADA" in t and "Mañana" in t, t[:300])
    caso("y no tiene con qué cambiar la ubicación del rancho", D.get_by_role("button", name="Estoy en el rancho: tomar la ubicación").count() == 0)

    # Quitarla del inicio y volverla a poner.
    clima(D).get_by_role("button", name="Quitar «El clima» de mi inicio").click(); D.wait_for_timeout(500)
    caso("se puede quitar del inicio, y dice dónde se vuelve a poner", clima(D).count() == 0 and D.get_by_text("Quité «El clima» de tu inicio").count() == 1)
    D.get_by_role("button", name="Deshacer").click(); D.wait_for_timeout(500)
    caso("y deshacer la regresa", clima(D).count() == 1)
    # 21 dic (Luis: «el clima ya no jaló»): un pronóstico guardado que empieza hace dos semanas, sellado como recién bajado.
    import json as _json
    viejo = pronostico(); viejo["hourly"]["time"] = [x.replace("2026-12-", "2026-11-") for x in viejo["hourly"]["time"]]
    antes = len(servicio["pedidos"])
    D.evaluate("([p]) => localStorage.setItem('agro_clima_v1', JSON.stringify({ pronostico: p, guardadoEn: new Date().toISOString(), lat: 23.0, lon: -102.9 }))", [viejo])
    D.reload(); D.wait_for_selector("#root > *", state="attached"); D.wait_for_timeout(3500)
    caso("un pronóstico guardado que ya no trae el día de hoy se vuelve a pedir, aunque diga que es de hace un rato", len(servicio["pedidos"]) > antes and "°" in clima(D).inner_text(), (len(servicio["pedidos"]) - antes, clima(D).inner_text()[:200]))
    # 21 dic (captura de Luis): en su teléfono, de unos 309 puntos de ancho, «Hoy» se encimaba y la etiqueta de helada no cabía.
    D.set_viewport_size({"width": 309, "height": 700}); D.wait_for_timeout(600)
    medida = D.evaluate("""() => {
      const c = document.querySelector('.card.clima'); if (!c) return { falta: 'tarjeta' };
      const caja = (e) => e.getBoundingClientRect(), toca = (a, b) => !(a.right <= b.left + 0.5 || b.right <= a.left + 0.5 || a.bottom <= b.top + 0.5 || b.bottom <= a.top + 0.5);
      const t = c.querySelector('.clima-hoy .clima-temp'), dia = c.querySelector('.clima-hoy-dia'), d = c.querySelector('.clima-hoy-d'), cc = caja(c);
      const fuera = [...c.querySelectorAll('*')].filter(e => { const r = caja(e); return r.width > 0 && (r.right > cc.right + 1 || r.left < cc.left - 1); }).map(e => e.className).slice(0, 4);
      const chips = [...c.querySelectorAll('.clima-dia .clima-chip-helada')].map(e => { const r = caja(e), p = caja(e.closest('.clima-dia')); return r.left >= p.left - 0.5 && r.right <= p.right + 0.5; });
      return { encima: toca(caja(t), caja(d)) || toca(caja(dia), caja(d)), desborda: [...c.querySelectorAll('.clima-hoy-t, .clima-hoy-d, .clima-dia')].filter(e => e.scrollWidth > e.clientWidth + 1).map(e => e.className), fuera, chips };
    }""")
    caso("en un teléfono angosto «Hoy» no se encima, nada se sale de la tarjeta y la etiqueta de helada cabe en su día", medida.get("encima") is False and not medida["desborda"] and not medida["fuera"] and all(medida["chips"]) and len(medida["chips"]) >= 1, medida)
    D.screenshot(path="/tmp/clima_309.png", full_page=False, clip=None)
    D.locator(".card.clima").screenshot(path="/tmp/clima_309.png")
    D.set_viewport_size({"width": 390, "height": 820}); D.wait_for_timeout(300)
    caso("sin errores de la página", not errs, errs[:3])
    b.close()

print(f"\n{sum(res)} de {len(res)}"); sys.exit(0 if all(res) else 1)

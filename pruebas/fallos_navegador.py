"""LOS FALLOS DE LA APP QUEDAN ANOTADOS (hoja 59): un error del programa, una promesa que falla, una pantalla que truena
y un registro que la base rechaza dejan su ficha, sin lo que se capturó; el mismo fallo no hace cien renglones; sin
cuenta no se manda; y el administrador los ve en Bitácora → «Fallos de la app» desde otro teléfono.
Uso:  VITE_SUPABASE_URL=http://localhost:5199 VITE_SUPABASE_ANON_KEY=prueba npx vite --port 5174 &
      python3 pruebas/fallos_navegador.py"""
import sys as _sys, pathlib as _pl; _sys.path.insert(0, str(_pl.Path(__file__).parent / "apoyo")); import dialogos as _preguntas
import json, os, pathlib, sys
sys.path.insert(0, str(pathlib.Path(__file__).parent / "apoyo")); import nube_entera as N
from playwright.sync_api import sync_playwright
URL = "http://localhost:5174/"; HOY = "2026-11-28"; VER = os.environ.get("VER")
res = []
def caso(n, ok, det=""): res.append(bool(ok)); print(("PASA  " if ok else "FALLA ") + n + (" — " + str(det)[:900] if det and (not ok or VER) else ""), flush=True)
ADM = N.cuenta(1, "admin@prueba.invalid", "ADMIN DE PRUEBA", "superadmin")
ENC = N.cuenta(3, "encargado@prueba.invalid", "ENCARGADO DE PRUEBA", "encargado")
nube = N.Nube([ADM, ENC]); E = {"_espacio": "localhost"}; V = "2026-11-01T00:00:00Z"; t = nube.t
t["encargados"] = {"enc1": {"id": "enc1", "nombre": "ENCARGADO DE PRUEBA", "pin": "5501", "datos": {"cuenta": ENC["id"], **E}, "actualizado": V}}
ir = lambda pg, p: (pg.evaluate("p => window.__agroIr(p)", "home"), pg.wait_for_timeout(250), pg.evaluate("p => window.__agroIr(p)", p), pg.wait_for_timeout(700))
AQUI = "() => JSON.parse(localStorage.getItem('agro_fallos_v8:localhost') || '[]')"
def mandar(pg): pg.clock.fast_forward(61000); pg.wait_for_timeout(900)

with sync_playwright() as p:
    b = p.chromium.launch()
    def aparato(cuenta_=None):
        ctx = b.new_context(viewport={"width": 390, "height": 820}, timezone_id="America/Mexico_City", service_workers="block")
        ctx.route("**/*", lambda r: r.continue_() if "localhost" in r.request.url else r.abort()); ctx.route(N.NUBE + "/**", nube)
        pg = ctx.new_page(); pg.on("dialog", lambda d: d.accept()); _preguntas.conectar(pg, lambda d: d.accept())
        pg.clock.install(time=f"{HOY}T10:00:00-06:00"); pg.goto(URL); pg.wait_for_selector("#root > *", state="attached"); pg.wait_for_timeout(1500)
        if cuenta_:
            pg.get_by_placeholder("Tu correo o tu PIN").fill(cuenta_["correo"]); pg.get_by_placeholder("Contraseña", exact=True).fill("contrasena-larga-1"); pg.get_by_role("button", name="Entrar").click()
            for _ in range(30):
                pg.wait_for_timeout(300)
                if pg.locator(".login-bg").count() == 0: break
            pg.wait_for_timeout(2500)
        return pg
    # ── 1 · Un error del programa ──
    C = aparato(ENC); ir(C, "tareas")
    C.evaluate("() => { const e = new Error('no se pudo leer el registro 1763500000001 de persona@correo.mx'); window.dispatchEvent(new ErrorEvent('error', { error: e, message: e.message })); }"); C.wait_for_timeout(400)
    aqui = C.evaluate(AQUI)
    caso("un error que nadie atrapó queda anotado en el teléfono", len(aqui) == 1 and aqui[0]["clase"] == "codigo", aqui)
    caso("la ficha dice la pantalla y el perfil, no la persona", aqui and aqui[0]["pagina"] == "tareas" and aqui[0]["perfil"] == "encargado" and "ENCARGADO" not in json.dumps(aqui), aqui)
    caso("y va sin correos ni números largos", aqui and "‹correo›" in aqui[0]["mensaje"] and "1763500000001" not in aqui[0]["mensaje"], aqui and aqui[0]["mensaje"])
    mandar(C)
    caso("con cuenta y señal sube solo a la base", len(nube.fallos) == 1 and nube.fallos[0]["cuenta"] == ENC["id"] and nube.fallos[0]["veces"] == 1, nube.fallos)
    caso("lo que se manda son sólo los campos de la ficha", nube.fallos and set(nube.fallos[0]) == {"id", "clase", "mensaje", "pila", "donde", "pagina", "perfil", "version", "aparato", "huella", "veces", "cuando", "cuenta", "recibido"}, nube.fallos and sorted(nube.fallos[0]))
    # ── 2 · El mismo fallo muchas veces ──
    for i in range(5):
        C.evaluate("i => { const e = new Error('no se pudo leer el registro 17635000000' + (10 + i) + ' de persona@correo.mx'); window.dispatchEvent(new ErrorEvent('error', { error: e, message: e.message })); }", i); C.wait_for_timeout(120)
    aqui = C.evaluate(AQUI)
    caso("el mismo fallo cinco veces más es un renglón con seis veces", len(aqui) == 1 and aqui[0]["veces"] == 6, [(f["veces"], f["donde"], f["pila"][:200], f["version"]) for f in aqui])
    mandar(C)
    caso("y a la base llega una ficha con las cinco nuevas, no cinco fichas", len(nube.fallos) == 2 and nube.fallos[1]["veces"] == 5 and nube.fallos[1]["huella"] == nube.fallos[0]["huella"], [(f["veces"], f["huella"]) for f in nube.fallos])
    mandar(C)
    caso("lo ya mandado no se vuelve a mandar", len(nube.fallos) == 2, len(nube.fallos))
    # ── 3 · Una promesa que falla sin que nadie la espere ──
    C.evaluate("() => { Promise.reject(new Error('promesa de prueba que falla')); }"); C.wait_for_timeout(400); mandar(C)
    caso("una promesa que falla sola también queda anotada", any(f["clase"] == "promesa" and "promesa de prueba" in f["mensaje"] for f in nube.fallos), [f["clase"] for f in nube.fallos])
    C.evaluate("() => { Promise.reject(new TypeError('Failed to fetch')); }"); C.wait_for_timeout(300)
    caso("la mala señal no se anota como fallo de la app", not any("Failed to fetch" in f["mensaje"] for f in C.evaluate(AQUI)))
    # ── 4 · Una pantalla que truena ──
    C.evaluate("p => window.__agroIr(p)", "__tronar"); C.wait_for_timeout(900)
    tx = C.locator("body").inner_text()
    caso("la pantalla que truena avisa que el fallo quedó anotado y ya no ofrece borrar los datos", "Algo salió mal" in tx and "ya quedó anotado" in tx and "Reiniciar datos" not in tx, tx[:300])
    mandar(C)
    pant = [f for f in nube.fallos if f["clase"] == "pantalla"]
    caso("y llega a la base con su pantalla", len(pant) == 1 and "pantalla de prueba que truena" in pant[0]["mensaje"] and pant[0]["pagina"] == "__tronar", pant)
    C.get_by_role("button", name="Volver al inicio").click(); C.wait_for_timeout(600)
    # ── 5 · La base rechaza un registro ──
    C2 = aparato(ENC); ir(C2, "home")
    C2.evaluate("""() => { const k = 'agro_cola_v8:localhost'; const c = JSON.parse(localStorage.getItem(k) || '[]');
        c.push({ id: 'op-prueba-1', sec: 'titulares', operacion: 'add', intentos: 0, payload: { id: 'ti1763500000000ab12cd3', nombre: 'TITULAR INVENTADO', rfc: 'XAXX010101000', _espacio: 'localhost' } });
        localStorage.setItem(k, JSON.stringify(c)); }""")
    C2.reload(); C2.wait_for_selector("#root > *", state="attached"); C2.wait_for_timeout(3500)
    for _ in range(7): C2.clock.fast_forward(31000); C2.wait_for_timeout(700)
    mandar(C2)
    base = [f for f in nube.fallos if f["clase"] == "base"]
    caso("un registro que la base rechaza deja su ficha: en qué tabla y con qué código", len(base) == 1 and base[0]["donde"] == "titulares · add" and "42501" in base[0]["mensaje"], base or [f["clase"] + "·" + f["mensaje"][:60] for f in nube.fallos])
    caso("y la ficha no lleva lo que se quiso guardar", base and "TITULAR INVENTADO" not in json.dumps(base) and "XAXX" not in json.dumps(base))
    caso("el registro sigue en el teléfono, apartado, no se perdió", C2.evaluate("() => JSON.parse(localStorage.getItem('agro_fallidas_v8:localhost') || '[]').length") == 1)
    # ── 6 · Sin cuenta no se manda ──
    S = aparato(None); antes = len(nube.fallos)
    S.evaluate("() => { const e = new Error('fallo sin sesión'); window.dispatchEvent(new ErrorEvent('error', { error: e, message: e.message })); }"); S.wait_for_timeout(400); mandar(S)
    caso("en la pantalla de entrada, sin cuenta, el fallo se queda en el teléfono y no se manda", len(S.evaluate(AQUI)) == 1 and len(nube.fallos) == antes, len(nube.fallos))
    # ── 7 · Quién los ve ──
    ir(C, "bitacora")
    caso("el encargado no tiene la bitácora", C.get_by_text("Fallos de la app").count() == 0)
    A = aparato(ADM); ir(A, "bitacora"); A.get_by_role("button", name="Fallos de la app").click(); A.wait_for_timeout(1500)
    tx = A.locator(".section-pad").last.inner_text()
    caso("el administrador los ve desde otro teléfono, juntos por fallo", "Una pantalla tronó" in tx and "La base rechazó un registro · titulares · add" in tx and "6 veces" in tx, tx[:900])
    caso("con la pantalla y el perfil donde pasó", "en tareas" in tx and "encargado" in tx, tx[:600])
    A.get_by_text("Una pantalla tronó").first.click(); A.wait_for_timeout(300)
    caso("al tocarlo enseña el rastro para corregirlo", "TronarAProposito" in A.locator(".section-pad").last.inner_text(), A.locator(".section-pad").last.inner_text()[:700])
    caso("ninguno de estos fallos de prueba dejó rechazos distintos al provocado", sorted(set(nube.rechazos)) == ["titulares"], nube.rechazos)
    nube.fallos.clear(); nube.detalle.clear()
malos = res.count(False)
print(f"\n{len(res) - malos}/{len(res)} pasan")
sys.exit(1 if malos else 0)

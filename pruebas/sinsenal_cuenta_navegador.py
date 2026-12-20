"""SIN SEÑAL CON CUENTA (Luis, 20 dic: «no funciona porque el programa te obliga a iniciar sesión nuevamente y al no tener
internet anuncia contraseña errónea»). Quien entró con su correo y vuelve a abrir la app sin internet sigue dentro, con el
perfil de la última vez; al volver la señal se le pregunta al servidor (si cambió su perfil lo toma; si el servidor rechazó
su sesión, sale). Sin sesión en el aparato no entra nadie, y la puerta dice que no hay internet, no «contraseña incorrecta».
Datos inventados, nube de imitación (se «cae» para imitar que no hay internet).
Uso:  VITE_SUPABASE_URL=http://localhost:5199 VITE_SUPABASE_ANON_KEY=prueba npx vite --port 5174 &
      python3 pruebas/sinsenal_cuenta_navegador.py"""
import os, pathlib, sys
sys.path.insert(0, str(pathlib.Path(__file__).parent / "apoyo")); import nube_entera as N
from playwright.sync_api import sync_playwright

P = os.environ.get("PUERTO", "5174")
res = []
def caso(n, ok, det=""): res.append(bool(ok)); print(("PASA  " if ok else "FALLA ") + n + (" — " + str(det)[:400] if det and not ok else ""), flush=True)
ADM = N.cuenta(1, "admin@prueba.invalid", "ADMIN DE PRUEBA", "superadmin"); ENC = N.cuenta(2, "encargado@prueba.invalid", "ENCARGADO DE PRUEBA", "encargado")
BOD = N.cuenta(7, "bodega@prueba.invalid", "BODEGA DE PRUEBA", "bodega")
nube = N.Nube([ADM, ENC, BOD])
CADUCA = """() => { for (const k of Object.keys(localStorage)) if (/^sb-.*-auth-token$/.test(k)) { const g = JSON.parse(localStorage.getItem(k)); g.expires_at = Math.floor(Date.now() / 1000) - 600; localStorage.setItem(k, JSON.stringify(g)); } }"""
SESION = """() => { for (const k of Object.keys(localStorage)) if (k.startsWith('agro_sesion_v8:')) return JSON.parse(localStorage.getItem(k)); return null; }"""

with sync_playwright() as p:
    b = p.chromium.launch(); errs = []
    def aparato():
        ctx = b.new_context(viewport={"width": 390, "height": 820}, timezone_id="America/Mexico_City", service_workers="block")
        ctx.route("**/*", lambda r: r.continue_() if "localhost" in r.request.url else r.abort()); ctx.route(N.NUBE + "/**", nube)
        pg = ctx.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.goto(f"http://localhost:{P}/"); pg.wait_for_timeout(1500); return pg
    def entra(pg, cuenta, espera=30):
        pg.get_by_placeholder("Tu correo o tu PIN").fill(cuenta["correo"]); pg.get_by_placeholder("Contraseña", exact=True).fill("contrasena-larga-1"); pg.get_by_role("button", name="Entrar").click()
        for _ in range(espera):
            pg.wait_for_timeout(300)
            if pg.locator(".login-bg").count() == 0: break
        pg.wait_for_timeout(2000)
    dentro = lambda pg: pg.locator(".login-bg").count() == 0 and pg.locator("body").inner_text().strip() != ""
    def abre(pg, ms=3500): pg.reload(); pg.wait_for_timeout(ms)
    def vuelve(pg, ms=3000): pg.evaluate("() => window.dispatchEvent(new Event('online'))"); pg.wait_for_timeout(ms)

    # 1. La administración: con sesión vigente y con sesión caducada, sin internet sigue dentro
    A = aparato(); entra(A, ADM)
    caso("con señal entra con su correo", dentro(A))
    nube.caida = True; abre(A)
    caso("sin internet, al volver a abrir sigue dentro (no pide la contraseña)", dentro(A), A.locator("body").inner_text()[:200])
    caso("y con el perfil de siempre", (A.evaluate(SESION) or {}).get("superadmin") is True and (A.evaluate(SESION) or {}).get("role") == "admin", A.evaluate(SESION))
    A.evaluate(CADUCA); abre(A, 5000)
    caso("sin internet y con la sesión ya caducada (no hay con qué renovarla) también sigue dentro", dentro(A), A.locator("body").inner_text()[:200])
    A.evaluate("p => window.__agroIr && window.__agroIr(p)", "nomina"); A.wait_for_timeout(1500)
    caso("y abre sus pantallas con lo guardado en el aparato", dentro(A) and "Pagos al personal" in A.locator("body").inner_text(), A.locator("body").inner_text()[:160])
    nube.caida = False; vuelve(A, 1000)
    RENOVADA = "() => Object.keys(localStorage).filter(k => /^sb-.*-auth-token$/.test(k)).map(k => JSON.parse(localStorage.getItem(k)).expires_at > Date.now() / 1000)[0]"
    for _ in range(45):            # el servicio reintenta renovar cada vez más espaciado: puede tardar unos segundos en darse cuenta
        if A.evaluate(RENOVADA): break
        A.wait_for_timeout(1000)
    caso("al volver la señal sigue dentro, con la sesión renovada", dentro(A) and A.evaluate(RENOVADA))

    # 2. La bodega (la caja): igual
    B = aparato(); entra(B, BOD); nube.caida = True; B.evaluate(CADUCA); abre(B, 5000)
    caso("la bodega sin internet vuelve a abrir en su punto de venta", dentro(B) and B.locator(".top-bar h2", has_text="Punto de venta").count() > 0, B.locator("body").inner_text()[:200])
    nube.caida = False

    # 3. Al volver la señal se le pregunta al servidor: perfil cambiado, y sesión rechazada
    E = aparato(); entra(E, ENC); nube.caida = True; abre(E)
    caso("el encargado sin internet sigue dentro como encargado", dentro(E) and (E.evaluate(SESION) or {}).get("role") == "encargado", E.evaluate(SESION))
    ENC["rol"] = "agronomo"; nube.caida = False; vuelve(E, 4000)
    caso("si mientras tanto le cambiaron el perfil, al volver la señal toma el nuevo", dentro(E) and (E.evaluate(SESION) or {}).get("role") == "agronomo", E.evaluate(SESION))
    nube.caida = True; E.evaluate(CADUCA); abre(E, 5000)
    caso("otra vez sin internet: dentro", dentro(E))
    ENC["cerrada"] = True; nube.caida = False; vuelve(E, 1000)
    for _ in range(45):
        if E.locator(".login-bg").count() == 1: break
        E.wait_for_timeout(1000)
    caso("si el servidor rechazó su sesión (se cerró en todos los aparatos), al volver la señal sale", E.locator(".login-bg").count() == 1, E.locator("body").inner_text()[:200])
    nube.caida = True; abre(E)
    caso("y ya sin sesión en el aparato, sin internet no entra", E.locator(".login-bg").count() == 1)
    ENC["cerrada"] = False

    # 4. La puerta sin internet: no dice que la contraseña está mal
    entra(E, ENC, espera=8)
    t = E.locator(".login-sheet").inner_text()
    caso("entrar sin internet dice que no hay internet, no «contraseña incorrecta»", "No hay internet" in t and "incorrect" not in t.lower(), t[:300])
    nube.caida = False

    # 5. Un perfil escrito a mano en el teléfono no abre nada
    F = aparato()
    F.evaluate("id => { localStorage.setItem('agro_sesion_v8:' + Object.keys(localStorage).concat(['agro_v8:x']).find(k => k.startsWith('agro_')).split(':').slice(1).join(':'), JSON.stringify({ role: 'admin', nombre: 'ALGUIEN', id, cuenta: true, superadmin: true })); }", ADM["id"])
    nube.caida = True; abre(F)
    caso("sin sesión de la cuenta en el aparato, un perfil escrito a mano no entra", F.locator(".login-bg").count() == 1)
    nube.caida = False; entra(F, ENC)
    llave = F.evaluate("() => Object.keys(localStorage).find(k => k.startsWith('agro_sesion_v8:'))")
    F.evaluate("([k, id]) => localStorage.setItem(k, JSON.stringify({ role: 'admin', nombre: 'ALGUIEN', id, cuenta: true, superadmin: true }))", [llave, ADM["id"]])
    nube.caida = True; abre(F)
    caso("ni con la sesión de OTRA cuenta en el aparato", F.locator(".login-bg").count() == 1, F.evaluate(SESION))
    nube.caida = False

    caso("ninguna pantalla tronó", not errs, errs[:2])
    b.close()
malos = res.count(False)
print(f"\n{len(res) - malos}/{len(res)} pasan"); sys.exit(1 if malos else 0)

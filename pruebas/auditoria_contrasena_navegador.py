"""AUDITORÍA FUNCIONAL · OLVIDÉ MI CONTRASEÑA (Luis, 1 dic) y SALIR DE UN APARATO SIN SACAR A LOS DEMÁS.
Dos teléfonos con la misma cuenta, 390 px, nube de imitación que cambia la contraseña y cierra sesiones, datos inventados.
Lo que la imitación NO prueba: que el correo de verdad llegue y que su enlace regrese al sitio.
Uso:  VITE_SUPABASE_URL=http://localhost:5199 VITE_SUPABASE_ANON_KEY=prueba npx vite --port 5174 &
      python3 pruebas/auditoria_contrasena_navegador.py   (URL=… para otro puerto)"""
import sys as _sys, pathlib as _pl; _sys.path.insert(0, str(_pl.Path(__file__).parent / "apoyo")); import dialogos as _preguntas
import os, pathlib, sys, time
sys.path.insert(0, str(pathlib.Path(__file__).parent / "apoyo")); import nube_entera as N
from playwright.sync_api import sync_playwright
URL = os.environ.get("URL", "http://localhost:5174/")
res = []
def caso(n, ok, det=""): res.append(bool(ok)); print(("PASA  " if ok else "FALLA ") + n + (" — " + str(det)[:500] if det and not ok else ""), flush=True)
ADM = N.cuenta(1, "admin@prueba.invalid", "ADMIN DE PRUEBA", "superadmin")
nube = N.Nube([ADM]); E = {"_espacio": "localhost"}; V = "2026-11-01T00:00:00Z"; t = nube.t
t["trabajadores"] = {"t-carlos": {"id": "t-carlos", "nombre": "CARLOS INVENTADO", "pin": "4111", "datos": {"categoria": "jornalero", "sueldo_dia": 400, **E}, "actualizado": V}}
VIEJA, NUEVA = "contrasena-larga-1", "otra-contrasena-nueva-2"
ENLACE = f"#access_token={ADM['ficha']}&expires_in=36000&refresh_token=r1&token_type=bearer&type=recovery"
dentro = lambda pg: pg.locator(".login-bg").count() == 0
def entrar(pg, clave):
    pg.get_by_placeholder("Tu correo o tu PIN").fill(ADM["correo"]); pg.get_by_placeholder("Contraseña", exact=True).fill(clave)
    pg.get_by_role("button", name="Entrar").click()
    for _ in range(20):
        pg.wait_for_timeout(300)
        if dentro(pg): pg.wait_for_timeout(1500); return True
    return False
def salir(pg):
    pg.evaluate("p => window.__agroIr(p)", "home"); pg.wait_for_timeout(300); pg.get_by_role("button", name="Salir").first.click(); t0 = time.time()
    while dentro(pg) and time.time() - t0 < 9: pg.wait_for_timeout(200)
    salir.tardo = round(time.time() - t0, 1); pg.wait_for_timeout(400)
def equipo(pg): pg.evaluate("p => window.__agroIr(p)", "equipo"); pg.wait_for_timeout(900); return pg.get_by_text("CARLOS INVENTADO").count() > 0

with sync_playwright() as p:
    b = p.chromium.launch(); errs = []
    def telefono():
        ctx = b.new_context(viewport={"width": 390, "height": 820}, timezone_id="America/Mexico_City", service_workers="block")
        ctx.route("**/*", lambda r: r.continue_() if "localhost" in r.request.url else r.abort()); ctx.route(N.NUBE + "/**", nube)
        pg = ctx.new_page(); pg.on("pageerror", lambda e: errs.append(str(e))); pg.on("dialog", lambda d: d.dismiss()); _preguntas.conectar(pg, lambda d: d.dismiss())
        pg.goto(URL); pg.wait_for_selector("#root > *", state="attached"); pg.wait_for_timeout(1500); return pg
    A, B = telefono(), telefono()
    caso("la cuenta entra en dos teléfonos", entrar(A, VIEJA) and entrar(B, VIEJA))

    # ── 1 · salir de un teléfono no saca a la cuenta del otro ──
    salir(A)
    caso("el primer teléfono salió, y sin esperar", not dentro(A) and salir.tardo < 3, salir.tardo)
    B.reload(); B.wait_for_selector("#root > *", state="attached"); B.wait_for_timeout(3000)
    caso("y el otro teléfono sigue dentro (salir cierra sólo ese aparato; antes cerraba la cuenta en todos)", dentro(B) and not ADM.get("cerrada"))

    # ── 2 · pedir el enlace ──
    caso("con un PIN escrito no se ofrece «Olvidé mi contraseña»", (A.get_by_placeholder("Tu correo o tu PIN").fill("4111"), A.get_by_role("button", name="Olvidé mi contraseña").count() == 0)[1])
    A.get_by_placeholder("Tu correo o tu PIN").fill(ADM["correo"]); A.get_by_placeholder("Contraseña", exact=True).fill("no-me-acuerdo-de-nada")
    A.get_by_role("button", name="Entrar").click(); A.wait_for_timeout(1200)
    caso("con la contraseña equivocada no entra", not dentro(A) and A.get_by_text("Correo o contraseña incorrectos").count() > 0)
    A.get_by_role("button", name="Olvidé mi contraseña").click(); A.wait_for_timeout(300)
    caso("la pantalla trae ya su correo y explica qué va a pasar", A.locator("#olvide-correo").input_value() == ADM["correo"] and A.get_by_text("Nadie más la ve").count() > 0)
    A.get_by_role("button", name="Mandarme el enlace").click(); A.wait_for_timeout(900)
    dice = A.locator(".alert-green").inner_text()
    caso("el enlace se pide para ese correo", getattr(nube, "enlaces", []) == [ADM["correo"]] and "Si ese correo tiene cuenta" in dice, getattr(nube, "enlaces", []))
    A.get_by_placeholder("Tu correo o tu PIN").fill("nadie@prueba.invalid"); A.get_by_role("button", name="Olvidé mi contraseña").click()
    A.get_by_role("button", name="Mandarme el enlace").click(); A.wait_for_timeout(900)
    caso("un correo sin cuenta recibe exactamente la misma respuesta (no se averigua quién tiene cuenta)", A.locator(".alert-green").inner_text() == dice)
    caso("pedir el enlace no cambia la contraseña ni saca a nadie", ADM.get("clave") is None and (B.reload(), B.wait_for_timeout(2500), dentro(B))[2])

    # ── 3 · volver del correo ──
    A.goto("about:blank"); A.goto(URL + ENLACE); A.wait_for_timeout(3000)
    caso("el enlace del correo NO abre la app aunque la cuenta sea de administrador: pide la contraseña nueva", not dentro(A) and A.get_by_text("Pon tu contraseña nueva").count() > 0 and "#" not in A.url)
    A.locator("#olvide-nueva").fill("corta"); A.get_by_placeholder("Repite la contraseña").fill("corta"); A.get_by_role("button", name="Guardar mi contraseña nueva").click(); A.wait_for_timeout(400)
    caso("una contraseña corta no se acepta", A.get_by_text("al menos 10 caracteres").count() > 0 and ADM.get("clave") is None)
    A.locator("#olvide-nueva").fill(NUEVA); A.get_by_placeholder("Repite la contraseña").fill(NUEVA + "x"); A.get_by_role("button", name="Guardar mi contraseña nueva").click(); A.wait_for_timeout(400)
    caso("ni dos que no coinciden", A.get_by_text("no coinciden").count() > 0 and ADM.get("clave") is None)
    A.get_by_placeholder("Repite la contraseña").fill(NUEVA); A.get_by_role("button", name="Guardar mi contraseña nueva").click(); A.wait_for_timeout(1800)
    caso("la contraseña nueva queda guardada y la app pide entrar con ella", ADM.get("clave") == NUEVA and not dentro(A) and A.get_by_text("Contraseña cambiada").count() > 0 and A.get_by_placeholder("Tu correo o tu PIN").input_value() == ADM["correo"])
    caso("la cuenta se cerró en todos los aparatos", ADM.get("cerrada") is True)
    B.reload(); B.wait_for_selector("#root > *", state="attached"); B.wait_for_timeout(3000)
    caso("el otro teléfono, al volver a abrir, pide entrar", not dentro(B))
    A.reload(); A.wait_for_selector("#root > *", state="attached"); A.wait_for_timeout(2500)
    caso("recargar no deja entrar con el enlace ya usado", not dentro(A))

    # ── 4 · la misma cuenta, con la contraseña nueva ──
    A.get_by_placeholder("Tu correo o tu PIN").fill(ADM["correo"]); A.get_by_placeholder("Contraseña", exact=True).fill(VIEJA); A.get_by_role("button", name="Entrar").click(); A.wait_for_timeout(1200)
    caso("la contraseña de antes ya no entra", not dentro(A) and A.get_by_text("Correo o contraseña incorrectos").count() > 0)
    caso("la nueva sí, en los dos teléfonos", entrar(A, NUEVA) and entrar(B, NUEVA))
    caso("y es la misma cuenta: mismo perfil y lo que ya había sigue ahí", equipo(A) and equipo(B) and len(nube.cuentas) == 1)

    # ── 5 · un enlace caducado ──
    salir(A); A.goto("about:blank")
    A.goto(URL + "#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired"); A.wait_for_timeout(1500)
    caso("un enlace caducado se explica y no cambia nada", A.get_by_text("ya se usó o caducó").count() > 0 and ADM.get("clave") == NUEVA and not dentro(A))
    caso("ninguna pantalla tronó y la base no rechazó nada", not errs and not nube.ocupados and not nube.rechazos, (errs[:2], nube.detalle[:3]))
    b.close()
print(f"\n{sum(res)}/{len(res)} pasan"); sys.exit(0 if all(res) else 1)

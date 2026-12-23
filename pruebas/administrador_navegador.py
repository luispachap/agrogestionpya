"""ADMINISTRACIÓN DEL RANCHO (hoja 66; Luis, 16 dic: segregación de funciones). Datos inventados.
Con cuentas, como una persona, 390 px, nube de imitación que niega lo que niega la base (hoja 66 aplicada).
Un superadministrador le cambia el perfil a otra cuenta a "Administración del rancho" con su porqué (queda en la
bitácora) y esa cuenta lo toma sin salir. La administración del rancho ve todo lo del rancho, paga y descuenta a los
socios, pero no da de alta sueldos de socios, no cierra el mes, no ve Cuentas, no ve los fallos de la app ni restaura.
Uso:  VITE_SUPABASE_URL=http://localhost:5199 VITE_SUPABASE_ANON_KEY=prueba npx vite --port 5174 &
      python3 pruebas/administrador_navegador.py"""
import sys as _sys, pathlib as _pl; _sys.path.insert(0, str(_pl.Path(__file__).parent / "apoyo")); import dialogos as _preguntas
import datetime, json, os, pathlib, sys
sys.path.insert(0, str(pathlib.Path(__file__).parent / "apoyo")); import nube_entera as N
from playwright.sync_api import sync_playwright
URL = os.environ.get("URL", "http://localhost:" + os.environ.get("PUERTO", "5174") + "/"); LUNES = "2026-12-14"
res = []
def caso(n, ok, det=""): res.append(bool(ok)); print(("PASA  " if ok else "FALLA ") + n + (" — " + str(det)[:900].replace("\n", " | ") if det and not ok else ""), flush=True)
plano = lambda t: t.replace("\n", " | ")
SUP = N.cuenta(1, "super@prueba.invalid", "SUPER DE PRUEBA", "superadmin"); ADM = N.cuenta(2, "rancho@prueba.invalid", "ADMIN RANCHO DE PRUEBA", "superadmin")
nube = N.Nube([SUP, ADM]); E = {"_espacio": "localhost"}; V = "2026-11-01T00:00:00Z"; t = nube.t
t["ranchos"] = {"r1": {"id": "r1", "nombre": "RANCHO INVENTADO", "datos": {**E}, "actualizado": V}}
t["parcelas"] = {"p1": {"id": "p1", "nombre": "PARCELA UNO", "rancho_id": "r1", "cultivo": "Ajo", "datos": {"hectareas": 3, **E}, "actualizado": V}}
t["egresos"] = {"e1": {"id": "e1", "fecha": "2026-11-05", "parcela_id": "p1", "datos": {"concepto": "RIEGO INVENTADO", "monto": 1500, "categoria": "riego", **E}, "actualizado": V}}
cuerpo = lambda pg: plano(pg.locator("body").inner_text())
COLA = "() => JSON.parse(localStorage.getItem('agro_cola_v8:localhost') || '[]').length"
def subio(pg, seg=40):
    for _ in range(seg * 2):
        pg.wait_for_timeout(500)
        if pg.evaluate(COLA) == 0: return True
    return False
def cierra_tutorial(pg):
    bt = pg.get_by_role("button", name="Ocultar las ayudas")
    if bt.count(): bt.first.click(); pg.wait_for_timeout(250)
de_tipo = lambda tp: [r for r in t.get("eventos", {}).values() if r.get("tipo") == tp]
tarjeta = lambda pg, nombre: pg.locator(f"[aria-label='Cuenta de {nombre}']")

with sync_playwright() as p:
    b = p.chromium.launch(); errs = []
    respuestas = {"motivo": "segregación de funciones: opera el dinero, no administra el sistema"}
    manejador = lambda d: d.accept(respuestas["motivo"]) if d.type == "prompt" else d.accept()
    def aparato(cuenta, dia=LUNES, hh="08:00"):
        ctx = b.new_context(viewport={"width": 390, "height": 820}, timezone_id="America/Mexico_City", service_workers="block")
        ctx.route("**/*", lambda r: r.continue_() if "localhost" in r.request.url else r.abort()); ctx.route(N.NUBE + "/**", nube)
        pg = ctx.new_page(); pg.dialogos = []
        pg.on("pageerror", lambda e: errs.append(str(e) + " @ " + (e.stack or "")[:300])); pg.on("dialog", lambda d: (pg.dialogos.append(d.message), manejador(d))); _preguntas.conectar(pg, lambda d: (pg.dialogos.append(d.message), manejador(d)))
        pg.clock.install(time=f"{dia}T{hh}:00-06:00"); pg.goto(URL); pg.wait_for_selector("#root > *", state="attached"); pg.wait_for_timeout(1500)
        pg.get_by_placeholder("Tu correo o tu PIN").fill(cuenta["correo"]); pg.get_by_placeholder("Contraseña", exact=True).fill("contrasena-larga-1"); pg.get_by_role("button", name="Entrar").click()
        for _ in range(30):
            pg.wait_for_timeout(300)
            if pg.locator(".login-bg").count() == 0: break
        pg.wait_for_timeout(2500); return pg
    def ir(pg, pagina): pg.evaluate("p => window.__agroIr(p)", "home"); pg.wait_for_timeout(250); pg.evaluate("p => window.__agroIr(p)", pagina); pg.wait_for_timeout(900); cierra_tutorial(pg)
    def cuentas(pg): ir(pg, "arranque"); pg.locator(".tab-pill", has_text="Cuentas").click(); pg.wait_for_timeout(600)

    # ══ 1. El superadministrador da de alta un sueldo de socio y cambia el perfil de la otra cuenta ══
    A = aparato(ADM)   # la otra cuenta ya está dentro, todavía como superadministración
    cuentas(A); caso("antes del cambio, la otra cuenta administra cuentas", A.get_by_role("button", name="Invitar").count() == 1)
    S = aparato(SUP)
    ir(S, "cuenta-socios")
    S.get_by_role("button", name="Dar de alta el sueldo de un socio").first.click(); S.wait_for_timeout(250)
    S.get_by_label("Nombre del socio").fill("Socio Uno"); S.get_by_label("Sueldo por semana").fill("5000")
    S.get_by_label("Desde qué semana").select_option(LUNES); S.get_by_role("button", name="Guardar el sueldo").click(); S.wait_for_timeout(500)
    caso("el superadministrador da de alta un sueldo de socio y la base lo autoriza", subio(S) and [r.get("validacion") for r in de_tipo("socio_sueldo")] == ["autorizado"], [r.get("validacion") for r in de_tipo("socio_sueldo")])
    cuentas(S); tx = cuerpo(S)
    caso("en Cuentas se ofrece Administración del rancho para invitar", S.locator("select.inp option", has_text="Administración del rancho").count() >= 1, tx[:600])
    sel = S.get_by_label("Perfil de ADMIN RANCHO DE PRUEBA")
    caso("de cada otra cuenta se puede cambiar el perfil (de la propia, no)", sel.count() == 1 and S.get_by_label("Perfil de SUPER DE PRUEBA").count() == 0, tx[:600])
    sel.select_option("admin"); S.wait_for_timeout(200)
    S.get_by_role("button", name="Cambiar perfil").click(); S.wait_for_timeout(1200); tx = cuerpo(S)
    caso("cambiar el perfil pide confirmar y el porqué, y dice qué pasó", "ahora es Administración del rancho" in tx and any("¿Por qué se cambia" in m for m in S.dialogos), tx[:800])
    caso("en la base la cuenta quedó como administración del rancho", ADM["rol"] == "admin", ADM["rol"])
    subio(S)
    aud = [r for r in t.get("auditoria", {}).values() if r.get("accion") == "cambio_perfil"]
    caso("el cambio queda en la bitácora con quién, antes, después y el porqué", len(aud) == 1 and aud[0].get("quien") == "SUPER DE PRUEBA" and (aud[0]["datos"].get("antes") or {}).get("rol") == "superadmin" and (aud[0]["datos"].get("despues") or {}).get("rol") == "admin" and "segregación" in (aud[0]["datos"].get("motivo") or ""), aud)
    tx = cuerpo(S)
    otorgables = [S.locator(f"input[aria-label^='ADMIN RANCHO DE PRUEBA: ']").nth(i).get_attribute("aria-label") for i in range(S.locator("input[aria-label^='ADMIN RANCHO DE PRUEBA: ']").count())]
    caso("como administración del rancho dice qué no hace y sólo ofrece otorgarle reglas, cierre de mes y lo sólo otorgado", "No cambia reglas, no cierra el mes" in tx and len(otorgables) == 7 and any("reglas" in x for x in otorgables) and any("reabrir el mes" in x for x in otorgables), otorgables)

    # ══ 2. La administración del rancho lo toma sin salir, y ve lo suyo ══
    A.clock.fast_forward(150 * 1000); A.wait_for_timeout(3000); cuentas(A)
    caso("la otra cuenta toma su perfil nuevo sin salir de la app", "Sólo un superadministrador" in cuerpo(A) and A.get_by_role("button", name="Invitar").count() == 0, cuerpo(A)[:500])
    ir(A, "cuenta-socios"); tx = cuerpo(A)
    caso("ve la cuenta de los socios", tarjeta(A, "Socio Uno").count() == 1, tx[:800])
    caso("no da de alta ni cambia sueldos de socios (eso es cambiar reglas)", A.get_by_role("button", name="Dar de alta el sueldo de un socio").count() == 0 and A.get_by_role("button", name="Agregar a alguien más").count() == 0, tx[:800])
    tarjeta(A, "Socio Uno").get_by_role("button", name="Descontar").click(); A.wait_for_timeout(250)
    A.get_by_label("Importe del descuento").fill("500"); A.get_by_label("Motivo del descuento").fill("no vino el lunes sin avisar"); A.get_by_role("button", name="Guardar el descuento").click(); A.wait_for_timeout(500)
    caso("descuenta con motivo y la base lo autoriza (pagos sí son suyos)", subio(A) and [r.get("validacion") for r in de_tipo("socio_descuento")] == ["autorizado"], [r.get("validacion") for r in de_tipo("socio_descuento")])
    ir(A, "reportes"); A.locator(".tab-pill", has_text="Cierre de mes").click(); A.wait_for_timeout(400); A.get_by_label("Mes que se cierra").fill("2026-11"); A.wait_for_timeout(400); tx = cuerpo(A)
    caso("no se le ofrece cerrar el mes y se dice quién lo firma", A.get_by_role("button", name="Cerrar el mes").count() == 0 and "El cierre de mes lo firma" in tx, tx[-900:])
    cuentas(A); tx = cuerpo(A)
    caso("no administra cuentas ni permisos", "Sólo un superadministrador" in tx and A.get_by_role("button", name="Invitar").count() == 0, tx[:600])
    ir(A, "bitacora")
    caso("no se le ofrece la lista de fallos de la app (sólo la lee la superadministración)", A.locator(".tab-pill", has_text="Fallos de la app").count() == 0)
    ir(A, "respaldo"); tx = cuerpo(A)
    caso("restaurar un respaldo no se le ofrece y se dice por qué", "lo abre un superadministrador" in tx and A.get_by_role("button", name="Elegir archivo de respaldo").count() == 0, tx[:900])
    caso("sí puede descargar el respaldo", A.get_by_role("button", name="Descargar respaldo").count() == 1)
    # ── La copia se recuerda, y bajarla queda anotada (23 dic) ──
    caso("dice que todavía no hay ninguna copia", "Todavía no se ha guardado ninguna copia" in A.get_by_label("Última copia").inner_text(), A.get_by_label("Última copia").inner_text())
    A.evaluate("p => window.__agroIr(p)", "home"); A.wait_for_timeout(600); nota = A.get_by_label("Recordatorio de la copia")
    caso("con una semana de cosas capturadas, el inicio recuerda bajar la copia en un renglón, con «Ahora no»", nota.count() == 1 and nota.bounding_box()["height"] < 90 and nota.get_by_role("button", name="Ahora no").count() == 1, cuerpo(A)[:500])
    if nota.count(): nota.get_by_text("Bajar una copia").click(); A.wait_for_timeout(900); cierra_tutorial(A)
    with A.expect_download() as dl: A.get_by_role("button", name="Descargar respaldo").click()
    A.wait_for_timeout(500)
    caso("al bajarla queda anotado quién y cuándo, y la pantalla lo dice", dl.value.suggested_filename.startswith("respaldo-agroselectos-") and subio(A) and len(de_tipo("copia_descargada")) == 1 and "es de hoy" in A.get_by_label("Última copia").inner_text() and "ADMIN RANCHO DE PRUEBA" in A.get_by_label("Última copia").inner_text(), [de_tipo("copia_descargada")[:1], A.get_by_label("Última copia").inner_text()])
    A.evaluate("p => window.__agroIr(p)", "home"); A.wait_for_timeout(600)
    caso("y el inicio deja de recordarla", A.get_by_label("Recordatorio de la copia").count() == 0)

    # ══ 3. El superadministrador sí cierra el mes ══
    ir(S, "reportes"); S.locator(".tab-pill", has_text="Cierre de mes").click(); S.wait_for_timeout(400); S.get_by_label("Mes que se cierra").fill("2026-11"); S.wait_for_timeout(400)
    caso("al superadministrador sí se le ofrece cerrar el mes", S.get_by_role("button", name="Cerrar el mes").count() == 1, cuerpo(S)[-600:])

    print("[nube] rechazó:", nube.rechazos if getattr(nube, "rechazos", None) else "nada")
    caso("ninguna pantalla tronó", not errs, errs[:3])
    caso("la nube no apartó nada por identificador ocupado", not getattr(nube, "ocupados", None), getattr(nube, "ocupados", None))
    b.close()
print(f"\n{sum(res)}/{len(res)} pasan"); sys.exit(0 if all(res) else 1)

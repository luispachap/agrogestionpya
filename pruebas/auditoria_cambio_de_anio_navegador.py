"""EL CAMBIO DE AÑO (24 dic): la app un sábado 2 de enero de 2027 a las 8 de la noche. La semana cruza el año, "este año" son dos días y, por la hora, en
Londres ya es 3. Cada pantalla tiene que decir cada cosa en su fecha: el inicio, ¿Cómo vamos?, el asistente, los pagos de la semana, Cosechas y lo que se
cancela en la noche. Datos inventados, nube de imitación: no toca producción.
Uso:  VITE_SUPABASE_URL=http://localhost:5199 VITE_SUPABASE_ANON_KEY=prueba npx vite --port 5174 &
      python3 pruebas/auditoria_cambio_de_anio_navegador.py    (PUERTO=5184 para otro servidor; FOTOS=/ruta para guardar capturas)"""
import os, pathlib, sys
sys.path.insert(0, str(pathlib.Path(__file__).parent / "apoyo")); import nube_entera as N, dialogos as _preguntas
from playwright.sync_api import sync_playwright
URL = "http://localhost:%s/" % os.environ.get("PUERTO", "5174"); FOTOS = os.environ.get("FOTOS"); res = []
def caso(n, ok, det=""): res.append(bool(ok)); print(("PASA  " if ok else "FALLA ") + n + (" — " + str(det)[:900].replace("\n", " | ") if det and not ok else ""), flush=True)
E = {"_espacio": "localhost"}; V = "2026-12-01T00:00:00Z"; AHORA = "2027-01-02T20:10:00-06:00"
ADM = N.cuenta(1, "admin@prueba.invalid", "LUIS DE PRUEBA", "superadmin"); nube = N.Nube([ADM], inicio=None); t = nube.t
fila = lambda i, fecha=None, **d: {"id": i, **({"fecha": fecha} if fecha else {}), "datos": {**d, **E}, "actualizado": V}
t["ranchos"] = {"r1": {**fila("r1"), "nombre": "RANCHO INVENTADO"}}
t["parcelas"] = {"p1": {**fila("p1", hectareas=10, cultivo="En descanso"), "nombre": "PARCELA UNO", "rancho_id": "r1"}}
t["cultivos"] = {"c1": {**fila("c1", duracionDias=240), "nombre": "Ajo"}}
t["siembras"] = {"s1": {**fila("s1", cultivoNombre="Ajo", fechaSiembra="2026-09-20", fechaCosechaEstimada="2027-05-30", superficie=4, estado="activa"), "parcela_id": "p1", "cultivo_id": "c1"}}
t["trabajadores"] = {"t1": {**fila("t1", sueldo_semana=2700, prestaciones={"sin": True, "porque": "de prueba"}), "nombre": "ANA INVENTADA", "categoria": "jornalero", "sueldo_dia": 450, "activo": True}}
t["ingresos"] = {x["id"]: x for x in [fila("i1", "2026-11-10", monto=90000, concepto="Chile", categoria="venta_cosecha", cultivo="Chile", metodo="transferencia"), fila("i2", "2026-12-30", monto=1000, concepto="Pastura", categoria="otro_ingreso", metodo="efectivo")]}
t["egresos"] = {x["id"]: x for x in [fila("e1", "2026-12-15", monto=4000, concepto="Luz del pozo", categoria="servicios", metodo="transferencia"), fila("e2", "2026-12-30", monto=700, concepto="Diesel", categoria="combustible", metodo="efectivo"), fila("e3", "2027-01-02", monto=250, concepto="Focos", categoria="mantenimiento", metodo="efectivo")]}
COLA = "() => JSON.parse(localStorage.getItem('agro_cola_v8:localhost') || '[]').length"

with sync_playwright() as p:
    b = p.chromium.launch(); errs = []; ctx = b.new_context(viewport={"width": 390, "height": 820}, timezone_id="America/Mexico_City", service_workers="block", device_scale_factor=2 if FOTOS else 1)
    ctx.route("**/*", lambda x: x.continue_() if "localhost" in x.request.url else x.abort()); ctx.route(N.NUBE + "/**", nube)
    pg = ctx.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)[:300])); _preguntas.conectar(pg, lambda d: d.accept("Se capturó de más") if d.type == "prompt" else d.accept())
    pg.clock.install(time=AHORA); pg.goto(URL); pg.wait_for_selector("#root > *", state="attached"); pg.wait_for_timeout(1500)
    pg.get_by_placeholder("Tu correo o tu PIN").fill(ADM["correo"]); pg.get_by_placeholder("Contraseña", exact=True).fill("contrasena-larga-1"); pg.get_by_role("button", name="Entrar").click()
    for _ in range(30):
        pg.wait_for_timeout(300)
        if pg.locator(".login-bg").count() == 0: break
    pg.wait_for_timeout(2500); texto = lambda: pg.locator("body").inner_text()
    def foto(n):
        if FOTOS: pathlib.Path(FOTOS).mkdir(parents=True, exist_ok=True); pg.screenshot(path=f"{FOTOS}/{n}.png", full_page=True)
    def ayudas():
        for x in ["Ocultar las ayudas", "Ahora no"]:
            if pg.get_by_role("button", name=x).count(): pg.get_by_role("button", name=x).first.click(); pg.wait_for_timeout(250)
    ir = lambda q: (pg.evaluate("p => window.__agroIr(p)", "home"), pg.wait_for_timeout(300), pg.evaluate("p => window.__agroIr(p)", q) if q != "home" else None, pg.wait_for_timeout(900), ayudas())

    # ── El inicio: la semana cruza el año, y cada botón dice de cuándo es ──
    ir("home"); de = pg.get_by_label("De cuándo es la cifra")
    def cifra(que): de.select_option(value=que); pg.wait_for_timeout(500); return pg.locator(".stat-hero").first.inner_text()
    s = cifra("semana"); caso("esta semana trae lo del 30 de diciembre y lo de hoy, y dice sus dos años", "$50" in s and "Ingresos $1,000 · Egresos $950" in s and "del 28 dic 2026 al 2 ene 2027" in s, s); foto("01-inicio-semana")
    a = cifra("anio"); caso("este año son dos días", "Ingresos $0 · Egresos $250" in a and "del 1 al 2 ene 2027" in a, a); x = cifra("anio_pasado"); caso("y el año pasado está completo", "Ingresos $91,000 · Egresos $4,700" in x and "del 1 ene al 31 dic 2026" in x, x)

    # ── ¿Cómo vamos?: el año que acaba de cerrar, de un toque ──
    ir("panel-financiero"); tx = texto(); sem = pg.get_by_label("La semana", exact=True)
    caso("¿Cómo vamos?: esta semana es la misma del inicio, con las mismas cifras", "Del 28 dic 2026 al 2 ene 2027" in sem.inner_text() and "Ingresos $1,000 · Costos y gastos $950" in sem.inner_text(), sem.inner_text()[:500])
    sem.get_by_role("button", name="Semana pasada").click(); pg.wait_for_timeout(300); caso("y la pasada, completa, de lunes a domingo", "Del 21 al 27 dic 2026" in sem.inner_text() and "Ingresos $0 · Costos y gastos $0" in sem.inner_text(), sem.inner_text()[:500])
    caso("el año empieza de cero y ofrece el que cerró", "RESULTADO DEL AÑO 2027" in tx.upper() and "-$250" in tx, tx[:2500])
    pg.get_by_role("button", name="Ver el de 2026").click(); pg.wait_for_timeout(500); tx = texto(); caso("de un toque se ve completo el de 2026", "RESULTADO DEL AÑO 2026" in tx.upper() and "$86,300" in tx and pg.get_by_role("button", name="Ver el de 2027").count() == 1, tx[:500]); foto("02-el-que-cerro")

    # ── El asistente contesta de las fechas que se le dicen ──
    def pregunta(q): ir("dictado"); pg.get_by_label("Mensaje", exact=True).fill(q); pg.get_by_role("button", name="Mandar").click(); pg.wait_for_timeout(900); return pg.locator(".msj-burbuja.asistente").last.inner_text()
    r = pregunta("¿Cuánto gastamos el año pasado?"); caso("el año pasado es 2026, no estos dos días", "En todo 2026 fueron $4,700" in r, r)
    r = pregunta("¿Cuánto gastamos esta semana?"); caso("esta semana cruza el año", "$950" in r and "del lunes 28 al sábado 2" in r, r); r = pregunta("¿Cuánto vendimos en diciembre?"); caso("diciembre es el que acaba de pasar", "En diciembre de 2026 fueron $1,000" in r, r)
    r = pregunta("¿Cómo vamos?"); caso("cómo vamos trae el año que empieza y el que cerró", "En lo que va de 2027" in r and "En todo 2026" in r and "A favor: $86,300" in r, r); foto("03-asistente")

    r = pregunta("¿Cómo vamos con el chile?"); caso("de un cultivo contesta su ciclo, no todo el rancho, y no dice que ganó si no hay costo registrado", "Chile 2026" in r and "$90,000" in r and "no hay nada registrado" in r and "A favor" not in r and "$86,300" not in r, r)

    # ── La semana de pago, y qué hay en la tierra ──
    ir("nomina"); tx = texto(); caso("la semana de pago va del 28 de diciembre al 3 de enero y pregunta por el Año Nuevo", "del 28 dic 2026 al 3 ene 2027" in tx and "Año Nuevo" in tx, tx[:700]); foto("04-semana-de-pago")
    ir("cosechas"); tx = texto(); caso("Cosechas dice lo que está sembrado, no lo que quedó anotado en la ficha", "Ajo" in tx and "En descanso" not in tx, tx[:500])

    # ── Lo que se cancela a las 8 de la noche es de hoy ──
    ir("contabilidad"); pg.locator(".tab-pill", has_text="Egresos").first.click(); pg.wait_for_timeout(500); tx = texto()
    caso("Finanzas abre en el mismo periodo que se escogió en el inicio, y dice sus fechas", "del jueves 1 de enero al jueves 31 de diciembre de 2026" in tx and "Focos" not in tx and "Luz del pozo" in tx, tx[:600])
    pg.locator("select:has(option[value='anio_pasado'])").first.select_option(value="anio"); pg.wait_for_timeout(400)
    pg.locator(".card, .list-row, div", has_text="Focos").last.locator("xpath=ancestor-or-self::*[.//button[starts-with(@aria-label,'Cancelar')]][1]").locator("button[aria-label^='Cancelar']").first.click(); pg.wait_for_timeout(700); tx = texto()
    caso("dice que se canceló hoy 2, aunque en la nube se guarde con la hora de Londres (día 3)", "Cancelado por LUIS DE PRUEBA el 2 ene 2027" in tx, tx[:900]); foto("05-cancelado-en-la-noche")
    for _ in range(60):
        pg.wait_for_timeout(500)
        if pg.evaluate(COLA) == 0: break
    e3 = t["egresos"]["e3"]; en = str({**(e3.get("datos") or {}), **e3}.get("canceladoEn") or ""); caso("la hora guardada no se tocó", en.startswith("2027-01-03T02:"), e3)
    ir("home"); a = cifra("anio"); caso("y deja de contar en su año", "Egresos $0" in a, a); caso("ninguna pantalla tronó y la nube no rechazó nada", not errs and not nube.rechazos and not nube.ocupados, [errs[:3], nube.detalle[:3]]); b.close()
print(f"\n{sum(res)} de {len(res)}"); sys.exit(0 if all(res) else 1)

"""AUDITORÍA FUNCIONAL · LA CUENTA DE LOS SOCIOS CON EL RANCHO (hoja 64; Luis, 10 dic). Nombres e importes inventados.
Con cuentas, como una persona, 390 px, nube de imitación que niega lo que niega la base (hoja 64 aplicada).
La administración da de alta los sueldos de la semana (lunes), descuenta con motivo, y el sábado la app le pregunta en el
inicio si ya se pagó a cada quien; contesta con un toque y lo pagado queda sellado. Se paga una parte desde la pantalla y
se cancela con motivo. Dirección ve todo y no registra pagos. El agrónomo no ve nada hasta que se le otorga el permiso, y
entonces ve sin registrar. Al encargado no le llega ningún hecho de la cuenta. El sueldo es gasto general.
Uso:  VITE_SUPABASE_URL=http://localhost:5199 VITE_SUPABASE_ANON_KEY=prueba npx vite --port 5174 &
      python3 pruebas/auditoria_socios_navegador.py"""
import sys as _sys, pathlib as _pl; _sys.path.insert(0, str(_pl.Path(__file__).parent / "apoyo")); import dialogos as _preguntas
import datetime, os, pathlib, sys
sys.path.insert(0, str(pathlib.Path(__file__).parent / "apoyo")); import nube_entera as N
from playwright.sync_api import sync_playwright
URL = "http://localhost:5174/"; LUNES = "2026-12-14"
res = []
def caso(n, ok, det=""): res.append(bool(ok)); print(("PASA  " if ok else "FALLA ") + n + (" — " + str(det)[:900].replace("\n", " | ") if det and not ok else ""), flush=True)
plano = lambda t: t.replace("\n", " | ")
ADM = N.cuenta(1, "admin@prueba.invalid", "ADMIN DE PRUEBA", "superadmin"); DIR = N.cuenta(3, "direccion@prueba.invalid", "DIRECCION DE PRUEBA", "dueno")
AGR = N.cuenta(5, "agronomo@prueba.invalid", "AGRONOMO DE PRUEBA", "agronomo"); ENC = N.cuenta(2, "encargado@prueba.invalid", "ENCARGADO DE PRUEBA", "encargado")
nube = N.Nube([ADM, DIR, AGR, ENC]); E = {"_espacio": "localhost"}; V = "2026-11-01T00:00:00Z"; t = nube.t
t["ranchos"] = {"r1": {"id": "r1", "nombre": "RANCHO INVENTADO", "datos": {**E}, "actualizado": V}}
t["parcelas"] = {"p1": {"id": "p1", "nombre": "PARCELA UNO", "rancho_id": "r1", "cultivo": "Ajo", "datos": {"hectareas": 3, **E}, "actualizado": V}}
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
def ver_menu(pg):
    pg.get_by_role("button", name="Menú").first.click(); pg.wait_for_timeout(500)
    pg.get_by_label("Buscar una pantalla").fill("sueldos"); pg.wait_for_timeout(400); tx = cuerpo(pg)
    pg.get_by_role("button", name="Cerrar").first.click(); pg.wait_for_timeout(300); return tx
de_tipo = lambda tp: [r for r in t.get("eventos", {}).values() if r.get("tipo") == tp]
datos = lambda r: (r.get("datos") or {}).get("datos") or {}
tarjeta = lambda pg, nombre: pg.locator(f"[aria-label='Cuenta de {nombre}']")

with sync_playwright() as p:
    b = p.chromium.launch(); errs = []
    reloj = {"ms": None}
    def tic(): reloj["ms"] += 40; return datetime.datetime.fromtimestamp(reloj["ms"] / 1000, datetime.timezone.utc)
    nube.reloj = lambda: tic() if reloj["ms"] else datetime.datetime.now(datetime.timezone.utc)
    def hora(pg): reloj["ms"] = max(reloj["ms"] or 0, pg.evaluate("() => Date.now()"))
    manejador = lambda d: d.accept("se capturó dos veces") if d.type == "prompt" else d.accept()
    def aparato(cuenta, dia=LUNES, hh="08:00"):
        ctx = b.new_context(viewport={"width": 390, "height": 820}, timezone_id="America/Mexico_City", service_workers="block")
        ctx.route("**/*", lambda r: r.continue_() if "localhost" in r.request.url else r.abort()); ctx.route(N.NUBE + "/**", nube)
        pg = ctx.new_page(); pg.dialogos = []
        pg.on("pageerror", lambda e: errs.append(str(e) + " @ " + (e.stack or "")[:300])); pg.on("dialog", lambda d: (pg.dialogos.append(d.message), manejador(d))); _preguntas.conectar(pg, lambda d: (pg.dialogos.append(d.message), manejador(d)))
        pg.expose_function("avisoDeLaApp", lambda m: pg.dialogos.append(m)); pg.add_init_script("addEventListener('agro:aviso', e => window.avisoDeLaApp && window.avisoDeLaApp(e.detail))")
        pg.clock.install(time=f"{dia}T{hh}:00-06:00"); pg.goto(URL); pg.wait_for_selector("#root > *", state="attached"); pg.wait_for_timeout(1500); hora(pg)
        pg.get_by_placeholder("Tu correo o tu PIN").fill(cuenta["correo"]); pg.get_by_placeholder("Contraseña", exact=True).fill("contrasena-larga-1"); pg.get_by_role("button", name="Entrar").click()
        for _ in range(30):
            pg.wait_for_timeout(300)
            if pg.locator(".login-bg").count() == 0: break
        pg.wait_for_timeout(2500); return pg
    def ir(pg, pagina): pg.evaluate("p => window.__agroIr(p)", "home"); pg.wait_for_timeout(250); pg.evaluate("p => window.__agroIr(p)", pagina); pg.wait_for_timeout(900); cierra_tutorial(pg)
    def alta(pg, nombre, monto):
        pg.get_by_role("button", name="Dar de alta el sueldo de un socio").or_(pg.get_by_role("button", name="Agregar a alguien más")).first.click(); pg.wait_for_timeout(250)
        pg.get_by_label("Nombre del socio").fill(nombre); pg.get_by_label("Sueldo por semana").fill(str(monto))
        pg.get_by_label("Desde qué semana").select_option(LUNES); pg.get_by_role("button", name="Guardar el sueldo").click(); pg.wait_for_timeout(500)

    # ══ 1. Lunes: la administración da de alta los sueldos ══
    A = aparato(ADM)
    m = ver_menu(A); caso("la administración encuentra la cuenta de los socios en el menú", "Cuenta de los socios" in m, m[-600:])
    ir(A, "cuenta-socios")
    for nombre, monto in (("Socio Uno", 5000), ("Socio Dos", 6000), ("Socio Tres", 3000)): alta(A, nombre, monto)
    tx = cuerpo(A)
    caso("quedan los tres, al corriente: la semana todavía no genera (su sábado no llega)", all(tarjeta(A, n).count() == 1 for n in ("Socio Uno", "Socio Dos", "Socio Tres")) and tx.count("Al corriente") == 3, tx)
    caso("dice cuándo genera la semana en curso", "genera $5,000 el sábado 19" in tx, tx)
    # Un sueldo que no empieza en lunes no se puede ni escoger; uno repetido se dice.
    A.get_by_role("button", name="Agregar a alguien más").click(); A.get_by_label("Nombre del socio").fill("Socio Uno"); A.get_by_label("Sueldo por semana").fill("5000")
    A.get_by_label("Desde qué semana").select_option(LUNES); A.get_by_role("button", name="Guardar el sueldo").click(); A.wait_for_timeout(300)
    caso("el mismo sueldo otra vez no se guarda y dice por qué", "ya gana" in cuerpo(A), cuerpo(A))
    A.get_by_role("button", name="No", exact=True).click(); A.wait_for_timeout(200)

    # Un descuento de la semana en curso, con su motivo.
    tarjeta(A, "Socio Uno").get_by_role("button", name="Descontar").click(); A.wait_for_timeout(250)
    A.get_by_label("Importe del descuento").fill("1250"); A.get_by_role("button", name="Guardar el descuento").click(); A.wait_for_timeout(250)
    caso("un descuento sin motivo no se guarda", "Falta el motivo" in cuerpo(A), cuerpo(A))
    A.get_by_label("Motivo del descuento").fill("no vino el lunes sin avisar"); A.get_by_role("button", name="Guardar el descuento").click(); A.wait_for_timeout(500)
    caso("con motivo se guarda, y la semana ya dice que genera menos", "genera $3,750" in cuerpo(A), cuerpo(A))
    caso("todo subió y la base lo autorizó (sueldos y descuento sellados)", subio(A) and all(r.get("validacion") == "autorizado" for r in de_tipo("socio_sueldo") + de_tipo("socio_descuento")) and len(de_tipo("socio_sueldo")) == 3, [r.get("validacion") for r in de_tipo("socio_sueldo")])

    # ══ 2. Sábado: la app pregunta en el inicio ══
    A.clock.fast_forward(5 * 24 * 3600 * 1000 + 3 * 3600 * 1000); A.wait_for_timeout(400); hora(A); A.reload(); A.wait_for_selector("#root > *", state="attached"); A.wait_for_timeout(3500)
    A.evaluate("p => window.__agroIr(p)", "home"); A.wait_for_timeout(900)
    pleg = A.locator("button.preg-plegada")
    if pleg.count(): pleg.first.click(); A.wait_for_timeout(300)
    preg = A.locator("[aria-label='AgroGestión te pregunta']")
    tx = plano(preg.inner_text()) if preg.count() else ""
    caso("el sábado el inicio pregunta si ya se pagó la semana del que más gana", "¿Ya se le pagó a Socio Dos su semana" in tx and "$6,000" in tx, tx)
    A.get_by_role("button", name="Sí, completa, por transferencia").click(); A.wait_for_timeout(500)
    tx = plano(preg.inner_text())
    caso("un toque lo deja anotado y pasa al siguiente", "se le pagaron $6,000 a Socio Dos" in tx and "Socio Uno" in tx, tx)
    A.get_by_role("button", name="Sólo una parte").click(); A.get_by_label("Cuánto se le entregó a Socio Uno").fill("3000"); A.get_by_role("button", name="Guardar").first.click(); A.wait_for_timeout(500)
    caso("una parte también se anota", any(datos(r).get("monto") == 3000 for r in de_tipo("socio_pago")) or subio(A) and any(datos(r).get("monto") == 3000 for r in de_tipo("socio_pago")))
    A.get_by_role("button", name="Todavía no").first.click(); A.wait_for_timeout(300)
    caso("los pagos contestados subieron sellados, como transferencia el del primero", subio(A) and sorted((datos(r).get("nombre"), datos(r).get("monto"), datos(r).get("medio"), r.get("validacion")) for r in de_tipo("socio_pago")) == [("Socio Dos", 6000, "transferencia", "autorizado"), ("Socio Uno", 3000, "efectivo", "autorizado")], [(datos(r), r.get("validacion")) for r in de_tipo("socio_pago")])

    # ══ 3. En la pantalla: pagar una parte al tercero, ver lo que se debe, cancelar con motivo ══
    ir(A, "cuenta-socios")
    tarjeta(A, "Socio Tres").get_by_role("button", name="Registrar un pago").click(); A.wait_for_timeout(250)
    caso("el pago propone lo que falta de su semana", A.get_by_label("Importe del pago").input_value() == "3000")
    A.get_by_label("Importe del pago").fill("2000"); A.get_by_role("button", name="Guardar el pago").click(); A.wait_for_timeout(500)
    tx = cuerpo(A)
    caso("cada quien con lo que se le debe: uno al corriente, otro 750, otro 1,000", "Al corriente" in plano(tarjeta(A, "Socio Dos").inner_text()) and "Se le debe $750" in plano(tarjeta(A, "Socio Uno").inner_text()) and "Se le debe $1,000" in plano(tarjeta(A, "Socio Tres").inner_text()), tx)
    caso("el total que se les debe", "$1,750" in plano(A.get_by_label("Total que se les debe").inner_text()))
    tarjeta(A, "Socio Tres").get_by_role("button", name="Ver detalle").click(); A.wait_for_timeout(250)
    A.get_by_role("button", name=f"Cancelar el pago del 2026-12-19").first.click(); A.wait_for_timeout(600)
    caso("cancelar un pago pide el porqué y lo deja de contar", "Se le debe $3,000" in plano(tarjeta(A, "Socio Tres").inner_text()) and subio(A) and any(r.get("estado") == "cancelado" for r in de_tipo("socio_pago")), plano(tarjeta(A, "Socio Tres").inner_text()))

    # El sueldo es gasto general: en los indirectos de la app, fuera de producción, y en el flujo cuando se paga.
    d = A.evaluate("() => { const i = window.__agroDatos.indirectos; return { gen: (i.noProduccion || []).filter(x => x.fuente === 'socios').map(x => x.monto), partes: (i.partes || []).filter(x => x.fuente === 'socios').length }; }")
    caso("los sueldos de la semana son gasto general (12,750) y no se cargan a ninguna parcela", d["gen"] == [12750] and d["partes"] == 0, d)
    fl = A.evaluate("() => window.__agroCuentas().flujo.meses.flatMap(m => Object.entries(m.detalle || {})).filter(([k]) => k === 'pagos_socios').map(([, v]) => v)")
    caso("lo pagado sale en el flujo como sueldos pagados a los socios (9,000)", fl == [9000], fl)

    # ══ 4. Dirección la ve y no registra ══
    D = aparato(DIR, "2026-12-19", "11:30")
    m = ver_menu(D); caso("Dirección la encuentra en su menú", "Cuenta de los socios" in m, m[-600:])
    ir(D, "cuenta-socios"); tx = cuerpo(D)
    caso("Dirección ve a los tres con lo mismo que la administración", "Se le debe $750" in tx and "Se le debe $3,000" in tx and "Al corriente" in tx, tx)
    caso("Dirección no tiene botones para pagar, descontar ni cambiar sueldos", D.get_by_role("button", name="Registrar un pago").count() == 0 and D.get_by_role("button", name="Descontar").count() == 0 and D.get_by_role("button", name="Cambiar sueldo").count() == 0)

    # ══ 5. El agrónomo y el encargado no reciben nada ══
    G = aparato(AGR, "2026-12-19", "11:40")
    ir(G, "cuenta-socios"); tx = cuerpo(G)
    caso("al agrónomo sin el permiso: la pantalla dice quién la ve y no enseña ninguna cifra", "Arranque → Cuentas" in tx and "$" not in tx, tx)
    caso("al teléfono del agrónomo no llegó ningún hecho de la cuenta", G.evaluate("() => (window.__agroDatos.eventos || []).filter(e => e.tipo.startsWith('socio_')).length") == 0)
    C = aparato(ENC, "2026-12-19", "11:45")
    caso("al teléfono del encargado tampoco, y no la tiene en el menú", C.evaluate("() => (window.__agroDatos.eventos || []).filter(e => e.tipo.startsWith('socio_')).length") == 0 and "Cuenta de los socios" not in ver_menu(C))
    r = C.evaluate("""async () => { const ev = { id: 'socio_pago-intruso', tipo: 'socio_pago', estado: 'vigente', fecha: '2026-12-19', cuando: new Date().toISOString(), capturado: new Date().toISOString(),
      quien: { id: 'x', nombre: 'ENCARGADO', rol: 'encargado' }, datos: { socioId: 'socio-socio-uno', nombre: 'Socio Uno', monto: 99, medio: 'efectivo' } }; window.__agro.add('eventos', ev); return true; }""")
    subio(C, 15)
    caso("un pago que el encargado intente subir por fuera la nube lo rechaza", "socio_pago-intruso" not in t.get("eventos", {}) and nube.rechazos and all(x == "eventos" for x in nube.rechazos), nube.rechazos[-3:])

    # ══ 6. Con el permiso otorgado, el agrónomo la ve y no registra ══
    nube.otorgados.setdefault(AGR["id"], []).append("ver_cuenta_socios")
    G.evaluate("() => localStorage.removeItem('agro_eventos_marca')"); G.reload(); G.wait_for_selector("#root > *", state="attached"); G.wait_for_timeout(5000)
    ir(G, "cuenta-socios")
    for _ in range(20):
        if "Se le debe" in cuerpo(G): break
        G.wait_for_timeout(1000); G.reload(); G.wait_for_selector("#root > *", state="attached"); G.wait_for_timeout(3500); ir(G, "cuenta-socios")
    tx = cuerpo(G)
    caso("con el permiso, el agrónomo ve la cuenta", "Se le debe $750" in tx, tx)
    caso("y no puede registrar nada", G.get_by_role("button", name="Registrar un pago").count() == 0 and G.get_by_role("button", name="Descontar").count() == 0)

    caso("ningún error en las pantallas", not errs, errs[:3])
    caso("la nube no rechazó nada fuera del intento del encargado", all(x == "eventos" for x in nube.rechazos), nube.rechazos)
    caso("ningún identificador ocupado", not nube.ocupados, nube.ocupados)
    b.close()
print(f"\n{sum(res)} de {len(res)}")
sys.exit(0 if all(res) else 1)

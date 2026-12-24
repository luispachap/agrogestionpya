"""AUDITORÍA FUNCIONAL · MAQUINARIA Y VEHÍCULOS COMO CENTROS DE COSTO (Luis y Migue, 23 dic): darlas de alta desde lo que ya
decía la raya, anotar descomposturas y arreglos, refacciones (gasto directo y caja chica), la mano de obra de quien la
arregló, las señales para decidir, el PDF, y que nada de eso cuente dos veces ni lo vea quien no ve dinero. Cuentas,
390 px, nube de imitación, datos inventados.
Uso:  VITE_SUPABASE_URL=http://localhost:5199 VITE_SUPABASE_ANON_KEY=prueba npx vite --port 5174 &
      python3 pruebas/auditoria_maquinas_navegador.py"""
import sys as _sys, pathlib as _pl; _sys.path.insert(0, str(_pl.Path(__file__).parent / "apoyo")); import dialogos as _preguntas
import datetime, os, pathlib, re, sys
import nube_entera as N
from playwright.sync_api import sync_playwright
URL = os.environ.get("URL", "http://localhost:5174/"); HOY = "2026-11-19"; FOTOS = os.environ.get("FOTOS")
MOTIVO = "motivo de prueba"
res = []
def caso(n, ok, det=""): res.append(bool(ok)); print(("PASA  " if ok else "FALLA ") + n + (" — " + str(det)[:900] if det and not ok else ""), flush=True)
plano = lambda t: t.replace("\n", " | ")
ADM = N.cuenta(1, "admin@prueba.invalid", "ADMIN DE PRUEBA", "superadmin")
nube = N.Nube([ADM]); E = {"_espacio": "localhost"}; V = "2026-11-01T00:00:00Z"; t = nube.t
ENC = N.cuenta(2, "enc@prueba.invalid", "ENCARGADO DE PRUEBA", "encargado"); DUE = N.cuenta(3, "dir@prueba.invalid", "DIRECCION DE PRUEBA", "dueno")
nube = N.Nube([ADM, ENC, DUE]); t = nube.t
t["ranchos"] = {"r1": {"id": "r1", "nombre": "RANCHO INVENTADO", "datos": E, "actualizado": V}}
t["parcelas"] = {"p1": {"id": "p1", "nombre": "PARCELA UNO", "rancho_id": "r1", "datos": {"hectareas": 2, "cultivo": "Ajo", **E}, "actualizado": V}}
H = [{"desde": "2026-01-01", "sueldo_dia": 400, "anterior": 400}]
t["trabajadores"] = {i: {"id": i, "nombre": n, "pin": pin, "datos": {"categoria": "jornalero", "sueldo_dia": 400, "historialSueldo": H, **E}, "actualizado": V} for i, n, pin in (("t-ana", "ANA INVENTADA", "4101"), ("t-beto", "BETO INVENTADO", "4102"))}
def dia(f, act): return {"clase": "raya", "hoja": "S1", "renglon": 5, "fecha": f, "contraparte": "x", "actividad": "GO1", "claves": ["GO1"], "escrito": {"actividad": act, "ubicacion": ""}, "cultivoEscrito": "", "observacion": ""}
LOTE = "ev-historicol-raya0001-aaaaaaa"
_d = {"docId": "doc1", "documento": "rayas.xlsx", "renglones": [{"clase": "raya_pago", "hoja": "S1", "renglon": 5, "contraparte": "PERSONA UNO", "monto": 1200, "semana": {"desde": "2026-06-01", "hasta": "2026-06-06"}, "fecha": "2026-06-06"}] + [dia(f"2026-06-0{i + 1}", a) for i, a in enumerate(["GO1 TRAC ALTO CON CAVINA", "GO1 TRC ALTO CON C", "GO1 TRAC ALTO", "GO1 RAM AZUL", "MECANICO", "GO1 MOLINO"])]}
_e = {"id": LOTE, "tipo": "historico_lote", "estado": "vigente", "cuando": "2026-11-01T12:00:00.000Z", "fecha": "2026-11-01", "capturado": "2026-11-01T12:00:00.000Z", "quien": {"id": ADM["id"], "nombre": "ADMIN DE PRUEBA", "rol": "admin"}, "origen": None, "relacion": None}
t["eventos"] = {LOTE: {"id": LOTE, "tipo": "historico_lote", "estado": "vigente", "cuando": _e["cuando"], "fecha": _e["fecha"], "datos": {**_e, "datos": _d, **E}, "actualizado": V}}
ir = lambda pg, p: (pg.evaluate("p => window.__agroIr(p)", "home"), pg.wait_for_timeout(250), pg.evaluate("p => window.__agroIr(p)", p), pg.wait_for_timeout(700))
cuerpo = lambda pg: plano(pg.locator("body").inner_text())
datos = lambda pg: pg.evaluate("() => window.__agroDatos")
evs = lambda pg, tipo: [e for e in datos(pg)["eventos"] if e["tipo"] == tipo]
COLA = "() => JSON.parse(localStorage.getItem('agro_cola_v8:localhost') || '[]').length"
def subio(pg, seg=40):
    for _ in range(seg * 2):
        pg.wait_for_timeout(500)
        if pg.evaluate(COLA) == 0: return True
    return False

with sync_playwright() as p:
    b = p.chromium.launch(); errs = []
    reloj = {"ms": None}
    def tic(): reloj["ms"] += 40; return datetime.datetime.fromtimestamp(reloj["ms"] / 1000, datetime.timezone.utc)
    nube.reloj = lambda: tic() if reloj["ms"] else datetime.datetime.now(datetime.timezone.utc)
    def hora(pg): reloj["ms"] = max(reloj["ms"] or 0, pg.evaluate("() => Date.now()"))
    def dialogo(d): d.accept(MOTIVO) if d.type == "prompt" else d.accept()
    def aparato(cuenta, hh="18:00", ancho=390):
        ctx = b.new_context(viewport={"width": ancho, "height": 820}, timezone_id="America/Mexico_City", service_workers="block")
        ctx.route("**/*", lambda r: r.continue_() if "localhost" in r.request.url else r.abort()); ctx.route(N.NUBE + "/**", nube)
        pg = ctx.new_page(); pg.on("pageerror", lambda e: errs.append(str(e) + " @ " + (e.stack or "")[:400])); pg.on("dialog", dialogo); _preguntas.conectar(pg, dialogo)
        pg.clock.install(time=f"{HOY}T{hh}:00-06:00"); pg.goto(URL); pg.wait_for_selector("#root > *", state="attached"); pg.wait_for_timeout(1500); hora(pg)
        pg.get_by_placeholder("Tu correo o tu PIN").fill(cuenta["correo"]); pg.get_by_placeholder("Contraseña", exact=True).fill("contrasena-larga-1"); pg.get_by_role("button", name="Entrar").click()
        for _ in range(30):
            pg.wait_for_timeout(300)
            if pg.locator(".login-bg").count() == 0: break
        pg.wait_for_timeout(2500); hora(pg); return pg
    def tabla(pg): ir(pg, "eldia"); pg.get_by_role("button", name="Por cortes").click(); pg.wait_for_timeout(600)
    celda = lambda pg, nom, corte: pg.get_by_label(re.compile(f"{nom}, {corte}:")).first.get_attribute("aria-label")
    opciones = lambda pg, etiqueta: pg.get_by_label(etiqueta).first.locator("option").all_inner_texts()

    A = aparato(ADM)
    foto = lambda pg, n: FOTOS and (pathlib.Path(FOTOS).mkdir(parents=True, exist_ok=True), pg.screenshot(path=f"{FOTOS}/{n}.png", full_page=True))
    boton = lambda pg, n, **k: pg.get_by_role("button", name=n, **k)
    maq = lambda pg, n: pg.get_by_label(f"Máquina {n}", exact=True)
    texto = lambda pg, n: plano(maq(pg, n).inner_text())
    total = lambda pg: round(sum(a.get("costoTotal") or 0 for a in datos(pg).get("actividadesContables", [])), 2)
    egresos = lambda pg: pg.evaluate("() => window.__agroCuentas().resultado.egresos")
    antes, egAntes = total(A), egresos(A)
    # ══ 1 · Lo que ya decía la raya ══
    ir(A, "maquinas"); caso("sin máquinas, avisa que las rayas ya traen cuatro con su mano de obra", "4 máquinas que no están" in cuerpo(A) and "$1,000" in cuerpo(A), cuerpo(A)[:900])
    boton(A, re.compile("Verlas y darlas de alta")).click(); A.wait_for_timeout(300)
    caso("junta lo escrito de varias maneras y dice cuántos días", "2 días de reparación" in plano(A.get_by_label("De la raya: Tractor alto con cabina").inner_text()) and "$400" in A.get_by_label("De la raya: Tractor alto con cabina").inner_text(), cuerpo(A)[:900])
    caso("lo que sólo dice mecánico no se le carga a ninguna, y lo dice", "sin decir cuál" in cuerpo(A) and "$200" in cuerpo(A))
    foto(A, "01-raya")
    A.get_by_label("Qué es Molino").select_option("no"); A.get_by_label("Qué es Tractor alto", exact=True).select_option("despues")
    boton(A, "Guardar", exact=True).click(); A.wait_for_timeout(700)
    M = {m["nombre"]: m for m in datos(A)["maquinaria"]}
    caso("da de alta las dos marcadas con su tipo; la que no es máquina no entra", sorted(M) == ["Ram azul", "Tractor alto con cabina"] and M["Ram azul"]["tipo"] == "vehiculo", list(M))
    caso("cada una arranca con su mano de obra de reparación", "$400" in texto(A, "Tractor alto con cabina") and "Reparada 1 vez" in texto(A, "Tractor alto con cabina") and "$200" in texto(A, "Ram azul"), texto(A, "Tractor alto con cabina"))
    boton(A, re.compile("^De la raya")).click(); A.wait_for_timeout(200)
    A.get_by_label("Qué es Tractor alto", exact=True).select_option(label="Es: Tractor alto con cabina"); boton(A, "Guardar", exact=True).click(); A.wait_for_timeout(500)
    caso("la dudosa se liga después a la que ya estaba", "$600" in texto(A, "Tractor alto con cabina"), texto(A, "Tractor alto con cabina"))
    caso("decir de qué máquina fue no cambia ningún costo del rancho", total(A) == antes and egresos(A) == egAntes, [antes, total(A)])
    # ══ 2 · Descomposturas ══
    boton(A, "Se descompuso Ram azul").click(); A.wait_for_timeout(200)
    A.locator(".captura").get_by_role("button", name="Guardar", exact=True).click(); A.wait_for_timeout(200)
    caso("no se guarda sin decir qué le pasó", len(evs(A, "descompostura")) == 0)
    A.locator(".avisos-app button, .aviso-app button").first.click() if A.locator(".avisos-app button, .aviso-app button").count() else None
    A.locator("#mq-falla").fill("no prende"); A.locator("#mq-dia").fill("2026-11-10"); A.locator(".captura").get_by_role("button", name="Guardar", exact=True).click(); A.wait_for_timeout(500)
    caso("queda descompuesta, con su día y su falla, y sube al principio", "Descompuesta desde el" in texto(A, "Ram azul") and "no prende" in texto(A, "Ram azul") and "10 días parada" in texto(A, "Ram azul") and A.locator("[aria-label^='Máquina ']").first.get_attribute("aria-label") == "Máquina Ram azul", texto(A, "Ram azul"))
    ir(A, "home"); boton(A, re.compile("avisos? más")).click() if boton(A, re.compile("avisos? más")).count() else None; A.wait_for_timeout(300)
    caso("el inicio avisa que está descompuesta y cuántos días lleva", "Descompuesta: Ram azul" in cuerpo(A) and "lleva 9 días" in cuerpo(A), cuerpo(A)[:900])
    ir(A, "maquinas"); boton(A, "Ya quedó Ram azul").click(); A.wait_for_timeout(200)
    A.locator("#mq-dia").fill("2026-11-18"); A.locator("#mq-hizo").fill("batería nueva"); A.locator(".captura").get_by_role("button", name="Ya quedó", exact=True).click(); A.wait_for_timeout(500)
    caso("ya quedó: deja de salir descompuesta y se quedan sus 8 días parada", "Descompuesta" not in texto(A, "Ram azul") and "8 días parada" in texto(A, "Ram azul"), texto(A, "Ram azul"))
    # ══ 3 · Refacciones, y las señales ══
    boton(A, "Ver todo de Ram azul").click(); boton(A, "Cambiar los datos de Ram azul").click(); A.wait_for_timeout(200)
    A.locator("#mq-rep").fill("4000"); A.locator(".captura").get_by_role("button", name="Guardar", exact=True).click(); A.wait_for_timeout(400)
    boton(A, "Anotar refacción o taller de Ram azul").click(); A.locator("#mq-conc").fill("Batería"); A.locator("#mq-monto").fill("2000"); boton(A, "Guardar el gasto").click(); A.wait_for_timeout(500)
    caso("la refacción se carga a su máquina y al resultado del rancho, una sola vez", "$2,200" in texto(A, "Ram azul") and "Reparada 2 veces" in texto(A, "Ram azul") and egresos(A) == egAntes + 2000, [texto(A, "Ram azul"), egAntes, egresos(A)])
    caso("avisa que conviene revisarla, con su cuenta", "Conviene revisar si se cambia" in texto(A, "Ram azul") and "55% de lo que cuesta reponerla" in texto(A, "Ram azul"), texto(A, "Ram azul"))
    ir(A, "caja"); boton(A, "+ Movimiento").click(); A.get_by_text("Salió dinero").click(); c = A.locator(".captura")
    c.locator("input[type=number]").first.fill("300"); c.get_by_placeholder(re.compile("Compra de diésel")).fill("Balero"); A.get_by_label("Qué fue esta salida").select_option("gasto_maquina"); A.get_by_label("De qué máquina").select_option(label="Tractor alto con cabina"); boton(A, "Guardar movimiento").click(); A.wait_for_timeout(500)
    ir(A, "maquinas"); boton(A, "Todo", exact=True).click(); A.wait_for_timeout(300)
    caso("lo pagado de caja chica también llega a su máquina, una vez", "$900" in texto(A, "Tractor alto con cabina") and egresos(A) == egAntes + 2300, [texto(A, "Tractor alto con cabina"), egresos(A)])
    # ══ 4 · Quien la arregló, desde la tabla del día ══
    ir(A, "eldia"); boton(A, "Por cortes").click(); A.wait_for_timeout(600)
    A.get_by_label("Agregar a alguien a este día").select_option(label="ANA INVENTADA"); A.wait_for_timeout(300)
    A.get_by_label("Parcela del pincel nuevo").select_option(label="Tractor alto con cabina"); A.get_by_label("Actividad del pincel nuevo").select_option("Reparar la máquina")
    caso("al reparar no pregunta para qué parcela es", A.get_by_label("Para qué parcela es").count() == 0)
    boton(A, "+ Pincel nuevo").click(); A.wait_for_timeout(300)
    A.get_by_label("Pintar el día de ANA INVENTADA").click(); A.wait_for_timeout(500); boton(A, "Ponerle entrada y salida por lo pintado").click(); A.wait_for_timeout(700)
    ir(A, "maquinas"); boton(A, "Ver todo de Tractor alto con cabina").click(); A.wait_for_timeout(300); tx = texto(A, "Tractor alto con cabina")
    caso("su día va a mano de obra de reparación, no a operador ni a días de trabajo", "Reparar la máquina" in tx and "Operador" not in tx and "sin días de trabajo registrados" in tx and "Mano de obra de reparación | $960" in tx, tx)
    foto(A, "02-maquinas")
    # ══ 4b · Dicho al asistente ══
    ir(A, "chat"); conv = A.locator(".msj-conv", has_text="AgroGestión"); conv.first.click(); A.wait_for_timeout(600)
    antesG = egresos(A)
    A.locator("textarea, input[placeholder*='mensaje' i]").last.fill("Se descompuso el tractor alto con cabina."); boton(A, "Mandar").click(); A.wait_for_timeout(1200); foto(A, "05-asistente")
    g = boton(A, "Guardar Descompostura de Tractor alto con cabina")
    caso("al asistente se le dice que se descompuso y propone anotarlo en ESA máquina, no como un aviso suelto", g.count() == 1 and "queda en Maquinaria y vehículos" in cuerpo(A), cuerpo(A)[-900:])
    if g.count(): g.last.click(); A.wait_for_timeout(900)
    A.locator("textarea, input[placeholder*='mensaje' i]").last.fill("Compré un balero para el tractor alto en 350 pesos."); boton(A, "Mandar").click(); A.wait_for_timeout(1200)
    g = boton(A, re.compile("Guardar Gasto de \\$350.* para Tractor alto con cabina"))
    caso("y una refacción dicha se propone en la cuenta de su máquina", g.count() == 1 and "en la cuenta de Tractor alto con cabina" in cuerpo(A), cuerpo(A)[-900:])
    if g.count(): g.last.click(); A.wait_for_timeout(900)
    d = [e for e in evs(A, "descompostura") if e["datos"].get("origen")]; eg = [e for e in datos(A)["egresos"] if e.get("monto") == 350]
    caso("quedan una descompostura y un gasto, cada uno en su máquina y con el mensaje de donde salió", len(d) == 1 and len(eg) == 1 and eg[0]["vehiculoId"] == d[0]["datos"]["maquinaId"] and eg[0]["categoria"] == "refacciones" and egresos(A) == antesG + 350, [d[:1], eg[:1], antesG, egresos(A)])
    ir(A, "maquinas"); caso("y la máquina sale descompuesta", "Descompuesta desde" in texto(A, "Tractor alto con cabina"), texto(A, "Tractor alto con cabina"))
    boton(A, "Ya quedó Tractor alto con cabina").click(); A.wait_for_timeout(200); A.locator(".captura").get_by_role("button", name="Ya quedó", exact=True).click(); A.wait_for_timeout(500)
    # ══ 5 · El PDF, y el teléfono angosto ══
    boton(A, re.compile("PDF")).first.click(); A.wait_for_timeout(500); h = plano(A.locator(".hoja-pdf").inner_text()).lower()
    caso("el PDF trae las dos tablas y las que conviene revisar", "lo que costó cada una" in h and "qué tanto falla" in h and "conviene revisar" in h and "ram azul | " not in h.split("ram azul")[0] and "$3,810" in h, h[:900]); foto(A, "03-pdf")
    boton(A, "‹ Regresar").click(); A.set_viewport_size({"width": 309, "height": 700}); A.wait_for_timeout(300)
    caso("cabe en el teléfono angosto", A.evaluate("() => document.documentElement.scrollWidth - innerWidth") <= 1, A.evaluate("() => document.documentElement.scrollWidth - innerWidth")); foto(A, "04-angosto"); A.set_viewport_size({"width": 390, "height": 820})
    caso("todo subió y la base no rechazó nada", subio(A) and not nube.ocupados, nube.ocupados[:2])
    # ══ 6 · Los demás perfiles ══
    B = aparato(ENC, "18:30"); ir(B, "maquinas")
    caso("el encargado ve las máquinas y puede decir que se descompuso, sin ver importes", maq(B, "Ram azul").count() == 1 and boton(B, "Se descompuso Ram azul").count() == 1 and "$" not in cuerpo(B).split("Maquinaria y vehículos", 1)[1] and boton(B, "Anotar refacción o taller de Ram azul").count() == 0, cuerpo(B)[:900])
    boton(B, "Registrar", exact=True).last.click(); B.wait_for_timeout(300); boton(B, re.compile("Se descompuso una máquina")).last.click(); B.wait_for_timeout(500)
    B.locator("#mq-cual").select_option(label="Tractor alto con cabina"); B.locator("#mq-falla").fill("tira aceite"); boton(B, "Sí, pero falla").click(); B.locator(".captura").get_by_role("button", name="Guardar", exact=True).click(); B.wait_for_timeout(500)
    caso("desde el botón de registrar anota una falla que no la para", "Con falla desde el" in texto(B, "Tractor alto con cabina") and "Reparada 2 veces · 1 día parada" in texto(B, "Tractor alto con cabina") and subio(B), texto(B, "Tractor alto con cabina"))
    D = aparato(DUE, "18:40"); ir(D, "maquinas")
    caso("Dirección ve los costos y las señales, y no captura", "Conviene revisar" in texto(D, "Ram azul") and "$2,200" in texto(D, "Ram azul") and boton(D, "Se descompuso Ram azul").count() == 0 and boton(D, "+ Nueva").count() == 0, cuerpo(D)[:900])
    # ══ 7 · La que se dio de alta por error y la que ya no tienen ══
    ir(A, "maquinas"); boton(A, "+ Nueva").click(); A.locator("#mq-nombre").fill("Dada por error"); A.locator(".captura").get_by_role("button", name="Guardar", exact=True).click(); A.wait_for_timeout(500)
    datosDe = lambda pg, n: (boton(pg, f"Ver todo de {n}").click(), pg.wait_for_timeout(200), boton(pg, f"Cambiar los datos de {n}").click(), pg.wait_for_timeout(300))
    datosDe(A, "Dada por error"); q = boton(A, "Quitarla: se dio de alta por error"); hay = q.count(); q.click(); A.wait_for_timeout(700)
    caso("la que se dio de alta por error se quita: no tiene nada registrado", hay == 1 and maq(A, "Dada por error").count() == 0 and "Dada por error" not in [m["nombre"] for m in datos(A)["maquinaria"]], cuerpo(A)[:500])
    e0 = egresos(A); datosDe(A, "Ram azul"); A.get_by_text("Más datos (opcional)").click(); foto(A, "05-datos"); solo = boton(A, "Ya no la tenemos").count() == 1 and boton(A, "Quitarla: se dio de alta por error").count() == 0; boton(A, "Ya no la tenemos").click(); A.wait_for_timeout(700)
    ido = plano(A.get_by_label("Las que ya no están").inner_text()); foto(A, "06-ya-no-estan")
    caso("la que ya tiene lo suyo no se borra: queda en las que ya no están, con lo que costó y por qué, y el costo del rancho no cambia", solo and "Ram azul" in ido and MOTIVO in ido and "$2,200" in ido and maq(A, "Ram azul").count() == 0 and egresos(A) == e0, ido)
    boton(A, "Se descompuso una máquina").click(); A.wait_for_timeout(200); ops = A.locator("#mq-cual option").all_inner_texts()
    ir(A, "eldia"); caso("y ya no sale para escoger", "Ram azul" not in ops and "Tractor alto con cabina" in ops and "Ram azul" not in A.locator("body").inner_html(), ops)
    ir(A, "maquinas"); boton(A, "Regresar Ram azul a la lista").click(); A.wait_for_timeout(500); caso("si regresa, vuelve a la lista con su cuenta", maq(A, "Ram azul").count() == 1 and "$2,200" in texto(A, "Ram azul") and subio(A), cuerpo(A)[:500])
    caso("ninguna pantalla tronó", not errs, errs[:2])
    b.close()
print(f"\n{sum(res)}/{len(res)} pasan"); sys.exit(0 if all(res) else 1)

"""AUDITORÍA FUNCIONAL · LA SALIDA POR BÁSCULA DE CUALQUIER CULTIVO (Luis, 7 dic). Lo que sale al camión: cargado y vacío
con la foto del ticket (o del papel a mano), quién verificó, cuánto de cada categoría y su precio si ya se sabe, lo
pactado. La estadística por categoría con su precio promedio. Con cuentas, 390 px, nube de imitación, recarga y otro perfil.
Uso:  VITE_SUPABASE_URL=http://localhost:5199 VITE_SUPABASE_ANON_KEY=prueba npx vite --port 5174 &
      python3 pruebas/auditoria_salidas_navegador.py"""
import sys as _sys, pathlib as _pl; _sys.path.insert(0, str(_pl.Path(__file__).parent / "apoyo")); import dialogos as _preguntas
import pathlib, sys, tempfile
sys.path.insert(0, str(pathlib.Path(__file__).parent / "apoyo")); import nube_entera as N
from playwright.sync_api import sync_playwright
URL = "http://localhost:5174/"; HOY = "2026-12-08"
res = []
def caso(n, ok, det=""): res.append(bool(ok)); print(("PASA  " if ok else "FALLA ") + n + (" — " + str(det)[:700] if det and not ok else ""), flush=True)
ADM = N.cuenta(1, "admin@prueba.invalid", "ADMIN DE PRUEBA", "superadmin"); DIR = N.cuenta(3, "direccion@prueba.invalid", "DIRECCION DE PRUEBA", "dueno")
nube = N.Nube([ADM, DIR]); E = {"_espacio": "localhost"}; V = "2026-11-01T00:00:00Z"; t = nube.t
t["ranchos"] = {"r1": {"id": "r1", "nombre": "RANCHO INVENTADO", "datos": E, "actualizado": V}}
t["parcelas"] = {"p1": {"id": "p1", "nombre": "PARCELA UNO", "rancho_id": "r1", "cultivo": "Chile", "datos": {"hectareas": 3, "emoji": "🌶️", **E}, "actualizado": V}}
t["cultivos"] = {"cul_chile": {"id": "cul_chile", "nombre": "Chile", "datos": {"emoji": "🌶️", "duracionDias": 180, "unidadCosecha": "kg", "fenologia": [], "variedades": [], **E}, "actualizado": V}}
t["trabajadores"] = {"t-ana": {"id": "t-ana", "nombre": "ANA INVENTADA", "pin": "4101", "datos": {"categoria": "jornalero", "sueldo_dia": 400, **E}, "actualizado": V}}
F = pathlib.Path(tempfile.mkdtemp()); FOTO = F / "ticket.jpg"; FOTO.write_bytes(bytes.fromhex("ffd8ffe000104a46494600010100000100010000ffdb004300") + bytes(6000) + bytes.fromhex("ffd9"))
ir = lambda pg, p: (pg.evaluate("p => window.__agroIr(p)", "home"), pg.wait_for_timeout(250), pg.evaluate("p => window.__agroIr(p)", p), pg.wait_for_timeout(900))
tab = lambda pg, n: (pg.locator(".tab-pill", has_text=n).first.click(), pg.wait_for_timeout(400))
salidas_nube = lambda: [r for r in t.get("eventos", {}).values() if r.get("tipo") == "salida_bascula"]
ev = lambda r: (r.get("datos") or {}).get("datos") or {}          # en la nube, el evento va entero en la columna datos
PREGUNTAS = []          # lo que la app va preguntando
COLA = "() => JSON.parse(localStorage.getItem('agro_cola_v8:localhost') || '[]').length"
def subio(pg):
    for _ in range(60):
        pg.wait_for_timeout(500)
        if pg.evaluate(COLA) == 0: return True
    return False

with sync_playwright() as p:
    b = p.chromium.launch(); errs = []
    def aparato(cuenta):
        ctx = b.new_context(viewport={"width": 390, "height": 820}, timezone_id="America/Mexico_City", service_workers="block")
        ctx.route("**/*", lambda r: r.continue_() if "localhost" in r.request.url else r.abort()); ctx.route(N.NUBE + "/**", nube)
        pg = ctx.new_page(); pg.on("pageerror", lambda e: errs.append(str(e))); pg.on("dialog", lambda d: d.accept("Se capturó dos veces") if d.type == "prompt" else d.accept()); _preguntas.conectar(pg, lambda d: (PREGUNTAS.append(d.message), d.accept("Se capturó dos veces") if d.type == "prompt" else d.accept()))
        pg.clock.install(time=f"{HOY}T16:00:00-06:00"); pg.goto(URL); pg.wait_for_selector("#root > *", state="attached"); pg.wait_for_timeout(1500)
        pg.get_by_placeholder("Tu correo o tu PIN").fill(cuenta["correo"]); pg.get_by_placeholder("Contraseña", exact=True).fill("contrasena-larga-1"); pg.get_by_role("button", name="Entrar").click()
        for _ in range(30):
            pg.wait_for_timeout(300)
            if pg.locator(".login-bg").count() == 0: break
        pg.wait_for_timeout(3000); return pg

    A = aparato(ADM)
    ir(A, "salidas")
    A.get_by_label("Parcela", exact=True).select_option("p1"); A.wait_for_timeout(300)
    caso("al escoger la parcela, el cultivo sale solo (Chile) con sus categorías de siempre", A.get_by_label("Cultivo", exact=True).input_value() == "Chile" and A.get_by_label("Pintos: kilos").count() == 1 and A.get_by_label("Primera: kilos").count() == 1)
    A.get_by_label("Pesada 1: cargado").fill("8000"); A.get_by_label("Pesada 1: vacío").fill("8200"); A.wait_for_timeout(200)
    caso("una pesada al revés se dice en el momento", A.get_by_text("Cargado tiene que pesar más que vacío").count() == 1)
    A.get_by_role("button", name="Guardar salida").click(); A.wait_for_timeout(400)
    caso("y no se guarda", len(salidas_nube()) == 0 and A.locator("[role=alert]", has_text="no cuadra").count() == 1)
    A.get_by_label("Pesada 1: cargado").fill("18500"); A.wait_for_timeout(200)
    caso("el neto sale de cargado menos vacío", A.get_by_text("Neto: 10,300 kg").count() == 1)
    A.get_by_label("Pesada 1: foto del ticket").set_input_files(str(FOTO)); A.wait_for_timeout(500)
    A.get_by_label("Quién verificó la pesada").select_option("t-ana")
    for c, kg, pr in (("Primera", "6000", "14"), ("Segunda", "3300", "9"), ("Pintos", "1000", "")):
        A.get_by_label(f"{c}: kilos").fill(kg)
        if pr: A.get_by_label(f"{c}: precio por kilo").fill(pr)
    A.wait_for_timeout(200)
    caso("lo clasificado se compara con la báscula", A.get_by_text("igual que la báscula").count() == 1)
    A.get_by_label("Cliente").fill("CLIENTE INVENTADO"); A.get_by_role("button", name="Guardar salida").click(); A.wait_for_timeout(800)
    subio(A); s = salidas_nube()
    d = ev(s[0]) if s else {}
    caso("se guarda UN evento con lo que se dijo tal cual: cada pesada, cada categoría, quién verificó",
         len(s) == 1 and d.get("pesadas", [{}])[0].get("bruto") == 18500 and d["pesadas"][0]["tara"] == 8200 and d.get("verifico", {}).get("nombre") == "ANA INVENTADA"
         and [c["categoria"] for c in d.get("categorias", [])] == ["Primera", "Segunda", "Pintos"] and d["categorias"][2]["precioKg"] is None, d)
    caso("el neto NO se guarda: se calcula", "neto" not in d)
    caso("la foto del ticket va aparte, al almacén de archivos; el evento lleva su referencia", str(d.get("pesadas", [{}])[0].get("ticket", "")).startswith("archivo:"), d.get("pesadas"))

    tab(A, "Salidas"); txt = A.locator(".card", has_text="CLIENTE INVENTADO").inner_text()
    caso("en la lista: báscula, categorías, importe de lo que tiene precio, ticket y quién verificó",
         "10,300 kg" in txt and "Pintos 1,000 kg" in txt and "$113,700" in txt and "1/1 ticket" in txt and "verificó ANA INVENTADA" in txt, txt)
    A.get_by_role("button", name="Poner precio").click(); A.wait_for_timeout(300)
    A.get_by_label("Precio de Pintos").fill("5"); A.get_by_role("button", name="Guardar precios").click(); A.wait_for_timeout(800); subio(A)
    todas = salidas_nube()
    vig = [r for r in todas if r.get("estado") == "vigente"]
    caso("poner el precio después es una corrección con su motivo; la de antes se queda, marcada", len(todas) == 2 and len(vig) == 1 and ev(vig[0]).get("motivoCorreccion") == "Se supo el precio" and ev(vig[0])["categorias"][2]["precioKg"] == 5 and any(r.get("estado") == "corregido" for r in todas), [(r.get("estado"), ev(r).get("motivoCorreccion")) for r in todas])

    tab(A, "Por categoría"); txt = A.locator('[aria-label="Por categoría"]').inner_text()
    caso("por categoría: kilos, porcentaje y precio promedio de cada una", "Chile: 10,300 kg en 1 salida" in txt and "Primera" in txt and "58.3 %" in txt and "$14/kg" in txt and "$5/kg" in txt, txt)

    # Las categorías del cultivo las cambia quien sabe; mandan sobre las de siempre.
    ir(A, "variedades"); A.locator(".card", has_text="Chile").first.click(); A.wait_for_timeout(400)
    A.get_by_role("button", name="Cambiar categorías").click(); A.get_by_label("Categorías de Chile, una por renglón").fill("Primera\nSegunda\nTercera\nPintos\nRezaga"); A.get_by_role("button", name="Guardar categorías").click(); A.wait_for_timeout(500)
    ir(A, "salidas"); A.get_by_label("Parcela", exact=True).select_option("p1"); A.wait_for_timeout(300)
    caso("una categoría que agregan en el cultivo sale al capturar la siguiente salida", A.get_by_label("Rezaga: kilos").count() == 1)

    # Otro perfil, otro aparato.
    D = aparato(DIR)
    hoy = D.locator('[aria-label="Hoy en el rancho"]').inner_text() if D.locator('[aria-label="Hoy en el rancho"]').count() else ""
    caso("en el inicio de Dirección, «Hoy en el rancho» dice lo que salió por báscula", "salió por báscula" in hoy.lower() and "10,300 kg en 1 salida" in hoy and "CLIENTE INVENTADO" in hoy, hoy)
    ir(D, "salidas")
    caso("Dirección ve las salidas y los números, sin capturar", D.locator(".tab-pill", has_text="Nueva salida").count() == 0 and D.locator('[aria-label="Por categoría"]').inner_text().count("Chile: 10,300 kg") == 1)
    tab(D, "Salidas")
    caso("y no tiene con qué cancelar ni poner precio", D.get_by_role("button", name="Cancelar salida").count() == 0 and D.get_by_role("button", name="Poner precio").count() == 0)
    A.reload(); A.wait_for_selector("#root > *", state="attached"); A.wait_for_timeout(3500); ir(A, "rendimiento-parcelas")
    rb = A.locator('[aria-label="Lo que salió por báscula"]').inner_text() if A.locator('[aria-label="Lo que salió por báscula"]').count() else ""
    caso("Rendimiento por parcela lee la báscula: kilos netos, por hectárea y por categoría", "PARCELA UNO · Chile" in rb and "10,300 kg" in rb and "3,433 kg/ha" in rb and "Primera 6,000 kg" in rb, rb)
    ir(A, "salidas"); tab(A, "Salidas")
    caso("al recargar sigue igual, con su precio", A.locator(".card", has_text="CLIENTE INVENTADO").count() == 1 and "Pintos 1,000 kg a $5" in A.locator(".card", has_text="CLIENTE INVENTADO").inner_text())
    # El botón queda al ras de la barra de abajo: se trae al centro antes de tocarlo, como haría una persona (15 dic:
    # con el encabezado más compacto quedó justo ahí y el toque no le llegaba).
    A.get_by_role("button", name="Cancelar salida").evaluate("e => e.scrollIntoView({ block: 'center' })"); A.wait_for_timeout(200)
    A.get_by_role("button", name="Cancelar salida").click(); A.wait_for_timeout(800); subio(A)
    caso("cancelar pide motivo y la salida deja de contar", A.locator(".card", has_text="CLIENTE INVENTADO").count() == 0 and any(r.get("estado") == "cancelado" and ((r.get("datos") or {}).get("cancelado") or {}).get("motivo") == "Se capturó dos veces" for r in salidas_nube()))
    # ── De un Excel de envíos (20 dic): cada envío entra como salida con el peso ya neto; no crea ingresos ──
    import openpyxl, datetime
    wb = openpyxl.Workbook(); h0 = wb.active; h0.title = "Cosecha total"
    for f in [[None, None, "Superficie (Has)"], [None, "Parcela uno", 4.5], [None, "Lugar raro", 2]]: h0.append(f)
    h1 = wb.create_sheet("Cliente")
    for f in [["Cosecha de chiles 2026"], [None, "Cliente", "COMPRADOR DE EXCEL"], [None, "Envíos", None, None, None, None, None, None, None, "Pagos"],
              ["Parcela", "Fecha", "Tipo", "Bultos", "Peso", "Precio", "Subtotal", None, None, "Fecha", "Concepto / Tipo", "Monto"],
              ["Parcela uno", datetime.datetime(2026, 11, 3), "2da", 10, 300, 40, 12000, None, None, datetime.datetime(2026, 10, 30), "Adeudo", 50000],
              ["Parcela uno", datetime.datetime(2026, 11, 3), "1era", 12, 500, 90, 45000, None, None, datetime.datetime(2026, 11, 2), "Costales", 4000],
              ["Lugar raro", datetime.datetime(2026, 11, 5), "1era", 5, 200, 90, 18000]]: h1.append(f)
    XLS = F / "envios.xlsx"; wb.save(XLS)
    ingresos_antes = len(t.get("ingresos", {})); antes = len(salidas_nube())
    tab(A, "De un Excel")
    A.get_by_label("Escoger el Excel de envíos").set_input_files(str(XLS)); A.wait_for_timeout(2500)
    tx = A.locator("[aria-label='Envíos de un Excel']").inner_text()
    caso("la hoja de envíos se lee: envíos, kilos, importe y lo que el cliente ha dado", "2 envío(s), 1,000 kg, $75,000" in tx and "ha dado $54,000" in tx and "Guardar en Deudas lo que dio (2)" in tx, tx[-900:])
    caso("la parcela que casa con una se propone y la que no, se pide", A.get_by_label("Parcela de Parcela uno").input_value() == "p1" and A.get_by_label("Parcela de Lugar raro").input_value() == "" and "1 envío(s) se quedan fuera" in tx, tx[-400:])
    caso("el cultivo se propone cuando es uno del catálogo", A.get_by_label("Cultivo de los envíos").input_value() == "Chile")
    A.get_by_label("Poner 4.5 hectáreas a Parcela uno").check()
    A.get_by_role("button", name="Meter 1 envío(s)").click(); A.wait_for_timeout(900); subio(A)
    nuevas = [r for r in salidas_nube() if ev(r).get("cliente") == "COMPRADOR DE EXCEL"]
    d = ev(nuevas[0]) if nuevas else {}
    caso("el envío queda como salida con su peso neto dicho, sus categorías y su nota", len(nuevas) == 1 and d.get("pesadas") == [{"neto": 800, "sinBascula": True, "ticket": "", "folio": ""}] and [(c["categoria"], c["kg"], c["precioKg"]) for c in d.get("categorias", [])] == [("Segunda", 300, 40), ("Primera", 500, 90)] and "adelantado" in d.get("nota", "") and nuevas[0].get("fecha") == "2026-11-03", d)
    caso("no se creó ningún ingreso", len(t.get("ingresos", {})) == ingresos_antes)
    caso("las hectáreas se ponen sólo porque se marcó", float((t["parcelas"]["p1"].get("datos") or {}).get("hectareas") or t["parcelas"]["p1"].get("hectareas") or 0) == 4.5, t["parcelas"]["p1"])
    tx = A.locator(".card", has_text="COMPRADOR DE EXCEL").first.inner_text()
    caso("en la lista dice que es peso dicho, sin báscula, y su importe", "Peso dicho (sin báscula): 800 kg" in tx and "$57,000" in tx and "pesado por bultos" in tx, tx)
    tab(A, "De un Excel"); A.get_by_label("Escoger el Excel de envíos").set_input_files(str(XLS)); A.wait_for_timeout(2500)
    tx = A.locator("[aria-label='Envíos de un Excel']").inner_text()
    caso("y se acuerda de qué parcela y de qué cultivo se dijo que eran", A.get_by_label("Parcela de Parcela uno").input_value() == "p1" and A.get_by_label("Cultivo de los envíos").input_value() == "Chile")
    caso("subir la misma hoja otra vez no duplica", "1 envío(s) ya estaban" in tx and A.get_by_role("button", name="Meter 0 envío(s)").is_disabled() and len(salidas_nube()) == antes + 1, tx[-300:])
    # 24 dic: lo que el cliente ha dado queda en Deudas de un toque, y se le baja lo que ya se le entregó.
    junto = lambda r: {**r, **(r.get("datos") or {})}; deudas = lambda: {x["concepto"]: x for x in map(junto, t.get("creditos", {}).values())}; gastos = lambda: [junto(r) for r in t.get("egresos", {}).values()]
    caja = A.locator("[aria-label='Lo que el cliente ha dado']"); tx = caja.inner_text()
    caso("de lo que ha dado propone qué fue dinero y qué fueron cosas, y dice cómo cuenta", A.get_by_label("Qué dio: Adeudo $50,000").input_value() == "dinero" and A.get_by_label("Qué dio: Costales $4,000").input_value() == "cosas" and "No es dinero que entró" in tx and "Si el dinero entró antes" in tx and not deudas(), tx)
    A.get_by_label("Qué día: Adeudo $50,000").fill("2026-10-15"); caja.get_by_role("button", name="Guardar en Deudas lo que dio (2)").click(); A.wait_for_timeout(900); subio(A); d = deudas(); bajo = sum(a["monto"] for c in d.values() for a in c.get("abonos", []))
    caso("de un toque quedan en Deudas, el dinero el día que él dijo, y se les baja lo entregado: de la más vieja a la más nueva", len(d) == 2 and d["Adeudo"]["recibido"] == "dinero" and d["Adeudo"]["fecha"] == "2026-10-15" and d["Adeudo"]["formaPago"] == "cosecha" and d["Costales"]["recibido"] == "cosas" and bajo == 57000 and d["Adeudo"]["estado"] == "pagado" and "se les bajaron $57,000" in A.locator("body").inner_text(), [d, bajo])
    caso("los costales quedan también como gasto, y no como dinero que salió ni que entró", [(g["concepto"], float(g["monto"]), g.get("metodo"), g.get("destinoInsumo"), g.get("cultivo")) for g in gastos()] == [("Costales", 4000.0, "credito", "produccion", "Chile")], gastos())
    f = A.evaluate("() => { const f = window.__agroCuentas().flujo; return JSON.parse(JSON.stringify({ i: f.ingresos, e: f.egresos })) }"); caso("en el flujo entró el adelanto y nada más: la entrega no es dinero otra vez", f["i"] == 50000 and f["e"] == 0, f)
    tab(A, "De un Excel"); A.get_by_label("Escoger el Excel de envíos").set_input_files(str(XLS)); A.wait_for_timeout(2500); tx = A.locator("[aria-label='Lo que el cliente ha dado']").inner_text()
    caso("subir la hoja otra vez no repite las deudas", tx.count("Ya está en Deudas") == 2 and "Guardar en Deudas" not in tx and len(deudas()) == 2, tx)
    # 21 dic: Luis la subió en Importar documentos (donde se suben los papeles) y «no la agarró». Ahora ahí se reconoce y se manda.
    wb2 = openpyxl.Workbook(); g = wb2.active; g.title = "Otro cliente"
    for f in [["Cosecha de chiles 2026"], [None, "Cliente", "SEGUNDO COMPRADOR"], ["Parcela", "Fecha", "Tipo", "Bultos", "Peso", "Precio"], ["Parcela uno", datetime.datetime(2026, 11, 20), "1era", 4, 160, 85]]: g.append(f)
    XLS2 = F / "envios2.xlsx"; wb2.save(XLS2)
    ir(A, "importar"); A.wait_for_timeout(600)
    A.locator("input[type=file]").first.set_input_files(str(XLS2)); A.wait_for_timeout(3500)
    caso("al subirla se abre sola su ventana, que dice a dónde va (no hay que buscarla en la lista)", A.locator("[aria-label='Envíos de una cosecha']").count() == 1, A.locator("body").inner_text()[-500:])
    tarjeta = A.locator("[aria-label='Envíos de una cosecha']")
    caso("en Importar documentos la hoja de envíos se reconoce y dice a dónde va", tarjeta.count() == 1 and "1 envío(s), 160 kg, $13,600" in tarjeta.inner_text(), A.locator("body").inner_text()[-600:])
    if tarjeta.count():
        tarjeta.get_by_role("button", name="Pasarlos a Salida por báscula").click(); A.wait_for_timeout(1200)
        tx = A.locator("[aria-label='Envíos de un Excel']").inner_text() if A.locator("[aria-label='Envíos de un Excel']").count() else ""
        caso("y de ahí llega a Salida por báscula con los envíos ya leídos", "1 envío(s), 160 kg" in tx and A.get_by_label("Parcela de Parcela uno").input_value() == "p1", tx[:400])
        A.get_by_role("button", name="Meter 1 envío(s)").click(); A.wait_for_timeout(900); subio(A)
        caso("y se guardan como salida", len([r for r in salidas_nube() if ev(r).get("cliente") == "SEGUNDO COMPRADOR"]) == 1)
    # El mismo archivo subido OTRA VEZ en Importar (quedó sin incorporar): se vuelve a leer, no se rechaza.
    ir(A, "importar"); A.wait_for_timeout(600); recibidos_antes = len([r for r in t.get("eventos", {}).values() if r.get("tipo") == "doc_recibido"])
    A.locator("input[type=file]").first.set_input_files(str(XLS2)); A.wait_for_timeout(3500)
    t2 = A.locator("body").inner_text()
    caso("subir otra vez el mismo archivo que no se incorporó lo vuelve a leer y abre su ventana, sin recibirlo dos veces",
         A.locator("[aria-label='Envíos de una cosecha']").count() == 1 and "no se recibieron otra vez" not in t2 and len([r for r in t.get("eventos", {}).values() if r.get("tipo") == "doc_recibido"]) == recibidos_antes, t2[-600:])
    # 24 dic: cancelar una salida que ya se le había bajado a la deuda del cliente se la regresa (antes se quedaba bajada).
    ir(A, "salidas"); tab(A, "Salidas"); tarjeta = A.locator(".card", has_text="COMPRADOR DE EXCEL").first; PREGUNTAS.clear()
    tarjeta.get_by_role("button", name="Cancelar salida").evaluate("e => e.scrollIntoView({ block: 'center' })"); A.wait_for_timeout(200); tarjeta.get_by_role("button", name="Cancelar salida").click(); A.wait_for_timeout(1000); subio(A)
    d = deudas(); vivo = [a["monto"] for c in d.values() for a in c.get("abonos", []) if not a.get("cancelado")]
    caso("antes de cancelar una salida se dice lo que ya se le había bajado al cliente", any("Ya se le habían bajado $57,000 a lo que se le debe a COMPRADOR DE EXCEL" in q for q in PREGUNTAS), PREGUNTAS[-3:])
    caso("y al cancelarla la deuda vuelve a deberse, con el abono tachado y su porqué", vivo == [] and all(c["estado"] == "activo" for c in d.values()) and all("Se canceló su salida por báscula" in a.get("motivoCancelacion", "") for c in d.values() for a in c.get("abonos", [])), [vivo, {k: c["estado"] for k, c in d.items()}])
    caso("ningún registro rechazado por la nube ni identificador ocupado", not nube.ocupados, nube.ocupados[:2])
    caso("sin errores de la página", not errs, errs[:3])
    b.close()

print(f"\n{sum(res)} de {len(res)}"); sys.exit(0 if all(res) else 1)

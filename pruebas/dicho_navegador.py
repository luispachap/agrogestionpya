"""Lo que era «Dile a la app», ahora en Mensajes → AgroGestión, por el camino común, en navegador real y con gente y parcelas INVENTADAS. Lo que se comprueba: que
lo que Miguel diría de un avance se entiende como UN avance (no como notas), con su unidad, su gente y lo pendiente;
que guardarlo NO le registra el día a nadie ni genera gasto; que lo que falta se pregunta; que un gasto no lo confirma
un encargado; que una sospecha no se guarda como hecho; que un préstamo dicho no nace como gasto; y que lo pendiente
aparece al día siguiente en «El día» como sugerencia.
Uso:  npx vite --port 5173 &   →   python3 pruebas/dicho_navegador.py"""
import sys as _sys, pathlib as _pl; _sys.path.insert(0, str(_pl.Path(__file__).parent / "apoyo")); import dialogos as _preguntas
import pathlib, sys
from playwright.sync_api import sync_playwright
aqui = pathlib.Path(__file__).parent
g = {"__file__": str(aqui / "recorrido_navegador.py")}
exec((aqui / "recorrido_navegador.py").read_text(encoding="utf8").split("with sync_playwright()")[0], g)
res = []
def caso(n, ok, det=""): res.append(ok); print(("PASA  " if ok else "FALLA ") + n + (" — " + str(det)[:700] if det else ""))
plano = lambda t: t.replace("\n", " | ")
LEER = """() => new Promise((ok) => { const r = indexedDB.open('agro_eventos_v8:local', 1);
  r.onupgradeneeded = () => { r.result.createObjectStore('eventos', { keyPath: 'id' }); r.result.createObjectStore('meta'); };
  r.onsuccess = () => { const q = r.result.transaction('eventos').objectStore('eventos').getAll(); q.onsuccess = () => { r.result.close(); ok(q.result); }; q.onerror = () => ok([]); };
  r.onerror = () => ok([]); })"""
de = lambda pg, tipo: [e for e in pg.evaluate(LEER) if e["tipo"] == tipo]
cuenta = lambda pg: pg.evaluate("() => { const d = window.__agroDatos; return { act: d.actividades.length, egr: d.egresos.length, bit: (d.bitacora || []).length, inc: (d.incidencias || []).length, pre: (d.prestamos || []).length, ev: (d.eventos || []).map(e => e.tipo) }; }")
g["SEMILLA"].update({"ranchos": [{"id": "r1", "nombre": "RANCHO INVENTADO"}], "parcelas": [{"id": "sf4", "nombre": "San Felipe 4", "ranchoId": "r1", "hectareas": 3, "emoji": "🌾"}, {"id": "p53", "nombre": "La 53", "ranchoId": "r1", "hectareas": 2, "emoji": "🌾"}]})
def abrir(b, pin, hora):
    ctx = b.new_context(viewport={"width": 390, "height": 820}, timezone_id="America/Mexico_City")
    ctx.route("**/*", lambda r: r.continue_() if "localhost" in r.request.url else r.abort())
    pg = ctx.new_page(); pg.errs = []; pg.on("pageerror", lambda e: pg.errs.append(str(e))); pg.on("dialog", lambda x: x.accept("no era eso")); _preguntas.conectar(pg, lambda x: x.accept("no era eso"))
    pg.clock.install(time=hora); g["sembrar"](pg); g["entrar"](pg, "", pin); pg.wait_for_timeout(400)
    return pg
def decir(pg, texto):
    """Se llega por la dirección vieja de «Dile a la app»: debe caer en la conversación con AgroGestión."""
    pg.evaluate("p => window.__agroIr(p)", "home"); pg.wait_for_timeout(250); pg.evaluate("p => window.__agroIr(p)", "dictado"); pg.wait_for_timeout(600)
    pg.get_by_label("Mensaje", exact=True).fill(texto); pg.get_by_role("button", name="Mandar").click(); pg.wait_for_timeout(600)
    bur = pg.locator(".msj-burbuja.mio", has_text=texto[:45]).first
    return bur, bur.inner_text()
guardar = lambda bur: bur.locator("button[aria-label^='Guardar ']")

with sync_playwright() as p:
    b = p.chromium.launch()
    pg = abrir(b, "5501", "2026-11-20T18:00:00-06:00")   # el encargado, por la tarde
    # ── Dónde quedó: un solo acceso, y AgroGestión fijada arriba en Mensajes ──
    caso("el botón flotante ya es Mensajes y no queda ningún «Dile a la app»", pg.get_by_role("button", name="Mensajes").count() >= 1 and "Dile a la app" not in pg.locator("body").inner_text())
    pg.locator(".ai-fab").click(); pg.wait_for_timeout(500)
    filas = pg.locator(".msj-conv"); t = filas.first.inner_text()
    caso("en Mensajes, la primera conversación es AgroGestión, marcada como asistente", "AgroGestión" in t and "ASISTENTE" in t.upper() and "General del rancho" in filas.nth(1).inner_text() and pg.locator(".msj-conv-asistente").count() == 1, t)
    filas.first.click(); pg.wait_for_timeout(500); t = pg.locator(".msj-pantalla").inner_text()
    caso("al abrirla dice que es el asistente del sistema, que no es una persona y que sólo la ve uno", "Asistente del sistema · sólo tú ves esta conversación" in t and "No es una persona y no participa en los grupos" in t and "Nada se guarda hasta que tú lo confirmas" in t, plano(t)[:600])
    caso("tiene la misma barra de mensajes: adjuntar, cámara y micrófono", all(pg.get_by_role("button", name=n).count() == 1 for n in ["Adjuntar", "Cámara", "Grabar audio"]))
    pg.locator(".msj-atras").click(); pg.wait_for_timeout(300)

    bur, t = decir(pg, "Hoy terminamos dos reguladores de deshierbe en San Felipe 4. Trabajaron siete personas y mañana tenemos que terminar lo que falta.")
    caso("la dirección vieja de «Dile a la app» cae en la conversación con AgroGestión", "AgroGestión" in pg.locator(".msj-cabeza h2").inner_text())
    caso("lo que diría Miguel se entiende como UN avance, con unidad, gente y pendiente", "2 reguladores de deshierbe en San Felipe 4 · 7 personas · quedó pendiente" in t and "Algo que se hizo · queda en Avances" in t and guardar(bur).count() == 1 and "nota · por confirmar" not in t, plano(t)[-700:])
    caso("se dice que el avance no es pago ni porcentaje", "no le registra el día a nadie ni genera pago. No se calcula porcentaje" in t)
    r = pg.locator(".msj-burbuja.asistente").last.inner_text()
    caso("AgroGestión contesta en la conversación, con su nombre, y dice que falta confirmar", r.startswith("AgroGestión") and "falta que lo confirmes" in r, plano(r))
    antes = cuenta(pg); guardar(bur).first.click(); pg.wait_for_timeout(600); c = cuenta(pg); ev = de(pg, "avance_trabajo"); d = ev[0]["datos"] if ev else {}
    caso("guardar deja el avance y NADA más: ni actividades de siete personas, ni gasto", len(ev) == 1 and [d["cantidad"], d["unidad"], d["personas"], d["actividad"], d["parcelaId"]] == [2, "regulador", 7, "deshierbe", "sf4"] and c["act"] == antes["act"] and c["egr"] == antes["egr"] and "monto" not in d, d)
    caso("el avance guarda de qué frase salió y quién lo confirmó", d.get("origenDicho", {}).get("frase", "").startswith("Hoy terminamos dos reguladores") and d["origenDicho"]["confirmo"] == "ENCARGADO DE PRUEBA", d.get("origenDicho"))
    caso("lo ya guardado queda marcado y no se puede guardar dos veces", "guardado" in bur.inner_text() and guardar(bur).count() == 0, plano(bur.inner_text())[-200:])
    cv = de(pg, "conversacion")
    caso("la conversación nació con el primer mensaje: es de clase asistente y su único integrante es la persona", len(cv) == 1 and cv[0]["datos"]["clase"] == "asistente" and [m["nombre"] for m in cv[0]["datos"]["miembros"]] == ["ENCARGADO DE PRUEBA"], cv[0]["datos"] if cv else None)
    bur, t = decir(pg, "Terminamos tres reguladores.")
    caso("lo que falta se pregunta y no se ofrece guardar", "¿En qué parcela?" in t and guardar(bur).count() == 0, plano(t)[-420:])
    bur, t = decir(pg, "Compramos doscientos litros de diésel, tres mil ochocientos pesos.")
    caso("un gasto dicho por el encargado no lo puede confirmar él", "Esto lo confirma un administrador o finanzas" in t and "sólo la ves tú" in t and guardar(bur).count() == 0 and cuenta(pg)["egr"] == 0, plano(t)[-420:])
    bur, t = decir(pg, "Creo que cosechamos como cien cajas de La 53.")
    caso("una sospecha se conserva como nota, no como cosecha", "Una sospecha (no confirmada)" in t and "no como algo ya hecho" in t and "queda en Bitácora" in t, plano(t)[-420:])
    guardar(bur).first.click(); pg.wait_for_timeout(400)
    bi = pg.evaluate("() => window.__agroDatos.bitacora.slice(-1)[0]")
    caso("la nota guarda su clase y a qué sonaba", bi["naturaleza"] == "hipotesis" and bi["sonabaA"] == "cosecha" and pg.evaluate("() => window.__agroDatos.cosechas.length") == 0, {k: bi.get(k) for k in ("naturaleza", "sonabaA", "nota")})
    bur, t = decir(pg, "Hoy terminamos un regulador de riego en La 53. El tractor se descompuso, tira aceite. Vimos mucha hierba en San Felipe 4.")
    caso("un mensaje con tres cosas da tres propuestas, cada una con su clase", "1 regulador de riego en La 53" in t and "Un aviso · queda en Incidencias" in t and "Algo que se vio · queda en Bitácora" in t and guardar(bur).count() == 3, plano(t)[-900:])
    n = cuenta(pg)["inc"]; bur.get_by_role("button", name="Descartar", exact=False).nth(1).click(); pg.wait_for_timeout(400)
    caso("lo que no va se descarta con su motivo, y no se registra", "descartado" in bur.inner_text() and cuenta(pg)["inc"] == n and guardar(bur).count() == 2, plano(bur.inner_text())[-300:])
    pg.locator(".msj-atras").click(); pg.wait_for_timeout(300); t = pg.locator(".msj-conv").first.inner_text()
    caso("en la lista, AgroGestión enseña lo último y cuánto espera confirmación, sin contarlo como mensajes sin leer", "por confirmar" in t and pg.locator(".msj-conv").first.locator(".msj-nuevos").count() == 0, plano(t))
    pg.locator(".msj-conv", has_text="General del rancho").click(); pg.wait_for_timeout(400)
    caso("lo dicho a AgroGestión NO aparece en la conversación general", "reguladores" not in pg.locator(".msj-hilo").inner_text() and pg.locator(".msj-bienvenida").count() == 0)
    pg.locator(".msj-atras").click(); pg.wait_for_timeout(300)
    caso("nada tronó (encargado)", not g["trono"](pg) and not pg.errs, pg.errs[:2])
    # el administrador: un préstamo dicho no nace como gasto
    pg2 = abrir(b, "7391", "2026-11-20T19:00:00-06:00")
    bur, t = decir(pg2, "Le presté quinientos pesos a Juan.")
    caso("un préstamo dicho no nace como gasto ni como deuda: queda como solicitud y pregunta a quién", "todavía no es deuda y no descuenta nada" in t and "¿A quién se le prestó?" in t and cuenta(pg2)["egr"] == 0, plano(t)[-420:])
    bur, t = decir(pg2, "Compramos tres kilos de clavos.")
    bur.get_by_label("Respuesta").fill("20 pesos el kilo"); bur.get_by_role("button", name="Contestar").click(); pg2.wait_for_timeout(500)
    t = bur.inner_text()
    caso("«20 pesos el kilo» se contesta ahí mismo y se entiende dentro de la compra: $60", "Gasto de $60" in t and "$20 por unidad × 3 kilos = $60" in t and "¿Cuánto costó?" not in t, plano(t)[-500:])
    guardar(bur).first.click(); pg2.wait_for_timeout(400)
    e = pg2.evaluate("() => window.__agroDatos.egresos")
    caso("y el gasto guardado conserva lo dicho primero y la aclaración", len(e) == 1 and e[0]["monto"] == 60 and e[0]["origen"]["frase"] == "Compramos tres kilos de clavos." and e[0]["origen"]["aclaraciones"][0]["texto"] == "20 pesos el kilo", e)
    bur, t = decir(pg2, "Compramos un rollo de manguera.")
    pg2.get_by_label("Mensaje", exact=True).fill("ochocientos pesos"); pg2.get_by_role("button", name="Mandar").click(); pg2.wait_for_timeout(600)
    caso("la respuesta también se puede escribir como un mensaje normal: completa la MISMA compra", "$800" in bur.inner_text() and pg2.locator(".msj-burbuja.mio", has_text="Compramos un rollo").first.locator(".msj-dicha").count() == 1 and pg2.locator(".msj-burbuja.mio").last.locator(".msj-dicha").count() == 0, plano(bur.inner_text())[-300:])
    bur, t = decir(pg2, "Compramos doscientos litros de diésel, tres mil ochocientos pesos.")
    guardar(bur).first.click(); pg2.wait_for_timeout(400)
    e = pg2.evaluate("() => window.__agroDatos.egresos.slice(-1)[0]")
    caso("el administrador sí confirma el gasto, y queda de qué mensaje salió", e["monto"] == 3800 and e["origen"]["canal"] == "chat" and e["origen"]["mensaje"].startswith("msj") and e["origen"]["frase"].startswith("Compramos"), {k: e.get(k) for k in ("monto", "concepto", "origen")})
    # 24 nov, la demostración con teléfonos de verdad: esto salió como un gasto de $28 y una nota suelta.
    bur, t = decir(pg2, "Compramos diésel a 28 pesos... fueron 1000 litros")
    caso("«a 28 pesos… fueron 1000 litros» es UN gasto de $28,000 y enseña la cuenta antes de firmar", "Gasto de $28,000 (1,000 litros × $28)" in t and guardar(bur).count() == 1 and "nota · por confirmar" not in t, plano(t)[-500:])
    guardar(bur).first.click(); pg2.wait_for_timeout(400)
    e = pg2.evaluate("() => window.__agroDatos.egresos.slice(-1)[0]")
    caso("y el gasto guardado lleva el total, el precio por litro y la cantidad", [e["monto"], e.get("precioUnitario"), e.get("cantidad")] == [28000, 28, 1000] and "1000 litros" in e["concepto"], {k: e.get(k) for k in ("monto", "precioUnitario", "cantidad", "unidad", "concepto")})
    bur, t = decir(pg2, "jajaja")
    antes = cuenta(pg2)["bit"]
    if bur.get_by_role("button", name="Dejar tal cual en la bitácora").count():
        bur.get_by_role("button", name="Dejar tal cual en la bitácora").click(); pg2.wait_for_timeout(400)
        caso("lo que no se pudo clasificar se puede dejar tal cual en la bitácora", cuenta(pg2)["bit"] == antes + 1 and "Guardado en la bitácora" in bur.inner_text())
    else:
        caso("lo que no reconoce queda como nota por confirmar (no se pierde)", guardar(bur).count() == 1 and "Bitácora" in t, plano(t))
    caso("el administrador tiene SU conversación con AgroGestión: no ve lo que dijo el encargado", "reguladores" not in pg2.locator(".msj-hilo").inner_text())
    caso("nada tronó (administrador)", not g["trono"](pg2) and not pg2.errs, pg2.errs[:2])
    # al día siguiente, lo pendiente aparece como sugerencia en «El día»
    pg.clock.set_fixed_time("2026-11-21T07:00:00-06:00"); pg.evaluate("p => window.__agroIr(p)", "home"); pg.wait_for_timeout(300); pg.evaluate("p => window.__agroIr(p)", "eldia"); pg.wait_for_timeout(800)
    t = pg.locator("body").inner_text()
    caso("al día siguiente «El día» recuerda lo pendiente y dice en qué se basa", "Quedó pendiente (1)" in t and "trabajaron 7 personas en deshierbe en San Felipe 4: avanzaron 2 reguladores" in t and "No se dijo cuánto quedó pendiente" in t and "lo decide quien reparte el día" in t, plano(t)[:900])
    # UNA RESPUESTA CORTA (8 dic, de la llamada con Fito: contestó «Sí» y le dijo «No reconocí nada para registrar»).
    q = abrir(b, "5501", "2026-11-22T18:00:00-06:00"); ultimo = lambda: q.locator(".msj-burbuja.asistente").last.inner_text()
    decir(q, "Sí"); r = ultimo()
    caso("un «sí» sin nada pendiente no dice «no reconocí nada»: pregunta a qué", "¿Sí a qué?" in r and "No reconocí" not in r, plano(r))
    bur, t = decir(q, "Hoy terminamos cuatro reguladores de deshierbe en San Felipe 4 con siete personas.")
    antes = len(de(q, "avance_trabajo")); decir(q, "Sí"); r = ultimo(); ev = de(q, "avance_trabajo")
    caso("con UNA propuesta completa sin confirmar, «sí» la guarda igual que tocar Guardar, y lo dice", len(ev) == antes + 1 and r.replace("AgroGestión", "").strip().startswith("Listo, guardé «Hoy terminamos cuatro reguladores") and ev[-1]["datos"]["origenDicho"]["confirmo"] == "ENCARGADO DE PRUEBA", plano(r))
    caso("y queda marcada como guardada, sin botón para guardarla otra vez", "guardado" in bur.inner_text() and guardar(bur).count() == 0, plano(bur.inner_text())[-160:])
    decir(q, "Compramos tres kilos de clavos."); decir(q, "Sí"); r = ultimo()
    caso("si falta un dato, «sí» no guarda: dice qué falta", "Todavía no puedo guardar" in r and "¿Cuánto costó?" in r and len(q.evaluate("() => window.__agroDatos.egresos")) == 0, plano(r))
    decir(q, "Gracias"); r = ultimo()
    caso("«gracias» se contesta como persona y recuerda lo que sigue sin confirmar", "De nada" in r and "Sigue sin confirmar «Compramos tres kilos de clavos.»" in r, plano(r))
    caso("ninguna pantalla tronó con las respuestas cortas", not q.errs, q.errs[:2])
    # ── Una aplicación dicha: no se registra hablando, pero abre su pantalla con lo entendido ya puesto ──
    w = abrir(b, "7391", "2026-11-22T18:10:00-06:00")
    bur, t = decir(w, "Aplicamos fungicida en San Felipe 4 por la mancha")
    bt = bur.get_by_role("button", name="Abrir Aplicaciones con esto ya puesto")
    caso("una aplicación dicha no se registra como aplicación hablando, y ofrece abrir Aplicaciones con eso ya puesto", "Suena a una aplicación" in t and bt.count() == 1, plano(t)[-300:])
    n_ap = len(w.evaluate("() => window.__agroDatos.aplicaciones || []")); bt.click(); w.wait_for_timeout(1200)
    ent = w.locator('[aria-label="Lo que se entendió de lo dicho"]'); te = ent.inner_text() if ent.count() else ""
    caso("abre la forma de la aplicación con la parcela y la clase ya puestas y lo dicho como nota; la dosis la pone la persona", ent.count() == 1 and "Ya está puesta la parcela" in te and "Fungicida" in te and w.locator(".card.ab select.inp").first.input_value() == "sf4" and "Aplicamos fungicida en San Felipe 4" in w.locator(".card.ab").inner_text(), te)
    caso("y no guardó nada sola", len(w.evaluate("() => window.__agroDatos.aplicaciones || []")) == n_ap and not w.errs, w.errs[:2])
    # PEDIRLE A LA IA QUE LO ENTIENDA (9 dic): sólo cuando la persona lo toca, y regresa como BORRADOR. El servidor es de mentira.
    pg2.evaluate("""() => { window.__pedidosIA = []; window.__agroEntender = async (p) => { window.__pedidosIA.push(p); return { ok: true, esRegistro: true, frases: ["Compramos 10 bultos de urea a 580 cada uno."], dudas: [] }; }; }""")
    eg0 = len(pg2.evaluate("() => window.__agroDatos.egresos || []"))
    bur, t = decir(pg2, "ps ya kedo lo d la uera dies bts a 580 cu")
    chip = bur.get_by_role("button", name="Pedirle a la IA que lo entienda")
    caso("lo que las reglas no entienden ofrece pedirle a la IA, y mandar el mensaje NO la llamó", chip.count() == 1 and pg2.evaluate("() => window.__pedidosIA.length") == 0, plano(t)[-300:])
    chip.click(); pg2.wait_for_timeout(900)
    ped = pg2.evaluate("() => window.__pedidosIA"); caja = pg2.get_by_label("Mensaje", exact=True).input_value(); dijo = bur.get_by_label("Lo que dijo la IA").inner_text() if bur.get_by_label("Lo que dijo la IA").count() else ""
    caso("al tocarlo viaja la frase con los nombres de parcelas y productos, y nada más", len(ped) == 1 and ped[0]["frase"].startswith("ps ya kedo") and isinstance(ped[0]["parcelas"], list) and set(ped[0].keys()) == {"frase", "parcelas", "actividades", "productos", "origen"}, ped[:1])
    caso("lo que contestó queda como BORRADOR en la caja de texto, dice que hay que leerlo y avisa del número que no venía", caja == "Compramos 10 bultos de urea a 580 cada uno." and "borrador" in dijo and "10" in dijo and "no venía" in dijo, [caja, dijo])
    caso("y no registró nada sola", len(pg2.evaluate("() => window.__agroDatos.egresos || []")) == eg0)
    pg2.get_by_role("button", name="Mandar").click(); pg2.wait_for_timeout(700)
    bur2 = pg2.locator(".msj-burbuja.mio", has_text="Compramos 10 bultos de urea").first
    caso("al mandarlo la persona, lo leen las reglas de siempre: propone el gasto de $5,800 para confirmar", "$5,800" in bur2.inner_text() and guardar(bur2).count() == 1 and len(pg2.evaluate("() => window.__agroDatos.egresos || []")) == eg0, plano(bur2.inner_text())[-300:])
    caso("sin errores de la página en esto", not pg2.errs, pg2.errs[:2])
    # ── PREGUNTARLE AL RANCHO (9 dic): la cuenta la hace la app con lo registrado; lo que no hay se dice; a cada quien lo suyo ──
    resp = lambda x: x.locator(".msj-burbuja.asistente").last.inner_text()
    x = abrir(b, "7391", "2026-11-23T18:00:00-06:00"); x.evaluate("""() => { window.__pedidosIA = []; window.__agroEntender = async (p) => { window.__pedidosIA.push(p); return { ok: false }; }; }""")
    c0 = cuenta(x); bur, t = decir(x, "¿Cuánto llevo gastado este mes y en qué?"); r = resp(x)
    caso("sin nada registrado, lo gastado no es un cero: dice que no hay nada registrado, de qué mes", "No hay ningún gasto ni costo registrado en noviembre de 2026" in r and "$0" not in r, plano(r))
    caso("una pregunta no deja propuesta, ni botón de guardar, ni ofrece la bitácora o la IA, y no llama a ningún modelo", guardar(bur).count() == 0 and "bitácora" not in t and "Pedirle a la IA" not in t and x.evaluate("() => window.__pedidosIA.length") == 0, plano(t))
    g["SEMILLA"].update({"egresos": [{"id": "eg1763900000000ab12cd1", "fecha": "2026-11-23", "monto": 4200, "concepto": "Recibo de luz", "categoria": "luz"}, {"id": "eg1763900000000ab12cd2", "fecha": "2026-11-23", "monto": 9000, "concepto": "Renta de tractor", "categoria": "maquinaria", "parcelaId": "sf4"}],
        "aplicaciones": [{"id": "ap1763900000000ab12cd3", "fecha": "2026-11-18", "parcelaId": "sf4", "tipo": "Fertilización", "productos": [{"nombre": "Urea", "dosis": 50, "unidad": "kg/ha"}]}],
        "creditos": [{"id": "cr1763900000000ab12cd4", "proveedor": "PROVEEDOR INVENTADO", "concepto": "Fertilizante", "monto": 30000, "fecha": "2026-10-01", "vencimiento": "2026-12-15", "abonos": []}]})
    x = abrir(b, "7391", "2026-11-23T18:05:00-06:00"); c0 = cuenta(x)
    decir(x, "¿Cuánto llevo gastado este mes y en qué?"); r = resp(x)
    caso("con gastos capturados dice el total y en qué: lo de la parcela y lo general, con su mes", "$13,200" in r and "San Felipe 4 $9,000" in r and "luz $4,200" in r and "noviembre de 2026" in r, plano(r))
    bt = x.locator(".msj-burbuja.asistente").last.get_by_role("button", name="Verlo en Ingresos y gastos")
    caso("la respuesta trae el botón a la pantalla donde se ve el detalle", bt.count() == 1)
    decir(x, "¿Cuánto llevamos gastado por hectárea en San Felipe 4?"); r = resp(x)
    caso("por hectárea: lo de esa parcela entre sus hectáreas", "San Felipe 4: $9,000 en 3 ha = $3,000 por hectárea" in r, plano(r))
    decir(x, "¿Cuánto gastamos en San Felipe 4 este mes?"); r = resp(x)
    caso("lo que se pregunta de una parcela se contesta de esa parcela, no de todo el rancho (24 dic)", "en San Felipe 4 van $9,000" in r and "$13,200" not in r, plano(r))
    decir(x, "¿Cuánto gastamos en luz este mes?"); r = resp(x)
    caso("y lo de otra cosa se busca en lo capturado, con lo del rancho aparte", "«luz»" in r and "$4,200 en 1 gasto" in r and "Todo el rancho, en esas fechas: $13,200" in r, plano(r))
    decir(x, "¿Cuándo aplicamos en San Felipe 4 y con qué?"); r = resp(x)
    caso("la última aplicación de la parcela: cuándo, hace cuánto y con qué", "En San Felipe 4, la última aplicación registrada fue el miércoles 18 de noviembre (hace 5 días): Fertilización con Urea 50 kg/ha" in r, plano(r))
    decir(x, "Dime las cuentas por cobrar y por pagar del próximo mes"); r = resp(x)
    caso("lo que se debe sale del saldo de cada deuda, con lo que vence el mes que viene; lo por cobrar sin inventar pesos", "Por pagar: $30,000 en 1 deuda" in r and "Vencen en diciembre de 2026: $30,000 (PROVEEDOR INVENTADO $30,000)" in r and "Por cobrar: nada pendiente, ni de la báscula ni de embarques" in r, plano(r))
    decir(x, "cuanto llevo gastado este mes"); r = resp(x)
    caso("sin signos ni acentos también se entiende como pregunta", "$13,200" in r, plano(r))
    bur, t = decir(x, "gastos del mes"); r = resp(x)
    caso("pedido en corto, como se escribe en un chat, contesta lo mismo y no propone un gasto (24 dic)", "$13,200" in r and "San Felipe 4 $9,000" in r and guardar(bur).count() == 0, plano(r))
    decir(x, "a quien le debemos"); r = resp(x)
    caso("a quién le debemos: lo nuestro con su nombre, sin lo que nos deben", "Por pagar: $30,000 en 1 deuda" in r and "PROVEEDOR INVENTADO $30,000" in r and "Por cobrar" not in r, plano(r))
    decir(x, "oye quien nos debe"); r = resp(x)
    caso("quién nos debe: lo de ellos, sin lo que debe el rancho", "Por cobrar: nada pendiente" in r and "Por pagar" not in r, plano(r))
    # Que conteste en voz alta (con la voz del teléfono). Se espía lo que la app le pide decir a la voz.
    x.evaluate("""() => { window.__dicho = []; window.speechSynthesis.speak = (u) => window.__dicho.push(u.text); }""")
    bv = x.get_by_role("button", name="Leer las respuestas en voz alta")
    caso("en la conversación con AgroGestión está el botón para que conteste en voz alta", bv.count() == 1)
    bv.click(); x.wait_for_timeout(300)
    decir(x, "¿Cuánto llevamos gastado por hectárea en San Felipe 4?"); x.wait_for_timeout(500)
    dichos = x.evaluate("() => window.__dicho")
    caso("prendido, lee la respuesta en voz alta y dice pesos en vez del signo", any("3,000 pesos por hectárea" in d for d in dichos) and not any("$" in d for d in dichos), dichos)
    x.get_by_role("button", name="Dejar de leer las respuestas en voz alta").click(); x.wait_for_timeout(200)
    x.evaluate("() => { window.__dicho = []; }"); decir(x, "¿Cuánto llevo gastado este mes?"); x.wait_for_timeout(500)
    caso("apagado, ya no lee nada", x.evaluate("() => window.__dicho.length") == 0)
    decir(x, "¿De qué color es el tractor?"); r = resp(x)
    caso("lo que no sabe contestar lo dice y enseña las preguntas que sí", "todavía no la sé contestar" in r and "¿Cuánto llevo gastado este mes y en qué?" in r, plano(r))
    c1 = cuenta(x)
    caso("preguntar no registró nada: ni actividades, ni bitácora, ni incidencias, ni gastos", c1["act"] == c0["act"] and c1["bit"] == c0["bit"] and c1["inc"] == c0["inc"] and c1["egr"] == c0["egr"] and c1["ev"].count("avance_trabajo") == c0["ev"].count("avance_trabajo"), [c0, c1])
    bt.first.click() if bt.count() else None; x.wait_for_timeout(900)
    caso("el botón abre Finanzas", "Finanzas" in x.locator("body").inner_text()[:400] and not g["trono"](x), plano(x.locator("body").inner_text()[:200]))
    caso("nada tronó con las preguntas (administrador)", not x.errs, x.errs[:2])
    y = abrir(b, "5501", "2026-11-23T18:20:00-06:00")
    decir(y, "¿Cuánto llevo gastado este mes?"); r = resp(y)
    caso("al encargado no se le contesta de dinero: se le dice que no es de su perfil, sin ninguna cifra", "no lo puedo contestar con tu perfil" in r and "$" not in r, plano(r))
    decir(y, "¿Qué pendientes quedaron esta semana?"); r = resp(y)
    caso("lo suyo sí: los pendientes (aquí, que no hay ninguno registrado)", "No hay ningún pendiente registrado" in r, plano(r))
    decir(y, "¿Qué se ha hecho hoy?"); r = resp(y)
    caso("lo de hoy sin dinero y sin decir que alguien no vino", ("nada registrado" in r or "Gente:" in r) and "$" not in r and "Gastos" not in r and "no vino" not in r.replace("no quiere decir que nadie vino", ""), plano(r))
    decir(y, "¿De qué color es el tractor?"); r = resp(y)
    caso("y entre las preguntas que se le enseñan no hay ninguna de dinero", "todavía no la sé contestar" in r and "gastado" not in r and "por pagar" not in r, plano(r))
    bur, t = decir(y, "Hoy terminamos tres reguladores de deshierbe en San Felipe 4 con cinco personas.")
    caso("un registro dicho sigue entrando como registro, no como pregunta", guardar(bur).count() == 1 and "3 reguladores" in t, plano(t)[-300:])
    caso("nada tronó con las preguntas (encargado)", not y.errs and not g["trono"](y), y.errs[:2])
    # ── LO DE UNA SOLA PERSONA (25 dic): lo que hizo, si vino y lo que le toca; el dinero, sólo a quien ve los pagos ──
    g["SEMILLA"]["trabajadores"] = g["SEMILLA"]["trabajadores"] + [{"id": "t-beltran", "nombre": "BELTRÁN INVENTADO", "categoria": "jornalero", "sueldo_dia": 400, "activo": True}]
    g["SEMILLA"]["actividades"] = [{"id": "ac1763900000000ab12cd5", "fecha": "2026-11-23", "parcelaId": "sf4", "tipo": "Riego", "registradoPor": {"tipo": "trabajador", "id": "t-beltran", "nombre": "BELTRÁN INVENTADO"}, "costoMO": 400, "costoInsumos": 0, "costoMaq": 0, "costoTotal": 400, "estado": "aprobado"}]
    x = abrir(b, "7391", "2026-11-23T18:30:00-06:00"); decir(x, "¿Qué hizo Beltrán esta semana?"); r = resp(x)
    caso("de una persona dice sus días y en qué trabajó, con su lugar", "BELTRÁN INVENTADO, esta semana" in r and "1 día de trabajo" in r and "Riego en San Felipe 4: lunes 23" in r, plano(r))
    decir(x, "¿Cuánto le toca a Beltrán?"); r = resp(x); bt = x.locator(".msj-burbuja.asistente").last.get_by_role("button", name="Verlo en Pagos al personal")
    caso("a la administración le dice lo que le toca, lo mismo que Pagos al personal, con el botón para ir", "le tocan $400 por 1 día" in r and "Le faltan por recibir $400" in r and bt.count() == 1, plano(r))
    if bt.count(): bt.first.click(); x.wait_for_timeout(1200)
    caso("y en Pagos al personal sale esa misma cifra de esa persona", "BELTRÁN INVENTADO" in x.locator("body").inner_text() and "$400" in x.locator("body").inner_text() and not g["trono"](x), plano(x.locator("body").inner_text()[:600]))
    y = abrir(b, "5501", "2026-11-23T18:35:00-06:00"); decir(y, "¿Cuánto le toca a Beltrán?"); r = resp(y)
    caso("al encargado no se le dice lo que le toca a otro", "no lo puedo contestar con tu perfil" in r and "$" not in r, plano(r))
    decir(y, "¿Vino Beltrán hoy?"); r = resp(y)
    caso("pero sí si vino y en qué trabajó, sin dinero", "Sí: hoy, BELTRÁN INVENTADO trabajó en Riego (San Felipe 4)" in r and "$" not in r, plano(r))
    decir(y, "¿Vino Fulano hoy?"); r = resp(y)
    caso("de quien no está en el personal, lo dice", "no hay nadie que se llame «Fulano»" in r, plano(r))
    caso("nada tronó preguntando por una persona", not x.errs and not y.errs, (x.errs + y.errs)[:2])
    # ── LO SEMBRADO, CUÁNDO SE HIZO UN TRABAJO Y QUIÉN ANDA DE VACACIONES (25 dic): lo del campo, sin dinero, también para el encargado ──
    decir(y, "¿Qué hay sembrado?"); r = resp(y)
    caso("sin nada en el Calendario lo dice, con el botón para ponerlo, y no inventa un cultivo", "Calendario" in r and "todavía no la sé contestar" not in r and "$" not in r, plano(r))
    decir(y, "¿Cuándo se regó San Felipe 4?"); r = resp(y)
    caso("cuándo se hizo un trabajo sale de lo registrado, con su día", "lunes 23 de noviembre" in r and "$" not in r, plano(r))
    decir(y, "¿Cuándo se deshierbó San Felipe 4?"); r = resp(y)
    caso("de un trabajo que no está registrado se dice, sin dar otro día", "deshierb" in r.lower() and "lunes 23" not in r and "$" not in r, plano(r))
    decir(y, "¿Quién está de vacaciones?"); r = resp(y)
    caso("quién está de vacaciones, y si nadie, lo dice", "No hay vacaciones registradas de nadie" in r, plano(r))
    decir(y, "¿Cuántas hectáreas tiene San Felipe 4?"); r = resp(y)
    caso("lo que mide una parcela", "San Felipe 4 mide 3 hectáreas" in r, plano(r))
    caso("nada tronó preguntando por el campo", not y.errs and not g["trono"](y), y.errs[:2])
    # ── LA FACTURA EN LA CONVERSACIÓN (9 dic): el XML se abre en el aparato, sin IA, y sale la propuesta del gasto ──
    import tempfile as _tf, pathlib as _pl2
    D = _pl2.Path(_tf.mkdtemp())
    def cfdi(nombre, uuid, tipo="I", total="37600.00", moneda="MXN", emisor="AAA010101AAA", timbre=True):
        (D / nombre).write_text(f"""<?xml version="1.0" encoding="UTF-8"?><cfdi:Comprobante xmlns:cfdi="http://www.sat.gob.mx/cfd/4" xmlns:tfd="http://www.sat.gob.mx/TimbreFiscalDigital" Version="4.0" Fecha="2026-11-21T10:00:00" Folio="881" SubTotal="32413.79" Total="{total}" Moneda="{moneda}" TipoDeComprobante="{tipo}" FormaPago="03">
<cfdi:Emisor Rfc="{emisor}" Nombre="AGROINSUMOS INVENTADOS SA DE CV"/><cfdi:Receptor Rfc="XAXX010101000" Nombre="RECEPTOR DE PRUEBA"/>
<cfdi:Conceptos><cfdi:Concepto Descripcion="UREA 46% BULTO 50 KG" Cantidad="40" ValorUnitario="810.34" Importe="32413.79" ClaveProdServ="10171500"/></cfdi:Conceptos>
<cfdi:Complemento>{f'<tfd:TimbreFiscalDigital UUID="{uuid}" FechaTimbrado="2026-11-21T10:01:00"/>' if timbre else ''}</cfdi:Complemento></cfdi:Comprobante>""", encoding="utf8"); return str(D / nombre)
    def mandar_archivo(z, ruta):
        z.evaluate("p => window.__agroIr(p)", "home"); z.wait_for_timeout(250); z.evaluate("p => window.__agroIr(p)", "dictado"); z.wait_for_timeout(600)
        z.get_by_label("Adjuntar documento").set_input_files(ruta); z.wait_for_timeout(400); z.get_by_role("button", name="Mandar").click(); z.wait_for_timeout(1200)
        return z.locator(".msj-burbuja.mio").last, z.locator(".msj-burbuja.asistente").last.inner_text()
    U = "A1B2C3D4-0000-4000-8000-AAAAAAAAAAAA"
    x.evaluate("""() => { window.__pedidosIA = []; window.__agroEntender = async (p) => { window.__pedidosIA.push(p); return { ok: false }; }; }""")
    c0 = cuenta(x); bur, r = mandar_archivo(x, cfdi("factura.xml", U)); t = bur.inner_text()
    caso("el XML de una factura sale como propuesta de gasto con su total y su proveedor, sin llamar a ningún modelo", "Abrí la factura" in r and "37,600" in t and "AGROINSUMOS INVENTADOS" in t and x.evaluate("() => window.__pedidosIA.length") == 0, plano(t)[-500:] + " ## " + plano(r))
    caso("abrirla no guardó nada todavía", cuenta(x)["egr"] == c0["egr"])
    bur.get_by_role("button", name="Sí, así fue").click(); x.wait_for_timeout(900)
    eg = x.evaluate("u => (window.__agroDatos.egresos || []).filter(e => e.uuid === u)", U)
    caso("al confirmar queda UN gasto con el total exacto, la fecha de la factura, su proveedor y su folio fiscal", len(eg) == 1 and eg[0]["monto"] == 37600 and eg[0]["fecha"] == "2026-11-21" and eg[0]["proveedor"] == "AGROINSUMOS INVENTADOS SA DE CV" and eg[0].get("tieneComprobanteFiscal") is True and "UREA" in eg[0]["concepto"], eg)
    bur, r = mandar_archivo(x, cfdi("factura-otra-vez.xml", U))
    caso("la misma factura mandada otra vez no se propone: dice que ya está registrada", "ya está registrada" in r and bur.get_by_role("button", name="Sí, así fue").count() == 0 and cuenta(x)["egr"] == c0["egr"] + 1, plano(r))
    bur, r = mandar_archivo(x, cfdi("nomina.xml", "B1B2C3D4-0000-4000-8000-BBBBBBBBBBBB", tipo="N"))
    caso("un recibo de nómina no crea ningún pago ni gasto, y lo dice", "recibo de nómina" in r and "Pagos al personal" in r and cuenta(x)["egr"] == c0["egr"] + 1, plano(r))
    bur, r = mandar_archivo(x, cfdi("credito.xml", "C1B2C3D4-0000-4000-8000-CCCCCCCCCCCC", tipo="E"))
    caso("una nota de crédito no es un gasto nuevo", "nota de crédito" in r and bur.get_by_role("button", name="Sí, así fue").count() == 0, plano(r))
    bur, r = mandar_archivo(x, cfdi("dolares.xml", "D1B2C3D4-0000-4000-8000-DDDDDDDDDDDD", moneda="USD"))
    caso("una factura en dólares no se convierte sola", "está en USD" in r and bur.get_by_role("button", name="Sí, así fue").count() == 0, plano(r))
    bur, r = mandar_archivo(x, cfdi("prefactura.xml", "", timbre=False))
    caso("un XML sin timbre no se toma como factura", "no trae folio fiscal" in r and bur.get_by_role("button", name="Sí, así fue").count() == 0, plano(r))
    (D / "factura.pdf").write_bytes(b"%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF")
    bur, r = mandar_archivo(x, str(D / "factura.pdf"))
    caso("de un PDF no se saca el total: lo dice y pide el XML", "De un PDF no saco el total" in r and "XML" in r and cuenta(x)["egr"] == c0["egr"] + 1, plano(r))
    caso("nada tronó con las facturas", not x.errs and not g["trono"](x), x.errs[:2])
    b.close()
print(f"\n{sum(res)}/{len(res)} pasan"); sys.exit(0 if all(res) else 1)

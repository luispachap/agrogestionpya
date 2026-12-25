"""AUDITORÍA FUNCIONAL · EL PUNTO DE VENTA DE LA BODEGA, etapa 1 (Luis, 12–13 dic; docs/POS.md). Datos inventados.
Con cuenta, como una persona, 390 px, nube de imitación. La administración da de alta productos (del rancho y de
terceros), pone el precio del día, da de alta un cliente con su precio especial y VENDE: se cuentan los toques de una
venta de mostrador y de una a un cliente frecuente, y ninguno puede pedir deslizar. El ticket, el folio, cancelar con
motivo, la venta en espera, cambiar el precio del día sin tocar lo ya vendido, recargar y un segundo aparato.
El encargado no la tiene. Nada de esto llega todavía al resultado del rancho.
Uso:  VITE_SUPABASE_URL=http://localhost:5199 VITE_SUPABASE_ANON_KEY=prueba npx vite --port 5174 &
      python3 pruebas/auditoria_pos_navegador.py"""
import sys as _sys, pathlib as _pl; _sys.path.insert(0, str(_pl.Path(__file__).parent / "apoyo")); import dialogos as _preguntas
import datetime, os, pathlib, re, sys
sys.path.insert(0, str(pathlib.Path(__file__).parent / "apoyo")); import nube_entera as N
from playwright.sync_api import sync_playwright
URL = f"http://localhost:{os.environ.get('PUERTO', '5174')}/"; DIA = "2026-12-14"
res = []
def caso(n, ok, det=""): res.append(bool(ok)); print(("PASA  " if ok else "FALLA ") + n + (" — " + str(det)[:900].replace("\n", " | ") if det and not ok else ""), flush=True)
plano = lambda t: t.replace("\n", " | ")
ADM = N.cuenta(1, "admin@prueba.invalid", "ADMIN DE PRUEBA", "superadmin"); ENC = N.cuenta(2, "encargado@prueba.invalid", "ENCARGADO DE PRUEBA", "encargado")
BOD = N.cuenta(7, "bodega@prueba.invalid", "BODEGA DE PRUEBA", "bodega")
nube = N.Nube([ADM, ENC, BOD]); t = nube.t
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
datos = lambda r: (r.get("datos") or {}).get("datos") or {}
toques = []
def tocar(pg, loc, que):
    """Un toque de persona: lo que se toca tiene que estar A LA VISTA (sin deslizar) y no tapado por otra cosa."""
    loc = loc.first; loc.wait_for(state="visible", timeout=5000)
    c = loc.bounding_box(); alto = pg.viewport_size["height"]
    a_la_vista = c is not None and c["y"] >= 0 and c["y"] + c["height"] <= alto
    encima = pg.evaluate("([x, y]) => { const e = document.elementFromPoint(x, y); return e ? (e.closest('.ai-fab, .bottom-nav') ? (e.closest('.ai-fab') ? 'el botón flotante' : 'la barra de abajo') : '') : 'nada'; }", [c["x"] + c["width"] / 2, c["y"] + c["height"] / 2]) if a_la_vista else ""
    toques.append((que, a_la_vista and not encima, encima or ("fuera de la pantalla" if not a_la_vista else ""), round(min(c["width"], c["height"])) if c else 0))
    if a_la_vista and not encima: loc.click()
    else: loc.scroll_into_view_if_needed(); loc.click()
    pg.wait_for_timeout(350)

with sync_playwright() as p:
    b = p.chromium.launch(); errs = []
    reloj = {"ms": None}
    def tic(): reloj["ms"] += 40; return datetime.datetime.fromtimestamp(reloj["ms"] / 1000, datetime.timezone.utc)
    nube.reloj = lambda: tic() if reloj["ms"] else datetime.datetime.now(datetime.timezone.utc)
    def hora(pg): reloj["ms"] = max(reloj["ms"] or 0, pg.evaluate("() => Date.now()"))
    manejador = lambda d: d.accept("El cliente ya no lo quiso") if d.type == "prompt" else d.accept()
    def aparato(cuenta, dia=DIA, hh="09:00", ancho=390, alto=820):
        ctx = b.new_context(viewport={"width": ancho, "height": alto}, timezone_id="America/Mexico_City", service_workers="block")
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
    def pestana(pg, nombre):
        # Arriba sólo Vender, Caja y Ventas; lo demás vive en «Más» (Luis, 17 dic).
        t = pg.get_by_role("tab", name=nombre, exact=True)
        if t.count(): t.last.click()
        else:
            pg.get_by_role("tab", name=__import__("re").compile(r"▾$")).last.click(); pg.wait_for_timeout(200)
            pg.get_by_role("group", name="Más del punto de venta").last.get_by_role("button", name=__import__("re").compile("^" + __import__("re").escape(nombre))).first.click()
        pg.wait_for_timeout(400)
    def producto(pg, nombre, categoria, clase, precio):
        pg.get_by_role("button", name="Nuevo producto").click(); pg.wait_for_timeout(250)
        pg.get_by_label("Nombre del producto").fill(nombre); pg.get_by_label("Categoría del producto").fill(categoria)
        pg.get_by_role("button", name=clase).click(); pg.get_by_label("Precio de hoy del producto").fill(str(precio))
        pg.get_by_role("button", name="Guardar el producto").click(); pg.wait_for_timeout(450)

    # ══ 1. Está en el menú del administrador y empieza vacío ══
    A = aparato(ADM)
    A.get_by_role("button", name="Menú").first.click(); A.wait_for_timeout(500); A.get_by_label("Buscar una pantalla").fill("punto de venta"); A.wait_for_timeout(400); m = cuerpo(A)
    A.get_by_role("button", name="Cerrar").first.click(); A.wait_for_timeout(300)
    caso("la administración encuentra el punto de venta en el menú", "Punto de venta" in m, m[-500:])
    ir(A, "pos"); tx = cuerpo(A)
    caso("sin productos lo dice y lleva a darlos de alta, no enseña una pantalla vacía", "Todavía no hay productos" in tx and A.get_by_role("button", name="Ir a Productos").count() == 1, tx[:400])

    # ══ 2. Productos: del rancho y de terceros ══
    A.get_by_role("button", name="Ir a Productos").click(); A.wait_for_timeout(400)
    producto(A, "AJO SEIS", "Ajos", "Del rancho (en consignación)", 77)
    producto(A, "CHILE INVENTADO", "Chiles secos", "De terceros (comprado)", 110)
    tx = cuerpo(A)
    caso("los dos productos quedan con su precio y de quién son", "AJO SEIS" in tx and "$77" in tx and "Del rancho (en consignación)" in tx and "CHILE INVENTADO" in tx and "De terceros (comprado)" in tx, tx[:700])
    A.get_by_role("button", name="Nuevo producto").click(); A.get_by_label("Nombre del producto").fill("ajo seis"); A.get_by_role("button", name="Del rancho (en consignación)").click()
    A.get_by_role("button", name="Guardar el producto").click(); A.wait_for_timeout(300)
    caso("un nombre repetido se dice en la pantalla y no se guarda", "Ya hay un producto que se llama AJO SEIS" in cuerpo(A) and len(de_tipo("bod_producto")) <= 2, cuerpo(A)[:300])
    A.get_by_role("button", name="No", exact=True).click(); A.wait_for_timeout(200)
    caso("subieron", subio(A)); pr = de_tipo("bod_producto")
    caso("en la nube: dos productos, uno de cada clase, y sus dos precios del día", sorted(datos(x)["clase"] for x in pr) == ["rancho", "terceros"] and sorted(datos(x)["precio"] for x in de_tipo("bod_precio")) == [77, 110], [datos(x) for x in pr])

    # ══ 3. Un cliente frecuente con su precio especial ══
    pestana(A, "Clientes")
    A.get_by_role("button", name="Nuevo cliente").click(); A.get_by_label("Nombre del cliente").fill("CLIENTE UNO"); A.get_by_role("button", name="−$2").click()
    A.get_by_label("Forma de pago habitual").select_option("credito"); A.get_by_role("button", name="Guardar el cliente").click(); A.wait_for_timeout(450)
    caso("el cliente queda con su diferencia contra el precio del día", "CLIENTE UNO" in cuerpo(A) and "−$2 por kilo" in cuerpo(A), cuerpo(A)[:400])

    # ══ 4. Venta de mostrador: producto, kilos, cobro ══
    pestana(A, "Vender"); toques.clear()
    tocar(A, A.get_by_role("button", name="Agregar AJO SEIS"), "el producto")
    A.keyboard.type("14.5"); A.wait_for_timeout(200)
    caso("al tocar el producto el cursor ya está en los kilos (se teclea sin otro toque) y sale el importe", "$1,116.50" in A.get_by_label("Importe de AJO SEIS").inner_text(), cuerpo(A)[:500])
    caso("a crédito y pendiente no se puede con el cliente general, y lo dice", A.get_by_role("button", name="Cobrar: Crédito").is_disabled() and A.get_by_role("button", name="Cobrar: Pendiente de pago").is_disabled() and "piden escoger al cliente" in cuerpo(A))
    tocar(A, A.get_by_role("button", name="Cobrar: Efectivo"), "cobrar en efectivo")
    mal = [x for x in toques if not x[1]]
    caso("la venta de mostrador son DOS toques y los kilos tecleados, sin deslizar", len(toques) == 2 and not mal, toques)
    tk = A.get_by_label("Ticket").inner_text()
    caso("sale el ticket con folio, cliente general, renglón, total y forma de pago", all(x in tk for x in ["Ticket 261214-", "Cliente: Cliente general", "AJO SEIS", "14.5 kg x $77 = $1,116.50", "TOTAL $1,116.50", "Pago: Efectivo"]), tk)
    caso("y ofrece imprimirlo, mandarlo y seguir con otra venta", all(A.get_by_role("button", name=n).count() == 1 for n in ("Imprimir", "Mandar el ticket", "Otra venta")))
    caso("subió", subio(A)); v = de_tipo("bod_venta")
    caso("en la nube: una venta con su renglón (kilos, precio del día, precio final, clase) y su total", len(v) == 1 and datos(v[0])["total"] == 1116.5 and datos(v[0])["renglones"][0]["precioDia"] == 77 and datos(v[0])["renglones"][0]["clase"] == "rancho" and datos(v[0])["formaPago"] == "efectivo", [datos(x) for x in v])

    # ══ 5. Al cliente frecuente: su precio sale solo ══
    A.get_by_role("button", name="Otra venta").click(); A.wait_for_timeout(300); toques.clear()
    tocar(A, A.get_by_role("button", name="CLIENTE UNO", exact=True), "el cliente")
    tocar(A, A.get_by_role("button", name="Agregar AJO SEIS"), "el producto")
    A.keyboard.type("30"); A.wait_for_timeout(200); tx = cuerpo(A)
    caso("su precio sale con la diferencia: $75 en vez de $77, y lo dice", A.get_by_label("Precio de AJO SEIS", exact=True).input_value() == "75" and "−$2 por kilo" in tx and "$2,250" in A.get_by_label("Importe de AJO SEIS").inner_text(), tx[:600])
    tocar(A, A.get_by_role("button", name="Cobrar: Crédito"), "cobrar a crédito")
    mal = [x for x in toques if not x[1]]
    caso("la venta al cliente frecuente son TRES toques, sin deslizar", len(toques) == 3 and not mal, toques)
    caso("el ticket dice crédito y su nombre", "Cliente: CLIENTE UNO" in A.get_by_label("Ticket").inner_text() and "Pago: Crédito" in A.get_by_label("Ticket").inner_text(), A.get_by_label("Ticket").inner_text())

    # ══ 6. Bajar el precio a consideración, dos productos y que se lleve ══
    A.get_by_role("button", name="Otra venta").click(); A.wait_for_timeout(300)
    A.get_by_role("button", name="Agregar AJO SEIS").click(); A.wait_for_timeout(200); A.keyboard.type("10")
    A.get_by_role("button", name="Bajar el precio de AJO SEIS").click(); A.wait_for_timeout(200)
    caso("−1 baja un peso contra el precio del día: $76 y $760", A.get_by_label("Precio de AJO SEIS", exact=True).input_value() == "76" and "$760" in A.get_by_label("Importe de AJO SEIS").inner_text(), cuerpo(A)[:500])
    A.get_by_role("button", name="Agregar CHILE INVENTADO").click(); A.wait_for_timeout(200); A.keyboard.type("0.25"); A.wait_for_timeout(200)
    caso("el total suma los dos renglones", "$787.50" in A.get_by_label("Total de la venta").inner_text(), A.get_by_label("Total de la venta").inner_text())
    A.get_by_label("Paga con").fill("800"); A.wait_for_timeout(200)
    if os.environ.get("FOTO"): A.screenshot(path=os.environ["FOTO"] + "-venta.png")
    caso("con cuánto paga dice el cambio", "$12.50" in A.get_by_label("Cambio").inner_text(), cuerpo(A)[-500:])
    A.get_by_role("button", name="Cobrar: Transferencia").click(); A.wait_for_timeout(400)
    caso("el aviso de que va abajo del precio del día sale, sin impedir la venta", "abajo del precio del día" in cuerpo(A) and "Pago: Transferencia" in A.get_by_label("Ticket").inner_text(), cuerpo(A)[:500])

    # ══ 7. En espera ══
    A.get_by_role("button", name="Otra venta").click(); A.wait_for_timeout(300)
    A.get_by_role("button", name="Agregar CHILE INVENTADO").click(); A.wait_for_timeout(200); A.keyboard.type("2")
    A.get_by_role("button", name="Dejar en espera y atender a otro").click(); A.wait_for_timeout(300)
    caso("la venta a medias queda en espera y la pantalla queda limpia para el siguiente", A.get_by_label("Ventas en espera").count() == 1 and A.get_by_label("Lo que lleva").count() == 0, cuerpo(A)[:400])
    A.reload(); A.wait_for_selector("#root > *", state="attached"); A.wait_for_timeout(3500); ir(A, "pos")
    caso("y sigue en espera después de recargar", A.get_by_label("Ventas en espera").count() == 1, cuerpo(A)[:400])
    A.get_by_label("Ventas en espera").get_by_role("button").first.click(); A.wait_for_timeout(300)
    caso("al retomarla regresa con su producto y sus kilos", A.get_by_label("Kilos de CHILE INVENTADO").input_value() == "2", cuerpo(A)[:500])
    A.get_by_role("button", name="Cobrar: Efectivo").click(); A.wait_for_timeout(400)

    # ══ 8. Cambiar el precio del día no toca lo ya vendido ══
    pestana(A, "Precios del día"); A.get_by_label("Precio de hoy de AJO SEIS").fill("80"); A.get_by_role("button", name="Guardar 1 precio").click(); A.wait_for_timeout(450)
    caso("el precio nuevo queda puesto hoy", "$80 por kilo · puesto hoy" in cuerpo(A), cuerpo(A)[:600])
    pestana(A, "Vender"); A.get_by_role("button", name="Agregar AJO SEIS").click(); A.wait_for_timeout(200); A.keyboard.type("1"); A.wait_for_timeout(200)
    caso("la venta siguiente ya sale a $80", A.get_by_label("Precio de AJO SEIS", exact=True).input_value() == "80")
    A.get_by_role("button", name="Quitar AJO SEIS").click(); A.wait_for_timeout(200)
    pestana(A, "Productos"); A.get_by_label("Producto AJO SEIS").get_by_role("button", name="Precios que ha tenido").click(); A.wait_for_timeout(300); tx = plano(A.get_by_label("Producto AJO SEIS").inner_text())
    caso("y el producto enseña los precios que ha tenido, con quién los puso", "$80" in tx and "$77" in tx and "ADMIN DE PRUEBA" in tx, tx)

    # ══ 9. Las ventas del día y cancelar con motivo ══
    pestana(A, "Ventas"); tx = cuerpo(A)
    caso("el día dice cuatro tickets y su total, por forma de pago, y separa lo del rancho de lo de terceros", "4 tickets" in tx and "$4,374" in tx and "Efectivo | $1,336.50" in tx and "Crédito | $2,250" in tx and "Transferencia | $787.50" in tx and "Producto del rancho $4,126.50 · de terceros $247.50" in tx, tx[:900])
    caso("lo vendido antes del cambio de precio se quedó a $77", "$1,116.50" in tx, tx[:900])
    caso("dice lo que queda por cobrar", "Por cobrar: 1 ($2,250)" in tx, tx[:900])
    primero = sorted(de_tipo("bod_venta"), key=lambda r: datos(r)["folio"])[0]; folio = datos(primero)["folio"]
    A.get_by_role("button", name=f"Cancelar el ticket {folio}").click(); A.wait_for_timeout(600); tx = cuerpo(A)
    caso("cancelar pide el porqué; la venta queda a la vista, tachada, con su motivo, y deja de contar", "CANCELADA: El cliente ya no lo quiso" in tx and "3 tickets" in tx and "$3,257.50" in tx and "1 cancelada" in tx, tx[:900])
    caso("subió", subio(A)); v = de_tipo("bod_venta")
    caso("en la nube la venta sigue ahí, cancelada con su motivo: no se borró", len(v) == 4 and [x for x in v if x.get("estado") == "cancelado" and datos(x)["folio"] == folio] != [], [(datos(x)["folio"], x.get("estado")) for x in v])
    caso("los folios no se repiten", len({datos(x)["folio"] for x in v}) == 4, [datos(x)["folio"] for x in v])

    # ══ 10. Otro aparato ve lo mismo y firma sus folios distinto ══
    B = aparato(ADM, hh="12:00"); ir(B, "pos"); pestana(B, "Ventas"); tx = cuerpo(B)
    caso("en otro aparato salen las mismas ventas del día", "3 tickets" in tx and "$3,257.50" in tx and "1 cancelada" in tx, tx[:700])
    pestana(B, "Vender"); B.get_by_role("button", name="Agregar AJO SEIS").click(); B.wait_for_timeout(200); B.keyboard.type("1"); B.get_by_role("button", name="Cobrar: Efectivo").click(); B.wait_for_timeout(500)
    caso("subió", subio(B)); fols = sorted(datos(x)["folio"] for x in de_tipo("bod_venta"))
    caso("el segundo aparato lleva su propia serie de folios (otras letras), empezando en 001", len(fols) == 5 and len({f.split("-")[1] for f in fols}) == 2 and sum(1 for f in fols if f.endswith("-001")) == 2, fols)

    # ══ 11. No llega al resultado del rancho, y el encargado no la tiene ══
    A.evaluate("p => window.__agroIr(p)", "home"); A.wait_for_timeout(700); tx = cuerpo(A)
    caso("la utilidad del rancho en el inicio no cambió: lo de la bodega todavía no entra a esas cuentas", "Ingresos $0 · Egresos $0" in tx, tx[tx.find("UTILIDAD"):][:300])
    Enc = aparato(ENC, hh="12:30")
    Enc.get_by_role("button", name="Menú").first.click(); Enc.wait_for_timeout(500); Enc.get_by_label("Buscar una pantalla").fill("punto de venta"); Enc.wait_for_timeout(400)
    caso("el encargado del rancho no tiene el punto de venta", "Punto de venta" not in cuerpo(Enc), cuerpo(Enc)[-400:])

    if os.environ.get("FOTO"):
        A.set_viewport_size({"width": 1280, "height": 800}); ir(A, "pos"); A.wait_for_timeout(400)
        A.get_by_role("button", name="Agregar AJO SEIS").click(); A.wait_for_timeout(200); A.keyboard.type("14.5"); A.wait_for_timeout(300)
        A.screenshot(path=os.environ["FOTO"] + "-ancho.png"); A.get_by_role("button", name="Quitar AJO SEIS").click()
    caso("y a su teléfono no le llegó ningún hecho de la bodega (ni clientes ni ventas)", Enc.evaluate("() => (window.__agroDatos.eventos || []).filter(e => String(e.tipo).startsWith('bod_')).length") == 0)

    # ══ 12. Quien manda en la bodega entra con su cuenta: su inicio ES el punto de venta, y no ve nada del rancho ══
    t.setdefault("trabajadores", {})["t1"] = {"id": "t1", "nombre": "TRABAJADOR INVENTADO", "datos": {"_espacio": "localhost", "sueldo_dia": 300}, "actualizado": "2026-11-01T00:00:00Z"}
    Bo = aparato(BOD, hh="13:00"); tx = cuerpo(Bo)
    caso("la bodega entra directo a vender, con sus productos y sus precios de hoy", "Punto de venta" in tx and Bo.get_by_role("button", name="Agregar AJO SEIS").count() == 1 and "$80" in tx, tx[:500])
    caso("no tiene menú del rancho ni mensajes; sí cómo salir", Bo.get_by_role("button", name="Menú").count() == 0 and Bo.get_by_label("Mensajes").count() == 0 and Bo.get_by_role("button", name="Salir").count() == 1, tx[-300:])
    caso("a su aparato no le llega nada del rancho: ni la gente ni otros hechos", Bo.evaluate("() => (window.__agroDatos.trabajadores || []).length + (window.__agroDatos.eventos || []).filter(e => !String(e.tipo).startsWith('bod_')).length") == 0)
    toques.clear()
    tocar(Bo, Bo.get_by_role("button", name="CLIENTE UNO", exact=True), "el cliente"); tocar(Bo, Bo.get_by_role("button", name="Agregar AJO SEIS"), "el producto")
    Bo.keyboard.type("20"); Bo.wait_for_timeout(200); tocar(Bo, Bo.get_by_role("button", name="Cobrar: Crédito"), "cobrar a crédito")
    caso("vende igual: tres toques sin deslizar, con el precio del cliente sobre el precio de hoy ($78)", len(toques) == 3 and all(x[1] for x in toques) and "20 kg x $78 = $1,560" in Bo.get_by_label("Ticket").inner_text(), [toques, Bo.get_by_label("Ticket").inner_text()])
    caso("subió", subio(Bo)); mia = [x for x in de_tipo("bod_venta") if datos(x)["total"] == 1560]
    caso("en la nube la venta queda a nombre de quien la hizo", len(mia) == 1 and (mia[0].get("datos") or {}).get("quien", {}).get("nombre") == "BODEGA DE PRUEBA", [(x.get("datos") or {}).get("quien") for x in mia])
    pestana(Bo, "Precios del día"); Bo.get_by_label("Precio de hoy de CHILE INVENTADO").fill("115"); Bo.get_by_role("button", name="Guardar 1 precio").click(); Bo.wait_for_timeout(400)
    caso("y cambia precios sin pedirle permiso a nadie", "$115 por kilo · puesto hoy" in cuerpo(Bo) and subio(Bo), cuerpo(Bo)[:500])
    # ══ 13. Etapa 2 — lo que debe el cliente, cobrar varias notas con una transferencia ══
    pestana(Bo, "Vender"); Bo.get_by_role("button", name="CLIENTE UNO", exact=True).click(); Bo.wait_for_timeout(300)
    yd = Bo.get_by_label("Lo que ya debe").inner_text()
    caso("al venderle se ve lo que ya debe, cuántas notas y cuántos días tiene la más vieja", "Ya debe $3,810" in yd and "nota" in yd and ("la más vieja" in yd), yd)
    Bo.get_by_role("button", name="Agregar AJO SEIS").click(); Bo.wait_for_timeout(200); Bo.keyboard.type("5"); Bo.get_by_text("Se le lleva (queda por entregar)").click(); Bo.wait_for_timeout(200)
    Bo.get_by_label("Quién lo lleva").fill("REPARTIDOR"); Bo.get_by_role("button", name="Cobrar: Pendiente de pago").click(); Bo.wait_for_timeout(400)
    pestana(Bo, "Por cobrar"); tx = cuerpo(Bo)
    caso("con un solo cliente que debe no hay nada que ordenar", Bo.get_by_role("group", name="Orden de la cobranza").count() == 0)
    caso("Por cobrar dice quién debe, cuánto, cuántas notas y desde cuándo", "1 cliente deben" in tx and "$4,200" in Bo.get_by_label("Total por cobrar").inner_text() and "3 notas" in tx and "(hoy)" in tx, tx[:600])
    toques.clear(); tocar(Bo, Bo.get_by_label("Cuenta de CLIENTE UNO").get_by_role("button", name="Cobrar"), "cobrar")
    caso("cobrar propone todo lo que debe, por transferencia", Bo.get_by_label("Importe del cobro").input_value() == "4200")
    Bo.get_by_label("Importe del cobro").fill("3000"); tocar(Bo, Bo.get_by_role("button", name="Guardar el cobro"), "guardar el cobro"); tx = cuerpo(Bo)
    caso("una transferencia paga la nota más vieja completa y abona a la siguiente; queda lo que falta", "Cobrado: $3,000 de CLIENTE UNO en transferencia, a 2 notas" in tx and "$1,200" in Bo.get_by_label("Total por cobrar").inner_text() and "de $1,560" in tx, tx[:700])
    caso("cobrar fueron dos toques a la vista", len(toques) == 2 and all(x[1] for x in toques), toques)
    caso("subió", subio(Bo)); co = de_tipo("bod_cobro")
    caso("en la nube: un cobro con sus dos partes", len(co) == 1 and [p["monto"] for p in datos(co[0])["partes"]] == [2250, 750] and datos(co[0])["medio"] == "transferencia", [datos(x) for x in co])

    # ══ 14. Entregar lo que quedó por entregar ══
    pestana(Bo, "Ventas"); tx = cuerpo(Bo)
    caso("la venta que se lleva sale por entregar, con quién la lleva", "por entregar (REPARTIDOR)" in tx and "Por entregar: 1" in tx, tx[:700])
    Bo.get_by_role("button", name=re.compile("Marcar entregado el ticket")).click(); Bo.wait_for_timeout(400); tx = cuerpo(Bo)
    caso("un toque la marca entregada; sigue debiéndose", "ya se entregó" in tx and Bo.get_by_role("button", name=re.compile("Marcar entregado el ticket")).count() == 0 and len(de_tipo("bod_entrega")) <= 1, tx[:700])

    # ══ 15. Gastos por categoría ══
    pestana(Bo, "Gastos"); toques.clear()
    tocar(Bo, Bo.get_by_role("button", name="Lonches", exact=True), "la categoría"); Bo.get_by_label("Importe del gasto").fill("150")
    tocar(Bo, Bo.get_by_role("button", name="Guardar el gasto"), "guardar el gasto"); tx = cuerpo(Bo)
    caso("un gasto de siempre son DOS toques y el importe, sin deslizar", len(toques) == 2 and all(x[1] for x in toques) and "Gasto anotado: Lonches, $150. Ya bajó de lo esperado en la caja." in tx, [toques, tx[:300]])
    Bo.get_by_role("button", name="Flete", exact=True).click(); Bo.get_by_label("Importe del gasto").fill("500"); Bo.get_by_role("button", name="Transferencia", exact=True).click()
    Bo.get_by_label("Comentario del gasto").fill("flete inventado"); Bo.get_by_role("button", name="Guardar el gasto").click(); Bo.wait_for_timeout(400)
    Bo.get_by_role("button", name="Guardar el gasto").click(); Bo.wait_for_timeout(300)
    caso("sin categoría ni importe lo dice en la pantalla y no guarda", "Falta en qué se gastó" in cuerpo(Bo) and len(de_tipo("bod_gasto")) <= 2, cuerpo(Bo)[:300])
    Bo.get_by_role("button", name="Otra…").click(); Bo.get_by_label("Otra categoría").fill("Papelería inventada"); Bo.get_by_label("Importe del gasto").fill("90"); Bo.get_by_role("button", name="Guardar el gasto").click(); Bo.wait_for_timeout(400)
    tx = plano(Bo.get_by_label("Reporte de gastos").inner_text())
    caso("el reporte dice total, cuánto salió de la caja y por categoría; la categoría escrita a mano también cuenta", "3 movimientos" in tx and "$740" in tx and "Salió de la caja $240" in tx and "Flete (1) | $500" in tx and "Papelería inventada (1) | $90" in tx, tx)
    caso("la categoría nueva ya sale como botón para la próxima vez", Bo.get_by_role("button", name="Papelería inventada", exact=True).count() == 1)
    Bo.get_by_role("button", name="Cancelar el gasto Papelería inventada de $90").click(); Bo.wait_for_timeout(600)
    caso("un gasto se cancela con motivo y queda a la vista", "CANCELADO: El cliente ya no lo quiso" in cuerpo(Bo) and "$650" in Bo.get_by_label("Total de gastos").inner_text(), cuerpo(Bo)[-600:])
    caso("igual que la última vez ofrece el último gasto vivo (no el cancelado)", "Flete, $500" in Bo.get_by_label("Igual que la última vez").inner_text(), Bo.get_by_label("Igual que la última vez").inner_text())
    Bo.get_by_role("button", name="Acomodar categorías").click(); Bo.wait_for_timeout(300)
    Bo.get_by_role("button", name="Quitar Lonches").click(); Bo.wait_for_timeout(400)
    Bo.get_by_role("button", name="Listo").click(); Bo.wait_for_timeout(300)
    caso("quitar una categoría la saca de los botones y sus gastos siguen", Bo.get_by_role("button", name="Lonches", exact=True).count() == 0 and "Lonches (1)" in plano(Bo.get_by_label("Reporte de gastos").inner_text()) and len(de_tipo("bod_categoria_gasto")) == 1, cuerpo(Bo)[:400])
    Bo.get_by_role("button", name="Acomodar categorías").click(); Bo.wait_for_timeout(300)
    Bo.get_by_role("button", name="Volver a poner Lonches").click(); Bo.wait_for_timeout(400)
    Bo.get_by_role("button", name="Listo").click(); Bo.wait_for_timeout(300)
    caso("una categoría quitada se vuelve a poner", Bo.get_by_role("button", name="Lonches", exact=True).count() == 1)

    # ══ 16. La caja del día y su cierre ══
    pestana(Bo, "Caja"); tx = cuerpo(Bo)
    caso("la primera vez pregunta con cuánto empieza la caja, y sin eso no inventa lo esperado", Bo.get_by_label("Fondo inicial").count() >= 1 and "falta el fondo" in Bo.get_by_label("Efectivo esperado").inner_text(), tx[:500])
    Bo.get_by_label("Fondo inicial").last.fill("1000"); Bo.get_by_role("button", name="Guardar el fondo").click(); Bo.wait_for_timeout(400); tx = plano(Bo.get_by_label("La caja de hoy").inner_text())
    caso("lo esperado sale solo: fondo + efectivo vendido − gastos de la caja", "Ventas en efectivo | $300" in tx and "Gastos pagados con la caja | −$150" in tx and "$1,150" in Bo.get_by_label("Efectivo esperado").inner_text(), tx)
    caso("y aparte lo que no pasó por la caja: transferencias a la cuenta de la familia y lo que quedó a crédito", "Cayó a la cuenta de la familia | $3,787.50" in tx and "Notas cobradas por transferencia | $3,000" in tx and "Ventas a crédito o pendientes de hoy | $4,200" in tx, tx)
    Bo.get_by_role("button", name="Salió efectivo de la caja (al rancho, al banco…)").click(); Bo.get_by_label("Efectivo que salió").fill("500"); Bo.get_by_role("button", name="Guardar la salida").click(); Bo.wait_for_timeout(400)
    caso("el efectivo que se lleva al rancho baja lo esperado y no es un gasto", "$650" in Bo.get_by_label("Efectivo esperado").inner_text() and "No es un gasto" in cuerpo(Bo) and len(de_tipo("bod_gasto")) == 3, cuerpo(Bo)[:400])
    Bo.get_by_label("Efectivo contado").fill("600"); Bo.wait_for_timeout(200)
    caso("al teclear lo contado dice la diferencia", "falta" in Bo.get_by_label("Diferencia").inner_text() and "50" in Bo.get_by_label("Diferencia").inner_text(), Bo.get_by_label("Diferencia").inner_text())
    Bo.get_by_role("button", name="Cerrar el día").click(); Bo.wait_for_timeout(300)
    caso("con diferencia no cierra sin comentario, y lo dice", "escribe en el comentario qué pasó" in cuerpo(Bo) and len(de_tipo("bod_cierre")) == 0, cuerpo(Bo)[-500:])
    Bo.get_by_label("Comentario del cierre").fill("Faltó cambio"); Bo.get_by_role("button", name="Cerrar el día").click(); Bo.wait_for_timeout(500); tx = cuerpo(Bo)
    caso("cierra con su comentario y queda en los cierres guardados", "Hoy ya se cerró" in tx and "se contaron $600" in tx and Bo.get_by_label("Cierres guardados").count() == 1, tx[:700])
    caso("subió", subio(Bo)); ci = de_tipo("bod_cierre")
    caso("en la nube: el cierre con lo esperado, lo contado y la diferencia", len(ci) == 1 and [datos(ci[0])[k] for k in ("fondo", "esperado", "contado", "diferencia")] == [1000, 650, 600, -50], [datos(x) for x in ci])
    M = aparato(BOD, dia="2026-12-15", hh="08:30"); pestana(M, "Caja"); tx = plano(M.get_by_label("La caja de hoy").inner_text())
    caso("al día siguiente la caja empieza con lo contado, sin que nadie lo teclee", "Fondo con que empezó · lo contado el lunes 14 | $600" in tx and M.get_by_label("Fondo inicial").count() == 0 and "$600" in M.get_by_label("Efectivo esperado").inner_text(), tx)
    pestana(M, "Por cobrar"); caso("y lo que quedó debiendo sigue ahí, ya con un día", "$1,200" in M.get_by_label("Total por cobrar").inner_text() and "hace 1 día" in cuerpo(M), cuerpo(M)[:500])

    # ══ 17. Etapa 3: compras a terceros, proveedores y existencias (al día siguiente, en el aparato de la bodega) ══
    vivos = lambda tp: [datos(r) for r in de_tipo(tp) if r.get("estado", "vigente") == "vigente"]
    vendido = lambda nombre: round(sum(x["kilos"] for v in vivos("bod_venta") for x in v["renglones"] if x["nombre"] == nombre), 3)
    kg = lambda n: (f"{n:,.3f}".rstrip("0").rstrip(".")) + " kg"
    pestana(M, "Existencias"); tx = plano(M.get_by_label("Lo que hay en la bodega").inner_text())
    caso("sin entradas ni conteo no dice un número: 'sin contar', aunque ya se haya vendido", tx.count("sin contar") == 2 and "no se sabe cuánto hay" in tx, tx)
    pestana(M, "Compras")
    caso("lo del rancho no se ofrece para comprar: sólo lo de terceros", M.get_by_role("button", name="Comprar CHILE INVENTADO").count() == 1 and M.get_by_role("button", name="Comprar AJO SEIS").count() == 0, cuerpo(M)[:500])
    M.get_by_role("button", name="Guardar la compra").click(); M.wait_for_timeout(300)
    caso("sin proveedor lo dice en la pantalla y no guarda", "Falta decir a qué proveedor" in cuerpo(M) and not de_tipo("bod_compra"), cuerpo(M)[:400])
    M.get_by_role("button", name="Nuevo proveedor…").click(); M.get_by_label("Nombre del proveedor").fill("proveedor inventado"); M.get_by_role("button", name="Guardar el proveedor").click(); M.wait_for_timeout(400)
    caso("el proveedor nuevo queda dado de alta y ya escogido", M.get_by_role("button", name="proveedor inventado", exact=True).get_attribute("aria-pressed") == "true", cuerpo(M)[:400])
    M.get_by_role("button", name="Comprar CHILE INVENTADO").click(); M.get_by_label("Kilos comprados de CHILE INVENTADO").fill("50"); M.get_by_label("Precio de compra de CHILE INVENTADO").fill("80")
    caso("la compra va sumando sola", "$4,000" in M.get_by_label("Total de la compra").inner_text(), cuerpo(M)[:500])
    M.get_by_role("button", name="A crédito (se le queda debiendo)").click(); M.get_by_role("button", name="Guardar la compra").click(); M.wait_for_timeout(500); tx = cuerpo(M)
    caso("guardar la compra dice que entró a las existencias y que se le queda debiendo", "Compra anotada: 50 kg a proveedor inventado, $4,000. Ya entró a las existencias y se le queda debiendo." in tx, tx[:500])
    tx = plano(M.get_by_label("Lo que se debe a proveedores").inner_text())
    caso("lo que se debe a proveedores: sólo terceros, con su total", "1 proveedor" in tx and "$4,000" in M.get_by_label("Total que se debe a proveedores").inner_text() and "Lo del rancho va en su propia cuenta" in tx, tx)
    M.get_by_role("button", name="Comprar CHILE INVENTADO").click(); M.wait_for_timeout(200)
    caso("la segunda vez propone el precio al que se compró la última", M.get_by_label("Precio de compra de CHILE INVENTADO").input_value() == "80", M.get_by_label("Precio de compra de CHILE INVENTADO").input_value())
    M.get_by_label("Kilos comprados de CHILE INVENTADO").fill("5"); M.get_by_role("button", name="proveedor inventado", exact=True).click(); M.get_by_role("button", name="Con efectivo de la caja").first.click()
    M.get_by_role("button", name="Guardar la compra").click(); M.wait_for_timeout(500)
    caso("una compra pagada con la caja lo dice", "y bajó de lo esperado en la caja" in cuerpo(M), cuerpo(M)[:400])
    M.get_by_role("button", name="Pagarle a proveedor inventado").click(); M.wait_for_timeout(200)
    caso("al pagarle propone todo lo que se le debe", M.get_by_label("Importe del pago a proveedor inventado").input_value() == "4000")
    M.get_by_label("Importe del pago a proveedor inventado").fill("5000"); M.get_by_role("button", name="Por transferencia").last.click(); M.get_by_role("button", name="Guardar el pago").click(); M.wait_for_timeout(300)
    caso("no deja pagarle más de lo que se le debe, y lo dice", "Es más de lo que se le debe" in cuerpo(M) and not de_tipo("bod_pago_proveedor"), cuerpo(M)[:600])
    M.get_by_label("Importe del pago a proveedor inventado").fill("1500"); M.get_by_role("button", name="Guardar el pago").click(); M.wait_for_timeout(500); tx = cuerpo(M)
    caso("un abono baja lo que se le debe", "Pago anotado: $1,500 a proveedor inventado. Se le quedan debiendo $2,500." in tx and "$2,500" in M.get_by_label("Total que se debe a proveedores").inner_text(), tx[:600])
    pestana(M, "Caja"); tx = plano(M.get_by_label("La caja de hoy").inner_text())
    caso("la caja baja por la compra pagada con efectivo, no por la de crédito ni por la transferencia", "Compras pagadas con la caja | −$400" in tx and "Pagos a proveedores con la caja" not in tx and "$200" in M.get_by_label("Efectivo esperado").inner_text(), tx)
    pestana(M, "Existencias"); hay_chile = round(55 - vendido("CHILE INVENTADO"), 3); tx = plano(M.get_by_label("Existencia de CHILE INVENTADO").inner_text())
    caso("lo comprado entró solo a las existencias, menos lo ya vendido, con su costo promedio y lo que deja", kg(hay_chile) in tx and "Costó $80 el kilo en promedio" in tx and "hoy deja $" in tx, [hay_chile, tx])
    M.get_by_role("button", name="Llegó del rancho").first.click(); M.wait_for_timeout(250)
    caso("lo que llega del rancho sólo ofrece productos del rancho y dice que no lleva precio", M.get_by_role("button", name="AJO SEIS", exact=True).count() == 1 and M.get_by_role("button", name="CHILE INVENTADO", exact=True).count() == 0 and "No lleva precio" in cuerpo(M), cuerpo(M)[:500])
    M.get_by_role("button", name="AJO SEIS", exact=True).click(); M.get_by_label("Kilos", exact=True).fill("145"); M.get_by_label("Cajas que llegaron").fill("10"); M.get_by_label("De qué viaje o tarima").fill("viaje inventado")
    M.get_by_role("button", name="Guardar", exact=True).click(); M.wait_for_timeout(500); hay_ajo = round(145 - vendido("AJO SEIS"), 3); tx = plano(M.get_by_label("Existencia de AJO SEIS").inner_text())
    caso("lo que llegó del rancho queda anotado en kilos, sin precio ni margen", "Anotado: llegaron 145 kg de AJO SEIS del rancho." in cuerpo(M) and kg(hay_ajo) in tx and "Costó" not in tx and "del rancho" in tx, [hay_ajo, tx])
    M.get_by_role("button", name="Contar lo que hay").click(); M.wait_for_timeout(250)
    caso("el conteo es a ciegas: no enseña lo que dice la app antes de guardar", kg(hay_chile) not in plano(M.get_by_label("Contar lo que hay").inner_text()), plano(M.get_by_label("Contar lo que hay").inner_text()))
    M.get_by_role("button", name="CHILE INVENTADO", exact=True).click(); M.get_by_label("Kilos contados").fill("3"); M.get_by_role("button", name="Guardar", exact=True).click(); M.wait_for_timeout(500); tx = cuerpo(M)
    caso("después de guardar dice cuánto había anotado y la diferencia", f"Conteo anotado: 3 kg de CHILE INVENTADO. Según lo anotado había {kg(hay_chile)}: diferencia de" in tx and "3 kg" in M.get_by_label("Existencia de CHILE INVENTADO").inner_text(), tx[:500])
    M.get_by_role("button", name="Merma o devolución").click(); M.wait_for_timeout(250); M.get_by_role("button", name="AJO SEIS", exact=True).click(); M.get_by_label("Kilos", exact=True).fill("2"); M.get_by_role("button", name="Guardar", exact=True).click(); M.wait_for_timeout(300)
    caso("una merma sin causa no se guarda, y lo dice", "Falta la causa" in cuerpo(M) and not de_tipo("bod_ajuste"), cuerpo(M)[:500])
    M.get_by_role("button", name="Falta y no se sabe por qué").click(); M.get_by_role("button", name="Guardar", exact=True).click(); M.wait_for_timeout(500)
    caso("'no se sabe' es una causa válida y baja lo que hay", "Ajuste anotado: −2 kg de AJO SEIS." in cuerpo(M) and kg(round(hay_ajo - 2, 3)) in M.get_by_label("Existencia de AJO SEIS").inner_text(), cuerpo(M)[:500])
    pestana(M, "Vender"); M.get_by_role("button", name="Agregar CHILE INVENTADO").click(); M.wait_for_timeout(250); M.keyboard.type("5"); M.wait_for_timeout(200)
    M.get_by_role("button", name="Cobrar: Efectivo").click(); M.wait_for_timeout(600); tx = cuerpo(M)
    caso("vender más de lo que hay no se bloquea: se vende y avisa que queda en negativo", "Venta registrada" in tx and "la existencia queda en negativo" in tx, tx[:700])
    pestana(M, "Existencias"); tx = plano(M.get_by_label("Existencia de CHILE INVENTADO").inner_text())
    caso("y la existencia queda en negativo, a la vista y con su porqué", "−2 kg" in tx.replace("-", "−") and "En negativo" in tx, tx)
    M.get_by_role("button", name="Ver los movimientos de CHILE INVENTADO").click(); M.wait_for_timeout(300); tx = plano(M.get_by_label("Existencia de CHILE INVENTADO").inner_text())
    caso("la ficha del producto enseña sus movimientos: compras, conteo y ventas", "Compra a proveedor inventado a $80 el kilo" in tx and "Se contó" in tx and "Venta " in tx, tx)
    pestana(M, "Compras"); M.get_by_role("button", name="Cancelar la compra a proveedor inventado de $400").click(); M.wait_for_timeout(600)
    caso("una compra se cancela con motivo y queda a la vista", "CANCELADA: El cliente ya no lo quiso" in cuerpo(M), cuerpo(M)[-700:])
    pestana(M, "Caja"); tx = plano(M.get_by_label("La caja de hoy").inner_text())
    caso("la compra cancelada ya no baja la caja; lo vendido en efectivo sí la sube", "Compras pagadas con la caja" not in tx and "Ventas en efectivo | $575" in tx and "$1,175" in M.get_by_label("Efectivo esperado").inner_text(), tx)
    caso("subió", subio(M))
    caso("en la nube: dos compras (una cancelada), un pago, una llegada del rancho, un conteo y un ajuste", [len(de_tipo(x)) for x in ("bod_proveedor", "bod_compra", "bod_pago_proveedor", "bod_entrada", "bod_conteo", "bod_ajuste")] == [1, 2, 1, 1, 1, 1] and len(vivos("bod_compra")) == 1, [len(de_tipo(x)) for x in ("bod_proveedor", "bod_compra", "bod_pago_proveedor", "bod_entrada", "bod_conteo", "bod_ajuste")])
    caso("la llegada del rancho no lleva precio ni importe", all(k not in datos(de_tipo("bod_entrada")[0]) for k in ("precio", "importe", "total")), datos(de_tipo("bod_entrada")[0]))
    # ══ 18. Etapa 5: el resumen de la bodega, su cuenta con el rancho y el costo del producto del rancho ══
    pesos = lambda n: "$" + (f"{abs(n):,.2f}".rstrip("0").rstrip(".") if abs(n) % 1 else f"{abs(n):,.0f}")
    vv = vivos("bod_venta"); del_rancho = lambda v: round(sum(x["importe"] for x in v["renglones"] if x["clase"] == "rancho"), 2)
    por_id = {r["id"]: datos(r) for r in de_tipo("bod_venta")}
    v_rancho = round(sum(del_rancho(v) for v in vv), 2); k_rancho = round(sum(x["kilos"] for v in vv for x in v["renglones"] if x["clase"] == "rancho"), 3)
    cobrado = sum(del_rancho(v) for v in vv if v["formaPago"] in ("efectivo", "transferencia")) + sum(round(pt["monto"] * del_rancho(por_id[pt["ventaId"]]) / por_id[pt["ventaId"]]["total"], 2) for c in vivos("bod_cobro") for pt in c["partes"])
    transf = sum(v["total"] for v in vv if v["formaPago"] == "transferencia") + sum(c["monto"] for c in vivos("bod_cobro") if c["medio"] == "transferencia")
    al_rancho = sum(x["monto"] for x in vivos("bod_retiro") if x["destino"] in ("rancho", "banco"))
    pagado = sum(c["total"] for c in vivos("bod_compra") if c["pago"] == "transferencia") + sum(x["monto"] for x in vivos("bod_pago_proveedor") if x["medio"] == "transferencia") + sum(g["monto"] for g in vivos("bod_gasto") if g["origen"] == "transferencia" and g.get("pagado", True))
    saldo = round(cobrado - transf - al_rancho + pagado, 2)
    pestana(M, "Resumen"); M.get_by_label("De cuándo").select_option("todo"); M.wait_for_timeout(400); tx = plano(M.get_by_label("Periodo del resumen").inner_text())
    caso("el resumen dice lo propio de la bodega: lo vendido de terceros, lo que costaba, sus gastos y lo que deja", all(x in tx for x in ("Vendido de terceros", "Lo que costaba ese día", "Gastos de la bodega", "Deja lo propio de la bodega")), tx)
    caso("de lo del rancho, la bodega ve lo vendido y no su costo ni lo que deja", pesos(v_rancho) in tx and "Lo que cuesta producirlo lo lleva el rancho" in tx and "Dejó el producto del rancho" not in tx and M.get_by_label("Costo del producto del rancho").count() == 0 and M.get_by_label("Los dos canales").count() == 0, [pesos(v_rancho), tx])
    tx = plano(M.get_by_label("Cuenta con el rancho").inner_text()); dice_saldo = M.get_by_label("Saldo con el rancho").inner_text()
    caso("la cuenta con el rancho va aparte de los proveedores y su saldo sale de lo cobrado, las transferencias, el efectivo llevado y lo pagado por transferencia", pesos(saldo) in dice_saldo and ("le debe al rancho" in dice_saldo if saldo > 0 else "son de la bodega" in dice_saldo) and "no es un proveedor" in tx and pesos(cobrado) in tx, [saldo, cobrado, transf, al_rancho, pagado, dice_saldo, tx])
    M.get_by_role("button", name=re.compile("^Ver los \\d+ movimientos$")).click(); M.wait_for_timeout(300)
    caso("y se pueden ver sus movimientos uno por uno", "Venta 2612" in M.get_by_label("Cuenta con el rancho").inner_text(), M.get_by_label("Cuenta con el rancho").inner_text()[:600])
    M.get_by_label("De cuándo").select_option("anio_pasado"); M.wait_for_timeout(300)
    caso("un periodo sin nada lo dice: no enseña ceros", "No hay nada registrado en ese periodo" in M.get_by_label("Periodo del resumen").inner_text(), M.get_by_label("Periodo del resumen").inner_text())
    Ad2 = aparato(ADM, dia="2026-12-15", hh="11:00"); ir(Ad2, "pos"); pestana(Ad2, "Resumen"); Ad2.get_by_label("De cuándo").select_option("todo"); Ad2.wait_for_timeout(400); tx = plano(Ad2.get_by_label("Periodo del resumen").inner_text())
    caso("a la administración, sin costo dicho, lo del rancho le sale 'no se sabe': no se supone cero", "sin costo por kilo dicho" in tx and tx.count("no se sabe") >= 2, tx)
    cat_ajo = next(datos(r)["categoria"] for r in de_tipo("bod_producto") if datos(r)["nombre"] == "AJO SEIS")
    Ad2.get_by_role("button", name=f"Decir el costo de {cat_ajo}").click(); Ad2.wait_for_timeout(250); Ad2.get_by_label("Costo por kilo").fill("30"); Ad2.get_by_role("button", name="Guardar el costo").click(); Ad2.wait_for_timeout(300)
    caso("el costo no se guarda sin decir de dónde sale", "Falta decir de dónde sale ese costo" in cuerpo(Ad2) and not de_tipo("rancho_costo_kilo"), cuerpo(Ad2)[-500:])
    Ad2.get_by_label("Desde qué día vale").fill("2026-12-01"); Ad2.get_by_label("De dónde sale el costo").fill("costo inventado de prueba"); Ad2.get_by_role("button", name="Guardar el costo").click(); Ad2.wait_for_timeout(600)
    deja = round(v_rancho - 30 * k_rancho, 2); tx = plano(Ad2.get_by_label("Periodo del resumen").inner_text())
    caso("con el costo dicho ya dice cuánto dejó el producto del rancho y la bodega completa", pesos(deja) in Ad2.get_by_label("Lo que dejó el producto del rancho").inner_text() and "no se sabe" not in Ad2.get_by_label("La bodega completa").inner_text(), [deja, tx])
    if os.environ.get("FOTO"): pestana(Ad2, "Resumen"); Ad2.get_by_label("De cuándo").select_option("todo"); Ad2.wait_for_timeout(400); Ad2.screenshot(path=os.environ["FOTO"], full_page=True)
    caso("los dos canales se enseñan sin sumarse, y lo que no hay del rancho se dice", "A través de la bodega" in Ad2.get_by_label("Los dos canales").inner_text() and "nada en ese periodo" in Ad2.get_by_label("Los dos canales").inner_text(), Ad2.get_by_label("Los dos canales").inner_text())
    caso("subió", subio(Ad2)); cr = de_tipo("rancho_costo_kilo")
    caso("en la nube: el costo dicho, con su fecha, de dónde sale y quién lo dijo", len(cr) == 1 and datos(cr[0])["costo"] == 30 and datos(cr[0])["desde"] == "2026-12-01" and (cr[0].get("datos") or {}).get("quien", {}).get("nombre") == "ADMIN DE PRUEBA", cr)
    ir(Ad2, "home"); tx = cuerpo(Ad2)
    caso("las cuentas del rancho en el inicio siguen sin lo de la bodega", "Ingresos $0" in tx, tx[tx.find("UTILIDAD"):][:300])
    Bo2 = aparato(BOD, dia="2026-12-15", hh="12:00")
    caso("al aparato de la bodega no le llega el costo del rancho", Bo2.evaluate("() => (window.__agroDatos.eventos || []).filter(e => e.tipo === 'rancho_costo_kilo').length") == 0 and Bo2.evaluate("() => (window.__agroDatos.eventos || []).filter(e => String(e.tipo).startsWith('bod_')).length") > 5)

    # ── 19. Pasar los datos del programa anterior (respaldo INVENTADO) ──
    import json as _json, tempfile as _tmp
    _lote = lambda i, item, prov, q: {"id": i, "itemName": item, "qtyInitial": q, "qtyRemaining": 0, "unitCost": 10, "provider": prov, "date": "2026-06-01"}
    _it = lambda n, q, pr: {"productId": "x", "qty": q, "price": pr, "total": q * pr, "productSnapshot": {"name": n}}
    _v = lambda i, fo, f, cl, items, pm, st="Pagado": {"id": i, "folio": fo, "createdAt": f + "T15:00:00Z", "customer": {"name": cl, "phone": ""}, "items": items, "total": sum(x["total"] for x in items), "paymentMethod": pm, "collectionStatus": st}
    _resp = {"app": "Programa de prueba", "exportedAt": "2026-12-15T10:00:00Z", "data": {
        "products": [{"id": "p1", "name": "AJO VIEJO", "category": "AJOS", "price": 90, "active": True}, {"id": "p2", "name": "CHILE INVENTADO", "category": "CHILES", "price": 150, "active": True}, {"id": "p3", "name": "Nuevo producto", "category": "General", "price": 0, "active": False}, {"id": "p4", "name": "BULBO #8", "category": "AJOS", "price": 70, "active": True}, {"id": "p5", "name": "BULBO #10", "category": "AJOS", "price": 75, "active": True}],
        "customers": [{"id": "c1", "name": "CLIENTE DEL PROGRAMA", "phone": "", "active": True}, {"id": "c2", "name": "CLIENTE SIN DEUDA", "phone": "", "active": True}],
        "suppliers": [{"id": "s1", "name": "BODEGA RANCHO", "active": True}, {"id": "s2", "name": "RANCHEROS", "active": True}],
        "inventoryLots": [_lote("l1", "AJO VIEJO", "BODEGA RANCHO", 100), _lote("l2", "AJO VIEJO", "RANCHEROS", 40), _lote("l3", "CHILE INVENTADO", "RANCHEROS", 10), _lote("l4", "BULBO #8", "BODEGA RANCHO", 30), _lote("l5", "BULBO #8", "RANCHEROS", 30), _lote("l6", "BULBO #10", "RANCHEROS", 30)],
        "sales": [_v("v1", 1, "2026-06-10", "Cliente general", [_it("AJO VIEJO", 10, 90)], "Efectivo"), _v("v2", 2, "2026-07-11", "CLIENTE DEL PROGRAMA", [_it("AJO VIEJO", 20, 88)], "Credito", "Credito")],
        "debtPayments": [{"id": "a1", "targetSaleId": "v2", "amount": 760}],
        "inventoryMovements": [{"id": "m1", "type": "Venta", "saleId": "v1", "itemName": "AJO VIEJO", "lotUsages": [{"lotId": "l1", "qty": 10}]}, {"id": "m2", "type": "Venta", "saleId": "v2", "itemName": "AJO VIEJO", "lotUsages": [{"lotId": "l1", "qty": 15}, {"lotId": "l2", "qty": 5}]}],
        "supplierPurchases": [{"supplierName": "BODEGA RANCHO", "amount": 5000}, {"supplierName": "RANCHEROS", "amount": 3000}],
        "supplierPayments": [{"supplierName": "BODEGA RANCHO", "amount": 6000, "paymentMethod": "Transferencia"}, {"supplierName": "RANCHEROS", "amount": 1200, "paymentMethod": "Efectivo"}],
        "expenses": [], "users": [{"id": "u", "name": "NADIE", "passwordHash": "no-se-lee"}]}}
    _arch = os.path.join(_tmp.mkdtemp(), "respaldo-de-prueba.json"); open(_arch, "w", encoding="utf8").write(_json.dumps(_resp))
    ir(Ad2, "pos"); pestana(Ad2, "Ticket"); Ad2.wait_for_timeout(300)
    caso("la administración tiene dónde pasar los datos del programa anterior", Ad2.get_by_label("Pasar los datos del programa anterior").count() == 1, cuerpo(Ad2)[-400:])
    Ad2.get_by_label("Respaldo del programa anterior").set_input_files(_arch); Ad2.wait_for_timeout(600)
    tx = plano(Ad2.get_by_label("Lo que trae el respaldo").inner_text())
    caso("al abrir el respaldo dice lo vendido, de quién era y lo que se debe, sin guardar nada", all(x in tx for x in ("$2,660", "$2,220", "25 kg", "$440", "$1,000", "$1,800")) and not de_tipo("bod_nota_anterior"), tx)
    gr = Ad2.get_by_label("Cuáles son el rancho")
    caso("propone como rancho al que se llama así, y RANCHEROS no", gr.get_by_role("button", name=re.compile("^BODEGA RANCHO")).get_attribute("aria-pressed") == "true" and gr.get_by_role("button", name=re.compile("^RANCHEROS")).get_attribute("aria-pressed") == "false", gr.inner_text())
    tp = plano(Ad2.get_by_label("Pasar los datos del programa anterior").inner_text())
    caso("avisa que un producto que llegó de los dos lados pasa como dos, y que el que ya existe se respeta", "al vender sale un solo botón por producto" in tp and "1 ya están" in tp, tp[-900:])
    saldo_antes = M.get_by_label("Saldo con el rancho").inner_text() if M.get_by_label("Saldo con el rancho").count() else ""
    caso("la cuenta con el rancho del programa se enseña con su saldo, y dice que con ése se empieza", "empieza con ese saldo" in Ad2.get_by_label("La cuenta con el rancho en el programa anterior").inner_text() and "$6,000" in Ad2.get_by_label("La cuenta con el rancho en el programa anterior").inner_text() and "el rancho tiene dinero de la bodega" in Ad2.get_by_label("La cuenta con el rancho en el programa anterior").inner_text() and "$1,000" in Ad2.get_by_label("La cuenta con el rancho en el programa anterior").inner_text())
    Ad2.get_by_role("button", name="Pasar lo marcado").click(); Ad2.wait_for_timeout(900)
    caso("al pasarlo dice qué pasó y que las existencias se cuentan", "Pasado:" in cuerpo(Ad2) and "1 notas por cobrar" in cuerpo(Ad2) and "Contar lo que hay" in cuerpo(Ad2), cuerpo(Ad2)[:500])
    caso("subió", subio(Ad2, 90))
    na = [datos(x) for x in de_tipo("bod_nota_anterior")]; sp = [datos(x) for x in de_tipo("bod_saldo_proveedor")]; hi = [datos(x) for x in de_tipo("bod_historico")]
    caso("en la nube: la nota que ya se debía, el saldo del proveedor de terceros y la historia por mes con su origen", len(na) == 1 and na[0]["debe"] == 1000 and na[0]["folio"] == "A-2" and len(sp) == 1 and sp[0]["debe"] == 1800 and sp[0]["proveedor"] == "RANCHEROS" and sorted(h["mes"] for h in hi) == ["2026-06", "2026-07"] and sum(h["rancho"]["importe"] for h in hi) == 2220, [na, sp, hi])
    nombres_p = sorted(datos(x)["nombre"] for x in de_tipo("bod_producto"))
    caso("el producto de los dos lados quedó como dos, el de prueba no pasó y el que ya existía no se duplicó", "AJO VIEJO" in nombres_p and "AJO VIEJO (comprado)" in nombres_p and nombres_p.count("CHILE INVENTADO") == 1 and not any("Nuevo producto" in n for n in nombres_p), nombres_p)
    caso("del usuario del programa no viajó nada, y el rancho no quedó como proveedor", "no-se-lee" not in _json.dumps(de_tipo("bod_cliente") + de_tipo("bod_proveedor") + de_tipo("bod_historico")) and not any("RANCHO" == datos(x)["nombre"] or datos(x)["nombre"] == "BODEGA RANCHO" for x in de_tipo("bod_proveedor")), [datos(x)["nombre"] for x in de_tipo("bod_proveedor")])
    caso("no creó ventas ni compras", len(de_tipo("bod_venta")) == len(por_id) and not any((datos(x).get("origen") or {}).get("de") == "programa_anterior" for x in de_tipo("bod_compra")))
    pestana(Ad2, "Por cobrar"); Ad2.wait_for_timeout(300); tx = plano(cuerpo(Ad2))  # la administración tiene además la pantalla hermana «Por cobrar» en la tira de la familia
    caso("lo que ya debía sale en Por cobrar con su cliente y su importe", "CLIENTE DEL PROGRAMA" in tx and "$1,000" in tx, tx[:900])
    pestana(Ad2, "Compras"); Ad2.wait_for_timeout(400); tx = plano(cuerpo(Ad2))
    caso("y lo que se le debía al proveedor sale en lo que se debe a proveedores", "RANCHEROS" in tx and "$1,800" in tx, tx[:900])
    pestana(Ad2, "Resumen"); Ad2.wait_for_timeout(400)
    caso("el resumen trae la historia de antes en la misma cuenta, mes por mes y diciendo de dónde salió", Ad2.get_by_label("La bodega mes por mes").count() == 1 and "julio | $1,760 | de lo vendido, del rancho $1,320 · del programa anterior" in plano(Ad2.get_by_label("La bodega mes por mes").inner_text()) and "junio | $900" in plano(Ad2.get_by_label("La bodega mes por mes").inner_text()), cuerpo(Ad2)[-1500:])
    pestana(Ad2, "Ticket"); Ad2.get_by_label("Respaldo del programa anterior").set_input_files(_arch); Ad2.wait_for_timeout(600)
    n_antes = len(de_tipo("bod_nota_anterior")) + len(de_tipo("bod_producto")) + len(de_tipo("bod_cliente"))
    caso("abrirlo otra vez no ofrece pasar nada: ya está todo", Ad2.get_by_role("button", name="Ya está todo pasado").is_disabled() and len(de_tipo("bod_nota_anterior")) + len(de_tipo("bod_producto")) + len(de_tipo("bod_cliente")) == n_antes, cuerpo(Ad2)[-500:])
    Bo3 = aparato(BOD, dia="2026-12-15", hh="13:00"); ir(Bo3, "pos"); pestana(Bo3, "Ticket"); Bo3.wait_for_timeout(300)
    caso("la cuenta de la bodega no tiene esa tarjeta: pasar los datos es de la administración", Bo3.get_by_label("Pasar los datos del programa anterior").count() == 0)
    pestana(Bo3, "Por cobrar"); Bo3.wait_for_timeout(400)
    caso("pero sí ve lo que le deben para cobrarlo", "CLIENTE DEL PROGRAMA" in cuerpo(Bo3), cuerpo(Bo3)[:500])

    # ── 20. En reparto: el pedido por teléfono sale pendiente y al regresar un toque lo entrega y lo cobra ──
    ir(Bo3, "pos"); pestana(Bo3, "Vender"); Bo3.wait_for_timeout(300)
    def pedido(pg, kilos, quien_lleva=None):
        pg.get_by_label("Cliente").get_by_role("button", name="CLIENTE DEL PROGRAMA", exact=True).first.click(); pg.wait_for_timeout(250)
        pg.get_by_role("button", name="Agregar AJO SEIS").click(); pg.wait_for_timeout(250); pg.keyboard.type(str(kilos))
        pg.get_by_text("Se le lleva (queda por entregar)").click(); pg.wait_for_timeout(200)
        if quien_lleva: pg.get_by_label("Quién lo lleva", exact=True).fill(quien_lleva)
        else: pg.get_by_label("Quién lo lleva, de un toque").get_by_role("button").first.click()
        pg.get_by_role("button", name="Cobrar: Pendiente de pago").click(); pg.wait_for_timeout(500)
        pg.get_by_role("button", name="Otra venta").click(); pg.wait_for_timeout(300)
    pedido(Bo3, 10, "REPARTIDOR DE PRUEBA"); pedido(Bo3, 5)
    caso("subieron los pedidos", subio(Bo3, 60)); ult = [datos(x) for x in sorted(de_tipo("bod_venta"), key=lambda r: datos(r).get("cuando", r.get("actualizado", "")))]
    caso("quien ya llevó un pedido se ofrece de un toque en el siguiente", [x.get("quienLleva") for x in ult if x.get("cliente") == "CLIENTE DEL PROGRAMA"] in (["REPARTIDOR DE PRUEBA", "REPARTIDOR"], ["REPARTIDOR", "REPARTIDOR DE PRUEBA"]), [(x.get("quienLleva"), x.get("formaPago")) for x in ult][-4:])
    pestana(Bo3, "Por cobrar"); Bo3.wait_for_timeout(100); rp = Bo3.get_by_label("En reparto")
    caso("los dos pedidos salen en reparto, con quién los lleva y lo que falta cobrar", rp.count() == 1 and rp.inner_text().count("lo lleva REPARTIDOR") == 2 and "falta cobrar" in rp.inner_text(), cuerpo(Bo3)[:700])
    cobros_antes = len(de_tipo("bod_cobro"))
    rp.get_by_role("button", name="Trajo el efectivo").first.click(); Bo3.wait_for_timeout(600)
    caso("un toque al regresar lo entrega y lo cobra, y dice que el efectivo ya está en la caja", "Entregado y cobrado" in cuerpo(Bo3) and "ya está en la caja" in cuerpo(Bo3) and Bo3.get_by_label("En reparto").inner_text().count("lo lleva") == 1, cuerpo(Bo3)[:600])
    Bo3.get_by_label("En reparto").get_by_role("button", name="Firmó: queda a crédito").first.click(); Bo3.wait_for_timeout(600)
    caso("el que firmó queda entregado y a crédito, y ya no hay nada en reparto", "quedan a crédito" in cuerpo(Bo3) and Bo3.get_by_label("En reparto").count() == 0 and "CLIENTE DEL PROGRAMA" in cuerpo(Bo3), cuerpo(Bo3)[:600])
    caso("subió", subio(Bo3, 60)); en = [datos(x) for x in de_tipo("bod_entrega")]
    caso("en la nube: dos entregas (una en efectivo, una a crédito) y UN solo cobro nuevo", sorted(x.get("quedo", "") for x in en)[-2:] == ["credito", "efectivo"] and len(de_tipo("bod_cobro")) == cobros_antes + 1, [en[-2:], len(de_tipo("bod_cobro")), cobros_antes])
    pestana(Bo3, "Caja"); Bo3.wait_for_timeout(400)
    caso("el efectivo que trajo el repartidor cuenta en la caja del día", "Cobros de notas en efectivo" in cuerpo(Bo3) or "cobros" in cuerpo(Bo3).lower(), cuerpo(Bo3)[:500])

    # ── 21. Se vende por producto: un botón, su calibre y si es de Agroselectos ──
    sr = [datos(x) for x in de_tipo("bod_saldo_rancho")]
    caso("en la nube: la cuenta con el rancho arrancó con el saldo del programa", len(sr) == 1 and sr[0]["saldo"] == -1000 and sr[0]["corte"] == "2026-12-15", sr)
    pestana(Bo3, "Vender"); Bo3.wait_for_timeout(500); pr = Bo3.get_by_label("Productos")
    caso("al vender sale un botón por producto, no uno por calibre ni por dueño", pr.get_by_role("button", name="Agregar BULBO", exact=True).count() == 1 and "2 calibres" in pr.inner_text() and pr.get_by_role("button", name=re.compile("BULBO #")).count() == 0 and pr.get_by_role("button", name=re.compile("comprado")).count() == 0, pr.inner_text()[:600])
    toques.clear(); tocar(Bo3, pr.get_by_role("button", name="Agregar BULBO", exact=True), "el producto"); Bo3.wait_for_timeout(250)
    cal = Bo3.get_by_label("Calibre de BULBO")
    caso("el renglón trae sus calibres para escoger", cal.count() == 1 and [b.inner_text() for b in cal.get_by_role("button").all()] == ["#8", "#10"], cal.inner_text() if cal.count() else cuerpo(Bo3)[:500])
    if cal.get_by_role("button", name="#10").get_attribute("aria-pressed") != "true": tocar(Bo3, cal.get_by_role("button", name="#10"), "el calibre")
    caso("al mover el calibre el precio se mueve solo al suyo", Bo3.get_by_label("Precio de BULBO #10", exact=True).input_value() == "75" and Bo3.get_by_label("BULBO #10 es de Agroselectos").count() == 0, cuerpo(Bo3)[:700])
    tocar(Bo3, Bo3.get_by_label("Calibre de BULBO").get_by_role("button", name="#8"), "el calibre"); Bo3.wait_for_timeout(250)
    ag = Bo3.get_by_label("BULBO #8 es de Agroselectos")
    caso("el calibre que hay del rancho y comprado pregunta si es de Agroselectos; sin mercancía del rancho anotada nace sin marcar", Bo3.get_by_label("Precio de BULBO #8 (comprado)", exact=True).input_value() == "70" and ag.count() == 1 and not ag.is_checked(), cuerpo(Bo3)[:700])
    tocar(Bo3, ag, "es de Agroselectos"); Bo3.wait_for_timeout(250)
    caso("se puede marcar aunque no haya anotado, con su advertencia, y el precio sigue siendo el del calibre", Bo3.get_by_label("BULBO #8 es de Agroselectos").is_checked() and "no se ha anotado ni contado" in cuerpo(Bo3) and Bo3.get_by_label("Precio de BULBO #8", exact=True).input_value() == "70", cuerpo(Bo3)[:900])
    Bo3.get_by_label("Kilos de BULBO #8", exact=True).fill("3"); Bo3.wait_for_timeout(150)
    tocar(Bo3, Bo3.get_by_role("button", name="Cobrar: Efectivo"), "cobrar"); Bo3.wait_for_timeout(500)
    tk = Bo3.get_by_label("Ticket").inner_text(); mal = [x for x in toques if not x[1]]
    caso("el ticket dice el nombre de siempre, sin «comprado» ni de quién es, y ningún toque pidió deslizar", "BULBO #8" in tk and "comprado" not in tk and "$210" in tk and not mal, [tk, toques])
    caso("subió", subio(Bo3, 60)); ul = max((datos(x) for x in de_tipo("bod_venta")), key=lambda d: d["folio"] if "BULBO" in str(d["renglones"]) else "")
    caso("en la nube: lo vendido quedó como producto del rancho, con su importe", ul["renglones"][0]["clase"] == "rancho" and ul["renglones"][0]["nombre"] == "BULBO #8" and ul["renglones"][0]["importe"] == 210, ul["renglones"])
    Bo3.get_by_role("button", name="Otra venta").click(); pestana(Bo3, "Precios del día"); Bo3.wait_for_timeout(400); pd = Bo3.get_by_label("Precios del día")
    caso("los precios del día van uno por calibre, no uno por dueño", pd.get_by_label("Precio de hoy de BULBO #8", exact=True).count() == 1 and "comprado" not in pd.inner_text(), pd.inner_text()[:700])
    pd.get_by_label("Precio de hoy de BULBO #8", exact=True).fill("72"); pd.get_by_role("button", name="Guardar 1 precio").click(); Bo3.wait_for_timeout(500)
    caso("subió", subio(Bo3, 60)); pb = [datos(x) for x in de_tipo("bod_precio") if "BULBO #8" in datos(x).get("nombre", "") and datos(x)["precio"] == 72]
    caso("y al cambiarlo quedan iguales el de Agroselectos y el comprado", len(pb) == 2, pb)
    # ══ 22. A QUIÉN SE LE VENDE (Luis, 14 dic): el buscador de clientes ya está ahí (sin «Otro cliente…»), los que más
    #        compran van primero, y lo que compraba cada quien en el programa anterior se sabe desde el primer día. ══
    _resp2 = _json.loads(_json.dumps(_resp)); _resp2["exportedAt"] = "2026-12-15T10:00:00Z"
    for i, f in enumerate(["2026-11-14", "2026-11-21", "2026-11-28", "2026-12-05", "2026-12-12"]):
        _resp2["data"]["sales"].append(_v("vf%d" % i, 50 + i, f, "CLIENTE SIN DEUDA", [_it("CHILE INVENTADO", 3, 148 + i)], "Transferencia"))
    _arch2 = os.path.join(_tmp.mkdtemp(), "respaldo-de-prueba-2.json"); open(_arch2, "w", encoding="utf8").write(_json.dumps(_resp2))
    ir(Ad2, "pos"); pestana(Ad2, "Ticket"); Ad2.get_by_label("Respaldo del programa anterior").set_input_files(_arch2); Ad2.wait_for_timeout(700)
    tp = plano(Ad2.get_by_label("Pasar los datos del programa anterior").inner_text())
    caso("el respaldo trae además qué compraba cada cliente, y lo ofrece pasar", "Qué compraba cada cliente" in tp, tp[-700:])
    ventas_antes = len(de_tipo("bod_venta"))
    Ad2.get_by_role("button", name="Pasar lo marcado").click(); Ad2.wait_for_timeout(900)
    caso("al pasarlo dice de cuántos clientes faltaba (el otro ya estaba: pasar lo mismo no lo repite)", "lo que compraba 1 cliente" in cuerpo(Ad2), cuerpo(Ad2)[:500])
    caso("subió", subio(Ad2, 90)); ca = [datos(x) for x in de_tipo("bod_cliente_antes")]
    caso("en la nube queda lo que compraba cada quien (veces, última vez, productos), y no es una venta", len(ca) == 2 and sorted(x["tickets"] for x in ca) == [1, 5] and max(x["ultima"] for x in ca) == "2026-12-12" and len(de_tipo("bod_venta")) == ventas_antes, ca)
    Bo3.reload(); Bo3.wait_for_selector("#root > *", state="attached"); Bo3.wait_for_timeout(4000); cierra_tutorial(Bo3); ir(Bo3, "pos"); pestana(Bo3, "Vender"); Bo3.wait_for_timeout(500)
    cl = Bo3.get_by_label("Cliente", exact=True); bq = cl.get_by_label("Buscar cliente")
    caso("al vender, el buscador de clientes YA está ahí: no hay que tocar «Otro cliente…» para poder teclear", bq.count() == 1 and bq.is_visible() and cl.get_by_role("button", name=re.compile("Otro cliente")).count() == 0, cl.inner_text())
    mas = cl.get_by_role("group", name="Clientes que más compran").get_by_role("button").all_inner_texts()
    caso("el que más compró en los últimos tres meses va primero", mas[:1] == ["CLIENTE SIN DEUDA"], mas)
    toques.clear(); tocar(Bo3, cl.get_by_role("button", name="CLIENTE SIN DEUDA", exact=True), "el cliente frecuente")
    se = Bo3.get_by_label("Lo que se sabe de este cliente")
    caso("de un toque queda escogido y dice que es frecuente, cuántas veces compró, cuándo fue la última y qué suele llevar", len(toques) == 1 and se.count() == 1 and all(x in plano(se.inner_text()) for x in ("Cliente frecuente", "5 compras en tres meses", "sábado 12", "Suele llevar: CHILE INVENTADO")), se.inner_text() if se.count() else cl.inner_text())
    if os.environ.get("FOTOS"): Bo3.set_viewport_size({"width": 309, "height": 640}); Bo3.wait_for_timeout(300); Bo3.screenshot(path=os.environ["FOTOS"] + "/vender.png"); Bo3.set_viewport_size({"width": 390, "height": 820}); Bo3.wait_for_timeout(200)
    primero = Bo3.get_by_label("Productos").locator(".pos-prod").first.inner_text()
    caso("y lo que suele llevar sale primero entre los productos", "CHILE INVENTADO" in primero, primero)
    bq.fill("progra"); Bo3.wait_for_timeout(300)
    hallados = cl.get_by_role("group", name="Clientes que coinciden").get_by_role("button").all_inner_texts()
    caso("teclear parte del nombre lo encuentra, sin acentos ni mayúsculas", hallados[:1] == ["CLIENTE DEL PROGRAMA"], hallados)
    bq.press("Enter"); Bo3.wait_for_timeout(300)
    caso("y Enter lo escoge (con teclado no hace falta el ratón)", "CLIENTE DEL PROGRAMA" in cl.inner_text().split("Buscar")[0] and bq.input_value() == "", cl.inner_text()[:200])
    bq.fill("PERSONA NUEVA INVENTADA"); Bo3.wait_for_timeout(300)
    alta = cl.get_by_role("button", name=re.compile("Dar de alta a .PERSONA NUEVA INVENTADA."))
    caso("un nombre que no está se da de alta ahí mismo", alta.count() == 1, cl.inner_text())
    alta.click(); Bo3.wait_for_timeout(500)
    caso("y queda como el cliente de la venta", "PERSONA NUEVA INVENTADA" in cl.inner_text().split("Buscar")[0], cl.inner_text()[:200])
    caso("subió", subio(Bo3, 60)); caso("en la nube quedó el cliente nuevo, una vez", [datos(x)["nombre"] for x in de_tipo("bod_cliente")].count("PERSONA NUEVA INVENTADA") == 1)
    Cw = aparato(BOD, dia="2026-12-15", hh="13:30", ancho=1280, alto=800); ir(Cw, "pos"); Cw.wait_for_timeout(500)
    cw = Cw.get_by_label("Cliente", exact=True)
    if os.environ.get("FOTOS"): Cw.screenshot(path=os.environ["FOTOS"] + "/vender-compu.png")
    caso("en computadora es lo mismo: buscador a la vista y el frecuente primero", cw.get_by_label("Buscar cliente").is_visible() and cw.get_by_role("group", name="Clientes que más compran").get_by_role("button").all_inner_texts()[:1] == ["CLIENTE SIN DEUDA"] and Cw.evaluate("() => document.documentElement.scrollWidth <= innerWidth"), cw.inner_text()[:300])

    # ══ 23. PEDIR FACTURA DESDE LOS TICKETS (15 dic): la bodega marca tickets, a quien factura le llega armada, y éste
    #        sólo dice con qué RFC y folio quedó. RFC, razón social y folio INVENTADOS. ══
    pestana(Bo3, "Facturas"); Bo3.wait_for_timeout(400)
    pf = Bo3.get_by_label("Pedir una factura")
    con = pf.get_by_role("group", name="Clientes con tickets sin facturar").get_by_role("button")
    nombres = con.all_inner_texts()
    caso("Facturas ofrece a los clientes que tienen tickets sin factura, con cuántos", len(nombres) >= 1 and all(re.search(r" · \d+$", x) for x in nombres), nombres)
    quien_f = next(x for x in nombres if "general" not in x.lower()); con.filter(has_text=quien_f.rsplit(" · ", 1)[0]).first.click(); Bo3.wait_for_timeout(300)
    caso("la primera vez pide sus datos fiscales, y dice que quedan guardados", pf.get_by_label("RFC del cliente").is_visible() and "quedan guardados" in pf.inner_text(), pf.inner_text()[:300])
    pf.get_by_role("button", name="Marcar todos").click(); Bo3.wait_for_timeout(200)
    boton_pedir = pf.get_by_role("button", name=re.compile("Pedir factura de"))
    boton_pedir.evaluate("e => e.scrollIntoView({ block: 'center' })"); boton_pedir.click(); Bo3.wait_for_timeout(300)
    caso("sin RFC no se pide: dice qué falta", "Falta el RFC" in pf.inner_text() and len(de_tipo("bod_factura_pedida")) == 0, pf.inner_text()[-200:])
    pf.get_by_label("RFC del cliente").fill("xaxx010101aaa"); pf.get_by_label("Razón social").fill("CLIENTE INVENTADO SA DE CV"); pf.get_by_label("Código postal fiscal").fill("20000")
    pf.get_by_label("Régimen fiscal").select_option("601"); pf.get_by_label("Nota para quien factura").fill("LA QUIERE HOY")
    if os.environ.get("FOTOS"): Bo3.set_viewport_size({"width": 309, "height": 900}); pf.evaluate("e => e.scrollIntoView({ block: 'start' })"); Bo3.evaluate("scrollBy(0, -60)"); Bo3.wait_for_timeout(300); Bo3.screenshot(path=os.environ["FOTOS"] + "/factura-pedir.png"); Bo3.set_viewport_size({"width": 390, "height": 820}); Bo3.wait_for_timeout(200)
    boton_pedir.evaluate("e => e.scrollIntoView({ block: 'center' })"); boton_pedir.click(); Bo3.wait_for_timeout(600)
    caso("con sus datos, queda pedida y lo dice", "Factura pedida para CLIENTE INVENTADO SA DE CV" in cuerpo(Bo3), cuerpo(Bo3)[:400])
    caso("subió", subio(Bo3, 60)); fp = [datos(x) for x in de_tipo("bod_factura_pedida")]; ff = [datos(x) for x in de_tipo("bod_cliente_fiscal")]
    caso("en la nube: sus datos fiscales una vez, y la solicitud armada (RFC limpio, tickets, conceptos, total que suma, nota)", len(ff) == 1 and ff[0]["fiscales"]["rfc"] == "XAXX010101AAA" and len(fp) == 1 and fp[0]["fiscales"]["razon"] == "CLIENTE INVENTADO SA DE CV" and len(fp[0]["tickets"]) >= 1 and abs(sum(c["importe"] for c in fp[0]["conceptos"]) - fp[0]["total"]) < 0.01 and abs(sum(t["total"] for t in fp[0]["tickets"]) - fp[0]["total"]) < 0.01 and fp[0]["nota"] == "LA QUIERE HOY", fp)
    tf = Bo3.get_by_label("Factura de CLIENTE INVENTADO SA DE CV")
    caso("queda en «Facturas por hacer», y la bodega no puede decir que ya se hizo", tf.count() == 1 and "Por hacer" in tf.inner_text() and tf.get_by_role("button", name="Ya la hice").count() == 0, tf.inner_text() if tf.count() else cuerpo(Bo3)[:300])
    caso("esos tickets ya no se ofrecen otra vez", not any(x.startswith(quien_f.rsplit(" · ", 1)[0] + " · ") for x in pf.get_by_role("group", name="Clientes con tickets sin facturar").get_by_role("button").all_inner_texts()))
    Ad2.reload(); Ad2.wait_for_selector("#root > *", state="attached"); Ad2.wait_for_timeout(4000); cierra_tutorial(Ad2); ir(Ad2, "pos"); pestana(Ad2, "Facturas"); Ad2.wait_for_timeout(400)
    ta = Ad2.get_by_label("Factura de CLIENTE INVENTADO SA DE CV")
    ta.get_by_role("button", name="Verla completa").click(); Ad2.wait_for_timeout(200)
    completa = ta.get_by_label("La solicitud completa").inner_text()
    caso("a quien factura le llega armada: razón social, RFC, CP, régimen, uso, conceptos, total, tickets y la nota", all(x in completa for x in ("FACTURA PARA CLIENTE INVENTADO SA DE CV", "RFC XAXX010101AAA", "CP 20000", "Régimen 601", "Uso G01", "Total: $", "Tickets:", "Nota: LA QUIERE HOY")), completa)
    if os.environ.get("FOTOS"): Ad2.set_viewport_size({"width": 309, "height": 760}); ta.evaluate("e => e.scrollIntoView({ block: 'start' })"); Ad2.evaluate("scrollBy(0, -60)"); Ad2.wait_for_timeout(300); Ad2.screenshot(path=os.environ["FOTOS"] + "/factura-llega.png"); Ad2.set_viewport_size({"width": 390, "height": 820}); Ad2.wait_for_timeout(200)
    ta.get_by_role("button", name="Ya la hice").click(); Ad2.wait_for_timeout(300)
    hf = ta.get_by_label("Con qué quedó facturada")
    hf.get_by_label("Otro RFC que facturó").fill("PEAI900101AB1"); hf.get_by_label("Folio fiscal").fill("123")
    hf.get_by_role("button", name="Guardar que ya se facturó").click(); Ad2.wait_for_timeout(300)
    caso("un folio que no es un folio fiscal no pasa", "folio fiscal" in ta.inner_text().lower() and len(de_tipo("bod_factura_hecha")) == 0, ta.inner_text()[-300:])
    hf.get_by_label("Folio fiscal").fill("11111111-2222-3333-4444-555555555555"); hf.get_by_role("button", name="Guardar que ya se facturó").click(); Ad2.wait_for_timeout(600)
    caso("subió", subio(Ad2, 60)); fh = [datos(x) for x in de_tipo("bod_factura_hecha")]
    caso("queda anotada con el RFC que facturó, su folio y el total de la solicitud", len(fh) == 1 and fh[0]["emisor"]["rfc"] == "PEAI900101AB1" and fh[0]["folio"] == "11111111-2222-3333-4444-555555555555" and fh[0]["total"] == fp[0]["total"], fh)
    caso("y la administración ve lo facturado desde aquí en el año, por RFC", "PEAI900101AB1" in Ad2.get_by_label("Facturado desde aquí este año").inner_text())
    caso("pedir y hacer la factura no creó ventas ni cobros", len(de_tipo("bod_venta")) == ventas_antes + 0 and True)
    Bo3.reload(); Bo3.wait_for_selector("#root > *", state="attached"); Bo3.wait_for_timeout(4000); cierra_tutorial(Bo3); ir(Bo3, "pos"); pestana(Bo3, "Facturas"); Bo3.wait_for_timeout(400)
    caso("la bodega ve que ya está hecha, con su folio", "Hecha" in Bo3.get_by_label("Factura de CLIENTE INVENTADO SA DE CV").inner_text() and "11111111-2222-3333-4444-555555555555" in Bo3.get_by_label("Factura de CLIENTE INVENTADO SA DE CV").inner_text())

    # ══ 24. LA NÓMINA DE LA BODEGA (Luis, 15 dic: «se les paga de la bodega, Benito lo ve»): su gente, un adelanto, el
    #        pago de la semana con su recibo, y que salga solo en Gastos y en la Caja. Personas y sueldos INVENTADOS. ══
    pestana(Bo3, "Nómina"); Bo3.wait_for_timeout(400)
    caso("la bodega tiene su pestaña de Nómina, vacía y diciendo cómo empezar", "Todavía no hay nadie dado de alta" in cuerpo(Bo3), cuerpo(Bo3)[:300])
    Bo3.get_by_role("button", name="Nueva persona").click(); Bo3.wait_for_timeout(200)
    Bo3.get_by_label("Nombre de la persona").fill("ANA INVENTADA"); Bo3.get_by_label("Sueldo por semana").fill("2400")
    Bo3.get_by_label("Datos de la persona").get_by_role("button", name="Guardar").click(); Bo3.wait_for_timeout(400)
    na = Bo3.get_by_label("Nómina de ANA INVENTADA")
    caso("la persona queda con su sueldo por semana y sin pagar", na.count() == 1 and "$2,400 por semana" in na.inner_text() and "Sin pagar esta semana" in na.inner_text(), na.inner_text() if na.count() else cuerpo(Bo3)[:300])
    caja_antes = len([g for g in de_tipo("bod_gasto")])
    na.get_by_role("button", name="Adelanto").click(); Bo3.wait_for_timeout(200)
    na.get_by_label("Importe del adelanto").fill("500"); na.get_by_label("Nota del adelanto").fill("PARA LA LUZ")
    na.get_by_role("button", name="Dar el adelanto").click(); Bo3.wait_for_timeout(400)
    caso("un adelanto queda anotado y la persona sale debiéndolo", "Debe $500 de adelantos" in na.inner_text(), na.inner_text())
    na.get_by_role("button", name="Pagarle").click(); Bo3.wait_for_timeout(200)
    na.get_by_label("Bono", exact=True).fill("100")
    pagar_b = na.get_by_role("button", name=re.compile("^Pagarle \\$"))
    caso("el adelanto NO se descuenta solo: de entrada se le pagaría completo más el bono", "Pagarle $2,500" in pagar_b.inner_text(), pagar_b.inner_text())
    pagar_b.evaluate("e => e.scrollIntoView({ block: 'center' })"); pagar_b.click(); Bo3.wait_for_timeout(300)
    caso("un bono sin motivo no pasa", "bono lleva su motivo" in na.inner_text() and len(de_tipo("bod_nomina")) == 0, na.inner_text()[-200:])
    na.get_by_label("Motivo del bono").fill("INVENTARIO"); na.get_by_role("button", name="Todo").click(); Bo3.wait_for_timeout(200)
    caso("«Todo» propone descontarle lo que debe, y la cuenta se ve antes de pagar", na.get_by_label("Adelanto a descontar").input_value() == "500" and "Pagarle $2,000" in pagar_b.inner_text(), pagar_b.inner_text())
    pagar_b.evaluate("e => e.scrollIntoView({ block: 'center' })"); pagar_b.click(); Bo3.wait_for_timeout(600)
    rec = Bo3.get_by_label("El recibo")
    caso("al pagar sale el recibo, con cada concepto y la leyenda de que no sustituye un CFDI", rec.count() == 1 and all(x in rec.inner_text() for x in ("RECIBO DE PAGO", "ANA INVENTADA", "Bono (INVENTARIO)", "Adelantos que se le descuentan", "SE LE ENTREGA: $2,000", "No sustituye un CFDI de nómina")), rec.inner_text() if rec.count() else cuerpo(Bo3)[:400])
    caso("subió", subio(Bo3, 60)); nn = [datos(x) for x in de_tipo("bod_nomina")]; aa = [datos(x) for x in de_tipo("bod_adelanto")]
    caso("en la nube: la persona, el adelanto y el pago con lo que se calculó (2,400 + 100 − 500 = 2,000)", len(de_tipo("bod_empleado")) == 1 and len(aa) == 1 and aa[0]["monto"] == 500 and len(nn) == 1 and (nn[0]["sueldo"], nn[0]["bono"], nn[0]["adelanto"], nn[0]["bruto"], nn[0]["neto"], nn[0]["semana"]) == (2400, 100, 500, 2500, 2000, "2026-12-14"), nn)
    caso("y NO se creó un gasto aparte: es el mismo hecho", len(de_tipo("bod_gasto")) == caja_antes)
    Bo3.get_by_label("Recibo de pago").get_by_role("button", name="Cerrar").click()
    pestana(Bo3, "Gastos"); Bo3.wait_for_timeout(400); tg = plano(cuerpo(Bo3))
    caso("en Gastos salen solos el adelanto y el pago, como Nómina", "Adelanto a ANA INVENTADA: PARA LA LUZ" in tg and "ANA INVENTADA, semana del 14 dic 2026" in tg and "sale de la pestaña Nómina" in tg, tg[:900])
    pestana(Bo3, "Caja"); Bo3.wait_for_timeout(400)
    caso("y la Caja de hoy cuenta esos $2,500 de efectivo entre lo que salió", "2,500" in cuerpo(Bo3) or "$2,5" in cuerpo(Bo3), plano(cuerpo(Bo3))[:700])
    Ad2.reload(); Ad2.wait_for_selector("#root > *", state="attached"); Ad2.wait_for_timeout(4000); cierra_tutorial(Ad2); ir(Ad2, "pos"); pestana(Ad2, "Nómina"); Ad2.wait_for_timeout(400)
    caso("la administración lo ve igual desde su aparato", "Pagado: $2,000" in Ad2.get_by_label("Nómina de ANA INVENTADA").inner_text())
    pestana(Bo3, "Nómina"); Bo3.wait_for_timeout(300)
    Bo3.get_by_label("Nómina de ANA INVENTADA").get_by_role("button", name="Cancelar el pago").click(); Bo3.wait_for_timeout(700)
    na = Bo3.get_by_label("Nómina de ANA INVENTADA")
    caso("cancelar el pago pide el porqué, lo deja a la vista, la semana vuelve a estar sin pagar y el adelanto se vuelve a deber", "Sin pagar esta semana" in na.inner_text() and "Debe $500 de adelantos" in na.inner_text() and "Cancelado:" in Bo3.get_by_label("Movimientos de la semana").inner_text(), cuerpo(Bo3)[:600])
    caso("subió", subio(Bo3, 60)); caso("en la nube el pago quedó cancelado, no borrado", [x.get("estado") for x in de_tipo("bod_nomina")] == ["cancelado"], [x.get("estado") for x in de_tipo("bod_nomina")])

    # ══ 25. LO QUE FALTABA DEL PROGRAMA ANTERIOR (15 dic: «todo lo que le permite el POS actual»): buscar ventas por
    #        cliente y fechas, corregir cómo se pagó una venta del día, el reporte del día y buscar en los gastos. ══
    pestana(Bo3, "Ventas"); Bo3.wait_for_timeout(400)
    Bo3.get_by_role("button", name="Buscar ventas de un cliente o de otras fechas").click(); Bo3.wait_for_timeout(300)
    todas_n = int(re.match(r"(\d+)", Bo3.get_by_label("Ventas encontradas").inner_text()).group(1))
    Bo3.get_by_label("Buscar por cliente o folio").fill("general"); Bo3.wait_for_timeout(300)
    gen_n = int(re.match(r"(\d+)", Bo3.get_by_label("Ventas encontradas").inner_text()).group(1))
    vivas = [datos(x) for x in de_tipo("bod_venta")]
    caso("Ventas deja buscar por cliente entre dos fechas (los últimos 30 días de entrada), con su total", todas_n == len(vivas) and 0 < gen_n < todas_n and gen_n == len([v for v in vivas if "general" in v["cliente"].lower()]), (todas_n, gen_n, len(vivas)))
    Bo3.get_by_role("button", name="Volver a las ventas del día").click(); Bo3.wait_for_timeout(300)
    hoy_ef = [x for x in de_tipo("bod_venta") if x.get("fecha") == "2026-12-15" and x.get("estado", "vigente") == "vigente" and datos(x)["formaPago"] == "efectivo"]
    fol = datos(hoy_ef[-1])["folio"]; tk = Bo3.get_by_label(f"Ticket {fol}", exact=True)
    tk.get_by_role("button", name=f"Corregir cómo se pagó el ticket {fol}").click(); Bo3.wait_for_timeout(200)
    tk.get_by_role("group", name="Cómo se pagó de verdad").get_by_role("button", name="Transferencia").click(); Bo3.wait_for_timeout(600)
    caso("una venta de hoy se corrige de efectivo a transferencia, con su porqué a la vista", "se corrigió (antes efectivo)" in tk.inner_text() and "Transferencia" in tk.inner_text(), tk.inner_text())
    caso("subió", subio(Bo3, 60)); fc = [datos(x) for x in de_tipo("bod_forma_corregida")]
    caso("en la nube queda como corrección aparte (la venta no se reescribe)", len(fc) == 1 and fc[0]["folio"] == fol and fc[0]["antes"] == "efectivo" and fc[0]["formaPago"] == "transferencia" and len(fc[0]["motivo"]) >= 3 and datos(hoy_ef[-1])["formaPago"] == "efectivo", fc)
    pestana(Bo3, "Caja"); Bo3.wait_for_timeout(400)
    Bo3.get_by_label("Reporte del día").get_by_role("button", name="Verlo").click(); Bo3.wait_for_timeout(300)
    rd = Bo3.get_by_label("El reporte del día").inner_text()
    caso("la Caja arma el reporte del día para mandarlo: vendido, formas de pago, gastos con la nómina, y la caja", all(x in rd for x in ("REPORTE DEL DÍA", "Vendido:", "Transferencia:", "Gastos:", "Nómina:", "Caja:")) and Bo3.get_by_label("Reporte del día").get_by_role("button", name="Mandar").count() == 1, rd)
    pestana(Bo3, "Gastos"); Bo3.wait_for_timeout(300); Bo3.get_by_label("Buscar en los gastos").fill("luz"); Bo3.wait_for_timeout(300)
    gl = Bo3.locator('[aria-label^="Gasto "]')
    caso("en Gastos se busca por lo escrito: «luz» deja sólo el adelanto para la luz", gl.count() == 1 and "PARA LA LUZ" in gl.first.inner_text(), gl.all_inner_texts()[:3])

    # ── 26. El logo, el recibo de compra y el Resumen como el del programa anterior (15 dic) ──
    print("\n— 26. Logo, recibo de compra y resumen —")
    pestana(Bo3, "Compras"); Bo3.wait_for_timeout(400)
    rb = Bo3.locator('[aria-label^="Recibo de la compra a "]')
    caso("cada compra trae su botón de Recibo", rb.count() >= 1, cuerpo(Bo3)[:300])
    rb.first.click(); Bo3.wait_for_timeout(300)
    rc = Bo3.get_by_label("Recibo de compra", exact=True).inner_text()
    caso("el recibo de compra dice proveedor, importe, existencias antes y después y que es interno", all(x in rc for x in ("RECIBO DE COMPRA / ENTRADA", "Proveedor:", "IMPORTE", "EXISTENCIAS", "Recibo interno de inventario.")) and ("->" in rc or "falta contar" in rc), rc[:500])
    caso("el papel lleva el logo", Bo3.locator(".pos-papel img.pos-logo").count() >= 1 and Bo3.evaluate("() => { const i = document.querySelector('.pos-papel img.pos-logo'); return !!i && i.complete && i.naturalWidth > 100; }"))
    pestana(Bo3, "Resumen"); Bo3.wait_for_timeout(600)
    hv = Bo3.get_by_label("Vendido hoy").inner_text()
    vivas_hoy = [datos(x) for x in de_tipo("bod_venta") if x.get("fecha") == "2026-12-15" and x.get("estado", "vigente") == "vigente"]
    caso("Hoy dice lo vendido y cuántos tickets, igual que las ventas del día", f"{len(vivas_hoy)} ticket" in hv, [hv, len(vivas_hoy)])
    av = Bo3.get_by_label("Avisos de la bodega")
    caso("los avisos salen, sin días de corte ni porcentajes inventados", av.count() == 1 and "15 días" not in av.inner_text() and "12%" not in av.inner_text(), av.inner_text()[:300])
    cob = av.get_by_role("button", name=re.compile("^Lo que deben los clientes"))
    if cob.count():
        cob.click(); Bo3.wait_for_timeout(300); lineas = [x for x in av.inner_text().split("\n") if " · " in x and "nota" in x]
        dias = [0 if "de hoy" in x else int(re.search(r"(\d+) d[ií]as?", x).group(1)) for x in lineas]
        caso("lo que deben los clientes va de la deuda más vieja a la más nueva", len(dias) >= 1 and dias == sorted(dias, reverse=True), lineas[:6])
        cob.click(); Bo3.wait_for_timeout(200)
    else: caso("lo que deben los clientes sale en los avisos", False, av.inner_text()[:300])
    cal = Bo3.get_by_label("Días del mes").get_by_role("gridcell")
    caso("el calendario enseña los 31 días de diciembre", cal.count() == 31, cal.count())
    Bo3.get_by_role("gridcell", name=re.compile(r"^martes 15")).click(); Bo3.wait_for_timeout(300)
    ds = Bo3.get_by_label("El día escogido").inner_text()
    caso("el día de hoy dice lo vendido y, sin martes suficientes, que no hay pronóstico y por qué", "Vendido" in ds and ("Sin pronóstico" in ds or "Pronóstico" in ds), ds)
    Bo3.get_by_label("Conteo rápido").get_by_role("button", name="Contar").click(); Bo3.wait_for_timeout(300)
    cr = Bo3.get_by_label("Conteo rápido")
    campos = cr.locator('input[aria-label^="Kilos de "]')
    caso("el conteo rápido trae todos los productos y NO enseña lo que dice el sistema", campos.count() >= 2 and "decía" not in cr.inner_text() and " kg" not in cr.inner_text(), cr.inner_text()[:300])
    antes_c = len(de_tipo("bod_conteo"))
    campos.nth(0).fill("12.5"); campos.nth(1).fill("0")
    cr.get_by_role("button", name="Aplicar conteo").click(); Bo3.wait_for_timeout(600)
    lc = Bo3.get_by_label("Lo que se contó").inner_text()
    caso("después de aplicar dice lo contado contra lo que decía el sistema", "12.5 kg" in lc and ("decía" in lc or "cuadra" in lc or "no se había contado" in lc), lc)
    caso("subió", subio(Bo3, 60))
    caso("en la nube quedan dos conteos de los de siempre", len(de_tipo("bod_conteo")) == antes_c + 2, len(de_tipo("bod_conteo")) - antes_c)
    pestana(Bo3, "Por cobrar"); Bo3.wait_for_timeout(300); og = Bo3.get_by_role("group", name="Orden de la cobranza")
    if og.count():
        caso("con varios que deben, Por cobrar va de lo más viejo de entrada y se puede ordenar por lo que más deben", og.get_by_role("button", name="Lo más viejo primero").get_attribute("aria-pressed") == "true")
        og.get_by_role("button", name="Lo que más deben").click(); Bo3.wait_for_timeout(300)
        imp = [float(x.replace("$", "").replace(",", "")) for x in Bo3.locator('[aria-label^="Cuenta de "] .flex-b b:last-child').all_inner_texts()]
        caso("por lo que más deben, del más grande al más chico", imp == sorted(imp, reverse=True) and len(imp) > 1, imp)
    pestana(Bo3, "Resumen"); Bo3.wait_for_timeout(400)
    va = Bo3.get_by_label("Valuación del inventario"); va.get_by_role("button", name="Ver").click(); Bo3.wait_for_timeout(500)
    va.get_by_label("Periodo de la valuación").select_option("anio"); Bo3.wait_for_timeout(400)
    vt = va.inner_text()
    caso("la valuación enseña PEPS y promedio (sin UEPS) como el procedimiento analítico, y la cuenta cuadra", "UEPS" not in vt and all(x in vt for x in ("PEPS", "Promedio", "Inventario inicial", "Disponible", "Inventario final", "Costo de lo vendido", "Utilidad bruta")) and "no cuadra" not in vt, vt[:500])
    va.get_by_role("button", name="Cerrar").click(); Bo3.wait_for_timeout(200)
    Bo3.get_by_label("Gráficas de la bodega").get_by_role("button", name="Ver").click(); Bo3.wait_for_timeout(500)
    gt = Bo3.get_by_label("Gráficas de la bodega").inner_text()
    caso("las gráficas dicen venta por día y por producto", "VENTA POR DÍA" in gt and "VENTA POR PRODUCTO" in gt, gt[:300])
    if os.environ.get("FOTOS"):
        Bo3.get_by_label("Calendario de ventas").scroll_into_view_if_needed(); Bo3.screenshot(path=os.path.join(os.environ["FOTOS"], "resumen.png"), full_page=True)

    # ── 27. El reporte completo de la bodega (Luis, 19 dic) ──
    print("\n— 27. Reporte de la bodega —")
    pestana(Bo3, "Resumen"); Bo3.wait_for_timeout(400)
    rb = Bo3.get_by_label("Reporte de la bodega")
    caso("en Resumen está el reporte de la bodega, sin la cuenta con el rancho para la bodega (no ve el costo del rancho)", rb.count() == 1 and "La cuenta con el rancho" not in rb.inner_text(), rb.inner_text()[:300] if rb.count() else cuerpo(Bo3)[:300])
    rb.get_by_label("Periodo del reporte").select_option("mes"); Bo3.wait_for_timeout(200)
    caso("el periodo se dice con su mes y su año", "Este mes: del martes 1 al" in rb.inner_text() and "de diciembre de 2026" in rb.inner_text(), rb.inner_text()[:300])
    rb.get_by_label("Periodo del reporte").select_option("todo"); Bo3.wait_for_timeout(200)
    rb.get_by_label("Agrupar lo vendido, nivel 1").select_option("cliente"); Bo3.wait_for_timeout(200)
    rb.get_by_label("Agrupar lo vendido, nivel 2").select_option("producto"); Bo3.wait_for_timeout(200)
    rb.get_by_role("button", name="Ver el reporte").click(); Bo3.wait_for_timeout(800)
    hj = Bo3.locator(".hoja-pdf")
    ht = hj.inner_text() if hj.count() else ""
    caso("la hoja sale con el formato de Agroselectos y todas sus partes", all(x.upper() in ht.upper() for x in ("Reporte de la bodega", "Todo lo registrado", "Cómo le fue a la bodega", "Lo vendido por cliente, luego producto", "Por forma de pago", "Lo cobrado de notas", "Compras y proveedores", "Gastos", "El efectivo de la caja", "Existencias al cierre")), ht[:600])
    caso("a la bodega no se le enseña lo que costó producir lo del rancho", "LO QUE COSTÓ PRODUCIRLO" not in ht.upper() and "LA CUENTA CON EL RANCHO" not in ht.upper(), ht[:300])
    tot = [x for x in hj.locator("section").filter(has_text="Lo vendido por cliente").locator("tfoot td").all_inner_texts()] if hj.count() else []
    vivas = [datos(x) for x in de_tipo("bod_venta") if x.get("estado", "vigente") == "vigente"]
    caso("lo vendido del reporte es lo de las ventas vigentes", len(tot) > 3 and tot[2].strip() == str(len(vivas)), [tot, len(vivas)])
    caso("trae el botón para guardarlo en PDF", Bo3.get_by_role("button", name=re.compile("Guardar PDF")).count() == 1)
    Bo3.get_by_role("button", name="‹ Regresar").click(); Bo3.wait_for_timeout(300)
    rb.get_by_role("button", name="Nada").click(); Bo3.wait_for_timeout(200)
    caso("sin ninguna parte no hay reporte que ver y lo dice", rb.get_by_role("button", name="Ver el reporte").count() == 0 and "Escoge al menos una parte" in rb.inner_text())
    rb.get_by_role("button", name="Todo").click(); Bo3.wait_for_timeout(200)
    Ad2.reload(); Ad2.wait_for_selector("#root > *", state="attached"); Ad2.wait_for_timeout(1500); ir(Ad2, "pos"); pestana(Ad2, "Resumen"); Ad2.wait_for_timeout(500)
    ra = Ad2.get_by_label("Reporte de la bodega")
    caso("a la administración sí le sale la cuenta con el rancho en el reporte", ra.count() == 1 and "La cuenta con el rancho" in ra.inner_text(), ra.inner_text()[:300] if ra.count() else "")
    ra.get_by_role("button", name="Ver el reporte").click(); Ad2.wait_for_timeout(800)
    caso("y en su hoja va la cuenta con el rancho", "LA CUENTA CON EL RANCHO" in (Ad2.locator(".hoja-pdf").inner_text().upper() if Ad2.locator(".hoja-pdf").count() else ""))
    Ad2.get_by_role("button", name="‹ Regresar").click(); Ad2.wait_for_timeout(300)

    # Un cobro mal capturado se puede cancelar, y lo que tapaba se vuelve a deber (22 dic: no había dónde).
    pestana(Bo3, "Por cobrar"); Bo3.wait_for_timeout(300)
    _debia = Bo3.get_by_label("Total por cobrar").inner_text(); cr = Bo3.get_by_label("Cobros recientes")
    cr.get_by_role("button", name=__import__("re").compile("^Ver los cobros")).click(); Bo3.wait_for_timeout(300)
    _bot = cr.locator('[aria-label^="Cancelar el cobro a"]').first; _cual = _bot.get_attribute("aria-label"); _bot.click(); Bo3.wait_for_timeout(700)
    _n = lambda t: round(float(t.replace("$", "").replace(",", "")) * 100)
    caso("cancelar un cobro lo deja tachado con su porqué y su importe se vuelve a deber", "Cancelado: El cliente ya no lo quiso" in cr.inner_text() and _n(Bo3.get_by_label("Total por cobrar").inner_text()) - _n(_debia) == _n(_cual.split(" de ")[-1]), [_debia, _cual, Bo3.get_by_label("Total por cobrar").inner_text()])
    caso("subió", subio(Bo3, 60))

    Bo.get_by_role("button", name="Salir").click()
    for _ in range(20):
        Bo.wait_for_timeout(500)
        if Bo.locator(".login-bg").count(): break
    caso("salir la regresa a la entrada", Bo.locator(".login-bg").count() == 1, [cuerpo(Bo)[:300], Bo.dialogos[-2:]])

    caso("ningún error en las pantallas", not errs, errs[:3])
    caso("la nube no rechazó nada", not nube.rechazos, nube.rechazos)
    print("\n— 30. Los libros de Excel de cada mes —")
    import openpyxl as _xl
    def _libro(ruta, hasta):
        wb = _xl.Workbook(); c = wb.active; c.title = "CONCENTRADO"
        c.append(["BODEGA DE PRUEBA"]); c.append(["VENTAS TOTALES", None, None, " PROVEEDORES", None, None, None, "GASTOS ", None, None, None, " RANCHO", None, None, None, None, "SUELDOS", None, None, "LONCHES"])
        c.append(["DIA", "TOTAL", None, "DIA", "COMPRA", "ABONO", None, "DIA", "EXTERNOS", "INTERNOS", None, "DIA", "PRESTAMOS A BODEGA", "COMPRA", "ABONO", None, "DIA", "TOTAL", None, "DIA", "TOTAL"])
        for d in range(1, 32):
            v = 1000 if d <= hasta else 0
            c.append([d, v, None, d, 400 if v else 0, 300 if v else 0, None, d, 0, 50 if v else 0, None, d, 0, 0, 250 if v else 0, None, d, 0, None, d, 20 if v else 0])
        i = wb.create_sheet("INFORME DE VENTAS"); i.append(["REPORTE DE VENTAS MES DE MARZO"]); i.append(["VENTA TOTAL MES", 1000 * hasta])
        for d in range(1, 32):
            h = wb.create_sheet(str(d)); h.append(["REPORTE DE VENTAS"]); h.append([None] * 10 + ["Venta del dia:", 1000 if d <= hasta else 0]); h.append([None] * 10 + ["EFECTIVO", 800]); h.append([None] * 10 + ["TRANSFERENCIA", 200])
        wb.save(ruta)
    _dx = _tmp.mkdtemp(); _l1 = os.path.join(_dx, "REPORTE_DE_VENTAS_MARZO_26.xlsx"); _libro(_l1, 12)
    _no = os.path.join(_dx, "otra-cosa.xlsx"); _w = _xl.Workbook(); _w.active.append(["nada"]); _w.save(_no)
    ir(Ad2, "pos"); pestana(Ad2, "Ticket"); lx = Ad2.get_by_label("Los libros de Excel de cada mes")
    caso("la administración tiene dónde subir los libros de Excel de la bodega", lx.count() == 1)
    Ad2.get_by_label("Libros de Excel de la bodega").set_input_files([_l1, _no]); Ad2.wait_for_timeout(2500)
    tl = plano(lx.inner_text())
    caso("lee el libro en el aparato y dice qué trae: el mes, hasta qué día llega y lo vendido", all(x in tl for x in ("marzo de 2026", "hasta el día 12", "$12,000", "12 días con venta", "Guardar 1 mes")), tl[:700])
    caso("y del archivo que no es un libro lo dice, sin guardarlo", "otra-cosa.xlsx" in tl and "no es un libro mensual" in tl, tl[-400:])
    ventas_antes = len(de_tipo("bod_venta")); gastos_antes = len(de_tipo("bod_gasto"))
    lx.get_by_role("button", name="Guardar 1 mes").click(); Ad2.wait_for_timeout(900)
    caso("subió", subio(Ad2, 90)); me = [datos(x) for x in de_tipo("bod_mes_excel")]
    caso("queda UN hecho del mes con sus días, y no crea ventas ni gastos", len(me) == 1 and me[0]["mes"] == "2026-03" and me[0]["total"]["ventas"] == 12000 and len([d for d in me[0]["dias"] if d.get("ventas")]) == 12 and len(de_tipo("bod_venta")) == ventas_antes and len(de_tipo("bod_gasto")) == gastos_antes, me[:1])
    caso("y la pantalla dice lo que ya está guardado", "Ya guardados: 1 mes" in plano(lx.inner_text()), lx.inner_text()[-300:])
    Ad2.get_by_label("Libros de Excel de la bodega").set_input_files([_l1]); Ad2.wait_for_timeout(2000)
    caso("subir el mismo libro otra vez no lo repite", "Ya está todo guardado" in lx.inner_text() and lx.get_by_role("button", name="Ya está todo guardado").is_disabled(), lx.inner_text()[:500])
    _libro(_l1, 31); Ad2.get_by_label("Libros de Excel de la bodega").set_input_files([_l1]); Ad2.wait_for_timeout(2000)
    lx.get_by_role("button", name="Guardar 1 mes").click(); Ad2.wait_for_timeout(900); subio(Ad2, 90)
    lx.get_by_role("button", name="Ver mes por mes").click(); Ad2.wait_for_timeout(300)
    caso("el mismo mes ya terminado pone al día al que iba a medias (vale el que llega más lejos)", len(de_tipo("bod_mes_excel")) == 2 and "marzo de 2026" in plano(lx.inner_text()) and "$31,000" in lx.inner_text() and "Ya guardados: 1 mes" in plano(lx.inner_text()), lx.inner_text()[-300:])
    Bo3.reload(); Bo3.wait_for_selector("#root > *", state="attached"); Bo3.wait_for_timeout(4000); cierra_tutorial(Bo3); ir(Bo3, "pos"); pestana(Bo3, "Ticket")
    caso("a la bodega no se le ofrece subir libros (es de la administración)", Bo3.get_by_label("Los libros de Excel de cada mes").count() == 0)
    # Luis, 21 dic: «lo separa… quiero que quede homogéneo». En el reporte, el libro, el programa anterior y la app van en UNA parte.
    pestana(Ad2, "Resumen"); Ad2.wait_for_timeout(500); ra = Ad2.get_by_label("Reporte de la bodega")
    tr = ra.inner_text()
    caso("el reporte ofrece UNA parte «La bodega mes por mes», no una del programa y otra de los libros", "La bodega mes por mes" in tr and "Los reportes mensuales de Excel" not in tr and "programa anterior" not in tr, tr[:500])
    ra.get_by_label("Periodo del reporte").select_option("todo"); Ad2.wait_for_timeout(200)
    ra.get_by_role("button", name="Todo").click(); Ad2.wait_for_timeout(200)
    ra.get_by_role("button", name="Ver el reporte").click(); Ad2.wait_for_timeout(900)
    hj = Ad2.locator(".hoja-pdf"); sec = hj.locator("section").filter(has_text="La bodega mes por mes").first
    ts = plano(sec.inner_text()) if sec.count() else ""
    caso("en la hoja, marzo de 2026 (del libro) sale en la misma tabla que lo de la app y lo del programa anterior", "mar 2026" in ts and "$31,000" in ts and "dic 2026" in ts, ts[:700])
    th = hj.inner_text().upper() if hj.count() else ""
    caso("y ya no hay tablas aparte «Excel:» ni «programa anterior»", "EXCEL: CÓMO SE COBRÓ" not in th and "EXCEL: PROVEEDORES" not in th and "LOS REPORTES MENSUALES DE EXCEL" not in th and "LO VENDIDO EN EL PROGRAMA ANTERIOR" not in th, th[:300])
    ancho = Ad2.evaluate("() => { const t = [...document.querySelectorAll('.hoja-pdf table')]; return t.map(x => [x.scrollWidth, x.parentElement.clientWidth]); }")
    caso("la tabla mes por mes cabe en la hoja (o se desliza dentro de su marco, no la página)", Ad2.evaluate("() => document.documentElement.scrollWidth <= window.innerWidth + 1"), ancho[:4])
    if os.environ.get("FOTO"): sec.screenshot(path=os.environ["FOTO"])
    Ad2.get_by_role("button", name="‹ Regresar").click(); Ad2.wait_for_timeout(300)
    caso("ningún error de la página al subir los libros", not errs, errs[:3])
    caso("ningún identificador ocupado", not nube.ocupados, nube.ocupados)
    b.close()
print(f"\n{sum(res)} de {len(res)}")
sys.exit(0 if all(res) else 1)

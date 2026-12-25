"""LAS FACTURAS DE UN JALÓN (24 dic): se sube el ZIP del año y, sin fecha de inicio declarada, sus facturas no se pierden en el histórico: en
Importar documentos → Facturas salen juntas por proveedor, se contesta una vez para qué fue lo de cada uno y entran todas como gasto en su
fecha. La que es a crédito queda en Deudas con el pago que diga su comprobante; la que ya estaba capturada sólo se liga; otra vez no entra
nada; y lo que se dijo mal se corrige. Luego, 400 facturas: que no se trabe. Datos inventados, nube de imitación: no toca producción.
Uso:  VITE_SUPABASE_URL=http://localhost:5199 VITE_SUPABASE_ANON_KEY=prueba npx vite --port 5174 &
      python3 pruebas/auditoria_facturas_navegador.py          (PUERTO=5184 para otro servidor; FOTOS=/ruta para guardar capturas)"""
import sys as _sys, pathlib as _pl; _sys.path.insert(0, str(_pl.Path(__file__).parent / "apoyo")); import dialogos as _preguntas
import io, os, pathlib, sys, time, zipfile
sys.path.insert(0, str(pathlib.Path(__file__).parent / "apoyo")); import nube_entera as N
from playwright.sync_api import sync_playwright
URL = "http://localhost:%s/" % os.environ.get("PUERTO", "5174"); FOTOS = os.environ.get("FOTOS"); res = []
def caso(n, ok, det=""): res.append(bool(ok)); print(("PASA  " if ok else "FALLA ") + n + (" — " + str(det)[:900].replace("\n", " | ") if det and not ok else ""), flush=True)
E = {"_espacio": "localhost"}; V = "2026-12-01T00:00:00Z"; RANCHO = "RAIN010101AB1"
FERTI, GASO, LUZ, FERRE = ("FIN010101AA1", "FERTILIZANTES INVENTADOS SA DE CV"), ("GPR010101BB2", "GASOLINERA DE PRUEBA SA DE CV"), ("LPR010101CC3", "LUZ DE PRUEBA"), ("FEP010101DD4", "FERRETERIA EL CLAVO DE PRUEBA")
U = lambda n: "AAAAAAAA-0000-4000-8000-%012d" % n
def xml(n, de, fecha, total, vende="UREA 46%", metodo="PUE", tipo="I", a=RANCHO, paga=None, iva=0, cambia=None, baja=None):
    """Un CFDI como los del portal. `paga`: [(folio de la factura, importe)] lo vuelve un comprobante de pago de ese día. `cambia`: la que sustituye. `baja`: a cuál le baja esa nota de crédito."""
    imp = lambda t: f'<cfdi:Impuestos{" TotalImpuestosTrasladados=%s%.2f%s" % (chr(34), iva, chr(34)) if t else ""}><cfdi:Traslados><cfdi:Traslado Base="1" Impuesto="002" TipoFactor="Tasa" TasaOCuota="0.160000" Importe="{iva:.2f}"/></cfdi:Traslados></cfdi:Impuestos>' if iva else ""
    rel = f'<cfdi:CfdiRelacionados TipoRelacion="04"><cfdi:CfdiRelacionado UUID="{U(cambia)}"/></cfdi:CfdiRelacionados>' if cambia else f'<cfdi:CfdiRelacionados TipoRelacion="01"><cfdi:CfdiRelacionado UUID="{U(baja)}"/></cfdi:CfdiRelacionados>' if baja else ""
    cab = 'Total="0" SubTotal="0" Moneda="XXX" TipoDeComprobante="P"' if paga else f'Total="{total:.2f}" SubTotal="{total - iva:.2f}" Moneda="MXN" TipoDeComprobante="{tipo}" MetodoPago="{metodo}" FormaPago="{"99" if metodo == "PPD" else "03"}"'
    pago = f'<pago20:Pagos Version="2.0"><pago20:Pago FechaPago="{fecha}T12:00:00" FormaDePagoP="03" MonedaP="MXN" Monto="{sum(x[1] for x in paga):.2f}">' + "".join(f'<pago20:DoctoRelacionado IdDocumento="{U(k)}" MonedaDR="MXN" NumParcialidad="1" ImpSaldoAnt="{m:.2f}" ImpPagado="{m:.2f}" ImpSaldoInsoluto="0.00"/>' for k, m in paga) + "</pago20:Pago></pago20:Pagos>" if paga else ""
    return f'''<?xml version="1.0" encoding="UTF-8"?><cfdi:Comprobante xmlns:cfdi="http://www.sat.gob.mx/cfd/4" xmlns:pago20="http://www.sat.gob.mx/Pagos20" Version="4.0" Serie="A" Folio="{n}" Fecha="{fecha}T10:00:00" {cab}>{rel}<cfdi:Emisor Rfc="{de[0]}" Nombre="{de[1]}"/><cfdi:Receptor Rfc="{a}" Nombre="{"TITULAR DE PRUEBA" if a == RANCHO else "OTRA PERSONA DE PRUEBA"}"/><cfdi:Conceptos><cfdi:Concepto Cantidad="1" Unidad="PZA" Descripcion="{"Pago" if paga else vende}" ValorUnitario="{0 if paga else total}" Importe="{0 if paga else total}">{imp(False)}</cfdi:Concepto></cfdi:Conceptos>{imp(True)}<cfdi:Complemento>{pago}<tfd:TimbreFiscalDigital xmlns:tfd="http://www.sat.gob.mx/TimbreFiscalDigital" UUID="{U(n)}"/></cfdi:Complemento></cfdi:Comprobante>'''
def zip_de(nombre, archivos):
    b = io.BytesIO()
    with zipfile.ZipFile(b, "w", zipfile.ZIP_DEFLATED) as z:
        for k, x in archivos.items(): z.writestr(k, x)
    return {"name": nombre, "mimeType": "application/zip", "buffer": b.getvalue()}
F1 = xml(1, FERTI, "2026-02-03", 12000)
ANIO = {"1.xml": F1, "2.xml": xml(2, FERTI, "2026-03-05", 8500.50, metodo="PPD"), "3.xml": xml(3, FERTI, "2026-05-20", 6000, "SULFATO DE POTASIO", metodo="PPD"), "copia/1 (otra vez).xml": F1 + "\n",     # la misma factura en otro archivo
        "6.xml": xml(6, GASO, "2026-02-10", 1000, "DIESEL"), "7.xml": xml(7, GASO, "2026-06-12", 1500.25, "DIESEL"), "8.xml": xml(8, GASO, "2025-12-28", 900, "DIESEL"), "9.xml": xml(9, LUZ, "2026-04-02", 2300, "SUMINISTRO DE ENERGIA", iva=317.24), "10.xml": xml(10, LUZ, "2026-06-02", 2450.75, "SUMINISTRO DE ENERGIA"),
        "11.xml": xml(11, FERRE, "2026-03-18", 1350, "BALERO"), "12.xml": xml(12, FERRE, "2026-07-07", 420, "TORNILLERIA"), "5.xml": xml(5, FERTI, "2026-03-20", 500, "DEVOLUCION", tipo="E"), "13.xml": xml(13, ("PEI010101EE5", "PAPELERIA DE PRUEBA"), "2026-03-03", 5555, "ESCRITORIO", a="XEXX010101000"), "14.xml": xml(14, FERTI, "2026-04-10", 0, paga=[(2, 8500.50)])}

ADM = N.cuenta(1, "admin@prueba.invalid", "LUIS DE PRUEBA", "superadmin"); nube = N.Nube([ADM], inicio=None); t = nube.t
def rancho(t):
    t["titulares"] = {"ti1": {"id": "ti1", "nombre": "TITULAR DE PRUEBA", "rfc": RANCHO, "datos": {**E}, "actualizado": V}}
    t["ranchos"] = {"r1": {"id": "r1", "nombre": "RANCHO INVENTADO", "datos": E, "actualizado": V}}
    t["parcelas"] = {i: {"id": i, "nombre": n, "rancho_id": "r1", "datos": {"hectareas": 5, **E}, "actualizado": V} for i, n in [("p1", "PARCELA DEL POZO"), ("p2", "PARCELA DOS")]}
    t["cultivos"] = {i: {"id": i, "nombre": n, "datos": {"duracionDias": 120, **E}, "actualizado": V} for i, n in [("c1", "Ajo"), ("c2", "Frijol")]}
    t["maquinaria"] = {"m1": {"id": "m1", "nombre": "TRACTOR DE PRUEBA", "datos": {"tipo": "tractor", **E}, "actualizado": V}}
gasto = lambda i, fecha, monto, concepto, categoria, **mas: {"id": i, "fecha": fecha, "datos": {"monto": monto, "concepto": concepto, "categoria": categoria, **mas, **E}, "actualizado": V}   # como en la base: sólo la fecha tiene su columna
rancho(t); t["egresos"] = {x["id"]: x for x in [gasto("g-balero", "2026-03-16", 1350, "Balero para la sembradora", "refacciones", proveedor="Ferreteria El Clavo", metodo="efectivo"), gasto("g-diesel", "2026-01-15", 800, "Diesel", "combustible", proveedor="Gasolinera de Prueba", metodo="efectivo", vehiculoId="m1")]}
COLA = "() => JSON.parse(localStorage.getItem('agro_cola_v8:localhost') || '[]').length"
CUENTAS = """() => { const c = window.__agroCuentas(), d = window.__agroDatos, vivo = (x) => !x.cancelado, p = (n) => Math.round(n * 100) / 100;
  return { gastos: d.egresos.filter(vivo).length, costo: c.resultado.egresos, sale: c.flujo.egresos, meses: Object.fromEntries(c.flujo.meses.filter(m => m.egresos).map(m => [m.mes, m.egresos])), sinDecir: c.resultado.porClasificar.n,
    debe: p(d.creditos.filter(vivo).reduce((s, x) => s + x.monto - (x.abonos || []).reduce((y, a) => y + a.monto, 0), 0)), deudas: d.creditos.filter(vivo).length }; }"""
DE = "(q) => window.__agroDatos.egresos.filter(e => !e.cancelado && String(e.proveedor || '').startsWith(q)).sort((a, b) => a.fecha.localeCompare(b.fecha)).map(e => [e.fecha, e.monto, e.parcelaId || e.vehiculoId || e.cultivo || e.destinoInsumo || e.categoria, e.metodo, !!e.uuid])"

with sync_playwright() as p:
    b = p.chromium.launch(); errs = []; contesta = {"si": True}
    def aparato(la_nube):
        ctx = b.new_context(viewport={"width": 390, "height": 820}, timezone_id="America/Mexico_City", service_workers="block", device_scale_factor=2 if FOTOS else 1)
        ctx.route("**/*", lambda x: x.continue_() if "localhost" in x.request.url else x.abort()); ctx.route(N.NUBE + "/**", la_nube)
        pg = ctx.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)[:300])); _preguntas.conectar(pg, lambda d: d.accept() if contesta["si"] else d.dismiss())
        pg.goto(URL); pg.wait_for_selector("#root > *", state="attached"); pg.wait_for_timeout(1500)
        pg.get_by_placeholder("Tu correo o tu PIN").fill(ADM["correo"]); pg.get_by_placeholder("Contraseña", exact=True).fill("contrasena-larga-1"); pg.get_by_role("button", name="Entrar").click()
        for _ in range(30):
            pg.wait_for_timeout(300)
            if pg.locator(".login-bg").count() == 0: break
        pg.wait_for_timeout(2500); return pg
    pg = aparato(nube); texto = lambda: pg.locator("body").inner_text()
    def foto(nombre, ancho=None):
        if not FOTOS: return
        pathlib.Path(FOTOS).mkdir(parents=True, exist_ok=True)
        if ancho: pg.set_viewport_size({"width": ancho, "height": 640 if ancho < 390 else 900}); pg.wait_for_timeout(400)
        pg.screenshot(path=f"{FOTOS}/{nombre}.png", full_page=True)
        if ancho: pg.set_viewport_size({"width": 390, "height": 820}); pg.wait_for_timeout(300)
    def cabe():
        """Lo que se sale por la derecha en un teléfono de 309 puntos."""
        pg.set_viewport_size({"width": 309, "height": 640}); pg.wait_for_timeout(350); a = pg.evaluate("document.documentElement.scrollWidth")
        q = pg.evaluate("() => [...document.querySelectorAll('.captura *, [aria-label=\"Ya metidas\"] *')].filter(e => e.offsetParent && e.tagName !== 'OPTION' && e.tagName !== 'OPTGROUP' && e.getBoundingClientRect().right > 309.5).map(e => e.tagName + ' ' + (e.innerText || e.getAttribute('aria-label') || '').slice(0, 40)).slice(0, 4)")
        pg.set_viewport_size({"width": 390, "height": 820}); pg.wait_for_timeout(250); return a <= 309 and not q, [a, q]
    def subio(pg=pg, seg=60):
        for _ in range(seg * 2):
            pg.wait_for_timeout(500)
            if pg.evaluate(COLA) == 0: return True
        return False
    def ayudas():
        for x in ["Ocultar las ayudas", "Ahora no"]:
            if pg.get_by_role("button", name=x).count(): pg.get_by_role("button", name=x).first.click(); pg.wait_for_timeout(300)
    def subir(archivos):
        pg.locator(".tab-pill", has_text="Bandeja").first.click(); pg.wait_for_timeout(300); pg.get_by_label("Escoger archivos para importar").set_input_files(archivos)
        pg.wait_for_timeout(400); pg.wait_for_function("() => !document.body.innerText.includes('Leyendo ')", timeout=120000); pg.wait_for_timeout(700)
    pest = lambda: pg.locator(".tab-pill", has_text="Facturas").first
    del_prov = lambda nombre: pg.get_by_role("group", name=f"Facturas de {nombre}"); meter = pg.locator(".captura-pie .btn-accent")
    ir = lambda q: (pg.evaluate("p => window.__agroIr(p)", "home"), pg.wait_for_timeout(300), pg.evaluate("p => window.__agroIr(p)", q), pg.wait_for_timeout(900), ayudas())

    # ── Subir el ZIP del año, sin fecha de inicio declarada ──
    antes = pg.evaluate(CUENTAS); ir("importar"); tx = texto()
    caso("la bandeja ya no dice que todo se va al histórico: las facturas se meten en su fecha", 'Las facturas se meten en "Facturas": cuentan como gasto en su fecha' in tx and "TODO lo que se importe" not in tx, tx[:900])
    caso("sin facturas, la pestaña lo dice y no ofrece nada", (pest().click(), pg.wait_for_timeout(400), "No hay facturas por meter" in texto() and meter.count() == 0)[2], texto()[:600])
    subir([zip_de("facturas del año.zip", ANIO)]); caja = pg.get_by_label("Facturas por meter"); tx = caja.inner_text() if caja.count() else texto()
    caso("la bandeja dice cuántas hay por meter, por cuánto y de cuántos proveedores", "10 facturas por meter · $36,421.50 · 4 proveedores" in tx.replace("\n", " "), tx); foto("01-bandeja")
    tb = texto(); caso("y cada una dice de quién es, por cuánto y dónde se mete", 'FERTILIZANTES INVENTADOS SA DE CV · 3 feb 2026 · $12,000 · se mete en "Facturas"' in tb and "renglón(es) al histórico" not in tb, tb[-1500:])
    bandeja = lambda: pg.locator(".tab-pill", has_text="Bandeja").first.inner_text(); atender = bandeja(); pg.locator(".tab-pill", has_text="Duplicados y sin uso").click(); pg.wait_for_timeout(300); ts = texto()
    # Por atender: las 10, la misma en otro archivo y la que está a nombre de otro.
    caso("lo que no espera nada no está por atender, y dice por qué: la nota de crédito y el comprobante de pago", "Nota de crédito de" not in tb and "Comprobante de pago de" not in tb and atender == "Bandeja (12)" and "Nota de crédito de FERTILIZANTES INVENTADOS SA DE CV · 20 mar 2026 · $500 · no dice de cuál factura es" in ts and "Comprobante de pago de FERTILIZANTES INVENTADOS SA DE CV" in ts and "Nada que hacer" in ts, [atender, ts[-1500:]]); pg.locator(".tab-pill", has_text="Por atender").click(); pg.wait_for_timeout(200)
    caso("subirlas no mueve ninguna cuenta", pg.evaluate(CUENTAS) == antes, pg.evaluate(CUENTAS))
    pg.get_by_label("Abrir 9.xml").click(); pg.wait_for_timeout(500); tx = pg.locator(".modal-sheet").inner_text(); caso("al abrir una, dice que se mete con las demás de su proveedor y lleva ahí", 'Esta factura está por meter. En "Facturas" se dice para qué fue' in tx, tx[:500])
    pg.locator(".modal-sheet").get_by_role("button", name="Ir a Facturas").click(); pg.wait_for_timeout(600)

    # ── Por proveedor, de más dinero a menos ──
    g = pg.get_by_role("group", name="Facturas de "); nombres = [x.get_attribute("aria-label")[12:] for x in g.all()]; tx = del_prov(FERTI[1]).inner_text()
    caso("salen por proveedor, de más dinero a menos", nombres == [FERTI[1], LUZ[1], GASO[1], FERRE[1]], nombres)
    caso("de cada uno: cuántas, por cuánto, de cuándo a cuándo y qué vende", "$26,500.50" in tx and "3 facturas · del 3 feb al 20 may 2026" in tx and "UREA 46%" in tx and "SULFATO DE POTASIO" in tx, tx)
    tx = del_prov(GASO[1]).inner_text(); caso("avisa si de ese proveedor ya hay algo capturado a mano, sin factura, en esos días", "ya hay 1 gasto capturado sin factura por $800 en esos días" in tx, tx)
    caso("de quien ya se había dicho, sale propuesto como la vez pasada y se ve que es propuesta", "Propuesta: TRACTOR DE PRUEBA, como la vez pasada (15 ene 2026)" in tx and del_prov(GASO[1]).get_by_label("Para qué fue lo de").input_value() == "maquina:m1", tx)
    misma = del_prov(FERRE[1]).get_by_role("group", name="La de $1,350 del 18 mar 2026 se parece a un gasto ya capturado"); caso("de la que ya estaba capturada sin su factura, pregunta si es la misma y no contesta sola", misma.count() == 1 and '"Balero para la sembradora", 16 mar 2026. ¿Es la misma?' in misma.inner_text() and misma.locator("[aria-pressed=true]").count() == 0, del_prov(FERRE[1]).inner_text())
    caso("el proveedor trae a la vista su nota de crédito", "Trae 1 nota de crédito por $500 que no se restó: abajo dice por qué." in del_prov(FERTI[1]).inner_text(), del_prov(FERTI[1]).inner_text())
    tx = texto(); caso("lo que no entra se dice: la nota de crédito, con su importe", "Notas de crédito que no se restaron: 1" in tx and "1: no dice de cuál factura es." in tx and "$500" in pg.get_by_label("Las que no entran").inner_text(), pg.get_by_label("Las que no entran").inner_text() if pg.get_by_label("Las que no entran").count() else tx[-700:])
    ap = pg.get_by_role("button", name="A nombre de otro RFC: 1 factura, $5,555"); caso("la que está a nombre de otro va aparte, y no cuenta entre las que faltan", ap.count() == 1 and "Facturas (10)" in pest().inner_text(), [ap.count(), pest().inner_text()])
    caso("de entrada sólo va lo propuesto; lo demás se queda pendiente", meter.inner_text() == "Meter 3 facturas ($3,400.25)" and "faltan 7 por contestar ($33,021.25)" in pg.locator(".captura-pie").inner_text(), pg.locator(".captura-pie").inner_text())
    ok, det = cabe(); caso("cabe en un teléfono angosto", ok, det); foto("02-por-proveedor"); foto("02b-por-proveedor-309", 309)

    # ── Contestar ──
    f = del_prov(FERTI[1]); f.get_by_label("Para qué fue lo de").select_option(value="cultivo:Ajo"); pg.wait_for_timeout(300); tx = f.inner_text()
    caso("de lo que es a crédito y no trae su pago, se pregunta si ya se pagó", "1 es a crédito ($6,000) y no trae comprobante de pago" in tx and meter.inner_text() == "Meter 5 facturas ($23,900.75)", [tx, meter.inner_text()]); f.get_by_label("¿Ya se pagaron las de").select_option(label="No, se debe"); pg.wait_for_timeout(200)
    del_prov(LUZ[1]).get_by_label("Para qué fue lo de").select_option(value="parcela:p1"); del_prov(FERRE[1]).get_by_label("Para qué fue lo de").select_option(value="general"); pg.wait_for_timeout(300)
    caso("decir para qué fue no contesta si es la misma: ésa sigue pendiente", "falta 1 por contestar ($1,350)" in pg.locator(".captura-pie").inner_text(), pg.locator(".captura-pie").inner_text()); misma.get_by_role("button", name="Sí, es la misma").click(); pg.wait_for_timeout(200)
    l = del_prov(LUZ[1]); l.get_by_role("button", name="Ver las 2").click(); pg.wait_for_timeout(300); caso("de cada una se ve cuánto trae de IVA; cuenta el total", "trae $317.24 de IVA" in l.inner_text() and "$2,300" in l.inner_text(), l.inner_text()); l.get_by_role("button", name="Ver las 2").click(); pg.wait_for_timeout(200)
    f.get_by_role("button", name="Ver las 3").click(); pg.wait_for_timeout(300); tx = f.inner_text(); caso("se pueden ver una por una, con cuándo se pagó la que ya se pagó", "Folio A-2 · a crédito; se pagó $8,500.50 el 10 abr 2026" in tx and "3 feb 2026 · UREA 46%" in tx and f.get_by_label("Para qué fue la del").count() == 3, tx)
    pg.get_by_label("Para qué fue la del 3 feb 2026 por $12,000 de FERTILIZANTES").select_option(value="despues"); pg.wait_for_timeout(300); caso("una se puede dejar para después sin cambiar las demás", meter.inner_text() == "Meter 8 facturas ($23,071.50)", meter.inner_text())
    ok, det = cabe(); caso("también cabe viendo una por una", ok, det); foto("03-una-por-una"); foto("03b-una-por-una-309", 309)
    # Lo contestado no se pierde si la app se cierra a media lista.
    pg.reload(); pg.wait_for_selector("#root > *", state="attached"); pg.wait_for_timeout(3500); ir("importar"); pest().click(); pg.wait_for_timeout(700)
    caso("si se cierra a media lista, lo contestado sigue ahí", meter.inner_text() == "Meter 8 facturas ($23,071.50)", meter.inner_text() if meter.count() else texto()[:500])
    f = del_prov(FERTI[1]); f.get_by_role("button", name="Ver las 3").click(); pg.wait_for_timeout(300); pg.get_by_label("Para qué fue la del 3 feb 2026 por $12,000 de FERTILIZANTES").select_option(value=""); pg.wait_for_timeout(300); f.get_by_role("button", name="Ver las 3").click(); pg.wait_for_timeout(200)
    caso("todas contestadas: el botón dice cuántas entran y por cuánto", meter.inner_text() == "Meter 9 facturas ($35,071.50)" and "por contestar" not in pg.locator(".captura-pie").inner_text() and "3 como la vez pasada" in pg.locator(".captura-pie").inner_text(), pg.locator(".captura-pie").inner_text()); foto("04-contestadas")

    # ── Meterlas ──
    meter.click(); pg.wait_for_timeout(1500); c = pg.evaluate(CUENTAS); dice = pg.locator(".card [role='status']").first.inner_text(); foto("05-metidas")
    caso("dice qué quedó", dice == "Quedaron 9 facturas por $35,071.50, cada una en su fecha. 2 a crédito: están también en Deudas, con 1 pago por $8,500.50. 1 ya estaba capturada: sólo se le puso su factura.", dice)
    caso("el costo sube lo de las facturas nuevas y nada más", antes["costo"] == 2150 and c["costo"] == 37221.50 and c["gastos"] == antes["gastos"] + 9 and c["sinDecir"] == 0, c)
    caso("el dinero sale sólo de lo pagado: lo que se debe no", c["sale"] == 31221.50 and c["debe"] == 6000 and c["deudas"] == 2, c)
    caso("cada una en su mes, también la de otro año; y la de crédito, el día que se pagó", c["meses"].get("2025-12") == 900 and c["meses"].get("2026-03") == 1350 and c["meses"].get("2026-04") == 10800.50 and "2026-05" not in {k for k, v in c["meses"].items() if v}, c["meses"])
    d = pg.evaluate(DE, "FERTILIZANTES"); caso("los fertilizantes, al ajo; dos a crédito", d == [["2026-02-03", 12000, "Ajo", "transferencia", True], ["2026-03-05", 8500.5, "Ajo", "credito", True], ["2026-05-20", 6000, "Ajo", "credito", True]], d)
    d = pg.evaluate(DE, "GASOLINERA"); caso("el diésel, a la cuenta del tractor", [x[2] for x in d] == ["m1"] * 3, d); d = pg.evaluate(DE, "LUZ"); caso("la luz, a la parcela del pozo", [x[2] for x in d] == ["p1"] * 2, d)
    d = pg.evaluate(DE, "Ferreteria"); caso("el balero sigue siendo un solo gasto, ahora con su factura", d == [["2026-03-16", 1350, "refacciones", "efectivo", True]], d)
    caso("ya no quedan por meter, y se ven las ya metidas", "Facturas (" not in pest().inner_text() and pg.get_by_role("button", name="Ya metidas: 10 facturas de 4 proveedores").count() == 1, [pest().inner_text(), texto()[:700]])
    pg.locator(".tab-pill", has_text="Bandeja").first.click(); pg.wait_for_timeout(300); caso("y la bandeja se queda sólo con lo que falta contestar: la que está a nombre de otro", bandeja() == "Bandeja (1)", [bandeja(), texto()[-900:]]); pest().click(); pg.wait_for_timeout(300)
    ok = subio(); n = [v for v in t["egresos"].values()]; caso("todo subió a la nube, sin rechazos", ok and len(n) == 11 and len(t["creditos"]) == 2 and not nube.rechazos and not nube.ocupados, [len(n), nube.detalle[:3], nube.ocupados[:3]])
    caso("cada archivo sabe en qué gasto quedó", all((v["datos"]["datos"] if "datos" in v["datos"] else v["datos"]).get("registros") for v in t["eventos"].values() if v["tipo"] == "doc_incorporado"), [v["datos"] for v in t["eventos"].values() if v["tipo"] == "doc_incorporado"][:2])

    # ── Recargar, y otra vez las mismas ──
    pg.reload(); pg.wait_for_selector("#root > *", state="attached"); pg.wait_for_timeout(3500); caso("al recargar, las cuentas son las mismas", pg.evaluate(CUENTAS) == c, pg.evaluate(CUENTAS)); ir("importar")
    subir([zip_de("facturas del año.zip", ANIO)]); caso("el mismo ZIP no se recibe otra vez", "ya se habían recibido antes" in texto() and pg.get_by_label("Facturas por meter").count() == 0, texto()[:900])
    subir([zip_de("otra descarga.zip", {f"otra {k.replace('/', ' ')}": x + "\n\n" for k, x in ANIO.items()})]); pest().click(); pg.wait_for_timeout(500)
    caso("bajadas de nuevo con otro nombre, tampoco: ni una por meter y las cuentas igual", meter.count() == 0 and "Facturas (" not in pest().inner_text() and pg.evaluate(CUENTAS) == c, [meter.all_inner_texts(), pg.evaluate(CUENTAS)])

    # ── El proveedor cambió una por otra (la hizo mal): vale la nueva ──
    subir([zip_de("corregida.zip", {"20.xml": xml(20, FERRE, "2026-07-09", 450, "TORNILLERIA", cambia=12)})]); pest().click(); pg.wait_for_timeout(500); tx = del_prov(FERRE[1]).inner_text()
    caso("dice que cambia a la que ya estaba metida, y propone lo mismo", "La de $450 del 9 jul 2026 cambia a la de $420 del 7 jul 2026, que ya estaba metida: al meter ésta, aquélla se cancela." in tx and "Propuesta: Uso general del rancho" in tx, tx); foto("06-cambia-a-otra")
    meter.click(); pg.wait_for_timeout(1000); k = pg.evaluate(CUENTAS); caso("al meterla no cuentan las dos: sube sólo la diferencia", k["costo"] == round(c["costo"] + 30, 2) and k["sale"] == round(c["sale"] + 30, 2) and k["gastos"] == c["gastos"] and "1 cambió a otra que ya estaba: aquélla se canceló." in pg.locator(".card [role='status']").first.inner_text(), [k, pg.locator(".card [role='status']").first.inner_text()]); c = k

    # ── La de otro RFC: no es del rancho, y se puede regresar ──
    pg.get_by_role("button", name="A nombre de otro RFC: 1 factura, $5,555").click(); pg.wait_for_timeout(300); a = del_prov("PAPELERIA DE PRUEBA"); caso("la de otro RFC no trae nada propuesto y dice a nombre de quién está", a.get_by_label("Para qué fue lo de").input_value() == "" and "OTRA PERSONA DE PRUEBA" in pg.locator(".captura").inner_text(), pg.locator(".captura").inner_text()[:600])
    a.get_by_label("Para qué fue lo de").select_option(value="ajena"); pg.wait_for_timeout(200); caso("y se puede decir que no es del rancho", meter.inner_text() == "Guardar lo de 1 factura", meter.inner_text()); meter.click(); pg.wait_for_timeout(900)
    caso("queda descartada con ese motivo y no cuenta", pg.evaluate(CUENTAS) == c and pg.get_by_role("button", name="Descartadas: 1 factura").count() == 1 and pg.evaluate("() => window.__agroDatos.eventos.filter(e => e.tipo === 'doc_descartado').every(e => e.datos.motivo === 'No es del rancho')"), texto()[:600])
    pg.get_by_role("button", name="Descartadas: 1 factura").click(); pg.wait_for_timeout(300); pg.get_by_role("button", name="Regresar lo de PAPELERIA DE PRUEBA").click(); pg.wait_for_timeout(700); caso("y se puede regresar", pg.get_by_role("button", name="A nombre de otro RFC: 1 factura, $5,555").count() == 1 and pg.get_by_role("button", name="Descartadas:").count() == 0, texto()[:600])

    # ── Corregir lo que se dijo mal ──
    pg.get_by_role("button", name="Ya metidas: 10 facturas de 4 proveedores").click(); pg.wait_for_timeout(400); m = pg.get_by_role("group", name=f"Ya metidas de {LUZ[1]}"); s = m.get_by_label("Para qué fue todo lo de"); caso("lo ya metido sale por proveedor con lo que se dijo", s.input_value() == "parcela:p1" and "2 gastos con factura" in m.inner_text(), m.inner_text()); ok, det = cabe(); caso("lo ya metido también cabe en un teléfono angosto", ok, det); foto("07-ya-metidas"); foto("07b-ya-metidas-309", 309)
    s.select_option(value="general"); pg.wait_for_timeout(200); caso("escoger no cambia nada hasta tocar su botón", [x[2] for x in pg.evaluate(DE, "LUZ")] == ["p1", "p1"]); m.get_by_role("button", name="Cambiar los 2").click(); pg.wait_for_timeout(700); d = pg.evaluate(DE, "LUZ")
    caso("se cambian todos los suyos a la vez, sin tocar importe ni fecha", [x[:2] for x in d] == [["2026-04-02", 2300], ["2026-06-02", 2450.75]] and all(x[2] not in ("p1", None) for x in d) and pg.evaluate(CUENTAS) == c, [d, pg.evaluate(CUENTAS)])
    m = pg.get_by_role("group", name=f"Ya metidas de {GASO[1]}"); m.get_by_label("Para qué fue todo lo de").select_option(value="ajena"); pg.wait_for_timeout(200); contesta["si"] = False; m.get_by_role("button", name="Cancelar los").click(); pg.wait_for_timeout(500); caso("antes de cancelar lo que ya entró, pregunta; y si uno se arrepiente no pasa nada", pg.evaluate(CUENTAS) == c, pg.evaluate(CUENTAS))
    contesta["si"] = True; q = m.inner_text(); m.get_by_role("button", name="Cancelar los").click(); pg.wait_for_timeout(900); k = pg.evaluate(CUENTAS)
    caso("lo que no era del rancho se cancela: baja el costo y el dinero que salió, y nada se borra", k["costo"] == round(c["costo"] - 3400.25, 2) and k["sale"] == round(c["sale"] - 3400.25, 2) and k["gastos"] == c["gastos"] - 3 and pg.evaluate("() => window.__agroDatos.egresos.length") == 12, [k, q])
    caso("y no se vuelve a ofrecer", "Facturas (" not in pest().inner_text() and pg.get_by_role("button", name="Descartadas: 3 facturas").count() == 1, texto()[:500])
    ir("bitacora"); tx = texto(); caso("la bitácora dice qué se canceló, por qué y quién", tx.count("No es del rancho") >= 3 and "La cambió la factura A-20" in tx and "LUIS DE PRUEBA" in tx, tx[:700])

    # ── Lo de la casa y lo de la bodega vienen en el mismo ZIP: se dice una vez ──
    CASA, BODE = ("SUP010101GG7", "SUPER DE LA CASA DE PRUEBA"), ("ARP010101HH8", "ARPILLAS DE PRUEBA"); ir("importar"); pie = lambda: pg.locator(".captura-pie").inner_text()
    subir([zip_de("lo demás.zip", {"30.xml": xml(30, CASA, "2026-08-01", 640, "DESPENSA"), "31.xml": xml(31, BODE, "2026-08-02", 3100, "ARPILLA")})]); pest().click(); pg.wait_for_timeout(500)
    del_prov(CASA[1]).get_by_label("Para qué fue lo de").select_option(value="ajena"); del_prov(BODE[1]).get_by_label("Para qué fue lo de").select_option(label="Es de la bodega"); pg.wait_for_timeout(300)
    caso("lo que no cuenta se dice antes de guardar", meter.inner_text() == "Guardar lo de 2 facturas" and "2 no van a contar" in pie(), pie()); meter.click(); pg.wait_for_timeout(900); caso("y no mueve ninguna cuenta del rancho", pg.evaluate(CUENTAS) == k and pg.get_by_role("button", name="Descartadas: 5 facturas").count() == 1, [pg.evaluate(CUENTAS), texto()[:500]])
    subir([zip_de("el mes que sigue.zip", {"32.xml": xml(32, CASA, "2026-09-01", 700, "DESPENSA"), "33.xml": xml(33, BODE, "2026-09-02", 900, "ARPILLA")})]); pest().click(); pg.wait_for_timeout(500); tx = texto()
    caso("la vez siguiente ya viene propuesto, y se ve que es propuesta", "Propuesta: No es del rancho, como la vez pasada (1 ago 2026)" in tx and "Propuesta: Es de la bodega, como la vez pasada (2 ago 2026)" in tx and "2 como la vez pasada · 2 no van a contar" in pie(), [pie(), tx[:1500]]); foto("07b-lo-que-no-es-del-rancho")
    meter.click(); pg.wait_for_timeout(900); caso("con un toque quedan dichas", pg.evaluate(CUENTAS) == k and pg.get_by_role("button", name="Descartadas: 7 facturas").count() == 1, texto()[:500])

    # ── Las demás pantallas dicen lo mismo ──
    ir("contabilidad"); pg.locator(".tab-pill", has_text="Resultados").first.click(); pg.wait_for_timeout(600); tx = texto(); caso("Resultados enseña ese costo", "$33,851.25" in tx, tx[:900]); foto("08-resultados")
    # ── El IVA: es costo mientras el rancho no diga que lo recupera ──
    ES = "() => { const c = window.__agroCuentas(); return [c.resultado.ingresos, c.flujo.ingresos, c.resultado.iva.falta]; }"; guardar = lambda: (pg.get_by_role("button", name="Guardar", exact=True).click(), pg.wait_for_timeout(700))
    caso("Resultados dice cuánto IVA traen esas facturas y dónde se cambia", "traen $317.24 de IVA y cuenta como costo. Si el rancho lo recupera, dilo en Importar documentos → Facturas" in tx, tx[:1500])
    ir("importar"); pest().click(); pg.wait_for_timeout(500); regla = pg.get_by_label("Facturas · qué se hace con su IVA"); caso("la regla está en Facturas y viene en que es costo", regla.count() == 1 and regla.input_value() == "costo", texto()[-700:])
    regla.select_option(value="recupera"); guardar(); i = pg.evaluate(CUENTAS); caso("si se recupera, el costo baja sólo ese IVA; el dinero que salió y lo que se debe son los mismos", i == {**k, "costo": round(k["costo"] - 317.24, 2)}, i)
    caso("y Facturas lo dice", "Su IVA no cuenta como costo, porque el rancho lo recupera" in texto() and "Lo puso LUIS DE PRUEBA" in texto(), texto()[:700]); foto("08b-regla-del-iva")
    antes_i = pg.evaluate(ES); ir("contabilidad"); pg.get_by_role("button", name="+ Movimiento").click(); pg.wait_for_timeout(200); pg.locator(".option-card", has_text="Registrar Ingreso").click(); pg.wait_for_timeout(400)
    f = pg.locator(".card", has=pg.locator(".card-title", has_text="Nuevo Ingreso")).last; campo = lambda t: f.locator(".form-group", has=pg.locator("label", has_text=t)).locator("input, select").first
    campo("Concepto").fill("Devolución del SAT"); campo("Categoría").select_option(value="devolucion_iva"); campo("Monto total").fill("300"); f.get_by_role("button", name="Guardar Ingreso").click(); pg.wait_for_timeout(900); e = pg.evaluate(ES)
    caso("cuando el SAT lo regresa, entra dinero y no es ingreso: baja lo que falta por recuperar", antes_i[2] == 317.24 and e == [antes_i[0], round(antes_i[1] + 300, 2), 17.24], [antes_i, e])
    pg.locator(".tab-pill", has_text="Ingresos").first.click(); pg.wait_for_timeout(500); caso("en Ingresos ese renglón dice por qué no es ingreso", "Es IVA que regresó: ese dinero entró y no es ingreso" in texto(), texto()[:900])
    pg.locator(".tab-pill", has_text="Resultados").first.click(); pg.wait_for_timeout(600); tx = texto(); caso("y Resultados lo cuenta completo", "Aparte van $317.24 de IVA de 1 factura: el rancho lo recupera, así que no es costo. Ya regresaron $300 y faltan $17.24." in tx, tx[:1700]); foto("08c-iva-aparte")
    ir("importar"); pest().click(); pg.wait_for_timeout(500); regla.select_option(value="costo"); guardar(); caso("la regla se puede regresar, y todo queda como estaba; lo que regresó ya es ingreso", pg.evaluate(CUENTAS) == k and pg.evaluate(ES)[0] == round(antes_i[0] + 300, 2), [pg.evaluate(CUENTAS), pg.evaluate(ES)])
    ir("deudas"); tx = texto(); caso("Deudas enseña lo que se le debe a ese proveedor", "FERTILIZANTES INVENTADOS" in tx and "$6,000" in tx, tx[:700]); foto("09-deudas")
    ok = subio(); pg.reload(); pg.wait_for_selector("#root > *", state="attached"); pg.wait_for_timeout(3500); caso("corregido, recargado y con la nube al día, las cuentas son ésas", ok and pg.evaluate(CUENTAS) == k and not nube.rechazos and not nube.ocupados, [pg.evaluate(CUENTAS), nube.detalle[:3], nube.ocupados[:3]])

    # ── La nota de crédito le baja a su factura: la que viene junta, antes de meterla; la que llega después, de un toque ──
    REFA = ("REP010101JJ9", "REFACCIONES DE PRUEBA"); ir("importar"); r2 = lambda x: round(x, 2)
    subir([zip_de("con su nota.zip", {"40.xml": xml(40, REFA, "2026-05-04", 1160, "BOMBA", iva=160), "41.xml": xml(41, REFA, "2026-05-06", 116, "DESCUENTO", tipo="E", iva=16, baja=40), "42.xml": xml(42, REFA, "2026-05-08", 1000, "MANGUERA", metodo="PPD")})]); pest().click(); pg.wait_for_timeout(500); g = del_prov(REFA[1]); tx = g.inner_text()
    caso("la nota de crédito ya va restada antes de meterla, y se dice", "$2,044" in tx and "Ya va restada 1 nota de crédito por $116." in tx, tx); g.get_by_role("button", name="Ver las 2").click(); pg.wait_for_timeout(300); caso("y en su factura se ve cuánto era", "era de $1,160; su nota de crédito le bajó $116 · trae $144 de IVA" in g.inner_text() and "$1,044" in g.inner_text(), g.inner_text()); ok, det = cabe(); caso("cabe en el teléfono angosto", ok, det); foto("10-con-su-nota")
    g.get_by_label("Para qué fue lo de").select_option(value="general"); g.get_by_label("¿Ya se pagaron las de").select_option(label="No, se debe"); pg.wait_for_timeout(300); caso("el botón dice lo que va a contar", meter.inner_text() == "Meter 2 facturas ($2,044)", meter.inner_text()); meter.click(); pg.wait_for_timeout(1000); q = pg.evaluate(CUENTAS)
    caso("entra por lo que de verdad costó, y la que se debe no ha salido", [q["costo"], q["sale"], q["debe"]] == [r2(k["costo"] + 2044), r2(k["sale"] + 1044), r2(k["debe"] + 1000)] and "Ya van restados $116 de sus notas de crédito." in pg.locator(".card [role='status']").first.inner_text(), [q, pg.locator(".card [role='status']").first.inner_text()])
    subir([zip_de("la nota que llegó después.zip", {"43.xml": xml(43, REFA, "2026-06-01", 50, "DEVOLUCION", tipo="E", baja=42)})]); caja = pg.get_by_label("Facturas por meter"); caso("la que llega después se avisa en la bandeja", "1 nota de crédito por restar a facturas que ya están" in caja.inner_text(), caja.inner_text()); pest().click(); pg.wait_for_timeout(500)
    caja = pg.get_by_label("Notas de crédito por restar"); caso("y se dice a cuál factura le baja", "REFACCIONES DE PRUEBA: le baja a la del 8 may 2026 por $1,000" in caja.inner_text() and "$50" in caja.inner_text(), caja.inner_text()); foto("11-nota-que-llego-despues")
    caja.get_by_role("button", name="Restar la nota").click(); pg.wait_for_timeout(900); w = pg.evaluate(CUENTAS); caso("al restarla bajan el gasto y su deuda, y no se vuelve a ofrecer", [w["costo"], w["sale"], w["debe"]] == [r2(q["costo"] - 50), q["sale"], r2(q["debe"] - 50)] and caja.count() == 0, [w, texto()[:500]])
    ir("contabilidad"); pg.locator(".tab-pill", has_text="Egresos").first.click(); pg.wait_for_timeout(600); tx = texto(); caso("en Egresos se ve cuánto era cada factura y qué le bajó", "La factura era de $1,160; su nota de crédito le bajó $116" in tx and "La factura era de $1,000; su nota de crédito le bajó $50" in tx, tx[:900]); foto("12-egresos-con-su-nota")
    ok = subio(); pg.reload(); pg.wait_for_selector("#root > *", state="attached"); pg.wait_for_timeout(3500); caso("al recargar, igual, y la nube no rechazó nada", ok and pg.evaluate(CUENTAS) == w and not nube.rechazos and not nube.ocupados, [pg.evaluate(CUENTAS), nube.detalle[:3], nube.ocupados[:3]]); pg.context.close()

    # ── CUATROCIENTAS FACTURAS: que no se trabe ──
    n2 = N.Nube([ADM], inicio=None); rancho(n2.t); quien = {"id": ADM["id"], "nombre": ADM["nombre"], "rol": "superadmin"}
    ev = lambda i, tipo, datos, cuando: {"id": i, "tipo": tipo, "fecha": "2026-12-01", "estado": "vigente", "actualizado": V, "datos": {"id": i, "tipo": tipo, "estado": "vigente", "fecha": "2026-12-01", "cuando": cuando, "capturado": cuando, "quien": quien, "datos": datos, **E}}
    todos = []
    for i in range(400):
        q = i % 60; cfdi = {"uuid": U(5000 + i), "tipo": "ingreso", "clase": "cfdi_gasto", "fecha": f"2026-{1 + i % 11:02d}-{1 + i % 27:02d}", "serie": "", "folio": str(i), "total": 100 + i, "subtotal": 100 + i, "iva": 0, "moneda": "MXN", "metodoPago": "PPD" if i % 7 == 0 else "PUE", "formaPago": "03", "emisor": {"rfc": f"PIV0101{q:02d}AA1", "nombre": f"PROVEEDOR INVENTADO {q:02d}"}, "receptor": {"rfc": RANCHO, "nombre": "TITULAR DE PRUEBA"}, "concepto": f"COSA DE PRUEBA {i % 9}"}
        todos += [ev(f"doc-{i}", "doc_recibido", {"huella": f"h{i}", "nombre": f"{i}.xml", "formato": "xml", "bytes": 900, "lote": "L1"}, "2026-12-01T18:00:00.000Z"), ev(f"lei-{i}", "doc_leido", {"docId": f"doc-{i}", "estado": "propuesto", "clase": "cfdi_gasto", "resumen": "Factura", "uuid": cfdi["uuid"], "cfdi": cfdi, "n": {"historico": 1}}, "2026-12-01T18:01:00.000Z")]
    n2.t["eventos"] = {x["id"]: x for x in todos}; pg = aparato(n2); pest = lambda: pg.locator(".tab-pill", has_text="Facturas").first; meter = pg.locator(".captura-pie .btn-accent")
    pg.evaluate("p => window.__agroIr(p)", "importar"); pg.wait_for_timeout(1500); ayudas(); total = sum(100 + i for i in range(400)); caso("400 facturas de 60 proveedores: la bandeja las cuenta", f"400 facturas por meter · ${total:,} · 60 proveedores" in pg.get_by_label("Facturas por meter").inner_text().replace("\n", " "), texto()[:700])
    t0 = time.time(); pest().click(); pg.wait_for_selector(".captura-pie"); abre = time.time() - t0; caso("la pestaña abre sin trabarse, con los primeros proveedores y los demás a un toque", abre < 4 and pg.get_by_role("button", name="Ver los 48 que faltan").count() == 1, [abre, texto()[:300]])
    pg.get_by_role("button", name="Ver los 48 que faltan").click(); pg.wait_for_timeout(500); menus = pg.get_by_label("Para qué fue lo de"); t0 = time.time(); menus.nth(30).select_option(value="general"); pg.wait_for_function("() => /^Meter/.test(document.querySelector('.captura-pie .btn-accent').innerText)"); uno = time.time() - t0
    caso("contestar un menú, con los 60 a la vista, no se siente", menus.count() == 60 and uno < 1.5, [menus.count(), uno]); tiempos = pg.evaluate("""async () => { const l = [...document.querySelectorAll('select[aria-label^="Para qué fue lo de"]')], pon = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set, t0 = performance.now();
        for (const s of l) { pon.call(s, 'cultivo:Ajo'); s.dispatchEvent(new Event('change', { bubbles: true })); await new Promise(r => setTimeout(r, 0)); } const a = performance.now() - t0; for (const s of document.querySelectorAll('select[aria-label^="¿Ya se pagaron"]')) { pon.call(s, 'si'); s.dispatchEvent(new Event('change', { bubbles: true })); await new Promise(r => setTimeout(r, 0)); } return a / l.length; }"""); pg.wait_for_timeout(500)
    caso("contestar los 60 tampoco", tiempos < 250 and meter.inner_text() == f"Meter 400 facturas (${total:,})", [tiempos, meter.inner_text()]); t0 = time.time(); meter.click(); pg.wait_for_function("() => document.body.innerText.includes('Quedaron 400 facturas')", timeout=60000); mete = time.time() - t0
    c = pg.evaluate(CUENTAS); caso("y las 400 entran de un toque", mete < 15 and c["gastos"] == 400 and c["costo"] == total and c["sale"] == total, [mete, c]); print(f"      (abrir {abre:.2f} s · un menú {uno:.2f} s · cada menú de corrido {tiempos:.0f} ms · meter 400 {mete:.2f} s)", flush=True)
    ok = subio(pg, 240); caso("las 400 suben a la nube", ok and len(n2.t.get("egresos", {})) == 400 and not n2.rechazos and not n2.ocupados, [len(n2.t.get("egresos", {})), n2.detalle[:3]])
    # Y un ZIP de verdad con 200 más: se lee entero, y la pantalla nunca se queda pasmada.
    pg.evaluate("() => { window.__largas = []; new PerformanceObserver(l => window.__largas.push(...l.getEntries().map(e => Math.round(e.duration)))).observe({ type: 'longtask' }); }"); t0 = time.time()
    subir([zip_de("doscientas.zip", {f"m{i}.xml": xml(8000 + i, (f"PIV0202{i % 20:02d}BB2", f"OTRO PROVEEDOR {i % 20:02d}"), f"2026-{1 + i % 11:02d}-15", 50 + i, iva=6.9) for i in range(200)})]); lee = time.time() - t0; larga = pg.evaluate("() => Math.max(0, ...window.__largas)")
    caso("un ZIP con 200 facturas se lee entero sin trabar la pantalla", "200 facturas por meter" in pg.get_by_label("Facturas por meter").inner_text() and larga < 2500, [lee, larga, texto()[:300]]); print(f"      (leer 200: {lee:.1f} s; lo más que se quedó ocupada la pantalla: {larga} ms)", flush=True)
    caso("ninguna pantalla tronó", not errs, errs[:3]); b.close()
print(f"\n{sum(res)} de {len(res)}"); sys.exit(0 if all(res) else 1)

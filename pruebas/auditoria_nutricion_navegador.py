"""AUDITORÍA FUNCIONAL · LA NUTRICIÓN DEL CULTIVO (Fito, 8 dic). Las unidades salen de las aplicaciones registradas cuando
se sabe qué trae cada producto (lo que no se sabe no cuenta y se dice); la meta y el análisis de suelo dan lo que falta;
la orden de la semana multiplica dosis por hectáreas y saca la lista de compra en bultos, sin precios. Con cuentas,
390 px, nube de imitación, recarga y otro perfil.
Uso:  VITE_SUPABASE_URL=http://localhost:5199 VITE_SUPABASE_ANON_KEY=prueba npx vite --port 5174 &
      python3 pruebas/auditoria_nutricion_navegador.py"""
import os, pathlib, re, sys
sys.path.insert(0, str(pathlib.Path(__file__).parent / "apoyo")); import nube_entera as N
from playwright.sync_api import sync_playwright
URL = "http://localhost:" + os.environ.get("PUERTO", "5174") + "/"; HOY = "2026-12-08"
res = []
def caso(n, ok, det=""): res.append(bool(ok)); print(("PASA  " if ok else "FALLA ") + n + (" — " + str(det)[:700] if det and not ok else ""), flush=True)
ADM = N.cuenta(1, "admin@prueba.invalid", "ADMIN DE PRUEBA", "superadmin"); AGR = N.cuenta(2, "agronomo@prueba.invalid", "AGRÓNOMO DE PRUEBA", "agronomo"); DUE = N.cuenta(3, "direccion@prueba.invalid", "DIRECCIÓN DE PRUEBA", "dueno")
nube = N.Nube([ADM, AGR, DUE]); E = {"_espacio": "localhost"}; V = "2026-11-01T00:00:00Z"; t = nube.t
t["ranchos"] = {"r1": {"id": "r1", "nombre": "RANCHO INVENTADO", "datos": E, "actualizado": V}}
t["parcelas"] = {p: {"id": p, "nombre": n, "rancho_id": "r1", "cultivo": "Ajo", "datos": ({"hectareas": h, **E} if h else E), "actualizado": V} for p, n, h in (("p1", "PARCELA UNO", 4), ("p2", "PARCELA DOS", 11), ("p3", "PARCELA SIN MEDIR", 0), ("p4", "LOTE NUEVO", 0))}
t["inventario"] = {"i-fosfo": {"id": "i-fosfo", "nombre": "FOSFONITRATO", "cat": "nutricion", "unidad": "kg", "existencia": 120, "costo_unit": 18, "minimo": 0, "datos": {"emoji": "📦", **E}, "actualizado": V},
                   "i-fungi": {"id": "i-fungi", "nombre": "FUNGICIDA INVENTADO", "cat": "agroquimico", "unidad": "L", "existencia": 5, "costo_unit": 200, "minimo": 0, "datos": {"emoji": "📦", **E}, "actualizado": V}}
def ap(i, dia, productos, tipo="Fertirriego", parcela="p1"):
    k = f"ap17630000000{i:02d}ab1234"; return k, {"id": k, "parcela_id": parcela, "fecha": dia, "tipo": tipo, "datos": {"parcelaId": parcela, "superficie": 4, "productos": productos, **E}, "actualizado": V}
fosfo = lambda dosis: {"insumoId": "i-fosfo", "nombre": "FOSFONITRATO", "dosis": dosis, "unidad": "kg/ha", "total": dosis * 4}
t["aplicaciones"] = dict([ap(1, "2026-11-10", [fosfo(20), {"nombre": "Nitrato de calcio", "dosis": 15, "unidad": "kg/ha", "total": 60}]),
                          ap(2, "2026-11-24", [fosfo(25), {"insumoId": "i-fungi", "nombre": "FUNGICIDA INVENTADO", "dosis": 1, "unidad": "L/ha", "total": 4}])])
ir = lambda pg, p: (pg.evaluate("p => window.__agroIr(p)", "home"), pg.wait_for_timeout(250), pg.evaluate("p => window.__agroIr(p)", p), pg.wait_for_timeout(900))
tab = lambda pg, n: (pg.locator(".tab-pill", has_text=n).first.click(), pg.wait_for_timeout(400))
ev = lambda tipo: [(r.get("datos") or {}).get("datos") or {} for r in t.get("eventos", {}).values() if r.get("tipo") == tipo and r.get("estado") == "vigente"]
def cierra_tutorial(pg):
    if pg.locator(".card.tutorial").count(): pg.locator(".card.tutorial").get_by_role("button", name="Ocultar las ayudas").click(); pg.wait_for_timeout(300)
fila = lambda pg, parcela, nutriente: [c.strip() for c in pg.locator(f'[aria-label="Nutrición de {parcela}"] > table tbody tr', has=pg.locator("td b", has_text=nutriente)).first.locator("td").all_inner_texts()]

# El archivo histórico del clima, de imitación (ninguna prueba toca el servicio real).
pedidos_hist = []
def historico(route):
    import json as _j, urllib.parse as _u, datetime as _d
    q = _u.parse_qs(_u.urlparse(route.request.url).query); pedidos_hist.append(q)
    d0 = _d.date.fromisoformat(q["start_date"][0]); d1 = _d.date.fromisoformat(q["end_date"][0]); dias = [(d0 + _d.timedelta(days=i)).isoformat() for i in range((d1 - d0).days + 1)]
    route.fulfill(status=200, content_type="application/json", headers={"Access-Control-Allow-Origin": "*"}, body=_j.dumps({"daily": {"time": dias, "temperature_2m_max": [24] * len(dias), "temperature_2m_min": [-2 if x == "2024-09-19" else 9 for x in dias],
        "precipitation_sum": [15 if x == "2024-09-19" else 0 for x in dias], "relative_humidity_2m_mean": [45] * len(dias), "wind_speed_10m_max": [11] * len(dias)}}))

with sync_playwright() as p:
    b = p.chromium.launch(); errs = []
    def aparato(cuenta):
        ctx = b.new_context(viewport={"width": 390, "height": 820}, timezone_id="America/Mexico_City", service_workers="block")
        ctx.route("**/*", lambda r: r.continue_() if "localhost" in r.request.url else r.abort()); ctx.route(N.NUBE + "/**", nube); ctx.route("https://archive-api.open-meteo.com/**", historico)
        pg = ctx.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.clock.install(time=f"{HOY}T09:00:00-06:00"); pg.goto(URL); pg.wait_for_selector("#root > *", state="attached"); pg.wait_for_timeout(1500)
        pg.get_by_placeholder("Tu correo o tu PIN").fill(cuenta["correo"]); pg.get_by_placeholder("Contraseña", exact=True).fill("contrasena-larga-1"); pg.get_by_role("button", name="Entrar").click()
        for _ in range(30):
            pg.wait_for_timeout(300)
            if pg.locator(".login-bg").count() == 0: break
        pg.wait_for_timeout(3000); return pg

    F = aparato(AGR); ir(F, "nutricion"); cierra_tutorial(F)
    tx = F.locator('[aria-label="Productos por decir"]').inner_text()
    caso("con aplicaciones pero sin saber qué trae cada producto, lo dice y no cuenta nada (ni pregunta por el fungicida)", "De 2 productos no se sabe qué traen" in tx and "FUNGICIDA" not in tx and fila(F, "PARCELA UNO", "N")[3] == "0", (tx, fila(F, "PARCELA UNO", "N")))
    tab(F, "Productos")
    c = F.locator('[aria-label="Falta FOSFONITRATO"]')
    caso("propone lo de la bitácora de 2024 y pide confirmarlo con la etiqueta", "N 31% · P₂O₅ 4%" in c.inner_text() and "Confírmalo con la etiqueta" in c.inner_text(), c.inner_text())
    c.get_by_role("button", name="Sí, trae eso").click(); F.wait_for_timeout(600)
    F.locator('[aria-label="Falta Nitrato de calcio"]').get_by_role("button", name="Decir lo que trae").click(); F.wait_for_timeout(300)
    F.get_by_label("Por ciento de Nitrógeno").fill("150"); F.get_by_role("button", name="Guardar producto").click(); F.wait_for_timeout(300)
    caso("un por ciento imposible no se guarda", "va de 0 a 100" in F.locator("[role=alert]").inner_text() and len(ev("nutri_composicion")) == 1, F.locator("[role=alert]").inner_text())
    F.get_by_label("Por ciento de Nitrógeno").fill("15.5"); F.get_by_role("button", name="25", exact=True).click(); F.get_by_role("button", name="Guardar producto").click(); F.wait_for_timeout(700)
    caso("los dos productos quedan con lo que traen, a nombre de quien lo dijo", len(ev("nutri_composicion")) == 2 and "lo dijo AGRÓNOMO DE PRUEBA" in F.locator('[aria-label="Producto Nitrato de calcio"]').inner_text() and "bulto de 25 kg" in F.locator('[aria-label="Producto Nitrato de calcio"]').inner_text())
    tab(F, "Lo que llevo"); n_ = fila(F, "PARCELA UNO", "N"); p_ = fila(F, "PARCELA UNO", "P₂O₅")
    F.locator('[aria-label="Nutrición de PARCELA UNO"] summary').click(); F.wait_for_timeout(200)
    clases = [c.strip() for c in F.locator('[aria-label="Nutrición de PARCELA UNO"] [aria-label="Por clase de aplicación"] tbody tr').first.locator("td").all_inner_texts()]
    # N: fosfonitrato (20 + 25) × 31 % = 13.95 → 14 (redondeo); nitrato de calcio 15 × 15.5 % = 2.325 → total 16.3 por ha
    caso("ya cuenta lo aplicado ANTES de decirlo: 16.3 de nitrógeno y 1.8 de fósforo por hectárea, todo en fertirriego", n_[3] == "16.3" and p_[3] == "1.8" and n_[4] == "sin meta" and clases == ["N", "0", "16.3", "0"], (n_, p_))
    caso("y ya no hay productos por decir", F.locator('[aria-label="Productos por decir"]').count() == 0)
    c = F.locator('[aria-label="Nutrición de PARCELA UNO"]'); c.get_by_role("button", name="Poner la meta").click(); F.wait_for_timeout(300)
    F.get_by_label("Meta de Nitrógeno").fill("260"); F.get_by_label("Meta de Fósforo").fill("250"); F.get_by_role("button", name="Guardar la meta").click(); F.wait_for_timeout(300)
    caso("la meta sin decir de dónde salió no se guarda", "de dónde salió la meta" in F.locator("[role=alert]").inner_text() and not ev("nutri_meta"))
    F.get_by_label("De dónde salió la meta").select_option("laboratorio"); F.get_by_role("button", name="Guardar la meta").click(); F.wait_for_timeout(700)
    n_ = fila(F, "PARCELA UNO", "N")
    caso("con la meta dice lo que falta: 260 − 16.3 = 243.7", n_[1] == "260" and n_[4] == "243.7", n_)
    tab(F, "Análisis"); F.get_by_role("button", name="+ Análisis").click(); F.wait_for_timeout(300)
    F.get_by_label("Parcela del análisis").select_option("p1"); F.get_by_label("Fecha de la muestra").fill("2026-09-01"); F.get_by_label("Laboratorio").fill("LABORATORIO INVENTADO")
    F.get_by_label("ppm de Nitrógeno").fill("156"); F.get_by_label("Disponible de Nitrógeno").fill("31.2"); F.get_by_role("button", name="Guardar análisis").click(); F.wait_for_timeout(700)
    tab(F, "Lo que llevo"); n_ = fila(F, "PARCELA UNO", "N")
    caso("el análisis de suelo se resta de la meta: 260 − 31.2 − 16.3 = 212.5", n_[2] == "31.2" and n_[4] == "212.5", n_)

    tab(F, "Orden de la semana")
    for nombre in ("PARCELA UNO", "PARCELA DOS", "PARCELA SIN MEDIR"): F.locator('[aria-label="Orden nueva"] label', has_text=nombre).locator("input").check()
    F.get_by_label("Producto de la orden").select_option("i-fosfo"); F.get_by_label("Dosis por hectárea").fill("20"); F.get_by_role("button", name="Agregar a la orden").click(); F.wait_for_timeout(300)
    F.get_by_label("Nombre del producto").fill("Nitrato de calcio"); F.get_by_label("Dosis por hectárea").fill("15"); F.get_by_role("button", name="Agregar a la orden").click(); F.wait_for_timeout(300)
    tx = F.locator('[aria-label="Renglones de la orden"]').inner_text()
    caso("cada renglón sale con su total: 20 × 11 = 220 kg; sin hectáreas «no se sabe»; y dice lo que recibe cada parcela", "220 kg" in tx and "80 kg" in tx and "no se sabe" in tx and "PARCELA DOS recibe por ha: N 8.5" in tx, tx)
    F.get_by_role("button", name="Guardar la orden").click(); F.wait_for_timeout(900)
    o = F.locator('[aria-label^="Orden del"]').first; tx = o.inner_text()
    # Fosfonitrato: 80 + 220 = 300, hay 120 → faltan 180 (sin bulto dicho: en kilos). Nitrato de calcio: 60 + 165 = 225 → 9 bultos de 25.
    caso("la lista de compra resta lo que hay en el almacén: fosfonitrato 300 − 120 = 180 kg; nitrato de calcio, 9 bultos de 25 kg", "se ocupan 300 kg · hay 120" in tx and "180 kg" in tx and "9 bultos de 25 kg" in tx and "no está en el almacén" in tx, tx)
    caso("y avisa de la parcela sin hectáreas", "Sin contar PARCELA SIN MEDIR" in tx, tx)
    o.get_by_role("button", name="Copiar el pedido (sin precios)").click(); F.wait_for_timeout(300)
    ped = F.locator('[aria-label="Pedido para mandar"]').inner_text()
    caso("el pedido para mandar no lleva precios", "Nitrato de calcio: 9 bulto(s) de 25 kg" in ped and "$" not in ped and "18" not in ped.replace("180", ""), ped)
    caso("la orden guarda sólo parcela, producto y dosis: lo calculado no", ev("nutri_orden") and set(ev("nutri_orden")[0]["renglones"][0]) == {"parcelaId", "insumoId", "nombre", "dosis", "unidad"}, ev("nutri_orden"))
    for _ in range(40):
        F.wait_for_timeout(500)
        if len(t.get("eventos", {})) >= 5: break
    caso("todo subió: dos productos, la meta, el análisis y la orden", sorted(r.get("tipo") for r in t.get("eventos", {}).values() if str(r.get("tipo")).startswith("nutri_")) == ["nutri_analisis", "nutri_composicion", "nutri_composicion", "nutri_meta", "nutri_orden"], [r.get("tipo") for r in t.get("eventos", {}).values()])

    # ── MI BITÁCORA DE EXCEL: se sube, se revisa y se guarda; no duplica; se copia a la orden; se quita con su porqué ──
    import tempfile, openpyxl
    wb = openpyxl.Workbook(); h = wb.active; h.title = "UNO"
    for renglon in ([ "NUTRICION EN CULTIVO" ],
                 [None, "No. De semana", "DATOS ESPECIFICOS", None, "Producto", "Fosfonitrato", None, "N. Calcio", None, "MKP", None, "Bases", None, None],
                 [None, None, None, None, "Elemento", "N", "P2O5", "N", "Ca", "P2O5", "K2O", "N", "P2O5", "S"],
                 [None, None, "FECHA", "HORASDE RIEGO", "Formula", 31, 4, 15.5, 19, 52, 34, 18, 46, None],
                 ["BITACORA", 38, __import__("datetime").date(2024, 9, 18), 6, None, 20, None, 20, None, None, None, 21, None, 24],
                 [None, 40, __import__("datetime").date(2024, 10, 7), 6, None, 30, None, None, None, 20, None, None, None, None],
                 [None, 41, "sin fecha", 6, None, 10],
                 [None, "TOTAL DE PRODUCTO UTILIZADO", None, None, None, 999]): h.append(renglon)
    wb.create_sheet("NOTAS").append(["esto no es una bitácora"])
    archivo = os.path.join(tempfile.mkdtemp(), "bitacora-inventada.xlsx"); wb.save(archivo)
    subir = lambda: (F.locator('input[aria-label="Archivo de la bitácora"]').set_input_files(archivo), F.wait_for_timeout(1500))
    ir(F, "nutricion"); tab(F, "Mi bitácora")
    caso("«Mi bitácora» empieza vacía y dice para qué sirve", "Todavía no hay nada de tu bitácora" in F.locator(".section-pad").last.inner_text())
    subir(); hoja = F.locator('[aria-label="Hoja UNO"]'); th = hoja.inner_text() if hoja.count() else ""
    caso("al subir el Excel enseña lo que entendió: 2 fechas, sus productos con lo que traen, y nada guardado todavía", hoja.count() == 1 and "2 fechas con fertilizante, del 2024-09-18 al 2024-10-07" in th and "Fosfonitrato (N 31% · P₂O₅ 4%)" in th and not ev("nutri_bitacora"), th[:300])
    caso("dice lo que NO importa: el bloque «Bases», el renglón sin fecha y la hoja que no es bitácora", "No se importa: el bloque «Bases»" in th and "1 renglón(es) sin fecha" in th and "«NOTAS»" in F.locator(".section-pad").last.inner_text(), th[-300:])
    caso("propone la parcela por el nombre de la hoja y el ciclo por la fecha, y se pueden cambiar", hoja.get_by_label("Parcela de la hoja UNO").input_value() == "p1" and hoja.get_by_label("Ciclo de la hoja UNO").input_value() == "2024-25")
    hoja.get_by_label("Parcela de la hoja UNO").select_option(""); hoja.get_by_role("button", name="Guardar las 2 fechas").click(); F.wait_for_timeout(400)
    caso("sin decir de qué parcela es, no se guarda", "Falta decir de qué parcela" in F.locator("[role=alert]").first.inner_text() and not ev("nutri_bitacora"))
    hoja.get_by_label("Parcela de la hoja UNO").select_option("p1"); hoja.get_by_role("button", name="Guardar las 2 fechas").click(); F.wait_for_timeout(2500)
    bt = ev("nutri_bitacora")
    caso("al guardar quedan sus 2 fechas en la nube, en kilos por hectárea, con su archivo y su hoja, y la pantalla lo dice", len(bt) == 2 and all(x.get("parcelaId") == "p1" and x.get("ciclo") == "2024-25" and x.get("hoja") == "UNO" and x.get("archivo") == "bitacora-inventada.xlsx" for x in bt) and sorted(x["dia"] for x in bt) == ["2024-09-18", "2024-10-07"] and "Se guardaron 2 fechas" in F.locator("[role=status]").first.inner_text(), bt)
    tarjeta = F.locator('[aria-label="Bitácora de PARCELA UNO 2024-25"]'); un = lambda: [c.strip() for c in tarjeta.locator('table[aria-label="Unidades por hectárea del ciclo"] tbody td').all_inner_texts()]
    caso("el ciclo sale con sus unidades por hectárea: el fosfonitrato ya cuenta (el artículo del almacén ya dijo qué trae); lo demás todavía no", tarjeta.count() == 1 and un()[0] == "15.5" and un()[3] == "0" and "N. Calcio todavía no cuenta" in tarjeta.inner_text() and "MKP todavía no cuenta" in tarjeta.inner_text(), [tarjeta.count() and un(), tarjeta.count() and tarjeta.inner_text()[:400]])
    caso("y ofrece confirmar lo que el archivo dice que traen", "Tu archivo dice: N 15.5% · Ca 19%" in tarjeta.inner_text())
    tarjeta.get_by_label("Confirmar lo que trae N. Calcio").click(); F.wait_for_timeout(700); tarjeta.get_by_label("Confirmar lo que trae MKP").click(); F.wait_for_timeout(700)
    caso("al confirmarlos ya cuentan: N 18.6, P₂O₅ 12.4, K₂O 6.8, Ca 3.8 por hectárea", un()[:4] == ["18.6", "12.4", "6.8", "3.8"], un())
    caso("lo de 2024 no se mezcla con lo que se lleva este ciclo", (tab(F, "Lo que llevo") or True) and fila(F, "PARCELA UNO", "N")[4] == "212.5", fila(F, "PARCELA UNO", "N"))
    tab(F, "Mi bitácora"); subir(); F.locator('[aria-label="Hoja UNO"]').get_by_role("button", name="Guardar las 2 fechas").click(); F.wait_for_timeout(600)
    caso("subir el mismo archivo otra vez no duplica nada, y lo dice", "ya estaban guardadas" in F.locator("[role=alert]").first.inner_text() and len(ev("nutri_bitacora")) == 2, F.locator("[role=alert]").first.inner_text())
    F.locator('[aria-label="Hoja UNO"]').get_by_role("button", name="No guardar").click(); F.wait_for_timeout(300)
    tarjeta.locator("summary", has_text="Fecha por fecha").click(); F.wait_for_timeout(200); tarjeta.get_by_label("Usar lo del 2024-09-18 como orden").click(); F.wait_for_timeout(600)
    rg = F.locator('[aria-label="Renglones de la orden"]').inner_text() if F.locator('[aria-label="Renglones de la orden"]').count() else ""
    caso("una fecha de la bitácora se copia a la orden nueva (20 kg/ha × 4 ha = 80 kg) para revisarla; no se guarda sola", "PARCELA UNO · Fosfonitrato" in rg and "80 kg" in rg and "N. Calcio" in rg and "Se copió lo del 18 sep 2024" in F.locator("[role=status]").first.inner_text(), rg[:300])
    n_ord = len(ev("nutri_orden")); tab(F, "Mi bitácora")
    tarjeta.get_by_label("Quitar la bitácora de PARCELA UNO 2024-25").click(); F.wait_for_timeout(400)
    F.locator(".dialogo-app").get_by_label("Tu respuesta").fill("ERA DE OTRA PARCELA"); F.locator(".dialogo-app").get_by_role("button", name="Guardar respuesta").click(); F.wait_for_timeout(2500)
    ret = ev("nutri_bitacora_retiro")
    caso("quitar un ciclo pide el porqué y queda como un hecho nuevo (el agrónomo no corrige hechos): deja de verse, nada se borra y sube", tarjeta.count() == 0 and len(ret) == 1 and ret[0].get("motivo") == "ERA DE OTRA PARCELA" and len(ev("nutri_bitacora")) == 2 and len(ev("nutri_orden")) == n_ord, [tarjeta.count(), ret])
    subir(); F.locator('[aria-label="Hoja UNO"]').get_by_role("button", name="Guardar las 2 fechas").click(); F.wait_for_timeout(2500)
    caso("ya quitado, se puede volver a subir y vuelve a verse", len(ev("nutri_bitacora")) == 4 and tarjeta.count() == 1 and un()[0] == "18.6", [len(ev("nutri_bitacora")), tarjeta.count()])
    # Una parcela de la orden sin hectáreas (así están todas en producción): se le ponen ahí mismo.
    tab(F, "Orden de la semana")
    F.locator('[aria-label="Orden nueva"] label', has_text="PARCELA SIN MEDIR").locator("input").check(); F.get_by_label("Nombre del producto").fill("Fosfonitrato"); F.get_by_label("Dosis por hectárea").fill("10"); F.get_by_role("button", name="Agregar a la orden").click(); F.wait_for_timeout(400)
    falta = F.locator('[aria-label="Faltan las hectáreas de PARCELA SIN MEDIR"]')
    caso("en la orden, a la parcela sin hectáreas se le piden ahí mismo", falta.count() == 1 and "no se sabe" in F.locator('[aria-label="Renglones de la orden"]').inner_text())
    falta.get_by_role("button", name="Poner").click(); F.wait_for_timeout(300)
    caso("en blanco no se guarda", "más de cero" in F.locator("[role=alert]").first.inner_text())
    falta.locator("input").fill("5"); falta.get_by_role("button", name="Poner").click(); F.wait_for_timeout(2500)
    rg = F.locator('[aria-label="Renglones de la orden"]').inner_text()
    caso("al ponerlas (5 ha) sale el total (10 kg/ha × 5 ha = 50 kg), ya no se piden, y suben a la parcela", "50 kg" in rg and F.locator('[aria-label="Faltan las hectáreas de PARCELA SIN MEDIR"]').count() == 0 and float((t["parcelas"]["p3"].get("datos") or {}).get("hectareas") or t["parcelas"]["p3"].get("hectareas") or 0) == 5, [rg[-200:], t["parcelas"]["p3"]])
    F.get_by_role("button", name="Guardar la orden").click(); F.wait_for_timeout(1200)
    nueva = F.locator('[aria-label^="Orden del"]').first; antes = nueva.inner_text()
    nueva.get_by_label("N. Calcio: bulto de 25 kg").click(); F.wait_for_timeout(900)
    caso("en la lista de compra, de un producto sin bulto dicho se toca 25 o 50 kg ahí mismo y ya sale en bultos (80 kg = 4 de 25)", "bulto de" in antes and "4 bultos de 25 kg" in F.locator('[aria-label^="Orden del"]').first.inner_text() and any(c.get("nombre") == "N. Calcio" and c.get("bultoKg") == 25 and c.get("composicion", {}).get("N") == 15.5 for c in ev("nutri_composicion")), F.locator('[aria-label^="Orden del"]').first.inner_text()[-400:])
    # EL CLIMA DE ENTONCES: para las fechas del ciclo ya subido.
    tab(F, "Mi bitácora"); tarjeta = F.locator('[aria-label^="Bitácora de PARCELA UNO"]').first; cl = tarjeta.locator('[aria-label="Clima de ese ciclo"]')
    cl.get_by_role("button", name="Ver cómo estuvo el clima en esas fechas").click(); F.wait_for_timeout(1200)
    caso("sin el rancho ubicado no se pide el clima de entonces a ciegas, y dice qué falta", not pedidos_hist and "falta ubicar el rancho" in cl.inner_text(), cl.inner_text()[:300])
    r1 = t["ranchos"]["r1"]; r1["datos"] = {**(r1.get("datos") or {}), "lat": 23.0, "lng": -102.9}; r1["actualizado"] = "2026-12-08T18:00:00Z"
    F.reload(); F.wait_for_selector("#root > *", state="attached"); F.wait_for_timeout(3500); ir(F, "nutricion"); tab(F, "Mi bitácora")
    tarjeta = F.locator('[aria-label^="Bitácora de PARCELA UNO"]').first; cl = tarjeta.locator('[aria-label="Clima de ese ciclo"]')
    cl.get_by_role("button", name="Ver cómo estuvo el clima en esas fechas").click(); F.wait_for_timeout(1500); tc = cl.inner_text()
    caso("ya ubicado, trae el clima de esas fechas de ese lugar y lo resume: lluvia, heladas, y dice que es una estimación", len(pedidos_hist) == 1 and pedidos_hist[0]["latitude"] == ["23"] and pedidos_hist[0]["start_date"] == ["2024-09-18"] and "15 mm de lluvia en 1 día" in tc and "1 día con helada" in tc and "no una estación del rancho" in tc, [pedidos_hist[:1], tc[:400]])
    tarjeta.locator("summary", has_text="Fecha por fecha").click(); F.wait_for_timeout(300)
    d18 = tarjeta.get_by_label("Clima del 2024-09-18").inner_text()
    caso("y en cada fecha regada dice cómo estuvo ese día y lo que pasó en los tres siguientes (llovió 15 mm y heló)", "9° a 24°" in d18 and "sin lluvia" in d18 and "llovió 15 mm" in d18 and "heló" in d18, d18)
    caso("ver el clima no guardó ni subió nada", not nube.rechazos and not [1 for r in t.get("eventos", {}).values() if "clima" in str(r.get("tipo"))])
    # LA ORDEN SEMANAL DE EXCEL: un cuadro por parcela. Se lee, se dice de qué parcela es cada uno y pasa a la orden.
    wo = openpyxl.Workbook(); ho = wo.active; ho.title = "sem. 1"; N_ = None
    for renglon in ([N_, "REGISTRO", "ORDENES DE FERTIRRIEGO"],
                    [N_, N_, N_, N_, N_, "Fertiliriego  en el cultivo:", N_, "AJO", N_, "Superficie en Ha:", 6, N_, "Fertiliriego  en el cultivo:", N_, N_, N_, "Superficie en Ha:", 3],
                    [N_, N_, "NUMERO DE SEMANA:", 1, N_, "Parcela:", "LOTE NUEVO", "Fecha:", __import__("datetime").date(2026, 12, 7), N_, N_, N_, "Parcela:", "LA DE ALLA(2)", "Fecha:", __import__("datetime").date(2026, 12, 7)],
                    ["X", N_, N_, N_, N_, "Fertilizantes:", "Dosis kg/ha", "Fertilizante total:", "Productos Extras:", "Dosis/ha: Lt o Kg", "Producto total", N_, "Fertilizantes:", "Dosis kg/ha", "Fertilizante total:", "Productos Extras:", "Dosis/ha", "Producto total"],
                    ["Fertilizantes:", "necesario", "stock", "total", N_, "Fosfonitrato", 20, 120, "BIOLOGICO INVENTADO", 3, 0, N_, "Fosfonitrato", 10, 30],
                    ["Fosfonitrato", 999, N_, 999, N_, "MKP", N_, 0, N_, N_, 0, N_, "MKP", 0, 0],
                    ["MKP", 0, N_, 0, N_, "N. Calcio", 15, 90]): ho.append(renglon)
    archivo_o = os.path.join(tempfile.mkdtemp(), "orden-inventada.xlsx"); wo.save(archivo_o)
    tab(F, "Orden de la semana"); n_ord = len(ev("nutri_orden"))
    F.locator('input[aria-label="Archivo de la orden"]').set_input_files(archivo_o); F.wait_for_timeout(1500)
    xl = F.locator('[aria-label="Orden de Excel sem. 1"]'); tx = xl.inner_text() if xl.count() else ""
    caso("al subir la orden de Excel enseña sus dos cuadros con sus dosis, y nada guardado todavía", xl.count() == 1 and "2 cuadros con dosis" in tx and "LOTE NUEVO" in tx and "LA DE ALLA(2)" in tx and "20 kg/ha" in tx and "999" not in tx and len(ev("nutri_orden")) == n_ord, tx[:500])
    caso("propone la parcela que se llama igual y no adivina la otra", xl.get_by_label("Parcela del cuadro LOTE NUEVO").input_value() == "p4" and xl.get_by_label("Parcela del cuadro LA DE ALLA(2)").input_value() == "")
    caso("ofrece poner las hectáreas de la hoja a la parcela que no las tiene (6 ha), y sólo a ésa", "LOTE NUEVO 6 ha" in tx and xl.get_by_label("Poner las hectáreas de mi hoja").is_checked())
    xl.get_by_label("En qué se mide BIOLOGICO INVENTADO").select_option("L/ha")
    xl.get_by_role("button", name="Pasar a la orden").click(); F.wait_for_timeout(2500)
    rg = F.locator('[aria-label="Renglones de la orden"]').inner_text()
    caso("pasa a la orden nueva lo del cuadro con parcela (con su total: 20 kg/ha × 6 ha = 120 kg), el extra al que se le dijo litros, y dice lo que no pasó", "LOTE NUEVO · Fosfonitrato" in rg and "120 kg" in rg and "LOTE NUEVO · N. Calcio" in rg and "BIOLOGICO INVENTADO" in rg and "LA DE ALLA" in F.locator("[role=status]").first.inner_text(), [rg[:400], F.locator("[role=status]").all_inner_texts()])
    caso("las hectáreas de la hoja quedaron en la parcela y subieron", float((t["parcelas"]["p4"].get("datos") or {}).get("hectareas") or t["parcelas"]["p4"].get("hectareas") or 0) == 6, t["parcelas"]["p4"])
    caso("la semana de la orden quedó en la fecha de la hoja", F.get_by_label("Semana de la orden").input_value() == "2026-12-07")
    F.get_by_role("button", name="Guardar la orden").click(); F.wait_for_timeout(2000)
    oo = [o for o in ev("nutri_orden") if o.get("semana") == "2026-12-07"]
    caso("guardada, es una orden como las de siempre: sube con sus renglones y su unidad", len(oo) == 1 and any(r.get("nombre") == "BIOLOGICO INVENTADO" and r.get("unidad") == "L/ha" for r in oo[0].get("renglones", [])) and sum(1 for r in oo[0].get("renglones", []) if r.get("parcelaId") == "p4") == 3, oo[:1])
    # LA HOJA DE PESTICIDAS: sólo propone el catálogo.
    wp = openpyxl.Workbook(); hp = wp.active; hp.title = "PESTICIDAS VIA RIEGO"
    for renglon in (["BITACORA DE USO DE PESTICIDAS"], ["NUMERO DE SEMANA", "FECHA DE APLICACIÓN", "NOMBRE DE PRODUCTO", "PROVEDOR", "FUNCION", "Dosis (KG/HA)", "Dosis (LT/HA)", "INGREDIENTE ACTIVO (S)", None, None, "PORCENTAJE"],
                    [1, __import__("datetime").date(2022, 4, 28), "MATABICHOS INVENTADO", "PROVEEDOR", "INCECTICIDA", None, 1, "ingrediente uno"], [None, None, "HONGOFUERA INVENTADO", "PROVEEDOR", "FUNGICIDA", ".0.2", None, "ingrediente dos", None, None, 25]): hp.append(renglon)
    archivo_p = os.path.join(tempfile.mkdtemp(), "pesticidas-inventados.xlsx"); wp.save(archivo_p)
    tab(F, "Mi bitácora"); inv0 = len(t.get("inventario", {}))
    F.locator('input[aria-label="Archivo de la bitácora"]').set_input_files(archivo_p); F.wait_for_timeout(1500)
    hp_ = F.locator('[aria-label="Hoja de pesticidas"]'); tp = hp_.inner_text() if hp_.count() else ""
    caso("de la hoja de pesticidas enseña sus productos con función e ingrediente, dice que no entra ninguna aplicación, y no guarda nada todavía", hp_.count() == 1 and "MATABICHOS INVENTADO" in tp and "Insecticida" in tp and "ingrediente dos 25%" in tp and "sin dosis legible" in tp and "no entra ninguna aplicación" in tp and len(t.get("inventario", {})) == inv0, tp[:500])
    hp_.get_by_role("button", name="Dar de alta los 2 en el catálogo").click(); F.wait_for_timeout(2500)
    nuevos = [(r.get("datos") or {}) | {"nombre": r.get("nombre"), "cat": r.get("categoria"), "existencia": r.get("existencia") or (r.get("datos") or {}).get("existencia")} for r in t.get("inventario", {}).values() if r.get("nombre") in ("MATABICHOS INVENTADO", "HONGOFUERA INVENTADO")]
    caso("al darlos de alta suben al catálogo como agroquímicos, sin existencia ni costo ni reentrada inventada", len(nuevos) == 2 and all(x.get("cat") == "agroquimico" for x in nuevos) and all(not float(x.get("existencia") or 0) and x.get("reentradaDias") is None for x in nuevos) and not nube.rechazos, [nuevos, nube.rechazos[:2]])
    # MICRONUTRIENTES: un producto que dice su zinc; sólo entonces se habla de zinc.
    tab(F, "Productos"); F.get_by_role("button", name="+ Producto").click(); F.wait_for_timeout(300)
    pf = F.locator(".card.captura").last
    pf.get_by_label("Nombre del producto").fill("MICROS INVENTADOS"); pf.locator("summary", has_text="Micronutrientes").click(); F.wait_for_timeout(200)
    pf.get_by_label("Por ciento de Zinc").fill("6"); pf.get_by_label("Por ciento de Boro").fill("0.5")
    pf.get_by_role("button", name=re.compile("^Guardar")).click(); F.wait_for_timeout(2000)
    cm = [c for c in ev("nutri_composicion") if c.get("nombre") == "MICROS INVENTADOS"]
    caso("un producto puede decir sus micronutrientes (zinc 6 %, boro 0.5 %), y sube así", len(cm) == 1 and cm[0].get("composicion") == {"Zn": 6, "B": 0.5} and "Zn 6%" in F.locator(".section-pad").last.inner_text(), [cm[:1], F.locator("[role=alert]").all_inner_texts()])
    ir(F, "nutricion")
    A = aparato(ADM); ir(A, "nutricion"); cierra_tutorial(A)
    caso("en el teléfono del administrador sale lo mismo", fila(A, "PARCELA UNO", "N")[4] == "212.5", fila(A, "PARCELA UNO", "N"))
    D = aparato(DUE); ir(D, "nutricion"); cierra_tutorial(D)
    caso("Dirección lo ve y no captura", fila(D, "PARCELA UNO", "N")[4] == "212.5" and D.get_by_role("button", name="Cambiar la meta").count() == 0 and (tab(D, "Productos") or True) and D.get_by_role("button", name="+ Producto").count() == 0)
    F.reload(); F.wait_for_selector("#root > *", state="attached"); F.wait_for_timeout(3500); ir(F, "nutricion")
    caso("al recargar, igual", fila(F, "PARCELA UNO", "N")[4] == "212.5")
    caso("la nube no rechazó nada", not nube.rechazos, nube.rechazos[:3])
    caso("ningún identificador ocupado", not nube.ocupados, nube.ocupados[:2])
    caso("sin errores de la página", not errs, errs[:3])
    b.close()

print(f"\n{sum(res)} de {len(res)}"); sys.exit(0 if all(res) else 1)

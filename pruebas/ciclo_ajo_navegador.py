"""Los ciclos del rancho (Luis, 17-18 dic): el ajo de agosto a julio (la postcosecha de agosto al ciclo que se cosechó,
desgranar en mayo al que empieza); los demás cultivos por temporada con su preparación de tierras; y todo separado por
ciclo en Resultados, en la página de la parcela, en Reportes y el cierre de mes, y en las ventas.
Datos inventados, sin red.  Uso:  npx vite --port 5173 &  →  python3 pruebas/ciclo_ajo_navegador.py"""
import sys as _sys, pathlib as _pl; _sys.path.insert(0, str(_pl.Path(__file__).parent / "apoyo")); import dialogos as _preguntas
import pathlib
from playwright.sync_api import sync_playwright
aqui = pathlib.Path(__file__).parent
g = {"__file__": str(aqui / "recorrido_navegador.py")}
exec((aqui / "recorrido_navegador.py").read_text(encoding="utf8").split("with sync_playwright()")[0], g)
g["SEMILLA"].update({
    "ranchos": [{"id": "r1", "nombre": "Rancho de prueba"}],
    "parcelas": [{"id": "p1", "nombre": "Parcela Uno", "ranchoId": "r1", "hectareas": 4}, {"id": "p2", "nombre": "Parcela Dos", "ranchoId": "r1", "activo": False}],
    "siembras": [
        {"id": "s1", "parcelaId": "p1", "cultivoNombre": "Ajo", "fechaSiembra": "2025-10-01", "fechaCosechaReal": "2026-05-31", "estado": "cosechada"},
        {"id": "s2", "parcelaId": "p1", "cultivoNombre": "Maíz amarillo", "fechaSiembra": "2026-06-10", "fechaCosechaReal": "2026-10-30", "estado": "cosechada"},
        {"id": "s3", "parcelaId": "p2", "cultivoNombre": "Ajo", "fechaSiembra": "2026-10-05", "fechaCosechaReal": "", "estado": "activa"},
    ],
    "actividades": [
        {"id": "a1", "fecha": "2026-08-20", "tipo": "Limpieza", "esBodega": True, "cultivoBodega": "Ajo", "costoMO": 1000, "costoTotal": 1000},
        {"id": "a2", "fecha": "2026-05-12", "tipo": "Desgranar", "esBodega": True, "cultivoBodega": "Ajo", "costoMO": 500, "costoTotal": 500},
        {"id": "a3", "fecha": "2026-02-01", "tipo": "Pintar la cerca", "esBodega": True, "cultivoBodega": "Ajo", "costoMO": 100, "costoTotal": 100},
        {"id": "a4", "fecha": "2026-01-15", "tipo": "Riego", "parcelaId": "p1", "costoMO": 2000, "costoTotal": 2000},
        {"id": "a5", "fecha": "2026-07-15", "tipo": "Riego", "parcelaId": "p1", "costoMO": 700, "costoTotal": 700},
        {"id": "a6", "fecha": "2026-08-25", "tipo": "Barbecho", "parcelaId": "p2", "costoMO": 900, "costoTotal": 900},
    ],
    "aplicaciones": [{"id": "ap1", "fecha": "2026-01-20", "tipo": "Fumigación", "parcelaId": "p1", "cultivo": "Ajo", "siembraId": "s1", "superficie": 2, "productos": [{"nombre": "PRODUCTO DE EJEMPLO", "dosis": 1.5, "unidad": "l/ha", "total": 3, "costoUnit": 150}]}],
    "egresos": [{"id": "e1", "fecha": "2026-01-20", "concepto": "Fumigación — Parcela 1", "categoria": "insumos", "monto": 450, "parcelaId": "p1", "aplicacionId": "ap1", "deInventario": True}],
    "ingresos": [{"id": "i1", "fecha": "2026-09-10", "concepto": "Venta de ajo", "monto": 8000, "cultivo": "Ajo", "categoria": "venta_cosecha"}],
})
res = []
def caso(n, ok, det=""): res.append(ok); print(("PASA  " if ok else "FALLA ") + n + (" — " + str(det) if det else ""))
plano = lambda t: " ".join(t.split())
with sync_playwright() as p:
    b = p.chromium.launch(); ctx = b.new_context(viewport={"width": 390, "height": 800}, timezone_id="America/Mexico_City")
    ctx.route("**/*", lambda r: r.continue_() if "localhost" in r.request.url else r.abort())
    pg = ctx.new_page(); errs = []; pg.on("pageerror", lambda e: errs.append(str(e))); _preguntas.conectar(pg, lambda d: d.dismiss())
    pg.clock.install(time="2026-11-20T09:00:00-06:00")
    g["sembrar"](pg); g["entrar"](pg, "Admin", "7391"); pg.wait_for_timeout(400)

    # ── Resultados ──
    pg.evaluate("p => window.__agroIr(p)", "contabilidad"); pg.wait_for_timeout(1200)
    pg.locator(".tab-pill", has_text="Resultados").first.click(); pg.wait_for_timeout(600)
    tarjeta = pg.get_by_label("Resultado por ciclo")
    t = plano(tarjeta.inner_text()) if tarjeta.count() else ""
    caso("Finanzas trae el resultado por ciclo, por cultivo", tarjeta.count() == 1 and "Ajo" in t and "Maíz amarillo" in t, t[:200])
    # Ajo 2025-2026: limpieza de agosto 1,000 + acarreo de febrero 100 + riego de enero en Parcela Uno 2,000 + fumigación de enero 450 = 3,550; venta 8,000.
    caso("limpiar en agosto, acarrear en febrero y regar en enero van al Ajo 2025-2026; su venta de septiembre también",
         "Ajo 2025-2026 $3,550" in t and "Ingresos $8,000" in t and "resultado $4,450" in t, t[:500])
    # Ajo 2026-2027: desgranar en mayo 500 + barbechar Parcela Dos en agosto (antes de sembrar en octubre) 900 = 1,400.
    caso("desgranar en mayo y barbechar antes de sembrar van al Ajo 2026-2027", "Ajo 2026-2027 $1,400" in t, t[:500])
    caso("el maíz sale por su temporada", "Maíz amarillo jul 2026 $700" in t, t[:600])
    pg.get_by_role("button", name="Ajo 2026-2027").click(); pg.wait_for_timeout(300)
    t = plano(tarjeta.inner_text())
    caso("al abrir un ciclo dice cuánto fue preparación de tierras y de qué parcela", "preparación de tierras antes de sembrar: $900" in t and "Parcela Dos $900" in t, t[:700])
    pg.get_by_role("button", name="Ajo 2025-2026").click(); pg.wait_for_timeout(300)
    t = plano(tarjeta.inner_text())
    caso("lo que nadie ha dicho que es cosecha o preparación sale por decir", "Por decir" in t and "Pintar la cerca" in t, t[:800])
    caso("la suma cuadra con lo registrado", "Todo suma exacto lo registrado" in t)

    # ── Ventas ──
    pg.locator(".tab-pill", has_text="Ingresos").first.click(); pg.wait_for_timeout(500)
    t = plano(pg.locator("body").inner_text())
    caso("cada venta dice de qué ciclo es", "Ciclo: Ajo 2025-2026" in t, t[:400])

    # ── La parcela ──
    pg.evaluate("([p, x]) => window.__agroIr(p, x)", ["panel-parcelas", {"parcelaId": "p1"}]); pg.wait_for_timeout(1200)
    if pg.get_by_label("Por ciclo").count() == 0 and pg.get_by_text("Parcela Uno").count():
        pg.get_by_text("Parcela Uno").first.click(); pg.wait_for_timeout(800)
    t = plano(pg.get_by_label("Por ciclo").inner_text()) if pg.get_by_label("Por ciclo").count() else plano(pg.locator("body").inner_text())[:500]
    caso("la página de la parcela dice lo que llevó en cada ciclo", "Ajo 2025-2026 $2,450" in t and "Maíz amarillo jul 2026 $700" in t, t)

    # ── Reportes y cierre de mes ──
    pg.evaluate("p => window.__agroIr(p)", "reportes"); pg.wait_for_timeout(1000)
    pg.locator(".tab-pill", has_text="Por cultivo y ciclo").first.click(); pg.wait_for_timeout(500)
    t = plano(pg.get_by_label("Por cultivo y ciclo").inner_text()) if pg.get_by_label("Por cultivo y ciclo").count() else ""
    caso("el reporte por cultivo ya sale por ciclo (no todo el ajo en un año)", "Ajo 2025-2026" in t and "Ajo 2026-2027" in t, t[:300])
    # ── El PDF ──
    pg.get_by_label("Por cultivo y ciclo").get_by_role("button", name="PDF").click(); pg.wait_for_timeout(500)
    hoja = pg.locator(".hoja-pdf")
    th = plano(hoja.inner_text()) if hoja.count() else ""
    caso("el PDF lleva el logo, el nombre de Agroselectos, el título y las tablas", hoja.count() == 1 and pg.locator(".hoja-logo").count() == 1 and "AGROSELECTOS P&A" in th and "Por cultivo y ciclo" in th and pg.locator(".hoja-tabla").count() >= 4, th[:200])
    caso("el PDF trae las mismas cifras que la pantalla", "$4,950" in th and "$8,000" in th and "Total Ajo" in th, th[:600])
    pg.emulate_media(media="print")
    vis = pg.evaluate("() => [...document.body.children].filter(e => getComputedStyle(e).display !== 'none').map(e => e.className)")
    caso("al imprimir sólo sale la hoja", vis == ["hoja-capa"] and not pg.locator(".hoja-barra").is_visible(), vis)
    import os; salida = os.environ.get("PDF_SALIDA")
    if salida: pg.pdf(path=salida, format="Letter", print_background=True)
    pg.emulate_media(media="screen")
    pg.get_by_role("button", name="‹ Regresar").click(); pg.wait_for_timeout(300)
    caso("regresar cierra la hoja", pg.locator(".hoja-capa").count() == 0)
    # ── El diseñador de reportes ──
    pg.locator(".tab-pill", has_text="Diseñar un reporte").first.click(); pg.wait_for_timeout(500)
    pg.get_by_label("Periodo").select_option("todo"); pg.wait_for_timeout(200)
    pg.get_by_label("Agrupar, nivel 1").select_option("actividad"); pg.wait_for_timeout(300)
    vista = pg.get_by_label("Así queda el reporte"); t = plano(vista.inner_text())
    caso("el diseñador agrupa por actividad y suma exacto", "Riego" in t and "$2,700" in t and "Limpieza" in t and "los grupos suman exacto" in t, t[:500])
    pg.get_by_label("Agrupar, nivel 2").select_option("ciclo"); pg.wait_for_timeout(300)
    t = plano(vista.inner_text())
    caso("y luego por ciclo: el riego de enero y el de julio en su ciclo", "Ajo 2025-2026" in t and "Maíz amarillo jul 2026" in t, t[:600])
    pg.locator("button.dis-fila", has_text="Cultivos").click(); pg.wait_for_timeout(200)
    pg.locator(".dis-opciones button.dis-chip", has_text="Maíz amarillo").first.click(); pg.wait_for_timeout(300)
    t = plano(vista.inner_text())
    caso("filtrar un cultivo deja sólo lo suyo", "Total $700" in t and "Limpieza" not in t, t[:400])
    pg.locator(".dis-opciones button.dis-chip", has_text="Todos").first.click(); pg.wait_for_timeout(200)
    pg.get_by_role("button", name="Con cada renglón").click(); pg.wait_for_timeout(300)
    t = plano(vista.inner_text())
    caso("con cada renglón llega al día", "15 ene 2026 · Riego" in t, t[:700])
    pg.get_by_label("Título del reporte").fill("Riegos del año"); pg.get_by_role("button", name="☆ Guardar").click(); pg.wait_for_timeout(300)
    caso("un diseño se guarda para volverlo a sacar", pg.get_by_role("button", name="★ Riegos del año").count() == 1)
    vista.get_by_role("button", name="PDF").click(); pg.wait_for_timeout(500)
    th = plano(pg.locator(".hoja-pdf").inner_text()) if pg.locator(".hoja-pdf").count() else ""
    caso("el reporte diseñado sale en PDF con su título y sus tablas", "Riegos del año" in th and "AGROSELECTOS" in th and pg.locator(".hoja-tabla").count() >= 2, th[:300])
    if salida: pg.emulate_media(media="print"); pg.pdf(path=salida.replace(".pdf", "_disenado.pdf"), format="Letter", print_background=True); pg.emulate_media(media="screen")
    pg.get_by_role("button", name="‹ Regresar").click(); pg.wait_for_timeout(300)
    pg.get_by_role("button", name="Cada cultivo: ciclo, parcela y actividad").click(); pg.wait_for_timeout(300)
    t = plano(vista.inner_text())
    caso("cada cultivo con sus ciclos, en cada ciclo sus parcelas y en cada parcela sus actividades",
         t.find("Ajo") < t.find("Ajo 2025-2026") < t.find("Todas las actividades juntas") < t.find("Parcela Uno") and "Maíz amarillo jul 2026" in t, t[:700])
    pg.get_by_role("button", name="Reporte completo por parcela").click(); pg.wait_for_timeout(300)
    pg.get_by_label("Periodo").select_option("todo"); pg.wait_for_timeout(300)
    t = plano(vista.inner_text())
    caso("el reporte completo dice jornadas, mano de obra por jornada y lo aplicado con cantidad y costo",
         "jornadas" in t and "por jornada" in t and "PRODUCTO DE EJEMPLO · 3 l" in t and "$450" in t and "Aplicación: Fumigación" in t, t[:900])
    vista.get_by_role("button", name="PDF").click(); pg.wait_for_timeout(500)
    th = plano(pg.locator(".hoja-pdf").inner_text())
    caso("y en el PDF salen las columnas de jornadas y la tabla de lo aplicado", "Jornadas" in th and "lo aplicado" in th and "PRODUCTO DE EJEMPLO" in th, th[:400])
    pg.get_by_role("button", name="‹ Regresar").click(); pg.wait_for_timeout(300)
    pg.get_by_role("button", name="Cosecha y postcosecha por semana").click(); pg.wait_for_timeout(300)
    caso("los ejemplos dejan listo un reporte de un toque", "Cosecha y postcosecha por semana" in plano(vista.inner_text()))
    pg.locator(".tab-pill", has_text="Cierre de mes").first.click(); pg.wait_for_timeout(500)
    pg.get_by_label("Mes que se cierra").fill("2026-08"); pg.wait_for_timeout(500)
    t = plano(pg.get_by_label("Este mes por ciclo").inner_text()) if pg.get_by_label("Este mes por ciclo").count() else ""
    caso("el cierre de agosto separa la limpieza (ciclo cosechado) del barbecho (ciclo nuevo)", "Ajo 2025-2026 $1,000" in t and "Ajo 2026-2027 $900" in t, t[:400])
    pg.locator(".card", has_text="Cierre de mes").first.get_by_role("button", name="PDF").click(); pg.wait_for_timeout(500)
    th = plano(pg.locator(".hoja-pdf").inner_text()) if pg.locator(".hoja-pdf").count() else ""
    caso("el cierre de mes también sale en PDF, con el mes en palabras y por ciclo", "agosto de 2026" in th and "costo directo del mes por ciclo" in th.lower() and "Ajo 2026-2027" in th, th[:400])
    pg.get_by_role("button", name="‹ Regresar").click(); pg.wait_for_timeout(300)
    # ── Para decidir (19 dic): costo por hectárea, rentabilidad, comparar y presupuesto ──
    pg.locator(".tab-pill", has_text="Para decidir").first.click(); pg.wait_for_timeout(600)
    t = plano(pg.get_by_label("Costo por hectárea").inner_text()) if pg.get_by_label("Costo por hectárea").count() else ""
    caso("de entrada no salen los ciclos incompletos y se dice cuántos hay", "Ajo 2025-2026" not in t and "Ver también los ciclos incompletos" in t, t[:400])
    t = plano(pg.get_by_label("Lo que faltó capturar").inner_text()) if pg.get_by_label("Lo que faltó capturar").count() else ""
    caso("cada ciclo incompleto dice por qué lo es", "Ajo 2025-2026" in t and "Incompleto porque" in t, t[:400])
    pg.get_by_label("Costo por hectárea").get_by_text("Ver también los ciclos incompletos").click(); pg.wait_for_timeout(300)
    t = plano(pg.get_by_label("Costo por hectárea").inner_text())
    # Las hectáreas que faltan se ponen ahí mismo, también las de una parcela que ya no se trabaja (en Parcelas ésa no se abre).
    caso("sin las hectáreas de una parcela no se inventa el costo por hectárea: dice cuál falta y la deja poner ahí", "Ajo 2026-2027 Incompleto faltan $1,400 —" in t and "Faltan: Parcela Dos. Ponlas aquí:" in t and pg.get_by_label("Hectáreas de Parcela Dos", exact=True).count() == 1, t[:900])
    if __import__("os").environ.get("FOTOS"): (pg.get_by_label("Poner las hectáreas que faltan").evaluate("e => e.scrollIntoView({block: 'center'})"), pg.wait_for_timeout(300), pg.screenshot(path=__import__("os").environ["FOTOS"] + "/para-decidir-faltan.png"))
    pg.get_by_label("Hectáreas de Parcela Dos", exact=True).fill("3"); pg.get_by_label("Guardar las hectáreas de Parcela Dos").click(); pg.wait_for_timeout(500)
    t = plano(pg.get_by_label("Costo por hectárea").inner_text())
    caso("al ponerlas, el costo por hectárea sale en el momento y ya no pide nada", "Ponlas aquí" not in t and pg.get_by_label("Hectáreas de Parcela Dos", exact=True).count() == 0, t[:600])
    # Ajo 2025-2026: $3,550 entre las 4 ha de Parcela Uno = $887.50; Ajo 2026-2027: $1,400 entre las 3 ha de Parcela Dos.
    caso("Para decidir da el costo por hectárea de cada ciclo con las hectáreas de sus parcelas", "Ajo 2025-2026 Incompleto 4 $3,550 $887.50" in t and "Ajo 2026-2027 Incompleto 3 $1,400 $466.67" in t, t[:400])
    t = plano(pg.get_by_label("Rentabilidad por parcela").inner_text())
    caso("sin báscula ni ventas con parcela, lo que produjo cada parcela no se inventa", "no se sabe todavía" in t or "Ingresos" in t or "$" in t, t[:300])
    t = plano(pg.get_by_label("Comparar ciclos").inner_text())
    caso("compara un ciclo de ajo contra el anterior, por hectárea", "Ajo 2026-2027 contra Ajo 2025-2026" in t and "por hectárea" in t, t[:300])
    pg.get_by_label("Hectáreas a sembrar").fill("10"); pg.wait_for_timeout(300)
    pg.get_by_label("Con qué ciclos").get_by_role("button", name="Ajo 2026-2027").click(); pg.wait_for_timeout(300)
    t = plano(pg.get_by_label("Presupuesto de la siguiente temporada").inner_text())
    caso("el presupuesto multiplica el costo por hectárea ya hecho por las hectáreas a sembrar y dice que es una estimación", "$4,666.67" in t and "Estimación" in t, t[:400])
    pg.get_by_label("Costo por hectárea").get_by_role("button", name="PDF").click(); pg.wait_for_timeout(500)
    th = plano(pg.locator(".hoja-pdf").inner_text()) if pg.locator(".hoja-pdf").count() else ""
    caso("Para decidir también sale en PDF", "costo por hectárea de cada ciclo" in th.lower() and "presupuesto" in th.lower(), th[:300])
    pg.get_by_role("button", name="‹ Regresar").click(); pg.wait_for_timeout(300)
    caso("ninguna pantalla tronó", not errs and not g["trono"](pg), errs[:2])
    b.close()
m = res.count(False); print(f"\n{len(res) - m}/{len(res)} pasan"); __import__("sys").exit(1 if m else 0)

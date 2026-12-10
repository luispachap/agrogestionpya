"""DE LA RAYA AL COSTO, en navegador real (Luis, 10 dic 2026: «los costos son lo que busco meter»). El libro se fabrica
aquí con la FORMA de las rayas de 2026 y datos inventados (ningún nombre ni importe verdadero): una semana con dos
columnas por día y otra con una, la columna PAGO, los abonos a préstamo, la caja de abajo y la lista de préstamos.
Lo que se comprueba, como persona: que lo pagado entra al histórico tal cual y no crea pagos, gastos ni deudas; que una
semana que no cuadra se dice; que en «De la raya al costo» lo pagado se reparte por día y lugar, y lo que no se puede
ubicar queda sin parcela; que al decir qué parcela es un lugar el costo se acomoda solo; que el ciclo que delata la raya
se da de alta y el costo cae en él; que una persona que ya no trabaja se da de alta como baja; y que el cierre de mes lo
enseña marcado como de la raya. Uso:  npx vite --port 5173 &   →   python3 pruebas/raya_costo_navegador.py"""
import sys as _sys, pathlib as _pl; _sys.path.insert(0, str(_pl.Path(__file__).parent / "apoyo")); import dialogos as _preguntas
import json, pathlib, sys, tempfile
from playwright.sync_api import sync_playwright
import openpyxl
aqui = pathlib.Path(__file__).parent
g = {"__file__": str(aqui / "recorrido_navegador.py")}
exec((aqui / "recorrido_navegador.py").read_text(encoding="utf8").split("with sync_playwright()")[0], g)
import os; g["URL"] = f"http://localhost:{os.environ.get('PUERTO', '5173')}/"
res = []
def caso(n, ok, det=""): res.append(ok); print(("PASA  " if ok else "FALLA ") + n + (" — " + str(det) if det else ""))
plano = lambda t: t.replace("\n", " | ")
LEER = """() => new Promise((ok) => { const r = indexedDB.open('agro_eventos_v8:local', 1);
  r.onupgradeneeded = () => { r.result.createObjectStore('eventos', { keyPath: 'id' }); r.result.createObjectStore('meta'); };
  r.onsuccess = () => { const q = r.result.transaction('eventos').objectStore('eventos').getAll(); q.onsuccess = () => { r.result.close(); ok(q.result); }; q.onerror = () => ok([]); };
  r.onerror = () => ok([]); })"""
de = lambda pg, tipo: sorted([e for e in pg.evaluate(LEER) if e["tipo"] == tipo], key=lambda e: e["capturado"])
def ir(pg, pagina): pg.evaluate("p => window.__agroIr(p)", pagina); pg.wait_for_timeout(500)
def tab(pg, nombre): pg.locator(".tab-pill", has_text=nombre).first.click(); pg.wait_for_timeout(400)
datos = lambda pg, expr: pg.evaluate("() => { const d = window.__agroDatos; return " + expr + "; }")

DIAS = ["LUNES", "MARTES", "MIERCOLES", "JUEVES", "VIERNES", "SABADO"]
def libro(ruta):
    wb = openpyxl.Workbook()
    # Semana 1: dos columnas por día (como las primeras semanas de 2026), «Número | NOMBRE» abajo y PAGO al final.
    a = wb.active; a.title = "Semana 1del 26"
    for c, v in enumerate(["", "", "SEMANA DEL 5 AL 10 DE ENERO 2026"], 1): a.cell(1, c, v)
    for i, d in enumerate(DIAS): a.cell(2, 3 + 2 * i, d); a.cell(3, 3 + 2 * i, "Actibidad  Uvicasion")
    a.cell(4, 1, "Número"); a.cell(4, 2, "NOMBRE"); a.cell(4, 15, "PAGO")
    filas = [(1, "PERSONA RAYA UNO", ["A16 RA4 AJOS", "A16 RA4 AJOS", "FALTA", "A16 RA4 AJOS", "A10 BOD AJOS", "A23 GEN"], 1500),
             (2, "PERSONA RAYA DOS", ["IN", "CA", "PA", "SI", "TA", "DO"], 1200)]
    for r, (n, nom, dias, pago) in enumerate(filas, 5):
        a.cell(r, 1, n); a.cell(r, 2, nom); a.cell(r, 15, pago)
        for i, v in enumerate(dias): a.cell(r, 3 + 2 * i, v)
    # Semana 2: una columna por día, PAGO, cómo se pagó y «PAGOS DE PRESTAMO»; abajo la caja y los préstamos.
    b = wb.create_sheet("SEMANA #2 DEL 26")
    for c, v in enumerate(["", "SEMANA", "DEL", 12, "AL", 17, "DE", "ENERO", 2026, "", "PAGOS"], 1): b.cell(1, c, v)
    b.cell(2, 11, "DE"); b.cell(3, 11, "PRESTAMO")
    for i, d in enumerate(DIAS): b.cell(2, 3 + i, d); b.cell(3, 3 + i, "ACTIVIDAD UVICASION")
    b.cell(4, 1, "#"); b.cell(4, 2, "NOMBRE"); b.cell(4, 9, "PAGO")
    filas = [(1, "PERSONA RAYA UNO", ["A16 RA4 AJOS"] * 6, 1800, "PAGADO", None), (2, "PERSONA RAYA TRES", ["A08 RA4 AJOS"] * 5 + ["DESCANSA"], 1000, "PAGADO", 200),
             (3, "PERSONA RAYA CUATRO", ["A08 CA2 AJOS"] * 3 + ["A04 CARRETERA AJOS", "A04 CARRETERA FRIJOL", "A08 DEJ3 AJOS"], 600, "PAGADO", None),
             (4, "PERSONA RAYA CINCO", ["A08 NA1 CHILES"] * 3, 300, "PAGADO", None)]
    for r, (n, nom, dias, pago, como, abono) in enumerate(filas, 5):
        b.cell(r, 1, n); b.cell(r, 2, nom); b.cell(r, 9, pago); b.cell(r, 10, como)
        if abono: b.cell(r, 11, abono)
        for i, v in enumerate(dias): b.cell(r, 3 + i, v)
    b.cell(9, 9, 2900)   # la suma que escribió la hoja (no cuadra: 1800+1000+600+300 = 3700): se dice, no se corrige
    b.cell(11, 2, "INGRESOS"); b.cell(11, 6, "GASTOS")
    b.cell(12, 2, 5000); b.cell(12, 3, "LO DEJO EL PATRON PARA RAYAS"); b.cell(12, 6, 2800); b.cell(12, 7, "DE RAYAS")
    b.cell(13, 2, 200); b.cell(13, 3, "ABONO DE PERSONA RAYA TRES"); b.cell(13, 6, 350); b.cell(13, 7, "GAS PARA MONTACARGAS")
    b.cell(14, 5, 2050); b.cell(14, 4, "SOBRAN")
    b.cell(16, 2, "DEUDA ANTERIOR"); b.cell(16, 3, "ABONOS"); b.cell(16, 4, "PRESTAMO"); b.cell(16, 5, "SALDO")
    b.cell(17, 1, "PERSONA RAYA TRES"); b.cell(17, 2, 3000); b.cell(17, 3, 200); b.cell(17, 5, 2800); b.cell(17, 6, "PRESTAMO")
    wb.save(ruta)

EXTRA = {"ranchos": [{"id": "r0", "nombre": "Rancho"}, {"id": "r4", "nombre": "Rancho 4", "clave": "RA4"}, {"id": "rc", "nombre": "Carretera"}, {"id": "rc2", "nombre": "Carretera 2", "clave": "CA2"}, {"id": "rd", "nombre": "Don José"}, {"id": "rd3", "nombre": "Don José 3", "clave": "DJ3"}],
         "parcelas": [{"id": "p4", "nombre": "Rancho 4", "ranchoId": "r0", "hectareas": 10}, {"id": "p9", "nombre": "Otra", "ranchoId": "r0", "hectareas": 5},
                      {"id": "pc1", "nombre": "Carretera 1", "ranchoId": "rc", "hectareas": 4}, {"id": "pc2", "nombre": "Carretera 2", "ranchoId": "rc", "hectareas": 4}, {"id": "pd3", "nombre": "Don José 3", "ranchoId": "rd", "hectareas": 6}],
         "cultivos": [{"id": "c-ajo", "nombre": "Ajo", "duracionDias": 200}]}
d = pathlib.Path(tempfile.mkdtemp()); libro(d / "rayas 2026 inventadas.xlsx")
with sync_playwright() as p:
    br = p.chromium.launch()
    ctx = br.new_context(viewport={"width": 390, "height": 800}, timezone_id="America/Mexico_City")
    ctx.route("**/*", lambda r: r.continue_() if "localhost" in r.request.url else r.abort())
    pg = ctx.new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e))); pg.on("dialog", lambda x: x.accept()); _preguntas.conectar(pg, lambda x: x.accept())
    pg.clock.install(time="2026-12-10T09:00:00-06:00")
    g["SEMILLA"].update(EXTRA); g["sembrar"](pg); g["entrar"](pg, "Admin", "7391"); pg.wait_for_timeout(400)
    ir(pg, "importar")
    pg.get_by_label("Escoger archivos para importar").set_input_files([str(d / "rayas 2026 inventadas.xlsx")])
    pg.wait_for_function("() => !document.body.innerText.includes('Leyendo ')", timeout=90000); pg.wait_for_timeout(800)
    pg.get_by_label("Abrir rayas 2026 inventadas.xlsx").click(); pg.wait_for_timeout(600)
    m = pg.locator(".modal-sheet").inner_text()
    caso("se dice cuánto se pagó, que es sólo el efectivo y que no es un pago de hoy", "Lo PAGADO en las 2 semana(s): 6 pago(s) por 6400 pesos" in m and "lo dispersado por transferencia no viene aquí" in m and "no es un pago de hoy" in m, plano(m)[:900])
    caso("la semana cuya suma escrita no da se dice, sin corregir ninguna", "las personas suman 3700 y la hoja dice 2900" in m, plano(m)[:1500])
    caso("la caja y los préstamos entran tal cual, y «DE RAYAS» no se cuenta otra vez", "movimiento(s) de la caja" in m and "«DE RAYAS» es la suma de la raya" in m and "renglón(es) de préstamos" in m)
    pg.get_by_role("button", name="Agregar una nota sobre este documento").click(); pg.get_by_label("Nota sobre este documento").fill("El pago que viene aquí es sólo el efectivo; la dispersión va aparte.")
    pg.get_by_role("button", name="Guardar la nota").click(); pg.wait_for_timeout(500)
    caso("al documento se le puede dejar una nota, con quién y cuándo, sin cambiar lo leído", "Nota: El pago que viene aquí es sólo el efectivo" in pg.locator(".modal-sheet").inner_text() and len(de(pg, "doc_nota")) == 1)
    pg.get_by_role("button", name="Marcar todos").click(); pg.get_by_role("button", name="Incorporar lo marcado").click(); pg.wait_for_timeout(1500)
    if pg.locator(".modal-sheet").count(): pg.locator(".modal-sheet").get_by_label("Cerrar documento").click(); pg.wait_for_timeout(300)
    R = [x for l in de(pg, "historico_lote") for x in l["datos"]["renglones"]]
    clases = sorted(set(x["clase"] for x in R))
    pagos = [x for x in R if x["clase"] == "raya_pago"]
    caso("quedan en el histórico los días, lo pagado, la caja y los préstamos", {"raya", "raya_pago", "caja_raya", "prestamo_raya"} <= set(clases) and sorted(x["monto"] for x in pagos) == [300, 600, 1000, 1200, 1500, 1800], [clases, [x["monto"] for x in pagos]])
    caso("el abono a préstamo de la semana se guarda junto a su pago", any(x["contraparte"] == "PERSONA RAYA TRES" and x["abono"] == 200 and x.get("estado") == "PAGADO" for x in pagos))
    inc = [x for x in R if x["clase"] == "raya" and x["contraparte"] == "PERSONA RAYA DOS" and x.get("observacion")]
    caso("una palabra escrita una sílaba por día se lee como una sola", len(inc) == 6 and all(x["observacion"] == "INCAPASITADO" for x in inc), [x.get("observacion") for x in inc])
    D = datos(pg, "({ eg: d.egresos.length, pres: (d.prestamos || []).length, pagos: (d.eventos || []).filter(e => /^pago_|^prestamo_|^abono_|^caja/.test(e.tipo)).length, caja: (d.cajachica || []).length })")
    caso("no se creó ningún gasto, pago, préstamo ni movimiento de caja de hoy", D == {"eg": 0, "pres": 0, "pagos": 0, "caja": 0}, D)

    tab(pg, "De la raya al costo"); t = pg.locator("body").inner_text()
    caso("el resumen dice lo pagado y que es sólo el efectivo", "Pagado en las rayas: $6,400" in t and "Es sólo el efectivo" in t, plano(t)[:800])
    C = datos(pg, "d.costoRaya")
    suma = round(sum(a["costoTotal"] for a in C["actividades"]), 2)
    caso("lo repartido suma exacto lo pagado", suma == 6400 and C["total"] == 6400, suma)
    caso("ningún renglón de la raya lleva trabajador: Pagos al personal no lo vuelve a pagar", all(not a.get("trabajadorId") for a in C["actividades"]))
    caso("antes de decir qué parcela es RA4, nada cae en una parcela y lo de ahí queda sin parcela", not any(a.get("parcelaId") for a in C["actividades"]) and "Sin parcela todavía" in t)
    bod = [a for a in C["actividades"] if a.get("esBodega") and a["cultivoBodega"] == "Ajo"]; gen = [a for a in C["actividades"] if a.get("esBodega") and a["cultivoBodega"] == "__general__"]
    caso("la bodega va al cultivo escrito y GEN a general", len(bod) == 1 and len(gen) == 1 and bod[0]["costoTotal"] == 300, [len(bod), len(gen)])
    caso("la incapacidad se pagó pero no va a ninguna parcela, con su porqué", any("Se pagó sin trabajar" in a["_deRaya"].get("porque", "") for a in C["actividades"]))
    caso("el lugar que nadie ha dicho qué es se enseña con lo que tiene, y se propone la parcela que se llama como su rancho", "RA4 ·" in t and "por decir" in t and pg.get_by_label("Parcela de RA4").input_value() == "p4", pg.get_by_label("Parcela de RA4").input_value())
    pg.get_by_label("Guardar qué es RA4").click(); pg.wait_for_timeout(700)
    ev = de(pg, "clave_parcela"); cl = de(pg, "clave_aprendida")
    caso("decir qué parcela es deja dicho que RA4 es una ubicación y cuál parcela es, con quién", len(ev) == 1 and ev[0]["datos"]["parcelaId"] == "p4" and any(c["datos"]["clave"] == "RA4" and c["datos"]["clase"] == "ubicacion" for c in cl), [e["datos"] for e in ev])
    C = datos(pg, "d.costoRaya")
    en4 = round(sum(a["costoTotal"] for a in C["actividades"] if a.get("parcelaId") == "p4"), 2)
    caso("todo lo de RA4 se acomodó solo en su parcela", en4 == 3700, en4)
    # Luis, 10 dic: DEJ3 es DJ3 mal escrito; «CARRETERA» sin número es Carretera 1 o 2 según el cultivo; NA1 es Naranjo 1 (no está en la app).
    caso("DEJ3 se propone como Don José 3 y CA2 como Carretera 2", pg.get_by_label("Parcela de DEJ3").input_value() == "pd3" and pg.get_by_label("Parcela de CA2").input_value() == "pc2", [pg.get_by_label("Parcela de DEJ3").input_value(), pg.get_by_label("Parcela de CA2").input_value()])
    caso("CARRETERA sin número se propone como una de Carretera 1 y 2, según el cultivo del día", pg.get_by_label("Parcela de CARRETERA").input_value() == "grupo:pc1,pc2", pg.get_by_label("Parcela de CARRETERA").input_value())
    for k in ("CA2", "DEJ3", "CARRETERA"): pg.get_by_label(f"Guardar qué es {k}").click(); pg.wait_for_timeout(500)
    C = datos(pg, "d.costoRaya"); car = {a["fecha"]: a["parcelaId"] for a in C["actividades"] if a["_deRaya"]["lugar"] == "CARRETERA"}
    caso("el día de CARRETERA con ajo cae en Carretera 2 (la que tenía ajo) y el de frijol en Carretera 1", car == {"2026-01-15": "pc2", "2026-01-16": "pc1"}, car)
    caso("y dice por qué escogió cada una", any("Carretera 2, que ese día tenía Ajo" in a["_deRaya"].get("eleccion", "") for a in C["actividades"]))
    pg.get_by_label("Parcela de NA1").select_option("nueva"); pg.get_by_label("Nombre de la parcela nueva de NA1").fill("Naranjo 1")
    pg.get_by_label("Cultivo de la parcela nueva de NA1").select_option("Ajo"); pg.get_by_label("Hectáreas de la parcela nueva de NA1").fill("7")
    pg.get_by_role("button", name="Dar de alta la parcela").click(); pg.wait_for_timeout(600)
    nueva = datos(pg, "d.parcelas.find(p => p.nombre === 'Naranjo 1')")
    caso("una parcela que no estaba en la app se da de alta ahí mismo y queda escogida", bool(nueva) and pg.get_by_label("Parcela de NA1").input_value() == nueva["id"], nueva)
    pg.get_by_label("Guardar qué es NA1").click(); pg.wait_for_timeout(500)
    caso("y lo de NA1 cae en Naranjo 1", all(a.get("parcelaId") == nueva["id"] for a in datos(pg, "d.costoRaya.actividades") if a["_deRaya"]["lugar"] == "NA1"))
    # El ciclo que delata la raya: se da de alta y el costo cae en él.
    pg.get_by_role("button", name="Los ciclos que se ven en la raya").click(); pg.wait_for_timeout(300); t = pg.locator("body").inner_text()
    caso("la raya propone el ciclo de Ajo en RA4 con sus fechas de trabajo", "Ajo en RA4 (Rancho 4) · del 2026-01-05 al 2026-01-17" in t, plano(t)[-900:])
    pg.get_by_label("Dar de alta Ajo en RA4 del 2026-01-05").click(); pg.wait_for_timeout(600)
    S = datos(pg, "d.siembras.map(s => [s.parcelaId, s.cultivoNombre, s.fechaSiembra, s.fechaCosechaReal])")
    caso("queda el ciclo en el Calendario con las fechas de la raya", S == [["p4", "Ajo", "2026-01-05", "2026-01-17"]], S)
    caso("ya no lo vuelve a ofrecer", "Ya hay un ciclo de Ajo en esas fechas" in pg.locator("body").inner_text())
    # Las personas: una que ya no trabaja se da de alta como baja; el costo no cambia.
    pg.get_by_role("button", name="¿Quién es cada persona de la raya?").click(); pg.wait_for_timeout(300)
    pg.get_by_label("Quién es PERSONA RAYA DOS", exact=True).select_option("__alta__")
    pg.get_by_label("Guardar quién es PERSONA RAYA DOS").click(); pg.wait_for_timeout(600)
    T = datos(pg, "d.trabajadores.filter(t => t.deRaya).map(t => [t.nombre, t.activo, t.pin || null, t.sueldo_dia || null])")
    caso("la persona que ya no trabaja queda dada de alta como baja, sin PIN ni sueldo", T == [["Persona Raya Dos", False, None, None]], T)
    caso("y queda ligada su raya a esa ficha", len(de(pg, "persona_de_raya")) == 1)
    # Reportes: el cierre de mes lo enseña marcado.
    ir(pg, "reportes")
    if pg.locator("button", has_text="Cierre de mes").count(): pg.locator("button", has_text="Cierre de mes").first.click(); pg.wait_for_timeout(400)
    pg.get_by_label("Mes que se cierra").fill("2026-01"); pg.wait_for_timeout(500); t = pg.locator("body").inner_text()
    caso("el cierre de enero enseña cuánto de su mano de obra sale de la raya y que es sólo el efectivo", "salen de la RAYA importada" in t and "$6,400" in t and "Rancho 4" in t, plano(t)[:1600])
    caso("ninguna pantalla tronó", not g["trono"](pg) and not errs, errs[:2])
    br.close()
print(f"\n{sum(res)}/{len(res)} pasan"); sys.exit(0 if all(res) else 1)

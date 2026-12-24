# -*- coding: utf-8 -*-
"""Lo que ayuda a ARRANCAR, usado como persona: «Qué falta» (llenar parcelas y personas de una sentada, PIN propuesto y
hoja para entregar), «Hoy en el rancho» de Dirección, el aviso de reentrada para quien MANDA gente y el buscador de
Registro de varios.
Uso:  npx vite &   →   python3 pruebas/arrancar_navegador.py     (PUERTO=5183 si el 5173 está ocupado)"""
import sys as _sys, pathlib as _pl; _sys.path.insert(0, str(_pl.Path(__file__).parent / "apoyo")); import dialogos as _preguntas
import os, sys, pathlib, datetime
from playwright.sync_api import sync_playwright
aqui = pathlib.Path(__file__).parent
g = {"__file__": str(aqui / "recorrido_navegador.py")}
exec((aqui / "recorrido_navegador.py").read_text(encoding="utf8").split("with sync_playwright()")[0].replace("localhost:5173", "localhost:" + os.environ.get("PUERTO", "5173")), g)
res = []
def caso(n, ok, det=""): res.append(bool(ok)); print(("PASA  " if ok else "FALLA ") + n + (" — " + str(det)[:700] if det and not ok else ""))
HOY = datetime.date.today().isoformat()
NOMBRES = ["ANA", "BETO", "CARLA", "DANIEL", "ELSA", "FELIPE", "GLORIA", "HUGO", "IRMA", "JAIME"]
g["SEMILLA"].update({
    "trabajadores": g["SEMILLA"]["trabajadores"] + [{"id": f"t-a{i}", "nombre": f"{n} INVENTADA", "categoria": "jornalero", "sueldo_dia": 350} for i, n in enumerate(NOMBRES)],
    "ranchos": [{"id": "r-sf", "nombre": "SAN INVENTADO", "hectareas": 30}],
    "cultivos": [{"id": "ajo", "nombre": "Ajo", "emoji": "🧄"}],
    "parcelas": [{"id": "p-1", "nombre": "SAN INVENTADO 1", "ranchoId": "r-sf"}, {"id": "p-2", "nombre": "SAN INVENTADO 2", "ranchoId": "r-sf", "hectareas": 3, "cultivo": "Ajo"}],
    "inventario": [{"id": "i-x", "nombre": "PRODUCTO INVENTADO", "unidad": "L", "existencia": 10, "costo_unit": 100, "reentradaDias": 3}],
    "aplicaciones": [{"id": "ap-1", "fecha": HOY, "parcelaId": "p-2", "productos": [{"insumoId": "i-x", "nombre": "PRODUCTO INVENTADO", "cantidad": 1}]}],
    "actividades": [{"id": "a-hoy", "fecha": HOY, "parcelaId": "p-2", "tipo": "Riego", "trabajadorId": "t-prueba", "horas_trab": 8, "insumos": [], "registradoPor": {"id": "t-prueba"}}],
    "egresos": [{"id": "eg-hoy", "fecha": HOY, "concepto": "DIESEL INVENTADO", "categoria": "combustible", "monto": 1200}],
})
ir = lambda pg, p: (pg.evaluate("p => window.__agroIr(p)", p), pg.wait_for_timeout(600))
datos = lambda pg: pg.evaluate("() => JSON.parse(localStorage.getItem('agro_v8:local'))")
with sync_playwright() as p:
    b = p.chromium.launch()
    def abre(tarjeta, clave):
        ctx = b.new_context(viewport={"width": 390, "height": 800})
        ctx.route("**/*", lambda r: r.continue_() if "localhost" in r.request.url else r.abort())
        pg = ctx.new_page(); pg.errs = []; pg.on("pageerror", lambda e: pg.errs.append(str(e))); pg.on("dialog", lambda d: d.accept()); _preguntas.conectar(pg, lambda d: d.accept())
        g["sembrar"](pg); g["entrar"](pg, tarjeta, clave); pg.wait_for_timeout(500)
        if pg.locator(".enf").count(): pg.locator(".enf").last.click(); pg.wait_for_timeout(300)
        return pg
    # ── 1 · Qué falta ──
    A = abre("Admin", "7391"); ir(A, "arranque"); A.get_by_role("button", name="Qué falta").click(); A.wait_for_timeout(400)
    tx = A.locator(".section-pad").inner_text()
    caso("dice con nombre la parcela a la que le faltan hectáreas y cultivo, y no la que ya los tiene", "SAN INVENTADO 1" in tx and "falta hectáreas y cultivo" in tx and "SAN INVENTADO 2 ·" not in tx, tx[:500])
    caso("dice las once personas sin fecha de ingreso y las diez sin PIN", "Personas (12)" in tx and "Proponer PIN a los 10 que no tienen" in tx, tx[:900])
    A.get_by_label("Hectáreas de SAN INVENTADO 1").fill("4.5"); A.get_by_label("Cultivo de SAN INVENTADO 1").select_option("Ajo")
    A.get_by_role("button", name="Guardar lo de las parcelas").click(); A.wait_for_timeout(400)
    p1 = [x for x in datos(A)["parcelas"] if x["id"] == "p-1"][0]
    caso("la parcela queda con sus hectáreas y su cultivo, y sale de la lista", p1.get("hectareas") == 4.5 and p1.get("cultivo") == "Ajo" and A.get_by_label("Hectáreas de SAN INVENTADO 1").count() == 0, p1)
    A.get_by_role("button", name="Proponer PIN a los 10 que no tienen").click(); A.wait_for_timeout(300)
    pines = [A.get_by_label(f"PIN de {n} INVENTADA").input_value() for n in NOMBRES]
    ya = {"5503", "5501", "5502", "5504"}
    caso("propone diez PIN de cuatro números, todos distintos y ninguno de los que ya existen", all(len(x) == 4 and x.isdigit() for x in pines) and len(set(pines)) == 10 and not (set(pines) & ya), pines)
    caso("proponer no guarda nada todavía", all(not t.get("pin") for t in datos(A)["trabajadores"] if t["id"].startswith("t-a")))
    A.get_by_label("PIN de BETO INVENTADA").fill("5503")
    A.get_by_role("button", name="Guardar lo de las personas").click(); A.wait_for_timeout(300)
    caso("un PIN que ya tiene otra persona no se guarda, y se dice de quién es", "TRABAJADOR DE PRUEBA" in A.locator("[role=status]").last.inner_text() and all(not t.get("pin") for t in datos(A)["trabajadores"] if t["id"].startswith("t-a")), A.locator("[role=status]").last.inner_text())
    A.get_by_label("PIN de BETO INVENTADA").fill("8642"); A.get_by_label("Fecha de ingreso de ANA INVENTADA").fill("2021-03-15")
    A.get_by_role("button", name="Guardar lo de las personas").click(); A.wait_for_timeout(500)
    tr = {t["nombre"]: t for t in datos(A)["trabajadores"]}
    caso("se guardan los diez PIN y la fecha de ingreso, sin tocar el sueldo", all(tr[f"{n} INVENTADA"].get("pin") for n in NOMBRES) and tr["BETO INVENTADA"]["pin"] == "8642" and tr["ANA INVENTADA"].get("fechaIngreso") == "2021-03-15" and tr["ANA INVENTADA"].get("sueldo_dia") == 350, {n: (t.get("pin"), t.get("fechaIngreso")) for n, t in tr.items()})
    hoja = A.locator(".pin-hoja").inner_text()
    caso("la hoja para entregar trae los diez que se acaban de poner, cada uno con su nombre", A.locator(".pin-tira").count() == 10 and "BETO INVENTADA" in hoja and "8642" in hoja and "5503" not in hoja, hoja[:300])
    A.screenshot(path=os.environ.get("FOTO", "/tmp/arrancar") + "-falta.png", full_page=True)
    # ── 2 · Reentrada para quien manda ──
    ir(A, "cuadrillas-dia"); A.get_by_role("button", name="Registrar una cuadrilla").click(); A.wait_for_timeout(300)
    sel = A.get_by_label("Parcela", exact=True)
    sel.select_option("p-2"); A.wait_for_timeout(300)
    caso("al registrar una cuadrilla, escoger una parcela recién aplicada enseña «no entrar»", A.locator(".reentrada-roja").count() == 1 and "o entrar" in A.locator(".reentrada-roja").inner_text(), A.locator(".section-pad").inner_text()[:400])
    sel.select_option("p-1"); A.wait_for_timeout(300)
    caso("y en una parcela sin aplicaciones no sale nada", A.locator(".reentrada").count() == 0)
    # ── 3 · Buscador en Registro de varios ──
    ir(A, "registro-masivo"); A.locator(".reg-step select").first.select_option("p-1"); A.locator(".act-card").first.click(); A.wait_for_timeout(200)
    A.get_by_role("button", name="Continuar →").click(); A.wait_for_timeout(400)
    A.get_by_placeholder("Buscar a la persona…").fill("carla"); A.wait_for_timeout(200)
    caso("en Registro de varios, buscar «carla» deja sólo a Carla", A.locator(".reg-step .parcela-card .pc-name").all_inner_texts() == ["CARLA INVENTADA"], A.locator(".reg-step .parcela-card .pc-name").all_inner_texts()[:5])
    # ── 4 · Hoy en el rancho (Dirección) ──
    D = abre("Dirección", "7392"); D.wait_for_timeout(400)
    hoy = D.get_by_label("Hoy en el rancho").inner_text()
    caso("Dirección ve hoy: el trabajo registrado con su parcela", "Riego en SAN INVENTADO 2 (1)" in hoy, hoy)
    caso("el gasto de hoy con su importe y la aplicación de hoy", "$1,200" in hoy and "DIESEL INVENTADO" in hoy and "PRODUCTO INVENTADO" in hoy, hoy)
    caso("de quien no checó no dice «no vino»: dice que no hay registro", "Nadie ha checado entrada" in hoy and "Hay registro de " in hoy and "no vino" not in hoy.lower() and "falt" not in hoy.lower(), hoy)
    D.screenshot(path=os.environ.get("FOTO", "/tmp/arrancar") + "-hoy.png")
    caso("ninguna pantalla tronó", not (A.errs or D.errs), (A.errs + D.errs)[:2])
malos = res.count(False)
print(f"\n{len(res) - malos}/{len(res)} pasan")
sys.exit(1 if malos else 0)

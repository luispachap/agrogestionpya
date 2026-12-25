"""La página de cada parcela (Luis, 17 dic: «haz lo mejor por la navegabilidad, intuitividad y cohesión»): junta lo de
la parcela y registra ahí mismo con la parcela ya puesta. Datos inventados, sin red.
Uso:  npx vite --port 5173 &   →   python3 pruebas/parcela_navegador.py"""
import sys as _sys, pathlib as _pl; _sys.path.insert(0, str(_pl.Path(__file__).parent / "apoyo")); import dialogos as _preguntas
import pathlib, os
from playwright.sync_api import sync_playwright
aqui = pathlib.Path(__file__).parent
g = {"__file__": str(aqui / "recorrido_navegador.py")}
exec((aqui / "recorrido_navegador.py").read_text(encoding="utf8").split("with sync_playwright()")[0], g)
if os.environ.get("PUERTO"): g["URL"] = f"http://localhost:{os.environ['PUERTO']}/"
g["SEMILLA"].update({
    "ranchos": [{"id": "ra1", "nombre": "RANCHO INVENTADO"}],
    "parcelas": [{"id": "pa1", "nombre": "PARCELA INVENTADA", "ranchoId": "ra1", "hectareas": 4, "cultivo": "Ajo"},
                 {"id": "pa2", "nombre": "PARCELA SIN NADA", "ranchoId": "ra1", "hectareas": 0, "cultivo": ""}],
    "siembras": [{"id": "s1", "parcelaId": "pa1", "cultivoNombre": "Ajo", "fechaSiembra": "2026-10-01", "estado": "activa", "superficie": 4}],
    "actividades": [{"id": "a1", "parcelaId": "pa1", "fecha": "2026-12-10", "tipo": "Deshierbe", "trabajadorId": "t-prueba", "trabajadorNombre": "TRABAJADOR DE PRUEBA", "costoTotal": 350, "costoMO": 350, "horas_trab": 8},
                    {"id": "a2", "parcelaId": "pa2", "fecha": "2026-12-12", "tipo": "Barbecho", "costoTotal": 999}],
    "aplicaciones": [{"id": "ap1", "parcelaId": "pa1", "fecha": "2026-12-11", "tipo": "Fungicida", "productos": [{"nombre": "PRODUCTO INVENTADO", "cantidad": 2}]}],
    "bitacora": [{"id": "b1", "parcelaId": "pa1", "fecha": "2026-12-09", "tipo": "observacion", "texto": "Se ve parejo"}],
})
res = []
def caso(n, ok, det=""): res.append(ok); print(("PASA  " if ok else "FALLA ") + n + (" — " + str(det) if det else ""))
def ayudas(pg):
    bt = pg.get_by_role("button", name="Ocultar las ayudas")
    if bt.count(): bt.first.click(); pg.wait_for_timeout(200)
def abrir_parcela(pg, nombre):
    pg.evaluate("p => window.__agroIr(p)", "panel-parcelas"); pg.wait_for_timeout(900); ayudas(pg)
    pg.locator(".card", has_text=nombre).last.click(); pg.wait_for_timeout(700)
with sync_playwright() as p:
    b = p.chromium.launch()
    def aparato(pin, quien):
        ctx = b.new_context(viewport={"width": 360, "height": 780})
        ctx.route("**/*", lambda r: r.continue_() if "localhost" in r.request.url else r.abort())
        pg = ctx.new_page(); pg.errs = []; pg.on("pageerror", lambda e: pg.errs.append(str(e))); _preguntas.conectar(pg, lambda d: d.dismiss())
        g["sembrar"](pg); g["entrar"](pg, quien, pin); pg.wait_for_timeout(400); return pg
    A = aparato("7391", "Admin")
    abrir_parcela(A, "PARCELA INVENTADA")
    t = A.locator("body").inner_text()
    caso("tocar una parcela abre SU página con su nombre arriba", "PARCELA INVENTADA" in A.locator(".top-bar h2").first.inner_text(), A.locator(".top-bar h2").all_inner_texts())
    caso("la cabeza dice cultivo, rancho, hectáreas y día desde la siembra", "Ajo" in t and "RANCHO INVENTADO" in t and "4 ha" in t and "del ciclo" in t and "Sembrado 1 oct 2026" in t, t[:300])
    lo = A.get_by_label("Lo que se ha hecho")
    caso("lo que se ha hecho junta trabajo, aplicación y nota, lo más nuevo primero y sin lo de otra parcela",
         [x.split("\n")[0] for x in lo.locator(".parcela-renglon").all_inner_texts()] == ["Fungicida", "Deshierbe", "Nota · observación"] and "Barbecho" not in lo.inner_text(), lo.locator(".parcela-renglon").all_inner_texts())
    lo.get_by_role("button", name="Aplicaciones (1)").click(); A.wait_for_timeout(200)
    caso("se puede ver sólo una clase de cosas", lo.locator(".parcela-renglon").count() == 1)
    caso("el administrador ve el costo del ciclo", A.get_by_label("Costo del ciclo").count() == 1 and "$350" in A.get_by_label("Costo del ciclo").inner_text())
    A.get_by_label("Registrar en esta parcela").get_by_role("button", name="Aplicación").click(); A.wait_for_timeout(900); ayudas(A)
    caso("Registrar aquí → Aplicación abre la forma con ESA parcela ya puesta", "Aplicaciones" in A.locator(".top-bar h2").first.inner_text() and A.locator("select").first.input_value() == "pa1", A.locator("select").first.input_value() if A.locator("select").count() else None)
    abrir_parcela(A, "PARCELA INVENTADA")
    A.get_by_label("Registrar en esta parcela").get_by_role("button", name="Riego").click(); A.wait_for_timeout(900); ayudas(A)
    caso("Registrar aquí → Riego llega a Riego", "Riego" in A.locator(".top-bar h2").first.inner_text(), A.locator(".top-bar h2").all_inner_texts())
    abrir_parcela(A, "PARCELA SIN NADA")
    t2 = A.locator("body").inner_text()
    caso("de una parcela sin datos se dice lo que falta, sin inventar", "Falta decir qué hay sembrado" in t2 and "sin hectáreas" in t2 and "Barbecho" in t2, t2[:300])
    E = aparato("5501", "Encargado")
    abrir_parcela(E, "PARCELA INVENTADA")
    caso("el encargado ve la página pero no el costo", E.get_by_label("Lo que se ha hecho").count() == 1 and E.get_by_label("Costo del ciclo").count() == 0 and "$350" not in E.get_by_label("Lo que se ha hecho").inner_text())
    caso("ninguna pantalla tronó", not (A.errs or E.errs), (A.errs + E.errs)[:2])
    b.close()
malos = res.count(False)
print(f"\n{len(res) - malos}/{len(res)} pasan")
sys_exit = __import__("sys").exit(1 if malos else 0)

"""LA REENTRADA A LA VISTA DE QUIEN VA A ENTRAR (Luis, 28 nov). Antes sólo la veía el administrador en su tablero.
Ahora sale en la tarjeta de la parcela al registrar el trabajo (trabajador y encargado) y al checar, si el plan lo manda
ahí. En rojo «no entrar hasta…»; aparte, «no se sabe» cuando el producto no tiene su reentrada capturada. No bloquea.
Uso:  npx vite --port 5173 &   →   python3 pruebas/reentrada_navegador.py"""
import sys as _sys, pathlib as _pl; _sys.path.insert(0, str(_pl.Path(__file__).parent / "apoyo")); import dialogos as _preguntas
import os, sys, pathlib
from playwright.sync_api import sync_playwright
aqui = pathlib.Path(__file__).parent
g = {"__file__": str(aqui / "recorrido_navegador.py")}
exec((aqui / "recorrido_navegador.py").read_text(encoding="utf8").split("with sync_playwright()")[0].replace("localhost:5173", "localhost:" + os.environ.get("PUERTO", "5173")), g)
res = []
def caso(n, ok, det=""): res.append(bool(ok)); print(("PASA  " if ok else "FALLA ") + n + (" — " + str(det)[:500] if det and not ok else ""))
HOY, AYER, VIEJA = "2026-11-28", "2026-11-27", "2026-11-10"
g["SEMILLA"].update({
    "ranchos": [{"id": "r1", "nombre": "RANCHO INVENTADO"}],
    "parcelas": [{"id": "p-roja", "nombre": "LA RECIEN APLICADA", "ranchoId": "r1"}, {"id": "p-azul", "nombre": "LA SIN ETIQUETA", "ranchoId": "r1"},
                 {"id": "p-libre", "nombre": "LA LIBRE", "ranchoId": "r1"}, {"id": "p-vieja", "nombre": "LA DE HACE DIAS", "ranchoId": "r1"}, {"id": "p-cancel", "nombre": "LA CANCELADA", "ranchoId": "r1"}],
    "inventario": [{"id": "i-h", "nombre": "HERBICIDA INVENTADO", "unidad": "L", "existencia": 10, "costo_unit": 100, "reentradaDias": 3},
                   {"id": "i-f", "nombre": "FOLIAR SIN ETIQUETA", "unidad": "L", "existencia": 10, "costo_unit": 100}],
    "aplicaciones": [
        {"id": "ap1", "fecha": AYER, "parcelaId": "p-roja", "productos": [{"insumoId": "i-h", "cantidad": 1}]},
        {"id": "ap2", "fecha": HOY, "parcelaId": "p-azul", "productos": [{"insumoId": "i-f", "cantidad": 1}]},
        {"id": "ap3", "fecha": VIEJA, "parcelaId": "p-vieja", "productos": [{"insumoId": "i-h", "cantidad": 1}, {"insumoId": "i-f", "cantidad": 1}]},
        {"id": "ap4", "fecha": HOY, "parcelaId": "p-cancel", "productos": [{"insumoId": "i-h", "cantidad": 1}], "cancelado": {"motivo": "no se aplicó", "por": "ADMIN"}}],
    "indicaciones": [{"id": "i-t", "tipo": "tarea", "estado": "mandada", "fecha": HOY, "asignadoA": "t-prueba", "parcelaId": "p-roja", "resumen": "Te vas a La Recién Aplicada a deshierbar.", "deQuien": "ENCARGADO DE PRUEBA", "tareaId": "ta1"}],
})
ir = lambda pg, p: (pg.evaluate("p => window.__agroIr(p)", p), pg.wait_for_timeout(600))
tarjeta = lambda pg, nombre: pg.locator(".parcela-card", has_text=nombre).first.inner_text()
with sync_playwright() as p:
    b = p.chromium.launch()
    def abre(tarjeta_, clave):
        ctx = b.new_context(viewport={"width": 390, "height": 800}, timezone_id="America/Mexico_City")
        ctx.route("**/*", lambda r: r.continue_() if "localhost" in r.request.url else r.abort())
        pg = ctx.new_page(); pg.errs = []; pg.on("pageerror", lambda e: pg.errs.append(str(e))); pg.on("dialog", lambda d: d.accept()); _preguntas.conectar(pg, lambda d: d.accept())
        pg.clock.install(time="2026-11-28T15:00:00Z"); g["sembrar"](pg); g["entrar"](pg, tarjeta_, clave); pg.wait_for_timeout(500)
        if pg.locator(".enf").count(): pg.locator(".enf").last.click(); pg.wait_for_timeout(300)
        return pg
    quien = g["SEMILLA"]["trabajadores"][0]["id"]
    g["SEMILLA"]["indicaciones"][0]["asignadoA"] = quien
    T = abre("Trabajador", "5503")
    t = tarjeta(T, "LA RECIEN APLICADA")
    caso("el trabajador ve en la tarjeta de la parcela que no se entra, hasta qué día y por qué producto", "No entrar hasta el lunes, 30 de noviembre" in t and "HERBICIDA INVENTADO" in t, t)
    t = tarjeta(T, "LA SIN ETIQUETA")
    caso("un producto sin reentrada capturada dice «no se sabe», nunca que ya se puede", "no se sabe" in t and "Pregunta antes de entrar" in t and "ya se puede" not in t.lower() and "No entrar hasta" not in t, t)
    caso("y va aparte, en otro color que el de «no entrar»", T.locator(".parcela-card", has_text="LA SIN ETIQUETA").locator(".reentrada-azul").count() == 1 and T.locator(".parcela-card", has_text="LA RECIEN APLICADA").locator(".reentrada-roja").count() == 1)
    caso("una parcela sin aplicaciones no dice nada", T.locator(".parcela-card", has_text="LA LIBRE").locator(".reentrada").count() == 0)
    caso("una aplicación de hace días, ya pasada su reentrada, tampoco (ni por el producto sin dato)", T.locator(".parcela-card", has_text="LA DE HACE DIAS").locator(".reentrada").count() == 0)
    caso("una aplicación cancelada no avisa: no se aplicó", T.locator(".parcela-card", has_text="LA CANCELADA").locator(".reentrada").count() == 0)
    T.locator(".parcela-card", has_text="LA RECIEN APLICADA").first.click(); T.wait_for_timeout(400)
    caso("avisa y no bloquea: la parcela se puede escoger", T.locator(".act-card").count() > 0)
    # El encargado, al registrar a alguien
    E = abre("Encargado", "5501"); ir(E, "registrar-actividad")
    E.locator(".parcela-card").first.click(); E.wait_for_timeout(400)
    caso("el encargado lo ve igual al escoger la parcela de alguien", "No entrar hasta" in tarjeta(E, "LA RECIEN APLICADA") and "no se sabe" in tarjeta(E, "LA SIN ETIQUETA"), tarjeta(E, "LA RECIEN APLICADA"))
    # Al checar, si el plan lo manda ahí
    ir(E, "checador")
    for d in "5503": E.locator(".chk-teclas button", has_text=d).first.click()
    E.locator(".chk-teclas button.ok").click(); E.wait_for_timeout(500)
    t = E.locator(".chk-aviso").inner_text()
    caso("al checar, a quien el plan manda a esa parcela se le dice que todavía no se entra", "Te vas a La Recién Aplicada" in t and "LA RECIEN APLICADA: No entrar hasta el lunes, 30 de noviembre" in t, t)
    caso("ninguna pantalla tronó", not (T.errs or E.errs), (T.errs + E.errs)[:2])
    b.close()
malos = res.count(False)
print(f"\n{len(res) - malos}/{len(res)} pasan"); sys.exit(1 if malos else 0)

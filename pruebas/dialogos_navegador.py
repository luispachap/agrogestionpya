"""Lo que la app avisa y pregunta se ve DENTRO de la app, no en ventanas del navegador (src/avisar.js). Aquí se usan
los cuadros de verdad, con el dedo: nadie los contesta por detrás.
Uso:  npx vite --port 5173 &   →   python3 pruebas/dialogos_navegador.py"""
import json, pathlib, sys
from playwright.sync_api import sync_playwright
aqui = pathlib.Path(__file__).parent
g = {"__file__": str(aqui / "recorrido_navegador.py")}
exec((aqui / "recorrido_navegador.py").read_text(encoding="utf8").split("with sync_playwright()")[0], g)
g["SEMILLA"]["egresos"] = [{"id": "eg1765000000000ab12cd3", "fecha": "2026-12-01", "monto": 900, "categoria": "mantenimiento", "concepto": "SERVICIO INVENTADO"}]
res = []
def caso(n, ok, det=""): res.append(ok); print(("PASA  " if ok else "FALLA ") + n + ("" if ok or det == "" else f" — {det}"))
egreso = lambda pg: pg.evaluate("() => (JSON.parse(localStorage.getItem('agro_v8:local')).egresos || [])[0]")
with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={"width": 390, "height": 800}, timezone_id="America/Mexico_City")
    ctx.route("**/*", lambda r: r.continue_() if "localhost" in r.request.url else r.abort())
    pg = ctx.new_page(); ventanas = []; errs = []
    pg.on("dialog", lambda d: (ventanas.append(d.message), d.dismiss())); pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.clock.install(time="2026-12-08T10:05:00-06:00")
    g["sembrar"](pg); g["entrar"](pg, "Admin", "7391"); pg.wait_for_timeout(600)
    pg.evaluate("p => window.__agroIr(p)", "contabilidad"); pg.wait_for_timeout(700)
    if pg.locator(".tab-pill", has_text="Egresos").count(): pg.locator(".tab-pill", has_text="Egresos").first.click(); pg.wait_for_timeout(400)
    cuadro = pg.locator(".dialogo-app"); aviso = pg.locator(".aviso-app")
    cancelar = lambda: (pg.locator("button[aria-label^='Cancelar el egreso']").first.click(), pg.wait_for_timeout(400))
    cancelar()
    caso("cancelar un gasto pregunta el motivo en un cuadro de la app, no en una ventana del navegador", cuadro.count() == 1 and "¿Por qué se cancela?" in cuadro.inner_text() and not ventanas, ventanas)
    caso("el cuadro trae dónde escribir y sus dos botones, del tamaño de un dedo", cuadro.get_by_label("Tu respuesta").count() == 1 and all((cuadro.get_by_role("button", name=n).bounding_box() or {}).get("height", 0) >= 40 for n in ("No, regresar", "Guardar respuesta")))
    cuadro.get_by_role("button", name="No, regresar").click(); pg.wait_for_timeout(400)
    caso("«No, regresar» cierra el cuadro y el gasto sigue como estaba", cuadro.count() == 0 and not egreso(pg).get("cancelado"), egreso(pg))
    cancelar(); pg.keyboard.press("Escape"); pg.wait_for_timeout(400)
    caso("la tecla Escape también es «no»", cuadro.count() == 0 and not egreso(pg).get("cancelado"))
    cancelar(); cuadro.get_by_role("button", name="Guardar respuesta").click(); pg.wait_for_timeout(500)
    caso("sin motivo no se cancela, y se dice arriba, dentro de la app", aviso.count() == 1 and "Hace falta el motivo" in aviso.inner_text() and not egreso(pg).get("cancelado") and not ventanas, ventanas)
    caso("el aviso no tapa los toques: lo de abajo se puede seguir usando", pg.evaluate("() => getComputedStyle(document.querySelector('.avisos-app')).pointerEvents") == "none")
    aviso.get_by_label("Quitar el aviso").click(); pg.wait_for_timeout(300)
    caso("y se quita con su ✕", aviso.count() == 0)
    cancelar(); cuadro.get_by_label("Tu respuesta").fill("SE CAPTURÓ DOS VECES"); cuadro.get_by_role("button", name="Guardar respuesta").click(); pg.wait_for_timeout(600)
    e = egreso(pg)
    caso("con el motivo escrito, el gasto queda cancelado con ese motivo y con quién", e.get("cancelado") is True and e.get("motivoCancelacion") == "SE CAPTURÓ DOS VECES" and bool(e.get("canceladoPor")), e)
    pg.get_by_role("button", name="reactivar").first.click(); pg.wait_for_timeout(400)
    caso("reactivarlo pregunta «¿seguro?» en el cuadro, con Sí y No", cuadro.count() == 1 and "¿Reactivar este movimiento?" in cuadro.inner_text() and cuadro.get_by_label("Tu respuesta").count() == 0)
    cuadro.get_by_role("button", name="No", exact=True).click(); pg.wait_for_timeout(400)
    caso("«No» lo deja cancelado", bool(egreso(pg).get("cancelado")))
    pg.get_by_role("button", name="reactivar").first.click(); pg.wait_for_timeout(300); cuadro.get_by_role("button", name="Sí, continuar").click(); pg.wait_for_timeout(600)
    caso("«Sí, continuar» lo reactiva", not egreso(pg).get("cancelado"), egreso(pg))
    pg.clock.fast_forward(13000); pg.wait_for_timeout(300)
    caso("en todo el recorrido no se abrió ninguna ventana del navegador y nada tronó", not ventanas and not errs, (ventanas, errs[:2]))
    b.close()
print(f"\n{sum(res)}/{len(res)} pasan"); sys.exit(0 if all(res) else 1)

"""QUE SEA FÁCIL CAPTURAR (Luis, 28 nov): se mide como lo haría una persona en su teléfono. Cuántos toques cuesta
registrar una actividad y que NINGUNO pida deslizar para encontrar el botón; que el botón flotante no tape nada; que
los campos de número abran el teclado de números; que lo que se toca tenga buen tamaño; que una lista larga se pueda
buscar; y que una parcela sin datos no diga «undefined».
Uso:  npx vite --port 5173 &   →   python3 pruebas/facilidad_navegador.py"""
import os, sys, pathlib
from playwright.sync_api import sync_playwright
aqui = pathlib.Path(__file__).parent
g = {"__file__": str(aqui / "recorrido_navegador.py")}
exec((aqui / "recorrido_navegador.py").read_text(encoding="utf8").split("with sync_playwright()")[0].replace("localhost:5173", "localhost:" + os.environ.get("PUERTO", "5173")), g)
res = []
def caso(n, ok, det=""): res.append(bool(ok)); print(("PASA  " if ok else "FALLA ") + n + (" — " + str(det)[:700] if det and not ok else ""))
NOMBRES = ["ANA", "BETO", "CARLA", "DANIEL", "ELSA", "FELIPE", "GLORIA", "HUGO", "IRMA", "JAIME", "KARLA", "LUPE"]
g["SEMILLA"].update({
    "trabajadores": g["SEMILLA"]["trabajadores"] + [{"id": f"t-f{i}", "nombre": f"{n} INVENTADA", "categoria": "jornalero", "sueldo_dia": 350, "pin": str(5700 + i)} for i, n in enumerate(NOMBRES)],
    "ranchos": [{"id": "r-sf", "nombre": "SAN INVENTADO"}, {"id": "r-ca", "nombre": "EL CANAL"}],
    # Como en el arranque de verdad: parcelas con rancho y SIN cultivo ni hectáreas.
    "parcelas": [{"id": f"p-sf{i}", "nombre": f"SAN INVENTADO {i}", "ranchoId": "r-sf"} for i in range(1, 11)] + [{"id": "p-ca", "nombre": "EL CANAL", "ranchoId": "r-ca"}],
})
ir = lambda pg, p: (pg.evaluate("p => window.__agroIr(p)", p), pg.wait_for_timeout(600))
toques = []
def tocar(pg, loc, que):
    """Un toque de persona: lo que se toca tiene que estar A LA VISTA (sin deslizar) y no tapado por otra cosa."""
    loc = loc.first; loc.wait_for(state="visible", timeout=5000)
    c = loc.bounding_box(); alto = pg.viewport_size["height"]
    a_la_vista = c is not None and c["y"] >= 0 and c["y"] + c["height"] <= alto
    encima = pg.evaluate("([x, y]) => { const e = document.elementFromPoint(x, y); return e ? (e.closest('.ai-fab, .bottom-nav') ? (e.closest('.ai-fab') ? 'el botón flotante' : 'la barra de abajo') : '') : 'nada'; }", [c["x"] + c["width"] / 2, c["y"] + c["height"] / 2]) if a_la_vista else "fuera de la pantalla"
    toques.append((que, a_la_vista and not encima, encima or "", round(min(c["width"], c["height"])) if c else 0))
    if a_la_vista and not encima: loc.click()
    else: loc.scroll_into_view_if_needed(); loc.click()
    pg.wait_for_timeout(450)
def resumen(): return [t for t in toques if not t[1]]
with sync_playwright() as p:
    b = p.chromium.launch()
    def abre(tarjeta, clave, ancho=390, alto=800):
        ctx = b.new_context(viewport={"width": ancho, "height": alto})
        ctx.route("**/*", lambda r: r.continue_() if "localhost" in r.request.url else r.abort())
        pg = ctx.new_page(); pg.errs = []; pg.on("pageerror", lambda e: pg.errs.append(str(e))); pg.on("dialog", lambda d: d.accept())
        g["sembrar"](pg); g["entrar"](pg, tarjeta, clave); pg.wait_for_timeout(500)
        if pg.locator(".enf").count(): pg.locator(".enf").last.click(); pg.wait_for_timeout(300)
        return pg
    # ── 1 · El encargado registra la actividad de una persona ──
    E = abre("Encargado", "5501")
    caso("en el inicio sí está el botón flotante de Mensajes", E.locator(".ai-fab").count() == 1)
    ir(E, "registrar-actividad")
    caso("al capturar paso a paso el flotante se quita para no tapar nada", E.locator(".ai-fab").is_hidden())
    caso("con trece personas la lista trae buscador", E.get_by_placeholder("Buscar a la persona…").count() == 1)
    E.get_by_placeholder("Buscar a la persona…").fill("carla"); E.wait_for_timeout(250)
    caso("buscar «carla» deja sólo a Carla", E.locator(".parcela-card .pc-name").all_inner_texts() == ["CARLA INVENTADA"], E.locator(".parcela-card .pc-name").all_inner_texts())
    toques.clear()
    tocar(E, E.locator(".parcela-card", has_text="CARLA INVENTADA"), "la persona")
    tx = E.locator(".reg-step").inner_text()
    caso("una parcela sin cultivo ni hectáreas dice su rancho y nunca «undefined»", "undefined" not in tx and not __import__("re").search(r"· *ha|\d ha", tx) and "SAN INVENTADO 1\nSAN INVENTADO" in tx, tx[:300])
    caso("el rancho de una sola parcela no repite su nombre", "EL CANAL\nEL CANAL" not in tx)
    caso("con once parcelas también hay buscador, y se limpió lo que se había escrito", E.get_by_placeholder("Buscar la parcela…").input_value() == "")
    E.get_by_placeholder("Buscar la parcela…").fill("inv 10"); E.wait_for_timeout(250)
    tocar(E, E.locator(".parcela-card", has_text="SAN INVENTADO 10"), "la parcela")
    tocar(E, E.locator(".act-card", has_text="Riego"), "la actividad")
    tocar(E, E.get_by_role("button", name="Continuar →"), "Continuar")
    tocar(E, E.get_by_role("button", name="Registrar actividad"), "Registrar")
    E.wait_for_timeout(600)
    caso("registrar la actividad de alguien son cinco toques", len(toques) == 5, [t[0] for t in toques])
    caso("y ninguno pidió deslizar ni estaba tapado", not resumen(), resumen())
    acts = E.evaluate("() => JSON.parse(localStorage.getItem('agro_v8:local')).actividades || []")
    caso("la actividad quedó guardada con su persona, parcela y actividad", len(acts) == 1 and acts[0].get("parcelaId") == "p-sf10" and acts[0].get("tipo") == "Riego", acts and {k: acts[0].get(k) for k in ("parcelaId", "tipo", "trabajadorId")})
    # ── 2 · El trabajador registra lo suyo ──
    T = abre("Trabajador", "5503"); toques.clear()
    tocar(T, T.locator(".parcela-card", has_text="SAN INVENTADO 2"), "la parcela")
    tocar(T, T.locator(".act-card", has_text="Deshierbe"), "la actividad")
    tocar(T, T.get_by_role("button", name="Continuar →"), "Continuar")
    listo = T.locator(".reg-step .btn-accent").last
    tocar(T, listo, "Registrar"); T.wait_for_timeout(500)
    caso("el trabajador registra su día en cuatro toques, sin deslizar", len(toques) == 4 and not resumen(), resumen() or [t[0] for t in toques])
    # ── 2b · Igual que la última vez ──
    T.wait_for_timeout(3200); toques.clear()
    caso("al día siguiente se le ofrece «igual que la última vez» con lo que hizo", T.locator(".igual-ultima").count() == 1 and "Deshierbe en SAN INVENTADO 2" in T.locator(".igual-ultima").inner_text(), T.locator("body").inner_text()[:300])
    tocar(T, T.locator(".igual-ultima"), "igual que la última")
    tocar(T, T.locator(".horas-rapidas .tab-pill", has_text="6 h"), "seis horas")
    tocar(T, T.get_by_role("button", name="Continuar →"), "Continuar")
    tx = T.locator(".reg-step").inner_text()
    caso("sólo llenó la captura: todavía se revisa antes de guardar", "Deshierbe" in tx and "SAN INVENTADO 2" in tx and "6" in tx, tx[:400])
    tocar(T, T.locator(".reg-step .btn-accent").last, "Registrar"); T.wait_for_timeout(500)
    acts = T.evaluate("() => JSON.parse(localStorage.getItem('agro_v8:local')).actividades || []")
    caso("repetir lo de ayer con otras horas son cuatro toques, tres si son las mismas", len(toques) == 4 and not resumen() and len(acts) == 2 and acts[-1].get("horas_trab") == 6 and acts[-1].get("tipo") == "Deshierbe", [resumen(), len(acts), acts and acts[-1].get("horas_trab")])
    # ── 2c · Deshacer lo recién capturado ──
    T.wait_for_timeout(3000)
    caso("recién registrada, arriba se ofrece deshacerla", T.locator(".deshacer").count() == 1 and "Deshierbe" in T.locator(".deshacer").inner_text(), T.locator("body").inner_text()[:200])
    T.locator(".deshacer").get_by_role("button", name="Deshacer").click(); T.wait_for_timeout(200)
    T.get_by_role("button", name="Sí, deshacerla").click(); T.wait_for_timeout(400)
    acts = T.evaluate("() => JSON.parse(localStorage.getItem('agro_v8:local')).actividades || []")
    caso("deshacer no borra: la deja rechazada con su porqué, y la de antes ni se toca", len(acts) == 2 and acts[-1].get("estado") == "rechazado" and acts[-1].get("deshecha") is True and "deshizo" in (acts[-1].get("motivoRechazo") or "") and acts[0].get("estado") != "rechazado", [(a.get("estado"), a.get("motivoRechazo")) for a in acts])
    ir(E, "registrar-actividad"); E.get_by_placeholder("Buscar a la persona…").fill("carla"); E.wait_for_timeout(200); E.locator(".parcela-card", has_text="CARLA INVENTADA").click(); E.wait_for_timeout(400)
    caso("al encargado se le ofrece lo último de ESA persona", E.locator(".igual-ultima").count() == 1 and "Riego en SAN INVENTADO 10" in E.locator(".igual-ultima").inner_text())
    E.evaluate("p => window.__agroIr(p)", "home"); E.wait_for_timeout(300); ir(E, "registrar-actividad"); E.get_by_placeholder("Buscar a la persona…").fill("beto"); E.wait_for_timeout(200); E.locator(".parcela-card", has_text="BETO INVENTADA").click(); E.wait_for_timeout(400)
    caso("y de quien no ha registrado nada no se ofrece nada", E.locator(".igual-ultima").count() == 0)
    # ── 3 · Teclado de números y escribir encima ──
    A = abre("Admin", "7391"); ir(A, "caja"); A.get_by_role("button", name="+ Movimiento").click(); A.wait_for_timeout(400)
    monto = A.locator("input[type=number]").first
    monto.click(); A.wait_for_timeout(150)
    caso("un campo de dinero abre el teclado de números", monto.get_attribute("inputmode") == "decimal", monto.get_attribute("inputmode"))
    A.keyboard.type("50"); A.get_by_placeholder("Ej: Compra de diésel", exact=False).click(); monto.click(); A.wait_for_timeout(150); A.keyboard.type("7")
    caso("al volver a tocarlo, escribir reemplaza lo que había (no hay que borrar)", monto.input_value() == "7", monto.input_value())
    sin = A.evaluate("""async () => { const fs = [...document.querySelectorAll('input[type=number]')].filter(e => e.offsetParent); for (const f of fs) { f.focus(); await new Promise(r => setTimeout(r, 20)); } return fs.filter(f => !f.getAttribute('inputmode')).length; }""")
    caso("todos los campos de número de la pantalla lo traen", sin == 0, sin)
    # ── 4 · Tamaño de lo que se toca ──
    chicos = []
    for pag in ["contabilidad", "inventario", "nomina", "entregas", "solicitudes", "eldia", "tareas"]:
        ir(A, pag)
        chicos += A.evaluate("""p => [...document.querySelectorAll('.top-bar .btn-ghost, .tab-pill, .btn-sm, .fam-p')].filter(e => e.offsetParent).map(e => ({ p, t: (e.innerText || e.title || '‹').trim().slice(0, 20), w: Math.round(e.getBoundingClientRect().width), h: Math.round(e.getBoundingClientRect().height) })).filter(x => x.h < 40 || x.w < 40)""", pag)
    caso("regresar, las pestañas y los botones chicos miden al menos 40 px", not chicos, chicos[:8])
    # ── 5 · En computadora el botón de seguir también queda a la vista ──
    C = abre("Admin", "7391", 1280, 760); ir(C, "registrar-actividad"); toques.clear()
    tocar(C, C.locator(".parcela-card", has_text="CARLA INVENTADA"), "la persona")
    tocar(C, C.locator(".parcela-card", has_text="SAN INVENTADO 1").first, "la parcela")
    tocar(C, C.locator(".act-card", has_text="Riego"), "la actividad")
    tocar(C, C.get_by_role("button", name="Continuar →"), "Continuar")
    caso("en computadora tampoco hay que bajar a buscar «Continuar»", not resumen(), resumen())
    # ── 6 · Registro de varios y entregar del almacén ──
    ir(E, "registro-masivo"); toques.clear()
    ops = E.locator(".reg-step select").first.locator("option").all_inner_texts()
    caso("en Registro de varios la parcela sin cultivo no deja la raya colgando", "EL CANAL" in ops and "SAN INVENTADO 1 — SAN INVENTADO" in ops and not any(o.strip().endswith("—") for o in ops), ops[:4])
    E.locator(".reg-step select").first.select_option("p-ca")
    tocar(E, E.locator(".act-card", has_text="Riego"), "la actividad")
    tocar(E, E.get_by_role("button", name="Continuar →"), "Continuar")
    tocar(E, E.locator(".reg-step .parcela-card").first, "la primera persona")
    tocar(E, E.get_by_role("button", name="Continuar →"), "Continuar")
    caso("en Registro de varios «Continuar» está a la vista en los dos pasos, sin deslizar", not resumen(), resumen())
    ir(A, "entregas")
    caso("al entregar del almacén el flotante no tapa el botón", A.locator(".captura").count() == 0 or A.locator(".ai-fab").is_hidden())
    # ── 7 · Caja chica: una salida a una parcela, sin deslizar ──
    ir(A, "caja"); toques.clear()
    tocar(A, A.get_by_role("button", name="+ Movimiento"), "+ Movimiento")
    caso("al capturar en caja chica el flotante se quita", A.locator(".ai-fab").is_hidden())
    tocar(A, A.locator("input[type=number]"), "el monto"); A.keyboard.type("250")
    tocar(A, A.get_by_placeholder("Ej: Compra de diésel", exact=False), "el concepto"); A.keyboard.type("MANGUERA INVENTADA")
    tocar(A, A.get_by_label("Qué fue esta salida"), "qué fue"); A.get_by_label("Qué fue esta salida").select_option("gasto_parcela"); A.wait_for_timeout(250)
    tocar(A, A.get_by_label("De qué parcela"), "la parcela"); A.get_by_label("De qué parcela").select_option("p-ca"); A.wait_for_timeout(250)
    tocar(A, A.get_by_role("button", name="Guardar movimiento"), "Guardar"); A.wait_for_timeout(500)
    d = A.evaluate("() => JSON.parse(localStorage.getItem('agro_v8:local'))")
    cc, eg = d.get("cajachica") or [], d.get("egresos") or []
    caso("una salida de caja a una parcela son seis toques y ninguno pidió deslizar ni estaba tapado", len(toques) == 6 and not resumen(), resumen() or [t[0] for t in toques])
    caso("quedó la salida con su clase y su gasto ligado a la parcela, una vez", len(cc) == 1 and cc[0].get("clase") == "gasto_parcela" and float(cc[0].get("monto")) == 250 and len(eg) == 1 and eg[0].get("parcelaId") == "p-ca" and eg[0].get("cajachicaId") == cc[0]["id"], [cc, eg])
    # ── 8 · Pagos al personal: pagarle a alguien lo de su semana ──
    ir(A, "registrar-actividad"); A.get_by_placeholder("Buscar a la persona…").fill("carla"); A.wait_for_timeout(200)
    A.locator(".parcela-card", has_text="CARLA INVENTADA").click(); A.wait_for_timeout(300); A.locator(".parcela-card", has_text="EL CANAL").first.click(); A.wait_for_timeout(300)
    A.locator(".act-card", has_text="Riego").click(); A.get_by_role("button", name="Continuar →").click(); A.wait_for_timeout(300); A.get_by_role("button", name="Registrar actividad").click(); A.wait_for_timeout(3400)
    ir(A, "nomina"); A.locator(".card", has_text="CARLA INVENTADA").get_by_role("button", name="Registrar pago").scroll_into_view_if_needed(); toques.clear()
    tocar(A, A.locator(".card", has_text="CARLA INVENTADA").get_by_role("button", name="Registrar pago"), "Registrar pago")
    m = A.locator(".modal-sheet")
    caso("el pago ya trae lo pendiente y el efectivo: no hay que escribir nada", m.locator("#pg-monto").input_value() == "350" and m.locator("#pg-medio").input_value() == "efectivo", [m.locator("#pg-monto").input_value(), m.locator("#pg-medio").input_value()])
    tocar(A, m.get_by_role("button", name="Registrar pago"), "confirmar el pago"); A.wait_for_timeout(600)
    caso("pagarle a alguien lo de su semana son dos toques, sin deslizar dentro de la ventana", len(toques) == 2 and not resumen(), resumen() or [t[0] for t in toques])
    tx = A.locator(".card", has_text="CARLA INVENTADA").first.inner_text()
    caso("queda entregado y sin pendiente", "Entregado\n$350" in tx.replace("\n\n", "\n") and "Pendiente\n$0" in tx.replace("\n\n", "\n"), tx[:300])
    caso("ninguna pantalla tronó", not (E.errs or T.errs or A.errs or C.errs), (E.errs + T.errs + A.errs + C.errs)[:2])
malos = res.count(False)
print(f"\n{len(res) - malos}/{len(res)} pasan")
sys.exit(1 if malos else 0)

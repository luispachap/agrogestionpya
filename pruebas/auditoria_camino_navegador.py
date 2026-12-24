"""CERRAR LA APP A MEDIO SUBIR (24 dic). Con la señal del rancho, lo que se acaba de guardar puede tardar medio minuto en llegar a la
nube. Si en ese rato la persona cierra la app, antes se quedaba sólo en su teléfono: ahí se veía guardado, en los demás no existía, y
nada lo decía. Ahora lo que va en camino queda anotado y al volver a abrir se manda otra vez, una sola vez, sin encimarle lo viejo a lo
que otro haya corregido mientras. Datos inventados, nube de imitación: no toca producción.
Uso:  VITE_SUPABASE_URL=http://localhost:5199 VITE_SUPABASE_ANON_KEY=prueba npx vite --port 5174 &
      python3 pruebas/auditoria_camino_navegador.py"""
import sys as _sys, pathlib as _pl; _sys.path.insert(0, str(_pl.Path(__file__).parent / "apoyo")); import dialogos as _preguntas
import json, logging, os, sys
logging.getLogger("asyncio").setLevel(logging.CRITICAL)      # cerrar la página con subidas colgadas es justo lo que se prueba; Playwright lo cuenta como error
import nube_entera as N
from playwright.sync_api import sync_playwright
URL = "http://localhost:%s/" % os.environ.get("PUERTO", "5174"); res = []
def caso(n, ok, det=""): res.append(bool(ok)); print(("PASA  " if ok else "FALLA ") + n + (" — " + str(det)[:700].replace("\n", " | ") if det and not ok else ""), flush=True)
UNO = N.cuenta(1, "uno@prueba.invalid", "ADMIN DE PRUEBA", "superadmin"); DOS = N.cuenta(2, "dos@prueba.invalid", "OTRO ADMINISTRADOR", "admin")
nube = N.Nube([UNO, DOS]); E = {"_espacio": "localhost"}
nube.t["ranchos"] = {"r1": {"id": "r1", "nombre": "RANCHO INVENTADO", "datos": E, "actualizado": "2026-11-01T00:00:00Z"}}
# La señal: "bien"; "nada_contesta": lo que se guarda sale y no llega ni contesta; "llega_y_no_contesta": la nube lo guarda y la respuesta se pierde.
senal = {"como": "bien"}; colgados = []
class SinRespuesta:
    def __init__(self, route): self.request = route.request
    def fulfill(self, **k): pass
    def abort(self, *a): pass
def red(route):
    r = route.request; guarda = r.method in ("POST", "PATCH") and "/rest/v1/" in r.url and "/rpc/" not in r.url
    if guarda and senal["como"] == "nada_contesta": colgados.append(route); return
    if guarda and senal["como"] == "llega_y_no_contesta": colgados.append(route); return nube(SinRespuesta(route))
    return nube(route)
COLA = "() => JSON.parse(localStorage.getItem('agro_cola_v8:localhost') || '[]').length"
NOTA = "() => JSON.parse(localStorage.getItem('agro_camino_v8:localhost') || '[]')"
AQUI = "t => JSON.parse(JSON.stringify((window.__agroDatos || {})[t] || []))"
def enNube(tabla): return [dict(v.get("datos") or {}, **{k: x for k, x in v.items() if k != "datos"}) for v in nube.t.get(tabla, {}).values()]
def espera(pg, cuando, seg=25):
    for _ in range(seg * 4):
        if cuando(): return True
        pg.wait_for_timeout(250)
    return cuando()
ir = lambda pg, p: (pg.evaluate("p => window.__agroIr(p)", "home"), pg.wait_for_timeout(250), pg.evaluate("p => window.__agroIr(p)", p), pg.wait_for_timeout(700))

with sync_playwright() as p:
    b = p.chromium.launch(); errs = []
    def telefono():
        ctx = b.new_context(**{k: v for k, v in p.devices["Pixel 7"].items() if k != "default_browser_type"}, timezone_id="America/Mexico_City", service_workers="block")
        ctx.route("**/*", lambda r: r.continue_() if "localhost" in r.request.url else r.abort()); ctx.route(N.NUBE + "/**", red); return ctx
    def abre(ctx, cuenta=None):
        pg = ctx.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)[:300])); _preguntas.conectar(pg, lambda d: d.accept("Se capturó dos veces") if d.type == "prompt" else d.accept())
        pg.goto(URL); pg.wait_for_selector("#root > *", state="attached"); pg.wait_for_timeout(1500)
        if cuenta: pg.get_by_placeholder("Tu correo o tu PIN").fill(cuenta["correo"]); pg.get_by_placeholder("Contraseña", exact=True).fill("contrasena-larga-1"); pg.get_by_role("button", name="Entrar").click()
        espera(pg, lambda: pg.locator(".login-bg").count() == 0, 12); pg.wait_for_timeout(2500); return pg
    def deuda(pg, quien, concepto, monto):
        ir(pg, "proveedores"); pg.locator(".tab-pill", has_text="Créditos").click(); pg.wait_for_timeout(300); pg.locator(".top-bar button", has_text="+").click(); pg.wait_for_timeout(300)
        pg.get_by_label("Nombre del proveedor").fill(quien); pg.get_by_role("button", name="Dinero").first.click(); pg.locator("#deu-conc").fill(concepto); pg.locator("#deu-monto").fill(str(monto))
        pg.get_by_role("button", name="Guardar la deuda").click(); pg.wait_for_timeout(900)
    suya = lambda filas, concepto: [x for x in filas if x.get("concepto") == concepto]

    # ── La nube no alcanzó a contestar y se cerró la app ──
    ctx = telefono(); A = abre(ctx, UNO); senal["como"] = "nada_contesta"; deuda(A, "CLIENTE INVENTADO", "ADELANTO QUE IBA EN CAMINO", 4000)
    aqui = suya(A.evaluate(AQUI, "creditos"), "ADELANTO QUE IBA EN CAMINO")
    caso("con mala señal, la deuda ya se ve en el teléfono y todavía no está en la nube ni en la cola", len(aqui) == 1 and not suya(enNube("creditos"), "ADELANTO QUE IBA EN CAMINO") and A.evaluate(COLA) == 0, [aqui, A.evaluate(COLA)])
    nota = A.evaluate(NOTA); caso("queda anotado cuál va en camino, sin decir cuánto ni de quién", len(aqui) == 1 and any(aqui[0]["id"] in n for n in nota) and "4000" not in json.dumps(nota) and "CLIENTE" not in json.dumps(nota), nota)
    ir(A, "respaldo"); boton = A.get_by_role("button", name="Recargar este dispositivo desde la nube")
    if boton.count(): boton.click(); A.wait_for_timeout(600)
    caso("mientras algo va en camino no deja borrar la copia de este teléfono, y dice por qué", "nube todavía no contesta" in A.locator("body").inner_text(), A.locator("body").inner_text()[:300])
    A.close(); senal["como"] = "bien"; A = abre(ctx)
    llego = espera(A, lambda: len(suya(enNube("creditos"), "ADELANTO QUE IBA EN CAMINO")) == 1); en = suya(enNube("creditos"), "ADELANTO QUE IBA EN CAMINO")
    caso("al volver a abrir la app, la deuda sube sola", llego and en[0]["id"] == aqui[0]["id"] and float(en[0]["monto"]) == 4000, en)
    pv = [x for x in enNube("proveedores") if x.get("nombre") == "CLIENTE INVENTADO"]
    caso("y sube con todo lo que se guardó con ella: el proveedor que nació ahí", espera(A, lambda: len([x for x in enNube("proveedores") if x.get("nombre") == "CLIENTE INVENTADO"]) == 1), pv)
    caso("lo que ya subió deja de estar anotado", espera(A, lambda: A.evaluate(NOTA) == [], 10), A.evaluate(NOTA))
    ctxB = telefono(); B = abre(ctxB, DOS); caso("el otro teléfono la ve, una sola vez", len(suya(B.evaluate(AQUI, "creditos"), "ADELANTO QUE IBA EN CAMINO")) == 1, B.evaluate(AQUI, "creditos"))

    # ── Sí había llegado; sólo se perdió la respuesta ──
    senal["como"] = "llega_y_no_contesta"; deuda(A, "CLIENTE INVENTADO", "ADELANTO QUE SI LLEGO", 7000)
    caso("la nube lo guardó y el teléfono no se enteró", len(suya(enNube("creditos"), "ADELANTO QUE SI LLEGO")) == 1 and len(A.evaluate(NOTA)) > 0, A.evaluate(NOTA)); senal["como"] = "bien"; A.close()
    cid = suya(enNube("creditos"), "ADELANTO QUE SI LLEGO")[0]["id"]; fila = nube.t["creditos"][cid]                    # mientras, otro teléfono le corrigió la nota
    fila["datos"] = {**fila["datos"], "notas": "LO CORRIGIO EL OTRO"}; fila["actualizado"] = "2099-01-01T00:00:00.000+00:00"
    A = abre(ctx); espera(A, lambda: A.evaluate(NOTA) == [], 15); A.wait_for_timeout(1500); en = suya(enNube("creditos"), "ADELANTO QUE SI LLEGO")
    caso("al volver no se duplica ni le encima lo viejo a lo que el otro corrigió", len(en) == 1 and en[0].get("notas") == "LO CORRIGIO EL OTRO" and A.evaluate(NOTA) == [], [en, A.evaluate(NOTA)])
    ya = suya(A.evaluate(AQUI, "creditos"), "ADELANTO QUE SI LLEGO"); caso("y este teléfono se queda con lo corregido", len(ya) == 1 and ya[0].get("notas") == "LO CORRIGIO EL OTRO", ya)

    # ── Se fue la señal del todo: eso ya lo cuidaba la cola, y así sigue ──
    ctx.set_offline(True); A.wait_for_timeout(400); deuda(A, "CLIENTE INVENTADO", "ADELANTO SIN SEÑAL", 900)
    caso("sin señal se va a la cola y no se anota como en camino", A.evaluate(COLA) > 0 and A.evaluate(NOTA) == [], [A.evaluate(COLA), A.evaluate(NOTA)])
    ctx.set_offline(False); caso("y sube al volver la señal, una sola vez", espera(A, lambda: len(suya(enNube("creditos"), "ADELANTO SIN SEÑAL")) == 1 and A.evaluate(COLA) == 0), enNube("creditos"))
    caso("nada tronó", not errs, errs[:3]); b.close()
print(f"\n{sum(res)}/{len(res)} pasan"); sys.exit(0 if all(res) else 1)

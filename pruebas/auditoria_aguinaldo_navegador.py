"""AUDITORÍA FUNCIONAL · LAS PRESTACIONES DE QUIEN COBRA POR SEMANA VAN SOBRE LA SEMANA ENTRE 7 (Luis, 23 nov: «el
aguinaldo se calcula en base a salario semanal entre 7, ése es el verdadero salario diario»), mientras su día de pago y de
costo sigue siendo la semana entre 6. Cuenta de administrador, 390 px, nube de imitación, datos inventados.
Y desde el 23 dic, EL AGUINALDO DE TODOS EN UNA HOJA: el aviso del inicio, corregir, la lista para firmar, dejarlo dicho,
pagarlo en dos tandas (transferencia y efectivo) y que la cuenta de cada quien cuadre.
Uso:  VITE_SUPABASE_URL=http://localhost:5199 VITE_SUPABASE_ANON_KEY=prueba npx vite --port 5174 &
      python3 pruebas/auditoria_aguinaldo_navegador.py   (URL=… para otro puerto)"""
import sys as _sys, pathlib as _pl; _sys.path.insert(0, str(_pl.Path(__file__).parent / "apoyo")); import dialogos as _preguntas
import datetime, os, pathlib, re, sys
sys.path.insert(0, str(pathlib.Path(__file__).parent / "apoyo")); import nube_entera as N
from playwright.sync_api import sync_playwright
URL = os.environ.get("URL", "http://localhost:5174/"); HOY = "2026-11-19"
res = []
def caso(n, ok, det=""): res.append(bool(ok)); print(("PASA  " if ok else "FALLA ") + n + (" — " + str(det)[:700] if det and not ok else ""), flush=True)
plano = lambda t: t.replace("\n", " | ")
ADM = N.cuenta(1, "admin@prueba.invalid", "ADMIN DE PRUEBA", "superadmin")
nube = N.Nube([ADM]); E = {"_espacio": "localhost"}; V = "2026-11-01T00:00:00Z"; t = nube.t
t["ranchos"] = {"r1": {"id": "r1", "nombre": "RANCHO INVENTADO", "datos": E, "actualizado": V}}
t["parcelas"] = {"p1": {"id": "p1", "nombre": "PARCELA UNO", "rancho_id": "r1", "datos": {"hectareas": 2, "cultivo": "Ajo", **E}, "actualizado": V}}
H = [{"desde": "2024-11-01", "sueldo_dia": 583.33, "anterior": 583.33, "sueldo_semana": 3500}]
t["trabajadores"] = {"t-carlos": {"id": "t-carlos", "nombre": "CARLOS INVENTADO", "pin": "4111", "datos": {"categoria": "jornalero", "sueldo_semana": 3500, "sueldo_dia": 583.33, "fechaIngreso": "2024-11-01", "historialSueldo": H, **E}, "actualizado": V}}
ir = lambda pg, p: (pg.evaluate("p => window.__agroIr(p)", "home"), pg.wait_for_timeout(250), pg.evaluate("p => window.__agroIr(p)", p), pg.wait_for_timeout(600))
tarjeta = lambda pg, nombre: pg.locator(".card", has_text=nombre).last
modal = lambda pg: pg.locator(".modal-sheet")
def tab(pg, nombre):
    # Lo que no está arriba vive en «Más ▾» (Luis, 17 dic).
    t = pg.locator(".tab-pill:not(.mas)", has_text=nombre)
    if not t.count() and pg.locator(".tab-pill.mas").count():
        if not pg.locator(".mas-op", has_text=nombre).count(): pg.locator(".tab-pill.mas").first.click(); pg.wait_for_timeout(200)
        t = pg.locator(".mas-op", has_text=nombre)
    t.first.click(); pg.wait_for_timeout(350)

with sync_playwright() as p:
    b = p.chromium.launch(); errs = []
    reloj = {"ms": None}
    def tic(): reloj["ms"] += 40; return datetime.datetime.fromtimestamp(reloj["ms"] / 1000, datetime.timezone.utc)
    nube.reloj = lambda: tic() if reloj["ms"] else datetime.datetime.now(datetime.timezone.utc)
    ctx = b.new_context(viewport={"width": 390, "height": 820}, timezone_id="America/Mexico_City", service_workers="block")
    ctx.route("**/*", lambda r: r.continue_() if "localhost" in r.request.url else r.abort()); ctx.route(N.NUBE + "/**", nube)
    A = ctx.new_page(); A.on("pageerror", lambda e: errs.append(str(e))); A.on("dialog", lambda d: d.accept()); _preguntas.conectar(A, lambda d: d.accept())
    A.clock.install(time=f"{HOY}T06:30:00-06:00"); A.goto(URL); A.wait_for_selector("#root > *", state="attached"); A.wait_for_timeout(1500); reloj["ms"] = A.evaluate("() => Date.now()")
    A.get_by_placeholder("Tu correo o tu PIN").fill(ADM["correo"]); A.get_by_placeholder("Contraseña", exact=True).fill("contrasena-larga-1"); A.get_by_role("button", name="Entrar").click()
    for _ in range(30):
        A.wait_for_timeout(300)
        if A.locator(".login-bg").count() == 0: break
    A.wait_for_timeout(2500)
    ir(A, "nomina"); tab(A, "Prestaciones")
    A.get_by_label(re.compile("fecha de corte")).fill("2026-07-01"); A.locator(".form-group", has_text="fecha de corte").get_by_role("button", name="Guardar").click(); A.wait_for_timeout(800)
    tarjeta(A, "CARLOS INVENTADO").get_by_role("button", name="Ver mes por mes").click(); A.wait_for_timeout(400)
    c = plano(tarjeta(A, "CARLOS INVENTADO").inner_text())
    caso("el aguinaldo de julio de quien cobra $3,500 por semana sale de 500 por día (la semana entre 7), y lo dice", "Julio de 2026 · Aguinaldo: $636.99" in c and "× $500 (su sueldo de la semana ($3,500) entre 7, su salario diario" in c, c[:900])
    caso("y no de 583.33 (la semana entre 6, que es su día de pago y de costo)", "583.33 (" not in c, c[:600])
    tarjeta(A, "CARLOS INVENTADO").get_by_role("button", name="Determinar").click()
    A.get_by_label("Qué prestación").select_option("aguinaldo"); A.get_by_label("De qué periodo").select_option("2026"); A.wait_for_timeout(300)
    m = plano(modal(A).inner_text())
    # Calculado hasta hoy (19 nov): 15 días × 323 de 365 × $500 = $6,636.99.
    caso("al determinar el aguinaldo 2026 propone, hasta hoy, 15 días × 323/365 × $500 = $6,636.99, sin imponerlo", "saldrían $6,636.99" in m and "× $500 (su sueldo de la semana ($3,500) entre 7" in m, m[:500])
    ctx.close()

    # ══ EL DE TODOS, EN UNA HOJA (23 dic): cinco personas, una sin fecha de ingreso y una que ya no trabaja ══
    HD = [{"desde": "2020-01-06", "sueldo_dia": 583.33, "anterior": 583.33, "sueldo_semana": 3500}]
    def persona(i, nombre, **mas): t["trabajadores"][i] = {"id": i, "nombre": nombre, "pin": "", "datos": {"categoria": "jornalero", "sueldo_semana": 3500, "sueldo_dia": 583.33, "historialSueldo": HD, **mas, **E}, "actualizado": V}
    persona("t-ana", "ANA INVENTADA", fechaIngreso="2020-01-06"); persona("t-beto", "BETO INVENTADO", fechaIngreso="2026-07-06"); persona("t-delia", "DELIA INVENTADA"); persona("t-eva", "EVA INVENTADA", fechaIngreso="2020-01-06", activo=False, fuera={"desde": "2026-12-01", "motivo": "ya no trabaja aquí"})
    t.setdefault("asistencia", {})["as1"] = {"id": "as1", "fecha": "2026-12-22", "trabajador_id": "t-ana", "datos": {"trabajadorId": "t-ana", "presente": True, "fecha": "2026-12-22", **E}, "actualizado": V}
    ctx = b.new_context(viewport={"width": 390, "height": 820}, timezone_id="America/Mexico_City", service_workers="block"); reloj["ms"] = None
    ctx.route("**/*", lambda r: r.continue_() if "localhost" in r.request.url else r.abort()); ctx.route(N.NUBE + "/**", nube)
    B = ctx.new_page(); B.on("pageerror", lambda e: errs.append(str(e))); B.on("dialog", lambda d: d.accept()); _preguntas.conectar(B, lambda d: d.accept())
    B.clock.install(time="2026-12-23T17:30:00-06:00"); B.goto(URL); B.wait_for_selector("#root > *", state="attached"); B.wait_for_timeout(1500); reloj["ms"] = B.evaluate("() => Date.now()")
    B.get_by_placeholder("Tu correo o tu PIN").fill(ADM["correo"]); B.get_by_placeholder("Contraseña", exact=True).fill("contrasena-larga-1"); B.get_by_role("button", name="Entrar").click()
    for _ in range(30):
        B.wait_for_timeout(300)
        if B.locator(".login-bg").count() == 0: break
    B.wait_for_timeout(2500)
    FOTOS = os.environ.get("FOTOS")
    def foto(n):
        if FOTOS: B.screenshot(path=f"{FOTOS}/{n}.png", full_page=True)
    evs = lambda tp: [r for r in t.get("eventos", {}).values() if r.get("tipo") == tp and "2026-12-23" in str(r.get("datos", {}).get("capturado") or r.get("capturado") or r.get("datos", {}))]
    def subio(seg=40):
        for _ in range(seg * 2):
            B.wait_for_timeout(500)
            if B.evaluate("() => JSON.parse(localStorage.getItem('agro_cola_v8:localhost') || '[]').length") == 0: return True
        return False
    hoja = lambda: B.get_by_role("region", name="Aguinaldo de 2026")
    if B.locator(".enf", has_text="El rancho").count(): B.locator(".enf", has_text="El rancho").click(); B.wait_for_timeout(500)
    nota = B.get_by_label("Recordatorio del aguinaldo"); tx = plano(nota.inner_text()) if nota.count() else ""
    caso("el inicio dice que falta registrar el aguinaldo, de cuántos y cuánto es, en un renglón con «Ahora no», y sólo ese recordatorio", "Aguinaldo de 2026: falta registrar el de 4 personas ($18,678.08)." in tx and B.get_by_role("note").count() == 1 and "Ahora no" in tx and nota.bounding_box()["height"] < 110, tx); foto("ag-01-inicio")
    nota.get_by_text("Abrir la hoja").click(); B.wait_for_timeout(1200)
    if B.get_by_role("button", name="Ocultar las ayudas").count(): B.get_by_role("button", name="Ocultar las ayudas").first.click(); B.wait_for_timeout(300)
    tx = plano(hoja().inner_text()) if hoja().count() else ""
    caso("abre derecho en la hoja, con cada quien y su cuenta", "ANA INVENTADA | 15 días × $500 | $7,500" in tx and "CARLOS INVENTADO | 15 días × $500 | $7,500" in tx and "BETO INVENTADO | 7.36 días × $500 | $3,678.08" in tx and "$18,678.08" in tx, tx[:1200]); foto("ag-02-hoja")
    caso("a quien no tiene fecha de ingreso no se le inventa: dice qué falta y deja poner la cifra; quien ya no trabaja no sale", "fecha de ingreso" in tx.split("DELIA INVENTADA")[1][:80] and B.get_by_label("Aguinaldo de DELIA INVENTADA").count() == 1 and "EVA INVENTADA" not in tx.split("Total | ")[0] and "también le toca su parte (LFT, art. 87): EVA INVENTADA" in tx, tx[:1600])
    hoja().get_by_role("button", name="Corregir un importe").click(); B.wait_for_timeout(200); B.get_by_label("Aguinaldo de BETO INVENTADO").fill("3000"); B.wait_for_timeout(200)
    caso("poner menos de lo que le toca se avisa", "Es menos de lo que le toca ($3,678.08)" in hoja().inner_text(), plano(hoja().inner_text())[:900])
    B.get_by_label("Aguinaldo de BETO INVENTADO").fill(""); B.get_by_label("Aguinaldo de ANA INVENTADA").fill("8000"); hoja().get_by_role("button", name="Listo, así queda").click(); B.wait_for_timeout(200)
    caso("lo corregido cambia el total", "$19,178.08" in hoja().inner_text(), plano(hoja().inner_text())[:300])
    hoja().get_by_role("button", name="Lista para firmar").click(); B.wait_for_timeout(500); h = plano(B.locator(".hoja-pdf").inner_text()); foto("ag-03-lista")
    caso("la lista para firmar trae a cada quien, su importe, el total, la columna de firma y que no es el CFDI", "AGUINALDO 2026" in h.upper() and "FIRMA" in h.upper() and "ANA INVENTADA" in h and "$8,000" in h and "$19,178.08" in h and "no sustituye el CFDI" in h, h[:900])
    B.get_by_role("button", name="‹ Regresar").click(); B.wait_for_timeout(300)
    # A dos se les pagó el viernes 18 por transferencia
    hoja().get_by_role("button", name="Ya se les pagó").click(); B.wait_for_timeout(300)
    B.get_by_label("Se le pagó a BETO INVENTADO").uncheck(); B.wait_for_timeout(150)
    hoja().get_by_role("button", name=re.compile("Registrar el pago de 2: \\$15,500")).click(); B.wait_for_timeout(300)
    caso("sin decir con qué se pagó no se registra", "Falta con qué se les pagó" in hoja().inner_text() and not evs("pago_prestacion"), plano(hoja().inner_text())[-500:])
    B.locator("#ag-dia").fill("2026-12-18"); hoja().get_by_role("button", name="Transferencia").click(); foto("ag-04-pagar"); hoja().get_by_role("button", name=re.compile("Registrar el pago de 2")).click(); B.wait_for_timeout(900)
    ok = subio(); B.wait_for_timeout(1500); tx = plano(hoja().inner_text())
    dt = [r for r in t["eventos"].values() if r.get("tipo") == "prestacion_determinada"]; pg_ = [r for r in t["eventos"].values() if r.get("tipo") == "pago_prestacion"]
    caso("un toque deja dicho y pagado el de los dos, con el día en que se pagó, y la base lo autoriza", ok and len(dt) == 2 and len(pg_) == 2 and all(r.get("validacion") == "autorizado" for r in dt + pg_) and all(r.get("fecha") == "2026-12-18" for r in pg_) and not nube.rechazos, [ok, [(r.get("tipo"), r.get("fecha"), r.get("validacion")) for r in dt + pg_], getattr(nube, "rechazos", None)])
    caso("en la hoja salen pagados el viernes 18 y ya no se ofrecen; faltan los otros dos", tx.count("Pagado el viernes 18") == 2 and "Falta el de 2 personas" in tx, tx[:900])
    # A los otros dos se les deja dicho y después se les paga en efectivo
    B.get_by_label("Aguinaldo de DELIA INVENTADA").fill("5000"); B.wait_for_timeout(150)
    hoja().get_by_role("button", name="Todavía no: sólo dejar dicho cuánto es").click(); B.wait_for_timeout(900); ok = subio(); B.wait_for_timeout(1200); tx = plano(hoja().inner_text())
    caso("dejarlo dicho no lo paga: sale lo que se debe y a cuántos", ok and "faltan por pagar $8,678.08 a 2 personas" in tx and "BETO INVENTADO | Dicho · se le deben $3,678.08" in tx, tx[:900]); foto("ag-05-dicho")
    ir(B, "aldia"); ent = [B.locator("input[aria-label^='Qué hay que pagar']").nth(i).input_value() for i in range(B.locator("input[aria-label^='Qué hay que pagar']").count())]; cu = [B.locator("input[aria-label^='Cuánto']").nth(i).input_value() for i in range(B.locator("input[aria-label^='Cuánto']").count())]
    caso("lo dicho y sin pagar entra solo en ¿Alcanza?", any("Aguinaldo de 2026" in x for x in ent) and "8678.08" in cu, [ent, cu])
    ir(B, "home"); nota = B.get_by_label("Recordatorio del aguinaldo"); caso("y el inicio dice cuánto falta por pagar", nota.count() == 1 and "faltan por pagar $8,678.08" in nota.inner_text(), nota.inner_text() if nota.count() else "no sale")
    nota.get_by_text("Abrir la hoja").click(); B.wait_for_timeout(900); hoja().get_by_role("button", name="Ya se les pagó").click(); B.wait_for_timeout(200); hoja().get_by_role("button", name="Efectivo").click(); hoja().get_by_role("button", name=re.compile("Registrar el pago de 2: \\$8,678.08")).click(); B.wait_for_timeout(900)
    ok = subio(); B.wait_for_timeout(1200); tx = plano(hoja().inner_text())
    caso("con el último pago queda cerrado: a las cuatro personas ya se les pagó, una sola vez a cada una", ok and "A las 4 personas ya se les pagó" in tx and "Ya se les pagó" not in [x.strip() for x in tx.split(" | ")] and len([r for r in t["eventos"].values() if r.get("tipo") == "pago_prestacion"]) == 4, tx[:500]); foto("ag-06-listo")
    c = plano(tarjeta(B, "ANA INVENTADA").inner_text())
    caso("la cuenta de cada quien cuadra: determinado y pagado $8,000, y no se le debe aguinaldo", "Aguinaldo | $0 | " in c and "determinado $8,000" in c and "pagado $8,000" in c, c[:600])
    ir(B, "home"); caso("y el inicio deja de recordarlo", B.get_by_label("Recordatorio del aguinaldo").count() == 0)
    B.set_viewport_size({"width": 309, "height": 700}); ir(B, "nomina"); tab(B, "Prestaciones"); hoja().get_by_role("button", name="Abrir la hoja").click(); B.wait_for_timeout(300)
    caso("la hoja cabe en el teléfono angosto", B.evaluate("() => document.documentElement.scrollWidth - innerWidth") <= 1, B.evaluate("() => document.documentElement.scrollWidth - innerWidth")); foto("ag-07-angosto")
    caso("ninguna pantalla tronó", not errs, errs[:2])
    b.close()
print(f"\n{sum(res)}/{len(res)} pasan"); sys.exit(0 if all(res) else 1)

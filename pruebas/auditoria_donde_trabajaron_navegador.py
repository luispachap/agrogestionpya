"""¿DÓNDE TRABAJARON? (Luis, 24 dic: «¿qué es lo que dice cuadrilla?»). Lo pagado en la raya que la hoja no dice qué se hizo ni en dónde
—una cuadrilla, quien cobró sin sus días escritos— sale en el inicio, se dice en Importar documentos → De la raya al costo (o en un paquete
de «Lo de Claude») y su costo se va a su cultivo sin cambiar un peso. Se puede quitar. Datos inventados, nube de imitación: no toca producción.
Uso:  VITE_SUPABASE_URL=http://localhost:5199 VITE_SUPABASE_ANON_KEY=prueba npx vite --port 5174 &
      python3 pruebas/auditoria_donde_trabajaron_navegador.py"""
import sys as _sys, pathlib as _pl; _sys.path.insert(0, str(_pl.Path(__file__).parent / "apoyo")); import dialogos as _preguntas
import json, os, pathlib, subprocess, sys
RAIZ = pathlib.Path(__file__).parent.parent
sys.path.insert(0, str(RAIZ / "pruebas" / "apoyo")); import nube_entera as N
from playwright.sync_api import sync_playwright
URL = "http://localhost:%s/" % os.environ.get("PUERTO", "5174"); res = []
def caso(n, ok, det=""): res.append(bool(ok)); print(("PASA  " if ok else "FALLA ") + n + (" — " + str(det)[:900].replace("\n", " | ") if det and not ok else ""), flush=True)
ADM = N.cuenta(1, "admin@prueba.invalid", "LUIS DE PRUEBA", "superadmin"); nube = N.Nube([ADM]); E = {"_espacio": "localhost"}; V = "2026-12-01T00:00:00Z"; t = nube.t
t["ranchos"] = {"r1": {"id": "r1", "nombre": "RANCHO INVENTADO", "datos": E, "actualizado": V}}
t["parcelas"] = {i: {"id": i, "nombre": n, "rancho_id": "r1", "datos": {"hectareas": 5, **E}, "actualizado": V} for i, n in [("p1", "PARCELA UNO"), ("p4", "PARCELA CUATRO")]}
t["cultivos"] = {i: {"id": i, "nombre": n, "datos": {"duracionDias": 120, **E}, "actualizado": V} for i, n in [("c1", "Frijol"), ("c2", "Chile mirasol")]}
t["siembras"] = {"s1": {"id": "s1", "parcela_id": "p1", "cultivo_id": "c1", "estado": "activa", "datos": {"cultivoNombre": "Frijol", "fechaSiembra": "2026-07-01", **E}, "actualizado": V}}
SEM = {"desde": "2026-11-16", "hasta": "2026-11-21"}; DOC = "bitacora inventada.xlsx"; r = []
def dia(renglon, fecha, escrito, quien):
    p = escrito.split(" "); act = p[0] if p[0][:1] == "A" and p[0][1:].isdigit() else None
    r.append({"clase": "raya", "documento": DOC, "hoja": "N", "renglon": renglon, "fecha": fecha, "semana": SEM, "contraparte": quien, "nombre": quien, "actividad": act, "claves": p[:2] if act else [], "escrito": {"actividad": escrito, "ubicacion": p[1] if act and len(p) > 1 else ""}, "cultivoEscrito": " ".join(p[2:]) if act else "", "observacion": "" if act else escrito, "monto": None, "llave": f"d:{renglon}:{fecha}"})
def pago(renglon, monto, quien): r.append({"clase": "raya_pago", "documento": DOC, "hoja": "N", "renglon": renglon, "fecha": SEM["hasta"], "semana": SEM, "contraparte": quien, "monto": monto, "abono": 0, "llave": f"p:{renglon}"})
C = "Cuadrilla Las de prueba"
pago(40, 6300, C); dia(40, "2026-11-16", "CUADRILLA 10X350", C); dia(40, "2026-11-17", "CUADRILLA 8X350", C); pago(41, 350, C + " · supervisor"); dia(41, "2026-11-16", "SUPERVISAR CUADRILLA 1X350", C + " · supervisor")
for i in range(3):
    pago(5 + i, 2000, f"PERSONA {i + 1}")
    for d in range(16, 20): dia(5 + i, f"2026-11-{d}", "A16 P1 FRIJOL", f"PERSONA {i + 1}")
pago(20, 900, "PERSONA SIN DIAS A"); pago(21, 700, "PERSONA SIN DIAS B")
ev = lambda i, tipo, datos: {"id": i, "tipo": tipo, "fecha": "2026-12-01", "estado": "vigente", "actualizado": V, "datos": {"id": i, "tipo": tipo, "estado": "vigente", "fecha": "2026-12-01", "cuando": "2026-12-01T18:00:00.000Z", "capturado": "2026-12-01T18:00:00.000Z", "quien": {"id": ADM["id"], "nombre": ADM["nombre"], "rol": "superadmin"}, "datos": datos, **E}}
t["eventos"] = {x["id"]: x for x in [ev("h1", "historico_lote", {"docId": "d1", "documento": DOC, "renglones": r}), ev("k1", "clave_aprendida", {"clave": "P1", "clase": "ubicacion", "significado": "Parcela uno"}), ev("k2", "clave_parcela", {"clave": "P1", "tipo": "parcela", "parcelaId": "p1"}), ev("k3", "clave_aprendida", {"clave": "A16", "clase": "actividad", "significado": "Riego"})]}
def paquete(renglones):
    x = subprocess.run(["node", "--input-type=module", "-e", "import { escribirPaquete } from './src/paquete.js'; let t = ''; process.stdin.on('data', d => t += d).on('end', () => process.stdout.write(escribirPaquete(JSON.parse(t))))"], cwd=RAIZ, input=json.dumps({"id": "p", "titulo": "Lo de la raya", "renglones": renglones}), capture_output=True, text=True); assert x.returncode == 0, x.stderr; return x.stdout
COLA = "() => JSON.parse(localStorage.getItem('agro_cola_v8:localhost') || '[]').length"
COSTO = "(n) => JSON.parse(JSON.stringify(window.__agroDatos.actividadesContables.filter(a => a._deRaya && (!n || a.trabajadorNombre.startsWith(n))).map(a => [a.trabajadorNombre, a.tipo, a.parcelaId || (a.esBodega ? 'bodega ' + a.cultivoBodega : a.cultivo || ''), a.costoTotal])))"
SUMA = "() => Math.round(window.__agroDatos.actividadesContables.reduce((s, a) => s + a.costoTotal * 100, 0)) / 100"

with sync_playwright() as p:
    b = p.chromium.launch(); errs = []
    ctx = b.new_context(viewport={"width": 390, "height": 820}, timezone_id="America/Mexico_City", service_workers="block")
    ctx.route("**/*", lambda x: x.continue_() if "localhost" in x.request.url else x.abort()); ctx.route(N.NUBE + "/**", nube)
    pg = ctx.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)[:300])); _preguntas.conectar(pg, lambda d: d.accept())
    pg.goto(URL); pg.wait_for_selector("#root > *", state="attached"); pg.wait_for_timeout(1500)
    pg.get_by_placeholder("Tu correo o tu PIN").fill(ADM["correo"]); pg.get_by_placeholder("Contraseña", exact=True).fill("contrasena-larga-1"); pg.get_by_role("button", name="Entrar").click()
    for _ in range(30):
        pg.wait_for_timeout(300)
        if pg.locator(".login-bg").count() == 0: break
    pg.wait_for_timeout(2500)
    def subio():
        for _ in range(60):
            pg.wait_for_timeout(500)
            if pg.evaluate(COLA) == 0: return True
        return False
    def ayudas():
        if pg.get_by_role("button", name="Ocultar las ayudas").count(): pg.get_by_role("button", name="Ocultar las ayudas").first.click(); pg.wait_for_timeout(300)
    total = pg.evaluate(SUMA); antes = pg.evaluate(COSTO, C)
    caso("de entrada, la cuadrilla cuenta en el costo y no va a ninguna parcela", [x[1:3] for x in antes[:2]] == [["Cuadrilla", ""], ["Cuadrilla", ""]] and total == 14250 - 0, [antes, total])
    tarjeta = pg.locator("[aria-label='Lo que falta explicar']"); tx = tarjeta.inner_text(); caso("el inicio dice cuánto trabajo de la raya no dice en qué fue", "no dice qué se hizo o en dónde" in tx and "$7,900" in tx, tx)
    tarjeta.get_by_role("button", name="Trabajo pagado en la raya").click(); pg.wait_for_timeout(1200); ayudas(); caja = pg.locator("[aria-label='¿Dónde trabajaron?']"); tx = caja.inner_text()
    caso("tocarlo lleva a donde se contesta, ya abierto", "2 por decir" in tx and "$7,900" in tx, tx[:400])
    g = pg.locator(f"[aria-label^='{C},']"); tx = g.inner_text()
    caso("de la cuadrilla dice lo que trae la hoja, cuánto es y lo que va con ella", '"CUADRILLA 10X350" y "CUADRILLA 8X350"' in tx and "$6,300" in tx and "$350 de su flete y de quien la supervisó" in tx, tx)
    caso("y propone lo que más se hizo esa semana, con cuántos días", "Riego en PARCELA UNO (Frijol) (12 de 12 días). Fue eso" in tx, tx)
    s = pg.locator("[aria-label^='2 personas,']"); tx = s.inner_text(); caso("los que cobraron sin sus días van juntos, con sus nombres", "PERSONA SIN DIAS A y PERSONA SIN DIAS B" in tx and "$1,600" in tx, tx)
    caso("cabe en un teléfono angosto", (pg.set_viewport_size({"width": 309, "height": 640}), pg.wait_for_timeout(300), pg.evaluate("document.documentElement.scrollWidth"))[2] <= 309, pg.evaluate("document.documentElement.scrollWidth")); pg.set_viewport_size({"width": 390, "height": 820})

    # ── Decirlo ──
    caso("sin decir qué y dónde no deja guardar", g.get_by_role("button", name="Guardar dónde trabajó").count() == 0)
    g.get_by_label(f"Qué hizo {C}").select_option(label="Juntar"); g.get_by_label(f"Dónde trabajó {C}").select_option(value="parcela:p1"); g.get_by_role("button", name=f"Guardar dónde trabajó {C}").click(); pg.wait_for_timeout(900); d = pg.evaluate(COSTO, C)
    caso("al decirlo, su costo y el de quien la supervisó se van a esa parcela", [x[2] for x in d] == ["p1"] * 3 and [x[1] for x in d][:2] == ["Juntar", "Juntar"] and d[2][1] != "Juntar", d)
    caso("y el total del rancho no cambia", pg.evaluate(SUMA) == total, [pg.evaluate(SUMA), total]); caso("la pantalla dice cómo quedó y deja de preguntarlo", "Quedó: " + C in caja.inner_text() and g.count() == 0 and "1 por decir" in caja.inner_text(), caja.inner_text()[:400])
    s.get_by_label("Qué hizo 2 personas").select_option(label="Seleccionar"); s.get_by_label("Dónde trabajó 2 personas").select_option(value="bodega:Chile mirasol"); s.get_by_role("button", name="Guardar dónde trabajó 2 personas").click(); pg.wait_for_timeout(900); d = pg.evaluate(COSTO, "PERSONA SIN")
    caso("a los que no traían días se les dice de una vez", [x[1:3] for x in d] == [["Seleccionar", "bodega Chile mirasol"]] * 2, d); ok = subio(); n = [v for v in t["eventos"].values() if v["tipo"] == "trabajo_de_raya"]
    caso("queda guardado en la nube, con quién lo dijo", ok and len(n) == 2 and all(v["datos"]["quien"]["nombre"] == "LUIS DE PRUEBA" for v in n) and not nube.rechazos, [n, nube.detalle[:3]])
    pg.evaluate("p => window.__agroIr(p)", "home"); pg.wait_for_timeout(700); caso("y el inicio ya no lo reclama", "no dice qué se hizo o en dónde" not in pg.locator("body").inner_text())

    # ── Al recargar sigue, y se puede quitar ──
    pg.reload(); pg.wait_for_selector("#root > *", state="attached"); pg.wait_for_timeout(3500); caso("al recargar sigue dicho", [x[2] for x in pg.evaluate(COSTO, C)] == ["p1"] * 3)
    pg.evaluate("p => window.__agroIr(p)", "importar"); pg.wait_for_timeout(800); ayudas(); pg.locator(".tab-pill, .mas-op", has_text="De la raya al costo").first.click() if pg.locator(".tab-pill:not(.mas)", has_text="De la raya al costo").count() else (pg.locator(".tab-pill.mas").first.click(), pg.wait_for_timeout(300), pg.locator(".mas-op", has_text="De la raya al costo").first.click()); pg.wait_for_timeout(700)
    caja.get_by_role("button", name="¿Dónde trabajaron?").click(); pg.wait_for_timeout(300); caja.get_by_role("button", name="2 ya dichos").click(); pg.wait_for_timeout(300); tx = caja.inner_text(); caso("lo ya dicho se puede ver, con quién lo dijo", "Juntar en PARCELA UNO (Frijol) · lo dijo LUIS DE PRUEBA" in tx, tx)
    caja.get_by_role("button", name=f"Quitar lo dicho de {C}").click(); pg.wait_for_timeout(900); caso("quitarlo lo regresa a como venía en la hoja", pg.evaluate(COSTO, C) == antes and pg.evaluate(SUMA) == total, pg.evaluate(COSTO, C))

    # ── Con un paquete de «Lo de Claude» ──
    pg.evaluate("p => window.__agroIr(p)", "lo-de-claude"); pg.wait_for_timeout(900); pg.get_by_label("Lo que te dio Claude").fill(paquete([{"op": "trabajo de la raya", "de": C, "del": "2026-11-16", "al": "2026-11-21", "actividad": "Juntar", "parcela": "PARCELA CUATRO", "cultivo": "Frijol"}])); pg.wait_for_timeout(900); tx = pg.locator("body").inner_text()
    caso("también se dice con un paquete, y dice cuánto se va a mover", f"{C}, del 16 nov 2026 al 21 nov 2026: $6,650 que la hoja no dice dónde fue. Juntar en PARCELA CUATRO (Frijol)." in tx, tx[:700])
    pg.get_by_role("button", name="Meter 1 cosa").click(); pg.wait_for_timeout(1200); caso("y queda igual que si se dijera en su pantalla", [x[2] for x in pg.evaluate(COSTO, C)] == ["p4"] * 3 and pg.evaluate(SUMA) == total, pg.evaluate(COSTO, C)); subio()
    caso("la nube no rechazó nada y ninguna pantalla tronó", not nube.rechazos and not errs, [nube.detalle[:3], errs[:2]]); b.close()
print(f"\n{sum(res)}/{len(res)} pasan"); sys.exit(0 if all(res) else 1)

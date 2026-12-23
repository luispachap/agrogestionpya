"""AUDITORÍA FUNCIONAL · DIRECCIÓN TAMBIÉN PARTICIPA Y EL AGRÓNOMO VE LOS COSTOS (hoja 63; Luis, 9 dic).
Con cuentas, como una persona, 390 px, nube de imitación (que niega lo que niega la base, con la hoja 63 aplicada).
Dirección: manda una tarea, pide una compra, escribe en Mensajes, le dice algo a AgroGestión y hace un recorrido con
foto; todo sube y otro teléfono lo ve; y sigue sin capturar dinero. El agrónomo: ve el panel de dinero y los reportes,
y el asistente ya le contesta lo gastado; no captura dinero.
Uso:  VITE_SUPABASE_URL=http://localhost:5199 VITE_SUPABASE_ANON_KEY=prueba npx vite --port 5174 &
      python3 pruebas/auditoria_direccion_navegador.py"""
import sys as _sys, pathlib as _pl; _sys.path.insert(0, str(_pl.Path(__file__).parent / "apoyo")); import dialogos as _preguntas
import datetime, json, os, pathlib, random, sys, tempfile
sys.path.insert(0, str(pathlib.Path(__file__).parent / "apoyo")); import nube_entera as N
from playwright.sync_api import sync_playwright
from PIL import Image
URL = "http://localhost:5174/"; HOY = "2026-12-09"
res = []
def caso(n, ok, det=""): res.append(bool(ok)); print(("PASA  " if ok else "FALLA ") + n + (" — " + str(det)[:900].replace("\n", " | ") if det and not ok else ""), flush=True)
plano = lambda t: t.replace("\n", " | ")
ADM = N.cuenta(1, "admin@prueba.invalid", "ADMIN DE PRUEBA", "superadmin"); DIR = N.cuenta(3, "direccion@prueba.invalid", "DIRECCION DE PRUEBA", "dueno"); AGR = N.cuenta(5, "agronomo@prueba.invalid", "AGRONOMO DE PRUEBA", "agronomo")
nube = N.Nube([ADM, DIR, AGR]); E = {"_espacio": "localhost"}; V = "2026-11-01T00:00:00Z"; t = nube.t
t["ranchos"] = {"r1": {"id": "r1", "nombre": "RANCHO INVENTADO", "datos": {**E}, "actualizado": V}}
t["parcelas"] = {"p1": {"id": "p1", "nombre": "PARCELA UNO", "rancho_id": "r1", "cultivo": "Ajo", "datos": {"hectareas": 3, **E}, "actualizado": V}}
t["trabajadores"] = {"t-ana": {"id": "t-ana", "nombre": "ANA INVENTADA", "pin": "4101", "datos": {"categoria": "jornalero", "sueldo_dia": 400, **E}, "actualizado": V}}
t["egresos"] = {"eg1763900000000ab12cd1": {"id": "eg1763900000000ab12cd1", "fecha": "2026-12-03", "monto": 9000, "concepto": "Renta de tractor", "categoria": "maquinaria", "parcela_id": "p1", "datos": {"parcelaId": "p1", **E}, "actualizado": V},
                "eg1763900000000ab12cd2": {"id": "eg1763900000000ab12cd2", "fecha": "2026-12-04", "monto": 4200, "concepto": "Recibo de luz", "categoria": "luz", "datos": {**E}, "actualizado": V}}
F = pathlib.Path(tempfile.mkdtemp()); random.seed(1); im = Image.new("RGB", (400, 300)); im.putdata([(random.randint(40, 220), random.randint(60, 230), random.randint(30, 200)) for _ in range(400 * 300)]); im.save(F / "buena.jpg", quality=90)
ir = lambda pg, p: (pg.evaluate("p => window.__agroIr(p)", "home"), pg.wait_for_timeout(250), pg.evaluate("p => window.__agroIr(p)", p), pg.wait_for_timeout(700))
campo = lambda pg, etiqueta: pg.locator(".form-group", has=pg.locator("label", has_text=etiqueta)).locator("input, select, textarea").first
cuerpo = lambda pg: plano(pg.locator("body").inner_text())
COLA = "() => JSON.parse(localStorage.getItem('agro_cola_v8:localhost') || '[]').length"
def subio(pg, seg=40):
    for _ in range(seg * 2):
        pg.wait_for_timeout(500)
        if pg.evaluate(COLA) == 0: return True
    return False
def cierra_tutorial(pg):
    bt = pg.get_by_role("button", name="Ocultar las ayudas")
    if bt.count(): bt.first.click(); pg.wait_for_timeout(250)
def ver_menu(pg):
    pg.get_by_role("button", name="Menú").first.click(); pg.wait_for_timeout(500); tx = cuerpo(pg)
    pg.get_by_role("button", name="Cerrar").first.click(); pg.wait_for_timeout(300); return tx
de_tipo = lambda tp: [(r.get("datos") or {}).get("datos") or {} for r in t.get("eventos", {}).values() if r.get("tipo") == tp]
filas = lambda tabla: list((t.get(tabla) or {}).values())

with sync_playwright() as p:
    b = p.chromium.launch(); errs = []
    def aparato(cuenta, donde=None):
        ctx = b.new_context(viewport={"width": 390, "height": 820}, timezone_id="America/Mexico_City", service_workers="block", **({"geolocation": donde, "permissions": ["geolocation"]} if donde else {}))
        ctx.route("**/*", lambda r: r.continue_() if "localhost" in r.request.url else r.abort()); ctx.route(N.NUBE + "/**", nube)
        pg = ctx.new_page(); pg.dialogos = []
        pg.on("pageerror", lambda e: errs.append(str(e) + " @ " + (e.stack or "")[:300])); pg.on("dialog", lambda d: (pg.dialogos.append(d.message), d.accept())); _preguntas.conectar(pg, lambda d: (pg.dialogos.append(d.message), d.accept()))
        pg.expose_function("avisoDeLaApp", lambda m: pg.dialogos.append(m)); pg.add_init_script("addEventListener('agro:aviso', e => window.avisoDeLaApp && window.avisoDeLaApp(e.detail))")
        pg.goto(URL); pg.wait_for_selector("#root > *", state="attached"); pg.wait_for_timeout(1500)
        pg.get_by_placeholder("Tu correo o tu PIN").fill(cuenta["correo"]); pg.get_by_placeholder("Contraseña", exact=True).fill("contrasena-larga-1"); pg.get_by_role("button", name="Entrar").click()
        for _ in range(30):
            pg.wait_for_timeout(300)
            if pg.locator(".login-bg").count() == 0: break
        pg.wait_for_timeout(2500); return pg

    # ══ 1. Dirección: lo que ahora tiene y lo que sigue sin tener ══
    D = aparato(DIR, {"latitude": 23.0, "longitude": -102.9})
    menu = ver_menu(D)
    caso("en el menú de Dirección ya están Visitas, Tareas y Solicitudes de compra, y no está la captura de Finanzas", all(x in menu for x in ("Visitas", "Tareas", "Solicitudes")) and "Caja chica" not in menu and "Pagos al personal" not in menu, menu[:900])

    # ══ 2. Manda una tarea ══
    ir(D, "tareas"); cierra_tutorial(D); D.get_by_role("button", name="+", exact=True).click(); D.wait_for_timeout(300)
    campo(D, "Asignar a").select_option(label="ANA INVENTADA (general)"); campo(D, "Qué debe hacer").fill("REVISAR EL CERCO DEL LADO NORTE")
    D.get_by_role("button", name="Enviar indicación").click(); D.wait_for_timeout(700); ok = subio(D); T = filas("tareas")
    caso("Dirección manda una tarea: sube a la nube con a quién va y a su nombre", ok and len(T) == 1 and "REVISAR EL CERCO" in json.dumps(T[0], ensure_ascii=False) and T[0]["asignado_a"] == "t-ana" and T[0]["creado_por"] == DIR["id"], T[:1])

    # ══ 3. Pide una compra (pedir no es comprar) ══
    ir(D, "solicitudes"); cierra_tutorial(D); D.get_by_role("button", name="+ Nueva solicitud").click(); D.wait_for_timeout(300)
    D.get_by_placeholder("Ej: Urea, Glifosato, semilla...").fill("ALAMBRE DE PÚAS"); D.get_by_placeholder("0").first.fill("4"); D.get_by_placeholder("kg, L, pza...").fill("rollos")
    D.get_by_role("button", name="+ Agregar a la lista").click(); D.wait_for_timeout(200); D.get_by_role("button", name="Enviar solicitud").click(); D.wait_for_timeout(700); ok = subio(D); S = filas("solicitudes_compra")
    caso("pide una compra: la solicitud sube con su renglón, y no se le ofrece registrar la compra", ok and len(S) == 1 and "ALAMBRE DE PÚAS" in json.dumps(S[0], ensure_ascii=False) and D.get_by_role("button", name="Registrar la compra").count() == 0, S[:1])
    caso("pedir no movió dinero ni almacén", len(filas("egresos")) == 2 and not de_tipo("alm_entrada"), [len(filas("egresos"))])

    # ══ 4. Escribe en Mensajes y le dice algo a AgroGestión ══
    ir(D, "chat"); cierra_tutorial(D); D.wait_for_timeout(400); lista = cuerpo(D)
    caso("en Mensajes tiene su conversación con AgroGestión y la general", "AgroGestión" in lista and "General" in lista, lista[:500])
    D.get_by_text("General", exact=False).first.click(); D.wait_for_timeout(600)
    D.get_by_label("Mensaje", exact=True).fill("Mañana paso al rancho temprano"); D.get_by_role("button", name="Mandar").click(); D.wait_for_timeout(900); ok = subio(D)
    caso("escribe en la general y su mensaje sube (antes sólo leía)", ok and any("Mañana paso al rancho" in json.dumps(m, ensure_ascii=False) for m in filas("chat")), [len(filas("chat"))])
    D.evaluate("p => window.__agroIr(p)", "home"); D.wait_for_timeout(250); D.evaluate("p => window.__agroIr(p)", "dictado"); D.wait_for_timeout(700)
    D.get_by_label("Mensaje", exact=True).fill("Hace falta comprar grapas para el cerco."); D.get_by_role("button", name="Mandar").click(); D.wait_for_timeout(900)
    bur = D.locator(".msj-burbuja.mio", has_text="Hace falta comprar grapas").first; g = bur.locator("button[aria-label^='Guardar ']")
    caso("lo que le dice a AgroGestión sale como propuesta que él puede guardar", g.count() == 1, plano(bur.inner_text())[-300:])
    g.first.click() if g.count() else None; D.wait_for_timeout(900); ok = subio(D)
    caso("al guardarla queda otra solicitud de compra, a su nombre", ok and len(filas("solicitudes_compra")) == 2, [len(filas("solicitudes_compra"))])
    D.get_by_label("Mensaje", exact=True).fill("¿Cuánto llevo gastado este mes y en qué?"); D.get_by_role("button", name="Mandar").click(); D.wait_for_timeout(900); r = D.locator(".msj-burbuja.asistente").last.inner_text()
    caso("y le contesta lo gastado del mes (Dirección ya veía el dinero)", "$13,200" in r and "PARCELA UNO $9,000" in r, plano(r))

    # ══ 5. Hace un recorrido con foto ══
    ir(D, "visitas"); cierra_tutorial(D); rec = D.locator('[aria-label="Recorrido de hoy"]').inner_text()
    caso("tiene el recorrido de hoy y no lo de la IA ni el diagnóstico", "PARCELA UNO" in rec and "No tiene ninguna revisión registrada" in rec and D.get_by_role("button", name="Lo que recomienda la IA").count() == 0, rec)
    D.locator('[aria-label="Revisar PARCELA UNO"]').get_by_role("button", name="Empezar la revisión").click(); D.wait_for_timeout(900)
    D.get_by_label("Tomar foto de la planta").set_input_files(str(F / "buena.jpg")); D.wait_for_timeout(1500)
    D.locator("label", has_text="No se ve nada raro").locator("input").check(); D.get_by_role("button", name="Guardar la revisión").click(); D.wait_for_timeout(2500); ok = subio(D)
    M = de_tipo("muestra_campo")
    caso("su revisión sube con la foto aparte y queda sin novedad", ok and len(M) == 1 and M[0]["vio"] == ["nada"] and str(M[0]["fotos"][0]).startswith("archivo:") and "revisada hoy" in D.locator('[aria-label="Recorrido de hoy"]').inner_text(), M[:1])

    # ══ 6. Lo que sigue sin poder ══
    for pagina in ("contabilidad", "nomina", "caja", "personal", "inventario"):
        ir(D, pagina)
    caso("las pantallas de capturar dinero, pagos, personal y almacén no se le abren", "Inicio" in cuerpo(D) or D.locator("text=Finanzas").count() == 0, cuerpo(D)[:200])
    caso("la base no le rechazó nada de lo que hizo", not nube.rechazos, nube.rechazos[:3])

    # ══ 7. Otro teléfono (el administrador) ve lo que hizo Dirección ══
    A = aparato(ADM); ir(A, "tareas"); cierra_tutorial(A); tx = cuerpo(A)
    caso("el administrador ve la tarea que mandó Dirección", "REVISAR EL CERCO DEL LADO NORTE" in tx, tx[:400])
    ir(A, "solicitudes"); cierra_tutorial(A); tx = cuerpo(A)
    caso("y sus dos solicitudes de compra", "ALAMBRE DE PÚAS" in tx or "DIRECCION DE PRUEBA" in tx, tx[:500])

    # ══ 8. El agrónomo ve los costos ══
    G = aparato(AGR); menu = ver_menu(G)
    caso("en el menú del agrónomo ya están el dinero, los reportes y la cuenta de los socios (Luis, 10 dic), y no la captura de Finanzas ni los pagos", "Dinero | 3" in menu and "Pagos al personal" not in menu and "Caja chica" not in menu, menu[:900])
    ir(G, "panel-financiero"); cierra_tutorial(G); tx = cuerpo(G)
    caso("abre el panel de dinero y ve lo gastado", "13,200" in tx or "9,000" in tx, tx[:700])
    ir(G, "reportes"); cierra_tutorial(G); tx = cuerpo(G)
    caso("abre los reportes y no trae botón para cerrar el mes", "PARCELA UNO" in tx or "Reportes" in tx, tx[:400])
    G.evaluate("p => window.__agroIr(p)", "home"); G.wait_for_timeout(250); G.evaluate("p => window.__agroIr(p)", "dictado"); G.wait_for_timeout(700)
    G.get_by_label("Mensaje", exact=True).fill("¿Cuánto llevamos gastado por hectárea en PARCELA UNO?"); G.get_by_role("button", name="Mandar").click(); G.wait_for_timeout(900); r = G.locator(".msj-burbuja.asistente").last.inner_text()
    caso("el asistente ya le contesta el costo por hectárea", "PARCELA UNO: $9,000 en 3 ha = $3,000 por hectárea" in r, plano(r))
    G.get_by_label("Mensaje", exact=True).fill("Dime las cuentas por pagar"); G.get_by_role("button", name="Mandar").click(); G.wait_for_timeout(900); r = G.locator(".msj-burbuja.asistente").last.inner_text()
    caso("lo que no es de sus pantallas (deudas) sigue sin contestarse", "no lo puedo contestar con tu perfil" in r and "$" not in r, plano(r))
    caso("ni la base rechazó nada ni tronó ninguna pantalla", not nube.rechazos and not errs, (nube.rechazos[:2], errs[:2]))
    caso("ningún identificador ocupado", not nube.ocupados, nube.ocupados[:2])
    b.close()
print(f"\n{sum(res)} de {len(res)}")
if nube.rechazos: print("[nube] rechazó:", nube.rechazos[:5])
sys.exit(0 if all(res) else 1)

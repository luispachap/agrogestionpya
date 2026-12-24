"""AUDITORÍA FUNCIONAL · LA COHERENCIA (Luis, 23 dic: «nada de lo que se ha movido de nóminas aparece en el flujo de efectivo, ni en
los estados financieros… checa ese tipo de errores en toda la aplicación»). Un rancho inventado con la nómina en la bitácora de
Excel, chile por báscula contra un adelanto, lo que la bodega tomó y lo que entregó, la tabla del día y una siembra. Se mete por
donde lo mete una persona y se comprueba que TODAS las pantallas digan lo mismo: Finanzas, Movimientos, ¿Cómo vamos?, el cierre, los
ciclos, Mano de obra, la ficha de la gente y el inicio de cada perfil. Nombres e importes inventados.
Uso:  VITE_SUPABASE_URL=http://localhost:5199 VITE_SUPABASE_ANON_KEY=prueba npx vite --port 5174 &
      python3 pruebas/auditoria_coherencia_navegador.py"""
import json, pathlib, re, sys, tempfile
sys.path.insert(0, str(pathlib.Path(__file__).parent / "apoyo")); import nube_entera as N, dialogos as _preguntas
import openpyxl
from playwright.sync_api import sync_playwright
URL = "http://localhost:5174/"; HOY = "2026-12-21"
res = []
def caso(n, ok, det=""): res.append(bool(ok)); print(("PASA  " if ok else "FALLA ") + n + (" — " + str(det)[:900] if det and not ok else ""), flush=True)
plano = lambda t: re.sub(r"\s*\n\s*", " | ", t)

# ── La bitácora: una hoja por semana, tres cortes por día; a la derecha la nómina; abajo la caja; y en la última el aguinaldo ──
DIAS = ["LUNES", "MARTES", "MIERCOLES", "JUEVES", "VIERNES", "SABADO"]
def hoja(ws, titulo, gente, entro, gastos, presto, aguinaldo=None):
    pon = lambda r, c, v: ws.cell(row=r + 1, column=c + 1, value=v)
    pon(1, 1, "Bitacora de actividades del "); pon(1, 4, titulo); pon(3, 1, "Empleado"); c = 2
    for d in DIAS:
        pon(2, c, d)
        for k, t in enumerate(("T1", "PARC", "T2", "PARC", "T3", "PARC", "LATE")): pon(3, c + k, t)
        c += 7
    for k, t in enumerate(("Faltas", "Sueldo", "Dispersion", "Efectivo", "Final", "Prestamos", "Total", None, "Prestamos a fin de año")): pon(3, c + k, t)
    for i, (nombre, act, lugar, sueldo, disp, abono, debe) in enumerate(gente):
        r = 4 + i; pon(r, 1, nombre)
        for d in range(6):
            for k in range(2 if d == 5 else 3): pon(r, 2 + 7 * d + 2 * k, act); pon(r, 3 + 7 * d + 2 * k, lugar)
        for k, v in enumerate((0, sueldo, disp or None, sueldo - disp, sueldo - disp, abono or None, sueldo - disp - abono, None, debe or None)): pon(r, c + k, v)
    q = 30; pon(q, 60, "Dinero y gastos"); pon(q, 67, "gastos"); pon(q, 71, "Prestamos")
    for lista, col, imp in ((entro, 60, 64), (gastos, 67, 69), (presto, 71, 73)):
        for i, (t, m) in enumerate(lista): pon(q + 1 + i, col, t); pon(q + 1 + i, imp, m)
        pon(q + 1 + len(lista), col, "Total"); pon(q + 1 + len(lista), imp, sum(m for _, m in lista))
    pon(q + 14, 61, "Caja"); pon(q + 14, 64, 999); pon(q + 15, 67, "Egresos totales"); pon(q + 15, 69, 999)
    if aguinaldo:
        for i, t in enumerate(("Empleado", "Sueldo")): pon(5, 76 + i, t)
        for i, t in enumerate(("Empleado", "Sueldo", "Disperso", "Efectivo total", "Aguinaldo", "Adeudos", "Balance", "Aguinaldo Disperso", None, "Efectivo Aguinaldo", "Total a entregar", "Transf 1")): pon(5, 80 + i, t)
        for i, (apodo, nombre, da, debe, transf, falta) in enumerate(aguinaldo):
            for col, v in ((76, apodo), (77, 3000), (80, nombre), (81, 3000), (84, da), (85, debe), (86, da - debe), (87, transf or None), (89, da - debe - transf), (90, da - debe - transf + 1000), (91, "PENDIENTE DE PAGO" if falta else None)): pon(6 + i, col, v)

GENTE = [("ANA", "DESH", "R4", 3000, 0, 500, 1500), ("BETO", "RIEGO", "R4", 3000, 2000, 0, 0)]      # sueldo, dispersión, abono, lo que debe
SEMANA = lambda ws, t, n, ag=None: hoja(ws, t, GENTE, [("Inicio la semana con", 4900), ("SAQUE DE BANCO", 9000)], [("Gas", 100 + n), ("Sueldo", 3500)], [("Prest Beto", 300)] if n == 2 else [], ag)
AGUINALDO = [("ANA", "ANA COMPLETA INVENTADA", 6000, 1000, 0, False), ("BETO", "BETO COMPLETO INVENTADO", 5000, 0, 5000, False), ("CARLA", "CARLA COMPLETA INVENTADA", 4000, 0, 0, True)]
d = pathlib.Path(tempfile.mkdtemp()); archivo = d / "Bitacora inventada.xlsx"
def guardar(semanas):
    wb = openpyxl.Workbook(); wb.remove(wb.active)
    for i, (nombre, titulo) in enumerate(semanas, 1): SEMANA(wb.create_sheet(nombre), titulo, i, AGUINALDO if nombre == "Nomina 19Dic26" else None)
    wb.save(archivo)

# ── El rancho inventado ──
ADM = N.cuenta(1, "admin@prueba.invalid", "ADMIN DE PRUEBA", "superadmin"); ENC = N.cuenta(2, "encargado@prueba.invalid", "ENCARGADO DE PRUEBA", "encargado")
DUE = N.cuenta(3, "duena@prueba.invalid", "DUEÑA DE PRUEBA", "dueno"); FIN = N.cuenta(4, "finanzas@prueba.invalid", "FINANZAS DE PRUEBA", "finanzas")
nube = N.Nube([ADM, ENC, DUE, FIN]); E = {"_espacio": "localhost"}; V = "2026-11-01T00:00:00Z"; t = nube.t
t["ranchos"] = {"r1": {"id": "r1", "nombre": "Rancho", "datos": E, "actualizado": V}, "r2": {"id": "r2", "nombre": "RANCHO DEJADO", "datos": E, "actualizado": V}}
t["parcelas"] = {i: {"id": i, "nombre": n, "rancho_id": r, "cultivo": "", "datos": {"hectareas": 4, "emoji": "🌾", "activo": ac, **E}, "actualizado": V} for i, n, r, ac in (("p4", "Rancho 4", "r1", True), ("p9", "PARCELA DEJADA", "r2", False))}
t["cultivos"] = {i: {"id": i, "nombre": n, "datos": {"emoji": "🌱", "unidadCosecha": "kg", "fenologia": [], "variedades": [], **E}, "actualizado": V} for i, n in (("cu1", "Chile mirasol"), ("cu2", "Chile de árbol"), ("cu3", "Ajo"))}
t["siembras"] = {"s1": {"id": "s1", "parcela_id": "p4", "cultivo_id": "cu3", "estado": "activa", "datos": {"cultivoNombre": "Ajo", "fechaSiembra": "2026-10-05", "fechaCosechaEstimada": "2027-06-01", **E}, "actualizado": V}}
t["trabajadores"] = {i: {"id": i, "nombre": n, "pin": pin, "datos": {"categoria": "jornalero", "sueldo_dia": 500, "historialSueldo": [{"desde": "2024-01-01", "sueldo_dia": 500, "anterior": 500}], **E}, "actualizado": V}
                     for i, n, pin in (("t-ana", "Ana", "4101"), ("t-beto", "Beto", "4102"), ("t-carla", "Carla", "4103"))}
QUIEN = {"id": ADM["id"], "nombre": ADM["nombre"], "rol": "admin"}
def ev(i, tipo, fecha, datos, hora="18:00:00"):
    x = {"id": i, "tipo": tipo, "fecha": fecha, "estado": "vigente", "datos": {"datos": datos, "quien": QUIEN, "cuando": f"{fecha}T{hora}.000Z", "capturado": f"{fecha}T{hora}.000Z", "relacion": None, "origen": None, **E}, "creado_por": ADM["id"], "recibido": f"{fecha}T{hora}Z", "borrado": None, "actualizado": V}
    t.setdefault("eventos", {})[i] = x
CAT = [{"categoria": "Primera", "kg": 1000, "precioKg": 90}]
ev("ev-salida-1", "salida_bascula", "2026-12-10", {"folio": "S-1", "cultivo": "Chile mirasol", "parcelaId": "p4", "cliente": "CLIENTE INVENTADO", "contraAdelanto": True, "bruto": 3000, "tara": 2000, "neto": 1000, "pesadas": [{"bruto": 3000, "tara": 2000, "ticket": "x"}], "categorias": CAT, "clasificado": 1000, "sinClasificar": 0})
ev("ev-libro-1", "bod_mes_excel", "2026-12-20", {"mes": "2026-12", "hasta": "2026-12-19", "dias": [{"dia": 16, "fecha": "2026-12-16", "ventas": 5000, "transferencia": 0, "ranchoCompra": 7000, "ranchoAbono": 2500, "ranchoPrestamo": 400}]})
# Hoy, en la tabla del día: a Ana la pintaron en el primer corte (todavía sin su entrada ni su salida); a Carla la pintaron por error y la borraron.
ev("ev-asig-1", "asignacion", HOY, {"trabajadorIds": ["t-ana", "t-carla"], "corte": "c1", "parcelaId": "p4", "actividad": "Deshierbe"}, "14:00:00")
ev("ev-borra-1", "fin_asignacion", HOY, {"trabajadorIds": ["t-carla"], "corte": "c1", "borra": True}, "14:05:00")
ev("ev-vac-1", "ausencia", HOY, {"trabajadorId": "t-beto", "clase": "vacaciones", "paga": True}, "14:06:00")

ir = lambda pg, p: (pg.evaluate("p => window.__agroIr(p)", "home"), pg.wait_for_timeout(250), pg.evaluate("p => window.__agroIr(p)", p), pg.wait_for_timeout(900))
cuerpo = lambda pg: plano(pg.locator("body").inner_text())
tab = lambda pg, n: (pg.locator(".tab-pill, .chip", has_text=n).first.click(), pg.wait_for_timeout(500))
CUENTAS = "() => { const c = window.__agroCuentas(); return JSON.parse(JSON.stringify({ ingresos: c.resultado.ingresos, egresos: c.resultado.egresos, utilidad: c.resultado.utilidad, entra: c.flujo.ingresos, sale: c.flujo.egresos, neto: c.flujo.neto })); }"
pesos = lambda n: ("-" if n < 0 else "") + "$" + (f"{abs(n):,.2f}" if round(n, 2) % 1 else f"{abs(int(round(n))):,}")

with sync_playwright() as p:
    b = p.chromium.launch(); errs = []
    def aparato(cuenta):
        ctx = b.new_context(viewport={"width": 390, "height": 820}, timezone_id="America/Mexico_City", service_workers="block")
        ctx.route("**/*", lambda r: r.continue_() if "localhost" in r.request.url else r.abort()); ctx.route(N.NUBE + "/**", nube)
        pg = ctx.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)[:300])); _preguntas.conectar(pg, lambda d: d.accept())
        pg.clock.install(time=f"{HOY}T10:00:00-06:00"); pg.goto(URL); pg.wait_for_selector("#root > *", state="attached"); pg.wait_for_timeout(1500)
        pg.get_by_placeholder("Tu correo o tu PIN").fill(cuenta["correo"]); pg.get_by_placeholder("Contraseña", exact=True).fill("contrasena-larga-1"); pg.get_by_role("button", name="Entrar").click()
        for _ in range(40):
            pg.wait_for_timeout(300)
            if pg.locator(".login-bg").count() == 0: break
        pg.wait_for_timeout(3000); oc = pg.get_by_role("button", name="Ocultar las ayudas")
        if oc.count(): oc.first.click(); pg.wait_for_timeout(300)
        return pg
    A = aparato(ADM)

    # ══ 1. Subir la bitácora: una semana, luego la misma con la siguiente ══
    guardar([("Nomina 12Dic26", "7 al 12 de Dic")]); ir(A, "importar")
    oc = A.get_by_role("button", name="Ocultar las ayudas")
    if oc.count(): oc.first.click(); A.wait_for_timeout(300)
    subir = lambda: (ir(A, "importar"), A.get_by_label("Escoger archivos para importar").set_input_files([str(archivo)]), A.wait_for_timeout(2500))
    subir(); A.get_by_label("Abrir Bitacora inventada.xlsx").first.click(); A.wait_for_timeout(600); A.get_by_role("button", name="Meter todo").click(); A.wait_for_timeout(2500)
    antes = A.evaluate(CUENTAS)
    guardar([("Nomina 12Dic26", "7 al 12 de Dic"), ("Nomina 19Dic26", "14 al 19 de Dic")]); subir()
    A.get_by_label("Abrir Bitacora inventada.xlsx").first.click(); A.wait_for_timeout(600); A.get_by_role("button", name="Meter todo").click(); A.wait_for_timeout(2500)
    k = A.evaluate(CUENTAS)
    nomina = 2 * (3000 + 3000)                       # lo ganado: dos semanas, dos personas
    vac = 500                                        # Beto está de vacaciones hoy: de él no se sabe desde cuándo entró, así que su día es costo de hoy
    caso("subir otra vez la bitácora con una semana más no cuenta dos veces la de antes", antes["egresos"] == 6000 + 101 + vac and k["egresos"] == nomina + 101 + 102 + vac, [antes, k])
    # Lo vendido: 90,000 de chile por báscula (contra lo adelantado) y 7,000 que tomó la bodega.
    caso("lo vendido: la báscula y lo que tomó la bodega", k["ingresos"] == 90000 + 7000, k)
    # El dinero: entró lo que la bodega le entregó (2,500); salió la nómina sin el abono de Ana (500 por semana), el gas, lo prestado a Beto y a la
    # bodega, y el aguinaldo que ya se dio (11,000 menos los 1,000 que Ana debía; a Carla le falta).
    sale = nomina - 1000 + 203 + 300 + 400 + 10000
    caso("el dinero que se movió: la nómina sale, el abono no entra (salió menos) y el chile contra el adelanto no es dinero que entró", [k["entra"], k["sale"]] == [2500, sale], [k, sale])

    # ══ 2. Todas las pantallas de la administración dicen lo mismo ══
    ir(A, "contabilidad"); tab(A, "Resultados"); tx = cuerpo(A)
    caso("RESULTADOS: la nómina con su nombre, y la utilidad", "Nómina de la raya, en efectivo" in tx and "Nómina de la raya, por transferencia" in tx and pesos(k["utilidad"]) in tx and "Ventas por báscula" in tx and "Producto del rancho que tomó la bodega" in tx, tx[:1800])
    caso("Resultado por ciclo: el chile por su báscula y el ajo por su trabajo", "Chile 2026" in tx and "Ajo 2026-2027" in tx, tx[1500:3500])
    caso("y dice que el aguinaldo de la hoja no está registrado y cuánto de eso ya salió", "El aguinaldo de 3 personas que trae la hoja del 19 dic 2026 ($15,000) todavía no está registrado. En el flujo ya salieron $10,000." in tx, tx[:2600])
    tab(A, "Flujo de efectivo"); tx = cuerpo(A)
    caso("FLUJO DE EFECTIVO: lo que entró, lo que salió y la nómina en efectivo y por transferencia", pesos(k["entra"]) in tx and pesos(k["sale"]) in tx and "nómina en efectivo (raya)" in tx and "nómina por transferencia (raya)" in tx, tx[:1500])
    ir(A, "movimientos"); tx = cuerpo(A)
    caso("MOVIMIENTOS suma lo mismo que el flujo", f"DINERO QUE ENTRÓ | {pesos(k['entra'])}" in tx and f"DINERO QUE SALIÓ | {pesos(k['sale'])}" in tx, tx[:700])
    ir(A, "panel-financiero"); tx = cuerpo(A)
    caso("¿CÓMO VAMOS?: el resultado del año es la misma utilidad", f"Ingresos: {pesos(k['ingresos'])}" in tx and f"Costos y gastos: {pesos(k['egresos'])}" in tx, tx[:900])
    ir(A, "reportes"); tab(A, "Cierre de mes"); A.get_by_label("Mes que se cierra").fill("2026-12"); A.wait_for_timeout(500); tx = cuerpo(A)
    caso("CIERRE DE MES: el total del rancho es el mismo costo", pesos(k["egresos"]) in tx, tx[:1200])
    tab(A, "Por parcela"); tx = plano(A.get_by_label("Ciclos de Rancho 4", exact=True).inner_text())
    caso("POR PARCELA: el ajo lleva la nómina de sus dos semanas, y el chile lo que se vendió", "Ajo 2026-2027" in tx and "$12,000" in tx and "vendido $90,000" in tx, tx)
    ir(A, "mano-obra"); tab(A, "Otras fechas"); A.get_by_label("Desde").first.fill("2026-12-07"); A.get_by_label("Hasta").first.fill("2026-12-19"); A.wait_for_timeout(600); tx = cuerpo(A)
    caso("MANO DE OBRA: lo ganado con la raya, y su desglose por persona no está vacío", "$12,000" in tx and "ANA" in tx.upper() and "No hay" not in tx[:900], tx[:900])
    ir(A, "equipo"); tx = cuerpo(A)
    caso("LA FICHA de cada quien dice sus días de la raya", re.search(r"Ana \|[^A-Z]*\| 12 días registrados del 7 dic al 19 dic 2026|12 días registrados", tx), tx[:900])
    ir(A, "deudas"); tx = cuerpo(A)
    caso("DEUDAS: lo entregado contra lo adelantado se dice, y que falta cuánto adelantó", "$90,000" in tx and "Capturar cuánto adelantó" in tx, tx[:700])
    ir(A, "importar"); tab(A, "Histórico"); tx = cuerpo(A)
    caso("IMPORTAR › Histórico: la raya sí cuenta, y la caja dice lo que entró y salió", "Lo de la raya SÍ cuenta" in tx and "diciembre de 2026" in tx and "raya_pago" not in tx and "entró $" in tx, tx[:1200])

    # ══ 3. El aguinaldo, como viene en la hoja ══
    ir(A, "importar"); bt = A.get_by_role("button", name="Ir a registrar el aguinaldo")
    caso("al meter la bitácora ofrece registrar el aguinaldo que trae", bt.count() == 1, cuerpo(A)[:500])
    bt.first.click(); A.wait_for_timeout(1200); A.get_by_role("button", name="Registrarlo como viene en la hoja").click(); A.wait_for_timeout(2500); m = A.evaluate(CUENTAS)
    caso("AGUINALDO registrado como viene en la hoja: su costo (15,000, con lo que falta entregarle a Carla) entra a los resultados y el dinero que salió no se cuenta otra vez", [round(m["egresos"] - k["egresos"], 2), round(m["sale"] - k["sale"], 2)] == [15000, 0], [k, m])
    ir(A, "contabilidad"); tab(A, "Resultados"); caso("y Resultados deja de pedirlo", "todavía no está registrado" not in cuerpo(A), cuerpo(A)[:2600])

    # ══ 4. El mismo día, visto por cada perfil ══
    ir(A, "home"); tx = cuerpo(A)
    caso("INICIO de la administración: hay registro de 2 de 3 (Ana en la tabla, Beto de vacaciones; a Carla la borraron)", "Hoy hay registro de 2 de 3 personas" in tx and "falta su entrada y su salida" in tx, tx[:900])
    F = aparato(ENC); tx = cuerpo(F)
    caso("el ENCARGADO ve el mismo día y las mismas últimas actividades", "Hoy hay registro de 2 de 3 personas" in tx and "Sin actividades aún" not in tx and "Pagos de la semana" not in tx, tx[:1200])
    ir(F, "checador"); ops = F.get_by_label("Dónde se registra").locator("option").all_inner_texts()
    caso("el checador no ofrece el rancho que ya no se trabaja", any("Rancho" in o for o in ops) and not any("DEJADO" in o for o in ops), ops)
    D = aparato(DUE); tx = cuerpo(D)
    caso("DIRECCIÓN: el mismo día, la misma utilidad y lo que la bodega tomó", "Hay registro de 2 de 3 personas" in tx and "vacaciones: 1" in tx and pesos(m["utilidad"]) in tx and "LA BODEGA TOMÓ DEL RANCHO EN 2026 | $7,000" in tx, [pesos(m["utilidad"]), tx[:1500]])
    G = aparato(FIN); ir(G, "contabilidad"); tx = cuerpo(G); g = G.evaluate(CUENTAS)
    caso("a FINANZAS no le llega la bodega: sus cuentas van sin eso y se lo dicen", g["ingresos"] == 90000 and "Aquí no está lo que se vende por la bodega" in tx, [g, tx[:900]])
    ir(A, "bitacora"); tx = cuerpo(A)
    caso("la BITÁCORA se abre y no enseña nombres de adentro", "raya_" not in tx and "bod_" not in tx and "Bitácora" in tx, tx[:500])
    caso("sin errores de la página", not errs, errs[:3])
    b.close()

print(f"\n{sum(res)} de {len(res)}"); sys.exit(0 if all(res) else 1)

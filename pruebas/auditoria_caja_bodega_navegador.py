"""AUDITORÍA FUNCIONAL · LOS REPORTES DE CAJA DE LA BODEGA (Luis, 7 dic). Se sube el PDF del punto de venta de Aguascalientes:
se leen los totales en el teléfono (sin IA), se revisa que cuadren entre sí (la tarjeta de crédito contra el detalle, las
ventas, el efectivo, lo por cobrar contra el día anterior), no se guardan nombres de clientes, el mismo día no entra dos
veces. Los PDF son de imitación (cifras de un reporte real de mayo, clientes inventados). Con cuentas, 390 px.
Uso:  VITE_SUPABASE_URL=http://localhost:5199 VITE_SUPABASE_ANON_KEY=prueba npx vite --port 5174 &
      python3 pruebas/auditoria_caja_bodega_navegador.py"""
import pathlib, sys, tempfile
sys.path.insert(0, str(pathlib.Path(__file__).parent / "apoyo")); import nube_entera as N
from reportlab.pdfgen import canvas
from playwright.sync_api import sync_playwright
URL = "http://localhost:5174/"; HOY = "2026-12-08"
res = []
def caso(n, ok, det=""): res.append(bool(ok)); print(("PASA  " if ok else "FALLA ") + n + (" — " + str(det)[:700] if det and not ok else ""), flush=True)
ADM = N.cuenta(1, "admin@prueba.invalid", "ADMIN DE PRUEBA", "superadmin"); DIR = N.cuenta(3, "direccion@prueba.invalid", "DIRECCION DE PRUEBA", "dueno")
nube = N.Nube([ADM, DIR]); E = {"_espacio": "localhost"}; V = "2026-11-01T00:00:00Z"
nube.t["ranchos"] = {"r1": {"id": "r1", "nombre": "RANCHO INVENTADO", "datos": E, "actualizado": V}}
F = pathlib.Path(tempfile.mkdtemp())
def pdf(nombre, dia, cxc, credito_tarjeta, credito, abonos, ventas, ventas_ef):
    c = canvas.Canvas(str(F / nombre)); y = 800
    def fila(*cols):
        nonlocal y
        for i, t in enumerate(cols): c.drawString(40 + i * 130, y, t)
        y -= 18
    fila("REPORTE DE CAJA"); fila(f"Periodo: {dia} a {dia}"); fila("Ventas brutas", "Efectivo esperado", "Efectivo contado", "Diferencia")
    esperado = 1000 + ventas_ef + abonos
    fila(f"${ventas:,}", f"${esperado:,}", f"${esperado:,}", "$0"); fila("Neto transferencia", "Credito", "Tickets", "Cuentas por cobrar"); fila("$0", f"${credito_tarjeta:,}", "12", f"${cxc:,}")
    fila("Cierre de caja"); fila("Concepto", "", "", "Monto")
    for k, v in (("Fondo inicial", 1000), ("Ventas efectivo", ventas_ef), ("Abonos efectivo", abonos), ("Entradas extra", 0), ("Gastos / salidas", 0), ("Pagos proveedores efectivo", 0), ("Salidas extra", 0), ("Efectivo esperado", esperado), ("Efectivo contado", esperado), ("Diferencia", 0)): fila(k, "", "", f"${v:,}")
    for k, v in (("Ventas transferencia", 0), ("Abonos transferencia", 0), ("Pendiente de pago", 0), ("Credito", credito), ("Ajustes sin caja", 0), ("Ventas brutas", ventas), ("Costo estimado", 1)): fila(k, "", "", f"${v:,}")
    fila("Cliente que nos debe", "", "", "Saldo"); fila("CLIENTE INVENTADO / 0000000000", "", "", "$5,000")
    c.save()
pdf("dia6.pdf", "2026-12-06", 225009, 5000, 5000, 0, 8000, 3000)
pdf("dia7.pdf", "2026-12-07", 240579, 19312, 18080, 3742, 21080, 3000)   # la tarjeta y lo por cobrar no cuadran
ir = lambda pg, p: (pg.evaluate("p => window.__agroIr(p)", "home"), pg.wait_for_timeout(250), pg.evaluate("p => window.__agroIr(p)", p), pg.wait_for_timeout(900))
cortes = lambda: [(r.get("datos") or {}).get("datos") or {} for r in nube.t.get("eventos", {}).values() if r.get("tipo") == "corte_bodega"]
def cierra_tutorial(pg):
    if pg.locator(".card.tutorial").count(): pg.locator(".card.tutorial").get_by_role("button", name="Ocultar las ayudas").click(); pg.wait_for_timeout(300)

with sync_playwright() as p:
    b = p.chromium.launch(); errs = []
    def aparato(cuenta):
        ctx = b.new_context(viewport={"width": 390, "height": 820}, timezone_id="America/Mexico_City", service_workers="block")
        ctx.route("**/*", lambda r: r.continue_() if "localhost" in r.request.url else r.abort()); ctx.route(N.NUBE + "/**", nube)
        pg = ctx.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.clock.install(time=f"{HOY}T09:00:00-06:00"); pg.goto(URL); pg.wait_for_selector("#root > *", state="attached"); pg.wait_for_timeout(1500)
        pg.get_by_placeholder("Tu correo o tu PIN").fill(cuenta["correo"]); pg.get_by_placeholder("Contraseña", exact=True).fill("contrasena-larga-1"); pg.get_by_role("button", name="Entrar").click()
        for _ in range(30):
            pg.wait_for_timeout(300)
            if pg.locator(".login-bg").count() == 0: break
        pg.wait_for_timeout(3000); return pg
    A = aparato(ADM); ir(A, "caja-bodega"); cierra_tutorial(A)
    for f in ("dia6.pdf", "dia7.pdf"):
        A.get_by_label("PDF del reporte de caja").set_input_files(str(F / f)); A.wait_for_timeout(4000)
    caso("los dos reportes entran, uno por día", len(cortes()) == 2 and "Listo" in A.locator("[role=status]").inner_text(), [len(cortes()), A.locator("[role=status]").inner_text()])
    c7 = A.locator('[aria-label="Corte del 2026-12-07"]').inner_text()
    caso("el del 7: la tarjeta de crédito no coincide con el detalle, y dice por cuánto", "No cuadra: La tarjeta de crédito" in c7 and "$1,232" in c7, c7)
    caso("y lo por cobrar no sigue del día anterior (+$1,232)", "Lo por cobrar no sigue del día anterior" in c7 and "+$1,232" in c7, c7)
    caso("el del 6 cuadra consigo mismo", "Cuadra consigo mismo" in A.locator('[aria-label="Corte del 2026-12-06"]').inner_text())
    caso("no se guardó ningún nombre de cliente ni teléfono", "INVENTADO" not in str(cortes()) and "0000000000" not in str(cortes()))
    A.get_by_label("PDF del reporte de caja").set_input_files(str(F / "dia7.pdf")); A.wait_for_timeout(4000)
    caso("subir el mismo día otra vez no lo duplica", len(cortes()) == 2 and "ya estaba" in A.locator("[role=status]").inner_text())
    D = aparato(DIR); ir(D, "caja-bodega"); cierra_tutorial(D)
    caso("Dirección los ve sin poder subir", D.locator('[aria-label="Corte del 2026-12-07"]').count() == 1 and D.get_by_label("PDF del reporte de caja").count() == 0)
    caso("sin errores de la página", not errs, errs[:3])
    b.close()
print(f"\n{sum(res)} de {len(res)}"); sys.exit(0 if all(res) else 1)

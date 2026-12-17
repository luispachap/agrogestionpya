"""QUIÉN COBRA EN LA CAJA DE LA BODEGA (Luis, 16 dic: «una sola máquina, una sola caja, como cinco personas que deberían
tener su acceso»). Datos y PIN inventados, nube de imitación, con cuenta, como una persona.
El teléfono de quien administra la bodega da de alta a dos personas; la computadora de la caja (la MISMA cuenta) se liga
una vez; ahí cada quien pone su PIN la primera vez, cobra, y otro cambia en un toque. Cada ticket sube a nombre de quien
lo cobró y a cuenta de la cuenta de la bodega; el PIN nunca viaja; un PIN mal no entra; tras 15 minutos sin tocar vuelve
a preguntar; el corte dice cuánto cobró cada quien; en el teléfono el PIN no hace falta (no es la caja); desligar cierra
la sesión.
Uso:  VITE_SUPABASE_URL=http://localhost:5199 VITE_SUPABASE_ANON_KEY=prueba npx vite --port 5174 &
      python3 pruebas/caja_personas_navegador.py"""
import sys as _sys, pathlib as _pl; _sys.path.insert(0, str(_pl.Path(__file__).parent / "apoyo")); import dialogos as _preguntas
import json, os, pathlib, sys
sys.path.insert(0, str(pathlib.Path(__file__).parent / "apoyo")); import nube_entera as N
from playwright.sync_api import sync_playwright
URL = f"http://localhost:{os.environ.get('PUERTO', '5174')}/"; DIA = "2026-12-16"
res = []
def caso(n, ok, det=""): res.append(bool(ok)); print(("PASA  " if ok else "FALLA ") + n + (" — " + str(det)[:700].replace("\n", " | ") if det and not ok else ""), flush=True)
BOD = N.cuenta(7, "bodega@prueba.invalid", "BODEGA DE PRUEBA", "bodega")
nube = N.Nube([BOD]); t = nube.t
cuerpo = lambda pg: pg.locator("body").inner_text().replace("\n", " | ")
COLA = "() => JSON.parse(localStorage.getItem('agro_cola_v8:localhost') || '[]').length"
def subio(pg, seg=40):
    for _ in range(seg * 2):
        pg.wait_for_timeout(500)
        if pg.evaluate(COLA) == 0: return True
    return False
def cierra_tutorial(pg):
    bt = pg.get_by_role("button", name="Ocultar las ayudas")
    if bt.count(): bt.first.click(); pg.wait_for_timeout(250)
de_tipo = lambda tp: [r for r in t.get("eventos", {}).values() if r.get("tipo") == tp]
datos = lambda r: (r.get("datos") or {}).get("datos") or {}
quien = lambda r: (r.get("datos") or {}).get("quien") or {}

with sync_playwright() as p:
    b = p.chromium.launch(); errs = []
    def aparato(ancho=390, alto=820):
        ctx = b.new_context(viewport={"width": ancho, "height": alto}, timezone_id="America/Mexico_City", service_workers="block")
        ctx.route("**/*", lambda r: r.continue_() if "localhost" in r.request.url else r.abort()); ctx.route(N.NUBE + "/**", nube)
        pg = ctx.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.on("dialog", lambda d: d.accept("Lo olvidó") if d.type == "prompt" else d.accept()); _preguntas.conectar(pg, lambda d: d.accept("Lo olvidó") if d.type == "prompt" else d.accept())
        pg.clock.install(time=f"{DIA}T09:00:00-06:00"); pg.goto(URL); pg.wait_for_timeout(1500)
        pg.get_by_placeholder("Tu correo o tu PIN").fill(BOD["correo"]); pg.get_by_placeholder("Contraseña", exact=True).fill("contrasena-larga-1"); pg.get_by_role("button", name="Entrar").click()
        for _ in range(30):
            pg.wait_for_timeout(300)
            if pg.locator(".login-bg").count() == 0: break
        pg.wait_for_timeout(2500); cierra_tutorial(pg); return pg
    def pestana(pg, nombre):
        # Arriba sólo Vender, Caja y Ventas; lo demás vive en «Más» (Luis, 17 dic).
        t = pg.get_by_role("tab", name=nombre, exact=True)
        if t.count(): t.last.click()
        else:
            pg.get_by_role("tab", name=__import__("re").compile(r"▾$")).last.click(); pg.wait_for_timeout(200)
            pg.get_by_role("group", name="Más del punto de venta").last.get_by_role("button", name=__import__("re").compile("^" + __import__("re").escape(nombre))).first.click()
        pg.wait_for_timeout(400); cierra_tutorial(pg)
    def vender(pg, kilos="1"):
        pestana(pg, "Vender"); pg.get_by_role("button", name="Agregar AJO SEIS").click(); pg.wait_for_timeout(200); pg.keyboard.type(kilos)
        pg.get_by_role("button", name="Cobrar: Efectivo").click(); pg.wait_for_timeout(500)
        if pg.get_by_role("button", name="Otra venta").count(): pg.get_by_role("button", name="Otra venta").click(); pg.wait_for_timeout(300)
    def entra(pg, nombre, pin, nuevo=False):
        pg.get_by_role("button", name=nombre, exact=True).click(); pg.wait_for_timeout(250)
        if nuevo: pg.get_by_label("Tu PIN nuevo").fill(pin); pg.get_by_label("Otra vez tu PIN").fill(pin); pg.get_by_role("button", name="Guardar mi PIN y entrar").click()
        else: pg.get_by_label("Tu PIN").fill(pin); pg.get_by_role("button", name="Entrar a cobrar").click()
        pg.wait_for_timeout(1200)

    # ══ 1. El teléfono de quien administra: producto, precio y dos personas ══
    T = aparato()
    pestana(T, "Productos"); T.get_by_role("button", name="Nuevo producto").click(); T.wait_for_timeout(250)
    T.get_by_label("Nombre del producto").fill("AJO SEIS"); T.get_by_label("Categoría del producto").fill("Ajos")
    T.get_by_role("button", name="Del rancho (en consignación)").click(); T.get_by_label("Precio de hoy del producto").fill("50")
    T.get_by_role("button", name="Guardar el producto").click(); T.wait_for_timeout(450)
    pestana(T, "Personal de caja")
    for n in ["CAJERA UNO", "CAJERO DOS"]:
        T.get_by_label("Nombre de quien cobra").fill(n); T.get_by_role("button", name="Dar de alta").click(); T.wait_for_timeout(350)
    tx = cuerpo(T)
    caso("las dos personas quedan dadas de alta, cada una pone su PIN al entrar", "CAJERA UNO" in tx and "CAJERO DOS" in tx and tx.count("pone su PIN al entrar") == 2, tx[-600:])
    caso("subieron", subio(T)); caso("en la nube: dos personas de la caja, sin ningún PIN", len(de_tipo("bod_cajero")) == 2 and not de_tipo("bod_cajero_pin"))
    caso("en el teléfono (no es la caja) se vende sin escoger quién cobra", T.get_by_label("Quién cobra").count() == 0)

    # ══ 2. La computadora de la caja: se liga UNA vez ══
    C = aparato(1280, 800)
    pestana(C, "Personal de caja"); C.get_by_role("button", name="Esta computadora es la caja").click(); C.wait_for_timeout(3500); cierra_tutorial(C)
    tx = cuerpo(C)
    caso("ya ligada, lo primero es escoger quién cobra", C.get_by_label("Quién cobra").count() == 1 and "CAJERA UNO" in tx and "CAJERO DOS" in tx, tx[:500])
    C.get_by_role("tab", name=__import__("re").compile(r"▾$")).last.click(); C.wait_for_timeout(200)
    caso("en la caja no se puede dar de alta ni quitar a nadie", C.get_by_role("tab", name="Personal de caja").count() == 0 and C.get_by_role("group", name="Más del punto de venta").get_by_role("button", name=__import__("re").compile("^Personal de caja")).count() == 0)
    C.get_by_role("tab", name=__import__("re").compile(r"▾$")).last.click(); C.wait_for_timeout(200)

    # ══ 3. La primera vez cada quien pone su PIN ══
    C.get_by_role("button", name="CAJERA UNO", exact=True).click(); C.wait_for_timeout(200)
    C.get_by_label("Tu PIN nuevo").fill("1234"); C.get_by_label("Otra vez tu PIN").fill("1234"); C.get_by_role("button", name="Guardar mi PIN y entrar").click(); C.wait_for_timeout(500)
    caso("un PIN que se adivina solo no se acepta, y lo dice", "se adivina solo" in cuerpo(C), cuerpo(C)[:300])
    C.get_by_label("Tu PIN nuevo").fill("4826"); C.get_by_label("Otra vez tu PIN").fill("4826"); C.get_by_role("button", name="Guardar mi PIN y entrar").click(); C.wait_for_timeout(1200)
    caso("entra y arriba dice quién cobra", C.get_by_role("button", name="Cobra CAJERA UNO. Cambiar de persona").count() == 1, cuerpo(C)[:300])
    vender(C, "10")

    # ══ 4. Otro cambia en un toque ══
    C.get_by_role("button", name="Cobra CAJERA UNO. Cambiar de persona").click(); C.wait_for_timeout(400)
    entra(C, "CAJERO DOS", "5937", nuevo=True); vender(C, "4")
    C.get_by_role("button", name="Cobra CAJERO DOS. Cambiar de persona").click(); C.wait_for_timeout(400)
    entra(C, "CAJERA UNO", "5937")
    caso("con el PIN de otro no entra, y lo dice", "Ese no es tu PIN" in cuerpo(C) and C.get_by_label("Quién cobra").count() == 1, cuerpo(C)[:300])
    C.get_by_label("Tu PIN").fill("4826"); C.get_by_role("button", name="Entrar a cobrar").click(); C.wait_for_timeout(1200)
    caso("con el suyo sí", C.get_by_role("button", name="Cobra CAJERA UNO. Cambiar de persona").count() == 1)

    caso("subió todo", subio(C))
    ventas = de_tipo("bod_venta"); cajeros = {datos(x).get("nombre"): x["id"] for x in de_tipo("bod_cajero")}
    por = sorted((quien(v).get("nombre"), quien(v).get("porCuenta")) for v in ventas)
    caso("cada ticket subió a nombre de quien lo cobró y a cuenta de la cuenta de la bodega",
         por == [("CAJERA UNO", BOD["id"]), ("CAJERO DOS", BOD["id"])] and sorted(quien(v).get("id") for v in ventas) == sorted(cajeros.values()), por)
    txt = json.dumps(t.get("eventos", {}))
    caso("el PIN nunca viajó a la nube: sólo su huella", "4826" not in txt and "5937" not in txt and len(de_tipo("bod_cajero_pin")) == 2)

    # ══ 5. El corte dice cuánto cobró cada quien ══
    pestana(C, "Caja"); k = C.get_by_label("Lo que cobró cada quien")
    tx = k.inner_text().replace("\n", " | ") if k.count() else ""
    caso("el corte dice lo que cobró cada quien", "CAJERA UNO" in tx and "$500" in tx and "CAJERO DOS" in tx and "$200" in tx, tx)

    # ══ 6. Quince minutos sin tocar: vuelve a preguntar ══
    C.clock.fast_forward("16:00"); C.wait_for_timeout(32000)
    caso("tras 15 minutos sin usar la caja vuelve a preguntar quién cobra", C.get_by_label("Quién cobra").count() == 1, cuerpo(C)[:300])
    C.reload(); C.wait_for_timeout(3500)
    caso("al recargar sigue siendo la caja y pregunta quién cobra", C.get_by_label("Quién cobra").count() == 1)

    # ══ 7. Quitarle el PIN a quien lo olvidó (desde el teléfono) ══
    T.wait_for_timeout(500); T.reload(); T.wait_for_timeout(3500); cierra_tutorial(T); pestana(T, "Personal de caja")
    fila = T.locator("div.flex-b", has_text="CAJERO DOS")
    fila.get_by_role("button", name="Quitar PIN").click(); T.wait_for_timeout(500)
    caso("desde el teléfono se le quita el PIN a quien lo olvidó, con su porqué", "pone su PIN al entrar" in fila.inner_text() and subio(T) and len(de_tipo("bod_cajero_pin_borrar")) == 1, fila.inner_text())

    # ══ 8. Desligar cierra la sesión ══
    C.get_by_role("button", name="Esta computadora ya no es la caja").click(); C.wait_for_timeout(3000)
    caso("dejar de ser la caja cierra la sesión: hace falta la contraseña", C.locator(".login-bg").count() == 1, cuerpo(C)[:200])

    caso("ninguna pantalla tronó", not errs, errs[:3])
    b.close()
print(f"\n{sum(res)}/{len(res)} pasan"); sys.exit(0 if all(res) else 1)

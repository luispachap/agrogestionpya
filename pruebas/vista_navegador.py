"""VER LA APP COMO OTRO PERFIL (Luis, 14 dic). Con cuenta de superadministrador, 390 px, nube de imitación.
Entra a cada perfil desde el Menú, ve sus pantallas, regresa con la franja de arriba; un perfil de campo pide de
quién; lo capturado sube con la cuenta que mira y lo dice; recargar regresa a la vista propia; quien no es
superadministrador no lo tiene.
Uso:  VITE_SUPABASE_URL=http://localhost:5199 VITE_SUPABASE_ANON_KEY=prueba npx vite --port 5174 &
      python3 pruebas/vista_navegador.py"""
import sys as _sys, pathlib as _pl; _sys.path.insert(0, str(_pl.Path(__file__).parent / "apoyo")); import dialogos as _preguntas
import os, pathlib, sys
sys.path.insert(0, str(pathlib.Path(__file__).parent / "apoyo")); import nube_entera as N
from playwright.sync_api import sync_playwright
URL = "http://localhost:%s/" % os.environ.get("PUERTO", "5174")
res = []
def caso(n, ok, det=""): res.append(bool(ok)); print(("PASA  " if ok else "FALLA ") + n + (" — " + str(det)[:900].replace("\n", " | ") if det and not ok else ""), flush=True)
plano = lambda t: t.replace("\n", " | ")
ADM = N.cuenta(1, "admin@prueba.invalid", "ADMIN DE PRUEBA", "superadmin"); ENC = N.cuenta(2, "encargado@prueba.invalid", "ENCARGADO DE PRUEBA", "encargado")
nube = N.Nube([ADM, ENC]); E = {"_espacio": "localhost"}; V = "2026-11-01T00:00:00Z"; t = nube.t
t["ranchos"] = {"r1": {"id": "r1", "nombre": "RANCHO INVENTADO", "datos": {**E}, "actualizado": V}}
t["parcelas"] = {"p1": {"id": "p1", "nombre": "PARCELA UNO", "rancho_id": "r1", "cultivo": "Ajo", "datos": {"hectareas": 3, **E}, "actualizado": V}}
t["trabajadores"] = {"t-ana": {"id": "t-ana", "nombre": "ANA INVENTADA", "pin": "4101", "datos": {"categoria": "jornalero", "sueldo_dia": 400, **E}, "actualizado": V},
                     "t-beto": {"id": "t-beto", "nombre": "BETO INVENTADO", "pin": "4102", "datos": {"categoria": "jornalero", "sueldo_dia": 400, **E}, "actualizado": V}}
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
def abrir_menu(pg): pg.get_by_role("button", name="Menú").first.click(); pg.wait_for_timeout(500)
franja = lambda pg: pg.locator(".franja-vista")
def ver_como(pg, perfil, persona=None):
    abrir_menu(pg); pg.get_by_role("button", name="Ver la app como otro perfil").click(); pg.wait_for_timeout(200)
    pg.locator(".ver-como").get_by_role("button", name=perfil, exact=True).click(); pg.wait_for_timeout(300)
    if persona: pg.get_by_label("De quién se ve la pantalla").select_option(label=persona)
    pg.wait_for_timeout(900); cierra_tutorial(pg)
def volver(pg): franja(pg).get_by_role("button", name="Volver a mi vista").click(); pg.wait_for_timeout(800)

with sync_playwright() as p:
    b = p.chromium.launch(); errs = []
    def aparato(cuenta, ancho=390, alto=820, instalada=False):
        ctx = b.new_context(viewport={"width": ancho, "height": alto}, timezone_id="America/Mexico_City", service_workers="block")
        ctx.route("**/*", lambda r: r.continue_() if "localhost" in r.request.url else r.abort()); ctx.route(N.NUBE + "/**", nube)
        pg = ctx.new_page(); pg.dialogos = []
        if instalada: pg.add_init_script("const mm = window.matchMedia.bind(window); window.matchMedia = (q) => /standalone/.test(q) ? { matches: true, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} } : mm(q);")
        pg.on("pageerror", lambda e: errs.append(str(e) + " @ " + (e.stack or "")[:300])); pg.on("dialog", lambda d: (pg.dialogos.append(d.message), d.accept())); _preguntas.conectar(pg, lambda d: (pg.dialogos.append(d.message), d.accept()))
        pg.goto(URL); pg.wait_for_selector("#root > *", state="attached"); pg.wait_for_timeout(1500)
        pg.get_by_placeholder("Tu correo o tu PIN").fill(cuenta["correo"]); pg.get_by_placeholder("Contraseña", exact=True).fill("contrasena-larga-1"); pg.get_by_role("button", name="Entrar").click()
        for _ in range(30):
            pg.wait_for_timeout(300)
            if pg.locator(".login-bg").count() == 0: break
        pg.wait_for_timeout(2500); cierra_tutorial(pg); return pg

    A = aparato(ADM)
    caso("en su vista de siempre no hay franja", franja(A).count() == 0)
    abrir_menu(A); caso("el Menú del superadministrador ofrece ver la app como otro perfil", A.get_by_role("button", name="Ver la app como otro perfil").count() == 1)
    A.get_by_role("button", name="Cerrar").first.click(); A.wait_for_timeout(300)

    # ── cada perfil con cuenta: entra, dice cuál, y regresa ──
    for perfil, senal, no in [("Dirección", "Dirección", None), ("Finanzas", "Finanzas", None), ("Encargado", "Encargado", "Arranque"), ("Agronomía", "Agronomía", "Arranque")]:
        ver_como(A, perfil)
        tx = franja(A).inner_text() if franja(A).count() else ""
        caso(f"{perfil}: la franja de arriba dice que se ve como {perfil}", f"Viendo como {senal}" in tx and "Volver a mi vista" in tx, tx)
        fr = franja(A).bounding_box() or {}
        caso(f"{perfil}: la franja está a la vista, arriba", fr.get("y", 99) <= 2 and fr.get("height", 0) >= 36, fr)
        abrir_menu(A); m = cuerpo(A)
        caso(f"{perfil}: su menú no ofrece abrir otra vista ni lo que no es suyo", "Ver la app como otro perfil" not in m and (no is None or no not in m), m[:300])
        A.get_by_role("button", name="Cerrar").first.click(); A.wait_for_timeout(300)
        A.evaluate("window.scrollTo(0, 600)"); A.wait_for_timeout(300)
        caso(f"{perfil}: al deslizar, la franja sigue a la vista", (franja(A).bounding_box() or {}).get("y", 99) <= 2)
        volver(A)
        caso(f"{perfil}: «Volver a mi vista» regresa a la administración", franja(A).count() == 0 and A.locator(".login-bg").count() == 0)
    abrir_menu(A); caso("de regreso, el Menú vuelve a ser el de administración", "Arranque" in cuerpo(A)); A.get_by_role("button", name="Cerrar").first.click(); A.wait_for_timeout(300)

    # ── la bodega no tiene menú: se regresa por la franja ──
    ver_como(A, "Bodega (punto de venta)")
    caso("Bodega: abre en el punto de venta, con su franja", "Viendo como Bodega" in (franja(A).inner_text() if franja(A).count() else "") and A.get_by_role("button", name="Menú").count() == 0, cuerpo(A)[:200])
    volver(A); caso("Bodega: regresa por la franja", franja(A).count() == 0 and A.get_by_role("button", name="Menú").count() >= 1)

    # ── un perfil de campo pide de quién ──
    abrir_menu(A); A.get_by_role("button", name="Ver la app como otro perfil").click(); A.locator(".ver-como").get_by_role("button", name="Trabajador", exact=True).click(); A.wait_for_timeout(300)
    ops = A.get_by_label("De quién se ve la pantalla").locator("option").all_inner_texts()
    caso("Trabajador: pregunta de quién y ofrece a la gente del catálogo", franja(A).count() == 0 and "ANA INVENTADA" in ops and "BETO INVENTADO" in ops, ops)
    A.locator(".ver-como").get_by_role("button", name="Cuadrilla", exact=True).click(); A.wait_for_timeout(300)
    caso("Cuadrilla sin nadie dado de alta: lo dice y no entra", "No hay nadie dado de alta como cuadrilla" in cuerpo(A) and franja(A).count() == 0)
    A.locator(".ver-como").get_by_role("button", name="Trabajador", exact=True).click(); A.wait_for_timeout(200)
    A.get_by_label("De quién se ve la pantalla").select_option(label="ANA INVENTADA"); A.wait_for_timeout(1200); cierra_tutorial(A)
    tx = franja(A).inner_text() if franja(A).count() else ""
    caso("Trabajador: la franja dice de quién es la pantalla", "Viendo como Trabajador: ANA INVENTADA" in tx, tx)
    caso("Trabajador: es su pantalla de captura", "Mi Registro" in cuerpo(A) and "PARCELA UNO" in cuerpo(A), cuerpo(A)[:300])
    A.wait_for_timeout(1500)
    caso("la vista no cierra la sesión ni manda a la entrada", A.locator(".login-bg").count() == 0)

    # ── es funcional: reportar algo desde la vista del trabajador sube con la cuenta que mira ──
    A.evaluate("p => window.__agroIr(p)", "reporte"); A.wait_for_timeout(700); cierra_tutorial(A)
    hay_reporte = A.locator("textarea").count() > 0
    if hay_reporte:
        A.locator("textarea").first.fill("Fuga inventada en la manguera"); A.wait_for_timeout(200)
        A.get_by_text("Equipo", exact=True).first.click(); A.wait_for_timeout(150)
        A.get_by_role("button", name="Enviar Reporte").click(); A.wait_for_timeout(900)
    inc = [r for r in (t.get("incidencias") or {}).values()] if subio(A) else []
    d = (inc[0].get("datos") or {}) if inc else {}
    caso("lo capturado en la vista sube a la nube (es de verdad)", len(inc) == 1, f"reporte={hay_reporte} {cuerpo(A)[:300]}")
    caso("y dice qué cuenta lo capturó de verdad", (d.get("_enVista") or {}).get("de", {}).get("nombre") == "ADMIN DE PRUEBA" and (d.get("_enVista") or {}).get("como") == "trabajador", d)
    caso("la nube no rechazó nada", not nube.rechazos, nube.rechazos)

    # ── recargar regresa a la vista propia ──
    A.reload(); A.wait_for_selector("#root > *", state="attached"); A.wait_for_timeout(4000); cierra_tutorial(A)
    caso("recargar regresa a la vista propia (la vista no se guarda)", franja(A).count() == 0 and A.locator(".login-bg").count() == 0 and A.get_by_role("button", name="Menú").count() >= 1, cuerpo(A)[:200])

    # ── quien no es superadministrador no lo tiene ──
    Enc = aparato(ENC); abrir_menu(Enc)
    caso("un encargado de verdad no tiene «Ver la app como otro perfil»", "Ver la app como otro perfil" not in cuerpo(Enc))

    # ── en computadora también ──
    ctx = b.new_context(viewport={"width": 1280, "height": 800}, timezone_id="America/Mexico_City", service_workers="block")
    ctx.route("**/*", lambda r: r.continue_() if "localhost" in r.request.url else r.abort()); ctx.route(N.NUBE + "/**", nube)
    C = ctx.new_page(); C.on("pageerror", lambda e: errs.append(str(e))); _preguntas.conectar(C, lambda d: d.accept())
    C.goto(URL); C.wait_for_selector("#root > *", state="attached"); C.wait_for_timeout(1500); C.get_by_placeholder("Tu correo o tu PIN").fill(ADM["correo"]); C.get_by_placeholder("Contraseña", exact=True).fill("contrasena-larga-1"); C.get_by_role("button", name="Entrar").click(); C.wait_for_timeout(4500); cierra_tutorial(C)
    bt = C.get_by_role("button", name="Ver la app como otro perfil")
    caso("en computadora está en la columna del menú", bt.count() >= 1)
    if bt.count():
        bt.first.scroll_into_view_if_needed(); bt.first.click(); C.wait_for_timeout(200); C.locator(".ver-como").get_by_role("button", name="Dirección", exact=True).click(); C.wait_for_timeout(1000)
    caso("en computadora la franja sale y regresa", C.locator(".franja-vista").count() == 1)
    if C.locator(".franja-vista").count(): C.locator(".franja-vista button").click(); C.wait_for_timeout(700)
    caso("en computadora, de regreso", C.locator(".franja-vista").count() == 0)

    # ── INSTALADA Y ANGOSTA, como el teléfono de Luis (14 dic): la franja va DEBAJO de la barra, sin hueco arriba, y el
    #    título de la pantalla debajo de la franja, sin tapar lo que sigue. ──
    T = aparato(ADM, ancho=309, alto=640, instalada=True)
    ver_como(T, "Bodega (punto de venta)")
    c = T.evaluate("""() => { const r = (s) => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return [Math.round(b.top), Math.round(b.bottom)]; };
      const t = document.querySelector('.top-bar'), sig = t && t.nextElementSibling, sb = sig && sig.getBoundingClientRect();
      return { barra: r('.barra-app'), franja: r('.franja-vista'), top: r('.top-bar'), sigue: sb ? Math.round(sb.top) : null, ancho: document.documentElement.scrollWidth, dice: document.querySelector('.franja-vista span')?.textContent }; }""")
    caso("instalada: la barra arriba, la franja pegada debajo y el título debajo de la franja (sin hueco fantasma)", c["barra"] == [0, 48] and c["franja"] and c["franja"][0] == 48 and c["top"] and c["top"][0] == c["franja"][1], c)
    caso("el título no tapa lo que sigue, y nada se sale de lo ancho", c["sigue"] is not None and c["sigue"] >= c["top"][1] - 1 and c["ancho"] <= 309, c)
    caso("en un teléfono angosto la franja dice el perfil completo («Viendo como Bodega»)", c["dice"] == "Viendo como Bodega", c)
    volver(T)
    caso("y de regreso la barra sigue arriba", (T.locator(".barra-app").bounding_box() or {}).get("y") == 0 and franja(T).count() == 0)

    caso("ninguna pantalla tronó", not errs, errs[:3])
    if os.environ.get("FOTO"):
        ver_como(A, "Encargado"); A.screenshot(path=os.environ["FOTO"])
    b.close()
nube.resumen() if hasattr(nube, "resumen") else None
print(f"\n{sum(res)} de {len(res)} pasan"); sys.exit(0 if all(res) else 1)

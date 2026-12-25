"""AUDITORÍA FUNCIONAL · LA PRIMERA SEMANA, DEL LUNES A LA HOJA DE PAGOS DEL SÁBADO (5 dic), vivida como la va a vivir
quien lleva el rancho. La base se siembra COMO ESTÁ PRODUCCIÓN —23 personas con su sueldo por semana y sin PIN, 22
parcelas sin datos, ningún encargado, nada capturado— y se usa la app como persona, desde el teléfono, toda la semana:
se empieza a usar un MIÉRCOLES (lunes y martes se ponen al corriente), un día falta alguien, otro se registra antes de
las 5 y nadie vuelve a poner las salidas, otro alguien sale antes, otro se olvidan las entradas y salidas, y el sábado
se pide la hoja antes de registrar el día, se saca la hoja para firmar, se registran los pagos, se cierra la semana y
se confirman. El lunes siguiente se copia lo del sábado. Se cuentan los toques DESDE EL INICIO de la app (no
desde la pantalla ya abierta) y se comprueba que la app nunca diga que «no vino nadie» de un día que nadie registró.
Cuentas, nube de imitación, datos inventados (ni un nombre real de persona ni de parcela).
Uso:  VITE_SUPABASE_URL=http://localhost:5199 VITE_SUPABASE_ANON_KEY=prueba npx vite --port 5174 &
      python3 pruebas/auditoria_primera_semana_navegador.py          (FOTOS=/ruta para guardar capturas)"""
import sys as _sys, pathlib as _pl; _sys.path.insert(0, str(_pl.Path(__file__).parent / "apoyo")); import dialogos as _preguntas; from fechas import dicha
import datetime, os, pathlib, re, sys
from collections import Counter
sys.path.insert(0, str(pathlib.Path(__file__).parent / "apoyo")); import nube_entera as N
from playwright.sync_api import sync_playwright
URL = os.environ.get("URL", "http://localhost:5174/"); FOTOS = os.environ.get("FOTOS")
LUN, MAR, MIE, JUE, VIE, SAB = "2026-12-07", "2026-12-08", "2026-12-09", "2026-12-10", "2026-12-11", "2026-12-12"
LUN2, MAR2, MIE2, SAB2 = "2026-12-14", "2026-12-15", "2026-12-16", "2026-12-19"
res = []
def caso(n, ok, det=""): res.append(bool(ok)); print(("PASA  " if ok else "FALLA ") + n + (" — " + str(det)[:900] if det and not ok else ""), flush=True)
plano = lambda t: t.replace("\n", " | ")
ADM = N.cuenta(1, "admin@prueba.invalid", "ADMINISTRADOR DE PRUEBA", "superadmin"); FIN = N.cuenta(2, "finanzas@prueba.invalid", "FINANZAS DE PRUEBA", "finanzas")
E = {"_espacio": "localhost"}; V = "2026-11-28T00:00:00Z"
# Como producción: once ranchos (uno es la nave, sin parcelas), 22 parcelas, 23 personas con sueldo por semana. Todo inventado.
RANCHOS = [("r-nave", "NAVE INVENTADA", []), ("r-a", "ALAMOS", ["ALAMOS 1", "ALAMOS 2", "ALAMOS 3", "ALAMOS 4"]), ("r-b", "BORDO", ["BORDO 1", "BORDO 2", "BORDO 3"]),
           ("r-c", "CERRITO", ["CERRITO 1", "CERRITO 2", "CERRITO 3", "CERRITO 4"]), ("r-d", "DURAZNOS", ["DURAZNOS 1", "DURAZNOS 2", "DURAZNOS 3"]), ("r-e", "ESTANQUE", ["ESTANQUE 1", "ESTANQUE 2"]),
           ("r-f", "FRESNOS", ["FRESNOS 1", "FRESNOS 2"]), ("r-g", "GRANJA", ["GRANJA"]), ("r-h", "HUERTA", ["HUERTA"]), ("r-i", "ISLA", ["ISLA"]), ("r-j", "JAGUEY", ["JAGUEY"])]
GENTE = ["ANA", "BETO", "CARLA", "DANIEL", "ELSA", "FELIPE", "GLORIA", "HUGO", "IRMA", "JAIME", "KARLA", "LEO", "MARTA", "NOE", "OLGA", "PACO", "QUETA", "RAUL", "SARA", "TOÑO", "URIEL", "VERO", "XIMENA"]
nube = N.Nube([ADM, FIN], inicio=None)
nube.t["ranchos"] = {i: {"id": i, "nombre": n, "datos": {**({"lat": 22.9, "lng": -102.7, "principal": True} if i == "r-nave" else {}), **E}, "actualizado": V} for i, n, _ in RANCHOS}
nube.t["parcelas"] = {}
for i, _, ps in RANCHOS:
    for k, n in enumerate(ps): nube.t["parcelas"][f"p-{i[2:]}{k}"] = {"id": f"p-{i[2:]}{k}", "nombre": n, "rancho_id": i, "datos": {"clave": n.replace(" ", ""), **E}, "actualizado": V}
CULTIVOS = [("Ajo", 210), ("Avena", 120), ("Chile de árbol", 180), ("Chile mirasol", 180), ("Frijol", 110), ("Maíz amarillo", 150), ("Maíz blanco", 150), ("Tomata", 110), ("Tomate rojo", 150), ("Tomatillo", 110)]
cid = lambda n: "cul_" + n.lower().replace(" ", "_").replace("á", "a").replace("í", "i")
nube.t["cultivos"] = {cid(n): {"id": cid(n), "nombre": n, "datos": {"emoji": "🌱", "clave": n[:3].upper(), "duracionDias": d, "camasPorHa": 0, "fenologia": [], "unidadCosecha": "kg", "variedades": [], **E}, "actualizado": V} for n, d in CULTIVOS}
SEMANA = lambda k: 2400 + 100 * (k % 6)                       # lo que gana cada quien por semana
nube.t["trabajadores"] = {f"t-{k:02d}": {"id": f"t-{k:02d}", "nombre": f"{n} INVENTADA", "datos": {"categoria": "jornalero", "sueldo_semana": SEMANA(k), "sueldo_dia": round(SEMANA(k) / 6, 2),
                          "historialSueldo": [{"desde": "2026-11-16", "sueldo_dia": round(SEMANA(k) / 6, 2), "sueldo_semana": SEMANA(k), "anterior": round(SEMANA(k) / 6, 2)}], **E}, "actualizado": V} for k, n in enumerate(GENTE)}
TOTAL = sum(SEMANA(k) for k in range(23))                    # la semana completa de los 23
XIM, URI = 22, 20
pesos = lambda x: "$" + (f"{x:,.2f}".rstrip("0").rstrip(".") if abs(x - round(x)) > 0.004 else f"{round(x):,}")
reloj = {"ms": 0}
nube.reloj = lambda: datetime.datetime.fromtimestamp(reloj["ms"] / 1000, datetime.timezone.utc) if reloj["ms"] else datetime.datetime.now(datetime.timezone.utc)
def hora(pg): reloj["ms"] = max(reloj["ms"], pg.evaluate("() => Date.now()")) + 40
ir = lambda pg, p: (hora(pg), pg.evaluate("p => window.__agroIr(p)", "home"), pg.wait_for_timeout(250), pg.evaluate("p => window.__agroIr(p)", p), pg.wait_for_timeout(700), hora(pg))
def inicio(pg): hora(pg); pg.evaluate("p => window.__agroIr(p)", "movimientos"); pg.wait_for_timeout(200); pg.evaluate("p => window.__agroIr(p)", "home"); pg.wait_for_timeout(700); pg.evaluate("() => window.scrollTo(0, 0)"); hora(pg)
cuerpo = lambda pg: plano(pg.locator("body").inner_text())
datos = lambda pg: pg.evaluate("() => window.__agroDatos")
evs = lambda pg, tipo, fecha=None: [e for e in datos(pg)["eventos"] if e["tipo"] == tipo and (fecha is None or e.get("fecha") == fecha) and e.get("estado", "vigente") == "vigente"]
# Lo que contesta un botón de abajo sale en su renglón (arriba) y, si ese renglón no se ve, también en el aviso de la app: es lo mismo, se lee una vez.
dice = lambda pg: " ".join(dict.fromkeys(x.replace("✕", "").strip() for x in pg.locator("[role=alert]").all_inner_texts() if x.strip()))
porque = lambda pg: ([d for d in pg.dialogos if d[0] == "prompt"] or [("", "", "")])[-1][2]      # el motivo que traía escrito la última pregunta
COLA = "() => JSON.parse(localStorage.getItem('agro_cola_v8:localhost') || '[]').length"
def subio(pg, seg=60):
    for _ in range(seg * 2):
        pg.wait_for_timeout(500); hora(pg)
        if pg.evaluate(COLA) == 0: return True
    return False
def foto(pg, nombre, completa=False):
    if FOTOS: pathlib.Path(FOTOS).mkdir(parents=True, exist_ok=True); pg.screenshot(path=f"{FOTOS}/{nombre}.png", full_page=completa)
PALABRAS = re.compile(r"\bjornal\w*|\bfaenas?\b|\blabor(?:es)?\b")
marcas = lambda pg, fecha: Counter((x["datos"]["sentido"], x["cuando"][11:16]) for x in evs(pg, "marca", fecha))
# Lo que la app tiene cargado a una parcela ese día (mano de obra), y lo que le corresponde a una persona ese día.
costo_de = lambda pg, pid, fecha: round(sum(a.get("costoTotal") or 0 for a in datos(pg).get("actividadesContables", []) if a.get("parcelaId") == pid and a.get("fecha") == fecha), 2)
# Los ratos de ese día que nadie ha dicho qué fueron (dentro de la jornada, sin parcela ni causa): lo «por aclarar».
sin_aclarar = lambda pg, fecha: len([x for x in datos(pg)["manoDeObraEventos"]["partes"] if x["fecha"] == fecha and not x.get("parcelaId") and not x.get("vehiculoId") and not x.get("causa") and not x.get("sinHoras")])
dev_de = lambda pg, tid, fecha: next((d for d in datos(pg)["manoDeObraEventos"]["devengado"] if d["trabajadorId"] == tid and d["fecha"] == fecha), None)
def pintados(pg, fecha):
    """(cuántas personas, cuántas celdas) con algo pintado ese día: lo último de cada celda."""
    todos = [e for e in datos(pg)["eventos"] if e.get("fecha") == fecha and e.get("estado", "vigente") == "vigente" and (e["tipo"] == "asignacion" or (e["tipo"] == "fin_asignacion" and e["datos"].get("borra")))]
    vistas = {}
    for e in sorted(todos, key=lambda e: (e.get("capturado") or "", e["id"])):
        for t in e["datos"]["trabajadorIds"]: vistas[(t, e["datos"].get("corte"))] = e["tipo"] == "asignacion"
    vivas = [k for k, v in vistas.items() if v]
    return len({k[0] for k in vivas}), len(vivas)

def hoja_jpg():
    import io, random
    from PIL import Image
    random.seed(7); im = Image.frombytes("RGB", (500, 380), bytes(random.randrange(256) for _ in range(500 * 380 * 3))); b = io.BytesIO(); im.save(b, "jpeg"); return b.getvalue()

with sync_playwright() as p:
    b = p.chromium.launch(); errs = []
    def aparato(cuenta, dia, hh, ancho=390, alto=820):
        ctx = b.new_context(viewport={"width": ancho, "height": alto}, timezone_id="America/Mexico_City", service_workers="block", device_scale_factor=2 if FOTOS else 1)
        ctx.route("**/*", lambda r: r.continue_() if "localhost" in r.request.url else r.abort()); ctx.route(N.NUBE + "/**", nube)
        pg = ctx.new_page(); pg.on("pageerror", lambda e: errs.append(str(e) + " @ " + (e.stack or "")[:400]))
        pg.dialogos = []; pg.respuesta = None; pg.acepta = True; pg.toques = 0; pg.relojmal = False
        def dialogo(d):
            pg.dialogos.append((d.type, d.message, d.default_value))
            if d.type == "prompt": d.accept(pg.respuesta if pg.respuesta is not None else d.default_value)
            elif d.type == "confirm" and not pg.acepta: d.dismiss()
            else: d.accept()
        pg.on("dialog", dialogo); _preguntas.conectar(pg, dialogo)
        pg.expose_function("avisoDeLaApp", lambda m: pg.dialogos.append(("alert", m, ""))); pg.add_init_script("addEventListener('agro:aviso', e => window.avisoDeLaApp && window.avisoDeLaApp(e.detail))")
        t0 = int(datetime.datetime.fromisoformat(f"{dia}T{hh}:00-06:00").timestamp() * 1000); reloj["ms"] = max(reloj["ms"], t0)
        pg.clock.install(time=f"{dia}T{hh}:00-06:00"); pg.goto(URL); pg.wait_for_selector("#root > *", state="attached"); pg.wait_for_timeout(1500); hora(pg)
        pg.get_by_placeholder("Tu correo o tu PIN").fill(cuenta["correo"]); pg.get_by_placeholder("Contraseña", exact=True).fill("contrasena-larga-1"); pg.get_by_role("button", name="Entrar").click()
        for _ in range(30):
            pg.wait_for_timeout(300)
            if pg.locator(".login-bg").count() == 0: break
        pg.wait_for_timeout(2500); hora(pg); return pg
    # El reloj del servidor de imitación avanza ANTES que el del teléfono: si no, la app mide (bien) que el teléfono va
    # adelantado y lo dice. Aquí el teléfono trae su hora bien toda la semana.
    def avanza(pg, horas):
        ms = int(horas * 3600 * 1000); reloj["ms"] = max(reloj["ms"], pg.evaluate("() => Date.now()") + ms)
        pg.clock.fast_forward(ms); pg.wait_for_timeout(400); hora(pg)
        if "La hora de este teléfono" in cuerpo(pg): pg.relojmal = True
    # Un toque de persona (se cuenta). Escoger en una lista son dos: abrirla y tocar la opción. Lo que se toca tiene que
    # poder tocarse: si no está en la pantalla, deslizar hasta ahí no cuenta como toque, pero tiene que existir.
    # Hasta esa hora de ese día (hora del rancho), sin depender de cuánto tardó lo anterior.
    def hasta(pg, dia, hh):
        meta = int(datetime.datetime.fromisoformat(f"{dia}T{hh}:00-06:00").timestamp() * 1000)
        avanza(pg, (meta - pg.evaluate("() => Date.now()")) / 3600000)
    def toca(pg, loc, espera=220): loc.first.click(); pg.toques += 1; pg.wait_for_timeout(espera)
    def escoge(pg, loc, **que): loc.select_option(**que); pg.toques += 2; pg.wait_for_timeout(140)
    def pincel(pg, parcela, actividad):
        escoge(pg, pg.get_by_label("Parcela del pincel nuevo"), label=parcela); escoge(pg, pg.get_by_label("Actividad del pincel nuevo"), label=actividad)
        toca(pg, pg.get_by_role("button", name="+ Pincel nuevo"), 250)
    def tab(pg, nombre):
        # Lo que no está arriba vive en «Más ▾» (Luis, 17 dic).
        t = pg.locator(".tab-pill:not(.mas)", has_text=nombre)
        if not t.count() and pg.locator(".tab-pill.mas").count():
            if not pg.locator(".mas-op", has_text=nombre).count(): pg.locator(".tab-pill.mas").first.click(); pg.wait_for_timeout(200)
            t = pg.locator(".mas-op", has_text=nombre)
        t.first.click(); pg.wait_for_timeout(450)
    tarjeta = lambda pg, nombre: pg.locator(".card", has=pg.locator(".font-bold", has_text=nombre)).last
    hoy_ = lambda pg: pg.get_by_role("region", name="El trabajo de hoy")
    sinreg = lambda pg: pg.get_by_role("region", name="Días sin registrar")
    def poner_marcas(pg, n, motivo=None, termino=True):
        pg.respuesta = motivo; pg.acepta = termino
        toca(pg, pg.get_by_role("button", name=f"Ponerles entrada y salida a los {n} que no checaron"), 1000); pg.toques += 1     # el porqué: se escribe una vez o se acepta el de ayer

    # ══════════ 1 · MIÉRCOLES, 5:30 DE LA TARDE: SE EMPIEZA A USAR A MEDIA SEMANA ══════════
    A = aparato(ADM, MIE, "17:30")
    A.locator(".enf", has_text="El rancho").click(); A.wait_for_timeout(500); A.evaluate("() => window.scrollTo(0, 0)")
    toca(A, A.get_by_role("region", name="Para empezar").get_by_role("button", name="Registra el trabajo de hoy"), 800)
    toca(A, A.get_by_label("Poner a todos en la tabla"), 400)
    pincel(A, "ALAMOS 1", "Riego")
    for c in ("7–10", "10–13", "14–17"): toca(A, A.get_by_label(f"Pintar a todos en {c}"), 300)
    poner_marcas(A, 23, "todavia no hay checador en el rancho")
    caso(f"el primer día (un miércoles) queda registrado para los 23 en {A.toques} toques desde el inicio: 13 o menos", A.toques <= 13 and marcas(A, MIE) == Counter({("entrada", "13:00"): 23, ("salida", "23:00"): 23}), [A.toques, marcas(A, MIE)])
    # La hora de la comida: entre el corte de 10 a 1 y el de 2 a 5 queda una hora sin pintar, de cada quien
    caso("al poner las marcas avisa que la hora de la comida (13–14) queda por aclarar y cuál botón lo dice (antes había que saberlo)",
         "La hora de la comida (13–14) queda por aclarar: si fue descanso, toca «La comida (13–14) fue descanso»." in dice(A), dice(A)[:400])
    antes = sin_aclarar(A, MIE)
    toca(A, A.get_by_role("button", name="La comida (13–14) fue descanso"), 800)
    caso("un toque más y la comida de los 23 queda dicha como descanso por una persona: esa hora ya no está «por aclarar» (eran 23 ratos, uno por persona)",
         antes == 23 and sin_aclarar(A, MIE) == 0 and len(evs(A, "aclaracion", MIE)) == 23 and "Comida aclarada como descanso para 23." in dice(A), [antes, sin_aclarar(A, MIE), len(evs(A, "aclaracion", MIE)), dice(A)[:200]])

    inicio(A); h = hoy_(A); th = plano(h.inner_text()) if h.count() else ""
    caso("con el primer día registrado, «Para empezar» se apaga y en su lugar queda «El trabajo de hoy»: dónde se registra el día ya no hay que saberlo", A.get_by_role("region", name="Para empezar").count() == 0 and "Hoy hay registro de 23 de 23 personas." in th and h.get_by_role("button", name="Abrir la tabla de hoy").count() == 1, th or cuerpo(A)[:400])
    caso("y dice, una vez por día, los días de esta semana que nadie registró: lunes 7 y martes 8, cada uno con su botón", "nadie tiene nada registrado estos días" in th and h.get_by_role("button", name="Registrar el lunes 7").count() == 1 and h.get_by_role("button", name="Registrar el martes 8").count() == 1, th)
    caso("la tarjeta se ve sin deslizar al abrir la app y trae su ✕ como las otras del inicio", h.bounding_box()["y"] + 60 < 820 and h.get_by_label("Quitar «El trabajo de hoy» de mi inicio").count() == 1, h.bounding_box())
    caso("mientras falte algo del trabajo (aquí, dos días atrasados), las preguntas quedan plegadas en un renglón: lo primero es lo de hoy", A.locator(".preg-plegada").count() == 1 and "¿Qué hay sembrado" not in cuerpo(A), cuerpo(A)[:500])
    caso("lo último que se hizo dice que fue hoy, dónde y cuántos anduvieron, en un renglón", "ALAMOS 1 · hoy · 23 personas" in cuerpo(A), cuerpo(A)[-400:])
    caso("y el inicio sigue cabiendo en menos de dos pantallas", A.evaluate("document.documentElement.scrollHeight") < 1640, A.evaluate("document.documentElement.scrollHeight"))
    foto(A, "01-inicio-el-trabajo-de-hoy")

    A.toques = 0; toca(A, h.get_by_role("button", name="Pagos de la semana ›"), 900); t = cuerpo(A)
    caso("desde ahí, un toque lleva a Pagos al personal", "Pagos al personal" in t and A.toques == 1, t[:200])
    s = sinreg(A); ts = plano(s.inner_text()) if s.count() else ""
    caso("Pagos NO dice que 23 personas «no vinieron» el lunes y el martes: dice que esos dos días no hay nada registrado de nadie y que todavía no cuentan",
         "El lunes 7 y martes 8: no hay nada registrado de nadie" in ts and "todavía no cuentan para el pago de la semana" in ts and "sin explicar" not in t, ts or t[:500])
    caso("y cada día trae su botón para registrarlo", s.get_by_role("button", name="Registrar el lunes 7").count() == 1 and s.get_by_role("button", name="Registrar el martes 8").count() == 1)
    caso("la pestaña de Asistencia cuenta 2 cosas por resolver (los dos días), no 46 (una por persona y día)", A.locator(".tab-pill", has_text="Asistencia").inner_text().strip() == "Asistencia (2)", A.locator(".tab-pill", has_text="Asistencia").inner_text())
    caso("a cada quien le corresponde su día del miércoles (la semana entre 6) y nada más", "ANA INVENTADA | 1 día trabajado | $400" in t and f"TOTAL A PAGAR | {pesos(round(TOTAL / 6, 2))}" in t, t[300:800])
    tot = A.get_by_role("region", name="Total de la semana")
    caso("el total y la hoja para firmar están ARRIBA, a la vista al abrir (estaban debajo de las 23 personas)", tot.count() == 1 and tot.get_by_role("button", name="Hoja para firmar").bounding_box()["y"] < 820 and "23 personas en la lista" in tot.inner_text(), tot.bounding_box() if tot.count() else "no está")
    foto(A, "02-pagos-miercoles")
    tab(A, "Asistencia"); t = cuerpo(A)
    caso("en Asistencia tampoco hay 46 renglones de «decir qué pasó»: sale el mismo aviso de los dos días", A.get_by_role("button", name="Decir qué pasó", exact=True).count() == 0 and "No vinieron y nadie ha dicho por qué" not in t and sinreg(A).count() == 1, t[:500])
    A.get_by_role("button", name="No se trabajó alguno de esos días: decir qué pasó con cada quien").click(); A.wait_for_timeout(400)
    caso("si de verdad no se trabajó, la lista persona por persona sigue ahí (46), detrás de un toque: no se perdió nada", A.get_by_role("button", name="Decir qué pasó", exact=True).count() == 46)
    tab(A, "Planta"); tot.get_by_role("button", name="Hoja para firmar").click(); A.wait_for_timeout(600); t = cuerpo(A)
    caso("la hoja para firmar avisa que le faltan dos días para todos, antes de imprimirla", "El lunes 7 y martes 8 no están registrados: la hoja sale sin esos días para todos" in t, t[:500])
    A.get_by_role("button", name="Volver").click(); A.wait_for_timeout(400)

    # ── Poner al corriente el lunes y el martes ──
    A.toques = 0; toca(A, sinreg(A).get_by_role("button", name="Registrar el lunes 7"), 900)
    caso("«Registrar el lunes 7» abre la tabla por cortes YA en el lunes", A.get_by_text("Tabla por cortes", exact=True).count() == 1 and A.get_by_label("Día de la tabla").input_value() == LUN, A.get_by_label("Día de la tabla").input_value() if A.get_by_label("Día de la tabla").count() else cuerpo(A)[:300])
    toca(A, A.get_by_label("Poner a todos en la tabla"), 400)
    copiar = A.get_by_role("button", name=re.compile("^Copiar lo de"))
    caso("no hay que armar los pinceles otra vez: ofrece copiar lo del miércoles 9, que es el día registrado más cercano", copiar.count() == 1 and copiar.inner_text() == "Copiar lo del miércoles 9", copiar.all_inner_texts())
    toca(A, copiar, 800); poner_marcas(A, 23)
    caso(f"el lunes atrasado queda igual que el miércoles en {A.toques} toques: 5 o menos (eran 13: fecha, gente, pincel, tres cortes y marcas)",
         A.toques <= 5 and pintados(A, LUN) == (23, 69) and marcas(A, LUN) == Counter({("entrada", "13:00"): 23, ("salida", "23:00"): 23}) and porque(A) == "todavia no hay checador en el rancho", [A.toques, pintados(A, LUN), marcas(A, LUN)])
    inicio(A); h = hoy_(A)
    caso("de vuelta en el inicio, ya sólo falta el martes", h.get_by_role("button", name="Registrar el lunes 7").count() == 0 and h.get_by_role("button", name="Registrar el martes 8").count() == 1 and "este día" in h.inner_text(), plano(h.inner_text()))
    A.toques = 0; toca(A, h.get_by_role("button", name="Registrar el martes 8"), 900)
    toca(A, A.get_by_label("Poner a todos en la tabla"), 400)
    copiar = A.get_by_role("button", name=re.compile("^Copiar lo de"))
    caso("el martes, con el lunes ya puesto, se copia «lo de ayer»", copiar.inner_text() == "Copiar lo de ayer", copiar.all_inner_texts())
    toca(A, copiar, 800); poner_marcas(A, 23)
    caso(f"el martes atrasado, desde el inicio: {A.toques} toques (5 o menos)", A.toques <= 5 and pintados(A, MAR) == (23, 69) and sum(marcas(A, MAR).values()) == 46, [A.toques, pintados(A, MAR)])
    inicio(A)
    caso("puestos los dos días, el inicio ya no pide nada atrasado", "nadie tiene nada registrado" not in hoy_(A).inner_text(), plano(hoy_(A).inner_text()))
    caso("y con todo al corriente, las preguntas vuelven a abrirse solas (ya no hay nada del día por hacer)", A.locator(".preg-plegada").count() == 0 and "¿Qué hay sembrado en ALAMOS 1?" in cuerpo(A), cuerpo(A)[:600])
    caso("todo lo del miércoles y lo atrasado subió, y la base no rechazó nada", subio(A) and not nube.detalle, nube.detalle[:3])

    # ══════════ 2 · JUEVES EN LA MAÑANA: HOY TODAVÍA NO SE REGISTRA, Y NADIE «FALTÓ» ══════════
    avanza(A, 14.4); inicio(A); h = hoy_(A); th = plano(h.inner_text())          # jueves, cerca de las 8
    caso("a las 8 de la mañana el inicio dice que hoy todavía no hay nada registrado y ofrece registrarlo (no dice que faltaron 23)", "Hoy todavía no hay nada registrado." in th and h.get_by_role("button", name="Registrar el trabajo de hoy").count() == 1, th)
    ir(A, "nomina"); t = cuerpo(A)
    caso("y Pagos tampoco: tres días trabajados cada quien, nadie «sin explicar», Asistencia sin pendientes, y un renglón que dice que hoy (jueves 10) todavía no hay nada",
         "ANA INVENTADA | 3 días trabajados | $1,200" in t and "sin explicar" not in t and A.locator(".tab-pill", has_text="Asistencia").inner_text().strip() == "Asistencia" and "Hoy (jueves 10) todavía no hay nada registrado." in t, t[:700])
    hasta(A, JUE, "16:40"); inicio(A); A.toques = 0                              # jueves, 4:40 de la tarde: el último corte todavía no acaba
    toca(A, hoy_(A).get_by_role("button", name="Registrar el trabajo de hoy"), 900)
    toca(A, A.get_by_label("Poner a todos en la tabla"), 400)
    toca(A, A.get_by_label("Quitar a XIMENA INVENTADA de la tabla de este día"))
    toca(A, A.get_by_role("button", name="Copiar lo de ayer"), 800); poner_marcas(A, 22)
    caso(f"UN DÍA NORMAL CON UNA PERSONA QUE FALTÓ, DESDE EL INICIO DE LA APP: {A.toques} toques (6 o menos)", A.toques <= 6 and pintados(A, JUE) == (22, 66), [A.toques, pintados(A, JUE)])
    caso("a las 4:40, con el corte de la tarde corriendo, a los 22 sólo se les pone la entrada, y lo dice: la salida va al final",
         marcas(A, JUE) == Counter({("entrada", "13:00"): 22}) and "A las 22 personas: Se le puso la entrada (07:00). La salida se pone cuando acabe su último corte." in dice(A), [marcas(A, JUE), dice(A)[:240]])
    inicio(A); th = plano(hoy_(A).inner_text())
    caso("mientras el día no acaba, que falte la salida es lo normal: el inicio no lo pide (22 de 23 con registro)", "Hoy hay registro de 22 de 23 personas." in th and "falta su salida" not in th, th)

    # ── Viernes en la mañana: nadie volvió a poner las salidas del jueves ──
    hasta(A, VIE, "08:00"); inicio(A); h = hoy_(A); th = plano(h.inner_text())
    caso("AL DÍA SIGUIENTE el inicio lo recuerda: a 22 personas les falta su salida del jueves, y dice qué pasa si no se pone",
         "El jueves 10: a 22 personas les falta su salida. Su día sí cuenta para el pago; sin la salida, su costo no llega a la parcela." in th, th)
    foto(A, "04-inicio-falta-la-salida")
    d = dev_de(A, "t-00", JUE)
    caso("y es cierto: el jueves de Ana sí cuenta para el pago ($400), pero sin salida no se sabe cuánto tiempo fue y a la parcela no le llega ni un peso de ese día",
         bool(d) and d["monto"] == 400 and d["partes"][0].get("sinHoras") is True and costo_de(A, "p-a0", JUE) == 0 and costo_de(A, "p-a0", MIE) > 0, [d and d["monto"], costo_de(A, "p-a0", JUE), costo_de(A, "p-a0", MIE)])
    A.toques = 0; toca(A, h.get_by_label("Abrir la tabla del jueves 10 para poner las salidas"), 900)
    A.respuesta = None; toca(A, A.get_by_role("button", name="Ponerles su salida a los 22 (por lo pintado)"), 1000); A.toques += 1     # el porqué se acepta el de ayer
    caso(f"se arregla en {A.toques} toques: salida a las 5 para los 22, y el costo del jueves ya llega a la parcela",
         A.toques <= 3 and marcas(A, JUE) == Counter({("entrada", "13:00"): 22, ("salida", "23:00"): 22}) and "A las 22 personas: Salida 17:00, por lo pintado (la entrada ya estaba)." in dice(A) and costo_de(A, "p-a0", JUE) > 0,
         [A.toques, marcas(A, JUE), dice(A)[:200], costo_de(A, "p-a0", JUE)])
    inicio(A)
    caso("y el inicio deja de pedirlo", "falta su salida" not in hoy_(A).inner_text(), plano(hoy_(A).inner_text()))

    # ══════════ 3 · VIERNES: UNO SALE A LA 1 Y SE OLVIDAN LAS ENTRADAS Y SALIDAS ══════════
    hasta(A, VIE, "17:30"); inicio(A); A.toques = 0                              # viernes, 5:30 de la tarde
    toca(A, hoy_(A).get_by_role("button", name="Registrar el trabajo de hoy"), 900)
    toca(A, A.get_by_label("Poner a todos en la tabla"), 400)
    toca(A, A.get_by_role("button", name="Copiar lo de ayer"), 800)
    toca(A, A.locator("button[aria-label^='Pincel ']").first); toca(A, A.get_by_label("Pintar el día de XIMENA INVENTADA"), 300)          # ayer no vino: su día se pinta a mano
    toca(A, A.get_by_role("button", name="Borrar", exact=True)); toca(A, A.locator("button.celda-corte[aria-label^='URIEL INVENTADA, 14–17']"), 300)   # se fue a la 1
    caso("el viernes quedan pintados los 23 (uno sin la tarde) y NADIE tiene entrada ni salida: se olvidó ese toque", pintados(A, VIE) == (23, 68) and not evs(A, "marca", VIE), [pintados(A, VIE), len(evs(A, "marca", VIE))])
    ir(A, "nomina"); t = cuerpo(A); s = sinreg(A); ts = plano(s.inner_text()) if s.count() else ""
    caso("Pagos no dice que el viernes «no vino nadie»: dice que 23 personas están pintadas y no tienen entrada ni salida, y lleva a la tabla de ese día",
         "El viernes 11: 23 personas están pintadas en la tabla y no tienen entrada ni salida" in ts and s.get_by_role("button", name="Abrir la tabla del viernes 11").count() == 1, ts or t[:500])
    caso("en su tarjeta cada quien trae «1 sin entrada ni salida» (no «sin explicar»); la única sin explicar es Ximena, por el jueves", "ANA INVENTADA | 4 días trabajados · 1 sin entrada ni salida" in t and "XIMENA INVENTADA | 3 días trabajados · 1 sin explicar · 1 sin entrada ni salida" in t and t.count("sin explicar") == 1, t[300:900])
    caso("Asistencia cuenta una cosa por resolver, la falta de Ximena: lo pintado HOY sin entrada ni salida todavía no es un atraso (mañana sí)", A.locator(".tab-pill", has_text="Asistencia").inner_text().strip() == "Asistencia (1)", A.locator(".tab-pill", has_text="Asistencia").inner_text())

    # ══════════ 4 · SÁBADO: SE ARREGLA EL VIERNES, SE REGISTRA EL DÍA Y SE PAGA ══════════
    hasta(A, SAB, "17:30"); inicio(A); h = hoy_(A); th = plano(h.inner_text())    # sábado, 5:30 de la tarde (ya acabó el último corte)
    caso("el sábado el inicio recuerda lo del viernes: 23 personas pintadas sin entrada ni salida, con su botón", "El viernes 11: 23 personas pintadas sin entrada ni salida" in th and h.get_by_role("button", name="Abrir la tabla del viernes 11").count() == 1, th)
    A.toques = 0; toca(A, h.get_by_role("button", name="Abrir la tabla del viernes 11"), 900); poner_marcas(A, 23)
    caso(f"se arregla en {A.toques} toques: a 22 les pone 7 a 5 y a quien se fue a la 1, 7 a 1", A.toques <= 3 and marcas(A, VIE) == Counter({("entrada", "13:00"): 23, ("salida", "23:00"): 22, ("salida", "19:00"): 1}), [A.toques, marcas(A, VIE)])
    d = dice(A)
    caso("y el aviso lo dice en dos renglones (22 iguales y el que salió antes), no en 23", "A 22 personas: Entrada 07:00 y salida 17:00, por lo pintado." in d and "URIEL INVENTADA: Entrada 07:00 y salida 13:00, por lo pintado." in d and d.count("INVENTADA") == 1, d[:400])
    # El sábado de pago, si se pide la hoja ANTES de registrar el día, la hoja lo dice (saldría con cinco días para todos)
    ir(A, "nomina"); A.get_by_role("region", name="Total de la semana").get_by_role("button", name="Hoja para firmar").click(); A.wait_for_timeout(600); t = cuerpo(A)
    caso("si el sábado se pide la hoja antes de registrar el día, avisa que hoy todavía no está registrado y que saldría sin el día de hoy para todos", "Hoy (sábado 12) todavía no está registrado: la hoja sale sin el día de hoy para todos." in t and "ANA INVENTADA\t5\t" in A.locator(".printable").inner_text(), t[:400])
    foto(A, "05-hoja-sin-el-dia-de-hoy")
    A.get_by_role("button", name="Volver").click(); A.wait_for_timeout(400)
    inicio(A); A.toques = 0
    toca(A, hoy_(A).get_by_role("button", name="Registrar el trabajo de hoy"), 900)
    toca(A, A.get_by_label("Poner a todos en la tabla"), 400)
    toca(A, A.get_by_role("button", name="Copiar lo de ayer"), 800)
    toca(A, A.locator("button[aria-label^='Pincel ']").first); toca(A, A.locator("button.celda-corte[aria-label^='URIEL INVENTADA, 14–17']"), 300)   # hoy sí trabajó la tarde
    poner_marcas(A, 23)
    caso(f"el sábado, día completo, queda registrado para los 23 ({A.toques} toques desde el inicio)", A.toques <= 7 and pintados(A, SAB) == (23, 69) and marcas(A, SAB) == Counter({("entrada", "13:00"): 23, ("salida", "23:00"): 23}), [A.toques, pintados(A, SAB), marcas(A, SAB)])
    caso("lo de toda la semana subió y la base no rechazó nada", subio(A) and not nube.detalle, nube.detalle[:3])

    inicio(A); A.toques = 0; toca(A, hoy_(A).get_by_role("button", name="Pagos de la semana ›"), 900); t = cuerpo(A)
    esperado = round(TOTAL - SEMANA(XIM) / 6, 2)             # todos su semana completa; a Ximena le falta el jueves
    caso("EL SÁBADO, SIN CAPTURAR NADA MÁS: a cada quien le corresponde su semana completa (Ana $2,400, Beto $2,500…) y a quien faltó un día, cinco sextos",
         "ANA INVENTADA | 6 días trabajados | $2,400" in t and "BETO INVENTADA | 6 días trabajados | $2,500" in t and f"XIMENA INVENTADA | 5 días trabajados · 1 sin explicar | {pesos(round(SEMANA(XIM) * 5 / 6, 2))}" in t and f"TOTAL A PAGAR | {pesos(esperado)}" in t, t[300:900])
    caso("ya no hay ningún día sin registrar", sinreg(A).count() == 0, plano(sinreg(A).inner_text()) if sinreg(A).count() else "")
    caso("la semana completa de cada quien suma exacto lo que gana (ni un centavo de más ni de menos por dividir entre 6)", all(f"| {pesos(SEMANA(k))} | le corresponde" in t for k in range(22)), [pesos(SEMANA(k)) for k in range(6)])
    # Lo de Asistencia: la falta de Ximena y la salida de Uriel
    caso("Asistencia trae dos cosas por resolver, las dos de verdad: Ximena el jueves y la salida de Uriel el viernes", A.locator(".tab-pill", has_text="Asistencia").inner_text().strip() == "Asistencia (2)", A.locator(".tab-pill", has_text="Asistencia").inner_text())
    tab(A, "Asistencia")
    caso("junto a «decir qué pasó» está «sí vino: registrar su día», que lleva a la tabla de ese día: si no faltó, no hay que inventarle una ausencia",
         A.locator(".mo-act", has_text="XIMENA INVENTADA").filter(has_text=dicha(JUE)).get_by_label("XIMENA INVENTADA sí vino el jueves 10: registrar su día en la tabla").count() == 1, plano(A.locator(".mo-act", has_text="XIMENA INVENTADA").first.inner_text()))
    A.toques = 0
    toca(A, A.locator(".mo-act", has_text="XIMENA INVENTADA").filter(has_text=dicha(JUE)).get_by_role("button", name="Decir qué pasó", exact=True), 400)
    escoge(A, A.get_by_label("Qué fue"), value="falta"); toca(A, A.locator(".modal-sheet").get_by_role("button", name="Guardar"), 700)
    au = evs(A, "ausencia", JUE)
    caso(f"decir que Ximena faltó el jueves: {A.toques} toques; queda sin pago, con quién lo dijo", A.toques <= 4 and len(au) == 1 and au[0]["datos"]["trabajadorId"] == "t-22" and au[0]["datos"]["paga"] is False and au[0]["quien"]["nombre"] == "ADMINISTRADOR DE PRUEBA", [A.toques, au[:1]])
    A.toques = 0; toca(A, A.locator(".mo-act", has_text="URIEL INVENTADA").filter(has_text=dicha(VIE)).get_by_role("button", name="Decidir"), 400)
    escoge(A, A.get_by_label("Qué pasó"), value="autorizada"); A.get_by_label("Por qué se decide así").fill("pidio permiso para ir al doctor"); A.toques += 1
    toca(A, A.locator(".modal-sheet").get_by_role("button", name="Guardar decisión"), 900)
    de = evs(A, "decision_jornada", VIE)
    caso("la salida de Uriel a la 1 la decide una persona (salida autorizada, día completo, con su porqué): nada se descontó solo", len(de) == 1 and de[0]["datos"]["pago"] == "completo" and de[0]["datos"]["motivo"] and "Salieron antes: por revisar" not in cuerpo(A), de[:1])
    caso("y Asistencia queda sin pendientes", A.locator(".tab-pill", has_text="Asistencia").inner_text().strip() == "Asistencia", A.locator(".tab-pill", has_text="Asistencia").inner_text())

    # La hoja para firmar
    tab(A, "Planta"); A.toques = 0; toca(A, A.get_by_role("region", name="Total de la semana").get_by_role("button", name="Hoja para firmar"), 700); t = cuerpo(A)
    filas = A.locator(".printable tbody tr")
    caso("LA HOJA PARA FIRMAR sale con los 23, sus días, lo que le corresponde a cada quien y el total; sin avisos de días que falten", filas.count() == 23 and f"TOTAL\t{pesos(esperado)}" in A.locator(".printable tfoot").inner_text() and "no están registrados" not in t and "XIMENA INVENTADA\t5\t" in A.locator(".printable").inner_text(), A.locator(".printable tfoot").inner_text())
    caso("la hoja dice la semana como va en un papel que se firma («del lunes 7 al domingo 13 de diciembre de 2026»), no como la guarda la máquina",
         "Semana del lunes 7 al domingo 13 de diciembre de 2026" in A.locator(".printable").inner_text() and "2026-12-07" not in A.locator(".printable").inner_text(), A.locator(".printable").inner_text()[:120])
    caso("dice que no sustituye el recibo de nómina timbrado, y avisa que a los 23 todavía no se les registra el pago", "no sustituye el recibo de nómina timbrado (CFDI)" in t and "A 23 personas todavía no se le registra el pago" in t)
    caso("en la hoja no sale ninguna palabra que no se dice en el rancho", not PALABRAS.findall(t.lower()), PALABRAS.findall(t.lower())[:5])
    foto(A, "03-hoja-para-firmar", completa=True)
    A.get_by_role("button", name="Volver").click(); A.wait_for_timeout(400)

    # Los pagos de todos de un jalón (Luis, 7 dic: «la mayoría en parte por transferencia, pero todos tienen efectivo»):
    # a tres se les dispersaron $1,000 por transferencia y el resto va en efectivo.
    A.toques = 0
    toca(A, A.get_by_role("region", name="Total de la semana").get_by_role("button", name="Pagar a todos (23)"), 500)
    pt = A.get_by_role("region", name="Pagar a todos")
    caso("«Pagar a todos» propone a los 23, de entrada todo en efectivo (la semana pasada no hubo transferencias)", pt.count() == 1 and pt.get_by_label("Efectivo de ANA INVENTADA").input_value() == "2400" and pt.get_by_label("Transferencia de ANA INVENTADA").input_value() == "", plano(pt.inner_text())[:300] if pt.count() else "no está")
    beto_antes = float(pt.get_by_label("Efectivo de BETO INVENTADA").input_value())
    for n in ["BETO", "CARLA", "DANIEL"]:
        pt.get_by_label(f"Transferencia de {n} INVENTADA").fill("1000"); A.toques += 1
    beto_ef = float(pt.get_by_label("Efectivo de BETO INVENTADA").input_value())
    caso("al escribir la transferencia, el efectivo se ajusta solo a lo que falta", abs(beto_ef - (beto_antes - 1000)) < 0.01, [beto_antes, beto_ef])
    toca(A, pt.get_by_role("button", name="Registrar los pagos de 23"), 1500)
    pg_ = evs(A, "pago_personal"); por = Counter(x["datos"]["medio"] for x in pg_)
    caso(f"REGISTRAR LOS PAGOS DE LOS 23, TRES CON TRANSFERENCIA, CUESTA {A.toques} TOQUES (eran 46 todo en efectivo)", A.toques <= 5 and len(pg_) == 26 and por == Counter({"efectivo": 23, "transferencia": 3}) and abs(sum(x["datos"]["monto"] for x in pg_) - esperado) < 0.01 and not any(x["datos"].get("descuento") for x in pg_), [A.toques, len(pg_), por, round(sum(x["datos"]["monto"] for x in pg_), 2), esperado])
    caso("y la pantalla dice lo dispersado y el efectivo, y que falta la foto de la lista firmada", "$3,000 por transferencia" in cuerpo(A) and "sube su foto" in cuerpo(A) and "Lista firmada: todavía no está la foto" in cuerpo(A), cuerpo(A)[:600])
    # La lista de raya firmada: el comprobante de la semana.
    A.get_by_label("Foto de la lista de raya firmada").set_input_files(files=[{"name": "lista.jpg", "mimeType": "image/jpeg", "buffer": hoja_jpg()}]); A.wait_for_timeout(900)
    lf = evs(A, "lista_firmada")
    caso("la foto de la lista firmada queda como hecho de la semana, y los pagos dicen «con la lista firmada»", len(lf) == 1 and lf[0]["datos"]["desde"] == LUN and str(lf[0]["datos"]["foto"]).startswith("archivo:") and "Lista firmada: guardada" in cuerpo(A) and "con la lista firmada" in cuerpo(A) and "sin comprobante" not in cuerpo(A), [lf[:1], cuerpo(A)[:300]])
    caso("los pagos suben y la base los autoriza a nombre de quien pagó", subio(A) and not nube.detalle and all(x.get("_validacion") == "autorizado" for x in evs(A, "pago_personal")), [nube.detalle[:3], Counter(x.get("_validacion") for x in evs(A, "pago_personal"))])
    A.get_by_role("region", name="Total de la semana").get_by_role("button", name="Hoja para firmar").click(); A.wait_for_timeout(600); th_ = A.locator(".printable").inner_text()
    caso("con los pagos registrados, la hoja trae el efectivo de cada quien y a nadie le falta por entregar", "todavía no se le registra el pago" not in cuerpo(A) and "Falta por entregar" not in th_ and f"ANA INVENTADA\t6\t$2,400\t—\t—\t$2,400" in th_ and re.search(r"BETO INVENTADA\t6\t\$[\d,]+\t—\t\$1,000\t\$[\d,]+", th_), th_[:400])
    A.get_by_role("button", name="Volver").click(); A.wait_for_timeout(400)

    # Cerrar la semana y confirmar los pagos
    A.toques = 0; toca(A, A.get_by_role("button", name="Cerrar el cálculo de la semana"), 1200); toca(A, A.get_by_role("button", name="Confirmar los pagos de la semana"), 1200); t = cuerpo(A)
    ci, co = evs(A, "cierre_semana"), evs(A, "confirmacion_pagos")
    caso("cerrar la semana y confirmar los pagos son dos toques, y quedan con quién y cuánto", A.toques == 2 and len(ci) == 1 and len(co) == 1 and abs(ci[0]["datos"]["total"] - esperado) < 0.01 and abs(co[0]["datos"]["entregado"] - esperado) < 0.01 and "Cálculo cerrado · versión 1" in t and "Pagos confirmados por ADMINISTRADOR DE PRUEBA" in t, [A.toques, len(ci), len(co), t[:400]])
    caso("el cierre y la confirmación subieron autorizados", subio(A) and not nube.detalle and ci and co and evs(A, "cierre_semana")[0].get("_validacion") == "autorizado" and evs(A, "confirmacion_pagos")[0].get("_validacion") == "autorizado", nube.detalle[:3])
    caso("en toda la semana el teléfono nunca dijo que su hora estaba mal", not A.relojmal)

    # ══════════ 5 · OTRO TELÉFONO, EL MISMO SÁBADO ══════════
    B = aparato(ADM, SAB, "19:00"); ir(B, "nomina"); t = cuerpo(B)
    caso("en un teléfono nuevo, la semana está igual: cerrada, pagos confirmados, y a cada quien lo suyo entregado", "Cálculo cerrado · versión 1" in t and "Pagos confirmados por ADMINISTRADOR DE PRUEBA" in t and "ANA INVENTADA | 6 días trabajados | $2,400 | le corresponde | Neto a pagar | $2,400 | Entregado | $2,400 | Pendiente | $0" in t, t[:700])
    ir(B, "eldia"); B.get_by_role("button", name="Por cortes").click(); B.wait_for_timeout(700)
    caso("con la semana cerrada la tabla lo dice: para pintar hay que reabrirla", "Esa semana está cerrada: para pintar hay que reabrirla (con motivo)." in cuerpo(B), cuerpo(B)[300:700])

    # ══════════ 6 · EL LUNES SIGUIENTE: SE COPIA LO DEL SÁBADO ══════════
    avanza(B, 46.5); inicio(B); h = hoy_(B); th = plano(h.inner_text())          # lunes, 5:30 de la tarde
    caso("el lunes empieza otra semana: el inicio sólo dice que hoy todavía no hay nada (lo de la semana pasada ya no se arrastra)", "Hoy todavía no hay nada registrado." in th and "nadie tiene nada registrado" not in th and "sin entrada ni salida" not in th, th)
    B.toques = 0; toca(B, h.get_by_role("button", name="Registrar el trabajo de hoy"), 900)
    toca(B, B.get_by_label("Poner a todos en la tabla"), 400)
    copiar = B.get_by_role("button", name=re.compile("^Copiar lo de"))
    caso("los lunes «ayer» fue domingo y no hay nada: el botón ofrece copiar lo del sábado 12", copiar.inner_text() == "Copiar lo del sábado 12", copiar.all_inner_texts())
    toca(B, copiar, 800); poner_marcas(B, 23)
    caso(f"EL LUNES, IGUAL QUE EL SÁBADO, DESDE EL INICIO: {B.toques} toques (5 o menos; antes había que armar el pincel otra vez: 13)", B.toques <= 5 and pintados(B, LUN2) == (23, 69) and sum(marcas(B, LUN2).values()) == 46 and porque(B) == "todavia no hay checador en el rancho", [B.toques, pintados(B, LUN2), marcas(B, LUN2)])
    ir(B, "nomina"); t = cuerpo(B)
    caso("Pagos abre en la semana nueva (un día trabajado) y la anterior sigue ahí, cerrada, un toque atrás", "ANA INVENTADA | 1 día trabajado | $400" in t and "Semana abierta" in t, t[:500])
    B.locator(".btn-num", has_text="‹").click(); B.wait_for_timeout(600); t = cuerpo(B)
    caso("«Semana pasada»: la del 7 al 13, cerrada y con sus pagos confirmados", "Semana pasada" in t and "del 7 al 13 dic 2026" in t and "Cálculo cerrado · versión 1" in t and "Pagos confirmados" in t, t[:500])
    caso("lo del lunes subió y la base no rechazó nada", subio(B) and not nube.detalle, nube.detalle[:3])

    # ══════════ 7 · FINANZAS: VE LO MISMO, SIN UN BOTÓN QUE NO PUEDE ABRIR ══════════
    F = aparato(FIN, MIE2, "08:00"); ir(F, "nomina"); t = cuerpo(F); s = sinreg(F); ts = plano(s.inner_text()) if s.count() else ""
    caso("a Finanzas (que no tiene El día) le dice que el martes 15 no hay nada registrado de nadie y quién lo registra; no le ofrece un botón que no puede abrir",
         "El martes 15: no hay nada registrado de nadie" in ts and "Lo registra quien lleva el rancho" in ts and s.get_by_role("button").count() == 0 and "Hoy (miércoles 16) todavía no hay nada registrado." in ts, ts or t[:500])
    caso("y no ve a nadie como «sin explicar» por ese día", "sin explicar" not in t, t[:500])

    # ══════════ 8 · SI EL SÁBADO SE TRABAJA SÓLO HASTA LA 1 (falta que el rancho diga su horario del sábado) ══════════
    avanza(B, 115.5); inicio(B)                                                    # sábado 19, poco después de la 1 de la tarde
    toca(B, hoy_(B).get_by_role("button", name="Registrar el trabajo de hoy"), 900)
    toca(B, B.get_by_label("Poner a todos en la tabla"), 400)
    copiar = B.get_by_role("button", name=re.compile("^Copiar lo de"))
    caso("a media semana sin registrar, copia lo del último día que se registró (el lunes 14)", copiar.inner_text() == "Copiar lo del lunes 14", copiar.all_inner_texts())
    toca(B, copiar, 800)
    caso("a la 1:10 sólo se copian los dos cortes de la mañana; el de la tarde no ha empezado, y lo dice", pintados(B, SAB2) == (23, 46) and "14–17 todavía no empieza" in dice(B), [pintados(B, SAB2), dice(B)[:200]])
    # Con 23 renglones, lo que contesta un botón de abajo quedaba arriba, fuera de la vista: parecía que no servía (25 dic).
    av = B.locator(".aviso-app", has_text="14–17 todavía no empieza"); caja = av.first.bounding_box() if av.count() else None
    caso("y se ve donde está la persona, no dos mil pixeles más arriba", caja is not None and 0 <= caja["y"] < 300 and "Quedó copiado lo que ya empezó" in av.first.inner_text(), [caja, av.all_inner_texts()])
    poner_marcas(B, 23, termino=True)
    preg = [d for d in B.dialogos if d[0] == "confirm"]
    caso("pregunta si ya terminaron por hoy; al decir que sí, les pone la salida a la 1", preg and "ya terminaron por hoy" in preg[-1][1] and marcas(B, SAB2) == Counter({("entrada", "13:00"): 23, ("salida", "19:00"): 23}), [preg[-1:], marcas(B, SAB2)])
    ir(B, "nomina"); t = cuerpo(B)
    caso("a nadie se le descuenta nada por salir a la 1: el sábado se le paga a cada quien su día completo", "ANA INVENTADA | 2 días trabajados | $800" in t and f"FELIPE INVENTADA | 2 días trabajados | {pesos(round(SEMANA(5) / 6, 2) + round(SEMANA(5) - 5 * round(SEMANA(5) / 6, 2), 2))}" in t, t[300:900])
    tab(B, "Asistencia"); t = cuerpo(B)
    caso("el sábado es día corto (Luis, 7 dic: se sale como a las 3, a veces antes): salir a la 1 ya no deja 23 salidas «por revisar»",
         B.get_by_role("button", name="Decidir").count() == 0, [B.get_by_role("button", name="Decidir").count(), t[:400]])

    # ══════════ 9 · EL LUNES DE LA TERCERA SEMANA: LO QUE SE QUEDÓ SIN REGISTRAR DE LA SEGUNDA ══════════
    hasta(B, "2026-12-21", "08:00"); inicio(B); h = hoy_(B); th = plano(h.inner_text())
    caso("al empezar otra semana el inicio todavía recuerda los días de la semana pasada que nadie registró (martes 15 a viernes 18): antes ya no salían en ningún lado",
         "La semana pasada nadie tiene nada registrado estos días" in th and all(h.get_by_label(f"Registrar el {d} de la semana pasada").count() == 1 for d in ("martes 15", "miércoles 16", "jueves 17", "viernes 18")) and h.get_by_label("Registrar el sábado 19 de la semana pasada").count() == 0, th)
    B.toques = 0; toca(B, h.get_by_label("Registrar el viernes 18 de la semana pasada"), 900)
    abierta = B.get_by_label("Día de la tabla").input_value()
    toca(B, B.get_by_label("Poner a todos en la tabla"), 400)
    caso("un toque abre la tabla de ese día, y ahí se copia del día registrado más cercano (el lunes 14)", abierta == "2026-12-18" and B.get_by_role("button", name=re.compile("^Copiar lo de")).inner_text() == "Copiar lo del lunes 14", [abierta, B.get_by_role("button", name=re.compile("^Copiar lo de")).all_inner_texts()])

    caso("ningún teléfono dijo que su hora estaba mal", not (A.relojmal or B.relojmal))
    # Lo que se quedó sin pagar de esa semana (el lunes 14 y el sábado 19): con la semana nueva, nadie lo decía (25 dic).
    inicio(B); sp = hoy_(B).get_by_role("group", name="Semanas sin pagar"); tsp = plano(sp.inner_text()) if sp.count() else ""
    caso("y también dice lo que se quedó sin pagar de la segunda, de lo registrado; de la primera, que ya se pagó, nada", re.search(r"De la semana del 14 al 20 dic 2026 falta pagar \$[\d,.]+ a 23 personas, de lo registrado\.", tsp) and "del 7 al 13" not in tsp and sp.get_by_role("button").count() == 1, tsp)
    toca(B, sp.get_by_role("button", name="Abrir los pagos de la semana del 14 al 20 dic 2026"), 900); t = cuerpo(B)
    caso("y el botón abre los pagos en ESA semana, no en la que corre", "Semana pasada" in t and "del 14 al 20 dic 2026" in t and "Pagar a todos (23)" in t, t[:500])
    caso("nada quedó rechazado ni con identificador ocupado en la base", not nube.detalle and not nube.ocupados, [nube.detalle[:3], nube.ocupados[:3]])
    caso("ninguna pantalla tronó", not errs, errs[:2])
    b.close()
print(f"\n{sum(res)}/{len(res)} pasan"); sys.exit(0 if all(res) else 1)

"""AUDITORÍA FUNCIONAL · EL PRIMER DÍA, SIN PREPARAR NADA (Luis, 4 dic: «yo no tengo los datos; los que deberían usarla
son mis hermanos»). La base se siembra COMO ESTÁ PRODUCCIÓN ese día —23 personas con su sueldo por semana y sin PIN ni
fecha de ingreso, 22 parcelas en 11 ranchos sin hectáreas ni cultivo, diez cultivos, ningún encargado, nada capturado y
la fecha de inicio sin declarar— y se usa la app como persona: el administrador del rancho en su teléfono (y en la
computadora) y el agrónomo en el suyo. Se cuenta cuántos toques cuesta registrar el primer día y el segundo, y se
comprueba que ningún toque se queda callado, que nadie es mandado a una pantalla que no puede abrir y que todo sube.
Cuentas, nube de imitación, datos inventados (ni un nombre real de persona ni de parcela).
Uso:  VITE_SUPABASE_URL=http://localhost:5199 VITE_SUPABASE_ANON_KEY=prueba npx vite --port 5174 &
      python3 pruebas/auditoria_primer_dia_navegador.py          (FOTOS=/ruta para guardar capturas)"""
import sys as _sys, pathlib as _pl; _sys.path.insert(0, str(_pl.Path(__file__).parent / "apoyo")); import dialogos as _preguntas
import datetime, os, pathlib, re, sys
from collections import Counter
sys.path.insert(0, str(pathlib.Path(__file__).parent / "apoyo")); import nube_entera as N
from playwright.sync_api import sync_playwright
URL = os.environ.get("URL", "http://localhost:5174/"); FOTOS = os.environ.get("FOTOS")
LUNES, MARTES, MIERCOLES = "2026-12-07", "2026-12-08", "2026-12-09"
res = []
def caso(n, ok, det=""): res.append(bool(ok)); print(("PASA  " if ok else "FALLA ") + n + (" — " + str(det)[:800] if det and not ok else ""), flush=True)
plano = lambda t: t.replace("\n", " | ")
ADM = N.cuenta(1, "admin@prueba.invalid", "ADMINISTRADOR DE PRUEBA", "superadmin"); AGR = N.cuenta(2, "agronomo@prueba.invalid", "AGRONOMO DE PRUEBA", "agronomo")
E = {"_espacio": "localhost"}; V = "2026-11-28T00:00:00Z"
# Once ranchos (uno es la nave, sin parcelas) y 22 parcelas; 23 personas; diez cultivos. Todo inventado.
RANCHOS = [("r-nave", "NAVE INVENTADA", []), ("r-a", "ALAMOS", ["ALAMOS 1", "ALAMOS 2", "ALAMOS 3", "ALAMOS 4"]), ("r-b", "BORDO", ["BORDO 1", "BORDO 2", "BORDO 3"]),
           ("r-c", "CERRITO", ["CERRITO 1", "CERRITO 2", "CERRITO 3", "CERRITO 4"]), ("r-d", "DURAZNOS", ["DURAZNOS 1", "DURAZNOS 2", "DURAZNOS 3"]), ("r-e", "ESTANQUE", ["ESTANQUE 1", "ESTANQUE 2"]),
           ("r-f", "FRESNOS", ["FRESNOS 1", "FRESNOS 2"]), ("r-g", "GRANJA", ["GRANJA"]), ("r-h", "HUERTA", ["HUERTA"]), ("r-i", "ISLA", ["ISLA"]), ("r-j", "JAGUEY", ["JAGUEY"])]
GENTE = ["ANA", "BETO", "CARLA", "DANIEL", "ELSA", "FELIPE", "GLORIA", "HUGO", "IRMA", "JAIME", "KARLA", "LEO", "MARTA", "NOE", "OLGA", "PACO", "QUETA", "RAUL", "SARA", "TOÑO", "URIEL", "VERO", "XIMENA"]
CULTIVOS = [("Ajo", 210), ("Avena", 120), ("Chile de árbol", 180), ("Chile mirasol", 180), ("Frijol", 110), ("Maíz amarillo", 150), ("Maíz blanco", 150), ("Tomata", 110), ("Tomate rojo", 150), ("Tomatillo", 110)]
nube = N.Nube([ADM, AGR], inicio=None)
nube.t["ranchos"] = {i: {"id": i, "nombre": n, "datos": {**({"lat": 22.9, "lng": -102.7, "principal": True} if i == "r-nave" else {}), **E}, "actualizado": V} for i, n, _ in RANCHOS}
nube.t["parcelas"] = {}
for i, _, ps in RANCHOS:
    for k, n in enumerate(ps): nube.t["parcelas"][f"p-{i[2:]}{k}"] = {"id": f"p-{i[2:]}{k}", "nombre": n, "rancho_id": i, "datos": {"clave": n.replace(" ", ""), **E}, "actualizado": V}
cid = lambda n: "cul_" + n.lower().replace(" ", "_").replace("á", "a").replace("í", "i")
nube.t["cultivos"] = {cid(n): {"id": cid(n), "nombre": n, "datos": {"emoji": "🌱", "clave": n[:3].upper(), "duracionDias": d, "camasPorHa": 0, "fenologia": [], "unidadCosecha": "kg", "variedades": [], **E}, "actualizado": V} for n, d in CULTIVOS}
SEMANA = lambda k: 2400 + 100 * (k % 6)
nube.t["trabajadores"] = {f"t-{k:02d}": {"id": f"t-{k:02d}", "nombre": f"{n} INVENTADA", "datos": {"categoria": "jornalero", "sueldo_semana": SEMANA(k), "sueldo_dia": round(SEMANA(k) / 6, 2),
                          "historialSueldo": [{"desde": "2026-11-16", "sueldo_dia": round(SEMANA(k) / 6, 2), "sueldo_semana": SEMANA(k), "anterior": round(SEMANA(k) / 6, 2)}], **E}, "actualizado": V} for k, n in enumerate(GENTE)}
DIA = lambda k: round(SEMANA(k) / 6, 2)                       # lo que le toca el lunes a cada quien (su semana entre 6)
reloj = {"ms": 0}
nube.reloj = lambda: datetime.datetime.fromtimestamp(reloj["ms"] / 1000, datetime.timezone.utc) if reloj["ms"] else datetime.datetime.now(datetime.timezone.utc)
def hora(pg): reloj["ms"] = max(reloj["ms"], pg.evaluate("() => Date.now()")) + 40
ir = lambda pg, p: (hora(pg), pg.evaluate("p => window.__agroIr(p)", "home"), pg.wait_for_timeout(250), pg.evaluate("p => window.__agroIr(p)", p), pg.wait_for_timeout(700), hora(pg))
cuerpo = lambda pg: plano(pg.locator("body").inner_text())
datos = lambda pg: pg.evaluate("() => window.__agroDatos")
evs = lambda pg, tipo, fecha=None: [e for e in datos(pg)["eventos"] if e["tipo"] == tipo and (fecha is None or e.get("fecha") == fecha)]
dice = lambda pg: " ".join(x for x in pg.locator("[role=alert]").all_inner_texts() if x.strip())
COLA = "() => JSON.parse(localStorage.getItem('agro_cola_v8:localhost') || '[]').length"
def subio(pg, seg=45):
    for _ in range(seg * 2):
        pg.wait_for_timeout(500); hora(pg)
        if pg.evaluate(COLA) == 0: return True
    return False
def foto(pg, nombre, completa=False):
    if FOTOS: pathlib.Path(FOTOS).mkdir(parents=True, exist_ok=True); pg.screenshot(path=f"{FOTOS}/{nombre}.png", full_page=completa)
PALABRAS = re.compile(r"\bjornal\w*|\bfaenas?\b|\blabor(?:es)?\b")
costo_de = lambda pg, pid, fecha: round(sum(a.get("costoTotal") or 0 for a in datos(pg).get("actividadesContables", []) if a.get("parcelaId") == pid and a.get("fecha") == fecha), 2)

with sync_playwright() as p:
    b = p.chromium.launch(); errs = []
    def aparato(cuenta, dia, hh, ancho=390, alto=820):
        ctx = b.new_context(viewport={"width": ancho, "height": alto}, timezone_id="America/Mexico_City", service_workers="block", device_scale_factor=2 if FOTOS else 1)
        ctx.route("**/*", lambda r: r.continue_() if "localhost" in r.request.url else r.abort()); ctx.route(N.NUBE + "/**", nube)
        pg = ctx.new_page(); pg.on("pageerror", lambda e: errs.append(str(e) + " @ " + (e.stack or "")[:400]))
        pg.dialogos = []; pg.respuesta = None; pg.acepta = True; pg.toques = 0
        def dialogo(d):
            pg.dialogos.append((d.type, d.message, d.default_value))
            if d.type == "prompt": d.accept(pg.respuesta if pg.respuesta is not None else d.default_value)
            elif d.type == "confirm" and not pg.acepta: d.dismiss()
            else: d.accept()
        pg.on("dialog", dialogo); _preguntas.conectar(pg, dialogo)
        pg.expose_function("avisoDeLaApp", lambda m: pg.dialogos.append(("alert", m, ""))); pg.add_init_script("addEventListener('agro:aviso', e => window.avisoDeLaApp && window.avisoDeLaApp(e.detail))")
        pg.clock.install(time=f"{dia}T{hh}:00-06:00"); pg.goto(URL); pg.wait_for_selector("#root > *", state="attached"); pg.wait_for_timeout(1500); hora(pg)
        pg.get_by_placeholder("Tu correo o tu PIN").fill(cuenta["correo"]); pg.get_by_placeholder("Contraseña", exact=True).fill("contrasena-larga-1"); pg.get_by_role("button", name="Entrar").click()
        for _ in range(30):
            pg.wait_for_timeout(300)
            if pg.locator(".login-bg").count() == 0: break
        pg.wait_for_timeout(2500); hora(pg); return pg
    def avanza(pg, horas): pg.clock.fast_forward(int(horas * 3600 * 1000)); pg.wait_for_timeout(400); hora(pg)
    # Un toque de persona (se cuenta). Escoger en una lista son dos: abrirla y tocar la opción.
    def toca(pg, loc, espera=180): loc.first.click(); pg.toques += 1; pg.wait_for_timeout(espera)
    def escoge(pg, loc, **que): loc.select_option(**que); pg.toques += 2; pg.wait_for_timeout(120)
    def pincel(pg, parcela, actividad):
        escoge(pg, pg.get_by_label("Parcela del pincel nuevo"), label=parcela); escoge(pg, pg.get_by_label("Actividad del pincel nuevo"), label=actividad)
        toca(pg, pg.get_by_role("button", name="+ Pincel nuevo"), 250)
    celdas = lambda pg, fecha: {(e["datos"]["trabajadorIds"][0] if len(e["datos"]["trabajadorIds"]) == 1 else None) for e in evs(pg, "asignacion", fecha)}
    def pintados(pg, fecha):
        """Cuántas personas tienen algo pintado ese día, y cuántas celdas en total (lo último de cada una)."""
        vistas = {}
        for e in sorted(evs(pg, "asignacion", fecha) + [x for x in evs(pg, "fin_asignacion", fecha) if x["datos"].get("borra")], key=lambda e: (e.get("capturado") or "", e["id"])):
            for t in e["datos"]["trabajadorIds"]: vistas[(t, e["datos"].get("corte"))] = e["tipo"] == "asignacion" and (e["datos"].get("parcelaId"), e["datos"].get("actividad"))
        vivas = {k: v for k, v in vistas.items() if v}
        return len({k[0] for k in vivas}), len(vivas), vivas

    # ══════════ 1 · LUNES, 5:30 DE LA TARDE: EL ADMINISTRADOR DEL RANCHO ABRE LA APP POR PRIMERA VEZ ══════════
    A = aparato(ADM, LUNES, "17:30")
    caso("le pregunta a qué se dedica más (para acomodarle el inicio) y escoge «El rancho»", A.locator(".enf", has_text="El rancho").count() == 1)
    A.locator(".enf", has_text="El rancho").click(); A.wait_for_timeout(500); A.evaluate("() => window.scrollTo(0, 0)")
    g = A.get_by_role("region", name="Para empezar"); tg = plano(g.inner_text()) if g.count() else ""
    caso("el inicio ya no es puros ceros: dice POR DÓNDE EMPEZAR, y lo primero es lo de hoy, sin pedir nada antes", "Registra el trabajo de hoy" in tg and "No hace falta que chequen" in tg and tg.find("Registra el trabajo de hoy") < tg.find("Ponle PIN"), tg)
    caso("y dice con su número lo que conviene ir llenando: PIN a las 23 personas y las 22 parcelas", "Ponle PIN a 23 personas" in tg and "Completa 22 parcelas" in tg, tg)
    nota = A.get_by_label("Recordatorio del salario mínimo")
    caso("el recordatorio del salario mínimo del año que viene es un renglón, no lo primero que hay que leer", nota.count() == 1 and nota.bounding_box()["height"] < 90 and "rige el 1 de enero" in nota.inner_text() and nota.get_by_role("button", name="Ahora no").count() == 1, nota.inner_text() if nota.count() else "no sale")
    nota.get_by_role("button", name="Ahora no").click(); A.wait_for_timeout(300)
    caso("«Ahora no» lo esconde (una semana, en este aparato)", A.get_by_label("Recordatorio del salario mínimo").count() == 0)
    foto(A, "01-inicio")
    toca(A, g.get_by_role("button", name="Registra el trabajo de hoy"), 800)
    caso("«Registra el trabajo de hoy» abre directo la tabla por cortes (no el clima)", A.get_by_text("Tabla por cortes", exact=True).count() == 1 and A.get_by_label("Poner a todos en la tabla").count() == 1, cuerpo(A)[:400])
    caso("con nadie en la tabla ofrece poner a toda la gente de un toque (23), y sigue pudiéndose agregar de uno en uno", "Poner a toda la gente (23)" in A.get_by_label("Poner a todos en la tabla").inner_text() and A.get_by_label("Agregar a alguien a este día").count() == 1)
    # Antes de poner a nadie, tocar un corte no se queda callado
    pincel(A, "ALAMOS 1", "Riego"); A.toques -= 5       # este pincel se vuelve a contar abajo, cuando de verdad se usa
    A.get_by_label("Agregar a alguien a este día").select_option(label="ANA INVENTADA"); A.wait_for_timeout(250)
    A.get_by_label("Quitar a ANA INVENTADA de la tabla de este día").click(); A.wait_for_timeout(250)
    caso("a quien se agregó a mano y todavía no está pintado se le puede quitar", A.locator(".tabla-cortes tbody tr").count() == 0)
    toca(A, A.get_by_label("Poner a todos en la tabla"), 400)
    caso("un toque pone a las 23 personas en la tabla", A.locator(".tabla-cortes tbody tr").count() == 23)
    for n in GENTE[20:]: toca(A, A.get_by_label(f"Quitar a {n} INVENTADA de la tabla de este día"))
    caso("se quita a los tres que no vinieron: quedan 20", A.locator(".tabla-cortes tbody tr").count() == 20)
    A.toques += 5                                       # el pincel de Riego en ALAMOS 1
    for c in ("7–10", "10–13", "14–17"): toca(A, A.get_by_label(f"Pintar a todos en {c}"), 300)
    n1, c1, v1 = pintados(A, LUNES)
    caso("tocar cada corte pinta a los 20 de la tabla aunque nadie haya checado (antes no pintaba a nadie y no decía nada)", (n1, c1) == (20, 60) and not dice(A), [n1, c1, dice(A)])
    pincel(A, "BORDO 2", "Deshierbe")
    for n in GENTE[12:20]: toca(A, A.get_by_label(f"Pintar el día de {n} INVENTADA"), 150)
    n2, c2, v2 = pintados(A, LUNES)
    caso("ocho van a otra parcela: se repinta su día tocando su nombre (12 en una parcela, 8 en la otra)", (n2, c2) == (20, 60) and Counter(v[0] for v in v2.values()) == Counter({"p-a0": 36, "p-b1": 24}), Counter(v[0] for v in v2.values()))
    caso("pintar no es pagar: sin entrada ni salida su tiempo «no se sabe» y la tabla lo dice", "está pintado y no checó" in cuerpo(A) and costo_de(A, "p-a0", LUNES) == 0)
    A.respuesta = ""
    A.get_by_role("button", name="Ponerles entrada y salida a los 20 que no checaron").click(); A.wait_for_timeout(500)
    caso("poner las marcas sin decir por qué no hace nada, y lo dice", not evs(A, "marca") and "hay que decir por qué" in dice(A), dice(A))
    A.respuesta = "todavia no hay checador en el rancho"
    toca(A, A.get_by_role("button", name="Ponerles entrada y salida a los 20 que no checaron"), 900); A.toques += 1     # el porqué se escribe una vez y se acepta
    m = evs(A, "marca", LUNES)
    caso("un toque (y el porqué, una vez) pone entrada y salida a los 20: de 7 a 5, a mano, con quién y por qué", len(m) == 40 and all(x["datos"]["via"] == "correccion" and x["datos"]["motivo"] == A.respuesta and x["quien"]["nombre"] == "ADMINISTRADOR DE PRUEBA" for x in m)
         and Counter(x["cuando"][11:16] for x in m) == Counter({"13:00": 20, "23:00": 20}), Counter(x["cuando"][11:16] for x in m))
    caso("y el aviso lo resume en un renglón, no en veinte", "A las 20 personas: Entrada 07:00 y salida 17:00" in dice(A), dice(A)[:200])
    caso(f"EL PRIMER DÍA COSTÓ {A.toques} TOQUES (eran 78 por el camino de antes): 30 o menos", A.toques <= 30, A.toques)
    foto(A, "02-tabla-pintada", completa=True)
    # Lo que salió de ahí, sin teclear nada más
    esperado = round(sum(DIA(k) for k in range(20)), 2)
    A.wait_for_timeout(600)
    ca, cb = costo_de(A, "p-a0", LUNES), costo_de(A, "p-b1", LUNES)
    caso("el costo del día llegó a las dos parcelas (9 de cada 10 horas; la de la comida queda por aclarar)", ca > 0 and cb > 0 and abs((ca + cb) - round(esperado * 0.9, 2)) < 0.6, [ca, cb, esperado])
    ir(A, "nomina"); t = cuerpo(A)
    caso("en Pagos a cada quien le corresponde su día (la semana entre 6) y a los tres que no vinieron, nada", "$" + f"{esperado:,.2f}" in t and re.search(r"ANA INVENTADA \| 1 día trabajado \| \$400 \|", t) and re.search(r"XIMENA INVENTADA \| 0 días trabajados[^|]*\| \$0 \|", t), t[:700])
    ir(A, "home"); A.wait_for_timeout(400)
    caso("con el primer día registrado, «Para empezar» ya no sale", A.get_by_role("region", name="Para empezar").count() == 0)
    caso("todo lo del lunes subió y la base no rechazó nada", subio(A) and not nube.detalle, nube.detalle[:3])

    # ══════════ 2 · MARTES: OTRO TELÉFONO, EL MISMO DÍA QUE AYER ══════════
    B = aparato(ADM, MARTES, "17:30")
    ir(B, "eldia"); B.get_by_role("button", name="Por cortes").click(); B.wait_for_timeout(700)
    toca(B, B.get_by_label("Poner a todos en la tabla"), 400)
    toca(B, B.get_by_role("button", name="Copiar lo de ayer"), 700)
    n3, c3, v3 = pintados(B, MARTES)
    caso("en otro teléfono, al día siguiente: «poner a toda la gente» y «copiar lo de ayer» dejan a los 20 igual que el lunes (y a los tres que no vinieron, sin pintar)",
         (n3, c3) == (20, 60) and Counter(v[0] for v in v3.values()) == Counter({"p-a0": 36, "p-b1": 24}) and not any(k[0] in ("t-20", "t-21", "t-22") for k in v3), [n3, c3, dice(B)])
    B.respuesta = None                                   # acepta el porqué que la app le propone
    toca(B, B.get_by_role("button", name="Ponerles entrada y salida a los 20 que no checaron"), 900); B.toques += 1
    pr = [d for d in B.dialogos if d[0] == "prompt"]
    caso("el porqué de ayer ya viene escrito: se acepta, no se teclea todos los días", pr and pr[-1][2] == "todavia no hay checador en el rancho" and len(evs(B, "marca", MARTES)) == 40, pr[-1:] )
    caso(f"EL SEGUNDO DÍA, IGUAL QUE AYER, COSTÓ {B.toques} TOQUES: 5 o menos", B.toques <= 5, B.toques)
    caso("lo del martes subió", subio(B) and not nube.detalle, nube.detalle[:3])

    # ══════════ 3 · MIÉRCOLES A MEDIA MAÑANA: LAS MARCAS NO LE PONEN SALIDA A NADIE ANTES DE TIEMPO ══════════
    C = aparato(ADM, MIERCOLES, "10:30")
    ir(C, "eldia"); C.get_by_role("button", name="Por cortes").click(); C.wait_for_timeout(700)
    C.get_by_label("Poner a todos en la tabla").click(); C.wait_for_timeout(400)
    pincel(C, "CERRITO 3", "Fertilización")
    C.get_by_label("Pintar a todos en 7–10").click(); C.wait_for_timeout(300)
    C.get_by_label("Pintar a todos en 14–17").click(); C.wait_for_timeout(300)
    caso("un corte que todavía no empieza no se pinta, y dice por qué", "14–17 todavía no empieza" in dice(C) and pintados(C, MIERCOLES)[:2] == (23, 23), dice(C))
    C.respuesta = None; C.acepta = False                 # «¿ya terminaron por hoy?» → no
    C.get_by_role("button", name="Ponerles entrada y salida a los 23 que no checaron").click(); C.wait_for_timeout(900)
    m = evs(C, "marca", MIERCOLES); pregunta = [d for d in C.dialogos if d[0] == "confirm"]
    caso("a las 10:30, con sólo el corte de 7 a 10 pintado, PREGUNTA si ya terminaron por hoy; al decir que no, pone sólo la entrada", len(pregunta) == 1 and "ya terminaron por hoy" in pregunta[0][1] and len(m) == 23 and all(x["datos"]["sentido"] == "entrada" for x in m), [pregunta, Counter(x["datos"]["sentido"] for x in m)])
    caso("y dice que la salida va al final, con lo que quede pintado", "Todavía no acaba el día: la salida se pone al final" in dice(C), dice(C)[:240])
    avanza(C, 7)                                          # 5:30 de la tarde
    for c in ("10–13", "14–17"): C.get_by_label(f"Pintar a todos en {c}").click(); C.wait_for_timeout(300)
    caso("en la tarde se pinta lo demás, también en grupo (nadie «se fue» a las 10)", pintados(C, MIERCOLES)[:2] == (23, 69) and not dice(C), [pintados(C, MIERCOLES)[:2], dice(C)])
    C.get_by_role("button", name="Ponerles su salida a los 23 (por lo pintado)").click(); C.wait_for_timeout(900)
    m = evs(C, "marca", MIERCOLES); sal = [x for x in m if x["datos"]["sentido"] == "salida"]
    caso("un solo toque les pone la salida a los 23, a las 5 (antes era uno por uno)", len(sal) == 23 and all(x["cuando"].startswith(f"{MIERCOLES}T23:00") for x in sal) and len([d for d in C.dialogos if d[0] == "confirm"]) == 1, Counter(x["cuando"][11:16] for x in sal))
    esperado3 = round(sum(DIA(k) for k in range(23)), 2); C.wait_for_timeout(600)
    caso("y el día entero cuenta en la parcela (9 de cada 10 horas)", abs(costo_de(C, "p-c2", MIERCOLES) - round(esperado3 * 0.9, 2)) < 0.6, [costo_de(C, "p-c2", MIERCOLES), esperado3])

    # ══════════ 4 · EL CHECADOR, PIN PARA TODOS Y LO QUE FALTA DE LAS PARCELAS ══════════
    ir(C, "checador"); av = C.get_by_label("Quiénes no pueden checar todavía"); ta = av.inner_text() if av.count() else ""
    caso("el checador ya no dice «checan con PIN» a quien no tiene PIN: dice que 23 todavía no pueden checar y dónde se registra su día mientras", "23 personas no tienen PIN ni credencial: todavía no pueden checar" in ta and "Por cortes" in ta and "checan con PIN" not in cuerpo(C), ta or cuerpo(C)[-300:])
    av.get_by_role("button", name="Ponerles PIN").click(); C.wait_for_timeout(800)
    caso("«Ponerles PIN» lleva directo a Arranque → «Qué falta»", C.get_by_role("button", name="Proponer PIN a los 23 que no tienen").count() == 1, cuerpo(C)[:300])
    C.get_by_role("button", name="Proponer PIN a los 23 que no tienen").click(); C.wait_for_timeout(300)
    C.get_by_role("button", name="Guardar lo de las personas").click(); C.wait_for_timeout(700)
    pines = {t["nombre"]: t.get("pin") for t in datos(C)["trabajadores"]}
    caso("dos toques: la app propone 23 PIN distintos y se guardan", len({v for v in pines.values() if v}) == 23 and all(re.fullmatch(r"\d{4}", v or "") for v in pines.values()), list(pines.values())[:5])
    C.get_by_label("El mismo cultivo para todas las que faltan").select_option("Ajo"); C.wait_for_timeout(300)
    llenas = [C.get_by_label(f"Cultivo de {n}").input_value() for _, _, ps in RANCHOS for n in ps]
    caso("en «Qué falta», escoger el cultivo una vez lo pone en las 22 parcelas que no lo tienen (sólo las llena: todavía no guarda)", llenas == ["Ajo"] * 22 and not any(x.get("cultivo") for x in datos(C)["parcelas"]), Counter(llenas))
    C.get_by_label("Cultivo de HUERTA").select_option("Frijol"); C.get_by_label("Hectáreas de ALAMOS 1").fill("4.5")
    C.get_by_role("button", name="Guardar lo de las parcelas").click(); C.wait_for_timeout(600)
    pc = {x["nombre"]: (x.get("cultivo"), x.get("hectareas")) for x in datos(C)["parcelas"]}
    caso("se cambia la que es de otro cultivo y se guarda: 21 de ajo, una de frijol, y las hectáreas de la que se escribió", Counter(v[0] for v in pc.values()) == Counter({"Ajo": 21, "Frijol": 1}) and pc["HUERTA"][0] == "Frijol" and pc["ALAMOS 1"] == ("Ajo", 4.5), Counter(v[0] for v in pc.values()))
    foto(C, "03-que-falta", completa=True)
    # Jueves en la mañana: ya con PIN, Ana checa en el aparato del administrador
    ir(C, "checador")
    caso("con PIN ya puede checar: el aviso de «no pueden checar» se quita", C.get_by_label("Quiénes no pueden checar todavía").count() == 0 and "checan con PIN" in cuerpo(C))
    avanza(C, 13.6)                                       # jueves, 7:06
    JUEVES = "2026-12-10"
    for d in pines["ANA INVENTADA"]: C.locator(".chk-teclas button", has_text=d).first.click()
    C.locator(".chk-teclas button.ok").click(); C.wait_for_timeout(500)
    caso("Ana checa su entrada con el PIN que se le puso", "ENTRADA" in cuerpo(C) and len([x for x in evs(C, "marca", JUEVES) if x["datos"]["trabajadorId"] == "t-00" and x["datos"]["via"] == "pin"]) == 1, cuerpo(C)[:300])
    C.clock.run_for(13000); hora(C)
    ir(C, "eldia"); C.get_by_role("button", name="Por cortes").click(); C.wait_for_timeout(700)
    caso("mientras unos checan y otros no, la tabla enseña a quien checó y sigue ofreciendo poner a los demás (22)", C.locator(".tabla-cortes tbody tr").count() == 1 and "Poner a los 22 que faltan" in C.get_by_label("Poner a todos en la tabla").inner_text(), cuerpo(C)[600:1000])

    # ══════════ 5 · EL CALENDARIO: LO MISMO EN VARIAS PARCELAS ══════════
    ir(C, "calendario"); C.locator("tr", has_text="ALAMOS 1").locator("td").nth(10).click(); C.wait_for_timeout(500)   # octubre de 2026
    hoja = C.locator(".modal-sheet")
    hoja.locator("select").first.select_option("cul_ajo"); C.wait_for_timeout(200)
    hoja.get_by_role("button", name="Todas las que no tienen siembra (21)").click(); C.wait_for_timeout(200)
    hoja.get_by_label("También en HUERTA").click(); C.wait_for_timeout(200)       # la de frijol no
    caso("al asignar un cultivo se pueden marcar las demás parcelas que llevan lo mismo, y el botón dice a cuántas", hoja.get_by_role("button", name="Asignar cultivo a 21 parcelas").count() == 1, plano(hoja.inner_text())[-400:])
    hoja.get_by_role("button", name="Asignar cultivo a 21 parcelas").click(); C.wait_for_timeout(900)
    si = datos(C)["siembras"]
    caso("una sola vez: 21 siembras de ajo sembradas en octubre, cada parcela con la suya (y la de frijol, sin tocar)", len(si) == 21 and len({s["parcelaId"] for s in si}) == 21 and len({s["id"] for s in si}) == 21 and all(s["cultivoNombre"] == "Ajo" and s["fechaSiembra"] == "2026-10-01" for s in si) and "p-h0" not in {s["parcelaId"] for s in si}, Counter(s["cultivoNombre"] for s in si))
    caso("todo lo de PIN, parcelas y siembras subió y la base no rechazó nada", subio(C) and not nube.detalle, nube.detalle[:3])

    # ══════════ 6 · EL AGRÓNOMO, EN SU TELÉFONO ══════════
    F = aparato(AGR, JUEVES, "08:00")
    ir(F, "panel-parcelas"); t = cuerpo(F)
    caso("el agrónomo ve las 21 parcelas con su siembra de ajo que registró el administrador", t.count("Ajo 2027") >= 21, t[:500])
    # Desde la hoja 60 (5 dic) el Calendario también es del agrónomo: en la parcela sin siembra lo llevan ahí, que ya puede abrirlo.
    caso("y en la que no tiene siembra lo llevan al Calendario, que el agrónomo ya puede abrir (a nadie se le manda a una pantalla que no tiene)", F.get_by_role("button", name="Decirlo en el Calendario").count() == 1 and "lo registra un administrador en el Calendario" not in t, t[-500:])
    F.get_by_role("button", name="Decirlo en el Calendario").click(); F.wait_for_timeout(600)
    caso("y al tocarlo se abre el Calendario de cultivos", "Calendario de cultivos" in cuerpo(F), cuerpo(F)[:200])
    ir(F, "indicaciones"); F.get_by_role("button", name="+ Nueva").click(); F.wait_for_timeout(500); t = cuerpo(F)
    caso("al mandar una indicación, la lista de personas no enseña la categoría guardada por dentro ni ninguna palabra que no se dice en el rancho", "ANA INVENTADA" in t and not PALABRAS.findall(t.lower()), PALABRAS.findall(t.lower())[:5])
    ir(F, "aplicaciones"); F.get_by_role("button", name="+ Nueva").click(); F.wait_for_timeout(500)
    forma = F.locator(".card", has_text="Registrar aplicación").last
    forma.locator("select").nth(0).select_option("p-a1"); forma.locator("select").nth(1).select_option(label="Fertirriego")
    forma.get_by_placeholder("Ej: MAP, Nitrato de calcio...").fill("FERTILIZANTE INVENTADO"); forma.locator(".form-group", has_text="Dosis").locator("input").first.fill("25")
    forma.get_by_role("button", name="+ Agregar a la lista").click(); F.wait_for_timeout(200)
    forma.get_by_label("Aplicó BETO INVENTADA").check()
    forma.get_by_role("button", name="Guardar aplicación").click(); F.wait_for_timeout(800)
    ap = datos(F)["aplicaciones"]
    caso("el agrónomo registra su primera aplicación con un producto que todavía no está en el almacén (no hace falta inventario para empezar)", len(ap) == 1 and ap[0]["parcelaId"] == "p-a1" and ap[0]["productos"][0]["nombre"] == "FERTILIZANTE INVENTADO", ap[:1])
    caso("y sube: la base se lo acepta al agrónomo", subio(F) and not nube.detalle, nube.detalle[:3])

    # ══════════ 7 · EN LA COMPUTADORA ══════════
    D = aparato(ADM, JUEVES, "09:00", ancho=1280, alto=800)
    ir(D, "eldia"); D.get_by_role("button", name="Por cortes").click(); D.wait_for_timeout(700)
    ancho = D.evaluate("() => document.documentElement.scrollWidth")
    caso("en la computadora la tabla se abre igual, con «poner a los que faltan», y nada se sale de lo ancho", D.get_by_label("Poner a todos en la tabla").count() == 1 and ancho <= 1280, ancho)
    foto(D, "04-computadora")

    caso("nada quedó rechazado ni con identificador ocupado en la base", not nube.detalle and not nube.ocupados, [nube.detalle[:3], nube.ocupados[:3]])
    caso("ninguna pantalla tronó", not errs, errs[:2])
    b.close()
print(f"\n{sum(res)}/{len(res)} pasan"); sys.exit(0 if all(res) else 1)

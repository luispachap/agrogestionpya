"""AUDITORÍA FUNCIONAL · LA APP PREGUNTA Y ELLOS SÓLO CONTESTAN (Luis, 5 dic: «adelante con todo»).
Tres personas, cada una en su teléfono, con la base sembrada COMO ESTÁ PRODUCCIÓN (23 personas sin fecha de ingreso, 22
parcelas sin hectáreas ni cultivo, diez cultivos, nada capturado):
  · EL AGRÓNOMO contesta en su inicio qué hay sembrado y cuánto mide cada parcela; ya tiene el Calendario (sin el
    presupuesto) y borra sólo las siembras que él registró. La base (de imitación, con las reglas de la hoja 60) no le
    deja tocar lo que no es suyo.
  · EL CONTADOR sube una factura en XML y no sabe si eso llegó a la bodega: dice «ahora no».
  · LA ADMINISTRACIÓN DEL RANCHO recibe esa compra como pregunta, la contesta, le da entrada al almacén (diciendo qué es
    cada artículo nuevo) y contesta desde cuándo trabaja cada quien.
  · El agrónomo aplica el producto: en una parcela sin hectáreas la pantalla lo dice y deja ponerlas; el costo cae en la
    parcela, el dinero sale UNA vez, y la app le pregunta la etiqueta del producto que ya se aplicó.
Se cuentan los toques de decir qué hay sembrado en las 22 parcelas. Cuentas, nube de imitación, datos inventados.
Uso:  VITE_SUPABASE_URL=http://localhost:5199 VITE_SUPABASE_ANON_KEY=prueba npx vite --port 5174 &
      python3 pruebas/auditoria_preguntas_navegador.py          (FOTOS=/ruta para guardar capturas)"""
import sys as _sys, pathlib as _pl; _sys.path.insert(0, str(_pl.Path(__file__).parent / "apoyo")); import dialogos as _preguntas
import datetime, os, pathlib, re, sys
sys.path.insert(0, str(pathlib.Path(__file__).parent / "apoyo")); import nube_entera as N
from playwright.sync_api import sync_playwright
URL = os.environ.get("URL", "http://localhost:5174/"); FOTOS = os.environ.get("FOTOS"); HOY = "2026-12-07"
res = []
def caso(n, ok, det=""): res.append(bool(ok)); print(("PASA  " if ok else "FALLA ") + n + (" — " + str(det)[:800] if det and not ok else ""), flush=True)
plano = lambda t: t.replace("\n", " | ")
CON = N.cuenta(1, "contador@prueba.invalid", "CONTADOR DE PRUEBA", "superadmin"); AGR = N.cuenta(2, "agronomo@prueba.invalid", "AGRONOMO DE PRUEBA", "agronomo")
ADM = N.cuenta(3, "rancho@prueba.invalid", "ADMINISTRADOR DE PRUEBA", "superadmin")
E = {"_espacio": "localhost"}; V = "2026-11-28T00:00:00Z"
RANCHOS = [("r-nave", "NAVE INVENTADA", []), ("r-a", "ALAMOS", ["ALAMOS 1", "ALAMOS 2", "ALAMOS 3", "ALAMOS 4"]), ("r-b", "BORDO", ["BORDO 1", "BORDO 2", "BORDO 3"]),
           ("r-c", "CERRITO", ["CERRITO 1", "CERRITO 2", "CERRITO 3", "CERRITO 4"]), ("r-d", "DURAZNOS", ["DURAZNOS 1", "DURAZNOS 2", "DURAZNOS 3"]), ("r-e", "ESTANQUE", ["ESTANQUE 1", "ESTANQUE 2"]),
           ("r-f", "FRESNOS", ["FRESNOS 1", "FRESNOS 2"]), ("r-g", "GRANJA", ["GRANJA"]), ("r-h", "HUERTA", ["HUERTA"]), ("r-i", "ISLA", ["ISLA"]), ("r-j", "JAGUEY", ["JAGUEY"])]
GENTE = ["ANA", "BETO", "CARLA", "DANIEL", "ELSA", "FELIPE", "GLORIA", "HUGO", "IRMA", "JAIME", "KARLA", "LEO", "MARTA", "NOE", "OLGA", "PACO", "QUETA", "RAUL", "SARA", "TOÑO", "URIEL", "VERO", "XIMENA"]
CULTIVOS = [("Ajo", 210), ("Avena", 120), ("Chile de árbol", 180), ("Chile mirasol", 180), ("Frijol", 110), ("Maíz amarillo", 150), ("Maíz blanco", 150), ("Tomata", 110), ("Tomate rojo", 150), ("Tomatillo", 110)]
nube = N.Nube([CON, AGR, ADM], inicio=None)
nube.t["ranchos"] = {i: {"id": i, "nombre": n, "datos": {**({"lat": 22.9, "lng": -102.7, "principal": True} if i == "r-nave" else {}), **E}, "actualizado": V} for i, n, _ in RANCHOS}
nube.t["parcelas"] = {}
for i, _, ps in RANCHOS:
    for k, n in enumerate(ps): nube.t["parcelas"][f"p-{i[2:]}{k}"] = {"id": f"p-{i[2:]}{k}", "nombre": n, "rancho_id": i, "datos": {"clave": n.replace(" ", ""), "nota": "DE LA ADMINISTRACIÓN", **E}, "actualizado": V}
cid = lambda n: "cul_" + n.lower().replace(" ", "_").replace("á", "a").replace("í", "i")
nube.t["cultivos"] = {cid(n): {"id": cid(n), "nombre": n, "datos": {"emoji": "🌱", "clave": n[:3].upper(), "duracionDias": d, "camasPorHa": 0, "fenologia": [], "unidadCosecha": "kg", "variedades": [], **E}, "actualizado": V} for n, d in CULTIVOS}
SEMANA = lambda k: 2400 + 100 * (k % 6)
nube.t["trabajadores"] = {f"t-{k:02d}": {"id": f"t-{k:02d}", "nombre": f"{n} INVENTADA", "datos": {"categoria": "jornalero", "sueldo_semana": SEMANA(k), "sueldo_dia": round(SEMANA(k) / 6, 2),
                          "historialSueldo": [{"desde": "2026-11-16", "sueldo_dia": round(SEMANA(k) / 6, 2), "sueldo_semana": SEMANA(k), "anterior": round(SEMANA(k) / 6, 2)}], **E}, "actualizado": V} for k, n in enumerate(GENTE)}
UUID = "CCCCCCCC-1111-2222-3333-444444444444"
XML = f'''<?xml version="1.0" encoding="UTF-8"?><cfdi:Comprobante xmlns:cfdi="http://www.sat.gob.mx/cfd/4" Version="4.0" Folio="812" Fecha="2026-12-03T10:00:00" SubTotal="21500.00" Moneda="MXN" Total="21500.00" TipoDeComprobante="I" FormaPago="03">
<cfdi:Emisor Rfc="FER010101AAA" Nombre="FERTILIZANTES INVENTADOS SA DE CV"/><cfdi:Receptor Rfc="XAXX010101000" Nombre="RANCHO DE PRUEBA"/>
<cfdi:Conceptos><cfdi:Concepto Cantidad="20" Unidad="SACO" Descripcion="UREA 46 SACO 50 KG" ValorUnitario="940.00" Importe="18800.00"/><cfdi:Concepto Cantidad="6" Unidad="LITRO" Descripcion="FUNGICIDA INVENTADO 1 L" ValorUnitario="450.00" Importe="2700.00"/></cfdi:Conceptos>
<cfdi:Complemento><tfd:TimbreFiscalDigital xmlns:tfd="x" UUID="{UUID}"/></cfdi:Complemento></cfdi:Comprobante>'''
reloj = {"ms": 0}
nube.reloj = lambda: datetime.datetime.fromtimestamp(reloj["ms"] / 1000, datetime.timezone.utc) if reloj["ms"] else datetime.datetime.now(datetime.timezone.utc)
def hora(pg): reloj["ms"] = max(reloj["ms"], pg.evaluate("() => Date.now()")) + 40
ir = lambda pg, p: (hora(pg), pg.evaluate("p => window.__agroIr(p)", "home"), pg.wait_for_timeout(250), pg.evaluate("p => window.__agroIr(p)", p), pg.wait_for_timeout(700), hora(pg))
cuerpo = lambda pg: plano(pg.locator("body").inner_text())
datos = lambda pg: pg.evaluate("() => window.__agroDatos")
campo = lambda pg, et: pg.locator(".form-group", has_text=et).locator("input, select, textarea").first
PREG = lambda pg: pg.get_by_role("region", name="AgroGestión te pregunta")
texto = lambda pg: plano(PREG(pg).inner_text())
COLA = "() => JSON.parse(localStorage.getItem('agro_cola_v8:localhost') || '[]').length"
CUENTAS = "() => JSON.parse(JSON.stringify(window.__agroCuentas()))"
def subio(pg, seg=45):
    for _ in range(seg * 2):
        pg.wait_for_timeout(500); hora(pg)
        if pg.evaluate(COLA) == 0: return True
    return False
def foto(pg, nombre, completa=False):
    if FOTOS: pathlib.Path(FOTOS).mkdir(parents=True, exist_ok=True); pg.screenshot(path=f"{FOTOS}/{nombre}.png", full_page=completa)
PALABRAS = re.compile(r"\bjornal\w*|\bfaenas?\b|\blabor(?:es)?\b")
dat = lambda fila: fila.get("datos") or {}

with sync_playwright() as p:
    b = p.chromium.launch(); errs = []
    def aparato(cuenta, hh, ancho=390, alto=820):
        ctx = b.new_context(viewport={"width": ancho, "height": alto}, timezone_id="America/Mexico_City", service_workers="block", device_scale_factor=2 if FOTOS else 1)
        ctx.route("**/*", lambda r: r.continue_() if "localhost" in r.request.url else r.abort()); ctx.route(N.NUBE + "/**", nube)
        pg = ctx.new_page(); pg.on("pageerror", lambda e: errs.append(str(e) + " @ " + (e.stack or "")[:400]))
        pg.dialogos = []; pg.acepta = True; pg.toques = 0
        pg.on("dialog", lambda d: (pg.dialogos.append(d.message), d.dismiss() if d.type == "confirm" and not pg.acepta else d.accept())); _preguntas.conectar(pg, lambda d: (pg.dialogos.append(d.message), d.dismiss() if d.type == "confirm" and not pg.acepta else d.accept()))
        # Lo que la app avisa en la pantalla (antes, una ventana del navegador) se junta con lo demás.
        pg.expose_function("avisoDeLaApp", lambda m: pg.dialogos.append(m)); pg.add_init_script("addEventListener('agro:aviso', e => window.avisoDeLaApp && window.avisoDeLaApp(e.detail))")
        pg.clock.install(time=f"{HOY}T{hh}:00-06:00"); pg.goto(URL); pg.wait_for_selector("#root > *", state="attached"); pg.wait_for_timeout(1500); hora(pg)
        pg.get_by_placeholder("Tu correo o tu PIN").fill(cuenta["correo"]); pg.get_by_placeholder("Contraseña", exact=True).fill("contrasena-larga-1"); pg.get_by_role("button", name="Entrar").click()
        for _ in range(30):
            pg.wait_for_timeout(300)
            if pg.locator(".login-bg").count() == 0: break
        pg.wait_for_timeout(2500); hora(pg); todos.append(pg); return pg
    def toca(pg, loc, espera=200): loc.first.click(); pg.toques += 1; pg.wait_for_timeout(espera)
    todos = []
    # Cada quien toma su turno DESPUÉS del anterior: los relojes de los teléfonos avanzan juntos, como en la vida real
    # (entre dos versiones de un renglón gana la más reciente; un teléfono «en el pasado» no vería lo que dijo el otro).
    def turno(pg):
        ahora = max(x.evaluate("() => Date.now()") for x in todos); mio = pg.evaluate("() => Date.now()")
        if ahora + 60000 > mio: pg.clock.fast_forward(int(ahora + 60000 - mio)); pg.wait_for_timeout(300)
        hora(pg)
    def refresca(pg): turno(pg); pg.reload(); pg.wait_for_selector("#root > *", state="attached"); pg.wait_for_timeout(4000); hora(pg)

    # ══════════ 1 · EL AGRÓNOMO: LA APP LE PREGUNTA LO QUE ÉL SABE ══════════
    F = aparato(AGR, "08:00"); t = texto(F); foto(F, "01-agronomo-pregunta")
    caso("al abrir, el agrónomo ve UNA pregunta: qué hay sembrado en la primera parcela, con cuatro cultivos como botones y los demás a un toque («Otro cultivo…»)", "¿Qué hay sembrado en ALAMOS 1?" in t and PREG(F).get_by_role("button", name="Ajo").count() == 1 and PREG(F).locator(".preg-op").count() == 6 and "faltan 44" in t, t[:400])
    PREG(F).get_by_role("button", name="Ver los demás cultivos").click(); F.wait_for_timeout(200)
    caso("«Otro cultivo…» abre los diez del catálogo", PREG(F).locator(".preg-op").count() == 12 and PREG(F).get_by_role("button", name="Tomatillo").count() == 1, texto(F)[:300])
    # Un cultivo que no está en el catálogo se agrega ahí mismo (8 dic: a Fito le faltó «Jitomate» y tuvo que corregir a mano).
    PREG(F).get_by_role("button", name="Agregar un cultivo que no está").click(); F.wait_for_timeout(200)
    PREG(F).get_by_label("Nombre del cultivo nuevo").fill("JITOMATE INVENTADO"); PREG(F).get_by_role("button", name="Agregar y seguir").click(); F.wait_for_timeout(300)
    caso("un cultivo nuevo sin decir cuántos días dura no se agrega, y dice por qué", "cuántos días dura" in texto(F) and not any(c["nombre"] == "JITOMATE INVENTADO" for c in datos(F)["cultivos"]), texto(F)[:300])
    PREG(F).get_by_label("Días de la siembra a la cosecha").fill("120"); PREG(F).get_by_role("button", name="Agregar y seguir").click(); F.wait_for_timeout(400)
    caso("con sus días, el cultivo queda dado de alta y la pregunta sigue con él: en qué mes se sembró", any(c["nombre"] == "JITOMATE INVENTADO" and c["duracionDias"] == 120 for c in datos(F)["cultivos"]) and "JITOMATE INVENTADO en ALAMOS 1: ¿en qué mes se sembró?" in texto(F), texto(F)[:300])
    PREG(F).get_by_role("button", name="‹ Era otro cultivo").click(); F.wait_for_timeout(200)
    caso("no le pregunta nada de dinero ni de la gente, ni usa palabras que no se dicen en el rancho", "$" not in t and "INVENTADA" not in t and not PALABRAS.findall(cuerpo(F).lower()), t[:300])
    toca(F, PREG(F).get_by_role("button", name="Nada: está en descanso")); t = texto(F)
    caso("«nada, está en descanso» es una respuesta: queda anotada en la parcela y pasa a la siguiente pregunta", next(x for x in datos(F)["parcelas"] if x["id"] == "p-a0").get("cultivo") == "En descanso" and "¿Qué hay sembrado en ALAMOS 2?" in t and "no hay nada sembrado por ahora" in t and len(datos(F)["siembras"]) == 0, t[:300])
    F.toques = 0
    toca(F, PREG(F).get_by_role("button", name="Ajo")); t = texto(F)
    caso("al tocar el cultivo pregunta el mes, y ofrece poner lo mismo en las demás de su rancho o en todas las que faltan", "Ajo en ALAMOS 2: ¿en qué mes se sembró?" in t and "También en las otras 2 de ALAMOS" in t and "También en las otras 20 que faltan" in t and PREG(F).get_by_role("button", name="Escoge el mes").is_disabled(), t[:600])
    toca(F, PREG(F).get_by_role("button", name="octubre de 2026")); toca(F, PREG(F).get_by_role("button", name="También en las otras 20 que faltan")); foto(F, "02-agronomo-listo")
    toca(F, PREG(F).get_by_role("button", name="Listo: Ajo en 21 parcelas"), 600); t = texto(F); sb = datos(F)["siembras"]
    caso("con cuatro toques quedó dicho lo de 21 parcelas: cada una con SU siembra de ajo de octubre, a nombre del agrónomo y sin presupuesto", F.toques == 4 and len(sb) == 21 and len({s["parcelaId"] for s in sb}) == 21 and all(s["cultivoId"] == "cul_ajo" and s["fechaSiembra"] == "2026-10-01" and s["fechaCosechaEstimada"] == "2027-04-29" and s["registradoPor"]["id"] == AGR["id"] and "presupuesto" not in s for s in sb), (F.toques, len(sb), sb[:1]))
    caso("lo dice («Ajo en 21 parcelas, sembrado en octubre de 2026») y sigue con lo que falta: las hectáreas", "Ajo en 21 parcelas, sembrado en octubre de 2026" in t and "¿Cuántas hectáreas tiene ALAMOS 1?" in t and "faltan 22" in t, t[:300])
    gb = PREG(F).get_by_role("button", name="Guardar").bounding_box()
    caso("el botón de guardar la respuesta mide lo de un dedo (medía 17 px de alto: no traía relleno)", gb["height"] >= 40 and gb["width"] >= 60, gb)
    PREG(F).get_by_label("hectáreas de ALAMOS 1").fill("0"); PREG(F).get_by_role("button", name="Guardar").click(); F.wait_for_timeout(300); t = texto(F)
    caso("un cero no es una superficie: dice por qué y no guarda nada", "mayor que cero" in t and not next(x for x in datos(F)["parcelas"] if x["id"] == "p-a0").get("hectareas"), t[:200])
    PREG(F).get_by_label("hectáreas de ALAMOS 1").fill("4.5"); PREG(F).get_by_label("hectáreas de ALAMOS 1").press("Enter"); F.wait_for_timeout(400); t = texto(F)
    caso("las hectáreas se contestan con un número y Enter: ALAMOS 1 tiene 4.5 ha y sigue la que sigue", next(x for x in datos(F)["parcelas"] if x["id"] == "p-a0").get("hectareas") == 4.5 and "ALAMOS 1 tiene 4.5 ha" in t and "¿Cuántas hectáreas tiene ALAMOS 2?" in t, t[:200])
    PREG(F).get_by_role("button", name="No sé, saltar esta pregunta").click(); F.wait_for_timeout(300); t = texto(F)
    caso("«no sé» no guarda nada: salta a la siguiente", "¿Cuántas hectáreas tiene ALAMOS 3?" in t and not next(x for x in datos(F)["parcelas"] if x["id"] == "p-a1").get("hectareas"), t[:200])
    PREG(F).get_by_role("button", name="Ahora no").click(); F.wait_for_timeout(300); t = texto(F)
    caso("«ahora no» la pliega a un renglón que dice cuántas quedan (la que se saltó no cuenta hasta volver a abrir la app)", "AgroGestión tiene 20 preguntas para ti" in t and "¿Cuántas" not in t, t)
    caso("todo eso subió con la cuenta del agrónomo y la base no rechazó nada", subio(F) and not nube.detalle, nube.detalle[:4])
    ns = list(nube.t.get("siembras", {}).values()); pa = nube.t["parcelas"]
    caso("en la base: 21 siembras dadas de alta por su cuenta y sin presupuesto", len(ns) == 21 and all(s.get("creado_por") == AGR["id"] and "presupuesto" not in dat(s) for s in ns), ns[:1])
    caso("y de las parcelas sólo cambiaron el cultivo y las hectáreas: el nombre, el rancho, la clave y la nota siguen como los dejó la administración", pa["p-a0"].get("cultivo") == "En descanso" and dat(pa["p-a0"]).get("hectareas") == 4.5 and pa["p-a1"].get("cultivo") == "Ajo" and all(x["nombre"] and x["rancho_id"] and dat(x).get("nota") == "DE LA ADMINISTRACIÓN" and dat(x).get("clave") for x in pa.values()) and len(pa) == 22, pa["p-a0"])

    # ══════════ 2 · EL CALENDARIO DEL AGRÓNOMO: SIN PRESUPUESTO, Y BORRA SÓLO LO SUYO ══════════
    A = aparato(ADM, "09:00")
    ir(A, "calendario"); A.locator("tr", has_text="ALAMOS 1").locator("td.cal-celda").nth(10).click(); A.wait_for_timeout(400); m = A.locator(".modal-sheet")
    caso("la administración sí ve y pone el presupuesto del ciclo en el Calendario", "PRESUPUESTO DEL CICLO" in plano(m.inner_text()).upper(), plano(m.inner_text())[-300:])
    campo(m, "Cultivo").select_option("cul_avena"); campo(m, "Presupuesto del ciclo").fill("50000"); m.get_by_role("button", name="Asignar cultivo").click(); A.wait_for_timeout(500)
    caso("la siembra de avena de la administración sube con su presupuesto", subio(A) and any(dat(s).get("presupuesto") == 50000 for s in nube.t["siembras"].values()), [dat(s).get("presupuesto") for s in nube.t["siembras"].values()][-2:])
    refresca(F); ir(F, "calendario"); t = cuerpo(F); foto(F, "03-agronomo-calendario")
    caso("el agrónomo ya tiene el Calendario, con las siembras que registró", "Calendario de cultivos" in t and "ALAMOS 2" in t and "Ajo 2026-2027" in t, t[:300])
    F.locator("tr", has_text="CERRITO 1").locator("td.cal-celda").nth(4).click(); F.wait_for_timeout(400); tm = plano(F.locator(".modal-sheet").inner_text())
    caso("al asignar un cultivo NO se le enseña ni se le pide el presupuesto", "Asignar cultivo" in tm and "resupuesto" not in tm, tm[:400])
    F.locator(".modal-sheet .btn-ghost").first.click(); F.wait_for_timeout(200)
    F.locator(".card", has_text="Avena").first.click(); F.wait_for_timeout(400); t = cuerpo(F)
    caso("en la siembra de la administración no le sale «Eliminar»: se le dice quién la registró y que sí puede corregir fechas y estado", "Eliminar siembra" not in t and "la registró ADMINISTRADOR DE PRUEBA" in t and "resupuesto" not in t, t[-500:])
    F.get_by_role("button", name="Editar datos de la siembra").click(); F.wait_for_timeout(300); ed = F.locator(".modal-sheet")
    caso("al editarla no hay campo de presupuesto", "resupuesto" not in plano(ed.inner_text()) and "FECHA DE SIEMBRA" in plano(ed.inner_text()).upper(), plano(ed.inner_text())[:300])
    campo(ed, "Notas").fill("REVISADA POR EL AGRÓNOMO"); ed.get_by_role("button", name="Guardar cambios").click(); F.wait_for_timeout(400)
    avena = lambda: next(s for s in nube.t["siembras"].values() if s.get("cultivo_id") == "cul_avena")
    caso("su corrección sube y el presupuesto se queda como lo dejó la administración ($50,000)", subio(F) and dat(avena()).get("notas") == "REVISADA POR EL AGRÓNOMO" and dat(avena()).get("presupuesto") == 50000 and not nube.detalle, (dat(avena()), nube.detalle[:3]))
    ir(F, "calendario"); F.locator(".card", has_text="BORDO 2").first.click(); F.wait_for_timeout(400)
    suya = next(s for s in datos(F)["siembras"] if s["parcelaId"] == "p-b1")
    F.get_by_role("button", name="Eliminar siembra").click(); F.wait_for_timeout(500)
    caso("una siembra que él registró sí la elimina (era un error suyo): la base le pone lápida, no la quita", subio(F) and bool(nube.t["siembras"][suya["id"]].get("borrado")) and not any(s["id"] == suya["id"] for s in datos(F)["siembras"]) and not nube.detalle, nube.detalle[:3])
    ir(F, "panel-parcelas"); t = cuerpo(F); R = F.get_by_role("region", name="Lo que falta decir de las parcelas")
    caso("en «Estado de parcelas» tiene de una sentada lo que falta decir, y en la parcela sin siembra lo llevan al Calendario (que ya puede abrir)", "Falta decir de estas parcelas (21)" in t and R.get_by_label("Hectáreas de BORDO 2").count() == 1 and R.get_by_label("Cultivo de BORDO 2").count() == 0 and F.get_by_role("button", name="Decirlo en el Calendario").count() >= 1 and "lo registra un administrador" not in t, t[:400])
    R.get_by_label("Hectáreas de ALAMOS 2").fill("3.25"); R.get_by_label("Hectáreas de ALAMOS 3").fill("2"); R.get_by_role("button", name="Guardar lo de las parcelas").click(); F.wait_for_timeout(400)
    caso("llena dos de un jalón y quedan guardadas", "Se guardó lo de 2 parcelas." in cuerpo(F) and subio(F) and dat(nube.t["parcelas"]["p-a1"]).get("hectareas") == 3.25 and dat(nube.t["parcelas"]["p-a2"]).get("hectareas") == 2, cuerpo(F)[:300])

    # ══════════ 3 · EL CONTADOR SUBE UNA FACTURA Y NO SABE SI LLEGÓ A LA BODEGA ══════════
    C = aparato(CON, "10:00"); turno(C)
    ir(C, "papeles"); C.locator("input[type=file]").first.set_input_files({"name": "factura.xml", "mimeType": "text/xml", "buffer": XML.encode()}); C.wait_for_timeout(1500)
    C.get_by_role("button", name="Confirmar y aplicar").click(); C.wait_for_timeout(900); t = cuerpo(C); foto(C, "04-contador-almacen", True)
    caso("la factura queda como UN gasto de $21,500 y la pantalla pregunta qué entró al almacén, diciendo qué pasa si no se sabe", len(datos(C)["egresos"]) == 1 and datos(C)["egresos"][0]["monto"] == 21500 and "¿Qué de esto entró al almacén?" in t and "se lo pregunta a la administración del rancho en su inicio" in t, t[-500:])
    C.get_by_role("button", name="Ahora no").click(); C.wait_for_timeout(400); r = C.evaluate(CUENTAS)
    caso("con «ahora no» el gasto queda POR CLASIFICAR: ni costo ni inventario, y el dinero sí salió ($21,500)", r["resultado"]["porClasificar"]["monto"] == 21500 and r["resultado"]["egresos"] == 0 and r["flujo"]["egresos"] == 21500 and len(datos(C)["inventario"]) == 0, (r["resultado"]["porClasificar"], r["flujo"]["egresos"]))
    caso("y sube", subio(C) and not nube.detalle, nube.detalle[:3])

    # ══════════ 4 · LA ADMINISTRACIÓN DEL RANCHO: ESA COMPRA LE LLEGA COMO PREGUNTA ══════════
    refresca(A); t = texto(A)
    caso("a la administración, mientras no haya registrado su primer día, las preguntas le salen plegadas en un renglón debajo de «Para empezar» (lo primero es lo de hoy)", A.get_by_role("region", name="Para empezar").count() == 1 and "AgroGestión tiene 24 preguntas para ti" in t and "¿qué pasó con eso?" not in t, t[:200])
    PREG(A).get_by_role("button").first.click(); A.wait_for_timeout(300); t = texto(A); foto(A, "05-admin-pregunta")
    caso("al abrirlas, lo primero que se le pregunta es esa compra, con su importe, su fecha y lo que trae el papel", "Compra a FERTILIZANTES INVENTADOS SA DE CV por $21,500, del 3 de diciembre: ¿qué pasó con eso?" in t and "20 SACO UREA 46 SACO 50 KG" in t and "6 LITRO FUNGICIDA INVENTADO 1 L" in t, t[:500])
    PREG(A).get_by_role("button", name="Se usó directo en producción").click(); A.wait_for_timeout(300); t = texto(A)
    caso("si se usó directo, pregunta en qué parcela (con buscador, son 22)", "¿En qué parcela se usó?" in t and PREG(A).get_by_label("Buscar parcela").count() == 1 and PREG(A).get_by_role("button", name="JAGUEY").count() == 1, t[:300])
    PREG(A).get_by_role("button", name="‹ Fue otra cosa").click(); A.wait_for_timeout(200)
    PREG(A).get_by_role("button", name="Entró al almacén (se cuenta cuando se use)").click(); A.wait_for_timeout(500); t = texto(A); eg = datos(A)["egresos"][0]
    caso("contesta «entró al almacén»: el gasto queda clasificado como en Finanzas, a su nombre, y la app ofrece darle entrada a lo que trae el papel", eg.get("destinoInsumo") == "inventario" and eg.get("clasificadoPor") == "ADMINISTRADOR DE PRUEBA" and "entró al almacén" in t and PREG(A).get_by_role("button", name="Darle entrada en el almacén a lo que trae ese papel ›").count() == 1, (eg, t[:300]))
    caso("la siguiente es del campo (las hectáreas que faltan), dicho que la sabe mejor el agrónomo: las fechas de ingreso, que hay que ir a buscar, van después", "¿Cuántas hectáreas tiene ALAMOS 4?" in t and "Esta la sabe mejor el agrónomo" in t and "del campo:" in t, t[:400])
    PREG(A).get_by_role("button", name="Darle entrada en el almacén a lo que trae ese papel ›").click(); A.wait_for_timeout(900); t = cuerpo(A)
    caso("lo lleva al papel, con sus dos renglones listos para entrar", "¿Qué de esto entró al almacén?" in t and "UREA 46 SACO 50 KG" in t and "FUNGICIDA INVENTADO 1 L" in t, t[:400])
    A.locator("select.inp").nth(0).select_option("__alta__"); A.wait_for_timeout(200); A.locator("select.inp").nth(2).select_option("__alta__"); A.wait_for_timeout(200)
    A.get_by_role("button", name="Cargar al almacén").click(); A.wait_for_timeout(400)
    caso("un artículo nuevo no entra sin decir QUÉ ES (de eso depende que la app pida su reentrada)", len(datos(A)["inventario"]) == 0 and any("Falta decir qué es" in d for d in A.dialogos), A.dialogos[-1:])
    A.get_by_label("Qué es UREA 46 SACO 50 KG").select_option("nutricion"); A.get_by_label("Qué es FUNGICIDA INVENTADO 1 L").select_option("agroquimico"); foto(A, "06-admin-entrada", True)
    A.get_by_role("button", name="Cargar al almacén").click(); A.wait_for_timeout(900)
    inv = {i["nombre"]: i for i in datos(A)["inventario"]}; r = A.evaluate(CUENTAS)
    caso("los dos artículos nuevos quedan dados de alta con su categoría Y CON SU EXISTENCIA: 20 sacos y 6 litros", inv.get("UREA 46 SACO 50 KG", {}).get("existencia") == 20 and inv["UREA 46 SACO 50 KG"]["cat"] == "nutricion" and inv.get("FUNGICIDA INVENTADO 1 L", {}).get("existencia") == 6 and inv["FUNGICIDA INVENTADO 1 L"]["cat"] == "agroquimico", [(i["nombre"], i["cat"], i["existencia"]) for i in inv.values()])
    caso("el almacén vale $21,500, lo comprado son $21,500 y el dinero salió UNA vez (no dos: el gasto y su mercancía son la misma compra)", r["resultado"]["inventario"]["valor"] == 21500 and r["resultado"]["inventario"]["comprado"] == 21500 and r["flujo"]["egresos"] == 21500 and r["resultado"]["porClasificar"]["monto"] == 0 and r["resultado"]["egresos"] == 0, (r["resultado"]["inventario"], r["flujo"]["egresos"]))
    A.locator(".tab-pill", has_text="Por revisar").first.click(); A.wait_for_timeout(300)
    caso("al papel ya no se le puede dar entrada otra vez", datos(A)["lecturas"][0].get("alAlmacen", {}).get("renglones") == 2 and "falta su entrada al almacén" not in cuerpo(A), cuerpo(A)[:300])
    ir(A, "home")
    for _ in range(19): PREG(A).get_by_role("button", name="No sé, saltar esta pregunta").click(); A.wait_for_timeout(60)
    t = texto(A)
    caso("saltadas las 19 del campo, le pregunta por la gente: desde cuándo trabaja la primera persona (son 23)", "¿Desde cuándo trabaja ANA INVENTADA en el rancho?" in t and "faltan 23" in t and "sabe mejor" not in t, t[:300])
    PREG(A).get_by_label("Fecha de ingreso de ANA INVENTADA").fill("2027-01-15"); PREG(A).get_by_role("button", name="Guardar").click(); A.wait_for_timeout(300)
    caso("una fecha de ingreso que todavía no llega no se guarda (el teléfono ni la deja mandar)", not next(x for x in datos(A)["trabajadores"] if x["id"] == "t-00").get("fechaIngreso") and "¿Desde cuándo trabaja ANA INVENTADA" in texto(A), texto(A)[:200])
    PREG(A).get_by_label("Fecha de ingreso de ANA INVENTADA").fill("2019-08-12"); PREG(A).get_by_role("button", name="Guardar").click(); A.wait_for_timeout(400); t = texto(A)
    caso("con la fecha buena queda en su ficha y pregunta por la siguiente persona", next(x for x in datos(A)["trabajadores"] if x["id"] == "t-00").get("fechaIngreso") == "2019-08-12" and "¿Desde cuándo trabaja BETO INVENTADA en el rancho?" in t, t[:300])
    for _ in range(22): PREG(A).get_by_role("button", name="No sé, saltar esta pregunta").click(); A.wait_for_timeout(60)
    t = texto(A)
    caso("y al final, las etiquetas de los productos que acaban de entrar al almacén (todavía sin aplicar), que también sabe mejor el agrónomo", "¿Qué dice la etiqueta de" in t and "Esta la sabe mejor el agrónomo" in t, t[:300])
    caso("todo lo de la administración subió y la base no rechazó nada", subio(A) and not nube.detalle, nube.detalle[:4])

    # ══════════ 5 · EL AGRÓNOMO APLICA EL PRODUCTO: SIN HECTÁREAS NO SE CALLA ══════════
    refresca(F); ir(F, "aplicaciones"); F.get_by_role("button", name="+ Nueva").click(); F.wait_for_timeout(300)
    forma = F.locator(".card", has_text="Registrar aplicación").last; forma.locator("select.inp").first.select_option("p-b0"); F.wait_for_timeout(300)
    av = F.get_by_role("alert", name="Parcela sin hectáreas"); foto(F, "07-agronomo-sin-hectareas", True)
    caso("al escoger una parcela sin hectáreas la pantalla lo dice (antes decía «0 ha» y no descontaba nada) y deja ponerlas ahí mismo", av.count() == 1 and "BORDO 1 no tiene hectáreas" in av.inner_text() and av.get_by_label("Hectáreas de BORDO 1").count() == 1, cuerpo(F)[:300])
    opcion = [o for o in campo(F, "Vincular a insumo del inventario").locator("option").all_inner_texts() if "FUNGICIDA" in o][0]
    campo(F, "Vincular a insumo del inventario").select_option(label=opcion); F.wait_for_timeout(200); campo(F, "Dosis").fill("1")
    F.get_by_role("button", name="+ Agregar a la lista").click(); F.wait_for_timeout(300)
    def guardar_aplicacion():   # sin decir quién aplicó, la pantalla lo advierte antes: se guarda «sin aplicadores»
        if F.get_by_role("button", name="Guardar aplicación").count(): F.get_by_role("button", name="Guardar aplicación").click(); F.wait_for_timeout(400)
        if F.get_by_role("button", name="Guardar sin aplicadores").count(): F.get_by_role("button", name="Guardar sin aplicadores").click(); F.wait_for_timeout(900)
    F.acepta = False; guardar_aplicacion()
    caso("si aun así se quiere guardar sin hectáreas, avisa antes que NO va a descontar producto ni a cargar costo (y se puede decir que no)", any("NO se va a descontar producto" in d for d in F.dialogos) and len(datos(F)["aplicaciones"]) == 0, F.dialogos[-1:])
    F.acepta = True; av.get_by_label("Hectáreas de BORDO 1").fill("3"); av.get_by_role("button", name="Guardar hectáreas").click(); F.wait_for_timeout(400)
    caso("pone las hectáreas ahí mismo y la pantalla ya dice con cuánta superficie multiplica", "Superficie: 3 ha" in cuerpo(F) and F.get_by_role("alert", name="Parcela sin hectáreas").count() == 0, cuerpo(F)[:400])
    guardar_aplicacion()
    eg = [e for e in datos(F)["egresos"] if e.get("aplicacionId")]; fu = next(i for i in datos(F)["inventario"] if "FUNGICIDA" in i["nombre"]); ap = datos(F)["aplicaciones"]
    caso("la aplicación usa el total de AHORA (1 L/ha × 3 ha = 3 L, aunque el producto se agregó cuando no había hectáreas): quedan 3 L y su costo ($1,350) cae en BORDO 1", len(ap) == 1 and ap[0]["superficie"] == 3 and ap[0]["productos"][0]["total"] == 3 and fu["existencia"] == 3 and len(eg) == 1 and eg[0]["monto"] == 1350 and eg[0]["parcelaId"] == "p-b0", (ap[:1], fu["existencia"], eg))
    ir(F, "home"); t = texto(F); foto(F, "08-agronomo-etiqueta")
    caso("ahora lo PRIMERO que se le pregunta es la etiqueta de ese producto, porque ya se aplicó; con números, sin botones que propongan un valor", "¿Qué dice la etiqueta de FUNGICIDA INVENTADO 1 L?" in t and "Ya se aplicó" in t and PREG(F).locator("input[type=number]").count() == 2 and PREG(F).locator(".preg-op").count() == 0, t[:400])
    PREG(F).get_by_label("Días de reentrada de FUNGICIDA INVENTADO 1 L").fill("2"); PREG(F).get_by_label("Días de carencia de FUNGICIDA INVENTADO 1 L").fill("21"); PREG(F).get_by_role("button", name="Guardar lo de la etiqueta").click(); F.wait_for_timeout(400)
    fu = next(i for i in datos(F)["inventario"] if "FUNGICIDA" in i["nombre"]); t = texto(F)
    caso("contesta 2 días de reentrada y 21 de carencia: quedan en la ficha del producto y la pregunta ya no sale", fu.get("reentradaDias") == 2 and fu.get("carenciaDias") == 21 and "FUNGICIDA" not in t.split("Anotado")[-1].split("|", 1)[-1], (fu.get("reentradaDias"), fu.get("carenciaDias"), t[:300]))
    ir(F, "aplicaciones"); t = cuerpo(F)
    caso("y con eso la app ya puede decir hasta cuándo no entrar a BORDO 1 (antes era «no se sabe»)", F.evaluate("""() => { const d = window.__agroDatos; const i = d.inventario.find(x => x.nombre.includes('FUNGICIDA')); return i.reentradaDias === 2 && d.aplicaciones[0].parcelaId === 'p-b0'; }"""), t[:200])
    caso("todo lo del agrónomo subió y la base no rechazó nada", subio(F) and not nube.detalle, nube.detalle[:4])

    # ══════════ 6 · EL CONTADOR VUELVE A MIRAR: EL COSTO LLEGÓ A LA PARCELA ══════════
    refresca(C); r = C.evaluate(CUENTAS); inv = {i["nombre"]: i for i in datos(C)["inventario"]}
    linea = {l["clave"]: l["monto"] for l in r["resultado"]["lineas"]}
    print("   costo por renglón:", {k: v for k, v in linea.items() if v}, flush=True)
    caso("sin que el contador capturara nada más: $1,350 de insumos consumidos en producción, $20,150 en el almacén, nada por clasificar, y del banco salieron $21,500 una sola vez", linea.get("insumos") == 1350 and r["resultado"]["inventario"]["valor"] == 20150 and r["resultado"]["inventario"]["comprado"] == 21500 and r["resultado"]["porClasificar"]["monto"] == 0 and r["flujo"]["egresos"] == 21500, (linea, r["resultado"]["inventario"], r["flujo"]["egresos"]))
    # Lo demás que ya es costo salió de contestar la fecha de ingreso: con ella la app ya calcula lo que se va generando de
    # aguinaldo y vacaciones de esa persona (antes decía «no se puede calcular»).
    caso("y lo único más que hay de costo es lo que ya se va generando de prestaciones de la persona a la que se le puso su fecha de ingreso", round(r["resultado"]["egresos"] - 1350, 2) == round(sum(v for k, v in linea.items() if k != "insumos"), 2) and 0 < r["resultado"]["egresos"] - 1350 < 400, (r["resultado"]["egresos"], linea))
    caso("ve en su teléfono lo que dijeron los otros dos: 21 siembras, las hectáreas, la etiqueta y la fecha de ingreso", len(datos(C)["siembras"]) == 21 and next(x for x in datos(C)["parcelas"] if x["id"] == "p-b0").get("hectareas") == 3 and inv["FUNGICIDA INVENTADO 1 L"].get("reentradaDias") == 2 and next(x for x in datos(C)["trabajadores"] if x["id"] == "t-00").get("fechaIngreso") == "2019-08-12", len(datos(C)["siembras"]))
    PREG(C).get_by_role("button").first.click(); C.wait_for_timeout(300); t = texto(C)
    caso("y a él ya no se le pregunta por la compra que contestó la administración: le queda lo del campo, dicho de quién es", "FERTILIZANTES" not in t and "¿Cuántas hectáreas tiene" in t and "Esta la sabe mejor el agrónomo" in t, t[:300])

    # ══════════ 7 · EN LA COMPUTADORA ══════════
    D = aparato(AGR, "18:00", ancho=1280, alto=800); ancho = D.evaluate("() => document.documentElement.scrollWidth"); foto(D, "09-computadora")
    caso("en la computadora la pregunta se ve igual y nada se sale de lo ancho", PREG(D).count() == 1 and "¿Cuántas hectáreas tiene" in texto(D) and ancho <= 1280, (ancho, texto(D)[:200]))

    # ══════════ 8 · QUITAR LAS TARJETAS DEL INICIO Y VOLVER A ENCONTRARLAS (Luis, 5 dic) ══════════
    QUITAR = lambda pg, nombre: pg.get_by_role("button", name=f"Quitar «{nombre}» de mi inicio")
    PONER = lambda pg, nombre: pg.get_by_role("button", name=f"Volver a poner «{nombre}» en mi inicio")
    GUARDADAS = lambda pg: pg.get_by_role("region", name="Tarjetas que quitaste de tu inicio")
    EMPEZAR = lambda pg: pg.get_by_role("region", name="Para empezar")
    prefs = lambda c: dat(nube.t.get("preferencias", {}).get(c["id"], {}))
    del_rancho = lambda: [s for s in nube.subidas if s[0] != "preferencias"]
    turno(F); ir(F, "home"); F.evaluate("() => window.scrollTo(0, 0)"); F.wait_for_timeout(200); t = texto(F)
    faltan = int(re.search(r"faltan (\d+)", t).group(1)); antes = (len(del_rancho()), len(datos(F)["siembras"]), sum(1 for x in datos(F)["parcelas"] if x.get("hectareas")))
    x = QUITAR(F, "AgroGestión te pregunta"); caja = x.bounding_box() if x.count() else {}; foto(F, "10-tarjeta-con-su-x")
    caso("la tarjeta de preguntas trae su ✕ para quitarla del inicio: del tamaño de un dedo y a la vista", x.count() == 1 and caja["width"] >= 40 and caja["height"] >= 40 and caja["y"] >= 0 and caja["y"] + caja["height"] <= 820, caja)
    F.toques = 0; toca(F, x, 400); t = cuerpo(F)
    caso("un toque la quita: ya no está en el inicio, y en su lugar dice que la quitó, dónde se vuelve a poner y deja deshacerlo", F.toques == 1 and PREG(F).count() == 0 and "Quité «AgroGestión te pregunta» de tu inicio" in t and "Tus accesos" in t and "Menú" in t and F.get_by_role("button", name="Deshacer").count() == 1, t[:400])
    g = GUARDADAS(F); tg = plano(g.inner_text()) if g.count() else ""; foto(F, "11-quitada", True)
    caso("en «Tus accesos» queda un renglón con su nombre y cuántas preguntas tiene (las mismas que decía la tarjeta)", "QUITASTE DE TU INICIO" in tg.upper() and "AgroGestión te pregunta" in tg and f"Tiene {faltan} preguntas para ti" in tg and "Volver a poner" in tg, tg)
    caso("no usa palabras que no se dicen en el rancho", not PALABRAS.findall(cuerpo(F).lower()))
    toca(F, F.get_by_role("button", name="Deshacer"), 500); t = texto(F) if PREG(F).count() else ""
    caso("«Deshacer» la regresa a su lugar, abierta en su pregunta, y el renglón de «Tus accesos» se va", f"faltan {faltan}" in t and "¿" in t and GUARDADAS(F).count() == 0 and "Quité «" not in cuerpo(F), t[:200])
    toca(F, QUITAR(F, "AgroGestión te pregunta")); F.wait_for_timeout(2600); hora(F)
    caso("lo que quitó es parte de SU acomodo: sube a su renglón de preferencias y al de nadie más", prefs(AGR).get("quitadas") == ["preguntas"] and not prefs(ADM).get("quitadas") and not prefs(CON).get("quitadas"), [prefs(AGR), prefs(ADM), prefs(CON)])
    refresca(F); t = cuerpo(F)
    caso("al volver a abrir la app sigue quitada (ya no sale sola), sin el aviso, y el renglón para volver a ponerla sigue en «Tus accesos»", PREG(F).count() == 0 and "Quité «" not in t and GUARDADAS(F).count() == 1 and PONER(F, "AgroGestión te pregunta").count() == 1, t[:300])
    toca(F, F.locator(".bn-item", has_text="Menú"), 400); hoja = F.locator(".mn-hoja"); th = plano(hoja.inner_text()); foto(F, "12-en-el-menu")
    caso("en el Menú también está: «Quitaste de tu inicio», con su nombre y cuántas preguntas tiene", hoja.get_by_role("region", name="Tarjetas que quitaste de tu inicio").count() == 1 and "AgroGestión te pregunta" in th and f"Tiene {faltan} preguntas para ti" in th, th[:300])
    hoja.locator("input.inp").first.fill("pregun"); F.wait_for_timeout(300); th = plano(hoja.inner_text())
    caso("buscando «pregun» en el menú también sale (y no dice «no hay nada con ese nombre»)", PONER(hoja, "AgroGestión te pregunta").count() == 1 and "No hay nada con ese nombre" not in th, th[:300])
    hoja.locator("input.inp").first.fill("no existe esto"); F.wait_for_timeout(300)
    caso("y buscando otra cosa que no existe, no sale y sí lo dice", PONER(hoja, "AgroGestión te pregunta").count() == 0 and "No hay nada con ese nombre" in plano(hoja.inner_text()))
    hoja.locator("input.inp").first.fill("pregun"); F.wait_for_timeout(300); F.toques = 0
    toca(F, PONER(hoja, "AgroGestión te pregunta"), 700); t = texto(F) if PREG(F).count() else ""
    caso("al tocarla ahí se cierra el menú, queda en su inicio y la tarjeta está otra vez, abierta en su pregunta", F.toques == 1 and F.locator(".mn-hoja").count() == 0 and f"faltan {faltan}" in t and "¿" in t and GUARDADAS(F).count() == 0, t[:200])
    ahora = (len(del_rancho()), len(datos(F)["siembras"]), sum(1 for x in datos(F)["parcelas"] if x.get("hectareas")))
    caso("quitar y volver a poner no contestó, borró ni subió nada del rancho: sólo cambió su acomodo", ahora == antes, (antes, ahora))
    # Lo que quitó lo sigue a sus otros aparatos: la misma cuenta en la computadora.
    turno(F); toca(F, QUITAR(F, "AgroGestión te pregunta")); F.wait_for_timeout(2600); hora(F)
    refresca(D); t = cuerpo(D)
    caso("en su computadora, con la misma cuenta, tampoco sale ya, y ahí también se le ofrece volver a ponerla", PREG(D).count() == 0 and GUARDADAS(D).count() == 1 and D.evaluate("() => document.documentElement.scrollWidth") <= 1280, t[:300])
    PONER(D, "AgroGestión te pregunta").click(); D.wait_for_timeout(2600); hora(D)
    caso("la vuelve a poner desde «Tus accesos» de la computadora: sale otra vez y eso también sube", PREG(D).count() == 1 and GUARDADAS(D).count() == 0 and prefs(AGR).get("quitadas") == [], prefs(AGR))
    refresca(F)
    caso("y en el teléfono vuelve a salir sola: vale lo último que la persona decidió, en el aparato que sea", PREG(F).count() == 1 and GUARDADAS(F).count() == 0, cuerpo(F)[:200])
    # La administración: «Para empezar» también se quita; las preguntas se quitan igual estando plegadas.
    refresca(A); A.evaluate("() => window.scrollTo(0, 0)"); alto = A.evaluate("() => document.documentElement.scrollHeight")
    caso("a la administración le salen las dos, cada una con su ✕ (las preguntas, plegadas en su renglón)", EMPEZAR(A).count() == 1 and QUITAR(A, "Para empezar").count() == 1 and "AgroGestión tiene" in texto(A) and QUITAR(A, "AgroGestión te pregunta").count() == 1, cuerpo(A)[:300])
    toca(A, QUITAR(A, "AgroGestión te pregunta"), 400); tg = plano(GUARDADAS(A).inner_text()) if GUARDADAS(A).count() else ""
    caso("quita las preguntas desde su renglón plegado: «Para empezar» se queda, y el renglón dice cuántas tiene", PREG(A).count() == 0 and EMPEZAR(A).count() == 1 and re.search(r"Tiene \d+ preguntas para ti", tg) and "Para empezar" not in tg, tg)
    toca(A, QUITAR(A, "Para empezar"), 400); t = cuerpo(A); tg = plano(GUARDADAS(A).inner_text()) if GUARDADAS(A).count() else ""
    foto(A, "13-admin-sin-tarjetas", True)
    caso("quita también «Para empezar»: lo dice, deja deshacer, y en «Tus accesos» quedan las dos, en el orden en que salían", EMPEZAR(A).count() == 0 and "Quité «Para empezar» de tu inicio" in t and 0 <= tg.find("Para empezar") < tg.find("AgroGestión te pregunta"), tg)
    caso("y el inicio quedó más corto: sin las dos tarjetas", A.evaluate("() => document.documentElement.scrollHeight") < alto, (alto, A.evaluate("() => document.documentElement.scrollHeight")))
    A.wait_for_timeout(2600); hora(A); refresca(C)
    caso("lo que quitó la administración no se le quitó al contador: a él le siguen saliendo las dos", prefs(ADM).get("quitadas") == ["preguntas", "empezar"] and EMPEZAR(C).count() == 1 and PREG(C).count() == 1 and GUARDADAS(C).count() == 0, [prefs(ADM), prefs(CON)])
    toca(A, PONER(A, "Para empezar"), 600)
    caso("vuelve a poner «Para empezar» con un toque y sale otra vez arriba, con sus pasos; las preguntas siguen quitadas hasta que las ponga", EMPEZAR(A).count() == 1 and "Registra el trabajo de hoy" in plano(EMPEZAR(A).inner_text()) and PREG(A).count() == 0 and PONER(A, "AgroGestión te pregunta").count() == 1 and PONER(A, "Para empezar").count() == 0, cuerpo(A)[:300])
    toca(A, A.locator(".bn-item", has_text="Menú"), 400); toca(A, A.locator(".mn-hoja .acc-link", has_text="Acomodar"), 300)
    toca(A, A.locator(".mn-hoja").get_by_role("button", name="Dejarlo como venía"), 400); toca(A, A.locator(".mn-hoja .acc-link", has_text="Cerrar"), 400)
    caso("«Dejarlo como venía», en Acomodar, regresa también las tarjetas que se quitaron", EMPEZAR(A).count() == 1 and PREG(A).count() == 1 and GUARDADAS(A).count() == 0, cuerpo(A)[:300])

    caso("nada quedó rechazado ni con identificador ocupado en la base", not nube.detalle and not nube.ocupados, [nube.detalle[:3], nube.ocupados[:3]])
    caso("ninguna pantalla tronó", not errs, errs[:2])
    b.close()
print(f"\n{sum(res)}/{len(res)} pasan"); sys.exit(0 if all(res) else 1)

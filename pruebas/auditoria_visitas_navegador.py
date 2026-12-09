"""AUDITORÍA FUNCIONAL · LA VISITA A LOS PUNTOS QUE SEÑALÓ EL SATÉLITE (Luis, 8 dic). Quien va ve a cuántos metros y hacia
dónde está el punto, dice qué ve, toma las fotos guiadas (el teléfono rechaza la borrosa antes de guardar) y guarda; Fito
escribe el diagnóstico. Con cuentas, 390 px, nube de imitación, ubicación de imitación.
Uso:  VITE_SUPABASE_URL=http://localhost:5199 VITE_SUPABASE_ANON_KEY=prueba npx vite --port 5174 &
      python3 pruebas/auditoria_visitas_navegador.py"""
import pathlib, random, sys, tempfile
sys.path.insert(0, str(pathlib.Path(__file__).parent / "apoyo")); import nube_entera as N
from PIL import Image
from playwright.sync_api import sync_playwright
URL = "http://localhost:5174/"; HOY = "2026-12-08"
res = []
def caso(n, ok, det=""): res.append(bool(ok)); print(("PASA  " if ok else "FALLA ") + n + (" — " + str(det)[:700] if det and not ok else ""), flush=True)
ENC = N.cuenta(2, "encargado@prueba.invalid", "ENCARGADO DE PRUEBA", "encargado"); AGR = N.cuenta(5, "agronomo@prueba.invalid", "AGRONOMO DE PRUEBA", "agronomo")
nube = N.Nube([ENC, AGR]); E = {"_espacio": "localhost"}; V = "2026-11-01T00:00:00Z"; t = nube.t
t["ranchos"] = {"r1": {"id": "r1", "nombre": "RANCHO INVENTADO", "datos": E, "actualizado": V}}
t["parcelas"] = {"p1": {"id": "p1", "nombre": "PARCELA UNO", "rancho_id": "r1", "cultivo": "Ajo", "datos": {"hectareas": 9, **E}, "actualizado": V}, "p2": {"id": "p2", "nombre": "PARCELA DOS", "rancho_id": "r1", "cultivo": "Chile", "datos": {"hectareas": 4, **E}, "actualizado": V}, "p3": {"id": "p3", "nombre": "PARCELA TRES", "rancho_id": "r1", "cultivo": "En descanso", "datos": {**E}, "actualizado": V}}
VIS = "ev-visitacampo-aaaa-bbbbbbb"
d = {"parcelaId": "p1", "lectura": {"dia": "2026-12-05"}, "indice": "ndvi", "fotos": 2, "nota": "", "puntos": [{"n": 1, "tipo": "bajo", "lat": 23.0, "lng": -102.9, "valor": 0.45}, {"n": 2, "tipo": "sano", "lat": 23.001, "lng": -102.9, "valor": 0.71}]}
t["eventos"] = {VIS: {"id": VIS, "tipo": "visita_campo", "estado": "vigente", "cuando": "2026-12-07T15:00:00Z", "fecha": "2026-12-07", "datos": {"id": VIS, "tipo": "visita_campo", "estado": "vigente", "cuando": "2026-12-07T15:00:00.000Z", "fecha": "2026-12-07", "capturado": "2026-12-07T15:00:00.000Z", "quien": {"id": AGR["id"], "nombre": "AGRONOMO DE PRUEBA", "rol": "agronomo"}, "origen": None, "relacion": None, "datos": d, **E}, "actualizado": V}}
F = pathlib.Path(tempfile.mkdtemp())
Image.new("RGB", (400, 300), (110, 140, 90)).save(F / "borrosa.jpg", quality=90)
random.seed(1); im = Image.new("RGB", (400, 300)); im.putdata([(random.randint(40, 220), random.randint(60, 230), random.randint(30, 200)) for _ in range(400 * 300)]); im.save(F / "buena.jpg", quality=90)
ir = lambda pg, p: (pg.evaluate("p => window.__agroIr(p)", "home"), pg.wait_for_timeout(250), pg.evaluate("p => window.__agroIr(p)", p), pg.wait_for_timeout(900))
muestras = lambda: [(r.get("datos") or {}).get("datos") or {} for r in t.get("eventos", {}).values() if r.get("tipo") == "muestra_campo"]
def cierra_tutorial(pg):
    if pg.locator(".card.tutorial").count(): pg.locator(".card.tutorial").get_by_role("button", name="Ocultar las ayudas").click(); pg.wait_for_timeout(300)

with sync_playwright() as p:
    b = p.chromium.launch(); errs = []
    pedidos_ia = []
    def ia(route):
        import json as _j
        pedidos_ia.append(_j.loads(route.request.post_data or "{}"))
        route.fulfill(status=200, content_type="application/json", headers={"Access-Control-Allow-Origin": "*"}, body=_j.dumps({"ok": True, "fuente": "ia", "loQueSeVe": "Hojas amarillas desde la punta, sin manchas.", "posibles": [{"que": "Falta de agua", "porque": "amarillo parejo desde la punta", "confianza": "media"}], "queRevisar": ["Revisar el goteo de esa orilla"], "avisos": [], "uso": {"modelo": "claude-haiku-5-5", "microusd": 900}}))
    pedidos_op = []
    def opinion(route):
        import json as _j
        pedidos_op.append(_j.loads(route.request.post_data or "{}"))
        route.fulfill(status=200, content_type="application/json", headers={"Access-Control-Allow-Origin": "*"}, body=_j.dumps({"ok": True, "resumen": "Se vieron manchas en la hoja en una revisión de rutina.", "recomendaciones": [
            {"que": "Revisar el envés de las hojas con manchas", "fundamento": "Las manchas pueden ser de hongo o de quemadura; hay que verlas de cerca.", "basadoEn": ["revisión del 2026-12-08: manchas en la hoja", "foto 1"], "confianza": "media", "falta": ["análisis de agua"]},
            {"que": "Valorar un fungicida preventivo", "fundamento": "No hay aplicaciones registradas en el mes.", "basadoEn": ["sin aplicaciones registradas"], "confianza": "baja", "falta": []}],
            "revisar": ["Foto de la raíz"], "avisos": [], "uso": {"modelo": "claude-haiku-5-5", "microusd": 900}}))
    def aparato(cuenta, donde):
        ctx = b.new_context(viewport={"width": 390, "height": 820}, timezone_id="America/Mexico_City", service_workers="block", geolocation=donde, permissions=["geolocation"])
        ctx.route("**/*", lambda r: r.continue_() if "localhost" in r.request.url else r.abort()); ctx.route(N.NUBE + "/**", nube); ctx.route(N.NUBE + "/functions/v1/leer-papel", ia); ctx.route(N.NUBE + "/functions/v1/opinion-agronomica", opinion)
        pg = ctx.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.clock.install(time=f"{HOY}T10:00:00-06:00"); pg.goto(URL); pg.wait_for_timeout(1500)
        pg.get_by_placeholder("Tu correo o tu PIN").fill(cuenta["correo"]); pg.get_by_placeholder("Contraseña", exact=True).fill("contrasena-larga-1"); pg.get_by_role("button", name="Entrar").click()
        for _ in range(30):
            pg.wait_for_timeout(300)
            if pg.locator(".login-bg").count() == 0: break
        pg.wait_for_timeout(3000); return pg

    B = aparato(ENC, {"latitude": 22.9991, "longitude": -102.9}); ir(B, "visitas"); cierra_tutorial(B)
    caso("la visita sale en la lista: falta ir", "Falta ir" in B.get_by_role("button", name="Visita a PARCELA UNO").inner_text())
    B.get_by_role("button", name="Visita a PARCELA UNO").click(); B.wait_for_timeout(400)
    B.locator('[aria-label="Punto 1"]').get_by_role("button", name="Ir a este punto").click(); B.wait_for_timeout(1500)
    tx = B.locator('[aria-label="Cómo llegar"]').inner_text()
    caso("dice a cuántos metros y hacia dónde está el punto", "A 100 m hacia el norte" in tx, tx)
    B.get_by_role("button", name="Guardar este punto").click(); B.wait_for_timeout(300)
    caso("sin fotos no se guarda, y lo dice", "Falta al menos una foto" in B.locator("[role=alert]").inner_text() and not muestras())
    caso("la primera foto que pide es la planta completa", "La planta completa, a un paso de distancia" in B.locator("body").inner_text())
    B.get_by_label("Tomar foto de la planta").set_input_files(str(F / "borrosa.jpg")); B.wait_for_timeout(1500)
    caso("una foto borrosa la rechaza el teléfono antes de guardar, y dice qué hacer", "borrosa" in B.locator("[role=alert]").inner_text() and "Fotos (0 de 2)" in B.locator("body").inner_text(), B.locator("[role=alert]").inner_text())
    B.get_by_label("Tomar foto de la planta").set_input_files(str(F / "buena.jpg")); B.wait_for_timeout(1500)
    caso("la buena entra, y pide la siguiente: la base y el cuello", "Fotos (1 de 2)" in B.locator("body").inner_text() and "La base y el cuello" in B.locator("body").inner_text())
    B.get_by_role("button", name="Guardar este punto").click(); B.wait_for_timeout(300)
    caso("sin decir qué se vio no se guarda", "Falta decir qué se vio" in B.locator("[role=alert]").inner_text())
    B.locator("label", has_text="Hojas amarillas").locator("input").check(); B.get_by_role("button", name="Guardar este punto").click(); B.wait_for_timeout(1500)
    m = muestras()
    caso("guardado: lo que vio, la foto aparte y dónde estaba el teléfono", len(m) == 1 and m[0].get("vio") == ["amarillas"] and str(m[0]["fotos"][0]).startswith("archivo:") and abs(m[0]["donde"]["lat"] - 22.9991) < 1e-6, m)
    caso("y el punto queda listo, la visita sigue esperando el otro", B.locator('[aria-label="Punto 1"]').inner_text().count("listo") == 1 and B.locator('[aria-label="Punto 2"]').get_by_role("button", name="Ir a este punto").count() == 1)
    caso("el encargado no escribe diagnósticos", B.get_by_label("Escribir el diagnóstico").count() == 0)

    G = aparato(AGR, {"latitude": 23.0, "longitude": -102.9}); ir(G, "visitas"); cierra_tutorial(G)
    G.get_by_role("button", name="Visita a PARCELA UNO").click(); G.wait_for_timeout(400)
    caso("Fito ve lo que trajeron: quién, qué vio y a cuántos metros del punto", "ENCARGADO DE PRUEBA" in G.locator('[aria-label="Punto 1"]').inner_text() and "Hojas amarillas" in G.locator('[aria-label="Punto 1"]').inner_text() and "a 100 m del punto" in G.locator('[aria-label="Punto 1"]').inner_text())
    caso("el encargado no tenía con qué pedir a la IA; el agrónomo sí, y dice cuánto cuesta", G.get_by_role("button", name="Pedir sugerencia a la IA (menos de un centavo de dólar)").count() == 1)
    G.get_by_role("button", name="Pedir sugerencia a la IA (menos de un centavo de dólar)").click(); G.wait_for_timeout(2500)
    su = G.locator('[aria-label="Sugerencia de la IA"]')
    caso("la IA contesta como hipótesis, no diagnóstico, con qué revisar", su.count() == 1 and "hipótesis, no diagnóstico" in su.inner_text() and "Falta de agua" in su.inner_text() and "Revisar el goteo" in su.inner_text(), su.inner_text() if su.count() else "")
    caso("se le mandó la foto como planta, con el cultivo, sólo una vez", len(pedidos_ia) == 1 and pedidos_ia[0].get("tipo") == "planta" and pedidos_ia[0].get("operacion") == "planta" and pedidos_ia[0].get("pistaEmisor") == "Ajo" and len(pedidos_ia[0].get("imagenBase64", "")) > 1000, [{k: (v if k != "imagenBase64" else len(v)) for k, v in x.items()} for x in pedidos_ia])
    caso("y ya no ofrece volver a pagar por la misma foto", G.get_by_role("button", name="Pedir sugerencia a la IA (menos de un centavo de dólar)").count() == 0)
    G.get_by_label("Escribir el diagnóstico").fill("Falta de riego en la orilla; revisar goteo"); G.get_by_role("button", name="Guardar diagnóstico").click(); G.wait_for_timeout(1000)
    caso("su diagnóstico queda con su nombre", "Falta de riego en la orilla" in G.locator('[aria-label="Diagnóstico"]').inner_text() and "AGRONOMO DE PRUEBA" in G.locator('[aria-label="Diagnóstico"]').inner_text())
    # ── EL RECORRIDO DE RUTINA (9 dic): a dónde ir hoy y por qué, fotos guiadas, y la ficha de la parcela ──
    de_tipo = lambda tp: [(r.get("datos") or {}).get("datos") or {} for r in t.get("eventos", {}).values() if r.get("tipo") == tp]
    ir(B, "visitas"); cierra_tutorial(B); rec = B.locator('[aria-label="Recorrido de hoy"]'); tx = rec.inner_text()
    caso("el recorrido de hoy pone primero donde el satélite pidió ver y luego lo que nunca se ha revisado, con su porqué", tx.index("PARCELA UNO") < tx.index("PARCELA DOS") and "El satélite señaló 1 punto por ver" in tx and "No tiene ninguna revisión registrada" in tx, tx)
    caso("la parcela en descanso no se manda a revisar, y el orden se dice que es una propuesta", "PARCELA TRES" not in tx and "El orden es una propuesta" in tx and "provisional" in tx, tx)
    B.locator('[aria-label="Revisar PARCELA DOS"]').get_by_role("button", name="Empezar la revisión").click(); B.wait_for_timeout(900)
    tx = B.locator("body").inner_text()
    caso("empezar abre de una vez la revisión con la foto que toca, sin pedir llegar a un punto", "Revisión · PARCELA DOS" in tx and "El cultivo visto desde la orilla" in tx and "Fotos (0 de 4)" in tx and B.locator('[aria-label="Cómo llegar"]').count() == 0, tx[:500])
    B.get_by_role("button", name="Guardar la revisión").click(); B.wait_for_timeout(300)
    caso("sin foto no se guarda la revisión", "Falta al menos una foto" in B.locator("body").inner_text())
    B.get_by_label("Tomar foto de la planta").set_input_files(str(F / "borrosa.jpg")); B.wait_for_timeout(1500)
    caso("la foto borrosa también se rechaza en la rutina", "Tómala otra vez" in B.locator("body").inner_text())
    B.get_by_label("Tomar foto de la planta").set_input_files(str(F / "buena.jpg")); B.wait_for_timeout(1500)
    caso("con la primera foto pide la siguiente de la guía", "Fotos (1 de 4)" in B.locator("body").inner_text() and "Una planta completa" in B.locator("body").inner_text())
    B.get_by_label("Tipo de suelo").select_option("arcilloso"); B.locator("label", has_text="Manchas en la hoja").locator("input").check()
    B.get_by_role("button", name="Guardar la revisión").click(); B.wait_for_timeout(2500)
    rut = [m for m in muestras() if m.get("visitaId") == f"visita_campo-rutina-p2-{HOY}"]; fichas = de_tipo("parcela_ficha"); tx = B.locator('[aria-label="Recorrido de hoy"]').inner_text()
    caso("la revisión sube con sus fotos fuera del registro, lo que se vio y la ubicación, en la visita de rutina de esa parcela de hoy", len(rut) == 1 and rut[0]["vio"] == ["manchas"] and str(rut[0]["fotos"][0]).startswith("archivo:") and rut[0].get("donde"), rut[:1])
    caso("y lo que se dijo del suelo queda en la ficha de la parcela", len(fichas) == 1 and fichas[0]["parcelaId"] == "p2" and fichas[0]["suelo"] == "arcilloso", fichas)
    caso("regresa al recorrido y la parcela ya no está entre las que tocan", "PARCELA DOS" not in tx and "2 revisadas hoy" in tx, tx)
    caso("como se vio algo raro, la revisión queda esperando al agrónomo en la lista", B.get_by_role("button", name="Revisión de PARCELA DOS").count() == 1 and "Falta el diagnóstico" in B.get_by_role("button", name="Revisión de PARCELA DOS").inner_text())
    caso("el encargado no tiene lo de la IA", B.get_by_role("button", name="Lo que recomienda la IA").count() == 0)
    # ── LO QUE RECOMIENDA LA IA: el expediente se manda cuando el agrónomo lo toca, y él decide una por una ──
    B.wait_for_timeout(2500); G = aparato(AGR, {"latitude": 23.0, "longitude": -102.9}); ir(G, "visitas"); cierra_tutorial(G)   # otro teléfono del agrónomo: baja lo que subió el encargado
    G.get_by_role("button", name="Lo que recomienda la IA").click(); G.wait_for_timeout(700)
    ex = G.locator('[aria-label="Expediente de PARCELA DOS"]'); tx = ex.inner_text() if ex.count() else G.locator("body").inner_text()
    caso("el agrónomo ve el expediente de la semana de la parcela revisada, con lo que le falta", ex.count() == 1 and "1 revisión · 1 foto" in tx and "No hay análisis de suelo." in tx and "Mandar a la IA (menos de un centavo de dólar)" in tx, tx)
    caso("abrir la pantalla no mandó nada a la IA", len(pedidos_op) == 0)
    ex.get_by_role("button", name="Ver lo que se manda").click(); G.wait_for_timeout(300); viaja = ex.get_by_label("Lo que viaja").inner_text()
    caso("lo que viaja se puede leer antes: la revisión, el suelo dicho, lo que falta, y ningún nombre de persona", "Manchas en la hoja" in viaja and "Suelo: Arcilloso (barro)" in viaja and "LO QUE FALTA (no lo supongas)" in viaja and "ENCARGADO DE PRUEBA" not in viaja and "AGRONOMO" not in viaja, viaja)
    ex.get_by_role("button", name="Mandar a la IA (menos de un centavo de dólar)").click(); G.wait_for_timeout(3500)
    caso("al tocarlo viaja UNA vez: el expediente en texto y la foto achicada", len(pedidos_op) == 1 and "PARCELA: PARCELA DOS" in pedidos_op[0].get("expediente", "") and len(pedidos_op[0].get("fotos") or []) == 1 and pedidos_op[0]["fotos"][0]["tipoMedio"] == "image/jpeg" and pedidos_op[0].get("origen") == "p2:2026-12-07", [k for k in (pedidos_op[0] if pedidos_op else {})])
    card = G.locator('[aria-label="Recomendaciones para PARCELA DOS"]'); tx = card.inner_text() if card.count() else ""
    caso("lo que contestó queda como propuestas con su porqué, en qué se basa, su confianza y lo que le faltó", "Revisar el envés de las hojas con manchas" in tx and "Por qué: Las manchas pueden ser" in tx and "Se basa en: revisión del 2026-12-08" in tx and "Confianza media. Le faltó: análisis de agua." in tx and "Para el próximo recorrido pide: Foto de la raíz" in tx, tx)
    recs = de_tipo("recomendacion_ia")
    caso("y subió como recomendación de la IA, con qué se le mandó; no como diagnóstico", len(recs) == 1 and recs[0]["parcelaId"] == "p2" and recs[0]["conQue"]["revisiones"] == 1 and recs[0]["conQue"]["fotos"] == 1 and len(de_tipo("diagnostico_campo")) == 1, recs[:1])
    card.locator('[aria-label="Propuesta 1"]').get_by_role("button", name="Tomarla como viene").click(); G.wait_for_timeout(600)
    card.locator('[aria-label="Propuesta 2"]').get_by_role("button", name="Modificarla").click(); G.wait_for_timeout(300)
    G.get_by_label("Cómo queda").fill(""); G.get_by_role("button", name="Guardar", exact=True).click(); G.wait_for_timeout(300)
    caso("modificar sin decir cómo queda no se guarda", "Falta escribir cómo queda" in G.locator("body").inner_text())
    G.get_by_label("Cómo queda").fill("No aplicar todavía: primero ver el envés y decidir el jueves"); G.get_by_role("button", name="Guardar", exact=True).click(); G.wait_for_timeout(1500)
    tx = card.inner_text(); revs = sorted(de_tipo("revision_recomendacion"), key=lambda r: r["n"])
    caso("cada propuesta queda con lo que decidió el agrónomo, a su nombre", "Tomada como viene" in tx and "Modificada: No aplicar todavía: primero ver el envés" in tx and tx.count("AGRONOMO DE PRUEBA") >= 2, tx)
    caso("las dos decisiones subieron como hechos aparte", [r["decision"] for r in revs] == ["aceptada", "modificada"] and revs[1]["dice"].startswith("No aplicar todavía"), revs)
    caso("decidir no creó nada solo: ni aplicaciones, ni tareas, ni indicaciones", not t.get("aplicaciones") and not t.get("tareas") and not t.get("indicaciones"), [len(t.get(k) or {}) for k in ("aplicaciones", "tareas", "indicaciones")])
    caso("y no se volvió a llamar a la IA por revisar", len(pedidos_op) == 1)
    caso("ningún identificador ocupado", not nube.ocupados, nube.ocupados[:2])
    caso("sin errores de la página", not errs, errs[:3])
    b.close()

print(f"\n{sum(res)} de {len(res)}"); sys.exit(0 if all(res) else 1)

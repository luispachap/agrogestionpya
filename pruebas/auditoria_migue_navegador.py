"""AUDITORÍA FUNCIONAL · LO QUE PIDIÓ MIGUE AL EMPEZAR A USARLA (22 dic): la bodega y las vacaciones en los pinceles de la
tabla por cortes; una parcela que ya no se renta y una persona que ya no trabaja aquí salen de las listas sin perder su
historia; nombre completo y correo en la ficha; y el pagaré de un préstamo. Cuentas, 390 px, nube de imitación, datos
inventados.
Uso:  VITE_SUPABASE_URL=http://localhost:5199 VITE_SUPABASE_ANON_KEY=prueba npx vite --port 5174 &
      python3 pruebas/auditoria_migue_navegador.py"""
import sys as _sys, pathlib as _pl; _sys.path.insert(0, str(_pl.Path(__file__).parent / "apoyo")); import dialogos as _preguntas
import datetime, os, pathlib, re, sys
import nube_entera as N
from playwright.sync_api import sync_playwright
URL = os.environ.get("URL", "http://localhost:5174/"); HOY = "2026-11-19"; FOTOS = os.environ.get("FOTOS")
MOTIVO = "motivo de prueba"
res = []
def caso(n, ok, det=""): res.append(bool(ok)); print(("PASA  " if ok else "FALLA ") + n + (" — " + str(det)[:900] if det and not ok else ""), flush=True)
plano = lambda t: t.replace("\n", " | ")
ADM = N.cuenta(1, "admin@prueba.invalid", "ADMIN DE PRUEBA", "superadmin")
nube = N.Nube([ADM]); E = {"_espacio": "localhost"}; V = "2026-11-01T00:00:00Z"; t = nube.t
t["ranchos"] = {"r1": {"id": "r1", "nombre": "RANCHO INVENTADO", "datos": E, "actualizado": V}}
t["parcelas"] = {p: {"id": p, "nombre": n, "rancho_id": "r1", "datos": {"hectareas": 2, "cultivo": "Ajo", **E}, "actualizado": V} for p, n in (("p1", "PARCELA UNO"), ("p2", "PARCELA RENTADA"))}
t["cultivos"] = {"c1": {"id": "c1", "nombre": "Ajo", "datos": E, "actualizado": V}}
H = [{"desde": "2026-01-01", "sueldo_dia": 400, "anterior": 400}]
t["trabajadores"] = {i: {"id": i, "nombre": n, "pin": pin, "datos": {"categoria": "jornalero", "sueldo_dia": 400, "historialSueldo": H, **E}, "actualizado": V} for i, n, pin in (("t-ana", "ANA INVENTADA", "4101"), ("t-beto", "BETO INVENTADO", "4102"), ("t-caro", "CARO INVENTADA", "4103"))}
# Lo que ya se había hecho en la parcela rentada y por quien ya no está: tiene que seguir contando.
t["actividades"] = {"a1": {"id": "a1", "parcela_id": "p2", "fecha": "2026-11-10", "tipo": "Deshierbe", "datos": {"registradoPor": {"tipo": "planta", "id": "t-beto"}, "horas_trab": 8, "insumos": [], "costoMO": 400, "costoMaq": 0, "costoInsumos": 0, "costoTotal": 400, **E}, "actualizado": V}}
t["titulares"] = {i: {"id": i, "nombre": n, "datos": E, "actualizado": V} for i, n in (("t1763000000001aaa", "PAPÁ INVENTADO"), ("t1763000000002bbb", "HIJO INVENTADO"))}
t["prestamos"] = {"pr1763000000000ab12cd": {"id": "pr1763000000000ab12cd", "trabajador_id": "t-ana", "monto": 3000, "abonado": 500, "estado": "activo", "fecha": "2026-11-05", "datos": {"motivo": "Préstamo de prueba", **E}, "actualizado": V}}
ir = lambda pg, p: (pg.evaluate("p => window.__agroIr(p)", "home"), pg.wait_for_timeout(250), pg.evaluate("p => window.__agroIr(p)", p), pg.wait_for_timeout(700))
cuerpo = lambda pg: plano(pg.locator("body").inner_text())
datos = lambda pg: pg.evaluate("() => window.__agroDatos")
evs = lambda pg, tipo: [e for e in datos(pg)["eventos"] if e["tipo"] == tipo]
COLA = "() => JSON.parse(localStorage.getItem('agro_cola_v8:localhost') || '[]').length"
def subio(pg, seg=40):
    for _ in range(seg * 2):
        pg.wait_for_timeout(500)
        if pg.evaluate(COLA) == 0: return True
    return False

with sync_playwright() as p:
    b = p.chromium.launch(); errs = []
    reloj = {"ms": None}
    def tic(): reloj["ms"] += 40; return datetime.datetime.fromtimestamp(reloj["ms"] / 1000, datetime.timezone.utc)
    nube.reloj = lambda: tic() if reloj["ms"] else datetime.datetime.now(datetime.timezone.utc)
    def hora(pg): reloj["ms"] = max(reloj["ms"] or 0, pg.evaluate("() => Date.now()"))
    def dialogo(d): d.accept(MOTIVO) if d.type == "prompt" else d.accept()
    def aparato(cuenta, hh="18:00", ancho=390):
        ctx = b.new_context(viewport={"width": ancho, "height": 820}, timezone_id="America/Mexico_City", service_workers="block")
        ctx.route("**/*", lambda r: r.continue_() if "localhost" in r.request.url else r.abort()); ctx.route(N.NUBE + "/**", nube)
        pg = ctx.new_page(); pg.on("pageerror", lambda e: errs.append(str(e) + " @ " + (e.stack or "")[:400])); pg.on("dialog", dialogo); _preguntas.conectar(pg, dialogo)
        pg.clock.install(time=f"{HOY}T{hh}:00-06:00"); pg.goto(URL); pg.wait_for_selector("#root > *", state="attached"); pg.wait_for_timeout(1500); hora(pg)
        pg.get_by_placeholder("Tu correo o tu PIN").fill(cuenta["correo"]); pg.get_by_placeholder("Contraseña", exact=True).fill("contrasena-larga-1"); pg.get_by_role("button", name="Entrar").click()
        for _ in range(30):
            pg.wait_for_timeout(300)
            if pg.locator(".login-bg").count() == 0: break
        pg.wait_for_timeout(2500); hora(pg); return pg
    def tabla(pg): ir(pg, "eldia"); pg.get_by_role("button", name="Por cortes").click(); pg.wait_for_timeout(600)
    celda = lambda pg, nom, corte: pg.get_by_label(re.compile(f"{nom}, {corte}:")).first.get_attribute("aria-label")
    opciones = lambda pg, etiqueta: pg.get_by_label(etiqueta).first.locator("option").all_inner_texts()

    A = aparato(ADM)
    costo_p2 = lambda: round(sum(a.get("costoTotal") or 0 for a in datos(A).get("actividadesContables", []) if a.get("parcelaId") == "p2"), 2)
    antes = costo_p2()
    # ══ 1 · La parcela que ya no se renta ══
    ir(A, "parcelas"); A.get_by_text("PARCELA RENTADA").first.click(); A.wait_for_timeout(400)
    A.get_by_label("Ya no se trabaja PARCELA RENTADA").scroll_into_view_if_needed(); A.get_by_label("Ya no se trabaja PARCELA RENTADA").click(); A.wait_for_timeout(700)
    p2 = [x for x in datos(A)["parcelas"] if x["id"] == "p2"][0]
    caso("«Ya no se trabaja»: la parcela queda marcada con su porqué, quién y cuándo, y no se borra", p2.get("activo") is False and p2.get("fuera", {}).get("motivo") == MOTIVO and p2["fuera"].get("por") == "ADMIN DE PRUEBA" and p2.get("hectareas") == 2, p2)
    ya = A.get_by_label("Parcelas que ya no se trabajan")
    caso("queda al final de la pantalla, en «Ya no se trabajan», con botón para regresarla", ya.count() == 1 and "PARCELA RENTADA" in ya.inner_text() and A.get_by_label("Volver a trabajar PARCELA RENTADA").count() == 1, cuerpo(A)[-500:])
    caso("lo que ya se había gastado en ella sigue contando igual", antes == 400 and costo_p2() == 400, [antes, costo_p2()])
    # ══ 2 · La persona que ya no trabaja aquí, y la ficha con nombre completo y correo ══
    ir(A, "equipo"); A.get_by_label("BETO INVENTADO ya no trabaja aquí").click(); A.wait_for_timeout(700)
    beto = [x for x in datos(A)["trabajadores"] if x["id"] == "t-beto"][0]
    caso("«Ya no trabaja aquí»: la persona queda marcada y no se borra", beto.get("activo") is False and beto.get("fuera", {}).get("desde") == HOY and beto.get("sueldo_dia") == 400, beto)
    fuera = A.get_by_label("Personas que ya no trabajan aquí")
    caso("sale aparte, en «Ya no trabajan aquí», con «Volvió»", fuera.count() == 1 and "BETO INVENTADO" in fuera.inner_text() and A.get_by_label("BETO INVENTADO volvió a trabajar aquí").count() == 1)
    A.get_by_label("Editar la ficha de ANA INVENTADA").click(); A.wait_for_timeout(400)
    campo = lambda rotulo: A.locator(".form-group", has=A.locator("label", has_text=rotulo)).locator("input").first
    campo("Nombre completo").fill("ANA INVENTADA DE PRUEBA LÓPEZ"); campo("Correo").fill("ana@prueba.invalid")
    A.get_by_role("button", name=re.compile("^Guardar")).first.click(); A.wait_for_timeout(600)
    ana = [x for x in datos(A)["trabajadores"] if x["id"] == "t-ana"][0]
    caso("la ficha guarda nombre completo y correo, y se ven en su renglón", ana.get("nombreCompleto") == "ANA INVENTADA DE PRUEBA LÓPEZ" and ana.get("correo") == "ana@prueba.invalid" and "ana@prueba.invalid" in cuerpo(A), ana)
    # ══ 3 · La tabla del día: ni la parcela ni la persona que ya no están; la bodega y las vacaciones como pincel ══
    tabla(A)
    ops = opciones(A, "Parcela del pincel nuevo")
    caso("en el pincel ya no sale la parcela que no se renta, y sí la bodega (del cultivo y general)", "PARCELA RENTADA" not in ops and "PARCELA UNO" in ops and "Bodega · Ajo" in ops and any("general" in o for o in ops), ops)
    quienes = opciones(A, "Agregar a alguien a este día")
    caso("ni la persona que ya no trabaja aquí entre la gente para agregar", not any("BETO" in o for o in quienes) and any("ANA" in o for o in quienes), quienes)
    A.get_by_label("Poner a todos en la tabla").click(); A.wait_for_timeout(400)
    A.get_by_label("Parcela del pincel nuevo").select_option(label="Bodega · Ajo"); A.wait_for_timeout(200)
    acts = opciones(A, "Actividad del pincel nuevo")
    caso("con la bodega se ofrecen también las actividades de bodega", "Empaque" in acts or "Seleccionar semilla" in acts, acts)
    act = "Empaque" if "Empaque" in acts else acts[1]
    A.get_by_label("Actividad del pincel nuevo").select_option(label=act); A.get_by_role("button", name="+ Pincel nuevo").click(); A.wait_for_timeout(300)
    for c in ("7–10", "10–13", "14–17"): A.get_by_label(re.compile(f"ANA INVENTADA, {c}")).click(); A.wait_for_timeout(250)
    asig = [e for e in evs(A, "asignacion") if e["datos"].get("bodega")]
    caso("pintar a Ana en la bodega: tres asignaciones a la BODEGA del ajo, sin parcela", len(asig) == 3 and all(e["datos"]["bodega"] == "Ajo" and e["datos"]["parcelaId"] is None for e in asig) and f"{act} en Bodega · Ajo" in celda(A, "ANA INVENTADA", "10–13"), [e["datos"] for e in asig] + [celda(A, "ANA INVENTADA", "10–13")])
    A.get_by_role("button", name=re.compile("Ponerle entrada y salida por lo pintado")).first.click(); A.wait_for_timeout(600)
    A.get_by_role("button", name=re.compile("La comida")).click(); A.wait_for_timeout(500)
    bod = [a for a in datos(A).get("actividadesContables", []) if a.get("esBodega") and a.get("fecha") == HOY]
    caso("su día ($400) llega al costo como trabajo de bodega del ajo, no a una parcela ni «por aclarar»", len(bod) == 1 and bod[0].get("cultivoBodega") == "Ajo" and not bod[0].get("parcelaId") and 350 <= bod[0].get("costoMO", 0) <= 400, bod)
    # Vacaciones
    A.get_by_label("Pincel Vacaciones").click(); A.wait_for_timeout(200)
    A.get_by_label("Pintar a todos en 7–10").click(); A.wait_for_timeout(300)
    caso("las vacaciones no se pintan a todos de un toque: se dice que es persona por persona", len(evs(A, "ausencia")) == 0 and "persona por persona" in cuerpo(A), cuerpo(A)[-400:])
    A.get_by_label("Pintar el día de CARO INVENTADA").click(); A.wait_for_timeout(500)
    aus = evs(A, "ausencia")
    caso("tocar el nombre con el pincel de vacaciones deja UNA ausencia de vacaciones de ese día, pagada y autorizada por quien la puso", len(aus) == 1 and aus[0]["datos"]["clase"] == "vacaciones" and aus[0]["datos"]["paga"] is True and aus[0]["fecha"] == HOY and aus[0]["datos"]["autorizo"] == "ADMIN DE PRUEBA", [e["datos"] for e in aus])
    caso("su renglón dice Vacaciones", A.get_by_label("CARO INVENTADA: Vacaciones").count() == 1)
    A.get_by_label("Pintar el día de CARO INVENTADA").click(); A.wait_for_timeout(400)
    caso("otro toque no la repite", len(evs(A, "ausencia")) == 1 and "ya tiene vacaciones" in cuerpo(A), cuerpo(A)[-300:])
    A.get_by_label("Pintar el día de ANA INVENTADA").click(); A.wait_for_timeout(400)
    caso("a quien ya tiene trabajo pintado no se le ponen vacaciones encima", len(evs(A, "ausencia")) == 1 and "tiene trabajo pintado" in cuerpo(A), cuerpo(A)[-300:])
    A.get_by_label(re.compile(f"Pincel {act} en Bodega")).click(); A.wait_for_timeout(200)
    antes_asig = len(evs(A, "asignacion")); A.get_by_label("Pintar a todos en 7–10").click(); A.wait_for_timeout(400)
    caso("pintar a todos no le pinta trabajo a quien está de vacaciones", not any("t-caro" in e["datos"]["trabajadorIds"] for e in evs(A, "asignacion")), [e["datos"]["trabajadorIds"] for e in evs(A, "asignacion")][antes_asig:])
    ir(A, "nomina"); A.wait_for_timeout(600); tn = cuerpo(A)
    caso("en Pagos a Caro le corresponde su día de vacaciones ($400) y a Ana su día en la bodega ($400)", re.search(r"CARO INVENTADA \| [^|]+ \| \$400 \|", tn) is not None and re.search(r"ANA INVENTADA[^|]* \| [^|]+ \| \$400 \|", tn) is not None, tn[200:1400])
    tabla(A); A.get_by_label("Quitarle a CARO INVENTADA lo de vacaciones").click(); A.wait_for_timeout(600)
    aus = evs(A, "ausencia")
    caso("«quitar» no borra: la ausencia queda cancelada con su porqué, y el renglón vuelve a sus celdas", len(aus) == 1 and aus[0].get("estado") == "cancelado" and A.get_by_label("CARO INVENTADA: Vacaciones").count() == 0 and "sin pintar" in celda(A, "CARO INVENTADA", "7–10"), [(e.get("estado"), e.get("cancelacion") or e.get("motivo")) for e in aus])
    # ══ 4 · El pagaré ══
    ir(A, "personal"); A.get_by_role("button", name=re.compile("Préstamos", re.I)).first.click(); A.wait_for_timeout(500)
    A.get_by_label("Pagaré del préstamo de ANA INVENTADA").click(); A.wait_for_timeout(300)
    caso("el pagaré ya trae a la orden de quién (el primer titular de Socios) y el lugar de siempre", A.get_by_label("A la orden de").input_value() == "PAPÁ INVENTADO" and A.get_by_label("Lugar del pagaré").input_value() == "Palmira, Fresnillo, Zacatecas", [A.get_by_label("A la orden de").input_value(), A.get_by_label("Lugar del pagaré").input_value()])
    A.get_by_role("button", name="HIJO INVENTADO").click()
    caso("con un toque se cambia a otro titular", A.get_by_label("A la orden de").input_value() == "HIJO INVENTADO")
    if FOTOS: A.get_by_label("Datos del pagaré").screenshot(path=f"{FOTOS}/pagare-datos.png")
    A.get_by_label("A la orden de").fill(""); A.get_by_role("button", name="Ver el pagaré").click(); A.wait_for_timeout(300)
    caso("el pagaré no se hace sin decir a la orden de quién", "a la orden de quién" in cuerpo(A) and A.get_by_label("Pagaré para firmar").count() == 0, cuerpo(A)[-300:])
    A.get_by_label("A la orden de").fill("RANCHO DE PRUEBA"); A.get_by_label("Lugar del pagaré").fill("Pueblo Inventado, Zacatecas")
    A.get_by_role("button", name="Ver el pagaré").click(); A.wait_for_timeout(500)
    hoja = A.get_by_label("Pagaré para firmar"); th = plano(hoja.inner_text()) if hoja.count() else ""
    caso("el pagaré sale con el nombre completo de la ficha, el importe en número y en letra, a la orden de quién, el lugar y «a la vista»", "ANA INVENTADA DE PRUEBA LÓPEZ" in th and "$3,000" in th and "TRES MIL PESOS 00/100 M.N." in th and "a la orden de RANCHO DE PRUEBA" in th and "Pueblo Inventado, Zacatecas" in th and "a la vista" in th and "19 de noviembre de 2026" in th, th)
    caso("lo del abono y lo ya abonado va aparte, como control interno, no dentro del texto del pagaré", "Control interno (no es parte del pagaré)" in th and "abonado a hoy $500" in th and "abon" not in A.get_by_label("Texto del pagaré").inner_text().lower(), th[-400:])
    desborda = A.evaluate("() => { const h = document.querySelector('.hoja-capa'); return h.scrollWidth - h.clientWidth; }")
    caso("la hoja del pagaré cabe en el teléfono sin deslizar de lado", desborda <= 1, desborda)
    A.get_by_role("button", name="‹ Regresar").click(); A.wait_for_timeout(300)
    pr = [x for x in datos(A)["prestamos"] if x["id"].startswith("pr1763")][0]
    caso("hacer el pagaré no cambia el préstamo ni crea ningún registro", pr.get("monto") == 3000 and pr.get("abonado") == 500 and A.evaluate(COLA) == 0, [pr, A.evaluate(COLA)])
    A.reload(); A.wait_for_selector("#root > *", state="attached"); A.wait_for_timeout(3500); ir(A, "personal"); A.get_by_role("button", name=re.compile("Préstamos", re.I)).first.click(); A.wait_for_timeout(400)
    A.get_by_label("Pagaré del préstamo de ANA INVENTADA").click(); A.wait_for_timeout(300)
    caso("el siguiente empieza otra vez con el de siempre, y lo escrito a mano (la sociedad) queda de botón", A.get_by_label("A la orden de").input_value() == "PAPÁ INVENTADO" and A.get_by_role("button", name="RANCHO DE PRUEBA").count() == 1 and A.get_by_label("Lugar del pagaré").input_value() == "Palmira, Fresnillo, Zacatecas")
    # ══ 5 · Regresa la parcela; y todo subió ══
    ir(A, "parcelas"); A.get_by_label("Volver a trabajar PARCELA RENTADA").click(); A.wait_for_timeout(500)
    p2 = [x for x in datos(A)["parcelas"] if x["id"] == "p2"][0]
    caso("«Volver a trabajarla» la regresa a las listas y deja dicho que estuvo fuera", p2.get("activo") is True and len(p2.get("fueraAntes", [])) == 1 and not p2.get("fuera"), p2)
    caso("todo subió y la base no rechazó nada", subio(A) and not nube.ocupados and nube.t["parcelas"]["p2"]["datos"].get("activo") is True and (nube.t["trabajadores"]["t-beto"].get("activo") is False or nube.t["trabajadores"]["t-beto"]["datos"].get("activo") is False), [nube.ocupados[:2], nube.t["trabajadores"]["t-beto"]])
    caso("ninguna pantalla tronó", not errs, errs[:2])
    b.close()
print(f"\n{sum(res)}/{len(res)} pasan"); sys.exit(0 if all(res) else 1)

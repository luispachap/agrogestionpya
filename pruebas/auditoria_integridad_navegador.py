"""AUDITORÍA FUNCIONAL · UN ERROR DE LA APP NO CUESTA REGISTROS (Luis, 8 dic: «si hay algún error en la programación, que el
registro siga intacto… y cuando se resuelva el problema siga todo bien y no se pierda un día»).
Dos ranchos inventados con LAS MISMAS capturas: en uno la pantalla guardó bien los importes; en el otro un error de la app
guardó mal la mano de obra, el total y la suma de los insumos (lo que la persona dijo —tarifa, personas, unidades, flete,
el costo de cada insumo— sí quedó). Las cuentas de los dos tienen que salir IGUALES, el registro mal calculado no se toca
en la nube, y Finanzas → Resultados enseña qué se rehízo y por qué. Con cuentas, 390 px, nube de imitación.
Uso:  VITE_SUPABASE_URL=http://localhost:5199 VITE_SUPABASE_ANON_KEY=prueba npx vite --port 5174 &
      python3 pruebas/auditoria_integridad_navegador.py"""
import copy, json, pathlib, sys
sys.path.insert(0, str(pathlib.Path(__file__).parent / "apoyo")); import nube_entera as N
from playwright.sync_api import sync_playwright
URL = "http://localhost:5174/"; HOY = "2026-11-19"
res = []
def caso(n, ok, det=""): res.append(bool(ok)); print(("PASA  " if ok else "FALLA ") + n + (" — " + str(det)[:900] if det and not ok else ""), flush=True)
ADM = N.cuenta(1, "admin@prueba.invalid", "ADMIN DE PRUEBA", "superadmin")
E = {"_espacio": "localhost"}; V = "2026-11-01T00:00:00Z"

def rancho(con_error):
    nube = N.Nube([ADM]); t = nube.t
    t["ranchos"] = {"r1": {"id": "r1", "nombre": "RANCHO INVENTADO", "datos": E, "actualizado": V}}
    t["parcelas"] = {p: {"id": p, "nombre": n, "rancho_id": "r1", "cultivo": "Ajo", "datos": {"hectareas": 2, "emoji": "🌾", **E}, "actualizado": V} for p, n in (("p1", "PARCELA UNO"), ("p2", "PARCELA DOS"))}
    t["trabajadores"] = {"t-ana": {"id": "t-ana", "nombre": "ANA INVENTADA", "pin": "4101", "datos": {"categoria": "jornalero", "sueldo_dia": 400, "historialSueldo": [{"desde": "2025-01-01", "sueldo_dia": 400, "anterior": 400}], **E}, "actualizado": V}}
    urea = {"id": "i-urea", "nombre": "UREA INVENTADA", "cantidad": 2, "unidad": "bulto", "costo": 1160}
    acts = {
        # Una cuadrilla de cinco a $300 por día con $200 de flete y dos bultos de urea a $580: $1,700 + $1,160.
        "a1763500000000cq0001": dict(fecha="2026-11-10", parcela_id="p1", tipo="Deshierbe", datos={"registradoPor": {"tipo": "cuadrilla", "id": "c-inventada"}, "modalidadPago": "jornal",
            "cuadrilla_tarifa": 300, "cuadrilla_personas": 5, "cuadrilla_unidades": 0, "flete": 200, "horas_trab": 8, "insumos": [urea], "costoMO": 1700, "costoMaq": 0, "costoInsumos": 1160, "costoTotal": 2860}),
        # Un externo a destajo: 40 surcos a $12.50 = $500.
        "a1763500000000ex0002": dict(fecha="2026-11-11", parcela_id="p2", tipo="Cosecha", datos={"registradoPor": {"tipo": "externo", "id": "x-inventado", "nombre": "EXTERNO INVENTADO"}, "estado": "aprobado",
            "modalidadPago": "destajo", "externo_tarifa": 12.5, "externo_unidades": 40, "horas_trab": 8, "insumos": [], "costoMO": 500, "costoMaq": 0, "costoInsumos": 0, "costoTotal": 500}),
        # Ana de planta, un día: su mano de obra la reparte la jornada con su sueldo (esto ya se hacía).
        "a1763500000000pl0003": dict(fecha="2026-11-12", parcela_id="p1", tipo="Riego", datos={"registradoPor": {"tipo": "planta", "id": "t-ana"}, "horas_trab": 8, "sueldoDia": 400,
            "insumos": [], "costoMO": 400, "costoMaq": 0, "costoInsumos": 0, "costoTotal": 400}),
    }
    if con_error:
        # El error: la pantalla multiplicó de más y sumó mal. Lo dicho se quedó intacto.
        acts["a1763500000000cq0001"]["datos"].update(costoMO=17000, costoInsumos=11600, costoTotal=28600)
        acts["a1763500000000ex0002"]["datos"].update(costoMO=5000, costoTotal=5000)
        acts["a1763500000000pl0003"]["datos"].update(costoMO=4000, costoTotal=4000)
    t["actividades"] = {i: {"id": i, **a, "datos": {**a["datos"], **E}, "actualizado": V} for i, a in acts.items()}
    return nube

ir = lambda pg, p: (pg.evaluate("p => window.__agroIr(p)", "home"), pg.wait_for_timeout(250), pg.evaluate("p => window.__agroIr(p)", p), pg.wait_for_timeout(800))
datos = lambda pg: pg.evaluate("() => window.__agroDatos")
CUENTAS = "() => JSON.parse(JSON.stringify({ r: window.__agroCuentas().resultado }))"
por_parcela = lambda pg: {p: round(sum((a.get("costoMO") or 0) + (a.get("costoMaq") or 0) + (a.get("costoInsumos") or 0) for a in datos(pg)["actividadesContables"] if a.get("parcelaId") == p), 2) for p in ("p1", "p2")}

with sync_playwright() as p:
    b = p.chromium.launch(); errs = []
    def aparato(nube):
        ctx = b.new_context(viewport={"width": 390, "height": 820}, timezone_id="America/Mexico_City", service_workers="block")
        ctx.route("**/*", lambda r: r.continue_() if "localhost" in r.request.url else r.abort()); ctx.route(N.NUBE + "/**", nube)
        pg = ctx.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.clock.install(time=f"{HOY}T09:00:00-06:00"); pg.goto(URL); pg.wait_for_selector("#root > *", state="attached"); pg.wait_for_timeout(1500)
        pg.get_by_placeholder("Tu correo o tu PIN").fill(ADM["correo"]); pg.get_by_placeholder("Contraseña", exact=True).fill("contrasena-larga-1"); pg.get_by_role("button", name="Entrar").click()
        for _ in range(30):
            pg.wait_for_timeout(300)
            if pg.locator(".login-bg").count() == 0: break
        pg.wait_for_timeout(3000); return pg

    bien, mal = rancho(False), rancho(True)
    guardado_antes = copy.deepcopy(mal.t["actividades"])
    B = aparato(bien); M = aparato(mal)

    caso("el rancho bien capturado: $2,860 + $400 en la parcela uno, $500 en la dos", por_parcela(B) == {"p1": 3260, "p2": 500}, por_parcela(B))
    caso("con el error de la app, la cuenta por parcela sale IGUAL, rehecha con lo que se dijo", por_parcela(M) == por_parcela(B), [por_parcela(M), por_parcela(B)])
    rb, rm = B.evaluate(CUENTAS)["r"], M.evaluate(CUENTAS)["r"]
    caso("y el resultado del rancho también (costo, utilidad, producción)", json.dumps(rm, sort_keys=True) == json.dumps(rb, sort_keys=True), [rm.get("egresos"), rb.get("egresos")])
    caso("en el rancho bien capturado no sale nada por rehacer", datos(B).get("calculosQueNoCuadran") == [], datos(B).get("calculosQueNoCuadran"))
    nc = {r["id"]: [d["campo"] for d in r["difiere"]] for r in datos(M).get("calculosQueNoCuadran", [])}
    caso("con el error, salen la cuadrilla y el externo, cada uno con lo que no cuadraba",
         nc == {"a1763500000000cq0001": ["costoMO", "costoInsumos", "costoTotal"], "a1763500000000ex0002": ["costoMO", "costoTotal"]}, nc)
    caso("lo de planta no sale ahí: su mano de obra siempre la repartió la jornada con su sueldo, no lo guardado", "a1763500000000pl0003" not in nc)
    caso("el registro de la nube NO se tocó: lo que guardó la pantalla se queda como evidencia", mal.t["actividades"] == guardado_antes)
    a = next(x for x in datos(M)["actividadesContables"] if x["id"] == "a1763500000000cq0001")
    caso("y la app lo conserva junto a lo rehecho", a.get("_guardado", {}).get("costoMO") == 17000 and a["costoMO"] == 1700, a.get("_guardado"))

    ir(M, "contabilidad"); M.locator(".tab-pill", has_text="Resultados").first.click(); M.wait_for_timeout(600)
    card = M.locator(".card", has_text="Importes que se volvieron a calcular")
    txt = card.inner_text() if card.count() else ""
    caso("Finanzas → Resultados lo dice: qué guardó la pantalla, cuánto da con lo capturado y con qué",
         card.count() == 1 and "(2)" in txt and "17,000" in txt and "1,700" in txt and "personas × pago por día + flete" in txt and "PARCELA UNO" in txt, txt[:500])
    ir(B, "contabilidad"); B.locator(".tab-pill", has_text="Resultados").first.click(); B.wait_for_timeout(600)
    caso("y en el rancho sin errores esa tarjeta no aparece", B.locator(".card", has_text="Importes que se volvieron a calcular").count() == 0)

    # Recargar no cambia nada (no se escribió nada que dependa de la cuenta).
    M.reload(); M.wait_for_selector("#root > *", state="attached"); M.wait_for_timeout(3500)
    caso("al recargar, igual: la cuenta se rehace cada vez que se lee", por_parcela(M) == por_parcela(B) and mal.t["actividades"] == guardado_antes)
    caso("sin errores de la página", not errs, errs[:3])
    b.close()

print(f"\n{sum(res)} de {len(res)}"); sys.exit(0 if all(res) else 1)

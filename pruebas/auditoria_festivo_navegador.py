"""AUDITORÍA FUNCIONAL · LA SEMANA DE NAVIDAD (23 dic): el festivo de ley se dice de un toque desde el inicio (también desde
antes), a quien sí trabajó se le puede pagar el doble y eso llega a su parcela, un día que no se trabajó se dice una vez, un
festivo no gasta vacaciones, los descansos entre cortes se dicen una sola vez, y la hoja que se firma lo trae todo. También:
una compra «sin decir qué fue» que era para una máquina. Cuentas, 390 px, nube de imitación, datos inventados.
Uso:  VITE_SUPABASE_URL=http://localhost:5199 VITE_SUPABASE_ANON_KEY=prueba npx vite --port 5174 &
      python3 pruebas/auditoria_festivo_navegador.py"""
import sys as _sys, pathlib as _pl; _sys.path.insert(0, str(_pl.Path(__file__).parent / "apoyo")); import dialogos as _preguntas
import datetime, os, pathlib, re, sys
import nube_entera as N
from playwright.sync_api import sync_playwright
URL = os.environ.get("URL", "http://localhost:5174/"); FOTOS = os.environ.get("FOTOS")
LUN, MAR, JUE, NAV, SAB, ANO = "2026-12-21", "2026-12-22", "2026-12-24", "2026-12-25", "2026-12-26", "2027-01-01"
res = []
def caso(n, ok, det=""): res.append(bool(ok)); print(("PASA  " if ok else "FALLA ") + n + (" — " + str(det)[:900] if det and not ok else ""), flush=True)
plano = lambda t: t.replace("\n", " | ")
ADM = N.cuenta(1, "admin@prueba.invalid", "ADMIN DE PRUEBA", "superadmin"); ENC = N.cuenta(2, "enc@prueba.invalid", "ENCARGADO DE PRUEBA", "encargado")
nube = N.Nube([ADM, ENC]); t = nube.t; E = {"_espacio": "localhost"}; V = "2026-12-01T00:00:00Z"
t["ranchos"] = {"r1": {"id": "r1", "nombre": "RANCHO INVENTADO", "datos": E, "actualizado": V}}
t["parcelas"] = {"p1": {"id": "p1", "nombre": "PARCELA UNO", "rancho_id": "r1", "datos": {"hectareas": 2, "cultivo": "Ajo", **E}, "actualizado": V}}
SEM = 3500; DIA = 583.33; H = [{"desde": "2026-01-01", "sueldo_dia": DIA, "sueldo_semana": SEM, "anterior": DIA, "anteriorSemana": SEM}]
GENTE = [("t-ana", "ANA INVENTADA"), ("t-beto", "BETO INVENTADO"), ("t-caro", "CARO INVENTADA"), ("t-dani", "DANI INVENTADO")]
t["trabajadores"] = {i: {"id": i, "nombre": n, "pin": str(4101 + k), "datos": {"categoria": "jornalero", "sueldo_dia": DIA, "sueldo_semana": SEM, "historialSueldo": H, "fechaIngreso": "2020-01-06", **E}, "actualizado": V} for k, (i, n) in enumerate(GENTE)}
t["maquinaria"] = {"m1": {"id": "m1", "nombre": "TRACTOR INVENTADO", "datos": {"tipo": "tractor", **E}, "actualizado": V}}
t["egresos"] = {"e1": {"id": "e1", "fecha": "2026-12-19", "concepto": "Balero y retén", "monto": 350, "datos": {"categoria": "insumos", "proveedor": "REFACCIONARIA INVENTADA", **E}, "actualizado": V}}
ir = lambda pg, p: (pg.evaluate("p => window.__agroIr(p)", "home"), pg.wait_for_timeout(250), pg.evaluate("p => window.__agroIr(p)", p), pg.wait_for_timeout(700))
cuerpo = lambda pg: plano(pg.locator("body").inner_text())
datos = lambda pg: pg.evaluate("() => window.__agroDatos")
viva = lambda e: e.get("estado", "vigente") == "vigente"
evs = lambda pg, tipo, fecha=None: [e for e in datos(pg)["eventos"] if e["tipo"] == tipo and viva(e) and (fecha is None or e["fecha"] == fecha)]
costo_de = lambda pg, pid, fecha: round(sum(a.get("costoTotal") or 0 for a in datos(pg).get("actividadesContables", []) if a.get("parcelaId") == pid and a.get("fecha") == fecha), 2)
COLA = "() => JSON.parse(localStorage.getItem('agro_cola_v8:localhost') || '[]').length"
def subio(pg, seg=40):
    for _ in range(seg * 2):
        pg.wait_for_timeout(500)
        if pg.evaluate(COLA) == 0: return True
    return False

with sync_playwright() as p:
    b = p.chromium.launch(); errs = []; reloj = {"ms": 0}
    def tic(): reloj["ms"] += 40; return datetime.datetime.fromtimestamp(reloj["ms"] / 1000, datetime.timezone.utc)
    nube.reloj = lambda: tic() if reloj["ms"] else datetime.datetime.now(datetime.timezone.utc)
    def hora(pg): reloj["ms"] = max(reloj["ms"], pg.evaluate("() => Date.now()"))
    def aparato(cuenta, dia, hh, ancho=390):
        ctx = b.new_context(viewport={"width": ancho, "height": 820}, timezone_id="America/Mexico_City", service_workers="block", device_scale_factor=2 if FOTOS else 1)
        ctx.route("**/*", lambda r: r.continue_() if "localhost" in r.request.url else r.abort()); ctx.route(N.NUBE + "/**", nube)
        pg = ctx.new_page(); pg.on("pageerror", lambda e: errs.append(str(e) + " @ " + (e.stack or "")[:400]))
        pg.dialogos = []; pg.respuesta = None; pg.acepta = True
        def dialogo(d):
            pg.dialogos.append((d.type, d.message, d.default_value))
            if d.type == "prompt": d.accept(pg.respuesta if pg.respuesta is not None else d.default_value)
            elif d.type == "confirm" and not pg.acepta: d.dismiss()
            else: d.accept()
        pg.on("dialog", dialogo); _preguntas.conectar(pg, dialogo)
        pg.expose_function("avisoDeLaApp", lambda m: pg.dialogos.append(("alert", m, ""))); pg.add_init_script("addEventListener('agro:aviso', e => window.avisoDeLaApp && window.avisoDeLaApp(e.detail))")
        reloj["ms"] = max(reloj["ms"], int(datetime.datetime.fromisoformat(f"{dia}T{hh}:00-06:00").timestamp() * 1000))
        pg.clock.install(time=f"{dia}T{hh}:00-06:00"); pg.goto(URL); pg.wait_for_selector("#root > *", state="attached"); pg.wait_for_timeout(1500); hora(pg)
        pg.get_by_placeholder("Tu correo o tu PIN").fill(cuenta["correo"]); pg.get_by_placeholder("Contraseña", exact=True).fill("contrasena-larga-1"); pg.get_by_role("button", name="Entrar").click()
        for _ in range(30):
            pg.wait_for_timeout(300)
            if pg.locator(".login-bg").count() == 0: break
        pg.wait_for_timeout(2500); hora(pg)
        enf = pg.locator(".enf", has_text="El rancho")
        if enf.count(): enf.first.click(); pg.wait_for_timeout(500)
        return pg
    def foto(pg, n):
        if FOTOS: pathlib.Path(FOTOS).mkdir(parents=True, exist_ok=True); pg.screenshot(path=f"{FOTOS}/{n}.png", full_page=True)
    boton = lambda pg, n, **k: pg.get_by_role("button", name=n, **k)
    fest = lambda pg, n="Navidad": pg.get_by_role("region", name=f"Día festivo: {n}")
    dichos = lambda pg: " / ".join(m for k, m, _ in pg.dialogos if k == "alert")
    def tabla(pg, fecha=None):
        ir(pg, "eldia"); boton(pg, "Por cortes").click(); pg.wait_for_timeout(600)
        if fecha: pg.get_by_label("Día de la tabla").fill(fecha); pg.wait_for_timeout(500)
    def tab(pg, nombre):
        x = pg.locator(".tab-pill:not(.mas)", has_text=nombre)
        if not x.count(): pg.locator(".tab-pill.mas").first.click(); pg.wait_for_timeout(200); x = pg.locator(".mas-op", has_text=nombre)
        x.first.click(); pg.wait_for_timeout(450)
    def pincel(pg):
        pg.get_by_label("Parcela del pincel nuevo").select_option(label="PARCELA UNO"); pg.get_by_label("Actividad del pincel nuevo").select_option(label="Riego"); boton(pg, "+ Pincel nuevo").click(); pg.wait_for_timeout(250)
    persona = lambda pg, n: next(d for d in datos(pg)["manoDeObraEventos"]["devengado"] if d["trabajadorId"] == n[0] and d["fecha"] == n[1])

    # ══ 1 · LUNES: el horario de Migue, y los descansos dichos una sola vez ══
    A = aparato(ADM, LUN, "19:00")
    caso("el lunes, a cuatro días de Navidad, el inicio todavía no dice nada del festivo", fest(A).count() == 0)
    tabla(A); A.evaluate("() => window.scrollTo(0, 0)")
    A.get_by_label("Horario del día").get_by_role("button").first.click(); A.wait_for_timeout(300)
    for i, (d, h) in enumerate((("07:00", "10:00"), ("11:00", "15:00"), ("16:00", "18:30"))):
        A.get_by_label(f"Corte {i + 1}, empieza").fill(d); A.get_by_label(f"Corte {i + 1}, termina").fill(h)
    A.get_by_label("¿Desde qué día vale?").fill(LUN); boton(A, "Guardar el horario").click(); A.wait_for_timeout(400)
    A.get_by_label("Poner a todos en la tabla").click(); A.wait_for_timeout(300); pincel(A)
    for c in ("7–10", "11–15", "16–18:30"): A.get_by_label(f"Pintar a todos en {c}").click(); A.wait_for_timeout(250)
    boton(A, "Ponerles entrada y salida a los 4 que no checaron").click(); A.wait_for_timeout(900)
    caso("la primera vez, el porqué de poner la entrada a mano ya viene escrito y se acepta", any(k == "prompt" and d == "Todavía no se checa en el rancho" for k, _, d in A.dialogos) and len(evs(A, "marca", LUN)) == 8, A.dialogos[-2:])
    mo = datos(A)["manoDeObraEventos"]["porAclarar"]
    caso("con dos descansos al día, dos horas de cada quien quedan por aclarar (como siempre, mientras nadie lo diga)", mo["minutos"] == 480 and costo_de(A, "p1", LUN) < 4 * DIA - 300, [mo, costo_de(A, "p1", LUN)])
    boton(A, "10–11 y 15–16: siempre es descanso").click(); A.wait_for_timeout(700); foto(A, "01-descansos")
    preg = [m for k, m, _ in A.dialogos if k == "confirm"][-1]
    caso("antes de guardarlo dice desde cuándo vale y a dónde va lo que se paga en ese rato", "desde el lunes 21" in preg and "va con lo que hizo cada quien ese día" in preg, preg)
    r = [e for e in evs(A, "ajuste") if e["datos"]["clave"] == "descanso_cortes"]
    caso("dicho una vez, no queda tiempo por aclarar y el día completo de los cuatro llega a su parcela", len(r) == 1 and r[0]["datos"]["desde"] == LUN and datos(A)["manoDeObraEventos"]["porAclarar"]["minutos"] == 0 and costo_de(A, "p1", LUN) == round(4 * DIA, 2), [r, costo_de(A, "p1", LUN)])
    caso("ya no pide decirlo cada día, y se puede volver a preguntar", boton(A, "10–11 y 15–16 fueron descanso").count() == 0 and "cuentan como descanso todos los días" in cuerpo(A) and boton(A, "Volver a preguntarlo cada día").count() == 1)
    caso("se paga lo mismo: a cada quien su día", all(persona(A, (i, LUN))["monto"] == DIA for i, _ in GENTE)); subio(A)

    # ══ 2 · MARTES: el inicio propone el festivo, y se deja puesto de un toque ══
    B = aparato(ADM, MAR, "08:00"); f = fest(B); tf = plano(f.inner_text()) if f.count() else ""
    caso("tres días antes, el inicio dice que el viernes 25 es festivo y que se puede dejar puesto", "El viernes 25 es festivo: Navidad" in tf and "Es descanso de ley" in tf and boton(f, "Dejarlo puesto para las 4 personas").count() == 1, tf)
    foto(B, "02-inicio-festivo")
    boton(f, "Dejarlo puesto para las 4 personas").click(); B.wait_for_timeout(600)
    au = evs(B, "ausencia", NAV)
    caso("un toque: los cuatro con su día festivo pagado, con el nombre del festivo", len(au) == 4 and all(e["datos"]["clase"] == "festivo" and e["datos"]["paga"] and e["datos"]["causa"] == "Navidad" for e in au) and "viernes 25 queda como festivo (Navidad) para 4 personas" in dichos(B), [au[:1], dichos(B)])
    caso("dicho, la tarjeta se quita sola del inicio", fest(B).count() == 0)
    # La compra que era para una máquina
    pre = B.locator(".preg-op", has_text="Fue para una máquina o vehículo")
    if not pre.count():
        for x in (B.locator(".preg-plegada"),):
            if x.count(): x.first.click(); B.wait_for_timeout(400)
        for _ in range(12):
            if pre.count(): break
            s = B.get_by_role("button", name=re.compile("^(Ahora no|No sé|Saltar|Después)")).first
            if not s.count(): break
            s.click(); B.wait_for_timeout(250)
    caso("la app pregunta por la compra sin decir qué fue, y ahora también puede ser para una máquina", pre.count() == 1, cuerpo(B)[:900])
    if pre.count():
        pre.first.click(); B.wait_for_timeout(250); B.locator(".preg-op", has_text="TRACTOR INVENTADO").first.click(); B.wait_for_timeout(500)
        eg = next(e for e in datos(B)["egresos"] if e["id"] == "e1")
        caso("queda en la cuenta del tractor como refacciones", eg.get("vehiculoId") == "m1" and eg["categoria"] == "refacciones" and eg["monto"] == 350, eg)
        ir(B, "maquinas"); caso("y en Maquinaria ya cuenta en lo que se le ha gastado", "$350" in B.get_by_label("Máquina TRACTOR INVENTADO", exact=True).inner_text(), cuerpo(B)[:600])
    subio(B)

    # ══ 3 · NAVIDAD: Ana sí fue a regar ══
    C = aparato(ADM, NAV, "19:00"); caso("el mismo día, el inicio no lo vuelve a preguntar", fest(C).count() == 0)
    tabla(C); f = fest(C); tf = plano(f.inner_text())
    caso("la tabla de ese día dice que es festivo, a quién se le puso y cómo quitarlo", "Hoy es festivo: Navidad" in tf and "Puesto para ANA INVENTADA, BETO INVENTADO, CARO INVENTADA y DANI INVENTADO" in tf and boton(f, "Sí se trabaja: quitarlo").count() == 1, tf)
    caso("y en la tabla cada quien sale con su día festivo", C.get_by_label("BETO INVENTADO: Día festivo").count() == 1)
    pincel(C); C.get_by_label("Pintar el día de ANA INVENTADA").click(); C.wait_for_timeout(300)
    caso("a quien tiene el festivo no se le pinta encima sin quitárselo, y dice cómo", "Si sí vino, toca «quitar» en su renglón" in cuerpo(C) and len(evs(C, "asignacion", NAV)) == 0)
    C.get_by_label("Quitarle a ANA INVENTADA lo de día festivo").click(); C.wait_for_timeout(500)
    C.get_by_label("Pintar el día de ANA INVENTADA").click(); C.wait_for_timeout(400)
    C.get_by_role("button", name="Ponerle entrada y salida por lo pintado").first.click(); C.wait_for_timeout(900)
    f = fest(C); tf = plano(f.inner_text())
    caso("dice que Ana trabajó y lo que la ley pide pagarle de más; mientras nadie decida, es su día", "Trabajó ese día: ANA INVENTADA" in tf and "$1,166.66 más" in tf and persona(C, ("t-ana", NAV))["monto"] == DIA, [tf, persona(C, ("t-ana", NAV))["monto"]])
    foto(C, "03-tabla-navidad")
    boton(f, "Pagarle el doble").click(); C.wait_for_timeout(600)
    dec = evs(C, "decision_jornada", NAV)
    caso("un toque: su día y además el doble, con quién lo decidió y por qué", len(dec) == 1 and dec[0]["datos"]["pago"] == "festivo" and "art. 75" in dec[0]["datos"]["motivo"] and dec[0]["quien"]["nombre"] == "ADMIN DE PRUEBA" and persona(C, ("t-ana", NAV))["monto"] == 1749.99, [dec, persona(C, ("t-ana", NAV))["monto"]])
    caso("y ese costo va a la parcela donde trabajó", costo_de(C, "p1", NAV) == 1749.99, costo_de(C, "p1", NAV))
    caso("nadie sale como que se fue antes ni queda tiempo por aclarar ese día", datos(C)["manoDeObraEventos"]["salidasPorRevisar"] == [] and datos(C)["manoDeObraEventos"]["porAclarar"]["minutos"] == 0); subio(C)

    # ══ 4 · SÁBADO: el jueves no se trabajó, y se paga la semana ══
    D = aparato(ADM, SAB, "12:00"); ir(D, "nomina"); s = D.get_by_role("region", name="Días sin registrar"); ts = plano(s.inner_text()) if s.count() else ""
    caso("Pagos dice los días que nadie registró (martes, miércoles y jueves), sin contar el festivo", "martes 22, miércoles 23 y jueves 24" in ts and "viernes 25" not in ts, ts)
    D.respuesta = ""; boton(D, "El jueves 24 no se trabajó: pagarles su día").click(); D.wait_for_timeout(500)
    caso("sin decir por qué no se trabajó, no se pone nada", len(evs(D, "ausencia", JUE)) == 0)
    D.respuesta = "Nochebuena"; boton(D, "El jueves 24 no se trabajó: pagarles su día").click(); D.wait_for_timeout(600)
    au = evs(D, "ausencia", JUE)
    caso("con su porqué, queda para los cuatro de una vez como descanso pagado", len(au) == 4 and all(e["datos"]["clase"] == "descanso" and e["datos"]["causa"] == "Nochebuena" and e["datos"]["autorizo"] == "ADMIN DE PRUEBA" for e in au), au[:1])
    c = cuerpo(D)
    caso("a Beto le corresponden lunes, jueves y viernes; a Ana lo mismo y además el doble del festivo", "BETO INVENTADO | 1 día trabajado · 1 festivo y 1 de descanso" in c.replace("1 de descanso y 1 festivo", "1 festivo y 1 de descanso") and "$1,749.99" in c and "$2,916.65" in c, c[600:1500])
    caso("los cuatro suman lo que dice arriba", "$8,166.62" in c, c[300:700])
    boton(D, "Hoja para firmar").click(); D.wait_for_timeout(600); h = cuerpo(D); foto(D, "04-hoja")
    caso("la hoja que se firma dice los días trabajados y los que se pagan sin trabajar", re.search(r"ANA INVENTADA \|? ?\t?2 \+ 1 descanso", h.replace("\t", " ")) is not None or "2 + 1 descanso" in h, h[:900])
    caso("a Beto: 1 trabajado, 1 descanso y 1 festivo", "1 + 1 descanso + 1 festivo" in h or "1 + 1 festivo + 1 descanso" in h, h[:900])
    boton(D, "Volver").click(); D.wait_for_timeout(300); tab(D, "Asistencia"); c = cuerpo(D)
    caso("en Asistencia queda escrita la decisión de cómo se pagó el festivo, y se puede cancelar", "Decisiones sobre cómo se paga un día" in c and "Trabajó en día festivo: su día y además el doble" in c)
    # El recibo dice qué es cada importe
    tab(D, "Planta"); tarjeta = D.locator(".card", has=D.locator(".font-bold", has_text="ANA INVENTADA")).last; tarjeta.get_by_role("button", name="Recibo").click(); D.wait_for_timeout(500)
    caso("y su recibo lo dice con su nombre", "Día festivo trabajado: su día y además el doble" in cuerpo(D), cuerpo(D)[:900]); subio(D)

    # ══ 5 · AÑO NUEVO: vacaciones que no se gastan, el encargado, y siempre sí se trabaja ══
    F = aparato(ENC, "2026-12-30", "09:00"); tabla(F)
    caso("el encargado también lo ve en la tabla de ese día… que todavía no se puede abrir (es de pasado mañana)", F.get_by_label("Día de la tabla").get_attribute("max") == "2026-12-30")
    G = aparato(ADM, "2026-12-30", "09:00"); caso("el inicio propone Año Nuevo, y ya no Navidad", fest(G, "Año Nuevo").count() == 1 and fest(G).count() == 0)
    ir(G, "nomina"); tab(G, "Asistencia"); G.get_by_role("button", name="Registrar permiso, descanso, vacaciones o falta").click(); G.wait_for_timeout(300)
    G.get_by_label("De quién").select_option("t-dani"); G.get_by_label("Desde", exact=True).fill(ANO); G.get_by_label("Hasta", exact=True).fill(ANO); G.get_by_label("Qué fue").select_option("vacaciones"); G.get_by_label("Quién autorizó").fill("ADMIN"); boton(G, "Guardar", exact=True).last.click(); G.wait_for_timeout(500)
    f = fest(G, "Año Nuevo"); tf = plano(f.inner_text())
    caso("a quien tiene vacaciones ese día se le dice que un festivo no le gasta una", "DANI INVENTADO tiene puestas vacaciones ese día" in tf and "Dejarlo puesto para las 3 personas" in tf, tf)
    boton(f, "Cambiárselo a festivo").click(); G.wait_for_timeout(500); boton(fest(G, "Año Nuevo"), "Dejarlo puesto para las 3 personas").click(); G.wait_for_timeout(500)
    todos = [e for e in datos(G)["eventos"] if e["tipo"] == "ausencia" and e["fecha"] == ANO]
    caso("cambia con historial (la vacación queda corregida, no borrada) y los cuatro tienen su festivo", len([e for e in todos if viva(e) and e["datos"]["clase"] == "festivo"]) == 4 and [e["estado"] for e in todos if e["datos"]["clase"] == "vacaciones"] == ["corregido"], [(e["datos"]["clase"], e["estado"]) for e in todos])
    G.respuesta = None; boton(fest(G, "Año Nuevo"), "Sí se trabaja: quitarlo").click(); G.wait_for_timeout(600)
    todos = [e for e in datos(G)["eventos"] if e["tipo"] == "ausencia" and e["fecha"] == ANO]
    caso("si siempre sí se trabaja, un toque se lo quita a los cuatro, con su porqué, y nada se borra", not [e for e in todos if viva(e)] and len(todos) == 5 and all(e["cancelado"]["motivo"] == "Sí se va a trabajar ese día" for e in todos if e["estado"] == "cancelado"), [(e["datos"]["clase"], e["estado"]) for e in todos])
    caso("todo subió a la nube", subio(G))
    # ══ 5b · De quien no hay NADA en toda la semana se pregunta aparte (25 dic: la tarjeta le ponía su día a cuatro personas así, sin decirlo) ══
    for quien in ("t-ana", "t-beto", "t-caro"):
        G.get_by_role("button", name="Registrar permiso, descanso, vacaciones o falta").click(); G.wait_for_timeout(250)
        G.get_by_label("De quién").select_option(quien); G.get_by_label("Desde", exact=True).fill("2026-12-28"); G.get_by_label("Hasta", exact=True).fill("2026-12-29"); G.get_by_label("Qué fue").select_option("vacaciones"); G.get_by_label("Quién autorizó").fill("ADMIN"); boton(G, "Guardar", exact=True).last.click(); G.wait_for_timeout(400)
    subio(G); K = aparato(ADM, "2027-01-02", "10:00"); f = fest(K, "Año Nuevo"); tf = plano(f.inner_text()) if f.count() else ""
    caso("la tarjeta dice de quién no hay nada en toda la semana", "4 personas" in tf or "ANA INVENTADA, BETO INVENTADO, CARO INVENTADA y DANI INVENTADO" in tf and "De DANI INVENTADO no hay nada registrado en toda la semana" in tf, tf)
    K.acepta = False; boton(f, "Se descansó: ponerlo para las 4 personas").click(); K.wait_for_timeout(700); au = evs(K, "ausencia", ANO)
    caso("se pregunta por él aparte, y con «No» se les pone sólo a los otros tres", any(k == "confirm" and "De DANI INVENTADO no hay nada registrado en toda la semana. ¿También se le paga ese día?" in m for k, m, _ in K.dialogos) and sorted(e["datos"]["trabajadorId"] for e in au) == ["t-ana", "t-beto", "t-caro"] and "A DANI INVENTADO no se le puso" in cuerpo(K), [K.dialogos[-2:], len(au)])
    caso("dicho, el inicio ya no pregunta por él; en la tabla de ese día sí se le puede poner", fest(K, "Año Nuevo").count() == 0)
    tabla(K, ANO); f = fest(K, "Año Nuevo"); K.acepta = True; n = len(K.dialogos); boton(f, "Se descansó: ponerlo para DANI INVENTADO").click(); K.wait_for_timeout(600)
    caso("si siempre sí le toca, se le pone a él solo, sin volver a preguntar", len(evs(K, "ausencia", ANO)) == 4 and not [1 for k, m, _ in K.dialogos[n:] if k == "confirm"], K.dialogos[n:]); subio(K)
    # ══ 5c · ¿Siguen de vacaciones? (25 dic: a ocho personas con vacaciones puestas hasta el miércoles, el sábado se les pagaba un día menos sin decirlo) ══
    tabla(K, "2027-01-02"); sig = K.get_by_role("region", name="¿Siguen de vacaciones el sábado 2?"); ts = plano(sig.inner_text()) if sig.count() else ""
    caso("la tabla pregunta por los que estaban de vacaciones el último día registrado (el festivo puesto a todos no cuenta) y ese día no tienen nada", "El martes 29 estaban de vacaciones y el sábado 2 no tienen nada registrado" in ts and all(n in ts for n in ("ANA INVENTADA", "BETO INVENTADO", "CARO INVENTADA")) and "DANI INVENTADO" not in ts, ts)
    boton(sig, "CARO INVENTADA").click(); K.wait_for_timeout(200); boton(sig, "Sí: ponerles vacaciones el sábado 2 (2)").click(); K.wait_for_timeout(600); au = evs(K, "ausencia", "2027-01-02")
    caso("se quita a quien ya regresó y con un toque quedan los otros dos, con quién lo dijo", sorted(e["datos"]["trabajadorId"] for e in au) == ["t-ana", "t-beto"] and all(e["datos"]["clase"] == "vacaciones" and e["datos"]["autorizo"] == "ADMIN DE PRUEBA" for e in au) and "Quedan de vacaciones el sábado 2: ANA INVENTADA y BETO INVENTADO" in cuerpo(K), [(e["datos"]["trabajadorId"], e["datos"]["clase"]) for e in au])
    ir(K, "nomina"); tot = plano(K.get_by_role("region", name="Total de la semana").inner_text())
    caso("Pagos dice que falta decir qué pasó con dos personas, y que no va en el total", "Falta decir qué pasó algún día con 2 personas: no va en este total." in tot, tot)
    boton(K, "Hoja para firmar").click(); K.wait_for_timeout(500); h = cuerpo(K); boton(K, "Volver").click(); K.wait_for_timeout(300)
    caso("la hoja que se firma también lo avisa, con sus nombres y sus días", "A CARO INVENTADA no le cuenta el sábado 2: nadie ha dicho qué pasó ese día." in h and "A DANI INVENTADO no le cuentan el lunes 28, martes 29 y sábado 2: nadie ha dicho qué pasó esos días." in h, h[:900])
    boton(K, "Pagar a todos (4)").click(); K.wait_for_timeout(500); jal = K.get_by_role("region", name="Pagar a todos"); tj = plano(jal.inner_text()) if jal.count() else ""; foto(K, "05-pagar-a-todos")
    caso("«Pagar a todos» lo dice antes de pagar: los días de nadie, los de cada quien, y en su renglón", "esto no va en la cuenta" in tj and "El miércoles 30 y jueves 31 no están registrados: no van en la cuenta de nadie." in tj and "CARO INVENTADA | falta $1,749.99 | No va el sábado 2: falta decir qué pasó." in tj and boton(jal, "Abrir la tabla del jueves 31").count() == 1, tj[:1300])
    # Con la lista abierta, lo que se registre abajo le llega (se quedaba con lo de antes y pagaba de más).
    ta = K.locator(".card", has=K.locator(".font-bold", has_text="ANA INVENTADA")).last; boton(ta, "Registrar pago").click(); K.wait_for_timeout(400)
    K.get_by_label("Cuánto se entregó ($)").fill("1000"); boton(K.locator(".modal-sheet"), "Registrar pago").click(); K.wait_for_timeout(700); tj = plano(jal.inner_text()) if jal.count() else ""
    caso("a Ana se le dieron $1,000 aparte con la lista abierta: en la lista ya sólo le falta el resto, y ése es el que se propone", "ANA INVENTADA | falta $1,333.34" in tj and jal.get_by_label("Efectivo de ANA INVENTADA").input_value() == "1333.34", tj[:1500])
    boton(jal, "Registrar los pagos de 4").click(); K.wait_for_timeout(900); pp = {}; [pp.__setitem__(e["datos"]["a"]["id"], round(pp.get(e["datos"]["a"]["id"], 0) + e["datos"]["monto"], 2)) for e in evs(K, "pago_personal") if e["datos"]["desde"] == "2026-12-28"]
    caso("y al registrar a todos, a cada quien se le entregó lo suyo, ni un peso de más", pp == {"t-ana": 2333.34, "t-beto": 2333.34, "t-caro": 1749.99, "t-dani": 583.33}, pp); subio(K)
    for pg, n in ((A, "tabla"), (B, "maquinaria"), (C, "tabla de Navidad"), (D, "recibo"), (G, "asistencia")):
        caso(f"a 390 px nada se sale de lado ({n})", pg.evaluate("document.documentElement.scrollWidth") <= 391, pg.evaluate("document.documentElement.scrollWidth"))
    # ══ 6 · Diciembre de 2027: vuelve el recordatorio del salario mínimo del año que viene ══
    Z = aparato(ADM, "2027-12-07", "17:30"); nota = Z.get_by_label("Recordatorio del salario mínimo")
    caso("con 2027 ya en el catálogo, el recordatorio sale hasta diciembre de 2027 y pide el de 2028", nota.count() == 1 and "2028" in nota.inner_text() and nota.bounding_box()["height"] < 90, nota.inner_text() if nota.count() else "no sale")
    if nota.count(): boton(nota, "Ahora no").click(); Z.wait_for_timeout(300); caso("«Ahora no» lo esconde (una semana, en este aparato)", Z.get_by_label("Recordatorio del salario mínimo").count() == 0)
    caso("sin errores en ninguna pantalla", not errs, errs[:3])
    b.close()
print(f"\n{sum(res)}/{len(res)} pasan"); sys.exit(0 if all(res) else 1)

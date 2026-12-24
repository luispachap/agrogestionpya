"""LO DE CLAUDE (Luis, 24 dic: «ponerte algo en la aplicación para que yo pueda meterle lo que tú me des… pero sólo para mí, ¿eh?»).
Se pega el texto, la app dice renglón por renglón qué va a quedar y cómo quedan las cuentas, se aprueba, y se puede deshacer completo.
Sólo lo ve UNA cuenta: ni otro superadministrador, ni el administrador, ni viendo la app como otro perfil. Datos inventados, nube de
imitación (con los permisos de la base): no toca producción.
Uso:  VITE_SUPABASE_URL=http://localhost:5199 VITE_SUPABASE_ANON_KEY=prueba npx vite --port 5174 &
      python3 pruebas/auditoria_paquete_navegador.py"""
import sys as _sys, pathlib as _pl; _sys.path.insert(0, str(_pl.Path(__file__).parent / "apoyo")); import dialogos as _preguntas
import json, os, pathlib, subprocess, sys, tempfile
RAIZ = pathlib.Path(__file__).parent.parent
sys.path.insert(0, str(RAIZ / "pruebas" / "apoyo")); import nube_entera as N
from playwright.sync_api import sync_playwright
URL = "http://localhost:%s/" % os.environ.get("PUERTO", "5174"); res = []
def caso(n, ok, det=""): res.append(bool(ok)); print(("PASA  " if ok else "FALLA ") + n + (" — " + str(det)[:900].replace("\n", " | ") if det and not ok else ""), flush=True)
# El texto se arma con el motor de verdad, igual que lo arma Claude.
def paquete(id, titulo, renglones):
    r = subprocess.run(["node", "--input-type=module", "-e", "import { escribirPaquete } from './src/paquete.js'; let t = ''; process.stdin.on('data', d => t += d).on('end', () => process.stdout.write(escribirPaquete(JSON.parse(t))))"], cwd=RAIZ, input=json.dumps({"id": id, "titulo": titulo, "renglones": renglones}), capture_output=True, text=True)
    assert r.returncode == 0, r.stderr; return r.stdout
SUYA = N.cuenta(1, "suya@prueba.invalid", "LUIS DE PRUEBA", "superadmin"); OTRO = N.cuenta(2, "otro@prueba.invalid", "OTRO SUPERADMINISTRADOR", "superadmin"); ADM = N.cuenta(3, "admin@prueba.invalid", "ADMINISTRADOR DE PRUEBA", "admin")
DIR = N.cuenta(4, "direccion@prueba.invalid", "DIRECCION DE PRUEBA", "dueno"); FIN = N.cuenta(5, "finanzas@prueba.invalid", "FINANZAS DE PRUEBA", "finanzas"); ENC = N.cuenta(6, "encargado@prueba.invalid", "ENCARGADO DE PRUEBA", "encargado"); AGR = N.cuenta(7, "agronomo@prueba.invalid", "AGRONOMO DE PRUEBA", "agronomo")
nube = N.Nube([SUYA, OTRO, ADM, DIR, FIN, ENC, AGR]); E = {"_espacio": "localhost"}; V = "2026-11-01T00:00:00Z"
nube.t["ranchos"] = {"r1": {"id": "r1", "nombre": "RANCHO INVENTADO", "datos": E, "actualizado": V}}
nube.t["parcelas"] = {"p1": {"id": "p1", "nombre": "PARCELA UNO", "rancho_id": "r1", "datos": {"hectareas": 2, "cultivo": "Ajo", **E}, "actualizado": V}}
nube.t["trabajadores"] = {"t-ana": {"id": "t-ana", "nombre": "ANA INVENTADA", "datos": {"categoria": "jornalero", "sueldo_dia": 400, **E}, "actualizado": V}}
TODO = paquete("prueba-1", "Las cuentas de noviembre", [
    {"op": "deuda", "de": "Cliente Inventado", "dio": "dinero", "concepto": "Adelanto por su cosecha", "monto": 100000, "fecha": "2026-11-10", "se_paga": "cosecha"},
    {"op": "deuda", "de": "Cliente Inventado", "dio": "cosas", "concepto": "Costales", "monto": 1500, "fecha": "2026-11-10", "se_paga": "cosecha", "para": "produccion"},
    {"op": "gasto", "concepto": "Grúa para la bomba", "monto": 900, "fecha": "2026-11-12", "categoria": "otro", "pago": "efectivo"},
    {"op": "ingreso", "concepto": "Venta de tomatillo", "monto": 9000, "fecha": "2026-11-13", "categoria": "venta de cosecha", "cliente": "Bodeguero Inventado"},
    {"op": "nota", "texto": "Se revisaron las cuentas de noviembre", "fecha": "2026-11-14"}])
UNO = paquete("prueba-2", "Un gasto suelto", [{"op": "gasto", "concepto": "Llanta del remolque", "monto": 700, "fecha": "2026-11-15", "categoria": "otro", "pago": "efectivo"}])
RARO = paquete("prueba-3", "Uno con problemas", [{"op": "gasto", "concepto": "Llanta usada", "monto": 700, "fecha": "2026-11-16", "categoria": "otro"}, {"op": "siembra", "parcela": "NO EXISTE", "cultivo": "Ajo", "fecha": "2026-11-01"}])
FIADO = paquete("prueba-4", "La llanta era fiada", [{"op": "deuda", "de": "Llantera Inventada", "dio": "cosas", "concepto": "Llanta a crédito", "monto": 700, "fecha": "2026-11-15", "para": "general"}])
COLA = "() => JSON.parse(localStorage.getItem('agro_cola_v8:localhost') || '[]').length"
CUENTAS = "() => { const f = window.__agroCuentas().flujo, d = window.__agroDatos, v = (l) => (l || []).filter(x => !x.cancelado); return JSON.parse(JSON.stringify({ entro: f.ingresos, salio: f.egresos, deudas: v(d.creditos).length, gastos: v(d.egresos).length, ingresos: v(d.ingresos).length, fichas: (d.proveedores || []).length, notas: (d.bitacora || []).length })); }"
def subio(pg, seg=40):
    for _ in range(seg * 2):
        pg.wait_for_timeout(500)
        if pg.evaluate(COLA) == 0: return True
    return False
def enNube(tabla): return [dict(v.get("datos") or {}, id=v["id"], borrado=v.get("borrado")) for v in nube.t.get(tabla, {}).values()]
cuerpo = lambda pg: pg.locator("body").inner_text()
ir = lambda pg, p: (pg.evaluate("p => window.__agroIr(p)", "home"), pg.wait_for_timeout(250), pg.evaluate("p => window.__agroIr(p)", p), pg.wait_for_timeout(700))
BOTON, PANTALLA = "Meter lo de Claude", "Pega aquí lo que te dio Claude"

with sync_playwright() as p:
    b = p.chromium.launch(); errs = []
    def aparato(cuenta, ancho=390, alto=820):
        ctx = b.new_context(viewport={"width": ancho, "height": alto}, timezone_id="America/Mexico_City", service_workers="block", permissions=["clipboard-read", "clipboard-write"])
        ctx.route("**/*", lambda r: r.continue_() if "localhost" in r.request.url else r.abort()); ctx.route(N.NUBE + "/**", nube)
        pg = ctx.new_page(); pg.dialogos = []; pg.contesta = "Me equivoqué de mes"; contesta = lambda d: (pg.dialogos.append(d.message), d.accept(pg.contesta) if d.type == "prompt" else d.accept())
        pg.on("pageerror", lambda e: errs.append(str(e) + " @ " + (e.stack or "")[:300])); pg.on("dialog", contesta); _preguntas.conectar(pg, contesta)
        pg.goto(URL); pg.wait_for_selector("#root > *", state="attached"); pg.wait_for_timeout(1500)
        pg.get_by_placeholder("Tu correo o tu PIN").fill(cuenta["correo"]); pg.get_by_placeholder("Contraseña", exact=True).fill("contrasena-larga-1"); pg.get_by_role("button", name="Entrar").click()
        for _ in range(30):
            pg.wait_for_timeout(300)
            if pg.locator(".login-bg").count() == 0: break
        pg.wait_for_timeout(2500); return pg
    def menu(pg): pg.get_by_role("button", name="Menú").first.click(); pg.wait_for_timeout(500)
    def cierraMenu(pg): pg.get_by_role("button", name="Cerrar").first.click(); pg.wait_for_timeout(300)
    def abre(pg): ir(pg, "home"); menu(pg); pg.get_by_role("button", name=BOTON).click(); pg.wait_for_timeout(800)
    def pega(pg, t): pg.get_by_label("Lo que te dio Claude").fill(t); pg.wait_for_timeout(900)
    renglones = lambda pg: pg.locator("[data-estado]").evaluate_all("l => l.map(x => x.dataset.estado)")

    # ── Nadie más: ni en el menú, ni buscándolo, ni pidiéndola por su nombre ──
    for cuenta, quien in [(OTRO, "otro superadministrador"), (ADM, "el administrador del rancho"), (DIR, "Dirección"), (FIN, "Finanzas"), (ENC, "el encargado"), (AGR, "el agrónomo")]:
        X = aparato(cuenta); hay = []
        if X.get_by_role("button", name="Menú").count():
            menu(X); hay.append(X.get_by_role("button", name=BOTON).count()); X.get_by_label("Buscar una pantalla").fill("claude"); X.wait_for_timeout(300); hay.append(1 if "Claude" in cuerpo(X) else 0); cierraMenu(X)
        ir(X, "lo-de-claude"); hay.append(1 if PANTALLA in cuerpo(X) or "Lo de Claude" in cuerpo(X) else 0)
        caso(f"{quien} no la ve en el menú, no la encuentra buscando y no se le abre", hay and not any(hay), hay); X.context.close()

    A = aparato(SUYA); a0 = A.evaluate(CUENTAS)
    menu(A); caso("a él sí le sale en su menú", A.get_by_role("button", name=BOTON).count() == 1); A.get_by_label("Buscar una pantalla").fill("claude"); A.wait_for_timeout(300); caso("y buscando \"claude\"", A.get_by_role("button", name=BOTON).count() == 1); cierraMenu(A)
    # Viendo la app como el administrador tampoco: ese perfil no la tiene.
    menu(A); A.get_by_role("button", name="Ver la app como otro perfil").click(); A.wait_for_timeout(300); A.locator(".ver-como").get_by_role("button", name="Finanzas", exact=True).click(); A.wait_for_timeout(1200)
    menu(A); n = A.get_by_role("button", name=BOTON).count(); cierraMenu(A); ir(A, "lo-de-claude"); caso("viendo la app como otro perfil no sale ni se abre", n == 0 and PANTALLA not in cuerpo(A), [n, cuerpo(A)[:200]])
    A.locator(".franja-vista").get_by_role("button", name="Volver a mi vista").click(); A.wait_for_timeout(900)

    # ── Un texto que no sirve no mete nada ──
    abre(A); caso("abre su pantalla y dice que nada entra sin aprobarlo", "Nada entra hasta que lo apruebes" in cuerpo(A) and "sólo sale con tu cuenta" in cuerpo(A), cuerpo(A)[:400])
    pega(A, "\n".join(TODO.split("\n")[:4])); t = cuerpo(A); caso("si se copió a medias lo dice y no deja meterlo", "Se copió a medias" in t and A.get_by_role("button", name="Meter ").count() == 0, t[:500])
    pega(A, "hola"); caso("si no trae un paquete, lo dice", "no trae un paquete" in cuerpo(A))
    pega(A, TODO.replace("Grúa para la bomba", "Grúa para el tractor")); caso("si el texto cambió al copiarlo, avisa antes de meterlo", "no es exactamente el que te di" in cuerpo(A), cuerpo(A)[:400]); A.get_by_role("button", name="Quitar", exact=True).click(); A.wait_for_timeout(300)

    # ── Pegar el mensaje entero, revisar, y meter ──
    A.evaluate("t => navigator.clipboard.writeText(t)", f"Aquí está, Luis:\n\n```\n{TODO}\n```\nMe dices si quedó."); A.get_by_role("button", name="Pegar lo copiado").click(); A.wait_for_timeout(2500); t = cuerpo(A)
    caso("pega lo copiado (el mensaje completo) y dice qué va a quedar de cada cosa", renglones(A) == ["lista"] * 5 and "Se le deben $100,000 a Cliente Inventado: Adelanto por su cosecha" in t and "cuenta como costo de producción" in t and "Gasto de $900: Grúa para la bomba" in t and "Entraron $9,000: Venta de tomatillo" in t, [renglones(A), t[:900]])
    q = A.get_by_label("Cómo quedan las cuentas de 2026", exact=True).inner_text(); caso("y cómo quedan las cuentas del año, antes y después", all(x in q for x in ["$0 → ", "$9,000", "$2,400", "$109,000", "$900", "$101,500"]), q)
    caso("todavía no hay nada guardado", A.evaluate(CUENTAS) == a0 and A.evaluate(COLA) == 0, A.evaluate(CUENTAS))
    A.get_by_label("Meter el renglón 4").uncheck(); A.wait_for_timeout(300); caso("lo que se despalomea no entra", A.get_by_role("button", name="Meter 4 cosas").count() == 1, cuerpo(A)[-500:]); A.get_by_label("Meter el renglón 4").check(); A.wait_for_timeout(300)
    caso("cabe en un teléfono angosto", (A.set_viewport_size({"width": 320, "height": 640}), A.wait_for_timeout(300), A.evaluate("document.documentElement.scrollWidth"))[2] <= 320, A.evaluate("document.documentElement.scrollWidth")); A.set_viewport_size({"width": 390, "height": 820})
    A.get_by_role("button", name="Meter 5 cosas").click(); A.wait_for_timeout(1200); t = cuerpo(A); a1 = A.evaluate(CUENTAS)
    caso("las mete, y lo comprueba contra lo que la app ya tiene", "Listo: 5 cosas entraron" in t and "las 5 ya están en la app" in t, t[:300])
    caso("cada cosa cuenta donde debe: dos deudas, dos gastos, un ingreso, una ficha y una nota", [a1[k] - a0[k] for k in ("deudas", "gastos", "ingresos", "fichas", "notas", "entro", "salio")] == [2, 2, 1, 1, 1, 109000, 900], [a0, a1])
    ok = subio(A); de = lambda tabla: [x for x in enNube(tabla) if x.get("dePaquete")]; sube = {k: nube.t.get(k, {}) for k in ("creditos", "egresos", "ingresos", "bitacora")}
    caso("sube a la nube con su cuenta, como cualquier captura suya, y la base no rechazó nada", ok and [len(de(k)) for k in sube] == [2, 2, 1, 1] and all(f.get("subido_por") in (None, SUYA["id"]) for k in sube for f in sube[k].values()) and all((x.get("registradoPor") or {}).get("nombre") == "LUIS DE PRUEBA" for k in ("creditos", "egresos", "ingresos") for x in de(k)) and not nube.rechazos, [ok, nube.detalle[:3], [len(de(k)) for k in sube]])

    # El hecho que dice qué se metió le llega a quien lea el historial: no lleva cantidades ni nombres.
    h = json.dumps([v for v in nube.t["eventos"].values() if v["tipo"] == "paquete_metido"], ensure_ascii=False)
    caso("el hecho que lo guarda no lleva cantidades ni nombres", h != "[]" and not any(x in h for x in ["100000", "Cliente Inventado", "Adelanto", "Grúa"]), h[:400])
    X = aparato(ENC); caso("en el teléfono del encargado no aparece nada de esas deudas", not any(x in X.evaluate("() => JSON.stringify(window.__agroDatos)") for x in ["Adelanto por su cosecha", "100000"])); X.context.close()
    X = aparato(ADM); ir(X, "deudas"); t = cuerpo(X); caso("el administrador sí ve la deuda en Deudas, porque es una deuda como las demás", "Adelanto por su cosecha" in t and "10 nov 2026" in t, t[:500]); X.context.close()

    # ── Otra vez lo mismo: no se repite ──
    A.reload(); A.wait_for_selector("#root > *", state="attached"); A.wait_for_timeout(3500); abre(A); pega(A, TODO)
    caso("después de recargar, pegarlo otra vez dice que ya está todo y no deja repetirlo", renglones(A) == ["ya"] * 5 and A.get_by_role("button", name="No hay nada que meter").is_disabled(), renglones(A)); A.get_by_role("button", name="Quitar", exact=True).click(); A.wait_for_timeout(300)
    lista = A.locator("[aria-label='Lo que ya metiste']"); lista.get_by_role("button").first.click(); A.wait_for_timeout(300); t = lista.inner_text()
    caso("la lista de lo que ya metió dice cada cosa", "Las cuentas de noviembre" in t and "Deuda con Cliente Inventado: Costales, $1,500, del 10 nov 2026 (y su gasto)" in t and "Nota: Se revisaron" in t, t)
    lista.get_by_role("button", name="Copiar para Claude").click(); A.wait_for_timeout(300); c = A.evaluate("() => navigator.clipboard.readText()"); caso("y se puede copiar lo que pasó para Claude", c.startswith("Metido en AgroGestión el ") and "5 de 5." in c and "3. Gasto: Grúa para la bomba, $900" in c, c[:300])

    # ── El mismo paquete en dos aparatos sin señal es uno ──
    B = aparato(SUYA)
    for pg in (A, B): pg.context.set_offline(True); abre(pg); pega(pg, UNO); pg.get_by_role("button", name="Meter 1 cosa").click(); pg.wait_for_timeout(900)
    for pg in (A, B): pg.context.set_offline(False); pg.wait_for_timeout(800); subio(pg)
    A.reload(); A.wait_for_selector("#root > *", state="attached"); A.wait_for_timeout(4000)
    caso("metido sin señal en dos aparatos queda una sola vez", len([x for x in enNube("egresos") if x.get("concepto") == "Llanta del remolque"]) == 1 and A.evaluate(CUENTAS)["gastos"] == a1["gastos"] + 1, [A.evaluate(CUENTAS), a1]); B.context.close()

    # ── Lo que se parece a algo que ya está, y lo que no se puede ──
    abre(A); pega(A, RARO); t = cuerpo(A); caso("lo que se parece a otro no entra solo, y lo que no se puede dice por qué", renglones(A) == ["parecida", "mal"] and "Llanta del remolque" in t and "No hay una parcela que se llame \"NO EXISTE\"" in t and A.get_by_role("button", name="No hay nada que meter").count() == 1, [renglones(A), t[:600]])
    dice = lambda pg, t: (pg.get_by_role("radio", name=t).check(), pg.wait_for_timeout(300)); quita = lambda pg: (pg.get_by_role("button", name="Quitar", exact=True).click(), pg.wait_for_timeout(300))
    dice(A, "Es otro: que entre"); caso("si él dice que es otro, sí entra", A.get_by_role("button", name="Meter 1 cosa").count() == 1); dice(A, "No meterlo"); caso("y si se arrepiente, no", A.get_by_role("button", name="No hay nada que meter").count() == 1); quita(A)
    # La otra mitad ya estaba: el gasto (pagado) y ahora su deuda. Es el mismo: se ligan y no cuesta dos veces.
    c0 = A.evaluate(CUENTAS); pega(A, FIADO); t = cuerpo(A); caso("si el gasto ya estaba capturado como pagado, lo dice y pregunta si es el mismo", renglones(A) == ["parecida"] and "Ya hay un gasto por esa cantidad el 15 nov 2026: Llanta del remolque" in t and A.get_by_role("radio", name="Es el mismo").count() == 1, t[:700])
    caso("y las tres respuestas caben en un teléfono angosto", (A.set_viewport_size({"width": 320, "height": 640}), A.wait_for_timeout(300), A.evaluate("document.documentElement.scrollWidth"))[2] <= 320); A.set_viewport_size({"width": 390, "height": 820})
    dice(A, "Es el mismo"); A.get_by_role("button", name="Meter 1 cosa").click(); A.wait_for_timeout(1200); c1 = A.evaluate(CUENTAS); caso("si es el mismo, queda su deuda, el gasto es uno, y ya no cuenta como dinero que salió", "Listo: 1 cosa entró" in cuerpo(A) and "ya está en la app" in cuerpo(A) and [c1[k] - c0[k] for k in ("deudas", "gastos", "salio")] == [1, 0, -700], [c0, c1])
    A.locator("[aria-label='Lo que ya metiste']").get_by_role("button", name="Deshacer todo").first.click(); A.wait_for_timeout(1500); c2 = A.evaluate(CUENTAS); caso("y al deshacerlo el gasto queda como estaba", [c2[k] - c0[k] for k in ("deudas", "gastos", "salio")] == [0, 0, 0], [c0, c2])
    # Lo que alguien canceló no revive por pegar el texto otra vez.
    A.evaluate("() => { const e = window.__agroDatos.egresos.find(x => x.concepto === 'Llanta del remolque'); window.__agro.upd('egresos', { ...e, cancelado: true, motivoCancelacion: 'Estaba repetida', canceladoPor: 'OTRA PERSONA', canceladoEn: new Date().toISOString() }); }"); A.wait_for_timeout(900)
    abre(A); pega(A, UNO); t = cuerpo(A); caso("lo que alguien canceló no revive callado: dice quién y por qué, y no entra solo", renglones(A) == ["parecida"] and "Ya había entrado y OTRA PERSONA lo canceló: Estaba repetida." in t and A.get_by_role("button", name="No hay nada que meter").count() == 1, t[:600]); quita(A)

    # ── Abrirlo de un archivo ──
    with tempfile.NamedTemporaryFile("w", suffix=".txt", delete=False, encoding="utf8") as f: f.write(TODO)
    A.get_by_label("Abrir el archivo de Claude").set_input_files(f.name); A.wait_for_timeout(700); caso("también se puede abrir de un archivo", renglones(A) == ["ya"] * 5, renglones(A)); os.unlink(f.name); A.get_by_role("button", name="Quitar", exact=True).click(); A.wait_for_timeout(300)

    # ── Deshacerlo completo ──
    a2 = A.evaluate(CUENTAS); fila = A.locator("[aria-label='Lo que ya metiste'] button", has_text="Las cuentas de noviembre"); fila.click(); A.wait_for_timeout(300); A.get_by_role("button", name="Deshacer todo").first.click(); A.wait_for_timeout(1500); a3 = A.evaluate(CUENTAS); t = cuerpo(A)
    caso("para deshacer pide el motivo, y lo deshace completo: las cuentas regresan a como estaban", any("¿Por qué se deshace" in d for d in A.dialogos) and "Se deshizo \"Las cuentas de noviembre\"" in t and [a2[k] - a3[k] for k in ("deudas", "gastos", "ingresos", "fichas", "notas", "entro", "salio")] == [2, 2, 1, 1, 1, 109000, 900], [a2, a3, t[:300]])
    subio(A); deEse = lambda tabla: [x for x in de(tabla) if x["dePaquete"]["id"] == "prueba-1"]; caso("el dinero no se borró: queda cancelado con su motivo y con quién", len(deEse("creditos")) == 2 and all(x.get("cancelado") and "Me equivoqué de mes" in x["motivoCancelacion"] and x["canceladoPor"] == "LUIS DE PRUEBA" and not x["borrado"] for x in deEse("creditos") + deEse("egresos") + deEse("ingresos")), deEse("creditos")[:1])
    ir(A, "bitacora"); t = cuerpo(A); caso("y queda en la bitácora con su nombre: no se esconde", "Me equivoqué de mes" in t and "LUIS DE PRUEBA" in t, t[:600])
    abre(A); pega(A, TODO); caso("y si hace falta, se puede volver a meter", renglones(A) == ["lista"] * 5, renglones(A)); A.get_by_role("button", name="Meter 5 cosas").click(); A.wait_for_timeout(1200); a4 = A.evaluate(CUENTAS)
    caso("y vuelve a contar igual, una sola vez", all(a4[k] == a2[k] for k in ("deudas", "gastos", "ingresos", "fichas", "notas", "entro", "salio")), [a2, a4]); ok = subio(A); caso("la base no rechazó ningún registro por identificador ocupado", ok and not nube.ocupados, nube.ocupados[:4])

    # ── Dos guardados seguidos del mismo registro: en la nube queda lo último, aunque el primero se tarde ──
    detenidos = []
    def porTurno(r):
        if r.request.method == "POST" and "/rest/v1/ingresos" in r.request.url and not detenidos: detenidos.append(r); return
        nube(r)
    A.context.route(N.NUBE + "/**", porTurno); A.evaluate("() => { const g = window.__agroDatos.ingresos[0]; window.__agro.upd('ingresos', { ...g, notas: 'LO PRIMERO' }); window.__agro.upd('ingresos', { ...g, notas: 'LO ULTIMO' }); }"); A.wait_for_timeout(1500)
    nota = lambda: [x.get("notas") for x in enNube("ingresos") if x.get("notas")]; caso("mientras el primero no llega, el segundo espera su turno", len(detenidos) == 1 and nota() == [], [len(detenidos), nota()])
    if detenidos: nube(detenidos[0])
    for _ in range(20):
        A.wait_for_timeout(300)
        if nota() == ["LO ULTIMO"]: break
    A.wait_for_timeout(600); caso("y en la nube queda lo último que se dijo", nota() == ["LO ULTIMO"] and subio(A), nota()); A.context.unroute(N.NUBE + "/**", porTurno)

    # ── En la computadora ──
    C = aparato(SUYA, 1280, 800); caso("en la computadora sale en la columna del menú y abre", C.get_by_role("button", name=BOTON).count() == 1 and (C.get_by_role("button", name=BOTON).click(), C.wait_for_timeout(900), PANTALLA in cuerpo(C))[2]); C.context.close()
    caso("ninguna pantalla tronó", not errs, errs[:2]); b.close()
print(f"\n{sum(res)}/{len(res)} pasan"); sys.exit(0 if all(res) else 1)

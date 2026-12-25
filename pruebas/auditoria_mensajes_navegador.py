"""AUDITORÍA FUNCIONAL · MENSAJES con cuentas y dos teléfonos: el encargado dice una compra en un grupo, AgroGestión
pregunta lo que falta, el administrador lo completa DESDE OTRO TELÉFONO y la confirma: nace UN gasto con el rastro de quién
lo dijo y quién lo confirmó; la plática no genera nada; recargar no lo duplica. (La privacidad de las conversaciones la
cuida la base y se ataca en `npm run test:base`.)
Uso:  VITE_SUPABASE_URL=http://localhost:5199 VITE_SUPABASE_ANON_KEY=prueba npx vite --port 5174 &
      python3 pruebas/auditoria_mensajes_navegador.py          (FOTOS=/ruta para guardar capturas)"""
import sys as _sys, pathlib as _pl; _sys.path.insert(0, str(_pl.Path(__file__).parent / "apoyo")); import dialogos as _preguntas
import base64, json as _json, os, pathlib, sys
sys.path.insert(0, str(pathlib.Path(__file__).parent / "apoyo")); import nube_entera as N
from playwright.sync_api import sync_playwright
URL = "http://localhost:5174/"; HOY = "2026-11-23"
FOTOS = os.environ.get("FOTOS"); VER = os.environ.get("VER")
res = []
def caso(n, ok, det=""): res.append(bool(ok)); print(("PASA  " if ok else "FALLA ") + n + (" — " + str(det)[:900] if det and (not ok or VER) else ""), flush=True)
plano = lambda t: t.replace("\n", " | ")
ADM = N.cuenta(1, "admin@prueba.invalid", "ADMIN DE PRUEBA", "superadmin"); ENC = N.cuenta(2, "encargado@prueba.invalid", "ENCARGADO DE PRUEBA", "encargado")
nube = N.Nube([ADM, ENC]); E = {"_espacio": "localhost"}; V = "2026-11-01T00:00:00Z"; t = nube.t
t["ranchos"] = {"r1": {"id": "r1", "nombre": "RANCHO INVENTADO", "datos": {"hectareas": 40, **E}, "actualizado": V}}
ir = lambda pg, p: (pg.evaluate("p => window.__agroIr(p)", "home"), pg.wait_for_timeout(250), pg.evaluate("p => window.__agroIr(p)", p), pg.wait_for_timeout(700))
def foto(pg, nombre):
    if FOTOS: pathlib.Path(FOTOS).mkdir(parents=True, exist_ok=True); pg.screenshot(path=f"{FOTOS}/{nombre}.png", full_page=True)
COLA = "() => JSON.parse(localStorage.getItem('agro_cola_v8:localhost') || '[]').length"
def subio(pg, seg=40):
    for _ in range(seg * 2):
        pg.wait_for_timeout(500)
        if pg.evaluate(COLA) == 0: return True
    return False
datos = lambda pg: pg.evaluate("() => { const d = window.__agroDatos; return { chat: d.chat || [], egr: d.egresos || [], conv: (d.eventos || []).filter(e => e.tipo === 'conversacion').map(e => e.datos) }; }")
def manda(pg, texto): pg.locator("textarea").first.fill(texto); pg.get_by_role("button", name="Mandar").click(); pg.wait_for_timeout(700)

with sync_playwright() as p:
    b = p.chromium.launch(); errs = []
    def aparato(cuenta_):
        ctx = b.new_context(viewport={"width": 390, "height": 820}, timezone_id="America/Mexico_City", service_workers="block", device_scale_factor=2 if FOTOS else 1)
        ctx.route("**/*", lambda r: r.continue_() if "localhost" in r.request.url else r.abort()); ctx.route(N.NUBE + "/**", nube)
        pg = ctx.new_page(); pg.on("pageerror", lambda e: errs.append(str(e) + " @ " + (e.stack or "")[:400])); pg.on("dialog", lambda d: d.accept("no aplica")); _preguntas.conectar(pg, lambda d: d.accept("no aplica"))
        pg.clock.install(time=f"{HOY}T10:00:00-06:00"); pg.goto(URL); pg.wait_for_selector("#root > *", state="attached"); pg.wait_for_timeout(1500)
        pg.get_by_placeholder("Tu correo o tu PIN").fill(cuenta_["correo"]); pg.get_by_placeholder("Contraseña", exact=True).fill("contrasena-larga-1"); pg.get_by_role("button", name="Entrar").click()
        for _ in range(30):
            pg.wait_for_timeout(300)
            if pg.locator(".login-bg").count() == 0: break
        pg.wait_for_timeout(2500); return pg
    C = aparato(ENC); ir(C, "chat")
    C.get_by_role("button", name="Nueva conversación").click(); C.wait_for_timeout(200); C.get_by_role("button", name="Nuevo grupo").click(); C.wait_for_timeout(200)
    C.get_by_label("Nombre del grupo").fill("COMPRAS INVENTADAS"); C.get_by_text("Todos los de Administración").click(); C.get_by_role("button", name="Abrir").click(); C.wait_for_timeout(500)
    manda(C, "Compramos tres kilos de clavos."); manda(C, "Ok, gracias"); tx = plano(C.locator("body").inner_text()); foto(C, "01-encargado")
    caso("AgroGestión propone el gasto y pregunta cuánto costó, sin que nadie le hable", "¿Cuánto costó?" in tx, tx[-600:])
    caso("la plática («ok, gracias») no genera propuestas", [len(m["propuestas"]) for m in datos(C)["chat"] if m.get("texto") == "Ok, gracias"] == [0])
    caso("subió", subio(C))
    # Enviado · recibido · leído (hoja 61)
    pal = lambda pg, texto: pg.locator(".msj-burbuja", has_text=texto).last.locator(".msj-palomitas")
    C.wait_for_timeout(4500)
    caso("ya subido, mi mensaje dice «Enviado» con una palomita (nadie lo ha recibido)", pal(C, "Ok, gracias").count() == 1 and pal(C, "Ok, gracias").get_attribute("aria-label").startswith("Enviado") and "✓✓" not in pal(C, "Ok, gracias").inner_text(), pal(C, "Ok, gracias").get_attribute("aria-label") if pal(C, "Ok, gracias").count() else "sin palomitas")
    A = aparato(ADM); ir(A, "chat"); tx = plano(A.locator(".msj-lista").inner_text())
    caso("en el teléfono del administrador aparece el grupo de su puesto con algo por confirmar", "COMPRAS INVENTADAS" in tx and "por confirmar" in tx, tx[:600])
    A.locator(".msj-conv", has_text="COMPRAS INVENTADAS").click(); A.wait_for_timeout(500)
    manda(A, "20 pesos el kilo")
    gastos = [pp for m in datos(A)["chat"] for pp in m["propuestas"] if pp["tipo"] == "gasto"]
    caso("«20 pesos el kilo», dicho desde OTRO teléfono, completa la misma compra: 3 × 20 = 60", len(gastos) == 1 and gastos[0]["monto"] == 60, gastos)
    bur = A.locator(".msj-burbuja", has=A.locator(".msj-prop-chip")).filter(has_text="Compramos tres kilos").first; bur.locator(".msj-prop-chip").click(); A.wait_for_timeout(200); bur.get_by_role("button", name="Sí").click(); A.wait_for_timeout(700); foto(A, "02-confirmado")
    e = datos(A)["egr"]
    caso("al confirmar nace UN gasto de $60 con quién lo dijo y quién lo confirmó", len(e) == 1 and e[0]["monto"] == 60 and e[0]["origen"]["dijo"] == "ENCARGADO DE PRUEBA" and "ADMIN DE PRUEBA" in str(e[0]["origen"]), [(x.get("monto"), x.get("origen")) for x in e])
    caso("subió", subio(A))
    # LOS MENSAJES LLEGAN EN SEGUNDOS (8 dic): el encargado sigue con el grupo abierto y NO recarga.
    llego = False
    for _ in range(24):
        C.wait_for_timeout(500)
        if C.locator(".msj-burbuja", has_text="20 pesos el kilo").count(): llego = True; break
    caso("lo que escribió el administrador le llega al encargado en segundos, sin recargar ni salir de la conversación", llego, plano(C.locator("body").inner_text())[-400:])
    C.reload(); C.wait_for_selector("#root > *", state="attached"); C.wait_for_timeout(4500)
    caso("el encargado, al recargar, ve el gasto confirmado, una sola vez", [x["monto"] for x in datos(C)["egr"]] == [60], [x.get("monto") for x in datos(C)["egr"]])
    ir(C, "chat"); C.locator(".msj-conv", has_text="COMPRAS INVENTADAS").click(); C.wait_for_timeout(2500)
    et = pal(C, "Ok, gracias").get_attribute("aria-label") if pal(C, "Ok, gracias").count() else ""
    caso("cuando el administrador abrió el grupo, al encargado le sale «Leído por 1» con doble palomita (es un puesto completo: no dice de cuántos)", et.startswith("Leído por 1.") and "✓✓" in pal(C, "Ok, gracias").inner_text(), et)
    pal(C, "Ok, gracias").click(); C.wait_for_timeout(300); quien = plano(" ".join(C.locator(".msj-quien").all_inner_texts()))
    caso("y al tocarlo dice quién lo leyó", "Lo leyó: ADMIN DE PRUEBA" in quien and "puesto completo" in quien, quien)
    caso("lo que dijo el otro no lleva palomitas (sólo las mías)", C.locator(".msj-burbuja", has_text="20 pesos el kilo").last.locator(".msj-palomitas").count() == 0)
    caso("las marcas no guardan ningún texto: sólo hasta qué hora recibió y leyó cada quien", all(set(l) == {"conversacion", "miembro", "nombre", "recibido", "leido"} for l in nube.lecturas.values()) and len(nube.lecturas) >= 2, list(nube.lecturas.values())[:2])
    A.reload(); A.wait_for_selector("#root > *", state="attached"); A.wait_for_timeout(4500)
    r_ = A.evaluate("() => JSON.parse(JSON.stringify(window.__agroCuentas().resultado))")
    caso("recargar el teléfono del administrador tampoco lo duplica", len(datos(A)["egr"]) == 1, [(x.get("monto"), x.get("categoria"), x.get("destinoInsumo")) for x in datos(A)["egr"]])
    caso("y el gasto cuenta una vez en Finanzas (o queda por clasificar si es de insumos)", r_["egresos"] + r_["porClasificar"]["monto"] == 60, (r_["egresos"], r_["porClasificar"]))
    # UNA CAPTURA DEL GRUPO DE WHATSAPP (6 dic): se manda en la conversación con AgroGestión y se pide leerla como chat.
    LEIDO = {"ok": True, "fuente": "ia", "tipo": "conversacion", "transcripcion": "…", "noSeLeyo": [], "avisos": [], "uso": {"microusd": 1200}, "campos": {"mensajes": [
        {"quien": "Chuy Rancho", "dia": "ayer", "hora": "18:40", "texto": "Compré 20 litros de diésel en 560 pesos"},
        {"quien": "Chuy Rancho", "dia": "ayer", "hora": "18:41", "texto": "[foto]"},
        {"quien": "Pepe", "dia": "hoy", "hora": "7:05", "texto": "buenos días"}]}}
    pedidos = []
    def lee(r):
        pedidos.append(_json.loads(r.request.post_data or "{}").get("tipo")); r.fulfill(status=200, content_type="application/json", headers={"Access-Control-Allow-Origin": "*"}, body=_json.dumps(LEIDO))
    A.context.route(N.NUBE + "/functions/v1/leer-papel", lee)
    ir(A, "chat"); A.locator(".msj-conv").first.click(); A.wait_for_timeout(500)
    png = pathlib.Path(__file__).parent / "apoyo" / "captura_de_mentira.png"
    if not png.exists(): png.write_bytes(base64.b64decode("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="))
    A.get_by_label("Adjuntar foto").set_input_files(str(png)); A.wait_for_timeout(400); A.get_by_role("button", name="Mandar").click(); A.wait_for_timeout(900)
    caso("mandar la captura no la lee sola (la lectura pagada se pide)", pedidos == [], pedidos)
    A.get_by_role("button", name="Es captura de un chat: leer sus mensajes").last.click(); A.wait_for_timeout(1500); foto(A, "03-captura")
    tx = plano(A.locator("body").inner_text())
    caso("se pide leerla como chat, y dice cuántos mensajes leyó y cuántas propuestas quedaron", pedidos == ["conversacion"] and "Se leyeron 2 mensaje(s) de la captura (1 eran foto, audio o sticker): quedaron 1 propuesta(s)" in tx, (pedidos, tx[-700:]))
    m = [x for x in datos(A)["chat"] if x.get("foto") and x["propuestas"]][-1]; pr = m["propuestas"][0]
    caso("la propuesta es el diésel, con quién lo dijo en el grupo y cuándo; el saludo no generó nada", len(m["propuestas"]) == 1 and pr["tipo"] == "gasto" and pr["monto"] == 560 and pr["delGrupo"]["quien"] == "Chuy Rancho" and pr["delGrupo"]["fecha"] == "2026-11-22", m["propuestas"])
    caso("la propuesta dice quién lo dijo en el grupo y a qué hora", "Lo dijo Chuy Rancho en el grupo el 22 nov 2026 a las 18:40" in tx, tx[-700:])
    caso("y al mandar la foto, AgroGestión dijo cómo leerla (como papel o como captura de un chat)", "si es una captura de un chat, toca «Es captura de un chat»" in tx, tx[-400:])
    A.get_by_role("button", name="Guardar Gasto de $560").last.click(); A.wait_for_timeout(800)
    e = [x for x in datos(A)["egr"] if x.get("monto") == 560]
    caso("confirmada, queda UN gasto de $560 del día que se dijo, con Chuy (en el grupo) como quien lo dijo y el administrador como quien confirmó", len(e) == 1 and e[0]["fecha"] == "2026-11-22" and e[0]["origen"]["dijo"] == "Chuy Rancho (en el grupo)" and e[0]["origen"]["confirmo"] == "ADMIN DE PRUEBA", [(x.get("fecha"), x.get("origen")) for x in e])
    caso("subió", subio(A))
    caso("ninguna pantalla tronó", not errs, errs[:3])
    caso("la nube no rechazó ningún registro por identificador ocupado", not nube.ocupados, nube.ocupados[:3])
    b.close()
print(f"\n{sum(res)} de {len(res)}"); sys.exit(0 if all(res) else 1)

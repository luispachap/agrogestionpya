"""AUDITORÍA FUNCIONAL · DESCARGA MASIVA DEL SAT Y ZIP DE XML, con cuenta y nube de imitación.
El SAT es DE MENTIRA (contesta como el de verdad: primero «en proceso», luego «terminada» con un paquete ZIP) y la
e.firma también (un certificado fabricado en la prueba). Se comprueba: que la e.firma se abre en el teléfono y dice su
RFC; que una contraseña mala lo dice; que las peticiones salen firmadas y la de autenticar sin permiso previo; que el
paquete entra a la bandeja como cualquier XML (lo de después del arranque como gasto por confirmar, lo de antes al
histórico) y nada se registra sin confirmar; que el mismo periodo no se pide dos veces; que NI LA CONTRASEÑA NI LA
LLAVE quedan guardadas en ningún lado del teléfono; que al recargar la e.firma ya no está; y que un ZIP subido a mano
también se abre, sin recibir dos veces lo mismo. Y el CRUCE del mes contra lo capturado: la factura que ya estaba
capturada a mano sin folio se propone con su criterio y se liga (sólo se le anota el folio), el gasto sin factura se dice
como tal con su nota, sube, y otro teléfono ve el mismo cruce.
Uso:  VITE_SUPABASE_URL=http://localhost:5199 VITE_SUPABASE_ANON_KEY=prueba npx vite --port 5174 &
      python3 pruebas/auditoria_sat_navegador.py          (FOTOS=/ruta para guardar capturas)"""
import base64, io, json, os, pathlib, subprocess, sys, tempfile, zipfile
sys.path.insert(0, str(pathlib.Path(__file__).parent / "apoyo")); import nube_entera as N
from playwright.sync_api import sync_playwright
URL = "http://localhost:5174/"; HOY = "2026-12-06"; CONTRA = "Contra-De-Prueba-9"
FOTOS = os.environ.get("FOTOS"); VER = os.environ.get("VER")
res = []
def caso(n, ok, det=""): res.append(bool(ok)); print(("PASA  " if ok else "FALLA ") + n + (" — " + str(det)[:900] if det and (not ok or VER) else ""), flush=True)
plano = lambda t: t.replace("\n", " | ")
ADM = N.cuenta(1, "admin@prueba.invalid", "ADMIN DE PRUEBA", "superadmin")
nube = N.Nube([ADM], inicio="2026-11-20"); E = {"_espacio": "localhost"}; V = "2026-11-01T00:00:00Z"; t = nube.t
t["ranchos"] = {"r1": {"id": "r1", "nombre": "RANCHO INVENTADO", "datos": {"hectareas": 40, **E}, "actualizado": V}}
# Para el cruce: la manguera de la tercera factura ya se había capturado a mano (sin folio) y un flete que no tiene factura.
EG_MANGUERA, EG_FLETE = "eg1764200000000ab12cd3", "eg1764200000001ab12cd4"
t["egresos"] = {EG_MANGUERA: {"id": EG_MANGUERA, "fecha": "2026-11-27", "datos": {"concepto": "Manguera", "proveedor": "Agroquímicos de prueba", "monto": 75, "categoria": "herramientas", **E}, "actualizado": V},
                EG_FLETE: {"id": EG_FLETE, "fecha": "2026-11-26", "datos": {"concepto": "Flete de material", "proveedor": "Fletes Juan", "monto": 500, "categoria": "transporte", **E}, "actualizado": V}}
d = pathlib.Path(tempfile.mkdtemp())
subprocess.run(["node", str(pathlib.Path(__file__).parent / "apoyo" / "efirma_de_mentira.mjs"), str(d), CONTRA], check=True)
def cfdi(fecha, uuid, total):
    return f'''<?xml version="1.0" encoding="UTF-8"?><cfdi:Comprobante xmlns:cfdi="http://www.sat.gob.mx/cfd/4" Version="4.0" Folio="9" Fecha="{fecha}T10:00:00" SubTotal="{total}" Moneda="MXN" Total="{total}" TipoDeComprobante="I" FormaPago="03">
<cfdi:Emisor Rfc="AGR010101AAA" Nombre="AGROQUIMICOS DE PRUEBA SA DE CV"/><cfdi:Receptor Rfc="XAXX010101000" Nombre="RANCHO DE PRUEBA"/>
<cfdi:Conceptos><cfdi:Concepto Cantidad="1" Unidad="PIEZA" Descripcion="MANGUERA DE PRUEBA" ValorUnitario="{total}" Importe="{total}"/></cfdi:Conceptos>
<cfdi:Complemento><tfd:TimbreFiscalDigital xmlns:tfd="x" UUID="{uuid}"/></cfdi:Complemento></cfdi:Comprobante>'''
U1, U2, U3 = "AAAAAAAA-0000-1111-2222-333333333333", "BBBBBBBB-0000-1111-2222-333333333333", "CCCCCCCC-0000-1111-2222-333333333333"
def zipea(archivos):
    b = io.BytesIO()
    with zipfile.ZipFile(b, "w", zipfile.ZIP_DEFLATED) as z:
        for n, c in archivos: z.writestr(n, c)
    return b.getvalue()
PAQUETE = base64.b64encode(zipea([(f"{U1}.xml", cfdi("2026-11-25", U1, "1450.00")), (f"{U2}.xml", cfdi("2026-11-10", U2, "320.00"))])).decode()
(d / "portal.zip").write_bytes(zipea([(f"{U1}.xml", cfdi("2026-11-25", U1, "1450.00")), (f"otra/{U3}.xml", cfdi("2026-11-28", U3, "75.00"))]))

# El SAT de mentira: contesta como el de verdad y anota todo lo que le llega.
SAT = """window.__satLog = []; window.__satVerifica = 0;
window.__agroSat = async ({ paso, sobre, token }) => {
  window.__satLog.push({ paso, token: token || null, firmado: /<SignatureValue>[A-Za-z0-9+/=]{40,}<\\/SignatureValue>/.test(sobre), sobre });
  await new Promise(r => setTimeout(r, 120));
  const env = (x) => ({ estado: 200, cuerpo: `<s:Envelope xmlns:s="http://schemas.xmlsoap.org/soap/envelope/"><s:Body>${x}</s:Body></s:Envelope>` });
  if (paso === "autentica") return env(`<AutenticaResponse xmlns="http://DescargaMasivaTerceros.gob.mx"><AutenticaResult>TOKEN-DE-MENTIRA</AutenticaResult></AutenticaResponse>`);
  if (token !== "TOKEN-DE-MENTIRA") return { estado: 500, cuerpo: `<s:Fault><faultstring>sin token</faultstring></s:Fault>` };
  if (paso === "solicita_recibidos") return env(`<SolicitaDescargaRecibidosResponse><SolicitaDescargaRecibidosResult IdSolicitud="SOL-0001" RfcSolicitante="XAXX010101000" CodEstatus="5000" Mensaje="Solicitud Aceptada"/></SolicitaDescargaRecibidosResponse>`);
  if (paso === "verifica") { window.__satVerifica++;
    return window.__satVerifica < 2 ? env(`<VerificaSolicitudDescargaResult CodEstatus="5000" EstadoSolicitud="2" CodigoEstadoSolicitud="5000" NumeroCFDIs="0" Mensaje="Solicitud Aceptada"/>`)
      : env(`<VerificaSolicitudDescargaResult CodEstatus="5000" EstadoSolicitud="3" CodigoEstadoSolicitud="5000" NumeroCFDIs="2" Mensaje="Solicitud Aceptada"><IdsPaquetes>PAQ-0001_01</IdsPaquetes></VerificaSolicitudDescargaResult>`); }
  if (paso === "descarga") return { estado: 200, cuerpo: `<s:Envelope><s:Header><h:respuesta xmlns:h="x" CodEstatus="5000" Mensaje="Solicitud Aceptada"/></s:Header><s:Body><RespuestaDescargaMasivaTercerosSalida><Paquete>__PAQUETE__</Paquete></RespuestaDescargaMasivaTercerosSalida></s:Body></s:Envelope>` };
  return { error: "x", dice: "paso desconocido" };
};""".replace("__PAQUETE__", PAQUETE)

ir = lambda pg, p: (pg.evaluate("p => window.__agroIr(p)", "home"), pg.wait_for_timeout(250), pg.evaluate("p => window.__agroIr(p)", p), pg.wait_for_timeout(700))
def foto(pg, nombre):
    if FOTOS: pathlib.Path(FOTOS).mkdir(parents=True, exist_ok=True); pg.screenshot(path=f"{FOTOS}/{nombre}.png", full_page=True)
de = lambda pg, tipo: pg.evaluate("t => (window.__agroDatos.eventos || []).filter(e => e.tipo === t)", tipo)
egresos = lambda pg: pg.evaluate("() => window.__agroDatos.egresos.filter(e => !e.cancelado)")
# Todo lo que el teléfono guardó: el cajón, la cola y la base del navegador, en un solo texto.
GUARDADO = """async () => { let t = JSON.stringify(Object.fromEntries(Object.keys(localStorage).map(k => [k, localStorage.getItem(k)])));
  for (const db of (await indexedDB.databases())) { const b = await new Promise(r => { const p = indexedDB.open(db.name); p.onsuccess = () => r(p.result); p.onerror = () => r(null); }); if (!b) continue;
    for (const s of b.objectStoreNames) { const v = await new Promise(r => { try { const q = b.transaction(s).objectStore(s).getAll(); q.onsuccess = () => r(q.result); q.onerror = () => r([]); } catch { r([]); } }); t += JSON.stringify(v); } b.close(); }
  return t; }"""

with sync_playwright() as p:
    b = p.chromium.launch(); errs = []
    ctx = b.new_context(viewport={"width": 390, "height": 820}, timezone_id="America/Mexico_City", service_workers="block", device_scale_factor=2 if FOTOS else 1)
    ctx.route("**/*", lambda r: r.continue_() if "localhost" in r.request.url else r.abort()); ctx.route(N.NUBE + "/**", nube)
    ctx.add_init_script(SAT)
    A = ctx.new_page(); A.on("pageerror", lambda e: errs.append(str(e) + " @ " + (e.stack or "")[:400]))
    A.clock.install(time=f"{HOY}T11:00:00-06:00"); A.goto(URL); A.wait_for_selector("#root > *", state="attached"); A.wait_for_timeout(1500)
    A.get_by_placeholder("Tu correo o tu PIN").fill(ADM["correo"]); A.get_by_placeholder("Contraseña", exact=True).fill("contrasena-larga-1"); A.get_by_role("button", name="Entrar").click()
    for _ in range(30):
        A.wait_for_timeout(300)
        if A.locator(".login-bg").count() == 0: break
    A.wait_for_timeout(2500)
    ir(A, "importar")
    caso("en Importar documentos está la pestaña Del SAT", A.locator(".tab-pill", has_text="Del SAT").count() == 1)
    A.locator(".tab-pill", has_text="Del SAT").click(); A.wait_for_timeout(300)
    tx = plano(A.locator("body").inner_text())
    caso("la pantalla dice que la e.firma no se guarda en ningún lado", "no se guarda en ningún lado" in tx, tx[:500])
    A.get_by_label("Certificado de la e.firma (.cer)").set_input_files(str(d / "prueba.cer"))
    A.get_by_label("Llave privada de la e.firma (.key)").set_input_files(str(d / "prueba.key"))
    A.get_by_label("Contraseña de la e.firma").fill("no-es-esta")
    A.get_by_role("button", name="Abrir la e.firma").click(); A.wait_for_timeout(2500)
    al = A.get_by_role("alert").all_inner_texts()
    caso("con una contraseña mala lo dice en la pantalla y no abre", any("contraseña" in x for x in al) and A.get_by_role("button", name="Pedir al SAT").count() == 0, al)
    caso("y la contraseña escrita se borra del campo", A.get_by_label("Contraseña de la e.firma").input_value() == "")
    A.get_by_label("Contraseña de la e.firma").fill(CONTRA)
    A.get_by_role("button", name="Abrir la e.firma").click(); A.wait_for_timeout(2500)
    tx = plano(A.locator("body").inner_text()); foto(A, "01-efirma-abierta")
    caso("con la buena se abre y dice su RFC y que está abierta en este aparato", "XAXX010101000" in tx and "e.firma abierta en este aparato" in tx, tx[:500])
    caso("de entrada se pide el mes pasado completo", A.get_by_label("Desde").input_value() == "2026-11-01" and A.get_by_label("Hasta").input_value() == "2026-11-30")
    A.get_by_role("button", name="Pedir al SAT").click(); A.wait_for_timeout(2500)
    log = A.evaluate("() => window.__satLog.map(x => ({ paso: x.paso, token: x.token, firmado: x.firmado }))")
    tx = plano(A.locator("body").inner_text()); foto(A, "02-pedida")
    caso("se autentica primero (sin permiso previo) y luego se pide con el permiso, todo firmado", [x["paso"] for x in log][:3] == ["autentica", "solicita_recibidos", "verifica"] and log[0]["token"] is None and all(x["firmado"] for x in log) and log[1]["token"] == "TOKEN-DE-MENTIRA", log)
    sobre = A.evaluate("() => window.__satLog[1].sobre")
    caso("la petición es de las recibidas del RFC, del 1 al 30 de noviembre", 'RfcReceptor="XAXX010101000"' in sobre and 'FechaInicial="2026-11-01T00:00:00"' in sobre and 'FechaFinal="2026-11-30T23:59:59"' in sobre, sobre[:300])
    caso("ninguna petición lleva la contraseña ni la llave privada", not any(CONTRA in x or "PRIVATE" in x for x in A.evaluate("() => window.__satLog.map(x => x.sobre)")))
    caso("mientras el SAT la arma, la lista lo dice", "El SAT la está armando" in tx and "Recibidas · 2026-11-01 a 2026-11-30" in tx, tx[-500:])
    caso("y todavía no entra nada a la bandeja", len(de(A, "doc_recibido")) == 0)
    A.get_by_role("button", name="Preguntar cómo va").click()
    A.wait_for_function("() => document.body.innerText.includes('Bajada a la bandeja')", timeout=30000); A.wait_for_timeout(800)
    tx = plano(A.locator("body").inner_text()); foto(A, "03-bajada")
    rec = de(A, "doc_recibido"); lei = {e["datos"]["docId"]: e["datos"] for e in de(A, "doc_leido")}; nom = {e["id"]: e["datos"]["nombre"] for e in rec}; est = {nom[k]: v for k, v in lei.items()}
    rutas = sorted(e["datos"].get("ruta") or "" for e in rec)
    caso("cuando el SAT termina, el paquete se baja y sus dos XML entran a la bandeja", len(rec) == 2 and all("SAT recibidas 2026-11-01 a 2026-11-30 paquete 1.zip" in r for r in rutas), rutas)
    caso("la factura de después del arranque se propone como gasto y la de antes va al histórico", est.get(f"{U1}.xml", {}).get("n") == {"egresos": 1} and est.get(f"{U2}.xml", {}).get("n") == {"historico": 1}, est)
    caso("pero no se registra ningún gasto hasta confirmarlo", len(egresos(A)) == 2 and not any(e.get("uuid") for e in egresos(A)))
    caso("la pantalla dice que ya está en la bandeja y que nada se registra sin confirmar", "ya está en la bandeja" in tx and "Nada se registra hasta que lo confirmes" in tx, tx[:600])
    A.get_by_role("button", name="Pedir al SAT").click(); A.wait_for_timeout(800)
    al = A.get_by_role("alert").all_inner_texts()
    caso("el mismo periodo no se vuelve a pedir (el SAT sólo deja pocas veces)", any("ya se pidió" in x for x in al) and [x["paso"] for x in A.evaluate("() => window.__satLog")].count("solicita_recibidos") == 1, al)
    g = A.evaluate(GUARDADO)
    caso("ni la contraseña, ni la llave, ni el certificado quedan guardados en el teléfono", CONTRA not in g and "PRIVATE" not in g and "MIIC" not in g and "TOKEN-DE-MENTIRA" not in g, [x for x in [CONTRA, "PRIVATE", "MIIC", "TOKEN-DE-MENTIRA"] if x in g])
    # Confirmar el gasto propuesto, como siempre.
    A.locator(".tab-pill", has_text="Bandeja").first.click(); A.wait_for_timeout(300)
    A.get_by_label(f"Abrir {U1}.xml").click(); A.wait_for_timeout(400); A.get_by_role("button", name="Incorporar lo marcado").click(); A.wait_for_timeout(600)
    eg = [e for e in egresos(A) if e.get("uuid")]
    caso("al confirmar queda UN gasto con su folio fiscal", len(eg) == 1 and eg[0]["monto"] == 1450 and eg[0]["uuid"] == U1, eg)
    # Un ZIP bajado a mano del portal: trae la misma factura y una nueva en una carpeta.
    A.get_by_label("Escoger archivos para importar").set_input_files(str(d / "portal.zip"))
    A.wait_for_function("() => !document.body.innerText.includes('Leyendo ')", timeout=60000); A.wait_for_timeout(800)
    rec = de(A, "doc_recibido"); nuevo = [e for e in rec if e["datos"]["nombre"] == f"{U3}.xml"]
    caso("un ZIP subido a mano se abre: entra la factura nueva (con su carpeta) y la repetida no", len(rec) == 3 and len(nuevo) == 1 and nuevo[0]["datos"].get("ruta") == "portal.zip/otra" and "ya se habían recibido antes" in A.locator("body").inner_text(), [(e["datos"]["nombre"], e["datos"].get("ruta")) for e in rec])
    # El cruce del mes contra lo capturado.
    A.locator(".tab-pill", has_text="Cruce con lo capturado").click(); A.wait_for_timeout(500)
    tx = plano(A.locator("body").inner_text()); foto(A, "04-cruce")
    caso("el cruce abre en noviembre (el mes con facturas) y lo cuenta", A.get_by_label("Mes del cruce").input_value() == "2026-11" and "Facturas recibidas: 2" in tx and "con su gasto: 1" in tx, tx[:900])
    caso("la factura de la manguera propone el gasto capturado a mano, con el criterio en palabras", "Puede ser este gasto ya capturado" in tx and "mismo importe al centavo · 1 día de diferencia · el nombre coincide" in tx, tx[:1500])
    caso("el flete sale como gasto sin factura, y la manguera dice qué factura puede ser", "Flete de material (Fletes Juan)" in tx and "Puede ser la factura CCCCCCCC" in tx, tx)
    caso("lo de antes del arranque no se cruza", "Anteriores al inicio de operaciones" not in tx or "Facturas recibidas: 2" in tx)
    A.get_by_role("button", name="Es este gasto").click(); A.wait_for_timeout(700)
    st = A.get_by_role("status").all_inner_texts(); eg = {e["id"]: e for e in egresos(A)}
    caso("al decir «es este gasto» se le anota el folio, el importe no cambia y queda quién lo ligó", eg[EG_MANGUERA].get("uuid") == U3 and eg[EG_MANGUERA]["monto"] == 75 and eg[EG_MANGUERA]["ligadoAlSat"]["por"] == "ADMIN DE PRUEBA" and any("El importe no cambió" in x for x in st), (eg.get(EG_MANGUERA), st))
    A.get_by_label("Nota de por qué no tiene factura: Flete de material").fill("el fletero no factura")
    A.get_by_role("button", name="No tiene factura").click(); A.wait_for_timeout(700)
    tx = plano(A.locator("body").inner_text()); eg = {e["id"]: e for e in egresos(A)}
    caso("el flete queda dicho «no tiene factura» con su nota, y el mes ya no tiene nada por revisar", eg[EG_FLETE].get("sinFactura", {}).get("nota") == "el fletero no factura" and eg[EG_FLETE]["monto"] == 500 and "Nada por revisar en este mes" in tx, (eg.get(EG_FLETE), tx[:600]))
    caso("no se creó ningún gasto nuevo", len(egresos(A)) == 3)
    A.wait_for_timeout(2500)
    caso("lo ligado y lo dicho subió a la nube", (nube.t["egresos"][EG_MANGUERA].get("datos") or {}).get("uuid") == U3 and "sinFactura" in json.dumps(nube.t["egresos"][EG_FLETE]), nube.t["egresos"].get(EG_MANGUERA))
    # Otro teléfono de la misma cuenta ve el mismo cruce.
    ctx2 = b.new_context(viewport={"width": 390, "height": 820}, timezone_id="America/Mexico_City", service_workers="block")
    ctx2.route("**/*", lambda r: r.continue_() if "localhost" in r.request.url else r.abort()); ctx2.route(N.NUBE + "/**", nube)
    B = ctx2.new_page(); B.on("pageerror", lambda e: errs.append(str(e))); B.clock.install(time=f"{HOY}T11:10:00-06:00"); B.goto(URL); B.wait_for_selector("#root > *", state="attached"); B.wait_for_timeout(1500)
    B.get_by_placeholder("Tu correo o tu PIN").fill(ADM["correo"]); B.get_by_placeholder("Contraseña", exact=True).fill("contrasena-larga-1"); B.get_by_role("button", name="Entrar").click()
    for _ in range(30):
        B.wait_for_timeout(300)
        if B.locator(".login-bg").count() == 0: break
    B.wait_for_timeout(3000); ir(B, "importar"); B.locator(".tab-pill", has_text="Cruce con lo capturado").click(); B.wait_for_timeout(600)
    tx = plano(B.locator("body").inner_text())
    caso("en otro teléfono el mismo mes sale igual: dos facturas con su gasto y nada por revisar", "con su gasto: 2" in tx and "Nada por revisar en este mes" in tx, tx[:900])
    ctx2.close()
    # Recargar: la e.firma se olvidó; la lista de lo pedido sigue.
    A.reload(); A.wait_for_selector("#root > *", state="attached"); A.wait_for_timeout(3000); ir(A, "importar"); A.locator(".tab-pill", has_text="Del SAT").click(); A.wait_for_timeout(600)
    tx = plano(A.locator("body").inner_text())
    caso("al recargar la e.firma ya no está abierta (hay que volver a escogerla)", A.get_by_label("Certificado de la e.firma (.cer)").count() == 1 and "e.firma abierta" not in tx, tx[:300])
    caso("y lo pedido sigue en la lista, sin nada de la e.firma", "Bajada a la bandeja" in tx and "Recibidas · 2026-11-01 a 2026-11-30" in tx, tx[-400:])
    caso("ninguna pantalla tronó", not errs, errs[:3])
    caso("la nube no rechazó ningún registro por identificador ocupado", not nube.ocupados, nube.ocupados[:3])
    b.close()
print(f"\n{sum(res)} de {len(res)}"); sys.exit(0 if all(res) else 1)

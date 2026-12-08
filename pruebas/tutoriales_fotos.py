"""Las imágenes de «Cómo se hace» (src/tutoriales.js). Cada pantalla, con datos de EJEMPLO (ninguno es del rancho),
tal como se ve hoy: se sacan solas para que el tutorial nunca enseñe una pantalla que ya cambió.
Uso:  npx vite --port 5173 &   →   python3 pruebas/tutoriales_fotos.py
Deja public/tutoriales/<pantalla>.jpg y src/tutorialesFotos.js (la lista de las que hay). Una pantalla que sale
vacía con los datos de ejemplo NO lleva imagen (una pantalla vacía no enseña nada): su tutorial va sólo con texto."""
import sys as _sys, pathlib as _pl; _sys.path.insert(0, str(_pl.Path(__file__).parent / "apoyo")); import dialogos
import hashlib, io, json, os, pathlib, subprocess, sys, tempfile
from playwright.sync_api import sync_playwright
from PIL import Image
aqui = pathlib.Path(__file__).parent; raiz = aqui.parent
# Los mismos datos de ejemplo del material de capacitación (y su forma de entrar y de moverse).
g = {"__file__": str(aqui / "capturas_capacitacion.py")}
sys.argv = [sys.argv[0], tempfile.mkdtemp()]
exec((aqui / "capturas_capacitacion.py").read_text(encoding="utf8").split("def foto(")[0], g)
G, ir = g["g"], g["ir"]
URL = os.environ.get("URL", "http://localhost:5173")
G["URL"] = URL
DE = json.loads(subprocess.check_output(["node", "-e", "import('./src/menu.js').then(m => console.log(JSON.stringify({ de: m.PANTALLAS_DE, todas: Object.keys(m.FUNCIONES) })))"], cwd=raiz))
# Con qué perfil se retrata cada pantalla: el primero que la tiene. «Mis días» y «Reportar», como las ve el trabajador.
ORDEN = [("admin", "Admin", "7391"), ("encargado", "Encargado", "5501"), ("agronomo", "Agrónomo", "5502"), ("dueno", "Dirección", "7392"), ("finanzas", "Finanzas", "7393"), ("trabajador", "Trabajador", "4821")]
PROPIAS = {"mis": "trabajador", "reporte": "trabajador"}
quien = {p: PROPIAS.get(p) or next((r for r, _, _ in ORDEN if p in DE["de"].get(r, [])), None) for p in DE["todas"]}
OCULTA = ".card.tutorial,.tutorial-fila,.card.tutorial-opinion,.avisos-app,.sync-bar{display:none!important}"
ANCHO, ALTO, MINIMO = 390, 620, 160   # lo que se retrata (la parte de arriba de la pantalla) y cuánto texto hace falta para que valga
# Una pantalla que con los datos de ejemplo sale «sin nada» es la misma que la persona ya tiene enfrente: no se retrata.
VACIA = ["Sin aplicaciones", "Sin créditos", "Sin temporadas", "Sin indicaciones", "Sin movimientos registrados", "Todavía no hay", "Aún no hay", "No hay embarques", "no hay nada anotado", "Sin cultivos activos",
         "NO SÉ TU SALDO", "no se ha registrado ninguna", "No se sabe de qué lugar", "nunca", "Sin cosecha", "Todavía no hay animales", "Sin estibas", "No hay bolsas", "Sin lecturas", "0 embarques"]
sal = raiz / "public" / "tutoriales"; sal.mkdir(parents=True, exist_ok=True)
for viejo in sal.glob("*.jpg"): viejo.unlink()
hechas, vacias = {}, []
with sync_playwright() as p:
    b = p.chromium.launch()
    for rol, tarjeta, clave in ORDEN:
        suyas = [x for x in DE["todas"] if quien[x] == rol]
        if not suyas: continue
        ctx = b.new_context(viewport={"width": ANCHO, "height": ALTO}, device_scale_factor=2, timezone_id="America/Mexico_City", service_workers="block")
        ctx.route("**/*", lambda r: r.continue_() if "localhost" in r.request.url else r.abort())
        pg = ctx.new_page(); pg.on("dialog", lambda d: d.accept()); dialogos.conectar(pg, lambda d: d.accept())
        pg.add_init_script("window.__agroInicio = '2026-11-20'"); pg.clock.install(time="2026-11-27T10:05:00-06:00")
        G["sembrar"](pg)
        if not G["entrar"](pg, tarjeta, clave): print("NO ENTRÓ", rol); ctx.close(); continue
        pg.wait_for_timeout(600)
        for pant in suyas:
            try:
                ir(pg, pant); pg.add_style_tag(content=OCULTA); pg.wait_for_timeout(500)
                if pg.get_by_text("Algo salió mal").count(): print("TRONÓ", pant); pg.get_by_role("button", name="Volver al inicio").click(); continue
                letras = pg.evaluate("() => (document.querySelector('.screen')?.innerText || '').trim().length")
                dice = pg.evaluate("() => (document.querySelector('.screen')?.innerText || '')")
                if letras < MINIMO or any(v in dice for v in VACIA): vacias.append(pant); continue
                im = Image.open(io.BytesIO(pg.screenshot())).convert("RGB").resize((ANCHO, ALTO), Image.LANCZOS)
                buf = io.BytesIO(); im.save(buf, "JPEG", quality=60, optimize=True, progressive=True)
                (sal / f"{pant}.jpg").write_bytes(buf.getvalue())
                hechas[pant] = hashlib.sha1(buf.getvalue()).hexdigest()[:8]
            except Exception as e: print("FALTA", pant, str(e)[:100])
        ctx.close()
    b.close()
# La lista de las que hay, con la huella de cada imagen (si la imagen cambia, el teléfono baja la nueva).
lineas = ["// GENERADO por pruebas/tutoriales_fotos.py: no se edita a mano. La imagen de cada pantalla con datos de ejemplo.",
          "export const FOTOS_DE_TUTORIAL = {"] + [f'  "{k}": "/tutoriales/{k}.jpg?v={v}",' for k, v in sorted(hechas.items())] + ["};", ""]
(raiz / "src" / "tutorialesFotos.js").write_text("\n".join(lineas), encoding="utf8")
peso = sum(f.stat().st_size for f in sal.glob("*.jpg"))
print(f"{len(hechas)} imágenes ({peso // 1024} kB) · sin imagen por salir vacías: {', '.join(vacias) or 'ninguna'}")

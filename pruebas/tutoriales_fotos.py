"""Las imágenes de «Cómo se hace» (src/tutoriales.js): UNA POR PASO, con lo que se toca resaltado y su número.
Se sacan de la app de verdad, con datos de EJEMPLO (ninguno es del rancho). Qué se enseña en cada paso está en
pruebas/tutoriales_pasos.py: a dónde ir, qué tocar antes y qué resaltar.
Uso:  npx vite --port 5173 &   →   python3 pruebas/tutoriales_fotos.py [pantalla …]
Deja public/tutoriales/<pantalla>-<paso>.jpg y src/tutorialesFotos.js (no se edita a mano).
SI UNA PANTALLA CAMBIÓ y ya no está lo que un paso resalta, lo dice («NO ENCONTRÓ») y termina con error: así el
tutorial nunca enseña algo que ya no existe. Con nombres de pantallas, sólo rehace ésas (y no reescribe la lista)."""
import hashlib, io, json, os, pathlib, subprocess, sys, tempfile
from playwright.sync_api import sync_playwright
from PIL import Image
aqui = pathlib.Path(__file__).parent; raiz = aqui.parent
solo = [a for a in sys.argv[1:] if not a.startswith("-")]
g = {"__file__": str(aqui / "capturas_capacitacion.py")}
sys.argv = [sys.argv[0], tempfile.mkdtemp()]
exec((aqui / "capturas_capacitacion.py").read_text(encoding="utf8").split("def foto(")[0], g)
G = g["g"]; G["URL"] = os.environ.get("URL", "http://localhost:5173")
sys.path.insert(0, str(aqui)); import tutoriales_pasos as P
P.sembrar_ejemplo(g["S"])
DE = json.loads(subprocess.check_output(["node", "-e", "Promise.all([import('./src/menu.js'), import('./src/tutoriales.js')]).then(([m, t]) => console.log(JSON.stringify({ de: m.PANTALLAS_DE, pasos: Object.fromEntries(Object.entries(t.TUTORIALES).map(([k, v]) => [k, v.pasos.length])) })))"], cwd=raiz))
ORDEN = [("admin", "Admin", "7391"), ("encargado", "Encargado", "5501"), ("agronomo", "Agrónomo", "5502"), ("dueno", "Dirección", "7392"), ("finanzas", "Finanzas", "7393"), ("trabajador", "Trabajador", "4821")]
def rol_de(p): return P.ROL.get(p) or next((r for r, _, _ in ORDEN if p in DE["de"].get(r, [])), None)
OCULTA = ".card.tutorial,.tutorial-fila,.tutorial-en-titulo,.card.tutorial-opinion,.avisos-app,.sync-bar,.ai-fab{display:none!important}"
ANCHO, ALTO, ESCALA = 390, 760, 2
RESALTA = """([r, n]) => { document.getElementById('tut-marco')?.remove(); const d = document.createElement('div'); d.id = 'tut-marco';
  d.style.cssText = `position:fixed;z-index:99999;pointer-events:none;left:${r.x - 5}px;top:${r.y - 5}px;width:${r.width + 10}px;height:${r.height + 10}px;border:3px solid #E4B23F;border-radius:12px;box-shadow:0 0 0 9999px rgba(0,0,0,.52)`;
  const b = document.createElement('div'); b.textContent = n;
  b.style.cssText = 'position:absolute;left:-12px;top:-12px;width:26px;height:26px;border-radius:13px;background:#E4B23F;color:#1b1404;font:700 15px/26px system-ui,sans-serif;text-align:center;box-shadow:0 1px 4px rgba(0,0,0,.5)';
  d.appendChild(b); document.body.appendChild(d); }"""

def busca(pg, m):
    """Lo que se resalta o se toca, dicho en corto: tab:Pozos · boton:+ Nueva · titulo:La báscula · texto:… · campo:… · css:…"""
    clase, _, v = m.partition(":")
    raiz_ = pg.locator(".modal-sheet").last if pg.locator(".modal-sheet").count() else pg.locator("body")
    if clase == "tab": return raiz_.locator(".tab-pill", has_text=v).first
    if clase == "boton": return raiz_.get_by_role("button", name=v).first
    if clase == "titulo": return raiz_.locator(".card:not(.tutorial)", has=pg.locator(".card-title, h3", has_text=v)).last
    if clase == "tarjeta": return raiz_.locator(".card:not(.tutorial), .list-item, .li", has_text=v).last
    if clase == "texto": return raiz_.get_by_text(v).first
    if clase == "campo": return raiz_.get_by_label(v).or_(raiz_.get_by_placeholder(v)).first
    if clase == "primera": return pg.locator(".screen .card:not(.tutorial):not(.tutorial-opinion)").nth(int(v or 0))
    if clase == "fila":      # el renglón (o la tarjeta chica) que contiene ese texto: sube hasta algo de al menos 44 px de alto
        raiz_.get_by_text(v).first.evaluate("e => { document.querySelectorAll('[data-tut]').forEach(x => x.removeAttribute('data-tut')); let a = e; while (a.parentElement && (a.getBoundingClientRect().height < 44 || a.getBoundingClientRect().width < 250)) a = a.parentElement; a.setAttribute('data-tut', '1'); }")
        return pg.locator("[data-tut='1']").first
    if clase == "css": return pg.locator(v).first
    raise ValueError(m)

def ir(pg, pant):
    pg.evaluate("p => window.__agroIr(p)", "home"); pg.wait_for_timeout(150)
    pg.evaluate("p => window.__agroIr(p)", pant); pg.wait_for_timeout(600); pg.add_style_tag(content=OCULTA)

def haz(pg, paso):
    for a in paso.get("haz", []):
        if a[0] == "tab": busca(pg, "tab:" + a[1]).click()
        elif a[0] == "clic": busca(pg, a[1]).click()
        elif a[0] == "llena": busca(pg, a[1]).fill(a[2])
        elif a[0] == "elige": busca(pg, a[1]).select_option(a[2] if isinstance(a[2], dict) else {"label": a[2]}) if not isinstance(a[2], int) else busca(pg, a[1]).select_option(index=a[2])
        elif a[0] == "teclas":
            for d in a[1]: pg.locator(".chk-teclas button", has_text=d).first.click()
            pg.locator(".chk-teclas button.ok").click(); pg.wait_for_timeout(600)
        elif a[0] == "espera": pg.wait_for_timeout(a[1])
        else: raise ValueError(a)
        pg.wait_for_timeout(350)

sal = raiz / "public" / "tutoriales"; sal.mkdir(parents=True, exist_ok=True)
pantallas = solo or list(P.PASOS)
if not solo:
    for viejo in sal.glob("*.jpg"): viejo.unlink()
faltas = []; hechas = 0
with sync_playwright() as p:
    b = p.chromium.launch()
    for rol, tarjeta, clave in ORDEN:
        suyas = [x for x in pantallas if rol_de(x) == rol]
        if not suyas: continue
        ctx = b.new_context(viewport={"width": ANCHO, "height": ALTO}, device_scale_factor=ESCALA, timezone_id="America/Mexico_City", service_workers="block")
        ctx.route("**/*", lambda r: r.continue_() if "localhost" in r.request.url else r.abort())
        pg = ctx.new_page(); pg.on("dialog", lambda d: d.dismiss()); pg.set_default_timeout(4000)
        pg.add_init_script("window.__agroInicio = '2026-11-20'"); pg.clock.install(time="2026-11-27T10:05:00-06:00")
        G["sembrar"](pg)
        if not G["entrar"](pg, tarjeta, clave): faltas.append(f"{rol}: no entró"); ctx.close(); continue
        pg.wait_for_timeout(600)
        if rol == "admin":       # la preparación: lo que una persona habría hecho antes
            for pant, acciones in P.PREPARA:
                try: ir(pg, pant); haz(pg, {"haz": acciones}); pg.wait_for_timeout(400)
                except Exception as e: faltas.append(f"preparación de {pant}: {str(e).splitlines()[0][:110]}")
                if pg.locator(".modal-sheet").count(): pg.keyboard.press("Escape")
        for pant in suyas:
            pasos = P.PASOS[pant]
            if len(pasos) != DE["pasos"].get(pant): faltas.append(f"{pant}: {len(pasos)} pasos aquí y {DE['pasos'].get(pant)} en tutoriales.js")
            for viejo in sal.glob(f"{pant}-[0-9].jpg"): viejo.unlink()
            for n, paso in enumerate(pasos):
                if not paso or not paso.get("marca"): continue
                try:
                    ir(pg, pant); haz(pg, paso)
                    el = busca(pg, paso["marca"]); el.wait_for(state="visible", timeout=2500)
                    el.evaluate("e => e.scrollIntoView({ block: 'center', inline: 'nearest' })"); pg.wait_for_timeout(250)
                    r = el.bounding_box()
                    r = {"x": max(6, r["x"]), "y": r["y"], "width": min(r["width"], ANCHO - 12 - max(0, r["x"] - 6) if r["x"] > 6 else ANCHO - 12), "height": min(r["height"], paso.get("alto", 420))}
                    pg.evaluate(RESALTA, [r, str(n + 1)]); pg.wait_for_timeout(120)
                    im = Image.open(io.BytesIO(pg.screenshot())).convert("RGB")
                    alto = max(200, min(ALTO, int(r["height"]) + 110)); centro = r["y"] + r["height"] / 2
                    y0 = int(max(0, min(ALTO - alto, centro - alto / 2)))
                    im = im.crop((0, y0 * ESCALA, ANCHO * ESCALA, (y0 + alto) * ESCALA)).resize((int(ANCHO * 1.5), int(alto * 1.5)), Image.LANCZOS)
                    buf = io.BytesIO(); im.save(buf, "JPEG", quality=68, optimize=True, progressive=True)
                    (sal / f"{pant}-{n + 1}.jpg").write_bytes(buf.getvalue()); hechas += 1
                    pg.evaluate("() => document.getElementById('tut-marco')?.remove()")
                    if pg.locator(".modal-sheet").count(): pg.keyboard.press("Escape")
                except Exception as e:
                    faltas.append(f"{pant} paso {n + 1}: NO ENCONTRÓ {paso.get('marca')} ({str(e).splitlines()[0][:90]})")
                    if os.environ.get("VER"): print("   se veía:", pg.locator("body").inner_text()[:260].replace("\n", " | "))
                    try:
                        pg.evaluate("() => document.getElementById('tut-marco')?.remove()")
                        if pg.locator(".modal-sheet, .dialogo-app").count(): pg.keyboard.press("Escape")
                    except Exception: pass
        ctx.close()
    b.close()
# La lista: de cada pantalla, la imagen de cada paso (o nada), con su huella para que el teléfono baje la nueva si cambió.
lista = {}
for f in sorted(sal.glob("*.jpg")):
    pant, _, n = f.stem.rpartition("-"); lista.setdefault(pant, {})[int(n)] = hashlib.sha1(f.read_bytes()).hexdigest()[:8]
lineas = ["// GENERADO por pruebas/tutoriales_fotos.py: no se edita a mano. La imagen de cada paso de cada «Cómo se hace».",
          "export const FOTOS_DE_TUTORIAL = {"]
for pant in sorted(lista):
    n = DE["pasos"].get(pant, max(lista[pant]))
    lineas.append(f'  "{pant}": [' + ", ".join(f'"/tutoriales/{pant}-{i}.jpg?v={lista[pant][i]}"' if i in lista[pant] else "null" for i in range(1, n + 1)) + "],")
(raiz / "src" / "tutorialesFotos.js").write_text("\n".join(lineas + ["};", ""]), encoding="utf8")
peso = sum(f.stat().st_size for f in sal.glob("*.jpg"))
print(f"{hechas} imágenes hechas ahora · {len(list(sal.glob('*.jpg')))} en total ({peso // 1024} kB)")
for f in faltas: print("  " + f)
sys.exit(1 if faltas else 0)

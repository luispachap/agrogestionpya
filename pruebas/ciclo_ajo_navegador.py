"""El ajo por ciclo (Luis, 17 dic): agosto a julio; la postcosecha de agosto va al ciclo que se cosechó; desgranar en mayo
al que empieza. Datos inventados, sin red.  Uso:  npx vite --port 5173 &  →  python3 pruebas/ciclo_ajo_navegador.py"""
import sys as _sys, pathlib as _pl; _sys.path.insert(0, str(_pl.Path(__file__).parent / "apoyo")); import dialogos as _preguntas
import pathlib
from playwright.sync_api import sync_playwright
aqui = pathlib.Path(__file__).parent
g = {"__file__": str(aqui / "recorrido_navegador.py")}
exec((aqui / "recorrido_navegador.py").read_text(encoding="utf8").split("with sync_playwright()")[0], g)
g["SEMILLA"].update({"actividades": [
    {"id": "a1", "fecha": "2026-08-20", "tipo": "Limpieza", "esBodega": True, "cultivoBodega": "Ajo", "costoMO": 1000, "costoTotal": 1000},
    {"id": "a2", "fecha": "2026-05-12", "tipo": "Desgranar", "esBodega": True, "cultivoBodega": "Ajo", "costoMO": 500, "costoTotal": 500},
    {"id": "a3", "fecha": "2026-02-01", "tipo": "Acarreo de cosecha", "esBodega": True, "cultivoBodega": "Ajo", "costoMO": 100, "costoTotal": 100},
]})
res = []
def caso(n, ok, det=""): res.append(ok); print(("PASA  " if ok else "FALLA ") + n + (" — " + str(det) if det else ""))
with sync_playwright() as p:
    b = p.chromium.launch(); ctx = b.new_context(viewport={"width": 390, "height": 800})
    ctx.route("**/*", lambda r: r.continue_() if "localhost" in r.request.url else r.abort())
    pg = ctx.new_page(); errs = []; pg.on("pageerror", lambda e: errs.append(str(e))); _preguntas.conectar(pg, lambda d: d.dismiss())
    g["sembrar"](pg); g["entrar"](pg, "Admin", "7391"); pg.wait_for_timeout(400)
    pg.evaluate("p => window.__agroIr(p)", "contabilidad"); pg.wait_for_timeout(1200)
    pg.locator(".tab-pill", has_text="Resultados").first.click(); pg.wait_for_timeout(600)
    tarjeta = pg.get_by_label("El ajo por ciclo")
    t = tarjeta.inner_text() if tarjeta.count() else ""
    caso("Finanzas trae el ajo por ciclo", tarjeta.count() == 1, t[:200])
    caso("limpiar en agosto y acarrear en febrero van al ciclo 2025-2026; desgranar en mayo al 2026-2027",
         "Ajo 2026-2027" in t and "Ajo 2025-2026" in t and "$1,100" in t and "$500" in t, t[:400])
    caso("lo que nadie ha dicho que es cosecha o preparación sale por decir", "Por decir" in t and "Acarreo de cosecha" in t)
    caso("ninguna pantalla tronó", not errs, errs[:2])
    b.close()
m = res.count(False); print(f"\n{len(res) - m}/{len(res)} pasan"); __import__("sys").exit(1 if m else 0)

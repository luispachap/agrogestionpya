# Llegar al reporte de una siembra desde Reportes → Por parcela (23 dic: cada parcela enseña sus ciclos; se toca el ciclo y de ahí se
# abre el reporte de su siembra). Lo usan varios recorridos.
import re


def abrir_siembra(pg, parcela, ciclo):
    tarjeta = pg.get_by_label(f"Ciclos de {parcela}", exact=True)
    tarjeta.locator(".ciclo-cabeza", has_text=ciclo).first.click(); pg.wait_for_timeout(300)
    tarjeta.get_by_role("button", name=re.compile("Ver el reporte de")).first.click(); pg.wait_for_timeout(500)

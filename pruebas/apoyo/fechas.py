"""Una fecha como la dice la app: `dicha("2026-12-10")` es «10 dic 2026» (src/calculos.js, `fechaDicha`)."""
MESES = "ene feb mar abr may jun jul ago sep oct nov dic".split()


def dicha(f):
    return f"{int(f[8:10])} {MESES[int(f[5:7]) - 1]} {f[:4]}"

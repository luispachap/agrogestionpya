"""QUÉ SE ENSEÑA EN CADA PASO de cada «Cómo se hace» (src/tutoriales.js). Lo usa pruebas/tutoriales_fotos.py.
Cada pantalla trae UN renglón por paso, en el mismo orden que en tutoriales.js:
    None                                   → ese paso va sólo con texto
    {"marca": "...", "haz": [...]}         → qué se resalta, y qué se toca antes para llegar ahí
Cómo se dice lo que se resalta o se toca:  tab:Pozos · boton:+ Nueva · titulo:La báscula (la tarjeta con ese título) ·
tarjeta:Urea (la tarjeta que lo dice) · fila:Urea (el renglón que lo dice) · primera:0 (la primera tarjeta de la pantalla) · texto:… · campo:… · css:…
Lo que se hace antes:  ("tab", "Pozos") · ("clic", "boton:+ Nueva") · ("llena", "campo:Horas de bomba", "5") ·
("elige", "campo:Parcela", 1) · ("espera", 400)
Los datos son de EJEMPLO (`sembrar_ejemplo`): ninguno es del rancho."""

ROL = {"mis": "trabajador", "reporte": "trabajador"}

def sembrar_ejemplo(S):
    FEN = [{"etapa": "Emergencia", "diaInicio": 0, "diaFin": 20}, {"etapa": "Desarrollo", "diaInicio": 21, "diaFin": 120}, {"etapa": "Bulbificación", "diaInicio": 121, "diaFin": 190}, {"etapa": "Cosecha", "diaInicio": 191, "diaFin": 240}]
    S["cultivos"] = [{"id": "cul_ajo", "nombre": "Ajo", "emoji": "🧄", "duracionDias": 240, "unidadCosecha": "kg", "fenologia": FEN, "variedades": [{"id": "v1", "nombre": "Morado (ejemplo)"}, {"id": "v2", "nombre": "Perla (ejemplo)"}]},
                     {"id": "cul_chile", "nombre": "Chile", "emoji": "🌶️", "duracionDias": 150, "unidadCosecha": "kg", "fenologia": [], "variedades": [{"id": "v3", "nombre": "Mirasol (ejemplo)"}]}]
    S["siembras"] = [{"id": "s1", "parcelaId": "p1", "cultivoId": "cul_ajo", "cultivoNombre": "Ajo", "variedadNombre": "Morado (ejemplo)", "fechaSiembra": "2026-09-20", "fechaCosechaEstimada": "2027-05-18", "superficie": 4, "estado": "activa"},
                     {"id": "s2", "parcelaId": "p2", "cultivoId": "cul_ajo", "cultivoNombre": "Ajo", "variedadNombre": "Perla (ejemplo)", "fechaSiembra": "2026-10-05", "fechaCosechaEstimada": "2027-06-02", "superficie": 3, "estado": "activa"}]
    # Un día palomeado del que nadie ha dicho en qué trabajó: Pase de lista ofrece capturarlo.
    S["asistencia"] = (S.get("asistencia") or []) + [{"id": "as-ej1", "trabajadorId": "t2", "fecha": "2026-11-26", "presente": True}]
    S["incidencias"] = [{"id": "inc1", "fecha": "2026-11-26", "desc": "La bomba del pozo tira aceite (ejemplo)", "tipo": "maquinaria", "prioridad": "alta", "estado": "pendiente", "trabajadorId": "t1"}]
    S["tareas"] = [{"id": "ta1", "asignadoA": "t1", "titulo": "Limpiar el canal de La Loma (ejemplo)", "fecha": "2026-11-27", "prioridad": "media", "estado": "pendiente"}]
    S["ciclos"] = [{"id": "ci1", "nombre": "Ajo 2026-2027 (ejemplo)", "fechaInicio": "2026-09-01", "fechaFin": "", "estado": "activo"}]
    S["cajachica"] = [{"id": "cc1", "fecha": "2026-11-24", "tipo": "entrada", "monto": 5000, "concepto": "Fondo de la semana (ejemplo)", "clase": "traspaso"},
                      {"id": "cc2", "fecha": "2026-11-25", "tipo": "salida", "monto": 350, "concepto": "Refacción de la bomba (ejemplo)", "clase": "gasto_general"}]
    S["creditos"] = [{"id": "cr1", "concepto": "Fertilizante a crédito (ejemplo)", "proveedor": "Agroinsumos (ejemplo)", "monto": 24000, "fecha": "2026-11-01", "vence": "2027-01-15", "estado": "activo", "abonos": [{"id": "ab1", "fecha": "2026-11-20", "monto": 8000, "tipo": "dinero"}]}]
    S["proveedores"] = [{"id": "pv1", "nombre": "Agroinsumos (ejemplo)", "telefono": "", "giro": "Fertilizantes"}, {"id": "pv2", "nombre": "Ferretería (ejemplo)", "telefono": "", "giro": "Refacciones"}]
    S["maquinaria"] = [{"id": "mqe1", "nombre": "Tractor azul (ejemplo)", "tipo": "tractor", "emoji": "🚜", "costo_hora": 0, "valor_reposicion": 90000}, {"id": "mqe2", "nombre": "Camioneta (ejemplo)", "tipo": "vehiculo", "emoji": "🚛", "costo_hora": 0}]
    S["egresos"] = (S.get("egresos") or []) + [{"id": "egm1", "fecha": "2026-11-12", "concepto": "Reparación de la bomba (ejemplo)", "categoria": "refacciones", "monto": 48000, "metodo": "efectivo", "vehiculoId": "mqe1"}]
    S["aplicaciones"] = (S.get("aplicaciones") or []) + [
        {"id": "apej1", "parcelaId": "p1", "siembraId": "s1", "fecha": "2026-10-20", "tipo": "Fertirriego", "superficie": 4, "productos": [{"nombre": "Fosfonitrato", "dosis": 25, "unidad": "kg/ha", "total": 100}, {"nombre": "Nitrato de calcio", "dosis": 20, "unidad": "kg/ha", "total": 80}]},
        {"id": "apej2", "parcelaId": "p1", "siembraId": "s1", "fecha": "2026-11-06", "tipo": "Fertirriego", "superficie": 4, "productos": [{"nombre": "Fosfonitrato", "dosis": 25, "unidad": "kg/ha", "total": 100}, {"nombre": "Sulfato de magnesio", "dosis": 20, "unidad": "kg/ha", "total": 80}]}]

P = lambda marca, *haz, **mas: {"marca": marca, "haz": list(haz), **mas}
TAB = lambda t: ("tab", t)
CLIC = lambda m: ("clic", m)

# LO QUE SE HACE ANTES, UNA VEZ, COMO LO HARÍA UNA PERSONA, para que las pantallas no salgan vacías: dos personas
# checan su entrada, se da de alta un pozo y se anota un riego, sale un camión por la báscula, y así.
TECLAS = lambda pin: ("teclas", pin)
LLENA = lambda m, v: ("llena", m, v)
PREPARA = [
    ("checador", [TECLAS("4821"), TECLAS("5503")]),
    ("nutricion", [TAB("Productos"), CLIC("boton:Sí, trae eso"), ("espera", 300), CLIC("boton:Sí, trae eso"), ("espera", 300), CLIC("boton:Sí, trae eso"), ("espera", 300),
                   TAB("Lo que llevo"), CLIC("boton:Poner la meta"), ("llena", "campo:Meta de Nitrógeno", "260"), ("llena", "campo:Meta de Fósforo", "120"), ("llena", "campo:Meta de Potasio", "200"), ("elige", "campo:De dónde salió la meta", 1), CLIC("boton:Guardar la meta"),
                   TAB("Orden de la semana"), CLIC("css:[aria-label='Orden nueva'] label:has(input[type=checkbox]) >> nth=0"), ("llena", "campo:Nombre del producto", "Fosfonitrato"), ("llena", "campo:Dosis por hectárea", "25"), CLIC("boton:Agregar a la orden"), CLIC("boton:Guardar la orden")]),
    ("riego", [TAB("Pozos"), CLIC("boton:+ Pozo"), LLENA("campo:Nombre del pozo", "Pozo 1 (ejemplo)"), CLIC("texto:La Loma"), LLENA("campo:Litros por segundo", "18"), ("elige", "campo:De dónde salió el gasto", 1), LLENA("campo:Potencia de la bomba en kW", "30"), LLENA("campo:Precio del kWh", "1.2"), CLIC("boton:Guardar pozo"),
               TAB("Regar"), ("elige", "campo:Parcela que se regó", 1), LLENA("campo:Horas de bomba", "6"), CLIC("boton:Anotar riego")]),
    ("salidas", [("elige", "campo:Parcela", 1), LLENA("campo:Cliente", "Comprador (ejemplo)"), LLENA("campo:Pesada 1: cargado", "18500"), LLENA("campo:Pesada 1: vacío", "8200"),
                 LLENA("css:[aria-label$=': kilos'] >> nth=0", "6000"), LLENA("css:[aria-label$=': kilos'] >> nth=1", "4300"), CLIC("boton:Guardar salida")]),
    ("ganado", [CLIC("css:.top-bar .btn-accent"), LLENA("campo:MX-0001", "MX-0001"), CLIC("boton:Dar de alta")]),
    ("solicitudes", [CLIC("boton:+ Nueva solicitud"), LLENA("campo:Ej: Urea, Glifosato", "Manguera de 2 pulgadas (ejemplo)"), LLENA("campo:0", "3"), CLIC("boton:+ Agregar a la lista"), CLIC("boton:Enviar solicitud")]),
    ("terminados", [CLIC("boton:+ Registrar entrada"), LLENA("campo:0", "120"), CLIC("boton:Guardar entrada")]),
    ("estibas", [CLIC("boton:+ Nueva estiba de barbecho"), ("elige", "css:.card:has(.card-title:text('Nueva estiba')) select >> nth=1", 1), LLENA("css:.card:has(.card-title:text('Nueva estiba')) input[type=number] >> nth=0", "40"), CLIC("boton:Crear estiba y generar código")]),
]

PASOS = {
    # ── Para ver cómo va el rancho ──
    "operacion": [P("titulo:En proceso ahora"), P("titulo:Atrasado o pendiente"), None],
    "eldia": [P("titulo:Tabla por cortes", CLIC("boton:El trabajo de hoy, por cortes")), P("boton:Poner a todos en la tabla", CLIC("boton:El trabajo de hoy, por cortes")), P("titulo:Cierre de la jornada", CLIC("boton:Jornada: lo planeado")), None],
    "aldia": [P("primera:0"), P("titulo:De dónde salió cada saldo"), P("tab:Dejó de aparecer", TAB("Dejó de aparecer"))],
    "resumen": [P("titulo:Trabajo realizado esta semana"), P("titulo:Ventas e ingresos de la semana"), P("primera:0")],
    "panel-financiero": [P("primera:0"), P("titulo:Este mes contra el mismo mes del año pasado"), P("titulo:Invertido en cultivos sin cosechar")],
    "chat": [P("fila:General del rancho"), P("fila:Dile lo que pasó"), None, None],
    # ── Campo ──
    "registrar-actividad": [P("fila:Ana López"), P("boton:Igual que la última vez", CLIC("texto:Ana López")), None, None],
    "registro-masivo": [P("css:.reg-step select >> nth=0"), None, P("boton:Continuar")],
    "aplicaciones": [P("boton:+ Nueva"), P("texto:VINCULAR A INSUMO", CLIC("boton:+ Nueva")), None, P("titulo:¿Quién aplicó?", CLIC("boton:+ Nueva"))],
    "indicaciones": [P("titulo:Nueva indicación", CLIC("boton:+ Nueva")), None, None],
    "tareas": [P("css:.top-bar .btn-accent"), P("tarjeta:Limpiar el canal"), P("tab:Incidencias y necesidades")],
    "mapa": [None, None, None, None],
    "parcelas": [P("tab:Nuevo rancho", TAB("Nuevo rancho")), P("fila:La Loma"), P("titulo:Nueva Parcela", TAB("Nueva parcela"), alto=300)],
    "panel-parcelas": [P("tarjeta:La Loma"), P("titulo:Avance por fase", CLIC("tarjeta:La Loma")), None],
    "calendario": [P("css:.modal-sheet", CLIC("css:.screen table td >> nth=3")), None, P("css:.screen table")],
    "cosechas": [P("tarjeta:La Loma"), P("boton:Ajustar", CLIC("texto:La Loma")), P("css:[aria-label='Costo por temporada']", CLIC("texto:La Loma"))],
    "maquinas": [P("css:[aria-label='Máquina Tractor azul (ejemplo)']"), P("css:[aria-label='Captura de maquinaria']", CLIC("css:[aria-label='Se descompuso Camioneta (ejemplo)']")), P("css:[aria-label='Captura de maquinaria']", CLIC("css:[aria-label='Anotar refacción o taller de Camioneta (ejemplo)']")), P("css:[aria-label='Máquina Tractor azul (ejemplo)'] [role=note]")],
    "salidas": [P("campo:Parcela"), P("campo:Pesada 1: cargado"), P("css:[aria-label$=': kilos'] >> nth=0", ("elige", "campo:Parcela", 1)), P("css:[aria-label='Por categoría']", TAB("Por categoría"))],
    "riego": [P("tarjeta:Pozo 1", TAB("Pozos")), P("campo:Horas de bomba"), P("css:[aria-label='Riego por parcela']", TAB("Por parcela")), P("titulo:Recibo de CFE", TAB("Recibo de CFE"))],
    "visitas": [None, None, None, None],
    "nutricion": [P("css:[aria-label^='Nutrición de']"), P("css:[aria-label^='Producto ']", TAB("Productos")), P("css:[aria-label^='Orden del']", TAB("Orden de la semana")), P("titulo:Análisis de suelo, de agua o de hoja", TAB("Análisis"), CLIC("boton:+ Análisis"))],
    "rendimiento-parcelas": [P("css:[aria-label='Lo que salió por báscula']"), P("fila:kg/ha"), None],
    "variedades": [P("tarjeta:Ajo"), P("fila:Morado (ejemplo)"), None],
    "reporte-variedades": [P("primera:0"), None, None],
    "fito": [P("boton:Elegir Excel, PDF o foto"), P("titulo:La hoja de fertirriego"), None, P("tab:Mandadas")],
    "dron": [P("boton:Elegir fotos", TAB("Subir vuelo")), None, P("tarjeta:La Loma")],
    "ganado": [P("fila:MX-0001"), P("css:.top-bar .btn-accent"), P("tab:Para venta", TAB("Para venta")), P("titulo:El cuadre del hato")],
    # ── Bodega y ajo ──
    "corrida": [P("boton:Elegir tarimas de limpio"), P("titulo:Tablero de calibres"), None, P("boton:Calidad")],
    "estibas": [P("boton:+ Nueva estiba de barbecho"), P("fila:AS-B-"), P("css:[aria-label='Buscar una estiba por su etiqueta']")],
    "terminados": [P("fila:Cal."), None, P("boton:+ Registrar entrada")],
    "embarque": [P("titulo:Tipo de salida"), P("titulo:Pesar tarima"), None],
    "caja-bodega": [None, P("primera:0"), None],
    "consignaciones": [P("primera:0"), None, None],
    "comercializacion": [None, None, None],
    # ── Dinero ──
    "mano-obra": [P("titulo:El tiempo de los trabajadores de planta"), P("fila:Por aclarar"), None],
    "contabilidad": [P("boton:+ Movimiento"), P("css:button[aria-label^='Cancelar el egreso'] >> nth=0", TAB("Egresos")), P("titulo:Estado de resultados", TAB("Resultados")), P("titulo:Insumos por clasificar", TAB("Resultados"))],
    "movimientos": [P("css:.screen .tab-pill >> nth=0", alto=60), None, None],
    "caja": [P("titulo:Nuevo movimiento de caja", CLIC("boton:+ Movimiento")), P("campo:Qué fue esta salida", CLIC("boton:+ Movimiento")), P("titulo:Movimientos de caja")],
    "papeles": [P("boton:Tomar foto o elegir archivo"), P("tab:Por revisar", TAB("Por revisar")), None, P("titulo:Sube el papel")],
    "importar": [P("titulo:Subir documentos"), P("titulo:Bandeja"), P("titulo:Histórico importado", TAB("Histórico")), P("tab:Duplicados y sin uso")],
    "banco": [P("boton:Elegir archivo o tomar foto"), P("titulo:Sube el archivo del banco"), P("tab:Conciliar", TAB("Conciliar")), P("titulo:¿A dónde se fue cada peso?", TAB("¿A dónde se fue?"))],
    "socios": [P("boton:+ Titular", TAB("Titulares y bolsas")), P("boton:Es del rancho", TAB("Por marcar")), P("titulo:Quién ha puesto y quién ha sacado")],
    "deudas": [P("tarjeta:Fertilizante a crédito"), P("titulo:Registrar abono", CLIC("texto:Fertilizante a crédito")), P("titulo:Historial de abonos", CLIC("texto:Fertilizante a crédito"))],
    "proyeccion": [P("titulo:Rayas de trabajadores"), P("titulo:No se puede estimar"), None],
    "reportes": [P("tab:Diseñar un reporte", TAB("Diseñar un reporte")), P("tab:Por cultivo", TAB("Por cultivo")), P("titulo:Cierre de mes", TAB("Cierre de mes")), None],
    "ciclos": [P("tarjeta:Ajo 2026-2027"), P("boton:Cerrar", CLIC("tarjeta:Ajo 2026-2027")), None],
    "contpaqi": [P("titulo:1. Cuentas de tu catálogo"), P("titulo:2. Periodo a exportar"), P("boton:Generar Excel de pólizas")],
    # ── Almacén y compras ──
    "inventario": [P("fila:Urea"), P("titulo:Nuevo Insumo", CLIC("css:.top-bar .btn-accent >> nth=-1"), alto=300), None, P("fila:INGREDIENTE ACTIVO", CLIC("css:.top-bar .btn-accent >> nth=-1"))],
    "entregas": [P("titulo:Sale del almacén y lo trae alguien"), P("tab:Por cerrar", TAB("Por cerrar")), P("titulo:Sale y se usa en el momento", TAB("Usar directo")), P("tab:Por revisar", TAB("Por revisar"))],
    "vales": [P("titulo:Conteo a ciegas"), P("titulo:Lo que falta contar"), P("titulo:Registrar una merma", TAB("Mermas"))],
    "solicitudes": [P("boton:+ Nueva solicitud"), P("tarjeta:Manguera"), P("tab:Compradas")],
    "compras": [P("css:.reg-step input >> nth=0"), None, None],
    "compras-insumos": [P("titulo:Compra ya realizada"), None, None],
    "proveedores": [P("tarjeta:Agroinsumos", TAB("Directorio")), P("tab:Créditos y deudas"), P("tarjeta:Fertilizante a crédito")],
    # ── Gente ──
    "equipo": [P("titulo:Nuevo Trabajador", CLIC("css:.top-bar .btn-accent"), alto=300), P("boton:Editar la ficha de Ana López"), P("tab:Maquinaria", TAB("Maquinaria"))],
    "personal": [P("tab:Actividades"), P("titulo:Solicitar un préstamo", TAB("Préstamos"), CLIC("boton:+ Solicitar")), P("boton:Lo que ya debían", TAB("Préstamos"))],
    "reparto": [P("primera:0"), P("fila:Ana López"), None, P("boton:Checador")],
    "cuadrillas-dia": [P("boton:Registrar una cuadrilla"), P("titulo:Cómo cobran", CLIC("boton:Registrar una cuadrilla")), P("titulo:Cómo llegaron", CLIC("boton:Registrar una cuadrilla"))],
    "checador": [P("css:[aria-label='PIN']"), None, P("boton:Ver el día")],
    "jornadas": [P("titulo:Sin marca este día"), P("boton:Ana López (ejemplo)"), None],
    "credenciales": [P("tarjeta:Ana López"), P("boton:Imprimir las"), P("boton:Emitir otra")],
    "pase-lista": [P("primera:0"), P("fila:vino y tiene actividad"), P("boton:Capturar")],
    "asistencia": [P("primera:0"), P("fila:vino y tiene actividad"), P("boton:Capturar")],
    "nomina": [P("css:[aria-label='Total de la semana']"), P("css:.modal-sheet", CLIC("boton:Registrar pago")), P("titulo:Los sobres del efectivo", CLIC("boton:Hoja para firmar"))],
    "aprobacion-externos": [P("tab:Pendientes"), P("fila:No hay registros pendientes"), P("tab:Revisados")],
    "mis": [P("primera:0"), None, P("fila:Tareas asignadas")],
    # ── Control y respaldo ──
    "arranque": [P("titulo:Qué falta, con nombre", TAB("Qué falta")), P("tab:Cuentas", TAB("Cuentas")), P("titulo:Inventario inicial: conteo físico", TAB("Conteo")), P("titulo:Fecha oficial de inicio de operaciones", TAB("Inicio"))],
    "organizacion": [P("boton:Crear la estructura provisional"), P("tab:Historial", TAB("Historial")), P("fila:No da ni quita permisos")],
    "bitacora": [P("campo:Buscar por nombre"), P("fila:sólo se agrega"), P("tab:Fallos de la app")],
    "seguridad": [P("titulo:PINs de dirección"), None, P("titulo:Recordatorios importantes")],
    "respaldo": [P("titulo:Guardar una copia"), P("titulo:Restaurar desde un respaldo"), P("titulo:¿Qué hay guardado?")],
    "subir-nube": [P("titulo:Paso 1: descargar plantilla"), P("titulo:Paso 2: cargar plantilla llena"), P("titulo:¿Cómo funciona?")],
    "reporte": [P("campo:Describe lo que pasó"), None, P("boton:Enviar Reporte")],
}

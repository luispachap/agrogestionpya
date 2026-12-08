"""QUÉ SE ENSEÑA EN CADA PASO de cada «Cómo se hace» (src/tutoriales.js). Lo usa pruebas/tutoriales_fotos.py.
Cada pantalla trae UN renglón por paso, en el mismo orden que en tutoriales.js:
    None                                   → ese paso va sólo con texto
    {"marca": "...", "haz": [...]}         → qué se resalta, y qué se toca antes para llegar ahí
Cómo se dice lo que se resalta o se toca:  tab:Pozos · boton:+ Nueva · titulo:La báscula (la tarjeta con ese título) ·
tarjeta:Urea (la tarjeta que lo dice) · primera:0 (la primera tarjeta de la pantalla) · texto:… · campo:… · css:…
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
    S["incidencias"] = [{"id": "inc1", "fecha": "2026-11-26", "desc": "La bomba del pozo tira aceite (ejemplo)", "tipo": "maquinaria", "prioridad": "alta", "estado": "pendiente", "trabajadorId": "t1"}]
    S["tareas"] = [{"id": "ta1", "asignadoA": "t1", "titulo": "Limpiar el canal de La Loma (ejemplo)", "fecha": "2026-11-27", "prioridad": "media", "estado": "pendiente"}]
    S["ciclos"] = [{"id": "ci1", "nombre": "Ajo 2026-2027 (ejemplo)", "fechaInicio": "2026-09-01", "fechaFin": "", "estado": "activo"}]
    S["cajachica"] = [{"id": "cc1", "fecha": "2026-11-24", "tipo": "entrada", "monto": 5000, "concepto": "Fondo de la semana (ejemplo)", "clase": "traspaso"},
                      {"id": "cc2", "fecha": "2026-11-25", "tipo": "salida", "monto": 350, "concepto": "Refacción de la bomba (ejemplo)", "clase": "gasto_general"}]
    S["creditos"] = [{"id": "cr1", "concepto": "Fertilizante a crédito (ejemplo)", "proveedor": "Agroinsumos (ejemplo)", "monto": 24000, "fecha": "2026-11-01", "vence": "2027-01-15", "estado": "activo", "abonos": [{"id": "ab1", "fecha": "2026-11-20", "monto": 8000, "tipo": "dinero"}]}]
    S["proveedores"] = [{"id": "pv1", "nombre": "Agroinsumos (ejemplo)", "telefono": "", "giro": "Fertilizantes"}, {"id": "pv2", "nombre": "Ferretería (ejemplo)", "telefono": "", "giro": "Refacciones"}]

P = lambda marca, *haz, **mas: {"marca": marca, "haz": list(haz), **mas}
TAB = lambda t: ("tab", t)
CLIC = lambda m: ("clic", m)

PASOS = {
    # ── Para ver cómo va el rancho ──
    "operacion": [P("titulo:En proceso ahora"), P("titulo:Atrasado o pendiente"), None],
    "eldia": [P("titulo:Tabla por cortes", TAB("Por cortes")), P("boton:Poner a todos en la tabla", TAB("Por cortes")), P("titulo:Cierre de la jornada", TAB("Jornada")), None],
    "aldia": [P("primera:0"), P("titulo:De dónde salió cada saldo"), P("tab:Dejó de aparecer", TAB("Dejó de aparecer"))],
    "resumen": [P("titulo:Trabajo realizado esta semana"), P("titulo:Ventas e ingresos de la semana"), None],
    "panel-financiero": [P("primera:0"), P("titulo:Este mes contra el mismo mes del año pasado"), P("titulo:Invertido en cultivos sin cosechar")],
    "chat": [P("boton:General del rancho"), P("boton:AgroGestión"), None, None],
    # ── Campo ──
    "registrar-actividad": [P("titulo:Trabajadores de planta"), None, None, None],
    "registro-masivo": [P("css:.reg-step select >> nth=0"), None, P("boton:Continuar")],
    "aplicaciones": [P("boton:+ Nueva"), None, None, None],
    "indicaciones": [P("boton:+ Nueva"), None, None],
    "tareas": [P("css:.top-bar .btn-accent"), P("tarjeta:Limpiar el canal"), P("tab:Incidencias y necesidades")],
    "mapa": [None, None, None, None],
    "parcelas": [P("tab:Nuevo rancho", TAB("Nuevo rancho")), P("texto:La Loma"), P("titulo:Nueva Parcela", TAB("Nueva parcela"))],
    "panel-parcelas": [P("tarjeta:La Loma"), None, None],
    "calendario": [P("css:.screen table"), P("titulo:Progreso de los cultivos"), None],
    "cosechas": [P("tarjeta:La Loma"), None, None],
    "salidas": [P("titulo:¿De dónde salió?"), P("titulo:La báscula"), P("boton:Guardar salida"), P("css:[aria-label='Por categoría']", TAB("Por categoría"))],
    "riego": [P("boton:+ Pozo", TAB("Pozos")), P("boton:Anotar riego"), P("css:[aria-label='Riego por parcela']", TAB("Por parcela")), P("titulo:Recibo de CFE", TAB("Recibo de CFE"))],
    "visitas": [None, None, None, None],
    "rendimiento-parcelas": [None, None, None],
    "variedades": [P("tarjeta:Ajo"), P("texto:Morado (ejemplo)"), P("boton:Nuevo cultivo")],
    "reporte-variedades": [P("primera:0"), None, None],
    "fito": [P("boton:Elegir Excel, PDF o foto"), P("titulo:La hoja de fertirriego"), None, P("tab:Mandadas")],
    "dron": [P("boton:Elegir fotos", TAB("Subir vuelo")), None, P("tarjeta:La Loma")],
    "ganado": [P("css:.top-bar .btn-accent"), P("tab:Para venta"), P("tab:Para venta", TAB("Para venta")), P("titulo:El cuadre del hato")],
    # ── Bodega y ajo ──
    "corrida": [P("boton:Elegir tarimas de limpio"), P("titulo:Tablero de calibres"), None, P("boton:Calidad")],
    "estibas": [P("boton:+ Nueva estiba de barbecho"), P("css:.screen .tab-pill >> nth=0", alto=60), P("css:[aria-label='Buscar una estiba por su etiqueta']")],
    "terminados": [None, None, P("boton:+ Registrar entrada")],
    "embarque": [P("titulo:Tipo de salida"), P("titulo:Pesar tarima"), None],
    "caja-bodega": [P("boton:Subir reporte"), None, None],
    "consignaciones": [P("primera:0"), None, None],
    "comercializacion": [None, None, None],
    # ── Dinero ──
    "mano-obra": [P("titulo:El tiempo de los trabajadores de planta"), P("texto:Por aclarar"), P("texto:Tiempo esperando tarea")],
    "contabilidad": [P("boton:+ Movimiento"), P("css:button[aria-label^='Cancelar el egreso'] >> nth=0", TAB("Egresos")), P("titulo:Estado de resultados", TAB("Resultados")), P("titulo:Insumos por clasificar", TAB("Resultados"))],
    "movimientos": [P("css:.screen .tab-pill >> nth=0", alto=60), None, None],
    "caja": [P("boton:+ Movimiento"), P("titulo:Movimientos de caja"), None],
    "papeles": [P("boton:Tomar foto o elegir archivo"), P("tab:Por revisar", TAB("Por revisar")), None, P("titulo:Sube el papel")],
    "importar": [P("titulo:Subir documentos"), P("titulo:Bandeja"), P("titulo:Histórico importado", TAB("Histórico")), None],
    "banco": [P("boton:Elegir archivo o tomar foto"), P("titulo:Sube el archivo del banco"), P("tab:Conciliar", TAB("Conciliar")), P("titulo:¿A dónde se fue cada peso?", TAB("¿A dónde se fue?"))],
    "socios": [P("boton:+ Titular", TAB("Titulares y bolsas")), P("boton:Es del rancho", TAB("Por marcar")), P("titulo:Quién ha puesto y quién ha sacado")],
    "deudas": [P("tarjeta:Fertilizante a crédito"), P("boton:+ Crédito"), None],
    "proyeccion": [P("titulo:Rayas de trabajadores"), P("titulo:No se puede estimar"), None],
    "reportes": [P("tab:Por cultivo", TAB("Por cultivo")), P("titulo:Cierre de mes", TAB("Cierre de mes")), None],
    "ciclos": [P("tarjeta:Ajo 2026-2027"), None, None],
    "contpaqi": [P("titulo:1. Cuentas de tu catálogo"), P("titulo:2. Periodo a exportar"), P("boton:Generar Excel de pólizas")],
    # ── Almacén y compras ──
    "inventario": [P("texto:Urea"), P("tab:Entradas", TAB("Entradas")), None, None],
    "entregas": [P("titulo:Sale del almacén y lo trae alguien"), P("tab:Por cerrar", TAB("Por cerrar")), P("titulo:Sale y se usa en el momento", TAB("Usar directo")), P("tab:Por revisar", TAB("Por revisar"))],
    "vales": [P("titulo:Conteo a ciegas"), P("titulo:Lo que falta contar"), P("titulo:Registrar una merma", TAB("Mermas"))],
    "solicitudes": [P("boton:+ Nueva solicitud"), P("tab:Pendientes"), P("tab:Compradas")],
    "compras": [P("css:.reg-step input >> nth=0"), None, None],
    "compras-insumos": [P("titulo:Compra ya realizada"), None, None],
    "proveedores": [P("tarjeta:Agroinsumos", TAB("Directorio")), P("tab:Créditos y deudas"), None],
    # ── Gente ──
    "equipo": [P("css:.top-bar .btn-accent"), P("boton:Editar la ficha de Ana López"), P("tab:Maquinaria", TAB("Maquinaria"))],
    "personal": [P("tab:Actividades"), P("boton:+ Solicitar", TAB("Préstamos")), P("boton:Lo que ya debían", TAB("Préstamos"))],
    "reparto": [P("primera:0"), None, None, P("boton:Checador")],
    "cuadrillas-dia": [P("boton:Registrar una cuadrilla"), None, None],
    "checador": [P("css:[aria-label='PIN']"), None, P("boton:Ver el día")],
    "jornadas": [P("titulo:Sin marca este día"), P("boton:Ana López (ejemplo)"), None],
    "credenciales": [P("tarjeta:Ana López"), P("boton:Imprimir las"), P("boton:Emitir otra")],
    "pase-lista": [P("primera:0"), None, None],
    "asistencia": [P("primera:0"), None, None],
    "nomina": [P("css:[aria-label='Total de la semana']"), P("boton:Registrar pago"), P("boton:Hoja para firmar")],
    "aprobacion-externos": [P("tab:Pendientes"), None, P("tab:Revisados")],
    "mis": [P("primera:0"), None, None],
    # ── Control y respaldo ──
    "arranque": [P("titulo:Qué falta, con nombre", TAB("Qué falta")), P("tab:Cuentas", TAB("Cuentas")), P("titulo:Inventario inicial: conteo físico", TAB("Conteo")), P("titulo:Fecha oficial de inicio de operaciones", TAB("Inicio"))],
    "organizacion": [P("boton:Crear la estructura provisional"), P("tab:Historial", TAB("Historial")), None],
    "bitacora": [P("campo:Buscar por nombre"), None, P("tab:Fallos de la app")],
    "seguridad": [P("titulo:PINs de dirección"), None, None],
    "respaldo": [P("titulo:Guardar una copia"), P("titulo:Restaurar desde un respaldo"), None],
    "subir-nube": [P("titulo:Paso 1: descargar plantilla"), P("titulo:Paso 2: cargar plantilla llena"), None],
    "reporte": [P("campo:Describe lo que pasó"), None, P("boton:Enviar Reporte")],
}

# Reglas: El día: checar, asignar, cuadrillas, cortes, jornada, organización

Parte de `CLAUDE.md`. Léela completa antes de tocar algo de esta área; una regla nueva del área se escribe aquí.

- **`src/checador.js`**: credenciales con QR, marcas de entrada y salida, y la
  jornada que sale de ellas. Entrar al rancho NO es trabajar en una parcela; una
  entrada sin salida no vale 8 horas, vale "no se sabe".
- **`src/cuadrillas.js`** (en pantalla: «Equipos de trabajo»; el archivo conserva
  el nombre): a qué se asignó a cada quien (`asignacion`, `fin_asignacion`,
  `destajo` = pago por tarea, `aclaracion` del tiempo sin asignar) y la mano de obra que sale de cruzar eso con las
  marcas: `manoDeObra()`. Cambiar de parcela o de labor es OTRA asignación, no
  una edición. Tiempo en el rancho sin asignar NO se le carga a ninguna parcela:
  queda aparte, a la vista. Lo repartido suma exacto lo devengado. Las reglas
  que el rancho puede cambiar (`AJUSTES`) también son eventos. `normalizeData`
  mete esa mano de obra a `actividadesContables`, así que los reportes de
  siempre la ven **sin que nadie teclee una actividad** — teclearla además la
  duplica (`capturasDobles` lo avisa). En pago por tarea a cada quien le toca lo
  que hizo; parejo sólo si se pide. El tiempo sin asignar es «por aclarar», no
  pérdida. El plan del motor de costeo y las políticas pendientes: `docs/COSTEO.md`.
- **`src/eventuales.js`** (en pantalla: «Cuadrillas»): los grupos eventuales.
  `cuadrilla_dia` = quiénes vinieron, parcela, actividad y cómo cobran (por día,
  cada quien lo suyo; o destajo con lo que hizo CADA persona — parejo sólo con
  el total del grupo y con el nombre de quien lo autoriza). `traslado_cuadrilla`
  = cómo llegaron: flete externo (se reparte con `criterio_flete`, configurable,
  y si ese día no hay trabajo registrado queda PENDIENTE, no se reparte),
  vehículo propio (**sin importe**: su costo vive en los gastos del vehículo;
  ponerlo aquí lo duplica o lo inventa) o sin transporte. La pantalla vieja
  donde la cuadrilla entra con PIN sigue existiendo; no usar las dos para el
  mismo día.
  **Lo que ve la cuadrilla al entrar es lo suyo venga de donde venga** (25 dic: `trabajosDe`, `CuadHistorial`): lo que ella capturó y lo que le registró
  el encargado. Al querer registrar un día decía «ya lo registró el encargado» y su historial decía que no había nada.
- **UNA SOLA FUENTE por día** (`unaSolaFuente`, `unaSolaManoDeObra`, en
  `normalizeData`): si un día de una cuadrilla tiene `cuadrilla_dia`, o un
  trabajador tiene mano de obra del checador, lo tecleado antes para ese mismo
  día NO cuenta su mano de obra (sigue guardado; sale en `data.noContado`). No
  es aviso: es la cuenta, y sale igual con dos aparatos sin señal. Las
  cuadrillas ya sólo se registran en «Cuadrillas» (`CUADRILLAS_SOLO_EN_SU_PANTALLA`);
  la entrada de la cuadrilla con PIN sigue, pero no guarda un día ya registrado.
  `cuadrilla_dia` tiene tres modalidades: `dia`, `destajo` y `precio` (precio
  por el trabajo: UN pago al grupo, no se le inventa a cada persona).
- **El operador**: `asignar` acepta `vehiculoId` en vez de `parcelaId` (nunca
  los dos). Ese rato se le carga al vehículo con lo que ya gana; no es otro
  pago ni toda su jornada. **`src/vehiculos.js`** junta operador + consumos del
  almacén con destino vehículo + gastos con `vehiculoId`. Todavía NO se reparte
  a parcelas (falta el criterio; es decisión de Luis).
- **Pase de lista ≠ pago**: quien fue marcado presente a mano y no checó ni
  tiene actividad sale en Pagos como «vino, falta decir en qué trabajó»
  (`presentesSinDetalle`), nunca como «no vino», y sigue sin pago ni costo.
- Reglas ya decididas por Luis (19 nov): checar salida TERMINA la asignación
  (al volver queda sin asignar; se ofrece «continuar»); el tiempo sin asignar es
  «por aclarar» y nunca se distribuye solo; las horas adicionales se registran y
  acumulan sin cambiar el pago (reconocerlas es otra decisión).
- **`src/asignaciones.js`: a qué va cada quien** (el plan visto al checar). El plan son las `indicaciones` de tipo
  `tarea` con su `fecha` (hoy o mañana). `loQueLeToca` es lo que dice el checador al marcar ENTRADA; `planDelDia`
  es la tarjeta «Plan mandado» de «El día» → Reparto. Cambiar (`cambiarAsignacion`) deja el renglón anterior como
  `cambiada` y crea otro que apunta a él; quitar (`quitarAsignacion`) pide motivo. **Planear ≠ asistir ≠ trabajar**:
  el módulo no importa nada y ningún módulo de dinero o asistencia lee `indicaciones` (hay prueba). Checar NO
  inicia la asignación real (`cuadrillas.js`): es decisión pendiente de Miguel.
- **`src/jornada.js`: LA JORNADA** (El día → pestaña «Jornada»; `docs/JORNADA.md`). No guarda lo que pasó: JUNTA lo
  planeado (`indicaciones`), quién vino (checador), dónde se trabajó (`tramosDeTrabajo`), avances e incidencias, y dice de
  cada tarea qué se sabe y con qué (`jornadaDe`, `ESTADOS`). **«Hecha» sólo es lo que una persona marcó; horas en la
  parcela = «se trabajó ahí». De quien no checa no se dice «no vino»: «no hay con qué saberlo».** El cierre
  (`cierre_jornada`, foto con versión; `reapertura_jornada` con motivo) pide el porqué de cada tarea sin evidencia
  (`MOTIVOS`, lo dice una persona) y qué pasa a mañana (`tareasParaManana`: se proponen con `vieneDe`, una sola vez, y
  se mandan cuando alguien lo pide). `diferenciasDelCierre` enseña lo que llegó después. **Ningún módulo de dinero lee
  la jornada ni su cierre** (hay prueba). Un cambio de plan NO se pierde: `jornadaDe().cambios` enseña el renglón
  original (`cambiada`/quitada) con quién, cuándo, por qué, por cuál se reemplazó y lo trabajado ahí; ese rato no es
  «fuera del plan». Lo hecho y lo cambiado no pasan a mañana. Recorrido: `pruebas/reasignacion_navegador.py` (20).
  **Los seis criterios de Luis para la jornada están SIN implementar hasta validarlos con Miguel** (`docs/JORNADA.md`). «Reasignar equipo» (mover a varios en una captura) está sólo EVALUADA ahí: no se construye hasta saber cómo reasigna Miguel; dar la instrucción no mueve horas, y plan sin asignación (o al revés) se advierte. El tope de IA del mes cubre también la importación (hoja 51).
- **`src/organizacion.js`: LA ORGANIZACIÓN, etapa 1 construida** (página `organizacion`, sólo admin; `docs/ORGANIZACION.md`).
  Es sólo el MAPA: áreas y equipos (`org_unidad`, `_cambio`, `_cierre`), responsables (`org_cargo`, `_fin`), equipo
  habitual (`org_adscripcion`, `_fin`) y apoyo temporal (`org_apoyo`). Todo con fecha «desde»; `organizacionEn(eventos,
  fecha)` la CALCULA; `superiorDe` sale de la cadena; `historialDe`; `enCalidadDe` (para copiar el cargo a lo que se
  haga). Un responsable nace `provisional`. `estructuraProvisional` (ids fijos) crea sólo unidades, sin personas.
  **No da ni lee permisos y nadie decide con él** (hay prueba: ningún módulo de permisos, dinero, asistencia o jornada
  lo importa). Ningún nombre de persona en la lógica (hay prueba). **Quién captura lo valida la BASE (hoja 52)**: los
  hechos `org_*` y `act_*` están en `OPERACION_DE` con la operación `configurar_organizacion`, que es SÓLO OTORGADA
  (ni el superadministrador la tiene por serlo; `puede_operar_evento`, columna `solo_otorgado`); el mapa cuenta con
  `vigentes()`, así que lo no autorizado no aparece. La hoja no le dio el permiso a nadie.
  **`src/actividades.js`: EL CATÁLOGO ÚNICO DE ACTIVIDADES** (pestaña «Actividades» de Organización): `DE_FABRICA` =
  sólo lo que las pantallas ya ofrecían; Reparto, Cuadrillas y la actividad tecleada leen de `catalogoEn`. **No pongas
  otra lista de actividades en una pantalla.** `normalizar` no adivina; lo no reconocido sale en `porLigar` y lo liga una
  persona (`act_equivalencia`). **Las del rancho (Luis, 23 nov): `DEL_RANCHO`** = las 45 del Excel de rayas SIN su código,
  menos Deshierbe (ya estaba), las ocho dichas de otra forma (Regar = Riego… las liga una persona, no la app) y las tres
  ausencias (faltas y vacaciones); se ofrecen, y Subsoleo y Rastreo también. El pase de lista ya lee el catálogo.
  Requisitos (`act_requisito`): legal · interno · experiencia; lo legal nace `por_validar` y
  no se valida sin norma y sin quién validó; lo interno no lleva norma ni cambia de clase. `RESTRICCIONES_ACTIVAS = false`:
  nada restringe todavía. El catálogo trae TODO lo que alguna captura ya ofrecía (25; una prueba lee las listas de
  `App.jsx` y falla si falta una); la bodega es un lugar, no una actividad; `nombres()` sólo ofrece en Reparto/Cuadrillas
  las doce de siempre + las del rancho + lo agregado. Umbral para SUGERIR por actividad (`UMBRAL_PROVISIONAL` 10 días · 40 h · 1 confirmada ·
  12 meses): no acredita ni autoriza. Requisito legal: norma, vigencia, quién validó y cuándo.
  **`src/ejecucion.js`: QUIÉN ORDENÓ · CAPTURÓ · EJECUTÓ · CONFIRMÓ**: `add` le pone `quienes` a toda actividad y
  aplicación (`conQuienes`); se lee con `quienesDe` (los registros de antes: `origen: "registro_anterior"`, sin rellenar).
  **Quien registra una aplicación NO es por eso quien la aplicó**; guardar una aplicación sin aplicadores AVISA antes (`avisoSinAplicador`; no bloquea) y queda «Sin aplicadores identificados»; una cuadrilla es un grupo; `confirmo` nace vacío. Los
  módulos de dinero NO leen `quienes` (hay prueba): siguen con `registradoPor`/`trabajadorId`.
  **Etapas 2 a 6 y el motor de especialidades (`docs/ESPECIALIDADES.md`): SÓLO DISEÑO, sin autorizar.** No
  cambies permisos ni actives recomendaciones; la estructura real espera a Miguel, Fito y Dirección. Lo acordado: cuatro
  niveles (experiencia observada · especialidad declarada · capacitación · habilitación); la experiencia se calcula y
  nunca se vuelve autorización; una habilitación legal no tiene excepción interna; las facultades serán operaciones de
  la hoja 37 con alcance; un cargo no da facultades; las tareas de una orden son las `indicaciones` de siempre.
- **`src/avances.js`: avance de trabajo** (`avance_trabajo`): se registra en la unidad
  que se dice (regulador, surco, caja…). **Avance ≠ pago** (no crea actividades ni costo;
  «siete personas» es un número) y **avance ≠ porcentaje** (los reguladores no son
  iguales: `porcentaje: null`). `sugerenciasDeContinuidad` recuerda lo pendiente diciendo
  en qué se basa, y sólo estima gente con 3 registros iguales. Planear ≠ ejecutar: un plan
  nunca genera rayas, pagos ni costos.
- **LO QUE PIDIÓ MIGUE AL EMPEZAR A USARLA (22 dic; recorrido `auditoria_migue`, 28).**
  - **Lo que ya no se usa no se ofrece y no se borra** (`enUso`, `dejarDeUsar`, `volverAUsar` en `facilidad.js`): una parcela
    que ya no se trabaja («ya no nos la rentan»; botón en Alta de ranchos y parcelas) o una persona que ya no trabaja aquí
    (botón de la puerta en Fichas del personal) queda con `activo: false` y `fuera` (desde, motivo, quién). Sale de las
    listas PARA ESCOGER y todo lo registrado sigue contando; los reportes, el histórico de rayas y «De la raya al costo»
    siguen viendo todas. **Una lista nueva para escoger parcela usa `enUso(data.parcelas)`.** La baja con finiquito sigue
    siendo la de Prestaciones (`bajas.js`): esto es sólo «ya no sale».
  - **La bodega es un destino de la asignación** (`asignar({ bodega })`, `BODEGA_GENERAL`, `tieneDestino` en
    `cuadrillas.js`): parcela, vehículo o bodega, uno solo. `bodega` = el nombre del cultivo o `__general__`. El rato no
    queda «por aclarar» y `actividadesDeManoDeObra` lo devuelve como la actividad de bodega de siempre (`esBodega`,
    `cultivoBodega`, sin parcela), así que el cierre de mes y los ciclos lo cuentan sin otra cuenta. En la tabla por cortes
    es un pincel («Bodega · Ajo», «Bodega (general)»; llave `b:<cultivo>` en el lugar de la parcela).
    **Su nombre lo dice `nombreDeBodega`** («Bodega · Ajo», «Bodega (general)») en la tabla, Reparto, Mano de obra, Movimientos, los
    reportes y el inicio, tenga o no sus marcas la gente (24 dic: en el inicio de Dirección el mismo trabajo pasaba de «Bodega» a «Sin
    parcela» al checar la salida). Lo «general» que viene de la raya (veladores, pastura) no es la bodega: se queda como «General».
  - **Vacaciones como pincel**: tocar el NOMBRE deja la `ausencia` de clase `vacaciones` de siempre (de ese día, autoriza
    quien la pone); no se pinta en grupo, no encima de trabajo pintado, y a quien la tiene no se le pinta trabajo.
    «quitar» la cancela con motivo.
  - **Ficha**: `nombreCompleto` y `correo` (el `nombre` sigue siendo como se le dice, y es el que casa con la raya).
  - **`src/pagare.js` + `<Pagare>` (Personal → Préstamos → «Pagaré para firmar»)**: arma el papel con lo registrado y lo
    que se escribe al imprimir (`inicioDelPagare`, Migue 23 dic: a la orden de quién empieza en el primer titular de Socios o el último titular usado,
    con los demás y la sociedad escrita a mano como botones; el lugar, siempre en `LUGAR_HABITUAL`; vencimiento
    vacío = a la vista; por lo entregado o por lo que falta). No guarda nada, no cambia el préstamo, no lleva intereses,
    y el abono por semana va APARTE como control interno (dentro lo volvería una promesa con condiciones). Nombres
    reales de a quién se le paga nunca en el código.
- **`src/propuestas.js`: LO PROPUESTO PARA MAÑANA** (El día → Reparto): riego que ya toca (`cultivo.riegoCadaDias` +
  `riegoNecesario`), etapa que empieza (`cultivo.fenologia`), lo del plan del cultivo (`cultivo.plan`, lo escribe Fito
  en Variedades) que no se ha registrado, y helada o lluvia fuerte de mañana. Cada una con su porqué. No crea tareas
  ni manda a nadie. `auditoria_propuestas`.
- **LA PRIMERA SEMANA, DEL LUNES A LA HOJA DE PAGOS DEL SÁBADO (5 dic; `docs/PRIMERA-SEMANA.md`).** Lo que hace que se use
  todos los días es que, con sólo registrar los días, el sábado salga solo lo que le toca a cada quien. Se recorre con la
  base como está producción y como pasa de verdad (se empieza un miércoles, alguien falta, alguien sale antes, se olvida
  un paso): `pruebas/auditoria_primera_semana_navegador.py` (83), que cuenta los toques DESDE EL INICIO de la app y falla
  si suben (un día igual al anterior: 5; el lunes: 5; la hoja para firmar: a 2). Lo que salió de ahí y no se rompe:
  - **Después del primer día el inicio sigue diciendo dónde se registra el día**: «El trabajo de hoy» (`elTrabajoDeHoy` en
    `hoy.js`, `<ElTrabajoDeHoy>`; tarjeta `hoy` de `TARJETAS`, con su ✕). Un toque a la tabla de hoy; nombra los días de
    esta semana que nadie registró y los que tienen gente pintada sin entrada ni salida; lleva a Pagos. Sólo dice y lleva
    (hay prueba: `hoy.js` no escribe y ningún módulo de dinero lo importa). Mientras tenga algo que pedir, las preguntas
    abren plegadas (`faltaAlgoDeHoy`). La tabla se abre en un día con `irCon("eldia", { tab: "cortes", fecha })`.
  - **Un día que nadie registró NO son 23 personas que «no vinieron»** (`diasSinNadie`, `registradosPorDia` en
    `pagos.js`): si de nadie hay nada (marca, celda, destajo, actividad, ausencia ni pase de lista), Pagos lo dice UNA
    vez por día (`<DiasSinRegistrar>`), con su botón a la tabla, y Asistencia lo cuenta una vez. Pasaba cada mañana hasta
    registrar el día. **No cambia el pago**: ese día sigue sin contar. La lista persona por persona sigue detrás de un
    toque. Con menos de tres personas no se supone nada. A quien no tiene El día (Finanzas) no se le ofrece el botón.
  - **Pintado y sin entrada ni salida tampoco es «no vino»** (`pintadosSinMarcas`, `cortes.js`): se dice por día y lleva a
    su tabla. En la tarjeta de cada quien: «sin explicar» es sólo lo suyo; lo del día va aparte.
  - **Copiar del día más cercano con algo pintado** (`diaParaCopiar`): los lunes «ayer» fue domingo. Hacia atrás hasta una
    semana y, si no hay, hacia adelante sin pasar de hoy (un día atrasado). El botón dice de cuál («Copiar lo del
    sábado 12»). **No vuelvas a suponer que ayer hay algo.**
  - **Los mismos de ese día, de un toque** (`losMismosDe`; 25 dic): los que estaban pintados el día del que se copia y todavía no están en la tabla. Cada
    mañana se agregaba a los de siempre uno por uno, o se ponía a toda la gente y había que quitar a quien no vino (a quien se quedaba se le pintaba trabajo).
  - **Si al copiar hay cortes que todavía no empiezan, se dice junto y con sus nombres**; y lo que contesta un botón se ve aunque la lista sea larga (`useDicho`).
  - En Pagos el total y «Hoja para firmar» van ARRIBA (estaban debajo de las 23 personas), y la hoja avisa si le faltan
    días enteros. `diaConNombre`/`diasConNombre` (`calculos.js`): donde lo lee una persona, «lunes 7», no 2026-12-07.
  - **A quién le falta la SALIDA** (`sinSalidaHoy`, `sinSalidaAntes` de `elTrabajoDeHoy`): si el día se registra antes de
    que acabe el último corte, la tabla pone sólo la entrada. Mientras es HOY ese tiempo corre (provisional) y se ve en
    la parcela; al cambiar el día, entrada sin salida = «no se sabe cuánto tiempo»: el día SÍ cuenta para el pago y su
    costo NO llega a ninguna parcela (queda por aclarar). El inicio lo dice por día, con su botón a esa tabla, donde un
    toque pone las salidas por lo pintado. De hoy sólo lo dice cuando ya acabó el último corte. **No pone salidas solo.**
  - En la lista persona por persona de Asistencia, junto a «Decir qué pasó» va «Sí vino: registrar su día» (a la tabla de
    ese día). Lo pintado HOY sin entrada ni salida se dice, pero no cuenta como pendiente de Asistencia hasta mañana.
  - Lo pintado sin marcas y lo que quedó sin salida se recuerda SIETE días aunque ya sea otra semana (el sábado se
    arregla el lunes); los días que NADIE registró, sólo los de esta semana (lo de antes de empezar no es atraso).
    `pintadosSinMarcas` no pide a quien ya tiene su ausencia dicha o su actividad tecleada de ese día (pásale
    `actividades`). La hoja para firmar avisa si HOY todavía no está registrado. Lo que nadie registró la SEMANA
    PASADA (`atrasadosDeAntes`) se recuerda toda esta semana, sólo si esa semana se usó la app y no se cerró, y sólo
    los días posteriores al primero registrado de esa semana.
  - **La hora de la comida se AVISA al poner las marcas** (`ponerMarcas` en `ElDia.jsx`: `pista`): entre dos cortes que
    no se tocan queda un rato sin pintar, «por aclarar» (un décimo del día de cada quien no llega a ninguna parcela) hasta
    que alguien toca «La comida (13–14) fue descanso». Decirlo es de una persona: **no lo aclares solo**. **Se puede decir
    UNA vez (23 dic): «13–14: siempre es descanso»** (`cambiarDescansos` → regla `descanso_cortes`: `preguntar` de fábrica ·
    `con_el_dia` · `aparte`), con el permiso `cambiar_reglas` y desde un día: el lunes de la semana que se está viendo, o hoy
    si ya está cerrada; lo de antes no se mueve. Con `con_el_dia` el día completo se reparte entre lo que sí se hizo (el
    descanso pesa $0, como pidió Luis el 22 nov); con `aparte` el rato es costo de personal. **Sólo vale para el descanso
    ENTERO entre dos cortes, sin destino y sin aclaración propia** (`tramosDeTrabajo`, `t.conElDia`): un rato vacío dentro de
    un corte, o la mitad del descanso, sigue «por aclarar». Lo que alguien aclaró a mano manda sobre la regla. «Volver a
    preguntarlo cada día» la quita desde ese día.
  - En un papel que se firma la semana va en palabras: `periodoEnPalabras` («del lunes 7 al domingo 13 de diciembre de
    2026»), en la hoja para firmar y en la ventana del pago. El navegador de semanas de Pagos sigue con la fecha corta.
  - En el recorrido, el reloj de la nube de imitación avanza ANTES que el del teléfono (`avanza`): si no, la app mide
    —bien— que el teléfono va adelantado y lo dice.
  - **El sábado y el domingo son días cortos (Luis, 7 dic: «el sábado se trabaja hasta las 3 más o menos, a lo mejor
    antes… ese día se paga»; el domingo es raro y va incluido en el salario, sin prima aparte).** Reglas `horas_sabado` y
    `horas_domingo` (6, PROVISIONALES): desde cuántas horas la salida NO se pone a revisar. Sólo eso: el pago sigue siendo
    su día completo, y no cambian las horas adicionales ni el pago por hora (`horasDelDia` en `manoDeObra`).
  - **Un día que no se trabajó para nadie (23 dic)**: «No se trabajó: pagarles su día», en la tabla vacía de ese día y en
    Pagos → Asistencia («El jueves 24 no se trabajó»). Sirve para un festivo y para un día que dio el patrón. Las cuentas y
    el pago doble de quien sí vino están en `docs/reglas/pagos.md`, «El día festivo».
  - **El motivo de poner las marcas a mano** propone el último que sirvió, nunca uno de prueba (`ultimoMotivoDeMarcas` ignora
    «Prueba», «x» y los de una letra); de entrada, «Todavía no se checa en el rancho».
  - **PAGAR A TODOS Y LA LISTA FIRMADA (Luis, 7 dic: «la mayoría en parte con dispersión por transferencia, pero todos
    tienen efectivo»; «la lista de raya firmada sí sirve como comprobante… los recibos de nómina no los firman, firman la
    lista»).** Pagos al personal → «Pagar a todos» (`propuestaDePagos`, `registrarPagosDeTodos` en `pagos.js`,
    `<PagarATodos>`): por persona, de entrada la transferencia que se le dispersó la SEMANA PASADA (sin pasar de lo que
    falta) y el resto en efectivo; se revisa y se registra con un toque; cada persona queda con sus `pago_personal` (uno
    por medio), validados por la base uno por uno. **No toca los abonos a préstamo** (se aplican antes, en el renglón de
    cada quien; nunca se descuentan solos). La foto de la LISTA DE RAYA FIRMADA es el comprobante de la semana: evento
    `lista_firmada` (`guardarListaFirmada`, `listasFirmadasDe`; la foto sale sola al almacén de comprobantes); otra foto
    es otra versión y la de antes se queda; con ella, los pagos de esa semana dicen «con la lista firmada». Recorrido:
    `auditoria_primera_semana` (23 personas, tres con transferencia: cinco toques; eran 46).
- **Campo (22 nov)**: los cultivos se dan de alta en la app (`revisarCultivo`; identificador por nombre); `revisarRancho`,
  `revisarParcela`; **una parcela con algo registrado no se elimina** (`usoDeParcela`), ni un rancho con parcelas. **La
  cosecha de una parcela es UN registro con identidad propia** (`idDeCosecha`) y sus listas (`registros`, `ajustes`,
  `usosSemilla`) se UNEN entre teléfonos (`unirCosecha`); **un registro de cosecha no se borra: se cancela con motivo**
  (`cancelarRegistroDeCosecha`; toda suma pasa por `registrosVivos`; lo cancelado gana al unir). Recorrido:
  `auditoria_campo` (63). La nube de imitación ya respeta `id=eq.` y deja lápida al borrar.
- **Captura diaria (22 nov)**: «Mis días» del trabajador enseña la MISMA cuenta que Pagos (semana: corresponde,
  entregado, falta) — nunca pase de lista × sueldo. **Quien cobra por día cobra su día aunque se anoten menos horas**: las
  horas sólo reparten el día entre parcelas (`calcularCostoManoObra`), y las pantallas de captura deben decir eso mismo.
  **Un día con actividad tecleada no se cuenta otra vez como tiempo sin asignar** aunque la persona haya checado
  (`conTecleado` en `pagadoSinActividad`). Aprobar o rechazar a un externo deja `revisadoPor`/`revisadoEn` (rechazar pide
  `motivoRechazo`); atender una incidencia deja `resueltaPor`. **Sólo un encargado o superior marca la asistencia de otros
  (Luis, 22 nov)**: el trabajador no tiene el pase de lista, salvo el cabo que nombró un administrador (`esCaboSesion`).
  **Un externo nace sin pago**: la base es la regla `tarifa_externo_dia` (vacía de fábrica); cada registro la puede
  cambiar y Aprobar externos señala lo que se aparta de ella. Recorrido: `auditoria_captura` (66).
- **Dos decisiones distintas del mismo día no se aplican calladas** (`decisionesEncontradas`, `cuadrillas.js`):
  Asistencia enseña las dos con quién, cuándo y por qué y deja cancelar la que no vale; vale UNA (la última; a igual
  hora, por identificador: igual en todos los teléfonos). `historialDeDecisiones` enseña también las canceladas. **Con la
  semana cerrada no se decide ni se cancela una decisión** (`SEMANA_CERRADA`): se reabre con motivo; lo que llegue tarde
  de otro teléfono sale en la diferencia contra el cierre con su autor y motivo. Recorrido: `auditoria_ausencias` (36).
- **`src/cortes.js`: LA TABLA POR CORTES (Luis, 22 nov; construida el 23 nov)** — El día → «Por cortes». Gente en
  renglones, cortes del día en columnas; se escoge un pincel (actividad en una parcela) y se pinta. **Cada celda es una
  asignación de siempre** (`asignar` con `datos.corte`): el costo sale de `manoDeObra`, sin otra cuenta. Una celda termina
  al acabar su corte si el siguiente no empieza ahí o está vacío (así lo no pintado queda «por aclarar» y no se le carga a
  la parcela de antes); la celda vale lo último que se pintó (`capturado`), repintar deja historial, borrar es un fin con
  `borra` (no se borra nada), lo que todavía no pasa no se pinta, con la semana cerrada no se pinta. **El horario lo escribe un
  administrador al pie de la tabla y vale DESDE un día** (`cambiarHorario`, `horarioDe`; Migue, 22 dic: 7–10, 11–15 y 16–18:30;
  cambia por temporada): siempre se pide con la fecha (`cortesVigentes(eventos, fecha)`), un día ya pintado conserva sus horas,
  y el de fábrica es 7–10, 10–13 y 14–17. Con dos descansos, un toque aclara los dos. **Quien sólo tiene celdas borradas sale de la tabla** (Migue, 23 dic; `recienBorrados`
  lo deja a la vista, con su «quitar», mientras se corrige). **AYER y el horario están a la mano** (Luis, 22 dic): «Ayer» en la
  tabla, en la tarjeta del inicio y en «+ Registrar»; «Cambiar el horario» también desde esa tarjeta. El modo «plan» (a qué va cada
  quien) NO está construido: el plan sigue siendo las `indicaciones`.
  **Sucesora de «Registro de varios» y del reparto (Luis, 23 nov: «que no se pierda nada»)**: pincel de vehículo
  (`vehiculoId` + `beneficiaId`, `llaveDePincel`); agregar a mano a quien no checó (`tablaDelDia({ incluir })`) y ponerle
  entrada y salida por lo pintado (`marcasPorLoPintado`: la marca a mano de siempre, con motivo, sólo encargado o admin, y
  nunca a quien ya tiene marcas); «Pintar como el plan» (`propuestaDelPlan`: sólo cortes que ya empezaron y vacíos; dos
  tareas sin hora no se escogen); lo pendiente de otros días como pincel (`sugerenciasDeContinuidad`); quién lo ha hecho
  antes (`experienciaObservada`, nivel 1 de ESPECIALIDADES: sólo informa, sobre `actividadesContables`); destajo del
  personal (`anotarTareas`) y de externos (`actividadDeExterno`: el mismo renglón que «Registro de varios»); avance
  (`registrarAvance`, alimenta lo pendiente de mañana); «la comida fue descanso» (`aclararTiempo` descanso_autorizado,
  lo toca una persona). Un pincel que no se usó no se guarda al salir. Las pantallas viejas siguen hasta validarlo con
  Miguel. **Lo asignado en Equipos de trabajo se ve en la tabla (punteado, `asignadoFuera`) y no se pisa**: no sale «checó
  y no está pintado», pintar el corte de antes no lo termina, y un cambio a medio corte se avisa en la celda. Recorrido:
  `auditoria_cortes2` (48). A quien ya se fue (su última marca es una salida, `seFueAntes`) no se le pinta EN GRUPO
  (repetir, pintar a todos, copiar ayer, el plan); su celda sí. Si a media mañana sólo se le pudo poner la entrada por lo
  pintado, el mismo botón le pone la salida cuando acaba su último corte. **Si el día ya acabó y en su última parte no hay NADIE pintado, primero se
  pregunta si todos salieron a esa hora** (`faltaPintarLoUltimo`, 25 dic): el miércoles se pintó hasta la 1 y nadie volvió a pintar la tarde; con la salida
  puesta a la 1 eran nueve «salieron antes» y lo que se pintara después ya no contaba. **La cuota por hora de una máquina** (lo que «Registro de varios» cargaba
  con `costoMaq`) no la carga la tabla: el operador en el vehículo lleva su costo REAL a la parcela que se dijo.
- **`src/espera.js`: EL TIEMPO ESPERANDO TAREA (Luis, 23 nov)** — Mano de obra → «Tiempo esperando tarea». Sale de
  `manoDeObra` (los ratos sin asignar dentro de la jornada): al llegar (entrada → primera asignación) y entre tareas (fin →
  siguiente), en horas y en pesos: «lo que un plan hecho de víspera podría ahorrar». Aparte y sin contar: después de la
  última tarea, la comida entre cortes y lo aclarado con otra causa; «espera» aclarada = confirmada, sin aclarar = posible.
  Sólo informa; ningún módulo de dinero lo lee (hay prueba). Es grueso hasta que haya registro en tiempo real: se dice.
- **`src/cercania.js` y `partes/cercania.jsx`: ¿QUÉ PARCELA TENGO MÁS CERCA? (25 dic).** «Usar mi ubicación» en la captura de planta, cuadrilla y externo. Una parcela está donde se le escribió o en el centro
  de su límite del mapa; de la que no se sabe no se inventa (va al final, sin distancia), y si no se sabe de ninguna el botón no sale. Si el teléfono no da la ubicación se dice y la lista queda como estaba:
  antes se suponía una en Sonora y cada parcela decía «NaNkm». Recorrido: `facilidad`.
- **`src/gps.js`: CHECAR DESDE EL TELÉFONO PROPIO (Luis, 22 nov; construido el 23 nov).** Un administrador activa a la
  persona en su ficha (`checaConGps: "si"`, `ranchoId` = su rancho de siempre); al salir de su cuenta en el teléfono de esa
  persona, el encargado lo liga COMO SUYO (la persona escribe su PIN → `vinculo.soloDe`). Ahí sólo ella checa, con su
  PIN, y la ubicación del teléfono dice dónde está (`dondeEstoy`): en su rancho, marca normal con posición, precisión y
  distancia; en otro, pide a qué fue (`motivo`); lejos de todo rancho, NO se registra; poca precisión, la marca queda
  `porRevisar`. Radio y precisión: reglas `gps_radio_m` (300) y `gps_precision_m` (100), **provisionales**. Jornadas lo
  distingue (`textoDeMarcaGps`). Sin activar a nadie, nada cambia. **Sin probar con un GPS de verdad** (prueba de campo);
  se puede falsear con aplicaciones: desanima el mal uso, no lo impide.

**EL MISMO DÍA EN TODAS LAS PANTALLAS (23 dic).** A la misma hora el inicio de la administración decía «hay registro de 18 de 22», el de
Dirección «nadie ha checado» y el del encargado «Presentes hoy 0». Ahora hay dos cuentas y nadie suma por su lado:
- `src/hoy.js` (`hoyEnElRancho`, `elTrabajoDeHoy`, `loUltimoDelCampo`): cuánta gente tiene algo registrado, quién está en la tabla sin su
  entrada y su salida, quién de vacaciones o con permiso, y en qué se trabaja. Lo leen todos los inicios, Parcelas y el asistente.
  **De un día que sólo está en la raya de Excel (25 dic), la raya dice quién y en qué**: cada quien con el nombre de su ficha si ya se ligó, y si no como lo
  escribió la hoja; una cuadrilla cuenta por los que eran. Una ausencia pagada no es un trabajo, ni un pago que no dice de qué días (`loTrabajado`, en el
  Resumen semanal, tampoco los cuenta). Los días que ya trae la hoja no salen en el inicio como olvidados (`diasDeLaRaya`).
  **A quien no le toca trabajar ese día no se le echa de menos (25 dic, `descanso`)**: el domingo se dice «es domingo: a nadie le toca trabajar», y en un festivo, que lo es;
  no se pide registrar el día ni se cuenta a nadie «sin ningún registro». A quien sí trabaja los domingos (sus días de asistencia) se le sigue esperando.
  El botón del inicio para el día de antes (`anterior`) lleva el lunes a la tabla del sábado.
- `src/loTrabajado.js` (25 dic): **lo que se hizo en varios días, una sola cuenta** para el Resumen semanal y para «¿qué se hizo esta semana?» del asistente, por
  trabajo y lugar: en cuántos días y cuántas personas el día que más. El resumen decía «Encostalar 9 veces» (eran cinco personas el lunes y cuatro el martes), y lo
  pintado sin entrada ni salida salía en uno y en el otro no: ahora sale en los dos y dice que todavía no trae sus horas ni su costo.
- `src/diaDeCadaQuien.js`: qué pasó con cada persona cada día (trabajó y está dicho, está en la tabla, palomeado sin decir en qué,
  vacaciones, falta…). Lo leen Pase de lista, Jornadas, los avisos y «Mis días». Quien trabajó en la bodega ya tiene su día dicho.
  **Lo de la raya de Excel también se sabe (25 dic, `raya`)**: una semana con su raya adentro salía en blanco, como si nadie hubiera venido. De quien ya se
  ligó sale su día (y si se le pagó sin trabajar, por qué); los nombres sin ligar se dicen arriba (`sinLigar`).
Lo pintado por error y borrado no cuenta como registro. En Jornadas «Checaron» son los que checaron; de los demás se dice lo que se sabe.
El Checador no ofrece ranchos de los que ya no se trabaja ninguna parcela (`ranchosEnUso`) ni la nave dos veces (`esLaNave`).

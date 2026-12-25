# Reglas: Costo directo y completo, resultado, ciclos, reportes, maquinaria, caja, banco y varios RFC

Parte de `CLAUDE.md`. Léela completa antes de tocar algo de esta área; una regla nueva del área se escribe aquí.

- **`src/socios.js`**: varios RFC, una sola empresa. El eje del sistema.
- **`src/vigilancia.js`**: que el dueño se entere a tiempo.
- **`src/vehiculos.js`**: `costoDeVehiculos` (historial) y `repartirVehiculos`
  (a qué parcelas benefició). Son dos vistas del MISMO dinero: lo repartido +
  lo pendiente + lo que no fue a producción suma exacto el costo, y NO entra a
  `actividadesContables` ni a los gastos otra vez. Una máquina que ya carga
  `costo_hora` en actividades no se reparte encima. Sin dato no hay reparto:
  queda pendiente con su porqué.
- **`src/indirectos.js`: costo DIRECTO y costo COMPLETO.** `actividadesContables`
  y `total` de los reportes son y siguen siendo el DIRECTO. Lo indirecto llega
  de FUENTES (`juntarFuentes([...])` en `normalizeData`; hoy sólo
  `fuenteVehiculos`, que reparte mes por mes) con `partes` (fecha, base,
  `explica`), `pendientes` (con su causa) y `noProduccion`. Los reportes lo
  enseñan con `<DosCifras>` (`r.completo`). **Una fuente nueva de indirectos se
  agrega a esa lista; nunca se mete a `actividadesContables` ni a los gastos.**
- **`src/cierreMes.js`**: `costoDelMes` (por parcela: directo, indirecto,
  completo; lo pendiente aparte) y su foto (`cierre_mes`, con versión;
  `reapertura_mes` con motivo). Lo que cambie después sale en
  `ajustesPosteriores`; la foto no se toca. Está en Reportes → «Cierre de mes».
  Permiso propio: `cerrar_mes`.
- **`src/conciliacion.js`** (`conciliarMes`, en Reportes → Cierre de mes):
  por persona y concepto, qué se GENERÓ (costo del mes), qué AJUSTE hubo al
  determinar, qué costo nuevo trajo una baja, qué se PAGÓ (nunca costo) y qué
  se debe; con el porqué de cada importe y su relación con el pago. **Su
  comprobación (`cuadra`) compara ese costo contra lo que de verdad entró a
  los indirectos por las fuentes `prestaciones` y `bajas`**: si alguien mete
  un costo por otro lado, aquí truena. El resumen se guarda en la foto del
  cierre (`datos.personal`).
- **`src/resultado.js`: RESULTADO, INVENTARIO y FLUJO son tres cifras.**
  Decidido por Luis (20 nov): los **insumos son costo cuando se CONSUMEN**,
  no cuando se compran; comprar aumenta el inventario y, al pagarse, mueve el
  flujo. `resultadoDelRancho` (lo causado) trae `produccion` y `generales`,
  y aparte `inventario` (valor a costo promedio, lo comprado, lo por valuar y
  lo que no tiene precio — que NO vale cero). `flujoDeEfectivo` cuenta el
  dinero el día que se mueve. El inicio y Finanzas leen de `resultadoDe(data)`
  / `flujoDe(data)`: **no sumes ingresos y egresos por tu lado.** Un gasto de
  categoría «insumos» sin parcela ni vehículo es compra de almacén
  (`esCompraDeAlmacen`): inventario, no gasto. Los gastos de un vehículo NO
  se suman como gasto: ya vienen en la fuente de vehículos.
- **Maquinaria: cuota APLICADA contra costo REAL, nunca sumados**
  (`vehiculos.js`). La cuota por hora que cargan las actividades es el costo
  aplicado (provisional). El real es operador + combustible + mantenimiento +
  depreciación. De una máquina con cuota, a los indirectos sólo entra la
  DIFERENCIA (real − aplicado, puede ser negativa), con el tratamiento de la
  regla `maq_diferencia`: `pendiente` (defecto) · `aplicado` (a las mismas
  parcelas, en la proporción de la cuota) · `general`. Sin ningún costo real
  capturado ese mes no hay diferencia (`sinReal`): no se supone cero.
  `conciliarMaquinaria(repartos, mes)` es lo que enseña el cierre de mes.
- **`src/equipos.js` + `pantallas/Maquinas.jsx` («Maquinaria y vehículos», página `maquinas`, grupo Almacén): CADA MÁQUINA, SU
  CENTRO DE COSTO (Luis y Migue, 23 dic).** Es una VISTA de lo registrado: no crea costo ni cambia el reparto a parcelas.
  Reparación = refacciones y aceites del almacén + gastos con `vehiculoId` + el rato de quien la arregló (`esReparacion`: «Reparar
  la máquina» en El día) + los días de la raya («GO1 TRAC ALTO»; `maquinaDeTexto` junta las maneras de escribirlo, y
  `maquina_de_raya` dice cuál es: ya estaban en gasto general, aquí sólo se dice de quién fueron). Aparte: combustible, operador,
  seguro/placas y renta. `descompostura` y `maquina_reparada` (eventos) dan los días parada; una falla que no la para no
  cuenta. Las señales (`maq_pct_revisar` 50 %, `maq_veces_revisar` 4: PROVISIONALES) dicen «conviene revisar» con su cuenta y lo
  que falta; nunca «cámbiala», y sin días de trabajo registrados no se dice que trabajó poco. El encargado anota
  descomposturas y no ve importes; Dirección ve y no captura. Caja chica: clase `gasto_maquina`. `auditoria_maquinas`.
  Es el ÚNICO lugar donde se da de alta (24 dic): Personal lleva ahí. Lo que se le carga a la parcela por hora (`costo_hora`) va en
  «Más datos». La dada de alta por error se quita; la que ya tiene algo registrado no se borra: «Ya no la tenemos» (`dejarDeUsar`)
  la saca de las listas para escoger (`enUso`) y de los avisos, y su cuenta se queda. «Lo que dejó de aparecer» sabe de ella por
  todo lo registrado (tabla del día, diésel, llevar gente, taller), no sólo por lo tecleado; la descompuesta se avisa aparte.
  **La refacción se dice donde entra (23 dic)**: en Papeles, al terminar («¿Fue para una máquina o vehículo?»); en la pregunta
  del inicio y en Finanzas → «Insumos por clasificar» («Fue para una máquina o vehículo»); y hablada al asistente. Todas usan
  `gastoDeMaquina` (refacciones, o combustible si el concepto lo dice): el mismo gasto cambia de dueño, nunca se crea otro.
  Sólo se ofrece si hay máquinas dadas de alta.
- **`src/escenario.test.js`**: un mes completo de punta a punta (compra,
  recepción, consumo, valuación, máquina, bono, pagos). Si cambias cómo se
  cuenta algo, esta prueba dice en qué apartado se movió.
- **Lo que no tiene parcela también entra al cierre de mes**: trabajo de
  bodega de un cultivo (`bodega`, directo de producción, no de una parcela),
  trabajo general de bodega y compras del personal sin parcela (gastos
  generales), y actividades sin parcela ni bodega (`sinParcela`, a la vista).
  El reporte por cultivo ya NO reparte los gastos generales de bodega.
- **El trabajo general se llama por lo que es, igual en todos lados (25 dic).** `cultivoBodega: "__general__"` guarda juntos lo general del
  RANCHO (supervisar, chofer, mandados), el taller, el ganado y lo general de la BODEGA (lo pintado o anotado como «Bodega (general)», o la raya
  que dice que fue en la bodega). Cuál es lo dice `queGeneralEs` y cómo se llama, `NOMBRE_DE_LO_GENERAL` (cuadrillas.js): con eso lo separan el
  cierre de mes, su PDF, el asistente, los ciclos y Mano de obra (`dondeSeTrabajo`, loTrabajado.js: ahí también va en su renglón lo que la raya
  pagó sin trabajarse). Antes el cierre, Mano de obra y «¿cuánto se ha gastado en la bodega?» le cargaban todo a la bodega. El nombre de cada gasto general sale de
  `nombreDeGasto` (cierreMes.js): una categoría nueva se pone ahí, o saldría la clave.
- **Gastos generales en el cierre de mes** (`costoDelMes().generales`): los
  egresos sin parcela ni vehículo, por categoría. Van APARTE, no se reparten
  a parcelas (falta una política, y es decisión de Luis). Las compras de
  insumos para el almacén tampoco son gasto del mes (`paraAlmacen`): su costo
  nace al consumirse. `rancho` = completo + pendiente + no producción +
  generales, sin contar nada dos veces. El cierre enseña tres bloques que no
  se mezclan: 1) directos de producción, 2) indirectos atribuibles a
  producción (repartidos + pendientes), 3) gastos generales de operación y
  administración (aquí entra lo que una fuente marca `general`, como las
  bajas). **Un gasto general nunca sube el costo de una parcela.**
- **`src/ciclos.js`: el cultivo de una parcela DEPENDE DE LA FECHA.** Sale del
  ciclo (`siembras`) que la parcela tenía ese día (`cultivoEn`, `partesDe`),
  no de `parcela.cultivo`. Un ciclo terminado sigue contando en sus fechas;
  dos ciclos a la vez reparten (por superficie o parejo) con suma exacta, nunca
  se carga entero a los dos; lo que cae fuera de todo ciclo queda `sinCiclo`,
  a la vista, y no se reparte. Lo de cada ciclo sale de `src/porCiclo.js` (abajo: UN SOLO MOTOR POR CICLO). **No vuelvas a
  agrupar costos por `parcela.cultivo`**: es el error del Excel (una ubicación
  = un cultivo para siempre). Una parcela sin ningún ciclo usa su cultivo
  anotado, y la pantalla lo dice.
- **Un gasto de «insumos» no es siempre una compra para el almacén**
  (`claseDeInsumo`, `resultado.js`): `destinoInsumo` = inventario · produccion ·
  general · otro; sin decir → **por clasificar** (ni gasto ni inventario; en el
  flujo sí). Se clasifica en Finanzas → Resultados.
- **`src/caja.js`: NO TODA SALIDA DE CAJA CHICA ES GASTO (Luis, 21 nov).** Cada salida dice qué fue (`clase`) y de eso
  depende a dónde se carga, usando lo que ya existía: `gasto_parcela` y `gasto_general` dejan un gasto ligado
  (`egresoDeCaja`, id fijo `eg-<movimiento>`, `cajachicaId`; el general SIN parcela → gastos generales);
  `inventario` deja un gasto de «insumos» con `destinoInsumo: inventario` (no es gasto hasta que se use);
  `prestamo` y `pago_personal` NO crean nada: se LIGAN (`eventoId`, `revisarLiga`: mismo importe, vigente, libre) a la
  entrega o al pago que vive en su pantalla; `traspaso` no cuenta; `otro` = por clasificar. **El fondo que entra a la
  caja es un traspaso: ni ingreso ni gasto.** El flujo lee `salidasDeCajaAlFlujo`: una salida se cuenta UNA vez — por
  su gasto, por su evento, o aquí como `caja_por_clasificar` / `caja_por_ligar`; nunca desaparece. Una salida de antes
  sin clase ni parcela es «por clasificar». Lo pendiente sale en Caja chica y en Finanzas → Resultados
  (`pendientesDeCaja`). **La caja no crea préstamos ni pagos**, y de un movimiento sólo se corrige el concepto.
- **Maquinaria**: la diferencia cuota−real se reparte por defecto a las parcelas
  que usaron la máquina, en proporción a la cuota. Si falta combustible,
  depreciación (o `sin_depreciacion`) o un precio, la cuenta está `incompleta`
  y **no hay diferencia a favor**: se conserva la cuota. El uso general del
  rancho no va a parcelas. Los ajustes de valuación de un vehículo se quedan
  en ese vehículo (`consumosConAjustes`).
- **LA CIFRA DEL INICIO DICE DE CUÁNDO ES (Luis, 12 dic; `src/periodos.js`).** La utilidad del inicio del administrador sumaba
  todo lo registrado sin decirlo (con la raya de un año salió una pérdida de millones sin fecha). Ahora trae un selector:
  esta semana · semana pasada · este mes · mes pasado · 3 meses · este año · año pasado · todo lo registrado, y dice sus
  fechas. Con periodo, la cuenta es `ingresosDe` − `costoDe(...).rancho` (las del cierre de mes); «todo» sigue siendo
  `resultadoDe`. Lo escogido se recuerda en el aparato (`LLAVES.periodoInicio`). El inicio tiene que seguir cabiendo en
  menos de dos pantallas (`menu_navegador`).
- **EL MISMO NOMBRE, LOS MISMOS DÍAS (24 dic; `src/periodos.js`).** «Esta semana» es de lunes a hoy y «semana pasada», la completa, en el inicio, en
  ¿Cómo vamos?, en el diseñador y con el asistente (en ¿Cómo vamos? eran los últimos siete días: la misma palabra con otra cifra). «7 días» son siete
  contando hoy (`ultimosDias`): en Movimientos eran ocho y un sábado traía dos rayas. «Últimos 3 meses», `ultimosMeses`. Una pantalla no cuenta los días
  por su lado: los toma de ahí (hay prueba).
- **De la raya se enseña el NOMBRE de la actividad, no su clave** (Luis, 17 dic: al enseñarle el detalle a su papá salían
  «A08»): `nombreDeActividad` (`costoRaya.js`) la lee con lo que una persona ya dijo (`clave_aprendida`) en esa fecha;
  lo que nadie ha dicho se queda como venía, y la clave original queda en `_deRaya.clave`. Y con el nombre del catálogo
  (`nombreDelCatalogo`, `MISMA_ACTIVIDAD` en `actividades.js`, Luis 17 dic «sí, júntalas»): «Deshierbar» es «Deshierbe»,
  «Regar» es «Riego»…, así que en los reportes cuentan como una. También lo que viene escrito con letra (`nombreDelDia`; 25 dic: «EMPACAR» y «LIMPIAR» salían aparte).
- **UN CULTIVO, UN SOLO NOMBRE (25 dic; `nombreParejo` en `src/cultivos.js`).** El catálogo del rancho trae «Alfalfas» y «Tomate rojo»; la raya y los reportes,
  Alfalfa y Jitomate: el Calendario decía una cosa y Resultados otra. `normalizeData` lee el catálogo, las siembras y las parcelas con el nombre parejo (lo guardado no
  cambia). Sólo el plural y ese otro nombre: «Chile mirasol» y «Maíz blanco» dicen cuál es y se quedan. Si el catálogo ya tiene los dos, cada uno se queda con el suyo.
  **La tomata es un cultivo aparte** (Luis): ni tomatillo ni jitomate; por cómo empieza se tomaba por jitomate.
- **`src/cicloAgricola.js`: EL AJO POR CICLO (Luis, 17 dic).** Un ciclo del ajo va de AGOSTO a JULIO («Ajo 2025-2026»).
  Cada trabajo cae por su MOMENTO (`momentoDe`): preparación de semilla (desgranar) → el ciclo que empieza; cosecha y
  postcosecha (limpiar) → el que se cosechó (de abril en adelante el de ese año, antes el del año pasado); lo demás por su
  fecha. `MOMENTO_DE` sólo trae lo que dijo Luis y lo obvio; lo demás sale «por decir» y se cuenta por su fecha. Si la raya
  escribió «AJO POSTCOSECHA», es postcosecha. Dicho por Luis (17 dic): empacar, correr en la corredora, hacer coronas,
  enchorizar y seleccionar = postcosecha; voltear, desvarar y arrodillar (el rodillo que desterrona) = campo; corte,
  juntar y manojear = cosecha. **Seleccionar ≠ Seleccionar semilla** (Luis, 18 dic): la de semilla es antes de la siembra
  (preparación, ciclo que empieza; actividad propia en `DICHAS_POR_LUIS`, o «semilla» escrito en la raya); la de ajos es
  después del corte (postcosecha; también «correr los ajos»). Finanzas → Resultados → «El ajo por ciclo». **Sólo agrupa: no cambia ningún
  importe, cierre ni parcela.** Recorrido: `ciclo_ajo` (4).
- **LOS CICLOS MÁS LO GENERAL SON LO DE RESULTADOS (24 dic).** El resultado por ciclo, su PDF, el «Costo por cultivo» y el diseñador traen
  el trabajo y los gastos de campo; no las prestaciones, los sueldos de los socios, los gastos chicos ni las mermas. Su total no era el de
  Finanzas y nadie decía por cuánto. `fueraDeLosCiclos(data, periodo)` (cuentas.js) lo da con su nombre: se enseña junto y en el papel, y
  `coherencia.test.js` revisa que ciclos + general = costos y gastos, de siempre y mes por mes, con cada tipo de hecho. Una línea nueva de
  Resultados cae sola en lo general; si es de campo, va también a `registrosDe` y a `LINEAS_DE_LOS_CICLOS`.
- **`src/ciclosDelRancho.js`: TODO SEPARADO POR CICLO (Luis, 18 dic: «pon los ciclos… que salga segregado todo»; en
  Resultados, cada parcela, Reportes y cierre de mes, y ventas).** Un ciclo = cultivo + temporada. Cada costo e ingreso cae
  en UNO o en «sin cultivo» (a la vista); `cuadra` = la suma es exacta. Cultivo del renglón: el escrito (raya, bodega,
  venta) → el ciclo de la parcela ese día (dos a la vez: cosecha/postcosecha al que ya estaba, preparación al que empieza,
  lo demás se reparte como siempre) → **preparación de tierras**: sin ciclo ese día, al que la parcela empezó después
  (`PREPARACION_DIAS` 150); cosecha tardía al que acabó (`COLA_DE_COSECHA_DIAS` 90). Temporada: ajo por `cicloDelAjo` con
  su momento (Luis 18 dic: «desde que se trabajó ahí», no desde el 1 de agosto por parcela); los demás por temporada
  (Luis 18 dic: «una sola temporada al año… distinguir cosecha de presiembra, siembra y mantenimiento en todos los
  cultivos»): UNA temporada por año que empieza con su primera siembra o plantación (`ES_SIEMBRA`); cosecha, postcosecha
  y ventas → la que ya había empezado (lo de enero es del año pasado); preparación → la que viene; mantenimiento → la
  en curso, salvo que su cosecha ya acabó (entonces es de la que viene). Sin ninguna siembra registrada, por fechas
  (`SEPARACION_DIAS` 60). Una venta de ajo va al ciclo cosechado. La cosecha del ajo empieza en MARZO
  (`COSECHA_DESDE_MES`, los precoces). `momentoDe(a, cultivo)`: acarrear/descargar/arpillar = postcosecha; arreglar
  cintilla = mantenimiento, sacarla = cosecha, tirarla = preparación; el hule en el ajo = postcosecha (tapar lo cosechado),
  en otros cultivos = acolchado (preparación). **No escribe
  nada ni cambia importes**: agrupa lo directo (actividades, gastos y compras con parcela, ingresos). Una sola tarjeta,
  `<CiclosDelRancho>` (`piezas.jsx`): Finanzas → Resultados (reemplaza «Resultado por cultivo» y «El ajo por ciclo»),
  Reportes → «Por ciclo», el cierre de mes («Este mes por ciclo», `mes`), la página de la parcela («Por ciclo»,
  `parcelaId`), y cada ingreso dice «Ciclo: …» (`cicloDeIngreso`). Lo obvio de `MOMENTO_DE` (18 dic): barbecho,
  rastreo, subsoleo y preparación de suelo = preparación; riego, deshierbe, fertilizar, plagas, siembra = campo.
  Recorrido: `ciclo_ajo` (12).
- **`src/reportesPdf.js` + `<HojaPdf>`/`<BotonPdf>` (piezas.jsx): LOS REPORTES EN PDF CON EL FORMATO DE AGROSELECTOS (Luis,
  18 dic).** El builder puro arma la hoja (`hojaDeCiclos`, `hojaDelCierre`: título, periodo, secciones con tablas; sólo
  acomoda las cifras de su pantalla, los subtotales son de la misma tabla; hay prueba de que suman igual). `<HojaPdf>`
  la pinta a toda la pantalla con logo, verde de la marca (#1f3a1e, el de la remisión), quién la sacó y cuándo, y la
  leyenda de control interno; «Guardar PDF o imprimir» abre la ventana de imprimir del aparato (ahí se escoge «Guardar
  como PDF»). Al imprimir sólo sale la hoja (`body.con-hoja`), tamaño carta, encabezados de tabla repetidos. Ojo: la regla
  vieja `@media print { body * {visibility:hidden} }` la dejaba en blanco; la hoja se vuelve visible a propósito. Está
  en «Por cultivo y ciclo» (Reportes y Finanzas → Resultados) y en el cierre de mes. **Reportes → «Por cultivo» ya es
  «Por cultivo y ciclo»** (la forma vieja juntaba todo el ajo en «Ajo 2026» por el año en que se registró la siembra);
  «Comparar» sigue con las siembras. Un reporte nuevo en PDF: su builder en `reportesPdf.js` y un `<BotonPdf>`.
- **Un abono a un crédito no se borra**: `cancelar("creditos", id, etiqueta, { abonoId })` lo cancela con motivo y
  bitácora (y la venta del abono en especie). `saldoCredito` y el flujo no cuentan lo cancelado; un abono sin `tipo`
  es de dinero. **Dos versiones de un crédito se UNEN** (`unirCredito`: abonos de los dos lados; cancelado gana), al
  subir (`guardarRegistro` lee la nube antes) y al bajar (`mezclarConNube` → `porSubir`). No vuelvas a escoger una.
  Lo mismo los cobros de un embarque (`unirEmbarque`): toda colección cuyo registro lleva una lista que crece desde
  varios teléfonos se da de alta en `UNIONES_DE_REGISTROS` (`calculos.js`).
- **`src/disenador.js`: EL DISEÑADOR DE REPORTES (Luis, 18 dic)** — Reportes → «Diseñar un reporte». Lee los MISMOS
  renglones que los ciclos (`renglonesConCiclo` en `ciclosDelRancho.js`, `useRenglonesConCiclo`): no hay otra cuenta.
  Periodo (`periodoDe`: semana, mes, año, año agrícola agosto–julio, otras fechas), filtros (cultivo, ciclo, parcela,
  actividad, momento), hasta cuatro niveles de agrupación, tres de detalle y qué cuenta (costos, ingresos, columnas por
  concepto). `armarReporte` dice si los grupos suman exacto el total (`cuadra`). Los diseños se guardan en el aparato
  (`LLAVES.reportesGuardados`) y salen en PDF con `hojaDelDiseno` + `HojaPdf`. «Sin cultivo» va siempre al final.
  **La clave de un grupo junta EXACTAMENTE lo que dice su nombre (24 dic):** por parcela, toda la bodega iba con una sola clave y el
  nombre del primer renglón, y el «Reporte completo por parcela» decía «Bodega · Frijol» con lo del ajo y el chile.
  Si el nombre trae el cultivo, la clave también; `disenador.test.js` lo revisa en cada forma de agrupar, renglón por renglón.
  **Por persona se dice el nombre de su ficha** (`quienLoHizo` y `nombreEnLaRaya` en `porPersona.js`: los reportes, Movimientos, el dinero que se movió y el asistente):
  el que en la raya va con su apellido y en la app con su apodo es uno solo, si alguien ya dijo quién es. Un nombre de la raya igual al de una ficha y sin decir quién es sale
  aparte, «(raya, falta decir quién es)»: no se juntan solos.
  Recorrido: `pruebas/ciclo_ajo_navegador.py` (24).
- **`src/analisis.js` + Reportes → «Para decidir» (`pantallas/ParaDecidir.jsx`; Luis, 19 dic: costo real por hectárea,
  rentabilidad por parcela, comparar ciclos, parcelas caras, actividades que disparan el costo y presupuesto).** Lee los
  MISMOS renglones con ciclo de los reportes (no hay otra cuenta) y la báscula (`salidasDe`, cada salida cae en su ciclo
  con `renglonDeSalida`). Hectáreas de una parcela en un ciclo: la superficie de SU siembra en el Calendario
  (`hectareasEnCiclo`), si no las de la parcela; **sin hectáreas no hay costo por hectárea** (ni del ciclo: se dice cuáles
  faltan, nunca se divide entre las que sí). Lo que vale la cosecha = salidas por báscula; sin ellas «no se sabe».
  `compararCiclos` sólo del mismo cultivo, por hectárea si los dos la tienen (si no, en total y se dice) y con el tramo de
  fechas con registros de cada uno. `parcelasCaras` = 15 % o más arriba del promedio por hectárea de SU ciclo.
  `presupuestoDe` = costo por hectárea por actividad del último ciclo con hectáreas (o el promedio de los que se escojan)
  × hectáreas; es una ESTIMACIÓN y lo dice. No escribe nada. **Cada ciclo dice qué tan capturado está (Luis, 19 dic)**
  (`completitudDe`): completo · en proceso (capturado desde su inicio) · incompleto, con su porqué (sin preparación,
  campo que ya iba en el primer mes de registros, o más de `HUECO_DIAS` = 35, PROVISIONAL, sin nada desde que empezó el
  campo; la preparación de tierras a ratos no es hueco). De entrada Para decidir sólo enseña, compara y presupuesta con
  los no incompletos (el presupuesto, sólo con completos); «Ver también los incompletos» los trae. **Lo omitido se
  ESTIMA aparte** (`estimacionDeLoFaltante`): por momento, costo por hectárea del ciclo más reciente del mismo cultivo
  que tiene ESE momento cerrado × hectáreas del incompleto, menos lo registrado; nunca se suma a lo registrado. Con los datos de producción del 19 dic ninguna parcela
  tiene hectáreas ni hay báscula: sale todo «falta». PDF con `hojaParaDecidir`. Recorrido: `ciclo_ajo` (32).
  **UN TRABAJO SUELTO NO TRAE SUS HECTÁREAS (23 dic).** Una parcela donde se fue un día (la raya la escribió de otro cultivo, o
  ahí se empezó una labor) metía sus hectáreas enteras a la división: con los datos reales un ciclo salía a la tercera parte de
  lo que cuesta, y el presupuesto del año que entra se hacía con eso. Regla (`PARTE_SUELTA` = 1/10, PROVISIONAL): en un
  ciclo, la parcela con menos de la décima parte del costo por hectárea de la que más lleva, sin cosecha ni ventas y sin siembra
  en el Calendario, es `suelta`: **su costo cuenta y sus hectáreas no**, y se dice cuáles son (pantalla, mapa y PDF). En cuanto
  se le ponga siembra en el Calendario deja de serlo. El promedio con que se compara cada parcela es el de las que sí cuentan.
  **Las hectáreas que faltan se ponen ahí mismo** (`PonerHectareas`, con `contestar` de `preguntas.js`; administración y agrónomo):
  una parcela que ya no se trabaja no se abre en Parcelas ni la pregunta el inicio, y sus ciclos de antes las necesitan.
  **El aviso «Costo directo/ha elevado» se quitó**: comparaba con $6,000 fijos para cualquier cultivo y cualquier mes, y le
  salía a todas. Lo caro se dice contra las demás parcelas del mismo ciclo (`parcelasCaras`).
- **Una venta cobrada en especie o «contra deuda» no es dinero que entra** (`COBROS_SIN_DINERO`): cuenta en el
  resultado y no en el flujo (`ventasSinDinero`).
- Recorridos de auditoría: `auditoria_pagos` (40), `auditoria_almacen` (45), `auditoria_semana` (26),
  `auditoria_agronomo` (23), `auditoria_identidad` (27), `auditoria_entregas` (13). Todos con cuentas, nube de imitación, recarga y segundo aparato.
- **INTEGRIDAD HISTÓRICA DE LOS COSTOS (Luis, 22 nov).** Lo que ya pasó se queda con su costo: consumo, merma y
  faltante guardan `costoUnit` AL CAPTURARSE; la aplicación y la actividad guardan su importe. Ni una compra posterior,
  ni una que llega tarde, ni valuar después los cambian (la diferencia va aparte, en `ajustesDeValuacion`). Prueba:
  `ninguna_compra_posterior_ni_tardia_ni_valuacion_cambia_el_costo_de_lo_que_ya_paso`. **Nunca valúes algo pasado con
  el `costo_unit` de hoy.**
- **Cada cobro de un embarque es un hecho propio**: identificador, importe, fecha, `registradoPor`, `capturado`,
  `ingresoId` (y `abonoId`); la venta lleva `liquidacionId`. Recorrido: `auditoria_cobros` (15).

## Varios RFC, una sola empresa — el eje

Fiscalmente son personas distintas. Económicamente es **un solo negocio**. Hasta
que existió `src/socios.js`, la utilidad que enseñaba la app era la de un negocio
imaginario donde todo el dinero es del mismo dueño.

- **Titular** = una persona o un RFC. **Bolsa** = una cuenta, una tarjeta o un
  efectivo, y cada bolsa tiene **un** dueño.
- Migue paga al proveedor con su tarjeta → gasto del rancho, y **el rancho le
  queda debiendo a Migue**. Un cliente deposita con Rodolfo → ingreso del rancho,
  y **Rodolfo tiene dinero del rancho en su bolsa**. Eso es `cuentaCorriente`, y
  **es la función que evita pleitos entre hermanos**.
- **La app NO decide qué es del rancho y qué es personal.** `proponerDestino`
  propone a partir de cómo se marcó antes y **dice en qué se basa** ("así se
  marcó 340 veces"); si al mismo proveedor se le ha marcado de las dos formas,
  **no propone**: depende del caso, y ahí es donde se equivocaría.
  Quien ya dijo de qué cultivo, parcela, siembra o máquina fue un gasto ya dijo que es del rancho (`destinoDe`): no se vuelve a
  preguntar (24 dic: los costales del chile contaban en el chile y aquí seguían «por marcar»). Lo marcado como personal manda.
  «Por marcar» junta lo que falta decir (`queFaltaDecir`): si es del rancho o personal y, habiendo bolsas dadas de alta, de cuál
  salió. Antes la bolsa sólo se podía decir antes de marcar: la cuenta entre socios decía «hay $1,000 sin bolsa» y no había dónde.
  También pregunta a cuál entró lo que alguien dio en dinero y de cuál salió cada abono de una deuda (`deudasSinBolsa`).
- **Lo personal no se borra: se marca y se excluye**, para que el estado de
  cuenta siga cuadrando contra el banco.
- **Un traspaso entre bolsas propias no es ingreso ni gasto** — contarlo así
  infla el año por los dos lados.
- **El dinero sin bolsa NO se reparte entre los socios**: se dice cuánto es y que
  esos saldos están incompletos. Repartir lo que no se sabe es exactamente cómo
  se ensucia la cuenta entre hermanos.
- La utilidad **nunca se enseña sola**: lleva pegado cuánto quedó fuera por
  personal y cuántos movimientos nadie ha marcado todavía.
- Se deja dicho **a nombre de qué RFC** quedó cada comprobante. **No se calculan
  impuestos**: esto es control interno.

## El estado de cuenta del banco se valida solo

Se sube el Excel o CSV que el banco da y la app lo **comprueba antes de creerle
nada**:

    saldo inicial + Σ abonos − Σ cargos = saldo final
    saldo anterior + abono − cargo      = saldo del renglón

La segunda es la valiosa: la primera dice que *algo* está mal, la segunda dice
**cuál renglón**. Si no cuadra al centavo, el archivo entra marcado **NO
CONFIABLE** y no alimenta ningún reporte. Es preferible pedir otro archivo que
conciliar contra cifras inventadas.

**Dos trampas reales que ya mordieron y tienen prueba:**

- **La librería de Excel lee las fechas a la americana.** `"12/08/2026"` lo
  convierte en **8 de diciembre**, no en 12 de agosto, y sin avisar — un estado
  de agosto acabaría fechado en diciembre. Por eso un **CSV se lee como texto**
  (`leerCsvCrudo`), nunca por XLSX. En un `.xlsx` no hay riesgo: ahí la fecha es
  un número serial sin ambigüedad, y `aFecha` lo convierte.
- **Un renglón que no se lee se cae en silencio.** Y si el saldo inicial se toma
  del primer renglón que sobrevivió, lo que queda **encadena perfecto** y el
  archivo parece bueno. Por eso `leerMovimientos` devuelve `{movimientos,
  descartadas}` y **cualquier descarte vuelve el archivo no confiable**.

**Conciliar** es la última pieza: cada movimiento del banco contra lo que ya está
capturado. Y ahí se cierra la pregunta que de verdad importa — no "¿cuáles tienen
factura?", que es la pregunta chica, sino que **ninguno se quede sin nombre**. Un
movimiento queda *explicado*, *explicado sin comprobante*, o **SIN EXPLICACIÓN**;
y "sin explicación" quiere decir que falta información, **no que falte dinero**.
Un gasto sin factura no es un problema a esconder: es un gasto no deducible que
hay que registrar como tal, porque lo grave no es que exista, es que nadie sepa
que existe.

Otras reglas: de la cuenta se guardan **sólo los últimos cuatro dígitos**; el
mismo estado (banco+cuenta+periodo) no se carga dos veces; **no se piden claves
del banco** ni se guarda ninguna; los movimientos del banco **no se editan ni se
borran** — el banco es la verdad; y la conciliación **propone con el criterio en
palabras** ("importe exacto + el nombre en el concepto + 3 días") y espera un sí,
porque dos pagos del mismo importe también cuadran perfecto.

## El horómetro y el diésel ya se capturaban

Los dos datos llevaban años guardándose y nadie los cruzaba: el horómetro se
tecleaba y ahí moría. `src/maquinaria.js` los junta, y `<AvisoHorometro>` lo enseña
debajo del campo, en la misma pantalla del tractorista.

Reglas que no se rompen ahí:
- **La última lectura de una máquina es una** (`ultimaLecturaDe`, 25 dic): la que tecleó quien la maneja o la de la foto del tablero (Papeles). Cada puerta
  comparaba sólo contra las suyas. Se ve en su ficha de Maquinaria, con la nota si quedó por revisar.
- **No acusa.** Dice "el tractor 3 en barbecho viene en 14.2 L/h; su promedio de
  las últimas 9 labores de barbecho es 10.8" y se calla. Nunca la palabra robo.
- **No bloquea.** La labor se guarda aunque el horómetro no cuadre. Si la app
  impide capturar, el gasto no desaparece: desaparece el registro.
- **No corrige la lectura mala.** La marca y la deja visible: el patrón de quién
  captura mal también es información.
- **No estima lo que no sabe.** Con menos de 3 labores no da promedio; con una
  lectura de hace más de 30 días dice "de esta máquina no sé sus horas".
- **No reparte un faltante de tanque entre las máquinas.** Cuadrar repartiendo es
  exactamente la forma en que se esconde un faltante.

**REVISIÓN A FONDO (22 dic).** La mercancía de una compra es costo AL USARSE, también si la compra dice parcela: en el cierre,
en el reporte de la parcela y en los ciclos sólo cuenta `estadoDeCompra(...).gasto` (antes se contaba al comprar y otra vez al
usar). Los gastos personales de un vehículo no son costo del rancho. Un renglón repartido entre dos cultivos suma exacto por
concepto y en total. En la conciliación, las vacaciones tomadas bajan lo que se debe desde el mes en que se tomaron, no antes.
En «Para decidir», una parcela con salidas por báscula y sin costos capturados también es del ciclo. Las vacaciones de quien no
tiene cuenta de prestaciones (falta su ingreso) sí son costo ese día. Las que dice la RAYA siguen la misma regla (23 dic,
`costoRaya.vacaciones`): de quien tiene cuenta no son costo otra vez y quedan como tomadas; de quien no, sí.

**Diseñador de reportes (22 dic).** Al agrupar por concepto, las jornadas van sólo con la mano de obra y lo aplicado sólo con los
insumos: antes salían dobles (o triples) si el renglón tenía varios conceptos.

**LA COHERENCIA: CADA HECHO CUENTA EN TODOS LADOS Y UNA SOLA VEZ (Luis, 23 dic: «nada de lo que se ha movido de nóminas aparece en el
flujo de efectivo, ni en los estados financieros… checa ese tipo de errores en toda la aplicación, errores de coherencia o de
relación»).** La causa de casi todos: lo de hoy vive en `eventos` (raya, tabla del día, báscula, bodega) y varias pantallas seguían
sumando por su lado las tablas de antes (`ingresos`, `egresos`, `actividades`, `asistencia`).
- **`src/dineroMovido.js` es la ÚNICA lista de dinero.** Tres partes: `ingresosContables` (lo vendido: capturado + báscula + lo que la
  bodega tomó del rancho + lo que se dijo que fue venta en la caja de la raya), `egresosContables` (lo gastado) y
  `dineroQueSeMovio` (lo que entró y salió, con su clase: `CLASES_DE_DINERO`). `data.ingresos`/`data.egresos` son lo CAPTURADO: sólo
  para enseñarlo, corregirlo o cruzarlo. Las cuentas leen `vendidoDe`, `gastadoDe`, `dineroDe` (`src/cuentas.js`).
  `src/coherencia.test.js` recorre cada hecho (qué vende, cuesta, entra y sale), comprueba que Resultados, el cierre, los ciclos,
  Movimientos y la suma de los meses den lo mismo, y **no deja nacer un tipo de evento ni una tabla sin decir si mueve dinero**.
- **UN GASTO ES DE UNA PARCELA, DE UN CULTIVO, DE UNA MÁQUINA O GENERAL, y todos preguntan igual (24 dic).** `yaEsCosto` (`resultado.js`) dice
  si un gasto capturado ya cuenta (no: lo que entró al almacén, lo que nadie ha dicho qué fue, lo de una máquina) y lo leen Resultados, el
  cierre, los ciclos, la ficha de la parcela y la del mapa. Uno que dice su **cultivo** y no su parcela (los costales del chile) es costo
  de producción y llega a SU CICLO, «sin parcela dicha»: antes contaba en Resultados y no estaba en ningún ciclo. El flete de un envío a
  la bodega (`egresosContables`) tampoco llegaba al ciclo de su parcela. `coherencia.test.js` lo exige de cada hecho: los ciclos traen todo
  el costo directo.
- **Pagar no es costo y deber no es flujo.** La nómina de la raya es costo el día que se trabajó y dinero el día que se pagó; el abono
  que se le quita a alguien de su paga no «entra»: salió menos. Una venta contra lo que el cliente ya había adelantado es ingreso y
  no flujo; lo que adelantó es una deuda (Deudas) y se baja con lo entregado (`entregasPorBajar`, `bajarDeLasDeudas`).
- **LO QUE SE DEBE (`src/deudas.js` + `src/partes/deudas.jsx`; 24 dic).** Una deuda dice DOS cosas distintas que antes eran una:
  **qué dieron** (`recibido`: `dinero` o `cosas`) y **cómo se va a pagar** (`formaPago`: `dinero` o `cosecha`). Proveedores
  guardaba «se paga con dinero» y el flujo lo leía como dinero que ENTRÓ. `recibioDinero(cr)` es la única que contesta (lo de
  antes, sin `recibido`, se lee por la pantalla de donde salió). Si dieron dinero, entra ese día. Si dieron cosas, nace también su
  gasto y NO entra nada. La forma es UNA (`FormaDeDeuda`) para Deudas y Proveedores.
- **FIADO.** Un gasto `metodo: "credito"` con su deuda (`creditoId` ↔ `egresoId`): es costo el día que se compró y dinero que sale
  hasta que se abona. Antes salía dos veces (al comprar y al abonar) porque no había cómo decirlo; ahora se dice en Finanzas,
  Registrar compra, Solicitudes y Maquinaria (`OpcionFiado`). Uno fiado SIN deuda viva se queda en el flujo (si no, desaparecería de
  las dos partes) y Deudas lo enseña para que se diga a quién se le debe (`FiadoSinDeuda`). Cancelar o reactivar el gasto se lleva a
  su deuda, y al revés (`cambiosConEl`: la que nació con ella se cancela con ella; la que existía por su lado NO, se suelta y queda como
  estaba. Con `metodoAntes` o `recibidoAntes` se sabe cuál es). Corregir cuánto fue, o qué día, cambia las dos (`corregirConEl`). Cancelar
  una deuda con abonos avisa cuánto dinero dejaría de contar. Quien no puede dar de alta proveedores (Finanzas, agrónomo) guarda la deuda con el nombre
  escrito, sin ficha (`conFicha`).
- **LA OTRA MITAD PUDO HABERSE CAPTURADO YA (24 dic).** Alguien anota el gasto como pagado y otro captura su deuda, o al revés: costaba o se
  debía dos veces. Antes de guardar se busca (`gastoDeEsaDeuda`, `deudaDeEseGasto`: la misma cantidad, a tres días o menos) y se PREGUNTA si
  es el mismo (`EsElMismo`); si lo es se ligan y no nace otra. Vale en Deudas, la hoja del cliente, Finanzas, Registrar compra, Solicitudes,
  Maquinaria y los paquetes. Lo que salió de la caja chica no es candidato: ese dinero ya salió.
- **UNA COMPRA FIADA ES UNA DEUDA, AUNQUE SEAN VARIOS PRODUCTOS (`compraFiada`, 24 dic).** Un gasto por producto y UNA deuda por el total; al
  corregir un producto la deuda cambia en la diferencia, y cancelar uno le baja lo suyo. Lo mismo con un gasto que salió de la caja chica:
  corregir uno corrige el otro (`corregirConEl`). Una ficha de proveedor con deudas no se borra (`fichasBorradas` dice cuáles quedaron
  sin su ficha), y la cuenta de cada socio dice cuando lo abonado no trae de qué bolsa salió.
- **CANCELAR Y REACTIVAR SE JUNTAN IGUAL DE LOS DOS LADOS.** Reactivar desde el gasto o desde la deuda trae a los dos. Si alguien canceló una
  deuda sin saber que otro acababa de abonarle, vuelve a contar (`unirDeuda`, `porAbono`): ese dinero sí salió.
- **NADA SE GUARDA A MEDIAS.** Registrar compra y Solicitudes arman primero el gasto y su deuda, y hasta que están bien mueven el almacén:
  una compra fiada con el vencimiento mal puesto subía la existencia y no dejaba ni gasto ni deuda.
- **Lo que se debe se suma en UN lugar** (`loQueSeDebe`): lo que se le entregó de más a uno (`deMas`) no le resta a lo que se le debe a otro,
  y lo cancelado no cuenta. Lo que se paga con cosecha no se pide como dinero en ¿Alcanza?, y en las pólizas esa venta va contra lo que se
  debe, no contra el banco.
- **El nombre de antes de una ficha y el de hoy son la misma persona** (`conSuNombre`): le completan el nombre en Proveedores y la báscula, o la
  hoja del cliente, siguen con el de siempre. Los identificadores de la deuda y de la ficha salen del gasto y del nombre: la misma compra
  confirmada en dos teléfonos sin señal deja una.
- **Lo entregado se le baja a TODO lo que se le debe a ese cliente**, de lo más viejo a lo más nuevo (una entrega se puede partir en
  dos); lo de más queda a la vista en la última. Una deuda que se paga con cosecha no tiene fecha de vencimiento que le falte
  (`leFaltaVencimiento`): no se reclama en los avisos, y en la antigüedad de Proveedores va aparte, «Se paga con cosecha» (`cubetaVencimiento`).
- **Corregir una salida por báscula le cambia el identificador** (`corregirEvento`): lo ya cobrado o ya bajado con el de antes sigue
  siendo suyo (`idsDeSalida`). Contaba la venta dos veces, o la ofrecía completa otra vez.
- **La nómina se dice con su nombre** en Resultados (`desgloseDeManoDeObra`): en efectivo, por transferencia, estimada, registrada en
  la app y tecleada; suma exacto su línea.
- **LO QUE FALTA COBRAR, UNA SOLA CUENTA (`loQueFaltaCobrar`, 24 dic).** Lo que salió por báscula con precio y no se ha pagado, lo que se le
  entregó de más a quien había adelantado, y los embarques (en kilos: su precio se pacta después). Lo leen Por cobrar, los avisos,
  Dirección y el asistente, que contestaba «no hay ningún embarque pendiente» con el chile sin pagar.
- **EL PRECIO POR KILO sale sólo de los kilos que traen precio** (`kgConPrecio`, en `ventasPorBascula`); liquidada por un total, de todos.
- **LO QUE SE VENDE DE UNA PARCELA ES DEL CULTIVO QUE TUVO, NUNCA DE «EN DESCANSO» (`cultivoDeLaCosecha`, `ciclos.js`; 24 dic).** El del
  Calendario ese día; si ya terminó, el último de ahí (90 días); si no, el anotado; si no se sabe, vacío y los ciclos lo deducen. Vale
  para la báscula, un ingreso, un pago en especie, la cosecha y un envío. Nada toma ya `parcela.cultivo` al guardar.
- **LAS CIFRAS DEL INICIO SON TODAS DEL MISMO PERIODO (`cifrasDelInicio`, 24 dic).** El costo directo de campo era de toda la vida y con la
  bodega, junto a una utilidad del año.
- **EL MES EN CURSO SE COMPARA CONTRA LOS MISMOS DÍAS (`mismosDias`, `vigilancia.js`; 24 dic).** ¿Alcanza? lo comparaba contra el mes entero del
  año pasado: a principios de mes todo salía «abajo».
- **LAS PÓLIZAS LLEVAN EL MISMO CULTIVO QUE LOS CICLOS** (`nombreDelCultivo`; lo que dice el registro manda sobre la etiqueta de la parcela) y
  **lo que se paga de nómina sin su costo arriba no va contra sueldos por pagar** (24 dic): el aguinaldo, las vacaciones y los finiquitos a
  su cuenta (`cuentaPrestaciones`; vacía, a mano de obra), los bonos y lo de los socios a mano de obra. Falta: las prestaciones que se
  generan no van como provisión.
- **EL TRABAJO GENERAL** va en los gastos generales del cierre y dentro de la nómina en Resultados: el total es el mismo, y el cierre lo dice.
- **LO QUE SE USÓ ANTES DE SABER SU PRECIO LE CUESTA A SU CICLO CUANDO SE SABE (24 dic).** La diferencia (`ajustesDeValuacion`) es costo directo de
  la parcela donde se usó y del día que se usó: Resultados y el cierre la traían, y los ciclos, el reporte de la siembra, la ficha del mapa y el de la
  parcela no, así que lo recibido sin precio les costaba cero para siempre. Entra UNA vez, en `registrosDe` (renglón con `ajuste`) o con
  `ajustesDeParcela`; al enseñar el costo completo se separa (`directoYAjustes`) para decir qué parte se supo después. No cuenta como otro trabajo.
- **LA SEMILLA QUE SE APARTA DE LA COSECHA ES UN SOLO HECHO (`src/semillaPropia.js`, 24 dic).** Sale de lo disponible y entra al almacén a lo que costó
  producirla; el apartado dice cuál es su movimiento. Quitarlo lo saca de los dos lados (antes los kilos quedaban en los dos), no lo borra, y si ya se
  usó no deja. **Y CUESTA UNA SOLA VEZ**: su valor sale del ciclo que la dio el día que se aparta (`semillaApartada`: un renglón en negativo dentro de
  `egresosContables`, `_de: "semilla"`, que no es dinero) y lo carga la siembra donde se usa. En Resultados va con su nombre; en las pólizas pasa del
  costo al almacén, si el almacén tiene su cuenta. El costo por kilo se saca de lo que queda (`cuantaSemilla`): sale igual antes y después de apartar;
  el rendimiento sigue siendo de todo lo cosechado. Un apartado que no dice a cuánto se valuó (de antes) no pasa nada: no se inventa.
- **EL IVA DE LAS FACTURAS LO DECIDE EL RANCHO, UNA VEZ (`src/ivaDeFacturas.js`, regla `iva_facturas`; 24 dic).** De fábrica es costo: cuenta el total
  de la factura. Si el rancho dice que lo recupera (Importar documentos → Facturas, abajo; o un paquete con `regla`), el costo va sin IVA **en todas las
  cuentas**, porque se quita en una sola lista (`gastosAlCosto`, dentro de `egresosContables`, y `gastosDeMaquinas` para las máquinas). Qué no se rompe:
  - **Lo capturado no se toca y el dinero no cambia**: flujo, deudas, banco, Movimientos y «Hoy en el rancho» dicen lo que se pagó
    (`gastosComoSePagaron`). Resultados dice cuánto va aparte; con la regla de fábrica, cuánto IVA traen las facturas.
  - Sólo el de una factura con folio fiscal y a nombre de un titular del rancho: de lo demás no hay qué pedir. Lo retenido no entra aquí. Si a un
    gasto le corrigieron el importe a mano y su IVA ya no le queda (más del 16% de lo demás), no se resta: no se adivina otro.
  - Cuando el SAT lo regresa se captura como ingreso «Devolución de IVA»: entra al flujo, no es ingreso en Resultados y baja lo que falta por
    recuperar (`ingresosAlResultado`, `data.ivaRegresado`). Con la regla de fábrica sí es ingreso: ese IVA ya había sido costo.
  - En las pólizas va a su cuenta (`cuentaIva`); vacía, se queda con su gasto y la devolución se dice en «lo que no va». Del banco sale siempre el total.
- **CANCELAR UNA SALIDA POR BÁSCULA REGRESA LO QUE BAJÓ DE LA DEUDA (`cancelarSalida`, `suOtraMitad.js`; 24 dic).** Es la misma entrega. Lo ya cobrado
  es otro hecho (el dinero sí llegó): se dice antes de cancelar y no se toca. Quien no ve las deudas cancela sólo la salida, y Deudas dice «de más».
- **LO QUE ES EL MISMO HECHO SE CORRIGE Y SE CANCELA EN TODAS SUS PANTALLAS (`src/suOtraMitad.js`; 24 dic).** App.jsx sólo pregunta el motivo: lo
  que se guarda, se anota en la bitácora y se avisa lo dicen `cancelarConLoSuyo` y `reactivarConLoSuyo` (sin pantalla, con sus pruebas).
  - Van juntos, desde cualquiera de los dos: lo fiado y su deuda; la venta de un pago con cosecha y su abono; el cobro de un embarque, su
    venta y su abono (cancelar la venta dejaba la deuda bajada y el embarque «cobrado»); la caja chica y el gasto que dejó.
  - Se cancelan EN SU PANTALLA (`dondeSeCancela`): el costo de una aplicación, en Aplicaciones, que además regresa el producto; un gasto de
    caja chica, en Caja chica.
  - Lo que no se puede saber se AVISA (`loQueSeQuedaEnElAlmacen`): cancelar el gasto de una compra no dice si la mercancía llegó.
  - Corregir una entrada en Movimientos corrige la existencia y el promedio (`corregirEntrada`), y quitarla la baja (`quitarEntrada`): sólo
    cambiaba el dinero. Quien guarda una entrada le pone su movimiento (`_evento`, lo devuelve `setInv`) y su gasto (`egresoId`).
  - Corregir un trabajo NO le vuelve a poner precio (`actividadCorregida`): cambiarle la nota lo recosteaba con la cuota de hoy.
- **LO QUE REGRESA AL ALMACÉN NO SE COMPRÓ OTRA VEZ** (`esRegreso`, `almacen.js`): cancelar una aplicación sacaba del flujo lo que valía su
  producto. Y lo aplicado con producto del almacén no lo pone un socio de su bolsa (Socios y bolsas).
- **UN ABONO DICE CON QUÉ SE PAGÓ (`opsDeAbono`, `<FormaDeAbono>`: la misma en Deudas y en Proveedores).** Con cosecha no sale dinero y deja su
  venta. En Deudas no se preguntaba y a lo que se paga con cosecha le salía dinero que nadie pagó. Lo que salió por báscula no va ahí: se
  baja con «Bajárselo a su deuda».
- **LO DEL MES EN CURSO CUENTA A HOY (`capDeHoy`, `indirectos.js`).** La diferencia de una máquina y el bono del mes se apuntan al último día: si
  todavía no llega, «este año» no los traía y «todo» sí. Y una compra del personal que dice su parcela es costo de esa parcela en
  Resultados, igual que en el cierre (`gastoDeParcelas`).
- **LO QUE SE GENERA CADA DÍA VA EN SU SEMANA (24 dic; `enSusSemanas`, `enteros`, en `indirectos.js`).** El aguinaldo, las vacaciones y la prima se calculan
  por mes y se apuntaban enteros a su último día: «esta semana» traía lo de los 24 días de diciembre ($26,875 de $38,658) y la semana pasada, nada. El
  renglón que dice de cuántos días es (`dias`) se parte de lunes a domingo, sin salir del mes, cada parte en su primer día: el mes, el año y cada parcela
  suman lo mismo al centavo. Para ENSEÑARLOS se vuelven a juntar (`enteros`): un renglón por lo que se calculó, no uno por semana.
- **POR HECTÁREA ES POR LO QUE SE SEMBRÓ (24 dic; `hectareasDe`, `ciclos.js`).** La superficie que dice el Calendario; dos variedades se suman, sin pasar de
  la parcela; si a una no se le dijo, las de la parcela. La usan Para decidir, los ciclos y el rendimiento (`rendimiento.js`): una dividía entre lo
  sembrado y otra entre toda la parcela. Y qué tiene una parcela se dice con `cultivoDeParcela` (el Calendario; si no, lo anotado), no con `p.cultivo`.
  Qué tuvo en un MES son todas las siembras que la ocuparon algún día de ese mes (`siembrasDelMes`, 25 dic): el mes en que se levanta el ajo
  y se siembra el maíz tiene las dos. Cuánto lleva una siembra se dice con `cuantoLleva` (`siembras.js`); un avance, sólo si el cultivo tiene fases.
- **CUÁNDO SE SEMBRÓ NO ES CUÁNDO SE EMPEZÓ A TRABAJAR LA TIERRA (25 dic; `sembradoEl`, `conSuSiembra`, `enLaTierra` en `siembras.js`).** Una siembra que salió de
  la raya tiene por fecha su primer trabajo (el rastreo, el subsoleo): esa fecha sirve para cargarle costos, nunca para decir «sembrado el» ni para contar sus
  días. La siembra son los días que se registró sembrar o plantar en esa parcela y ese cultivo, en la raya o en la app; si nadie lo registró, «sin siembra
  registrada», y no se cuenta como sembrada. Lo que corrigió una persona manda. `fechaSiembra` directo sólo para rangos de costo.
- **EL 1 DE ENERO (24 dic).** «Resultado del año» empieza de cero y el que acaba de cerrar se ve de un toque. Una fecha nunca se vuelve a armar con el año
  de hoy (la utilidad por día de la bodega ponía el 30 de diciembre en el año que entra): viaja completa.
- **LA COSECHA VALE LO QUE EL CLIENTE PAGÓ:** si liquidó una salida por otro total, ése (`analisisDe`), en Finanzas, en Para decidir y en el mapa.
- **LO QUE SALIÓ POR BÁSCULA YA NO ESTÁ DISPONIBLE (`inventarioDeCosecha`, `ciclos.js`).** Cosechas decía «vendido 0». En cajas no se resta: se dice
  cuántos kilos salieron. Si salió más de lo anotado, falta anotar cosecha (`porAnotar`); nunca un disponible negativo. El rendimiento y el
  costo por kilo son de la última temporada, y el costo es el del reporte de esa siembra. **Lo cosechado de una siembra es UNA cuenta (`cosechadoDe`, 25 dic):** Cosechas, Comparar variedades y el reporte de la
  siembra. Lo que dice de cuál es, completo; lo que no lo dice, los ajustes y la semilla apartada, por su fecha, y si había dos siembras ese día, a cada una su parte. Al anotar no se escoge una por la persona.
  Antes, en cuanto un corte decía su siembra, Variedades dejaba fuera los demás y los ajustes. Lo anotado en otra unidad va aparte.
- **«ELIMINAR MOVIMIENTO»** quita el registro que enseña (`quitarMovimiento`: por `mov.reg`, que es lo que trae la lista) y cancela SÓLO la cosecha
  que nació de ese trabajo. Buscaba por un identificador que no existía: no borraba nada y cancelaba las cosechas anotadas a mano.
- **Lo que puede ser el mismo dinero dos veces se DICE** (`ingresosQuizaDobles`, `gastosDeOtrasPantallas`): no se quita solo. La
  excepción es un préstamo o abono de la caja de la raya que también está en Préstamos (mismo importe, siete días): cuenta una vez y
  queda en `noContado` con su porqué. Lo chico de la caja de la raya (o el flete de un envío) y un gasto del mismo importe a tres días o
  menos se dan por el mismo y cuentan una vez, **salvo que alguien haya dicho que son dos** (`distintoDe` del gasto: lo contesta en «Facturas»).
- **`src/bodegaYRancho.js`**: lo que la bodega le tomó, le entregó y le debe al rancho. Cuenta DESDE que la app tiene la nómina del
  rancho (`inicioDeCostos`); lo de antes se dice y no infla la utilidad. A quien la base no le manda lo de la bodega (finanzas,
  agrónomo, encargado: hoja 65) se le dice que su resultado va sin eso (`faltaLaBodega`), también en ¿Cómo vamos?.
  Lo que se vende en el punto de venta de la app llega **con su cultivo** (24 dic: el producto lo dice, «AJO #10», «CHILE GUAJILLO»), y así cuenta en su ciclo;
  el libro de Excel no dice qué producto fue y se queda sin cultivo, dicho aparte.

**UN SOLO MOTOR POR CICLO: `src/porCiclo.js` (23 dic).** Finanzas, Reportes, ¿Cómo vamos?, el mapa, Variedades y cada siembra leen de
ahí (`ciclosDe`, `analisisDe`, `reporteSiembra`, `reportesPorVariedad`, `cosechadoEntre`, `ultimoCicloPorParcela`): el reporte de una
siembra trae exactamente lo que su ciclo dice en Finanzas. Reglas: el ajo se nombra por los años que abarca (Ajo 2026-2027) y lo
demás por el año en que se siembra; la siembra que alguien DIJO en el Calendario abre la temporada de ese cultivo en esa parcela, la
que nació de la raya no (`naceDeLaRaya`: su fecha es el primer día que se trabajó, no el de siembra; por eso tampoco se dice «día 133»
de ella); una venta de ajo de agosto a abril es del que ya se cosechó. Lo que pesó la báscula y lo anotado en Cosechas son dos
medidas de lo mismo: nunca se suman. Los insumos comprados para producción que no dicen parcela ni cultivo van en su apartado de «lo que no es
de ningún ciclo» (24 dic: los ciclos no sumaban el costo directo de Resultados y no lo decían). Lo que toca a dos cultivos en la misma parcela se
reparte por su superficie, igual que al capturarlo y en las pólizas. La ficha del mapa suma lo del ciclo
(`porSiembra`), no lo que cayó en sus fechas. El costo completo trae lo indirecto de los días en que se preparó o se levantó; si ese día se
trabajaba para dos, a medias.

**UN CICLO SIN VENTAS DICHAS NO PERDIÓ LO QUE COSTÓ: NO SE SABE (25 dic).** El detalle de un ciclo en Reportes decía «utilidad −$» por todo su
costo, mientras el mapa y «Para decidir» contestaban «no se sabe». Sin un ingreso con su cultivo, la utilidad es «todavía no se sabe», y si la
bodega le ha tomado producto al rancho se dice cuánto y que su libro no dice de qué cultivo fue (`vendidoSinCultivo`, `src/porCiclo.js`, la misma
cuenta del asistente). «Comparar» también lo dice arriba.

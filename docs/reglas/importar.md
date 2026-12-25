# Reglas: Importar documentos, rayas, listas de nómina, SAT y leer papeles

Parte de `CLAUDE.md`. Léela completa antes de tocar algo de esta área; una regla nueva del área se escribe aquí.

- **`src/lectura.js`** + **`src/maquinaria.js`** + **`src/banco.js`**: leer papeles,
  cruzar horómetro con diésel, y validar estados de cuenta. Puros y probados,
  como `calculos.js`.
- **`src/importacion.js` + `src/importador.js`** (en pantalla: «Importar
  documentos», página `importar`): muchos papeles de un jalón. `importador`
  abre el archivo EN EL APARATO (XML de CFDI, Excel, CSV, PDF con texto, Word
  .docx; gratis, sin IA); `importacion` decide qué es y PROPONE (`proponer`),
  nunca registra solo. Reglas: no inventa (renglón ilegible → `descartadas`);
  no duplica (huella del archivo, folio fiscal, y renglón por fecha+importe+
  contraparte); **lo anterior al inicio de operaciones va al HISTÓRICO**
  (`historico_lote`) y no crea gastos, pagos, deudas ni existencias — y sin
  fecha de inicio declarada, TODO es histórico (las FACTURAS se meten aparte, en
  su fecha: ver «Las facturas de un jalón»); **nunca crea pagos al personal
  ni actividades**; de lo posterior sólo propone gastos y altas de catálogo.
  La bandeja son eventos (`doc_recibido`, `doc_leido`, `doc_incorporado`,
  `doc_descartado`, `hoja_aprendida`); las propuestas sin confirmar viven sólo
  en el aparato (`LLAVES.importacion`). Imágenes y escaneos: `necesita_lectura`
  (falta la llave de IA). Una hoja que no se reconoce se le ENSEÑA
  (`eventoDeAprendizaje`) y queda aprendida por la firma de sus encabezados.
- **La IA en la importación** (`src/interpretacion.js`, función del servidor
  `supabase/functions/interpretar-documento`, hoja 44; pestaña «Lectura con
  IA»): SÓLO para lo que los lectores gratuitos no pudieron (`necesitaIA`:
  fotos, escaneos, hojas sin reconocer, texto sin entender) y SÓLO cuando una
  persona lo pide, viendo antes el costo máximo. Dos niveles: `economico`
  (Haiku) y `superior` (Sonnet, a petición). **El tope es TOTAL, no mensual**
  (`limites.ia_importacion_tope_microusd`, 4 USD): el servidor APARTA lo
  máximo antes de llamar (`reservar_ia`, atómico) y anota lo real después
  (`cerrar_ia`), en millonésimas de dólar; sólo un superadministrador sube el
  tope. De una hoja sólo viajan sus primeros 30 renglones y la IA sólo dice
  qué columna es cada cosa (`pedidoDeHoja` → `aprendidoDeLectura`); la hoja
  completa la lee la app. Lo leído se convierte a hojas (`hojasDeLectura`) y
  entra por `proponer`: mismo camino de duplicados, histórico y confirmación.
  La aritmética la hace la app (`revisarLectura`); lo dudoso llega SIN marcar.
  Las columnas que reconoció la IA se aprenden sólo al confirmar. Medidas:
  `metricasDeIA` (costo por documento; aceptado tal cual / con cambios /
  descartado; sin decididos no hay tasa). No se mandan CURP, NSS ni cuentas
  (`sinDatosSensibles`). `pruebas/funcion_ia.test.mjs` prueba la función con
  base y API de mentira: **ninguna prueba gasta crédito**. La función va en dos
  archivos: `index.ts` (quién llama) y `nucleo.ts` (todo lo que cuesta). Una
  llave que no está ligada a un espacio de trabajo de la Consola necesita
  además el secreto `ANTHROPIC_WORKSPACE_ID` (pasó en la primera llamada real,
  20 nov: la API la rechazó sin cobrar → `falta_espacio_de_trabajo`). Los precios están
  en `MODELOS` (servidor) y `PRECIOS` (app): si cambian, se cambian en los dos.
- **`src/claves.js`: las claves de las rayas** (pestaña «Claves de las rayas» en
  Importar documentos). En las libretas cada renglón trae códigos: `A07`
  (actividad: A + número) y `Bod`, `SF1…SF4` (ubicación). **La app no inventa
  el significado de ninguna**: lo pregunta una vez (`clavesPorPreguntar`) y lo
  guarda como evento `clave_aprendida`; corregir es otro evento y lo anterior
  queda en `anteriores`. Una actividad no se guarda como ubicación ni al revés
  (`formaDe`). De arranque sólo se sabe lo que dijo Luis (`CLAVES_DICHAS`:
  Bodega y San Felipe 1–4). Una raya (clase `raya`: de una hoja con columna de
  claves o de la IA, que copia los códigos TAL CUAL) entra SIEMPRE al
  histórico como quién · día · actividad · ubicación; **nunca crea pagos ni
  actividades**. El histórico guarda el código original (`claves`) y la clave
  normalizada, NO el significado: lo que se aprenda o corrija después vale
  también para lo ya importado. Lo que no se reconoce en un renglón queda como
  duda (`relacionDeRenglon().dudas`), no se le asigna papel por su columna.
  **Cinco cosas independientes por renglón: trabajador · fecha · actividad ·
  ubicación · cultivo.** «Ajo» es un CULTIVO (campo propio: `cultivoEscrito` y
  `cultivo`), nunca la clave A07; a mano se lee «9jo»/«2jo». Una palabra no se
  vuelve clave de actividad (hace falta un dígito de verdad). «Gen» = General:
  trabajo sin rancho específico (clase `general`, NO es un lugar ni, por sí
  solo, un gasto general). `RA50/RA51/RA53` = Ranchos 50, 51 y 53, grupo
  «Ranchos 50s»; SF1–SF4, grupo «San Felipe» (`grupo`: cada ubicación sigue
  siendo independiente). Lo que se ajusta al leer (RASI→RA51, 5f4→SF4) se
  avisa en el renglón. El número al lado del renglón es `importeTentativo`:
  no es `monto`, no suma y no es un pago (falta confirmar qué es). La lectura
  con IA recibe los códigos ya registrados (`pedido.claves`) sólo para decidir
  trazos dudosos.
- **El Excel de 2024 NO es el modelo (Luis, 21 nov).** Es un documento histórico más,
  entre muchos formatos posibles; su análisis está CERRADO. No se copian sus fórmulas,
  catálogos ni estructuras, y no se diseña AgroGestión a partir de él. La importación
  histórica es una capacidad adicional —flexible, sencilla, que aprende de las
  correcciones— y no el centro: lo primero es administrar bien el rancho de hoy. **Un
  documento que Luis comparte no es un proyecto de desarrollo**: entra por el camino
  general de importar; sólo se toca el código si ese camino falla.
- **`src/excelRayas.js` + referencias históricas** (`docs/EXCEL-RAYAS-2024.md`): del
  Excel antiguo de rayas se leen SÓLO sus catálogos de claves y sus hojas
  semanales. Los catálogos entran al histórico como `referencia_clave`: lo que
  una clave significaba EN ESE ARCHIVO, con sus fechas y «vigencia por
  confirmar»; puede haber varias por clave (`referenciasDeClaves`). **Una
  referencia nunca define ni cambia nada**: se sugiere al preguntar la clave
  (`sugerenciasDe`; `parecidasDe` para claves que se escriben casi igual) y una
  persona confirma (`clave_aprendida` con `deReferencia`). Las hojas semanales
  entran como rayas históricas con lo que DECÍA el Excel (`escrito`). **No se
  leen trabajadores, tabulador de sueldos ni importes** (muchos venían en #N/A
  y dejaban de contar el costo sin avisar). Una celda con error llega vacía.
- **Trazabilidad del histórico de rayas (decidido por Luis, 21 nov)** — `claves.js`,
  `importacion.js`, **`src/cotejo.js`**: una clave puede tener **vigencia** (`desde`/`hasta`
  en `clave_aprendida` = «en esas fechas significaba esto»; `entradaEn(entrada, fecha)`;
  fuera del periodo no dice nada) y **otra forma de escribirse** (`mismaQue`: R51 «El 51»
  = RA51; `canonica`). «Bod» `puedeSer` Bodega ajos o Pre ajos: **no se escoge**
  (`compatibles` → `puede_ser`). Cada raya incorporada guarda `leido` (lo que se entendió
  ESE día): **corregir el catálogo nunca reescribe un renglón confirmado**. Un domingo
  se queda domingo (`domingo: true`, con aviso). Un día que ya está por otro documento
  se avisa (`otraFuente`) y **cuenta una sola vez** (`unaFuentePorDia`); `cotejar(a, b)`
  compara dos papeles sin corregir a ninguno ni juntar personas (sólo «posibles»).
  AJO/PAJ = mismo cultivo «clasificado distinto» (`FAMILIA_DE_CULTIVO`). Ubicación →
  parcela es un evento aparte (`clave_parcela`, `ligarParcela`): pendiente hasta que
  alguien lo dice. **Del histórico, sólo lo PAGADO de la raya llega al costo, y sólo por `src/costoRaya.js`** (Luis, 10 dic; ver «De la raya al costo»; hay prueba
  en `cotejo.test.js`). Nómina/efectivo
  como componentes: NO construido, es decisión de Luis (`docs/EXCEL-RAYAS-2024.md` §8).
- **DE LA RAYA AL COSTO (Luis, 10 dic: «los costos son lo que busco meter»; «que se sepa exactamente cuál fue el costo
  histórico, no que se acumule todo a la misma cosecha de diferentes ciclos»).** La raya semanal de 2026 (`excelRayas.js`)
  ya lee, además de los días: lo PAGADO a cada persona (columna «PAGO» → `raya_pago`, con su abono a préstamo y cómo se
  pagó), la caja de abajo (`caja_raya`: entradas y salidas con concepto; las sumas sueltas no; «DE RAYAS» es el total de
  la raya y no se cuenta otra vez), las listas de préstamos y los préstamos dados dentro de la raya (`prestamo_raya`), y
  la suma que escribió la hoja (si no da, se DICE; no se corrige). Una persona sin nombre o sin número con días y pago
  sigue siendo persona; una palabra escrita una sílaba por día es una sola; los lugares escritos con palabra (CARRETERA,
  NARANJO 1, GON, CAN) o con faltas (BO, BOB) se reconocen como lugar, nunca como parcela. Todo entra al histórico; nada
  crea un pago, gasto, deuda o movimiento de caja de hoy. **`src/costoRaya.js`** reparte lo pagado de cada renglón, parejo
  y al centavo, entre sus días: la falta no lleva parte; vacaciones, incapacidad, día festivo y aguinaldo sí, pero a
  ninguna parcela; un renglón que dice «préstamo» NO es costo. Cada día va por su lugar a la parcela que una persona dijo
  (`clave_parcela`), y así al CICLO que esa parcela tenía ese día (`ciclos.js`); BOD a la bodega del cultivo escrito; GEN
  a general; lo que no se puede ubicar queda «sin parcela» con su porqué y se acomoda solo al ligarlo. Son renglones de
  `actividadesContables` con `_deRaya` y **SIN `trabajadorId`** (es costo; Pagos al personal no lo debe volver a pagar).
  Sólo es el efectivo: se dice en cada lugar. Lo que la app ya trae no se cuenta otra vez, **persona por
  persona y día por día** (`manoDeObraDeLaApp`, 22 dic): antes, con UN día de UNA persona, la raya de todos dejaba de contar
  desde esa fecha. A quien no está ligado (`persona_de_raya`) y a una cuadrilla no se les puede buscar: si ese día la app trae
  a alguien ajeno a la raya (o una cuadrilla), esa parte no se cuenta y `noContado` dice por qué. Importar documentos → «De la raya al costo» (`RayaAlCosto.jsx`): qué parcela es cada lugar
  (escribe la clave como ubicación y la liga; propone también lo mal escrito —DEJ3 = DJ3, NA1 = Naranjo 1— y, para un lugar
  sin número —CARRETERA—, «una de varias» (`clave_parcela` tipo `grupo`): cada día va a la que ESE día tenía el cultivo
  escrito (Calendario, o lo que la raya dice con número), y si ninguna, a la primera — Luis, 10 dic; deja dicho por qué
  en `_deRaya.eleccion`; y deja dar de alta ahí la parcela que no está en la app), los ciclos que delata la raya (`ciclosDeLaRaya`, a dar de alta en el
  Calendario) y quién es cada persona (`persona_de_raya`; quien ya no trabaja se da de alta como baja, sin PIN ni sueldo).
  El cierre de mes dice cuánto sale de la raya. Recorrido: `pruebas/raya_costo_navegador.py` (23, datos inventados). El
  archivo real NO va al repositorio (trae nombres y pagos). A cada documento se le puede dejar una NOTA (`doc_nota`, `anotarDocumento`): se enseña
  al revisarlo y, si se lee con IA, viaja como contexto (`pedido.nota`, sin datos sensibles; si cambias `nucleo.ts` se
  vuelve a desplegar `interpretar-documento`). Los colores de la hoja NO se leen (en la raya de 2026 casi todos repiten lo
  escrito).
- **`src/bitacoraNomina.js`: LA «BITÁCORA DE ACTIVIDADES PARA NÓMINA» (Luis, 20 dic: «Migue me mandó esto de la raya»).** El Excel
  que el rancho lleva desde el 16 de noviembre de 2026 (la raya de antes acaba el 14): una hoja por semana («Nomina 19Dic26» =
  el sábado en que se paga), un renglón por persona y TRES CORTES por día (T1, T2, T3) con actividad abreviada y lugar; a la
  derecha sueldo, dispersión, efectivo, «Final» (el efectivo ya sin faltas), abono a préstamo y lo que debe; abajo, las
  cuadrillas (unidades × valor por día, con su supervisor y su flete). `leerBitacoraNomina` devuelve lo mismo que
  `leerRayaSemanal` y entra por el camino de las rayas (histórico → `costoRaya.js`; «Meter todo»). Cortes seguidos iguales
  son un tramo; cada día pesa lo mismo y se reparte entre sus cortes escritos (`peso`, `corte`; el identificador del renglón
  de costo lleva el corte). Costo de la semana = «Final» + lo dispersado, que aquí viene ESCRITO (`raya_pago.dispersion`:
  manda sobre la lista firmada y sobre lo estimado). Las abreviaturas son las que dijo Luis (`ABREVIATURAS`: se vuelven la
  frase que ya lee `textoDeRaya.js`; lo escrito queda en `escrito.comoVenia`); la que no está se queda como venía y se
  avisa. Los lugares se pasan a como los escribe la raya (R4 = RA4, 51 = RA51, NAR1 = NARANJO1, WERO2 = GU2, WERO = GU1,
  C2 = CA2, B1/B2 = BOD, ALL = GEN). Las cuadrillas entran SIN parcela (la hoja no la dice). La semana que todavía no acaba
  no se lee; una que ya pasó y casi no trae días cuenta lo pagado sin día ni parcela, y se dice. **La caja de cada semana y la tabla
  del aguinaldo SÍ se leen (23 dic):** la caja entra como `caja_raya` (`src/cajaRaya.js`: qué fue gasto, abono, préstamo o dinero que
  entró sin decir de qué) y el aguinaldo como `raya_aguinaldo` (lo que se le dio a cada quien, lo que se le descontó de lo que debía y
  a quién le falta); con eso se registra en Pagos al personal «como viene en la hoja» (`src/aguinaldoDeHoja.js`), sin volver a
  calcularlo. No crea pagos ni préstamos por su cuenta. El archivo real no va al repositorio. Pruebas: `bitacoraNomina`, `cajaRaya` y
  `aguinaldoDeHoja` (.test.js).
- **LA MISMA SEMANA EN LOS DOS PAPELES CUENTA UNA VEZ (24 dic).** La raya de cada semana y la bitácora para nómina son dos papeles del mismo
  pago: con los dos metidos, esa semana costaba y se pagaba dos veces. Vale la **bitácora** (trae además lo transferido y los cortes): al
  meterla, de la raya dejan de contar los días y lo pagado (`reemplaza` con `clases`) y sigue contando lo que la bitácora no trae, como
  su caja; y si la bitácora ya estaba, de la raya entra sólo eso. Se dice cuánta gente y cuánto traía cada una: si no son lo mismo, se ve.
  Son la misma semana cuando el día de en medio de una cae dentro de la otra (`mismaSemana`).
- **LOS CORTES DE UN DÍA SON UNA JORNADA (24 dic).** Cada corte de la bitácora es su parte del día (`_deRaya.peso`): quien vino seis días salía con
  diecisiete jornadas. En el diseñador se suman enteras y se redondean al final.
- **UN LUGAR CON NÚMERO SE LEE CON SU NÚMERO (24 dic).** «NARANJO 2», «NARAN 2», «NARANJO2», «CARRETERA 2». Hasta el 24 dic se quitaba el número y
  lo de Naranjo 2 (tomatillo y después frijol) se le cargaba a Naranjo 1. Lo que ya había entrado se vuelve a leer de la celda completa que se
  guardó (`lugarDe`, `costoRaya.js`): no hay que subir nada otra vez. «NARANJO 10X350» no trae número: son diez personas a 350.
- **DOS NOMBRES DEL MISMO CULTIVO (`mismoCultivo`, `src/cultivos.js`; 24 dic).** «Chiles» y «Chile mirasol» son el mismo: uno dice la familia y el
  otro cuál. Comparados letra por letra, lo que una persona decía de una cuadrilla se iba a otro ciclo. «Chile ancho» y «Chile mirasol», no.
- **SUBIR OTRA VEZ LA BITÁCORA NO DUPLICA SEMANAS (23 dic).** El Excel crece cada semana y se vuelve a subir. Una semana igual no se
  propone; una que cambió REEMPLAZA a la de antes (`reemplaza` en `doc_incorporado`: la anterior se guarda y no cuenta); y si el
  archivo se metió con un lector viejo, la app ofrece «Meter lo que falta» (`archivosPorCompletar`, `LECTOR`): entra sólo lo que no
  se sabía leer. Si le enseñas a leer algo más, sube `LECTOR`.
- **QUÉ DEL HISTÓRICO CUENTA: una sola lista (`src/historicoLotes.js`).** `CLASES_DE_COSTO_RAYA` y `CLASES_DE_CAJA_RAYA` son lo que lee la
  cuenta (`normalizar.js`), y `cuentaEnElRancho` lo que dice la pantalla. Importar → Histórico decía de todo que «no está en los costos
  ni en el flujo», también de la raya. Cada clase nueva lleva su nombre en `CLASE_HISTORICA` (hay prueba).
- **¿QUIÉN ES CADA PERSONA DE LA RAYA? (`src/quienEsEnLaRaya.js`, 23 dic).** Un nombre sin decir de quién es no sale en la ficha de nadie.
  Junto a cada uno se dice lo que ayuda: cuánto cobraba por semana y qué trabajadores ganan eso sin que sus semanas se encimen
  (`porLoQueCobra`), y qué nombres ligados a la misma persona salen en la MISMA semana (`nombresEncimados`: no pueden ser el mismo).
  Nunca se liga solo. Lo pagado a uno por su grupo (`esPagoDeGrupo`: `_cuenta`, o más de `TOPE_DE_UN_DIA` en un día) y los renglones
  «Cuadrilla…» no son de una persona.
- **LOS CICLOS DE LA RAYA LLEGAN AL CALENDARIO SIN PARTIRSE NI ESCOGERSE (23 dic).** «Chile» a secas, con dos chiles en el catálogo, es el
  que salió por la báscula de ESA parcela ESE año (`cultivoDelCiclo`); si no salió ninguno, la pantalla pregunta cuál. El mismo
  cultivo en dos tramos (la raya calla en agosto y vuelve en octubre, cuando se corta) es una siembra (`juntarTramos`), y dos días de
  otro cultivo en medio no son otra (`cabeEnOtro`). Lo que falta (`ciclosQueFaltan`) lo mete «Meter todo» y lo ofrece el propio Calendario
  (24 dic: cuatro parcelas de chile estaban en la raya, en la báscula y en Finanzas, y ahí no).
- **LA DISPERSIÓN QUE NO VIENE EN LA RAYA (Luis, 12 dic: «sí, mételas»).** La raya trae sólo el efectivo. En «De la raya al
  costo» se dice (pegando una lista: nombre como en la raya, importe por semana, desde) a quién se le dispersa además por
  transferencia: evento `dispersion_de_raya` (`decirDispersionDeRaya`, `dispersionesDeRaya`; vale lo último por persona y
  «desde»; con cero se quita). `costoDeLaRaya({ dispersiones })` la suma a lo pagado de cada semana desde esa fecha y la
  reparte igual que el efectivo; cada renglón queda `_deRaya.estimado` (se supone igual cada semana, sacada de una lista de
  nómina) y el cierre de mes lo dice. No es un pago ni mueve dinero. **Los nombres e importes reales no van al código.**
- **`src/listaNomina.js` + `pantallas/ListaDeNomina.jsx`: LA LISTA DE NÓMINA FIRMADA (Luis, 17 dic: «Migue me mandó esto… no
  me lo leyó bien»; «que aprenda el formato»).** La hoja impresa del sábado (Empleado · Sueldo · Disperso · FAL · HOR · Préstamo ·
  Efectivo · Nuevo préstamo · Firma) es la clase `lista_nomina` de `interpretar-documento`: la IA copia lo IMPRESO y aparte lo
  corregido o anotado a mano (`a_mano`), y lo de abajo de la tabla en `notas`. No va por `proponer`: en la ventana del
  documento sale la TABLA (lo que no cuadra —sueldo − disperso − préstamo ≠ efectivo—, lo negativo y lo escrito a mano va
  marcado; se corrige ahí) y «Meter esta semana» deja `lista_nomina` (la semana revisada; otra de la misma semana la
  reemplaza), `lista_firmada` (la foto) y `doc_incorporado`. **No crea pagos, abonos, préstamos ni gastos.** Lo dispersado
  de la lista cuenta EXACTO en el costo de la raya de esa semana (`dispersadoDeLaLista` → `costoDeLaRaya({ dispersadoExacto })`,
  manda sobre lo estimado aunque sea cero); préstamos y lo escrito a mano se ENSEÑAN en Personal → Préstamos
  (`prestamosDeListas`; la foto se puede usar de evidencia en «Lo que ya debían»; la deuda la dice una persona); faltas y
  horas, de referencia en «De la raya al costo». La respuesta del servidor cambió de forma (`FORMA_DOCUMENTO`): una lectura
  guardada con la forma anterior no se reusa. Un documento descartado se vuelve a abrir si alguien lo lee otra vez.
  Recorrido: `pruebas/lista_nomina_navegador.py` (13, IA de mentira, datos inventados).
- **METER TODO DE UN TOQUE (Luis, 10 dic: «lo de las propuestas se me hace una aberración… mete todo tú»; `src/acomodoRaya.js`).**
  Una raya con lo PAGADO (la de 2026; `esRayaConPagos`) ya no pregunta claves ni enseña casillas: en la ventana del documento
  hay UN botón, «Meter todo», que incorpora todos sus renglones y acomoda lo que la app ya sabe (`acomodoDeLaRaya`): las
  claves de actividad como las dice la hoja, cada lugar a su parcela (`propuestaDeLugar`: RA4 = Rancho 4, RA53 = El 53,
  DEJ3 = Don José 3 por sus consonantes, CARRETERA = una de las dos), cada persona a quien se llama así (uno solo; si dos
  nombres de la raya se parecen a la misma, no se liga ninguno) o de alta como baja si no salió en sus últimas ocho
  semanas (si salió, probablemente sigue trabajando con otro nombre: se queda por decir), y los ciclos cuyo cultivo es UNO
  del catálogo (`cultivoDelCatalogo`; Chile con dos chiles no; Jitomate = Tomate rojo). Lo que no pudo lo dice. Las rayas
  de foto y las de 2024 siguen como antes. «De la raya al costo» tiene el mismo «Acomodar todo así» para lo que llegue
  después (una parcela dada de alta ahí, por ejemplo). En la raya: **«17X350» es una cuadrilla** (17 personas a 350 el
  día) y «49X40 12X12» destajo: lo pagado del renglón se reparte entre sus días en ESA proporción (`importeDelDia`; sólo
  la primera opción de «17X350 O 19X350»; «35O» es 350); **un precio que no paga el día de una persona (menos de
  $100) son piezas** aunque venga solo: «300X12» son cajas y «150X40» lo que hizo una cuadrilla (24 dic: contaban como 300 y
  150 personas, y la mano de obra por jornada de la cosecha del ajo no quería decir nada; `MINIMO_DE_UN_DIA`). Del destajo de una
  cuadrilla, de un flete o de un pago de golpe no se sabe cuántos eran: no suma jornadas y el reporte dice cuánto dinero es; **GO = mantenimiento** («TRAC ALTO» dice qué tractor:
  `trabajoGeneralDe`) **y GA = ganado** van a general, no a una parcela; el cultivo que Luis ya dijo en «Claves de las
  rayas» (MA = Maíz amarillo, TR = Jitomate…) manda sobre cómo empieza la palabra (`cultivoConCatalogo`). Papeles ya deja
  escoger un Excel y dice que va en Importar. Recorrido: `raya_costo` (25).
- **Una clave mal escrita en la raya se lee por la semana de esa persona** (`claveDelDia`, `costoRaya.js`; Luis 18 dic:
  «AA08 se les fue una A de más, A62 se fue chueco, 24 SF3 es A24… revisa con la misma semana»): sólo para una clave que
  nadie ha dicho; se prueban letra repetida, dos números volteados y el número sin la A (también dentro de lo escrito), y
  se acepta UNA sola si esa persona la escribió otro día de esa semana y es conocida. Lo escrito queda en `_deRaya.clave`
  y el porqué en `_deRaya.corregida`. Los almácigos abren la temporada del chile (`ES_SIEMBRA`).
- **`src/lectorPapeles.js`**: la cascada de verdad (toca cámara, códigos y red).
  Ver más abajo.
- **`src/textoDeRaya.js`: LO ESCRITO A MANO EN LA RAYA (Luis, 18 dic: «aflojar frijol… dice sin cultivo… G01 es reparar…
  incapacidades escritas diferente… aparta chiles es seleccionar los chiles, postcosecha… acomódalo»).** Un día sin clave
  conocida se lee por su VERBO (`actividadDeTexto`: Aflojar, Echar tierra, Poner/Quitar hilo, Sacar estacas, Seleccionar
  chiles…; GO1/G01 = Reparar maquinaria con la máquina en `_general.maquina`; tarimas, chofer, inventario, mandados =
  general; pastura = ganado), las ausencias con UN nombre (`ausenciaDeTexto`), el LUGAR escrito dentro (`lugarEnTexto`:
  pegado «AJOSDJ3», cortado «NARAN 1» = Naranjo 1) y el CULTIVO escrito dentro (`cultivoEnTexto`: FRI, PINTOS, CH al
  final, T/M con lo dicho en Claves). En una parcela sin ciclo en el Calendario, el cultivo que la raya escribió AHÍ esas
  semanas (`cultivoDeParcela`, ahora también con lo escrito a mano; si había dos cultivos, no se escoge). Un número suelto
  sólo es la clave sin A si va primero («NARAN 1» no es A01). Los momentos de esos verbos están en `MOMENTO_DE`.
  **Lo que no es de ningún ciclo dice qué es** (`APARTADOS`, `apartadoDe` en `ciclosDelRancho.js`): mantenimiento,
  ganado, trabajo general, ausencias pagadas, pagos sin día escrito, bodega o parcela sin cultivo dicho, sin lugar. Nunca
  «sin cultivo» a secas. **El reporte completo** (`EXTRAS` en `disenador.js`): jornadas (día de una persona; la cuadrilla
  escrita dice cuántas; las ausencias no son jornada), mano de obra por jornada, lo aplicado (producto, cantidad y costo,
  de las aplicaciones con producto del almacén: `registrosDe` trae `insumos`), quién y cómo venía escrito; dimensión
  `persona`. Prueba: `textoDeRaya.test.js`; recorrido `ciclo_ajo` (27).
  Más (Luis, 18 dic: «si no tienen parcela pero sí cultivo, acomódalos a su cultivo… ajos 2026 en San Felipe X gastó
  tanto en tal actividad y tanto en insumos»): un cultivo mal escrito se lee con UNA letra de diferencia o el nombre
  completo dentro (`cultivoParecido`: AAJOS, ACHILES, FRUJOL, T(M; lo corto no); un día sin lugar toma el de los otros
  días de ESA persona esa semana si todos dicen el mismo (`_deRaya.delTexto.lugarPor`); una actividad que, cada vez que la
  raya escribió el cultivo, fue de UNO solo (tres o más días) le da ese cultivo al día que no lo dice, si la parcela no
  tiene ciclo en el Calendario esas fechas (`cultivoPor`; con dos cultivos, como hilo y estacas en chile y jitomate, no
  se escoge). El diseñador agrupa hasta CUATRO niveles; el ejemplo «Cada cultivo: ciclo, parcela y actividad» y, en el
  PDF, con tres niveles o más una tabla por cada grupo del segundo nivel (el ciclo con sus parcelas y actividades).
  **Entender la operación con el contexto (Luis, 18 dic: «casi todo lo que no tiene explicación la tiene viendo la semana
  o las semanas de alrededor»)** — `leerConLaSemana` (costoRaya.js): una frase escrita una palabra por día se lee junta
  («ARMA · TRCTOR · 90»); lo ilegible («~~~~») y lo que trae lugar sin actividad toman la actividad del día de antes y el
  de después de esa persona (si coinciden); el lugar que falta, igual (`lugarPor`). Lo escrito no cambia y queda
  `_deRaya.leidoComo`. Dicho por Luis: **el hilo y las estacas son de los TOMATES** (quitarlos es postcosecha del tomate
  que tuvo esa parcela; **lo escrito con otro cultivo manda** — Luis, 19 dic: «obedece al cultivo que está registrado»,
  igual con «ARPILLA AJOS»: es del ajo), «ISN» es «SIN» (falta), GA2 = Moler (`CLAVES_DICHAS`),
  «A JOS» = ajos, la bodega del Naranjo guarda implementos («ARRIMA MANOJEADORA» = mover maquinaria), A23 GEN =
  supervisión general. Un día sin cultivo en una parcela sin ciclo en el Calendario toma el cultivo que la raya escribió
  AHÍ esa semana o las tres de alrededor (si es uno); la preparación de tierra, el que se escribió ahí después. La pastura
  con lugar y cultivo es de ese cultivo; la bodega sin cultivo es general; un cultivo escrito donde va el lugar («A26
  AJ0») es de ese cultivo. Claves con error de dedo (A0A19, A013, A1O) se leen si sale UNA clave conocida. En el
  diseñador, con tres niveles o más, cada ciclo trae primero TODAS sus actividades juntas (`juntas`) y luego por parcela.
  Sin siembras en el Calendario, la cosecha y postcosecha de enero a abril ANTES de la primera siembra o plantación de
  ese tramo es de la temporada del año anterior (`primerTrabajo`; así quitar hilo, estacas y hule en enero va a «Jitomate
  2025»). Sacar o aflojar el hule es postcosecha en todos los cultivos; ponerlo, preparación (salvo en el ajo).
  La MISMA actividad en esa parcela esas semanas (±21 días) da el cultivo si es uno («ECHAN TIERRA NARAN 1» = chile,
  porque echar tierra ahí se escribió CH). Un día ilegible sin vecinos que lo digan («ACTIVIDAD UVICASION») es lo que
  más se hizo esa semana en el rancho (Luis, 18 dic; `masComunDe`). «PAJA D FRI» = paja de frijol (no es ajo).
- **«Sueldo» a secas no es sueldo por día** (`sueldoEsPorDia`, importación): una hoja «Empleado | Sueldo» propone la
  ficha SIN sueldo y lo dice; y en una lista de pagos un apodo de dos letras ya es nombre.

## Leer papeles: de gratis a caro

El rancho le compra a los mismos veinte proveedores todo el año, y el ticket de
agosto tiene el mismo formato que el de julio. Mandar cada papel a un modelo es
pagar por resolver un problema ya resuelto — **y mete variabilidad donde no la
había**: la misma línea puede leerse distinto dos veces. El orden es:

1. **El QR** de la factura impresa (`BarcodeDetector`, nativo). Da el folio
   fiscal. **Nunca le hagas OCR al total**: un 3 leído como 8 sale plausible y
   equivocado y nadie lo revisa. El UUID o valida o no valida.
2. **El XML del CFDI** (`DOMParser`, nativo). Trae todo exacto, gratis, sin señal.
3. **El patrón aprendido** de ese proveedor. Guarda **junto a qué palabra** estaba
   cada dato y **cuál** de los números era — nunca el valor. Por eso el ancla
   `TOTAL` no casa dentro de `SUBTOTAL`, y por eso en `IVA 16%  1,080.00` sabe que
   el que importa es el segundo número.
4. **La IA**, sólo para un formato que todavía no se conoce.
5. **"Por identificar"** si sigue sin saber. No adivina: una persona lo resuelve
   en diez segundos, contra tres horas en el cierre.

**Lo que esto NO hace, y hay que decirlo:** el patrón **no quita la llamada a la
IA cuando lo único que hay es una foto**. Para aplicar una regla hace falta texto,
y de una foto el texto sale de leerla; un OCR local pesa megas y `public/sw.js` es
red primero. Lo que el patrón sí ahorra en una foto es que la IA ya sólo
transcribe: cuál número es el total lo decide la regla, igual todos los meses. Un
papel que llega como archivo (XML, Excel, CSV) no pasa por la IA **nunca**.

Por eso, igual que con el banco: **pídele al proveedor el XML, no la foto.**

- **La llave de la IA NO puede vivir en el navegador.** Está en
  `supabase/functions/leer-papel/`, una Edge Function. Vite mete toda variable
  `VITE_*` dentro del archivo que Vercel le sirve a cualquiera.
- **Si la Edge Function no está instalada, la app no se rompe**: lo dice y ofrece
  capturar a mano. La foto se guarda siempre — nunca se pierde evidencia de un pago,
  aunque salga borrosa.
- **Sólo se aprende de lo que una persona confirmó.** Aprender de una lectura que
  nadie revisó es aprender de una suposición. Y de un XML **no se aprenden anclas**:
  ya viene estructurado, y `Moneda="MXN" Total="` sería un ancla envenenada para un
  ticket de papel.
- **La medida es cuántas sobrevivieron sin corregir**, no cuántas se propusieron:
  esa sube sola con proponer más, aunque se proponga mal (`tasaSobrevivencia`). Sin
  revisiones no hay tasa — un 100 % sobre cero revisiones es una mentira.

## Un papel entra por donde sea, y siempre se valida igual

Excel, CSV, **PDF** y **foto**. Todos acaban en la misma forma
(`{encabezados, filas}`) y pasan por la **misma validación aritmética** — y eso
es lo que hace segura la foto: si la IA leyó mal un dígito, la cadena de saldos
se rompe y el estado no entra. La aritmética atrapa lo que el ojo no.

- **PDF con capa de texto** (el del portal del banco, el del contador): se lee
  **exacto, gratis y sin IA**. Es el caso más común.
- **Las columnas salen de la GEOMETRÍA, no de contar espacios.** El PDF trae la
  posición X de cada celda: ésa es la información de columnas de verdad
  (`columnasPorPosicion`). Contarle los espacios a un texto ya colapsado es
  adivinar algo que el archivo decía exacto — y así funciona igual con los
  importes alineados a la derecha, que es como los pone cualquier banco.
- **PDF escaneado** (una foto metida en un PDF): se dice que lo es y se ofrece
  leerlo como foto. No se devuelve un archivo vacío en silencio.
- Lo que decide si un PDF es legible **no es cuántos renglones trae** sino si se
  encuentran las columnas: un estado de un mes flojo trae cinco movimientos y es
  perfectamente bueno.
- **EL XML DE UNA FACTURA ENTRA POR TRES PUERTAS Y ES LA MISMA FACTURA (25 dic; `src/facturaPorTresPuertas.test.js`).** Importar documentos, Papeles y Mensajes usan UN lector
  (`leerCfdi`, por `lecturaDeCfdi`), UN gasto (`gastoDeFactura`, `loQueDiceLaFactura`) y las mismas razones para no proponer uno (`porQueNoEsCompra`). Papeles tenía el suyo: no leía el IVA ni a nombre de
  quién venía —con el IVA que se recupera, la misma factura costaba distinto según por dónde entrara—, y una nota de crédito o un recibo de nómina salían como gasto. Reglas: lo que la persona corrige a mano
  manda; la que viene a crédito (PPD) queda como fiada y Deudas pide capturar lo que se debe; con material, o con algo que no se reconoce junto a su flete, queda por clasificar (`categoriaDeRenglones`: el
  flete no dice qué se compró); y si algo del papel entra al almacén, el gasto deja de ser de otra cosa (`alCargarAlAlmacen`), porque contaría al comprarlo y otra vez al usarlo.
- **¿DÓNDE TRABAJARON? (`src/trabajoDeRaya.js`, `partes/dondeTrabajaron.jsx`; Luis, 24 dic: «¿qué es lo que dice cuadrilla?»).** Lo pagado
  en la raya que la hoja no dice qué se hizo ni en dónde: una cuadrilla («CUADRILLA 9X350»: cuántos y a cuánto; «158X35»: piezas), quien
  cobró sin sus días escritos, un día sin lugar. Contaba en el costo del rancho y no llegaba a ningún cultivo. Una persona lo dice
  (`trabajo_de_raya`: de quién, de qué día a qué día, qué hicieron y dónde) y `costoDeLaRaya` lo acomoda; **no cambia un peso**. Reglas:
  sólo llena lo que la hoja NO dice (un lugar escrito que falta ligar se contesta en «¿Qué parcela es cada lugar?», y la actividad
  escrita se queda); lo de una cuadrilla se lleva a su supervisor y su flete; sin nombre son los que no traen sus días; vale lo último
  y se puede quitar. Se PROPONE lo que más se hizo esa semana, con cuántos días; nunca se escoge solo. Sale en «Lo que falta explicar» del
  inicio y se puede meter con un paquete (`trabajo de la raya`). Si la hoja escribió el cultivo y no el lugar, va a ese cultivo sin
  preguntar. **Lo que la persona dice vale como escrito**: manda sobre «el hilo y las estacas son de los tomates». Y lo escrito en la hoja no
  se pierde: «general» no le quita su cultivo a un día que lo trae, y un día que dice otro cultivo no se va a la parcela que se dijo.
  Recorrido: `auditoria_donde_trabajaron`.
- **LAS FACTURAS DE UN JALÓN (`src/facturasDeUnJalon.js`, `partes/facturas.jsx`; 24 dic).** Importar documentos → «Facturas», y una tarjeta en
  la bandeja. **Por qué:** quien sube el ZIP con los XML del año tenía que abrir y confirmar cada uno (300 facturas, 600 toques) y, sin fecha de
  inicio declarada, todas se iban al histórico, que es sólo consulta: el costo del año traía pura nómina y ni un gasto de fertilizante, diésel o
  luz. Ahora salen POR PROVEEDOR, de más dinero a menos; un menú dice para qué fue lo suyo (una parcela, un cultivo, el almacén, uso general, una
  máquina, no es del rancho, es de la bodega, la cancelaron) y con un botón entran todas. **Qué no se rompe:**
  - Cada una entra EN SU FECHA, sea de antes o de después del inicio; también la que ya se había mandado al histórico (documento incorporado sin
    gasto: ahí no cuenta) y la de un gasto que alguien canceló.
  - **CUÁNTO CUENTA: el total de la factura**, que es lo que se le paga al proveedor: con su IVA y ya sin lo retenido (eso se le paga al SAT y
    cuenta cuando se le paga). Es lo mismo que al confirmarla una por una y lo que sale en el banco. El gasto guarda aparte `iva`, `ieps` y
    `retenido`. **Si el rancho recupera el IVA, lo dice ahí mismo en su regla** y el costo va sin él; el dinero no cambia (`costos.md`).
  - **No se adivina.** Lo que no se contesta se queda pendiente. «Como la vez pasada» (lo último que se dijo de ese proveedor en un gasto que
    cuenta, por RFC o por nombre) es PROPUESTA, se ve que lo es y vale hasta tocar Meter. De quien no tiene ningún gasto que cuente y ya se dijo que no
    es del rancho o que es de la bodega, se propone eso: lo de la casa sale cada mes. Que cancelaran una no dice nada de las que siguen. Lo que está a nombre de un RFC que no es de los
    titulares va aparte y sin proponer. Lo contestado a medias se guarda en el aparato (`dichoQueSigue`).
  - **A crédito (PPD) el dinero no ha salido:** gasto y deuda juntos (`gastoFiado`). Del comprobante de pago (CFDI tipo P: `pagosDelComprobante`,
    `Pago` → `DoctoRelacionado`) salen los abonos (`abonarDeuda`), en su fecha: nunca es otro gasto. El que llega después de su factura sale en
    «pagos por anotar». El que ya se abonó a mano (mismo importe, siete días) no se repite, y el que no cabe en lo que se debe se dice. Sin
    comprobante se pregunta si ya se pagó, y a Deudas se va sólo si alguien dice que se debe. La de contado (PUE) nunca deja deuda.
  - **Nada dos veces.** Una por folio fiscal, venga en los archivos que venga. Todo identificador sale del folio (`eg-cfdi-…`; el de la deuda y
    el de la ficha los da `deudas.js`; `ab-cfdi-<comprobante>-<renglón>`): dos teléfonos sin señal la meten una vez; sólo después de cancelar una
    nace la `-v2`. **Si se parece a algo que ya está, se PREGUNTA siempre, aunque sea igualita** (`EsElMismo`), y no entra hasta que alguien
    conteste: un gasto capturado sin folio (mismo importe, siete días: `candidatosPara`; se LIGA, `ligarFactura`), una deuda sin su gasto
    (`deudaDeEseGasto`; el gasto entra en ESA deuda), o dinero que ya cuenta por otro lado (la caja de la raya, el flete de un envío, la caja
    chica, una compra del personal, una entrada al almacén: `posibleDuplicado`; no se mete). Si contestan que es otra, el gasto lo guarda
    (`distintoDe`) y lo de la caja de la raya sigue contando: sin eso, `gastosDeOtrasPantallas` da por el mismo uno igual a tres días o menos.
  - **Lo que ya se explicó y no espera nada no está «por atender»** (`laBandeja`, `sinPendiente`; 24 dic): los comprobantes de pago, las notas de
    crédito que van con su factura, la que cambiaron por otra, lo de un titular a otro, los recibos de nómina y lo que no trae importe. Metidas las del año, la bandeja se
    quedaba con decenas de ésas para siempre. Se CALCULA y no se guarda: si llega la factura de un pago, vuelve a haber qué hacer y sale en Facturas.
  - **La que el proveedor cambió por otra** (relación «04» del CFDI: `sustituye`) no se ofrece: vale la nueva. Si la de antes ya estaba metida, al
    entrar la nueva aquélla se cancela con su deuda; si a esa deuda alguien le abonó a mano, la nueva espera y se dice. El XML no dice si a una
    la cancelaron después: lo contesta una persona («La factura se canceló»).
  - **LA NOTA DE CRÉDITO LE BAJA A SU FACTURA** (24 dic; `aplicaA` del CFDI, `bajarNotas`, `aplicarNotas`): un descuento, una devolución o la aplicación
    de un anticipo. Sin bajarla, lo pagado con anticipo contaba dos veces (la factura del anticipo y la del total). El gasto queda en lo que de verdad
    costó, dice cuánto era (`totalFactura`) y qué le bajó (`notas`), y su deuda baja igual (`corregirConEl`). A mano se suele anotar lo que de
    verdad se pagó: la compra que ya estaba se busca por las dos cantidades, y a la que se anotó ya sin el descuento no se le baja otra vez. A la que está por meter le baja antes y se
    ve en la lista y en el botón; a la que ya es gasto, con «Restar la nota». La que dice varias se reparte entre ellas por lo que vale cada una; la que
    devuelve todo deja su factura en cero y no se mete. **No baja sola, y se dice por qué**: no dice de cuál es, esa factura no está aquí, es mayor, a
    su gasto alguien ya le corrigió el importe, o la compra ya entró al almacén (el costo se corrige allá). La leída antes de esto se vuelve a leer.
  - **Ligar una factura a su gasto le anota su IVA** (`ligarFactura`, 24 dic): si el rancho lo recupera, cuenta igual que una que entró por su XML.
  - No entran, y se dice cuántas y por cuánto: las notas de crédito que no se pudieron restar (se dice además en su proveedor), otra moneda, lo que
    emitió el rancho, recibos de nómina y lo que un titular le factura a otro (es dinero que cambia de bolsa).
  - **Lo que se descartó no vuelve a salir** por subir otra vez el ZIP del año, ni en el mismo archivo ni en otro (`facturasDeLaBandeja`): se
    regresa a mano, en «Descartadas».
  - **Corregir:** «Ya metidas» cambia de destino todos los gastos con factura de un proveedor a la vez, sin tocar importe ni fecha (`cambiarDestino`);
    el que ya tiene su entrada en el almacén o nació en otra pantalla se corrige allá. «No es del rancho» o «se canceló» cancela su gasto con lo
    que le toca a su deuda (`cambiosConEl`; sus pagos según comprobante se van con ella) y descarta la factura con ese motivo.
  - No hay otra forma de guardar: el gasto lo arma `confirmarIncorporacion` con `gastoDeFactura`, igual que al confirmar una por una. La lista se
    arma de un paso con índices (`Map`), no renglón por renglón: hay prueba con 400 facturas y 3,000 gastos.
  Un XML leído antes del 24 dic no trae los pagos de su comprobante, sus impuestos ni a cuál cambia: se dice y se vuelve a leer de un toque
  (`leFaltaLectura`), sin reabrir lo ya metido. Pruebas: `facturasDeUnJalon.test.js` y el recorrido `auditoria_facturas`.

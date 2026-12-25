# Reglas: Mapa, satélite, visitas, riego, nutrición, aplicaciones, clima, salidas y ganado

Parte de `CLAUDE.md`. Léela completa antes de tocar algo de esta área; una regla nueva del área se escribe aquí.

- **`src/ganado.js`**: el padrón, la báscula, la jeringa y los potreros.
- **`src/mapa.js` + `src/Mapa.jsx`: el mapa del rancho** (página `mapa`; plan y costos en
  `docs/MAPA.md`). NO es un sistema aparte: pinta las mismas parcelas, ranchos y ciclos.
  Lo único que agrega son los límites, como evento `limite_geo` (`guardarLimite`,
  `quitarLimite` con motivo, `limitesDe`): dibujado, caminado con el teléfono o importado
  (KML/GeoJSON, `leerArchivoGeografico`; nada entra sin decir de qué parcela es).
  **Un límite nunca se supone**: parcela sin límite = «sin límite». La superficie se MIDE
  (`superficieDe`) y `parcela.hectareas` NO cambia sola (`compararSuperficie`; «usar la
  medida» es un `upd` que decide una persona). `fichaDeParcela` enseña lo que ya se sabe
  del ciclo vigente; no calcula nada nuevo. `conPoligonos` le da los límites al dron sin
  guardarlos en la parcela. Leaflet viene de `window.L` (ya se cargaba); el fondo sale de
  `CAPAS_BASE`. Una imagen de satélite o de dron entra como CAPA y como evento con su
  procedencia; **un índice (NDVI) es un indicio, nunca un diagnóstico**.
  `pruebas/mapa_navegador.py` pide `LEAFLET=/ruta/a/leaflet/dist` (no usa red).
- **Satélite para ANÁLISIS** (`src/satelite.js` puro, `src/lectorSatelite.js` red,
  `src/Satelite.jsx` pantalla; se abre desde la ficha de una parcela CON límite). **No es
  el fondo del mapa**: el fondo es un mosaico sin fecha; esto es una pasada de Sentinel-2
  con día, hora y nubosidad, en cuadros de 10 m. Fuente: Planetary Computer, sin cuenta
  ni llave (catálogo + recorte hecho en su servidor: ~10 kB por fecha; `FUENTE`); el
  lector de imágenes (`geotiff`) se carga sólo al abrirlo. Reglas: cuenta sólo lo que cae
  dentro del límite y lejos de la orilla (`cuadrosDentro`); nube, sombra o sin dato **no
  cuenta y no se rellena** (`calcularIndice`); a la línea del tiempo sólo entran lecturas
  completas (`sirveParaSerie`); una fecha que se sale de sus vecinas es `dudosa`, no se
  borra; `compararFechas` dice cuánto cambió y **nunca por qué** (hay prueba contra
  palabras de diagnóstico). Se guarda sólo el resumen (`lectura_satelital`, id fijo por
  pasada, atado al límite); la imagen no. **Ninguna prueba toca el servicio real**:
  `pruebas/satelite_navegador.py` usa recortes de mentira (`pruebas/apoyo/`).
- **LA VARITA DEL MAPA (Luis, 7 dic; `src/varita.js`, `docs/MAPA.md` §3b).** Mapa → ✦: se toca una parcela y la app
  PROPONE su orilla con Sentinel-2 (no con el fondo: su licencia no deja sacarle orillas con un programa) de varias
  fechas del último año (`pasadasParaLaVarita`): lo que es «orilla» en casi todas las fechas es muro, la parcela es lo
  encerrado (`orillaDesde`). Una persona dice de qué es (parcela, rancho o una nueva que se da de alta ahí) y la guarda
  o la ajusta en el editor; queda con fuente `varita` y las fechas de las imágenes. Nunca se guarda sola, no cambia las
  hectáreas de una parcela existente y, si no encuentra dónde termina, lo dice. Probado con imágenes reales de una zona
  agrícola de Calera (una sola fecha juntaba parcelas; crecer desde el toque se desbordaba): **si cambias el método,
  pruébalo otra vez con imágenes reales**, no sólo con las sintéticas. Recorrido: `auditoria_varita_navegador.py` (27, sin red).
  Los recortes de mentira se escriben con `pruebas/apoyo/geotiff_a_mano.mjs`.
- **EL RECORRIDO DE PARCELAS (Luis, 7 dic: «me voy a ir yo al rancho a registrar todo»; `src/recorrido.js`).** Mapa → ⇢
  (o «Recorrer las parcelas una por una» en la lista de sin límite; sólo administración): parcela por parcela, su límite
  (varita o trazo; al guardar regresa al recorrido), hectáreas, cultivo y foto, y «Guardar y seguir» a la siguiente que le
  falte algo (`siguienteDelRecorrido`). **No guarda nada propio**: lo que falta sale de lo que ya está (`faltaDe`), así
  que se retoma solo al recargar o en otro teléfono; saltar es sólo de esa vuelta. Las hectáreas no cambian solas: se
  ofrece la medida del mapa y la persona la pone (queda `superficieDe` y `superficieAntes`). Con un ciclo en el Calendario
  el cultivo no se pregunta. «Ordenar por dónde estoy» va de la más cercana a la siguiente. Tocar una parcela en el mapa
  la escoge (no abre su ficha). Recorrido: `auditoria_recorrido_navegador.py` (21, sin red).
- **`src/climaInicio.js` + `<ClimaDelInicio>` (piezas.jsx): EL CLIMA EN EL INICIO** de administración, Dirección,
  agronomía y encargado (Luis, 7 dic). El mismo pronóstico de El día (`clima.js`, Open-Meteo), cuatro días y las
  alertas. Se pide del rancho con coordenadas o del centro de un límite del mapa (`dondePedirClima`); sin ninguno NO se
  pide y se dice qué falta. Se puede quitar del inicio (tarjeta `clima`). Recorrido: `auditoria_clima` (18), que mide la tarjeta en un teléfono de 309 puntos («Hoy» en dos pisos: lado a lado se encimaba). Un guardado que ya no trae el día de hoy se vuelve a pedir aunque diga «fresco», y la tarjeta nunca queda sólo con su título.
  **Menos alarmista (Luis, 10 dic)**: el mismo aviso de varios días va en UN renglón («Viento fuerte sáb 12, dom 13 y
  lun 14: ráfagas de hasta 62 km/h»), en el inicio el rojo es sólo para helada segura y granizo, y cada aviso trae ✕
  («Ya lo vi»: se esconde en ese aparato por qué y qué días, `LLAVES.climaVisto`; si cambian los días, vuelve).
- **`src/antesDeAplicar.js`: REVISAR ANTES DE APLICAR** (en Aplicaciones, al capturar): el clima de hoy con las reglas
  de ESE tipo (`tipoDeClima`: herbicida, fumigar, fertirriego), el mismo ingrediente activo en la misma parcela en los
  últimos `DIAS_MISMO_INGREDIENTE` (14, PROVISIONAL hasta que Fito lo diga) y la dosis contra la recomendada de la ficha.
  Avisa y no bloquea. Recorrido: `auditoria_antes_aplicar` (9).
- **`src/salidas.js` + pantalla «Salida por báscula» (página `salidas`, familia Cosechas): DE CUALQUIER CULTIVO**
  (Luis, 7 dic). UN evento `salida_bascula` con lo dicho tal cual: pesadas (cargado, vacío, foto del ticket o del papel a
  mano), quién verificó, kilos y precio por categoría, lo pactado. El neto, lo sin clasificar y la estadística se
  CALCULAN. Un precio que se supo después es `corregirEvento` con motivo. Las categorías: `cultivo.categorias` (las
  cambia quien sabe en Variedades) o `CATEGORIAS_SUGERIDAS` (lo que dijo Luis). No crea ingresos. `auditoria_salidas` (19).
- **`src/hojaDeEnvios.js`: LOS ENVÍOS DE UNA COSECHA, DE UN EXCEL (Luis, 20 dic: «las ventas del chile»).** Salida por báscula →
  «De un Excel» (sólo administración): una hoja por cliente (Parcela · Fecha · Tipo · Bultos · Peso · Precio) y una de
  superficies. Cada envío (cliente, parcela, día) entra como `salida_bascula` con el peso ya NETO (`pesadas: [{ neto,
  sinBascula }]`: se pesó por bultos, no hay ticket; `netoDePesada` lo acepta sólo si no se dio báscula), identificador
  fijo (`idDeEnvio`: subirla dos veces no duplica) y `deHoja`. La parcela se propone sólo si casa con UNA; el cultivo,
  si es uno del catálogo. Las hectáreas de la hoja se ponen sólo marcándolas. Lo que el cliente ha dado (adeudo,
  préstamos, costales) se enseña; marcado, cada salida anota que fue contra lo adelantado. **De un toque queda en Deudas
  (`LoQueHaDado`, 24 dic; Luis: «sigue» a que sus pagos entraran solos): «Guardar en Deudas lo que dio (N)»** hace una deuda por
  renglón —propone si dio dinero o cosas (`queDioSegun`) y se puede cambiar—, con identificador fijo por cliente, día y concepto
  (`deudasDeLaHoja`: subir la hoja otra vez no la repite, y si la cantidad cambió se dice; dos del mismo día con el mismo concepto se
  emparejan primero por su cantidad, para que un renglón nuevo en medio no recorra a los demás), y en el mismo toque les baja lo ya
  entregado. Si lo que dio en cosas ya estaba capturado como gasto, pregunta si es el mismo. Leer la hoja, sola, no crea ingresos, cobros ni deudas (hay prueba): eso lo aprueba una persona. **Al subirla otra vez
  se acuerda** (`loQueYaSeDijoDeLaHoja`): qué parcela se dijo que era cada nombre y de qué cultivo son; un envío que ya está no
  vuelve a pedir su parcela. **Si la hoja ahora dice otra cosa de un envío que ya está** (el precio que faltaba, un peso corregido), no se
  queda callada con lo de antes (24 dic): `cambian` enseña antes → ahora y «Ponerlos como dice la hoja» corrige esa salida; el precio que
  se puso en la app y la hoja no trae no se pierde, y el peso de un ticket de báscula no lo cambia una hoja. El archivo real no va al repositorio. **Subida en Importar documentos también se reconoce** (21 dic: Luis
  la subió ahí y quedó «desconocido»): `leerYAnotar` la detecta (`res.envios`), la ventana del documento dice qué es y
  «Pasarlos a Salida por báscula» la lleva ya leída (`irCon("salidas", { hojaDeEnvios })` → `hojaInicial`); al subirla esa ventana se
  abre sola. **Subir OTRA VEZ en Importar un archivo que no se reconoció** (sin reconocer, con error o descartado) ya no dice
  «ya se había recibido»: se vuelve a leer el MISMO documento con lo que la app sabe hoy (`recibir`); lo ya incorporado o ya leído y
  esperando revisión no entra otra vez. `auditoria_salidas` (33).
- **`src/trazabilidad.js`**: la etiqueta de la estiba lleva QR (`textoDeEstiba`); en Estibas, escanear o escribir el
  código abre el origen con el ciclo y las aplicaciones de ESE ciclo (`origenDe`). `auditoria_qr` (7).
- **Rendimiento por parcela también lee la báscula** (`rendimientoPorBascula`, `rendimiento.js`; por hectárea sembrada, `hectareasDe`): kilos netos por parcela,
  cultivo y año; sin hectáreas el kg/ha «no se sabe»; una salida sin pesada completa no cuenta y se dice. Va APARTE de
  lo encajado en la corrida: no se suman. Lo corrido va por ciclo del ajo (`rendimientoDeCorridas`; lo que se corre en enero es del que se cosechó):
  se juntaban todos los años entre las mismas hectáreas. En el mapa, dos cultivos del mismo año van sumados (24 dic: salía sólo uno).
- **`src/riego.js` + pantalla «Riego» (página `riego`, familia Parcelas): EL RIEGO CON SUS POZOS** (Luis, 8 dic).
  Eventos `pozo_ficha` (parcelas que riega, L/s con su origen —aforo o instalador—, kW, precio del kWh; corregir
  conserva `pozoId`), `riego` (parcela, pozo, horas de BOMBA) y `recibo_cfe`. Litros, lámina, kWh y luz se CALCULAN; sin
  aforo los litros «no se saben» (el diámetro del tubo no dice el gasto). `cruzarConCFE` avisa sin acusar
  (`TOLERANCIA_CFE` 20 %, provisional). `auditoria_riego`.
  **REGAR TAMBIÉN ES UN TRABAJO (25 dic, `trabajosDeRiego`)**: la raya y la tabla del día dicen quién regó y en qué parcela. Para saber CUÁNDO se regó cuenta
  igual que lo anotado aquí (`ultimoRiego` recibe los dos): la pantalla, el mapa, el asistente, el expediente y lo propuesto para mañana. No dice horas de
  bomba: para litros, luz y el cruce con CFE sólo cuenta lo anotado. «Reparar sistema de riego» no es regar. Los días de riego que no dicen en qué parcela se dicen
  aparte (`riegosSinParcela`): pudieron ser en cualquiera. Con fumigar y fertilizar pasa igual: el asistente dice cuándo fue según el trabajo registrado, y
  que no dice con qué producto (la seguridad y los nutrientes sólo salen de Aplicaciones).
- **`src/nutricion.js` + pantalla «Nutrición» (página `nutricion`, familia Captura de campo; administración y agrónomo
  capturan, Dirección ve): LAS UNIDADES POR PARCELA** (Fito, 8 dic). Eventos `nutri_composicion` (qué trae un producto,
  su clase, kilos del bulto, peso del litro), `nutri_meta` (unidades por hectárea del ciclo, con su fuente),
  `nutri_analisis` (ppm y lo DISPONIBLE por hectárea, que lo dice quien interpreta el análisis: la app no convierte
  ppm sola) y `nutri_orden` (parcela, producto y dosis). Lo demás se CALCULA de las `aplicaciones` de siempre
  (`unidadesAplicadas`: de base · fertirriego · otros; `balance` = meta − suelo − aplicado; `totalesDeOrden`;
  `listaDeCompra` en bultos, sin precios). **Un producto sin composición no vale cero**: sale en `sinComposicion` y no
  cuenta; `SUGERIDAS` (los números de la bitácora de Fito de 2024) sólo se proponen y no cuentan hasta que alguien los
  confirma. No lleva precios ni mueve dinero: ningún módulo de dinero lo lee (hay prueba). `auditoria_nutricion` (21).
  **LA BITÁCORA DE EXCEL (Fito, 8 dic: «si tienes el archivo lo puedes subir y ya»)** — pestaña «Mi bitácora»:
  `leerBitacora(hojas)` lee su forma (renglón «Producto», «Elemento», «Fórmula» y un renglón por fecha; una hoja por
  parcela) y PROPONE; la persona dice parcela y ciclo (`bitacoraParaGuardar` → hechos `nutri_bitacora`, kilos por
  hectárea). No inventa («Bases» y lo sin fecha no entran, y se dice), no duplica (`yaEstan`; y `bitacorasDe` cuenta
  una vez parcela + día), **sólo cuenta para las unidades**: no es una aplicación (no descuenta almacén, no carga
  costo, no avisa reentrada). Lo del ciclo de hoy se suma a «Lo que llevo» (`conBitacora`); el mismo día y producto ya
  registrado como aplicación NO se cuenta otra vez. `ciclosDeBitacora` para verlos; `renglonesDesdeBitacora` copia una
  fecha a la orden (se revisa y se guarda aparte). **Quitar un ciclo es OTRO hecho (`nutri_bitacora_retiro`), no
  cancelar**: el agrónomo da de alta hechos y no los corrige (la base no se lo deja). Un nombre escrito igual que un
  artículo que ya dijo qué trae usa esa composición (`composicionPara`). Ensayado con su archivo real (no está en el
  repositorio): salen sus cifras.
- **`src/mezcla.js`: LA MEZCLA POR TANQUE** (Aplicaciones, «¿Cuánto va en cada tanque?»): litros del tanque y de agua
  por hectárea → tanques, hectáreas por tanque y cuánto de cada producto en cada uno. Sólo hace la cuenta: no cambia la
  dosis ni lo que se descuenta; se proponen los datos de la última aplicación que los dijo.
- **El clima de cada aplicación** (`climaDelDia`, `antesDeAplicar.js`): al guardar se le queda lo que decía el
  PRONÓSTICO para ese día (temperatura, humedad, viento, lluvia), dicho como pronóstico. De un día que no está en el
  pronóstico no se guarda nada.
- **`src/ordenExcel.js`: LA ORDEN SEMANAL DE EXCEL** (la hoja «sem. NN» de Fito: un cuadro por parcela, lado a lado y en
  pisos). `leerOrdenSemanal` lee sólo lo que trae dosis; `proponerParcela` propone la parcela sólo si lo escrito casa con
  UNA («R4» = Rancho 4, «53» = El 53; «GÜERO(52)» con dos Güeros no se escoge); los «extras» vienen sin unidad y sólo
  pasan si la persona dice litros o kilos; las hectáreas de la hoja se PROPONEN para la parcela que no las tiene (casilla
  a la vista); el cuadro de existencias de la hoja no se lee. Pasa a la orden nueva, que se revisa y se guarda como
  siempre (`nutri_orden`). El mismo «Escoger el archivo» reconoce bitácora, orden y hoja de pesticidas.
- **`src/pesticidasExcel.js`**: de la hoja de pesticidas por el riego sólo sale el CATÁLOGO (la hoja no dice la parcela,
  así que no entra ninguna aplicación): producto, función, ingrediente activo y dosis; entra sin existencia, sin costo y
  sin reentrada (eso es de la etiqueta). Una dosis ilegible («.0.2») no se supone.
- **Micronutrientes** (`MICROS`, `TODOS`, `nutrientesConAlgo` en `nutricion.js`): Fe, Mn, Zn, Cu, B, Mo cuentan igual, en
  milésimas de kilo, y sólo se enseñan donde alguien dijo algo de ellos. **En una tabla usa `nutrientesConAlgo`, no
  `TODOS`** (doce columnas no caben en el teléfono).
- **`src/climaHistorico.js`: EL CLIMA DE ENTONCES** (Fito, 8 dic). Para las fechas de un ciclo de la bitácora, cómo
  estuvo cada día (y los tres siguientes) y el resumen del periodo. Sale del archivo histórico de Open-Meteo (reanálisis
  ERA5, unos cinco días de atraso): es una ESTIMACIÓN para ese lugar, no una estación del rancho ni el INIFAP, y se
  dice. Se pide cuando la persona lo toca, sólo con el rancho ubicado; no guarda nada y **sólo dice cómo estuvo, nunca
  por qué pasó algo** (hay prueba). Ninguna prueba toca el servicio real.
- **`src/rutina.js`: EL RECORRIDO DE RUTINA (Luis, 9 dic: «que la aplicación pida fotos… decir éste no lo han
  recorrido en más tiempo… si el satélite dice aquí ocupa revisión, manda ahí mismo»).** Visitas → «Recorrido de hoy»
  (`rutaDeRevision`): las parcelas con cultivo, en orden — primero donde el satélite pidió ver (una visita con puntos
  sin visitar), luego lo nunca revisado, luego lo que lleva más días — cada una con su porqué. Lo que está en descanso
  o sin cultivo no se manda a revisar. `REVISAR_CADA_DIAS` = 7, **PROVISIONAL hasta que Fito diga cada cuánto**. Una
  revisión de rutina es una VISITA de siempre (`visita_campo` con `clase: "rutina"`, un punto sin coordenadas, id fijo
  por parcela y día: `idDeRutina`) con las mismas fotos guiadas que revisa el teléfono (`GUIA_DE_RUTINA`). Sin nada
  raro queda `sin_novedad` y no espera diagnóstico; con algo raro espera al agrónomo. «Sin revisión registrada» no es
  «nadie ha ido». **La ficha de la parcela** (`parcela_ficha`, evento: `suelo`, `ambiente`; vale lo último dicho de
  cada dato; lo no dicho es «sin decir») se llena de paso en la revisión o desde el expediente: es evento porque el
  agrónomo no corrige la parcela (sólo hectáreas y cultivo). Ningún módulo de dinero ni de asistencia lo lee (hay prueba).
- **`src/expediente.js` + `src/expedienteRed.js` + `supabase/functions/opinion-agronomica/`: EL EXPEDIENTE DE LA SEMANA
  Y LO QUE PROPONE LA IA (Luis, 9 dic, tras ver ORTH: «mandamos expedientes a la IA, la IA recomienda, Fito revisa
  recomendaciones y fundamentos y decide si modificar, ignorar o tomarlo como viene»).** Visitas → «Lo que recomienda
  la IA» (sólo administración y agrónomo; el servidor lo comprueba con `mi_rol`). `expedienteDe` JUNTA lo ya registrado
  de una parcela: cultivo y días desde la siembra, ficha, revisiones de la semana y hasta 3 fotos (primero las de donde
  se vio algo, achicadas a 1,024 puntos en el teléfono), aplicaciones y riegos del último mes, análisis (suelo, agua,
  hoja), satélite, diagnósticos del agrónomo y **lo que decidió sobre recomendaciones anteriores**; y `falta`, que
  viaja («no lo supongas»). Sin nombres de personas ni dinero (hay prueba). **Se manda SÓLO cuando alguien toca
  «Pedir recomendaciones»**. **El botón NO dice el costo (Luis, 9 dic: «no debe decir el costo»; tampoco «mandar a la
  IA»)**: en Visitas no se enseñan centavos ni dólares; el tope del mes protege igual (`costoMaximo` sigue existiendo
  para la cuenta: es lo mismo que aparta el servidor: los precios viven en
  `PRECIOS` y en `MODELOS` del servidor, hay prueba de que coinciden); tope del MES, operación `opinion_agronomica`; el
  mismo expediente no se paga dos veces. Lo que regresa es `recomendacion_ia`: propuestas con fundamento, en qué se
  basan, confianza y lo que les faltó. **No es diagnóstico, no receta dosis de plaguicidas, no crea tareas ni
  aplicaciones.** El agrónomo decide una por una (`revision_recomendacion`: aceptada · modificada, que pide cómo queda ·
  ignorada); vale la última y las anteriores quedan; decidir tampoco hace nada solo. **No se manda por horario**: la
  regla de siempre (ningún modelo se llama solo) sigue; si Luis quiere que salga cada semana sin tocar, es otra
  decisión. Quién revisa lo limita la app; la base no distingue estos tipos de evento entre quienes pueden dar de alta
  eventos (no es dinero). `pruebas/funcion_opinion.test.mjs` (sin red); recorrido: `auditoria_visitas` (40).
  **Sin estrenar con la IA de verdad.** Análisis de hoja: `clase: "hoja"` en `nutri_analisis` (no cuenta para el
  balance; viaja en el expediente).
- **`src/capasMapa.js`: LAS CAPAS DEL MAPA (9 dic).** En «Capas del mapa» se escoge QUÉ dice el color de cada parcela:
  cultivo (lo de siempre), días sin revisión, días sin riego, gastado por hectárea o kilos por hectárea. Cada capa lee
  la cuenta de su pantalla (`ultimasRevisiones`, `ultimoRiego`, `costoDe`, `rendimientoPorBascula`); lo que no se sabe
  va en GRIS con su porqué, nunca un cero pintado; la de dinero sólo existe para quien tiene Finanzas o Reportes
  (`capasPara`); días van de verde a rojo, dinero y kilos de claro a oscuro (más no es peor); los tonos se reparten por
  posición (`tonos`). No dice qué hacer (hay prueba). **Una capa nueva se agrega a `CAPAS` con sus `pantallas`.**
  Recorrido: `mapa_navegador` (29).
- **`src/mapaResultados.js` + `src/MapaResultados.jsx`: LOS RESULTADOS Y TODO LO DE CADA PARCELA, EN EL MAPA (Luis, 21 dic: «que
  salga en el mapa los resultados y la información completa de cada parcela… muy completo»).** La ficha de una parcela tiene tres
  partes (`vista`): **Resumen** (cómo está hoy —reentrada de `seguridadDeParcela`, días desde la siembra, última revisión y último
  riego— más lo de siempre), **Resultados** (sólo a quien tiene Finanzas o Reportes: ciclo por ciclo, lo que costó, por hectárea
  y contra el promedio de su ciclo, kilos de báscula, lo que valió, lo que dejó, costo por kilo, en qué se fue, por etapa, las
  actividades que más costaron, mes por mes y contra el ciclo anterior de esa parcela) y **Lo que se ha hecho** (`loQuePaso`). El
  botón **$** abre el CICLO sobre el mapa (`resumenDelCiclo`: totales y sus parcelas de la que más gastó por hectárea a la que
  menos; tocar una la abre en Resultados) y de ahí se pinta el mapa con las capas de ciclo (`CAPAS` con `deCiclo`:
  `costo_ciclo`, `resultado`, `kilos_ciclo`; las arma `capaDeResultados`, no `capaDelMapa`). **No hay otra cuenta**: todo sale
  de `analisisDelRancho` (los renglones con ciclo de Reportes → Para decidir); lo de cada parcela suma lo de su ciclo (hay
  prueba). Lo que no se sabe se dice y va en gris: sin hectáreas no hay «por hectárea», sin báscula con precio ni ventas no se
  dice que dejó ni que faltó, y un ciclo capturado a medias lo avisa. Verde = lo que valió pasa del costo; rojo = no alcanzó
  (es un hecho, no una orden: no dice qué hacer, hay prueba). No escribe nada. `useRenglonesConCiclo(data, si)`: quien no ve
  resultados no hace la cuenta. Recorrido: `mapa_navegador` (43), que también mide la lista de sin límite y el encabezado en un teléfono de 309 puntos (22 dic: con 24 parcelas la hoja se le quedó en blanco a Luis; dentro de una hoja las píldoras van sin desenfoque).
- **`src/visitas.js` + pantalla «Visitas» (página `visitas`): EL SATÉLITE SEÑALA, LA GENTE TOMA FOTOS, FITO DECIDE.**
  En el satélite, «¿Dónde conviene ir a ver?» (`puntosParaVisitar`: la zona más baja de la lectura y un punto sano;
  `DIFERENCIA_MINIMA` provisional) → `visita_campo`. Quien va ve metros y rumbo, marca lo que ve y toma fotos guiadas
  (`revisarFoto` rechaza borrosa u oscura en el teléfono) → `muestra_campo`. `diagnostico_campo` = lo que dice Fito.
  La lectura con IA de las fotos (`hipotesis_ia`) NO está conectada: necesita su función del servidor. `auditoria_visitas`.

## El ganado

Antes no había nada — "ganado" en el código eran los "bonos ganados" de la
nómina. `src/ganado.js` trae el padrón, el cuadre del hato, la báscula, la
jeringa y los potreros. Dos reglas mandan ahí:

- **El tiempo de retiro es seguridad**, igual que la reentrada en las parcelas:
  vender un animal antes de que pase el retiro de un medicamento le llega al
  consumidor. Si NO se capturó el retiro, la respuesta **no es "ya se puede
  vender": es "no sé"**.
- **El hato se cuadra, pero NO se ajusta.** Si el conteo del potrero no coincide
  con el padrón, la diferencia se queda con su nombre. Un animal que falta es
  una pregunta, no un número que se corrige. Y cada baja lleva su motivo: la
  mortandad también se anota.

**LO QUE SE SABE DE CADA PARCELA (23 dic).** «Ahora en el campo» dice en qué se trabaja hoy o lo último que se trabajó (no sólo las fases con
avance reportado). Sin fases dadas de alta en el cultivo no se dice «0 % · A tiempo». De una parcela sin siembra activa se dice de qué
ciclo fue lo último, y no «falta decir qué hay sembrado» como si no se supiera nada. Lo cosechado de una semana o temporada mira también la
báscula (`cosechadoEntre`) y no suma cajas con kilos.

**FUMIGAR O FERTILIZAR EN EL TRABAJO TAMBIÉN ES UNA APLICACIÓN, AUNQUE NO DIGA CON QUÉ (25 dic; `aplicadoSinDecirConQue`, `src/porPersona.js`).**
Aplicaciones decía «sin aplicaciones registradas» y el inicio del agrónomo «0 este mes» con decenas de días de fumigar y fertilizar en la raya. Ahora
salen aparte, con su día, su parcela y cuántos fueron, y «Decir con qué» abre el registro con el día y la parcela puestos: nada se guarda
solo ni se adivina un producto. El día que ya tiene su aplicación registrada en esa parcela no sale. El inicio del agrónomo cuenta las del
rancho, las haya registrado quien las haya registrado (contaba sólo las suyas, también las canceladas).

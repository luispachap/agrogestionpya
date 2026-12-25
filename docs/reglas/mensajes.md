# Reglas: Mensajes, el asistente, avisos, voz e inteligencia artificial

Parte de `CLAUDE.md`. Léela completa antes de tocar algo de esta área; una regla nueva del área se escribe aquí.

- **UNA SOLA OPERACIÓN, VARIAS PUERTAS (Luis, 21 nov; visión y plan en
  `docs/OPERACION-HABLADA.md`).** Planear, checar, trabajar, avisar, registrar y sugerir
  son partes del mismo AgroGestión; WhatsApp, cuando exista, es otra puerta, no otra base.
  **`src/operaciones.js` es el camino común de todo lo que entra hablado**: `preparar`
  (propuestas con su `naturaleza`: hecho · observación · hipótesis · reporte · decisión ·
  plan · necesidad; lo que falta se PREGUNTA; mismo mensaje o mismo dinero no se repite)
  y `ejecutar` (revisa el permiso de quien confirma y devuelve QUÉ escribir, con `origen`:
  mensaje, frase, quién lo dijo, quién lo confirmó). **La IA o las reglas entienden y
  proponen; nunca escriben.** Sólo lo HECHO se propone como hecho. Lo que aún no tiene su
  operación conectada (`POR_CONECTAR`) se dice y se
  manda a su pantalla: no se guarda «parecido». Conectado: la conversación con AgroGestión en Mensajes (antes «Dile a la app»). **El chat de adentro ya confirma por aquí** (`confirmarDelChat`: permiso de quien firma, rastro `origen`; si no se puede, no se firma). Una operación nueva que se
  pueda decir se agrega a `OPERACIONES` y usa la función que su módulo ya tiene.
- **Lo dicho de una MÁQUINA dada de alta va a su cuenta (23 dic; `maquinaDeLoDicho` en `operaciones.js`, `maquinaNombrada` en
  `equipos.js`)**: «se descompuso el tractor azul» queda como descompostura de esa máquina (sólo si lo confirma administración
  o un encargado; de los demás sigue siendo un aviso) y «compré un balero para la sembradora en 350» queda en su cuenta como
  refacción. La tarjeta lo dice ANTES de guardar. Si el nombre puede ser de dos máquinas («el tractor»), no se adivina: queda
  como siempre. El identificador sale de la propuesta: confirmado en dos teléfonos es una sola descompostura.
- **LO QUE SE CUENTA, CADA COSA POR LO QUE ES Y CON SU DÍA (25 dic; pruebas `src/loQueSeCuenta.test.js` y `src/diaDeLoDicho.test.js`).** Una palabra suelta no basta: por «pesos», «nos depositaron
  20 mil pesos» se proponía como un GASTO; por «cajas de», una venta era cosecha, y por «falta», «hace falta regar» era una compra. Lo decide el resto de la frase:
  - **De qué es** (`loQueSiEs`, voz.js): se corrige con lo que se contó, la parcela y la gente nombrada. Lo escrito a la carrera también («gasolina 500», «Fulano Rancho 4 8 horas»).
  - **Su día** (`diaDeLoDicho`, fechasClaras.js): «ayer», «el lunes», «el jueves 17», «hace 3 días» son la `fecha` del registro, y la tarjeta la dice cuando no es la de hoy; las frases que siguen son del mismo
    día. Un tramo («la semana pasada») o un día que no cuadra («el jueves 16» si el 16 fue miércoles) se pregunta. «Fue ayer» corrige la última propuesta. Lo que está por hacer no lleva día de antes, y PARA cuándo no es DE cuándo («presté 1500 a Fulano, a pagar el sábado» es de hoy).
  - **Sus números** (`numerosDichos`, `hechosDeCompra`): se leen SIN la fecha y SIN el nombre de la parcela («en Rancho 4 ocho horas» no son 12). Un plural pegado al número es cuántos y no dinero («2 llantas a 3000»
    son $6,000, no $2); lo que trae cada uno («tambos de 200 litros») no es cuántos. Dos importes, o «2 llantas de 3000», se preguntan: no se escoge uno.
  - **Un trabajo** lleva quién, UNA parcela y sus horas («de 7 a 10 y de 11 a 3», `horasDichas`): sin horas no cuenta ni para el costo ni para el pago, así que se preguntan. Queda con el nombre de su actividad
    (`actividadEnFrase`: el catálogo y las que agregó el rancho). De dos parcelas no se escoge la primera y lo de varios días se cuenta día por día; el de la bodega se manda a «El día».
  - **Un gasto** guarda la parcela que se dijo (si fue una) y su categoría si la frase la dice (`categoriaDeLoDicho`: luz, flete, seguro); si no, sigue como insumo por clasificar.
  - **A nadie se le pone lo que no se dijo**: la parcela se quita antes de buscar gente («en Don José 2» le ponía el trabajo a otro que también es Don).
  - **Lo que todavía no se registra hablando se dice, con su botón** (`POR_CONECTAR`, con su condición `si`): quién faltó, permisos y horarios (El día, abierta en ese día), abonos, deudas, dinero que entra o que se
    mueve, riego, ventas y salidas, almacén, siembras, lo empacado, altas y sueldos, la máquina que ya quedó y lo que hay por hacer. Antes se quedaba callado como nota y parecía registrado.
- **LO QUE SE CONFIRMA TIENE QUE CONTAR (25 dic; `src/loContadoCuenta.test.js` sigue el camino completo: contarlo, confirmarlo y ver que llegue a su cuenta).** Un trabajo contado se guardaba a nombre de
  quien lo confirmó, y lo de un administrador no cuenta ni para el costo ni para el pago: decía «quedó en Actividades» y no le contaba a nadie. Va con la forma de «Registrar actividad»: `registradoPor` es quien
  TRABAJÓ y `registradoEnNombrePor`, quien lo capturó. Una cosecha entra a la de SU parcela (`cosechaAnotada`, la misma para todas las puertas), con su día, su siembra y su identificador; antes quedaba en un
  registro aparte donde 40 cajas eran 40 kilos y se perdía al sincronizar. Lo cosechado en otra unidad no se suma: se dice aparte (`enOtraUnidad`). **Una operación nueva que se pueda decir lleva su prueba ahí.**
  El identificador de lo que se guarda sale de la propuesta (`idDeLoDicho`): lo mismo confirmado en dos teléfonos sin señal es un registro, no dos. Lo que se pagó de la caja chica baja de la caja, y
  «fiado», «en efectivo» o «por transferencia» se entienden en la misma frase.
- **Lo dicho se guarda con la forma que lee su pantalla**: incidencia = `desc`, `tipo`, `prioridad`, `trabajadorId`;
  solicitud de compra = `notas`, `items: []`, `creadaPor`. (Se guardaba `descripcion` y el inicio tronaba.)
- **`src/mensajeria.js`: MENSAJERÍA INSTITUCIONAL (Luis, 21 nov; `docs/MENSAJERIA.md`).** No es otro chat: es la
  colección `chat` de siempre con `conversacion` (sin ese campo = la general). Conversaciones = eventos
  (`conversacion`, `conversacion_cambio`; la directa tiene id fijo por par de personas). Miembros por persona o por
  puesto. `puedeVer`/`puedeEscribir` (dirección lee; la administración ve todo y se dice en `REGLAS`).
  **Lo que se dicen entre personas se lee con el mismo camino y sólo PROPONE**: `relacionar` decide si un mensaje va
  con algo que ya se venía hablando — `aclaracion` (misma operación), `seguimiento` (pendiente sobre una
  observación, sin diagnóstico), `ejecucion` (lo ejecutado de algo programado: dos momentos) — y
  `propuestasDeLaPlatica` deja fuera la plática (`platica: true`). El asistente sólo contesta a «Agro,»
  (`paraElAsistente`).
  **NO ES VIGILANCIA, ES MEMORIA CON ORIGEN (Luis, 21 nov).** Nadie lee una conversación por su puesto, ni el
  superadministrador. El candado está en la BASE (hoja 46: `conversacion_miembros` se llena sola de los eventos;
  `ve_conversacion`, `participa_en`). Tres niveles: 1) lo interpretado/registrado, con los permisos de siempre
  (pestaña «Memoria»: `hallazgosDe`, `antecedentes`, `deDondeSalio` = dicho · interpretado · confirmado ·
  registrado, que NUNCA se mezclan); 2) evidencia: `ver_evidencia()` con permiso `ver_evidencia`, sólo mensajes
  `esEvidencia` (`comoEvidencia` al confirmar; `sensible` si es dinero), con bitácora; 3) conversación completa
  ajena: `consultar_conversacion()` con permiso `supervisar_conversaciones`, motivo, 24 h, sólo lectura, bitácora.
  Esos dos permisos **no vienen con ser superadministrador** (`SOLO_OTORGADOS`, `tiene_otorgado`). **Los archivos de una
  conversación van a `c/<conversación>/` del almacén** (`carpetaDe`, `sacarArchivos(…, {carpeta})`, hoja 48: sólo
  sus participantes los ven, bajan, listan o suben; no dejan ficha en `archivos`).
  **AVISOS AL TELÉFONO (hoja 47, `docs/AVISOS.md`)**: web push por cuenta. La base avisa a la función `avisar`
  (`supabase/functions/avisar`, `verify_jwt` apagado: se autentica con el secreto de `avisos_llaves`, tabla que
  ninguna cuenta lee y donde la función genera sus llaves). El aviso NO lleva texto ni importes; agrupa por
  conversación (`tag`), no duplica (`avisos_enviados`), lo obligatorio (asignación, autorización) no se silencia.
  `src/avisos.js` (puro) y `src/avisosRed.js`; `public/sw.js` enseña y abre (`destinoDe`). Si cambias `nucleo.ts`
  hay que volver a desplegar la función. **Sin probar en un teléfono real.** **Agroselectos = la empresa; AgroGestión = el sistema.** WhatsApp es opcional y futuro. Página `chat` («Mensajes») para admin, encargado, agrónomo, finanzas y dirección (hoja 45).
- **La conversación abierta es una pantalla de mensajería** (portal `.msj-pantalla` sobre toda la app, 21 nov): encabezado,
  burbujas del más viejo al más nuevo, barra de escribir fija abajo (adjuntar, cámara, audio; mandar aparece al escribir),
  abre en lo reciente, se ajusta al teclado con `visualViewport`, raya de «mensajes nuevos», botón para volver al final.
  Las propuestas van PLEGADAS dentro del mensaje (`.msj-prop-chip`); pendientes, lo de hoy, integrantes, avisos y reglas se
  abren desde «Opciones». Estado de envío: sólo lo comprobable en el aparato (`por subir`, `no subió`); no hay «leído por el
  otro». El botón atrás del teléfono lo atiende `atrasInterno`. `Propuesta` se llama como función (como componente perdía el
  foco al teclear). Lleva la clase `app` para heredar el tema claro. **No tocó permisos ni interpretación.** Prueba:
  `pruebas/mensajes_movil.py` (Pixel 7; el teclado se imita encogiendo la pantalla).
- **«Dile a la app» YA NO EXISTE como pantalla: es la conversación con AgroGestión dentro de Mensajes (Luis, 21 nov).**
  Un solo acceso (el botón flotante y el menú llevan a Mensajes; `RENOMBRADAS` en `menu.js` pasa a Mensajes lo que alguien
  tenía anclado; la página vieja `dictado` redirige). La conversación es de clase `asistente` (`mensajeria.js`:
  `idConAsistente`, `abrirConAsistente`, `esConAsistente`, `ROLES_CON_ASISTENTE` = admin, encargado, agrónomo): una por
  persona, fijada arriba, `virtual` hasta el primer mensaje (ahí nace su evento). **El asistente no es un integrante**: no
  está en `miembros` ni entra a grupos. Mismo motor que el chat (todo mensaje ahí es `alAsistente`), y las propuestas
  dichas se enseñan con `PropuestaDicha` (la tarjeta que tenía «Dile a la app», sobre `preparar`) y se guardan con
  `firmar` → `confirmarDelChat`: mismo permiso, mismo rastro. Lo que no se clasifica se puede «dejar tal cual en la
  bitácora». **Es privada también en la base (hoja 49)**: su único participante es la cuenta que la abre, no admite
  cambios de gente y NO se abre por consulta excepcional. Prepara registros y, desde el 9 dic, contesta preguntas (abajo).
  `traeOtroAsunto` (en `relacionar`): una frase con su propio asunto no se pega como respuesta a la pregunta de otra cosa.
  Prueba: `pruebas/dicho_navegador.py` (30) recorre todo lo que hacía «Dile a la app» en su lugar nuevo.
- **IA: HÍBRIDO Y CON TOPE (Luis, 21 nov; `docs/IA-COSTOS.md`).** Ningún mensaje llama a un modelo: entender, proponer,
  contestar y la memoria son reglas propias. **Una foto en un mensaje NO se lee sola** (`leerPapel({ sinIA: true })` al
  mandar; la lectura pagada es el botón `leerFotoDe`). `leer-papel` usa Haiku (`MODELOS`; `superior` sólo si lo pide un
  administrador) y pasa por el tope del MES (hoja 50: `reservar_ia_mes` aparta, `cerrar_ia` cierra, aviso al 70 %,
  bloqueo al llegar; `limites.ia_mes_tope_microusd`). Cada llamada queda en `uso_ia` con cuenta, modelo, tokens, costo,
  `operacion` y `origen`. `estado_de_ia()` + `<AvisoGastoIA>`. **Toda función nueva que llame a un modelo pasa por
  `reservar_ia_mes` y dice su operación; nunca se llama a un modelo al guardar o al mandar algo.**
- **La conversación continúa** (`aclarar`, `pendienteDe`, `esRespuesta` en `operaciones.js`): lo que falta se
  contesta en corto y se entiende DENTRO de la propuesta pendiente («20 pesos el kilo» × lo que se dijo que se
  compró; sin cantidad se pregunta; «tres kilos» no son tres pesos). La frase original no cambia; cada aclaración
  queda en `aclaraciones` (quién, cuándo, qué se entendió, también la que no se entendió) y viaja en `origen`.
  Con qué se pagó se lee en la misma frase o en la aclaración y queda como `metodo`; «de la caja chica» sale de la caja con su gasto ligado (`egresoDeCaja`), una sola vez. Un préstamo dicho es `prestamo_solicitud` (no deuda).
  **`requiereSesion`**: lo que mueve dinero o toca a una persona no lo confirma quien sólo se identificó por
  teléfono (`via: "telefono"`), ni siendo administrador.
- **`src/whatsapp.js` + `supabase/functions/whatsapp-entrada/` + `supabase/pendientes/whatsapp-entrada.sql`: WhatsApp PREPARADO
  Y APAGADO.** El lector convierte el aviso de Meta en el `mensaje` del camino común (teléfono → persona del
  catálogo; desconocido o repetido no se atribuye; mismo id no entra dos veces). La función sólo comprueba la firma
  y guarda tal cual; no entiende, no registra y **no tiene con qué enviar**. **No la despliegues ni instales su
  hoja sin que Luis autorice cuenta, número y costos.** `pruebas/funcion_whatsapp.test.mjs` la prueba sin red.
- **ENVIADO · RECIBIDO · LEÍDO en Mensajes (Luis, 8 dic; hoja 61, `src/lecturas.js` puro + `src/lecturasRed.js`).** Por
  persona y conversación se guarda hasta qué mensaje RECIBIÓ (su app lo bajó) y hasta cuál LEYÓ (abrió la conversación):
  dos marcas, no un renglón por mensaje, y ningún texto. Se marca con `marcar_lectura()` (sólo un participante; una
  consulta excepcional NO deja marca; nunca regresa) y las ve quien puede leer la conversación. `estadoDeMensaje` saca
  las palomitas de cada mensaje mío; en grupo «Leído por 2 de 4» y al tocar, quién; con un puesto completo o en la
  general no se inventa «de cuántos». No va por la cola de sincronización: si la base no tiene la hoja o no hay señal,
  no hay palomitas y nada truena (`hayPalomitas`). **«Recibido» es que su app lo bajó**: con la app cerrada no se marca.
  `pruebas/base/lecturas.test.mjs` (7), `auditoria_mensajes` (24). **Hoja 61 instalada en producción el 8 dic.**
- **LOS MENSAJES LLEGAN EN SEGUNDOS (8 dic; salió de la llamada con Fito: tardaban minutos).** Aparte de la bajada
  general de cada 5 min, la app pregunta sólo por el chat (`leerChatDesde`, `tocaBajarMensajes`: cada 5 s con Mensajes
  abierto, cada 30 s en otra pantalla; nunca escondida ni sin señal) y mete sólo lo que falta (`mensajesQueFaltan`).
  **La hora de un mensaje la pone el teléfono que lo mandó** (la base sólo sella eventos y bitácora), así que se
  pregunta desde diez minutos antes de lo último visto (`TRASLAPE_DE_MENSAJES_MS`): no confíes en esa hora como marca
  exacta. Un mensaje de una conversación que el teléfono no conoce hace bajar también los hechos.
- **UNA RESPUESTA CORTA AL ASISTENTE** (`respuestaCorta`, `decirDeRespuestaCorta` en `mensajeria.js`; 8 dic, Fito
  contestó «Sí» y le dijo «No reconocí nada para registrar»): «sí», «no» y «gracias» se entienden contra lo que sigue
  sin confirmar en esa conversación (`temasAbiertos`). Un «sí» con UNA sola propuesta abierta y completa la guarda igual
  que tocar «Guardar» (`firmar` → `confirmarDelChat`: mismo permiso y rastro); si falta un dato dice cuál; con dos
  abiertas no adivina cuál; «no» no descarta solo (descartar pide el porqué). Recorrido: `dicho_navegador` (38).
- **LA NOTA DE VOZ A TEXTO, EN EL TELÉFONO** (`src/vozLocal.js` + `src/vozTrabajador.js`; Luis, 8 dic: «no lo contrates,
  haz la otra»). El audio ya grabado se pasa a texto con un modelo que corre dentro del aparato (Whisper base, unos
  80 MB que se bajan UNA vez de huggingface.co cuando la persona lo pide; el motor va en `/assets/` y sólo lo baja quien
  lo usa). No hay servicio contratado y el audio no sale del teléfono. Deja un BORRADOR en la caja de texto: se revisa
  antes de mandar, nunca se manda solo. Corre en un trabajador aparte para no trabar la pantalla. **Ninguna prueba de
  la batería baja el modelo**; la prueba de verdad es a mano (con red): el 8 dic, en un navegador de escritorio imitando un teléfono, 14 segundos de habla del rancho salieron bien en unos 20 segundos contando la bajada. Sin probar en un teléfono real (ahí será más lento).
- **Avisos a una hora** (`avisoProgramado` en `avisar/nucleo.ts`): resumen de las 7 pm (sólo si ese día se registró
  algo) y revisión del lunes; sin cifras, abren el inicio. El reloj de la base es la hoja 62 (`pg_cron`),
  **instalada el 8 dic** con `avisar` vuelta a desplegar. Sin probar en un teléfono real.
- **Una aplicación DICHA al asistente** (`loDichoDeAplicacion`): sigue sin registrarse hablando, pero el mensaje
  ofrece «Abrir Aplicaciones con esto ya puesto» (`onIr("aplicaciones", { dicho })`): parcela (sólo si es una, y
  «Rancho 10» no es «Rancho 1»), clase y lo dicho como nota. La dosis la pone la persona.
- **`src/entender.js` + `src/entenderRed.js` + `supabase/functions/entender-mensaje/`: PEDIRLE A LA IA QUE ENTIENDA UN
  MENSAJE** (Luis, 9 dic). En la conversación con AgroGestión, un mensaje que las reglas no reconocieron ofrece
  «Pedirle a la IA que lo entienda». **Sólo cuando la persona lo toca** (hay prueba: mandar no la llama). Viajan la
  frase y los NOMBRES de parcelas, actividades y productos (no personas; los números largos se tapan en el servidor).
  Lo que contesta regresa como BORRADOR a la caja de texto: la persona lo lee y lo manda, y entonces lo leen las reglas
  de siempre. Un número que la IA puso y no venía se avisa. Haiku, 500 unidades de salida, tope del MES
  (`reservar_ia_mes`, operación `entender_mensaje`); la misma frase no se paga dos veces.
  `pruebas/funcion_entender.test.mjs` (sin red). **Desplegada el 9 dic; sin estrenar con la IA de verdad.**
- **`src/consultas.js`: PREGUNTARLE AL RANCHO (Luis, 9 dic, tras ver un anuncio: «constrúyelo; si no hay datos
  suficientes pues se dice»).** En la conversación con AgroGestión una PREGUNTA se contesta con lo ya registrado:
  lo gastado de un mes y en qué (`costoDe`, la cuenta del cierre), por hectárea por parcela, la última aplicación de
  una parcela, el último riego, los pendientes y de quién son, lo que se debe y lo por cobrar, lo que salió por
  báscula de un año contra el anterior, lo de hoy, cuánto se vendió, cómo vamos, lo que se le pagó a la gente (el flujo de efectivo; 24 dic), y la lluvia de este año contra la del pasado (archivo histórico;
  necesita el rancho ubicado). Reglas: **la cuenta la hace la app con la función de su pantalla** (aquí no se suma
  dinero por otro lado y ningún modelo calcula ni redacta una cifra: entender es con reglas, sin IA); **lo que no hay
  se dice** («no hay nada registrado», nunca un cero); **a cada quien sólo lo que ya puede ver** (cada consulta dice de
  qué `pantallas` sale y se revisa contra `PANTALLAS_DE[rol]`; sin ella contesta `sin_permiso`, sin cifras; a quien no
  tiene Finanzas lo de hoy va sin dinero); no diagnostica ni ordena (hay prueba); no registra nada (el mensaje queda
  como plática, `esPregunta`). Sin signo ni acento («cuanto llevo gastado») sólo es pregunta si casa con una consulta
  Y las reglas de registro no encontraron nada; «cuando acabe el riego, que pasen al 4» es una instrucción. La que no
  se sabe contestar lo dice y enseña las que sí. La respuesta lleva botón a su pantalla (`consulta.irA`). **Se contesta de las fechas que se dijeron** (`periodoDicho`; 24 dic: «el año
  pasado» contestaba lo de éste y «la semana pasada», lo del mes): esta semana o la pasada, ayer, un mes, un año. Los primeros dos meses del año, lo
  que se pregunta sin decir de cuándo trae también lo de antes. **Y se contesta DE LO QUE SE PREGUNTÓ** (`src/deQueSePregunta.js`; 24 dic: «¿cuánto llevamos
  gastado en Rancho 4?» contestaba lo de todo el rancho; «¿cuánto ganamos con el chile?», que el rancho perdía; «¿cuánto rindió el frijol?», los kilos del
  chile): de una parcela, su costo del cierre; de un cultivo, sus ciclos como en Reportes (costo directo, y se dice); de otra cosa («diésel», «mano de
  obra», «deshierbe»), las líneas de Finanzas que la nombran o los trabajos y gastos que la dicen, y si no hay, que no hay; de un proveedor o una persona,
  sólo lo suyo; el riego y las aplicaciones de un cultivo, los de sus parcelas. Una parcela dicha a medias («Naranjo») pregunta cuál. Lo del rancho completo sólo cuando se pregunta por todo (`deTodo`). Lo vendido que no
  dice de qué cultivo es (casi todo, lo que tomó la bodega) se dice aparte: si no, el ajo parece puro costo. Fechas: también un día, del 1 al 15, de enero
  a marzo, desde octubre y los últimos tantos días. **Una
  consulta nueva se agrega a `C` y a `ORDEN`, con sus `pantallas` y su prueba, y usa la función que su pantalla ya
  tiene.** Las de ganado no están (Luis: «sin meternos tanto a la ganadería»). Recorridos: `dicho_navegador` (80) y `auditoria_cambio_de_anio` (19).
  **PEDIDO EN CORTO TAMBIÉN ES PREGUNTA (24 dic)**: «gastos del mes», «ventas de noviembre», «deudas», «nómina de esta semana», «dame…», «oye…», «a quién le
  debemos». Cada consulta dice en `nombra` con qué palabras se le pide a secas; `sinCortesia` quita el «oye», el «dame», el «quiero ver». **No es pregunta si trae
  algo que registrar**: una cantidad («gastos de gasolina 2500»), una lista con dos puntos, o más de doce palabras; ante la duda no lo es, porque contestar de más
  estorba y dejar de anotar algo se pierde. Y de deudas se contesta lo que se preguntó: «¿quién nos debe?» es lo de ellos, con nombres; «¿cuánto debemos?», lo
  nuestro; lo de la misma persona va sumado (`porNombre`).
  **SE CONTESTA LO QUE SE PREGUNTÓ (24 dic; se probaron unas noventa frases con lo del rancho).** Lo de la bodega (`C.bodega`) es lo que ella
  vendió, de la serie de «Mes por mes», y lo que se deben ella y el rancho, de `cuentaConElRancho`: nunca lo que le tomó al rancho ni las
  cuentas por cobrar. A «¿quién?» se contesta con nombres: a quién se le vendió (`aQuienSeVendio`), quién vino o de quién no hay registro
  (`h.gente.quienes`; de quien no checó no se dice que faltó), cuánto se le pagó a uno o a las cuadrillas (los pagos del flujo que llevan
  su nombre), quién hizo tal trabajo un día (`quienHizo`: «¿quién regó ayer?», «¿quiénes sacaron semilla el sábado?»). Lo de un día sirve para hoy, ayer, el lunes o el 3 de diciembre. De una cosa («renta», «diésel», «deshierbe») sin decir de
  cuándo, este mes y además lo del año. «La cosecha del chile» son los trabajos de ese momento del ciclo, no uno que se llame así.
  **UNO POR UNO SI ASÍ SE PREGUNTA (25 dic)**: «¿qué cultivo ha costado más?», «gastos por parcela», «por actividad» (`gastadoPor`): cada uno, de más a menos,
  luego la bodega y lo que no lo dice, y con lo general suma lo de Finanzas; antes contestaba lo de todo el rancho en el mes. **«Salió» es de dinero o de kilos
  según lo que sigue** («cuánto salió la reparación» / «cuánto chile salió de El 53»). «¿Cuánto dinero salió?» es el flujo (`C.flujo`), no la báscula. Al Sr
  Fulano, sólo lo suyo, también en kilos. «Mantenimiento» y «ganado» son los apartados de Finanzas; el aguinaldo, las vacaciones y la prima van por separado;
  «por transferencia» no es el nombre de una persona; y «¿quién trabajó ayer en la bodega?» son los de la bodega. Lo que se va a pagar el sábado es lo que
  falta de esta semana.
- **LA FACTURA EN LA CONVERSACIÓN (9 dic).** Un XML de CFDI adjunto en Mensajes se abre en el aparato (`leerPapel` con
  `textoArchivo`, sin IA) y viaja como `m.papel.lectura` (chat.js lo trata igual que la foto leída; `deQue:
  "archivo"`): sale la propuesta del gasto con total, proveedor, fecha y folio, y al confirmar queda el gasto con
  `uuid` y `tieneComprobanteFiscal` (`confirmarDelChat`). El mismo folio fiscal ya capturado NO se propone otra vez;
  nómina, complemento de pago, nota de crédito, venta emitida por un titular, sin timbre o en otra moneda: se dice qué
  es y no se propone gasto. **De un PDF no se saca el total** (se pide el XML). Recorrido: `dicho_navegador`. Lo que se guarda es
  lo mismo que por Importar documentos y por Papeles: ver «EL XML DE UNA FACTURA ENTRA POR TRES PUERTAS» en `importar.md`.
- **LOS MODELOS PIENSAN ANTES DE CONTESTAR (22 dic; `docs/IA-COSTOS.md`).** Haiku 5.5 y Sonnet 5.6 gastan en pensar del
  MISMO límite que en contestar: con un `maxSalida` justo la respuesta sale cortada. Cada función dice cuánto piensa
  (`ESFUERZO`) y lleva lugar de sobra; si sale cortada se DICE. El precio y el modelo viven en la función y en su espejo de
  la app (`PRECIOS` en `interpretacion.js` y `expediente.js`): se cambian juntos, con sus pruebas, y se vuelve a desplegar.
- **LO QUE CLAUDE LE DA A LUIS (`src/paquete.js`, `src/paqueteOperaciones.js`, `pantallas/LoDeClaude.jsx`; 24 dic; `docs/PAQUETES.md`).**
  Otra puerta de la MISMA operación: un texto que se pega y que sólo PROPONE. Lista cerrada de operaciones, cada una con la función
  de su pantalla. Reglas que no se rompen: el último renglón cuenta y suma (copiado a medias no mete nada); el identificador sale de
  lo que dice el renglón (pegarlo dos veces, o en dos teléfonos sin señal, es uno); lo que alguien ya capturó por su lado se dice y no
  entra solo; todo se dice ANTES con sus palabras y con las cuentas de antes y después; el hecho `paquete_metido` no lleva cantidades
  ni nombres (le llega a cualquiera que lea el historial): lo que se metió se dice con los registros (`loQueMetio`). Deshacerlo
  cancela el dinero con su motivo, respeta lo que alguien cambió después y lo dice. **Lo que enseñó la revisión del 24 dic:** cada registro
  se guarda UNA vez, al meter y al deshacer (`juntarOps`); lo que alguien canceló no revive por pegar el texto otra vez (dice quién y por
  qué); si la otra mitad ya estaba (el gasto de esa deuda, la salida por cobrar de ese pago) se pregunta si es el mismo y se LIGA
  (`mismo`); del cambio a una ficha el hecho guarda sólo ese dato, nunca lo que gana ni su PIN, y un identificador que trae un nombre
  escrito va en clave (`refDe`); no se deshace en un teléfono que no ha bajado todo; cancelar y reactivar salen en la bitácora.

**CUÁNTO FALTA PAGAR Y QUÉ SE HIZO EN LA SEMANA (25 dic; `src/consultas.js`).** «¿Cuánto falta de pagar?» es lo que falta de esta semana y lo que se
quedó sin pagar de las anteriores, con la lista de ¿Alcanza?; «…de la semana pasada», sólo lo de ella. «Falta POR pagar», sin decir de quién, es
todo lo que se debe. «¿Qué se hizo la semana pasada?» (o este mes, o en una parcela) junta los días por trabajo y lugar con `loHecho`: cuántos
días y cuántos fueron el día que más; lo pagado sin decir qué días se dice aparte.

**SI ALCANZA, CUÁNTO DINERO HAY Y QUÉ FALTA POR REGISTRAR (25 dic).** «¿Alcanza para la raya?» y «¿cuánto dinero hay?» (`src/siAlcanza.js`) son la pantalla
¿Alcanza?: los mismos saldos con su fecha (`saldosDeBolsas`) y la misma respuesta (`alcanzaPara`); sin saber el saldo, o con uno viejo, nunca contesta que
alcanza. «¿Qué falta por registrar?» y «¿qué me falta para pagar?» (`loQueFaltaRegistrar`, deLaRaya.js) dicen los mismos días y las mismas personas que Pagos
al personal antes de pagar (`loQueNoVa`); no lleva dinero y también se le contesta a quien lleva el día. «¿Cuántos trabajadores hay?» dice cuántos y quiénes.
**«SE LE debe a…» es lo que debe el rancho** (contestaba lo que la gente nos debe): a los proveedores, sus deudas; a la gente, su semana; sin decir a quién, todo.
«¿Quién trabajó en Rancho 1 esta semana?» (`quienesEnLugar`) son los de esa parcela con sus días, no la semana de todos. «¿Cuánto le falta a Fulano por pagar?», «¿cuánto le
presté?» y «¿cuándo empieza a pagar?» son SU préstamo (`suPrestamo`, deUnaPersona.js), con lo que se quedó; «¿cuánto falta por pagarLE a Fulano?», lo que se le debe a él.
**Lo comprado para el almacén se dice** al preguntar lo gastado en una cosa («¿cuánto se gastó en gasolina?»): el dinero ya salió —está en el flujo— y todavía no es gasto; se contestaba que nada.
Lo que se pregunta como de ahorita («¿quién anda en la bodega?», «¿quién no vino?») es de HOY (`deAhorita`): se le pone el día y se contesta igual.

**DEL AGUINALDO SE CONTESTA CON SU HOJA (25 dic; `C.aguinaldo`).** «¿Cuánto se debe?», «¿ya se pagó?», «¿a quién le falta?» y «¿cuánto le toca a X?» salen de
la hoja de todos (`aguinaldoEn`, la de Pagos al personal → Prestaciones): lo pagado, lo que falta, lo que trae la hoja de la semana sin registrar y a quién
nadie le ha dicho cuánto. Contestaba con las deudas del rancho. Lo que se genera en el costo es de «gasto», y lo pagado en otras fechas, de «pagado».

**SE CONTESTA LO QUE SE PREGUNTÓ, Y LO QUE NO SE TOMÓ EN CUENTA SE DICE (25 dic).** «¿Qué se regó ayer?» o «esta semana» es lo de esas fechas (`regadoEn`), no
el último riego de cada parcela. «¿Cuánto LE debemos a X?», de quien trabaja aquí, es lo que le falta recibir de su semana (`semanaDePago`), y aparte lo que
él debe. De un producto en la bodega se da la venta de todos diciendo que es de todos, y dónde se ve la de ése. «¿Quién faltó esta semana?» sale de la semana de
cada quien (`quienesEnVariosDias`): las faltas dichas, de quién no hay nada (no se dice que faltó: no se sabe), a quién le faltan sus entradas y salidas, los
permisos, y los días que nadie registró. Lo que se nombra y no se puede tomar en cuenta se dice: «gastó Fulano» (`quienDicho`: lo registrado no dice quién hizo
cada gasto; una parcela, un cultivo o la empresa no son nadie), un producto que no se vende, una deuda que no hay. «¿A cuánto se vendió?» es el precio por kilo de cada clase (`aCuantoSeVendio`), no el total. «Debemos fertilizar» es lo que toca hacer (`TOCA_HACER`), no una deuda.
«¿Cuándo?» se contesta con una fecha (`ultimaVez` lo pagado a la gente, `cuandoFue` una cosa); «el kilo», con el costo por kilo de Para decidir (`porKiloDe`); «por hectárea», con sus hectáreas.
Un trabajo se dice también con su verbo («sembrar» busca «siembra»; «sacar estacas», las dos: `seBusca`), y la cosa puede ir antes («cuánto diésel se ha gastado»). Los kilos y la
lluvia son de las fechas que se digan. Lo que le deben a la bodega son sus notas a crédito (`cuentasPorCobrar`), no los préstamos del personal.
**LO DE UNA SOLA PERSONA (`src/deUnaPersona.js`, 25 dic).** «¿Cuánto le toca a Fulano?» es la cuenta de Pagos al personal (`semanaDePago`: lo que le toca, lo entregado, su abono y lo que
falta) y sólo la contesta a quien ve esa pantalla; «¿qué hizo?», «¿vino?», de `trabajosDe` y de los estados de su día. De quien no hay nada no se dice que faltó. Si a dos les queda el
nombre, se pregunta cuál. `contestar` escoge esta consulta si se nombra a alguien del personal, aunque otra también la entienda («¿cuánto ha ganado Fulano?» no es el resultado del rancho). Un
mes se cuenta semana por semana (`diasDeCadaQuien`): `semanaDePago` toma la raya entera, y la que queda a caballo dejaba fuera sus primeros días.


También su fecha de ingreso («¿desde cuándo trabaja?»), sus días de vacaciones (`data.prestaciones`, lo mismo que Pagos al personal; sólo a quien ve los pagos) y a qué
hora checó (`jornadasDe`). De quien trabaja aquí y no debe nada se dice eso, no lo de otros. Un registro («vacaciones de Fulano del 21 al 23») no es una pregunta.
Al decir lo que le toca se dice también lo que debe y en qué quedó (`acuerdoDe`), sin descontarlo.
**LO QUE SE PREGUNTA EL SÁBADO (`src/deLaRaya.js`, 25 dic).** «¿A quién le falta pagarle?» son los nombres con lo que les falta, de `semanaDePago`; lo que falta registrar se dice aparte,
con los sueldos: todavía no se le debe a nadie. «¿Cuánto efectivo necesito para la raya?» y «¿cuánto hay que transferir?» parten lo que falta (`loQueFaltaDeLaSemana`) como lo
parte «Pagar a todos»: por transferencia, lo de la semana pasada; lo demás, en efectivo. De quien no hay nada registrado en toda la semana se dice que su sueldo va contado y
cuánto es. «¿Cuánto es de raya?», sin decir de cuándo, es la de esta semana. Lo contesta `C.pagado`, sólo a quien ve los pagos.
**En presente es la raya que VIENE** (`delPagoQueViene`; 25 dic, víspera de la primera raya pagada en la app: «¿cuánto le toca a Fulano el sábado?» contestaba lo ganado el sábado
PASADO, un día; y en sábado, «hoy», que no le tocaba nada). «¿Cuánto le pago?», «le toca», «le doy», «va a cobrar», con «el sábado», «mañana» u «hoy» en día de pago, son su semana; «¿ya
le pagué ayer?», la semana de ese día. «Pagó», con acento, «se le pago» y lo que lleva fecha de antes son lo que ya se dio (el acento se pierde en `normalP`: se mira la frase como se
escribió). «¿A quién ya le pagué?», «¿a quién se le transfiere?» y «¿a cada quien?» contestan con nombres; «¿cuánto le transfiero a Fulano?», lo suyo; «¿a quién le descuento?», quién debe y
en qué quedó, sin descontar nada.

**LAS FECHAS, DICHAS COMO SEA (`src/fechasClaras.js`, 25 dic).** «Del 1 al 15», «el 23», «la quincena pasada», «hace 8 días» (hoy hace una semana), «la semana antepasada», «el fin de
semana», «en Navidad» no se entendían y se contestaba lo de TODO el mes; «desde el lunes», sólo lo del lunes. `conFechasClaras` las pone con su día y su mes antes de escoger consulta y antes
de contestar: se arregla una vez y sirve para todas. Un número es un día sólo si no puede ser otra cosa: «en el 4», «¿cuánto lleva el 4?» y «Rancho 4 de enero a marzo» son la parcela. Un
día por su número es el más reciente que ya pasó; si se habla de lo que viene («hay que pagar el 31»), el que sigue. **Una consulta no lleva su propia lista de fechas**: pregunta
`periodoDicho(frase, hoy).deFabrica` (nadie dijo de cuándo) y, si es de cuándo fue algo, `preguntaCuando`. El riego, lo aplicado, lo prestado, las vacaciones y lo hecho en una parcela no les
hacían caso. `cada_consulta_contesta_de_las_fechas_que_se_dicen` cruza todas las consultas con todas las maneras de decir la fecha: una consulta nueva se agrega ahí.
**De un cultivo**, quién trabajó y qué se hizo es lo de ese cultivo (`esDelCultivo`: de cuál es cada trabajo lo dice la cuenta por ciclo); de uno que aquí no se ha sembrado se dice eso.

**UN CICLO SE PREGUNTA POR SU NOMBRE (`src/deQueCiclo.js`, 25 dic).** «El ajo 2025-2026», «25-26» o «el chile 2026» (el año pegado al cultivo) son el ciclo que así se llama en
las pantallas, no esas fechas; «el chile en 2026» sí es el año. `deQueHabla` lo devuelve en `ciclos` y `esDe` filtra por él: toda cuenta de un cultivo o una parcela pasa por
ahí, así que una consulta nueva lo respeta sola si usa `deQueHabla(frase, data, hoy)` y `cuando`. «Este ciclo» es el más nuevo de ese cultivo o el último que se trabajó en
esa parcela; de todo el rancho, los que siguen en proceso, cada uno con su cuenta. Lo capturado no trae su ciclo: se busca por su renglón (`suelto`). Uno que no existe se
dice con los que hay (`noHay`), nunca se contesta con otras fechas. Un trabajo o un gasto de un cultivo, sin decir fechas, también va ciclo por ciclo.

**LO QUE SE PREGUNTÓ Y NO TODO LO DEMÁS (25 dic).** «¿Cuánto EFECTIVO salió?» y «¿cuánto transferimos?» salen de cada movimiento (`loQueSeMovioEn`), con lo que no dice con
qué se pagó aparte; «flujo de efectivo» es todo el dinero. «¿Qué vende más la bodega?» y «¿cuánto ajo vendió?», del detalle por producto (`delProducto`).
Lo sembrado de un año o de un ciclo que ya pasó son las parcelas donde estuvo (`loDeAntes`), no lo que hay en la tierra; y la última lluvia, su día.

Una palabra corta se busca entera (`comoPalabra`: «gas» encontraba el ganado y los «gastos»). «¿Qué hicieron las cuadrillas?» es lo de ellas (`loTrabajado` con
`cuadrillas`) y, si la raya no dice qué hicieron, se dice. «¿Quién nos debe?» trae también, en su renglón, lo que le deben a la bodega, sólo a quien la puede ver.
«¿Cuánto dio la bodega?» y «¿cuánto le hemos prestado a la bodega?» son el dinero entre ella y el rancho (`conLaBodega`), no los kilos ni lo del personal; con el producto
dicho («cuánto ajo le mandamos») no. «¿Qué se ha hecho en Rancho 4?», sin fechas, es lo de su último ciclo; y el riego de todo el rancho empieza por lo que tiene algo sembrado.
«¿Qué cultivo dejó más?» va ciclo por ciclo (`loQueDejoCada`): sin ventas a su nombre o sin costo no se dice cuánto quedó.

**SI YA SE PAGÓ, LO ABONADO CON COSECHA Y LO DE LA BODEGA (25 dic).** «¿Ya se pagó?» y «¿ya le pagué a Fulano?» son de ESTA semana (`semanaDePago`): si ya, si falta o si fue una
parte. A quien se le paga con cosecha se le dice lo abonado así (`abonadoEn`); en el flujo no está porque no es dinero. «¿Cuánto nos han prestado?» es lo que nos dieron en dinero, no lo del
personal. De la bodega hay cuatro cosas distintas: lo que ella vendió, gastó, compró o les debe a sus proveedores (sus libros, `deSusLibros`); lo que le TOMÓ al rancho, que es lo mismo que el
rancho le vendió (`loQueLeTomo`); el dinero que va y viene (`entreLaBodegaYElRancho`); y lo que el rancho trabajó EN ella (`C.gasto`). Preguntando por lo vendido de un producto, lo del rancho y
aparte lo de la bodega (`tambienEnLaBodega`), sólo a quien la puede ver. **Los kilos que un libro trae sin importe nunca se juntan con el dinero** (`pesosYKilos`).

**EL NOMBRE QUE SE DIJO, ENTERO (25 dic).** De alguien que no está registrado no se contesta lo de otro que sólo comparte el apellido (`esOtraPersona`, en `aQuien` y en `quienDelPersonal`); si dos se
parecen igual a lo dicho, no se escoge a uno. Un cliente o un proveedor de la bodega se busca por su nombre (`conLaBodegaDe`, `leComproA`) sólo para quien la puede ver.

**LO SEMBRADO Y CUÁNDO SE HIZO UN TRABAJO (`src/deLoSembrado.js`, 25 dic).** «¿Qué hay sembrado?», «¿dónde hay ajo?», «¿cuántas hectáreas?», «¿qué hay en
Rancho 4?» y «¿cuándo se sembró?» salen de `enLaTierra`, `hectareasDe` y `sembradoEl` (lo mismo que los inicios y Parcelas); lo que la raya trae sembrado y falta poner en
el Calendario se dice aparte. «¿Cuándo se deshierbó Don José 2?» busca el trabajo por cómo empieza su nombre entre los registrados (`loHecho`, también lo pintado
sin horas); «cosechar» tiene un nombre en cada cultivo y sale de su momento. Las dos van casi al final de `ORDEN`: el riego, una aplicación o un pago los contesta su
consulta. Sin un cultivo, una parcela o un trabajo que se reconozca, no se contesta («¿qué hay de nuevo?», «¿cuándo es la fiesta?»). Quién está de vacaciones,
`quienDeVacaciones`: si hoy no hay nadie, dice cuándo fueron las últimas registradas.
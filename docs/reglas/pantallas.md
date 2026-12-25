# Reglas: Menú, inicio, tutoriales, facilidad de captura, teléfono angosto, impresos y gráficas

Parte de `CLAUDE.md`. Léela completa antes de tocar algo de esta área; una regla nueva del área se escribe aquí.

- **UNA FECHA SE DICE IGUAL EN TODA LA APP (24 dic).** Unas pantallas decían «24 dic 2026» y otras la enseñaban como se
  guarda, «2026-12-24» (la semana de Pagos al personal, Finanzas, recibos, vales, préstamos: 270 lugares). Se guarda en
  crudo y se DICE con `fechaDicha` (también una marca de tiempo: da el día del rancho), `periodoCorto` para un tramo
  («del 21 al 27 dic 2026»: ya trae su «del» o su «el»), `mesEnPalabras` para un mes y `fechaCompleta` en un documento
  que se firma. No se tocan llaves, identificadores, nombres de archivo, valores de un campo, el archivo de CONTPAQi ni
  lo que se le escribe a la IA. **El dinero de un aviso o de una explicación va con `fmt`**: «quedan $300», no «quedan
  300». Lo vigila `src/fechasDichas.test.js`, y `recorrido_navegador.py` lo revisa ya pintado en todos los perfiles.
- **UNA LISTA QUE SE CORTA LO DICE (24 dic).** El título contaba 45, abajo había 30 y lo que faltaba no existía para quien la
  leía («Costo por cultivo» decía «todo lo registrado» y enseñaba los ocho más grandes). Después de `lista.slice(0, N).map(…)`
  va `<YMas n={lista.length} de={N} />`; `<GraficaBarras … suma>` dice además cuánto suman los que no cupieron (dinero, kilos,
  cajas; un rendimiento por hectárea no se suma). Lo vigila `src/listasCortadas.test.js`, con el mismo número en los dos lados.
- **LO ÚLTIMO QUE SE HIZO ES UNA SOLA LISTA (`loHecho`, `porPersona.js`; 25 dic).** «Últimas actividades» de los inicios y Personal →
  Actividades: un renglón por día, lugar y actividad, con cuántas personas (o quiénes). Trae lo de la app, lo de la raya
  (`ultimasActividades`) **y lo que está en la tabla del día y todavía no tiene su entrada y su salida**, que se dice («todavía sin sus
  horas») y no lleva dinero; lo pintado para mañana no se ha hecho, y en el inicio lo de hoy sin horas lo dice «El trabajo de hoy». Antes el inicio acababa el martes con nueve personas puestas el
  miércoles, y Personal decía «sin actividades registradas» con todo el año adentro, porque sólo leía lo tecleado a mano.
- **Cuántos hay se dice con `cuantos(n, "día", "días")` (`calculos.js`)**: «1 día», «1,514 pagos»; no «1 días» ni «3342 movimiento(s)». Y una frase entera, con `enPlural` (25 dic; había trescientas
  escritas con paréntesis): `enPlural(`${n} foto(s) no se [pudo|pudieron] leer`)`. Dice la forma que va con el número que lleva antes
  —o con el que sigue, si el verbo va por delante, o con el que se le dé—; no cuentan el dinero ni lo que va entre paréntesis o entre
  comillas («1 bono (Cosecha 2026)» es uno). Lo cuida `src/plurales.test.js`: ninguna frase con sus dos formas fuera de `enPlural`.
- **Nada se decide por las palabras de un aviso (25 dic).** Si un documento «ya estaba» se decidía buscando «no se pudo» en sus avisos, y
  dependía de cómo estuviera redactado. Lo que una persona tiene que decir se apunta aparte (`porDecir`, `importacion.js`): el aviso es
  para leerse y su redacción puede cambiar sin cambiar la cuenta.
- **`src/porExplicar.js`** (`<LoQueFaltaExplicar>`, tarjeta `explicar` del inicio del administrador): lo pendiente de
  varias pantallas junto, con dónde se resuelve. No cambia números. `auditoria_explicar` (8).
- **`src/tutoriales.js` + `<TutorialDePantalla>`: TUTORIALES (Luis, 8 dic).** `TUTORIALES[pantalla]` con versión,
  pasos y `cambios[v]` (la novedad). Lo visto va en las preferencias de la persona (`vistos`, se JUNTA entre aparatos y
  no le pone hora al acomodo). `opinion_proceso` = ¿ayudó o estorbó? (evento). `INTERRUPTORES` = la regla de AJUSTES
  para regresar un proceso a como estaba (`proc_*`). **Cuando cambies un proceso que tiene tutorial, sube su versión,
  escribe su novedad en `cambios` y, si es un cambio grande, ponle interruptor.** `auditoria_tutoriales` (19).
  **Toda pantalla del menú tiene el suyo (hay prueba): una pantalla nueva se da de alta también en `TUTORIALES`.** En una
  captura por pasos va `compacto: true`: la primera vez se OFRECE en un renglón resaltado y no se abre solo (el cuadro
  abierto empujaba «Continuar» fuera de la pantalla; lo mide `facilidad`). No cites en un paso el texto exacto de un
  botón de dinero («Pagar», «Volver»): los recorridos lo confunden con el botón.
- **LO QUE CONTESTA UN BOTÓN SE TIENE QUE VER (`useDicho`, piezas.jsx; 25 dic).** En la tabla del día, con veintidós renglones, lo que contestaban los botones
  de abajo («Copiar lo del miércoles», «Repetir en 11–15…») salía arriba, dos mil pixeles fuera de la vista: parecía que el botón no servía. Si el renglón que
  lo enseña no se ve, lo mismo sale en el aviso de la app. En una pantalla larga nueva: `const [dice, setDice, donde] = useDicho()` y `ref={donde}`.
- **POR QUÉ FALLÓ, EN PALABRAS (`src/porQue.js`; 25 dic).** El navegador lo dice en inglés y cada uno a su modo («Failed to fetch», «Load failed»), y sin señal eso salía
  hasta en el inicio. Un aviso nunca enseña `e.message`: lleva `porQue(e)` («no hay señal, o está muy débil», «tardó demasiado», «el teléfono no le dio permiso»). Lo que
  ya viene en palabras se queda y lo que no se conoce no se esconde. `porQue.test.js` revisa todas las pantallas.
- **`src/avisar.js`: LA APP AVISA Y PREGUNTA DENTRO DE LA APP (8 dic).** Ya no hay `alert`, `confirm` ni `prompt` en
  ninguna pantalla (hay prueba). `avisar(texto)` lo dice arriba sin detener nada (`<AvisosDeLaApp>`; lo largo se queda
  hasta su ✕). `await preguntar(texto)` da sí/no y `await pedirTexto(texto, defecto)` da el texto o `null` si se
  arrepintió (`<DialogosDeLaApp>`): **las dos se ESPERAN**, así que la función que las usa es `async` y quien use lo
  que esa función regresa también espera (`if (await cancelar(...))`). Sin cuadro que la pinte, la respuesta es «no».
  En los recorridos, `pruebas/apoyo/dialogos.py` (`_preguntas.conectar(pg, manejador)`) las contesta con el mismo
  manejador de `pg.on("dialog")`; `pruebas/dialogos_navegador.py` (12) usa los cuadros de verdad.
- **Las imágenes de las ayudas: UNA POR PASO** (`python3 pruebas/tutoriales_fotos.py [pantalla…]`, con `npx vite --port
  5173`). Qué se resalta en cada paso está en `pruebas/tutoriales_pasos.py` (`PASOS`, en el mismo orden que
  `tutoriales.js`; `PREPARA` = lo que se hace antes en la app para que no salga vacía; datos de EJEMPLO). Deja
  `public/tutoriales/<pantalla>-<paso>.jpg` y `src/tutorialesFotos.js` (no se edita a mano; hay prueba de que no falte
  ni sobre ninguna). **Si cambias una pantalla o los pasos de su ayuda, vuelve a correrla para esa pantalla**: si ya no
  encuentra lo que un paso resalta, lo dice y falla. Un paso puede ir sin imagen (`None`).
- **LO QUE VA PEGADO ARRIBA, Y EL TELÉFONO ANGOSTO (Luis, 14 dic, con video de su teléfono: «una quinta parte de la
  pantalla inutilizable… el encabezado tapa los menús»).** `.screen` tiene su propio desborde y NO se desliza (se
  desliza la ventana): lo que vive DENTRO de `.screen` no se pega a la ventana, y un `top` distinto de cero ahí lo
  EMPUJA hacia abajo (tapa lo que sigue y deja un hueco arriba). **No le pongas `top` a `.top-bar` ni a nada dentro de
  `.screen`.** Pegado arriba sólo va lo que está FUERA, en este orden: `<BarraDeLaApp>` y `<FranjaDeVista>` (después de
  la barra: al revés dejaba su hueco). Las pestañas de la familia ya no existen (17 dic). Cambiar de pantalla empieza ARRIBA (`useLayoutEffect` sobre `page`; una
  pantalla que abre su formulario lo trae a la vista en su propio efecto, que corre después: `.ancla-de-forma`). **Su teléfono mide unos 309 puntos de
  ancho** (letra del sistema grande), no 390: `instalar_navegador.py` (32) y `vista_navegador.py` (43) ya traen un
  teléfono instalado de ese ancho que mide dónde cae cada pieza. Una pieza nueva pegada arriba se mide ahí.
- **BARRIDO DE TODAS LAS PANTALLAS EN EL TELÉFONO ANGOSTO (Luis, 22 dic: «revisa todo buscando errores y glitches… en todas»).** A 309 puntos,
  cada pantalla y cada parte de cada perfil. Lo que salió y no se rompe: **dos fechas lado a lado no caben** (una fecha pide 150 px y, si no
  caben las dos, la segunda baja: regla general en `estilos.js`, no hay que tocar cada pantalla); **el título y sus botones no se salen**
  (`.top-bar` deja bajar lo que no cabe); **un nombre no se corta en una línea con puntos** (`.li-title` toma hasta tres renglones; el pase
  de lista pone el nombre en su renglón, arriba de los siete días: a 309 quedaba sólo la inicial); `.flex-b` lleva separación; sin hectáreas
  no hay aviso de «costo por hectárea» (salía «$∞/ha»); **el flotante de Mensajes se guarda al deslizar hacia abajo** y regresa al deslizar
  hacia arriba (`<FlotanteDeMensajes>`: fijo tapaba importes y botones de la orilla). Lo mide `ancho_navegador.py` (18): ninguna pantalla ni
  sus partes se deslizan de lado a 309. **Una pantalla nueva se agrega a su lista `PAGINAS`.**
- **La ayuda es un «?» junto al título (Luis, 15 dic: «más integrado» y «menos espacio»).** `<TutorialDePantalla>` ya no
  ocupa un renglón: le pone un lugar al lado del `h2` de `.top-bar` (lo repone si la pantalla lo vuelve a armar) y
  pinta ahí el botón con `createPortal`; la primera vez va resaltado. Su nombre para lectores y recorridos sigue siendo
  «Cómo se hace». Una pantalla sin ese título conserva un renglón con sólo el «?». **El título de una pantalla es un
  `h2` dentro de `.top-bar`**: así encuentra su lugar.
- Qué hacen otros programas agrícolas y qué se trajo de ellos: `docs/OTROS-PROGRAMAS.md`.
- **`src/menu.js`**: encontrar las cosas. Cada pantalla tiene UN nombre y UN
  grupo (`FUNCIONES`, `GRUPOS`), cada perfil ve sólo las suyas (`PANTALLAS_DE`),
  y cada persona ancla su inicio y escoge su barra de abajo. Se guarda por
  persona en `LLAVES.menu` y, si entró con cuenta, en su renglón de la tabla
  `preferencias` (hoja 34: cada quien lee y escribe sólo el suyo); entre dos
  aparatos gana el acomodo más reciente (`mezclarPrefs`). No hay grupo "Hoy":
  lo de hoy no es lo mismo para el contador que para el capataz. Cada
  administrador dice a qué se dedica más (`ENFOQUES`) y eso cambia con qué abre
  y el orden de su menú — **nunca lo que puede hacer**. Esconder un grupo
  tampoco quita permiso. El inicio ya NO lleva una
  cuadrícula de tarjetas: lleva `<AccesosInicio/>`. **Una pantalla nueva se da
  de alta en `menu.js`** o nadie la encuentra; la prueba compara contra `App.jsx`.
  La app acomoda, no decide: lo que la persona ancló no lo mueve el uso.
- **FAMILIAS DE PANTALLAS (Luis, 28 nov): las mismas 67 funciones, menos dispersas.** `FAMILIAS` (`menu.js`) junta
  pantallas hermanas (Almacén = Inventario · Entregas · Conteo y mermas; Ajo en bodega = Corrida · Estibas · Ajo
  terminado…). **No se fusionó ningún componente**: páginas, rutas y permisos son los de siempre. El menú enseña una
  entrada por familia (`menuAgrupado`; en «Acomodar» sigue saliendo cada pantalla) y arriba de la página sale una tira
  de pestañas con las hermanas que ese perfil puede abrir (`pestanasDe`, `<PestanasDeFamilia>`; con una sola no sale).
  Una pantalla nueva va en `FUNCIONES` y, si tiene hermanas, en su familia (misma familia = mismo grupo; hay prueba).
  **YA NO HAY PESTAÑAS ARRIBA DE LAS PANTALLAS (Luis, 17 dic: «son 10 pantallas dentro de cada una… mejor que estén
  separadas y bien direccionadas… son subcategorías y no pantallas»).** La familia ahora es una SECCIÓN del menú:
  `menuPorSecciones` da, por grupo, cada sección con su título y debajo CADA pantalla con su renglón (nombre y lo que
  hace); Menú → grupo → pantalla. Lo mismo la columna de la computadora (`.lat-st`). `<PestanasDeFamilia>` y los
  botoncitos de «lo que hay dentro» (`mn-dentro`) se quitaron; `pestanasDe` y `menuAgrupado` quedan sólo para pruebas.
  Como cada pantalla se ve sola, su nombre tiene que decir qué es: se renombraron las vagas (Ingresos y gastos, Por
  cobrar, Clientes y precios, Deudas y créditos, Fichas del personal, Préstamos y actividades, Ranchos y parcelas), con
  el mismo título arriba de la pantalla y en su ayuda.
  **Lo demás de la navegación (Luis, 17 dic: «haz lo mejor por la navegabilidad, intuitividad y cohesión»; salió de una
  investigación de otros programas agrícolas y de las guías de Google, Apple y NN/g):**
  - **La página de cada parcela** (`src/laParcela.js` puro; en `PanelParcelas`, que en el menú se llama «Parcelas»; el
    catálogo es «Alta de ranchos y parcelas»): junta lo sembrado hoy, lo que se ha hecho (trabajo, aplicaciones, riegos,
    revisiones y notas, filtrable), el costo del ciclo (sólo a quien ve dinero) y «Registrar en esta parcela», que abre la
    captura de siempre con la parcela YA puesta (`navParam.parcelaId` → `parcelaInicial` en Aplicaciones, Registrar
    actividad y Riego). Desde el mapa: «Ver todo de esta parcela». No calcula nada nuevo y no escribe. `parcela` (10).
    **La gente que está en la tabla del día sale en su parcela aunque le falten sus horas (25 dic, `pintadoSinHoras` en `porPersona.js`)**: sin
    entrada y salida no hay costo, y la lista decía que lo último era de hace un mes. Ahí se dice cuántos son y qué falta. El trabajo de varios dice
    CUÁNTOS fueron, nunca el nombre del primero con el dinero de todos; cada persona cuenta una vez.
  - **«+ Registrar»** en medio de la barra de abajo (`REGISTRAR`, `paraRegistrar` en `menu.js`): todo lo que esa persona
    puede registrar, dicho como se dice; cada renglón abre la captura de siempre. Con él, a la barra le caben DOS accesos
    además de Inicio y Menú (`topeBarra`). **Una captura nueva se agrega a `REGISTRAR`.**
  - **El día sin pestañas**: abre en una columna de tarjetas (el trabajo de hoy por cortes, el plan, la jornada, el
    clima, lo que se acaba); cada una abre su herramienta a toda la pantalla, «‹» regresa, y las otras quedan abajo a un
    toque. `abrirEn` sigue llegando directo a una.
  - **Punto de venta**: arriba sólo Vender, Caja y Ventas; lo demás en «Más ▾», con su nombre y lo que hace (`QUE_ES`).
  - **Pagos al personal**: arriba Planta, Cuadrillas y Asistencia; lo demás en «Más ▾». Pieza común `<PestanasConMas>`
    (`piezas.jsx`): **una pantalla nueva con más de tres partes la usa**. En los recorridos, `tab()` busca en «Más» lo que
    no está arriba (`.tab-pill.mas` → `.mas-op`).
- **MENOS PANTALLAS QUE HACEN LO MISMO (Luis, 17 dic: «hay demasiadas pantallas una dentro de otra y muchas hacen
  exactamente lo mismo»).** `RETIRADAS` (`menu.js`) dice a dónde se fue lo que hacía cada pantalla retirada: Registro de
  varios y Equipos de trabajo → El día (la tabla por cortes: ES el camino para registrar el día), Asistencia → Pase de
  lista, Resumen y Semana → ¿Cómo vamos?, Operación → Estado de parcelas, Caja de la bodega → Punto de venta.
  `destinoDe(rol, id)`: sólo se retira para quien puede abrir el destino (Dirección y Finanzas conservan la Caja de la
  bodega). Ya no salen en menú, pestañas, buscador, barra ni inicio; lo anclado pasa al destino. **No se borró ningún
  dato** y su código sigue (los recorridos las abren con `__agroIr`); borrarlo es otra etapa. ¿Cómo vamos? (`ComoVamos`
  en `App.jsx`) pinta una debajo de otra las partes que cada perfil ya veía (`PARTES_DE_COMO_VAMOS`, con prueba: al
  agrónomo no le sale el pago estimado del personal); Estado de parcelas lleva arriba lo de Operación (`incrustado`).
  El cajón viejo `AdminMasFunciones` (nadie llegaba) se borró. **Antes de agregar una pantalla nueva, busca si ya hay una
  que lo hace.**
- **Tableta y computadora** (`usePantallaAncha`, 900 px o más): la barra de abajo se vuelve columna izquierda con el
  menú completo (`<MenuLateral>`, sólo existe en pantalla ancha) y las tarjetas se acomodan en columnas (CSS con
  `:has(> .card + .card + .card)`; una tarjeta con tabla o seguida de texto ocupa todo el ancho; `.card.ancha` lo
  fuerza). De 600 a 899 px (tableta de pie) es el teléfono a todo lo ancho con tarjetas en dos columnas. Los
  recorridos corren a 390 px; lo ancho tiene el suyo: `pruebas/ancho_navegador.py` (computadora, tableta acostada y de pie,
  teléfono; que nada se salga de lo ancho). **La barra de fábrica no gasta dos botones en la misma familia** (hay prueba).
  La franja de arriba dice «se reintenta solo» cuando la última pasada de la cola no tuvo respuesta (`reintentando`).
- **QUE SEA FÁCIL CAPTURAR (Luis, 28 nov: «ver que sea realmente fácil ingresar lo que sea»).** Se mide como persona en
  `pruebas/facilidad_navegador.py` (44): cuántos toques cuesta registrar una actividad (cinco el encargado, cuatro el
  trabajador) y que **ninguno pida deslizar ni esté tapado** (`tocar()` falla si lo que se toca no está a la vista).
  Reglas que salieron de ahí y no se rompen: en los pasos de captura (`.reg-step`) el botón de seguir va FIJO abajo y el
  flotante de Mensajes se quita; todo `input type="number"` abre el teclado de números y al tocarlo se selecciona lo
  que traía (un solo `focusin` al arrancar: no hace falta ponerle `inputMode` a cada campo); regresar, pestañas y
  botones chicos miden al menos 40 px; una lista para escoger con más de ocho opciones trae buscador
  (`<BuscarEnLista>`, `coincide` en `src/facilidad.js`: sin acentos ni orden); de una parcela sólo se dice lo que se
  sabe (`subDeParcela`: rancho · cultivo · hectáreas; con los datos de arranque salía «undefined · undefined ha»). En un `<select>` de parcelas se usa `rotuloDeParcela(p, data.ranchos)`, nunca `{p.nombre} — {p.cultivo}` (dejaba la raya colgando). Un formulario de captura que no va por pasos lleva la clase `captura` en su tarjeta: quita el flotante para que no tape el botón.
  **«Igual que la última vez»** (`ultimaDe`, `<IgualQueLaUltima>`): un toque llena parcela y actividad con lo último de
  ESA persona (no lo cancelado, no una parcela que ya no existe); sólo llena, todavía se revisa y se confirma. Las horas
  de siempre van de un toque (`HORAS_RAPIDAS`); la barra sigue.
  **Una pantalla nueva de captura por pasos usa `.reg-step` y una lista larga usa `<BuscarEnLista>`.** También están
  medidos (5 dic) la salida de caja (seis toques), el pago de la semana (dos), el gasto de Finanzas (tres en su
  formulario) y la compra de un insumo (cinco). De ahí: **lo que falta y lo que quedó guardado se dicen EN LA PANTALLA**
  (`role="alert"` / `role="status"`), no con `alert()` — quedan unas 170 ventanas del navegador en pantallas viejas: no
  agregues más, y al tocar una pantalla cambia las suyas. Como el botón de guardar va FIJO abajo (`.captura >
  .btn-accent:last-child`), el aviso de lo que falta va en el PIE FIJO, pegado arriba del botón (`<div
  className="captura-pie">` con el aviso y el botón, último hijo de la tarjeta): suelto en la forma queda fuera de la
  pantalla, y traerlo con `scrollIntoView` esconde los primeros campos (se probó y falló el recorrido). **Un botón
  secundario nunca va justo arriba del de guardar: queda tapado** (así estaba «Adjuntar comprobante»; ahora va en el
  encabezado de la tarjeta). Falta medir así la entrega del almacén desde el inicio; ver `docs/ESTADO.json`.
- **PARA ARRANCAR (Luis, 29 nov: «dale a todo»).** `queFalta` y `proponerPines` (`src/arranque.js`) + Arranque → «Qué
  falta» (`<QueFaltaParaArrancar>`): dice CON NOMBRE qué parcela no tiene hectáreas o cultivo (una con ciclo ya lo dice)
  y qué persona no tiene PIN, fecha de ingreso o sueldo, y deja llenarlo ahí de una sentada. El PIN se PROPONE (cuatro
  números, sin repetir ni adivinables) y sólo se guarda cuando la persona lo dice, pasando por `revisarAlta`; la hoja
  para imprimir trae sólo los de esa sentada y se borra al salir. **`src/hoy.js`** (`hoyEnElRancho`, tarjeta «Hoy en el
  rancho» del inicio de Dirección): JUNTA lo registrado hoy (quién checó, trabajo por parcela, gastos, ventas,
  aplicaciones, incidencias); de quien no checó dice «sin registro de entrada», nunca «no vino» (hay prueba), y lo que
  no hay es «nada registrado», no un cero. **Deshacer lo recién capturado** (`seDeshace`, `deshecha` en `facilidad.js`,
  `<DeshacerReciente>`): cinco minutos, sólo la sesión que la guardó en ese teléfono, sólo una actividad sin insumos,
  máquina ni cosecha; no borra: queda `rechazado` con `deshecha` y su porqué, y va a la bitácora. Recorrido:
  `pruebas/arrancar_navegador.py` (15).
- **EL PRIMER DÍA, SIN PREPARAR NADA (Luis, 4 dic: «yo no tengo los datos; los que deberían usarla son mis hermanos»;
  `docs/PRIMER-DIA.md`).** La pregunta ya no es qué falta llenar sino si cada hermano puede empezar HOY con lo que hay.
  Se mide con la base sembrada como estaba producción ese día (23 personas sin PIN, 22 parcelas sin datos, nada
  capturado): `pruebas/auditoria_primer_dia_navegador.py` (49) cuenta los toques del primer día (28; eran 78) y del
  segundo (4), y **falla si suben**. Lo que salió de ahí y no se rompe:
  - **«Para empezar»** (`paraEmpezar` en `arranque.js`, `<ParaEmpezar>` en el inicio del administrador): mientras no haya
    NINGÚN día de trabajo registrado (asignación, destajo, cuadrilla o actividad; una marca sola no cuenta) dice por dónde
    empezar, y lo primero es lo de hoy, sin pedir nada antes. Se apaga solo. Lleva a una pestaña concreta con `irCon(página,
    { tab })` (`abrirEn` en El día y en Arranque).
  - **La tabla por cortes sirve sin checador**: «Poner a toda la gente» y «quitar» (lo agregado a mano vive en
    `AGREGADOS_A_MANO`, no es un dato); los toques EN GRUPO pintan a todos los de la tabla (`paraPintarEnGrupo`: checó, está
    en lista, se agregó a mano o ya está pintado; no quien sólo tiene celdas borradas), también «copiar lo de ayer»;
    **un toque nunca se queda callado**: si no pintó, dice por qué. El porqué de las marcas a mano se PROPONE con el de la
    última vez (`ultimoMotivoDeMarcas`), no se teclea a diario.
  - **La salida no se pone a medio día sin que alguien lo diga** (`marcasPorLoPintado({ terminoElDia })`,
    `hayQuePreguntarSiTermino`): antes bastaba que acabara el último corte PINTADO, y poner las marcas a las 10:30 dejaba a
    todos con salida a las 10 (lo de la tarde ya no contaba, sin avisar). Mientras no acabe el último corte del DÍA se
    pregunta «¿ya terminaron por hoy?»; si no, queda la entrada y la salida va al final (en grupo, `conSoloLaEntradaPuesta`).
  - **A nadie se le manda a un callejón**: el checador no dice «checan con PIN» a quien no tiene PIN (dice que todavía no
    pueden checar y lleva a «Qué falta»); a quien no tiene el Calendario no se le dice «regístralo en el Calendario».
  - **La categoría guardada no sale junto al nombre de una persona** (`src/lenguaje.test.js`): el recorrido general no ve
    lo que vive en una lista que se abre con un botón, y por ahí se coló «— jornalero» en Indicaciones.
  - «Qué falta»: un cultivo para todas las parcelas que no lo tienen (sólo llena). Calendario: lo mismo en varias parcelas
    de un jalón (`parcelasLibresEn`; cada parcela con SU siembra; superficie y presupuesto sólo los de la que se tocó).
  - **Pendiente, y es decisión de Luis**: no hay ningún encargado con cuenta (el aparato del administrador puede hacer de
    checador con «Dejar cerrada»). No cambies ese permiso sin que lo diga. (Que el agrónomo diga qué hay sembrado ya se
    decidió: ver abajo.)
- **LA APP PREGUNTA Y ELLOS SÓLO CONTESTAN (Luis, 5 dic; `src/preguntas.js`, `<TePregunta>` en `piezas.jsx`).** En el inicio
  del administrador y del agrónomo, una pregunta a la vez. `preguntasDe(data, { rol, hoy })` dice qué preguntar y
  `contestar(pregunta, respuesta, …)` dice QUÉ ESCRIBIR (puro; la tarjeta sólo pinta y guarda con `add`/`upd`). Reglas:
  **no inventa preguntas** (cada una sale de algo que falta: `queFalta`, la etiqueta de un producto, un gasto de insumos
  `por_clasificar`; contestada, deja de salir sola: no hay lista de «ya contestadas»); **no inventa respuestas** («no sé»
  es saltar y no se guarda; la etiqueta de un producto —seguridad— se pide con números, nunca con botones que propongan);
  cada respuesta deja la MISMA forma que su pantalla, a nombre de quien contestó; a cada quien lo suyo (`CLASES`: el campo
  al agrónomo; la gente y el dinero a la administración, a la que le salen también las del campo, al final y dicho de
  quién son). Clases: `siembra` (cultivo → mes → «lo mismo en las otras»; «nada, en descanso» anota `EN_DESCANSO` en la
  parcela), `hectareas`, `etiqueta` (la del producto que YA SE APLICÓ va primero), `ingreso`, `destino`. **`banco` (6 dic)**: cada movimiento SIN EXPLICACIÓN de un estado de cuenta CONFIABLE (`movimientosPorExplicar`), del más reciente al más viejo, después de lo del campo; ofrece lo ya capturado que cuadra (`proponerConciliacion`, con su criterio; si cuadran varios, todos y ninguno marcado), «es personal», «traspaso entre cuentas nuestras» u «otra cosa» escrita. Sólo ANOTA en el movimiento (`conciliadoCon` o `explicacion`, `anotadoAl`), igual que la pantalla del banco: el movimiento no cambia y no se crea ningún gasto. Comprueba que el renglón sigue siendo el mismo (fecha, concepto, saldo) y que el registro no se ligó ya a otro. A la
  administración la fecha de ingreso se le pregunta DESPUÉS de lo del campo (`ORDEN`): casi siempre hay que ir a buscarla, y
  una pregunta que no se contesta de memoria, puesta al frente, hace que se cierre la tarjeta. **La siembra que nace de
  una respuesta lleva identificador fijo** (`idDeSiembraDicha`: parcela + cultivo + mes): si el agrónomo y la
  administración contestan lo mismo en dos teléfonos, queda una. **Una clase nueva se agrega a `CLASES`, a `ORDEN` y a
  `contestar`, con su prueba.** En el inicio del administrador la tarjeta abre PLEGADA en un renglón mientras se vea «Para
  empezar» (`plegadaDeEntrada`): lo primero es lo de hoy, y el inicio tiene que caber en menos de dos pantallas (lo mide
  `menu_navegador.py`; con la tarjeta abierta se pasó). Al preguntar qué hay sembrado se enseñan los cuatro cultivos más
  usados (por lo ya dicho, no por suposición) y «Otro cultivo…» abre los demás. Recorrido:
  `pruebas/auditoria_preguntas_navegador.py` (80): tres teléfonos, de la factura a la parcela.
- **LOS RECORDATORIOS QUE NO URGEN, UNO A LA VEZ (23 dic; `<Recordatorios>` en `partes/inicios.jsx`).** Un renglón arriba del
  inicio: aguinaldo (diciembre y enero), salario mínimo del año que viene, copia de lo capturado, en ese orden. «Ahora no» lo
  esconde una semana en ese aparato, y el siguiente sale hasta la próxima vez que se abre. Uno nuevo se agrega a esa lista, no
  como otra tarjeta: con dos juntos el inicio ya no cabía en dos pantallas (`auditoria_primera_semana` lo mide).
- **LAS TARJETAS DEL INICIO SE QUITAN Y SE VUELVEN A ENCONTRAR (Luis, 5 dic: «una forma de quitar las tarjetas esas… o de
  encontrarlas una vez que las quitas»).** `TARJETAS` (`menu.js`): «Para empezar» y «AgroGestión te pregunta» traen su ✕
  (`useTarjetaDelInicio`, `piezas.jsx`). **Quitar no apaga ni borra nada**: es parte del ACOMODO de cada quien
  (`prefs.quitadas`: sube a su renglón de `preferencias`, la sigue a sus otros aparatos, vale lo último que decidió, y
  «Dejarlo como venía» las regresa). Al quitarla queda en su lugar, mientras siga en el inicio, un renglón que dice dónde
  quedó y deja deshacer. **Se vuelve a poner en dos lados que leen la misma lista** (`m.tarjetas` ←
  `tarjetasPorVolver`): al final de «Tus accesos» y arriba del Menú (`<TarjetasQuitadas>`; buscando «preguntas» también
  sale). Sólo se ofrece la que HOY tendría algo que decir (preguntas por contestar; «Para empezar» mientras no haya un
  día de trabajo registrado): ponerla y que no salga nada es peor que no ofrecerla. Quien la vuelve a poner quiere
  verla: abre desplegada y se trae a la vista. «Ahora no» sigue siendo sólo plegarla por esa vez. **Una tarjeta nueva que
  salga sola en el inicio se da de alta en `TARJETAS` y usa el gancho** (hay prueba). Lo de seguridad (no entrar, no
  cortar) NO es una tarjeta de éstas: no se quita. Recorrido: sección 8 de `auditoria_preguntas_navegador.py`.
- **`src/instalar.js` + `<InstalarLaApp>` (piezas.jsx): INSTALAR AGROGESTIÓN (Luis, 8 dic: «ponerle un acceso directo
  no es instalarla»).** En la pantalla de entrada y arriba del Menú. En Android el botón pide la instalación de verdad
  (la que deja la app entre las aplicaciones, no el acceso directo), y sólo sale cuando Chrome avisó que se puede
  (`beforeinstallprompt`, que se guarda al arrancar con `escucharInstalacion`). En iPhone no hay instalación de un
  toque: el botón enseña los pasos (Safari → Compartir → «Agregar a inicio»). Ya instalada, o donde no se puede, no
  sale nada. Recorrido: `pruebas/instalar_navegador.py`, con el aviso del navegador de IMITACIÓN: sin probar en un
  teléfono real. Google Play quedó en «todavía no» (25 USD y trámites; decide Luis).
  **La barra de arriba, sólo instalada** (`<BarraDeLaApp>`, `estadoEnLaBarra`; Luis: «la siento pelona de arriba»): al
  instalarla se va la barra del navegador, y arriba queda una barrita con el nombre de la app, quién está dentro y
  «Al día» · «N por subir» · «Sin señal» · «N no subieron». En el navegador NO sale (los recorridos corren ahí: no
  cambia ninguna medida de pantalla), ni en pantalla ancha. En iPhone instalado deja libre la franja del reloj
  (`safe-area-inset-top`). Mide 48 px (Luis la pidió más grande que la primera, de 34). Se repliega al deslizar hacia abajo y regresa al deslizar hacia arriba (`--barra-alto`). Trae una lupa que abre el buscador de pantallas del Menú, ya listo para escribir (`menuAbierto === "buscar"`). Recorrido: `instalar_navegador.py` (22).

## Documentos imprimibles

Remisión de venta (formato fiscal que ya usaba Migue en Excel), etiquetas de
estiba y calibre, nómina. Todos llevan el logo. `numeroALetras()` convierte el
importe a letra con la gramática correcta: "UN PESO" singular, "VEINTIÚN MIL"
apocopado, "UN MILLÓN DE PESOS" con la preposición. Si la tocas, prueba esos casos.

## Gráficas

Componentes SVG propios (`GraficaBarras`, `GraficaBarrasPar`, `GraficaLinea`), sin
librerías, funcionan sin conexión. Están en: finanzas (ingresos vs gastos, costo
por cultivo), corrida (cartón/min por corte), calidad (% de bueno, defectos) y
rendimiento por parcela (kg y kg/ha). Aparecen solas cuando hay 2+ datos y se
ocultan si no hay — nunca gráficas vacías.

**LOS INICIOS DICEN LO MISMO (23 dic).** La tarjeta «El trabajo de hoy» y «Últimas actividades» son las mismas para la administración y el
encargado (a él sin los accesos a pagos ni al horario). El agrónomo y Dirección ven cuántas siembras hay en la tierra; Dirección, además, lo
que la bodega tomó del rancho en el año. Una pantalla de un perfil al que no le llega un dato lo DICE; no enseña un cero.

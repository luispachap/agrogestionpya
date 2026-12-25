# Reglas: Cómo está armada, datos, sincronización, versiones y respaldos

Parte de `CLAUDE.md`. Léela completa antes de tocar algo de esta área; una regla nueva del área se escribe aquí.

- **YA NO ES UN SOLO ARCHIVO (1 dic; `docs/PARTIR-APP.md`).** `src/App.jsx` (~1,600 líneas) es el NÚCLEO:
  `AppInner` (datos, sincronización, sesión, qué pantalla se pinta) y el registro de pantallas. Lo demás:
  - **`src/partes/*.jsx`** (22 dic): lo que tiene que abrir SIEMPRE y va en el arranque: `entrada`, `inicios`, `menu`, `campo`
    (trabajador, cuadrilla, externo), `checar`, `comoVamos`, `avisosDeLaApp`. Nada de ahí importa de `App.jsx`.
  - **`src/normalizar.js`** (`normalizeData`): junta lo capturado con lo calculado. Sin pantallas: se prueba directo
    (`cuentasQueCuadran.test.js`). **`src/alertas.js`** (`genAlertas`) y **`src/inicial.js`** (`INITIAL`, `today`, `quienesChecan`).
  - **`src/piezas.jsx`**: lo que usan dos o más pantallas (botones de cancelar, `Foto`, avisos, `INITIAL`,
    `TABLAS_NUBE`, `puedeOp`, estibas, siembras…). No depende de ninguna pantalla. Los permisos de la sesión se cambian
    con `ponerPermisos` y se leen con `permisosVivos` (una variable no se reasigna desde otro archivo).
  - **`src/pantallas/<Pantalla>.jsx`** (58): cada pantalla pesada con lo que SÓLO ella usa, `export default`.
    **Se bajan hasta que se abren** (`src/perezosa.jsx`: `perezosa(nombre, () => import(…), [páginas])` en `App.jsx`).
    A los 4 s de entrar con señal se bajan solas las que ESE perfil puede abrir (`precargar(PANTALLAS_DE[rol])`) y
    quedan guardadas (el trabajador de servicio guarda `/assets/`); abrir una por primera vez sin señal lo dice
    («todavía no está guardada en este teléfono», con «Volver a intentar»). En desarrollo se bajan TODAS antes de pintar
    (`bajarTodas` en `App`), para que ningún recorrido dependa de cuándo llegó cada una; el camino de verdad lo prueba
    `pruebas/pantallas_navegador.py` (13) contra la versión compilada.
  - **`public/sw.js` + `/piezas.json`**: la compilación escribe la lista de piezas de esa versión (`vite.config.js`); al
    cambiar de versión el trabajador de servicio quita del teléfono las que ya no están en la lista.
  - **Una pantalla nueva** va en su archivo de `src/pantallas/` y se registra con `perezosa` (o en `App.jsx` si la abre
    la gente de campo sin señal desde el primer día). **Algo que usen dos pantallas va en `piezas.jsx`**, nunca copiado.
    Una pantalla no importa nada de `App.jsx`.
  - Las pruebas que leen el código como texto usan `todaLaApp()` (`src/todaLaApp.js`: núcleo + piezas + pantallas);
    **no vuelvas a leer sólo `App.jsx`**: una regla de «esto NO debe estar» dejaría de ver casi todo.
  - El archivo principal bajó de 2.5 MB a 1.2 MB. Lo que queda por partir está en `docs/PARTIR-APP.md`.
- **`src/estilos.js`**: los estilos (`CSS`), un solo texto. Ya no viven en `App.jsx`.
- **`src/calculos.js`**: lo que se puede probar sin abrir la app — dinero, fechas,
  cancelación, costo de mano de obra, saldos de crédito. Salió de `App.jsx` porque
  ahí dentro no se podía llamar nada desde fuera y por lo tanto **no se podía
  escribir ni una prueba**. Toda lógica de cálculo nueva va aquí, con su prueba.
- **`src/icons.jsx`**: los iconos, el tema claro/oscuro y los helpers de saludo y
  fecha larga.
- **`src/eventos.js`**: EL PRINCIPIO CENTRAL — una operación, múltiples
  consecuencias. Lo que pasa en el rancho se captura UNA vez, como un evento
  (colección `eventos`, hoja 35), y sus consecuencias se CALCULAN con
  `efectosDe(eventos)`: no se guardan aparte, así que no se pueden duplicar ni
  contradecir. Un evento no se edita ni se borra (la base lo impide hasta a un
  superadministrador): se cancela con motivo o se corrige con un evento nuevo
  que apunta al anterior. **Todo módulo nuevo nace como un tipo de evento con
  su regla (`reglasDe`)**; nada de guardar el mismo hecho en dos colecciones.
  El modelo y el orden de las entregas están en `docs/EVENTOS.md`.
- **Tres fechas, y el reloj del teléfono no manda** (`momentoDe`, `src/reloj.js`,
  hoja 36): `cuando` (operación), `capturado` (tecleo) y `_recibido` (la pone
  la base; también `actualizado`, que es la marca de "lo nuevo"). Cada evento
  nace con `reloj.desfase` (hora del servidor − hora del teléfono, medida con
  `hora_del_servidor()`). El orden usa la hora corregida, y nada puede pasar
  después de que el servidor lo recibió. Toda corrección sale en `relojes`.
- **EL DÍA DE UNA MARCA DE TIEMPO ES EL DEL RANCHO** (24 dic; `diaDe`, `diaCorto`, `diaYHora`, en calculos.js). Lo guardado lleva hora de Londres: a
  las 6 de la tarde allá ya es mañana. Cortándole el día a la marca, lo cancelado en la noche decía la fecha del día siguiente, buscar en Mensajes
  «hasta el 24» dejaba fuera lo de esa noche, y a quien se dio de baja en la noche se le contaba un día más. `marcasDeTiempo.test.js` no deja que vuelva.
- **`src/integridad.js`: LO DICHO MANDA SOBRE LO CALCULADO (Luis, 8 dic: «que si hay un error en la programación el
  registro siga intacto y cuando se resuelva siga todo bien»).** Toda captura guarda lo que la persona dijo (tarifa,
  personas, unidades, flete, horas, el costo de cada insumo de ese día, el precio por hora de la máquina usado:
  `costoHoraMaq`) además de lo que la pantalla calculó. `normalizeData` rehace los importes con lo dicho
  (`conLoRecalculado`); lo guardado no se toca (queda en `_guardado`) y lo que no cuadraba sale en
  `calculosQueNoCuadran` (Finanzas → Resultados). Corregir el error en el código corrige todos los días ya capturados
  sin reteclear. **Una captura nueva que guarde un importe calculado guarda también con qué se calculó.** Recorrido:
  `auditoria_integridad` (12).
- **`src/almacenEventos.js`**: los eventos NO viven en el cajón de 5 MB: viven
  en IndexedDB (`LLAVES.eventos`), uno por renglón (`useCajon`). De la nube se
  bajan aparte, sólo lo nuevo y por páginas (`leerEventosDesde`), cada 2 min.
- **LOS FALLOS DE LA APP QUEDAN ANOTADOS (Luis, 28 nov; hoja 59).** `src/fallos.js` (puro) arma la FICHA de cada fallo:
  clase (`pantalla` · `codigo` · `promesa` · `base` · `ocupado`), mensaje, rastro, dónde, pantalla, perfil, versión y
  aparato. **No lleva lo capturado**: `limpiar` quita correos, llaves, números largos y el renglón que Postgres pega al
  rechazar; el rastro se limpia igual. El mismo fallo en la misma versión es UN renglón con sus veces (`anotar`), y sólo
  se mandan las veces nuevas. `src/fallosRed.js` los guarda en el aparato (`LLAVES.fallos`) y los manda cada minuto si
  hay cuenta y señal (`mandarFallos`); **nunca truena y nunca anota que falló anotar**. Entran por tres lados: la
  pantalla que truena (`ErrorBoundary`), lo que nadie atrapó (`vigilarFallos`: `error` y `unhandledrejection`; la mala
  señal no cuenta) y el registro que la cola aparta porque la base lo rechazó (`procesarCola`). En la base, tabla
  `fallos`: anota cualquier cuenta con perfil y sólo a su nombre (la cuenta la pone la base), **lee sólo el
  superadministrador**, nadie cambia ni borra, tope de 200 por cuenta al día. Se ven en Bitácora → «Fallos de la app»,
  y Claude los lee de la tabla para corregirlos (`select … from fallos order by recibido desc`). La versión es el
  nombre del archivo principal del sitio (`index-…`). La pantalla de «Algo salió mal» ya NO ofrece «Reiniciar datos de
  la app» (borraba lo que no había subido): no lo regreses. La nube de imitación guarda los fallos y los dice al final
  de cada recorrido (`[nube] la app anotó fallos: …`). Recorrido: `pruebas/fallos_navegador.py` (21); base:
  `pruebas/base/fallos.test.mjs`. Una clase nueva de fallo se agrega a `CLASES` Y al `check` de la hoja.
- **La librería de Excel se carga hasta que se usa** (`cargarXlsx` en `excelLoader.js`, 28 nov): sale en su propio
  archivo (~430 kB menos en el principal). **Nunca `import * as XLSX` arriba de un archivo**: toda función que la use
  es `async` y empieza con `const XLSX = await cargarXlsx()`. A administradores, Finanzas y al agrónomo (sube su bitácora de Excel) se les baja sola a los 15 s
  con señal, para tenerla guardada sin internet; quien la pide por primera vez sin señal recibe el aviso.
- **`src/version.js`: HAY UNA VERSIÓN NUEVA** (`<AvisoVersionNueva>`, arriba de la app y de la pantalla de entrada). La
  app toma la versión nueva al abrirse; la que se deja abierta pregunta cada diez minutos (a la vista y con señal) por
  `DONDE_PREGUNTAR` — **nunca `/index.html` a secas**: el trabajador de servicio lo guardaría como portada sin sus
  piezas — y si el archivo principal ya es otro, AVISA. No recarga sola (borraría lo que se está escribiendo):
  «Actualizar» lo toca la persona. Lo que se sabe vive fuera del componente (`estadoDeVersion`) porque la entrada y la
  app son dos lugares del árbol. Prueba contra la versión compilada: `pruebas/version_navegador.py` (10).
- **SIN SEÑAL, LA CUENTA QUE YA ESTABA DENTRO SIGUE DENTRO (Luis, 20 dic: «te obliga a iniciar sesión nuevamente y al no
  tener internet anuncia contraseña errónea»).** Al abrir, si ESTE aparato conserva la sesión de una cuenta
  (`cuentaGuardadaEnElAparato`, `supabase.js`: lo que guardó el servicio; se borra al salir o si el servidor la rechaza) y
  el perfil recordado es de esa misma cuenta (`cuentaRecordada`, `acceso.js`, sobre `LLAVES.sesion`), entra AL INSTANTE
  con ese perfil y luego se le pregunta al servidor (al abrir, al volver la señal y cada minuto mientras falte): toma el
  perfil que diga, o sale si la sesión fue rechazada o ya no tiene perfil. Un perfil escrito a mano sin la sesión de esa
  cuenta no entra; el teléfono ligado para la gente sigue sin abrir las pantallas del encargado. Sólo abre pantallas
  sobre lo ya guardado: lo capturado lo valida la base al subir. **Sin internet no se puede ENTRAR con contraseña** (no
  hay con qué comprobarla), y la puerta lo dice (`noHuboConexion`, `SIN_INTERNET_EN_LA_PUERTA`): nunca «contraseña
  incorrecta». Al arrancar, `LLAVES.sesion` de una cuenta se conserva sólo si el aparato tiene la sesión de ESA cuenta; cualquier otra se borra (lo prueba `humo`). Recorrido: `pruebas/sinsenal_cuenta_navegador.py` (16).
- **`src/puerta.js`: pos.agroselectos.com (Luis, 15 dic).** Es otra puerta al MISMO sitio, misma base y mismos
  permisos (dominio del proyecto en Vercel). Abierta por `pos.*`, quien tiene la página `pos` empieza ahí una vez por
  sesión (`abreEn`), la pestaña dice «Punto de venta» y se instala como «Punto de venta» (`public/manifest-pos.json`).
  Nunca da ni quita nada. Ojo: es otro origen, así que el teléfono guarda aparte su sesión y su cola: se entra otra vez
  ahí. Recorrido: `pruebas/puerta_pos_navegador.py` (10).
- **`src/pdf.js`**: leer PDF. **Se carga con `import()` dinámico** — pesa ~365 kB
  y sale en su propio archivo, así que sólo lo baja quien abre un PDF. El
  tractorista que nada más captura diésel nunca lo descarga.
- **Backend**: Supabase (PostgreSQL + auth). `src/supabase.js` (cliente),
  `src/dataApi.js` (lectura/escritura por tabla).
- **Excel**: `src/excelLoader.js` (plantillas, importación, pólizas CONTPAQi).
- **Estilos**: un único template string `const CSS` en `src/estilos.js`. No hay
  Tailwind ni CSS externo. Un botón que no se puede tocar se VE apagado (`.btn:disabled`, 24 dic: «Meter 0 envío(s)» salía dorado).
- **Iconos**: SVG dibujados **dentro del propio código**, en `src/icons.jsx`. El
  mapa `ICONS` guarda el trazo y `EMOJI_MAP` traduce emoji → nombre; el componente
  `<Ic e="🏭"/>` sigue siendo la forma de usarlos. No hay fuente que descargar, así
  que funcionan sin señal desde el primer arranque. (Antes era una fuente
  auto-hospedada; `public/fonts/ms-icons.woff2` quedó de esa época y ya nadie la
  usa.) Si necesitas un icono que no está, agrégalo a `ICONS` — no metas un emoji
  suelto, porque `<Ic>` cae a una etiqueta genérica cuando no encuentra el nombre.
- **Tema claro/oscuro**: `aplicarTemaGuardado()` corre antes del primer render y
  `<ThemeBtn/>` lo cambia. Cualquier color nuevo va como variable CSS, nunca
  quemado, o se rompe en uno de los dos temas. **Y un color que se usa tiene que EXISTIR** (`src/colores.test.js`,
  5 dic): `--green`, `--danger`, `--surface2`, `--text-muted` y `--bg-2` se usaron en una docena de lugares sin estar
  definidos; el navegador no avisa, sólo deja de pintar (lo que «quedó bien» no salía verde ni lo que falló, rojo).
  Ahora son otro nombre de los que sí existen (`--green:var(--safe)`…), declarado en los DOS temas: el claro redefine
  los colores en `.app`, no en la raíz, y un nombre que apunta a otro se resuelve donde se declara.
- **Despliegue**: GitHub (`luispachap/agrogestionpya`, rama
  `produccion/base-vigente`) → Vercel, proyecto `agrogestion-operacion`. Se
  publica SÓLO mandando esa rama a producción a propósito; Vercel omite todo lo
  demás (`main`, vistas previas). Luis ya no pega archivos en StackBlitz.
- **`pruebas/entrega_navegador.py` es LA prueba de entrega**: un día completo con cuentas contra una nube de imitación
  que guarda y devuelve (`pruebas/apoyo/nube_entera.py`): alta → checar → plan → reparto → cambio → incidencia →
  compra y aplicación → sin señal → cierre → pagos → salir, recargar, aparato nuevo → todas las pantallas de todos los
  perfiles → respaldo y restauración. Si cambias sincronización, sesión, almacén o pagos, corre ésta. En esa prueba el
  trabajador de servicio va bloqueado (Playwright no intercepta lo que él pide); lo suyo lo prueba `sinsenal_navegador.py`
  contra la versión compilada.
- **EL CONTRATO APP–BASE (24 nov, tras la primera prueba con teléfonos: el chat y lo cancelado no subían).** Todo lo que
  sube la app pasa por `src/subir.js` (`subirRegistro`): un evento vigente se da de ALTA una vez (si ya estaba, se trae el
  que está con su sello); cancelado o corregido se ACTUALIZA (`subirEvento.js`); la bitácora de auditoría sólo se da de
  alta (`SOLO_ALTA`); lo demás se sube encima. **Subir dos veces lo mismo (la respuesta se perdió con mala señal) nunca es
  un rechazo**, y otro registro en el mismo identificador se dice como ocupado. `pruebas/base/contrato.test.mjs` usa ese
  MISMO código contra la base aislada, por cada colección y cada perfil (alta, reintento, corrección), y comprueba que lo
  que el chat deja confirmar a un perfil lo acepta la base de ese perfil. **Si agregas una colección, una regla de acceso
  o una operación del chat, esa prueba dice si en el rancho se quedaría «sin subir».** La nube de imitación
  (`nube_entera.py`) ya niega lo que niega la base: columnas que no existen, el permiso de cada perfil por tabla
  (`permisos_rol` leído de la base aislada), la marca de espacio, eventos no vigentes por alta, la bitácora otra vez y
  pagos sin importe; al final de cada recorrido dice qué rechazó (`[nube] rechazó: …`).
  **Quien puede dar de alta y no corregir** (hoja 58, decisiones de Luis del 24 nov: el encargado con los externos, el
  agrónomo con actividades e indicaciones): su reintento lo rechaza la base por permiso, y `subirEncima` lee lo que quedó —
  si es EXACTAMENTE lo mismo (`mismoContenido`), subió; si es distinto, es una corrección que no puede hacer y se dice.
  Las credenciales las emite sólo un administrador (cambian la ficha del trabajador); el encargado las ve y las imprime.
  Finanzas casi no puede crear nada en la base (ni eventos: pagos, préstamos, cierres): antes de invitar a alguien con ese
  perfil, Luis decide qué se le da.
- **La cola reintenta sola** cada 30 s mientras haya algo (`CADA_CUANTO_REINTENTAR_MS`), y una falla de RED no gasta
  intentos (`esFallaDeRed`): sólo un rechazo de la base cuenta para apartar un registro.
  **Una sola pasada a la vez** (`unaALaVez`, `src/enFila.js`, 25 dic): el candado se cierra ANTES de esperar nada. Se cerraba después de
  preguntar por la cuenta, y al despertar el teléfono (los dos relojes de la cola vencidos juntos, la entrada por renovar) entraban dos y todo
  se mandaba doble. La lectura de un registro antes de subirlo (`rescate`) también tiene límite: muda, detenía la cola entera.
  Y no alcanzar a renovar la entrada por mala señal no es que falte la cuenta (`comoEstaLaCuenta`): se dice «no hubo respuesta» y se reintenta.
- **LO DE UN MISMO REGISTRO SUBE EN ORDEN (`src/enFila.js`, 24 dic).** Cada guardado salía a la nube en cuanto se hacía: si una pantalla
  guardaba dos veces seguidas el mismo registro iban los dos al mismo tiempo, y con mala señal el primero podía llegar al último (la deuda
  cancelada revivía en los demás teléfonos). Lo de un registro va uno tras otro; lo de otros no se espera; y si el anterior se fue a la
  cola, el siguiente se forma detrás. Todo lo que sube pasa por ahí: nadie llama a `guardarRegistro` por su lado.
- **LO QUE VA EN CAMINO QUEDA ANOTADO (`src/camino.js`, 24 dic).** Con señal, lo guardado sale derecho a la nube sin pasar por la cola: si
  la app se cerraba antes de que contestara, se quedaba sólo en ese teléfono (ahí se veía bien, en los demás no existía, y nada lo decía).
  Se anota QUÉ registro va en camino, no lo que dice (`LLAVES.camino`), y se borra cuando la nube contesta o cuando pasa a la cola. Al
  volver a abrir, con cuenta y señal, lo que siga anotado se manda con lo que el teléfono tenga de ese registro (operación `rescate`): casi
  siempre sí había llegado, así que **si la nube lo tiene igual o más nuevo, o alguien lo borró, no se le encima nada** (`subir.js`). Lo que
  borra la copia del teléfono (la recarga ordenada, "Recargar este dispositivo") espera también a que no haya nada en camino. La banda de
  arriba cuenta lo que lleva más de cinco segundos en camino. Recorrido: `auditoria_camino` (13). **Falta** (no es nuevo): con la app abierta
  en DOS pestañas del mismo aparato, la segunda no sabe lo que la primera tiene sin subir.
- **VALE LO ÚLTIMO QUE ALGUIEN TOCÓ, NO LO ÚLTIMO QUE LLEGÓ (24 dic; segunda revisión).** Cuatro reglas que van juntas; ninguna sola alcanza:
  · **`_tocado`** dice cuándo lo tocó una PERSONA (`marcarTocado` en `App`; con la hora del servidor si la del teléfono anda más de dos minutos
  mal, `horaDeVerdad`). `_actualizado` cambia con cualquier vuelta a la nube; para saber cuál es más nuevo se compara `_tocado`.
  · **La cola y el rescate nunca encima lo viejo a lo nuevo**: suben con `{ rescate: true }`, que primero lee lo que hay. Una corrección hecha
  sin señal el martes llegaba el jueves y le ganaba a la del miércoles.
  · **Lo que este teléfono tiene pendiente no lo pisa la bajada** (`mezclarConNube(…, { pendiente })`): lo que está en la cola o en camino gana
  hasta que suba.
  · **Lo guardado no espera para siempre** (`src/limiteDeRed.js`): a los 40 segundos (más según el tamaño) se corta y pasa a la cola. Con una
  raya de señal un guardado se quedaba «en camino» y todo lo de ese registro formado detrás. Sólo para guardar, borrar y leer UN registro: bajar
  puede tardar.
- **DOS PERSONAS CORRIGEN EL MISMO REGISTRO DE DINERO: SE JUNTA CAMPO POR CAMPO (`src/campos.js`, 24 dic).** En ingresos, egresos, préstamos, caja
  chica, créditos y aplicaciones, cada campo lleva la hora en que cambió (`_campos`): uno corrige el monto y otro el concepto, y quedan los
  dos. Antes ganaba entero el último y se perdía lo del otro sin decirlo. Un campo que se debe mover con otro se agrega en `campos.js`.
- **LO CANCELADO NO REVIVE PORQUE OTRO TELÉFONO NO SE HABÍA ENTERADO (`unirCancelado`, `UNIONES_DE_REGISTROS` en `calculos.js`; 24 dic).**
  Ganaba la versión más nueva: si alguien cancelaba un gasto y otro, que lo veía vivo, le corregía algo después, volvía a contar. Ingresos,
  egresos, préstamos, caja chica, créditos y aplicaciones se UNEN al subir (se lee antes lo de la nube) y al bajar: sigue cancelado, con lo
  que el otro le puso. Quien lo reactiva a propósito lo deja dicho en `historialCancelacion` (`reactivado`, `deudas.js`): **es la única
  manera de reactivar**; un `cancelado: false` sin eso se vuelve a tachar.
- **SI DOS TELÉFONOS CORRIGEN EL MISMO HECHO, VALE LA ÚLTIMA PALABRA (`vigentes`, `eventos.js`; 24 dic).** Cada corrección nace como un
  hecho nuevo y las dos contaban: el precio de una salida puesto en dos teléfonos sin señal vendía el doble. Se junta por la RAÍZ de la
  cadena (el hecho original), no por el último eslabón: corregir dos veces en uno y una en el otro también deja uno solo; si la última
  palabra fue cancelarlo, queda cancelado; y una corrección que la base no autorizó no esconde a la buena.
- **LA BASE ENTREGA MIL RENGLONES POR PEDIDO, Y NO DICE QUE FALTARON (`src/paginas.js`, 24 dic).** Se pedían 2,500 gastos y llegaban mil: con un
  año de facturas adentro, el teléfono habría sacado las cuentas con una parte, igual de verdes. Toda tabla se baja por partes hasta tener
  las que la base dice que hay, o hasta su tope (`TOPE_LECTURA`); si quedaron más allá, la banda de arriba dice cuántas de cuántas. Una tabla
  chica sigue costando un solo pedido.
- **Lo de otros aparatos se vuelve a bajar** cada 5 min con la app a la vista y al regresar a ella (`tocaBajar`), no sólo
  al entrar. Los eventos siguen cada 2 min.
- **El trabajador de servicio sólo guarda de fuera lo que NO cambia** (`EXTERNOS_QUE_NO_CAMBIAN`: letras, la librería del mapa
  y sus mosaicos). Los DATOS de fuera (clima, satélite, SAT) no se interceptan ni se guardan: hasta el 21 dic guardaba todo
  lo externo para siempre y el pronóstico se quedó en el del primer día, sellado como «recién bajado». Además
  `traerPronostico` pide sin caché y no da por bueno uno que empieza en un día que ya pasó. **Un servicio nuevo de datos NO
  se agrega a esa lista.**
- **`public/sw.js`**: guarda desde la instalación lo necesario para arrancar (lee las piezas de la portada); `/assets/`
  es caché primero; la portada es red con límite de 4 s; la portada se guarda AL FINAL, después de sus piezas. Si lo
  tocas, corre `sinsenal`.
- **Respaldo**: lleva SÓLO lo capturado (`soloLoCapturado` sobre `rawData`), nunca lo calculado. Restaurar reemplaza el
  aparato Y vuelve a subir todo con `subirColeccion` (mismo id: no duplica). **Ya no existe «Reiniciar datos»** ni poner
  el inventario en cero: no los vuelvas a poner. Otra base = `herramientas/respaldo-a-otro-espacio.mjs`.
- **LA COPIA SE RECUERDA (23 dic; `src/copia.js`).** Mientras el respaldo automático no esté puesto, la única copia fuera de la
  nube es el archivo que alguien baja en Respaldo, y nada lo recordaba. Cada descarga deja el hecho `copia_descargada` (quién,
  cuándo, cuántos registros); el inicio de la administración lo recuerda en un renglón (`<Recordatorios>`, con «Ahora no» por una
  semana en ese aparato; uno a la vez) cuando ya pasó una semana Y hay algo nuevo; al arrancar, hasta que lo capturado lleve una semana.
  No baja nada solo y no dice que la copia esté bien guardada. Recorrido: `administrador`.
- **Producción = lo probado**: `node pruebas/base/paridad.mjs --consulta` da las huellas de la base de pruebas y la
  consulta de sólo lectura para producción. Deben coincidir las siete. Después de instalar una hoja, vuelve a compararlas.
- Ya no hay aviso de «PINs de fábrica»: no existen. No lo regreses.
- **Restaurar no reescribe la historia (hoja 53, instalada el 21 nov).** Cada sello de evento lleva una firma
  (`sello_firma`, `firma_de_sello`) hecha con una llave que ninguna cuenta lee (`sellos_llave`; tampoco la de
  servicio). Restaurar se ABRE con motivo (`abrir_restauracion`, superadministrador, una hora, queda en
  `restauraciones`) y sólo recupera el sello original si la firma coincide; lo restaurado queda marcado (`restaurado`,
  `restaurado_por`). La app manda el sello con `conSelloOriginal` y sube sólo lo que falta (`soloFaltantes`).
- **Auditoría funcional de los 67 módulos** (`docs/AUDITORIA-FUNCIONAL.md`): usar cada módulo como persona, en
  teléfono imitado, con nube de imitación, dos aparatos, sin señal y otros perfiles. Recorridos `pruebas/auditoria_*`;
  lo que la imitación no puede negar se ataca en `pruebas/base/auditoria.test.mjs`. Un módulo no es APROBADO porque abre.
- **Respaldo automático: PREPARADO, SIN ESTRENAR** (`herramientas/respaldo/`, `docs/RESPALDO-AUTOMATICO.md`). Corre en
  un repositorio PRIVADO aparte (este es público) y toma de aquí sus herramientas. `respaldar.sh` sólo lee;
  `restaurar.sh` se niega contra producción y contra un proyecto con tablas, y comprueba con `huellas.sql`
  (estructura + cada tabla), `archivos.mjs comprobar` y `ataques.sql`. **No se declara resuelto hasta el ensayo real.**
  Las siete primeras huellas son las consultas de `pruebas/base/paridad.mjs`: si cambian, se cambian en los dos.
  **Una copia normal no trae los permisos que se QUITARON** (un proyecto nuevo abre toda función a toda cuenta):
  `privilegios.sql` los guarda como órdenes y `restaurar.sh` los reaplica; lo encontró el ensayo local
  (`sh pruebas/respaldo_local/ensayo.sh`, 26 comprobaciones, dos servidores PostgreSQL de verdad, herramienta de copia
  imitada). **Recuperar en otro proyecto no reescribe nada**: la app usa `VITE_ESPACIO_HEREDADO` (el espacio de antes)
  — sólo en una recuperación de producción, nunca en pruebas ni vistas previas.
- **UNA SOLA FUENTE DEL ESTADO (Luis, 22 nov): `docs/ESTADO.json`.** `node herramientas/estado.mjs` genera de ahí
  `docs/AUDITORIA-FUNCIONAL.md` y `docs/tablero-de-cierre.html` (lo que se publica como tablero). **No escribas cifras,
  módulos aprobados, pendientes ni «publicado» en ningún otro documento**, ni edites a mano los generados:
  `src/estado.test.js` falla. Un módulo no puede decir APROBADO o PARCIAL sin un recorrido `auditoria_*` o `entrega`.
- **INTEGRIDAD HISTÓRICA DE LOS COSTOS (Luis, 22 nov).** Lo que ya pasó se queda con su costo: consumo, merma y
  faltante guardan `costoUnit` AL CAPTURARSE; la aplicación y la actividad guardan su importe. Ni una compra posterior,
  ni una que llega tarde, ni valuar después los cambian (la diferencia va aparte, en `ajustesDeValuacion`). Prueba:
  `ninguna_compra_posterior_ni_tardia_ni_valuacion_cambia_el_costo_de_lo_que_ya_paso`. **Nunca valúes algo pasado con
  el `costo_unit` de hoy.**
- **IDENTIDAD ÚNICA (Luis, 22 nov).** Todo identificador nuevo se hace con `unico()` (`calculos.js`: hora + azar);
  **nunca `Date.now()` solo**. Lo que es UN hecho con nombre propio lleva identificador fijo (recibir una compra,
  comprar una solicitud, el gasto de una salida de caja): dos teléfonos sin señal lo meten una vez. `add` no deja dos
  renglones con el mismo identificador y estampa quién capturó (`conAutor`). Lo que no se puede saber si es lo mismo
  (dos gastos, entradas, ingresos o aplicaciones iguales el mismo día) se AVISA en Finanzas → Resultados
  (`src/repetidos.js`, `quizaRepetidos`); una persona cancela el que sobra o dice «son distintos». Nada se quita solo. Dos gastos con
  facturas distintas no se avisan; dos con el MISMO folio fiscal, siempre, aunque digan cosas distintas.
- **UN IDENTIFICADOR OCUPADO NO SE PISA (hoja 56, instalada el 22 nov).** El azar del teléfono no es la protección: la
  BASE lo es. Todo registro con identificador hecho al momento nace con una marca (`_nace`, `conNacimiento`; `upd` y
  `aplicarLote` la conservan con `conservarNacimiento`); el candado `a_cuidar_identidad` (todas las tablas con `datos`,
  también `eventos`) rechaza con `identificador_ocupado` cualquier registro que llegue a un identificador ocupado con
  otra marca o sin ella. (Desde el 24 dic lo que sale de la cola LEE antes: el teléfono ve que ya es de otro y ni lo manda;
  la base sigue siendo la que protege.) La cola lo aparta de inmediato y lo dice; al bajar, `mezclarConNube` REUBICA el registro de
  este teléfono con otro identificador (`_reubicadoDe`) y lo sube: ninguno se pierde. Los identificadores de nombre
  propio NO llevan marca (son «el mismo hecho» a propósito). **Si una pantalla vuelve a armar un registro existente,
  que pase por `upd`**, o pierde la marca y la base lo rechaza.
- **Reubicar da SIEMPRE el mismo identificador nuevo** (`otroIdentificador` en `sincroniza.js`: sale del identificador y
  de la marca de nacimiento, no del azar). React puede llamar DOS veces la función que se le pasa a `setData` (al rehacer
  un render con la máquina cargada); con azar salían dos reubicados del mismo gasto y los dos subían: un gasto
  duplicado (7 dic, `auditoria_identidad` en la batería). **Lo que va dentro de `setData(prev => …)` no debe depender del
  azar ni de la hora, y lo que junta para después tiene que aguantar que se llame dos veces.**
- **La marca sólo la lleva el identificador HECHO AL MOMENTO, entero** (`HECHO_AL_MOMENTO`: letras + hora + azar). Uno de
  nombre propio que lleva DENTRO otro identificador (`eg-sol-<solicitud>-0`, `eg-<movimiento>`, `cos-<parcela>`) NO: con
  marca, el mismo hecho desde dos teléfonos se rechazaba, se reubicaba y quedaba duplicado. **En las pruebas usa
  identificadores como los reales** (`so1763500000000ab12cd3`), no `so1`: con los cortos este defecto no se veía.
- **Lo recién creado conserva su marca aunque se corrija en el mismo instante** (`marcasRef`, `guardadoDe` en `App.jsx`):
  crear una estiba y ponerle peso subía la corrección sin marca y la base la rechazaba. Todo recorrido `auditoria_*`
  termina comprobando `nube.ocupados` vacío.
- **La librería de Excel va guardada en `vendor/` (22 dic).** La que está en npm (0.18.5) tiene fallas de seguridad
  conocidas y ya no se actualiza ahí; la buena (0.20.3) sale del sitio oficial. No la regreses a la de npm.

## Arranque limpio: lo de antes no entra

AgroGestión nunca operó de verdad; lo guardado en la base anterior y en los
teléfonos son pruebas. La operación arranca SIN registros de antes
(`docs/ARRANQUE-LIMPIO.md`). Reglas que no se rompen:

- **Dos candados.** En la app, el cajón por espacio (`src/espacio.js`). En la
  base, la hoja 31: rechaza todo registro que no traiga la marca `_espacio` de
  su espacio, aunque quien lo suba tenga permiso. `marcarTocado` pone la marca.
- **`INITIAL` va vacío.** Nada de fábrica: ni rancho, ni parcelas, ni gente.
- **Sólo catálogos validados** entran de antes, por `herramientas/catalogos.mjs`
  (hoja de Excel → sí/no de Luis y Migue → carga con autorización). Sin PIN, sin
  existencias, sin costos, con id nuevo. Nunca un movimiento.
- **Un respaldo de antes no se restaura** (`revisarRespaldo`). Lo de antes sólo
  se puede descargar.
- Inventario inicial = conteo físico con fecha, lugar y responsable. Saldos
  iniciales = fecha de corte, responsable y evidencia. La fecha de inicio se
  declara una vez (`declarar_inicio`). Las reglas están en `src/arranque.js`.
- **Los datos de prueba no tocan producción**, y una vista previa nunca lleva
  las llaves del proyecto de producción.
- `respaldos/` no se sube al repositorio: trae nombres de personas.

**Vite 8 (22 dic).** Se subió por un aviso de seguridad. Tres cosas que no se quitan de `vite.config.js` ni de `pruebas/todo.sh`:
`build.target` fijo en Chrome 87 / Safari 14 (por omisión Vite 8 ya sólo compila para navegadores recientes y un teléfono viejo
del rancho dejaría de abrir la app); `--bypass-lock` y `CACHE_VITE` en la batería (dos servidores a la vez). La app arranca con
varios archivos en vez de uno: el trabajador de servicio guarda todos los que nombra la portada. React se quedó en 18 (el 19
pesa más y no quita ningún aviso) y `pdfjs-dist` en 4 (el 6 pide navegadores más nuevos). `overrides` de `sharp` y `tar`: los trae
la librería de voz, la app no los usa en el navegador, pero sus versiones viejas tenían avisos.

**LO CANCELADO Y LO CORREGIDO SALEN EN LA BITÁCORA (23 dic).** La pantalla sólo leía la tabla `auditoria`; lo que se cancela o corrige en un
evento lleva su porqué en el mismo evento y no salía en ningún lado. `src/loCorregido.js` los junta (a quien no lleva los pagos no se le
enseña el dinero), a la hora del rancho. `src/nombresDeHechos.js` dice cómo se llama cada tipo de evento en pantalla: **uno nuevo se agrega
ahí** (hay prueba); nunca se enseña su nombre de adentro («raya_pago»). El Respaldo cuenta lo que de veras trae, no sólo las tablas de antes.

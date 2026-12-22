# AgroGestión — Agroselectos P&A

App de gestión agrícola para una empresa familiar de ajo en Zacatecas (bodega en
Aguascalientes). PWA móvil en React. La dirección definitiva es
https://app.agroselectos.com (desde el 20 nov 2026 sirve la versión vigente);
https://agrogestion-operacion.vercel.app queda como respaldo.

## Con quién trabajas

**Luis** es contador, no programador. Escribe el qué, no el cómo. Traduce siempre:
di "la pantalla de la corrida", no "el componente `CorridaAjo`". Nada de jerga sin
explicarla. Va directo al grano: no le ofrezcas pausas ni le adviertas de límites,
entrega el trabajo hecho.

**Sin comillas angulares en lo que es para Luis (5 dic: las pidió quitar).** En las
respuestas a Luis, en los mensajes que va a mandar como suyos (a sus hermanos) y en
sus reportes van comillas normales (" " o “ ”), nunca las angulares. Lo que ya está
escrito en las pantallas de la app y en estos documentos de trabajo no se cambió por
eso: si lo pide, es otro trabajo (con su batería).

**Cómo se habla en las pantallas.** Lenguaje moderno, claro y natural, como se
habla en el rancho. **Nunca** «jornal», «jornalero», «labor» ni «faena». Se dice
«trabajador», «personal», «actividad», «pago por día», «destajo», «equipo de
trabajo», «trabajadores de planta», y «cuadrilla» sólo para los grupos
eventuales que llegan juntos con su responsable. En pantallas de
operación, nada de tecnicismos contables («devengado», «provisión»); en reportes
financieros sí, cuando den precisión. Los valores guardados por dentro no se
cambian (`"jornalero"`, `"jornal"`, `"destajo"`): se traducen al enseñarlos
(`nombreDeCategoria`, `nombreDeModalidad`). `pruebas/recorrido_navegador.py`
revisa todas las pantallas de todos los perfiles.

Usuarios reales de la app:
- **Rodolfo** (papá, dueño) — ve reportes y resúmenes y, desde el 9 dic, también participa: manda tareas, hace
  recorridos, pide compras y escribe en Mensajes. No captura dinero.
- **Migue** (hermano, finanzas) — usuario principal del módulo de corrida de ajo.
  Todo el diseño de ese módulo sale de cómo trabaja él en la bodega.
- **Fito** (hermano, ingeniero agrónomo) — catálogo de agroquímicos y bitácora de
  aplicaciones.
- Trabajadores, encargados, cuadrillas y externos — captura de campo.

## Arquitectura

- **YA NO ES UN SOLO ARCHIVO (1 dic; `docs/PARTIR-APP.md`).** `src/App.jsx` (~5,000 líneas) es el NÚCLEO: la entrada,
  `AppInner` (datos, sincronización, sesión, qué pantalla se pinta), los inicios de cada perfil y las capturas de la
  gente de campo (lo que tiene que abrir siempre). Lo demás:
  - **`src/piezas.jsx`**: lo que usan dos o más pantallas (botones de cancelar, `Foto`, avisos, `INITIAL`,
    `TABLAS_NUBE`, `puedeOp`, estibas, siembras…). No depende de ninguna pantalla. Los permisos de la sesión se cambian
    con `ponerPermisos` y se leen con `permisosVivos` (una variable no se reasigna desde otro archivo).
  - **`src/pantallas/<Pantalla>.jsx`** (53): cada pantalla pesada con lo que SÓLO ella usa, `export default`.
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
- **`src/lectura.js`** + **`src/maquinaria.js`** + **`src/banco.js`**: leer papeles,
  cruzar horómetro con diésel, y validar estados de cuenta. Puros y probados,
  como `calculos.js`.
- **`src/socios.js`**: varios RFC, una sola empresa. El eje del sistema.
- **`src/ganado.js`**: el padrón, la báscula, la jeringa y los potreros.
- **`src/vigilancia.js`**: que el dueño se entere a tiempo.
- **`src/almacen.js`**: vales de salida, mermas con causa y conteo a ciegas.
- **`src/eventos.js`**: EL PRINCIPIO CENTRAL — una operación, múltiples
  consecuencias. Lo que pasa en el rancho se captura UNA vez, como un evento
  (colección `eventos`, hoja 35), y sus consecuencias se CALCULAN con
  `efectosDe(eventos)`: no se guardan aparte, así que no se pueden duplicar ni
  contradecir. Un evento no se edita ni se borra (la base lo impide hasta a un
  superadministrador): se cancela con motivo o se corrige con un evento nuevo
  que apunta al anterior. **Todo módulo nuevo nace como un tipo de evento con
  su regla (`reglasDe`)**; nada de guardar el mismo hecho en dos colecciones.
  El modelo y el orden de las entregas están en `docs/EVENTOS.md`.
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
- **`src/movimientos.js`** (en pantalla: «Entregas del almacén» y «Conteo y
  mermas»): **la existencia se CALCULA, nadie la escribe.** `estadoDelAlmacen(eventos,
  inventario)` recorre los movimientos en el orden en que pasaron (`cuando`);
  el `existencia` del catálogo es sólo el punto de partida y `upd`/`add` no lo
  dejan cambiar (`paraGuardarArticulo`). `setInv(id, delta, mov, contexto)` ya
  NO muta nada: agrega un `alm_entrada` o un `alm_consumo`; y si una pantalla
  vieja "le suma" al número por `upd`, esa diferencia se vuelve movimiento.
  **Nunca escribas `existencia` a mano ni uses `setData` con el inventario ya
  calculado.** Tipos: `alm_entrada`, `alm_retiro` (queda a cargo de alguien),
  sus cierres con `origen` (`alm_consumo` —ahí nace el costo—, `alm_devolucion`,
  `alm_traspaso`, `alm_baja` con causa/valor/evidencia, `alm_revision` «sigue
  en uso» con `proxima`), `alm_consumo` directo, `alm_transferencia` entre
  bodegas, `alm_ajuste` (merma con causa), `alm_conteo` y `alm_resolucion`.
  - **El conteo es absoluto**: «a esta hora había TANTO», no «súmale la
    diferencia». Dos conteos iguales no ajustan dos veces, y un movimiento
    anterior que llega tarde recalcula la diferencia sola.
  - **Una sola fuente por cantidad consumida**: el insumo anotado en una
    actividad (`via: "actividad"`, sin costo: su costo va en la actividad) se
    toma de lo que esa persona TRAE; si el cierre de esa entrega no lo vio
    (`yaReportado`), lo empalmado cuenta una vez y sale en `empalmes`.
  - **Falta de existencia**: no bloquea; deja `discrepancias` pendientes hasta
    que un administrador las explique (`resolver`). Explicar no corrige el número.
  - **Plazos** (`porCerrar`, reglas `alm_*` en `AJUSTES`): 24 h aviso / 72 h
    escala para consumo; 7 y 15 días para herramientas y uso prolongado.
    `avisosPara` decide a quién le sale. Son avisos al abrir la app, no mensajes.
  - **Una baja no es un descuento**: lo que se decida con el trabajador es otro
    evento (`alm_resolucion`), de una persona.
- **`src/vehiculos.js`**: `costoDeVehiculos` (historial) y `repartirVehiculos`
  (a qué parcelas benefició). Son dos vistas del MISMO dinero: lo repartido +
  lo pendiente + lo que no fue a producción suma exacto el costo, y NO entra a
  `actividadesContables` ni a los gastos otra vez. Una máquina que ya carga
  `costo_hora` en actividades no se reparte encima. Sin dato no hay reparto:
  queda pendiente con su porqué.
- **El costo promedio también se calcula** (`estado.promedios`): cada compra
  (`alm_entrada` con `costoUnit`) conserva cantidad, precio y fecha; el catálogo
  no guarda el promedio (`costo_unit` es sólo el punto de partida, y corregirlo
  a mano es un `alm_costo`: vale de ahí en adelante). **El consumo se queda con
  el costo con que se capturó**; si una compra anterior llega tarde, la
  diferencia sale en `ajustesDeValuacion` (aparte, con causa) y nunca se mezcla
  con el original.
- **Tres fechas, y el reloj del teléfono no manda** (`momentoDe`, `src/reloj.js`,
  hoja 36): `cuando` (operación), `capturado` (tecleo) y `_recibido` (la pone
  la base; también `actualizado`, que es la marca de "lo nuevo"). Cada evento
  nace con `reloj.desfase` (hora del servidor − hora del teléfono, medida con
  `hora_del_servidor()`). El orden usa la hora corregida, y nada puede pasar
  después de que el servidor lo recibió. Toda corrección sale en `relojes`.
- **`src/indirectos.js`: costo DIRECTO y costo COMPLETO.** `actividadesContables`
  y `total` de los reportes son y siguen siendo el DIRECTO. Lo indirecto llega
  de FUENTES (`juntarFuentes([...])` en `normalizeData`; hoy sólo
  `fuenteVehiculos`, que reparte mes por mes) con `partes` (fecha, base,
  `explica`), `pendientes` (con su causa) y `noProduccion`. Los reportes lo
  enseñan con `<DosCifras>` (`r.completo`). **Una fuente nueva de indirectos se
  agrega a esa lista; nunca se mete a `actividadesContables` ni a los gastos.**
- **`src/pagos.js`** (en pantalla: «Pagos al personal», la página `nomina`): lo
  que CORRESPONDE se calcula de lo ya registrado (`semanaDe`: checador,
  actividad tecleada o ausencia que se paga); lo ENTREGADO son eventos
  `pago_personal`; lo PENDIENTE es la resta. **Un pago no genera costo.**
  `ausencia` (permiso/descanso autorizado = se paga; falta = no se paga;
  justificar después = `corregirEvento`, con historial). Quien no vino y nadie
  explicó es `sin_registro`: una pregunta, no una falta. `diasAsistencia` es el
  calendario de cada trabajador (hay quien no viene los sábados), distinto del
  periodo de pago semanal. **Salir antes NO descuenta nada solo**: sale en
  `salidasPorRevisar` y una persona decide (`decision_jornada`, que `manoDeObra`
  aplica al día Y al costo de la parcela). Cuadrillas: una cuenta por
  responsable (`cuentasDeCuadrillas`); entregarle no marca pagado a cada
  integrante. Temporales independientes: `cuadrilla_dia` con `independiente`.
  Recibos (`recibo_personal`): lo emitido es una foto y no se cambia; otro
  recibo de la misma semana es una versión nueva con su motivo. Llevan la
  leyenda de que NO sustituyen un CFDI de nómina. Horas adicionales:
  registradas ≠ reconocidas (`horas_reconocidas`) ≠ pagadas.
- **`src/personal.js`**: lo que se paga y NO es una actividad en una parcela
  (permiso, descanso, espera, el día de un encargado). Nace como costo
  INDIRECTO de personal (fuente `personal` de `juntarFuentes`), con su causa y
  la regla de su concepto (`ind_*` en `AJUSTES`: repartir por las actividades
  de esa persona en el mes · pendiente · no es de producción). Sin datos no se
  reparte; lo «por aclarar» nunca se reparte solo. `repartirPorActividades` es
  el repartidor común (también de las prestaciones).
- **`src/prestaciones.js`**: aguinaldo, vacaciones y prima. Lo que se va
  generando SE CALCULA desde `fechaIngreso` (`provisionDe`); lo determinado y
  lo pagado son eventos (`prestacion_determinada`, `pago_prestacion`).
  **Al costo entra lo generado + el ajuste al determinar; pagar nunca es
  costo.** La ley es el piso (`LEY`, `vacacionesDeLey`); el rancho lo sube con
  `prest_*` y cada persona con `prestaciones` en su ficha (días, prima, base
  por prestación). Sin fecha de ingreso o sin salario por día: «no se puede
  calcular», nunca un cero. Lo generado antes del primer día con registros es
  `previo`: se enseña y no va al costo. Las vacaciones disfrutadas son una
  `ausencia` de clase `vacaciones`: se pagan en su semana y NO son costo nuevo.
- **`src/cierres.js`**: cerrar la semana (`cierre_semana`, foto con versión) y,
  APARTE, confirmar los pagos (`confirmacion_pagos`). Reabrir pide motivo
  (`reapertura_semana`); la versión anterior se queda. Cerrar no congela los
  hechos: lo que llegue después sale en `diferenciasDelCierre`. Cierra quien
  tiene el permiso `cerrar_semana` (lo comprueba la base).
- **Encargados**: `calendario: [{desde, hasta, activo}]` = periodos en que su
  día se paga por calendario (`activarCalendario`/`cerrarCalendario`: lo
  activa un administrador, persona por persona, con fecha; cerrar no cambia lo
  anterior). Pueden checar (`quienesChecan`), pero no es obligatorio. Tienen
  ausencias como cualquiera.
- **Abonos a préstamos = eventos** (`abono_prestamo`, `abonar`): el saldo se
  CALCULA (`saldosDePrestamos` en `normalizeData`); `abonado` guardado es sólo
  el punto de partida y `upd("prestamos")` no escribe lo calculado
  (`paraGuardarPrestamo`). Dos aparatos sin señal = dos abonos, ninguno se
  pisa. **Nunca hagas `upd` de un préstamo para sumarle un abono.**
  **`src/pdfSimple.js`** arma el PDF de texto del recibo (`datos.pdf`).
- **LO SENSIBLE LO AUTORIZA LA BASE (hoja 37).** Los tipos de `OPERACION_DE`
  (`eventos.js`; la misma lista que `operaciones_sensibles` en la base, hay
  prueba) — pagos, abonos, recibos, cierres, prestaciones, saldos iniciales,
  decisiones de un día y cambios de regla — los valida la base AL RECIBIRLOS
  con la cuenta de la sesión (`auth.uid()`), nunca con lo que diga el evento:
  sello `_validacion` = `autorizado` | `rechazado` en columnas que nadie puede
  escribir. **`vigentes()` no devuelve un evento sensible sin sello
  `autorizado`** cuando hay base (`exigirValidacion(supabaseListo)`): lo
  capturado sin señal está «por validar» y no cuenta; lo rechazado se guarda y
  no cuenta (`sinValidar`, `<PorValidar>`). Los permisos son por CUENTA y por
  operación (`permisos_operacion`, `otorgar_permiso`/`revocar_permiso`, sólo
  superadministrador; se asignan en Arranque → Cuentas). Ser encargado no da
  ninguno, y un teléfono ligado a su cuenta sube y se valida con ESA cuenta.
  En la app, `puedeOp(op)`/`seOfrece(session, op)` sólo evitan ofrecer lo que
  la base va a rechazar; a las funciones se les pasa `permitido`. **Un tipo de
  evento nuevo que mueva dinero o reglas se agrega a `OPERACION_DE` Y a la
  hoja SQL.** Cancelar/corregir algo sensible sin permiso: la base deja el
  renglón como estaba y anota `cambio_rechazado` (`juntarEventos` lo deshace).
- **`src/cierreMes.js`**: `costoDelMes` (por parcela: directo, indirecto,
  completo; lo pendiente aparte) y su foto (`cierre_mes`, con versión;
  `reapertura_mes` con motivo). Lo que cambie después sale en
  `ajustesPosteriores`; la foto no se toca. Está en Reportes → «Cierre de mes».
  Permiso propio: `cerrar_mes`.
- **Saldos iniciales de prestaciones** (`prestacion_saldo_inicial`): lo que ya
  se debía al corte (`prest_corte`, regla con fecha), con importe, periodo,
  fundamento, responsable y evidencia. NUNCA va al costo ni a una parcela. Al
  determinar: ajuste = determinado − saldo inicial − generado después.
- **Destajo ≠ sin prestaciones.** La base de quien no tiene sueldo fijo es el
  promedio de sus últimos días trabajados (`promedioDiario`,
  `prest_dias_promedio`). Sin datos: `porRevisar`, nunca un renglón en cero.
  `relacionLaboral` (planta/temporada/eventual) va aparte de `modalidadPago`.
- **`src/prestamos.js`**: un préstamo son CUATRO hechos, cada uno un evento:
  `prestamo_solicitud` (la pide cualquiera con captura; NO es deuda),
  `prestamo_autorizacion` / `prestamo_rechazo` (permiso `autorizar_prestamos`),
  `prestamo_entrega` (permiso `autorizar_pagos`; nunca más de lo autorizado) y
  los abonos de siempre. **La deuda nace con la entrega, no con la
  autorización**: `prestamosDe(eventos)` arma el préstamo (`monto` = lo
  entregado) y `saldosDePrestamos` le resta los abonos. La tabla `prestamos`
  ya no acepta altas de encargados ni de finanzas (hoja 39); lo que haya ahí
  de antes se sigue leyendo. Un préstamo `_deEventos` no se edita con `upd`.
- **`src/bajas.js`**: terminar la relación de trabajo. `CAUSAS_DE_BAJA` dice
  si la causa da finiquito o liquidación; `proponerBaja` propone concepto por
  concepto con su cuenta y su fundamento y marca `aplica: si | revisar | no`
  y `sugerido` (si entra de entrada) — **la app propone, una persona
  confirma** (`registrarBaja`, con quién autoriza, permiso
  `determinar_prestaciones`; guarda `bases`: con qué salarios se calculó).
  **Cada cosa con su salario**: prima de antigüedad = salario por día, ni
  menos que el mínimo ni más que el doble, con el mínimo DEL DÍA DE LA BAJA;
  indemnizaciones = salario integrado (`salarioIntegrado`: cuota diaria +
  parte de aguinaldo y prima vacacional; avisa que falta sumar otras
  percepciones fijas, por eso siempre «por revisar»). **Los veinte días por
  año NO entran de entrada en un despido** (sólo cuando el trabajador
  rescinde, art. 52); en relación por temporada u obra no se propone cifra.
  Lo ya generado de aguinaldo, vacaciones y prima NO se vuelve a cargar: al
  costo sólo va la diferencia (`cuentaDe(...).liquidacion`). Prima de
  antigüedad e indemnizaciones son **gasto laboral general** (fuente `bajas`,
  regla `ind_bajas`, por defecto `general`): no van a parcelas ni quedan
  pendientes; salen en los gastos generales del cierre de mes con su persona,
  causa y evento. `pago_baja` paga y no es costo. La persona queda inactiva
  por CÁLCULO (`_porBaja`). Lo de sus semanas se paga en Pagos al personal.
- **`src/salariosMinimos.js`**: el catálogo oficial, año por año, general y
  Zona Libre de la Frontera Norte (`CATALOGO_OFICIAL`, cada renglón con su
  publicación en el DOF). `salarioMinimoEn(fecha, zona, eventos)` da el
  vigente EN ESA FECHA; **si el año no está en el catálogo devuelve
  `monto: null` — nunca el del año pasado**. Se agrega o corrige con el
  evento `salario_minimo` (sensible, permiso `cambiar_reglas`, hoja 40), que
  pide la publicación en el DOF Y su evidencia (liga de un sitio oficial o
  foto/PDF); lo anterior queda en `anteriores`. `alertaDeSalarioMinimo`
  avisa al abrir la app (`<AvisoSalarioMinimo>`) si falta el del año en curso
  o, en diciembre, el del siguiente; nunca propone un importe. La zona del
  rancho es la regla `zona_salario_minimo` (general). **Cada diciembre hay
  que capturar el del año siguiente** (pantalla Pagos al personal →
  Prestaciones → «Salarios mínimos oficiales»). No metas cifras a
  `CATALOGO_OFICIAL` sin haberlas leído en la publicación oficial.
  **Anunciado y sin DOF todavía (Luis, 10 dic)**: se puede capturar con el anuncio (fuente sin «DOF») y su liga o foto;
  queda `porConfirmar` («anunciado, falta el DOF»), vale para las cuentas y apaga el recordatorio; cuando salga se vuelve a
  capturar con la publicación. El recordatorio de diciembre del inicio es un renglón con «Ahora no» (una semana en ese
  aparato, `LLAVES.avisoSalarioMinimo`).
- **`src/salarioIntegrado.js`**: el salario integrado POR PARTES (`integrar`):
  cuota diaria, parte de aguinaldo y prima vacacional, las percepciones FIJAS
  de la ficha (`persona.percepciones.lista`, cada una con su periodo: semana
  ÷7, mes ÷30, y `desde`/`hasta` — una que se deja de dar NO se borra, se le
  pone `hasta`) y lo VARIABLE (lo que la app registró que ganó por encima de
  su sueldo en sus últimos 30 días trabajados, y los totales variables de su
  ficha). Lo que no sabe va en `falta` y deja `completo: false` (es un piso):
  ficha sin `revisado`, percepción sin valor, total variable viejo, pocos
  días, o bonificaciones de la pantalla vieja (no traen fecha).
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
- **`src/compras.js` + recepción en `movimientos.js`: una compra, un camino.**
  El trabajador registra y entrega el ticket (sin precios). Aprobar es sólo
  validar el gasto: **ya NO mete nada al almacén**. Lo que es mercancía entra
  con `recibirCompra` (id fijo `alm_entrada-compra-<compra>-<i>`: recibirla
  dos veces es el mismo evento) y, si no se sabe el precio, queda
  `porValuar` — **pendiente de valoración, no en cero**. `valuar`
  (`alm_valuacion`) le pone precio DESDE QUE ENTRÓ; lo ya consumido sale en
  `ajustesDeValuacion`, aparte. `estadoDeCompra` parte el dinero: mercancía =
  inventario; lo demás (un flete) = gasto; mientras falte recibir o valuar =
  `porValuar`, ni lo uno ni lo otro. `posibleDuplicado` avisa (no bloquea) si
  el mismo importe ya está capturado en esos días por otro lado.
- **`src/bonos.js`: los bonos viven en Pagos al personal.** `bono_personal`
  (se otorga: importe, motivo, beneficiario, periodo, quién autoriza,
  tratamiento de costo, si integra) es el COSTO, el último día del periodo;
  `pago_bono` paga y no es costo. Los dos son sensibles (`autorizar_pagos`,
  hoja 41). Un motivo de aguinaldo/vacaciones/finiquito se rechaza: eso es de
  Prestaciones. El costo va por la fuente `bonos` con el tratamiento de cada
  bono. Los que `integra` cuentan en el salario integrado. **La pantalla vieja
  de bonificaciones ya no captura** (la base tampoco lo permite): sus
  registros se conservan y se enseñan aparte, sin sumarse a nada.
- **`src/escenario.test.js`**: un mes completo de punta a punta (compra,
  recepción, consumo, valuación, máquina, bono, pagos). Si cambias cómo se
  cuenta algo, esta prueba dice en qué apartado se movió.
- **Lo que no tiene parcela también entra al cierre de mes**: trabajo de
  bodega de un cultivo (`bodega`, directo de producción, no de una parcela),
  trabajo general de bodega y compras del personal sin parcela (gastos
  generales), y actividades sin parcela ni bodega (`sinParcela`, a la vista).
  El reporte por cultivo ya NO reparte los gastos generales de bodega.
- **Pase de lista ≠ pago**: quien fue marcado presente a mano y no checó ni
  tiene actividad sale en Pagos como «vino, falta decir en qué trabajó»
  (`presentesSinDetalle`), nunca como «no vino», y sigue sin pago ni costo.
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
- Reglas ya decididas por Luis (19 nov): checar salida TERMINA la asignación
  (al volver queda sin asignar; se ofrece «continuar»); el tiempo sin asignar es
  «por aclarar» y nunca se distribuye solo; las horas adicionales se registran y
  acumulan sin cambiar el pago (reconocerlas es otra decisión).
- **`src/importacion.js` + `src/importador.js`** (en pantalla: «Importar
  documentos», página `importar`): muchos papeles de un jalón. `importador`
  abre el archivo EN EL APARATO (XML de CFDI, Excel, CSV, PDF con texto, Word
  .docx; gratis, sin IA); `importacion` decide qué es y PROPONE (`proponer`),
  nunca registra solo. Reglas: no inventa (renglón ilegible → `descartadas`);
  no duplica (huella del archivo, folio fiscal, y renglón por fecha+importe+
  contraparte); **lo anterior al inicio de operaciones va al HISTÓRICO**
  (`historico_lote`) y no crea gastos, pagos, deudas ni existencias — y sin
  fecha de inicio declarada, TODO es histórico; **nunca crea pagos al personal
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
- **UNA SOLA OPERACIÓN, VARIAS PUERTAS (Luis, 21 nov; visión y plan en
  `docs/OPERACION-HABLADA.md`).** Planear, checar, trabajar, avisar, registrar y sugerir
  son partes del mismo AgroGestión; WhatsApp, cuando exista, es otra puerta, no otra base.
  **`src/operaciones.js` es el camino común de todo lo que entra hablado**: `preparar`
  (propuestas con su `naturaleza`: hecho · observación · hipótesis · reporte · decisión ·
  plan · necesidad; lo que falta se PREGUNTA; mismo mensaje o mismo dinero no se repite)
  y `ejecutar` (revisa el permiso de quien confirma y devuelve QUÉ escribir, con `origen`:
  mensaje, frase, quién lo dijo, quién lo confirmó). **La IA o las reglas entienden y
  proponen; nunca escriben.** Sólo lo HECHO se propone como hecho. Lo que aún no tiene su
  operación conectada (`POR_CONECTAR`: préstamo, pago, aplicación, almacén) se dice y se
  manda a su pantalla: no se guarda «parecido». Conectado: la conversación con AgroGestión en Mensajes (antes «Dile a la app»). **El chat de adentro ya confirma por aquí** (`confirmarDelChat`: permiso de quien firma, rastro `origen`; si no se puede, no se firma). Una operación nueva que se
  pueda decir se agrega a `OPERACIONES` y usa la función que su módulo ya tiene.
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
  `pagadoCon` se anota y NO mueve ninguna caja. Un préstamo dicho es `prestamo_solicitud` (no deuda).
  **`requiereSesion`**: lo que mueve dinero o toca a una persona no lo confirma quien sólo se identificó por
  teléfono (`via: "telefono"`), ni siendo administrador.
- **Teléfono de una cuenta** (`supabase/pendientes/telefono-de-la-cuenta.sql`, probado en `pruebas/base/telefono.test.mjs`,
  NO instalado): código pedido con sesión + enviado desde el teléfono; una cuenta ↔ un teléfono. `directorio(data, cuentas)`.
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
- **`src/whatsapp.js` + `supabase/functions/whatsapp-entrada/` + `supabase/pendientes/whatsapp-entrada.sql`: WhatsApp PREPARADO
  Y APAGADO.** El lector convierte el aviso de Meta en el `mensaje` del camino común (teléfono → persona del
  catálogo; desconocido o repetido no se atribuye; mismo id no entra dos veces). La función sólo comprueba la firma
  y guarda tal cual; no entiende, no registra y **no tiene con qué enviar**. **No la despliegues ni instales su
  hoja sin que Luis autorice cuenta, número y costos.** `pruebas/funcion_whatsapp.test.mjs` la prueba sin red.
- **`src/avances.js`: avance de trabajo** (`avance_trabajo`): se registra en la unidad
  que se dice (regulador, surco, caja…). **Avance ≠ pago** (no crea actividades ni costo;
  «siete personas» es un número) y **avance ≠ porcentaje** (los reguladores no son
  iguales: `porcentaje: null`). `sugerenciasDeContinuidad` recuerda lo pendiente diciendo
  en qué se basa, y sólo estima gente con 3 registros iguales. Planear ≠ ejecutar: un plan
  nunca genera rayas, pagos ni costos.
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
- **`src/ciclos.js`: el cultivo de una parcela DEPENDE DE LA FECHA.** Sale del
  ciclo (`siembras`) que la parcela tenía ese día (`cultivoEn`, `partesDe`),
  no de `parcela.cultivo`. Un ciclo terminado sigue contando en sus fechas;
  dos ciclos a la vez reparten (por superficie o parejo) con suma exacta, nunca
  se carga entero a los dos; lo que cae fuera de todo ciclo queda `sinCiclo`,
  a la vista, y no se reparte. Finanzas → «Resultado por cultivo»
  (`resultadoPorCultivo`) y el reporte por ciclo salen de ahí. **No vuelvas a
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
- **Bonos y salario integrado**: `integra` es `si` | `no` | `revisar` (por
  defecto `revisar`; la app no lo decide por el nombre del bono). Decidirlo
  después es `bono_revision` (sensible, hoja 42), con fundamento.
- **Maquinaria**: la diferencia cuota−real se reparte por defecto a las parcelas
  que usaron la máquina, en proporción a la cuota. Si falta combustible,
  depreciación (o `sin_depreciacion`) o un precio, la cuenta está `incompleta`
  y **no hay diferencia a favor**: se conserva la cuota. El uso general del
  rancho no va a parcelas. Los ajustes de valuación de un vehículo se quedan
  en ese vehículo (`consumosConAjustes`).
- **Compras a medias** (`seguimientoDeCompras`): sin recibir, sin precio o con
  diferencias, con días, responsable y aviso al abrir (`compra_aviso_d`,
  `compra_escala_d`).
- **UNA SOLA ENTRADA** (`acceso.js`: `caminoDeEntrada`, `quienEntraConPin`,
  `entrarConCredencial`, `puertaDeAsistencia`): nadie escoge perfil; el PIN o
  el correo dicen quién es. **La credencial sola no abre sesión** (pide el
  PIN). Un PIN repetido no deja entrar a nadie. Checar desde la pantalla de
  entrada, sin sesión, sólo en un aparato ligado por un encargado.
- **OLVIDÉ MI CONTRASEÑA (Luis, 1 dic; `docs/CONTRASENAS.md`).** Sólo cuentas con correo; en la entrada, al escribir
  un correo. `resetPasswordForEmail` manda el enlace y la app contesta lo mismo exista o no la cuenta
  (`AVISO_DE_ENLACE`). **El enlace NO abre la app** (`regresoDelCorreo(...).recuperar`; la restauración de sesión de
  `AppInner` lo respeta): sólo deja poner la contraseña nueva (`revisarContrasenaNueva`), y al guardarla se cierra la
  sesión en todos los aparatos. La cuenta, su perfil y sus permisos no cambian: **no se borra una cuenta para
  «reiniciarla»** (lo que capturó quedaría sin autor). El PIN no tiene autoservicio: lo cambia un administrador en la
  ficha. Recorridos: `pruebas/auditoria_contrasena_navegador.py` (21, dos teléfonos) y `cuentas` (31). Sin probar con
  un correo de verdad.
  **SALIR CIERRA SÓLO ESE APARATO**: todo `supabase.auth.signOut` lleva `{ scope: "local" }` (sin decirlo, el servicio
  cierra la cuenta en TODOS los aparatos y el teléfono ligado para la gente dejaría de subir); el único `global` es el
  de cambiar la contraseña. Hay prueba (`acceso.test.js`), y la nube de imitación ya cierra de verdad la cuenta con un
  `global`.
- **`src/integridad.js`: LO DICHO MANDA SOBRE LO CALCULADO (Luis, 8 dic: «que si hay un error en la programación el
  registro siga intacto y cuando se resuelva siga todo bien»).** Toda captura guarda lo que la persona dijo (tarifa,
  personas, unidades, flete, horas, el costo de cada insumo de ese día, el precio por hora de la máquina usado:
  `costoHoraMaq`) además de lo que la pantalla calculó. `normalizeData` rehace los importes con lo dicho
  (`conLoRecalculado`); lo guardado no se toca (queda en `_guardado`) y lo que no cuadraba sale en
  `calculosQueNoCuadran` (Finanzas → Resultados). Corregir el error en el código corrige todos los días ya capturados
  sin reteclear. **Una captura nueva que guarde un importe calculado guarda también con qué se calculó.** Recorrido:
  `auditoria_integridad` (12).
- **`src/climaInicio.js` + `<ClimaDelInicio>` (piezas.jsx): EL CLIMA EN EL INICIO** de administración, Dirección,
  agronomía y encargado (Luis, 7 dic). El mismo pronóstico de El día (`clima.js`, Open-Meteo), cuatro días y las
  alertas. Se pide del rancho con coordenadas o del centro de un límite del mapa (`dondePedirClima`); sin ninguno NO se
  pide y se dice qué falta. Se puede quitar del inicio (tarjeta `clima`). Recorrido: `auditoria_clima` (18), que mide la tarjeta en un teléfono de 309 puntos («Hoy» en dos pisos: lado a lado se encimaba). Un guardado que ya no trae el día de hoy se vuelve a pedir aunque diga «fresco», y la tarjeta nunca queda sólo con su título.
  **Menos alarmista (Luis, 10 dic)**: el mismo aviso de varios días va en UN renglón («Viento fuerte sáb 12, dom 13 y
  lun 14: ráfagas de hasta 62 km/h»), en el inicio el rojo es sólo para helada segura y granizo, y cada aviso trae ✕
  («Ya lo vi»: se esconde en ese aparato por qué y qué días, `LLAVES.climaVisto`; si cambian los días, vuelve).
- **Últimas actividades del inicio** (`ultimasActividades`, `acomodoRaya.js`): salen de `actividadesContables`, así que
  también lo de la raya; un renglón por día, lugar y actividad, con su nombre y cuántas personas.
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
  si es uno del catálogo. Las hectáreas de la hoja se ponen sólo marcándolas. **Lo que el cliente ha dado (adeudo,
  préstamos) se ENSEÑA y no se guarda**; marcado, cada salida anota que fue contra lo adelantado. No crea ingresos ni
  cobros (hay prueba). El archivo real no va al repositorio. **Subida en Importar documentos también se reconoce** (21 dic: Luis
  la subió ahí y quedó «desconocido»): `leerYAnotar` la detecta (`res.envios`), la ventana del documento dice qué es y
  «Pasarlos a Salida por báscula» la lleva ya leída (`irCon("salidas", { hojaDeEnvios })` → `hojaInicial`); al subirla esa ventana se
  abre sola. **Subir OTRA VEZ en Importar un archivo que no se reconoció** (sin reconocer, con error o descartado) ya no dice
  «ya se había recibido»: se vuelve a leer el MISMO documento con lo que la app sabe hoy (`recibir`); lo ya incorporado o ya leído y
  esperando revisión no entra otra vez. `auditoria_salidas` (33).
- **`src/trazabilidad.js`**: la etiqueta de la estiba lleva QR (`textoDeEstiba`); en Estibas, escanear o escribir el
  código abre el origen con el ciclo y las aplicaciones de ESE ciclo (`origenDe`). `auditoria_qr` (7).
- **`src/porExplicar.js`** (`<LoQueFaltaExplicar>`, tarjeta `explicar` del inicio del administrador): lo pendiente de
  varias pantallas junto, con dónde se resuelve. No cambia números. `auditoria_explicar` (8).
- **`src/sobres.js`**: los sobres del efectivo en la hoja para firmar (billetes y monedas a pedir). No registra pagos.
- **`src/tutoriales.js` + `<TutorialDePantalla>`: TUTORIALES (Luis, 8 dic).** `TUTORIALES[pantalla]` con versión,
  pasos y `cambios[v]` (la novedad). Lo visto va en las preferencias de la persona (`vistos`, se JUNTA entre aparatos y
  no le pone hora al acomodo). `opinion_proceso` = ¿ayudó o estorbó? (evento). `INTERRUPTORES` = la regla de AJUSTES
  para regresar un proceso a como estaba (`proc_*`). **Cuando cambies un proceso que tiene tutorial, sube su versión,
  escribe su novedad en `cambios` y, si es un cambio grande, ponle interruptor.** `auditoria_tutoriales` (19).
  **Toda pantalla del menú tiene el suyo (hay prueba): una pantalla nueva se da de alta también en `TUTORIALES`.** En una
  captura por pasos va `compacto: true`: la primera vez se OFRECE en un renglón resaltado y no se abre solo (el cuadro
  abierto empujaba «Continuar» fuera de la pantalla; lo mide `facilidad`). No cites en un paso el texto exacto de un
  botón de dinero («Pagar», «Volver»): los recorridos lo confunden con el botón.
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
- **Rendimiento por parcela también lee la báscula** (`rendimientoPorBascula`, `salidas.js`): kilos netos por parcela,
  cultivo y año; sin hectáreas el kg/ha «no se sabe»; una salida sin pesada completa no cuenta y se dice. Va APARTE de
  lo encajado en la corrida: no se suman.
- **`src/riego.js` + pantalla «Riego» (página `riego`, familia Parcelas): EL RIEGO CON SUS POZOS** (Luis, 8 dic).
  Eventos `pozo_ficha` (parcelas que riega, L/s con su origen —aforo o instalador—, kW, precio del kWh; corregir
  conserva `pozoId`), `riego` (parcela, pozo, horas de BOMBA) y `recibo_cfe`. Litros, lámina, kWh y luz se CALCULAN; sin
  aforo los litros «no se saben» (el diámetro del tubo no dice el gasto). `cruzarConCFE` avisa sin acusar
  (`TOLERANCIA_CFE` 20 %, provisional). `auditoria_riego`.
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
- **Una aplicación DICHA al asistente** (`loDichoDeAplicacion`): sigue sin registrarse hablando, pero el mensaje
  ofrece «Abrir Aplicaciones con esto ya puesto» (`onIr("aplicaciones", { dicho })`): parcela (sólo si es una, y
  «Rancho 10» no es «Rancho 1»), clase y lo dicho como nota. La dosis la pone la persona.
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
  báscula de un año contra el anterior, lo de hoy, y la lluvia de este año contra la del pasado (archivo histórico;
  necesita el rancho ubicado). Reglas: **la cuenta la hace la app con la función de su pantalla** (aquí no se suma
  dinero por otro lado y ningún modelo calcula ni redacta una cifra: entender es con reglas, sin IA); **lo que no hay
  se dice** («no hay nada registrado», nunca un cero); **a cada quien sólo lo que ya puede ver** (cada consulta dice de
  qué `pantallas` sale y se revisa contra `PANTALLAS_DE[rol]`; sin ella contesta `sin_permiso`, sin cifras; a quien no
  tiene Finanzas lo de hoy va sin dinero); no diagnostica ni ordena (hay prueba); no registra nada (el mensaje queda
  como plática, `esPregunta`). Sin signo ni acento («cuanto llevo gastado») sólo es pregunta si casa con una consulta
  Y las reglas de registro no encontraron nada; «cuando acabe el riego, que pasen al 4» es una instrucción. La que no
  se sabe contestar lo dice y enseña las que sí. La respuesta lleva botón a su pantalla (`consulta.irA`). **Una
  consulta nueva se agrega a `C` y a `ORDEN`, con sus `pantallas` y su prueba, y usa la función que su pantalla ya
  tiene.** Las de ganado no están (Luis: «sin meternos tanto a la ganadería»). Recorrido: `dicho_navegador` (65).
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
- **LA FACTURA EN LA CONVERSACIÓN (9 dic).** Un XML de CFDI adjunto en Mensajes se abre en el aparato (`leerPapel` con
  `textoArchivo`, sin IA) y viaja como `m.papel.lectura` (chat.js lo trata igual que la foto leída; `deQue:
  "archivo"`): sale la propuesta del gasto con total, proveedor, fecha y folio, y al confirmar queda el gasto con
  `uuid` y `tieneComprobanteFiscal` (`confirmarDelChat`). El mismo folio fiscal ya capturado NO se propone otra vez;
  nómina, complemento de pago, nota de crédito, venta emitida por un titular, sin timbre o en otra moneda: se dice qué
  es y no se propone gasto. **De un PDF no se saca el total** (se pide el XML). Recorrido: `dicho_navegador` (75).
- **DIRECCIÓN TAMBIÉN PARTICIPA Y EL AGRÓNOMO VE LOS COSTOS (Luis, 9 dic; hoja 63).** Dirección («él también quiere
  estar involucrado»): Visitas (el recorrido; no diagnostica ni pide recomendaciones a la IA), Tareas, Solicitudes de
  compra (pedir, no comprar), escribir y abrir conversaciones en Mensajes y su conversación con AgroGestión
  (`ROLES_QUE_ESCRIBEN`, `ROLES_QUE_ABREN`, `ROLES_CON_ASISTENTE`), donde confirma necesidades, incidencias y notas. En
  la base: `crear` en chat, tareas, solicitudes_compra, incidencias, eventos y archivos; `editar` en chat, tareas,
  solicitudes_compra y archivos. **Sigue sin capturar dinero, sin tocar gente, parcelas ni almacén, sin borrar, y sin
  ningún permiso por operación** (un pago que suba queda `rechazado`). El agrónomo («no puede ir por la vida ciego a
  los costos… sería hasta insultante que se le esconda»): el panel de dinero y Reportes, SÓLO PARA VER, y en la base
  `leer` ventas, deudas con proveedores y caja chica (para que el resultado no salga a medias). Con eso el asistente le
  contesta lo gastado y el mapa le ofrece la capa de costo. **No ve** préstamos del personal, Pagos al personal, banco
  ni socios, y no captura dinero. Ataques: `pruebas/base/direccion.test.mjs` (6); recorrido: `auditoria_direccion` (22).
  No le quites nada de esto a ninguno de los dos sin que Luis lo diga.
- **`src/cuentaSocios.js` + «Cuenta de los socios» (página `cuenta-socios`, familia Banco y socios): LA CUENTA DE CADA
  SOCIO CON EL RANCHO (Luis, 10 dic; hoja 64).** El sueldo de un socio (sólo lo que paga el rancho) es fijo por semana
  desde un lunes (`socio_sueldo`, cambiar_reglas; cambiarlo es otro con otro «desde»; cero = deja de cobrar) y se GENERA
  cada sábado se trabaje lo que se trabaje; `socio_descuento` (una semana, con motivo, autorizar_pagos) baja lo generado;
  `socio_pago` (autorizar_pagos) baja la deuda y no es costo. Lo que se debe se CALCULA (`cuentasDeSocios`; los pagos tapan
  la semana más vieja). Costo = gasto general de administración (fuente `socios`, categoría `sueldos_socios`), nunca a
  una parcela; el pago va al flujo (`pagos_socios`). Se empezó de cero: lo de antes se acomoda por fuera. El sábado la
  administración contesta en el inicio si ya se pagó a cada quien (clase `socio` de `preguntas.js`). **QUIÉN LO VE LO
  DECIDE LA BASE**: superadministración, Dirección y quien tenga otorgado `ver_cuenta_socios` (sólo otorgado); a ningún
  otro teléfono le llegan los hechos `socio_*` (la regla de `eventos` se cambió sólo para esos tipos). **Nunca pongas
  nombres ni sueldos reales en el código ni en las pruebas** (el repositorio es público; un control automático detuvo
  un guardado por eso). Ataques: `pruebas/base/socios.test.mjs` (6); recorrido: `auditoria_socios` (29). Hoja 64 sin
  instalar hasta que Luis esté presente.
- **`src/vista.js`: VER LA APP COMO OTRO PERFIL (Luis, 14 dic: «un modo de vista para ver desde mi cuenta la vista de
  todos los tipos de cuenta… funcional… y regresar por la barra de arriba»).** Menú → «Ver la app como otro perfil»
  (sólo una cuenta de superadministrador; en computadora, al pie de la columna del menú): Dirección, Finanzas,
  Encargado, Agronomía, Bodega, y de campo (trabajador, cuadrilla, externo) diciendo DE QUIÉN. Arriba queda una franja
  («Viendo como …» + «Volver a mi vista», `<FranjaDeVista>`, siempre a la vista; «Salir» también regresa). Es la MISMA
  cuenta con las pantallas de otro perfil (`sesionDeVista`; `session` = la vista, `sesionReal` = la cuenta): **no toca
  ningún permiso de la base** — lo que se capture es DE VERDAD, sube con la cuenta que mira y la base lo valida con
  ESA cuenta, no con el perfil visto (así que la base le deja lo que al perfil de verdad le negaría: la vista enseña las
  pantallas, no prueba los candados; eso es de `pruebas/base/`). Queda dicho quién fue (`registradoPor.porCuenta`,
  `quien.porCuenta`, `_enVista`, y la bitácora). Lo sensible no se ofrece en la vista (`ponerPermisos` sin operaciones).
  No se guarda: recargar regresa; el acomodo del menú de la vista vive aparte (`vista-<rol>`) y no sube. Al teléfono
  del superadministrador le llegan TODOS los datos: lo que a un perfil se le esconde porque la base no se lo manda
  (la cuenta de los socios, el costo del producto del rancho a la bodega) aquí sí se ve. Recorrido:
  `pruebas/vista_navegador.py` (39).
- **LO QUE VA PEGADO ARRIBA, Y EL TELÉFONO ANGOSTO (Luis, 14 dic, con video de su teléfono: «una quinta parte de la
  pantalla inutilizable… el encabezado tapa los menús»).** `.screen` tiene su propio desborde y NO se desliza (se
  desliza la ventana): lo que vive DENTRO de `.screen` no se pega a la ventana, y un `top` distinto de cero ahí lo
  EMPUJA hacia abajo (tapa lo que sigue y deja un hueco arriba). **No le pongas `top` a `.top-bar` ni a nada dentro de
  `.screen`.** Pegado arriba sólo va lo que está FUERA, en este orden: `<BarraDeLaApp>` y `<FranjaDeVista>` (después de
  la barra: al revés dejaba su hueco). Las pestañas de la familia ya no existen (17 dic). Cambiar de pantalla empieza ARRIBA (`useLayoutEffect` sobre `page`; una
  pantalla que abre su formulario lo trae a la vista en su propio efecto, que corre después: `.ancla-de-forma`). **Su teléfono mide unos 309 puntos de
  ancho** (letra del sistema grande), no 390: `instalar_navegador.py` (32) y `vista_navegador.py` (43) ya traen un
  teléfono instalado de ese ancho que mide dónde cae cada pieza. Una pieza nueva pegada arriba se mide ahí.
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
  - **Vacaciones como pincel**: tocar el NOMBRE deja la `ausencia` de clase `vacaciones` de siempre (de ese día, autoriza
    quien la pone); no se pinta en grupo, no encima de trabajo pintado, y a quien la tiene no se le pinta trabajo.
    «quitar» la cancela con motivo.
  - **Ficha**: `nombreCompleto` y `correo` (el `nombre` sigue siendo como se le dice, y es el que casa con la raya).
  - **`src/pagare.js` + `<Pagare>` (Personal → Préstamos → «Pagaré para firmar»)**: arma el papel con lo registrado y lo
    que se escribe al imprimir (a la orden de quién y lugar se recuerdan en el aparato, `LLAVES.pagare`; vencimiento
    vacío = a la vista; por lo entregado o por lo que falta). No guarda nada, no cambia el préstamo, no lleva intereses,
    y el abono por semana va APARTE como control interno (dentro lo volvería una promesa con condiciones). Nombres
    reales de a quién se le paga nunca en el código.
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
- **`src/facturasBodega.js` + `FacturasBodega.jsx`: PEDIR FACTURA DESDE LOS TICKETS (Luis, 12 dic; construido el 15).**
  Punto de venta → «Facturas». Tres hechos: `bod_cliente_fiscal` (RFC, razón social, CP, régimen, uso, correo; se
  piden UNA vez y vale lo último), `bod_factura_pedida` (la bodega marca tickets de UN cliente: lleva la foto de sus
  datos fiscales, los tickets y los conceptos como se vendieron — mismo producto y precio, un renglón — y el total) y
  `bod_factura_hecha` (quien factura dice con qué RFC salió y su folio fiscal; el mismo folio no sirve dos veces). Un
  ticket no se pide dos veces ni cancelado; cancelar la solicitud (con motivo) deja libres sus tickets; al cliente
  general se le dictan los datos en la solicitud y no se le guardan. `facturadoPorEmisor` = lo que pasó POR AQUÍ en
  el año por RFC (no es lo del SAT, y se dice). **No timbra, no calcula impuestos, no mueve dinero y ningún módulo de
  dinero lo lee** (hay prueba). «Ya la hice» sólo se le ofrece a la administración (lo limita la app: la base no
  distingue estos hechos entre quienes ven la bodega). RFC y folios reales nunca en código ni pruebas.
- **`src/nominaBodega.js` + `NominaBodega.jsx`: LA NÓMINA SENCILLA DE LA BODEGA (Luis, 15 dic: «se les paga de la bodega,
  Benito lo ve… debe ser capaz de hacer todo lo que le permite el POS actual, y mejor»).** Punto de venta → «Nómina».
  NO es Pagos al personal del rancho (el perfil de bodega no lo ve, y ningún módulo de dinero del rancho lee esto: hay
  prueba). Hechos: `bod_empleado` (nombre y sueldo por semana; quitarlo es `activo: false`), `bod_adelanto` y
  `bod_nomina` (el pago de UNA semana —lunes a domingo— a UNA persona: sueldo, extras, bono con motivo, descuento con
  motivo, adelantos que se le descuentan, lo entregado y de dónde salió). **Lo entregado y los adelantos son gasto de
  la bodega por CÁLCULO** (`gastosDe` los devuelve con categoría «Nómina» y `_deNomina`): la caja, el reporte de
  gastos, el resultado y la cuenta con el rancho los cuentan una vez; no se crea otro gasto y «Nómina» no se ofrece
  como gasto suelto. **Nada se descuenta solo**: lo que debe de adelantos sólo se PROPONE («Todo»). Una semana se paga
  una vez; corregir = cancelar con su porqué y volver a pagar. El recibo dice que no sustituye un CFDI de nómina.
  Nombres y sueldos reales nunca en código ni pruebas.
- **Lo que hacía el programa anterior y faltaba (15 dic)**: `corregirFormaDePago` (`bod_forma_corregida`: sólo el
  mismo día, sin cobros y con la caja sin cerrar, con motivo; `ventasDe` aplica la última y dice cómo estaba antes),
  `reporteDelDia` (la cuenta de la Caja en texto, para mandar o imprimir), buscar ventas por cliente o folio entre dos
  fechas, y buscador en Gastos. Quitar una categoría de gasto de los botones (`bod_categoria_gasto`, `quitarCategoria`, vale lo
  último; no toca sus gastos) y «Igual que la última vez» (`ultimoGasto`, sólo llena). **Toda función del programa anterior permanece o mejora**: la lista está en
  `docs/POS.md`; si falta una, se construye antes de soltar el programa anterior.
- **A QUIÉN SE LE VENDE (Luis, 14 dic).** `clientesParaVender` (`bodega.js`): por cliente, compras en 90 días (aquí,
  más las del programa anterior mientras su última compra de entonces tenga menos de 90 días), la última y qué suele
  llevar; `frecuente` desde `FRECUENTE_DESDE` (4, PROVISIONAL). Lo de antes es `bod_cliente_antes` (parte «historia»
  del respaldo: veces, última, forma de pago y productos con su último precio; identificador por cliente y fecha del
  respaldo: uno más nuevo lo pone al día). No es venta ni entra a ninguna cuenta (hay prueba). `loDeSiempre` y
  `masVendidos` caen a esa historia mientras aquí no haya ventas. En Vender el buscador de clientes está SIEMPRE (ya
  no hay «Otro cliente…»): arriba los que más compran, teclear filtra, Enter escoge, y un nombre que no está se da de
  alta ahí. Sólo acomoda e informa: no cambia precios ni condiciones.
- Qué hacen otros programas agrícolas y qué se trajo de ellos: `docs/OTROS-PROGRAMAS.md`.
- **`src/respaldoPos.js` + `PasarDelPos.jsx`: PASAR LOS DATOS DEL PROGRAMA ANTERIOR DE LA BODEGA (Luis, 14 dic: «cambia la
  regla… no estoy en contra de que haya nombres, sólo que no estuvieran en el código»).** Punto de venta → pestaña
  «Ticket» (sólo administración): se abre el respaldo JSON del programa anterior EN EL APARATO y se PROPONE qué pasar:
  productos (sin los de prueba; uno que llegó del rancho Y de terceros pasa como DOS: «X» y «X (comprado)»), su precio
  como precio del día, clientes, proveedores de terceros, lo que cada cliente ya debía nota por nota
  (`bod_nota_anterior`: entra a Por cobrar y se cobra como cualquier nota; NO es una venta) y lo que se le debía a cada
  proveedor (`bod_saldo_proveedor`), con FECHA DE CORTE; y lo vendido de antes por mes y de quién era
  (`bod_historico`, sin nombres; el origen sale del lote del que salió cada venta). Quién es «el rancho» entre los
  orígenes lo dice una persona (se propone el que se llama así, palabra completa: RANCHEROS no). **No se pasan**: las
  existencias (conteo físico), la cuenta con el rancho del programa (se enseña; con qué saldo empezar lo decide la
  familia), los usuarios, ni ventas/compras/gastos como hechos de hoy. Identificadores fijos: pasarlo dos veces es lo
  mismo. Los nombres de clientes de la bodega SÍ viven en los datos (sólo los ven administración, Dirección y la
  bodega, por la hoja 65); **en el código y en las pruebas, nunca**. El respaldo real no va al repositorio. En la
  cuenta con el rancho, el efectivo depositado al banco cuenta igual que el llevado al rancho (lo dijo la bodega).
  Lo comprado a terceros arranca con el costo por kilo que le tenía el programa (`costoInicial` del producto; vale
  hasta la primera compra de aquí, que lo promedia; lo del rancho no lleva). **En reparto** (`enReparto`,
  `regresoDelReparto`, `repartidores`; lo dijo la bodega): el pedido por teléfono sale «pendiente de pago» y «por
  entregar» con quién lo lleva (se ofrece de un toque quien ya ha llevado); en Por cobrar, al regresar, UN toque lo
  entrega y dice cómo quedó: trajo el efectivo o el cliente transfirió (entrega + cobro) o firmó (entrega, queda a
  crédito). **La cuenta con el rancho arranca con el saldo del programa** (Luis, 14 dic; `bod_saldo_rancho`: lo que le
  «compró» menos lo que le «abonó»; se puede desmarcar al pasar los datos para empezar de cero).
  **`src/gruposBodega.js`: CÓMO SE VENDE (Luis, 14 dic: «que salga Ajo nomás… se mueve el calibre y se mueve el precio
  solito… y la opción de si es producto de Agroselectos o no»).** Por dentro NADA cambió: cada calibre de cada dueño
  sigue siendo un artículo con su existencia, su costo y su cuenta. Un artículo dice cómo se vende (`grupo`,
  `variante`, `enTicket`; Productos → «Cómo se vende», y al pasar los datos «X #8» = calibre #8 de X): al vender sale
  UN botón por producto, en su renglón los calibres (cambiarlo cambia el artículo y el precio vuelve a ser el suyo) y,
  si ese calibre existe del rancho Y comprado, la casilla «Es de Agroselectos»: nace marcada si hay mercancía del
  rancho anotada; si no, sin marcar, y se puede marcar con su advertencia (`origenPara`: avisa, no bloquea). El
  ticket dice `enTicket` (nunca «comprado»). Precios del día: un renglón por calibre que escribe a los dos dueños
  (`preciosPorCalibre`). **No juntes artículos de distinto dueño en uno solo**: se perdería qué es del rancho.
  Recorrido: `auditoria_pos` (154).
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
  Sólo es el efectivo: se dice en cada lugar. Desde el primer día con mano de obra propia en la app, la raya ya no se
  cuenta (`primerDiaDeLaApp`). Importar documentos → «De la raya al costo» (`RayaAlCosto.jsx`): qué parcela es cada lugar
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
  no se lee; una que ya pasó y casi no trae días cuenta lo pagado sin día ni parcela, y se dice. La lista de la derecha
  (otras personas con importe fijo) y la cuenta de la caja de esa hoja NO se leen: falta que el rancho diga qué son.
  No crea pagos, préstamos ni actividades. El archivo real no va al repositorio. Prueba: `bitacoraNomina.test.js`.
- **LA CIFRA DEL INICIO DICE DE CUÁNDO ES (Luis, 12 dic; `src/periodos.js`).** La utilidad del inicio del administrador sumaba
  todo lo registrado sin decirlo (con la raya de un año salió una pérdida de millones sin fecha). Ahora trae un selector:
  esta semana · semana pasada · este mes · mes pasado · 3 meses · este año · año pasado · todo lo registrado, y dice sus
  fechas. Con periodo, la cuenta es `ingresosDe` − `costoDe(...).rancho` (las del cierre de mes); «todo» sigue siendo
  `resultadoDe`. Lo escogido se recuerda en el aparato (`LLAVES.periodoInicio`). El inicio tiene que seguir cabiendo en
  menos de dos pantallas (`menu_navegador`).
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
  la primera opción de «17X350 O 19X350»; «35O» es 350); **GO = mantenimiento** («TRAC ALTO» dice qué tractor:
  `trabajoGeneralDe`) **y GA = ganado** van a general, no a una parcela; el cultivo que Luis ya dijo en «Claves de las
  rayas» (MA = Maíz amarillo, TR = Jitomate…) manda sobre cómo empieza la palabra (`cultivoConCatalogo`). Papeles ya deja
  escoger un Excel y dice que va en Importar. Recorrido: `raya_costo` (25).
- **`src/propuestas.js`: LO PROPUESTO PARA MAÑANA** (El día → Reparto): riego que ya toca (`cultivo.riegoCadaDias` +
  `riegoNecesario`), etapa que empieza (`cultivo.fenologia`), lo del plan del cultivo (`cultivo.plan`, lo escribe Fito
  en Variedades) que no se ha registrado, y helada o lluvia fuerte de mañana. Cada una con su porqué. No crea tareas
  ni manda a nadie. `auditoria_propuestas`.
- **`src/visitas.js` + pantalla «Visitas» (página `visitas`): EL SATÉLITE SEÑALA, LA GENTE TOMA FOTOS, FITO DECIDE.**
  En el satélite, «¿Dónde conviene ir a ver?» (`puntosParaVisitar`: la zona más baja de la lectura y un punto sano;
  `DIFERENCIA_MINIMA` provisional) → `visita_campo`. Quien va ve metros y rumbo, marca lo que ve y toma fotos guiadas
  (`revisarFoto` rechaza borrosa u oscura en el teléfono) → `muestra_campo`. `diagnostico_campo` = lo que dice Fito.
  La lectura con IA de las fotos (`hipotesis_ia`) NO está conectada: necesita su función del servidor. `auditoria_visitas`.
- **`src/reporteCaja.js` + «Caja de la bodega» (página `caja-bodega`)**: el PDF «Reporte de caja» del punto de venta de
  Aguascalientes se lee en el teléfono, se revisa con su propia aritmética (tarjeta de crédito contra detalle, ventas,
  efectivo, lo por cobrar contra el día anterior) y queda como `corte_bodega` (id fijo por día). Sólo totales: NUNCA
  nombres de clientes ni teléfonos. No crea ventas ni cobros. `auditoria_caja_bodega`.
- **`src/almacenEventos.js`**: los eventos NO viven en el cajón de 5 MB: viven
  en IndexedDB (`LLAVES.eventos`), uno por renglón (`useCajon`). De la nube se
  bajan aparte, sólo lo nuevo y por páginas (`leerEventosDesde`), cada 2 min.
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
- **De la raya se enseña el NOMBRE de la actividad, no su clave** (Luis, 17 dic: al enseñarle el detalle a su papá salían
  «A08»): `nombreDeActividad` (`costoRaya.js`) la lee con lo que una persona ya dijo (`clave_aprendida`) en esa fecha;
  lo que nadie ha dicho se queda como venía, y la clave original queda en `_deRaya.clave`. Y con el nombre del catálogo
  (`nombreDelCatalogo`, `MISMA_ACTIVIDAD` en `actividades.js`, Luis 17 dic «sí, júntalas»): «Deshierbar» es «Deshierbe»,
  «Regar» es «Riego»…, así que en los reportes cuentan como una.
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
- **Una clave mal escrita en la raya se lee por la semana de esa persona** (`claveDelDia`, `costoRaya.js`; Luis 18 dic:
  «AA08 se les fue una A de más, A62 se fue chueco, 24 SF3 es A24… revisa con la misma semana»): sólo para una clave que
  nadie ha dicho; se prueban letra repetida, dos números volteados y el número sin la A (también dentro de lo escrito), y
  se acepta UNA sola si esa persona la escribió otro día de esa semana y es conocida. Lo escrito queda en `_deRaya.clave`
  y el porqué en `_deRaya.corregida`. Los almácigos abren la temporada del chile (`ES_SIEMBRA`).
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
    que alguien toca «La comida (13–14) fue descanso». Sólo avisa; decirlo sigue siendo un toque de una persona. Si debe
    ser regla del rancho es decisión pendiente (va con los cortes, con Miguel): **no lo aclares solo**.
  - En un papel que se firma la semana va en palabras: `periodoEnPalabras` («del lunes 7 al domingo 13 de diciembre de
    2026»), en la hoja para firmar y en la ventana del pago. El navegador de semanas de Pagos sigue con la fecha corta.
  - En el recorrido, el reloj de la nube de imitación avanza ANTES que el del teléfono (`avanza`): si no, la app mide
    —bien— que el teléfono va adelantado y lo dice.
  - **El sábado y el domingo son días cortos (Luis, 7 dic: «el sábado se trabaja hasta las 3 más o menos, a lo mejor
    antes… ese día se paga»; el domingo es raro y va incluido en el salario, sin prima aparte).** Reglas `horas_sabado` y
    `horas_domingo` (6, PROVISIONALES): desde cuántas horas la salida NO se pone a revisar. Sólo eso: el pago sigue siendo
    su día completo, y no cambian las horas adicionales ni el pago por hora (`horasDelDia` en `manoDeObra`).
  - **Pendiente, y es decisión del rancho**: un día que no se trabajó para nadie (festivo).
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
- **EL AGRÓNOMO DICE QUÉ HAY SEMBRADO (Luis, 5 dic: «adelante con todo»; hoja 60).** Lo que se le dio, y nada más: dar de
  alta y corregir SIEMBRAS (el Calendario es suyo también: `PANTALLAS_DE.agronomo`), borrar sólo las que subió su cuenta,
  y de una PARCELA que ya existe sólo sus hectáreas y su cultivo. **La letra chica vive en `permisos_rol`** (tres columnas:
  `solo_cambia` = al corregir sólo cambian esos campos · `nunca_toca` = campos que ese perfil no pone ni cambia ·
  `borra_lo_suyo`) y la aplica la BASE con el candado `cuidar_campos` (`b_cuidar_campos`, en cada tabla que tenga letra
  chica; hay prueba). Lo que no le toca **se queda como estaba, no se rechaza**: el teléfono sube el renglón entero y
  puede traer una copia vieja; rechazarlo dejaría sus hectáreas «sin subir» para siempre. El PRESUPUESTO de un ciclo es
  de la administración: al agrónomo no se le enseña (`esAdmin` en el Calendario) ni entra aunque lo mande.
  - **Quien corrige y no da de alta también sube**: la app sube «encima de lo que haya» y PostgreSQL revisa primero la
    regla de ALTA aunque el renglón exista. La regla «crear parcelas» acepta además el renglón que YA EXISTE de quien
    puede corregirlo. **Una combinación nueva de «editar sin crear» en otra tabla necesita lo mismo**: la prueba
    `quien_puede_corregir_y_no_dar_de_alta_sube_su_correccion…` (contrato) falla si falta.
  - `borrar_registro()` se redefinió: con `borra_lo_suyo` borra sólo lo que tiene `creado_por` = su cuenta, y ya dice la
    verdad sobre si borró algo (antes contestaba «sí» siempre).
  - **Una hoja CAMBIA lo que existe; no lo quita para volverlo a poner**: `alter policy` y `create or replace trigger` /
    `function`, no `drop … ; create …`. Así no hay un instante sin regla ni sin candado, y si lo que se iba a cambiar no
    existe, la hoja truena en vez de dejar dos reglas. La hoja 60 se reescribió así (misma base: siete huellas iguales).
  - Ataques: `pruebas/base/agronomo.test.mjs` (12). La nube de imitación ya aplica la letra chica (`con_letra_chica`),
    anota quién dio de alta cada renglón, conserva la lápida al subir encima y **pide permiso para borrar**.
  - `siembraNueva` (`ciclos.js`): UNA forma de siembra, para el Calendario y para las preguntas.
    `<LoQueFaltaDeLasParcelas>` (`piezas.jsx`): hectáreas y cultivo de una sentada, en Arranque → «Qué falta» y en
    «Estado de parcelas» (administrador y agrónomo).
  - **Una aplicación en una parcela sin hectáreas ya no se calla** (`GestionAplicaciones`): las dosis van por hectárea,
    y con la superficie en cero no descontaba producto ni cargaba costo, sin decir nada. Ahora lo dice, deja poner las
    hectáreas ahí mismo y, si se guarda así, avisa antes. El total de cada producto se saca AL GUARDAR.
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
- **LA PUERTA DEL CONTADOR (5 dic).** Quien sube una factura en Papeles casi nunca sabe si eso llegó a la bodega: dice
  «ahora no», el gasto queda `por_clasificar` y **se vuelve pregunta** para la administración del rancho. Lo que salió de
  recorrerlo y no se rompe:
  - **A un papel que ya es gasto se le da entrada después** (`faltaEntrada`, `abrirAlmacenDe`, `almacenDe` en
    `BuzonPapeles`; pestaña «Por revisar»), UNA vez: el papel queda marcado (`alAlmacen`).
  - **La mercancía de una factura no es otro dinero que sale**: su entrada nace con `egresoId` → `yaEsEgreso` (`setInv`).
    Antes la compra salía dos veces del flujo y duplicaba «lo comprado» en cuanto el artículo tenía costo en el catálogo.
    Y lleva identificador fijo (`idFijo`: `alm_entrada-papel-<lectura>-<i>`): dos teléfonos la meten una vez.
  - **Un artículo dado de alta y su entrada en el mismo instante**: `add("inventario")` lo deja a la vista de `setInv` de
    inmediato (antes la entrada no se registraba y la pantalla decía «entró al almacén»).
  - **Un artículo nuevo dice QUÉ ES** (`CAT_LABEL`, `CAT_EMOJI` en `piezas.jsx`): entraba como «insumo» a secas, y un
    fungicida así nunca pedía su reentrada.
- **La librería de Excel se carga hasta que se usa** (`cargarXlsx` en `excelLoader.js`, 28 nov): sale en su propio
  archivo (~430 kB menos en el principal). **Nunca `import * as XLSX` arriba de un archivo**: toda función que la use
  es `async` y empieza con `const XLSX = await cargarXlsx()`. A administradores, Finanzas y al agrónomo (sube su bitácora de Excel) se les baja sola a los 15 s
  con señal, para tenerla guardada sin internet; quien la pide por primera vez sin señal recibe el aviso.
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
- **`src/cajeros.js` + `pantallas/QuienCobra.jsx`: QUIÉN COBRA EN LA CAJA DE LA BODEGA (Luis, 16 dic: «una sola máquina,
  una sola caja, como cinco personas»).** Quien administra la bodega da de alta a su gente desde su teléfono (Punto de
  venta → «Personal de caja»: `bod_cajero`, baja con motivo `bod_cajero_cambio`, quitar un PIN olvidado
  `bod_cajero_pin_borrar`). NO son trabajadores del rancho. La computadora de la caja se liga UNA vez con la cuenta de la
  bodega (`LLAVES.cajaBodega`, vale sólo para ESA cuenta; un administrador no liga); ahí no se vende sin escoger quién
  cobra y poner su PIN (la primera vez cada quien pone el suyo: `bod_cajero_pin` guarda SÓLO la huella PBKDF2; para
  cambiarlo pide el de antes; seguidos o repetidos no; cinco mal = cinco minutos). Arriba dice «Cobra: X · Cambiar»; a
  los 15 min sin tocar vuelve a preguntar. Lo hecho se firma con la persona a cuenta de la cuenta (`quienDe` con
  `session.cajero` → `quien.porCuenta`, que `nuevoEvento` ya conserva). En la Caja, «Lo que cobró cada quien» (`porCajero`,
  de referencia: la caja es una). Fuera de la caja el PIN no abre nada; desligar cierra la sesión. Benito sí puede vender
  desde su teléfono con su cuenta (Luis). Un PIN de caja dice quién cobra en una máquina ya abierta por la cuenta: no es
  la puerta. Recorrido: `pruebas/caja_personas_navegador.py` (19).
- **ADMINISTRACIÓN DEL RANCHO (hoja 66, instalada el 17 dic; Luis, 16 dic; `docs/ADMINISTRADOR-DEL-RANCHO.md`).** Segregación de funciones: el
  perfil `admin` ve y opera todo lo del rancho como el superadministrador, MENOS cambiar reglas y cerrar el mes
  (`FUERA_DEL_ADMINISTRADOR` en `eventos.js` = `fuera_del_administrador()` en la base; se le pueden otorgar) y menos lo
  del sistema (cuentas, perfiles, permisos, topes, fallos, inicio, restaurar). En Cuentas se invita así o se le cambia
  el perfil a otra cuenta (con porqué, a la bitácora); la cuenta lo toma sola. **Una pantalla o función que sea del
  sistema y no de operar se guarda con `es_superadmin()` en la base y `permisosVivos().rol === "superadmin"` en la app;
  una operación sensible nueva que NO deba venir con ser administración del rancho se agrega a las dos listas.**
  Recorrido: `pruebas/administrador_navegador.py` (20); ataques: `pruebas/base/administrador.test.mjs`.
- **`src/pdf.js`**: leer PDF. **Se carga con `import()` dinámico** — pesa ~365 kB
  y sale en su propio archivo, así que sólo lo baja quien abre un PDF. El
  tractorista que nada más captura diésel nunca lo descarga.
- **`src/lectorPapeles.js`**: la cascada de verdad (toca cámara, códigos y red).
  Ver más abajo.
- **Backend**: Supabase (PostgreSQL + auth). `src/supabase.js` (cliente),
  `src/dataApi.js` (lectura/escritura por tabla).
- **Excel**: `src/excelLoader.js` (plantillas, importación, pólizas CONTPAQi).
- **Estilos**: un único template string `const CSS` en `src/estilos.js`. No hay
  Tailwind ni CSS externo.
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

## Datos

- **Estado local**: `localStorage`, en un cajón propio por ESPACIO (un espacio =
  un proyecto de Supabase). Las llaves salen de `LLAVES` en `src/supabase.js`
  (`agro_v8:<espacio>`, `agro_cola_v8:<espacio>`…). **Nunca escribas una llave a
  mano**, y nunca `localStorage.clear()`: en el teléfono vive aparte lo de antes
  (`agro_v7` y su cola), que la app no lee, no sube y no borra.
- **Sincronización**: escribe local + encola a la nube. `TABLAS_NUBE` en `App.jsx`
  y `TABLAS` en `dataApi.js` **deben coincidir siempre**.
- **Columnas**: las tablas de Supabase tienen columnas fijas; todo campo extra
  viaja dentro de la columna JSON `datos`. Por eso se pueden agregar campos nuevos
  sin migración (ej. la ficha de agroquímicos de Fito).
- **55 colecciones que sincronizan** (62 tablas con las de reglas). Si agregas una colección nueva: regístrala en `INITIAL`,
  `TABLAS_NUBE`, `dataApi.TABLAS` y `COLUMNAS_REALES`, **y escribe su SQL**
  en `supabase/` siguiendo el patrón de `17-tabla-config-contpaqi.sql`
  (id/datos/actualizado), pero con las reglas de acceso de la hoja 24
  (`puede()`), no `tiene_perfil()`. La instalas tú (ver "Infraestructura
  propia"); si no, el dato se queda solo en el teléfono.
- `supabase/14-verificar-tablas.sql` comprueba que todas existan. Actualízalo
  cuando agregues una.

## Trazabilidad (el corazón del sistema)

Cadena de estibas: **barbecho → limpia → relimpia → calibre**. Cada estiba tiene
código (`AS-B/L/R/C-###`), saldo, y apunta a sus padres vía `consumos`.
`rastrearOrigen()` sube recursivamente hasta la parcela.

- `crearEstiba(data, add, upd, {fase, cajas, cultivo, parcelaId, consumos, ...})`.
- **`noDescontar: true`** registra el vínculo de trazabilidad sin restar saldo del
  padre. Se usa entre limpio y calibre porque **son cajas de distinto tamaño**
  (plástico vs cartón) y la relación no es 1:1. El saldo de limpio solo se ajusta
  con **conteo físico**.
- `saldoDe(e)` = `e.saldo ?? e.cajas`. Estado "consumida" cuando llega a 0.

## Corrida de ajo — el módulo crítico

Un solo componente `CorridaAjo` con cuatro pestañas: corrida en vivo, calidad,
categorías aparte, administrar. **No lo vuelvas a separar** — se unificó a
petición expresa de Luis porque control y operación son la misma faena.

**Calibres**: `CALIBRES_CORRIDA` = 5–11 (cuentan para el rate).
`CATEGORIAS_APARTE` = Corona, Grano, Deshecho/segunda, Pata de perro, Bombón (no cuentan para el rate).
**También se venden, sin precio fijo (Luis, 23 nov)**: entran al AJO TERMINADO como un lote por categoría
(`entradaTerminado`, calibre = la categoría) y salen en embarque o venta con el precio de ese día; ya no van al almacén. El calibre 12 no existe, se eliminó.

**El bug del Excel de Migue (resuelto, no lo reintroduzcas)**: su hoja calculaba
el consumo restando inventarios, así que al agregar limpio a media corrida el rate
se desplomaba a 0. Aquí el rate se mide como **cartón producido acumulado ÷
tiempo**. Agregar limpio mueve el ETA, nunca el rate. Hay prueba: 150 cajas, 20 en
5 min = 4.0/min; agregas 20 más → sigue 4.0.

**Conteo físico (método real de Migue)**: cada cierto tiempo cuenta las cajas de
limpio que quedan. Ese conteo recalibra la proporción cartón/plástico con datos
medidos, no estimados. Tres formas: botón manual, recordatorio cada N cajas
(configurable), y deducción al vaciar una tarima (con confirmación). Mientras no
haya conteo, la proporción se marca "~ estimado" en ámbar; con conteo, "✓ real".

**Pool de tarimas**: varias tarimas "en la mesa". Modo **preciso** (eliges de cuál
corres, traza perfecta) o **revoltura** (corres de todas; al cerrar calibre reparte
proporcional según saldo — la traza sigue llegando a parcela, distribuida). Alta
rápida para tarimas limpiadas durante la corrida.

**Ciclo de 15 minutos**: recordatorio de corte → sugerencia de muestreo de calidad
→ Migue ajusta el ritmo de la corredora (bajo/medio/alto), que queda registrado
junto a la calidad.

**La calidad y su origen (Luis, 23 nov)**: cada muestra de calidad guarda qué había en la mesa, de qué parcelas venía (la
traza de las tarimas, `origenDeLaMesa`) y el ritmo. «Calidad por origen y ritmo» (`calidadPorOrigen`, % por cabezas) y la
tendencia (`tendenciaDeCalidad`) sólo dicen datos: cómo venía, cómo viene, a qué ritmo y de dónde; ya no sugiere bajar ni
subir el ritmo. Las muestras de antes, sin origen, no se le pegan a ninguno.

**Regla de diseño innegociable**: la app **informa, Migue manda**. Muestra la
tendencia ("la calidad bajó de 95% a 88%, ibas a ritmo alto") pero **nunca ordena**
"sube el ritmo". Su criterio de experto ve cosas que la app no. Si la app manda y
se equivoca, pierde la confianza de todos.

## Cierre de la versión 1.0 (21 nov) — lo que quedó y no se rompe

Estado, alcance y veredicto: `docs/ENTREGA-1.0.md`. Guía para operar, respaldo y la prueba de campo: `docs/OPERACION-1.0.md`.
**Funcionalidades nuevas congeladas** hasta que la 1.0 opere: sólo se corrige P0 y P1.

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
- **Alta de personal**: `revisarAlta` (nombre, sueldo, PIN de 4 a 8 números y que no lo tenga nadie más; también al
  editar la ficha) y `sueldoDeAlta` (el sueldo vale desde el día del alta). **Mandar una tarea** no la repite (`yaMandada`).
- **Teléfono compartido**: la sesión con PIN de trabajador, cuadrilla o externo se cierra sola a los 5 min sin tocar
  (`debeCerrarse`); nunca la del encargado ni la de quien entró con cuenta. `cerrarSesion` no espera sin límite
  (`conLimite`): sin señal también se sale.
- **Respaldo**: lleva SÓLO lo capturado (`soloLoCapturado` sobre `rawData`), nunca lo calculado. Restaurar reemplaza el
  aparato Y vuelve a subir todo con `subirColeccion` (mismo id: no duplica). **Ya no existe «Reiniciar datos»** ni poner
  el inventario en cero: no los vuelvas a poner. Otra base = `herramientas/respaldo-a-otro-espacio.mjs`.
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
- **Un abono a un crédito no se borra**: `cancelar("creditos", id, etiqueta, { abonoId })` lo cancela con motivo y
  bitácora (y la venta del abono en especie). `saldoCredito` y el flujo no cuentan lo cancelado; un abono sin `tipo`
  es de dinero. **Dos versiones de un crédito se UNEN** (`unirCredito`: abonos de los dos lados; cancelado gana), al
  subir (`guardarRegistro` lee la nube antes) y al bajar (`mezclarConNube` → `porSubir`). No vuelvas a escoger una.
  Lo mismo los cobros de un embarque (`unirEmbarque`): toda colección cuyo registro lleva una lista que crece desde
  varios teléfonos se da de alta en `UNIONES_DE_REGISTROS` (`calculos.js`).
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
- **La corrida en vivo se guarda en el teléfono** (`src/corridaViva.js`, `LLAVES.corrida`): cajas contadas, tarimas en
  la mesa, cortes, conteos y estibas cerradas del día. Salir de la pantalla o recargar la retoma (sólo la de HOY y sin
  terminar); al terminar el día se borra. Si agregas estado nuevo a la corrida que deba sobrevivir, agrégalo a
  `CAMPOS_DE_CORRIDA_VIVA` y al efecto que la guarda. Recorrido: `pruebas/auditoria_bodega_navegador.py` (46), una
  corrida simulada completa de la parcela al cobro. **Ajustar el ajo terminado pide motivo.**
- **`src/disenador.js`: EL DISEÑADOR DE REPORTES (Luis, 18 dic)** — Reportes → «Diseñar un reporte». Lee los MISMOS
  renglones que los ciclos (`renglonesConCiclo` en `ciclosDelRancho.js`, `useRenglonesConCiclo`): no hay otra cuenta.
  Periodo (`periodoDe`: semana, mes, año, año agrícola agosto–julio, otras fechas), filtros (cultivo, ciclo, parcela,
  actividad, momento), hasta cuatro niveles de agrupación, tres de detalle y qué cuenta (costos, ingresos, columnas por
  concepto). `armarReporte` dice si los grupos suman exacto el total (`cuadra`). Los diseños se guardan en el aparato
  (`LLAVES.reportesGuardados`) y salen en PDF con `hojaDelDiseno` + `HojaPdf`. «Sin cultivo» va siempre al final.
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
- **Una venta cobrada en especie o «contra deuda» no es dinero que entra** (`COBROS_SIN_DINERO`): cuenta en el
  resultado y no en el flujo (`ventasSinDinero`).
- **Banco, Socios y ¿Alcanza? NO son del encargado** (Luis, 22 nov; hoja 54 instalada): fuera de su menú y de sus
  pantallas, y la base le niega `estados_cuenta`, `titulares`, `bolsas` y `aportaciones`. No se los regreses.
- **Tampoco son de Finanzas por serlo (hoja 55, instalada)**: la base sólo deja CONSULTAR esas cuatro tablas a una
  cuenta de Finanzas con el permiso `consultar_banco_y_socios` otorgado (sólo otorgado, se da en Arranque → Cuentas).
- **Una compra entra al almacén como MOVIMIENTO, nunca escribiendo la existencia** (22 nov): «Registrar la compra» de
  una solicitud escribía existencia y promedio ya calculados con `aplicarLote`, que no pasa por las protecciones de
  `upd` — lo comprado no subía y el costo de lo consumido cambiaba hacia atrás. Ahora usa `movimientoDeSiempre` con
  identificadores fijos por solicitud y renglón. **`aplicarLote` no es para `inventario` ni para `eventos`.**
- **La misma compra no sale dos veces del flujo** (`gastosDeLaMismaCompra`, `ligarEntradaAGasto`, `resultado.js`): una
  entrada con costo en Inventario y un gasto de insumos del mismo importe (±3 días) se PROPONEN como la misma compra
  en Inventario → Entradas; una persona lo dice. No se liga solo.
- **Lo aplicado con producto del almacén sale en «Insumos consumidos»** del resultado (no en «Gastos capturados a una
  parcela»): mismo total, otro renglón.
- **Usar lo del almacén no es dinero que sale** (`esConsumoDeAlmacen`): el gasto que nace de una aplicación con
  producto del inventario (`deInventario`, `aplicacionId`, `indicacionId`) es costo y NO va al flujo.
- **Una merma o un faltante vale lo del día en que pasó** (`costoEntonces`), como un consumo; lo recibido sin precio
  no se valúa al promedio (`valorDelInventario` lo deja fuera hasta valuarlo); alta de artículo: `revisarArticulo`.
- Recorridos de auditoría: `auditoria_pagos` (40), `auditoria_almacen` (45), `auditoria_semana` (26),
  `auditoria_agronomo` (23), `auditoria_identidad` (27), `auditoria_entregas` (13). Todos con cuentas, nube de imitación, recarga y segundo aparato.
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
  (`src/repetidos.js`, `quizaRepetidos`); una persona cancela el que sobra o dice «son distintos». Nada se quita solo.
- **UN IDENTIFICADOR OCUPADO NO SE PISA (hoja 56, instalada el 22 nov).** El azar del teléfono no es la protección: la
  BASE lo es. Todo registro con identificador hecho al momento nace con una marca (`_nace`, `conNacimiento`; `upd` y
  `aplicarLote` la conservan con `conservarNacimiento`); el candado `a_cuidar_identidad` (todas las tablas con `datos`,
  también `eventos`) rechaza con `identificador_ocupado` cualquier registro que llegue a un identificador ocupado con
  otra marca o sin ella. La cola lo aparta de inmediato y lo dice; al bajar, `mezclarConNube` REUBICA el registro de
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
- **Cada cobro de un embarque es un hecho propio**: identificador, importe, fecha, `registradoPor`, `capturado`,
  `ingresoId` (y `abonoId`); la venta lleva `liquidacionId`. Recorrido: `auditoria_cobros` (15).
- **LA HOJA DE PAGOS QUE SE FIRMA (Luis, 22 nov; salió de su lista de nómina en papel).** Pagos al personal → «Hoja para
  firmar»: le corresponde · abono a préstamo · transferencia · efectivo · préstamo nuevo (con su abono por semana) · le
  queda debiendo (`deudaAlCierre`: el abono de una semana cuenta en ESA semana) · falta por entregar · firma, con la
  leyenda de que no sustituye el CFDI. **Nadie escribe lo que se puede calcular.** El pago va en partes, cada una su
  propio `pago_personal` con su medio (`registrarPagoEnPartes`: lo dispersado y el efectivo). **Prestar en un paso**
  (`prestarDeUnaVez`, botón «Prestarle», sólo con `autorizar_prestamos` Y `autorizar_pagos`) deja los TRES hechos de
  siempre a nombre de quien prestó; la entrega se arma sobre la autorización recién hecha (`entregaDe`), porque con
  servidor todavía no trae sello. «En cuántas semanas» = `abonoSemanal`: `abonoAcordado` lo SUGIERE al pagar («Usarlo»
  llena el descuento) y **nunca se descuenta solo**. **Lo que ya se debía al arrancar** es `prestamo_saldo_inicial`
  (Personal → Préstamos → «Lo que ya debían»; sensible, `autorizar_prestamos`, hoja 57): fecha de corte, quién responde,
  evidencia; uno por persona; se corrige con `corregirSaldoInicial` (motivo) y el préstamo conserva el identificador del
  primero para que sus abonos sigan contando; NO entra al flujo (el dinero salió antes). Recorrido:
  `auditoria_hoja_pagos` (39).
- **EL SUELDO DE LA SEMANA ENTRE 6 (Luis, 22 nov):** «para asignar la totalidad del sueldo semanal entre las
  actividades». La ficha lleva `sueldo_semana`; `sueldoVigente` da a cada día de su calendario su PARTE (`parteDelDia`,
  `repartirDinero`: la semana completa suma exacto y el centavo que sobra va al último día), un día fuera de su
  calendario vale el promedio, y `sueldo_dia` es ese promedio (`conSueldoSemanal` al dar de alta o editar). Quien no
  tiene `sueldo_semana` sigue igual que siempre.
  **Las prestaciones van sobre la semana ÷ 7 (Luis, 23 nov: «ése es el verdadero salario diario»)**: `diarioDeLey`
  (`sueldoVigente().deLey`) es la base de aguinaldo, vacaciones, prima vacacional, prima de antigüedad y salario
  integrado (todo pasa por `condicionesDe().baseDe`). Pago y costo siguen ÷ 6: faltar un día deja de pagar semana ÷ 6 =
  1 1/6 días de ley, y eso no es un descuento automático, es no pagar un día que no se registró. La «base de aguinaldo»
  de la ficha sigue mandando sobre la regla.
- **«Sueldo» a secas no es sueldo por día** (`sueldoEsPorDia`, importación): una hoja «Empleado | Sueldo» propone la
  ficha SIN sueldo y lo dice; y en una lista de pagos un apodo de dos letras ya es nombre.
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
  `borra` (no se borra nada), lo que todavía no pasa no se pinta, con la semana cerrada no se pinta. Los cortes son la
  regla `cortes_dia` (tres · dos · cuatro), **PROVISIONAL hasta validarla con Miguel**. El modo «plan» (a qué va cada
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
  `auditoria_cortes2` (31). A quien ya se fue (su última marca es una salida, `seFueAntes`) no se le pinta EN GRUPO
  (repetir, pintar a todos, copiar ayer, el plan); su celda sí. Si a media mañana sólo se le pudo poner la entrada por lo
  pintado, el mismo botón le pone la salida cuando acaba su último corte. **La cuota por hora de una máquina** (lo que «Registro de varios» cargaba
  con `costoMaq`) no la carga la tabla: el operador en el vehículo lleva su costo REAL a la parcela que se dijo.
- **`src/espera.js`: EL TIEMPO ESPERANDO TAREA (Luis, 23 nov)** — Mano de obra → «Tiempo esperando tarea». Sale de
  `manoDeObra` (los ratos sin asignar dentro de la jornada): al llegar (entrada → primera asignación) y entre tareas (fin →
  siguiente), en horas y en pesos: «lo que un plan hecho de víspera podría ahorrar». Aparte y sin contar: después de la
  última tarea, la comida entre cortes y lo aclarado con otra causa; «espera» aclarada = confirmada, sin aclarar = posible.
  Sólo informa; ningún módulo de dinero lo lee (hay prueba). Es grueso hasta que haya registro en tiempo real: se dice.
- **`src/gps.js`: CHECAR DESDE EL TELÉFONO PROPIO (Luis, 22 nov; construido el 23 nov).** Un administrador activa a la
  persona en su ficha (`checaConGps: "si"`, `ranchoId` = su rancho de siempre); al salir de su cuenta en el teléfono de esa
  persona, el encargado lo liga COMO SUYO (la persona escribe su PIN → `vinculo.soloDe`). Ahí sólo ella checa, con su
  PIN, y la ubicación del teléfono dice dónde está (`dondeEstoy`): en su rancho, marca normal con posición, precisión y
  distancia; en otro, pide a qué fue (`motivo`); lejos de todo rancho, NO se registra; poca precisión, la marca queda
  `porRevisar`. Radio y precisión: reglas `gps_radio_m` (300) y `gps_precision_m` (100), **provisionales**. Jornadas lo
  distingue (`textoDeMarcaGps`). Sin activar a nadie, nada cambia. **Sin probar con un GPS de verdad** (prueba de campo);
  se puede falsear con aplicaciones: desanima el mal uso, no lo impide.

- **`src/bodega.js` + «Punto de venta» (página `pos`, familia Ventas de ajo; `docs/POS.md`): EL PUNTO DE VENTA DE LA BODEGA,
  ETAPA 1 (Luis, 12–13 dic).** Sustituye al programa anterior de la bodega y va dentro de AgroGestión. Eventos:
  `bod_producto` (cambiarlo es otro con el mismo `productoId`; `clase` = `rancho` —en consignación, sigue siendo del
  rancho hasta venderse, sin venta interna— o `terceros`), `bod_precio` (el PRECIO DEL DÍA por kilo; si no se toca sigue
  el anterior; todos se quedan: es el histórico), `bod_cliente` (su precio especial es una DIFERENCIA contra el precio
  del día, en pesos o %, nunca un precio fijo), `bod_venta` (renglones en kilos con precio del día, diferencia y precio
  final; forma de pago; entrega; folio con el aparato: dos aparatos sin señal no lo repiten) y `bod_negocio` (lo que
  dice el ticket). Una venta no se borra: se cancela con motivo. Vender abajo del precio del día AVISA y no bloquea
  (quien manda en la bodega decide). Un producto sin precio no vale cero. **La venta es UNA pantalla y el botón de la
  forma de pago es el de cobrar, siempre a la vista (`.pos-cobro`)**: mostrador = 2 toques y los kilos; cliente
  frecuente = 3 (lo mide `auditoria_pos`, 42, y falla si algo pide deslizar). Venta en espera = sólo en el aparato
  (`LLAVES.esperaBodega`). **El perfil `bodega` (hoja 65, instalada el 14 dic con la versión `1ed0cfa`; sólo cuenta con correo, se invita en Arranque → Cuentas)**: su inicio ES el punto de
  venta, sin menú ni mensajes; en la base sólo ve, sube y corrige hechos `bod_*` y NADA del rancho, y los `bod_*` sólo le
  llegan a superadministración, Dirección y bodega (`ve_evento_de_bodega`; ataques en `pruebas/base/bodega.test.mjs`, 6).
  **Etapa 2 (13 dic)**: `bod_cobro` (una transferencia paga varias notas, de la más vieja a la más nueva, en `partes`;
  no se cobra de más), `bod_entrega` (id fijo por venta), `bod_gasto` (categoría de un toque —las más usadas primero—,
  de dónde salió, comprobante), `bod_retiro` (efectivo que sale de la caja SIN ser gasto: al rancho, al banco),
  `bod_fondo` (sólo la primera vez) y `bod_cierre` (foto con versión; una diferencia pide comentario). **Lo esperado en
  caja se CALCULA** (`cajaDelDia`: fondo + efectivo vendido y cobrado − gastos de caja − retiros) y el fondo de mañana
  es lo CONTADO hoy; sin fondo dicho «no se sabe», no es cero. Las transferencias no pasan por la caja: caen a la cuenta
  de la familia y se dicen aparte. Recorrido: `auditoria_pos` (76).
  **Todavía NO hay compras, proveedores, inventario ni cuenta rancho ↔ bodega**, y ningún módulo de dinero del rancho lee `bod_*` (hay prueba):
  cuando se conecte, es por la cuenta rancho ↔ bodega del diseño, no sumando ventas por otro lado. La regla de Luis:
  toda función del programa anterior permanece o mejora (lista en `docs/POS.md`). Nombres de clientes reales no van al
  código ni a las pruebas.

- **`src/reporteBodega.js` + `pantallas/ReporteBodega.jsx`: EL REPORTE COMPLETO DE LA BODEGA (Luis, 19 dic: «hacer el reporte de
  la bodega y poder hacerlo completo»).** Punto de venta → Resumen → «Reporte de la bodega»: periodo (los del inicio, hoy
  u otras fechas), qué partes lleva (`SECCIONES`: resultado, lo vendido, por cliente, por forma de pago, cobranza y lo que
  deben, compras y proveedores, gastos, el efectivo de la caja, existencias al cierre, la cuenta con el rancho) y cómo se
  agrupa lo vendido (`AGRUPAR_VENTAS`, hasta tres niveles; sin agrupar = cada venta; «con cada venta y cada gasto»). Sale
  en `<HojaPdf>` (`hojaDeLaBodega`). **No hay otra cuenta**: cada parte es la función de su pestaña; los grupos suman
  exacto (`cuadra`); lo «al cierre» es con lo registrado hasta el último día del periodo. Lo que dejó un grupo sólo si
  todo tiene costo; el costo del rancho y la cuenta con el rancho sólo a quien `veCostoDelRancho`. Lo escogido se
  recuerda en el aparato (`LLAVES.reporteBodega`). Prueba: `reporteBodega.test.js`; recorrido `auditoria_pos` (235).
  **Lo del programa anterior también entra (Luis, 19 dic: el primer reporte real salió en ceros: la bodega sigue vendiendo
  allá)**: parte `antes` = por día lo vendido, tickets y quién vino (`bod_dia_antes`, vía `ventasPorDia`), y de los meses que
  el periodo toma COMPLETOS sus formas de pago, rancho/terceros, gastos y productos (`bod_historico`); es historia y no se
  suma a ninguna cuenta. Sin ventas en la app va PRIMERO. Una parte sin nada en la app no sale como tabla de rayas: va en
  una línea en «Sin movimientos en la app en el periodo». El periodo se dice con mes y año (`periodoEnPalabras`).
  **Antes del último paso del programa anterior no se sabe lo que se debía (Luis, 20 dic: «tiene errores»)**: si el
  periodo cierra antes del corte más nuevo de lo pasado (`antesDelPaso`), lo que deben, lo que se debe a proveedores, las
  existencias y la cuenta con el rancho dicen «no se sabe», nunca cero.
- **`src/reporteMensualBodega.js` + `pantallas/LibrosDeExcel.jsx`: LOS LIBROS DE EXCEL DE CADA MES (Luis, 21 dic: «me mandó eso también
  el ing. Benito»; «sí, con todo»).** El libro que la bodega lleva cada mes desde 2025 (una hoja por día, CONCENTRADO, INVENTARIO,
  PROVEEDORES, INFORME DE VENTAS). Punto de venta → Ticket → «Los libros de Excel de cada mes» (sólo administración): se escogen
  todos de un jalón, se leen en el aparato y queda UN hecho por mes (`bod_mes_excel`, id por mes y último día con venta; vale el que
  llega más lejos: `mesesDeExcel`): por día ventas, compras y abonos a proveedores, gastos, sueldos, lonches, lo del rancho y cómo
  se cobró; por mes productos (kilos; el importe sólo desde febrero de 2026, antes `null`, no cero), proveedores, inventario final e
  informe. Las columnas se ubican por título y encabezado (el formato cambió en 2025). Lo que no cuadra entre el informe y sus días
  se DICE (`avisos`), no se corrige. **Es HISTORIA**: no crea ventas, compras, gastos ni deudas y ningún módulo de dinero lo lee (hay
  prueba). Se ve en dos lados: `ventasPorDia` lo usa SÓLO donde no hay venta de la app ni día del programa anterior (`deExcel`: sin
  tickets ni clientes; el pronóstico no inventa tickets) y en el Reporte de la bodega va dentro de «La bodega mes por mes»
  (`historiaBodega.js`): el libro y el programa anterior son dos registros de las mismas ventas y no se suman. Los archivos reales no van al repositorio.
  Prueba: `reporteMensualBodega.test.js` (8); recorrido `auditoria_pos` (245).
- **`src/historiaBodega.js`: LA BODEGA MES POR MES, UNA SOLA SERIE (Luis, 21 dic: «lo separa… quiero que quede homogéneo»).** En el
  Reporte de la bodega ya NO hay una parte del programa anterior y otra de los libros de Excel: hay UNA (`SECCIONES.historia`; un
  diseño guardado con `antes` o `excel` la trae: `seccionesVigentes`). `historiaDeLaBodega` junta app, programa anterior y libros sin
  contar nada dos veces: lo VENDIDO de cada día sale de una fuente (la regla de `ventasPorDia`: app > programa > libro); compras,
  pagos a proveedores, gastos, sueldos, lonches y cómo se cobró, por día y por concepto (la app si ese día lo trae; si no, el libro;
  si no hay ninguno y el programa trae el resumen del mes completo, ése). Lo que nadie dice es `null` («—»), no cero. Donde el
  programa y el libro traen el mismo día y no dicen lo mismo se DICE (`difiere`, con sus días); no se corrige. Por producto y por
  proveedor: la app todo el periodo; el programa y los libros sólo meses completos, cada mes de UNA de las dos (programa si trae su
  resumen; si no, el libro, y el libro no si ese mes ya hay ventas —o compras— en la app: `libroOmitido`). Sigue siendo historia: no
  entra al resultado, a la caja ni a la cuenta con el rancho, y ningún módulo de dinero lo lee (hay prueba). **No vuelvas a poner
  una tabla por fuente.** Recorrido: `auditoria_pos` (249).
- **PASAR UN RESPALDO MÁS NUEVO PONE AL DÍA LO DE ANTES (Luis, 20 dic).** Se pasó tres veces (14, 15 y 19 dic) y cada vez
  sólo entraba lo nuevo: una nota pagada allá entre un paso y otro seguía debiéndose, una que bajó seguía con lo de antes,
  un proveedor ya pagado seguía saliendo y el mes a medias quedaba a medias. Ahora cada paso deja su FOTO
  (`bod_corte_anterior`: qué notas y cuánto, y cuánto a cada proveedor, ese día); `notasAnteriores` vale lo de la última
  foto (lo que no viene se pagó allá) y `saldosAlCorte` sólo el último corte; el mes de `bod_historico` lleva la fecha
  del respaldo y vale el más nuevo. Lo pasado ANTES de la foto no la trae: `avisoDeLoDeAntes` lo dice en Por cobrar y en
  el reporte («vuelve a pasar el último respaldo»); no se adivina qué se pagó.
- **El Resumen de la bodega como el del programa anterior (15 dic; video del Resumen de Benito)** — `src/resumenBodega.js`
  (puro) + `ResumenRapido.jsx`: Hoy (vendido, utilidad de lo de terceros, lo del rancho sólo a quien ve su costo, por
  cobrar de hoy, qué se vendió y a quién), Avisos (cobranza vieja, margen bajo, lo que se acaba, el frecuente que dejó
  de venir; umbrales `UMBRALES`, PROVISIONALES), Calendario del mes (lo vendido y, desde hoy, el PRONÓSTICO = promedio
  de los mismos días de la semana de 8 semanas, con su rango, cuántos días lo sostienen y quién suele venir; con menos
  de 3 días así no hay pronóstico), Gráficas (venta y utilidad por día, por producto, mejores clientes; el cliente
  general aparte) y Conteo rápido A CIEGAS de todo (cada renglón es un `bod_conteo`; lo que decía el sistema se enseña
  después). El respaldo trae la parte `dias` (`bod_dia_antes`, uno por día completo, con quién vino): sin ella el
  calendario y el pronóstico no tienen con qué hasta juntar semanas. Un día con ventas aquí no suma el de antes.
- **Crédito sin límites ni plazos (Luis, 15 dic)**: no hay días de corte. La cobranza es TODO lo que se debe, de la
  nota más vieja a la más nueva (`ordenDeCobranza`; en Por cobrar también «Lo que más deben»), y al venderle a un
  cliente se dice cuánto debe, cuántas notas y cuántos días tiene la más vieja. Del margen sólo se avisa lo que va
  abajo del costo: no hay porcentaje de corte.
- **Valuación del inventario (`src/valuacionBodega.js`, Luis, 15 dic)**: lo de terceros con PEPS y promedio,
  presentado como el procedimiento analítico (inicial + compras + sobrantes = disponible − final − mermas = costo de
  lo vendido, y se comprueba). El promedio es EL MISMO de la operación (redondeado a centavos en cada compra; hay
  prueba contra `resultadoDeLaBodega`). UEPS se QUITÓ (Luis, 15 dic; no lo admite la NIF C-4 ni el ISR): no lo regreses. Costo identificado
  no se puede (la venta no dice de qué compra salió). Lo sin costo no vale cero: se dice aparte.
- **El papel de la bodega lleva el logo** (`PapelDeBodega.jsx`, `src/logo-recibo.png` 1 bit): ticket, recibo de
  compra (`reciboDeCompra`: existencias antes → después, sin contar la propia compra), recibo de pago y reporte del día.

## Cómo verificar tu trabajo

**Cuánto se prueba antes de publicar (Luis, 9 dic: «no podría ser una parte nomás de lo que se mueve, y ya al terminar
una fase hacer completo»).** Tres niveles:
- **El punto de venta, etapa 3 (14 dic; `bodega.js`, pestañas Compras y Existencias).** Proveedores sólo terceros (**el
  rancho no es un proveedor**); `bod_compra` es el ÚNICO lugar de una compra (kilos + deuda si fue a crédito; lo del rancho
  no se compra); `bod_entrada` = lo que llega del rancho en consignación, **sin precio**; `bod_ajuste` siempre con causa;
  `bod_conteo` absoluto y a ciegas. **La existencia se CALCULA** (`existenciasDeBodega`), puede quedar en negativo y sin
  entradas ni conteo es «sin contar», nunca cero; vender más de lo que hay o abajo del costo AVISA y no bloquea. Lo
  comprado o pagado a proveedores con efectivo baja `cajaDelDia`. De lo del rancho no se dice margen hasta que exista la
  cuenta rancho–bodega. Recorrido: `auditoria_pos` (154).
- **El punto de venta, etapa 5 (14 dic; `src/cuentaBodega.js`, pestaña Resumen).** Son VISTAS de lo ya registrado: **nada
  de la bodega entra a `resultado.js`, al flujo ni al cierre de mes** (hay prueba; juntar bodega y rancho en una cifra es
  decisión pendiente de Luis). `cuentaConElRancho`: + lo ya cobrado de producto del rancho, − toda transferencia de un
  cliente (cae a la cuenta de la familia) y el efectivo llevado al rancho, + lo pagado por transferencia a nombre de la
  bodega (supuesto por confirmar); el depósito "al banco" y lo puesto de la bolsa de alguien NO se cuentan y se dice.
  `resultadoDeLaBodega`: lo de terceros a lo que costaba ESE día (`costosAlSalir`; una compra posterior no lo cambia),
  menos mermas y gastos. **El costo del producto del rancho lo dice la administración** (`rancho_costo_kilo`: categoría,
  por kilo, desde, de dónde sale; provisional; cambiarlo es otro hecho); sin él, lo que dejó es "no se sabe", nunca cero.
  **Ese hecho no es `bod_*` a propósito: a la bodega no le llega** (`veCostoDelRancho` = administración y Dirección).
  `porCanal` sólo informa y no suma los dos canales.
- **Parte corta y se publica** (15–20 min): cambio de apariencia o de una sola pantalla que NO toca dinero, permisos,
  entrada, sincronización ni la base. Es: `npm test`, la compilación, el recorrido de lo que se movió y los generales
  `recorrido`, `menu`, `facilidad`, `entrada`, `entrega`, `sinsenal`, `version` y `pantallas`.
- **Batería completa ANTES de publicar** (`sh pruebas/todo.sh`): todo lo que toque pagos, costos, almacén o cualquier
  cuenta de dinero; permisos o entrada; cómo sube y baja la información; o una hoja de la base. Sin atajo.
- **Batería completa al cerrar la fase** (fin del día o del bloque), sobre lo ya publicado. Si falla: se corrige o se
  regresa el sitio a la versión anterior (el alias de Vercel al despliegue de antes; no toca los datos).
En la duda de en cuál cae un cambio, es de los de batería completa.

Después de **cada** cambio en `App.jsx`, en este orden:

1. `npm test` — las pruebas de `src/calculos.js`. Corren con el corredor que ya
   trae node; no hay nada que instalar. **Cada arreglo deja una prueba con nombre**,
   en español y en la lengua del rancho (`la_remision_nunca_imprime_100_centavos`,
   no `test_17`): dentro de seis meses ese nombre es lo único que va a explicar
   por qué la prueba existía.
2. `npm run build` — debe decir "✓ built" y transformar **442 módulos** (los de `node-forge` salen en su archivo `forge-*.js`); los
   archivos `pdf-*.js` y `xlsx-*.js` y cada pantalla de `src/pantallas/` deben salir APARTE del principal.
3. Revisa que no haya declaraciones duplicadas a nivel superior ni fragmentos JSX
   desbalanceados.
4. **Levanta la app y ábrela.** El build NO detecta un `ReferenceError`: compila
   feliz y la pantalla truena al abrirse. Ya pasó una vez con el panel del dueño.
   Si tocaste una pantalla, entra a esa pantalla.

## Cosas que se han roto antes

- **PINs de dirección**: el login validaba contra config local, pero la nube solo
  se baja después de iniciar sesión — huevo y gallina. Ahora baja
  `config_seguridad` fresca antes de validar. Patrón reusable: cualquier dato que
  controle el acceso hay que traerlo antes de la puerta, no después.
- **Iconos**: un fallback mostraba emojis "hasta que cargue la fuente", pero el
  navegador solo descarga una fuente si algo la está usando → nunca cargaba. Por
  eso ahora la fuente es local y se fuerza con `document.fonts.load()`.
- **Modo revoltura**: el limpio se registraba solo al *seleccionar* tarima, y en
  revoltura no se selecciona ninguna → el panel en vivo nunca aparecía. Ahora el
  limpio entra cuando la tarima entra al pool.
- **Zona horaria**: Supabase guarda en UTC. Zacatecas es UTC−6. Un timestamp de
  "4:30" es 10:30 de la mañana local. Ha causado falsas alarmas. **Para decidir qué
  día o qué mes es, usa `fechaLocal`/`mesLocal`/`sumarDias` de `calculos.js`; para
  guardar una marca de tiempo, UTC.** Nunca `toISOString()` para sacar un día: el
  panel del dueño cambiaba de mes a las 6 de la tarde y el resumen semanal encogía
  de 7 a 6 días, por eso mismo.
- **El empate lo ganaba la nube**: al sincronizar, lo local no llevaba marca de
  tiempo y la nube sí, así que una corrección hecha sin señal desaparecía de la
  pantalla al volver el internet. Ahora `add`/`upd` estampan `_actualizado` y en
  un empate gana lo local (`ganaAlSincronizar`). El dato nunca se había perdido
  —la cola lo guardaba— pero la persona veía que su corrección se borró sola, que
  es peor.
- **Un UPDATE sin WHERE truena en la base real y no en las pruebas**: Supabase
  le carga a las cuentas de la app una regla (`safeupdate`) que rechaza todo
  `UPDATE`/`DELETE` sin `WHERE`, también dentro de una función. La base de
  pruebas no la trae. Al primer superadministrador no lo dejó entrar con su
  código de arranque. Toda sentencia dice cuál renglón (`where id = 'unico'`),
  y `src/hojasSql.test.js` lo vigila.
- **Un recorrido que falla «a veces»** (5 dic, `auditoria_identidad`, con la máquina cargada): con la hora DETENIDA
  (`clock.pause_at`) los reintentos de la librería de la base no corren. Si la nube de imitación se cae a media
  renovación de sesión, la bajada del teléfono termina hasta soltar el reloj y cambia el orden de lo que la prueba
  espera. Antes de tirar la nube, deja que los teléfonos terminen lo que traían. Era de la prueba, no de la app; se
  reprodujo tirando la nube en el mismo instante del brinco de hora. Una falla que no se repite se explica, no se ignora.
- **Un dato que falta no es un cero**: `leerTodo()` convertía en lista vacía toda
  tabla que fallara al bajar, y la utilidad salía igual de verde. Ahora devuelve
  `_fallas` y `_topes` y la app lo dice en una banda arriba.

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

## Para qué existe este sistema

No es contabilidad ni es fiscal. Es **control interno en un negocio familiar**:
que no se pierda dinero, que nadie mueva algo sin dejar rastro, y que el dueño
se entere **a tiempo**. En una familia el activo real es la confianza, así que
el trabajo del sistema es que todos vean los mismos números sin tener que
creerle a nadie — y **nunca decidir por la persona**.

De ahí salen las tres de `src/vigilancia.js`:

- **¿Alcanza para el sábado?** Una palabra: *alcanza*, *falta*, o **NO SÉ TU
  SALDO** — con la letra chica pegada: de dónde salió cada saldo y de qué fecha
  es. Si falta el saldo de una bolsa, si el que hay tiene más de 15 días, o si no
  hay ninguna bolsa registrada, **no contesta "alcanza"**. Un saldo de hace dos
  meses sigue siendo mejor que ninguno, pero no se disfraza de actual. Y nunca
  dice "no compres".
- **Lo que dejó de aparecer.** La métrica que importa no es "falló", es "NO
  APARECIÓ": una captura que truena se ve sola, la que dejó de hacerse no. El
  tractor que lleva 24 días sin reportar sale aquí. **No supone por qué** —puede
  estar descompuesto, prestado, o alguien dejó de anotar—, sólo dice cuántos días
  lleva. Y "nunca se ha capturado" va aparte de "dejó de aparecer": son problemas
  distintos.
- **Contra el mismo mes del año pasado**, no contra el mes pasado. Un rancho es
  estacional: en agosto siempre cae. Comparar contra julio produce alarmas falsas,
  y **las alarmas falsas enseñan a ignorar las alarmas**. Si no hay datos del año
  pasado, no se compara contra el mes pasado como premio de consolación: se dice
  que todavía no hay con qué comparar.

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

## Nada de dinero se borra

Ingresos, egresos, préstamos, caja chica y créditos **no tienen botón de borrar**:
se **cancelan**, con motivo obligatorio y con quién. El registro se queda tachado
y visible, y deja de contar en los totales.

Por qué: en una familia donde nadie desconfía de nadie, borrar parece cómodo hasta
el día en que hay que reconstruir un mes y la mitad de los renglones ya no existe.
Un abono de $30,000 borrado "porque estaba mal capturado" y el proveedor que cobra
otra vez: sin el registro no hay forma de probar el primer pago.

Cómo está armado:
- `marcarCancelado`, `estaCancelado` y `vivos` en `calculos.js`.
- `cancelar(sec, id, etiqueta)` y `reactivar(sec, id)` en `AppInner`.
- `<BotonCancelar>` reemplaza al bote de basura; `<SelloCancelado>` es el renglón
  que explica quién, cuándo y por qué.
- **Toda suma de dinero pasa por `vivos(...)`.** Si agregas un total nuevo sobre
  ingresos, egresos, préstamos, caja chica o créditos y se te olvida, vas a estar
  contando dinero cancelado. Las LISTAS sí muestran lo cancelado, tachado; los
  TOTALES no lo cuentan.

El dinero se opera en centavos enteros (`sumarDinero`, `multiplicarDinero`,
`repartirDinero`), y `repartirDinero` le da el sobrante a la última parte para que
la suma cuadre exacta. `fmt` enseña centavos sólo cuando los hay: así las pantallas
siguen limpias pero un descuadre de centavos se ve.

## El almacén: el vale no bloquea, y el conteo es a ciegas

- **La salida carga el COSTO PROMEDIO**, no el último precio. Urea a $580 en
  marzo y a $940 en agosto: salen 40 bultos y se cargan a $868, que es el
  promedio de lo que de verdad hay. Si el insumo no tiene costo, la salida se
  registra igual pero **no le carga nada al destino** y lo dice — un costo
  inventado se arrastra a todas las parcelas del año.
- **El vale NUNCA bloquea.** Almacén a las seis de la mañana, la camioneta
  esperando: el producto ya salió, y negar el registro no lo devuelve al
  estante — sólo logra que nadie capture y que el sistema se vuelva mentira. Se
  avisa y se guarda.
- **El saldo SÍ puede quedar en negativo.** `setInv` ya no lo recorta en cero:
  recortarlo es la misma trampa que prorratear un faltante para que cuadre —
  hace que los libros se vean bien y borra el dato que servía. Un −30 dice algo
  concreto: o entró mercancía que nadie capturó, o salió más de lo anotado.
- **Una merma sin causa no se registra.** "No se sabe" es una causa válida y
  honesta —y se cuenta aparte, porque es la que hay que bajar—; dejarlo en
  blanco no lo es.
- **El conteo es A CIEGAS**: la pantalla NO enseña el saldo del sistema hasta
  después de capturar lo contado. Un conteo en que el capturista ve el número
  de la pantalla no es un conteo, es una copia. Y el saldo **no se ajusta
  solo**: la diferencia se vuelve un ajuste, y el ajuste lleva causa.

## La bitácora es de sólo inserción

`auditoria` **no tiene política de update ni de delete** en Supabase. Sin
política, Postgres las niega: nadie —tampoco el admin— puede modificarla ni
borrarla. Una auditoría que se puede editar no es una auditoría, es una
sugerencia.

Ahí se anota quién canceló, reactivó o borró qué, con el motivo y con una copia
de lo que decía el registro (sin la foto, que ya vive en el registro mismo). Se
escribe con `anotarEnBitacora`, y se ve en la pantalla **Bitácora** — porque una
bitácora que nadie puede leer tampoco sirve.

Y el SQL 22 **quita el permiso de borrado** en las tablas de dinero (ingresos,
egresos, préstamos, caja chica, créditos, estados de cuenta). La app ya no las
borraba, pero eso sólo tapaba la puerta de la app; ésta cierra la de abajo. Las
demás tablas se dejan como estaban a propósito: borrar un catálogo mal capturado
es normal y no esconde nada.

## Pendiente
- **Lectura con IA**: la función `leer-papel` ya está instalada, cerrada a
  quien no tiene perfil, y **ya tiene llave** (con ella se leyeron tickets). Sigue
  todo por el tope del mes y sólo a petición de una persona.
- **Lo que viene** (ideas acordadas con Luis el 8 dic: tutoriales por pantalla con
  novedades, opinión y regreso a la versión anterior; riego con pozos; satélite →
  fotos → IA → Fito; actividades propuestas): `docs/PROPUESTAS.md`. Nada construido.
- **Salidas del almacén con el costo promedio**: la ENTRADA ya mueve el costo
  promedio ponderado (`costoPromedio`) — urea a $580 en marzo más 40 bultos a
  $940 en agosto quedan en 50 a $868, que es la respuesta a "¿cargó $23,200 o
  $37,600?". Falta que las SALIDAS a parcela carguen ese promedio, y las mermas
  con nombre.
- **Reentrada y carencia ya avisan** (`ventanasDeSeguridad`): alerta roja de "no
  entrar", ámbar de "no cortar", y una tercera, azul y **aparte**, para los
  productos sin etiqueta capturada — "no sé" no es una alarma de peligro, es una
  de dato faltante, y confundirlas enseña a ignorar las dos. En el inventario se
  ve producto por producto. **Es seguridad de personas, no un dato más**, y por
  eso un producto sin reentrada capturada NUNCA dice "ya se puede entrar".
  **Ya le llega a quien va a entrar** (`seguridadDeParcela` en `lectura.js`, `<AvisoReentrada>`, 28 nov): en la
  tarjeta de la parcela al registrar trabajo (trabajador, cuadrilla y encargado) y al checar si el plan lo manda ahí.
  Rojo = «no entrar hasta…»; azul y aparte = «no se sabe» (producto sin reentrada, aplicado hoy o en los últimos
  `RECIENTE_SIN_DATO_DIAS` = 2, PROVISIONAL hasta que Fito lo diga). No bloquea. Recorrido:
  `pruebas/reentrada_navegador.py` (10). En el inicio de la administración los avisos van en orden (`ordenarAvisos`):
  primero no entrar y no cortar, luego lo rojo, lo ámbar y lo que es un dato que falta; de entrada dos, los demás a un
  toque («Ver N avisos más»). También le sale a quien MANDA: Reparto, Cuadrillas, el pincel de la tabla por cortes, cambiar una tarea en El día y las tareas del encargado y del agrónomo.

**Y una regla de esa parte:** un papel se aplica **UNA sola vez**. La marca vive en
el propio registro (`lectura.aplicado`), no en una lista aparte, para que no haya
forma de que se desincronicen. Dos aplicaciones del mismo ticket duplican el gasto,
y un gasto duplicado se descubre tarde y mal.
**Lo que salió de la primera foto real leída con IA (6 dic; costó 0.0013 dólares):**
- **Una remisión de proveedor se aplica como su gasto**, igual que un ticket (antes apuntaba a una «entrada de almacén»
  que ninguna pantalla sabía aplicar). La revisión pide su total.
- **«Falta: …» dice sólo lo que sigue faltando** (`loQueFalta`): lo que el papel traía en blanco y una persona ya
  completó, ya no falta.
- **Un papel se revisa otra vez** (`sePuedeRevisarOtraVez`, `revisionNueva`): mientras no se haya vuelto movimiento,
  corrige ese mismo renglón y lo de antes queda en `revisiones`. Ya aplicado, su movimiento manda: se cancela con
  motivo y entonces el papel vuelve a «Por revisar» (`sigueAplicado`; la aplicación cancelada queda en
  `aplicacionesAnteriores`). Si el movimiento no está en el aparato, se supone que sigue: aplicar otra vez duplicaría.
- **Comprobante de transferencia** (tipo `transferencia`, también en la función `leer-papel`): gasto pagado sin
  factura, con `metodo`, `claveRastreo` y la cuenta destino sólo con sus últimos 4 dígitos. Lo que se compró lo dice
  la nota de quien lo mandó (`nota`, «¿Para qué fue?»), que se vuelve el concepto del gasto.
- **Compartir con AgroGestión** (`src/compartir.js`, `share_target` en `public/manifest.json`, `/compartir` en
  `public/sw.js`): desde WhatsApp o la galería, en Android con la app instalada. El trabajador de servicio sólo lo
  APUNTA (`agrogestion-compartido`); la app lo recoge con la sesión, lo borra del aparato y lo lleva a «Papeles» en
  fila (o, si sólo trae texto, a la conversación con AgroGestión). Compartir es pedir la lectura: se lee con IA como
  cualquier foto del buzón. Nada se registra sin confirmar. **Sin probar en un teléfono real.**
- **DESCARGA MASIVA DEL SAT (Luis, 6 dic: «sí hay que meter descarga masiva de XML»).** Importar documentos → «Del SAT»
  (sólo administrador). `src/satDescarga.js` (puro) arma las cuatro peticiones del servicio web v1.5 (autenticar,
  solicitar recibidas/emitidas, verificar, descargar) YA en forma canónica y lee lo que contesta (`CODIGOS` en
  palabras); `conexionSat` renueva solo el permiso de cinco minutos. **La e.firma (FIEL) NO SE GUARDA EN NINGÚN LADO**:
  `src/firmaSat.js` la abre en el aparato (`node-forge`, que sale en su archivo `forge-*.js`; nunca `import` arriba) y
  vive en la memoria de la pestaña; la contraseña se borra del campo al abrir; recargar la olvida. Rechaza un CSD (trae
  OU), una vencida y un .key que no es pareja del .cer. **La función `sat-descarga` sólo PASA** la petición ya firmada a
  las cuatro direcciones fijas del SAT (sólo administrador con sesión; no guarda nada, no tiene llaves; si cambian las
  direcciones, en los DOS archivos: hay prueba). Lo bajado es un ZIP y entra por `recibir` como cualquier XML (mismo
  camino: no duplica por huella ni folio fiscal, lo de antes del arranque al histórico, nada se registra sin confirmar).
  La lista de lo pedido vive en el aparato (`sat-solicitudes`, sin nada de la e.firma) y el mismo periodo no se pide dos
  veces desde ahí (el SAT limita las repeticiones). **Un ZIP subido a mano también se abre** (`src/zip.js`, sin
  librerías: `DecompressionStream`; `expandirZips`). Pruebas: `satDescarga.test.js` (las firmas se verifican con
  `xml-crypto`, sólo de prueba), `pruebas/funcion_sat.test.mjs` y `pruebas/auditoria_sat_navegador.py` (23, SAT y e.firma
  de mentira). **Sin probar contra el SAT de verdad**: no hay salida a sus servidores desde aquí ni e.firma real.
- **LAS CAPTURAS DEL GRUPO DE WHATSAPP (Luis, 6 dic: «le mando screenshots del grupo»; `src/capturasChat.js`).** En
  Mensajes, una foto mandada tiene además el botón «Es captura de un chat: leer sus mensajes» (`leerFotoDe(m, nivel,
  "conversacion")`; lectura pagada, sólo cuando se pide). `leer-papel` tiene el tipo `conversacion`: devuelve
  `campos.mensajes` = quién · día (hoy/ayer/fecha) · hora · texto TAL CUAL. `mensajesDeLaCaptura` los acomoda (el día se
  cuenta desde el día en que se mandó la captura; sin día visible se toma ése y SE DICE; fotos/audios/stickers se saltan)
  y cada mensaje pasa por `clasificarMensaje` + `propuestasDeLaPlatica` (la plática no cuenta), como si se hubiera
  escrito. Cada propuesta lleva `delGrupo` (quién, cuándo, texto) y su número se recorre por mensaje
  (`numeroEnLaCaptura`: 100·(k+1)+i) para que sean únicas; la pantalla (`planDe`) y `confirmarDelChat` las preparan
  POR MENSAJE (el mismo importe en dos mensajes no es «el mismo dinero dicho dos veces»), y lo registrado dice
  `origen.dijo` = «<nombre> (en el grupo)» y la fecha del grupo. Un nombre de WhatsApp NO se liga solo a nadie del
  catálogo. Recorrido: `auditoria_mensajes` (19). **Sin probar con una captura real.**
- **EL CRUCE DEL SAT CONTRA LO CAPTURADO (Luis, 7 dic; `src/cruceSat.js`, Importar documentos → «Cruce con lo
  capturado», sólo administrador).** Por mes: cada factura recibida con su gasto, cada emitida con su venta, y cada gasto
  del rancho con su factura. **No registra nada**: sólo LIGA (`ligarFactura`: anota el folio fiscal, el RFC y quién lo
  ligó; el importe no cambia y tiene que seguir cuadrando al centavo) o dice que un gasto **no tiene factura**
  (`sinFacturaDicho`: no deducible, sigue contando igual). Ligar por folio es seguro; por importe al centavo, ±7 días y el
  nombre, sólo se PROPONE con el criterio en palabras, y si cuadran varios ninguno va marcado. No se cruza: lo anterior
  al inicio (histórico), los recibos de nómina (nunca contra los pagos al personal), notas de crédito y complementos de
  pago (referencia), lo que viene en otra moneda y lo que es entre RFC que no son titulares. Lo personal, lo cancelado y
  lo que nace de usar el almacén no es «gasto sin factura». Para cruzar, la bandeja guarda un RESUMEN del CFDI en el
  evento de «leído» (`resumenCfdi`: sin conceptos y, en una nómina, sin el nombre de la persona); un XML leído antes del
  7 dic no lo trae (se vuelve a leer). El SAT sólo da lo vigente al bajarlo: una cancelación posterior no se sabe y se
  dice. Recorrido: `auditoria_sat` (32, con otro teléfono).
- Meter AgroGestión a los grupos de WhatsApp del rancho: la API oficial no deja (grupos creados por la empresa, 8
  personas, cuenta oficial); lo no oficial banea el número. Por ahora Luis reenvía lo que importa.
- Lo que sigue después está en `ARRANQUE-CLAUDE.md` (sección 9) y en
  `LO-QUE-FALTA-CONSTRUIR.md`: titulares y bolsas, lectura de estados de cuenta,
  cuenta corriente entre socios, el ganado.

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

## Infraestructura propia y plan gratuito

**Dónde vive (desde el 19 nov 2026):** Supabase, organización "AgroGestion",
proyecto `cidgbfddrzoilvkqhszg` — es PRODUCCIÓN y es el único: no hay proyecto
de pruebas. Vercel, proyecto `agrogestion-operacion` →
https://agrogestion-operacion.vercel.app, publicado desde `produccion/base-vigente`
(el proyecto de Vercel "agrogestion" y app.agroselectos.com son lo viejo: no se
tocan sin que Luis lo diga). Reglas de ahí:

- **Nunca dejes datos de prueba en el proyecto real.** Para probar con sesión,
  un bloque `do $$ … raise exception … $$` que se deshace solo; para pantallas,
  la nube de mentira de `pruebas/*_navegador.py`.
- Una hoja nueva se instala con `apply_migration` y va también a
  `supabase/orden.json`. Después: `get_advisors` y `pruebas/real_sin_sesion.py`.
  **Instalar le pide a Luis una confirmación en la conversación, que se cierra sola a los tres minutos y medio** (5 dic:
  se cerró dos veces sin respuesta). Se le AVISA antes y se manda cuando él está presente; nunca se le da la vuelta por
  otro camino. Lo que cambia permisos se comprueba además en la base de verdad con una prueba que se deshace sola, como
  si fuera la cuenta de ese perfil (así se comprobó la hoja 60).
- Las cuentas se dan de alta desde la app (hoja 32: invitación por correo; el
  código de arranque es de un solo uso y sólo para el primer superadministrador). Nunca crees cuentas por SQL ni manejes contraseñas de nadie.
- La pantalla **Arranque** (Admin) lleva cuentas, conteo inicial, saldos
  iniciales y la fecha de inicio.

AgroGestión vive en su propio proyecto de Supabase (plan gratuito: 500 MB de
base, 1 GB de archivos), separado de ATALAYA y del despacho. `docs/RUTA.md` es
el plan y el estado. La base se arma desde cero con `supabase/orden.json`.

- **Una foto o un PDF nunca va dentro de un registro.** `add`/`upd` los sacan
  solos (`sacarArchivos`), los guardan en el teléfono (IndexedDB) y suben al
  almacén privado `comprobantes`; el registro lleva `archivo:<huella>.jpg`.
  Para enseñarla, `<Foto src=…/>` — **nunca `<img>` con un campo guardado**.
  Para mandarla a leer, `contenidoDeArchivo()`.
- **Borrar deja lápida** (`borrar_registro`, hoja 30). No hay borrado directo en
  ninguna tabla. La mezcla con la nube vive en `src/sincroniza.js`.
- **La gente de campo sube por la cuenta de su encargado** (teléfono ligado,
  `LLAVES.campo`). Nunca una cuenta técnica compartida, y nunca se liga la
  cuenta de un superadministrador.
- **La IA se llama una vez por documento** (por huella) y con tope mensual
  (`limites`, `uso_ia`). `uso_ia` sólo la escribe la función del servidor.
- **El medidor** (`consumo()`, `estadoDeConsumo`) nunca dice "bien" si no pudo
  medir.
- `sh pruebas/todo.sh` corre todo. `src/nombres.test.js` revisa que ningún
  nombre se use sin importar: la compilación no lo detecta y ya tronó dos veces.
- Si agregas una tabla: además de lo de siempre, va en `supabase/orden.json` y
  con sus renglones en `permisos_rol`.

## Permisos: la pantalla no es la puerta

Lo que una pantalla esconde no está protegido: cualquiera con la llave pública
puede llamar directo a la base. Los permisos de verdad viven en
`supabase/24-permisos-por-rol.sql` (tabla `permisos_rol` + `puede()`), y se
prueban atacando una base aislada: `npm run test:base`. Reglas que no se rompen:
nadie se da perfil ni se asciende solo; el dinero no se borra y la bitácora no
se toca **ni siendo superadministrador**; nunca queda el rancho sin
superadministrador. Si agregas una tabla, agrégale sus renglones en
`permisos_rol` — lo que no está ahí, está negado. `pruebas/recorrido_navegador.py`
abre todas las pantallas de todos los roles (corre contra `npx vite`).
No se congelan sueldos viejos con el valor de hoy: `sueldoVigente` dice de dónde
salió cada sueldo y marca lo estimado.

## Secretos

Nunca pongas credenciales en el código ni las pidas por chat. El cliente sólo lee
`VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`, públicas por diseño. **Toda variable
`VITE_*` acaba en el JavaScript público**: jamás una contraseña ahí
(`src/secretos.test.js` lo vigila). Tampoco datos personales en `INITIAL`.

## Estado real y por dónde seguir

`docs/TABLERO.md` es la fuente de verdad del avance. Antes de cambiar acceso,
sesión o sincronización lee `docs/auditoria/02-CONTENCION-P0.md`. Las reglas de
quién entra viven en `src/acceso.js` (puro, probado). Nada se publica sin
autorización de Luis. Luis y Migue entran como superadministradores, cada uno con su cuenta. El PUESTO de Migue
es administrador del rancho (Luis, 24 nov): la administración del rancho (pagos, préstamos, cierres de semana) la
comparten; lo contable y el desarrollo de la app los lleva Luis. La app no tiene un perfil intermedio de
«administrador» que se pueda invitar (`invitaciones` no acepta `admin` y `es_admin()` es `es_superadmin()`).

**EL REPORTE DE LA SEMANA SE CORTA, Y EL SIGUIENTE EMPIEZA AHÍ (Luis, 5 dic; `docs/REPORTES.md`).** Luis le entrega
a Migue un reporte de lo hecho en AgroGestión, los sábados o cuando lo pide. Es un documento de Claude, no un archivo
de aquí. Cada reporte cierra con un corte de dos marcas: un commit (lo construido) y una hora (la base de producción).
**El siguiente sale de lo que hay después del último corte**: no repite lo de antes, y a un reporte ya cortado no se le
agrega nada. En esa hoja están los cortes, cómo sacar lo nuevo (git, `docs/ESTADO.json`, y el uso en el rancho con
consultas que sólo cuentan) y cómo se escribe: todo y por tema, sin fechas en el cuerpo, sin lo que le falta a Luis,
y abriendo con lo que le sirvió al rancho en cuanto haya uso.

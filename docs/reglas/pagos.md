# Reglas: Pagos al personal, préstamos, prestaciones, bajas, salarios y cuenta de los socios

Parte de `CLAUDE.md`. Léela completa antes de tocar algo de esta área; una regla nueva del área se escribe aquí.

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
  calcular», nunca un cero. Lo generado antes del corte es `previo`: se enseña
  y no va al costo. Las vacaciones disfrutadas son una `ausencia` de clase
  `vacaciones` (o el día que dice la raya de alguien ya reconocido): se pagan
  en su semana y NO son costo nuevo.
  **Desde cuándo (23 dic; `corteDePrestaciones`, el único que lo decide).** La
  fecha de corte declarada vale para todo. Sin declararla: vacaciones y prima,
  desde el primer día con registros; el AGUINALDO, desde que la app tiene la
  nómina (`inicioDeCostos`), porque se paga completo al final: con la raya de
  todo 2026 adentro, el año traía el sueldo de enero a octubre y no su
  aguinaldo. Si eso cae del 20 de diciembre en adelante, desde enero (el de ese
  año ya se había pagado y saldría como deuda).
  **Lo que alguien dijo siempre llega al costo**: a quien no se le puede
  calcular (sin fecha de ingreso, o su ficha dice que no genera), lo
  determinado entra completo; de un periodo de antes del corte, sólo la
  diferencia. Antes el dinero salía en el flujo y no estaba en ningún estado
  financiero.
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
- **`src/bonos.js`: los bonos viven en Pagos al personal.** `bono_personal`
  (se otorga: importe, motivo, beneficiario, periodo, quién autoriza,
  tratamiento de costo, si integra) es el COSTO, el último día del periodo;
  `pago_bono` paga y no es costo. Los dos son sensibles (`autorizar_pagos`,
  hoja 41). Un motivo de aguinaldo/vacaciones/finiquito se rechaza: eso es de
  Prestaciones. El costo va por la fuente `bonos` con el tratamiento de cada
  bono. Los que `integra` cuentan en el salario integrado. **La pantalla vieja
  de bonificaciones ya no captura** (la base tampoco lo permite): sus
  registros se conservan y se enseñan aparte, sin sumarse a nada.
- **Bonos y salario integrado**: `integra` es `si` | `no` | `revisar` (por
  defecto `revisar`; la app no lo decide por el nombre del bono). Decidirlo
  después es `bono_revision` (sensible, hoja 42), con fundamento.
- **`src/sobres.js`**: los sobres del efectivo en la hoja para firmar (billetes y monedas a pedir). No registra pagos.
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
- **LA HOJA DE PAGOS QUE SE FIRMA (Luis, 22 nov; salió de su lista de nómina en papel).** Pagos al personal → «Hoja para
  firmar»: le corresponde · abono a préstamo · transferencia · efectivo · préstamo nuevo (con su abono por semana) · le
  queda debiendo (`deudaAlCierre`: el abono de una semana cuenta en ESA semana) · falta por entregar · firma, con la
  leyenda de que no sustituye el CFDI. **Quien ya no trabaja aquí no sale
  (Migue, 23 dic), salvo que esa semana haya algo que entregarle o descontarle; tampoco se le pregunta por qué no vino
  (`semanaDe`).** **Nadie escribe lo que se puede calcular.** El pago va en partes, cada una su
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

**REVISIÓN A FONDO DE LAS CUENTAS (22 dic; `src/cuentasQueCuadran.test.js`).** La regla que las amarra: **lo que se le debe a
la gente es, al centavo, lo que se carga al costo** (400 semanas inventadas al azar en cada corrida). Si tocas pagos,
cuadrillas o personal y esa prueba falla, una de las dos cuentas quedó mal; no se ajusta la prueba. Lo que se corrigió:
- `repartirDinero` nunca deja una parte con el signo volteado y el centavo que sobra es de la última parte que PESA algo.
- `multiplicarDinero` redondea al final, no el precio (el agua a $0.125 el litro).
- Antes del primer renglón del historial, la semana sigue siendo la semana: la base de ley es entre 7. El historial guarda
  también la semana y los días que venía (`anteriorSemana`, `anteriorDias`, `dias`): cambiar de seis a cinco días no reescribe
  lo ya ganado.
- El salario integrado compara lo ganado contra el pago por día (entre 6), no contra la base de ley: si no, a quien cobra por
  semana le salía un ingreso variable que no tiene.
- Quien cobra por hora, por una actividad tecleada cobra SUS horas. Destajo y día tecleado del mismo día cuentan los dos.
- La decisión de cómo se paga un día vale aunque falte la salida.
- Checó, nadie lo asignó y alguien tecleó qué hizo: es el mismo día; cuánto, lo dicen sus marcas y la decisión; dónde, lo tecleado.
- A quien ya no trabaja no se le borra lo que generó: su último día es el de su baja o el de su ficha. El día por calendario
  de un encargado se acaba ese día.

**EL DÍA FESTIVO, DE UN TOQUE (23 dic; `src/festivos.js`, `src/diaFestivo.js`, `src/partes/festivo.jsx`).** El calendario sale de
la ley (LFT art. 74: `festivosDe(año)`, con los lunes que se recorren, el 1 de octubre de cada seis años y la elección federal
ordinaria), nadie lo captura. **La app no decide ni paga sola: pregunta.** La tarjeta sale en el inicio de administración, en El
día y en Pagos → Asistencia desde tres días antes y toda la semana siguiente (`festivosPorDecir`; sólo si el rancho ha registrado algo
en los 14 días anteriores), y en su día siempre. Tres cosas distintas:
- **No se trabajó** → «Pagarles su día» (`ponerDiaSinTrabajo`): una `ausencia` de clase `festivo` por persona de planta que ese
  día le tocaba venir y de la que no hay nada. Se le paga su día (semana ÷ 6, como cualquier otro) y es costo de personal
  (`ind_festivo`, de fábrica repartido entre sus actividades del mes, como el descanso). Se deshace con motivo.
  **De quien no hay nada en toda la semana se pregunta aparte** (`sinSemana`, 25 dic): la tarjeta y «No se trabajó» le ponían su día también a cuatro personas de
  las que no había un solo registro esa semana, sin decirlo. Con «No» se les pone sólo a los demás y el inicio ya no pregunta por ellos.
- **Sí vino** → su día sigue siendo su día hasta que alguien diga cómo se paga: «Su día y además el doble» (LFT art. 75;
  `decision_jornada` con pago `festivo`, factor 3, y va entero a lo que hizo) o «Sólo su día». Mientras no se diga, sale en
  «Decisiones sobre cómo se paga un día» y en la tarjeta. Ese pago sólo existe en un festivo de ley.
- **Estaba de vacaciones** → ese día no se le cuenta de sus vacaciones (LFT art. 76: son días laborables):
  `vacacionesPorFestivo` lo cambia a festivo, con historial, y su saldo sube.
Un día que NO es festivo de ley y no se trabajó (24 de diciembre, un aguacero) usa el mismo toque y queda como `descanso` con su
causa. Un festivo de ley no sale en «Días sin registrar» ni como atrasado, y en él no hay «salida por revisar». La hoja para
firmar dice los días en palabras («2 + 1 descanso», «6 vacaciones») y el recibo, «Día festivo trabajado: su día y además el
doble». Recorrido: `auditoria_festivo` (44: la semana de Navidad completa).
**Salario mínimo 2027**: cotejado con el texto del Diario Oficial (21 dic 2026): general $348.12, frontera $462.91. El recordatorio
del año que sigue sale solo desde diciembre. El profesional de «trabajador del campo» es $393.56: no está en el catálogo. El tope de
la prima de antigüedad usa el doble del general; con los sueldos de hoy nadie llega a ese tope, así que no cambia nada. Si un día
alguien lo pasa, hay que decidir si le toca el profesional.

**EL AGUINALDO DE TODOS, EN UNA HOJA (23 dic; `src/aguinaldo.js`, `src/partes/aguinaldo.jsx`).** Determinar y pagar ya se podía, de
una persona a la vez: para veintidós eran como doscientos toques. De noviembre a febrero sale arriba en Pagos → Prestaciones (y en
diciembre y enero lo recuerda el inicio, en un renglón con «Ahora no», mientras falte decirlo o pagarlo). **No es otra cuenta**:
propone con `proponer` (días que le tocan × semana ÷ 7, contados hasta el 31 de diciembre) y cada quien queda con su
`prestacion_determinada` y su `pago_prestacion`, validados uno por uno. Tres toques distintos: «sólo dejar dicho cuánto es»; «ya se
les pagó» (con el día en que se pagó, el medio y la foto de la lista; se desmarca a quien fue por otro medio); y la lista para
firmar. A quien no tiene fecha de ingreso no se le inventa cifra: se dice y se puede escribir. Poner menos de lo que le toca se
avisa. Lo recién dicho que la base todavía no valida ya no se ofrece otra vez (`sinValidar`): si no, un segundo toque lo duplicaba.
Pagado otro día: `fecha` es el día del pago y `capturado` cuándo se registró. Lo dicho y sin pagar entra solo en ¿Alcanza?. Importes
antes de retenciones: no sustituye el CFDI. **El que se dice pasando el año es costo del año que se ganó** (`diaDelAjuste`, 24 dic): el de 2026
registrado en enero no le carga nada a 2027. Recorrido: `auditoria_aguinaldo`.

**EL AGUINALDO COMO LO DIO EL RANCHO, Y LOS DÍAS DE CADA QUIEN (23 dic).** Si la bitácora de nómina trae la tabla del aguinaldo, Pagos al
personal ofrece registrarlo «como viene en la hoja» (`src/aguinaldoDeHoja.js`): lo que se dio, menos lo que cada quien debía (su abono a
préstamo), y a quién le falta. No se propone el de ley encima. `src/porPersona.js` junta lo que trabajó cada persona de donde esté
registrado (la app por su ficha; la raya por su nombre cuando ya se dijo quién es): lo leen su ficha, «Mis días» del trabajador y el
aviso «sin actividad reciente» de cada parcela. En las listas para capturar sólo se ofrece a quien sigue trabajando; al buscar por
nombre también sale quien ya no, dicho así.
Mientras no se registre lo que trae la hoja, lo dicen el inicio, Pagos al personal, Importar documentos y Finanzas → Resultados
(`aguinaldoPorRegistrar`): cuánto trae, cuánto ya salió en el flujo (sin lo descontado ni lo pendiente) y a dónde se registra.

**LA SEMANA DE PAGO ES UNA SOLA CUENTA (25 dic; `src/semanaDePago.js`).** Lo que le corresponde a cada quien, lo que no se le entrega (retención y
abonos), lo entregado y lo que falta lo hacía la pantalla de Pagos al personal para ella sola; ¿Alcanza?, el inicio de Finanzas, ¿Cómo vamos? y el
asistente le restaban lo pagado al sueldo completo de todos, y ya con todos pagados seguían pidiendo los días de quien no vino y lo abonado a un préstamo.
- `semanaDePago(data, …).de(persona)` es la cuenta de cada quien; la pantalla la enseña tal cual.
- **Un abono escrito y sin poner no es un abono** (`abonoPorPoner`). Lo que se escribía en el renglón de alguien bajaba el total a pagar, salía en la hoja que
  se firma y en el cierre, y el préstamo seguía igual; y «Pagar a todos» pagaba completo sin decirlo. Mientras no se toque «Abonar a préstamo» no cuenta en
  ningún lado: el renglón dice cómo quedaría y el total, a quién le falta. Antes de sacar la hoja, de «Pagar a todos» o de «Registrar pago» se pregunta si se
  pone; con «No» no sigue. Con algo escrito sin poner no se cierra el cálculo.
- **«Pagar a todos» dice lo que debe cada quien y en qué quedó** (`acuerdoDe`: lo que se escribió al autorizar el préstamo, «el sábado, de sus vacaciones»), con
  «Ponerle un abono» para ir a su renglón. No descuenta nada: quien paga no tiene por qué acordarse, y la app no decide.
- **Antes de pagar se dice qué días NO van en la cuenta, y de quién** (`loQueNoVa`, semanaDePago.js; 25 dic). Ensayando la primera raya que se paga en la
  app: a ocho personas con vacaciones puestas hasta el miércoles, y el sábado sin decir, «Pagar a todos» les proponía un día menos y sólo su renglón de más
  abajo decía «1 sin explicar». Ahora lo dicen el total de la semana, la lista (arriba y en el renglón de cada quien) y la hoja que se firma: los días que
  nadie registró (también hoy), los que tienen gente pintada sin entrada ni salida, a quién no le cuenta cuál día y quién no tiene nada en la semana. No
  impide pagar: lo dice y lleva a resolverlo. En una semana pagada con la raya de Excel no se pregunta.
- **La lista de «Pagar a todos» se arma cada vez de lo que hay** (`conLoEscrito`). Se guardaba al abrirla: con ella abierta, el abono, el pago o la ausencia que
  se pusiera abajo no le llegaba, y a esa persona se le pagaba completo. Se conserva sólo lo que la persona escribió; el efectivo que nadie tocó es lo que
  falte. Con un abono escrito y sin poner, tampoco registra. **Una lista de dinero nunca se guarda en el estado de la pantalla: se calcula.**
- **En Asistencia, una cosa se dice en un renglón** (`enTramos`, `ausenciasJuntas`). De quien no hay nada cuatro días seguidos o más, un renglón con sus fechas (y la
  hoja se abre con ese periodo); las ausencias iguales de una persona, también. Con cuatro personas así y ocho de vacaciones eran más de setenta renglones. Pocos
  días sueltos, cada falta y lo corregido van aparte: se resuelven uno por uno.
- **¿Siguen de vacaciones?** (`src/vacacionesQueSiguen.js`, `partes/vacaciones.jsx`; en la tabla de ese día y en Asistencia). De quien el último día en que
  hay algo suyo fue de vacaciones y ese día no tiene nada, se pregunta una vez por todos; se quita a quien ya regresó y con un toque quedan los demás, con
  quién lo dijo. El festivo o el descanso puesto a todos no dice que alguien regresó. No pone nada sola, y en un festivo de ley no pregunta.
- `loQueFaltaDeLaSemana`: lo registrado sin entregar, más el sueldo de los días que faltan por registrar (los que vienen, el que nadie capturó, el de quien
  está pintado sin entrada ni salida). De quien no tiene nada un día en que los demás sí, se cuenta su sueldo mientras no se le haya pagado a la mayoría;
  después no. Una falta sin pago ya registrada no se pide. Con todos pagados, si algo falta se dice por qué («por registrar: sábado 26»); cerrado el cálculo
  de la semana, sólo lo que quedó pendiente.
- **«Mis días» también (`miSemana`).** Quien trabaja ve la misma cuenta que quien le paga: lo que le corresponde, lo entregado, lo que abonó, su retención, lo
  que falta y sus bonos de Pagos al personal. Hacía la suya, y a quien abonó a su préstamo le seguía diciendo que le faltaba ese dinero.
- **¿Alcanza?, el inicio de Finanzas y el asistente leen la misma lista** (`loDeEstaSemana`): la raya, las cuadrillas (lo registrado, aparte), lo demás que
  ya se le debe a alguien (`loDemasPorEntregar`: préstamos autorizados, bonos, primas, finiquitos, sueldo de los socios), el aguinaldo dicho y sin pagar,
  y las deudas que se vencen. Lo nuevo que se le quede a deber a una persona se agrega ahí.
- **«Pagar a todos» propone la transferencia de la semana pasada, se haya pagado en la app o con la raya de Excel** (`comoSePago`). A quien se le dispersó en
  la raya con un nombre que nadie ha ligado se le nombra: no se le adivina a nadie. Si uno, y sólo uno, de la lista se llama igual, se pregunta en su renglón
  («Es la misma persona: ponérselos»).
- **Un pago de la raya sin días escritos no cuesta otra vez lo que la app ya trae de esa semana** (así vino la hoja del 14 al 19 de diciembre: puros
  pagos). De quien se sabe quién es, sólo cuenta lo que pase de lo registrado. Quien viene con un nombre sin ligar puede ser cualquiera de los que la app
  trae esa semana y no salen en esa hoja: si uno se llama igual en su ficha se toma por él para no contar doble, y si no, se quita a lo más lo de los que
  podrían ser. Siempre se dice y se pide decir quién es; aquí no se liga a nadie.
- **Si se pagó en la app y además se subió la hoja, el dinero es uno** (`entregasDeLaRaya`), también cuando en la hoja viene con un nombre sin ligar; los días y
  el abono que sólo trae la hoja sí cuentan (`pagadosEnLaApp`). Lo que la hoja paga sin decir de qué días no es un día trabajado: se dice aparte. A quien en
  la hoja viene con el nombre de su ficha y nadie lo ha ligado (`quizaEnLaHoja`) se le avisa en su renglón y no sale en «Pagar a todos».
- **Pagada con la hoja, la semana ya no pide días por registrar para pagarse** (la hoja paga la semana completa). `loQueFaltaDeLaSemana` siempre cuadra:
  total = pagado + lo que no se entrega + lo que falta, menos lo que se haya dado de más.

**LA SEMANA QUE YA SE PAGÓ CON LA RAYA DE EXCEL (24 dic; `pagadoConLaRaya` en `src/dineroMovido.js`).** El sábado se paga con la hoja y se sube: el flujo
decía que ese dinero salió, y Pagos al personal, ¿Alcanza? y el inicio de Finanzas seguían pidiendo la semana completa. Es una sola
cuenta, la misma lista que el flujo (`entregasDeLaRaya`), y no se resta dos veces lo que además se registró en la app:
- **Pagos al personal** enseña esa semana con lo que le tocó a cada quien: los días que sólo están en la raya (`toco`, uno por uno en `trabajos`)
  más los que registró la app; y lo que se le entregó, en efectivo y por transferencia, «en la raya de Excel». El abono que traía la raya va como
  descuento. Los días que trae la raya no salen «sin registrar».
- **De quien falta decir quién es** se dice cuánto fue, con el botón para decirlo. A una cuadrilla no se le puede buscar: se dice cuánto se pagó y
  no se le resta a nadie.
- **«Pagar a todos» no propone a quien ya viene pagado.** Si a alguien se le da algo ADEMÁS (la diferencia), su pago lleva `ademas` y cuentan los dos;
  sin esa marca, el pago de la app y el renglón de la raya son el mismo dinero.
- **Una raya a caballo entre dos semanas es de una sola**: la de su día de en medio.
- **El aguinaldo como un renglón de la raya («PAGO DE AGUINALDO»)** no es costo otra vez para quien lo fue generando (`aguinaldoGenerado`): su cuenta lo da
  por pagado. El de quien no tiene cuenta, o el de un año que la app no llevó (en enero se paga el del año pasado), sí es costo ese día.

**LO QUE SE QUEDÓ SIN PAGAR DE UNA SEMANA ANTERIOR NO SE OLVIDA (25 dic; `semanasSinPagar`, `src/semanaDePago.js`).** Al llegar el lunes, el
inicio, ¿Alcanza?, el inicio de Finanzas y el asistente sólo leían la semana que corre: si alguien no cobró el sábado, o se pagó por
fuera y nadie lo registró, ya no salía en ningún lado. Ahora «El trabajo de hoy» lo dice con su semana, cuánto y a cuántos, y su botón
abre Pagos EN esa semana (`irA.semana`); y se cuenta en `loDemasPorEntregar`. Es sólo lo registrado: no se le agregan días a nadie. Se
miran cuatro semanas para atrás, y la que se pagó con la raya de Excel no sale. Sólo dice y lleva: no registra ningún pago.

# La primera semana, del lunes a la hoja de pagos del sábado

5 de diciembre. El primer día ya estaba medido (`docs/PRIMER-DIA.md`): registrar el trabajo de 23 personas cuesta unos
toques. Faltaba lo que hace que alguien la use todos los días: **que con sólo registrar los días, el sábado salga solo lo
que le toca a cada quien, con su hoja para firmar**. Nadie había recorrido la semana entera como persona.

Se recorrió con la base sembrada como está producción (23 personas con su sueldo por semana y sin PIN, 22 parcelas sin
datos, ningún encargado, nada capturado; todo inventado) y como va a pasar de verdad: se empieza a usar un miércoles, un
día falta alguien, otro alguien sale antes, otro se olvida un paso. El recorrido es
`pruebas/auditoria_primera_semana_navegador.py` (83) y cuenta los toques **desde el inicio de la app**, no desde la
pantalla ya abierta.

## Lo que se encontró

| # | Dónde | Qué pasaba |
|---|---|---|
| 1 | Inicio del administrador | Al registrar el primer día, "Para empezar" se apaga, y en el inicio ya no quedaba nada que dijera dónde se registra el día siguiente. La tabla vive en Equipos → El día → Por cortes: tres toques, y hay que saberlo. El recorrido del primer día entraba directo a la pantalla; por eso no se había visto. |
| 2 | Pagos al personal | Un día que nadie registró salía como 23 personas que "no vinieron y nadie ha dicho por qué". Empezando un miércoles: Asistencia (46) y 46 renglones de "Decir qué pasó". Y cada mañana, hasta que alguien registraba el día: 23. |
| 3 | Pagos al personal | Si se pintaba el día y se olvidaba el toque de entrada y salida, también salían los 23 como que no vinieron. |
| 4 | El día → Por cortes | Los lunes "Copiar lo de ayer" no encontraba nada (ayer fue domingo): había que armar el pincel y pintar otra vez, 13 toques en lugar de 5. Lo mismo al poner al corriente un día atrasado. |
| 5 | Pagos al personal | El total y el botón de "Hoja para firmar" estaban al final, debajo de las 23 personas (unas nueve pantallas de deslizar). |
| 6 | El día → Por cortes | Al poner las entradas y salidas, si a una persona le tocaba distinto (salió antes), el aviso eran 23 renglones. |
| 7 | Inicio y El día | Si el día se registra antes de las 5 (el último corte todavía no acaba), la tabla pone sólo la entrada: "la salida se pone al final". Si nadie volvía a esa tabla, al día siguiente ese día contaba para el pago pero **su costo no llegaba a ninguna parcela** (una entrada sin salida es "no se sabe cuánto tiempo"), y nada lo recordaba. |
| 8 | Pagos al personal | En la lista persona por persona sólo se podía "decir qué pasó" (una ausencia). Si la persona sí había venido y faltó registrarla, no había por dónde: había que saber volver a la tabla de ese día. |
| 9 | Pagos al personal | El sábado de pago, si se pedía la hoja para firmar antes de registrar el día, salía con cinco días para todos y no avisaba. |
| 10 | Pagos al personal | Si se pintaba a todos y uno no había venido, y de esa persona se decía su falta (en lugar de borrarle la celda), la app seguía pidiendo su entrada y su salida: un aviso que no se podía apagar. |
| 11 | El día → Por cortes | Entre el corte de 10 a 1 y el de 2 a 5 queda la hora de la comida sin pintar. Esa hora de cada quien queda "por aclarar" (un décimo de su día no llega a ninguna parcela) hasta que alguien toca "La comida (13–14) fue descanso", y nada decía que ese botón existía: 23 ratos por aclarar cada día. |
| 12 | Pagos al personal | La hoja que se firma decía "Semana del 2026-12-07 al 2026-12-13". |
| 13 | Inicio del administrador | El sábado que nadie registró (se pagó de memoria y se olvidó) dejaba de salir en cualquier lado al empezar otra semana: ese día se quedaba sin costo y sin pago registrado, y sólo se veía regresando a la semana pasada en Pagos. |

## Lo que cambió (sin tocar ninguna regla)

- **"El trabajo de hoy"** en el inicio del administrador (`elTrabajoDeHoy`, `hoy.js`): sale cuando "Para empezar" ya se
  apagó. Dice de cuántas personas hay registro hoy, lleva de un toque a la tabla de hoy, nombra los días de esta semana
  que nadie registró (cada uno con su botón) y los días con gente pintada sin entrada ni salida, y lleva a los pagos de
  la semana. Sólo dice y lleva: no registra nada. Se quita con su ✕ como las otras tarjetas del inicio. Mientras tenga
  algo que pedir, las preguntas de la app quedan plegadas en un renglón: lo primero es lo de hoy.
- **Un día que nadie registró se dice una vez** (`diasSinNadie`, `pagos.js`): si le tocaba venir a la gente y de nadie hay
  nada (ni checó, ni se le pintó, ni actividad, ni ausencia, ni pase de lista), Pagos dice "el lunes 7 y martes 8: no hay
  nada registrado de nadie" con el botón de cada día, y la pestaña de Asistencia cuenta dos cosas, no 46. **No cambia el
  pago**: esos días siguen sin contar hasta que se registren o se diga qué pasó. La lista persona por persona sigue
  ahí, detrás de un toque, para cuando de verdad no se trabajó. Con menos de tres personas no se supone nada.
- **Pintado y sin entrada ni salida no es "no vino"** (`pintadosSinMarcas`, `cortes.js`): Pagos lo dice así, por día, y
  lleva a la tabla de ese día, donde se arregla con un toque.
- **Copiar del día más cercano con algo pintado** (`diaParaCopiar`, `cortes.js`): hacia atrás hasta una semana (el lunes,
  "Copiar lo del sábado 12") y, si no hay, hacia adelante sin pasar de hoy (un día atrasado, "Copiar lo del miércoles
  9"). El botón dice de qué día copia.
- **La tabla se abre en el día que se pide** (`irCon("eldia", { tab: "cortes", fecha })`): desde el inicio y desde Pagos.
- **El total y la hoja para firmar, arriba** en Pagos. La hoja avisa si le faltan días enteros antes de imprimirla.
- El aviso de las entradas y salidas junta lo que les pasó igual a varias personas.
- **A quién le falta la salida** (`elTrabajoDeHoy`: `sinSalidaHoy`, `sinSalidaAntes`): el inicio dice "El jueves 10: a 22
  personas les falta su salida. Su día sí cuenta para el pago; sin la salida, su costo no llega a la parcela", con su
  botón a la tabla de ese día, donde un toque les pone la salida por lo pintado. De hoy sólo lo dice cuando ya acabó el
  último corte: antes, que falte la salida es lo normal. No pone ninguna salida solo.
- **"Sí vino: registrar su día"** junto a "Decir qué pasó", en la lista persona por persona: lleva a la tabla de ese día.
  Si no faltó, no hay que inventarle una ausencia.
- Lo pintado HOY sin entrada ni salida no cuenta como pendiente de Asistencia (se dice, pero no es un atraso hasta mañana).
- Lo pintado sin marcas y lo que se quedó sin salida se recuerda **siete días**, aunque ya sea otra semana: el sábado
  registrado antes de las 5 se arregla el lunes. Los días que nadie registró siguen siendo sólo los de esta semana (los
  de antes de empezar a usar la app no son atrasos).
- **Lo que nadie registró la semana pasada se recuerda toda esta semana** (`atrasadosDeAntes`), con su botón a la tabla
  de ese día: sólo si esa semana sí se usó la app y nadie la cerró, y sólo los días posteriores al primero que se
  registró (los de antes de empezar a usarla no son atrasos).
- **La hoja para firmar avisa si HOY todavía no está registrado**: "la hoja sale sin el día de hoy para todos".
- De quien ya se dijo qué pasó ese día (una ausencia) o tiene su actividad tecleada, ya no se pide entrada y salida
  aunque siga pintado.
- **La hora de la comida se avisa** al poner las entradas y salidas: "queda por aclarar: si fue descanso, toca La comida
  (13–14) fue descanso". Sólo avisa; decirlo sigue siendo un toque de una persona (un toque para todos).
- La hoja para firmar y la ventana del pago dicen la semana en palabras (`periodoEnPalabras`): "del lunes 7 al domingo
  13 de diciembre de 2026".
- A Finanzas, que no tiene El día, se le dice quién registra el día; no se le ofrece un botón que no puede abrir.

## La medida

| Qué | Toques desde el inicio de la app |
|---|---|
| Un día igual al anterior, 23 personas | 5 |
| Un día con una persona que faltó | 6 |
| Decir que la comida fue descanso (para todos) | 1 más |
| El lunes (copia lo del sábado) | 5 (eran 13) |
| Poner al corriente un día atrasado | 5 (eran 13) |
| Poner las salidas que faltaron ayer | 3 |
| Llegar a la hoja para firmar | 2 |
| Registrar el pago en efectivo de los 23 | 46 (dos por persona) |
| Cerrar la semana y confirmar los pagos | 2 |

Con los seis días registrados, a cada quien le corresponde exacto su sueldo de la semana; a quien faltó un día, cinco
sextos. Si esos números suben, el recorrido falla.

## Lo que NO se resolvió: son decisiones

1. **El horario del sábado.** La app tiene un horario de 8 horas para todos los días. Si el sábado se trabaja hasta la
   1, a cada quien se le paga su día completo (no hay descuento automático), pero las 23 salidas quedan "por revisar",
   una por persona, todos los sábados. Hace falta que el rancho diga cuál es el horario del sábado.
2. **Registrar el pago de todos de un jalón.** Hoy son dos toques por persona. Depende de cómo pagan: todo en efectivo,
   o una parte dispersada.
3. **La foto de la hoja firmada como comprobante de la semana.** Hoy cada pago pide su comprobante y, sin él, avisa que
   quedó sin comprobante, 23 veces.
4. **Un día que no se trabajó para nadie** (un festivo): hoy se dice persona por persona si fue descanso pagado o no.
5. **La hora de la comida.** Hoy es un toque cada día ("la comida fue descanso"); si nadie lo toca, un décimo del día de
   cada persona queda por aclarar y no llega a ninguna parcela. Si en el rancho la comida es siempre descanso pagado,
   puede quedar como regla y dejar de tocarse. Va junto con los cortes del día, que faltan de validar con Miguel.

## Lo que sigue sin medirse

Todo esto es con teléfono imitado y nombres inventados. Falta que lo hagan una semana de verdad, e imprimir la hoja
desde un teléfono (en la prueba no hay impresora).

## Las otras capturas del administrador (la misma noche)

Se abrieron como persona el gasto de Finanzas, la compra de un insumo, la entrega del almacén y la caja chica, con la
base como está producción. Las formas caben en una pantalla. Lo que se encontró y se corrigió:

- **Gasto:** "Adjuntar comprobante" quedaba tapado por el botón de guardar, que va fijo abajo. Ahora va arriba, en el
  encabezado de la tarjeta. Al guardar, la pantalla dice qué quedó (antes no decía nada).
- **Gasto, ingreso y compra de insumo:** lo que falta se decía en una ventana del navegador. Ahora se dice en la
  pantalla, pegado arriba del botón de guardar (quedan unas 170 ventanas así en pantallas viejas).
- **Compra de insumo:** el gasto quedaba a nombre del perfil "agrónomo" aunque la registrara un administrador; y no
  avisaba si ese importe ya estaba capturado por otro lado (ahora avisa, sin bloquear).
- **Colores que no existían:** el aviso de "guardado" salía sin su verde. Al buscar por qué, cinco colores se usaban en
  una docena de lugares sin estar definidos (el verde de "quedó bien", el rojo de "falló" en las preguntas y en el
  arranque, y tres fondos). Se definieron en los dos temas y una prueba (`src/colores.test.js`) lo vigila.

Medido en `pruebas/facilidad_navegador.py` (44): un gasto son tres toques en su formulario; la compra de un insumo
nuevo, cinco; ninguno pide deslizar ni queda tapado. Desde el inicio, llegar a Finanzas o a Compras son tres toques
por el menú (se pueden anclar al inicio con "Acomodar"). La entrega del almacén no se cambió: cabe en una pantalla.

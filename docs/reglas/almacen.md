# Reglas: Almacén, compras y costo promedio

Parte de `CLAUDE.md`. Léela completa antes de tocar algo de esta área; una regla nueva del área se escribe aquí.

- **`src/almacen.js`**: vales de salida, mermas con causa y conteo a ciegas.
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
- **El costo promedio también se calcula** (`estado.promedios`): cada compra
  (`alm_entrada` con `costoUnit`) conserva cantidad, precio y fecha; el catálogo
  no guarda el promedio (`costo_unit` es sólo el punto de partida, y corregirlo
  a mano es un `alm_costo`: vale de ahí en adelante). **El consumo se queda con
  el costo con que se capturó**; si una compra anterior llega tarde, la
  diferencia sale en `ajustesDeValuacion` (aparte, con causa) y nunca se mezcla
  con el original.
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
- **Compras a medias** (`seguimientoDeCompras`): sin recibir, sin precio o con
  diferencias, con días, responsable y aviso al abrir (`compra_aviso_d`,
  `compra_escala_d`).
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
- **Una compra entra al almacén como MOVIMIENTO, nunca escribiendo la existencia** (22 nov): «Registrar la compra» de
  una solicitud escribía existencia y promedio ya calculados con `aplicarLote`, que no pasa por las protecciones de
  `upd` — lo comprado no subía y el costo de lo consumido cambiaba hacia atrás. Ahora usa `movimientoDeSiempre` con
  identificadores fijos por solicitud y renglón. **`aplicarLote` no es para `inventario` ni para `eventos`.**
- **La misma compra no sale dos veces del flujo** (`gastosDeLaMismaCompra`, `ligarEntradaAGasto`, `resultado.js`): una
  entrada con costo en Inventario y un gasto de insumos del mismo importe (±3 días) se PROPONEN como la misma compra
  en Inventario → Entradas; una persona lo dice. No se liga solo.
- **LO QUE ENTRA DE UN PAPEL CUESTA LO QUE SE PAGÓ POR ÉL (`costosDelPapel`, `lectura.js`; 24 dic).** Los renglones de una factura vienen sin IVA y sin
  el descuento. Entrando así, una compra de $1,160 metía $1,000 al almacén y los otros $160 no contaban en ningún lado: la compra no es gasto, y lo
  que se usaba salía sin ellos. A cada renglón le toca su parte de lo pagado (sin el IVA, si el rancho dijo que lo recupera). Si los renglones no suman
  lo que dice el papel, no se adivina: entran como vienen. Y una entrada que alguien capturó sin IVA también se propone como la misma compra.
- **UN TOTAL ESCRITO CON COMA VALE LO QUE DICE (24 dic).** En «Revisa y corrige» los campos son de texto: "23,200" quedaba como un gasto de $23. Todo lo
  que se teclea ahí pasa por `aNumero`; si no se entiende, no se registra y se dice.
- **Lo aplicado con producto del almacén sale en «Insumos consumidos»** del resultado (no en «Gastos capturados a una
  parcela»): mismo total, otro renglón.
- **Usar lo del almacén no es dinero que sale** (`esConsumoDeAlmacen`): el gasto que nace de una aplicación con
  producto del inventario (`deInventario`, `aplicacionId`, `indicacionId`) es costo y NO va al flujo.
- **Una merma o un faltante vale lo del día en que pasó** (`costoEntonces`), como un consumo; lo recibido sin precio
  no se valúa al promedio (`valorDelInventario` lo deja fuera hasta valuarlo); alta de artículo: `revisarArticulo`.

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
- **Inventario → Movimientos enseña TODO lo que pasó en el almacén** (`renglonesDelAlmacen`, `movimientos.js`; 25 dic): lo que entró, se
  entregó, se usó, regresó, se movió, se ajustó o se contó, con a dónde fue y cuánto le cambió a la existencia. Usar lo que ya se había
  entregado no la baja otra vez, y se dice. Sólo leía los insumos tecleados en una actividad, y con el almacén en uso decía que no
  había movimientos. Lo de antes de que cada cosa dejara su movimiento sale de su actividad o de su entrada, sin repetirse.

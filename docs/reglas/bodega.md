# Reglas: Corrida de ajo, estibas y el punto de venta

Parte de `CLAUDE.md`. Léela completa antes de tocar algo de esta área; una regla nueva del área se escribe aquí.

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
- **`src/reporteCaja.js` + «Caja de la bodega» (página `caja-bodega`)**: el PDF «Reporte de caja» del punto de venta de
  Aguascalientes se lee en el teléfono, se revisa con su propia aritmética (tarjeta de crédito contra detalle, ventas,
  efectivo, lo por cobrar contra el día anterior) y queda como `corte_bodega` (id fijo por día). Sólo totales: NUNCA
  nombres de clientes ni teléfonos. No crea ventas ni cobros. `auditoria_caja_bodega`.
- **La corrida en vivo se guarda en el teléfono** (`src/corridaViva.js`, `LLAVES.corrida`): cajas contadas, tarimas en
  la mesa, cortes, conteos y estibas cerradas del día. Salir de la pantalla o recargar la retoma (sólo la de HOY y sin
  terminar); al terminar el día se borra. Si agregas estado nuevo a la corrida que deba sobrevivir, agrégalo a
  `CAMPOS_DE_CORRIDA_VIVA` y al efecto que la guarda. Recorrido: `pruebas/auditoria_bodega_navegador.py` (46), una
  corrida simulada completa de la parcela al cobro. **Ajustar el ajo terminado pide motivo.**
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
  llega más lejos: `mesesDeExcel`; y si llega igual de lejos y dice otra cosa es el mismo libro corregido y vale ése, sin que la versión
  vieja lo regrese si alguien la vuelve a subir —24 dic—): por día ventas, compras y abonos a proveedores, gastos, sueldos, lonches, lo del rancho y cómo
  se cobró; por mes productos (kilos; el importe sólo desde febrero de 2026, antes `null`, no cero), proveedores, inventario final e
  informe. Las columnas se ubican por título y encabezado (el formato cambió en 2025). Lo que no cuadra entre el informe y sus días
  se DICE (`avisos`), no se corrige. **Es HISTORIA de la bodega**: no crea ventas, compras, gastos ni deudas suyas (hay prueba); lo que
  dice que le tomó al rancho y le entregó sí cuenta en Finanzas (`bodegaYRancho.js`, desde el 23 dic). Se ve en dos lados: `ventasPorDia` lo usa SÓLO donde no hay venta de la app ni día del programa anterior (`deExcel`: sin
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
  **CADA PRODUCTO, UN NOMBRE (25 dic; `src/productosDeBodega.js`).** El libro escribe «AJO *8», «GUAJILLO» y «FRIJ. PINTO»; el programa y la app, «AJO #8», «CHILE
  GUAJILLO» y «FRIJOL PINTO»: en el año salían en dos renglones, partidos en junio, cuando cambió la fuente. `nombresDeProductos` los llama igual sólo si son
  exactamente el mismo (LARGO EXTRA no es CHILE LARGO LISO) y la hoja dice cuáles juntó (`productosJuntados`). Para decir cuánto fue «de chile»,
  `familiasDeProductos`. Un proveedor con K o con C es el mismo (`comoSuena`) y se llama como en la app o como en el libro más nuevo.
  **LO COBRADO CUADRA CON LO VENDIDO (24 dic):** vendido = `contado` + `creditos` + `sinCobro` (lo de los días que el libro no trae
  completos, con sus fechas), y efectivo + transferencia = `contado` + `abonos`. En el libro, la casilla TRANSFERENCIA es lo que los
  clientes abonaron por transferencia (sale de la misma lista de créditos y abonos): es abono, no venta. Un libro mandado a medio día
  trae lo fiado de un día sin su venta: ese día no se sabe cómo se cobró. Si un día anotó más crédito que venta se dice en los avisos.
  Y donde no suma se dice cuánto y por qué, igual en la pantalla, el reporte y el asistente (`noSuma`, 25 dic: de mayo faltaban los del día en que el programa
  y el libro no dicen lo mismo, y la nota aseguraba que cuadraba). De quién era lo vendido también suma: lo que los libros no dicen va en su renglón (`noDiceDeQuien`).
  Los kilos que un libro trae sin importe se llevan aparte (`kilosSinImporte`): juntos con el dinero de otros meses, el kilo parecía más barato.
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
  **El día que el año pasado no se abrió no se pronostica (25 dic, `cerroElAnioPasado`)**: de Navidad decía «$33,159» y a quién esperar.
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

**REVISIÓN A FONDO DE LAS CUENTAS (22 dic; `src/cuentasDeLaBodega.test.js`: semanas inventadas al azar donde la caja, los
kilos, el crédito, la valuación y la cuenta con el rancho cuadran entre sí).** Lo que se corrigió:
- Un cobro mal capturado ya se puede cancelar: Por cobrar → «Ver los cobros» (antes la app mandaba a cancelarlo y no había dónde).
- Una venta con abonos no se cancela hasta cancelar su cobro: si no, ese dinero se quedaba sin dueño. Si el ticket ya está en
  una factura, se avisa.
- Lo del rancho en cada abono es la diferencia contra lo que ya iba: al terminar de pagar suma exacto (antes, centavos de más o menos).
- Valuación: lo vendido antes de anotar la compra ya no se queda además en el inventario final; y el redondeo del promedio a
  centavos sale en su renglón (antes decía «no cuadra» sin que nada estuviera mal).

**LA BODEGA EN UNA SOLA SERIE, TAMBIÉN EN LA PANTALLA (23 dic).** El Resumen del punto de venta y lo que ve Dirección en «Caja de la bodega»
salen de `src/historiaBodega.js`: cada día se cuenta una vez (de la app si ahí se vendió; si no, del programa anterior; si no, del libro
de Excel), y `pantallas/BodegaMesPorMes.jsx` lo enseña mes por mes diciendo de dónde salió. Antes el calendario traía ventas y abajo decía
«no hay nada registrado en ese periodo». El día del último respaldo cuenta aunque venga a medias (`diaDelRespaldo`). «Por dónde se vende
lo del rancho» trae las mismas cifras que Finanzas → Resultados y no suma los dos canales.

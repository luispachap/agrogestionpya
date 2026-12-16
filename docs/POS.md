# El punto de venta de la bodega (decidido por Luis, 12 dic 2026)

Estado (13 dic): **construido** — catálogo, precio del día, clientes con precio especial, venta y ticket; el perfil
`bodega` (hoja 65); cobrar lo que se debe (una transferencia paga varias notas), marcar entregado, gastos por categoría
con comprobante, y la caja del día con su cierre (el fondo de mañana es lo contado hoy). **Falta**: compras a terceros,
proveedores e inventario; la cuenta rancho ↔ bodega y los resultados; la gente de la bodega en Pagos al personal; pedir
factura; «Resumen»; pasar los datos del programa anterior. Sin probar: el ticket en la Epson y la foto del comprobante
contra el almacén de archivos de verdad. Sustituye al programa de Pepe («P&A AGROSELECTOS POS PRO»), que
vive en una sola computadora y no se puede modificar sin pagar. Va DENTRO de AgroGestión: misma app, misma
base. La dirección `pos.agroselectos.com` ya existe (15 dic): otra puerta al mismo sitio que abre en el punto de venta (`src/puerta.js`).

## El modelo (no se cambia sin Luis)

- **Dos clases de mercancía que nunca se mezclan.**
  - *Producto del rancho*: está en la bodega **en consignación**. Sigue siendo inventario del rancho hasta
    que se vende. **No hay venta interna ni precio de transferencia.** Su costo es el costo de producción
    por kilo + el flete rancho → bodega (gasto con destino bodega, repartido entre las cajas del viaje).
  - *Producto de terceros* (chiles secos, frijol, semillas, ajo comprado a otros): compra y venta de la bodega.
- **La bodega como célula**: utilidad bruta de producto del rancho vendido ahí + utilidad bruta de terceros
  − gastos de la bodega.
- **El rancho como productor**: la utilidad por cultivo y ciclo, partida por CANAL (vendido desde el rancho ·
  a través de la bodega). El renglón «a través de la bodega» es el mismo dinero que el primero de la célula,
  visto del otro lado: **nunca se suman los dos**. Agroselectos = ventas totales − costos totales, una vez.
- **Comparación de canales, sólo informativa** (no entra a ninguna cuenta): lo vendido en bodega − lo que esos
  kilos habrían dado al precio del rancho de esa semana (sale del histórico de ventas del rancho; nadie lo
  fija) − gastos de la bodega; con días de cosecha a venta y de venta a cobro, y dinero parado. El rancho da
  liquidez inmediata a menor precio; la bodega más utilidad a cambio de semanas. La app informa; no decide
  cuánto mandar a cada canal.
- **Costo provisional**: el costo por kilo de un ciclo no se conoce completo hasta que cierra. La venta lleva
  el acumulado a ese día, marcado provisional; la diferencia al cerrar va aparte (como `ajustesDeValuacion`).
- **Cuenta rancho ↔ bodega en su propia sección**, nunca como proveedor (en el programa de Pepe el rancho era
  un proveedor y su saldo se restaba de lo que se debe a terceros). Las transferencias de clientes que caen a
  la cuenta del rancho se dicen así, con cliente y ticket.

## Quién manda

Benito (encargado de la bodega) manda allá: vende, compra, cambia precios, cancela. **Nada le pide
autorización**; todo queda con su nombre y motivo, a la vista de Dirección y administración. Nada se borra:
una venta se cancela con motivo.

## Lo que debe hacer

1. Catálogo de la bodega con las dos clases, precio de venta y precio por cliente. **Histórico de precios**:
   cada cambio con fecha; cada venta guarda el precio al que se vendió.
2. Venta rápida: cliente, productos, kilos, forma de pago (efectivo · transferencia · crédito · pendiente),
   entrega (quién lleva, pendiente/entregado), ticket. Pendientes por cobrar y por entregar del día.
3. Caja del día: el fondo se jala del cierre anterior; efectivo esperado contra contado; cierre.
4. Clientes: estado de cuenta, pagar varias notas con una transferencia, abonos.
5. Compras a terceros en UN solo lugar (kilos y precio → inventario y deuda).
6. Cuenta rancho ↔ bodega y los resultados por célula y por canal.
7. Pasar clientes, saldos e inventario del respaldo de Pepe, con fecha de corte (depende de qué traiga).
8. **Pedir factura** desde los tickets: llega a Luis armada (cliente con sus datos fiscales, conceptos,
   importes, tickets); él escoge el RFC; la app enseña lo facturado en el año por RFC (de la descarga del
   SAT) y SÓLO informa. Se timbra fuera; se liga al aparecer en el SAT o pegando el folio. Timbrar desde la
   app cuesta por timbre (proveedor autorizado, sellos en servidor): no se hace sin autorización de Luis.

## Sin internet y sin luz

- Vende sin señal como el resto de la app: se guarda en el aparato y sube al volver.
- Sin luz: se vende desde el teléfono y el **ticket es digital** (imagen o PDF para compartir); se imprime
  después si hace falta.
- Dos aparatos sin señal: el folio del ticket lleva algo del aparato para que no se repita; la existencia
  puede quedar en negativo y se avisa (regla del almacén: no bloquea).

## Sin probar / por saber

- El ticket en la Epson TM-m30III desde el navegador (prueba con Benito presente).
- Qué trae el archivo de «Descargar respaldo» del programa de Pepe.
- Lo dicho en los videos de Benito está transcrito fuera del repositorio (trae nombres de clientes).

## Nada se pierde: lo que hacía el programa anterior (Luis, 12 dic)

**Regla: toda función del programa anterior permanece o mejora; ninguna se quita.** Esta lista sale de los
diez videos de Benito. El punto de venta no se da por terminado mientras un renglón no tenga su equivalente
probado, y no se suelta el programa anterior antes de eso.

| # | Lo que hacía | Cómo queda o mejora |
|---|---|---|
| 1 | Entrar con usuario y contraseña; dar de alta varios usuarios | Cuentas de AgroGestión, cada quien la suya; todo queda con nombre |
| 2 | Al abrir el día, teclear el fondo inicial (el efectivo contado ayer) | Se jala solo del cierre anterior; se confirma o se corrige con motivo |
| 3 | Alta de producto: nombre, categoría, precio de compra y de venta | Igual, más la clase (del rancho / de terceros) |
| 4 | Cartera de productos; activar o desactivar uno | Igual |
| 5 | Cambiar el precio de un producto | Igual, y queda el histórico de precios |
| 6 | Venta: productos por categoría (chiles secos, frijoles, semillas, cereales, ajos por número) | Igual, con buscador |
| 7 | Venta: escoger cliente, o «cliente general» sin nombre | Igual |
| 8 | Venta: empleado que entrega y estado de envío (pendiente · entregado · sin entregar) | Igual |
| 9 | Venta: ver ahí mismo lo que ese cliente ya debe | Igual |
| 10 | Venta: cantidad en kilos o cajas y cambiar el precio en esa venta (cliente frecuente) | Igual, más precio guardado por cliente |
| 11 | Forma de pago: efectivo · transferencia · crédito · pendiente de pago | Igual |
| 12 | Cobrar sin ticket o cobrar con ticket; imprimir las veces necesarias | Igual, más ticket digital para compartir |
| 13 | «Limpiar» la venta a medias para atender a otro | Mejora: la venta a medias se puede dejar en espera y retomar |
| 14 | Pendientes por cobrar del día y pendientes por entregar, con «entregar», «ticket» y «liquidar» | Igual |
| 15 | Historial de ventas: por cliente y por fechas; total del día, tickets, efectivo, crédito | Igual |
| 16 | En una venta ya hecha: cambiar forma de pago, marcar entregado, reimprimir | Igual, con rastro de quién y cuándo |
| 17 | Modificar o eliminar una venta | Mejora: se corrige o se cancela con motivo; no desaparece |
| 18 | Clientes: compras de un periodo, estado de cuenta chico para mandar por WhatsApp | Igual |
| 19 | Clientes: marcar notas pagadas (con qué), abonar una parte, ver abonos del periodo, deshacer un pago | Igual; una transferencia paga varias notas de un toque; deshacer = cancelar con motivo |
| 20 | Proveedores: cartera con saldos, alta (nombre, teléfono, dirección, nota) | Igual, sólo terceros; el rancho va en su propia cuenta |
| 21 | Proveedores: registrar compra, registrar abono (efectivo o transferencia), movimientos, modificar y eliminar | Igual; la compra en un solo lugar; cancelar con motivo |
| 22 | Inventario: valor total, existencia en kilos por producto, aviso de que se acaba | Igual, separando lo del rancho de lo de terceros |
| 23 | La venta descuenta la existencia sola | Igual |
| 24 | Entrada por compra con varios productos (kilos, precio, proveedor), total y recibo impreso | Igual; lo del rancho entra como consignación, no como compra |
| 25 | Cierre de caja: efectivo esperado contra contado y su diferencia | Igual |
| 26 | Cierre: ventas en efectivo, a crédito, con transferencia; notas atrasadas cobradas por transferencia; transferencias que cayeron al rancho | Igual, con su nombre claro y cliente y ticket |
| 27 | Cierres guardados | Igual |
| 28 | Negocio: nombre, dirección, lo que dice el ticket, logo | Igual |
| 29 | Descargar respaldo a mano | Mejora: los datos viven en la nube y en el aparato; respaldo sin depender de una persona |
| 30 | Reporte del día en PDF para mandar al grupo del rancho | Igual, y el rancho además lo ve en la app |
| 31 | Salir al cerrar el día | Igual |

Si al ver el respaldo o al platicar con Benito aparece una función que no está aquí, se agrega a la lista.

## La venta se rediseña para ser rápida (Luis, 13 dic)

Luis: el proceso de venta de hoy «no es un proceso internalizado, es un proceso consciente»; sí se mejora y
hay que bajar el tiempo de captura de un ticket. **No se copia el orden de pantallas del programa anterior.**

- Una sola pantalla, sin deslizar: cliente · productos · cobrar.
- Cliente: «cliente general» de entrada; los frecuentes a un toque. Escoger un cliente trae lo suyo: sus
  productos de siempre, su precio, su forma de pago y si se le lleva.
- Producto: botones grandes con lo más vendido arriba; buscador al teclear; cantidad con teclado de números;
  kilos o cajas; el precio ya viene puesto y se puede cambiar.
- **El botón de la forma de pago ES el de cobrar** (Efectivo · Transferencia · Crédito · Pendiente): un toque
  cierra la venta y saca el ticket. En efectivo, «con cuánto paga» opcional para decir el cambio.
- La entrega nace «entregado» (el cliente está ahí); sólo se toca si se manda.
- En computadora, todo con teclado: escribir busca, Enter agrega, una tecla por forma de pago.
- Meta: venta de mostrador de un producto en 3 toques (producto, cantidad, cobro); cliente frecuente a
  crédito en 3 o 4. Se mide con un recorrido que cuenta toques (como `facilidad_navegador.py`) y, ya en uso,
  con el tiempo real de Benito. Imprimir sin la ventana de impresión depende de un ajuste del navegador de
  esa computadora: sin probar.

## Precio del día y precios especiales (Luis, 13 dic)

- Se pesa en báscula y los kilos se teclean.
- **Precio del día** por producto: se pone en la mañana si cambió; si no se toca, sigue el de ayer. Si no se
  sabe luego, se pone después, «pero que quede establecido». Cada precio del día queda en el histórico.
- **El precio especial nace del precio del día**: en el renglón de la venta hay botones −1, −2… y +1 para
  bajar o subir a consideración. Al cliente frecuente se le guarda la DIFERENCIA (−2), no un precio fijo: así
  sigue al precio del día.
- Cada venta guarda precio del día, diferencia y precio final: se puede decir cuánto se dio de descuento, a
  quién y en qué producto.
- Lo vendido antes de poner el precio del día se queda con el precio al que se vendió (no se cambia hacia
  atrás); se dice que se vendió con el precio anterior.
- Vender por debajo del costo se avisa; no se bloquea (Benito manda).
- Los descuentos son casi siempre en pesos por kilo (botones −1, −2, +1). También se puede en porcentaje:
  un cambio de «$» a «%» en el mismo renglón; la diferencia guardada de un cliente dice si es pesos o
  porcentaje. El ticket y el histórico guardan siempre el precio final en pesos.

### Lo que la lista de 31 no traía (13 dic, visto en pantalla; Benito no lo explicó en los videos)

El menú del programa anterior es: Venta · Productos · Inventario · Ventas · Clientes · Proveedores ·
Resumen · Gastos · Caja · Negocio. Faltaban en la lista:

| # | Lo que hacía | Cómo queda o mejora |
|---|---|---|
| 32 | **Gastos** de la bodega (hoy se teclea todo cada vez) | Categorías de un toque (flete, envíos, gastos generales… las reales las dice Benito), monto, comprobante (foto) y de dónde salió (caja u otra); «modo libre» para escribirlo. Lo pagado con la caja baja el efectivo esperado del cierre |
| 33 | **Resumen** (no se vio qué trae) | Por ver con Benito; como mínimo ventas, utilidad, cobranza e inventario por periodo |
| 34 | «Cargar precios rápido»: tabla de todos los productos para cambiar precios | Es la pantalla del precio del día |
| 35 | Cierre: comentario del cierre; rango de fechas; renglones propios (abonos parciales del día en efectivo, notas atrasadas en efectivo y por transferencia, otros abonos, pagos o anticipos a proveedores en efectivo, ajustes sin caja, cobrado en efectivo, neto de transferencia) | Los mismos renglones, cada uno con su detalle al tocarlo |
| 36 | Ayuda «?» en cada cifra del cierre | Igual |

**Los videos no son el inventario completo de funciones**: antes de construir cada pantalla se revisa su
imagen en los videos, no sólo lo dicho, y se confirma con Benito.

### El video 11 (gastos y nómina), revisado el 13 dic

El programa anterior es **un solo archivo .html abierto desde el escritorio de la computadora** (carpeta de
OneDrive): los datos viven en el navegador de esa máquina. Sacar el respaldo es lo primero.

| # | Lo que hacía | Cómo queda o mejora |
|---|---|---|
| 32 (completo) | Gastos: fecha, categoría, monto, forma de pago, estado (pagado / pendiente), comentario, comprobante. En la práctica sólo hay dos categorías, «Nómina» y «Otro»: casi todo va a «Otro» con el detalle tecleado (viáticos, lonches, limpieza, bolsas) | Categorías de un toque sacadas de lo que ya teclean + modo libre; lo demás igual |
| 37 | Tarjetas en Gastos: gastos de hoy, del intervalo, «utilidad neta propia», cuentas por cobrar | Igual, con la utilidad partida en producto del rancho y de terceros |
| 38 | Agregar y quitar categorías de gasto | Igual |
| 39 | Reporte de gastos por fechas y categoría: total, movimientos, cuánto salió de la caja, pendiente; imprimir | Igual |
| 40 | Historial de gastos con buscador | Igual; cancelar con motivo |
| 41 | Nómina sencilla de la bodega: trabajador con su sueldo guardado, periodo (semana actual), sueldos base, extras, faltas o descuentos, adelantos y bonos con motivo, pagar e imprimir recibo; el pago cae solo a Gastos | La gente de la bodega entra a Pagos al personal de AgroGestión (ya hace todo eso y más), marcada como de la bodega para que su costo vaya a los gastos de la bodega. **Luis: sí (13 dic)** |

Mejoras de gastos y nómina propuestas a Luis el 13 dic (candidatas, no construidas): gasto repetido de un
toque («igual que la última vez»); de dónde salió el dinero (caja · transferencia · bolsillo de alguien →
cuenta con esa persona); gasto «del rancho pagado por la bodega» (viáticos al rancho) que va a la cuenta
rancho ↔ bodega y no a los gastos de la bodega; foto del comprobante desde el teléfono; gastos fijos del mes
(renta, luz) que la app pregunta; gasto contra venta del periodo; pendientes de pago con fecha.
Los viáticos de ir al rancho por producto son gasto **de la bodega** (Luis, 13 dic).

## Orden de construcción (acordado el 13 dic; nada construido)

1. Catálogo de la bodega (rancho en consignación / terceros), precio del día con histórico, pantalla de venta
   rápida con precios especiales y ticket (también digital).
2. Caja del día y cierre con todos sus renglones; gastos por categoría.
3. Clientes y cobranza; pendientes por cobrar y por entregar.
4. Compras a terceros, proveedores e inventario de la bodega.
5. Cuenta rancho ↔ bodega; resultados por célula y por canal; resumen.
6. Gente de la bodega en Pagos al personal; pedir factura.
7. Pasar los datos del respaldo del programa anterior; correr en paralelo; soltar el anterior.
Cada etapa: batería completa antes de publicar. Falta para cerrar el diseño: el respaldo, la pantalla
«Resumen», las respuestas de Benito y la prueba del ticket en la Epson.

## Dicho por Luis el 13 dic (corrige lo supuesto de los videos)

- La venta es por kilo; cada caja se pesa (pesa unos 14.5 kg, varía mucho). La caja es sólo referencia.
- **Cuando un cliente transfiere, cae a la cuenta de la familia** («de nosotros»), no a una de la bodega.
- **«Rancheros» es un proveedor distinto: NO es el rancho.** Las compras de ajo a «Rancheros» de los videos
  (a $63, $77, $87) son compras a terceros. El rancho en el programa anterior es «Bodega Rancho».
- La impresora de tickets es la Epson TM-m30III. De la báscula no se sabe marca ni modelo.

## Etapa 3 construida (14 dic): compras, proveedores y existencias

- **Proveedores** (`bod_proveedor`): sólo terceros. El rancho no es un proveedor.
- **Compras** (`bod_compra`): UN solo lugar. Renglones en kilos con su precio; se paga con efectivo de la caja, por
  transferencia o a crédito. Mete los kilos a las existencias y, si fue a crédito, la deuda. Lo del rancho no se puede comprar.
- **Lo que se debe a proveedores** (`saldosDeProveedores`, `bod_pago_proveedor`): lo comprado a crédito menos lo abonado;
  no deja pagar de más. Lo pagado o comprado con efectivo baja lo esperado en la caja.
- **Llegó del rancho** (`bod_entrada`): kilos de un producto del rancho, en consignación, SIN precio. Su costo
  (producción + flete) llega con la cuenta rancho–bodega (etapa siguiente); mientras, de lo del rancho no se dice margen.
- **Existencias** (`existenciasDeBodega`): se calculan de compras, llegadas, ventas, ajustes y conteos, en el orden en
  que pasaron. Sin ninguna entrada ni conteo dice "sin contar", no cero. Puede quedar en negativo (se dice; vender no
  se bloquea). "Se acaba" sale de lo que se vende por semana (últimos 28 días), no de un número fijo.
- **Conteo** (`bod_conteo`): absoluto y a ciegas (lo anotado se enseña después de guardar). Así se pone el inventario inicial.
- **Merma o devolución** (`bod_ajuste`): siempre con causa; "no se sabe" es una causa.
- **Costo promedio y margen** de lo de terceros (`margenDe`); vender abajo del costo avisa y no bloquea.
- Las funciones 23–27 de la lista del programa anterior (proveedores, inventario en kilos, aviso de que se acaba,
  entrada por compra con recibo) quedan cubiertas. Recorrido: `auditoria_pos` (104).

Falta: la cuenta rancho–bodega y los resultados por célula y por canal; "Resumen"; la gente de la bodega en Pagos al
personal; pedir factura; pasar los datos del programa anterior.

## Etapa 5 construida (14 dic): el resumen, la cuenta rancho–bodega y los dos canales

Todo en `src/cuentaBodega.js` (puro) y la pestaña "Resumen" del punto de venta. Son VISTAS: nada entra a las cuentas
del rancho (resultado, flujo, cierre de mes), y hay prueba.

- **Cuenta rancho ↔ bodega** (`cuentaConElRancho`): a favor del rancho, lo que la bodega YA COBRÓ por producto del rancho
  (de contado al vender; a crédito, la parte del rancho de cada cobro). En contra: toda transferencia de un cliente (cae a
  la cuenta de la familia, sea producto del rancho o de terceros) y el efectivo que se llevó al rancho. A favor otra vez:
  lo pagado por transferencia a nombre de la bodega (compra a un tercero, proveedor, gasto). El saldo dice quién le debe
  a quién. Lo del rancho vendido a crédito y sin cobrar se dice aparte: todavía no es deuda.
  - **Supuesto por confirmar con Luis**: que toda transferencia que PAGA la bodega sale de la cuenta de la familia (la
    bodega no tiene cuenta propia). Si no es así, ese renglón sobra.
  - **No se cuenta, y se dice**: el efectivo "depositado al banco" (no se sabe a qué cuenta) y los gastos que alguien puso
    de su bolsa. Falta que Luis o Benito digan qué son.
- **Resultado de la bodega** (`resultadoDeLaBodega`, por periodo): lo propio = vendido de terceros − lo que costaba ESE
  día (`costosAlSalir` en bodega.js: el costo promedio justo antes de cada venta; una compra posterior no lo cambia) −
  mermas de terceros a ese costo − TODOS los gastos de la bodega. Lo vendido sin ninguna compra antes no tiene costo: se
  dice y no cuenta utilidad. La diferencia de un conteo todavía no se valúa aquí.
- **El costo del producto del rancho** (`rancho_costo_kilo`, `decirCostoDelRancho`): no vive en la bodega. Lo dice la
  administración por categoría (Ajo), por kilo, con "desde" y de dónde sale; cambiarlo es otro hecho y vale de ahí en
  adelante. Es PROVISIONAL (el costo del ciclo no se conoce hasta cerrar) y hoy lo teclea una persona: la app todavía no
  lo propone desde el costo del ciclo entre los kilos cosechados (falta que haya kilos y ciclos cerrados). El flete del
  rancho a la bodega va hoy en los gastos de la bodega (mismo resultado de la célula); si se quiere dentro del costo por
  kilo, se suma al decirlo. Sin costo dicho para la fecha de una venta: "no se sabe", nunca cero.
  - Lo ven la administración y Dirección (`veCostoDelRancho`). **A la bodega no le llega**: el hecho no es `bod_*` y la
    base no se lo manda; su Resumen dice lo vendido del rancho y "su costo lo lleva el rancho".
- **Los dos canales** (`porCanal`, sólo administración y Dirección): por la bodega (kilos, precio promedio, por cobrar,
  días de la venta al cobro) y desde el rancho (los ingresos capturados en la app). No se suman. Días de cosecha a venta:
  falta (necesita la traza de lo que llega a la bodega).
- **No construido**: juntar bodega + rancho en una sola cifra de Agroselectos. Antes hay que saber cómo se capturan hoy
  en el rancho las transferencias de clientes de la bodega (si alguien las anota como ingreso, se contarían dos veces).
- Recorrido: `auditoria_pos` (117). Pruebas: `cuentaBodega.test.js` (12).

## El respaldo del programa anterior y lo que contestó Benito (14 dic)

Llegaron el respaldo («Descargar respaldo»), el Excel auxiliar de diciembre y sus respuestas. **Ninguno va al
repositorio** (traen clientes, teléfonos, importes y la contraseña cifrada del usuario).

**El respaldo es UN archivo JSON con todo** (`data`): `products`, `customers`, `sales` (con sus renglones, costo y
utilidad por renglón, forma de pago, estado de cobro, quién entregó), `debtPayments` (abonos, cada uno apunta a su
nota), `expenses`, `inventoryItems`, `inventoryLots` (cada entrada con su proveedor, fecha y costo), `inventoryMovements`
(cada venta dice de qué lotes salió: `lotUsages`), `suppliers`, `supplierPurchases`, `supplierPayments`, `cashOpenings`,
`cashClosures`, `employees`, `payrollEntries`, `users` y `settings`. Se puede leer entero, sin IA. Empieza a mediados de
mayo de 2026; el inventario se aplica a las ventas desde junio.

Lo que eso permite en la etapa de pasar los datos:
- Productos, clientes y proveedores: tal cual. Hay productos de prueba («Nuevo producto») e inactivos: no pasan solos.
- Lo que debe cada cliente: las notas sin pagar, una por una (son pocas). Entran con fecha de corte.
- Lo que se debe a cada proveedor de terceros: comprado − pagado, con fecha de corte.
- Existencias: NO se copian del programa; se arrancan con conteo físico (regla de siempre). El programa sirve de comparación.
- **De quién era lo vendido**: como cada venta dice de qué lote salió y cada lote dice su proveedor, se sabe qué se
  vendió del rancho y qué de terceros, por producto y por mes. Es la base del histórico por canal.
- Ventas, abonos, gastos y cierres de antes: al HISTÓRICO; no crean ventas, cobros ni gastos de hoy.
- La contraseña del usuario (viene cifrada) no se lee ni se pasa.

**Cómo lleva el programa al rancho** (confirma lo supuesto): el rancho es el proveedor «BODEGA RANCHO». Lo que llega
entra como compra a un precio por kilo (más bajo que el de los rancheros de fuera). Los ABONOS a ese proveedor son: las
transferencias de clientes (la nota del abono dice de qué cliente), y el efectivo que se manda o se deposita al rancho.
Por eso su saldo sale «a favor» y revuelto con los proveedores de verdad. En AgroGestión eso es la cuenta con el rancho.

**Lo que contestó Benito:**
- El efectivo que se manda o se deposita al rancho se anota como abono a «Bodega Rancho». → En la cuenta con el rancho,
  el efectivo depositado al banco TAMBIÉN es dinero que el rancho ya tiene (falta cambiarlo: hoy va aparte).
- No ha habido devoluciones de clientes. La merma o pérdida de peso del ajo se ajusta en el inventario.
- Pedidos por teléfono: se alista, lo lleva uno de los muchachos, se hace el ticket como «pendiente de pago» y al
  regresar con el efectivo se cambia a pagado; si el cliente firma, queda a crédito. → Hace falta el estado «en reparto»
  con quién lo lleva, y cobrarlo al regresar de un toque.
- No hay anticipos de clientes. No hay tope de crédito: los mayoristas se consultan con Miguel caso por caso.
- No sabe cómo calcula el programa la utilidad.
- Gastos fijos: luz, internet y mantenimiento de la bodega. Los demás de diario: lonches, viáticos, bolsas, comisiones.
- «Resumen» casi no lo usa: sólo al hacer inventario físico. Dice que eso es todo lo que usa del programa.
- El respaldo lo sube a su WhatsApp a diario o cada semana.

## Etapa 7, primera parte, construida (14 dic): pasar los datos

Luis: los nombres de clientes pueden vivir en los datos; lo que no va es nombres en el código. `src/respaldoPos.js`
lee el respaldo y propone; `PasarDelPos.jsx` (pestaña «Ticket», sólo administración) lo enseña y lo pasa. Ver CLAUDE.md.
Pendiente de esta etapa: con qué saldo empieza la cuenta con el rancho (decisión de la familia); el costo de arranque
de lo de terceros (hoy, tras el conteo inicial, su costo «no se sabe» hasta la primera compra); el estado «en reparto»
de un pedido por teléfono; correr en paralelo y soltar el programa anterior.

Ya construido además (14 dic): el costo de arranque de lo de terceros (el que le tenía el programa) y «En reparto»
(al regresar el repartidor, un toque entrega y cobra, o deja a crédito si el cliente firmó).

## Decidido por Luis el 14 dic (tarde)

- La cuenta con el rancho arranca con el saldo del programa anterior.
- Al vender no sale un botón por calibre: sale el producto («Ajo»), en su renglón el calibre (mueve el precio solo) y,
  cuando hay de los dos, si es de Agroselectos o no; si según las existencias no hay del rancho, se puede marcar igual
  con su advertencia (puede ser un error de inventario). Construido: `src/gruposBodega.js`.

## Pedir factura: construido (15 dic)

Pestaña «Facturas» del punto de venta. La bodega escoge al cliente, marca sus tickets y pide la factura; los datos
fiscales del cliente se piden una vez. A quien factura le llega armada (razón social, RFC, CP, régimen, uso, conceptos,
total, tickets y nota), la hace donde siempre y aquí anota con qué RFC salió y su folio fiscal. La administración ve lo
facturado desde aquí en el año por RFC. No timbra ni calcula impuestos. Falta: que le AVISE a quien factura (hoy lo ve
al abrir la pestaña), ligarla sola contra la descarga del SAT y timbrar desde la app (cuesta por timbre; decide Luis).

## La nómina va DENTRO del punto de venta (Luis, 15 dic; cambia lo dicho el 13)

«Se les paga de la bodega… Benito lo ve… no puede ser que le quite capacidades con esta nueva aplicación.» La gente de
la bodega NO va a Pagos al personal del rancho: tiene su pestaña «Nómina» en el punto de venta (función 41), con lo
mismo que el programa anterior y mejor: sueldo guardado por semana, extras, bono y descuento con motivo, adelantos que
se anotan y sólo se PROPONEN descontar, recibo, cancelar con motivo, y lo pagado sale solo en Gastos y en la Caja.

Construido el mismo día de lo que faltaba de la lista: 15 (historial por cliente y fechas), 16 (cambiar la forma de pago,
sólo el mismo día y con motivo), 30 (reporte del día, en texto para mandar o imprimir) y 40 (buscador en gastos).
El logo (28) y el recibo de compra (24) se hicieron el 15 dic. Quitar una categoría de gasto (38) también (15 dic): «Acomodar
categorías» la saca de los botones (`bod_categoria_gasto`, vale lo último; sus gastos siguen igual) y la vuelve a poner;
y «Igual que la última vez» llena el gasto con el último (sólo llena). Con eso está completa la lista de 41. «Resumen» (33) se hizo sin haber visto el
del programa anterior.

## Varias personas en una sola caja (Luis, 16 dic)

Una computadora, una caja, unas cinco personas. Cada quien su PIN (lo pone la misma persona la primera vez); se cambia de
persona en un toque sin salir de la cuenta; cada ticket a su nombre; el corte de la caja es uno y dice de referencia cuánto
cobró cada quien. El PIN sólo sirve en la computadora ligada como caja; Benito sí vende desde su teléfono con su cuenta.
Construido: `src/cajeros.js`, `src/pantallas/QuienCobra.jsx`, recorrido `caja_personas` (19).

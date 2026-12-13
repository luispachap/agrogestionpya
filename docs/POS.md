# El punto de venta de la bodega (decidido por Luis, 12 dic 2026)

Estado: **sólo diseño; nada construido.** Sustituye al programa de Pepe («P&A AGROSELECTOS POS PRO»), que
vive en una sola computadora y no se puede modificar sin pagar. Va DENTRO de AgroGestión: misma app, misma
base. La dirección (probable `pos.agroselectos.com`, otra puerta al mismo sitio) se pone al final.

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

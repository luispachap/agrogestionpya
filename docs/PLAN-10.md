# Diez implementaciones listas para hacerse (6 dic 2026)

Para quien siga el trabajo (otra sesión u otro modelo). Ninguna necesita una decisión de negocio: todas son
correcciones ordinarias, se prueban con datos inventados y se publican con el procedimiento de siempre. Lo que SÍ
espera una decisión de Luis está al final y **no se construye**.

## Cómo se trabaja (lo mínimo; lo completo está en `CLAUDE.md`)

- Una implementación = un commit = una publicación. No juntar dos.
- Antes de tocar: leer el bloque de `CLAUDE.md` del módulo. Después: `npm test`, `npm run build`, el recorrido del
  módulo y, antes de publicar, la batería completa (`sh pruebas/todo.sh`, como hora y cuarto).
- Cada arreglo deja una prueba con nombre en español, y cada pantalla tocada se abre de verdad (recorrido en teléfono
  imitado de 390 px). «Abre» no es «aprobado».
- El estado se escribe sólo en `docs/ESTADO.json` y se genera con `node herramientas/estado.mjs`.
- No cambiar reglas de negocio, permisos, datos históricos ni hojas de la base. Si una implementación lo pide, se
  detiene y se pregunta.
- Nombres inventados en pruebas; nada de datos reales en el repositorio (es público).
- Lo probado en teléfono imitado se dice así: no es prueba de campo.

## Las diez, en el orden en que conviene hacerlas

| # | Qué | Por qué | Tamaño |
|---|---|---|---|
| 1 | Medir las capturas que faltan | Es lo que Miguel hará todos los días | Mediano |
| 2 | Quitar las ventanas del navegador de las capturas diarias | Hoy tapan la pantalla y no se pueden probar bien | Mediano |
| 3 | Fechas en palabras en todo lo que se enseña | Quedan fechas «2026-12-07» en Pagos y Asistencia | Chico |
| 4 | La primera semana con dos teléfonos y sin señal | Es como va a pasar de verdad | Mediano |
| 5 | Un año de registros: que nada se sienta lento | Hoy sólo se prueba con una semana | Mediano |
| 6 | Revisión automática de facilidad en TODAS las pantallas | Botones chicos, listas largas sin buscador | Mediano |
| 7 | Lo ancho: las pantallas nuevas en tableta y computadora | Luis trabaja en computadora | Chico |
| 8 | Movimientos del banco sin explicación, como preguntas | «Ninguno se queda sin nombre» | Mediano |
| 9 | Reentrada para quien manda: Tareas y plan de mañana | Seguridad de personas | Chico |
| 10 | Corregir lo que la app ya anotó en «Fallos de la app» | Fallos reales de los teléfonos | Según haya |

### 1 · Medir las capturas que faltan

- **Qué**: extender `pruebas/facilidad_navegador.py` (hoy 44) con: entrega del almacén desde el inicio, salida de caja
  chica con su clase, un pago al personal en partes, el cobro de un embarque y una aplicación de agroquímico.
- **Cómo**: igual que el gasto y la compra (§9 y §10 del recorrido): contar toques con `tocar()`, que nada pida deslizar
  ni esté tapado, que lo que falta se diga en pantalla (`role=alert`) y lo guardado también (`role=status`).
- **Regla**: lo que estorbe se corrige en la pantalla; no se cambia qué se guarda ni a dónde se carga.
- **Listo cuando**: cada captura tiene su número de toques en `docs/PRIMERA-SEMANA.md` y el recorrido pasa.

### 2 · Quitar las ventanas del navegador de las capturas diarias

- **Qué**: quedan unas 170 llamadas a `alert()`. Empezar por las pantallas de todos los días, en este orden: `ElDia`,
  `GestionCosechas`, `Estibas`, `CorridaAjo`, `GestionAplicaciones`, `SolicitudesCompra`, `EncargadoPersonal`,
  `RegistroMasivo`. Una pantalla por commit.
- **Cómo**: el patrón ya está en `AdminContabilidad.jsx` y en la compra de insumos: estados `falta` / `guardado`, pie
  `captura-pie` con el aviso pegado arriba del botón, y tarjeta `role="status"` al guardar.
- **Cuidado**: los `confirm()` que piden un sí antes de algo que no se deshace NO se quitan sin reemplazo: se vuelven
  una confirmación en pantalla con los mismos dos botones. Los recorridos que leían el texto de la ventana se cambian
  para leer la pantalla (pasó con `auditoria_agronomo`).
- **Listo cuando**: esas ocho pantallas no tienen `alert(`, y una prueba (`src/`) cuenta las que quedan y falla si suben.

### 3 · Fechas en palabras

- **Qué**: el navegador de semana de Pagos al personal y los renglones de Asistencia enseñan la fecha como la guarda la
  máquina. Usar `diaConNombre` y `periodoEnPalabras` (`calculos.js`).
- **Cómo**: buscar en las pantallas dónde se pinta una fecha tal cual. Agregar al recorrido de todas las pantallas
  (`pruebas/recorrido_navegador.py`) una revisión: ningún texto visible con forma `AAAA-MM-DD` fuera de campos de fecha.
- **Listo cuando**: la revisión pasa en todos los perfiles.

### 4 · La primera semana con dos teléfonos y sin señal

- **Qué**: recorrido nuevo `pruebas/auditoria_dos_telefonos_navegador.py`: uno registra el día en la tabla sin señal,
  el otro paga con señal; luego el primero recupera señal. Con cuentas y nube de imitación (`nube_entera.py`).
- **Comprueba**: nada se duplica, nada se pierde, `nube.ocupados` vacío, la hoja de pagos sale igual en los dos, y un
  pago hecho sin señal queda «por validar» hasta subir.
- **Cuidado**: con el reloj detenido las peticiones en vuelo no reintentan (lección anotada en «Cosas que se han roto
  antes»): esperar 1.5 s antes de tumbar la nube.

### 5 · Un año de registros

- **Qué**: un generador de datos inventados (25 personas, 52 semanas, tabla pintada, pagos, compras) en
  `pruebas/apoyo/` y un recorrido que mide cuánto tarda en abrir el inicio, la tabla del día, Pagos y el cierre de mes.
- **Meta**: ninguna pantalla tarda más de 2 s en abrir en teléfono imitado con la máquina frenada 4 veces.
- **Cómo corregir**: acotar por fechas lo que se recorre (así se hizo en `elTrabajoDeHoy`) y no recalcular en cada
  pintada. Nunca guardar lo calculado.
- **Listo cuando**: el recorrido está en `todo.sh` y dice los tiempos.

### 6 · Revisión automática de facilidad en todas las pantallas

- **Qué**: en `recorrido_navegador.py`, por cada pantalla de cada perfil: botones y pestañas de menos de 40 px, listas
  para escoger con más de ocho opciones sin `<BuscarEnLista>`, y `<select>` de parcelas que no usen `rotuloDeParcela`.
- **Primero sólo listar** (cuántos hay y dónde), luego corregir por familias de pantallas, y al final hacer que falle.

### 7 · Lo ancho

- **Qué**: agregar a `pruebas/ancho_navegador.py` el inicio con «El trabajo de hoy», la tabla por cortes, la hoja para
  firmar y el formulario de gasto. Que nada se salga de lo ancho y que la hoja para firmar se imprima en una página
  carta acostada con 25 personas.

### 8 · Movimientos del banco sin explicación, como preguntas

- **Qué**: cada movimiento de un estado de cuenta confiable que quedó «sin explicación» sale como pregunta en
  «Te pregunta» (`preguntas.js`), para quien tiene el permiso de banco: qué fue (rancho · personal · traspaso) y con
  qué comprobante.
- **Reglas que ya existen y no se rompen**: la app propone y dice en qué se basa; lo personal se marca y se excluye,
  no se borra; el movimiento del banco no se edita; el encargado no ve banco.
- **Depende de**: nada para construirlo; para usarlo hace falta que alguien suba los estados de cuenta.

### 9 · Reentrada para quien manda

- **Qué**: `<AvisoReentrada>` ya sale en Reparto, la tabla por cortes y al registrar trabajo. Falta al mandar una tarea
  (pantalla Tareas y «plan de mañana») y al proponer una tarea desde Mensajes.
- **Regla**: rojo = «no entrar hasta…»; azul y aparte = «no se sabe». No bloquea. Extender
  `pruebas/reentrada_navegador.py`.

### 10 · Los fallos que la app ya anotó

- **Qué**: leer la tabla `fallos` de producción (sólo lectura), agrupar por mensaje y versión, y corregir los que
  sigan vivos en la versión publicada. Cada uno deja su prueba.
- **Cuidado**: es producción: sólo `select`. Nada de datos de prueba ahí.

## Lo que NO se construye hasta que Luis conteste

| Asunto | La pregunta |
|---|---|
| Registrar el pago de todos de un jalón | ¿Todo en efectivo, o parte por transferencia? |
| La foto de la hoja firmada | ¿Vale como comprobante de toda la semana? |
| ~~La hora de la comida~~ | Resuelto (23 dic): el que lleva el rancho lo dice UNA vez, «siempre es descanso», desde el día que se quiera |
| El sábado | ¿Día completo o hasta mediodía? |
| ~~Un día que nadie trabajó (festivo)~~ | Resuelto (23 dic): la app pregunta, y con un toque se les paga su día; a quien sí vino, su día y además el doble |
| El tope de la prima de antigüedad | ¿El salario mínimo general, o el profesional del trabajador del campo? (la app usa el general) |
| Modo «plan» de la tabla, cortes, reasignar equipo | Se valida con Miguel |
| Permisos de Finanzas, llave de IA, WhatsApp, respaldo automático | Autorización de Luis |

# Reglas: Lo que quedó pendiente y lo que se resolvió de ello

Parte de `CLAUDE.md`. Léela completa antes de tocar algo de esta área; una regla nueva del área se escribe aquí.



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
  al inicio (histórico; menos la factura que ya es gasto, que se dice con cuál: 24 dic), los recibos de nómina (nunca contra los pagos al personal), notas de crédito y complementos de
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

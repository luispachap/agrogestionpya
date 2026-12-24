# Reglas: Quién entra, con qué, y qué puede cada perfil

Parte de `CLAUDE.md`. Léela completa antes de tocar algo de esta área; una regla nueva del área se escribe aquí.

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
- **Teléfono de una cuenta** (`supabase/pendientes/telefono-de-la-cuenta.sql`, probado en `pruebas/base/telefono.test.mjs`,
  NO instalado): código pedido con sesión + enviado desde el teléfono; una cuenta ↔ un teléfono. `directorio(data, cuentas)`.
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
- **Alta de personal**: `revisarAlta` (nombre, sueldo, PIN de 4 a 8 números y que no lo tenga nadie más; también al
  editar la ficha) y `sueldoDeAlta` (el sueldo vale desde el día del alta). **Mandar una tarea** no la repite (`yaMandada`).
- **Teléfono compartido**: la sesión con PIN de trabajador, cuadrilla o externo se cierra sola a los 5 min sin tocar
  (`debeCerrarse`); nunca la del encargado ni la de quien entró con cuenta. `cerrarSesion` no espera sin límite
  (`conLimite`): sin señal también se sale.
- **Banco, Socios y ¿Alcanza? NO son del encargado** (Luis, 22 nov; hoja 54 instalada): fuera de su menú y de sus
  pantallas, y la base le niega `estados_cuenta`, `titulares`, `bolsas` y `aportaciones`. No se los regreses.
- **Tampoco son de Finanzas por serlo (hoja 55, instalada)**: la base sólo deja CONSULTAR esas cuatro tablas a una
  cuenta de Finanzas con el permiso `consultar_banco_y_socios` otorgado (sólo otorgado, se da en Arranque → Cuentas).
- **«LO DE CLAUDE» ES DE UNA SOLA CUENTA (Luis, 24 dic: «pero sólo para mí, ¿eh? Nadie más puede verlo»).** `puedeMeterPaquetes`
  (`acceso.js`): la cuenta de Luis, por la HUELLA de su cuenta (`CUENTAS_CON_PAQUETES`), superadministrador, y nunca viendo la app como
  otro perfil. No es un permiso ni un perfil: otro superadministrador no la ve. No está en `FUNCIONES` ni en `PANTALLAS_DE` (saldría en el
  menú de Migue, que también es administración): se pinta aparte en `App.jsx` y su botón va en `MenuTodo` y en la columna de la
  computadora. La cuenta de prueba de los recorridos vale sólo al desarrollar (`import.meta.env.DEV`): no viaja en la versión publicada.
  No da permisos nuevos y no esconde lo que se mete. Qué es y cómo se usa: `docs/PAQUETES.md`.

# Administración del rancho (hoja 66; Luis, 16 dic)

**Por qué:** segregación de funciones. Quien opera el dinero (pagos, préstamos, descuentos, cierre de la semana) no
administra el sistema que lo vigila. No es desconfianza: así se diseña cualquier control interno, y protege a quien opera.

| | Administración del rancho (`admin`) | Superadministración (`superadmin`) |
|---|---|---|
| Ve todos los números (también la cuenta de los socios y la bodega) | Sí | Sí |
| Opera: pagos, préstamos, cierre de semana, prestaciones, asistencia, corrida | Sí | Sí |
| Cambia reglas del rancho (ajustes, salario mínimo, sueldo de un socio) | No (se le puede otorgar) | Sí |
| Cierra y reabre el mes | No (se le puede otorgar) | Sí |
| Cuentas, invitaciones, perfiles y permisos | No | Sí |
| Topes de IA, fallos de la app, declarar el inicio, restaurar respaldos | No | Sí |

- La base lo decide (hoja 66): `puede()` trata a `admin` como a `superadmin` en las tablas; `puede_operar()` le da todo
  menos `fuera_del_administrador()` (`cambiar_reglas`, `cerrar_mes`), salvo otorgado. Lo que ya era sólo del
  superadministrador (perfiles, invitaciones, permisos, límites, fallos, restaurar, inicio, sellar) no pasa por `puede()`
  y se queda igual. Lo «sólo otorgado» sigue pidiendo que se otorgue.
- La app lo refleja: `FUERA_DEL_ADMINISTRADOR` (`eventos.js`, misma lista que la hoja; hay prueba) en `puedeOp`.
- Arranque → Cuentas: se puede invitar como «Administración del rancho» y cambiar el perfil de OTRA cuenta (con su
  porqué, a la bitácora como `cambio_perfil`). La cuenta cambiada lo toma sola en unos minutos, sin salir.
- La hoja se detiene si al instalarla por primera vez alguien trae el perfil viejo `admin` (en producción no hay).
- Pruebas: `pruebas/base/administrador.test.mjs` (8, atacando la base) y `pruebas/administrador_navegador.py` (20).
- Instalar la hoja y cambiar el perfil de Migue: con Luis presente y después de platicarlo con Rodolfo.

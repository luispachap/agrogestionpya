# Olvidé mi contraseña — cómo funciona

Pedido por Luis el 1 de diciembre de 2026, después de que a una cuenta recién creada se le olvidó la contraseña y
hubo que borrarla y volver a abrir su invitación a mano.

## Quién tiene qué

| Quién | Con qué entra | Si lo olvida |
|---|---|---|
| Administradores, Dirección con cuenta, Finanzas, encargados y agrónomo **con cuenta** | Correo y contraseña | «Olvidé mi contraseña» en la pantalla de entrada (esto) |
| Trabajadores, encargados y agrónomo **con PIN** | PIN | Se lo cambia un administrador en su ficha (Equipo). No hay autoservicio: un PIN no tiene correo a dónde mandar nada |
| Dirección con PIN | PIN de dirección | Lo cambia un administrador en Seguridad |
| Externos | Su nombre | No hay nada que olvidar |

## El camino

1. En la entrada, al escribir un correo aparece **«Olvidé mi contraseña»**.
2. La persona confirma su correo y toca «Mandarme el enlace». La app contesta lo mismo exista o no la cuenta
   (`AVISO_DE_ENLACE`): desde la puerta nadie averigua qué correos tienen cuenta.
3. Le llega un mensaje. El enlace sirve una vez y caduca en una hora.
4. Al tocarlo regresa a la app. **El enlace no abre ninguna pantalla** (`regresoDelCorreo(...).recuperar`): sólo deja
   escribir la contraseña nueva, dos veces, de diez caracteres o más (`revisarContrasenaNueva`).
5. Al guardarla se **cierra la sesión de esa cuenta en todos los aparatos** y se le pide entrar con la nueva.

## Lo que no cambia

- La contraseña la escoge la persona. Nadie más la ve, la pone ni la manda: ni un administrador, ni Claude.
- La cuenta, su perfil, sus permisos otorgados y todo lo que capturó siguen siendo los mismos. Por eso esto es mejor
  que borrar la cuenta y volver a invitar: borrar una cuenta que ya capturó algo dejaría sus registros sin autor.
- No hay «preguntas secretas» ni código por teléfono. La llave es el correo: quien controla el correo controla la
  cuenta, igual que al crearla.

## Límites que hay que conocer

- El servicio de correo incluido en el plan gratuito de la base manda **muy pocos mensajes por hora** (confirmaciones
  y recuperaciones juntas). Si dos personas lo piden seguido, la segunda verá «espera unos minutos». Con correo
  propio (SMTP) ese límite desaparece: es una configuración y, según el proveedor, un gasto — decisión de Luis.
- El texto del mensaje es el de fábrica del servicio (puede llegar en inglés). Se cambia en el panel de la base.
- Si la persona ya no tiene acceso a su correo, no hay autoservicio: un superadministrador decide qué hacer.

## Probado

`src/acceso.test.js` (reglas) y `pruebas/cuentas_navegador.py` (recorrido, con nube de imitación). **Sin probar con
un correo de verdad**: falta que alguien lo pida en el sitio y confirme que el mensaje llega y el enlace regresa bien.

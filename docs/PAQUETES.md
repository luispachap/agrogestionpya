# Paquetes: lo que Claude le da a Luis para meter en AgroGestión

Luis, 24 dic 2026: «se me ocurre ponerte algo en la aplicación para que yo pueda meterle lo que tú me des… yo sería tu API a
AgroGestión». «Pero sólo para mí, ¿eh? Nadie más puede verlo.»

Claude escribe un **texto**; Luis lo copia del chat y lo pega en la app (Menú → **Meter lo de Claude**). La app dice, renglón por
renglón, qué va a quedar y cómo quedan las cuentas del año. Nada entra hasta que él lo aprueba, no se repite lo que ya está, y se
puede deshacer completo.

## Lo que hay que saber antes de escribir uno

1. **El texto propone; Luis decide.** Cada cosa sale en palabras con su palomita. Lo que no se palomea no entra.
2. **Sólo se mete lo de la lista de abajo.** Lo que no está ahí, la app dice que no lo sabe hacer.
3. **Nada inventado.** Cada renglón sale de algo que Luis dijo o de un papel suyo. Si falta un dato (qué día, con quién, a dónde
   fue), se le pregunta ANTES de darle el paquete: no se rellena.
4. **Los nombres van como están en la app** (parcela, persona, máquina, cultivo). Si hay dos parcelas que se llaman igual, se
   escribe `Nombre — Rancho`. Si no existe, la app lo dice en ese renglón y los demás sí entran.
5. **El título lo puede llegar a ver quien lea el historial**: sin nombres de clientes ni cantidades («Las cuentas del chile», no
   «Lo que se le debe a Fulano»).
6. **Un paquete por asunto.** Es lo que después se puede deshacer completo.
7. Al dárselo se le dice en una línea qué trae y cuánto mueven las cuentas; el texto va en un bloque de código, para copiarlo de
   un toque.

## El formato

```
AGROGESTION 1 | paquete: las-cuentas-del-chile | titulo: Las cuentas del chile
deuda | de: Cliente Inventado | dio: dinero | concepto: Adelanto por su cosecha | monto: 100000 | fecha: 2026-10-31 | se paga: cosecha
gasto | concepto: Grúa para la bomba | monto: 900.50 | fecha: 2026-11-12 | categoria: otro | pago: efectivo
FIN | renglones: 2 | suma: 100900.50
```

- Primer renglón: `AGROGESTION 1`, un nombre corto del paquete (`paquete:`) y su título.
- Luego, un renglón por cosa: la operación y sus datos, separados con `|`. Fechas `AAAA-MM-DD` (o `DD/MM/AAAA`). Montos sin
  signo de pesos (se entiende con él y con comas de miles: `1,250.50`). Una coma que no separa miles (`3,5`) no se adivina: ese
  renglón no entra.
- Último renglón: `FIN`, **cuántos renglones son** y **cuánto suman todos los `monto:`**, con dos decimales. Con eso la app sabe
  si se copió a medias; si no cuadra, no mete nada.
- `huella:` en el FIN es opcional: la pone la herramienta de abajo. Sin ella el paquete entra igual; con una equivocada, avisa.
- Se puede copiar el mensaje entero: la app toma de `AGROGESTION` a `FIN`.
- Un renglón que empieza con `#` es un comentario.
- Un paquete por mensaje. Si vienen dos, la app toma el primero y dice cuál sigue.

## Qué se puede meter

`*` = no puede faltar. Lo demás se omite si no se sabe.

| Operación | Sus datos | Qué hace |
|---|---|---|
| `deuda` | `de`\*, `dio`\* (dinero, cosas), `concepto`\*, `monto`\*, `fecha`\*, `se paga` (dinero, cosecha), `cosecha`, `vence`, `condiciones`, `para` (produccion, almacen, maquina, general), `parcela`, `maquina`, `cultivo` | Lo que se le queda a deber a alguien. Si dio **dinero**, cuenta como entrado ese día. Si dio **cosas**, no es dinero que entró: queda también su gasto, y hay que decir `para` qué fue (o su parcela o máquina). |
| `entregado` | `a`\*, `monto` | Le baja a las deudas de ese cliente lo que ya se le entregó por báscula, de la más vieja a la más nueva. `monto` es para comprobar: si ya no es el mismo, no entra. |
| `abono` | `a`\*, `monto`\*, `fecha`\*, `de` (el concepto de la deuda), `factura` (folio fiscal), `nota` | Dinero que se le pagó de una deuda: la más vieja, o la que diga `de` o `factura`. |
| `gasto` | `concepto`\*, `monto`\*, `fecha`\*, `categoria`\* (servicios, maquinaria, refacciones, mano de obra externa, transporte, insumos, administrativo, financiero, otro), `proveedor`, `pago` (efectivo, transferencia, cheque, fiado), `vence`, `parcela`, `maquina`, `cultivo`, `destino` (inventario, produccion, general, otro), `factura` (folio fiscal) | Un gasto. Con `factura`, la misma no entra dos veces aunque se suba en XML. **Fiado**: no salió dinero; nace su deuda con ese `proveedor`. Uno de `insumos` sin `destino`, parcela, cultivo ni máquina queda por clasificar y todavía no cuenta en los costos. |
| `ingreso` | `concepto`\*, `monto`\*, `fecha`\*, `categoria`\* (venta de cosecha, subproducto, apoyo, devolución de IVA, otro), `cliente`, `pago` (efectivo, transferencia, cheque), `parcela`, `cultivo`, `cantidad`, `unidad` | Dinero que entró. Si se parece a algo que ya cuenta (una salida por báscula, una venta de la bodega), se dice y no entra solo. |
| `caja de la raya` | `dice`\* (como está escrito en la raya), `monto`\*, `fecha`\* (la de esa semana), `fue`\* (venta, fondo, prestamo), `cultivo` | Qué fue un dinero que entró a la caja de la raya. |
| `nombre de la raya` | `nombre`\*, `es`\* (la persona de la app, o `ya no trabaja aquí`) | Quién es un nombre de la raya. |
| `trabajo de la raya` | `de`\* (como sale en la raya, o `los que no traen sus días`), `del`\*, `al`\* (fechas), `actividad`, `parcela`, `cultivo`, `donde` (bodega, general) | En qué y dónde trabajó lo que la raya no dice (una cuadrilla, quien cobró sin días escritos, un día sin lugar). Sólo llena lo que falta y no cambia un peso. Con `parcela` va a esa parcela; con `cultivo` solo, a ese cultivo sin decir parcela; con `donde: bodega`, a la bodega de ese cultivo. |
| `lo que debia` | `persona`\*, `monto`\*, `al`\* (el día), `responde`\* (quién da fe de la cifra), `abono` (por semana), `nota` | Lo que un trabajador ya debía cuando arrancó la app. |
| `siembra` | `parcela`\*, `cultivo`\*, `fecha`\*, `hectareas`, `cosecha` (el día que se acabó de cosechar), `notas` | Un cultivo en el Calendario. |
| `hectareas` | `parcela`\*, `hectareas`\* | Cuánto mide una parcela. |
| `maquina` | `nombre`\*, `tipo`\* (tractor, vehiculo, cosechadora, sembradora, implemento, remolque, bomba, dron, otro), `por hora`, `valor` (lo que cuesta reponerla), `compra`, `ano`, `depreciacion` (al mes), `datos` | Una máquina o vehículo, con su propia cuenta. |
| `entro a trabajar` | `persona`\*, `fecha`\* | Desde cuándo trabaja alguien: de ahí salen su aguinaldo y sus vacaciones. |
| `cancelar` | `que`\* (gasto, ingreso, deuda, registro), `id`\*, `monto`, `motivo`\* | Cancela UN registro, con su motivo. El `monto` tiene que ser el suyo: es la prueba de que es ése. No se borra. |
| `nota` | `texto`\*, `fecha`, `parcela` | Una nota en la bitácora de campo. |
| `regla` | `regla`\* (su clave en `AJUSTES`, `src/cuadrillas.js`), `vale`\* | Cambia una regla del rancho. La del IVA de las facturas: `iva_facturas`, `costo` o `recupera`. |

## Lo que la app contesta de cada renglón

- **Va a entrar.** Con su palomita puesta; Luis puede quitarla.
- **Ya está.** Ese renglón ya entró (aunque alguien lo haya corregido después), o la app ya lo tiene igual.
- **Bajando.** Ese paquete ya se metió desde otro aparato y éste todavía no termina de bajarlo: no se deja meter otra vez; en un momento dice
  "ya está".
- **Se parece a algo que ya está.** No entra solo. Luis escoge: no meterlo, **es el mismo** (se liga con lo que ya estaba y no cuenta dos
  veces: al gasto se le pone su deuda, a la salida por báscula su cobro) o **es otro**. También sale así lo que ya había entrado y alguien
  canceló: dice quién y por qué.
- **No se puede.** Con su porqué. Pasa cuando algo se contradice (`para: general` con una parcela, `vence` sin `pago: fiado`, `destino` en
  un gasto que no es de insumos), cuando es de un día que no ha llegado, o cuando se quiere cancelar algo que ya tiene abonos.

Lo que se compró fiado va en **un** renglón: la `deuda` de cosas ya deja su gasto, y el `gasto` fiado ya deja su deuda. Si el paquete trae
los dos, avisa que costaría dos veces. Si hay que corregir un paquete ya metido, se deshace y se mete el bueno, o se da otro con sólo lo que
falta.

## Hacerlo con la herramienta (desde el repositorio)

`lo-que-va.json`, FUERA del repositorio (trae datos del rancho y el repositorio es público):

```json
{ "id": "las-cuentas-del-chile", "titulo": "Las cuentas del chile",
  "renglones": [{ "op": "gasto", "concepto": "Grúa para la bomba", "monto": 900.5, "fecha": "2026-11-12", "categoria": "otro" }] }
```

```
node herramientas/paquete.mjs /otra/carpeta/lo-que-va.json                       # el texto, listo para copiar
node herramientas/paquete.mjs /otra/carpeta/lo-que-va.json /otra/carpeta/copia.json   # y qué va a decir la app, renglón por renglón
```

`copia.json` son las tablas de la base, **sólo con lecturas**, y siempre se revisa el paquete contra una copia fresca ANTES de dárselo
a Luis. Se sacan con dos consultas y se guarda el resultado a un archivo tal como llega (la herramienta lo entiende así):

```sql
select 'eventos' as tabla, to_jsonb(t) - 'sello_firma' as r from eventos t;
select 'parcelas' as tabla, to_jsonb(t) as r from parcelas t union all select 'trabajadores', to_jsonb(t) from trabajadores t
union all select 'ranchos', to_jsonb(t) from ranchos t union all select 'cultivos', to_jsonb(t) from cultivos t
union all select 'siembras', to_jsonb(t) from siembras t union all select 'maquinaria', to_jsonb(t) from maquinaria t
union all select 'proveedores', to_jsonb(t) from proveedores t union all select 'creditos', to_jsonb(t) from creditos t
union all select 'egresos', to_jsonb(t) from egresos t union all select 'ingresos', to_jsonb(t) from ingresos t
union all select 'encargados', to_jsonb(t) from encargados t union all select 'bitacora', to_jsonb(t) from bitacora t
union all select 'cajachica', to_jsonb(t) from cajachica t union all select 'compras', to_jsonb(t) from compras t
union all select 'entradas_inv', to_jsonb(t) from entradas_inv t;
```

## Cómo está armado

- `src/paquete.js`: leer, revisar, meter y deshacer. `src/paqueteOperaciones.js`: la lista cerrada; cada operación usa la función
  que su pantalla ya usa. Pruebas en `src/paquete.test.js`; recorrido `pruebas/auditoria_paquete_navegador.py`.
- La pantalla es `src/pantallas/LoDeClaude.jsx`. **La abre una sola cuenta** (`puedeMeterPaquetes`, `src/acceso.js`: su huella, no
  quién es). Otro superadministrador no la ve, y viendo la app como otro perfil no sale. No está en `FUNCIONES`: no aparece en el
  menú, el buscador ni las ayudas de nadie.
- **No da permisos nuevos.** Lo que mete lo valida la base como cualquier captura suya y queda a su nombre en la bitácora. Que la
  pantalla sea sólo suya no esconde lo que se metió: una deuda metida así se ve en Deudas como las demás.
- Cada registro lleva `dePaquete` (de cuál paquete y de qué renglón). El hecho `paquete_metido` lleva la lista de identificadores
  para poder deshacerlo, **sin cantidades ni nombres**: la base se lo entrega a cualquiera que lea el historial. El identificador de algo
  que no hizo el paquete puede traer un nombre escrito: va en clave (`#…`), y con ella se encuentra.
- **Una operación nueva**: se agrega en `OPERACIONES_DE_PAQUETE` con su `hacer`, su caso en `COSAS` (`src/paquete.test.js`: se mete
  una vez, se dice antes, se deshace completo) y su renglón en la tabla de arriba (una prueba compara la tabla con el código).

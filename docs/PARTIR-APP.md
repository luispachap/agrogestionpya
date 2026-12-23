# Partir `App.jsx` por etapas

`App.jsx` nació como un solo archivo y así creció. Partirlo no cambia nada de lo que la app hace; sirve para dos cosas:
que el teléfono baje menos al abrir (hoy baja todas las pantallas aunque la persona use tres) y que un cambio en una
pantalla no arriesgue a las demás. Se hace **por etapas, una por batería completa, nunca de golpe**.

| Etapa | Qué sale | Qué se gana | Estado |
|---|---|---|---|
| 1 | Los estilos → `src/estilos.js` (sin cambiar una sola regla) | 660 renglones menos en el archivo principal | Hecha (29 nov) |
| 2 | Lo que usan dos o más pantallas → `src/piezas.jsx` (90 piezas, tal cual) | Es el paso que permite sacar pantallas | Hecha (1 dic) |
| 3 y 4 | 53 pantallas, cada una a `src/pantallas/` con lo que sólo ella usa (incluye corrida de ajo y bodega), cargadas hasta que se abren | El archivo principal bajó de 2.5 MB a 1.2 MB; a cada perfil se le bajan solas sólo las suyas | Hecha (1 dic) |
| 5 | Los inicios, las capturas de campo, la entrada, el menú, el checador → `src/partes/`; `normalizeData` → `src/normalizar.js`; cinco pantallas más a `src/pantallas/` | `App.jsx` de 5,400 a 1,600 renglones; la cuenta que junta todo se prueba sin abrir la app | Hecha (22 dic) |
| 6 | Sacar de `AppInner` (1,300 renglones) la sincronización y la sesión | Es lo más delicado: ahí vive lo que sube y baja los datos. Sólo con una razón | Pendiente, no urge |

Cómo se hizo (para repetirlo): se lee el archivo con un analizador, se saca qué declaración usa a cuál, y se mueve cada
una con su texto exacto. Una pieza es lo que alcanzan dos o más pantallas (o la app y una pantalla); lo que sólo alcanza
una pantalla se va con ella. Los `import` de cada archivo se podan a lo que de verdad usa. `src/nombres.test.js` revisa
cada archivo nuevo: un nombre usado y no importado no compila en silencio.

Lo que queda pesando en el archivo principal (1.2 MB): las librerías (base de datos, React), los módulos de cálculo que
usa `normalizeData` al abrir, las piezas y el núcleo. Bajarlo más pide sacar cálculos que sólo usa una pantalla.

Reglas de cada etapa:

- Se mueve código **tal cual**; ninguna etapa cambia reglas, permisos ni cuentas.
- Después de cada una: `npm test`, `npm run build`, la batería completa y `sinsenal` (una pantalla que se carga aparte
  tiene que abrir también sin internet: el trabajador de servicio la guarda desde la instalación).
- Una pantalla que se carga aparte y no está guardada sin señal lo dice («esta pantalla se baja la primera vez con
  internet»), como ya hace la librería de Excel.
- Si una etapa no pasa la batería, se regresa entera; no se publica a medias.

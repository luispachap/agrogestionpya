# Partir `App.jsx` por etapas

`App.jsx` nació como un solo archivo y así creció. Partirlo no cambia nada de lo que la app hace; sirve para dos cosas:
que el teléfono baje menos al abrir (hoy baja todas las pantallas aunque la persona use tres) y que un cambio en una
pantalla no arriesgue a las demás. Se hace **por etapas, una por batería completa, nunca de golpe**.

| Etapa | Qué sale | Qué se gana | Estado |
|---|---|---|---|
| 1 | Los estilos → `src/estilos.js` (sin cambiar una sola regla) | 660 renglones menos en el archivo principal | Hecha (29 nov) |
| 2 | Piezas chicas que usan todas las pantallas (botones de cancelar, foto, avisos, buscador) → `src/piezas.jsx` | Es el paso que permite sacar pantallas después | Pendiente |
| 3 | Pantallas pesadas y de pocos usuarios, cargadas hasta que se abren: Importar documentos, Mapa y satélite (ya van aparte), Banco, Reportes y cierre de mes | El trabajador y el encargado dejan de bajar lo que nunca abren | Pendiente |
| 4 | Corrida de ajo y bodega | Igual, para quien no trabaja en bodega | Pendiente |
| 5 | Lo que quede, por perfil | Archivo principal chico | Pendiente |

Reglas de cada etapa:

- Se mueve código **tal cual**; ninguna etapa cambia reglas, permisos ni cuentas.
- Después de cada una: `npm test`, `npm run build`, la batería completa y `sinsenal` (una pantalla que se carga aparte
  tiene que abrir también sin internet: el trabajador de servicio la guarda desde la instalación).
- Una pantalla que se carga aparte y no está guardada sin señal lo dice («esta pantalla se baja la primera vez con
  internet»), como ya hace la librería de Excel.
- Si una etapa no pasa la batería, se regresa entera; no se publica a medias.

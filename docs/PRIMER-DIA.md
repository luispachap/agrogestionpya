# El primer día, sin preparar nada

Luis, 4 de diciembre: «yo no tengo los datos; los que deberían usarla son mis hermanos». La app estaba lista y la base
de producción tenía 23 personas (con sueldo por semana, sin PIN ni fecha de ingreso), 22 parcelas en 11 ranchos (sin
hectáreas ni cultivo), diez cultivos, ningún encargado y nada capturado. La lista de «lo que falta para arrancar» era
de datos que Luis no tiene.

La pregunta dejó de ser «qué falta llenar» y pasó a ser **«¿puede cada hermano empezar hoy, con lo que hay, sin que nadie
le llene nada antes?»**. Se midió como persona, con la base sembrada igual que producción (datos inventados):
`pruebas/auditoria_primer_dia_navegador.py` (49). Este documento dice qué se encontró, qué se quitó y qué quedó como
decisión.

## Lo que se encontró

| # | Dónde | Qué pasaba |
|---|---|---|
| 1 | Inicio del administrador | Abría en puros ceros ($0, 0 actividades) y lo primero que se leía era el aviso del salario mínimo de 2027. Nada decía por dónde empezar. |
| 2 | El día → Por cortes | En un rancho donde todavía nadie checa, tocar un corte («pintar a todos») no pintaba a nadie **y no decía nada**: sólo contaba a quien checó o estaba en el pase de lista. |
| 3 | El día → Por cortes | A la gente había que agregarla de uno en uno (23 listas desplegables), todos los días: «copiar lo de ayer» tampoco servía sin checador. Registrar el primer día costaba 78 toques. |
| 4 | El día → Por cortes | Poner las marcas a media mañana, con sólo el corte de 7 a 10 pintado, le ponía a todos **salida a las 10**: lo que se pintara en la tarde ya no contaba en el costo, y nada avisaba. Después, la salida era uno por uno. |
| 5 | Checador | Decía «23 trabajadores todavía no tienen credencial: checan con PIN»… y ninguno tenía PIN. No decía dónde ponerlo. |
| 6 | Indicaciones (agrónomo) | La lista de a quién mandar la indicación decía «ANA — jornalero»: la categoría guardada por dentro, sin traducir. |
| 7 | Estado de parcelas (agrónomo) | «Registra una siembra en el Calendario»… que el agrónomo no puede abrir. |
| 8 | Calendario y «Qué falta» | Decir que 21 parcelas tienen ajo eran 21 formas (o 21 listas). |

## Lo que cambió (sin tocar ninguna regla)

- **«Para empezar»** en el inicio del administrador (`paraEmpezar`, `arranque.js`): mientras no haya ningún día de trabajo
  registrado dice, en orden, qué hacer; lo primero es lo de HOY y no pide nada antes. Desaparece solo con el primer día
  registrado (una marca del checador sola no cuenta: entrar al rancho no es trabajar en una parcela). Lo que siga
  faltando vive, como siempre, en Arranque → «Qué falta».
- **La tabla por cortes en un rancho sin checador** (`cortes.js`, `ElDia.jsx`): «Poner a toda la gente» de un toque y
  «quitar» a quien no vino; los toques en grupo pintan a **todos los de la tabla** (`paraPintarEnGrupo`: checó, está en
  lista, se agregó a mano o ya está pintado; quien sólo tiene celdas borradas no); «copiar lo de ayer» también; **nunca
  se queda callada** (dice por qué no pintó); el porqué de las marcas a mano viene escrito con el de la última vez
  (`ultimoMotivoDeMarcas`: se confirma, no se teclea a diario); la salida de todos se pone de un toque.
- **La salida no se pone a medio día sin que alguien lo diga** (`marcasPorLoPintado`, `hayQuePreguntarSiTermino`): si lo
  pintado de alguien ya acabó y el día no, la pantalla pregunta «¿ya terminaron por hoy?». Si no, queda la entrada y la
  salida se pone al final, con lo que quede pintado.
- **Checador**: dice cuántos no tienen PIN ni credencial y «todavía no pueden checar», y al administrador lo lleva
  directo a «Qué falta».
- **«Qué falta»**: un cultivo para todas las parcelas que no lo tienen (sólo llena; se cambia la que sea de otro y se
  guarda). **Calendario**: al asignar un cultivo se marcan las demás parcelas que llevan lo mismo (cada una queda con su
  siembra).
- Lenguaje y callejones: la categoría se traduce (y la general ni se dice); al agrónomo no se le manda a una pantalla
  que no tiene; el recordatorio del salario mínimo del año que viene es un renglón; «El día» recuerda la pestaña en que
  se dejó.

**La medida:** registrar el primer día (20 personas en dos parcelas, tres que no vinieron) pasó de 78 toques a 28; un
segundo día igual al anterior, 4. Si esos números suben, el recorrido falla.

## Lo que NO se resolvió: son decisiones

1. **Fito no puede decir qué hay sembrado.** La base sólo le deja al agrónomo LEER parcelas y siembras; el Calendario y
   «Qué falta» son del administrador. El que sabe qué hay sembrado en cada parcela es él. Darle el Calendario (y las
   hectáreas) es un cambio de permisos: lo decide Luis.
2. **No hay ningún encargado con cuenta.** Un teléfono se «liga» para la gente con la cuenta de un encargado, nunca con
   la de un superadministrador. Mientras, el aparato del administrador puede hacer de checador con «Dejar cerrada»
   (queda sólo el checador, con clave para abrirlo). Quién va a ser encargado lo deciden ellos.
3. **Los cortes del día siguen provisionales** (7–10, 10–13, 14–17) y la hora de la comida (13–14) queda «por aclarar»
   todos los días hasta que alguien toca «la comida fue descanso». Se valida con Miguel.
4. **El pase de lista** sigue siendo de un toque por persona y corta los nombres largos; con «poner a toda la gente» en
   la tabla ya no hace falta para registrar el día. Si Miguel prefiere pasar lista primero, se mejora.

## Lo que sigue sin medirse

Todo esto es con teléfono imitado y nombres inventados. Falta lo único que cuenta: que Miguel y Fito lo hagan un día de
verdad. La app ya anota sus fallos (Bitácora → «Fallos de la app»); lo que les estorbe a ellos se ve ahí o lo dicen.

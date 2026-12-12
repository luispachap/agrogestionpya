# El reporte de la semana

Luis le entrega a Migue, que administra el rancho, un reporte de lo que se hizo en AgroGestión. Sale los sábados o
cuando Luis lo pide. El reporte es un documento de Claude (el primero en Docs; desde el segundo, una página con el aspecto de AgroGestión: Luis, 12 dic, "dale formato de AgroGestión"), no un archivo de este repositorio: se encuentra por
su título entre los artefactos de Luis ("Reporte de la semana: ..."). Aquí sólo viven dos cosas: **los cortes** y **cómo
se escribe**.

## El corte

Cada reporte se cierra con un corte, y el siguiente empieza exactamente ahí (Luis, 5 dic: "haz corte en el reporte...
de ahí agarra el corte"). Con eso nada se cuenta dos veces y nada se queda sin contar.

Un corte son dos marcas:

- **Lo construido:** un commit. Todo lo de ese commit hacia atrás ya está reportado.
- **La base de producción:** una hora. Lo que la gente del rancho registre después cuenta para el siguiente reporte.

Un reporte cortado ya no se toca: lo que se haga después va al siguiente, aunque sea del mismo día.

| Reporte | Periodo | Corte de lo construido | Corte de la base | Uso en el rancho al corte |
|---|---|---|---|---|
| 1 | 30 nov al 5 dic de 2026 | `aa2763c` | 2026-12-06T02:06:00Z (sábado 5 dic, 20:06 hora del centro) | Todavía ninguno: nadie había registrado nada con lo publicado esa semana |
| 2 | 6 al 12 dic de 2026 | `20bc049` | 2026-12-12T14:29:00Z (sábado 12 dic, 08:29 hora del centro) | La raya de 2026 completa (10,172 renglones, entró por la app), 70 claves contestadas, 6 mensajes; nadie registra todavía el día, los pagos ni el almacén |

El commit que sigue a cada corte sólo anota el corte en esta hoja: no es trabajo que reportar.

Las cifras del corte (pruebas, fallas, lo publicado) no se copian aquí: están en `docs/ESTADO.json` de ese commit
(`git show <corte>:docs/ESTADO.json`). Sigue valiendo que el estado tiene una sola fuente.

## Cómo sacar lo nuevo desde el último corte

1. **Lo construido.** `git log --reverse --date=short --format='%h %ad %s' <corte>..HEAD`
2. **Fallas, publicaciones y pruebas.** Comparar `docs/ESTADO.json` de hoy contra el del corte: las fallas con número
   mayor a la última del corte, y lo nuevo en `publicado`, `nuevas` y `pruebas`.
3. **Decisiones de Luis.** `git diff <corte>..HEAD -- CLAUDE.md`
4. **Hojas instaladas en la base.** Lo nuevo de `supabase/orden.json` y las migraciones de producción con fecha
   posterior al corte.
5. **Uso en el rancho.** Con las consultas de abajo, que sólo leen y sólo cuentan. Al reporte van cantidades y
   pantallas, nunca nombres de personas.

```sql
-- Qué se movió en cada tabla desde el corte (cambia la hora por la del último corte).
select c.table_name as tabla,
       (xpath('/row/n/text()', query_to_xml(format(
         'select count(*) as n from public.%I where actualizado >= %L', c.table_name, '2026-12-06T02:06:00Z'),
         false, true, '')))[1]::text::int as desde_el_corte
from information_schema.columns c
join information_schema.tables t on t.table_schema = c.table_schema and t.table_name = c.table_name
 and t.table_type = 'BASE TABLE'
where c.table_schema = 'public' and c.column_name = 'actualizado'
order by 2 desc, 1;

-- Lo que pasó en el rancho, por tipo de hecho y por día.
select tipo, fecha, count(*) from eventos
 where actualizado >= '2026-12-06T02:06:00Z' and estado = 'vigente' and borrado is null
 group by 1, 2 order by 2, 1;

-- Los fallos que anotó la app (después se dice cuáles se corrigieron).
select clase, pagina, perfil, version, sum(veces) as veces from fallos
 where recibido >= '2026-12-06T02:06:00Z' group by 1, 2, 3, 4 order by 5 desc;
```

Lo de la gente de campo sube por la cuenta de su encargado, así que "quién" se dice por perfil y por pantalla.

## Cómo se escribe

Lo que pidió Luis sobre el primero (5 dic), y vale para los que siguen:

- **Todo y detallado, por tema.** No es una bitácora por día: el cuerpo no lleva fechas ("pon todo y si quieres sin
  fecha... todo detallado"). Un módulo nuevo va completo y con su nombre, no como un renglón entre otros.
- **Sin lo que le falta a Luis.** Ni pendientes suyos ni lista de "la semana que entra" ("no pongas lo que me falta
  a mi").
- **Para quien administra el rancho.** Qué se puede hacer ahora que antes no, dicho llano; no cómo está hecho.
- **Sin comillas angulares.** Comillas normales.
- **Lo publicado se dice publicado y lo demás no.** Lo probado en teléfonos imitados no se dice probado en el
  rancho, y lo que nadie ha usado todavía se dice así.
- **Las fallas corregidas van en una tabla:** gravedad, dónde, qué pasaba y cómo quedó.
- **Cierra con el renglón del corte.**

La forma del primero: En corto, un apartado por tema, las fallas corregidas, cómo se cuidó lo publicado y lo que ya
puede hacer cada quien.

**En cuanto haya uso, el reporte abre con eso.** Luis cree que Migue lo va a medir "por lo que le sirvió al rancho"
(5 dic). Entonces va primero lo que la gente hizo con la app desde el corte (días de trabajo registrados, preguntas
contestadas, lo que entró por Papeles, los fallos que anotó la app y cuáles ya se corrigieron) y después lo
construido. Sin uso no se inventa: se dice que todavía no lo hay.

## Al hacer el siguiente

1. Leer el reporte anterior (por su forma) y esta hoja.
2. Sacar lo nuevo desde el último corte, con los cinco pasos de arriba.
3. Escribirlo como documento nuevo, con el título "Reporte de la semana: <periodo>".
4. Hacer el corte: el renglón al final del documento, un renglón nuevo en la tabla de esta hoja, y subirlo.

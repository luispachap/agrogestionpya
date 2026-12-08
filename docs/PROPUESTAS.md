# Lo que viene: ideas acordadas con Luis (8 dic 2026)

Ninguna está construida. Esto es la lista de trabajo y el porqué de cada una;
el estado (qué se construyó, qué se probó) vive SOLO en `docs/ESTADO.json`.
Regla de todas: la app propone y dice en qué se basa; una persona decide.
Nada pide capturar más de lo que ya se captura, salvo donde se dice.

## 1. Tutoriales en cada pantalla (Luis: «hay que darle a todas»)

- Cada pantalla trae su «Cómo se hace»: 3 o 4 pasos con captura o animación corta.
  Sale la primera vez, se puede apagar («No volver a enseñar») y se vuelve a ver con
  el botón **?**. Se guarda por persona (tabla `preferencias`), no por teléfono.
- Cada perfil ve su versión (el trabajador no ve lo del administrador).
- **Las imágenes salen de los recorridos automáticos** (`pruebas/*_navegador.py`),
  no se hacen a mano: si la pantalla cambia, el tutorial se regenera y nunca enseña
  una pantalla que ya no existe.
- **Novedades**: cada tutorial lleva versión. Si cambia el proceso y la persona ya
  había visto la versión anterior, sale «Hay cambios en este proceso» con SÓLO lo
  que cambió.
- **¿Ayudó o estorbó?**: después de usar un proceso que cambió, se pregunta una vez
  (ayudó · igual · estorbó + por qué, opcional). Se junta por proceso y versión.
- **Regresar a la versión anterior**: un proceso cambiado conserva el de antes detrás
  de un interruptor por proceso. Si la gente dice que estorba, regresar es mover el
  interruptor (lo decide Luis), no volver a publicar. El interruptor se quita cuando
  la versión nueva ya se quedó.
- Ayuda en el momento, no sólo al entrar (ver la foto de plantas, §3).
- No se hace: tutoriales que tapen el trabajo o que salgan cada vez.

## 2. Riego con pozos

- Riego ya es una actividad (tabla por cortes, actividad tecleada). Falta la **ficha
  del pozo**: a qué ranchos/parcelas riega, cuánta agua da (aforo medido o dato del
  que instaló la bomba) y qué potencia tiene la bomba.
- El diámetro del tubo (6 pulgadas) NO dice el gasto. Sin aforo: «litros: no se sabe».
- De «se regó R50 cinco horas» sale: litros, lámina en mm, kWh, costo de luz con la
  tarifa agrícola y días desde el último riego.
- **Cruce con el recibo de CFE** (kWh reales del bimestre) contra lo calculado por las
  horas: si no se acercan, horas sin anotar, bomba que gasta de más o riego no
  registrado. Igual que horómetro contra diésel: avisa, no acusa, no corrige.
- Falta de Luis: cuántos pozos, a qué ranchos riega cada uno, uno o dos recibos de CFE.

## 3. El satélite señala, la gente toma fotos, la IA sugiere, Fito decide

- Una lectura satelital con una zona que bajó propone una **visita**: 2 o 3 puntos en
  la zona y UNO en una parte sana de la misma parcela (para comparar). Le llega a
  quien vaya a esa parcela, con flecha y distancia.
- La cámara guía cada foto (planta completa a un paso; base y cuello; raíz si se puede
  arrancar; de espaldas al sol; algo al lado para la escala). Antes de la foto, una
  revisión rápida: «¿ves manchas, hojas amarillas, plantas caídas?».
- **Antes de guardar, el teléfono revisa si salió borrosa u oscura** (gratis, sin IA)
  y pide repetirla.
- Cada foto guarda ubicación, hora, quién, qué punto y de qué lectura salió.
- La IA (la llave YA existe) revisa sólo cuando alguien lo pide, viendo el costo, con
  el tope del mes. Lo suyo es hipótesis; el diagnóstico es de Fito. Se mide cuántas
  veces coincidieron. El siguiente paso del satélite dice si la zona se recuperó.
- Un índice sigue siendo indicio, nunca diagnóstico.

## 4. Actividades propuestas desde el primer ciclo

- Etapa del cultivo por calor acumulado (fecha de siembra + clima diario), no por días.
- Base: guías de manejo del INIFAP para la región + el plan de Fito escrito una vez
  («a los 40 días, tal cosa»; «si aparece tal plaga, tal producto»).
- Reglas con el clima y lo registrado: no aplicar si llueve en las próximas horas,
  regar antes de una helada, lo atrasado, días desde el último riego.
- Cada propuesta dice por qué. Con cada ciclo se compara lo propuesto contra lo hecho
  y contra la cosecha, y se afina. Dos ciclos de historia mejoran; no son requisito.

## 5. Las demás de la lista

| Para quién | Idea |
|---|---|
| Fito | Revisar antes de aplicar: lluvia o viento en las próximas horas, mismo ingrediente activo reciente en esa parcela, dosis contra etiqueta |
| Rodolfo | El resumen del día a las 7 de la noche (aviso al teléfono): qué se hizo, cuánto costó, lo raro, clima de mañana |
| Migue | Escanear la etiqueta de una tarima o caja y ver su origen completo (parcela, cosecha, aplicaciones, calidad) |
| Encargado | El plan de mañana propuesto (pendiente + quién vino + clima + urgencia) |
| Luis y encargado | Los sobres del sábado: billetes y monedas por tipo para pagar en efectivo |
| Luis | Lo que nadie ha explicado, junto, cada lunes |

## 6. Lo que ya estaba acordado antes (7 y 8 dic) — no se pierde

1. **Que un error de la app nunca cueste registros**: prueba de que cada captura
   guarda lo que la persona dijo tal cual (no sólo lo calculado), y la regla escrita
   en CLAUDE.md. Si se corrige un error de cálculo, lo de esos días se vuelve a
   calcular bien sin reteclear nada.
2. **El clima en el inicio** (Dirección y administración): pronóstico del SMN de
   CONAGUA por municipio (probabilidad de lluvia, mínima, máxima, viento), por una
   función del servidor que filtra. Umbrales por cultivo. Junto: precio de mercado
   (SNIIM) y costo por kilo, de TODOS los cultivos, no sólo ajo.
3. **La salida por báscula de todos los cultivos**: bruto − tara, categorías y
   calidades por cultivo (chile primera, segunda, tercera, pintos; tomate y tomatillo
   por color y tamaño; ajo por calibre, más pata de perro, corona y **bombón**),
   foto del ticket (aunque sea a mano), quién verificó la pesada, y lo pactado contra
   lo entregado (rojo contra verde no es lo mismo). Estadística por categoría con su
   precio promedio. Migue puede agregar categorías.
4. **La remisión del embarque** dice «Ajo {calibre}» fijo: que diga el cultivo y la
   categoría de verdad.
5. **Leer los reportes diarios de caja de la bodega** (PDF).
6. **Quitar las ~170 ventanas del navegador** que quedan en pantallas viejas.

## 7. Punto de venta de la bodega de Aguascalientes

Documento propio: «Punto de venta de la bodega de Aguascalientes» (Claude Docs).
Esperando el recorrido en video y las respuestas por escrito de Benito.

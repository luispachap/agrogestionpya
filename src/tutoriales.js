// LOS TUTORIALES DE CADA PANTALLA (Luis, 8 dic: «minitutoriales al usar la aplicación… desactivable pero que fuera para
// cada pantalla al menos una vez, así todo tiene explicación sin yo tener que estar atrás de todos explicándoles»; «que
// cuando haya un cambio se haga como una novedad»; «que den feedback, si en vez de mejorar el proceso lo estoy
// entorpeciendo, podríamos hacer una regresión»).
//
// · Cada pantalla trae su «Cómo se hace» (3 o 4 pasos). Sale la primera vez; «Ocultar las ayudas» lo apaga para esa
//   persona en todas las pantallas; el botón ? lo vuelve a enseñar cuando quiera. Lo visto se guarda por persona
//   (`prefs.vistos`, en su renglón de `preferencias`), no por teléfono.
// · Cada tutorial tiene VERSIÓN. Si el proceso cambió y la persona ya había visto la versión de antes, sale sólo la
//   NOVEDAD («Hay cambios en este proceso»), no todo otra vez.
// · Después de usar un proceso que cambió se pregunta UNA vez si ayudó o estorbó (`opinion_proceso`, un evento: queda
//   quién, cuándo y por qué). Las opiniones se juntan por proceso y versión (`opinionesDe`).
// · Regresar a la versión anterior: cada cambio grande trae su interruptor (`INTERRUPTORES`, una regla de AJUSTES que
//   cambia quien tiene `cambiar_reglas`). Regresar es mover el interruptor, no volver a publicar.
// Las imágenes de cada paso salen de los recorridos automáticos (`herramientas/tutoriales.mjs`), no se dibujan a mano:
// si la pantalla cambia, se vuelven a sacar. Un paso sin imagen se enseña con su texto.
import { nuevoEvento, vigentes } from "./eventos.js";

export const T_OPINION = "opinion_proceso";

// perfiles: quién lo ve (si no se dice, todos los que abren la pantalla). `cambios[v]` = lo nuevo de la versión v.
// `compacto`: en las capturas por pasos el cuadro abierto empujaba el botón de seguir fuera de la pantalla (lo midió
// `facilidad`): ahí la primera vez sale un renglón resaltado que lo ofrece, y se abre con un toque.
export const TUTORIALES = {
  maquinas: {
    version: 1, titulo: "Maquinaria y vehículos",
    pasos: [
      { titulo: "Cada máquina con su cuenta", texto: "Lo que se le ha ido en reparaciones, las veces que se arregló, los días que estuvo parada y los que trabajó. Con «Ver todo» sale en qué se fue." },
      { titulo: "Se descompuso", texto: "Di cuál, qué le pasó y si puede trabajar así. Cuando la arreglen, toca el botón de que quedó: de ahí salen los días parada." },
      { titulo: "Su refacción y su mano de obra", texto: "La refacción que se compra se anota aquí o en la caja chica; la que sale del almacén, en Entregas, con la máquina. Quien la arregló se pinta en El día con esa máquina." },
      { titulo: "Para decidir", texto: "Dile cuánto costaría reponerla. La app avisa cuándo conviene revisarla, con su cuenta; la decisión es de ustedes." },
    ],
  },
  salidas: {
    version: 3, titulo: "Salida por báscula",
    cambios: { 3: "Del Excel de envíos, lo que el cliente ha dado (adeudo, préstamos, costales) queda en Deudas de un toque, y se le baja lo que ya se le entregó. Y al subirlo otra vez se acuerda de qué parcela es cada nombre.", 2: "Los envíos que se llevan en un Excel (una hoja por cliente, con parcela, fecha, tipo, bultos, peso y precio) ya se suben de un jalón en «De un Excel»: entran como salidas con el peso ya neto." },
    pasos: [
      { titulo: "De dónde salió", texto: "Escoge la parcela. El cultivo sale solo, con sus categorías." },
      { titulo: "La báscula", texto: "Pon lo que marcó con el camión cargado y vacío; el neto sale solo. Toma la foto del ticket, aunque sea el papel a mano, y di quién verificó la pesada." },
      { titulo: "Cada categoría", texto: "Cuántos kilos de cada una y, si ya se sabe, a cuánto el kilo. Si el precio se sabe después, se pone en «Salidas» → «Poner precio»." },
      { titulo: "Los números", texto: "En «Por categoría» sale cuánto ha salido de cada una y su precio promedio." },
    ],
  },
  aplicaciones: {
    version: 2, titulo: "Aplicaciones",
    pasos: [
      { titulo: "Parcela, tipo y fecha", texto: "Escoge la parcela y qué se aplicó (fertirriego, foliar, herbicida…)." },
      { titulo: "Los productos", texto: "Liga cada producto al almacén: la dosis recomendada se llena sola y, al guardar, se descuenta lo que se usó." },
      { titulo: "Antes de aplicar", texto: "Revisa el cuadro «Antes de aplicar»: el clima de hoy para ese tipo, si el mismo ingrediente se aplicó hace poco en esa parcela y si la dosis pasa de la recomendada. Sólo avisa." },
      { titulo: "Quién aplicó", texto: "Marca a quienes aplicaron. Quien registra no cuenta como quien aplicó." },
    ],
    cambios: { 2: "Ahora sale «Antes de aplicar»: el clima de hoy para ese tipo de aplicación, si el mismo ingrediente activo ya se aplicó hace poco en esa parcela y si la dosis pasa de la recomendada. Sólo avisa: se guarda igual." },
  },
  entregas: {
    version: 1, titulo: "Entregas del almacén",
    pasos: [
      { titulo: "Entregar", texto: "Escoge el artículo (o escanea su QR), cuánto, quién lo recibe y para qué es. Todavía no es gasto: queda a cargo de esa persona." },
      { titulo: "Cerrar la entrega", texto: "En «Por cerrar», cuando regresa: cuánto se usó y cuánto regresó al almacén. Ahí nace el costo de la parcela." },
      { titulo: "Usar directo", texto: "Si se usó en el momento, sin quedar a cargo de nadie, va en «Usar directo»." },
      { titulo: "Lo que no cuadra", texto: "Si salió más de lo que había, no se bloquea: queda en «Por revisar» para que alguien lo explique." },
    ],
  },
  estibas: {
    version: 1, titulo: "Estibas y trazabilidad",
    pasos: [
      { titulo: "Cada estiba con su código", texto: "Barbecho, limpio y re-limpia. Al crear una estiba nueva se dice de cuáles toma sus cajas: así conserva su origen." },
      { titulo: "La etiqueta", texto: "Cada etiqueta lleva su código y un QR. Imprímela y pégala en la tarima." },
      { titulo: "¿De dónde viene?", texto: "Escanea la etiqueta o escribe el código: sale la parcela, el ciclo y lo que se le aplicó en ese ciclo." },
    ],
  },
  nutricion: {
    version: 3, titulo: "Nutrición",
    pasos: [
      { titulo: "Lo que llevo", texto: "Por parcela y por nutriente: la meta, lo que ya hay en el suelo, lo aplicado (de base, en fertirriego y otros) y lo que falta. Sale solo de las aplicaciones registradas." },
      { titulo: "Qué trae cada producto", texto: "En Productos se dice el por ciento de cada nutriente, como viene en la etiqueta; los micronutrientes (zinc, boro, hierro…) también, si los trae. Sin eso, lo aplicado con ese producto no cuenta: no se supone." },
      { titulo: "Orden de la semana", texto: "Parcelas, producto y kilos por hectárea; o sube tu orden de Excel y sólo dices de qué parcela es cada cuadro. El total y la lista de compra en bultos se calculan, sin precios, lista para mandar." },
      { titulo: "Análisis y tu bitácora de Excel", texto: "El análisis de suelo dice cuánto hay disponible; eso se resta de la meta. En «Mi bitácora» subes tu Excel de fertirriego: quedan las unidades de cada ciclo, una fecha se copia a la orden y se ve el clima que hubo. No mueve almacén ni dinero." },
    ],
    cambios: { 2: "Nuevo: «Mi bitácora». Sube tu Excel de fertirriego y ve las unidades de ciclos pasados sin volver a teclearlas.", 3: "Nuevo: tu orden semanal de Excel pasa a la orden con decir de qué parcela es cada cuadro; micronutrientes; y el clima que hubo en las fechas de tu bitácora." },
  },
  riego: {
    version: 1, titulo: "Riego",
    pasos: [
      { titulo: "Los pozos", texto: "Cada pozo con las parcelas que riega, cuánta agua da (de un aforo) y la potencia de su bomba. Lo que no se sabe se deja en blanco." },
      { titulo: "Anotar un riego", texto: "Parcela y horas de bomba. El pozo sale solo. Los litros, los milímetros, los kWh y la luz se calculan." },
      { titulo: "Por parcela", texto: "Primero la que lleva más días sin riego." },
      { titulo: "El recibo de CFE", texto: "Con los kWh del recibo, la app dice si se acercan a lo calculado con las horas anotadas." },
    ],
  },
  visitas: {
    version: 2, titulo: "Visitas",
    cambios: { 2: "Nuevo: «Recorrido de hoy» dice a qué parcela ir primero y pide las fotos de la revisión. Y la administración y el agrónomo pueden mandar el expediente de la semana a la IA y decidir sobre lo que propone." },
    pasos: [
      { titulo: "De dónde salen", texto: "El satélite señala una zona que se ve más baja y un punto sano para comparar. Es un indicio: lo que tiene la planta lo dice quien la ve." },
      { titulo: "Ir al punto", texto: "La pantalla dice a cuántos metros y hacia dónde está." },
      { titulo: "Las fotos", texto: "Primero marca lo que ves. Luego las fotos que pide, en orden. Si sale borrosa u oscura, el teléfono te pide repetirla." },
      { titulo: "El diagnóstico", texto: "Fito ve las fotos, dónde se tomaron y lo que se vio, y escribe su diagnóstico." },
    ],
  },
  vales: {
    version: 1, titulo: "Conteo y mermas",
    pasos: [
      { titulo: "Contar a ciegas", texto: "Escribe cuánto hay de verdad. La pantalla no enseña lo que dice el sistema hasta después: así el conteo no es una copia." },
      { titulo: "La diferencia", texto: "Si no coincide, la diferencia no se arregla sola: se vuelve un ajuste y el ajuste lleva su causa." },
      { titulo: "Una merma", texto: "Toda merma lleva causa. «No se sabe» también es una causa, y se cuenta aparte." },
    ],
  },
  caja: {
    version: 1, compacto: true, titulo: "Caja chica",
    pasos: [
      { titulo: "Entrada o salida", texto: "Toca «+ Movimiento», di si entró o salió dinero, cuánto y el concepto." },
      { titulo: "Qué fue la salida", texto: "Di qué fue: gasto de una parcela, gasto general, algo para el almacén, un préstamo o un pago. De eso depende a dónde se carga." },
      { titulo: "No todo es gasto", texto: "Un préstamo o un pago que salió de la caja no es gasto: se liga al préstamo o al pago que ya está registrado en su pantalla." },
    ],
  },
  nomina: {
    version: 4, compacto: true, titulo: "Pagos al personal", perfiles: ["admin", "finanzas"],
    pasos: [
      { titulo: "Lo que toca pagar", texto: "Cada tarjeta dice cuánto toca pagarle a cada quien en la semana, de lo ya registrado. Nadie lo escribe." },
      { titulo: "Pagar", texto: "Registra lo que se le entregó y con qué (transferencia o efectivo). Puede ir en partes." },
      { titulo: "La hoja para firmar", texto: "Sale lista para imprimir, con lo que le queda debiendo de préstamos y lo que falta por entregar." },
    ],
    cambios: { 4: "Un día que no se trabajó, sea festivo o no, se les paga a todos con un toque en «Asistencia». Si alguien sí vino en un festivo de ley, ahí mismo dices si se le paga su día y además el doble. Y el aguinaldo de todos sale en una sola hoja, en «Más ▾» → Prestaciones.", 3: "Arriba quedan Planta, Cuadrillas y Asistencia. Horas adicionales, Bonos, Prestaciones y Costo sin parcela están en «Más ▾».",  2: "En la hoja para firmar ahora salen «Los sobres del efectivo»: cuántos billetes y monedas pedir al banco para armar cada sobre exacto." },
  },
  // ── Para ver cómo va el rancho ──
  operacion: {
    version: 1, titulo: "Operación",
    pasos: [
      { titulo: "Lo que va en proceso", texto: "Cada parcela con su cultivo y la etapa en que anda, según su fecha de siembra y lo que se ha reportado en campo." },
      { titulo: "Lo atrasado", texto: "Lo que ya debió pasar según el calendario del cultivo y nadie ha reportado sale aparte, con sus días de atraso." },
      { titulo: "Sólo informa", texto: "Aquí no se captura nada: sale de lo registrado en las demás pantallas." },
    ],
  },
  eldia: {
    version: 4, titulo: "El día",
    cambios: { 4: "La hora de la comida se dice una sola vez: al poner entradas y salidas en «Por cortes», toca «siempre es descanso». Y si un día no se trabajó, «No se trabajó: pagarles su día» lo deja listo para todos.", 3: "En los pinceles ya están la bodega (de un cultivo o general) y las vacaciones. Las vacaciones se ponen tocando el nombre de la persona. Las parcelas que ya no se trabajan y la gente que ya no está no salen.", 2: "Registro de varios y Equipos de trabajo ya no salen en el menú: el día se registra aquí, en «Por cortes», que hace lo mismo. Lo que se capturó allá sigue contando." },
    pasos: [
      { titulo: "La tabla del día", texto: "En «Por cortes» está la gente en renglones y las partes del día en columnas. Escoge una actividad en una parcela y toca a quién le toca." },
      { titulo: "Entradas y salidas", texto: "Si nadie checó, la tabla puede poner la entrada y la salida por lo que quedó anotado. Lo pide con un porqué." },
      { titulo: "Cerrar el día", texto: "En «Jornada» se ve lo planeado contra lo que se sabe. Al cerrar se dice el porqué de lo que no se hizo y qué pasa a mañana." },
      { titulo: "No es el pago", texto: "Aquí se dice en qué trabajó cada quien. Lo que le toca cobrar sale en Pagos al personal." },
    ],
  },
  aldia: {
    version: 1, titulo: "¿Alcanza?",
    pasos: [
      { titulo: "La respuesta", texto: "Una palabra: alcanza, falta, o no sé tu saldo. Abajo dice de dónde salió cada saldo y de qué fecha es." },
      { titulo: "Si dice que no sabe", texto: "Falta el saldo de alguna cuenta o el que hay ya es viejo. Se pone al día subiendo el estado de cuenta en Banco." },
      { titulo: "Lo que dejó de aparecer", texto: "Lo que antes se registraba seguido y lleva días sin registrarse. No dice por qué: sólo cuántos días lleva." },
    ],
  },
  resumen: {
    version: 1, titulo: "Resumen",
    pasos: [
      { titulo: "La semana", texto: "Lo que entró, lo que costó y lo que hay pendiente esta semana, de lunes a hoy; o la pasada, completa." },
      { titulo: "Los pendientes", texto: "Incidencias sin atender, indicaciones sin terminar y lo que anda bajo en el almacén. Tocar uno lleva a su pantalla." },
      { titulo: "De dónde sale", texto: "De lo que ya está registrado. Si algo no cuadra, se corrige en su pantalla, no aquí." },
    ],
  },
  "panel-financiero": {
    version: 2, titulo: "¿Cómo vamos?",
    cambios: { 2: "Ahora todo está aquí: lo que era Resumen (esta semana) y Semana (lo que se va a necesitar) quedó en esta misma pantalla, una parte debajo de otra." },
    pasos: [
      { titulo: "El resultado del año", texto: "Lo vendido menos lo que costó, con la misma cuenta que Finanzas y el cierre de mes." },
      { titulo: "Contra el año pasado", texto: "Este mes se compara contra el mismo mes del año pasado, no contra el mes anterior: un rancho no vende igual en agosto que en marzo." },
      { titulo: "Lo que va aparte", texto: "Lo comprado para el almacén y lo que nadie ha clasificado no es costo todavía: se dice aparte." },
    ],
  },
  chat: {
    version: 2, titulo: "Mensajes",
    cambios: { 2: "Nuevo: a AgroGestión también le puedes preguntar. «¿Cuánto llevo gastado este mes y en qué?», «¿Cuándo aplicamos en El 53?». Contesta con lo ya registrado y sólo de lo que tu perfil puede ver." },
    pasos: [
      { titulo: "Las conversaciones", texto: "La general, las de cada equipo y las directas. Sólo las ve quien participa en ellas." },
      { titulo: "Decirle a AgroGestión", texto: "En tu conversación con AgroGestión escribe o dicta lo que pasó, como lo dirías: «compramos 20 sacos de urea a 580». Te propone el registro." },
      { titulo: "Nada se guarda solo", texto: "Cada propuesta la confirma una persona. Si falta un dato, te lo pregunta." },
      { titulo: "Fotos", texto: "Una foto mandada no se lee sola. Leerla con IA es un botón aparte, porque cuesta." },
    ],
  },
  // ── Campo ──
  "registrar-actividad": {
    version: 1, compacto: true, titulo: "Registrar actividad",
    pasos: [
      { titulo: "Quién, dónde y qué", texto: "La persona, la parcela y la actividad. «Igual que la última vez» llena lo último de esa persona." },
      { titulo: "Las horas", texto: "Quien cobra por día cobra su día completo: las horas sólo reparten ese día entre las parcelas donde anduvo." },
      { titulo: "Máquina e insumos", texto: "Si usó tractor o un producto del almacén, se anota ahí mismo y se descuenta solo." },
      { titulo: "Revisar antes de guardar", texto: "Al final sale el resumen. Si te equivocaste, lo recién registrado se puede deshacer." },
    ],
  },
  "registro-masivo": {
    version: 1, compacto: true, titulo: "Registro de varios",
    pasos: [
      { titulo: "La misma actividad para varios", texto: "Escoge la parcela y la actividad una vez y marca a todos los que la hicieron." },
      { titulo: "Las horas de cada quien", texto: "Se pueden cambiar persona por persona. No cambian su pago por día: reparten el día entre parcelas." },
      { titulo: "Queda uno por persona", texto: "Se guarda un registro por cada quien, con quién lo capturó." },
    ],
  },
  indicaciones: {
    version: 1, titulo: "Indicaciones",
    pasos: [
      { titulo: "A quién y dónde", texto: "Escoge a la persona, la parcela y qué hay que hacer. Si lleva producto, con su dosis." },
      { titulo: "Le llega a su teléfono", texto: "La ve en «Mis días» y al checar su entrada." },
      { titulo: "Cuando se hace", texto: "Al marcarla como hecha queda la actividad a nombre de quien la hizo, y el producto sale del almacén." },
    ],
  },
  tareas: {
    version: 1, titulo: "Tareas",
    pasos: [
      { titulo: "Mandar un encargo", texto: "A quién, qué y para cuándo. Sin persona o sin texto no sale." },
      { titulo: "Seguimiento", texto: "La persona la marca cuando termina, y queda quién y cuándo la dio por terminada." },
      { titulo: "Mandar no es registrar trabajo", texto: "Una tarea es un plan. Lo trabajado se anota en El día o en Registrar actividad." },
    ],
  },
  reporte: {
    version: 1, titulo: "Reportar",
    pasos: [
      { titulo: "Qué viste", texto: "Una plaga, una fuga, algo descompuesto. Escríbelo como es y di qué tan urgente." },
      { titulo: "Una foto ayuda", texto: "Si puedes, toma la foto. Se guarda aunque no haya señal." },
      { titulo: "A quién le llega", texto: "A la administración. Cuando alguien lo atiende, queda quién." },
    ],
  },
  mapa: {
    version: 2, titulo: "Mapa del rancho",
    cambios: { 2: "Al tocar una parcela ya sale todo lo suyo: cómo está hoy, lo que se ha hecho y, para quien ve Reportes, sus resultados ciclo por ciclo (lo que costó, por hectárea, en qué se fue, lo que salió y lo que dejó). Y con el botón $ se ve el ciclo completo sobre el mapa, con sus parcelas de la que más gastó a la que menos." },
    pasos: [
      { titulo: "Las parcelas en el mapa", texto: "Cada parcela con su límite. La que no lo tiene dice «sin límite»: nunca se supone." },
      { titulo: "Poner un límite", texto: "Se traza con el dedo, se camina con el teléfono o se toca la parcela para que la imagen proponga su orilla; lo confirma una persona. La superficie se mide del límite y las hectáreas anotadas no cambian solas." },
      { titulo: "Tocar una parcela", texto: "Abre todo lo suyo: el resumen (qué tiene sembrado, cuándo se revisó y se regó, si no se puede entrar), sus resultados ciclo por ciclo y lo que se ha hecho. Desde ahí también se abre el satélite." },
      { titulo: "Los resultados sobre el mapa", texto: "Con el botón $ se escoge un ciclo: su costo, lo que salió y sus parcelas en orden; de ahí se pinta el mapa por costo, kilos o resultado por hectárea. Lo que no se sabe va en gris. Lo ve quien ya tiene Reportes o Finanzas." },
    ],
  },
  parcelas: {
    version: 2, titulo: "Alta de ranchos y parcelas",
    cambios: { 2: "Una parcela que ya no se trabaja (por ejemplo, ya no la rentan) se marca con «Ya no se trabaja»: deja de salir en las listas y su historia no se pierde. Si regresa, está al final de la lista." },
    pasos: [
      { titulo: "Ranchos y parcelas", texto: "Primero el rancho, luego sus parcelas con sus hectáreas." },
      { titulo: "El cultivo va en el Calendario", texto: "Qué hay sembrado depende de la fecha: se dice en el Calendario, temporada por temporada." },
      { titulo: "Lo que ya tiene registros no se elimina", texto: "Una parcela con siembras, cosechas o gastos se queda. La que se creó por error sí se puede quitar." },
    ],
  },
  "panel-parcelas": {
    version: 4, titulo: "Parcelas",
    cambios: { 4: "En la página de cada parcela, lo que llevó en cada ciclo.", 2: "Lo que era Operación está arriba: qué cosecha va en curso, qué se está haciendo y qué va atrasado.", 3: "Toca una parcela y ves TODO de ella en una sola página: lo sembrado, lo que se ha hecho, riegos, revisiones, notas y su costo, y registras ahí mismo con la parcela ya puesta." },
    pasos: [
      { titulo: "Cada parcela con su ciclo", texto: "Qué tiene sembrado y en qué se trabaja. De la que ya se cosechó se dice de qué ciclo fue lo último." },
      { titulo: "El avance por etapa", texto: "Sale de las etapas del cultivo y de lo reportado en campo. Lo que ya debió pasar y nadie reportó se marca." },
      { titulo: "Llenar lo que falta", texto: "Las hectáreas y el cultivo que falten se pueden poner aquí mismo." },
    ],
  },
  calendario: {
    version: 1, titulo: "Calendario",
    pasos: [
      { titulo: "Una siembra", texto: "Toca la parcela y el mes: cultivo, variedad, superficie y de dónde salió la semilla." },
      { titulo: "La cosecha estimada", texto: "Sale sola, de lo que dura el cultivo. Cuando se cosecha de verdad, se pone la fecha real." },
      { titulo: "Para qué sirve", texto: "De aquí sale a qué cultivo y a qué ciclo se carga cada gasto de la parcela. Lo que ya venía en la raya se da de alta desde Importar documentos." },
    ],
  },
  cosechas: {
    version: 1, titulo: "Cosechas",
    pasos: [
      { titulo: "Anotar lo cosechado", texto: "Parcela, cantidad y quién. El rendimiento por hectárea sale solo. Lo que salió por la báscula se ve aparte: es otra medida de lo mismo." },
      { titulo: "Corregir", texto: "Un registro no se borra: se ajusta o se cancela con su porqué." },
      { titulo: "El costo por kilo", texto: "Es el de la temporada: lo gastado entre su siembra y su cosecha, entre lo cosechado." },
    ],
  },
  "rendimiento-parcelas": {
    version: 1, titulo: "Rendimiento por parcela",
    pasos: [
      { titulo: "Se llena solo", texto: "Con la corrida de ajo (de qué parcela vino cada tarima, sus cajas y calibres) y con las salidas por báscula de cualquier cultivo." },
      { titulo: "Por hectárea", texto: "Los kilos por hectárea salen de las hectáreas de la parcela. Si no las tiene anotadas, dice que no se sabe." },
      { titulo: "Sólo informa", texto: "Si un número se ve raro, se revisa en Estibas o en la Corrida." },
    ],
  },
  variedades: {
    version: 1, titulo: "Variedades",
    pasos: [
      { titulo: "Los cultivos", texto: "Cada cultivo con sus días a la cosecha y su unidad." },
      { titulo: "Sus variedades", texto: "Las que se siembran de cada uno. Una variedad ya sembrada no se quita." },
      { titulo: "Las etapas", texto: "Emergencia, desarrollo, cosecha… con sus días. De ahí sale el avance en Estado de parcelas." },
    ],
  },
  "reporte-variedades": {
    version: 1, titulo: "Comparar variedades",
    pasos: [
      { titulo: "Lado a lado", texto: "Cada siembra con su ciclo, su costo, su costo por hectárea y lo que rindió, anotado o pesado en la báscula." },
      { titulo: "De dónde sale", texto: "De las siembras del Calendario, las cosechas y los gastos de cada temporada." },
      { titulo: "Para comparar parejo", texto: "Sirve cuando las dos tienen su cosecha anotada. Con una sola temporada es un dato, no una tendencia." },
    ],
  },
  fito: {
    version: 1, titulo: "Hoja de Fito",
    pasos: [
      { titulo: "Subir la hoja", texto: "La hoja de fertirriego en Excel o PDF. La app revisa que el total de cada producto sea su dosis por las hectáreas." },
      { titulo: "Lo que no cuadra", texto: "Si una cuenta no sale, la hoja no se manda: se dice cuál renglón." },
      { titulo: "Contra el almacén", texto: "Dice qué hay, qué falta y qué producto no está en el catálogo." },
      { titulo: "Mandarla", texto: "Se manda como indicación a quien la va a aplicar." },
    ],
  },
  dron: {
    version: 1, titulo: "Dron",
    pasos: [
      { titulo: "Subir las fotos del vuelo", texto: "Las que traen su ubicación se acomodan solas en su parcela." },
      { titulo: "Las que no traen ubicación", texto: "No se adivinan: se dice cuáles son y tú dices de qué parcela." },
      { titulo: "Un vuelo por parcela y día", texto: "Queda para comparar una fecha con otra." },
    ],
  },
  ganado: {
    version: 1, titulo: "Ganado",
    pasos: [
      { titulo: "El padrón", texto: "Cada animal con su arete y su potrero." },
      { titulo: "Báscula y jeringa", texto: "Cada pesada y cada medicamento, con su tiempo de retiro." },
      { titulo: "¿Se puede vender?", texto: "Si no ha pasado el retiro, no. Si no se anotó el retiro, la respuesta es «no se sabe»." },
      { titulo: "El conteo", texto: "Si lo contado no coincide con el padrón, la diferencia se queda a la vista. No se ajusta sola." },
    ],
  },
  // ── Bodega y ajo ──
  corrida: {
    version: 1, titulo: "Corrida de ajo",
    pasos: [
      { titulo: "Tarimas a la mesa", texto: "Di cuáles tarimas de limpio están en la mesa. De ahí sale de qué parcela viene lo que se encaja." },
      { titulo: "Contar por calibre", texto: "Cada caja de cartón que sale suma a su calibre. El ritmo es lo producido entre el tiempo." },
      { titulo: "El conteo físico", texto: "Cada cierto rato cuenta el limpio que queda: con eso la cuenta deja de ser estimada." },
      { titulo: "La calidad", texto: "Cada muestra guarda de qué tarimas venía y a qué ritmo ibas. La app dice el dato; el ritmo lo decides tú." },
    ],
  },
  terminados: {
    version: 1, titulo: "Ajo terminado",
    pasos: [
      { titulo: "Entra solo", texto: "Al cerrar una estiba de calibre en la corrida, sus cajas entran aquí." },
      { titulo: "Sale al embarcar", texto: "Lo que se carga en Salida de camión baja de aquí." },
      { titulo: "Ajustar", texto: "Un ajuste a mano pide su motivo y queda en el historial." },
    ],
  },
  embarque: {
    version: 1, titulo: "Salida de camión",
    pasos: [
      { titulo: "Qué se carga", texto: "Cliente o destino, y cuántas cajas de cada calibre." },
      { titulo: "Si se carga de más", texto: "No se bloquea: avisa, y el lote queda en negativo a la vista hasta que alguien lo explique." },
      { titulo: "El cobro va aparte", texto: "Lo que sale sin cobrar queda en Consignaciones." },
    ],
  },
  "caja-bodega": {
    version: 2,
    cambios: { 2: "Aquí mismo está la bodega completa: lo vendido, lo comprado, lo que tomó del rancho y mes por mes, desde el primer libro." }, titulo: "Caja de la bodega",
    pasos: [
      { titulo: "Cómo va la bodega", texto: "Lo vendido, lo comprado y lo que tomó del rancho en el periodo que escojas, y abajo mes por mes diciendo de dónde salió cada dato." },
      { titulo: "Los reportes de caja", texto: "La administración puede subir el PDF que manda el punto de venta: la app comprueba que sus cifras cuadren entre sí y contra el día anterior." },
      { titulo: "Si no cuadra", texto: "Quiere decir que el reporte no coincide consigo mismo, no que falte dinero. No crea ventas ni cobros aquí." },
    ],
  },
  consignaciones: {
    version: 1, titulo: "Por cobrar",
    pasos: [
      { titulo: "Lo que anda en la calle", texto: "Cada embarque que salió sin cobrarse, con su cliente." },
      { titulo: "Cobrar", texto: "Completo o en partes. Cada cobro queda con su fecha, su importe y quién lo registró." },
      { titulo: "A cuenta de una deuda", texto: "Si el cliente paga descontando de lo que se le debe, la deuda baja y no cuenta como dinero que entró." },
    ],
  },
  comercializacion: {
    version: 1, titulo: "Clientes y precios",
    pasos: [
      { titulo: "Por cliente", texto: "Kilos, lo cobrado y a cuánto salió el kilo." },
      { titulo: "Lo pendiente", texto: "Lo que cada quien trae sin pagar." },
      { titulo: "De dónde sale", texto: "De los embarques y sus cobros. Aquí no se captura." },
    ],
  },
  // ── Dinero ──
  "mano-obra": {
    version: 2,
    cambios: { 2: "Ya trae también la raya: lo ganado, por parcela y por persona, aunque ese día no se haya checado." }, titulo: "Mano de obra",
    pasos: [
      { titulo: "Quién, dónde y cuánto", texto: "Sale de las entradas y salidas, de a qué se asignó a cada quien y de las rayas. Nadie lo teclea." },
      { titulo: "Por aclarar", texto: "El tiempo en el rancho sin asignación no se le carga a ninguna parcela: queda aparte hasta que alguien diga qué fue." },
      { titulo: "Esperando tarea", texto: "Cuánto tiempo pasó entre llegar y que le dijeran a qué iba. Es lo que ahorra un plan hecho de víspera." },
    ],
  },
  contabilidad: {
    version: 4, titulo: "Ingresos y gastos",
    cambios: { 4: "Un gasto que se quedó a deber se captura con método «Fiado»: cuenta como costo ese día, queda su deuda, y el dinero sale hasta que se abona.", 3: "La nómina, lo vendido por báscula y lo que la bodega toma del rancho ya cuentan aquí: en Resultados, en el flujo de efectivo y en cada ciclo. La nómina sale con su nombre: en efectivo, por transferencia y la estimada.", 2: "En Resultados, todo separado por ciclo: el ajo de agosto a julio (la cosecha y la postcosecha al ciclo que se cosechó, la semilla y la preparación al que empieza) y los demás cultivos por temporada. Cada venta dice de qué ciclo es." },
    pasos: [
      { titulo: "Gastos e ingresos", texto: "Importe, concepto, y de qué parcela o si es general. Si se quedó a deber, el método es «Fiado». El comprobante se adjunta ahí mismo." },
      { titulo: "No se borra", texto: "Un movimiento equivocado se cancela con su motivo: queda tachado y deja de contar." },
      { titulo: "Tres cifras distintas", texto: "Resultado es lo que costó y lo que se vendió. Flujo es el dinero el día que se movió: ahí la nómina sale el día que se pagó. Inventario es lo comprado que todavía no se usa." },
      { titulo: "Por clasificar", texto: "Una compra de insumos sin decir para qué fue no es gasto ni inventario hasta que alguien lo diga." },
    ],
  },
  movimientos: {
    version: 1, titulo: "Movimientos",
    pasos: [
      { titulo: "Todo lo que se movió", texto: "Gastos, ventas, nómina, préstamos, la báscula y el trabajo de cada día, en una sola lista, con filtros por fecha, por clase y por persona." },
      { titulo: "Lo cancelado", texto: "Sigue a la vista, tachado, con quién y por qué. No cuenta en los totales." },
      { titulo: "No es la utilidad", texto: "Las sumas son el dinero que entró y salió, igual que en el flujo de Finanzas. La utilidad está en Resultados." },
    ],
  },
  papeles: {
    version: 1, titulo: "Papeles",
    pasos: [
      { titulo: "Subir el papel", texto: "Lo mejor es el XML de la factura: se lee exacto y gratis. Si sólo hay foto, también." },
      { titulo: "Revisar", texto: "La app propone fecha, proveedor y total. Lo que no pudo leer lo deja en blanco: no lo inventa." },
      { titulo: "Aplicar", texto: "Al confirmar queda el gasto, una sola vez. Si es mercancía, pregunta si entró al almacén." },
      { titulo: "La foto cuenta", texto: "Para que se lea bien: todo el papel dentro del cuadro, sin sombra y sin doblar." },
    ],
  },
  importar: {
    version: 3,
    cambios: { 2: "La bitácora de nómina se puede subir otra vez cada semana: no cuenta doble. Ya trae también la caja de cada semana y el aguinaldo; si la subiste antes, toca «Meter lo que falta».",
      3: "Las facturas se meten todas juntas en \"Facturas\": dices una vez para qué fue lo de cada proveedor y cuentan como gasto en su fecha, sean de antes o de después del arranque." }, titulo: "Importar documentos",
    pasos: [
      { titulo: "Muchos de un jalón", texto: "Facturas en XML (sueltas o en un ZIP), hojas de Excel, PDF. Se abren en tu aparato." },
      { titulo: "Propone, no registra", texto: "De cada documento dice qué es y qué registraría. Nada entra sin tu confirmación. Las facturas se meten juntas, por proveedor, en \"Facturas\"." },
      { titulo: "Lo de antes", texto: "La raya y las facturas que metes sí cuentan, cada una en su fecha. Lo demás de antes del inicio va al histórico, sólo para consultar." },
      { titulo: "No duplica", texto: "El mismo archivo, la misma factura o la misma semana de raya no entran dos veces. Si una semana cambió, vale la última." },
    ],
  },
  banco: {
    version: 1, titulo: "Banco",
    pasos: [
      { titulo: "Subir el estado de cuenta", texto: "El archivo que da el banco. Nunca se piden claves." },
      { titulo: "Se comprueba solo", texto: "Saldo inicial más abonos menos cargos debe dar el saldo final, renglón por renglón. Si no cuadra, el archivo no se usa." },
      { titulo: "Ponerle nombre a cada movimiento", texto: "Cada uno contra lo que ya está capturado. La app propone y tú dices sí." },
      { titulo: "Sin explicación", texto: "Quiere decir que falta información, no que falte dinero." },
    ],
  },
  socios: {
    version: 1, titulo: "Socios",
    pasos: [
      { titulo: "Titulares y bolsas", texto: "Cada cuenta, tarjeta o efectivo tiene un solo dueño." },
      { titulo: "Del rancho o personal", texto: "Cada movimiento se marca. Lo personal no se borra: se marca y deja de contar para el rancho." },
      { titulo: "La cuenta entre socios", texto: "Quién pagó algo del rancho con lo suyo, y quién tiene dinero del rancho en su cuenta." },
    ],
  },
  pos: {
    version: 8, titulo: "Punto de venta", compacto: true,
    cambios: { 8: "En el Reporte de la bodega, lo de la app, lo del programa anterior y lo de los libros de Excel ya va junto en una sola parte, «La bodega mes por mes»: cada día se cuenta una vez y, donde el programa y el libro no dicen lo mismo, se dice.", 7: "Los libros de Excel que la bodega llevaba cada mes ya se pueden subir (pestaña Ticket, la administración): quedan como historia, llenan el calendario del Resumen y salen en su parte del Reporte de la bodega.", 6: "En Resumen hay un reporte completo de la bodega: escoges el periodo, qué partes lleva (cómo le fue, lo vendido, clientes, formas de pago, cobranza, compras, gastos, efectivo, existencias y la cuenta con el rancho) y cómo agrupar lo vendido, y sale en una hoja para guardar en PDF.", 5: "Al vender, el buscador de clientes ya está siempre ahí, con los que más compran primero. Y hay dos pestañas nuevas. Facturas: se marcan los tickets de un cliente, se pide la factura y a quien factura le llega armada con sus datos fiscales, que se guardan una sola vez. Nómina: la gente de la bodega, sus adelantos y el pago de cada semana con su recibo; lo pagado sale solo en Gastos. En Ventas ya se puede buscar por cliente y fechas y corregir cómo se pagó una venta de hoy, y la Caja arma el reporte del día para mandarlo.", 4: "En la pestaña Ticket, la administración puede pasar los datos del programa anterior: productos, clientes, lo que ya se debía y la historia de ventas. Al vender sale un botón por producto: en su renglón se escoge el calibre (el precio se mueve solo) y, si hay del rancho y comprado, si es de Agroselectos. En Por cobrar sale «En reparto»: al regresar el repartidor, un toque dice si trajo el efectivo, si el cliente transfirió o si firmó. El efectivo depositado al banco ya cuenta en la cuenta con el rancho.", 3: "Nuevo: Resumen. Dice cómo le fue a la bodega en el periodo que escojas (lo vendido de terceros, lo que costaba, gastos) y cómo va la cuenta entre la bodega y el rancho, aparte de los proveedores.", 2: "Nuevo: Compras (lo que se le compra a terceros y lo que se les debe) y Existencias (lo que llega del rancho, contar lo que hay, mermas). Lo que hay se calcula solo de compras, llegadas y ventas." },
    pasos: [
      { titulo: "Los precios de hoy", texto: "En la mañana se cambian sólo los que se movieron; los demás siguen con el que traían. Cada cambio queda guardado." },
      { titulo: "Vender", texto: "Cliente, producto y kilos. El precio ya viene puesto; con −1 y +1 se baja o se sube. La forma de pago cierra la venta y saca el ticket." },
      { titulo: "Una venta no se borra", texto: "Si hay que deshacerla, se cancela con su motivo y queda a la vista." },
    ],
  },
  "cuenta-socios": {
    version: 1, titulo: "Cuenta de los socios",
    pasos: [
      { titulo: "Lo que gana cada quien", texto: "El sueldo por semana se genera solo cada sábado, se trabaje lo que se trabaje. Sólo lo que paga el rancho." },
      { titulo: "Lo que se le paga", texto: "Cada pago se anota con su fecha y cómo se entregó. Lo que se le debe sale solo." },
      { titulo: "Un descuento", texto: "Si alguien decide quitarle algo de una semana, se anota con su motivo y su nombre. Nunca nace solo." },
    ],
  },
  deudas: {
    version: 2, titulo: "Deudas y créditos",
    cambios: { 2: "Cada deuda dice qué dieron, dinero o cosas, y si se paga con dinero o con cosecha. Lo que se compra fiado queda como gasto y como deuda, y el dinero sale hasta que se abona." },
    pasos: [
      { titulo: "Cada deuda", texto: "A quién se le debe, cuánto y cuándo vence. Al capturarla se dice qué dieron: si fue dinero, cuenta como entrado ese día; si fueron cosas, queda también como gasto." },
      { titulo: "Abonar", texto: "Cada abono queda con su fecha y quién lo registró. El saldo sale solo." },
      { titulo: "Si adelantó dinero", texto: "Lo que un cliente dio por adelantado es una deuda. Lo que se le entrega por báscula se le baja de un toque, de la más vieja a la más nueva. Un abono equivocado se cancela con su motivo." },
    ],
  },
  proyeccion: {
    version: 1, titulo: "Semana",
    pasos: [
      { titulo: "Lo que se va a necesitar", texto: "Una estimación de la semana de pago: el sueldo de cada quien por los días que le toca venir." },
      { titulo: "Lo que va aparte", texto: "Quien cobra por tarea o no tiene sueldo anotado se dice aparte, no como cero." },
      { titulo: "Es estimación", texto: "Lo que de verdad corresponde sale en Pagos al personal." },
    ],
  },
  reportes: {
    version: 6, titulo: "Reportes",
    cambios: { 6: "Pestaña nueva, Para decidir: cada ciclo dice si está completo, en proceso o incompleto (los incompletos no se comparan, y de ellos se estima lo que faltó capturar), el costo por hectárea de cada ciclo (mano de obra, insumos, maquinaria y demás), lo que dejó cada parcela con lo que vale su cosecha por báscula, un ciclo contra el anterior con las actividades que movieron el costo, las parcelas más caras que el promedio y el presupuesto de la siguiente temporada.", 5: "El reporte puede ser completo: en Agregar al reporte se escogen las jornadas, la mano de obra por jornada, lo aplicado (producto, cantidad y costo), quién lo hizo y cómo venía escrito. Lo que no es de ningún ciclo ya dice qué es: mantenimiento, ausencias, trabajo general…", 4: "Pestaña nueva, Diseñar un reporte: escoges el periodo, qué entra (cultivo, ciclo, parcela, actividad), cómo se agrupa y cuánto detalle. Se guarda y sale en PDF.", 2: "Pestaña nueva, Por ciclo. Y el cierre de mes dice lo de ese mes separado por ciclo.", 3: "Por cultivo ya sale por ciclo (antes juntaba todo el ajo en un año). Y el botón PDF saca el reporte con el formato de Agroselectos: logo, periodo y tablas, para guardarlo o mandarlo." },
    pasos: [
      { titulo: "Diseñar un reporte", texto: "Escoge el periodo, qué entra y cómo se agrupa (por actividad, ciclo, parcela, mes…). Abajo se ve cómo queda; guárdalo o sácalo en PDF." },
      { titulo: "Por cultivo y por parcela", texto: "El costo de cada temporada, con lo directo y lo que le toca de lo indirecto." },
      { titulo: "El cierre de mes", texto: "Una foto del mes. Lo que cambie después sale como ajuste; la foto no se toca." },
      { titulo: "Lo pendiente", texto: "Lo que no se pudo repartir a una parcela queda a la vista con su causa." },
    ],
  },
  ciclos: {
    version: 1, titulo: "Temporadas",
    pasos: [
      { titulo: "Una temporada", texto: "Todo el rancho entre dos fechas que tú pones. Lo de cada cultivo (Ajo 2026-2027) sale solo en Finanzas y en Reportes." },
      { titulo: "Cerrar", texto: "Queda quién la cerró y cuándo." },
      { titulo: "Reabrir", texto: "Pide el porqué, y queda en su historial." },
    ],
  },
  contpaqi: {
    version: 1, titulo: "ContPAQi",
    pasos: [
      { titulo: "Las cuentas", texto: "Una vez se dice a qué cuenta va cada clase de movimiento." },
      { titulo: "El periodo", texto: "Escoge las fechas y baja el Excel de pólizas." },
      { titulo: "Lo que lleva", texto: "Gastos, ventas, mano de obra, pagos al personal, préstamos y compras para el almacén. Lo personal y lo cancelado no van." },
    ],
  },
  // ── Almacén y compras ──
  inventario: {
    version: 1, titulo: "Inventario",
    pasos: [
      { titulo: "Lo que hay", texto: "La existencia se calcula de las entradas y salidas: nadie la escribe." },
      { titulo: "Una entrada", texto: "Cantidad y precio. Con eso se mueve el costo promedio." },
      { titulo: "En negativo", texto: "Quiere decir que entró algo que nadie anotó o salió más de lo anotado. Se explica; no se recorta a cero." },
      { titulo: "Los agroquímicos", texto: "Cada uno con su reentrada y su carencia. Sin ese dato la app dice «no se sabe», nunca «ya se puede entrar»." },
    ],
  },
  solicitudes: {
    version: 1, titulo: "Solicitudes de compra",
    pasos: [
      { titulo: "Pedir", texto: "Qué hace falta y cuánto. Pedir no mueve dinero ni almacén." },
      { titulo: "Quién compra", texto: "La administración ve lo pedido y registra la compra cuando se hace." },
      { titulo: "Entra una vez", texto: "Una solicitud ya comprada no se compra otra vez, aunque dos la toquen a la vez." },
    ],
  },
  compras: {
    version: 1, titulo: "Mis compras",
    pasos: [
      { titulo: "Lo que compraste", texto: "Qué fue, cuánto pagaste y la foto del ticket." },
      { titulo: "Se revisa", texto: "La administración la aprueba o la regresa con su porqué." },
      { titulo: "Lo que es mercancía", texto: "Entra al almacén cuando alguien la recibe, no al aprobarla." },
    ],
  },
  "compras-insumos": {
    version: 1, compacto: true, titulo: "Registrar compra",
    pasos: [
      { titulo: "Un insumo ya comprado", texto: "Escoge el producto o dalo de alta, con cantidad y precio. Si se quedó a deber, la administración escoge «Fiado»." },
      { titulo: "Entra al almacén", texto: "No es gasto todavía: su costo llega a la parcela cuando se usa." },
      { titulo: "Si ya estaba capturado", texto: "Si ese mismo importe ya está por otro lado en esos días, la app avisa. No bloquea." },
    ],
  },
  proveedores: {
    version: 1, titulo: "Proveedores",
    pasos: [
      { titulo: "El directorio", texto: "A quién se le compra, con sus datos." },
      { titulo: "Lo que se le debe", texto: "Cada crédito con su vencimiento y sus abonos." },
      { titulo: "Abonos", texto: "En dinero o en especie. Un abono equivocado se cancela con su motivo." },
    ],
  },
  // ── Gente ──
  equipo: {
    version: 3, titulo: "Fichas del personal",
    cambios: { 3: "La ficha de cada quien ya dice cuántos días lleva registrados, contando los de las rayas. Si hay nombres de la raya sin decir de quién son, ahí mismo te lleva a decirlo.", 2: "La ficha ya lleva nombre completo y correo. Y quien ya no trabaja aquí se marca con el botón de la puerta: deja de salir en las listas y lo que trabajó y lo que debe sigue contando." },
    pasos: [
      { titulo: "Dar de alta", texto: "Nombre, sueldo y PIN. El PIN no puede repetirse con el de nadie más." },
      { titulo: "Cambiar un sueldo", texto: "Vale desde el día que se cambia. Lo anterior queda en su historial." },
      { titulo: "La maquinaria", texto: "Tiene su propia pantalla, Maquinaria y vehículos: ahí está lo que ha costado cada una." },
    ],
  },
  personal: {
    version: 2, titulo: "Préstamos y actividades",
    cambios: { 2: "Cada préstamo entregado tiene «Pagaré para firmar»: sale con el nombre completo de la ficha y el importe en letra, para guardarlo en PDF o imprimirlo." },
    pasos: [
      { titulo: "Lo que se ha hecho", texto: "Día por día, en qué parcela y quiénes fueron, de donde esté registrado: la tabla del día, las cuadrillas o la raya." },
      { titulo: "Préstamos", texto: "Se pide, se autoriza y se entrega: son tres pasos. La deuda nace cuando se entrega el dinero." },
      { titulo: "Abonos", texto: "Cada abono es su propio registro. Nada se descuenta solo del pago." },
    ],
  },
  reparto: {
    version: 1, titulo: "Equipos de trabajo",
    pasos: [
      { titulo: "A qué va cada quien", texto: "Escoge a la gente, la parcela y la actividad. Desde ese momento su tiempo se carga ahí." },
      { titulo: "Cambiar de parcela", texto: "Es otra asignación, no una corrección: así queda cuánto estuvo en cada lado." },
      { titulo: "Por tarea", texto: "Se anota lo que hizo cada persona. Parejo sólo si alguien lo pide." },
      { titulo: "Al checar salida", texto: "Se termina su asignación. Si regresa, se le asigna otra vez." },
    ],
  },
  "cuadrillas-dia": {
    version: 1, titulo: "Cuadrillas",
    pasos: [
      { titulo: "Quiénes vinieron", texto: "El grupo, la parcela y la actividad del día." },
      { titulo: "Cómo cobran", texto: "Por día, cada quien lo suyo; por tarea, con lo que hizo cada persona; o un precio por el trabajo completo." },
      { titulo: "Cómo llegaron", texto: "Si se pagó un flete, se anota y se reparte. En vehículo propio no lleva importe: su costo ya está en los gastos del vehículo." },
    ],
  },
  checador: {
    version: 1, titulo: "Checador",
    pasos: [
      { titulo: "Entrada y salida", texto: "Con la credencial frente a la cámara o con el PIN." },
      { titulo: "A qué vas", texto: "Al marcar la entrada dice lo que te toca hoy, si ya está el plan." },
      { titulo: "Si falta la salida", texto: "Una entrada sin salida no vale un día completo: vale «no se sabe» hasta que alguien la corrija en Jornadas." },
    ],
  },
  jornadas: {
    version: 1, titulo: "Jornadas",
    pasos: [
      { titulo: "Quién checó", texto: "Las entradas y salidas de cada quien, con sus horas. De quien no checó se dice lo que se sabe: si está en la tabla del día, de vacaciones o sin registro." },
      { titulo: "Corregir", texto: "Una marca equivocada se cancela con su motivo. La que faltó se pone a mano y queda marcada como tal." },
      { titulo: "Entrar no es trabajar en una parcela", texto: "En qué trabajó se dice en El día o en Equipos de trabajo." },
    ],
  },
  credenciales: {
    version: 1, titulo: "Credenciales",
    pasos: [
      { titulo: "El código de cada quien", texto: "Cada credencial lleva un código propio. No trae PIN ni sueldo." },
      { titulo: "Imprimir", texto: "Sale la hoja con el nombre y el código." },
      { titulo: "Si se pierde", texto: "Se emite otra y la anterior deja de servir." },
    ],
  },
  "pase-lista": {
    version: 1, titulo: "Pase de lista",
    pasos: [
      { titulo: "Quién vino", texto: "Un toque por persona y por día. Si ya está en la tabla del día, de vacaciones o con permiso, el cuadro lo dice con su letra." },
      { titulo: "No es el pago", texto: "Marcar que vino no genera pago ni costo: falta decir en qué trabajó." },
      { titulo: "Lo que falta", texto: "La pantalla avisa de los días marcados sin actividad, y desde ahí se captura." },
    ],
  },
  asistencia: {
    version: 1, titulo: "Asistencia",
    pasos: [
      { titulo: "Quién vino", texto: "Un toque por persona y por día. Si ya está en la tabla del día, de vacaciones o con permiso, el cuadro lo dice con su letra." },
      { titulo: "No es el pago", texto: "Marcar que vino no genera pago ni costo: falta decir en qué trabajó." },
      { titulo: "Lo que falta", texto: "La pantalla avisa de los días marcados sin actividad, y desde ahí se captura." },
    ],
  },
  "aprobacion-externos": {
    version: 1, titulo: "Aprobar externos",
    pasos: [
      { titulo: "Lo que registró la gente de fuera", texto: "Cada registro con el pago que dijo. Mientras nadie lo apruebe, no cuenta." },
      { titulo: "Aprobar o rechazar", texto: "Aprobar lo vuelve costo de la parcela. Rechazar pide el porqué." },
      { titulo: "Lo que se aparta", texto: "Si el pago es distinto al acostumbrado en el rancho, se señala." },
    ],
  },
  mis: {
    version: 1, titulo: "Mis días",
    pasos: [
      { titulo: "Tu semana", texto: "Lo que te corresponde, lo que ya te entregaron y lo que falta. Es la misma cuenta que ve quien paga." },
      { titulo: "Lo que llevas registrado", texto: "En qué trabajaste, día por día, lo hayas anotado tú o tu encargado." },
      { titulo: "Tus encargos", texto: "Lo que te mandaron hacer. Márcalo cuando termines." },
    ],
  },
  // ── Control y respaldo ──
  arranque: {
    version: 1, titulo: "Arranque",
    pasos: [
      { titulo: "Qué falta", texto: "La lista de lo que falta para empezar, con nombre: a quién le falta PIN, qué parcela no tiene hectáreas." },
      { titulo: "Cuentas", texto: "Se invita por correo. Los permisos para pagar, prestar o cerrar se dan cuenta por cuenta." },
      { titulo: "Conteo y saldos iniciales", texto: "Lo que hay en el almacén y en las cuentas al empezar, con fecha y quién responde." },
      { titulo: "La fecha de inicio", texto: "Se declara una sola vez. Lo anterior a esa fecha es histórico." },
    ],
  },
  organizacion: {
    version: 1, titulo: "Organización",
    pasos: [
      { titulo: "El mapa de la gente", texto: "Áreas, equipos, quién responde por cada uno y a qué equipo pertenece cada quien." },
      { titulo: "Todo con fecha", texto: "Cada cambio dice desde cuándo vale. Lo anterior queda en el historial." },
      { titulo: "No da permisos", texto: "Estar a cargo de un equipo aquí no deja hacer nada más en la app." },
    ],
  },
  bitacora: {
    version: 1, titulo: "Bitácora",
    pasos: [
      { titulo: "Quién hizo qué", texto: "Cada cancelación y cada corrección, también las de entradas, pagos y vacaciones, con quién, cuándo y por qué." },
      { titulo: "No se edita", texto: "Nadie la puede cambiar ni borrar, tampoco un administrador." },
      { titulo: "Los fallos de la app", texto: "Si una pantalla truena en cualquier teléfono, queda anotado aquí para corregirlo." },
    ],
  },
  seguridad: {
    version: 1, titulo: "Seguridad",
    pasos: [
      { titulo: "El PIN de dirección", texto: "De 6 a 10 números. No puede repetirse con el de otro perfil ni con el de nadie del personal." },
      { titulo: "En un teléfono nuevo", texto: "Funciona después de que alguien entre ahí con su cuenta." },
      { titulo: "Un PIN es una llave", texto: "No se comparte ni se manda por mensaje." },
    ],
  },
  respaldo: {
    version: 1, titulo: "Respaldo",
    pasos: [
      { titulo: "Guardar copia", texto: "Baja un archivo con todo lo registrado: la gente, las rayas, la bodega y el dinero. Guárdalo fuera del teléfono." },
      { titulo: "Restaurar", texto: "Pide un motivo, reemplaza lo de este aparato y vuelve a subir lo que falte. No duplica." },
      { titulo: "Lo que no trae", texto: "Lo capturado después de la copia." },
    ],
  },
  "subir-nube": {
    version: 1, titulo: "Subir catálogos",
    pasos: [
      { titulo: "La plantilla", texto: "Una hoja de Excel con personas, parcelas y productos." },
      { titulo: "Sólo lo que falta", texto: "Se dan de alta los que no existen. Lo que ya está no se toca." },
      { titulo: "Lo que no lee", texto: "Ni contraseñas ni PIN: ésos se ponen en la ficha de cada persona." },
    ],
  },
};

// Lo que se le enseña a esta persona en esta pantalla: el tutorial completo, sólo la novedad, o nada.
export function queEnsenar(prefs, pantalla, rol) {
  const t = TUTORIALES[pantalla];
  if (!t || (t.perfiles && !t.perfiles.includes(rol))) return null;
  if (prefs?.sinTutoriales) return null;
  const visto = Number(prefs?.vistos?.[pantalla]) || 0;
  if (visto >= t.version) return null;
  if (visto === 0) return { tipo: "completo", pantalla, ...t };
  const cambios = Object.entries(t.cambios || {}).filter(([v]) => Number(v) > visto).map(([v, dice]) => ({ version: Number(v), dice }));
  return cambios.length ? { tipo: "novedad", pantalla, ...t, novedades: cambios } : { tipo: "completo", pantalla, ...t };
}
// El tutorial de la pantalla, aunque ya se haya visto (para el botón ?).
export const tutorialDe = (pantalla, rol) => { const t = TUTORIALES[pantalla]; return t && (!t.perfiles || t.perfiles.includes(rol)) ? { tipo: "completo", pantalla, ...t } : null; };

export const marcarVisto = (prefs, pantalla) => { const t = TUTORIALES[pantalla]; return t ? { ...prefs, vistos: { ...(prefs?.vistos || {}), [pantalla]: t.version } } : prefs; };
export const apagarTutoriales = (prefs, apagar = true) => ({ ...prefs, sinTutoriales: !!apagar });

// Entre dos aparatos, lo visto se junta: de cada pantalla, la versión más alta.
export function juntarVistos(a = {}, b = {}) {
  const o = { ...(a || {}) };
  for (const [k, v] of Object.entries(b || {})) o[k] = Math.max(Number(o[k]) || 0, Number(v) || 0);
  return o;
}

// ¿Ayudó o estorbó? Una opinión por persona, proceso y versión.
export const OPINIONES = { ayudo: "Ayudó", igual: "Igual que antes", estorbo: "Estorbó" };
export function opinar({ pantalla, dice, porque = "", quien, cuando, fecha, azar }) {
  const t = TUTORIALES[pantalla];
  if (!t) return { ok: false, dice: "Ese proceso no tiene tutorial." };
  if (!OPINIONES[dice]) return { ok: false, dice: "Falta decir si ayudó, igual o estorbó." };
  return { ok: true, evento: nuevoEvento({ tipo: T_OPINION, cuando, fecha, quien, azar, datos: { pantalla, version: t.version, dice, porque: String(porque || "").trim() } }) };
}
export const yaOpino = (eventos, pantalla, quienId) => { const t = TUTORIALES[pantalla]; return !!t && vigentes(eventos).some(e => e.tipo === T_OPINION && e.datos?.pantalla === pantalla && e.datos?.version === t.version && e.quien?.id === quienId); };
// Las opiniones juntas, por proceso y versión, con los porqués (la última de cada persona cuenta).
export function opinionesDe(eventos = []) {
  const m = new Map();
  for (const e of vigentes(eventos).filter(x => x.tipo === T_OPINION).sort((a, b) => String(a.cuando).localeCompare(String(b.cuando)))) {
    const k = `${e.datos.pantalla}@${e.datos.version}`;
    if (!m.has(k)) m.set(k, { pantalla: e.datos.pantalla, version: e.datos.version, titulo: TUTORIALES[e.datos.pantalla]?.titulo || e.datos.pantalla, porPersona: new Map() });
    m.get(k).porPersona.set(e.quien?.id, { dice: e.datos.dice, porque: e.datos.porque || "", quien: e.quien?.nombre || "", fecha: e.fecha });
  }
  return [...m.values()].map(x => { const l = [...x.porPersona.values()]; return { pantalla: x.pantalla, version: x.version, titulo: x.titulo, ayudo: l.filter(o => o.dice === "ayudo").length, igual: l.filter(o => o.dice === "igual").length, estorbo: l.filter(o => o.dice === "estorbo").length, porques: l.filter(o => o.porque) }; });
}

// Los interruptores para regresar a como estaba un proceso. Cada uno es una regla de AJUSTES (cuadrillas.js).
export const INTERRUPTORES = {
  aplicaciones: { regla: "proc_antes_de_aplicar", dice: "El cuadro «Antes de aplicar» en Aplicaciones" },
};

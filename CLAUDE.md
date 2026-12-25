# AgroGestión — Agroselectos P&A

App de gestión agrícola para una empresa familiar de ajo en Zacatecas (bodega en
Aguascalientes). PWA móvil en React. La dirección definitiva es
https://app.agroselectos.com (desde el 20 nov 2026 sirve la versión vigente);
https://agrogestion-operacion.vercel.app queda como respaldo.

## Con quién trabajas

**Luis** es contador, no programador. Escribe el qué, no el cómo. Traduce siempre:
di "la pantalla de la corrida", no "el componente `CorridaAjo`". Nada de jerga sin
explicarla. Va directo al grano: no le ofrezcas pausas ni le adviertas de límites,
entrega el trabajo hecho.

**Sin comillas angulares en lo que es para Luis (5 dic: las pidió quitar).** En las
respuestas a Luis, en los mensajes que va a mandar como suyos (a sus hermanos) y en
sus reportes van comillas normales (" " o “ ”), nunca las angulares. Lo que ya está
escrito en las pantallas de la app y en estos documentos de trabajo no se cambió por
eso: si lo pide, es otro trabajo (con su batería).

**Cómo se habla en las pantallas.** Lenguaje moderno, claro y natural, como se
habla en el rancho. **Nunca** «jornal», «jornalero», «labor» ni «faena». Se dice
«trabajador», «personal», «actividad», «pago por día», «destajo», «equipo de
trabajo», «trabajadores de planta», y «cuadrilla» sólo para los grupos
eventuales que llegan juntos con su responsable. En pantallas de
operación, nada de tecnicismos contables («devengado», «provisión»); en reportes
financieros sí, cuando den precisión. Los valores guardados por dentro no se
cambian (`"jornalero"`, `"jornal"`, `"destajo"`): se traducen al enseñarlos
(`nombreDeCategoria`, `nombreDeModalidad`). `pruebas/recorrido_navegador.py`
revisa todas las pantallas de todos los perfiles.

Usuarios reales de la app:
- **Rodolfo** (papá, dueño) — ve reportes y resúmenes y, desde el 9 dic, también participa: manda tareas, hace
  recorridos, pide compras y escribe en Mensajes. No captura dinero.
- **Migue** (hermano, finanzas) — usuario principal del módulo de corrida de ajo.
  Todo el diseño de ese módulo sale de cómo trabaja él en la bodega.
- **Fito** (hermano, ingeniero agrónomo) — catálogo de agroquímicos y bitácora de
  aplicaciones.
- Trabajadores, encargados, cuadrillas y externos — captura de campo.

## Reglas por área: LEE LA DEL ÁREA QUE VAS A TOCAR

Desde el 22 dic este archivo trae sólo lo que vale siempre; las reglas de cada área viven en `docs/reglas/`, completas y con
su porqué. **Antes de cambiar una pantalla o una cuenta, abre el archivo de su área y léelo entero**: ahí está lo que ya se
rompió y lo que Luis decidió. Lo que toca dinero lee además `costos.md`; lo que guarda o sube datos, `nucleo.md`. Una regla
nueva se escribe en su área y aquí sólo su renglón. Esta lista es para encontrar, no para trabajar con ella.

### Cómo está armada, datos, sincronización, versiones y respaldos → `docs/reglas/nucleo.md`
- YA NO ES UN SOLO ARCHIVO .
- `src/estilos.js` los estilos (`CSS`), un solo texto. Ya no viven en `App.jsx`…
- `src/calculos.js` lo que se puede probar sin abrir la app — dinero, fechas, ca…
- `src/icons.jsx` los iconos, el tema claro/oscuro y los helpers de saludo y f…
- `src/eventos.js` EL PRINCIPIO CENTRAL — una operación, múltiples consecuencia…
- Tres fechas, y el reloj del teléfono no manda; el día de una marca de tiempo es el del rancho (`diaDe`), nunca se le corta
- `src/integridad.js`: LO DICHO MANDA SOBRE LO CALCULADO .
- `src/almacenEventos.js` los eventos NO viven en el cajón de 5 MB: viven en IndexedDB…
- LOS FALLOS DE LA APP QUEDAN ANOTADOS .
- La librería de Excel se carga hasta que se usa
- `src/version.js`: HAY UNA VERSIÓN NUEVA
- SIN SEÑAL, LA CUENTA QUE YA ESTABA DENTRO SIGUE DENTRO .
- `src/puerta.js`: pos.agroselectos.com .
- `src/pdf.js` leer PDF. **Se carga con `import()` dinámico** — pesa ~365 k…
- Backend
- Excel
- Estilos
- Iconos
- Tema claro/oscuro
- Despliegue
- `pruebas/entrega_navegador.py` es LA prueba de entrega
- EL CONTRATO APP–BASE .
- La cola reintenta sola, en UNA pasada a la vez (`unaALaVez`)
- LO DE UN MISMO REGISTRO SUBE EN ORDEN (`src/enFila.js`), Y LO QUE VA EN CAMINO QUEDA ANOTADO (`src/camino.js`)
- VALE LO ÚLTIMO QUE ALGUIEN TOCÓ (`_tocado`), Y LO DE DINERO SE JUNTA CAMPO POR CAMPO (`src/campos.js`); UN GUARDADO NO ESPERA SIN FIN (`src/limiteDeRed.js`)
- Lo de otros aparatos se vuelve a bajar
- El trabajador de servicio sólo guarda de fuera lo que NO cambia
- `public/sw.js` guarda desde la instalación lo necesario para arrancar (lee …
- Respaldo
- LA COPIA SE RECUERDA (`src/copia.js`)
- Producción = lo probado
- Ya no hay aviso de «PINs de fábrica»: no existen. No lo regreses.
- Restaurar no reescribe la historia .
- Auditoría funcional de los 67 módulos
- Respaldo automático: PREPARADO, SIN ESTRENAR
- UNA SOLA FUENTE DEL ESTADO : `docs/ESTADO.json`.
- INTEGRIDAD HISTÓRICA DE LOS COSTOS .
- IDENTIDAD ÚNICA .
- UN IDENTIFICADOR OCUPADO NO SE PISA .
- Reubicar da SIEMPRE el mismo identificador nuevo
- La marca sólo la lleva el identificador HECHO AL MOMENTO, entero
- Lo recién creado conserva su marca aunque se corrija en el mismo instante
- Arranque limpio: lo de antes no entra
- LO CANCELADO Y LO CORREGIDO SALEN EN LA BITÁCORA (`src/loCorregido.js`, `src/nombresDeHechos.js`)

### Quién entra, con qué, y qué puede cada perfil → `docs/reglas/acceso.md`
- LO SENSIBLE LO AUTORIZA LA BASE .
- Teléfono de una cuenta
- UNA SOLA ENTRADA
- OLVIDÉ MI CONTRASEÑA .
- DIRECCIÓN TAMBIÉN PARTICIPA Y EL AGRÓNOMO VE LOS COSTOS .
- `src/vista.js`: VER LA APP COMO OTRO PERFIL .
- EL AGRÓNOMO DICE QUÉ HAY SEMBRADO .
- `src/cajeros.js` + `pantallas/QuienCobra.jsx`: QUIÉN COBRA EN LA CAJA DE LA BODEGA .
- ADMINISTRACIÓN DEL RANCHO .
- Alta de personal
- Teléfono compartido
- Banco, Socios y ¿Alcanza? NO son del encargado
- Tampoco son de Finanzas por serlo
- «LO DE CLAUDE» ES DE UNA SOLA CUENTA (`puedeMeterPaquetes`): ni otro superadministrador, ni viendo la app como otro perfil

### El día: checar, asignar, cuadrillas, cortes, jornada, organización → `docs/reglas/trabajo.md`
- `src/checador.js` credenciales con QR, marcas de entrada y salida, y la jornad…
- `src/cuadrillas.js` en pantalla: «Equipos de trabajo»; el archivo conserva el no…
- `src/eventuales.js` en pantalla: «Cuadrillas»): los grupos eventuales. `cuadrill…
- UNA SOLA FUENTE por día
- El operador
- Pase de lista ≠ pago
- Reglas ya decididas por Luis : checar salida TERMINA la asignación
- `src/asignaciones.js`: a qué va cada quien
- `src/jornada.js`: LA JORNADA
- `src/organizacion.js`: LA ORGANIZACIÓN, etapa 1 construida
- `src/avances.js`: avance de trabajo
- LO QUE PIDIÓ MIGUE AL EMPEZAR A USARLA .
- `src/propuestas.js`: LO PROPUESTO PARA MAÑANA
- LA PRIMERA SEMANA, DEL LUNES A LA HOJA DE PAGOS DEL SÁBADO .
- Campo
- Captura diaria
- Dos decisiones distintas del mismo día no se aplican calladas
- `src/cortes.js`: LA TABLA POR CORTES
- `src/espera.js`: EL TIEMPO ESPERANDO TAREA
- El descanso entre cortes se dice UNA vez («siempre es descanso», regla `descanso_cortes`)
- `src/gps.js`: CHECAR DESDE EL TELÉFONO PROPIO .
- `src/cercania.js`: la parcela más cercana; de la que no se sabe dónde está no se inventa
- EL MISMO DÍA EN TODAS LAS PANTALLAS (`src/hoy.js`, `src/diaDeCadaQuien.js`); lo que se hizo en varios días, `src/loTrabajado.js`

### Pagos al personal, préstamos, prestaciones, bajas, salarios y cuenta de los socios → `docs/reglas/pagos.md`
- `src/pagos.js` en pantalla: «Pagos al personal», la página `nomina`): lo qu…
- `src/personal.js` lo que se paga y NO es una actividad en una parcela (permiso…
- `src/prestaciones.js` aguinaldo, vacaciones y prima. Lo que se va generando SE CAL…
- `src/cierres.js` cerrar la semana (`cierre_semana`, foto con versión) y, APAR…
- Encargados
- Abonos a préstamos = eventos
- Saldos iniciales de prestaciones
- Destajo ≠ sin prestaciones.
- `src/prestamos.js` un préstamo son CUATRO hechos, cada uno un evento: `prestamo…
- `src/bajas.js` terminar la relación de trabajo. `CAUSAS_DE_BAJA` dice si la…
- `src/salariosMinimos.js` el catálogo oficial, año por año, general y Zona Libre de la…
- `src/salarioIntegrado.js` el salario integrado POR PARTES (`integrar`): cuota diaria, …
- `src/bonos.js`: los bonos viven en Pagos al personal.
- Bonos y salario integrado
- `src/sobres.js` los sobres del efectivo en la hoja para firmar (billetes y m…
- `src/cuentaSocios.js` + «Cuenta de los socios» (página `cuenta-socios`, familia Banco y socios): LA CUENTA DE CADA SOCIO C…
- LA HOJA DE PAGOS QUE SE FIRMA .
- EL SUELDO DE LA SEMANA ENTRE 6 :
- EL DÍA FESTIVO, DE UN TOQUE (`src/festivos.js`, `src/diaFestivo.js`): se pregunta, no se decide solo
- EL AGUINALDO DE TODOS, EN UNA HOJA (`src/aguinaldo.js`); COMO LO DIO EL RANCHO (`src/aguinaldoDeHoja.js`)
- `src/porPersona.js`: lo que trabajó cada persona, de donde esté registrado
- LA SEMANA QUE YA SE PAGÓ CON LA RAYA DE EXCEL (`pagadoConLaRaya`): no se vuelve a pedir ni a pagar
- LA SEMANA DE PAGO ES UNA SOLA CUENTA (`src/semanaDePago.js`): lo que falta entregar, igual en Pagos, ¿Alcanza?, inicio y asistente
- ANTES DE PAGAR SE DICE QUÉ DÍAS NO VAN EN LA CUENTA Y DE QUIÉN (`loQueNoVa`); la lista de «Pagar a todos» se arma cada vez de lo que hay (`conLoEscrito`), nunca se guarda al abrirla
- ¿SIGUEN DE VACACIONES? (`src/vacacionesQueSiguen.js`): se pregunta una vez por todos, no se pone solo
- UN ABONO ESCRITO Y SIN PONER NO ES UN ABONO (`abonoPorPoner`); «Pagar a todos» dice lo que debe cada quien y en qué quedó

### Costo directo y completo, resultado, ciclos, reportes, maquinaria, caja, banco y varios RFC → `docs/reglas/costos.md`
- `src/socios.js` varios RFC, una sola empresa. El eje del sistema.…
- `src/vigilancia.js` que el dueño se entere a tiempo.…
- `src/vehiculos.js` `costoDeVehiculos` (historial) y `repartirVehiculos` (a qué …
- `src/indirectos.js`: costo DIRECTO y costo COMPLETO.
- `src/cierreMes.js` `costoDelMes` (por parcela: directo, indirecto, completo; lo…
- `src/conciliacion.js` `conciliarMes`, en Reportes → Cierre de mes): por persona y …
- `src/resultado.js`: RESULTADO, INVENTARIO y FLUJO son tres cifras.
- Maquinaria: cuota APLICADA contra costo REAL, nunca sumados
- `src/equipos.js`: CADA MÁQUINA, SU CENTRO DE COSTO .
- `src/escenario.test.js` un mes completo de punta a punta (compra, recepción, consumo…
- Lo que no tiene parcela también entra al cierre de mes
- Gastos generales en el cierre de mes
- `src/ciclos.js`: el cultivo de una parcela DEPENDE DE LA FECHA.
- Un gasto de «insumos» no es siempre una compra para el almacén
- `src/caja.js`: NO TODA SALIDA DE CAJA CHICA ES GASTO .
- Maquinaria
- LA CIFRA DEL INICIO DICE DE CUÁNDO ES; «esta semana» y «7 días» son los mismos días en todas las pantallas (`src/periodos.js`)
- De la raya se enseña el NOMBRE de la actividad, no su clave
- `src/cicloAgricola.js`: EL AJO POR CICLO .
- UN CULTIVO, UN SOLO NOMBRE (`nombreParejo`): «Tomate rojo» del catálogo se lee Jitomate en todas las pantallas; lo guardado no cambia
- `src/ciclosDelRancho.js`: TODO SEPARADO POR CICLO .
- `src/reportesPdf.js` + `<HojaPdf>`/`<BotonPdf>` (piezas.jsx): LOS REPORTES EN PDF CON EL FORMATO DE AGROSELECTOS .
- Un abono a un crédito no se borra
- `src/semillaPropia.js`: la semilla apartada de la cosecha es un solo hecho; y lo usado antes de saber su precio le cuesta a su ciclo cuando se sabe
- `src/disenador.js`: EL DISEÑADOR DE REPORTES
- `src/analisis.js` + Reportes → «Para decidir» (`pantallas/ParaDecidir.jsx`; Luis, 19 dic: costo real por hectárea, rentabi…
- UN TRABAJO SUELTO NO TRAE SUS HECTÁREAS (`PARTE_SUELTA`)
- Una venta cobrada en especie o «contra deuda» no es dinero que entra
- Recorridos de auditoría: `auditoria_pagos` (40), `auditoria_almacen` (45), `auditoria_se
- INTEGRIDAD HISTÓRICA DE LOS COSTOS .
- Cada cobro de un embarque es un hecho propio
- Varios RFC, una sola empresa — el eje
- El estado de cuenta del banco se valida solo
- El horómetro y el diésel ya se capturaban
- LA COHERENCIA: CADA HECHO CUENTA EN TODOS LADOS Y UNA SOLA VEZ (`src/dineroMovido.js`, `src/cuentas.js`, `src/coherencia.test.js`)
- LO QUE SE DEBE Y LO FIADO (`src/deudas.js`): qué dieron no es cómo se paga; lo fiado no sale del flujo dos veces
- LO QUE ES EL MISMO HECHO SE CORRIGE Y SE CANCELA EN TODAS SUS PANTALLAS (`src/suOtraMitad.js`); un abono dice con qué se pagó
- LO QUE FALTA COBRAR (`loQueFaltaCobrar`), LAS CIFRAS DEL INICIO (`cifrasDelInicio`) Y LOS MISMOS DÍAS DEL AÑO PASADO (`mismosDias`): una sola cuenta
- EL IVA DE LAS FACTURAS LO DECIDE EL RANCHO, UNA VEZ (`src/ivaDeFacturas.js`, regla `iva_facturas`): cambia el costo en todas las cuentas; el dinero, no
- UN SOLO MOTOR POR CICLO: `src/porCiclo.js`
- `src/bodegaYRancho.js`: lo que la bodega le tomó, le entregó y le debe al rancho
- CUÁNDO SE SEMBRÓ (`sembradoEl`) no es cuándo se empezó a trabajar la tierra (`fechaSiembra` de lo que salió de la raya)
- LO QUE SE GENERA CADA DÍA VA EN SU SEMANA (`enSusSemanas`); POR HECTÁREA ES POR LO QUE SE SEMBRÓ (`hectareasDe`, `src/rendimiento.js`); EL 1 DE ENERO

### Almacén, compras y costo promedio → `docs/reglas/almacen.md`
- `src/almacen.js` vales de salida, mermas con causa y conteo a ciegas.…
- `src/movimientos.js` en pantalla: «Entregas del almacén» y «Conteo y mermas»): **…
- El costo promedio también se calcula
- `src/compras.js` + recepción en `movimientos.js`: una compra, un camino.
- Compras a medias
- LA PUERTA DEL CONTADOR .
- Una compra entra al almacén como MOVIMIENTO, nunca escribiendo la existencia
- La misma compra no sale dos veces del flujo
- LO QUE ENTRA DE UN PAPEL CUESTA LO QUE SE PAGÓ POR ÉL, con su IVA y su descuento (`costosDelPapel`); un total escrito con coma vale lo que dice
- Lo aplicado con producto del almacén sale en «Insumos consumidos»
- Usar lo del almacén no es dinero que sale
- Una merma o un faltante vale lo del día en que pasó
- El almacén: el vale no bloquea, y el conteo es a ciegas

### Importar documentos, rayas, listas de nómina, SAT y leer papeles → `docs/reglas/importar.md`
- `src/lectura.js` + **`src/maquinaria.js`** + **`src/banco.js`**: leer papeles…
- `src/importacion.js` + `src/importador.js` en pantalla: «Importar documentos», página `importar`): much…
- La IA en la importación
- `src/claves.js`: las claves de las rayas
- El Excel de 2024 NO es el modelo .
- `src/excelRayas.js` + referencias históricas
- Trazabilidad del histórico de rayas (decidido por Luis, 21 nov)
- DE LA RAYA AL COSTO .
- `src/bitacoraNomina.js`: LA «BITÁCORA DE ACTIVIDADES PARA NÓMINA» .
- LA DISPERSIÓN QUE NO VIENE EN LA RAYA .
- `src/listaNomina.js` + `pantallas/ListaDeNomina.jsx`: LA LISTA DE NÓMINA FIRMADA .
- METER TODO DE UN TOQUE .
- Una clave mal escrita en la raya se lee por la semana de esa persona
- `src/lectorPapeles.js` la cascada de verdad (toca cámara, códigos y red). Ver más a…
- `src/textoDeRaya.js`: LO ESCRITO A MANO EN LA RAYA .
- «Sueldo» a secas no es sueldo por día
- SUBIR OTRA VEZ LA BITÁCORA NO DUPLICA SEMANAS; QUÉ DEL HISTÓRICO CUENTA (`src/historicoLotes.js`)
- LA MISMA SEMANA EN LA RAYA Y EN LA BITÁCORA CUENTA UNA VEZ; UN LUGAR CON NÚMERO SE LEE CON SU NÚMERO (Naranjo 2)
- `src/quienEsEnLaRaya.js`: ¿QUIÉN ES CADA PERSONA DE LA RAYA?
- `src/trabajoDeRaya.js`: ¿DÓNDE TRABAJARON? — una cuadrilla o quien cobró sin sus días escritos
- LOS CICLOS DE LA RAYA LLEGAN AL CALENDARIO SIN PARTIRSE NI ESCOGERSE (`cultivoDelCiclo`, `juntarTramos`)
- Leer papeles: de gratis a caro
- Un papel entra por donde sea, y siempre se valida igual
- EL XML DE UNA FACTURA ENTRA POR TRES PUERTAS Y ES LA MISMA FACTURA (`lecturaDeCfdi`, `porQueNoEsCompra`, `loQueDiceLaFactura`)

### Mensajes, el asistente, avisos, voz e inteligencia artificial → `docs/reglas/mensajes.md`
- UNA SOLA OPERACIÓN, VARIAS PUERTAS .
- LO QUE SE CUENTA, CADA COSA POR LO QUE ES Y CON SU DÍA (`loQueSiEs`, `diaDeLoDicho`, `hechosDeCompra`, `horasDichas`, `POR_CONECTAR`): lo que entra no es gasto, «2 llantas a 3000» no son $2, y lo que no se registra hablando se dice
- LO QUE SE CONFIRMA TIENE QUE CONTAR (`src/loContadoCuenta.test.js`): el trabajo, a nombre de quien trabajó; la cosecha, en la de su parcela; lo de caja chica, de la caja
- Lo dicho se guarda con la forma que lee su pantalla
- Lo dicho de una máquina dada de alta va a su cuenta
- `src/mensajeria.js`: MENSAJERÍA INSTITUCIONAL .
- La conversación abierta es una pantalla de mensajería
- «Dile a la app» YA NO EXISTE como pantalla: es la conversación con AgroGestión dentro de Mensajes .
- IA: HÍBRIDO Y CON TOPE .
- La conversación continúa
- `src/whatsapp.js` + `supabase/functions/whatsapp-entrada/` + `supabase/pendientes/whatsapp-entrada.sql`: WhatsApp PREPARAD…
- ENVIADO · RECIBIDO · LEÍDO en Mensajes .
- LOS MENSAJES LLEGAN EN SEGUNDOS .
- UNA RESPUESTA CORTA AL ASISTENTE
- LA NOTA DE VOZ A TEXTO, EN EL TELÉFONO
- Avisos a una hora
- Una aplicación DICHA al asistente
- `src/entender.js` + `src/entenderRed.js` + `supabase/functions/entender-mensaje/`: PEDIRLE A LA IA QUE ENTIENDA UN MENSAJE
- `src/consultas.js`: PREGUNTARLE AL RANCHO; se contesta de lo que se preguntó y de sus fechas (`src/deQueSePregunta.js`; dichas como sea, `src/fechasClaras.js`), nunca con lo de todo el rancho; lo de una sola persona, `src/deUnaPersona.js`; lo sembrado y cuándo se hizo un trabajo, `src/deLoSembrado.js`; un ciclo por su nombre («ajo 2025-2026»), `src/deQueCiclo.js`; lo del sábado (a quién le falta, cuánto en efectivo, qué falta por registrar), `src/deLaRaya.js`; si alcanza y cuánto dinero hay, `src/siAlcanza.js`
- LA FACTURA EN LA CONVERSACIÓN .
- LO QUE CLAUDE LE DA A LUIS PARA METER (`src/paquete.js`; `docs/PAQUETES.md` dice cómo se hace uno)

### Mapa, satélite, visitas, riego, nutrición, aplicaciones, clima, salidas y ganado → `docs/reglas/campo.md`
- `src/ganado.js` el padrón, la báscula, la jeringa y los potreros.…
- `src/mapa.js` + `src/Mapa.jsx`: el mapa del rancho
- Satélite para ANÁLISIS
- LA VARITA DEL MAPA .
- EL RECORRIDO DE PARCELAS .
- `src/climaInicio.js` + `<ClimaDelInicio>` (piezas.jsx): EL CLIMA EN EL INICIO
- `src/antesDeAplicar.js`: REVISAR ANTES DE APLICAR
- `src/salidas.js` + pantalla «Salida por báscula» (página `salidas`, familia Cosechas): DE CUALQUIER CULTIVO
- `src/hojaDeEnvios.js`: LOS ENVÍOS DE UNA COSECHA, DE UN EXCEL .
- `src/trazabilidad.js` la etiqueta de la estiba lleva QR (`textoDeEstiba`); en Esti…
- Rendimiento por parcela también lee la báscula
- `src/riego.js` + pantalla «Riego» (página `riego`, familia Parcelas): EL RIEGO CON SUS POZOS
- `src/nutricion.js` + pantalla «Nutrición» (página `nutricion`, familia Captura de campo; administración y agrónomo captura…
- `src/mezcla.js`: LA MEZCLA POR TANQUE
- El clima de cada aplicación
- `src/ordenExcel.js`: LA ORDEN SEMANAL DE EXCEL
- `src/pesticidasExcel.js` de la hoja de pesticidas por el riego sólo sale el CATÁLOGO …
- Micronutrientes
- `src/climaHistorico.js`: EL CLIMA DE ENTONCES
- `src/rutina.js`: EL RECORRIDO DE RUTINA .
- `src/expediente.js` + `src/expedienteRed.js` + `supabase/functions/opinion-agronomica/`: EL EXPEDIENTE DE LA SEMANA Y LO Q…
- `src/capasMapa.js`: LAS CAPAS DEL MAPA .
- `src/mapaResultados.js` + `src/MapaResultados.jsx`: LOS RESULTADOS Y TODO LO DE CADA PARCELA, EN EL MAPA .
- `src/visitas.js` + pantalla «Visitas» (página `visitas`): EL SATÉLITE SEÑALA, LA GENTE TOMA FOTOS, FITO DECIDE.
- El ganado

### Corrida de ajo, estibas y el punto de venta → `docs/reglas/bodega.md`
- `src/facturasBodega.js` + `FacturasBodega.jsx`: PEDIR FACTURA DESDE LOS TICKETS .
- `src/nominaBodega.js` + `NominaBodega.jsx`: LA NÓMINA SENCILLA DE LA BODEGA .
- Lo que hacía el programa anterior y faltaba
- A QUIÉN SE LE VENDE .
- `src/respaldoPos.js` + `PasarDelPos.jsx`: PASAR LOS DATOS DEL PROGRAMA ANTERIOR DE LA BODEGA .
- `src/reporteCaja.js` + «Caja de la bodega» (página `caja-bodega`)
- La corrida en vivo se guarda en el teléfono
- `src/bodega.js` + «Punto de venta» (página `pos`, familia Ventas de ajo; `docs/POS.md`): EL PUNTO DE VENTA DE LA BODEGA, E…
- `src/reporteBodega.js` + `pantallas/ReporteBodega.jsx`: EL REPORTE COMPLETO DE LA BODEGA .
- `src/reporteMensualBodega.js` + `pantallas/LibrosDeExcel.jsx`: LOS LIBROS DE EXCEL DE CADA MES .
- `src/historiaBodega.js`: LA BODEGA MES POR MES, UNA SOLA SERIE; cada producto con un solo nombre, venga del libro o del programa (`src/productosDeBodega.js`)
- PASAR UN RESPALDO MÁS NUEVO PONE AL DÍA LO DE ANTES .
- El Resumen de la bodega como el del programa anterior
- Crédito sin límites ni plazos
- Valuación del inventario (`src/valuacionBodega.js`, Luis, 15 dic)
- El papel de la bodega lleva el logo
- El punto de venta, etapa 3 .
- El punto de venta, etapa 5 .
- Trazabilidad (el corazón del sistema)
- Corrida de ajo — el módulo crítico

### Menú, inicio, tutoriales, facilidad de captura, teléfono angosto, impresos y gráficas → `docs/reglas/pantallas.md`
- UNA FECHA SE DICE IGUAL EN TODA LA APP: «24 dic 2026», nunca «2026-12-24» (`fechaDicha`, `periodoCorto`, `fechaCompleta`); el dinero de un aviso lleva su signo (`fmt`)
- Últimas actividades del inicio
- `src/porExplicar.js` `<LoQueFaltaExplicar>`, tarjeta `explicar` del inicio del ad…
- `src/tutoriales.js` + `<TutorialDePantalla>`: TUTORIALES .
- LO QUE CONTESTA UN BOTÓN SE TIENE QUE VER (`useDicho`, piezas.jsx): si su renglón queda fuera de la vista, se dice en el aviso de la app
- `src/avisar.js`: LA APP AVISA Y PREGUNTA DENTRO DE LA APP .
- POR QUÉ FALLÓ, EN PALABRAS (`src/porQue.js`): un aviso nunca enseña `e.message` (hay prueba)
- Las imágenes de las ayudas: UNA POR PASO
- LO QUE VA PEGADO ARRIBA, Y EL TELÉFONO ANGOSTO .
- BARRIDO DE TODAS LAS PANTALLAS EN EL TELÉFONO ANGOSTO .
- La ayuda es un «?» junto al título .
- Qué hacen otros programas agrícolas y qué se trajo de ellos: `docs/OTROS-PROGRAMAS.md`.
- `src/menu.js` encontrar las cosas. Cada pantalla tiene UN nombre y UN grup…
- FAMILIAS DE PANTALLAS : las mismas 67 funciones, menos dispersas.
- MENOS PANTALLAS QUE HACEN LO MISMO .
- Tableta y computadora
- QUE SEA FÁCIL CAPTURAR .
- PARA ARRANCAR .
- EL PRIMER DÍA, SIN PREPARAR NADA .
- LA APP PREGUNTA Y ELLOS SÓLO CONTESTAN .
- LAS TARJETAS DEL INICIO SE QUITAN Y SE VUELVEN A ENCONTRAR .
- `src/instalar.js` + `<InstalarLaApp>` (piezas.jsx): INSTALAR AGROGESTIÓN .
- Documentos imprimibles
- Gráficas

### Lo que quedó pendiente y lo que se resolvió de ello → `docs/reglas/pendiente.md`
- Pendiente

## Datos

- **Estado local**: `localStorage`, en un cajón propio por ESPACIO (un espacio =
  un proyecto de Supabase). Las llaves salen de `LLAVES` en `src/supabase.js`
  (`agro_v8:<espacio>`, `agro_cola_v8:<espacio>`…). **Nunca escribas una llave a
  mano**, y nunca `localStorage.clear()`: en el teléfono vive aparte lo de antes
  (`agro_v7` y su cola), que la app no lee, no sube y no borra.
- **Sincronización**: escribe local + encola a la nube. `TABLAS_NUBE` en `App.jsx`
  y `TABLAS` en `dataApi.js` **deben coincidir siempre**.
- **Columnas**: las tablas de Supabase tienen columnas fijas; todo campo extra
  viaja dentro de la columna JSON `datos`. Por eso se pueden agregar campos nuevos
  sin migración (ej. la ficha de agroquímicos de Fito).
- **55 colecciones que sincronizan** (62 tablas con las de reglas). Si agregas una colección nueva: regístrala en `INITIAL`,
  `TABLAS_NUBE`, `dataApi.TABLAS` y `COLUMNAS_REALES`, **y escribe su SQL**
  en `supabase/` siguiendo el patrón de `17-tabla-config-contpaqi.sql`
  (id/datos/actualizado), pero con las reglas de acceso de la hoja 24
  (`puede()`), no `tiene_perfil()`. La instalas tú (ver "Infraestructura
  propia"); si no, el dato se queda solo en el teléfono.
- `supabase/14-verificar-tablas.sql` comprueba que todas existan. Actualízalo
  cuando agregues una.

## Cierre de la versión 1.0 (21 nov) — lo que quedó y no se rompe

Estado, alcance y veredicto: `docs/ENTREGA-1.0.md`. Guía para operar, respaldo y la prueba de campo: `docs/OPERACION-1.0.md`.
**Funcionalidades nuevas congeladas** hasta que la 1.0 opere: sólo se corrige P0 y P1.

## Cómo verificar tu trabajo

**Cuánto se prueba antes de publicar (Luis, 9 dic: «no podría ser una parte nomás de lo que se mueve, y ya al terminar
una fase hacer completo»).** Tres niveles:

- **Parte corta y se publica** (15–20 min): cambio de apariencia o de una sola pantalla que NO toca dinero, permisos,
  entrada, sincronización ni la base. Es: `npm test`, la compilación, el recorrido de lo que se movió y los generales
  `recorrido`, `menu`, `facilidad`, `entrada`, `entrega`, `sinsenal`, `version` y `pantallas`.
- **Batería completa ANTES de publicar** (`sh pruebas/todo.sh`): todo lo que toque pagos, costos, almacén o cualquier
  cuenta de dinero; permisos o entrada; cómo sube y baja la información; o una hoja de la base. Sin atajo.
- **Batería completa al cerrar la fase** (fin del día o del bloque), sobre lo ya publicado. Si falla: se corrige o se
  regresa el sitio a la versión anterior (el alias de Vercel al despliegue de antes; no toca los datos).
En la duda de en cuál cae un cambio, es de los de batería completa.

Después de **cada** cambio en la app, en este orden:

0. `npm run lint` — el revisor de código: cero errores (un gancho después de un `return`, una llave repetida, un aviso del
   navegador, algo que nadie usa). Compila feliz y truena en la pantalla: así estaba «De la raya al costo» (22 dic).
1. `npm test` — las pruebas de `src/calculos.js`. Corren con el corredor que ya
   trae node; no hay nada que instalar. **Cada arreglo deja una prueba con nombre**,
   en español y en la lengua del rancho (`la_remision_nunca_imprime_100_centavos`,
   no `test_17`): dentro de seis meses ese nombre es lo único que va a explicar
   por qué la prueba existía.
2. `npm run build` — debe decir "✓ built" y transformar **unos 420 módulos** (los de `node-forge` salen en su archivo `forge-*.js`); los
   archivos `pdf-*.js` y `xlsx-*.js` y cada pantalla de `src/pantallas/` deben salir APARTE del principal.
3. Revisa que no haya declaraciones duplicadas a nivel superior ni fragmentos JSX
   desbalanceados.
4. **Levanta la app y ábrela.** El build NO detecta un `ReferenceError`: compila
   feliz y la pantalla truena al abrirse. Ya pasó una vez con el panel del dueño.
   Si tocaste una pantalla, entra a esa pantalla.

## Cosas que se han roto antes

- **PINs de dirección**: el login validaba contra config local, pero la nube solo
  se baja después de iniciar sesión — huevo y gallina. Ahora baja
  `config_seguridad` fresca antes de validar. Patrón reusable: cualquier dato que
  controle el acceso hay que traerlo antes de la puerta, no después.
- **Iconos**: un fallback mostraba emojis "hasta que cargue la fuente", pero el
  navegador solo descarga una fuente si algo la está usando → nunca cargaba. Por
  eso ahora la fuente es local y se fuerza con `document.fonts.load()`.
- **Modo revoltura**: el limpio se registraba solo al *seleccionar* tarima, y en
  revoltura no se selecciona ninguna → el panel en vivo nunca aparecía. Ahora el
  limpio entra cuando la tarima entra al pool.
- **Zona horaria**: Supabase guarda en UTC. Zacatecas es UTC−6. Un timestamp de
  "4:30" es 10:30 de la mañana local. Ha causado falsas alarmas. **Para decidir qué
  día o qué mes es, usa `fechaLocal`/`mesLocal`/`sumarDias` de `calculos.js`; para
  guardar una marca de tiempo, UTC.** Nunca `toISOString()` para sacar un día: el
  panel del dueño cambiaba de mes a las 6 de la tarde y el resumen semanal encogía
  de 7 a 6 días, por eso mismo.
- **El empate lo ganaba la nube**: al sincronizar, lo local no llevaba marca de
  tiempo y la nube sí, así que una corrección hecha sin señal desaparecía de la
  pantalla al volver el internet. Ahora `add`/`upd` estampan `_actualizado` y en
  un empate gana lo local (`ganaAlSincronizar`). El dato nunca se había perdido
  —la cola lo guardaba— pero la persona veía que su corrección se borró sola, que
  es peor.
- **Un UPDATE sin WHERE truena en la base real y no en las pruebas**: Supabase
  le carga a las cuentas de la app una regla (`safeupdate`) que rechaza todo
  `UPDATE`/`DELETE` sin `WHERE`, también dentro de una función. La base de
  pruebas no la trae. Al primer superadministrador no lo dejó entrar con su
  código de arranque. Toda sentencia dice cuál renglón (`where id = 'unico'`),
  y `src/hojasSql.test.js` lo vigila.
- **Un recorrido que falla «a veces»** (5 dic, `auditoria_identidad`, con la máquina cargada): con la hora DETENIDA
  (`clock.pause_at`) los reintentos de la librería de la base no corren. Si la nube de imitación se cae a media
  renovación de sesión, la bajada del teléfono termina hasta soltar el reloj y cambia el orden de lo que la prueba
  espera. Antes de tirar la nube, deja que los teléfonos terminen lo que traían. Era de la prueba, no de la app; se
  reprodujo tirando la nube en el mismo instante del brinco de hora. Una falla que no se repite se explica, no se ignora.
- **Un dato que falta no es un cero**: `leerTodo()` convertía en lista vacía toda
  tabla que fallara al bajar, y la utilidad salía igual de verde. Ahora devuelve
  `_fallas` y `_topes` y la app lo dice en una banda arriba.

## Para qué existe este sistema

No es contabilidad ni es fiscal. Es **control interno en un negocio familiar**:
que no se pierda dinero, que nadie mueva algo sin dejar rastro, y que el dueño
se entere **a tiempo**. En una familia el activo real es la confianza, así que
el trabajo del sistema es que todos vean los mismos números sin tener que
creerle a nadie — y **nunca decidir por la persona**.

De ahí salen las tres de `src/vigilancia.js`:

- **¿Alcanza para el sábado?** Una palabra: *alcanza*, *falta*, o **NO SÉ TU
  SALDO** — con la letra chica pegada: de dónde salió cada saldo y de qué fecha
  es. Si falta el saldo de una bolsa, si el que hay tiene más de 15 días, o si no
  hay ninguna bolsa registrada, **no contesta "alcanza"**. Un saldo de hace dos
  meses sigue siendo mejor que ninguno, pero no se disfraza de actual. Y nunca
  dice "no compres".
- **Lo que dejó de aparecer.** La métrica que importa no es "falló", es "NO
  APARECIÓ": una captura que truena se ve sola, la que dejó de hacerse no. El
  tractor que lleva 24 días sin reportar sale aquí. **No supone por qué** —puede
  estar descompuesto, prestado, o alguien dejó de anotar—, sólo dice cuántos días
  lleva. Y "nunca se ha capturado" va aparte de "dejó de aparecer": son problemas
  distintos.
- **Contra el mismo mes del año pasado**, no contra el mes pasado. Un rancho es
  estacional: en agosto siempre cae. Comparar contra julio produce alarmas falsas,
  y **las alarmas falsas enseñan a ignorar las alarmas**. Si no hay datos del año
  pasado, no se compara contra el mes pasado como premio de consolación: se dice
  que todavía no hay con qué comparar.

## Nada de dinero se borra

Ingresos, egresos, préstamos, caja chica y créditos **no tienen botón de borrar**:
se **cancelan**, con motivo obligatorio y con quién. El registro se queda tachado
y visible, y deja de contar en los totales.

Por qué: en una familia donde nadie desconfía de nadie, borrar parece cómodo hasta
el día en que hay que reconstruir un mes y la mitad de los renglones ya no existe.
Un abono de $30,000 borrado "porque estaba mal capturado" y el proveedor que cobra
otra vez: sin el registro no hay forma de probar el primer pago.

Cómo está armado:
- `marcarCancelado`, `estaCancelado` y `vivos` en `calculos.js`.
- `cancelar(sec, id, etiqueta)` y `reactivar(sec, id)` en `AppInner`.
- `<BotonCancelar>` reemplaza al bote de basura; `<SelloCancelado>` es el renglón
  que explica quién, cuándo y por qué.
- **Toda suma de dinero pasa por `vivos(...)`.** Si agregas un total nuevo sobre
  ingresos, egresos, préstamos, caja chica o créditos y se te olvida, vas a estar
  contando dinero cancelado. Las LISTAS sí muestran lo cancelado, tachado; los
  TOTALES no lo cuentan.

El dinero se opera en centavos enteros (`sumarDinero`, `multiplicarDinero`,
`repartirDinero`), y `repartirDinero` le da el sobrante a la última parte para que
la suma cuadre exacta. `fmt` enseña centavos sólo cuando los hay: así las pantallas
siguen limpias pero un descuadre de centavos se ve.

## La bitácora es de sólo inserción

`auditoria` **no tiene política de update ni de delete** en Supabase. Sin
política, Postgres las niega: nadie —tampoco el admin— puede modificarla ni
borrarla. Una auditoría que se puede editar no es una auditoría, es una
sugerencia.

Ahí se anota quién canceló, reactivó o borró qué, con el motivo y con una copia
de lo que decía el registro (sin la foto, que ya vive en el registro mismo). Se
escribe con `anotarEnBitacora`, y se ve en la pantalla **Bitácora** — porque una
bitácora que nadie puede leer tampoco sirve.

Y el SQL 22 **quita el permiso de borrado** en las tablas de dinero (ingresos,
egresos, préstamos, caja chica, créditos, estados de cuenta). La app ya no las
borraba, pero eso sólo tapaba la puerta de la app; ésta cierra la de abajo. Las
demás tablas se dejan como estaban a propósito: borrar un catálogo mal capturado
es normal y no esconde nada.

## Infraestructura propia y plan gratuito

**Dónde vive (desde el 19 nov 2026):** Supabase, organización "AgroGestion",
proyecto `cidgbfddrzoilvkqhszg` — es PRODUCCIÓN y es el único: no hay proyecto
de pruebas. Vercel, proyecto `agrogestion-operacion` →
https://agrogestion-operacion.vercel.app, publicado desde `produccion/base-vigente`
(el proyecto de Vercel "agrogestion" y app.agroselectos.com son lo viejo: no se
tocan sin que Luis lo diga). Reglas de ahí:

- **Nunca dejes datos de prueba en el proyecto real.** Para probar con sesión,
  un bloque `do $$ … raise exception … $$` que se deshace solo; para pantallas,
  la nube de mentira de `pruebas/*_navegador.py`.
- Una hoja nueva se instala con `apply_migration` y va también a
  `supabase/orden.json`. Después: `get_advisors` y `pruebas/real_sin_sesion.py`.
  **Instalar le pide a Luis una confirmación en la conversación, que se cierra sola a los tres minutos y medio** (5 dic:
  se cerró dos veces sin respuesta). Se le AVISA antes y se manda cuando él está presente; nunca se le da la vuelta por
  otro camino. Lo que cambia permisos se comprueba además en la base de verdad con una prueba que se deshace sola, como
  si fuera la cuenta de ese perfil (así se comprobó la hoja 60).
- Las cuentas se dan de alta desde la app (hoja 32: invitación por correo; el
  código de arranque es de un solo uso y sólo para el primer superadministrador). Nunca crees cuentas por SQL ni manejes contraseñas de nadie.
- La pantalla **Arranque** (Admin) lleva cuentas, conteo inicial, saldos
  iniciales y la fecha de inicio.

AgroGestión vive en su propio proyecto de Supabase (plan gratuito: 500 MB de
base, 1 GB de archivos), separado de ATALAYA y del despacho. `docs/RUTA.md` es
el plan y el estado. La base se arma desde cero con `supabase/orden.json`.

- **Una foto o un PDF nunca va dentro de un registro.** `add`/`upd` los sacan
  solos (`sacarArchivos`), los guardan en el teléfono (IndexedDB) y suben al
  almacén privado `comprobantes`; el registro lleva `archivo:<huella>.jpg`.
  Para enseñarla, `<Foto src=…/>` — **nunca `<img>` con un campo guardado**.
  Para mandarla a leer, `contenidoDeArchivo()`.
- **Borrar deja lápida** (`borrar_registro`, hoja 30). No hay borrado directo en
  ninguna tabla. La mezcla con la nube vive en `src/sincroniza.js`.
- **La gente de campo sube por la cuenta de su encargado** (teléfono ligado,
  `LLAVES.campo`). Nunca una cuenta técnica compartida, y nunca se liga la
  cuenta de un superadministrador.
- **La IA se llama una vez por documento** (por huella) y con tope mensual
  (`limites`, `uso_ia`). `uso_ia` sólo la escribe la función del servidor.
- **El medidor** (`consumo()`, `estadoDeConsumo`) nunca dice "bien" si no pudo
  medir.
- `sh pruebas/todo.sh` corre todo. `src/nombres.test.js` revisa que ningún
  nombre se use sin importar: la compilación no lo detecta y ya tronó dos veces.
- Si agregas una tabla: además de lo de siempre, va en `supabase/orden.json` y
  con sus renglones en `permisos_rol`.

## Permisos: la pantalla no es la puerta

Lo que una pantalla esconde no está protegido: cualquiera con la llave pública
puede llamar directo a la base. Los permisos de verdad viven en
`supabase/24-permisos-por-rol.sql` (tabla `permisos_rol` + `puede()`), y se
prueban atacando una base aislada: `npm run test:base`. Reglas que no se rompen:
nadie se da perfil ni se asciende solo; el dinero no se borra y la bitácora no
se toca **ni siendo superadministrador**; nunca queda el rancho sin
superadministrador. Si agregas una tabla, agrégale sus renglones en
`permisos_rol` — lo que no está ahí, está negado. `pruebas/recorrido_navegador.py`
abre todas las pantallas de todos los roles (corre contra `npx vite`).
No se congelan sueldos viejos con el valor de hoy: `sueldoVigente` dice de dónde
salió cada sueldo y marca lo estimado.

## Secretos

Nunca pongas credenciales en el código ni las pidas por chat. El cliente sólo lee
`VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`, públicas por diseño. **Toda variable
`VITE_*` acaba en el JavaScript público**: jamás una contraseña ahí
(`src/secretos.test.js` lo vigila). Tampoco datos personales en `INITIAL`.

## Estado real y por dónde seguir

`docs/TABLERO.md` es la fuente de verdad del avance. Antes de cambiar acceso,
sesión o sincronización lee `docs/auditoria/02-CONTENCION-P0.md`. Las reglas de
quién entra viven en `src/acceso.js` (puro, probado). Nada se publica sin
autorización de Luis. Luis y Migue entran como superadministradores, cada uno con su cuenta. El PUESTO de Migue
es administrador del rancho (Luis, 24 nov): la administración del rancho (pagos, préstamos, cierres de semana) la
comparten; lo contable y el desarrollo de la app los lleva Luis. La app no tiene un perfil intermedio de
«administrador» que se pueda invitar (`invitaciones` no acepta `admin` y `es_admin()` es `es_superadmin()`).

**EL REPORTE DE LA SEMANA SE CORTA, Y EL SIGUIENTE EMPIEZA AHÍ (Luis, 5 dic; `docs/REPORTES.md`).** Luis le entrega
a Migue un reporte de lo hecho en AgroGestión, los sábados o cuando lo pide. Es un documento de Claude, no un archivo
de aquí. Cada reporte cierra con un corte de dos marcas: un commit (lo construido) y una hora (la base de producción).
**El siguiente sale de lo que hay después del último corte**: no repite lo de antes, y a un reporte ya cortado no se le
agrega nada. En esa hoja están los cortes, cómo sacar lo nuevo (git, `docs/ESTADO.json`, y el uso en el rancho con
consultas que sólo cuentan) y cómo se escribe: todo y por tema, sin fechas en el cuerpo, sin lo que le falta a Luis,
y abriendo con lo que le sirvió al rancho en cuanto haya uso.


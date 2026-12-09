# Qué hacen otros programas agrícolas y qué se trajo a AgroGestión

Revisión del 9 de diciembre de 2026, a petición de Luis («busca otros softwares agrícolas y cópiales»). Se revisaron
las páginas públicas de Croptracker, Farmbrite, Agroptima, AGRIVI y Hortau (el que mencionó Fito). No se probó ninguno
por dentro: es lo que cada uno dice que hace.

## Lo que ya teníamos igual o mejor

| Lo que ellos ofrecen | Quién | En AgroGestión |
|---|---|---|
| Registro de aplicaciones con tiempos de reentrada y de cosecha | Croptracker, Agroptima | Aplicaciones, con aviso a quien entra y a quien manda |
| Reloj checador en un aparato compartido, pago por día y por tarea | Croptracker | Checador, Equipos de trabajo, Cuadrillas |
| Costos por parcela y por cultivo, presupuesto contra lo real | AGRIVI, Agroptima (módulo aparte, de paga) | Finanzas, Cierre de mes, Resultado por cultivo |
| Trazabilidad del empaque hasta la parcela | Croptracker, AGRIVI | Estibas con QR hasta el ciclo y sus aplicaciones |
| Mapa de parcelas, satélite y clima | AGRIVI, Farmbrite | Mapa, varita, satélite, clima del inicio |
| Almacén con lotes y consumo | Agroptima, Farmbrite | Almacén por movimientos, conteo a ciegas |
| Lectura de tickets con foto | Farmbrite | Papeles (QR, XML, patrón, IA) |
| Recorridos de campo con ubicación | Farmbrite, AGRIVI | Visitas (el satélite señala, la gente toma fotos) |
| Análisis de suelo | Farmbrite | Nutrición → Análisis |
| Trabajar sin señal | AGRIVI, Farmbrite | Sí, desde el primer día |

Lo que ninguno de ellos trae y aquí sí: varios RFC como una sola empresa, la hoja de pagos que se firma, la corrida de
ajo, y que lo que mueve dinero lo autoriza la base con la cuenta de cada quien.

## Lo que se trajo en esta vuelta

| Idea | De dónde | Cómo quedó |
|---|---|---|
| Calculadora de mezcla por tanque | Croptracker | Aplicaciones → «¿Cuánto va en cada tanque?» |
| Guardar el clima de cada día de aplicación, para verlo después | Hortau (lo pidió Fito), Farmbrite | Cada aplicación guarda lo que decía el pronóstico de ese día |
| Plan de fertilización con historial | Agroptima | Nutrición → «Mi bitácora»: se sube el Excel de ciclos pasados |

## Lo que valdría la pena después (no construido)

| Idea | De dónde | Qué haría falta |
|---|---|---|
| Estimado de cosecha antes de cortar | Croptracker | Unos ciclos de rendimiento por parcela ya registrados |
| Alertas de riesgo de plaga o enfermedad por el clima | AGRIVI | Que Fito diga las reglas de cada cultivo (horas de humedad, temperatura) |
| Tareas que se repiten solas (cada lunes, cada 15 días) | Farmbrite | Decidir con Miguel cuáles; hoy las tareas se mandan una por una |
| Punto de equilibrio por cultivo (a qué precio no se pierde) | Farmbrite | Ya hay costo por kilo; falta el precio de venta esperado |
| Reporte para auditoría de inocuidad (bitácoras en el formato que pide el comprador) | Croptracker (GAP) | Saber qué formato piden los clientes del ajo |
| Sensores de humedad del suelo que dicen cuándo regar | Hortau | Es equipo que se compra e instala: decisión de dinero de Luis |
| QR para el cliente final (de dónde viene su ajo) | AGRIVI | Una página pública; hoy el QR es sólo interno |

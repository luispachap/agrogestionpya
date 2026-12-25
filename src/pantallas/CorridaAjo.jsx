// La pantalla «CorridaAjo» y lo que sólo ella usa. Salió de App.jsx TAL CUAL (etapa 3 de docs/PARTIR-APP.md): se baja hasta
// que se abre (src/perezosa.jsx). Lo que comparte con otras pantallas lo trae de ../piezas.jsx.
import { avisar, pedirTexto, preguntar } from "../avisar.js";
import { origenDeLaMesa, calidadPorOrigen, tendenciaDeCalidad, unico, fechaDicha } from "../calculos.js";
import { useState, useEffect, useRef } from "react";
import { LLAVES } from "../supabase";
import { leerCorridaViva, guardarCorridaViva, borrarCorridaViva, quitarDeLaCorrida } from "../corridaViva.js";
import { Ic } from "../icons.jsx";
import { fmtN } from "../calculos";
import { LOGO_AGRO, today, CALIBRES_CORRIDA, CATEGORIAS_APARTE, labelCalibre, GraficaBarras, entradaTerminado, crearEstiba, rastrearOrigen } from "../piezas.jsx";
import { enUso } from "../facilidad.js";

// Línea con puntos: series en el tiempo (ritmo por corte, % de bueno por muestreo).
function GraficaLinea({ puntos, unidad = "", color = "var(--accent)", alto = 110, min: minProp, max: maxProp, formato = (v) => fmtN(v) }) {
  const pts = (puntos || []).filter(p => p.y != null && isFinite(p.y)).slice(-10);
  if (pts.length < 2) return null;
  const W = 320, H = alto, padX = 14, padY = 18;
  const ys = pts.map(p => p.y);
  const yMin = minProp != null ? minProp : Math.min(...ys);
  const yMax = maxProp != null ? maxProp : Math.max(...ys);
  const rango = (yMax - yMin) || 1;
  const x = i => padX + (pts.length > 1 ? (i / (pts.length - 1)) : 0) * (W - padX * 2);
  const y = v => H - padY - ((v - yMin) / rango) * (H - padY * 2);
  const path = pts.map((p, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)},${y(p.y).toFixed(1)}`).join(" ");
  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", height: "auto", display: "block" }}>
      <path d={path} fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" opacity="0.9" />
      {pts.map((p, i) => (
        <g key={i}>
          <circle cx={x(i)} cy={y(p.y)} r="3.5" fill={color} />
          <text x={x(i)} y={y(p.y) - 7} textAnchor="middle" fontSize="9.5" fill="#EAF2DC" fontWeight="700">{formato(p.y)}{unidad}</text>
          {p.x != null && <text x={x(i)} y={H - 4} textAnchor="middle" fontSize="8.5" fill="#7A9A60">{p.x}</text>}
        </g>
      ))}
    </svg>
  );
}

/* ════════════ CORRIDA DE AJO (tablero de calibres 5-12 + estibas) ════════════ */
/* Rediseñada para Migue (finanzas). La corrida toma de UNA estiba de limpio a la
   vez. Mientras corren el ajo, van cayendo cajas por calibre (5 al 12). Cada
   calibre tiene su contador con pulsador (+1 / +varias) y su tara pre-pesada.
   Cuando un calibre junta las cajas de una estiba, se cierra: genera folio y
   pide el peso. Cada estiba de calibre hereda la trazabilidad de la estiba de
   limpio de origen, y suma al inventario de terminados. */
function CorridaAjo({ data, add, upd, session, onClose }) {
  const cultivos = [...new Set((data.cultivos || []).map(c => c.nombre))].filter(Boolean);
  const nombreParcela = (pid) => (data.parcelas || []).find(p => p.id === pid)?.nombre || pid;

  // --- Configuración de la corrida ---
  // Lo que se va corriendo hoy se guarda en el teléfono: salir a otra pantalla, recargar o que el teléfono cierre la
  // app ya no borra las cajas contadas (src/corridaViva.js). `viva` es la foto de la corrida de hoy, si la hay.
  const viva = useRef(leerCorridaViva(localStorage, LLAVES.corrida, today())).current;
  const dv = (k, d) => (viva && viva[k] !== undefined ? viva[k] : d);
  const [cultivo, setCultivo] = useState(dv("cultivo", cultivos[0] || "Ajo"));
  const [estibaOrigenId, setEstibaOrigenId] = useState(dv("estibaOrigenId", ""));
  // Pool de tarimas de limpio "en la mesa": Migue selecciona varias disponibles y va
  // tomando de ellas. Al cambiar a media tarima pide confirmación (anti click accidental);
  // si la activa se vacía, queda libre de elegir la siguiente sin confirmar.
  const [poolIds, setPoolIds] = useState(dv("poolIds", [])); // ids de tarimas en la mesa
  const [verPool, setVerPool] = useState(false);
  // Modo revoltura: en vez de elegir UNA tarima, se corre "del pool" y al cerrar
  // calibre las cajas se reparten proporcionalmente entre las tarimas según su saldo.
  // Traza genérica al grupo (pero sigue llegando a parcela), para cuando no hay tiempo.
  const [modoRevoltura, setModoRevoltura] = useState(dv("modoRevoltura", false));
  // Alta rápida de tarima limpiada durante la corrida.
  const [altaRapida, setAltaRapida] = useState(null); // {cajas, parcelaId} | null
  const [nuevaLimpioCajas, setNuevaLimpioCajas] = useState(""); // tarima de limpio sin registrar
  // Configuración recordada de corridas anteriores (taras pre-pesadas y tamaño de estiba):
  // Migue no vuelve a teclear las taras de cada pallet en cada corrida.
  const cfgCorrida = (() => { try { return JSON.parse(localStorage.getItem(LLAVES.corridaCfg) || "{}"); } catch { return {}; } })();
  const [cajasPorEstiba, setCajasPorEstiba] = useState(dv("cajasPorEstiba", parseFloat(cfgCorrida.cajasPorEstiba) || 50));
  const [folioCorrida] = useState(dv("folioCorrida", `COR-${Date.now().toString().slice(-6)}`));
  const [corridaId] = useState(dv("corridaId", `cor${unico()}`));
  const [responsable, setResponsable] = useState(dv("responsable", ""));

  // Estibas de limpio disponibles como origen
  const saldoDe = (e) => (e.saldo != null ? e.saldo : e.cajas);
  const estibasLimpio = (data.estibas || []).filter(e => (e.fase === "limpia" || e.fase === "relimpia") && e.estado === "activa" && saldoDe(e) > 0 && e.cultivo === cultivo);
  // Ordenar: las que tienen más saldo primero (las casi vacías quedan al final).
  estibasLimpio.sort((a, b) => saldoDe(b) - saldoDe(a));
  // El origen se busca en TODAS las estibas: si se agota a media corrida, la
  // trazabilidad de los cierres siguientes no se pierde (solo se avisa).
  const estibaOrigen = (data.estibas || []).find(e => e.id === estibaOrigenId);
  const origenAgotado = estibaOrigen && saldoDe(estibaOrigen) <= 0;
  const parcelasOrigen = estibaOrigen ? rastrearOrigen(data, estibaOrigen.id) : [];

  // --- Tablero de calibres: contador en curso por cada calibre ---
  // contador[cal] = cajas que llevan acumuladas (aún no cerradas en estiba)
  const calibresNum = CALIBRES_CORRIDA;
  const [contador, setContador] = useState(() => dv("contador", Object.fromEntries(calibresNum.map(c => [c, 0]))));
  // Rendimiento por TARIMA (tramo): cuánto ha rendido la tarima de limpio actual,
  // por calibre. Al cambiar de tarima se guarda su tramo sin perder el conteo.
  const [rendTramo, setRendTramo] = useState(() => dv("rendTramo", Object.fromEntries(calibresNum.map(c => [c, 0]))));
  // Cajas contadas del origen actual aún no cerradas en estiba.
  const [contadorTramo, setContadorTramo] = useState(() => dv("contadorTramo", Object.fromEntries(calibresNum.map(c => [c, 0]))));
  // Aportes de tarimas anteriores a cajas aún no cerradas: { cal: [{id, codigo, cajas}] }
  const [aportesPrevios, setAportesPrevios] = useState(dv("aportesPrevios", {}));
  // Tramos cerrados (rendimiento histórico de cada tarima ya vaciada en esta corrida)
  const [tramos, setTramos] = useState(dv("tramos", []));
  // tara pre-pesada por calibre (el pallet de cada calibre)
  const [taraCal, setTaraCal] = useState(() => Object.fromEntries(calibresNum.map(c => [c, (cfgCorrida.taraCal || {})[c] || ""])));

  // estibas de calibre ya cerradas en esta corrida: {id, calibre, codigo, cajas, bruto, tara, neto}
  const [estibasCerradas, setEstibasCerradas] = useState(dv("estibasCerradas", []));
  // calibre en proceso de cierre (muestra panel de peso)
  const [cerrando, setCerrando] = useState(null); // {calibre, cajas}
  // Modal de fin de día: pregunta cuántas cajas de LIMPIO (plástico) quedaron en
  // cada tarima usada. El limpio y el calibre son cajas distintas (no 1:1), así
  // que el saldo de limpio NO se deduce del contador de calibre: se cuenta físico.
  const [finDia, setFinDia] = useState(null); // { tarimas: [{id, codigo, saldoActual}], restante: {id: ""} }
  const [pesoBruto, setPesoBruto] = useState("");
  const [etiquetaVer, setEtiquetaVer] = useState(null); // id de estiba cerrada a mostrar

  // ═══════ PANEL UNIFICADO: pestañas dentro del módulo Corrida de ajo ═══════
  const [vista, setVista] = useState("corrida"); // corrida | calidad | aparte | admin

  // ── Reloj y cronómetro en vivo ──
  const [ahora, setAhora] = useState(new Date());
  useEffect(() => { const t = setInterval(() => setAhora(new Date()), 30000); return () => clearInterval(t); }, []);
  const minDeHora = s => { const [hh, mm] = String(s).split(":").map(Number); return (hh || 0) * 60 + (mm || 0); };
  const horaDeMin = m => { m = Math.round(m); const hh = Math.floor(m / 60) % 24; const mm = ((m % 60) + 60) % 60; return `${hh}:${String(mm).padStart(2, "0")}`; };
  const horaActual = `${ahora.getHours()}:${String(ahora.getMinutes()).padStart(2, "0")}`;
  const minActual = ahora.getHours() * 60 + ahora.getMinutes();

  // ── Plástico (limpio) que entra a la corrida, con su hora. El primero arranca el reloj. ──
  // Esto es el monitoreo "grueso" de limpio: cuando se acaba una tarima y mueven otra,
  // se registra como un evento. Se alimenta automáticamente al elegir tarimas de origen.
  const [plasticoEventos, setPlasticoEventos] = useState(dv("plasticoEventos", [])); // [{id, hora, cajas, nota, estibaId}]
  // El limpio (plástico) entra a la corrida automáticamente al seleccionar tarimas
  // del pool o por alta rápida — no hay captura manual redundante.
  // Quitar algo de la corrida pide el porqué y deja rastro (`quitados`), que viaja en el reporte del día.
  const [quitados, setQuitados] = useState(dv("quitados", []));
  const quitar = async (tipo, lista, poner, id, pregunta) => {
    const motivo = (await pedirTexto(pregunta));
    if (motivo == null) return;
    const r = quitarDeLaCorrida(lista, id, { tipo, motivo, hora: horaActual, quien: session?.nombre || "" });
    if (!r.ok) { avisar(r.dice); return; }
    poner(r.lista); setQuitados(q => [...q, r.quitado]);
  };
  const borrarPlastico = (id) => quitar("limpio", plasticoEventos, setPlasticoEventos, id, "¿Por qué se quita esta entrada de limpio?");

  // ── Cortes de cartón: lecturas de cuántas cajas de cartón acumuladas hay (para el rate) ──
  const [lecturas, setLecturas] = useState(dv("lecturas", [])); // [{id, hora, total, ritmo}]
  // Ritmo de la corredora que Migue fija (lo ajusta según la calidad del ajo).
  const [ritmoActual, setRitmoActual] = useState(dv("ritmoActual", "medio")); // bajo | medio | alto
  const [pedirCorte, setPedirCorte] = useState(false);   // recordatorio de corte 15 min
  const [sugerirCalidad, setSugerirCalidad] = useState(false); // tras un corte, sugerir muestra
  const registrarCorte = () => {
    const totalActual = calibresNum.reduce((s, c) => s + (contador[c] || 0), 0) + estibasCerradas.reduce((s, e) => s + (e.cajas || 0), 0);
    setLecturas(l => [...l, { id: `lc${unico()}`, hora: horaActual, total: totalActual, ritmo: ritmoActual }]);
    setPedirCorte(false);
    setSugerirCalidad(true); // tras el corte, Migue toma muestra de calidad
  };
  const borrarCorte = (id) => quitar("corte", lecturas, setLecturas, id, "¿Por qué se quita este corte?");

  // ── Conteos FÍSICOS de limpio: el método real de Migue. En cierto momento cuenta
  //    cuántas cajas de limpio quedan y la app recalibra la proporción real. Cada
  //    conteo guarda: cuánto limpio quedaba Y cuánto cartón se había producido hasta
  //    ese momento. Entre dos conteos, la proporción REAL = cartón producido / limpio
  //    consumido (medido, no estimado). ──
  const [conteos, setConteos] = useState(dv("conteos", [])); // [{id, hora, limpioQueda, cartonAcum}]
  const [conteoInput, setConteoInput] = useState("");
  const [pedirConteo, setPedirConteo] = useState(false); // bandera del recordatorio
  const registrarConteoFisico = () => {
    const limpioQueda = parseFloat(conteoInput);
    if (isNaN(limpioQueda) || limpioQueda < 0) { avisar("¿Cuántas cajas de limpio quedan ahora?"); return; }
    const cartonAcum = calibresNum.reduce((s, c) => s + (contador[c] || 0), 0) + estibasCerradas.reduce((s, e) => s + (e.cajas || 0), 0);
    setConteos(cs => [...cs, { id: `cf${unico()}`, hora: horaActual, limpioQueda, cartonAcum }]);
    setConteoInput(""); setPedirConteo(false);
  };
  const borrarConteo = (id) => quitar("conteo", conteos, setConteos, id, "¿Por qué se quita este conteo?");

  // ── Meta del día y recordatorios ──
  const [metaDia, setMetaDia] = useState(dv("metaDia", ""));
  const [avisarCada, setAvisarCada] = useState(dv("avisarCada", "200")); // recordar contar limpio cada N cajas de cartón
  const [minCorte, setMinCorte] = useState(dv("minCorte", "15"));       // recordar tomar corte cada N minutos
  // Cada cambio deja la foto al día. Al terminar la corrida se borra (y `terminada` evita que este efecto la vuelva a guardar).
  const terminada = useRef(false);
  useEffect(() => {
    if (terminada.current) return;
    guardarCorridaViva(localStorage, LLAVES.corrida, { cultivo, estibaOrigenId, poolIds, modoRevoltura, cajasPorEstiba, folioCorrida, corridaId, responsable,
      contador, rendTramo, contadorTramo, aportesPrevios, tramos, estibasCerradas, plasticoEventos, lecturas, ritmoActual, conteos, metaDia, avisarCada, minCorte, quitados }, today());
  }, [cultivo, estibaOrigenId, poolIds, modoRevoltura, cajasPorEstiba, folioCorrida, corridaId, responsable, contador, rendTramo, contadorTramo, aportesPrevios, tramos, estibasCerradas, plasticoEventos, lecturas, ritmoActual, conteos, metaDia, avisarCada, minCorte, quitados]);
  const olvidarViva = () => { terminada.current = true; borrarCorridaViva(localStorage, LLAVES.corrida); };

  // ═══════ CÁLCULOS EN VIVO (recalibrados con conteos físicos reales) ═══════
  const plasticoOrden = [...plasticoEventos].sort((a, b) => minDeHora(a.hora) - minDeHora(b.hora));
  const lecturasOrden = [...lecturas].sort((a, b) => minDeHora(a.hora) - minDeHora(b.hora));
  const conteosOrden = [...conteos].sort((a, b) => minDeHora(a.hora) - minDeHora(b.hora));
  const plasticoTotal = plasticoOrden.reduce((s, e) => s + e.cajas, 0);
  const horaInicio = plasticoOrden.length ? plasticoOrden[0].hora : null;
  // Cartón producido AHORA = lo cerrado en estibas + lo que llevas en el tablero.
  const cartonAhora = calibresNum.reduce((s, c) => s + (contador[c] || 0), 0) + estibasCerradas.reduce((s, e) => s + (e.cajas || 0), 0);
  const ultLectura = lecturasOrden.length ? lecturasOrden[lecturasOrden.length - 1] : null;
  const cartonEnUltCorte = ultLectura ? ultLectura.total : cartonAhora;
  const horaRef = ultLectura ? ultLectura.hora : horaActual;
  const minTrabajados = horaInicio ? Math.max(0, minDeHora(horaRef) - minDeHora(horaInicio)) : 0;
  const rateCarton = minTrabajados > 0 ? cartonEnUltCorte / minTrabajados : 0;
  const plasticoHasta = plasticoOrden.filter(e => minDeHora(e.hora) <= minDeHora(horaRef)).reduce((s, e) => s + e.cajas, 0);
  const ratePlastico = minTrabajados > 0 ? plasticoHasta / minTrabajados : 0;

  // ── PROPORCIÓN: si hay conteo físico, se usa el REAL; si no, se estima. ──
  // El último conteo físico dice: a esa hora quedaban L cajas de limpio y se habían
  // producido C de cartón. El limpio CONSUMIDO hasta ahí = (plástico metido hasta esa
  // hora) − L. La proporción real = C / consumido.
  let propCartonPorPlastico, plasticoDisponible, propEsReal = false;
  if (conteosOrden.length > 0) {
    const ult = conteosOrden[conteosOrden.length - 1];
    const plasticoMetidoHastaConteo = plasticoOrden.filter(e => minDeHora(e.hora) <= minDeHora(ult.hora)).reduce((s, e) => s + e.cajas, 0);
    const consumidoHastaConteo = Math.max(0, plasticoMetidoHastaConteo - ult.limpioQueda);
    propCartonPorPlastico = consumidoHastaConteo > 0 ? ult.cartonAcum / consumidoHastaConteo : 0;
    propEsReal = true;
    // Limpio disponible ahora = lo que quedaba en el último conteo − lo consumido desde
    // entonces (cartón producido desde el conteo / proporción) + lo que se agregó después.
    const cartonDesdeConteo = Math.max(0, cartonAhora - ult.cartonAcum);
    const consumidoDesdeConteo = propCartonPorPlastico > 0 ? cartonDesdeConteo / propCartonPorPlastico : 0;
    const agregadoDesdeConteo = plasticoOrden.filter(e => minDeHora(e.hora) > minDeHora(ult.hora)).reduce((s, e) => s + e.cajas, 0);
    plasticoDisponible = Math.max(0, ult.limpioQueda - consumidoDesdeConteo + agregadoDesdeConteo);
  } else {
    // Sin conteo físico: estimación (menos fiel, se avisa).
    propCartonPorPlastico = plasticoHasta > 0 ? cartonEnUltCorte / plasticoHasta : 0;
    const plasticoConsumido = propCartonPorPlastico > 0 ? cartonAhora / propCartonPorPlastico : 0;
    plasticoDisponible = Math.max(0, plasticoTotal - plasticoConsumido);
  }
  // Salida esperada con el limpio que queda.
  const cartonEsperadoRestante = Math.round(plasticoDisponible * propCartonPorPlastico);
  const cartonEsperadoTotal = cartonAhora + cartonEsperadoRestante;
  // ETA: hora a la que se acaba el limpio.
  const minParaAcabar = ratePlastico > 0 ? plasticoDisponible / ratePlastico : null;
  const horaTermino = minParaAcabar != null ? horaDeMin(minActual + minParaAcabar) : null;
  const meta = parseFloat(metaDia) || 0;

  // Recordatorio automático: cada N cajas de cartón, sugerir contar el limpio.
  // Se activa cuando el cartón cruza un múltiplo de avisarCada desde el último conteo.
  const cadaN = parseFloat(avisarCada) || 0;
  useEffect(() => {
    if (cadaN <= 0 || cartonAhora <= 0) return;
    const cartonUltConteo = conteosOrden.length ? conteosOrden[conteosOrden.length - 1].cartonAcum : 0;
    if (cartonAhora - cartonUltConteo >= cadaN) setPedirConteo(true);
  }, [cartonAhora, cadaN, conteosOrden.length]);

  // Recordatorio de corte cada N minutos (Migue cuenta cartón ~cada 15 min).
  const cadaMin = parseFloat(minCorte) || 0;
  useEffect(() => {
    if (cadaMin <= 0 || !horaInicio) return;
    const minDesdeUltCorte = lecturasOrden.length
      ? minActual - minDeHora(lecturasOrden[lecturasOrden.length - 1].hora)
      : minActual - minDeHora(horaInicio);
    if (minDesdeUltCorte >= cadaMin) setPedirCorte(true);
  }, [minActual, cadaMin, horaInicio, lecturasOrden.length]);
  const faltanMeta = meta > 0 ? Math.max(0, meta - cartonEsperadoTotal) : 0;

  // ═══════ CALIDAD (AQLS) — se ingresa en su pestaña ═══════
  const Q0 = { fecha: today(), hora: "", calibre: "8", totalCabezas: "", bombon: "", d1: "", d2: "", d3mas: "", abierto: "", calavereado: "", hongo: "" };
  const [cal, setCal] = useState(Q0);
  const malosDe = q => ["abierto", "calavereado", "hongo"].reduce((s, k) => s + (parseFloat(q[k]) || 0), 0);
  const pctBueno = q => { const t = parseFloat(q.totalCabezas) || 0; return t > 0 ? (t - malosDe(q)) / t : 0; };
  const guardarCalidad = () => {
    if (!cal.totalCabezas || (parseFloat(cal.totalCabezas) || 0) <= 0) { avisar("Captura el total de cabezas muestreadas"); return; }
    // Sin hora tecleada, la hora es la de ahora; y cuándo se capturó desempata dos muestras del mismo minuto. Sin eso la
    // tendencia comparaba al revés (la muestra vieja contra la nueva).
    // Qué había en la mesa y de qué parcelas venía (Luis, 23 nov): la calidad queda ligada a su origen y al ritmo.
    const enMesa = modoRevoltura ? poolIds : (estibaOrigenId ? [estibaOrigenId] : poolIds);
    add("control_corrida", { id: `cq${unico()}`, tipo: "calidad", corridaFolio: folioCorrida, ...cal, hora: cal.hora || horaActual, capturado: new Date().toISOString(), malos: malosDe(cal), pctBueno: pctBueno(cal), ritmo: ritmoActual,
      origen: origenDeLaMesa({ estibas: data.estibas || [], enMesa, modo: modoRevoltura ? "revoltura" : "preciso" }), registradoPor: { rol: session.role, id: session.id, nombre: session.nombre } });
    avisar(`Muestreo guardado. ${(pctBueno(cal) * 100).toFixed(1)}% de bueno.`);
    setCal({ ...Q0, calibre: cal.calibre });
    setSugerirCalidad(false);
  };
  const muestreos = (data.control_corrida || []).filter(c => c.tipo === "calidad").sort((a, b) => { const k = (m) => m.fecha + String(m.hora || "").replace(/^(\d):/, "0$1:") + (m.capturado || ""); return k(b).localeCompare(k(a)); }).slice(0, 15); // «9:50» va antes de «10:05»
  // Tendencia de calidad: comparar los dos muestreos más recientes (de hoy).
  const muestreosHoy = muestreos.filter(m => m.fecha === today());
  // La tendencia dicha como dato: cómo venía, cómo viene, a qué ritmo y de dónde. Nunca dice qué hacer (la app informa, Migue manda).
  const nombreDeParcela = (id) => (data.parcelas || []).find(p => p.id === id)?.nombre || "parcela que no está en este aparato";
  const tendenciaCalidad = tendenciaDeCalidad(muestreosHoy, { nombreParcela: nombreDeParcela });
  const porOrigen = calidadPorOrigen((data.control_corrida || []).filter(c => c.tipo === "calidad" && !c.cancelado));

  // ═══════ CATEGORÍAS APARTE (Corona, Grano, Deshecho, Pata de perro) → inventario ═══════
  const [aparte, setAparte] = useState({ categoria: CATEGORIAS_APARTE[0], cajas: "", kilos: "", nota: "" });
  const registrarAparte = () => {
    const cajas = parseFloat(aparte.cajas) || 0;
    const kilos = parseFloat(aparte.kilos) || 0;
    if (cajas <= 0 && kilos <= 0) { avisar("Captura cajas o kilos de esta categoría"); return; }
    add("control_corrida", {
      id: `ca${unico()}`, tipo: "aparte", corridaFolio: folioCorrida, fecha: today(),
      categoria: aparte.categoria, cajas, kilos, nota: aparte.nota,
      registradoPor: { rol: session.role, id: session.id, nombre: session.nombre },
    });
    // Corona, grano, deshecho y pata de perro TAMBIÉN SE VENDEN, sin precio fijo (Luis, 23 nov): entran al ajo terminado como
    // un lote más (cultivo + categoría), con sus cajas y kilos, y salen en un embarque o una venta como cualquier calibre; el
    // precio es el de cuando se venden. (Antes entraban al almacén como artículos sin precio; lo que haya ahí se sigue leyendo.)
    entradaTerminado(data, add, upd, { cultivo: cultivo || "Ajo", calibre: aparte.categoria, cajas, kg: kilos, fecha: today(),
      nota: `Corrida ${folioCorrida || ""} · categoría aparte${aparte.nota ? ` · ${aparte.nota}` : ""}`.replace(/\s+/g, " ").trim(), registradoPor: { rol: session.role, id: session.id, nombre: session.nombre } });
    avisar(`${aparte.categoria}: ${cajas ? `${fmtN(cajas)} cajas` : ""}${cajas && kilos ? " · " : ""}${kilos ? `${fmtN(kilos)} kg` : ""} al ajo terminado, para venderse.`);
    setAparte({ categoria: aparte.categoria, cajas: "", kilos: "", nota: "" });
  };
  const registrosAparte = (data.control_corrida || []).filter(c => c.tipo === "aparte").sort((a, b) => (b.fecha || "").localeCompare(a.fecha || "")).slice(0, 15);

  // Guardar la configuración cada vez que cambie
  useEffect(() => {
    try { localStorage.setItem(LLAVES.corridaCfg, JSON.stringify({ cajasPorEstiba, taraCal })); } catch { /* ignorar */ }
  }, [cajasPorEstiba, taraCal]);

  const sumar = (cal, n) => {
    setContador(c => ({ ...c, [cal]: Math.max(0, (c[cal] || 0) + n) }));
    // El tramo solo cuenta cajas atribuibles a la tarima de limpio actual.
    setRendTramo(r => ({ ...r, [cal]: Math.max(0, (r[cal] || 0) + n) }));
    setContadorTramo(c => ({ ...c, [cal]: Math.max(0, (c[cal] || 0) + n) }));
  };

  // Cambiar de tarima de limpio a media corrida: guarda el rendimiento de la
  // tarima que se está soltando (sin perder las cajas ya contadas que aún no
  // cierran estiba: esas "viajan" como aporte previo para repartir trazabilidad).
  const tramoTieneAlgo = calibresNum.some(c => (contadorTramo[c] || 0) > 0 || (rendTramo[c] || 0) > 0);
  // Cerrar la tarima de limpio actual SIN obligar a elegir otra: guarda su
  // rendimiento como tramo y la deja en blanco. Migue decide si sigue o no.
  const cerrarTarimaActual = async () => {
    if (!estibaOrigen || !tramoTieneAlgo) { setEstibaOrigenId(""); return; }
    const resumen = calibresNum.filter(c => (rendTramo[c] || 0) > 0).map(c => `Cal.${c}: ${fmtN(rendTramo[c])}`).join(" · ") || "sin cajas";
    if (!(await preguntar(`Cerrar la tarima ${estibaOrigen.codigo}.\n\nRindió:\n${resumen}\n\nSe guardará su rendimiento. Las cajas que aún no cierran estiba seguirán contando su origen. ¿Confirmar?`))) return;
    setTramos(t => [...t, {
      estibaId: estibaOrigen.id, codigo: estibaOrigen.codigo,
      porCalibre: { ...rendTramo },
      totalCajas: calibresNum.reduce((sm, c) => sm + (rendTramo[c] || 0), 0),
    }]);
    setAportesPrevios(prev => {
      const next = { ...prev };
      calibresNum.forEach(c => {
        const pend = contadorTramo[c] || 0;
        if (pend > 0) next[c] = [...(next[c] || []), { id: estibaOrigen.id, codigo: estibaOrigen.codigo, cajas: pend }];
      });
      return next;
    });
    setRendTramo(Object.fromEntries(calibresNum.map(c => [c, 0])));
    setContadorTramo(Object.fromEntries(calibresNum.map(c => [c, 0])));
    // Deducción automática (3ª forma de conteo): SOLO si la tarima quedó físicamente
    // vacía. Si Migue nada más deja de correr de ella (le quedan cajas), se queda en
    // la mesa con su saldo y no se registra nada.
    const quedoVacia = (await preguntar(`¿La tarima ${estibaOrigen.codigo} quedó completamente VACÍA?\n\nSí = se vació (la app recalibra la proporción sola).\nNo = aún le quedan cajas (sigue en la mesa).`));
    if (quedoVacia) {
      const restoMesa = tarimasPool.filter(e => e.id !== estibaOrigen.id).reduce((sm, e) => sm + saldoDe(e), 0);
      const cartonAcumAhora = calibresNum.reduce((sm, c) => sm + (contador[c] || 0), 0) + estibasCerradas.reduce((sm, e) => sm + (e.cajas || 0), 0);
      setConteos(cs => [...cs, { id: `cf${unico()}`, hora: horaActual, limpioQueda: restoMesa, cartonAcum: cartonAcumAhora, auto: true }]);
      setPoolIds(ids => ids.filter(x => x !== estibaOrigen.id));
      upd("estibas", { ...estibaOrigen, saldo: 0, estado: "consumida" });
    }
    setEstibaOrigenId(""); // queda en blanco: no obliga a poner otra
  };

  const cambiarTarima = async (nuevoId) => {
    if (estibaOrigen && tramoTieneAlgo) {
      const resumen = calibresNum.filter(c => (rendTramo[c] || 0) > 0).map(c => `Cal.${c}: ${fmtN(rendTramo[c])}`).join(" · ") || "sin cajas";
      const ok = (await preguntar(`Vas a cambiar de tarima.\n\nLa tarima ${estibaOrigen.codigo} rindió:\n${resumen}\n\nSe guardará su rendimiento y las cajas que aún no cierran estiba seguirán contando su origen. ¿Continuar?`));
      if (!ok) return false;
      // Guardar el tramo cerrado (rendimiento histórico de esta tarima)
      setTramos(t => [...t, {
        estibaId: estibaOrigen.id, codigo: estibaOrigen.codigo,
        porCalibre: { ...rendTramo },
        totalCajas: calibresNum.reduce((sm, c) => sm + (rendTramo[c] || 0), 0),
      }]);
      // Las cajas contadas y aún no cerradas quedan como aporte previo de esta tarima
      setAportesPrevios(prev => {
        const next = { ...prev };
        calibresNum.forEach(c => {
          const pend = contadorTramo[c] || 0;
          if (pend > 0) next[c] = [...(next[c] || []), { id: estibaOrigen.id, codigo: estibaOrigen.codigo, cajas: pend }];
        });
        return next;
      });
      // Reiniciar el tramo para la nueva tarima
      setRendTramo(Object.fromEntries(calibresNum.map(c => [c, 0])));
      setContadorTramo(Object.fromEntries(calibresNum.map(c => [c, 0])));
    }
    setEstibaOrigenId(nuevoId);
    // Alimentar el monitoreo de limpio automáticamente: al tomar una tarima como
    // origen, su saldo entra a la corrida como evento de plástico (si no estaba ya).
    const nuevaEst = (data.estibas || []).find(e => e.id === nuevoId);
    if (nuevaEst && !plasticoEventos.some(ev => ev.estibaId === nuevoId)) {
      setPlasticoEventos(ev => [...ev, { id: `pe${unico()}`, hora: horaActual, cajas: saldoDe(nuevaEst), nota: nuevaEst.codigo, estibaId: nuevoId }]);
    }
    return true;
  };

  // Pool: agregar/quitar tarimas "de la mesa". Las del pool son las que Migue dejó
  // disponibles para ir tomando. El LIMPIO ENTRA A LA CORRIDA cuando la tarima entra
  // a la mesa (evento de plástico con hora) — así el reloj y el panel En Vivo funcionan
  // igual en modo preciso y en revoltura. Al quitarla sin haberla corrido, se retira.
  const toggleEnPool = (id) => {
    const est = (data.estibas || []).find(e => e.id === id);
    setPoolIds(ids => {
      if (ids.includes(id)) {
        // Sale de la mesa: retirar su evento de limpio SOLO si no se ha corrido de ella.
        const seUso = (estibaOrigenId === id) || tramos.some(t => t.estibaId === id);
        if (!seUso) setPlasticoEventos(ev => ev.filter(e => e.estibaId !== id));
        return ids.filter(x => x !== id);
      }
      // Entra a la mesa: registrar su limpio como evento (si no existía ya).
      if (est) {
        setPlasticoEventos(ev => ev.some(e => e.estibaId === id) ? ev
          : [...ev, { id: `pe${unico()}`, hora: horaActual, cajas: saldoDe(est), nota: est.codigo, estibaId: id }]);
      }
      return [...ids, id];
    });
  };
  // Tarimas del pool con su saldo (las que siguen activas y con cajas).
  const tarimasPool = poolIds
    .map(id => (data.estibas || []).find(e => e.id === id))
    .filter(e => e && e.estado === "activa");

  // Guardar/actualizar el registro de la corrida. Se reconstruye desde el estado
  // local, así el reporte del día siempre está completo aunque queden estibas
  // de calibre a medio llenar al terminar el día (el saldo de la tarima se ajusta).
  const guardarCorrida = (extra = {}) => {
    const cerradas = extra.estibas || estibasCerradas;
    upd("corridas", {
      id: corridaId, folio: folioCorrida, fecha: today(), cultivo,
      estibaOrigenId: estibaOrigen ? estibaOrigen.id : "",
      estibaOrigenCodigo: estibaOrigen ? estibaOrigen.codigo : "",
      parcelasOrigen, responsable, cajasPorEstiba,
      tramos,
      tramoActual: { estibaId: estibaOrigen ? estibaOrigen.id : "", codigo: estibaOrigen ? estibaOrigen.codigo : "", porCalibre: { ...rendTramo } },
      estibas: cerradas,
      totalEstibas: cerradas.length,
      totalCajas: cerradas.reduce((s, e) => s + e.cajas, 0),
      totalNeto: cerradas.reduce((s, e) => s + e.neto, 0),
      // Cajas contadas sin estiba (ya descontadas del saldo de su tarima al terminar el día).
      cajasSueltas: extra.cajasSueltas || 0,
      // Monitoreo en vivo (para que el análisis del día viaje a la nube):
      plasticoEventos: plasticoOrden, cortes: lecturasOrden, conteosFisicos: conteosOrden, ...(quitados.length ? { quitados } : {}),
      ritmoFinal: ritmoActual, metaDia: parseFloat(metaDia) || 0,
      rateCartonFinal: Number(rateCarton.toFixed(3)), propCartonPorPlasticoFinal: Number(propCartonPorPlastico.toFixed(3)),
      estado: extra.estado || "abierta",
      registradoPor: { rol: session.role, id: session.id, nombre: session.nombre },
    });
  };

  // Terminar la corrida del día: el reporte queda guardado HOY aunque haya
  // calibres a medio contar; esos contadores se guardan para continuar otro día.
  // Abrir el cierre del día: junta las tarimas de limpio que se usaron hoy
  // (la actual + las soltadas en cambios de tarima) para preguntar, una por una,
  // cuántas cajas de LIMPIO quedaron físicamente (o si se vació).
  const terminarCorridaDia = async () => {
    const idsUsadas = new Set();
    if (estibaOrigen) idsUsadas.add(estibaOrigen.id);
    tramos.forEach(t => t.estibaId && idsUsadas.add(t.estibaId));
    Object.values(aportesPrevios).forEach(arr => (arr || []).forEach(ap => ap.id && idsUsadas.add(ap.id)));
    const tarimas = [...idsUsadas].map(id => {
      const e = (data.estibas || []).find(x => x.id === id);
      return e ? { id, codigo: e.codigo, saldoActual: e.saldo != null ? e.saldo : e.cajas, estado: e.estado } : null;
    }).filter(Boolean).filter(t => !(t.estado === "consumida" && t.saldoActual <= 0)); // las ya deducidas como vacías no se preguntan de nuevo
    if (tarimas.length === 0) {
      // No se usó ninguna tarima registrada: solo guardar el reporte del día.
      if (!(await preguntar("¿Terminar la corrida del día? El reporte queda registrado."))) return;
      guardarCorrida({ estado: "terminada" });
      olvidarViva();
      onClose();
      return;
    }
    setFinDia({ tarimas, restante: Object.fromEntries(tarimas.map(t => [t.id, ""])), vaciar: {} });
  };

  // Confirmar el fin de día: ajusta el saldo de cada tarima al conteo físico que
  // capturó Migue (cajas de limpio que quedaron), o a 0 si la marcó como vaciada.
  const confirmarFinDia = () => {
    finDia.tarimas.forEach(t => {
      const tarima = (data.estibas || []).find(e => e.id === t.id);
      if (!tarima) return;
      let nuevoSaldo;
      if (finDia.vaciar[t.id]) nuevoSaldo = 0;
      else {
        const r = finDia.restante[t.id];
        if (r === "" || r == null) return; // sin dato: no se toca esa tarima
        nuevoSaldo = Math.max(0, parseFloat(r) || 0);
      }
      upd("estibas", {
        ...tarima,
        saldo: nuevoSaldo,
        cajas: nuevoSaldo > (tarima.cajas || 0) ? nuevoSaldo : tarima.cajas,
        estado: nuevoSaldo <= 0 ? "consumida" : "activa",
      });
    });
    guardarCorrida({ estado: "terminada" });
    olvidarViva();
    setFinDia(null);
    onClose();
  };

  // Iniciar el cierre de una estiba de un calibre
  const iniciarCierre = (cal) => {
    const cajas = contador[cal] || 0;
    if (cajas <= 0) { avisar("Este calibre no tiene cajas aún"); return; }
    setCerrando({ calibre: cal, cajas });
    setPesoBruto("");
  };

  // Confirmar cierre: genera folio de estiba de calibre, registra peso, suma a inventario
  const confirmarCierre = async () => {
    const cal = cerrando.calibre;
    const cajas = cerrando.cajas;
    const tara = parseFloat(taraCal[cal]) || 0;
    const bruto = parseFloat(pesoBruto) || 0;
    const neto = Math.max(0, bruto - tara);
    // Aviso si se cierran más cajas que el saldo de la estiba de origen (no bloquea)
    if (estibaOrigen && cajas > saldoDe(estibaOrigen)) {
      const seguir = (await preguntar(`La estiba de origen ${estibaOrigen.codigo} solo tiene ${fmtN(saldoDe(estibaOrigen))} cajas disponibles y vas a cerrar ${fmtN(cajas)}. ¿Continuar? (su saldo quedará en 0)`));
      if (!seguir) return;
    }
    // Reparto de trazabilidad MULTI-TARIMA: las cajas de esta estiba pueden venir
    // de tarimas anteriores (aportesPrevios) y de la tarima actual. Se arma el
    // consumo respetando el orden y sin exceder lo contado de cada una.
    const previos = (aportesPrevios[cal] || []);
    const consumosCal = [];
    let sinOrigenCal = 0;
    if (modoRevoltura && tarimasPool.length > 0) {
      // MODO REVOLTURA: repartir las cajas proporcionalmente entre las tarimas del
      // pool según su saldo. Traza genérica al grupo, pero sigue llegando a parcela.
      const saldoTotal = tarimasPool.reduce((sm, e) => sm + saldoDe(e), 0);
      if (saldoTotal > 0) {
        let repartido = 0;
        tarimasPool.forEach((e, i) => {
          const porc = saldoDe(e) / saldoTotal;
          const c = i === tarimasPool.length - 1 ? cajas - repartido : Math.round(cajas * porc);
          if (c > 0) { consumosCal.push({ id: e.id, cajas: c }); repartido += c; }
        });
      } else {
        sinOrigenCal = cajas;
      }
    } else {
      previos.forEach(ap => { if (ap.cajas > 0) consumosCal.push({ id: ap.id, cajas: ap.cajas }); }); // cajas heredadas
      const aportePrevioTotal = previos.reduce((sm, ap) => sm + ap.cajas, 0);
      const deTarimaActual = Math.max(0, cajas - aportePrevioTotal);
      if (estibaOrigen && deTarimaActual > 0) {
        consumosCal.push({ id: estibaOrigen.id, cajas: Math.min(deTarimaActual, saldoDe(estibaOrigen)) });
      }
    }
    // Si aun así no se cubre (tarima actual sin saldo o sin origen), el resto queda sin origen.
    const sumConsumos = consumosCal.reduce((sm, c) => sm + c.cajas, 0);
    sinOrigenCal = sinOrigenCal || Math.max(0, cajas - sumConsumos);
    const nueva = crearEstiba(data, add, upd, {
      fase: "calibre", cajas, cultivo,
      parcelaId: "", siembraId: "",
      consumos: consumosCal, cajasSinOrigen: sinOrigenCal, noDescontar: true,
      nota: `Calibre ${cal} · corrida ${folioCorrida}`,
      registradoPor: { rol: session.role, id: session.id, nombre: session.nombre },
    });
    // Guardar el calibre y peso dentro de la estiba
    upd("estibas", { ...nueva, calibre: cal, pesoBruto: bruto, tara, neto });
    // Sumar al inventario de terminados, con trazabilidad
    const origenTxt = estibaOrigen ? `${estibaOrigen.codigo}${parcelasOrigen.length ? " · " + parcelasOrigen.map(nombreParcela).join(", ") : ""}` : "";
    entradaTerminado(data, add, upd, {
      cultivo, calibre: cal, variedad: "",
      cajas, kg: neto, fecha: today(),
      nota: `Corrida ${folioCorrida} · estiba ${nueva.codigo}${origenTxt ? " · " + origenTxt : ""}`,
      registradoPor: { rol: session.role, id: session.id, nombre: session.nombre },
    });
    const itemCerrado = { id: nueva.id, calibre: cal, codigo: nueva.codigo, cajas, bruto, tara, neto };
    const cerradasNuevo = [...estibasCerradas, itemCerrado];
    setEstibasCerradas(cerradasNuevo);
    guardarCorrida({ estibas: cerradasNuevo });
    // Los aportes previos de este calibre ya se consumieron en esta estiba
    setAportesPrevios(prev => { const next = { ...prev }; delete next[cal]; return next; });
    // El contador del tramo actual de este calibre vuelve a cero (sus cajas ya cerraron)
    setContadorTramo(c => ({ ...c, [cal]: 0 }));
    // Reiniciar el contador de ese calibre (sigue corriendo para la próxima estiba)
    setContador(c => ({ ...c, [cal]: 0 }));
    setCerrando(null); setPesoBruto("");
  };

  const totalCerradas = estibasCerradas.length;
  const totalCajasCerradas = estibasCerradas.reduce((s, e) => s + e.cajas, 0);
  const totalNetoCerrado = estibasCerradas.reduce((s, e) => s + e.neto, 0);

  if (etiquetaVer) {
    const e = (data.estibas || []).find(x => x.id === etiquetaVer);
    const parc = e ? rastrearOrigen(data, e.id).map(nombreParcela) : [];
    return (
      <div>
        <div className="top-bar"><button className="btn-ghost" onClick={() => setEtiquetaVer(null)}>‹</button><h2>Etiqueta de estiba</h2></div>
        <div className="section-pad">
          {e ? (
            <div className="card printable" style={{ background: "#fff", color: "#1a1a1a", textAlign: "center", border: "3px solid #1f3a1e" }}>
              <img src={LOGO_AGRO} alt="Agroselectos" style={{ width: 44, height: 44, objectFit: "contain", margin: "0 auto 4px" }} />
              <div style={{ fontSize: 13, color: "#666", letterSpacing: 1 }}>AGROSELECTOS P&A</div>
              <div style={{ fontSize: 12, color: "#888", marginBottom: 8 }}>{labelCalibre(e.calibre)} · corrida {folioCorrida}</div>
              <div style={{ fontSize: 32, fontWeight: 800, letterSpacing: 2, color: "#1f3a1e", fontFamily: "monospace", margin: "10px 0" }}>{e.codigo}</div>
              <div style={{ fontSize: 15, margin: "10px 0" }}><b>{fmtN(e.cajas)} cajas</b> · {e.cultivo}{e.neto ? ` · ${fmtN(e.neto)} kg neto` : ""}</div>
              <div style={{ fontSize: 12, color: "#666" }}>Fecha: {fechaDicha(e.fecha)}</div>
              {parc.length > 0 && <div style={{ fontSize: 12, color: "#666", marginTop: 6 }}>Origen: {parc.join(", ")}</div>}
            </div>
          ) : <div className="text-muted text-sm">No se encontró la estiba.</div>}
          <div className="gap-row mt-2">
            <button className="btn btn-outline" onClick={() => window.print()}><Ic e="🖨️" /> Imprimir etiqueta</button>
            <button className="btn btn-accent" onClick={() => setEtiquetaVer(null)}>Volver a la corrida</button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div>
      {finDia && (
        <div style={{ position: "fixed", inset: 0, zIndex: 9000, background: "rgba(0,0,0,.75)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}>
          <div className="card" style={{ maxWidth: 460, width: "100%", maxHeight: "90vh", overflowY: "auto", margin: 0 }}>
            <div className="card-title">Terminar corrida del día</div>
            <div className="text-xs text-muted mb-3">
              El reporte de hoy queda guardado. Para cada tarima de limpio que se usó, dime cuántas cajas de limpio quedaron (las de plástico), o márcala como vaciada. Así mañana muestra su saldo real.
            </div>
            {finDia.tarimas.map(t => (
              <div key={t.id} className="card" style={{ background: "rgba(255,255,255,.03)", padding: 12, marginBottom: 8 }}>
                <div className="font-bold text-sm" style={{ fontFamily: "monospace" }}>{t.codigo}</div>
                <div className="text-xs text-muted mb-2">Saldo antes de hoy: {fmtN(t.saldoActual)} cajas de limpio</div>
                <label className="flex-b" style={{ cursor: "pointer", marginBottom: 6 }}>
                  <span className="text-sm">Se vació por completo</span>
                  <input type="checkbox" checked={!!finDia.vaciar[t.id]} onChange={e => setFinDia(f => ({ ...f, vaciar: { ...f.vaciar, [t.id]: e.target.checked } }))} />
                </label>
                {!finDia.vaciar[t.id] && (
                  <div className="form-group" style={{ margin: 0 }}>
                    <label className="form-label">¿Cuántas cajas de limpio quedaron?</label>
                    <input type="number" className="inp" placeholder={`Ej: ${fmtN(t.saldoActual)}`} value={finDia.restante[t.id]} onChange={e => setFinDia(f => ({ ...f, restante: { ...f.restante, [t.id]: e.target.value } }))} />
                  </div>
                )}
              </div>
            ))}
            <div className="gap-row" style={{ marginTop: 10 }}>
              <button className="btn btn-outline" onClick={() => setFinDia(null)}>Cancelar</button>
              <button className="btn btn-accent" onClick={confirmarFinDia}>Guardar y terminar</button>
            </div>
          </div>
        </div>
      )}
      <div className="top-bar">
        <button className="btn-ghost" onClick={onClose}>‹</button>
        <h2>Corrida de ajo</h2>
      </div>
      <div className="section-pad">
        {viva && <div className="text-xs" role="status" style={{ marginBottom: 8, color: "var(--accent)" }}>Se retomó la corrida de hoy ({folioCorrida}) como la dejaste: tarimas, cajas contadas, cortes y conteos.</div>}
        {/* Pestañas del panel unificado */}
        <div style={{ display: "flex", gap: 5, marginBottom: 12, flexWrap: "wrap" }}>
          <button className={`btn btn-sm ${vista === "corrida" ? "btn-accent" : "btn-outline"}`} style={{ flex: "1 1 45%" }} onClick={() => setVista("corrida")}><Ic e="▶️" /> Corrida en vivo</button>
          <button className={`btn btn-sm ${vista === "calidad" ? "btn-accent" : "btn-outline"}`} style={{ flex: "1 1 45%" }} onClick={() => setVista("calidad")}><Ic e="🔬" /> Calidad</button>
          <button className={`btn btn-sm ${vista === "aparte" ? "btn-accent" : "btn-outline"}`} style={{ flex: "1 1 45%" }} onClick={() => setVista("aparte")}><Ic e="🧄" /> Categorías aparte</button>
          <button className={`btn btn-sm ${vista === "admin" ? "btn-accent" : "btn-outline"}`} style={{ flex: "1 1 45%" }} onClick={() => setVista("admin")}><Ic e="📋" /> Administrar</button>
        </div>

        {vista === "corrida" && (
        <>
        {/* Reloj y cronómetro */}
        <div className="card" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", background: "rgba(228,178,63,.06)" }}>
          <div>
            <div className="text-xs text-muted">Hora ahora</div>
            <div style={{ fontSize: 24, fontWeight: 800, fontFamily: "monospace", color: "var(--accent)" }}>{horaActual}</div>
          </div>
          <div style={{ textAlign: "right" }}>
            {horaInicio ? (<>
              <div className="text-xs text-muted">Corriendo desde {horaInicio}</div>
              <div style={{ fontSize: 17, fontWeight: 700 }}>{(() => { const m = Math.max(0, minActual - minDeHora(horaInicio)); const h = Math.floor(m / 60); return `${h > 0 ? h + "h " : ""}${m % 60}min`; })()}</div>
            </>) : <div className="text-xs text-muted">Mete la 1ª tanda de limpio<br />para arrancar el reloj</div>}
          </div>
        </div>

        {/* Panel en vivo: rates, proporción, esperado, ETA */}
        {plasticoTotal > 0 && (
          <div className="card" style={{ background: "rgba(228,178,63,.07)", border: "1px solid rgba(228,178,63,.25)" }}>
            <div className="card-title" style={{ color: "var(--safe)" }}>En vivo</div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
              <div><div className="text-xs text-muted">Cartón / min</div><div style={{ fontSize: 19, fontWeight: 800 }}>{rateCarton.toFixed(2)}</div></div>
              <div><div className="text-xs text-muted">Limpio / min</div><div style={{ fontSize: 19, fontWeight: 800 }}>{ratePlastico.toFixed(2)}</div></div>
              <div><div className="text-xs text-muted">Cartón por caja de limpio {propEsReal ? <span style={{ color: "var(--safe)" }}>✓ real</span> : <span style={{ color: "var(--gold)" }}>~ estimado</span>}</div><div style={{ fontSize: 19, fontWeight: 800, color: "var(--accent)" }}>{propCartonPorPlastico.toFixed(2)}</div></div>
              <div><div className="text-xs text-muted">Limpio que queda</div><div style={{ fontSize: 19, fontWeight: 800 }}>{fmtN(Math.round(plasticoDisponible))}</div></div>
            </div>
            <div style={{ borderTop: "1px solid rgba(255,255,255,.1)", marginTop: 8, paddingTop: 8 }}>
              <div className="flex-b"><span className="text-sm text-muted">Cartón hecho</span><span className="text-sm"><b>{fmtN(cartonAhora)}</b></span></div>
              <div className="flex-b"><span className="text-sm text-muted">Esperado por salir</span><span className="text-sm"><b>{fmtN(cartonEsperadoRestante)}</b></span></div>
              <div className="flex-b"><span className="text-sm">Salida esperada total</span><span className="text-sm" style={{ color: "var(--accent)", fontWeight: 800 }}>{fmtN(cartonEsperadoTotal)}</span></div>
              {horaTermino && <div className="flex-b" style={{ marginTop: 4 }}><span className="text-sm"><Ic e="🏁" /> Se acaba el limpio ~</span><span className="text-sm" style={{ color: "var(--gold)", fontWeight: 800 }}>{horaTermino}</span></div>}
              {meta > 0 && <div className="flex-b" style={{ marginTop: 4 }}><span className="text-sm">Meta {fmtN(meta)}</span><span className="text-sm" style={{ fontWeight: 700, color: faltanMeta > 0 ? "var(--gold)" : "var(--safe)" }}>{faltanMeta > 0 ? `faltarían ${fmtN(faltanMeta)}` : "✓ se alcanza"}</span></div>}
            </div>

            {/* Conteo físico de limpio — el método de Migue que recalibra la proporción */}
            <div style={{ marginTop: 10, padding: 10, borderRadius: 8, background: pedirConteo ? "rgba(245,166,35,.12)" : "rgba(255,255,255,.03)", border: pedirConteo ? "1px solid var(--gold)" : "none" }}>
              {pedirConteo && <div className="text-sm" style={{ color: "var(--gold)", fontWeight: 700, marginBottom: 6 }}>⏰ Ya llevas {fmtN(cartonAhora)} de cartón. Cuenta el limpio que queda para recalibrar.</div>}
              <div className="text-xs text-muted mb-1">{conteosOrden.length ? `Último conteo real: ${conteosOrden[conteosOrden.length - 1].limpioQueda} cajas a las ${conteosOrden[conteosOrden.length - 1].hora}` : "Aún sin conteo físico — la proporción es estimada. Cuenta el limpio para precisión."}</div>
              <div className="inp-row">
                <div className="form-group" style={{ flex: 1, marginBottom: 6 }}><input type="number" className="inp" placeholder="Cajas de limpio que quedan ahora" value={conteoInput} onChange={e => setConteoInput(e.target.value)} /></div>
                <button className="btn btn-accent btn-sm" onClick={registrarConteoFisico}><Ic e="✅" /> Contar</button>
              </div>
              <div className="flex-b text-xs text-muted">
                <span>Recordarme contar cada</span>
                <span><input type="number" className="inp" style={{ width: 70, display: "inline-block", padding: "2px 6px", textAlign: "right" }} value={avisarCada} onChange={e => setAvisarCada(e.target.value)} /> cajas de cartón</span>
              </div>
              {conteosOrden.length > 0 && (
                <div style={{ marginTop: 6 }}>
                  {conteosOrden.map(c => (
                    <div key={c.id} className="flex-b text-xs" style={{ padding: "2px 0", borderTop: "1px solid rgba(255,255,255,.06)" }}>
                      <span className="text-muted">{c.hora} · quedaban {fmtN(c.limpioQueda)} (cartón {fmtN(c.cartonAcum)})</span>
                      <button className="btn-ghost text-xs" style={{ color: "var(--red)" }} onClick={() => borrarConteo(c.id)}><Ic e="🗑" /></button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Corte de cartón cada ~15 min + ritmo de la corredora */}
            <div style={{ marginTop: 8, padding: 10, borderRadius: 10, background: pedirCorte ? "rgba(228,178,63,.12)" : "rgba(255,255,255,.03)", border: pedirCorte ? "1px solid var(--accent)" : "none" }}>
              {pedirCorte && <div className="text-sm" style={{ color: "var(--accent)", fontWeight: 700, marginBottom: 6 }}>📸 Ya pasaron {minCorte} min — toma un corte de cartón.</div>}
              <div className="flex-b" style={{ marginBottom: 8 }}>
                <span className="text-sm" style={{ fontWeight: 700 }}>Ritmo de la corredora</span>
                <div style={{ display: "flex", gap: 4 }}>
                  {["bajo", "medio", "alto"].map(r => (
                    <button key={r} className={`btn btn-sm ${ritmoActual === r ? "btn-accent" : "btn-outline"}`} style={{ padding: "5px 11px", textTransform: "capitalize" }} onClick={() => setRitmoActual(r)}>{r}</button>
                  ))}
                </div>
              </div>
              <button className="btn btn-accent btn-sm" style={{ width: "100%" }} onClick={registrarCorte}>📸 Tomar corte ahora ({horaActual})</button>
              <div className="flex-b text-xs text-muted" style={{ marginTop: 6 }}>
                <span>Recordarme cortar cada</span>
                <span><input type="number" className="inp" style={{ width: 60, display: "inline-block", padding: "2px 6px", textAlign: "right" }} value={minCorte} onChange={e => setMinCorte(e.target.value)} /> min</span>
              </div>
            </div>
            {/* Sugerencia de tomar muestra de calidad tras el corte */}
            {sugerirCalidad && (
              <div className="flex-b" style={{ marginTop: 8, padding: 10, borderRadius: 10, background: "rgba(74,159,212,.1)", border: "1px solid rgba(74,159,212,.3)" }}>
                <span className="text-sm" style={{ color: "var(--blue)" }}><Ic e="🔬" /> Ahora toma una muestra de calidad</span>
                <button className="btn btn-sm" style={{ background: "var(--blue)", color: "#06121c" }} onClick={() => { setVista("calidad"); setSugerirCalidad(false); }}>Ir a calidad</button>
              </div>
            )}
            <div className="form-group" style={{ marginTop: 8, marginBottom: 0 }}><label className="form-label">Meta del día (cajas cartón)</label><input type="number" className="inp" placeholder="0" value={metaDia} onChange={e => setMetaDia(e.target.value)} /></div>
            {plasticoOrden.length > 0 && (
              <div style={{ marginTop: 8, paddingTop: 8, borderTop: "1px solid rgba(255,255,255,.08)" }}>
                <div className="text-xs text-muted" style={{ marginBottom: 3 }}>Limpio que ha entrado ({fmtN(plasticoTotal)} cajas):</div>
                {plasticoOrden.map((e, i) => (
                  <div key={e.id} className="flex-b text-xs" style={{ padding: "2px 0" }}>
                    <span className="text-muted">{i === 0 ? "🟢" : "➕"} {e.hora}{e.nota ? ` · ${e.nota}` : ""}</span>
                    <span>{fmtN(e.cajas)} <button className="btn-ghost text-xs" style={{ color: "var(--red)" }} onClick={() => borrarPlastico(e.id)}><Ic e="🗑" /></button></span>
                  </div>
                ))}
              </div>
            )}
            {quitados.length > 0 && <div className="text-xs text-muted" style={{ marginTop: 8 }} aria-label="Quitado de la corrida">Quitado hoy: {quitados.map((q, i) => <div key={i}>{q.hora} · {q.tipo === "corte" ? `corte de ${fmtN(q.registro.total)} cajas` : q.tipo === "conteo" ? `conteo de ${fmtN(q.registro.limpioQueda)} cajas de limpio` : `limpio de ${fmtN(q.registro.cajas)} cajas`} · {q.motivo}{q.quien ? ` (${q.quien})` : ""}</div>)}</div>}
            {lecturasOrden.length > 0 && (
              <div style={{ marginTop: 8 }}>
                {lecturasOrden.map((l, i) => (
                  <div key={l.id} className="flex-b" style={{ padding: "3px 0", borderTop: "1px solid rgba(255,255,255,.06)", fontSize: 12 }}>
                    <span className="text-muted">Corte {l.hora}{l.ritmo ? ` · ritmo ${l.ritmo}` : ""}</span>
                    <span>{fmtN(l.total)} cajas <button className="btn-ghost text-xs" style={{ color: "var(--red)" }} onClick={() => borrarCorte(l.id)}><Ic e="🗑" /></button></span>
                  </div>
                ))}
                {/* Gráfica: cajas/min entre cortes (cómo va el ritmo a lo largo del día) */}
                {(() => {
                  const serie = lecturasOrden.map((l, i) => {
                    if (i === 0) return null;
                    const prev = lecturasOrden[i - 1];
                    const m = minDeHora(l.hora) - minDeHora(prev.hora);
                    return m > 0 ? { x: l.hora, y: Number(((l.total - prev.total) / m).toFixed(2)) } : null;
                  }).filter(Boolean);
                  if (serie.length < 2) return null;
                  return (
                    <div style={{ marginTop: 10 }}>
                      <div className="text-xs text-muted" style={{ marginBottom: 2 }}><Ic e="📈" /> Cartón/min por corte:</div>
                      <GraficaLinea puntos={serie} min={0} />
                    </div>
                  );
                })()}
              </div>
            )}
          </div>
        )}

        <div className="text-xs text-muted mb-3" style={{ paddingLeft: 4 }}>
          Folio: <b>{folioCorrida}</b>. Selecciona las tarimas de limpio disponibles, ve sumando cajas por calibre, y cierra cada estiba cuando junte su tamaño.
        </div>


        {/* Origen: estiba de limpio */}
        <div className="card">
          <div className="card-title">Origen de la corrida</div>
          <div className="inp-row">
            <div className="form-group" style={{ flex: 1 }}><label className="form-label">Cultivo</label>
              <select className="inp" value={cultivo} onChange={e => { setCultivo(e.target.value); setEstibaOrigenId(""); }}>
                {cultivos.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div className="form-group" style={{ flex: 1 }}><label className="form-label">Cajas por estiba (objetivo)</label><input type="number" className="inp" value={cajasPorEstiba} onChange={e => setCajasPorEstiba(parseFloat(e.target.value) || 0)} /></div>
          </div>
          <div className="form-group">
            <div className="flex-b" style={{ marginBottom: 8 }}>
              <label className="form-label" style={{ margin: 0 }}>Tarimas de limpio</label>
              <button className="btn-ghost text-xs" style={{ color: "var(--accent)", fontWeight: 700 }} onClick={() => setVerPool(v => !v)}>{verPool ? "✓ Listo" : "Elegir tarimas"}</button>
            </div>

            {/* Elegir qué tarimas entran a la mesa */}
            {verPool && (
              <div style={{ marginBottom: 10 }}>
                <div className="text-xs text-muted mb-2">Toca las tarimas que tienes disponibles para esta corrida.</div>
                {estibasLimpio.length === 0 && <div className="text-xs text-muted" style={{ padding: "8px 0" }}>No hay tarimas de limpio activas. Usa "Tarima nueva" abajo.</div>}
                {estibasLimpio.map(e => {
                  const parc = rastrearOrigen(data, e.id).map(nombreParcela);
                  const enPool = poolIds.includes(e.id);
                  return (
                    <div key={e.id} className={`tarima-chip ${enPool ? "sel" : ""}`} onClick={() => toggleEnPool(e.id)}>
                      <div>
                        <div className="tc-cod">{e.codigo}</div>
                        <div className="tc-meta">{parc.length ? parc.join(", ") : "sin parcela"}</div>
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                        <span className="tc-saldo">{fmtN(saldoDe(e))}</span>
                        <span style={{ fontSize: 18, color: enPool ? "var(--accent)" : "var(--border)" }}>{enPool ? <Ic e="☑" /> : "☐"}</span>
                      </div>
                    </div>
                  );
                })}
                <div className="gap-row" style={{ marginTop: 8 }}>
                  <button className="btn btn-outline btn-sm" style={{ flex: 1 }} onClick={() => setAltaRapida({ cajas: "", parcelaId: "" })}><Ic e="⚡" /> Tarima limpiada hoy</button>
                  <button className="btn btn-outline btn-sm" style={{ flex: 1 }} onClick={() => { setEstibaOrigenId("__nueva__"); setVerPool(false); }}>Tarima sin registrar</button>
                </div>
              </div>
            )}

            {/* Tarimas en la mesa (resumen vivo) */}
            {tarimasPool.length > 0 ? (
              <>
                <div style={{ marginBottom: 8 }}>
                  {tarimasPool.map(e => {
                    const corriendo = !modoRevoltura && estibaOrigenId === e.id;
                    const vacia = saldoDe(e) <= 0;
                    return (
                      <div key={e.id} className={`tarima-chip ${corriendo ? "corriendo" : ""} ${vacia ? "vacia" : ""}`} onClick={() => { if (vacia || modoRevoltura) return; cambiarTarima(e.id); }} style={{ cursor: modoRevoltura || vacia ? "default" : "pointer" }}>
                        <div>
                          <div className="tc-cod">{e.codigo}{corriendo && <span className="tc-badge" style={{ marginLeft: 8 }}>corriendo</span>}</div>
                          <div className="tc-meta">{vacia ? "vacía" : `${fmtN(saldoDe(e))} cajas disponibles`}</div>
                        </div>
                        <span className="tc-saldo">{fmtN(saldoDe(e))}</span>
                      </div>
                    );
                  })}
                </div>
                <div className="flex-b" style={{ padding: "4px 2px", marginBottom: 8 }}>
                  <span className="text-xs text-muted">Limpio en la mesa</span>
                  <span className="text-sm" style={{ fontWeight: 800, color: "var(--accent)" }}>{fmtN(tarimasPool.reduce((s, e) => s + saldoDe(e), 0))} cajas</span>
                </div>

                {/* Modo de corrida: preciso vs revoltura */}
                <div className={`toggle-row ${modoRevoltura ? "on" : ""}`} onClick={() => { setModoRevoltura(v => { const n = !v; if (n) setEstibaOrigenId(""); return n; }); }} style={{ cursor: "pointer" }}>
                  <div>
                    <div className="text-sm" style={{ fontWeight: 700 }}>{modoRevoltura ? "Revoltura" : "Precisa"}</div>
                    <div className="text-xs text-muted">{modoRevoltura ? "Corres de todas juntas; se reparte por saldo" : "Eliges de cuál tarima corres"}</div>
                  </div>
                  <div className={`tgl ${modoRevoltura ? "on" : ""}`} />
                </div>

                {!modoRevoltura && !estibaOrigenId && <div className="text-xs text-muted mt-1" style={{ paddingLeft: 2 }}>Toca una tarima de arriba para empezar a correr de ella.</div>}
              </>
            ) : !verPool && (
              <div style={{ textAlign: "center", padding: "16px 8px", color: "var(--muted)" }}>
                <div className="text-sm mb-2">Ninguna tarima en la mesa todavía.</div>
                <button className="btn btn-accent btn-sm" onClick={() => setVerPool(true)}>Elegir tarimas de limpio</button>
              </div>
            )}

            {/* Alta rápida de tarima limpiada durante la corrida */}
            {altaRapida && (
              <div className="card" style={{ background: "rgba(228,178,63,.07)", border: "1px solid rgba(228,178,63,.3)", marginTop: 10, padding: 14 }}>
                <div className="text-sm" style={{ fontWeight: 800, marginBottom: 3 }}><Ic e="⚡" /> Tarima limpiada ahora</div>
                <div className="text-xs text-muted mb-3">Entra a la mesa de inmediato. Ponle parcela si la sabes; si no hay tiempo, déjala en blanco.</div>
                <div className="inp-row">
                  <div className="form-group" style={{ flex: 1 }}><label className="form-label">Cajas</label><input type="number" className="inp" placeholder="0" value={altaRapida.cajas} onChange={e => setAltaRapida(a => ({ ...a, cajas: e.target.value }))} /></div>
                  <div className="form-group" style={{ flex: 1.4 }}><label className="form-label">Parcela</label>
                    <select className="inp" value={altaRapida.parcelaId} onChange={e => setAltaRapida(a => ({ ...a, parcelaId: e.target.value }))}>
                      <option value="">Sin parcela</option>
                      {enUso(data.parcelas).map(p => <option key={p.id} value={p.id}>{p.nombre}</option>)}
                    </select>
                  </div>
                </div>
                <div className="gap-row">
                  <button className="btn btn-outline btn-sm" onClick={() => setAltaRapida(null)}>Cancelar</button>
                  <button className="btn btn-accent btn-sm" style={{ flex: 1 }} onClick={() => {
                    const cj = parseFloat(altaRapida.cajas) || 0;
                    if (cj <= 0) { avisar("¿Cuántas cajas trae la tarima?"); return; }
                    let sb = null;
                    if (altaRapida.parcelaId) sb = (data.siembras || []).find(s => s.parcelaId === altaRapida.parcelaId && s.estado !== "cancelada");
                    const nueva = crearEstiba(data, add, upd, {
                      fase: "limpia", cajas: cj, cultivo,
                      parcelaId: altaRapida.parcelaId || "", siembraId: sb ? sb.id : "",
                      consumos: [], cajasSinOrigen: altaRapida.parcelaId ? 0 : cj,
                      nota: "Alta rápida durante corrida",
                      registradoPor: { rol: session.role, id: session.id, nombre: session.nombre },
                    });
                    setPoolIds(ids => [...ids, nueva.id]);
                    // Su limpio entra a la corrida de inmediato (evento con hora).
                    setPlasticoEventos(ev => [...ev, { id: `pe${unico()}`, hora: horaActual, cajas: cj, nota: `${nueva.codigo || "alta rápida"}`, estibaId: nueva.id }]);
                    setAltaRapida(null);
                  }}>Meter a la mesa</button>
                </div>
              </div>
            )}
            {estibaOrigenId === "__nueva__" && (
              <div className="card" style={{ background: "rgba(245,166,35,.06)", border: "1px solid rgba(245,166,35,.25)", marginTop: 8, padding: 12 }}>
                <div className="text-xs mb-2">La tarima ya está en limpio pero no se registró. Captura sus cajas para medir su rendimiento por calibre. <span style={{ color: "var(--gold)" }}>Quedará sin trazabilidad hasta parcela.</span></div>
                <div style={{ display: "flex", gap: 8 }}>
                  <input type="number" className="inp" placeholder="¿Cuántas cajas trae?" value={nuevaLimpioCajas} onChange={e => setNuevaLimpioCajas(e.target.value)} style={{ flex: 1 }} />
                  <button className="btn btn-accent btn-sm" onClick={() => {
                    const cj = parseFloat(nuevaLimpioCajas) || 0;
                    if (cj <= 0) { avisar("Captura cuántas cajas trae la tarima"); return; }
                    const nueva = crearEstiba(data, add, upd, {
                      fase: "limpia", cajas: cj, cultivo, consumos: [], cajasSinOrigen: cj,
                      nota: "Registrada desde la corrida (sin barbecho previo)",
                      registradoPor: { rol: session.role, id: session.id, nombre: session.nombre },
                    });
                    setEstibaOrigenId(nueva.id); setNuevaLimpioCajas("");
                    setPoolIds(ids => [...ids, nueva.id]); // entra al pool automáticamente
                  }}>Crear y usar</button>
                </div>
              </div>
            )}
            {estibaOrigen && parcelasOrigen.length > 0 && (
              <div className="text-xs mt-1" style={{ color: "var(--accent)" }}>🔗 Origen: {parcelasOrigen.map(nombreParcela).join(", ")} · saldo {fmtN(saldoDe(estibaOrigen))} cajas{(estibaOrigen.cajasSinOrigen || 0) > 0 ? `· ${fmtN(estibaOrigen.cajasSinOrigen)} sin origen` : ""}</div>
            )}
            {estibaOrigen && parcelasOrigen.length === 0 && (
              <div className="text-xs mt-1" style={{ color: "var(--gold)" }}><Ic e="⚠️" /> {estibaOrigen.codigo} · saldo {fmtN(saldoDe(estibaOrigen))} cajas · sin trazabilidad hasta parcela</div>
            )}
            {origenAgotado && (
              <div className="text-xs mt-1" style={{ color: "var(--gold)" }}><Ic e="⚠️" /> Esta estiba ya se agotó. Los cierres conservan su trazabilidad, pero elige la siguiente estiba para continuar.</div>
            )}
            {estibasLimpio.length === 0 && <div className="text-xs text-muted mt-1">No hay estibas de limpio activas. Créalas en "Estibas y trazabilidad".</div>}
            {estibaOrigen && tramoTieneAlgo && (
              <div className="text-xs mt-2" style={{ color: "var(--accent)" }}>
                🧮 De esta tarima llevas: {calibresNum.filter(c => (rendTramo[c] || 0) > 0).map(c => `Cal.${c} ${fmtN(rendTramo[c])}`).join(" · ") || "—"} ({fmtN(calibresNum.reduce((sm, c) => sm + (rendTramo[c] || 0), 0))} cajas)
                <div className="text-muted" style={{ marginTop: 2 }}>Para cambiar de tarima, elige otra arriba. Para dejar de correr esta tarima sin elegir otra, usa el botón:</div>
                <button className="btn btn-outline btn-sm" style={{ marginTop: 6 }} onClick={cerrarTarimaActual}>✓ Cerrar tarima {estibaOrigen.codigo}</button>
              </div>
            )}
            {tramos.length > 0 && (
              <div className="text-xs mt-2">
                <div className="text-muted">Tarimas ya corridas en esta corrida:</div>
                {tramos.map((tr, i) => (
                  <div key={i} style={{ color: "var(--gold)" }}><Ic e="📋" /> {tr.codigo}: {calibresNum.filter(c => (tr.porCalibre[c] || 0) > 0).map(c => `Cal.${c} ${fmtN(tr.porCalibre[c])}`).join(" · ")} ({fmtN(tr.totalCajas)} cajas)</div>
                ))}
              </div>
            )}
          </div>
          <div className="form-group"><label className="form-label">Responsable</label><input className="inp" placeholder="Quién corre" value={responsable} onChange={e => setResponsable(e.target.value)} /></div>
        </div>

        {/* Tablero de calibres 5-12 */}
        <div className="card">
          <div className="card-title">Tablero de calibres</div>
          <div className="text-xs text-muted mb-2">Toca + conforme caen cajas. Cuando un calibre llegue a {fmtN(cajasPorEstiba)}, sugiere cerrar la estiba.</div>
          {calibresNum.map(cal => {
            const n = contador[cal] || 0;
            const lleno = cajasPorEstiba > 0 && n >= cajasPorEstiba;
            return (
              <div key={cal} style={{ padding: "8px 0", borderBottom: "1px solid var(--border)" }}>
                <div className="flex-b" style={{ marginBottom: 6 }}>
                  <span className="font-bold" style={{ fontSize: 15 }}>{labelCalibre(cal)}</span>
                  <span style={{ fontSize: 18, fontWeight: 700, color: lleno ? "var(--safe)" : "var(--text)" }}>{n} cajas{lleno ? " ✓" : ""}</span>
                </div>
                <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
                  <button className="btn-num" onClick={() => sumar(cal, -1)} style={{ minWidth: 38 }}>−</button>
                  <button className="btn-num" onClick={() => sumar(cal, 1)} style={{ minWidth: 38 }}>+1</button>
                  <button className="btn-num" onClick={() => sumar(cal, 5)} style={{ minWidth: 42 }}>+5</button>
                  <button className="btn-num" onClick={() => sumar(cal, 10)} style={{ minWidth: 46 }}>+10</button>
                  <input type="number" className="inp" placeholder="tara kg" value={taraCal[cal]} onChange={e => setTaraCal(t => ({ ...t, [cal]: e.target.value }))} style={{ width: 78, padding: "6px 8px", marginLeft: "auto" }} />
                  <button className={`btn btn-sm ${lleno ? "btn-accent" : "btn-outline"}`} onClick={() => iniciarCierre(cal)} disabled={n <= 0} style={{ flex: "0 0 auto" }}>cerrar estiba</button>
                </div>
                {lleno && <div className="text-xs mt-1" style={{ color: "var(--safe)" }}>💡 Llegó a {fmtN(cajasPorEstiba)} cajas — listo para cerrar estiba.</div>}
              </div>
            );
          })}
          <div className="text-xs text-muted mt-2">La tara es el pallet pre-pesado de cada calibre. Sugerido, no obligatorio.</div>
        </div>

        {/* Panel de cierre de estiba */}
        {cerrando && (
          <div className="card" style={{ background: "rgba(228,178,63,.08)", border: "1px solid rgba(228,178,63,.3)" }}>
            <div className="card-title">Cerrar estiba · {labelCalibre(cerrando.calibre)}</div>
            <div className="text-sm mb-2">{cerrando.cajas} cajas. Pesa la estiba (la tara ya está puesta).</div>
            <div className="inp-row">
              <div className="form-group" style={{ flex: 1 }}><label className="form-label">Peso bruto (kg)</label><input type="number" className="inp" placeholder="0" value={pesoBruto} onChange={e => setPesoBruto(e.target.value)} autoFocus /></div>
              <div className="form-group" style={{ flex: 1 }}><label className="form-label">Tara (kg)</label><input type="number" className="inp" value={taraCal[cerrando.calibre]} onChange={e => setTaraCal(t => ({ ...t, [cerrando.calibre]: e.target.value }))} /></div>
            </div>
            <div className="flex-b mb-2"><span className="text-sm text-muted">Neto</span><span className="font-bold text-accent">{fmtN(Math.max(0, (parseFloat(pesoBruto) || 0) - (parseFloat(taraCal[cerrando.calibre]) || 0)))} kg</span></div>
            <div className="gap-row">
              <button className="btn btn-outline btn-sm" onClick={() => setCerrando(null)}>Cancelar</button>
              <button className="btn btn-accent btn-sm" onClick={confirmarCierre}>Cerrar y generar folio</button>
            </div>
          </div>
        )}

        {/* Estibas cerradas en esta corrida */}
        {estibasCerradas.length > 0 && (
          <div className="card">
            <div className="card-title">Estibas cerradas en esta corrida ({totalCerradas})</div>
            {estibasCerradas.map(e => (
              <div key={e.id} className="list-item">
                <div className="li-icon"><Ic e="🏷️" /></div>
                <div className="li-body">
                  <div className="li-title" style={{ fontFamily: "monospace" }}>{e.codigo}</div>
                  <div className="li-sub">{labelCalibre(e.calibre)} · {fmtN(e.cajas)} cajas · neto {fmtN(e.neto)} kg</div>
                </div>
                <button className="btn-ghost text-xs" onClick={() => setEtiquetaVer(e.id)}><Ic e="🖨️" /> etiqueta</button>
              </div>
            ))}
            <div className="divider" />
            <div className="flex-b"><span className="text-muted text-sm">Total estibas</span><span>{totalCerradas}</span></div>
            <div className="flex-b"><span className="text-muted text-sm">Total cajas</span><span>{fmtN(totalCajasCerradas)}</span></div>
            <div className="flex-b" style={{ marginTop: 4 }}><span className="font-bold">Neto total</span><span className="font-bold text-accent" style={{ fontSize: 18 }}>{fmtN(totalNetoCerrado)} kg</span></div>
            <div className="text-xs text-muted mt-2">Cada estiba cerrada ya se sumó al inventario de ajo terminado, con su trazabilidad.</div>
          </div>
        )}

        {/* Terminar la corrida del día: guarda el reporte de hoy aunque queden
            calibres a medio contar (se continúan otro día). */}
        <button className="btn btn-outline" style={{ width: "100%", marginTop: 14, borderColor: "var(--gold)", color: "var(--gold)" }} onClick={terminarCorridaDia}><Ic e="🏁" /> Terminar corrida del día
        </button>
        <div className="text-xs text-muted mt-1" style={{ textAlign: "center" }}>
          El reporte queda guardado hoy. Si quedan cajas a medio contar, se guardan para continuar otro día.
        </div>
        </>
        )}

        {/* ═══════ PESTAÑA CALIDAD (AQLS) ═══════ */}
        {vista === "calidad" && (
          <>
            {/* Tendencia: cómo viene la calidad vs el muestreo anterior, y a qué ritmo */}
            {tendenciaCalidad && (
              <div className="card" style={{ background: tendenciaCalidad.dir === "mejor" ? "rgba(132,192,1,.1)" : tendenciaCalidad.dir === "peor" ? "rgba(224,82,82,.1)" : "rgba(255,255,255,.03)", border: `1px solid ${tendenciaCalidad.dir === "mejor" ? "rgba(132,192,1,.3)" : tendenciaCalidad.dir === "peor" ? "rgba(224,82,82,.3)" : "var(--border)"}` }}>
                <div className="flex-b">
                  <div>
                    <div className="text-sm" style={{ fontWeight: 800, color: tendenciaCalidad.dir === "mejor" ? "var(--safe)" : tendenciaCalidad.dir === "peor" ? "var(--red)" : "var(--text)" }}>
                      {tendenciaCalidad.dir === "mejor" ? "↑ Mejorando" : tendenciaCalidad.dir === "peor" ? "↓ Empeorando" : "→ Igual"}
                    </div>
                    <div className="text-xs text-muted">de {(tendenciaCalidad.previo * 100).toFixed(1)}% a {(tendenciaCalidad.actual * 100).toFixed(1)}% de bueno</div>
                  </div>
                  <div style={{ textAlign: "right" }}>
                    <div className="text-xs text-muted">ibas a ritmo</div>
                    <div className="text-sm" style={{ fontWeight: 700, textTransform: "capitalize" }}>{muestreosHoy[0]?.ritmo || ritmoActual}</div>
                  </div>
                </div>
                <div className="text-xs text-muted" style={{ marginTop: 6, paddingTop: 6, borderTop: "1px solid rgba(255,255,255,.08)" }}>
                  {tendenciaCalidad.dice} Tú decides según lo que veas.
                </div>
              </div>
            )}
            {porOrigen.filas.length > 0 && (
              <div className="card" aria-label="Calidad por origen y ritmo">
                <div className="card-title">Calidad por origen y ritmo</div>
                <div className="text-xs text-muted" style={{ marginBottom: 6 }}>De qué parcelas venía lo que había en la mesa (la traza de las tarimas) y a qué ritmo iba la corredora. El % es de cabezas buenas. Sólo informa.</div>
                {porOrigen.filas.map((f, i) => <div key={i} className="mo-act"><span>{f.parcelas.map(nombreDeParcela).join(" + ")}<span className="text-xs text-muted"> · {f.tarimas.slice(0, 3).join(", ")}{f.tarimas.length > 3 ? "…" : ""}</span></span><span className="text-muted" style={{ textTransform: "capitalize" }}>{f.ritmo} · {f.muestras} muestra{f.muestras === 1 ? "" : "s"}</span><b>{f.pct}%</b></div>)}
                {porOrigen.sinOrigen > 0 && <div className="text-xs text-muted" style={{ marginTop: 6 }}>{porOrigen.sinOrigen} muestra{porOrigen.sinOrigen === 1 ? "" : "s"} de antes no dice{porOrigen.sinOrigen === 1 ? "" : "n"} qué había en la mesa: no se le pega a ningún origen.</div>}
              </div>
            )}
            <div className="card">
              <div className="card-title">Muestreo de calidad <span className="text-xs text-muted" style={{ fontWeight: 400 }}>· ritmo actual: {ritmoActual}</span></div>
              <div className="inp-row">
                <div className="form-group" style={{ flex: 1 }}><label className="form-label">Fecha</label><input type="date" className="inp" value={cal.fecha} onChange={e => setCal(q => ({ ...q, fecha: e.target.value }))} /></div>
                <div className="form-group" style={{ flex: 1 }}><label className="form-label">Hora</label><input className="inp" placeholder={horaActual} value={cal.hora} onChange={e => setCal(q => ({ ...q, hora: e.target.value }))} /></div>
              </div>
              <div className="inp-row">
                <div className="form-group" style={{ flex: 1 }}><label className="form-label">Calibre / tamaño</label>
                  <select className="inp" value={cal.calibre} onChange={e => setCal(q => ({ ...q, calibre: e.target.value }))}>
                    {[...CALIBRES_CORRIDA, ...CATEGORIAS_APARTE].map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div className="form-group" style={{ flex: 1 }}><label className="form-label">Total de cabezas</label><input type="number" className="inp" placeholder="0" value={cal.totalCabezas} onChange={e => setCal(q => ({ ...q, totalCabezas: e.target.value }))} /></div>
              </div>
              <div className="text-xs text-muted" style={{ marginBottom: 6 }}>Cabezas BUENAS por tipo:</div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 6 }}>
                <div className="form-group" style={{ margin: 0 }}><label className="form-label" style={{ fontSize: 11 }}>Bombón</label><input type="number" className="inp" placeholder="0" value={cal.bombon} onChange={e => setCal(q => ({ ...q, bombon: e.target.value }))} /></div>
                <div className="form-group" style={{ margin: 0 }}><label className="form-label" style={{ fontSize: 11 }}>1 diente</label><input type="number" className="inp" placeholder="0" value={cal.d1} onChange={e => setCal(q => ({ ...q, d1: e.target.value }))} /></div>
                <div className="form-group" style={{ margin: 0 }}><label className="form-label" style={{ fontSize: 11 }}>2 dientes</label><input type="number" className="inp" placeholder="0" value={cal.d2} onChange={e => setCal(q => ({ ...q, d2: e.target.value }))} /></div>
                <div className="form-group" style={{ margin: 0 }}><label className="form-label" style={{ fontSize: 11 }}>3 o más</label><input type="number" className="inp" placeholder="0" value={cal.d3mas} onChange={e => setCal(q => ({ ...q, d3mas: e.target.value }))} /></div>
              </div>
              <div className="text-xs text-muted" style={{ margin: "8px 0 6px" }}>Cabezas MALAS:</div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 6 }}>
                <div className="form-group" style={{ margin: 0 }}><label className="form-label" style={{ fontSize: 11 }}>Abierto</label><input type="number" className="inp" placeholder="0" value={cal.abierto} onChange={e => setCal(q => ({ ...q, abierto: e.target.value }))} /></div>
                <div className="form-group" style={{ margin: 0 }}><label className="form-label" style={{ fontSize: 11 }}>Calavereado</label><input type="number" className="inp" placeholder="0" value={cal.calavereado} onChange={e => setCal(q => ({ ...q, calavereado: e.target.value }))} /></div>
                <div className="form-group" style={{ margin: 0 }}><label className="form-label" style={{ fontSize: 11 }}>Hongo</label><input type="number" className="inp" placeholder="0" value={cal.hongo} onChange={e => setCal(q => ({ ...q, hongo: e.target.value }))} /></div>
              </div>
              {(parseFloat(cal.totalCabezas) || 0) > 0 && (
                <div className="text-sm" style={{ margin: "10px 0", padding: 8, borderRadius: 8, background: pctBueno(cal) >= 0.9 ? "rgba(228,178,63,.1)" : "rgba(245,166,35,.1)" }}>
                  Malas: <b>{fmtN(malosDe(cal))}</b> de {fmtN(parseFloat(cal.totalCabezas))} · <b style={{ color: pctBueno(cal) >= 0.9 ? "var(--safe)" : "var(--gold)" }}>{(pctBueno(cal) * 100).toFixed(1)}% de bueno</b>
                </div>
              )}
              <button className="btn btn-accent" style={{ width: "100%" }} onClick={guardarCalidad}>Guardar muestreo</button>
            </div>
            {muestreos.length > 0 && (
              <div className="card">
                <div className="card-title">Muestreos recientes</div>
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
                  <thead><tr style={{ background: "var(--bg-soft, rgba(255,255,255,.04))" }}>
                    <th style={{ textAlign: "left", padding: 5 }}>Fecha</th>
                    <th style={{ textAlign: "center", padding: 5 }}>Cal.</th>
                    <th style={{ textAlign: "right", padding: 5 }}>Cabezas</th>
                    <th style={{ textAlign: "right", padding: 5 }}>% bueno</th>
                  </tr></thead>
                  <tbody>
                    {muestreos.map(m => (
                      <tr key={m.id} style={{ borderTop: "1px solid rgba(255,255,255,.06)" }}>
                        <td style={{ padding: 5 }}>{fechaDicha(m.fecha)}{m.hora ? ` ${m.hora}` : ""}</td>
                        <td style={{ textAlign: "center", padding: 5 }}>{m.calibre}</td>
                        <td style={{ textAlign: "right", padding: 5 }}>{fmtN(parseFloat(m.totalCabezas) || 0)}</td>
                        <td style={{ textAlign: "right", padding: 5, fontWeight: 700, color: (m.pctBueno || 0) >= 0.9 ? "var(--safe)" : "var(--gold)" }}>{((m.pctBueno || 0) * 100).toFixed(1)}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {/* Gráficas de calidad: % de bueno en el tiempo + defectos más comunes */}
            {muestreos.length >= 2 && (
              <div className="card">
                <div className="card-title">Calidad en el tiempo</div>
                <GraficaLinea
                  puntos={[...muestreos].reverse().map(m => ({ x: m.hora || (m.fecha || "").slice(5), y: Number(((m.pctBueno || 0) * 100).toFixed(1)) }))}
                  unidad="%" min={0} max={100} formato={(v) => v.toFixed(0)}
                />
                {(() => {
                  const def = { Abierto: 0, Calavereado: 0, Hongo: 0 };
                  muestreos.forEach(m => { def.Abierto += parseFloat(m.abierto) || 0; def.Calavereado += parseFloat(m.calavereado) || 0; def.Hongo += parseFloat(m.hongo) || 0; });
                  const datos = Object.entries(def).map(([label, valor]) => ({ label, valor })).sort((a, b) => b.valor - a.valor);
                  if (!datos.some(d => d.valor > 0)) return null;
                  return (
                    <div style={{ marginTop: 12 }}>
                      <div className="text-xs text-muted" style={{ marginBottom: 6 }}>Defectos más comunes (cabezas, últimos {muestreos.length} muestreos):</div>
                      <GraficaBarras datos={datos} color="var(--red)" unidad="" />
                    </div>
                  );
                })()}
              </div>
            )}
          </>
        )}

        {/* ═══════ PESTAÑA CATEGORÍAS APARTE ═══════ */}
        {vista === "aparte" && (
          <>
            <div className="card">
              <div className="card-title">Categorías aparte</div>
              <div className="text-xs text-muted mb-3">Corona, grano, deshecho y pata de perro no cuentan para el rate de la corrida. Aquí se registran y entran al ajo terminado, para venderse: no tienen precio fijo, valen lo que se vendan.</div>
              <div className="form-group"><label className="form-label">Categoría</label>
                <select className="inp" value={aparte.categoria} onChange={e => setAparte(a => ({ ...a, categoria: e.target.value }))}>
                  {CATEGORIAS_APARTE.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div className="inp-row">
                <div className="form-group" style={{ flex: 1 }}><label className="form-label">Cajas</label><input type="number" className="inp" placeholder="0" value={aparte.cajas} onChange={e => setAparte(a => ({ ...a, cajas: e.target.value }))} /></div>
                <div className="form-group" style={{ flex: 1 }}><label className="form-label">Kilos (opcional)</label><input type="number" className="inp" placeholder="0" value={aparte.kilos} onChange={e => setAparte(a => ({ ...a, kilos: e.target.value }))} /></div>
              </div>
              <div className="form-group"><label className="form-label">Nota (opcional)</label><input className="inp" placeholder="Ej: de la tarima X" value={aparte.nota} onChange={e => setAparte(a => ({ ...a, nota: e.target.value }))} /></div>
              <button className="btn btn-accent" style={{ width: "100%" }} onClick={registrarAparte}>Registrar al ajo terminado</button>
            </div>
            {registrosAparte.length > 0 && (
              <div className="card">
                <div className="card-title">Registrado hoy y antes</div>
                {registrosAparte.map(r => (
                  <div key={r.id} className="flex-b" style={{ padding: "6px 0", borderTop: "1px solid rgba(255,255,255,.06)" }}>
                    <span className="text-sm">{fechaDicha(r.fecha)} · {r.categoria}{r.nota ? ` · ${r.nota}` : ""}</span>
                    <span className="text-sm text-muted">{fmtN(r.cajas)} cajas{r.kilos ? ` · ${fmtN(r.kilos)} kg` : ""}</span>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {/* ═══════ PESTAÑA ADMINISTRAR / INFO DEL AJO ═══════ */}
        {vista === "admin" && (
          <>
            <div className="card">
              <div className="card-title">Inventario de ajo (estibas de calibre)</div>
              <div className="text-xs text-muted mb-2">Cajas terminadas por calibre, listas para vender.</div>
              {(() => {
                const calibreEstibas = (data.estibas || []).filter(e => e.fase === "calibre" && e.estado === "activa");
                const porCal = {};
                calibreEstibas.forEach(e => { const c = e.calibre || "?"; if (!porCal[c]) porCal[c] = { cajas: 0, kg: 0 }; porCal[c].cajas += saldoDe(e); porCal[c].kg += (e.neto || 0); });
                const cals = Object.keys(porCal).sort();
                if (!cals.length) return <div className="text-sm text-muted">Aún no hay estibas de calibre.</div>;
                const totC = cals.reduce((s, c) => s + porCal[c].cajas, 0);
                const totK = cals.reduce((s, c) => s + porCal[c].kg, 0);
                return (
                  <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                    <thead><tr style={{ background: "var(--bg-soft, rgba(255,255,255,.04))" }}>
                      <th style={{ textAlign: "left", padding: 6 }}>Calibre</th>
                      <th style={{ textAlign: "right", padding: 6 }}>Cajas</th>
                      <th style={{ textAlign: "right", padding: 6 }}>Kg</th>
                    </tr></thead>
                    <tbody>
                      {cals.map(c => (
                        <tr key={c} style={{ borderTop: "1px solid rgba(255,255,255,.06)" }}>
                          <td style={{ padding: 6 }}>{labelCalibre(c)}</td>
                          <td style={{ textAlign: "right", padding: 6 }}>{fmtN(porCal[c].cajas)}</td>
                          <td style={{ textAlign: "right", padding: 6 }}>{fmtN(porCal[c].kg)}</td>
                        </tr>
                      ))}
                      <tr style={{ borderTop: "2px solid rgba(255,255,255,.15)", fontWeight: 700 }}>
                        <td style={{ padding: 6 }}>TOTAL</td>
                        <td style={{ textAlign: "right", padding: 6 }}>{fmtN(totC)}</td>
                        <td style={{ textAlign: "right", padding: 6 }}>{fmtN(totK)}</td>
                      </tr>
                    </tbody>
                  </table>
                );
              })()}
              {/* Distribución visual por calibre */}
              {(() => {
                const calibreEstibas = (data.estibas || []).filter(e => e.fase === "calibre" && e.estado === "activa");
                const porCal = {};
                calibreEstibas.forEach(e => { const c = e.calibre || "?"; porCal[c] = (porCal[c] || 0) + saldoDe(e); });
                const datos = Object.entries(porCal).map(([c, v]) => ({ label: labelCalibre(c), valor: Math.round(v) })).sort((a, b) => b.valor - a.valor);
                if (datos.length < 2) return null;
                return <div style={{ marginTop: 12 }}><div className="text-xs text-muted" style={{ marginBottom: 6 }}>¿Qué calibre domina el inventario?</div><GraficaBarras datos={datos} unidad=" cajas" suma /></div>;
              })()}
            </div>
            <div className="card">
              <div className="card-title">Tarimas de limpio disponibles</div>
              {estibasLimpio.length === 0 ? <div className="text-sm text-muted">No hay tarimas de limpio activas.</div> : estibasLimpio.map(e => (
                <div key={e.id} className="flex-b" style={{ padding: "6px 0", borderTop: "1px solid rgba(255,255,255,.06)" }}>
                  <span className="text-sm" style={{ fontFamily: "monospace" }}>{e.codigo}</span>
                  <span className="text-sm"><b>{fmtN(saldoDe(e))}</b> cajas</span>
                </div>
              ))}
            </div>
            <div className="card">
              <div className="card-title">Corridas registradas</div>
              {(() => {
                const hist = (data.corridas || []).filter(c => c.estado).sort((a, b) => (b.fecha || "").localeCompare(a.fecha || "")).slice(0, 10);
                if (!hist.length) return <div className="text-sm text-muted">Aún no hay corridas guardadas.</div>;
                return hist.map(h => (
                  <div key={h.id} className="flex-b" style={{ padding: "6px 0", borderTop: "1px solid rgba(255,255,255,.06)" }}>
                    <span className="text-sm">{fechaDicha(h.fecha)} · {(h.estibas || []).length} estibas</span>
                    <span className="text-sm text-muted">{h.estado}</span>
                  </div>
                ));
              })()}
            </div>
            {/* Controles de productividad capturados con la versión anterior del módulo
                "Control de corrida". Los datos siguen en la nube; aquí se consultan. */}
            {(() => {
              const viejos = (data.control_corrida || []).filter(c => c.tipo === "productividad").sort((a, b) => (b.fecha || "").localeCompare(a.fecha || ""));
              if (!viejos.length) return null;
              return (
                <div className="card">
                  <div className="card-title">Controles de corrida guardados</div>
                  <div className="text-xs text-muted mb-2">Capturados con la versión anterior. Se conservan como consulta.</div>
                  {viejos.map(v => {
                    const lects = v.lecturas || [];
                    const tot = lects.length ? (lects[lects.length - 1].total || 0) : 0;
                    return (
                      <div key={v.id} className="flex-b" style={{ padding: "6px 0", borderTop: "1px solid rgba(255,255,255,.06)" }}>
                        <span className="text-sm">{fechaDicha(v.fecha)} · {v.parcela || "sin parcela"}</span>
                        <span className="text-sm text-muted">{fmtN(tot)} cajas · {lects.length} lecturas</span>
                      </div>
                    );
                  })}
                </div>
              );
            })()}
          </>
        )}
      </div>
    </div>
  );
}

export default CorridaAjo;

// La pantalla «BuzonPapeles» y lo que sólo ella usa. Salió de App.jsx TAL CUAL (etapa 3 de docs/PARTIR-APP.md): se baja hasta
// que se abre (src/perezosa.jsx). Lo que comparte con otras pantallas lo trae de ../piezas.jsx.
import { avisar, preguntar, pedirTexto } from "../avisar.js";
import { useState, useRef, useEffect } from "react";
import { leerPdf } from "../pdf.js";
import { Ic } from "../icons.jsx";
import { fmt, diaCorto, fechaDicha, enPlural } from "../calculos";
import { leerPapel, aprenderDeLaConfirmacion, CAMPOS_ESPERADOS, EXPLICA_FUENTE } from "../lectorPapeles";
import { tasaSobrevivencia, proponerAplicacion, yaSeAplico, renglonesAplicables, emparejarConInventario, costoUnitarioDe, costosDelPapel, aNumero, costoPromedio, papelesParecidos, avisoDeParecidos, loQueFalta, sigueAplicado, sePuedeRevisarOtraVez, revisionNueva } from "../lectura.js";
import { lecturaYaHecha, sha256Hex, partirDataUrl } from "../archivos.js";
import { revisarHorometro, ultimaLecturaDe } from "../maquinaria.js";
import { claseDeInsumo, alCargarAlAlmacen } from "../resultado.js";
import { CATEGORIAS_DE_EGRESO } from "../categoriasDeDinero.js";
import { seRecuperaElIva } from "../ivaDeFacturas.js";
import { gastoDeMaquina } from "../equipos.js";
import { enUso } from "../facilidad.js";
import { today, Foto, normalizarNombre, CAT_EMOJI, CAT_LABEL } from "../piezas.jsx";

/* ════════════ EL BUZÓN DE PAPELES ════════════ */
/* El encargado paga $2,340 en efectivo por una banda y guarda el ticket en
   la bolsa de la camisa. Esa camisa se lava el sábado.

   Aquí la foto entra SIEMPRE, se pueda leer o no. No se le pide clasificar
   ni teclear el RFC: el que carga costales no tiene por qué.

   Lo que se lee se PROPONE; una persona confirma. Y al confirmar, el sistema
   aprende dónde estaba cada dato en ese papel, para que el mes que entra ese
   mismo proveedor ya no haya que interpretarlo. */

const ETIQUETAS_CAMPO = {
  emisor: "Proveedor", rfc: "RFC", fecha: "Fecha", folio: "Folio",
  subtotal: "Subtotal", iva: "IVA", total: "Total", uuid: "Folio fiscal",
  beneficiario: "A quién se le pagó", claveRastreo: "Clave de rastreo", concepto: "Concepto del banco",
  bancoDestino: "Banco de quien cobró", cuentaDestino: "Cuenta de quien cobró (últimos 4)",
  lectura: "Lectura del horómetro", nombre: "Nombre del producto",
  ingredienteActivo: "Ingrediente activo", reentradaDias: "Días de reentrada",
  carenciaDias: "Días de carencia al corte", banco: "Banco",
  saldoInicial: "Saldo inicial", saldoFinal: "Saldo final",
};
const etiquetaCampo = (k) => ETIQUETAS_CAMPO[k] || k;

const TIPOS_PAPEL_UI = [
  ["ticket", "Ticket o nota"], ["factura", "Factura"], ["remision", "Remisión"], ["transferencia", "Comprobante de transferencia"],
  ["horometro", "Lectura de horómetro"], ["etiqueta_agroquimico", "Etiqueta de agroquímico"],
  ["estado_cuenta", "Estado de cuenta"], ["por identificar", "No sé qué es"],
];

function BuzonPapeles({ data, add, upd, setInv, session, onClose, almacenDe = null, compartido = null }) {
  const fileRef = useRef(null);
  const [foto, setFoto] = useState(null);          // dataURL
  const [textoArchivo, setTextoArchivo] = useState(null);
  const [nombreArchivo, setNombreArchivo] = useState("");
  const [leyendo, setLeyendo] = useState(false);
  const [lectura, setLectura] = useState(null);    // lo que propuso la cascada
  const [borrador, setBorrador] = useState({});    // lo que la persona va corrigiendo
  const [tipoElegido, setTipoElegido] = useState("ticket");
  const [tab, setTab] = useState("nuevo");
  // Lo que va a entrar al almacén, esperando que una persona lo confirme
  // renglón por renglón. No se carga nada solo.
  const [alAlmacen, setAlAlmacen] = useState(null);
  const [paraMaquina, setParaMaquina] = useState(null);   // { egresoId, dice }: el gasto que se acaba de registrar, por si fue de una máquina
  // El papel que se está revisando OTRA VEZ (ya estaba en el buzón): al guardar se corrige ese mismo renglón, no se crea otro.
  const [editando, setEditando] = useState(null);
  // LO QUE LLEGÓ COMPARTIDO DESDE WHATSAPP: los papeles en fila (se revisan uno por uno) y lo que decía el mensaje, que
  // se queda como la nota de cada papel («son unos muelles para la camioneta»).
  const colaRef = useRef([]);
  const [enFila, setEnFila] = useState(0);
  const [nota, setNota] = useState("");
  const [deWhatsApp, setDeWhatsApp] = useState(null);

  const patrones = data.patrones_lectura || [];
  // Un papel confirmado pero SIN aplicar sigue siendo un pendiente: leerlo no
  // sirve de nada si se queda en el buzón.
  const pendientes = (data.lecturas || []).filter(l => l.estado === "por revisar" || l.estado === "no se pudo leer" || !sigueAplicado(l, data));
  // UN PAPEL QUE YA ES GASTO Y CUYA MERCANCÍA TODAVÍA NO ENTRA AL ALMACÉN (5 dic). Quien sube la factura (el contador) casi
  // nunca sabe si eso llegó a la bodega: cierra la pregunta y el gasto queda «por clasificar». Antes ya no había forma de
  // volver a cargar sus renglones; ahora quien lo sabe (se le pregunta en su inicio) le da entrada desde aquí. La entrada
  // se hace UNA vez: el papel queda marcado (`alAlmacen`) y no se vuelve a ofrecer.
  const egresoDe = (l) => (data.egresos || []).find(e => e.id === l?.aplicado?.id);
  const faltaEntrada = (l) => yaSeAplico(l) && l.aplicado.seccion === "egresos" && !l.alAlmacen && renglonesAplicables(l).sirven.length > 0
    && (() => { const e = egresoDe(l); return !!e && !e.cancelado && ["por_clasificar", "inventario"].includes(claseDeInsumo(e)); })();
  const porEntrar = (data.lecturas || []).filter(faltaEntrada);
  const filasParaAlmacen = (lec) => {
    const costos = costosDelPapel(lec, seRecuperaElIva(data.eventos));     // lo que se pagó por cada cosa, no lo que dice el renglón
    return renglonesAplicables(lec).sirven.map((r, i) => {
      const m = emparejarConInventario(r, data.inventario || []), costoUnit = costos[lec.renglones.indexOf(r)];
      // Sólo se pre-elige cuando NO hay duda. En un empate va vacío y lo decide la persona.
      return { i, renglon: r, costoUnit, conLoDemas: costoUnit !== costoUnitarioDe(r), insumoId: m.seguro ? m.insumo.id : "", sugerencia: m, entra: true };
    });
  };
  const abrirAlmacenDe = (lec) => {
    const e = egresoDe(lec); if (!e) return;
    setAlAlmacen({ lecturaId: lec.id, egresoId: e.id, fecha: e.fecha, proveedor: e.proveedor, filas: filasParaAlmacen(lec) });
    setTab("nuevo");
  };
  // Si se llegó aquí desde la pregunta del inicio («entró al almacén»), se abre de una vez lo de ese papel.
  useEffect(() => {
    const lec = almacenDe && (data.lecturas || []).find(l => l.id === almacenDe);
    if (lec && faltaEntrada(lec)) abrirAlmacenDe(lec);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [almacenDe]);
  const medida = tasaSobrevivencia(data.lecturas || []);

  // Achica la foto antes de mandarla: el rancho tiene internet intermitente y
  // una foto de 8 MB no sube. Y de paso mide qué tan nítida está.
  const prepararImagen = (archivo) => new Promise((ok) => {
    const fr = new FileReader();
    fr.onload = () => {
      const img = new Image();
      img.onload = () => {
        const max = 1600;
        const esc = Math.min(1, max / Math.max(img.width, img.height));
        const cv = document.createElement("canvas");
        cv.width = Math.round(img.width * esc); cv.height = Math.round(img.height * esc);
        const cx = cv.getContext("2d");
        cx.drawImage(img, 0, 0, cv.width, cv.height);
        // Nitidez a ojo de buen cubero: qué tanto varían los pixeles vecinos.
        // Una foto movida tiene poca variación. Sirve para AVISAR, nunca para
        // bloquear: el comprobante se guarda igual.
        let nitidez = null;
        try {
          const d = cx.getImageData(0, 0, cv.width, cv.height).data;
          let suma = 0, n = 0;
          for (let i = 0; i < d.length - 4 * cv.width; i += 4 * 40) {
            const g1 = (d[i] + d[i + 1] + d[i + 2]) / 3;
            const j = i + 4 * cv.width;
            const g2 = (d[j] + d[j + 1] + d[j + 2]) / 3;
            suma += (g1 - g2) * (g1 - g2); n++;
          }
          nitidez = n ? Math.round(suma / n) : null;
        } catch { /* si el navegador no deja medir, no se mide y ya */ }
        ok({ dataUrl: cv.toDataURL("image/jpeg", 0.82), ancho: cv.width, alto: cv.height, nitidez });
      };
      img.onerror = () => ok({ dataUrl: fr.result, ancho: null, alto: null, nitidez: null });
      img.src = fr.result;
    };
    fr.readAsDataURL(archivo);
  });

  const tomarArchivo = (e) => abrirArchivo(e.target.files?.[0]);
  const abrirArchivo = async (f) => {
    if (!f) return;
    // Un Excel (una raya, una lista) no es un papel de un gasto: va en Importar, la pestaña de al lado. Antes ni se dejaba
    // escoger y el teléfono no lo enseñaba (Luis, 10 dic: «es formato xlsx y no lo quiere»).
    if (/\.xlsx?$/i.test(f.name)) { avisar(`«${f.name}» es una hoja de Excel: súbela en la pestaña «Importar», junto a Papeles. Ahí se lee entera.`); return; }
    setLectura(null); setBorrador({}); setNombreArchivo(f.name);
    if (/\.(xml|csv|txt)$/i.test(f.name)) {
      const texto = await f.text();
      setTextoArchivo(texto); setFoto(null);
      correrLectura({ textoArchivo: texto, nombreArchivo: f.name });
      return;
    }
    // Una factura en PDF casi siempre trae su texto adentro: se lee EXACTA,
    // gratis y sin IA. Si es un escaneo, se dice y se trata como foto.
    if (/\.pdf$/i.test(f.name)) {
      setLeyendo(true);
      try {
        const r = await leerPdf(f);
        if (r.ok && r.legible) {
          setTextoArchivo(r.texto); setFoto(null);
          await correrLectura({ textoArchivo: r.texto, nombreArchivo: f.name });
          return;
        }
        avisar(r.ok
          ? `${r.dice}\n\nPara leerlo hay que tratarlo como foto: vuelve a subirlo eligiendo la imagen, o pídele al proveedor el XML — ése se lee exacto y gratis.`
          : r.dice);
      } finally { setLeyendo(false); }
      return;
    }
    const img = await prepararImagen(f);
    setFoto(img.dataUrl); setTextoArchivo(null);
    correrLectura({ imagenDataUrl: img.dataUrl, nitidez: img.nitidez, ancho: img.ancho, alto: img.alto });
  };

  const [huella, setHuella] = useState(null);
  const correrLectura = async (args) => {
    setLeyendo(true);
    try {
      // ¿Esta MISMA foto ya está en el buzón? Se reconoce por su huella. Si ya
      // se leyó, se usa lo leído: no se vuelve a mandar a la IA ni a cobrar.
      let h = null;
      if (args.imagenDataUrl) { const p = partirDataUrl(args.imagenDataUrl); h = p ? sha256Hex(p.bytes) : null; }
      setHuella(h);
      const previa = lecturaYaHecha(h, data.lecturas);
      if (previa) {
        const r0 = {
          tipo: previa.tipo, campos: previa.campos || previa.leido || {}, transcripcion: previa.transcripcion || "",
          renglones: previa.renglones || [], noSeLeyo: previa.noSeLeyo || [], fuente: previa.fuente,
          pasos: [{ paso: "ya leído", dice: `Esta misma foto ya está en el buzón (del ${diaCorto(previa.capturadoEn || previa.fecha)}). Se usó lo que ya se había leído: no se volvió a mandar a la IA.` }],
        };
        setLectura(r0); setTipoElegido(r0.tipo && r0.tipo !== "por identificar" ? r0.tipo : "ticket"); setBorrador(r0.campos);
        return;
      }
      const r = await leerPapel({ ...args, patrones });
      setLectura(r);
      setTipoElegido(r.tipo && r.tipo !== "por identificar" ? r.tipo : "ticket");
      setBorrador(r.campos || {});
    } finally { setLeyendo(false); }
  };

  // Guardar SIEMPRE, aunque no se haya leído nada. Nunca se pierde evidencia
  // de un pago.
  const guardar = (estado) => {
    const campos = {};
    for (const [k, v] of Object.entries(borrador)) if (v !== "" && v !== null && v !== undefined) campos[k] = v;
    const leidoOriginal = lectura?.campos || {};
    // ¿La persona tuvo que corregir algo? Ésa es la medida que importa: no
    // cuántas propuso el sistema, sino cuántas sobrevivieron sin tocarlas.
    const corregida = Object.keys({ ...leidoOriginal, ...campos })
      .some(k => String(leidoOriginal[k] ?? "") !== String(campos[k] ?? ""));

    if (editando) {
      const reg = { ...revisionNueva(editando, { tipo: tipoElegido, estado, campos, quien: { rol: session.role, id: session.id, nombre: session.nombre }, cuando: new Date().toISOString() }), nota: nota.trim() || null };
      upd("lecturas", reg);
      if (estado === "confirmada" || estado === "corregida") {
        const previo = patrones.find(p => normalizarNombre(p.emisor) === normalizarNombre(campos.emisor));
        const nuevo = aprenderDeLaConfirmacion({ patronPrevio: previo, transcripcion: editando.transcripcion || "", tipo: tipoElegido, camposConfirmados: campos, fuente: editando.fuente });
        if (nuevo) {
          if (previo) upd("patrones_lectura", { ...previo, ...nuevo, id: previo.id, correcciones: (previo.correcciones || 0) + (reg.corregida ? 1 : 0) });
          else add("patrones_lectura", nuevo);
        }
      }
      limpiar();
      return reg;
    }
    const reg = add("lecturas", {
      tipo: tipoElegido, estado, nota: nota.trim() || null, ...(deWhatsApp ? { llegoPor: "compartido" } : {}),
      fecha: campos.fecha || today(),
      foto: foto || null, nombreArchivo, huella,
      transcripcion: lectura?.transcripcion || textoArchivo || "",
      leido: leidoOriginal, campos,
      // Los renglones son lo más útil del papel: son lo que de verdad se
      // compró. Sin ellos, aplicar el ticket sólo deja el monto y se pierde
      // qué entró al almacén.
      renglones: lectura?.renglones || [], ...(lectura?.fiscal ? { fiscal: lectura.fiscal } : {}),
      noSeLeyo: lectura?.noSeLeyo || [],
      fuente: lectura?.fuente || null,
      pasos: lectura?.pasos || [],
      revisada: estado !== "por revisar",
      corregida: estado !== "por revisar" ? corregida : false,
      registradoPor: { rol: session.role, id: session.id, nombre: session.nombre },
      capturadoEn: new Date().toISOString(),
    });

    // APRENDER: sólo de lo que una persona confirmó. Aprender de una lectura
    // que nadie revisó sería aprender de una suposición.
    if (estado === "confirmada" || estado === "corregida") {
      const previo = patrones.find(p => normalizarNombre(p.emisor) === normalizarNombre(campos.emisor));
      const nuevo = aprenderDeLaConfirmacion({
        patronPrevio: previo,
        transcripcion: lectura?.transcripcion || textoArchivo || "",
        tipo: tipoElegido, camposConfirmados: campos,
        fuente: lectura?.fuente,   // de un XML sólo se aprenden las señas, no las anclas
      });
      if (nuevo) {
        if (previo) upd("patrones_lectura", { ...previo, ...nuevo, id: previo.id, correcciones: (previo.correcciones || 0) + (corregida ? 1 : 0) });
        else add("patrones_lectura", nuevo);
      }
    }
    limpiar();
    return reg;
  };

  // APLICAR: que el papel se vuelva el movimiento que le toca.
  //
  // No lo hace solo: arma la propuesta, la enseña y espera el sí. Marcar como
  // gasto del rancho lo que era personal esconde un gasto real; marcar como
  // personal el pago de un proveedor infla la cuenta entre hermanos. Las dos
  // duelen, y ninguna se arregla con un sistema seguro de sí mismo.
  const aplicar = async (lec) => {
    const prop = proponerAplicacion(lec, { mios: (data.titulares || []).map(t => String(t?.rfc || "").trim().toUpperCase()).filter(Boolean) });
    if (!prop.puede) { avisar(prop.porque); return; }
    const b = prop.borrador;

    if (prop.seccion === "egresos") {
      const rs = renglonesAplicables(lec);
      const detalle = rs.sirven.map(r => `· ${r.cantidad} ${r.unidad || ""} ${r.concepto}`).join("\n");
      // ¿Ya entró este mismo papel? Se avisa con el criterio en palabras y
      // se espera el sí: dos compras iguales el mismo día también existen.
      const parecidos = avisoDeParecidos(papelesParecidos(lec.campos, { lecturas: data.lecturas, egresos: data.egresos, exceptoLectura: lec.id }));
      const aviso = [
        parecidos ? parecidos + "\n" : "",
        `Se va a registrar un EGRESO de ${fmt(b.monto)} del ${fechaDicha(b.fecha)}, a nombre de ${b.proveedor || "sin proveedor"}.`,
        b.tieneComprobanteFiscal ? "Tiene folio fiscal." : "NO trae folio fiscal: queda registrado como gasto sin comprobante fiscal, que es distinto de no registrarlo.",
        b.metodo === "credito" ? "Viene a crédito: queda como fiado, y en Deudas se captura lo que se debe." : "",
        b.categoria !== "insumos" ? `Es de: ${CATEGORIAS_DE_EGRESO.find(([v]) => v === b.categoria)?.[1] || b.categoria}.` : "",
        detalle ? `\nLo que trae el papel:\n${detalle}` : "",
        rs.porque ? `\n${rs.porque}` : "",
        "\n¿Lo registro?",
      ].filter(Boolean).join("\n");
      if (!(await preguntar(aviso))) return;
      const eg = add("egresos", { ...b, registradoPor: { rol: session.role, id: session.id, nombre: session.nombre } });
      upd("lecturas", { ...lec, aplicado: { seccion: "egresos", id: eg.id, cuando: new Date().toISOString() } });

      // Y lo que se compró, ¿entró al almacén? Se PROPONE el enganche de cada
      // renglón; nada se carga solo. Dos fertilizantes parecidos no son el
      // mismo saco, y un costo mal enganchado se arrastra todo el año.
      // Con máquinas dadas de alta, se ofrece decir de una vez si fue para una (el balero, el aceite): va a su cuenta.
      if ((data.maquinaria || []).length > 0) setParaMaquina({ egresoId: eg.id, dice: `${b.proveedor ? `${b.proveedor}, ` : ""}${fmt(b.monto)}` });
      if (rs.sirven.length > 0) {
        setAlAlmacen({ lecturaId: lec.id, egresoId: eg.id, fecha: b.fecha, proveedor: b.proveedor, filas: filasParaAlmacen(lec) });
        setTab("nuevo");
        return;
      }
      avisar(`Listo: quedó el egreso de ${fmt(b.monto)}. El papel ya no se puede aplicar otra vez.`);
      if ((data.maquinaria || []).length > 0) setTab("nuevo");
      return;
    }

    if (prop.seccion === "maquinaria") {
      const maqs = data.maquinaria || [];
      if (maqs.length === 0) { avisar("No hay maquinaria registrada a la cual aplicarle la lectura."); return; }
      const cual = (await pedirTexto(`¿De cuál máquina es la lectura de ${b.lectura} hr?\n\n${maqs.map((m, i) => `${i + 1}. ${m.nombre}`).join("\n")}\n\nEscribe el número:`));
      const i = parseInt(cual, 10) - 1;
      if (!(i >= 0 && i < maqs.length)) return;
      const maq = maqs[i];
      const antes = ultimaLecturaDe(maq, data.actividades, { hasta: b.fecha || today() });   // también la que tecleó quien la maneja
      const rev = revisarHorometro({ lectura: b.lectura, lecturaAnterior: antes?.lectura, fecha: b.fecha || today(), fechaAnterior: antes?.fecha });
      // Se AVISA si algo no cuadra, pero no se bloquea ni se corrige: la
      // lectura se guarda marcada. El patrón de quién captura mal también
      // es información.
      if (rev.marcada && !(await preguntar(`${rev.dice}\n\nSe guarda igual y queda marcada. ¿Continúo?`))) return;
      upd("maquinaria", { ...maq, horometro: b.lectura, horometroFecha: b.fecha || today(), horometroMarcado: rev.marcada || false, horometroNota: rev.dice });
      upd("lecturas", { ...lec, aplicado: { seccion: "maquinaria", id: maq.id, cuando: new Date().toISOString() } });
      avisar(`Listo: ${maq.nombre} quedó en ${b.lectura} hr.`);
      return;
    }

    if (prop.seccion === "inventario") {
      const falta = [];
      if (b.reentradaDias === null) falta.push("días de reentrada");
      if (b.carenciaDias === null) falta.push("días de carencia al corte");
      const aviso = [
        `Se va a dar de alta "${b.nombre}" en el catálogo de agroquímicos.`,
        // Esto NO es un dato más: es seguridad de personas.
        falta.length
          ? `\nOJO: no se leyó ${falta.join(" ni ")}. Va a quedar en blanco, NO en cero: la app no va a decir que ya se puede entrar a la parcela ni que ya se puede cortar. Cáptalos de la etiqueta en cuanto puedas.`
          : `\nReentrada: ${b.reentradaDias} días · Carencia al corte: ${b.carenciaDias} días.`,
        "\n¿Lo doy de alta?",
      ].join("\n");
      if (!(await preguntar(aviso))) return;
      const it = add("inventario", { ...b, unidad: "L", existencia: 0, costo_unit: 0 });
      upd("lecturas", { ...lec, aplicado: { seccion: "inventario", id: it.id, cuando: new Date().toISOString() } });
      avisar(`Listo: "${b.nombre}" quedó en el catálogo.`);
      return;
    }

    avisar(`Todavía no se puede aplicar un papel de tipo "${lec.tipo}" por su cuenta.`);
  };

  // Carga al almacén SÓLO lo que la persona dejó marcado y enganchado.
  const cargarAlAlmacen = () => {
    if (!alAlmacen) return;
    const marcadas = alAlmacen.filas.filter(f => f.entra);
    const sinEnganchar = marcadas.filter(f => !f.insumoId && !f.alta);
    if (sinEnganchar.length > 0) {
      avisar(`Falta decir a qué insumo va: ${sinEnganchar.map(f => f.renglon.concepto).join(", ")}.\n\nElige uno del almacén o marca "dar de alta".`);
      return;
    }
    // Un artículo nuevo dice QUÉ ES. Antes entraba como «insumo» a secas, y un fungicida dado de alta así nunca pedía su
    // reentrada: la app sólo pregunta la etiqueta de lo que sabe que es agroquímico o nutrición.
    const sinDecirQueEs = marcadas.filter(f => !f.insumoId && f.alta && !CAT_LABEL[f.cat]);
    if (sinDecirQueEs.length > 0) {
      avisar(`Falta decir qué es: ${sinDecirQueEs.map(f => f.renglon.concepto).join(", ")}.\n\nDe eso depende, por ejemplo, que la app pida la reentrada de un agroquímico.`);
      return;
    }
    let cargados = 0;
    const avisos = [];
    for (const f of marcadas) {
      const cant = parseFloat(f.renglon.cantidad) || 0;
      if (cant <= 0) continue;
      let id = f.insumoId;
      if (!id) {
        // Alta nueva: entra con existencia 0 y enseguida se le carga la entrada.
        const nuevo = add("inventario", {
          nombre: f.renglon.concepto, cat: f.cat, emoji: CAT_EMOJI[f.cat],
          unidad: f.renglon.unidad || "pieza",
          existencia: 0, costo_unit: f.costoUnit || 0, minimo: 0,
        });
        id = nuevo.id;
      } else if (f.costoUnit !== null) {
        // Costo promedio ponderado: la urea de marzo a $580 y la de agosto a
        // $940 no son dos costos, son uno solo que se mueve.
        const it = (data.inventario || []).find(x => x.id === id);
        if (it) {
          // El promedio ya no se escribe en el catálogo: se calcula de las compras. Aquí sólo se avisa si queda incompleto.
          const prom = costoPromedio({ existencia: it.existencia, costoActual: it.costo_unit, entra: cant, costoEntrada: f.costoUnit });
          if (!prom.completo) avisos.push(`${it.nombre}: ${prom.porque}`);
        }
      }
      setInv(id, cant, {
        fecha: alAlmacen.fecha || today(),
        concepto: `Compra a ${alAlmacen.proveedor || "proveedor"} (del buzón de papeles)`, costoUnit: f.costoUnit,
        // Es la mercancía del gasto que ya quedó registrado con este papel: no es otro dinero que sale.
        egresoId: alAlmacen.egresoId, idFijo: `papel-${alAlmacen.lecturaId}-${f.i}`,
        registradoPor: { rol: session.role, id: session.id, nombre: session.nombre },
      });
      cargados++;
    }
    // Si TODO lo del papel entró al almacén, el gasto que se acaba de registrar es una compra para el almacén (inventario,
    // no gasto: cuenta cuando se usa). Lo dijo la persona al cargar cada renglón; antes quedaba «por clasificar» y había que
    // volver a decirlo en Finanzas. Si sólo entró una parte, queda por clasificar y se dice.
    const todo = cargados > 0 && marcadas.length === alAlmacen.filas.length && cargados === marcadas.length;
    const eg = (data.egresos || []).find(e => e.id === alAlmacen.egresoId);
    // El papel queda marcado: su mercancía ya entró (toda o la parte que se dijo). No se le vuelve a dar entrada.
    const lecCargada = (data.lecturas || []).find(l => l.id === alAlmacen.lecturaId);
    if (lecCargada && cargados > 0) upd("lecturas", { ...lecCargada, alAlmacen: { cuando: new Date().toISOString(), renglones: cargados, de: alAlmacen.filas.length, por: session.nombre } });
    const cambiado = cargados > 0 ? alCargarAlAlmacen(eg, { todo, quien: session.nombre, cuando: new Date().toISOString() }) : null; if (cambiado) upd("egresos", cambiado);
    const cola = avisos.length ? `\n\nOjo:\n${avisos.join("\n")}` : "";
    const parte = !todo && cargados > 0 ? "\n\nNo todo lo del papel entró al almacén: el gasto queda «por clasificar» en Finanzas → Resultados, para decir qué fue lo demás." : "";
    avisar(enPlural(`Listo: ${cargados} renglón(es) [entró|entraron] al almacén.${cola}${parte}`));
    setAlAlmacen(null); if (cargados > 0) setParaMaquina(null);
  };

  const limpiar = () => {
    setFoto(null); setTextoArchivo(null); setNombreArchivo(""); setLectura(null); setBorrador({}); setEditando(null);
    // Si llegaron varios compartidos, sigue el próximo; al acabar la fila se olvida la nota.
    if (colaRef.current.length) { const [sig, ...resto] = colaRef.current; colaRef.current = resto; setEnFila(resto.length); setTimeout(() => abrirArchivo(sig), 0); }
    else { setNota(""); setDeWhatsApp(null); }
  };
  useEffect(() => {
    if (!compartido?.papeles?.length) return;
    const [primero, ...resto] = compartido.papeles;
    colaRef.current = resto; setEnFila(resto.length); setNota(compartido.nota || ""); setDeWhatsApp({ total: compartido.papeles.length, noSirven: compartido.noSirven || 0 });
    setAlAlmacen(null); setEditando(null); setTab("nuevo"); abrirArchivo(primero);
  }, [compartido?.n]);
  // Abre un papel del buzón otra vez en «Revisa y corrige», con lo que se había confirmado.
  const revisarOtraVez = (l) => {
    setEditando(l); setFoto(l.foto || null); setTextoArchivo(null); setNombreArchivo(l.nombreArchivo || ""); setHuella(l.huella || null);
    setLectura({ tipo: l.tipo, campos: l.leido || l.campos || {}, transcripcion: l.transcripcion || "", renglones: l.renglones || [], noSeLeyo: l.noSeLeyo || [], fuente: l.fuente, avisos: l.avisos || [],
      pasos: [{ paso: "otra vez", dice: `Revisando otra vez un papel que ya estaba en el buzón (${l.estado}). Al guardar se corrige ese mismo papel; lo que decía antes queda en su historial.` }] });
    setTipoElegido(l.tipo && l.tipo !== "por identificar" ? l.tipo : "ticket"); setBorrador({ ...(l.campos || {}) }); setNota(l.nota || "");
    setTab("nuevo"); window.scrollTo?.(0, 0);
  };

  const camposAMostrar = [...new Set([
    ...(CAMPOS_ESPERADOS[tipoElegido] || []),
    ...Object.keys(borrador),
  ])];

  return (
    <div>
      <div className="top-bar">
        <button className="btn-ghost" onClick={onClose}>‹</button>
        <h2 style={{ flex: 1 }}>Buzón de papeles</h2>
      </div>
      <div className="tabs-pill">
        {[["nuevo", "Subir papel"], ["pendientes", `Por revisar${pendientes.length ? ` (${pendientes.length})` : ""}`], ["aprendido", "Lo aprendido"]].map(([v, lb]) => (
          <button key={v} className={`tab-pill${tab === v ? " active" : ""}`} onClick={() => setTab(v)}>{lb}</button>
        ))}
      </div>

      {tab === "nuevo" && (
        <div className="section-pad">
          {deWhatsApp && (lectura || leyendo) && (
            <div className="card" role="status" style={{ marginBottom: 10, padding: 12 }}>
              <div className="font-bold text-sm">Llegó compartido{deWhatsApp.total > 1 ? `: ${deWhatsApp.total - enFila} de ${deWhatsApp.total}` : ""}</div>
              <div className="text-xs text-muted">Revísalo y confírmalo; nada se registra solo.{enFila ? ` Al terminar sigue el próximo (${enFila} en fila).` : ""}{deWhatsApp.noSirven ? ` ${deWhatsApp.noSirven} de lo compartido no es un papel (audio, video…) y no se tomó.` : ""}</div>
            </div>
          )}
          {paraMaquina && (
            <div className="card ab" role="region" aria-label="¿Fue para una máquina?" style={{ marginBottom: 10 }}>
              <div className="card-title">¿Fue para una máquina o vehículo?</div>
              <div className="text-xs text-muted" style={{ marginBottom: 8 }}>El gasto ya quedó ({paraMaquina.dice}). Si fue una refacción, un aceite o el taller, di de cuál: se le carga a su cuenta y no entra al almacén.</div>
              <select className="inp" aria-label="De qué máquina fue el gasto" value="" onChange={e => {
                const m = (data.maquinaria || []).find(x => x.id === e.target.value), eg = (data.egresos || []).find(x => x.id === paraMaquina.egresoId); if (!m) return;
                const g = gastoDeMaquina(eg, m); avisar(g.dice); if (!g.ok) return;
                upd("egresos", { ...g.egreso, clasificadoPor: session.nombre, clasificadoEn: new Date().toISOString(), clasificadoAl: "decir de qué máquina fue, desde el buzón de papeles" });
                setParaMaquina(null); setAlAlmacen(null);
              }}><option value="">¿De cuál?</option>{enUso(data.maquinaria).map(m => <option key={m.id} value={m.id}>{m.nombre}</option>)}</select>
              <button className="btn btn-outline btn-sm" style={{ marginTop: 8, width: "auto" }} onClick={() => setParaMaquina(null)}>No fue para una máquina</button>
            </div>
          )}
          {alAlmacen && (
            <div className="card ab" style={{ marginBottom: 10 }}>
              <div className="card-title">¿Qué de esto entró al almacén?</div>
              <div className="text-xs text-muted mb-3">
                El egreso ya quedó. Esto es aparte: dice cuánto entró a la bodega y a qué costo.
                Nada se carga solo — desmarca lo que no haya entrado.{alAlmacen.filas.some(f => f.conLoDemas) ? (seRecuperaElIva(data.eventos) ? " El costo es lo que se pagó por cada cosa, sin el IVA que se recupera." : " El costo es lo que se pagó por cada cosa: lleva su parte del IVA y del descuento del papel.") : ""}
              </div>
              {alAlmacen.filas.map((f, idx) => (
                <div key={idx} className="card" style={{ padding: 10, marginBottom: 8 }}>
                  <div className="flex-b">
                    <label className="text-sm" style={{ display: "flex", alignItems: "center", gap: 6 }}>
                      <input type="checkbox" checked={f.entra}
                        onChange={e => setAlAlmacen(a => ({ ...a, filas: a.filas.map((x, j) => j === idx ? { ...x, entra: e.target.checked } : x) }))} />
                      <b>{f.renglon.cantidad} {f.renglon.unidad || ""}</b> {f.renglon.concepto}
                    </label>
                    <span className="text-xs text-muted">{f.costoUnit !== null ? `${fmt(f.costoUnit)} c/u` : "sin costo"}</span>
                  </div>
                  {f.entra && (
                    <>
                      <div className="text-xs" style={{ color: f.sugerencia.seguro ? "var(--safe)" : "var(--gold)", margin: "4px 0" }}>
                        {f.sugerencia.porque}
                      </div>
                      <select className="inp" value={f.alta ? "__alta__" : f.insumoId}
                        onChange={e => {
                          const v = e.target.value;
                          setAlAlmacen(a => ({ ...a, filas: a.filas.map((x, j) => j === idx ? { ...x, insumoId: v === "__alta__" ? "" : v, alta: v === "__alta__" } : x) }));
                        }}>
                        <option value="">— elige a qué insumo va —</option>
                        {(data.inventario || []).map(i => <option key={i.id} value={i.id}>{i.nombre} ({i.existencia} {i.unidad})</option>)}
                        <option value="__alta__">+ Darlo de alta como insumo nuevo</option>
                      </select>
                      {f.alta && <select className="inp" style={{ marginTop: 6 }} aria-label={`Qué es ${f.renglon.concepto}`} value={f.cat || ""}
                        onChange={e => setAlAlmacen(a => ({ ...a, filas: a.filas.map((x, j) => j === idx ? { ...x, cat: e.target.value } : x) }))}>
                        <option value="">— ¿qué es? —</option>
                        {Object.keys(CAT_LABEL).map(c => <option key={c} value={c}>{CAT_LABEL[c]}</option>)}
                      </select>}
                      {f.costoUnit === null && (
                        <div className="text-xs" style={{ color: "var(--gold)", marginTop: 4 }}>
                          Este renglón no trae importe o cantidad, así que no se puede sacar su costo.
                          Entra la cantidad, pero el costo del insumo se queda como estaba.
                        </div>
                      )}
                    </>
                  )}
                </div>
              ))}
              <div className="gap-row">
                <button className="btn btn-accent" style={{ flex: 1 }} onClick={cargarAlAlmacen}>Cargar al almacén</button>
                <button className="btn btn-outline" style={{ flex: "0 0 auto" }} onClick={() => setAlAlmacen(null)}>Ahora no</button>
              </div>
              <div className="text-xs text-muted mt-2">
                Si dices "ahora no", el egreso se queda igual: sólo no se toca el inventario. Si no sabes si esto llegó a
                la bodega, di "ahora no": la app se lo pregunta a la administración del rancho en su inicio, y quien lo sepa
                le da entrada después.
              </div>
            </div>
          )}
          {!alAlmacen && !lectura && !leyendo && (
            <div className="card ab">
              <div className="card-title">Sube el papel</div>
              <div className="text-xs text-muted mb-3">
                Tómale la foto y ya. No hace falta que digas qué es ni que teclees nada:
                el sistema propone y tú corriges lo que esté mal.
              </div>
              <input ref={fileRef} type="file" accept="image/*,.xml,.csv,.txt,.pdf,.xlsx,.xls" capture="environment" style={{ display: "none" }} onChange={tomarArchivo} />
              <button className="btn btn-accent" onClick={() => fileRef.current?.click()}>
                <Ic e="📷" /> Tomar foto o elegir archivo
              </button>
              <div className="text-xs text-muted mt-3">
                Se admiten <b>foto, PDF, XML, CSV y texto</b>. Si tienes el <b>XML</b> de la
                factura, sube ése: se lee exacto, sin señal y sin costo. Un <b>PDF</b> del
                contador casi siempre trae su texto adentro y también se lee gratis. La foto
                es para lo que no tiene otra.
              </div>
            </div>
          )}

          {leyendo && (
            <div className="card" style={{ textAlign: "center", padding: 28 }}>
              <span className="spinner" /> <div className="text-sm mt-2">Leyendo el papel…</div>
            </div>
          )}

          {lectura && (
            <>
              {foto && <Foto src={foto} alt="papel" style={{ width: "100%", borderRadius: 12, marginBottom: 10, maxHeight: 260, objectFit: "contain", background: "var(--card-2, #0002)" }} />}

              {/* Por qué el sistema hizo lo que hizo. Un resultado sin
                  explicación sólo se puede obedecer o ignorar. */}
              <div className="card" style={{ padding: 12, marginBottom: 10 }}>
                <div className="card-title" style={{ marginBottom: 6 }}>Cómo se leyó</div>
                {lectura.fuente && <div className="text-xs" style={{ color: "var(--accent)", marginBottom: 4 }}>{EXPLICA_FUENTE[lectura.fuente] || lectura.fuente}</div>}
                {(lectura.pasos || []).map((p, i) => (
                  <div key={i} className="text-xs text-muted">· {p.dice}</div>
                ))}
                {(lectura.avisos || []).map((a, i) => (
                  <div key={`a${i}`} className="text-xs" style={{ color: "var(--gold)" }}>⚠ {a}</div>
                ))}
              </div>

              {/* Lo que NO se leyó, por su nombre. Un dato que falta no es un cero. */}
              {(lectura.noSeLeyo || []).length > 0 && (
                <div className="card" style={{ padding: 12, marginBottom: 10, borderLeft: "3px solid var(--red)" }}>
                  <div className="text-sm" style={{ color: "var(--red)", fontWeight: 700 }}>No se alcanzó a leer:</div>
                  <div className="text-xs text-muted">{lectura.noSeLeyo.map(etiquetaCampo).join(" · ")}</div>
                  <div className="text-xs text-muted mt-2">Están vacíos abajo. Si los sabes, tecléalos; si no, se guarda así y queda constancia de que faltan.</div>
                </div>
              )}

              <div className="card ab">
                <div className="card-title">{editando ? "Revisa otra vez y corrige" : "Revisa y corrige"}</div>
                {editando && <div className="text-xs text-muted" style={{ marginBottom: 8 }}>Ya estaba en el buzón como «{editando.estado}». Lo que guardes corrige ese mismo papel; lo de antes queda en su historial.</div>}
                <div className="form-group"><label className="form-label">¿Qué es este papel?</label>
                  <select className="inp" value={tipoElegido} onChange={e => setTipoElegido(e.target.value)}>
                    {TIPOS_PAPEL_UI.map(([v, lb]) => <option key={v} value={v}>{lb}</option>)}
                  </select>
                </div>
                <div className="form-group"><label className="form-label">¿Para qué fue? <span className="text-muted">(opcional)</span></label>
                  <input className="inp" value={nota} placeholder="Ej: muelles para la camioneta" onChange={e => setNota(e.target.value)} />
                </div>
                {camposAMostrar.map(k => (
                  <div key={k} className="form-group">
                    <label className="form-label">
                      {etiquetaCampo(k)}
                      {(lectura.noSeLeyo || []).includes(k) && <span style={{ color: "var(--red)" }}> — no se leyó</span>}
                    </label>
                    <input
                      className="inp"
                      type={k === "fecha" ? "date" : "text"}
                      value={borrador[k] ?? ""}
                      placeholder={(lectura.noSeLeyo || []).includes(k) ? "Falta este dato" : ""}
                      onChange={e => setBorrador(b => ({ ...b, [k]: e.target.value }))}
                    />
                  </div>
                ))}
                {(lectura.renglones || []).length > 0 && (
                  <div className="mb-2">
                    <div className="form-label">Lo que trae el papel</div>
                    {lectura.renglones.map((r, i) => (
                      <div key={i} className="flex-b text-sm" style={{ marginBottom: 2 }}>
                        <span className="text-muted">{r.cantidad ?? "?"} {r.unidad || ""} · {r.concepto}</span>
                        <span>{r.importe != null ? fmt(r.importe) : "—"}</span>
                      </div>
                    ))}
                  </div>
                )}
                <div className="gap-row">
                  <button className="btn btn-accent" style={{ flex: 1 }} onClick={() => { const r = guardar("confirmada"); if (r) aplicar(r); }}>Confirmar y aplicar</button>
                  <button className="btn btn-outline" style={{ flex: "0 0 auto" }} onClick={() => guardar("confirmada")}>Sólo confirmar</button>
                </div>
                <button className="btn-ghost text-xs mt-2" onClick={() => guardar("por revisar")}>Guardar sin revisar, para después</button>
                <div className="text-xs text-muted mt-2">
                  "Confirmar y aplicar" lo convierte en el movimiento que le toca —un egreso, una
                  lectura de horómetro, una ficha de agroquímico— y te enseña qué va a hacer antes
                  de hacerlo. Un papel se aplica una sola vez.
                </div>
                <button className="btn-ghost text-xs mt-2" onClick={limpiar}>Descartar y empezar de nuevo</button>
              </div>
            </>
          )}
        </div>
      )}

      {tab === "pendientes" && (
        <div className="section-pad">
          {pendientes.length === 0 && porEntrar.length === 0 && <div className="text-muted text-sm" style={{ textAlign: "center", padding: "32px 0" }}>No hay papeles esperando revisión.</div>}
          {porEntrar.length > 0 && <div className="card" style={{ padding: 12 }} role="region" aria-label="Papeles sin entrada al almacén">
            <div className="card-title" style={{ marginBottom: 4 }}>Ya son un gasto; falta su entrada al almacén ({porEntrar.length})</div>
            <div className="text-xs text-muted" style={{ marginBottom: 8 }}>Si lo que traen llegó a la bodega, dale entrada para que el almacén lo tenga en existencia y con su precio. Si no entró al almacén, se dice en Finanzas → Resultados.</div>
            {porEntrar.map(l => { const e = egresoDe(l); return (
              <div key={l.id} className="list-item">
                <div className="li-body"><div className="li-title">{l.campos?.emisor || e?.proveedor || "Papel"}</div><div className="li-sub">{fechaDicha(e?.fecha)} · {fmt(e?.monto)} · {renglonesAplicables(l).sirven.length}{enPlural(" renglón(es)", renglonesAplicables(l).sirven.length)}</div></div>
                <button className="btn btn-outline btn-sm" style={{ width: "auto" }} aria-label={`Dar entrada al almacén: ${l.campos?.emisor || "papel"}`} onClick={() => abrirAlmacenDe(l)}>Dar entrada</button>
              </div>); })}
          </div>}
          {pendientes.map(l => (
            <div key={l.id} className="card" style={{ padding: 12 }}>
              <div className="flex-b">
                <div className="font-bold text-sm">{l.campos?.emisor || l.nombreArchivo || "Papel sin identificar"}</div>
                <span className={`badge badge-${l.estado === "no se pudo leer" ? "red" : "gold"}`}>{l.estado}</span>
              </div>
              <div className="text-xs text-muted">{fechaDicha(l.fecha)} · {l.tipo}{aNumero(l.campos?.total) ? ` · ${fmt(aNumero(l.campos.total))}` : ""}</div>
              {loQueFalta(l).length > 0 && (
                <div className="text-xs" style={{ color: "var(--red)", marginTop: 3 }}>Falta: {loQueFalta(l).map(etiquetaCampo).join(", ")}</div>
              )}
              {l.foto && <Foto src={l.foto} alt="papel" style={{ width: "100%", borderRadius: 10, marginTop: 8, maxHeight: 160, objectFit: "cover" }} />}
              {sigueAplicado(l, data)
                ? <div className="text-xs" style={{ color: "var(--safe)", marginTop: 6 }}>Ya se aplicó como {l.aplicado.seccion}. Para corregirlo, cancela ese movimiento con su motivo y aquí se podrá revisar otra vez.</div>
                : <>
                    {yaSeAplico(l) && <div className="text-xs" style={{ color: "var(--gold)", marginTop: 6 }}>Su movimiento se canceló: revísalo otra vez y vuelve a aplicarlo.</div>}
                    <div className="gap-row mt-2">
                      {!yaSeAplico(l) && <button className="btn btn-outline btn-sm" onClick={() => aplicar(l)}>Aplicar</button>}
                      {sePuedeRevisarOtraVez(l, data) && <button className="btn btn-outline btn-sm" aria-label={`Revisar otra vez: ${l.campos?.emisor || l.nombreArchivo || "papel"}`} onClick={() => revisarOtraVez(l)}>Revisar otra vez</button>}
                    </div>
                  </>}
            </div>
          ))}
        </div>
      )}

      {tab === "aprendido" && (
        <div className="section-pad">
          {/* La medida que importa no es cuántas propuso: esa sube sola con
              proponer más, aunque se proponga mal. */}
          <div className="card" style={{ padding: 12, marginBottom: 10 }}>
            <div className="card-title" style={{ marginBottom: 6 }}>Qué tan bien está leyendo</div>
            {medida.tasa === null ? (
              <div className="text-sm text-muted">
                Todavía no hay ninguna lectura revisada, así que no se puede decir qué tan bien lee.
                {medida.propuestas > 0 && enPlural(` Hay ${medida.propuestas} papel(es) esperando revisión.`)}
              </div>
            ) : (
              <>
                <div className="text-sm">
                  De <b>{medida.revisadas}</b> lecturas revisadas, <b>{medida.sobrevivieron}</b> quedaron
                  tal cual y <b>{medida.corregidas}</b> hubo que corregirlas.
                </div>
                <div className="text-xs text-muted mt-2">
                  Se cuenta lo que sobrevivió sin que nadie lo tocara, no cuántas propuso.
                  {medida.sinRevisar > 0 && ` (${medida.sinRevisar} sin revisar todavía, y ésas no cuentan.)`}
                </div>
              </>
            )}
          </div>

          <div className="text-xs text-muted mb-3" style={{ paddingLeft: 4 }}>
            Proveedores que el sistema ya sabe leer solo. Guarda junto a qué palabra estaba
            cada dato, nunca el valor.
          </div>
          {patrones.length === 0 && <div className="text-muted text-sm" style={{ textAlign: "center", padding: "32px 0" }}>Todavía no ha aprendido a ninguno. Confirma un papel y aparecerá aquí.</div>}
          {patrones.map(p => (
            <div key={p.id} className="card" style={{ padding: 12 }}>
              <div className="flex-b"><div className="font-bold text-sm">{p.emisor}</div><span className="badge badge-green">{p.tipo}</span></div>
              {p.rfc && <div className="text-xs text-muted">{p.rfc}</div>}
              <div className="text-xs text-muted mt-2">
                {Object.keys(p.campos || {}).length > 0
                  ? `Sabe encontrar: ${Object.keys(p.campos).map(etiquetaCampo).join(", ")}`
                  : "Lo reconoce por su nombre y RFC, pero todavía no ha aprendido a leerle un papel impreso: para eso hace falta confirmar una foto o un texto suyo."}
              </div>
              <div className="text-xs text-muted">
                Leído {p.aciertos || 0} vez(ces){p.correcciones ? ` · corregido ${p.correcciones}` : ""}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default BuzonPapeles;

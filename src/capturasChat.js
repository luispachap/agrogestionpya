// LAS CAPTURAS DE PANTALLA DEL GRUPO (Luis, 6 dic: «o le mando screenshots del grupo»). La gente del rancho dice las cosas
// en el grupo de WhatsApp; Luis toma la captura y la manda en la conversación con AgroGestión. Se lee con IA SÓLO cuando
// él lo pide («Es captura de un chat»), y de la lectura salen los mensajes uno por uno: quién lo dijo, cuándo y qué. Cada
// mensaje pasa por el MISMO camino que lo que se escribe en el chat: sólo propone, la plática no cuenta, y nada se guarda
// sin que alguien lo confirme. Este archivo es puro: sólo acomoda lo leído.
//
// Reglas:
// · Quien firmó la propuesta es quien la confirma; quien lo DIJO en el grupo se anota tal como aparece en la captura
//   (`delGrupo.quien`), sin ligarlo solo a nadie del catálogo: un nombre de WhatsApp no es una persona del rancho.
// · El día sale de la captura («hoy», «ayer» o la fecha que enseña el chat), contado desde el día en que se mandó la
//   captura. Si la captura no lo enseña, se toma ese día y se DICE: puede ser de antes.
// · Fotos, audios y stickers no se inventan: se dicen y se saltan.
import { sumarDias, fechaDicha } from "./calculos.js";

const FECHA = /^\d{4}-\d{2}-\d{2}$/, HORA = /^(\d{1,2}):(\d{2})/;
const SIN_TEXTO = /^\[(foto|audio|sticker|video|imagen|documento)\]$/i;

// `lectura` = lo que devolvió leerPapel con tipo «conversacion»; `dia` = el día en que se mandó la captura.
export function mensajesDeLaCaptura(lectura, { dia } = {}) {
  const crudos = Array.isArray(lectura?.campos?.mensajes) ? lectura.campos.mensajes : [];
  const mensajes = [], saltados = [];
  crudos.forEach((x, k) => {
    const texto = String(x?.texto ?? "").trim();
    if (!texto || SIN_TEXTO.test(texto)) { saltados.push({ k, quien: x?.quien || null, porque: texto ? `es ${texto.slice(1, -1).toLowerCase()}, no texto` : "no trae texto" }); return; }
    const d = String(x?.dia ?? "").trim().toLowerCase();
    let fecha = null;
    if (d === "hoy") fecha = dia || null;
    else if (d === "ayer") fecha = dia ? sumarDias(dia, -1) : null;
    else if (FECHA.test(d) && (!dia || d <= dia)) fecha = d;
    const h = String(x?.hora ?? "").match(HORA);
    const hora = h && Number(h[1]) < 24 && Number(h[2]) < 60 ? `${h[1].padStart(2, "0")}:${h[2]}` : null;
    const quien = x?.quien && String(x.quien).trim() ? String(x.quien).trim().slice(0, 60) : null;
    mensajes.push({ k, quien, fecha: fecha || dia || null, fechaSupuesta: !fecha, hora, texto: texto.slice(0, 1000) });
  });
  return { mensajes, saltados };
}

// El «cuando» con que se clasifica cada mensaje: su día y su hora (hora de México), o el del mensaje que trajo la captura.
export const cuandoDe = (msj, respaldo) => (msj.fecha ? `${msj.fecha}T${msj.hora || "12:00"}:00-06:00` : respaldo);

// Lo que se le pega a cada propuesta para que se sepa de dónde salió.
export const origenDelGrupo = (msj, cuando = null) => ({ k: msj.k, quien: msj.quien, fecha: msj.fecha, hora: msj.hora, cuando, texto: msj.texto, fechaSupuesta: msj.fechaSupuesta });

// Cada mensaje de la captura numera sus propuestas desde 0; dentro del mensaje del chat tienen que ser únicas (la
// pantalla y la confirmación las encuentran por su número). El mensaje k usa del 100·(k+1) en adelante.
export const numeroEnLaCaptura = (k, i) => (i == null ? i : 100 * (k + 1) + i);

// Quién lo dijo, para el rastro de lo que se registre: el nombre tal como sale en la captura, dicho que fue en el grupo.
export const quienLoDijo = (g, quienMando) => (g?.quien && g.quien !== "yo" ? `${g.quien} (en el grupo)` : g?.quien === "yo" ? `${quienMando || "Quien mandó la captura"} (en el grupo)` : "Alguien en el grupo");

export function decirDelGrupo(g) {
  if (!g) return "";
  const cuando = [g.fecha ? `el ${fechaDicha(g.fecha)}` : "", g.hora ? `a las ${g.hora}` : ""].filter(Boolean).join(" ");
  return `Lo dijo ${g.quien === "yo" ? "quien tomó la captura" : g.quien || "alguien (no se ve el nombre)"} en el grupo${cuando ? ` ${cuando}` : ""}${g.fechaSupuesta ? " (la captura no enseña el día: se tomó el día en que se mandó; revísalo)" : ""}.`;
}

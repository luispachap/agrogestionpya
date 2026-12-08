// ENVIADO · RECIBIDO · LEÍDO (Luis, 8 dic: «confirmaciones de envío y de lectura como en el WhatsApp… también para los
// grupos… decir si alguien leyó o no algo, si se envió o no, si se recibió o no»). Hoja 61.
//
// De cada persona y conversación se sabe hasta qué mensaje RECIBIÓ (su teléfono ya lo bajó) y hasta cuál LEYÓ (abrió la
// conversación con ese mensaje a la vista). De ahí sale el estado de cada mensaje mío:
//   por subir · no subió  → lo dice el aparato (ya existía)
//   enviado               → ya está en la base
//   recibido              → todos los demás ya lo bajaron
//   leído                 → todos los demás ya lo vieron
// En un grupo se dice cuántos van («leído por 2 de 4») y, al tocarlo, quién sí, quién sólo lo recibió y quién ni eso.
// Lo que NO se sabe no se inventa: de un puesto completo (o de la general) no se sabe cuánta gente es, así que ahí se
// cuenta a quienes han dejado marca y no se dice «de cuántos». Y «recibido» quiere decir que su app lo bajó: con la app
// cerrada el aviso le llega al teléfono, pero la marca se pone hasta que la abre. Nada de esto toca dinero ni registros.

export const ESTADOS = { enviado: "Enviado", recibido: "Recibido", leido: "Leído" };

// Lo que hay que marcar de esta persona en esta conversación, o null si no cambia nada. `mensajes`: los de la conversación.
export function queMarcar({ previa = null, mensajes = [], yo, abierta = false }) {
  if (!yo?.id) return null;
  const deOtros = mensajes.filter(m => m && m.cuando && m.de?.id !== yo.id && !m.delAsistente);
  const ultimo = deOtros.reduce((u, m) => (String(m.cuando) > u ? String(m.cuando) : u), "");
  if (!ultimo) return null;
  const recibido = ultimo > String(previa?.recibido || "") ? ultimo : String(previa?.recibido || "");
  const leido = abierta && ultimo > String(previa?.leido || "") ? ultimo : String(previa?.leido || "");
  if (recibido === String(previa?.recibido || "") && leido === String(previa?.leido || "")) return null;
  return { recibido, leido };
}

// El estado de UN mensaje mío. `lecturas`: los renglones de esa conversación; `conversacion`: con sus miembros.
export function estadoDeMensaje(mensaje, { lecturas = [], conversacion = null, yo }) {
  const cuando = String(mensaje?.cuando || "");
  const personas = (conversacion?.miembros || []).filter(m => m.tipo !== "rol" && m.id && m.id !== yo?.id);
  const hayPuestos = !conversacion || conversacion.id === "general" || (conversacion.miembros || []).some(m => m.tipo === "rol");
  const marcas = new Map(lecturas.filter(l => l.miembro && l.miembro !== yo?.id).map(l => [l.miembro, l]));
  // A quiénes se espera: las personas nombradas; con puestos, además quien haya dejado marca.
  const esperados = new Map(personas.map(m => [m.id, m.nombre || "Alguien"]));
  if (hayPuestos) for (const [id, l] of marcas) if (!esperados.has(id)) esperados.set(id, l.nombre || "Alguien");
  const leyeron = [], recibieron = [], faltan = [];
  for (const [id, nombre] of esperados) {
    const l = marcas.get(id);
    if (l && String(l.leido || "") >= cuando) leyeron.push(nombre);
    else if (l && String(l.recibido || "") >= cuando) recibieron.push(nombre);
    else faltan.push(nombre);
  }
  const total = esperados.size, seSabeElTotal = !hayPuestos;
  const todos = (n) => total > 0 && n === total && seSabeElTotal;
  const estado = todos(leyeron.length) ? "leido" : todos(leyeron.length + recibieron.length) ? "recibido"
    : !seSabeElTotal && leyeron.length ? "leido_por_algunos" : !seSabeElTotal && recibieron.length ? "recibido_por_algunos" : "enviado";
  const deGrupo = total > 1 || hayPuestos;
  let dice = ESTADOS[estado] || "";
  if (estado === "leido_por_algunos") dice = `Leído por ${leyeron.length}`;
  else if (estado === "recibido_por_algunos") dice = `Recibido por ${recibieron.length}`;
  else if (deGrupo && seSabeElTotal && estado !== "leido" && (leyeron.length || recibieron.length)) dice = leyeron.length ? `Leído por ${leyeron.length} de ${total}` : `Recibido por ${recibieron.length} de ${total}`;
  return { estado, dice, palomitas: estado === "enviado" ? 1 : 2, enColor: estado === "leido", deGrupo, seSabeElTotal, total, leyeron, recibieron, faltan };
}

// Dos marcas de la misma persona (de dos aparatos) se juntan: vale la más adelantada de cada una.
export function unirLectura(a, b) {
  if (!a) return b || null; if (!b) return a;
  const mayor = (x, y) => (String(x || "") > String(y || "") ? x : y) || "";
  const leido = mayor(a.leido, b.leido);
  return { ...a, ...b, nombre: b.nombre || a.nombre || "", leido, recibido: mayor(mayor(a.recibido, b.recibido), leido) };
}

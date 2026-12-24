// ════════════════════════════════════════════════════════════════════════════════════════════════════════════
//  LO QUE VA EN CAMINO A LA NUBE QUEDA ANOTADO (24 dic).
//
//  Con señal, lo que se guarda sale derecho a la nube, sin pasar por la cola. Si la app se cerraba antes de que la nube contestara
//  (con la señal del rancho puede tardar medio minuto), nadie lo volvía a mandar: en ese teléfono se veía guardado y en los demás no
//  existía, y nada lo decía.
//
//  Aquí se anota QUÉ registro va en camino —cuál es, no lo que dice— y se borra cuando la nube contesta o cuando pasa a la cola. Al
//  volver a abrir la app, lo que siga anotado se manda otra vez con lo que el teléfono tenga de ese registro (`deAntes`, y en App.jsx
//  la operación "rescate"). Casi siempre sí había llegado y sólo se perdió la respuesta: por eso, al rescatar, si la nube ya lo tiene
//  igual o más nuevo no se le encima nada (`subirRegistro` con `rescate`, src/subir.js).
//
//    leer() / escribir(lista)   donde vive la nota en el teléfono (LLAVES.camino). Si no hay espacio, la app sigue como si no hubiera nota.
//    sale(op, sec, id)          va en camino (o esperando su turno detrás de otro)      llego(sec, id)   ya no hay que cuidarlo
//    tiene(sec, id)             ¿va en camino? (lo que baja de la nube no se lo pisa: `mezclarConNube`)
//    cuantos(ms)                los que llevan más de ese rato sin respuesta: la barra los cuenta como "por subir"
//    deAntes()                  lo que quedó pendiente de la vez pasada y no se ha vuelto a guardar en ésta
// ════════════════════════════════════════════════════════════════════════════════════════════════════════════
const MUCHOS = 200, JUNTAR_MS = 250;
export function libretaDeCamino({ leer = () => [], escribir = () => {} } = {}) {
  const van = new Map();                       // sec|id → { op: "va" | "del", desde }
  let nota = []; try { nota = leer(); } catch { /* una nota rota es como si no hubiera */ }
  for (const n of Array.isArray(nota) ? nota : []) { const m = /^(va|del)\|([^|]+)\|([\s\S]+)$/.exec(typeof n === "string" ? n : ""); if (m) van.set(`${m[2]}|${m[3]}`, { op: m[1], desde: 0 }); }
  const quedaron = new Set(van.keys());
  // Lo que sale se escribe en el instante; lo que llega puede esperar tantito (mandarlo de más no hace daño). Y si van cientos de un
  // jalón (meter un documento), se escribe cada cuarto de segundo y no una vez por cada uno.
  let reloj = null, para = 0;
  const apuntar = (ms) => {
    const cuando = Date.now() + ms; if (reloj && para <= cuando) return;
    clearTimeout(reloj); para = cuando;
    reloj = setTimeout(() => { reloj = null; try { escribir([...van].map(([k, { op }]) => `${op}|${k}`)); } catch { /* sin espacio */ } }, ms);
  };
  return {
    sale(op, sec, id) { const k = `${sec}|${id}`; quedaron.delete(k); van.set(k, { op: op === "del" ? "del" : "va", desde: Date.now() }); apuntar(van.size > MUCHOS ? JUNTAR_MS : 0); },
    llego(sec, id) { const k = `${sec}|${id}`; quedaron.delete(k); if (van.delete(k)) apuntar(JUNTAR_MS); },
    tiene: (sec, id) => van.has(`${sec}|${id}`),
    cuantos: (ms) => { const limite = Date.now() - ms; let n = 0; for (const { desde } of van.values()) if (desde <= limite) n++; return n; },
    deAntes: () => [...quedaron].map(k => { const i = k.indexOf("|"); return { op: van.get(k).op, sec: k.slice(0, i), id: k.slice(i + 1) }; }),
  };
}

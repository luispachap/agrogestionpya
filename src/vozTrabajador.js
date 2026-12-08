// El trabajo pesado de pasar una nota de voz a texto corre AQUÍ, fuera de la pantalla, para que la app no se trabe
// mientras tanto. Lo llama src/vozLocal.js. El modelo se baja una vez y queda guardado en el teléfono.
import { pipeline, env } from "@huggingface/transformers";
env.allowLocalModels = false;
let tubo = null, cual = "";
self.onmessage = async (ev) => {
  const { id, modelo, muestras } = ev.data || {};
  try {
    if (!tubo || cual !== modelo) {
      const pesos = new Map();
      tubo = await pipeline("automatic-speech-recognition", modelo, {
        dtype: "q8",
        progress_callback: (p) => {
          if (p.status !== "progress" || !p.total) return;
          pesos.set(p.file, [p.loaded, p.total]);
          let ya = 0, todo = 0; for (const [a, b] of pesos.values()) { ya += a; todo += b; }
          self.postMessage({ id, avance: { bajado: ya, total: todo } });
        },
      });
      cual = modelo;
    }
    self.postMessage({ id, avance: { oyendo: true } });
    const r = await tubo(muestras, { language: "spanish", task: "transcribe", chunk_length_s: 30, stride_length_s: 5 });
    self.postMessage({ id, texto: String(Array.isArray(r) ? r.map(x => x.text).join(" ") : r.text || "").trim() });
  } catch (e) {
    self.postMessage({ id, error: String(e?.message || e) });
  }
};

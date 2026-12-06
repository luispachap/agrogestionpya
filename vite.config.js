import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// La lista de las piezas de ESTA versión (/piezas.json). El trabajador de servicio la lee al cambiar de versión para
// quitar del teléfono las pantallas de versiones anteriores, que ya nadie va a pedir (public/sw.js).
const listaDePiezas = () => ({
  name: "lista-de-piezas",
  generateBundle(_, bundle) {
    this.emitFile({ type: "asset", fileName: "piezas.json", source: JSON.stringify(Object.keys(bundle).filter((f) => f.startsWith("assets/")).sort().map((f) => "/" + f)) });
  },
});

export default defineConfig({
  plugins: [react(), listaDePiezas()],
  // La librería de criptografía (sólo la usa quien abre la e.firma para la descarga del SAT) sale con su propio nombre:
  // si saliera como «index-…» se confundiría con el archivo principal, que es el que dice la versión.
  build: { outDir: "dist", rollupOptions: { output: { manualChunks: (id) => (id.includes("node_modules/node-forge/") ? "forge" : undefined) } } },
});

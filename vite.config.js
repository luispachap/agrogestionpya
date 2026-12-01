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
  build: { outDir: "dist" },
});

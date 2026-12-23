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
  // La batería levanta dos servidores a la vez: cada uno con su propia memoria para no pisarse.
  ...(process.env.CACHE_VITE ? { cacheDir: process.env.CACHE_VITE } : {}),
  plugins: [react(), listaDePiezas()],
  // La librería de criptografía (sólo la usa quien abre la e.firma para la descarga del SAT) sale con su propio nombre:
  // si saliera como «index-…» se confundiría con el archivo principal, que es el que dice la versión.
  // LOS TELÉFONOS DEL RANCHO MANDAN (22 dic): Vite 8, por omisión, ya sólo compila para navegadores recientes. Se queda lo
  // mismo que con Vite 5 (Chrome 87, Safari 14): un teléfono que hoy abre la app la tiene que seguir abriendo.
  build: { outDir: "dist", target: ["es2020", "edge88", "firefox78", "chrome87", "safari14"], rollupOptions: { output: { manualChunks: (id) => (id.includes("node_modules/node-forge/") ? "forge" : undefined) } } },
});

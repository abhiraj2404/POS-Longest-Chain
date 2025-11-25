import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { fileURLToPath } from "url";
import path from "path";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "dagre": path.resolve(__dirname, "node_modules/@dagrejs/dagre/dist/dagre.js"),
      "@dagrejs/dagre": path.resolve(__dirname, "node_modules/@dagrejs/dagre/dist/dagre.js"),
      "graphlib": path.resolve(__dirname, "node_modules/@dagrejs/graphlib/dist/graphlib.js"),
      "@dagrejs/graphlib": path.resolve(__dirname, "node_modules/@dagrejs/graphlib/dist/graphlib.js")
    }
  },
  optimizeDeps: {
    include: ["recharts"]
  },
  build: {
    commonjsOptions: {
      include: [/node_modules/],
      transformMixedEsModules: true
    }
  }
});

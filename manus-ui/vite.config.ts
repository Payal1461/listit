import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import path from "node:path";
import { defineConfig } from "vite";

// `npm run build` writes the screens into app/static/home, which FastAPI serves.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  root: path.resolve(import.meta.dirname, "client"),
  base: "/static/home/",
  publicDir: false,
  build: { outDir: path.resolve(import.meta.dirname, "../app/static/home"), emptyOutDir: false },
});

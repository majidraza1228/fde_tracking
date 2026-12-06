import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// base "./" keeps the static build portable (GitHub Pages, Netlify, Vercel, or a plain folder).
export default defineConfig({
  plugins: [react()],
  base: "./",
});

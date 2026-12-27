import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      "/track-event": "http://127.0.0.1:5000",
      "/api": "http://127.0.0.1:5000",
      "/static": "http://127.0.0.1:5000",
      "/admin/stats": "http://127.0.0.1:5000",
      "/admin/appointments": "http://127.0.0.1:5000",
    },
  },
  build: { outDir: "dist", sourcemap: false, assetsInlineLimit: 0 },
});

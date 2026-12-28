import basicSsl from "@vitejs/plugin-basic-ssl";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// const BACKEND_HTTP = "https://d1ewdmbxvg1zwv.cloudfront.net";
// const BACKEND_WS = "wss://d1ewdmbxvg1zwv.cloudfront.net";

const BACKEND_HTTP = "http://localhost:3000";
const BACKEND_WS = "ws://localhost:3000";

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), basicSsl()],
  server: {
    port: 5173,
    proxy: {
      "/api": { target: BACKEND_HTTP, changeOrigin: true },
      "/ws": { target: BACKEND_WS, ws: true, changeOrigin: true },
    },
  },
});

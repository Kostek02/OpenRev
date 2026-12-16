import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const api = process.env.OPENREV_API || "http://localhost:3000";

/** Proxy must advertise the browser host so OpenRev's Origin CSRF check matches (5173 ≠ 3000). */
function proxyToApi() {
  return {
    target: api,
    changeOrigin: true,
    configure(proxy: { on: (event: string, fn: (...args: unknown[]) => void) => void }) {
      proxy.on("proxyReq", (...args: unknown[]) => {
        const proxyReq = args[0] as { setHeader: (k: string, v: string) => void };
        const req = args[1] as { headers: { host?: string } };
        const host = req.headers.host || "localhost:5173";
        proxyReq.setHeader("x-forwarded-host", host);
        proxyReq.setHeader("x-forwarded-proto", "http");
      });
    },
  };
}

export default defineConfig({
  root: "src/dashboard",
  publicDir: "public",
  plugins: [react(), tailwindcss()],
  build: {
    outDir: "../../dist/public",
    emptyOutDir: true,
    chunkSizeWarningLimit: 900,
  },
  server: {
    port: 5173,
    proxy: {
      "/api": proxyToApi(),
      "/js": proxyToApi(),
      "/mcp": proxyToApi(),
    },
  },
});

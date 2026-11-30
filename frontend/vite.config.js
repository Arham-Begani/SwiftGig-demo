import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { readFileSync } from "node:fs";

const APP_VERSION = JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8")).version;

// With VITE_EMULATOR_HOST=same-origin the app reaches the Firebase emulators through
// this server, so a demo can run behind one public URL.
const emulator = (port, ws = false) => ({ target: `http://127.0.0.1:${port}`, changeOrigin: true, ws });
const emulatorProxy = {
  "/google.firestore.v1.Firestore": emulator(8080, true),
  "/v1/projects": emulator(8080),
  "/identitytoolkit.googleapis.com": emulator(9099),
  "/securetoken.googleapis.com": emulator(9099),
  "/emulator": emulator(9099),
  "/v0/b": emulator(9199),
};
const proxy = process.env.VITE_EMULATOR_HOST === "same-origin" ? emulatorProxy : undefined;

// In dev and preview, serve the Vercel functions in /api from this server too.
const apiRoutes = {
  "/api/otp/start": () => import("./api/otp/start.js"),
  "/api/otp/verify": () => import("./api/otp/verify.js"),
  "/api/account/delete": () => import("./api/account/delete.js"),
};
const localApi = {
  name: "local-api",
  configureServer(server) {
    server.middlewares.use(apiMiddleware);
  },
  configurePreviewServer(server) {
    server.middlewares.use(apiMiddleware);
  },
};
async function apiMiddleware(req, res, next) {
  const load = apiRoutes[req.url.split("?")[0]];
  if (!load) return next();
  try {
    (await load()).default(req, res);
  } catch (e) {
    next(e);
  }
}

export default defineConfig({
  define: { __APP_VERSION__: JSON.stringify(APP_VERSION) },
  plugins: [react(), tailwindcss(), localApi],
  // Only the hosted demo needs to answer on other host names.
  server: proxy ? { proxy, allowedHosts: true } : {},
  preview: proxy ? { proxy, allowedHosts: true } : {},
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          firebase: ["firebase/app", "firebase/auth", "firebase/firestore"],
          react: ["react", "react-dom", "react-router-dom"],
        },
      },
    },
  },
});

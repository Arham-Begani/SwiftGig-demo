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

// The first screen's code is only known once the main script has run: the landing page or
// the app, plus a language. This tells the browser up front, so it downloads them all together.
// Keep the checks in step with src/lib/session.js and src/i18n.
const firstScreenPreload = {
  name: "first-screen-preload",
  transformIndexHtml: {
    order: "post",
    handler(html, { bundle }) {
      if (!bundle) return html;
      const chunks = Object.values(bundle).filter((c) => c.type === "chunk");
      const withImports = (chunk, seen = new Set()) => {
        if (!chunk || chunk.isEntry || seen.has(chunk.fileName)) return seen;
        seen.add(chunk.fileName);
        chunk.imports.forEach((f) => withImports(bundle[f], seen));
        return seen;
      };
      const files = (path) => [...withImports(chunks.find((c) => c.isDynamicEntry && c.moduleIds.some((id) => id.endsWith(path))))];
      const map = { landing: files("/src/pages/Landing.jsx"), app: files("/src/AccountApp.jsx") };
      for (const l of ["hi", "mr", "bn", "ta", "te"]) map[l] = files(`/src/i18n/locales/${l}.js`);
      if (!map.landing.length || !map.app.length) throw new Error("first-screen-preload: chunks not found");
      const script = `(function(m){try{
var s=localStorage,l=s.getItem("sg-lang")||(navigator.languages||[]).map(function(x){return x.slice(0,2)}).find(function(x){return x==="en"||m[x]});
var front=location.pathname==="/"&&s.getItem("sg-signed-in")!=="1"&&!matchMedia("(display-mode: standalone)").matches&&!window.Capacitor;
(front?m.landing:m.app).concat(m[l]||[]).forEach(function(f){var e=document.createElement("link");e.rel="modulepreload";e.href="/"+f;document.head.appendChild(e)})
}catch(e){}})(${JSON.stringify(map)})`;
      return { html, tags: [{ tag: "script", children: script, injectTo: "head" }] };
    },
  },
};

export default defineConfig({
  define: { __APP_VERSION__: JSON.stringify(APP_VERSION) },
  plugins: [react(), tailwindcss(), localApi, firstScreenPreload],
  // Only the hosted demo needs to answer on other host names.
  server: proxy ? { proxy, allowedHosts: true } : {},
  preview: proxy ? { proxy, allowedHosts: true } : {},
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          firebase: ["firebase/app", "firebase/auth", "firebase/firestore"],
          react: ["react", "react-dom", "react-dom/client", "react-router-dom"],
        },
      },
    },
  },
});

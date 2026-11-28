/* global process */
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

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

export default defineConfig({
  plugins: [react(), tailwindcss()],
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

import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App";
import "./index.css";
import { ThemeProvider } from "./context/ThemeContext";
import { AuthProvider } from "./context/AuthContext";
import { ToastProvider } from "./context/ToastContext";
import { I18nProvider } from "./i18n";
import { initNative } from "./lib/native";

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <I18nProvider>
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
            <App />
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
    </I18nProvider>
  </StrictMode>
);

// Production: a small service worker keeps the app and work photos on the phone, so
// repeat visits are quick on 2G and Gig World still opens offline (see public/sw.js).
// Development: remove any worker so hot reload is never served stale files.
// Inside the Android app: status bar, back button, splash screen.
initNative();

// The service worker keeps work photos and the app shell on the phone, so Gig World and
// Gig IDs still show offline — on the website and inside the Android app alike.
if ("serviceWorker" in navigator) {
  if (import.meta.env.PROD) {
    window.addEventListener("load", () => navigator.serviceWorker.register("/sw.js").catch(() => {}));
  } else {
    navigator.serviceWorker.getRegistrations().then((regs) => regs.forEach((r) => r.unregister())).catch(() => {});
  }
}

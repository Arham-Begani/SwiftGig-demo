// Everything that only happens inside the Android app (Capacitor). On the website
// these are no-ops, so the same code runs in both places.
import { Capacitor } from "@capacitor/core";

export const isNativeApp = Capacitor.isNativePlatform();

/** The app's pages are bundled on the phone, so server calls need the full address. */
export const API_BASE = isNativeApp ? "https://saarthi.works" : "";
/** Backup address for the same server, used if the main one can't be reached. */
export const API_FALLBACK = isNativeApp ? "https://saarthi-work.vercel.app" : null;

/** The public website, for links people share (Gig IDs etc.). */
export const PUBLIC_ORIGIN =
  isNativeApp || (typeof location !== "undefined" && location.hostname.endsWith(".vercel.app"))
    ? "https://saarthi.works"
    : typeof location !== "undefined"
      ? location.origin
      : "https://saarthi.works";

/** Share text + link: the phone's share sheet (WhatsApp, SMS…) in the app, Web Share on the site. */
export async function shareLink({ title, text, url }) {
  if (isNativeApp) {
    const { Share } = await import("@capacitor/share");
    await Share.share({ title, text, url, dialogTitle: title });
    return true;
  }
  if (typeof navigator !== "undefined" && navigator.share) {
    await navigator.share({ title, text, url });
    return true;
  }
  return false;
}
export const canShare = () => isNativeApp || (typeof navigator !== "undefined" && !!navigator.share);

/** Runs once at start-up inside the app: status bar, back button, splash screen. */
export async function initNative({ navigateBack } = {}) {
  if (!isNativeApp) return;
  const html = document.documentElement;
  html.classList.add("native");

  const [{ App }, { SplashScreen }, { StatusBar, Style }] = await Promise.all([
    import("@capacitor/app"),
    import("@capacitor/splash-screen"),
    import("@capacitor/status-bar"),
  ]);

  // Status bar icons follow the app's light/dark theme.
  const syncBar = () => StatusBar.setStyle({ style: html.classList.contains("dark") ? Style.Dark : Style.Light }).catch(() => {});
  syncBar();
  new MutationObserver(syncBar).observe(html, { attributes: true, attributeFilter: ["class"] });

  // Android back button: close an open sheet first, then go back, then leave the app.
  App.addListener("backButton", ({ canGoBack }) => {
    if (document.querySelector('[role="dialog"][aria-modal="true"]')) {
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      return;
    }
    if (canGoBack && window.history.length > 1 && location.pathname !== "/") (navigateBack || (() => window.history.back()))();
    else App.exitApp();
  });

  // Hide the splash once the first screen has painted.
  requestAnimationFrame(() => setTimeout(() => SplashScreen.hide({ fadeOutDuration: 250 }).catch(() => {}), 150));
}

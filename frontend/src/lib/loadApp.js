// The signed-in app (with Firebase) is a separate download, so the landing page can
// open without it. It is fetched ahead of time where the connection allows.
import { slowConnection } from "./network";

let loading;
export function loadApp() {
  loading ||= import("../AccountApp").catch((e) => {
    loading = undefined; // let the next tap try again
    throw e;
  });
  return loading;
}

/** Fetch it ahead of time; a failure doesn't matter until the visitor really goes there. */
export const preloadApp = () => void loadApp().catch(() => {});

/** Runs `fn` once the page is loaded and the phone is idle. Never on 2G or "save data". */
export function whenIdle(fn, delay = 0) {
  if (slowConnection()) return () => {};
  let idle;
  let timer;
  const start = () => {
    timer = setTimeout(() => {
      if (window.requestIdleCallback) idle = window.requestIdleCallback(fn, { timeout: 4000 });
      else fn();
    }, delay);
  };
  if (document.readyState === "complete") start();
  else window.addEventListener("load", start, { once: true });
  return () => {
    window.removeEventListener("load", start);
    clearTimeout(timer);
    if (idle) window.cancelIdleCallback(idle);
  };
}

/**
 * After a new release, an open tab may ask for a code file that no longer exists.
 * Load the new version, but at most once a minute so a real failure can't loop.
 * Returns true if the page is reloading.
 */
export function reloadOnce() {
  try {
    const last = Number(sessionStorage.getItem("sg-reloaded") || 0);
    if (!navigator.onLine || Date.now() - last < 60000) return false;
    sessionStorage.setItem("sg-reloaded", String(Date.now()));
  } catch {
    return false;
  }
  window.location.reload();
  return true;
}

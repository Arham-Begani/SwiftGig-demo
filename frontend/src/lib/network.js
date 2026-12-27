// Network awareness: data saver and offline.
import { useSyncExternalStore } from "react";

const SAVER_KEY = "sg-datasaver";
export function slowConnection() {
  const c = typeof navigator !== "undefined" ? navigator.connection : null;
  return !!c && (c.saveData || /(^|-)2g$/.test(c.effectiveType || ""));
}
const saverListeners = new Set();
function readSaver() {
  try {
    const v = localStorage.getItem(SAVER_KEY);
    if (v === "on") return true;
    if (v === "off") return false;
  } catch {
    /* storage unavailable */
  }
  return slowConnection();
}

/** Data saver: photos load only when tapped. On by default on 2G / "save data" connections. */
export function useDataSaver() {
  const on = useSyncExternalStore(
    (cb) => {
      saverListeners.add(cb);
      return () => saverListeners.delete(cb);
    },
    readSaver
  );
  const set = (v) => {
    try {
      localStorage.setItem(SAVER_KEY, v ? "on" : "off");
    } catch {
      /* storage unavailable */
    }
    saverListeners.forEach((l) => l());
  };
  return [on, set];
}

export function useOnline() {
  return useSyncExternalStore(
    (cb) => {
      window.addEventListener("online", cb);
      window.addEventListener("offline", cb);
      return () => {
        window.removeEventListener("online", cb);
        window.removeEventListener("offline", cb);
      };
    },
    () => navigator.onLine
  );
}

// Small facts about this visit that are needed before the account code (Firebase) has
// downloaded. Nothing here may import Firebase: the landing page depends on it.
import { isNativeApp } from "./native";

/** Running as an app: the Android build, or the web app installed to the home screen. */
export const appMode =
  isNativeApp || (typeof window !== "undefined" && !!window.matchMedia?.("(display-mode: standalone)").matches);

/*
 * A hint, kept in localStorage, of whether this browser was signed in last time.
 * Firebase takes a moment to restore a session, so signed-out visitors at "/"
 * can see the landing page straight away instead of a blank loader.
 */
const HINT = "sg-signed-in";
export function rememberSignedIn(on) {
  try {
    if (on) localStorage.setItem(HINT, "1");
    else localStorage.removeItem(HINT);
  } catch {
    // Storage can be blocked; the hint is only an optimisation.
  }
}
export function maybeSignedIn() {
  try {
    return localStorage.getItem(HINT) === "1";
  } catch {
    return true;
  }
}

/** Web visitors at "/" who weren't signed in last time get the landing page without the app. */
export const startsAtLanding = () => !appMode && window.location.pathname === "/" && !maybeSignedIn();

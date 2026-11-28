// Remembers where a signed-out visitor was heading (e.g. a shared job link), so we can
// take them there after they sign in — even if they detour through sign-up and onboarding.
const KEY = "sg-after-login";

export function rememberDestination(path) {
  try {
    if (path && path !== "/" && !path.startsWith("/login") && !path.startsWith("/signup")) sessionStorage.setItem(KEY, path);
  } catch {
    /* storage unavailable */
  }
}

export function pendingDestination() {
  try {
    return sessionStorage.getItem(KEY) || "/";
  } catch {
    return "/";
  }
}

export function clearDestination() {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    /* storage unavailable */
  }
}

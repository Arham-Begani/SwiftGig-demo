// The role picked on the sign-up form, kept for the onboarding screen.
// Onboarding can open before the new profile document has synced, so without
// this a worker could be asked again (with "customer" preselected) and saved as one.
const KEY = "sg.signupRole";

export function rememberSignupRole(role) {
  try {
    sessionStorage.setItem(KEY, role);
  } catch {
    /* private mode: onboarding falls back to asking */
  }
}

export function signupRole() {
  try {
    const r = sessionStorage.getItem(KEY);
    return r === "worker" || r === "customer" ? r : null;
  } catch {
    return null;
  }
}

export function clearSignupRole() {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}

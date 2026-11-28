import { t } from "../../i18n";
export function authMessage(err) {
  const code = err?.code || "";
  if (code.includes("invalid-credential") || code.includes("wrong-password") || code.includes("user-not-found")) return t("That email and password don't match. Try again or reset your password.");
  if (code.includes("email-already-in-use")) return t("An account with this email already exists. Try signing in.");
  if (code.includes("weak-password")) return t("Use at least 6 characters for your password.");
  if (code.includes("invalid-email")) return t("That email address doesn't look right.");
  if (code.includes("too-many-requests")) return t("Too many attempts. Wait a minute and try again.");
  if (code.includes("popup-closed") || code.includes("cancelled-popup")) return "";
  if (code.includes("network")) return t("Can't reach the server. Check your connection.");
  return t("Something went wrong. Please try again.");
}

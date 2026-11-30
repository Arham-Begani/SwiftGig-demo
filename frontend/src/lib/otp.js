// Browser side of email sign-in codes (see /api/otp).
import { signInWithCustomToken } from "firebase/auth";
import { auth } from "./firebase";
import { getLang, t, tn } from "../i18n";
import { API_BASE, API_FALLBACK } from "./native";

export class OtpError extends Error {
  constructor(code, data = {}) {
    super(code);
    this.code = code;
    this.data = data;
  }
}

async function call(path, body) {
  let res;
  for (const base of [API_BASE, API_FALLBACK].filter((b) => b !== null)) {
    try {
      res = await fetch(`${base}/api/otp/${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      break;
    } catch {
      /* unreachable: try the backup address */
    }
  }
  if (!res) throw new OtpError("network");
  let data = {};
  try {
    data = await res.json();
  } catch {
    /* non-JSON: treated as a server error below */
  }
  if (!res.ok || !data.ok) throw new OtpError(data.error || (res.status === 404 ? "not-configured" : "server"), data);
  return data;
}

export const startCode = ({ email, purpose, name }) => call("start", { email: email.trim(), purpose, name, lang: getLang() });

export async function verifyCode({ email, purpose, code }) {
  const { token, isNew } = await call("verify", { email: email.trim(), purpose, code });
  const cred = await signInWithCustomToken(auth, token);
  return { user: cred.user, isNew };
}

const minutes = (s) => Math.max(1, Math.ceil((s || 60) / 60));

/** Plain-language message for an OtpError (or anything else that went wrong). */
export function otpMessage(err) {
  const d = err?.data || {};
  switch (err?.code) {
    case "email-invalid": return t("That email address doesn't look right.");
    case "email-typo": return t("Did you mean {email}?", { email: d.suggestion });
    case "email-disposable": return t("Temporary email addresses can't be used. Please use your own email.");
    case "email-domain": return t("We can't find that email provider. Check the part after the @.");
    case "name-invalid": return t("Enter your name as you'd like others to see it.");
    case "account-exists": return t("An account with this email already exists. Try signing in.");
    case "no-account": return t("There's no account with this email yet.");
    case "account-disabled": return t("This account has been switched off. Contact support for help.");
    case "too-many-requests": return t("Too many attempts. Wait a minute and try again.");
    case "resend-too-soon": return t("Wait {s} seconds before asking for another code.", { s: d.retryIn || 45 });
    case "too-many-codes": return tn(minutes(d.retryIn), "You've asked for a lot of codes. Try again in {n} minute.", "You've asked for a lot of codes. Try again in {n} minutes.");
    case "code-invalid": return t("Enter the 6-digit code from the email.");
    case "code-wrong": return tn(d.attemptsLeft ?? 1, "That code isn't right. {n} try left.", "That code isn't right. {n} tries left.");
    case "code-locked": return t("Too many wrong tries. Ask for a new code.");
    case "code-expired": return t("That code has expired. Ask for a new one.");
    case "email-failed": return t("We couldn't send the email. Try again in a moment.");
    case "not-configured": return t("Email codes aren't available right now. Sign in with your password or Google instead.");
    case "network": return t("Can't reach the server. Check your connection.");
    default: return t("Something went wrong. Please try again.");
  }
}

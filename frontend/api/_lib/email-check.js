// Is this an email address someone can actually receive a code at?
// 1. Shape: one @, sane lengths, a real-looking domain.
// 2. Typos: "gmial.com" → suggest "gmail.com" instead of sending into the void.
// 3. Throwaway inboxes (mailinator and friends) are refused.
// 4. DNS: the domain must exist and accept mail (MX record, or an A record as the fallback).
import { promises as dns } from "node:dns";
import { HttpError } from "./http.js";

const DISPOSABLE = new Set([
  "mailinator.com", "10minutemail.com", "10minutemail.net", "guerrillamail.com", "guerrillamail.net", "guerrillamailblock.com",
  "sharklasers.com", "grr.la", "yopmail.com", "yopmail.net", "temp-mail.org", "tempmail.com", "tempmail.net", "tempmailo.com",
  "throwawaymail.com", "getnada.com", "nada.email", "dispostable.com", "maildrop.cc", "mailnesia.com", "mintemail.com",
  "fakeinbox.com", "trashmail.com", "trashmail.de", "emailondeck.com", "mohmal.com", "tempail.com", "burnermail.io",
  "spamgourmet.com", "mytemp.email", "moakt.com", "tempr.email", "discard.email", "mailcatch.com", "inboxkitten.com",
  "mailpoof.com", "emailfake.com", "fakemail.net", "getairmail.com", "mailtemp.net", "tmpmail.org", "tmpmail.net",
  "temp-mail.io", "1secmail.com", "1secmail.net", "1secmail.org", "minuteinbox.com", "spambox.us", "33mail.com",
]);

// Common slips on Indian phones' keyboards and autocorrect.
const DOMAIN_FIXES = {
  "gmial.com": "gmail.com", "gamil.com": "gmail.com", "gmai.com": "gmail.com", "gmail.co": "gmail.com", "gmail.con": "gmail.com",
  "gmail.cm": "gmail.com", "gmail.om": "gmail.com", "gmail.in": "gmail.com", "gmali.com": "gmail.com", "gmaill.com": "gmail.com",
  "gnail.com": "gmail.com", "gmal.com": "gmail.com", "gmail.comm": "gmail.com", "gmil.com": "gmail.com", "googlemail.co": "googlemail.com",
  "yaho.com": "yahoo.com", "yahooo.com": "yahoo.com", "yahoo.co": "yahoo.com", "yahoo.con": "yahoo.com", "yhoo.com": "yahoo.com",
  "yaho.co.in": "yahoo.co.in", "yahoo.coin": "yahoo.co.in",
  "hotmial.com": "hotmail.com", "hotmai.com": "hotmail.com", "hotmail.co": "hotmail.com", "hotmal.com": "hotmail.com",
  "outlok.com": "outlook.com", "outlook.co": "outlook.com", "outllok.com": "outlook.com", "outloo.com": "outlook.com",
  "rediffmail.co": "rediffmail.com", "redifmail.com": "rediffmail.com", "rediff.com": "rediffmail.com",
  "icloud.co": "icloud.com", "iclod.com": "icloud.com",
};

const SHAPE = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}$/;

export function normalizeEmail(input) {
  if (typeof input !== "string") throw new HttpError(400, "email-invalid");
  const email = input.trim().toLowerCase();
  if (!email || email.length > 254) throw new HttpError(400, "email-invalid");
  return email;
}

/** Shape, typo and throwaway checks. Cheap; no network. */
export function checkShape(email) {
  const at = email.lastIndexOf("@");
  const local = email.slice(0, at);
  const domain = email.slice(at + 1);
  if (at < 1 || local.length > 64 || !SHAPE.test(email) || local.startsWith(".") || local.endsWith(".") || local.includes("..")) {
    throw new HttpError(400, "email-invalid");
  }
  const fix = DOMAIN_FIXES[domain];
  if (fix) throw new HttpError(400, "email-typo", { suggestion: `${local}@${fix}` });
  if (DISPOSABLE.has(domain) || [...DISPOSABLE].some((d) => domain.endsWith(`.${d}`))) throw new HttpError(400, "email-disposable");
  return { local, domain };
}

const withTimeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(Object.assign(new Error("timeout"), { code: "ETIMEOUT" })), ms))]);
const mxCache = new Map();

/** Does the domain accept mail? A DNS outage on our side never blocks a real person. */
export async function checkDomain(domain) {
  if (process.env.OTP_SKIP_DNS === "1") return;
  const hit = mxCache.get(domain);
  if (hit && hit.until > Date.now()) {
    if (!hit.ok) throw new HttpError(400, "email-domain");
    return;
  }
  let ok;
  try {
    const mx = await withTimeout(dns.resolveMx(domain), 3000);
    ok = mx.some((r) => r.exchange && r.exchange !== ".");
    if (!ok && mx.length) ok = false; // "null MX": the domain says it takes no mail
    else if (!mx.length) ok = (await withTimeout(dns.resolve4(domain), 3000).catch(() => [])).length > 0;
  } catch (e) {
    if (["ENOTFOUND", "ENODATA", "ESERVFAIL", "NXDOMAIN"].includes(e.code)) {
      ok = (await withTimeout(dns.resolve4(domain), 3000).catch(() => [])).length > 0;
    } else {
      return; // timeout or resolver trouble: let it through, the code email will tell
    }
  }
  mxCache.set(domain, { ok, until: Date.now() + 10 * 60 * 1000 });
  if (mxCache.size > 5000) mxCache.clear();
  if (!ok) throw new HttpError(400, "email-domain");
}

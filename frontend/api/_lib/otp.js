// Email sign-in codes.
//
// start:  check the address → rate limits → store a hashed 6-digit code for 10 minutes
//         → email it. start answers the same whether or not an account exists, so it
//         can't be used to find out who has a Saarthi account.
// verify: 5 tries per code, single use → sign in to the account for that address, or
//         create it if there is none → return a Firebase custom token for the browser.
//         Only someone who can read the inbox learns whether the account was new.
//
// Codes are never stored in plain text: only an HMAC with a server-only secret.
// Everything that counts (attempts, sends) changes inside Firestore transactions,
// so a burst of parallel requests can't get extra guesses or extra emails.
import { createHash, createHmac, randomInt, timingSafeEqual } from "node:crypto";
import { FieldValue } from "firebase-admin/firestore";
import { admin } from "./firebase.js";
import { checkDomain, checkShape, normalizeEmail } from "./email-check.js";
import { HttpError } from "./http.js";
import { sendCode } from "./mailer.js";

export const CODE_TTL_MS = 10 * 60 * 1000;
export const MAX_ATTEMPTS = 5;
export const RESEND_COOLDOWN_MS = 45 * 1000;
export const MAX_SENDS_PER_HOUR = 5;
const IP_WINDOW_MS = 10 * 60 * 1000;
const IP_MAX_STARTS = Number(process.env.OTP_IP_MAX_STARTS || 30);
const IP_MAX_VERIFIES = Number(process.env.OTP_IP_MAX_VERIFIES || 100);

const LANGS = new Set(["en", "hi", "mr", "bn", "ta", "te"]);
const sha = (s) => createHash("sha256").update(s).digest("hex");
const codeHash = (secret, email, purpose, code) => createHmac("sha256", secret).update(`${email}\n${purpose}\n${code}`).digest();

function purposeOf(v) {
  if (v !== "signup" && v !== "login") throw new HttpError(400, "bad-request");
  return v;
}

/**
 * Fixed-window counter per IP (hashed, never stored raw). Uses an atomic
 * increment rather than a transaction, so a crowd behind one shared address
 * (mobile carrier NAT, a college network) never collides on the counter.
 */
async function limitIp(db, ip, kind, max) {
  const now = Date.now();
  const window = Math.floor(now / IP_WINDOW_MS);
  const ref = db.collection("otp_limits").doc(`${kind}_${sha(ip).slice(0, 32)}_${window}`);
  await ref.set({ count: FieldValue.increment(1), expiresAt: new Date((window + 2) * IP_WINDOW_MS) }, { merge: true });
  const count = (await ref.get()).get("count") || 0;
  if (count > max) throw new HttpError(429, "too-many-requests", { retryIn: Math.ceil(((window + 1) * IP_WINDOW_MS - now) / 1000) });
}

/** Firestore gave up on a transaction because of a burst on one document: answer "busy", not "server error". */
async function transact(db, fn) {
  try {
    return await db.runTransaction(fn, { maxAttempts: 8 });
  } catch (e) {
    if (e instanceof HttpError) throw e;
    if (e?.code === 10 || e?.code === "aborted" || /contention|aborted|too much/i.test(e?.message || "")) {
      throw new HttpError(429, "too-many-requests", { retryIn: 5 });
    }
    throw e;
  }
}

async function accountFor(auth, email) {
  try {
    return await auth.getUserByEmail(email);
  } catch (e) {
    if (e?.code === "auth/user-not-found") return null;
    throw e;
  }
}

export async function start(body, { ip }) {
  const purpose = purposeOf(body.purpose);
  const email = normalizeEmail(body.email);
  const { domain } = checkShape(email);
  const lang = LANGS.has(body.lang) ? body.lang : "en";
  let name = "";
  if (purpose === "signup") {
    name = typeof body.name === "string" ? body.name.trim().replace(/\s+/g, " ").slice(0, 60) : "";
    if (name.length < 2) throw new HttpError(400, "name-invalid");
  }

  const { db, secret } = admin();
  await limitIp(db, ip, "start", IP_MAX_STARTS);
  await checkDomain(domain);

  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  const ref = db.collection("otp_codes").doc(sha(email));
  const now = Date.now();
  let previous = null;
  await transact(db, async (tx) => {
    const snap = await tx.get(ref);
    const d = snap.exists ? snap.data() : null;
    previous = d;
    const recent = (d?.sends || []).filter((t) => now - t < 60 * 60 * 1000);
    if (d && now - d.sentAt < RESEND_COOLDOWN_MS) {
      throw new HttpError(429, "resend-too-soon", { retryIn: Math.ceil((d.sentAt + RESEND_COOLDOWN_MS - now) / 1000) });
    }
    if (recent.length >= MAX_SENDS_PER_HOUR) {
      throw new HttpError(429, "too-many-codes", { retryIn: Math.ceil((recent[0] + 60 * 60 * 1000 - now) / 1000) });
    }
    tx.set(ref, {
      purpose,
      hash: codeHash(secret, email, purpose, code).toString("hex"),
      attempts: 0,
      sentAt: now,
      sends: [...recent, now],
      expiresAt: new Date(now + CODE_TTL_MS),
      name: name || null,
    });
  });

  try {
    await sendCode({ to: email, code, purpose, lang });
  } catch (e) {
    // Give the send back so the person can try again straight away.
    await ref.set(previous || { sentAt: 0, sends: [], purpose, hash: "", attempts: MAX_ATTEMPTS, expiresAt: new Date(0) }).catch(() => {});
    throw e;
  }
  return { email, expiresIn: CODE_TTL_MS / 1000, resendIn: RESEND_COOLDOWN_MS / 1000 };
}

export async function verify(body, { ip }) {
  const purpose = purposeOf(body.purpose);
  const email = normalizeEmail(body.email);
  const code = typeof body.code === "string" ? body.code.replace(/\s+/g, "") : "";
  if (!/^\d{6}$/.test(code)) throw new HttpError(400, "code-invalid");

  const { auth, db, secret } = admin();
  await limitIp(db, ip, "verify", IP_MAX_VERIFIES);
  const ref = db.collection("otp_codes").doc(sha(email));
  const expected = codeHash(secret, email, purpose, code);

  const outcome = await transact(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) return { error: [400, "code-expired"] };
    const d = snap.data();
    const expires = d.expiresAt?.toMillis ? d.expiresAt.toMillis() : new Date(d.expiresAt).getTime();
    if (d.purpose !== purpose || !d.hash || Date.now() > expires) return { error: [400, "code-expired"] };
    if (d.attempts >= MAX_ATTEMPTS) return { error: [429, "code-locked"] };
    const stored = Buffer.from(d.hash, "hex");
    const match = stored.length === expected.length && timingSafeEqual(stored, expected);
    if (!match) {
      const attempts = d.attempts + 1;
      tx.update(ref, { attempts });
      return attempts >= MAX_ATTEMPTS ? { error: [429, "code-locked"] } : { error: [400, "code-wrong", { attemptsLeft: MAX_ATTEMPTS - attempts }] };
    }
    // Single use: burn the code. The resend wait only guards unused codes, so clear it;
    // the hourly send history stays.
    tx.update(ref, { hash: "", attempts: MAX_ATTEMPTS, usedAt: Date.now(), sentAt: 0 });
    return { name: d.name };
  });
  if (outcome.error) {
    const [status, err, extra] = outcome.error;
    throw new HttpError(status, err, extra);
  }

  // The code proved the person owns this inbox, so now it's safe to act on whether an
  // account exists: sign in to it if it does (whichever screen they came from), create it if not.
  let user = await accountFor(auth, email);
  let isNew = false;
  if (!user) {
    try {
      user = await auth.createUser({ email, emailVerified: true, displayName: outcome.name || undefined });
      isNew = true;
    } catch (e) {
      if (e?.code !== "auth/email-already-exists") throw e;
      user = await accountFor(auth, email); // created a moment ago by a parallel request
      if (!user) throw e;
    }
  }
  if (user.disabled) throw new HttpError(403, "account-disabled");
  if (!isNew && !user.emailVerified) await auth.updateUser(user.uid, { emailVerified: true }).catch(() => {});
  const token = await auth.createCustomToken(user.uid);
  return { token, isNew };
}

// Firebase Admin, created once per server instance.
// Production: FIREBASE_SERVICE_ACCOUNT holds the service-account JSON (set in Vercel, never in git).
// Tests: with FIREBASE_AUTH_EMULATOR_HOST / FIRESTORE_EMULATOR_HOST set, no key is needed.
import { createHash } from "node:crypto";
import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import { HttpError } from "./http.js";

let cached;

function serviceAccount() {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!raw) return null;
  try {
    const text = raw.trim().startsWith("{") ? raw : Buffer.from(raw, "base64").toString("utf8");
    const json = JSON.parse(text);
    if (json.private_key) json.private_key = json.private_key.replace(/\\n/g, "\n");
    return json;
  } catch {
    console.error("[otp] FIREBASE_SERVICE_ACCOUNT is not valid JSON");
    return null;
  }
}

export function admin() {
  if (cached) return cached;
  const emulated = !!process.env.FIREBASE_AUTH_EMULATOR_HOST;
  const sa = serviceAccount();
  if (!sa && !emulated) throw new HttpError(503, "not-configured");
  const app =
    getApps()[0] ||
    initializeApp(sa ? { credential: cert(sa), projectId: sa.project_id } : { projectId: process.env.GCLOUD_PROJECT || "demo-swiftgig" });
  // Codes are hashed with a server-only secret; by default derived from the service-account key.
  const secret = process.env.OTP_SECRET || (sa ? createHash("sha256").update(sa.private_key).digest("hex") : "dev-only-secret");
  cached = { auth: getAuth(app), db: getFirestore(app), secret };
  return cached;
}

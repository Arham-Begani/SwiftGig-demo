import { timingSafeEqual, randomBytes } from "node:crypto";
import { TOTP } from "otpauth";
import { hash, requireThat } from "./jobs.mjs";
export const token = () => randomBytes(32).toString("base64url");
export const sessionName = (admin) => (admin ? "__Host-saarthi-ops" : "__Host-saarthi-home");
export const seconds = (admin) => (admin ? 1800 : 604800);
export const cookie = (admin, clear = false) => ({
  httpOnly: true,
  secure: true,
  sameSite: "strict",
  path: "/",
  maxAge: clear ? 0 : seconds(admin),
});
export const matchesSecret = (value, secret) =>
  typeof value === "string" &&
  !!secret &&
  timingSafeEqual(Buffer.from(hash(value)), Buffer.from(hash(secret)));
export function adminStep(data, env, now = Date.now()) {
  requireThat(
    env.ADMIN_TOKEN?.length >= 32 &&
      matchesSecret(data.key, env.ADMIN_TOKEN) &&
      /^[A-Z2-7]{32}$/.test(env.ADMIN_TOTP_SECRET || "") &&
      typeof data.otp === "string" &&
      /^\d{6}$/.test(data.otp),
    "unauthorized",
  );
  const totp = new TOTP({ secret: env.ADMIN_TOTP_SECRET, period: 30, digits: 6, algorithm: "SHA1" });
  const delta = totp.validate({ timestamp: now, token: data.otp, window: 1 });
  requireThat(delta !== null, "unauthorized");
  return Math.floor(now / 30000) + delta;
}
export function openSession(s, admin, data, id, env, now = Date.now()) {
  let family;
  if (admin) {
    const step = adminStep(data, env, now);
    const marker = "otp-" + step;
    requireThat(!s.sessions.some((x) => x.id === marker), "unauthorized");
    s.sessions.push({ id: marker, expires: now + 120000, marker: true });
  } else {
    requireThat(typeof data.code === "string" && /^[\da-f-]{36}$/.test(data.code), "login");
    const login = s.sessions.find((x) => x.login && x.id === hash(data.code) && x.expires > now);
    requireThat(login && s.families.some((f) => f.id === login.family), "login");
    family = login.family;
    s.sessions = s.sessions.filter((x) => x.family !== family || !x.login);
  }
  // Permit a single active founder session. A new login revokes the previous one.
  if (admin) s.sessions = s.sessions.filter((x) => !x.admin);
  s.sessions.push({ id, admin, family, expires: now + 1000 * seconds(admin) });
}
export function session(s, id, admin, now = Date.now()) {
  return s.sessions.find(
    (x) => x.id === id && x.admin === admin && !x.login && !x.marker && x.expires > now,
  );
}
export function checkOrigin(req, sandbox, origin) {
  const source = req.headers.get("origin");
  const local = sandbox && ["http://127.0.0.1:3327", "http://localhost:3327"].includes(source);
  requireThat(
    req.headers.get("x-saarthi") === "1" &&
      (local || (!sandbox && origin?.startsWith("https://") && origin === source)) &&
      (!req.headers.has("sec-fetch-site") || req.headers.get("sec-fetch-site") === "same-origin"),
    "unauthorized",
  );
}
export async function bounded(req, max) {
  requireThat(
    !req.headers.get("content-encoding") || req.headers.get("content-encoding") === "identity",
    "invalid",
  );
  requireThat(Number(req.headers.get("content-length")) <= max, "size");
  const reader = req.body?.getReader();
  requireThat(reader, "invalid");
  const chunks = [];
  let length = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.length;
      if (length > max) {
        void reader.cancel().catch(() => {});
        requireThat(false, "size");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  return Buffer.concat(chunks, length);
}
export async function parseBody(req, action) {
  const type = req.headers.get("content-type") || "";
  const form = ["analyse", "rate"].includes(action);
  requireThat(
    form ? /^multipart\/form-data;\s*boundary=/i.test(type) : /^application\/json(?:;|$)/i.test(type),
  );
  const raw = await bounded(req, form ? 5300000 : 4096);
  if (!form) {
    const data = JSON.parse(raw.toString("utf8"));
    requireThat(
      data &&
        typeof data === "object" &&
        !Array.isArray(data) &&
        Object.values(data).every((v) => ["string", "number", "boolean"].includes(typeof v)),
    );
    return data;
  }
  const fields = await new Response(raw, { headers: { "Content-Type": type } }).formData();
  const allowed = action === "analyse" ? ["text", "file", "area"] : ["rating", "publish", "id", "file"];
  const obj = Object.create(null);
  for (const [k, v] of fields) {
    requireThat(
      allowed.includes(k) &&
        !(k in obj) &&
        (k === "file" ? v instanceof File && v.size > 0 : typeof v === "string" && v.length <= 350),
    );
    obj[k] = v;
  }
  return obj;
}
export async function quota(client, key, limit, period = 60, now = Date.now()) {
  const bucket = Math.floor(now / (period * 1000));
  const { rows } = await client.query(
    `INSERT INTO saarthi.limits AS l (key,bucket,hits,expires)
 VALUES ($1,$2,1,now()+($3::int*interval '1 second'))
 ON CONFLICT (key) DO UPDATE SET hits=CASE WHEN l.bucket=excluded.bucket THEN l.hits+1 ELSE 1 END,
 bucket=excluded.bucket,expires=excluded.expires WHERE l.bucket<>excluded.bucket OR l.hits<$4 RETURNING hits`,
    [hash(key), bucket, period * 2, limit],
  );
  requireThat(rows.length === 1, "limited");
}
export function trustedMedia(url) {
  const u = new URL(url);
  requireThat(
    u.protocol === "https:" &&
      u.hostname === "lookaside.fbsbx.com" &&
      !u.port &&
      !u.username &&
      !u.password,
  );
  return u.href;
}

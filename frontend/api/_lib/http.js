// Small request/response helpers that work the same on Vercel and in the local dev server.

const MAX_BODY = 4 * 1024;

export class HttpError extends Error {
  constructor(status, code, extra = {}) {
    super(code);
    this.status = status;
    this.code = code;
    this.extra = extra;
  }
}

export async function readJson(req) {
  if (req.body !== undefined && req.body !== null && typeof req.body === "object" && !Buffer.isBuffer(req.body)) return req.body;
  let raw = typeof req.body === "string" ? req.body : Buffer.isBuffer(req.body) ? req.body.toString("utf8") : null;
  if (raw === null) {
    raw = "";
    for await (const chunk of req) {
      raw += chunk;
      if (raw.length > MAX_BODY) throw new HttpError(413, "too-large");
    }
  }
  if (raw.length > MAX_BODY) throw new HttpError(413, "too-large");
  try {
    const parsed = JSON.parse(raw || "{}");
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("not an object");
    return parsed;
  } catch {
    throw new HttpError(400, "bad-request");
  }
}

export function send(res, status, body) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(body));
}

/**
 * The caller's IP, for rate limits. The first X-Forwarded-For entry is whatever the
 * caller typed, so it's never trusted on its own:
 *  - On Vercel, x-vercel-forwarded-for / x-real-ip are set by Vercel's edge and can't be faked.
 *  - Behind another proxy, set TRUSTED_PROXY_HOPS to how many proxies sit in front of the
 *    server (usually 1); the entry that many places from the right is the one the
 *    nearest trusted proxy saw.
 *  - Otherwise the socket's own address.
 */
export function clientIp(req) {
  const header = (name) => String(req.headers[name] || "").split(",")[0].trim();
  if (process.env.VERCEL) {
    const ip = header("x-vercel-forwarded-for") || header("x-real-ip");
    if (ip) return ip;
  }
  const hops = Number(process.env.TRUSTED_PROXY_HOPS || 0);
  if (hops > 0) {
    const chain = String(req.headers["x-forwarded-for"] || "").split(",").map((s) => s.trim()).filter(Boolean);
    if (chain.length >= hops) return chain[chain.length - hops];
  }
  return req.socket?.remoteAddress || "unknown";
}

// The Android app serves its pages from https://localhost (Capacitor) and calls
// https://saarthi.works/api from there, so those origins get CORS headers.
const APP_ORIGINS = new Set(["https://localhost", "capacitor://localhost", "http://localhost"]);

function originAllowed(req) {
  const origin = req.headers.origin;
  if (!origin) return true; // same-origin fetches without Origin, curl, server-to-server: still rate-limited
  if (APP_ORIGINS.has(origin)) return true;
  let host;
  try {
    host = new URL(origin).hostname;
  } catch {
    return false;
  }
  const allowed = (process.env.ALLOWED_ORIGINS || "saarthi.works,www.saarthi.works,saarthi-work.vercel.app,swiftgig-phi.vercel.app,localhost,127.0.0.1")
    .split(",")
    .map((h) => h.trim())
    .filter(Boolean);
  const own = req.headers.host ? req.headers.host.split(":")[0] : "";
  return host === own || allowed.includes(host) || (host.endsWith(".vercel.app") && (host.startsWith("swiftgig-") || host.startsWith("saarthi-")));
}

/** Only our own pages (and our app) may call these endpoints from a browser. */
export function checkOrigin(req) {
  if (!originAllowed(req)) throw new HttpError(403, "forbidden");
}

function cors(req, res) {
  const origin = req.headers.origin;
  if (!origin || !originAllowed(req)) return;
  res.setHeader("Access-Control-Allow-Origin", origin);
  res.setHeader("Vary", "Origin");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
  res.setHeader("Access-Control-Max-Age", "86400");
}

/** Wraps a handler: POST only, origin check, uniform JSON errors, never leaks internals. */
export function endpoint(fn) {
  return async function handler(req, res) {
    cors(req, res);
    if (req.method === "OPTIONS") {
      res.statusCode = originAllowed(req) ? 204 : 403;
      return res.end();
    }
    try {
      if (req.method !== "POST") throw new HttpError(405, "method-not-allowed");
      checkOrigin(req);
      const body = await readJson(req);
      const out = await fn(body, req);
      send(res, 200, { ok: true, ...out });
    } catch (e) {
      if (e instanceof HttpError) return send(res, e.status, { ok: false, error: e.code, ...e.extra });
      console.error("[otp] unexpected", e);
      send(res, 500, { ok: false, error: "server" });
    }
  };
}

/*
 * Job Sense — an on-phone model that reads a job described in the customer's own words
 * (English, Hinglish, हिन्दी, मराठी, বাংলা, தமிழ், తెలుగు) and suggests the type of work and how
 * soon it's needed. No server, no API key: the model (~85 KB gzipped) is fetched once, cached by
 * the service worker, and a prediction takes well under a millisecond on a laptop.
 *
 * Model: two softmax (multinomial logistic regression) heads over hashed word, word-pair and
 * character n-gram features. Character n-grams are what let one small model cope with seven
 * scripts, romanised Hindi and typos. Trained by ml/train.mjs, evaluated by ml/eval.mjs.
 *
 * This file has no imports so ml/train.mjs can share the exact same featuriser.
 */

export const DIM = 1 << 12;

/** Lower-case, unify Unicode forms, keep letters / marks / digits of every script. */
export function normalize(text) {
  return String(text || "")
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, " ")
    .trim();
}

function fnv1a(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/**
 * Features for a piece of text: Map<bucket, value>, L2-normalised.
 * Also returns which word each feature came from, so the UI can show *why*.
 */
export function featurize(text, dim = DIM) {
  const words = normalize(text).split(" ").filter(Boolean);
  const raw = new Map();
  const owner = new Map(); // bucket → index of the word it came from (first seen)
  const add = (key, wi, weight = 1) => {
    const b = fnv1a(key) & (dim - 1);
    raw.set(b, (raw.get(b) || 0) + weight);
    if (!owner.has(b)) owner.set(b, wi);
  };
  words.forEach((w, i) => {
    add(`w:${w}`, i, 2);
    if (i > 0) add(`b:${words[i - 1]}_${w}`, i, 1);
    const chars = [...` ${w} `];
    for (let n = 2; n <= 4; n++) {
      for (let k = 0; k + n <= chars.length; k++) add(`c${n}:${chars.slice(k, k + n).join("")}`, i, 0.5);
    }
  });
  let norm = 0;
  for (const [b, v] of raw) {
    const s = Math.log1p(v);
    raw.set(b, s);
    norm += s * s;
  }
  norm = Math.sqrt(norm) || 1;
  for (const [b, v] of raw) raw.set(b, v / norm);
  return { x: raw, owner, words };
}

/* ---------------------------------------------------------------------------
 * Runtime model (int8 weights, sparse rows).
 * ------------------------------------------------------------------------ */

function softmax(z) {
  const m = Math.max(...z);
  const e = z.map((v) => Math.exp(v - m));
  const s = e.reduce((a, b) => a + b, 0);
  return e.map((v) => v / s);
}

/** Turn the JSON written by ml/train.mjs into a lookup-friendly model. */
export function loadModel(json) {
  const classes = [...json.services, ...json.urgency];
  const C = classes.length;
  const bytes = Uint8Array.from(atob(json.weights), (c) => c.charCodeAt(0));
  const w8 = new Int8Array(bytes.buffer);
  const rows = new Map();
  json.buckets.forEach((b, i) => rows.set(b, w8.subarray(i * C, (i + 1) * C)));
  return { ...json, C, rows };
}

/**
 * Predict for one text. Returns null for empty text.
 *   { service, serviceP, top: [{id, p}], urgency, urgencyP, why: [word…], ms }
 */
export function predict(model, text) {
  const t0 = typeof performance !== "undefined" ? performance.now() : Date.now();
  const { x, owner, words } = featurize(text, model.dim);
  if (!words.length) return null;
  const S = model.services.length;
  const z = [...model.bias];
  const wordPush = new Array(words.length).fill(0).map(() => new Float64Array(model.C));
  for (const [b, v] of x) {
    const row = model.rows.get(b);
    if (!row) continue;
    for (let c = 0; c < model.C; c++) {
      const contrib = row[c] * model.scale * v;
      z[c] += contrib;
      wordPush[owner.get(b)][c] += contrib;
    }
  }
  const ps = softmax(z.slice(0, S));
  const pu = softmax(z.slice(S));
  const order = ps.map((p, i) => [p, i]).sort((a, b) => b[0] - a[0]);
  const si = order[0][1];
  const ui = pu.indexOf(Math.max(...pu));
  const why = words
    .map((w, i) => [w, wordPush[i][si]])
    .filter(([, s]) => s > 0.15)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([w]) => w);
  const t1 = typeof performance !== "undefined" ? performance.now() : Date.now();
  return {
    service: model.services[si],
    serviceP: ps[si],
    top: order.slice(0, 3).map(([p, i]) => ({ id: model.services[i], p })),
    urgency: model.urgency[ui],
    urgencyP: pu[ui],
    why,
    ms: t1 - t0,
  };
}

/* ---------------------------------------------------------------------------
 * In the app: load once, lazily.
 * ------------------------------------------------------------------------ */
let pending = null;
export function getJobSense() {
  if (!pending) {
    pending = fetch("/models/jobsense-v1.json")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`model ${r.status}`))))
      .then(loadModel)
      .catch((err) => {
        pending = null;
        throw err;
      });
  }
  return pending;
}

/** Confidence below which the app shows the guess as a question, not a pre-filled answer. */
export const SURE = 0.55;

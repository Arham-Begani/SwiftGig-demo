// Train Job Sense and write frontend/public/models/jobsense-v1.json.
//   node ml/train.mjs            (deterministic: same data + seed → same model)
// Data: ml/data/train-phrases.json + ml/data/urgency-phrases.json, expanded below.
// ml/data/test.jsonl is NOT read here; it is only used by ml/eval.mjs.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { DIM as DEFAULT_DIM, featurize } from "../frontend/src/lib/jobsense.js";

const DIM = Number(process.env.DIM) || DEFAULT_DIM;

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const phrases = JSON.parse(readFileSync(join(ROOT, "ml/data/train-phrases.json"), "utf8"));
const timeWords = JSON.parse(readFileSync(join(ROOT, "ml/data/urgency-phrases.json"), "utf8"));
const lexicon = JSON.parse(readFileSync(join(ROOT, "ml/data/lexicon.json"), "utf8"));
delete phrases._about;
delete lexicon._about;
delete timeWords._about;

export const SERVICES = Object.keys(phrases);
export const URGENCY = ["urgent", "soon", "flexible"];

// Small seeded RNG so the dataset and the model are reproducible.
function rng(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** Every phrase, plain and with time words in its own language (sometimes English, as people mix). */
export function buildRows() {
  const rand = rng(42);
  const pick = (a) => a[Math.floor(rand() * a.length)];
  const rows = [];
  for (const service of SERVICES) {
    for (const [lang, list] of Object.entries(phrases[service])) {
      for (const base of list) {
        const group = `${service}|${base}`;
        rows.push({ text: base, service, urgency: "soon", lang, group });
        for (const u of URGENCY) {
          for (let k = 0; k < 2; k++) {
            const pool = rand() < 0.2 ? timeWords[u].en : timeWords[u][lang] || timeWords[u].en;
            const tw = pick(pool);
            const text = rand() < 0.75 ? `${base} ${tw}` : `${tw} ${base}`;
            rows.push({ text, service, urgency: u, lang, group });
          }
        }
      }
    }
    // Key words alone and in pairs: short posts like "nal leak" or "पंखा खराब".
    for (const [lang, words] of Object.entries(lexicon[service] || {})) {
      for (const w of words) {
        rows.push({ text: w, service, urgency: "soon", lang, group: `${service}|lex|${w}` });
        rows.push({ text: `${w} ${pick(words)}`, service, urgency: "soon", lang, group: `${service}|lex|${w}` });
      }
    }
  }
  return rows;
}

/** Multinomial logistic regression, two heads, Adam + L2. */
export function train(rows, { epochs = 25, lr = 0.05, l2 = 1e-5 } = {}) {
  const S = SERVICES.length;
  const C = S + URGENCY.length;
  const W = new Float64Array(DIM * C);
  const B = new Float64Array(C);
  const m = new Float64Array(DIM * C), v = new Float64Array(DIM * C);
  const mb = new Float64Array(C), vb = new Float64Array(C);
  const data = rows.map((r) => ({ x: [...featurize(r.text, DIM).x], s: SERVICES.indexOf(r.service), u: S + URGENCY.indexOf(r.urgency) }));
  // Balance trades: rarer trades count a little more.
  const freq = new Map();
  data.forEach((d) => freq.set(d.s, (freq.get(d.s) || 0) + 1));
  const maxF = Math.max(...freq.values());
  const b1 = 0.9, b2 = 0.999, eps = 1e-8;
  let step = 0;
  const local = rng(7);
  for (let ep = 0; ep < epochs; ep++) {
    for (let i = data.length - 1; i > 0; i--) {
      const j = Math.floor(local() * (i + 1));
      [data[i], data[j]] = [data[j], data[i]];
    }
    let loss = 0;
    for (const d of data) {
      step++;
      const z = Array.from(B);
      for (const [b, val] of d.x) for (let c = 0; c < C; c++) z[c] += W[b * C + c] * val;
      const grad = new Float64Array(C);
      const head = (from, to, target, weight) => {
        let mx = -Infinity;
        for (let c = from; c < to; c++) mx = Math.max(mx, z[c]);
        let sum = 0;
        for (let c = from; c < to; c++) sum += Math.exp(z[c] - mx);
        for (let c = from; c < to; c++) {
          const p = Math.exp(z[c] - mx) / sum;
          grad[c] = weight * (p - (c === target ? 1 : 0));
          if (c === target) loss -= Math.log(p + 1e-12);
        }
      };
      head(0, S, d.s, Math.sqrt(maxF / freq.get(d.s)));
      head(S, C, d.u, 1);
      const bc1 = 1 - b1 ** step, bc2 = 1 - b2 ** step;
      for (const [b, val] of d.x) {
        for (let c = 0; c < C; c++) {
          const k = b * C + c;
          const g = grad[c] * val + l2 * W[k];
          m[k] = b1 * m[k] + (1 - b1) * g;
          v[k] = b2 * v[k] + (1 - b2) * g * g;
          W[k] -= (lr * (m[k] / bc1)) / (Math.sqrt(v[k] / bc2) + eps);
        }
      }
      for (let c = 0; c < C; c++) {
        mb[c] = b1 * mb[c] + (1 - b1) * grad[c];
        vb[c] = b2 * vb[c] + (1 - b2) * grad[c] * grad[c];
        B[c] -= (lr * (mb[c] / bc1)) / (Math.sqrt(vb[c] / bc2) + eps);
      }
    }
    if (process.env.VERBOSE) console.log(`epoch ${ep + 1} loss ${(loss / data.length).toFixed(4)}`);
  }
  return { W, B, C };
}

/** Keep only rows that matter, quantise to int8 with one global scale. */
export function exportModel({ W, B, C }, { keep = Infinity } = {}) {
  let max = 0;
  for (let i = 0; i < W.length; i++) max = Math.max(max, Math.abs(W[i]));
  const scale = max / 127;
  // Keep the `keep` feature rows with the largest weights (L2 norm); the rest are near zero.
  const norms = [];
  for (let b = 0; b < DIM; b++) {
    let s2 = 0;
    for (let c = 0; c < C; c++) s2 += W[b * C + c] ** 2;
    if (s2 > 0) norms.push([s2, b]);
  }
  norms.sort((a, b) => b[0] - a[0]);
  const kept = norms.slice(0, keep).map(([, b]) => b).sort((a, b) => a - b);
  const buckets = [];
  const bytes = [];
  for (const b of kept) {
    buckets.push(b);
    for (let c = 0; c < C; c++) bytes.push(Math.max(-127, Math.min(127, Math.round(W[b * C + c] / scale))) & 0xff);
  }
  return {
    version: 1,
    trained: new Date().toISOString().slice(0, 10),
    services: SERVICES,
    urgency: URGENCY,
    dim: DIM,
    scale,
    bias: Array.from(B, (x) => +x.toFixed(5)),
    buckets,
    weights: Buffer.from(Uint8Array.from(bytes)).toString("base64"),
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const rows = buildRows();
  const t0 = Date.now();
  const model = exportModel(train(rows));
  const out = join(ROOT, "frontend/public/models/jobsense-v1.json");
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, JSON.stringify(model));
  writeFileSync(join(ROOT, "ml/data/train-expanded.jsonl"), rows.map(({ group, ...r }) => JSON.stringify(r)).join("\n") + "\n");
  console.log(`trained on ${rows.length} rows (${new Set(rows.map((r) => r.group)).size} distinct phrases) in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  console.log(`kept ${model.buckets.length} of ${DIM} feature rows; model file ${(JSON.stringify(model).length / 1024).toFixed(1)} KB`);
}

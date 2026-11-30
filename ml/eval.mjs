// Evaluate Job Sense on the held-out set and compare with the keyword guesser it replaces.
//   node ml/eval.mjs            → prints the report and writes ml/REPORT.md
//   node ml/eval.mjs --tune     → 5-fold grouped cross-validation on the training phrases only
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { loadModel, predict } from "../frontend/src/lib/jobsense.js";
import { buildRows, train, exportModel, SERVICES, URGENCY } from "./train.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

// The keyword guesser that shipped before Job Sense, read straight from constants.js.
const constants = readFileSync(join(ROOT, "frontend/src/lib/constants.js"), "utf8");
const KEYWORDS = Function(`return ${constants.match(/const KEYWORDS = (\{[\s\S]*?\n\});/)[1]}`)();
function guessService(text) {
  const t = ` ${String(text || "").toLowerCase()} `;
  return Object.entries(KEYWORDS).find(([, words]) => words.some((w) => t.includes(w)))?.[0] || null;
}

const LANGS = { en: "English", "hi-Latn": "Hinglish (Latin script)", hi: "Hindi", mr: "Marathi", bn: "Bengali", ta: "Tamil", te: "Telugu" };
const pct = (a, b) => (b ? `${((100 * a) / b).toFixed(1)}%` : "–");

function macroF1(pairs, labels) {
  let sum = 0, n = 0;
  for (const l of labels) {
    const tp = pairs.filter(([y, p]) => y === l && p === l).length;
    const fp = pairs.filter(([y, p]) => y !== l && p === l).length;
    const fn = pairs.filter(([y, p]) => y === l && p !== l).length;
    if (tp + fn === 0) continue;
    const prec = tp + fp ? tp / (tp + fp) : 0, rec = tp / (tp + fn);
    sum += prec + rec ? (2 * prec * rec) / (prec + rec) : 0;
    n++;
  }
  return n ? sum / n : 0;
}

if (process.argv.includes("--tune")) {
  const rows = buildRows();
  const groups = [...new Set(rows.map((r) => r.group))];
  for (const keep of (process.env.KEEP || "2000,4000,8000,32768").split(",").map(Number)) {
    let ok = 0, okU = 0, n = 0, size = 0;
    for (let f = 0; f < 5; f++) {
      const held = new Set(groups.filter((_, i) => i % 5 === f));
      const tr = rows.filter((r) => !held.has(r.group));
      const te = rows.filter((r) => held.has(r.group));
      const json = exportModel(train(tr), { keep });
      size += JSON.stringify(json).length / 5;
      const m = loadModel(json);
      for (const r of te) {
        const p = predict(m, r.text);
        ok += p.service === r.service;
        okU += p.urgency === r.urgency;
        n++;
      }
    }
    console.log(`keep ${keep}: trade ${pct(ok, n)}  urgency ${pct(okU, n)}  ~${(size / 1024).toFixed(0)} KB`);
  }
  process.exit(0);
}

const model = loadModel(JSON.parse(readFileSync(join(ROOT, "frontend/public/models/jobsense-v1.json"), "utf8")));
const test = readFileSync(join(ROOT, "ml/data/test.jsonl"), "utf8").trim().split("\n").map((l) => JSON.parse(l));
const trainTexts = new Set(buildRows().map((r) => r.text.toLowerCase()));
const overlap = test.filter((r) => trainTexts.has(r.text.toLowerCase())).length;

const results = test.map((r) => ({ ...r, p: predict(model, r.text), kw: guessService(r.text) }));
const n = results.length;
const svc = results.filter((r) => r.p.service === r.service).length;
const top3 = results.filter((r) => r.p.top.some((x) => x.id === r.service)).length;
const kw = results.filter((r) => r.kw === r.service).length;
const kwNone = results.filter((r) => !r.kw).length;
const urg = results.filter((r) => r.p.urgency === r.urgency).length;
const urgBase = results.filter((r) => r.urgency === "soon").length;
const sure = results.filter((r) => r.p.serviceP >= 0.55);
const sureOk = sure.filter((r) => r.p.service === r.service).length;
const times = results.map((r) => r.p.ms).sort((a, b) => a - b);
const median = times[Math.floor(times.length / 2)];
const modelKB = readFileSync(join(ROOT, "frontend/public/models/jobsense-v1.json")).length / 1024;

const lines = [];
const out = (s = "") => lines.push(s);
out("# Job Sense evaluation");
out();
out(`Run: ${new Date().toISOString().slice(0, 16).replace("T", " ")} UTC, \`node ml/eval.mjs\`. Model trained ${model.trained}, file ${modelKB.toFixed(1)} KB.`);
out();
out(`Held-out set: ${n} job descriptions in ${Object.keys(LANGS).length} languages (\`ml/data/test.jsonl\`), written separately from the training phrases. They are synthetic: written for this project with AI assistance, not collected from users. ${overlap} of them appear word-for-word in the training data.`);
out();
out("| | Keyword guesser (before) | Job Sense (after) |");
out("|---|---|---|");
out(`| Type of work, top answer correct | ${pct(kw, n)} (${kw}/${n}) | **${pct(svc, n)}** (${svc}/${n}) |`);
out(`| Type of work, right answer in top 3 | – | ${pct(top3, n)} |`);
out(`| No guess at all | ${pct(kwNone, n)} | 0% |`);
out(`| Macro F1, type of work | ${macroF1(results.map((r) => [r.service, r.kw]), SERVICES).toFixed(2)} | ${macroF1(results.map((r) => [r.service, r.p.service]), SERVICES).toFixed(2)} |`);
out(`| How soon (today / this week / flexible) | always "this week": ${pct(urgBase, n)} | **${pct(urg, n)}** |`);
out();
out(`When Job Sense is at least 55% sure (it pre-fills the form): ${sure.length}/${n} jobs, ${pct(sureOk, sure.length)} correct. Below that it asks instead.`);
out();
out(`Median prediction time: ${median.toFixed(2)} ms on the evaluation machine (Node ${process.version}, cloud VM). Not yet measured on a low-end phone.`);
out();
out("## By language");
out();
out("| Language | Jobs | Keyword guesser | Job Sense: type of work | Job Sense: how soon |");
out("|---|---|---|---|---|");
for (const [code, name] of Object.entries(LANGS)) {
  const rs = results.filter((r) => r.lang === code);
  out(`| ${name} | ${rs.length} | ${pct(rs.filter((r) => r.kw === r.service).length, rs.length)} | ${pct(rs.filter((r) => r.p.service === r.service).length, rs.length)} | ${pct(rs.filter((r) => r.p.urgency === r.urgency).length, rs.length)} |`);
}
out();
out("## Every miss");
out();
out("| Text | Expected | Job Sense said | Confidence |");
out("|---|---|---|---|");
for (const r of results.filter((r) => r.p.service !== r.service || r.p.urgency !== r.urgency)) {
  out(`| ${r.text} | ${r.service}, ${r.urgency} | ${r.p.service}, ${r.p.urgency} | ${(100 * r.p.serviceP).toFixed(0)}% |`);
}
out();
out("## Limits");
out();
out("- Both the training phrases and the test set are synthetic and small. Real customers will write things we did not imagine; accuracy on real posts is not measured yet.");
out("- Indic-language phrases have not been reviewed by native speakers of each language yet.");
out("- The model only suggests. The customer always sees the guess and can change it before posting.");

const report = lines.join("\n") + "\n";
writeFileSync(join(ROOT, "ml/REPORT.md"), report);
console.log(report);

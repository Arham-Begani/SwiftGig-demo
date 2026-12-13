import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createHmac } from "node:crypto";
import { PGlite } from "@electric-sql/pglite";
import { demo, empty } from "../lib/seed.mjs";
import { book, change, home, tick } from "../lib/jobs.mjs";
import { level, matches, profile, metrics, estimate, langs, day } from "../lib/common.mjs";
import { messages, msg } from "../lib/messages.mjs";
import { problem } from "../lib/ai.mjs";
import { receive, localCommand } from "../lib/chat.mjs";
import { run } from "../lib/store.mjs";
import { enqueue, payload, signed } from "../lib/cloud.mjs";
const now = Date.parse("2026-12-13T18:10:00+05:30");
const draft = {
  area: "Rajajinagar",
  worker: "ravi",
  address: "House 24, Main Road",
  when: "now",
  ...problem("leak"),
};
function setup() {
  const s = demo(now),
    f = s.families[0],
    w = s.workers[0];
  f.phone = "91001";
  w.phone = "91002";
  f.optIn = true;
  const j = book(s, f, draft, now);
  return { s, f, w, j };
}
test("opt-out, deletion and privacy commands do not require AI", () => {
  for (const input of ["STOP", "रोकें", "ನಿಲ್ಲಿಸಿ"]) assert.equal(localCommand(input), "stop");
  for (const input of ["delete my data", "मेरा डेटा हटाओ", "ನನ್ನ ಮಾಹಿತಿ ಅಳಿಸಿ"])
    assert.equal(localCommand(input), "delete");
  assert.equal(localCommand("UPI ravi@bank"), "upi ravi@bank");
  assert.equal(localCommand("Water dripping under sink"), null);
});
test("level, distance, trade, availability, capped results and observed price", () => {
  assert.deepEqual([0, 4, 5, 24, 25, 99, 100].map(level), [
    "New",
    "New",
    "Trusted",
    "Trusted",
    "Pro",
    "Pro",
    "Star",
  ]);
  const s = demo(now);
  assert.equal(matches(s, draft, now).length, 3);
  s.workers[0].until = now + 10000;
  assert.equal(
    matches(s, draft, now).some((w) => w.id === "ravi"),
    false,
  );
  assert.deepEqual(
    matches(s, { ...draft, area: "Koramangala" }, now).map((x) => x.id),
    ["kiran"],
  );
  assert.deepEqual(estimate(s, "Rajajinagar", "Plumber", "leak"), [250, 400]);
  assert.equal(estimate(s, "Koramangala", "Plumber", "leak"), null);
});
test("no private fields before acceptance, no skipping stages, only family confirms once", () => {
  const { s, f, w, j } = setup();
  assert.equal(home(s, f).jobs[0].phone, undefined);
  assert.ok(!JSON.stringify(profile(s, w)).includes(w.phone));
  assert.ok(!s.outbox[0].message.body.includes(j.address));
  assert.throws(() => change(s, j, f, "accepted", {}, now));
  assert.throws(() => book(s, f, draft, now));
  change(s, j, w, "accepted", {}, now);
  assert.equal(home(s, f).jobs[0].phone, w.phone);
  assert.throws(() => change(s, j, w, "reached"));
  change(s, j, w, "travelling");
  change(s, j, w, "reached");
  assert.throws(() => change(s, j, w, "submitted", { amount: 200 }));
  j.photo = "/api/media/proof";
  change(s, j, w, "submitted", { amount: 350 });
  assert.throws(() => change(s, j, w, "rate", { rating: 5 }));
  assert.throws(() => change(s, j, f, "rate", { rating: 6 }));
  change(s, j, f, "rate", { rating: 5 });
  assert.equal(profile(s, w).n, 43);
  assert.ok(!JSON.stringify(profile(s, w)).includes(j.photo));
  assert.throws(() => change(s, j, f, "rate", { rating: 5 }));
  assert.equal(j.events.length, 6);
});
test("timeout hands off once at 10 minutes and rejects stale taps", () => {
  const { s, w, j, f } = setup();
  tick(s, now + 599999);
  assert.equal(j.worker, "ravi");
  tick(s, now + 600000);
  assert.notEqual(j.worker, "ravi");
  assert.throws(() => change(s, j, w, "accepted", {}, now + 600001));
  tick(s, now + 1200000);
  tick(s, now + 1800000);
  assert.equal(j.worker, null);
  assert.equal(metrics(s, "Rajajinagar", "Plumber", now).waiting.length, 1);
  change(s, j, f, "cancelYes");
  assert.equal(metrics(s, "", "", now).waiting.length, 0);
});
test("WhatsApp voice signup, resumable states, job, proof, rating, deletion and opt in", () => {
  const s = empty();
  const talk = (phone, text, button, ai, media) =>
    receive(s, { phone, text, button, ai, media, at: now });
  const w = (...args) => talk("91001", ...args),
    f = (...args) => talk("91002", ...args);
  w("ನಮಸ್ಕಾರ");
  assert.equal(s.outbox.at(-1).message.lang, "kn");
  w("", "work");
  w("", "", { name: "Ravi", area: "Rajajinagar", trades: ["Plumber"], years: 7 });
  w("", "yes");
  w("", "skip");
  w("", "skip");
  const worker = s.workers[0];
  assert.equal(worker.years, 7);
  w("busy today");
  assert.ok(worker.until > now);
  w("free today");
  assert.equal(worker.until, 0);
  f("Hi");
  f("", "hire");
  f("", "Rajajinagar");
  f("Leak", "", { issue: "leak" });
  f("", "find");
  f("", "pick_" + worker.id);
  f("", "now");
  f("Main Road, Block 4");
  f("", "confirm");
  const j = s.jobs[0];
  const tap = (k) => w("", k + ":" + j.id);
  tap("call");
  assert.equal(s.outbox.at(-1).message.id, "private");
  tap("accept");
  tap("trip");
  tap("travelling");
  tap("reached");
  tap("done");
  w("", "", { realWork: false }, { image: true, url: "bad" });
  assert.equal(j.photo, undefined);
  w("", "", { realWork: true }, { image: true, url: "good" });
  w("", "", { amount: 410 });
  assert.equal(j.status, "submitted");
  f("", "5:" + j.id);
  assert.equal(j.status, "confirmed");
  f("", "save:" + j.id);
  assert.deepEqual(s.families[0].saved, [worker.id]);
  w("my link");
  assert.match(s.outbox.at(-1).message.body, /\/w\/ravi/);
  w("stop");
  assert.equal(worker.optIn, false);
  w("delete my data");
  w("", "erase");
  assert.equal(s.workers.length, 0);
  assert.equal(s.jobs[0].worker, null);
  assert.equal(s.jobs[0].photo, undefined);
  assert.equal(s.jobs[0].address, undefined);
});
test("weekly summary and local opt-in highlights run once", () => {
  const s = demo(now);
  s.workers[0].phone = "123";
  tick(s, now);
  tick(s, now + 60000);
  assert.equal(s.outbox.filter((x) => x.message.id === "weekly").length, 1);
  const end = now + day * 18;
  tick(s, end);
  assert.equal(
    s.outbox.some((x) => x.message.id === "top"),
    false,
  );
  s.workers[0].rank = true;
  tick(s, end);
  tick(s, end);
  assert.equal(s.outbox.filter((x) => x.message.id === "top").length, 1);
});
test("localized copy, reply limits, list routing and address interpolation", () => {
  for (const lang of Object.keys(langs))
    for (const k of Object.keys(messages)) {
      const m = msg(k, lang, {
        address: Array(18).fill("Road").join(" "),
        name: "A B C",
        when: "22 Jan 2027 5:00 pm",
        comment: "A nice job with good results today",
      });
      assert.ok(m.body && m.body.split(/\s+/).length < 40, k + " " + lang);
      for (const b of m.buttons) assert.ok(b.title.length <= 20, b.id + " " + lang);
    }
  assert.equal(payload("1", msg("rate")).interactive.type, "list");
  assert.equal(payload("1", msg("offer")).interactive.type, "button");
});
test("webhook authenticates bytes, ignores duplicate events and other phone IDs", () => {
  const sig = "sha256=" + createHmac("sha256", "test").update("event").digest("hex");
  assert.ok(signed("event", sig, "test"));
  assert.ok(!signed("other", sig, "test"));
  const s = { seen: [], inbox: [] },
    payload = {
      entry: [
        { changes: [{ value: { metadata: { phone_number_id: "1" }, messages: [{ id: "abc" }] } }] },
      ],
    };
  enqueue(s, payload, "2");
  assert.equal(s.inbox.length, 0);
  enqueue(s, payload, "1");
  enqueue(s, payload, "1");
  assert.equal(s.inbox.length, 1);
});
test("Postgres migration and transactional rollback with embedded Postgres", async () => {
  const db = new PGlite();
  try {
    await db.exec(await readFile(new URL("../schema.sql", import.meta.url), "utf8"));
    const { s } = setup();
    await run(db, (d) => Object.assign(d, s));
    await assert.rejects(
      run(db, (d) => {
        d.workers.length = 0;
        throw Error("abort");
      }),
    );
    assert.equal(await run(db, (d) => d.workers.length), 5);
    assert.equal((await db.query("select * from saarthi.job_events")).rows.length, 1);
    assert.equal((await db.query("select * from saarthi.reviews")).rows.length, 107);
  } finally {
    await db.close();
  }
});

import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { PGlite } from "@electric-sql/pglite";
import { compress } from "../lib/ai.mjs";
import { empty } from "../lib/seed.mjs";
import { hash } from "../lib/jobs.mjs";
import { run } from "../lib/store.mjs";
import { invalidSettings, demoMode } from "../lib/config.mjs";
import { persistEvents, takeNext } from "../lib/cloud.mjs";
import {
  session,
  openSession,
  token,
  cookie,
  checkOrigin,
  parseBody,
  bounded,
  trustedMedia,
  quota,
} from "../lib/security.mjs";
test("production disables simulation and rejects incomplete live configuration", () => {
  assert.equal(demoMode({ NODE_ENV: "production", SAARTHI_DEMO: "1" }), false);
  const bad = invalidSettings({
    PUBLIC_ORIGIN: "http://localhost",
    DATABASE_URL: "postgres://app:password@db.example/test?sslmode=disable",
  });
  for (const k of [
    "PUBLIC_ORIGIN",
    "DATABASE_URL",
    "ADMIN_TOKEN",
    "ADMIN_TOTP_SECRET",
    "WA_APP_SECRET",
    "GEMINI_API_KEY",
  ])
    assert.ok(bad.includes(k));
});
test("admin requires both factors, rejects replay and expires independently", () => {
  const s = empty();
  // RFC 6238 SHA-1 test vector, last six digits.
  const env = { ADMIN_TOKEN: token(), ADMIN_TOTP_SECRET: "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ" };
  const input = { key: env.ADMIN_TOKEN, otp: "287082" };
  const id = hash(token());
  for (const data of [{ key: input.key }, { otp: input.otp }])
    assert.throws(() => openSession(s, true, data, id, env, 59000));
  openSession(s, true, input, id, env, 59000);
  assert.ok(session(s, id, true, 60000));
  assert.equal(session(s, id, false, 60000), undefined);
  assert.equal(session(s, id, true, 59000 + 1800000), undefined);
  assert.throws(() => openSession(s, true, input, hash(token()), env, 60000));
  assert.deepEqual(cookie(true, true), {
    httpOnly: true,
    secure: true,
    sameSite: "strict",
    path: "/",
    maxAge: 0,
  });
});
test("one-use family sign-in invalidates outstanding links and cannot authorize operations", () => {
  const s = empty(),
    code = randomUUID(),
    id = hash(token());
  s.families.push({ id: "a" });
  s.sessions.push({ id: hash(code), family: "a", login: true, expires: 8000 });
  assert.throws(() => openSession(s, false, { code }, id, {}, 8001));
  openSession(s, false, { code }, id, {}, 7000);
  assert.equal(session(s, id, false, 7100).family, "a");
  assert.equal(session(s, id, true, 7100), undefined);
  assert.throws(() => openSession(s, false, { code }, id, {}, 7200));
});
test("same-origin boundary and streaming body limits", async () => {
  const origin = "https://app.example";
  const req = new Request(origin, {
    method: "POST",
    headers: { origin, "x-saarthi": "1", "content-type": "application/json" },
    body: JSON.stringify({ area: "Rajajinagar" }),
  });
  checkOrigin(req, false, origin);
  assert.throws(() => checkOrigin(req, false, "https://other.example"));
  await assert.rejects(bounded(req.clone(), 5), /size/);
  assert.deepEqual(await parseBody(req, "home"), { area: "Rajajinagar" });
  const form = new FormData();
  form.set("text", "tap leak");
  form.append("text", "extra");
  await assert.rejects(parseBody(new Request(origin, { method: "POST", body: form }), "analyse"));
});
test("image format checks and metadata stripping, bounded audio and trusted media source", async () => {
  const jpeg = await sharp({ create: { width: 1200, height: 20, channels: 3, background: "red" } })
    .withMetadata()
    .jpeg()
    .toBuffer();
  const output = await compress(jpeg, "image/jpeg");
  const meta = await sharp(output.bytes).metadata();
  assert.equal(meta.format, "webp");
  assert.equal(meta.width, 1080);
  assert.equal(meta.exif, undefined);
  await assert.rejects(compress(jpeg, "image/png"));
  await assert.rejects(compress(jpeg, "audio/webm"));
  await assert.rejects(compress(Buffer.alloc(5242881), "image/jpeg"));
  assert.throws(() => trustedMedia("https://example.com/"));
  assert.equal(trustedMedia("https://lookaside.fbsbx.com/work"), "https://lookaside.fbsbx.com/work");
});
test("durable rate limits and inbound deduplication survive transactions and cleanup", async () => {
  const db = new PGlite();
  try {
    const sql = await readFile(new URL("../schema.sql", import.meta.url), "utf8");
    await db.exec(sql);
    await db.exec(sql);
    await quota(db, "a", 1, 60, 15000);
    await assert.rejects(quota(db, "a", 1, 60, 15001), /limited/);
    await quota(db, "a", 1, 60, 61000);
    const payload = {
      entry: [
        {
          changes: [
            {
              value: { metadata: { phone_number_id: "1" }, messages: [{ id: "event-1", from: "123" }] },
            },
          ],
        },
      ],
    };
    await persistEvents(db, payload, "1");
    const next = await takeNext(db);
    assert.equal(next.q, "inbox");
    assert.equal(await takeNext(db), undefined);
    await run(db, (s) => {
      assert.equal(s.inbox.length, 1);
      s.inbox = [];
      s.sweep = true;
    });
    await persistEvents(db, payload, "1");
    assert.equal(await run(db, (s) => s.inbox.length), 0);
  } finally {
    await db.close();
  }
});
import { familyView, publicProfile, principal, visibleImage } from "../lib/reads.mjs";
import { demo } from "../lib/seed.mjs";
test("database projections separate family and public data and enforce media consent", async () => {
  const db = new PGlite();
  try {
    await db.exec(await readFile(new URL("../schema.sql", import.meta.url), "utf8"));
    const id = hash(token()),
      imageId = randomUUID(),
      url = "/api/media/" + imageId;
    await run(db, (s) => {
      Object.assign(s, demo());
      s.workers[0].phone = "private";
      s.workers[0].upi = "private";
      s.sessions.push({ id, admin: false, family: "demo", expires: Date.now() + 100000 });
      s.uploads = [
        {
          id: imageId,
          mime: "image/webp",
          bytes: Buffer.from("test"),
          owner: "demo",
          transcript: null,
        },
      ];
      const job = s.jobs[0];
      job.photo = url;
      job.publish = false;
    });
    assert.equal(await principal(db, id, false), "demo");
    await assert.rejects(principal(db, id, true), /unauthorized/);
    const f = await familyView(db, id);
    assert.equal(f.jobs.length, 3);
    assert.equal(f.regulars.length, 3);
    assert.equal(f.regulars[0].n, 42);
    const p = await publicProfile(db, "ravi");
    assert.equal(p.n, 42);
    assert.ok(!JSON.stringify(p).includes("private"));
    assert.ok(!JSON.stringify(p).includes(url));
    assert.equal(await visibleImage(db, imageId, hash("other")), undefined);
    assert.equal((await visibleImage(db, imageId, id)).mime, "image/webp");
    await run(db, (s) => {
      s.sessions = [];
      s.jobs.find((j) => j.photo === url).publish = true;
    });
    await assert.rejects(familyView(db, id), /login/);
    assert.equal((await visibleImage(db, imageId, hash("other"))).mime, "image/webp");
  } finally {
    await db.close();
  }
});

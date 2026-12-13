// Abuse and stress tests for email sign-in codes (/api/otp/*).
// Runs against a dev server wired to the Firebase emulators and a file mailbox:
//
//   firebase emulators:start --project demo-swiftgig --only auth,firestore
//   VITE_USE_EMULATORS=true FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 \
//     GCLOUD_PROJECT=demo-swiftgig OTP_DEV_MAILBOX=/tmp/mailbox OTP_IP_MAX_STARTS=1000 OTP_IP_MAX_VERIFIES=1000 TRUSTED_PROXY_HOPS=1 npx vite --port 5173
//   BASE=http://127.0.0.1:5173 MAILBOX=/tmp/mailbox node tests/otp-stress.test.mjs
//
// Optional: LIMITED_BASE=<a second server with the default per-IP limits and TRUSTED_PROXY_HOPS=1>
// for the IP-limit test (the test sends X-Forwarded-For to act as different callers).
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { initializeApp as adminApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { initializeApp } from "firebase/app";
import { connectAuthEmulator, getAuth, signInWithCustomToken, signOut } from "firebase/auth";

const BASE = process.env.BASE || "http://127.0.0.1:5173";
const MAILBOX = process.env.MAILBOX;
process.env.FIRESTORE_EMULATOR_HOST ||= "127.0.0.1:8080";
process.env.FIREBASE_AUTH_EMULATOR_HOST ||= "127.0.0.1:9099";
const db = getFirestore(adminApp({ projectId: "demo-swiftgig" }, "otp-test"));
const clientAuth = getAuth(initializeApp({ apiKey: "demo", projectId: "demo-swiftgig", authDomain: "demo" }, "otp-client"));
connectAuthEmulator(clientAuth, "http://127.0.0.1:9099", { disableWarnings: true });

const run = Date.now().toString(36);
let pass = 0;
const failures = [];
const check = (cond, name, detail = "") => {
  if (cond) pass++;
  else failures.push(`${name}${detail ? ` — ${detail}` : ""}`);
  console.log(`${cond ? "  ✓" : "  ✗"} ${name}${!cond && detail ? ` — ${detail}` : ""}`);
};
const section = (s) => console.log(`\n${s}`);
const docRef = (email) => db.collection("otp_codes").doc(createHash("sha256").update(email).digest("hex"));
const mail = (email) => JSON.parse(readFileSync(`${MAILBOX}/${email}.json`, "utf8"));
const email = (tag) => `qa.${tag}.${run}@gmail.com`;

async function post(path, body, headers = {}, base = BASE) {
  const t0 = performance.now();
  const res = await fetch(`${base}/api/otp/${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
  let data = {};
  try {
    data = await res.json();
  } catch {
    /* empty */
  }
  return { status: res.status, ms: performance.now() - t0, ...data };
}
const start = (e, purpose = "signup", extra = {}, headers) => post("start", { email: e, purpose, name: "QA Person", lang: "en", ...extra }, headers);
const verify = (e, code, purpose = "signup", headers) => post("verify", { email: e, code, purpose }, headers);
const wrongCode = (c) => String((Number(c) + 1) % 1_000_000).padStart(6, "0");
const coolDown = (e) => docRef(e).update({ sentAt: 0 });

async function signUp(tag) {
  const e = email(tag);
  await start(e);
  const r = await verify(e, mail(e).code);
  return { e, ...r };
}

section("1. Happy path: sign up, sign in with the token, log in again");
{
  const e = email("happy");
  const s = await start(e);
  check(s.status === 200 && s.ok, "start returns ok", JSON.stringify(s));
  const m = mail(e);
  check(/^\d{6}$/.test(m.code), "code is 6 digits");
  check(m.subject.startsWith(m.code), "code is in the subject (shows in notifications)");
  const stored = (await docRef(e).get()).data();
  check(stored && !JSON.stringify(stored).includes(m.code), "code is not stored in plain text");
  const v = await verify(e, m.code);
  check(v.status === 200 && v.token && v.isNew === true, "verify returns a token for a new account", JSON.stringify(v).slice(0, 120));
  const cred = await signInWithCustomToken(clientAuth, v.token);
  check(cred.user.email === e && cred.user.emailVerified, "token signs in; email marked verified");
  const uid = cred.user.uid;
  await signOut(clientAuth);
  const again = await start(e, "signup");
  check(again.status === 200 && again.ok, "second sign-up with same email answers like any other (no account check at start)", JSON.stringify(again));
  const av = await verify(e, mail(e).code, "signup");
  const cred1 = await signInWithCustomToken(clientAuth, av.token);
  check(cred1.user.uid === uid && av.isNew === false, "…and its code signs in to the existing account, not a new one");
  await signOut(clientAuth);
  await coolDown(e);
  const l = await start(`  ${e.toUpperCase()}  `, "login");
  check(l.status === 200, "login start works with different case + spaces", JSON.stringify(l));
  const lv = await verify(e, mail(e).code, "login");
  const cred2 = await signInWithCustomToken(clientAuth, lv.token);
  check(cred2.user.uid === uid && lv.isNew === false, "login lands on the same account");
  await signOut(clientAuth);
}

section("2. Email checks");
{
  const bad = ["", "plainaddress", "@no-local.com", "a@b", "a@b.c", "two@@at.com", "dot.@end.com", ".dot@start.com", "do..ts@x.com", "space in@gmail.com", "a".repeat(65) + "@gmail.com", `x@${"d".repeat(250)}.com`, "<script>@x.com", "a@-bad-.com"];
  for (const b of bad) {
    const r = await start(b);
    check(r.status === 400 && r.error === "email-invalid", `rejects ${JSON.stringify(b.slice(0, 30))}`, `${r.status} ${r.error}`);
  }
  for (const [typo, fix] of [["ravi@gmial.com", "ravi@gmail.com"], ["ravi@gmail.con", "ravi@gmail.com"], ["ravi@yahooo.com", "ravi@yahoo.com"], ["ravi@hotmial.com", "ravi@hotmail.com"]]) {
    const r = await start(typo);
    check(r.status === 400 && r.error === "email-typo" && r.suggestion === fix, `suggests ${fix} for ${typo}`, JSON.stringify(r));
  }
  for (const d of ["x@mailinator.com", "x@yopmail.com", "x@10minutemail.com", "x@sub.guerrillamail.com"]) {
    const r = await start(d);
    check(r.status === 400 && r.error === "email-disposable", `refuses throwaway ${d}`, JSON.stringify(r));
  }
  const nx = await start(`x@no-such-domain-${run}-zz.com`);
  check(nx.status === 400 && nx.error === "email-domain", "refuses a domain that doesn't exist", JSON.stringify(nx));
  const nouser = email("nouser");
  const ln = await start(nouser, "login");
  check(ln.status === 200 && ln.ok, "login for unknown email answers like any other (no account enumeration)", JSON.stringify(ln));
  const lnv = await verify(nouser, mail(nouser).code, "login");
  check(!!lnv.token && lnv.isNew === true, "…and once the code proves the inbox, the account is created", JSON.stringify(lnv).slice(0, 120));
  const nn = await start(email("noname"), "signup", { name: " " });
  check(nn.status === 400 && nn.error === "name-invalid", "sign-up without a name refused");
}

section("3. Malformed requests never crash the server");
{
  const get = await fetch(`${BASE}/api/otp/start`);
  check(get.status === 405, "GET → 405");
  const cases = [
    ["not json", "{oops"],
    ["array body", "[1,2,3]"],
    ["null body", "null"],
    ["number email", { email: 12345, purpose: "signup", name: "Abc" }],
    ["object email", { email: { $gt: "" }, purpose: "signup", name: "Abc" }],
    ["bad purpose", { email: email("p"), purpose: "admin", name: "Abc" }],
    ["missing purpose", { email: email("p2"), name: "Abc" }],
    ["prototype pollution", JSON.parse(`{"__proto__":{"admin":true},"email":"${email("proto")}","purpose":"nope"}`)],
  ];
  for (const [name, body] of cases) {
    const r = await post("start", body);
    check(r.status === 400, `${name} → 400`, `${r.status} ${r.error}`);
  }
  const big = await post("start", { email: email("big"), purpose: "signup", name: "x".repeat(10_000) });
  check(big.status === 413, "10 KB body → 413", `${big.status}`);
  for (const code of ["", "12345", "1234567", "abcdef", "12 34 5", "١٢٣٤٥٦", null, 123456]) {
    const r = await post("verify", { email: email("happy"), purpose: "signup", code });
    check(r.status === 400 && r.error === "code-invalid", `code ${JSON.stringify(code)} → code-invalid`, `${r.status} ${r.error}`);
  }
  const evil = await start(email("origin"), "signup", {}, { Origin: "https://evil.example" });
  check(evil.status === 403, "request from another website's page → 403");
  const ok = await start(email("origin2"), "signup", {}, { Origin: "https://swiftgig-phi.vercel.app" });
  check(ok.status === 200, "request from our own site → 200", JSON.stringify(ok));
  const weird = await start(email("name"), "signup", { name: "<img src=x onerror=alert(1)> \u0000 Ravi" });
  check(weird.status === 200, "odd characters in name don't break sign-up");
}

section("4. Resend limits");
{
  const e = email("resend");
  await start(e);
  const r = await start(e);
  check(r.status === 429 && r.error === "resend-too-soon" && r.retryIn > 0 && r.retryIn <= 45, "instant resend → wait message with seconds", JSON.stringify(r));
  for (let i = 0; i < 4; i++) {
    await coolDown(e);
    await start(e);
  }
  await coolDown(e);
  const sixth = await start(e);
  check(sixth.status === 429 && sixth.error === "too-many-codes", "6th code in an hour refused", JSON.stringify(sixth));
  const sends = (await docRef(e).get()).data().sends.length;
  check(sends === 5, "exactly 5 emails recorded", String(sends));
}

section("5. Wrong codes lock after 5 tries; the right code then fails too");
{
  const e = email("wrong");
  await start(e);
  const code = mail(e).code;
  const left = [];
  for (let i = 0; i < 4; i++) left.push((await verify(e, wrongCode(code))).attemptsLeft);
  check(JSON.stringify(left) === "[4,3,2,1]", "attempts count down 4,3,2,1", JSON.stringify(left));
  const fifth = await verify(e, wrongCode(code));
  check(fifth.status === 429 && fifth.error === "code-locked", "5th wrong → locked");
  const right = await verify(e, code);
  check(right.status === 429 && right.error === "code-locked", "correct code refused once locked");
}

section("6. 200 parallel guesses can't get more than 5 tries");
{
  const e = email("brute");
  await start(e);
  const code = mail(e).code;
  const guesses = Array.from({ length: 200 }, (_, i) => String((Number(code) + 1 + i) % 1_000_000).padStart(6, "0"));
  const rs = await Promise.all(guesses.map((g) => verify(e, g)));
  const wrong = rs.filter((r) => r.error === "code-wrong").length;
  const locked = rs.filter((r) => r.error === "code-locked").length;
  const crashed = rs.filter((r) => r.status >= 500).length;
  const tokens = rs.filter((r) => r.token).length;
  const attempts = (await docRef(e).get()).data().attempts;
  check(tokens === 0, "no guess got in");
  check(attempts <= 5, "stored attempts never pass 5", String(attempts));
  check(wrong <= 4, "at most 4 'wrong, try again' answers", `wrong=${wrong} locked=${locked} 5xx=${crashed}`);
  check(crashed === 0, "no server errors under contention (busy → 429)", `${crashed} × 5xx`);
  const counted = wrong + locked;
  check(counted + rs.filter((r) => r.error === "too-many-requests").length === 200, "every guess got a clean answer", `wrong=${wrong} locked=${locked}`);
}

section("7. The right code sent 25 times at once creates exactly one account");
{
  const e = email("race");
  await start(e);
  const code = mail(e).code;
  const rs = await Promise.all(Array.from({ length: 25 }, () => verify(e, code)));
  const tokens = rs.filter((r) => r.token).length;
  check(tokens === 1, "exactly one sign-in token", `${tokens} tokens; ${[...new Set(rs.map((r) => r.error || "ok"))].join(",")}`);
  check(rs.filter((r) => r.status >= 500).length === 0, "no server errors");
  const replay = await verify(e, code);
  check(replay.error === "code-expired", "replaying a used code fails");
}

section("8. 20 parallel 'send code' requests for one email send one email");
{
  const e = email("parallelstart");
  const rs = await Promise.all(Array.from({ length: 20 }, () => start(e)));
  const okCount = rs.filter((r) => r.ok).length;
  check(okCount === 1, "only one request sends", `${okCount} sent; ${[...new Set(rs.map((r) => r.error || "ok"))].join(",")}`);
  check(rs.filter((r) => r.status >= 500).length === 0, "no server errors");
}

section("9. Expired and wrong-purpose codes");
{
  const e = email("expire");
  await start(e);
  const code = mail(e).code;
  await docRef(e).update({ expiresAt: new Date(Date.now() - 1000) });
  check((await verify(e, code)).error === "code-expired", "code past 10 minutes fails");
  const { e: e2 } = await signUp("purpose");
  await coolDown(e2);
  await start(e2, "login");
  const c2 = mail(e2).code;
  check((await verify(e2, c2, "signup")).error === "code-expired", "login code can't be used to sign up");
  check(!!(await verify(e2, c2, "login")).token, "…but works for login");
  const other = email("other");
  await start(other);
  check((await verify(email("never-asked"), mail(other).code)).error === "code-expired", "someone else's code doesn't work for your email");
}

section("10. Throughput: 150 people sign up at the same moment");
{
  const people = Array.from({ length: 150 }, (_, i) => email(`load${i}`));
  const t0 = performance.now();
  const starts = await Promise.all(people.map((e) => start(e)));
  const verifies = await Promise.all(people.map((e) => verify(e, mail(e).code)));
  const total = performance.now() - t0;
  const okStarts = starts.filter((r) => r.ok).length;
  const okVerifies = verifies.filter((r) => r.token).length;
  const lat = [...starts, ...verifies].map((r) => r.ms).sort((a, b) => a - b);
  const p = (q) => Math.round(lat[Math.floor(q * (lat.length - 1))]);
  check(okStarts === 150 && okVerifies === 150, "all 150 got a code and an account", `starts=${okStarts} verifies=${okVerifies}`);
  console.log(`    300 requests in ${Math.round(total)} ms · p50 ${p(0.5)} ms · p95 ${p(0.95)} ms · max ${p(1)} ms`);
}

if (process.env.LIMITED_BASE) {
  section("11. Per-IP limit (server with default limits)");
  const ip = `203.0.113.${Math.floor(Math.random() * 200) + 1}`;
  const rs = [];
  for (let i = 0; i < 32; i++) rs.push(await post("start", { email: email(`ip${i}`), purpose: "signup", name: "QA" }, { "X-Forwarded-For": ip }, process.env.LIMITED_BASE));
  const firstBlock = rs.findIndex((r) => r.error === "too-many-requests");
  check(firstBlock === 30, "31st request from one address in 10 minutes is refused", `blocked at #${firstBlock + 1}`);
  const other = await post("start", { email: email("ip-other"), purpose: "signup", name: "QA" }, { "X-Forwarded-For": "198.51.100.7" }, process.env.LIMITED_BASE);
  check(other.ok, "a different address is unaffected");
}

console.log(`\n${pass} passed, ${failures.length} failed`);
if (failures.length) {
  console.log(failures.map((f) => `  ✗ ${f}`).join("\n"));
  process.exit(1);
}
process.exit(0);

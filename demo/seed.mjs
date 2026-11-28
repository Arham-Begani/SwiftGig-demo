import { readFileSync } from "node:fs";
// Seeds the Firebase emulators with demo workers, jobs, Gig World posts and two logins.
// Run by demo/start.sh; safe to run again (documents are overwritten, logins reused).
// The emulator's "owner" token bypasses security rules — this only works against emulators.
const BASE = "http://127.0.0.1:8080/v1/projects/demo-swiftgig/databases/(default)/documents";
const enc = (v) => {
  if (v === null || v === undefined) return { nullValue: null };
  if (v instanceof Date) return { timestampValue: v.toISOString() };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(enc) } };
  if (typeof v === "boolean") return { booleanValue: v };
  if (typeof v === "number") return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (typeof v === "object") return { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, enc(x)])) } };
  return { stringValue: String(v) };
};
async function put(path, data) {
  const r = await fetch(`${BASE}/${path}`, { method: "PATCH", headers: { Authorization: "Bearer owner", "Content-Type": "application/json" }, body: JSON.stringify({ fields: Object.fromEntries(Object.entries(data).map(([k, v]) => [k, enc(v)])) }) });
  if (!r.ok) throw new Error(await r.text());
}
const ago = (h) => new Date(Date.now() - h * 3600e3);
const workers = [
  ["w_meena", "Meena Shetty", ["Cleaner", "Chef"], 4.9, 37, 320, true, "Home cleaning & cooking for 6 years across Andheri and Juhu. Reliable, punctual, bring my own supplies."],
  ["w_arjun", "Arjun Patil", ["Electrician", "Tech"], 4.8, 52, 400, true, "Licensed electrician. Fans, lights, wiring faults, inverters. Same-day visits in western suburbs."],
  ["w_salim", "Salim Qureshi", ["Carpenter", "Painter"], 4.7, 21, 450, false, "Furniture repair, custom shelves and polishing. 10+ years of experience."],
  ["w_anita", "Anita Desai", ["Tutor"], 5.0, 14, 500, true, "Maths & science tutor for classes 6–12. CBSE and ICSE."],
  ["w_vikram", "Vikram Singh", ["Plumber", "Mover"], 4.6, 29, 300, true, "Plumbing repairs, leak fixes and fittings. Also help with shifting."],
  ["w_kavya", "Kavya Nair", ["Beautician"], 4.9, 44, 600, true, "Salon services at home — haircuts, facials, bridal makeup."],
];
for (const [id, name, skills, rating, n, rate, available, bio] of workers)
  await put(`users/${id}`, { username: name, role: "worker", city: "Mumbai", skills, rating, totalRatings: n, completedGigs: n + 3, rate, available, bio, createdAt: ago(24 * 200) });
const custs = [["c_rohan", "Rohan Mehta"], ["c_sara", "Sara Khan"], ["c_dev", "Dev Malhotra"]];
for (const [id, name] of custs) await put(`users/${id}`, { username: name, role: "customer", city: "Mumbai", createdAt: ago(24 * 90) });
const jobs = [
  ["j1", "c_rohan", "Rohan Mehta", "Plumber", "Bathroom flush not working", "Flush tank keeps running. Need someone today evening.", "Bandra West", 450, "fixed", "urgent", 1],
  ["j2", "c_sara", "Sara Khan", "Electrician", "Install 3 ceiling fans", "New flat, fans are already bought. Ladder available.", "Powai, Hiranandani", 900, "fixed", "soon", 3],
  ["j3", "c_dev", "Dev Malhotra", "Plumber", "Kitchen sink blocked", "", "Goregaon East", 350, "fixed", "soon", 6],
  ["j4", "c_sara", "Sara Khan", "Cleaner", "2BHK deep clean before Diwali", "Includes kitchen and two bathrooms.", "Powai", 1500, "fixed", "flexible", 20],
  ["j5", "c_rohan", "Rohan Mehta", "Electrician", "Wiring check for old flat", "Some sockets spark. Want full check.", "Bandra West", 300, "hourly", "soon", 30],
  ["j6", "c_dev", "Dev Malhotra", "Tutor", "Maths tutor for class 9", "3 evenings a week.", "Malad", 400, "hourly", "flexible", 40],
];
for (const [id, emp, empName, service, title, desc, loc, price, pt, urg, h] of jobs)
  await put(`jobs/${id}`, { employerId: emp, employerName: empName, service, jobTitle: title, workType: title, description: desc, location: loc, jobCity: "Mumbai", price, paymentType: pt, urgency: urg, status: "open", workerId: null, images: [], createdAt: ago(h), expiresAt: new Date(Date.now() + 6 * 864e5) });
for (const [i, [w, r, c, t]] of [["w_arjun", 5, "Fixed all our fans in an hour. Super professional.", "Fan install"], ["w_arjun", 5, "Explained the wiring issue clearly and fixed it.", "Wiring fault"], ["w_arjun", 4, "Good work, came a bit late.", "Light fitting"]].entries())
  await put(`reviews/seed${i}`, { jobId: `seed${i}`, workerId: w, employerId: custs[i][0], employerName: custs[i][1], rating: r, comment: c, jobTitle: t, createdAt: ago(24 * (i * 9 + 2)) });
const BUCKET = "http://127.0.0.1:9199/v0/b/demo-swiftgig.appspot.com/o";
const urls = {};
for (const k of ["fan", "tap", "shelf", "switch", "paint", "bath"]) for (const v of [k, k + "_t"]) {
  const name = `work_updates/seed/${v}.jpg`;
  const r = await fetch(`${BUCKET}?name=${encodeURIComponent(name)}`, { method: "POST", headers: { Authorization: "Bearer owner", "Content-Type": "image/jpeg" }, body: readFileSync(new URL(`./img/${v}.jpg`, import.meta.url)) });
  if (!r.ok) throw new Error(await r.text());
  urls[v] = `/v0/b/demo-swiftgig.appspot.com/o/${encodeURIComponent(name)}?alt=media`; // served through the app's own address
}
const img = (k) => urls[k];
const posts = [
  ["p1", "w_arjun", "Arjun Patil", "Electrician", "fan", "Powai", "Three ceiling fans in a new flat. Balanced, no wobble, all on one switchboard.", 3, "seed0", 5, 12, 1200, 900],
  ["p2", "w_vikram", "Vikram Singh", "Plumber", "tap", "Bandra West", "New mixer tap and replaced the old pipe under the sink. No more leaks.", 9, null, null, 4, 1200, 900],
  ["p3", "w_salim", "Salim Qureshi", "Carpenter", "shelf", "Goregaon East", "Built and polished three teak shelves. Fixed into the wall, 40 kg each.", 20, null, null, 21, 900, 1200],
  ["p4", "w_arjun", "Arjun Patil", "Electrician", "switch", "Andheri West", "Moved a switchboard to the new wall and earthed every socket.", 30, "seed1", 5, 7, 1200, 900],
  ["p5", "w_salim", "Salim Qureshi", "Painter", "paint", "Juhu", "Half done — sky blue on the bedroom wall, two coats.", 50, null, null, 2, 1200, 800],
  ["p6", "w_meena", "Meena Shetty", "Cleaner", "bath", "Andheri East", "Deep clean of a bathroom before the family moved in.", 70, null, null, 9, 1000, 1000],
];
for (const [id, w, name, trade, k, area, text, h, jobId, jobRating, respect, width, height] of posts)
  await put(`work_updates/${id}`, { workerId: w, workerName: name, workerPhoto: null, trade, city: "Mumbai", cityKey: "mumbai", area, description: text, imageUrl: img(k), thumbUrl: img(k + "_t"), width, height, jobId, jobTitle: jobId ? "Seeded job" : null, jobRating, verified: !!jobId, respectCount: respect, timestamp: ago(h) });

// Two logins to try both sides. Password for both: swiftgig
const AUTH = "http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts";
async function login(email) {
  const body = JSON.stringify({ email, password: "swiftgig", returnSecureToken: true });
  const opts = { method: "POST", headers: { "Content-Type": "application/json" }, body };
  let r = await (await fetch(`${AUTH}:signUp?key=demo-key`, opts)).json();
  if (!r.localId) r = await (await fetch(`${AUTH}:signInWithPassword?key=demo-key`, opts)).json();
  return r.localId;
}
const ravi = await login("ravi@demo.in");
await put(`users/${ravi}`, { username: "Ravi Kumar", role: "worker", city: "Mumbai", skills: ["Plumber", "Electrician"], rate: 350, available: true, rating: 0, totalRatings: 0, completedGigs: 0, bio: "Plumber and electrician in the western suburbs. Leaks, taps, fittings, wiring.", createdAt: ago(24 * 30) });
await put(`users/${ravi}/private/contact`, { phone: "+91 98670 22222", upiId: "ravi.kumar@okaxis", email: "ravi@demo.in" });
const priya = await login("priya@demo.in");
await put(`users/${priya}`, { username: "Priya Sharma", role: "customer", city: "Mumbai", createdAt: ago(24 * 60) });
await put(`users/${priya}/private/contact`, { phone: "+91 98200 11111", email: "priya@demo.in" });
console.log("Demo data ready. Logins (password: swiftgig): ravi@demo.in (worker), priya@demo.in (customer)");

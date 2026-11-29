// Fills a SwiftGig Firebase project with demo data — through the same client SDK and
// security rules real users go through (no admin key needed). Safe to run again.
//
//   node frontend/scripts/seed-firebase.mjs                 # real project, config from frontend/.env.production.local
//   node frontend/scripts/seed-firebase.mjs --emulator      # local emulators (demo-swiftgig)
//
// Demo logins (password "swiftgig"): ravi@demo.in (worker) · priya@demo.in (customer)
import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { initializeApp } from "firebase/app";
import { getAuth, connectAuthEmulator, createUserWithEmailAndPassword, signInWithEmailAndPassword, updateProfile } from "firebase/auth";
import {
  getFirestore, connectFirestoreEmulator, doc, getDoc, setDoc, addDoc, updateDoc, collection, runTransaction, writeBatch,
  serverTimestamp, increment, Timestamp,
} from "firebase/firestore";
import { getStorage, connectStorageEmulator, ref, uploadBytes, getDownloadURL } from "firebase/storage";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "..", "..");
const EMU = process.argv.includes("--emulator");
const PASSWORD = "swiftgig";

function config() {
  if (EMU) return { apiKey: "demo-key", projectId: "demo-swiftgig", authDomain: "localhost", storageBucket: "demo-swiftgig.appspot.com" };
  const file = join(ROOT, "frontend", ".env.production.local");
  if (!existsSync(file)) throw new Error(`Missing ${file}. Run deploy/firebase-demo.sh first.`);
  const env = Object.fromEntries(
    readFileSync(file, "utf8").split("\n").filter((l) => l.includes("=")).map((l) => [l.slice(0, l.indexOf("=")).trim(), l.slice(l.indexOf("=") + 1).trim()])
  );
  return {
    apiKey: env.VITE_FIREBASE_API_KEY,
    authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
    projectId: env.VITE_FIREBASE_PROJECT_ID,
    storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
    appId: env.VITE_FIREBASE_APP_ID,
  };
}
const CONFIG = config();

// Plain-language help for the setup steps people most often miss.
process.on("uncaughtException", (e) => {
  const msg = String(e?.code || "") + " " + String(e?.message || e);
  let hint = "";
  if (/operation-not-allowed|configuration-not-found/.test(msg)) hint = "Turn on Email/Password sign-in: Firebase console → Authentication → Sign-in method.";
  else if (/NOT_FOUND|database .* does not exist|not-found/i.test(msg)) hint = "Create the Firestore database: Firebase console → Firestore Database → Create database.";
  else if (/storage|bucket/i.test(msg)) hint = "Turn on Storage: Firebase console → Storage → Get started.";
  else if (/permission-denied/.test(msg)) hint = "The security rules may not be deployed yet — run deploy/firebase-demo.sh, not this file on its own.";
  console.error(`\nSeeding stopped: ${msg.trim()}`);
  if (hint) console.error(`→ ${hint}`);
  process.exit(1);
});
const daysAgo = (d, h = 0) => new Date(Date.now() - (d * 24 + h) * 3600e3);
const ts = (date) => Timestamp.fromDate(date);

/* ------------------------------ people ------------------------------ */
const WORKERS = [
  { key: "suresh", email: "suresh@demo.in", name: "Suresh Yadav", skills: ["Carpenter", "Painter"], rate: 450, phone: "+91 98670 10001", upi: "suresh.yadav@okaxis", bio: "Carpenter for 12 years. Tables, beds, wardrobes, kitchens — made to measure and built to last. Andheri and nearby.", since: 760 },
  { key: "arjun", email: "arjun@demo.in", name: "Arjun Patil", skills: ["Electrician", "Tech"], rate: 400, phone: "+91 98670 10002", upi: "arjun.patil@okicici", bio: "Licensed electrician. Fans, lights, wiring faults, inverters. Same-day visits in the western suburbs.", since: 610 },
  { key: "meena", email: "meena@demo.in", name: "Meena Shetty", skills: ["Cleaner", "Chef"], rate: 320, phone: "+91 98670 10003", upi: "meena.shetty@oksbi", bio: "Home cleaning and cooking for 6 years across Andheri and Juhu. Reliable, on time, I bring my own supplies.", since: 540 },
  { key: "vikram", email: "vikram@demo.in", name: "Vikram Singh", skills: ["Plumber", "Mover"], rate: 300, phone: "+91 98670 10004", upi: "vikram.singh@okhdfc", bio: "Plumbing repairs, leak fixes and fittings. Also help with shifting.", since: 420 },
  { key: "salim", email: "salim@demo.in", name: "Salim Qureshi", skills: ["Painter", "Carpenter"], rate: 450, phone: "+91 98670 10005", upi: "salim.q@okaxis", bio: "Painting and polishing. Walls, grills, furniture. 10+ years.", since: 700 },
  { key: "kavya", email: "kavya@demo.in", name: "Kavya Nair", skills: ["Beautician"], rate: 600, phone: "+91 98670 10006", upi: "kavya.nair@okaxis", bio: "Salon services at home — haircuts, facials, bridal makeup.", since: 380 },
  { key: "ravi", email: "ravi@demo.in", name: "Ravi Kumar", skills: ["Plumber", "Electrician"], rate: 350, phone: "+91 98670 22222", upi: "ravi.kumar@okaxis", bio: "Plumber and electrician in the western suburbs. Leaks, taps, fittings, wiring.", since: 200 },
];
const CUSTOMERS = [
  { key: "priya", email: "priya@demo.in", name: "Priya Sharma", phone: "+91 98200 11111", since: 300 },
  { key: "rohan", email: "rohan@demo.in", name: "Rohan Mehta", phone: "+91 98200 11112", since: 250 },
  { key: "sara", email: "sara@demo.in", name: "Sara Khan", phone: "+91 98200 11113", since: 200 },
  { key: "dev", email: "dev@demo.in", name: "Dev Malhotra", phone: "+91 98200 11114", since: 150 },
];

/* Finished jobs: customer → worker, then a review. `post` makes a verified Gig World post. */
const DONE = [
  { c: "rohan", w: "suresh", service: "Carpenter", title: "Three teak shelves in the living room", place: "Andheri West", price: 1800, stars: 5, review: "Solid, level, and he cleaned up after. Would hire again.", d: 4, post: { img: "shelf", w: 900, h: 1200, text: "Three teak shelves, fixed into the wall. Each holds 40 kg." } },
  { c: "priya", w: "suresh", service: "Carpenter", title: "Teak dining table for six", place: "Andheri West", price: 6500, stars: 5, review: "Beautiful work. Finished a day early.", d: 12 },
  { c: "sara", w: "suresh", service: "Carpenter", title: "Wardrobe hinges and sliding doors", place: "Andheri East", price: 900, stars: 5, review: "Doors glide now. Quick and tidy.", d: 21 },
  { c: "sara", w: "arjun", service: "Electrician", title: "Install 3 ceiling fans", place: "Powai", price: 900, stars: 5, review: "Fixed all our fans in an hour. Super professional.", d: 3, post: { img: "fan", w: 1200, h: 900, text: "Three ceiling fans in a new flat. Balanced, no wobble." } },
  { c: "dev", w: "arjun", service: "Electrician", title: "Move a switchboard to the new wall", place: "Andheri West", price: 1200, stars: 4, review: "Good work, came a bit late.", d: 9, post: { img: "switch", w: 1200, h: 900, text: "Moved a switchboard to the new wall and earthed every socket." } },
  { c: "rohan", w: "meena", service: "Cleaner", title: "Bathroom deep clean before moving in", place: "Andheri East", price: 600, stars: 5, review: "Spotless. Better than when we saw the flat.", d: 6, post: { img: "bath", w: 1000, h: 1000, text: "Deep clean of a bathroom before the family moved in." } },
  { c: "sara", w: "vikram", service: "Plumber", title: "Replace mixer tap", place: "Bandra West", price: 450, stars: 4, review: "Fixed it properly. Good price.", d: 14 },
  { c: "dev", w: "salim", service: "Painter", title: "Paint the bedroom wall", place: "Juhu", price: 2500, stars: 5, review: "Lovely finish, no mess.", d: 18 },
  { c: "priya", w: "kavya", service: "Beautician", title: "Haircut at home", place: "Andheri West", price: 300, stars: 5, review: "Lovely, and right on time.", d: 8 },
  { c: "sara", w: "ravi", service: "Plumber", title: "Fix the kitchen sink leak", place: "Andheri West", price: 350, stars: 5, review: "Quick and tidy. Would hire again.", d: 2, post: { img: "sink", w: 1200, h: 900, text: "New washer and tap cartridge. Dry now." } },
];
/* Posts without a SwiftGig job — no verified stamp. */
const OTHER_POSTS = [
  { w: "vikram", trade: "Plumber", area: "Bandra West", img: "tap", w_: 1200, h: 900, text: "New mixer tap and the old pipe under the sink replaced.", d: 1 },
  { w: "salim", trade: "Painter", area: "Juhu", img: "paint", w_: 1200, h: 800, text: "Charcoal grey on the bedroom wall, two coats.", d: 5 },
];
/* Open jobs waiting for a worker — try accepting one as ravi@demo.in. */
const OPEN = [
  { c: "rohan", service: "Plumber", title: "Bathroom flush not working", place: "Bandra West", price: 450, urgency: "urgent", h: 1, desc: "Flush tank keeps running. Need someone today evening." },
  { c: "sara", service: "Electrician", title: "Install 3 lights in the hall", place: "Powai", price: 600, urgency: "soon", h: 3, desc: "Lights are bought. Ladder available." },
  { c: "dev", service: "Plumber", title: "Kitchen sink blocked", place: "Goregaon East", price: 350, urgency: "soon", h: 6, desc: "Water drains very slowly." },
  { c: "rohan", service: "Painter", title: "Repaint the balcony grill", place: "Bandra West", price: 1200, urgency: "flexible", h: 20, desc: "About 10 feet of grill, rust in places." },
  { c: "dev", service: "Carpenter", title: "Assemble a wardrobe", place: "Malad", price: 800, urgency: "flexible", h: 30, desc: "Flat-pack wardrobe, two doors." },
];
/* Who respects which post (by image key). */
const RESPECT = {
  shelf: ["priya", "rohan", "sara", "dev", "arjun", "meena"],
  fan: ["priya", "dev", "suresh", "rohan"],
  switch: ["sara", "priya"],
  bath: ["priya", "sara", "dev"],
  sink: ["priya", "rohan"],
  tap: ["dev"],
  paint: ["priya", "sara"],
};

/* ------------------------------ helpers ------------------------------ */
async function session(person) {
  const app = initializeApp(CONFIG, `seed-${person.key}`);
  const auth = getAuth(app);
  const db = getFirestore(app);
  const storage = getStorage(app);
  if (EMU) {
    connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
    connectFirestoreEmulator(db, "127.0.0.1", 8080);
    connectStorageEmulator(storage, "127.0.0.1", 9199);
  }
  let cred;
  try {
    cred = await createUserWithEmailAndPassword(auth, person.email, PASSWORD);
    await updateProfile(cred.user, { displayName: person.name });
  } catch (e) {
    if (e.code !== "auth/email-already-in-use") throw e;
    cred = await signInWithEmailAndPassword(auth, person.email, PASSWORD);
  }
  return { ...person, uid: cred.user.uid, db, storage };
}

async function upload(u, file) {
  const r = ref(u.storage, `work_updates/${u.uid}/${file}-${Date.now().toString(36)}.jpg`);
  await uploadBytes(r, readFileSync(join(ROOT, "demo", "img", `${file}.jpg`)), { contentType: "image/jpeg", cacheControl: "public, max-age=31536000" });
  return getDownloadURL(r);
}

async function post(u, { img, w, h, text, trade, area, job, when }) {
  const thumbUrl = await upload(u, `${img}_t`);
  const imageUrl = await upload(u, img);
  const r = await addDoc(collection(u.db, "work_updates"), {
    workerId: u.uid, workerName: u.name, workerPhoto: null,
    trade, city: "Mumbai", cityKey: "mumbai", area, description: text,
    imageUrl, thumbUrl, width: w, height: h,
    jobId: job?.id || null, jobTitle: job?.title || null, jobRating: job ? job.stars : null, verified: !!job,
    respectCount: 0, timestamp: ts(when),
  });
  return r.id;
}

/* Labels each step so a rule refusal says which write it was. */
async function step(label, fn) {
  try {
    return await fn();
  } catch (e) {
    e.message = `${label}: ${e.code || ""} ${e.message.split("\n")[0]}`;
    throw e;
  }
}

/* ------------------------------ main ------------------------------ */
const people = {};
for (const p of [...WORKERS, ...CUSTOMERS]) people[p.key] = await session(p);
console.log(`Signed in ${Object.keys(people).length} demo accounts on ${CONFIG.projectId}`);

const marker = await getDoc(doc(people.priya.db, "users", people.priya.uid));
if (marker.exists() && marker.data().demoSeeded) {
  console.log("Demo data is already there — nothing to do.");
  process.exit(0);
}

// Profiles (public) + contact details (private)
for (const w of WORKERS) {
  const u = people[w.key];
  await setDoc(doc(u.db, "users", u.uid), { username: w.name, role: "worker", city: "Mumbai", skills: w.skills, rate: w.rate, bio: w.bio, available: true, createdAt: ts(daysAgo(w.since)) }, { merge: true });
  await setDoc(doc(u.db, "users", u.uid, "private", "contact"), { phone: w.phone, upiId: w.upi, email: w.email }, { merge: true });
}
for (const c of CUSTOMERS) {
  const u = people[c.key];
  await setDoc(doc(u.db, "users", u.uid), { username: c.name, role: "customer", city: "Mumbai", createdAt: ts(daysAgo(c.since)) }, { merge: true });
  await setDoc(doc(u.db, "users", u.uid, "private", "contact"), { phone: c.phone, email: c.email }, { merge: true });
}
console.log("Profiles ready");

// Finished jobs, through the real flow: post → accept → mark done → confirm, pay & rate
const postIds = {};
for (const j of [...DONE].sort((a, b) => b.d - a.d)) {
  const c = people[j.c];
  const w = people[j.w];
  const created = daysAgo(j.d, 30);
  const jobRef = await step(`${j.title}: post`, () => addDoc(collection(c.db, "jobs"), {
    service: j.service, jobTitle: j.title, workType: j.title, description: "", images: [], jobCity: "Mumbai", location: j.place,
    price: j.price, paymentType: "fixed", urgency: "soon", when: "", status: "open",
    employerId: c.uid, employerName: c.name, employerPhoto: null, workerId: null, invitedWorkerId: null,
    createdAt: ts(created), expiresAt: ts(new Date(created.getTime() + 7 * 864e5)),
  }));
  await step(`${j.title}: accept`, () => updateDoc(doc(w.db, "jobs", jobRef.id), { status: "accepted", workerId: w.uid, acceptedBy: w.uid, workerName: w.name, workerPhoto: null, acceptedAt: ts(daysAgo(j.d, 26)) }));
  await step(`${j.title}: mark done`, () => updateDoc(doc(w.db, "jobs", jobRef.id), { status: "submitted", submittedAt: ts(daysAgo(j.d, 2)), completionNote: "Done." }));
  await step(`${j.title}: confirm, pay & rate`, () => runTransaction(c.db, async (tx) => {
    const wRef = doc(c.db, "users", w.uid);
    const ws = await tx.get(wRef);
    const d = ws.data() || {};
    const n = Number(d.totalRatings) || 0;
    tx.update(doc(c.db, "jobs", jobRef.id), { status: "completed", completedAt: ts(daysAgo(j.d)), rating: j.stars, review: j.review, amountPaid: j.price });
    tx.set(doc(c.db, "reviews", jobRef.id), {
      jobId: jobRef.id, jobTitle: j.title, service: j.service, workerId: w.uid, employerId: c.uid, employerName: c.name, employerPhoto: null,
      rating: j.stars, comment: j.review, createdAt: ts(daysAgo(j.d)),
    });
    tx.update(wRef, { rating: ((Number(d.rating) || 0) * n + j.stars) / (n + 1), totalRatings: n + 1, completedGigs: (Number(d.completedGigs) || 0) + 1, lastReviewId: jobRef.id });
  }));
  if (j.post) postIds[j.post.img] = await step(`${j.title}: Gig World post`, () => post(w, { ...j.post, trade: j.service, area: j.place, job: { id: jobRef.id, title: j.title, stars: j.stars }, when: daysAgo(j.d - 0.2) }));
}
console.log(`${DONE.length} finished jobs with reviews`);

for (const p of OTHER_POSTS) postIds[p.img] = await post(people[p.w], { img: p.img, w: p.w_, h: p.h, text: p.text, trade: p.trade, area: p.area, when: daysAgo(p.d) });
console.log(`${Object.keys(postIds).length} Gig World posts`);

for (const [img, fans] of Object.entries(RESPECT)) {
  const id = postIds[img];
  if (!id) continue;
  for (const k of fans) {
    const u = people[k];
    const b = writeBatch(u.db);
    b.set(doc(u.db, "respects", `${u.uid}_${id}`), { uid: u.uid, postId: id, createdAt: serverTimestamp() });
    b.update(doc(u.db, "work_updates", id), { respectCount: increment(1) });
    await b.commit();
  }
}
console.log("Respect given");

for (const j of OPEN) {
  const c = people[j.c];
  const created = new Date(Date.now() - j.h * 3600e3);
  await addDoc(collection(c.db, "jobs"), {
    service: j.service, jobTitle: j.title, workType: j.title, description: j.desc, images: [], jobCity: "Mumbai", location: j.place,
    price: j.price, paymentType: "fixed", urgency: j.urgency, when: "", status: "open",
    employerId: c.uid, employerName: c.name, employerPhoto: null, workerId: null, invitedWorkerId: null,
    createdAt: ts(created), expiresAt: ts(new Date(Date.now() + 6 * 864e5)),
  });
}
console.log(`${OPEN.length} open jobs`);

await updateDoc(doc(people.priya.db, "users", people.priya.uid), { demoSeeded: true });
console.log("Demo data ready. Logins (password: swiftgig): ravi@demo.in (worker) · priya@demo.in (customer)");
process.exit(0);

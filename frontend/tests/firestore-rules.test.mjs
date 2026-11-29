// Security tests for firestore.rules. Run with: npm run test:rules (starts the Firebase emulators).
import { initializeApp } from "firebase/app";
import { getAuth, connectAuthEmulator, createUserWithEmailAndPassword } from "firebase/auth";
import { getFirestore, connectFirestoreEmulator, doc, setDoc, getDoc, updateDoc, addDoc, deleteDoc, collection, runTransaction, serverTimestamp, query, where, getDocs, writeBatch, increment } from "firebase/firestore";

const stamp = Date.now();
async function user(name) {
  const app = initializeApp({ apiKey: "demo-key", projectId: "demo-swiftgig" }, name + stamp);
  const auth = getAuth(app); connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
  const db = getFirestore(app); connectFirestoreEmulator(db, "127.0.0.1", 8080);
  const cred = await createUserWithEmailAndPassword(auth, `${name}${stamp}@t.io`, "password123");
  return { uid: cred.user.uid, db };
}
let pass = 0, fail = 0;
async function expect(label, shouldSucceed, fn) {
  let ok = true, err;
  try { await fn(); } catch (e) { ok = false; err = e.code || e.message; }
  const good = ok === shouldSucceed;
  good ? pass++ : fail++;
  console.log(`${good ? "✔" : "✘"} ${label} — ${ok ? "allowed" : "denied"}${!good && err ? " (" + err + ")" : ""}`);
}

const cust = await user("cust"), w1 = await user("wone"), w2 = await user("wtwo"), stranger = await user("strg");
for (const [u, role] of [[cust, "customer"], [w1, "worker"], [w2, "worker"], [stranger, "customer"]])
  await setDoc(doc(u.db, "users", u.uid), { username: role, role, city: "Mumbai" });

await expect("user cannot create profile with a fake rating", false, () => setDoc(doc(stranger.db, "users", stranger.uid), { rating: 5, totalRatings: 100 }, { merge: true }));
await expect("worker cannot set own rating", false, () => updateDoc(doc(w1.db, "users", w1.uid), { rating: 5, totalRatings: 99 }));
await expect("worker can edit own bio", true, () => updateDoc(doc(w1.db, "users", w1.uid), { bio: "hello" }));
await expect("user cannot edit someone else's bio", false, () => updateDoc(doc(cust.db, "users", w1.uid), { bio: "hacked" }));

let jobRef;
await expect("customer posts a job", true, async () => {
  jobRef = await addDoc(collection(cust.db, "jobs"), { jobTitle: "Fix tap", service: "Plumber", price: 300, status: "open", employerId: cust.uid, workerId: null, createdAt: serverTimestamp() });
});
await expect("cannot post a job as someone else", false, () => addDoc(collection(w1.db, "jobs"), { jobTitle: "x", price: 1, status: "open", employerId: cust.uid }));
await expect("cannot post a job pre-assigned to a worker", false, () => addDoc(collection(cust.db, "jobs"), { jobTitle: "x", price: 1, status: "open", employerId: cust.uid, workerId: w1.uid }));
const jid = jobRef.id;
await expect("customer cannot accept own job", false, () => updateDoc(doc(cust.db, "jobs", jid), { status: "accepted", workerId: cust.uid, acceptedBy: cust.uid }));
await expect("worker cannot accept on behalf of another worker", false, () => updateDoc(doc(w1.db, "jobs", jid), { status: "accepted", workerId: w2.uid, acceptedBy: w2.uid }));
await expect("worker cannot change price while accepting", false, () => updateDoc(doc(w1.db, "jobs", jid), { status: "accepted", workerId: w1.uid, acceptedBy: w1.uid, price: 9999 }));
await expect("worker accepts open job", true, () => updateDoc(doc(w1.db, "jobs", jid), { status: "accepted", workerId: w1.uid, acceptedBy: w1.uid, workerName: "W1", acceptedAt: serverTimestamp() }));
await expect("second worker cannot steal an accepted job", false, () => updateDoc(doc(w2.db, "jobs", jid), { status: "accepted", workerId: w2.uid, acceptedBy: w2.uid }));
await expect("worker cannot mark job completed themselves", false, () => updateDoc(doc(w1.db, "jobs", jid), { status: "completed" }));
await expect("customer cannot swap the worker", false, () => updateDoc(doc(cust.db, "jobs", jid), { workerId: w2.uid, acceptedBy: w2.uid }));

const convId = `${cust.uid}_${w1.uid}`;
await expect("worker creates conversation", true, () => setDoc(doc(w1.db, "conversations", convId), { employerId: cust.uid, workerId: w1.uid, jobId: jid }, { merge: true }));
await expect("participant sends message", true, () => addDoc(collection(w1.db, "conversations", convId, "messages"), { senderId: w1.uid, text: "hi", timestamp: serverTimestamp() }));
await expect("cannot send message as someone else", false, () => addDoc(collection(w1.db, "conversations", convId, "messages"), { senderId: cust.uid, text: "spoof", timestamp: serverTimestamp() }));
await expect("stranger cannot read conversation", false, () => getDoc(doc(stranger.db, "conversations", convId)));
await expect("stranger cannot read messages", false, () => getDocs(collection(stranger.db, "conversations", convId, "messages")));
await expect("stranger cannot post into conversation", false, () => addDoc(collection(stranger.db, "conversations", convId, "messages"), { senderId: stranger.uid, text: "spam" }));

await expect("customer cannot review before job is complete", false, () => setDoc(doc(cust.db, "reviews", jid), { jobId: jid, workerId: w1.uid, employerId: cust.uid, rating: 1 }));
await expect("worker marks job done", true, () => updateDoc(doc(w1.db, "jobs", jid), { status: "submitted", submittedAt: serverTimestamp(), completionNote: "done" }));
await expect("customer cannot inflate rating without a review", false, () => updateDoc(doc(cust.db, "users", w1.uid), { rating: 5, totalRatings: 1, completedGigs: 1, lastReviewId: jid }));

const complete = (u, stars, ratingOverride) => runTransaction(u.db, async (tx) => {
  const ws = await tx.get(doc(u.db, "users", w1.uid));
  const d = ws.data(); const n = d.totalRatings || 0, avg = d.rating || 0;
  tx.update(doc(u.db, "jobs", jid), { status: "completed", rating: stars, completedAt: serverTimestamp() });
  tx.set(doc(u.db, "reviews", jid), { jobId: jid, workerId: w1.uid, employerId: u.uid, rating: stars, comment: "" });
  tx.update(doc(u.db, "users", w1.uid), { rating: ratingOverride ?? (avg * n + stars) / (n + 1), totalRatings: n + 1, completedGigs: (d.completedGigs || 0) + 1, lastReviewId: jid });
});
await expect("customer cannot write a rating that doesn't match the review", false, () => complete(cust, 1, 5));
await expect("stranger cannot complete & review someone else's job", false, () => complete(stranger, 1));
await expect("customer completes + reviews atomically", true, () => complete(cust, 4));
const after = (await getDoc(doc(w1.db, "users", w1.uid))).data();
await expect(`worker rating is now 4 (got ${after.rating}, ${after.totalRatings} review)`, true, async () => { if (after.rating !== 4 || after.totalRatings !== 1) throw new Error("bad"); });
// A second review whose new average isn't a whole number (4 then 5 → 4.5).
let job2;
await expect("customer posts a second job for the same worker", true, async () => {
  job2 = await addDoc(collection(cust.db, "jobs"), { jobTitle: "Fix fan", service: "Electrician", price: 400, status: "open", employerId: cust.uid, workerId: null, createdAt: serverTimestamp() });
});
await expect("worker accepts and finishes the second job", true, async () => {
  await updateDoc(doc(w1.db, "jobs", job2.id), { status: "accepted", workerId: w1.uid, acceptedBy: w1.uid, workerName: "W1", acceptedAt: serverTimestamp() });
  await updateDoc(doc(w1.db, "jobs", job2.id), { status: "submitted", submittedAt: serverTimestamp(), completionNote: "done" });
});
await expect("second review with a non-whole average (4.5) is accepted", true, () => runTransaction(cust.db, async (tx) => {
  const ws = await tx.get(doc(cust.db, "users", w1.uid));
  const d = ws.data(); const n = d.totalRatings || 0;
  tx.update(doc(cust.db, "jobs", job2.id), { status: "completed", rating: 5, completedAt: serverTimestamp() });
  tx.set(doc(cust.db, "reviews", job2.id), { jobId: job2.id, workerId: w1.uid, employerId: cust.uid, rating: 5, comment: "" });
  tx.update(doc(cust.db, "users", w1.uid), { rating: (d.rating * n + 5) / (n + 1), totalRatings: n + 1, completedGigs: (d.completedGigs || 0) + 1, lastReviewId: job2.id });
}));
const after2 = (await getDoc(doc(w1.db, "users", w1.uid))).data();
await expect(`worker rating is now 4.5 over 2 reviews (got ${after2.rating}, ${after2.totalRatings})`, true, async () => { if (after2.rating !== 4.5 || after2.totalRatings !== 2) throw new Error("bad"); });
await expect("customer cannot review the same job twice", false, () => setDoc(doc(cust.db, "reviews", jid), { jobId: jid, workerId: w1.uid, employerId: cust.uid, rating: 5 }));

await expect("notify another user", true, () => addDoc(collection(cust.db, "notifications"), { userId: w1.uid, fromId: cust.uid, title: "x", read: false }));
await expect("cannot forge notification sender", false, () => addDoc(collection(stranger.db, "notifications"), { userId: w1.uid, fromId: cust.uid, title: "x", read: false }));
await expect("user reads own notifications", true, () => getDocs(query(collection(w1.db, "notifications"), where("userId", "==", w1.uid))));
await expect("user cannot read others' notifications", false, () => getDocs(query(collection(stranger.db, "notifications"), where("userId", "==", w1.uid))));

// ---- Gig ID privacy
const anonApp = initializeApp({ apiKey: "demo-key", projectId: "demo-swiftgig" }, "anon" + stamp);
const anon = getFirestore(anonApp); connectFirestoreEmulator(anon, "127.0.0.1", 8080);
await expect("worker saves own private contact", true, () => setDoc(doc(w1.db, "users", w1.uid, "private", "contact"), { phone: "+91 90000 00000", upiId: "w1@okaxis" }));
await expect("visitor without account opens a worker's Gig ID", true, () => getDoc(doc(anon, "users", w1.uid)));
await expect("visitor cannot open a customer's profile", false, () => getDoc(doc(anon, "users", cust.uid)));
await expect("visitor cannot read a worker's contact", false, () => getDoc(doc(anon, "users", w1.uid, "private", "contact")));
await expect("visitor reads a worker's reviews", true, () => getDocs(query(collection(anon, "reviews"), where("workerId", "==", w1.uid))));
await expect("worker cannot put phone on public profile", false, () => updateDoc(doc(w2.db, "users", w2.uid), { phone: "123" }));
await expect("customer with a shared job reads worker's contact", true, () => getDoc(doc(cust.db, "users", w1.uid, "private", "contact")));
await expect("stranger who only opened a chat cannot read contact", false, async () => {
  await setDoc(doc(stranger.db, "conversations", `${stranger.uid}_${w1.uid}`), { employerId: stranger.uid, workerId: w1.uid });
  await getDoc(doc(stranger.db, "users", w1.uid, "private", "contact"));
});
await expect("stranger cannot fake a job link to read contact", false, async () => {
  await setDoc(doc(stranger.db, "conversations", `${stranger.uid}_${w1.uid}`), { employerId: stranger.uid, workerId: w1.uid, jobId: jid }, { merge: true });
  await getDoc(doc(stranger.db, "users", w1.uid, "private", "contact"));
});
await expect("worker cannot write someone else's contact", false, () => setDoc(doc(w2.db, "users", w1.uid, "private", "contact"), { phone: "x" }));

// ---- Gig World posts
const basePost = (u, extra = {}) => ({ workerId: u.uid, workerName: "W", imageUrl: "https://x/y.jpg", description: "Fixed it", trade: "Plumber", respectCount: 0, jobId: null, verified: false, timestamp: serverTimestamp(), ...extra });
let plainPost, verifiedPost;
await expect("worker posts work", true, async () => { plainPost = await addDoc(collection(w1.db, "work_updates"), basePost(w1)); });
await expect("customer cannot post to Gig World", false, () => addDoc(collection(cust.db, "work_updates"), basePost(cust)));
await expect("cannot post as another worker", false, () => addDoc(collection(w2.db, "work_updates"), basePost(w1)));
await expect("cannot start a post with respect", false, () => addDoc(collection(w1.db, "work_updates"), basePost(w1, { respectCount: 50 })));
await expect("cannot claim verified without a job", false, () => addDoc(collection(w1.db, "work_updates"), basePost(w1, { verified: true })));
await expect("cannot claim verified with the wrong rating", false, () => addDoc(collection(w1.db, "work_updates"), basePost(w1, { jobId: jid, verified: true, jobRating: 5 })));
await expect("cannot claim another worker's job", false, () => addDoc(collection(w2.db, "work_updates"), basePost(w2, { jobId: jid, verified: true, jobRating: 4 })));
await expect("worker posts verified work from their completed job", true, async () => { verifiedPost = await addDoc(collection(w1.db, "work_updates"), basePost(w1, { jobId: jid, verified: true, jobRating: 4 })); });
await expect("visitor reads Gig World", true, () => getDoc(doc(anon, "work_updates", verifiedPost.id)));
await expect("owner edits caption", true, () => updateDoc(doc(w1.db, "work_updates", plainPost.id), { description: "Fixed the tap" }));
await expect("owner cannot make an old post verified", false, () => updateDoc(doc(w1.db, "work_updates", plainPost.id), { verified: true }));
await expect("owner cannot swap the photo", false, () => updateDoc(doc(w1.db, "work_updates", verifiedPost.id), { imageUrl: "https://x/other.jpg" }));
await expect("others cannot edit a post", false, () => updateDoc(doc(cust.db, "work_updates", plainPost.id), { description: "spam" }));

// ---- Respect
const respect = (u, postId, on, { mark = true, count = true } = {}) => {
  const b = writeBatch(u.db);
  const m = doc(u.db, "respects", `${u.uid}_${postId}`);
  if (mark) on ? b.set(m, { uid: u.uid, postId, createdAt: serverTimestamp() }) : b.delete(m);
  if (count) b.update(doc(u.db, "work_updates", postId), { respectCount: increment(on ? 1 : -1) });
  return b.commit();
};
const respectCount = async () => (await getDoc(doc(w1.db, "work_updates", plainPost.id))).data().respectCount;
await expect("customer gives respect", true, () => respect(cust, plainPost.id, true));
await expect("cannot give respect twice", false, () => respect(cust, plainPost.id, true));
await expect("cannot bump the counter without a marker", false, () => respect(w2, plainPost.id, true, { mark: false }));
await expect("cannot leave a marker without counting it", false, () => respect(w2, plainPost.id, true, { count: false }));
await expect("worker cannot respect own post", false, () => respect(w1, plainPost.id, true));
await expect("another worker gives respect", true, () => respect(w2, plainPost.id, true));
await expect("cannot drop a marker without un-counting (to respect again)", false, () => respect(w2, plainPost.id, false, { count: false }));
await expect("customer takes respect back", true, () => respect(cust, plainPost.id, false));
await expect("respect count is 1", true, async () => { const n = await respectCount(); if (n !== 1) throw new Error(`count ${n}`); });

// ---- Reports and deletion
await expect("anyone signed in reports a post", true, () => addDoc(collection(cust.db, "reports"), { postId: plainPost.id, workerId: w1.uid, reporterId: cust.uid, reason: "spam" }));
await expect("cannot report as someone else", false, () => addDoc(collection(cust.db, "reports"), { postId: plainPost.id, reporterId: w2.uid, reason: "spam" }));
await expect("reports are not readable by users", false, () => getDocs(collection(cust.db, "reports")));
await expect("others cannot delete a post", false, () => deleteDoc(doc(cust.db, "work_updates", plainPost.id)));
await expect("owner deletes a post", true, () => deleteDoc(doc(w1.db, "work_updates", plainPost.id)));
await expect("marker can be cleared after its post is deleted", true, () => deleteDoc(doc(w2.db, "respects", `${w2.uid}_${plainPost.id}`)));

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);

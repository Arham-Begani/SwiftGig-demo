// Race tests against the emulators: many people acting on the same thing at the same moment.
// Run with the emulators up:  node tests/race.test.mjs
import { initializeApp } from "firebase/app";
import { connectAuthEmulator, createUserWithEmailAndPassword, getAuth } from "firebase/auth";
import { addDoc, collection, connectFirestoreEmulator, doc, getDoc, getFirestore, runTransaction, serverTimestamp, setDoc, updateDoc, increment, writeBatch } from "firebase/firestore";

const stamp = Date.now();
async function user(name, role) {
  const app = initializeApp({ apiKey: "demo-key", projectId: "demo-swiftgig" }, name + stamp);
  const auth = getAuth(app);
  connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
  const db = getFirestore(app);
  connectFirestoreEmulator(db, "127.0.0.1", 8080);
  const cred = await createUserWithEmailAndPassword(auth, `${name}${stamp}@t.io`, "password123");
  await setDoc(doc(db, "users", cred.user.uid), { username: name, role, city: "Mumbai" });
  return { uid: cred.user.uid, db, name };
}
let pass = 0;
let fail = 0;
const check = (ok, label, detail = "") => {
  ok ? pass++ : fail++;
  console.log(`${ok ? "  ✓" : "  ✗"} ${label}${!ok && detail ? ` — ${detail}` : ""}`);
};

// Same transaction the app runs in acceptJob().
const accept = (w, jobId) =>
  runTransaction(w.db, async (tx) => {
    const ref = doc(w.db, "jobs", jobId);
    const snap = await tx.get(ref);
    const d = snap.data();
    if (d.status !== "open" || d.workerId) throw new Error("taken");
    tx.update(ref, { status: "accepted", workerId: w.uid, acceptedBy: w.uid, workerName: w.name, acceptedAt: serverTimestamp() });
  });

const cust = await user("racecust", "customer");
const workers = await Promise.all(Array.from({ length: 15 }, (_, i) => user(`racew${i}`, "worker")));

console.log("\n1. 15 workers tap “Accept” on the same job at once");
for (let round = 0; round < 5; round++) {
  const job = await addDoc(collection(cust.db, "jobs"), { jobTitle: "Race", service: "Plumber", price: 300, status: "open", employerId: cust.uid, workerId: null, createdAt: serverTimestamp() });
  const results = await Promise.allSettled(workers.map((w) => accept(w, job.id)));
  const winners = results.filter((r) => r.status === "fulfilled").length;
  const final = (await getDoc(doc(cust.db, "jobs", job.id))).data();
  const winnerIdx = results.findIndex((r) => r.status === "fulfilled");
  check(winners === 1 && final.workerId === workers[winnerIdx]?.uid, `round ${round + 1}: exactly one worker gets it`, `${winners} winners`);
}

console.log("\n2. Plain writes (no transaction) can't steal it either");
{
  const job = await addDoc(collection(cust.db, "jobs"), { jobTitle: "Race2", service: "Plumber", price: 300, status: "open", employerId: cust.uid, workerId: null, createdAt: serverTimestamp() });
  const results = await Promise.allSettled(
    workers.map((w) => updateDoc(doc(w.db, "jobs", job.id), { status: "accepted", workerId: w.uid, acceptedBy: w.uid, workerName: w.name, acceptedAt: serverTimestamp() }))
  );
  const final = (await getDoc(doc(cust.db, "jobs", job.id))).data();
  const winners = results.filter((r) => r.status === "fulfilled").length;
  check(winners === 1, "only one direct write succeeds; the rules refuse the rest", `${winners} succeeded, final worker ${final.workerId}`);
}

console.log("\n3. Customer confirms + rates twice at once: rating counted once");
{
  const w = workers[0];
  const job = await addDoc(collection(cust.db, "jobs"), { jobTitle: "Race3", service: "Plumber", price: 300, status: "open", employerId: cust.uid, workerId: null, createdAt: serverTimestamp() });
  await accept(w, job.id);
  await updateDoc(doc(w.db, "jobs", job.id), { status: "submitted", submittedAt: serverTimestamp(), completionNote: "done" });
  const before = (await getDoc(doc(cust.db, "users", w.uid))).data();
  const confirm = () =>
    runTransaction(cust.db, async (tx) => {
      const jref = doc(cust.db, "jobs", job.id);
      const uref = doc(cust.db, "users", w.uid);
      const j = (await tx.get(jref)).data();
      const u = (await tx.get(uref)).data();
      if (j.status !== "submitted") throw new Error("already done");
      const n = (u.totalRatings || 0) + 1;
      const avg = ((u.rating || 0) * (u.totalRatings || 0) + 5) / n;
      tx.update(jref, { status: "completed", rating: 5, completedAt: serverTimestamp() });
      tx.update(uref, { rating: avg, totalRatings: n, completedGigs: (u.completedGigs || 0) + 1 });
      tx.set(doc(cust.db, "reviews", job.id), { jobId: job.id, workerId: w.uid, employerId: cust.uid, rating: 5, comment: "", createdAt: serverTimestamp() });
    });
  const rs = await Promise.allSettled(Array.from({ length: 6 }, confirm));
  const after = (await getDoc(doc(cust.db, "users", w.uid))).data();
  const okCount = rs.filter((r) => r.status === "fulfilled").length;
  check(okCount <= 1 && (after.totalRatings || 0) - (before.totalRatings || 0) <= 1, "rating can't be double-counted", `${okCount} confirmations, ratings +${(after.totalRatings || 0) - (before.totalRatings || 0)}; ${rs.find((r) => r.status === "rejected")?.reason?.code || ""}`);
}

console.log("\n4. 40 people send messages into one conversation at once");
{
  const w = workers[1];
  const cid = `${cust.uid}_${w.uid}`;
  const job = await addDoc(collection(cust.db, "jobs"), { jobTitle: "Chat", service: "Plumber", price: 300, status: "open", employerId: cust.uid, workerId: null, createdAt: serverTimestamp() });
  await accept(w, job.id);
  // Same writes as ensureConversation() + sendMessage() in src/lib/api.js.
  await setDoc(doc(w.db, "conversations", cid), { employerId: cust.uid, workerId: w.uid, employerName: "C", workerName: w.name, employerPhoto: null, workerPhoto: null, updatedAt: serverTimestamp(), jobId: job.id, jobTitle: "Chat" }, { merge: true });
  const sends = Array.from({ length: 40 }, async (_, i) => {
    const s = i % 2 ? cust : w;
    await addDoc(collection(s.db, "conversations", cid, "messages"), { senderId: s.uid, senderName: s.name, text: `m${i}`, imageUrl: null, isSystem: false, timestamp: serverTimestamp() });
    await updateDoc(doc(s.db, "conversations", cid), { lastMessage: `m${i}`, lastSenderId: s.uid, lastMessageTime: serverTimestamp(), [`readAt.${s.uid}`]: serverTimestamp() });
  });
  const rs = await Promise.allSettled(sends);
  const okCount = rs.filter((r) => r.status === "fulfilled").length;
  check(okCount === 40, "all 40 messages stored", `${okCount}/40; ${rs.find((r) => r.status === "rejected")?.reason?.code || ""}`);
}

console.log("\n5. 15 people respect the same post at once");
{
  const w = workers[2];
  const post = await addDoc(collection(w.db, "work_updates"), { workerId: w.uid, workerName: w.name, service: "Plumber", caption: "race", imageUrl: "https://x/y.jpg", respectCount: 0, createdAt: serverTimestamp() }).catch((e) => ({ error: e.code }));
  if (post.error) {
    check(false, "test post created", post.error);
  } else {
    const fans = workers.slice(3).concat([cust]);
    const rs = await Promise.allSettled(
      fans.map((f) => {
        const b = writeBatch(f.db);
        b.set(doc(f.db, "respects", `${f.uid}_${post.id}`), { uid: f.uid, postId: post.id, workerId: w.uid, createdAt: serverTimestamp() });
        b.update(doc(f.db, "work_updates", post.id), { respectCount: increment(1) });
        return b.commit();
      })
    );
    const count = (await getDoc(doc(w.db, "work_updates", post.id))).data().respectCount;
    const okCount = rs.filter((r) => r.status === "fulfilled").length;
    check(count === okCount && okCount === fans.length, "count matches respects exactly", `${okCount} respects, count ${count}; ${rs.find((r) => r.status === "rejected")?.reason?.code || ""}`);
    const again = await Promise.allSettled(fans.slice(0, 5).map((f) => {
      const b = writeBatch(f.db);
      b.set(doc(f.db, "respects", `${f.uid}_${post.id}`), { uid: f.uid, postId: post.id, workerId: w.uid, createdAt: serverTimestamp() });
      b.update(doc(f.db, "work_updates", post.id), { respectCount: increment(1) });
      return b.commit();
    }));
    const count2 = (await getDoc(doc(w.db, "work_updates", post.id))).data().respectCount;
    check(again.every((r) => r.status === "rejected") && count2 === count, "respecting twice doesn't inflate the count", `count ${count} → ${count2}`);
  }
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);

// POST /api/account/delete   (Authorization: Bearer <Firebase ID token>)
//
// Deletes the signed-in person's account and personal data, as app stores require:
// profile, private contact details, the exact addresses on jobs they posted,
// Gig World posts and their photos, respect markers, notifications, and the login itself. Jobs and chats the other person
// still needs are kept, with this person's name replaced by "Deleted user".
import { getStorage } from "firebase-admin/storage";
import { FieldValue } from "firebase-admin/firestore";
import { admin } from "../_lib/firebase.js";
import { HttpError, endpoint } from "../_lib/http.js";

const GONE = "Deleted user";

async function deleteQuery(db, q) {
  let n = 0;
  for (;;) {
    const snap = await q.limit(300).get();
    if (snap.empty) return n;
    const batch = db.batch();
    snap.docs.forEach((d) => batch.delete(d.ref));
    await batch.commit();
    n += snap.size;
  }
}

async function updateAll(db, q, patch) {
  const snap = await q.get();
  for (let i = 0; i < snap.docs.length; i += 400) {
    const batch = db.batch();
    snap.docs.slice(i, i + 400).forEach((d) => batch.update(d.ref, patch));
    await batch.commit();
  }
  return snap.size;
}

export async function deleteAccount(req) {
  const { auth, db } = admin();
  const header = String(req.headers.authorization || "");
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!token) throw new HttpError(401, "signed-out");
  let uid;
  try {
    const decoded = await auth.verifyIdToken(token);
    // Deleting needs a fresh sign-in (within the last day), like changing a password.
    if (Date.now() / 1000 - decoded.auth_time > 24 * 3600) throw new HttpError(401, "sign-in-again");
    uid = decoded.uid;
  } catch (e) {
    if (e instanceof HttpError) throw e;
    throw new HttpError(401, "signed-out");
  }

  const done = {};
  done.posts = await deleteQuery(db, db.collection("work_updates").where("workerId", "==", uid));
  done.respects = await deleteQuery(db, db.collection("respects").where("uid", "==", uid));
  done.notifications = await deleteQuery(db, db.collection("notifications").where("userId", "==", uid));
  // Exact addresses on jobs this person posted (jobs/{id}/private/address).
  const posted = await db.collection("jobs").where("employerId", "==", uid).select().get();
  for (let i = 0; i < posted.docs.length; i += 400) {
    const batch = db.batch();
    posted.docs.slice(i, i + 400).forEach((d) => batch.delete(d.ref.collection("private").doc("address")));
    await batch.commit();
  }
  done.jobAddresses = posted.size;
  done.jobsAsCustomer = await updateAll(db, db.collection("jobs").where("employerId", "==", uid), { employerName: GONE, employerPhoto: null });
  done.jobsAsWorker = await updateAll(db, db.collection("jobs").where("workerId", "==", uid), { workerName: GONE, workerPhoto: null });
  done.chatsAsCustomer = await updateAll(db, db.collection("conversations").where("employerId", "==", uid), { employerName: GONE, employerPhoto: null });
  done.chatsAsWorker = await updateAll(db, db.collection("conversations").where("workerId", "==", uid), { workerName: GONE, workerPhoto: null });
  await db.collection("users").doc(uid).collection("private").doc("contact").delete().catch(() => {});
  await db.collection("users").doc(uid).delete();
  await db.collection("deleted_accounts").doc(uid).set({ at: FieldValue.serverTimestamp() });

  // Photos: Gig World posts, profile pictures and job photos this person uploaded.
  const bucketName = process.env.FIREBASE_STORAGE_BUCKET || process.env.VITE_FIREBASE_STORAGE_BUCKET;
  if (bucketName) {
    const bucket = getStorage().bucket(bucketName);
    for (const prefix of [`work_updates/${uid}/`, `profile-pictures/${uid}/`, `job-images/${uid}/`]) {
      await bucket.deleteFiles({ prefix }).catch((e) => console.error("[delete] storage", prefix, e?.message));
    }
  }

  await auth.deleteUser(uid);
  return { deleted: true, ...done };
}

export default endpoint((_body, req) => deleteAccount(req));

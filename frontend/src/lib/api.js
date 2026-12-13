import {
  addDoc, collection, deleteField, doc, increment, runTransaction, serverTimestamp, setDoc, Timestamp,
  updateDoc, deleteDoc, writeBatch,
} from "firebase/firestore";
import { db, getStorageLazy, sameOriginEmulators } from "./firebase";
import { JOB_TTL_DAYS } from "./constants";
import { toDate } from "./format";

/* ----------------------------------------------------------------------------
 * Users
 * ------------------------------------------------------------------------- */

export function normalizeRole(role) {
  if (!role) return null;
  return role === "worker" ? "worker" : "customer"; // legacy "employer" → customer
}

/** Turns a raw users/{uid} document (old or new shape) into one consistent object. */
export function normalizeUser(id, data = {}) {
  const legacyLocation = typeof data.location === "string" ? data.location.split(",")[0].trim() : "";
  return {
    ...data,
    uid: id,
    name: data.username || data.displayName || (data.email ? data.email.split("@")[0] : "Saarthi user"),
    photo: data.profilePicture || data.photoURL || null,
    role: normalizeRole(data.role),
    city: data.city || legacyLocation || "",
    skills: Array.isArray(data.skills) ? data.skills : [],
    bio: data.bio || "",
    rate: Number(data.rate) || 0,
    rating: Number(data.rating) || 0,
    totalRatings: Number(data.totalRatings) || 0,
    completedGigs: Number(data.completedGigs) || 0,
    available: data.available !== false,
  };
}

/**
 * Contact details never live on the public profile. They go to users/{uid}/private/contact,
 * which only the owner and people they're talking to can read (see firestore.rules).
 */
export const PRIVATE_FIELDS = ["email", "phone", "upiId"];
export const contactRef = (uid) => doc(db, "users", uid, "private", "contact");

export async function saveProfile(uid, patch, { create = false } = {}) {
  const pub = {};
  const priv = {};
  for (const [k, v] of Object.entries(patch)) (PRIVATE_FIELDS.includes(k) ? priv : pub)[k] = v;
  if (Object.keys(priv).length) await setDoc(contactRef(uid), priv, { merge: true });
  const payload = { ...pub, updatedAt: serverTimestamp() };
  if (create) payload.createdAt = serverTimestamp();
  await setDoc(doc(db, "users", uid), payload, { merge: true });
}

/** Older accounts kept contact details on the public profile; move them to the private doc. */
export async function migrateContactFields(uid, profile) {
  const legacy = PRIVATE_FIELDS.filter((k) => profile && k in profile);
  if (!legacy.length) return;
  const priv = Object.fromEntries(legacy.filter((k) => profile[k]).map((k) => [k, profile[k]]));
  if (Object.keys(priv).length) await setDoc(contactRef(uid), priv, { merge: true });
  await updateDoc(doc(db, "users", uid), Object.fromEntries(legacy.map((k) => [k, deleteField()])));
}

/* ----------------------------------------------------------------------------
 * Images — resized in the browser so uploads are fast on mobile data
 * ------------------------------------------------------------------------- */

/** Resize + re-encode in the browser. Returns { blob, width, height }. */
export async function compressImage(file, maxSide = 1600, quality = 0.82) {
  if (!file.type.startsWith("image/") || file.type === "image/gif") return { blob: file, width: 0, height: 0 };
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    const width = Math.round(bitmap.width * scale);
    const height = Math.round(bitmap.height * scale);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    canvas.getContext("2d").drawImage(bitmap, 0, 0, width, height);
    bitmap.close?.();
    const blob = await new Promise((r) => canvas.toBlob(r, "image/jpeg", quality));
    canvas.width = canvas.height = 0; // free memory early on low-RAM phones
    return { blob: blob && blob.size < file.size ? blob : file, width, height };
  } catch {
    return { blob: file, width: 0, height: 0 };
  }
}

/** Upload a blob; `onProgress(0..1)` is called as bytes go out. */
export async function uploadBlob(folder, uid, blob, onProgress) {
  const { storage, ref, uploadBytesResumable, getDownloadURL } = await getStorageLazy();
  const name = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
  const r = ref(storage, `${folder}/${uid}/${name}`);
  const task = uploadBytesResumable(r, blob, { contentType: blob.type || "image/jpeg", cacheControl: "public, max-age=31536000" });
  await new Promise((resolve, reject) => {
    task.on("state_changed", (s) => onProgress?.(s.totalBytes ? s.bytesTransferred / s.totalBytes : 0), reject, resolve);
  });
  const url = await getDownloadURL(r);
  // Behind the same-origin emulator proxy the emulator reports its own address; use ours.
  if (sameOriginEmulators) {
    const u = new URL(url);
    return location.origin + u.pathname + u.search;
  }
  return url;
}

export async function uploadImage(folder, uid, file, maxSide, onProgress) {
  const { blob } = await compressImage(file, maxSide);
  return uploadBlob(folder, uid, blob, onProgress);
}

/* ----------------------------------------------------------------------------
 * Notifications
 * ------------------------------------------------------------------------- */

/**
 * Notification copy lives here in English; screens translate it from `type` + params
 * (see NOTIFICATION_TEXT), so each person reads it in their own language.
 */
export const NOTIFICATION_TEXT = {
  job_invite: ["{name} asked you to do a job", "“{job}”"],
  job_accepted: ["{name} accepted your job", "“{job}”"],
  job_withdrawn: ["{name} gave your job back", "“{job}” is open to other workers again."],
  job_submitted: ["{name} has finished your job", "Check “{job}”, pay them, and confirm."],
  job_completed: ["{name} rated you {stars} out of 5", "“{job}” is complete."],
  job_cancelled: ["{name} cancelled a job", "“{job}” won't go ahead."],
};

/**
 * The notification document for a job update. Only `type` + the job's id and title are
 * stored; firestore.rules checks that the two people really share that job and that
 * the title is the job's own, so nobody can push free text or links into someone's inbox.
 */
function notificationDoc(me, userId, { type, jobId, jobTitle = "", stars = null }) {
  return {
    userId,
    fromId: me.uid,
    // The rules cap these, so a very long name or an inline photo can't block the notification.
    fromName: String(me.name || "").trim().slice(0, 80) || "Someone",
    fromPhoto: me.photo && me.photo.length <= 2048 ? me.photo : null,
    type,
    jobId,
    jobTitle,
    stars,
    link: `/jobs/${jobId}`,
    read: false,
    createdAt: serverTimestamp(),
  };
}

export async function notify(me, userId, update) {
  if (!userId || userId === me.uid) return;
  try {
    await addDoc(collection(db, "notifications"), notificationDoc(me, userId, update));
  } catch (e) {
    console.warn("notify failed", e);
  }
}

export async function markNotificationsRead(ids) {
  if (!ids.length) return;
  const batch = writeBatch(db);
  ids.forEach((id) => batch.update(doc(db, "notifications", id), { read: true }));
  await batch.commit();
}

/* ----------------------------------------------------------------------------
 * Jobs
 * ------------------------------------------------------------------------- */

export const jobWorkerId = (job) => job?.workerId || job?.acceptedBy || null;

export function isExpired(job) {
  if (job.status !== "open") return false;
  const exp = toDate(job.expiresAt);
  if (exp) return exp.getTime() < Date.now();
  const created = toDate(job.createdAt);
  return created ? Date.now() - created.getTime() > JOB_TTL_DAYS * 864e5 : false;
}

/** The exact address of a job. Only the customer and the worker on the job can read it. */
export const jobAddressRef = (jobId) => doc(db, "jobs", jobId, "private", "address");

export async function postJob(me, form, invitedWorker) {
  const expiresAt = Timestamp.fromDate(new Date(Date.now() + JOB_TTL_DAYS * 864e5));
  const payload = {
    service: form.service,
    jobTitle: form.title.trim(),
    workType: form.title.trim(),
    description: form.description.trim(),
    images: form.images || [],
    jobCity: form.city.trim(),
    location: form.address.trim(), // the area, shown to every worker
    price: Number(form.price),
    paymentType: form.paymentType,
    urgency: form.urgency,
    when: form.when || "",
    status: "open",
    employerId: me.uid,
    employerName: me.name,
    employerPhoto: me.photo || null,
    workerId: null,
    invitedWorkerId: invitedWorker?.uid || null,
    createdAt: serverTimestamp(),
    expiresAt,
  };
  // The job and its private address are written together, so neither exists without the other.
  const r = doc(collection(db, "jobs"));
  const batch = writeBatch(db);
  batch.set(r, payload);
  const exact = (form.exactAddress || "").trim();
  if (exact) batch.set(jobAddressRef(r.id), { address: exact, updatedAt: serverTimestamp() });
  await batch.commit();
  if (invitedWorker) {
    await notify(me, invitedWorker.uid, { type: "job_invite", jobId: r.id, jobTitle: payload.jobTitle });
  }
  return r.id;
}

export async function acceptJob(job, me) {
  const jobRef = doc(db, "jobs", job.id);
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(jobRef);
    if (!snap.exists()) throw new Error("This job no longer exists.");
    const data = snap.data();
    if (data.status !== "open" || jobWorkerId(data)) throw new Error("Someone else just took this job.");
    if (isExpired({ ...data, status: "open" })) throw new Error("This job has expired.");
    tx.update(jobRef, {
      status: "accepted",
      workerId: me.uid,
      acceptedBy: me.uid,
      workerName: me.name,
      workerPhoto: me.photo || null,
      acceptedAt: serverTimestamp(),
    });
  });

  const conversationId = await ensureConversation(
    { uid: job.employerId, name: job.employerName, photo: job.employerPhoto },
    me,
    { jobId: job.id, jobTitle: job.jobTitle }
  );
  await sendMessage(conversationId, me, {
    text: `${me.name} accepted the job “${job.jobTitle}”.`,
    system: true,
    systemKind: "accepted",
    jobTitle: job.jobTitle,
  });
  await notify(me, job.employerId, { type: "job_accepted", jobId: job.id, jobTitle: job.jobTitle });
  return conversationId;
}

export async function withdrawJob(job, me) {
  // Same batch as the notification: the rules check the worker was on the job just before.
  const batch = writeBatch(db);
  batch.update(doc(db, "jobs", job.id), {
    status: "open",
    workerId: null,
    acceptedBy: null,
    workerName: null,
    workerPhoto: null,
    acceptedAt: null,
  });
  if (job.employerId && job.employerId !== me.uid) {
    batch.set(doc(collection(db, "notifications")), notificationDoc(me, job.employerId, { type: "job_withdrawn", jobId: job.id, jobTitle: job.jobTitle }));
  }
  await batch.commit();
}

export async function submitJob(job, me, note) {
  await updateDoc(doc(db, "jobs", job.id), {
    status: "submitted",
    submittedAt: serverTimestamp(),
    completionNote: (note || "").trim(),
  });
  await notify(me, job.employerId, { type: "job_submitted", jobId: job.id, jobTitle: job.jobTitle });
}

/** Customer confirms the work, records what they paid, and rates the worker — atomically. */
export async function completeJob(job, me, { rating, comment, amountPaid }) {
  const workerId = jobWorkerId(job);
  if (!workerId) throw new Error("No worker on this job.");
  const jobRef = doc(db, "jobs", job.id);
  const reviewRef = doc(db, "reviews", job.id);
  const workerRef = doc(db, "users", workerId);
  const stars = Math.max(1, Math.min(5, Math.round(rating)));

  await runTransaction(db, async (tx) => {
    const workerSnap = await tx.get(workerRef);
    const w = workerSnap.exists() ? workerSnap.data() : {};
    const n = Number(w.totalRatings) || 0;
    const avg = Number(w.rating) || 0;

    tx.update(jobRef, {
      status: "completed",
      completedAt: serverTimestamp(),
      rating: stars,
      review: (comment || "").trim(),
      amountPaid: Number(amountPaid) || Number(job.price) || 0,
    });
    tx.set(reviewRef, {
      jobId: job.id,
      jobTitle: job.jobTitle || "",
      service: job.service || "",
      workerId,
      employerId: me.uid,
      employerName: me.name,
      employerPhoto: me.photo || null,
      rating: stars,
      comment: (comment || "").trim(),
      createdAt: serverTimestamp(),
    });
    if (workerSnap.exists()) {
      tx.update(workerRef, {
        rating: (avg * n + stars) / (n + 1),
        totalRatings: n + 1,
        completedGigs: (Number(w.completedGigs) || 0) + 1,
        lastReviewId: job.id,
      });
    }
  });

  await notify(me, workerId, { type: "job_completed", jobId: job.id, jobTitle: job.jobTitle, stars });
}

export async function cancelJob(job, me) {
  await updateDoc(doc(db, "jobs", job.id), { status: "cancelled", cancelledAt: serverTimestamp() });
  const workerId = jobWorkerId(job);
  if (workerId) {
    await notify(me, workerId, { type: "job_cancelled", jobId: job.id, jobTitle: job.jobTitle });
  }
}

export async function deleteJob(job) {
  const batch = writeBatch(db);
  batch.delete(jobAddressRef(job.id));
  batch.delete(doc(db, "jobs", job.id));
  await batch.commit();
}

/* ----------------------------------------------------------------------------
 * Messaging — one thread per customer/worker pair
 * ------------------------------------------------------------------------- */

export const conversationIdFor = (customerId, workerId) => `${customerId}_${workerId}`;

export async function ensureConversation(customer, worker, context = {}) {
  const id = conversationIdFor(customer.uid, worker.uid);
  const payload = {
    employerId: customer.uid,
    workerId: worker.uid,
    employerName: customer.name || "Customer",
    workerName: worker.name || "Worker",
    employerPhoto: customer.photo || null,
    workerPhoto: worker.photo || null,
    updatedAt: serverTimestamp(),
  };
  if (context.jobId) {
    payload.jobId = context.jobId;
    payload.jobTitle = context.jobTitle || "";
  }
  await setDoc(doc(db, "conversations", id), payload, { merge: true });
  return id;
}

export async function sendMessage(conversationId, me, { text = "", imageUrl = null, system = false, systemKind = null, jobTitle = null }) {
  const clean = text.trim();
  if (!clean && !imageUrl) return;
  await addDoc(collection(db, "conversations", conversationId, "messages"), {
    senderId: me.uid,
    senderName: me.name,
    text: clean,
    imageUrl,
    isSystem: system,
    ...(systemKind ? { systemKind, jobTitle } : {}),
    timestamp: serverTimestamp(),
  });
  await updateDoc(doc(db, "conversations", conversationId), {
    lastMessage: clean || "📷 Photo",
    lastSenderId: me.uid,
    lastMessageTime: serverTimestamp(),
    [`readAt.${me.uid}`]: serverTimestamp(),
  });
}

export async function markConversationRead(conversationId, uid) {
  try {
    await updateDoc(doc(db, "conversations", conversationId), {
      [`readAt.${uid}`]: serverTimestamp(),
    });
  } catch {
    /* conversation may not exist yet */
  }
}

export function isUnread(conv, uid) {
  if (!conv?.lastMessageTime || conv.lastSenderId === uid || !conv.lastSenderId) return false;
  const last = toDate(conv.lastMessageTime);
  const seen = toDate(conv.readAt?.[uid]);
  return !seen || (last && last > seen);
}

/* ----------------------------------------------------------------------------
 * Gig World — proof-of-work posts (work_updates collection)
 * ------------------------------------------------------------------------- */

/** Normalise old and new post shapes. */
export function normalizePost(p) {
  return {
    ...p,
    caption: p.description || "",
    thumb: p.thumbUrl || p.imageUrl,
    full: p.imageUrl,
    respectCount: Number(p.respectCount ?? p.likes ?? 0) || 0,
    verified: p.verified === true && !!p.jobId,
    ratio: p.width && p.height ? p.width / p.height : 1,
  };
}

/**
 * Publish a work post. Uploads a full image (≤1280px) and a small thumbnail (≤480px)
 * so the feed stays light on slow connections. Linking a completed job makes it "verified".
 */
export async function createPost(me, { file, caption, trade, area, job }, onProgress) {
  const full = await compressImage(file, 1280, 0.78);
  const thumb = await compressImage(file, 480, 0.68);
  const total = (full.blob.size || 1) + (thumb.blob.size || 1);
  let sentThumb = 0;
  const thumbUrl = await uploadBlob("work_updates", me.uid, thumb.blob, (p) => {
    sentThumb = p * thumb.blob.size;
    onProgress?.(sentThumb / total);
  });
  const imageUrl = await uploadBlob("work_updates", me.uid, full.blob, (p) => onProgress?.((thumb.blob.size + p * full.blob.size) / total));
  const ref_ = await addDoc(collection(db, "work_updates"), {
    workerId: me.uid,
    workerName: me.name,
    workerPhoto: me.photo || null,
    trade: trade || "Other",
    city: me.city || "",
    cityKey: (me.city || "").trim().toLowerCase(),
    area: (area || "").trim(),
    description: (caption || "").trim(),
    imageUrl,
    thumbUrl,
    width: full.width,
    height: full.height,
    jobId: job?.id || null,
    jobTitle: job?.jobTitle || null,
    jobRating: job ? Number(job.rating) || null : null,
    verified: !!job,
    respectCount: 0,
    timestamp: serverTimestamp(),
  });
  return ref_.id;
}

export async function deletePost(id) {
  await deleteDoc(doc(db, "work_updates", id));
}

export const respectId = (uid, postId) => `${uid}_${postId}`;

/** Give or take back respect. The counter and the per-person marker change together. */
export async function setRespect(post, me, on) {
  const batch = writeBatch(db);
  const markRef = doc(db, "respects", respectId(me.uid, post.id));
  if (on) batch.set(markRef, { uid: me.uid, postId: post.id, workerId: post.workerId, createdAt: serverTimestamp() });
  else batch.delete(markRef);
  batch.update(doc(db, "work_updates", post.id), { respectCount: increment(on ? 1 : -1) });
  await batch.commit();
}

export async function reportPost(post, me, reason) {
  await addDoc(collection(db, "reports"), {
    postId: post.id,
    workerId: post.workerId,
    reporterId: me.uid,
    reason,
    createdAt: serverTimestamp(),
  });
}


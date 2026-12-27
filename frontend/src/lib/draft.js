// A half-written job is kept on this phone, so a call or an accidental "back" doesn't lose
// it. Photos and the exact address are left out: one is too big, the other is private.
const key = (uid) => `sg-draft-job-${uid}`;
const FIELDS = ["service", "title", "description", "city", "address", "urgency", "when", "paymentType", "price"];
const MAX_AGE = 7 * 24 * 3600e3;

export function readJobDraft(uid) {
  try {
    const saved = JSON.parse(localStorage.getItem(key(uid)));
    if (!saved || Date.now() - saved.at > MAX_AGE) return null;
    return Object.fromEntries(FIELDS.filter((f) => typeof saved[f] === "string").map((f) => [f, saved[f]]));
  } catch {
    return null;
  }
}

export function saveJobDraft(uid, form) {
  try {
    const started = [form.title, form.description, form.price].some((v) => v.trim());
    if (!started) localStorage.removeItem(key(uid));
    else localStorage.setItem(key(uid), JSON.stringify({ at: Date.now(), ...Object.fromEntries(FIELDS.map((f) => [f, form[f]])) }));
  } catch {
    /* storage unavailable */
  }
}

export function clearJobDraft(uid) {
  try {
    localStorage.removeItem(key(uid));
  } catch {
    /* storage unavailable */
  }
}

import { getService } from "./constants";
import { sameCity, toDate } from "./format";

export function skillMatch(job, skills = []) {
  if (!skills.length) return false;
  const svc = getService(job.service).id.toLowerCase();
  const raw = String(job.service || "").toLowerCase();
  return skills.some((s) => {
    const k = String(s).toLowerCase();
    return k === svc || k === raw || getService(s).id.toLowerCase() === svc;
  });
}

/** Higher is better. Invites > same city + skill > skill > city > rest. */
export function matchScore(job, me) {
  let score = 0;
  if (job.invitedWorkerId === me.uid) score += 100;
  if (skillMatch(job, me.skills)) score += 20;
  if (sameCity(job.jobCity, me.city)) score += 10;
  if (job.urgency === "urgent" || job.urgency === "Urgent") score += 2;
  return score;
}

export function jobsForWorker(jobs, me) {
  return jobs
    .filter((j) => j.employerId !== me.uid)
    .filter((j) => j.invitedWorkerId === me.uid || (skillMatch(j, me.skills) && (!j.jobCity || !me.city || sameCity(j.jobCity, me.city))))
    .sort((a, b) => matchScore(b, me) - matchScore(a, me) || (toDate(b.createdAt)?.getTime() || 0) - (toDate(a.createdAt)?.getTime() || 0));
}

export function earningsOf(job) {
  return Number(job.amountPaid) || Number(job.price) || 0;
}

export function earningsSummary(completedJobs) {
  const now = Date.now();
  const week = 7 * 864e5;
  let total = 0, thisWeek = 0, thisMonth = 0;
  const startOfMonth = new Date();
  startOfMonth.setDate(1);
  startOfMonth.setHours(0, 0, 0, 0);
  for (const j of completedJobs) {
    const amt = earningsOf(j);
    const at = toDate(j.completedAt)?.getTime() || 0;
    total += amt;
    if (now - at < week) thisWeek += amt;
    if (at >= startOfMonth.getTime()) thisMonth += amt;
  }
  return { total, thisWeek, thisMonth, count: completedJobs.length };
}

/** Earnings bucketed into the last `n` weeks (oldest first). */
export function weeklyEarnings(completedJobs, n = 8) {
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const end = startOfToday.getTime() + 864e5;
  const buckets = Array.from({ length: n }, (_, i) => {
    const to = end - (n - 1 - i) * 7 * 864e5;
    return { from: to - 7 * 864e5, to, amount: 0, count: 0 };
  });
  for (const j of completedJobs) {
    const at = toDate(j.completedAt)?.getTime();
    if (!at) continue;
    const b = buckets.find((x) => at >= x.from && at < x.to);
    if (b) {
      b.amount += earningsOf(j);
      b.count += 1;
    }
  }
  return buckets;
}

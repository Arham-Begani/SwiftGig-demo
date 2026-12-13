import { randomUUID, createHash } from "node:crypto";
import {
  matches,
  profile,
  active,
  estimate,
  steps,
  local,
  time,
  date,
  day,
  weekStart,
  finished,
  avg,
  dist,
  areas,
  trades,
} from "./common.mjs";
import { msg } from "./messages.mjs";
export const hash = (s) => createHash("sha256").update(s).digest("hex");
export function requireThat(value, message = "invalid") {
  if (!value) throw Object.assign(new Error(message), { client: true });
}
export function say(s, user, key, params = {}, buttons, job) {
  if (
    !user?.phone ||
    (!user.optIn && !["welcome", "deleted", "stopped", "report", "language", "delete"].includes(key))
  )
    return;
  const message = msg(key, user.lang, params, buttons);
  if (job) for (const b of message.buttons) b.id += ":" + job.id;
  s.outbox.push({
    id: randomUUID(),
    to: user.phone,
    message,
    job: job?.id,
    due: Date.now(),
    attempt: 0,
  });
}
export const label = (j, l) => j.labels?.[l] || j.issue;
export const when = (j, l) =>
  ["now", "today"].includes(j.when) ? msg(j.when, l).body : date(j.when, l) + " " + time(j.when, l);
export function price(s, d, l) {
  const p = estimate(s, d.area, d.trade, d.issue);
  return p ? "₹" + p.join("–₹") : msg("quote", l).body;
}
function event(j, status, at) {
  j.status = status;
  j.events.push({ status, at, worker: j.worker });
}
export const parties = (s, j) => [
  s.families.find((x) => x.id === j.family),
  s.workers.find((x) => x.id === j.worker),
];
export function offer(s, j, now) {
  const [f, old] = parties(s, j);
  if (old) {
    s.outbox = s.outbox.filter((o) => !(o.job === j.id && o.to === old.phone));
    say(s, old, "expired");
  }
  const w = j.queue
    .map((id) => s.workers.find((w) => w.id === id))
    .find(
      (w) =>
        w &&
        w.trades.includes(j.trade) &&
        dist(w.area, j.area) <= 10 &&
        profile(s, w, j.area, now).available,
    );
  j.worker = w?.id || null;
  j.offered = now;
  event(j, "requested", now);
  if (!w) {
    j.queue = [];
    say(s, f, "none");
    return;
  }
  j.queue = j.queue.slice(j.queue.indexOf(w.id) + 1);
  say(
    s,
    w,
    "offer",
    {
      issue: label(j, w.lang),
      area: j.area,
      km: dist(w.area, j.area),
      price: price(s, j, w.lang),
      when: when(j, w.lang),
    },
    undefined,
    j,
  );
  say(s, f, "requested", { name: w.name }, undefined, j);
}
export function book(s, f, d, now = Date.now()) {
  requireThat(!s.jobs.some((j) => j.family === f.id && active(j)), "openJob");
  requireThat(
    Object.hasOwn(areas, d.area) &&
      trades.includes(d.trade) &&
      typeof d.issue === "string" &&
      d.issue.length <= 80,
  );
  requireThat(
    ["now", "today"].includes(d.when) ||
      (Number.isSafeInteger(d.when) && d.when > now && d.when < now + day * 365),
    "schedule",
  );
  requireThat(
    typeof d.address === "string" &&
      d.address.trim().length >= 5 &&
      d.address.length <= 130 &&
      d.address.trim().split(/\s+/).length <= 18,
    "address",
  );
  const picks = matches(s, d, now).map((p) => p.id);
  requireThat(picks.includes(d.worker), "none");
  f.area = d.area;
  f.address = d.address.trim();
  const j = {
    id: randomUUID(),
    created: now,
    family: f.id,
    area: f.area,
    trade: d.trade,
    issue: d.issue,
    labels: d.labels,
    urgent: !!d.urgent,
    when: d.when,
    address: f.address,
    events: [],
    queue: [d.worker, ...picks.filter((id) => id !== d.worker)],
  };
  s.jobs.unshift(j);
  offer(s, j, now);
  return j;
}
export function change(s, j, user, action, data = {}, now = Date.now()) {
  requireThat(j && active(j), "stale");
  const [f, w] = parties(s, j);
  if (action === "cancelYes") {
    requireThat(user === f && ["requested", "accepted"].includes(j.status));
    s.outbox = s.outbox.filter((o) => o.job !== j.id);
    event(j, "cancelled", now);
    say(s, w, "cancelled");
    say(s, f, "cancelled");
    return;
  }
  if (action === "rate") {
    requireThat(
      user === f &&
        j.status === "submitted" &&
        Number.isInteger(data.rating) &&
        data.rating >= 1 &&
        data.rating <= 5,
    );
    j.rating = data.rating;
    j.comment = String(data.comment || j.comment || "").slice(0, 200);
    j.publish = data.publish === true;
    j.closed = now;
    event(j, "confirmed", now);
    say(s, w, "record", profile(s, w));
    say(s, f, "thanks", { name: w.name }, undefined, j);
    return;
  }
  requireThat(w && user === w);
  if (j.status === "requested" && (action === "decline" || now - j.offered >= 600000)) {
    offer(s, j, now);
    return;
  }
  requireThat(steps[steps.indexOf(j.status) + 1] === action, "stale");
  if (action === "submitted") {
    requireThat(j.photo && Number.isInteger(data.amount) && data.amount > 0 && data.amount <= 1000000);
    j.amount = data.amount;
  }
  event(j, action, now);
  if (action === "accepted") {
    j.accepted = now;
    say(
      s,
      w,
      "assigned",
      {
        name: f.name,
        address: j.address,
        phone: "+" + f.phone,
        map:
          "https://www.google.com/maps/search/?api=1&query=" +
          encodeURIComponent(j.address + ", Bengaluru"),
      },
      undefined,
      j,
    );
    say(s, f, "accepted", { name: w.name, phone: "+" + w.phone }, undefined, j);
  } else if (action === "submitted") {
    say(s, w, "pending", j);
    say(s, f, "rate", j, undefined, j);
  } else {
    say(s, w, action === "travelling" ? "arrive" : "finish", {}, undefined, j);
    say(s, f, action === "travelling" ? "moving" : "here", { name: w.name }, undefined, j);
  }
}
export function tick(s, now = Date.now()) {
  for (const j of s.jobs)
    if (j.status === "requested" && j.worker && now - j.offered >= 600000) offer(s, j, now);
  s.sessions = s.sessions.filter((x) => x.expires > now);
  s.seen = s.seen.filter((x) => x.at > now - day * 8);
  const start = weekStart(now),
    stamp = local(now),
    month = stamp.slice(0, 7);
  for (const w of s.workers.filter((w) => w.optIn)) {
    const jobs = finished(s, w.id),
      week = jobs.filter((j) => j.closed >= start);
    if (now - start >= 6 * day + 18 * 3600000 && w.summary !== start && week.length) {
      const weeks = new Set(jobs.map((j) => weekStart(j.closed)));
      let n = 1;
      while (weeks.has(start - day * n * 7)) n++;
      const best = week.filter((j) => j.comment).sort((a, b) => b.rating - a.rating)[0];
      say(s, w, "weekly", {
        weeks: n,
        n: week.length,
        sum: week.reduce((a, j) => a + j.amount, 0),
        avg: avg(week.map((j) => j.rating)),
        comment: best?.comment.replace(/[\d@]/g, "").split(/\s+/).slice(0, 7).join(" ") || "",
      });
      w.summary = start;
    }
    if (
      w.rank &&
      w.month !== month &&
      local(now + day).slice(0, 7) !== month &&
      stamp.slice(11, 13) >= "18"
    ) {
      const names = s.workers
        .filter((p) => p.optIn && p.rank && p.area === w.area)
        .map((p) => ({
          name: p.name,
          n: finished(s, p.id).filter((j) => local(j.closed).startsWith(month)).length,
        }))
        .filter((p) => p.n)
        .sort((a, b) => b.n - a.n)
        .slice(0, 3)
        .map((p) => p.name)
        .join(", ");
      if (names) say(s, w, "top", { names, area: w.area });
      w.month = month;
    }
  }
}
export function home(s, f, now = Date.now()) {
  const jobs = s.jobs
    .filter((j) => j.family === f.id)
    .map((j) => {
      const [, w] = parties(s, j);
      return {
        id: j.id,
        trade: j.trade,
        issue: j.issue,
        labels: j.labels,
        area: j.area,
        created: j.created,
        status: j.status,
        when: j.when,
        amount: j.amount,
        rating: j.rating,
        photo: ["submitted", "confirmed"].includes(j.status) ? j.photo : null,
        worker: j.worker,
        name: w?.name,
        avatar: w?.avatar,
        events: j.events.map(({ status, at }) => ({ status, at })),
        ...(w && ["accepted", "travelling", "reached", "submitted"].includes(j.status)
          ? { phone: w.phone, upi: w.upi }
          : {}),
      };
    });
  const ids = [
    ...new Set([...f.saved, ...jobs.filter((j) => j.status === "confirmed").map((j) => j.worker)]),
  ];
  const regulars = ids
    .map((id) => s.workers.find((w) => w.id === id))
    .filter(Boolean)
    .map((w) => {
      const { history, ...p } = profile(s, w, f.area, now);
      return p;
    });
  const month = Number(local(now).slice(5, 7));
  const reminders = [];
  if (
    jobs.some((j) => j.issue === "tank" && j.status === "confirmed") &&
    !jobs.some((j) => j.issue === "tank" && j.created > now - 180 * day)
  )
    reminders.push("tank");
  if (
    [5, 6].includes(month) &&
    jobs.some((j) => j.trade === "Plumber") &&
    !jobs.some((j) => j.trade === "Plumber" && j.created > now - 60 * day)
  )
    reminders.push("monsoon");
  return {
    name: f.name,
    area: f.area,
    address: f.address,
    lang: f.lang,
    saved: f.saved,
    jobs,
    regulars,
    reminders,
  };
}

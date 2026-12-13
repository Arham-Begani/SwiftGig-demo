export const areas = {
  Rajajinagar: [12.991, 77.553],
  Malleshwaram: [13.003, 77.57],
  Basaveshwaranagar: [12.985, 77.539],
  Vijayanagar: [12.971, 77.537],
  Yeshwanthpur: [13.026, 77.551],
  Indiranagar: [12.974, 77.641],
  Koramangala: [12.935, 77.624],
  Jayanagar: [12.93, 77.583],
};
export const trades = ["Plumber", "Electrician", "Carpenter"];
export const steps = ["requested", "accepted", "travelling", "reached", "submitted", "confirmed"];
export const level = (n) => (n >= 100 ? "Star" : n >= 25 ? "Pro" : n >= 5 ? "Trusted" : "New");
export const day = 86400000;
export const local = (ms) => new Date(ms + 19800000).toISOString().slice(0, 16);
export const date = (ms, lang = "en") =>
  new Date(ms).toLocaleDateString(lang + "-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
export const time = (ms, lang = "en") =>
  new Date(ms).toLocaleTimeString(lang + "-IN", {
    timeZone: "Asia/Kolkata",
    hour: "numeric",
    minute: "2-digit",
  });
export const dist = (a, b) =>
  Math.round(10 * Math.hypot((areas[a][0] - areas[b][0]) * 111, (areas[a][1] - areas[b][1]) * 108)) /
  10;
export const active = (j) => steps.includes(j.status) && j.status !== "confirmed";
export const langs = { en: "English", kn: "ಕನ್ನಡ", hi: "हिन्दी" };
export const langOf = (text) =>
  /[\u0c80-\u0cff]/.test(text) ? "kn" : /[\u0900-\u097f]/.test(text) ? "hi" : "en";
export function avg(list) {
  return list.length ? Number((list.reduce((s, v) => s + v, 0) / list.length).toFixed(1)) : 0;
}
export const weekStart = (ms) =>
  Date.parse(local(ms).slice(0, 10) + "T00:00:00+05:30") -
  ((new Date(ms + 19800000).getUTCDay() + 6) % 7) * day;
export const finished = (s, w) => s.jobs.filter((j) => j.worker === w && j.status === "confirmed");
export function profile(s, w, area = w.area, now = Date.now()) {
  const jobs = finished(s, w.id),
    n = jobs.length,
    near = jobs.filter((j) => j.area === area).length;
  const history = jobs
    .map((j) => ({
      area: j.area,
      trade: j.trade,
      issue: j.labels?.en || j.issue,
      at: j.closed,
      rating: j.rating,
      photo: j.publish ? j.photo : null,
    }))
    .sort((a, b) => b.at - a.at);
  return {
    id: w.id,
    name: w.name,
    area: w.area,
    trades: w.trades,
    langs: w.langs,
    avatar: w.avatar,
    years: w.years,
    created: w.created,
    n,
    near,
    level: level(n),
    rating: avg(jobs.map((j) => j.rating)),
    distance: dist(area, w.area),
    available: !(w.until > now) && w.optIn && !s.jobs.some((j) => j.worker === w.id && active(j)),
    photos: [...new Set([...history.map((h) => h.photo).filter(Boolean), ...w.photos])].slice(0, 3),
    history,
  };
}
export function matches(s, { area, trade }, now = Date.now()) {
  return s.workers
    .filter((w) => w.trades.includes(trade))
    .map((w) => {
      const { history, ...p } = profile(s, w, area, now);
      const times = s.jobs
        .filter((j) => j.worker === w.id && j.accepted)
        .map((j) => (j.accepted - j.offered) / 60000);
      const response = times.length ? avg(times) : 5;
      const score =
        ["New", "Trusted", "Pro", "Star"].indexOf(p.level) * 5 +
        Math.min(5, p.near / 4) +
        p.rating +
        Math.log1p(p.n) -
        p.distance * 2 -
        Math.min(10, response) * 0.3;
      return { ...p, score };
    })
    .filter((p) => p.available && p.distance <= 10)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);
}
export function estimate(s, area, trade, issue) {
  const prices = s.jobs
    .filter(
      (j) => j.status === "confirmed" && j.area === area && j.trade === trade && j.issue === issue,
    )
    .map((j) => j.amount)
    .sort((a, b) => a - b);
  return prices.length >= 3
    ? [prices[Math.floor(prices.length * 0.2)], prices[Math.floor(prices.length * 0.8)]]
    : null;
}
export function metrics(s, area, trade, now = Date.now()) {
  const filter = (x) =>
    (!area || area === x.area) && (!trade || x.trade === trade || x.trades?.includes(trade));
  const jobs = s.jobs.filter(filter),
    workers = s.workers.filter(filter),
    today = local(now).slice(0, 10),
    isToday = (t) => local(t).startsWith(today);
  const week = weekStart(now),
    done = jobs.filter((j) => j.status === "confirmed" && j.closed >= week);
  const days = Array.from({ length: 7 }, (_, i) => {
    const start = week + i * day;
    return { at: start, n: done.filter((j) => j.closed >= start && j.closed < start + day).length };
  });
  const todayJobs = jobs.filter((j) => isToday(j.created));
  return {
    now,
    days,
    today: todayJobs.map((j) => ({
      id: j.id,
      trade: j.trade,
      area: j.area,
      status: j.status,
      created: j.created,
      worker: workers.find((w) => w.id === j.worker)?.name,
      issue: j.labels?.en || j.issue,
    })),
    statuses: Object.fromEntries(
      [...steps, "cancelled"].map((k) => [
        k,
        jobs.filter((j) => isToday(j.created) && j.status === k).length,
      ]),
    ),
    waiting: jobs
      .filter((j) => j.status === "requested")
      .sort((a, b) => a.created - b.created)
      .map(({ id, area, trade, offered, worker, created }) => ({
        id,
        area,
        trade,
        offered,
        worker,
        created,
      })),
    newWorkers: workers.filter((w) => isToday(w.created)).length,
    newFamilies: s.families.filter(
      (f) =>
        isToday(f.created) &&
        (!area || f.area === area) &&
        (!trade || jobs.some((j) => j.family === f.id)),
    ).length,
    workers: workers.map((w) => {
      const { name, n, level, rating, available, avatar, id, trades } = profile(s, w);
      return { name, n, level, rating, available, avatar, id, trades, last: w.last, area: w.area };
    }),
    completed: done.length,
    repeat: new Set(
      done
        .filter(
          (j) =>
            j.family &&
            jobs.some((k) => k.status === "confirmed" && j.family === k.family && k.closed < j.closed),
        )
        .map((j) => j.family),
    ).size,
    active: new Set(done.map((j) => j.worker).filter(Boolean)).size,
    minutes: avg(jobs.filter((j) => j.accepted >= week).map((j) => (j.accepted - j.created) / 60000)),
    reports: s.reports.length,
  };
}

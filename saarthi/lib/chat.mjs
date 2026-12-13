import { randomUUID } from "node:crypto";
import {
  dist as matchesDistance,
  areas,
  langs,
  local,
  langOf,
  active,
  trades,
  matches,
  finished,
  weekStart,
  day,
} from "./common.mjs";
import { problem } from "./ai.mjs";
import { say, hash, change, book, label, when, price, parties } from "./jobs.mjs";

const commands = {
  jobs: /my jobs|मेरे काम|ನನ್ನ ಕೆಲಸ|show my jobs/i,
  link: /my link|मेरा लिंक|ನನ್ನ ಲಿಂಕ್/i,
  busy: /busy today|आज व्यस्त|ಇಂದು ಬಿಡುವಿಲ್ಲ/i,
  free: /free today|आज खाली|ಇಂದು ಬಿಡುವಿದೆ/i,
  area: /change area|इलाका बदलें|ಪ್ರದೇಶ ಬದಲಿಸಿ/i,
  report: /^report|शिकायत|ದೂರು/i,
  help: /^help|मदद|ಸಹಾಯ/i,
  language: /^language|भाषा|ಭಾಷೆ/i,
  delete: /^delete my data$|^मेरा डेटा हटाओ$|^ನನ್ನ ಮಾಹಿತಿ ಅಳಿಸಿ$/i,
  book: /^book|^बुक|^ಸೇವೆ/i,
  cancel: /^cancel|रद्द|ರದ್ದು/i,
  stop: /^stop$|^रोकें$|^ನಿಲ್ಲಿಸಿ$/i,
};
// Route explicit user controls locally so AI downtime never blocks opting out.
export function localCommand(text) {
  const input = text.trim();
  return (
    Object.keys(commands).find((k) => commands[k].test(input)) ||
    (/^(start|web|rank|rank off|photos|upi .+|english|हिन्दी|ಕನ್ನಡ|en|kn|hi)$/i.test(input)
      ? input.toLowerCase()
      : null)
  );
}
const base = () => process.env.PUBLIC_ORIGIN || "https://saarthi.works";
export function receive(s, { phone, button = "", text = "", name, media, ai = {}, at = Date.now() }) {
  const input = String(ai.text || text).trim();
  let c = s.chats.find((x) => x.phone === phone);
  if (!c) {
    c = { id: randomUUID(), phone, lang: ai.lang || langOf(input), state: "welcome" };
    s.chats.push(c);
  }
  c.last = at;
  const [key, jobId] = button.split(":");
  const cmd = key || localCommand(input) || ai.command || input.toLowerCase();
  const w = s.workers.find((x) => x.phone === phone),
    f = s.families.find((x) => x.phone === phone),
    u = w || f;
  if (u) u.last = at;
  const j = s.jobs.find((x) => active(x) && (w ? x.worker === w.id : f && x.family === f.id));
  const send = (id, p, b, job) => say(s, c, id, p, b, job);
  const step = (state, p, b, job) => {
    c.state = state;
    send(state, p, b, job);
  };
  const url = () => base() + "/w/" + w.id;
  const askArea = () => step("area", {}, Object.keys(areas));
  const check = () =>
    step("check", {
      name: s.workers.find((x) => x.id === c.d.worker)?.name,
      address: c.d.address,
      when: when(c.d, c.lang),
    });
  const ready = () => step("ready", { url: url() });
  const rate = () => send("rate", j, undefined, j);
  const resume = () => {
    if (!j)
      return send("jobs", {
        n: (w
          ? finished(s, w.id)
          : s.jobs.filter((j) => j.family === f?.id && j.status === "confirmed")
        ).filter((x) => x.closed >= weekStart(at)).length,
        current: "",
      });
    if (f && j.status === "submitted") return rate();
    if (w) {
      if (j.status === "requested")
        return send(
          "offer",
          {
            issue: label(j, c.lang),
            area: j.area,
            km: matchesDistance(w.area, j.area),
            price: price(s, j, c.lang),
            when: when(j, c.lang),
          },
          undefined,
          j,
        );
      if (j.status === "accepted") {
        const [family] = parties(s, j);
        return send(
          "assigned",
          {
            name: family.name,
            address: j.address,
            phone: "+" + family.phone,
            map:
              "https://www.google.com/maps/search/?api=1&query=" +
              encodeURIComponent(j.address + ", Bengaluru"),
          },
          undefined,
          j,
        );
      }
      if (j.status === "travelling") return send("arrive", {}, undefined, j);
      if (j.status === "reached") return send("finish", {}, undefined, j);
      return send("pending", j);
    }
    const worker = parties(s, j)[1];
    if (!worker) return send("none");
    return send({ travelling: "moving", reached: "here" }[j.status] || j.status, {
      name: worker.name,
      phone: "+" + worker.phone,
    });
  };
  if (cmd === "report" || ai.abuse) {
    s.reports.push({ id: randomUUID(), by: c.id, at, job: j?.id, abuse: !!ai.abuse });
    return send("report");
  }
  if (cmd === "delete") {
    c.deleting = true;
    c.deleteUntil = at + 300000;
    return send("delete");
  }
  if (key === "keepData") {
    delete c.deleting;
    return send("saved");
  }
  if (key === "erase" && c.deleting && c.deleteUntil > at) {
    const related = s.jobs.filter((x) => (w ? x.worker === w.id : f && x.family === f.id));
    s.outbox = s.outbox.filter((o) => o.to !== phone && !related.some((x) => x.id === o.job));
    for (const x of related.filter(active)) say(s, parties(s, x)[w ? 0 : 1], "cancelled");
    // Preserve the other party’s confirmed record without identifying the deleted account.
    for (const x of related.filter((x) => x.status === "confirmed")) {
      delete x.address;
      delete x.comment;
      delete x.photo;
      delete x.publish;
      delete x.queue;
      if (w) {
        x.worker = null;
        x.events = [];
      } else x.family = null;
    }
    s.jobs = s.jobs.filter((x) => !related.includes(x) || x.status === "confirmed");
    for (const x of s.jobs) x.queue = x.queue?.filter((id) => id !== w?.id);
    for (const x of s.families) x.saved = x.saved.filter((id) => id !== w?.id);
    s.workers = s.workers.filter((x) => x !== w);
    s.families = s.families.filter((x) => x !== f);
    s.chats = s.chats.filter((x) => x !== c);
    s.sessions = s.sessions.filter((x) => x.family !== f?.id);
    s.reports = s.reports.filter((x) => x.by !== c.id);
    s.inbox = s.inbox?.filter((x) => x.m.from !== phone) || [];
    s.eraseOwner = c.id;
    return send("deleted");
  }
  if (cmd === "stop") {
    c.optIn = false;
    if (u) u.optIn = false;
    if (w && j?.status === "requested") change(s, j, w, "decline", {}, at);
    if (f) s.sessions = s.sessions.filter((x) => x.family !== f.id || !x.login);
    s.outbox = s.outbox.filter((o) => o.to !== phone);
    return send("stopped");
  }
  if (cmd === "language") return send("language");
  const lang = Object.keys(langs).find(
    (k) => cmd === k || input.toLowerCase() === langs[k].toLowerCase(),
  );
  if (lang) {
    c.lang = lang;
    if (u) u.lang = lang;
    if (w && !w.langs.includes(lang)) w.langs.push(lang);
    return send(c.optIn ? "help" : "welcome");
  }
  if (!c.optIn) {
    if (u && cmd === "start") {
      u.optIn = c.optIn = true;
      return send("help");
    }
    if (u) return send("stopped");
    if (!["work", "hire"].includes(key)) return send("welcome");
    c.optIn = true;
    c.consented = at;
    if (key === "work") return step("intro");
    s.families.push({
      id: randomUUID(),
      name: cleanName(name) || "Family",
      phone,
      lang: c.lang,
      optIn: true,
      created: at,
      saved: [],
    });
    return askArea();
  }
  if (cmd === "help") return send("help");
  if (cmd === "payment" || cmd === "privacy" || cmd === "verification") return send(cmd);
  if (cmd === "jobs") return resume();
  if (w && /^upi /i.test(input)) {
    const upi = input.slice(4).trim();
    if (!/^[a-z0-9._-]{2,80}@[a-z]{2,40}$/i.test(upi)) return send("retry");
    w.upi = upi;
    return send("saved");
  }
  if (cmd === "area" && u && !j) {
    delete c.d;
    return askArea();
  }
  if (c.state === "area" && u && Object.hasOwn(areas, key)) {
    if (f && u.area !== key) delete f.address;
    u.area = key;
    c.state = "idle";
    return w ? send("saved") : step("problem");
  }
  if (f && cmd === "web") {
    s.sessions = s.sessions.filter((x) => !x.login || x.family !== f.id);
    s.outbox = s.outbox.filter((x) => x.to !== phone || x.message.id !== "login");
    const token = randomUUID();
    s.sessions.push({ id: hash(token), family: f.id, expires: at + 600000, login: true });
    return send("login", { url: base() + "/family#" + token });
  }
  if (jobId && jobId !== j?.id && key !== "save") return send("retry");
  if (!u) {
    if (key === "fix") return step("intro");
    if (key === "yes" && c.state === "draft") {
      const id =
        (c.d.name
          .toLowerCase()
          .replace(/[^a-z]+/g, "-")
          .slice(0, 20) || "worker") +
        "-" +
        randomUUID().slice(0, 8);
      s.workers.push({
        ...c.d,
        id,
        lang: c.lang,
        langs: [c.lang],
        phone,
        photos: [],
        created: at,
        last: at,
        optIn: true,
      });
      delete c.d;
      return step("portrait", {}, ["skip"]);
    }
    const d = {
      name: cleanName(ai.name),
      trades: trades.filter((t) => Array.isArray(ai.trades) && ai.trades.includes(t)),
      area: ai.area,
      years: Number(ai.years) || 0,
    };
    if (!d.name || !d.trades.length || !Object.hasOwn(areas, d.area) || d.years < 0 || d.years > 80)
      return step("intro");
    c.d = d;
    return step("draft", { ...d, trades: d.trades.join(", ") });
  }
  if (w) {
    if (cmd === "link") return send("link", { url: url() });
    if (cmd === "busy" || cmd === "free") {
      w.until = cmd === "busy" ? Date.parse(local(at + day).slice(0, 10) + "T06:00:00+05:30") : 0;
      if (w.until && j?.status === "requested") change(s, j, w, "decline", {}, at);
      return send(cmd);
    }
    if (cmd === "rank") return send("rank");
    if (["join", "leave", "rank off"].includes(cmd)) {
      w.rank = cmd === "join";
      return send("saved");
    }
    if (cmd === "photos" && !j && w.photos.length < 3)
      return step("portfolio", { left: 3 - w.photos.length });
    if (j && jobId === j.id) {
      if (j.status === "requested" && key === "call") return send("private", {}, undefined, j);
      if (key === "trip" && j.status === "accepted") return send("depart", {}, undefined, j);
      if (key === "done" && j.status === "reached") {
        c.proofJob = j.id;
        return step("proof");
      }
      const action = {
        accept: "accepted",
        decline: "decline",
        travelling: "travelling",
        reached: "reached",
      }[key];
      if (action) return change(s, j, w, action, {}, at);
    }
    if (j?.status === "reached" && c.proofJob === j.id) {
      if (c.state === "proof") {
        if (!media?.image || ai.realWork !== true) return send("proof");
        j.photo = media.url;
        return step("amount");
      }
      if (c.state === "amount") {
        const amount = Number(ai.amount || input.replace(/^₹/, ""));
        if (!Number.isInteger(amount) || amount <= 0 || amount > 1000000) return send("amount");
        c.state = "idle";
        return change(s, j, w, "submitted", { amount }, at);
      }
    }
    if (c.state === "portrait") {
      if (media?.image) w.avatar = media.url;
      else if (key !== "skip") return send("portrait");
      return step("portfolio", { left: 3 });
    }
    if (c.state === "portfolio") {
      if (key === "skip") return ready();
      if (media?.image && ai.realWork === true) w.photos.push(media.url);
      return w.photos.length >= 3 ? ready() : step("portfolio", { left: 3 - w.photos.length });
    }
    return j ? resume() : send("help");
  }
  if (key === "save") {
    const old = s.jobs.find((x) => x.id === jobId && x.family === f.id && x.status === "confirmed");
    if (old?.worker && !f.saved.includes(old.worker)) f.saved.push(old.worker);
    return send(old ? "saved" : "retry");
  }
  if (j) {
    if (cmd === "cancel" && ["accepted", "requested"].includes(j.status))
      return send("cancel", { issue: label(j, c.lang), when: when(j, c.lang) }, undefined, j);
    if (key === "cancelYes" && jobId === j.id) return change(s, j, f, key, {}, at);
    if (j.status === "submitted") {
      if (media?.audio)
        j.comment = String(ai.translations?.[parties(s, j)[1].lang] || input).slice(0, 200);
      if (jobId === j.id && /^[1-5]$/.test(key))
        return change(s, j, f, "rate", { rating: Number(key) }, at);
    }
    return resume();
  }
  if (!f.area) return askArea();
  if ((cmd === "book" && !ai.issue) || key === "fix") return step("problem");
  const d = c.d;
  if (key === "find" && d) {
    const picks = matches(s, d, at),
      p = picks[0];
    if (!p) return send("none");
    return step(
      "choose",
      { name: p.name, level: p.level, n: p.near, km: p.distance },
      picks.map((p) => ({ id: "pick_" + p.id, title: p.name.slice(0, 20) })),
    );
  }
  if (
    c.state === "choose" &&
    key.startsWith("pick_") &&
    matches(s, d, at).some((p) => p.id === key.slice(5))
  ) {
    d.worker = key.slice(5);
    return step("when");
  }
  if (key === "edit" && d) return step("address");
  if (c.state === "when" || c.state === "schedule") {
    if (key === "pick") return step("schedule");
    d.when = ["now", "today"].includes(key) ? key : Date.parse(input.replace(" ", "T") + ":00+05:30");
    if (!(typeof d.when === "string" || (d.when > at && d.when < at + 365 * day)))
      return step("schedule");
    if (!f.address) return step("address");
    d.address = f.address;
    return check();
  }
  if (c.state === "address") {
    if (input.length < 5 || input.length > 130 || input.split(/\s+/).length > 18)
      return send("address");
    d.address = input;
    return check();
  }
  if (key === "confirm" && c.state === "check") {
    if (!matches(s, d, at).some((p) => p.id === d.worker)) return send("none");
    book(s, f, d, at);
    c.state = "idle";
    delete c.d;
    return;
  }
  if (!ai.issue) return send("problem");
  c.d = { area: f.area, ...problem(ai.issue, ai.urgent) };
  step("diagnosis", { issue: label(c.d, c.lang), price: price(s, c.d, c.lang) });
}
function cleanName(value) {
  return typeof value === "string"
    ? value
        .replace(/[^\p{L}\p{M} .'-]/gu, "")
        .trim()
        .split(/\s+/)
        .slice(0, 3)
        .join(" ")
        .slice(0, 35)
    : "";
}

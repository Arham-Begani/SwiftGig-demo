import { problem } from "./ai.mjs";
import { day } from "./common.mjs";
export const empty = () => ({
  workers: [],
  families: [],
  jobs: [],
  chats: [],
  outbox: [],
  reports: [],
  seen: [],
  sessions: [],
});
export function demo(now = Date.now()) {
  const s = empty();
  s.families.push({
    id: "demo",
    area: "Rajajinagar",
    name: "Priya",
    address: "18, 2nd Block, Rajajinagar",
    saved: ["ravi", "imran", "suresh"],
    created: now - 210 * day,
    lang: "en",
  });
  const specs = [
    ["ravi", "Ravi Kumar", 0, "Plumber", 42, "Rajajinagar", "tap", "sink"],
    ["imran", "Imran Ali", 1, "Electrician", 28, "Malleshwaram", "fan", "switch"],
    ["suresh", "Suresh Rao", 2, "Carpenter", 18, "Basaveshwaranagar", "shelf"],
    ["kiran", "Kiran Raj", 3, "Plumber", 12, "Malleshwaram", "bath", "tap"],
    ["manoj", "Manoj S", null, "Plumber", 7, "Vijayanagar", "sink", "bath"],
  ];
  for (const [id, name, avatar, trade, n, area, ...photos] of specs) {
    const w = {
      id,
      name,
      avatar,
      area,
      trades: [trade],
      photos: photos.map((f) => "/" + f + "_t.jpg"),
      langs: id === "imran" ? ["hi", "en"] : ["kn", "en"],
      lang: "en",
      years: 6,
      optIn: true,
      created: now - day * (n * 12 + 26),
      last: now - n * 60000,
    };
    s.workers.push(w);
    for (let i = 0; i < n; i++) {
      const closed = now - day * (i * 8 + specs.findIndex((x) => x[0] === id) + 0.1);
      s.jobs.push({
        id: id + i,
        worker: id,
        family: i === 0 && id !== "manoj" && id !== "kiran" ? "demo" : "sample" + i,
        trade,
        ...problem(trade === "Plumber" ? "leak" : trade === "Electrician" ? "fan" : "shelf"),
        area: i % 3 ? "Rajajinagar" : area,
        status: "confirmed",
        created: closed - 3600000,
        offered: closed - 3600000,
        accepted: closed - 3420000,
        closed,
        photo: w.photos[i % photos.length],
        publish: true,
        rating: i % 6 ? 5 : 4,
        amount: [250, 300, 350, 400][i % 4],
        events: [],
      });
    }
  }
  return s;
}

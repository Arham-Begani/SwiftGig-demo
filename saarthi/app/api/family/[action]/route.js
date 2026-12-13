import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { transaction, sandbox } from "../../../../lib/store.mjs";
import { book, home, change, hash, requireThat, tick } from "../../../../lib/jobs.mjs";
import { metrics, day, areas, langs, matches, active, estimate } from "../../../../lib/common.mjs";
import { understand, compress, problem } from "../../../../lib/ai.mjs";

export async function POST(request, { params }) {
  try {
    const { action } = await params;
    const env = process.env;
    requireThat(
      request.headers.get("x-saarthi") === "1" &&
        (sandbox || (env.PUBLIC_ORIGIN && request.headers.get("origin") === env.PUBLIC_ORIGIN)),
      "unauthorized",
    );
    if (action === "admin") {
      requireThat(
        sandbox ||
          (env.ADMIN_TOKEN?.length >= 32 &&
            request.headers.get("authorization") === "Bearer " + env.ADMIN_TOKEN),
        "unauthorized",
      );
      const { area, trade } = await request.json();
      return NextResponse.json(await transaction((s) => ({ ...metrics(s, area, trade), sandbox })));
    }
    if (action === "login") {
      const token = randomUUID(),
        { code } = await request.json();
      await transaction((s) => {
        const session = s.sessions.find(
          (x) => x.id === hash(code) && x.login && x.expires > Date.now(),
        );
        requireThat(session, "login");
        Object.assign(session, { id: hash(token), login: false, expires: Date.now() + 30 * day });
      });
      const res = NextResponse.json({ ok: true });
      res.cookies.set("family", token, {
        httpOnly: true,
        sameSite: "strict",
        secure: true,
        path: "/",
        maxAge: 30 * 86400,
      });
      return res;
    }
    const id = hash(request.cookies.get("family")?.value || "");
    const authorize = (s) => {
      const session = s.sessions.find((x) => x.id === id && !x.login && x.expires > Date.now());
      const f = s.families.find((f) => f.id === (sandbox ? "demo" : session?.family));
      requireThat(f, "login");
      return f;
    };
    const upload = request.headers.get("content-type")?.includes("multipart");
    let ai, media, fields;
    if (upload || action === "analyse") {
      await transaction((s) => !!authorize(s));
      requireThat(Number(request.headers.get("content-length")) <= 6 * 1024 * 1024, "size");
      const form = await request.formData(),
        file = form.get("file");
      fields = Object.fromEntries(form);
      if (file) media = await compress(Buffer.from(await file.arrayBuffer()), file.type.split(";")[0]);
      if (action === "analyse" || file)
        ai = await understand(
          String(form.get("text") || "").slice(0, 350),
          media,
          action === "rate" ? "review" : "problem",
        );
    }
    const d = fields ? fields : await request.json();
    const result = await transaction((s) => {
      const f = authorize(s),
        now = Date.now();
      if (sandbox) tick(s);
      if (ai?.abuse) {
        s.reports.push({ id: randomUUID(), at: now, by: s.chats.find((c) => c.phone === f.phone)?.id });
        return { error: "report" };
      }
      if (media) {
        const owner = s.chats.find((c) => c.phone === f.phone).id;
        s.uploads = [{ id: randomUUID(), ...media, transcript: ai.text, owner }];
      }
      if (action === "analyse") {
        const area = d.area || f.area;
        requireThat(Object.hasOwn(areas, area), "area");
        const details = { ...problem(ai.issue, ai.urgent), area, draftId: randomUUID() };
        f.draft = details;
        return {
          ...details,
          range: estimate(s, area, details.trade, details.issue),
          picks: matches(s, details),
          lang: ai.lang,
        };
      }
      const j = s.jobs.find((j) => j.id === d.id && j.family === f.id);
      if (action === "book") {
        requireThat(f.draft && d.draftId === f.draft.draftId, "retry");
        book(s, f, { ...f.draft, when: d.when, worker: d.worker, address: d.address });
        delete f.draft;
      } else if (action === "cancel") change(s, j, f, "cancelYes");
      else if (action === "rate") {
        const w = s.workers.find((w) => w.id === j?.worker);
        change(s, j, f, "rate", {
          rating: Number(d.rating),
          publish: d.publish === "true",
          comment: ai?.translations?.[w?.lang] || ai?.text,
        });
      } else if (action === "save") {
        requireThat(j?.status === "confirmed");
        if (!f.saved.includes(j.worker)) f.saved.unshift(j.worker);
      } else if (action === "preference") {
        if (Object.hasOwn(langs, d.lang)) {
          f.lang = d.lang;
          const chat = s.chats.find((x) => x.phone === f.phone);
          if (chat) chat.lang = d.lang;
        }
        if (Object.hasOwn(areas, d.area)) f.area = d.area;
      } else if (action === "report")
        s.reports.push({
          id: randomUUID(),
          job: j?.id,
          by: s.chats.find((c) => c.phone === f.phone)?.id,
          at: now,
        });
      else if (action === "simulate" && sandbox) {
        requireThat(j && active(j));
        const worker = s.workers.find((w) => w.id === j.worker);
        const next = {
          requested: "accepted",
          accepted: "travelling",
          travelling: "reached",
          reached: "submitted",
        }[j.status];
        if (next === "submitted") j.photo = worker.photos[0];
        change(s, j, worker, next, { amount: 350 });
      } else requireThat(action === "home");
      const view = home(s, f);
      if (sandbox && view.jobs[0]?.status === "accepted") delete view.jobs[0].phone;
      return { ...view, sandbox };
    });
    return NextResponse.json(result);
  } catch (e) {
    if (!e.client) console.warn("Request failed", e.name);
    const error = e.client ? e.message : "retry";
    return NextResponse.json(
      { error },
      { status: ["login", "unauthorized"].includes(error) ? 401 : 400 },
    );
  }
}

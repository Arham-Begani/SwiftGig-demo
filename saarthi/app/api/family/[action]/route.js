import { principal as getPrincipal, familyView } from "../../../../lib/reads.mjs";
import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { transaction, sandbox, pool } from "../../../../lib/store.mjs";
import { book, home, change, hash, requireThat, tick } from "../../../../lib/jobs.mjs";
import { metrics, areas, langs, trades, matches, active, estimate } from "../../../../lib/common.mjs";
import { understand, compress, problem } from "../../../../lib/ai.mjs";
import {
  parseBody,
  checkOrigin,
  sessionName,
  token,
  openSession,
  cookie,
  session,
  quota,
} from "../../../../lib/security.mjs";

export async function POST(request, { params }) {
  try {
    const { action } = await params;
    checkOrigin(request, sandbox, process.env.PUBLIC_ORIGIN);
    const admin = ["admin", "admin-login", "admin-logout"].includes(action);
    const name = sessionName(admin);
    const id = hash(request.cookies.get(name)?.value || "");
    const limit = async (key, n, period) => {
      if (!sandbox) await quota(pool(), key, n, period);
    };
    if (action === "admin-login" || action === "login") {
      requireThat(!sandbox, "unauthorized");
      await limit(action, admin ? 10 : 120);
      const data = await parseBody(request, action);
      const secret = token();
      await transaction((s) => openSession(s, admin, data, hash(secret), process.env));
      const res = NextResponse.json({ ok: true });
      res.cookies.set(name, secret, cookie(admin));
      return res;
    }
    if (action === "logout" || action === "admin-logout") {
      if (!sandbox)
        await pool().query("DELETE FROM saarthi.records WHERE kind='sessions' AND id=$1", [id]);
      const res = NextResponse.json({ ok: true });
      res.cookies.set(name, "", cookie(admin, true));
      return res;
    }
    requireThat(sandbox || request.cookies.has(name), admin ? "unauthorized" : "login");
    const authorize = (s) => {
      const sess = session(s, id, admin);
      if (admin) {
        requireThat(sandbox || sess, "unauthorized");
        return true;
      }
      const f = s.families.find((f) => f.id === (sandbox ? "demo" : sess?.family));
      requireThat(f, "login");
      return f;
    };
    const principal = sandbox ? "demo" : await getPrincipal(pool(), id, admin);
    await limit("requests:" + principal, 90);
    if (action === "admin") {
      const { area, trade } = await parseBody(request, action);
      requireThat((!area || Object.hasOwn(areas, area)) && (!trade || trades.includes(trade)));
      return NextResponse.json(
        await transaction((s) => {
          authorize(s);
          return { ...metrics(s, area, trade), sandbox };
        }, true),
      );
    }
    if (action === "home" && !sandbox)
      return NextResponse.json({ ...(await familyView(pool(), id)), sandbox });
    if (action === "analyse" || action === "rate") await limit("analysis:" + principal, 12);
    if (action === "book" || action === "report") await limit(action + ":" + principal, 8, 600);
    const d = await parseBody(request, action);
    let media, ai;
    if (d.file) {
      requireThat(action !== "rate" || d.file.type.startsWith("audio/"));
      media = await compress(Buffer.from(await d.file.arrayBuffer()), d.file.type.split(";")[0]);
    }
    if (action === "analyse" || media)
      ai = await understand(d.text || "", media, action === "rate" ? "review" : "problem");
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
        const details = {
          ...problem(ai.issue, ai.urgent),
          area,
          draftId: randomUUID(),
          expires: now + 1800000,
        };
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
        requireThat(f.draft && f.draft.expires > now && d.draftId === f.draft.draftId, "retry");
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
        requireThat(j?.status === "confirmed" && j.worker);
        if (!f.saved.includes(j.worker)) f.saved.unshift(j.worker);
      } else if (action === "preference") {
        if (Object.hasOwn(langs, d.lang)) {
          f.lang = d.lang;
          const chat = s.chats.find((x) => x.phone === f.phone);
          if (chat) chat.lang = d.lang;
        }
        if (Object.hasOwn(areas, d.area) && d.area !== f.area) {
          f.area = d.area;
          delete f.draft;
          delete f.address;
        }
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
    const error = e.client
      ? e.message
      : e instanceof SyntaxError || e instanceof TypeError
        ? "invalid"
        : "unavailable";
    if (!e.client) console.warn("Request failed", e.name);
    const status =
      {
        login: 401,
        unauthorized: 401,
        limited: 429,
        size: 413,
        unavailable: 503,
        stale: 409,
        openJob: 409,
      }[error] || 400;
    return NextResponse.json(
      { error },
      { status, headers: status === 429 ? { "Retry-After": "60" } : {} },
    );
  }
}

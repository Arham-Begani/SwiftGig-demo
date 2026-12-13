import { createHmac, timingSafeEqual, randomUUID } from "node:crypto";
import { trustedMedia, bounded, quota } from "./security.mjs";
import { day } from "./common.mjs";
import { messages } from "./messages.mjs";
import { hash, requireThat, say, tick } from "./jobs.mjs";
import { transaction, getMedia, pool } from "./store.mjs";
import { compress, understand } from "./ai.mjs";
import { receive, localCommand } from "./chat.mjs";

export function signed(raw, signature, secret) {
  if (!secret || !signature) return false;
  const expected = "sha256=" + createHmac("sha256", secret).update(raw).digest("hex");
  return (
    Buffer.byteLength(signature) === expected.length &&
    timingSafeEqual(Buffer.from(signature), Buffer.from(expected))
  );
}
export function enqueue(s, payload, number, now = Date.now()) {
  for (const e of payload.entry || [])
    for (const { value } of e.changes || []) {
      if (!number || value.metadata?.phone_number_id !== number) continue;
      for (const m of value.messages || []) {
        const id = hash(m.id);
        if (s.seen.some((x) => x.id === id)) continue;
        s.seen.push({ id, at: now });
        s.inbox.push({
          id,
          m,
          name: value.contacts?.find((c) => c.wa_id === m.from)?.profile?.name,
          at: now,
          due: now,
          attempt: 0,
        });
      }
    }
}
export async function persistEvents(client, payload, number) {
  const pending = { seen: [], inbox: [] };
  enqueue(pending, payload, number);
  if (!pending.inbox.length) return;
  await client.query("BEGIN");
  try {
    for (const item of pending.inbox) {
      const result = await client.query(
        "INSERT INTO saarthi.records VALUES ('seen',$1,$2) ON CONFLICT DO NOTHING RETURNING id",
        [item.id, JSON.stringify({ id: item.id, at: item.at })],
      );
      if (result.rows.length)
        await client.query("INSERT INTO saarthi.records VALUES ('inbox',$1,$2)", [
          item.id,
          JSON.stringify(item),
        ]);
    }
    await client.query("COMMIT");
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  }
}
const graph = () => "https://graph.facebook.com/" + process.env.WA_VERSION + "/";
async function cloud(url, body) {
  const res = await fetch(url, {
    redirect: "error",
    headers: {
      Authorization: "Bearer " + process.env.WA_TOKEN,
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    ...(body ? { method: "POST", body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error("WhatsApp " + res.status);
  return res;
}
export function payload(to, message) {
  const { buttons, body, lang } = message;
  const base = { messaging_product: "whatsapp", to };
  if (!buttons.length) return { ...base, type: "text", text: { body } };
  const list = buttons.length > 3;
  const action = list
    ? { button: messages.list[lang], sections: [{ rows: buttons }] }
    : { buttons: buttons.map((reply) => ({ type: "reply", reply })) };
  return {
    ...base,
    type: "interactive",
    interactive: { type: list ? "list" : "button", body: { text: body }, action },
  };
}
async function inbound(item) {
  const { m, name } = item,
    phone = m.from,
    text = m.text?.body || m.image?.caption || "",
    button = m.interactive?.button_reply?.id || m.interactive?.list_reply?.id;
  const c = (
    await pool().query("SELECT doc FROM saarthi.records WHERE kind='chats' AND doc->>'phone'=$1", [
      phone,
    ])
  ).rows[0]?.doc;
  let media,
    ai = {};
  if (c?.optIn && !button) {
    if (m.image || m.audio) {
      requireThat(/^\d{1,40}$/.test((m.image || m.audio).id), "invalid");
      await quota(pool(), "media:" + phone, 12);
      const info = await (await cloud(graph() + (m.image || m.audio).id)).json();
      requireThat(info.file_size <= 5242880, "size");
      const file = await cloud(trustedMedia(info.url));
      media = await compress(await bounded(file, 5242880), info.mime_type.split(";")[0]);
    }
    if (!media && (c.state === "address" || (localCommand(text) && !/^book .+/i.test(text))))
      ai = { text };
    else {
      await quota(pool(), "chat:" + phone, 25);
      ai = await understand(text, media, c.state === "idle" && m.audio ? "review" : c.state);
    }
  }
  await transaction((s) => {
    const live = s.chats.find((x) => x.phone === phone);
    if (!s.inbox.some((x) => x.id === item.id) || (c && (!live || c.id !== live.id))) {
      s.inbox = s.inbox.filter((x) => x.id !== item.id);
      return;
    }
    let attachment;
    if (media && live?.optIn && !ai.abuse) {
      const id = randomUUID();
      s.uploads = [{ id, ...media, owner: live.id, transcript: ai.text }];
      attachment = { image: !!m.image, audio: !!m.audio, url: "/api/media/" + id };
    }
    receive(s, { phone, name, button, text, media: attachment, ai });
    s.inbox = s.inbox.filter((x) => x.id !== item.id);
  });
}
async function deliver(item) {
  const { message, to } = item;
  const context = await transaction((s) => {
    const c = s.chats.find((c) => c.phone === to),
      job = s.jobs.find((j) => j.id === item.job);
    if (
      message.id === "offer" &&
      (!job ||
        job.status !== "requested" ||
        job.offered + 600000 <= Date.now() ||
        !s.workers.some((w) => w.id === job.worker && w.phone === to))
    )
      return null;
    if (!s.outbox.some((x) => x.id === item.id)) return null;
    if (
      !c?.optIn &&
      !["welcome", "stopped", "deleted", "delete", "language", "report"].includes(message.id)
    )
      return null;
    return { c, job };
  });
  if (!context) return;
  const send = (body) => cloud(graph() + process.env.WA_PHONE_ID + "/messages", body);
  const { c, job } = context;
  if (message.id === "rate" && job?.status !== "submitted") return;
  if (message.id === "assigned" && (!job || job.status !== "accepted")) return;
  if (c && Date.now() - c.last >= day) {
    // Only preapproved localized templates outside the service window.
    const type = ["weekly", "top"].includes(message.id) ? message.id : "resume";
    const template = process.env["WA_TEMPLATE_" + type.toUpperCase()];
    if (!template) throw new Error("Missing template");
    const parts =
      type === "resume" ? [] : [{ type: "body", parameters: [{ type: "text", text: message.body }] }];
    await send({
      messaging_product: "whatsapp",
      to,
      type: "template",
      template: { name: template, language: { code: message.lang }, components: parts },
    });
    return;
  }
  if (message.id === "rate" && job?.photo) {
    const photo = await getMedia(job.photo.split("/").pop());
    const form = new FormData();
    form.append("messaging_product", "whatsapp");
    const { default: sharp } = await import("sharp");
    const jpeg = await sharp(photo.bytes).jpeg({ quality: 78 }).toBuffer();
    form.append("file", new Blob([jpeg], { type: "image/jpeg" }), "work.jpg");
    const res = await fetch(graph() + process.env.WA_PHONE_ID + "/media", {
      method: "POST",
      redirect: "error",
      headers: { Authorization: "Bearer " + process.env.WA_TOKEN },
      body: form,
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) throw new Error("Media upload");
    await send({
      messaging_product: "whatsapp",
      to,
      type: "image",
      image: { id: (await res.json()).id },
    });
  }
  await send(payload(to, message));
}
let lastSweep = 0,
  lastTick = 0;
export async function takeNext(client, now = Date.now()) {
  const { rows } = await client.query(
    `WITH next AS (
 SELECT kind,id FROM saarthi.records WHERE kind IN ('inbox','outbox') AND (doc->>'due')::bigint<=$1
 ORDER BY (doc->>'due')::bigint,kind,id LIMIT 1 FOR UPDATE SKIP LOCKED)
 UPDATE saarthi.records r SET doc=jsonb_set(r.doc,'{due}',to_jsonb($2::bigint))
 FROM next WHERE r.kind=next.kind AND r.id=next.id RETURNING r.kind,r.doc`,
    [now, now + 120000],
  );
  if (rows.length) return { q: rows[0].kind, item: rows[0].doc };
}
export async function cycle() {
  if (Date.now() - lastTick >= 10000) {
    const sweep = Date.now() - lastSweep > 3600000;
    await transaction((s) => {
      tick(s);
      s.sweep = sweep;
    });
    lastTick = Date.now();
    if (sweep) lastSweep = lastTick;
  }
  const next = await takeNext(pool());
  if (!next) return false;
  const { q, item } = next;
  try {
    if (q === "inbox") await inbound(item);
    else {
      await deliver(item);
      await pool().query("DELETE FROM saarthi.records WHERE kind='outbox' AND id=$1", [item.id]);
    }
  } catch (e) {
    console.warn("Queue delivery failed", q, e.client ? e.message : e.name);
    await transaction((s) => {
      const x = s[q].find((x) => x.id === item.id);
      if (!x) return;
      if (++x.attempt >= 4 || e.client) {
        s[q] = s[q].filter((y) => y.id !== x.id);
        if (q === "inbox")
          say(
            s,
            s.chats.find((c) => c.phone === x.m.from),
            "retry",
          );
        s.reports.push({ id: randomUUID(), at: Date.now(), queue: q });
      } else x.due = Date.now() + 1000 * 2 ** x.attempt;
    });
  }
  return true;
}

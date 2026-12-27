import { t } from "../../i18n";
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { doc } from "firebase/firestore";
import { ArrowLeft, ArrowUp, ImagePlus, Loader2 } from "lucide-react";
import { db } from "../../lib/firebase";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { useConversations, useMessages } from "../../lib/queries";
import { useLiveDoc } from "../../lib/hooks";
import { isUnread, markConversationRead, sendMessage, uploadImage } from "../../lib/api";
import { clockTime, dayLabel, timeAgo, toDate } from "../../lib/format";
import { Avatar, Empty, Input, PlaceholderRows, Sheet, Spinner, cx } from "../../components/ui";

function other(conv, uid) {
  const iAmCustomer = conv.employerId === uid;
  return {
    uid: iAmCustomer ? conv.workerId : conv.employerId,
    name: (iAmCustomer ? conv.workerName : conv.employerName) || (iAmCustomer ? t("Worker") : t("Customer")),
    photo: iAmCustomer ? conv.workerPhoto : conv.employerPhoto,
    role: iAmCustomer ? "worker" : "customer",
  };
}

export default function Messages() {
  const { conversationId } = useParams();
  const { me } = useAuth();
  const conversations = useConversations(me.uid);
  const [q, setQ] = useState("");

  const list = useMemo(() => {
    const words = q.trim().toLowerCase();
    return conversations.data.filter((c) => !words || other(c, me.uid).name.toLowerCase().includes(words) || (c.jobTitle || "").toLowerCase().includes(words));
  }, [conversations.data, q, me.uid]);

  return (
    <div className={cx("flex lg:h-dvh", conversationId && "h-dvh")}>
      {/* List */}
      <aside className={cx("w-full shrink-0 flex-col border-line lg:flex lg:w-[360px] lg:border-r", conversationId ? "hidden" : "flex")}>
        <div className="px-4 pb-4 pt-6 sm:px-6 lg:pt-8">
          <h1 className="mb-4 font-display text-[40px]">{t("Messages")}</h1>
          {conversations.data.length > 4 && <Input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("Search by name or job")} aria-label={t("Search conversations")} />}
        </div>
        <div className="flex-1 border-t border-line lg:overflow-y-auto">
          {conversations.loading ? (
            <div className="px-4"><PlaceholderRows /></div>
          ) : list.length ? (
            list.map((c) => {
              const o = other(c, me.uid);
              const unread = isUnread(c, me.uid);
              return (
                <Link
                  key={c.id}
                  to={`/messages/${c.id}`}
                  className={cx("flex items-center gap-3 border-b border-line px-4 py-3.5 transition-colors sm:px-6", conversationId === c.id ? "bg-sunken" : "hover:bg-hover")}
                >
                  <Avatar src={o.photo} name={o.name} size={44} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <p className={cx("truncate", unread ? "font-semibold" : "font-medium")}>{o.name}</p>
                      <span className={cx("shrink-0 text-[13px]", unread ? "font-medium text-accent" : "text-muted")}>{timeAgo(c.lastMessageTime || c.updatedAt)}</span>
                    </div>
                    {c.jobTitle && <p className="truncate text-[13px] text-muted">{c.jobTitle}</p>}
                    <p className={cx("truncate text-sm", unread ? "font-medium text-ink" : "text-ink-2")}>
                      {c.lastSenderId === me.uid ? t("You: ") : ""}
                      {c.lastMessage || t("No messages yet")}
                    </p>
                  </div>
                  {unread && <span className="size-2 shrink-0 rounded-full bg-accent-fill" aria-label={t("Unread")} />}
                </Link>
              );
            })
          ) : (
            <div className="p-4 sm:p-6">
              <Empty
                title={q ? t("No conversations match") : t("No messages yet")}
                body={q ? undefined : me.role === "worker" ? t("When you accept a job, a conversation with the customer starts here.") : t("When a worker accepts your job, you can talk to them here.")}
              />
            </div>
          )}
        </div>
      </aside>

      {/* Thread */}
      <section className={cx("min-w-0 flex-1 flex-col", conversationId ? "flex" : "hidden lg:flex")}>
        {conversationId ? (
          <Thread key={conversationId} conversationId={conversationId} me={me} />
        ) : (
          <div className="flex flex-1 items-center justify-center p-8 text-muted">{t("Choose a conversation.")}</div>
        )}
      </section>
    </div>
  );
}

function Thread({ conversationId, me }) {
  const navigate = useNavigate();
  const toast = useToast();
  const conv = useLiveDoc(() => doc(db, "conversations", conversationId), [conversationId], `chat-${conversationId}`);
  const messages = useMessages(conv.exists ? conversationId : null);
  const [text, setText] = useState("");
  const [uploading, setUploading] = useState(false);
  const [lightbox, setLightbox] = useState(null);
  const bottom = useRef(null);
  const fileInput = useRef(null);
  const inputRef = useRef(null);

  const lastId = messages.data[messages.data.length - 1]?.id;
  useEffect(() => {
    bottom.current?.scrollIntoView({ block: "end" });
  }, [lastId]);

  useEffect(() => {
    if (conv.data && isUnread(conv.data, me.uid)) markConversationRead(conversationId, me.uid);
  }, [conv.data, conversationId, me.uid]);

  if (conv.loading) return <div className="flex flex-1 items-center justify-center"><Spinner /></div>;
  if (!conv.exists) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center p-8">
        <Empty title={t("This conversation doesn't exist")} action={<Link to="/messages" className="underline underline-offset-4">{t("Back to messages")}</Link>} />
      </div>
    );
  }

  const o = other(conv.data, me.uid);

  // The message shows straight away and goes out when it can, so on a slow connection
  // people can keep typing instead of waiting for each one to arrive.
  const send = async (e) => {
    e?.preventDefault();
    const body = text.trim();
    if (!body) return;
    setText("");
    inputRef.current?.focus();
    try {
      await sendMessage(conversationId, me, { text: body });
    } catch (err) {
      console.error(err);
      setText((now) => now || body);
      toast(t("Message not sent. Try again."), "error");
    }
  };

  const sendPhoto = async (file) => {
    if (!file) return;
    setUploading(true);
    try {
      const url = await uploadImage("chat-attachments", me.uid, file, 1400);
      await sendMessage(conversationId, me, { imageUrl: url });
    } catch (err) {
      console.error(err);
      toast(t("Photo couldn't be sent."), "error");
    } finally {
      setUploading(false);
    }
  };

  // group by day
  let lastDay = "";

  return (
    <>
      <header className="border-b border-line bg-paper">
        <div className="flex items-center gap-3 px-2 py-2.5 lg:px-6">
          <button onClick={() => navigate("/messages")} className="flex size-11 items-center justify-center rounded-lg hover:bg-hover lg:hidden" aria-label={t("All messages")}>
            <ArrowLeft className="size-5" />
          </button>
          <Avatar src={o.photo} name={o.name} size={36} />
          <div className="min-w-0 flex-1">
            {o.role === "worker" ? (
              <Link to={`/workers/${o.uid}`} className="block truncate font-medium hover:underline hover:underline-offset-4">{o.name}</Link>
            ) : (
              <p className="truncate font-medium">{o.name}</p>
            )}
            <p className="truncate text-[13px] text-muted">{o.role === "worker" ? t("Worker") : t("Customer")}</p>
          </div>
        </div>
        {conv.data.jobId && (
          <Link to={`/jobs/${conv.data.jobId}`} className="flex items-center justify-between gap-3 border-t border-line px-4 py-2 text-sm hover:bg-hover lg:px-6">
            <span className="truncate"><span className="text-muted">{t("Job:")} </span>{conv.data.jobTitle || t("View job")}</span>
            <span className="shrink-0 text-muted">{t("View")} →</span>
          </Link>
        )}
      </header>

      <div className="flex-1 overflow-y-auto bg-paper px-3 py-4 lg:px-8">
        {messages.loading ? (
          <div className="flex justify-center py-10"><Spinner /></div>
        ) : messages.data.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted">{t("No messages yet.")}</p>
        ) : (
          <div className="mx-auto max-w-2xl space-y-1">
            {messages.data.map((m, i) => {
              const mine = m.senderId === me.uid;
              const day = dayLabel(m.timestamp) || t("Today");
              const showDay = day !== lastDay;
              lastDay = day;
              const next = messages.data[i + 1];
              const tail = !next || next.senderId !== m.senderId || dayLabel(next.timestamp) !== day;
              if (m.isSystem) {
                return (
                  <Fragment key={m.id}>
                    {showDay && <DayDivider label={day} />}
                    <div className="my-4 flex items-center gap-3" role="note">
                      <span className="h-px flex-1 border-t border-dashed border-line-strong" />
                      <span className="max-w-[75%] text-center font-mono text-[11px] uppercase tracking-wide text-muted">
                        {m.systemKind === "accepted" ? t("{name} accepted the job “{job}”.", { name: m.senderName, job: m.jobTitle }) : m.text}
                      </span>
                      <span className="h-px flex-1 border-t border-dashed border-line-strong" />
                    </div>
                  </Fragment>
                );
              }
              return (
                <Fragment key={m.id}>
                  {showDay && <DayDivider label={day} />}
                  <div className={cx("flex", mine ? "justify-end" : "justify-start", tail ? "mb-2" : "")}>
                    <div
                      className={cx(
                        "max-w-[80%] overflow-hidden text-[15px] leading-snug sm:max-w-[65%]",
                        m.imageUrl ? "rounded-2xl border border-line" : "rounded-[20px] px-3.5 py-2.5",
                        mine ? "bg-ink text-on-ink" : "border border-line bg-surface",
                        tail && !m.imageUrl && (mine ? "rounded-br-md" : "rounded-bl-md")
                      )}
                    >
                      {m.imageUrl ? (
                        <button onClick={() => setLightbox(m.imageUrl)} className="block">
                          <img src={m.imageUrl} alt={t("Shared photo")} className="max-h-72 w-full object-cover" loading="lazy" />
                        </button>
                      ) : null}
                      {m.text ? <p className={cx("whitespace-pre-wrap break-words", m.imageUrl && "px-3.5 py-2")}>{m.text}</p> : null}
                      {tail && (
                        <p className={cx("num mt-0.5 text-right text-[11px]", m.imageUrl && "px-3 pb-1.5", mine && !m.imageUrl ? "text-on-ink/60" : "text-muted")}>
                          {toDate(m.timestamp) ? clockTime(m.timestamp) : t("Sending…")}
                        </p>
                      )}
                    </div>
                  </div>
                </Fragment>
              );
            })}
            <div ref={bottom} />
          </div>
        )}
      </div>

      <form onSubmit={send} className="border-t border-line bg-surface px-3 pt-3 pb-safe-pad lg:px-6">
        <div className="mx-auto flex max-w-2xl items-end gap-2">
          <button type="button" onClick={() => fileInput.current?.click()} disabled={uploading} className="flex size-11 shrink-0 items-center justify-center rounded-lg text-muted transition-colors hover:bg-hover hover:text-ink" aria-label={t("Send a photo")}>
            {uploading ? <Loader2 className="size-5 animate-spin" /> : <ImagePlus className="size-5" strokeWidth={1.75} />}
          </button>
          <input ref={fileInput} type="file" accept="image/*" hidden onChange={(e) => { sendPhoto(e.target.files?.[0]); e.target.value = ""; }} />
          <textarea
            ref={inputRef}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                send();
              }
            }}
            rows={1}
            placeholder={t("Message")}
            aria-label={t("Message")}
            className="max-h-32 min-h-11 flex-1 resize-none rounded-[22px] border border-line-strong bg-surface px-4 py-2.5 text-[16px] leading-snug [field-sizing:content] sm:text-[15px] outline-none placeholder:text-muted focus:border-ink"
          />
          <button type="submit" disabled={!text.trim()} className="flex size-11 shrink-0 items-center justify-center rounded-full bg-ink text-on-ink transition-opacity disabled:opacity-30" aria-label={t("Send")}>
            <ArrowUp className="size-5" />
          </button>
        </div>
      </form>

      <Sheet open={!!lightbox} onClose={() => setLightbox(null)} wide title={t("Photo")}>
        {lightbox && <img src={lightbox} alt="" className="w-full rounded-lg" />}
      </Sheet>
    </>
  );
}

function DayDivider({ label }) {
  return (
    <div className="flex justify-center py-3">
      <span className="text-[12px] font-medium text-muted">{label}</span>
    </div>
  );
}

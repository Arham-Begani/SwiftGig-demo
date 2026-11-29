/* eslint-disable react-refresh/only-export-components */
import { useEffect, useState, useSyncExternalStore } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Check, Copy, Flag, ImageOff, MoreHorizontal, Share2, Star, ThumbsUp, Trash2, WifiOff } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { deletePost, ensureConversation, reportPost, setRespect } from "../lib/api";
import { getService, serviceLabel } from "../lib/constants";
import { timeAgo } from "../lib/format";
import { t, tn } from "../i18n";
import { Avatar, Button, Sheet, cx } from "./ui";
import { docketNo } from "./brand";
import { WhatsAppMark } from "./contact";

/* ---------------------------------------------------------------------------
 * Network awareness: data saver + offline.
 * ------------------------------------------------------------------------ */

const SAVER_KEY = "sg-datasaver";
function slowConnection() {
  const c = typeof navigator !== "undefined" ? navigator.connection : null;
  return !!c && (c.saveData || /(^|-)2g$/.test(c.effectiveType || ""));
}
let saverListeners = new Set();
function readSaver() {
  try {
    const v = localStorage.getItem(SAVER_KEY);
    if (v === "on") return true;
    if (v === "off") return false;
  } catch {
    /* storage unavailable */
  }
  return slowConnection();
}

/** Data saver: photos load only when tapped. On by default on 2G / "save data" connections. */
export function useDataSaver() {
  const on = useSyncExternalStore(
    (cb) => {
      saverListeners.add(cb);
      return () => saverListeners.delete(cb);
    },
    readSaver
  );
  const set = (v) => {
    try {
      localStorage.setItem(SAVER_KEY, v ? "on" : "off");
    } catch {
      /* storage unavailable */
    }
    saverListeners.forEach((l) => l());
  };
  return [on, set];
}

export function useOnline() {
  return useSyncExternalStore(
    (cb) => {
      window.addEventListener("online", cb);
      window.addEventListener("offline", cb);
      return () => {
        window.removeEventListener("online", cb);
        window.removeEventListener("offline", cb);
      };
    },
    () => navigator.onLine
  );
}

export function OfflineBanner() {
  const online = useOnline();
  if (online) return null;
  return (
    <div role="status" className="mb-4 flex items-center gap-2.5 rounded-2xl bg-warn-wash px-4 py-3 text-sm text-ink">
      <WifiOff className="size-4 shrink-0 text-warn" />
      {t("You're offline. Showing what was saved on this phone.")}
    </div>
  );
}

/* ---------------------------------------------------------------------------
 * Photos
 * ------------------------------------------------------------------------ */

/** Feed photo: small thumbnail, fixed box (no layout jumps), tap-to-load in data saver. */
export function PostPhoto({ post, onOpen, className }) {
  const [saver] = useDataSaver();
  const [revealed, setRevealed] = useState(false);
  const [failed, setFailed] = useState(false);
  const ratio = Math.min(1.6, Math.max(0.8, post.ratio || 1));
  const show = (!saver || revealed) && !failed;
  return (
    <div className={cx("relative w-full overflow-hidden bg-sunken", className)} style={{ aspectRatio: String(ratio) }}>
      {show ? (
        <button type="button" onClick={onOpen} className="block size-full" aria-label={t("Open photo")}>
          <img
            src={post.thumb}
            alt={post.caption || t("Work by {name}", { name: post.workerName || t("a worker") })}
            loading="lazy"
            decoding="async"
            width={post.width || undefined}
            height={post.height || undefined}
            onError={() => setFailed(true)}
            className="size-full object-cover"
          />
        </button>
      ) : (
        <button
          type="button"
          onClick={() => (failed ? setFailed(false) : setRevealed(true))}
          className="flex size-full flex-col items-center justify-center gap-2 text-sm text-muted"
        >
          {failed ? <ImageOff className="size-6" strokeWidth={1.5} /> : <TradeGlyph trade={post.trade} />}
          <span className="rounded-full border border-line-strong bg-surface px-3.5 py-1.5 font-medium text-ink shadow-card">
            {failed ? t("Photo didn't load. Tap to retry") : t("Tap to show photo")}
          </span>
        </button>
      )}
      {post.verified && (
        <span className="pointer-events-none absolute bottom-2.5 left-2.5">
          <span className="stamp bg-surface/95 text-[11px] text-good">
            <Check className="size-3" strokeWidth={3} /> {t("Verified job")}
          </span>
        </span>
      )}
    </div>
  );
}

function TradeGlyph({ trade }) {
  const Icon = getService(trade).icon;
  return <Icon className="size-7" strokeWidth={1.5} />;
}

/** Full-size photo and details, opened from a card or the work wall. */
export function PostViewer({ post, onClose }) {
  return (
    <Sheet open={!!post} onClose={onClose} title={post ? serviceLabel(post.trade) : ""} wide>
      {post && (
        <>
          <img src={post.full} alt={post.caption || ""} decoding="async" className="w-full rounded-2xl bg-sunken" style={{ aspectRatio: post.ratio ? String(post.ratio) : undefined }} />
          {post.verified && (
            <p className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-good">
              <Check className="size-4" strokeWidth={3} />
              {post.jobRating ? t("Verified job · rated {stars} out of 5 by the customer", { stars: post.jobRating }) : t("Verified job done on Saarthi")}
            </p>
          )}
          {post.caption && <p className="mt-2 whitespace-pre-wrap leading-relaxed">{post.caption}</p>}
          <p className="mt-2 text-sm text-muted">
            {[post.area, post.city].filter(Boolean).join(", ")}
            {post.area || post.city ? " · " : ""}
            {timeAgo(post.timestamp)}
          </p>
        </>
      )}
    </Sheet>
  );
}

/* ---------------------------------------------------------------------------
 * Respect
 * ------------------------------------------------------------------------ */

export function RespectButton({ post, on, onChange, compact }) {
  const { me } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const mine = me?.uid === post.workerId;
  const click = async () => {
    if (!me) return navigate("/login");
    if (mine || busy) return;
    setBusy(true);
    onChange(!on); // optimistic
    try {
      await setRespect(post, me, !on);
    } catch (e) {
      console.error(e);
      onChange(on);
      toast(t("That didn't work. Check your connection and try again."), "error");
    } finally {
      setBusy(false);
    }
  };
  return (
    <button
      type="button"
      onClick={click}
      disabled={mine}
      aria-pressed={on}
      title={mine ? t("Respect from others shows here") : undefined}
      className={cx(
        "inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-[14px] font-medium transition-[background-color,border-color,color,transform] active:scale-95 disabled:cursor-default disabled:active:scale-100",
        on ? "border-accent/30 bg-accent-wash text-accent" : "border-line text-ink-2 hover:border-ink/30 hover:bg-hover",
        mine && "hover:border-line hover:bg-transparent"
      )}
    >
      <ThumbsUp className={cx("size-4", on && "fill-current")} strokeWidth={1.9} />
      <span className="num">{post.respectCount > 0 ? post.respectCount : ""}</span>
      {!compact && <span>{t("Respect")}</span>}
    </button>
  );
}

/* ---------------------------------------------------------------------------
 * Feed card
 * ------------------------------------------------------------------------ */

export function PostCard({ post, respected, onRespected, onDeleted, onOpen }) {
  const { me } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [menu, setMenu] = useState(false);
  const [starting, setStarting] = useState(false);
  const mine = me?.uid === post.workerId;
  const canHire = me && !mine && me.role !== "worker";

  const message = async () => {
    setStarting(true);
    try {
      const id = await ensureConversation(me, { uid: post.workerId, name: post.workerName, photo: post.workerPhoto });
      navigate(`/messages/${id}`);
    } catch (e) {
      console.error(e);
      toast(t("Couldn't open a conversation. Try again."), "error");
      setStarting(false);
    }
  };

  return (
    <article className="overflow-hidden rounded-3xl border border-line bg-surface shadow-card">
      <header className="flex items-center gap-3 px-4 pb-3 pt-4">
        <Link to={`/workers/${post.workerId}`} className="shrink-0">
          <Avatar src={post.workerPhoto} name={post.workerName} size={42} className="!rounded-xl" />
        </Link>
        <div className="min-w-0 flex-1">
          <Link to={`/workers/${post.workerId}`} className="block truncate text-[15px] font-semibold hover:underline hover:underline-offset-4">
            {post.workerName || t("Worker")}
          </Link>
          <p className="truncate text-[13px] text-muted">
            {serviceLabel(post.trade)}
            {post.area || post.city ? ` · ${post.area || post.city}` : ""} · {timeAgo(post.timestamp)}
          </p>
        </div>
        <span className="hidden rounded-full bg-sunken px-2.5 py-1 font-mono text-[11px] text-muted sm:inline">SA-{docketNo(post.workerId)}</span>
        {me && (
          <button type="button" onClick={() => setMenu(true)} className="-mr-1.5 inline-flex size-9 items-center justify-center rounded-full text-muted hover:bg-hover hover:text-ink" aria-label={t("More")}>
            <MoreHorizontal className="size-5" />
          </button>
        )}
      </header>

      <div className="px-3">
        <PostPhoto post={post} onOpen={() => onOpen(post)} className="rounded-2xl" />
      </div>

      {(post.caption || (post.verified && post.jobRating)) && (
        <div className="px-4 pt-3">
          {post.caption && <p className="whitespace-pre-wrap text-[15px] leading-relaxed">{post.caption}</p>}
          {post.verified && post.jobRating ? (
            <p className="mt-1.5 inline-flex items-center gap-1.5 text-[13px] text-muted">
              <span className="inline-flex items-center gap-0.5 text-accent-fill" aria-hidden="true">
                {Array.from({ length: Number(post.jobRating) || 0 }, (_, i) => (
                  <Star key={i} className="size-3 fill-current" strokeWidth={0} />
                ))}
              </span>
              {t("Customer rated this job {stars} out of 5", { stars: post.jobRating })}
            </p>
          ) : null}
        </div>
      )}

      <footer className="flex flex-wrap items-center gap-2 px-4 pb-4 pt-3">
        <RespectButton post={post} on={respected} onChange={(v) => onRespected(post.id, v)} />
        <ShareButton workerId={post.workerId} name={post.workerName} />
        {canHire && (
          <div className="ml-auto flex items-center gap-2">
            <Button variant="secondary" size="sm" loading={starting} onClick={message} className="!h-9 !rounded-full !px-3.5">
              {t("Message")}
            </Button>
            <Link
              to={`/post?worker=${post.workerId}&service=${encodeURIComponent(getService(post.trade).id)}`}
              className="inline-flex h-9 items-center rounded-full bg-ink px-4 text-[14px] font-medium text-on-ink shadow-card transition-colors hover:bg-ink/88"
            >
              {t("Hire")}
            </Link>
          </div>
        )}
      </footer>

      <PostMenu open={menu} onClose={() => setMenu(false)} post={post} mine={mine} onDeleted={onDeleted} />
    </article>
  );
}

function PostMenu({ open, onClose, post, mine, onDeleted }) {
  const { me } = useAuth();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [reporting, setReporting] = useState(false);
  const reasons = [t("Not real work / misleading"), t("Not safe or offensive"), t("Someone else's photo"), t("Spam")];

  const remove = async () => {
    setBusy(true);
    try {
      await deletePost(post.id);
      toast(t("Post removed."));
      onDeleted?.(post.id);
      onClose();
    } catch (e) {
      console.error(e);
      toast(t("That didn't work. Check your connection and try again."), "error");
    } finally {
      setBusy(false);
    }
  };
  const report = async (reason) => {
    setBusy(true);
    try {
      await reportPost(post, me, reason);
      toast(t("Thanks. We'll take a look."));
      onClose();
      setReporting(false);
    } catch (e) {
      console.error(e);
      toast(t("That didn't work. Check your connection and try again."), "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet open={open} onClose={() => { setReporting(false); onClose(); }} title={reporting ? t("What's wrong with this post?") : t("Post options")}>
      {reporting ? (
        <div className="space-y-2">
          {reasons.map((r) => (
            <button key={r} disabled={busy} onClick={() => report(r)} className="block w-full rounded-xl border border-line-strong px-4 py-3 text-left hover:bg-hover disabled:opacity-50">
              {r}
            </button>
          ))}
        </div>
      ) : (
        <div className="space-y-2">
          <Link to={`/workers/${post.workerId}`} onClick={onClose} className="block rounded-xl border border-line-strong px-4 py-3 hover:bg-hover">
            {t("View Gig ID")}
          </Link>
          {mine ? (
            <Button variant="danger" className="w-full !justify-start" icon={Trash2} loading={busy} onClick={remove}>
              {t("Delete this post")}
            </Button>
          ) : (
            <Button variant="secondary" className="w-full !justify-start" icon={Flag} onClick={() => setReporting(true)}>
              {t("Report this post")}
            </Button>
          )}
        </div>
      )}
    </Sheet>
  );
}

/* ---------------------------------------------------------------------------
 * Sharing a Gig ID: WhatsApp first (that's how links travel), then the phone's
 * own share sheet, a copyable link, and a QR code to show in person.
 * ------------------------------------------------------------------------ */

// Shared links always use the real domain, even when the app was opened on a vercel.app address.
const PUBLIC_ORIGIN = window.location.hostname.endsWith(".vercel.app") ? "https://saarthi.works" : window.location.origin;
export const gigIdUrl = (uid) => `${PUBLIC_ORIGIN}/id/${uid}`;

export function ShareButton({ workerId, name, label }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex h-9 items-center gap-2 rounded-full border border-line px-3 text-[14px] font-medium text-ink-2 transition-colors hover:border-ink/30 hover:bg-hover"
        aria-label={label || t("Share")}
      >
        <Share2 className="size-4" strokeWidth={1.9} />
        {label && <span>{label}</span>}
      </button>
      <ShareSheet open={open} onClose={() => setOpen(false)} workerId={workerId} name={name} />
    </>
  );
}

export function ShareSheet({ open, onClose, workerId, name, mine }) {
  const toast = useToast();
  const url = gigIdUrl(workerId);
  const text = mine
    ? t("My work, ratings and reviews on Saarthi:")
    : t("{name}'s work, ratings and reviews on Saarthi:", { name: name || t("This worker") });
  const native = typeof navigator !== "undefined" && !!navigator.share;

  return (
    <Sheet open={open} onClose={onClose} title={mine ? t("Share your Gig ID") : t("Share Gig ID")}>
      <div className="space-y-2">
        <a
          href={`https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`}
          target="_blank"
          rel="noopener noreferrer"
          className="flex h-12 items-center justify-center gap-2 rounded-2xl bg-[#1f7a4d] font-medium text-white shadow-card hover:brightness-95"
        >
          <WhatsAppMark className="size-5" />
          {t("Send on WhatsApp")}
        </a>
        {native && (
          <Button
            variant="secondary"
            size="lg"
            className="w-full"
            icon={Share2}
            onClick={() => navigator.share({ title: "Saarthi", text, url }).catch(() => {})}
          >
            {t("More ways to share")}
          </Button>
        )}
        <div className="flex items-center gap-2 rounded-2xl border border-line p-2 pl-4">
          <span className="min-w-0 flex-1 truncate font-mono text-[13px] text-ink-2">{url.replace(/^https?:\/\//, "")}</span>
          <Button variant="secondary" size="sm" icon={Copy} onClick={() => navigator.clipboard?.writeText(url).then(() => toast(t("Link copied.")))}>
            {t("Copy")}
          </Button>
        </div>
      </div>
      <div className="mt-6 text-center">
        <p className="docket-label mb-3">{t("Or let them scan this")}</p>
        <QrCode value={url} />
        <p className="mt-2 text-[13px] text-muted">{t("Anyone can open it — no app or account needed.")}</p>
      </div>
    </Sheet>
  );
}

/** QR code drawn as an SVG. The generator is loaded only when a QR is shown. */
export function QrCode({ value, size = 196 }) {
  const [svg, setSvg] = useState("");
  useEffect(() => {
    let alive = true;
    import("qrcode-generator").then(({ default: qrcode }) => {
      const qr = qrcode(0, "M");
      qr.addData(value);
      qr.make();
      if (alive) setSvg(qr.createSvgTag({ cellSize: 4, margin: 2, scalable: true }));
    });
    return () => {
      alive = false;
    };
  }, [value]);
  return (
    <div
      className="mx-auto rounded-2xl border border-line bg-white p-3 shadow-card [&_svg]:size-full"
      style={{ width: size, height: size }}
      role="img"
      aria-label={t("QR code for {url}", { url: value })}
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}

/* ---------------------------------------------------------------------------
 * Work wall: a worker's posts as a compact grid (thumbnails only).
 * ------------------------------------------------------------------------ */

export function WorkWall({ posts, onOpen, emptyText, action }) {
  const [saver] = useDataSaver();
  if (!posts.length) {
    return (
      <div className="rounded-3xl border border-dashed border-line-strong px-5 py-9 text-center">
        <p className="text-muted">{emptyText}</p>
        {action && <div className="mt-4 flex justify-center">{action}</div>}
      </div>
    );
  }
  return (
    <ul className="grid grid-cols-3 gap-1.5 sm:gap-2">
      {posts.map((p) => (
        <li key={p.id}>
          <button type="button" onClick={() => onOpen(p)} className="relative block aspect-square w-full overflow-hidden rounded-xl bg-sunken transition-transform hover:scale-[0.985]">
            {saver ? (
              <span className="flex size-full items-center justify-center text-muted"><TradeGlyph trade={p.trade} /></span>
            ) : (
              <img src={p.thumb} alt={p.caption || serviceLabel(p.trade)} loading="lazy" decoding="async" className="size-full object-cover" />
            )}
            {p.verified && (
              <span className="absolute right-1 top-1 flex size-5 items-center justify-center rounded-full bg-good text-white" title={t("Verified job")}>
                <Check className="size-3" strokeWidth={3.5} />
              </span>
            )}
          </button>
        </li>
      ))}
    </ul>
  );
}

export function DataSaverToggle() {
  const [on, set] = useDataSaver();
  return (
    <button type="button" onClick={() => set(!on)} aria-pressed={on} className="inline-flex items-center gap-2 text-[13px] text-muted hover:text-ink">
      <span className={cx("relative h-4 w-7 rounded-full transition-colors", on ? "bg-good" : "bg-line-strong")}>
        <span className={cx("absolute top-0.5 size-3 rounded-full bg-white transition-[left]", on ? "left-3.5" : "left-0.5")} />
      </span>
      {t("Data saver")}
    </button>
  );
}

export function respectLabel(n) {
  return tn(n, "{n} respect", "{n} respects");
}

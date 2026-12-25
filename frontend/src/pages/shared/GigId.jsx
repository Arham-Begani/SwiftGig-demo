import { useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Check, Plus, Share2, ShieldCheck } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { useReviews, useUserProfile, useWorkerPosts } from "../../lib/queries";
import { ensureConversation } from "../../lib/api";
import { getService, serviceLabel } from "../../lib/constants";
import { firstName, formatDate, money, toDate } from "../../lib/format";
import { rememberDestination } from "../../lib/redirect";
import { usePageTitle } from "../../lib/title";
import { SURESH_LINK_ID, demoGigId, isDemoWorker } from "../../lib/demo";
import { BackLink, Button, ButtonLink, Empty, Page, Placeholder, Rating, Section, Wordmark } from "../../components/ui";
import { WorkerIdCard, docketNo } from "../../components/brand";
import { PostViewer, ShareSheet, WorkWall } from "../../components/gigworld";
import { LanguageRow } from "../../components/LanguagePicker";
import { t, tn } from "../../i18n";

/**
 * A worker's Gig ID — their portable work identity.
 * `publicView` renders it for visitors without an account (the /id/:uid link).
 */
export default function GigId({ publicView = false }) {
  const { uid } = useParams();
  const { me } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  // The landing page's sample worker isn't in Firestore, so his link shows built-in data.
  const demo = useMemo(() => (isDemoWorker(uid) ? demoGigId() : null), [uid]);
  const liveUid = demo ? null : uid;
  const profile = useUserProfile(liveUid);
  const liveReviews = useReviews(liveUid);
  const livePosts = useWorkerPosts(liveUid);
  const w = demo ? demo.worker : profile.data;
  usePageTitle(w?.name);
  const loading = demo ? false : profile.loading;
  const reviews = demo ? { data: demo.reviews, loading: false } : liveReviews;
  const posts = demo ? { data: demo.posts, loading: false } : livePosts;
  const [viewing, setViewing] = useState(null);
  const [sharing, setSharing] = useState(false);
  const [starting, setStarting] = useState(false);

  const trades = useMemo(() => tradeRecord(w, reviews.data), [w, reviews.data]);
  const wallVerified = posts.data.filter((p) => p.verified).length;
  const respect = demo ? demo.stats.respect : posts.data.reduce((s, p) => s + p.respectCount, 0);
  const postCount = demo ? demo.stats.postCount : posts.data.length;
  const verifiedPosts = demo ? demo.stats.verifiedPhotos : wallVerified;

  const chrome = (body) => (publicView ? <PublicFrame>{body}</PublicFrame> : body);

  if (loading) {
    return chrome(
      <Page size="narrow">
        <Placeholder className="h-56" />
        <Placeholder className="mt-6 h-24" />
      </Page>
    );
  }
  if (!w || w.role !== "worker") {
    return chrome(
      <Page size="narrow">
        {!publicView && <BackLink fallback="/world" className="mb-6" />}
        <Empty title={t("This profile is unavailable")} body={t("The link may be old, or the worker has left Saarthi.")} />
      </Page>
    );
  }

  const isMe = me?.uid === w.uid;
  const first = firstName(w.name);
  const canHire = me && !isMe && me.role !== "worker" && !demo;
  const since = toDate(w.createdAt);

  const message = async () => {
    setStarting(true);
    try {
      const id = await ensureConversation(me, w);
      navigate(`/messages/${id}`);
    } catch (e) {
      console.error(e);
      toast(t("Couldn't open a conversation. Try again."), "error");
      setStarting(false);
    }
  };

  const hireAsVisitor = () => {
    if (demo) {
      // Nobody can hire the sample worker; send visitors to sign up as a customer instead.
      navigate("/signup?role=customer");
      return;
    }
    rememberDestination(`/workers/${w.uid}`);
    navigate("/signup");
  };

  return chrome(
    <Page size="narrow">
      {!publicView && <BackLink fallback="/world" className="mb-6" />}
      <h1 className="sr-only">{t("{name}'s work profile", { name: w.name })}</h1>

      <WorkerIdCard worker={w} />

      {/* What can I do here? */}
      <div className="mt-4 flex flex-wrap gap-2">
        {isMe ? (
          <>
            <Button icon={Share2} onClick={() => setSharing(true)}>{t("Share my profile")}</Button>
            <ButtonLink to="/world/new" variant="secondary" icon={Plus}>{t("Post work")}</ButtonLink>
            <ButtonLink to="/profile" variant="ghost">{t("Edit profile")}</ButtonLink>
          </>
        ) : canHire ? (
          <>
            <ButtonLink className="max-sm:h-12 max-sm:w-full" to={`/post?worker=${w.uid}${w.skills[0] ? `&service=${encodeURIComponent(w.skills[0])}` : ""}`}>
              {t("Ask {name} to do a job", { name: first })}
            </ButtonLink>
            <Button variant="secondary" className="max-sm:flex-1" loading={starting} onClick={message}>{t("Message")}</Button>
            <Button variant="secondary" className="max-sm:flex-1" icon={Share2} onClick={() => setSharing(true)}>{t("Share")}</Button>
          </>
        ) : !me ? (
          <>
            <Button size="lg" onClick={hireAsVisitor}>{t("Hire {name} on Saarthi", { name: first })}</Button>
            <Button size="lg" variant="secondary" icon={Share2} onClick={() => setSharing(true)}>{t("Share")}</Button>
          </>
        ) : (
          <Button variant="secondary" icon={Share2} onClick={() => setSharing(true)}>{t("Share")}</Button>
        )}
      </div>

      {/* Work photos */}
      <Section
        title={t("Work photos")}
        hint={wallVerified ? tn(wallVerified, "{n} photo from a verified Saarthi job", "{n} photos from verified Saarthi jobs") : undefined}
        className="mt-10"
      >
        <WorkWall
          posts={posts.data}
          onOpen={setViewing}
          emptyText={isMe ? t("Post photos of your work. Customers trust what they can see.") : t("{name} hasn't posted photos yet.", { name: first })}
          action={isMe ? <ButtonLink to="/world/new" icon={Plus}>{t("Post your first photo")}</ButtonLink> : null}
        />
      </Section>

      {/* The record */}
      <section className="mt-10">
        <h2 className="font-display text-[28px]">{t("Jobs and reviews")}</h2>
        <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Figure label={t("Jobs done")} value={w.completedGigs} />
          <Figure label={t("Rating")} value={w.totalRatings ? w.rating.toFixed(1) : "—"} sub={w.totalRatings ? tn(w.totalRatings, "{n} review", "{n} reviews") : t("No reviews yet")} />
          <Figure label={t("Likes")} value={respect} sub={tn(postCount, "{n} post", "{n} posts")} />
          <Figure label={t("Verified photos")} value={verifiedPosts} sub={since ? t("Since {date}", { date: formatDate(since, { month: "short", year: "numeric" }) }) : undefined}  />
        </dl>
        <p className="mt-3 flex gap-2 rounded-2xl bg-good-wash px-4 py-3 text-[13px] text-ink-2">
          <ShieldCheck className="mt-0.5 size-4 shrink-0 text-good" />
          {t("Only customers can confirm finished jobs and give ratings.")}
        </p>
      </section>

      {/* Trades */}
      {trades.length > 0 && (
        <Section title={t("Trades")} className="mt-10">
          <ul className="divide-y divide-line rounded-2xl border border-line bg-surface px-4 shadow-card">
            {trades.map((tr) => (
              <li key={tr.id} className="flex items-baseline gap-2 py-3">
                <span className="text-[15px]">{serviceLabel(tr.id)}</span>
                <span className="mb-1 flex-1 border-b border-dotted border-line-strong" aria-hidden="true" />
                <span className="font-mono text-[13px] text-ink-2">
                  {tr.count ? `${tn(tr.count, "{n} job", "{n} jobs")} · ${tr.avg.toFixed(1)}★` : t("Listed skill")}
                </span>
              </li>
            ))}
          </ul>
          {w.rate ? <p className="mt-2 text-sm text-muted">{t("Usual rate: {rate} an hour", { rate: money(w.rate) })}</p> : null}
        </Section>
      )}

      {/* Work history */}
      <Section title={t("Past work")} className="mt-10">
        {reviews.loading ? (
          <Placeholder className="h-20" />
        ) : reviews.data.length ? (
          <ol className="divide-y divide-line rounded-2xl border border-line bg-surface px-4 shadow-card">
            {reviews.data.map((r) => (
              <li key={r.id} className="grid grid-cols-[64px_1fr] gap-x-3 py-4">
                <span className="pt-0.5 font-mono text-[12px] text-muted">{formatDate(r.createdAt, { day: "2-digit", month: "short" })}<br />{toDate(r.createdAt)?.getFullYear()}</span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                    <p className="font-medium">{r.jobTitle || (r.service ? serviceLabel(r.service) : t("Job"))}</p>
                    <Rating value={r.rating} />
                  </div>
                  <p className="text-[13px] text-muted">
                    {r.service ? `${serviceLabel(r.service)} · ` : ""}
                    {t("for {name}", { name: firstName(r.employerName) || t("a customer") })}
                  </p>
                  {r.comment && <p className="mt-1.5 leading-relaxed text-ink-2">“{r.comment}”</p>}
                </div>
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-muted">{t("No finished jobs on Saarthi yet. Every job a customer confirms is added here.")}</p>
        )}
      </Section>

      {w.bio && (
        <Section title={t("About {name}", { name: first })} className="mt-10">
          <p className="whitespace-pre-wrap rounded-2xl border border-line bg-surface p-4 leading-relaxed text-ink-2 shadow-card">{w.bio}</p>
          {w.city && <p className="mt-2 text-sm text-muted">{t("Works in and around {city}", { city: w.city })}</p>}
        </Section>
      )}

      <footer className="mt-12 rounded-3xl border border-line bg-surface p-5 text-[13px] text-muted shadow-card">
        <p className="flex items-center gap-1.5 font-medium text-ink">
          <Check className="size-4 text-good" strokeWidth={3} />
          {t("Saarthi")} <span className="font-mono">SA-{docketNo(w.uid)}</span>
        </p>
        <p className="mt-1">{t("Anyone with this link can see the work photos and reviews. No app needed.")}</p>
      </footer>

      <PostViewer post={viewing} onClose={() => setViewing(null)} />
      <ShareSheet open={sharing} onClose={() => setSharing(false)} workerId={demo ? SURESH_LINK_ID : w.uid} name={w.name} mine={isMe} />
    </Page>
  );
}

function Figure({ label, value, sub, className = "" }) {
  return (
    <div className={`rounded-2xl border border-line bg-surface px-4 py-3.5 shadow-card ${className}`}>
      <dt className="docket-label">{label}</dt>
      <dd className="mt-1.5 font-display text-[34px] leading-none">{value}</dd>
      {sub && <dd className="mt-1 text-[13px] text-muted">{sub}</dd>}
    </div>
  );
}

/** Jobs and average rating per trade, from reviews; listed skills without jobs come last. */
function tradeRecord(w, reviews) {
  if (!w) return [];
  const map = new Map();
  for (const r of reviews) {
    if (!r.service) continue; // older reviews didn't record the trade
    const id = getService(r.service).id;
    const cur = map.get(id) || { id, count: 0, sum: 0 };
    cur.count += 1;
    cur.sum += Number(r.rating) || 0;
    map.set(id, cur);
  }
  for (const s of w.skills) {
    const id = getService(s).id;
    if (!map.has(id)) map.set(id, { id, count: 0, sum: 0 });
  }
  return [...map.values()].map((x) => ({ ...x, avg: x.count ? x.sum / x.count : 0 })).sort((a, b) => b.count - a.count);
}

/** Minimal frame for visitors who aren't signed in. */
function PublicFrame({ children }) {
  return (
    <div className="min-h-dvh">
      <header className="border-b border-line bg-paper">
        <div className="mx-auto flex max-w-[720px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link to="/" aria-label="Saarthi">
            <Wordmark />
          </Link>
          <div className="flex items-center gap-2">
            <Link to="/login" className="rounded-full px-3.5 py-2 text-sm hover:bg-hover">{t("Sign in")}</Link>
            <Link to="/signup" className="rounded-full bg-ink px-4 py-2 text-sm font-medium text-on-ink">{t("Join Saarthi")}</Link>
          </div>
        </div>
        <div className="mx-auto max-w-[720px] px-4 pb-2 sm:px-6">
          <LanguageRow />
        </div>
      </header>
      {children}
    </div>
  );
}

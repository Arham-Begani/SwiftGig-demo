import { lazy, Suspense, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Camera, Plus, Sparkles } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useFeed, useMyRespects } from "../../lib/queries";
import { SERVICES, getService, serviceLabel } from "../../lib/constants";
import { formatDate } from "../../lib/format";
import { Avatar, Button, ButtonLink, Chip, Empty, Page, Placeholder, Spinner, Tabs, cx } from "../../components/ui";
import { Stamp } from "../../components/brand";
import { DataSaverToggle, PostCard, PostViewer } from "../../components/gigworld";
import { t } from "../../i18n";

const WorkersDirectory = lazy(() => import("./WorkersDirectory"));

export default function GigWorld() {
  const { me } = useAuth();
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") === "workers" ? "workers" : "work";
  const [trade, setTrade] = useState(params.get("trade") || "");
  const [nearMe, setNearMe] = useState(Boolean(me.city));
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [viewing, setViewing] = useState(null);
  const isWorker = me.role === "worker";

  const feed = useFeed({ trade, cityKey: nearMe ? (me.city || "").trim().toLowerCase() : "" });
  const items = useMemo(() => (verifiedOnly ? feed.items.filter((p) => p.verified) : feed.items), [feed.items, verifiedOnly]);
  const [respected, setRespected] = useMyRespects(me.uid, feed.items.map((p) => p.id));

  const onRespected = (id, on) => {
    setRespected((s) => {
      const n = new Set(s);
      if (on) n.add(id);
      else n.delete(id);
      return n;
    });
    feed.patch(id, (p) => ({ ...p, respectCount: Math.max(0, p.respectCount + (on ? 1 : -1)) }));
  };

  // Trades worth offering as filters: the viewer's own first, then the rest.
  const trades = useMemo(() => {
    const mine = (me.skills || []).map((s) => getService(s).id);
    const rest = SERVICES.filter((s) => s.id !== "Other" && !mine.includes(s.id)).map((s) => s.id);
    return [...new Set([...mine, ...rest])];
  }, [me.skills]);

  const heading =
    tab === "workers" ? (me.city ? t("Workers in {city}", { city: me.city }) : t("Workers near you")) : isWorker ? t("Show your work.") : t("Recent work");
  const filtered = trade || nearMe || verifiedOnly;
  const clear = () => {
    setTrade("");
    setNearMe(false);
    setVerifiedOnly(false);
  };
  const scopeChips = (
    <>
      {me.city && <Chip on={nearMe} className="!px-3" onClick={() => setNearMe((v) => !v)}>{t("In {city}", { city: me.city })}</Chip>}
      <Chip on={verifiedOnly} className="!px-3" onClick={() => setVerifiedOnly((v) => !v)}>{t("Verified only")}</Chip>
    </>
  );

  const tradeChip = (id) => {
    const Icon = id ? getService(id).icon : Sparkles;
    const on = trade === id;
    return (
      <Chip key={id || "all"} on={on} onClick={() => setTrade(on && id ? "" : id)}>
        <Icon className="size-3.5" strokeWidth={1.8} />
        {id ? serviceLabel(id) : t("All work")}
      </Chip>
    );
  };

  return (
    <Page>
      <header className="mb-6">
        <p className="docket-label">
          {t("Work photos")} · {formatDate(new Date(), { day: "numeric", month: "short" })}
          {me.city ? ` · ${me.city}` : ""}
        </p>
        <h1 className="mt-1.5 font-display text-[40px] sm:text-[60px]">{heading}</h1>
        <p className="mt-1.5 hidden max-w-xl text-muted sm:block">
          {t("Real jobs by real workers. A green tick means the job was done and paid for through Saarthi — it can't be faked.")}
        </p>
      </header>

      <Tabs
        value={tab}
        onChange={(v) => setParams(v === "work" ? {} : { tab: v }, { replace: true })}
        className="mb-5 sm:mb-7"
        options={[
          { value: "work", label: t("Work") },
          { value: "workers", label: t("Workers") },
        ]}
      />

      {tab === "workers" ? (
        <Suspense fallback={<div className="flex justify-center py-10"><Spinner /></div>}>
          <WorkersDirectory />
        </Suspense>
      ) : (
        <div className="lg:grid lg:grid-cols-[minmax(0,36rem)_minmax(0,1fr)] lg:gap-10">
          <div className="min-w-0">
            {isWorker && <ShareYourWork me={me} />}

            {/* Phone & tablet filters; on desktop they move to the side rail. */}
            <div className="lg:hidden">
              <div className="scrollbar-none -mx-4 mb-2.5 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0">
                {["", ...trades].map(tradeChip)}
              </div>
              <div className="mb-5 flex flex-wrap items-center gap-2">
                {scopeChips}
                <span className="ml-auto"><DataSaverToggle /></span>
              </div>
            </div>

            {feed.loading ? (
              <div className="space-y-5">
                {[0, 1].map((i) => (
                  <div key={i} className="rounded-3xl border border-line bg-surface p-3 shadow-card">
                    <div className="flex items-center gap-3 p-1 pb-3"><Placeholder className="size-10" /><Placeholder className="h-4 w-40" /></div>
                    <Placeholder className="aspect-[4/3] !rounded-2xl" />
                  </div>
                ))}
              </div>
            ) : feed.error && !feed.items.length ? (
              <Empty title={t("Couldn't load photos")} body={t("Check your connection and try again.")} action={<Button variant="secondary" onClick={feed.refresh}>{t("Try again")}</Button>} />
            ) : items.length ? (
              <div className="space-y-5">
                {items.map((p) => (
                  <PostCard key={p.id} post={p} respected={respected.has(p.id)} onRespected={onRespected} onDeleted={feed.remove} onOpen={setViewing} />
                ))}
              </div>
            ) : (
              <Empty
                title={filtered ? t("Nothing here yet") : t("No photos yet")}
                body={
                  isWorker
                    ? t("Add a photo of your work to your profile.")
                    : filtered
                      ? t("Try fewer filters to see more work.")
                      : t("Workers' photos of their jobs will appear here.")
                }
                action={
                  isWorker ? (
                    <ButtonLink to="/world/new" icon={Plus}>{t("Post your work")}</ButtonLink>
                  ) : filtered ? (
                    <Button variant="secondary" onClick={clear}>{t("Clear filters")}</Button>
                  ) : null
                }
              />
            )}

            {!feed.loading && feed.items.length > 0 && !feed.done && (
              <div className="mt-6 flex justify-center">
                <Button variant="secondary" loading={feed.more} onClick={feed.loadMore} className="!rounded-full">{t("Show more")}</Button>
              </div>
            )}
            {!feed.loading && feed.done && feed.items.length > 4 && <p className="mt-6 text-center text-sm text-muted">{t("You've seen everything for now.")}</p>}
            {!isWorker && (
              <p className="mt-8 text-center text-sm text-muted lg:hidden">
                {t("Like someone's work?")}{" "}
                <Link to="/world?tab=workers" className="text-ink underline decoration-line-strong underline-offset-4">{t("Browse all workers")}</Link>
              </p>
            )}
          </div>

          {/* Desktop side rail */}
          <aside className="hidden lg:block">
            <div className="sticky top-8 space-y-4">
              <RailCard title={t("Show")}>
                <div className="flex flex-wrap gap-2">{scopeChips}</div>
                <div className="mt-4 border-t border-line pt-3.5"><DataSaverToggle /></div>
              </RailCard>
              <RailCard title={t("Trades")}>
                <ul className="-mx-1.5 grid grid-cols-2 gap-0.5">
                  {["", ...trades].map((id) => {
                    const Icon = id ? getService(id).icon : Sparkles;
                    const on = trade === id;
                    return (
                      <li key={id || "all"}>
                        <button
                          type="button"
                          onClick={() => setTrade(id)}
                          aria-pressed={on}
                          className={cx(
                            "flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-[14px] transition-colors",
                            on ? "bg-ink font-medium text-on-ink" : "text-ink-2 hover:bg-hover hover:text-ink"
                          )}
                        >
                          <Icon className={cx("size-4 shrink-0", on ? "" : "text-muted")} strokeWidth={1.8} />
                          <span className="truncate">{id ? serviceLabel(id) : t("All work")}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </RailCard>
              <div className="rounded-3xl border border-line bg-surface p-5 text-[14px] shadow-card">
                <Stamp tone="good" size="sm">✓ {t("Customer confirmed")}</Stamp>
                <p className="mt-3 text-ink-2">{t("Real jobs by real workers. A green tick means the job was done and paid for through Saarthi — it can't be faked.")}</p>
                {!isWorker && (
                  <Link to="/world?tab=workers" className="mt-3 inline-flex items-center gap-1 font-medium underline decoration-line-strong underline-offset-4 hover:decoration-ink">
                    {t("Browse all workers")}
                  </Link>
                )}
              </div>
            </div>
          </aside>
        </div>
      )}

      <PostViewer post={viewing} onClose={() => setViewing(null)} />
    </Page>
  );
}

function RailCard({ title, children }) {
  return (
    <section className="rounded-3xl border border-line bg-surface p-5 shadow-card">
      <p className="docket-label mb-3">{title}</p>
      {children}
    </section>
  );
}

/** A worker's way in: looks like a message box, opens the post composer. */
function ShareYourWork({ me }) {
  return (
    <Link
      to="/world/new"
      className="group mb-5 flex items-center gap-3 rounded-[28px] border border-line bg-surface p-2.5 pl-3 shadow-lift transition-[border-color] hover:border-line-strong"
    >
      <Avatar src={me.photo} name={me.name} size={40} className="!rounded-xl" />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[16px] text-muted group-hover:text-ink-2">{t("What did you finish today?")}</span>
        <span className="block truncate text-[12px] text-muted/80">{t("Saarthi jobs get a verified stamp.")}</span>
      </span>
      <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-ink text-on-ink transition-transform group-active:scale-95">
        <Camera className="size-5" />
      </span>
    </Link>
  );
}

import { lazy, Suspense, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Plus } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useFeed, useMyRespects } from "../../lib/queries";
import { SERVICES, getService, serviceLabel } from "../../lib/constants";
import { formatDate } from "../../lib/format";
import { Button, ButtonLink, Chip, Empty, Page, Placeholder, Spinner, Tabs } from "../../components/ui";
import { DataSaverToggle, OfflineBanner, PostCard, PostViewer } from "../../components/gigworld";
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

  const filtered = trade || nearMe || verifiedOnly;
  const clear = () => {
    setTrade("");
    setNearMe(false);
    setVerifiedOnly(false);
  };
  const scopeChips = (
    <>
      {me.city && <Chip on={nearMe} onClick={() => setNearMe((v) => !v)}>{t("In {city}", { city: me.city })}</Chip>}
      <Chip on={verifiedOnly} onClick={() => setVerifiedOnly((v) => !v)}>{t("Verified only")}</Chip>
    </>
  );

  return (
    <Page>
      <header className="mb-5 sm:mb-6">
        <p className="docket-label">
          {t("Gig World")} · {formatDate(new Date(), { day: "numeric", month: "short" })}
          {me.city ? ` · ${me.city}` : ""}
        </p>
        <div className="mt-1.5 flex items-end justify-between gap-3">
          <h1 className="font-display text-[38px] sm:text-[60px]">{t("Proof of work.")}</h1>
          {isWorker && (
            <ButtonLink to="/world/new" icon={Plus} className="mb-1 shrink-0 sm:h-12 sm:px-5 sm:text-base">
              {t("Post work")}
            </ButtonLink>
          )}
        </div>
        <p className="mt-1.5 hidden max-w-xl text-muted sm:block">
          {t("Real jobs by real workers. A green tick means the job was done and paid for through SwiftGig — it can't be faked.")}
        </p>
      </header>

      <Tabs
        value={tab}
        onChange={(v) => setParams(v === "work" ? {} : { tab: v }, { replace: true })}
        className="mb-4 sm:mb-6"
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
        <div className="lg:grid lg:grid-cols-[minmax(0,36rem)_minmax(0,1fr)] lg:gap-12">
          <div className="min-w-0">
            <OfflineBanner />
            {/* Phone & tablet filters; on desktop they move to the side rail. */}
            <div className="lg:hidden">
              <div className="scrollbar-none -mx-4 mb-2.5 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0">
                <Chip on={!trade} onClick={() => setTrade("")}>{t("All work")}</Chip>
                {trades.map((id) => (
                  <Chip key={id} on={trade === id} onClick={() => setTrade(trade === id ? "" : id)}>
                    {serviceLabel(id)}
                  </Chip>
                ))}
              </div>
              <div className="mb-4 flex flex-wrap items-center gap-2">
                {scopeChips}
                <span className="ml-auto"><DataSaverToggle /></span>
              </div>
            </div>

            {feed.loading ? (
              <div className="-mx-4 space-y-4 sm:mx-0">
                {[0, 1].map((i) => (
                  <div key={i} className="border-y border-line bg-surface sm:rounded-xl sm:border">
                    <div className="flex items-center gap-3 p-4"><Placeholder className="size-10" /><Placeholder className="h-4 w-40" /></div>
                    <Placeholder className="aspect-[4/3] !rounded-none" />
                  </div>
                ))}
              </div>
            ) : feed.error && !feed.items.length ? (
              <Empty title={t("Couldn't load Gig World")} body={t("Check your connection and try again.")} action={<Button variant="secondary" onClick={feed.refresh}>{t("Try again")}</Button>} />
            ) : items.length ? (
              <div className="-mx-4 space-y-4 sm:mx-0">
                {items.map((p) => (
                  <PostCard key={p.id} post={p} respected={respected.has(p.id)} onRespected={onRespected} onDeleted={feed.remove} onOpen={setViewing} />
                ))}
              </div>
            ) : (
              <Empty
                title={filtered ? t("Nothing here yet") : t("Gig World is just getting started")}
                body={
                  isWorker
                    ? t("Post a photo of a job you're proud of. It goes on your Gig ID too.")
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
                <Button variant="secondary" loading={feed.more} onClick={feed.loadMore}>{t("Show more")}</Button>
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
            <div className="sticky top-24 space-y-8">
              <div>
                <p className="docket-label mb-3">{t("Show")}</p>
                <div className="flex flex-wrap gap-2">{scopeChips}</div>
                <div className="mt-4"><DataSaverToggle /></div>
              </div>
              <div>
                <p className="docket-label mb-2">{t("Trades")}</p>
                <ul className="grid grid-cols-2 gap-x-4 border-t border-line">
                  {["", ...trades].map((id) => (
                    <li key={id || "all"}>
                      <button
                        type="button"
                        onClick={() => setTrade(id)}
                        aria-pressed={trade === id}
                        className={`flex w-full items-center gap-2 border-b border-line py-2 text-left text-[14px] ${trade === id ? "font-semibold text-ink" : "text-ink-2 hover:text-ink"}`}
                      >
                        <span className={`h-3.5 w-0.5 rounded-full ${trade === id ? "bg-accent" : "bg-transparent"}`} aria-hidden="true" />
                        {id ? serviceLabel(id) : t("All work")}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="rounded-xl border border-line bg-surface p-4 text-[14px]">
                <p className="stamp mb-2 text-[11px] text-good">✓ {t("Verified job")}</p>
                <p className="text-ink-2">{t("Real jobs by real workers. A green tick means the job was done and paid for through SwiftGig — it can't be faked.")}</p>
                {!isWorker && (
                  <Link to="/world?tab=workers" className="mt-3 inline-block font-medium underline decoration-line-strong underline-offset-4 hover:decoration-ink">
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

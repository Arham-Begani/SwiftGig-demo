import { useMemo } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useCustomerJobs, useWorkers } from "../../lib/queries";
import { formatDate, firstName, sameCity } from "../../lib/format";
import { isExpired } from "../../lib/api";
import { Page, PlaceholderRows, Section } from "../../components/ui";
import { JobBoard, RateCard, Regulars, StatsStrip, WorkOrderComposer, WorkerBadge, employerStats, regularsFrom } from "../../components/employer";
import { t, tn } from "../../i18n";

export default function CustomerHome() {
  const { me } = useAuth();
  const jobs = useCustomerJobs(me.uid);
  const workers = useWorkers();

  const stats = useMemo(() => employerStats(jobs.data), [jobs.data]);
  const regulars = useMemo(() => regularsFrom(jobs.data).slice(0, 4), [jobs.data]);
  const live = jobs.data.filter((j) => ["open", "accepted", "submitted"].includes(j.status) && !isExpired(j));
  const waiting = live.filter((j) => j.status === "submitted").length;

  const nearby = useMemo(
    () =>
      workers.data
        .filter((w) => w.uid !== me.uid)
        .sort(
          (a, b) =>
            Number(sameCity(b.city, me.city)) - Number(sameCity(a.city, me.city)) ||
            Number(b.available) - Number(a.available) ||
            b.rating * Math.log(b.totalRatings + 2) - a.rating * Math.log(a.totalRatings + 2)
        )
        .slice(0, 3),
    [workers.data, me.uid, me.city]
  );

  const headline = jobs.loading
    ? t("Hi {name}.", { name: firstName(me.name) })
    : waiting
      ? tn(waiting, "{n} job is ready to check.", "{n} jobs are ready to check.")
      : live.length
        ? tn(live.length, "{n} job on the board.", "{n} jobs on the board.")
        : t("What do you need done?");

  const nearbyHead = (
    <div className="mb-3 flex items-baseline justify-between gap-4">
      <h2 className="font-display text-[24px]">{me.city ? t("Workers in {city}", { city: me.city }) : t("Workers near you")}</h2>
      <Link to="/world?tab=workers" className="shrink-0 py-1 text-sm text-muted underline decoration-line-strong underline-offset-4 hover:text-ink">{t("See all")}</Link>
    </div>
  );
  const noWorkers = <p className="text-sm text-muted">{t("No workers have joined in your area yet. Post a job anyway — workers are notified as they sign up.")}</p>;

  return (
    <Page size="wide">
      <header className="mb-5 sm:mb-8">
        <p className="docket-label">
          {formatDate(new Date(), { weekday: "short", day: "numeric", month: "short" })}
          {me.city ? ` · ${me.city}` : ""} · {t("Hi {name}", { name: firstName(me.name) })}
        </p>
        <h1 className="mt-2 font-display text-[42px] sm:text-[64px]">{headline}</h1>
      </header>

      <div className="grid gap-x-12 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0">
          <WorkOrderComposer city={me.city} />

          {jobs.data.length > 0 && <StatsStrip stats={stats} className="mt-10 max-sm:hidden" />}

          {jobs.loading ? (
            <div className="mt-10"><PlaceholderRows rows={2} /></div>
          ) : live.length > 0 ? (
            <Section
              title={t("Job board")}
              action={<Link to="/jobs" className="text-sm text-muted underline decoration-line-strong underline-offset-4 hover:text-ink">{t("All jobs")}</Link>}
              className="mt-12"
            >
              <JobBoard jobs={jobs.data} compact />
            </Section>
          ) : jobs.data.length ? (
            <section className="mt-12 flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-dashed border-line-strong px-6 py-6">
              <div>
                <p className="font-display text-[24px]">{t("Your board is clear.")}</p>
                <p className="text-sm text-muted">{t("Nothing waiting on you. Post a job whenever you need a hand.")}</p>
              </div>
              <Link to="/jobs?tab=payments" className="text-sm underline decoration-line-strong underline-offset-4 hover:decoration-ink">{t("See past payments")}</Link>
            </section>
          ) : (
            <HowItWorks />
          )}

          {regulars.length > 0 && (
            <Section title={t("Your regulars")} hint={t("People you've hired before. Book them again in one tap.")} className="mt-12">
              <Regulars people={regulars} />
            </Section>
          )}

          {/* On phones, people come before prices, in a row you can swipe. */}
          <section className="mt-12 lg:hidden">
            {nearbyHead}
            {workers.loading ? (
              <PlaceholderRows rows={2} />
            ) : nearby.length ? (
              <div className="scrollbar-none -mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-2 sm:px-0">
                {nearby.map((w) => <div key={w.uid} className="w-[272px] shrink-0 snap-start sm:w-auto"><WorkerBadge worker={w} /></div>)}
              </div>
            ) : (
              noWorkers
            )}
          </section>

          <div className="mt-12">
            <RateCard city={me.city} />
          </div>
        </div>

        <aside className="hidden min-w-0 lg:block">
          <div className="sticky top-8">
            {nearbyHead}
            {workers.loading ? (
              <PlaceholderRows rows={3} />
            ) : nearby.length ? (
              <div className="space-y-3">{nearby.map((w) => <WorkerBadge key={w.uid} worker={w} />)}</div>
            ) : (
              noWorkers
            )}
          </div>
        </aside>
      </div>
    </Page>
  );
}

function HowItWorks() {
  const steps = [
    [t("Post the job"), t("Say what needs doing, where, and what you'll pay.")],
    [t("A worker takes it"), t("Someone nearby with the right skills accepts and messages you.")],
    [t("Check, pay, rate"), t("Pay the worker directly when it's done, then leave a rating.")],
  ];
  return (
    <section className="mt-12">
      <h2 className="mb-4 font-display text-[26px]">{t("How it works")}</h2>
      <ol className="grid gap-4 sm:grid-cols-3">
        {steps.map(([title, body], i) => (
          <li key={title} className="relative rounded-2xl border border-line bg-surface p-5 pt-6 shadow-card">
            <span className={i % 2 ? "tape tilt-r" : "tape"} aria-hidden="true" />
            <p className="font-mono text-[12px] text-muted">0{i + 1}</p>
            <p className="mt-1 font-display text-[22px]">{title}</p>
            <p className="mt-1 text-[14px] text-ink-2">{body}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

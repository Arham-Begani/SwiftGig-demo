/* eslint-disable react-refresh/only-export-components */
import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { Avatar, Button, Rating, cx } from "./ui";
import { JobDocket } from "./rows";
import { docketNo } from "./brand";
import { SERVICES, getService, guessService, serviceLabel } from "../lib/constants";
import { formatDate, money, toDate } from "../lib/format";
import { earningsOf } from "../lib/match";
import { isExpired, jobWorkerId } from "../lib/api";
import { t, tn } from "../i18n";

/* ---------------------------------------------------------------------------
 * Numbers an employer cares about.
 * ------------------------------------------------------------------------ */
export function employerStats(jobs) {
  const startOfMonth = new Date();
  startOfMonth.setDate(1);
  startOfMonth.setHours(0, 0, 0, 0);
  const done = jobs.filter((j) => j.status === "completed");
  const live = jobs.filter((j) => ["open", "accepted", "submitted"].includes(j.status) && !isExpired(j));
  const spentMonth = done.filter((j) => (toDate(j.completedAt)?.getTime() || 0) >= startOfMonth.getTime()).reduce((s, j) => s + earningsOf(j), 0);
  const spentTotal = done.reduce((s, j) => s + earningsOf(j), 0);
  const hired = new Set(done.map(jobWorkerId).filter(Boolean)).size;
  return { live: live.length, done: done.length, spentMonth, spentTotal, hired };
}

export function StatsStrip({ stats, className }) {
  const items = [
    [t("On the board"), stats.live],
    [t("Jobs done"), stats.done],
    [t("Spent this month"), money(stats.spentMonth)],
    [t("Workers hired"), stats.hired],
  ];
  return (
    <dl className={cx("grid grid-cols-2 border-y border-line sm:grid-cols-4", className)}>
      {items.map(([label, value], i) => (
        <div key={label} className={cx("py-4", i % 2 === 1 && "border-l border-line pl-4", i >= 2 && "border-t border-line sm:border-t-0", i === 2 && "sm:border-l sm:pl-4")}>
          <dt className="docket-label">{label}</dt>
          <dd className="mt-1.5 font-display text-[34px] leading-none">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/* ---------------------------------------------------------------------------
 * Work-order composer: the fastest way to post a job.
 * ------------------------------------------------------------------------ */
const QUICK = ["Plumber", "Electrician", "Cleaner", "Carpenter", "Painter", "Tech"];

export function WorkOrderComposer({ city }) {
  const navigate = useNavigate();
  const [text, setText] = useState("");
  const [service, setService] = useState("");
  const guessed = useMemo(() => guessService(text), [text]);
  const chosen = service || guessed || "";

  const submit = (e) => {
    e.preventDefault();
    const qs = new URLSearchParams();
    if (text.trim()) qs.set("title", text.trim());
    if (chosen) qs.set("service", chosen);
    navigate(`/post${qs.size ? `?${qs}` : ""}`);
  };

  return (
    <form onSubmit={submit} className="relative flex flex-col overflow-hidden rounded-xl border-2 border-ink bg-surface sm:flex-row">
      <div className="min-w-0 flex-1 p-4 sm:p-5">
        <div className="flex items-center justify-between gap-3">
          <p className="docket-label">{t("Work order")}{city ? ` · ${city}` : ""}</p>
          <p className="font-mono text-[11px] text-muted">{t("No.")} ————</p>
        </div>
        <label htmlFor="wo-text" className="sr-only">{t("Describe the job")}</label>
        <input
          id="wo-text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={t("e.g. Kitchen tap is leaking")}
          autoComplete="off"
          className="mt-3 w-full border-b-2 border-dashed border-line-strong bg-transparent pb-2 font-display text-[28px] leading-tight text-ink placeholder:text-muted/45 focus:border-ink focus:outline-none sm:text-[34px]"
        />
        <div className="mt-4 flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-[13px] text-muted">{t("Type of work")}:</span>
          {QUICK.map((id) => {
            const on = chosen === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setService(on && service ? "" : id)}
                aria-pressed={on}
                className={cx("rounded-md border px-2 py-1 text-[13px] transition-colors", on ? "border-ink bg-ink text-on-ink" : "border-line-strong text-ink-2 hover:border-ink")}
              >
                {serviceLabel(id)}
              </button>
            );
          })}
          {chosen && !QUICK.includes(chosen) && <span className="rounded-md border border-ink bg-ink px-2 py-1 text-[13px] text-on-ink">{serviceLabel(chosen)}</span>}
        </div>
      </div>
      <div className="relative flex items-center gap-3 border-t-2 border-dashed border-ink/25 p-4 sm:w-48 sm:flex-col sm:items-stretch sm:justify-center sm:border-l-2 sm:border-t-0 sm:p-5">
        <p className="flex-1 text-[13px] leading-snug text-muted sm:flex-none">{t("Free to post. Pay the worker only when it's done.")}</p>
        <Button type="submit" size="lg" className="shrink-0">
          {t("Post job")} <ArrowRight className="size-4" />
        </Button>
      </div>
    </form>
  );
}

/* ---------------------------------------------------------------------------
 * Job board: dockets taped up in three columns.
 * ------------------------------------------------------------------------ */
const COLUMNS = [
  { key: "submitted", title: "Check & pay", hint: "The worker says it's done", rule: "hazard" },
  { key: "open", title: "Looking for a worker", hint: "Visible to workers nearby", rule: "bg-info" },
  { key: "accepted", title: "In progress", hint: "A worker is on it", rule: "bg-good" },
];

export function JobBoard({ jobs, compact }) {
  const live = jobs.filter((j) => ["open", "accepted", "submitted"].includes(j.status) && !isExpired(j));
  const by = (k) => live.filter((j) => j.status === k);
  return (
    <div className={cx("grid gap-6", compact ? "lg:grid-cols-3" : "md:grid-cols-3")}>
      {COLUMNS.map((col) => {
        const items = by(col.key);
        return (
          <section key={col.key} className={cx(!items.length && "hidden md:block")} aria-label={t(col.title)}>
            <header className="mb-4">
              <div className={cx("mb-2.5 h-1.5 rounded-full", col.rule)} />
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="font-display text-[22px]">{t(col.title)}</h3>
                <span className="font-mono text-[13px] text-muted">{items.length}</span>
              </div>
              <p className="text-[13px] text-muted">{t(col.hint)}</p>
            </header>
            <div className="space-y-6 pt-2">
              {items.length ? (
                items.map((j, i) => (
                  <div key={j.id} className="relative">
                    <span className={cx("tape", i % 2 && "tilt-r")} aria-hidden="true" />
                    <JobDocket job={j} viewer="customer" />
                  </div>
                ))
              ) : (
                <div className="rounded-xl border border-dashed border-line-strong px-4 py-6 text-center text-[13px] text-muted">{t("Nothing here")}</div>
              )}
            </div>
          </section>
        );
      })}
    </div>
  );
}

/* ---------------------------------------------------------------------------
 * Your regulars: people you've hired before, one tap to book again.
 * ------------------------------------------------------------------------ */
export function regularsFrom(jobs) {
  const map = new Map();
  for (const j of jobs.filter((x) => x.status === "completed")) {
    const id = jobWorkerId(j);
    if (!id) continue;
    const prev = map.get(id);
    const at = toDate(j.completedAt)?.getTime() || 0;
    if (!prev) map.set(id, { uid: id, name: j.workerName || t("Worker"), photo: j.workerPhoto, service: j.service, count: 1, lastAt: at, rating: j.rating });
    else map.set(id, { ...prev, count: prev.count + 1, ...(at > prev.lastAt ? { lastAt: at, service: j.service, rating: j.rating } : {}) });
  }
  return [...map.values()].sort((a, b) => b.count - a.count || b.lastAt - a.lastAt);
}

export function Regulars({ people }) {
  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {people.map((p) => (
        <li key={p.uid} className="flex items-center gap-3 rounded-xl border border-line bg-surface p-3">
          <Avatar src={p.photo} name={p.name} size={44} className="!rounded-md" />
          <div className="min-w-0 flex-1">
            <Link to={`/workers/${p.uid}`} className="block truncate font-medium hover:underline hover:underline-offset-4">{p.name}</Link>
            <p className="truncate text-[13px] text-muted">
              {serviceLabel(p.service)} · {tn(p.count, "{n} job together", "{n} jobs together")}
            </p>
          </div>
          <Link
            to={`/post?worker=${p.uid}&service=${encodeURIComponent(getService(p.service).id)}`}
            className="shrink-0 rounded-lg border border-ink px-3 py-1.5 text-[13px] font-medium hover:bg-ink hover:text-on-ink"
          >
            {t("Book again")}
          </Link>
        </li>
      ))}
    </ul>
  );
}

/* ---------------------------------------------------------------------------
 * Rate card: a printed price list, like the one taped inside a hardware shop.
 * ------------------------------------------------------------------------ */
export function RateCard({ city }) {
  return (
    <div className="drop-shadow-[0_0_0.75px_var(--line-strong)]">
      <div className="receipt-edge bg-surface px-5 pt-5 sm:px-6">
        <div className="flex items-baseline justify-between gap-3 border-b-2 border-double border-line-strong pb-3">
          <h2 className="font-display text-[26px]">{t("Rate card")}</h2>
          <span className="font-mono text-[11px] text-muted">{city ? t("Typical in {city}", { city }) : t("Typical prices")}</span>
        </div>
        <ul className="mt-3 grid gap-x-10 sm:grid-cols-2">
          {SERVICES.filter((s) => s.tasks.length).map((s) => (
            <li key={s.id}>
              <Link to={`/post?service=${encodeURIComponent(s.id)}`} className="group flex items-baseline gap-2 py-2">
                <s.icon className="size-4 shrink-0 translate-y-0.5 text-muted transition-colors group-hover:text-accent" strokeWidth={1.7} aria-hidden="true" />
                <span className="shrink-0 text-[15px] group-hover:underline group-hover:underline-offset-4">{t(s.label)}</span>
                <span className="mb-1 min-w-4 flex-1 border-b border-dotted border-line-strong" aria-hidden="true" />
                <span className="shrink-0 font-mono text-[13px] text-ink-2">
                  {t("from {amount}", { amount: money(Math.min(...s.tasks.map(([, price]) => price))) })}
                </span>
              </Link>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-[12px] text-muted">{t("You always set your own budget. Workers see it before they accept.")}</p>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------------------
 * Small worker badge for directories and side rails.
 * ------------------------------------------------------------------------ */
export function WorkerBadge({ worker }) {
  const trades = worker.skills.map((s) => serviceLabel(s));
  return (
    <Link to={`/workers/${worker.uid}`} className="group flex flex-col overflow-hidden rounded-xl border border-line bg-surface transition-colors hover:border-ink">
      <div className="flex h-6 items-center justify-between bg-ink px-3 text-on-ink">
        <span className="font-display text-[13px]">{t("swiftgig worker")}</span>
        <span className="font-mono text-[10px] opacity-75">SG-{docketNo(worker.uid)}</span>
      </div>
      <div className="flex gap-3 p-3.5">
        {worker.photo ? (
          <img src={worker.photo} alt="" className="size-16 shrink-0 rounded-md border border-line object-cover" referrerPolicy="no-referrer" />
        ) : (
          <Avatar name={worker.name} size={64} className="!rounded-md" />
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate font-display text-[22px] group-hover:underline group-hover:decoration-2 group-hover:underline-offset-4">{worker.name}</p>
          <p className="truncate text-[13px] text-ink-2">{trades.slice(0, 2).join(" · ") || t("No trades listed yet")}</p>
          <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
            <Rating value={worker.rating} count={worker.totalRatings} />
            <span className={cx("inline-flex items-center gap-1 text-[12px] font-medium", worker.available ? "text-good" : "text-muted")}>
              <span className={cx("size-1.5 rounded-full", worker.available ? "bg-good" : "bg-line-strong")} />
              {worker.available ? t("Available") : t("Busy")}
            </span>
          </div>
        </div>
      </div>
      <dl className="mt-auto grid grid-cols-3 border-t border-dashed border-line-strong text-center">
        <div className="py-2">
          <dt className="docket-label !text-[10px]">{t("Jobs")}</dt>
          <dd className="font-mono text-[13px]">{worker.completedGigs}</dd>
        </div>
        <div className="border-l border-dashed border-line-strong py-2">
          <dt className="docket-label !text-[10px]">{t("Rate")}</dt>
          <dd className="font-mono text-[13px]">{worker.rate ? `${money(worker.rate)}${t("/hr")}` : "—"}</dd>
        </div>
        <div className="border-l border-dashed border-line-strong py-2">
          <dt className="docket-label !text-[10px]">{t("City")}</dt>
          <dd className="truncate px-1 font-mono text-[13px]">{worker.city || "—"}</dd>
        </div>
      </dl>
    </Link>
  );
}

/* ---------------------------------------------------------------------------
 * Payments ledger: what the employer has paid, with a running total.
 * ------------------------------------------------------------------------ */
export function PaymentsLedger({ jobs }) {
  const done = [...jobs.filter((j) => j.status === "completed")].sort((a, b) => (toDate(a.completedAt)?.getTime() || 0) - (toDate(b.completedAt)?.getTime() || 0));
  let running = 0;
  const rows = done.map((j) => ({ j, total: (running += earningsOf(j)) })).reverse();
  return (
    <div className="-mx-4 border-y border-line bg-surface sm:mx-0 sm:rounded-xl sm:border">
      <div className="grid grid-cols-[52px_1fr_auto] gap-x-3 border-b-2 border-double border-line-strong px-4 py-2.5 sm:grid-cols-[72px_1fr_110px_110px] sm:px-5">
        <span className="docket-label">{t("Date")}</span>
        <span className="docket-label">{t("Job")}</span>
        <span className="docket-label text-right">{t("Paid")}</span>
        <span className="docket-label hidden text-right sm:block">{t("Total")}</span>
      </div>
      <ul className="divide-y divide-dashed divide-line">
        {rows.map(({ j, total }) => (
          <li key={j.id}>
            <Link to={`/jobs/${j.id}`} className="grid grid-cols-[52px_1fr_auto] items-baseline gap-x-3 px-4 py-3 hover:bg-hover sm:grid-cols-[72px_1fr_110px_110px] sm:px-5">
              <span className="font-mono text-[12px] text-muted">{formatDate(j.completedAt, { day: "2-digit", month: "short" }) || "—"}</span>
              <span className="min-w-0">
                <span className="block truncate text-[15px]">{j.jobTitle}</span>
                <span className="block truncate font-mono text-[11px] text-muted">
                  {t("No.")} {docketNo(j.id)} · {j.workerName || t("Worker")}
                  {j.rating ? ` · ${j.rating}★` : ""}
                </span>
              </span>
              <span className="text-right font-mono text-[13px]">
                {money(earningsOf(j))}
                <span className="block text-[11px] text-muted sm:hidden">Σ {money(total)}</span>
              </span>
              <span className="hidden text-right font-mono text-[13px] font-medium sm:block">{money(total)}</span>
            </Link>
          </li>
        ))}
      </ul>
      <div className="flex items-baseline justify-between border-t-2 border-double border-line-strong px-4 py-3 sm:px-5">
        <span className="docket-label">{t("Total paid")}</span>
        <span className="font-display text-[26px]">{money(running)}</span>
      </div>
    </div>
  );
}

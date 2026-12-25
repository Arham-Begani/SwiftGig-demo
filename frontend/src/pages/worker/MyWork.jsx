import { t, tn } from "../../i18n";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useWorkerJobs } from "../../lib/queries";
import { earningsOf, earningsSummary, weeklyEarnings } from "../../lib/match";
import { formatDate, money, toDate } from "../../lib/format";
import { Empty, ButtonLink, Page, PageTitle, PlaceholderRows, Section, Tabs, cx } from "../../components/ui";
import { JobDocket, List, MyJobRow } from "../../components/rows";
import { docketNo } from "../../components/brand";

const byDate = (field) => (a, b) => (toDate(b[field])?.getTime() || 0) - (toDate(a[field])?.getTime() || 0);

export default function MyWork() {
  const { me } = useAuth();
  const mine = useWorkerJobs(me.uid);
  const [picked, setTab] = useState(null);

  const groups = useMemo(() => {
    const active = mine.data.filter((j) => j.status === "accepted" || j.status === "submitted").sort(byDate("acceptedAt"));
    const done = mine.data.filter((j) => j.status === "completed").sort(byDate("completedAt"));
    const cancelled = mine.data.filter((j) => j.status === "cancelled").sort(byDate("cancelledAt"));
    return { active, done, cancelled };
  }, [mine.data]);
  const sum = useMemo(() => earningsSummary(groups.done), [groups.done]);
  const weeks = useMemo(() => weeklyEarnings(groups.done, 8), [groups.done]);
  const tab = picked || (groups.active.length || !groups.done.length ? "active" : "done");
  const pending = groups.active.reduce((s, j) => s + earningsOf(j), 0);

  return (
    <Page>
      <PageTitle title={t("My work")} subtitle={t("Jobs you've taken and what you've earned.")} />

      {/* Work in hand comes first; with nothing in hand, the money does. */}
      <div className="flex flex-col">
      <Section title={t("Earnings")} className={groups.active.length ? "order-2 mt-10 !mb-0" : ""}>
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Figure label={t("This week")} value={money(sum.thisWeek)} />
          <Figure label={t("This month")} value={money(sum.thisMonth)} />
          <Figure label={t("All time")} value={money(sum.total)} sub={tn(sum.count, "{n} job", "{n} jobs")} />
          <Figure label={t("In progress")} value={money(pending)} sub={t("Paid when confirmed")} />
        </dl>
        {weeks.some((w) => w.amount > 0) && (
          <div className="mt-3 rounded-2xl border border-line bg-surface p-5 shadow-card">
            <p className="mb-3 text-sm text-muted">{t("Last 8 weeks")}</p>
            <WeeklyBars weeks={weeks} />
          </div>
        )}
        <p className="mt-6 text-sm text-ink-2">
          {t("Customers pay you directly in cash or by UPI when they confirm the job.")}{" "}
          {me.upiId ? (
            <>{t("They'll see your UPI ID:")} <span className="font-medium text-ink">{me.upiId}</span></>
          ) : (
            <Link to="/profile" className="text-ink underline decoration-line-strong underline-offset-4">{t("Add your UPI ID")}</Link>
          )}
        </p>
      </Section>

      <Section title={t("Jobs")} className="mb-0">
        <Tabs
          value={tab}
          onChange={setTab}
          className="mb-4"
          options={[
            { value: "active", label: t("In progress"), count: groups.active.length },
            { value: "done", label: t("Passbook"), count: groups.done.length },
            { value: "cancelled", label: t("Cancelled"), count: groups.cancelled.length },
          ]}
        />
        {mine.loading ? (
          <PlaceholderRows />
        ) : groups[tab].length ? (
          tab === "done" ? (
            <Passbook jobs={groups.done} />
          ) : tab === "active" ? (
            <div className="space-y-3">{groups.active.map((j) => <JobDocket key={j.id} job={j} viewer="worker" />)}</div>
          ) : (
            <List>{groups[tab].map((j) => <MyJobRow key={j.id} job={j} viewer="worker" />)}</List>
          )
        ) : (
          <Empty
            title={tab === "active" ? t("No jobs in progress") : tab === "done" ? t("No completed jobs yet") : t("No cancelled jobs")}
            body={tab === "active" ? t("Jobs you accept show up here until they're finished.") : undefined}
            action={tab === "active" ? <ButtonLink to="/" variant="secondary">{t("Find a job")}</ButtonLink> : null}
          />
        )}
      </Section>
      </div>
    </Page>
  );
}

function Figure({ label, value, sub, className }) {
  return (
    <div className={cx("rounded-2xl border border-line bg-surface px-4 py-3.5 shadow-card", className)}>
      <dt className="docket-label">{label}</dt>
      <dd className="mt-1.5 font-display text-[34px] leading-none">{value}</dd>
      {sub && <dd className="text-[13px] text-muted">{sub}</dd>}
    </div>
  );
}

const shortDate = (ms) => formatDate(new Date(ms), { day: "numeric", month: "short" });

/** Single series bar chart. Hover/focus a bar for the exact amount. */
function WeeklyBars({ weeks }) {
  const [hover, setHover] = useState(null);
  const max = Math.max(...weeks.map((w) => w.amount), 1);
  const H = 120;
  const label = weeks.map((w) => `${shortDate(w.from)}: ${money(w.amount)}`).join("; ");
  return (
    <div>
      <div className="relative flex items-end gap-[2px] border-b border-line-strong" style={{ height: H }} role="img" aria-label={`${t("Weekly earnings")}. ${label}`}>
        {weeks.map((w, i) => {
          const h = w.amount ? Math.max(3, (w.amount / max) * (H - 22)) : 0;
          const showLabel = hover === i || (hover === null && i === weeks.length - 1 && w.amount > 0);
          return (
            <div
              key={w.from}
              tabIndex={0}
              onMouseEnter={() => setHover(i)}
              onMouseLeave={() => setHover(null)}
              onFocus={() => setHover(i)}
              onBlur={() => setHover(null)}
              className="relative flex h-full flex-1 cursor-default flex-col items-center justify-end outline-none"
            >
              {showLabel && (
                <span className="num absolute whitespace-nowrap text-xs font-medium" style={{ bottom: h + 4 }}>
                  {money(w.amount)}
                  {hover === i && <span className="font-normal text-muted"> · {tn(w.count, "{n} job", "{n} jobs")}</span>}
                </span>
              )}
              <div className={cx("w-full max-w-10 rounded-t-[4px] bg-chart transition-opacity", hover !== null && hover !== i && "opacity-35")} style={{ height: h }} />
            </div>
          );
        })}
      </div>
      <div className="mt-1.5 flex gap-[2px] text-[11px] text-muted">
        {weeks.map((w, i) => (
          <span key={w.from} className={cx("flex min-w-0 flex-1 whitespace-nowrap", i === 0 ? "justify-start" : i === weeks.length - 1 ? "justify-end" : "justify-center")}>
            {i === weeks.length - 1 ? t("This week") : i === 0 || i === 3 ? shortDate(w.from) : ""}
          </span>
        ))}
      </div>
    </div>
  );
}

/** Completed jobs as a passbook: date, job, amount, running balance. */
function Passbook({ jobs }) {
  const oldestFirst = [...jobs].reverse();
  let running = 0;
  const rows = oldestFirst.map((j) => ({ j, balance: (running += earningsOf(j)) })).reverse();
  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-surface shadow-card">
      <div className="grid grid-cols-[52px_1fr_auto] gap-x-3 border-b-2 border-double border-line-strong px-4 py-2.5 sm:grid-cols-[72px_1fr_110px_110px] sm:px-5">
        <span className="docket-label">{t("Date")}</span>
        <span className="docket-label">{t("Job")}</span>
        <span className="docket-label text-right">{t("Earned")}</span>
        <span className="docket-label hidden text-right sm:block">{t("Balance")}</span>
      </div>
      <ul className="divide-y divide-dashed divide-line">
        {rows.map(({ j, balance }) => (
          <li key={j.id}>
            <Link to={`/jobs/${j.id}`} className="grid grid-cols-[52px_1fr_auto] items-baseline gap-x-3 px-4 py-3 hover:bg-hover sm:grid-cols-[72px_1fr_110px_110px] sm:px-5">
              <span className="font-mono text-[12px] text-muted">{formatDate(j.completedAt, { day: "2-digit", month: "short" }) || "—"}</span>
              <span className="min-w-0">
                <span className="block truncate text-[15px]">{j.jobTitle}</span>
                <span className="block truncate font-mono text-[11px] text-muted">{t("No.")} {docketNo(j.id)} · {j.employerName || t("Customer")}{j.rating ? ` · ${j.rating}★` : ""}</span>
              </span>
              <span className="text-right font-mono text-[13px]">
                +{money(earningsOf(j))}
                <span className="block text-[11px] text-muted sm:hidden">= {money(balance)}</span>
              </span>
              <span className="hidden text-right font-mono text-[13px] font-medium sm:block">{money(balance)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

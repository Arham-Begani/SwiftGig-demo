/* eslint-disable react-refresh/only-export-components */
import { Link } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import { Avatar, Rating, StatusText, Tag, cx } from "./ui";
import { PAY_TYPES, serviceLabel } from "../lib/constants";
import { locale, t, tn } from "../i18n";
import { money, timeAgo, titleCase, toDate } from "../lib/format";
import { jobWorkerId } from "../lib/api";
import { Ticket, docketNo } from "./brand";

/** "Needed today", with a strip of hi-vis tape. */
export function UrgentTag() {
  return (
    <span className="inline-flex items-center overflow-hidden rounded bg-warn-wash text-xs font-medium text-warn">
      <span className="hazard w-1.5 self-stretch" aria-hidden="true" />
      <span className="px-1.5 py-0.5">{t("Needed today")}</span>
    </span>
  );
}

export function Price({ job, className }) {
  const suffix = PAY_TYPES[job?.paymentType]?.suffix;
  return (
    <span className={cx("num whitespace-nowrap font-semibold", className)}>
      {money(job?.price)}
      {suffix && <span className="font-normal text-muted">{t(suffix)}</span>}
    </span>
  );
}

export const isUrgent = (job) => job?.urgency === "urgent" || job?.urgency === "Urgent";

export function placeOf(job) {
  return [job.location, titleCase(job.jobCity)].filter(Boolean).join(", ");
}

/** An open job, as a worker browsing for work sees it. */
export function OpenJobRow({ job, me }) {
  const invited = job.invitedWorkerId && job.invitedWorkerId === me?.uid;
  return (
    <Link to={`/jobs/${job.id}`} className="group block px-4 py-4 transition-colors hover:bg-hover sm:px-5">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h3 className="text-[16px] font-medium leading-snug group-hover:underline group-hover:decoration-line-strong group-hover:underline-offset-4">
            {job.jobTitle || serviceLabel(job.service)}
          </h3>
          <p className="mt-1 text-[13px] text-muted">
            {serviceLabel(job.service)} · {placeOf(job) || t("Area shared after accepting")}{"\u00a0"}· <span className="whitespace-nowrap">{timeAgo(job.createdAt)}</span>
          </p>
        </div>
        <div className="shrink-0 text-right">
          <Price job={job} className="text-[17px]" />
          <p className="mt-0.5 font-mono text-[11px] text-muted">{t("No.")} {docketNo(job.id)}</p>
        </div>
      </div>
      {job.description && <p className="mt-1.5 line-clamp-1 text-sm text-ink-2">{job.description}</p>}
      {(invited || isUrgent(job)) && (
        <div className="mt-2 flex items-center gap-1.5">
          {invited && <Tag tone="accent">{t("Asked for you")}</Tag>}
          {isUrgent(job) && <UrgentTag />}
        </div>
      )}
    </Link>
  );
}

/** A job the viewer is involved in. Shows what's happening and what's next. */
export function MyJobRow({ job, viewer }) {
  const hasWorker = jobWorkerId(job);
  const other =
    viewer === "worker" ? job.employerName || t("Customer") : hasWorker ? job.workerName || job.acceptedByName || t("Worker") : null;
  const nudge =
    viewer === "customer" && job.status === "submitted"
      ? t("Confirm and pay")
      : viewer === "worker" && job.status === "accepted"
        ? t("Mark as done when finished")
        : null;
  return (
    <Link to={`/jobs/${job.id}`} className="group flex items-center gap-4 px-4 py-4 transition-colors hover:bg-hover sm:px-5">
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-4">
          <p className="min-w-0 truncate text-[16px] font-medium">{job.jobTitle || serviceLabel(job.service)}</p>
          <Price job={job} />
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-muted">
          <StatusText status={job.status} />
          {other && <span>· {other}</span>}
          <span>· {timeAgo(job.completedAt || job.acceptedAt || job.createdAt)}</span>
        </div>
        {nudge && <p className="mt-1.5 text-[13px] font-medium text-accent">{nudge} →</p>}
      </div>
      <ChevronRight className="size-4 shrink-0 text-muted" />
    </Link>
  );
}

export function WorkerRow({ worker }) {
  const skills = worker.skills.map((s) => serviceLabel(s));
  return (
    <Link to={`/workers/${worker.uid}`} className="flex gap-4 px-4 py-4 transition-colors hover:bg-hover sm:px-5">
      <Avatar src={worker.photo} name={worker.name} size={48} />
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-4">
          <p className="truncate text-[16px] font-medium">{worker.name}</p>
          {worker.rate ? <span className="num whitespace-nowrap text-sm font-medium">{money(worker.rate)}<span className="font-normal text-muted">{t("/hr")}</span></span> : null}
        </div>
        <p className="truncate text-[13px] text-muted">
          {skills.slice(0, 3).join(", ") || t("No skills listed")}
          {worker.city ? ` · ${worker.city}` : ""}
        </p>
        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px]">
          <Rating value={worker.rating} count={worker.totalRatings} />
          <span className="num text-muted">{tn(worker.completedGigs, "{n} job done", "{n} jobs done")}</span>
          {worker.available ? <StatusText tone="good" label={t("Available")} /> : <span className="text-muted">{t("Busy")}</span>}
        </div>
      </div>
    </Link>
  );
}

/** A divided list inside a bordered panel. On phones it runs edge to edge. */
export function List({ children, className }) {
  return <div className={cx("divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface shadow-card", className)}>{children}</div>;
}

/** Vertical history of a job: what happened and when, then what's next. */
export function Timeline({ job }) {
  const workerName = job.workerName || job.acceptedByName || t("A worker");
  const steps = [
    { label: t("Posted"), at: job.createdAt, done: true },
    { label: jobWorkerId(job) ? t("{name} accepted", { name: workerName }) : t("A worker accepts"), at: job.acceptedAt, done: !!jobWorkerId(job) || ["submitted", "completed"].includes(job.status) },
    { label: t("Work marked as done"), at: job.submittedAt, done: ["submitted", "completed"].includes(job.status) && (job.submittedAt || job.status === "submitted") },
    { label: t("Confirmed and paid"), at: job.completedAt, done: job.status === "completed" },
  ];
  if (job.status === "cancelled") steps.splice(1, 3, { label: t("Cancelled"), at: job.cancelledAt, done: true, bad: true });
  const currentIdx = steps.findIndex((s) => !s.done);

  return (
    <ol className="relative">
      {steps.map((s, i) => {
        const last = i === steps.length - 1;
        const current = i === currentIdx;
        return (
          <li key={s.label} className="relative flex gap-3 pb-5 last:pb-0">
            {!last && <span className={cx("absolute left-[5px] top-4 h-[calc(100%-12px)] w-px", s.done ? "bg-ink/40" : "bg-line")} />}
            <span
              className={cx(
                "relative z-[1] mt-1.5 size-[11px] shrink-0 rounded-full border-2",
                s.bad ? "border-bad bg-bad" : s.done ? "border-ink bg-ink" : current ? "border-accent-fill bg-surface" : "border-line-strong bg-surface"
              )}
            />
            <div className="min-w-0">
              <p className={cx("text-[15px]", s.done ? "text-ink" : current ? "font-medium text-ink" : "text-muted")}>{s.label}</p>
              {s.done && toDate(s.at) && (
                <p className="text-[13px] text-muted">
                  {toDate(s.at).toLocaleString(locale(), { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}
                </p>
              )}
              {current && <p className="text-[13px] text-accent">{t("Next step")}</p>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

/** A job as a compact docket: details on the left, price stub on the right. */
export function JobDocket({ job, viewer }) {
  const hasWorker = jobWorkerId(job);
  const other = viewer === "worker" ? job.employerName || t("Customer") : hasWorker ? job.workerName || t("Worker") : null;
  const needsMe = (viewer === "customer" && job.status === "submitted") || (viewer === "worker" && job.status === "accepted");
  return (
    <Link to={`/jobs/${job.id}`} className="group block">
      <Ticket tone={needsMe && viewer === "customer" ? "urgent" : undefined} stubSide="right" className="transition-colors group-hover:border-line-strong" stub={<MiniStub job={job} />}>
        <div className={cx("px-4 py-3.5 sm:px-5", needsMe && viewer === "customer" && "pt-5")}>
          <StatusText status={job.status} />
          <p className="mt-1 truncate font-display text-[22px] group-hover:underline group-hover:decoration-2 group-hover:underline-offset-4">{job.jobTitle || serviceLabel(job.service)}</p>
          <p className="mt-1 truncate text-[13px] text-muted">
            {other ? (viewer === "worker" ? t("For {name}", { name: other }) : t("With {name}", { name: other })) : t("Posted {when}", { when: timeAgo(job.createdAt) })}
            {job.location ? ` · ${job.location}` : ""}
          </p>
          {needsMe && viewer === "customer" && <p className="mt-1.5 text-[13px] font-medium text-accent">{t("Confirm and pay")} →</p>}
        </div>
      </Ticket>
    </Link>
  );
}

function MiniStub({ job }) {
  const suffix = PAY_TYPES[job?.paymentType]?.suffix;
  return (
    <div className="flex h-full flex-col justify-center px-4 py-3">
      <p className="font-display text-[22px] leading-none">
        {money(job.price)}
        {suffix && <span className="font-sans text-[12px] font-normal text-muted">{t(suffix)}</span>}
      </p>
      <p className="mt-1.5 font-mono text-[11px] text-muted">{t("No.")} {docketNo(job.id)}</p>
    </div>
  );
}

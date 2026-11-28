/* eslint-disable react-refresh/only-export-components */
import { Avatar, Rating, cx } from "./ui";
import { serviceLabel } from "../lib/constants";
import { formatDate, money, toDate } from "../lib/format";
import { t } from "../i18n";

/** Short, stable docket number for a job or worker id: "4271". */
export function docketNo(id = "") {
  let h = 7;
  for (const ch of String(id)) h = (h * 31 + ch.charCodeAt(0)) % 9000;
  return String(1000 + h);
}

/**
 * A work docket: main body + tear-off stub, separated by a perforation with
 * punched notches. The stub sits on the right on wide screens and along the
 * bottom on phones (unless `stubSide` forces it).
 */
export function Ticket({ children, stub, className, tone, stubClassName, stubSide = "responsive", as: Tag = "div", ...props }) {
  const side = stubSide === "right" ? "row" : stubSide === "bottom" ? "col" : "responsive";
  return (
    <Tag
      {...props}
      className={cx(
        "relative flex overflow-hidden rounded-2xl border bg-surface shadow-card",
        side === "row" ? "flex-row" : side === "col" ? "flex-col" : "flex-col sm:flex-row",
        tone === "strong" ? "border-ink" : "border-line",
        className
      )}
    >
      {tone === "urgent" && <span className="hazard absolute inset-x-0 top-0 h-1.5" aria-hidden="true" />}
      <div className="min-w-0 flex-1">{children}</div>
      {stub && (
        <>
          <Perforation side={side} strong={tone === "strong"} />
          <div className={cx("shrink-0", side === "row" ? "w-32 sm:w-36" : side === "col" ? "" : "sm:w-40", stubClassName)}>{stub}</div>
        </>
      )}
    </Tag>
  );
}

function Perforation({ side, strong }) {
  const notch = cx("absolute size-4 rounded-full border bg-paper", strong ? "border-ink" : "border-line");
  const vertical = (
    <div className={cx("relative w-0 shrink-0 border-l-2 border-dashed", strong ? "border-ink/25" : "border-line-strong/70")} aria-hidden="true">
      <span className={cx(notch, "-left-[9px] -top-[9px]")} />
      <span className={cx(notch, "-bottom-[9px] -left-[9px]")} />
    </div>
  );
  const horizontal = (
    <div className={cx("relative h-0 shrink-0 border-t-2 border-dashed", strong ? "border-ink/25" : "border-line-strong/70")} aria-hidden="true">
      <span className={cx(notch, "-left-[9px] -top-[9px]")} />
      <span className={cx(notch, "-right-[9px] -top-[9px]")} />
    </div>
  );
  if (side === "row") return vertical;
  if (side === "col") return horizontal;
  return (
    <>
      <div className="sm:hidden">{horizontal}</div>
      <div className="hidden sm:flex">{vertical}</div>
    </>
  );
}

/** The price stub of a job ticket. */
export function PriceStub({ job, label, className }) {
  const suffix = t({ hourly: "per hour", daily: "per day" }[job.paymentType] || "fixed price");
  return (
    <div className={cx("flex h-full items-center justify-between gap-3 px-4 py-3 sm:flex-col sm:items-start sm:justify-center sm:px-5 sm:py-4", className)}>
      <div>
        <p className="docket-label">{label || t("Pays")}</p>
        <p className="font-display text-[30px] leading-none">{money(job.price)}</p>
        <p className="mt-1 text-[12px] text-muted">{suffix}</p>
      </div>
      <p className="font-mono text-[11px] text-muted">{t("No.")} {job.id === "preview" ? "————" : docketNo(job.id)}</p>
    </div>
  );
}

const STAMP_TONE = { good: "text-good", bad: "text-bad", accent: "text-accent", ink: "text-ink" };

/** Rubber stamp. Set `fresh` to play the stamping animation (e.g. right after confirming). */
export function Stamp({ children, tone = "good", className, fresh, size = "md" }) {
  return (
    <span className={cx("stamp", STAMP_TONE[tone], size === "lg" ? "text-[22px]" : size === "sm" ? "text-[11px]" : "text-[15px]", fresh && "animate-stamp", className)}>
      {children}
    </span>
  );
}

/** What a finished job's status stamp says. */
export function jobStamp(job, expired) {
  if (job.status === "completed") return { text: job.amountPaid ? t("Paid {amount}", { amount: money(job.amountPaid) }) : t("Done"), tone: "good" };
  if (job.status === "cancelled") return { text: t("Cancelled"), tone: "bad" };
  if (expired) return { text: t("Expired"), tone: "ink" };
  return null;
}

/** Receipt slip with a torn bottom edge. `lines` = [[label, value], …]. */
export function Receipt({ title, lines, total, footer, className }) {
  return (
    <div className={cx("drop-shadow-[0_0_0.75px_var(--line-strong)]", className)}>
      <div className="receipt-edge rounded-t-2xl bg-surface px-5 pt-5">
        <div className="flex items-baseline justify-between">
          <p className="font-display text-xl">{title || t("Receipt")}</p>
          <span className="font-mono text-[11px] text-muted">swiftgig</span>
        </div>
        <dl className="mt-4 space-y-1.5 font-mono text-[13px]">
          {lines.map(([k, v]) => (
            <div key={k} className="flex gap-2">
              <dt className="shrink-0 text-muted">{k}</dt>
              <span className="mb-1 flex-1 border-b border-dotted border-line-strong" aria-hidden="true" />
              <dd className="max-w-[60%] truncate text-right text-ink">{v}</dd>
            </div>
          ))}
        </dl>
        {total && (
          <div className="mt-4 flex items-baseline justify-between border-t-2 border-double border-line-strong pt-3">
            <span className="font-mono text-[13px] text-muted">{total[0]}</span>
            <span className="font-display text-[26px]">{total[1]}</span>
          </div>
        )}
        {footer && <div className="mt-4">{footer}</div>}
      </div>
    </div>
  );
}

/** Worker ID badge — the worker's identity on SwiftGig. */
export function WorkerIdCard({ worker, className }) {
  const since = toDate(worker.createdAt);
  const trades = worker.skills.map((s) => serviceLabel(s));
  return (
    <div className={cx("relative overflow-hidden rounded-3xl border border-ink bg-surface shadow-lift", className)}>
      <div className="flex h-9 items-center justify-between bg-ink px-5 text-on-ink">
        <span className="font-display text-[15px] tracking-wide">{t("swiftgig worker")}</span>
        <span className="font-mono text-[11px] opacity-80">{t("ID")} SG-{docketNo(worker.uid)}</span>
      </div>
      <div className="hazard h-1.5" aria-hidden="true" />
      <div className="flex gap-4 p-5 sm:gap-5 sm:p-6">
        <div className="shrink-0">
          {worker.photo ? (
            <img src={worker.photo} alt="" className="size-24 rounded-2xl border border-line object-cover sm:size-28" referrerPolicy="no-referrer" />
          ) : (
            <Avatar name={worker.name} size={96} className="!rounded-2xl sm:!size-28" />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <p className="font-display text-[32px] leading-[0.95] sm:text-[38px]">{worker.name}</p>
          <p className="mt-1.5 text-[15px] text-ink-2">{trades.join(" · ") || t("No trades listed yet")}</p>
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
            <Rating value={worker.rating} count={worker.totalRatings} />
            <span className={cx("inline-flex items-center gap-1.5 text-[13px] font-medium", worker.available ? "text-good" : "text-muted")}>
              <span className={cx("size-1.5 rounded-full", worker.available ? "bg-good" : "bg-line-strong")} />
              {worker.available ? t("On duty") : t("Off duty")}
            </span>
          </div>
        </div>
      </div>
      <dl className="grid grid-cols-3 border-t border-dashed border-line-strong">
        <IdField label={t("Jobs done")} value={worker.completedGigs} />
        <IdField label={t("Rate")} value={worker.rate ? `${money(worker.rate)}${t("/hr")}` : t("Ask")} className="border-l border-dashed border-line-strong" />
        <IdField label={t("Since")} value={since ? formatDate(since, { month: "short", year: "numeric" }) : "—"} className="border-l border-dashed border-line-strong" />
      </dl>
    </div>
  );
}

function IdField({ label, value, className }) {
  return (
    <div className={cx("px-5 py-3.5 sm:px-6", className)}>
      <dt className="docket-label">{label}</dt>
      <dd className="mt-0.5 font-mono text-[14px] font-medium">{value}</dd>
    </div>
  );
}

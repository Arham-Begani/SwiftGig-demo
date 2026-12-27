/* eslint-disable react-refresh/only-export-components */
import { useEffect, useId, useRef } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, Loader2, Star, X } from "lucide-react";
import { initials } from "../lib/format";
import { STATUS } from "../lib/constants";
import { t, tn } from "../i18n";

export const cx = (...c) => c.filter(Boolean).join(" ");

/* --------------------------------- Button --------------------------------- */

const VARIANTS = {
  primary: "bg-ink text-on-ink shadow-card hover:bg-ink/88 active:scale-[0.985]",
  accent: "bg-accent-fill text-white shadow-card hover:brightness-95 active:scale-[0.985]",
  secondary: "border border-line-strong bg-surface text-ink shadow-card hover:border-ink/30 hover:bg-hover",
  ghost: "text-ink hover:bg-hover",
  danger: "border border-line-strong bg-surface text-bad hover:bg-bad-wash hover:border-bad/40",
  link: "!h-auto !px-0 text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink",
};
const SIZES = {
  sm: "h-8 px-3 text-[13px] gap-1.5 rounded-[10px] pointer-coarse:h-10 pointer-coarse:text-[14px]",
  md: "h-10 px-4 text-[15px] gap-2 rounded-xl pointer-coarse:h-11",
  lg: "h-12 px-5 text-base gap-2 rounded-[14px]",
};

export function Button({ variant = "primary", size = "md", loading, icon: Icon, className, children, disabled, ...props }) {
  return (
    <button
      {...props}
      disabled={disabled || loading}
      className={cx(
        "inline-flex shrink-0 select-none items-center justify-center whitespace-nowrap font-medium transition-[color,background-color,border-color,transform] duration-100 disabled:opacity-45",
        VARIANTS[variant],
        SIZES[size],
        className
      )}
    >
      {loading ? <Loader2 className="size-4 animate-spin" /> : Icon ? <Icon className="size-4" strokeWidth={2} /> : null}
      {children}
    </button>
  );
}

export function ButtonLink({ to, variant = "primary", size = "md", icon: Icon, className, children, ...props }) {
  return (
    <Link
      to={to}
      {...props}
      className={cx(
        "inline-flex shrink-0 select-none items-center justify-center whitespace-nowrap font-medium transition-[color,background-color,border-color,transform] duration-100",
        VARIANTS[variant],
        SIZES[size],
        className
      )}
    >
      {Icon ? <Icon className="size-4" strokeWidth={2} /> : null}
      {children}
    </Link>
  );
}

export function IconButton({ icon: Icon, label, className, dot, ...props }) {
  return (
    <button
      {...props}
      aria-label={label}
      title={label}
      className={cx("relative inline-flex size-10 items-center justify-center rounded-xl pointer-coarse:size-11 text-ink-2 transition-colors hover:bg-hover hover:text-ink", className)}
    >
      <Icon className="size-5" strokeWidth={1.75} />
      {dot ? <span className="absolute right-2 top-2 size-2 rounded-full bg-accent-fill ring-2 ring-paper" /> : null}
    </button>
  );
}

/* ---------------------------------- Surfaces ------------------------------ */

/** The basic card: white on paper, a hairline, a whisper of lift, generous curve. */
export function Panel({ as: Tag = "div", className, children, ...props }) {
  return (
    <Tag {...props} className={cx("rounded-2xl border border-line bg-surface shadow-card", className)}>
      {children}
    </Tag>
  );
}

/** Page container. `size`: narrow (forms/detail), default, wide. */
export function Page({ size, className, children }) {
  return (
    <div className={cx("mx-auto w-full px-4 pb-10 pt-6 sm:px-6 lg:px-8 lg:pt-10", size === "narrow" ? "max-w-[720px]" : size === "wide" ? "max-w-[1200px]" : "max-w-[1040px]", className)}>
      {children}
    </div>
  );
}

/** Section with a plain heading and optional right-hand action. */
export function Section({ title, action, children, className, hint }) {
  return (
    <section className={cx("mb-10", className)}>
      {(title || action) && (
        <div className="mb-3 flex items-baseline justify-between gap-4">
          <div>
            {title && <h2 className="text-[17px] font-semibold">{title}</h2>}
            {hint && <p className="mt-0.5 text-sm text-muted">{hint}</p>}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function PageTitle({ title, subtitle, action, back, className }) {
  return (
    <header className={cx("mb-8", className)}>
      {back && <BackLink {...back} className="mb-4" />}
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div className="min-w-0">
          <h1 className="font-display text-[40px] sm:text-[52px]">{title}</h1>
          {subtitle && <p className="mt-1.5 max-w-xl text-muted">{subtitle}</p>}
        </div>
        {action}
      </div>
    </header>
  );
}

/** Goes back in history when there is in-app history, otherwise to `fallback`. */
export function useBack(fallback = "/") {
  const navigate = useNavigate();
  const location = useLocation();
  return () => (location.key !== "default" ? navigate(-1) : navigate(fallback, { replace: true }));
}

export function BackLink({ fallback = "/", label, className }) {
  const back = useBack(fallback);
  return (
    <button onClick={back} className={cx("relative -ml-2 inline-flex min-h-8 items-center gap-1.5 rounded-full px-2.5 py-1 text-sm after:absolute after:-inset-1.5 text-muted transition-colors hover:bg-hover hover:text-ink", className)}>
      <ArrowLeft className="size-4" /> {label || t("Back")}
    </button>
  );
}

/* ---------------------------------- Status -------------------------------- */

const TONE_TEXT = { good: "text-good", warn: "text-warn", bad: "text-bad", info: "text-info", accent: "text-accent", neutral: "text-muted" };
const TONE_DOT = { good: "bg-good", warn: "bg-warn", bad: "bg-bad", info: "bg-info", accent: "bg-accent-fill", neutral: "bg-line-strong" };

export function StatusText({ status, label, tone, className }) {
  const s = STATUS[status] || {};
  const toneKey = tone || s.tone || "neutral";
  return (
    <span className={cx("inline-flex items-center gap-1.5 whitespace-nowrap text-[13px] font-medium", TONE_TEXT[toneKey], className)}>
      <span className={cx("size-1.5 rounded-full", TONE_DOT[toneKey])} />
      {label || t(s.label || "")}
    </span>
  );
}

const TAG_TONE = {
  neutral: "bg-sunken text-ink-2",
  accent: "bg-accent-wash text-accent",
  good: "bg-good-wash text-good",
  warn: "bg-warn-wash text-warn",
  bad: "bg-bad-wash text-bad",
  info: "bg-info-wash text-info",
};
export function Tag({ tone = "neutral", children, className }) {
  return <span className={cx("inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium", TAG_TONE[tone], className)}>{children}</span>;
}

/* ---------------------------------- Avatar -------------------------------- */

export function Avatar({ src, name, size = 40, className }) {
  const style = { width: size, height: size };
  if (src) return <img src={src} alt="" style={style} className={cx("shrink-0 rounded-full bg-sunken object-cover", className)} referrerPolicy="no-referrer" loading="lazy" />;
  return (
    <span style={{ ...style, fontSize: Math.max(11, size * 0.36) }} className={cx("inline-flex shrink-0 items-center justify-center rounded-full bg-sunken font-semibold text-ink-2", className)}>
      {initials(name)}
    </span>
  );
}

/* ---------------------------------- Forms --------------------------------- */

export function Field({ label, hint, error, optional, children, className }) {
  const id = useId();
  return (
    <div className={className}>
      {label && (
        <label htmlFor={id} className="mb-1.5 block text-[15px] font-medium text-ink sm:text-sm">
          {label}
          {optional && <span className="font-normal text-muted"> ({t("optional")})</span>}
        </label>
      )}
      {typeof children === "function" ? children(id, !!error) : children}
      {error ? <p role="alert" className="mt-1.5 text-[14px] text-bad sm:text-[13px]">{error}</p> : hint ? <p className="mt-1.5 text-[13px] text-muted">{hint}</p> : null}
    </div>
  );
}

const control =
  "w-full rounded-xl border bg-surface px-3.5 text-[16px] text-ink shadow-card placeholder:text-muted/70 transition-[border-color,box-shadow] focus:outline-none focus:ring-4 focus:ring-ink/6 sm:text-[15px]";

export function Input({ className, invalid, prefix, ...props }) {
  const cls = cx(control, "h-11", invalid ? "border-bad" : "border-line-strong focus:border-ink", prefix && "pl-8.5", className);
  if (prefix) {
    return (
      <div className="relative">
        <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted">{prefix}</span>
        <input {...props} className={cls} />
      </div>
    );
  }
  return <input {...props} className={cls} />;
}

export function Textarea({ className, invalid, ...props }) {
  return <textarea {...props} className={cx(control, "min-h-24 resize-y py-2.5 leading-relaxed", invalid ? "border-bad" : "border-line-strong focus:border-ink", className)} />;
}

export function Select({ className, children, ...props }) {
  return (
    <select
      {...props}
      className={cx(control, "h-11 cursor-pointer appearance-none border-line-strong bg-[length:14px] bg-[right_10px_center] bg-no-repeat pr-8 focus:border-ink", className)}
      style={{ backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%236b6961' stroke-width='2'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")" }}
    >
      {children}
    </select>
  );
}

export function Switch({ checked, onChange, label, disabled, className }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cx("relative h-6 w-10 shrink-0 rounded-full transition-colors after:absolute after:-inset-2.5", checked ? "bg-good" : "bg-line-strong", className)}
    >
      <span className={cx("absolute top-0.5 size-5 rounded-full bg-white shadow-sm transition-[left]", checked ? "left-[18px]" : "left-0.5")} />
    </button>
  );
}

/** A set of mutually exclusive options that look like a segmented row of buttons. */
export function Choice({ value, onChange, options, className, columns }) {
  return (
    <div role="radiogroup" className={cx("grid gap-2", className)} style={{ gridTemplateColumns: `repeat(${columns || options.length}, minmax(0, 1fr))` }}>
      {options.map((o) => {
        const on = value === o.value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(o.value)}
            className={cx(
              "rounded-xl border px-3.5 py-3 text-left shadow-card transition-colors",
              on ? "border-ink bg-surface ring-1 ring-ink" : "border-line-strong bg-surface hover:border-ink/40"
            )}
          >
            <span className="block text-[15px] font-medium">{o.label}</span>
            {o.hint && <span className="block text-[13px] text-muted">{o.hint}</span>}
          </button>
        );
      })}
    </div>
  );
}

/** Toggleable chip used for multi-select (skills) and filters. */
export function Chip({ on, onClick, children, className, ...props }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      {...props}
      className={cx(
        "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-[13px] pointer-coarse:h-10 pointer-coarse:text-[14px] font-medium transition-colors",
        on ? "border-ink bg-ink text-on-ink" : "border-line bg-surface text-ink-2 shadow-card hover:border-ink/40 hover:text-ink",
        className
      )}
    >
      {children}
    </button>
  );
}

/** Segmented control: a soft pill track with the chosen tab raised on it. Long sets scroll sideways inside the track. */
export function Tabs({ value, onChange, options, className }) {
  const track = useRef(null);
  useEffect(() => {
    const el = track.current;
    const chosen = el?.querySelector('[aria-selected="true"]');
    if (!el || !chosen || el.scrollWidth <= el.clientWidth) return;
    el.scrollLeft = chosen.offsetLeft - (el.clientWidth - chosen.offsetWidth) / 2;
  }, [value]);
  const onKeyDown = (e) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const at = options.findIndex((o) => o.value === value);
    const next = (at + step + options.length) % options.length;
    onChange(options[next].value);
    track.current?.querySelectorAll('[role="tab"]')[next]?.focus();
  };
  return (
    <div className={cx("flex", className)}>
      <div ref={track} role="tablist" onKeyDown={onKeyDown} className="scrollbar-none relative flex max-w-full gap-0.5 overflow-x-auto rounded-full bg-sunken p-1 sm:gap-1">
        {options.map((o) => {
          const on = o.value === value;
          return (
            <button
              key={o.value}
              type="button"
              role="tab"
              aria-selected={on}
              tabIndex={on ? 0 : -1}
              onClick={() => onChange(o.value)}
              className={cx(
                "flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-[14px] transition-[background-color,color,box-shadow] sm:h-9 sm:px-4",
                on ? "bg-surface font-medium text-ink shadow-card" : "text-muted hover:text-ink"
              )}
            >
              {o.label}
              {o.count !== undefined && <span className={cx("num text-[12px]", on ? "text-muted" : "text-muted/80")}>{o.count}</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ---------------------------------- Rating -------------------------------- */

export function Rating({ value = 0, count, className }) {
  if (!count && !value) return <span className={cx("text-[13px] text-muted", className)}>{t("No ratings yet")}</span>;
  return (
    <span className={cx("num inline-flex items-center gap-1 text-[13px]", className)}>
      <Star className="size-3.5 fill-current text-ink" />
      <span className="font-medium text-ink">{Number(value).toFixed(1)}</span>
      {count ? <span className="text-muted">({count})</span> : null}
    </span>
  );
}

export function StarInput({ value, onChange }) {
  const words = ["", t("Poor"), t("Below average"), t("Okay"), t("Good"), t("Excellent")];
  return (
    <div>
      <div className="flex gap-1" role="radiogroup" aria-label={t("Rating")}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={value === n}
            aria-label={tn(n, "{n} star", "{n} stars")}
            onClick={() => onChange(n)}
            className="rounded-lg p-1"
          >
            <Star className={cx("size-8", n <= value ? "fill-accent-fill text-accent-fill" : "text-line-strong")} strokeWidth={1.5} />
          </button>
        ))}
      </div>
      <p className="mt-1 h-5 text-sm text-muted">{words[value]}</p>
    </div>
  );
}

/* ---------------------------------- Sheet --------------------------------- */

const FOCUSABLE = 'a[href], button:not(:disabled), input:not(:disabled):not([hidden]), select:not(:disabled), textarea:not(:disabled), [tabindex="0"]';

export function Sheet({ open, onClose, title, children, footer, wide }) {
  const panel = useRef(null);
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });
  useEffect(() => {
    if (!open) return undefined;
    const cameFrom = document.activeElement;
    const onKey = (e) => {
      if (e.key === "Escape") close.current?.();
      if (e.key !== "Tab" || !panel.current) return;
      // Keep Tab inside the sheet while it's open.
      const stops = [...panel.current.querySelectorAll(FOCUSABLE)];
      if (!stops.length) return;
      const first = stops[0];
      const last = stops[stops.length - 1];
      const inside = panel.current.contains(document.activeElement);
      if (e.shiftKey && (!inside || document.activeElement === first || document.activeElement === panel.current)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (!inside || document.activeElement === last)) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    panel.current?.focus();
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
      cameFrom?.focus?.({ preventScroll: true });
    };
  }, [open]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-label={title}>
      <div className="absolute inset-0 animate-fade bg-[#1a1a17]/40" onClick={onClose} />
      <div
        ref={panel}
        tabIndex={-1}
        className={cx(
          "relative flex max-h-[92dvh] w-full animate-sheet flex-col rounded-t-3xl bg-surface shadow-pop outline-none sm:rounded-3xl",
          wide ? "sm:max-w-2xl" : "sm:max-w-md"
        )}
      >
        <span className="mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full bg-line-strong sm:hidden" aria-hidden="true" />
        <div className="flex items-center justify-between gap-4 px-6 pb-2 pt-4 sm:pt-5">
          <h2 className="text-[19px] font-semibold tracking-tight">{title}</h2>
          <button onClick={onClose} className="-mr-2.5 flex size-11 shrink-0 items-center justify-center rounded-full text-muted hover:bg-hover hover:text-ink" aria-label={t("Close")}>
            <X className="size-5" strokeWidth={1.75} />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto overscroll-contain px-6 pb-6 pt-3">{children}</div>
        {footer && <div className="border-t border-line px-6 pt-4 pb-safe-pad">{footer}</div>}
      </div>
    </div>
  );
}

/* --------------------------- Loading & empty state ------------------------ */

export function Spinner({ className }) {
  return <Loader2 className={cx("size-5 animate-spin text-muted", className)} />;
}

export function Placeholder({ className }) {
  return <div className={cx("animate-pulse rounded-xl bg-sunken", className)} />;
}

export function PlaceholderRows({ rows = 3 }) {
  return (
    <div className="divide-y divide-line">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="py-4">
          <Placeholder className="mb-2 h-4 w-2/3" />
          <Placeholder className="h-3 w-1/3" />
        </div>
      ))}
    </div>
  );
}

export function FullScreenLoader({ children }) {
  const offline = typeof navigator !== "undefined" && navigator.onLine === false;
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-3 bg-paper px-6 text-center">
      <Wordmark className="opacity-60" />
      {offline && <p className="max-w-xs text-sm text-muted">{t("You're offline. Saarthi will open as soon as you're connected.")}</p>}
      {children}
    </div>
  );
}

export function Empty({ title, body, action, className }) {
  return (
    <div className={cx("rounded-3xl border border-dashed border-line-strong bg-surface/50 px-6 py-12 text-center", className)}>
      <p className="text-[17px] font-semibold">{title}</p>
      {body && <p className="mx-auto mt-1 max-w-sm text-sm text-muted">{body}</p>}
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  );
}

/* ---------------------------------- Brand --------------------------------- */

/**
 * Saarthi's mark: a chariot wheel — the saarthi is the skilled hand that steers it.
 * Rim and spokes follow the text colour; the moving arc and the hub are safety orange.
 */
export function WheelMark({ className, title }) {
  return (
    <svg viewBox="0 0 24 24" className={className} role={title ? "img" : undefined} aria-label={title} aria-hidden={title ? undefined : "true"}>
      <circle cx="12" cy="12" r="9.1" fill="none" stroke="currentColor" strokeWidth="2.7" />
      <g stroke="currentColor" strokeWidth="2.3" strokeLinecap="round">
        <path d="M12 10.26V3.71M13.51 11.13l5.67-3.27M13.51 12.87l5.67 3.27M12 13.74v6.55M10.49 12.87l-5.67 3.27M10.49 11.13 4.82 7.86" />
      </g>
      <path d="M13.89 3.1A9.1 9.1 0 0 1 20.9 10.11" fill="none" stroke="var(--accent-fill)" strokeWidth="2.7" strokeLinecap="round" />
      <circle cx="12" cy="12" r="2.9" fill="var(--accent-fill)" />
    </svg>
  );
}

/** The Saarthi logo: wheel + "saarthi", with the last i's dot in orange. */
export function Wordmark({ className, mark = true }) {
  return (
    <span role="img" aria-label="Saarthi" className={cx("font-display inline-flex items-center gap-[0.17em] text-[25px] leading-none text-ink", className)} style={{ lineHeight: 1 }}>
      {mark && <WheelMark className="size-[0.84em] shrink-0 translate-y-[0.02em]" />}
      <span aria-hidden="true" style={{ lineHeight: 1, letterSpacing: "-0.01em" }}>
        saarth
        <span className="relative inline-block">
          ı
          <span className="absolute left-1/2 top-[0.075em] size-[0.155em] -translate-x-1/2 bg-accent-fill" />
        </span>
      </span>
    </span>
  );
}

/** Label/value pair used in detail views. */
export function Meta({ label, children }) {
  return (
    <div className="min-w-0">
      <dt className="text-[13px] text-muted">{label}</dt>
      <dd className="mt-0.5 text-[15px]">{children}</dd>
    </div>
  );
}

import { PAY_TYPES } from "./constants";
import { locale, t } from "../i18n";

export function toDate(v) {
  if (!v) return null;
  if (v instanceof Date) return v;
  if (typeof v.toDate === "function") return v.toDate();
  if (typeof v.seconds === "number") return new Date(v.seconds * 1000);
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
}

const inr = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
export const money = (n) => inr.format(Number(n) || 0);

export function jobPrice(job) {
  const suffix = PAY_TYPES[job?.paymentType]?.suffix || "";
  return `${money(job?.price)}${suffix}`;
}

function rtf() {
  return new Intl.RelativeTimeFormat(locale(), { numeric: "auto", style: "short" });
}
const cap = (s) => s.charAt(0).toLocaleUpperCase(locale()) + s.slice(1);

/** "just now", "5 min ago", "yesterday" — localised by the browser. */
export function timeAgo(v) {
  const d = toDate(v);
  if (!d) return "";
  const s = Math.round((Date.now() - d.getTime()) / 1000);
  if (s < 45) return t("just now");
  const m = Math.round(s / 60);
  if (m < 60) return rtf().format(-m, "minute");
  const h = Math.round(m / 60);
  if (h < 24) return rtf().format(-h, "hour");
  const days = Math.round(h / 24);
  if (days < 7) return rtf().format(-days, "day");
  return d.toLocaleDateString(locale(), { day: "numeric", month: "short" });
}

export function clockTime(v) {
  const d = toDate(v);
  if (!d) return "";
  return d.toLocaleTimeString(locale(), { hour: "numeric", minute: "2-digit" });
}

/** "Today", "Yesterday", or a short date. */
export function dayLabel(v) {
  const d = toDate(v);
  if (!d) return "";
  const start = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((start(d) - start(new Date())) / 864e5);
  if (diff === 0 || diff === -1) return cap(new Intl.RelativeTimeFormat(locale(), { numeric: "auto" }).format(diff, "day"));
  return d.toLocaleDateString(locale(), { weekday: "short", day: "numeric", month: "short" });
}

/** Localised date, e.g. formatDate(x, { day: "numeric", month: "short" }). */
export function formatDate(v, opts = { day: "numeric", month: "short", year: "numeric" }) {
  const d = toDate(v);
  return d ? d.toLocaleDateString(locale(), opts) : "";
}

export function firstName(name) {
  return (name || "").trim().split(/\s+/)[0] || "";
}

export function initials(name) {
  const parts = (name || "?").trim().split(/\s+/);
  return ((parts[0]?.[0] || "") + (parts[1]?.[0] || "")).toUpperCase() || "?";
}

export function greeting() {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

export const sameCity = (a, b) => !!a && !!b && a.trim().toLowerCase() === b.trim().toLowerCase();

export function titleCase(s) {
  return (s || "").replace(/\b\w/g, (c) => c.toUpperCase());
}

/** A phone number as WhatsApp wants it (country code, digits only). Indian 10-digit numbers get +91. */
export function whatsappNumber(phone) {
  let d = String(phone || "").replace(/\D/g, "");
  if (d.length === 11 && d.startsWith("0")) d = d.slice(1);
  if (d.length === 10) d = `91${d}`;
  return d.length >= 11 && d.length <= 15 ? d : null;
}

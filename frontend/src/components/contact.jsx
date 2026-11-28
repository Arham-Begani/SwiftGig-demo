import { Phone } from "lucide-react";
import { useContact } from "../lib/queries";
import { whatsappNumber } from "../lib/format";
import { cx } from "./ui";
import { t } from "../i18n";

const btn = "inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-line-strong bg-surface px-4 shadow-card text-[15px] font-medium hover:bg-hover";

/** WhatsApp's speech-bubble mark, drawn small and in our green. */
export function WhatsAppMark({ className }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round">
      <path d="M4.2 19.8l1.1-3.9A8.2 8.2 0 1 1 8.4 19l-4.2.8z" />
      <path d="M9.1 8.6c.3-.6.7-.6 1-.5l.6 1.4c.1.3 0 .5-.2.7l-.4.5c.5 1 1.3 1.8 2.3 2.3l.5-.4c.2-.2.4-.3.7-.2l1.4.6c.1.3.1.7-.5 1-.6.4-1.4.5-2.2.2a7 7 0 0 1-3.6-3.6c-.3-.8-.2-1.6.4-2z" fill="currentColor" stroke="none" />
    </svg>
  );
}

/**
 * Call and WhatsApp for the other side of a job. Renders nothing until we're
 * allowed to read their number (people you share a job with) and they've added one.
 */
export function ContactButtons({ uid, name, jobTitle, className, block }) {
  const { data } = useContact(uid);
  const phone = data?.phone;
  if (!phone) return null;
  const wa = whatsappNumber(phone);
  const text = jobTitle
    ? t("Hi {name}, this is about the SwiftGig job “{job}”.", { name: (name || "").split(" ")[0], job: jobTitle })
    : t("Hi {name}, I found you on SwiftGig.", { name: (name || "").split(" ")[0] });
  return (
    <>
      <a href={`tel:${phone}`} className={cx(btn, block && "w-full", className)}>
        <Phone className="size-4" /> {t("Call")}
      </a>
      {wa && (
        <a href={`https://wa.me/${wa}?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer" className={cx(btn, block && "w-full", className)}>
          <WhatsAppMark className="size-[18px] text-[#1f7a4d]" /> {t("WhatsApp")}
        </a>
      )}
    </>
  );
}

import { t } from "../../i18n";
import { Link } from "react-router-dom";
import { Wordmark } from "../../components/ui";
import { Stamp, Ticket } from "../../components/brand";
import { LanguageRow } from "../../components/LanguagePicker";

/** A finished job, as an example of what SwiftGig is for. */
function SampleDocket() {
  return (
    <div className="mt-10 max-w-sm -rotate-[1.5deg]" aria-hidden="true">
      <Ticket
        stubSide="right"
        stub={
          <div className="flex h-full flex-col justify-center px-4 py-3">
            <p className="docket-label">{t("Paid")}</p>
            <p className="font-display text-[26px] leading-none">₹450</p>
            <p className="mt-1.5 font-mono text-[11px] text-muted">{t("No.")} 2817</p>
          </div>
        }
      >
        <div className="relative px-4 py-3.5">
          <p className="docket-label">{t("Plumbing · Bandra West")}</p>
          <p className="mt-1 font-display text-[22px]">{t("Flush tank keeps running")}</p>
          <p className="mt-0.5 text-[13px] text-muted">{t("Done by Vikram S. in 40 min")}</p>
          <Stamp className="absolute -right-3 top-2" size="sm">{t("Done")}</Stamp>
        </div>
      </Ticket>
    </div>
  );
}

const steps = () => [
  [t("Post what you need"), t("Say what the job is, where it is, and what you'll pay.")],
  [t("Someone nearby takes it"), t("A worker with the right skills accepts and messages you.")],
  [t("Pay them, rate them"), t("Pay the worker directly when it's done, then leave a rating.")],
];

export default function AuthLayout({ children }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <aside className="m-3 hidden flex-col justify-between rounded-[32px] border border-line bg-rail px-12 py-10 lg:flex xl:px-16">
        <Link to="/login" aria-label="SwiftGig">
          <Wordmark className="text-[22px]" />
        </Link>
        <div className="max-w-md">
          <h1 className="font-display text-[64px] xl:text-[76px]">
            {t("Get hired. Get recognised.")}
          </h1>
          <p className="mt-5 text-lg leading-relaxed text-ink-2">
            {t("Hire skilled people nearby — and every job they finish builds a Gig ID that's theirs to keep.")}
          </p>
          <SampleDocket />
          <ol className="mt-12 space-y-6">
            {steps().map(([title, b], i) => (
              <li key={title} className="grid grid-cols-[28px_1fr] gap-x-3">
                <span className="num pt-0.5 text-[15px] text-muted">{i + 1}.</span>
                <div>
                  <p className="font-medium">{title}</p>
                  <p className="text-muted">{b}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
        <p className="text-[13px] text-muted">{t("Free to use. No commission on what workers earn.")}</p>
      </aside>

      <div className="flex min-h-dvh flex-col px-5 py-6 sm:px-10 lg:py-10">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link to="/login" className="lg:hidden" aria-label="SwiftGig">
            <Wordmark />
          </Link>
          <LanguageRow className="lg:ml-auto" />
        </div>
        <div className="mx-auto flex w-full max-w-[380px] flex-1 flex-col justify-center py-10">{children}</div>
      </div>
    </div>
  );
}

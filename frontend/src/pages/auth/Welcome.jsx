import { Link } from "react-router-dom";
import { ArrowRight, Check } from "lucide-react";
import { t } from "../../i18n";
import { WheelMark, Wordmark } from "../../components/ui";
import { LanguageRow } from "../../components/LanguagePicker";

/**
 * The app's front door (Android app and installed web app). The website shows the
 * long landing page instead; an app should go straight to "who are you?".
 */
export default function Welcome() {
  return (
    <div className="flex min-h-dvh flex-col bg-paper text-ink">
      <header className="flex items-center justify-between px-5 pb-2 pt-4">
        <Wordmark className="!text-[24px]" />
      </header>

      <main className="flex flex-1 flex-col px-5 pb-6">
        <div className="fade-up relative mt-3 overflow-hidden rounded-[28px] bg-sunken shadow-card" style={{ aspectRatio: "4 / 3.2" }}>
          <img src="/landing/craft-hands.jpg" alt={t("A carpenter planing wood by hand")} className="kenburns size-full object-cover" />
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent p-4 pt-14">
            <span className="stamp animate-stamp bg-surface/95 text-[11px] text-good" style={{ animationDelay: "0.6s" }}>
              <Check className="size-3" strokeWidth={3} /> {t("Verified job")}
            </span>
          </div>
          <WheelMark className="welcome-wheel absolute right-4 top-4 size-11 text-white drop-shadow" />
        </div>

        <h1 className="fade-up lp-h mt-7 font-display text-[44px] leading-[0.95]" style={{ "--d": "100ms" }}>
          {t("Get hired.")}
          <br />
          <span className="text-accent-fill">{t("Get recognised.")}</span>
        </h1>
        <p className="fade-up mt-3 text-[16px] leading-relaxed text-ink-2" style={{ "--d": "180ms" }}>
          {t("Hire skilled people nearby — and every job they finish builds a Gig ID that's theirs to keep.")}
        </p>

        <div className="fade-up mt-auto space-y-3 pt-8" style={{ "--d": "260ms" }}>
          <Link
            to="/signup?role=worker"
            className="flex h-14 w-full items-center justify-between rounded-2xl bg-ink px-5 text-[17px] font-medium text-on-ink shadow-lift active:scale-[0.98]"
          >
            {t("Find work")}
            <ArrowRight className="size-5" />
          </Link>
          <Link
            to="/signup?role=customer"
            className="flex h-14 w-full items-center justify-between rounded-2xl border border-line-strong bg-surface px-5 text-[17px] font-medium active:scale-[0.98]"
          >
            {t("Hire someone")}
            <ArrowRight className="size-5 text-muted" />
          </Link>
          <p className="pt-2 text-center text-[15px] text-muted">
            {t("Already have one?")}{" "}
            <Link to="/login" className="font-medium text-ink underline decoration-line-strong underline-offset-4">
              {t("Sign in")}
            </Link>
          </p>
        </div>

        <div className="mt-6 flex justify-center">
          <LanguageRow />
        </div>
      </main>
    </div>
  );
}

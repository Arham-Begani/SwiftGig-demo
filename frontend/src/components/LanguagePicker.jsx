import { Languages } from "lucide-react";
import { LANGUAGES, rememberLanguageChoice, useI18n, t } from "../i18n";
import { cx } from "./ui";

// Works before the account code has loaded; LanguageSync saves the choice to the profile.
function useChooseLanguage() {
  const { lang, setLang } = useI18n();
  const choose = (code) => {
    if (code === lang) return;
    rememberLanguageChoice();
    setLang(code);
  };
  return { lang, choose };
}

/** Row of language names — shown before sign-in so nobody has to read English first. */
export function LanguageRow({ className }) {
  const { lang, choose } = useChooseLanguage();
  return (
    <nav aria-label="Language / भाषा" className={cx("scrollbar-none -mx-4 flex items-center gap-0.5 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0", className)}>
      <Languages className="mr-1 hidden size-4 shrink-0 text-muted sm:block" strokeWidth={1.75} aria-hidden="true" />
      {LANGUAGES.map((l) => (
        <button
          key={l.code}
          lang={l.code}
          onClick={() => choose(l.code)}
          aria-pressed={lang === l.code}
          className={cx(
            "flex min-h-10 shrink-0 items-center rounded-full px-2.5 text-[13.5px] transition-colors sm:min-h-8 sm:text-[14px]",
            lang === l.code ? "bg-ink font-medium text-on-ink" : "text-ink-2 hover:bg-hover hover:text-ink"
          )}
        >
          {l.name}
        </button>
      ))}
    </nav>
  );
}

/** Compact select for settings and menus. */
export function LanguageSelect({ className, id }) {
  const { lang, choose } = useChooseLanguage();
  return (
    <select
      id={id}
      value={lang}
      onChange={(e) => choose(e.target.value)}
      aria-label={t("Language")}
      className={cx(
        "h-11 w-full cursor-pointer appearance-none rounded-lg border border-line-strong bg-surface bg-[length:14px] bg-[right_10px_center] bg-no-repeat px-3 pr-8 text-[16px] sm:text-[15px] focus:border-ink focus:outline-none",
        className
      )}
      style={{ backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%236b6961' stroke-width='2'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")" }}
    >
      {LANGUAGES.map((l) => (
        <option key={l.code} value={l.code}>
          {l.name}{l.code !== "en" ? ` — ${l.english}` : ""}
        </option>
      ))}
    </select>
  );
}

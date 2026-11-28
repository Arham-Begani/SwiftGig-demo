import { useEffect } from "react";
import { Languages } from "lucide-react";
import { LANGUAGES, useI18n, t } from "../i18n";
import { useAuth } from "../context/AuthContext";
import { saveProfile } from "../lib/api";
import { cx } from "./ui";

function useChooseLanguage() {
  const { lang, setLang } = useI18n();
  const { me } = useAuth() || {};
  const choose = (code) => {
    if (code === lang) return;
    try {
      sessionStorage.setItem("sg-lang-chosen", "1");
    } catch {
      /* storage unavailable */
    }
    if (me?.uid) saveProfile(me.uid, { lang: code }).catch(() => {});
    setLang(code);
  };
  return { lang, choose };
}

/** Row of language names — shown before sign-in so nobody has to read English first. */
export function LanguageRow({ className }) {
  const { lang, choose } = useChooseLanguage();
  return (
    <nav aria-label="Language / भाषा" className={cx("flex flex-wrap items-center gap-x-1 gap-y-1", className)}>
      <Languages className="mr-1 size-4 text-muted" strokeWidth={1.75} aria-hidden="true" />
      {LANGUAGES.map((l) => (
        <button
          key={l.code}
          lang={l.code}
          onClick={() => choose(l.code)}
          aria-pressed={lang === l.code}
          className={cx(
            "rounded-full px-2.5 py-1 text-[14px] transition-colors",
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
        "h-11 w-full cursor-pointer appearance-none rounded-lg border border-line-strong bg-surface bg-[length:14px] bg-[right_10px_center] bg-no-repeat px-3 pr-8 text-[15px] focus:border-ink focus:outline-none",
        className
      )}
      style={{ backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%2374726a' stroke-width='2'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")" }}
    >
      {LANGUAGES.map((l) => (
        <option key={l.code} value={l.code}>
          {l.name}{l.code !== "en" ? ` — ${l.english}` : ""}
        </option>
      ))}
    </select>
  );
}

/** Adopts the language saved on the profile after sign-in (unless the user just picked one). */
export function LanguageSync() {
  const { lang, setLang } = useI18n();
  const { me } = useAuth();
  const saved = me?.lang;
  const uid = me?.uid;
  useEffect(() => {
    if (!uid) return;
    let chosenNow = false;
    try {
      chosenNow = sessionStorage.getItem("sg-lang-chosen") === "1";
    } catch {
      /* storage unavailable */
    }
    if (saved && saved !== lang && !chosenNow) setLang(saved);
    else if (!saved || (chosenNow && saved !== lang)) saveProfile(uid, { lang }).catch(() => {});
  }, [uid, saved, lang, setLang]);
  return null;
}

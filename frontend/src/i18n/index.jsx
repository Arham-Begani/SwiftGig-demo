/* eslint-disable react-refresh/only-export-components */
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

/*
 * Tiny gettext-style i18n.
 *   t("Mark as done")                         → translated string (falls back to English)
 *   t("{name} accepted your job", { name })   → with interpolation
 *   tn(n, "{n} job", "{n} jobs")              → plural (English source has one/other)
 * Dictionaries map the English source string to the translation and are lazy-loaded.
 */

export const LANGUAGES = [
  { code: "en", name: "English", english: "English" },
  { code: "hi", name: "हिन्दी", english: "Hindi" },
  { code: "mr", name: "मराठी", english: "Marathi" },
  { code: "bn", name: "বাংলা", english: "Bengali" },
  { code: "ta", name: "தமிழ்", english: "Tamil" },
  { code: "te", name: "తెలుగు", english: "Telugu" },
];

const loaders = {
  hi: () => import("./locales/hi.js"),
  mr: () => import("./locales/mr.js"),
  bn: () => import("./locales/bn.js"),
  ta: () => import("./locales/ta.js"),
  te: () => import("./locales/te.js"),
};

let dict = {};
let currentLang = "en";

export function getLang() {
  return currentLang;
}
/** BCP-47 locale for Intl APIs, e.g. "hi-IN". */
export function locale() {
  return `${currentLang}-IN`;
}

function interpolate(s, vars) {
  if (!vars) return s;
  return s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] !== undefined && vars[k] !== null ? String(vars[k]) : m));
}

export function t(source, vars) {
  return interpolate(dict[source] || source, vars);
}

export function tn(n, one, other, vars) {
  return t(n === 1 ? one : other, { n, ...vars });
}

const STORAGE_KEY = "sg-lang";

function initialLang() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved && LANGUAGES.some((l) => l.code === saved)) return saved;
  } catch {
    /* storage unavailable */
  }
  const nav = (navigator.languages || [navigator.language || "en"]).map((l) => l.slice(0, 2));
  return nav.find((c) => LANGUAGES.some((l) => l.code === c)) || "en";
}

const I18nContext = createContext({ lang: "en", setLang: () => {} });

export function I18nProvider({ children }) {
  const [lang, setLangState] = useState(initialLang);
  const [ready, setReady] = useState(lang === "en");

  useEffect(() => {
    let cancelled = false;
    const apply = (d) => {
      if (cancelled) return;
      dict = d;
      currentLang = lang;
      document.documentElement.lang = lang;
      setReady(true);
    };
    if (lang === "en") apply({});
    else {
      setReady(false);
      loaders[lang]()
        .then((m) => apply(m.default))
        .catch(() => apply({}));
    }
    return () => {
      cancelled = true;
    };
  }, [lang]);

  const setLang = useCallback((code) => {
    if (code === currentLang || !LANGUAGES.some((l) => l.code === code)) return;
    try {
      localStorage.setItem(STORAGE_KEY, code);
    } catch {
      /* storage unavailable */
    }
    setReady(false);
    setLangState(code);
  }, []);

  const value = useMemo(() => ({ lang, setLang }), [lang, setLang]);
  if (!ready) return null;
  // Re-mount on language change so every string (including ones produced outside React) re-renders.
  return (
    <I18nContext.Provider value={value}>
      <div key={lang} className="contents">{children}</div>
    </I18nContext.Provider>
  );
}

const CHOSEN_KEY = "sg-lang-chosen";
/** Was a language picked by hand in this visit? Then it wins over the one saved on the profile. */
export function languageChosenNow() {
  try {
    return sessionStorage.getItem(CHOSEN_KEY) === "1";
  } catch {
    return false;
  }
}
export function rememberLanguageChoice() {
  try {
    sessionStorage.setItem(CHOSEN_KEY, "1");
  } catch {
    /* storage unavailable */
  }
}

export const useI18n = () => useContext(I18nContext);

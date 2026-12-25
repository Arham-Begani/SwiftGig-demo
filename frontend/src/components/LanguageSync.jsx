import { useEffect } from "react";
import { useAuth } from "../context/AuthContext";
import { languageChosenNow, useI18n } from "../i18n";
import { saveProfile } from "../lib/api";

/**
 * Keeps the language on the profile and on this phone the same: a language picked in
 * this visit is saved to the profile, otherwise the profile's language is used here.
 */
export default function LanguageSync() {
  const { lang, setLang } = useI18n();
  const { me } = useAuth();
  const saved = me?.lang;
  const uid = me?.uid;
  useEffect(() => {
    if (!uid) return;
    const chosenNow = languageChosenNow();
    if (saved && saved !== lang && !chosenNow) setLang(saved);
    else if (!saved || (chosenNow && saved !== lang)) saveProfile(uid, { lang }).catch(() => {});
  }, [uid, saved, lang, setLang]);
  return null;
}

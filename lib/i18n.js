"use client";
// Lingue: inglese con passaggio all'italiano. Il codice usa solo chiavi, es. t("home.title").
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import en from "@/messages/en.json";
import it from "@/messages/it.json";
import { onProfile, saveProfile } from "./sync";
import { updateSettings } from "./settings";

const MESSAGES = { en, it };
const KEY = "exp.lang";
const I18nContext = createContext(null);

function lookup(obj, key) {
  return key.split(".").reduce((o, k) => (o == null ? undefined : o[k]), obj);
}

export function I18nProvider({ children }) {
  const [lang, setLangState] = useState("en");

  useEffect(() => {
    let saved = null;
    try { saved = localStorage.getItem(KEY); } catch {}
    const initial = saved || (navigator.language?.toLowerCase().startsWith("it") ? "it" : "en");
    setLangState(initial);
  }, []);

  useEffect(() => { document.documentElement.lang = lang; }, [lang]);

  const setLang = useCallback((l, { fromCloud = false } = {}) => {
    setLangState(l);
    try { localStorage.setItem(KEY, l); } catch {}
    if (!fromCloud) saveProfile({ language: l });
  }, []);

  // all'accesso: lingua e nome salvati nel profilo valgono su tutti i dispositivi
  useEffect(() => {
    onProfile((p) => {
      if (p.language === "en" || p.language === "it") setLang(p.language, { fromCloud: true });
      if (p.name) updateSettings({ name: p.name });
      if (p.first_name && p.last_name && p.birth_date)
        updateSettings({ firstName: p.first_name, lastName: p.last_name, birthDate: p.birth_date, email: p.email || "", registered: true });
    });
  }, [setLang]);

  const value = useMemo(() => {
    const locale = lang === "it" ? "it-IT" : "en-GB";
    const t = (key, vars) => {
      let s = lookup(MESSAGES[lang], key) ?? lookup(MESSAGES.en, key) ?? key;
      if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, v);
      return s;
    };
    const fmtDate = (iso, opts = { day: "numeric", month: "short", year: "numeric" }) => {
      if (!iso) return "";
      const d = new Date(iso.length === 10 ? iso + "T12:00:00" : iso);
      return new Intl.DateTimeFormat(lang === "it" ? "it-IT" : "en-US", opts).format(d);
    };
    const fmtNum = (n, digits = 0) =>
      new Intl.NumberFormat(locale, { maximumFractionDigits: digits, minimumFractionDigits: digits }).format(n);
    return { lang, setLang, t, fmtDate, fmtNum };
  }, [lang, setLang]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  return useContext(I18nContext);
}

// Nome del luogo nella lingua scelta (name_it se presente)
export function placeName(place, lang) {
  if (!place) return "";
  return (lang === "it" && place.name_it) || place.name_en;
}

"use client";
// 2.6 – Suggerimenti e problemi: i messaggi vanno nella tabella "feedback" di Supabase
// (vedi 03-database/migrazione-2.6.sql). Ognuno legge solo i propri.
import { supabase } from "./supabase";

export const APP_VERSION = "2.7";
// Versione del pacchetto per Google Play (versionName del file .aab): aggiornala quando carichi un nuovo .aab
export const ANDROID_VERSION = "1.0.0.0";
// L'app di Google Play (TWA) apre il sito con referrer android-app://…: lo si ricorda per tutta la sessione
export function inAndroidApp() {
  try {
    if (document.referrer.startsWith("android-app://com.experiencesatlas.app")) sessionStorage.setItem("exp.twa", "1");
    return sessionStorage.getItem("exp.twa") === "1";
  } catch { return false; }
}

export function deviceInfo(settings, lang) {
  return {
    app: APP_VERSION, lang, theme: settings.theme || "dark",
    ua: navigator.userAgent.slice(0, 300),
    screen: `${window.screen?.width || 0}x${window.screen?.height || 0}`,
    standalone: !!(window.matchMedia?.("(display-mode: standalone)").matches || window.navigator.standalone),
    android: inAndroidApp() ? ANDROID_VERSION : false, // aperta dall'app di Google Play
    outbox: (() => { try { const o = Object.values(JSON.parse(localStorage.getItem("exp.outbox") || "{}")); return { n: o.length, stuck: o.filter((e) => (e.tries || 0) >= 3).map((e) => e.store) }; } catch { return null; } })(),
  };
}

export async function sendFeedback({ kind, message, contactOk, device }) {
  const sb = supabase();
  if (!sb) throw new Error("no_cloud");
  const { error } = await sb.from("feedback").insert({ kind, message: message.trim().slice(0, 4000), contact_ok: !!contactOk, device: device || null });
  if (error) throw error;
}

export async function myFeedback() {
  const sb = supabase();
  if (!sb) return [];
  const { data, error } = await sb.from("feedback").select("id, kind, message, status, created_at").order("created_at", { ascending: false }).limit(20);
  if (error) throw error;
  return data || [];
}

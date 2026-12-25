"use client";
// 2.6 – Suggerimenti e problemi: i messaggi vanno nella tabella "feedback" di Supabase
// (vedi 03-database/migrazione-2.6.sql). Ognuno legge solo i propri.
import { supabase } from "./supabase";

export const APP_VERSION = "2.7";

export function deviceInfo(settings, lang) {
  return {
    app: APP_VERSION, lang, theme: settings.theme || "dark",
    ua: navigator.userAgent.slice(0, 300),
    screen: `${window.screen?.width || 0}x${window.screen?.height || 0}`,
    standalone: !!(window.matchMedia?.("(display-mode: standalone)").matches || window.navigator.standalone),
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

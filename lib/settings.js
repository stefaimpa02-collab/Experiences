"use client";
// Preferenze dell'utente (salvate sul dispositivo)
import { useSyncExternalStore } from "react";

const KEY = "exp.settings";
// name = "Nome Cognome" (usato nell'avatar); i dati della registrazione restano sul dispositivo e nel profilo cloud
const DEFAULTS = { name: "", firstName: "", lastName: "", email: "", registered: false, units: "km", badgeNotifications: true, autoRotate: true, tourDone: false, theme: "dark" }; // theme: "dark" (scuro) | "sky" (D · Spazio e cielo)
let current = DEFAULTS;
let loaded = false;
const listeners = new Set();

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try { current = { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) || "{}") }; } catch {}
  current = { ...current, _loaded: true };
}

export function useSettings() {
  return useSyncExternalStore(
    (l) => { listeners.add(l); return () => listeners.delete(l); },
    () => { load(); return current; },
    () => DEFAULTS
  );
}

export function updateSettings(patch) {
  load();
  current = { ...current, ...patch };
  try { const { _loaded, ...keep } = current; localStorage.setItem(KEY, JSON.stringify(keep)); } catch {}
  listeners.forEach((l) => l());
}

// Dopo l'uscita dall'account: si torna alle impostazioni iniziali (la registrazione va rifatta o si accede di nuovo)
export function resetSettings() {
  current = { ...DEFAULTS, _loaded: true };
  loaded = true;
  try { localStorage.removeItem(KEY); } catch {}
  listeners.forEach((l) => l());
}

// Profilo completo = registrazione fatta (nome, cognome, email). Dalla 2.0 niente data di nascita:
// si conferma solo di avere almeno 16 anni (vedi /welcome)
export const profileComplete = (s) => Boolean(s.registered && s.firstName && s.lastName && s.email);

// Campi del profilo cloud (tabella profiles) a partire dalle impostazioni
export const profileFields = (s) => ({
  first_name: s.firstName || null, last_name: s.lastName || null,
  email: s.email || null, name: [s.firstName, s.lastName].filter(Boolean).join(" ") || s.name || "",
});

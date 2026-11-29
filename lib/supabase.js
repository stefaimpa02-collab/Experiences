"use client";
// Client Supabase. Le chiavi stanno in .env.local (vedi .env.example).
// Senza chiavi l'app funziona lo stesso, con i dati solo sul dispositivo.
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export const supabaseConfigured = Boolean(url && key);

let client = null;
export function supabase() {
  if (!supabaseConfigured || typeof window === "undefined") return null;
  if (!client) client = createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
  return client;
}

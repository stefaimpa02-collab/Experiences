"use client";
// Sincronizzazione con Supabase.
// L'app scrive sempre prima sul dispositivo (funziona anche offline); ogni modifica finisce
// in una coda ("outbox") che viene inviata a Supabase appena c'è un utente collegato e la rete.
// All'accesso si scaricano i dati del cloud: vince la versione modificata più di recente.
import { useSyncExternalStore } from "react";
import { supabase, supabaseConfigured } from "./supabase";
import { localGet, localGetAll, localWrite, setChangeHandler } from "./db";
import { profileFields, resetSettings } from "./settings";

const OUTBOX_KEY = "exp.outbox";
const BUCKET = "media";
const PUT_ORDER = ["categories", "places", "trips", "visits", "routes", "media", "goals", "badges"];
const DELETE_ORDER = ["media", "visits", "routes", "trips", "goals", "badges", "categories"];

// ---- stato osservabile dai componenti ----
let state = { configured: supabaseConfigured, user: null, ready: !supabaseConfigured, syncing: false, lastSync: null, pending: 0, stuck: 0, error: null, recovery: false };
const listeners = new Set();
function set(patch) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}
export function useSync() {
  return useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => state, () => state);
}

// ---- coda delle modifiche ----
let seq = 0;
function readOutbox() {
  try { return JSON.parse(localStorage.getItem(OUTBOX_KEY) || "{}"); } catch { return {}; }
}
// M-04 (QA 24/12): una modifica che il cloud rifiuta 3 volte di fila è "bloccata": resta in coda
// (si riprova a ogni sincronizzazione) ma viene contata a parte, e "Sincronizzato" non compare più.
const STUCK_AFTER = 3;
function counts(o) {
  const all = Object.values(o);
  const stuck = all.filter((e) => (e.tries || 0) >= STUCK_AFTER).length;
  return { pending: all.length - stuck, stuck };
}
function writeOutbox(o) {
  try { localStorage.setItem(OUTBOX_KEY, JSON.stringify(o)); } catch {}
  set(counts(o));
}
function bumpTries(entries) {
  if (!entries.length) return;
  const o = readOutbox();
  for (const e of entries) {
    const k = `${e.store}:${e.id}`;
    if (o[k]?.seq === e.seq) o[k] = { ...o[k], tries: (o[k].tries || 0) + 1 };
  }
  writeOutbox(o);
}
function enqueue(ops) {
  const o = readOutbox();
  for (const op of ops) o[`${op.store}:${op.id}`] = { ...op, seq: Date.now() + "-" + seq++, tries: 0 };
  writeOutbox(o);
  scheduleFlush();
}
export function clearOutbox() { writeOutbox({}); }

let timer = null;
function scheduleFlush(delay = 800) {
  if (!state.user) return;
  clearTimeout(timer);
  timer = setTimeout(() => flush().catch((e) => set({ error: String(e.message || e) })), delay);
}

// ---- conversione tra record locali e righe del database ----
const nn = (v) => (v === undefined || v === "" ? null : v);
function toRemote(store, r, uid) {
  switch (store) {
    case "places":
      return {
        id: r.id, name_en: r.name_en, name_it: nn(r.name_it), category: r.category, lat: r.lat, lng: r.lng,
        address: nn(r.address), city: nn(r.city), country: nn(r.country),
        country_code: r.country_code && r.country_code.length === 2 ? r.country_code : null,
        details: r.details || {}, external_id: nn(r.external_id), created_at: r.created_at, updated_at: r.updated_at,
      };
    case "categories":
      return { id: r.id, user_id: uid, name: r.name, icon: r.icon, color: r.color, created_at: r.created_at, updated_at: r.updated_at };
    case "trips":
      // shared_by (2.6, "fatto con Marco") solo se c'è: così chi non ha la colonna nel database non si blocca
      return { id: r.id, user_id: uid, name: r.name, start_date: nn(r.start_date), end_date: nn(r.end_date), gpx_url: nn(r.gpx_url), updated_at: r.updated_at, ...(r.shared_by ? { shared_by: r.shared_by } : {}) };
    case "visits":
      return {
        id: r.id, user_id: uid, place_id: r.place_id, trip_id: nn(r.trip_id), visited_on: r.visited_on, rating: nn(r.rating),
        notes: nn(r.notes), price: r.price ?? null, with_whom: nn(r.with_whom), details: r.details || {}, created_at: r.created_at, updated_at: r.updated_at,
      };
    case "routes":
      return {
        id: r.id, user_id: uid, trip_id: nn(r.trip_id), name: r.name, type: r.type, date: nn(r.date), notes: nn(r.notes),
        points: r.points, distance_km: r.distance_km ?? null, elevation_gain: r.elevation_gain ?? null, duration_s: r.duration_s ?? null,
        source: nn(r.source), waypoints: r.waypoints || null, created_at: r.created_at, updated_at: r.updated_at,
        ...(r.shared_by ? { shared_by: r.shared_by } : {}),
      };
    case "goals":
      return { id: r.id, user_id: uid, kind: r.kind, title: nn(r.title), target: r.target ?? null, due_date: nn(r.due_date), done: !!r.done, updated_at: r.updated_at };
    case "badges":
      return { user_id: uid, badge_key: r.key, earned_at: r.earned_at };
    case "media":
      return { id: r.id, user_id: uid, visit_id: r.visit_id, url: mediaPath(uid, r.id), created_at: r.created_at };
  }
}

function fromRemote(store, r) {
  const base = { _synced: true };
  switch (store) {
    case "places": {
      const { location, created_by, ...rest } = r;
      return { ...rest, ...base, country_code: r.country_code || "", details: r.details || {} };
    }
    case "trips": { const { user_id, ...rest } = r; return { ...rest, ...base }; }
    case "categories": { const { user_id, ...rest } = r; return { ...rest, ...base }; }
    case "visits": { const { user_id, ...rest } = r; return { ...rest, ...base, price: r.price == null ? null : Number(r.price), notes: r.notes || "", with_whom: r.with_whom || "" }; }
    case "goals": { const { user_id, ...rest } = r; return { ...rest, ...base }; }
    case "routes": { const { user_id, ...rest } = r; return { ...rest, ...base, notes: r.notes || "", distance_km: r.distance_km == null ? null : Number(r.distance_km) }; }
    case "badges": return { key: r.badge_key, earned_at: r.earned_at, updated_at: r.earned_at, ...base };
  }
}

const mediaPath = (uid, id) => `${uid}/${id}.jpg`;
const TABLE = { categories: "categories", places: "places", trips: "trips", visits: "visits", routes: "routes", goals: "goals", badges: "user_badges", media: "media" };

// ---- invio delle modifiche ----
let flushing = null;
export function flush() {
  if (!flushing) flushing = doFlush().finally(() => { flushing = null; });
  return flushing;
}

async function markSynced(store, sent) {
  const cur = await localGet(store, store === "badges" ? sent.key : sent.id);
  if (cur && cur.updated_at === sent.updated_at && !cur._synced) await localWrite({ [store]: [{ ...cur, _synced: true }] });
}

function dropFromOutbox(entries) {
  const o = readOutbox();
  for (const e of entries) {
    const k = `${e.store}:${e.id}`;
    if (o[k]?.seq === e.seq) delete o[k];
  }
  writeOutbox(o);
}

async function upsertRows(table, rows, onConflict) {
  if (!rows.length) return [];
  const sb = supabase();
  const { error } = await sb.from(table).upsert(rows, onConflict ? { onConflict } : undefined);
  if (!error) return rows;
  // se una riga non passa (es. luogo creato da un altro utente), prova una alla volta
  const ok = [];
  for (const row of rows) {
    const r = await sb.from(table).upsert(row, onConflict ? { onConflict } : undefined);
    if (r.error) console.warn(`[sync] ${table}`, r.error.message, row);
    else ok.push(row);
  }
  return ok;
}

async function doFlush() {
  const sb = supabase();
  const uid = state.user?.id;
  if (!sb || !uid || (typeof navigator !== "undefined" && navigator.onLine === false)) return;
  const entries = Object.values(readOutbox());
  if (!entries.length) return;
  set({ syncing: true, error: null });
  try {
    for (const store of PUT_ORDER) {
      const batch = entries.filter((e) => e.op === "put" && e.store === store);
      if (!batch.length) continue;
      const recs = (await Promise.all(batch.map((e) => localGet(store, e.id)))).filter(Boolean);
      const done = [];

      if (store === "media") {
        for (const r of recs) {
          const up = await sb.storage.from(BUCKET).upload(mediaPath(uid, r.id), r.blob, { upsert: true, contentType: r.blob.type || "image/jpeg" });
          if (up.error) { console.warn("[sync] upload", up.error.message); continue; }
          const ok = await upsertRows("media", [toRemote("media", r, uid)]);
          if (ok.length) done.push(r);
        }
      } else {
        const rows = recs.map((r) => toRemote(store, r, uid));
        const ok = new Set((await upsertRows(TABLE[store], rows, store === "badges" ? "user_id,badge_key" : undefined)).map((r) => r.id || r.badge_key));
        done.push(...recs.filter((r) => ok.has(store === "badges" ? r.key : r.id)));
        if (store === "places") {
          const wish = done.filter((p) => p.wish).map((p) => ({ user_id: uid, place_id: p.id }));
          const notWish = done.filter((p) => !p.wish).map((p) => p.id);
          if (wish.length) await sb.from("wishlist").upsert(wish, { onConflict: "user_id,place_id" });
          if (notWish.length) await sb.from("wishlist").delete().eq("user_id", uid).in("place_id", notWish);
        }
      }
      for (const r of done) await markSynced(store, r);
      const doneIds = new Set(done.map((r) => (store === "badges" ? r.key : r.id)));
      const missing = new Set(batch.filter((e) => !recs.find((r) => (store === "badges" ? r.key : r.id) === e.id)).map((e) => e.id));
      dropFromOutbox(batch.filter((e) => doneIds.has(e.id) || missing.has(e.id)));
      bumpTries(batch.filter((e) => !doneIds.has(e.id) && !missing.has(e.id)));
    }

    for (const store of DELETE_ORDER) {
      const batch = entries.filter((e) => e.op === "delete" && e.store === store);
      if (!batch.length) continue;
      const ids = batch.map((e) => e.id);
      const q = sb.from(TABLE[store]).delete();
      const { error } = store === "badges" ? await q.eq("user_id", uid).in("badge_key", ids) : await q.in("id", ids);
      if (error) { console.warn("[sync] delete", store, error.message); bumpTries(batch); continue; }
      if (store === "media") await sb.storage.from(BUCKET).remove(ids.map((id) => mediaPath(uid, id)));
      dropFromOutbox(batch);
    }
    set({ syncing: false, lastSync: new Date().toISOString() });
  } catch (e) {
    set({ syncing: false, error: String(e.message || e) });
    throw e;
  }
}

// ---- download dal cloud ----
async function fetchAll(build) {
  const out = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await build().range(from, from + 999);
    if (error) throw error;
    out.push(...data);
    if (data.length < 1000) return out;
  }
}

async function pull() {
  const sb = supabase();
  const uid = state.user?.id;
  if (!sb || !uid) return;
  const [visits, trips, goals, badges, wishlist, media, profile, categories, routes] = await Promise.all([
    fetchAll(() => sb.from("visits").select("*").eq("user_id", uid)),
    fetchAll(() => sb.from("trips").select("*").eq("user_id", uid)),
    fetchAll(() => sb.from("goals").select("*").eq("user_id", uid)),
    fetchAll(() => sb.from("user_badges").select("*").eq("user_id", uid)),
    fetchAll(() => sb.from("wishlist").select("*").eq("user_id", uid)),
    fetchAll(() => sb.from("media").select("*").eq("user_id", uid)),
    sb.from("profiles").select("*").eq("id", uid).maybeSingle(),
    fetchAll(() => sb.from("categories").select("*").eq("user_id", uid)),
    fetchAll(() => sb.from("routes").select("*").eq("user_id", uid)).catch((e) => { console.warn("[sync] routes (rieseguire schema.sql?)", e.message); return null; }),
  ]);
  const ids = [...new Set([...visits.map((v) => v.place_id), ...wishlist.map((w) => w.place_id)])];
  const places = await fetchAll(() => sb.from("places").select("*").eq("created_by", uid));
  for (let i = 0; i < ids.length; i += 150) {
    const { data, error } = await sb.from("places").select("*").in("id", ids.slice(i, i + 150));
    if (error) throw error;
    for (const p of data) if (!places.find((x) => x.id === p.id)) places.push(p);
  }

  const outbox = readOutbox();
  const queued = (store, id) => Boolean(outbox[`${store}:${id}`]);
  const wishSet = new Set(wishlist.map((w) => w.place_id));
  const puts = {};
  const deletes = {};
  const newer = (a, b) => !b || new Date(a || 0) > new Date(b || 0);

  const merge = (store, rows, keyName, extra) => {
    return (async () => {
      const local = new Map((await localGetAll(store)).map((r) => [r[keyName], r]));
      const remoteKeys = new Set();
      for (const row of rows) {
        const rec = { ...fromRemote(store, row), ...(extra ? extra(row) : {}) };
        const k = rec[keyName];
        remoteKeys.add(k);
        if (queued(store, k)) continue;
        const cur = local.get(k);
        const changedWish = store === "places" && cur && cur.wish !== rec.wish;
        if (!cur || changedWish || newer(rec.updated_at, cur.updated_at))
          (puts[store] ||= []).push(cur ? { ...cur, ...rec } : rec);
      }
      for (const [k, r] of local) if (r._synced && !remoteKeys.has(k) && !queued(store, k)) (deletes[store] ||= []).push(k);
    })();
  };

  await Promise.all([
    merge("places", places, "id", (row) => ({ wish: wishSet.has(row.id) })),
    merge("trips", trips, "id"),
    merge("categories", categories, "id"),
    merge("visits", visits, "id"),
    merge("goals", goals, "id"),
    ...(routes ? [merge("routes", routes, "id")] : []),
    merge("badges", badges, "key"),
  ]);

  // foto: scarica quelle che mancano su questo dispositivo
  const localMedia = new Map((await localGetAll("media")).map((m) => [m.id, m]));
  const remoteMedia = new Set(media.map((m) => m.id));
  for (const m of media) {
    if (localMedia.has(m.id) || queued("media", m.id)) continue;
    const { data: blob, error } = await sb.storage.from(BUCKET).download(m.url);
    if (error) { console.warn("[sync] download", error.message); continue; }
    (puts.media ||= []).push({ id: m.id, visit_id: m.visit_id, blob, created_at: m.created_at, updated_at: m.created_at, _synced: true });
  }
  for (const [id, m] of localMedia) if (m._synced && !remoteMedia.has(id) && !queued("media", id)) (deletes.media ||= []).push(id);

  if (Object.keys(puts).length || Object.keys(deletes).length) await localWrite(puts, deletes);
  const p = profile.data;
  if (p && Math.abs(new Date(p.updated_at) - new Date(p.created_at)) < 2000) {
    // profilo appena creato: vale quello che c'è già su questo dispositivo
    let lang = null, local = {};
    try { lang = localStorage.getItem("exp.lang"); local = JSON.parse(localStorage.getItem("exp.settings") || "{}"); } catch {}
    const fromDevice = profileFields(local);
    // non sovrascrivere con valori vuoti quello che è arrivato dalla registrazione (metadati dell'utente)
    for (const k of Object.keys(fromDevice)) if (!fromDevice[k] && p[k]) delete fromDevice[k];
    saveProfile({ ...(lang ? { language: lang } : {}), ...fromDevice });
    if (p.first_name && !local.registered) profileHandler?.(p);
  } else if (p) profileHandler?.(p);
}

// I record creati prima dell'accesso (o quando Supabase non era configurato) vanno inviati
async function enqueueUnsynced() {
  const ops = [];
  for (const store of PUT_ORDER)
    for (const r of await localGetAll(store)) if (!r._synced) ops.push({ op: "put", store, id: store === "badges" ? r.key : r.id });
  if (ops.length) enqueue(ops);
}

export async function syncNow() {
  if (!state.user) return;
  set({ syncing: true, error: null });
  try {
    await enqueueUnsynced();
    await flush();
    await pull();
    set({ syncing: false, lastSync: new Date().toISOString() });
  } catch (e) {
    console.error("[sync]", e);
    set({ syncing: false, error: String(e.message || e) });
  }
}

// ---- profilo (nome e lingua) ----
let profileHandler = null;
export function onProfile(fn) { profileHandler = fn; }
let profileTimer = null;
let profilePatch = {};
export function saveProfile(patch) {
  const sb = supabase();
  if (!sb || !state.user) return;
  profilePatch = { ...profilePatch, ...patch };
  clearTimeout(profileTimer);
  profileTimer = setTimeout(async () => {
    const body = { id: state.user.id, ...profilePatch, updated_at: new Date().toISOString() };
    profilePatch = {};
    const { error } = await sb.from("profiles").upsert(body);
    if (error) console.warn("[sync] profile", error.message);
  }, 800);
}

// ---- accesso ----
// Accesso con link via email. Con `profile` (registrazione) crea l'utente e salva nome, cognome e data di nascita
// nei suoi metadati: il database li copia nella tabella profiles (vedi schema.sql)
// `createUser: false` (schermata "Accedi"): un'email mai registrata non crea un account vuoto
export async function signInWithEmail(email, profile = null, { createUser = true } = {}) {
  const sb = supabase();
  const options = { emailRedirectTo: window.location.origin, shouldCreateUser: createUser };
  if (profile) options.data = profile;
  const { error } = await sb.auth.signInWithOtp({ email, options });
  if (error) throw error;
}

// ---- accesso con email e password (dalla 1.3) ----
// Registrazione: crea l'utente con password e salva nome, cognome e data di nascita nei metadati
// (il database li copia nella tabella profiles). Se in Supabase è attiva la conferma dell'email,
// la sessione arriva solo dopo aver aperto il link: in quel caso `needsConfirm` è true.
export async function signUpWithPassword(email, password, profile) {
  const sb = supabase();
  const { data, error } = await sb.auth.signUp({ email, password, options: { data: profile, emailRedirectTo: window.location.origin } });
  if (error) throw error;
  // email già registrata: Supabase restituisce un utente senza identità (non lo dice apertamente per privacy)
  if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
    const e = new Error("already_registered"); e.code = "already_registered"; throw e;
  }
  return { needsConfirm: !data.session };
}

export async function signInWithPassword(email, password) {
  const { error } = await supabase().auth.signInWithPassword({ email, password });
  if (error) throw error;
}

// Password dimenticata: arriva un link che apre /reset per sceglierne una nuova
export async function sendPasswordReset(email) {
  const { error } = await supabase().auth.resetPasswordForEmail(email, { redirectTo: window.location.origin + "/reset" });
  if (error) throw error;
}

export async function updatePassword(password) {
  const { error } = await supabase().auth.updateUser({ password });
  if (error) throw error;
  set({ recovery: false });
}

// Uscita: prima invia le modifiche in coda, poi svuota questo dispositivo.
// I dati restano nell'account e tornano al prossimo accesso.
// Restituisce false se ci sono modifiche non inviate (es. offline) e `force` non è attivo.
export async function signOut({ force = false } = {}) {
  const sb = supabase();
  if (!sb) return true;
  if (state.user) {
    try { await enqueueUnsynced(); await flush(); } catch {}
    if (!force && Object.keys(readOutbox()).length > 0) return false;
  }
  await sb.auth.signOut();
  clearOutbox();
  const { clearAll } = await import("./db");
  await clearAll();
  try { localStorage.removeItem("exp.recording"); } catch {}
  resetSettings();
  return true;
}

// Eliminazione dell'account (2.0): cancella per sempre l'account e tutti i suoi dati.
// 1) foto nello spazio "media" (cartella <user_id>/), con le API dello Storage
// 2) funzione delete_my_account del database (visite, luoghi solo suoi, profilo e tutto il resto)
// 3) svuota questo dispositivo, come all'uscita. Serve la rete: offline lancia un errore.
export async function deleteAccount() {
  const sb = supabase();
  if (!sb || !state.user) throw new Error("not_signed_in");
  if (typeof navigator !== "undefined" && navigator.onLine === false) { const e = new Error("offline"); e.code = "offline"; throw e; }
  const uid = state.user.id;
  clearTimeout(timer); // nessun invio mentre si cancella
  for (;;) {
    const { data, error } = await sb.storage.from(BUCKET).list(uid, { limit: 1000 });
    if (error) throw error;
    if (!data?.length) break;
    const { error: rmErr } = await sb.storage.from(BUCKET).remove(data.map((f) => `${uid}/${f.name}`));
    if (rmErr) throw rmErr;
    if (data.length < 1000) break;
  }
  const { error } = await sb.rpc("delete_my_account");
  if (error) throw error;
  try { await sb.auth.signOut({ scope: "local" }); } catch {}
  clearOutbox();
  const { clearAll } = await import("./db");
  await clearAll();
  try { localStorage.removeItem("exp.recording"); } catch {}
  resetSettings();
  set({ user: null, lastSync: null, pending: 0, stuck: 0, error: null });
}

let started = false;
export function startSync() {
  if (started || typeof window === "undefined") return;
  started = true;
  set(counts(readOutbox()));
  setChangeHandler(enqueue);
  const sb = supabase();
  if (!sb) return;
  sb.auth.getSession().then(({ data }) => {
    set({ user: data.session?.user || null, ready: true });
    if (data.session) syncNow();
  });
  sb.auth.onAuthStateChange((event, session) => {
    const prev = state.user?.id;
    set({ user: session?.user || null, ready: true, ...(event === "PASSWORD_RECOVERY" ? { recovery: true } : {}) });
    if (session && session.user.id !== prev) syncNow();
  });
  window.addEventListener("online", () => scheduleFlush(0));
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && state.user) syncNow(); });
}

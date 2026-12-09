"use client";
// Archivio locale (IndexedDB). Le tabelle ricalcano 03-database/schema.sql,
// così il passaggio a Supabase richiederà di cambiare solo questo file.
import { openDB } from "idb";
import { useEffect, useState, useSyncExternalStore } from "react";

const DB_NAME = "experiences";
const STORES = ["places", "visits", "trips", "goals", "media", "badges", "categories", "routes"];

let dbPromise;
function db() {
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, 3, {
      upgrade(d, oldVersion) {
        if (oldVersion < 1) {
          d.createObjectStore("places", { keyPath: "id" });
          const v = d.createObjectStore("visits", { keyPath: "id" });
          v.createIndex("place_id", "place_id");
          d.createObjectStore("trips", { keyPath: "id" });
          d.createObjectStore("goals", { keyPath: "id" });
          const m = d.createObjectStore("media", { keyPath: "id" });
          m.createIndex("visit_id", "visit_id");
          d.createObjectStore("badges", { keyPath: "key" }); // user_badges
        }
        // v2: categorie personalizzate
        if (oldVersion < 2) d.createObjectStore("categories", { keyPath: "id" });
        // v3 (1.3): percorsi (trekking, moto, auto, bici)
        if (oldVersion < 3) d.createObjectStore("routes", { keyPath: "id" });
      },
    });
  }
  return dbPromise;
}

// crypto.randomUUID esiste solo su HTTPS o localhost: dal telefono in Wi-Fi (http://192.168…) serve un'alternativa
export const uid = () => {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40; b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
};
export const now = () => new Date().toISOString();

// ---- cache in memoria + notifiche ai componenti ----
const EMPTY = { ready: false, places: [], visits: [], trips: [], goals: [], badges: [], categories: [], routes: [] };
let snapshot = EMPTY;
const listeners = new Set();
let loading = null;

async function reload() {
  const d = await db();
  const [places, visits, trips, goals, badges, categories, routes] = await Promise.all(
    ["places", "visits", "trips", "goals", "badges", "categories", "routes"].map((s) => d.getAll(s))
  );
  routes.sort((a, b) => (b.date || "").localeCompare(a.date || "") || (b.created_at || "").localeCompare(a.created_at || ""));
  visits.sort((a, b) => (b.visited_on || "").localeCompare(a.visited_on || "") || (b.created_at || "").localeCompare(a.created_at || ""));
  snapshot = { ready: true, places, visits, trips, goals, badges, categories, routes };
  listeners.forEach((l) => l());
}

function subscribe(l) {
  listeners.add(l);
  if (!loading) loading = reload();
  return () => listeners.delete(l);
}

export function useData() {
  return useSyncExternalStore(subscribe, () => snapshot, () => EMPTY);
}

export function getSnapshot() {
  return snapshot;
}

// ---- sincronizzazione: ogni modifica locale viene segnalata a lib/sync.js ----
let changeHandler = null;
export function setChangeHandler(fn) { changeHandler = fn; }
const changed = (ops) => changeHandler?.(ops);
const stamp = (r) => ({ ...r, updated_at: now(), _synced: false });
const keyOf = (store, r) => (store === "badges" ? r.key : r.id);

// Accesso diretto (usato dalla sincronizzazione, non genera nuove modifiche da inviare)
export async function localGetAll(store) { return (await db()).getAll(store); }
export async function localGet(store, id) { return (await db()).get(store, id); }
export async function localWrite(puts = {}, deletes = {}) {
  const d = await db();
  const tx = d.transaction(STORES, "readwrite");
  const ops = [];
  for (const [s, recs] of Object.entries(puts)) for (const r of recs) ops.push(tx.objectStore(s).put(r));
  for (const [s, ids] of Object.entries(deletes)) for (const id of ids) ops.push(tx.objectStore(s).delete(id));
  await Promise.all([...ops, tx.done]);
  if (puts.media?.length || deletes.media?.length) { mediaVersion++; mediaListeners.forEach((l) => l()); }
  await reload();
}

// ---- scritture ----
export async function put(store, record) {
  const rec = stamp(record);
  const d = await db();
  await d.put(store, rec);
  await reload();
  changed([{ op: "put", store, id: keyOf(store, rec) }]);
  return rec;
}

export async function remove(store, id) {
  const d = await db();
  await d.delete(store, id);
  await reload();
  changed([{ op: "delete", store, id }]);
}

export async function deleteVisit(id) {
  const d = await db();
  const tx = d.transaction(["visits", "media"], "readwrite");
  const keys = await tx.objectStore("media").index("visit_id").getAllKeys(id);
  await Promise.all([...keys.map((k) => tx.objectStore("media").delete(k)), tx.objectStore("visits").delete(id), tx.done]);
  await reload();
  changed([...keys.map((k) => ({ op: "delete", store: "media", id: k })), { op: "delete", store: "visits", id }]);
}

export async function deleteTrip(id) {
  const d = await db();
  const tx = d.transaction(["trips", "visits", "routes"], "readwrite");
  const visits = (await tx.objectStore("visits").getAll()).filter((v) => v.trip_id === id);
  const routes = (await tx.objectStore("routes").getAll()).filter((r) => r.trip_id === id);
  await Promise.all([
    ...visits.map((v) => tx.objectStore("visits").put(stamp({ ...v, trip_id: null }))),
    ...routes.map((r) => tx.objectStore("routes").put(stamp({ ...r, trip_id: null }))),
    tx.objectStore("trips").delete(id),
    tx.done,
  ]);
  await reload();
  changed([...visits.map((v) => ({ op: "put", store: "visits", id: v.id })), ...routes.map((r) => ({ op: "put", store: "routes", id: r.id })), { op: "delete", store: "trips", id }]);
}

// Elimina una categoria personalizzata: i suoi luoghi passano ad "Altro"
export async function deleteCategory(id) {
  const d = await db();
  const tx = d.transaction(["categories", "places"], "readwrite");
  const places = (await tx.objectStore("places").getAll()).filter((p) => p.category === id);
  await Promise.all([
    ...places.map((p) => tx.objectStore("places").put(stamp({ ...p, category: "other" }))),
    tx.objectStore("categories").delete(id),
    tx.done,
  ]);
  await reload();
  changed([...places.map((p) => ({ op: "put", store: "places", id: p.id })), { op: "delete", store: "categories", id }]);
}

export async function addMedia(visitId, blobs) {
  const d = await db();
  const tx = d.transaction("media", "readwrite");
  const recs = blobs.map((blob) => stamp({ id: uid(), visit_id: visitId, blob, created_at: now() }));
  await Promise.all([...recs.map((r) => tx.store.put(r)), tx.done]);
  mediaVersion++;
  mediaListeners.forEach((l) => l());
  changed(recs.map((r) => ({ op: "put", store: "media", id: r.id })));
}

export async function bulkPut(data) {
  const d = await db();
  const tx = d.transaction(STORES, "readwrite");
  const ops = [];
  const changes = [];
  for (const s of STORES)
    for (const r of data[s] || []) {
      const rec = stamp(r);
      ops.push(tx.objectStore(s).put(rec));
      changes.push({ op: "put", store: s, id: keyOf(s, rec) });
    }
  await Promise.all([...ops, tx.done]);
  await reload();
  changed(changes);
}

// Svuota solo questo dispositivo (i dati nel cloud restano e tornano alla prossima sincronizzazione)
export async function clearAll() {
  const d = await db();
  const tx = d.transaction(STORES, "readwrite");
  await Promise.all([...STORES.map((s) => tx.objectStore(s).clear()), tx.done]);
  mediaVersion++;
  await reload();
}

// ---- foto ----
let mediaVersion = 0;
const mediaListeners = new Set();

// URL delle foto di un luogo (tutte le sue visite), dalla più recente
export function usePlacePhotos(visitIds) {
  const [urls, setUrls] = useState([]);
  const [version, setVersion] = useState(mediaVersion);
  const key = visitIds.join(",");
  useEffect(() => {
    const l = () => setVersion(mediaVersion);
    mediaListeners.add(l);
    return () => mediaListeners.delete(l);
  }, []);
  useEffect(() => {
    let cancelled = false;
    let made = [];
    (async () => {
      const d = await db();
      const items = [];
      for (const id of visitIds) items.push(...(await d.getAllFromIndex("media", "visit_id", id)));
      if (cancelled) return;
      made = items.map((m) => ({ id: m.id, visit_id: m.visit_id, url: URL.createObjectURL(m.blob) }));
      setUrls(made);
    })();
    return () => {
      cancelled = true;
      made.forEach((m) => URL.revokeObjectURL(m.url));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, version]);
  return urls;
}

// ---- backup ----
const blobToDataUrl = (b) => new Promise((res) => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(b); });

export async function exportAll() {
  const d = await db();
  const out = { app: "experiences", version: 1, exported_at: now() };
  for (const s of STORES) out[s] = (await d.getAll(s)).map(({ _synced, ...r }) => r);
  out.media = await Promise.all(out.media.map(async (m) => ({ ...m, blob: await blobToDataUrl(m.blob) })));
  return out;
}

export async function importAll(json) {
  if (json?.app !== "experiences") throw new Error("Not an Experiences backup");
  // le foto devono essere immagini contenute nel file (data:image/...): niente indirizzi esterni
  const isImageData = (u) => typeof u === "string" && /^data:image\/(jpeg|png|webp|heic|heif);base64,/i.test(u);
  const media = await Promise.all((json.media || []).filter((m) => isImageData(m?.blob)).map(async (m) => ({ ...m, blob: await (await fetch(m.blob)).blob() })));
  await bulkPut({ ...json, media });
  mediaVersion++;
}

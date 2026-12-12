"use client";
// 2.6 – "Condividi una copia": un viaggio o un percorso diventa un link privato (scade dopo 7 giorni).
// Chi lo apre, con un account, aggiunge al suo atlante una COPIA sua: date, tappe, luoghi e traccia GPS.
// Voti, foto, prezzi e "con chi" non partono mai; le note solo se chi condivide lo sceglie.
// Tabella e funzioni nel database: 03-database/migrazione-2.6.sql
import { supabase } from "./supabase";
import { bulkPut, now, uid } from "./db";
import { findPlace } from "./importers";
import { CATEGORIES } from "./categories";
import { localDay } from "./dates";

export const LINK_DAYS = 7;
const ACCEPTED_KEY = "exp.copies";

function token() {
  const b = crypto.getRandomValues(new Uint8Array(18)); // 144 bit: impossibile da indovinare
  return btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

// solo i dati "di fatto" del luogo: niente id, niente note
function placeCopy(p) {
  return {
    name_en: p.name_en, name_it: p.name_it || null, category: CATEGORIES.includes(p.category) ? p.category : "other",
    lat: p.lat, lng: p.lng, city: p.city || "", country: p.country || "", country_code: p.country_code || "",
    address: p.address || "", external_id: p.external_id || null, details: p.details?.iata ? { iata: p.details.iata } : {},
  };
}
function routeCopy(r, notes) {
  return {
    name: r.name, type: r.type, date: r.date || null, points: r.points, waypoints: r.waypoints || null,
    distance_km: r.distance_km ?? null, elevation_gain: r.elevation_gain ?? null, duration_s: r.duration_s ?? null,
    source: ["gps", "import", "plan"].includes(r.source) ? r.source : "import", notes: notes ? r.notes || "" : "",
  };
}

// Prepara la copia (niente id del database di chi condivide: i luoghi si chiamano p0, p1…)
export function buildPayload(kind, id, data, { notes = false } = {}) {
  if (kind === "route") {
    const r = data.routes.find((x) => x.id === id);
    if (!r) throw new Error("not_found");
    return { title: r.name, payload: { v: 1, route: routeCopy(r, notes) } };
  }
  const trip = data.trips.find((x) => x.id === id);
  if (!trip) throw new Error("not_found");
  const visits = data.visits.filter((v) => v.trip_id === id);
  const keys = new Map();
  const places = [];
  for (const v of visits) {
    if (keys.has(v.place_id)) continue;
    const p = data.places.find((x) => x.id === v.place_id);
    if (!p) continue;
    keys.set(v.place_id, `p${places.length}`);
    places.push({ key: `p${places.length}`, ...placeCopy(p) });
  }
  const steps = visits.filter((v) => keys.has(v.place_id)).map((v) => {
    const d = v.details || {};
    return {
      place: keys.get(v.place_id), visited_on: v.visited_on,
      details: { ...(d.step ? { step: d.step } : {}), ...(d.order ? { order: d.order } : {}), ...(d.time ? { time: d.time } : {}) },
      notes: notes ? v.notes || "" : "",
    };
  });
  const routes = data.routes.filter((r) => r.trip_id === id).map((r) => routeCopy(r, notes));
  return { title: trip.name, payload: { v: 1, trip: { name: trip.name, start_date: trip.start_date || null, end_date: trip.end_date || null }, places, steps, routes } };
}

// Crea il link (serve l'accesso). Cancella anche i propri link già scaduti.
export async function createCopyLink(kind, id, data, { notes = false, sender = "" } = {}) {
  const sb = supabase();
  if (!sb) throw new Error("no_cloud");
  const { title, payload } = buildPayload(kind, id, data, { notes });
  const t = token();
  const expires_at = new Date(Date.now() + LINK_DAYS * 86400000).toISOString();
  const { error } = await sb.from("copy_links").insert({ token: t, kind, title: title.slice(0, 160), sender_name: sender.slice(0, 80) || null, payload, expires_at });
  if (error) throw error;
  sb.from("copy_links").delete().lt("expires_at", new Date().toISOString()).then(() => {}, () => {});
  return { token: t, url: `${location.origin}/s?t=${t}`, expires_at };
}

export async function revokeCopyLink(t) {
  const sb = supabase();
  const { error } = await sb.from("copy_links").delete().eq("token", t);
  if (error) throw error;
}

export async function openCopyLink(t) {
  const sb = supabase();
  if (!sb) throw new Error("no_cloud");
  const { data, error } = await sb.rpc("open_copy_link", { p_token: t });
  if (error) throw error;
  return data; // { status, kind, title, sender, payload, expires_at, own }
}

export function alreadyAccepted(t) {
  try { return (JSON.parse(localStorage.getItem(ACCEPTED_KEY) || "{}"))[t] || null; } catch { return null; }
}
function rememberAccepted(t, ref) {
  try { const m = JSON.parse(localStorage.getItem(ACCEPTED_KEY) || "{}"); m[t] = ref; localStorage.setItem(ACCEPTED_KEY, JSON.stringify(m)); } catch {}
}

// Aggiunge la copia al proprio atlante. Restituisce { kind, id } per aprire il viaggio o il percorso.
export async function acceptCopy(t, link, data) {
  const ts = now();
  const sender = (link.sender || "").slice(0, 80) || null;
  const p = link.payload || {};
  const mkRoute = (r, trip_id) => ({
    id: uid(), trip_id, name: String(r.name || "").slice(0, 120) || "—", type: ["hike", "moto", "car", "bike"].includes(r.type) ? r.type : "moto",
    date: r.date || null, notes: String(r.notes || "").slice(0, 2000), points: Array.isArray(r.points) ? r.points.slice(0, 5000) : [],
    waypoints: Array.isArray(r.waypoints) ? r.waypoints.slice(0, 10) : null, distance_km: r.distance_km ?? null,
    elevation_gain: r.elevation_gain ?? null, duration_s: r.duration_s ?? null, source: ["gps", "import", "plan"].includes(r.source) ? r.source : "import",
    shared_by: sender, created_at: ts,
  });
  let out;
  if (link.kind === "route" && p.route) {
    const route = mkRoute(p.route, null);
    if (route.points.length < 2) throw new Error("invalid");
    await bulkPut({ routes: [route] });
    out = { kind: "route", id: route.id };
  } else if (p.trip) {
    const trip_id = uid();
    const known = [...data.places];
    const ids = new Map();
    const places = [];
    for (const pl of p.places || []) {
      const it = { ...pl, name: pl.name_en };
      if (!Number.isFinite(it.lat) || !Number.isFinite(it.lng)) continue;
      let place = findPlace(known, it);
      if (!place) {
        const { key, ...rest } = pl;
        place = { id: uid(), created_at: ts, wish: false, ...rest, name_en: String(rest.name_en || "").slice(0, 200) || "—" };
        places.push(place); known.push(place);
      }
      ids.set(pl.key, place.id);
    }
    const visits = (p.steps || []).filter((s) => ids.has(s.place)).map((s) => ({
      id: uid(), place_id: ids.get(s.place), trip_id, visited_on: s.visited_on || p.trip.start_date || localDay(), rating: null,
      notes: String(s.notes || "").slice(0, 2000), price: null, with_whom: "", details: s.details || {}, created_at: ts,
    }));
    const routes = (p.routes || []).map((r) => mkRoute(r, trip_id)).filter((r) => r.points.length >= 2);
    const trip = { id: trip_id, name: String(p.trip.name || link.title).slice(0, 120), start_date: p.trip.start_date, end_date: p.trip.end_date, gpx_url: null, shared_by: sender };
    await bulkPut({ trips: [trip], places, visits, routes });
    out = { kind: "trip", id: trip_id };
  } else throw new Error("invalid");
  rememberAccepted(t, out);
  supabase()?.rpc("used_copy_link", { p_token: t }).then(() => {}, () => {});
  return out;
}

// Link aperto prima di avere un account: lo si riprende dopo l'accesso
const PENDING_KEY = "exp.pendingCopy";
export const setPendingCopy = (t) => { try { localStorage.setItem(PENDING_KEY, t); } catch {} };
export const takePendingCopy = () => { try { const t = localStorage.getItem(PENDING_KEY); localStorage.removeItem(PENDING_KEY); return t; } catch { return null; } };
export const peekPendingCopy = () => { try { return localStorage.getItem(PENDING_KEY); } catch { return null; } };

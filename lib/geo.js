"use client";
// Paesi (Natural Earth 1:50m via world-atlas), ricerca luoghi (Nominatim) e calcoli geografici
import { feature } from "topojson-client";
import { geoContains, geoInterpolate, geoDistance } from "d3-geo";
import { useEffect, useState } from "react";

let countriesPromise;
export function loadCountries() {
  if (!countriesPromise) {
    countriesPromise = fetch("/data/countries-50m.json")
      .then((r) => r.json())
      .then((topo) => feature(topo, topo.objects.countries));
  }
  return countriesPromise;
}

export function useCountries() {
  const [fc, setFc] = useState(null);
  useEffect(() => { loadCountries().then(setFc); }, []);
  return fc;
}

// Paese (feature) che contiene il punto, oppure null
export function countryAt(fc, lng, lat) {
  if (!fc) return null;
  return fc.features.find((f) => geoContains(f, [lng, lat])) || null;
}

const cache = new Map();
// Paese di un luogo: codice ISO (dal geocoder) e poligono sul globo, se il punto vi cade dentro
export function countryIdFor(fc, place) {
  const k = place.id + ":" + place.lat + ":" + place.lng;
  if (cache.has(k)) return cache.get(k);
  let f = countryAt(fc, place.lng, place.lat);
  // sulla carta semplificata un punto sulla costa (porti, aeroporti, isole) può cadere in mare: prova lì vicino
  for (const d of [0.1, 0.3, 0.6]) {
    if (f || !fc) break;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      f = countryAt(fc, place.lng + dx * d, place.lat + dy * d);
      if (f) break;
    }
  }
  const code = (place.country_code || "").toUpperCase() || null;
  const val = f || code ? { key: code || "n" + f.id, code, polygon: f ? String(f.id) : null, name: f?.properties.name || place.country || code } : null;
  if (fc) cache.set(k, val);
  return val;
}

// Nome del paese nella lingua scelta (dal codice ISO, tramite Intl)
const names = {};
export function countryLabel(c, lang) {
  if (!c?.code) return c?.name || "";
  try {
    names[lang] ||= new Intl.DisplayNames([lang], { type: "region" });
    return names[lang].of(c.code) || c.name;
  } catch {
    return c.name;
  }
}

// Distanza in km
export function distanceKm(a, b) {
  return geoDistance([a.lng, a.lat], [b.lng, b.lat]) * 6371;
}

// Arco di cerchio massimo tra due punti, per le rotte dei voli
export function greatCircle(a, b, steps = 64) {
  const interp = geoInterpolate([a.lng, a.lat], [b.lng, b.lat]);
  const pts = [];
  for (let i = 0; i <= steps; i++) pts.push(interp(i / steps));
  // evita salti sull'antimeridiano
  for (let i = 1; i < pts.length; i++) {
    while (pts[i][0] - pts[i - 1][0] > 180) pts[i][0] -= 360;
    while (pts[i][0] - pts[i - 1][0] < -180) pts[i][0] += 360;
  }
  return pts;
}

// ---- Nominatim (OpenStreetMap), gratuito: al massimo una richiesta al secondo ----
const NOMINATIM = "https://nominatim.openstreetmap.org";

function normalize(r) {
  const a = r.address || {};
  return {
    name: r.name || r.display_name?.split(",")[0] || "",
    display: r.display_name,
    lat: Number(r.lat),
    lng: Number(r.lon),
    city: a.city || a.town || a.village || a.municipality || a.county || "",
    country: a.country || "",
    country_code: (a.country_code || "").toUpperCase(),
    address: [a.road, a.house_number].filter(Boolean).join(" "),
    external_id: r.osm_type && r.osm_id ? `osm:${r.osm_type[0]}${r.osm_id}` : null,
    class: r.class || r.category,
    type: r.type,
  };
}

// Più in alto i luoghi "da visitare", più in basso fermate, strade e parcheggi
function rank(r) {
  if (["railway", "public_transport", "highway"].includes(r.class) || ["parking", "bus_station", "platform", "stop", "station", "subway_entrance"].includes(r.type)) return 3;
  if (["tourism", "historic", "leisure", "amenity", "shop", "aeroway", "natural"].includes(r.class)) return 0;
  if (r.class === "boundary" || r.class === "place") return 1;
  return 2;
}
const norm = (s) => (s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

// Risultati con lo stesso nome a meno di ~1,5 km diventano uno solo (si tiene il più "da visitare")
export function dedupeResults(list) {
  const sorted = list.map((r, i) => ({ r, i, k: rank(r) })).sort((a, b) => a.k - b.k || a.i - b.i);
  const out = [];
  for (const { r } of sorted) {
    const n = norm(r.name);
    if (n && out.some((o) => norm(o.name) === n && distanceKm(o, r) < 1.5)) continue;
    out.push(r);
  }
  return out;
}

export async function searchPlaces(q, lang, signal) {
  const url = `${NOMINATIM}/search?format=jsonv2&addressdetails=1&limit=12&q=${encodeURIComponent(q)}`;
  const res = await fetch(url, { signal, headers: { "Accept-Language": lang } });
  if (!res.ok) return [];
  return dedupeResults((await res.json()).map(normalize)).slice(0, 8);
}

export async function reversePlace(lat, lng, lang) {
  const url = `${NOMINATIM}/reverse?format=jsonv2&addressdetails=1&zoom=18&lat=${lat}&lon=${lng}`;
  const res = await fetch(url, { headers: { "Accept-Language": lang } });
  if (!res.ok) return null;
  const r = await res.json();
  return r && !r.error ? normalize(r) : null;
}

// ---- "Sono qui": luoghi con un nome intorno a un punto ----
// Prima Photon (komoot, gratuito e veloce), poi Overpass come riserva: entrambi su dati OpenStreetMap.
const KEYS = ["amenity", "tourism", "leisure", "shop", "historic", "aeroway", "natural"];
const BORING = ["bench", "parking", "parking_entrance", "waste_basket", "bicycle_parking", "vending_machine", "atm", "toilets", "post_box", "recycling", "bus_station", "fuel", "police", "pharmacy", "bank", "clinic", "doctors", "dentist", "school", "kindergarten", "social_facility", "public_bookcase", "telephone", "drinking_water", "charging_station"];

function withTimeout(signal, ms) {
  const ctrl = new AbortController();
  const id = setTimeout(() => ctrl.abort(), ms);
  signal?.addEventListener("abort", () => ctrl.abort());
  return { signal: ctrl.signal, done: () => clearTimeout(id) };
}

async function nearbyPhoton(lat, lng, signal) {
  const to = withTimeout(signal, 8000);
  try {
    const res = await fetch(`https://photon.komoot.io/reverse?lat=${lat.toFixed(6)}&lon=${lng.toFixed(6)}&limit=30`, { signal: to.signal });
    if (!res.ok) return null;
    const json = await res.json();
    return (json.features || []).map((f) => {
      const p = f.properties || {};
      const [plng, plat] = f.geometry?.coordinates || [];
      return {
        name: p.name, lat: plat, lng: plng, class: p.osm_key, type: p.osm_value,
        external_id: p.osm_type && p.osm_id ? `osm:${p.osm_type.toLowerCase()}${p.osm_id}` : null,
        city: p.city || p.town || p.village || p.county || "", country: p.country || "", country_code: (p.countrycode || "").toUpperCase(),
        address: [p.street, p.housenumber].filter(Boolean).join(" "),
      };
    });
  } catch { return null; } finally { to.done(); }
}

async function nearbyOverpass(lat, lng, radius, signal) {
  const to = withTimeout(signal, 10000);
  try {
    const around = `(around:${radius},${lat.toFixed(6)},${lng.toFixed(6)})`;
    const sel = KEYS.map((k) => `nwr["name"]["${k}"]${around};`).join("");
    const body = "data=" + encodeURIComponent(`[out:json][timeout:10];(${sel});out center 40;`);
    const res = await fetch("https://overpass-api.de/api/interpreter", { method: "POST", body, signal: to.signal, headers: { "Content-Type": "application/x-www-form-urlencoded" } });
    if (!res.ok) return null;
    const json = await res.json();
    return (json.elements || []).map((e) => {
      const tags = e.tags || {};
      const key = KEYS.find((k) => tags[k]);
      return { name: tags.name, lat: e.lat ?? e.center?.lat, lng: e.lon ?? e.center?.lon, class: key, type: tags[key], external_id: `osm:${e.type[0]}${e.id}` };
    });
  } catch { return null; } finally { to.done(); }
}

export async function nearbyPlaces(lat, lng, radius = 250, signal) {
  let list = await nearbyPhoton(lat, lng, signal);
  if (!list || !list.length) list = (await nearbyOverpass(lat, lng, radius, signal)) || [];
  const seen = new Set();
  return list
    .filter((p) => p.name && p.lat != null && KEYS.includes(p.class) && !BORING.includes(p.type))
    .map((p) => ({ ...p, dist: geoDistance([lng, lat], [p.lng, p.lat]) * 6371000 }))
    .filter((p) => p.dist <= radius)
    .filter((p) => { const k = p.name + "|" + p.type; if (seen.has(k)) return false; seen.add(k); return true; })
    .sort((a, b) => a.dist - b.dist);
}

// Posizione attuale (una sola lettura, alta precisione)
export function currentPosition() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) { reject(new Error("unsupported")); return; }
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: pos.coords.accuracy }),
      (err) => reject(new Error(err.code === 1 ? "denied" : "unavailable")),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 }
    );
  });
}

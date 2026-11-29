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
  const f = countryAt(fc, place.lng, place.lat);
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

export async function searchPlaces(q, lang, signal) {
  const url = `${NOMINATIM}/search?format=jsonv2&addressdetails=1&limit=8&q=${encodeURIComponent(q)}`;
  const res = await fetch(url, { signal, headers: { "Accept-Language": lang } });
  if (!res.ok) return [];
  return (await res.json()).map(normalize);
}

export async function reversePlace(lat, lng, lang) {
  const url = `${NOMINATIM}/reverse?format=jsonv2&addressdetails=1&zoom=18&lat=${lat}&lon=${lng}`;
  const res = await fetch(url, { headers: { "Accept-Language": lang } });
  if (!res.ok) return null;
  const r = await res.json();
  return r && !r.error ? normalize(r) : null;
}

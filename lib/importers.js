"use client";
// Import facile (2.5): foto della galleria (posizione nelle foto), Polarsteps (export dei dati, .zip o trip.json
// + locations.json) e Google Maps (luoghi salvati di Takeout, cronologia delle posizioni).
// Tutto avviene nel browser: i file non vengono caricati da nessuna parte.
import { localDay } from "./dates";
import { addMedia, bulkPut, now, uid } from "./db";
import { distanceKm, reversePlace } from "./geo";
import { guessCategory } from "./categories";
import { hav, routeStats, simplify } from "./routes";
import { readGps, resizeImage } from "./photos";
import { NORDKAPP, PASSES } from "./passes";

const okCoord = (lat, lng) => Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && !(lat === 0 && lng === 0);
const dayOf = (v) => { const t = typeof v === "number" ? v : Date.parse(v); return Number.isFinite(t) ? localDay(new Date(t)) : null; };
const norm = (s) => (s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

// ---------- ZIP (senza librerie: indice centrale + DecompressionStream) ----------
// Legge solo l'indice e i file richiesti, quindi va bene anche per export di qualche GB con le foto.
export async function readZip(file, want) {
  const tail = Math.min(file.size, 65557);
  const buf = new DataView(await file.slice(file.size - tail).arrayBuffer());
  let eocd = -1;
  for (let i = buf.byteLength - 22; i >= 0; i--) if (buf.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error("invalid_zip");
  let count = buf.getUint16(eocd + 10, true), cdSize = buf.getUint32(eocd + 12, true), cdOff = buf.getUint32(eocd + 16, true);
  if (count === 0xffff || cdSize === 0xffffffff || cdOff === 0xffffffff) {
    const loc = eocd - 20; // ZIP64
    if (loc < 0 || buf.getUint32(loc, true) !== 0x07064b50) throw new Error("invalid_zip");
    const at = Number(buf.getBigUint64(loc + 8, true));
    const z = new DataView(await file.slice(at, at + 56).arrayBuffer());
    count = Number(z.getBigUint64(32, true)); cdSize = Number(z.getBigUint64(40, true)); cdOff = Number(z.getBigUint64(48, true));
  }
  const cd = new DataView(await file.slice(cdOff, cdOff + cdSize).arrayBuffer());
  const dec = new TextDecoder();
  const out = [];
  let p = 0;
  for (let i = 0; i < count && p + 46 <= cd.byteLength; i++) {
    if (cd.getUint32(p, true) !== 0x02014b50) break;
    const method = cd.getUint16(p + 10, true);
    let csize = cd.getUint32(p + 20, true), usize = cd.getUint32(p + 24, true), off = cd.getUint32(p + 42, true);
    const nlen = cd.getUint16(p + 28, true), xlen = cd.getUint16(p + 30, true), clen = cd.getUint16(p + 32, true);
    const name = dec.decode(new Uint8Array(cd.buffer, cd.byteOffset + p + 46, nlen));
    for (let x = p + 46 + nlen, end = x + xlen; x + 4 <= end;) {
      const id = cd.getUint16(x, true), sz = cd.getUint16(x + 2, true);
      if (id === 1) {
        let q = x + 4;
        if (usize === 0xffffffff) { usize = Number(cd.getBigUint64(q, true)); q += 8; }
        if (csize === 0xffffffff) { csize = Number(cd.getBigUint64(q, true)); q += 8; }
        if (off === 0xffffffff) off = Number(cd.getBigUint64(q, true));
      }
      x += 4 + sz;
    }
    if (!name.endsWith("/") && want(name)) out.push({ name, method, csize, off });
    p += 46 + nlen + xlen + clen;
  }
  return out.map((e) => ({
    name: e.name,
    async text() {
      const h = new DataView(await file.slice(e.off, e.off + 30).arrayBuffer());
      const start = e.off + 30 + h.getUint16(26, true) + h.getUint16(28, true);
      const blob = file.slice(start, start + e.csize);
      if (e.method === 0) return blob.text();
      if (e.method !== 8) throw new Error("zip_method");
      return new Response(blob.stream().pipeThrough(new DecompressionStream("deflate-raw"))).text();
    },
  }));
}

// ---------- Foto della galleria ----------
// Legge posizione e data di ogni foto; onProgress(i, n)
export async function readPhotos(files, onProgress) {
  const found = [];
  let missing = 0;
  for (let i = 0; i < files.length; i++) {
    const g = await readGps(files[i]);
    if (g && okCoord(g.lat, g.lng)) found.push({ ...g, file: files[i] });
    else missing++;
    onProgress?.(i + 1, files.length);
  }
  return { photos: found, missing };
}

// Foto dello stesso giorno a meno di ~1 km diventano un solo luogo
export function clusterPhotos(photos, radiusKm = 1) {
  const sorted = [...photos].sort((a, b) => (a.date || "").localeCompare(b.date || ""));
  const groups = [];
  for (const ph of sorted) {
    const g = groups.find((c) => c.date === ph.date && distanceKm(c, ph) <= radiusKm);
    if (g) {
      g.files.push(ph.file);
      g.lat += (ph.lat - g.lat) / g.files.length;
      g.lng += (ph.lng - g.lng) / g.files.length;
    } else groups.push({ lat: ph.lat, lng: ph.lng, date: ph.date, files: [ph.file] });
  }
  return groups.map((g, i) => ({ key: `ph${i}`, name: "", needsName: true, loose: true, category: "other", ...g }));
}

// ---------- Nomi (Nominatim, al massimo una richiesta al secondo) ----------
const POI = ["tourism", "historic", "leisure", "amenity", "natural", "aeroway", "shop", "mountain_pass"];
export async function nameFor(item, lang) {
  // su un passo o a Capo Nord le mappe restituiscono la strada: meglio il nome del luogo
  const pass = PASSES.find((p) => distanceKm(p, item) < 0.8);
  if (pass) return { name: pass.name, country_code: pass.cc, category: "nature", city: "", address: "", external_id: null };
  if (distanceKm(NORDKAPP, item) < 3) return { name: "Nordkapp", country_code: "NO", country: "Norge", category: "experience", city: "", address: "", external_id: null };
  const r = await reversePlace(item.lat, item.lng, lang).catch(() => null);
  if (!r) return null;
  const poi = POI.includes(r.class) && r.name;
  return {
    name: poi ? r.name : r.city || r.name || "",
    city: r.city, country: r.country, country_code: r.country_code, address: poi ? r.address : "",
    external_id: poi ? r.external_id : null, category: poi ? guessCategory(r) : "other",
  };
}
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- Polarsteps ----------
// files: File[] (.zip dell'export, oppure trip.json e locations.json). Restituisce i viaggi trovati.
export async function readPolarsteps(files) {
  const entries = [];
  for (const f of files) {
    if (/\.zip$/i.test(f.name) || f.type.includes("zip")) entries.push(...(await readZip(f, (n) => /(^|\/)(trip|locations)\.json$/i.test(n))));
    else entries.push({ name: f.webkitRelativePath || f.name, text: () => f.text() });
  }
  const dirs = new Map();
  for (const e of entries) {
    const dir = e.name.includes("/") ? e.name.slice(0, e.name.lastIndexOf("/")) : "";
    const kind = /locations\.json$/i.test(e.name) ? "locations" : "trip";
    dirs.set(dir, { ...(dirs.get(dir) || {}), [kind]: e });
  }
  // un trip.json e un locations.json scelti a mano stanno nella stessa "cartella" vuota
  const trips = [];
  for (const [dir, d] of dirs) {
    if (!d.trip) continue;
    let tj;
    try { tj = JSON.parse(await d.trip.text()); } catch { continue; }
    if (!Array.isArray(tj.all_steps)) continue;
    const steps = tj.all_steps
      .map((s) => {
        const loc = s.location || {};
        const lat = Number(loc.lat), lng = Number(loc.lon ?? loc.lng);
        if (!okCoord(lat, lng)) return null;
        const t = Number(s.start_time) * 1000;
        return {
          name: String(loc.name || s.display_name || s.name || "").trim(), lat, lng,
          date: Number.isFinite(t) ? localDay(new Date(t)) : null, time: t || 0,
          country_code: String(loc.country_code || "").toUpperCase().slice(0, 2), country: loc.detail || "",
          notes: String(s.description || "").trim().slice(0, 2000), title: String(s.display_name || s.name || "").trim(),
        };
      })
      .filter(Boolean)
      .sort((a, b) => a.time - b.time);
    let track = [];
    if (d.locations) {
      try {
        const lj = JSON.parse(await d.locations.text());
        track = (lj.locations || lj || [])
          .map((p) => [Number(p.lon ?? p.lng), Number(p.lat), null, Number(p.time) * 1000])
          .filter((p) => okCoord(p[1], p[0]))
          .sort((a, b) => a[3] - b[3]);
      } catch { /* traccia illeggibile: si importano solo le tappe */ }
    }
    const segments = splitTrack(track);
    const start = Number(tj.start_date) * 1000, end = Number(tj.end_date) * 1000;
    trips.push({
      key: dir || tj.id || String(trips.length), name: String(tj.name || "Polarsteps").trim().slice(0, 120),
      start_date: Number.isFinite(start) ? localDay(new Date(start)) : steps[0]?.date || null,
      end_date: Number.isFinite(end) && end > 0 ? localDay(new Date(end)) : steps.at(-1)?.date || null,
      steps, segments, km: segments.reduce((s, g) => s + g.stats.distance_km, 0),
    });
  }
  return trips.sort((a, b) => (b.start_date || "").localeCompare(a.start_date || ""));
}

// La traccia di Polarsteps comprende anche voli e traghetti: si spezza dove due punti distano più di 30 km
// e si tengono solo i tratti di almeno 5 km.
function splitTrack(points) {
  const segs = [];
  let cur = [];
  for (const p of points) {
    if (cur.length && hav(cur.at(-1), p) > 30) { segs.push(cur); cur = []; }
    cur.push(p);
  }
  if (cur.length) segs.push(cur);
  return segs
    .filter((s) => s.length >= 2)
    .map((s) => ({ points: s, stats: routeStats(s) }))
    .filter((s) => s.stats.distance_km >= 5);
}

// ---------- Google Maps ----------
// Saved Places.json (Takeout › Maps, i tuoi luoghi), Semantic Location History (Takeout, vecchio formato)
// e Timeline.json (esportata dal telefono: Impostazioni › Posizione › Cronologia delle posizioni)
const parseLatLng = (s) => {
  const m = String(s || "").match(/(-?\d+(?:\.\d+)?)\D+?(-?\d+(?:\.\d+)?)/);
  return m ? { lat: Number(m[1]), lng: Number(m[2]) } : null;
};
const SKIP_TYPES = ["INFERRED_HOME", "INFERRED_WORK", "HOME", "WORK", "SEARCHED_ADDRESS"];

export async function readGoogle(files) {
  const items = [];
  let kind = null;
  for (const f of files) {
    let j;
    try { j = JSON.parse(await f.text()); } catch { continue; }
    if (j?.type === "FeatureCollection" && Array.isArray(j.features)) {
      kind = kind || "saved";
      for (const ft of j.features) {
        const [lng, lat] = ft.geometry?.coordinates || [];
        const pr = ft.properties || {};
        const loc = pr.location || {};
        const c = okCoord(lat, lng) ? { lat, lng } : parseLatLng(loc.geo || (pr.google_maps_url || "").match(/q=([-\d.]+,[-\d.]+)/)?.[1]);
        if (!c || !okCoord(c.lat, c.lng)) continue;
        const name = String(loc.name || pr.Title || pr.name || "").trim();
        items.push({
          key: `g${items.length}`, name, needsName: !name, lat: c.lat, lng: c.lng, date: dayOf(pr.date || pr.Updated || pr.Published),
          address: loc.address || "", country_code: String(loc.country_code || "").toUpperCase(), category: "other",
          external_id: pr.google_maps_url ? `gmaps:${pr.google_maps_url.match(/cid=(\d+)/)?.[1] || norm(name)}` : null,
        });
      }
      continue;
    }
    // vecchio formato (un file per mese): timelineObjects[].placeVisit, con nome e indirizzo
    if (Array.isArray(j?.timelineObjects)) {
      kind = kind || "history";
      for (const o of j.timelineObjects) {
        const v = o.placeVisit;
        const l = v?.location;
        if (!l || SKIP_TYPES.includes(l.semanticType?.replace("TYPE_", ""))) continue;
        const lat = l.latitudeE7 / 1e7, lng = l.longitudeE7 / 1e7;
        if (!okCoord(lat, lng)) continue;
        items.push({ key: l.placeId || `h${items.length}`, placeId: l.placeId, name: String(l.name || "").trim(), needsName: !l.name, lat, lng, address: l.address || "", date: dayOf(v.duration?.startTimestamp || v.duration?.startTimestampMs && Number(v.duration.startTimestampMs)), category: "other" });
      }
      continue;
    }
    // Timeline.json dal telefono: semanticSegments[].visit (iOS e Android), oppure un elenco (vecchio export Android)
    const segs = Array.isArray(j?.semanticSegments) ? j.semanticSegments : Array.isArray(j) ? j : null;
    if (segs) {
      kind = kind || "history";
      for (const s of segs) {
        const c = s.visit?.topCandidate;
        if (!c || SKIP_TYPES.includes(String(c.semanticType || "").toUpperCase())) continue;
        const ll = parseLatLng(c.placeLocation?.latLng || c.placeLocation);
        if (!ll || !okCoord(ll.lat, ll.lng)) continue;
        const pid = c.placeId || c.placeID;
        items.push({ key: pid || `t${items.length}`, placeId: pid, name: "", needsName: true, ...ll, date: dayOf(s.startTime), category: "other" });
      }
    }
  }
  if (kind !== "history") return { kind: kind || "none", items };
  // cronologia: un luogo una volta sola, con la prima data e quante volte ci sei stato
  const byPlace = new Map();
  for (const it of items) {
    const k = it.placeId || `${it.lat.toFixed(4)},${it.lng.toFixed(4)}`;
    const g = byPlace.get(k);
    if (!g) byPlace.set(k, { ...it, key: k, times: 1 });
    else { g.times++; if (it.date && (!g.date || it.date < g.date)) g.date = it.date; if (!g.name && it.name) { g.name = it.name; g.needsName = false; } }
  }
  return { kind, items: [...byPlace.values()].sort((a, b) => (b.date || "").localeCompare(a.date || "")) };
}

// ---------- Salvataggio ----------
export function findPlace(known, it) {
  if (it.external_id) { const p = known.find((x) => x.external_id === it.external_id); if (p) return p; }
  // stesso nome entro 400 m; senza nome uguale solo se proprio nello stesso punto (le foto possono scostarsi un po' di più)
  const near = it.loose ? 0.08 : 0.025;
  return known.find((p) => Number.isFinite(p.lat) && (distanceKm(p, it) < near || (distanceKm(p, it) < 0.4 && norm(p.name_en) === norm(it.name)))) || null;
}
export function alreadyIn(places, it) { return !!findPlace(places, it); }

function placeRecord(it, wish, ts) {
  return {
    id: uid(), created_at: ts, details: {}, wish, name_en: (it.name || "").trim().slice(0, 200) || `${it.lat.toFixed(4)}, ${it.lng.toFixed(4)}`,
    lat: it.lat, lng: it.lng, city: it.city || "", country: it.country || "", country_code: it.country_code || "",
    address: it.address || "", external_id: it.external_id || null, category: it.category || "other",
  };
}

// Luoghi da foto o da Google: wish = "da visitare"; tripName = raggruppa le visite in un viaggio; attach = allega le foto
export async function commitPlaces(items, { data, wish = false, tripName = "", attach = false, source = "import" }) {
  const ts = now();
  const places = [], visits = [], trips = [], media = [];
  const known = [...data.places];
  const days = items.map((i) => i.date).filter(Boolean).sort();
  let trip_id = null;
  if (!wish && tripName.trim()) {
    trip_id = uid();
    trips.push({ id: trip_id, name: tripName.trim().slice(0, 120), start_date: days[0] || null, end_date: days.at(-1) || null, gpx_url: null });
  }
  for (const it of items) {
    let place = findPlace(known, it);
    if (!place) { place = placeRecord(it, wish, ts); places.push(place); known.push(place); }
    else if (place.wish && !wish && !places.includes(place)) { place = { ...place, wish: false }; places.push(place); }
    if (wish) continue;
    const day = it.date || localDay();
    if ([...data.visits, ...visits].some((v) => v.place_id === place.id && v.visited_on === day)) continue;
    const v = { id: uid(), place_id: place.id, trip_id, visited_on: day, rating: null, notes: it.notes || "", price: null, with_whom: "", details: { source }, created_at: ts };
    visits.push(v);
    if (attach && it.files?.length) media.push([v.id, it.files.slice(0, 2)]);
  }
  await bulkPut({ places, visits, trips });
  for (const [vid, files] of media) {
    const blobs = [];
    for (const f of files) blobs.push(await resizeImage(f));
    await addMedia(vid, blobs);
  }
  return { places: places.length, visits: visits.length, trip_id };
}

// Un viaggio di Polarsteps: viaggio + tappe (prima = partenza) + percorsi dalla traccia GPS
export async function commitPolarsteps(trip, { data, names = {}, routeType = "moto", withTrack = true }) {
  const ts = now();
  const id = uid();
  const places = [], visits = [], routes = [];
  const known = [...data.places];
  trip.steps.forEach((s, i) => {
    const it = { ...s, name: names[i] || s.name, category: "other" };
    let place = findPlace(known, it);
    if (!place) { place = placeRecord(it, false, ts); places.push(place); known.push(place); }
    const day = s.date || trip.start_date || localDay();
    const step = { step: i === 0 ? "depart" : "city", order: i + 1 };
    // già visitato quel giorno (per esempio dalle foto): la visita diventa la tappa, senza doppioni
    const same = data.visits.find((v) => v.place_id === place.id && v.visited_on === day && !v.trip_id);
    if (same) { visits.push({ ...same, trip_id: id, details: { ...same.details, ...step } }); return; }
    visits.push({
      id: uid(), place_id: place.id, trip_id: id, visited_on: day, rating: null,
      notes: [s.title && s.title !== it.name ? s.title : "", s.notes].filter(Boolean).join("\n").slice(0, 2000), price: null, with_whom: "",
      details: { ...step, source: "polarsteps" }, created_at: ts,
    });
  });
  if (withTrack) trip.segments.forEach((g, k) => {
    routes.push({
      id: uid(), name: (trip.segments.length > 1 ? `${trip.name} · ${k + 1}` : trip.name).slice(0, 120), type: routeType,
      date: dayOf(g.points[0][3]) || trip.start_date || localDay(), notes: "", trip_id: id, points: simplify(g.points),
      distance_km: g.stats.distance_km, elevation_gain: g.stats.elevation_gain, duration_s: g.stats.duration_s,
      source: "import", created_at: ts,
    });
  });
  await bulkPut({ trips: [{ id, name: trip.name, start_date: trip.start_date, end_date: trip.end_date || trip.start_date, gpx_url: null }], places, visits, routes });
  return { id, places: places.length, visits: visits.length, routes: routes.length };
}

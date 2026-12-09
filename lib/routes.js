"use client";
// Percorsi (trekking, moto, auto, bici): import da file GPX/KML/GeoJSON, registrazione col GPS,
// statistiche (distanza, dislivello, durata) ed esportazione in GPX.
// Un percorso è salvato come elenco di punti [lng, lat, quota|null, tempo_ms|null].
import { useSyncExternalStore } from "react";
import { localDay } from "./dates";
import { put, uid } from "./db";

export const ROUTE_TYPES = {
  hike: { icon: "boot", color: "#6CC08B" },
  moto: { icon: "moto", color: "#FF8A65" },
  car: { icon: "car", color: "#7AA7FF" },
  bike: { icon: "bike", color: "#E9C46A" },
};
export const routeColor = (type) => ROUTE_TYPES[type]?.color || "#F4F1E8";
export const routeIcon = (type) => ROUTE_TYPES[type]?.icon || "route";
export const MAX_POINTS = 4000;

export const fmtDuration = (s) => {
  if (!s) return "";
  if (s < 60) return `${s}″`;
  const h = Math.floor(s / 3600), m = Math.round((s % 3600) / 60);
  return h ? `${h} h ${String(m).padStart(2, "0")}′` : `${m}′`;
};

// ---- distanza ----
const R = 6371.0088;
const rad = (d) => (d * Math.PI) / 180;
export function hav(a, b) {
  const dLat = rad(b[1] - a[1]);
  const dLng = rad(b[0] - a[0]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a[1])) * Math.cos(rad(b[1])) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

// ---- statistiche ----
export function routeStats(points) {
  let km = 0, gain = 0, loss = 0, maxEle = null, minEle = null, moving = 0;
  let lastEle = null;
  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    if (i) {
      const d = hav(points[i - 1], p);
      km += d;
      const dt = p[3] && points[i - 1][3] ? (p[3] - points[i - 1][3]) / 1000 : 0;
      if (dt > 0 && dt < 600 && d / (dt / 3600) > 1) moving += dt; // tempo in movimento (> 1 km/h)
    }
    const e = p[2];
    if (e != null && Number.isFinite(e)) {
      maxEle = maxEle == null ? e : Math.max(maxEle, e);
      minEle = minEle == null ? e : Math.min(minEle, e);
      // soglia di 3 m per non sommare il "rumore" del GPS
      if (lastEle == null) lastEle = e;
      else if (e - lastEle >= 3) { gain += e - lastEle; lastEle = e; }
      else if (lastEle - e >= 3) { loss += lastEle - e; lastEle = e; }
    }
  }
  const t0 = points.find((p) => p[3])?.[3];
  const t1 = [...points].reverse().find((p) => p[3])?.[3];
  const duration_s = t0 && t1 && t1 > t0 ? Math.round((t1 - t0) / 1000) : null;
  return {
    distance_km: Math.round(km * 100) / 100,
    elevation_gain: Math.round(gain),
    elevation_loss: Math.round(loss),
    max_ele: maxEle == null ? null : Math.round(maxEle),
    min_ele: minEle == null ? null : Math.round(minEle),
    duration_s,
    moving_s: moving ? Math.round(moving) : null,
  };
}

export function bounds(points) {
  let w = 180, s = 90, e = -180, n = -90;
  for (const [x, y] of points) { if (x < w) w = x; if (x > e) e = x; if (y < s) s = y; if (y > n) n = y; }
  return [[w, s], [e, n]];
}

// ---- semplificazione (Douglas–Peucker), per non salvare decine di migliaia di punti ----
function perpDist(p, a, b) {
  const kx = Math.cos(rad((a[1] + b[1]) / 2));
  const x = (p[0] - a[0]) * kx, y = p[1] - a[1];
  const dx = (b[0] - a[0]) * kx, dy = b[1] - a[1];
  const len = dx * dx + dy * dy;
  if (!len) return Math.hypot(x, y);
  const t = Math.max(0, Math.min(1, (x * dx + y * dy) / len));
  return Math.hypot(x - t * dx, y - t * dy);
}
function rdp(points, eps) {
  if (points.length < 3) return points;
  const keep = new Uint8Array(points.length);
  keep[0] = keep[points.length - 1] = 1;
  const stack = [[0, points.length - 1]];
  while (stack.length) {
    const [i, j] = stack.pop();
    let max = 0, idx = -1;
    for (let k = i + 1; k < j; k++) {
      const d = perpDist(points[k], points[i], points[j]);
      if (d > max) { max = d; idx = k; }
    }
    if (max > eps && idx > 0) { keep[idx] = 1; stack.push([i, idx], [idx, j]); }
  }
  return points.filter((_, k) => keep[k]);
}
export function simplify(points, max = MAX_POINTS) {
  if (points.length <= max) return points; // sotto il limite si tiene tutto (anche quote e tempi)
  let eps = 0.00003; // circa 3 m
  let out = rdp(points, eps);
  while (out.length > max && eps < 0.01) { eps *= 1.8; out = rdp(points, eps); }
  return out;
}

// ---- lettura dei file ----
const num = (v) => (v == null || v === "" || Number.isNaN(Number(v)) ? null : Number(v));
const time = (v) => { const t = v ? Date.parse(v) : NaN; return Number.isFinite(t) ? t : null; };

function parseGPX(doc) {
  const name = doc.querySelector("trk > name, rte > name, metadata > name")?.textContent?.trim() || "";
  let nodes = [...doc.getElementsByTagName("trkpt")];
  if (!nodes.length) nodes = [...doc.getElementsByTagName("rtept")];
  const points = nodes.map((n) => [
    num(n.getAttribute("lon")), num(n.getAttribute("lat")),
    num(n.getElementsByTagName("ele")[0]?.textContent), time(n.getElementsByTagName("time")[0]?.textContent),
  ]);
  return { name, points };
}

function parseKML(doc) {
  const name = doc.getElementsByTagName("Placemark")[0]?.getElementsByTagName("name")[0]?.textContent?.trim() || doc.getElementsByTagName("name")[0]?.textContent?.trim() || "";
  // gx:Track (registrazioni di Google) o LineString
  const coords = [...doc.getElementsByTagNameNS("*", "coord")];
  if (coords.length) {
    const whens = [...doc.getElementsByTagName("when")];
    return { name, points: coords.map((c, i) => { const [x, y, z] = c.textContent.trim().split(/\s+/).map(Number); return [x, y, num(z), time(whens[i]?.textContent)]; }) };
  }
  const points = [];
  for (const ls of doc.getElementsByTagName("LineString")) {
    const txt = ls.getElementsByTagName("coordinates")[0]?.textContent || "";
    for (const tuple of txt.trim().split(/\s+/)) {
      const [x, y, z] = tuple.split(",").map(Number);
      if (Number.isFinite(x) && Number.isFinite(y)) points.push([x, y, num(z), null]);
    }
  }
  return { name, points };
}

function parseGeoJSON(json) {
  const feats = json.type === "FeatureCollection" ? json.features : json.type === "Feature" ? [json] : [{ geometry: json, properties: {} }];
  const points = [];
  let name = "";
  for (const f of feats) {
    const g = f.geometry || {};
    const times = f.properties?.coordTimes || f.properties?.coordinateProperties?.times || [];
    const lines = g.type === "LineString" ? [g.coordinates] : g.type === "MultiLineString" ? g.coordinates : [];
    if (lines.length && !name) name = f.properties?.name || "";
    let k = 0;
    for (const line of lines) for (const c of line) points.push([c[0], c[1], num(c[2]), time(times[k++])]);
  }
  return { name, points };
}

// Legge un file e restituisce { name, points, date }
export async function readTrackFile(file) {
  const text = await file.text();
  const lower = file.name.toLowerCase();
  let out;
  if (lower.endsWith(".json") || lower.endsWith(".geojson") || text.trim().startsWith("{")) out = parseGeoJSON(JSON.parse(text));
  else {
    const doc = new DOMParser().parseFromString(text, "application/xml");
    if (doc.getElementsByTagName("parsererror").length) throw new Error("invalid_file");
    out = doc.documentElement.nodeName.toLowerCase().includes("kml") ? parseKML(doc) : parseGPX(doc);
  }
  const points = out.points.filter((p) => Number.isFinite(p[0]) && Number.isFinite(p[1]) && Math.abs(p[1]) <= 90 && Math.abs(p[0]) <= 180);
  if (points.length < 2) throw new Error("no_track");
  const first = points.find((p) => p[3])?.[3];
  return {
    name: out.name || file.name.replace(/\.[^.]+$/, ""),
    points: simplify(points),
    stats: routeStats(points), // calcolate sui punti originali, più precise
    date: localDay(first ? new Date(first) : new Date()),
  };
}

// ---- esportazione ----
const esc = (s) => String(s || "").replace(/[<>&"']/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&apos;" })[c]);
export function toGPX(route) {
  const pts = route.points
    .map(([lng, lat, ele, t]) => `      <trkpt lat="${lat.toFixed(6)}" lon="${lng.toFixed(6)}">${ele != null ? `<ele>${ele.toFixed(1)}</ele>` : ""}${t ? `<time>${new Date(t).toISOString()}</time>` : ""}</trkpt>`)
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="Experiences" xmlns="http://www.topografix.com/GPX/1/1">
  <trk>
    <name>${esc(route.name)}</name>
    <type>${esc(route.type)}</type>
    <trkseg>
${pts}
    </trkseg>
  </trk>
</gpx>
`;
}

// ---- percorso a tappe (fino a 10 punti) ----
export const MAX_WAYPOINTS = 10;
// Strada vera tra le tappe con OSRM (server gratuito di FOSSGIS su dati OpenStreetMap).
// Se il servizio non risponde, si ripiega sulla linea dritta tra i punti.
const OSRM = { hike: ["routed-foot", "foot"], bike: ["routed-bike", "bike"], moto: ["routed-car", "driving"], car: ["routed-car", "driving"] };
export async function routeThrough(waypoints, type, signal) {
  const [srv, prof] = OSRM[type] || OSRM.car;
  const coords = waypoints.map((w) => `${w.lng.toFixed(6)},${w.lat.toFixed(6)}`).join(";");
  const res = await fetch(`https://routing.openstreetmap.de/${srv}/route/v1/${prof}/${coords}?overview=full&geometries=geojson`, { signal });
  if (!res.ok) throw new Error("routing_failed");
  const json = await res.json();
  const r = json.routes?.[0];
  if (json.code !== "Ok" || !r) throw new Error("routing_failed");
  return { points: simplify(r.geometry.coordinates.map(([x, y]) => [x, y, null, null])), distance_km: Math.round(r.distance / 10) / 100 };
}
export function straightThrough(waypoints) {
  const points = waypoints.map((w) => [w.lng, w.lat, null, null]);
  return { points, distance_km: routeStats(points).distance_km };
}

// ---- registrazione col GPS ----
// Il percorso in corso è salvato in localStorage a ogni punto: se la pagina si ricarica non si perde.
// Limite dei browser: la registrazione va avanti solo con l'app aperta e lo schermo acceso
// (qui chiediamo allo schermo di restare acceso con la Wake Lock API).
const REC_KEY = "exp.recording";
const IDLE = { active: false, paused: false, type: "hike", points: [], startedAt: null, error: null, accuracy: null };
let rec = IDLE;
let recLoaded = false;
const recListeners = new Set();
let watchId = null;
let wakeLock = null;

function loadRec() {
  if (recLoaded || typeof window === "undefined") return;
  recLoaded = true;
  try { const saved = JSON.parse(localStorage.getItem(REC_KEY) || "null"); if (saved?.active) rec = { ...IDLE, ...saved, paused: true }; } catch {}
}
function setRec(patch, persist = true) {
  rec = { ...rec, ...patch };
  if (persist) { try { rec.active ? localStorage.setItem(REC_KEY, JSON.stringify({ ...rec, error: null })) : localStorage.removeItem(REC_KEY); } catch {} }
  recListeners.forEach((l) => l());
}
export function useRecording() {
  return useSyncExternalStore((l) => { recListeners.add(l); return () => recListeners.delete(l); }, () => { loadRec(); return rec; }, () => IDLE);
}

async function keepAwake(on) {
  try {
    if (on && "wakeLock" in navigator && !wakeLock) { wakeLock = await navigator.wakeLock.request("screen"); wakeLock.addEventListener?.("release", () => { wakeLock = null; }); }
    if (!on && wakeLock) { await wakeLock.release(); wakeLock = null; }
  } catch {}
}
if (typeof document !== "undefined") document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && rec.active && !rec.paused) keepAwake(true); });

function onPosition(pos) {
  const { longitude, latitude, altitude, accuracy } = pos.coords;
  if (accuracy > 50) { setRec({ accuracy }, false); return; } // punto troppo impreciso
  const p = [longitude, latitude, altitude == null ? null : Math.round(altitude * 10) / 10, pos.timestamp || Date.now()];
  const last = rec.points[rec.points.length - 1];
  // distanza minima tra due punti: a piedi più fitta, in moto e in auto più larga (così anche i giri lunghi restano leggeri)
  const minStep = { hike: 5, bike: 10, moto: 25, car: 25 }[rec.type] || 10;
  if (last && hav(last, p) * 1000 < Math.max(minStep, accuracy / 2)) { setRec({ accuracy }, false); return; } // fermo
  setRec({ points: [...rec.points, p], accuracy, error: null });
}
function onError(err) { setRec({ error: err.code === 1 ? "denied" : "unavailable" }, false); }

function watch() {
  if (!navigator.geolocation) { setRec({ error: "unsupported" }, false); return; }
  if (watchId != null) navigator.geolocation.clearWatch(watchId);
  watchId = navigator.geolocation.watchPosition(onPosition, onError, { enableHighAccuracy: true, maximumAge: 0, timeout: 30000 });
  keepAwake(true);
}
function unwatch() {
  if (watchId != null) navigator.geolocation.clearWatch(watchId);
  watchId = null;
  keepAwake(false);
}

export function startRecording(type) {
  loadRec();
  setRec({ ...IDLE, active: true, type, startedAt: Date.now() });
  watch();
}
export function pauseRecording() { unwatch(); setRec({ paused: true }); }
export function resumeRecording() { setRec({ paused: false }); watch(); }
export function setRecordingType(type) { setRec({ type }); }
export function stopRecording() {
  unwatch();
  const out = { type: rec.type, points: rec.points, startedAt: rec.startedAt };
  setRec(IDLE);
  return out;
}

// Importa un file GPX/KML/GeoJSON come nuovo percorso (da Percorsi e da Nuova esperienza).
// Errori: "too_big", "no_track" o file non leggibile.
export async function importTrackFile(file, { type = "hike", untitled = "Route" } = {}) {
  if (file.size > 30 * 1024 * 1024) throw new Error("too_big");
  const tr = await readTrackFile(file);
  const st = tr.stats;
  return put("routes", {
    id: uid(), name: (tr.name.trim() || untitled).slice(0, 120), type, date: tr.date, notes: "", trip_id: null,
    points: tr.points, distance_km: st.distance_km, elevation_gain: st.elevation_gain, duration_s: st.duration_s,
    source: "import", created_at: new Date().toISOString(),
  });
}

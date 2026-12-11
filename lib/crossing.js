"use client";
// Paesi attraversati dai percorsi (moto, auto, bici, trekking) e km fatti in ogni paese.
// Si calcola sul telefono con la stessa carta dei confini del globo: nessun servizio esterno.
// Il risultato di ogni percorso si tiene in memoria e in localStorage, così non si ricalcola ogni volta.
import { geoBounds, geoContains } from "d3-geo";
import { hav } from "./routes";

const STEP_KM = 0.5; // un controllo ogni mezzo km di percorso
const CACHE_KEY = "exp.crossing.v1";
const mem = new Map();
let stored = null;
let boxes = null, boxesFc = null;

function cache() {
  if (stored) return stored;
  try { stored = JSON.parse(localStorage.getItem(CACHE_KEY) || "{}"); } catch { stored = {}; }
  return stored;
}
function save() { try { localStorage.setItem(CACHE_KEY, JSON.stringify(stored)); } catch {} }

// riquadri dei paesi, per scartare subito quelli lontani
function prep(fc) {
  if (boxesFc === fc) return boxes;
  boxesFc = fc;
  boxes = fc.features.map((f) => ({ f, b: geoBounds(f) }));
  return boxes;
}
const inBox = ([[x0, y0], [x1, y1]], lng, lat) => lat >= y0 && lat <= y1 && (x0 <= x1 ? lng >= x0 && lng <= x1 : lng >= x0 || lng <= x1);

function countryAt(fc, lng, lat, hint) {
  if (hint && geoContains(hint, [lng, lat])) return hint;
  for (const { f, b } of prep(fc)) if (inBox(b, lng, lat) && f !== hint && geoContains(f, [lng, lat])) return f;
  return null;
}

// [{ id, name, km }] dal paese con più km; i tratti in mare (traghetti) non contano
export function routeCrossing(route, fc) {
  const pts = route?.points;
  if (!fc || !pts?.length) return [];
  const key = route.id + ":" + pts.length + ":" + (route.distance_km ?? "");
  if (mem.has(key)) return mem.get(key);
  const c = cache()[route.id];
  if (c && c.k === key) { mem.set(key, c.c); return c.c; }

  const km = new Map();
  let cur = countryAt(fc, pts[0][0], pts[0][1], null);
  let acc = 0;
  for (let i = 1; i < pts.length; i++) {
    const d = hav(pts[i - 1], pts[i]);
    acc += d;
    if (acc < STEP_KM && i < pts.length - 1) { if (cur) km.set(cur, (km.get(cur) || 0) + d); continue; }
    acc = 0;
    cur = countryAt(fc, pts[i][0], pts[i][1], cur);
    if (cur) km.set(cur, (km.get(cur) || 0) + d);
  }
  const out = [...km.entries()]
    .map(([f, k]) => ({ id: String(f.id), name: f.properties?.name || "", km: Math.round(k * 10) / 10 }))
    .filter((x) => x.km >= 1)
    .sort((a, b) => b.km - a.km);
  mem.set(key, out);
  cache()[route.id] = { k: key, c: out };
  save();
  return out;
}

// Tutti i percorsi insieme: km per paese, dal più percorso
export function crossingTotals(routes, fc) {
  const tot = new Map();
  for (const r of routes) for (const x of routeCrossing(r, fc)) {
    const t = tot.get(x.id) || { id: x.id, name: x.name, km: 0, routes: 0 };
    t.km += x.km; t.routes++;
    tot.set(x.id, t);
  }
  return [...tot.values()].map((t) => ({ ...t, km: Math.round(t.km) })).sort((a, b) => b.km - a.km);
}

// Codice ISO a 2 lettere dal nome inglese della carta (per bandiera e nome in italiano)
const ALIASES = {
  "United States of America": "US", "Bosnia and Herz.": "BA", "Dem. Rep. Congo": "CD", "Central African Rep.": "CF",
  "Dominican Rep.": "DO", "Eq. Guinea": "GQ", "S. Sudan": "SS", "Solomon Is.": "SB", "Faeroe Is.": "FO", "Macedonia": "MK",
  "North Macedonia": "MK", "Turkey": "TR", "Czech Rep.": "CZ", "Côte d'Ivoire": "CI", "W. Sahara": "EH", "Falkland Is.": "FK",
  "Fr. Polynesia": "PF", "Fr. S. Antarctic Lands": "TF", "Marshall Is.": "MH", "N. Mariana Is.": "MP", "Cayman Is.": "KY",
  "Turks and Caicos Is.": "TC", "U.S. Virgin Is.": "VI", "British Virgin Is.": "VG", "St. Kitts and Nevis": "KN",
  "St. Vin. and Gren.": "VC", "Antigua and Barb.": "AG", "São Tomé and Principe": "ST", "Cook Is.": "CK", "eSwatini": "SZ",
  "Swaziland": "SZ", "Myanmar": "MM", "Vatican": "VA", "Kosovo": "XK", "Taiwan": "TW", "Palestine": "PS",
  "Hong Kong": "HK", "Macao": "MO", "Congo": "CG", "Cabo Verde": "CV", "Trinidad and Tobago": "TT", "Saint Lucia": "LC",
  "Åland": "AX", "St-Martin": "MF", "St-Barthélemy": "BL", "Saint Helena": "SH", "Pitcairn Is.": "PN", "Wallis and Futuna Is.": "WF",
  "St. Pierre and Miquelon": "PM", "S. Geo. and the Is.": "GS", "Br. Indian Ocean Ter.": "IO", "Heard I. and McDonald Is.": "HM",
};
let byName = null;
export function codeForName(name) {
  if (!name) return null;
  if (ALIASES[name]) return ALIASES[name];
  if (!byName) {
    byName = {};
    try {
      const dn = new Intl.DisplayNames(["en"], { type: "region" });
      const A = 65;
      for (let i = 0; i < 26; i++) for (let j = 0; j < 26; j++) {
        const c = String.fromCharCode(A + i, A + j);
        const n = dn.of(c);
        if (n && n !== c) byName[n.replace(/’/g, "'")] = c;
      }
    } catch {}
  }
  return byName[name.replace(/’/g, "'")] || null;
}

// "🇮🇹 Italia": bandiera e nome nella lingua dell'app (se il paese è riconosciuto)
const flag = (cc) => cc.replace(/./g, (c) => String.fromCodePoint(127397 + c.charCodeAt(0)));
const dn = {};
export function crossLabel(c, lang) {
  const code = codeForName(c.name);
  if (!code) return c.name;
  let name = c.name;
  try { name = (dn[lang] ||= new Intl.DisplayNames([lang], { type: "region" })).of(code) || c.name; } catch {}
  return code === "XK" ? name : `${flag(code)} ${name}`;
}

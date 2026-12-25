"use client";
// Statistiche e badge calcolati dalle visite. Le chiavi dei badge sono fisse,
// i nomi stanno nei file di lingua (messages/*.json → "badges.<chiave>").
import { tripLegs } from "./itinerary";
import { crossingTotals, routeCrossing } from "./crossing";
import { passesDone, reachedNordkapp } from "./passes";
import { countryIdFor, distanceKm } from "./geo";
import { put, now, getSnapshot } from "./db";
import { localDay } from "./dates";

// Esperienze "in programma": data futura. Non contano in paesi, statistiche e badge finché la data non arriva.
export const isPlanned = (v, today = localDay()) => (v.visited_on || "") > today;
export const pastVisits = (visits, today = localDay()) => visits.filter((v) => !isPlanned(v, today));

export function visitsByPlace(visits) {
  const m = new Map();
  for (const v of visits) {
    if (!m.has(v.place_id)) m.set(v.place_id, []);
    m.get(v.place_id).push(v);
  }
  return m;
}

export function computeStats({ places, visits: allVisits, trips, routes = [] }, fc, year = null) {
  const visits = pastVisits(allVisits);
  const vs = year ? visits.filter((v) => v.visited_on?.startsWith(String(year))) : visits;
  const allByPlace = visitsByPlace(allVisits); // anche quelle in programma (per le schede dei luoghi)
  const byPlace = visitsByPlace(vs);
  const placeMap = new Map(places.map((p) => [p.id, p]));
  const visited = [...byPlace.keys()].map((id) => placeMap.get(id)).filter(Boolean);

  const countries = new Map(); // chiave (codice ISO) -> {name, code, first, places}
  const polygons = new Set(); // poligoni da colorare sul globo
  const codeToPolygon = new Map();
  const cities = new Set();
  const perCategory = { restaurant: 0, airport: 0, stadium: 0, experience: 0, other: 0 }; // + tutte le altre categorie usate
  for (const p of visited) {
    perCategory[p.category] = (perCategory[p.category] || 0) + 1;
    if (p.city) cities.add(p.city + "|" + (p.country_code || ""));
    if (p.category === "airport") continue; // aeroporti = scalo: solo il puntino, il paese non conta come visitato
    const c = countryIdFor(fc, p);
    if (!c) continue;
    if (c.polygon) { polygons.add(c.polygon); if (c.code) codeToPolygon.set(c.code, c.polygon); }
    const first = byPlace.get(p.id).reduce((m, v) => (v.visited_on < m ? v.visited_on : m), "9999");
    const cur = countries.get(c.key) || { id: c.key, code: c.code, name: c.name, first, places: 0 };
    cur.places++;
    if (first < cur.first) cur.first = first;
    countries.set(c.key, cur);
  }
  // M-03 (QA 24/12): un paese conta solo con un luogo vero (non uno scalo), ma una volta che conta
  // il numero dei suoi luoghi comprende anche gli aeroporti: così lista Paesi e Statistiche dicono lo stesso numero
  for (const p of visited) {
    if (p.category !== "airport") continue;
    const c = countryIdFor(fc, p);
    if (c && countries.has(c.key)) countries.get(c.key).places++;
  }
  for (const c of countries.values()) if (c.code && codeToPolygon.has(c.code)) polygons.add(codeToPolygon.get(c.code));
  const countryList = [...countries.values()];
  const latestCountry = countryList.sort((a, b) => b.first.localeCompare(a.first))[0] || null;
  const topCountries = [...countryList].sort((a, b) => b.places - a.places).slice(0, 5);

  // km volati: aeroporti consecutivi (in ordine di data) dentro lo stesso viaggio
  let km = 0;
  for (const route of flightRoutes({ places, visits: vs, trips })) km += distanceKm(route[0], route[1]);
  for (const leg of tripLegs({ places, visits: vs })) if (leg.mode === "flight") km += distanceKm(leg[0], leg[1]);

  const restaurants = visited
    .filter((p) => p.category === "restaurant")
    .map((p) => ({ place: p, avg: avg(byPlace.get(p.id).map((v) => v.rating).filter(Boolean)), n: byPlace.get(p.id).length }))
    .filter((r) => r.avg)
    .sort((a, b) => b.avg - a.avg || b.n - a.n)
    .slice(0, 3);

  // paesi attraversati dai percorsi già fatti (non quelli in programma) e km per paese
  const today = localDay();
  const doneRoutes = routes.filter((r) => (!r.date || r.date <= today) && (!year || r.date?.startsWith(String(year))));
  const kmByCountry = fc ? crossingTotals(doneRoutes, fc) : [];
  const crossedIds = new Set(kmByCountry.map((c) => c.id).filter((id) => !polygons.has(id))); // attraversati ma senza luoghi
  return { visited, byPlace, allByPlace, kmByCountry, crossedIds, countries: countryList, countryIds: polygons, cities, perCategory, latestCountry, topCountries, km, restaurants };
}

export const avg = (arr) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0);

// Coppie [aeroporto A, aeroporto B] volate, per disegnare le rotte e contare i km
export function flightRoutes({ places, visits }) {
  const placeMap = new Map(places.map((p) => [p.id, p]));
  const byTrip = new Map();
  for (const v of visits) {
    const p = placeMap.get(v.place_id);
    if (!v.trip_id || v.details?.step || p?.category !== "airport") continue; // le tappe di un itinerario hanno le loro tratte
    if (!byTrip.has(v.trip_id)) byTrip.set(v.trip_id, []);
    byTrip.get(v.trip_id).push({ v, p });
  }
  const routes = [];
  for (const list of byTrip.values()) {
    list.sort((a, b) => (a.v.visited_on + a.v.created_at).localeCompare(b.v.visited_on + b.v.created_at));
    for (let i = 1; i < list.length; i++) if (list[i].p.id !== list[i - 1].p.id) { const r = [list[i - 1].p, list[i].p]; r.planned = isPlanned(list[i].v); routes.push(r); }
  }
  return routes;
}

// ---- Badge ----
export const LEVELS = ["bronze", "silver", "gold"];
export const LEVEL_COLORS = { bronze: "#C98B5A", silver: "#C9D1DC", gold: "#E9C46A" };

const LEVEL_BADGES = [
  { group: "groundhopper", category: "stadium", unit: "unit_stadium", targets: [5, 10, 25] },
  { group: "frequent_flyer", category: "airport", unit: "unit_airport", targets: [5, 15, 30] },
  { group: "foodie", category: "restaurant", unit: "unit_restaurant", targets: [10, 50, 100] },
  { group: "explorer", category: "country", unit: "unit_country", targets: [5, 15, 30] },
  // 2.5 – da motociclista
  { group: "pass_hunter", category: "passes", unit: "unit_pass", targets: [3, 10, 25] },
  { group: "country_rider", category: "moto_countries", unit: "unit_moto_country", targets: [3, 8, 15] },
];

const SPECIAL = ["far_north", "regular", "full_year", "lightning_weekend", "full_away_day", "all_continents", "moto_traveller", "hiker", "nordkapp", "grand_tour"];
export const TOTAL_BADGES = LEVEL_BADGES.length * 3 + SPECIAL.length;

export function computeBadges(data, fc) {
  const st = computeStats(data, fc);
  const visits = pastVisits(data.visits);
  const placeMap = new Map(data.places.map((p) => [p.id, p]));
  // da motociclista: passi fatti e paesi con almeno 50 km in moto
  const today = localDay();
  const motoRoutes = (data.routes || []).filter((r) => r.type === "moto" && (!r.date || r.date <= today));
  const motoCountries = fc ? crossingTotals(motoRoutes, fc).filter((c) => c.km >= 50).length : 0;
  const counts = { ...st.perCategory, country: st.countries.length, passes: passesDone(data).size, moto_countries: motoCountries };

  const levels = LEVEL_BADGES.map((b) => {
    const value = counts[b.category] || 0;
    const reached = b.targets.filter((t) => value >= t).length; // 0..3
    const next = reached < 3 ? b.targets[reached] : null;
    return { ...b, value, reached, level: reached ? LEVELS[reached - 1] : null, nextLevel: next ? LEVELS[reached] : null, next };
  });

  const special = {};
  special.far_north = { value: st.visited.some((p) => p.lat >= 66.56) ? 1 : 0, target: 1 };
  special.regular = { value: Math.max(0, ...[...st.byPlace.values()].map((l) => l.length)), target: 5 };
  // un luogo nuovo ogni mese di un anno
  const firstByPlace = new Map();
  for (const v of visits) {
    const f = firstByPlace.get(v.place_id);
    if (!f || v.visited_on < f) firstByPlace.set(v.place_id, v.visited_on);
  }
  const monthsPerYear = {};
  for (const d of firstByPlace.values()) {
    const y = d.slice(0, 4);
    (monthsPerYear[y] ||= new Set()).add(d.slice(5, 7));
  }
  special.full_year = { value: Math.max(0, ...Object.values(monthsPerYear).map((s) => s.size)), target: 12 };
  // 3 luoghi diversi in 48 ore
  const sorted = [...visits].sort((a, b) => a.visited_on.localeCompare(b.visited_on));
  let best = 0;
  for (let i = 0; i < sorted.length; i++) {
    const start = new Date(sorted[i].visited_on).getTime();
    const set = new Set();
    for (let j = i; j < sorted.length && new Date(sorted[j].visited_on).getTime() - start <= 2 * 864e5; j++) set.add(sorted[j].place_id);
    best = Math.max(best, set.size);
  }
  special.lightning_weekend = { value: Math.min(best, 3), target: 3 };
  // aeroporto, stadio e ristorante nello stesso viaggio
  const tripCats = {};
  for (const v of visits) {
    const c = placeMap.get(v.place_id)?.category;
    if (v.trip_id && ["airport", "stadium", "restaurant"].includes(c)) (tripCats[v.trip_id] ||= new Set()).add(c);
  }
  special.full_away_day = { value: Math.max(0, ...Object.values(tripCats).map((s) => s.size)), target: 3 };
  // quattro "quadranti" del mondo (nord/sud × est/ovest)
  const quads = new Set(st.visited.map((p) => (p.lat >= 0 ? "N" : "S") + (p.lng >= 0 ? "E" : "W")));
  special.all_continents = { value: quads.size, target: 4 };

  // percorsi (1.3): km in moto e a piedi
  const kmOf = (type) => Math.round((data.routes || []).filter((r) => r.type === type).reduce((a, r) => a + (r.distance_km || 0), 0));
  special.moto_traveller = { value: Math.min(kmOf("moto"), 1000), target: 1000 };
  special.hiker = { value: Math.min(kmOf("hike"), 100), target: 100 };
  // 2.5: Capo Nord (percorso o luogo) e Grand Tour (5 paesi in un viaggio in moto, o in un solo giro)
  special.nordkapp = { value: reachedNordkapp(data) ? 1 : 0, target: 1 };
  const perTrip = new Map();
  if (fc) for (const r of motoRoutes) {
    const k = r.trip_id || "r:" + r.id;
    const set = perTrip.get(k) || new Set();
    for (const c of routeCrossing(r, fc)) set.add(c.id);
    perTrip.set(k, set);
  }
  special.grand_tour = { value: Math.min(5, Math.max(0, ...[...perTrip.values()].map((s) => s.size))), target: 5 };

  const specials = SPECIAL.map((key) => ({ key, ...special[key], earned: special[key].value >= special[key].target }));
  const earnedKeys = [
    ...levels.flatMap((l) => LEVELS.slice(0, l.reached).map((lv) => `${l.group}_${lv}`)),
    ...specials.filter((s) => s.earned).map((s) => s.key),
  ];
  return { levels, specials, earnedKeys };
}

// Salva i badge appena ottenuti (tabella user_badges) e li restituisce
export async function syncBadges(fc) {
  const data = getSnapshot();
  const { earnedKeys } = computeBadges(data, fc);
  const stored = new Set(data.badges.map((b) => b.key));
  const fresh = earnedKeys.filter((k) => !stored.has(k));
  for (const key of fresh) await put("badges", { key, earned_at: now() });
  return fresh;
}

export function badgeLabel(key, t) {
  const m = key.match(/^(.*)_(bronze|silver|gold)$/);
  if (m) return `${t("badges." + m[1])} · ${t("badges." + m[2])}`;
  return t("badges." + key);
}

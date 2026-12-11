"use client";
// Passi di montagna (Alpi, più qualche classico di Pirenei e Romania) e Capo Nord, per i badge da motociclista.
// Coordinate controllate con OpenStreetMap (Nominatim) l'11/12/2026. Un passo è "fatto" se un percorso già fatto
// passa a meno di 800 m dal valico, oppure se hai visitato un luogo lì.
import { localDay } from "./dates";

// [nome, lat, lng, quota m, paese]
const RAW = [
  ["Passo dello Stelvio", 46.5286, 10.4532, 2757, "IT"],
  ["Passo di Gavia", 46.3435, 10.4873, 2621, "IT"],
  ["Passo del Mortirolo", 46.2479, 10.2983, 1852, "IT"],
  ["Passo del Tonale", 46.2589, 10.5836, 1883, "IT"],
  ["Passo di Foscagno", 46.49, 10.2167, 2291, "IT"],
  ["Passo del Bernina", 46.4109, 10.0276, 2328, "CH"],
  ["Umbrailpass", 46.5416, 10.4332, 2501, "CH"],
  ["Passo dello Spluga", 46.5056, 9.3303, 2113, "CH"],
  ["Passo del San Bernardino", 46.4971, 9.1711, 2065, "CH"],
  ["Passo del San Gottardo", 46.5593, 8.5612, 2106, "CH"],
  ["Furkapass", 46.5727, 8.4152, 2429, "CH"],
  ["Grimselpass", 46.5615, 8.3377, 2164, "CH"],
  ["Sustenpass", 46.7297, 8.4472, 2224, "CH"],
  ["Passo della Novena", 46.4729, 8.3893, 2478, "CH"],
  ["Albulapass", 46.5823, 9.8377, 2312, "CH"],
  ["Flüelapass", 46.7475, 9.9503, 2383, "CH"],
  ["Julierpass", 46.4722, 9.7281, 2284, "CH"],
  ["Passo del Maloja", 46.3999, 9.6958, 1815, "CH"],
  ["Oberalppass", 46.6587, 8.6712, 2046, "CH"],
  ["Klausenpass", 46.8682, 8.8554, 1948, "CH"],
  ["Passo del Lucomagno", 46.5743, 8.8012, 1915, "CH"],
  ["Colle del Gran San Bernardo", 45.8691, 7.1704, 2469, "CH"],
  ["Colle del Piccolo San Bernardo", 45.6792, 6.8829, 2188, "IT"],
  ["Colle del Nivolet", 45.4792, 7.1423, 2612, "IT"],
  ["Colle dell'Agnello", 44.6839, 6.9796, 2744, "IT"],
  ["Colle della Lombarda", 44.2027, 7.1501, 2350, "IT"],
  ["Colle del Sestriere", 44.9578, 6.88, 2035, "IT"],
  ["Colle del Moncenisio", 45.2598, 6.9009, 2083, "FR"],
  ["Col de l'Iseran", 45.4171, 7.0309, 2764, "FR"],
  ["Col du Galibier", 45.0641, 6.4079, 2642, "FR"],
  ["Col de la Bonette", 44.3267, 6.8074, 2715, "FR"],
  ["Col d'Izoard", 44.8197, 6.735, 2360, "FR"],
  ["Col de la Croix de Fer", 45.2275, 6.2033, 2067, "FR"],
  ["Col de la Madeleine", 45.435, 6.3755, 2000, "FR"],
  ["Col du Télégraphe", 45.2027, 6.4446, 1566, "FR"],
  ["Col du Lautaret", 45.0352, 6.4051, 2058, "FR"],
  ["Col de Vars", 44.5383, 6.7026, 2108, "FR"],
  ["Passo Sella", 46.5081, 11.7673, 2240, "IT"],
  ["Passo Pordoi", 46.4876, 11.8122, 2239, "IT"],
  ["Passo Gardena", 46.5498, 11.8084, 2121, "IT"],
  ["Passo Campolongo", 46.5139, 11.8724, 1875, "IT"],
  ["Passo Giau", 46.4831, 12.0539, 2236, "IT"],
  ["Passo Falzarego", 46.5188, 12.0084, 2105, "IT"],
  ["Passo Valparola", 46.5251, 11.9974, 2192, "IT"],
  ["Passo Fedaia", 46.464, 11.8626, 2057, "IT"],
  ["Passo San Pellegrino", 46.3784, 11.7917, 1918, "IT"],
  ["Passo Rolle", 46.2963, 11.7863, 1984, "IT"],
  ["Passo Tre Croci", 46.557, 12.2019, 1805, "IT"],
  ["Passo Duran", 46.3249, 12.0961, 1601, "IT"],
  ["Passo delle Erbe", 46.6751, 11.8143, 2003, "IT"],
  ["Passo Manghen", 46.1694, 11.4369, 2047, "IT"],
  ["Passo del Rombo", 46.9053, 11.0973, 2474, "AT"],
  ["Passo di Monte Giovo", 46.8396, 11.3215, 2094, "IT"],
  ["Passo di Pennes", 46.8188, 11.4413, 2215, "IT"],
  ["Passo Stalle", 46.8877, 12.1997, 2052, "AT"],
  ["Passo del Brennero", 47.0074, 11.5067, 1370, "AT"],
  ["Passo di Resia", 46.8344, 10.5102, 1504, "IT"],
  ["Passo San Marco", 46.0472, 9.6228, 1992, "IT"],
  ["Passo del Vivione", 46.0366, 10.1993, 1828, "IT"],
  ["Passo Crocedomini", 45.9075, 10.4095, 1892, "IT"],
  ["Großglockner Hochalpenstraße (Hochtor)", 47.0812, 12.8426, 2504, "AT"],
  ["Silvretta (Bielerhöhe)", 46.918, 10.0956, 2032, "AT"],
  ["Hahntennjoch", 47.2873, 10.6555, 1894, "AT"],
  ["Arlbergpass", 47.1294, 10.2117, 1793, "AT"],
  ["Nockalmstraße (Eisentalhöhe)", 46.87, 13.75, 2042, "AT"],
  ["Sölkpass", 47.2717, 14.0797, 1790, "AT"],
  ["Passo di Monte Croce Carnico", 46.6036, 12.9451, 1357, "AT"],
  ["Passo del Vršič", 46.4339, 13.7431, 1611, "SI"],
  ["Passo del Mangart", 46.4456, 13.6495, 2072, "SI"],
  ["Passo del Predil", 46.4186, 13.5782, 1156, "IT"],
  ["Colle del Colombardo", 45.1873, 7.3111, 1898, "IT"],
  ["Colle delle Finestre", 45.072, 7.0533, 2178, "IT"],
  ["Passo del Sempione", 46.2502, 8.0317, 2005, "CH"],
  ["Col du Pillon", 46.3534, 7.2046, 1546, "CH"],
  ["Col de la Forclaz", 46.0581, 7.0011, 1527, "CH"],
  ["Col du Tourmalet", 42.9084, 0.1453, 2115, "FR"],
  ["Col d'Aubisque", 42.9766, -0.3398, 1709, "FR"],
  ["Transfăgărășan (Lago Bâlea)", 45.6036, 24.6158, 2042, "RO"],
  ["Transalpina (Pasul Urdele)", 45.3452, 23.6567, 2145, "RO"]
];
export const PASSES = RAW.map(([name, lat, lng, ele, cc], i) => ({ id: i, name, lat, lng, ele, cc }));
export const NORDKAPP = { lat: 71.17, lng: 25.7859 };

const NEAR_KM = 0.8;
const KX = (lat) => 111.32 * Math.cos((lat * Math.PI) / 180);

// distanza in km tra un punto e un segmento (piano locale: va bene per distanze piccole)
function segDist(p, a, b) {
  const kx = KX(p.lat), ky = 110.57;
  const ax = (a[0] - p.lng) * kx, ay = (a[1] - p.lat) * ky, bx = (b[0] - p.lng) * kx, by = (b[1] - p.lat) * ky;
  const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
  const t = l2 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / l2)) : 0;
  return Math.hypot(ax + t * dx, ay + t * dy);
}
function routeNear(route, p, km) {
  const pts = route.points || [];
  const pad = km / 100; // circa in gradi
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i];
    if (Math.max(a[1], b[1]) < p.lat - pad || Math.min(a[1], b[1]) > p.lat + pad || Math.max(a[0], b[0]) < p.lng - pad * 2 || Math.min(a[0], b[0]) > p.lng + pad * 2) continue;
    if (segDist(p, a, b) <= km) return true;
  }
  return pts.length === 1 && segDist(p, pts[0], pts[0]) <= km;
}
const placeNear = (place, p, km) => place.lat != null && segDist(p, [place.lng, place.lat], [place.lng, place.lat]) <= km;

const memo = new Map();
// passi fatti: id -> { date, routeId?, placeId? } (la prima volta)
export function passesDone({ routes = [], places = [], visits = [] }) {
  const today = localDay();
  const done = new Map();
  const mark = (id, date, ref) => { const d = done.get(id); if (!d || (date || "9") < (d.date || "9")) done.set(id, { date, ...ref }); };
  for (const r of routes) {
    if (r.date && r.date > today) continue; // percorsi in programma: non ancora
    const key = r.id + ":" + (r.points?.length || 0);
    let hits = memo.get(key);
    if (!hits) { hits = PASSES.filter((p) => routeNear(r, p, NEAR_KM)).map((p) => p.id); memo.set(key, hits); }
    for (const id of hits) mark(id, r.date, { routeId: r.id });
  }
  const visitedDate = new Map();
  for (const v of visits) if ((v.visited_on || "") <= today) { const d = visitedDate.get(v.place_id); if (!d || v.visited_on < d) visitedDate.set(v.place_id, v.visited_on); }
  for (const pl of places) {
    if (!visitedDate.has(pl.id)) continue;
    for (const p of PASSES) if (placeNear(pl, p, NEAR_KM)) mark(p.id, visitedDate.get(pl.id), { placeId: pl.id });
  }
  return done;
}

// passi su cui passa un percorso (anche in programma), dal più alto
export function routePasses(route) {
  const key = route.id + ":" + (route.points?.length || 0) + ":all";
  let hits = memo.get(key);
  if (!hits) { hits = PASSES.filter((p) => routeNear(route, p, NEAR_KM)).map((p) => p.id); memo.set(key, hits); }
  return hits.map((id) => PASSES[id]).sort((a, b) => b.ele - a.ele);
}

// Capo Nord raggiunto (percorso o luogo entro 3 km)
export function reachedNordkapp({ routes = [], places = [], visits = [] }) {
  const today = localDay();
  if (routes.some((r) => (!r.date || r.date <= today) && routeNear(r, NORDKAPP, 3))) return true;
  const visited = new Set(visits.filter((v) => (v.visited_on || "") <= today).map((v) => v.place_id));
  return places.some((p) => visited.has(p.id) && placeNear(p, NORDKAPP, 3));
}

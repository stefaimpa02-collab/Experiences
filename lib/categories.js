// Categorie: predefinite (nel codice, colori da 02-design) e personalizzate dall'utente
// (tabella locale "categories", sincronizzata con Supabase). Un luogo salva in `category`
// la chiave della predefinita (es. "pub") oppure l'id della categoria personalizzata.
import { getSnapshot } from "./db";

export const CATEGORIES = ["restaurant", "pub", "cafe", "shop", "hotel", "airport", "stadium", "museum", "experience", "nature", "other"];

export const CATEGORY_COLORS = {
  restaurant: "#FF7E6B",
  pub: "#E58FB0",
  cafe: "#D9B38C",
  shop: "#F4F1E8",
  hotel: "#9AD08F",
  airport: "#7AA7FF",
  stadium: "#3DD6C4",
  museum: "#B8C4D6",
  experience: "#C69CFF",
  nature: "#6CC08B",
  other: "#9FB0C6", // grigio-azzurro: si vede sia sul tema scuro sia su quello chiaro
};

// Icona (components/Icon.js) per ogni categoria predefinita
const CATEGORY_ICONS = {
  restaurant: "restaurant", pub: "glass", cafe: "cup", shop: "bag", hotel: "bed", airport: "airport",
  stadium: "stadium", museum: "museum", experience: "experience", nature: "tree", other: "other",
};

// Scelte disponibili per le categorie personalizzate (come nella schermata "Categorie")
export const CUSTOM_ICONS = ["mount", "grape", "tree", "star", "glass", "bag", "cup", "bed", "museum", "heart", "flag", "camera"];
export const CUSTOM_COLORS = ["#FF8A65", "#F2A65A", "#E9C46A", "#6CC08B", "#7AA7FF", "#C69CFF", "#E58FB0", "#B07CC6"];

export const WISH_COLOR = "#E9C46A";
// Globo: viaggi nuovi (in programma) in verde, viaggi passati in arancio
export const FUTURE_COLOR = "#5CCB7A";
export const PAST_COLOR = "#F2A65A";
export const CROSSED_COLOR = "#F6C795"; // paesi solo attraversati (più chiaro e più trasparente)

// Campi del JSON "details" della visita, per categoria (vedi schema.sql)
export const DETAIL_FIELDS = {
  airport: ["iata", "airline", "flight"],
  stadium: ["match", "score", "section", "homeTeam"],
  restaurant: ["cuisine", "dishes"],
  experience: ["duration", "organizer"],
};

// Dati di una categoria (predefinita o personalizzata): { key, color, icon, custom, name }
export function catMeta(key, custom = getSnapshot().categories) {
  if (CATEGORY_COLORS[key]) return { key, color: CATEGORY_COLORS[key], icon: CATEGORY_ICONS[key], custom: false };
  const c = custom?.find((x) => x.id === key);
  if (c) return { key, color: c.color, icon: c.icon, custom: true, name: c.name };
  return { key: "other", color: CATEGORY_COLORS.other, icon: "other", custom: false };
}

export const catColor = (key) => catMeta(key).color;
export const catIcon = (key) => catMeta(key).icon;
// Nome da mostrare: plurale ("Ristoranti", per filtri ed elenchi) o singolare ("Ristorante")
export function catLabel(key, t, { plural = false } = {}) {
  const m = catMeta(key);
  if (m.custom) return m.name ? m.name.charAt(0).toLocaleUpperCase() + m.name.slice(1) : m.name; // "mare" → "Mare", come le altre
  return t((plural ? "categories." : "category.") + m.key);
}

// Tutte le categorie, predefinite e poi personalizzate
export function allCategories(custom = getSnapshot().categories) {
  return [...CATEGORIES, ...[...(custom || [])].sort((a, b) => a.name.localeCompare(b.name)).map((c) => c.id)];
}

// Indovina la categoria dal risultato di Nominatim
export function guessCategory(r) {
  const cls = r.class || r.category;
  const type = r.type;
  if (type === "aerodrome" || cls === "aeroway") return "airport";
  if (type === "stadium" || (cls === "leisure" && type === "sports_centre")) return "stadium";
  if (["pub", "bar", "biergarten", "nightclub"].includes(type)) return "pub";
  if (["cafe", "ice_cream"].includes(type)) return "cafe";
  if (["restaurant", "fast_food", "food_court"].includes(type)) return "restaurant";
  if (["hotel", "hostel", "guest_house", "motel", "apartment", "chalet", "camp_site", "alpine_hut"].includes(type)) return "hotel";
  if (["museum", "gallery"].includes(type)) return "museum";
  if (cls === "shop" || type === "marketplace" || type === "mall") return "shop";
  if (cls === "natural" || ["park", "nature_reserve", "national_park", "beach_resort", "garden"].includes(type)) return "nature";
  if (cls === "tourism" || cls === "historic" || ["theatre", "theme_park", "zoo", "attraction", "viewpoint", "aquarium", "place_of_worship", "cinema", "arts_centre"].includes(type)) return "experience";
  return "other";
}

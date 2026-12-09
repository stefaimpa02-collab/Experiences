// Viaggio a tappe: ogni tappa è una visita del viaggio con details.step (tipo), time e order.
import { catColor } from "./categories";
import { localDay } from "./dates";

export const STEP_TYPES = [
  { key: "depart", icon: "flag", color: "#3DD6C4" },
  { key: "flight", icon: "airport", cat: "airport", transport: true },
  { key: "train", icon: "train", transport: true },
  { key: "car", icon: "car", transport: true },
  { key: "ship", icon: "ship", transport: true },
  { key: "arrive", icon: "pin", color: "#F2A65A" },
  { key: "city", icon: "globe", color: "#7AA7FF" },
  { key: "museum", icon: "museum", cat: "museum" },
  { key: "restaurant", icon: "restaurant", cat: "restaurant" },
  { key: "hotel", icon: "bed", cat: "hotel" },
  { key: "experience", icon: "experience", cat: "experience" },
];
export const stepType = (key) => STEP_TYPES.find((s) => s.key === key) || STEP_TYPES[6];
export const stepColor = (key) => { const s = stepType(key); return s.color || (s.cat ? catColor(s.cat) : "#7AA7FF"); };
export const isStep = (v) => !!v.details?.step;

// tappe in ordine: data, ora, poi ordine di inserimento
export function sortSteps(visits) {
  return [...visits].sort((a, b) =>
    (a.visited_on || "").localeCompare(b.visited_on || "") ||
    (a.details?.time || "99").localeCompare(b.details?.time || "99") ||
    (b.details?.step === "depart") - (a.details?.step === "depart") || // nello stesso giorno la partenza viene prima
    (a.details?.order || 0) - (b.details?.order || 0) ||
    (a.created_at || "").localeCompare(b.created_at || ""));
}

// tratte da disegnare: dalla tappa precedente a ogni tappa di trasporto o di arrivo in un luogo diverso
export function tripLegs({ places, visits }) {
  const placeMap = new Map(places.map((p) => [p.id, p]));
  const byTrip = new Map();
  for (const v of visits) {
    if (!v.trip_id || !isStep(v)) continue;
    if (!byTrip.has(v.trip_id)) byTrip.set(v.trip_id, []);
    byTrip.get(v.trip_id).push(v);
  }
  const legs = [];
  for (const list of byTrip.values()) {
    const steps = sortSteps(list);
    for (let i = 1; i < steps.length; i++) {
      const a = placeMap.get(steps[i - 1].place_id), b = placeMap.get(steps[i].place_id);
      const type = stepType(steps[i].details.step);
      if (!a || !b || a.id === b.id || !(type.transport || type.key === "arrive")) continue;
      const leg = [a, b];
      leg.mode = type.key;
      leg.planned = (steps[i].visited_on || "") > localDay(); // tratta di un viaggio in programma
      legs.push(leg);
    }
  }
  return legs;
}

"use client";
// Dati pronti per globo e mappa: pin filtrati, paesi visitati, rotte dei voli e percorsi
import { useMemo } from "react";
import { useData } from "./db";
import { useCountries } from "./geo";
import { computeStats, flightRoutes } from "./stats";
import { tripLegs } from "./itinerary";

export function useAtlas({ category = "all", year = null, minRating = 0 } = {}) {
  const data = useData();
  const fc = useCountries();

  return useMemo(() => {
    const stats = computeStats(data, fc);
    const filteredVisits = data.visits.filter(
      (v) => (!year || v.visited_on?.startsWith(String(year))) && (!minRating || (v.rating || 0) >= minRating)
    );
    const visitedIds = new Set(filteredVisits.map((v) => v.place_id));
    const points = data.places
      .filter((p) => category === "all" || p.category === category)
      .filter((p) => visitedIds.has(p.id) || (p.wish && !stats.byPlace.has(p.id) && !year && !minRating))
      .map((p) => ({ ...p, wish: !stats.byPlace.has(p.id) }));
    const countries = fc ? { type: "FeatureCollection", features: fc.features.filter((f) => stats.countryIds.has(String(f.id))) } : null;
    const routes = category === "all" || category === "airport"
      ? [...flightRoutes({ places: data.places, visits: filteredVisits }), ...tripLegs({ places: data.places, visits: filteredVisits }).filter((l) => category === "all" || l.mode === "flight")]
      : [];
    const years = [...new Set(data.visits.map((v) => v.visited_on?.slice(0, 4)).filter(Boolean))].sort().reverse();
    // percorsi registrati o importati: visibili con "Tutti" (e filtrati per anno)
    const tracks = category === "all" ? data.routes.filter((r) => !year || r.date?.startsWith(String(year))) : [];
    return { data, fc, stats, points, countries, routes, tracks, years };
  }, [data, fc, category, year, minRating]);
}

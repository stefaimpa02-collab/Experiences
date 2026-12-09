"use client";
// Dati pronti per globo e mappa: pin filtrati, paesi visitati, rotte dei voli e percorsi.
// byTime: colori per data (verde = in programma, arancio = passato) invece che per categoria.
import { useMemo } from "react";
import { useData } from "./db";
import { useCountries } from "./geo";
import { computeStats, flightRoutes, isPlanned } from "./stats";
import { tripLegs } from "./itinerary";
import { FUTURE_COLOR, PAST_COLOR } from "./categories";
import { localDay } from "./dates";

export function useAtlas({ category = "all", year = null, minRating = 0, byTime = false, time = "all" } = {}) {
  const data = useData();
  const fc = useCountries();

  return useMemo(() => {
    const today = localDay();
    const stats = computeStats(data, fc);
    const filteredVisits = data.visits.filter(
      (v) => (!year || v.visited_on?.startsWith(String(year))) && (!minRating || (v.rating || 0) >= minRating)
    );
    const visitedIds = new Set(filteredVisits.map((v) => v.place_id));
    const all = stats.allByPlace;
    const points = data.places
      .filter((p) => category === "all" || p.category === category)
      .filter((p) => visitedIds.has(p.id) || (p.wish && !all.has(p.id) && !year && !minRating))
      .map((p) => {
        const planned = (all.get(p.id) || []).some((v) => isPlanned(v, today));
        return { ...p, wish: !all.has(p.id), planned, ...(byTime ? { color: planned ? FUTURE_COLOR : PAST_COLOR } : {}) };
      })
      // legenda del globo: solo nuovi (in programma) o solo passati; i desideri solo con "tutti"
      .filter((p) => time === "all" || (!p.wish && (time === "new" ? p.planned : !p.planned)));
    const countries = fc && time !== "new" ? { type: "FeatureCollection", features: fc.features.filter((f) => stats.countryIds.has(String(f.id))) } : null;
    const routes = (category === "all" || category === "airport"
      ? [...flightRoutes({ places: data.places, visits: filteredVisits }), ...tripLegs({ places: data.places, visits: filteredVisits }).filter((l) => category === "all" || l.mode === "flight")]
      : []
    ).map((r) => { if (byTime) r.color = r.planned ? FUTURE_COLOR : PAST_COLOR; return r; })
      .filter((r) => time === "all" || (time === "new" ? r.planned : !r.planned));
    const years = [...new Set(data.visits.map((v) => v.visited_on?.slice(0, 4)).filter(Boolean))].sort().reverse();
    // percorsi registrati o importati: visibili con "Tutti" (e filtrati per anno)
    const tracks = category === "all" && time !== "new" ? data.routes.filter((r) => !year || r.date?.startsWith(String(year))) : [];
    const hasPlanned = points.some((p) => p.planned);
    return { data, fc, stats, points, countries, routes, tracks, years, hasPlanned };
  }, [data, fc, category, year, minRating, byTime, time]);
}

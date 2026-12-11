"use client";
// Dati pronti per globo e mappa: pin filtrati, paesi visitati, rotte dei voli e percorsi.
// byTime: colori per data (verde = in programma, arancio = passato) invece che per categoria.
import { useMemo } from "react";
import { useData } from "./db";
import { countryIdFor, useCountries } from "./geo";
import { computeStats, flightRoutes, isPlanned } from "./stats";
import { tripLegs } from "./itinerary";
import { CROSSED_COLOR, FUTURE_COLOR, PAST_COLOR } from "./categories";
import { localDay } from "./dates";

export function useAtlas({ category = "all", year = null, minRating = 0, byTime = false, pinsByTime = byTime, time = "all" } = {}) {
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
        const vs = all.get(p.id) || [];
        const planned = vs.some((v) => isPlanned(v, today));
        const past = vs.some((v) => !isPlanned(v, today)); // già visitato (conta in home come "Luoghi")
        return { ...p, wish: !all.has(p.id), planned, past, ...(pinsByTime ? { color: planned ? FUTURE_COLOR : PAST_COLOR } : {}) };
      })
      // legenda del globo: solo nuovi (in programma) o solo passati; i desideri solo con "tutti"
      .filter((p) => time === "all" || (!p.wish && (time === "new" ? p.planned : !p.planned)));
    // paesi: arancio quelli già visitati, verde le mete dei viaggi in programma
    // (conta anche l'aeroporto d'arrivo, non la "Partenza da")
    const plannedIds = new Set();
    if (byTime && fc) {
      const placeMap = new Map(data.places.map((p) => [p.id, p]));
      for (const v of data.visits) {
        if (!isPlanned(v, today) || v.details?.step === "depart") continue;
        const p = placeMap.get(v.place_id);
        const c = p && countryIdFor(fc, p);
        if (c?.polygon) plannedIds.add(String(c.polygon));
      }
    }
    const countries = fc ? {
      type: "FeatureCollection",
      features: fc.features.flatMap((f) => {
        const id = String(f.id), past = stats.countryIds.has(id), next = plannedIds.has(id), crossed = stats.crossedIds.has(id);
        // visitati (arancio) > in programma (verde) > solo attraversati da un percorso (arancio chiaro)
        const kind = time === "new" ? (next ? "planned" : null)
          : past ? "past" : time === "all" && next ? "planned" : crossed ? "crossed" : null;
        if (!kind) return [];
        return [{ ...f, properties: { ...f.properties, kind, color: kind === "planned" ? FUTURE_COLOR : kind === "crossed" ? CROSSED_COLOR : PAST_COLOR } }];
      }),
    } : null;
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
  }, [data, fc, category, year, minRating, byTime, pinsByTime, time]);
}

"use client";
// Mappa "pratica": sempre piatta, si apre dove sei o dove hai più luoghi (mai sul mondo intero),
// con in basso l'elenco dei luoghi visibili che si aggiorna spostando la mappa.
// Pensata per "cosa ho vicino" e per i viaggi in corso. Filtri per categoria, anno, voto e nuovi/passati.
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import MapView from "@/components/MapView";
import BottomNav from "@/components/BottomNav";
import PlaceSheet from "@/components/PlaceSheet";
import HereSheet from "@/components/HereSheet";
import { currentPosition, distanceKm } from "@/lib/geo";
import { toast } from "@/components/Toast";
import CategoryChips from "@/components/CategoryChips";
import TimeLegend from "@/components/TimeLegend";
import Icon from "@/components/Icon";
import { placeName, useI18n } from "@/lib/i18n";
import { useAtlas } from "@/lib/useAtlas";
import { catColor, catIcon } from "@/lib/categories";
import { localDay } from "@/lib/dates";

const MIN_ZOOM = 3; // mai il mondo intero

// riquadro che contiene dei punti [lng, lat]
function boundsOf(pts) {
  const xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]);
  return [[Math.min(...xs), Math.min(...ys)], [Math.max(...xs), Math.max(...ys)]];
}

// zona di partenza: il luogo richiesto, poi il viaggio in corso, poi la zona con più luoghi
function startView({ places, visits, trips }, placeId) {
  const p = placeId && places.find((x) => x.id === placeId);
  if (p) return { center: [p.lng, p.lat], zoom: 14 };
  const placeMap = new Map(places.map((x) => [x.id, x]));
  const today = localDay();
  const running = trips.find((tr) => tr.start_date && tr.start_date <= today && (tr.end_date || tr.start_date) >= today);
  const tripPts = running ? visits.filter((v) => v.trip_id === running.id).map((v) => placeMap.get(v.place_id)).filter((x) => x?.lat != null).map((x) => [x.lng, x.lat]) : [];
  if (tripPts.length > 1) return { bounds: boundsOf(tripPts) };
  if (tripPts.length === 1) return { center: tripPts[0], zoom: 13 };
  // zona con più luoghi: celle di circa 1° (≈ 100 km), poi tutti i luoghi entro 80 km dal centro della cella migliore
  const visited = new Set(visits.map((v) => v.place_id));
  const pts = places.filter((x) => visited.has(x.id) && x.lat != null);
  if (!pts.length) return { center: [12, 42], zoom: 5 };
  const cells = new Map();
  for (const x of pts) { const k = Math.round(x.lat) + ":" + Math.round(x.lng); cells.set(k, [...(cells.get(k) || []), x]); }
  const best = [...cells.values()].sort((a, b) => b.length - a.length)[0];
  const c = { lat: best.reduce((s, x) => s + x.lat, 0) / best.length, lng: best.reduce((s, x) => s + x.lng, 0) / best.length };
  const near = pts.filter((x) => distanceKm(x, c) < 80).map((x) => [x.lng, x.lat]);
  return near.length > 1 ? { bounds: boundsOf(near) } : { center: [c.lng, c.lat], zoom: 13 };
}

function fmtDist(km, fmtNum) {
  return km < 1 ? `${Math.round(km * 1000 / 10) * 10} m` : `${fmtNum(km, km < 10 ? 1 : 0)} km`;
}

function MapScreen() {
  const params = useSearchParams();
  const { t, lang, fmtNum, fmtDate } = useI18n();
  const [category, setCategory] = useState("all");
  const [year, setYear] = useState("");
  const [minRating, setMinRating] = useState(0);
  const [showFilters, setShowFilters] = useState(false);
  const [time, setTime] = useState("all"); // all | new | past
  const [selected, setSelected] = useState(params.get("place"));
  const [view, setView] = useState(null);
  const [me, setMe] = useState(null); // posizione, se già permessa
  const [listOpen, setListOpen] = useState(true);
  const mapRef = useRef(null);
  const router = useRouter();
  const { data, stats, points, countries, routes, tracks, years } = useAtlas({ category, year, minRating: Number(minRating), byTime: true, pinsByTime: false, time });

  const initial = useMemo(() => {
    if (!data.ready) return null;
    return startView(data, params.get("place"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data.ready]);

  // se la posizione è già permessa (senza chiederla di nuovo) la mappa va lì
  useEffect(() => {
    if (!data.ready || params.get("place")) return;
    let off = false;
    navigator.permissions?.query({ name: "geolocation" }).then((st) => {
      if (st.state !== "granted") return;
      currentPosition().then((pos) => {
        if (off) return;
        setMe(pos);
        mapRef.current?.flyTo({ center: [pos.lng, pos.lat], zoom: 13 });
      }).catch(() => {});
    }).catch(() => {});
    return () => { off = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data.ready]);

  const place = data.places.find((p) => p.id === selected);

  // luoghi visibili ora, dal più vicino (a te, se sappiamo dove sei, altrimenti al centro della mappa)
  const inView = useMemo(() => (view ? points.filter((p) => view.bounds.contains([p.lng, p.lat])) : []), [points, view]);
  const ref = me || (view ? { lat: view.center.lat, lng: view.center.lng } : null);
  const list = useMemo(() => {
    const out = inView.map((p) => {
      const vs = stats.allByPlace.get(p.id) || [];
      const last = vs.reduce((m, v) => (v.visited_on > m ? v.visited_on : m), "");
      return { p, last, km: ref ? distanceKm(ref, p) : 0 };
    });
    return out.sort((a, b) => a.km - b.km).slice(0, 60);
  }, [inView, stats, ref?.lat, ref?.lng]); // eslint-disable-line react-hooks/exhaustive-deps
  const visibleCount = inView.filter((p) => p.past).length;
  const plannedCount = inView.filter((p) => p.planned && !p.past).length;

  const [here, setHere] = useState(null);
  const locate = async () => {
    setSelected(null);
    try {
      const pos = await currentPosition();
      setMe(pos);
      setHere(pos);
      mapRef.current?.flyTo({ center: [pos.lng, pos.lat], zoom: 16 });
    } catch (e) {
      toast(e.message === "denied" ? t("here.denied") : t("here.unavailable"), "error");
    }
  };

  const open = (p) => {
    setSelected(p.id);
    mapRef.current?.flyTo({ center: [p.lng, p.lat], zoom: Math.max(view?.zoom || 0, 14) });
  };

  return (
    <>
      <main className="map-screen">
        {initial && (
          <MapView ref={mapRef} flat minZoom={MIN_ZOOM} points={points} countries={countries} routes={routes}
            tracks={tracks}
            onSelectTrack={(id) => router.push(`/route?id=${id}`)} initial={initial} onSelect={setSelected} onMove={setView} ariaLabel={t("nav.map")} me={me} />
        )}
        <div className="map-overlay-top">
          <div className="row gap-10" style={{ maxWidth: 560, width: "100%", margin: "0 auto" }}>
            <Link href="/" className="icon-btn boxed" aria-label={t("map.back")} style={{ color: "var(--text)" }}><Icon name="globe" size={22} stroke={1.8} /></Link>
            <div className="searchbox flex1" style={{ color: "var(--text)" }}>
              <Icon name="pin" size={16} />
              <span style={{ fontWeight: 500 }}>{t("nav.map")}</span>
              <span className="muted tiny" style={{ marginLeft: "auto", textAlign: "right" }}>{visibleCount === 1 ? t("map.onePlace") : t("map.placesCount", { n: visibleCount })}{plannedCount ? ` · ${t("map.plannedCount", { n: plannedCount })}` : ""}</span>
            </div>
            <button className="icon-btn boxed" aria-label={t("map.minRating")} aria-expanded={showFilters} onClick={() => setShowFilters((s) => !s)}>
              <Icon name="filter" size={18} />
            </button>
          </div>
          <div style={{ maxWidth: 560, width: "100%", margin: "0 auto" }} className="col gap-8">
            <CategoryChips value={category} onChange={setCategory} />
            {showFilters && (
              <div className="row gap-8">
                <label className="flex1">
                  <span className="sr-only">{t("map.year")}</span>
                  <select className="input" value={year} onChange={(e) => setYear(e.target.value)}>
                    <option value="">{t("map.anyYear")}</option>
                    {years.map((y) => <option key={y} value={y}>{t("map.year")}: {y}</option>)}
                  </select>
                </label>
                <label className="flex1">
                  <span className="sr-only">{t("map.minRating")}</span>
                  <select className="input" value={minRating} onChange={(e) => setMinRating(e.target.value)}>
                    <option value={0}>{t("map.anyRating")}</option>
                    {[3, 4, 5].map((r) => <option key={r} value={r}>{"★".repeat(r)}+</option>)}
                  </select>
                </label>
              </div>
            )}
          </div>
        </div>
        <div className="map-controls">
          <button aria-label={t("map.zoomIn")} onClick={() => mapRef.current?.zoomIn()}>+</button>
          <button aria-label={t("map.zoomOut")} onClick={() => mapRef.current?.zoomOut()}>−</button>
          <button aria-label={t("here.button")} onClick={locate} style={{ color: "var(--accent-2)" }}><Icon name="locate" size={18} /></button>
        </div>
        <div className="map-overlay-bottom">
          {here ? <HereSheet here={here} onClose={() => setHere(null)} /> : place ? <PlaceSheet place={place} visits={stats.allByPlace.get(place.id) || []} onClose={() => setSelected(null)} /> : (
            // elenco dei luoghi visibili: si aggiorna spostando la mappa
            <section className="near-panel" aria-label={t("map.nearTitle")}>
              <button className="near-head" aria-expanded={listOpen} onClick={() => setListOpen((o) => !o)}>
                <span className="ellipsis" style={{ fontWeight: 600 }}>{me ? t("map.nearYou") : t("map.nearTitle")}</span>
                <Icon name="chevron" size={14} style={{ marginLeft: "auto", transform: listOpen ? "rotate(90deg)" : "rotate(-90deg)" }} />
              </button>
              <TimeLegend value={time} onChange={setTime} crossed={stats.crossedIds.size > 0} style={{ flexDirection: "row", gap: 14, margin: "0 0 2px", alignSelf: "flex-start", background: "transparent", padding: "0 4px" }} />
              {listOpen && (
                list.length === 0 ? <p className="muted small" style={{ margin: "4px 2px" }}>{t("map.nearEmpty")}</p> : (
                  <ul className="near-list">
                    {list.map(({ p, last, km }) => (
                      <li key={p.id}>
                        <button className="list-row" onClick={() => open(p)}>
                          <span style={{ color: p.wish ? "var(--text-2)" : catColor(p.category) }}><Icon name={p.wish ? "heart" : catIcon(p.category)} size={18} /></span>
                          <span className="col flex1 min0" style={{ padding: "6px 0", textAlign: "left" }}>
                            <span className="ellipsis" style={{ fontWeight: 500 }}>{placeName(p, lang)}</span>
                            <span className="muted tiny ellipsis">
                              {[p.city, p.planned && !p.past ? t("visit.planned") : last ? fmtDate(last, { day: "numeric", month: "short", year: "numeric" }) : p.wish ? t("map.wish") : ""].filter(Boolean).join(" · ")}
                            </span>
                          </span>
                          {ref && <span className="tiny" style={{ color: p.planned && !p.past ? "var(--future)" : "var(--text-2)" }}>{fmtDist(km, fmtNum)}</span>}
                        </button>
                      </li>
                    ))}
                  </ul>
                )
              )}
            </section>
          )}
        </div>
      </main>
      <BottomNav />
    </>
  );
}

export default function Page() {
  return <Suspense><MapScreen /></Suspense>;
}

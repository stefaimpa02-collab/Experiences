"use client";
// Mappa piatta e dettagliata, con filtri per categoria, anno e voto
import { Suspense, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import MapView from "@/components/MapView";
import BottomNav from "@/components/BottomNav";
import PlaceSheet from "@/components/PlaceSheet";
import HereSheet from "@/components/HereSheet";
import { currentPosition } from "@/lib/geo";
import { toast } from "@/components/Toast";
import CategoryChips from "@/components/CategoryChips";
import TimeLegend from "@/components/TimeLegend";
import Icon from "@/components/Icon";
import { useI18n } from "@/lib/i18n";
import { useAtlas } from "@/lib/useAtlas";

function MapScreen() {
  const params = useSearchParams();
  const { t } = useI18n();
  const [category, setCategory] = useState("all");
  const [year, setYear] = useState("");
  const [minRating, setMinRating] = useState(0);
  const [showFilters, setShowFilters] = useState(false);
  const [time, setTime] = useState("all"); // all | new | past
  const [selected, setSelected] = useState(params.get("place"));
  const [view, setView] = useState(null);
  const mapRef = useRef(null);
  const router = useRouter();
  const { data, stats, points, countries, routes, tracks, years } = useAtlas({ category, year, minRating: Number(minRating), byTime: true, pinsByTime: false, time });

  // punto di partenza: il luogo richiesto, altrimenti tutti i tuoi luoghi (e percorsi) in un colpo d'occhio
  const initial = useMemo(() => {
    if (!data.ready) return null;
    const id = params.get("place");
    const p = id && data.places.find((x) => x.id === id);
    if (p) return { center: [p.lng, p.lat], zoom: 12 };
    const pts = [...data.places.filter((x) => x.lat != null).map((x) => [x.lng, x.lat]), ...data.routes.map((r) => r.points?.[0]).filter(Boolean)];
    if (!pts.length) return { center: [12, 42], zoom: 4 };
    if (pts.length === 1) return { center: [pts[0][0], pts[0][1]], zoom: 11 };
    const xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]);
    return { bounds: [[Math.min(...xs), Math.min(...ys)], [Math.max(...xs), Math.max(...ys)]], center: [12, 42], zoom: 4 };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data.ready]);

  const place = data.places.find((p) => p.id === selected);
  // stessi conti della home: luoghi già visitati; quelli in programma a parte (i desideri non contano)
  const inView = view ? points.filter((p) => view.bounds.contains([p.lng, p.lat])) : points;
  const visibleCount = inView.filter((p) => p.past).length;
  const plannedCount = inView.filter((p) => p.planned && !p.past).length;

  const [here, setHere] = useState(null);
  const locate = async () => {
    setSelected(null);
    try {
      const pos = await currentPosition();
      setHere(pos);
      mapRef.current?.flyTo({ center: [pos.lng, pos.lat], zoom: 16 });
    } catch (e) {
      toast(e.message === "denied" ? t("here.denied") : t("here.unavailable"), "error");
    }
  };

  return (
    <>
      <main className="map-screen">
        {initial && (
          <MapView ref={mapRef} points={points} countries={countries} routes={routes}
            tracks={tracks}
            onSelectTrack={(id) => router.push(`/route?id=${id}`)} initial={initial} onSelect={setSelected} onMove={setView} ariaLabel={t("nav.map")} me={here} />
        )}
        <div className="map-overlay-top">
          <div className="row gap-10" style={{ maxWidth: 560, width: "100%", margin: "0 auto" }}>
            <Link href="/" className="icon-btn boxed" aria-label={t("map.back")} style={{ color: "var(--text)" }}><Icon name="globe" size={22} stroke={1.8} /></Link>
            <div className="searchbox flex1" style={{ color: "var(--text)" }}>
              <Icon name="pin" size={16} />
              <span style={{ fontWeight: 500 }}>{t("nav.map")}</span>
              <span className="muted tiny" style={{ marginLeft: "auto" }}>{visibleCount === 1 ? t("map.onePlace") : t("map.placesCount", { n: visibleCount })}{plannedCount ? ` · ${t("map.plannedCount", { n: plannedCount })}` : ""}</span>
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
            <div style={{ maxWidth: 560, width: "100%", margin: "0 auto" }}><TimeLegend value={time} onChange={setTime} style={{ alignSelf: "flex-start", width: "fit-content" }} /></div>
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

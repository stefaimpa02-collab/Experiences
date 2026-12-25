"use client";
// Home: il globo 3D
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import MapView from "@/components/MapView";
import BottomNav from "@/components/BottomNav";
import PlaceSheet from "@/components/PlaceSheet";
import HereSheet from "@/components/HereSheet";
import { currentPosition } from "@/lib/geo";
import { toast } from "@/components/Toast";
import CategoryChips from "@/components/CategoryChips";
import Tour from "@/components/Tour";
import { localDay } from "@/lib/dates";
import TimeLegend from "@/components/TimeLegend";
import Icon from "@/components/Icon";
import { placeName, useI18n } from "@/lib/i18n";
import { useAtlas } from "@/lib/useAtlas";
import { useSettings } from "@/lib/settings";
import { catColor, catIcon } from "@/lib/categories";

export default function Home() {
  const { t, lang, setLang, fmtNum } = useI18n();
  const settings = useSettings();
  const [category, setCategory] = useState("all");
  const [selected, setSelected] = useState(null);
  const [q, setQ] = useState("");
  const [here, setHere] = useState(null); // { lat, lng, accuracy }
  const [locating, setLocating] = useState(false);
  const findMe = async () => {
    setLocating(true);
    setSelected(null);
    try {
      const pos = await currentPosition();
      setHere(pos);
      mapRef.current?.flyTo({ center: [pos.lng, pos.lat], zoom: 16 });
    } catch (e) {
      toast(e.message === "denied" ? t("here.denied") : t("here.unavailable"), "error");
    }
    setLocating(false);
  };
  const [time, setTime] = useState("all"); // all | new | past
  const mapRef = useRef(null);
  const router = useRouter();
  const { data, stats, points, countries, routes, tracks } = useAtlas({ category, byTime: true, time });

  const place = data.places.find((p) => p.id === selected);
  const matches = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return [];
    return data.places
      .filter((p) => [p.name_en, p.name_it, p.city, p.country, p.details?.iata].some((x) => x && String(x).toLowerCase().includes(s)))
      .slice(0, 6);
  }, [q, data.places]);

  // arrivo dal salvataggio di un'esperienza (/?saved=id): globo centrato sul luogo, con la sua scheda aperta
  // l'indirizzo si legge dopo il montaggio: con la navigazione dell'app, durante il primo disegno è ancora quello vecchio
  const [savedId, setSavedId] = useState(null);
  useEffect(() => { setSavedId(new URLSearchParams(window.location.search).get("saved")); }, []);
  const savedPlace = savedId ? data.places.find((p) => p.id === savedId) : null;
  useEffect(() => {
    if (!savedId || !data.ready) return;
    const p = data.places.find((x) => x.id === savedId);
    window.history.replaceState(null, "", "/");
    setSavedId(null);
    if (!p) return;
    setSelected(p.id);
    setTimeout(() => mapRef.current?.flyTo({ center: [p.lng, p.lat], zoom: 4 }), 400);
  }, [savedId, data.ready, data.places]);

  const choose = (p) => {
    setQ("");
    setSelected(p.id);
    mapRef.current?.flyTo({ center: [p.lng, p.lat], zoom: 12 });
  };

  return (
    <>
      <main className="map-screen globe-screen">
        {data.ready && (
          <MapView
            ref={mapRef}
            points={points}
            countries={countries}
            routes={routes}
            tracks={tracks}
            onSelectTrack={(id) => router.push(`/route?id=${id}`)}
            autoRotate={settings.autoRotate}
            initial={savedPlace ? { center: [savedPlace.lng, savedPlace.lat], zoom: 3 } : { center: [12, 38], zoom: typeof window !== "undefined" && window.innerWidth < 500 ? 0.95 : 1.6 }}
            padding={{ top: 230, bottom: 110, left: 0, right: 0 }}
            onSelect={setSelected}
            ariaLabel={t("home.kicker")}
            me={here}
          />
        )}
        <div className="map-overlay-top">
          <div className="home-overlay col gap-12">
            <header className="row between">
              <h1 className="atlas-title" aria-label={t("home.kicker")}>
                <span className="atlas-small" aria-hidden="true">{t("home.titleSmall")}</span>
                <span className="atlas-big" aria-hidden="true">{t("home.titleBig")}</span>
              </h1>
              <div className="row gap-8">
                <div className="segmented" role="group" aria-label={t("settings.language")}>
                  <button aria-pressed={lang === "en"} onClick={() => setLang("en")}>EN</button>
                  <button aria-pressed={lang === "it"} onClick={() => setLang("it")}>IT</button>
                </div>
                <Link href="/settings" className="icon-btn boxed avatar-ring" aria-label={t("home.profile")} style={{ borderRadius: 22, fontFamily: "var(--font-head)", fontWeight: 700 }}>
                  {(settings.firstName || settings.name || "E").slice(0, 1).toUpperCase()}
                </Link>
              </div>
            </header>
            <div className="col gap-6" style={{ position: "relative" }}>
              <label className="searchbox">
                <Icon name="search" size={18} />
                <span className="sr-only">{t("home.searchLabel")}</span>
                <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("home.search")} />
              </label>
              {q.trim() && (
                <div className="results" style={{ position: "absolute", top: 52, left: 0, right: 0, zIndex: 6 }}>
                  {matches.length === 0 && <div className="result muted small">{t("home.noResults")}</div>}
                  {matches.map((p) => (
                    <button key={p.id} className="result" onClick={() => choose(p)}>
                      <span className="cat-icon" style={{ background: "var(--chip-bg)", color: catColor(p.category) }}><Icon name={catIcon(p.category)} size={18} /></span>
                      <span className="col min0">
                        <span className="ellipsis" style={{ fontWeight: 600 }}>{placeName(p, lang)}</span>
                        <span className="muted tiny">{[p.city, p.country].filter(Boolean).join(", ")}</span>
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div className="tiles">
              <Link href="/lists?tab=countries" className="tile hl" aria-label={t("lists.open", { n: stats.countries.length, what: t("home.countries") })}><span className="num">{fmtNum(stats.countries.length)}</span><span>{t("home.countries")}{stats.crossedIds.size > 0 && <span className="tiny" style={{ display: "block", opacity: 0.8 }}>{t("home.crossedN", { n: stats.crossedIds.size })}</span>}</span></Link>
              <Link href="/lists?tab=cities" className="tile" aria-label={t("lists.open", { n: stats.cities.size, what: t("home.cities") })}><span className="num">{fmtNum(stats.cities.size)}</span><span>{t("home.cities")}</span></Link>
              <Link href="/lists?tab=places" className="tile" aria-label={t("lists.open", { n: stats.visited.length, what: t("home.places") })}><span className="num">{fmtNum(stats.visited.length)}</span><span>{t("home.places")}</span></Link>
            </div>
          </div>
        </div>
        <div className="map-overlay-bottom">
          {here ? (
            <HereSheet here={here} onClose={() => setHere(null)} />
          ) : place ? (
            <PlaceSheet place={place} visits={stats.allByPlace.get(place.id) || []} onClose={() => setSelected(null)} />
          ) : (
            <>
              {data.ready && data.places.length === 0 ? <p className="empty" style={{ background: "rgba(14,23,38,.85)", margin: 0 }}>{t("home.empty")}</p> : (
                <div className="row gap-8" style={{ maxWidth: 560, width: "100%", margin: "0 auto", justifyContent: "flex-end", alignItems: "center" }}>
                  <TimeLegend value={time} onChange={setTime} crossed={stats.crossedIds.size > 0} />
                  <button className="btn btn-ghost btn-small" onClick={findMe} disabled={locating} style={{ background: "var(--glass)", color: "var(--accent-2)", flex: "none", height: 44 }}><Icon name="locate" size={16} />{locating ? t("here.locating") : t("here.button")}</button>
                  <Link href="/share-map" className="icon-btn boxed" aria-label={t("shareMap.open")} title={t("shareMap.open")} style={{ background: "var(--glass)", color: "var(--accent)", borderRadius: 22, flex: "none" }}><Icon name="share" size={18} /></Link>
                </div>
              )}
              <CategoryChips value={category} onChange={setCategory} />
            </>
          )}
        </div>
      </main>
      <BottomNav />
      {settings._loaded && !settings.tourDone && data.ready && !place && !here && (
        <Tour name={settings.firstName} hasPlaces={stats.visited.length > 0} hasTrips={data.trips.some((tr) => (tr.end_date || tr.start_date || "") >= localDay())} hasGoals={data.goals.length > 0} />
      )}
    </>
  );
}

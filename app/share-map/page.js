"use client";
// Condividi la mia mappa: mappamondo con i paesi visitati e un elenco a scelta
// (paesi, città, ristoranti e altre categorie, percorsi, traguardi) del mese, dell'anno o in totale,
// per il mondo intero o per un solo continente.
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Icon from "@/components/Icon";
import { toast } from "@/components/Toast";
import { placeName, useI18n } from "@/lib/i18n";
import { useData } from "@/lib/db";
import { countryLabel, useCountries } from "@/lib/geo";
import { badgeLabel, computeStats } from "@/lib/stats";
import { CONTINENTS, inContinent } from "@/lib/continents";
import { allCategories, catColor, catLabel } from "@/lib/categories";
import { useSettings } from "@/lib/settings";
import { routeColor } from "@/lib/routes";
import { canvasToBlob } from "@/lib/shareCard";
import { drawMapCard } from "@/lib/mapCard";
import { localDay } from "@/lib/dates";

const MAX_STORY = 6;

export default function ShareMap() {
  const { t, lang, fmtNum, fmtDate } = useI18n();
  const router = useRouter();
  const data = useData();
  const fc = useCountries();
  const settings = useSettings();
  const [period, setPeriod] = useState("year"); // month | year | all
  const [format, setFormat] = useState("story");
  const [showNames, setShowNames] = useState(true);
  const [picked, setPicked] = useState(null); // chiavi delle sezioni scelte
  const [img, setImg] = useState(null);
  const [region, setRegion] = useState("world");

  const now = new Date();
  const ym = localDay(now).slice(0, 7);
  const prefix = period === "month" ? ym : period === "year" ? String(now.getFullYear()) : null;
  const periodLabel = period === "month" ? fmtDate(ym + "-15", { month: "long", year: "numeric" }) : period === "year" ? String(now.getFullYear()) : t("shareMap.allTime");

  // solo i luoghi (e le loro visite) del continente scelto
  const rdata = useMemo(() => {
    if (region === "world") return data;
    const places = data.places.filter((p) => inContinent(p, region));
    const ids = new Set(places.map((p) => p.id));
    const routes = data.routes.filter((r) => r.points?.[0] && inContinent({ lng: r.points[0][0], lat: r.points[0][1] }, region));
    return { ...data, places, visits: data.visits.filter((v) => ids.has(v.place_id)), routes };
  }, [data, region]);
  const regionLabel = t("shareMap.regions." + region);

  // tutte le sezioni possibili per il periodo scelto
  const sections = useMemo(() => {
    if (!rdata.ready) return [];
    const data = rdata; // da qui in poi: solo il continente scelto
    const st = computeStats(data, fc, prefix);
    const out = [];
    const countries = [...st.countries].sort((a, b) => b.places - a.places);
    out.push({ key: "countries", label: t("home.countries"), color: "#F2A65A", count: countries.length, names: countries.map((c) => countryLabel(c, lang)) });
    const cityCount = new Map();
    for (const p of st.visited) if (p.city) cityCount.set(p.city, (cityCount.get(p.city) || 0) + 1);
    const cities = [...cityCount.entries()].sort((a, b) => b[1] - a[1]).map(([c]) => c);
    out.push({ key: "cities", label: t("home.cities"), color: "#7AA7FF", count: cities.length, names: cities });
    for (const c of allCategories(data.categories)) {
      const items = st.visited.filter((p) => p.category === c).sort((a, b) => (st.byPlace.get(b.id)?.length || 0) - (st.byPlace.get(a.id)?.length || 0));
      if (items.length) out.push({ key: "cat:" + c, label: catLabel(c, t, { plural: true }), color: catColor(c), count: items.length, names: items.map((p) => placeName(p, lang)) });
    }
    const routes = data.routes.filter((r) => !prefix || r.date?.startsWith(prefix));
    if (routes.length) {
      const km = routes.reduce((a, r) => a + (r.distance_km || 0), 0);
      const mi = settings.units === "mi";
      out.push({ key: "routes", label: t("routes.title"), color: "#FF8A65", count: routes.length, extra: `${fmtNum(mi ? km * 0.621371 : km)} ${mi ? "mi" : "km"}`, names: routes.map((r) => `${r.name} · ${fmtNum(r.distance_km || 0, 0)} km`), routes });
    }
    // traguardi: badge ottenuti nel periodo e obiettivi raggiunti (valgono per tutto l'atlante, non per continente)
    const badges = [...data.badges].filter((b) => !prefix || localDay(new Date(b.earned_at)).startsWith(prefix)).sort((a, b) => (b.earned_at || "").localeCompare(a.earned_at || ""));
    const goals = data.goals.filter((g) => g.done && (!prefix || !g.due_date || g.due_date.startsWith(prefix)));
    const achievements = [
      ...badges.map((b) => badgeLabel(b.key, t)),
      ...goals.map((g) => (g.kind === "custom" ? g.title : `${g.target} ${t("goals.kind_" + g.kind).toLowerCase()}`)),
    ];
    out.push({ key: "achievements", label: t("shareMap.achievements"), color: "#E9C46A", count: achievements.length, names: achievements });
    return out;
  }, [data, rdata, fc, prefix, lang, t, fmtNum, settings.units]);

  // scelta iniziale: paesi, città e le categorie con più luoghi
  const selected = picked ?? sections.filter((s) => s.count > 0).slice(0, 4).map((s) => s.key);
  const toggle = (key) => {
    const cur = new Set(selected);
    if (cur.has(key)) cur.delete(key);
    else if (cur.size < MAX_STORY) cur.add(key);
    else { toast(t("shareMap.max", { n: MAX_STORY })); return; }
    setPicked([...cur]);
  };

  const card = useMemo(() => {
    if (!data.ready) return null;
    const st = computeStats(rdata, fc, prefix);
    const chosen = sections.filter((s) => selected.includes(s.key));
    const routeSec = sections.find((s) => s.key === "routes");
    return {
      format,
      kicker: t("shareMap.kicker"),
      title: settings.firstName ? t("shareMap.cardTitle", { name: settings.firstName }) : t("home.title"),
      subtitle: `${region === "world" ? "" : regionLabel + " · "}${periodLabel} · ${t("shareMap.countriesN", { n: st.countries.length })}`,
      bbox: CONTINENTS[region],
      fc,
      visited: st.countryIds,
      places: st.visited.map((p) => ({ lng: p.lng, lat: p.lat, color: catColor(p.category) })),
      routes: (routeSec && selected.includes("routes") ? routeSec.routes : []).map((r) => ({ points: r.points, color: routeColor(r.type) })),
      sections: chosen.map((s) => ({ label: s.label, color: s.color, count: s.extra ? `${fmtNum(s.count)}` : fmtNum(s.count), names: s.extra ? [s.extra, ...s.names] : s.names })),
      showNames,
      moreLabel: (n) => t("shareMap.more", { n }),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, rdata, fc, prefix, region, regionLabel, sections, selected.join(","), format, showNames, settings.firstName, periodLabel, t, fmtNum]);

  useEffect(() => {
    if (!card || !fc) return;
    let url, cancelled = false;
    (async () => {
      const canvas = await drawMapCard(card);
      const blob = await canvasToBlob(canvas);
      if (cancelled) return;
      url = URL.createObjectURL(blob);
      setImg({ url, blob });
    })();
    return () => { cancelled = true; if (url) URL.revokeObjectURL(url); };
  }, [card, fc]);

  const fileName = `experiences-mappa-${region}-${period}-${format}.png`;
  const text = t("shareMap.text", { period: periodLabel });
  const save = () => {
    if (!img) return;
    Object.assign(document.createElement("a"), { href: img.url, download: fileName }).click();
    toast(t("share.saved"));
  };
  const share = async () => {
    if (!img) return;
    const file = new File([img.blob], fileName, { type: "image/png" });
    if (navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file], text }); } catch (e) { if (e.name !== "AbortError") toast(String(e.message || e)); }
    } else { save(); toast(t("shareMap.savedToShare")); }
  };

  return (
    <main className="screen no-nav">
      <header className="topbar">
        <button className="icon-btn" aria-label={t("settings.back")} onClick={() => router.back()}><Icon name="back" /></button>
        <h1>{t("shareMap.title")}</h1>
      </header>

      <div className="col gap-10">
        <span className="section-label">{t("shareMap.region")}</span>
        <div className="chips" role="group" aria-label={t("shareMap.region")}>
          {Object.keys(CONTINENTS).map((k) => (
            <button key={k} className="chip" aria-pressed={region === k} onClick={() => setRegion(k)}>{t("shareMap.regions." + k)}</button>
          ))}
        </div>
        <div className="segmented" role="group" aria-label={t("shareMap.period")} style={{ alignSelf: "flex-start" }}>
          {[["month", t("shareMap.month")], ["year", t("shareMap.year")], ["all", t("shareMap.allTime")]].map(([k, l]) => (
            <button key={k} aria-pressed={period === k} onClick={() => setPeriod(k)} style={{ padding: "0 12px" }}>{l}</button>
          ))}
        </div>
        <span className="section-label">{t("shareMap.include")}</span>
        <div className="chips wrap" role="group" aria-label={t("shareMap.include")}>
          {sections.map((s) => (
            <button key={s.key} className="chip" aria-pressed={selected.includes(s.key)} onClick={() => toggle(s.key)} disabled={s.count === 0 && !selected.includes(s.key)}>
              <span className="dot" style={{ background: s.color }} />{s.label} · {s.count}
            </button>
          ))}
        </div>
        <div className="row between">
          <div className="segmented" role="group" aria-label={t("share.format")}>
            <button aria-pressed={format === "story"} onClick={() => setFormat("story")} style={{ padding: "0 14px" }}>{t("share.story")}</button>
            <button aria-pressed={format === "post"} onClick={() => setFormat("post")} style={{ padding: "0 14px" }}>{t("share.post")}</button>
          </div>
          {format === "story" && (
            <label className="row gap-8 small"><input type="checkbox" checked={showNames} onChange={(e) => setShowNames(e.target.checked)} style={{ width: 18, height: 18, accentColor: "var(--accent)" }} />{t("shareMap.showNames")}</label>
          )}
        </div>
        {format === "post" && selected.length > 4 && <span className="tiny muted">{t("shareMap.postLimit")}</span>}
      </div>

      <div className={"share-preview " + format}>
        {img ? <img src={img.url} alt={`${card?.title}. ${card?.subtitle}`} /> : <span className="muted small">…</span>}
      </div>

      <div className="row gap-10">
        <button className="btn btn-primary flex1" onClick={share} disabled={!img}><Icon name="share" size={16} />{t("share.short")}</button>
        <button className="btn btn-ghost flex1" onClick={save} disabled={!img}><Icon name="download" size={16} />{t("share.saveImage")}</button>
      </div>
    </main>
  );
}

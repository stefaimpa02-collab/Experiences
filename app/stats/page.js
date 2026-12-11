"use client";
// Statistiche: paesi, categorie, km volati, badge e paesi con più luoghi
import { useMemo, useState } from "react";
import Link from "next/link";
import BottomNav from "@/components/BottomNav";
import Icon from "@/components/Icon";
import { placeName, useI18n } from "@/lib/i18n";
import { useData } from "@/lib/db";
import { countryLabel, useCountries } from "@/lib/geo";
import { computeBadges, computeStats, LEVEL_COLORS } from "@/lib/stats";
import { allCategories, catColor, catLabel } from "@/lib/categories";
import { useSettings } from "@/lib/settings";
import { ROUTE_TYPES, routeColor, routeIcon } from "@/lib/routes";
import { crossLabel } from "@/lib/crossing";

export default function Stats() {
  const { t, lang, fmtNum } = useI18n();
  const data = useData();
  const fc = useCountries();
  const settings = useSettings();
  const thisYear = new Date().getFullYear();
  const [year, setYear] = useState(null);
  const st = useMemo(() => computeStats(data, fc, year), [data, fc, year]);
  const badges = useMemo(() => computeBadges(data, fc), [data, fc]);

  const n = st.countries.length;
  const pct = Math.round((n / 195) * 100);
  const C = 2 * Math.PI * 30;
  const maxTop = Math.max(1, ...st.topCountries.map((c) => c.places));
  const km = settings.units === "mi" ? st.km * 0.621371 : st.km;

  // anteprima badge: ottenuti di recente, poi i più vicini
  const preview = [
    ...badges.levels.filter((l) => l.level).map((l) => ({ key: l.group, name: t("badges." + l.group), color: LEVEL_COLORS[l.level], sub: t("badges." + l.level), on: true })),
    ...badges.specials.filter((s) => s.earned).map((s) => ({ key: s.key, name: t("badges." + s.key), color: LEVEL_COLORS.gold, sub: t("stats.earned"), on: true })),
    ...badges.levels.filter((l) => !l.level).map((l) => ({ key: l.group, name: t("badges." + l.group), sub: t("stats.progress", { n: l.value, target: l.next }), on: false, ratio: l.value / l.next })).sort((a, b) => b.ratio - a.ratio),
  ].slice(0, 3);

  return (
    <>
      <main className="screen">
        <div className="row between">
          <h1>{t("stats.title")}</h1>
          <div className="segmented" role="group">
            <button aria-pressed={year === thisYear} onClick={() => setYear(thisYear)}>{thisYear}</button>
            <button aria-pressed={year === null} onClick={() => setYear(null)}>{t("stats.allTime")}</button>
          </div>
        </div>

        <div className="card row gap-16">
          <svg width="72" height="72" viewBox="0 0 72 72" role="img" aria-label={t("stats.countriesOf", { n }) + `, ${pct}%`}>
            <circle cx="36" cy="36" r="30" fill="none" stroke="var(--border)" strokeWidth="8" />
            <circle cx="36" cy="36" r="30" fill="none" stroke="#F2A65A" strokeWidth="8" strokeLinecap="round" strokeDasharray={`${Math.max(n ? 2 : 0, (C * n) / 195)} ${C}`} transform="rotate(-90 36 36)" />
            <text x="36" y="41" textAnchor="middle" fill="var(--text)" fontFamily="var(--font-head)" fontSize="15" fontWeight="700">{pct}%</text>
          </svg>
          <div className="col gap-4">
            <span className="num" style={{ fontSize: 18 }}>{t("stats.countriesOf", { n })}</span>
            <span className="muted small">{st.latestCountry ? t("stats.latestCountry", { name: countryLabel(st.latestCountry, lang) }) : t("stats.noCountry")}</span>
          </div>
        </div>

        <div className="badge-grid" style={{ gridTemplateColumns: "repeat(2, 1fr)" }}>
          {allCategories(data.categories).filter((c) => c !== "other" && (st.perCategory[c] || ["restaurant", "airport", "stadium", "experience"].includes(c))).map((c) => (
            <div key={c} className="card col gap-4">
              <span className="dot" style={{ background: catColor(c), width: 10, height: 10, borderRadius: 5 }} />
              <span className="num" style={{ fontSize: 26 }}>{fmtNum(st.perCategory[c] || 0)}</span>
              <span className="muted small">{catLabel(c, t, { plural: true })}</span>
            </div>
          ))}
        </div>

        <div className="card row between">
          <span className="row gap-8"><span style={{ color: "var(--c-airport)" }}><Icon name="airport" size={18} /></span>{t("stats.distance")}</span>
          <span className="num">{fmtNum(km)} {settings.units === "mi" ? "mi" : "km"}</span>
        </div>

        {data.routes.length > 0 && (
          <Link href="/routes" className="card col gap-10" style={{ color: "var(--text)" }}>
            <span className="row between"><span className="row gap-8"><span style={{ color: "#FF8A65" }}><Icon name="route" size={18} /></span>{t("routes.title")}</span><Icon name="chevron" size={16} /></span>
            <div className="row" style={{ justifyContent: "space-between" }}>
              {Object.keys(ROUTE_TYPES).map((k) => {
                const v = data.routes.filter((r) => r.type === k && (!year || r.date?.startsWith(String(year)))).reduce((a, r) => a + (r.distance_km || 0), 0);
                return (
                  <span key={k} className="col" style={{ alignItems: "center" }}>
                    <span style={{ color: routeColor(k) }}><Icon name={routeIcon(k)} size={18} /></span>
                    <span className="num" style={{ fontSize: 16 }}>{fmtNum(settings.units === "mi" ? v * 0.621371 : v)} <span className="tiny muted">{settings.units === "mi" ? "mi" : "km"}</span></span>
                    <span className="tiny muted">{t("routes.types." + k)}</span>
                  </span>
                );
              })}
            </div>
          </Link>
        )}

        {/* km fatti in ogni paese con i percorsi; "solo attraversato" se lì non c'è nessun luogo */}
        {st.kmByCountry.length > 0 && (
          <section className="col gap-10">
            <div className="col gap-2"><h2>{t("stats.kmByCountry")}</h2><span className="muted tiny">{t("stats.kmByCountryNote")}</span></div>
            <div className="card col gap-10">
              {st.kmByCountry.slice(0, 8).map((c) => {
                const max = st.kmByCountry[0].km || 1;
                const v = settings.units === "mi" ? c.km * 0.621371 : c.km;
                return (
                  <div key={c.id} className="col gap-4">
                    <div className="row between small">
                      <span>{crossLabel(c, lang)}{st.crossedIds.has(c.id) && <span className="muted tiny"> · {t("stats.crossedOnly")}</span>}</span>
                      <span className="num" style={{ fontSize: 14 }}>{fmtNum(v)} {settings.units === "mi" ? "mi" : "km"}</span>
                    </div>
                    <div className="bar"><i style={{ width: `${Math.max(3, (c.km / max) * 100)}%`, background: st.crossedIds.has(c.id) ? "#F6C795" : "var(--accent)" }} /></div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        <section className="col gap-12">
          <div className="section-head"><h2>{t("badges.title")}</h2><Link href="/badges">{t("stats.seeAll")}</Link></div>
          {preview.length === 0 ? <p className="empty">{t("badges.none")}</p> : (
            <div className="badge-grid">
              {preview.map((b) => (
                <div key={b.key} className={"badge-cell" + (b.on ? "" : " locked")}>
                  <div className={"medal" + (b.on ? "" : " locked")} style={{ background: b.color }}><Icon name="medal" size={24} /></div>
                  <span className="name">{b.name}</span>
                  <span className="muted tiny">{b.sub}</span>
                </div>
              ))}
            </div>
          )}
        </section>

        {st.restaurants.length > 0 && (
          <section className="col gap-12">
            <h2>{t("stats.favourites")}</h2>
            <div className="list-card">
              {st.restaurants.map((r) => (
                <Link key={r.place.id} href={`/place?id=${r.place.id}`} className="list-row" style={{ color: "var(--text)" }}>
                  <span style={{ color: "var(--c-restaurant)" }}><Icon name="restaurant" size={18} /></span>
                  <span className="flex1 ellipsis">{placeName(r.place, lang)}</span>
                  <span className="muted small">{fmtNum(r.avg, 1)} ★</span>
                </Link>
              ))}
            </div>
          </section>
        )}

        <section className="col gap-12">
          <h2>{t("stats.topCountries")}</h2>
          {st.topCountries.length === 0 && <p className="empty">{t("stats.noCountry")}</p>}
          <div className="col gap-10">
            {st.topCountries.map((c) => (
              <div key={c.id} className="row gap-10">
                <span className="small ellipsis" style={{ width: 96 }}>{countryLabel(c, lang)}</span>
                <div className="progress flex1" style={{ height: 8 }}><div style={{ width: `${(c.places / maxTop) * 100}%` }} /></div>
                <span className="small num" style={{ width: 28, textAlign: "right" }}>{c.places}</span>
              </div>
            ))}
          </div>
        </section>
      </main>
      <BottomNav />
    </>
  );
}

"use client";
// Elenchi "Dove sono stato": paesi, città e luoghi (si apre toccando i contatori della home)
import { Suspense, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import Icon from "@/components/Icon";
import { placeName, useI18n } from "@/lib/i18n";
import { useData } from "@/lib/db";
import { countryIdFor, countryLabel, useCountries } from "@/lib/geo";
import { computeStats } from "@/lib/stats";
import { catColor, catIcon, catLabel } from "@/lib/categories";

const TABS = ["countries", "cities", "places"];
const SORTS = ["most", "recent", "name"];
const lastOf = (visits) => visits.reduce((m, v) => (v.visited_on > m ? v.visited_on : m), "");

function Lists() {
  const { t, lang, fmtNum, fmtDate } = useI18n();
  const router = useRouter();
  const params = useSearchParams();
  const data = useData();
  const fc = useCountries();
  const [tab, setTab] = useState(TABS.includes(params.get("tab")) ? params.get("tab") : "countries");
  const [sort, setSort] = useState("most");
  const [filter, setFilter] = useState(null); // { kind: "country"|"city", key, label }

  const st = useMemo(() => computeStats(data, fc), [data, fc]);

  const rows = useMemo(() => {
    const countries = new Map();
    const counted = new Set(st.countries.map((x) => x.id));
    const cities = new Map();
    const places = [];
    for (const p of st.visited) {
      const vs = st.byPlace.get(p.id) || [];
      const last = lastOf(vs);
      const c = countryIdFor(fc, p);
      const cityKey = p.city ? p.city + "|" + (p.country_code || "") : null;
      // stessi paesi e stessi numeri delle Statistiche (lib/stats.js): un paese visto solo da un aeroporto non conta
      if (c && counted.has(c.key)) {
        const cur = countries.get(c.key) || { key: c.key, c, places: 0, cities: new Set(), last: "" };
        cur.places++;
        if (cityKey) cur.cities.add(cityKey);
        if (last > cur.last) cur.last = last;
        countries.set(c.key, cur);
      }
      if (cityKey) {
        const cur = cities.get(cityKey) || { key: cityKey, name: p.city, c, places: 0, cats: {}, last: "" };
        cur.places++;
        cur.cats[p.category] = (cur.cats[p.category] || 0) + 1;
        if (last > cur.last) cur.last = last;
        cities.set(cityKey, cur);
      }
      if (filter?.kind === "country" && c?.key !== filter.key) continue;
      if (filter?.kind === "city" && cityKey !== filter.key) continue;
      places.push({ key: p.id, p, n: vs.length, last, c });
    }

    const lastLabel = (d) => (d ? t("lists.lastVisit", { date: fmtDate(d, { month: "short", year: "numeric" }) }) : "");
    const out = {
      countries: [...countries.values()].map((x) => ({
        key: x.key, count: x.places, last: x.last, name: countryLabel(x.c, lang),
        code: x.c.code || "··", color: "#F2A65A",
        sub: [t(x.cities.size === 1 ? "lists.oneCity" : "lists.cities", { n: x.cities.size }), lastLabel(x.last)].filter(Boolean).join(" · "),
        onClick: () => { setFilter({ kind: "country", key: x.key, label: countryLabel(x.c, lang) }); setTab("places"); },
      })),
      cities: [...cities.values()].map((x) => {
        const top = Object.entries(x.cats).sort((a, b) => b[1] - a[1])[0];
        return {
          key: x.key, count: x.places, last: x.last, name: x.name,
          code: x.name.replace(/[^\p{L}]/gu, "").slice(0, 3).toUpperCase(), color: "#7AA7FF",
          sub: [x.c ? countryLabel(x.c, lang) : "", top && top[1] > 1 ? `${fmtNum(top[1])} ${catLabel(top[0], t, { plural: true }).toLowerCase()}` : ""].filter(Boolean).join(" · "),
          onClick: () => { setFilter({ kind: "city", key: x.key, label: x.name }); setTab("places"); },
        };
      }),
      places: places.map((x) => ({
        key: x.key, count: x.n, countLabel: `${fmtNum(x.n)}×`, last: x.last, name: placeName(x.p, lang),
        icon: catIcon(x.p.category), color: catColor(x.p.category),
        sub: [catLabel(x.p.category, t), x.p.city].filter(Boolean).join(" · "),
        href: `/place?id=${x.p.id}`,
      })),
    };
    const cmp = {
      most: (a, b) => b.count - a.count || a.name.localeCompare(b.name),
      recent: (a, b) => (b.last || "").localeCompare(a.last || "") || a.name.localeCompare(b.name),
      name: (a, b) => a.name.localeCompare(b.name, lang),
    }[sort];
    for (const k of TABS) out[k].sort(cmp);
    return out;
  }, [st, fc, filter, sort, lang, t, fmtNum, fmtDate]);

  const totals = { countries: st.countries.length, cities: st.cities.size, places: st.visited.length };
  const list = rows[tab];
  const pickTab = (k) => { setTab(k); if (k !== "places") setFilter(null); };

  return (
    <main className="screen no-nav">
      <header className="topbar">
        <button className="icon-btn" aria-label={t("settings.back")} onClick={() => router.back()}><Icon name="back" /></button>
        <h1>{t("lists.title")}</h1>
      </header>

      <div className="list-tabs" role="group" aria-label={t("lists.title")}>
        {TABS.map((k) => (
          <button key={k} aria-pressed={tab === k} onClick={() => pickTab(k)}>
            <span className="num">{fmtNum(totals[k])}</span>
            <span>{t("home." + k)}</span>
          </button>
        ))}
      </div>

      <div className="row between gap-8">
        <span className="small muted">{t("lists.sortedBy_" + (sort === "most" && tab === "places" ? "visits" : sort))}</span>
        <button className="btn btn-ghost btn-small" style={{ borderRadius: 17, height: 34 }} onClick={() => setSort(SORTS[(SORTS.indexOf(sort) + 1) % SORTS.length])}>
          <Icon name="sort" size={14} />{t("lists.sort")}
        </button>
      </div>

      {filter && tab === "places" && (
        <button className="chip" aria-pressed="true" style={{ alignSelf: "flex-start" }} onClick={() => setFilter(null)} aria-label={t("lists.clearFilter", { name: filter.label })}>
          {filter.label}<Icon name="close" size={14} />
        </button>
      )}

      {data.ready && list.length === 0 ? (
        <p className="empty">{t("lists.empty")}</p>
      ) : (
        <ul className="list-rows">
          {list.map((r) => {
            const inner = (
              <>
                {r.icon ? (
                  <span className="list-badge" style={{ background: r.color }}><Icon name={r.icon} size={18} /></span>
                ) : (
                  <span className="list-badge" style={{ background: r.color }}>{r.code}</span>
                )}
                <span className="col flex1 min0 gap-2">
                  <span className="ellipsis" style={{ fontWeight: 600, fontSize: 15 }}>{r.name}</span>
                  <span className="tiny muted ellipsis">{r.sub}</span>
                </span>
                <span className="num" style={{ fontSize: 16 }}>{r.countLabel || fmtNum(r.count)}</span>
                <span style={{ color: "var(--placeholder)" }}><Icon name="chevron" size={16} /></span>
              </>
            );
            return (
              <li key={r.key}>
                {r.href ? <Link href={r.href} className="list-item">{inner}</Link> : <button className="list-item" onClick={r.onClick}>{inner}</button>}
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}

export default function ListsPage() {
  return (
    <Suspense>
      <Lists />
    </Suspense>
  );
}

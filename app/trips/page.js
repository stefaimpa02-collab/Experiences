"use client";
// Viaggi, in tre schede: Nuovi viaggi (in programma o in corso), Viaggi passati, Nuovi obiettivi.
// Ogni viaggio è una scheda compatta: si apre in /trip con cronologia e mappa.
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Icon from "@/components/Icon";
import BottomNav from "@/components/BottomNav";
import { placeName, useI18n } from "@/lib/i18n";
import { useData } from "@/lib/db";
import { catColor, catIcon } from "@/lib/categories";
import { localDay } from "@/lib/dates";
import { sortSteps } from "@/lib/itinerary";

// paesi del viaggio: dove si arriva (senza la partenza e gli aeroporti di scalo), con la bandiera
const flag = (cc) => cc.toUpperCase().replace(/./g, (c) => String.fromCodePoint(127397 + c.charCodeAt(0)));
function tripCountries(visits, placeMap, lang) {
  const pick = (all) => [...new Set(visits.filter((v) => all || (v.details?.step !== "depart" && placeMap.get(v.place_id)?.category !== "airport"))
    .map((v) => placeMap.get(v.place_id)?.country_code?.toUpperCase()).filter(Boolean))];
  let codes = pick(false); // senza partenza e scali
  if (!codes.length) codes = [...new Set(visits.filter((v) => v.details?.step !== "depart").map((v) => placeMap.get(v.place_id)?.country_code?.toUpperCase()).filter(Boolean))]; // anche l'aeroporto d'arrivo
  if (!codes.length) codes = pick(true);
  let names;
  try { names = new Intl.DisplayNames([lang], { type: "region" }); } catch { names = null; }
  return codes.map((c) => `${flag(c)} ${names?.of(c) || c}`);
}

const daysBetween = (a, b) => Math.round((new Date(b + "T12:00:00") - new Date(a + "T12:00:00")) / 864e5);

function TripCard({ tr, today }) {
  const { t, fmtDate } = useI18n();
  const upcoming = tr.end >= today;
  const running = tr.start <= today && tr.end >= today;
  const n = tr.start ? daysBetween(today, tr.start) : null;
  const color = upcoming ? "var(--future)" : "var(--accent)";
  const cats = [...new Set(tr.places.map((p) => p.category))].slice(0, 5);
  return (
    <Link href={`/trip?id=${tr.id}`} className="card row gap-12" style={{ color: "var(--text)" }}>
      <span className="cat-icon" style={{ background: upcoming ? "rgba(92,203,122,.14)" : "var(--accent-soft)", color }}><Icon name="suitcase" size={20} /></span>
      <span className="col flex1 min0 gap-4">
        <span className="ellipsis" style={{ fontWeight: 600 }}>{tr.name}</span>
        {tr.countries.length > 0 && <span className="small ellipsis" style={{ color: "var(--text)" }}>{tr.countries.join(" · ")}</span>}
        <span className="muted tiny">{tr.start ? fmtDate(tr.start) : t("trips.noDates")}{tr.end && tr.end !== tr.start ? ` – ${fmtDate(tr.end)}` : ""}</span>
        <span className="row gap-6 tiny muted" style={{ alignItems: "center" }}>
          {cats.map((c) => <span key={c} style={{ color: catColor(c), display: "inline-flex" }}><Icon name={catIcon(c)} size={13} /></span>)}
          <span>{tr.places.length === 1 ? t("trips.placesOne") : t("trips.placesN", { n: tr.places.length })}{tr.routes.length ? ` · ${tr.routes.length === 1 ? t("trips.routesOne") : t("trips.routesN", { n: tr.routes.length })}` : ""}</span>
        </span>
      </span>
      {upcoming ? (
        <span className="col" style={{ alignItems: "center", color, minWidth: 48 }}>
          {running ? <span className="tiny" style={{ fontWeight: 700 }}>{t("trips.running")}</span> : n === 0 ? <span className="tiny" style={{ fontWeight: 700 }}>{t("goals.today")}</span> : n != null && <><span className="tiny">{t("goals.inDays")}</span><span style={{ fontWeight: 700, fontSize: 18 }}>{n}</span><span className="tiny">{t("goals.days")}</span></>}
        </span>
      ) : <Icon name="chevron" size={16} />}
    </Link>
  );
}

export default function Trips() {
  const { t, lang, fmtDate, fmtNum } = useI18n();
  const data = useData();
  const today = localDay();
  const placeMap = useMemo(() => new Map(data.places.map((p) => [p.id, p])), [data.places]);

  const { upcoming, past } = useMemo(() => {
    const all = data.trips.map((tr) => {
      const vs = sortSteps(data.visits.filter((v) => v.trip_id === tr.id));
      const rs = data.routes.filter((r) => r.trip_id === tr.id);
      const start = tr.start_date || vs[0]?.visited_on || "";
      const end = tr.end_date || vs[vs.length - 1]?.visited_on || start;
      const places = [...new Set(vs.map((v) => v.place_id))].map((id) => placeMap.get(id)).filter(Boolean);
      return { ...tr, visits: vs, routes: rs, places, start, end, countries: tripCountries(vs, placeMap, lang) };
    });
    return {
      upcoming: all.filter((tr) => !tr.end || tr.end >= today).sort((a, b) => (a.start || "9").localeCompare(b.start || "9")),
      past: all.filter((tr) => tr.end && tr.end < today).sort((a, b) => b.start.localeCompare(a.start)),
    };
  }, [data.trips, data.visits, data.routes, placeMap, today, lang]);

  // obiettivi ancora da raggiungere e lista dei desideri
  const goals = useMemo(() => data.goals.filter((g) => !g.done).sort((a, b) => (a.due_date || "9").localeCompare(b.due_date || "9")), [data.goals]);
  const visitedIds = useMemo(() => new Set(data.visits.map((v) => v.place_id)), [data.visits]);
  const wishes = data.places.filter((p) => p.wish && !visitedIds.has(p.id));
  const loose = data.visits.filter((v) => !v.trip_id).length;
  const routeKm = data.routes.reduce((a, r) => a + (r.distance_km || 0), 0);

  const [tab, setTab] = useState(null);
  // /trips?tab=goals (dal tutorial) apre direttamente la scheda
  useEffect(() => {
    const p = new URLSearchParams(window.location.search).get("tab");
    if (["new", "past", "goals"].includes(p)) setTab(p);
  }, []);
  const current = tab ?? (upcoming.length || !past.length ? "new" : "past");

  return (
    <>
      <main className="screen">
        <header className="row between">
          <h1>{t("trips.title")}</h1>
          <Link href="/trip?new=1" className="btn btn-primary btn-small"><Icon name="plus" size={16} />{t("trips.newShort")}</Link>
        </header>

        <div className="segmented" role="tablist" aria-label={t("trips.title")} style={{ alignSelf: "stretch", display: "flex" }}>
          {[["new", t("trips.tabNew"), upcoming.length], ["past", t("trips.tabPast"), past.length], ["goals", t("trips.tabGoals"), goals.length + wishes.length]].map(([k, label, n]) => (
            <button key={k} role="tab" aria-selected={current === k} aria-pressed={current === k} onClick={() => setTab(k)} style={{ flex: 1 }}>{label}{n ? ` · ${n}` : ""}</button>
          ))}
        </div>

        {current === "new" && (
          <section className="col gap-10">
            {upcoming.length === 0 ? (
              <div className="card col gap-10" style={{ alignItems: "flex-start" }}>
                <p className="muted small" style={{ margin: 0 }}>{t("trips.emptyNew")}</p>
                <Link href="/trip?new=1" className="btn btn-ghost btn-small"><Icon name="suitcase" size={16} />{t("itinerary.newTrip")}</Link>
              </div>
            ) : upcoming.map((tr) => <TripCard key={tr.id} tr={tr} today={today} />)}
          </section>
        )}

        {current === "past" && (
          <section className="col gap-10">
            {past.length === 0 && <p className="empty">{t("trips.emptyPast")}</p>}
            {past.map((tr) => <TripCard key={tr.id} tr={tr} today={today} />)}
            <Link href="/routes" className="card row gap-12" style={{ color: "var(--text)" }}>
              <span className="cat-icon" style={{ background: "var(--chip-bg)", color: "#FF8A65" }}><Icon name="route" size={20} /></span>
              <span className="col flex1 min0">
                <span style={{ fontWeight: 600 }}>{t("routes.title")}</span>
                <span className="tiny muted">{data.routes.length ? t(data.routes.length === 1 ? "routes.summaryOne" : "routes.summary", { n: data.routes.length, km: fmtNum(routeKm) }) : t("routes.cta")}</span>
              </span>
              <Icon name="chevron" size={16} />
            </Link>
            {loose > 0 && (
              <Link href="/lists?tab=places" className="card row gap-12" style={{ color: "var(--text)" }}>
                <span className="cat-icon" style={{ background: "var(--chip-bg)", color: "var(--text-2)" }}><Icon name="pin" size={20} /></span>
                <span className="col flex1 min0"><span style={{ fontWeight: 600 }}>{t("trips.unassigned")}</span><span className="tiny muted">{loose === 1 ? t("trips.looseOne") : t("trips.looseN", { n: loose })}</span></span>
                <Icon name="chevron" size={16} />
              </Link>
            )}
          </section>
        )}

        {current === "goals" && (
          <section className="col gap-10">
            {goals.length === 0 && wishes.length === 0 && <p className="empty">{t("goals.noGoals")}</p>}
            {goals.length > 0 && (
              <div className="list-card">
                {goals.map((g) => (
                  <Link key={g.id} href="/goals" className="list-row" style={{ color: "var(--text)" }}>
                    <span style={{ color: "var(--future)" }}><Icon name="flag" size={18} /></span>
                    <span className="col flex1 min0" style={{ padding: "8px 0" }}>
                      <span className="ellipsis" style={{ fontWeight: 500 }}>{g.kind === "custom" ? g.title : `${g.target} ${t("goals.kind_" + g.kind).toLowerCase()}`}</span>
                      {g.due_date && <span className="muted tiny">{t("goals.due")} {fmtDate(g.due_date)}</span>}
                    </span>
                  </Link>
                ))}
              </div>
            )}
            {wishes.length > 0 && (
              <>
                <span className="section-label">{t("goals.wishlist")}</span>
                <div className="list-card">
                  {wishes.slice(0, 6).map((p) => (
                    <Link key={p.id} href={`/place?id=${p.id}`} className="list-row" style={{ color: "var(--text)" }}>
                      <span style={{ color: catColor(p.category) }}><Icon name="heart" size={18} /></span>
                      <span className="col flex1 min0" style={{ padding: "8px 0" }}><span className="ellipsis" style={{ fontWeight: 500 }}>{placeName(p, lang)}</span><span className="muted tiny">{p.city}</span></span>
                    </Link>
                  ))}
                </div>
              </>
            )}
            <div className="row gap-8 wrap">
              <Link href="/goals" className="btn btn-primary btn-small flex1"><Icon name="flag" size={16} />{t("trips.allGoals")}</Link>
              <Link href="/add?wish=1" className="btn btn-ghost btn-small flex1"><Icon name="heart" size={16} />{t("goals.addWish")}</Link>
            </div>
          </section>
        )}
      </main>
      <BottomNav />
    </>
  );
}

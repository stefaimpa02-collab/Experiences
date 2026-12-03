"use client";
// Viaggi e cronologia: visite raggruppate per viaggio
import { useMemo, useState } from "react";
import Link from "next/link";
import Icon from "@/components/Icon";
import BottomNav from "@/components/BottomNav";
import { placeName, useI18n } from "@/lib/i18n";
import { deleteTrip, put, uid, useData } from "@/lib/db";
import { catColor, catIcon } from "@/lib/categories";
import { routeColor, routeIcon } from "@/lib/routes";
import { localDay } from "@/lib/dates";
import { sortSteps } from "@/lib/itinerary";

function VisitRow({ v, place }) {
  const { lang, fmtDate } = useI18n();
  if (!place) return null;
  return (
    <Link href={`/place?id=${place.id}`} className="list-row" style={{ color: "var(--text)" }}>
      <span style={{ color: catColor(place.category) }}><Icon name={catIcon(place.category)} size={18} /></span>
      <span className="col flex1 min0" style={{ padding: "8px 0" }}>
        <span className="ellipsis" style={{ fontWeight: 500 }}>{placeName(place, lang)}</span>
        <span className="muted tiny">{place.city}</span>
      </span>
      <span className="muted tiny">{fmtDate(v.visited_on, { day: "numeric", month: "short" })}</span>
    </Link>
  );
}

export default function Trips() {
  const { t, fmtDate, fmtNum } = useI18n();
  const data = useData();
  const routeKm = data.routes.reduce((a, r) => a + (r.distance_km || 0), 0);
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ name: "", start_date: "", end_date: "" });
  const placeMap = useMemo(() => new Map(data.places.map((p) => [p.id, p])), [data.places]);
  const today = localDay();

  const trips = useMemo(() => {
    return [...data.trips]
      .map((tr) => {
        const vs = sortSteps(data.visits.filter((v) => v.trip_id === tr.id)); // data, ora, ordine delle tappe
        const rs = data.routes.filter((r) => r.trip_id === tr.id);
        const start = tr.start_date || vs[0]?.visited_on || "";
        const end = tr.end_date || vs[vs.length - 1]?.visited_on || start;
        return { ...tr, visits: vs, routes: rs, start, end };
      })
      .sort((a, b) => b.start.localeCompare(a.start));
  }, [data.trips, data.visits, data.routes]);

  // cronologia delle visite senza viaggio, per mese
  const loose = useMemo(() => {
    const groups = new Map();
    for (const v of data.visits.filter((v) => !v.trip_id)) {
      const k = v.visited_on.slice(0, 7);
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k).push(v);
    }
    return [...groups.entries()];
  }, [data.visits]);

  const create = async () => {
    await put("trips", { id: uid(), name: form.name.trim(), start_date: form.start_date || null, end_date: form.end_date || form.start_date || null, gpx_url: null });
    setForm({ name: "", start_date: "", end_date: "" });
    setAdding(false);
  };

  return (
    <>
      <main className="screen">
        <header className="row between">
          <h1>{t("trips.title")}</h1>
          <div className="row gap-8">
            <Link href="/trip?new=1" className="btn btn-primary btn-small"><Icon name="suitcase" size={16} />{t("itinerary.category")}</Link>
            <button className="btn btn-ghost btn-small" onClick={() => setAdding(true)}><Icon name="plus" size={16} />{t("trips.new")}</button>
          </div>
        </header>

        <Link href="/routes" className="card row gap-12" style={{ color: "var(--text)" }}>
          <span className="cat-icon" style={{ background: "#12233A", color: "#FF8A65" }}><Icon name="route" size={20} /></span>
          <span className="col flex1 min0">
            <span style={{ fontWeight: 600 }}>{t("routes.title")}</span>
            <span className="tiny muted">{data.routes.length ? t("routes.summary", { n: data.routes.length, km: fmtNum(routeKm) }) : t("routes.cta")}</span>
          </span>
          <Icon name="chevron" size={16} />
        </Link>

        {trips.length === 0 && <p className="empty">{t("trips.empty")}</p>}

        {trips.map((tr) => (
          <section key={tr.id} className="col gap-8">
            <div className="row between gap-8">
              <div className="col gap-4 min0">
                <Link href={`/trip?id=${tr.id}`} style={{ color: "var(--text)" }}><h2 className="ellipsis">{tr.name} <Icon name="chevron" size={14} /></h2></Link>
                <span className="muted small">
                  {tr.start && fmtDate(tr.start)}{tr.end && tr.end !== tr.start ? ` – ${fmtDate(tr.end)}` : ""}
                  {tr.start > today && <span className="tag" style={{ marginLeft: 8, color: "var(--accent)" }}>{t("trips.upcoming")}</span>}
                </span>
              </div>
              <div className="row gap-4">
                {tr.visits[0] && <Link href={`/map?place=${tr.visits[0].place_id}`} className="icon-btn" aria-label={t("trips.seeOnMap")} style={{ color: "var(--accent)" }}><Icon name="map" size={20} /></Link>}
                <Link href={tr.visits.some((v) => v.details?.step) ? `/trip?id=${tr.id}&step=1` : `/add?trip=${tr.id}`} className="icon-btn" aria-label={t("nav.add")} style={{ color: "var(--text)" }}><Icon name="plus" size={20} /></Link>
                <button className="icon-btn" aria-label={t("trips.delete")} style={{ color: "var(--text-2)" }} onClick={() => confirm(t("trips.confirmDelete")) && deleteTrip(tr.id)}><Icon name="trash" size={18} /></button>
              </div>
            </div>
            {tr.visits.length === 0 && tr.routes.length === 0 ? <p className="muted small" style={{ margin: 0 }}>{t("trips.noVisits")}</p> : (
              <div className="list-card">
                {tr.routes.map((r) => (
                  <Link key={r.id} href={`/route?id=${r.id}`} className="list-row" style={{ color: "var(--text)" }}>
                    <span style={{ color: routeColor(r.type) }}><Icon name={routeIcon(r.type)} size={18} /></span>
                    <span className="col flex1 min0" style={{ padding: "8px 0" }}>
                      <span className="ellipsis" style={{ fontWeight: 500 }}>{r.name}</span>
                      <span className="muted tiny">{fmtNum(r.distance_km || 0, 1)} km</span>
                    </span>
                    <span className="muted tiny">{fmtDate(r.date, { day: "numeric", month: "short" })}</span>
                  </Link>
                ))}
                {tr.visits.map((v) => <VisitRow key={v.id} v={v} place={placeMap.get(v.place_id)} />)}
              </div>
            )}
          </section>
        ))}

        {loose.length > 0 && (
          <section className="col gap-10">
            <span className="section-label">{t("trips.unassigned")}</span>
            {loose.map(([month, vs]) => (
              <div key={month} className="col gap-6">
                <span className="muted small" style={{ fontWeight: 600 }}>{fmtDate(month + "-15", { month: "long", year: "numeric" })}</span>
                <div className="list-card">{vs.map((v) => <VisitRow key={v.id} v={v} place={placeMap.get(v.place_id)} />)}</div>
              </div>
            ))}
          </section>
        )}
      </main>
      <BottomNav />

      {adding && (
        <div className="dialog-backdrop" onClick={(e) => e.target === e.currentTarget && setAdding(false)}>
          <div className="dialog" role="dialog" aria-label={t("trips.new")}>
            <h2>{t("trips.new")}</h2>
            <label className="field"><span className="label">{t("trips.name")}</span><input className="input" autoFocus value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
            <div className="row gap-10">
              <label className="field flex1"><span className="label">{t("trips.start")}</span><input className="input" type="date" value={form.start_date} onChange={(e) => setForm({ ...form, start_date: e.target.value })} /></label>
              <label className="field flex1"><span className="label">{t("trips.end")}</span><input className="input" type="date" value={form.end_date} min={form.start_date} onChange={(e) => setForm({ ...form, end_date: e.target.value })} /></label>
            </div>
            <div className="row gap-10">
              <button className="btn btn-ghost flex1" onClick={() => setAdding(false)}>{t("visit.cancel")}</button>
              <button className="btn btn-primary flex1" disabled={!form.name.trim()} onClick={create}>{t("trips.create")}</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

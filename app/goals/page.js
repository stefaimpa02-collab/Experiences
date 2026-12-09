"use client";
// Obiettivi: prossimi viaggi, traguardi con scadenza e lista dei desideri
import { useMemo, useState } from "react";
import Link from "next/link";
import Icon from "@/components/Icon";
import BottomNav from "@/components/BottomNav";
import { placeName, useI18n } from "@/lib/i18n";
import { put, remove, uid, useData } from "@/lib/db";
import { useCountries } from "@/lib/geo";
import { computeStats } from "@/lib/stats";
import { catColor, catLabel } from "@/lib/categories";
import { localDay } from "@/lib/dates";

const KINDS = ["countries", "stadiums", "airports", "restaurants", "places", "custom"];

function goalProgress(goal, st) {
  switch (goal.kind) {
    case "countries": return st.countries.length;
    case "stadiums": return st.perCategory.stadium || 0;
    case "airports": return st.perCategory.airport || 0;
    case "restaurants": return st.perCategory.restaurant || 0;
    case "places": return st.visited.length;
    default: return goal.done ? 1 : 0;
  }
}

export default function Goals() {
  const { t, lang, fmtDate } = useI18n();
  const data = useData();
  const fc = useCountries();
  const st = useMemo(() => computeStats(data, fc), [data, fc]);
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ kind: "countries", target: 25, due_date: `${new Date().getFullYear() + 1}-12-31`, title: "" });

  const today = localDay();
  const upcoming = data.trips.filter((tr) => tr.start_date && tr.start_date >= today).sort((a, b) => a.start_date.localeCompare(b.start_date));
  const wishes = data.places.filter((p) => p.wish && !st.allByPlace.has(p.id));
  const goals = [...data.goals].sort((a, b) => (a.due_date || "9").localeCompare(b.due_date || "9"));
  const days = (d) => Math.round((new Date(d + "T12:00:00") - new Date(today + "T12:00:00")) / 864e5);

  const saveGoal = async () => {
    await put("goals", { id: uid(), kind: form.kind, title: form.kind === "custom" ? form.title.trim() : null, target: form.kind === "custom" ? 1 : Number(form.target) || 1, due_date: form.due_date || null, done: false });
    setAdding(false);
  };

  return (
    <>
      <main className="screen">
        <header className="topbar">
          <Link href="/badges" className="icon-btn" aria-label={t("place.back")} style={{ color: "var(--text)" }}><Icon name="back" /></Link>
          <h1>{t("goals.title")}</h1>
          <button className="icon-btn boxed" aria-label={t("goals.add")} onClick={() => setAdding(true)}><Icon name="plus" size={20} /></button>
        </header>

        <section className="col gap-10">
          <h2>{t("goals.upcomingTrips")}</h2>
          {upcoming.length === 0 && <p className="empty">{t("goals.noUpcoming")}</p>}
          {upcoming.map((tr) => {
            const n = days(tr.start_date);
            return (
              <Link key={tr.id} href="/trips" className="card row gap-12" style={{ color: "var(--text)" }}>
                <div className="countdown">
                  {n === 0 ? <span className="num" style={{ fontSize: 15, padding: "10px 0" }}>{t("goals.today")}</span> : <><span className="tiny">{t("goals.inDays")}</span><span className="num">{n}</span><span className="tiny">{t("goals.days")}</span></>}
                </div>
                <div className="col gap-4 min0">
                  <span className="num" style={{ fontSize: 17 }}>{tr.name}</span>
                  <span className="muted small">{fmtDate(tr.start_date, { day: "numeric", month: "short" })}{tr.end_date && tr.end_date !== tr.start_date ? ` – ${fmtDate(tr.end_date, { day: "numeric", month: "short" })}` : ""}</span>
                </div>
              </Link>
            );
          })}
        </section>

        <section className="col gap-10">
          <h2>{t("goals.milestones")}</h2>
          {goals.length === 0 && <p className="empty">{t("goals.noGoals")}</p>}
          {goals.map((g) => {
            const value = goalProgress(g, st);
            const title = g.kind === "custom" ? g.title : `${g.target} ${t("goals.kind_" + g.kind).toLowerCase()}`;
            return (
              <div key={g.id} className="card col gap-8">
                <div className="row between gap-8">
                  <span style={{ fontWeight: 600 }}>{title}</span>
                  {g.kind === "custom" ? (
                    <button className="chip accent" aria-pressed={!!g.done} onClick={() => put("goals", { ...g, done: !g.done })} style={{ height: 30 }}>
                      {g.done ? <><Icon name="check" size={14} />{t("goals.done")}</> : t("goals.planning")}
                    </button>
                  ) : (
                    <span className="muted small">{Math.min(value, g.target)} / {g.target}</span>
                  )}
                </div>
                {g.kind !== "custom" && <div className="progress"><div style={{ width: `${Math.min(100, (value / g.target) * 100)}%` }} /></div>}
                <div className="row between">
                  <span className="muted tiny">{g.due_date ? `${t("goals.due")} ${fmtDate(g.due_date)}` : ""}</span>
                  <button className="link-btn" style={{ color: "var(--text-2)", fontWeight: 500 }} aria-label={t("goals.delete")} onClick={() => remove("goals", g.id)}><Icon name="trash" size={16} /></button>
                </div>
              </div>
            );
          })}
        </section>

        <section className="col gap-10">
          <div className="section-head"><h2>{t("goals.wishlist")}</h2><Link href="/">{t("goals.seeOnGlobe")}</Link></div>
          {wishes.length === 0 && <p className="empty">{t("goals.noWishes")}</p>}
          <div className="badge-grid" style={{ gridTemplateColumns: "repeat(2, 1fr)" }}>
            {wishes.map((p) => (
              <Link key={p.id} href={`/place?id=${p.id}`} className="card col gap-4" style={{ color: "var(--text)", border: "1px dashed #4A5A42" }}>
                <span className="eyebrow" style={{ color: catColor(p.category) }}>{catLabel(p.category, t)}</span>
                <span style={{ fontWeight: 600 }}>{placeName(p, lang)}</span>
                <span className="muted tiny">{p.city || p.country}</span>
              </Link>
            ))}
          </div>
          <Link href="/add?wish=1" className="btn btn-ghost"><Icon name="heart" size={16} />{t("goals.addWish")}</Link>
        </section>
      </main>
      <BottomNav />

      {adding && (
        <div className="dialog-backdrop" onClick={(e) => e.target === e.currentTarget && setAdding(false)}>
          <div className="dialog" role="dialog" aria-label={t("goals.add")}>
            <h2>{t("goals.add")}</h2>
            <label className="field">
              <span className="label">{t("goals.kind")}</span>
              <select className="input" value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })}>
                {KINDS.map((k) => <option key={k} value={k}>{t("goals.kind_" + k)}</option>)}
              </select>
            </label>
            {form.kind === "custom" ? (
              <label className="field"><span className="label">{t("goals.goalTitle")}</span><input className="input" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></label>
            ) : (
              <label className="field"><span className="label">{t("goals.target")}</span><input className="input" type="number" min="1" value={form.target} onChange={(e) => setForm({ ...form, target: e.target.value })} /></label>
            )}
            <label className="field"><span className="label">{t("goals.due")}</span><input className="input" type="date" value={form.due_date} onChange={(e) => setForm({ ...form, due_date: e.target.value })} /></label>
            <div className="row gap-10">
              <button className="btn btn-ghost flex1" onClick={() => setAdding(false)}>{t("visit.cancel")}</button>
              <button className="btn btn-primary flex1" disabled={form.kind === "custom" && !form.title.trim()} onClick={saveGoal}>{t("goals.save")}</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

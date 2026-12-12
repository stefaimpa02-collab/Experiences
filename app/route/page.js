"use client";
// Scheda di un percorso: mappa con la traccia, numeri principali, profilo altimetrico,
// modifica (nome, tipo, data, viaggio, note), esportazione GPX ed eliminazione.
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import MapView from "@/components/MapView";
import Icon from "@/components/Icon";
import { useI18n } from "@/lib/i18n";
import { put, remove, useData } from "@/lib/db";
import { useSettings } from "@/lib/settings";
import { ROUTE_TYPES, bounds, fmtDuration, hav, routeColor, routeIcon, routeStats, toGPX } from "@/lib/routes";
import { useCountries } from "@/lib/geo";
import { crossLabel, routeCrossing } from "@/lib/crossing";
import { routePasses } from "@/lib/passes";
import { CopyShareButton } from "@/components/CopyShare";

function Profile({ points, color, mi }) {
  const { t, fmtNum } = useI18n();
  // quota lungo la distanza percorsa
  const series = useMemo(() => {
    let d = 0;
    const out = [];
    for (let i = 0; i < points.length; i++) {
      if (i) d += hav(points[i - 1], points[i]);
      if (points[i][2] != null) out.push([d, points[i][2]]);
    }
    return out;
  }, [points]);
  if (series.length < 2) return null;
  const W = 340, H = 110, P = 4;
  const maxD = series[series.length - 1][0] || 1;
  const eles = series.map((s) => s[1]);
  const lo = Math.min(...eles), hi = Math.max(...eles), span = Math.max(20, hi - lo);
  const x = (d) => P + (d / maxD) * (W - 2 * P);
  const y = (e) => H - P - ((e - lo) / span) * (H - 2 * P);
  const line = series.map(([d, e], i) => `${i ? "L" : "M"}${x(d).toFixed(1)},${y(e).toFixed(1)}`).join("");
  const area = `${line}L${x(maxD).toFixed(1)},${H - P}L${P},${H - P}Z`;
  return (
    <section className="card col gap-8">
      <div className="row between">
        <span className="section-label">{t("routes.profile")}</span>
        <span className="tiny muted">{fmtNum(lo)}–{fmtNum(hi)} m</span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={H} role="img" aria-label={t("routes.profileAria", { lo: Math.round(lo), hi: Math.round(hi) })} preserveAspectRatio="none">
        <path d={area} fill={color} opacity="0.18" />
        <path d={line} fill="none" stroke={color} strokeWidth="2" vectorEffect="non-scaling-stroke" />
      </svg>
      <div className="row between tiny muted"><span>0</span><span>{fmtNum(mi ? maxD * 0.621371 : maxD, 1)} {mi ? "mi" : "km"}</span></div>
    </section>
  );
}

function RouteScreen() {
  const params = useSearchParams();
  const router = useRouter();
  const { t, lang, fmtDate, fmtNum } = useI18n();
  const data = useData();
  const fc = useCountries();
  const settings = useSettings();
  const mi = settings.units === "mi";
  const id = params.get("id");
  const route = data.routes.find((r) => r.id === id);
  const [editing, setEditing] = useState(params.get("edit") === "1");
  const [form, setForm] = useState(null);
  const mapRef = useRef(null);

  useEffect(() => {
    if (route && !form) setForm({ name: route.name || "", type: route.type, date: route.date || "", trip_id: route.trip_id || "", notes: route.notes || "" });
  }, [route, form]);

  const st = useMemo(() => (route ? routeStats(route.points) : null), [route]);
  const b = useMemo(() => (route ? bounds(route.points) : null), [route]);
  useEffect(() => {
    if (!b) return;
    const id = setTimeout(() => mapRef.current?.fitBounds(b, { padding: { top: 70, bottom: 45, left: 35, right: 35 }, duration: 0 }), 400);
    return () => clearTimeout(id);
  }, [b]);

  if (!data.ready) return null;
  if (!route)
    return (
      <main className="screen no-nav">
        <div className="topbar"><Link href="/routes" className="icon-btn" aria-label={t("routes.title")} style={{ color: "var(--text)" }}><Icon name="back" size={20} /></Link><h1>{t("routes.title")}</h1></div>
        <p className="empty">{t("routes.notFound")}</p>
      </main>
    );

  const color = routeColor(route.type);
  const km = route.distance_km ?? st.distance_km;
  const dist = `${fmtNum(mi ? km * 0.621371 : km, 1)} ${mi ? "mi" : "km"}`;
  const duration = route.duration_s ?? st.duration_s;
  const moving = st.moving_s;
  const avgSpeed = moving ? (mi ? km * 0.621371 : km) / (moving / 3600) : null;
  const trip = data.trips.find((tr) => tr.id === route.trip_id);

  const save = async () => {
    await put("routes", { ...route, name: form.name.trim().slice(0, 120) || t("routes.untitled"), type: form.type, date: form.date || null, trip_id: form.trip_id || null, notes: form.notes.slice(0, 2000) });
    setEditing(false);
    if (params.get("edit")) router.replace(`/route?id=${route.id}`);
  };
  const exportGpx = () => {
    const blob = new Blob([toGPX(route)], { type: "application/gpx+xml" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = (route.name || "route").replace(/[^\p{L}\p{N} _-]+/gu, "").trim().replace(/\s+/g, "-") + ".gpx";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };
  const del = async () => {
    if (!confirm(t("routes.confirmDelete"))) return;
    await remove("routes", route.id);
    router.replace("/routes");
  };

  const crossing = routeCrossing(route, fc);
  const passes = routePasses(route);
  const cells = [
    { label: t("routes.distance"), value: dist, icon: "route" },
    duration ? { label: t("routes.duration"), value: fmtDuration(duration), icon: "clock" } : null,
    st.elevation_gain || route.elevation_gain ? { label: t("routes.gain"), value: `↑ ${fmtNum(route.elevation_gain ?? st.elevation_gain)} m`, icon: "mountain" } : null,
    st.max_ele != null ? { label: t("routes.maxEle"), value: `${fmtNum(st.max_ele)} m`, icon: "flag" } : null,
    avgSpeed ? { label: t("routes.avgSpeed"), value: `${fmtNum(avgSpeed, 1)} ${mi ? "mph" : "km/h"}`, icon: routeIcon(route.type) } : null,
  ].filter(Boolean);

  return (
    <main className="screen no-nav" style={{ paddingTop: 0 }}>
      <div style={{ position: "relative", height: "calc(300px + var(--safe-t))", margin: "0 -20px", borderBottom: "1px solid var(--border)" }}>
        <MapView ref={mapRef} tracks={[route]} waypoints={route.waypoints || []} initial={{ center: [(b[0][0] + b[1][0]) / 2, (b[0][1] + b[1][1]) / 2], zoom: 9 }} ariaLabel={route.name} />
        <div style={{ position: "absolute", top: "calc(16px + var(--safe-t))", left: 16, right: 16, display: "flex", justifyContent: "space-between", zIndex: 5 }}>
          <Link href="/routes" className="icon-btn boxed" aria-label={t("routes.title")} style={{ color: "var(--text)" }}><Icon name="back" size={20} /></Link>
          <button className="icon-btn boxed" aria-label={t("routes.export")} onClick={exportGpx} style={{ color: "var(--text)" }}><Icon name="download" size={18} /></button>
        </div>
      </div>

      {!editing || !form ? (
        <>
          <div className="col gap-6">
            <span className="pill" style={{ background: "var(--chip-bg)", color, display: "inline-flex", alignItems: "center", gap: 6 }}><Icon name={routeIcon(route.type)} size={14} />{t("routes.types." + route.type)}</span>
            <h1 style={{ fontSize: 24 }}>{route.name || t("routes.untitled")}</h1>
            <span className="muted small">{[fmtDate(route.date), trip?.name, route.source === "gps" ? t("routes.fromGps") : route.source === "import" ? t("routes.fromFile") : route.source === "plan" ? t("routes.fromPlan") : ""].filter(Boolean).join(" · ")}</span>
            {route.shared_by && <span className="tag" style={{ alignSelf: "flex-start", marginTop: 4 }}><Icon name="heart" size={13} /> {t("copy.doneWith", { name: route.shared_by })}</span>}
          </div>

          <div className="badge-grid" style={{ gridTemplateColumns: "repeat(2, 1fr)" }}>
            {cells.map((c) => (
              <div key={c.label} className="card col gap-4">
                <span style={{ color }}><Icon name={c.icon} size={18} /></span>
                <span className="num" style={{ fontSize: 20 }}>{c.value}</span>
                <span className="muted tiny">{c.label}</span>
              </div>
            ))}
          </div>

          <Profile points={route.points} color={color} mi={mi} />

          {/* paesi attraversati da questo percorso, con i km in ognuno */}
          {crossing.length > 0 && (
            <div className="card col gap-6">
              <span className="muted tiny" style={{ textTransform: "uppercase", letterSpacing: ".06em" }}>{t("routes.countries")}</span>
              <div className="row wrap gap-8">
                {crossing.map((c) => (
                  <span key={c.id} className="tag" style={{ color: "var(--text)" }}>{crossLabel(c, lang)} · {fmtNum(mi ? c.km * 0.621371 : c.km, c.km < 10 ? 1 : 0)} {mi ? "mi" : "km"}</span>
                ))}
              </div>
            </div>
          )}

          {/* passi di montagna lungo il percorso (2.5): portano a "I miei passi" */}
          {passes.length > 0 && (
            <Link href="/passes" className="card col gap-6" style={{ color: "var(--text)" }}>
              <span className="row between"><span className="muted tiny" style={{ textTransform: "uppercase", letterSpacing: ".06em" }}>{t("routes.passes")}</span><Icon name="chevron" size={16} /></span>
              <div className="row wrap gap-8">
                {passes.map((p) => <span key={p.id} className="tag" style={{ color: "var(--text)" }}><Icon name="mountain" size={13} /> {p.name} · {fmtNum(p.ele)} m</span>)}
              </div>
            </Link>
          )}

          {route.notes && <p className="card small" style={{ margin: 0, lineHeight: 1.5, whiteSpace: "pre-wrap" }}>{route.notes}</p>}

          <CopyShareButton kind="route" id={route.id} />
          <div className="row gap-10 wrap">
            <button className="btn btn-ghost flex1" onClick={() => setEditing(true)}>{t("routes.edit")}</button>
            {route.source === "plan" && <Link href={`/routes/plan?id=${route.id}`} className="btn btn-ghost flex1"><Icon name="pin" size={16} />{t("plan.editPoints")}</Link>}
            <button className="btn btn-ghost flex1" onClick={exportGpx}><Icon name="download" size={16} />GPX</button>
          </div>
          <button className="btn btn-danger" onClick={del}><Icon name="trash" size={16} />{t("routes.delete")}</button>
        </>
      ) : (
        <form className="col gap-12" onSubmit={(e) => { e.preventDefault(); save(); }}>
          <h2>{t("routes.edit")}</h2>
          <label className="field"><span className="label">{t("routes.name")}</span><input className="input" maxLength={120} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
          <div className="field">
            <span className="label">{t("routes.type")}</span>
            <div className="chips wrap" role="group" aria-label={t("routes.type")}>
              {Object.keys(ROUTE_TYPES).map((k) => (
                <button type="button" key={k} className="chip" aria-pressed={form.type === k} onClick={() => setForm({ ...form, type: k })}>
                  <span style={{ color: form.type === k ? "inherit" : routeColor(k), display: "flex" }}><Icon name={routeIcon(k)} size={16} /></span>{t("routes.types." + k)}
                </button>
              ))}
            </div>
          </div>
          <label className="field"><span className="label">{t("routes.date")}</span><input className="input" type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></label>
          <label className="field">
            <span className="label">{t("routes.trip")}</span>
            <select className="input" value={form.trip_id} onChange={(e) => setForm({ ...form, trip_id: e.target.value })}>
              <option value="">{t("routes.noTrip")}</option>
              {data.trips.map((tr) => <option key={tr.id} value={tr.id}>{tr.name}</option>)}
            </select>
          </label>
          <label className="field"><span className="label">{t("routes.notes")}</span><textarea className="input" rows={3} maxLength={2000} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></label>
          <div className="row gap-10">
            <button type="button" className="btn btn-ghost flex1" onClick={() => setEditing(false)}>{t("visit.cancel")}</button>
            <button className="btn btn-primary flex1">{t("routes.save")}</button>
          </div>
        </form>
      )}
    </main>
  );
}

export default function Page() {
  return <Suspense><RouteScreen /></Suspense>;
}

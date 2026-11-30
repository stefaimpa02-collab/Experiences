"use client";
// Registrazione di un percorso col GPS: linea in tempo reale sulla mappa, distanza, tempo, dislivello.
// Al termine si dà un nome e si salva (il percorso finisce nell'account con la sincronizzazione).
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import MapView from "@/components/MapView";
import Icon from "@/components/Icon";
import { useI18n } from "@/lib/i18n";
import { put, uid, useData } from "@/lib/db";
import { useSettings } from "@/lib/settings";
import { localDay } from "@/lib/dates";
import {
  ROUTE_TYPES, fmtDuration, pauseRecording, resumeRecording, routeColor, routeIcon, routeStats,
  setRecordingType, simplify, startRecording, stopRecording, useRecording,
} from "@/lib/routes";

export default function Record() {
  const { t, fmtNum, fmtDate } = useI18n();
  const router = useRouter();
  const data = useData();
  const settings = useSettings();
  const rec = useRecording();
  const mapRef = useRef(null);
  const [type, setType] = useState("hike");
  const [now, setNow] = useState(Date.now());
  const [saving, setSaving] = useState(null); // percorso appena fermato, da salvare
  const [form, setForm] = useState({ name: "", trip_id: "" });
  const mi = settings.units === "mi";

  useEffect(() => { if (rec.active) setType(rec.type); }, [rec.active, rec.type]);
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(id); }, []);

  // segue l'ultimo punto
  const last = rec.points[rec.points.length - 1];
  useEffect(() => {
    if (last) mapRef.current?.flyTo({ center: [last[0], last[1]], zoom: Math.max(mapRef.current?.getMap()?.getZoom() || 15, 14), duration: 600 });
  }, [last]);

  const st = useMemo(() => routeStats(rec.points), [rec.points]);
  const elapsed = rec.startedAt ? Math.round((now - rec.startedAt) / 1000) : 0;
  const km = mi ? st.distance_km * 0.621371 : st.distance_km;
  const speed = st.moving_s ? (km / (st.moving_s / 3600)) : 0;

  const stop = () => {
    const out = stopRecording();
    if (out.points.length < 2) { router.replace("/routes"); return; }
    const date = localDay(new Date(out.startedAt || Date.now()));
    setSaving({ ...out, date });
    setForm({ name: `${t("routes.types." + out.type)} · ${fmtDate(date)}`, trip_id: "" });
  };

  const save = async () => {
    const stats = routeStats(saving.points);
    const rec2 = await put("routes", {
      id: uid(), name: form.name.trim().slice(0, 120) || t("routes.untitled"), type: saving.type, date: saving.date, notes: "",
      trip_id: form.trip_id || null, points: simplify(saving.points),
      distance_km: stats.distance_km, elevation_gain: stats.elevation_gain, duration_s: stats.duration_s,
      source: "gps", created_at: new Date().toISOString(),
    });
    router.replace(`/route?id=${rec2.id}`);
  };

  const live = rec.points.length > 1 ? [{ id: "live", type: rec.type, points: rec.points }] : [];
  const errorText = rec.error === "denied" ? t("routes.gpsDenied") : rec.error ? t("routes.gpsUnavailable") : "";

  return (
    <main className="map-screen" style={{ bottom: 0 }}>
      <MapView ref={mapRef} tracks={live} initial={last ? { center: [last[0], last[1]], zoom: 15 } : { center: [12, 42], zoom: 4 }} ariaLabel={t("routes.record")} />
      <div className="map-overlay-top">
        <div className="row gap-10" style={{ maxWidth: 560, width: "100%", margin: "0 auto" }}>
          <Link href="/routes" className="icon-btn boxed" aria-label={t("routes.title")} style={{ color: "var(--text)" }}><Icon name="back" size={20} /></Link>
          <div className="searchbox flex1" style={{ color: "var(--text)" }}>
            <span style={{ color: rec.active && !rec.paused ? "#FF6B6B" : "var(--text-2)" }}><Icon name="record" size={14} fill="currentColor" /></span>
            <span style={{ fontWeight: 600 }}>{!rec.active ? t("routes.ready") : rec.paused ? t("routes.recordingPaused") : t("routes.recordingNow")}</span>
            {rec.accuracy != null && rec.active && <span className="tiny muted" style={{ marginLeft: "auto" }}>±{Math.round(rec.accuracy)} m</span>}
          </div>
        </div>
      </div>

      <div className="map-overlay-bottom">
        <div className="sheet" style={{ gap: 14 }}>
          {errorText && <p role="alert" className="small" style={{ margin: 0, color: "var(--danger)" }}>{errorText}</p>}

          <div className="chips" role="group" aria-label={t("routes.type")}>
            {Object.keys(ROUTE_TYPES).map((k) => (
              <button key={k} className="chip" aria-pressed={type === k} onClick={() => { setType(k); if (rec.active) setRecordingType(k); }}>
                <span style={{ color: type === k ? "inherit" : routeColor(k), display: "flex" }}><Icon name={routeIcon(k)} size={16} /></span>{t("routes.types." + k)}
              </button>
            ))}
          </div>

          <div className="row" style={{ justifyContent: "space-around", textAlign: "center" }}>
            <div className="col"><span className="num" style={{ fontSize: 24 }}>{fmtNum(km, 2)}</span><span className="tiny muted">{mi ? "mi" : "km"}</span></div>
            <div className="col"><span className="num" style={{ fontSize: 24 }}>{rec.active ? fmtClock(elapsed) : "0:00"}</span><span className="tiny muted">{t("routes.time")}</span></div>
            <div className="col"><span className="num" style={{ fontSize: 24 }}>{fmtNum(st.elevation_gain)}</span><span className="tiny muted">{t("routes.gainShort")}</span></div>
            <div className="col"><span className="num" style={{ fontSize: 24 }}>{fmtNum(speed, 1)}</span><span className="tiny muted">{mi ? "mph" : "km/h"}</span></div>
          </div>

          {!rec.active ? (
            <button className="btn btn-primary btn-lg" onClick={() => startRecording(type)}><Icon name="record" size={18} fill="currentColor" />{t("routes.start")}</button>
          ) : (
            <div className="row gap-10">
              {rec.paused
                ? <button className="btn btn-primary btn-lg flex1" onClick={resumeRecording}><Icon name="record" size={16} fill="currentColor" />{t("routes.resume")}</button>
                : <button className="btn btn-ghost btn-lg flex1" onClick={pauseRecording}><Icon name="pause" size={18} />{t("routes.pause")}</button>}
              <button className="btn btn-danger btn-lg flex1" onClick={stop}><Icon name="stop" size={16} />{t("routes.stop")}</button>
            </div>
          )}
          <p className="tiny muted" style={{ margin: 0, lineHeight: 1.4, textAlign: "center" }}>{t("routes.keepOpen")}</p>
        </div>
      </div>

      {saving && (
        <div className="dialog-backdrop">
          <div className="dialog" role="dialog" aria-label={t("routes.saveTitle")}>
            <h2>{t("routes.saveTitle")}</h2>
            <p className="small muted" style={{ margin: 0 }}>
              {fmtNum(mi ? routeStats(saving.points).distance_km * 0.621371 : routeStats(saving.points).distance_km, 2)} {mi ? "mi" : "km"} · {t("routes.types." + saving.type)}
            </p>
            <label className="field"><span className="label">{t("routes.name")}</span><input className="input" autoFocus maxLength={120} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
            {data.trips.length > 0 && (
              <label className="field">
                <span className="label">{t("routes.trip")}</span>
                <select className="input" value={form.trip_id} onChange={(e) => setForm({ ...form, trip_id: e.target.value })}>
                  <option value="">{t("routes.noTrip")}</option>
                  {data.trips.map((tr) => <option key={tr.id} value={tr.id}>{tr.name}</option>)}
                </select>
              </label>
            )}
            <div className="row gap-10">
              <button className="btn btn-ghost flex1" onClick={() => { if (confirm(t("routes.confirmDiscard"))) { setSaving(null); router.replace("/routes"); } }}>{t("routes.discard")}</button>
              <button className="btn btn-primary flex1" onClick={save}>{t("routes.save")}</button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

function fmtClock(s) {
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  return h ? `${h}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}` : `${m}:${String(sec).padStart(2, "0")}`;
}

"use client";
// Percorsi: elenco, totali per tipo, import di un file GPX/KML/GeoJSON e avvio della registrazione
import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Icon from "@/components/Icon";
import BottomNav from "@/components/BottomNav";
import { useI18n } from "@/lib/i18n";
import { put, uid, useData } from "@/lib/db";
import { useSettings } from "@/lib/settings";
import { ROUTE_TYPES, fmtDuration, readTrackFile, routeColor, routeIcon, useRecording } from "@/lib/routes";
import { toast } from "@/components/Toast";

export default function Routes() {
  const { t, fmtDate, fmtNum } = useI18n();
  const router = useRouter();
  const data = useData();
  const settings = useSettings();
  const recording = useRecording();
  const fileRef = useRef(null);
  const [type, setType] = useState("all");
  const [busy, setBusy] = useState(false);
  const mi = settings.units === "mi";
  const dist = (km) => `${fmtNum(mi ? km * 0.621371 : km, km > 0 && km < 10 ? 1 : 0)} ${mi ? "mi" : "km"}`;

  const totals = useMemo(() => {
    const out = {};
    for (const r of data.routes) { const o = (out[r.type] ||= { km: 0, n: 0 }); o.km += r.distance_km || 0; o.n++; }
    return out;
  }, [data.routes]);
  const list = data.routes.filter((r) => type === "all" || r.type === type);

  const importFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > 30 * 1024 * 1024) { toast(t("routes.tooBig"), "error"); return; }
    setBusy(true);
    try {
      const tr = await readTrackFile(file);
      const rec = await put("routes", {
        id: uid(), name: (tr.name.trim() || t("routes.untitled")).slice(0, 120), type: type === "all" ? "hike" : type, date: tr.date, notes: "", trip_id: null,
        points: tr.points, ...pick(tr.stats), source: "import", created_at: new Date().toISOString(),
      });
      toast(t("routes.imported"));
      router.push(`/route?id=${rec.id}&edit=1`);
    } catch (err) {
      toast(err.message === "no_track" ? t("routes.noTrack") : t("routes.badFile"), "error");
    }
    setBusy(false);
  };

  return (
    <>
      <main className="screen">
        <header className="row between">
          <div className="row gap-4">
            <Link href="/trips" className="icon-btn" aria-label={t("trips.title")} style={{ color: "var(--text)", marginLeft: -10 }}><Icon name="back" size={20} /></Link>
            <h1>{t("routes.title")}</h1>
          </div>
        </header>

        {recording.active ? (
          <Link href="/routes/record" className="card row gap-12" style={{ color: "var(--text)", border: "1px solid var(--accent)" }}>
            <span style={{ color: "#FF6B6B" }}><Icon name="record" size={20} fill="currentColor" /></span>
            <span className="col flex1">
              <span style={{ fontWeight: 600 }}>{recording.paused ? t("routes.recordingPaused") : t("routes.recordingNow")}</span>
              <span className="tiny muted">{t("routes.tapToOpen")}</span>
            </span>
            <Icon name="chevron" size={16} />
          </Link>
        ) : (
          <div className="row gap-10 wrap">
            <Link href="/routes/record" className="btn btn-primary" style={{ flex: "1 1 100%" }}><Icon name="record" size={16} fill="currentColor" />{t("routes.record")}</Link>
            <Link href="/routes/plan" className="btn btn-ghost flex1"><Icon name="pin" size={16} />{t("plan.new")}</Link>
            <button className="btn btn-ghost flex1" disabled={busy} onClick={() => fileRef.current?.click()}><Icon name="upload" size={16} />{busy ? t("routes.reading") : t("routes.import")}</button>
            <input ref={fileRef} type="file" accept=".gpx,.kml,.geojson,.json,application/gpx+xml,application/vnd.google-earth.kml+xml" hidden onChange={importFile} />
          </div>
        )}
        <p className="tiny muted" style={{ margin: "-6px 0 0", lineHeight: 1.4 }}>{t("routes.importHint")}</p>

        <div className="badge-grid" style={{ gridTemplateColumns: "repeat(2, 1fr)" }}>
          {Object.keys(ROUTE_TYPES).map((k) => (
            <button key={k} className="card col gap-4" aria-pressed={type === k} onClick={() => setType(type === k ? "all" : k)}
              style={{ textAlign: "left", border: type === k ? `2px solid ${routeColor(k)}` : "2px solid transparent", color: "var(--text)" }}>
              <span style={{ color: routeColor(k) }}><Icon name={routeIcon(k)} size={20} /></span>
              <span className="num" style={{ fontSize: 22 }}>{dist(totals[k]?.km || 0)}</span>
              <span className="muted small">{t("routes.types." + k)} · {totals[k]?.n || 0}</span>
            </button>
          ))}
        </div>

        {list.length === 0 ? (
          <p className="empty">{t(data.routes.length ? "routes.noneOfType" : "routes.empty")}</p>
        ) : (
          <div className="list-card">
            {list.map((r) => (
              <Link key={r.id} href={`/route?id=${r.id}`} className="list-row" style={{ color: "var(--text)", minHeight: 62 }}>
                <span className="cat-icon" style={{ background: "#12233A", color: routeColor(r.type) }}><Icon name={routeIcon(r.type)} size={18} /></span>
                <span className="col flex1 min0">
                  <span className="ellipsis" style={{ fontWeight: 600 }}>{r.name || t("routes.untitled")}</span>
                  <span className="tiny muted">{[fmtDate(r.date), r.elevation_gain ? `↑ ${fmtNum(r.elevation_gain)} m` : "", fmtDuration(r.duration_s)].filter(Boolean).join(" · ")}</span>
                </span>
                <span className="num">{dist(r.distance_km || 0)}</span>
              </Link>
            ))}
          </div>
        )}
      </main>
      <BottomNav />
    </>
  );
}

const pick = (st) => ({ distance_km: st.distance_km, elevation_gain: st.elevation_gain, duration_s: st.duration_s });

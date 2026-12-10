"use client";
// Percorso a tappe: si ricrea un percorso già fatto (o da fare) mettendo fino a 10 punti,
// toccando la mappa o cercando un luogo. La linea segue le strade (o va dritta tra i punti).
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import MapView from "@/components/MapView";
import Icon from "@/components/Icon";
import { toast } from "@/components/Toast";
import { useI18n } from "@/lib/i18n";
import { put, uid, useData } from "@/lib/db";
import { useSettings } from "@/lib/settings";
import { reversePlace, searchPlaces } from "@/lib/geo";
import { MAX_WAYPOINTS, ROUTE_TYPES, bounds, routeColor, routeIcon, routeThrough, straightThrough } from "@/lib/routes";
import { localDay } from "@/lib/dates";

function Plan() {
  const { t, lang, fmtNum } = useI18n();
  const router = useRouter();
  const params = useSearchParams();
  const data = useData();
  const settings = useSettings();
  const mapRef = useRef(null);
  const editId = params.get("id");
  const editing = data.routes.find((r) => r.id === editId);
  const [type, setType] = useState("moto");
  const [wps, setWps] = useState([]); // [{ lng, lat, name }]
  const [follow, setFollow] = useState(true);
  const [line, setLine] = useState(null); // { points, distance_km }
  const [status, setStatus] = useState(""); // "" | "routing" | "fallback"
  const [q, setQ] = useState("");
  const [results, setResults] = useState([]);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ name: "", date: localDay(), trip_id: "", notes: "" });
  const loaded = useRef(false);
  const mi = settings.units === "mi";

  // modifica di un percorso a tappe già salvato
  useEffect(() => {
    if (loaded.current || !editing) return;
    loaded.current = true;
    setType(editing.type);
    setWps(editing.waypoints || []);
    setForm({ name: editing.name || "", date: editing.date || "", trip_id: editing.trip_id || "", notes: editing.notes || "" });
    if (editing.points?.length) setTimeout(() => mapRef.current?.fitBounds(bounds(editing.points), { padding: { top: 130, bottom: 330, left: 40, right: 40 } }), 500);
  }, [editing]);

  // linea tra le tappe: lungo le strade (OSRM) oppure dritta
  useEffect(() => {
    if (wps.length < 2) { setLine(null); setStatus(""); return; }
    if (!follow) { setLine(straightThrough(wps)); setStatus(""); return; }
    const ctrl = new AbortController();
    setStatus("routing");
    const id = setTimeout(async () => {
      try { setLine(await routeThrough(wps, type, ctrl.signal)); setStatus(""); }
      catch (e) { if (e.name === "AbortError") return; setLine(straightThrough(wps)); setStatus("fallback"); }
    }, 350);
    return () => { clearTimeout(id); ctrl.abort(); };
  }, [wps, type, follow]);

  // ricerca di un luogo da aggiungere come tappa
  useEffect(() => {
    const s = q.trim();
    if (s.length < 3) { setResults([]); return; }
    const ctrl = new AbortController();
    const id = setTimeout(async () => { try { setResults((await searchPlaces(s, lang, ctrl.signal)).slice(0, 5)); } catch {} }, 600);
    return () => { clearTimeout(id); ctrl.abort(); };
  }, [q, lang]);

  const add = async (w, fly = false) => {
    if (wps.length >= MAX_WAYPOINTS) { toast(t("plan.max", { n: MAX_WAYPOINTS })); return; }
    const idx = wps.length;
    setWps((cur) => [...cur, { lng: w.lng, lat: w.lat, name: w.name || "" }]);
    if (fly) mapRef.current?.flyTo({ center: [w.lng, w.lat], zoom: Math.max(mapRef.current?.getMap()?.getZoom() || 8, 9) });
    if (!w.name) {
      // nome del punto toccato (Nominatim), senza bloccare
      try { const r = await reversePlace(w.lat, w.lng, lang); if (r) setWps((cur) => cur.map((x, i) => (i === idx && !x.name ? { ...x, name: r.city || r.name } : x))); } catch {}
    }
  };
  const removeAt = (i) => setWps((cur) => cur.filter((_, k) => k !== i));
  const moveUp = (i) => setWps((cur) => { if (i === 0) return cur; const n = [...cur]; [n[i - 1], n[i]] = [n[i], n[i - 1]]; return n; });

  const save = async () => {
    if (!line) return;
    const rec = await put("routes", {
      ...(editing || {}),
      id: editing?.id || uid(),
      name: form.name.trim().slice(0, 120) || t("routes.untitled"),
      type, date: form.date || null, trip_id: form.trip_id || null, notes: (form.notes || "").slice(0, 2000),
      points: line.points, distance_km: line.distance_km, elevation_gain: null, duration_s: null,
      waypoints: wps.map((w) => ({ lng: Math.round(w.lng * 1e6) / 1e6, lat: Math.round(w.lat * 1e6) / 1e6, name: (w.name || "").slice(0, 80) })),
      source: "plan", created_at: editing?.created_at || new Date().toISOString(),
    });
    router.replace(`/route?id=${rec.id}`);
  };

  const openSave = () => {
    if (!form.name) setForm((f) => ({ ...f, name: wps.length ? `${wps[0].name || t("plan.point", { n: 1 })} → ${wps[wps.length - 1].name || t("plan.point", { n: wps.length })}` : "" }));
    setSaving(true);
  };

  const tracks = line ? [{ id: "plan", type, points: line.points }] : [];
  const dist = line ? `${fmtNum(mi ? line.distance_km * 0.621371 : line.distance_km, 1)} ${mi ? "mi" : "km"}` : "–";
  const initial = useMemo(() => ({ center: [16.5, 41.1], zoom: 6 }), []);

  return (
    <main className="map-screen" style={{ bottom: 0 }}>
      <MapView ref={mapRef} tracks={tracks} waypoints={wps} initial={initial} onPick={(p) => add(p)} ariaLabel={t("plan.title")} />

      <div className="map-overlay-top">
        <div className="col gap-8" style={{ maxWidth: 560, width: "100%", margin: "0 auto", position: "relative" }}>
          <div className="row gap-10">
            <Link href={editing ? `/route?id=${editing.id}` : "/routes"} className="icon-btn boxed" aria-label={t("routes.title")} style={{ color: "var(--text)" }}><Icon name="back" size={20} /></Link>
            <label className="searchbox flex1">
              <Icon name="search" size={16} />
              <span className="sr-only">{t("plan.search")}</span>
              <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("plan.search")} />
            </label>
          </div>
          {results.length > 0 && (
            <div className="results">
              {results.map((r, i) => (
                <button key={i} className="result" onClick={() => { add({ lng: r.lng, lat: r.lat, name: r.name || r.city }, true); setQ(""); setResults([]); }}>
                  <Icon name="pin" size={16} />
                  <span className="col min0"><span className="ellipsis" style={{ fontWeight: 600 }}>{r.name}</span><span className="tiny muted ellipsis">{[r.city, r.country].filter(Boolean).join(", ")}</span></span>
                </button>
              ))}
            </div>
          )}
          {wps.length === 0 && !results.length && <p className="hint" style={{ margin: 0, background: "rgba(14,23,38,.85)", borderRadius: 10, padding: "6px 10px" }}>{t("plan.hint", { n: MAX_WAYPOINTS })}</p>}
        </div>
      </div>

      <div className="map-overlay-bottom">
        <div className="sheet" style={{ gap: 12 }}>
          <div className="chips" role="group" aria-label={t("routes.type")}>
            {Object.keys(ROUTE_TYPES).map((k) => (
              <button key={k} className="chip" aria-pressed={type === k} onClick={() => setType(k)}>
                <span style={{ color: type === k ? "inherit" : routeColor(k), display: "flex" }}><Icon name={routeIcon(k)} size={16} /></span>{t("routes.types." + k)}
              </button>
            ))}
          </div>

          {wps.length > 0 && (
            <ol className="col gap-4" style={{ listStyle: "none", margin: 0, padding: 0, maxHeight: 150, overflowY: "auto" }}>
              {wps.map((w, i) => (
                <li key={i} className="row gap-8 small">
                  <span className="num" style={{ width: 24, height: 24, borderRadius: 12, background: "var(--text)", color: "var(--bg)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12, flex: "none" }}>{i + 1}</span>
                  <span className="flex1 ellipsis">{w.name || `${w.lat.toFixed(4)}, ${w.lng.toFixed(4)}`}</span>
                  {i > 0 && <button className="icon-btn" style={{ width: 32, height: 32 }} aria-label={t("plan.moveUp")} onClick={() => moveUp(i)}><Icon name="back" size={14} style={{ transform: "rotate(90deg)" }} /></button>}
                  <button className="icon-btn" style={{ width: 32, height: 32, color: "var(--text-2)" }} aria-label={t("plan.remove")} onClick={() => removeAt(i)}><Icon name="close" size={14} /></button>
                </li>
              ))}
            </ol>
          )}

          <div className="row between small">
            <label className="row gap-8">
              <button role="switch" aria-checked={follow} aria-label={t("plan.followRoads")} className="switch" onClick={() => setFollow(!follow)} />
              {t("plan.followRoads")}
            </label>
            <span className="muted">{wps.length}/{MAX_WAYPOINTS} · <span className="num" style={{ color: "var(--text)" }}>{status === "routing" ? "…" : dist}</span></span>
          </div>
          {status === "fallback" && <span className="tiny" style={{ color: "var(--danger)" }}>{t("plan.routingFailed")}</span>}

          <div className="row gap-10">
            <button className="btn btn-ghost flex1" disabled={!wps.length} onClick={() => setWps((cur) => cur.slice(0, -1))}>{t("plan.undo")}</button>
            <button className="btn btn-primary flex1" disabled={wps.length < 2 || !line || status === "routing"} onClick={openSave}>{t("routes.save")}</button>
          </div>
        </div>
      </div>

      {saving && (
        <div className="dialog-backdrop" onClick={(e) => e.target === e.currentTarget && setSaving(false)}>
          <div className="dialog" role="dialog" aria-label={t("routes.saveTitle")}>
            <h2>{t("routes.saveTitle")}</h2>
            <p className="small muted" style={{ margin: 0 }}>{dist} · {t("routes.types." + type)} · {t("plan.points", { n: wps.length })}</p>
            <label className="field"><span className="label">{t("routes.name")}</span><input className="input" autoFocus maxLength={120} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
            <label className="field"><span className="label">{t("routes.date")}</span><input className="input" type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></label>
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
              <button className="btn btn-ghost flex1" onClick={() => setSaving(false)}>{t("visit.cancel")}</button>
              <button className="btn btn-primary flex1" onClick={save}>{t("routes.save")}</button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

export default function Page() {
  return <Suspense><Plan /></Suspense>;
}

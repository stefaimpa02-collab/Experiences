"use client";
// Import facile: foto della galleria, Polarsteps, Google Maps. Si legge tutto nel browser, poi si sceglie cosa tenere.
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Icon from "@/components/Icon";
import { toast } from "@/components/Toast";
import { useI18n } from "@/lib/i18n";
import { useData } from "@/lib/db";
import { useSettings } from "@/lib/settings";
import { loadCountries } from "@/lib/geo";
import { ROUTE_TYPES } from "@/lib/routes";
import { badgeLabel, syncBadges } from "@/lib/stats";
import { alreadyIn, clusterPhotos, commitPlaces, commitPolarsteps, nameFor, readGoogle, readPhotos, readPolarsteps, sleep } from "@/lib/importers";

const flag = (cc) => (cc && cc.length === 2 ? cc.toUpperCase().replace(/./g, (c) => String.fromCodePoint(127397 + c.charCodeAt(0))) : "");
const MAX_NAMES = 150; // nomi cercati automaticamente (Nominatim: uno al secondo)

function Thumb({ file }) {
  const [url, setUrl] = useState(null);
  useEffect(() => { if (!file) return; const u = URL.createObjectURL(file); setUrl(u); return () => URL.revokeObjectURL(u); }, [file]);
  return <span style={{ width: 44, height: 44, borderRadius: 10, overflow: "hidden", flex: "none", background: "var(--surface-2, var(--surface))" }}>
    {url && <img src={url} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} onError={(e) => { e.currentTarget.style.display = "none"; }} />}
  </span>;
}

export default function ImportPage() {
  const { t, lang, fmtDate, fmtNum } = useI18n();
  const data = useData();
  const tn = (key, n, params = {}) => t(n === 1 ? `import.${key}1` : `import.${key}`, { n, ...params });
  const router = useRouter();
  const settings = useSettings();
  const photoRef = useRef(null), psRef = useRef(null), gRef = useRef(null);
  const [source, setSource] = useState(null); // photos | polarsteps | google
  const [busy, setBusy] = useState("");
  const [items, setItems] = useState([]);
  const [sel, setSel] = useState({});
  const [info, setInfo] = useState({});
  const [naming, setNaming] = useState(null); // { done, total }
  const [wish, setWish] = useState(false);
  const [tripName, setTripName] = useState("");
  const [attach, setAttach] = useState(true);
  const [trips, setTrips] = useState([]);
  const [routeType, setRouteType] = useState("moto");
  const [withTrack, setWithTrack] = useState(true);
  const [saving, setSaving] = useState(false);
  const stop = useRef(false);
  useEffect(() => () => { stop.current = true; }, []);

  const reset = () => { stop.current = true; setSource(null); setItems([]); setTrips([]); setSel({}); setInfo({}); setNaming(null); setBusy(""); setTripName(""); };

  // nomi mancanti, uno al secondo, mentre si guarda l'elenco
  const fillNames = async (list) => {
    stop.current = false;
    const todo = list.filter((i) => i.needsName).slice(0, MAX_NAMES);
    if (!todo.length) return;
    setNaming({ done: 0, total: todo.length });
    for (let k = 0; k < todo.length; k++) {
      if (stop.current) return;
      const r = await nameFor(todo[k], lang);
      if (r) setItems((cur) => cur.map((i) => (i.key === todo[k].key ? { ...i, ...r, name: i.edited ? i.name : r.name || i.name, needsName: false } : i)));
      setNaming({ done: k + 1, total: todo.length });
      await sleep(1100);
    }
    setNaming(null);
  };

  const start = (src, list, extra = {}) => {
    setSource(src);
    setItems(list);
    setInfo(extra);
    setSel(Object.fromEntries(list.map((i) => [i.key, !alreadyIn(data.places, i) || src === "photos"])));
    fillNames(list);
  };

  const onPhotos = async (files) => {
    if (!files.length) return;
    setSource("photos");
    setBusy(t("import.readingPhotos", { done: 0, total: files.length }));
    const { photos, missing } = await readPhotos(files, (d, n) => setBusy(t("import.readingPhotos", { done: d, total: n })));
    setBusy("");
    start("photos", clusterPhotos(photos), { missing, total: files.length });
  };

  const onPolarsteps = async (files) => {
    if (!files.length) return;
    setSource("polarsteps");
    setBusy(t("import.reading"));
    try {
      const list = await readPolarsteps(files);
      setTrips(list);
      setSel(Object.fromEntries(list.map((tr) => [tr.key, !data.trips.some((x) => x.name === tr.name && x.start_date === tr.start_date)])));
    } catch (e) { console.error(e); setInfo({ error: true }); }
    setBusy("");
  };

  const onGoogle = async (files) => {
    if (!files.length) return;
    setSource("google");
    setBusy(t("import.reading"));
    const { kind, items: list } = await readGoogle(files);
    setBusy("");
    setWish(kind === "saved");
    start("google", list, { kind });
  };

  const chosen = items.filter((i) => sel[i.key]);
  const chosenTrips = trips.filter((tr) => sel[tr.key]);

  const finish = async (msg, href) => {
    const fresh = await syncBadges(await loadCountries());
    if (settings.badgeNotifications) fresh.forEach((k) => toast(t("badges.unlockedToast", { name: badgeLabel(k, t) }), "badge"));
    toast(msg);
    router.push(href);
  };

  const doImport = async () => {
    setSaving(true);
    stop.current = true;
    try {
      if (source === "polarsteps") {
        let last = null, n = 0;
        for (const tr of chosenTrips) { last = await commitPolarsteps(tr, { data, routeType, withTrack }); n++; }
        await finish(tn("doneTrips", n), n === 1 && last ? `/trip?id=${last.id}` : "/trips");
      } else {
        const r = await commitPlaces(chosen, { data, wish, tripName, attach: source === "photos" && attach, source });
        await finish(wish ? tn("doneWish", r.places) : tn("donePlaces", r.visits), wish ? "/goals" : r.trip_id ? `/trip?id=${r.trip_id}` : "/");
      }
    } catch (e) { console.error(e); toast(String(e.message || e)); setSaving(false); }
  };

  const allOn = source === "polarsteps" ? chosenTrips.length === trips.length : chosen.length === items.length;
  const toggleAll = () => setSel(Object.fromEntries((source === "polarsteps" ? trips : items).map((i) => [i.key, !allOn])));
  const count = source === "polarsteps" ? chosenTrips.length : chosen.length;
  const empty = !busy && source && (source === "polarsteps" ? trips.length === 0 : items.length === 0);

  const SOURCES = [
    { key: "photos", icon: "camera", ref: photoRef },
    { key: "polarsteps", icon: "suitcase", ref: psRef },
    { key: "google", icon: "pin", ref: gRef },
  ];

  return (
    <main className="screen no-nav" style={{ paddingBottom: source && !busy && !empty ? 96 : undefined }}>
      <header className="topbar">
        {source
          ? <button className="icon-btn" aria-label={t("place.back")} onClick={reset}><Icon name="back" /></button>
          : <Link href="/settings" className="icon-btn" aria-label={t("place.back")} style={{ color: "var(--text)" }}><Icon name="back" /></Link>}
        <h1>{source ? t(`import.${source}`) : t("import.title")}</h1>
      </header>

      <input ref={photoRef} type="file" accept="image/*" multiple hidden onChange={(e) => { onPhotos([...e.target.files]); e.target.value = ""; }} />
      <input ref={psRef} type="file" accept=".zip,.json,application/zip,application/json" multiple hidden onChange={(e) => { onPolarsteps([...e.target.files]); e.target.value = ""; }} />
      <input ref={gRef} type="file" accept=".json,.geojson,application/json,application/geo+json" multiple hidden onChange={(e) => { onGoogle([...e.target.files]); e.target.value = ""; }} />

      {!source && (
        <>
          <p className="muted small" style={{ margin: 0 }}>{t("import.intro")}</p>
          {SOURCES.map((s) => (
            <div key={s.key} className="card col gap-10">
              <div className="row gap-12">
                <span className="icon-btn" style={{ background: "var(--accent)", color: "var(--accent-ink)", flex: "none" }}><Icon name={s.icon} size={18} /></span>
                <span className="col flex1 min0"><span style={{ fontWeight: 600 }}>{t(`import.${s.key}`)}</span><span className="tiny muted" style={{ lineHeight: 1.4 }}>{t(`import.${s.key}Hint`)}</span></span>
              </div>
              <p className="tiny muted" style={{ margin: 0, lineHeight: 1.45 }}>{t(`import.${s.key}How`)}</p>
              <button className="btn btn-ghost" onClick={() => s.ref.current?.click()}><Icon name="upload" size={16} />{t(`import.${s.key}Pick`)}</button>
            </div>
          ))}
          <p className="tiny muted" style={{ margin: 0, lineHeight: 1.4 }}>{t("import.privacy")}</p>
          <p className="tiny muted" style={{ margin: 0, lineHeight: 1.4 }}>{t("import.gpxNote")} <Link href="/routes" className="link-btn">{t("import.gpxLink")}</Link></p>
        </>
      )}

      {busy && <p className="muted small" style={{ margin: 0 }}>{busy}</p>}

      {empty && (
        <div className="col gap-10">
          <p className="empty">{info.error ? t("import.errorFile") : source === "photos" ? t("import.noGps", { n: info.total || 0 }) : t(`import.none_${source}`)}</p>
          <button className="btn btn-ghost" onClick={reset}>{t("import.again")}</button>
        </div>
      )}

      {source && source !== "polarsteps" && items.length > 0 && !busy && (
        <>
          <p className="small" style={{ margin: 0 }}>
            {tn("found", items.length)}
            {source === "photos" && info.missing > 0 && <span className="muted">{" · "}{tn("missing", info.missing)}</span>}
          </p>
          {source === "google" && (
            <div className="segmented" role="group">
              <button className="flex1" aria-pressed={!wish} onClick={() => setWish(false)}>{t("import.asVisited")}</button>
              <button className="flex1" aria-pressed={wish} onClick={() => setWish(true)}>{t("import.asWish")}</button>
            </div>
          )}
          {!wish && (
            <label className="field"><span className="label">{t("import.tripName")}</span>
              <input className="input" value={tripName} placeholder={t("import.tripNamePh")} onChange={(e) => setTripName(e.target.value)} /></label>
          )}
          {source === "photos" && (
            <div className="row gap-10" style={{ alignItems: "center" }}>
              <span className="flex1 small">{t("import.attach")}</span>
              <button className="switch" role="switch" aria-checked={attach} aria-label={t("import.attach")} onClick={() => setAttach(!attach)} />
            </div>
          )}
          <div className="row" style={{ alignItems: "center" }}>
            <span className="tiny muted flex1">{naming ? t("import.naming", { done: naming.done, total: naming.total }) : t("import.editHint")}</span>
            <button className="link-btn small" onClick={toggleAll}>{allOn ? t("import.none") : t("import.all")}</button>
          </div>
          <div className="list-card">
            {items.map((i) => {
              const known = alreadyIn(data.places, i);
              return (
                <div key={i.key} className="list-row gap-10" style={{ alignItems: "center", opacity: sel[i.key] ? 1 : 0.55 }}>
                  <input type="checkbox" checked={!!sel[i.key]} aria-label={i.name} onChange={(e) => setSel({ ...sel, [i.key]: e.target.checked })} style={{ width: 20, height: 20, accentColor: "var(--accent)", flex: "none" }} />
                  {source === "photos" && <Thumb file={i.files[0]} />}
                  <span className="col flex1 min0 gap-4">
                    <input className="input" style={{ height: 34, fontSize: 14 }} value={i.name} placeholder={i.needsName ? t("import.searchingName") : t("import.namePh")}
                      onChange={(e) => setItems(items.map((x) => (x.key === i.key ? { ...x, name: e.target.value, edited: true } : x)))} />
                    <span className="tiny muted" style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                      {[i.date && fmtDate(i.date), [flag(i.country_code), i.city && i.city !== i.name ? i.city : ""].filter(Boolean).join(" "),
                        source === "photos" ? tn("photosN", i.files.length) : i.times > 1 ? t("import.timesN", { n: i.times }) : "",
                        known ? t("import.known") : ""].filter(Boolean).join(" · ")}
                    </span>
                  </span>
                </div>
              );
            })}
          </div>
        </>
      )}

      {source === "polarsteps" && trips.length > 0 && !busy && (
        <>
          <p className="small" style={{ margin: 0 }}>{tn("tripsFound", trips.length)}</p>
          <div className="row" style={{ alignItems: "center" }}>
            <span className="tiny muted flex1">{t("import.psHint")}</span>
            <button className="link-btn small" onClick={toggleAll}>{allOn ? t("import.none") : t("import.all")}</button>
          </div>
          <div className="list-card">
            {trips.map((tr) => (
              <label key={tr.key} className="list-row gap-10" style={{ alignItems: "center", opacity: sel[tr.key] ? 1 : 0.55 }}>
                <input type="checkbox" checked={!!sel[tr.key]} onChange={(e) => setSel({ ...sel, [tr.key]: e.target.checked })} style={{ width: 20, height: 20, accentColor: "var(--accent)", flex: "none" }} />
                <span className="col flex1 min0">
                  <span style={{ fontWeight: 600 }}>{tr.name}</span>
                  <span className="tiny muted">{[tr.start_date && fmtDate(tr.start_date), tn("stepsN", tr.steps.length), tr.km > 0 ? `${fmtNum(Math.round(tr.km))} km GPS` : "",
                    data.trips.some((x) => x.name === tr.name && x.start_date === tr.start_date) ? t("import.known") : ""].filter(Boolean).join(" · ")}</span>
                </span>
              </label>
            ))}
          </div>
          {trips.some((tr) => tr.segments.length) && (
            <div className="card col gap-10">
              <div className="row gap-10" style={{ alignItems: "center" }}>
                <span className="col flex1"><span className="small">{t("import.withTrack")}</span><span className="tiny muted" style={{ lineHeight: 1.4 }}>{t("import.withTrackNote")}</span></span>
                <button className="switch" role="switch" aria-checked={withTrack} aria-label={t("import.withTrack")} onClick={() => setWithTrack(!withTrack)} />
              </div>
              {withTrack && (
                <div className="segmented" role="group">
                  {Object.keys(ROUTE_TYPES).map((k) => <button key={k} className="flex1" aria-pressed={routeType === k} onClick={() => setRouteType(k)}>{t(`routes.types.${k}`)}</button>)}
                </div>
              )}
            </div>
          )}
        </>
      )}

      {source && !busy && !empty && (
        <div style={{ position: "fixed", left: 0, right: 0, bottom: 0, padding: "12px 16px calc(12px + env(safe-area-inset-bottom))", background: "var(--bg)", borderTop: "1px solid var(--border)", zIndex: 20 }}>
          <div className="row gap-8" style={{ maxWidth: 560, margin: "0 auto" }}>
            <button className="btn btn-ghost" onClick={reset}>{t("import.cancel")}</button>
            <button className="btn btn-primary flex1" disabled={!count || saving} onClick={doImport}>{saving ? t("import.saving") : source === "polarsteps" ? tn("importTrips", count) : wish ? tn("importWish", count) : tn("importN", count)}</button>
          </div>
        </div>
      )}
    </main>
  );
}

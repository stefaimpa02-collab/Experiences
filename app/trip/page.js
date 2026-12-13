"use client";
// Viaggio a tappe: partenza, voli/treni/auto/navi, arrivo, città, musei, ristoranti…
// Ogni tappa ha luogo, data e ora; si vede come cronologia e sul globo con le tratte.
import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import Icon from "@/components/Icon";
import { CopyShareButton } from "@/components/CopyShare";
import MapView from "@/components/MapView";
import { toast } from "@/components/Toast";
import { placeName, useI18n } from "@/lib/i18n";
import { deleteTrip, deleteVisit, put, uid, now, useData } from "@/lib/db";
import { loadCountries, searchPlaces } from "@/lib/geo";
import { catColor, catIcon, catLabel, guessCategory } from "@/lib/categories";
import { badgeLabel, syncBadges } from "@/lib/stats";
import { useSettings } from "@/lib/settings";
import { localDay } from "@/lib/dates";
import { STEP_TYPES, sortSteps, stepColor, stepType, tripLegs } from "@/lib/itinerary";

function fromResult(r) {
  return {
    name_en: r.name || r.display?.split(",")[0] || "",
    lat: r.lat, lng: r.lng, city: r.city, country: r.country, country_code: r.country_code,
    address: r.address, external_id: r.external_id, category: guessCategory(r),
  };
}

// nuovo viaggio: nome e date
function NewTrip() {
  const { t } = useI18n();
  const router = useRouter();
  const [form, setForm] = useState({ name: "", start_date: localDay(), end_date: "" });
  const create = async () => {
    if (!form.name.trim()) return;
    const id = uid();
    await put("trips", { id, name: form.name.trim(), start_date: form.start_date || null, end_date: form.end_date || form.start_date || null, gpx_url: null });
    router.replace(`/trip?id=${id}&step=1`);
  };
  return (
    <main className="screen no-nav">
      <header className="topbar">
        <button className="icon-btn" aria-label={t("visit.close")} onClick={() => router.back()}><Icon name="close" /></button>
        <h1 style={{ fontSize: 20 }}>{t("itinerary.newTrip")}</h1>
      </header>
      <p className="muted small" style={{ margin: 0 }}>{t("itinerary.intro")}</p>
      <label className="field"><span className="label">{t("trips.name")}</span><input className="input" autoFocus value={form.name} placeholder={t("itinerary.namePh")} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
      <div className="row gap-10">
        <label className="field flex1"><span className="label">{t("trips.start")}</span><input className="input" type="date" value={form.start_date} onChange={(e) => setForm({ ...form, start_date: e.target.value })} /></label>
        <label className="field flex1"><span className="label">{t("trips.end")}</span><input className="input" type="date" value={form.end_date} min={form.start_date} onChange={(e) => setForm({ ...form, end_date: e.target.value })} /></label>
      </div>
      <button className="btn btn-primary" disabled={!form.name.trim()} onClick={create}><Icon name="suitcase" size={18} />{t("itinerary.createAndAdd")}</button>
    </main>
  );
}

// editor di una tappa
function StepEditor({ trip, steps, onClose, edit = null }) {
  const { t, lang } = useI18n();
  const data = useData();
  const settings = useSettings();
  const last = steps[steps.length - 1];
  // edit = tappa (visita) da modificare; senza: nuova tappa
  const [type, setType] = useState(edit ? edit.details?.step || null : steps.length === 0 ? "depart" : "city");
  const [place, setPlace] = useState(edit ? data.places.find((p) => p.id === edit.place_id) || null : null);
  const [q, setQ] = useState("");
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [date, setDate] = useState(edit?.visited_on || last?.visited_on || trip.start_date || localDay());
  const [time, setTime] = useState(edit?.details?.time || "");
  const [note, setNote] = useState(edit?.notes || "");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (q.trim().length < 2) { setResults([]); return; }
    const ctrl = new AbortController();
    const h = setTimeout(async () => {
      setSearching(true);
      try { setResults(await searchPlaces(q.trim(), lang, ctrl.signal)); } catch { /* annullata */ }
      setSearching(false);
    }, 350);
    return () => { clearTimeout(h); ctrl.abort(); };
  }, [q, lang]);

  const own = q.trim().length >= 2 ? data.places.filter((p) => placeName(p, lang).toLowerCase().includes(q.trim().toLowerCase())).slice(0, 4) : [];
  const transport = type ? stepType(type).transport : false;

  const save = async () => {
    if (!place) return;
    const day = date || localDay(); // campo data svuotato: oggi (nel database la data è obbligatoria)
    setSaving(true);
    const st = type ? stepType(type) : {};
    let saved = place.id ? data.places.find((p) => p.id === place.id) : place.external_id ? data.places.find((p) => p.external_id === place.external_id) : null;
    const record = saved || { id: uid(), created_at: now(), details: {}, wish: false, ...place, category: st.cat || place.category || "other" };
    if (!saved) await put("places", record);
    if (edit) {
      // modifica: tiene voto, foto e altri dettagli; cambia tipo, luogo, data, ora e nota
      const { step: _s, time: _t, ...rest } = edit.details || {};
      await put("visits", { ...edit, place_id: record.id, visited_on: day, notes: note.trim(), details: { ...rest, ...(type ? { step: type } : {}), ...(time ? { time } : {}) } });
    } else {
      const order = steps.reduce((m, s) => Math.max(m, s.details?.order || 0), 0) + 1;
      await put("visits", {
        id: uid(), place_id: record.id, trip_id: trip.id, visited_on: day, rating: null, notes: note.trim(), price: null, with_whom: "",
        details: { step: type, ...(time ? { time } : {}), order }, created_at: now(),
      });
    }
    // il viaggio copre le date di tutte le tappe
    const start = !trip.start_date || day < trip.start_date ? day : trip.start_date;
    const end = !trip.end_date || day > trip.end_date ? day : trip.end_date;
    if (start !== trip.start_date || end !== trip.end_date) await put("trips", { ...trip, start_date: start, end_date: end });
    const fresh = await syncBadges(await loadCountries());
    if (settings.badgeNotifications) fresh.forEach((k) => toast(t("badges.unlockedToast", { name: badgeLabel(k, t) }), "badge"));
    toast(edit ? t("itinerary.updated") : t("itinerary.added"));
    onClose();
  };

  return (
    <div className="dialog-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="dialog col gap-12" role="dialog" aria-label={edit ? t("itinerary.editStep") : t("itinerary.addStep")} style={{ maxHeight: "88dvh", overflowY: "auto" }}>
        <h2>{edit ? t("itinerary.editStep") : t("itinerary.addStep")}</h2>
        <fieldset>
          <legend className="label">{t("itinerary.stepType")}</legend>
          <div className="chips wrap">
            {STEP_TYPES.map((s) => (
              <button key={s.key} type="button" className="chip" aria-pressed={type === s.key} onClick={() => setType(s.key)}>
                <Icon name={s.icon} size={14} />{t("itinerary.types." + s.key)}
              </button>
            ))}
          </div>
        </fieldset>

        <div className="field">
          <span className="label">{transport ? t("itinerary.to") : t("visit.place")}</span>
          {place ? (
            <div className="row gap-10" style={{ padding: "10px 12px", borderRadius: 14, background: "var(--surface)", border: "1px solid var(--accent)" }}>
              <span style={{ color: stepColor(type) }}><Icon name={stepType(type).icon} size={18} /></span>
              <span className="flex1 min0 ellipsis" style={{ fontWeight: 600 }}>{placeName(place, lang) || place.name_en}</span>
              <span className="muted tiny">{place.city}</span>
              <button className="icon-btn" style={{ width: 36, height: 36, minWidth: 36, minHeight: 36 }} aria-label={t("visit.cancel")} onClick={() => setPlace(null)}><Icon name="close" size={16} /></button>
            </div>
          ) : (
            <>
              <label className="searchbox">
                <Icon name="search" size={18} />
                <span className="sr-only">{t("visit.placeSearch")}</span>
                <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={transport ? t("itinerary.toPh") : t("visit.placeSearch")} />
              </label>
              {(own.length > 0 || results.length > 0 || searching) && (
                <div className="results">
                  {own.map((p) => (
                    <button key={p.id} className="result" onClick={() => setPlace(p)}>
                      <span className="col min0 flex1"><span className="ellipsis" style={{ fontWeight: 600 }}>{placeName(p, lang)}</span><span className="muted tiny">{t("visit.yourPlace")}</span></span>
                    </button>
                  ))}
                  {results.map((r, i) => (
                    <button key={r.external_id || i} className="result" onClick={() => setPlace(fromResult(r))}>
                      <span className="col min0 flex1"><span className="ellipsis" style={{ fontWeight: 600 }}>{r.name || r.display}</span><span className="muted tiny clamp2">{r.display?.startsWith((r.name || "") + ", ") ? r.display.slice(r.name.length + 2) : r.display}</span></span>
                    </button>
                  ))}
                  {searching && <div className="result muted small">{t("visit.searching")}</div>}
                </div>
              )}
            </>
          )}
        </div>

        <div className="row gap-10">
          <label className="field flex1"><span className="label">{t("visit.date")}</span><input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label>
          <label className="field" style={{ width: 120 }}><span className="label">{t("itinerary.time")}</span><input className="input" type="time" value={time} onChange={(e) => setTime(e.target.value)} /></label>
        </div>
        <span className={"tag " + ((date || localDay()) > localDay() ? "planned" : "past")} style={{ alignSelf: "flex-start" }}>{(date || localDay()) > localDay() ? t("visit.planned") : t("visit.pastLabel")}</span>
        <label className="field"><span className="label">{t("itinerary.note")}</span><input className="input" value={note} placeholder={transport ? t("itinerary.notePhTransport") : t("itinerary.notePh")} onChange={(e) => setNote(e.target.value)} /></label>

        <div className="row gap-10">
          <button className="btn btn-ghost flex1" onClick={onClose}>{t("visit.cancel")}</button>
          <button className="btn btn-primary flex1" disabled={!place || saving} onClick={save}>{t("itinerary.saveStep")}</button>
        </div>
      </div>
    </div>
  );
}

function TripView({ id }) {
  const { t, lang, fmtDate, fmtNum } = useI18n();
  const router = useRouter();
  const params = useSearchParams();
  const data = useData();
  const [adding, setAdding] = useState(params.get("step") === "1");
  const [editing, setEditing] = useState(null); // tappa da modificare
  const [editTrip, setEditTrip] = useState(null); // { name, start_date, end_date }
  const trip = data.trips.find((x) => x.id === id);
  const placeMap = useMemo(() => new Map(data.places.map((p) => [p.id, p])), [data.places]);
  const visits = useMemo(() => data.visits.filter((v) => v.trip_id === id), [data.visits, id]);
  const steps = useMemo(() => sortSteps(visits), [visits]);
  const legs = useMemo(() => tripLegs({ places: data.places, visits }), [data.places, visits]);
  const points = useMemo(() => [...new Set(steps.map((s) => s.place_id))].map((pid) => placeMap.get(pid)).filter(Boolean), [steps, placeMap]);
  const km = legs.reduce((a, [p, q]) => a + haversine(p, q), 0);

  if (!data.ready) return <main className="screen no-nav" />;
  if (!trip) return (
    <main className="screen no-nav">
      <header className="topbar"><button className="icon-btn" aria-label={t("settings.back")} onClick={() => router.back()}><Icon name="back" /></button></header>
      <p className="empty">{t("itinerary.notFound")}</p>
    </main>
  );

  // cronologia raggruppata per giorno
  const days = [];
  for (const s of steps) {
    const d = days[days.length - 1];
    if (d && d.day === s.visited_on) d.items.push(s); else days.push({ day: s.visited_on, items: [s] });
  }
  const first = points[0];
  // viaggio a cavallo di due anni: nei titoli dei giorni serve anche l'anno
  const multiYear = days.length > 1 && days[0].day.slice(0, 4) !== days[days.length - 1].day.slice(0, 4);

  return (
    <main className="screen no-nav">
      <header className="topbar">
        <button className="icon-btn" aria-label={t("settings.back")} onClick={() => router.back()}><Icon name="back" /></button>
        <div className="col min0 flex1">
          <h1 className="ellipsis" style={{ fontSize: 22 }}>{trip.name}</h1>
          <span className="muted small">{trip.start_date && fmtDate(trip.start_date)}{trip.end_date && trip.end_date !== trip.start_date ? ` – ${fmtDate(trip.end_date)}` : ""}</span>
        </div>
        <button className="icon-btn" aria-label={t("itinerary.editTrip")} style={{ color: "var(--text)" }} onClick={() => setEditTrip({ name: trip.name, start_date: trip.start_date || "", end_date: trip.end_date || "" })}><Icon name="edit" size={18} /></button>
        <button className="icon-btn" aria-label={t("trips.delete")} style={{ color: "var(--text-2)" }} onClick={async () => { if (confirm(t("trips.confirmDelete"))) { await deleteTrip(trip.id); router.replace("/trips"); } }}><Icon name="trash" size={18} /></button>
      </header>

      {points.length > 0 && (
        <div style={{ position: "relative", height: 260, margin: "0 -20px", borderTop: "1px solid var(--border)", borderBottom: "1px solid var(--border)" }}>
          <MapView key={points.length} points={points} routes={legs} initial={{ center: [first.lng, first.lat], zoom: points.length > 1 ? 2.2 : 4 }} onSelect={(p) => router.push(`/place?id=${p.id}`)} ariaLabel={t("itinerary.mapLabel")} />
        </div>
      )}

      <div className="row gap-8 wrap">
        <span className="tag">{steps.length === 1 ? t("itinerary.stepsOne") : t("itinerary.stepsN", { n: steps.length })}</span>
        {km > 0 && <span className="tag">{fmtNum(km)} km</span>}
        {trip.shared_by && <span className="tag"><Icon name="heart" size={13} /> {t("copy.doneWith", { name: trip.shared_by })}</span>}
      </div>
      {steps.length > 0 && <CopyShareButton kind="trip" id={trip.id} />}

      {steps.length === 0 && <p className="empty">{t("itinerary.empty")}</p>}

      <ol className="timeline">
        {days.map((d) => (
          <li key={d.day} className="tl-day">
            <span className="section-label">{fmtDate(d.day, { weekday: "short", day: "numeric", month: "long", ...(multiYear ? { year: "numeric" } : {}) })}</span>
            <ol>
              {d.items.map((s) => {
                const p = placeMap.get(s.place_id);
                // tappa dell'itinerario, oppure esperienza normale aggiunta al viaggio
                const step = s.details?.step;
                const st = step ? stepType(step) : { icon: catIcon(p?.category), transport: false };
                const col = step ? stepColor(step) : catColor(p?.category);
                const label = step ? t("itinerary.types." + step) : catLabel(p?.category || "other", t);
                return (
                  <li key={s.id} className="tl-step">
                    <span className="tl-dot" style={{ color: col, borderColor: col }}><Icon name={st.icon} size={16} /></span>
                    <Link href={p ? `/place?id=${p.id}` : "#"} className="col flex1 min0" style={{ color: "var(--text)" }}>
                      <span className="tiny" style={{ color: col, fontWeight: 600 }}>{label}{s.details?.time ? ` · ${s.details.time}` : ""}{s.visited_on > localDay() ? ` · ${t("visit.planned")}` : ""}</span>
                      <span className="ellipsis" style={{ fontWeight: 600 }}>{st.transport ? "→ " : ""}{p ? placeName(p, lang) : "?"}</span>
                      {(s.notes || p?.city) && <span className="muted tiny ellipsis">{[s.notes, p?.city].filter(Boolean).join(" · ")}</span>}
                    </Link>
                    <button className="icon-btn" aria-label={t("itinerary.editStep")} style={{ color: "var(--text-2)" }} onClick={() => setEditing(s)}><Icon name="edit" size={16} /></button>
                    <button className="icon-btn" aria-label={t("itinerary.deleteStep")} style={{ color: "var(--text-2)" }} onClick={() => confirm(t("itinerary.confirmDelete")) && deleteVisit(s.id)}><Icon name="trash" size={16} /></button>
                  </li>
                );
              })}
            </ol>
          </li>
        ))}
      </ol>

      <button className="btn btn-primary" onClick={() => setAdding(true)}><Icon name="plus" size={18} />{t("itinerary.addStep")}</button>

      {editing && <StepEditor trip={trip} steps={steps} edit={editing} onClose={() => setEditing(null)} />}
      {editTrip && (
        <div className="dialog-backdrop" onClick={(e) => e.target === e.currentTarget && setEditTrip(null)}>
          <div className="dialog" role="dialog" aria-label={t("itinerary.editTrip")}>
            <h2>{t("itinerary.editTrip")}</h2>
            <label className="field"><span className="label">{t("trips.name")}</span><input className="input" value={editTrip.name} onChange={(e) => setEditTrip({ ...editTrip, name: e.target.value })} /></label>
            <div className="row gap-10">
              <label className="field flex1"><span className="label">{t("trips.start")}</span><input className="input" type="date" value={editTrip.start_date} onChange={(e) => setEditTrip({ ...editTrip, start_date: e.target.value })} /></label>
              <label className="field flex1"><span className="label">{t("trips.end")}</span><input className="input" type="date" value={editTrip.end_date} min={editTrip.start_date} onChange={(e) => setEditTrip({ ...editTrip, end_date: e.target.value })} /></label>
            </div>
            <div className="row gap-10">
              <button className="btn btn-ghost flex1" onClick={() => setEditTrip(null)}>{t("visit.cancel")}</button>
              <button className="btn btn-primary flex1" disabled={!editTrip.name.trim()} onClick={async () => {
                const start = editTrip.start_date || null;
                const end = editTrip.end_date && (!start || editTrip.end_date >= start) ? editTrip.end_date : start;
                await put("trips", { ...trip, name: editTrip.name.trim().slice(0, 120), start_date: start, end_date: end });
                setEditTrip(null);
                toast(t("itinerary.tripUpdated"));
              }}>{t("itinerary.saveTrip")}</button>
            </div>
          </div>
        </div>
      )}
      {adding && <StepEditor trip={trip} steps={steps} onClose={() => { setAdding(false); if (params.get("step")) router.replace(`/trip?id=${id}`); }} />}
    </main>
  );
}

function haversine(a, b) {
  const R = 6371, r = Math.PI / 180;
  const dLat = (b.lat - a.lat) * r, dLng = (b.lng - a.lng) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

function TripPage() {
  const params = useSearchParams();
  const id = params.get("id");
  return id ? <TripView id={id} /> : <NewTrip />;
}

export default function Page() {
  return <Suspense fallback={<main className="screen no-nav" />}><TripPage /></Suspense>;
}

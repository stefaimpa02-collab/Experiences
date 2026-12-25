"use client";
// Nuova esperienza: cerca il luogo per nome, sceglilo sulla mappa o da una foto con GPS
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import Icon from "@/components/Icon";
import MapView from "@/components/MapView";
import { toast } from "@/components/Toast";
import { placeName, useI18n } from "@/lib/i18n";
import { addMedia, put, uid, now, useData } from "@/lib/db";
import { reversePlace, searchPlaces, loadCountries } from "@/lib/geo";
import { allCategories, DETAIL_FIELDS, guessCategory, catColor, catIcon, catLabel } from "@/lib/categories";
import { readGps, resizeImage } from "@/lib/photos";
import { badgeLabel, syncBadges } from "@/lib/stats";
import { useSettings } from "@/lib/settings";
import { localDay } from "@/lib/dates";
import { importTrackFile } from "@/lib/routes";

const today = () => localDay();

function fromResult(r) {
  return {
    name_en: r.name || r.display?.split(",")[0] || "",
    lat: r.lat, lng: r.lng, city: r.city, country: r.country, country_code: r.country_code,
    address: r.address, external_id: r.external_id, category: guessCategory(r),
  };
}

// categorie mostrate subito (le altre con "Altre")
const MAIN_CATS = ["restaurant", "pub", "cafe", "museum", "experience", "nature", "other"];

function AddVisit() {
  const params = useSearchParams();
  const router = useRouter();
  const { t, lang } = useI18n();
  const data = useData();
  const settings = useSettings();
  const wishMode = params.get("wish") === "1";

  const [place, setPlace] = useState(null); // { id?, name_en, lat, lng, ... }
  const [q, setQ] = useState("");
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [picking, setPicking] = useState(false);
  const [pickPoint, setPickPoint] = useState(null);
  const [category, setCategory] = useState("other");
  const [date, setDate] = useState(today());
  const [rating, setRating] = useState(0);
  const [details, setDetails] = useState({});
  const [notes, setNotes] = useState("");
  const [price, setPrice] = useState("");
  const [withWhom, setWithWhom] = useState("");
  const [tripId, setTripId] = useState(params.get("trip") || "");
  const [newTrip, setNewTrip] = useState("");
  const [photos, setPhotos] = useState([]); // { blob, url }
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const fileRef = useRef(null);
  const trackRef = useRef(null);
  const placeRef = useRef(null);
  const [allCats, setAllCats] = useState(false);
  const [moreOpen, setMoreOpen] = useState(!!params.get("trip")); // dettagli facoltativi
  const [routeMenu, setRouteMenu] = useState(false); // scelta: registra, per punti, importa
  const [importing, setImporting] = useState(false);
  const importTrack = async (file) => {
    if (!file) return;
    setImporting(true);
    try {
      const rec = await importTrackFile(file, { untitled: t("routes.untitled") });
      toast(t("routes.imported"));
      router.push(`/route?id=${rec.id}&edit=1`);
    } catch (err) {
      toast(err.message === "too_big" ? t("routes.tooBig") : err.message === "no_track" ? t("routes.noTrack") : t("routes.badFile"), "error");
      setImporting(false);
    }
  };
  const gpsRef = useRef(null);

  // luogo passato nell'indirizzo (?place=id)
  useEffect(() => {
    const id = params.get("place");
    if (!id || !data.ready || place) return;
    const p = data.places.find((x) => x.id === id);
    if (p) { setPlace(p); setCategory(p.category); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data.ready]);

  // arrivo da "Sono qui": luogo già scelto (e magari una foto appena fatta)
  useEffect(() => {
    if (params.get("from") !== "here" || !data.ready || place) return;
    let pre = null;
    try { pre = JSON.parse(sessionStorage.getItem("exp.prefill") || "null"); sessionStorage.removeItem("exp.prefill"); } catch {}
    if (!pre?.place || Date.now() - (pre.at || 0) > 30 * 60 * 1000) return;
    const p = pre.place.id ? data.places.find((x) => x.id === pre.place.id) : pre.place;
    if (p) { setPlace(p); setCategory(p.category || "other"); }
    if (pre.photo) fetch(pre.photo).then((r) => r.blob()).then((blob) => setPhotos((cur) => [...cur, { blob, url: URL.createObjectURL(blob) }])).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data.ready]);

  // ricerca: prima i luoghi già salvati, poi OpenStreetMap
  const own = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (s.length < 2) return [];
    return data.places.filter((p) => [p.name_en, p.name_it, p.city].some((x) => x?.toLowerCase().includes(s))).slice(0, 4);
  }, [q, data.places]);

  useEffect(() => {
    const s = q.trim();
    if (s.length < 3) { setResults([]); return; }
    const ctrl = new AbortController();
    const id = setTimeout(async () => {
      setSearching(true);
      try { setResults(await searchPlaces(s, lang, ctrl.signal)); } catch {}
      setSearching(false);
    }, 600);
    return () => { clearTimeout(id); ctrl.abort(); };
  }, [q, lang]);

  const choose = (p) => {
    setPlace(p);
    setCategory(p.category || "other");
    setQ("");
    setResults([]);
    setError("");
  };

  const confirmPick = async () => {
    if (!pickPoint) return;
    setPicking(false);
    const r = await reversePlace(pickPoint.lat, pickPoint.lng, lang).catch(() => null);
    choose(r ? { ...fromResult(r), lat: pickPoint.lat, lng: pickPoint.lng } : { name_en: "", lat: pickPoint.lat, lng: pickPoint.lng, category: "other" });
  };

  const addFiles = async (files) => {
    const list = await Promise.all([...files].map(async (f) => { const blob = await resizeImage(f); return { blob, url: URL.createObjectURL(blob) }; }));
    setPhotos((p) => [...p, ...list]);
  };

  const fromPhoto = async (file) => {
    if (!file) return;
    const gps = await readGps(file);
    await addFiles([file]);
    if (!gps) { setError(t("visit.noGps")); return; }
    if (gps.date) setDate(gps.date);
    const r = await reversePlace(gps.lat, gps.lng, lang).catch(() => null);
    choose(r ? { ...fromResult(r), lat: gps.lat, lng: gps.lng } : { name_en: "", lat: gps.lat, lng: gps.lng, category: "other" });
  };

  const save = async () => {
    // M-02 (QA 24/12): il messaggio in fondo alla pagina restava nascosto dietro il pulsante.
    // Ora compare in alto, sotto la ricerca, e il cursore torna nel campo da compilare.
    if (!place || !place.name_en?.trim()) {
      setError(t(place ? "visit.nameFirst" : "visit.pickPlace"));
      toast(t(place ? "visit.nameFirst" : "visit.pickPlace"), "error");
      requestAnimationFrame(() => { const el = placeRef.current?.querySelector("input"); el?.focus(); placeRef.current?.scrollIntoView({ block: "center", behavior: "smooth" }); });
      return;
    }
    const day = date || today(); // campo data svuotato: oggi (nel database la data è obbligatoria)
    setSaving(true);
    try {
      // il luogo esiste una volta sola: riusa quello già salvato se c'è
      let saved = place.id ? data.places.find((p) => p.id === place.id) : place.external_id ? data.places.find((p) => p.external_id === place.external_id) : null;
      const base = saved || { id: uid(), created_at: now(), details: {}, ...place };
      const record = { ...base, name_en: place.name_en.trim(), category, wish: wishMode ? true : false };
      if (category === "airport" && details.iata) record.details = { ...record.details, iata: details.iata.toUpperCase() };
      await put("places", record);

      if (wishMode) {
        router.push("/goals");
        return;
      }

      let trip_id = tripId || null;
      if (tripId === "__new" && newTrip.trim()) {
        trip_id = uid();
        await put("trips", { id: trip_id, name: newTrip.trim(), start_date: day, end_date: day });
      } else if (tripId === "__new") trip_id = null;

      const visit = {
        id: uid(), place_id: record.id, trip_id, visited_on: day, rating: planned ? null : rating || null,
        notes: notes.trim(), price: !planned && price ? Number(price) : null, with_whom: withWhom.trim(),
        details: Object.fromEntries(Object.entries(details).filter(([, v]) => v?.trim())), created_at: now(),
      };
      await put("visits", visit);
      if (photos.length) await addMedia(visit.id, photos.map((p) => p.blob));

      const fresh = await syncBadges(await loadCountries());
      if (settings.badgeNotifications) fresh.forEach((k) => toast(t("badges.unlockedToast", { name: badgeLabel(k, t) }), "badge"));
      // suggerimento del test di Google Play: dopo il salvataggio si torna al globo, sul luogo appena salvato
      toast(planned ? t("visit.savedPlannedToast") : t("visit.savedToast"));
      router.push(params.get("trip") && trip_id ? `/trip?id=${trip_id}` : `/?saved=${record.id}`); // aggiunta da un viaggio: si torna al viaggio
    } catch (e) {
      console.error(e);
      setError(String(e.message || e));
      setSaving(false);
    }
  };

  const fields = wishMode ? [] : DETAIL_FIELDS[category] || [];
  // qualcosa è già compilato? allora la X chiede conferma prima di perdere tutto
  const dirty = !!(place || notes.trim() || rating || photos.length || withWhom.trim() || price || newTrip.trim() || Object.values(details).some((v) => v?.trim?.()));
  const close = () => { if (!dirty || confirm(t("visit.confirmLeave"))) router.back(); };
  // in base alla data: nuova esperienza (in programma) o esperienza passata
  const planned = !wishMode && (date || today()) > today();
  const color = catColor(category);

  return (
    <main className="screen no-nav">
      <header className="topbar">
        <button className="icon-btn" aria-label={t("visit.close")} onClick={close}><Icon name="close" /></button>
        <h1 style={{ fontSize: 20 }}>{wishMode ? t("visit.newWish") : t("visit.new")}</h1>
      </header>

      {!wishMode && (
        <div className="col gap-6">
          <div className="row gap-8">
            <button type="button" className="btn btn-ghost btn-small flex1" onClick={() => router.push("/trip?new=1")}><Icon name="suitcase" size={16} />{t("itinerary.newTripShort")}</button>
            <button type="button" className="btn btn-ghost btn-small flex1" onClick={() => setRouteMenu(true)}><Icon name="route" size={16} />{t("visit.routeTitle")}</button>
          </div>
          <span className="tiny muted" style={{ textAlign: "center" }}>{t("visit.orSingle")}</span>
        </div>
      )}

      <div className="field" ref={placeRef}>
        <span className="label">{t("visit.place")}</span>
        {place ? (
          <div className="row gap-10" style={{ padding: "10px 12px", borderRadius: 14, background: "var(--surface)", border: "1px solid var(--accent)" }}>
            <span className="cat-icon" style={{ background: "var(--accent-soft)", color }}><Icon name={catIcon(category)} size={18} /></span>
            {place.id ? (
              <span className="flex1 min0 col">
                <span className="ellipsis" style={{ fontWeight: 600 }}>{placeName(place, lang)}</span>
                <span className="muted tiny">{t("visit.yourPlace")}</span>
              </span>
            ) : (
              <label className="flex1 min0">
                <span className="sr-only">{t("visit.customName")}</span>
                <input className="input" style={{ border: 0, background: "transparent", padding: 0, height: 32, fontWeight: 600 }} value={place.name_en} placeholder={t("visit.customName")} onChange={(e) => setPlace({ ...place, name_en: e.target.value })} />
              </label>
            )}
            <span className="muted tiny">{place.city}</span>
            <button className="icon-btn" style={{ width: 36, height: 36 }} aria-label={t("visit.cancel")} onClick={() => setPlace(null)}><Icon name="close" size={16} /></button>
          </div>
        ) : (
          <>
            <label className="searchbox" style={error === t("visit.pickPlace") ? { borderColor: "var(--danger)" } : undefined}>
              <Icon name="search" size={18} />
              <span className="sr-only">{t("visit.placeSearch")}</span>
              <input type="search" autoFocus value={q} onChange={(e) => { setQ(e.target.value); if (error) setError(""); }} placeholder={t("visit.placeSearch")} />
            </label>
            {error === t("visit.pickPlace") && <span role="alert" className="tiny" style={{ color: "var(--danger)" }}>{error}</span>}
            {(own.length > 0 || results.length > 0 || searching) && (
              <div className="results">
                {own.map((p) => (
                  <button key={p.id} className="result" onClick={() => choose(p)}>
                    <span className="cat-icon" style={{ background: "var(--accent-soft)", color: catColor(p.category) }}><Icon name={catIcon(p.category)} size={18} /></span>
                    <span className="col min0 flex1"><span className="ellipsis" style={{ fontWeight: 600 }}>{placeName(p, lang)}</span><span className="muted tiny">{t("visit.yourPlace")}</span></span>
                  </button>
                ))}
                {results.map((r, i) => {
                  const c = guessCategory(r);
                  return (
                    <button key={r.external_id || i} className="result" onClick={() => choose(fromResult(r))}>
                      <span className="cat-icon" style={{ background: "var(--chip-bg)", color: catColor(c) }}><Icon name={catIcon(c)} size={18} /></span>
                      <span className="col min0 flex1"><span className="ellipsis" style={{ fontWeight: 600 }}>{r.name || r.display}</span><span className="muted tiny clamp2">{r.display?.startsWith((r.name || "") + ", ") ? r.display.slice(r.name.length + 2) : r.display}</span></span>
                    </button>
                  );
                })}
                {searching && <div className="result muted small">{t("visit.searching")}</div>}
              </div>
            )}
          </>
        )}
        <div className="row gap-8">
          <button type="button" className="btn btn-ghost btn-small flex1" onClick={() => { setPickPoint(place ? { lat: place.lat, lng: place.lng } : null); setPicking(true); }}>
            <Icon name="pin" size={16} />{t("visit.pickOnMap")}
          </button>
          <button type="button" className="btn btn-ghost btn-small flex1" onClick={() => gpsRef.current?.click()}>
            <Icon name="camera" size={16} />{t("visit.fromPhoto")}
          </button>
          <input ref={gpsRef} type="file" accept="image/*" hidden onChange={(e) => { fromPhoto(e.target.files?.[0]); e.target.value = ""; }} />
        </div>
      </div>

      <fieldset>
        <legend className="label">{t("visit.category")}</legend>
        <div className="chips wrap">
          {/* le più usate, più quella scelta; le altre dietro "Altre" */}
          {allCategories(data.categories).filter((c) => allCats || MAIN_CATS.includes(c) || c === category).map((c) => (
            <button key={c} type="button" className="chip accent" aria-pressed={category === c} onClick={() => setCategory(c)}>{catLabel(c, t)}</button>
          ))}
          {allCats ? (
            <Link href="/categories" className="chip" style={{ borderStyle: "dashed" }}><Icon name="plus" size={14} />{t("catMgmt.new")}</Link>
          ) : (
            <button type="button" className="chip" style={{ borderStyle: "dashed" }} onClick={() => setAllCats(true)}>{t("visit.moreCats", { n: allCategories(data.categories).filter((c) => !MAIN_CATS.includes(c) && c !== category).length })}</button>
          )}
        </div>
      </fieldset>

      {!wishMode && (
        <>
          {/* data (con lo stato accanto) e, sotto, il voto: su telefono le 5 stelle non stanno accanto alla data */}
          <div className="row gap-10" style={{ alignItems: "flex-end" }}>
            <label className="field flex1">
              <span className="label">{t("visit.date")}</span>
              <input className="input" type="date" value={date} max="2100-12-31" onChange={(e) => setDate(e.target.value)} />
            </label>
            <span className={"tag " + (planned ? "planned" : "past")} style={{ height: 40, display: "inline-flex", alignItems: "center", gap: 6, flex: "none" }}>
              <Icon name={planned ? "clock" : "check"} size={14} />{planned ? t("visit.planned") : t("visit.pastShort")}
            </span>
          </div>
          <p className="tiny muted" style={{ margin: "-6px 0 0" }}>{planned ? t("visit.plannedHint") : t("visit.pastHint")}</p>
          {!planned && (
            <div className="field">
              <span className="label" id="rating-label">{t("visit.rating")}</span>
              <div className="stars" role="radiogroup" aria-labelledby="rating-label">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button key={n} type="button" role="radio" aria-checked={rating === n} aria-label={t("visit.ratingAria", { n })} className={n <= rating ? "on" : ""} onClick={() => setRating(rating === n ? 0 : n)}>
                    <Icon name="star" size={30} stroke={1.5} fill="currentColor" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* facoltativi: dettagli della categoria, con chi, prezzo, viaggio */}
          {!moreOpen ? (
            <button type="button" className="btn btn-ghost btn-small" style={{ alignSelf: "flex-start" }} onClick={() => setMoreOpen(true)} aria-expanded="false">
              <Icon name="plus" size={16} />{t("visit.addDetails")}
            </button>
          ) : (
            <div className="col gap-12">
          {fields.length > 0 && (
            <div className="details-box">
              <span className="eyebrow" style={{ color }}>{t("visit.details", { category: catLabel(category, t) })}</span>
              <div className="row gap-8 wrap">
                {fields.map((f) => (
                  <label key={f} className="field" style={{ flex: "1 1 140px", gap: 4 }}>
                    <span className="tiny muted">{t("details." + f)}</span>
                    <input className="input" style={{ height: 40, fontSize: 14 }} value={details[f] || ""} onChange={(e) => setDetails({ ...details, [f]: e.target.value })} />
                  </label>
                ))}
              </div>
            </div>
          )}

          <div className="row gap-10">
            <label className="field flex1">
              <span className="label">{t("visit.withWhom")}</span>
              <input className="input" value={withWhom} onChange={(e) => setWithWhom(e.target.value)} />
            </label>
            {!planned && <label className="field" style={{ width: 110 }}>
              <span className="label">{t("visit.price")}</span>
              <input className="input" type="number" inputMode="decimal" min="0" step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} />
            </label>}
          </div>

          <label className="field">
            <span className="label">{t("visit.trip")}</span>
            <select className="input" value={tripId} onChange={(e) => setTripId(e.target.value)}>
              <option value="">{t("visit.noTrip")}</option>
              {[...data.trips].sort((a, b) => (b.start_date || "").localeCompare(a.start_date || "")).map((tr) => <option key={tr.id} value={tr.id}>{tr.name}</option>)}
              <option value="__new">{t("visit.newTrip")}</option>
            </select>
          </label>
          {tripId === "__new" && (
            <label className="field">
              <span className="label">{t("visit.newTripName")}</span>
              <input className="input" value={newTrip} onChange={(e) => setNewTrip(e.target.value)} autoFocus />
            </label>
          )}

            </div>
          )}

          <label className="field">
            <span className="label">{t("visit.notes")}</span>
            <textarea className="input" value={notes} onChange={(e) => setNotes(e.target.value)} />
          </label>

          <div className="field">
            <span className="label">{t("visit.photos")}</span>
            <div className="thumbs">
              {photos.map((p, i) => (
                <div key={p.url} className="thumb">
                  <img src={p.url} alt="" />
                  <button type="button" aria-label={t("visit.removePhoto")} onClick={() => setPhotos(photos.filter((_, j) => j !== i))}><Icon name="close" size={12} /></button>
                </div>
              ))}
              <button type="button" className="add-thumb" aria-label={t("visit.addPhoto")} onClick={() => fileRef.current?.click()}><Icon name="plus" size={22} /></button>
              <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => { addFiles(e.target.files); e.target.value = ""; }} />
            </div>
          </div>
        </>
      )}

      {error && error !== t("visit.pickPlace") && <p role="alert" className="small" style={{ color: "var(--danger)", margin: 0 }}>{error}</p>}

      <div className="action-bar">
        <div>
          <button className="btn btn-primary btn-lg flex1" onClick={save} disabled={saving}>
            {saving ? t("visit.saving") : wishMode ? t("visit.saveWish") : planned ? t("visit.savePlanned") : t("visit.save")}
          </button>
        </div>
      </div>

      {routeMenu && (
        <div className="dialog-backdrop" onClick={(e) => e.target === e.currentTarget && setRouteMenu(false)}>
          <div className="dialog" role="dialog" aria-label={t("visit.route")}>
            <h2>{t("visit.routeTitle")}</h2>
            <p className="muted small" style={{ margin: 0 }}>{t("routes.cta")}</p>
            <Link href="/routes/record" className="card row gap-12" style={{ color: "var(--text)" }}>
              <span className="cat-icon" style={{ background: "var(--accent-soft)", color: "var(--accent)" }}><Icon name="record" size={18} fill="currentColor" /></span>
              <span className="col flex1 min0"><span style={{ fontWeight: 600 }}>{t("visit.routeRecord")}</span><span className="tiny muted">{t("visit.routeRecordHint")}</span></span>
            </Link>
            <Link href="/routes/plan" className="card row gap-12" style={{ color: "var(--text)" }}>
              <span className="cat-icon" style={{ background: "var(--chip-bg)", color: "#7AA7FF" }}><Icon name="pin" size={18} /></span>
              <span className="col flex1 min0"><span style={{ fontWeight: 600 }}>{t("visit.routePlan")}</span><span className="tiny muted">{t("visit.routePlanHint")}</span></span>
            </Link>
            <button type="button" className="card row gap-12" disabled={importing} onClick={() => trackRef.current?.click()} style={{ color: "var(--text)", textAlign: "left", width: "100%" }}>
              <span className="cat-icon" style={{ background: "var(--chip-bg)", color: "#6CC08B" }}><Icon name="upload" size={18} /></span>
              <span className="col flex1 min0"><span style={{ fontWeight: 600 }}>{importing ? t("routes.reading") : t("routes.import")}</span><span className="tiny muted">{t("visit.routeImportHint")}</span></span>
            </button>
            <input ref={trackRef} type="file" accept=".gpx,.kml,.geojson,.json,application/gpx+xml,application/vnd.google-earth.kml+xml" hidden onChange={(e) => { importTrack(e.target.files?.[0]); e.target.value = ""; }} />
            <button className="btn btn-ghost" onClick={() => setRouteMenu(false)}>{t("visit.cancel")}</button>
          </div>
        </div>
      )}

      {picking && (
        <div className="modal" role="dialog" aria-label={t("visit.pickOnMap")}>
          <div className="map-wrap">
            <MapView
              initial={pickPoint ? { center: [pickPoint.lng, pickPoint.lat], zoom: 14 } : { center: [12, 42], zoom: 3 }}
              points={data.places.map((p) => ({ ...p, wish: false }))}
              onPick={setPickPoint}
              pickMarker={pickPoint}
              ariaLabel={t("visit.tapMap")}
            />
            <div className="map-overlay-top"><p className="card small" style={{ margin: "0 auto", maxWidth: 400, textAlign: "center" }}>{t("visit.tapMap")}</p></div>
          </div>
          <div className="modal-bar">
            <button className="btn btn-ghost flex1" onClick={() => setPicking(false)}>{t("visit.cancel")}</button>
            <button className="btn btn-primary flex1" disabled={!pickPoint} onClick={confirmPick}>{t("visit.confirmSpot")}</button>
          </div>
        </div>
      )}
    </main>
  );
}

export default function Page() {
  return <Suspense><AddVisit /></Suspense>;
}

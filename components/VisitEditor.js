"use client";
// 2.6 – Modifica di una visita già salvata (data, voto, dettagli, con chi, prezzo, viaggio, note, foto in più)
import { useRef, useState } from "react";
import Icon from "./Icon";
import { toast } from "./Toast";
import { useI18n } from "@/lib/i18n";
import { addMedia, put, useData } from "@/lib/db";
import { DETAIL_FIELDS } from "@/lib/categories";
import { resizeImage } from "@/lib/photos";
import { localDay } from "@/lib/dates";
import { loadCountries } from "@/lib/geo";
import { syncBadges } from "@/lib/stats";

export default function VisitEditor({ visit, place, onClose }) {
  const { t } = useI18n();
  const data = useData();
  const d0 = visit.details || {};
  const fields = (DETAIL_FIELDS[place?.category] || []).filter((f) => f !== "iata"); // la sigla IATA è del luogo, non della visita
  const [date, setDate] = useState(visit.visited_on || localDay());
  const [rating, setRating] = useState(visit.rating || 0);
  const [details, setDetails] = useState(Object.fromEntries(fields.map((f) => [f, d0[f] || ""])));
  const [withWhom, setWithWhom] = useState(visit.with_whom || "");
  const [price, setPrice] = useState(visit.price ?? "");
  const [tripId, setTripId] = useState(visit.trip_id || "");
  const [notes, setNotes] = useState(visit.notes || "");
  const [photos, setPhotos] = useState([]); // nuove foto { blob, url }
  const [saving, setSaving] = useState(false);
  const fileRef = useRef(null);
  const planned = date > localDay();
  const trips = [...data.trips].sort((a, b) => (b.start_date || "").localeCompare(a.start_date || ""));

  const addPhotos = async (files) => {
    for (const f of files) {
      const blob = await resizeImage(f);
      setPhotos((cur) => [...cur, { blob, url: URL.createObjectURL(blob) }]);
    }
  };

  const save = async () => {
    setSaving(true);
    try {
      const keep = Object.fromEntries(Object.entries(d0).filter(([k]) => !fields.includes(k)));
      const det = { ...keep, ...Object.fromEntries(Object.entries(details).map(([k, v]) => [k, v.trim()]).filter(([, v]) => v)) };
      // se passa a un altro viaggio non resta una "tappa" con l'ordine del viaggio vecchio
      const movedTrip = (tripId || null) !== (visit.trip_id || null);
      if (movedTrip) { delete det.step; delete det.order; delete det.time; }
      await put("visits", {
        ...visit, visited_on: date || localDay(), rating: planned ? null : rating || null, details: det,
        with_whom: withWhom.trim(), price: !planned && price !== "" && price != null ? Number(price) : null,
        trip_id: tripId || null, notes: notes.trim().slice(0, 2000),
      });
      // come per le tappe: il viaggio si allarga per comprendere la data della visita
      const trip = tripId ? data.trips.find((x) => x.id === tripId) : null;
      const day = date || localDay();
      if (trip) {
        const start = !trip.start_date || day < trip.start_date ? day : trip.start_date;
        const end = !trip.end_date || day > trip.end_date ? day : trip.end_date;
        if (start !== trip.start_date || end !== trip.end_date) await put("trips", { ...trip, start_date: start, end_date: end });
      }
      if (photos.length) await addMedia(visit.id, photos.map((p) => p.blob));
      await syncBadges(await loadCountries());
      toast(t("visit.updated"));
      onClose();
    } catch (e) { console.error(e); toast(String(e.message || e), "error"); setSaving(false); }
  };

  return (
    <div className="dialog-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="dialog col gap-12" role="dialog" aria-labelledby="ve-title" style={{ maxHeight: "88dvh", overflowY: "auto" }}>
        <div className="row between" style={{ alignItems: "center" }}>
          <h2 id="ve-title" style={{ margin: 0 }}>{t("visit.editTitle")}</h2>
          <button className="icon-btn" aria-label={t("visit.close")} onClick={onClose}><Icon name="close" size={18} /></button>
        </div>

        <label className="field">
          <span className="label">{t("visit.date")}</span>
          <input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          {planned && <span className="tiny muted">{t("visit.plannedHint")}</span>}
        </label>

        {!planned && (
          <div className="field">
            <span className="label" id="ve-rating">{t("visit.rating")}</span>
            <div className="stars" role="radiogroup" aria-labelledby="ve-rating">
              {[1, 2, 3, 4, 5].map((n) => (
                <button key={n} type="button" role="radio" aria-checked={rating === n} aria-label={t("visit.ratingAria", { n })} className={n <= rating ? "on" : ""} onClick={() => setRating(rating === n ? 0 : n)}>
                  <Icon name="star" size={28} stroke={1.5} fill="currentColor" />
                </button>
              ))}
            </div>
          </div>
        )}

        {fields.length > 0 && (
          <div className="row gap-8 wrap">
            {fields.map((f) => (
              <label key={f} className="field" style={{ flex: "1 1 140px", gap: 4 }}>
                <span className="tiny muted">{t("details." + f)}</span>
                <input className="input" style={{ height: 40, fontSize: 14 }} value={details[f]} onChange={(e) => setDetails({ ...details, [f]: e.target.value })} />
              </label>
            ))}
          </div>
        )}

        <div className="row gap-10">
          <label className="field flex1">
            <span className="label">{t("visit.withWhom")}</span>
            <input className="input" value={withWhom} onChange={(e) => setWithWhom(e.target.value)} />
          </label>
          {!planned && (
            <label className="field" style={{ width: 110 }}>
              <span className="label">{t("visit.price")}</span>
              <input className="input" type="number" inputMode="decimal" min="0" step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} />
            </label>
          )}
        </div>

        <label className="field">
          <span className="label">{t("visit.trip")}</span>
          <select className="input" value={tripId} onChange={(e) => setTripId(e.target.value)}>
            <option value="">{t("visit.noTrip")}</option>
            {trips.map((tr) => <option key={tr.id} value={tr.id}>{tr.name}</option>)}
          </select>
        </label>

        <label className="field">
          <span className="label">{t("visit.notes")}</span>
          <textarea className="input" rows={3} maxLength={2000} value={notes} onChange={(e) => setNotes(e.target.value)} style={{ height: "auto", minHeight: 80, padding: 12, resize: "vertical", lineHeight: 1.45 }} />
        </label>

        <div className="field">
          <span className="label">{t("visit.photos")}</span>
          <div className="row gap-8 wrap">
            {photos.map((p, i) => (
              <span key={i} style={{ position: "relative" }}>
                <img src={p.url} alt="" style={{ width: 64, height: 64, objectFit: "cover", borderRadius: 10 }} />
                <button className="icon-btn" aria-label={t("visit.removePhoto")} onClick={() => setPhotos(photos.filter((_, k) => k !== i))} style={{ position: "absolute", top: -8, right: -8, width: 26, height: 26, background: "var(--surface)", borderRadius: 13 }}><Icon name="close" size={12} /></button>
              </span>
            ))}
            <button type="button" className="btn btn-ghost btn-small" onClick={() => fileRef.current?.click()}><Icon name="camera" size={16} />{t("visit.addPhoto")}</button>
            <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => { addPhotos([...e.target.files]); e.target.value = ""; }} />
          </div>
          <span className="tiny muted">{t("visit.photosHint")}</span>
        </div>

        <div className="row gap-8">
          <button className="btn btn-ghost" onClick={onClose}>{t("visit.cancel")}</button>
          <button className="btn btn-primary flex1" disabled={saving} onClick={save}>{saving ? t("visit.saving") : t("visit.saveChanges")}</button>
        </div>
      </div>
    </div>
  );
}

"use client";
// Riepilogo di un luogo sopra la mappa (come nella schermata "Mappa")
import Link from "next/link";
import Icon from "./Icon";
import { catColor, catIcon, catLabel } from "@/lib/categories";
import { placeName, useI18n } from "@/lib/i18n";
import { usePlacePhotos } from "@/lib/db";
import { avg } from "@/lib/stats";

export default function PlaceSheet({ place, visits = [], onClose }) {
  const { t, lang, fmtDate, fmtNum } = useI18n();
  const photos = usePlacePhotos(visits.map((v) => v.id));
  if (!place) return null;
  const ratings = visits.map((v) => v.rating).filter(Boolean);
  const color = catColor(place.category);
  return (
    <div className="sheet" role="dialog" aria-label={placeName(place, lang)}>
      <button className="sheet-close" onClick={onClose} aria-label={t("visit.close")}><Icon name="close" size={18} /></button>
      <div className="row gap-12">
        <div className="sheet-thumb">
          {photos[0] ? <img src={photos[0].url} alt="" /> : <span style={{ color }}><Icon name={catIcon(place.category)} size={30} stroke={1.8} /></span>}
        </div>
        <div className="col gap-4 min0">
          <span className="eyebrow" style={{ color: visits.length ? color : "#E9C46A" }}>
            {catLabel(place.category, t)}{!visits.length && " · " + t("map.wishlistPin")}
          </span>
          <span className="sheet-title">{placeName(place, lang)}</span>
          <span className="muted small">
            {[place.city, place.country].filter(Boolean).join(", ")}
            {visits.length > 0 && " · " + (visits.length === 1 ? t("map.oneVisit") : t("map.visitsCount", { n: visits.length }))}
          </span>
          {visits.length > 0 && (
            <span className="small">
              {ratings.length > 0 && t("place.outOf5", { n: fmtNum(avg(ratings), 1) }) + " · "}
              {t("map.last", { date: fmtDate(visits[0].visited_on) })}
            </span>
          )}
        </div>
      </div>
      <div className="row gap-8">
        <Link href={`/place?id=${place.id}`} className="btn btn-primary flex1">{t("map.openDetails")}</Link>
        <Link href={`/add?place=${place.id}`} className="btn btn-ghost flex1">{t("map.newVisit")}</Link>
      </div>
    </div>
  );
}

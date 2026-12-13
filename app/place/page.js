"use client";
// Scheda luogo: dettagli, tutte le visite, foto e voto medio
import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import Icon from "@/components/Icon";
import { placeName, useI18n } from "@/lib/i18n";
import { deleteVisit, put, useData, usePlacePhotos } from "@/lib/db";
import { catColor, catIcon, catLabel } from "@/lib/categories";
import { avg } from "@/lib/stats";
import VisitEditor from "@/components/VisitEditor";

function PlaceScreen() {
  const params = useSearchParams();
  const router = useRouter();
  const { t, lang, fmtDate, fmtNum } = useI18n();
  const data = useData();
  const id = params.get("id");
  const place = data.places.find((p) => p.id === id);
  const visits = data.visits.filter((v) => v.place_id === id);
  const photos = usePlacePhotos(visits.map((v) => v.id));
  const [idx, setIdx] = useState(0);
  const [editing, setEditing] = useState(null); // visita da modificare

  if (!data.ready) return <main className="screen" />;
  if (!place)
    return (
      <main className="screen">
        <header className="topbar"><Link href="/" className="icon-btn" aria-label={t("place.back")} style={{ color: "var(--text)" }}><Icon name="back" /></Link></header>
        <p className="empty">{t("place.notFound")}</p>
      </main>
    );

  const color = catColor(place.category);
  const ratings = visits.map((v) => v.rating).filter(Boolean);
  const first = visits.length ? visits[visits.length - 1].visited_on : null;
  const trips = new Map(data.trips.map((tr) => [tr.id, tr]));
  const photo = photos[Math.min(idx, photos.length - 1)];

  const share = async () => {
    const text = `${placeName(place, lang)} – ${[place.city, place.country].filter(Boolean).join(", ")}`;
    const url = `https://www.openstreetmap.org/?mlat=${place.lat}&mlon=${place.lng}#map=16/${place.lat}/${place.lng}`;
    try { if (navigator.share) await navigator.share({ title: placeName(place, lang), text, url }); else await navigator.clipboard.writeText(`${text}\n${url}`); } catch {}
  };

  return (
    <main className="screen no-nav">
      <div className="hero">
        {photo ? <img src={photo.url} alt="" /> : <span className="col gap-8" style={{ alignItems: "center", color }}><Icon name={catIcon(place.category)} size={44} stroke={1.5} /><span className="muted small">{t("place.noPhoto")}</span></span>}
        <button className="icon-btn round" style={{ left: 16 }} aria-label={t("place.back")} onClick={() => router.back()}><Icon name="back" /></button>
        <button className="icon-btn round" style={{ right: 16 }} aria-label="Share" onClick={share}><Icon name="share" size={18} /></button>
        {photos.length > 1 && (
          <>
            <button className="hero-nav" style={{ left: 12 }} aria-label="‹" onClick={() => setIdx((idx - 1 + photos.length) % photos.length)}><Icon name="back" size={18} /></button>
            <button className="hero-nav" style={{ right: 12 }} aria-label="›" onClick={() => setIdx((idx + 1) % photos.length)}><Icon name="back" size={18} style={{ transform: "rotate(180deg)" }} /></button>
          </>
        )}
        {photos.length > 0 && <div className="hero-count">{t("place.photoOf", { i: Math.min(idx, photos.length - 1) + 1, n: photos.length })}</div>}
      </div>

      <div className="col gap-6">
        <span className="pill" style={{ background: color + "22", color }}>{catLabel(place.category, t)}</span>
        <h1 style={{ fontSize: 26 }}>{placeName(place, lang)}</h1>
        <span className="muted" style={{ fontSize: 14 }}>
          {[place.city, place.country].filter(Boolean).join(", ")}
          {place.details?.iata && ` · ${place.details.iata}`}
        </span>
      </div>

      <div className="tiles">
        <div className="tile"><span className="num" style={{ fontSize: 20 }}>{visits.length}</span><span>{t("place.visits")}</span></div>
        <div className="tile"><span className="num" style={{ fontSize: 20 }}>{ratings.length ? fmtNum(avg(ratings), 1) : "–"}</span><span>{t("place.averageRating")}</span></div>
        <div className="tile"><span className="num" style={{ fontSize: 20 }}>{first ? first.slice(0, 4) : "–"}</span><span>{t("place.firstVisit")}</span></div>
      </div>

      <div className="section-head">
        <h2>{t("place.yourVisits")}</h2>
        <button className="link-btn" onClick={() => put("places", { ...place, wish: !place.wish })}>
          {place.wish ? t("place.removeWish") : !visits.length ? t("place.addWish") : ""}
        </button>
      </div>

      <div className="col gap-10">
        {visits.length === 0 && <p className="empty">{t("place.noVisits")}</p>}
        {visits.map((v) => {
          const d = v.details || {};
          const title = d.match ? `${d.match}${d.score ? " · " + d.score : ""}` : d.flight ? `${d.airline ? d.airline + " " : ""}${d.flight}` : trips.get(v.trip_id)?.name || fmtDate(v.visited_on, { month: "long", year: "numeric" });
          const tags = [
            d.section, d.cuisine, d.dishes, d.duration, d.organizer, d.homeTeam,
            v.with_whom && `${t("visit.withWhom")}: ${v.with_whom}`,
            v.rating && t("place.outOf5", { n: v.rating }),
            v.price != null && new Intl.NumberFormat(lang === "it" ? "it-IT" : "en-GB", { style: "currency", currency: "EUR" }).format(v.price),
            v.trip_id && trips.get(v.trip_id)?.name,
          ].filter(Boolean);
          return (
            <article key={v.id} className="card bordered col gap-8">
              <div className="row between gap-8">
                <span style={{ fontWeight: 600 }}>{title}</span>
                <span className="muted tiny" style={{ flex: "none" }}>{fmtDate(v.visited_on)}</span>
              </div>
              {tags.length > 0 && <div className="row gap-6 wrap">{tags.map((tg, i) => <span key={i} className="tag">{tg}</span>)}</div>}
              {v.notes && <p className="small" style={{ margin: 0, lineHeight: 1.45, color: "var(--text-3)", whiteSpace: "pre-wrap" }}>{v.notes}</p>}
              <div className="row gap-16" style={{ justifyContent: "flex-end" }}>
                <button className="link-btn" style={{ fontWeight: 500 }} onClick={() => setEditing(v)}><Icon name="edit" size={14} /> {t("place.editVisit")}</button>
                <button className="link-btn" style={{ color: "var(--danger)", fontWeight: 500 }} onClick={() => confirm(t("place.confirmDelete")) && deleteVisit(v.id)}>
                  {t("place.deleteVisit")}
                </button>
              </div>
            </article>
          );
        })}
      </div>

      {editing && <VisitEditor visit={editing} place={place} onClose={() => setEditing(null)} />}

      <div className="action-bar">
        <div>
          {/* sui telefoni stretti i due testi non ci stanno: "Sulla mappa" diventa un'icona */}
          <Link href={`/map?place=${place.id}`} className="btn btn-ghost btn-lg" aria-label={t("place.onMap")} title={t("place.onMap")} style={{ flex: "none", width: 52, padding: 0 }}><Icon name="pin" size={20} /></Link>
          <Link href={`/add?place=${place.id}`} className="btn btn-primary btn-lg flex1" style={{ minWidth: 0 }}><Icon name="plus" size={18} stroke={2.4} />{t("place.addVisit")}</Link>
        </div>
      </div>
    </main>
  );
}

export default function Page() {
  return <Suspense><PlaceScreen /></Suspense>;
}

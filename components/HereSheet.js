"use client";
// "Sono qui": dove ti trovi adesso e cosa c'è intorno.
// Propone prima i luoghi già nel tuo atlante vicini, poi i posti di OpenStreetMap (Overpass)
// e "Questo punto"; scelto il luogo si apre "Nuova esperienza" già compilata (anche con la foto).
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Icon from "./Icon";
import { placeName, useI18n } from "@/lib/i18n";
import { useData } from "@/lib/db";
import { distanceKm, nearbyPlaces, reversePlace } from "@/lib/geo";
import { catColor, catIcon, catLabel, guessCategory } from "@/lib/categories";
import { resizeImage } from "@/lib/photos";

export const PREFILL_KEY = "exp.prefill";

const blobToDataUrl = (b) => new Promise((res) => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(b); });
const fmtDist = (m) => (m < 1000 ? `${Math.round(m / 5) * 5} m` : `${(m / 1000).toFixed(1)} km`);

export default function HereSheet({ here, onClose }) {
  const { t, lang } = useI18n();
  const router = useRouter();
  const data = useData();
  const [osm, setOsm] = useState(null); // null = in caricamento
  const [photo, setPhoto] = useState(null); // dataURL
  const [busy, setBusy] = useState(false);
  const camRef = useRef(null);

  // luoghi già nell'atlante entro 300 m
  const mine = useMemo(() => {
    const visits = new Map();
    for (const v of data.visits) visits.set(v.place_id, (visits.get(v.place_id) || 0) + 1);
    return data.places
      .map((p) => ({ p, dist: distanceKm(here, p) * 1000, n: visits.get(p.id) || 0 }))
      .filter((x) => x.dist <= 300)
      .sort((a, b) => a.dist - b.dist)
      .slice(0, 3);
  }, [data.places, data.visits, here]);

  useEffect(() => {
    const ctrl = new AbortController();
    setOsm(null);
    (async () => {
      try {
        const list = await nearbyPlaces(here.lat, here.lng, 300, ctrl.signal);
        const known = new Set(data.places.map((p) => p.external_id).filter(Boolean));
        setOsm(list.filter((x) => !known.has(x.external_id)).slice(0, 5));
      } catch (e) { if (e.name !== "AbortError") setOsm([]); }
    })();
    return () => ctrl.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [here.lat, here.lng]);

  const go = (place) => {
    try { sessionStorage.setItem(PREFILL_KEY, JSON.stringify({ place, photo, at: Date.now() })); } catch {}
    router.push("/add?from=here");
  };

  // un posto di OpenStreetMap: città e paese dal reverse geocoding (Nominatim)
  const pickOsm = async (x) => {
    setBusy(true);
    // Photon dà già città e paese; altrimenti si chiede a Nominatim
    const r = x.city && x.country_code ? x : await reversePlace(x.lat, x.lng, lang).catch(() => null);
    go({ name_en: x.name, lat: x.lat, lng: x.lng, city: r?.city || "", country: r?.country || "", country_code: r?.country_code || "", address: x.address || r?.address || "", external_id: x.external_id, category: guessCategory(x) });
  };
  const pickPoint = async () => {
    setBusy(true);
    const r = await reversePlace(here.lat, here.lng, lang).catch(() => null);
    go({ name_en: r?.name || "", lat: here.lat, lng: here.lng, city: r?.city || "", country: r?.country || "", country_code: r?.country_code || "", address: r?.address || "", external_id: null, category: "other" });
  };

  const takePhoto = async (file) => {
    if (!file) return;
    const blob = await resizeImage(file, 1280, 0.82);
    setPhoto(await blobToDataUrl(blob));
  };

  return (
    <div className="sheet" role="dialog" aria-label={t("here.title")}>
      <button className="sheet-close" onClick={onClose} aria-label={t("visit.close")}><Icon name="close" size={18} /></button>
      <div className="col gap-4" style={{ paddingRight: 30 }}>
        <span className="sheet-title">{t("here.title")}</span>
        <span className="tiny muted">{t("here.accuracy", { m: Math.round(here.accuracy || 0) })}</span>
      </div>

      <div className="here-list">
        {mine.map(({ p, dist, n }) => (
          <button key={p.id} className="here-item" disabled={busy} onClick={() => go({ id: p.id })}>
            <span className="cat-icon" style={{ background: "var(--chip-bg)", color: catColor(p.category) }}><Icon name={catIcon(p.category)} size={18} /></span>
            <span className="col flex1 min0">
              <span className="ellipsis" style={{ fontWeight: 600 }}>{placeName(p, lang)}</span>
              <span className="tiny" style={{ color: "var(--accent)" }}>{n ? t("here.beenN", { n }) : t("here.inAtlas")} · {fmtDist(dist)}</span>
            </span>
            <Icon name="chevron" size={16} />
          </button>
        ))}
        {osm === null && <span className="tiny muted" style={{ padding: "10px 4px" }}>{t("here.loading")}</span>}
        {osm?.map((x) => {
          const c = guessCategory(x);
          return (
            <button key={x.external_id} className="here-item" disabled={busy} onClick={() => pickOsm(x)}>
              <span className="cat-icon" style={{ background: "var(--chip-bg)", color: catColor(c) }}><Icon name={catIcon(c)} size={18} /></span>
              <span className="col flex1 min0">
                <span className="ellipsis" style={{ fontWeight: 600 }}>{x.name}</span>
                <span className="tiny muted">{catLabel(c, t)} · {fmtDist(x.dist)}</span>
              </span>
              <Icon name="chevron" size={16} />
            </button>
          );
        })}
        <button className="here-item" disabled={busy} onClick={pickPoint}>
          <span className="cat-icon" style={{ background: "var(--chip-bg)", color: "var(--accent-2)" }}><Icon name="locate" size={18} /></span>
          <span className="col flex1 min0">
            <span style={{ fontWeight: 600 }}>{t("here.thisPoint")}</span>
            <span className="tiny muted">{t("here.thisPointNote")}</span>
          </span>
          <Icon name="chevron" size={16} />
        </button>
      </div>

      <div className="row gap-10">
        {photo ? (
          <div className="row gap-8 flex1">
            <img src={photo} alt={t("here.photoAlt")} style={{ width: 44, height: 44, borderRadius: 10, objectFit: "cover" }} />
            <span className="small flex1">{t("here.photoReady")}</span>
            <button className="icon-btn" aria-label={t("here.removePhoto")} onClick={() => setPhoto(null)} style={{ color: "var(--text-2)" }}><Icon name="close" size={16} /></button>
          </div>
        ) : (
          <button className="btn btn-ghost flex1" onClick={() => camRef.current?.click()}><Icon name="camera" size={16} />{t("here.takePhoto")}</button>
        )}
        <input ref={camRef} type="file" accept="image/*" capture="environment" hidden onChange={(e) => { takePhoto(e.target.files?.[0]); e.target.value = ""; }} />
      </div>
      {busy && <span className="tiny muted" role="status">{t("here.opening")}</span>}
    </div>
  );
}

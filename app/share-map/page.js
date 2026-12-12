"use client";
// Condividi la mia mappa (2.6, design 03 v3): anteprima in alto, poi tre passaggi.
// 1 Mappa: Mondo › Continente › Paese (la mappa zooma sulla zona scelta) + periodo.
// 2 Cosa mostrare: Categorie › Luoghi (si può togliere anche un singolo luogo).
// 3 Formato: storia o post, nomi sì/no. Le scelte si fanno in pannelli che salgono dal basso.
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { geoArea, geoBounds } from "d3-geo";
import Icon from "@/components/Icon";
import { toast } from "@/components/Toast";
import { placeName, useI18n } from "@/lib/i18n";
import { useData } from "@/lib/db";
import { countryIdFor, countryLabel, useCountries } from "@/lib/geo";
import { badgeLabel, computeStats } from "@/lib/stats";
import { CONTINENTS, inContinent } from "@/lib/continents";
import { allCategories, catColor, catLabel } from "@/lib/categories";
import { useSettings } from "@/lib/settings";
import { routeColor } from "@/lib/routes";
import { canvasToBlob } from "@/lib/shareCard";
import { drawMapCard } from "@/lib/mapCard";
import { localDay } from "@/lib/dates";

const MAX_STORY = 6;
const REGIONS = Object.keys(CONTINENTS).filter((k) => k !== "world");

// riquadro di un paese: solo il pezzo più grande (così la Francia non include la Guyana), con un po' di margine
function countryBox(fc, polygonId, places) {
  const f = polygonId && fc?.features.find((x) => String(x.id) === polygonId);
  let b = null;
  if (f) {
    const g = f.geometry;
    const polys = g.type === "MultiPolygon" ? g.coordinates.map((c) => ({ type: "Polygon", coordinates: c })) : [g];
    const big = polys.reduce((a, p) => (geoArea(p) > geoArea(a) ? p : a), polys[0]);
    b = geoBounds(big);
    if (b[0][0] > b[1][0]) b = null; // attraversa la linea del cambio di data: uso i luoghi
  }
  if (!b && places.length) {
    const xs = places.map((p) => p.lng), ys = places.map((p) => p.lat);
    b = [[Math.min(...xs), Math.min(...ys)], [Math.max(...xs), Math.max(...ys)]];
  }
  if (!b) return null;
  const dx = Math.max(1.5, (b[1][0] - b[0][0]) * 0.12), dy = Math.max(1, (b[1][1] - b[0][1]) * 0.12);
  return [[b[0][0] - dx, b[0][1] - dy], [b[1][0] + dx, b[1][1] + dy]];
}

function Sheet({ title, onClose, children, footer }) {
  useEffect(() => {
    const k = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  return (
    <div className="sm-backdrop" onClick={onClose}>
      <div className="sm-sheet" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="sm-sheet-head"><i aria-hidden="true" /><h2>{title}</h2></div>
        <div className="sm-sheet-list">{children}</div>
        {footer && <div className="sm-sheet-foot">{footer}</div>}
      </div>
    </div>
  );
}

export default function ShareMap() {
  const { t, lang, fmtNum, fmtDate } = useI18n();
  const router = useRouter();
  const data = useData();
  const fc = useCountries();
  const settings = useSettings();
  const [period, setPeriod] = useState("year"); // month | year | all
  const [format, setFormat] = useState("story");
  const [showNames, setShowNames] = useState(true);
  const [picked, setPicked] = useState(null); // chiavi delle sezioni scelte
  const [excluded, setExcluded] = useState({}); // sezione -> chiavi dei singoli luoghi tolti
  const [img, setImg] = useState(null);
  const [region, setRegion] = useState("world");
  const [country, setCountry] = useState(null); // {key, polygon, label}
  const [sheet, setSheet] = useState(null); // cont | ctry | cats | items

  const now = new Date();
  const ym = localDay(now).slice(0, 7);
  const prefix = period === "month" ? ym : period === "year" ? String(now.getFullYear()) : null;
  const periodLabel = period === "month" ? fmtDate(ym + "-15", { month: "long", year: "numeric" }) : period === "year" ? String(now.getFullYear()) : t("shareMap.allTime");

  // paesi visitati (da sempre) per continente: per il pannello "Paese" e i numeri dei continenti
  const countriesByRegion = useMemo(() => {
    const out = {};
    if (!data.ready || !fc) return out;
    const st = computeStats(data, fc, null);
    for (const r of REGIONS) out[r] = [];
    for (const p of st.visited) {
      if (p.category === "airport") continue;
      const c = countryIdFor(fc, p);
      if (!c) continue;
      const r = REGIONS.find((k) => inContinent(p, k));
      if (!r) continue;
      let e = out[r].find((x) => x.key === c.key);
      if (!e) { e = { key: c.key, polygon: c.polygon, label: countryLabel(c, lang), places: 0 }; out[r].push(e); }
      e.places++;
    }
    for (const r of REGIONS) out[r].sort((a, b) => b.places - a.places || a.label.localeCompare(b.label));
    return out;
  }, [data, fc, lang]);

  // solo i luoghi (e le loro visite) della zona scelta
  const rdata = useMemo(() => {
    if (region === "world") return data;
    const inZone = (p) => inContinent(p, region) && (!country || countryIdFor(fc, p)?.key === country.key);
    const places = data.places.filter(inZone);
    const ids = new Set(places.map((p) => p.id));
    const routes = data.routes.filter((r) => r.points?.[0] && inZone({ id: "r" + r.id, lng: r.points[0][0], lat: r.points[0][1] }));
    return { ...data, places, visits: data.visits.filter((v) => ids.has(v.place_id)), routes };
  }, [data, region, country, fc]);
  const zoneLabel = country ? country.label : t("shareMap.regions." + region);

  // tutte le sezioni possibili; ogni voce ha una chiave, così si può togliere singolarmente
  const sections = useMemo(() => {
    if (!rdata.ready) return [];
    const d = rdata;
    const st = computeStats(d, fc, prefix);
    const out = [];
    const countries = [...st.countries].sort((a, b) => b.places - a.places);
    out.push({ key: "countries", label: t("home.countries"), color: "#F2A65A", items: countries.map((c) => ({ key: c.key, label: countryLabel(c, lang) })) });
    const cityCount = new Map();
    for (const p of st.visited) if (p.city) cityCount.set(p.city, (cityCount.get(p.city) || 0) + 1);
    out.push({ key: "cities", label: t("home.cities"), color: "#7AA7FF", items: [...cityCount.entries()].sort((a, b) => b[1] - a[1]).map(([c]) => ({ key: c, label: c })) });
    for (const c of allCategories(d.categories)) {
      const items = st.visited.filter((p) => p.category === c).sort((a, b) => (st.byPlace.get(b.id)?.length || 0) - (st.byPlace.get(a.id)?.length || 0));
      if (items.length) out.push({ key: "cat:" + c, cat: c, label: catLabel(c, t, { plural: true }), color: catColor(c), items: items.map((p) => ({ key: p.id, label: placeName(p, lang) })) });
    }
    const routes = d.routes.filter((r) => !prefix || r.date?.startsWith(prefix));
    if (routes.length) out.push({ key: "routes", label: t("routes.title"), color: "#FF8A65", items: routes.map((r) => ({ key: r.id, label: `${r.name} · ${fmtNum(r.distance_km || 0, 0)} km`, route: r })) });
    // traguardi: badge e obiettivi raggiunti (valgono per tutto l'atlante, non per zona)
    const badges = [...data.badges].filter((b) => !prefix || localDay(new Date(b.earned_at)).startsWith(prefix)).sort((a, b) => (b.earned_at || "").localeCompare(a.earned_at || ""));
    const goals = data.goals.filter((g) => g.done && (!prefix || !g.due_date || g.due_date.startsWith(prefix)));
    out.push({ key: "achievements", label: t("shareMap.achievements"), color: "#E9C46A", items: [
      ...badges.map((b) => ({ key: "b:" + b.key, label: badgeLabel(b.key, t) })),
      ...goals.map((g) => ({ key: "g:" + g.id, label: g.kind === "custom" ? g.title : `${g.target} ${t("goals.kind_" + g.kind).toLowerCase()}` })),
    ] });
    return out.map((s) => ({ ...s, stats: st }));
  }, [data, rdata, fc, prefix, lang, t, fmtNum]);

  const available = sections.filter((s) => s.items.length > 0);
  const selected = (picked ?? available.slice(0, 4).map((s) => s.key)).filter((k) => sections.some((s) => s.key === k));
  const isOut = (secKey, itemKey) => excluded[secKey]?.has(itemKey);
  const keptItems = (s) => s.items.filter((it) => !isOut(s.key, it.key));
  const chosen = sections.filter((s) => selected.includes(s.key));
  const nItems = chosen.reduce((a, s) => a + keptItems(s).length, 0);
  const nTotal = chosen.reduce((a, s) => a + s.items.length, 0);

  const toggleSection = (key) => {
    const cur = new Set(selected);
    if (cur.has(key)) cur.delete(key);
    else if (cur.size < MAX_STORY) cur.add(key);
    else { toast(t("shareMap.max", { n: MAX_STORY })); return; }
    setPicked([...cur]);
  };
  const allSections = () => {
    if (available.length > MAX_STORY) toast(t("shareMap.max", { n: MAX_STORY }));
    setPicked(available.slice(0, MAX_STORY).map((s) => s.key));
  };
  const toggleItem = (secKey, itemKey) => setExcluded((ex) => {
    const s = new Set(ex[secKey] || []);
    s.has(itemKey) ? s.delete(itemKey) : s.add(itemKey);
    return { ...ex, [secKey]: s };
  });
  const chooseRegion = (r) => { setRegion(r); setCountry(null); setSheet(null); };
  const chooseCountry = (c) => { setCountry(c); setSheet(null); };

  const card = useMemo(() => {
    if (!data.ready || !sections.length) return null;
    const st = sections[0].stats;
    const secCountries = sections.find((s) => s.key === "countries");
    const showCountries = selected.includes("countries");
    // paesi colorati: solo se "Paesi" è tra le cose da mostrare, senza quelli tolti
    const outCountries = new Set(secCountries ? secCountries.items.filter((it) => isOut("countries", it.key)).map((it) => it.key) : []);
    // stessi poligoni del globo (st.countryIds), meno quelli dei paesi tolti
    const visited = new Set(showCountries ? st.countryIds : []);
    if (showCountries && outCountries.size) for (const p of st.visited) { const c = countryIdFor(fc, p); if (c?.polygon && outCountries.has(c.key)) visited.delete(c.polygon); }
    // puntini: luoghi delle categorie scelte (e delle città scelte), senza quelli tolti
    const catOn = new Set(chosen.filter((s) => s.cat).map((s) => s.cat));
    const citiesOn = selected.includes("cities");
    const places = st.visited.filter((p) => {
      if (catOn.has(p.category)) return !isOut("cat:" + p.category, p.id);
      if (citiesOn && p.city) return !isOut("cities", p.city);
      return false;
    });
    const routeSec = chosen.find((s) => s.key === "routes");
    const bbox = country ? countryBox(fc, country.polygon, rdata.places) : CONTINENTS[region];
    return {
      format,
      kicker: t("shareMap.kicker"),
      title: settings.firstName ? t("shareMap.cardTitle", { name: settings.firstName }) : t("home.title"),
      subtitle: (() => { const n = showCountries ? st.countries.length - outCountries.size : st.countries.length;
        return `${region === "world" ? "" : zoneLabel + " · "}${periodLabel} · ${n === 1 ? t("shareMap.countriesOne") : t("shareMap.countriesN", { n })}`; })(),
      bbox,
      fc,
      visited,
      places: places.map((p) => ({ lng: p.lng, lat: p.lat, color: catColor(p.category) })),
      routes: (routeSec ? keptItems(routeSec) : []).map((it) => ({ points: it.route.points, color: routeColor(it.route.type) })),
      sections: chosen.map((s) => { const kept = keptItems(s); return { label: s.label, color: s.color, count: fmtNum(kept.length), names: kept.map((it) => it.label) }; }),
      showNames,
      moreLabel: (n) => t("shareMap.more", { n }),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, rdata, fc, sections, selected.join(","), excluded, region, country, zoneLabel, format, showNames, settings.firstName, periodLabel, t, fmtNum]);

  useEffect(() => {
    if (!card || !fc) return;
    let url, cancelled = false;
    (async () => {
      const canvas = await drawMapCard(card);
      const blob = await canvasToBlob(canvas);
      if (cancelled) return;
      url = URL.createObjectURL(blob);
      setImg((old) => { if (old?.url) URL.revokeObjectURL(old.url); return { url, blob }; });
    })();
    return () => { cancelled = true; };
  }, [card, fc]);

  const fileName = `experiences-mappa-${country?.key || region}-${period}-${format}.png`;
  const text = t("shareMap.text", { period: periodLabel });
  const save = () => {
    if (!img) return;
    Object.assign(document.createElement("a"), { href: img.url, download: fileName }).click();
    toast(t("share.saved"));
  };
  const share = async () => {
    if (!img) return;
    const file = new File([img.blob], fileName, { type: "image/png" });
    if (navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file], text }); } catch (e) { if (e.name !== "AbortError") toast(String(e.message || e)); }
    } else { save(); toast(t("shareMap.savedToShare")); }
  };

  const regionCount = (r) => countriesByRegion[r]?.length || 0;
  const countryList = region === "world" ? [] : countriesByRegion[region] || [];

  return (
    <main className="screen no-nav sm-screen">
      <header className="topbar">
        <button className="icon-btn" aria-label={t("settings.back")} onClick={() => router.back()}><Icon name="back" /></button>
        <h1>{t("shareMap.title")}</h1>
      </header>

      {/* anteprima: sempre visibile mentre si scelgono le opzioni */}
      <div className="sm-preview-wrap">
        <div className={"share-preview " + format}>
          {img ? <img src={img.url} alt={`${card?.title}. ${card?.subtitle}`} /> : <span className="muted small">…</span>}
        </div>
      </div>

      <section className="sm-block">
        <span className="sm-step"><b>1</b>{t("shareMap.region")}</span>
        <div className="sm-casc">
          <button className={"sm-pick" + (region === "world" ? " on" : "")} onClick={() => chooseRegion("world")} aria-pressed={region === "world"}>
            <Icon name="globe" size={18} />{region === "world" && t("shareMap.regions.world")}
          </button>
          <span className="sm-sep" aria-hidden="true">›</span>
          <button className={"sm-pick grow" + (region !== "world" ? " sel" : "")} onClick={() => setSheet("cont")} aria-haspopup="dialog">
            <span className={"lbl" + (region === "world" ? " ph" : "")}>{region === "world" ? t("shareMap.continent") : t("shareMap.regions." + region)}</span><Icon name="chevron" size={16} />
          </button>
          {region !== "world" && (<>
            <span className="sm-sep" aria-hidden="true">›</span>
            <button className={"sm-pick grow appear" + (country ? " sel" : "")} onClick={() => setSheet("ctry")} aria-haspopup="dialog">
              <span className={"lbl" + (country ? "" : " ph")}>{country ? country.label : t("shareMap.country")}</span><Icon name="chevron" size={16} />
            </button>
          </>)}
        </div>
        <div className="segmented" role="group" aria-label={t("shareMap.period")} style={{ display: "flex" }}>
          {[["month", t("shareMap.month")], ["year", t("shareMap.year")], ["all", t("shareMap.allTime")]].map(([k, l]) => (
            <button key={k} aria-pressed={period === k} onClick={() => setPeriod(k)} style={{ flex: 1 }}>{l}</button>
          ))}
        </div>
      </section>

      <section className="sm-block">
        <span className="sm-step"><b>2</b>{t("shareMap.show")}</span>
        <div className="sm-casc">
          <button className={"sm-pick grow" + (selected.length ? " sel" : "")} onClick={() => setSheet("cats")} aria-haspopup="dialog">
            <span className="lbl">{t("shareMap.categories")}</span>
            {selected.length > 0 && <span className={"sm-badge" + (selected.length >= Math.min(available.length, MAX_STORY) ? " muted" : "")}>{selected.length >= available.length ? t("shareMap.all") : selected.length}</span>}
            <Icon name="chevron" size={16} />
          </button>
          <span className="sm-sep" aria-hidden="true">›</span>
          <button className={"sm-pick grow" + (nItems < nTotal ? " sel" : "")} onClick={() => setSheet("items")} disabled={!selected.length} aria-haspopup="dialog">
            <span className="lbl">{t("shareMap.places")}</span>
            {selected.length > 0 && <span className={"sm-badge" + (nItems < nTotal ? "" : " muted")}>{nItems < nTotal ? t("shareMap.nOfM", { n: nItems, m: nTotal }) : nTotal}</span>}
            <Icon name="chevron" size={16} />
          </button>
        </div>
        <div className="sm-tags">
          {chosen.length ? chosen.map((s) => {
            const k = keptItems(s).length;
            return (
              <span key={s.key} className="sm-tag">
                <i style={{ background: s.color }} />{s.label} · {k < s.items.length ? `${k}/${s.items.length}` : s.items.length}
                <button onClick={() => toggleSection(s.key)} aria-label={t("shareMap.remove", { name: s.label })}><Icon name="close" size={14} /></button>
              </span>
            );
          }) : <span className="tiny muted">{t("shareMap.noneSelected")}</span>}
        </div>
        {format === "post" && selected.length > 4 && <span className="tiny muted">{t("shareMap.postLimit")}</span>}
      </section>

      <section className="sm-block">
        <span className="sm-step"><b>3</b>{t("share.format")}</span>
        <div className="row gap-10">
          <div className="segmented flex1" role="group" aria-label={t("share.format")} style={{ display: "flex" }}>
            <button aria-pressed={format === "story"} onClick={() => setFormat("story")} style={{ flex: 1 }}>{t("share.story")}</button>
            <button aria-pressed={format === "post"} onClick={() => setFormat("post")} style={{ flex: 1 }}>{t("share.post")}</button>
          </div>
          {format === "story" && (
            <label className="row gap-8 small" style={{ flex: "none" }}><input type="checkbox" checked={showNames} onChange={(e) => setShowNames(e.target.checked)} style={{ width: 18, height: 18, accentColor: "var(--accent)" }} />{t("shareMap.names")}</label>
          )}
        </div>
      </section>

      <div className="action-bar sm-actions">
        <div className="row gap-10" style={{ maxWidth: 560, margin: "0 auto", width: "100%" }}>
          <button className="btn btn-ghost" onClick={save} disabled={!img} aria-label={t("share.saveImage")} title={t("share.saveImage")} style={{ width: 52, padding: 0 }}><Icon name="download" size={18} /></button>
          <button className="btn btn-primary btn-lg flex1" onClick={share} disabled={!img}><Icon name="share" size={18} />{t("share.short")}</button>
        </div>
      </div>

      {sheet === "cont" && (
        <Sheet title={t("shareMap.pickContinent")} onClose={() => setSheet(null)}>
          {REGIONS.map((r) => (
            <button key={r} className={"sm-item" + (region === r ? " act" : "") + (regionCount(r) ? "" : " dim")} onClick={() => chooseRegion(r)}>
              {t("shareMap.regions." + r)}
              <span className="cnt">{regionCount(r) ? (regionCount(r) === 1 ? t("shareMap.countriesOne") : t("shareMap.countriesN", { n: regionCount(r) })) : "—"}</span>
              {region === r && <Icon name="check" size={16} />}
            </button>
          ))}
        </Sheet>
      )}
      {sheet === "ctry" && (
        <Sheet title={t("shareMap.pickCountry")} onClose={() => setSheet(null)}>
          <button className={"sm-item" + (!country ? " act" : "")} onClick={() => chooseCountry(null)}>{t("shareMap.wholeContinent")}{!country && <Icon name="check" size={16} />}</button>
          {countryList.length > 0 && <div className="sm-group">{t("shareMap.visited")}</div>}
          {countryList.map((c) => (
            <button key={c.key} className={"sm-item" + (country?.key === c.key ? " act" : "")} onClick={() => chooseCountry(c)}>
              <i className="dot" style={{ background: "var(--accent)" }} />{c.label}<span className="cnt">{c.places}</span>
              {country?.key === c.key && <Icon name="check" size={16} />}
            </button>
          ))}
          {!countryList.length && <p className="tiny muted" style={{ margin: "8px 10px" }}>{t("shareMap.noCountries")}</p>}
        </Sheet>
      )}
      {sheet === "cats" && (
        <Sheet title={t("shareMap.pickCategories")} onClose={() => setSheet(null)} footer={<>
          <button className="btn btn-ghost flex1" onClick={() => setPicked([])}>{t("shareMap.none")}</button>
          <button className="btn btn-ghost flex1" onClick={allSections}>{t("shareMap.allCats")}</button>
          <button className="btn btn-primary flex1" onClick={() => setSheet(null)}>{t("shareMap.done")}</button>
        </>}>
          {sections.map((s) => {
            const on = selected.includes(s.key);
            return (
              <button key={s.key} className={"sm-item" + (s.items.length ? "" : " dim")} onClick={() => toggleSection(s.key)} disabled={!s.items.length && !on} role="checkbox" aria-checked={on}>
                <span className={"sm-box" + (on ? " on" : "")}>{on && <Icon name="check" size={14} stroke={2.6} />}</span>
                <i className="dot" style={{ background: s.color }} />{s.label}<span className="cnt">{s.items.length}</span>
              </button>
            );
          })}
        </Sheet>
      )}
      {sheet === "items" && (
        <Sheet title={t("shareMap.pickPlaces")} onClose={() => setSheet(null)} footer={<>
          <button className="btn btn-ghost flex1" onClick={() => setExcluded({})}>{t("shareMap.selectAll")}</button>
          <button className="btn btn-primary flex1" onClick={() => setSheet(null)}>{t("shareMap.done")}</button>
        </>}>
          {chosen.map((s) => (
            <div key={s.key}>
              <div className="sm-group"><i className="dot" style={{ background: s.color }} />{s.label}</div>
              {s.items.map((it, i) => {
                const on = !isOut(s.key, it.key);
                return (
                  <button key={`${it.key}-${i}`} className="sm-item" onClick={() => toggleItem(s.key, it.key)} role="checkbox" aria-checked={on}>
                    <span className={"sm-box" + (on ? " on" : "")}>{on && <Icon name="check" size={14} stroke={2.6} />}</span>
                    <span className="ellipsis">{it.label}</span>
                  </button>
                );
              })}
            </div>
          ))}
        </Sheet>
      )}
    </main>
  );
}

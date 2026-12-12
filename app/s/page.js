"use client";
// 2.6 – Link "condividi una copia": anteprima del viaggio o percorso e "Aggiungi al mio atlante"
import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import Icon from "@/components/Icon";
import Logo from "@/components/Logo";
import { toast } from "@/components/Toast";
import { useI18n } from "@/lib/i18n";
import { useData } from "@/lib/db";
import { useSync } from "@/lib/sync";
import { profileComplete, useSettings } from "@/lib/settings";
import { loadCountries } from "@/lib/geo";
import { syncBadges } from "@/lib/stats";
import { acceptCopy, alreadyAccepted, openCopyLink, setPendingCopy } from "@/lib/copyLinks";

const flag = (cc) => (cc && cc.length === 2 ? cc.toUpperCase().replace(/./g, (c) => String.fromCodePoint(127397 + c.charCodeAt(0))) : "");

function CopyLanding() {
  const { t, lang, fmtDate, fmtNum } = useI18n();
  const params = useSearchParams();
  const router = useRouter();
  const data = useData();
  const sync = useSync();
  const settings = useSettings();
  const tk = (params.get("t") || "").replace(/[^A-Za-z0-9_-]/g, "").slice(0, 40);
  const [link, setLink] = useState(null); // risposta di open_copy_link
  const [state, setState] = useState("loading"); // loading | login | ok | expired | not_found | error
  const [saving, setSaving] = useState(false);
  const done = tk ? alreadyAccepted(tk) : null;

  useEffect(() => {
    if (!tk) { setState("not_found"); return; }
    if (!sync.ready || !settings._loaded) return;
    if (!sync.user || !profileComplete(settings)) { setPendingCopy(tk); setState("login"); return; }
    let alive = true;
    openCopyLink(tk)
      .then((r) => { if (!alive) return; setLink(r); setState(r?.status === "ok" ? "ok" : r?.status || "error"); })
      .catch((e) => { console.error(e); if (alive) setState("error"); });
    return () => { alive = false; };
  }, [tk, sync.ready, sync.user, settings]);

  const accept = async () => {
    setSaving(true);
    try {
      const r = await acceptCopy(tk, link, data);
      await syncBadges(await loadCountries());
      toast(t("copy.added"));
      router.replace(r.kind === "trip" ? `/trip?id=${r.id}` : `/route?id=${r.id}`);
    } catch (e) { console.error(e); toast(t("copy.error")); setSaving(false); }
  };

  const p = link?.payload || {};
  const routes = link?.kind === "route" ? (p.route ? [p.route] : []) : p.routes || [];
  const km = routes.reduce((s, r) => s + (Number(r.distance_km) || 0), 0);
  const placeByKey = new Map((p.places || []).map((x) => [x.key, x]));
  const steps = [...(p.steps || [])].sort((a, b) => (a.visited_on || "").localeCompare(b.visited_on || "") || (a.details?.order || 0) - (b.details?.order || 0));
  const countries = [...new Set((p.places || []).map((x) => x.country_code).filter(Boolean))];
  const start = link?.kind === "route" ? p.route?.date : p.trip?.start_date;
  const end = link?.kind === "route" ? null : p.trip?.end_date;

  return (
    <main className="screen no-nav">
      <header className="topbar">
        <Link href="/" className="row gap-8" style={{ color: "var(--text)", alignItems: "center" }}><Logo size={30} /><b>Experiences</b></Link>
      </header>

      {state === "loading" && <p className="muted">{t("copy.loading")}</p>}

      {state === "login" && (
        <section className="card col gap-12">
          <h1 style={{ fontSize: 22, margin: 0 }}>{t("copy.inviteTitle")}</h1>
          <p className="muted small" style={{ margin: 0, lineHeight: 1.5 }}>{t("copy.loginText")}</p>
          <Link href="/welcome" className="btn btn-primary btn-lg">{t("copy.signup")}</Link>
          <Link href="/welcome?mode=login" className="btn btn-ghost">{t("copy.login")}</Link>
        </section>
      )}

      {(state === "expired" || state === "not_found" || state === "error") && (
        <section className="card col gap-12">
          <h1 style={{ fontSize: 20, margin: 0 }}>{t(`copy.${state}Title`)}</h1>
          <p className="muted small" style={{ margin: 0, lineHeight: 1.5 }}>{t(`copy.${state}Text`)}</p>
          <Link href="/" className="btn btn-ghost">{t("copy.toAtlas")}</Link>
        </section>
      )}

      {state === "ok" && link && (
        <>
          <section className="col gap-6">
            <span className="kicker" style={{ color: "var(--accent)" }}>{link.sender ? t(link.kind === "trip" ? "copy.fromTrip" : "copy.fromRoute", { name: link.sender }) : t(link.kind === "trip" ? "copy.aTrip" : "copy.aRoute")}</span>
            <h1 style={{ fontSize: 26, margin: 0 }}>{link.title}</h1>
            <span className="muted small">{[start && fmtDate(start) + (end && end !== start ? ` – ${fmtDate(end)}` : ""), countries.map(flag).join(" ")].filter(Boolean).join(" · ")}</span>
          </section>
          <div className="row gap-8 wrap">
            {link.kind === "trip" && <span className="tag">{steps.length === 1 ? t("itinerary.stepsOne") : t("itinerary.stepsN", { n: steps.length })}</span>}
            {km > 0 && <span className="tag">{fmtNum(Math.round(km))} km GPS</span>}
          </div>
          {link.kind === "trip" && steps.length > 0 && (
            <div className="list-card">
              {steps.slice(0, 12).map((s, i) => {
                const pl = placeByKey.get(s.place);
                return (
                  <div key={i} className="list-row gap-10">
                    <span className="tiny muted" style={{ width: 64, flex: "none" }}>{s.visited_on && fmtDate(s.visited_on, { day: "numeric", month: "short" })}</span>
                    <span className="flex1 min0 ellipsis">{pl ? (lang === "it" && pl.name_it) || pl.name_en : "?"}</span>
                    <span className="tiny muted">{flag(pl?.country_code)}</span>
                  </div>
                );
              })}
              {steps.length > 12 && <div className="list-row tiny muted">{t("copy.more_n", { n: steps.length - 12 })}</div>}
            </div>
          )}
          {routes.map((r, i) => (
            <div key={i} className="card row gap-10" style={{ alignItems: "center" }}>
              <Icon name={r.type === "hike" ? "boot" : r.type || "route"} size={18} />
              <span className="flex1 min0 ellipsis">{r.name}</span>
              <span className="tiny muted">{fmtNum(Math.round(Number(r.distance_km) || 0))} km</span>
            </div>
          ))}
          <p className="tiny muted" style={{ margin: 0, lineHeight: 1.45 }}>{t("copy.acceptNote")}</p>
          {link.own ? <p className="small muted" style={{ margin: 0 }}>{t("copy.own")}</p>
            : done ? <Link href={done.kind === "trip" ? `/trip?id=${done.id}` : `/route?id=${done.id}`} className="btn btn-ghost btn-lg">{t("copy.alreadyAdded")}</Link>
            : <button className="btn btn-primary btn-lg" disabled={saving} onClick={accept}><Icon name="plus" size={18} stroke={2.4} />{saving ? t("copy.adding") : t("copy.accept")}</button>}
          <p className="tiny muted" style={{ margin: 0, textAlign: "center" }}>{t("copy.expires", { date: fmtDate(String(link.expires_at).slice(0, 10)) })}</p>
        </>
      )}
    </main>
  );
}

export default function Page() {
  return <Suspense><CopyLanding /></Suspense>;
}

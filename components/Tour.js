"use client";
// Tutorial al primo avvio (2.2): benvenuto, 6 passaggi che evidenziano la home, poi "I tuoi primi passi".
// Si vede una volta per dispositivo (settings.tourDone); si rivede da Impostazioni → "Rivedi il tutorial".
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import Icon from "./Icon";
import Logo from "./Logo";
import { useI18n } from "@/lib/i18n";
import { updateSettings } from "@/lib/settings";
import { CROSSED_COLOR } from "@/lib/categories";

// Cosa evidenzia ogni passaggio. "globe" = cerchio al centro, fra la parte alta e la parte bassa della home.
const STEPS = [
  { key: "globe", target: "globe" },
  { key: "add", target: ".bottom-nav .nav-fab", round: true },
  { key: "filters", target: ".map-overlay-bottom .chips" },
  { key: "counters", target: ".home-overlay .tiles" },
  { key: "trips", target: '.bottom-nav a[href="/trips"]' },
  { key: "stats", target: '.bottom-nav a[href="/stats"]' },
];
const PAD = 8;

function globeRect() {
  const top = document.querySelector(".map-overlay-top")?.getBoundingClientRect();
  const bottom = document.querySelector(".map-overlay-bottom")?.getBoundingClientRect();
  const y0 = top ? top.bottom : 120;
  const y1 = bottom ? bottom.top : window.innerHeight - 160;
  const d = Math.max(120, Math.min(window.innerWidth - 48, y1 - y0 - 16, 420));
  const cx = window.innerWidth / 2, cy = (y0 + y1) / 2;
  return { left: cx - d / 2, top: cy - d / 2, width: d, height: d, circle: true };
}

function rectFor(step) {
  if (step.target === "globe") return globeRect();
  const el = document.querySelector(step.target);
  if (!el) return null;
  const r = el.getBoundingClientRect();
  if (!r.width) return null;
  return { left: r.left - PAD, top: r.top - PAD, width: r.width + PAD * 2, height: r.height + PAD * 2, round: step.round };
}

export default function Tour({ name, hasPlaces, hasTrips = false, hasGoals, onClose }) {
  const { t } = useI18n();
  const [step, setStep] = useState(-1); // -1 benvenuto, 0..5 passaggi, 6 primi passi
  const [rect, setRect] = useState(null);
  const [tipTop, setTipTop] = useState(0);
  const tipRef = useRef(null);
  const nextRef = useRef(null);

  const finish = useCallback(() => { updateSettings({ tourDone: true }); onClose?.(); }, [onClose]);

  // posizione del riquadro evidenziato (salta i passaggi il cui elemento non c'è)
  const measure = useCallback(() => {
    if (step < 0 || step >= STEPS.length) { setRect(null); return; }
    const r = rectFor(STEPS[step]);
    setRect(r);
  }, [step]);

  useLayoutEffect(() => { measure(); }, [measure]);
  useEffect(() => {
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [measure]);

  // fumetto sotto il riquadro se c'è spazio, altrimenti sopra
  useLayoutEffect(() => {
    if (!rect || !tipRef.current) return;
    const h = tipRef.current.offsetHeight, vh = window.innerHeight;
    const below = rect.top + rect.height + 14;
    setTipTop(below + h < vh - 12 ? below : Math.max(12, rect.top - h - 14));
  }, [rect, step]);

  useEffect(() => { nextRef.current?.focus(); }, [step]);
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") finish();
      if (e.key === "ArrowRight" && step < STEPS.length) setStep((s) => s + 1);
      if (e.key === "ArrowLeft" && step > 0 && step < STEPS.length) setStep((s) => s - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [finish, step]);

  // passaggio senza elemento (es. home vuota): si va avanti da soli
  useEffect(() => {
    if (step >= 0 && step < STEPS.length && rect === null && !rectFor(STEPS[step])) setStep((s) => s + 1);
  }, [rect, step]);

  if (step === -1)
    return (
      <div className="tour-full tour-welcome" role="dialog" aria-modal="true" aria-labelledby="tour-w-title">
        <div className="tour-welcome-art"><Logo size={96} /></div>
        <div className="col gap-12 tour-welcome-text">
          <span className="kicker" style={{ color: "var(--accent)" }}>{t("tour.welcomeKicker")}</span>
          <h1 id="tour-w-title">{name ? t("tour.welcomeTitleName", { name }) : t("tour.welcomeTitle")}</h1>
          <p className="muted" style={{ margin: 0, lineHeight: 1.5 }}>{t("tour.welcomeText")}</p>
          <button ref={nextRef} className="btn btn-primary btn-lg" onClick={() => setStep(0)}>{t("tour.start")}</button>
          <button className="link-btn" style={{ alignSelf: "center", color: "var(--text-2)", height: 36 }} onClick={finish}>{t("tour.skipAll")}</button>
        </div>
      </div>
    );

  if (step >= STEPS.length) {
    const items = [
      { href: "/add", icon: "plus", key: "first1", done: hasPlaces },
      { href: "/trip?new=1", icon: "suitcase", key: "first2", done: hasTrips },
      { href: "/trips?tab=goals", icon: "flag", key: "first3", done: hasGoals },
    ];
    return (
      <div className="tour-full tour-dim" role="dialog" aria-modal="true" aria-labelledby="tour-f-title">
        <div className="tour-card col gap-12">
          <div className="col gap-4">
            <span className="kicker" style={{ color: "var(--accent)" }}>{t("tour.firstKicker")}</span>
            <h2 id="tour-f-title">{t("tour.firstTitle")}</h2>
          </div>
          <div className="col gap-8">
            {items.map((it) => (
              <Link key={it.key} href={it.href} className={"tour-check" + (it.done ? " done" : "")} onClick={finish}>
                <span className="tour-check-dot">{it.done && <Icon name="check" size={14} stroke={2.6} />}</span>
                <span className="col flex1 min0"><span style={{ fontWeight: 600 }}>{t(`tour.${it.key}`)}</span><span className="tiny muted">{t(`tour.${it.key}Note`)}</span></span>
                <Icon name={it.icon} size={18} />
              </Link>
            ))}
          </div>
          {/* il pulsante grande propone il primo passo non ancora fatto */}
          {(() => {
            const next = items.find((it) => !it.done);
            return next
              ? <Link ref={nextRef} href={next.href} className="btn btn-primary btn-lg" onClick={finish}>{t(`tour.${next.key}`)}</Link>
              : <button ref={nextRef} className="btn btn-primary btn-lg" onClick={finish}>{t("tour.allDone")}</button>;
          })()}
          <button className="link-btn" style={{ alignSelf: "center", color: "var(--text-2)", height: 36 }} onClick={finish}>{t("tour.later")}</button>
        </div>
      </div>
    );
  }

  const s = STEPS[step];
  const gestures = t(`tour.${s.key}Tags`);
  const tags = typeof gestures === "string" && gestures !== `tour.${s.key}Tags` ? gestures.split("|") : [];
  return (
    <div className="tour-layer" role="dialog" aria-modal="true" aria-labelledby="tour-step-title">
      <div className="tour-block" onClick={() => setStep(step + 1)} />
      {rect && (
        <div className="tour-spot" style={{ left: rect.left, top: rect.top, width: rect.width, height: rect.height, borderRadius: rect.circle ? "50%" : rect.round ? 22 : 18 }} />
      )}
      <div ref={tipRef} className="tour-tip" style={{ top: tipTop }}>
        <div className="row between">
          <span className="tour-count">{step + 1} / {STEPS.length}</span>
          <button className="link-btn" style={{ color: "var(--text-2)" }} onClick={finish}>{t("tour.skip")}</button>
        </div>
        <h2 id="tour-step-title">{t(`tour.${s.key}Title`)}</h2>
        <p>{t(`tour.${s.key}Text`)}</p>
        {s.key === "globe" && (
          <div className="row wrap gap-12 tiny muted">
            <span className="row gap-6"><i className="tour-legend" style={{ background: "var(--accent)" }} />{t("home.legendPast")}</span>
            <span className="row gap-6"><i className="tour-legend" style={{ background: "var(--future)" }} />{t("home.legendNew")}</span>
            <span className="row gap-6"><i className="tour-legend" style={{ background: CROSSED_COLOR }} />{t("home.legendCrossed")}</span>
          </div>
        )}
        {tags.length > 0 && <div className="row wrap gap-6">{tags.map((g) => <span key={g} className="tour-tag">{g}</span>)}</div>}
        <div className="row between" style={{ marginTop: 4 }}>
          <div className="tour-dots" aria-hidden="true">{STEPS.map((_, i) => <i key={i} className={i === step ? "on" : ""} />)}</div>
          <div className="row gap-8">
            {step > 0 && <button className="btn btn-ghost btn-small" onClick={() => setStep(step - 1)}>{t("tour.back")}</button>}
            <button ref={nextRef} className="btn btn-primary btn-small" onClick={() => setStep(step + 1)}>{step === STEPS.length - 1 ? t("tour.done") : t("tour.next")}</button>
          </div>
        </div>
      </div>
    </div>
  );
}

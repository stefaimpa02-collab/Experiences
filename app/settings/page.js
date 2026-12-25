"use client";
// Impostazioni: lingua, preferenze e backup dei dati
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Icon from "@/components/Icon";
import { toast } from "@/components/Toast";
import { useI18n } from "@/lib/i18n";
import { profileFields, useSettings, updateSettings } from "@/lib/settings";
import { clearAll, exportAll, importAll } from "@/lib/db";
import { loadSample } from "@/lib/sample";
import { syncBadges } from "@/lib/stats";
import { loadCountries } from "@/lib/geo";
import { clearOutbox, saveProfile, signOut, useSync } from "@/lib/sync";
import { resetSettings } from "@/lib/settings";
import AccountCard from "@/components/AccountCard";
import { localDay } from "@/lib/dates";
import { ANDROID_VERSION, APP_VERSION, inAndroidApp } from "@/lib/feedback";

function Switch({ checked, onChange, label }) {
  return <button role="switch" aria-checked={checked} aria-label={label} className="switch" onClick={() => onChange(!checked)} />;
}

export default function Settings() {
  const { t, lang, setLang, fmtDate } = useI18n();
  const [android, setAndroid] = useState(false); // aperta dall'app di Google Play: mostra anche la sua versione
  useEffect(() => { setAndroid(inAndroidApp()); }, []);
  const s = useSettings();
  const router = useRouter();
  const sync = useSync();
  const fileRef = useRef(null);

  // Esci: con l'account nel cloud i dati restano lì e tornano al prossimo accesso;
  // senza account (solo dispositivo) uscire cancella profilo e dati da qui, quindi si chiede conferma.
  const leave = async () => {
    if (sync.user) {
      let ok = await signOut();
      if (!ok && confirm(t("account.unsentConfirm"))) ok = await signOut({ force: true });
      if (!ok) return;
    } else {
      if (!confirm(t("settings.signOutLocalConfirm"))) return;
      await clearAll();
      clearOutbox(); // anche la coda delle modifiche da inviare: era di questo profilo
      try { localStorage.removeItem("exp.recording"); } catch {}
      resetSettings();
    }
    router.replace("/welcome");
  };

  // nome e cognome: sul dispositivo e nel profilo cloud (l'email cambia solo con un nuovo accesso)
  const editProfile = (patch) => {
    const next = { ...s, ...patch };
    updateSettings({ ...patch, name: [next.firstName, next.lastName].filter(Boolean).join(" ") });
    saveProfile(profileFields(next));
  };

  const doExport = async () => {
    const json = await exportAll();
    const url = URL.createObjectURL(new Blob([JSON.stringify(json)], { type: "application/json" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: `experiences-backup-${localDay()}.json` });
    a.click();
    URL.revokeObjectURL(url);
  };

  const doImport = async (file) => {
    if (!file) return;
    try {
      await importAll(JSON.parse(await file.text()));
      toast(t("settings.imported"));
    } catch (e) {
      toast(String(e.message || e));
    }
  };

  return (
    <main className="screen no-nav">
      <header className="topbar">
        <button className="icon-btn" aria-label={t("settings.back")} onClick={() => router.back()}><Icon name="back" /></button>
        <h1>{t("settings.title")}</h1>
      </header>

      <section className="card col gap-10">
        <div className="row gap-12">
          <span className="medal" style={{ width: 52, height: 52, background: "var(--accent-soft)", color: "var(--accent)", fontFamily: "var(--font-head)", fontWeight: 700, fontSize: 20 }}>{(s.firstName || s.name || "E").slice(0, 1).toUpperCase()}</span>
          <span className="col flex1 min0">
            <span className="ellipsis" style={{ fontWeight: 600 }}>{[s.firstName, s.lastName].filter(Boolean).join(" ") || s.name}</span>
            <span className="tiny muted ellipsis">{s.email}</span>
          </span>
        </div>
        <div className="row gap-10">
          <label className="field flex1 min0">
            <span className="tiny muted">{t("auth.firstName")}</span>
            <input className="input" style={{ height: 40 }} autoComplete="given-name" value={s.firstName} onChange={(e) => editProfile({ firstName: e.target.value })} />
          </label>
          <label className="field flex1 min0">
            <span className="tiny muted">{t("auth.lastName")}</span>
            <input className="input" style={{ height: 40 }} autoComplete="family-name" value={s.lastName} onChange={(e) => editProfile({ lastName: e.target.value })} />
          </label>
        </div>
      </section>

      <AccountCard />

      <fieldset className="col gap-8">
        <legend className="section-label">{t("settings.language")}</legend>
        <div className="list-card">
          {[["en", "English"], ["it", "Italiano"]].map(([code, label]) => (
            <label key={code} className="list-row" style={{ minHeight: 56, cursor: "pointer" }}>
              <input type="radio" name="lang" checked={lang === code} onChange={() => setLang(code)} style={{ width: 20, height: 20, accentColor: "var(--accent)", margin: 0 }} />
              <span className="flex1 col"><span style={{ fontWeight: 600 }}>{label}</span>{code === "en" && <span className="tiny muted">{t("settings.default")}</span>}</span>
              <span className="tiny muted" style={{ fontWeight: 600 }}>{code.toUpperCase()}</span>
            </label>
          ))}
        </div>
        <span className="tiny muted" style={{ lineHeight: 1.4 }}>{t("settings.langNote")}</span>
      </fieldset>

      <section className="col gap-8">
        <span className="section-label">{t("settings.prefs")}</span>
        <div className="list-card">
          {/* tema: scuro (quello di sempre) o D · Spazio e cielo (chiaro) */}
          <div className="list-row">
            <span className="flex1">{t("settings.theme")}</span>
            <div className="segmented" role="group" aria-label={t("settings.theme")}>
              <button aria-pressed={s.theme !== "sky"} onClick={() => updateSettings({ theme: "dark" })}>{t("settings.themeDark")}</button>
              <button aria-pressed={s.theme === "sky"} onClick={() => updateSettings({ theme: "sky" })}>{t("settings.themeSky")}</button>
            </div>
          </div>
          <label className="list-row">
            <span className="flex1">{t("settings.distance")}</span>
            <select className="input" style={{ width: "auto", height: 36, border: 0, background: "transparent", color: "var(--text-2)" }} value={s.units} onChange={(e) => updateSettings({ units: e.target.value })}>
              <option value="km">{t("settings.km")}</option>
              <option value="mi">{t("settings.mi")}</option>
            </select>
          </label>
          <Link href="/categories" className="list-row" style={{ color: "var(--text)" }}>
            <Icon name="tag" size={18} /><span className="flex1">{t("catMgmt.title")}</span>
            <span className="tiny muted">{t("settings.categoriesNote")}</span><Icon name="chevron" size={16} />
          </Link>
          <button className="list-row" style={{ width: "100%", border: 0, background: "transparent", textAlign: "left", color: "var(--text)" }} onClick={() => { updateSettings({ tourDone: false }); router.push("/"); }}>
            <Icon name="globe" size={18} /><span className="flex1">{t("tour.replay")}</span><Icon name="chevron" size={16} />
          </button>
          <div className="list-row"><span className="flex1">{t("settings.dateFormat")}</span><span className="muted small">{fmtDate(localDay())}</span></div>
          <div className="list-row"><span className="flex1">{t("settings.badgeNotifications")}</span><Switch checked={s.badgeNotifications} label={t("settings.badgeNotifications")} onChange={(v) => updateSettings({ badgeNotifications: v })} /></div>
          <div className="list-row" style={{ padding: "10px 14px" }}>
            <span className="flex1 col gap-4"><span>{t("settings.autoRotate")}</span><span className="tiny muted">{t("settings.autoRotateNote")}</span></span>
            <Switch checked={s.autoRotate} label={t("settings.autoRotate")} onChange={(v) => updateSettings({ autoRotate: v })} />
          </div>
        </div>
      </section>

      <section className="col gap-8">
        <span className="section-label">{t("feedback.section")}</span>
        <div className="list-card">
          <Link href="/feedback" className="list-row" style={{ color: "var(--text)", padding: "10px 14px" }}>
            <Icon name="edit" size={18} /><span className="flex1 col gap-4"><span>{t("feedback.title")}</span><span className="tiny muted">{t("feedback.settingsNote")}</span></span><Icon name="chevron" size={16} />
          </Link>
        </div>
      </section>

      <section className="col gap-8">
        <span className="section-label">{t("settings.data")}</span>
        <span className="tiny muted" style={{ lineHeight: 1.4 }}>{t("settings.dataNote")}</span>
        <div className="row gap-8">
          <button className="btn btn-ghost flex1" onClick={doExport}>{t("settings.export")}</button>
          <button className="btn btn-ghost flex1" onClick={() => fileRef.current?.click()}>{t("settings.import")}</button>
          <input ref={fileRef} type="file" accept="application/json" hidden onChange={(e) => { doImport(e.target.files?.[0]); e.target.value = ""; }} />
        </div>
        <Link href="/import" className="btn btn-ghost"><Icon name="upload" size={16} />{t("import.settingsLink")}</Link>
        <button className="btn btn-ghost" onClick={async () => { await loadSample(lang); await syncBadges(await loadCountries()); toast(t("settings.sampleDone")); }}>{t("settings.sample")}</button>
        <button className="btn btn-danger" onClick={async () => { if (confirm(t("settings.confirmReset"))) await clearAll(); }}>{t("settings.reset")}</button>
      </section>

      <section className="col gap-8">
        <button className="btn btn-ghost btn-lg" onClick={leave}><Icon name="back" size={18} />{t("settings.signOut")}</button>
        <span className="tiny muted" style={{ lineHeight: 1.4, textAlign: "center" }}>{sync.user ? t("account.signOutNote") : t("settings.signOutLocalNote")}</span>
      </section>

      <p className="small" style={{ margin: 0, textAlign: "center" }}>
        <Link href="/privacy" className="link-btn">{t("settings.privacy")}</Link>{" · "}
        <Link href="/terms" className="link-btn">{t("settings.terms")}</Link>
      </p>
      <p className="signature">Experiences {APP_VERSION} · <em>S.I.</em>{android && <span className="tiny muted" style={{ display: "block", fontFamily: "var(--font-body)", fontStyle: "normal", marginTop: 4 }}>{t("settings.androidApp", { v: ANDROID_VERSION })}</span>}</p>
    </main>
  );
}

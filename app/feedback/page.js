"use client";
// 2.6 – Impostazioni › Aiutaci a migliorare: suggerimenti, cose che non funzionano, altro
import { useEffect, useState } from "react";
import Link from "next/link";
import Icon from "@/components/Icon";
import { toast } from "@/components/Toast";
import { useI18n } from "@/lib/i18n";
import { useSettings } from "@/lib/settings";
import { useSync } from "@/lib/sync";
import { CONTACT } from "@/lib/legal";
import { deviceInfo, myFeedback, sendFeedback } from "@/lib/feedback";

const KINDS = [
  { key: "idea", icon: "star" },
  { key: "bug", icon: "flag" },
  { key: "other", icon: "edit" },
];

export default function Feedback() {
  const { t, lang, fmtDate } = useI18n();
  const settings = useSettings();
  const sync = useSync();
  const [kind, setKind] = useState("idea");
  const [message, setMessage] = useState("");
  const [withDevice, setWithDevice] = useState(true);
  const [contactOk, setContactOk] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState([]);

  useEffect(() => { if (sync.user) myFeedback().then(setSent).catch(() => {}); }, [sync.user]);

  const text = message.trim();
  const send = async () => {
    setSending(true); setError("");
    try {
      await sendFeedback({ kind, message: text, contactOk, device: withDevice ? deviceInfo(settings, lang) : null });
      setMessage("");
      toast(t("feedback.thanks"));
      myFeedback().then(setSent).catch(() => {});
    } catch (e) {
      console.error(e);
      setError(String(e?.message || "").includes("row-level security") ? t("feedback.tooMany") : t("feedback.error"));
    }
    setSending(false);
  };
  // senza account nel cloud: si scrive un'email
  const mailto = `mailto:${CONTACT}?subject=${encodeURIComponent(`Experiences – ${t(`feedback.kinds.${kind}`)}`)}&body=${encodeURIComponent(text + (withDevice ? `\n\n---\n${JSON.stringify(deviceInfo(settings, lang))}` : ""))}`;

  return (
    <main className="screen no-nav">
      <header className="topbar">
        <Link href="/settings" className="icon-btn" aria-label={t("settings.back")} style={{ color: "var(--text)" }}><Icon name="back" /></Link>
        <h1>{t("feedback.title")}</h1>
      </header>
      <p className="muted small" style={{ margin: 0, lineHeight: 1.5 }}>{t("feedback.intro")}</p>

      <fieldset className="col gap-8" style={{ border: 0, padding: 0, margin: 0 }}>
        <legend className="section-label">{t("feedback.kind")}</legend>
        <div className="row gap-8 wrap">
          {KINDS.map((k) => (
            <button key={k.key} className="chip" aria-pressed={kind === k.key} onClick={() => setKind(k.key)}><Icon name={k.icon} size={14} /> {t(`feedback.kinds.${k.key}`)}</button>
          ))}
        </div>
      </fieldset>

      <label className="field">
        <span className="label">{t("feedback.message")}</span>
        <textarea className="input" rows={6} maxLength={4000} value={message} placeholder={t(`feedback.ph.${kind}`)} onChange={(e) => setMessage(e.target.value)} style={{ height: "auto", minHeight: 140, padding: 12, resize: "vertical", lineHeight: 1.45 }} />
        <span className="tiny muted" style={{ textAlign: "right" }}>{message.length}/4000</span>
      </label>

      <div className="list-card">
        <label className="list-row" style={{ padding: "10px 14px" }}>
          <span className="flex1 col gap-4"><span className="small">{t("feedback.withDevice")}</span><span className="tiny muted">{t("feedback.withDeviceNote")}</span></span>
          <input type="checkbox" checked={withDevice} onChange={(e) => setWithDevice(e.target.checked)} style={{ width: 20, height: 20, accentColor: "var(--accent)" }} />
        </label>
        {sync.user && (
          <label className="list-row" style={{ padding: "10px 14px" }}>
            <span className="flex1 col gap-4"><span className="small">{t("feedback.contactOk")}</span><span className="tiny muted">{t("feedback.contactOkNote")}</span></span>
            <input type="checkbox" checked={contactOk} onChange={(e) => setContactOk(e.target.checked)} style={{ width: 20, height: 20, accentColor: "var(--accent)" }} />
          </label>
        )}
      </div>

      {error && <p className="small" style={{ color: "var(--danger, #e5534b)", margin: 0 }}>{error}</p>}
      {sync.user
        ? <button className="btn btn-primary btn-lg" disabled={text.length < 5 || sending} onClick={send}>{sending ? t("feedback.sending") : t("feedback.send")}</button>
        : <>
            <a className="btn btn-primary btn-lg" aria-disabled={text.length < 5} href={text.length < 5 ? undefined : mailto} style={text.length < 5 ? { opacity: 0.5, pointerEvents: "none" } : undefined}>{t("feedback.sendMail")}</a>
            <span className="tiny muted" style={{ lineHeight: 1.4 }}>{t("feedback.noCloud")}</span>
          </>}

      {sent.length > 0 && (
        <section className="col gap-8">
          <span className="section-label">{t("feedback.mine")}</span>
          <div className="list-card">
            {sent.map((f) => (
              <div key={f.id} className="list-row" style={{ padding: "10px 14px", alignItems: "flex-start" }}>
                <span className="col flex1 min0 gap-4">
                  <span className="tiny muted">{t(`feedback.kinds.${f.kind}`)} · {fmtDate(f.created_at.slice(0, 10))}</span>
                  <span className="small" style={{ overflow: "hidden", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical" }}>{f.message}</span>
                </span>
                <span className="tag" style={{ flex: "none" }}>{t(`feedback.status.${f.status}`)}</span>
              </div>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}

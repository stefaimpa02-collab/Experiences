"use client";
// Account: accesso con link via email e stato della sincronizzazione
import { useState } from "react";
import Icon from "./Icon";
import { useI18n } from "@/lib/i18n";
import { signInWithEmail, signOut, syncNow, useSync } from "@/lib/sync";

export default function AccountCard() {
  const { t, fmtDate } = useI18n();
  const s = useSync();
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (!s.configured)
    return (
      <section className="col gap-8">
        <span className="section-label">{t("account.title")}</span>
        <p className="empty" style={{ textAlign: "left", margin: 0 }}>{t("account.notConfigured")}</p>
      </section>
    );

  if (!s.ready) return null;

  if (!s.user)
    return (
      <section className="col gap-8">
        <span className="section-label">{t("account.title")}</span>
        <form
          className="card col gap-10"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setError("");
            try { await signInWithEmail(email.trim()); setSent(true); } catch (err) { setError(err.message || String(err)); }
            setBusy(false);
          }}
        >
          <span className="small" style={{ lineHeight: 1.45 }}>{t("account.intro")}</span>
          {sent ? (
            <p className="small" role="status" style={{ margin: 0, color: "var(--accent)" }}>{t("account.sent", { email })}</p>
          ) : (
            <>
              <label className="field">
                <span className="label">{t("account.email")}</span>
                <input className="input" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
              </label>
              <button className="btn btn-primary" disabled={busy || !email.includes("@")}>{t("account.send")}</button>
            </>
          )}
          {error && <p role="alert" className="small" style={{ margin: 0, color: "var(--danger)" }}>{error}</p>}
        </form>
      </section>
    );

  return (
    <section className="col gap-8">
      <span className="section-label">{t("account.title")}</span>
      <div className="list-card">
        <div className="list-row" style={{ minHeight: 56 }}>
          <span style={{ color: "var(--accent)" }}><Icon name="check" size={18} /></span>
          <span className="col flex1 min0">
            <span className="tiny muted">{t("account.signedInAs")}</span>
            <span className="ellipsis" style={{ fontWeight: 600 }}>{s.user.email}</span>
          </span>
        </div>
        <div className="list-row" style={{ minHeight: 56 }}>
          <span className="col flex1">
            <span>{s.syncing ? t("account.syncing") : s.error ? t("account.error") : t("account.synced")}</span>
            <span className="tiny muted">
              {s.lastSync ? t("account.lastSync", { date: fmtDate(s.lastSync, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) }) : ""}
              {s.pending > 0 ? ` · ${t("account.pending", { n: s.pending })}` : ""}
            </span>
            {s.error && <span className="tiny" style={{ color: "var(--danger)" }}>{s.error}</span>}
          </span>
          <button className="btn btn-ghost btn-small" disabled={s.syncing} onClick={() => syncNow()}>{t("account.syncNow")}</button>
        </div>
      </div>
      <button className="btn btn-ghost" onClick={() => signOut()}>{t("account.signOut")}</button>
      <span className="tiny muted" style={{ lineHeight: 1.4 }}>{t("account.signOutNote")}</span>
    </section>
  );
}

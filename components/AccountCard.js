"use client";
// Account: accesso con email e password, stato della sincronizzazione, cambio password, eliminazione dell'account (2.0)
import { useState } from "react";
import { useRouter } from "next/navigation";
import Icon from "./Icon";
import { useI18n } from "@/lib/i18n";
import { profileFields, useSettings } from "@/lib/settings";
import { deleteAccount, signInWithPassword, signUpWithPassword, syncNow, updatePassword, useSync } from "@/lib/sync";
import { toast } from "./Toast";

const MIN_PW = 8;

function errText(err, t) {
  const code = err?.code || "";
  const msg = (err?.message || "").toLowerCase();
  if (code === "invalid_credentials" || msg.includes("invalid login")) return t("auth.wrongPassword");
  if (code === "email_not_confirmed" || msg.includes("not confirmed")) return t("auth.notConfirmed");
  if (code === "already_registered" || code === "user_already_exists") return t("auth.alreadyRegistered");
  return err?.message || String(err);
}

export default function AccountCard() {
  const { t, fmtDate } = useI18n();
  const router = useRouter();
  const s = useSync();
  const settings = useSettings();
  const [mode, setMode] = useState("login"); // login | create
  const [email, setEmail] = useState(settings.email || "");
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [changing, setChanging] = useState(false);
  const [deleting, setDeleting] = useState(false); // pannello "Elimina account" aperto
  const [word, setWord] = useState("");

  if (!s.configured)
    return (
      <section className="col gap-8">
        <span className="section-label">{t("account.title")}</span>
        <p className="empty" style={{ textAlign: "left", margin: 0 }}>{t("account.notConfigured")}</p>
      </section>
    );

  if (!s.ready) return null;

  const run = async (fn) => {
    setBusy(true);
    setError("");
    try { await fn(); } catch (err) { setError(errText(err, t)); }
    setBusy(false);
  };

  if (!s.user)
    return (
      <section className="col gap-8">
        <span className="section-label">{t("account.title")}</span>
        <form
          className="card col gap-10"
          onSubmit={(e) => {
            e.preventDefault();
            if (mode === "login") run(() => signInWithPassword(email.trim().toLowerCase(), pw));
            else run(async () => {
              const { needsConfirm } = await signUpWithPassword(email.trim().toLowerCase(), pw, profileFields({ ...settings, email: email.trim().toLowerCase() }));
              if (needsConfirm) setNotice(t("auth.confirmSent", { email: email.trim() }));
            });
          }}
        >
          <span className="small" style={{ lineHeight: 1.45 }}>{mode === "login" ? t("account.intro") : t("account.createIntro")}</span>
          {notice ? (
            <p className="small" role="status" style={{ margin: 0, color: "var(--accent)" }}>{notice}</p>
          ) : (
            <>
              <label className="field">
                <span className="label">{t("auth.email")}</span>
                <input className="input" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
              </label>
              <label className="field">
                <span className="label">{t("auth.password")}</span>
                <input className="input" type="password" required minLength={mode === "create" ? MIN_PW : 1} autoComplete={mode === "login" ? "current-password" : "new-password"} value={pw} onChange={(e) => setPw(e.target.value)} />
              </label>
              {mode === "create" && (
                <label className="field">
                  <span className="label">{t("auth.password2")}</span>
                  <input className="input" type="password" required minLength={MIN_PW} autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} />
                </label>
              )}
              <button
                className="btn btn-primary"
                disabled={busy || !email.includes("@") || !pw || (mode === "create" && (pw.length < MIN_PW || pw !== pw2))}
              >
                {mode === "login" ? t("auth.login") : t("account.create")}
              </button>
              <div className="row between">
                <button type="button" className="link-btn" onClick={() => { setMode(mode === "login" ? "create" : "login"); setError(""); }}>
                  {mode === "login" ? t("account.noAccountYet") : t("account.haveAccount")}
                </button>
                {mode === "login" && <button type="button" className="link-btn" onClick={() => router.push("/welcome?mode=forgot")}>{t("auth.forgot")}</button>}
              </div>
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
            {/* M-04: "Sincronizzato" solo se non resta niente da inviare */}
            <span>{s.syncing ? t("account.syncing") : s.error ? t("account.error") : s.stuck > 0 ? t("account.notAll") : s.pending > 0 ? t("account.waiting") : t("account.synced")}</span>
            <span className="tiny muted">
              {s.lastSync ? t("account.lastSync", { date: fmtDate(s.lastSync, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) }) : ""}
              {s.pending > 0 ? `${s.lastSync ? " · " : ""}${s.pending === 1 ? t("account.pendingOne") : t("account.pending", { n: s.pending })}` : ""}
            </span>
            {s.stuck > 0 && <span className="tiny" style={{ color: "var(--danger)", lineHeight: 1.4 }}>{s.stuck === 1 ? t("account.stuckOne") : t("account.stuck", { n: s.stuck })}</span>}
            {s.error && <span className="tiny" style={{ color: "var(--danger)" }}>{s.error}</span>}
          </span>
          <button className="btn btn-ghost btn-small" disabled={s.syncing} onClick={() => syncNow()}>{t("account.syncNow")}</button>
        </div>
        {!changing ? (
          <button className="list-row" style={{ minHeight: 52, width: "100%", background: "transparent", border: 0, color: "var(--text)", textAlign: "left" }} onClick={() => setChanging(true)}>
            <span className="flex1">{t("account.changePassword")}</span>
            <Icon name="chevron" size={16} />
          </button>
        ) : (
          <form
            className="col gap-10"
            style={{ padding: 14 }}
            onSubmit={(e) => {
              e.preventDefault();
              run(async () => { await updatePassword(pw); toast(t("auth.pwChanged")); setChanging(false); setPw(""); setPw2(""); });
            }}
          >
            <label className="field">
              <span className="label">{t("auth.newPassword")}</span>
              <input className="input" type="password" required minLength={MIN_PW} autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} />
            </label>
            <label className="field">
              <span className="label">{t("auth.password2")}</span>
              <input className="input" type="password" required minLength={MIN_PW} autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} />
            </label>
            <div className="row gap-10">
              <button type="button" className="btn btn-ghost flex1" onClick={() => setChanging(false)}>{t("visit.cancel")}</button>
              <button className="btn btn-primary flex1" disabled={busy || pw.length < MIN_PW || pw !== pw2}>{t("auth.savePassword")}</button>
            </div>
            {error && <p role="alert" className="small" style={{ margin: 0, color: "var(--danger)" }}>{error}</p>}
          </form>
        )}
      </div>

      {/* Eliminazione dell'account: per sempre, su tutti i dispositivi. Si conferma scrivendo ELIMINA / DELETE */}
      {!deleting ? (
        <button className="btn btn-ghost" style={{ color: "var(--danger)" }} onClick={() => { setDeleting(true); setWord(""); setError(""); }}>
          {t("account.deleteTitle")}
        </button>
      ) : (
        <form
          className="card col gap-10"
          style={{ borderColor: "var(--danger)" }}
          onSubmit={(e) => {
            e.preventDefault();
            if (word.trim().toUpperCase() !== t("account.deleteWord")) return;
            run(async () => {
              try { await deleteAccount(); }
              catch (err) { if (err?.code === "offline") throw new Error(t("account.deleteOffline")); throw err; }
              toast(t("account.deleted"));
              router.replace("/welcome");
            });
          }}
        >
          <span style={{ fontWeight: 600, color: "var(--danger)" }}>{t("account.deleteTitle")}</span>
          <span className="small" style={{ lineHeight: 1.45 }}>{t("account.deleteIntro")}</span>
          <label className="field">
            <span className="label">{t("account.deleteType", { word: t("account.deleteWord") })}</span>
            <input className="input" autoComplete="off" autoCapitalize="characters" value={word} onChange={(e) => setWord(e.target.value)} />
          </label>
          <div className="row gap-10">
            <button type="button" className="btn btn-ghost flex1" disabled={busy} onClick={() => setDeleting(false)}>{t("visit.cancel")}</button>
            <button className="btn btn-danger flex1" disabled={busy || word.trim().toUpperCase() !== t("account.deleteWord")}>
              {busy ? t("account.deleting") : t("account.deleteButton")}
            </button>
          </div>
          {error && <p role="alert" className="small" style={{ margin: 0, color: "var(--danger)" }}>{error}</p>}
        </form>
      )}
    </section>
  );
}

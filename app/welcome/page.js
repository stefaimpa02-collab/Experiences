"use client";
// Registrazione e accesso.
// Dalla 1.3 l'account ha una password: ci si registra una volta (nome, cognome, email e password;
// dalla 2.0 niente data di nascita, solo la conferma di avere almeno 16 anni) e poi si rientra con email e password, anche da un altro dispositivo.
// Tutto quello che si inserisce resta nell'account (Supabase) e torna a ogni accesso.
// Senza Supabase collegato il profilo resta solo su questo dispositivo, come prima.
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Logo from "@/components/Logo";
import { useI18n } from "@/lib/i18n";
import { profileComplete, profileFields, updateSettings, useSettings } from "@/lib/settings";
import { saveProfile, sendPasswordReset, signInWithEmail, signInWithPassword, signUpWithPassword, useSync } from "@/lib/sync";

const MIN_PW = 8;
const validEmail = (e) => /\S+@\S+\.\S+/.test(e);

// messaggi d'errore di Supabase → testi dell'app
function authError(err, t) {
  const code = err?.code || "";
  const msg = (err?.message || "").toLowerCase();
  if (code === "invalid_credentials" || msg.includes("invalid login")) return t("auth.wrongPassword");
  if (code === "email_not_confirmed" || msg.includes("not confirmed")) return t("auth.notConfirmed");
  if (code === "already_registered" || code === "user_already_exists" || msg.includes("already registered")) return t("auth.alreadyRegistered");
  if (code === "weak_password" || msg.includes("password should")) return t("auth.weakPassword", { n: MIN_PW });
  if (code === "over_email_send_rate_limit" || msg.includes("rate limit")) return t("auth.rateLimit");
  return err?.message || String(err);
}

export default function Welcome() {
  const { t, lang, setLang } = useI18n();
  const router = useRouter();
  const s = useSettings();
  const sync = useSync();
  const [mode, setMode] = useState("signup"); // signup | login | forgot
  const [f, setF] = useState({ firstName: "", lastName: "", email: "", password: "", password2: "" });
  const [terms, setTerms] = useState(false);
  const [adult, setAdult] = useState(false); // almeno 16 anni (età del consenso digitale più alta nell'UE)
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState(""); // messaggio dopo l'invio (conferma email, link, reset)
  const [showPw, setShowPw] = useState(false);
  const [stay, setStay] = useState(false); // aperta di proposito (es. "Password dimenticata?" dalle Impostazioni)

  // /welcome?mode=login (es. dopo l'uscita dall'account)
  useEffect(() => {
    const m = new URLSearchParams(window.location.search).get("mode");
    if (m === "login" && supabaseReady()) { setMode("login"); setStay(true); }
    if (m === "forgot" && supabaseReady()) { setMode("forgot"); setStay(true); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const supabaseReady = () => sync.configured;

  // precompila con quello che c'è già (es. il nome scelto nella versione precedente)
  useEffect(() => {
    if (!s._loaded) return;
    setF((cur) => ({
      ...cur,
      firstName: cur.firstName || s.firstName || (s.name || "").split(" ")[0] || "",
      lastName: cur.lastName || s.lastName || (s.name || "").split(" ").slice(1).join(" ") || "",
      email: cur.email || s.email || "",
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s._loaded]);

  // accesso riuscito: il profilo arriva dal cloud, si entra nell'app
  useEffect(() => {
    if (profileComplete(s) && (sync.user || (!notice && !stay))) router.replace("/");
  }, [s, sync.user, notice, stay, router]);

  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const go = (m) => { setMode(m); setError(""); setNotice(""); };
  const pwOk = !sync.configured || (f.password.length >= MIN_PW && f.password === f.password2);
  const [emailTouched, setEmailTouched] = useState(false);
  const emailBad = f.email.trim() !== "" && (emailTouched || f.email.includes("@")) && !validEmail(f.email.trim());
  const canSignup = f.firstName.trim() && f.lastName.trim() && adult && validEmail(f.email) && terms && pwOk;

  // M-01 (QA 24/12): il pulsante non è più grigio senza motivo: se manca qualcosa si dice cosa
  const missing = [
    !f.firstName.trim() && "firstName", !f.lastName.trim() && "lastName", !validEmail(f.email) && "email",
    sync.configured && f.password.length < MIN_PW && "password", sync.configured && f.password.length >= MIN_PW && f.password !== f.password2 && "password2",
    !adult && "age", !terms && "terms",
  ].filter(Boolean);
  const signup = async (e) => {
    e.preventDefault();
    if (!canSignup) { setError(t("auth.missing", { list: missing.map((k) => t(`auth.missingItems.${k}`)).join(", ") })); return; }
    setBusy(true);
    setError("");
    const next = { firstName: f.firstName.trim(), lastName: f.lastName.trim(), email: f.email.trim().toLowerCase() };
    const acceptedAt = new Date().toISOString();
    const name = `${next.firstName} ${next.lastName}`;
    let needsConfirm = false;
    if (sync.configured && !sync.user) {
      try {
        // conferma dell'età e accettazione dei termini restano nei metadati dell'utente (prova del consenso)
        ({ needsConfirm } = await signUpWithPassword(next.email, f.password, { ...profileFields(next), language: lang, age_16_confirmed: true, terms_accepted_at: acceptedAt }));
      } catch (err) {
        setError(authError(err, t));
        setBusy(false);
        return;
      }
    }
    setBusy(false);
    updateSettings({ ...next, name, registered: true, termsAcceptedAt: acceptedAt, ageConfirmed: true });
    if (sync.user) saveProfile(profileFields(next));
    if (needsConfirm) setNotice(t("auth.confirmSent", { email: next.email }));
    else router.replace("/");
  };

  const login = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await signInWithPassword(f.email.trim().toLowerCase(), f.password);
      // la sincronizzazione scarica profilo e dati; il reindirizzamento parte da solo
    } catch (err) {
      setError(authError(err, t));
    }
    setBusy(false);
  };

  const forgot = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    // per non rivelare quali email sono registrate, il messaggio è lo stesso in ogni caso
    try { await sendPasswordReset(f.email.trim().toLowerCase()); } catch (err) { if (/rate limit/i.test(err?.message || "")) { setError(authError(err, t)); setBusy(false); return; } }
    setNotice(t("auth.resetSent", { email: f.email.trim() }));
    setBusy(false);
  };

  const magicLink = async () => {
    if (!validEmail(f.email)) { setError(t("auth.emailFirst")); return; }
    setBusy(true);
    setError("");
    try { await signInWithEmail(f.email.trim().toLowerCase(), null, { createUser: false }); } catch {}
    setNotice(t("auth.checkLogin", { email: f.email.trim() }));
    setBusy(false);
  };

  const pwInput = (key, label, autoComplete, describedBy) => (
    <label className="field">
      <span className="label">{label}</span>
      <input className="input" type={showPw ? "text" : "password"} required minLength={MIN_PW} autoComplete={autoComplete} value={f[key]} onChange={set(key)} aria-describedby={describedBy} />
    </label>
  );

  const title = mode === "signup" ? t("auth.title") : mode === "login" ? t("auth.loginTitle") : t("auth.forgotTitle");
  const intro = mode === "signup" ? t("auth.intro") : mode === "login" ? t("auth.loginIntro") : t("auth.forgotIntro");

  return (
    <main className="screen no-nav welcome">
      <div className="row" style={{ justifyContent: "flex-end" }}>
        <div className="segmented" role="group" aria-label={t("settings.language")}>
          <button aria-pressed={lang === "en"} onClick={() => setLang("en")}>EN</button>
          <button aria-pressed={lang === "it"} onClick={() => setLang("it")}>IT</button>
        </div>
      </div>
      <div className="col gap-10" style={{ alignItems: "center", textAlign: "center" }}>
        <Logo />
        <h1 style={{ fontSize: 26 }}>{title}</h1>
        <p className="small muted" style={{ margin: 0, maxWidth: 320, lineHeight: 1.45 }}>{intro}</p>
      </div>

      {notice ? (
        <div className="card col gap-12" role="status">
          <p style={{ margin: 0, lineHeight: 1.45 }}>{notice}</p>
          {mode === "signup" && <button className="btn btn-primary btn-lg" onClick={() => router.replace("/")}>{t("auth.continue")}</button>}
          {mode !== "login" && sync.configured && <button className="btn btn-ghost" onClick={() => go("login")}>{t("auth.goToLogin")}</button>}
          {mode === "login" && <button className="btn btn-ghost" onClick={() => setNotice("")}>{t("auth.useOtherEmail")}</button>}
        </div>
      ) : mode === "signup" ? (
        <form className="col gap-10" onSubmit={signup} noValidate>
          <div className="row gap-10">
            <label className="field flex1 min0">
              <span className="label">{t("auth.firstName")}</span>
              <input className="input" required autoComplete="given-name" maxLength={80} value={f.firstName} onChange={set("firstName")} />
            </label>
            <label className="field flex1 min0">
              <span className="label">{t("auth.lastName")}</span>
              <input className="input" required autoComplete="family-name" maxLength={80} value={f.lastName} onChange={set("lastName")} />
            </label>
          </div>
          <label className="field">
            <span className="label">{t("auth.email")}</span>
            <input className="input" type="email" required autoComplete="email" inputMode="email" placeholder="name@email.com" value={f.email} onChange={set("email")} onBlur={() => setEmailTouched(true)} aria-invalid={emailBad} aria-describedby={emailBad ? "email-note" : undefined} style={emailBad ? { borderColor: "var(--danger)" } : undefined} />
            {emailBad && <span id="email-note" className="tiny" style={{ color: "var(--danger)" }}>{t("auth.emailInvalid")}</span>}
          </label>
          {sync.configured && (
            <>
              {pwInput("password", t("auth.password"), "new-password", "pw-note")}
              {pwInput("password2", t("auth.password2"), "new-password")}
              <span id="pw-note" className="tiny" style={{ color: f.password2 && f.password !== f.password2 ? "var(--danger)" : "var(--text-2)" }}>
                {f.password2 && f.password !== f.password2 ? t("auth.pwMismatch") : t("auth.pwRule", { n: MIN_PW })}
              </span>
              <label className="row gap-8 tiny muted"><input type="checkbox" checked={showPw} onChange={(e) => setShowPw(e.target.checked)} style={{ accentColor: "var(--accent)" }} />{t("auth.showPassword")}</label>
            </>
          )}
          <label className="row gap-10 small" style={{ alignItems: "flex-start", lineHeight: 1.4, color: "var(--text-3)", paddingTop: 2 }}>
            <input type="checkbox" checked={adult} onChange={(e) => setAdult(e.target.checked)} style={{ width: 20, height: 20, margin: 0, flex: "none", accentColor: "var(--accent)" }} />
            <span>{t("auth.ageConfirm")}</span>
          </label>
          <label className="row gap-10 small" style={{ alignItems: "flex-start", lineHeight: 1.4, color: "var(--text-3)", paddingTop: 2 }}>
            <input type="checkbox" checked={terms} onChange={(e) => setTerms(e.target.checked)} style={{ width: 20, height: 20, margin: 0, flex: "none", accentColor: "var(--accent)" }} />
            <span>{t("auth.acceptTerms")}</span>
          </label>
          <p className="tiny" style={{ margin: "0 0 0 30px" }}>
            <Link href="/terms" target="_blank" className="link-btn">{t("auth.readTerms")}</Link>{" · "}
            <Link href="/privacy" target="_blank" className="link-btn">{t("auth.readPrivacy")}</Link>
          </p>
          {error && <p role="alert" className="small" style={{ margin: 0, color: "var(--danger)" }}>{error}</p>}
          <button className="btn btn-primary btn-lg" disabled={busy} aria-disabled={!canSignup}>{busy ? t("visit.saving") : t("auth.create")}</button>
          {!sync.configured && <span className="tiny muted" style={{ lineHeight: 1.4, textAlign: "center" }}>{t("auth.localOnly")}</span>}
        </form>
      ) : mode === "login" ? (
        <form className="col gap-10" onSubmit={login}>
          <label className="field">
            <span className="label">{t("auth.email")}</span>
            <input className="input" type="email" required autoComplete="email" inputMode="email" value={f.email} onChange={set("email")} />
          </label>
          {pwInput("password", t("auth.password"), "current-password")}
          <div className="row between">
            <label className="row gap-8 tiny muted"><input type="checkbox" checked={showPw} onChange={(e) => setShowPw(e.target.checked)} style={{ accentColor: "var(--accent)" }} />{t("auth.showPassword")}</label>
            <button type="button" className="link-btn" onClick={() => go("forgot")}>{t("auth.forgot")}</button>
          </div>
          {error && <p role="alert" className="small" style={{ margin: 0, color: "var(--danger)" }}>{error}</p>}
          <button className="btn btn-primary btn-lg" disabled={busy || !validEmail(f.email) || !f.password}>{busy ? t("auth.loggingIn") : t("auth.login")}</button>
          <button type="button" className="btn btn-ghost" disabled={busy} onClick={magicLink}>{t("auth.magicLink")}</button>
        </form>
      ) : (
        <form className="col gap-10" onSubmit={forgot}>
          <label className="field">
            <span className="label">{t("auth.email")}</span>
            <input className="input" type="email" required autoComplete="email" inputMode="email" value={f.email} onChange={set("email")} />
          </label>
          {error && <p role="alert" className="small" style={{ margin: 0, color: "var(--danger)" }}>{error}</p>}
          <button className="btn btn-primary btn-lg" disabled={busy || !validEmail(f.email)}>{t("auth.sendReset")}</button>
          <button type="button" className="btn btn-ghost" onClick={() => go("login")}>{t("auth.backToLogin")}</button>
        </form>
      )}

      {sync.configured && !notice && mode !== "forgot" && (
        <p className="small muted" style={{ margin: 0, textAlign: "center" }}>
          {mode === "signup" ? t("auth.haveAccount") : t("auth.noAccount")}{" "}
          <button className="link-btn" onClick={() => go(mode === "signup" ? "login" : "signup")}>
            {mode === "signup" ? t("auth.login") : t("auth.create")}
          </button>
        </p>
      )}

      <p className="signature">{t("auth.createdBy")} <em>S.I.</em></p>
    </main>
  );
}

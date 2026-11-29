"use client";
// Registrazione (obbligatoria al primo avvio): nome, cognome, data di nascita, email.
// I dati restano sul dispositivo; se Supabase è collegato arriva anche un link via email
// che conferma l'indirizzo e attiva la sincronizzazione. "Accedi" serve su un nuovo dispositivo.
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Logo from "@/components/Logo";
import { useI18n } from "@/lib/i18n";
import { profileComplete, profileFields, updateSettings, useSettings } from "@/lib/settings";
import { saveProfile, signInWithEmail, useSync } from "@/lib/sync";

const today = () => new Date().toISOString().slice(0, 10);

export default function Welcome() {
  const { t, lang, setLang } = useI18n();
  const router = useRouter();
  const s = useSettings();
  const sync = useSync();
  const [mode, setMode] = useState("signup");
  const [f, setF] = useState({ firstName: "", lastName: "", birthDate: "", email: "" });
  const [terms, setTerms] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState("");

  // precompila con quello che c'è già (es. il nome scelto nella versione precedente)
  useEffect(() => {
    if (!s._loaded) return;
    setF((cur) => ({
      firstName: cur.firstName || s.firstName || (s.name || "").split(" ")[0] || "",
      lastName: cur.lastName || s.lastName || (s.name || "").split(" ").slice(1).join(" ") || "",
      birthDate: cur.birthDate || s.birthDate || "",
      email: cur.email || s.email || "",
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s._loaded]);

  // accesso riuscito su un nuovo dispositivo: il profilo arriva dal cloud
  useEffect(() => {
    if (profileComplete(s) && (mode === "login" || !sent)) router.replace("/");
  }, [s, mode, sent, router]);

  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const validBirth = f.birthDate && f.birthDate >= "1900-01-01" && f.birthDate <= today();
  const canSubmit = f.firstName.trim() && f.lastName.trim() && validBirth && /\S+@\S+\.\S+/.test(f.email) && terms;

  const signup = async (e) => {
    e.preventDefault();
    if (!canSubmit) return;
    setBusy(true);
    setError("");
    const next = { firstName: f.firstName.trim(), lastName: f.lastName.trim(), birthDate: f.birthDate, email: f.email.trim().toLowerCase() };
    const name = `${next.firstName} ${next.lastName}`;
    if (sync.configured && !sync.user) {
      try {
        await signInWithEmail(next.email, { ...profileFields(next), language: lang });
      } catch (err) {
        setError(err.message || String(err));
        setBusy(false);
        return;
      }
    }
    setBusy(false);
    if (sync.configured && !sync.user) setSent(next.email);
    updateSettings({ ...next, name, registered: true, termsAcceptedAt: new Date().toISOString() });
    if (sync.user) saveProfile(profileFields(next));
    if (!sync.configured || sync.user) router.replace("/");
  };

  const login = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    // per non rivelare quali email sono registrate, il messaggio è lo stesso in ogni caso
    try { await signInWithEmail(f.email.trim().toLowerCase(), null, { createUser: false }); } catch {}
    setSent(f.email.trim());
    setBusy(false);
  };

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
        <h1 style={{ fontSize: 26 }}>{mode === "signup" ? t("auth.title") : t("auth.loginTitle")}</h1>
        <p className="small muted" style={{ margin: 0, maxWidth: 320, lineHeight: 1.45 }}>{mode === "signup" ? t("auth.intro") : t("auth.loginIntro")}</p>
      </div>

      {sent ? (
        <div className="card col gap-12" role="status">
          <p style={{ margin: 0, lineHeight: 1.45 }}>{t(mode === "login" ? "auth.checkLogin" : "auth.checkEmail", { email: sent })}</p>
          {mode === "signup" && <button className="btn btn-primary btn-lg" onClick={() => router.replace("/")}>{t("auth.continue")}</button>}
          {mode === "login" && <button className="btn btn-ghost" onClick={() => setSent("")}>{t("auth.useOtherEmail")}</button>}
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
          <div className="field">
            <label className="field">
              <span className="label">{t("auth.birthDate")}</span>
              <input className="input" type="date" required autoComplete="bday" min="1900-01-01" max={today()} value={f.birthDate} onChange={set("birthDate")} aria-describedby="dob-note" />
            </label>
            <span id="dob-note" className="tiny muted">{t("auth.birthNote")}</span>
          </div>
          <label className="field">
            <span className="label">{t("auth.email")}</span>
            <input className="input" type="email" required autoComplete="email" inputMode="email" placeholder="name@email.com" value={f.email} onChange={set("email")} />
          </label>
          <label className="row gap-10 small" style={{ alignItems: "flex-start", lineHeight: 1.4, color: "#C9D4E3", paddingTop: 2 }}>
            <input type="checkbox" checked={terms} onChange={(e) => setTerms(e.target.checked)} style={{ width: 20, height: 20, margin: 0, flex: "none", accentColor: "#3DD6C4" }} />
            <span>{t("auth.acceptTerms")}</span>
          </label>
          {error && <p role="alert" className="small" style={{ margin: 0, color: "var(--danger)" }}>{error}</p>}
          <button className="btn btn-primary btn-lg" disabled={!canSubmit || busy}>{busy ? t("visit.saving") : t("auth.create")}</button>
          {!sync.configured && <span className="tiny muted" style={{ lineHeight: 1.4, textAlign: "center" }}>{t("auth.localOnly")}</span>}
        </form>
      ) : (
        <form className="col gap-10" onSubmit={login}>
          <label className="field">
            <span className="label">{t("auth.email")}</span>
            <input className="input" type="email" required autoComplete="email" inputMode="email" value={f.email} onChange={set("email")} />
          </label>
          {error && <p role="alert" className="small" style={{ margin: 0, color: "var(--danger)" }}>{error}</p>}
          <button className="btn btn-primary btn-lg" disabled={busy || !/\S+@\S+\.\S+/.test(f.email)}>{t("account.send")}</button>
        </form>
      )}

      {sync.configured && !sent && (
        <p className="small muted" style={{ margin: 0, textAlign: "center" }}>
          {mode === "signup" ? t("auth.haveAccount") : t("auth.noAccount")}{" "}
          <button className="link-btn" onClick={() => { setMode(mode === "signup" ? "login" : "signup"); setError(""); }}>
            {mode === "signup" ? t("auth.login") : t("auth.create")}
          </button>
        </p>
      )}
    </main>
  );
}

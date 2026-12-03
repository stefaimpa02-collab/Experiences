"use client";
// Nuova password: si arriva qui dal link "Password dimenticata?" ricevuto via email.
// Supabase legge il link e apre una sessione temporanea; qui si sceglie la nuova password.
import { useState } from "react";
import { useRouter } from "next/navigation";
import Logo from "@/components/Logo";
import { useI18n } from "@/lib/i18n";
import { updatePassword, useSync } from "@/lib/sync";
import { toast } from "@/components/Toast";

const MIN_PW = 8;

export default function ResetPassword() {
  const { t } = useI18n();
  const router = useRouter();
  const sync = useSync();
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const ok = pw.length >= MIN_PW && pw === pw2;

  const save = async (e) => {
    e.preventDefault();
    if (!ok) return;
    setBusy(true);
    setError("");
    try {
      await updatePassword(pw);
      toast(t("auth.pwChanged"));
      router.replace("/");
    } catch (err) {
      setError(err?.message || String(err));
    }
    setBusy(false);
  };

  return (
    <main className="screen no-nav welcome">
      <div className="col gap-10" style={{ alignItems: "center", textAlign: "center" }}>
        <Logo />
        <h1 style={{ fontSize: 26 }}>{t("auth.newPwTitle")}</h1>
      </div>
      {!sync.ready ? null : !sync.user ? (
        <div className="card col gap-12" role="status">
          <p style={{ margin: 0, lineHeight: 1.45 }}>{t("auth.resetExpired")}</p>
          <button className="btn btn-primary" onClick={() => router.replace("/welcome?mode=login")}>{t("auth.backToLogin")}</button>
        </div>
      ) : (
        <form className="col gap-10" onSubmit={save}>
          <label className="field">
            <span className="label">{t("auth.newPassword")}</span>
            <input className="input" type={show ? "text" : "password"} required minLength={MIN_PW} autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} />
          </label>
          <label className="field">
            <span className="label">{t("auth.password2")}</span>
            <input className="input" type={show ? "text" : "password"} required minLength={MIN_PW} autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} />
          </label>
          <span className="tiny" style={{ color: pw2 && pw !== pw2 ? "var(--danger)" : "var(--text-2)" }}>{pw2 && pw !== pw2 ? t("auth.pwMismatch") : t("auth.pwRule", { n: MIN_PW })}</span>
          <label className="row gap-8 tiny muted"><input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} style={{ accentColor: "var(--accent)" }} />{t("auth.showPassword")}</label>
          {error && <p role="alert" className="small" style={{ margin: 0, color: "var(--danger)" }}>{error}</p>}
          <button className="btn btn-primary btn-lg" disabled={!ok || busy}>{t("auth.savePassword")}</button>
        </form>
      )}
    </main>
  );
}

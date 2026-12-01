"use client";
// Pagina di testo legale (Informativa privacy / Termini d'uso), leggibile anche prima di registrarsi
import { useRouter } from "next/navigation";
import Icon from "./Icon";
import { useI18n } from "@/lib/i18n";
import { LEGAL, UPDATED } from "@/lib/legal";

export default function LegalPage({ doc }) {
  const { t, lang, fmtDate } = useI18n();
  const router = useRouter();
  const c = LEGAL[doc][lang] || LEGAL[doc].en;
  // aperta in una nuova scheda (dalla registrazione) non c'è una pagina precedente
  const back = () => (window.history.length > 1 ? router.back() : router.replace("/"));
  return (
    <main className="screen no-nav">
      <header className="topbar">
        <button className="icon-btn" aria-label={t("settings.back")} onClick={back}><Icon name="back" /></button>
        <h1>{c.title}</h1>
      </header>
      <article className="col gap-12" style={{ lineHeight: 1.55 }}>
        <p className="small" style={{ margin: 0 }}>{c.intro}</p>
        {c.sections.map(([h, ps]) => (
          <section key={h} className="col gap-6">
            <h2 style={{ fontSize: 17, margin: "8px 0 0" }}>{h}</h2>
            {ps.map((p, i) => <p key={i} className="small" style={{ margin: 0, color: "var(--text-2)" }}>{p}</p>)}
          </section>
        ))}
        <p className="tiny muted" style={{ marginTop: 8 }}>{t("settings.legalUpdated", { date: fmtDate(UPDATED) })}</p>
      </article>
    </main>
  );
}

"use client";
// Pagina di presentazione (2.5): la vede chi apre il sito senza essere registrato.
// Schermate vere dell'app in public/landing/it e /en (dati di esempio, tema Cielo; 06 col tema Scuro).
import Link from "next/link";
import Logo from "@/components/Logo";
import Icon from "@/components/Icon";
import { useI18n } from "@/lib/i18n";

const FEATURES = [
  { key: "globe", icon: "globe" },
  { key: "places", icon: "pin" },
  { key: "routes", icon: "moto" },
  { key: "trips", icon: "suitcase" },
  { key: "badges", icon: "medal" },
  { key: "share", icon: "share" },
];
const SHOTS = ["01-globe", "02-place", "03-route", "04-stats", "05-trips", "06-dark"];

function Phone({ src, alt, className = "" }) {
  const { lang } = useI18n();
  return (
    <div className={"lp-phone " + className}>
      <img src={`/landing/${lang === "it" ? "it" : "en"}/${src}.webp`} alt={alt} width={645} height={1398} loading={className.includes("hero") ? "eager" : "lazy"} />
    </div>
  );
}

export default function About() {
  const { t, lang, setLang } = useI18n();
  const year = new Date().getFullYear();
  return (
    <div className="lp">
      <header className="lp-top">
        <Link href="/about" className="lp-brand"><Logo size={36} /><span>Experiences</span></Link>
        <div className="row gap-8">
          <div className="lp-lang" role="group" aria-label={t("settings.language")}>
            <button aria-pressed={lang === "en"} onClick={() => setLang("en")}>EN</button>
            <button aria-pressed={lang === "it"} onClick={() => setLang("it")}>IT</button>
          </div>
          <Link href="/welcome?mode=login" className="lp-signin">{t("landing.signIn")}</Link>
        </div>
      </header>

      <main>
        <section className="lp-hero">
          <div className="lp-hero-text">
            <span className="lp-kicker">{t("landing.kicker")}</span>
            <h1>{t("landing.title")}</h1>
            <p className="lp-lead">{t("landing.lead")}</p>
            <div className="lp-ctas">
              <Link href="/welcome" className="lp-btn">{t("landing.cta")}</Link>
              <a href="#features" className="lp-btn ghost">{t("landing.more")}</a>
            </div>
            <ul className="lp-points">
              <li><Icon name="check" size={16} stroke={2.4} />{t("landing.point1")}</li>
              <li><Icon name="check" size={16} stroke={2.4} />{t("landing.point2")}</li>
              <li><Icon name="check" size={16} stroke={2.4} />{t("landing.point3")}</li>
            </ul>
          </div>
          <div className="lp-hero-art" aria-hidden="true">
            <Phone src="04-stats" alt="" className="back" />
            <Phone src="01-globe" alt="" className="hero" />
          </div>
        </section>

        <section className="lp-section" id="features">
          <span className="lp-kicker">{t("landing.featuresKicker")}</span>
          <h2>{t("landing.featuresTitle")}</h2>
          <div className="lp-grid">
            {FEATURES.map((f) => (
              <article key={f.key} className="lp-feature">
                <span className="lp-ico"><Icon name={f.icon} size={22} /></span>
                <h3>{t(`landing.f_${f.key}`)}</h3>
                <p>{t(`landing.f_${f.key}Text`)}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="lp-section">
          <span className="lp-kicker">{t("landing.shotsKicker")}</span>
          <h2>{t("landing.shotsTitle")}</h2>
          <div className="lp-shots" tabIndex={0} aria-label={t("landing.shotsTitle")}>
            {SHOTS.map((s) => (
              <figure key={s}>
                <Phone src={s} alt={t(`landing.s_${s}`)} />
                <figcaption>{t(`landing.s_${s}`)}</figcaption>
              </figure>
            ))}
          </div>
        </section>

        <section className="lp-section lp-split">
          <div className="lp-split-text">
            <span className="lp-kicker">{t("landing.ridersKicker")}</span>
            <h2>{t("landing.ridersTitle")}</h2>
            <p>{t("landing.ridersText")}</p>
            <ul className="lp-points">
              <li><Icon name="route" size={16} />{t("landing.riders1")}</li>
              <li><Icon name="flag" size={16} />{t("landing.riders2")}</li>
              <li><Icon name="mountain" size={16} />{t("landing.riders3")}</li>
              <li><Icon name="upload" size={16} />{t("landing.riders4")}</li>
            </ul>
          </div>
          <Phone src="03-route" alt={t("landing.s_03-route")} />
        </section>

        <section className="lp-section lp-trust">
          <div><Icon name="check" size={20} /><b>{t("landing.trust1")}</b><span>{t("landing.trust1Text")}</span></div>
          <div><Icon name="globe" size={20} /><b>{t("landing.trust2")}</b><span>{t("landing.trust2Text")}</span></div>
          <div><Icon name="trash" size={20} /><b>{t("landing.trust3")}</b><span>{t("landing.trust3Text")}</span></div>
        </section>

        <section className="lp-final">
          <Logo size={64} />
          <h2>{t("landing.finalTitle")}</h2>
          <p>{t("landing.finalText")}</p>
          <Link href="/welcome" className="lp-btn">{t("landing.cta")}</Link>
        </section>
      </main>

      <footer className="lp-foot">
        <span>© {year} Experiences · experiencesatlas.com</span>
        <span><Link href="/privacy">{t("settings.privacy")}</Link> · <Link href="/terms">{t("settings.terms")}</Link></span>
      </footer>
    </div>
  );
}

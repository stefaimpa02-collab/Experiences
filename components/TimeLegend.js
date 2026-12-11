"use client";
// Legenda cliccabile del globo e della mappa: tocca "Nuovi viaggi" o "Viaggi passati" per vedere solo quelli,
// ritocca la stessa voce per vederli di nuovo entrambi.
import { useI18n } from "@/lib/i18n";

export const nextTime = (cur, k) => (cur === k ? "all" : k);

export default function TimeLegend({ value, onChange, style, crossed = false }) {
  const { t } = useI18n();
  return (
    <div className="globe-legend" role="group" aria-label={t("home.legend")} style={style}>
      <button type="button" aria-pressed={value !== "past"} className={value === "past" ? "off" : ""} onClick={() => onChange(nextTime(value, "new"))}><i style={{ background: "var(--future)" }} />{t("home.legendNew")}</button>
      <button type="button" aria-pressed={value !== "new"} className={value === "new" ? "off" : ""} onClick={() => onChange(nextTime(value, "past"))}><i style={{ background: "var(--accent)" }} />{t("home.legendPast")}</button>
      {/* paesi solo attraversati da un percorso: si vedono insieme ai viaggi passati */}
      {crossed && <span className={value === "new" ? "off" : ""}><i style={{ background: "#F6C795", opacity: 0.7 }} />{t("home.legendCrossed")}</span>}
    </div>
  );
}

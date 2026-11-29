"use client";
// Filtri per categoria: "Tutti" + le categorie che hanno almeno un luogo (così la fila resta corta)
import { useMemo } from "react";
import { allCategories, catColor, catLabel } from "@/lib/categories";
import { useData } from "@/lib/db";
import { useI18n } from "@/lib/i18n";

export default function CategoryChips({ value, onChange, withAll = true }) {
  const { t } = useI18n();
  const data = useData();
  const shown = useMemo(() => {
    const used = new Set(data.places.map((p) => p.category));
    const list = allCategories(data.categories).filter((c) => used.has(c) || c === value);
    // senza luoghi mostra le categorie principali, come nella schermata di design
    return list.length ? list : ["restaurant", "airport", "stadium", "experience", "other"];
  }, [data.places, data.categories, value]);
  return (
    <div className="chips" role="group" aria-label={t("visit.category")}>
      {withAll && <button className="chip" aria-pressed={value === "all"} onClick={() => onChange("all")}>{t("categories.all")}</button>}
      {shown.map((c) => (
        <button key={c} className="chip" aria-pressed={value === c} onClick={() => onChange(c)}>
          <span className="dot" style={{ background: catColor(c) }} />
          {catLabel(c, t, { plural: true })}
        </button>
      ))}
    </div>
  );
}

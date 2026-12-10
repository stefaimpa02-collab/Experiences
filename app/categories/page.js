"use client";
// Categorie: predefinite e personalizzate, con modulo per crearne una nuova
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Icon from "@/components/Icon";
import { toast } from "@/components/Toast";
import { useI18n } from "@/lib/i18n";
import { deleteCategory, now, put, uid, useData } from "@/lib/db";
import { CATEGORIES, CUSTOM_COLORS, CUSTOM_ICONS, catLabel, catMeta } from "@/lib/categories";

function CatCell({ id, count, t, onDelete }) {
  const m = catMeta(id);
  return (
    <div className="cat-cell">
      <span className="cat-swatch" style={{ background: m.color }}><Icon name={m.icon} size={16} /></span>
      <span className="flex1 min0 ellipsis" style={{ fontSize: 13, fontWeight: 600 }}>{catLabel(id, t, { plural: true })}</span>
      <span className="tiny muted">{count}</span>
      {onDelete && (
        <button className="icon-btn" style={{ width: 32, height: 32, marginRight: -6 }} aria-label={t("catMgmt.delete", { name: m.name })} onClick={onDelete}>
          <Icon name="trash" size={15} />
        </button>
      )}
    </div>
  );
}

export default function Categories() {
  const { t } = useI18n();
  const router = useRouter();
  const data = useData();
  const [name, setName] = useState("");
  const [icon, setIcon] = useState(CUSTOM_ICONS[0]);
  const [color, setColor] = useState(CUSTOM_COLORS[0]);

  const counts = useMemo(() => {
    const m = {};
    for (const p of data.places) m[p.category] = (m[p.category] || 0) + 1;
    return m;
  }, [data.places]);
  const custom = [...data.categories].sort((a, b) => a.name.localeCompare(b.name));

  const save = async (e) => {
    e.preventDefault();
    const n = name.trim();
    if (!n) return;
    const taken = [...CATEGORIES.map((c) => catLabel(c, t, { plural: true })), ...custom.map((c) => c.name)];
    if (taken.some((x) => x.toLowerCase() === n.toLowerCase())) { toast(t("catMgmt.exists")); return; }
    await put("categories", { id: uid(), name: n, icon, color, created_at: now() });
    setName("");
    toast(t("catMgmt.saved", { name: n }));
  };

  const remove = async (c) => {
    if (!confirm(t("catMgmt.confirmDelete", { name: c.name, n: counts[c.id] || 0 }))) return;
    await deleteCategory(c.id);
  };

  return (
    <main className="screen no-nav">
      <header className="topbar">
        <button className="icon-btn" aria-label={t("settings.back")} onClick={() => router.back()}><Icon name="back" /></button>
        <h1>{t("catMgmt.title")}</h1>
      </header>

      <section className="col gap-10">
        <span className="section-label">{t("catMgmt.default")}</span>
        <div className="cat-grid">
          {CATEGORIES.map((c) => <CatCell key={c} id={c} count={counts[c] || 0} t={t} />)}
        </div>
      </section>

      <section className="col gap-10">
        <span className="section-label">{t("catMgmt.yours")}</span>
        {custom.length === 0 ? (
          <p className="empty" style={{ margin: 0 }}>{t("catMgmt.none")}</p>
        ) : (
          <div className="cat-grid">
            {custom.map((c) => <CatCell key={c.id} id={c.id} count={counts[c.id] || 0} t={t} onDelete={() => remove(c)} />)}
          </div>
        )}
      </section>

      <form className="card col gap-12" style={{ background: "var(--details-bg)", border: "1px dashed var(--accent)", borderRadius: 18 }} onSubmit={save}>
        <h2 style={{ fontSize: 16 }}>{t("catMgmt.new")}</h2>
        <label className="field">
          <span className="sr-only">{t("catMgmt.name")}</span>
          <input className="input" value={name} maxLength={40} placeholder={t("catMgmt.namePlaceholder")} onChange={(e) => setName(e.target.value)} />
        </label>
        <fieldset className="col gap-6">
          <legend className="label" style={{ marginBottom: 6 }}>{t("catMgmt.icon")}</legend>
          <div className="pick-row">
            {CUSTOM_ICONS.map((i) => (
              <button key={i} type="button" className="pick-icon" aria-pressed={icon === i} aria-label={t("catMgmt.iconName", { name: t("catMgmt.icons." + i) })} onClick={() => setIcon(i)}>
                <Icon name={i} size={20} />
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset className="col gap-6">
          <legend className="label" style={{ marginBottom: 6 }}>{t("catMgmt.color")}</legend>
          <div className="pick-row">
            {CUSTOM_COLORS.map((c) => (
              <button key={c} type="button" className="pick-color" aria-pressed={color === c} aria-label={t("catMgmt.colorName", { color: c })} style={{ background: c }} onClick={() => setColor(c)} />
            ))}
          </div>
        </fieldset>
        <div className="row gap-10" aria-hidden="true">
          <span className="cat-swatch" style={{ background: color, width: 36, height: 36, borderRadius: 10 }}><Icon name={icon} size={20} /></span>
          <span className="muted small ellipsis">{name.trim() || t("catMgmt.namePlaceholder")}</span>
        </div>
        <button className="btn btn-primary" disabled={!name.trim()}>{t("catMgmt.save")}</button>
      </form>
    </main>
  );
}

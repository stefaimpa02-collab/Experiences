"use client";
// Badge: appena sbloccato, livelli (bronzo/argento/oro) e collezione
import { useMemo } from "react";
import Link from "next/link";
import Icon from "@/components/Icon";
import BottomNav from "@/components/BottomNav";
import { useI18n } from "@/lib/i18n";
import { useData } from "@/lib/db";
import { useCountries } from "@/lib/geo";
import { badgeLabel, computeBadges, LEVEL_COLORS, TOTAL_BADGES } from "@/lib/stats";

export default function Badges() {
  const { t, fmtDate } = useI18n();
  const data = useData();
  const fc = useCountries();
  const b = useMemo(() => computeBadges(data, fc), [data, fc]);
  const earnedAt = new Map(data.badges.map((x) => [x.key, x.earned_at]));
  const latest = [...data.badges].filter((x) => b.earnedKeys.includes(x.key)).sort((a, c) => c.earned_at.localeCompare(a.earned_at))[0];
  const latestDesc = latest && !/_(bronze|silver|gold)$/.test(latest.key) ? t("badges." + latest.key + "_desc") : null;

  return (
    <>
      <main className="screen">
        <header className="topbar">
          <Link href="/stats" className="icon-btn" aria-label={t("place.back")} style={{ color: "var(--text)" }}><Icon name="back" /></Link>
          <h1>{t("badges.title")}</h1>
          <span className="muted small" style={{ paddingRight: 8 }}>{t("badges.count", { n: b.earnedKeys.length, total: TOTAL_BADGES })}</span>
        </header>

        {latest && (
          <div className="card row gap-12" style={{ border: "1px solid var(--gold)", background: "var(--surface)" }}>
            <div className="medal" style={{ background: "var(--gold)" }}><Icon name="medal" size={26} /></div>
            <div className="col gap-4">
              <span className="eyebrow" style={{ color: "var(--gold)" }}>{t("badges.justUnlocked")}</span>
              <span className="num" style={{ fontSize: 18 }}>{badgeLabel(latest.key, t)}</span>
              {latestDesc && <span className="muted small">{latestDesc}</span>}
            </div>
            <Link href={`/share?badge=${latest.key}`} className="icon-btn boxed" style={{ marginLeft: "auto", color: "var(--gold)" }} aria-label={t("share.shareBadge", { name: badgeLabel(latest.key, t) })}><Icon name="share" size={18} /></Link>
          </div>
        )}

        <section className="col gap-10">
          <h2>{t("badges.levels")}</h2>
          {b.levels.map((l) => {
            const target = l.next || l.targets[2];
            return (
              <div key={l.group} className="card row gap-12">
                <div className={"medal" + (l.level ? "" : " locked")} style={{ background: l.level ? LEVEL_COLORS[l.level] : undefined, width: 48, height: 48 }}><Icon name="medal" size={22} /></div>
                <div className="col gap-6 flex1 min0">
                  <div className="row between gap-8">
                    <span style={{ fontWeight: 600 }}>{t("badges." + l.group)}{l.level && ` · ${t("badges." + l.level)}`}</span>
                    <span className="muted small" style={{ whiteSpace: "nowrap" }}>{Math.min(l.value, target)} / {target}</span>
                  </div>
                  <div className="progress"><div style={{ width: `${Math.min(100, (l.value / target) * 100)}%`, background: l.nextLevel ? LEVEL_COLORS[l.nextLevel] : LEVEL_COLORS.gold }} /></div>
                  <span className="muted tiny">{l.next ? `${t("badges.moreFor", { n: l.next - l.value, level: t("badges." + l.nextLevel) })} · ${t("badges." + l.unit)}` : t("badges.maxed")}</span>
                  {l.group === "pass_hunter" && <Link href="/passes" className="tiny" style={{ color: "var(--accent)", fontWeight: 600 }}>{t("badges.passesLink")} →</Link>}
                </div>
                {l.level && (
                  <Link href={`/share?badge=${l.group}_${l.level}`} className="icon-btn" style={{ color: "var(--text-2)" }} aria-label={t("share.shareBadge", { name: badgeLabel(`${l.group}_${l.level}`, t) })}><Icon name="share" size={18} /></Link>
                )}
              </div>
            );
          })}
        </section>

        <section className="col gap-10">
          <div className="section-head"><h2>{t("badges.collection")}</h2><span className="muted tiny">{t("badges.legend")}</span></div>
          <div className="badge-grid">
            {b.specials.map((s) => (
              <div key={s.key} className={"badge-cell" + (s.earned ? "" : " locked")}>
                <div className={"medal" + (s.earned ? "" : " locked")} style={{ background: s.earned ? LEVEL_COLORS.gold : undefined }}><Icon name="medal" size={24} /></div>
                <span className="name">{t("badges." + s.key)}</span>
                <span className="muted tiny">{s.earned ? (earnedAt.get(s.key) ? fmtDate(earnedAt.get(s.key), { month: "short", year: "numeric" }) : t("stats.earned")) : `${s.value} / ${s.target}`}</span>
                <span className="muted tiny" style={{ opacity: 0.8 }}>{t("badges." + s.key + "_desc")}</span>
                {s.earned && <Link href={`/share?badge=${s.key}`} className="btn btn-ghost btn-small" style={{ height: 32, marginTop: 4 }}><Icon name="share" size={14} />{t("share.short")}</Link>}
              </div>
            ))}
          </div>
        </section>

        <Link href="/goals" className="btn btn-ghost btn-lg"><Icon name="flag" size={18} />{t("badges.seeGoals")}</Link>
      </main>
      <BottomNav />
    </>
  );
}

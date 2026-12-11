"use client";
// I miei passi: i passi di montagna fatti (da un percorso o un luogo) e quelli che mancano, per paese
import { useMemo } from "react";
import Link from "next/link";
import Icon from "@/components/Icon";
import BottomNav from "@/components/BottomNav";
import { useI18n } from "@/lib/i18n";
import { useData } from "@/lib/db";
import { PASSES, passesDone } from "@/lib/passes";

const flag = (cc) => cc.replace(/./g, (c) => String.fromCodePoint(127397 + c.charCodeAt(0)));

export default function Passes() {
  const { t, lang, fmtDate, fmtNum } = useI18n();
  const data = useData();
  const done = useMemo(() => passesDone(data), [data]);
  const names = useMemo(() => { try { return new Intl.DisplayNames([lang], { type: "region" }); } catch { return null; } }, [lang]);

  const doneList = PASSES.filter((p) => done.has(p.id)).sort((a, b) => (done.get(b.id).date || "").localeCompare(done.get(a.id).date || ""));
  const byCountry = new Map();
  for (const p of PASSES.filter((p) => !done.has(p.id))) byCountry.set(p.cc, [...(byCountry.get(p.cc) || []), p]);
  const countries = [...byCountry.entries()].sort((a, b) => b[1].length - a[1].length);

  return (
    <>
      <main className="screen">
        <header className="topbar">
          <Link href="/badges" className="icon-btn" aria-label={t("place.back")} style={{ color: "var(--text)" }}><Icon name="back" /></Link>
          <h1>{t("passes.title")}</h1>
          <span className="muted small" style={{ paddingRight: 8 }}>{t("passes.count", { n: doneList.length, total: PASSES.length })}</span>
        </header>
        <p className="muted small" style={{ margin: 0 }}>{t("passes.intro")}</p>

        <section className="col gap-8">
          <span className="section-label">{t("passes.done")}</span>
          {doneList.length === 0 ? <p className="empty">{t("passes.none")}</p> : (
            <div className="list-card">
              {doneList.map((p) => {
                const d = done.get(p.id);
                return (
                  <Link key={p.id} href={d.routeId ? `/route?id=${d.routeId}` : `/place?id=${d.placeId}`} className="list-row" style={{ color: "var(--text)" }}>
                    <span style={{ color: "var(--accent)" }}><Icon name="mountain" size={18} /></span>
                    <span className="col flex1 min0" style={{ padding: "8px 0" }}>
                      <span className="ellipsis" style={{ fontWeight: 600 }}>{p.name}</span>
                      <span className="muted tiny">{flag(p.cc)} {fmtNum(p.ele)} m{d.date ? ` · ${fmtDate(d.date)}` : ""}</span>
                    </span>
                    <Icon name="check" size={16} />
                  </Link>
                );
              })}
            </div>
          )}
        </section>

        <section className="col gap-8">
          <span className="section-label">{t("passes.todo")}</span>
          {countries.map(([cc, list]) => (
            <div key={cc} className="col gap-6">
              <span className="small" style={{ fontWeight: 600 }}>{flag(cc)} {names?.of(cc) || cc} <span className="muted tiny">· {list.length}</span></span>
              <div className="row wrap gap-6">
                {list.sort((a, b) => b.ele - a.ele).map((p) => (
                  <span key={p.id} className="tag" style={{ color: "var(--text-2)" }}>{p.name} · {fmtNum(p.ele)} m</span>
                ))}
              </div>
            </div>
          ))}
        </section>
      </main>
      <BottomNav />
    </>
  );
}

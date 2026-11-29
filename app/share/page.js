"use client";
// Condividi un traguardo (badge): immagine per storia o post, condivisione sui social, salva o copia
import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Icon from "@/components/Icon";
import { toast } from "@/components/Toast";
import { useI18n } from "@/lib/i18n";
import { useData } from "@/lib/db";
import { useCountries } from "@/lib/geo";
import { badgeLabel, computeBadges, computeStats, LEVEL_COLORS, LEVELS } from "@/lib/stats";
import { catLabel } from "@/lib/categories";
import { canvasToBlob, drawShareCard } from "@/lib/shareCard";

// Instagram e TikTok non hanno un link di condivisione dal web: si passa dal menu di sistema
// (che include le app installate) oppure si salva l'immagine da caricare a mano.
const NETWORKS = [
  { key: "instagram", label: "Instagram", letter: "I" },
  { key: "whatsapp", label: "WhatsApp", letter: "W", url: (text) => `https://wa.me/?text=${encodeURIComponent(text)}` },
  { key: "facebook", label: "Facebook", letter: "F" },
  { key: "x", label: "X", letter: "X", url: (text) => `https://x.com/intent/post?text=${encodeURIComponent(text)}` },
  { key: "tiktok", label: "TikTok", letter: "T" },
];

function copyText(text) {
  if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
  // senza HTTPS (es. telefono sulla Wi-Fi di casa) il metodo moderno non c'è
  const ta = Object.assign(document.createElement("textarea"), { value: text });
  ta.style.position = "fixed";
  ta.style.opacity = "0";
  document.body.appendChild(ta);
  ta.select();
  document.execCommand("copy");
  ta.remove();
  return Promise.resolve();
}

function Share() {
  const { t, fmtNum, fmtDate } = useI18n();
  const router = useRouter();
  const params = useSearchParams();
  const key = params.get("badge") || "";
  const data = useData();
  const fc = useCountries();
  const [format, setFormat] = useState("story");
  const [img, setImg] = useState(null); // { url, blob }

  const b = useMemo(() => computeBadges(data, fc), [data, fc]);
  const st = useMemo(() => computeStats(data, fc), [data, fc]);
  const earned = b.earnedKeys.includes(key);

  const card = useMemo(() => {
    if (!key) return null;
    const m = key.match(/^(.*)_(bronze|silver|gold)$/);
    let desc;
    if (m) {
      const l = b.levels.find((x) => x.group === m[1]);
      desc = l ? `${fmtNum(l.targets[LEVELS.indexOf(m[2])])} ${t("badges." + l.unit)}` : "";
    } else desc = t("badges." + key + "_desc");
    const at = data.badges.find((x) => x.key === key)?.earned_at;
    return {
      kicker: t("share.badgeUnlocked") + (at ? ` · ${fmtDate(at, { month: "short", year: "numeric" })}` : ""),
      title: badgeLabel(key, t),
      desc,
      color: m ? LEVEL_COLORS[m[2]] : LEVEL_COLORS.gold,
      stats: [
        { n: fmtNum(st.countries.length), label: t("home.countries").toLowerCase() },
        { n: fmtNum(st.perCategory.airport || 0), label: catLabel("airport", t, { plural: true }).toLowerCase() },
        { n: fmtNum(st.perCategory.stadium || 0), label: catLabel("stadium", t, { plural: true }).toLowerCase() },
      ],
    };
  }, [key, b, st, data.badges, t, fmtNum, fmtDate]);

  const text = card ? t("share.text", { badge: card.title }) : "";

  useEffect(() => {
    if (!card || !earned) return;
    let url;
    let cancelled = false;
    (async () => {
      const canvas = await drawShareCard({ format, ...card });
      const blob = await canvasToBlob(canvas);
      if (cancelled) return;
      url = URL.createObjectURL(blob);
      setImg({ url, blob });
    })();
    return () => { cancelled = true; if (url) URL.revokeObjectURL(url); };
  }, [card, earned, format]);

  const fileName = `experiences-${key}-${format}.png`;
  const save = () => {
    if (!img) return;
    const a = Object.assign(document.createElement("a"), { href: img.url, download: fileName });
    a.click();
    toast(t("share.saved"));
  };

  // Menu di condivisione del telefono con l'immagine (serve HTTPS: sulla Wi-Fi di casa non c'è)
  const systemShare = async () => {
    if (!img || !navigator.canShare) return false;
    const file = new File([img.blob], fileName, { type: "image/png" });
    if (!navigator.canShare({ files: [file] })) return false;
    try { await navigator.share({ files: [file], text }); } catch (e) { if (e.name !== "AbortError") toast(String(e.message || e)); }
    return true;
  };

  const shareTo = async (n) => {
    if (await systemShare()) return;
    if (n?.url) { window.open(n.url(text), "_blank", "noopener"); return; }
    save();
    if (n) toast(t("share.uploadManually", { app: n.label }));
  };

  if (data.ready && (!card || !earned))
    return (
      <main className="screen no-nav">
        <header className="topbar">
          <button className="icon-btn" aria-label={t("settings.back")} onClick={() => router.back()}><Icon name="back" /></button>
          <h1>{t("share.title")}</h1>
        </header>
        <p className="empty">{t("share.notEarned")}</p>
      </main>
    );

  return (
    <main className="screen no-nav" style={{ alignItems: "stretch" }}>
      <header className="topbar">
        <button className="icon-btn" aria-label={t("settings.back")} onClick={() => router.back()}><Icon name="back" /></button>
        <h1>{t("share.title")}</h1>
      </header>

      <div className="segmented" role="group" aria-label={t("share.format")} style={{ alignSelf: "center" }}>
        <button aria-pressed={format === "story"} onClick={() => setFormat("story")} style={{ padding: "0 16px" }}>{t("share.story")}</button>
        <button aria-pressed={format === "post"} onClick={() => setFormat("post")} style={{ padding: "0 16px" }}>{t("share.post")}</button>
      </div>

      <div className={"share-preview " + format}>
        {img ? <img src={img.url} alt={card ? `${card.kicker}: ${card.title}. ${card.desc}` : ""} /> : <span className="muted small">…</span>}
      </div>

      <div className="share-apps">
        {NETWORKS.map((n) => (
          <button key={n.key} className="share-app" onClick={() => shareTo(n)} disabled={!img}>
            <span aria-hidden="true">{n.letter}</span>{n.label}
          </button>
        ))}
        <button className="share-app" onClick={() => shareTo(null)} disabled={!img}>
          <span aria-hidden="true"><Icon name="more" size={20} /></span>{t("share.more")}
        </button>
      </div>

      <div className="row gap-10">
        <button className="btn btn-ghost flex1" onClick={save} disabled={!img}><Icon name="download" size={16} />{t("share.saveImage")}</button>
        <button className="btn btn-ghost flex1" onClick={async () => { await copyText(text); toast(t("share.copied")); }}><Icon name="link" size={16} />{t("share.copyText")}</button>
      </div>
    </main>
  );
}

export default function SharePage() {
  return (
    <Suspense>
      <Share />
    </Suspense>
  );
}

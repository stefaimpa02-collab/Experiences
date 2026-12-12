"use client";
// 2.6 – "Condividi con un compagno": crea un link privato con una copia del viaggio o del percorso
import { useState } from "react";
import Link from "next/link";
import Icon from "./Icon";
import { toast } from "./Toast";
import { useI18n } from "@/lib/i18n";
import { useData } from "@/lib/db";
import { useSync } from "@/lib/sync";
import { useSettings } from "@/lib/settings";
import { LINK_DAYS, createCopyLink, revokeCopyLink } from "@/lib/copyLinks";

export function CopyShareButton({ kind, id }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className="btn btn-ghost" onClick={() => setOpen(true)}><Icon name="share" size={16} />{t("copy.button")}</button>
      {open && <CopyShareDialog kind={kind} id={id} onClose={() => setOpen(false)} />}
    </>
  );
}

function CopyShareDialog({ kind, id, onClose }) {
  const { t, fmtDate } = useI18n();
  const data = useData();
  const sync = useSync();
  const settings = useSettings();
  const [notes, setNotes] = useState(false);
  const [link, setLink] = useState(null); // { token, url, expires_at }
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const sender = settings.firstName || (settings.name || "").split(" ")[0] || "";

  const create = async () => {
    setBusy(true); setError("");
    try { setLink(await createCopyLink(kind, id, data, { notes, sender })); }
    catch (e) { console.error(e); setError(t("copy.error")); }
    setBusy(false);
  };
  const message = link ? t(kind === "trip" ? "copy.messageTrip" : "copy.messageRoute", { name: sender || "", url: link.url }) : "";
  const copy = async () => {
    try { await navigator.clipboard.writeText(link.url); toast(t("copy.copied")); } catch { window.prompt(t("copy.copyPrompt"), link.url); }
  };
  const nativeShare = async () => { try { await navigator.share({ title: "Experiences", text: message }); } catch { /* annullata */ } };
  const revoke = async () => {
    if (!confirm(t("copy.confirmRevoke"))) return;
    try { await revokeCopyLink(link.token); toast(t("copy.revoked")); onClose(); } catch { setError(t("copy.error")); }
  };

  return (
    <div className="dialog-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="dialog col gap-12" role="dialog" aria-labelledby="copy-title" style={{ maxHeight: "88dvh", overflowY: "auto" }}>
        <div className="row between" style={{ alignItems: "center" }}>
          <h2 id="copy-title" style={{ margin: 0 }}>{t("copy.title")}</h2>
          <button className="icon-btn" aria-label={t("visit.close")} onClick={onClose}><Icon name="close" size={18} /></button>
        </div>

        {!sync.user ? (
          <>
            <p className="muted small" style={{ margin: 0, lineHeight: 1.5 }}>{t("copy.needAccount")}</p>
            <Link href="/settings" className="btn btn-primary" onClick={onClose}>{t("copy.goAccount")}</Link>
          </>
        ) : !link ? (
          <>
            <p className="muted small" style={{ margin: 0, lineHeight: 1.5 }}>{t(kind === "trip" ? "copy.introTrip" : "copy.introRoute", { days: LINK_DAYS })}</p>
            <ul className="small" style={{ margin: 0, paddingLeft: 18, lineHeight: 1.6 }}>
              <li>{t(kind === "trip" ? "copy.includesTrip" : "copy.includesRoute")}</li>
              <li className="muted">{t("copy.excludes")}</li>
            </ul>
            <label className="row gap-10" style={{ alignItems: "center" }}>
              <input type="checkbox" checked={notes} onChange={(e) => setNotes(e.target.checked)} style={{ width: 20, height: 20, accentColor: "var(--accent)", flex: "none" }} />
              <span className="small">{t("copy.includeNotes")}</span>
            </label>
            {error && <p className="small" style={{ color: "var(--danger, #e5534b)", margin: 0 }}>{error}</p>}
            <button className="btn btn-primary btn-lg" disabled={busy} onClick={create}><Icon name="link" size={18} />{busy ? t("copy.creating") : t("copy.create")}</button>
          </>
        ) : (
          <>
            <p className="small" style={{ margin: 0, lineHeight: 1.5 }}>{t("copy.ready", { date: fmtDate(link.expires_at.slice(0, 10)) })}</p>
            <input className="input" readOnly value={link.url} onFocus={(e) => e.target.select()} aria-label={t("copy.linkLabel")} style={{ fontSize: 13 }} />
            <div className="row gap-8 wrap">
              <a className="btn btn-primary flex1" href={`https://wa.me/?text=${encodeURIComponent(message)}`} target="_blank" rel="noopener noreferrer">{t("copy.whatsapp")}</a>
              <a className="btn btn-ghost flex1" href={`mailto:?subject=${encodeURIComponent(t("copy.mailSubject"))}&body=${encodeURIComponent(message)}`}>{t("copy.email")}</a>
            </div>
            <div className="row gap-8 wrap">
              <button className="btn btn-ghost flex1" onClick={copy}>{t("copy.copy")}</button>
              {typeof navigator !== "undefined" && navigator.share && <button className="btn btn-ghost flex1" onClick={nativeShare}>{t("copy.more")}</button>}
            </div>
            {error && <p className="small" style={{ color: "var(--danger, #e5534b)", margin: 0 }}>{error}</p>}
            <button className="link-btn small" style={{ alignSelf: "center", color: "var(--text-2)" }} onClick={revoke}>{t("copy.revoke")}</button>
          </>
        )}
      </div>
    </div>
  );
}

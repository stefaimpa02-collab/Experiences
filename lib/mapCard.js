"use client";
// Immagine "la mia mappa": mappamondo con i paesi visitati colorati (e i percorsi),
// più un elenco personalizzabile (paesi, città, ristoranti, altre categorie, percorsi)
// per il mese, l'anno o in totale. Storia 1080×1920 o post 1080×1080, disegnata con <canvas>.
import { geoEqualEarth, geoMercator, geoPath } from "d3-geo";
import { cssFont, drawLogo } from "./shareCard";

const BG = "#0B1320";
const TEXT = "#F4F1E8";
const MUTED = "#9FB0C6";
const ACCENT = "#F2A65A";
const LAND = "#2B4466";
const SEA = "#0F1B2D";

function fitText(ctx, text, max) {
  let s = String(text || "");
  if (ctx.measureText(s).width <= max) return s;
  while (s.length > 1 && ctx.measureText(s + "…").width > max) s = s.slice(0, -1);
  return s + "…";
}

function drawMap(ctx, fc, visited, routes, places, box, bbox) {
  const ext = [[box.x, box.y], [box.x + box.w, box.y + box.h]];
  // mondo intero: Equal Earth (forma ovale); un continente: Mercatore dentro un riquadro arrotondato
  const proj = bbox
    ? geoMercator().fitExtent(ext, { type: "MultiPoint", coordinates: [bbox[0], bbox[1], [bbox[0][0], bbox[1][1]], [bbox[1][0], bbox[0][1]]] })
    : geoEqualEarth().fitExtent(ext, { type: "Sphere" });
  const path = geoPath(proj, ctx);
  const frame = () => { ctx.beginPath(); if (bbox) ctx.roundRect(box.x, box.y, box.w, box.h, 28); else path({ type: "Sphere" }); };
  ctx.save();
  frame(); ctx.fillStyle = SEA; ctx.fill();
  ctx.clip();
  if (fc) {
    for (const f of fc.features) {
      ctx.beginPath(); path(f);
      ctx.fillStyle = visited.has(String(f.id)) ? "#E0954E" : LAND;
      ctx.fill();
      ctx.strokeStyle = BG; ctx.lineWidth = 0.8; ctx.stroke();
    }
  }
  ctx.lineCap = "round"; ctx.lineJoin = "round";
  for (const r of routes) {
    if (!r.points?.length) continue;
    ctx.beginPath(); path({ type: "LineString", coordinates: r.points.map((p) => [p[0], p[1]]) });
    ctx.strokeStyle = BG; ctx.lineWidth = 7; ctx.stroke();
    ctx.strokeStyle = r.color; ctx.lineWidth = 3.5; ctx.stroke();
  }
  // un puntino per ogni luogo, così si vedono anche i posti in paesi piccoli
  for (const p of places || []) {
    const xy = proj([p.lng, p.lat]);
    if (!xy) continue;
    ctx.beginPath(); ctx.arc(xy[0], xy[1], 6, 0, Math.PI * 2);
    ctx.fillStyle = p.color || TEXT; ctx.fill();
    ctx.strokeStyle = BG; ctx.lineWidth = 2; ctx.stroke();
  }
  ctx.restore();
  frame(); ctx.strokeStyle = "#2A3D57"; ctx.lineWidth = 2; ctx.stroke();
}

/**
 * @param {{format: "story"|"post", kicker: string, title: string, subtitle: string, fc: any,
 *   visited: Set<string>, routes: {points: number[][], color: string}[],
 *   sections: {label: string, count: string, color: string, names: string[]}[],
 *   showNames: boolean, moreLabel: (n:number)=>string}} card
 */
export async function drawMapCard(card) {
  const head = cssFont("--font-grotesk", "'Space Grotesk', sans-serif");
  const body = cssFont("--font-inter", "Inter, sans-serif");
  try { await Promise.all([document.fonts.load(`700 72px ${head}`), document.fonts.load(`600 40px ${body}`)]); } catch {}

  const story = card.format === "story";
  const W = 1080, H = story ? 1920 : 1080;
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const ctx = c.getContext("2d");
  ctx.fillStyle = BG; ctx.fillRect(0, 0, W, H);

  const P = 72;
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";
  // intestazione
  ctx.fillStyle = ACCENT;
  ctx.font = `600 ${story ? 32 : 28}px ${body}`;
  ctx.letterSpacing = "5px";
  ctx.fillText(card.kicker.toUpperCase(), P, story ? 150 : 96);
  ctx.letterSpacing = "0px";
  ctx.fillStyle = TEXT;
  ctx.font = `700 ${story ? 76 : 60}px ${head}`;
  ctx.fillText(fitText(ctx, card.title, W - 2 * P), P, story ? 240 : 170);
  ctx.fillStyle = MUTED;
  ctx.font = `400 ${story ? 38 : 32}px ${body}`;
  ctx.fillText(fitText(ctx, card.subtitle, W - 2 * P), P, story ? 300 : 218);

  // mappa
  const box = story ? { x: 30, y: 340, w: 1020, h: 560 } : { x: 40, y: 250, w: 1000, h: 520 };
  drawMap(ctx, card.fc, card.visited, card.routes, card.places, box, card.bbox);

  // elenchi
  const secs = card.sections.slice(0, story ? 6 : 4);
  if (story) {
    const colW = (W - 2 * P - 40) / 2;
    const rowH = card.showNames ? 270 : 130;
    secs.forEach((s, i) => {
      const x = P + (i % 2) * (colW + 40);
      const y = 980 + Math.floor(i / 2) * rowH;
      ctx.fillStyle = s.color;
      ctx.beginPath(); ctx.arc(x + 10, y - 12, 10, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = MUTED; ctx.font = `600 30px ${body}`; ctx.textAlign = "left";
      ctx.fillText(fitText(ctx, s.label.toUpperCase(), colW - 150), x + 34, y);
      ctx.fillStyle = TEXT; ctx.font = `700 60px ${head}`; ctx.textAlign = "right";
      ctx.fillText(s.count, x + colW, y + 8);
      if (card.showNames) {
        ctx.textAlign = "left"; ctx.font = `400 32px ${body}`;
        const shown = s.names.slice(0, 4);
        shown.forEach((n, k) => { ctx.fillStyle = "#C9D4E3"; ctx.fillText(fitText(ctx, n, colW), x, y + 62 + k * 42); });
        if (s.names.length > shown.length) { ctx.fillStyle = MUTED; ctx.fillText(card.moreLabel(s.names.length - shown.length), x, y + 62 + shown.length * 42); }
      }
    });
  } else {
    const colW = (W - 2 * P) / Math.max(1, secs.length);
    secs.forEach((s, i) => {
      const cx = P + colW * i + colW / 2;
      ctx.textAlign = "center";
      ctx.fillStyle = TEXT; ctx.font = `700 64px ${head}`;
      ctx.fillText(s.count, cx, 860);
      ctx.fillStyle = s.color;
      ctx.beginPath(); ctx.arc(cx, 892, 8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = MUTED; ctx.font = `400 28px ${body}`;
      ctx.fillText(fitText(ctx, s.label.toLowerCase(), colW - 16), cx, 940);
    });
  }

  // firma
  const logo = story ? 76 : 60;
  const ly = story ? 1840 : 1030;
  ctx.font = `700 ${story ? 42 : 34}px ${head}`;
  const label = "Experiences";
  const tw = ctx.measureText(label).width;
  const lx = W / 2 - (logo + 20 + tw) / 2;
  drawLogo(ctx, lx, ly - logo * 0.72, logo, head);
  ctx.fillStyle = TEXT; ctx.textAlign = "left";
  ctx.fillText(label, lx + logo + 20, ly);
  return c;
}

"use client";
// Immagine da condividere (storia 1080×1920 o post 1080×1080), disegnata sul dispositivo con <canvas>
// seguendo la schermata "Condividi traguardo" di 02-design.

const BG = "#0B1320";
const TEXT = "#F4F1E8";
const MUTED = "#9FB0C6";
const ACCENT = "#3DD6C4";

export function cssFont(varName, fallback) {
  const v = getComputedStyle(document.documentElement).getPropertyValue(varName).trim();
  return v || fallback;
}

function wrap(ctx, text, maxWidth) {
  const words = String(text || "").split(/\s+/);
  const lines = [];
  let line = "";
  for (const w of words) {
    const test = line ? line + " " + w : w;
    if (ctx.measureText(test).width > maxWidth && line) { lines.push(line); line = w; } else line = test;
  }
  if (line) lines.push(line);
  return lines.slice(0, 3);
}

// Icona "medaglia" (stesso disegno di components/Icon.js, griglia 24×24)
function drawMedal(ctx, cx, cy, size, color) {
  const s = size / 24;
  ctx.save();
  ctx.translate(cx - 12 * s, cy - 12 * s);
  ctx.scale(s, s);
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.arc(12, 9, 6, 0, Math.PI * 2);
  ctx.stroke();
  ctx.stroke(new Path2D("M8.5 14 7 22l5-3 5 3-1.5-8"));
  ctx.restore();
}

// Logo "Es" variante Rotta
export function drawLogo(ctx, x, y, size, head) {
  const s = size / 180;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.fillStyle = "#15233A";
  ctx.beginPath();
  ctx.roundRect(0, 0, 180, 180, 40);
  ctx.fill();
  ctx.strokeStyle = "#F2A65A";
  ctx.lineWidth = 5;
  ctx.setLineDash([10, 9]);
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(34, 120);
  ctx.quadraticCurveTo(90, 20, 146, 70);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = "#F2A65A";
  ctx.beginPath(); ctx.arc(146, 70, 9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = ACCENT;
  ctx.beginPath(); ctx.arc(34, 120, 7, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = TEXT;
  ctx.font = `700 80px ${head}`;
  ctx.textAlign = "center";
  ctx.fillText("Es", 92, 132);
  ctx.restore();
}

/**
 * @param {{format: "story"|"post", kicker: string, title: string, desc: string, color: string,
 *          stats: {n: string, label: string}[]}} card
 * @returns {Promise<HTMLCanvasElement>}
 */
export async function drawShareCard({ format, kicker, title, desc, color, stats }) {
  const head = cssFont("--font-grotesk", "'Space Grotesk', sans-serif");
  const body = cssFont("--font-inter", "Inter, sans-serif");
  try { await Promise.all([document.fonts.load(`700 72px ${head}`), document.fonts.load(`600 40px ${body}`)]); } catch {}

  const story = format === "story";
  const W = 1080;
  const H = story ? 1920 : 1080;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d");

  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);

  // globo stilizzato in alto a destra
  ctx.save();
  ctx.globalAlpha = 0.35;
  ctx.strokeStyle = ACCENT;
  ctx.lineWidth = 5;
  const gx = W - 90, gy = story ? 140 : 90, gr = story ? 430 : 330;
  ctx.beginPath(); ctx.arc(gx, gy, gr, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(gx, gy, gr * 0.42, gr, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(gx, gy, gr, gr * 0.36, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();

  // posizioni verticali: storia più ariosa, post più compatto
  const Y = story
    ? { kicker: 300, medal: 760, r: 190, title: 1150, desc: 1225, stats: 1520, logo: 1720 }
    : { kicker: 130, medal: 360, r: 130, title: 610, desc: 675, stats: 850, logo: 960 };

  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = ACCENT;
  ctx.font = `600 ${story ? 34 : 30}px ${body}`;
  ctx.letterSpacing = "6px";
  ctx.fillText(kicker.toUpperCase(), W / 2, Y.kicker);
  ctx.letterSpacing = "0px";

  // medaglia con alone
  ctx.fillStyle = "#1B4E4E";
  ctx.beginPath(); ctx.arc(W / 2, Y.medal, Y.r + (story ? 34 : 26), 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.arc(W / 2, Y.medal, Y.r, 0, Math.PI * 2); ctx.fill();
  drawMedal(ctx, W / 2, Y.medal, Y.r * 1.05, BG);

  ctx.fillStyle = TEXT;
  ctx.font = `700 ${story ? 84 : 68}px ${head}`;
  ctx.fillText(title, W / 2, Y.title, W - 120);

  ctx.fillStyle = "#C9D4E3";
  ctx.font = `400 ${story ? 40 : 34}px ${body}`;
  wrap(ctx, desc, W - 220).forEach((l, i) => ctx.fillText(l, W / 2, Y.desc + i * (story ? 54 : 46)));

  // numeri
  const colW = story ? 260 : 240;
  const x0 = W / 2 - ((stats.length - 1) * colW) / 2;
  stats.forEach((st, i) => {
    ctx.fillStyle = TEXT;
    ctx.font = `700 ${story ? 72 : 60}px ${head}`;
    ctx.fillText(st.n, x0 + i * colW, Y.stats);
    ctx.fillStyle = MUTED;
    ctx.font = `400 ${story ? 34 : 30}px ${body}`;
    ctx.fillText(st.label, x0 + i * colW, Y.stats + (story ? 52 : 44));
  });

  // firma
  const logo = story ? 84 : 64;
  ctx.font = `700 ${story ? 44 : 36}px ${head}`;
  const label = "Experiences";
  const tw = ctx.measureText(label).width;
  const lx = W / 2 - (logo + 22 + tw) / 2;
  drawLogo(ctx, lx, Y.logo - logo * 0.72, logo, head);
  ctx.fillStyle = TEXT;
  ctx.textAlign = "left";
  ctx.fillText(label, lx + logo + 22, Y.logo);

  return c;
}

export const canvasToBlob = (c) => new Promise((res) => c.toBlob(res, "image/png"));

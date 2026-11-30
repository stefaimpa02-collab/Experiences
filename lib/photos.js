"use client";
import { localDay } from "./dates";
// Foto: riduzione prima del salvataggio e lettura del GPS (EXIF)

export async function resizeImage(file, max = 1600, quality = 0.85) {
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bmp.width * scale);
    canvas.height = Math.round(bmp.height * scale);
    canvas.getContext("2d").drawImage(bmp, 0, 0, canvas.width, canvas.height);
    return await new Promise((res) => canvas.toBlob((b) => res(b || file), "image/jpeg", quality));
  } catch {
    return file;
  }
}

export async function readGps(file) {
  try {
    const exifr = (await import("exifr")).default;
    const gps = await exifr.gps(file);
    const meta = await exifr.parse(file, ["DateTimeOriginal"]).catch(() => null);
    if (!gps || !Number.isFinite(gps.latitude)) return null;
    const d = meta?.DateTimeOriginal instanceof Date ? localDay(meta.DateTimeOriginal) : null;
    return { lat: gps.latitude, lng: gps.longitude, date: d };
  } catch {
    return null;
  }
}

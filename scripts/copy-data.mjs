// Copia in public/ i file che il browser scarica a parte:
// - confini dei paesi (Natural Earth via world-atlas)
// - worker di MapLibre (il bundler non lo include da solo)
import { copyFileSync, mkdirSync } from "node:fs";
mkdirSync("public/data", { recursive: true });
mkdirSync("public/maplibre", { recursive: true });
copyFileSync("node_modules/world-atlas/countries-50m.json", "public/data/countries-50m.json");
copyFileSync("node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs", "public/maplibre/maplibre-gl-worker.mjs");

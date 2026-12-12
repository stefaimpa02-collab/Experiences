// PWA: l'app si installa sul telefono dalla schermata Home
// 2.6 (Google Play): id fisso, orientamento verticale, categorie e screenshot con il percorso giusto
export default function manifest() {
  return {
    id: "/",
    name: "Experiences – Travel Atlas",
    short_name: "Experiences",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    lang: "en",
    categories: ["travel", "navigation", "lifestyle"],
    background_color: "#0E1726",
    theme_color: "#0E1726",
    // anteprime mostrate da Android/Chrome quando si installa l'app (le stesse schermate della presentazione /about)
    screenshots: ["01-globe", "02-place", "03-route", "04-stats", "05-trips"].map((s) => ({ src: `/landing/en/${s}.webp`, sizes: "645x1398", type: "image/webp", form_factor: "narrow" })),
    description: "Track restaurants, stadiums, airports, experiences, routes and trips on a 3D globe.",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}

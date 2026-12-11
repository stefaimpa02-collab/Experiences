// PWA: l'app si installa sul telefono dalla schermata Home
export default function manifest() {
  return {
    name: "Experiences – Travel Atlas",
    short_name: "Experiences",
    start_url: "/",
    display: "standalone",
    background_color: "#0E1726",
    theme_color: "#0E1726",
    // anteprime mostrate da Android/Chrome quando si installa l'app
    screenshots: ["01-globe", "03-route", "04-stats", "05-trips"].map((s) => ({ src: `/landing/${s}.webp`, sizes: "645x1398", type: "image/webp", form_factor: "narrow" })),
    description: "Track restaurants, stadiums, airports, experiences, routes and trips on a 3D globe.",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}

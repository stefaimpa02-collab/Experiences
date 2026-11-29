// PWA: l'app si installa sul telefono dalla schermata Home
export default function manifest() {
  return {
    name: "Experiences – Travel Atlas",
    short_name: "Experiences",
    start_url: "/",
    display: "standalone",
    background_color: "#0E1726",
    theme_color: "#0E1726",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}

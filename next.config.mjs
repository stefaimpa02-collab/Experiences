/** @type {import('next').NextConfig} */

// Content-Security-Policy: elenco dei siti con cui l'app può parlare.
// Se aggiungi un servizio esterno (mappe, ricerca, percorsi…), aggiungilo qui o il browser lo blocca.
function csp() {
  const dev = process.env.NODE_ENV !== "production";
  const supabase = "https://*.supabase.co wss://*.supabase.co";
  const services = [
    "https://tiles.openfreemap.org",          // mappa
    "https://nominatim.openstreetmap.org",    // ricerca luoghi
    "https://photon.komoot.io",               // luoghi vicini
    "https://overpass-api.de",                // luoghi vicini (dettagli)
    "https://routing.openstreetmap.de",       // percorsi pianificati
  ].join(" ");
  return [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: blob: https://tiles.openfreemap.org ${supabase}`,
    "font-src 'self' data:",
    `connect-src 'self' data: blob: ${supabase} ${services}${dev ? " ws: wss:" : ""}`,
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}

// Intestazioni di sicurezza per tutte le pagine
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },              // il browser non "indovina" il tipo dei file
  { key: "X-Frame-Options", value: "DENY" },                        // l'app non può essere incorporata in altri siti
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" }, // ai siti esterni (mappe, ricerca) arriva solo il dominio
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(self)" },
  { key: "Content-Security-Policy", value: csp() },                 // da quali siti l'app può caricare cose
];

const nextConfig = {
  reactStrictMode: true,
  agentRules: false,
  poweredByHeader: false,
  // Permette di aprire il server di sviluppo dal telefono sulla stessa Wi-Fi (solo `npm run dev`)
  allowedDevOrigins: ['127.0.0.1', 'localhost.', '192.168.*.*', '10.*.*.*', '*.local'], // 127.0.0.1 e "localhost." (col punto): prove con dati separati da localhost
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};
export default nextConfig;

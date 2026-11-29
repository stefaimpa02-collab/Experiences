/** @type {import('next').NextConfig} */

// Intestazioni di sicurezza per tutte le pagine
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },              // il browser non "indovina" il tipo dei file
  { key: "X-Frame-Options", value: "DENY" },                        // l'app non può essere incorporata in altri siti
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" }, // ai siti esterni (mappe, ricerca) arriva solo il dominio
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(self)" },
];

const nextConfig = {
  reactStrictMode: true,
  agentRules: false,
  poweredByHeader: false,
  // Permette di aprire il server di sviluppo dal telefono sulla stessa Wi-Fi (solo `npm run dev`)
  allowedDevOrigins: ['192.168.*.*', '10.*.*.*', '*.local'],
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};
export default nextConfig;

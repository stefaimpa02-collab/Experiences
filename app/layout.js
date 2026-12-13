import { Inter, Lora, Space_Grotesk } from "next/font/google";
import "./globals.css";
import Providers from "./providers";

const inter = Inter({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-inter" });
const grotesk = Space_Grotesk({ subsets: ["latin"], weight: ["500", "700"], variable: "--font-grotesk" });
// design 04 B: titolo della home "Il mio / atlante" in Lora corsivo
const lora = Lora({ subsets: ["latin"], weight: ["600"], style: ["italic"], variable: "--font-serif" });

export const metadata = {
  title: "Experiences – Travel Atlas",
  description: "Track the places, restaurants, airports, stadiums and experiences you've visited on a 3D globe.",
  applicationName: "Experiences",
  appleWebApp: { capable: true, title: "Experiences", statusBarStyle: "black-translucent" },
  // Icona PNG per "Aggiungi alla schermata Home" su iPhone (iOS non usa l'SVG)
  icons: { apple: "/apple-touch-icon.png" },
};

export const viewport = {
  themeColor: "#0E1726",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${inter.variable} ${grotesk.variable} ${lora.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: `try{if(JSON.parse(localStorage.getItem("exp.settings")||"{}").theme==="sky")document.documentElement.dataset.theme="sky"}catch(e){}` }} />
      </head>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}

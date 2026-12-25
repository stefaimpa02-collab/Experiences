"use client";
import { I18nProvider } from "@/lib/i18n";
import Toaster from "@/components/Toast";
import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { startSync, useSync } from "@/lib/sync";
import { profileComplete, useSettings } from "@/lib/settings";
import { peekPendingCopy, takePendingCopy } from "@/lib/copyLinks";
import { inAndroidApp } from "@/lib/feedback";

// Registrazione obbligatoria: finché il profilo non è completo si resta su /welcome.
// Dalla 2.5 chi apre il sito nel browser senza account vede prima la presentazione (/about);
// dall'app installata sul telefono (schermata Home) si va dritti alla registrazione.
// Vale anche per chi ha già fatto l'accesso: se il profilo nel cloud non è completo, lo completa qui.
function RegistrationGate({ children }) {
  const s = useSettings();
  const sync = useSync();
  const path = usePathname();
  const router = useRouter();
  const open = path === "/s" || path === "/about" || path === "/welcome" || path === "/reset" || path === "/privacy" || path === "/terms"; // privacy e termini si leggono anche prima di registrarsi
  // chi ha già fatto l'accesso aspetta la prima sincronizzazione (il profilo può arrivare dal cloud)
  const waiting = !s._loaded || !sync.ready || (sync.user && !profileComplete(s) && !sync.lastSync && !sync.error);
  const ok = profileComplete(s);

  // 2.6: link di una copia aperto prima di avere l'account → dopo l'accesso si torna lì
  useEffect(() => {
    if (!waiting && ok && sync.user && path !== "/s" && peekPendingCopy()) router.replace(`/s?t=${takePendingCopy()}`);
  }, [waiting, ok, sync.user, path, router]);

  useEffect(() => {
    if (!waiting && !ok && !open) {
      const installed = window.matchMedia?.("(display-mode: standalone)").matches || window.navigator.standalone;
      router.replace(installed ? "/welcome" : "/about");
    }
  }, [waiting, ok, open, router]);

  if (open || (!waiting && ok)) return children;
  return null;
}

// Tema scelto nelle Impostazioni: <html data-theme="sky"> per il design D, niente per quello scuro
function ThemeSync() {
  const s = useSettings();
  useEffect(() => {
    if (!s._loaded) return;
    const sky = s.theme === "sky";
    document.documentElement.dataset.theme = sky ? "sky" : "dark";
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", sky ? "#EEF4FB" : "#0E1726");
  }, [s._loaded, s.theme]);
  return null;
}

// 2.6: service worker (public/sw.js) per l'app installata e per Google Play: apertura veloce e pagina offline.
// Solo online (in sviluppo darebbe copie vecchie mentre modifichi il codice).
function registerServiceWorker() {
  if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
  const go = () => navigator.serviceWorker.register("/sw.js").catch((e) => console.warn("[sw]", e));
  if (document.readyState === "complete") go(); else window.addEventListener("load", go, { once: true });
}

export default function Providers({ children }) {
  useEffect(() => { startSync(); registerServiceWorker(); inAndroidApp(); }, []); // inAndroidApp: ricorda se il sito è aperto dall'app di Google Play
  return (
    <I18nProvider>
      <ThemeSync />
      <RegistrationGate>{children}</RegistrationGate>
      <Toaster />
    </I18nProvider>
  );
}

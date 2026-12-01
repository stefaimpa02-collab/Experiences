"use client";
import { I18nProvider } from "@/lib/i18n";
import Toaster from "@/components/Toast";
import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { startSync, useSync } from "@/lib/sync";
import { profileComplete, useSettings } from "@/lib/settings";

// Registrazione obbligatoria: finché il profilo non è completo si resta su /welcome.
// Vale anche per chi ha già fatto l'accesso: se il profilo nel cloud non è completo, lo completa qui.
function RegistrationGate({ children }) {
  const s = useSettings();
  const sync = useSync();
  const path = usePathname();
  const router = useRouter();
  const open = path === "/welcome" || path === "/reset" || path === "/privacy" || path === "/terms"; // privacy e termini si leggono anche prima di registrarsi
  // chi ha già fatto l'accesso aspetta la prima sincronizzazione (il profilo può arrivare dal cloud)
  const waiting = !s._loaded || !sync.ready || (sync.user && !profileComplete(s) && !sync.lastSync && !sync.error);
  const ok = profileComplete(s);

  useEffect(() => {
    if (!waiting && !ok && !open) router.replace("/welcome");
  }, [waiting, ok, open, router]);

  if (open || (!waiting && ok)) return children;
  return null;
}

export default function Providers({ children }) {
  useEffect(() => { startSync(); }, []);
  return (
    <I18nProvider>
      <RegistrationGate>{children}</RegistrationGate>
      <Toaster />
    </I18nProvider>
  );
}

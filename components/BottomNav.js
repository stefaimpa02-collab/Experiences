"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import Icon from "./Icon";
import { useI18n } from "@/lib/i18n";

const ITEMS = [
  { href: "/", icon: "globe", key: "nav.globe" },
  { href: "/map", icon: "map", key: "nav.map" },
  { href: "/add", icon: "plus", key: "nav.add", fab: true },
  { href: "/trips", icon: "trips", key: "nav.trips" },
  { href: "/stats", icon: "stats", key: "nav.stats" },
];

export default function BottomNav() {
  const path = usePathname();
  const { t } = useI18n();
  return (
    <nav className="bottom-nav" aria-label="Main">
      {ITEMS.map((it) =>
        it.fab ? (
          <Link key={it.href} href={it.href} className="nav-fab" aria-label={t(it.key)}>
            <Icon name="plus" size={26} stroke={2.4} />
          </Link>
        ) : (
          <Link key={it.href} href={it.href} className={"nav-item" + (path === it.href || (it.href === "/stats" && ["/badges", "/goals"].includes(path)) || (it.href === "/trips" && (path.startsWith("/routes") || path === "/route")) ? " active" : "")} aria-current={path === it.href ? "page" : undefined}>
            <Icon name={it.icon} size={24} stroke={1.8} />
            {t(it.key)}
          </Link>
        )
      )}
    </nav>
  );
}

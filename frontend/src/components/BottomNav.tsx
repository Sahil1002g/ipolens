"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpen, Bookmark, Columns3, Home, ScatterChart } from "lucide-react";
import { useI18n } from "@/i18n";

export function BottomNav() {
  const pathname = usePathname();
  const { t } = useI18n();

  const items = [
    { href: "/", label: t.nav.home, Icon: Home, active: pathname === "/" || pathname.startsWith("/ipos/") },
    { href: "/compare", label: t.nav.compare, Icon: Columns3, active: pathname.startsWith("/compare") },
    { href: "/past-ipos", label: t.nav.past, Icon: ScatterChart, active: pathname.startsWith("/past-ipos") },
    { href: "/watchlist", label: t.nav.watchlist, Icon: Bookmark, active: pathname.startsWith("/watchlist") },
    { href: "/glossary", label: t.nav.glossary, Icon: BookOpen, active: pathname.startsWith("/glossary") },
  ];

  return (
    <nav
      aria-label="Primary navigation"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--border)] bg-[var(--card)]/95 backdrop-blur-md"
    >
      <div className="mx-auto grid max-w-4xl grid-cols-5 px-1 pb-[env(safe-area-inset-bottom)]">
        {items.map(({ href, label, Icon, active }) => (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={`flex min-h-[58px] flex-col items-center justify-center gap-1 rounded-xl px-1 text-[11px] font-medium transition focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--accent)] ${
              active
                ? "text-[var(--accent-text)]"
                : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            }`}
          >
            <Icon className="h-5 w-5" strokeWidth={active ? 2.25 : 1.75} aria-hidden="true" />
            <span className="truncate">{label}</span>
          </Link>
        ))}
      </div>
    </nav>
  );
}

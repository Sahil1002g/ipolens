"use client";

import Link from "next/link";
import { useEffect } from "react";
import { BarChart3 } from "lucide-react";
import { BottomNav } from "./BottomNav";
import { DisclaimerBanner } from "./DisclaimerBanner";
import { LanguageToggle } from "./LanguageToggle";
import { ThemeToggle } from "./ThemeToggle";
import { ViewModeToggle } from "./ViewModeToggle";
import { useI18n } from "@/i18n";

export function AppShell({ children }: { children: React.ReactNode }) {
  const { t } = useI18n();

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, []);

  return (
    <div className="min-h-screen bg-[var(--surface)] text-[var(--text-primary)]">
      <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--card)]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-2 px-4 py-2.5">
          <Link
            href="/"
            className="flex min-h-[40px] items-center gap-2 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--accent)] text-white dark:text-slate-950">
              <BarChart3 className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="text-base font-bold tracking-tight">{t.brand}</span>
          </Link>

          <div className="flex items-center gap-1.5">
            <ViewModeToggle />
            <LanguageToggle />
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 pt-4 pb-28">{children}</main>

      <footer className="mx-auto max-w-4xl px-4 pb-24">
        <div className="space-y-2 border-t border-[var(--border)] pt-4">
          <DisclaimerBanner compact />
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
            <span>© {new Date().getFullYear()} IPOLens</span>
            <div className="flex items-center gap-3">
              <Link
                href="/review"
                className="underline underline-offset-2 transition hover:text-[var(--accent-text)]"
              >
                Review queue
              </Link>
              <Link
                href="/terms"
                className="underline underline-offset-2 transition hover:text-[var(--accent-text)]"
              >
                {t.controls.termsLink}
              </Link>
            </div>
          </div>
        </div>
      </footer>

      <BottomNav />
    </div>
  );
}

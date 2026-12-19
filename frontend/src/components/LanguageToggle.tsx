"use client";

import { useI18n } from "@/i18n";

export function LanguageToggle() {
  const { locale, setLocale } = useI18n();
  const next = locale === "en" ? "hi" : "en";
  return (
    <button
      type="button"
      onClick={() => setLocale(next)}
      aria-label={locale === "en" ? "Switch language to Hindi" : "Switch language to English"}
      className="inline-flex min-h-[40px] items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--card)] px-2.5 text-xs font-semibold text-[var(--text-secondary)] transition hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
    >
      {locale === "en" ? "हिं" : "EN"}
    </button>
  );
}

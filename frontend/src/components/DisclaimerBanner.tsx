"use client";

import { Info } from "lucide-react";
import { useI18n } from "@/i18n";

export function DisclaimerBanner({ compact = false }: { compact?: boolean }) {
  const { t } = useI18n();
  return (
    <div
      role="note"
      className={`flex items-start gap-2 rounded-xl border border-[var(--border)] bg-[var(--card-subtle)] text-[var(--text-secondary)] ${
        compact ? "px-3 py-2 text-[11px]" : "px-3.5 py-3 text-xs"
      }`}
    >
      <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
      <p className="leading-relaxed">{t.disclaimer}</p>
    </div>
  );
}

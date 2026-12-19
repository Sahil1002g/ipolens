"use client";

import { BarChart2 } from "lucide-react";
import type { SubscriptionSummary } from "@/lib/types";
import { formatTimes } from "@/lib/format";
import { useI18n } from "@/i18n";

export function MiniSubscriptionBar({
  summary,
}: {
  summary?: SubscriptionSummary | null;
}) {
  const { t } = useI18n();

  if (!summary || summary.categories.length === 0) {
    return (
      <div className="rounded-xl bg-[var(--card-subtle)] px-3 py-2 text-xs text-[var(--text-muted)]">
        {t.card.noSubscriptionYet}
      </div>
    );
  }

  const total = summary.total_times ?? 0;
  // Cap visual width at 25x so early issues still remain legible; label always shows exact value.
  const barPct = Math.min(100, Math.max(4, (total / 25) * 100));
  const lookup = Object.fromEntries(summary.categories.map((c) => [c.category, c.times]));

  return (
    <div className="space-y-1.5 rounded-xl bg-[var(--card-subtle)] p-2.5">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="inline-flex items-center gap-1 font-medium text-[var(--text-secondary)]">
          <BarChart2 className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
          {t.card.subscription}
        </span>
        <span className="font-semibold tabular-nums text-[var(--text-primary)]">
          {formatTimes(total)} {t.detail.overall}
        </span>
      </div>

      <div
        role="img"
        aria-label={`Overall subscription ${formatTimes(total)}`}
        className="h-2 w-full overflow-hidden rounded-full bg-[var(--border)]"
      >
        <div
          className="h-full rounded-full bg-[var(--accent)] transition-all"
          style={{ width: `${barPct}%` }}
        />
      </div>

      <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] tabular-nums text-[var(--text-muted)]">
        {lookup.qib !== undefined && (
          <span>
            {t.detail.qib} <strong className="text-[var(--text-secondary)]">{formatTimes(lookup.qib)}</strong>
          </span>
        )}
        {lookup.nii !== undefined && (
          <span>
            {t.detail.nii} <strong className="text-[var(--text-secondary)]">{formatTimes(lookup.nii)}</strong>
          </span>
        )}
        {lookup.retail !== undefined && (
          <span>
            {t.detail.retail} <strong className="text-[var(--text-secondary)]">{formatTimes(lookup.retail)}</strong>
          </span>
        )}
      </div>
    </div>
  );
}

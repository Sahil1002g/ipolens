"use client";

import { CalendarCheck, ExternalLink, PieChart } from "lucide-react";
import type { IPODetail, ProvenanceRef } from "@/lib/types";
import { formatShortDate } from "@/lib/format";
import { useI18n } from "@/i18n";
import { ProvenanceBadge } from "./ProvenanceBadge";

interface ReservationSectionProps {
  ipo: IPODetail;
  provenance?: ProvenanceRef;
}

export function ReservationSection({ ipo, provenance }: ReservationSectionProps) {
  const { t } = useI18n();
  const terms = ipo.issue_terms;

  const segments = [
    { key: "qib", label: t.detail.qib, pct: terms?.qib_quota_pct ?? 0, color: "bg-[var(--accent)] text-white dark:text-slate-950" },
    { key: "nii", label: t.detail.nii, pct: terms?.nii_quota_pct ?? 0, color: "bg-slate-500 text-white" },
    { key: "retail", label: t.detail.retail, pct: terms?.retail_quota_pct ?? 0, color: "bg-slate-300 text-slate-900 dark:bg-slate-600 dark:text-slate-100" },
  ].filter((s) => s.pct > 0);

  if (segments.length === 0 && !ipo.allotment_date && !ipo.refund_date) return null;

  return (
    <section
      aria-labelledby="reservation-heading"
      className="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="reservation-heading" className="flex items-center gap-2 text-base font-semibold">
          <PieChart className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
          {t.detail.reservationHeading}
        </h2>
        <ProvenanceBadge
          source={provenance?.source}
          asOf={provenance?.as_of ?? provenance?.fetched_at}
          url={provenance?.source_url}
          compact
        />
      </div>

      {ipo.descriptive_lines.reservation && (
        <p className="text-xs text-[var(--text-secondary)]">{ipo.descriptive_lines.reservation}</p>
      )}

      {segments.length > 0 && (
        <div className="space-y-2">
          <div
            role="img"
            aria-label={segments.map((s) => `${s.label} ${s.pct}%`).join(", ")}
            className="flex h-7 w-full overflow-hidden rounded-xl bg-[var(--card-subtle)]"
          >
            {segments.map((seg) => (
              <div
                key={seg.key}
                className={`flex h-full items-center justify-center text-xs font-semibold ${seg.color}`}
                style={{ width: `${seg.pct}%` }}
              >
                {seg.pct >= 12 ? `${seg.label} ${seg.pct}%` : `${seg.pct}%`}
              </div>
            ))}
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-[var(--text-secondary)]">
            {segments.map((seg) => (
              <span key={seg.key}>
                {seg.label}: <strong className="tabular-nums text-[var(--text-primary)]">{seg.pct}%</strong>
              </span>
            ))}
          </div>
          <p className="text-xs text-[var(--text-muted)]">{t.detail.reservationCaption}</p>
        </div>
      )}

      {/* Allotment / refund / credit / listing dates */}
      <div className="space-y-2 border-t border-[var(--border)] pt-3">
        <p className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
          <CalendarCheck className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
          {t.detail.allotmentDatesHeading}
        </p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <div className="rounded-xl bg-[var(--card-subtle)] p-2.5">
            <p className="text-[11px] text-[var(--text-muted)]">{t.detail.allotmentDate}</p>
            <p className="mt-0.5 text-xs font-semibold">{formatShortDate(ipo.allotment_date)}</p>
          </div>
          <div className="rounded-xl bg-[var(--card-subtle)] p-2.5">
            <p className="text-[11px] text-[var(--text-muted)]">{t.detail.refundDate}</p>
            <p className="mt-0.5 text-xs font-semibold">{formatShortDate(ipo.refund_date)}</p>
          </div>
          <div className="rounded-xl bg-[var(--card-subtle)] p-2.5">
            <p className="text-[11px] text-[var(--text-muted)]">{t.detail.creditDate}</p>
            <p className="mt-0.5 text-xs font-semibold">{formatShortDate(ipo.credit_date)}</p>
          </div>
          <div className="rounded-xl bg-[var(--card-subtle)] p-2.5">
            <p className="text-[11px] text-[var(--text-muted)]">{t.detail.listingDate}</p>
            <p className="mt-0.5 text-xs font-semibold">{formatShortDate(ipo.listing_date)}</p>
          </div>
        </div>

        {ipo.registrar_name && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <p className="text-xs text-[var(--text-muted)]">
              {t.detail.registrar}:{" "}
              <span className="font-medium text-[var(--text-secondary)]">{ipo.registrar_name}</span>
            </p>
            {ipo.registrar_url && (
              <a
                href={ipo.registrar_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-[var(--accent-soft)] px-3 text-xs font-semibold text-[var(--accent-text)]"
              >
                {t.detail.checkAllotment}
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

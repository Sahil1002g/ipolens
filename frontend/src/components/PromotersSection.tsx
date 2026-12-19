"use client";

import { ExternalLink, Shield } from "lucide-react";
import type { PromotersResponse } from "@/lib/types";
import { useI18n } from "@/i18n";
import { ProvenanceBadge } from "./ProvenanceBadge";

export function PromotersSection({ data }: { data: PromotersResponse | null }) {
  const { t } = useI18n();

  if (!data || (data.holdings.length === 0 && data.litigation.length === 0)) return null;

  const prov = data.provenance[0];
  const pre = data.pre_issue_total_pct ?? 0;
  const post = data.post_issue_total_pct ?? 0;

  return (
    <section
      aria-labelledby="promoters-heading"
      className="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="promoters-heading" className="flex items-center gap-2 text-base font-semibold">
          <Shield className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
          {t.detail.promotersHeading}
        </h2>
        <ProvenanceBadge
          source={prov?.source}
          asOf={prov?.as_of ?? prov?.fetched_at}
          url={data.rhp_url ?? prov?.source_url}
          compact
        />
      </div>

      <p className="text-xs text-[var(--text-secondary)]">{data.summary_text}</p>

      {/* Pre / Post stacked horizontal bars */}
      <div className="space-y-3">
        {[
          { label: t.detail.preIssueLabel, pct: pre, barClass: "bg-[var(--accent)]" },
          { label: t.detail.postIssueLabel, pct: post, barClass: "bg-slate-600 dark:bg-slate-400" },
        ].map((row) => (
          <div key={row.label} className="space-y-1">
            <div className="flex justify-between text-xs font-medium">
              <span>{row.label}</span>
              <span className="tabular-nums">
                {row.pct.toFixed(1)}% promoter · {(100 - row.pct).toFixed(1)}% public
              </span>
            </div>
            <div
              role="img"
              aria-label={`${row.label} promoter holding ${row.pct.toFixed(1)}%`}
              className="flex h-5 w-full overflow-hidden rounded-lg bg-[var(--card-subtle)]"
            >
              <div
                className={`h-full ${row.barClass}`}
                style={{ width: `${Math.min(100, Math.max(0, row.pct))}%` }}
              />
            </div>
          </div>
        ))}
      </div>

      {/* Pledged + Litigation count tiles */}
      <div className="grid grid-cols-2 gap-2.5">
        <div className="rounded-xl bg-[var(--card-subtle)] p-3">
          <p className="text-[11px] text-[var(--text-muted)]">{t.detail.pledgedTile}</p>
          <p className="mt-1 text-base font-bold tabular-nums">
            {data.max_pledged_pct != null ? `${data.max_pledged_pct.toFixed(1)}%` : "0.0%"}
          </p>
        </div>
        <div className="rounded-xl bg-[var(--card-subtle)] p-3">
          <p className="text-[11px] text-[var(--text-muted)]">{t.detail.litigationTile}</p>
          <p className="mt-1 text-base font-bold tabular-nums">{data.total_litigation_cases}</p>
        </div>
      </div>

      {/* Litigation category chips */}
      {data.litigation.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {data.litigation.map((item, idx) => (
            <span
              key={`${item.party_type}-${item.category}-${idx}`}
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--card-subtle)] px-2.5 py-1 text-xs text-[var(--text-secondary)]"
            >
              <span className="capitalize">
                {item.party_type} {item.category}:
              </span>
              <strong className="tabular-nums text-[var(--text-primary)]">{item.case_count}</strong>
              {item.pdf_page != null && data.rhp_url && (
                <a
                  href={data.rhp_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-0.5 text-[11px] text-[var(--accent-text)] hover:underline"
                >
                  p.{item.pdf_page}
                  <ExternalLink className="h-2.5 w-2.5" aria-hidden="true" />
                </a>
              )}
            </span>
          ))}
        </div>
      )}

      <p className="text-xs text-[var(--text-muted)]">{t.detail.promotersCaption}</p>
    </section>
  );
}

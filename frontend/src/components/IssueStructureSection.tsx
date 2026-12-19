"use client";

import { useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Layers, Table } from "lucide-react";
import type { IssueTerms, ProvenanceRef } from "@/lib/types";
import { useI18n } from "@/i18n";
import { useViewMode } from "@/lib/view-mode";
import { ProvenanceBadge } from "./ProvenanceBadge";

interface IssueStructureSectionProps {
  terms?: IssueTerms | null;
  descriptiveLine?: string;
  provenance?: ProvenanceRef;
}

export function IssueStructureSection({
  terms,
  descriptiveLine,
  provenance,
}: IssueStructureSectionProps) {
  const { t } = useI18n();
  const { mode } = useViewMode();
  const [showTable, setShowTable] = useState(false);

  const total = terms?.total_issue_size_cr ?? 0;
  const fresh = terms?.fresh_issue_size_cr ?? 0;
  const ofs = terms?.ofs_size_cr ?? 0;
  const hasSplit = total > 0 && (fresh > 0 || ofs > 0);
  const freshPct = hasSplit ? Math.round((fresh / total) * 100) : 0;
  const ofsPct = hasSplit ? 100 - freshPct : 0;

  const proceeds = terms?.use_of_proceeds ?? [];

  if (!hasSplit && proceeds.length === 0) return null;

  return (
    <section
      aria-labelledby="issue-structure-heading"
      className="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="issue-structure-heading" className="flex items-center gap-2 text-base font-semibold">
          <Layers className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
          {t.detail.issueStructureHeading}
        </h2>
        <ProvenanceBadge
          source={provenance?.source}
          asOf={provenance?.as_of ?? provenance?.fetched_at}
          url={provenance?.source_url}
          compact
        />
      </div>

      {descriptiveLine && (
        <p className="text-xs text-[var(--text-secondary)]">{descriptiveLine}</p>
      )}

      {/* Fresh vs OFS stacked horizontal bar */}
      {hasSplit && (
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2 text-xs font-medium">
            <span className="text-[var(--accent-text)]">
              {t.detail.freshIssue}: {freshPct}% (₹{fresh.toLocaleString("en-IN")} {t.card.croreShort})
            </span>
            <span className="text-[var(--text-secondary)]">
              {t.detail.ofsLabel}: {ofsPct}% (₹{ofs.toLocaleString("en-IN")} {t.card.croreShort})
            </span>
          </div>
          <div
            role="img"
            aria-label={`${freshPct}% fresh issue and ${ofsPct}% offer for sale`}
            className="flex h-6 w-full overflow-hidden rounded-xl bg-[var(--card-subtle)]"
          >
            {freshPct > 0 && (
              <div
                className="flex h-full items-center justify-center bg-[var(--accent)] text-[11px] font-semibold text-white dark:text-slate-950 transition-all"
                style={{ width: `${freshPct}%` }}
              >
                {freshPct >= 14 ? `${freshPct}%` : ""}
              </div>
            )}
            {ofsPct > 0 && (
              <div
                className="flex h-full items-center justify-center bg-[var(--compare-gray)] text-[11px] font-semibold text-white transition-all"
                style={{ width: `${ofsPct}%` }}
              >
                {ofsPct >= 14 ? `${ofsPct}%` : ""}
              </div>
            )}
          </div>
          <p className="text-xs text-[var(--text-muted)]">{t.detail.issueSplitCaption}</p>
        </div>
      )}

      {/* Use of proceeds horizontal bar chart */}
      {proceeds.length > 0 && (
        <div className="space-y-2 border-t border-[var(--border)] pt-3">
          <h3 className="text-sm font-semibold">{t.detail.useOfProceeds}</h3>
          <div className="h-44 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={proceeds}
                layout="vertical"
                margin={{ top: 4, right: 16, left: 8, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" horizontal={false} />
                <XAxis
                  type="number"
                  tick={{ fill: "var(--text-muted)", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `₹${v}`}
                />
                <YAxis
                  type="category"
                  dataKey="label"
                  width={132}
                  tick={{ fill: "var(--text-secondary)", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: "var(--card-subtle)", opacity: 0.6 }}
                  contentStyle={{
                    backgroundColor: "var(--card)",
                    border: "1px solid var(--border)",
                    borderRadius: "12px",
                    color: "var(--text-primary)",
                    fontSize: "12px",
                  }}
                  formatter={(value: number) => [`₹${value.toLocaleString("en-IN")} Cr`, t.detail.amountCr]}
                />
                <Bar
                  dataKey="amount_cr"
                  fill="var(--accent)"
                  radius={[0, 8, 8, 0]}
                  barSize={22}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <p className="text-xs text-[var(--text-muted)]">{t.detail.useOfProceedsCaption}</p>

          {mode === "detailed" && (
            <div className="pt-1">
              <button
                type="button"
                onClick={() => setShowTable((prev) => !prev)}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--card-subtle)] px-3 text-xs font-medium text-[var(--text-secondary)] transition hover:text-[var(--text-primary)]"
              >
                <Table className="h-3.5 w-3.5" aria-hidden="true" />
                {showTable ? t.controls.hideData : t.controls.viewData}
              </button>

              {showTable && (
                <div className="mt-2 overflow-x-auto rounded-xl border border-[var(--border)]">
                  <table className="w-full min-w-[360px] text-left text-xs">
                    <thead className="bg-[var(--card-subtle)] text-[var(--text-muted)]">
                      <tr>
                        <th className="px-3 py-2 font-medium">{t.detail.useOfProceeds}</th>
                        <th className="px-3 py-2 text-right font-medium">{t.detail.amountCr}</th>
                        <th className="px-3 py-2 text-right font-medium">{t.detail.shareOfFresh}</th>
                        <th className="px-3 py-2 text-right font-medium">{t.detail.rhpPage}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border)] tabular-nums">
                      {proceeds.map((item) => (
                        <tr key={item.label}>
                          <td className="px-3 py-2 font-medium">{item.label}</td>
                          <td className="px-3 py-2 text-right">
                            ₹{item.amount_cr.toLocaleString("en-IN")}
                          </td>
                          <td className="px-3 py-2 text-right">
                            {item.pct_of_fresh != null ? `${item.pct_of_fresh.toFixed(1)}%` : "—"}
                          </td>
                          <td className="px-3 py-2 text-right">
                            {item.pdf_page != null ? `p. ${item.pdf_page}` : "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}

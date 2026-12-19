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
import { Lock, Table, Users } from "lucide-react";
import type { AnchorBookResponse } from "@/lib/types";
import { formatInr, formatNumber, formatShortDate } from "@/lib/format";
import { useI18n } from "@/i18n";
import { useViewMode } from "@/lib/view-mode";
import { ProvenanceBadge } from "./ProvenanceBadge";

interface AnchorBookSectionProps {
  data: AnchorBookResponse | null;
  allotmentDate?: string | null;
}

export function AnchorBookSection({ data, allotmentDate }: AnchorBookSectionProps) {
  const { t } = useI18n();
  const { mode } = useViewMode();
  const [showTable, setShowTable] = useState(false);

  const summary = data?.summary;
  const investors = data?.investors ?? [];

  if (!summary || summary.investor_count === 0) {
    return (
      <section
        aria-labelledby="anchor-heading"
        className="space-y-2 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4 sm:p-5"
      >
        <h2 id="anchor-heading" className="flex items-center gap-2 text-base font-semibold">
          <Users className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
          {t.detail.anchorHeading}
        </h2>
        <p className="text-xs text-[var(--text-muted)]">{t.detail.anchorNoData}</p>
      </section>
    );
  }

  const chartData = investors.slice(0, 8).map((inv) => ({
    name: inv.investor_name.length > 22 ? `${inv.investor_name.slice(0, 20)}…` : inv.investor_name,
    fullName: inv.investor_name,
    amountCr: inv.amount_cr ?? 0,
    pct: inv.pct_of_anchor_book ?? 0,
  }));

  return (
    <section
      aria-labelledby="anchor-heading"
      className="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="anchor-heading" className="flex items-center gap-2 text-base font-semibold">
          <Users className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
          {t.detail.anchorHeading}
        </h2>
        <ProvenanceBadge
          source={summary.source}
          asOf={summary.as_of}
          url={summary.source_url}
          compact
        />
      </div>

      {data?.summary_text && (
        <p className="text-xs text-[var(--text-secondary)]">{data.summary_text}</p>
      )}

      {/* Stat tiles */}
      <div className="grid grid-cols-3 gap-2.5">
        <div className="rounded-xl bg-[var(--card-subtle)] p-3">
          <p className="text-[11px] text-[var(--text-muted)]">{t.detail.anchorTotalTile}</p>
          <p className="mt-1 text-base font-bold tabular-nums">
            {summary.total_amount_cr != null
              ? `₹${summary.total_amount_cr.toLocaleString("en-IN")} ${t.card.croreShort}`
              : "—"}
          </p>
        </div>
        <div className="rounded-xl bg-[var(--card-subtle)] p-3">
          <p className="text-[11px] text-[var(--text-muted)]">{t.detail.anchorInvestorsTile}</p>
          <p className="mt-1 text-base font-bold tabular-nums">{summary.investor_count}</p>
        </div>
        <div className="rounded-xl bg-[var(--card-subtle)] p-3">
          <p className="text-[11px] text-[var(--text-muted)]">{t.detail.anchorPriceTile}</p>
          <p className="mt-1 text-base font-bold tabular-nums">
            {summary.anchor_price != null ? formatInr(summary.anchor_price) : "—"}
          </p>
        </div>
      </div>

      {/* Lock-in timeline (50% after 30 days, remaining 50% after 90 days) */}
      {(summary.lockin_30d_end_date || summary.lockin_90d_end_date) && (
        <div className="space-y-2 rounded-xl border border-[var(--border)] bg-[var(--card-subtle)]/60 p-3">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
            <Lock className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
            {t.detail.lockinTimelineHeading}
          </p>
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-lg bg-[var(--card)] p-2">
              <p className="text-[10px] font-medium text-[var(--text-muted)]">
                {t.detail.allotmentDate}
              </p>
              <p className="mt-0.5 text-xs font-semibold tabular-nums">
                {formatShortDate(allotmentDate)}
              </p>
            </div>
            <div className="rounded-lg border border-[var(--accent)]/30 bg-[var(--accent-soft)]/50 p-2">
              <p className="text-[10px] font-medium text-[var(--accent-text)]">
                {t.detail.lockin30Title}
              </p>
              <p className="mt-0.5 text-xs font-bold tabular-nums text-[var(--text-primary)]">
                {formatShortDate(summary.lockin_30d_end_date)}
              </p>
            </div>
            <div className="rounded-lg bg-[var(--card)] p-2">
              <p className="text-[10px] font-medium text-[var(--text-muted)]">
                {t.detail.lockin90Title}
              </p>
              <p className="mt-0.5 text-xs font-semibold tabular-nums">
                {formatShortDate(summary.lockin_90d_end_date)}
              </p>
            </div>
          </div>
          <p className="text-[11px] text-[var(--text-muted)]">{t.detail.lockinTimelineCaption}</p>
        </div>
      )}

      {/* Horizontal bar per top investor (shown in Detailed mode) */}
      {mode === "detailed" && chartData.length > 0 && (
        <div className="space-y-2 border-t border-[var(--border)] pt-3">
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={chartData}
                layout="vertical"
                margin={{ top: 4, right: 16, left: 4, bottom: 4 }}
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
                  dataKey="name"
                  width={136}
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
                  formatter={(value: number) => [
                    `₹${value.toLocaleString("en-IN")} Cr`,
                    t.detail.amountCr,
                  ]}
                />
                <Bar
                  dataKey="amountCr"
                  fill="var(--accent)"
                  radius={[0, 6, 6, 0]}
                  barSize={18}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <p className="text-xs text-[var(--text-muted)]">{t.detail.anchorBarCaption}</p>

          <div>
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
                <table className="w-full min-w-[460px] text-left text-xs">
                  <thead className="bg-[var(--card-subtle)] text-[var(--text-muted)]">
                    <tr>
                      <th className="px-3 py-2 font-medium">{t.detail.investorColumn}</th>
                      <th className="px-3 py-2 text-right font-medium">{t.detail.amountCr}</th>
                      <th className="px-3 py-2 text-right font-medium">{t.detail.sharesColumn}</th>
                      <th className="px-3 py-2 text-right font-medium">{t.detail.pctBookColumn}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border)] tabular-nums">
                    {investors.map((inv) => (
                      <tr key={inv.id}>
                        <td className="px-3 py-2 font-medium">{inv.investor_name}</td>
                        <td className="px-3 py-2 text-right">
                          {inv.amount_cr != null ? `₹${inv.amount_cr.toFixed(2)}` : "—"}
                        </td>
                        <td className="px-3 py-2 text-right">{formatNumber(inv.shares_allotted)}</td>
                        <td className="px-3 py-2 text-right">
                          {inv.pct_of_anchor_book != null
                            ? `${inv.pct_of_anchor_book.toFixed(1)}%`
                            : "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

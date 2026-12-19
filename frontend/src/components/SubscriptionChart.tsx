"use client";

import { useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Table } from "lucide-react";
import type { SubscriptionCategoryPoint, SubscriptionSummary } from "@/lib/types";
import { formatNumber, formatTimes } from "@/lib/format";
import { useI18n } from "@/i18n";
import { useViewMode } from "@/lib/view-mode";

const CAT_LABELS: Record<string, string> = {
  qib: "QIB",
  nii: "NII",
  retail: "Retail",
  employee: "Employee",
  shareholder: "Shareholder",
  total: "Total",
};

interface SubscriptionChartProps {
  latest: SubscriptionSummary;
  history: SubscriptionCategoryPoint[];
}

export function SubscriptionChart({ latest, history }: SubscriptionChartProps) {
  const { t } = useI18n();
  const { mode } = useViewMode();
  const [showTable, setShowTable] = useState(false);

  if (!latest.categories.length) {
    return (
      <div className="rounded-xl bg-[var(--card-subtle)] p-4 text-sm text-[var(--text-muted)]">
        {t.detail.noSubscriptionDetail}
      </div>
    );
  }

  const barData = latest.categories.map((pt) => ({
    category: CAT_LABELS[pt.category] || pt.category.toUpperCase(),
    rawCategory: pt.category,
    times: Number(pt.times.toFixed(2)),
    applications: pt.applications ?? 0,
    sharesOffered: pt.shares_offered ?? 0,
    sharesBid: pt.shares_bid ?? 0,
  }));

  // Pivot history into day-wise rows for line chart
  const byDay = new Map<number, Record<string, number | string>>();
  history.forEach((pt) => {
    const day = pt.bidding_day ?? 1;
    const row = byDay.get(day) ?? { day: `${t.detail.biddingDay} ${day}` };
    row[pt.category] = Number(pt.times.toFixed(2));
    byDay.set(day, row);
  });
  const lineData = Array.from(byDay.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([, row]) => row);

  return (
    <div className="space-y-4">
      {/* Bar chart: latest category multiples */}
      <div>
        <div className="h-56 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={barData} margin={{ top: 8, right: 12, left: -12, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
              <XAxis
                dataKey="category"
                tick={{ fill: "var(--text-secondary)", fontSize: 12 }}
                axisLine={{ stroke: "var(--border)" }}
                tickLine={false}
              />
              <YAxis
                tick={{ fill: "var(--text-muted)", fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v) => `${v}x`}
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
                formatter={(value: number) => [formatTimes(value), t.detail.multiple]}
              />
              <Bar dataKey="times" radius={[8, 8, 0, 0]} maxBarSize={48}>
                {barData.map((entry) => (
                  <Cell
                    key={entry.rawCategory}
                    fill={
                      entry.rawCategory === "total"
                        ? "var(--accent)"
                        : "var(--compare-gray)"
                    }
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
        <p className="mt-1 text-xs text-[var(--text-muted)]">{t.detail.subscriptionBarCaption}</p>
      </div>

      {/* Line chart across bidding days (always in detailed mode, or if multiple days exist) */}
      {lineData.length > 1 && mode === "detailed" && (
        <div className="border-t border-[var(--border)] pt-4">
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={lineData} margin={{ top: 8, right: 12, left: -12, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis
                  dataKey="day"
                  tick={{ fill: "var(--text-secondary)", fontSize: 12 }}
                  axisLine={{ stroke: "var(--border)" }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: "var(--text-muted)", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `${v}x`}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "var(--card)",
                    border: "1px solid var(--border)",
                    borderRadius: "12px",
                    color: "var(--text-primary)",
                    fontSize: "12px",
                  }}
                  formatter={(value: number, name: string) => [
                    formatTimes(value),
                    CAT_LABELS[name] || name.toUpperCase(),
                  ]}
                />
                <Legend wrapperStyle={{ fontSize: "12px" }} />
                <Line
                  type="monotone"
                  dataKey="total"
                  name="Total"
                  stroke="var(--accent)"
                  strokeWidth={2.5}
                  dot={{ r: 4 }}
                />
                <Line
                  type="monotone"
                  dataKey="qib"
                  name="QIB"
                  stroke="var(--compare-gray)"
                  strokeWidth={1.75}
                  strokeDasharray="4 4"
                  dot={{ r: 3 }}
                />
                <Line
                  type="monotone"
                  dataKey="retail"
                  name="Retail"
                  stroke="#64748b"
                  strokeWidth={1.75}
                  dot={{ r: 3 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
          <p className="mt-1 text-xs text-[var(--text-muted)]">{t.detail.subscriptionLineCaption}</p>
        </div>
      )}

      {/* Secondary "view data" toggle */}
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
            <table className="w-full min-w-[420px] text-left text-xs">
              <thead className="bg-[var(--card-subtle)] text-[var(--text-muted)]">
                <tr>
                  <th className="px-3 py-2 font-medium">{t.detail.category}</th>
                  <th className="px-3 py-2 text-right font-medium">{t.detail.multiple}</th>
                  <th className="px-3 py-2 text-right font-medium">{t.detail.sharesOffered}</th>
                  <th className="px-3 py-2 text-right font-medium">{t.detail.sharesBid}</th>
                  <th className="px-3 py-2 text-right font-medium">{t.detail.applications}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)] tabular-nums">
                {latest.categories.map((pt) => (
                  <tr key={pt.category}>
                    <td className="px-3 py-2 font-medium">
                      {CAT_LABELS[pt.category] || pt.category.toUpperCase()}
                    </td>
                    <td className="px-3 py-2 text-right">{formatTimes(pt.times)}</td>
                    <td className="px-3 py-2 text-right">{formatNumber(pt.shares_offered)}</td>
                    <td className="px-3 py-2 text-right">{formatNumber(pt.shares_bid)}</td>
                    <td className="px-3 py-2 text-right">{formatNumber(pt.applications)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

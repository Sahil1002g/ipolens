"use client";

import { useState } from "react";
import {
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AlertTriangle, Table } from "lucide-react";
import type { GMPHistoryResponse } from "@/lib/types";
import { formatInr, formatShortDate, formatTimestampIST } from "@/lib/format";
import { useI18n } from "@/i18n";
import { useViewMode } from "@/lib/view-mode";
import { ProvenanceBadge } from "./ProvenanceBadge";

export function GmpSection({ data }: { data: GMPHistoryResponse | null }) {
  const { t } = useI18n();
  const { mode } = useViewMode();
  const [showTable, setShowTable] = useState(false);

  const latest = data?.latest;
  const history = data?.history ?? [];

  if (!latest || latest.latest_amount == null) {
    return (
      <section
        aria-labelledby="gmp-heading"
        className="space-y-2 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4 sm:p-5"
      >
        <h2 id="gmp-heading" className="text-base font-semibold">
          {t.detail.gmpHeading}
        </h2>
        <div className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--card-subtle)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-secondary)]">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {t.detail.gmpBadge}
        </div>
        <p className="text-xs text-[var(--text-muted)]">{t.detail.gmpNoData}</p>
      </section>
    );
  }

  const sparkData = history.map((pt) => ({
    label: formatShortDate(pt.timestamp.slice(0, 10)),
    amount: pt.gmp_amount,
    pct: pt.gmp_percent ?? null,
    ts: pt.timestamp,
  }));

  return (
    <section
      aria-labelledby="gmp-heading"
      className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="gmp-heading" className="text-base font-semibold">
          {t.detail.gmpHeading}
        </h2>
        <ProvenanceBadge
          source={latest.source}
          asOf={latest.timestamp}
          url={latest.source_url}
          compact
        />
      </div>

      {/* Prominent mandatory unofficial caveat */}
      <div
        role="note"
        className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/40 bg-amber-500/10 px-3 py-1 text-xs font-medium text-amber-800 dark:text-amber-300"
      >
        <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{t.detail.gmpBadge}</span>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:items-center">
        <div className="flex gap-2.5 sm:col-span-1 sm:flex-col">
          <div className="flex-1 rounded-xl bg-[var(--card-subtle)] p-3">
            <p className="text-[11px] text-[var(--text-muted)]">{t.detail.gmpLatestTile}</p>
            <p className="mt-1 text-lg font-bold tabular-nums">
              {formatInr(latest.latest_amount)}
            </p>
          </div>
          <div className="flex-1 rounded-xl bg-[var(--card-subtle)] p-3">
            <p className="text-[11px] text-[var(--text-muted)]">{t.detail.gmpPctTile}</p>
            <p className="mt-1 text-base font-semibold tabular-nums text-[var(--text-secondary)]">
              {latest.latest_percent != null ? `${latest.latest_percent.toFixed(1)}%` : "—"}
            </p>
          </div>
        </div>

        {/* Small sparkline */}
        <div className="space-y-1 sm:col-span-2">
          <div className="h-28 w-full rounded-xl bg-[var(--card-subtle)]/50 p-2">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={sparkData} margin={{ top: 6, right: 8, left: -24, bottom: 2 }}>
                <XAxis
                  dataKey="label"
                  tick={{ fill: "var(--text-muted)", fontSize: 10 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: "var(--text-muted)", fontSize: 10 }}
                  axisLine={false}
                  tickLine={false}
                  domain={["auto", "auto"]}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "var(--card)",
                    border: "1px solid var(--border)",
                    borderRadius: "10px",
                    color: "var(--text-primary)",
                    fontSize: "12px",
                  }}
                  formatter={(value: number) => [formatInr(value), t.detail.gmpAmountCol]}
                />
                <Line
                  type="monotone"
                  dataKey="amount"
                  stroke="var(--compare-gray)"
                  strokeWidth={2}
                  dot={{ r: 3, fill: "var(--compare-gray)" }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
          <p className="text-xs text-[var(--text-muted)]">{t.detail.gmpSparklineCaption}</p>
        </div>
      </div>

      {mode === "detailed" && history.length > 0 && (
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
              <table className="w-full min-w-[340px] text-left text-xs">
                <thead className="bg-[var(--card-subtle)] text-[var(--text-muted)]">
                  <tr>
                    <th className="px-3 py-2 font-medium">{t.detail.gmpTimestampCol}</th>
                    <th className="px-3 py-2 text-right font-medium">{t.detail.gmpAmountCol}</th>
                    <th className="px-3 py-2 text-right font-medium">{t.detail.gmpPctCol}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)] tabular-nums">
                  {history.map((pt, idx) => (
                    <tr key={`${pt.timestamp}-${idx}`}>
                      <td className="px-3 py-2">{formatTimestampIST(pt.timestamp)}</td>
                      <td className="px-3 py-2 text-right">{formatInr(pt.gmp_amount)}</td>
                      <td className="px-3 py-2 text-right">
                        {pt.gmp_percent != null ? `${pt.gmp_percent.toFixed(1)}%` : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

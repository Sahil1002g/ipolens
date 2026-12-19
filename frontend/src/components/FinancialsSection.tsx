"use client";

import { useState } from "react";
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { BarChart3, Table } from "lucide-react";
import type { FinancialsResponse } from "@/lib/types";
import { useI18n } from "@/i18n";
import { useViewMode } from "@/lib/view-mode";
import { ProvenanceBadge } from "./ProvenanceBadge";

export function FinancialsSection({ data }: { data: FinancialsResponse | null }) {
  const { t } = useI18n();
  const { mode } = useViewMode();
  const [showTable, setShowTable] = useState(false);

  if (!data || data.years.length === 0) return null;

  const prov = data.provenance[0];
  const chartData = data.years.map((y) => ({
    fy: y.fiscal_year,
    revenue: y.revenue_cr ?? 0,
    pat: y.pat_cr ?? 0,
    patMargin: y.pat_margin_pct ?? 0,
  }));

  const tiles = data.latest_tiles;
  const latestFy = data.years[data.years.length - 1]?.fiscal_year;

  return (
    <section
      aria-labelledby="financials-heading"
      className="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="financials-heading" className="flex items-center gap-2 text-base font-semibold">
          <BarChart3 className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
          {t.detail.financialsHeading}
        </h2>
        <ProvenanceBadge
          source={prov?.source}
          asOf={prov?.as_of ?? prov?.fetched_at}
          url={data.rhp_url ?? prov?.source_url}
          compact
        />
      </div>

      <p className="text-xs text-[var(--text-secondary)]">{data.summary_text}</p>

      {/* Latest stat tiles: Debt, ROE, Operating Cash Flow */}
      <div className="grid grid-cols-3 gap-2.5">
        <div className="rounded-xl bg-[var(--card-subtle)] p-3">
          <p className="text-[11px] text-[var(--text-muted)]">
            {t.detail.debtTile} ({latestFy})
          </p>
          <p className="mt-1 text-base font-bold tabular-nums">
            {tiles.total_debt_cr != null
              ? `₹${tiles.total_debt_cr.toLocaleString("en-IN")} ${t.card.croreShort}`
              : "—"}
          </p>
        </div>
        <div className="rounded-xl bg-[var(--card-subtle)] p-3">
          <p className="text-[11px] text-[var(--text-muted)]">
            {t.detail.roeTile} ({latestFy})
          </p>
          <p className="mt-1 text-base font-bold tabular-nums">
            {tiles.roe_pct != null ? `${tiles.roe_pct.toFixed(1)}%` : "—"}
          </p>
        </div>
        <div className="rounded-xl bg-[var(--card-subtle)] p-3">
          <p className="text-[11px] text-[var(--text-muted)]">
            {t.detail.ocfTile} ({latestFy})
          </p>
          <p className="mt-1 text-base font-bold tabular-nums">
            {tiles.operating_cash_flow_cr != null
              ? `₹${tiles.operating_cash_flow_cr.toLocaleString("en-IN")} ${t.card.croreShort}`
              : "—"}
          </p>
        </div>
      </div>

      {/* Grouped columns for revenue & PAT + line for PAT margin */}
      <div>
        <div className="h-60 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={chartData} margin={{ top: 8, right: 8, left: -12, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
              <XAxis
                dataKey="fy"
                tick={{ fill: "var(--text-secondary)", fontSize: 12 }}
                axisLine={{ stroke: "var(--border)" }}
                tickLine={false}
              />
              <YAxis
                yAxisId="left"
                tick={{ fill: "var(--text-muted)", fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v) => `₹${v}`}
              />
              <YAxis
                yAxisId="right"
                orientation="right"
                tick={{ fill: "var(--text-muted)", fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v) => `${v}%`}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: "var(--card)",
                  border: "1px solid var(--border)",
                  borderRadius: "12px",
                  color: "var(--text-primary)",
                  fontSize: "12px",
                }}
              />
              <Legend wrapperStyle={{ fontSize: "12px" }} />
              <Bar
                yAxisId="left"
                dataKey="revenue"
                name={t.detail.revenueLabel}
                fill="var(--accent)"
                radius={[6, 6, 0, 0]}
                maxBarSize={32}
              />
              <Bar
                yAxisId="left"
                dataKey="pat"
                name={t.detail.patLabel}
                fill="var(--compare-gray)"
                radius={[6, 6, 0, 0]}
                maxBarSize={32}
              />
              <Line
                yAxisId="right"
                type="monotone"
                dataKey="patMargin"
                name={t.detail.patMarginLabel}
                stroke="#475569"
                strokeWidth={2}
                dot={{ r: 3.5 }}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
        <p className="mt-1 text-xs text-[var(--text-muted)]">{t.detail.financialsCaption}</p>
      </div>

      {mode === "detailed" && (
        <div>
          <button
            type="button"
            onClick={() => setShowTable((prev) => !prev)}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--card-subtle)] px-3 text-xs font-medium text-[var(--text-secondary)]"
          >
            <Table className="h-3.5 w-3.5" aria-hidden="true" />
            {showTable ? t.controls.hideData : t.controls.viewData}
          </button>

          {showTable && (
            <div className="mt-2 overflow-x-auto rounded-xl border border-[var(--border)]">
              <table className="w-full min-w-[480px] text-left text-xs">
                <thead className="bg-[var(--card-subtle)] text-[var(--text-muted)]">
                  <tr>
                    <th className="px-3 py-2 font-medium">FY</th>
                    <th className="px-3 py-2 text-right font-medium">{t.detail.revenueLabel}</th>
                    <th className="px-3 py-2 text-right font-medium">EBITDA</th>
                    <th className="px-3 py-2 text-right font-medium">{t.detail.patLabel}</th>
                    <th className="px-3 py-2 text-right font-medium">{t.detail.debtTile}</th>
                    <th className="px-3 py-2 text-right font-medium">{t.detail.roeTile}</th>
                    <th className="px-3 py-2 text-right font-medium">{t.detail.rhpPage}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)] tabular-nums">
                  {data.years.map((y) => (
                    <tr key={y.fiscal_year}>
                      <td className="px-3 py-2 font-medium">{y.fiscal_year}</td>
                      <td className="px-3 py-2 text-right">₹{y.revenue_cr?.toFixed(1) ?? "—"}</td>
                      <td className="px-3 py-2 text-right">₹{y.ebitda_cr?.toFixed(1) ?? "—"}</td>
                      <td className="px-3 py-2 text-right">₹{y.pat_cr?.toFixed(1) ?? "—"}</td>
                      <td className="px-3 py-2 text-right">₹{y.total_debt_cr?.toFixed(1) ?? "—"}</td>
                      <td className="px-3 py-2 text-right">{y.roe_pct?.toFixed(1) ?? "—"}%</td>
                      <td className="px-3 py-2 text-right">
                        {y.pdf_page != null ? `p. ${y.pdf_page}` : "—"}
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

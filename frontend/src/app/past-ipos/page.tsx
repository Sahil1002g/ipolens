"use client";

import { useEffect, useState } from "react";
import {
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from "recharts";
import { ScatterChart as ScatterIcon, Table } from "lucide-react";
import { fetchPastIpos } from "@/lib/api";
import type { PastIPOsResponse } from "@/lib/types";
import { formatInr, formatShortDate } from "@/lib/format";
import { useI18n } from "@/i18n";
import { ProvenanceBadge } from "@/components/ProvenanceBadge";

export default function PastIposPage() {
  const { t, locale } = useI18n();
  const [data, setData] = useState<PastIPOsResponse | null>(null);
  const [showTable, setShowTable] = useState(false);

  useEffect(() => {
    fetchPastIpos()
      .then(setData)
      .catch(() => setData(null));
  }, []);

  const points = (data?.items ?? [])
    .filter((i) => i.total_issue_size_cr != null && i.listing_diff_pct != null)
    .map((i) => ({
      name: i.company_name.replace(" Limited", ""),
      sector: i.sector ?? "",
      issueSizeCr: i.total_issue_size_cr ?? 0,
      listingDiffPct: i.listing_diff_pct ?? 0,
      closeDiffPct: i.day_one_close_diff_pct ?? 0,
    }));

  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
          <ScatterIcon className="h-5 w-5 text-[var(--accent)]" aria-hidden="true" />
          {locale === "hi" ? "पिछले IPO एक्सप्लोरर" : "Past IPOs Explorer"}
        </h1>
        <p className="text-sm text-[var(--text-secondary)]">
          {data?.summary_text ??
            "Historical issue size plotted against listing-day open price change relative to issue price."}
        </p>
      </div>

      {data && (
        <div className="grid grid-cols-2 gap-2.5">
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-3.5">
            <p className="text-xs text-[var(--text-muted)]">Listed IPOs</p>
            <p className="mt-1 text-xl font-bold tabular-nums">{data.total}</p>
          </div>
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-3.5">
            <p className="text-xs text-[var(--text-muted)]">Median Listing Open %</p>
            <p className="mt-1 text-xl font-bold tabular-nums">
              {data.median_listing_diff_pct != null
                ? `${data.median_listing_diff_pct > 0 ? "+" : ""}${data.median_listing_diff_pct.toFixed(1)}%`
                : "—"}
            </p>
          </div>
        </div>
      )}

      {/* Dot plot: Issue Size vs Listing Open Change % */}
      <section className="space-y-2 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4 sm:p-5">
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ScatterChart margin={{ top: 12, right: 18, left: -12, bottom: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
              <XAxis
                type="number"
                dataKey="issueSizeCr"
                name="Issue Size"
                unit=" Cr"
                tick={{ fill: "var(--text-muted)", fontSize: 11 }}
              />
              <YAxis
                type="number"
                dataKey="listingDiffPct"
                name="Listing Open Change"
                unit="%"
                tick={{ fill: "var(--text-muted)", fontSize: 11 }}
              />
              <ZAxis range={[90, 90]} />
              <ReferenceLine y={0} stroke="var(--text-secondary)" strokeDasharray="4 4" />
              <Tooltip
                cursor={{ strokeDasharray: "3 3" }}
                contentStyle={{
                  backgroundColor: "var(--card)",
                  border: "1px solid var(--border)",
                  borderRadius: "12px",
                  color: "var(--text-primary)",
                  fontSize: "12px",
                }}
                formatter={(value: number, name: string) =>
                  name === "Issue Size" ? [`₹${value} Cr`, name] : [`${value > 0 ? "+" : ""}${value}%`, name]
                }
                labelFormatter={(_lbl, payload) => payload?.[0]?.payload?.name ?? ""}
              />
              <Scatter name="Listed IPOs" data={points} fill="var(--accent)" />
            </ScatterChart>
          </ResponsiveContainer>
        </div>
        <p className="text-xs text-[var(--text-muted)]">
          Descriptive dot plot of historical issue size (₹ Cr) versus listing-open change relative to issue price (%). Dashed line marks 0%.
        </p>
        {data?.items[0] && (
          <ProvenanceBadge
            source={data.items[0].source}
            asOf={data.items[0].as_of}
            url={data.items[0].source_url}
            compact
          />
        )}
      </section>

      {data && (
        <div>
          <button
            type="button"
            onClick={() => setShowTable((p) => !p)}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--card)] px-3.5 text-xs font-medium text-[var(--text-secondary)]"
          >
            <Table className="h-3.5 w-3.5" aria-hidden="true" />
            {showTable ? t.controls.hideData : t.controls.viewData}
          </button>

          {showTable && (
            <div className="mt-2 overflow-x-auto rounded-2xl border border-[var(--border)] bg-[var(--card)]">
              <table className="w-full min-w-[580px] text-left text-xs">
                <thead className="bg-[var(--card-subtle)] text-[var(--text-muted)]">
                  <tr>
                    <th className="px-3 py-2 font-medium">Company</th>
                    <th className="px-3 py-2 font-medium">Listed</th>
                    <th className="px-3 py-2 text-right font-medium">Issue Size</th>
                    <th className="px-3 py-2 text-right font-medium">Issue Price</th>
                    <th className="px-3 py-2 text-right font-medium">Open</th>
                    <th className="px-3 py-2 text-right font-medium">Open %</th>
                    <th className="px-3 py-2 text-right font-medium">Day-1 Close</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)] tabular-nums">
                  {data.items.map((item) => (
                    <tr key={item.ipo_id}>
                      <td className="px-3 py-2 font-medium">{item.company_name}</td>
                      <td className="px-3 py-2">{formatShortDate(item.listing_date)}</td>
                      <td className="px-3 py-2 text-right">
                        {item.total_issue_size_cr != null ? `₹${item.total_issue_size_cr} Cr` : "—"}
                      </td>
                      <td className="px-3 py-2 text-right">{formatInr(item.issue_price)}</td>
                      <td className="px-3 py-2 text-right">{formatInr(item.listing_open_price)}</td>
                      <td className="px-3 py-2 text-right">
                        {item.listing_diff_pct != null
                          ? `${item.listing_diff_pct > 0 ? "+" : ""}${item.listing_diff_pct.toFixed(1)}%`
                          : "—"}
                      </td>
                      <td className="px-3 py-2 text-right">{formatInr(item.day_one_close_price)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

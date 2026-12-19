"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Columns3, Table } from "lucide-react";
import { fetchCompare, fetchIpos } from "@/lib/api";
import type { CompareIPOItem, IPOCard } from "@/lib/types";
import { useI18n } from "@/i18n";
import { formatInr, formatTimes } from "@/lib/format";
import { StatusChip } from "@/components/StatusChip";

const BAR_COLORS = ["var(--accent)", "#64748b", "#94a3b8"];

export default function ComparePage() {
  const { t, locale } = useI18n();
  const [options, setOptions] = useState<IPOCard[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [items, setItems] = useState<CompareIPOItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [showTable, setShowTable] = useState(false);

  useEffect(() => {
    fetchIpos()
      .then((res) => {
        setOptions(res.items);
        setSelected(res.items.slice(0, 2).map((i) => i.slug));
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (selected.length === 0) {
      setItems([]);
      return;
    }
    fetchCompare(selected)
      .then((res) => setItems(res.items))
      .catch(() => setItems([]));
  }, [selected]);

  const toggleSelect = (slug: string) => {
    setSelected((prev) => {
      if (prev.includes(slug)) return prev.filter((s) => s !== slug);
      if (prev.length >= 3) return prev;
      return [...prev, slug];
    });
  };

  const chartData = [
    {
      metric: "Issue Size (₹ Cr)",
      ...Object.fromEntries(items.map((i) => [i.slug, i.total_issue_size_cr ?? 0])),
    },
    {
      metric: "Revenue (₹ Cr)",
      ...Object.fromEntries(items.map((i) => [i.slug, i.latest_revenue_cr ?? 0])),
    },
  ];

  const ratioData = [
    { metric: "P/E", ...Object.fromEntries(items.map((i) => [i.slug, i.pe_ratio ?? 0])) },
    { metric: "EV/EBITDA", ...Object.fromEntries(items.map((i) => [i.slug, i.ev_ebitda ?? 0])) },
    { metric: "ROE %", ...Object.fromEntries(items.map((i) => [i.slug, i.latest_roe_pct ?? 0])) },
    {
      metric: "Sub (x)",
      ...Object.fromEntries(items.map((i) => [i.slug, i.total_subscription_times ?? 0])),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
          <Columns3 className="h-5 w-5 text-[var(--accent)]" aria-hidden="true" />
          {locale === "hi" ? "IPO तुलना" : "Compare IPOs"}
        </h1>
        <p className="text-sm text-[var(--text-secondary)]">
          {locale === "hi"
            ? "एक साथ अधिकतम 3 IPO के तथ्य देखें।"
            : "Select up to 3 IPOs to compare issue size, financials, ratios, and subscription side by side."}
        </p>
      </div>

      {/* Selector chips */}
      <section className="space-y-2 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4">
        <p className="text-xs font-medium text-[var(--text-muted)]">
          {selected.length}/3 selected
        </p>
        <div className="flex flex-wrap gap-2">
          {options.map((opt) => {
            const active = selected.includes(opt.slug);
            const disabled = !active && selected.length >= 3;
            return (
              <button
                key={opt.slug}
                type="button"
                disabled={disabled}
                aria-pressed={active}
                onClick={() => toggleSelect(opt.slug)}
                className={`min-h-[38px] rounded-full border px-3 text-xs font-medium transition ${
                  active
                    ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-text)]"
                    : "border-[var(--border)] bg-[var(--card-subtle)] text-[var(--text-secondary)] disabled:opacity-40"
                }`}
              >
                {opt.company_name.replace(" Limited", "")}
              </button>
            );
          })}
        </div>
      </section>

      {!loading && items.length > 0 && (
        <>
          {/* Headline side-by-side cards */}
          <div className={`grid grid-cols-1 gap-3 ${items.length === 3 ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}>
            {items.map((item) => (
              <article
                key={item.id}
                className="space-y-2.5 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <Link
                    href={`/ipos/${item.slug}`}
                    className="text-sm font-bold hover:text-[var(--accent-text)]"
                  >
                    {item.company_name}
                  </Link>
                  <StatusChip status={item.status} />
                </div>
                <dl className="grid grid-cols-2 gap-2 text-xs tabular-nums">
                  <div className="rounded-lg bg-[var(--card-subtle)] p-2">
                    <dt className="text-[10px] text-[var(--text-muted)]">Issue Size</dt>
                    <dd className="font-semibold">
                      {item.total_issue_size_cr != null ? `₹${item.total_issue_size_cr} Cr` : "—"}
                    </dd>
                  </div>
                  <div className="rounded-lg bg-[var(--card-subtle)] p-2">
                    <dt className="text-[10px] text-[var(--text-muted)]">Fresh / OFS</dt>
                    <dd className="font-semibold">
                      {item.fresh_issue_pct != null ? `${item.fresh_issue_pct}% / ${item.ofs_pct}%` : "—"}
                    </dd>
                  </div>
                  <div className="rounded-lg bg-[var(--card-subtle)] p-2">
                    <dt className="text-[10px] text-[var(--text-muted)]">P/E · ROE</dt>
                    <dd className="font-semibold">
                      {item.pe_ratio ?? "—"} · {item.latest_roe_pct != null ? `${item.latest_roe_pct}%` : "—"}
                    </dd>
                  </div>
                  <div className="rounded-lg bg-[var(--card-subtle)] p-2">
                    <dt className="text-[10px] text-[var(--text-muted)]">Subscription</dt>
                    <dd className="font-semibold">{formatTimes(item.total_subscription_times)}</dd>
                  </div>
                </dl>
              </article>
            ))}
          </div>

          {/* Size & Revenue grouped bar */}
          <section className="space-y-2 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4">
            <h2 className="text-sm font-semibold">Scale Comparison (₹ Cr)</h2>
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 8, right: 12, left: -12, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                  <XAxis dataKey="metric" tick={{ fill: "var(--text-secondary)", fontSize: 12 }} />
                  <YAxis tick={{ fill: "var(--text-muted)", fontSize: 11 }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "var(--card)",
                      border: "1px solid var(--border)",
                      borderRadius: "12px",
                      fontSize: "12px",
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: "11px" }} />
                  {items.map((item, idx) => (
                    <Bar
                      key={item.slug}
                      dataKey={item.slug}
                      name={item.company_name.replace(" Limited", "")}
                      fill={BAR_COLORS[idx % BAR_COLORS.length]}
                      radius={[6, 6, 0, 0]}
                    />
                  ))}
                </BarChart>
              </ResponsiveContainer>
            </div>
            <p className="text-xs text-[var(--text-muted)]">
              Side-by-side issue size and latest restated annual revenue in ₹ crore.
            </p>
          </section>

          {/* Ratios grouped bar */}
          <section className="space-y-2 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4">
            <h2 className="text-sm font-semibold">Ratios & Subscription</h2>
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={ratioData} margin={{ top: 8, right: 12, left: -12, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                  <XAxis dataKey="metric" tick={{ fill: "var(--text-secondary)", fontSize: 12 }} />
                  <YAxis tick={{ fill: "var(--text-muted)", fontSize: 11 }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "var(--card)",
                      border: "1px solid var(--border)",
                      borderRadius: "12px",
                      fontSize: "12px",
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: "11px" }} />
                  {items.map((item, idx) => (
                    <Bar
                      key={item.slug}
                      dataKey={item.slug}
                      name={item.company_name.replace(" Limited", "")}
                      fill={BAR_COLORS[idx % BAR_COLORS.length]}
                      radius={[6, 6, 0, 0]}
                    />
                  ))}
                </BarChart>
              </ResponsiveContainer>
            </div>
            <p className="text-xs text-[var(--text-muted)]">
              Descriptive comparison of P/E, EV/EBITDA, latest ROE %, and cumulative subscription multiple.
            </p>
          </section>

          {/* Secondary data table toggle */}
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
                <table className="w-full min-w-[520px] text-left text-xs">
                  <thead className="bg-[var(--card-subtle)] text-[var(--text-muted)]">
                    <tr>
                      <th className="px-3 py-2 font-medium">Metric</th>
                      {items.map((i) => (
                        <th key={i.id} className="px-3 py-2 text-right font-medium">
                          {i.company_name.replace(" Limited", "")}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border)] tabular-nums">
                    {[
                      ["Min Retail Bid", (i: CompareIPOItem) => formatInr(i.min_investment_retail)],
                      ["Issue Size (Cr)", (i: CompareIPOItem) => (i.total_issue_size_cr != null ? `₹${i.total_issue_size_cr}` : "—")],
                      ["Fresh %", (i: CompareIPOItem) => (i.fresh_issue_pct != null ? `${i.fresh_issue_pct}%` : "—")],
                      ["Debt (Cr)", (i: CompareIPOItem) => (i.latest_debt_cr != null ? `₹${i.latest_debt_cr}` : "—")],
                      ["Promoter Post %", (i: CompareIPOItem) => (i.promoter_post_pct != null ? `${i.promoter_post_pct}%` : "—")],
                      ["Litigation Cases", (i: CompareIPOItem) => String(i.litigation_cases)],
                    ].map(([label, fn]) => (
                      <tr key={label as string}>
                        <td className="px-3 py-2 font-medium">{label as string}</td>
                        {items.map((i) => (
                          <td key={i.id} className="px-3 py-2 text-right">
                            {(fn as (x: CompareIPOItem) => string)(i)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

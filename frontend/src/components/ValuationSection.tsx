"use client";

import { useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Scale, Table } from "lucide-react";
import type { ValuationResponse } from "@/lib/types";
import { useI18n } from "@/i18n";
import { useViewMode } from "@/lib/view-mode";
import { ProvenanceBadge } from "./ProvenanceBadge";

type MetricKey = "pe_ratio" | "ps_ratio" | "ev_ebitda";

const METRIC_LABELS: Record<MetricKey, string> = {
  pe_ratio: "P/E",
  ps_ratio: "P/S",
  ev_ebitda: "EV/EBITDA",
};

export function ValuationSection({ data }: { data: ValuationResponse | null }) {
  const { t } = useI18n();
  const { mode } = useViewMode();
  const [metric, setMetric] = useState<MetricKey>("pe_ratio");
  const [showTable, setShowTable] = useState(false);

  if (!data || data.peers.length === 0) return null;

  const prov = data.provenance[0];
  const medianVal = data.peer_medians[metric] ?? null;

  const chartData = data.peers.map((p) => ({
    name: p.peer_name.length > 20 ? `${p.peer_name.slice(0, 18)}…` : p.peer_name,
    value: p[metric] ?? 0,
    isSubject: p.is_subject_company,
  }));

  return (
    <section
      aria-labelledby="valuation-heading"
      className="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="valuation-heading" className="flex items-center gap-2 text-base font-semibold">
          <Scale className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
          {t.detail.valuationHeading}
        </h2>
        <ProvenanceBadge
          source={prov?.source}
          asOf={prov?.as_of ?? prov?.fetched_at}
          url={prov?.source_url}
          compact
        />
      </div>

      {/* Metric toggle buttons */}
      <div className="inline-flex rounded-xl border border-[var(--border)] bg-[var(--card-subtle)] p-0.5">
        {(["pe_ratio", "ps_ratio", "ev_ebitda"] as MetricKey[]).map((key) => {
          const active = metric === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setMetric(key)}
              aria-pressed={active}
              className={`min-h-[34px] rounded-lg px-3 text-xs font-semibold transition ${
                active
                  ? "bg-[var(--card)] text-[var(--accent-text)] shadow-sm"
                  : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              }`}
            >
              {METRIC_LABELS[key]}
            </button>
          );
        })}
      </div>

      {data.summary_lines[metric] && (
        <p className="text-xs text-[var(--text-secondary)]">{data.summary_lines[metric]}</p>
      )}

      <div>
        <div className="h-52 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={chartData}
              layout="vertical"
              margin={{ top: 8, right: 20, left: 4, bottom: 4 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" horizontal={false} />
              <XAxis
                type="number"
                tick={{ fill: "var(--text-muted)", fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                type="category"
                dataKey="name"
                width={128}
                tick={{ fill: "var(--text-secondary)", fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: "var(--card)",
                  border: "1px solid var(--border)",
                  borderRadius: "12px",
                  color: "var(--text-primary)",
                  fontSize: "12px",
                }}
                formatter={(value: number) => [value.toFixed(2), METRIC_LABELS[metric]]}
              />
              {medianVal != null && (
                <ReferenceLine
                  x={medianVal}
                  stroke="var(--text-secondary)"
                  strokeDasharray="4 4"
                  label={{
                    value: `${t.detail.peerMedianLabel} ${medianVal}`,
                    position: "top",
                    fill: "var(--text-secondary)",
                    fontSize: 10,
                  }}
                />
              )}
              <Bar dataKey="value" radius={[0, 6, 6, 0]} barSize={20}>
                {chartData.map((entry, idx) => (
                  <Cell
                    key={`${entry.name}-${idx}`}
                    fill={entry.isSubject ? "var(--accent)" : "var(--compare-gray)"}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
        <p className="mt-1 text-xs text-[var(--text-muted)]">{t.detail.valuationCaption}</p>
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
              <table className="w-full min-w-[440px] text-left text-xs">
                <thead className="bg-[var(--card-subtle)] text-[var(--text-muted)]">
                  <tr>
                    <th className="px-3 py-2 font-medium">Company</th>
                    <th className="px-3 py-2 text-right font-medium">P/E</th>
                    <th className="px-3 py-2 text-right font-medium">P/S</th>
                    <th className="px-3 py-2 text-right font-medium">EV/EBITDA</th>
                    <th className="px-3 py-2 text-right font-medium">ROE %</th>
                    <th className="px-3 py-2 text-right font-medium">D/E</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)] tabular-nums">
                  {data.peers.map((p) => (
                    <tr key={p.peer_name} className={p.is_subject_company ? "bg-[var(--accent-soft)]/30" : ""}>
                      <td className="px-3 py-2 font-medium">{p.peer_name}</td>
                      <td className="px-3 py-2 text-right">{p.pe_ratio?.toFixed(1) ?? "—"}</td>
                      <td className="px-3 py-2 text-right">{p.ps_ratio?.toFixed(1) ?? "—"}</td>
                      <td className="px-3 py-2 text-right">{p.ev_ebitda?.toFixed(1) ?? "—"}</td>
                      <td className="px-3 py-2 text-right">{p.roe_pct?.toFixed(1) ?? "—"}%</td>
                      <td className="px-3 py-2 text-right">{p.debt_to_equity?.toFixed(2) ?? "—"}</td>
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

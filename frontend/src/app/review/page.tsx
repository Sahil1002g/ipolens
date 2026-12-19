"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Check, ClipboardCheck, ExternalLink, RefreshCw, X } from "lucide-react";
import { useI18n } from "@/i18n";

const API_BASE = (
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000"
).replace(/\/$/, "");

interface PendingRiskItem {
  id: string;
  ipo_id: string;
  ipo_slug: string;
  company_name: string;
  category: string;
  title?: string | null;
  summary: string;
  pdf_page?: number | null;
  review_status: string;
}

export default function ReviewQueuePage() {
  const { locale } = useI18n();
  const [items, setItems] = useState<PendingRiskItem[]>([]);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/v1/review/queue`, { cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const rows: PendingRiskItem[] = data.pending_risks ?? [];
      setItems(rows);
      setDrafts(Object.fromEntries(rows.map((r) => [r.id, r.summary])));
    } catch {
      setMessage({ kind: "err", text: "Could not load review queue from backend API." });
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const act = async (id: string, status: "approved" | "rejected") => {
    setMessage(null);
    try {
      const res = await fetch(`${API_BASE}/v1/review/risks/${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ review_status: status, summary: drafts[id] }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMessage({ kind: "err", text: data.detail || "Review update rejected." });
        return;
      }
      setMessage({
        kind: "ok",
        text: `Item marked ${status}. ${status === "approved" ? "Now visible on the IPO page." : ""}`,
      });
      await load();
    } catch {
      setMessage({ kind: "err", text: "Failed to submit review decision." });
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-1">
          <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
            <ClipboardCheck className="h-5 w-5 text-[var(--accent)]" aria-hidden="true" />
            {locale === "hi" ? "RHP समीक्षा कतार" : "RHP Review Queue"}
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Review extracted RHP risk summaries before publication. Approvals pass the banned-word check automatically.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-xs font-medium text-[var(--text-secondary)]"
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          Refresh
        </button>
      </div>

      {message && (
        <div
          role="status"
          className={`rounded-xl border px-3.5 py-2.5 text-xs ${
            message.kind === "ok"
              ? "border-[var(--accent)]/40 bg-[var(--accent-soft)]/60 text-[var(--accent-text)]"
              : "border-red-500/40 bg-red-500/10 text-red-700 dark:text-red-300"
          }`}
        >
          {message.text}
        </div>
      )}

      {loading ? (
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-6 text-center text-xs text-[var(--text-muted)]">
          Loading pending items…
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-8 text-center">
          <p className="text-sm font-semibold">No pending RHP risk items</p>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            All extracted summaries have been reviewed.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <article
              key={item.id}
              className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="space-y-0.5">
                  <Link
                    href={`/ipos/${item.ipo_slug}`}
                    className="inline-flex items-center gap-1 font-semibold text-[var(--accent-text)] hover:underline"
                  >
                    {item.company_name}
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </Link>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    {item.category.replace(/_/g, " ")}
                    {item.pdf_page != null ? ` · RHP p. ${item.pdf_page}` : ""}
                  </p>
                </div>
                <span className="rounded-full bg-[var(--card-subtle)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--text-secondary)]">
                  Pending
                </span>
              </div>

              {item.title && <p className="text-xs font-semibold">{item.title}</p>}

              <textarea
                rows={3}
                aria-label="Risk summary draft"
                value={drafts[item.id] ?? item.summary}
                onChange={(e) =>
                  setDrafts((prev) => ({ ...prev, [item.id]: e.target.value }))
                }
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 text-xs leading-relaxed text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
              />

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void act(item.id, "approved")}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[var(--accent)] px-3.5 text-xs font-semibold text-white dark:text-slate-950"
                >
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  Approve & Publish
                </button>
                <button
                  type="button"
                  onClick={() => void act(item.id, "rejected")}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--card-subtle)] px-3.5 text-xs font-medium text-[var(--text-secondary)]"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                  Reject
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

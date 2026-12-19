"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertCircle, RefreshCw, Search } from "lucide-react";
import { fetchIpos, triggerLiveSync } from "@/lib/api";
import type { IPOCard as IPOCardType, IPOStatus } from "@/lib/types";
import { useI18n } from "@/i18n";
import { IpoCard } from "@/components/IpoCard";
import { IpoCardSkeleton } from "@/components/IpoCardSkeleton";

const STATUS_TABS: IPOStatus[] = ["open", "upcoming", "closed", "listed"];

export default function HomePage() {
  const { t } = useI18n();
  const [activeTab, setActiveTab] = useState<IPOStatus>("open");
  const [query, setQuery] = useState("");
  const [items, setItems] = useState<IPOCardType[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [syncMsg, setSyncMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (status: IPOStatus, search: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchIpos(status, search);
      setItems(res.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load");
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load(activeTab, query);
    }, 150);
    return () => window.clearTimeout(timer);
  }, [activeTab, query, load]);

  const hasSampleData = items.some((i) => i.is_sample_data);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight">{t.brand}</h1>
          <p className="text-sm text-[var(--text-secondary)]">{t.tagline}</p>
        </div>
        <button
          type="button"
          disabled={syncing}
          onClick={async () => {
            setSyncing(true);
            setSyncMsg(null);
            try {
              const res = await triggerLiveSync(12);
              setSyncMsg(
                `Synced ${String(res.calendar_ipos ?? 0)} live IPOs (${String(
                  res.details_enriched ?? 0
                )} enriched).`
              );
              await load(activeTab, query);
            } catch (err) {
              setSyncMsg(err instanceof Error ? err.message : "Live sync failed.");
            } finally {
              setSyncing(false);
            }
          }}
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-xs font-medium text-[var(--text-secondary)] transition hover:border-[var(--accent)]/50 hover:text-[var(--accent-text)] disabled:opacity-50"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${syncing ? "animate-spin" : ""}`}
            aria-hidden="true"
          />
          {syncing ? "Syncing live…" : "Sync live data"}
        </button>
      </div>

      {syncMsg && (
        <div
          role="status"
          className="rounded-xl border border-[var(--accent)]/30 bg-[var(--accent-soft)]/50 px-3.5 py-2 text-xs text-[var(--text-primary)]"
        >
          {syncMsg}
        </div>
      )}

      {/* Status Tabs */}
      <div
        role="tablist"
        aria-label="IPO status tabs"
        className="no-scrollbar flex gap-1.5 overflow-x-auto rounded-2xl border border-[var(--border)] bg-[var(--card)] p-1"
      >
        {STATUS_TABS.map((status) => {
          const active = activeTab === status;
          return (
            <button
              key={status}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(status)}
              className={`min-h-[42px] flex-1 rounded-xl px-3 text-sm font-semibold whitespace-nowrap transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] ${
                active
                  ? "bg-[var(--accent)] text-white dark:text-slate-950"
                  : "text-[var(--text-secondary)] hover:bg-[var(--card-subtle)]"
              }`}
            >
              {t.tabs[status]}
            </button>
          );
        })}
      </div>

      {/* Search */}
      <div className="relative">
        <Search
          className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
          aria-hidden="true"
        />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t.controls.searchPlaceholder}
          aria-label={t.controls.searchPlaceholder}
          className="min-h-[46px] w-full rounded-2xl border border-[var(--border)] bg-[var(--card)] pr-4 pl-10 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
        />
      </div>

      {hasSampleData && !loading && (
        <div className="rounded-xl border border-[var(--border)] bg-[var(--card-subtle)] px-3.5 py-2 text-xs text-[var(--text-secondary)]">
          {t.sampleBanner}
        </div>
      )}

      {/* Feed */}
      {loading ? (
        <div className="space-y-3" aria-busy="true">
          <IpoCardSkeleton />
          <IpoCardSkeleton />
        </div>
      ) : error ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-6 text-center">
          <AlertCircle className="h-7 w-7 text-[var(--text-muted)]" aria-hidden="true" />
          <div>
            <p className="text-sm font-semibold">{t.error.title}</p>
            <p className="mt-1 text-xs text-[var(--text-muted)]">{t.error.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={() => void load(activeTab, query)}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 text-xs font-semibold text-white dark:text-slate-950"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            {t.error.retry}
          </button>
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-8 text-center">
          <p className="text-sm font-semibold">{t.empty.title}</p>
          <p className="mt-1 text-xs text-[var(--text-muted)]">{t.empty.subtitle}</p>
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((ipo) => (
            <IpoCard key={ipo.id} ipo={ipo} />
          ))}
        </div>
      )}
    </div>
  );
}

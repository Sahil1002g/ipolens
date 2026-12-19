"use client";

import { useState } from "react";
import { AlertCircle, ExternalLink } from "lucide-react";
import type { RisksResponse } from "@/lib/types";
import { useI18n } from "@/i18n";
import { ProvenanceBadge } from "./ProvenanceBadge";

function formatCategory(cat: string): string {
  return cat
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export function RedFlagsSection({ data }: { data: RisksResponse | null }) {
  const { t } = useI18n();
  const [selectedCat, setSelectedCat] = useState<string>("all");

  if (!data || data.items.length === 0) return null;

  const prov = data.provenance[0];
  const categories = Object.entries(data.category_counts);
  const filtered =
    selectedCat === "all"
      ? data.items
      : data.items.filter((item) => item.category === selectedCat);

  return (
    <section
      aria-labelledby="redflags-heading"
      className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="redflags-heading" className="flex items-center gap-2 text-base font-semibold">
          <AlertCircle className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
          {t.detail.redFlagsHeading}
        </h2>
        <ProvenanceBadge
          source={prov?.source}
          asOf={prov?.as_of ?? prov?.fetched_at}
          url={data.rhp_url ?? prov?.source_url}
          compact
        />
      </div>

      <p className="text-xs text-[var(--text-secondary)]">{data.summary_text}</p>

      {/* Filter chips by category */}
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Risk categories">
        <button
          type="button"
          onClick={() => setSelectedCat("all")}
          aria-pressed={selectedCat === "all"}
          className={`min-h-[34px] rounded-full border px-3 text-xs font-medium transition ${
            selectedCat === "all"
              ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-text)]"
              : "border-[var(--border)] bg-[var(--card-subtle)] text-[var(--text-secondary)]"
          }`}
        >
          {t.detail.allCategories} ({data.items.length})
        </button>
        {categories.map(([cat, count]) => {
          const active = selectedCat === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCat(cat)}
              aria-pressed={active}
              className={`min-h-[34px] rounded-full border px-3 text-xs font-medium transition ${
                active
                  ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-text)]"
                  : "border-[var(--border)] bg-[var(--card-subtle)] text-[var(--text-secondary)]"
              }`}
            >
              {formatCategory(cat)} ({count})
            </button>
          );
        })}
      </div>

      {/* Reviewed risk one-liners with RHP page links */}
      <ul className="space-y-2">
        {filtered.map((item) => (
          <li
            key={item.id}
            className="rounded-xl border border-[var(--border)] bg-[var(--card-subtle)]/60 p-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-[var(--text-muted)]">
                {formatCategory(item.category)}
              </span>
              {item.pdf_page != null && (
                <a
                  href={item.rhp_page_url ?? data.rhp_url ?? "#"}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--accent-text)] hover:underline"
                >
                  {t.detail.rhpPage} {item.pdf_page}
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
              )}
            </div>
            {item.title && <p className="mt-1 text-xs font-semibold">{item.title}</p>}
            <p className="mt-0.5 text-xs leading-relaxed text-[var(--text-secondary)]">
              {item.summary}
            </p>
          </li>
        ))}
      </ul>

      <p className="text-xs text-[var(--text-muted)]">{t.detail.redFlagsCaption}</p>
    </section>
  );
}

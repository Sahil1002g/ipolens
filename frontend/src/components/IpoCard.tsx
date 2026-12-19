"use client";

import Link from "next/link";
import { ArrowRight, Calendar } from "lucide-react";
import type { IPOCard as IPOCardType } from "@/lib/types";
import { formatInr, formatShortDate } from "@/lib/format";
import { useI18n } from "@/i18n";
import { useViewMode } from "@/lib/view-mode";
import { MiniSubscriptionBar } from "./MiniSubscriptionBar";
import { ProvenanceBadge } from "./ProvenanceBadge";
import { StatusChip } from "./StatusChip";

export function IpoCard({ ipo }: { ipo: IPOCardType }) {
  const { t } = useI18n();
  const { mode } = useViewMode();

  const priceBand =
    ipo.price_band_low != null && ipo.price_band_high != null
      ? ipo.price_band_low === ipo.price_band_high
        ? formatInr(ipo.price_band_high)
        : `${formatInr(ipo.price_band_low)}–${formatInr(ipo.price_band_high)}`
      : t.card.tba;

  return (
    <article className="flex flex-col gap-3 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4 transition hover:border-[var(--accent)]/50">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <Link
            href={`/ipos/${ipo.slug}`}
            className="block text-base font-semibold leading-snug text-[var(--text-primary)] hover:text-[var(--accent-text)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
          >
            {ipo.company_name}
          </Link>
          <p className="mt-0.5 text-xs text-[var(--text-muted)]">
            {[ipo.sector, ipo.nse_symbol, ipo.board_type === "sme" ? "SME" : "Mainboard"]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
        <StatusChip status={ipo.status} />
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="rounded-xl bg-[var(--card-subtle)] p-2.5">
          <p className="text-[11px] text-[var(--text-muted)]">{t.card.priceBand}</p>
          <p className="mt-0.5 text-sm font-semibold tabular-nums">{priceBand}</p>
        </div>
        <div className="rounded-xl bg-[var(--card-subtle)] p-2.5">
          <p className="text-[11px] text-[var(--text-muted)]">{t.card.minBid}</p>
          <p className="mt-0.5 text-sm font-semibold tabular-nums">
            {ipo.min_investment_retail != null ? formatInr(ipo.min_investment_retail) : t.card.tba}
          </p>
        </div>
        <div className="rounded-xl bg-[var(--card-subtle)] p-2.5">
          <p className="text-[11px] text-[var(--text-muted)]">{t.card.issueSize}</p>
          <p className="mt-0.5 text-sm font-semibold tabular-nums">
            {ipo.total_issue_size_cr != null
              ? `₹${ipo.total_issue_size_cr.toLocaleString("en-IN")} ${t.card.croreShort}`
              : t.card.tba}
          </p>
        </div>
        <div className="rounded-xl bg-[var(--card-subtle)] p-2.5">
          <p className="flex items-center gap-1 text-[11px] text-[var(--text-muted)]">
            <Calendar className="h-3 w-3" aria-hidden="true" />
            {t.card.dates}
          </p>
          <p className="mt-0.5 text-xs font-semibold">
            {formatShortDate(ipo.open_date)} – {formatShortDate(ipo.close_date)}
          </p>
        </div>
      </div>

      <MiniSubscriptionBar summary={ipo.subscription_summary} />

      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
        <div className="min-w-0">
          {mode === "detailed" ? (
            <ProvenanceBadge
              source={ipo.source}
              asOf={ipo.as_of}
              url={ipo.source_url}
              compact
            />
          ) : (
            <ProvenanceBadge source={ipo.source} url={ipo.source_url} compact />
          )}
        </div>
        <Link
          href={`/ipos/${ipo.slug}`}
          className="inline-flex min-h-[38px] items-center gap-1 rounded-xl bg-[var(--accent-soft)] px-3 text-xs font-semibold text-[var(--accent-text)] transition hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
        >
          {t.card.viewDetails}
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>
    </article>
  );
}

"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  Circle,
  ExternalLink,
  Timer,
} from "lucide-react";
import type {
  AnchorBookResponse,
  FinancialsResponse,
  GMPHistoryResponse,
  IPODetail,
  PromotersResponse,
  RisksResponse,
  SubscriptionHistoryResponse,
  ValuationResponse,
} from "@/lib/types";
import {
  computeCountdown,
  formatInr,
  formatShortDate,
  formatTimestampIST,
} from "@/lib/format";
import { useI18n } from "@/i18n";
import { useViewMode } from "@/lib/view-mode";
import { AnchorBookSection } from "./AnchorBookSection";
import { DisclaimerBanner } from "./DisclaimerBanner";
import { FinancialsSection } from "./FinancialsSection";
import { GmpSection } from "./GmpSection";
import { IssueStructureSection } from "./IssueStructureSection";
import { PromotersSection } from "./PromotersSection";
import { ProvenanceBadge } from "./ProvenanceBadge";
import { RedFlagsSection } from "./RedFlagsSection";
import { ReservationSection } from "./ReservationSection";
import { StatusChip } from "./StatusChip";
import { SubscriptionChart } from "./SubscriptionChart";
import { ValuationSection } from "./ValuationSection";

interface IpoHeaderViewProps {
  ipo: IPODetail;
  subscriptionHistory: SubscriptionHistoryResponse | null;
  anchorBook: AnchorBookResponse | null;
  gmpHistory: GMPHistoryResponse | null;
  financials: FinancialsResponse | null;
  valuation: ValuationResponse | null;
  promoters: PromotersResponse | null;
  risks: RisksResponse | null;
}

export function IpoHeaderView({
  ipo,
  subscriptionHistory,
  anchorBook,
  gmpHistory,
  financials,
  valuation,
  promoters,
  risks,
}: IpoHeaderViewProps) {
  const { t } = useI18n();
  const { mode } = useViewMode();
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  const terms = ipo.issue_terms;
  const calProv = ipo.provenance.find((p) => p.field === "calendar_dates") ?? ipo.provenance[0];
  const issueProv = ipo.provenance.find((p) => p.field === "issue_size") ?? calProv;
  const resProv = ipo.provenance.find((p) => p.field === "reservation_split") ?? calProv;
  const subProv = ipo.provenance.find((p) => p.field === "subscription") ?? calProv;

  const countdown = (() => {
    if (ipo.status === "open") {
      return { label: t.detail.closesIn, value: computeCountdown(ipo.close_date, nowMs) };
    }
    if (ipo.status === "upcoming") {
      return { label: t.detail.opensIn, value: computeCountdown(ipo.open_date, nowMs) };
    }
    if (ipo.status === "closed") {
      return { label: t.detail.listsIn, value: computeCountdown(ipo.listing_date, nowMs) };
    }
    return { label: t.detail.countdownLabel, value: t.detail.listed };
  })();

  const todayIso = new Date(nowMs).toISOString().slice(0, 10);
  const timeline = [
    { key: "open", label: t.detail.openDate, date: ipo.open_date },
    { key: "close", label: t.detail.closeDate, date: ipo.close_date },
    { key: "allotment", label: t.detail.allotmentDate, date: ipo.allotment_date },
    { key: "refund", label: t.detail.refundDate, date: ipo.refund_date },
    { key: "listing", label: t.detail.listingDate, date: ipo.listing_date },
  ];

  const priceBandText =
    terms?.price_band_low != null && terms?.price_band_high != null
      ? terms.price_band_low === terms.price_band_high
        ? formatInr(terms.price_band_high)
        : `${formatInr(terms.price_band_low)} – ${formatInr(terms.price_band_high)}`
      : t.card.tba;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <Link
          href="/"
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-2 text-sm font-medium text-[var(--text-secondary)] transition hover:bg-[var(--card)] hover:text-[var(--text-primary)]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          {t.controls.backToList}
        </Link>
        {ipo.is_sample_data && (
          <span className="rounded-full border border-[var(--border)] bg-[var(--card-subtle)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-secondary)]">
            Sample fixture
          </span>
        )}
      </div>

      {/* 1. Header & Stat Tiles */}
      <section className="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <h1 className="text-xl font-bold tracking-tight sm:text-2xl">{ipo.company_name}</h1>
            <p className="text-xs text-[var(--text-muted)]">
              {[ipo.sector, ipo.industry, ipo.nse_symbol, ipo.bse_scrip_code]
                .filter(Boolean)
                .join(" · ")}
            </p>
          </div>
          <StatusChip status={ipo.status} />
        </div>

        {ipo.description && (
          <p className="text-sm leading-relaxed text-[var(--text-secondary)]">{ipo.description}</p>
        )}

        <div className="rounded-xl border border-[var(--accent)]/20 bg-[var(--accent-soft)]/50 px-3.5 py-2.5 text-sm text-[var(--text-primary)]">
          <p>{ipo.descriptive_lines.dates}</p>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">{ipo.descriptive_lines.price_lot}</p>
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          <div className="rounded-xl bg-[var(--card-subtle)] p-3">
            <p className="text-xs text-[var(--text-muted)]">{t.detail.priceBandTile}</p>
            <p className="mt-1 text-base font-bold tabular-nums">{priceBandText}</p>
          </div>
          <div className="rounded-xl bg-[var(--card-subtle)] p-3">
            <p className="text-xs text-[var(--text-muted)]">{t.detail.lotSizeTile}</p>
            <p className="mt-1 text-base font-bold tabular-nums">
              {terms?.lot_size != null ? `${terms.lot_size} ${t.card.shares}` : t.card.tba}
            </p>
          </div>
          <div className="rounded-xl bg-[var(--card-subtle)] p-3">
            <p className="text-xs text-[var(--text-muted)]">{t.detail.minInvestmentTile}</p>
            <p className="mt-1 text-base font-bold tabular-nums">
              {terms?.min_investment_retail != null
                ? formatInr(terms.min_investment_retail)
                : t.card.tba}
            </p>
          </div>
          <div className="rounded-xl bg-[var(--card-subtle)] p-3">
            <p className="text-xs text-[var(--text-muted)]">{t.detail.issueSizeTile}</p>
            <p className="mt-1 text-base font-bold tabular-nums">
              {terms?.total_issue_size_cr != null
                ? `₹${terms.total_issue_size_cr.toLocaleString("en-IN")} ${t.card.croreShort}`
                : t.card.tba}
            </p>
          </div>
          <div className="rounded-xl bg-[var(--card-subtle)] p-3">
            <p className="flex items-center gap-1 text-xs text-[var(--text-muted)]">
              <Timer className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
              {countdown.label}
            </p>
            <p className="mt-1 text-base font-bold tabular-nums text-[var(--accent-text)]">
              {countdown.value}
            </p>
          </div>
          <div className="rounded-xl bg-[var(--card-subtle)] p-3">
            <p className="text-xs text-[var(--text-muted)]">{t.detail.exchangeTile}</p>
            <p className="mt-1 text-base font-bold">{ipo.exchanges.join(" / ")}</p>
          </div>
        </div>

        {/* Key dates timeline */}
        <div className="border-t border-[var(--border)] pt-3">
          <div className="mb-2 flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)]">
              <CalendarClock className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
              {t.detail.keyDates}
            </h2>
            <ProvenanceBadge
              source={calProv?.source}
              asOf={calProv?.as_of ?? calProv?.fetched_at}
              url={calProv?.source_url}
              compact
            />
          </div>
          <ol className="grid grid-cols-5 gap-1">
            {timeline.map((step, idx) => {
              const done = Boolean(step.date && step.date <= todayIso);
              return (
                <li key={step.key} className="relative flex flex-col items-center text-center">
                  {idx < timeline.length - 1 && (
                    <span
                      aria-hidden="true"
                      className={`absolute top-3 left-1/2 h-0.5 w-full ${
                        done ? "bg-[var(--accent)]" : "bg-[var(--border)]"
                      }`}
                    />
                  )}
                  <span
                    className={`relative z-10 flex h-6 w-6 items-center justify-center rounded-full bg-[var(--card)] ${
                      done ? "text-[var(--accent)]" : "text-[var(--text-muted)]"
                    }`}
                  >
                    {done ? (
                      <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                    ) : (
                      <Circle className="h-4 w-4" aria-hidden="true" />
                    )}
                  </span>
                  <span className="mt-1 text-[11px] font-semibold leading-tight text-[var(--text-primary)]">
                    {step.label}
                  </span>
                  <span className="mt-0.5 text-[10px] tabular-nums text-[var(--text-muted)]">
                    {formatShortDate(step.date)}
                  </span>
                </li>
              );
            })}
          </ol>
          <p className="mt-2 text-xs text-[var(--text-muted)]">{t.detail.timelineCaption}</p>
        </div>
      </section>

      {/* 2. Issue Structure (Phase 2) */}
      <IssueStructureSection
        terms={terms}
        descriptiveLine={ipo.descriptive_lines.issue_structure ?? ipo.descriptive_lines.issue_split}
        provenance={issueProv}
      />

      {/* 3. Financials (Phase 3) */}
      <FinancialsSection data={financials} />

      {/* 4. Valuation vs Peers (Phase 3) */}
      <ValuationSection data={valuation} />

      {/* 5. Promoters & Litigation (Phase 3) */}
      <PromotersSection data={promoters} />

      {/* 6. Red Flags / RHP Risk Summary (Phase 3) */}
      <RedFlagsSection data={risks} />

      {/* 7. Subscription (Phase 1) */}
      <section className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold">{t.detail.subscriptionHeading}</h2>
          <ProvenanceBadge
            source={subProv?.source}
            asOf={ipo.subscription.latest_timestamp ?? subProv?.as_of}
            url={ipo.subscription.source_url ?? subProv?.source_url}
            compact
          />
        </div>
        <p className="text-xs text-[var(--text-secondary)]">
          {ipo.descriptive_lines.subscription}
        </p>
        <SubscriptionChart
          latest={ipo.subscription}
          history={subscriptionHistory?.history ?? []}
        />
      </section>

      {/* 8. Anchor Book (Phase 2) */}
      <AnchorBookSection data={anchorBook} allotmentDate={ipo.allotment_date} />

      {/* 9. GMP Sparkline (Phase 2) */}
      <GmpSection data={gmpHistory} />

      {/* 10. Reservation & Allotment (Phase 2) */}
      <ReservationSection ipo={ipo} provenance={resProv} />

      {/* Lead Managers (Detailed mode) */}
      {mode === "detailed" && ipo.lead_managers.length > 0 && (
        <section className="space-y-2 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4 sm:p-5">
          <h2 className="text-sm font-semibold">{t.detail.leadManagers}</h2>
          <div className="flex flex-wrap gap-1.5">
            {ipo.lead_managers.map((mgr) => (
              <span
                key={mgr}
                className="rounded-lg bg-[var(--card-subtle)] px-2.5 py-1 text-xs text-[var(--text-secondary)]"
              >
                {mgr}
              </span>
            ))}
          </div>
        </section>
      )}

      {/* 11. Source list with timestamps */}
      <section className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4 sm:p-5">
        <h2 className="text-base font-semibold">{t.detail.sourcesHeading}</h2>
        <p className="text-xs text-[var(--text-muted)]">{t.detail.sourcesCaption}</p>
        <ul className="divide-y divide-[var(--border)]">
          {ipo.sources.map((src, idx) => (
            <li key={`${src.url}-${idx}`} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs">
              <div className="min-w-0">
                <a
                  href={src.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-medium text-[var(--accent-text)] hover:underline"
                >
                  <span className="truncate">{src.title}</span>
                  <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                </a>
                <p className="text-[11px] text-[var(--text-muted)]">{src.source}</p>
              </div>
              <span className="text-[11px] tabular-nums text-[var(--text-muted)]">
                {formatTimestampIST(src.as_of ?? src.fetched_at)}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <DisclaimerBanner />
    </div>
  );
}

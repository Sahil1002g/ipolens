"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { AlertCircle, ArrowLeft } from "lucide-react";
import {
  fetchIpoAnchors,
  fetchIpoDetail,
  fetchIpoFinancials,
  fetchIpoGmpHistory,
  fetchIpoPromoters,
  fetchIpoRisks,
  fetchIpoSubscription,
  fetchIpoValuation,
} from "@/lib/api";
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
import { useI18n } from "@/i18n";
import { IpoCardSkeleton } from "@/components/IpoCardSkeleton";
import { IpoHeaderView } from "@/components/IpoHeaderView";

export default function IpoDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { t } = useI18n();
  const [ipo, setIpo] = useState<IPODetail | null>(null);
  const [subHistory, setSubHistory] = useState<SubscriptionHistoryResponse | null>(null);
  const [anchorBook, setAnchorBook] = useState<AnchorBookResponse | null>(null);
  const [gmpHistory, setGmpHistory] = useState<GMPHistoryResponse | null>(null);
  const [financials, setFinancials] = useState<FinancialsResponse | null>(null);
  const [valuation, setValuation] = useState<ValuationResponse | null>(null);
  const [promoters, setPromoters] = useState<PromotersResponse | null>(null);
  const [risks, setRisks] = useState<RisksResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    Promise.all([
      fetchIpoDetail(id),
      fetchIpoSubscription(id).catch(() => null),
      fetchIpoAnchors(id).catch(() => null),
      fetchIpoGmpHistory(id).catch(() => null),
      fetchIpoFinancials(id).catch(() => null),
      fetchIpoValuation(id).catch(() => null),
      fetchIpoPromoters(id).catch(() => null),
      fetchIpoRisks(id).catch(() => null),
    ])
      .then(([detail, sub, anchors, gmp, fin, val, prom, rsk]) => {
        if (cancelled) return;
        setIpo(detail);
        setSubHistory(sub);
        setAnchorBook(anchors);
        setGmpHistory(gmp);
        setFinancials(fin);
        setValuation(val);
        setPromoters(prom);
        setRisks(rsk);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : "Failed to load IPO");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  if (loading) {
    return (
      <div className="space-y-3" aria-busy="true">
        <IpoCardSkeleton />
        <IpoCardSkeleton />
      </div>
    );
  }

  if (error || !ipo) {
    return (
      <div className="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-6 text-center">
        <AlertCircle className="mx-auto h-7 w-7 text-[var(--text-muted)]" aria-hidden="true" />
        <p className="text-sm font-semibold">{t.error.title}</p>
        <p className="text-xs text-[var(--text-muted)]">{t.error.subtitle}</p>
        <Link
          href="/"
          className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 text-xs font-semibold text-white dark:text-slate-950"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          {t.controls.backToList}
        </Link>
      </div>
    );
  }

  return (
    <IpoHeaderView
      ipo={ipo}
      subscriptionHistory={subHistory}
      anchorBook={anchorBook}
      gmpHistory={gmpHistory}
      financials={financials}
      valuation={valuation}
      promoters={promoters}
      risks={risks}
    />
  );
}

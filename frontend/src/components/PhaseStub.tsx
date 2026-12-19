"use client";

import Link from "next/link";
import { ArrowLeft, Layers } from "lucide-react";
import { useI18n } from "@/i18n";

export function PhaseStub({ title, body }: { title: string; body: string }) {
  const { t } = useI18n();
  return (
    <div className="space-y-4 rounded-2xl border border-dashed border-[var(--border)] bg-[var(--card)] p-6 text-center">
      <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--card-subtle)] px-3 py-1 text-xs font-medium text-[var(--text-secondary)]">
        <Layers className="h-3.5 w-3.5" aria-hidden="true" />
        {t.phaseStub.badge}
      </span>
      <h1 className="text-xl font-bold tracking-tight">{title}</h1>
      <p className="mx-auto max-w-md text-sm leading-relaxed text-[var(--text-secondary)]">
        {body}
      </p>
      <Link
        href="/"
        className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 text-xs font-semibold text-white dark:text-slate-950"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        {t.phaseStub.backHome}
      </Link>
    </div>
  );
}

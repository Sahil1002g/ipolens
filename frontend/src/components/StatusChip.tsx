"use client";

import { CheckCircle2, Clock, Radio, Lock } from "lucide-react";
import type { IPOStatus } from "@/lib/types";
import { useI18n } from "@/i18n";

export function StatusChip({ status }: { status: IPOStatus }) {
  const { t } = useI18n();

  const config: Record<
    IPOStatus,
    { label: string; Icon: typeof Radio; className: string }
  > = {
    open: {
      label: t.status.open,
      Icon: Radio,
      className:
        "bg-[var(--accent-soft)] text-[var(--accent-text)] border border-[var(--accent)]/30",
    },
    upcoming: {
      label: t.status.upcoming,
      Icon: Clock,
      className:
        "bg-[var(--card-subtle)] text-[var(--text-secondary)] border border-[var(--border)]",
    },
    closed: {
      label: t.status.closed,
      Icon: Lock,
      className:
        "bg-[var(--card-subtle)] text-[var(--text-secondary)] border border-[var(--border)]",
    },
    listed: {
      label: t.status.listed,
      Icon: CheckCircle2,
      className:
        "bg-[var(--card-subtle)] text-[var(--text-primary)] border border-[var(--border)]",
    },
  };

  const { label, Icon, className } = config[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap ${className}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}

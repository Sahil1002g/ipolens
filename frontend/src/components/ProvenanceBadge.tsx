"use client";

import { ExternalLink } from "lucide-react";
import { formatTimestampIST } from "@/lib/format";
import { useI18n } from "@/i18n";

interface ProvenanceBadgeProps {
  source?: string | null;
  asOf?: string | null;
  url?: string | null;
  compact?: boolean;
}

export function ProvenanceBadge({ source, asOf, url, compact = false }: ProvenanceBadgeProps) {
  const { t } = useI18n();
  if (!source && !asOf) return null;

  const content = (
    <span
      className={`inline-flex flex-wrap items-center gap-1 text-[var(--text-muted)] ${
        compact ? "text-[11px]" : "text-xs"
      }`}
    >
      {source && <span className="font-medium text-[var(--text-secondary)]">{source}</span>}
      {asOf && (
        <>
          <span aria-hidden="true">·</span>
          <span>
            {t.detail.asOf} {formatTimestampIST(asOf)}
          </span>
        </>
      )}
      {url && <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />}
    </span>
  );

  if (url) {
    return (
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center rounded-md transition hover:text-[var(--accent-text)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
      >
        {content}
      </a>
    );
  }
  return content;
}

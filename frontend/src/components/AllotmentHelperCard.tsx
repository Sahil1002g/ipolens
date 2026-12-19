"use client";

import { useEffect, useState } from "react";
import { Building2, ExternalLink } from "lucide-react";
import { fetchRegistrars } from "@/lib/api";
import type { RegistrarLink } from "@/lib/types";
import { useI18n } from "@/i18n";

export function AllotmentHelperCard() {
  const { locale } = useI18n();
  const [registrars, setRegistrars] = useState<RegistrarLink[]>([]);

  useEffect(() => {
    fetchRegistrars()
      .then((res) => setRegistrars(res.items))
      .catch(() => {});
  }, []);

  if (registrars.length === 0) return null;

  return (
    <section className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4 sm:p-5">
      <div className="space-y-1">
        <h2 className="flex items-center gap-2 text-base font-semibold">
          <Building2 className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
          {locale === "hi" ? "आवंटन स्थिति सहायता" : "Allotment Status Helper"}
        </h2>
        <p className="text-xs text-[var(--text-muted)]">
          {locale === "hi"
            ? "आधिकारिक रजिस्ट्रार पोर्टल पर सीधे अपना आवंटन जाँचें।"
            : "Open the official registrar portal directly to verify allotment status with your PAN or application number."}
        </p>
      </div>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {registrars.map((reg) => (
          <a
            key={reg.name}
            href={reg.url}
            target="_blank"
            rel="noopener noreferrer"
            className="flex min-h-[44px] items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--card-subtle)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] transition hover:border-[var(--accent)]/50 hover:text-[var(--accent-text)]"
          >
            <span className="truncate">{reg.name}</span>
            <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          </a>
        ))}
      </div>
    </section>
  );
}

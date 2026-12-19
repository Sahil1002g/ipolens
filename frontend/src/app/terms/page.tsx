"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { useI18n } from "@/i18n";
import { DisclaimerBanner } from "@/components/DisclaimerBanner";

export default function TermsPage() {
  const { t } = useI18n();
  const sections = [
    { title: t.terms.sec1Title, body: t.terms.sec1Body },
    { title: t.terms.sec2Title, body: t.terms.sec2Body },
    { title: t.terms.sec3Title, body: t.terms.sec3Body },
    { title: t.terms.sec4Title, body: t.terms.sec4Body },
  ];

  return (
    <div className="space-y-4">
      <Link
        href="/"
        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-2 text-sm font-medium text-[var(--text-secondary)] hover:bg-[var(--card)]"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        {t.controls.backToList}
      </Link>

      <div className="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5">
        <h1 className="text-2xl font-bold tracking-tight">{t.terms.title}</h1>
        <p className="text-sm leading-relaxed text-[var(--text-secondary)]">{t.terms.intro}</p>
        <DisclaimerBanner />
        <div className="space-y-4 pt-2">
          {sections.map((sec) => (
            <section key={sec.title} className="space-y-1.5">
              <h2 className="text-base font-semibold">{sec.title}</h2>
              <p className="text-sm leading-relaxed text-[var(--text-secondary)]">{sec.body}</p>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}

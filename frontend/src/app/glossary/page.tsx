"use client";

import { useEffect, useState } from "react";
import { BookOpen, ChevronDown, Search } from "lucide-react";
import { fetchGlossary } from "@/lib/api";
import type { GlossaryTermRead } from "@/lib/types";
import { useI18n } from "@/i18n";
import { AllotmentHelperCard } from "@/components/AllotmentHelperCard";

export default function GlossaryPage() {
  const { locale } = useI18n();
  const [query, setQuery] = useState("");
  const [terms, setTerms] = useState<GlossaryTermRead[]>([]);
  const [openSlug, setOpenSlug] = useState<string | null>("fresh-issue");

  useEffect(() => {
    const timer = window.setTimeout(() => {
      fetchGlossary(query)
        .then(setTerms)
        .catch(() => setTerms([]));
    }, 150);
    return () => window.clearTimeout(timer);
  }, [query]);

  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
          <BookOpen className="h-5 w-5 text-[var(--accent)]" aria-hidden="true" />
          {locale === "hi" ? "सरल शब्दकोश" : "Plain-Language Glossary"}
        </h1>
        <p className="text-sm text-[var(--text-secondary)]">
          {locale === "hi"
            ? "OFS, QIB, एंकर बुक और GMP जैसे शब्दों के सरल अर्थ।"
            : "Tap any term such as OFS, QIB, anchor book, or GMP for a plain explanation."}
        </p>
      </div>

      <div className="relative">
        <Search
          className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
          aria-hidden="true"
        />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={locale === "hi" ? "शब्द खोजें…" : "Search glossary terms…"}
          className="min-h-[46px] w-full rounded-2xl border border-[var(--border)] bg-[var(--card)] pr-4 pl-10 text-sm focus:border-[var(--accent)] focus:outline-none"
        />
      </div>

      <div className="space-y-2">
        {terms.map((term) => {
          const open = openSlug === term.slug;
          const title = locale === "hi" && term.term_hi ? term.term_hi : term.term_en;
          const def =
            locale === "hi" && term.short_definition_hi
              ? term.short_definition_hi
              : term.short_definition_en;
          const example =
            locale === "hi" && term.example_hi ? term.example_hi : term.example_en;

          return (
            <article
              key={term.id}
              className="rounded-2xl border border-[var(--border)] bg-[var(--card)]"
            >
              <button
                type="button"
                aria-expanded={open}
                onClick={() => setOpenSlug(open ? null : term.slug)}
                className="flex min-h-[52px] w-full items-center justify-between gap-2 px-4 py-3 text-left text-sm font-semibold"
              >
                <span>{title}</span>
                <ChevronDown
                  className={`h-4 w-4 shrink-0 text-[var(--text-muted)] transition ${
                    open ? "rotate-180" : ""
                  }`}
                  aria-hidden="true"
                />
              </button>
              {open && (
                <div className="space-y-2 border-t border-[var(--border)] px-4 py-3 text-xs leading-relaxed text-[var(--text-secondary)]">
                  <p>{def}</p>
                  {example && (
                    <p className="rounded-xl bg-[var(--card-subtle)] p-2.5 text-[var(--text-muted)]">
                      {example}
                    </p>
                  )}
                </div>
              )}
            </article>
          );
        })}
      </div>

      <AllotmentHelperCard />
    </div>
  );
}

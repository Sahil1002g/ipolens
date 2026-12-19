"use client";

import { useViewMode } from "@/lib/view-mode";
import { useI18n } from "@/i18n";

export function ViewModeToggle() {
  const { mode, setMode } = useViewMode();
  const { t } = useI18n();

  return (
    <div
      role="group"
      aria-label="Detail level"
      className="inline-flex rounded-xl border border-[var(--border)] bg-[var(--card-subtle)] p-0.5"
    >
      {(["simple", "detailed"] as const).map((opt) => {
        const active = mode === opt;
        return (
          <button
            key={opt}
            type="button"
            aria-pressed={active}
            onClick={() => setMode(opt)}
            className={`min-h-[34px] rounded-lg px-2.5 text-xs font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] ${
              active
                ? "bg-[var(--card)] text-[var(--accent-text)] shadow-sm"
                : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            }`}
          >
            {opt === "simple" ? t.controls.simple : t.controls.detailed}
          </button>
        );
      })}
    </div>
  );
}

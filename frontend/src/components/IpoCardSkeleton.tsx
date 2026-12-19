export function IpoCardSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="animate-pulse space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-2">
          <div className="h-5 w-48 rounded-lg bg-[var(--card-subtle)]" />
          <div className="h-3 w-32 rounded bg-[var(--card-subtle)]" />
        </div>
        <div className="h-6 w-16 rounded-full bg-[var(--card-subtle)]" />
      </div>
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {[0, 1, 2, 3].map((idx) => (
          <div key={idx} className="h-14 rounded-xl bg-[var(--card-subtle)]" />
        ))}
      </div>
      <div className="h-14 rounded-xl bg-[var(--card-subtle)]" />
    </div>
  );
}

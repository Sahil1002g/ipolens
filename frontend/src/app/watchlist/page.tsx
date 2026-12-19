"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Bell, Bookmark, LogOut, Plus, Trash2 } from "lucide-react";
import {
  addToWatchlist,
  authLogin,
  authMe,
  authRegister,
  createAlert,
  deleteAlert,
  fetchAlerts,
  fetchIpos,
  fetchWatchlist,
  removeFromWatchlist,
  toggleAlert,
} from "@/lib/api";
import type { AlertRead, AlertType, IPOCard, UserRead, WatchlistItemRead } from "@/lib/types";
import { useI18n } from "@/i18n";
import { AllotmentHelperCard } from "@/components/AllotmentHelperCard";
import { StatusChip } from "@/components/StatusChip";

const TOKEN_KEY = "ipolens:authToken";

const ALERT_LABELS: Record<AlertType, string> = {
  opening: "Opening",
  closing: "Closing",
  subscription_milestone: "Subscription milestone",
  allotment: "Allotment",
  listing: "Listing",
};

export default function WatchlistPage() {
  const { locale } = useI18n();
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<UserRead | null>(null);
  const [mode, setMode] = useState<"login" | "register">("register");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [authError, setAuthError] = useState<string | null>(null);

  const [allIpos, setAllIpos] = useState<IPOCard[]>([]);
  const [watchlist, setWatchlist] = useState<WatchlistItemRead[]>([]);
  const [alerts, setAlerts] = useState<AlertRead[]>([]);
  const [alertIpoSlug, setAlertIpoSlug] = useState("");
  const [alertType, setAlertType] = useState<AlertType>("opening");

  const loadAccountData = useCallback(async (tok: string) => {
    const [me, wl, al] = await Promise.all([
      authMe(tok),
      fetchWatchlist(tok),
      fetchAlerts(tok),
    ]);
    setUser(me);
    setWatchlist(wl);
    setAlerts(al);
  }, []);

  useEffect(() => {
    fetchIpos()
      .then((res) => {
        setAllIpos(res.items);
        if (res.items[0]) setAlertIpoSlug(res.items[0].slug);
      })
      .catch(() => {});

    const saved = window.localStorage.getItem(TOKEN_KEY);
    if (saved) {
      setToken(saved);
      loadAccountData(saved).catch(() => {
        window.localStorage.removeItem(TOKEN_KEY);
        setToken(null);
      });
    }
  }, [loadAccountData]);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    try {
      const res =
        mode === "register"
          ? await authRegister({ email, password, display_name: displayName || undefined })
          : await authLogin({ email, password });
      window.localStorage.setItem(TOKEN_KEY, res.access_token);
      setToken(res.access_token);
      setUser(res.user);
      await loadAccountData(res.access_token);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : "Authentication failed");
    }
  };

  const handleLogout = () => {
    window.localStorage.removeItem(TOKEN_KEY);
    setToken(null);
    setUser(null);
    setWatchlist([]);
    setAlerts([]);
  };

  const handleAddWatchlist = async (slug: string) => {
    if (!token) return;
    await addToWatchlist(token, slug);
    setWatchlist(await fetchWatchlist(token));
  };

  const handleRemoveWatchlist = async (slug: string) => {
    if (!token) return;
    await removeFromWatchlist(token, slug);
    setWatchlist(await fetchWatchlist(token));
  };

  const handleCreateAlert = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !alertIpoSlug) return;
    await createAlert(token, { ipo_id: alertIpoSlug, alert_type: alertType });
    setAlerts(await fetchAlerts(token));
  };

  const watchedSlugs = new Set(watchlist.map((w) => w.slug));

  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
          <Bookmark className="h-5 w-5 text-[var(--accent)]" aria-hidden="true" />
          {locale === "hi" ? "वॉचलिस्ट और अलर्ट" : "Watchlist & Alerts"}
        </h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Track IPO opening, closing, subscription milestones, allotment, and listing dates.
        </p>
      </div>

      {!user ? (
        <section className="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5">
          <div className="inline-flex rounded-xl border border-[var(--border)] bg-[var(--card-subtle)] p-0.5">
            {(["register", "login"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                className={`min-h-[34px] rounded-lg px-3 text-xs font-semibold ${
                  mode === m
                    ? "bg-[var(--card)] text-[var(--accent-text)] shadow-sm"
                    : "text-[var(--text-muted)]"
                }`}
              >
                {m === "register" ? "Create account" : "Sign in"}
              </button>
            ))}
          </div>

          <form onSubmit={handleAuth} className="space-y-3">
            {mode === "register" && (
              <input
                type="text"
                placeholder="Display name (optional)"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm"
              />
            )}
            <input
              type="email"
              required
              placeholder="Email address"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm"
            />
            <input
              type="password"
              required
              minLength={6}
              placeholder="Password (min 6 characters)"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm"
            />
            {authError && <p className="text-xs text-red-600 dark:text-red-400">{authError}</p>}
            <button
              type="submit"
              className="inline-flex min-h-[44px] w-full items-center justify-center rounded-xl bg-[var(--accent)] px-4 text-sm font-semibold text-white dark:text-slate-950"
            >
              {mode === "register" ? "Create account" : "Sign in"}
            </button>
          </form>
        </section>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center justify-between rounded-2xl border border-[var(--border)] bg-[var(--card)] px-4 py-3 text-xs">
            <span>
              Signed in as <strong>{user.display_name || user.email}</strong>
            </span>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[var(--border)] px-2.5 text-[var(--text-secondary)]"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              Sign out
            </button>
          </div>

          {/* Saved Watchlist */}
          <section className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4">
            <h2 className="text-base font-semibold">Saved IPOs ({watchlist.length})</h2>
            {watchlist.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)]">Tap any IPO below to add it.</p>
            ) : (
              <ul className="space-y-2">
                {watchlist.map((item) => (
                  <li
                    key={item.id}
                    className="flex items-center justify-between gap-2 rounded-xl bg-[var(--card-subtle)] px-3 py-2.5"
                  >
                    <Link href={`/ipos/${item.slug}`} className="min-w-0 truncate text-sm font-medium">
                      {item.company_name}
                    </Link>
                    <div className="flex items-center gap-2">
                      <StatusChip status={item.status} />
                      <button
                        type="button"
                        aria-label={`Remove ${item.company_name}`}
                        onClick={() => void handleRemoveWatchlist(item.slug)}
                        className="rounded-lg p-1.5 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}

            <div className="flex flex-wrap gap-1.5 border-t border-[var(--border)] pt-3">
              {allIpos
                .filter((i) => !watchedSlugs.has(i.slug))
                .slice(0, 6)
                .map((ipo) => (
                  <button
                    key={ipo.slug}
                    type="button"
                    onClick={() => void handleAddWatchlist(ipo.slug)}
                    className="inline-flex min-h-[34px] items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 text-xs text-[var(--text-secondary)] hover:border-[var(--accent)]"
                  >
                    <Plus className="h-3 w-3" aria-hidden="true" />
                    {ipo.company_name.replace(" Limited", "")}
                  </button>
                ))}
            </div>
          </section>

          {/* Alerts */}
          <section className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4">
            <h2 className="flex items-center gap-2 text-base font-semibold">
              <Bell className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
              Alerts ({alerts.length})
            </h2>

            <form onSubmit={handleCreateAlert} className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <select
                value={alertIpoSlug}
                onChange={(e) => setAlertIpoSlug(e.target.value)}
                className="min-h-[42px] rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs"
              >
                {allIpos.map((i) => (
                  <option key={i.slug} value={i.slug}>
                    {i.company_name.replace(" Limited", "")}
                  </option>
                ))}
              </select>
              <select
                value={alertType}
                onChange={(e) => setAlertType(e.target.value as AlertType)}
                className="min-h-[42px] rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs"
              >
                {(Object.keys(ALERT_LABELS) as AlertType[]).map((key) => (
                  <option key={key} value={key}>
                    {ALERT_LABELS[key]}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                className="min-h-[42px] rounded-xl bg-[var(--accent)] px-4 text-xs font-semibold text-white dark:text-slate-950"
              >
                Add Alert
              </button>
            </form>

            {alerts.length > 0 && (
              <ul className="space-y-2">
                {alerts.map((al) => (
                  <li
                    key={al.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[var(--card-subtle)] px-3 py-2 text-xs"
                  >
                    <div>
                      <p className="font-medium">{al.company_name}</p>
                      <p className="text-[11px] text-[var(--text-muted)]">
                        {ALERT_LABELS[al.alert_type]}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          if (!token) return;
                          await toggleAlert(token, al.id, !al.is_enabled);
                          setAlerts(await fetchAlerts(token));
                        }}
                        className="rounded-lg border border-[var(--border)] bg-[var(--card)] px-2.5 py-1 text-[11px] font-medium"
                      >
                        {al.is_enabled ? "On" : "Paused"}
                      </button>
                      <button
                        type="button"
                        aria-label="Delete alert"
                        onClick={async () => {
                          if (!token) return;
                          await deleteAlert(token, al.id);
                          setAlerts(await fetchAlerts(token));
                        }}
                        className="rounded-lg p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}

      <AllotmentHelperCard />
    </div>
  );
}

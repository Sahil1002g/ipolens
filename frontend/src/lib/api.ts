import type {
  AlertRead,
  AlertType,
  AnchorBookResponse,
  AuthTokenResponse,
  CompareResponse,
  FinancialsResponse,
  GMPHistoryResponse,
  GlossaryTermRead,
  IPODetail,
  IPOListResponse,
  IPOStatus,
  PastIPOsResponse,
  PromotersResponse,
  RegistrarLink,
  RisksResponse,
  SubscriptionHistoryResponse,
  UserRead,
  ValuationResponse,
  WatchlistItemRead,
} from "./types";

const API_BASE = (
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000"
).replace(/\/$/, "");

async function requestJson<T>(path: string, init?: RequestInit, token?: string | null): Promise<T> {
  const headers: Record<string, string> = {
    Accept: "application/json",
    ...(init?.body ? { "Content-Type": "application/json" } : {}),
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: { ...headers, ...(init?.headers as Record<string, string> | undefined) },
    cache: "no-store",
  });
  if (!res.ok) {
    let detail = `API request failed (${res.status})`;
    try {
      const errJson = await res.json();
      if (errJson?.detail) detail = String(errJson.detail);
    } catch {
      // ignore non-JSON errors
    }
    throw new Error(detail);
  }
  return res.json() as Promise<T>;
}

export function fetchIpos(status?: IPOStatus, q?: string): Promise<IPOListResponse> {
  const params = new URLSearchParams();
  if (status) params.set("status", status);
  if (q && q.trim()) params.set("q", q.trim());
  const qs = params.toString();
  return requestJson<IPOListResponse>(`/v1/ipos${qs ? `?${qs}` : ""}`);
}

export function fetchIpoDetail(idOrSlug: string): Promise<IPODetail> {
  return requestJson<IPODetail>(`/v1/ipos/${encodeURIComponent(idOrSlug)}`);
}

export function fetchIpoSubscription(idOrSlug: string): Promise<SubscriptionHistoryResponse> {
  return requestJson<SubscriptionHistoryResponse>(
    `/v1/ipos/${encodeURIComponent(idOrSlug)}/subscription`
  );
}

export function fetchIpoAnchors(idOrSlug: string): Promise<AnchorBookResponse> {
  return requestJson<AnchorBookResponse>(
    `/v1/ipos/${encodeURIComponent(idOrSlug)}/anchors`
  );
}

export function fetchIpoGmpHistory(idOrSlug: string): Promise<GMPHistoryResponse> {
  return requestJson<GMPHistoryResponse>(
    `/v1/ipos/${encodeURIComponent(idOrSlug)}/gmp-history`
  );
}

export function fetchIpoFinancials(idOrSlug: string): Promise<FinancialsResponse> {
  return requestJson<FinancialsResponse>(
    `/v1/ipos/${encodeURIComponent(idOrSlug)}/financials`
  );
}

export function fetchIpoValuation(idOrSlug: string): Promise<ValuationResponse> {
  return requestJson<ValuationResponse>(
    `/v1/ipos/${encodeURIComponent(idOrSlug)}/valuation`
  );
}

export function fetchIpoPromoters(idOrSlug: string): Promise<PromotersResponse> {
  return requestJson<PromotersResponse>(
    `/v1/ipos/${encodeURIComponent(idOrSlug)}/promoters`
  );
}

export function fetchIpoRisks(idOrSlug: string): Promise<RisksResponse> {
  return requestJson<RisksResponse>(
    `/v1/ipos/${encodeURIComponent(idOrSlug)}/risks`
  );
}

export function fetchCompare(ids: string[]): Promise<CompareResponse> {
  return requestJson<CompareResponse>(
    `/v1/compare?ids=${encodeURIComponent(ids.join(","))}`
  );
}

export function fetchPastIpos(): Promise<PastIPOsResponse> {
  return requestJson<PastIPOsResponse>("/v1/past-ipos");
}

export function fetchGlossary(q?: string): Promise<GlossaryTermRead[]> {
  const qs = q && q.trim() ? `?q=${encodeURIComponent(q.trim())}` : "";
  return requestJson<GlossaryTermRead[]>(`/v1/glossary${qs}`);
}

export function fetchRegistrars(): Promise<{ items: RegistrarLink[] }> {
  return requestJson<{ items: RegistrarLink[] }>("/v1/registrars");
}

export function authRegister(payload: {
  email: string;
  password: string;
  display_name?: string;
}): Promise<AuthTokenResponse> {
  return requestJson<AuthTokenResponse>("/v1/auth/register", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function authLogin(payload: {
  email: string;
  password: string;
}): Promise<AuthTokenResponse> {
  return requestJson<AuthTokenResponse>("/v1/auth/login", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function authMe(token: string): Promise<UserRead> {
  return requestJson<UserRead>("/v1/auth/me", undefined, token);
}

export function fetchWatchlist(token: string): Promise<WatchlistItemRead[]> {
  return requestJson<WatchlistItemRead[]>("/v1/watchlist", undefined, token);
}

export function addToWatchlist(token: string, ipoRef: string): Promise<unknown> {
  return requestJson(`/v1/watchlist/${encodeURIComponent(ipoRef)}`, { method: "POST" }, token);
}

export function removeFromWatchlist(token: string, ipoRef: string): Promise<unknown> {
  return requestJson(`/v1/watchlist/${encodeURIComponent(ipoRef)}`, { method: "DELETE" }, token);
}

export function fetchAlerts(token: string): Promise<AlertRead[]> {
  return requestJson<AlertRead[]>("/v1/alerts", undefined, token);
}

export function createAlert(
  token: string,
  payload: { ipo_id: string; alert_type: AlertType; threshold_value?: number | null }
): Promise<AlertRead> {
  return requestJson<AlertRead>(
    "/v1/alerts",
    { method: "POST", body: JSON.stringify(payload) },
    token
  );
}

export function toggleAlert(
  token: string,
  alertId: string,
  isEnabled: boolean
): Promise<unknown> {
  return requestJson(
    `/v1/alerts/${encodeURIComponent(alertId)}`,
    { method: "PATCH", body: JSON.stringify({ is_enabled: isEnabled }) },
    token
  );
}

export function deleteAlert(token: string, alertId: string): Promise<unknown> {
  return requestJson(`/v1/alerts/${encodeURIComponent(alertId)}`, { method: "DELETE" }, token);
}

export function triggerLiveSync(maxDetails = 10): Promise<Record<string, unknown>> {
  return requestJson<Record<string, unknown>>(
    `/v1/sync/live?max_details=${maxDetails}&clear_sample=true`,
    { method: "POST" }
  );
}

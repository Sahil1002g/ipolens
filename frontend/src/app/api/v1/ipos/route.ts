import { NextResponse } from "next/server";
import { cache } from "@/server/cache";
import { serverConfig } from "@/server/config";
import { ensureDbReady, toBool, toDateOnly, toJsonArray, toNum } from "@/server/db";
import { REQUIRED_DISCLAIMER } from "@/server/services/descriptive";
import { buildSubscriptionSummary, latestProvenance } from "@/server/services/queries";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const statusFilter = searchParams.get("status")?.trim().toLowerCase() || null;
  const search = searchParams.get("q")?.trim().toLowerCase() || "";
  const cacheKey = `api:ipos:list:${statusFilter || "all"}:${search}`;
  const cached = cache.getJson(cacheKey);
  if (cached) return NextResponse.json(cached);

  const client = await ensureDbReady();
  const params: unknown[] = [];
  let where = "";
  if (statusFilter && ["open", "upcoming", "closed", "listed"].includes(statusFilter)) {
    params.push(statusFilter);
    where = "WHERE i.status = $1";
  }

  const rows = await client.query(
    `SELECT i.*, c.name AS company_name, c.sector,
            t.price_band_low, t.price_band_high, t.lot_size, t.min_investment_retail, t.total_issue_size_cr
     FROM ipo i
     JOIN company c ON c.id = i.company_id
     LEFT JOIN issue_terms t ON t.ipo_id = i.id
     ${where}
     ORDER BY i.open_date DESC, i.slug ASC`,
    params
  );

  const items: Record<string, unknown>[] = [];
  for (const r of rows) {
    if (search) {
      const hay = [r.company_name, r.sector, r.nse_symbol, r.bse_scrip_code]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      if (!hay.includes(search)) continue;
    }
    const sub = await buildSubscriptionSummary(client, String(r.id));
    const provs = await latestProvenance(client, String(r.id));
    const calProv = (provs.find((p) => p.field === "calendar_dates") ?? provs[0]) as
      | Record<string, unknown>
      | undefined;
    items.push({
      id: String(r.id),
      slug: String(r.slug),
      company_name: String(r.company_name),
      sector: r.sector ? String(r.sector) : null,
      status: String(r.status),
      board_type: String(r.board_type),
      issue_type: String(r.issue_type),
      nse_symbol: r.nse_symbol ? String(r.nse_symbol) : null,
      bse_scrip_code: r.bse_scrip_code ? String(r.bse_scrip_code) : null,
      exchanges: toJsonArray<string>(r.exchanges).length
        ? toJsonArray<string>(r.exchanges)
        : ["NSE", "BSE"],
      open_date: toDateOnly(r.open_date),
      close_date: toDateOnly(r.close_date),
      listing_date: toDateOnly(r.listing_date),
      price_band_low: toNum(r.price_band_low),
      price_band_high: toNum(r.price_band_high),
      lot_size: toNum(r.lot_size),
      min_investment_retail: toNum(r.min_investment_retail),
      total_issue_size_cr: toNum(r.total_issue_size_cr),
      subscription_summary: sub.categories.length > 0 ? sub : null,
      is_sample_data: toBool(r.is_sample_data),
      source: calProv?.source ?? null,
      source_url: calProv?.source_url ?? null,
      as_of: calProv?.as_of ?? null,
    });
  }

  const payload = {
    items,
    total: items.length,
    status_filter: statusFilter,
    disclaimer: REQUIRED_DISCLAIMER,
  };
  cache.setJson(cacheKey, payload, serverConfig.cacheTtlDetailSeconds);
  return NextResponse.json(payload);
}

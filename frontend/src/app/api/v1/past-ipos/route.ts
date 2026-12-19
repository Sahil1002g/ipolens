import { NextResponse } from "next/server";
import { ensureDbReady, toDateOnly, toIso, toNum } from "@/server/db";
import { REQUIRED_DISCLAIMER } from "@/server/services/descriptive";
import { computeMedian } from "@/server/services/parseUtils";
import { buildSubscriptionSummary } from "@/server/services/queries";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const client = await ensureDbReady();
  const rows = await client.query(
    `SELECT lr.*, i.slug, c.name AS company_name, c.sector, t.total_issue_size_cr
     FROM listing_result lr
     JOIN ipo i ON i.id = lr.ipo_id
     JOIN company c ON c.id = i.company_id
     LEFT JOIN issue_terms t ON t.ipo_id = i.id
     ORDER BY lr.listing_date DESC`
  );
  const items: Record<string, unknown>[] = [];
  const diffs: number[] = [];
  for (const r of rows) {
    const sub = await buildSubscriptionSummary(client, String(r.ipo_id));
    const d = toNum(r.listing_diff_pct);
    if (d !== null) diffs.push(d);
    items.push({
      ipo_id: String(r.ipo_id),
      slug: String(r.slug),
      company_name: String(r.company_name),
      sector: r.sector ? String(r.sector) : null,
      exchange: String(r.exchange),
      listing_date: toDateOnly(r.listing_date),
      total_issue_size_cr: toNum(r.total_issue_size_cr),
      issue_price: toNum(r.issue_price),
      listing_open_price: toNum(r.listing_open_price),
      day_one_close_price: toNum(r.day_one_close_price),
      listing_diff_pct: d,
      day_one_close_diff_pct: toNum(r.day_one_close_diff_pct),
      total_subscription_times: sub.total_times,
      source: String(r.source),
      source_url: r.source_url ? String(r.source_url) : null,
      as_of: toIso(r.as_of),
    });
  }
  const med = computeMedian(diffs);
  const summaryText =
    med !== null
      ? `Showing ${items.length} past listed IPOs. Median listing-open change relative to issue price was ${med >= 0 ? "+" : ""}${med.toFixed(1)}%.`
      : `Showing ${items.length} past listed IPOs.`;
  return NextResponse.json({
    items,
    total: items.length,
    median_listing_diff_pct: med,
    summary_text: summaryText,
    disclaimer: REQUIRED_DISCLAIMER,
  });
}

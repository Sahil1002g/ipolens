import { NextResponse } from "next/server";
import { ensureDbReady, toIso, toNum } from "@/server/db";
import { describeSubscriptionSummary } from "@/server/services/descriptive";
import { buildSubscriptionSummary, findIpo, latestProvenance } from "@/server/services/queries";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const client = await ensureDbReady();
  const ipo = await findIpo(client, id);
  if (!ipo) return NextResponse.json({ detail: "IPO not found" }, { status: 404 });
  const ipoId = String(ipo.id);
  const latest = await buildSubscriptionSummary(client, ipoId);
  const rows = await client.query(
    "SELECT * FROM subscription_snapshot WHERE ipo_id = $1 ORDER BY timestamp ASC, category ASC",
    [ipoId]
  );
  const catTimes = Object.fromEntries(latest.categories.map((c) => [c.category, c.times]));
  return NextResponse.json({
    ipo_id: ipoId,
    slug: String(ipo.slug),
    summary_text: describeSubscriptionSummary({
      totalTimes: latest.total_times,
      categoryTimes: catTimes,
      source: latest.source,
    }),
    latest,
    history: rows.map((r) => ({
      category: String(r.category),
      times: toNum(r.times) ?? 0,
      shares_offered: toNum(r.shares_offered),
      shares_bid: toNum(r.shares_bid),
      applications: toNum(r.applications),
      timestamp: toIso(r.timestamp),
      bidding_day: toNum(r.bidding_day),
      source: String(r.source),
      source_url: r.source_url ? String(r.source_url) : null,
    })),
    provenance: (await latestProvenance(client, ipoId)).filter((p) => p.field === "subscription"),
  });
}

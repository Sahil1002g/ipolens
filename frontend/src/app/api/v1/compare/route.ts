import { NextResponse } from "next/server";
import { ensureDbReady, toDateOnly, toNum } from "@/server/db";
import { REQUIRED_DISCLAIMER } from "@/server/services/descriptive";
import { buildSubscriptionSummary, findIpo } from "@/server/services/queries";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const rawIds = new URL(req.url).searchParams.get("ids") || "";
  const refs = rawIds
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (refs.length === 0) {
    return NextResponse.json({ detail: "Provide at least one IPO id or slug" }, { status: 400 });
  }
  if (refs.length > 3) {
    return NextResponse.json({ detail: "Compare supports up to 3 IPOs at a time" }, { status: 400 });
  }

  const client = await ensureDbReady();
  const items: Record<string, unknown>[] = [];
  const seen = new Set<string>();
  for (const ref of refs) {
    const ipo = await findIpo(client, ref);
    if (!ipo) return NextResponse.json({ detail: `IPO not found: ${ref}` }, { status: 404 });
    const ipoId = String(ipo.id);
    if (seen.has(ipoId)) continue;
    seen.add(ipoId);

    const total = toNum(ipo.total_issue_size_cr);
    const fresh = toNum(ipo.fresh_issue_size_cr);
    const freshPct =
      total && total > 0 && fresh !== null ? Math.round((fresh / total) * 1000) / 10 : null;
    const fin = await client.queryOne(
      "SELECT * FROM financials_yearly WHERE company_id = $1 ORDER BY fiscal_year DESC LIMIT 1",
      [String(ipo.company_id)]
    );
    const val = await client.queryOne(
      "SELECT * FROM peer_valuation WHERE ipo_id = $1 AND is_subject_company = $2 LIMIT 1",
      [ipoId, true]
    );
    const holds = await client.query("SELECT post_issue_pct FROM promoter_holding WHERE ipo_id = $1", [
      ipoId,
    ]);
    const lits = await client.query("SELECT case_count FROM litigation_item WHERE ipo_id = $1", [
      ipoId,
    ]);
    const sub = await buildSubscriptionSummary(client, ipoId);

    items.push({
      id: ipoId,
      slug: String(ipo.slug),
      company_name: String(ipo.company_name),
      sector: ipo.sector ? String(ipo.sector) : null,
      status: String(ipo.status),
      open_date: toDateOnly(ipo.open_date),
      close_date: toDateOnly(ipo.close_date),
      price_band_high: toNum(ipo.price_band_high),
      lot_size: toNum(ipo.lot_size),
      min_investment_retail: toNum(ipo.min_investment_retail),
      total_issue_size_cr: total,
      fresh_issue_pct: freshPct,
      ofs_pct: freshPct !== null ? Math.round((100 - freshPct) * 10) / 10 : null,
      latest_fy: fin?.fiscal_year ? String(fin.fiscal_year) : null,
      latest_revenue_cr: toNum(fin?.revenue_cr),
      latest_pat_cr: toNum(fin?.pat_cr),
      latest_roe_pct: toNum(fin?.roe_pct),
      latest_debt_cr: toNum(fin?.total_debt_cr),
      pe_ratio: toNum(val?.pe_ratio),
      ps_ratio: toNum(val?.ps_ratio),
      ev_ebitda: toNum(val?.ev_ebitda),
      total_subscription_times: sub.total_times,
      promoter_post_pct:
        holds.length > 0
          ? Math.round(holds.reduce((a, h) => a + (toNum(h.post_issue_pct) ?? 0), 0) * 10) / 10
          : null,
      litigation_cases: lits.reduce((a, l) => a + (toNum(l.case_count) ?? 0), 0),
    });
  }
  return NextResponse.json({ items, count: items.length, disclaimer: REQUIRED_DISCLAIMER });
}

import { NextResponse } from "next/server";
import { serverConfig } from "@/server/config";
import { ensureDbReady, toIso, toNum } from "@/server/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const client = await ensureDbReady();
  const rows = await client.query("SELECT * FROM source_health ORDER BY provider ASC");
  return NextResponse.json({
    enabled_scrapers: [...serverConfig.enabledScrapers].sort(),
    calendar_priority: serverConfig.calendarPriority,
    subscription_priority: serverConfig.subscriptionPriority,
    anchor_priority: serverConfig.anchorPriority,
    gmp_priority: serverConfig.gmpPriority,
    health: rows.map((r) => ({
      provider: String(r.provider),
      data_type: String(r.data_type),
      enabled: serverConfig.enabledScrapers.has(String(r.provider)),
      consecutive_failures: toNum(r.consecutive_failures) ?? 0,
      last_success_at: toIso(r.last_success_at),
      last_failure_at: toIso(r.last_failure_at),
      last_error: r.last_error ? String(r.last_error) : null,
      alert_sent_at: toIso(r.alert_sent_at),
    })),
  });
}

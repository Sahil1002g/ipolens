import { NextResponse } from "next/server";
import { ensureDbReady } from "@/server/db";
import { syncLiveData } from "@/server/services/liveSync";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(req: Request) {
  const { searchParams } = new URL(req.url);
  const maxDetails = Math.min(
    30,
    Math.max(1, Number.parseInt(searchParams.get("max_details") || "12", 10) || 12)
  );
  const clearSample = searchParams.get("clear_sample") !== "false";
  try {
    const client = await ensureDbReady();
    const summary = await syncLiveData(client, { maxDetails, clearSample });
    return NextResponse.json(summary);
  } catch (err) {
    return NextResponse.json(
      { detail: `Live sync failed: ${err instanceof Error ? err.message : String(err)}` },
      { status: 502 }
    );
  }
}

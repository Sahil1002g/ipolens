import { NextResponse } from "next/server";
import { ensureDbReady } from "@/server/db";
import { queryIpoPromoters } from "@/server/services/queries";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_req: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const data = await queryIpoPromoters(await ensureDbReady(), id);
  if (!data) return NextResponse.json({ detail: "IPO not found" }, { status: 404 });
  return NextResponse.json(data);
}

import { NextResponse } from "next/server";
import { ensureDbReady } from "@/server/db";
import { queryIpoGmpHistory } from "@/server/services/queries";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_req: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const data = await queryIpoGmpHistory(await ensureDbReady(), id);
  if (!data) return NextResponse.json({ detail: "IPO not found" }, { status: 404 });
  return NextResponse.json(data);
}

import { NextResponse } from "next/server";
import { z } from "zod";
import { cache } from "@/server/cache";
import { ensureDbReady } from "@/server/db";
import { assertNeutralCopy } from "@/server/services/bannedWords";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PATCH(req: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const schema = z.object({
    review_status: z.enum(["pending", "approved", "rejected"]),
    summary: z.string().optional(),
  });
  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ detail: "Invalid review payload" }, { status: 422 });
  }
  const client = await ensureDbReady();
  const existing = await client.queryOne<{ id: string; summary: string }>(
    "SELECT id, summary FROM risk_factor WHERE id = $1",
    [id]
  );
  if (!existing) {
    return NextResponse.json({ detail: "Risk factor not found" }, { status: 404 });
  }

  const nextSummary = parsed.data.summary?.trim() ?? existing.summary;
  if (parsed.data.review_status === "approved") {
    try {
      assertNeutralCopy(nextSummary, "risk_factor.summary");
    } catch (err) {
      return NextResponse.json(
        { detail: err instanceof Error ? err.message : String(err) },
        { status: 422 }
      );
    }
  }

  await client.execute("UPDATE risk_factor SET summary = $1, review_status = $2 WHERE id = $3", [
    nextSummary,
    parsed.data.review_status,
    id,
  ]);
  cache.deletePrefix("api:ipos:");
  return NextResponse.json({ id, review_status: parsed.data.review_status, summary: nextSummary });
}

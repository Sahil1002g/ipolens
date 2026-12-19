import { NextResponse } from "next/server";
import { cache } from "@/server/cache";
import { serverConfig } from "@/server/config";
import { ensureDbReady } from "@/server/db";
import { queryIpoDetail } from "@/server/services/queries";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const cacheKey = `api:ipos:detail:${id}`;
  const cached = cache.getJson(cacheKey);
  if (cached) return NextResponse.json(cached);

  const client = await ensureDbReady();
  const detail = await queryIpoDetail(client, id);
  if (!detail) return NextResponse.json({ detail: "IPO not found" }, { status: 404 });
  cache.setJson(cacheKey, detail, serverConfig.cacheTtlDetailSeconds);
  return NextResponse.json(detail);
}

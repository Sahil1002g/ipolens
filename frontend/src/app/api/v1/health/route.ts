import { NextResponse } from "next/server";
import { serverConfig } from "@/server/config";
import { ensureDbReady, nowIso } from "@/server/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const client = await ensureDbReady();
  const dbOk = await client.ping();
  return NextResponse.json({
    status: dbOk ? "ok" : "degraded",
    database: dbOk ? "ok" : "error",
    database_engine: client.isPostgres ? "postgresql" : "sqlite",
    runtime: "nextjs-app-router",
    environment: serverConfig.environment,
    timestamp: nowIso(),
  });
}

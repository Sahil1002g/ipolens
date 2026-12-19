import { NextResponse } from "next/server";
import { ensureDbReady } from "@/server/db";
import { authenticateRequest } from "@/server/services/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const client = await ensureDbReady();
  const auth = await authenticateRequest(client, req);
  if ("error" in auth) return auth.error;
  return NextResponse.json(auth.user);
}

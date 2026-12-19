import { NextResponse } from "next/server";
import { ensureDbReady, newId, nowIso } from "@/server/db";
import { authenticateRequest } from "@/server/services/auth";
import { findIpo } from "@/server/services/queries";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(
  req: Request,
  context: { params: Promise<{ ipoRef: string }> }
) {
  const client = await ensureDbReady();
  const auth = await authenticateRequest(client, req);
  if ("error" in auth) return auth.error;

  const { ipoRef } = await context.params;
  const ipo = await findIpo(client, ipoRef);
  if (!ipo) return NextResponse.json({ detail: "IPO not found" }, { status: 404 });

  const ex = await client.queryOne<{ id: string }>(
    "SELECT id FROM watchlist WHERE user_id = $1 AND ipo_id = $2",
    [auth.user.id, String(ipo.id)]
  );
  const id = ex?.id ?? newId();
  if (!ex) {
    await client.execute(
      "INSERT INTO watchlist (id, user_id, ipo_id, created_at) VALUES ($1, $2, $3, $4)",
      [id, auth.user.id, String(ipo.id), nowIso()]
    );
  }
  return NextResponse.json({ id, ipo_id: String(ipo.id), slug: String(ipo.slug) }, { status: 201 });
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ ipoRef: string }> }
) {
  const client = await ensureDbReady();
  const auth = await authenticateRequest(client, req);
  if ("error" in auth) return auth.error;

  const { ipoRef } = await context.params;
  const ipo = await findIpo(client, ipoRef);
  if (!ipo) return NextResponse.json({ detail: "IPO not found" }, { status: 404 });
  await client.execute("DELETE FROM watchlist WHERE user_id = $1 AND ipo_id = $2", [
    auth.user.id,
    String(ipo.id),
  ]);
  return NextResponse.json({ removed: true, ipo_id: String(ipo.id) });
}

import { NextResponse } from "next/server";
import { z } from "zod";
import { ensureDbReady, toBool } from "@/server/db";
import { authenticateRequest } from "@/server/services/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PATCH(req: Request, context: { params: Promise<{ id: string }> }) {
  const client = await ensureDbReady();
  const auth = await authenticateRequest(client, req);
  if ("error" in auth) return auth.error;

  const { id } = await context.params;
  const schema = z.object({
    is_enabled: z.boolean().optional(),
    threshold_value: z.number().nullable().optional(),
  });
  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ detail: "Invalid alert update" }, { status: 422 });
  }
  const ex = await client.queryOne<{ id: string; is_enabled: boolean | number }>(
    "SELECT id, is_enabled FROM alert WHERE id = $1 AND user_id = $2",
    [id, auth.user.id]
  );
  if (!ex) return NextResponse.json({ detail: "Alert not found" }, { status: 404 });

  const nextEnabled = parsed.data.is_enabled ?? toBool(ex.is_enabled);
  await client.execute("UPDATE alert SET is_enabled = $1 WHERE id = $2", [nextEnabled, id]);
  return NextResponse.json({ id, is_enabled: nextEnabled });
}

export async function DELETE(req: Request, context: { params: Promise<{ id: string }> }) {
  const client = await ensureDbReady();
  const auth = await authenticateRequest(client, req);
  if ("error" in auth) return auth.error;

  const { id } = await context.params;
  await client.execute("DELETE FROM alert WHERE id = $1 AND user_id = $2", [id, auth.user.id]);
  return NextResponse.json({ deleted: true, id });
}

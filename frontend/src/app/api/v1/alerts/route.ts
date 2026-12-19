import { NextResponse } from "next/server";
import { z } from "zod";
import { ensureDbReady, newId, nowIso, toBool, toIso, toNum } from "@/server/db";
import { authenticateRequest } from "@/server/services/auth";
import { findIpo } from "@/server/services/queries";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const client = await ensureDbReady();
  const auth = await authenticateRequest(client, req);
  if ("error" in auth) return auth.error;

  const rows = await client.query(
    `SELECT a.*, i.slug AS ipo_slug, c.name AS company_name
     FROM alert a
     JOIN ipo i ON i.id = a.ipo_id
     JOIN company c ON c.id = i.company_id
     WHERE a.user_id = $1
     ORDER BY a.created_at DESC`,
    [auth.user.id]
  );
  return NextResponse.json(
    rows.map((r) => ({
      id: String(r.id),
      ipo_id: String(r.ipo_id),
      ipo_slug: String(r.ipo_slug),
      company_name: String(r.company_name),
      alert_type: String(r.alert_type),
      threshold_value: toNum(r.threshold_value),
      is_enabled: toBool(r.is_enabled),
      last_triggered_at: toIso(r.last_triggered_at),
      created_at: toIso(r.created_at),
    }))
  );
}

export async function POST(req: Request) {
  const client = await ensureDbReady();
  const auth = await authenticateRequest(client, req);
  if ("error" in auth) return auth.error;

  const schema = z.object({
    ipo_id: z.string(),
    alert_type: z.enum(["opening", "closing", "subscription_milestone", "allotment", "listing"]),
    threshold_value: z.number().nullable().optional(),
  });
  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ detail: "Invalid alert payload" }, { status: 422 });
  }
  const ipo = await findIpo(client, parsed.data.ipo_id);
  if (!ipo) return NextResponse.json({ detail: "IPO not found" }, { status: 404 });

  const id = newId();
  const createdAt = nowIso();
  await client.execute(
    `INSERT INTO alert (id, user_id, ipo_id, alert_type, threshold_value, is_enabled, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [
      id,
      auth.user.id,
      String(ipo.id),
      parsed.data.alert_type,
      parsed.data.threshold_value ?? null,
      true,
      createdAt,
    ]
  );
  return NextResponse.json(
    {
      id,
      ipo_id: String(ipo.id),
      ipo_slug: String(ipo.slug),
      company_name: String(ipo.company_name),
      alert_type: parsed.data.alert_type,
      threshold_value: parsed.data.threshold_value ?? null,
      is_enabled: true,
      last_triggered_at: null,
      created_at: createdAt,
    },
    { status: 201 }
  );
}

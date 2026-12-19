import { NextResponse } from "next/server";
import { ensureDbReady, toDateOnly, toIso } from "@/server/db";
import { authenticateRequest } from "@/server/services/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const client = await ensureDbReady();
  const auth = await authenticateRequest(client, req);
  if ("error" in auth) return auth.error;

  const rows = await client.query(
    `SELECT w.id, w.ipo_id, w.created_at, i.slug, i.status, i.open_date, i.close_date, i.listing_date,
            c.name AS company_name, c.sector
     FROM watchlist w
     JOIN ipo i ON i.id = w.ipo_id
     JOIN company c ON c.id = i.company_id
     WHERE w.user_id = $1
     ORDER BY w.created_at DESC`,
    [auth.user.id]
  );
  return NextResponse.json(
    rows.map((r) => ({
      id: String(r.id),
      ipo_id: String(r.ipo_id),
      slug: String(r.slug),
      company_name: String(r.company_name),
      status: String(r.status),
      sector: r.sector ? String(r.sector) : null,
      open_date: toDateOnly(r.open_date),
      close_date: toDateOnly(r.close_date),
      listing_date: toDateOnly(r.listing_date),
      created_at: toIso(r.created_at),
    }))
  );
}

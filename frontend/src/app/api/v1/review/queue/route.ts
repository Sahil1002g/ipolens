import { NextResponse } from "next/server";
import { ensureDbReady, toIso, toNum } from "@/server/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const client = await ensureDbReady();
  const rows = await client.query(
    `SELECT rf.*, i.slug AS ipo_slug, c.name AS company_name
     FROM risk_factor rf
     JOIN ipo i ON i.id = rf.ipo_id
     JOIN company c ON c.id = i.company_id
     WHERE rf.review_status = 'pending'
     ORDER BY rf.created_at DESC`
  );
  return NextResponse.json({
    pending_risks: rows.map((r) => ({
      id: String(r.id),
      ipo_id: String(r.ipo_id),
      ipo_slug: String(r.ipo_slug),
      company_name: String(r.company_name),
      category: String(r.category),
      title: r.title ? String(r.title) : null,
      summary: String(r.summary),
      pdf_page: toNum(r.pdf_page),
      review_status: String(r.review_status),
      created_at: toIso(r.created_at),
    })),
    pending_count: rows.length,
    as_of: new Date().toISOString().slice(0, 10),
  });
}

import { NextResponse } from "next/server";
import { ensureDbReady } from "@/server/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const q = (new URL(req.url).searchParams.get("q") || "").trim().toLowerCase();
  const client = await ensureDbReady();
  const rows = await client.query("SELECT * FROM glossary_term ORDER BY term_en ASC");
  return NextResponse.json(
    rows
      .filter((r) => {
        if (!q) return true;
        return (
          String(r.term_en).toLowerCase().includes(q) ||
          String(r.term_hi || "").toLowerCase().includes(q) ||
          String(r.short_definition_en).toLowerCase().includes(q)
        );
      })
      .map((r) => ({
        id: String(r.id),
        slug: String(r.slug),
        term_en: String(r.term_en),
        term_hi: r.term_hi ? String(r.term_hi) : null,
        short_definition_en: String(r.short_definition_en),
        short_definition_hi: r.short_definition_hi ? String(r.short_definition_hi) : null,
        example_en: r.example_en ? String(r.example_en) : null,
        example_hi: r.example_hi ? String(r.example_hi) : null,
      }))
  );
}

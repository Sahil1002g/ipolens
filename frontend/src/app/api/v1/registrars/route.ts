import { NextResponse } from "next/server";
import { REGISTRAR_LINKS } from "@/server/data/glossary";
import { REQUIRED_DISCLAIMER } from "@/server/services/descriptive";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({
    items: REGISTRAR_LINKS,
    disclaimer: REQUIRED_DISCLAIMER,
  });
}

import { NextResponse } from "next/server";
import { z } from "zod";
import { ensureDbReady } from "@/server/db";
import { createAccessToken, verifyPassword } from "@/server/services/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const schema = z.object({ email: z.string(), password: z.string() });
  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ detail: "Invalid login payload" }, { status: 422 });
  }
  const client = await ensureDbReady();
  const email = parsed.data.email.trim().toLowerCase();
  const row = await client.queryOne<{
    id: string;
    email: string;
    hashed_password: string;
    display_name: string | null;
    locale: string;
  }>("SELECT id, email, hashed_password, display_name, locale FROM app_user WHERE email = $1", [
    email,
  ]);
  if (!row || !verifyPassword(parsed.data.password, row.hashed_password)) {
    return NextResponse.json({ detail: "Invalid email or password" }, { status: 401 });
  }
  return NextResponse.json({
    access_token: createAccessToken(row.id, row.email),
    token_type: "bearer",
    user: {
      id: row.id,
      email: row.email,
      display_name: row.display_name,
      locale: row.locale,
    },
  });
}

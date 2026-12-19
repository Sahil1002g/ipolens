import { NextResponse } from "next/server";
import { z } from "zod";
import { ensureDbReady, newId, nowIso } from "@/server/db";
import { createAccessToken, hashPassword } from "@/server/services/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const schema = z.object({
    email: z.string().email().max(255),
    password: z.string().min(6).max(128),
    display_name: z.string().max(128).optional(),
    locale: z.enum(["en", "hi"]).optional(),
  });
  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ detail: parsed.error.issues[0]?.message ?? "Invalid payload" }, { status: 422 });
  }
  const client = await ensureDbReady();
  const email = parsed.data.email.trim().toLowerCase();
  const existing = await client.queryOne("SELECT id FROM app_user WHERE email = $1", [email]);
  if (existing) {
    return NextResponse.json({ detail: "Email is already registered" }, { status: 409 });
  }
  const id = newId();
  const locale = parsed.data.locale ?? "en";
  await client.execute(
    `INSERT INTO app_user (id, email, hashed_password, display_name, locale, is_active, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [
      id,
      email,
      hashPassword(parsed.data.password),
      parsed.data.display_name?.trim() || null,
      locale,
      true,
      nowIso(),
    ]
  );
  return NextResponse.json(
    {
      access_token: createAccessToken(id, email),
      token_type: "bearer",
      user: {
        id,
        email,
        display_name: parsed.data.display_name?.trim() || null,
        locale,
      },
    },
    { status: 201 }
  );
}

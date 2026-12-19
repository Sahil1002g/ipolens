import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { serverConfig } from "../config";
import type { DbClient } from "../db";

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16);
  const derived = crypto.scryptSync(password, salt, 32);
  return `scrypt$${salt.toString("base64")}$${derived.toString("base64")}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  try {
    const [scheme, saltB64, keyB64] = storedHash.split("$");
    if (scheme !== "scrypt" || !saltB64 || !keyB64) return false;
    const salt = Buffer.from(saltB64, "base64");
    const expected = Buffer.from(keyB64, "base64");
    const derived = crypto.scryptSync(password, salt, expected.length);
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export function createAccessToken(userId: string, email: string): string {
  const payload = {
    sub: userId,
    email,
    exp: Math.floor(Date.now() / 1000) + serverConfig.authTokenTtlSeconds,
  };
  const body = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto
    .createHmac("sha256", serverConfig.authSecretKey)
    .update(body)
    .digest("base64url");
  return `${body}.${sig}`;
}

export function decodeAccessToken(token: string): { sub: string; email: string } | null {
  try {
    const [body, sig] = token.split(".");
    if (!body || !sig) return null;
    const expected = crypto
      .createHmac("sha256", serverConfig.authSecretKey)
      .update(body)
      .digest("base64url");
    if (
      expected.length !== sig.length ||
      !crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(sig))
    ) {
      return null;
    }
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as {
      sub?: string;
      email?: string;
      exp?: number;
    };
    if (!payload.sub || !payload.email || !payload.exp) return null;
    if (payload.exp < Math.floor(Date.now() / 1000)) return null;
    return { sub: payload.sub, email: payload.email };
  } catch {
    return null;
  }
}

export interface AuthUser {
  id: string;
  email: string;
  display_name: string | null;
  locale: string;
}

export async function authenticateRequest(
  client: DbClient,
  req: Request
): Promise<{ user: AuthUser } | { error: NextResponse }> {
  const header = req.headers.get("authorization");
  if (!header || !header.startsWith("Bearer ")) {
    return { error: NextResponse.json({ detail: "Authentication required" }, { status: 401 }) };
  }
  const decoded = decodeAccessToken(header.slice(7).trim());
  if (!decoded) {
    return { error: NextResponse.json({ detail: "Invalid or expired token" }, { status: 401 }) };
  }
  const row = await client.queryOne<{
    id: string;
    email: string;
    display_name: string | null;
    locale: string;
    is_active: number | boolean;
  }>("SELECT id, email, display_name, locale, is_active FROM app_user WHERE id = $1", [
    decoded.sub,
  ]);
  if (!row || !(row.is_active === true || row.is_active === 1)) {
    return { error: NextResponse.json({ detail: "User not found" }, { status: 401 }) };
  }
  return {
    user: {
      id: row.id,
      email: row.email,
      display_name: row.display_name,
      locale: row.locale,
    },
  };
}

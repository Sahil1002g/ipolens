import dotenv from "dotenv";
import path from "node:path";

dotenv.config({ path: path.resolve(process.cwd(), ".env.local") });
dotenv.config({ path: path.resolve(process.cwd(), ".env") });
dotenv.config({ path: path.resolve(process.cwd(), "..", ".env") });

function boolFromEnv(val: string | undefined, fallback: boolean): boolean {
  if (val === undefined || val === "") return fallback;
  return ["1", "true", "yes", "on"].includes(val.toLowerCase());
}

function intFromEnv(val: string | undefined, fallback: number): number {
  if (!val) return fallback;
  const n = Number.parseInt(val, 10);
  return Number.isFinite(n) ? n : fallback;
}

function floatFromEnv(val: string | undefined, fallback: number): number {
  if (!val) return fallback;
  const n = Number.parseFloat(val);
  return Number.isFinite(n) ? n : fallback;
}

const rawDbUrl = process.env.DATABASE_URL?.trim() || "sqlite:./ipolens_node.db";

function detectPostgresSsl(url: string): boolean {
  if (process.env.DATABASE_SSL !== undefined && process.env.DATABASE_SSL !== "") {
    return boolFromEnv(process.env.DATABASE_SSL, false);
  }
  if (/sslmode=disable/i.test(url)) return false;
  if (/sslmode=require/i.test(url)) return true;
  if (/@(localhost|127\.0\.0\.1|postgres)[:/]/i.test(url)) return false;
  return /^postgres(ql)?:\/\//i.test(url);
}

export const serverConfig = {
  environment: process.env.ENVIRONMENT || process.env.NODE_ENV || "development",
  databaseUrl: rawDbUrl,
  databaseSsl: detectPostgresSsl(rawDbUrl),
  databaseSslRejectUnauthorized: boolFromEnv(process.env.DATABASE_SSL_REJECT_UNAUTHORIZED, false),
  isPostgres: /^postgres(ql)?:\/\//i.test(rawDbUrl),

  authSecretKey: process.env.AUTH_SECRET_KEY || "dev-insecure-change-me-in-production",
  authTokenTtlSeconds: intFromEnv(process.env.AUTH_TOKEN_TTL_SECONDS, 86400 * 7),

  scraperUserAgent:
    process.env.SCRAPER_USER_AGENT ||
    "IPOLensBot/0.1 (+https://ipolens.example/bot; informational data aggregator)",
  scraperRespectRobots: boolFromEnv(process.env.SCRAPER_RESPECT_ROBOTS, true),
  scraperMinIntervalMs: Math.round(
    floatFromEnv(process.env.SCRAPER_MIN_INTERVAL_SECONDS, 0.6) * 1000
  ),
  scraperTimeoutMs: Math.round(floatFromEnv(process.env.SCRAPER_TIMEOUT_SECONDS, 15.0) * 1000),

  enabledScrapers: new Set(
    (process.env.ENABLED_SCRAPERS || "zerodha_live,sebi_rhp,ipowatch_listed,nse,bse,third_party")
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean)
  ),
  calendarPriority: (
    process.env.CALENDAR_PROVIDER_PRIORITY || "zerodha_live,nse,bse,third_party"
  )
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean),
  subscriptionPriority: (
    process.env.SUBSCRIPTION_PROVIDER_PRIORITY || "zerodha_live,nse,bse"
  )
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean),
  anchorPriority: (process.env.ANCHOR_PROVIDER_PRIORITY || "nse,bse")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean),
  gmpPriority: (process.env.GMP_PROVIDER_PRIORITY || "third_party,scraper")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean),

  cacheTtlDetailSeconds: intFromEnv(process.env.CACHE_TTL_DETAIL_SECONDS, 120),
};

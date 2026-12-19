import dotenv from "dotenv";
import path from "node:path";

// Load backend/.env first, falling back to repo root .env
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

// Auto-detect SSL for hosted PostgreSQL (Neon, Supabase, Render, Railway, RDS, Aiven, etc.)
function detectPostgresSsl(url: string): boolean {
  if (process.env.DATABASE_SSL !== undefined && process.env.DATABASE_SSL !== "") {
    return boolFromEnv(process.env.DATABASE_SSL, false);
  }
  if (/sslmode=disable/i.test(url)) return false;
  if (/sslmode=require/i.test(url)) return true;
  if (/@(localhost|127\.0\.0\.1|postgres)[:/]/i.test(url)) return false;
  return /^postgres(ql)?:\/\//i.test(url);
}

export const config = {
  environment: process.env.ENVIRONMENT || process.env.NODE_ENV || "development",
  port: intFromEnv(process.env.PORT, 8000),
  host: process.env.HOST || "0.0.0.0",

  databaseUrl: rawDbUrl,
  databaseSsl: detectPostgresSsl(rawDbUrl),
  databaseSslRejectUnauthorized: boolFromEnv(process.env.DATABASE_SSL_REJECT_UNAUTHORIZED, false),
  isPostgres: /^postgres(ql)?:\/\//i.test(rawDbUrl),

  redisUrl: process.env.REDIS_URL?.trim() || "",
  corsOrigins: (process.env.CORS_ORIGINS || "http://localhost:3000,http://127.0.0.1:3000")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean),

  // Auth signing secret (set a strong random string in production .env!)
  authSecretKey: process.env.AUTH_SECRET_KEY || "dev-insecure-change-me-in-production",
  authTokenTtlSeconds: intFromEnv(process.env.AUTH_TOKEN_TTL_SECONDS, 86400 * 7),

  // Respectful scraping & HTTP client settings
  scraperUserAgent:
    process.env.SCRAPER_USER_AGENT ||
    "IPOLensBot/0.1 (+https://ipolens.example/bot; informational data aggregator)",
  scraperRespectRobots: boolFromEnv(process.env.SCRAPER_RESPECT_ROBOTS, true),
  scraperMinIntervalMs: Math.round(
    floatFromEnv(process.env.SCRAPER_MIN_INTERVAL_SECONDS, 0.6) * 1000
  ),
  scraperTimeoutMs: Math.round(floatFromEnv(process.env.SCRAPER_TIMEOUT_SECONDS, 15.0) * 1000),

  // Provider configuration
  enabledScrapers: new Set(
    (process.env.ENABLED_SCRAPERS || "zerodha_live,sebi_rhp,ipowatch_listed,nse,bse,third_party,fixture")
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean)
  ),
  calendarPriority: (
    process.env.CALENDAR_PROVIDER_PRIORITY || "zerodha_live,nse,bse,third_party,fixture"
  )
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean),
  subscriptionPriority: (
    process.env.SUBSCRIPTION_PROVIDER_PRIORITY || "zerodha_live,nse,bse,fixture"
  )
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean),
  anchorPriority: (process.env.ANCHOR_PROVIDER_PRIORITY || "nse,bse,fixture")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean),
  gmpPriority: (process.env.GMP_PROVIDER_PRIORITY || "third_party,scraper,fixture")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean),

  thirdPartyGmpApiUrl: process.env.THIRD_PARTY_GMP_API_URL || "",
  thirdPartyGmpApiKey: process.env.THIRD_PARTY_GMP_API_KEY || "",
  gmpScraperUrl: process.env.GMP_SCRAPER_URL || "",

  // Cache TTLs (seconds)
  cacheTtlDetailSeconds: intFromEnv(process.env.CACHE_TTL_DETAIL_SECONDS, 120),

  // Scheduled background jobs inside Node.js (set ENABLE_CRON=true on production host)
  enableCron: boolFromEnv(process.env.ENABLE_CRON, false),
  alertWebhookUrl: process.env.ALERT_WEBHOOK_URL || "",
  alertFailureThreshold: intFromEnv(process.env.ALERT_FAILURE_THRESHOLD, 3),
};

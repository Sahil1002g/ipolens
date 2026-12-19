import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import pg from "pg";
import { config } from "./config.js";

const { Pool } = pg;

export function newId(): string {
  return crypto.randomUUID();
}

export function nowIso(): string {
  return new Date().toISOString();
}

export interface DbRow {
  [key: string]: unknown;
}

export interface DbClient {
  isPostgres: boolean;
  query<T extends DbRow = DbRow>(sql: string, params?: unknown[]): Promise<T[]>;
  queryOne<T extends DbRow = DbRow>(sql: string, params?: unknown[]): Promise<T | null>;
  execute(sql: string, params?: unknown[]): Promise<void>;
  initSchema(): Promise<void>;
  ping(): Promise<boolean>;
  close(): Promise<void>;
}

/**
 * Converts PostgreSQL-style $1, $2 positional placeholders to SQLite ? placeholders
 * and normalizes simple JSON/boolean values for SQLite storage.
 */
function adaptSqlForSqlite(sql: string, params: unknown[]): { sql: string; params: unknown[] } {
  const orderedParams: unknown[] = [];
  const replaced = sql.replace(/\$(\d+)/g, (_m, idxStr: string) => {
    const idx = Number.parseInt(idxStr, 10) - 1;
    let val = params[idx];
    if (val === undefined) val = null;
    else if (typeof val === "boolean") val = val ? 1 : 0;
    else if (val instanceof Date) val = val.toISOString();
    else if (typeof val === "object" && val !== null) val = JSON.stringify(val);
    orderedParams.push(val);
    return "?";
  });
  return { sql: replaced, params: orderedParams };
}

function adaptParamsForPostgres(params: unknown[]): unknown[] {
  return params.map((val) => {
    if (val === undefined) return null;
    if (val instanceof Date) return val.toISOString();
    if (typeof val === "object" && val !== null) return JSON.stringify(val);
    return val;
  });
}

function parseSqliteValue(val: unknown): unknown {
  return val;
}

function getSqliteSchema(): string {
  const pgSchemaPath = path.resolve(process.cwd(), "sql", "schema.sql");
  const raw = fs.readFileSync(pgSchemaPath, "utf8");
  return raw
    .replaceAll("TIMESTAMPTZ", "TEXT")
    .replaceAll("JSONB", "TEXT")
    .replaceAll("BIGINT", "INTEGER")
    .replaceAll("NOW()", "CURRENT_TIMESTAMP")
    .replaceAll("DEFAULT FALSE", "DEFAULT 0")
    .replaceAll("DEFAULT TRUE", "DEFAULT 1");
}

class PostgresClient implements DbClient {
  isPostgres = true;
  private pool: pg.Pool;

  constructor(url: string) {
    this.pool = new Pool({
      connectionString: url,
      ssl: config.databaseSsl
        ? { rejectUnauthorized: config.databaseSslRejectUnauthorized }
        : false,
      max: 10,
      idleTimeoutMillis: 30000,
    });
  }

  async query<T extends DbRow = DbRow>(sql: string, params: unknown[] = []): Promise<T[]> {
    const res = await this.pool.query(sql, adaptParamsForPostgres(params));
    return res.rows as T[];
  }

  async queryOne<T extends DbRow = DbRow>(sql: string, params: unknown[] = []): Promise<T | null> {
    const rows = await this.query<T>(sql, params);
    return rows[0] ?? null;
  }

  async execute(sql: string, params: unknown[] = []): Promise<void> {
    await this.pool.query(sql, adaptParamsForPostgres(params));
  }

  async initSchema(): Promise<void> {
    const sqlPath = path.resolve(process.cwd(), "sql", "schema.sql");
    const ddl = fs.readFileSync(sqlPath, "utf8");
    await this.pool.query(ddl);
  }

  async ping(): Promise<boolean> {
    try {
      await this.pool.query("SELECT 1");
      return true;
    } catch {
      return false;
    }
  }

  async close(): Promise<void> {
    await this.pool.end();
  }
}

class SqliteClient implements DbClient {
  isPostgres = false;
  private db: DatabaseSync;

  constructor(url: string) {
    const filePath = url.replace(/^sqlite:(\/\/)?/, "") || ":memory:";
    if (filePath !== ":memory:") {
      fs.mkdirSync(path.dirname(path.resolve(filePath)), { recursive: true });
    }
    this.db = new DatabaseSync(filePath);
    this.db.exec("PRAGMA foreign_keys = ON;");
  }

  async query<T extends DbRow = DbRow>(sql: string, params: unknown[] = []): Promise<T[]> {
    const adapted = adaptSqlForSqlite(sql, params);
    const stmt = this.db.prepare(adapted.sql);
    const rows = stmt.all(...(adapted.params as never[])) as Record<string, unknown>[];
    return rows.map((row) => {
      const copy: DbRow = {};
      for (const [k, v] of Object.entries(row)) {
        copy[k] = parseSqliteValue(v);
      }
      return copy as T;
    });
  }

  async queryOne<T extends DbRow = DbRow>(sql: string, params: unknown[] = []): Promise<T | null> {
    const rows = await this.query<T>(sql, params);
    return rows[0] ?? null;
  }

  async execute(sql: string, params: unknown[] = []): Promise<void> {
    const adapted = adaptSqlForSqlite(sql, params);
    const stmt = this.db.prepare(adapted.sql);
    stmt.run(...(adapted.params as never[]));
  }

  async initSchema(): Promise<void> {
    this.db.exec(getSqliteSchema());
  }

  async ping(): Promise<boolean> {
    try {
      this.db.prepare("SELECT 1").get();
      return true;
    } catch {
      return false;
    }
  }

  async close(): Promise<void> {
    this.db.close();
  }
}

export function createDbClient(url: string = config.databaseUrl): DbClient {
  if (/^postgres(ql)?:\/\//i.test(url)) {
    return new PostgresClient(url);
  }
  return new SqliteClient(url);
}

export const db: DbClient = createDbClient();

export function toNum(val: unknown): number | null {
  if (val === null || val === undefined || val === "") return null;
  const n = Number(val);
  return Number.isFinite(n) ? n : null;
}

export function toBool(val: unknown): boolean {
  if (typeof val === "boolean") return val;
  return val === 1 || val === "1" || val === "true";
}

export function toJsonArray<T = unknown>(val: unknown): T[] {
  if (Array.isArray(val)) return val as T[];
  if (typeof val === "string" && val.trim()) {
    try {
      const parsed = JSON.parse(val);
      return Array.isArray(parsed) ? (parsed as T[]) : [];
    } catch {
      return [];
    }
  }
  return [];
}

export function toDateOnly(val: unknown): string | null {
  if (!val) return null;
  if (val instanceof Date) return val.toISOString().slice(0, 10);
  const str = String(val);
  return str.length >= 10 ? str.slice(0, 10) : str;
}

export function toIso(val: unknown): string | null {
  if (!val) return null;
  if (val instanceof Date) return val.toISOString();
  return String(val);
}

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import mysql from "mysql2/promise";
import pg from "pg";
import { serverConfig } from "./config";
import { GLOSSARY_SEED } from "./data/glossary";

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

export type DatabaseEngine = "postgresql" | "mysql" | "sqlite";

export interface DbClient {
  dbType: DatabaseEngine;
  isPostgres: boolean;
  query<T extends DbRow = DbRow>(sql: string, params?: unknown[]): Promise<T[]>;
  queryOne<T extends DbRow = DbRow>(sql: string, params?: unknown[]): Promise<T | null>;
  execute(sql: string, params?: unknown[]): Promise<void>;
  initSchema(): Promise<void>;
  ping(): Promise<boolean>;
  close(): Promise<void>;
}

function adaptSqlForSqlite(sql: string, params: unknown[]): { sql: string; params: unknown[] } {
  const ordered: unknown[] = [];
  const replaced = sql.replace(/\$(\d+)/g, (_m, idxStr: string) => {
    const idx = Number.parseInt(idxStr, 10) - 1;
    let val = params[idx];
    if (val === undefined) val = null;
    else if (typeof val === "boolean") val = val ? 1 : 0;
    else if (val instanceof Date) val = val.toISOString();
    else if (typeof val === "object" && val !== null) val = JSON.stringify(val);
    ordered.push(val);
    return "?";
  });
  return { sql: replaced, params: ordered };
}

function adaptParamsForPostgres(params: unknown[]): unknown[] {
  return params.map((val) => {
    if (val === undefined) return null;
    if (val instanceof Date) return val.toISOString();
    if (typeof val === "object" && val !== null) return JSON.stringify(val);
    return val;
  });
}

function readSchemaFile(filename: string): string {
  const candidates = [
    path.resolve(process.cwd(), "sql", filename),
    path.resolve(process.cwd(), "frontend", "sql", filename),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return fs.readFileSync(p, "utf8");
  }
  throw new Error(`Could not locate sql/${filename}`);
}

function readSchemaSql(): string {
  return readSchemaFile("schema.sql");
}

function readMysqlSchemaSql(): string {
  return readSchemaFile("schema.mysql.sql");
}

function getSqliteSchema(): string {
  return readSchemaSql()
    .replaceAll("TIMESTAMPTZ", "TEXT")
    .replaceAll("JSONB", "TEXT")
    .replaceAll("BIGINT", "INTEGER")
    .replaceAll("NOW()", "CURRENT_TIMESTAMP")
    .replaceAll("DEFAULT FALSE", "DEFAULT 0")
    .replaceAll("DEFAULT TRUE", "DEFAULT 1");
}

class PostgresClient implements DbClient {
  dbType: DatabaseEngine = "postgresql";
  isPostgres = true;
  private pool: pg.Pool;

  constructor(url: string) {
    this.pool = new Pool({
      connectionString: url,
      ssl: serverConfig.databaseSsl
        ? { rejectUnauthorized: serverConfig.databaseSslRejectUnauthorized }
        : false,
      max: 5,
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
    await this.pool.query(readSchemaSql());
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

interface SqliteDbLike {
  exec(sql: string): void;
  prepare(sql: string): {
    all(...params: unknown[]): unknown[];
    run(...params: unknown[]): void;
    get(...params: unknown[]): unknown;
  };
  close(): void;
}

class MysqlClient implements DbClient {
  dbType: DatabaseEngine = "mysql";
  isPostgres = false;
  private pool: mysql.Pool;
  private url: string;

  constructor(url: string) {
    this.url = url.replace(/^mysql2:\/\//i, "mysql://");
    this.pool = mysql.createPool({
      uri: this.url,
      waitForConnections: true,
      connectionLimit: 5,
      queueLimit: 0,
      charset: "utf8mb4",
    });
  }

  async query<T extends DbRow = DbRow>(sql: string, params: unknown[] = []): Promise<T[]> {
    const adapted = adaptSqlForSqlite(sql, params);
    const [rows] = await this.pool.query(adapted.sql, adapted.params);
    return (Array.isArray(rows) ? rows : []) as T[];
  }

  async queryOne<T extends DbRow = DbRow>(sql: string, params: unknown[] = []): Promise<T | null> {
    const rows = await this.query<T>(sql, params);
    return rows[0] ?? null;
  }

  async execute(sql: string, params: unknown[] = []): Promise<void> {
    const adapted = adaptSqlForSqlite(sql, params);
    await this.pool.execute(adapted.sql, adapted.params as mysql.ExecuteValues);
  }

  async initSchema(): Promise<void> {
    // Open a one-off connection with multipleStatements to execute schema.mysql.sql safely
    const conn = await mysql.createConnection({
      uri: this.url,
      multipleStatements: true,
      charset: "utf8mb4",
    });
    try {
      await conn.query(readMysqlSchemaSql());
    } finally {
      await conn.end();
    }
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
  dbType: DatabaseEngine = "sqlite";
  isPostgres = false;
  private db: SqliteDbLike;

  constructor(url: string) {
    // Use Node 22.3+/24 process.getBuiltinModule so Next.js Webpack never tries to bundle node:sqlite
    const getBuiltin = (process as unknown as { getBuiltinModule?: (name: string) => unknown })
      .getBuiltinModule;
    if (typeof getBuiltin !== "function") {
      throw new Error(
        "Built-in node:sqlite requires Node.js 22.3+ (or set DATABASE_URL to a PostgreSQL URL)."
      );
    }
    const sqliteMod = getBuiltin("node:sqlite") as
      | { DatabaseSync: new (p: string) => SqliteDbLike }
      | undefined;
    if (!sqliteMod?.DatabaseSync) {
      throw new Error(
        "node:sqlite is unavailable in this runtime. Set DATABASE_URL to a PostgreSQL URL."
      );
    }
    const { DatabaseSync } = sqliteMod;
    const rawPath = url.replace(/^sqlite:(\/\/)?/, "") || ":memory:";
    let filePath = rawPath;
    if (rawPath !== ":memory:" && !path.isAbsolute(rawPath)) {
      const direct = path.resolve(process.cwd(), rawPath);
      const nested = path.resolve(process.cwd(), "frontend", rawPath);
      filePath = fs.existsSync(direct) ? direct : fs.existsSync(nested) ? nested : direct;
    }
    if (filePath !== ":memory:") {
      fs.mkdirSync(path.dirname(filePath), { recursive: true });
    }
    this.db = new DatabaseSync(filePath);
    this.db.exec("PRAGMA foreign_keys = ON;");
  }

  async query<T extends DbRow = DbRow>(sql: string, params: unknown[] = []): Promise<T[]> {
    const adapted = adaptSqlForSqlite(sql, params);
    const rows = this.db.prepare(adapted.sql).all(...adapted.params) as DbRow[];
    return rows as T[];
  }

  async queryOne<T extends DbRow = DbRow>(sql: string, params: unknown[] = []): Promise<T | null> {
    const rows = await this.query<T>(sql, params);
    return rows[0] ?? null;
  }

  async execute(sql: string, params: unknown[] = []): Promise<void> {
    const adapted = adaptSqlForSqlite(sql, params);
    this.db.prepare(adapted.sql).run(...adapted.params);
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

export function createDbClient(url: string = serverConfig.databaseUrl): DbClient {
  if (/^postgres(ql)?:\/\//i.test(url)) {
    return new PostgresClient(url);
  }
  if (/^mysql2?:\/\//i.test(url)) {
    return new MysqlClient(url);
  }
  return new SqliteClient(url);
}

const g = globalThis as unknown as {
  __ipolensDb?: DbClient;
  __ipolensInitPromise?: Promise<void>;
};

export function getDb(): DbClient {
  if (!g.__ipolensDb) {
    g.__ipolensDb = createDbClient();
  }
  return g.__ipolensDb;
}

export async function ensureDbReady(): Promise<DbClient> {
  const client = getDb();
  if (!g.__ipolensInitPromise) {
    g.__ipolensInitPromise = (async () => {
      await client.initSchema();
      for (const term of GLOSSARY_SEED) {
        const ex = await client.queryOne<{ id: string }>(
          "SELECT id FROM glossary_term WHERE slug = $1",
          [term.slug]
        );
        if (!ex) {
          await client.execute(
            `INSERT INTO glossary_term (id, slug, term_en, term_hi, short_definition_en, short_definition_hi, example_en, example_hi)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
            [
              newId(),
              term.slug,
              term.term_en,
              term.term_hi,
              term.short_definition_en,
              term.short_definition_hi,
              term.example_en,
              term.example_hi,
            ]
          );
        }
      }
    })().catch((err) => {
      g.__ipolensInitPromise = undefined;
      throw err;
    });
  }
  await g.__ipolensInitPromise;
  return client;
}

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

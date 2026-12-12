import fs from 'node:fs';
import path from 'node:path';
import { Pool } from 'pg';
import { config } from './config.js';

export type DbParam = string | number | null;

export interface DbClient {
  dialect: 'postgres' | 'sqlite';
  query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T[]>;
  queryOne<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T | null>;
  execute(sql: string, params?: unknown[]): Promise<void>;
  close(): Promise<void>;
}

function normalizeParam(val: unknown): DbParam {
  if (val === undefined || val === null) return null;
  if (typeof val === 'boolean') return val ? 1 : 0;
  if (typeof val === 'number' || typeof val === 'string') return val;
  return String(val);
}

function toSqliteQuery(sql: string, params: unknown[] = []): { sql: string; params: DbParam[] } {
  const ordered: DbParam[] = [];
  const converted = sql.replace(/\$(\d+)/g, (_match, numStr: string) => {
    const idx = Number(numStr) - 1;
    ordered.push(normalizeParam(params[idx]));
    return '?';
  });
  return { sql: converted, params: ordered };
}

const SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    company_name TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    mcp_key TEXT NOT NULL UNIQUE,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS quotes (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    slug TEXT NOT NULL UNIQUE,
    quote_number TEXT NOT NULL,
    title TEXT NOT NULL,
    summary TEXT NOT NULL,
    client_name TEXT NOT NULL,
    client_email TEXT NOT NULL,
    client_company TEXT NOT NULL,
    currency TEXT NOT NULL DEFAULT 'USD',
    discount_percent DOUBLE PRECISION NOT NULL DEFAULT 0,
    tax_percent DOUBLE PRECISION NOT NULL DEFAULT 0,
    valid_until TEXT,
    timeline TEXT NOT NULL DEFAULT '',
    terms TEXT NOT NULL DEFAULT '',
    internal_notes TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'DRAFT',
    source TEXT NOT NULL DEFAULT 'CLAUDE_MCP',
    view_count INTEGER NOT NULL DEFAULT 0,
    last_viewed_at TEXT,
    signed_by_name TEXT,
    signed_by_title TEXT,
    signed_by_email TEXT,
    signature_data TEXT,
    signature_type TEXT,
    signed_at TEXT,
    signed_ip TEXT,
    locked_total DOUBLE PRECISION,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS quote_items (
    id TEXT PRIMARY KEY,
    quote_id TEXT NOT NULL REFERENCES quotes(id) ON DELETE CASCADE,
    position INTEGER NOT NULL DEFAULT 0,
    category TEXT NOT NULL DEFAULT 'Deliverable',
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    quantity DOUBLE PRECISION NOT NULL DEFAULT 1,
    unit_price DOUBLE PRECISION NOT NULL DEFAULT 0,
    is_optional INTEGER NOT NULL DEFAULT 0,
    selected_by_default INTEGER NOT NULL DEFAULT 1,
    client_selected INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS quote_comments (
    id TEXT PRIMARY KEY,
    quote_id TEXT NOT NULL REFERENCES quotes(id) ON DELETE CASCADE,
    author_role TEXT NOT NULL,
    author_name TEXT NOT NULL,
    body TEXT NOT NULL,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS quote_audit_logs (
    id TEXT PRIMARY KEY,
    quote_id TEXT NOT NULL REFERENCES quotes(id) ON DELETE CASCADE,
    actor TEXT NOT NULL,
    action TEXT NOT NULL,
    details TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_quotes_user_id ON quotes(user_id)`,
  `CREATE INDEX IF NOT EXISTS idx_quotes_slug ON quotes(slug)`,
  `CREATE INDEX IF NOT EXISTS idx_quote_items_quote_id ON quote_items(quote_id)`,
  `CREATE INDEX IF NOT EXISTS idx_quote_comments_quote_id ON quote_comments(quote_id)`,
  `CREATE INDEX IF NOT EXISTS idx_quote_audit_quote_id ON quote_audit_logs(quote_id)`,
];

let activeDb: DbClient | null = null;

function resolvePostgresSsl(databaseUrl: string): false | { rejectUnauthorized: false } {
  try {
    const parsed = new URL(databaseUrl);
    const host = parsed.hostname.toLowerCase();
    const sslMode = parsed.searchParams.get('sslmode')?.toLowerCase();
    if (sslMode === 'disable') return false;
    // Localhost or internal Docker/Render hostnames (no dots, e.g. dpg-xxxx-a) do not use TLS
    if (host === 'localhost' || host === '127.0.0.1' || !host.includes('.')) {
      return false;
    }
    return { rejectUnauthorized: false };
  } catch {
    return false;
  }
}

export async function createDbClient(customSqlitePath?: string): Promise<DbClient> {
  if (config.databaseUrl && !customSqlitePath) {
    const pool = new Pool({
      connectionString: config.databaseUrl,
      ssl: resolvePostgresSsl(config.databaseUrl),
    });

    const client: DbClient = {
      dialect: 'postgres',
      async query<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T[]> {
        const res = await pool.query(sql, params.map(normalizeParam));
        return res.rows as T[];
      },
      async queryOne<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T | null> {
        const res = await pool.query(sql, params.map(normalizeParam));
        return (res.rows[0] as T | undefined) ?? null;
      },
      async execute(sql: string, params: unknown[] = []): Promise<void> {
        await pool.query(sql, params.map(normalizeParam));
      },
      async close(): Promise<void> {
        await pool.end();
      },
    };

    for (const stmt of SCHEMA_STATEMENTS) {
      await client.execute(stmt);
    }
    return client;
  }

  const sqliteTarget = customSqlitePath || config.sqlitePath;
  if (sqliteTarget !== ':memory:') {
    fs.mkdirSync(path.dirname(sqliteTarget), { recursive: true });
  }

  const { DatabaseSync } = await import('node:sqlite');
  const sqlite = new DatabaseSync(sqliteTarget);
  sqlite.exec('PRAGMA foreign_keys = ON;');
  if (sqliteTarget !== ':memory:') {
    sqlite.exec('PRAGMA journal_mode = WAL;');
  }

  for (const stmt of SCHEMA_STATEMENTS) {
    sqlite.exec(stmt);
  }

  const client: DbClient = {
    dialect: 'sqlite',
    async query<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T[]> {
      const q = toSqliteQuery(sql, params);
      const stmt = sqlite.prepare(q.sql);
      return stmt.all(...q.params) as T[];
    },
    async queryOne<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T | null> {
      const q = toSqliteQuery(sql, params);
      const stmt = sqlite.prepare(q.sql);
      return (stmt.get(...q.params) as T | undefined) ?? null;
    },
    async execute(sql: string, params: unknown[] = []): Promise<void> {
      const q = toSqliteQuery(sql, params);
      const stmt = sqlite.prepare(q.sql);
      stmt.run(...q.params);
    },
    async close(): Promise<void> {
      sqlite.close();
    },
  };

  return client;
}

export async function getDb(): Promise<DbClient> {
  if (!activeDb) {
    activeDb = await createDbClient();
  }
  return activeDb;
}

export function setDbForTesting(db: DbClient | null): void {
  activeDb = db;
}

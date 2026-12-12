import 'dotenv/config';
import path from 'node:path';
import crypto from 'node:crypto';

export const config = {
  port: Number(process.env.PORT || 4000),
  appBaseUrl: (process.env.APP_BASE_URL || `http://localhost:${process.env.PORT || 4000}`).replace(/\/+$/, ''),
  sessionSecret: process.env.SESSION_SECRET || crypto.createHash('sha256').update('quotedesk-dev-secret-v1').digest('hex'),
  databaseUrl: process.env.DATABASE_URL?.trim() || '',
  sqlitePath: path.resolve(process.env.SQLITE_PATH || path.join(process.cwd(), 'data', 'quotedesk.db')),
  demoEmail: 'demo@quotedesk.app',
  demoPassword: 'VolopayDemo2026!',
  aiInside: false as const,
};

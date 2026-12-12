import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { config } from './config.js';
import type { DbClient } from './db.js';

export interface UserRecord {
  id: string;
  email: string;
  name: string;
  companyName: string;
  mcpKey: string;
  createdAt: string;
}

interface UserRow {
  id: string;
  email: string;
  name: string;
  company_name: string;
  password_hash: string;
  mcp_key: string;
  created_at: string;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, expectedHex] = storedHash.split(':');
  if (!salt || !expectedHex) return false;
  const actual = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (actual.length !== expected.length) return false;
  return crypto.timingSafeEqual(actual, expected);
}

export function generateMcpKey(): string {
  return `qd_${crypto.randomBytes(12).toString('hex')}`;
}

interface SessionPayload {
  uid: string;
  exp: number;
}

export function signSessionToken(userId: string): string {
  const payload: SessionPayload = {
    uid: userId,
    exp: Date.now() + 1000 * 60 * 60 * 24 * 14, // 14 days
  };
  const body = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', config.sessionSecret).update(body).digest('base64url');
  return `${body}.${sig}`;
}

export function verifySessionToken(token: string): SessionPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  if (!body || !sig) return null;
  const expectedSig = crypto.createHmac('sha256', config.sessionSecret).update(body).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const decoded = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as SessionPayload;
    if (!decoded.uid || typeof decoded.exp !== 'number' || decoded.exp < Date.now()) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

function mapUserRow(row: UserRow): UserRecord {
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    companyName: row.company_name,
    mcpKey: row.mcp_key,
    createdAt: row.created_at,
  };
}

export async function findUserByEmail(db: DbClient, email: string): Promise<(UserRecord & { passwordHash: string }) | null> {
  const row = await db.queryOne<UserRow>(
    `SELECT * FROM users WHERE LOWER(email) = LOWER($1)`,
    [email.trim()],
  );
  if (!row) return null;
  return { ...mapUserRow(row), passwordHash: row.password_hash };
}

export async function findUserById(db: DbClient, id: string): Promise<UserRecord | null> {
  const row = await db.queryOne<UserRow>(`SELECT * FROM users WHERE id = $1`, [id]);
  return row ? mapUserRow(row) : null;
}

export async function findUserByMcpKey(db: DbClient, mcpKey: string): Promise<UserRecord | null> {
  const row = await db.queryOne<UserRow>(`SELECT * FROM users WHERE mcp_key = $1`, [mcpKey]);
  return row ? mapUserRow(row) : null;
}

export async function findDefaultWorkspaceUser(db: DbClient): Promise<UserRecord | null> {
  const demo = await findUserByEmail(db, config.demoEmail);
  if (demo) {
    const { passwordHash: _ignored, ...user } = demo;
    return user;
  }
  const first = await db.queryOne<UserRow>(`SELECT * FROM users ORDER BY created_at ASC LIMIT 1`);
  return first ? mapUserRow(first) : null;
}

export async function createUser(
  db: DbClient,
  input: { email: string; name: string; companyName: string; password: string; mcpKey?: string },
): Promise<UserRecord> {
  const id = uuidv4();
  const createdAt = new Date().toISOString();
  const mcpKey = input.mcpKey || generateMcpKey();
  const passwordHash = hashPassword(input.password);

  await db.execute(
    `INSERT INTO users (id, email, name, company_name, password_hash, mcp_key, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [id, input.email.trim().toLowerCase(), input.name.trim(), input.companyName.trim(), passwordHash, mcpKey, createdAt],
  );

  return {
    id,
    email: input.email.trim().toLowerCase(),
    name: input.name.trim(),
    companyName: input.companyName.trim(),
    mcpKey,
    createdAt,
  };
}

export async function rotateMcpKey(db: DbClient, userId: string): Promise<string> {
  const newKey = generateMcpKey();
  await db.execute(`UPDATE users SET mcp_key = $1 WHERE id = $2`, [newKey, userId]);
  return newKey;
}

export interface AuthenticatedRequest extends Request {
  user?: UserRecord;
}

export function extractBearerToken(req: Request): string | null {
  const auth = req.headers.authorization;
  if (auth && auth.startsWith('Bearer ')) {
    return auth.slice(7).trim();
  }
  const cookieHeader = req.headers.cookie;
  if (cookieHeader) {
    for (const pair of cookieHeader.split(';')) {
      const [k, ...rest] = pair.trim().split('=');
      if (k === 'qd_session') {
        return decodeURIComponent(rest.join('='));
      }
    }
  }
  return null;
}

export function createAuthMiddleware(getDbFn: () => Promise<DbClient>) {
  return async function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    const token = extractBearerToken(req);
    if (!token) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    const payload = verifySessionToken(token);
    if (!payload) {
      res.status(401).json({ error: 'Invalid or expired session' });
      return;
    }
    const db = await getDbFn();
    const user = await findUserById(db, payload.uid);
    if (!user) {
      res.status(401).json({ error: 'Account not found' });
      return;
    }
    req.user = user;
    next();
  };
}

import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import { config } from './config.js';
import type { DbClient } from './db.js';
import {
  createAuthMiddleware,
  createUser,
  extractBearerToken,
  findUserByEmail,
  findUserById,
  rotateMcpKey,
  signSessionToken,
  verifyPassword,
  verifySessionToken,
  type AuthenticatedRequest,
} from './auth.js';
import {
  addComment,
  approvePublicQuote,
  createQuote,
  declinePublicQuote,
  deleteQuote,
  getPublicQuoteBySlug,
  getQuoteByIdForUser,
  listQuotesForUser,
  recordPublicQuoteView,
  togglePublicAddon,
  updateQuote,
  type QuoteDetail,
} from './quotes-service.js';
import { resolvePublicBaseUrl } from './mcp-routes.js';

const lineItemSchema = z.object({
  id: z.string().optional(),
  category: z.string().max(60).optional(),
  title: z.string().min(1).max(200),
  description: z.string().max(2000).optional(),
  quantity: z.number().positive().max(100000).optional(),
  unitPrice: z.number().min(0).max(100000000),
  isOptional: z.boolean().optional(),
  selectedByDefault: z.boolean().optional(),
  clientSelected: z.boolean().optional(),
});

const createQuoteSchema = z.object({
  title: z.string().min(2).max(200),
  summary: z.string().min(3).max(5000),
  clientName: z.string().min(1).max(140),
  clientEmail: z.string().max(200).optional().default(''),
  clientCompany: z.string().min(1).max(180),
  currency: z.enum(['USD', 'INR', 'EUR', 'GBP']).optional(),
  discountPercent: z.number().min(0).max(100).optional(),
  taxPercent: z.number().min(0).max(100).optional(),
  validUntil: z.string().nullable().optional(),
  timeline: z.string().max(500).optional(),
  terms: z.string().max(5000).optional(),
  internalNotes: z.string().max(5000).optional(),
  status: z.enum(['DRAFT', 'SENT', 'REVISION_REQUESTED', 'APPROVED', 'DECLINED']).optional(),
  lineItems: z.array(lineItemSchema).min(1),
});

const updateQuoteSchema = z.object({
  title: z.string().min(2).max(200).optional(),
  summary: z.string().min(1).max(5000).optional(),
  clientName: z.string().min(1).max(140).optional(),
  clientEmail: z.string().max(200).optional(),
  clientCompany: z.string().min(1).max(180).optional(),
  currency: z.enum(['USD', 'INR', 'EUR', 'GBP']).optional(),
  discountPercent: z.number().min(0).max(100).optional(),
  taxPercent: z.number().min(0).max(100).optional(),
  validUntil: z.string().nullable().optional(),
  timeline: z.string().max(500).optional(),
  terms: z.string().max(5000).optional(),
  internalNotes: z.string().max(5000).optional(),
  status: z.enum(['DRAFT', 'SENT', 'REVISION_REQUESTED', 'APPROVED', 'DECLINED']).optional(),
  lineItems: z.array(lineItemSchema).min(1).optional(),
});

function paramStr(val: string | string[] | undefined): string {
  if (!val) return '';
  return Array.isArray(val) ? val[0] || '' : val;
}

function sanitizePublicQuote(quote: QuoteDetail) {
  const { internalNotes: _hidden, userId: _uid, signedIp: _ip, ...rest } = quote;
  return rest;
}

function setSessionCookie(res: Response, token: string): void {
  res.cookie('qd_session', token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 1000 * 60 * 60 * 24 * 14,
    path: '/',
  });
}

function formatAuthPayload(req: Request, user: { id: string; email: string; name: string; companyName: string; mcpKey: string; createdAt: string }, token: string) {
  const baseUrl = resolvePublicBaseUrl(req);
  return {
    user,
    token,
    mcpUrls: {
      workspace: `${baseUrl}/mcp/u/${user.mcpKey}`,
      demoDefault: `${baseUrl}/mcp`,
      legacySse: `${baseUrl}/sse/u/${user.mcpKey}`,
    },
  };
}

export function createApiRouter(getDbFn: () => Promise<DbClient>): Router {
  const router = Router();
  const requireAuth = createAuthMiddleware(getDbFn);

  router.get('/health', async (req, res) => {
    const db = await getDbFn();
    const baseUrl = resolvePublicBaseUrl(req);
    res.json({
      status: 'ok',
      service: 'QuoteDesk',
      version: '1.0.0',
      aiInside: config.aiInside,
      aiProviders: [],
      dbDialect: db.dialect,
      mcpEndpoint: `${baseUrl}/mcp`,
      timestamp: new Date().toISOString(),
    });
  });

  // --- Authentication ---
  router.post('/auth/register', async (req, res) => {
    const parsed = z
      .object({
        email: z.string().email(),
        name: z.string().min(2).max(120),
        companyName: z.string().min(2).max(160),
        password: z.string().min(6).max(120),
      })
      .safeParse(req.body);

    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid registration payload' });
      return;
    }

    const db = await getDbFn();
    const existing = await findUserByEmail(db, parsed.data.email);
    if (existing) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const user = await createUser(db, parsed.data);
    const token = signSessionToken(user.id);
    setSessionCookie(res, token);
    res.status(201).json(formatAuthPayload(req, user, token));
  });

  router.post('/auth/login', async (req, res) => {
    const parsed = z
      .object({
        email: z.string().email(),
        password: z.string().min(1),
      })
      .safeParse(req.body);

    if (!parsed.success) {
      res.status(400).json({ error: 'Valid email and password are required.' });
      return;
    }

    const db = await getDbFn();
    const found = await findUserByEmail(db, parsed.data.email);
    if (!found || !verifyPassword(parsed.data.password, found.passwordHash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const { passwordHash: _ignored, ...user } = found;
    const token = signSessionToken(user.id);
    setSessionCookie(res, token);
    res.json(formatAuthPayload(req, user, token));
  });

  router.post('/auth/demo', async (req, res) => {
    const db = await getDbFn();
    const found = await findUserByEmail(db, config.demoEmail);
    if (!found) {
      res.status(404).json({ error: 'Demo workspace unavailable.' });
      return;
    }
    const { passwordHash: _ignored, ...user } = found;
    const token = signSessionToken(user.id);
    setSessionCookie(res, token);
    res.json(formatAuthPayload(req, user, token));
  });

  router.post('/auth/logout', (_req, res) => {
    res.clearCookie('qd_session', { path: '/' });
    res.json({ ok: true });
  });

  router.get('/auth/me', async (req, res) => {
    const token = extractBearerToken(req);
    if (!token) {
      res.status(401).json({ error: 'Not authenticated' });
      return;
    }
    const payload = verifySessionToken(token);
    if (!payload) {
      res.status(401).json({ error: 'Invalid session' });
      return;
    }
    const db = await getDbFn();
    const user = await findUserById(db, payload.uid);
    if (!user) {
      res.status(401).json({ error: 'Account not found' });
      return;
    }
    res.json(formatAuthPayload(req, user, token));
  });

  router.post('/auth/rotate-mcp-key', requireAuth, async (req: AuthenticatedRequest, res) => {
    const db = await getDbFn();
    const newKey = await rotateMcpKey(db, req.user!.id);
    const updatedUser = { ...req.user!, mcpKey: newKey };
    const token = extractBearerToken(req) || signSessionToken(updatedUser.id);
    res.json(formatAuthPayload(req, updatedUser, token));
  });

  // --- Founder Workspace Quotes ---
  router.get('/quotes', requireAuth, async (req: AuthenticatedRequest, res) => {
    const db = await getDbFn();
    const status = typeof req.query.status === 'string' ? req.query.status : undefined;
    const quotes = await listQuotesForUser(db, req.user!.id, status);
    res.json({ quotes });
  });

  router.post('/quotes', requireAuth, async (req: AuthenticatedRequest, res) => {
    const parsed = createQuoteSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid quote payload' });
      return;
    }
    const db = await getDbFn();
    const quote = await createQuote(db, req.user!.id, parsed.data, 'Founder');
    res.status(201).json({ quote });
  });

  router.get('/quotes/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
    const db = await getDbFn();
    const quote = await getQuoteByIdForUser(db, req.user!.id, paramStr(req.params.id));
    if (!quote) {
      res.status(404).json({ error: 'Quote not found' });
      return;
    }
    res.json({ quote });
  });

  router.put('/quotes/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
    const parsed = updateQuoteSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid update payload' });
      return;
    }
    const db = await getDbFn();
    const quote = await updateQuote(db, req.user!.id, paramStr(req.params.id), parsed.data, 'Founder');
    if (!quote) {
      res.status(404).json({ error: 'Quote not found' });
      return;
    }
    res.json({ quote });
  });

  router.post('/quotes/:id/publish', requireAuth, async (req: AuthenticatedRequest, res) => {
    const db = await getDbFn();
    const quote = await updateQuote(db, req.user!.id, paramStr(req.params.id), { status: 'SENT' }, 'Founder');
    if (!quote) {
      res.status(404).json({ error: 'Quote not found' });
      return;
    }
    const baseUrl = resolvePublicBaseUrl(req);
    res.json({ quote, liveUrl: `${baseUrl}/q/${quote.slug}` });
  });

  router.post('/quotes/:id/comments', requireAuth, async (req: AuthenticatedRequest, res) => {
    const parsed = z.object({ body: z.string().min(1).max(3000) }).safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Comment text is required.' });
      return;
    }
    const db = await getDbFn();
    const existing = await getQuoteByIdForUser(db, req.user!.id, paramStr(req.params.id));
    if (!existing) {
      res.status(404).json({ error: 'Quote not found' });
      return;
    }
    await addComment(db, existing.id, 'FOUNDER', req.user!.name, parsed.data.body, false);
    const updated = await getQuoteByIdForUser(db, req.user!.id, existing.id);
    res.json({ quote: updated });
  });

  router.delete('/quotes/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
    const db = await getDbFn();
    const removed = await deleteQuote(db, req.user!.id, paramStr(req.params.id));
    if (!removed) {
      res.status(404).json({ error: 'Quote not found' });
      return;
    }
    res.json({ ok: true });
  });

  // --- Public Live Client Portal ---
  router.get('/public/quotes/:slug', async (req, res) => {
    const db = await getDbFn();
    const slug = paramStr(req.params.slug);
    const isPreview = req.query.preview === '1';
    const quote = isPreview
      ? await getPublicQuoteBySlug(db, slug)
      : await recordPublicQuoteView(db, slug);

    if (!quote) {
      res.status(404).json({ error: 'Quote link not found or expired.' });
      return;
    }
    res.json({ quote: sanitizePublicQuote(quote) });
  });

  router.post('/public/quotes/:slug/toggle-addon', async (req, res) => {
    const parsed = z
      .object({
        itemId: z.string().min(1),
        selected: z.boolean(),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'itemId and selected boolean are required.' });
      return;
    }
    const db = await getDbFn();
    try {
      const updated = await togglePublicAddon(db, paramStr(req.params.slug), parsed.data.itemId, parsed.data.selected);
      if (!updated) {
        res.status(404).json({ error: 'Quote not found.' });
        return;
      }
      res.json({ quote: sanitizePublicQuote(updated) });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to toggle add-on' });
    }
  });

  router.post('/public/quotes/:slug/comments', async (req, res) => {
    const parsed = z
      .object({
        authorName: z.string().min(1).max(120),
        body: z.string().min(1).max(3000),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Author name and message are required.' });
      return;
    }
    const db = await getDbFn();
    const slug = paramStr(req.params.slug);
    const existing = await getPublicQuoteBySlug(db, slug);
    if (!existing) {
      res.status(404).json({ error: 'Quote not found.' });
      return;
    }
    await addComment(db, existing.id, 'CLIENT', parsed.data.authorName, parsed.data.body, true);
    const updated = await getPublicQuoteBySlug(db, slug);
    res.json({ quote: updated ? sanitizePublicQuote(updated) : null });
  });

  router.post('/public/quotes/:slug/approve', async (req, res) => {
    const parsed = z
      .object({
        signedByName: z.string().min(2).max(140),
        signedByTitle: z.string().min(1).max(140),
        signedByEmail: z.string().email(),
        signatureData: z.string().min(1).max(300000),
        signatureType: z.enum(['DRAW', 'TYPE']),
        selectedOptionalItemIds: z.array(z.string()).optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Complete signer details and signature.' });
      return;
    }

    const db = await getDbFn();
    const forwarded = req.headers['x-forwarded-for'];
    const ipAddress =
      typeof forwarded === 'string' ? forwarded.split(',')[0].trim() : req.socket.remoteAddress || 'remote-client';

    try {
      const updated = await approvePublicQuote(db, paramStr(req.params.slug), {
        ...parsed.data,
        ipAddress,
      });
      if (!updated) {
        res.status(404).json({ error: 'Quote not found.' });
        return;
      }
      res.json({ quote: sanitizePublicQuote(updated) });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to approve quote' });
    }
  });

  router.post('/public/quotes/:slug/decline', async (req, res) => {
    const parsed = z
      .object({
        authorName: z.string().max(120).optional().default(''),
        reason: z.string().max(2000).optional().default(''),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid decline request.' });
      return;
    }
    const db = await getDbFn();
    try {
      const updated = await declinePublicQuote(db, paramStr(req.params.slug), parsed.data.authorName, parsed.data.reason);
      if (!updated) {
        res.status(404).json({ error: 'Quote not found.' });
        return;
      }
      res.json({ quote: sanitizePublicQuote(updated) });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to decline quote' });
    }
  });

  return router;
}

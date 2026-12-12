import crypto from 'node:crypto';
import { v4 as uuidv4 } from 'uuid';
import type { DbClient } from './db.js';

export type QuoteStatus = 'DRAFT' | 'SENT' | 'REVISION_REQUESTED' | 'APPROVED' | 'DECLINED';
export type CurrencyCode = 'USD' | 'INR' | 'EUR' | 'GBP';

export interface QuoteItem {
  id: string;
  quoteId: string;
  position: number;
  category: string;
  title: string;
  description: string;
  quantity: number;
  unitPrice: number;
  isOptional: boolean;
  selectedByDefault: boolean;
  clientSelected: boolean;
  lineTotal: number;
  createdAt: string;
}

export interface QuoteComment {
  id: string;
  quoteId: string;
  authorRole: 'CLIENT' | 'FOUNDER';
  authorName: string;
  body: string;
  createdAt: string;
}

export interface QuoteAuditLog {
  id: string;
  quoteId: string;
  actor: string;
  action: string;
  details: string;
  createdAt: string;
}

export interface QuoteTotals {
  requiredSubtotal: number;
  optionalSelectedSubtotal: number;
  optionalAvailableSubtotal: number;
  subtotal: number;
  discountAmount: number;
  discountedSubtotal: number;
  taxAmount: number;
  total: number;
}

export interface QuoteDetail {
  id: string;
  userId: string;
  slug: string;
  quoteNumber: string;
  title: string;
  summary: string;
  clientName: string;
  clientEmail: string;
  clientCompany: string;
  founderName?: string;
  founderCompany?: string;
  currency: CurrencyCode;
  discountPercent: number;
  taxPercent: number;
  validUntil: string | null;
  timeline: string;
  terms: string;
  internalNotes: string;
  status: QuoteStatus;
  source: string;
  viewCount: number;
  lastViewedAt: string | null;
  signedByName: string | null;
  signedByTitle: string | null;
  signedByEmail: string | null;
  signatureData: string | null;
  signatureType: 'DRAW' | 'TYPE' | null;
  signedAt: string | null;
  signedIp: string | null;
  lockedTotal: number | null;
  createdAt: string;
  updatedAt: string;
  items: QuoteItem[];
  comments: QuoteComment[];
  auditLogs: QuoteAuditLog[];
  totals: QuoteTotals;
}

interface QuoteRow {
  id: string;
  user_id: string;
  slug: string;
  quote_number: string;
  title: string;
  summary: string;
  client_name: string;
  client_email: string;
  client_company: string;
  currency: string;
  discount_percent: number;
  tax_percent: number;
  valid_until: string | null;
  timeline: string;
  terms: string;
  internal_notes: string;
  status: string;
  source: string;
  view_count: number;
  last_viewed_at: string | null;
  signed_by_name: string | null;
  signed_by_title: string | null;
  signed_by_email: string | null;
  signature_data: string | null;
  signature_type: string | null;
  signed_at: string | null;
  signed_ip: string | null;
  locked_total: number | null;
  created_at: string;
  updated_at: string;
  founder_name?: string;
  founder_company?: string;
}

interface QuoteItemRow {
  id: string;
  quote_id: string;
  position: number;
  category: string;
  title: string;
  description: string;
  quantity: number;
  unit_price: number;
  is_optional: number;
  selected_by_default: number;
  client_selected: number;
  created_at: string;
}

interface QuoteCommentRow {
  id: string;
  quote_id: string;
  author_role: string;
  author_name: string;
  body: string;
  created_at: string;
}

interface QuoteAuditRow {
  id: string;
  quote_id: string;
  actor: string;
  action: string;
  details: string;
  created_at: string;
}

export function round2(value: number): number {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

export function computeQuoteTotals(
  items: Pick<QuoteItem, 'quantity' | 'unitPrice' | 'isOptional' | 'clientSelected'>[],
  discountPercent: number,
  taxPercent: number,
): QuoteTotals {
  let requiredSubtotal = 0;
  let optionalSelectedSubtotal = 0;
  let optionalAvailableSubtotal = 0;

  for (const item of items) {
    const line = round2(Number(item.quantity) * Number(item.unitPrice));
    if (!item.isOptional) {
      requiredSubtotal += line;
    } else {
      optionalAvailableSubtotal += line;
      if (item.clientSelected) {
        optionalSelectedSubtotal += line;
      }
    }
  }

  requiredSubtotal = round2(requiredSubtotal);
  optionalSelectedSubtotal = round2(optionalSelectedSubtotal);
  optionalAvailableSubtotal = round2(optionalAvailableSubtotal);

  const subtotal = round2(requiredSubtotal + optionalSelectedSubtotal);
  const clampedDiscount = Math.max(0, Math.min(100, Number(discountPercent || 0)));
  const clampedTax = Math.max(0, Math.min(100, Number(taxPercent || 0)));
  const discountAmount = round2(subtotal * (clampedDiscount / 100));
  const discountedSubtotal = round2(Math.max(0, subtotal - discountAmount));
  const taxAmount = round2(discountedSubtotal * (clampedTax / 100));
  const total = round2(discountedSubtotal + taxAmount);

  return {
    requiredSubtotal,
    optionalSelectedSubtotal,
    optionalAvailableSubtotal,
    subtotal,
    discountAmount,
    discountedSubtotal,
    taxAmount,
    total,
  };
}

function mapItemRow(row: QuoteItemRow): QuoteItem {
  const quantity = Number(row.quantity);
  const unitPrice = Number(row.unit_price);
  return {
    id: row.id,
    quoteId: row.quote_id,
    position: Number(row.position),
    category: row.category,
    title: row.title,
    description: row.description,
    quantity,
    unitPrice,
    isOptional: Boolean(row.is_optional),
    selectedByDefault: Boolean(row.selected_by_default),
    clientSelected: Boolean(row.client_selected),
    lineTotal: round2(quantity * unitPrice),
    createdAt: row.created_at,
  };
}

function mapCommentRow(row: QuoteCommentRow): QuoteComment {
  return {
    id: row.id,
    quoteId: row.quote_id,
    authorRole: row.author_role === 'FOUNDER' ? 'FOUNDER' : 'CLIENT',
    authorName: row.author_name,
    body: row.body,
    createdAt: row.created_at,
  };
}

function mapAuditRow(row: QuoteAuditRow): QuoteAuditLog {
  return {
    id: row.id,
    quoteId: row.quote_id,
    actor: row.actor,
    action: row.action,
    details: row.details,
    createdAt: row.created_at,
  };
}

function makeSlug(title: string, clientCompany: string): string {
  const raw = `${clientCompany}-${title}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 36);
  const suffix = crypto.randomBytes(3).toString('hex');
  return `${raw || 'quote'}-${suffix}`;
}

async function nextQuoteNumber(db: DbClient, userId: string): Promise<string> {
  const row = await db.queryOne<{ cnt: number | string }>(
    `SELECT COUNT(*) AS cnt FROM quotes WHERE user_id = $1`,
    [userId],
  );
  const count = Number(row?.cnt || 0) + 1;
  const year = new Date().getFullYear();
  return `QD-${year}-${String(count).padStart(3, '0')}`;
}

export async function addAuditLog(
  db: DbClient,
  quoteId: string,
  actor: string,
  action: string,
  details = '',
  createdAt?: string,
): Promise<void> {
  await db.execute(
    `INSERT INTO quote_audit_logs (id, quote_id, actor, action, details, created_at)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [uuidv4(), quoteId, actor, action, details, createdAt || new Date().toISOString()],
  );
}

async function hydrateQuote(db: DbClient, row: QuoteRow): Promise<QuoteDetail> {
  const [itemRows, commentRows, auditRows] = await Promise.all([
    db.query<QuoteItemRow>(
      `SELECT * FROM quote_items WHERE quote_id = $1 ORDER BY position ASC, created_at ASC`,
      [row.id],
    ),
    db.query<QuoteCommentRow>(
      `SELECT * FROM quote_comments WHERE quote_id = $1 ORDER BY created_at ASC`,
      [row.id],
    ),
    db.query<QuoteAuditRow>(
      `SELECT * FROM quote_audit_logs WHERE quote_id = $1 ORDER BY created_at DESC`,
      [row.id],
    ),
  ]);

  const items = itemRows.map(mapItemRow);
  const discountPercent = Number(row.discount_percent || 0);
  const taxPercent = Number(row.tax_percent || 0);
  const totals = computeQuoteTotals(items, discountPercent, taxPercent);

  return {
    id: row.id,
    userId: row.user_id,
    slug: row.slug,
    quoteNumber: row.quote_number,
    title: row.title,
    summary: row.summary,
    clientName: row.client_name,
    clientEmail: row.client_email,
    clientCompany: row.client_company,
    founderName: row.founder_name,
    founderCompany: row.founder_company,
    currency: (['USD', 'INR', 'EUR', 'GBP'].includes(row.currency) ? row.currency : 'USD') as CurrencyCode,
    discountPercent,
    taxPercent,
    validUntil: row.valid_until,
    timeline: row.timeline,
    terms: row.terms,
    internalNotes: row.internal_notes,
    status: row.status as QuoteStatus,
    source: row.source,
    viewCount: Number(row.view_count || 0),
    lastViewedAt: row.last_viewed_at,
    signedByName: row.signed_by_name,
    signedByTitle: row.signed_by_title,
    signedByEmail: row.signed_by_email,
    signatureData: row.signature_data,
    signatureType: (row.signature_type as 'DRAW' | 'TYPE' | null) ?? null,
    signedAt: row.signed_at,
    signedIp: row.signed_ip,
    lockedTotal: row.locked_total !== null && row.locked_total !== undefined ? Number(row.locked_total) : null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    items,
    comments: commentRows.map(mapCommentRow),
    auditLogs: auditRows.map(mapAuditRow),
    totals,
  };
}

export async function listQuotesForUser(
  db: DbClient,
  userId: string,
  statusFilter?: string,
): Promise<QuoteDetail[]> {
  const params: unknown[] = [userId];
  let where = `q.user_id = $1`;
  if (statusFilter && statusFilter !== 'ALL') {
    params.push(statusFilter);
    where += ` AND q.status = $2`;
  }
  const rows = await db.query<QuoteRow>(
    `SELECT q.*, u.name AS founder_name, u.company_name AS founder_company
     FROM quotes q
     JOIN users u ON u.id = q.user_id
     WHERE ${where}
     ORDER BY q.updated_at DESC`,
    params,
  );
  return Promise.all(rows.map((r) => hydrateQuote(db, r)));
}

export async function getQuoteByIdForUser(db: DbClient, userId: string, quoteId: string): Promise<QuoteDetail | null> {
  const row = await db.queryOne<QuoteRow>(
    `SELECT q.*, u.name AS founder_name, u.company_name AS founder_company
     FROM quotes q
     JOIN users u ON u.id = q.user_id
     WHERE q.user_id = $1 AND (q.id = $2 OR q.slug = $2 OR q.quote_number = $2)`,
    [userId, quoteId],
  );
  return row ? hydrateQuote(db, row) : null;
}

export async function getPublicQuoteBySlug(db: DbClient, slug: string): Promise<QuoteDetail | null> {
  const row = await db.queryOne<QuoteRow>(
    `SELECT q.*, u.name AS founder_name, u.company_name AS founder_company
     FROM quotes q
     JOIN users u ON u.id = q.user_id
     WHERE q.slug = $1`,
    [slug],
  );
  return row ? hydrateQuote(db, row) : null;
}

export interface LineItemInput {
  category?: string;
  title: string;
  description?: string;
  quantity?: number;
  unitPrice: number;
  isOptional?: boolean;
  selectedByDefault?: boolean;
}

export interface CreateQuoteInput {
  title: string;
  summary: string;
  clientName: string;
  clientEmail?: string;
  clientCompany: string;
  currency?: CurrencyCode;
  discountPercent?: number;
  taxPercent?: number;
  validUntil?: string | null;
  timeline?: string;
  terms?: string;
  internalNotes?: string;
  status?: QuoteStatus;
  source?: string;
  slug?: string;
  lineItems: LineItemInput[];
}

export async function createQuote(
  db: DbClient,
  userId: string,
  input: CreateQuoteInput,
  actor = 'Claude MCP',
): Promise<QuoteDetail> {
  const id = uuidv4();
  const now = new Date().toISOString();
  const slug = input.slug || makeSlug(input.title, input.clientCompany);
  const quoteNumber = await nextQuoteNumber(db, userId);
  const status: QuoteStatus = input.status || 'DRAFT';
  const defaultValidUntil = new Date(Date.now() + 1000 * 60 * 60 * 24 * 14).toISOString().slice(0, 10);

  await db.execute(
    `INSERT INTO quotes (
      id, user_id, slug, quote_number, title, summary, client_name, client_email, client_company,
      currency, discount_percent, tax_percent, valid_until, timeline, terms, internal_notes,
      status, source, view_count, created_at, updated_at
    ) VALUES (
      $1, $2, $3, $4, $5, $6, $7, $8, $9,
      $10, $11, $12, $13, $14, $15, $16,
      $17, $18, 0, $19, $20
    )`,
    [
      id,
      userId,
      slug,
      quoteNumber,
      input.title.trim(),
      input.summary.trim(),
      input.clientName.trim(),
      (input.clientEmail || '').trim(),
      input.clientCompany.trim(),
      input.currency || 'USD',
      Number(input.discountPercent || 0),
      Number(input.taxPercent || 0),
      input.validUntil === undefined ? defaultValidUntil : input.validUntil,
      (input.timeline || '4 weeks from kickoff').trim(),
      (
        input.terms ||
        '50% kickoff deposit upon e-signature approval, 50% on final milestone delivery. Quote valid for 14 days.'
      ).trim(),
      (input.internalNotes || '').trim(),
      status,
      input.source || (actor === 'Claude MCP' ? 'CLAUDE_MCP' : 'WEB_EDITOR'),
      now,
      now,
    ],
  );

  for (let i = 0; i < input.lineItems.length; i++) {
    const item = input.lineItems[i];
    const isOptional = Boolean(item.isOptional);
    const selectedByDefault = item.selectedByDefault ?? true;
    const clientSelected = isOptional ? selectedByDefault : true;

    await db.execute(
      `INSERT INTO quote_items (
        id, quote_id, position, category, title, description, quantity, unit_price,
        is_optional, selected_by_default, client_selected, created_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
      [
        uuidv4(),
        id,
        i,
        (item.category || 'Deliverable').trim(),
        item.title.trim(),
        (item.description || '').trim(),
        Number(item.quantity ?? 1),
        Number(item.unitPrice),
        isOptional ? 1 : 0,
        selectedByDefault ? 1 : 0,
        clientSelected ? 1 : 0,
        now,
      ],
    );
  }

  await addAuditLog(
    db,
    id,
    actor,
    actor === 'Claude MCP' ? 'CREATED_VIA_MCP' : 'CREATED_IN_EDITOR',
    `Created ${quoteNumber} for ${input.clientCompany} with ${input.lineItems.length} line item(s).`,
    now,
  );

  if (status === 'SENT') {
    await addAuditLog(db, id, actor, 'PUBLISHED', `Published live client approval link /q/${slug}`, now);
  }

  const created = await getQuoteByIdForUser(db, userId, id);
  if (!created) throw new Error('Failed to load created quote');
  return created;
}

export interface UpdateQuoteInput {
  title?: string;
  summary?: string;
  clientName?: string;
  clientEmail?: string;
  clientCompany?: string;
  currency?: CurrencyCode;
  discountPercent?: number;
  taxPercent?: number;
  validUntil?: string | null;
  timeline?: string;
  terms?: string;
  internalNotes?: string;
  status?: QuoteStatus;
  lineItems?: Array<LineItemInput & { id?: string; clientSelected?: boolean }>;
}

export async function updateQuote(
  db: DbClient,
  userId: string,
  quoteId: string,
  patch: UpdateQuoteInput,
  actor = 'Founder',
): Promise<QuoteDetail | null> {
  const existing = await getQuoteByIdForUser(db, userId, quoteId);
  if (!existing) return null;

  const now = new Date().toISOString();
  const nextStatus = patch.status ?? existing.status;

  await db.execute(
    `UPDATE quotes SET
      title = $1,
      summary = $2,
      client_name = $3,
      client_email = $4,
      client_company = $5,
      currency = $6,
      discount_percent = $7,
      tax_percent = $8,
      valid_until = $9,
      timeline = $10,
      terms = $11,
      internal_notes = $12,
      status = $13,
      updated_at = $14
     WHERE id = $15 AND user_id = $16`,
    [
      patch.title !== undefined ? patch.title.trim() : existing.title,
      patch.summary !== undefined ? patch.summary.trim() : existing.summary,
      patch.clientName !== undefined ? patch.clientName.trim() : existing.clientName,
      patch.clientEmail !== undefined ? patch.clientEmail.trim() : existing.clientEmail,
      patch.clientCompany !== undefined ? patch.clientCompany.trim() : existing.clientCompany,
      patch.currency ?? existing.currency,
      patch.discountPercent !== undefined ? Number(patch.discountPercent) : existing.discountPercent,
      patch.taxPercent !== undefined ? Number(patch.taxPercent) : existing.taxPercent,
      patch.validUntil !== undefined ? patch.validUntil : existing.validUntil,
      patch.timeline !== undefined ? patch.timeline.trim() : existing.timeline,
      patch.terms !== undefined ? patch.terms.trim() : existing.terms,
      patch.internalNotes !== undefined ? patch.internalNotes.trim() : existing.internalNotes,
      nextStatus,
      now,
      existing.id,
      userId,
    ],
  );

  if (patch.lineItems !== undefined) {
    await db.execute(`DELETE FROM quote_items WHERE quote_id = $1`, [existing.id]);
    for (let i = 0; i < patch.lineItems.length; i++) {
      const item = patch.lineItems[i];
      const isOptional = Boolean(item.isOptional);
      const selectedByDefault = item.selectedByDefault ?? true;
      const clientSelected = isOptional ? (item.clientSelected ?? selectedByDefault) : true;

      await db.execute(
        `INSERT INTO quote_items (
          id, quote_id, position, category, title, description, quantity, unit_price,
          is_optional, selected_by_default, client_selected, created_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
        [
          item.id || uuidv4(),
          existing.id,
          i,
          (item.category || 'Deliverable').trim(),
          item.title.trim(),
          (item.description || '').trim(),
          Number(item.quantity ?? 1),
          Number(item.unitPrice),
          isOptional ? 1 : 0,
          selectedByDefault ? 1 : 0,
          clientSelected ? 1 : 0,
          now,
        ],
      );
    }
  }

  const action =
    existing.status !== 'SENT' && nextStatus === 'SENT' ? 'PUBLISHED' : 'UPDATED';
  const detail =
    action === 'PUBLISHED'
      ? `Published live client approval link /q/${existing.slug}`
      : `Updated quote details${patch.lineItems ? ` (${patch.lineItems.length} line items)` : ''}.`;
  await addAuditLog(db, existing.id, actor, action, detail, now);

  return getQuoteByIdForUser(db, userId, existing.id);
}

export async function upsertLineItem(
  db: DbClient,
  userId: string,
  quoteId: string,
  item: LineItemInput & { lineItemId?: string },
  actor = 'Claude MCP',
): Promise<QuoteDetail | null> {
  const existing = await getQuoteByIdForUser(db, userId, quoteId);
  if (!existing) return null;

  const now = new Date().toISOString();
  const isOptional = Boolean(item.isOptional);
  const selectedByDefault = item.selectedByDefault ?? true;
  const clientSelected = isOptional ? selectedByDefault : true;

  if (item.lineItemId) {
    const target = existing.items.find((i) => i.id === item.lineItemId);
    if (!target) {
      throw new Error(`Line item ${item.lineItemId} not found in quote`);
    }
    await db.execute(
      `UPDATE quote_items SET
        category = $1, title = $2, description = $3, quantity = $4, unit_price = $5,
        is_optional = $6, selected_by_default = $7, client_selected = $8
       WHERE id = $9 AND quote_id = $10`,
      [
        (item.category || target.category).trim(),
        item.title.trim(),
        (item.description ?? target.description).trim(),
        Number(item.quantity ?? target.quantity),
        Number(item.unitPrice),
        isOptional ? 1 : 0,
        selectedByDefault ? 1 : 0,
        clientSelected ? 1 : 0,
        target.id,
        existing.id,
      ],
    );
    await addAuditLog(db, existing.id, actor, 'UPDATED', `Updated line item "${item.title}"`, now);
  } else {
    const nextPos = existing.items.length;
    await db.execute(
      `INSERT INTO quote_items (
        id, quote_id, position, category, title, description, quantity, unit_price,
        is_optional, selected_by_default, client_selected, created_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
      [
        uuidv4(),
        existing.id,
        nextPos,
        (item.category || 'Deliverable').trim(),
        item.title.trim(),
        (item.description || '').trim(),
        Number(item.quantity ?? 1),
        Number(item.unitPrice),
        isOptional ? 1 : 0,
        selectedByDefault ? 1 : 0,
        clientSelected ? 1 : 0,
        now,
      ],
    );
    await addAuditLog(db, existing.id, actor, 'UPDATED', `Added line item "${item.title}"`, now);
  }

  await db.execute(`UPDATE quotes SET updated_at = $1 WHERE id = $2`, [now, existing.id]);
  return getQuoteByIdForUser(db, userId, existing.id);
}

export async function removeLineItem(
  db: DbClient,
  userId: string,
  quoteId: string,
  lineItemId: string,
  actor = 'Claude MCP',
): Promise<QuoteDetail | null> {
  const existing = await getQuoteByIdForUser(db, userId, quoteId);
  if (!existing) return null;
  const target = existing.items.find((i) => i.id === lineItemId);
  if (!target) {
    throw new Error(`Line item ${lineItemId} not found in quote`);
  }
  const now = new Date().toISOString();
  await db.execute(`DELETE FROM quote_items WHERE id = $1 AND quote_id = $2`, [lineItemId, existing.id]);
  await db.execute(`UPDATE quotes SET updated_at = $1 WHERE id = $2`, [now, existing.id]);
  await addAuditLog(db, existing.id, actor, 'UPDATED', `Removed line item "${target.title}"`, now);
  return getQuoteByIdForUser(db, userId, existing.id);
}

export async function deleteQuote(db: DbClient, userId: string, quoteId: string): Promise<boolean> {
  const existing = await getQuoteByIdForUser(db, userId, quoteId);
  if (!existing) return false;
  await db.execute(`DELETE FROM quotes WHERE id = $1 AND user_id = $2`, [existing.id, userId]);
  return true;
}

export async function addComment(
  db: DbClient,
  quoteId: string,
  authorRole: 'CLIENT' | 'FOUNDER',
  authorName: string,
  body: string,
  markRevisionIfClient = false,
): Promise<void> {
  const now = new Date().toISOString();
  await db.execute(
    `INSERT INTO quote_comments (id, quote_id, author_role, author_name, body, created_at)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [uuidv4(), quoteId, authorRole, authorName.trim(), body.trim(), now],
  );

  if (markRevisionIfClient) {
    await db.execute(
      `UPDATE quotes SET status = CASE WHEN status IN ('SENT', 'DRAFT') THEN 'REVISION_REQUESTED' ELSE status END, updated_at = $1 WHERE id = $2`,
      [now, quoteId],
    );
  } else {
    await db.execute(`UPDATE quotes SET updated_at = $1 WHERE id = $2`, [now, quoteId]);
  }

  await addAuditLog(
    db,
    quoteId,
    authorRole === 'CLIENT' ? 'Client' : 'Founder',
    'COMMENT_ADDED',
    `${authorName.trim()}: ${body.trim().slice(0, 120)}`,
    now,
  );
}

export async function recordPublicQuoteView(db: DbClient, slug: string): Promise<QuoteDetail | null> {
  const quote = await getPublicQuoteBySlug(db, slug);
  if (!quote) return null;
  const now = new Date().toISOString();
  await db.execute(
    `UPDATE quotes SET view_count = view_count + 1, last_viewed_at = $1 WHERE id = $2`,
    [now, quote.id],
  );
  if (quote.viewCount === 0) {
    await addAuditLog(db, quote.id, 'Client', 'VIEWED_BY_CLIENT', 'Client opened live quote link for the first time.', now);
  }
  return getPublicQuoteBySlug(db, slug);
}

export async function togglePublicAddon(
  db: DbClient,
  slug: string,
  itemId: string,
  selected: boolean,
): Promise<QuoteDetail | null> {
  const quote = await getPublicQuoteBySlug(db, slug);
  if (!quote) return null;
  if (quote.status === 'APPROVED' || quote.status === 'DECLINED') {
    throw new Error('Cannot modify options after a quote has been finalized.');
  }
  const item = quote.items.find((i) => i.id === itemId);
  if (!item || !item.isOptional) {
    throw new Error('Only optional add-on items can be toggled by the client.');
  }
  const now = new Date().toISOString();
  await db.execute(
    `UPDATE quote_items SET client_selected = $1 WHERE id = $2 AND quote_id = $3`,
    [selected ? 1 : 0, itemId, quote.id],
  );
  await db.execute(`UPDATE quotes SET updated_at = $1 WHERE id = $2`, [now, quote.id]);
  await addAuditLog(
    db,
    quote.id,
    'Client',
    'ADDON_TOGGLED',
    `${selected ? 'Selected' : 'Unchecked'} optional add-on "${item.title}"`,
    now,
  );
  return getPublicQuoteBySlug(db, slug);
}

export async function approvePublicQuote(
  db: DbClient,
  slug: string,
  input: {
    signedByName: string;
    signedByTitle: string;
    signedByEmail: string;
    signatureData: string;
    signatureType: 'DRAW' | 'TYPE';
    selectedOptionalItemIds?: string[];
    ipAddress?: string;
  },
): Promise<QuoteDetail | null> {
  const quote = await getPublicQuoteBySlug(db, slug);
  if (!quote) return null;
  if (quote.status === 'APPROVED') {
    throw new Error('Quote is already approved and signed.');
  }
  if (quote.status === 'DECLINED') {
    throw new Error('Declined quote cannot be approved without reopening.');
  }

  const now = new Date().toISOString();

  if (Array.isArray(input.selectedOptionalItemIds)) {
    const selectedSet = new Set(input.selectedOptionalItemIds);
    for (const item of quote.items) {
      if (item.isOptional) {
        await db.execute(
          `UPDATE quote_items SET client_selected = $1 WHERE id = $2`,
          [selectedSet.has(item.id) ? 1 : 0, item.id],
        );
      }
    }
  }

  const refreshed = await getPublicQuoteBySlug(db, slug);
  if (!refreshed) return null;
  const finalTotal = refreshed.totals.total;

  await db.execute(
    `UPDATE quotes SET
      status = 'APPROVED',
      signed_by_name = $1,
      signed_by_title = $2,
      signed_by_email = $3,
      signature_data = $4,
      signature_type = $5,
      signed_at = $6,
      signed_ip = $7,
      locked_total = $8,
      updated_at = $9
     WHERE id = $10`,
    [
      input.signedByName.trim(),
      input.signedByTitle.trim(),
      input.signedByEmail.trim(),
      input.signatureData,
      input.signatureType,
      now,
      input.ipAddress || 'remote-client',
      finalTotal,
      now,
      quote.id,
    ],
  );

  await addAuditLog(
    db,
    quote.id,
    'Client',
    'APPROVED_AND_SIGNED',
    `Signed by ${input.signedByName.trim()} (${input.signedByTitle.trim()}) — Locked total ${refreshed.currency} ${finalTotal.toFixed(2)}`,
    now,
  );

  return getPublicQuoteBySlug(db, slug);
}

export async function declinePublicQuote(
  db: DbClient,
  slug: string,
  authorName: string,
  reason: string,
): Promise<QuoteDetail | null> {
  const quote = await getPublicQuoteBySlug(db, slug);
  if (!quote) return null;
  if (quote.status === 'APPROVED') {
    throw new Error('Approved quote cannot be declined.');
  }
  const now = new Date().toISOString();
  await db.execute(`UPDATE quotes SET status = 'DECLINED', updated_at = $1 WHERE id = $2`, [now, quote.id]);
  if (reason.trim()) {
    await db.execute(
      `INSERT INTO quote_comments (id, quote_id, author_role, author_name, body, created_at)
       VALUES ($1, $2, 'CLIENT', $3, $4, $5)`,
      [uuidv4(), quote.id, authorName.trim() || quote.clientName, `Declined: ${reason.trim()}`, now],
    );
  }
  await addAuditLog(
    db,
    quote.id,
    'Client',
    'DECLINED',
    reason.trim() ? `Declined by client: ${reason.trim()}` : 'Declined by client.',
    now,
  );
  return getPublicQuoteBySlug(db, slug);
}

export function formatMoney(amount: number, currency: CurrencyCode = 'USD'): string {
  const symbols: Record<CurrencyCode, string> = {
    USD: '$',
    INR: '₹',
    EUR: '€',
    GBP: '£',
  };
  return `${symbols[currency] || '$'}${Number(amount || 0).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

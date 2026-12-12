import { McpServer, ResourceTemplate } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import type { DbClient } from './db.js';
import type { UserRecord } from './auth.js';
import {
  addComment,
  createQuote,
  formatMoney,
  getQuoteByIdForUser,
  listQuotesForUser,
  removeLineItem,
  updateQuote,
  upsertLineItem,
  type QuoteDetail,
} from './quotes-service.js';

function quoteLinks(quote: QuoteDetail, baseUrl: string) {
  const cleanBase = baseUrl.replace(/\/+$/, '');
  return {
    editorUrl: `${cleanBase}/quotes/${quote.id}`,
    clientLiveUrl: `${cleanBase}/q/${quote.slug}`,
  };
}

function summarizeQuote(quote: QuoteDetail, baseUrl: string) {
  const links = quoteLinks(quote, baseUrl);
  return {
    id: quote.id,
    quoteNumber: quote.quoteNumber,
    slug: quote.slug,
    title: quote.title,
    status: quote.status,
    clientName: quote.clientName,
    clientEmail: quote.clientEmail,
    clientCompany: quote.clientCompany,
    currency: quote.currency,
    requiredSubtotal: quote.totals.requiredSubtotal,
    optionalSelectedSubtotal: quote.totals.optionalSelectedSubtotal,
    total: quote.totals.total,
    formattedTotal: formatMoney(quote.totals.total, quote.currency),
    viewCount: quote.viewCount,
    signedAt: quote.signedAt,
    signedByName: quote.signedByName,
    editorUrl: links.editorUrl,
    clientLiveUrl: links.clientLiveUrl,
    updatedAt: quote.updatedAt,
  };
}

export function createQuoteDeskMcpServer(db: DbClient, user: UserRecord, baseUrl: string): McpServer {
  const server = new McpServer({
    name: 'quotedesk-mcp',
    version: '1.0.0',
  });

  server.registerTool(
    'create_quote',
    {
      title: 'Create Client Quote / Proposal',
      description:
        'Create a structured, client-ready quote in QuoteDesk from messy notes, transcripts, emails, or project briefs. Supports required deliverables and optional client-selectable add-ons. Lands in the founder editor and optionally publishes a live public approval & e-signature link.',
      inputSchema: {
        title: z.string().min(2).describe('Short clear title of the quote/engagement, e.g. "Acme Corp — Q3 Analytics Revamp"'),
        summary: z.string().min(5).describe('Executive summary of the problem, proposed solution, and outcome for the client'),
        clientName: z.string().min(1).describe('Primary client contact full name'),
        clientEmail: z.string().optional().describe('Client email address if known'),
        clientCompany: z.string().min(1).describe('Client company or organization name'),
        currency: z.enum(['USD', 'INR', 'EUR', 'GBP']).optional().describe('Quote currency code (defaults to USD)'),
        discountPercent: z.number().min(0).max(100).optional().describe('Optional percentage discount (0-100)'),
        taxPercent: z.number().min(0).max(100).optional().describe('Optional tax percentage (0-100)'),
        validUntil: z.string().optional().describe('Expiration date YYYY-MM-DD (defaults to 14 days from today)'),
        timeline: z.string().optional().describe('Delivery schedule / milestone timeline summary'),
        terms: z.string().optional().describe('Payment & legal terms (e.g., 50% upfront, 50% on delivery)'),
        internalNotes: z.string().optional().describe('Private internal notes for the founder (never shown on public client link)'),
        publishImmediately: z
          .boolean()
          .optional()
          .describe('If true, status becomes SENT immediately; if false/omitted, lands as DRAFT for human review first'),
        lineItems: z
          .array(
            z.object({
              category: z.string().optional().describe('Category badge, e.g. "Core Build", "Discovery", "Optional Add-On"'),
              title: z.string().min(1).describe('Deliverable or line item name'),
              description: z.string().optional().describe('Detailed scope description for this line item'),
              quantity: z.number().positive().optional().describe('Quantity or units/months/hours (default 1)'),
              unitPrice: z.number().min(0).describe('Unit price in the quote currency'),
              isOptional: z
                .boolean()
                .optional()
                .describe('If true, client can toggle this add-on on/off on the live approval page'),
              selectedByDefault: z
                .boolean()
                .optional()
                .describe('When isOptional is true, whether this add-on is pre-checked by default'),
            }),
          )
          .min(1)
          .describe('At least 1 structured scope line item'),
      },
    },
    async (args) => {
      const quote = await createQuote(
        db,
        user.id,
        {
          title: args.title,
          summary: args.summary,
          clientName: args.clientName,
          clientEmail: args.clientEmail,
          clientCompany: args.clientCompany,
          currency: args.currency,
          discountPercent: args.discountPercent,
          taxPercent: args.taxPercent,
          validUntil: args.validUntil,
          timeline: args.timeline,
          terms: args.terms,
          internalNotes: args.internalNotes,
          status: args.publishImmediately ? 'SENT' : 'DRAFT',
          source: 'CLAUDE_MCP',
          lineItems: args.lineItems,
        },
        'Claude MCP',
      );

      const links = quoteLinks(quote, baseUrl);
      const summaryText = [
        `Created quote ${quote.quoteNumber} ("${quote.title}") for ${quote.clientCompany} [${quote.status}].`,
        `Total: ${formatMoney(quote.totals.total, quote.currency)} (${quote.items.length} line item(s)).`,
        `Founder Editor (edit & review): ${links.editorUrl}`,
        `Live Client Approval & E-Sign Link: ${links.clientLiveUrl}`,
      ].join('\n');

      return {
        content: [
          { type: 'text', text: summaryText },
          { type: 'text', text: JSON.stringify({ quote: summarizeQuote(quote, baseUrl), items: quote.items }, null, 2) },
        ],
      };
    },
  );

  server.registerTool(
    'list_quotes',
    {
      title: 'List Workspace Quotes',
      description:
        'List quotes in the QuoteDesk workspace, optionally filtered by status, including live totals, client view counts, and e-signature status.',
      inputSchema: {
        status: z
          .enum(['ALL', 'DRAFT', 'SENT', 'REVISION_REQUESTED', 'APPROVED', 'DECLINED'])
          .optional()
          .describe('Filter quotes by status (defaults to ALL)'),
      },
    },
    async ({ status }) => {
      const quotes = await listQuotesForUser(db, user.id, status || 'ALL');
      const summarized = quotes.map((q) => summarizeQuote(q, baseUrl));
      return {
        content: [
          {
            type: 'text',
            text:
              summarized.length === 0
                ? 'No quotes found in workspace.'
                : `Found ${summarized.length} quote(s):\n` +
                  summarized
                    .map(
                      (q) =>
                        `- ${q.quoteNumber} | ${q.title} | ${q.clientCompany} | ${q.status} | ${q.formattedTotal} | Views: ${q.viewCount} | ${q.clientLiveUrl}`,
                    )
                    .join('\n'),
          },
          { type: 'text', text: JSON.stringify(summarized, null, 2) },
        ],
      };
    },
  );

  server.registerTool(
    'get_quote',
    {
      title: 'Get Quote Details & Status',
      description:
        'Fetch full details of a quote (by quote ID, quote number like QD-2026-001, or URL slug), including line items, optional client selections, client revision comments, signature status, and audit trail.',
      inputSchema: {
        quoteId: z.string().min(1).describe('Quote ID, quoteNumber (e.g. QD-2026-001), or slug'),
      },
    },
    async ({ quoteId }) => {
      const quote = await getQuoteByIdForUser(db, user.id, quoteId);
      if (!quote) {
        return {
          isError: true,
          content: [{ type: 'text', text: `Quote "${quoteId}" not found in workspace.` }],
        };
      }
      const links = quoteLinks(quote, baseUrl);
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify({ ...quote, ...links }, null, 2),
          },
        ],
      };
    },
  );

  server.registerTool(
    'update_quote',
    {
      title: 'Update Quote Metadata or Status',
      description:
        'Update high-level quote fields (title, summary, client info, discountPercent, taxPercent, timeline, terms, validUntil, status) on an existing quote.',
      inputSchema: {
        quoteId: z.string().min(1).describe('Quote ID, quoteNumber, or slug'),
        title: z.string().optional(),
        summary: z.string().optional(),
        clientName: z.string().optional(),
        clientEmail: z.string().optional(),
        clientCompany: z.string().optional(),
        currency: z.enum(['USD', 'INR', 'EUR', 'GBP']).optional(),
        discountPercent: z.number().min(0).max(100).optional(),
        taxPercent: z.number().min(0).max(100).optional(),
        validUntil: z.string().optional(),
        timeline: z.string().optional(),
        terms: z.string().optional(),
        internalNotes: z.string().optional(),
        status: z.enum(['DRAFT', 'SENT', 'REVISION_REQUESTED', 'APPROVED', 'DECLINED']).optional(),
      },
    },
    async ({ quoteId, ...patch }) => {
      const updated = await updateQuote(db, user.id, quoteId, patch, 'Claude MCP');
      if (!updated) {
        return {
          isError: true,
          content: [{ type: 'text', text: `Quote "${quoteId}" not found.` }],
        };
      }
      return {
        content: [
          {
            type: 'text',
            text: `Updated ${updated.quoteNumber} (${updated.status}). New total: ${formatMoney(updated.totals.total, updated.currency)}.`,
          },
          { type: 'text', text: JSON.stringify(summarizeQuote(updated, baseUrl), null, 2) },
        ],
      };
    },
  );

  server.registerTool(
    'upsert_line_item',
    {
      title: 'Add or Update Quote Line Item',
      description:
        'Add a new deliverable/add-on line item to an existing quote, or update an existing line item if lineItemId is provided.',
      inputSchema: {
        quoteId: z.string().min(1).describe('Quote ID, quoteNumber, or slug'),
        lineItemId: z.string().optional().describe('Provide existing lineItemId to update, or omit to add a new line item'),
        category: z.string().optional().describe('Category label'),
        title: z.string().min(1).describe('Line item title'),
        description: z.string().optional().describe('Line item description'),
        quantity: z.number().positive().optional().describe('Quantity (default 1)'),
        unitPrice: z.number().min(0).describe('Unit price'),
        isOptional: z.boolean().optional().describe('Whether client can toggle this add-on'),
        selectedByDefault: z.boolean().optional().describe('Default selection if optional'),
      },
    },
    async ({ quoteId, ...item }) => {
      try {
        const updated = await upsertLineItem(db, user.id, quoteId, item, 'Claude MCP');
        if (!updated) {
          return {
            isError: true,
            content: [{ type: 'text', text: `Quote "${quoteId}" not found.` }],
          };
        }
        return {
          content: [
            {
              type: 'text',
              text: `Saved line item "${item.title}" on ${updated.quoteNumber}. Updated total: ${formatMoney(updated.totals.total, updated.currency)}.`,
            },
            { type: 'text', text: JSON.stringify({ items: updated.items, totals: updated.totals }, null, 2) },
          ],
        };
      } catch (err) {
        return {
          isError: true,
          content: [{ type: 'text', text: err instanceof Error ? err.message : 'Failed to upsert line item' }],
        };
      }
    },
  );

  server.registerTool(
    'remove_line_item',
    {
      title: 'Remove Quote Line Item',
      description: 'Remove a specific line item from a quote and recalculate totals.',
      inputSchema: {
        quoteId: z.string().min(1).describe('Quote ID, quoteNumber, or slug'),
        lineItemId: z.string().min(1).describe('ID of the line item to remove'),
      },
    },
    async ({ quoteId, lineItemId }) => {
      try {
        const updated = await removeLineItem(db, user.id, quoteId, lineItemId, 'Claude MCP');
        if (!updated) {
          return {
            isError: true,
            content: [{ type: 'text', text: `Quote "${quoteId}" not found.` }],
          };
        }
        return {
          content: [
            {
              type: 'text',
              text: `Removed line item from ${updated.quoteNumber}. Updated total: ${formatMoney(updated.totals.total, updated.currency)}.`,
            },
          ],
        };
      } catch (err) {
        return {
          isError: true,
          content: [{ type: 'text', text: err instanceof Error ? err.message : 'Failed to remove line item' }],
        };
      }
    },
  );

  server.registerTool(
    'publish_quote',
    {
      title: 'Publish Live Client Approval Link',
      description:
        'Transition a quote to SENT status and return the live public client approval & e-signature link.',
      inputSchema: {
        quoteId: z.string().min(1).describe('Quote ID, quoteNumber, or slug'),
      },
    },
    async ({ quoteId }) => {
      const updated = await updateQuote(db, user.id, quoteId, { status: 'SENT' }, 'Claude MCP');
      if (!updated) {
        return {
          isError: true,
          content: [{ type: 'text', text: `Quote "${quoteId}" not found.` }],
        };
      }
      const links = quoteLinks(updated, baseUrl);
      return {
        content: [
          {
            type: 'text',
            text: `Quote ${updated.quoteNumber} is now LIVE (${updated.status}).\nClient Approval Link: ${links.clientLiveUrl}\nFounder Editor Link: ${links.editorUrl}`,
          },
        ],
      };
    },
  );

  server.registerTool(
    'reply_to_client',
    {
      title: 'Reply to Client Revision Thread',
      description:
        'Post a founder response in the public client quote thread (for answering questions or clarifying revisions).',
      inputSchema: {
        quoteId: z.string().min(1).describe('Quote ID, quoteNumber, or slug'),
        message: z.string().min(1).describe('Reply text visible to the client on the quote page'),
      },
    },
    async ({ quoteId, message }) => {
      const existing = await getQuoteByIdForUser(db, user.id, quoteId);
      if (!existing) {
        return {
          isError: true,
          content: [{ type: 'text', text: `Quote "${quoteId}" not found.` }],
        };
      }
      await addComment(db, existing.id, 'FOUNDER', user.name, message, false);
      const links = quoteLinks(existing, baseUrl);
      return {
        content: [
          {
            type: 'text',
            text: `Posted founder reply on ${existing.quoteNumber}. Client link: ${links.clientLiveUrl}`,
          },
        ],
      };
    },
  );

  server.registerResource(
    'workspace-summary',
    'quotedesk://workspace/summary',
    {
      title: 'QuoteDesk Workspace Pipeline Summary',
      description: 'Live pipeline overview of all quotes, statuses, and total pipeline value.',
      mimeType: 'application/json',
    },
    async (uri) => {
      const quotes = await listQuotesForUser(db, user.id, 'ALL');
      return {
        contents: [
          {
            uri: uri.href,
            mimeType: 'application/json',
            text: JSON.stringify(
              {
                workspace: user.companyName,
                owner: user.name,
                totalQuotes: quotes.length,
                quotes: quotes.map((q) => summarizeQuote(q, baseUrl)),
              },
              null,
              2,
            ),
          },
        ],
      };
    },
  );

  server.registerResource(
    'quote-detail',
    new ResourceTemplate('quotedesk://quotes/{slug}', {
      list: async () => {
        const quotes = await listQuotesForUser(db, user.id, 'ALL');
        return {
          resources: quotes.map((q) => ({
            uri: `quotedesk://quotes/${q.slug}`,
            name: `${q.quoteNumber} — ${q.title}`,
            description: `${q.clientCompany} (${q.status})`,
            mimeType: 'application/json',
          })),
        };
      },
    }),
    {
      title: 'Individual Quote Record',
      description: 'Complete structured quote, line items, client selections, comments, and audit log.',
      mimeType: 'application/json',
    },
    async (uri, { slug }) => {
      const slugValue = Array.isArray(slug) ? slug[0] : slug;
      const quote = await getQuoteByIdForUser(db, user.id, slugValue);
      return {
        contents: [
          {
            uri: uri.href,
            mimeType: 'application/json',
            text: JSON.stringify(quote || { error: 'Not found' }, null, 2),
          },
        ],
      };
    },
  );

  server.registerPrompt(
    'create-quote-from-notes',
    {
      title: 'Turn Raw Call Notes into a QuoteDesk Proposal',
      description: 'Paste messy client call notes, an email thread, or a screenshot brief and turn it into a structured QuoteDesk proposal.',
      argsSchema: {
        notes: z.string().describe('Raw discovery call notes, Slack/email thread, or project brief'),
      },
    },
    async ({ notes }) => ({
      messages: [
        {
          role: 'user',
          content: {
            type: 'text',
            text: `Convert these raw client notes into a structured, high-converting B2B quote and save it to QuoteDesk using the create_quote tool (include core deliverables plus 1-2 optional add-ons clients can toggle):\n\n${notes}`,
          },
        },
      ],
    }),
  );

  server.registerPrompt(
    'follow-up-pending-quotes',
    {
      title: 'Review Pending & Revision Quotes',
      description: 'Check QuoteDesk for open proposals, client views, and unanswered revision questions.',
    },
    async () => ({
      messages: [
        {
          role: 'user',
          content: {
            type: 'text',
            text: 'Call list_quotes on QuoteDesk, highlight any SENT or REVISION_REQUESTED quotes, summarize client views or comments, and suggest crisp follow-up actions.',
          },
        },
      ],
    }),
  );

  return server;
}

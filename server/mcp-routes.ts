import type { Express, Request, Response } from 'express';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { SSEServerTransport } from '@modelcontextprotocol/sdk/server/sse.js';
import { config } from './config.js';
import type { DbClient } from './db.js';
import { findDefaultWorkspaceUser, findUserByMcpKey, type UserRecord } from './auth.js';
import { createQuoteDeskMcpServer } from './mcp-server.js';

export function resolvePublicBaseUrl(req: Request): string {
  const protoHeader = req.headers['x-forwarded-proto'];
  const hostHeader = req.headers['x-forwarded-host'] || req.headers.host;
  if (hostHeader) {
    const proto = typeof protoHeader === 'string' ? protoHeader.split(',')[0].trim() : req.protocol || 'http';
    return `${proto}://${hostHeader}`.replace(/\/+$/, '');
  }
  return config.appBaseUrl;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderMcpBrowserInfoPage(endpointUrl: string, workspaceName: string): string {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>QuoteDesk Remote MCP Server</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; background: #0b1020; color: #e2e8f0; margin: 0; padding: 32px 16px; }
    .card { max-width: 720px; margin: 0 auto; background: #121a30; border: 1px solid #263354; border-radius: 16px; padding: 28px; box-shadow: 0 20px 50px rgba(0,0,0,0.4); }
    .badge { display: inline-block; padding: 4px 10px; border-radius: 999px; font-size: 12px; font-weight: 600; background: #0f3d2e; color: #34d399; border: 1px solid #10b98155; }
    h1 { margin: 14px 0 8px; font-size: 24px; color: #fff; }
    p { color: #94a3b8; line-height: 1.6; }
    code, pre { background: #090d19; border: 1px solid #23304f; border-radius: 10px; color: #38bdf8; }
    code { padding: 2px 6px; }
    pre { padding: 14px; overflow-x: auto; font-size: 13px; }
    ol { color: #cbd5e1; line-height: 1.7; padding-left: 20px; }
    a { color: #60a5fa; }
  </style>
</head>
<body>
  <div class="card">
    <span class="badge">MCP Streamable HTTP • Zero AI Inside</span>
    <h1>QuoteDesk Remote MCP Endpoint</h1>
    <p>Workspace: <strong>${escapeHtml(workspaceName)}</strong></p>
    <p>This URL is a live Model Context Protocol (MCP) server built for Claude. Paste this URL directly into Claude instead of opening it as a webpage:</p>
    <pre>${escapeHtml(endpointUrl)}</pre>
    <ol>
      <li>Open <strong>Claude</strong> (claude.ai or Claude Desktop) &rarr; <strong>Settings</strong> &rarr; <strong>Connectors</strong>.</li>
      <li>Click <strong>Add custom connector</strong>, name it <code>QuoteDesk</code>, paste the URL above, and leave auth empty (None).</li>
      <li>Ask Claude: <em>"Turn these call notes into a QuoteDesk proposal for Acme Corp with 2 core deliverables and 1 optional add-on."</em></li>
    </ol>
    <p>Exposed MCP Tools: <code>create_quote</code>, <code>list_quotes</code>, <code>get_quote</code>, <code>update_quote</code>, <code>upsert_line_item</code>, <code>remove_line_item</code>, <code>publish_quote</code>, <code>reply_to_client</code>.</p>
    <p><a href="/">Open QuoteDesk Web App &rarr;</a></p>
  </div>
</body>
</html>`;
}

export function registerMcpRoutes(app: Express, getDbFn: () => Promise<DbClient>): void {
  const sseSessions = new Map<string, { transport: SSEServerTransport; closeServer: () => Promise<void> }>();

  async function resolveWorkspaceUser(req: Request, db: DbClient): Promise<UserRecord | null> {
    const rawKey = req.params.mcpKey;
    const mcpKey = Array.isArray(rawKey) ? rawKey[0] : rawKey;
    if (mcpKey) {
      return findUserByMcpKey(db, mcpKey);
    }
    return findDefaultWorkspaceUser(db);
  }

  async function handleStreamableMcp(req: Request, res: Response): Promise<void> {
    const db = await getDbFn();
    const user = await resolveWorkspaceUser(req, db);
    if (!user) {
      res.status(404).json({
        jsonrpc: '2.0',
        error: { code: -32001, message: 'Workspace MCP key not found.' },
        id: null,
      });
      return;
    }

    const baseUrl = resolvePublicBaseUrl(req);
    const fullEndpointUrl = `${baseUrl}${req.originalUrl.split('?')[0]}`;

    // Friendly page if a human visits the MCP URL directly in a browser
    const accept = (req.headers.accept || '').toLowerCase();
    if (req.method === 'GET' && !accept.includes('text/event-stream')) {
      if (accept.includes('text/html')) {
        res.status(200).type('html').send(renderMcpBrowserInfoPage(fullEndpointUrl, user.companyName));
        return;
      }
      res.status(200).json({
        name: 'quotedesk-mcp',
        transport: 'streamable-http',
        workspace: user.companyName,
        aiInside: false,
        endpoint: fullEndpointUrl,
        tools: [
          'create_quote',
          'list_quotes',
          'get_quote',
          'update_quote',
          'upsert_line_item',
          'remove_line_item',
          'publish_quote',
          'reply_to_client',
        ],
      });
      return;
    }

    const mcpServer = createQuoteDeskMcpServer(db, user, baseUrl);
    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
      enableJsonResponse: true,
    });

    let closed = false;
    const cleanup = () => {
      if (closed) return;
      closed = true;
      void transport.close().catch(() => {});
      void mcpServer.close().catch(() => {});
    };

    res.on('close', cleanup);

    try {
      await mcpServer.connect(transport);
      await transport.handleRequest(req, res, req.method === 'POST' ? req.body : undefined);
    } catch (err) {
      console.error('MCP Streamable HTTP error:', err);
      if (!res.headersSent) {
        res.status(500).json({
          jsonrpc: '2.0',
          error: {
            code: -32603,
            message: err instanceof Error ? err.message : 'Internal MCP error',
          },
          id: null,
        });
      }
      cleanup();
    }
  }

  // Primary Streamable HTTP MCP endpoints (default demo workspace + per-user scoped URL)
  app.all('/mcp', handleStreamableMcp);
  app.all('/mcp/u/:mcpKey', handleStreamableMcp);

  // Legacy HTTP+SSE compatibility endpoints for older MCP clients
  async function handleLegacySse(req: Request, res: Response): Promise<void> {
    const db = await getDbFn();
    const user = await resolveWorkspaceUser(req, db);
    if (!user) {
      res.status(404).json({ error: 'Workspace MCP key not found' });
      return;
    }

    const baseUrl = resolvePublicBaseUrl(req);
    const mcpServer = createQuoteDeskMcpServer(db, user, baseUrl);
    const transport = new SSEServerTransport('/messages', res);

    sseSessions.set(transport.sessionId, {
      transport,
      closeServer: async () => {
        await mcpServer.close();
      },
    });

    res.on('close', () => {
      const session = sseSessions.get(transport.sessionId);
      if (session) {
        sseSessions.delete(transport.sessionId);
        void session.closeServer().catch(() => {});
      }
    });

    await mcpServer.connect(transport);
  }

  app.get('/sse', handleLegacySse);
  app.get('/sse/u/:mcpKey', handleLegacySse);

  app.post('/messages', async (req: Request, res: Response) => {
    const sessionId = typeof req.query.sessionId === 'string' ? req.query.sessionId : '';
    const session = sseSessions.get(sessionId);
    if (!session) {
      res.status(404).json({ error: 'Unknown SSE sessionId' });
      return;
    }
    await session.transport.handlePostMessage(req, res, req.body);
  });
}

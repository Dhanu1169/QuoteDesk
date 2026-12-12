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
    * { box-sizing: border-box; }
    body {
      font-family: 'Inter', system-ui, -apple-system, sans-serif;
      background-color: #0b1120;
      background-image:
        radial-gradient(at 15% 15%, rgba(79, 70, 229, 0.3) 0px, transparent 52%),
        radial-gradient(at 85% 20%, rgba(14, 165, 233, 0.22) 0px, transparent 48%),
        radial-gradient(at 70% 88%, rgba(16, 185, 129, 0.16) 0px, transparent 50%);
      color: #e2e8f0;
      margin: 0;
      min-height: 100vh;
      padding: 40px 16px;
    }
    .bar {
      position: fixed; top: 0; left: 0; right: 0; height: 3px;
      background: linear-gradient(90deg, #4f46e5, #8b5cf6, #0ea5e9, #10b981, #4f46e5);
    }
    .card {
      max-width: 680px;
      margin: 16px auto;
      background: rgba(17, 25, 45, 0.84);
      backdrop-filter: blur(16px);
      border: 1px solid rgba(148, 163, 184, 0.2);
      border-radius: 20px;
      padding: 32px;
      box-shadow: inset 0 1px 0 rgba(255,255,255,0.08), 0 24px 60px rgba(0, 0, 0, 0.5);
    }
    .badge {
      display: inline-flex; align-items: center; gap: 8px;
      padding: 5px 12px; border-radius: 999px;
      font-size: 12px; font-weight: 600;
      background: rgba(16, 185, 129, 0.14); color: #6ee7b7; border: 1px solid rgba(16, 185, 129, 0.35);
    }
    .dot { width: 7px; height: 7px; border-radius: 999px; background: #34d399; box-shadow: 0 0 8px #34d399; }
    h1 { margin: 16px 0 6px; font-size: 24px; letter-spacing: -0.02em; color: #fff; }
    p { color: #94a3b8; line-height: 1.6; font-size: 14px; }
    .url-box {
      display: flex; align-items: center; justify-content: space-between; gap: 10px;
      background: #070b15; border: 1px solid #263354; border-radius: 12px; padding: 12px 14px; margin: 14px 0;
    }
    .url-text { font-family: ui-monospace, SFMono-Regular, monospace; font-size: 13px; color: #7dd3fc; word-break: break-all; }
    .copy-btn {
      background: #4f46e5; color: #fff; border: 0; border-radius: 8px; padding: 7px 12px;
      font-size: 12px; font-weight: 600; cursor: pointer; flex-shrink: 0;
    }
    .copy-btn:hover { background: #4338ca; }
    code { background: #0b1224; border: 1px solid #263354; border-radius: 7px; color: #7dd3fc; padding: 2px 7px; font-size: 12px; }
    ol { color: #cbd5e1; line-height: 1.8; padding-left: 20px; font-size: 14px; }
    .tools { display: flex; flex-wrap: wrap; gap: 7px; margin: 12px 0 20px; }
    a.cta {
      display: inline-block; text-decoration: none; font-size: 13px; font-weight: 600;
      color: #fff; background: rgba(255,255,255,0.08); border: 1px solid rgba(255,255,255,0.16);
      padding: 9px 14px; border-radius: 10px;
    }
    a.cta:hover { background: rgba(255,255,255,0.15); }
  </style>
</head>
<body>
  <div class="bar"></div>
  <div class="card">
    <span class="badge"><span class="dot"></span> MCP Streamable HTTP • Zero AI Inside</span>
    <h1>QuoteDesk Remote MCP Endpoint</h1>
    <p>Workspace: <strong style="color:#fff">${escapeHtml(workspaceName)}</strong></p>
    <p>Paste this URL into <strong>Claude &rarr; Settings &rarr; Connectors</strong> instead of browsing it directly:</p>
    <div class="url-box">
      <span class="url-text" id="mcp-url">${escapeHtml(endpointUrl)}</span>
      <button class="copy-btn" onclick="navigator.clipboard.writeText(document.getElementById('mcp-url').textContent);this.textContent='Copied!';setTimeout(()=>this.textContent='Copy URL',1600)">Copy URL</button>
    </div>
    <ol>
      <li>Open <strong>Claude</strong> &rarr; <strong>Settings</strong> &rarr; <strong>Connectors</strong> &rarr; <strong>Add custom connector</strong>.</li>
      <li>Name it <code>QuoteDesk</code>, paste the URL above, leave Authentication blank (None), and click <strong>Add</strong>.</li>
      <li>Ask Claude: <em>"Create a proposal in QuoteDesk from these notes with 2 deliverables and 1 optional add-on."</em></li>
    </ol>
    <div class="tools">
      <code>create_quote</code><code>list_quotes</code><code>get_quote</code><code>update_quote</code>
      <code>upsert_line_item</code><code>remove_line_item</code><code>publish_quote</code><code>reply_to_client</code>
    </div>
    <a class="cta" href="/">Open QuoteDesk Web App &rarr;</a>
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

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { config } from './config.js';
import { getDb, type DbClient } from './db.js';
import { seedDemoWorkspace } from './seed.js';
import { registerMcpRoutes } from './mcp-routes.js';
import { createApiRouter } from './api-routes.js';

export function createApp(getDbFn: () => Promise<DbClient> = getDb) {
  const app = express();
  app.set('trust proxy', 1);

  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginResourcePolicy: false,
    }),
  );

  app.use(
    cors({
      origin: true,
      credentials: true,
      exposedHeaders: ['mcp-session-id'],
    }),
  );

  app.use(express.json({ limit: '4mb' }));

  // Remote MCP routes (/mcp, /mcp/u/:mcpKey, /sse, /messages)
  registerMcpRoutes(app, getDbFn);

  // REST API routes
  app.use('/api', createApiRouter(getDbFn));

  // Serve built React frontend if present
  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const candidateDistPaths = [
    path.resolve(__dirname, '../../client/dist'),
    path.resolve(process.cwd(), 'client/dist'),
  ];
  const clientDist = candidateDistPaths.find((p) => fs.existsSync(path.join(p, 'index.html')));

  if (clientDist) {
    app.use(express.static(clientDist));
    app.use((req, res, next) => {
      if (req.method !== 'GET') {
        next();
        return;
      }
      if (
        req.path.startsWith('/api') ||
        req.path.startsWith('/mcp') ||
        req.path.startsWith('/sse') ||
        req.path.startsWith('/messages')
      ) {
        next();
        return;
      }
      res.sendFile(path.join(clientDist, 'index.html'));
    });
  } else {
    app.get('/', (_req, res) => {
      res.json({
        name: 'QuoteDesk API & MCP Server',
        aiInside: false,
        hint: 'Run the Vite frontend in /client or build it with `npm run build`.',
      });
    });
  }

  return app;
}

const isEntrypoint =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isEntrypoint) {
  const start = async () => {
    const db = await getDb();
    await seedDemoWorkspace(db);
    const app = createApp(() => Promise.resolve(db));
    app.listen(config.port, '0.0.0.0', () => {
      console.log(`QuoteDesk running on http://localhost:${config.port}`);
      console.log(`Remote MCP endpoint: http://localhost:${config.port}/mcp`);
      console.log(`Demo login: ${config.demoEmail} / ${config.demoPassword}`);
      console.log(`AI inside app: ${config.aiInside}`);
    });
  };
  start().catch((err) => {
    console.error('Failed to start QuoteDesk:', err);
    process.exit(1);
  });
}

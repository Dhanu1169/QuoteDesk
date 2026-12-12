import http from 'node:http';
import type { AddressInfo } from 'node:net';
import request from 'supertest';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createDbClient, type DbClient } from '../server/db.js';
import { seedDemoWorkspace } from '../server/seed.js';
import { createApp } from '../server/index.js';

describe('Remote MCP Streamable HTTP End-to-End Flow', () => {
  let db: DbClient;
  let server: http.Server;
  let baseUrl: string;

  beforeEach(async () => {
    db = await createDbClient(':memory:');
    await seedDemoWorkspace(db);
    const app = createApp(() => Promise.resolve(db));
    server = http.createServer(app);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const addr = server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  afterEach(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await db.close();
  });

  it('connects via official MCP Client, creates a quote from Claude, edits in web API, signs publicly, and reads approval back in Claude', async () => {
    const client = new Client({ name: 'claude-sim-test', version: '1.0.0' });
    const transport = new StreamableHTTPClientTransport(new URL(`${baseUrl}/mcp`));
    await client.connect(transport);

    // 1. Discover tools, resources, prompts
    const toolsList = await client.listTools();
    const toolNames = toolsList.tools.map((t) => t.name);
    expect(toolNames).toContain('create_quote');
    expect(toolNames).toContain('list_quotes');
    expect(toolNames).toContain('get_quote');
    expect(toolNames).toContain('publish_quote');
    expect(toolNames).toContain('upsert_line_item');

    const resources = await client.listResources();
    expect(resources.resources.some((r) => r.uri === 'quotedesk://workspace/summary')).toBe(true);

    const prompts = await client.listPrompts();
    expect(prompts.prompts.some((p) => p.name === 'create-quote-from-notes')).toBe(true);

    // 2. Claude creates a quote from messy notes
    const createResult = await client.callTool({
      name: 'create_quote',
      arguments: {
        title: 'Beacon Health — HIPAA Intake Integration',
        summary: 'Connect patient intake questionnaires directly to Beacon EHR.',
        clientName: 'Dr. Maya Patel',
        clientEmail: 'maya@beaconhealth.org',
        clientCompany: 'Beacon Health',
        currency: 'USD',
        publishImmediately: false,
        lineItems: [
          {
            category: 'Core Build',
            title: 'HL7/FHIR Sync Worker',
            quantity: 1,
            unitPrice: 4000,
            isOptional: false,
          },
        ],
      },
    });
    expect(createResult.isError).not.toBe(true);
    const createdJson = JSON.parse((createResult.content[1] as { text: string }).text);
    const quoteId = createdJson.quote.id as string;
    const slug = createdJson.quote.slug as string;
    expect(createdJson.quote.status).toBe('DRAFT');

    // 3. Claude adds an optional add-on and publishes
    const addonRes = await client.callTool({
      name: 'upsert_line_item',
      arguments: {
        quoteId,
        category: 'Optional Add-On',
        title: 'Automated SMS Appointment Reminders',
        quantity: 1,
        unitPrice: 750,
        isOptional: true,
        selectedByDefault: false,
      },
    });
    expect(addonRes.isError).not.toBe(true);

    const pubRes = await client.callTool({
      name: 'publish_quote',
      arguments: { quoteId },
    });
    expect(pubRes.isError).not.toBe(true);

    // 4. Founder signs in to web app and adjusts core deliverable price from 4000 to 4500
    const authRes = await request(baseUrl).post('/api/auth/demo');
    const token = authRes.body.token as string;
    const loadedQuote = await request(baseUrl)
      .get(`/api/quotes/${quoteId}`)
      .set('Authorization', `Bearer ${token}`);
    const items = loadedQuote.body.quote.items;
    items[0].unitPrice = 4500;

    const founderEditRes = await request(baseUrl)
      .put(`/api/quotes/${quoteId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ lineItems: items });
    expect(founderEditRes.status).toBe(200);
    expect(founderEditRes.body.quote.totals.total).toBe(4500);

    // 5. Real client opens public URL, toggles SMS add-on ON, and signs!
    const optItem = items.find((i: { isOptional: boolean }) => i.isOptional);
    await request(baseUrl)
      .post(`/api/public/quotes/${slug}/toggle-addon`)
      .send({ itemId: optItem.id, selected: true })
      .expect(200);

    await request(baseUrl)
      .post(`/api/public/quotes/${slug}/approve`)
      .send({
        signedByName: 'Dr. Maya Patel',
        signedByTitle: 'Medical Director',
        signedByEmail: 'maya@beaconhealth.org',
        signatureData: 'Dr. Maya Patel',
        signatureType: 'TYPE',
        selectedOptionalItemIds: [optItem.id],
      })
      .expect(200);

    // 6. Claude checks status later via get_quote MCP tool
    const statusRes = await client.callTool({
      name: 'get_quote',
      arguments: { quoteId },
    });
    const finalQuote = JSON.parse((statusRes.content[0] as { text: string }).text);
    expect(finalQuote.status).toBe('APPROVED');
    expect(finalQuote.signedByName).toBe('Dr. Maya Patel');
    expect(finalQuote.lockedTotal).toBe(5250); // 4500 + 750

    await transport.close();
  });

  it('serves a friendly HTML info page when a human opens /mcp in a browser', async () => {
    const res = await request(baseUrl).get('/mcp').set('Accept', 'text/html');
    expect(res.status).toBe(200);
    expect(res.text).toContain('QuoteDesk Remote MCP Endpoint');
    expect(res.text).toContain('Zero AI Inside');
  });
});

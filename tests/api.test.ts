import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createDbClient, type DbClient } from '../server/db.js';
import { seedDemoWorkspace } from '../server/seed.js';
import { createApp } from '../server/index.js';

describe('QuoteDesk REST API & Public Client Workflow', () => {
  let db: DbClient;
  let app: ReturnType<typeof createApp>;

  beforeEach(async () => {
    db = await createDbClient(':memory:');
    await seedDemoWorkspace(db);
    app = createApp(() => Promise.resolve(db));
  });

  afterEach(async () => {
    await db.close();
  });

  it('reports aiInside=false on /api/health', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.aiInside).toBe(false);
    expect(res.body.aiProviders).toEqual([]);
  });

  it('supports demo login, founder edits, public add-on toggling, revisions, and legal e-signing', async () => {
    // 1. Login with demo test credentials
    const loginRes = await request(app).post('/api/auth/login').send({
      email: 'demo@quotedesk.app',
      password: 'VolopayDemo2026!',
    });
    expect(loginRes.status).toBe(200);
    const token = loginRes.body.token as string;
    expect(token).toBeTruthy();

    // 2. Create a quote as founder (or verify seeded)
    const createRes = await request(app)
      .post('/api/quotes')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Helios Cloud Migration SOW',
        summary: 'Zero-downtime PostgreSQL and Kubernetes migration.',
        clientName: 'Liam Park',
        clientEmail: 'liam@helios.dev',
        clientCompany: 'Helios Systems',
        currency: 'USD',
        discountPercent: 10,
        taxPercent: 0,
        internalNotes: 'SECRET_FOUNDER_MARGIN_NOTE',
        status: 'DRAFT',
        lineItems: [
          {
            category: 'Core',
            title: 'Database Migration',
            quantity: 1,
            unitPrice: 2000,
            isOptional: false,
          },
          {
            category: 'Add-On',
            title: '24/7 Cutover Support',
            quantity: 1,
            unitPrice: 500,
            isOptional: true,
            selectedByDefault: false,
          },
        ],
      });
    expect(createRes.status).toBe(201);
    const quoteId = createRes.body.quote.id as string;
    const slug = createRes.body.quote.slug as string;
    expect(createRes.body.quote.totals.total).toBe(1800); // 2000 - 10%

    // 3. Founder edits pricing & publishes
    const updatedItems = createRes.body.quote.items.map((it: { id: string; title: string; unitPrice: number; isOptional: boolean; selectedByDefault: boolean; clientSelected: boolean; quantity: number; category: string; description: string }) => ({
      ...it,
      unitPrice: it.isOptional ? 600 : 3000,
    }));
    const editRes = await request(app)
      .put(`/api/quotes/${quoteId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        status: 'SENT',
        lineItems: updatedItems,
      });
    expect(editRes.status).toBe(200);
    expect(editRes.body.quote.status).toBe('SENT');
    expect(editRes.body.quote.totals.total).toBe(2700); // 3000 - 10%

    // 4. Real client visits public link without auth -> internalNotes stripped!
    const publicRes = await request(app).get(`/api/public/quotes/${slug}`);
    expect(publicRes.status).toBe(200);
    expect(publicRes.body.quote.internalNotes).toBeUndefined();
    expect(publicRes.body.quote.viewCount).toBe(1);

    const optionalItem = publicRes.body.quote.items.find((i: { isOptional: boolean }) => i.isOptional);
    expect(optionalItem).toBeTruthy();

    // 5. Client toggles optional add-on ON -> 3000 + 600 = 3600 -> -10% = 3240
    const toggleRes = await request(app)
      .post(`/api/public/quotes/${slug}/toggle-addon`)
      .send({ itemId: optionalItem.id, selected: true });
    expect(toggleRes.status).toBe(200);
    expect(toggleRes.body.quote.totals.total).toBe(3240);

    // 6. Client posts a revision question
    const commentRes = await request(app)
      .post(`/api/public/quotes/${slug}/comments`)
      .send({ authorName: 'Liam Park', body: 'Does this cover staging RDS too?' });
    expect(commentRes.status).toBe(200);
    expect(commentRes.body.quote.status).toBe('REVISION_REQUESTED');

    // 7. Client approves & signs legally
    const approveRes = await request(app)
      .post(`/api/public/quotes/${slug}/approve`)
      .send({
        signedByName: 'Liam Park',
        signedByTitle: 'CTO',
        signedByEmail: 'liam@helios.dev',
        signatureData: 'Liam Park',
        signatureType: 'TYPE',
        selectedOptionalItemIds: [optionalItem.id],
      });
    expect(approveRes.status).toBe(200);
    expect(approveRes.body.quote.status).toBe('APPROVED');
    expect(approveRes.body.quote.lockedTotal).toBe(3240);

    // 8. Cannot toggle add-on once approved
    const lockedToggleRes = await request(app)
      .post(`/api/public/quotes/${slug}/toggle-addon`)
      .send({ itemId: optionalItem.id, selected: false });
    expect(lockedToggleRes.status).toBe(400);
  });
});

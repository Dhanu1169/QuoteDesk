import { v4 as uuidv4 } from 'uuid';
import { config } from './config.js';
import type { DbClient } from './db.js';
import { createUser, findUserByEmail } from './auth.js';
import { addAuditLog, createQuote } from './quotes-service.js';

export async function seedDemoWorkspace(db: DbClient): Promise<void> {
  const existing = await findUserByEmail(db, config.demoEmail);
  if (existing) {
    return;
  }

  const demoUser = await createUser(db, {
    email: config.demoEmail,
    name: 'Dhanu Reddy',
    companyName: 'Apex Product Studio',
    password: config.demoPassword,
    mcpKey: 'qd_volopay_demo_workspace',
  });

  // 1. Live SENT quote ready for Volopay evaluator to test live client toggling & e-signing
  await createQuote(
    db,
    demoUser.id,
    {
      slug: 'nimbus-logistics-fleet-portal',
      title: 'Nimbus Logistics — Fleet Telemetry & Billing Portal',
      summary:
        'Turnkey web portal to unify GPS fleet mileage logs, automated monthly client invoicing exports, and dispatch alerts across 120 vehicles.',
      clientName: 'Priya Sharma',
      clientEmail: 'priya@nimbuslogistics.io',
      clientCompany: 'Nimbus Logistics Pvt Ltd',
      currency: 'USD',
      discountPercent: 5,
      taxPercent: 0,
      timeline: '5 weeks across 3 milestones (Kickoff -> Telemetry Sync -> Live UAT)',
      terms:
        '40% deposit on approval, 30% on Staging UAT sign-off, 30% on production launch. Includes 30-day warranty.',
      internalNotes: 'Drafted by Claude from Priya discovery call notes. Discount 5% offered for Q2 start.',
      status: 'SENT',
      source: 'CLAUDE_MCP',
      lineItems: [
        {
          category: 'Core Build',
          title: 'Fleet Dispatch & Route Ledger Dashboard',
          description: 'Role-based web portal, vehicle utilization metrics, and CSV/PDF monthly billing export.',
          quantity: 1,
          unitPrice: 4200,
          isOptional: false,
        },
        {
          category: 'Integration',
          title: 'GPS Webhook Ingestion & Trip Reconciliation',
          description: 'Real-time ingestion endpoint for Telematics pings with automated idle-time calculation.',
          quantity: 1,
          unitPrice: 2400,
          isOptional: false,
        },
        {
          category: 'Optional Add-On',
          title: 'WhatsApp Driver Alert Automation',
          description: 'Instant automated trip-delay & proof-of-delivery notifications via WhatsApp Cloud API.',
          quantity: 1,
          unitPrice: 950,
          isOptional: true,
          selectedByDefault: true,
        },
        {
          category: 'Optional Add-On',
          title: '90-Day Priority SLA & Weekly Ops Review',
          description: 'Dedicated Slack channel, 4-hour response SLA, and weekly KPI tuning after go-live.',
          quantity: 3,
          unitPrice: 350,
          isOptional: true,
          selectedByDefault: false,
        },
      ],
    },
    'Claude MCP',
  );

  // 2. Quote with client revision question so evaluator sees two-way workflow
  const revisionQuote = await createQuote(
    db,
    demoUser.id,
    {
      slug: 'verdant-retail-loyalty-sprint',
      title: 'Verdant Retail — Omnichannel Loyalty & Store Pass',
      summary:
        'Two-week architecture and interactive prototype sprint for customer points wallet, QR store redemption, and POS reconciliation.',
      clientName: 'Marcus Vance',
      clientEmail: 'marcus@verdantretail.com',
      clientCompany: 'Verdant Retail Co.',
      currency: 'USD',
      discountPercent: 0,
      taxPercent: 8.5,
      timeline: '2 weeks fixed-scope sprint',
      terms: '50% upfront upon approval, 50% on sprint handoff. Source code & Figma files transferred on final payment.',
      internalNotes: 'Marcus asked about POS API webhook scope in the live quote thread.',
      status: 'REVISION_REQUESTED',
      source: 'CLAUDE_MCP',
      lineItems: [
        {
          category: 'Discovery',
          title: 'POS Integration Architecture & Data Model',
          description: 'Schema design, idempotency spec for checkout reversals, and security checklist.',
          quantity: 1,
          unitPrice: 1800,
          isOptional: false,
        },
        {
          category: 'Design & Prototype',
          title: 'Interactive Customer Pass & Cashier Redemption UI',
          description: 'Mobile-first QR member pass plus tablet cashier lookup screen.',
          quantity: 1,
          unitPrice: 2200,
          isOptional: false,
        },
        {
          category: 'Optional Add-On',
          title: 'Apple & Google Wallet Pass Provisioning',
          description: 'Native wallet pass signing and push balance updates.',
          quantity: 1,
          unitPrice: 800,
          isOptional: true,
          selectedByDefault: false,
        },
      ],
    },
    'Claude MCP',
  );

  await db.execute(
    `INSERT INTO quote_comments (id, quote_id, author_role, author_name, body, created_at)
     VALUES ($1, $2, 'CLIENT', $3, $4, $5)`,
    [
      uuidv4(),
      revisionQuote.id,
      'Marcus Vance',
      'Looks sharp! Can you confirm if Shopify POS webhook testing in sandbox is included in item #1?',
      new Date(Date.now() - 1000 * 60 * 90).toISOString(),
    ],
  );
  await addAuditLog(
    db,
    revisionQuote.id,
    'Client',
    'COMMENT_ADDED',
    'Marcus Vance: Looks sharp! Can you confirm if Shopify POS webhook testing in sandbox is included in item #1?',
  );

  // 3. Approved & legally signed quote showing completed end-state
  const approvedQuote = await createQuote(
    db,
    demoUser.id,
    {
      slug: 'acme-fintech-spend-api',
      title: 'Acme FinTech — Q2 Vendor Spend Audit & CSV Sync',
      summary:
        'Automated multi-entity expense export pipeline, approval audit trail, and custom ledger mapping for NetSuite.',
      clientName: 'Elena Rostova',
      clientEmail: 'elena@acmefintech.com',
      clientCompany: 'Acme FinTech Labs',
      currency: 'USD',
      discountPercent: 0,
      taxPercent: 0,
      timeline: '3 weeks from signature',
      terms: 'Net-15 invoice upon signature. Annual maintenance optional.',
      internalNotes: 'Signed electronically via public quote link.',
      status: 'APPROVED',
      source: 'CLAUDE_MCP',
      lineItems: [
        {
          category: 'Engineering',
          title: 'NetSuite Multi-Entity Reconciliation Connector',
          description: 'Idempotent sync worker with retry queues and tax-code mapping.',
          quantity: 1,
          unitPrice: 3600,
          isOptional: false,
        },
        {
          category: 'Optional Add-On',
          title: 'SOC2 Audit Trail Export Pack',
          description: 'Immutable JSON/CSV signed export bundle for external auditors.',
          quantity: 1,
          unitPrice: 900,
          isOptional: true,
          selectedByDefault: true,
        },
      ],
    },
    'Claude MCP',
  );

  const signedAt = new Date(Date.now() - 1000 * 60 * 60 * 18).toISOString();
  await db.execute(
    `UPDATE quotes SET
      view_count = 4,
      last_viewed_at = $1,
      signed_by_name = 'Elena Rostova',
      signed_by_title = 'VP of Finance',
      signed_by_email = 'elena@acmefintech.com',
      signature_data = 'Elena Rostova',
      signature_type = 'TYPE',
      signed_at = $1,
      signed_ip = '203.0.113.42',
      locked_total = 4500
     WHERE id = $2`,
    [signedAt, approvedQuote.id],
  );
  await addAuditLog(
    db,
    approvedQuote.id,
    'Client',
    'APPROVED_AND_SIGNED',
    'Signed by Elena Rostova (VP of Finance) — Locked total USD 4500.00',
    signedAt,
  );
}

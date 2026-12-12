# QuoteDesk — Client Quotes, Interactive Scope & E-Signature Desk (Zero AI Inside)

QuoteDesk is a zero-AI-cost B2B SaaS platform built for consultants, agencies, and service businesses. **Your customer already pays for Claude.** They connect QuoteDesk to Claude via **Model Context Protocol (MCP)**, paste messy discovery call notes or emails, and Claude structures the entire proposal, deliverables, pricing, and optional upsells.

QuoteDesk does everything Claude cannot do on its own:
1. **Persistent Workspace & Human-in-the-Loop Editor** — Founders inspect what Claude drafted, edit prices/quantities/discounts/taxes/terms, and publish.
2. **Live Public Client Portal (`/q/:slug`)** — Runs on the internet long after the Claude chat ends. Real clients customize optional add-ons (with live price recalculation), post revision questions, and legally e-sign.
3. **Immutable Audit Trail & Two-Way Claude Sync** — Tracks views, add-on toggles, comments, and timestamped signatures, and lets the founder query quote statuses back inside Claude anytime.
4. **Zero AI Inside** — Zero LLM SDKs, zero AI API keys, ~$0.04/customer/month hosting cost.

---

## Architecture

```text
Customer's Claude Plan (does all thinking & writing)
        │
        ▼  Remote MCP (Streamable HTTP: /mcp or /mcp/u/:mcpKey)
QuoteDesk Express + TypeScript Server (ZERO AI inside)
   ├── MCP Tools: create_quote, list_quotes, get_quote, update_quote,
   │              upsert_line_item, remove_line_item, publish_quote, reply_to_client
   ├── SQLite (local dev) / PostgreSQL (production via DATABASE_URL)
   └── Live Web Portal (/ & /quotes/:id & /q/:slug)
```

---

## Quick Start (Local Development)

```bash
npm install
npm run build
npm run start:win   # or: npm start
```

Open `http://localhost:4000`:
- **Demo Account:** `demo@quotedesk.app` / `VolopayDemo2026!`
- **Remote MCP Endpoint:** `http://localhost:4000/mcp`
- **Health & Zero-AI Check:** `http://localhost:4000/api/health`

Run automated tests (including Zero-AI verification, REST API tests, and official MCP Client end-to-end tests):

```bash
npm test
```

---

## Deploying Live on the Internet (HTTPS Required for Claude Connectors)

### Option A: Render.com (Recommended — Free Web Service + Postgres Blueprint)
1. Push this repository (`QuoteDesk`) to GitHub.
2. On [render.com](https://render.com), click **New + -> Blueprint**, select your GitHub repo (`render.yaml` is already configured!).
3. Once deployed, your live URLs are:
   - **Live App:** `https://your-service.onrender.com`
   - **Remote MCP Link:** `https://your-service.onrender.com/mcp`

### Option B: Railway / Fly.io
- Both natively detect `Dockerfile` and expose HTTPS on port `443`. Set `SESSION_SECRET` and (optionally) `DATABASE_URL`.

---

## Connecting to Claude (30 Seconds)

1. Open **Claude** (`claude.ai` or **Claude Desktop**) -> **Settings** -> **Connectors**.
2. Click **Add custom connector**.
3. Name: `QuoteDesk`
4. URL: `https://your-live-domain.com/mcp` (or your personal workspace URL inside the app).
5. Leave Authentication as **None** and click **Add**.
6. Type in Claude:
   > *"Use QuoteDesk to create a proposal for NovaPay (Sara Chen, sara@novapay.io): Vendor Onboarding Portal ($3,200) + NetSuite Sync ($1,800) + optional Priority Slack SLA ($450/mo for 3 months). 10% discount, publish immediately."*

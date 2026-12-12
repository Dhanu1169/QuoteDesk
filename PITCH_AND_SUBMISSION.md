# Volopay Product & Tech Assignment — Founder Submission & 5-Minute Pitch Kit

Use this guide to publish **QuoteDesk** live, verify every Volopay requirement, record your **<= 5 minute founder pitch video**, and submit the final form.

---

## 1. Volopay Requirements Checklist

- [x] **Not a website builder or online shop:** QuoteDesk is a B2B Client Proposal, Interactive Scope & Legal E-Signature Desk.
- [x] **Works from Claude via MCP:** Remote MCP Streamable HTTP server at `/mcp` (and `/mcp/u/:mcpKey`) with 8 tools (`create_quote`, `list_quotes`, `get_quote`, `update_quote`, `upsert_line_item`, `remove_line_item`, `publish_quote`, `reply_to_client`).
- [x] **Lets a person edit it:** Full web editor (`/quotes/:id`) to change titles, client info, line items, unit prices, optional add-ons, discounts, taxes, terms, and publish status.
- [x] **Stays live on the internet & serves real people after the chat ends:** Every published quote creates a persistent public portal (`/q/:slug`) where real clients toggle optional add-ons, ask revision questions, and legally e-sign (draw or type) with a timestamped audit trail.
- [x] **Zero AI inside:** Verified via `tests/no-ai.test.ts` and `GET /api/health` (`"aiInside": false`).

---

## 2. Exact Submission Details (What to Send in the Volopay Form)

Once deployed on Render / Railway / Fly.io (replace `YOUR_DOMAIN` with your deployed HTTPS URL):

1. **Your Video:** `<Loom / Google Drive / YouTube Unlisted link — 5 minutes or less!>`
2. **Your Live App:**
   - URL: `https://YOUR_DOMAIN`
   - Test Email / Username: `demo@quotedesk.app`
   - Test Password: `VolopayDemo2026!`
   - Sample Live Client Quote Link (no login needed): `https://YOUR_DOMAIN/q/nimbus-logistics-fleet-portal`
3. **Your MCP Link & Simple Steps to Connect to Claude:**
   - **MCP Link:** `https://YOUR_DOMAIN/mcp`
   - **Steps:**
     1. Open Claude (`claude.ai` or Claude Desktop) -> **Settings** -> **Connectors** -> **Add custom connector**.
     2. Name it `QuoteDesk`, paste `https://YOUR_DOMAIN/mcp`, leave authentication empty (None), and click **Add**.
     3. In a new Claude chat, ask: *"Create a quote in QuoteDesk for Horizon Labs (Alex Kim, alex@horizonlabs.io) with Core API Integration ($3,500) and an optional 60-Day Monitoring Add-On ($600), and publish it."*
     4. Open `https://YOUR_DOMAIN`, sign in with the test credentials above to view & edit the quote, then open the `/q/...` client link to toggle the add-on and e-sign!

---

## 3. Timed 5-Minute Founder Pitch Script (Target: 4m 45s — strictly under 5m!)

### Part 1: Who You Are (0:00 – 0:45 | 45 sec)
> "Hi Volopay team, I'm Dhanu Reddy, founder of **QuoteDesk**. I'm a full-stack and ML product engineer focused on turning complex workflows into clean, usable B2B software. Over the past year I've built end-to-end platforms across fintech dashboards, e-commerce, and enterprise NLP tooling — always obsessing over fast user loops, clean architecture, and practical unit economics. Today I'm pitching **QuoteDesk**: an interactive client proposal, optional scope, and e-signature desk that runs on Claude — with **zero AI inside our app**."

### Part 2: Your Best Work (0:45 – 1:15 | 30 sec)
> "One system I'm proudest of is my **Explainable Multi-Stage NLP Resume Analyzer**. Instead of brittle keyword matching, I engineered a 6-stage pipeline combining layout-aware PDF parsing, Transformer NER, 768-dimension semantic retrieval in FAISS, an XGBoost + LightGBM ensemble, and SHAP attribution — hitting **0.9853 R²** on cross-validation and **0.8837 ROC-AUC** for hireability prediction, streamed live to a 11-module React command center."

### Part 3: Why This Business Will Win (1:15 – 2:15 | 1 min)
> "QuoteDesk is built for freelancers, boutique agencies, and B2B consultants. Every week they finish discovery calls with messy notes, Slack messages, or emails, and waste 45 minutes formatting proposals in PandaDoc or Proposify — paying **$49 to $65/month** plus extra AI add-on fees.
>
> Why do they need QuoteDesk and not just Claude? Because **Claude chats die when the tab closes.** Claude can't host a live client-facing deal room, let the buyer check and uncheck optional add-ons with live total recalculation, capture a legally timestamped e-signature days later, or track client views and revision threads. Claude does 100% of the thinking on the customer's own subscription; QuoteDesk keeps the deal live and closes the revenue."

### Part 4: Live Demo (2:15 – 4:15 | 2 min)
1. *(20s)* Show Claude -> Settings -> Connectors connected to `https://YOUR_DOMAIN/mcp`. Paste messy discovery notes into Claude: *"Turn these notes into a QuoteDesk quote for NovaPay..."* -> Claude calls `create_quote`.
2. *(35s)* Switch to the live QuoteDesk Dashboard -> refresh / watch the new quote appear! Click **Edit Quote**, change a unit price, tweak discount %, add or edit an optional add-on, and click **Publish Live Link**.
3. *(45s)* Open the generated `/q/<slug>` URL in an incognito window (simulating the real client days after the chat ended). Check/uncheck the optional add-on (show total recalculating live), post a client comment, draw/type an e-signature, and click **Approve & Sign**.
4. *(20s)* Switch back to Claude and ask *"Check the status of my QuoteDesk quotes"* -> Claude reads the live `APPROVED` signature status back via `list_quotes` / `get_quote`!

### Part 5: The Money (4:15 – 5:00 | 45 sec)
> "Because we have **zero AI APIs inside QuoteDesk**, our per-customer cost is pure infrastructure: roughly **$0.04/user/month** for Postgres storage and lightweight Node hosting. We charge **$29/month** for Pro and **$79/month** for Teams — giving us a **99%+ gross margin**, undercutting PandaDoc while preserving software economics.
>
> To get our **first 100 customers ($2,900 MRR)**, we'll launch in Anthropic's MCP connector showcase, post real 'call-notes-to-signed-quote' workflow demos for agency founders on LinkedIn and X, and offer a free 3-active-quotes tier whose public footer carries a subtle *'Sent via QuoteDesk'* viral loop.
>
> **Year 1 target:** 500 paying studios at $29/mo = **$174k ARR**. **Year 3 target:** 4,500 agencies and B2B sales teams with Team plans and deposit payouts = **$2.16M ARR**. Thank you!"

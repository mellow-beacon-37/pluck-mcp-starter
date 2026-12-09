# Pluck MCP + x402 Starter Kit

A clean, working, zero-dependency Node.js starter for [Pluck](https://plucklive.com) — the ecommerce / TikTok Shop API platform that exposes 16 pay-per-call endpoints over x402 v2 (Base USDC) and Tempo MPP, plus an official Streamable HTTP MCP server (`com.plucklive/pluck`).

Built as an open-source example for a Pluck Taskmarket bounty.

## What this repo does

`pluck.mjs` (Node 18+, no dependencies, no API key, no payment) runs three live checks against [plucklive.com](https://plucklive.com) and saves the real output to `examples/sample-output.json`:

1. **Free hook scorer** — scores 3 real TikTok Shop opening hooks via `POST /api/tools/score-hook` (free, unauthenticated, ~200 ms each).
2. **Official MCP server** — initializes `https://plucklive.com/api/mcp`, lists all 16 tools, and calls `score_tiktok_hook` and `extract_url_markdown` live.
3. **x402 challenge inspection** — fetches a paid endpoint (`GET /api/x402/domain-intel`) and reads the HTTP 402 challenge (price, network, pay-to address) **without paying**.

## Quickstart

```bash
node pluck.mjs
cat examples/sample-output.json
```

## Connect the MCP server (Claude Code / Cursor / Codex)

One-line install in Claude Code:

```bash
claude mcp add --transport http pluck https://plucklive.com/api/mcp
```

Or paste into Claude Desktop / Cursor / Codex config:

```json
{
  "mcpServers": {
    "pluck": {
      "url": "https://plucklive.com/api/mcp"
    }
  }
}
```

A ready-made config lives in [`mcp.json`](mcp.json).

## Live results (captured 2026-12-09)

| Check | Result |
|---|---|
| Free hook scorer, hook 1: "Stop buying bitter matcha that clumps" | score **1.7 / 3**, verdict **strong**, engine `gemini-decision-1`, 237 ms |
| MCP `initialize` | `pluck-mcp` v1.2.0, protocol `2025-03-26`, no auth required |
| MCP `tools/list` | 16 tools (see below) |
| MCP `score_tiktok_hook` (same hook) | score **1.7**, verdict **strong**, 151 ms |
| MCP `extract_url_markdown` on `/agents` | title, headings and clean Markdown returned |
| x402 `GET /api/x402/domain-intel?domain=plucklive.com` | **HTTP 402**, $0.002 Base USDC, network `eip155:8453` — inspected, not paid |

Full captured JSON: [`examples/sample-output.json`](examples/sample-output.json).

## MCP tools (16, from live `tools/list`)

`extract_url_markdown`, `detect_store_tech_stack`, `classify_buyer_intent`, `audit_seo_geo_meta`, `verify_email`, `inspect_domain_intel`, `inspect_github_repo`, `extract_reddit_thread`, `extract_shopify_product`, `check_tiktok_compliance`, `score_tiktok_hook`, `generate_tiktok_script`, `generate_objection_replies`, `audit_product_url`, `ask_product_host`, `list_live_drops`.

## Paid REST endpoints (x402, $0.002–$0.05/call)

Full table with prices: [plucklive.com/agents](https://plucklive.com/agents). Pay per call in Base USDC via x402 v2, in OUSD/USDC.e on Tempo via MPP, or pass a `$5` one-time `x-pluck-key` header. Example paid call (inspect the challenge first, pay only if you choose to):

```bash
curl -i "https://plucklive.com/api/x402/domain-intel?domain=plucklive.com"
npx @agentcash/cli fetch "https://plucklive.com/api/x402/domain-intel?domain=plucklive.com"
```

## Honest limitations we found

- The 16 `/api/x402/*` REST endpoints return **HTTP 402 Payment Required** without a payment or `x-pluck-key`. There is no free preview mirror for them in the published OpenAPI (`/openapi.json` lists only the x402 paths plus the free `/api/tools/score-hook`).
- The MCP tools we tested (`score_tiktok_hook`, `extract_url_markdown`) returned real results with no payment during this run; the paid REST path behind them is a separate billing surface, so treat free MCP access as observed behaviour, not a pricing promise.
- Hook scores vary slightly run to run (same hook scored 1.7 twice here, with different latencies); treat a single score as a signal, not a guarantee.

## Links

- Pluck: https://plucklive.com
- Agents / API docs: https://plucklive.com/agents
- MCP registry: `com.plucklive/pluck`
- Discovery: `/.well-known/x402.json`, `/.well-known/mcp.json`, `/openapi.json`, `/llms.txt`

## License

MIT — see [LICENSE](LICENSE).

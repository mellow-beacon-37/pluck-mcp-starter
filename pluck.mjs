// pluck-mcp-starter — Pluck (https://plucklive.com) MCP + x402 starter kit.
// Zero dependencies. Node 18+ (uses global fetch).
// Run: node pluck.mjs
//
// What it does, live, with no API key and no payment:
//   1. Scores 3 real TikTok Shop hooks through the free endpoint
//      POST /api/tools/score-hook (no auth, no payment).
//   2. Talks to the official Streamable HTTP MCP server at
//      https://plucklive.com/api/mcp (registry: com.plucklive/pluck):
//      initialize -> tools/list -> calls score_tiktok_hook and
//      extract_url_markdown live.
//   3. Inspects a live x402 v2 payment challenge (HTTP 402) for a paid
//      REST endpoint WITHOUT paying, and prints the price / pay-to terms.
//   4. Writes everything it observed to examples/sample-output.json.
//
// Paid REST endpoints (/api/x402/*) return HTTP 402 until you pay per call
// in Base USDC (x402 v2), Tempo OUSD/USDC.e (MPP), or pass a $5 one-time
// x-pluck-key header. This script never signs a payment and never spends
// anything. See README.md for the honest limits we found.

import { writeFileSync } from "node:fs";

const MCP_URL = "https://plucklive.com/api/mcp";
const FREE_SCORE_URL = "https://plucklive.com/api/tools/score-hook";
const X402_URL = "https://plucklive.com/api/x402/domain-intel?domain=plucklive.com";

const HOOKS = [
  "Stop buying bitter matcha that clumps",
  "I tested 5 viral serums so you don't have to",
  "POV: your skincare finally works while you sleep",
];

const out = {
  generatedAt: new Date().toISOString(),
  note: "Captured live against https://plucklive.com. No payment made; no API key used.",
  freeScoreEndpoint: [],
  mcp: {},
  x402Challenge: {},
};

function log(section, obj) {
  console.log(`\n== ${section} ==`);
  console.log(JSON.stringify(obj, null, 2));
}

// 1. Free hook scorer (REST, no auth).
for (const hook of HOOKS) {
  const res = await fetch(FREE_SCORE_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ hook }),
  });
  const data = await res.json();
  out.freeScoreEndpoint.push({ hook, httpStatus: res.status, ...data });
}
log("Free hook scores (POST /api/tools/score-hook)", out.freeScoreEndpoint);

// 2. MCP server (Streamable HTTP, stateless, no auth).
async function mcpCall(id, method, params = {}) {
  const res = await fetch(MCP_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
    },
    body: JSON.stringify({ jsonrpc: "2.0", id, method, params }),
  });
  const text = await res.text();
  return JSON.parse(text);
}

const init = await mcpCall(1, "initialize", {
  protocolVersion: "2025-03-26",
  capabilities: {},
  clientInfo: { name: "pluck-mcp-starter", version: "0.1.0" },
});
out.mcp.initialize = init.result;

const tools = await mcpCall(2, "tools/list");
out.mcp.toolNames = tools.result.tools.map((t) => t.name);

const scored = await mcpCall(3, "tools/call", {
  name: "score_tiktok_hook",
  arguments: { hook: HOOKS[0] },
});
out.mcp.score_tiktok_hook = JSON.parse(scored.result.content[0].text);

const extracted = await mcpCall(4, "tools/call", {
  name: "extract_url_markdown",
  arguments: { url: "https://plucklive.com/agents" },
});
const extractedJson = JSON.parse(extracted.result.content[0].text);
out.mcp.extract_url_markdown = {
  url: extractedJson.url,
  title: extractedJson.title,
  headings: extractedJson.headings,
  markdownChars: extractedJson.markdown.length,
};
log("MCP server (https://plucklive.com/api/mcp)", out.mcp);

// 3. x402 challenge inspection (no payment, just read the 402).
// Retried once: the egress proxy occasionally drops a connection.
let challenge = null;
for (let attempt = 1; attempt <= 3 && !challenge; attempt++) {
  try {
    challenge = await fetch(X402_URL);
  } catch (e) {
    console.log(`x402 fetch attempt ${attempt} failed (${e.cause?.code ?? e.message}), retrying...`);
    await new Promise((r) => setTimeout(r, 1500));
  }
}
if (!challenge) throw new Error("x402 challenge fetch failed after 3 attempts");
const paymentRequired = challenge.headers.get("payment-required");
let challengeJson = null;
try {
  challengeJson = JSON.parse(paymentRequired);
} catch {
  challengeJson = null;
}
if (!challengeJson) {
  // Fallback: the 402 JSON body carries the same challenge payload.
  try {
    challengeJson = await challenge.clone().json();
  } catch {
    challengeJson = null;
  }
}
out.x402Challenge = {
  httpStatus: challenge.status,
  endpoint: X402_URL,
  priceBaseUnits: challengeJson?.accepts?.[0]?.amount ?? null,
  priceHuman: challengeJson ? `${Number(challengeJson.accepts[0].amount) / 1e6} USDC` : null,
  network: challengeJson?.accepts?.[0]?.network ?? null,
  payTo: challengeJson?.accepts?.[0]?.payTo ?? null,
  error: challengeJson?.error ?? null,
};
log("x402 payment challenge (inspected, NOT paid)", out.x402Challenge);

writeFileSync(
  new URL("./examples/sample-output.json", import.meta.url),
  JSON.stringify(out, null, 2) + "\n",
);
console.log("\nWrote examples/sample-output.json");

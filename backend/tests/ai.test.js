import assert from "node:assert/strict";
import test from "node:test";
import {
  buildFallbackInsights,
  parseGeminiInsightsJson,
} from "../src/services/gemini.service.js";
import { askAiSchema, insightsQuerySchema } from "../src/validators/ai.schema.js";

test("insightsQuerySchema parses refresh boolean and validates dates", () => {
  const ok = insightsQuerySchema.parse({
    startDate: "2026-11-01",
    endDate: "2026-11-30",
    refresh: "true",
  });
  assert.equal(ok.refresh, true);

  const inverted = insightsQuerySchema.safeParse({
    startDate: "2026-12-15",
    endDate: "2026-12-01",
  });
  assert.equal(inverted.success, false);
});

test("askAiSchema accepts English or Hindi questions and validates length", () => {
  const hindi = askAiSchema.safeParse({
    question: "इस हफ्ते सबसे ज्यादा क्या बिका?",
    language: "hi",
  });
  assert.equal(hindi.success, true);

  const tooShort = askAiSchema.safeParse({ question: "a" });
  assert.equal(tooShort.success, false);
});

test("parseGeminiInsightsJson validates strict structured JSON output", () => {
  const raw = JSON.stringify({
    summary: "Revenue grew steadily.",
    fastMovers: ["Amul Milk 1L"],
    slowMovers: ["Bournvita 500g"],
    demandTrends: ["Weekend dairy demand is higher."],
    suggestedActions: ["Restock Amul Milk 1L immediately."],
  });

  const parsed = parseGeminiInsightsJson(raw);
  assert.equal(parsed.summary, "Revenue grew steadily.");
  assert.equal(parsed.fastMovers.length, 1);

  assert.throws(() => parseGeminiInsightsJson('{"summary":"incomplete"}'));
});

test("buildFallbackInsights computes deterministic insights with zero PII", () => {
  const snapshot = {
    range: { startDate: "2026-12-01", endDate: "2026-12-28" },
    summary: {
      revenue: 54200,
      grossProfit: 11200,
      profitMarginPct: 21.8,
      gstTotal: 2800,
      totalBills: 120,
      avgBillValue: 451.67,
      totalUnitsSold: 430,
    },
    periodTrend: { firstHalfRevenue: 24000, secondHalfRevenue: 30200 },
    categories: [{ category: "Groceries", revenue: 28000, profit: 5800, sharePct: 51.7 }],
    fastMovers: [{ name: "Amul Milk 1L", sku: "DEMO-MILK-1L", unitsSold: 180, revenue: 12240 }],
    slowMovers: [{ name: "Bournvita 500g", sku: "DEMO-BOURN-500", unitsSold: 4, stock: 22 }],
    lowStockItems: [{ name: "Amul Milk 1L", sku: "DEMO-MILK-1L", stock: 5, reorderLevel: 20, unit: "L" }],
    topForecasts: [
      {
        name: "Amul Milk 1L",
        status: "ok",
        predicted7d: 98,
        predicted30d: 420,
        suggestedReorderQty: 485,
      },
    ],
  };

  const result = buildFallbackInsights(snapshot, "Offline fallback");
  assert.equal(result.fallback, true);
  assert.equal(result.aiAvailable, false);
  assert.ok(result.insights.summary.includes("54,200"));
  assert.ok(result.insights.fastMovers[0].includes("Amul Milk 1L"));
  assert.ok(result.insights.suggestedActions[0].includes("Amul Milk 1L"));

  const serialized = JSON.stringify(result);
  assert.equal(serialized.includes("customerPhone"), false);
  assert.equal(serialized.includes("customerName"), false);
});

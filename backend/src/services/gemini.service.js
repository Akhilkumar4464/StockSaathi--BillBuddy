import crypto from "node:crypto";
import { z } from "zod";
import { env } from "../config/env.js";
import { AiCache } from "../models/AiCache.js";
import { Product } from "../models/Product.js";
import { fetchDemandForecast } from "./forecastClient.service.js";
import {
  getSalesByCategory,
  getSalesByDay,
  getSalesByProduct,
  getSalesSummary,
  resolveDateRange,
} from "./sales.service.js";

const insightsOutputSchema = z.object({
  summary: z.string(),
  fastMovers: z.array(z.string()),
  slowMovers: z.array(z.string()),
  demandTrends: z.array(z.string()),
  suggestedActions: z.array(z.string()),
});

const GEMINI_INSIGHTS_RESPONSE_SCHEMA = {
  type: "OBJECT",
  properties: {
    summary: { type: "STRING" },
    fastMovers: { type: "ARRAY", items: { type: "STRING" } },
    slowMovers: { type: "ARRAY", items: { type: "STRING" } },
    demandTrends: { type: "ARRAY", items: { type: "STRING" } },
    suggestedActions: { type: "ARRAY", items: { type: "STRING" } },
  },
  required: ["summary", "fastMovers", "slowMovers", "demandTrends", "suggestedActions"],
};

export function hashObject(obj) {
  return crypto.createHash("sha256").update(JSON.stringify(obj)).digest("hex").slice(0, 20);
}

/**
 * Parses and validates JSON returned by Gemini.
 */
export function parseGeminiInsightsJson(rawText) {
  const cleaned = String(rawText || "")
    .trim()
    .replace(/^```json\s*/i, "")
    .replace(/```$/i, "")
    .trim();
  const parsed = JSON.parse(cleaned);
  return insightsOutputSchema.parse(parsed);
}

/**
 * Builds an anonymized, code-computed shop snapshot.
 * Strictly excludes customer names, customer phone numbers, and raw user/bill PII.
 */
export async function buildPiiSafeSnapshot({ startDate, endDate } = {}) {
  const range = resolveDateRange(startDate, endDate);

  const [summary, byDay, byProduct, byCategory, activeProducts, forecastData] =
    await Promise.all([
      getSalesSummary(range),
      getSalesByDay(range),
      getSalesByProduct({ ...range, limit: 50 }),
      getSalesByCategory(range),
      Product.find({ isActive: true }).select("name sku category unit stock reorderLevel sellingPrice costPrice"),
      fetchDemandForecast({ windowDays: 7 }),
    ]);

  const soldByProductId = new Map(byProduct.map((p) => [p.productId, p]));

  const fastMovers = byProduct.slice(0, 5).map((p) => ({
    name: p.name,
    sku: p.sku,
    category: p.category,
    unitsSold: p.unitsSold,
    revenue: p.revenue,
    profit: p.profit,
  }));

  // Slow movers: active products with lowest units sold in the date range
  const productSalesList = activeProducts.map((p) => {
    const sold = soldByProductId.get(p._id.toString());
    return {
      name: p.name,
      sku: p.sku,
      category: p.category,
      stock: p.stock,
      reorderLevel: p.reorderLevel,
      unitsSold: sold ? sold.unitsSold : 0,
      revenue: sold ? sold.revenue : 0,
    };
  });

  const slowMovers = [...productSalesList]
    .sort((a, b) => a.unitsSold - b.unitsSold)
    .slice(0, 5);

  const lowStockItems = activeProducts
    .filter((p) => p.stock <= p.reorderLevel)
    .sort((a, b) => a.stock - b.stock)
    .slice(0, 10)
    .map((p) => ({
      name: p.name,
      sku: p.sku,
      stock: p.stock,
      reorderLevel: p.reorderLevel,
      unit: p.unit,
    }));

  // Summarize daily series into first half vs second half to show trend without huge payload
  const mid = Math.floor(byDay.length / 2);
  const firstHalfRev = byDay.slice(0, mid).reduce((s, d) => s + d.revenue, 0);
  const secondHalfRev = byDay.slice(mid).reduce((s, d) => s + d.revenue, 0);

  const topForecasts = (forecastData.forecasts || []).slice(0, 10).map((f) => ({
    name: f.name,
    sku: f.sku,
    currentStock: f.currentStock,
    predicted7d: f.predicted7d,
    predicted30d: f.predicted30d,
    suggestedReorderQty: f.suggestedReorderQty,
    status: f.status,
    message: f.message,
  }));

  const snapshot = {
    range: { startDate: range.startStr, endDate: range.endStr },
    summary: {
      revenue: summary.revenue,
      grossProfit: summary.grossProfit,
      profitMarginPct: summary.profitMarginPct,
      gstTotal: summary.gstTotal,
      totalBills: summary.totalBills,
      avgBillValue: summary.avgBillValue,
      totalUnitsSold: summary.totalUnitsSold,
    },
    periodTrend: {
      firstHalfRevenue: Math.round(firstHalfRev * 100) / 100,
      secondHalfRevenue: Math.round(secondHalfRev * 100) / 100,
    },
    categories: byCategory.slice(0, 8).map((c) => ({
      category: c.category,
      revenue: c.revenue,
      profit: c.profit,
      sharePct: c.sharePct,
    })),
    fastMovers,
    slowMovers,
    lowStockItems,
    forecastAvailable: Boolean(forecastData.available),
    forecastSummary: forecastData.summary || null,
    topForecasts,
  };

  return {
    snapshot,
    snapshotHash: hashObject(snapshot),
  };
}

/**
 * Deterministic fallback insights computed purely from numbers when Gemini is unavailable.
 */
export function buildFallbackInsights(snapshot, notice) {
  const s = snapshot.summary;
  const topCat = snapshot.categories[0];

  const summary =
    s.totalBills === 0
      ? `No sales were recorded between ${snapshot.range.startDate} and ${snapshot.range.endDate}.`
      : `Between ${snapshot.range.startDate} and ${snapshot.range.endDate}, the shop recorded ${s.totalBills} bills totaling ₹${s.revenue.toLocaleString("en-IN")} in revenue and ₹${s.grossProfit.toLocaleString("en-IN")} gross profit (${s.profitMarginPct}% margin).` +
        (topCat ? ` Top category: ${topCat.category} (${topCat.sharePct}% share).` : "");

  const fastMovers =
    snapshot.fastMovers.length > 0
      ? snapshot.fastMovers.map(
          (p) => `${p.name} (${p.sku}): ${p.unitsSold} sold, ₹${p.revenue.toFixed(0)} revenue`
        )
      : ["No product sales recorded in this period."];

  const slowMovers =
    snapshot.slowMovers.length > 0
      ? snapshot.slowMovers.map(
          (p) => `${p.name} (${p.sku}): ${p.unitsSold} sold, ${p.stock} left in stock`
        )
      : ["No slow-moving products identified."];

  const demandTrends = [];
  if (snapshot.periodTrend.firstHalfRevenue > 0) {
    const pct =
      ((snapshot.periodTrend.secondHalfRevenue - snapshot.periodTrend.firstHalfRevenue) /
        snapshot.periodTrend.firstHalfRevenue) *
      100;
    demandTrends.push(
      `Second-half revenue is ${pct >= 0 ? "up" : "down"} ${Math.abs(pct).toFixed(1)}% compared to the first half of the selected range.`
    );
  }
  for (const f of snapshot.topForecasts.slice(0, 3)) {
    if (f.status === "ok") {
      demandTrends.push(
        `${f.name}: predicted ${f.predicted7d} units (7d) / ${f.predicted30d} units (30d).`
      );
    } else {
      demandTrends.push(`${f.name}: Not enough data yet for moving-average forecast.`);
    }
  }
  if (demandTrends.length === 0) {
    demandTrends.push("Collect more daily sales history to identify demand trends.");
  }

  const suggestedActions = [];
  if (snapshot.lowStockItems.length > 0) {
    suggestedActions.push(
      `Prioritize restocking ${snapshot.lowStockItems
        .slice(0, 3)
        .map((i) => `${i.name} (${i.stock} ${i.unit} left)`)
        .join(", ")}.`
    );
  }
  const reorderNeeded = snapshot.topForecasts.filter(
    (f) => f.status === "ok" && (f.suggestedReorderQty || 0) > 0
  );
  if (reorderNeeded.length > 0) {
    suggestedActions.push(
      `Suggested forecast reorders: ${reorderNeeded
        .slice(0, 3)
        .map((f) => `${f.name} (+${f.suggestedReorderQty})`)
        .join(", ")}.`
    );
  }
  if (snapshot.slowMovers.length > 0 && snapshot.slowMovers[0].stock > 0) {
    suggestedActions.push(
      `Consider combo offers or small discounts on slow-moving stock like ${snapshot.slowMovers[0].name}.`
    );
  }
  if (suggestedActions.length === 0) {
    suggestedActions.push("Keep monitoring daily stock levels and billing trends.");
  }

  return {
    aiAvailable: false,
    fallback: true,
    cached: false,
    model: env.geminiModel,
    notice,
    range: snapshot.range,
    insights: {
      summary,
      fastMovers,
      slowMovers,
      demandTrends,
      suggestedActions,
    },
  };
}

async function callGemini({ systemInstruction, userPrompt, jsonSchema = null }) {
  if (!env.geminiApiKey) {
    throw new Error("GEMINI_API_KEY is not configured");
  }

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    env.geminiModel
  )}:generateContent`;

  const generationConfig = {
    temperature: jsonSchema ? 0.2 : 0.3,
    maxOutputTokens: 1024,
  };
  if (jsonSchema) {
    generationConfig.responseMimeType = "application/json";
    generationConfig.responseSchema = jsonSchema;
  }

  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": env.geminiApiKey,
    },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: systemInstruction }] },
      contents: [{ role: "user", parts: [{ text: userPrompt }] }],
      generationConfig,
    }),
    signal: AbortSignal.timeout(15000),
  });

  if (!res.ok) {
    const errBody = await res.text().catch(() => "");
    const statusMsg =
      res.status === 429
        ? "Gemini API rate limit reached (HTTP 429)"
        : `Gemini API returned HTTP ${res.status}`;
    const err = new Error(`${statusMsg}: ${errBody.slice(0, 180)}`);
    err.status = res.status;
    throw err;
  }

  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) {
    throw new Error("Gemini returned an empty response");
  }
  return text;
}

export async function getAiInsights({ startDate, endDate, refresh = false } = {}) {
  const { snapshot, snapshotHash } = await buildPiiSafeSnapshot({ startDate, endDate });
  const cacheKey = `insights:${snapshot.range.startDate}:${snapshot.range.endDate}:${snapshotHash}:${env.geminiModel}`;

  if (!refresh) {
    const cachedDoc = await AiCache.findOne({
      cacheKey,
      expiresAt: { $gt: new Date() },
    });
    if (cachedDoc) {
      return {
        ...cachedDoc.response,
        cached: true,
      };
    }
  }

  if (!env.geminiApiKey) {
    return buildFallbackInsights(
      snapshot,
      "GEMINI_API_KEY is not set in backend/.env. Showing deterministic summary computed in code."
    );
  }

  try {
    const systemInstruction =
      "You are an analytical retail advisor for an Indian small shop (StockSaathi). " +
      "You MUST ONLY use the pre-computed numbers provided in the JSON data. " +
      "Never invent numbers, never perform independent calculations that contradict the JSON, " +
      "and keep every bullet concise and practical for an Indian shop owner (use ₹ for INR).";

    const userPrompt =
      "Analyze this anonymized shop sales, low-stock, and moving-average demand forecast summary and return JSON:\n" +
      JSON.stringify(snapshot);

    const rawText = await callGemini({
      systemInstruction,
      userPrompt,
      jsonSchema: GEMINI_INSIGHTS_RESPONSE_SCHEMA,
    });

    const insights = parseGeminiInsightsJson(rawText);
    const payload = {
      aiAvailable: true,
      fallback: false,
      cached: false,
      model: env.geminiModel,
      notice: null,
      range: snapshot.range,
      insights,
    };

    const expiresAt = new Date(Date.now() + env.aiCacheTtlMinutes * 60 * 1000);
    await AiCache.findOneAndUpdate(
      { cacheKey },
      { cacheKey, kind: "insights", model: env.geminiModel, response: payload, expiresAt },
      { upsert: true, new: true }
    );

    return payload;
  } catch (err) {
    return buildFallbackInsights(
      snapshot,
      `Gemini AI temporarily unavailable (${err.message}). Showing code-computed fallback insights.`
    );
  }
}

export async function askAiQuestion({
  question,
  startDate,
  endDate,
  language = "auto",
}) {
  const { snapshot, snapshotHash } = await buildPiiSafeSnapshot({ startDate, endDate });
  const normalizedQ = question.trim().toLowerCase();
  const cacheKey = `qa:${hashObject({
    q: normalizedQ,
    language,
    snapshotHash,
    model: env.geminiModel,
  })}`;

  const cachedDoc = await AiCache.findOne({
    cacheKey,
    expiresAt: { $gt: new Date() },
  });
  if (cachedDoc) {
    return {
      ...cachedDoc.response,
      cached: true,
    };
  }

  if (!env.geminiApiKey) {
    const fb = buildFallbackInsights(snapshot, "GEMINI_API_KEY not configured");
    return {
      aiAvailable: false,
      fallback: true,
      cached: false,
      model: env.geminiModel,
      range: snapshot.range,
      answer:
        `Gemini API key is not configured yet, so conversational AI is offline. ` +
        `From your computed shop data (${snapshot.range.startDate} to ${snapshot.range.endDate}): ` +
        fb.insights.summary,
    };
  }

  const languageRule =
    language === "hi"
      ? "Respond in simple, clear Hindi (Devanagari script)."
      : language === "en"
      ? "Respond in clear, simple English."
      : "Respond in the same language as the owner's question (English if asked in English, Hindi if asked in Hindi or Hinglish).";

  try {
    const systemInstruction =
      "You are StockSaathi Assistant for an Indian shop owner. " +
      languageRule +
      " Answer strictly using ONLY the pre-computed JSON metrics below. " +
      "Do not invent figures, do not guess missing customer info, and if the data says 'Not enough data', state that clearly. Keep the answer concise (3-6 sentences or short bullet points).";

    const userPrompt = `Shop Metrics JSON:\n${JSON.stringify(snapshot)}\n\nOwner Question: ${question}`;

    const answer = await callGemini({ systemInstruction, userPrompt });
    const payload = {
      aiAvailable: true,
      fallback: false,
      cached: false,
      model: env.geminiModel,
      range: snapshot.range,
      answer: answer.trim(),
    };

    const expiresAt = new Date(Date.now() + env.aiCacheTtlMinutes * 60 * 1000);
    await AiCache.findOneAndUpdate(
      { cacheKey },
      { cacheKey, kind: "qa", model: env.geminiModel, response: payload, expiresAt },
      { upsert: true, new: true }
    );

    return payload;
  } catch (err) {
    const fb = buildFallbackInsights(snapshot, err.message);
    return {
      aiAvailable: false,
      fallback: true,
      cached: false,
      model: env.geminiModel,
      range: snapshot.range,
      answer:
        `AI assistant is temporarily unavailable (${err.message}). Code-computed summary: ` +
        fb.insights.summary,
    };
  }
}

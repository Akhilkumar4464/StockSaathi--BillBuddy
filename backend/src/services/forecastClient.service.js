import { env } from "../config/env.js";
import { Bill } from "../models/Bill.js";
import { Product } from "../models/Product.js";

/**
 * Aggregates anonymized product stock and daily sales quantities (last 90 days)
 * and calls the Python FastAPI pandas forecasting service.
 */
export async function fetchDemandForecast({ windowDays = 7 } = {}) {
  const products = await Product.find({ isActive: true }).sort({ name: 1 });
  if (products.length === 0) {
    return {
      available: true,
      asOfDate: new Date().toISOString().slice(0, 10),
      method: `${windowDays}-day simple moving average (pandas)`,
      windowDays,
      forecasts: [],
      summary: {
        totalProducts: 0,
        forecastedProducts: 0,
        insufficientDataProducts: 0,
        reorderRecommendedCount: 0,
      },
    };
  }

  const lookbackStart = new Date();
  lookbackStart.setDate(lookbackStart.getDate() - 90);

  const dailyRows = await Bill.aggregate([
    { $match: { billedAt: { $gte: lookbackStart } } },
    { $unwind: "$items" },
    {
      $group: {
        _id: {
          productId: "$items.productId",
          date: {
            $dateToString: { format: "%Y-%m-%d", date: "$billedAt", timezone: "Asia/Kolkata" },
          },
        },
        qty: { $sum: "$items.qty" },
      },
    },
    { $sort: { "_id.date": 1 } },
  ]);

  const payload = {
    products: products.map((p) => ({
      productId: p._id.toString(),
      sku: p.sku,
      name: p.name,
      category: p.category,
      unit: p.unit,
      currentStock: p.stock,
      reorderLevel: p.reorderLevel,
    })),
    dailySales: dailyRows.map((r) => ({
      productId: r._id.productId.toString(),
      date: r._id.date,
      qty: r.qty,
    })),
    asOfDate: new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(0, 10),
    windowDays,
  };

  try {
    const response = await fetch(`${env.analyticsUrl}/forecast`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(5000),
    });

    if (!response.ok) {
      throw new Error(`Analytics service returned HTTP ${response.status}`);
    }

    const data = await response.json();
    return { available: true, ...data };
  } catch (err) {
    return {
      available: false,
      error: `Python analytics service unavailable (${err.message}). Billing continues normally.`,
      asOfDate: payload.asOfDate,
      method: `${windowDays}-day simple moving average (pandas)`,
      windowDays,
      forecasts: [],
      summary: {
        totalProducts: products.length,
        forecastedProducts: 0,
        insufficientDataProducts: 0,
        reorderRecommendedCount: 0,
      },
    };
  }
}

import { Bill } from "../models/Bill.js";
import { round2 } from "./billing.service.js";

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

function toIstDateString(date) {
  return new Date(date.getTime() + IST_OFFSET_MS).toISOString().slice(0, 10);
}

/**
 * Resolves YYYY-MM-DD range (in IST) into UTC Date boundaries for MongoDB queries.
 * Defaults to the last 30 days ending today.
 */
export function resolveDateRange(startDateStr, endDateStr) {
  const nowIst = toIstDateString(new Date());
  const endStr = endDateStr || nowIst;

  let startStr = startDateStr;
  if (!startStr) {
    const endUtc = new Date(`${endStr}T00:00:00.000Z`);
    endUtc.setUTCDate(endUtc.getUTCDate() - 29);
    startStr = endUtc.toISOString().slice(0, 10);
  }

  // Convert IST midnight start / end-of-day to UTC instants
  const start = new Date(new Date(`${startStr}T00:00:00.000Z`).getTime() - IST_OFFSET_MS);
  const end = new Date(new Date(`${endStr}T23:59:59.999Z`).getTime() - IST_OFFSET_MS);

  return { startStr, endStr, start, end };
}

export function enumerateDateStrings(startStr, endStr) {
  const dates = [];
  const cursor = new Date(`${startStr}T00:00:00.000Z`);
  const end = new Date(`${endStr}T00:00:00.000Z`);
  while (cursor <= end) {
    dates.push(cursor.toISOString().slice(0, 10));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return dates;
}

export async function getSalesSummary({ start, end }) {
  const [billAgg, unitsAgg] = await Promise.all([
    Bill.aggregate([
      { $match: { billedAt: { $gte: start, $lte: end } } },
      {
        $group: {
          _id: null,
          revenue: { $sum: "$grandTotal" },
          taxableRevenue: { $sum: "$taxableTotal" },
          totalCost: { $sum: "$totalCost" },
          grossProfit: { $sum: "$grossProfit" },
          gstTotal: { $sum: "$gstTotal" },
          cgstTotal: { $sum: "$cgstTotal" },
          sgstTotal: { $sum: "$sgstTotal" },
          totalBills: { $sum: 1 },
          demoBillCount: { $sum: { $cond: ["$isDemo", 1, 0] } },
        },
      },
    ]),
    Bill.aggregate([
      { $match: { billedAt: { $gte: start, $lte: end } } },
      { $unwind: "$items" },
      { $group: { _id: null, totalUnitsSold: { $sum: "$items.qty" } } },
    ]),
  ]);

  const row = billAgg[0] || {
    revenue: 0,
    taxableRevenue: 0,
    totalCost: 0,
    grossProfit: 0,
    gstTotal: 0,
    cgstTotal: 0,
    sgstTotal: 0,
    totalBills: 0,
    demoBillCount: 0,
  };
  const totalUnitsSold = unitsAgg[0]?.totalUnitsSold || 0;
  const revenue = round2(row.revenue);
  const taxableRevenue = round2(row.taxableRevenue);
  const grossProfit = round2(row.grossProfit);

  return {
    revenue,
    taxableRevenue,
    totalCost: round2(row.totalCost),
    grossProfit,
    profitMarginPct: taxableRevenue > 0 ? round2((grossProfit / taxableRevenue) * 100) : 0,
    gstTotal: round2(row.gstTotal),
    cgstTotal: round2(row.cgstTotal),
    sgstTotal: round2(row.sgstTotal),
    totalBills: row.totalBills,
    avgBillValue: row.totalBills > 0 ? round2(revenue / row.totalBills) : 0,
    totalUnitsSold,
    hasDemoData: row.demoBillCount > 0,
    demoBillCount: row.demoBillCount,
  };
}

export async function getSalesByDay({ startStr, endStr, start, end }) {
  const rows = await Bill.aggregate([
    { $match: { billedAt: { $gte: start, $lte: end } } },
    {
      $addFields: {
        dayStr: {
          $dateToString: { format: "%Y-%m-%d", date: "$billedAt", timezone: "Asia/Kolkata" },
        },
        billUnits: { $sum: "$items.qty" },
      },
    },
    {
      $group: {
        _id: "$dayStr",
        revenue: { $sum: "$grandTotal" },
        taxableRevenue: { $sum: "$taxableTotal" },
        profit: { $sum: "$grossProfit" },
        gstTotal: { $sum: "$gstTotal" },
        billCount: { $sum: 1 },
        unitsSold: { $sum: "$billUnits" },
      },
    },
    { $sort: { _id: 1 } },
  ]);

  const byDayMap = new Map(rows.map((r) => [r._id, r]));
  const allDays = enumerateDateStrings(startStr, endStr);

  return allDays.map((date) => {
    const r = byDayMap.get(date);
    return {
      date,
      revenue: round2(r?.revenue || 0),
      taxableRevenue: round2(r?.taxableRevenue || 0),
      profit: round2(r?.profit || 0),
      gstTotal: round2(r?.gstTotal || 0),
      billCount: r?.billCount || 0,
      unitsSold: r?.unitsSold || 0,
    };
  });
}

export async function getSalesByProduct({ start, end, limit = 20 }) {
  const rows = await Bill.aggregate([
    { $match: { billedAt: { $gte: start, $lte: end } } },
    { $unwind: "$items" },
    {
      $group: {
        _id: "$items.productId",
        sku: { $first: "$items.sku" },
        name: { $first: "$items.name" },
        category: { $first: "$items.category" },
        unit: { $first: "$items.unit" },
        unitsSold: { $sum: "$items.qty" },
        revenue: { $sum: "$items.lineTotal" },
        taxableRevenue: { $sum: "$items.taxableAmount" },
        cost: { $sum: { $multiply: ["$items.costPriceSnapshot", "$items.qty"] } },
      },
    },
    { $sort: { revenue: -1, unitsSold: -1 } },
    { $limit: limit },
  ]);

  return rows.map((r) => {
    const taxableRevenue = round2(r.taxableRevenue);
    const cost = round2(r.cost);
    return {
      productId: r._id.toString(),
      sku: r.sku,
      name: r.name,
      category: r.category,
      unit: r.unit,
      unitsSold: r.unitsSold,
      revenue: round2(r.revenue),
      taxableRevenue,
      cost,
      profit: round2(taxableRevenue - cost),
    };
  });
}

export async function getSalesByCategory({ start, end }) {
  const rows = await Bill.aggregate([
    { $match: { billedAt: { $gte: start, $lte: end } } },
    { $unwind: "$items" },
    {
      $group: {
        _id: "$items.category",
        unitsSold: { $sum: "$items.qty" },
        revenue: { $sum: "$items.lineTotal" },
        taxableRevenue: { $sum: "$items.taxableAmount" },
        cost: { $sum: { $multiply: ["$items.costPriceSnapshot", "$items.qty"] } },
      },
    },
    { $sort: { revenue: -1 } },
  ]);

  const totalRevenue = rows.reduce((sum, r) => sum + r.revenue, 0);

  return rows.map((r) => {
    const revenue = round2(r.revenue);
    const taxableRevenue = round2(r.taxableRevenue);
    const cost = round2(r.cost);
    return {
      category: r._id,
      unitsSold: r.unitsSold,
      revenue,
      taxableRevenue,
      cost,
      profit: round2(taxableRevenue - cost),
      sharePct: totalRevenue > 0 ? round2((revenue / totalRevenue) * 100) : 0,
    };
  });
}

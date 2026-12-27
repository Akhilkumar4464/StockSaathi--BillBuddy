import {
  getSalesByCategory,
  getSalesByDay,
  getSalesByProduct,
  getSalesSummary,
  resolveDateRange,
} from "../services/sales.service.js";

export async function salesSummary(req, res, next) {
  try {
    const range = resolveDateRange(req.query.startDate, req.query.endDate);
    const summary = await getSalesSummary(range);
    res.json({
      range: { startDate: range.startStr, endDate: range.endStr },
      summary,
    });
  } catch (err) {
    next(err);
  }
}

export async function salesByDay(req, res, next) {
  try {
    const range = resolveDateRange(req.query.startDate, req.query.endDate);
    const series = await getSalesByDay(range);
    res.json({
      range: { startDate: range.startStr, endDate: range.endStr },
      series,
    });
  } catch (err) {
    next(err);
  }
}

export async function salesByProduct(req, res, next) {
  try {
    const range = resolveDateRange(req.query.startDate, req.query.endDate);
    const products = await getSalesByProduct({ ...range, limit: req.query.limit });
    res.json({
      range: { startDate: range.startStr, endDate: range.endStr },
      products,
    });
  } catch (err) {
    next(err);
  }
}

export async function salesByCategory(req, res, next) {
  try {
    const range = resolveDateRange(req.query.startDate, req.query.endDate);
    const categories = await getSalesByCategory(range);
    res.json({
      range: { startDate: range.startStr, endDate: range.endStr },
      categories,
    });
  } catch (err) {
    next(err);
  }
}

import { fetchDemandForecast } from "../services/forecastClient.service.js";

export async function getForecast(req, res, next) {
  try {
    const windowDays = Math.min(60, Math.max(3, Number(req.query.windowDays || 7)));
    const result = await fetchDemandForecast({ windowDays });
    res.json(result);
  } catch (err) {
    next(err);
  }
}

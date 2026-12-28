import { askAiQuestion, getAiInsights } from "../services/gemini.service.js";

export async function getInsights(req, res, next) {
  try {
    const { startDate, endDate, refresh } = req.query;
    const result = await getAiInsights({ startDate, endDate, refresh });
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function askQuestion(req, res, next) {
  try {
    const { question, startDate, endDate, language } = req.body;
    const result = await askAiQuestion({ question, startDate, endDate, language });
    res.json(result);
  } catch (err) {
    next(err);
  }
}

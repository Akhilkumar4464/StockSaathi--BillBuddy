import { Router } from "express";
import { askQuestion, getInsights } from "../controllers/ai.controller.js";
import { authenticate } from "../middleware/auth.js";
import { requireRole } from "../middleware/authorize.js";
import { aiLimiter } from "../middleware/rateLimit.js";
import { validate } from "../middleware/validate.js";
import { askAiSchema, insightsQuerySchema } from "../validators/ai.schema.js";

const router = Router();

router.use(authenticate, requireRole("owner"), aiLimiter);

router.get("/insights", validate(insightsQuerySchema, "query"), getInsights);
router.post("/ask", validate(askAiSchema), askQuestion);

export default router;

import { Router } from "express";
import { getForecast } from "../controllers/analytics.controller.js";
import { authenticate } from "../middleware/auth.js";
import { requireRole } from "../middleware/authorize.js";

const router = Router();

router.use(authenticate, requireRole("owner"));
router.get("/forecast", getForecast);

export default router;

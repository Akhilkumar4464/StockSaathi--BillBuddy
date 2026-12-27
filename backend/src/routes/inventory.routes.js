import { Router } from "express";
import {
  adjustStock,
  getLowStockAlerts,
  listMovements,
  recordStockIn,
} from "../controllers/inventory.controller.js";
import { authenticate } from "../middleware/auth.js";
import { requireRole } from "../middleware/authorize.js";
import { validate } from "../middleware/validate.js";
import {
  adjustStockSchema,
  listMovementsQuerySchema,
  stockInSchema,
} from "../validators/inventory.schema.js";

const router = Router();

router.use(authenticate);

router.get("/alerts", getLowStockAlerts);

router.post("/stock-in", requireRole("owner"), validate(stockInSchema), recordStockIn);
router.post("/adjust", requireRole("owner"), validate(adjustStockSchema), adjustStock);
router.get(
  "/movements",
  requireRole("owner"),
  validate(listMovementsQuerySchema, "query"),
  listMovements
);

export default router;

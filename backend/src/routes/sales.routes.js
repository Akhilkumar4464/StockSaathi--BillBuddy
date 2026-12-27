import { Router } from "express";
import {
  salesByCategory,
  salesByDay,
  salesByProduct,
  salesSummary,
} from "../controllers/sales.controller.js";
import { authenticate } from "../middleware/auth.js";
import { requireRole } from "../middleware/authorize.js";
import { validate } from "../middleware/validate.js";
import { salesRangeQuerySchema } from "../validators/sales.schema.js";

const router = Router();

router.use(authenticate, requireRole("owner"));

router.get("/summary", validate(salesRangeQuerySchema, "query"), salesSummary);
router.get("/by-day", validate(salesRangeQuerySchema, "query"), salesByDay);
router.get("/by-product", validate(salesRangeQuerySchema, "query"), salesByProduct);
router.get("/by-category", validate(salesRangeQuerySchema, "query"), salesByCategory);

export default router;

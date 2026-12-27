import { Router } from "express";
import { createBill, getBill, listBills } from "../controllers/bill.controller.js";
import { authenticate } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import { createBillSchema, listBillsQuerySchema } from "../validators/bill.schema.js";

const router = Router();

router.use(authenticate);

router.post("/", validate(createBillSchema), createBill);
router.get("/", validate(listBillsQuerySchema, "query"), listBills);
router.get("/:id", getBill);

export default router;

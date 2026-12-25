import { Router } from "express";
import { getShopSettings, updateShopSettings } from "../controllers/user.controller.js";
import { authenticate } from "../middleware/auth.js";
import { requireRole } from "../middleware/authorize.js";
import { validate } from "../middleware/validate.js";
import { shopSettingsSchema } from "../validators/auth.schema.js";

const router = Router();

router.use(authenticate);
router.get("/", getShopSettings);
router.put("/", requireRole("owner"), validate(shopSettingsSchema), updateShopSettings);

export default router;

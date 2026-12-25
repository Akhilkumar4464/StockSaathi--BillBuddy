import { Router } from "express";
import { createUser, listUsers, updateUserStatus } from "../controllers/user.controller.js";
import { authenticate } from "../middleware/auth.js";
import { requireRole } from "../middleware/authorize.js";
import { validate } from "../middleware/validate.js";
import { createUserSchema, updateUserStatusSchema } from "../validators/auth.schema.js";

const router = Router();

router.use(authenticate, requireRole("owner"));

router.get("/", listUsers);
router.post("/", validate(createUserSchema), createUser);
router.patch("/:id/status", validate(updateUserStatusSchema), updateUserStatus);

export default router;

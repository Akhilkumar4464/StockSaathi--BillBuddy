import { Router } from "express";
import {
  demoLogin,
  getMe,
  getSetupStatus,
  login,
  register,
  setupOwner,
} from "../controllers/auth.controller.js";
import { authenticate } from "../middleware/auth.js";
import { authLimiter } from "../middleware/rateLimit.js";
import { validate } from "../middleware/validate.js";
import {
  demoLoginSchema,
  loginSchema,
  registerSchema,
  setupOwnerSchema,
} from "../validators/auth.schema.js";

const router = Router();

router.get("/setup-status", getSetupStatus);
router.post("/setup", authLimiter, validate(setupOwnerSchema), setupOwner);
router.post("/register", authLimiter, validate(registerSchema), register);
router.post("/login", authLimiter, validate(loginSchema), login);
router.post("/demo-login", authLimiter, validate(demoLoginSchema), demoLogin);
router.get("/me", authenticate, getMe);

export default router;

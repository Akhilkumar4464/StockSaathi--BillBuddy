import { Router } from "express";
import authRoutes from "./auth.routes.js";
import productRoutes from "./product.routes.js";
import shopSettingsRoutes from "./shopSettings.routes.js";
import userRoutes from "./user.routes.js";

const router = Router();

router.get("/health", (_req, res) => {
  res.json({ status: "ok", service: "stocksaathi-api" });
});

router.use("/auth", authRoutes);
router.use("/users", userRoutes);
router.use("/shop-settings", shopSettingsRoutes);
router.use("/products", productRoutes);

export default router;

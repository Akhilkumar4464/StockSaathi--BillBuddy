import { Router } from "express";
import aiRoutes from "./ai.routes.js";
import analyticsRoutes from "./analytics.routes.js";
import authRoutes from "./auth.routes.js";
import billRoutes from "./bill.routes.js";
import inventoryRoutes from "./inventory.routes.js";
import productRoutes from "./product.routes.js";
import salesRoutes from "./sales.routes.js";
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
router.use("/bills", billRoutes);
router.use("/inventory", inventoryRoutes);
router.use("/sales", salesRoutes);
router.use("/analytics", analyticsRoutes);
router.use("/ai", aiRoutes);

export default router;

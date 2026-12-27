import { Router } from "express";
import {
  createProduct,
  deleteProduct,
  getProduct,
  listProducts,
  updateProduct,
} from "../controllers/product.controller.js";
import { authenticate } from "../middleware/auth.js";
import { requireRole } from "../middleware/authorize.js";
import { validate } from "../middleware/validate.js";
import {
  createProductSchema,
  listProductsQuerySchema,
  updateProductSchema,
} from "../validators/product.schema.js";

const router = Router();

router.use(authenticate);

router.get("/", validate(listProductsQuerySchema, "query"), listProducts);
router.get("/:id", getProduct);

router.post("/", requireRole("owner"), validate(createProductSchema), createProduct);
router.put("/:id", requireRole("owner"), validate(updateProductSchema), updateProduct);
router.delete("/:id", requireRole("owner"), deleteProduct);

export default router;

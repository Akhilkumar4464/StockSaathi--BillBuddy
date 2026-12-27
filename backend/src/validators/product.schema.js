import { z } from "zod";
import { GST_RATES, PRODUCT_UNITS } from "../models/Product.js";

const gstRateSchema = z.coerce
  .number()
  .refine((val) => GST_RATES.includes(val), {
    message: `GST rate must be one of ${GST_RATES.join(", ")}%`,
  });

export const createProductSchema = z.object({
  name: z.string().trim().min(2, "Product name must be at least 2 characters").max(120),
  sku: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9_-]{2,40}$/, "SKU must be 2-40 characters (letters, numbers, - or _)"),
  category: z.string().trim().min(2, "Category is required").max(60),
  unit: z.enum(PRODUCT_UNITS).default("pcs"),
  costPrice: z.coerce.number().min(0, "Cost price cannot be negative"),
  sellingPrice: z.coerce.number().min(0, "Selling price cannot be negative"),
  gstRate: gstRateSchema.default(0),
  stock: z.coerce.number().min(0, "Stock cannot be negative").default(0),
  reorderLevel: z.coerce.number().min(0, "Reorder level cannot be negative").default(10),
});

export const updateProductSchema = createProductSchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided for update",
  });

export const listProductsQuerySchema = z.object({
  q: z.string().trim().max(100).optional().default(""),
  category: z.string().trim().max(60).optional().default(""),
  lowStock: z
    .enum(["true", "false"])
    .optional()
    .transform((v) => v === "true"),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(200).optional().default(50),
});

export function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

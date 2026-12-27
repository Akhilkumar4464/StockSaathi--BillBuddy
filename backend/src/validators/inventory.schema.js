import { z } from "zod";

const objectIdRegex = /^[a-f\d]{24}$/i;

export const stockInSchema = z.object({
  productId: z.string().regex(objectIdRegex, "Invalid product ID"),
  quantity: z.coerce.number().positive("Quantity must be greater than 0").max(100000),
  unitCost: z.coerce.number().min(0, "Unit cost cannot be negative").optional(),
  updateCostPrice: z.boolean().optional().default(false),
  referenceId: z.string().trim().max(60).optional().default(""),
  note: z.string().trim().max(250).optional().default(""),
});

export const adjustStockSchema = z.object({
  productId: z.string().regex(objectIdRegex, "Invalid product ID"),
  quantityChange: z.coerce
    .number()
    .refine((val) => val !== 0, "Quantity change cannot be zero")
    .refine((val) => Math.abs(val) <= 100000, "Adjustment quantity too large"),
  type: z.enum(["ADJUSTMENT", "RETURN"]).default("ADJUSTMENT"),
  referenceId: z.string().trim().max(60).optional().default(""),
  note: z.string().trim().min(2, "Please provide a reason for this stock adjustment").max(250),
});

export const listMovementsQuerySchema = z.object({
  productId: z
    .string()
    .trim()
    .refine((v) => v === "" || objectIdRegex.test(v), "Invalid product ID")
    .optional()
    .default(""),
  type: z.enum(["", "STOCK_IN", "SALE", "ADJUSTMENT", "RETURN"]).optional().default(""),
  startDate: z.string().trim().optional().default(""),
  endDate: z.string().trim().optional().default(""),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(30),
});

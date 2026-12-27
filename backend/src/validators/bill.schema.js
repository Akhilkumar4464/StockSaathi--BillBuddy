import { z } from "zod";
import { DISCOUNT_TYPES, PAYMENT_METHODS } from "../models/Bill.js";

const objectIdRegex = /^[a-f\d]{24}$/i;

export const createBillSchema = z.object({
  items: z
    .array(
      z.object({
        productId: z.string().regex(objectIdRegex, "Invalid product ID"),
        qty: z.coerce.number().int().min(1, "Quantity must be at least 1").max(10000),
        lineDiscount: z.coerce.number().min(0, "Line discount cannot be negative").default(0),
      })
    )
    .min(1, "Add at least one item to generate a bill")
    .max(100, "Maximum 100 line items per bill"),
  billDiscountType: z.enum(DISCOUNT_TYPES).default("none"),
  billDiscountValue: z.coerce.number().min(0, "Discount cannot be negative").default(0),
  paymentMethod: z.enum(PAYMENT_METHODS).default("CASH"),
  customerName: z.string().trim().max(100).optional().default(""),
  customerPhone: z
    .string()
    .trim()
    .max(20)
    .refine(
      (val) => val === "" || /^[0-9+\-\s]{7,16}$/.test(val),
      "Enter a valid phone number"
    )
    .optional()
    .default(""),
});

export const listBillsQuerySchema = z.object({
  invoice: z.string().trim().max(40).optional().default(""),
  startDate: z.string().trim().optional().default(""),
  endDate: z.string().trim().optional().default(""),
  paymentMethod: z.enum(["", ...PAYMENT_METHODS]).optional().default(""),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(25),
});

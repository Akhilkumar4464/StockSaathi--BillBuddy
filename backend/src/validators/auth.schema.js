import { z } from "zod";

const gstinRegex = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;

export const setupOwnerSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(80),
  email: z.string().trim().email("Valid email is required").toLowerCase(),
  password: z.string().min(6, "Password must be at least 6 characters").max(100),
  shopName: z.string().trim().min(2).max(120).optional(),
  gstin: z
    .string()
    .trim()
    .toUpperCase()
    .refine((val) => val === "" || gstinRegex.test(val), "Invalid 15-character GSTIN")
    .optional(),
  address: z.string().trim().max(250).optional(),
  phone: z.string().trim().max(20).optional(),
});

export const loginSchema = z.object({
  email: z.string().trim().email("Valid email is required").toLowerCase(),
  password: z.string().min(1, "Password is required"),
});

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(80),
  email: z.string().trim().email("Valid email is required").toLowerCase(),
  password: z.string().min(6, "Password must be at least 6 characters").max(100),
  role: z.enum(["owner", "cashier"]).default("cashier"),
});

export const demoLoginSchema = z.object({
  role: z.enum(["owner", "cashier"]).default("owner"),
});

export const createUserSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(80),
  email: z.string().trim().email("Valid email is required").toLowerCase(),
  password: z.string().min(6, "Password must be at least 6 characters").max(100),
  role: z.enum(["owner", "cashier"]).default("cashier"),
});

export const updateUserStatusSchema = z.object({
  isActive: z.boolean(),
});

export const shopSettingsSchema = z.object({
  shopName: z.string().trim().min(2, "Shop name must be at least 2 characters").max(120),
  gstin: z
    .string()
    .trim()
    .toUpperCase()
    .refine((val) => val === "" || gstinRegex.test(val), "Invalid 15-character GSTIN")
    .default(""),
  address: z.string().trim().max(250).default(""),
  phone: z.string().trim().max(20).default(""),
  invoicePrefix: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9-]{2,10}$/, "Prefix must be 2-10 alphanumeric characters")
    .default("INV"),
});

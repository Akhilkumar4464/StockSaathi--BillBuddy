import { z } from "zod";

const dateStringRegex = /^\d{4}-\d{2}-\d{2}$/;

export const insightsQuerySchema = z
  .object({
    startDate: z
      .string()
      .trim()
      .regex(dateStringRegex, "startDate must be YYYY-MM-DD")
      .optional(),
    endDate: z
      .string()
      .trim()
      .regex(dateStringRegex, "endDate must be YYYY-MM-DD")
      .optional(),
    refresh: z
      .enum(["true", "false"])
      .optional()
      .transform((v) => v === "true"),
  })
  .refine(
    (data) => (!data.startDate || !data.endDate ? true : data.startDate <= data.endDate),
    { message: "startDate cannot be after endDate" }
  );

export const askAiSchema = z
  .object({
    question: z
      .string()
      .trim()
      .min(2, "Question must be at least 2 characters")
      .max(500, "Question must be under 500 characters"),
    startDate: z
      .string()
      .trim()
      .regex(dateStringRegex, "startDate must be YYYY-MM-DD")
      .optional(),
    endDate: z
      .string()
      .trim()
      .regex(dateStringRegex, "endDate must be YYYY-MM-DD")
      .optional(),
    language: z.enum(["auto", "en", "hi"]).optional().default("auto"),
  })
  .refine(
    (data) => (!data.startDate || !data.endDate ? true : data.startDate <= data.endDate),
    { message: "startDate cannot be after endDate" }
  );

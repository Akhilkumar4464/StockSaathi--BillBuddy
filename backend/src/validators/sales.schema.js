import { z } from "zod";

const dateStringRegex = /^\d{4}-\d{2}-\d{2}$/;

export const salesRangeQuerySchema = z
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
    limit: z.coerce.number().int().min(1).max(100).optional().default(20),
  })
  .refine(
    (data) => {
      if (data.startDate && data.endDate) {
        return data.startDate <= data.endDate;
      }
      return true;
    },
    { message: "startDate cannot be after endDate" }
  );

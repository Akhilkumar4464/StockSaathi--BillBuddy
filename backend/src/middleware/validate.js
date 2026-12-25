import { AppError } from "../utils/AppError.js";

/**
 * Validates req[target] against a Zod schema and replaces it with parsed data.
 */
export function validate(schema, target = "body") {
  return (req, _res, next) => {
    const result = schema.safeParse(req[target]);
    if (!result.success) {
      const details = result.error.issues.map((issue) => ({
        path: issue.path.join(".") || target,
        message: issue.message,
      }));
      return next(new AppError("Validation failed", 400, "VALIDATION_ERROR", details));
    }
    req[target] = result.data;
    return next();
  };
}

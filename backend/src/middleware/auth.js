import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { User } from "../models/User.js";
import { AppError } from "../utils/AppError.js";

/**
 * Verifies JWT Bearer token and attaches active user to req.user.
 */
export async function authenticate(req, _res, next) {
  try {
    const authHeader = req.headers.authorization || "";
    if (!authHeader.startsWith("Bearer ")) {
      throw new AppError("Authentication token is required", 401, "UNAUTHORIZED");
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      throw new AppError("Authentication token is required", 401, "UNAUTHORIZED");
    }

    let payload;
    try {
      payload = jwt.verify(token, env.jwtSecret);
    } catch {
      throw new AppError("Invalid or expired authentication token", 401, "INVALID_TOKEN");
    }

    const user = await User.findById(payload.sub);
    if (!user || !user.isActive) {
      throw new AppError("User account is inactive or no longer exists", 401, "ACCOUNT_INACTIVE");
    }

    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}

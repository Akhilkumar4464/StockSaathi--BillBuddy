import cors from "cors";
import express from "express";
import helmet from "helmet";
import morgan from "morgan";
import { env } from "./config/env.js";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler.js";
import { apiLimiter } from "./middleware/rateLimit.js";
import apiRoutes from "./routes/index.js";

function parseAllowedOrigins(rawOrigins) {
  return rawOrigins
    .split(",")
    .map((o) => o.trim().replace(/\/+$/, ""))
    .filter(Boolean);
}

export function isOriginAllowed(origin, rawOrigins = env.corsOrigin) {
  if (!origin) return true;
  const normalizedOrigin = origin.replace(/\/+$/, "");
  const allowed = parseAllowedOrigins(rawOrigins);

  return allowed.some((pattern) => {
    if (!pattern.includes("*")) {
      return pattern === normalizedOrigin;
    }
    const escaped = pattern
      .replace(/[.+?^${}()|[\]\\]/g, "\\$&")
      .replace(/\*/g, ".*");
    return new RegExp(`^${escaped}$`).test(normalizedOrigin);
  });
}

export function createApp() {
  const app = express();
  app.set("trust proxy", 1);

  const corsOptions = {
    origin(origin, callback) {
      if (isOriginAllowed(origin, env.corsOrigin)) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  };

  app.use(helmet());
  app.use(cors(corsOptions));
  app.options("*", cors(corsOptions));
  app.use(express.json({ limit: "1mb" }));
  if (env.nodeEnv !== "test") {
    app.use(morgan("dev"));
  }

  app.get("/", (_req, res) => {
    res.json({ status: "ok", service: "stocksaathi-api", health: "/api/health" });
  });

  app.use("/api", apiLimiter, apiRoutes);
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

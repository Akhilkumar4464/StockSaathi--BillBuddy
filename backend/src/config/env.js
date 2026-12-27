import dotenv from "dotenv";

dotenv.config();

const nodeEnv = process.env.NODE_ENV || "development";
const jwtSecret = process.env.JWT_SECRET || (nodeEnv === "test" ? "test-jwt-secret" : "");

if (!jwtSecret) {
  throw new Error("JWT_SECRET environment variable is required");
}

export const env = {
  port: Number(process.env.PORT || 5000),
  nodeEnv,
  mongodbUri: process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/stocksaathi",
  jwtSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || "7d",
  corsOrigin: process.env.CORS_ORIGIN || "http://localhost:5173",
  analyticsUrl: process.env.ANALYTICS_URL || "http://127.0.0.1:8000",
  geminiApiKey: process.env.GEMINI_API_KEY || "",
  geminiModel: process.env.GEMINI_MODEL || "gemini-2.5-flash",
  aiCacheTtlMinutes: Number(process.env.AI_CACHE_TTL_MINUTES || 30),
  enableDemoLogin: process.env.ENABLE_DEMO_LOGIN
    ? process.env.ENABLE_DEMO_LOGIN === "true"
    : nodeEnv !== "production",
};

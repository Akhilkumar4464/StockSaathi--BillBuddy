import { createApp } from "./app.js";
import { connectDB } from "./config/db.js";
import { env } from "./config/env.js";

async function start() {
  await connectDB(env.mongodbUri);
  const app = createApp();
  const server = app.listen(env.port, () => {
    console.log(`StockSaathi API listening on http://localhost:${env.port}`);
  });

  const shutdown = () => {
    console.log("Shutting down server...");
    server.close(() => process.exit(0));
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

start().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});

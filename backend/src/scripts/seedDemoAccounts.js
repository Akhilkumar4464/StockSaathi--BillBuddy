import mongoose from "mongoose";
import { connectDB } from "../config/db.js";
import { env } from "../config/env.js";
import { DEMO_ACCOUNTS, ensureDemoAccounts } from "../services/demoAccounts.service.js";

async function run() {
  await connectDB(env.mongodbUri);
  await ensureDemoAccounts();
  console.log("Demo accounts ready:");
  console.log(`  Owner   -> ${DEMO_ACCOUNTS.owner.email} / ${DEMO_ACCOUNTS.owner.password}`);
  console.log(`  Cashier -> ${DEMO_ACCOUNTS.cashier.email} / ${DEMO_ACCOUNTS.cashier.password}`);
  await mongoose.disconnect();
}

run().catch((err) => {
  console.error("Failed to seed demo accounts:", err);
  process.exit(1);
});

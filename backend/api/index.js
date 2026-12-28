import { createApp } from "../src/app.js";
import { connectDB } from "../src/config/db.js";
import { env } from "../src/config/env.js";

const app = createApp();

export default async function handler(req, res) {
  await connectDB(env.mongodbUri);
  return app(req, res);
}

import mongoose from "mongoose";

/**
 * Connects Mongoose to MongoDB using the configured URI.
 */
export async function connectDB(uri) {
  mongoose.set("strictQuery", true);
  await mongoose.connect(uri);
  console.log(`MongoDB connected: ${mongoose.connection.host}/${mongoose.connection.name}`);
}

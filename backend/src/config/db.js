import mongoose from "mongoose";

let cachedPromise = null;

/**
 * Connects Mongoose to MongoDB and reuses the active connection across serverless calls.
 */
export async function connectDB(uri) {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  if (!cachedPromise) {
    mongoose.set("strictQuery", true);
    cachedPromise = mongoose.connect(uri).then((m) => {
      console.log(`MongoDB connected: ${m.connection.host}/${m.connection.name}`);
      return m.connection;
    });
  }

  try {
    return await cachedPromise;
  } catch (err) {
    cachedPromise = null;
    throw err;
  }
}

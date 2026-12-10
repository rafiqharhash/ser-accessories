import mongoose from "mongoose";
import { getMongoUri } from "@/server/config/env";

type MongooseCache = {
  conn: typeof mongoose | null;
  promise: Promise<typeof mongoose> | null;
};

// Cache the connection on `globalThis` so Next.js hot reloads and serverless
// invocations reuse the same MongoDB connection pool.
const globalWithMongoose = globalThis as typeof globalThis & {
  _mongoose?: MongooseCache;
};

const cache: MongooseCache = (globalWithMongoose._mongoose ??= {
  conn: null,
  promise: null,
});

export async function connectDB(): Promise<typeof mongoose> {
  const uri = getMongoUri();

  if (cache.conn) {
    // Discard stale/disconnected cached connections across serverless freezes.
    if (cache.conn.connection.readyState === 1) {
      return cache.conn;
    }
    cache.conn = null;
    cache.promise = null;
  }

  cache.promise ??= mongoose.connect(uri, {
    bufferCommands: false,
    maxPoolSize: 10,
    minPoolSize: 0,
    maxIdleTimeMS: 30_000,
    serverSelectionTimeoutMS: 5_000,
    socketTimeoutMS: 20_000,
    connectTimeoutMS: 10_000,
  });

  try {
    cache.conn = await cache.promise;
  } catch (error) {
    cache.promise = null;
    cache.conn = null;
    throw error;
  }

  return cache.conn;
}

export const connectToDatabase = connectDB;

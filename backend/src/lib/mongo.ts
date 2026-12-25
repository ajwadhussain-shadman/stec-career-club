import mongoose from "mongoose";
import {
  MongoClient,
  type Db,
  type MongoClientOptions,
} from "mongodb";
import { env, isMongoUriUsable } from "../config/env.js";

/**
 * One MongoClient (and one underlying connection pool) is shared by:
 *   - Better Auth's MongoDB adapter (transactions for Atlas replica sets),
 *   - Mongoose models for the rest of the CCS API.
 *
 * `new MongoClient()` is lazy: it does not open a socket until `connect()` is
 * called, so importing this module is safe even while MONGODB_URI is blank.
 */
const FALLBACK_URI = "mongodb://127.0.0.1:27017";

const clientOptions = {
  // `dbName` works at runtime and is what Mongoose reads inside setClient()
  // to pick the database, but the MongoDB driver v7 TypeScript types omit it.
  dbName: env.MONGODB_DB_NAME,
  serverSelectionTimeoutMS: 8_000,
} as MongoClientOptions;

export const mongoClient = new MongoClient(
  isMongoUriUsable() ? env.MONGODB_URI.trim() : FALLBACK_URI,
  clientOptions,
);

/** Database handle handed to the Better Auth MongoDB adapter. */
export const mongoDb: Db = mongoClient.db(env.MONGODB_DB_NAME);

let pendingConnection: Promise<boolean> | null = null;

export function isDatabaseConnected(): boolean {
  return mongoose.connection.readyState === 1;
}

/**
 * Connects the shared MongoClient and attaches Mongoose's default connection
 * to that same client. Returns false (without throwing) when MONGODB_URI is
 * missing or still a placeholder, so the API can boot in setup mode.
 */
export async function connectDatabase(): Promise<boolean> {
  if (isDatabaseConnected()) return true;
  if (!isMongoUriUsable()) return false;

  if (!pendingConnection) {
    pendingConnection = (async () => {
      await mongoClient.connect();

      // Share the already-connected client with Mongoose instead of opening a
      // second pool. setClient() requires a connected MongoClient and an
      // unopened Mongoose connection.
      if (mongoose.connection.readyState === 0) {
        mongoose.connection.setClient(mongoClient);
      }

      return true;
    })().catch((error: unknown) => {
      pendingConnection = null;
      throw error;
    });
  }

  return pendingConnection;
}

export async function disconnectDatabase(): Promise<void> {
  pendingConnection = null;

  // Closing the Mongoose connection closes the shared client it was given.
  if (mongoose.connection.readyState !== 0) {
    await mongoose.connection.close();
  }

  await mongoClient.close().catch(() => undefined);
}

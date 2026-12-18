import { MongoClient, type Db } from "mongodb";

import { getEnv } from "../config/env.js";

/**
 * MongoDB connection management.
 *
 * A single MongoClient is shared for the process lifetime. The Better Auth
 * MongoDB adapter and all CaterPro repositories use this connection.
 */

let client: MongoClient | null = null;

export async function connectDb(): Promise<Db> {
  if (client) return client.db();

  const { MONGODB_URI, NODE_ENV } = getEnv();
  const next = new MongoClient(MONGODB_URI, {
    serverSelectionTimeoutMS: 5_000,
    // Keep development loops snappy; production values should be tuned later.
    maxPoolSize: NODE_ENV === "production" ? 20 : 5,
  });

  try {
    await next.connect();
    // Verify the server actually responds before accepting traffic.
    await next.db().command({ ping: 1 });
  } catch (error) {
    await next.close().catch(() => undefined);
    throw new Error(
      `Could not connect to MongoDB at ${MONGODB_URI.replace(/\/\/[^@]*@/, "//***@")}: ${
        error instanceof Error ? error.message : String(error)
      }`,
      { cause: error },
    );
  }

  client = next;
  return client.db();
}

/** Returns the active database. Throws if connectDb() has not run. */
export function getDb(): Db {
  if (!client) {
    throw new Error("Database not initialized. Call connectDb() before using getDb().");
  }
  return client.db();
}

/** Cheap liveness probe used by /api/health. */
export async function pingDb(): Promise<boolean> {
  if (!client) return false;
  try {
    await client.db().command({ ping: 1 }, { timeoutMS: 2_000 });
    return true;
  } catch {
    return false;
  }
}

export async function closeDb(): Promise<void> {
  if (!client) return;
  const current = client;
  client = null;
  await current.close();
}

import { MongoClient, type Db } from "mongodb";

/**
 * MongoDB connection management.
 *
 * One connection strategy, chosen by environment:
 *
 *  - **Tests** provide `MONGODB_URI` (vitest.config.ts) → a dedicated client
 *    pointing at the local test database. Nothing here may hard-require the
 *    Atlas credentials in that mode.
 *  - **Development / production** have no `MONGODB_URI` → we reuse the shared
 *    Atlas client from `config/db.ts` and its `cater_pro` database, so Better
 *    Auth (`user` / `session` / `account`) and every model collection live in
 *    the same database.
 *
 * The Better Auth MongoDB adapter and all CaterPro repositories use this
 * connection.
 */

let client: MongoClient | null = null;
/** Set when we borrow config/db.ts's handle (must not be closed by us). */
let shared = false;
/** The borrowed Atlas database (`cater_pro`), when applicable. */
let sharedDb: Db | null = null;

export async function connectDb(): Promise<Db> {
  if (client) return client.db();
  if (sharedDb) return sharedDb;

  const uri = process.env.MONGODB_URI;

  if (uri) {
    const next = new MongoClient(uri, {
      serverSelectionTimeoutMS: 5_000,
      // Keep development loops snappy; production values should be tuned later.
      maxPoolSize: process.env.NODE_ENV === "production" ? 20 : 5,
    });

    try {
      await next.connect();
      // Verify the server actually responds before accepting traffic.
      await next.db().command({ ping: 1 });
    } catch (error) {
      await next.close().catch(() => undefined);
      throw new Error(
        `Could not connect to MongoDB at ${uri.replace(/\/\/[^@]*@/, "//***@")}: ${
          error instanceof Error ? error.message : String(error)
        }`,
        { cause: error },
      );
    }

    client = next;
    return client.db();
  }

  // No test URI: borrow the Atlas connection config/db.ts owns.
  const { connectToMongoDB, dataBase } = await import("../config/db.js");
  await connectToMongoDB();
  shared = true;
  sharedDb = dataBase;
  return sharedDb;
}

/** Returns the active database. Throws if connectDb() has not run. */
export function getDb(): Db {
  if (client) return client.db();
  if (sharedDb) return sharedDb;
  throw new Error("Database not initialized. Call connectDb() before using getDb().");
}

/** Cheap liveness probe used by /api/health. */
export async function pingDb(): Promise<boolean> {
  try {
    if (client) {
      await client.db().command({ ping: 1 }, { timeoutMS: 2_000 });
      return true;
    }
    if (sharedDb) {
      const { connectToMongoDB } = await import("../config/db.js");
      await connectToMongoDB();
      await sharedDb.command({ ping: 1 }, { timeoutMS: 2_000 });
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export async function closeDb(): Promise<void> {
  if (client) {
    const current = client;
    client = null;
    await current.close();
    return;
  }
  if (shared) {
    const { disconnectFromMongoDB } = await import("../config/db.js");
    shared = false;
    sharedDb = null;
    await disconnectFromMongoDB();
  }
}

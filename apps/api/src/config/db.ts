import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { config as loadDotenv } from 'dotenv';
import { MongoClient, type Db } from 'mongodb';

// Load apps/api/.env BEFORE the client is built — otherwise MONGODB_USER /
// MONGODB_PASS are undefined and Atlas answers "bad auth: Authentication failed".
// Nothing else loads .env (config/env.ts is commented out), so this is the
// single entry point for environment config.
const apiRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
loadDotenv({ path: path.join(apiRoot, '.env'), quiet: true });

const MONGODB_USER = process.env.MONGODB_USER;
const MONGODB_PASS = process.env.MONGODB_PASS;

if (!MONGODB_USER || !MONGODB_PASS) {
  throw new Error(
    'MONGODB_USER and MONGODB_PASS must be set in apps/api/.env ' +
      '(copy apps/api/.env.example and fill them in).',
  );
}

// encodeURIComponent: passwords may contain @ : / # and similar characters
// that would otherwise be parsed as part of the host.
const uri =
  `mongodb://${encodeURIComponent(MONGODB_USER)}:${encodeURIComponent(MONGODB_PASS)}` +
  '@ac-sq5wzfg-shard-00-00.yh9wwfg.mongodb.net:27017,' +
  'ac-sq5wzfg-shard-00-01.yh9wwfg.mongodb.net:27017,' +
  'ac-sq5wzfg-shard-00-02.yh9wwfg.mongodb.net:27017/' +
  '?ssl=true&replicaSet=atlas-rkgax5-shard-0&authSource=admin';

const client = new MongoClient(uri, {
  serverSelectionTimeoutMS: 5_000,
});

let connected = false;

/**
 * Connects and verifies the server actually answers (ping) before reporting
 * success. Throws on failure so startup fails loudly instead of silently
 * serving an API with no database.
 */
export async function connectToMongoDB(): Promise<MongoClient> {
  if (connected) return client;

  await client.connect();
  await client.db().command({ ping: 1 });
  connected = true;
  console.log('You successfully connected to MongoDB!');
  return client;
}

export const dataBase = client.db("cater_pro")

/**
 * Returns the active database handle for queries.
 * Throws if connectToMongoDB() has not run — never hand out a dead client.
 */
export function getDb(): Db {
  if (!connected) {
    throw new Error('Database not initialized. Call connectToMongoDB() first.');
  }
  // No db name in the URI, so this is the same default database Better Auth
  // writes its user/session/account collections to.
  return client.db();
}

export async function disconnectFromMongoDB(): Promise<void> {
  connected = false;
  await client.close();
}

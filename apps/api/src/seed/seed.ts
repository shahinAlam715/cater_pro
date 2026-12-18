import type { Role } from "@caterpro/shared";

import { getEnv } from "../config/env.js";
import { getAuth } from "../lib/auth.js";
import { closeDb, connectDb } from "../lib/db.js";
import { logger } from "../lib/logger.js";
import { findUserByEmail, findUserById, markEmailVerified, setUserRole } from "../lib/users.js";

/**
 * Development seed — creates the four baseline accounts:
 *
 *   admin@caterpro.dev    → admin
 *   manager1@caterpro.dev → manager  (owns packages/bookings in later milestones)
 *   manager2@caterpro.dev → manager
 *   customer@caterpro.dev → customer
 *
 * Idempotent: existing accounts keep their password; only role/emailVerified
 * are re-asserted. Passwords come from SEED_*_PASSWORD env vars, with
 * well-known development fallbacks that are refused when NODE_ENV=production.
 *
 * Run: npm run seed
 */

interface SeedUser {
  email: string;
  name: string;
  role: Role;
  passwordEnv: string;
  devPassword: string;
}

const SEED_USERS: SeedUser[] = [
  {
    email: "admin@caterpro.dev",
    name: "CaterPro Admin",
    role: "admin",
    passwordEnv: "SEED_ADMIN_PASSWORD",
    devPassword: "Admin@123456",
  },
  {
    email: "manager1@caterpro.dev",
    name: "Catering Manager One",
    role: "manager",
    passwordEnv: "SEED_MANAGER_PASSWORD",
    devPassword: "Manager@123456",
  },
  {
    email: "manager2@caterpro.dev",
    name: "Catering Manager Two",
    role: "manager",
    passwordEnv: "SEED_MANAGER_PASSWORD",
    devPassword: "Manager@123456",
  },
  {
    email: "customer@caterpro.dev",
    name: "Demo Customer",
    role: "customer",
    passwordEnv: "SEED_CUSTOMER_PASSWORD",
    devPassword: "Customer@123456",
  },
];

function resolvePassword(seed: SeedUser, isProduction: boolean): string {
  const fromEnv = process.env[seed.passwordEnv];
  if (fromEnv && fromEnv.length >= 8) return fromEnv;
  if (isProduction) {
    throw new Error(
      `${seed.passwordEnv} must be set to a password of at least 8 characters when NODE_ENV=production.`,
    );
  }
  return seed.devPassword;
}

async function ensureSeedUser(seed: SeedUser, password: string): Promise<{ created: boolean }> {
  const auth = getAuth();

  const existing = await findUserByEmail(seed.email);
  if (existing) {
    if (existing.role !== seed.role) {
      await setUserRole(existing.id, seed.role);
    }
    await markEmailVerified(existing.id);
    logger.info(`Existing account kept: ${seed.email} (${seed.role})`);
    return { created: false };
  }

  const result = await auth.api.signUpEmail({
    body: {
      name: seed.name,
      email: seed.email,
      password,
    },
  });

  const created = await findUserById(result.user.id);
  if (!created) {
    throw new Error(`Sign-up reported success but user ${seed.email} was not found afterwards.`);
  }

  // Sign-up always yields `customer` (business rule 1); promote explicitly.
  await setUserRole(created.id, seed.role);
  await markEmailVerified(created.id);

  logger.info(`Created account: ${seed.email} (${seed.role})`);
  return { created: true };
}

async function main(): Promise<void> {
  const env = getEnv();
  const isProduction = env.NODE_ENV === "production";

  await connectDb();
  logger.info("Seeding CaterPro accounts…");

  const summary: Array<{ email: string; role: Role; password: string; status: string }> = [];

  for (const seed of SEED_USERS) {
    const password = resolvePassword(seed, isProduction);
    const { created } = await ensureSeedUser(seed, password);
    summary.push({
      email: seed.email,
      role: seed.role,
      password,
      status: created ? "created" : "already existed",
    });
  }

  console.log("\nCaterPro seed summary");
  console.table(
    summary.map((row) => ({
      email: row.email,
      role: row.role,
      password: isProduction ? "(from env)" : row.password,
      status: row.status,
    })),
  );

  if (!isProduction) {
    console.log(
      "\nDevelopment passwords shown above come from apps/api/.env (SEED_*_PASSWORD) or built-in dev fallbacks.",
    );
  }
}

main()
  .then(() => closeDb())
  .catch((error: unknown) => {
    logger.error("Seed failed.", error);
    process.exitCode = 1;
    return closeDb();
  });

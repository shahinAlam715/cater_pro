import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { config as loadDotenv, parse as parseDotenv } from "dotenv";
import { z } from "zod";

/**
 * Environment configuration.
 *
 * All secrets come from process.env (loaded from apps/api/.env in development).
 * Validation fails fast at startup with a human-readable message so a missing
 * or malformed value can never reach business logic.
 *
 * NOTE: `MONGODB_URI` is deliberately absent — the Atlas connection is owned by
 * `config/db.ts` (MONGODB_USER / MONGODB_PASS). `lib/db.ts` still honors a
 * MONGODB_URI when the test suite provides one (local MongoDB).
 */

// Resolve apps/api/.env relative to this file so the config works no matter
// which directory the process was started from.
const apiRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
loadDotenv({ path: path.join(apiRoot, ".env"), quiet: true });

// Stripe secrets and the Google OAuth client pair live in apps/web/.env (the
// web app reads the publishable key from there). Backfill the API-side values
// from the same file so one copy of each secret drives both apps — apps/api/.env
// can still override them. Skipped under the test env so the test suite never
// sees a real gateway key or OAuth credential.
if (process.env.NODE_ENV !== "test") {
  const webEnvPath = path.join(apiRoot, "../web/.env");
  if (existsSync(webEnvPath)) {
    const webEnv = parseDotenv(readFileSync(webEnvPath, "utf8"));
    if (!process.env.STRIPE_SECRET_KEY && webEnv.STRIPE_SECRET_KEY) {
      process.env.STRIPE_SECRET_KEY = webEnv.STRIPE_SECRET_KEY;
    }
    if (!process.env.STRIPE_WEBHOOK_SECRET && webEnv.STRIPE_WEBHOOK_SECRET) {
      process.env.STRIPE_WEBHOOK_SECRET = webEnv.STRIPE_WEBHOOK_SECRET;
    }
    // Google OAuth ("Continue with Google"). Better Auth's Google provider runs
    // on THIS server, so the pair is read here even though it sits in
    // apps/web/.env.
    if (!process.env.GOOGLE_CLIENT_ID && webEnv.GOOGLE_CLIENT_ID) {
      process.env.GOOGLE_CLIENT_ID = webEnv.GOOGLE_CLIENT_ID;
    }
    if (!process.env.GOOGLE_CLIENT_SECRET && webEnv.GOOGLE_CLIENT_SECRET) {
      process.env.GOOGLE_CLIENT_SECRET = webEnv.GOOGLE_CLIENT_SECRET;
    }
  }
}

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  BETTER_AUTH_SECRET: z
    .string()
    .min(32, "BETTER_AUTH_SECRET must be at least 32 characters long."),
  BETTER_AUTH_URL: z.url("BETTER_AUTH_URL must be a valid URL (e.g. http://localhost:4000)."),
  WEB_ORIGIN: z.url("WEB_ORIGIN must be a valid URL (e.g. http://localhost:3000)."),
  // Access-token lifetime only. Signing is asymmetric (Better Auth JWT plugin
  // Ed25519 key pair in the `jwks` collection) — there is no shared JWT_SECRET.
  JWT_TTL_SECONDS: z.coerce.number().int().min(60).max(86_400).default(900),
  /** Stripe secret key — optional so the app boots without a gateway; `/pay` then returns 503. */
  STRIPE_SECRET_KEY: z.string().optional(),
  /** Webhook signing secret — when set, `POST /api/webhooks/stripe` is mounted (raw body). */
  STRIPE_WEBHOOK_SECRET: z.string().optional(),
  /**
   * Google OAuth client pair (Better Auth `socialProviders.google`). Optional:
   * without BOTH values the provider is simply not registered and
   * `POST /api/auth/sign-in/social` answers `404 PROVIDER_NOT_FOUND`.
   * `config/env.ts` backfills them from apps/web/.env (skipped under test).
   */
  GOOGLE_CLIENT_ID: z.string().optional(),
  GOOGLE_CLIENT_SECRET: z.string().optional(),
});

export type Env = z.infer<typeof envSchema>;

let cached: Env | null = null;

/** Returns the validated environment, parsing process.env on first use. */
export function getEnv(): Env {
  if (cached) return cached;

  const result = envSchema.safeParse(process.env);
  if (!result.success) {
    const issues = result.error.issues
      .map((issue) => `  - ${issue.path.join(".") || "(root)"}: ${issue.message}`)
      .join("\n");
    throw new Error(
      `Invalid environment configuration:\n${issues}\n\n` +
        `Copy apps/api/.env.example to apps/api/.env and fill in the missing values.`,
    );
  }

  cached = result.data;
  return cached;
}

/** Test helper: clears the memoized environment. */
export function resetEnvCache(): void {
  cached = null;
}


// Ai studio data

const getEnvValue = (key : string)=>{
      const value = process.env[key]
      return value
}

export const getGeminiKey = ()=>{
  const values = {
    gemini_api_key: getEnvValue(`GEMINI_API_KEY`),
    gemini_ai_model: getEnvValue(`GEMINI_AI_MODEL`)
  }
  return values
}
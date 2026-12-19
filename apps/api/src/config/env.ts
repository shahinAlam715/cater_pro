// import path from "node:path";
// import { fileURLToPath } from "node:url";

// import { config as loadDotenv } from "dotenv";
// import { z } from "zod";

// /**
//  * Environment configuration.
//  *
//  * All secrets come from process.env (loaded from apps/api/.env in development).
//  * Validation fails fast at startup with a human-readable message so a missing
//  * or malformed value can never reach business logic.
//  */

// // Resolve apps/api/.env relative to this file so the config works no matter
// // which directory the process was started from.
// const apiRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
// loadDotenv({ path: path.join(apiRoot, ".env"), quiet: true });

// const envSchema = z.object({
//   NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
//   PORT: z.coerce.number().int().min(1).max(65535).default(4000),
//   MONGODB_URI: z
//     .string()
//     .min(1, "MONGODB_URI is required.")
//     .refine(
//       (value) => value.startsWith("mongodb://") || value.startsWith("mongodb+srv://"),
//       "MONGODB_URI must start with mongodb:// or mongodb+srv://",
//     ),
//   BETTER_AUTH_SECRET: z
//     .string()
//     .min(32, "BETTER_AUTH_SECRET must be at least 32 characters long."),
//   BETTER_AUTH_URL: z.url("BETTER_AUTH_URL must be a valid URL (e.g. http://localhost:4000)."),
//   WEB_ORIGIN: z.url("WEB_ORIGIN must be a valid URL (e.g. http://localhost:3000)."),
//   JWT_SECRET: z.string().min(32, "JWT_SECRET must be at least 32 characters long."),
//   JWT_TTL_SECONDS: z.coerce.number().int().min(60).max(86_400).default(900),
// });

// export type Env = z.infer<typeof envSchema>;

// let cached: Env | null = null;

// /** Returns the validated environment, parsing process.env on first use. */
// export function getEnv(): Env {
//   if (cached) return cached;

//   const result = envSchema.safeParse(process.env);
//   if (!result.success) {
//     const issues = result.error.issues
//       .map((issue) => `  - ${issue.path.join(".") || "(root)"}: ${issue.message}`)
//       .join("\n");
//     throw new Error(
//       `Invalid environment configuration:\n${issues}\n\n` +
//         `Copy apps/api/.env.example to apps/api/.env and fill in the missing values.`,
//     );
//   }

//   cached = result.data;
//   return cached;
// }

// /** Test helper: clears the memoized environment. */
// export function resetEnvCache(): void {
//   cached = null;
// }

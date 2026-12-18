import { defineConfig } from "vitest/config";

/**
 * Test environment for the API.
 * `test.env` values are applied to process.env before test files load,
 * so Zod-based env validation sees a complete configuration.
 */
export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    testTimeout: 20_000,
    hookTimeout: 20_000,
    env: {
      NODE_ENV: "test",
      PORT: "4001",
      MONGODB_URI: "mongodb://127.0.0.1:27017/caterpro_test",
      BETTER_AUTH_SECRET: "test-better-auth-secret-at-least-32-chars-long",
      BETTER_AUTH_URL: "http://localhost:4001",
      WEB_ORIGIN: "http://localhost:3000",
      JWT_SECRET: "test-jwt-secret-at-least-32-characters-long!!",
      JWT_TTL_SECONDS: "900",
    },
  },
});

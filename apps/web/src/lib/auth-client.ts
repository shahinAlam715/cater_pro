import { createAuthClient } from "better-auth/react";

import { API_URL } from "./api";

/**
 * Better Auth browser client.
 *
 * Talks directly to the Express API (`/api/auth/*`). Cookies are sent with
 * every request; API routes additionally accept a Bearer JWT obtained from
 * POST /api/token.
 */
export const authClient = createAuthClient({
  baseURL: API_URL,
  fetchOptions: {
    credentials: "include",
  },
});

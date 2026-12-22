import { createAuthClient } from "better-auth/react";
import { inferAdditionalFields, jwtClient } from "better-auth/client/plugins";

import { API_URL } from "./api";

/**
 * Better Auth browser client.
 *
 * Talks directly to the Express API (`/api/auth/*`). Cookies are sent with
 * every request; API routes additionally accept a Bearer JWT obtained from
 * POST /api/token (or `authClient.token()` — the `jwtClient` plugin below
 * exposes the JWT plugin's `/token` and `/jwks` endpoints on the client).
 *
 * `inferAdditionalFields` teaches the client about the server's additional
 * fields (`phone`, plus the manager business profile) so
 * `authClient.updateUser({ … })` type-checks (the server config lives in
 * `apps/api/src/lib/auth.ts` — a type-only import across workspaces isn't
 * set up, so the schema is mirrored here).
 */
export const authClient = createAuthClient({
  baseURL: API_URL,
  fetchOptions: {
    credentials: "include",
  },
  plugins: [
    inferAdditionalFields({
      user: {
        phone: { type: "string", required: false, returned: true, input: true },
        businessName: { type: "string", required: false, returned: true, input: true },
        businessDescription: { type: "string", required: false, returned: true, input: true },
        address: { type: "string", required: false, returned: true, input: true },
        businessImage: { type: "string", required: false, returned: true, input: true },
      },
    }),
    // Better Auth JWT plugin client — `authClient.token()` returns the same
    // JWT that POST /api/token mints, and `authClient.jwks()` exposes the
    // public keys used to verify it.
    jwtClient(),
  ],
});

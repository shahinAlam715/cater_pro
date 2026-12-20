import { mongodbAdapter } from "@better-auth/mongo-adapter";
import { DEFAULT_ROLE, ROLES } from "@caterpro/shared";
import { betterAuth } from "better-auth";

import { getEnv } from "../config/env.js";
import { getDb } from "./db.js";

/**
 * Better Auth instance (lazily created after the DB connection exists).
 *
 * Role model — business rules 1 & 2:
 *  - `role` is a server-owned field (`input: false`), so sign-up bodies can
 *    never supply `admin`/`manager`. Combined with `defaultValue: "customer"`,
 *    every new account is forced to the Customer role.
 *  - Changing roles happens only through the admin-only REST endpoint.
 */

export type AppAuth = ReturnType<typeof createAuthInstance>;

let instance: AppAuth | null = null;

function createAuthInstance() {
  const env = getEnv();

  return betterAuth({
    secret: env.BETTER_AUTH_SECRET,
    baseURL: env.BETTER_AUTH_URL,
    // The Next.js app may call the auth endpoints cross-origin
    // (localhost:3000 -> localhost:4000 is same-site, so Lax cookies flow).
    trustedOrigins: [env.WEB_ORIGIN],
    telemetry: { enabled: false },
    database: mongodbAdapter(getDb()),
    user: {
      // ONE collection for auth accounts and app profiles: `users` also holds
      // the seeded manager/admin profiles that packages' `managerId` points at,
      // so an auth id and a package owner id can actually match.
      modelName: "users",
      additionalFields: {
        role: {
          type: [...ROLES],
          required: true,
          defaultValue: DEFAULT_ROLE,
          input: false, // clients cannot set or escalate the role
          returned: true,
        },
        // Contact number shown on the profile page — set by the owner via
        // `authClient.updateUser({ phone })` (input defaults to allowed).
        phone: {
          type: "string",
          required: false,
          returned: true,
          input: true,
        },
        // Manager business profile (`Manager Profile.pdf`) — same pattern as
        // `phone`: the owner saves it via `authClient.updateUser({ … })`, and
        // `lib/users.ts` serializes it into `UserProfile` for the dashboard.
        businessName: {
          type: "string",
          required: false,
          returned: true,
          input: true,
        },
        businessDescription: {
          type: "string",
          required: false,
          returned: true,
          input: true,
        },
        address: {
          type: "string",
          required: false,
          returned: true,
          input: true,
        },
        businessImage: {
          type: "string",
          required: false,
          returned: true,
          input: true,
        },
      },
    },
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 8,
      maxPasswordLength: 128,
    },
    session: {
      expiresIn: 60 * 60 * 24 * 7, // 7 days
      updateAge: 60 * 60 * 24, // refresh expiry daily
      cookieCache: {
        enabled: true,
        maxAge: 60 * 5, // serve cached session for 5 minutes
      },
    },
    advanced: {
      useSecureCookies: env.NODE_ENV === "production",
    },
  });
}

export function getAuth(): AppAuth {
  if (instance) return instance;
  instance = createAuthInstance();
  return instance;
}

/** Test helper: forget the memoized instance (used when tests reconfigure env). */
export function resetAuthCache(): void {
  instance = null;
}

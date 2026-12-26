import { mongodbAdapter } from "@better-auth/mongo-adapter";
import { DEFAULT_ROLE, ROLES } from "@caterpro/shared";
import { betterAuth } from "better-auth";
import { jwt } from "better-auth/plugins";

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
 *
 * JWT model (better-auth.com/docs/plugins/jwt):
 *  - the `jwt()` plugin owns every access token: it keeps an asymmetric
 *    Ed25519 key pair in the `jwks` collection, exposes `GET /api/auth/jwks`,
 *    and signs/verifies tokens through `GET /api/auth/token`,
 *    `auth.api.signJWT` and `auth.api.verifyJWT` (see `lib/jwt.ts`).
 *  - because verification is asymmetric, nothing secret is ever shared with
 *    API clients — a token can be validated from its `kid` alone, and the
 *    issuer/audience claims pin it to this deployment.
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
    // Google OAuth — powers "Continue with Google" on /login and /register.
    // The pair is optional on purpose: without BOTH values no provider is
    // registered, so the app still boots (and the test suite stays green) and
    // POST /api/auth/sign-in/social just answers 404 PROVIDER_NOT_FOUND.
    // `config/env.ts` backfills the values from apps/api/.env or apps/web/.env.
    ...(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET
      ? {
          socialProviders: {
            google: {
              clientId: env.GOOGLE_CLIENT_ID,
              clientSecret: env.GOOGLE_CLIENT_SECRET,
            },
          },
        }
      : {}),
    account: {
      accountLinking: {
        // This app never sends verification emails, so every password account
        // has emailVerified: false (only `npm run seed` marks its accounts
        // verified). Better Auth's default (requireLocalEmailVerified: true)
        // would therefore reject every Google sign-in whose email already has
        // a password account with "account not linked". Google verifies the
        // address itself, so implicit linking on its verified email is safe
        // here and is what users expect from "Continue with Google".
        requireLocalEmailVerified: false,
      },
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
    plugins: [
      // Access tokens for the REST API (see the file header).
      jwt({
        jwt: {
          issuer: env.BETTER_AUTH_URL,
          audience: env.BETTER_AUTH_URL,
          // NOTE: a *number* here would be an absolute unix timestamp — the
          // TTL must be a time span string, so "900s" = JWT_TTL_SECONDS.
          expirationTime: `${env.JWT_TTL_SECONDS}s`,
          // Claims carried by every token the plugin mints (session cookie
          // exchange and `set-auth-jwt` alike). `role` is advisory only:
          // `middleware/authenticate.ts` re-reads it from the database on
          // every request, so a stale claim can never escalate privileges.
          definePayload: ({ user }) => ({
            id: user.id,
            email: user.email,
            name: user.name,
            role: user.role,
            typ: "access",
          }),
        },
      }),
    ],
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

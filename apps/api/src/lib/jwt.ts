import { isRole, type AccessTokenPayload, type Role, type TokenResponse } from "@caterpro/shared";
import { decodeJwt } from "jose";

import { getEnv } from "../config/env.js";
import { getAuth } from "./auth.js";

/**
 * API access tokens — issued and verified by Better Auth's JWT plugin
 * (https://www.better-auth.com/docs/plugins/jwt).
 *
 * The Better Auth session cookie authenticates browser clients; the JWT is the
 * bearer credential used by `Authorization: Bearer …` on protected REST
 * routes. Signing uses the plugin's asymmetric Ed25519 key pair (stored in the
 * `jwks` collection, published at `GET /api/auth/jwks`), so verification needs
 * only the public key — no shared secret ever leaves the server.
 *
 * Tokens are short-lived (`JWT_TTL_SECONDS`) and carry `sub` + the claims from
 * `jwt({ jwt: definePayload })` in `lib/auth.ts`; the role is re-read from the
 * database on every request so a stale token can never escalate privileges.
 */

/** The subset of a user record needed to mint a token. */
export interface AccessTokenUser {
  id: string;
  name: string;
  email: string;
  role: Role;
}

/** Claims we insist on before a token is accepted by the API. */
const TOKEN_TYPE = "access";

function payloadFor(user: AccessTokenUser) {
  return {
    sub: user.id,
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    typ: TOKEN_TYPE,
  };
}

/** Lifetime (seconds) encoded in a token, falling back to the configured TTL. */
export function tokenLifetime(token: string): number {
  try {
    const { iat, exp } = decodeJwt(token);
    const now = Math.floor(Date.now() / 1000);
    if (typeof exp === "number") {
      if (typeof iat === "number" && exp > iat) return exp - iat;
      return Math.max(exp - now, 1);
    }
  } catch {
    // Undecodable token — fall through to the configured default.
  }
  return getEnv().JWT_TTL_SECONDS;
}

/** `{ token, expiresIn }` for any token the Better Auth plugin produced. */
export function toTokenResponse(token: string): TokenResponse {
  return { token, expiresIn: tokenLifetime(token) };
}

/**
 * Mints an access token for `user` through Better Auth
 * (`auth.api.signJWT` — the plugin resolves/rotates the signing key itself).
 *
 * Used to refresh a still-valid bearer token when the browser no longer has a
 * session cookie; the browser flow normally goes through `POST /api/token`'s
 * session branch (`auth.api.getToken`).
 */
export async function signAccessToken(user: AccessTokenUser): Promise<TokenResponse> {
  const { token } = await getAuth().api.signJWT({ body: { payload: payloadFor(user) } });
  return toTokenResponse(token);
}

export type VerifyResult =
  | { valid: true; payload: AccessTokenPayload }
  | { valid: false; reason: "expired" | "invalid" };

/** True when the token is past its `exp` (read without verifying — messaging only). */
function looksExpired(token: string): boolean {
  try {
    const { exp } = decodeJwt(token);
    return typeof exp === "number" && exp < Math.floor(Date.now() / 1000);
  } catch {
    return false;
  }
}

/**
 * Verifies a bearer token with `auth.api.verifyJWT`: signature checked
 * against the plugin's JWKS (key picked by the token's `kid`), plus issuer
 * and audience — all server-side, no round trip to an external service.
 *
 * Returns `reason: "expired"` for a correctly signed but stale token so the
 * caller can ask for a refresh instead of forcing a re-login.
 */
export async function verifyAccessToken(token: string): Promise<VerifyResult> {
  let payload: Record<string, unknown> | null = null;

  try {
    payload = (await getAuth().api.verifyJWT({ body: { token } })).payload;
  } catch {
    // The plugin answers unknown `kid`, bad signature and wrong iss/aud with
    // `null`; anything thrown here is a transport-level failure, and a token
    // we cannot verify is a token we must not trust.
  }

  if (!payload) {
    return { valid: false, reason: looksExpired(token) ? "expired" : "invalid" };
  }

  const { sub, role, typ, iat, exp } = payload;

  if (typeof sub !== "string" || !sub) {
    return { valid: false, reason: "invalid" };
  }
  // Only the access tokens minted by our `definePayload` are accepted on the
  // REST API — anything else (another flow's JWT, a hand-crafted payload) is
  // rejected rather than trusted.
  if (typ !== TOKEN_TYPE) {
    return { valid: false, reason: "invalid" };
  }
  if (!isRole(role)) {
    return { valid: false, reason: "invalid" };
  }

  return {
    valid: true,
    payload: {
      sub,
      role,
      typ: TOKEN_TYPE,
      iat: typeof iat === "number" ? iat : 0,
      exp: typeof exp === "number" ? exp : 0,
    },
  };
}

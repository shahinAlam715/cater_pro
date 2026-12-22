import type { Role } from "@caterpro/shared";
import { fromNodeHeaders } from "better-auth/node";
import type { Request, RequestHandler } from "express";

import { getAuth } from "../lib/auth.js";
import { ApiError } from "../lib/http.js";
import { verifyAccessToken } from "../lib/jwt.js";
import { findUserById, type UserRecord } from "../lib/users.js";

/**
 * Authentication middleware.
 *
 * Accepts either credential:
 *  1. `Authorization: Bearer <JWT>` — verified against Better Auth's JWT
 *     plugin (signature via the `jwks` public keys + issuer/audience), then
 *     the user record is loaded so the role always comes from the database.
 *  2. Better Auth session cookie — resolved through Better Auth, then the
 *     user record is loaded the same way.
 *
 * Business rule 12: every protected route verifies authentication here and
 * authorization/ownership in `requireRole` / route handlers.
 */

export interface AuthContext {
  userId: string;
  role: Role;
}

declare global {
  // Global augmentation is how Express request types are extended.
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      auth?: AuthContext;
    }
  }
}

/** A request that has passed `authenticate` — `auth` is always defined. */
export type AuthedRequest = Request & { auth: AuthContext };

async function resolveFromBearer(token: string): Promise<UserRecord> {
  const result = await verifyAccessToken(token);

  if (!result.valid) {
    throw new ApiError(
      401,
      result.reason === "expired" ? "TOKEN_EXPIRED" : "UNAUTHENTICATED",
      result.reason === "expired"
        ? "Your access token has expired. Request a new one from POST /api/token."
        : "The access token is invalid.",
    );
  }

  const user = await findUserById(result.payload.sub);
  if (!user) {
    throw new ApiError(401, "UNAUTHENTICATED", "The account linked to this token no longer exists.");
  }
  return user;
}

async function resolveFromSession(req: Request): Promise<UserRecord | null> {
  const session = await getAuth().api.getSession({
    headers: fromNodeHeaders(req.headers),
  });
  if (!session?.user) return null;
  return findUserById(session.user.id);
}

export const authenticate: RequestHandler = (req, _res, next) => {
  void (async () => {
    const header = req.headers.authorization;
    const bearer = header?.startsWith("Bearer ") ? header.slice(7).trim() : null;

    let user: UserRecord | null = null;
    let bearerError: ApiError | null = null;

    if (bearer) {
      try {
        user = await resolveFromBearer(bearer);
      } catch (error) {
        if (error instanceof ApiError) bearerError = error;
        else throw error;
      }
    }

    // Fall back to the session cookie (browser refresh flow: an expired JWT
    // is retried with the cookie before the client is told to re-login).
    if (!user) {
      user = await resolveFromSession(req);
    }

    if (!user) {
      throw bearerError ?? new ApiError(401, "UNAUTHENTICATED", "You must be signed in to access this resource.");
    }

    // Role comes from the database on every request — never from the token.
    req.auth = { userId: user.id, role: user.role };
  })()
    .then(() => next())
    .catch(next);
};

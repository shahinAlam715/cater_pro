import type { AccessTokenPayload, Role, TokenResponse } from "@caterpro/shared";
import { jwtVerify, SignJWT } from "jose";

import { getEnv } from "../config/env.js";

/**
 * API access tokens (JWT, HS256).
 *
 * The Better Auth session cookie authenticates browser clients; the JWT is the
 * bearer credential used by `Authorization: Bearer …` on protected REST routes.
 * Tokens are short-lived and carry only `sub` + `role`; the role is re-read
 * from the database on every request so a stale token can never escalate
 * privileges.
 */

const ISSUER = "caterpro-api";
const AUDIENCE = "caterpro-clients";

function secretKey(): Uint8Array {
  return new TextEncoder().encode(getEnv().JWT_SECRET);
}

export async function signAccessToken(user: { id: string; role: Role }): Promise<TokenResponse> {
  const { JWT_TTL_SECONDS } = getEnv();
  const now = Math.floor(Date.now() / 1000);

  const token = await new SignJWT({ role: user.role, typ: "access" })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user.id)
    .setIssuer(ISSUER)
    .setAudience(AUDIENCE)
    .setIssuedAt(now)
    .setExpirationTime(now + JWT_TTL_SECONDS)
    .sign(secretKey());

  return { token, expiresIn: JWT_TTL_SECONDS };
}

export type VerifyResult =
  | { valid: true; payload: AccessTokenPayload }
  | { valid: false; reason: "expired" | "invalid" };

export async function verifyAccessToken(token: string): Promise<VerifyResult> {
  try {
    const { payload } = await jwtVerify(token, secretKey(), {
      issuer: ISSUER,
      audience: AUDIENCE,
      algorithms: ["HS256"],
    });

    if (payload.typ !== "access" || typeof payload.sub !== "string" || !payload.sub) {
      return { valid: false, reason: "invalid" };
    }

    return {
      valid: true,
      payload: {
        sub: payload.sub,
        role: payload.role as Role,
        typ: "access",
        iat: payload.iat ?? 0,
        exp: payload.exp ?? 0,
      },
    };
  } catch (error) {
    const code = (error as { code?: string }).code;
    if (code === "ERR_JWT_EXPIRED") return { valid: false, reason: "expired" };
    return { valid: false, reason: "invalid" };
  }
}

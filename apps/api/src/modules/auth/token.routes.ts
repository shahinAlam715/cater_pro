import type { TokenResponse } from "@caterpro/shared";
import { fromNodeHeaders } from "better-auth/node";
import { Router } from "express";

import { getAuth } from "../../lib/auth.js";
import { ApiError, asyncHandler } from "../../lib/http.js";
import { signAccessToken, toTokenResponse, verifyAccessToken } from "../../lib/jwt.js";
import { findUserById } from "../../lib/users.js";

/**
 * POST /api/token — exchange a credential for a Better Auth JWT.
 *
 * Accepted credentials (in order):
 *  1. A Better Auth session cookie from the browser app — the JWT plugin
 *     signs the token server-side (`auth.api.getToken`), exactly like the
 *     documented `GET /api/auth/token` endpoint.
 *  2. An existing `Authorization: Bearer …` header — a still-valid token is
 *     re-signed with a fresh expiry (silent renewal), an expired one can only
 *     be renewed together with a session cookie.
 *
 * Returns `{ token, expiresIn }` where expiresIn is in seconds.
 *
 * The token is verified on every protected request by
 * `middleware/authenticate.ts` against the plugin's JWKS.
 */
export const tokenRouter = Router();

/** True when Better Auth is only reporting "there is no session here". */
function isNoSessionError(error: unknown): boolean {
  const err = error as { status?: unknown; statusCode?: unknown };
  const statusCode = typeof err.statusCode === "number" ? err.statusCode : undefined;
  if (statusCode === 401 || statusCode === 403) return true;
  return err.status === "UNAUTHORIZED" || err.status === "FORBIDDEN";
}

tokenRouter.post(
  "/",
  asyncHandler(async (req, res) => {
    const auth = getAuth();
    let tokenResponse: TokenResponse | null = null;
    let bearerExpired = false;

    // 1. Session cookie (browser bootstrap / refresh flow).
    try {
      const issued = await auth.api.getToken({ headers: fromNodeHeaders(req.headers) });
      if (issued?.token) {
        tokenResponse = toTokenResponse(issued.token);
      }
    } catch (error) {
      if (!isNoSessionError(error)) throw error;
    }

    // 2. Bearer renewal — no session cookie involved.
    if (!tokenResponse) {
      const header = req.headers.authorization;
      if (header?.startsWith("Bearer ")) {
        const result = await verifyAccessToken(header.slice(7).trim());
        if (result.valid) {
          const user = await findUserById(result.payload.sub);
          if (user) {
            tokenResponse = await signAccessToken(user);
          }
        } else {
          bearerExpired = result.reason === "expired";
        }
      }
    }

    if (!tokenResponse) {
      if (bearerExpired) {
        throw new ApiError(
          401,
          "TOKEN_EXPIRED",
          "Your access token has expired. Sign in again (or send a session cookie) to obtain a new one.",
        );
      }
      throw new ApiError(
        401,
        "UNAUTHENTICATED",
        "A valid session cookie or access token is required to obtain an access token.",
      );
    }

    res.json(tokenResponse);
  }),
);

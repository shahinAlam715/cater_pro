import type { TokenResponse } from "@caterpro/shared";
import { fromNodeHeaders } from "better-auth/node";
import { Router } from "express";

import { getAuth } from "../../lib/auth.js";
import { ApiError, asyncHandler } from "../../lib/http.js";
import { signAccessToken, verifyAccessToken } from "../../lib/jwt.js";
import { findUserById, type UserRecord } from "../../lib/users.js";

/**
 * POST /api/token — exchange a credential for a short-lived JWT.
 *
 * Accepted credentials (in order):
 *  1. An existing (possibly expired) `Authorization: Bearer …` header —
 *     a still-valid token also works, making this endpoint a silent refresher.
 *  2. A Better Auth session cookie from the browser app.
 *
 * Returns `{ token, expiresIn }` where expiresIn is in seconds.
 */
export const tokenRouter = Router();

tokenRouter.post(
  "/",
  asyncHandler(async (req, res) => {
    let user: UserRecord | null = null;

    const header = req.headers.authorization;
    if (header?.startsWith("Bearer ")) {
      const token = header.slice(7).trim();
      const result = await verifyAccessToken(token);
      if (result.valid) {
        user = await findUserById(result.payload.sub);
      }
    }

    if (!user) {
      const session = await getAuth().api.getSession({
        headers: fromNodeHeaders(req.headers),
      });
      if (session?.user) {
        user = await findUserById(session.user.id);
      }
    }

    if (!user) {
      throw new ApiError(
        401,
        "UNAUTHENTICATED",
        "A valid session cookie or access token is required to obtain an access token.",
      );
    }

    const tokenResponse: TokenResponse = await signAccessToken({
      id: user.id,
      role: user.role,
    });
    res.json(tokenResponse);
  }),
);

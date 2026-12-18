import { hasAnyRole, ROLE_LABELS, type Role } from "@caterpro/shared";
import type { RequestHandler } from "express";

import { ApiError } from "../lib/http.js";

/**
 * Authorization middleware — must run after `authenticate`.
 *
 * Each route declares its allowed roles explicitly (no implicit hierarchy);
 * `admin` is included on staff routes by choice, not by magic.
 */
export function requireRole(...allowed: Role[]): RequestHandler {
  return (req, _res, next) => {
    const auth = req.auth;

    if (!auth) {
      next(new ApiError(401, "UNAUTHENTICATED", "You must be signed in to access this resource."));
      return;
    }

    if (!hasAnyRole(auth.role, allowed)) {
      next(
        new ApiError(
          403,
          "FORBIDDEN",
          `Your role (${ROLE_LABELS[auth.role]}) is not permitted to access this resource.`,
        ),
      );
      return;
    }

    next();
  };
}

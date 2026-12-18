import type { Role } from "@caterpro/shared";
import type { NextFunction, RequestHandler, Response } from "express";

import { asyncHandler } from "../lib/http.js";
import type { AuthedRequest } from "./authenticate.js";
import { authenticate } from "./authenticate.js";
import { requireRole } from "./require-role.js";

/**
 * Request handler that is guaranteed to run after `authenticate`, so `req.auth`
 * is always defined. Optionally chains a role check first.
 *
 * Usage:
 *   router.get("/me", ...protectedHandler(async (req, res) => { … }));
 *   router.post("/x", ...protectedHandler(handler, "admin"));
 */
export function protectedHandler(
  handler: (req: AuthedRequest, res: Response, next: NextFunction) => unknown,
  ...allowedRoles: Role[]
): RequestHandler[] {
  const chain: RequestHandler[] = [authenticate];
  if (allowedRoles.length > 0) {
    chain.push(requireRole(...allowedRoles));
  }
  chain.push(asyncHandler((req, res, next) => handler(req as AuthedRequest, res, next)));
  return chain;
}
